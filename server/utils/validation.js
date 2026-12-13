function validateConfigurations(configurations) {
  const errors = [];
  const warnings = [];
  const present = new Set();
  const duplicateKeys = new Set();
  const failedKeys = new Set();

  for (const config of configurations) {
    if (!config.key || !config.environment || !config.project) {
      errors.push({ key: config.key || '(unknown)', message: 'Configuration is missing a required field.' });
      continue;
    }
    if (present.has(config.key)) duplicateKeys.add(config.key);
    present.add(config.key);

    let value;
    try {
      value = config.readValue();
      if (typeof value !== 'string') value = String(value ?? '');
    } catch (error) {
      errors.push({ key: config.key, message: 'Sensitive value could not be decrypted; check the encryption key.' });
      failedKeys.add(config.key);
      continue;
    }
    if (value.trim() === '') {
      errors.push({ key: config.key, message: 'Value is empty.' });
      failedKeys.add(config.key);
      continue;
    }

    const key = config.key.toUpperCase();
    if (/(^|_)(URL|URI)$/.test(key) && !/^https?:\/\/\S+$/i.test(value)) {
      errors.push({ key: config.key, message: 'Expected a valid HTTP(S) URL.' });
      failedKeys.add(config.key);
    } else if (/(^|_)EMAIL$/.test(key) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errors.push({ key: config.key, message: 'Expected a valid email address.' });
      failedKeys.add(config.key);
    } else if (/(^|_)PORT$/.test(key) && (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535)) {
      errors.push({ key: config.key, message: 'Expected a port between 1 and 65535.' });
      failedKeys.add(config.key);
    } else if (/(^|_)(ENABLED|DISABLED|DEBUG|SSL|TLS)$/.test(key) && !/^(true|false)$/i.test(value)) {
      errors.push({ key: config.key, message: 'Expected true or false.' });
      failedKeys.add(config.key);
    } else if (/(^|_)JSON$/.test(key)) {
      try { JSON.parse(value); } catch {
        errors.push({ key: config.key, message: 'Expected valid JSON.' });
        failedKeys.add(config.key);
      }
    }
    if (!config.sensitive && /(SECRET|TOKEN|PASSWORD|PRIVATE_KEY)/i.test(key)) {
      warnings.push({ key: config.key, message: 'This key name suggests the value may need sensitive-value protection.' });
    }
  }

  for (const key of duplicateKeys) {
    errors.push({ key, message: 'Duplicate key exists in this environment.' });
    failedKeys.add(key);
  }
  const requiredKeys = configurations.requiredKeys || [];
  for (const key of requiredKeys) {
    if (!present.has(key)) {
      errors.push({ key, message: 'Required configuration is missing from this environment.' });
      failedKeys.add(key);
    }
  }

  const passed = Math.max(0, configurations.length - failedKeys.size);
  return {
    status: errors.length ? 'failed' : warnings.length ? 'warning' : 'passed',
    summary: { passed, errors: errors.length, warnings: warnings.length },
    errors,
    warnings,
  };
}

module.exports = { validateConfigurations };
