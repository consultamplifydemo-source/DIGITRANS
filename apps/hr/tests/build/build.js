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

// Drop 24.4 task 3: by the parser, not by text. Every top-level function declaration of a src file is a top-level function
// declaration of the built file (doGet, api, triggers, onclick handlers and google.script.run callbacks find them by name).
const { minify_sync } = require('terser');
const topFns = (code, where) => {
  const r = minify_sync(code, { parse: {}, compress: false, mangle: false, output: { ast: true, code: false } });
  if (!r.ast) throw new Error(where + ' did not parse');
  return r.ast.body.filter(s => s.TYPE === 'Defun').map(s => s.name.name);
};
// inline scripts only; a script holding template scriptlets (<? ?>) is kept byte for byte by the build ('scriptlets kept')
const scriptsOf = (html) => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m => !/\bsrc\s*=/i.test(m[1]) && !/<\?/.test(m[2])).map(m => m[2]);
const lostFns = (a, b) => a.filter(n => b.indexOf(n) < 0);
check('top-level functions kept (server, by the parser)', () => {
  let n = 0;
  fs.readdirSync(SRC).filter(f => /\.gs$/.test(f)).forEach(f => {
    const a = topFns(fs.readFileSync(path.join(SRC, f), 'utf8'), f), b = topFns(fs.readFileSync(path.join(out, f), 'utf8'), 'built ' + f);
    assert.deepStrictEqual(lostFns(a, b), [], f + ': top-level functions not top-level in the build');
    n += a.length;
  });
  assert.ok(n > 700, 'only ' + n + ' server functions found');   // the HR app has about 1,000
  console.log('     ' + n + ' server functions');
});
check('top-level functions kept (pages, by the parser)', () => {
  let n = 0;
  fs.readdirSync(SRC).filter(f => /\.html$/.test(f)).forEach(f => {
    const fns = (dir) => [].concat(...scriptsOf(fs.readFileSync(path.join(dir, f), 'utf8')).map((s, i) => topFns(s, dir + ' ' + f + ' script ' + (i + 1))));
    const a = fns(SRC), b = fns(out);
    assert.deepStrictEqual(lostFns(a, b), [], f + ': top-level functions not top-level in the build');
    if (f === 'Index.html') assert.ok(a.length > 600 && a.indexOf('go') >= 0 && a.indexOf('call') >= 0, 'Index.html: only ' + a.length + ' functions found');
    n += a.length;
  });
  console.log('     ' + n + ' page functions');
});

check('same files', () => {
  assert.deepStrictEqual(fs.readdirSync(out).filter(f => f !== '.dt-build').sort(), fs.readdirSync(SRC).sort());
  assert.strictEqual(fs.readFileSync(path.join(out, 'appsscript.json'), 'utf8'), fs.readFileSync(path.join(SRC, 'appsscript.json'), 'utf8'));
});

check('the built tree carries its build id (src keeps dev)', () => {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(out, 'Util.gs'), 'utf8') + '\n;this.__id = DT_BUILD_ID;', ctx);
  assert.ok(typeof ctx.__id === 'string' && ctx.__id && ctx.__id !== 'dev', 'built DT_BUILD_ID is ' + ctx.__id);
  assert.strictEqual(ctx.__id, res.buildId);
  assert.ok(fs.readFileSync(path.join(SRC, 'Util.gs'), 'utf8').indexOf("var DT_BUILD_ID = 'dev';") >= 0, 'src/Util.gs keeps dev');
  const again = build({ src: SRC, out: tmp('id2'), buildId: 'fixed-id' });
  assert.strictEqual(again.buildId, 'fixed-id');
});

// Portal.html (the candidate and outside-interviewer links) holds template scriptlets: each is kept byte for byte in the build.
// Any other page with scriptlets must be added here. A throw-away page also shows a scriptlet script kept and a plain one minified.
check('scriptlets kept', () => {
  fs.readdirSync(SRC).filter(f => /\.html$/.test(f) && f !== 'Portal.html').forEach(f => assert.ok(!/<\?/.test(fs.readFileSync(path.join(SRC, f), 'utf8')), f + ' has scriptlets: add it to this check'));
  const ps = fs.readFileSync(path.join(SRC, 'Portal.html'), 'utf8'), pb = fs.readFileSync(path.join(out, 'Portal.html'), 'utf8');
  const lets = ps.match(/<\?[\s\S]*?\?>/g) || [];
  assert.ok(lets.length > 0, 'Portal.html has no scriptlets to check');
  lets.forEach(x => assert.ok(pb.indexOf(x) >= 0, 'Portal.html: scriptlet ' + x + ' changed'));
  assert.ok(pb.indexOf("var KIND = '<?= kind ?>', TOKEN = '<?= token ?>'") >= 0, 'Portal.html: the KIND and TOKEN line changed (doGet fills it)');
  const r = fakeRepo(), d = path.join(tmp('lets'), 'out');
  const page = '<html><body>\n  <script>\n    var who = <?= name ?>; // kept\n  </script>\n  <script>\n    function hello() { return 1; } // minified\n  </script>\n</body></html>\n';
  fs.writeFileSync(path.join(r.src, 'Page.html'), page);
  build({ src: r.src, out: d });
  const b = fs.readFileSync(path.join(d, 'Page.html'), 'utf8');
  assert.ok(b.indexOf('\n    var who = <?= name ?>; // kept\n  ') >= 0, 'the scriptlet script changed: ' + b);
  assert.ok(b.indexOf('// minified') < 0 && b.indexOf('function hello()') >= 0, 'the plain script was not minified: ' + b);
});

