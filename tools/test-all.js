// npm test: runs every step in tests/steps.txt in order (one command a line; # starts a comment).
// The steps used to be joined with && in package.json, which passed the 8,191-character limit of a Windows command line.
// Stops at the first failure, as && did; `node tools/test-all.js --all` runs every step and lists the failures at the end.
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const steps = fs.readFileSync(path.join(root, 'tests', 'steps.txt'), 'utf8').split(/\r?\n/).map(s => s.trim()).filter(s => s && s[0] !== '#');
const all = process.argv.includes('--all'), fails = [], t0 = Date.now();
for (let i = 0; i < steps.length; i++) {
  const r = spawnSync(steps[i], { shell: true, stdio: 'inherit', cwd: root, env: process.env });
  if (r.status !== 0) { fails.push(steps[i]); console.error('FAILED ' + (i + 1) + '/' + steps.length + ': ' + steps[i]); if (!all) break; }
}
console.log((fails.length ? 'FAILED ' + fails.length + ': ' + fails.join(', ') : 'All ' + steps.length + ' test steps passed') + ' in ' + Math.round((Date.now() - t0) / 60000) + ' min');
process.exit(fails.length ? 1 : 0);
