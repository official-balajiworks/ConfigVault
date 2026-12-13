const { readdirSync, statSync } = require('node:fs');
const { join, relative, sep } = require('node:path');
const { spawnSync } = require('node:child_process');

function sourceFiles(directory) {
  return readdirSync(directory).flatMap((entry) => {
    if (entry === 'node_modules' || entry === '.git') return [];
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.js') ? [path] : [];
  });
}

const root = join(__dirname, '..');
const files = sourceFiles(root).filter((file) => !file.includes(`${sep}node_modules${sep}`));
let failed = false;

for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(`${relative(root, file)}\n${result.stderr || result.stdout}`);
  }
}

if (failed) process.exit(1);
console.log(`Checked ${files.length} JavaScript files with node --check`);
