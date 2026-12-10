// Runs a scenario (a case file or a pack folder) on the simulator or the hosted test copy and writes the step-by-step report.
//   npm run scenarios -- cases/example-reject.js --target sim
//   npm run scenarios -- packs/manufacturing --target test [--push] [--resume]
// The same steps go to the engine in the app (src/Scenario.gs: scenarioRun), in this process (sim) or through `clasp run` (test).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { write } = require('./lib/report.js'), { stamp, nowIst } = require('./lib/dates.js');
const ROOT = path.join(__dirname, '../..');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf('--' + n); return i < 0 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const what = args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--target' && args[args.indexOf(a) - 1] !== '--out');
const target = opt('target') || 'sim', outDir = path.resolve(opt('out') || path.join(__dirname, 'reports'));
if (!what || !['sim', 'test'].includes(target)) { console.log('Usage: run.js <case file or pack folder> --target sim|test [--push] [--resume] [--out dir]'); process.exit(2); }

const file = path.resolve(__dirname, what), sc = require(file);
const name = sc.title || path.basename(file, '.js');
if (target === 'test' && sc.target === 'sim') { console.log('This scenario runs on the simulator only: ' + (sc.why || 'it needs the test clock.')); process.exit(2); }
// a refusal the scenario expects (or a master that may be there already) must not stop the engine
const steps = sc.steps.concat([{ id: 'final-check', as: 'dt', do: '@integrity', with: {}, keep: { problems: 'problems', booksDiff: 'booksDiff', stockDiff: 'stockDiff' }, label: 'Closing checks: books, stock and the nightly integrity check' }])
  .map(s => Object.assign({}, s, { mayFail: !!(s.expect && (s.expect.ok === false || s.expect.okOrDuplicate)) }));
const wire = s => ({ id: s.id, as: s.as || 'dt', do: s.do, with: s.with || {}, keep: s.keep || {}, mayFail: s.mayFail });

