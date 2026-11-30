import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

let failures = 0;
let count = 0;
function visit(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) visit(file);
    else if (file.endsWith('.js')) {
      count++;
      const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      if (result.status !== 0) { console.error(result.stderr || result.error); failures++; }
    }
  }
}
for (const directory of ['src', 'public/js', 'experiments', 'scripts', 'tests']) visit(directory);
for (const file of ['README.md','CONTRIBUTING.md','docs/PROJECT_CONVENTIONS.md']) {
  for (const match of readFileSync(file, 'utf8').matchAll(/\]\(([^)]+)\)/g)) {
    const target = match[1];
    if (/^(https?:|#|mailto:)/.test(target)) continue;
    if (!existsSync(path.resolve(path.dirname(file), target.split('#')[0]))) {
      console.error(`Broken documentation link: ${file} -> ${target}`); failures++;
    }
  }
}
console.log(`Checked ${count} JavaScript files and local documentation links; failures: ${failures}.`);
process.exitCode = failures ? 1 : 0;
