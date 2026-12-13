const crypto = require('crypto');

function encryptionKey() {
  if (!process.env.CONFIG_ENCRYPTION_KEY) {
    throw new Error('CONFIG_ENCRYPTION_KEY is required to protect sensitive configuration values');
  }
  return crypto.createHash('sha256').update(process.env.CONFIG_ENCRYPTION_KEY).digest();
}

function encryptValue(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  return `v1:${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptValue(value) {
  const [version, ivHex, tagHex, dataHex] = String(value).split(':');
  if (version !== 'v1' || !ivHex || !tagHex || !dataHex) {
    throw new Error('Stored sensitive value has an unsupported encryption format');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');
}

function encodeStoredValue(value, sensitive) {
  return sensitive ? encryptValue(value) : String(value);
}

function decodeStoredValue(value, sensitive) {
  return sensitive ? decryptValue(value) : String(value);
}

module.exports = { encryptValue, decryptValue, encodeStoredValue, decodeStoredValue };
