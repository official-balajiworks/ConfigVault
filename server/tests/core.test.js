const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { encodeStoredValue, decodeStoredValue } = require('../utils/crypto');
const { validateConfigurations } = require('../utils/validation');
const { escapeRegex } = require('../utils/http');
const { compareConfigurations } = require('../utils/comparison');
const { publicConfiguration } = require('../controllers/configurationController');
const { createApp } = require('../app');
const { pageOptions } = require('../utils/http');

process.env.CONFIG_ENCRYPTION_KEY = 'test-key-for-configvault-unit-tests';

function request(server, path, { method = 'GET', body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const req = http.request({
      hostname: '127.0.0.1',
      port: address.port,
      path,
      method,
      headers: { ...headers, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    }, (res) => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: raw ? JSON.parse(raw) : null }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function listen() {
  const server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return server;
}

test('sensitive values are encrypted at rest and decrypt with the configured key', () => {
  const stored = encodeStoredValue('do-not-return-me', true);
  assert.notEqual(stored, 'do-not-return-me');
  assert.match(stored, /^v1:/);
  assert.equal(decodeStoredValue(stored, true), 'do-not-return-me');
});

test('tampered encrypted values fail authentication', () => {
  const stored = encodeStoredValue('secret-value', true);
  const parts = stored.split(':');
  parts[3] = `${parts[3].slice(0, -2)}00`;
  assert.throws(() => decodeStoredValue(parts.join(':'), true));
});

test('validation reports missing required keys, empty values, and invalid formats', () => {
  const configs = [
    { key: 'SERVICE_URL', project: 'p', environment: 'e', sensitive: false, readValue: () => 'not-a-url' },
    { key: 'EMPTY_VALUE', project: 'p', environment: 'e', sensitive: false, readValue: () => '  ' },
  ];
  configs.requiredKeys = ['SERVICE_URL', 'DATABASE_PASSWORD'];
  const result = validateConfigurations(configs);
  assert.equal(result.status, 'failed');
  assert.ok(result.errors.some((item) => item.key === 'SERVICE_URL' && item.message.includes('HTTP(S)')));
  assert.ok(result.errors.some((item) => item.key === 'EMPTY_VALUE' && item.message.includes('empty')));
  assert.ok(result.errors.some((item) => item.key === 'DATABASE_PASSWORD' && item.message.includes('Required')));
});

test('validation treats non-string and null values safely', () => {
  const result = validateConfigurations([
    { key: 'NULL_VALUE', project: 'p', environment: 'e', sensitive: false, readValue: () => null },
  ]);
  assert.equal(result.status, 'failed');
  assert.ok(result.errors.some((item) => item.key === 'NULL_VALUE' && item.message.includes('empty')));
});

test('pagination values are normalized and limited', () => {
  assert.deepEqual(pageOptions({ page: '-2', limit: '999' }), { page: 1, limit: 100, skip: 0 });
  assert.deepEqual(pageOptions({ page: '3', limit: '10' }), { page: 3, limit: 10, skip: 20 });
});

test('search literals are escaped before use in Mongo regex filters', () => {
  assert.equal(escapeRegex('a+b[1]'), 'a\\+b\\[1\\]');
});

test('comparison reports missing and identical values without returning sensitive plaintext', () => {
  const rows = compareConfigurations([
    { key: 'SAFE', environment: 'first', value: 'same', sensitive: false },
    { key: 'TOKEN', environment: 'first', value: encodeStoredValue('secret-one', true), sensitive: true },
    { key: 'TOKEN', environment: 'second', value: encodeStoredValue('secret-one', true), sensitive: true },
    { key: 'ONLY_SECOND', environment: 'second', value: 'present', sensitive: false },
  ], 'first', 'second');
  assert.equal(rows.find((item) => item.key === 'SAFE').status, 'missing-in-second');
  assert.equal(rows.find((item) => item.key === 'TOKEN').status, 'identical');
  assert.equal(rows.find((item) => item.key === 'TOKEN').firstValue, null);
  assert.equal(rows.find((item) => item.key === 'TOKEN').secondValue, null);
  assert.equal(rows.find((item) => item.key === 'ONLY_SECOND').status, 'missing-in-first');
});

test('configuration API serializer masks sensitive values', () => {
  const safe = publicConfiguration({
    _id: 'config-id',
    key: 'API_TOKEN',
    value: encodeStoredValue('secret-token', true),
    sensitive: true,
    required: false,
    project: 'project-id',
    environment: 'environment-id',
  });
  assert.equal(safe.value, '••••••••');
});

test('health endpoint is available and reports database readiness', async (context) => {
  const server = await listen();
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await request(server, '/api/health');
  assert.equal(response.status, 503);
  assert.equal(response.body.success, true);
  assert.ok(['ok', 'database-unavailable'].includes(response.body.data.status));
});

test('protected API rejects unauthenticated requests', async (context) => {
  const server = await listen();
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await request(server, '/api/auth/me');
  assert.equal(response.status, 401);
  assert.equal(response.body.success, false);
});

test('invalid JSON receives a client error response', async (context) => {
  const server = await listen();
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await request(server, '/api/auth/login', {
    method: 'POST',
    body: '{"email":',
    headers: { 'Content-Type': 'application/json' },
  });
  assert.equal(response.status, 400);
});

test('validation errors do not echo submitted password values', async (context) => {
  const server = await listen();
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await request(server, '/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'not-an-email', password: 'should-not-be-echoed' }),
  });
  assert.equal(response.status, 400);
  assert.equal(JSON.stringify(response.body).includes('should-not-be-echoed'), false);
});
