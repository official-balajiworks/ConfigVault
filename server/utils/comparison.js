const { decodeStoredValue } = require('./crypto');

function compareConfigurations(configurations, firstEnvironmentId, secondEnvironmentId) {
  const first = new Map(configurations
    .filter((item) => String(item.environment) === firstEnvironmentId)
    .map((item) => [item.key, item]));
  const second = new Map(configurations
    .filter((item) => String(item.environment) === secondEnvironmentId)
    .map((item) => [item.key, item]));
  const keys = new Set([...first.keys(), ...second.keys()]);

  return [...keys].sort().map((key) => {
    const left = first.get(key);
    const right = second.get(key);
    let status;
    if (!left) status = 'missing-in-first';
    else if (!right) status = 'missing-in-second';
    else {
      status = decodeStoredValue(left.value, left.sensitive) === decodeStoredValue(right.value, right.sensitive)
        ? 'identical'
        : 'different';
    }
    const safeToShow = Boolean(left && right && !left.sensitive && !right.sensitive);
    return {
      key,
      status,
      firstPresent: Boolean(left),
      secondPresent: Boolean(right),
      firstValue: safeToShow ? left.value : null,
      secondValue: safeToShow ? right.value : null,
      sensitive: Boolean(left?.sensitive || right?.sensitive),
    };
  });
}

module.exports = { compareConfigurations };