/* ------------------------------------------------------------ the two ways to reach the engine */
let callEngine, where = null;
let clock = null;   // the simulator's clock: a step `do: '@clock'` with {at: 'YYYY-MM-DDTHH:MM'} (India time) or {hours: n} moves it (sim only)
if (target === 'sim') {
  const Real = Date; let shift = 0;
  class SimDate extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
  global.Date = SimDate;
  clock = p => { if (p.at) shift = new Real(p.at + ':00+05:30').getTime() - Real.now(); else if (p.hours !== undefined) shift += p.hours * 3600000; else throw new Error('@clock needs at or hours'); return new Real(Real.now() + shift + 19800000).toISOString().slice(0, 16).replace('T', ' '); };
  const log = console.log, argv = process.argv; console.log = () => {}; process.argv = argv.slice(0, 2);   // run.js reads extra arguments as source files
  process.env.DT_DOCS = '1'; process.env.DT_PV = '1';   // keep the party settings as a real system has them
  const { signInAs } = require('../sim/lib.js');   // a fresh simulated system: setupAll twice, every library file and the engine
  signInAs('digitrans.admin', '246810', '730519');   // the DigiTrans account sets its own PIN first, as a person does
  console.log = log; process.argv = argv;
  global.DT_SIM_ = true; PropertiesService.getScriptProperties().setProperty('ALLOW_SCENARIOS', 'yes');
  where = { client: 'simulator', dd: DT.DD_VERSION };
  callEngine = batch => JSON.parse(scenarioRun(batch));
} else {
  const claspJs = path.join(cp.execSync('npm root -g').toString().trim(), '@google', 'clasp', 'build', 'src', 'index.js');
  const clasp = (fnArgs, label) => {
    const r = cp.spawnSync(process.execPath, [claspJs, '-u', 'test', '-P', '.clasp.test.json'].concat(fnArgs), { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) { console.log(label + ' failed:\n' + (r.error ? String(r.error) + '\n' : '') + (r.stdout || '') + (r.stderr || '')); process.exit(1); }
    return (r.stdout || '').trim();
  };
  const parse = (text, label) => {   // the engine answers a JSON string, which clasp prints as it is
    try { return JSON.parse(text.trim()); } catch (e) { console.log(label + ': not an answer from the engine; stopping.\n' + text); process.exit(1); }
  };
  if (opt('push')) { console.log('--push is retired (Drop 24.4): push the slim build with  node tools/deploy.js test "<description>"  first, then run without --push.'); process.exit(2); }
  where = parse(clasp(['run', 'whereAmI'], 'whereAmI'), 'whereAmI');
  if (!where || !where.client || where.client === 'demo') { console.log('Refused: the test copy answered as ' + JSON.stringify(where)); process.exit(1); }
  callEngine = batch => parse(clasp(['run', 'scenarioRun', '-p', JSON.stringify([JSON.stringify(batch)])], 'scenarioRun'), 'scenarioRun');
}

/* ------------------------------------------------------------ run in batches */
// The engine keeps the run's state (values, sessions, the last step finished) inside the script under the run id, saved after
// every step; the state file here keeps the run id and the answers. --resume carries on after the last step the engine finished,
// so a batch cut off, or whose answer was lost on the way back, repeats no save. Sessions never come back here.
const LIMIT = 12000, started = nowIst();
const stateFile = path.join(outDir, path.basename(file, '.js') + '-' + target + '.state.json');
const wired = steps.map(wire);
let results = [], runId = path.basename(file, '.js').replace(/[^\w-]/g, '') + '-' + stamp() + '-' + Math.random().toString(36).slice(2, 8), i = 0, stoppedAt = null;
if (opt('resume')) {
  if (target === 'sim') { console.log('The simulator starts empty each run: --resume is for the test copy.'); process.exit(2); }
  const st = JSON.parse(fs.readFileSync(stateFile, 'utf8')); results = st.results; runId = st.runId; i = st.next;
  console.log('Resuming run ' + runId + ' from step ' + (i + 1) + ' of ' + steps.length + ' (steps the engine finished already are not run again).');
}
fs.mkdirSync(outDir, { recursive: true });
const keepState = next => fs.writeFileSync(stateFile, JSON.stringify({ runId, next, results }));
keepState(i);
while (i < steps.length) {
  if (steps[i].do === '@clock') {   // moved here, between the engine's calls
    if (!clock) { console.log('Step ' + (i + 1) + ' moves the clock: the simulator only.'); process.exit(2); }
    const now = clock(steps[i].with || {}); results[i] = { i, id: steps[i].id, ok: true, errors: [], kept: { now }, txIds: [], audit: [], ms: 0 }; process.stdout.write('.');
    i++; keepState(i); continue;
  }
  let end = steps.length;   // the simulator takes everything up to the next clock step at once; the test copy what fits one command line
  if (target === 'sim') { const c = steps.findIndex((s, k) => k > i && s.do === '@clock'); if (c > 0) end = c; }
  if (target === 'test') { const size = n => JSON.stringify([JSON.stringify({ runId, steps: wired.slice(i, n), base: i, from: i, vars: {} })]).length; end = i + 1; while (end < steps.length && size(end + 1) < LIMIT) end++; if (size(end) >= LIMIT * 2) { console.log('Step ' + (i + 1) + ' is too long for one call (' + size(end) + ' characters): split it.'); process.exit(1); } }
  const ans = callEngine({ runId, steps: wired.slice(i, end), base: i, from: i, vars: sc.vars || {} });
  if (!ans || !ans.ok) { console.log('The engine refused: ' + (ans && ans.error)); process.exit(1); }
  ans.results.forEach(r => { results[r.i] = r; process.stdout.write(r.ok ? '.' : (steps[r.i].mayFail ? 'x' : 'X')); });
  for (let k = i; k <= ans.done; k++) if (!results[k]) results[k] = { i: k, id: steps[k].id, ok: true, lost: true, errors: [], kept: {}, txIds: [], audit: [], ms: 0 };
  const next = ans.next === null ? end : ans.next;
  keepState(next);
  if (ans.next === null) { i = end; continue; }
  if (results[ans.next] && !results[ans.next].ok) { stoppedAt = ans.next; break; }   // refused where it should not have been
  if (!ans.results.length) { stoppedAt = i; break; }
  i = ans.next;   // the engine's time limit: carry on with the next call
}

process.stdout.write('\n');

/* ------------------------------------------------------------ the report */
const rel = path.relative(__dirname, file).replace(/\\/g, '/');
const rep = write({ name, story: sc.story, target, where, steps, results, stoppedAt,
  started, ended: nowIst(),
  command: 'npm run scenarios -- ' + rel + ' --target ' + target });
const out = path.join(outDir, path.basename(file, '.js') + '-' + target + '-' + stamp() + '.md');
fs.writeFileSync(out, rep.text);
console.log((rep.problems ? rep.problems + ' finding(s)' : 'Every step as expected') + '. Report: ' + path.relative(ROOT, out));
process.exitCode = rep.problems ? 1 : 0;
