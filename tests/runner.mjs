import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
let files = args.filter(a => !a.startsWith('-') && a !== 'run');

if (files.length === 0) {
  function findTests(dir) {
    let results = [];
    if (!fs.existsSync(dir)) return results;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results = results.concat(findTests(full));
      } else if (entry.name.endsWith('.test.ts') || entry.name.endsWith('.test.js')) {
        results.push(full);
      }
    }
    return results;
  }
  files = findTests('tests');
}

const nodeArgs = ['--import', './tests/register.mjs', '--test', ...files];
const child = spawn(process.execPath, nodeArgs, { stdio: 'inherit', env: process.env });
child.on('exit', (code) => {
  process.exit(code ?? 0);
});
