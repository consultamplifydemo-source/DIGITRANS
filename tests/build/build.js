// Drop 24.4: tools/build.js turns src/ into the smaller tree that is pushed to Google.
// Run: node tests/build/build.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const cp = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');
const TOOL = path.join(ROOT, 'tools', 'build.js');
require(path.join(ROOT, 'tests', 'sim', 'gas.js'));   // global.Utilities (base64Decode, newBlob, ungzip)

const DATA_FILES = ['HelpData.gs', 'HelpHi.gs', 'HelpMl.gs', 'Glossary.gs', 'GlossaryHi.gs', 'GlossaryMl.gs'];
let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; console.log('OK   ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + ': ' + (e && e.message || e)); }
}
const tmp = (tag) => fs.mkdtempSync(path.join(os.tmpdir(), 'dtbuild-' + tag + '-'));

assert.ok(fs.existsSync(TOOL), 'tools/build.js not found');
const { build } = require(TOOL);

const out = tmp('main');
const res = build({ src: SRC, out });

check('packs help', () => {
  // the data as the source tree has it
  const srcCtx = vm.createContext({});
  DATA_FILES.forEach(f => vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), srcCtx, { filename: f }));
  const names = Object.keys(srcCtx);
  assert.ok(names.length >= 12, 'expected at least 12 Help data names, got ' + names.join(','));
  // the built tree: HelpData.gs alone, unpacked by dtHelpPack_
  const bCtx = vm.createContext({ Utilities: global.Utilities });
  vm.runInContext(fs.readFileSync(path.join(out, 'HelpData.gs'), 'utf8'), bCtx, { filename: 'HelpData.gs' });
  names.forEach(n => assert.ok(n in bCtx, n + ' not declared in the built HelpData.gs'));
  assert.strictEqual(typeof bCtx.dtHelpPack_, 'function', 'dtHelpPack_ missing');
  vm.runInContext('dtHelpPack_()', bCtx);
  names.forEach(n => assert.strictEqual(JSON.stringify(bCtx[n]), JSON.stringify(srcCtx[n]), n + ' differs after the round trip'));
  const first = bCtx.HELP_TOPICS;
  vm.runInContext('dtHelpPack_()', bCtx);
  assert.strictEqual(bCtx.HELP_TOPICS, first, 'a second dtHelpPack_ must not unpack again');
});

check('other help files are stubs', () => {
  DATA_FILES.slice(1).forEach(f => {
    const n = fs.statSync(path.join(out, f)).size;
    assert.ok(n < 100, f + ' is ' + n + ' bytes');
  });
});

check('names kept', () => {
  fs.readdirSync(SRC).filter(f => /\.gs$/.test(f)).forEach(f => {
    const s = fs.readFileSync(path.join(SRC, f), 'utf8');
    const b = fs.readFileSync(path.join(out, f), 'utf8');
    const re = /^function (\w+)\(/gm; let m;
    while ((m = re.exec(s))) assert.ok(b.indexOf('function ' + m[1] + '(') >= 0, f + ': function ' + m[1] + ' lost');
    assert.ok(b.indexOf('/**') < 0, f + ' still has /** comments');
  });
});

check('same files', () => {
  assert.deepStrictEqual(fs.readdirSync(out).sort(), fs.readdirSync(SRC).sort());
  assert.strictEqual(fs.readFileSync(path.join(out, 'appsscript.json'), 'utf8'), fs.readFileSync(path.join(SRC, 'appsscript.json'), 'utf8'));
});

check('scriptlets kept', () => {
  ['Portal.html', 'Booking.html'].forEach(f => {
    const s = fs.readFileSync(path.join(SRC, f), 'utf8'), b = fs.readFileSync(path.join(out, f), 'utf8');
    const lets = s.match(/<\?[\s\S]*?\?>/g) || [];
    assert.ok(lets.length > 0, f + ' has no scriptlets to check');
    lets.forEach(x => assert.ok(b.indexOf(x) >= 0, f + ': scriptlet ' + x + ' changed'));
  });
});

check('built code parses', () => {
  fs.readdirSync(out).filter(f => /\.gs$/.test(f)).forEach(f => new vm.Script(fs.readFileSync(path.join(out, f), 'utf8'), { filename: f }));
  const idx = fs.readFileSync(path.join(out, 'Index.html'), 'utf8');
  const m = idx.match(/<script>([\s\S]*?)<\/script>/);
  new vm.Script(m[1], { filename: 'Index.html script' });
});

check('smaller', () => {
  const total = fs.readdirSync(out).reduce((a, f) => a + fs.statSync(path.join(out, f)).size, 0);
  assert.strictEqual(res.total, total, 'reported total ' + res.total + ' vs files ' + total);
  assert.ok(res.total < 6500000, 'total ' + res.total);
  assert.ok(res.parts.help < 700000, 'help ' + res.parts.help);
  console.log('     sizes ' + JSON.stringify(res.parts) + ' total ' + res.total);
});

check('refuses impure', () => {
  const fx = path.join(__dirname, 'fixtures', 'impure');
  assert.throws(() => build({ src: fx, out: tmp('impure') }), /HelpHi\.gs/);
  const r = cp.spawnSync(process.execPath, [TOOL, '--src', fx, '--out', tmp('impure2')], { encoding: 'utf8' });
  assert.strictEqual(r.status, 1, 'exit code ' + r.status);
  assert.ok(/HelpHi\.gs/.test(r.stdout + r.stderr), 'message does not name HelpHi.gs');
});

check('refuses too big', () => {
  assert.throws(() => build({ src: SRC, out: tmp('big'), limit: 1000 }), /size/i);
});

check('never writes into src', () => {
  assert.throws(() => build({ src: SRC, out: SRC }), /src/);
});

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
