#!/usr/bin/env node
// The Finance app copy of the Drop 24.4 build. Turns the readable src/ into the smaller tree that is pushed to Google (build/src/).
// Google refuses an Apps Script project above about 10 MB; src/ stays as it is and is never written.
//
//   node tools/build.js [--src <dir>] [--out <dir>] [--no-check]      (defaults src, build/src)
//
// - Then, unless --no-check, the checks (CHECKS below) run on the built tree; exit 1, naming each that failed.
//
// - The six Help data files (only `var NAME = <literal>;`) are packed as gzip + base64 into HelpData.gs, with
//   dtHelpPack_() unpacking them once a call (Help.gs calls it through dtHelpLoad_). The other five become stubs.
//   A data file that is not pure data is refused, naming the file.
// - Every .gs is minified with terser: no comments, nothing renamed (mangle off, function and class names kept).
// - Every .html: each <script> body minified the same way (a body holding template scriptlets <? ?> is kept byte
//   for byte), CSS comments and leading whitespace dropped in <style>, leading whitespace dropped elsewhere
//   (refused if a <pre> or <textarea> spans lines outside a script).
// - Util.gs: the line var DT_BUILD_ID = 'dev'; gets this build's id (short commit and UTC time); refused when not there once.
// - Any other file (appsscript.json) is copied unchanged. File names are kept, so the load order is the same.
// - Refuses (exit 1) above 9,500,000 bytes in all; warns (WARNING size …) above 8,500,000.
// - Clears the out folder only when it is empty or holds the .dt-build marker an earlier build wrote; refuses an out
//   that is src, inside src, or holds src.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const { minify_sync } = require('terser');

const ROOT = path.join(__dirname, '..');
const DATA_FILES = ['HelpData.gs', 'HelpHi.gs', 'HelpMl.gs', 'Glossary.gs', 'GlossaryHi.gs', 'GlossaryMl.gs'];
const HELP_CODE = ['Help.gs'];
const LIMIT = 9500000, WARN = 8500000;
const TERSER = { compress: false, mangle: false, keep_fnames: true, keep_classnames: true, format: { comments: false, max_line_len: 1000 } };
const STUB = '// packed into HelpData.gs\n';

function terse(code, where) {
  let r;
  try { r = minify_sync(code, TERSER); }
  catch (e) { throw new Error('terser failed on ' + where + ': ' + (e && e.message) + (e && e.line ? ' (line ' + e.line + ', col ' + e.col + ')' : '')); }
  if (r.error) throw new Error('terser failed on ' + where + ': ' + r.error.message);
  return r.code;
}

// A literal: strings, numbers (also negative), true, false, null, arrays and objects of literals (plain keys).
const LIT = { String: 1, Number: 1, True: 1, False: 1, Null: 1 };
function literalProblem(node) {
  if (!node) return 'no value';
  if (LIT[node.TYPE]) return null;
  if (node.TYPE === 'UnaryPrefix' && node.operator === '-' && node.expression.TYPE === 'Number') return null;
  if (node.TYPE === 'TemplateString' && node.segments.length === 1) return null;
  if (node.TYPE === 'Array') { for (const e of node.elements) { const p = literalProblem(e); if (p) return p; } return null; }
  if (node.TYPE === 'Object') {
    for (const p of node.properties) {
      if (p.TYPE !== 'ObjectKeyVal' || typeof p.key !== 'string') return 'a ' + p.TYPE + ' property';
      const q = literalProblem(p.value); if (q) return q;
    }
    return null;
  }
  return 'a ' + node.TYPE;
}