check('built code parses', () => {
  fs.readdirSync(out).filter(f => /\.gs$/.test(f)).forEach(f => new vm.Script(fs.readFileSync(path.join(out, f), 'utf8'), { filename: f }));
  const idx = fs.readFileSync(path.join(out, 'Index.html'), 'utf8');
  const m = idx.match(/<script>([\s\S]*?)<\/script>/);
  new vm.Script(m[1], { filename: 'Index.html script' });
});

check('smaller', () => {
  const total = fs.readdirSync(out).filter(f => f !== '.dt-build').reduce((a, f) => a + fs.statSync(path.join(out, f)).size, 0);
  assert.strictEqual(res.total, total, 'reported total ' + res.total + ' vs files ' + total);
  assert.ok(res.total < 8500000, 'total ' + res.total);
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

// Fix round 1: a folder the build did not make is never cleared. Tried on a throw-away repo in the temp folder
// (a copy of the fixture made pure), so a build that is wrong deletes nothing of ours.
const listing = (d) => fs.readdirSync(d).sort().join('|');
function fakeRepo() {
  const root = path.join(tmp('wrap'), 'repo'), s = path.join(root, 'src');   // the repo's parent is a throw-away folder too
  fs.mkdirSync(s, { recursive: true });
  const fx = path.join(__dirname, 'fixtures', 'impure');
  fs.readdirSync(fx).forEach(f => fs.copyFileSync(path.join(fx, f), path.join(s, f)));
  fs.writeFileSync(path.join(s, 'HelpHi.gs'), "var HELP_TR_HI_ = { groups: { start: 'शुरुआत' } };\n");
  fs.writeFileSync(path.join(root, 'notes.txt'), 'mine');
  fs.mkdirSync(path.join(root, '.git'));
  return { root, src: s };
}
check('out = the repo root refuses and deletes nothing', () => {
  const r = fakeRepo(), before = listing(r.root), srcBefore = listing(r.src);
  assert.throws(() => build({ src: r.src, out: r.root }), /inside|holds/);
  assert.throws(() => build({ src: r.src, out: path.dirname(r.root) }), /inside|holds/);
  const c = cp.spawnSync(process.execPath, [TOOL, '--src', 'src', '--out', '.'], { cwd: r.root, encoding: 'utf8' });
  assert.strictEqual(c.status, 1, 'CLI exit code ' + c.status);
  assert.ok(fs.existsSync(r.root), 'the repo root is gone');
  assert.strictEqual(listing(r.root), before, 'the repo root changed');
  assert.strictEqual(listing(r.src), srcBefore, 'src changed');
});

check('out = a folder with other things refuses', () => {
  const r = fakeRepo(), d = tmp('other');
  fs.writeFileSync(path.join(d, 'keep.txt'), 'mine');
  assert.throws(() => build({ src: r.src, out: d }), /not made by the build/);
  assert.strictEqual(fs.readFileSync(path.join(d, 'keep.txt'), 'utf8'), 'mine');
});

check('a second build into the same out works', () => {
  const r = fakeRepo(), d = path.join(tmp('again'), 'out');
  build({ src: r.src, out: d });
  fs.writeFileSync(path.join(d, 'Old.gs'), '// a file src no longer has');
  build({ src: r.src, out: d });
  assert.deepStrictEqual(fs.readdirSync(d).filter(f => f !== '.dt-build').sort(), fs.readdirSync(r.src).sort());
  assert.ok(fs.existsSync(path.join(d, '.dt-build')), 'no marker');
});

check('warns above the warning size', () => {
  const r = fakeRepo(), r3 = build({ src: r.src, out: tmp('warn'), warn: 100 });
  assert.ok(/^WARNING size/.test(r3.warning || ''), 'warning ' + r3.warning);
  assert.strictEqual(res.warning, null);
});

check('too big writes nothing', () => {
  const r = fakeRepo(), d = path.join(tmp('big2'), 'out');
  assert.throws(() => build({ src: r.src, out: d, limit: 100 }), /size/i);
  assert.ok(!fs.existsSync(d), 'out was made');
});

check('error lines stay short (Google names a line)', () => {
  for (const f of fs.readdirSync(out).filter(f => /\.gs$/.test(f) && !/^(HelpData|Dictionary|Countries)\.gs$/.test(f))) {
    const long = fs.readFileSync(path.join(out, f), 'utf8').split('\n').filter(l => l.length > 10000);
    assert.strictEqual(long.length, 0, f + ' has ' + long.length + ' line(s) over 10,000 characters');
  }
});

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
