// Drop 24.4: the built tree answers exactly as src/ does. Two simulator runs, each in its own process: one loads src/ (DT_SRC=src),
// the other the built tree (DT_SRC=<built>). Each signs in as the DigiTrans account and as a client user and asks Help for
// the guide, three topics (one per group) and the public guide, in English, Hindi and Malayalam; the answers must be JSON-equal.
//
//   node tests/build/same.js                 builds into a temp folder first
//   node tests/build/same.js --built <dir> [--src <dir>]   compares src/ (or --src) with a tree built already (tools/build.js runs it this way)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const LANGS = ['en', 'hi', 'ml'];
const TOPICS = { digitrans: ['vouchers', 'gst_returns', 'party'], client: ['collect', 'books', 'start'] };   // one topic a group each (the client: ones an accountant may open)

if (process.env.SAME_OUT) {
  // ---- child: one simulator run on the tree DT_SRC names; writes every answer to SAME_OUT
  const { signInAs, addUser } = require(path.join(ROOT, 'tests', 'sim', 'lib.js'));
  const out = {};
  // Before anyone signs in: the public guide and a public topic (the first Help call of the run, so the packed data is unpacked here).
  LANGS.forEach(l => { out['public ' + l] = api('help.public', { lang: l }); out['public topic signin ' + l] = api('help.topic', { id: 'signin', lang: l }); });
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const client = addUser(dt, 'Anu Accounts', 'anu.same@demo.in', ['ACCOUNTANT']);
  [['digitrans', dt], ['client', client]].forEach(([who, tok]) => LANGS.forEach(l => {
    const set = api('user.language', { lang: l }, tok);
    if (!set.ok) throw new Error('language ' + l + ' ' + JSON.stringify(set));
    out[who + ' guide ' + l] = api('help.guide', {}, tok);
    TOPICS[who].forEach(id => { out[who + ' topic ' + id + ' ' + l] = api('help.topic', { id }, tok); });
  }));
  // Which tree was loaded: only the built one has dtHelpPack_ (so a DT_SRC the simulator ignores fails here, not silently passes).
  out.__packed = typeof dtHelpPack_ === 'function';
  fs.writeFileSync(process.env.SAME_OUT, JSON.stringify(out));
  return;
}

function run(src, file) {
  const r = spawnSync(process.execPath, [__filename], { cwd: ROOT, env: Object.assign({}, process.env, { DT_SRC: src, SAME_OUT: file }), encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0 || !fs.existsSync(file)) { console.log((r.stdout || '').slice(-1500) + (r.stderr || '').slice(-1500)); throw new Error('the run on ' + src + ' failed (exit ' + r.status + ')'); }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

let built = null, srcDir = path.join(ROOT, 'src');
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) { if (args[i] === '--built') built = path.resolve(args[++i]); else if (args[i] === '--src') srcDir = path.resolve(args[++i]); else { console.error('Unknown argument ' + args[i]); process.exit(1); } }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-same-'));
let failures = 0;
try {
  if (!built) { built = path.join(tmp, 'built'); require(path.join(ROOT, 'tools', 'build.js')).build({ src: srcDir, out: built }); }
  const a = run(srcDir, path.join(tmp, 'src.json'));
  const b = run(built, path.join(tmp, 'built.json'));
  const tree = !a.__packed && b.__packed === true;
  console.log((tree ? 'PASS ' : 'FAIL ') + 'the src run loaded src/ and the built run the built tree (packed Help: src ' + a.__packed + ', built ' + b.__packed + ')'); if (!tree) failures++;
  delete a.__packed; delete b.__packed;
  const keys = Object.keys(a);
  const sameKeys = JSON.stringify(keys) === JSON.stringify(Object.keys(b));
  console.log((sameKeys ? 'PASS ' : 'FAIL ') + 'both runs asked the same ' + keys.length + ' questions'); if (!sameKeys) failures++;
  keys.forEach(k => {
    const unstamped = o => { if (o && typeof o.stamp === 'string') { o = Object.assign({}, o); delete o.stamp; } return o; };   // Drop 24.5: a stamp holds the build id and the run's change marks
    const x = JSON.stringify(unstamped(a[k])), y = JSON.stringify(unstamped(b[k]));
    const ok = x === y && a[k] && a[k].ok;
    if (!ok) { failures++; let i = 0; while (i < x.length && x[i] === y[i]) i++; console.log('FAIL ' + k + (a[k] && a[k].ok ? '' : ' (src answer not ok)') + '  src …' + x.slice(Math.max(0, i - 80), i + 120) + '  built …' + String(y).slice(Math.max(0, i - 80), i + 120)); }
    else console.log('PASS ' + k + ' (' + x.length + ' characters)');
  });
} catch (e) { failures++; console.log('FAIL ' + (e && e.message || e)); }
finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(failures ? failures + ' FAILED' : 'ALL PASSED');
process.exit(failures ? 1 : 0);