// Reads one Help data file: {names, values}; throws naming the file when it is not pure data.
function readData(file, code) {
  let ast;
  try { ast = minify_sync(code, { compress: false, mangle: false, format: { ast: true, code: false } }).ast; }
  catch (e) { throw new Error(file + ' does not parse: ' + (e && e.message)); }
  const names = [];
  ast.body.forEach((st, i) => {
    if (st.TYPE !== 'Var') {
      const what = st.TYPE === 'Defun' ? 'function ' + (st.name && st.name.name) : st.TYPE === 'Let' || st.TYPE === 'Const' ? st.TYPE.toLowerCase() + ' ' + st.definitions.map(d => d.name.name).join(', ') : 'a ' + st.TYPE;
      throw new Error(file + ' is not pure data: statement ' + (i + 1) + ' is ' + what + ' (only var NAME = <literal>; may be there)');
    }
    st.definitions.forEach(d => {
      const p = literalProblem(d.value);
      if (p) throw new Error(file + ' is not pure data: ' + d.name.name + ' holds ' + p);
      names.push(d.name.name);
    });
  });
  const ctx = vm.createContext({});
  vm.runInContext(code, ctx, { filename: file });
  const values = {};
  names.forEach(n => {
    const v = ctx[n], s = JSON.stringify(v);
    if (s === undefined || JSON.stringify(JSON.parse(s)) !== s) throw new Error(file + ' is not pure data: ' + n + ' does not survive JSON');
    values[n] = JSON.parse(s);
  });
  return { names, values };
}

function packHelp(datas) {
  const all = {}, names = [];
  datas.forEach(({ file, names: ns, values }) => ns.forEach(n => {
    if (n in all) throw new Error(file + ': ' + n + ' is declared in two Help data files');
    all[n] = values[n]; names.push(n);
  }));
  const z = zlib.gzipSync(Buffer.from(JSON.stringify(all), 'utf8'), { level: 9 }).toString('base64');
  return '// Drop 24.4: the Help data (' + datas.map(d => d.file).join(', ') + '), packed by tools/build.js.\n' +
    'var DT_HELP_Z = "' + z + '";\n' +
    'var ' + names.map(n => n + ' = undefined').join(', ') + ';   // set by dtHelpPack_ (= undefined: a vm context, as the simulator uses, keeps only declarations with a value)\n' +
    '// Unpacks the Help data once a call; Help.gs calls it through dtHelpLoad_ before reading any of it.\n' +
    'function dtHelpPack_() {\n' +
    '  if (dtHelpPack_.done) return;\n' +
    "  var d = JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(DT_HELP_Z), 'application/x-gzip')).getDataAsString('UTF-8'));\n" +
    names.map(n => '  ' + n + ' = d[' + JSON.stringify(n) + '];\n').join('') +
    '  dtHelpPack_.done = true;\n' +
    '}\n';
}

function buildHtml(name, text) {
  const out = [];
  const re = /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi;
  let last = 0, m, n = 0;
  const rest = (s) => {
    // outside scripts: <pre> and <textarea> must open and close on one line
    s.split(/\r?\n/).forEach((line, i) => {
      ['pre', 'textarea'].forEach(tag => {
        const o = (line.match(new RegExp('<' + tag + '\\b', 'gi')) || []).length, c = (line.match(new RegExp('</' + tag + '\\s*>', 'gi')) || []).length;
        if (o !== c) throw new Error(name + ': a <' + tag + '> spans lines (' + line.trim().slice(0, 80) + '); leading whitespace cannot be dropped safely');
      });
    });
    s = s.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (all, a, css, b) => a + css.replace(/\/\*[\s\S]*?\*\//g, '') + b);
    return s.split(/\r?\n/).map(l => l.replace(/^[ \t]+/, '')).filter((l, i, arr) => l !== '' || i === arr.length - 1).join('\n');
  };
  while ((m = re.exec(text))) {
    out.push(rest(text.slice(last, m.index)));
    n++;
    const body = m[2];
    if (/<\?/.test(body)) out.push(m[1] + body + m[3]);           // template scriptlets: kept byte for byte
    else out.push(m[1] + '\n' + terse(body, name + ' <script> ' + n) + '\n' + m[3]);
    last = re.lastIndex;
  }
  out.push(rest(text.slice(last)));
  return out.join('');
}

function partOf(f) {
  if (DATA_FILES.indexOf(f) >= 0 || HELP_CODE.indexOf(f) >= 0) return 'help';
  if (f === 'Index.html') return 'index';
  if (/\.html$/i.test(f)) return 'html';
  if (f === 'Dictionary.gs') return 'dictionary';
  return 'server';
}

function sizes(list) {
  const parts = { help: 0, index: 0, html: 0, server: 0, dictionary: 0 };
  let total = 0;
  list.forEach(({ name, bytes }) => { parts[partOf(name)] += bytes; total += bytes; });
  return { parts, total };
}

// The build clears its out folder only when it is empty or carries the marker an earlier build wrote.
const MARKER = '.dt-build';
function checkOut(out) {
  if (!fs.existsSync(out)) return;
  if (!fs.statSync(out).isDirectory()) throw new Error(out + ' is a file, not a folder; the build refuses it');
  const has = fs.readdirSync(out);
  if (has.length && has.indexOf(MARKER) < 0) throw new Error(out + ' holds files not made by the build (no ' + MARKER + ' marker); the build clears only its own folder, so it refuses. Pick an empty or new folder.');
}

/** build({src, out, limit, warn}) -> {total, parts, files, before, warning}; throws when refused. */
function build(opts) {
  opts = opts || {};
  const src = path.resolve(opts.src || path.join(ROOT, 'src'));
  const out = path.resolve(opts.out || path.join(ROOT, 'build', 'src'));
  const limit = opts.limit == null ? LIMIT : opts.limit, warnAt = opts.warn == null ? WARN : opts.warn;
  const inside = (a, b) => { const r = path.relative(b, a); return !r || (!r.startsWith('..') && !path.isAbsolute(r)); };   // a is b or inside b
  if (inside(out, src)) throw new Error('the build never writes into src: ' + out + ' is inside ' + src);
  if (inside(src, out)) throw new Error('the build never clears a folder that holds src: ' + out + ' holds ' + src);
  checkOut(out);
  const names = fs.readdirSync(src).sort();
  names.forEach(f => { if (!fs.statSync(path.join(src, f)).isFile()) throw new Error(f + ' in ' + src + ' is a folder; the build takes files only'); });

  const read = {};
  names.forEach(f => { read[f] = fs.readFileSync(path.join(src, f)); });
  const result = {};
  // Help data
  const present = DATA_FILES.filter(f => read[f]);
  if (present.length) {
    if (!read['HelpData.gs']) throw new Error('Help data files without HelpData.gs: ' + present.join(', '));
    const datas = present.map(f => Object.assign({ file: f }, readData(f, read[f].toString('utf8'))));
    present.forEach(f => { result[f] = f === 'HelpData.gs' ? packHelp(datas) : STUB; });
  }
  // Drop 24.5: the build's own id on Util.gs's DT_BUILD_ID line, so a list kept on a device is not taken as up to date across deployments
  const buildId = opts.buildId || buildIdNow();
  if (read['Util.gs']) {
    const u = read['Util.gs'].toString('utf8'), line = "var DT_BUILD_ID = 'dev';", at = u.split(line).length - 1;
    if (at !== 1) throw new Error("Util.gs must hold the line " + line + " exactly once (found " + at + "); the build writes its id there");
    read['Util.gs'] = Buffer.from(u.replace(line, 'var DT_BUILD_ID = ' + JSON.stringify(buildId) + ';'), 'utf8');
  }
  names.forEach(f => {
    if (f in result) return;
    if (/\.gs$/i.test(f)) result[f] = terse(read[f].toString('utf8'), f) + '\n';
    else if (/\.html$/i.test(f)) result[f] = buildHtml(f, read[f].toString('utf8'));
    else result[f] = read[f];                                         // appsscript.json and anything else: unchanged
  });

  const files = names.map(f => ({ name: f, before: read[f].length, after: Buffer.byteLength(result[f]) }));
  const before = sizes(files.map(x => ({ name: x.name, bytes: x.before })));
  const after = sizes(files.map(x => ({ name: x.name, bytes: x.after })));
  if (after.total > limit) throw new Error('size ' + after.total + ' bytes is above the limit of ' + limit + ' bytes; nothing written');
  const warning = after.total > warnAt ? 'WARNING size ' + after.total + ' bytes is above ' + warnAt + ' bytes (Google refuses about 10 MB)' : null;

  checkOut(out);
  if (fs.existsSync(out)) fs.rmSync(out, { recursive: true, force: true });   // empty, or made by an earlier build (checkOut)
  fs.mkdirSync(out, { recursive: true });
  names.forEach(f => fs.writeFileSync(path.join(out, f), result[f]));
  fs.writeFileSync(path.join(out, MARKER), 'Made by tools/build.js from ' + src + '. The next build clears this folder.\n');
  return { total: after.total, parts: after.parts, files, before, warning, out, buildId };
}

/** The short commit and the time (UTC) of this build: a different id for every build, also of an unchanged commit. */
function buildIdNow() {
  let c = '';
  try { c = require('child_process').execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) {}
  return (c ? c + '-' : '') + new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
}

function report(r) {
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const rows = [['Help', 'help'], ['Index.html', 'index'], ['other html', 'html'], ['server code', 'server'], ['dictionary', 'dictionary']];
  console.log('Built ' + r.files.length + ' files into ' + r.out + ' (build ' + r.buildId + ')');
  console.log('part'.padEnd(14) + 'src'.padStart(12) + 'built'.padStart(12));
  rows.forEach(([label, k]) => console.log(label.padEnd(14) + fmt(r.before.parts[k]).padStart(12) + fmt(r.parts[k]).padStart(12)));
  console.log('total'.padEnd(14) + fmt(r.before.total).padStart(12) + fmt(r.total).padStart(12));
  if (r.warning) console.log(r.warning);
}

// The checks run on the built tree before it can be pushed: each a child process with DT_SRC set to the output, so the simulator
// and the page tests load the built files. Screenshots and test pages go to a temp folder (SHOTS), never into tests/sim.
const CHECKS = [
  ['load order', ['tests/sim/loadorder.js']],
  ['help', ['tests/sim/help.js']],
  ['same answers as src', ['tests/build/same.js', '--src', '<src>', '--built', '<out>']],
  ['page: the app on a phone (uifinance)', ['tests/sim/uifinance.js']],
  ['page: chart, opening balances and vouchers (ui101)', ['tests/sim/ui101.js']],
  ['page: the direct bill (ui22)', ['tests/sim/ui22.js']],
];
function runChecks(src, out) {
  const { spawnSync } = require('child_process');
  const os = require('os');
  const shots = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-build-shots-'));
  let bad = 0;
  try {
    CHECKS.forEach(([name, argv]) => {
      const t0 = Date.now();
      const a = argv.map(x => x === '<src>' ? src : x === '<out>' ? out : x);
      a[0] = path.join(ROOT, a[0]);
      const r = spawnSync(process.execPath, a, { cwd: ROOT, env: Object.assign({}, process.env, { DT_SRC: out, SHOTS: shots }), encoding: 'utf8', maxBuffer: 1 << 28 });
      const secs = ((Date.now() - t0) / 1000).toFixed(0) + ' s';
      if (r.status === 0) console.log('check ' + name + ': OK (' + secs + ')');
      else {
        bad++;
        console.log('check ' + name + ': FAILED (' + secs + ', exit ' + r.status + ')');
        const lines = ((r.stdout || '') + (r.stderr || '') + (r.error ? '\n' + r.error.message : '')).split(/\r?\n/);
        const fails = lines.filter(l => /^FAIL/.test(l));
        (fails.length ? fails : lines.slice(-15)).slice(0, 20).forEach(l => console.log('    ' + l.slice(0, 300)));
      }
    });
  } finally { fs.rmSync(shots, { recursive: true, force: true }); }
  return bad;
}

if (require.main === module) {
  const args = process.argv.slice(2), opts = {};
  let check = true;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--src') opts.src = args[++i];
    else if (args[i] === '--out') opts.out = args[++i];
    else if (args[i] === '--no-check') check = false;
    else { console.error('Unknown argument ' + args[i] + '. Use: node tools/build.js [--src <dir>] [--out <dir>] [--no-check]'); process.exit(1); }
  }
  let r;
  try { r = build(opts); report(r); }
  catch (e) { console.error('BUILD REFUSED: ' + (e && e.message || e)); process.exit(1); }
  if (check) {
    const bad = runChecks(path.resolve(opts.src || path.join(ROOT, 'src')), r.out);
    if (bad) { console.error('BUILD CHECKS FAILED: ' + bad + ' of ' + CHECKS.length + '; do not push this tree'); process.exit(1); }
    console.log('All ' + CHECKS.length + ' checks OK');
  } else console.log('Checks skipped (--no-check)');
}

module.exports = { build, DATA_FILES, CHECKS };
