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
if (target === 'sim') {
  const log = console.log, argv = process.argv; console.log = () => {}; process.argv = argv.slice(0, 2);   // run.js reads extra arguments as source files
  process.env.DT_DOCS = '1'; process.env.DT_PV = '1';   // keep the party settings as a real system has them
  require('../sim/lib.js');   // a fresh simulated system: setupAll twice, every library file and the engine
  console.log = log; process.argv = argv;
  global.DT_SIM_ = true; PropertiesService.getScriptProperties().setProperty('ALLOW_SCENARIOS', 'yes');
  where = { client: 'simulator', dd: DT.DD_VERSION };
  callEngine = batch => JSON.parse(scenarioRun(batch));
} else {
  const claspJs = path.join(cp.execSync('npm root -g').toString().trim(), '@google', 'clasp', 'build', 'src', 'index.js');
  const clasp = (fnArgs, label) => {
    const r = cp.spawnSync(process.execPath, [claspJs, '-u', 'test', '-P', '.clasp.test.json'].concat(fnArgs), { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) { console.log(label + ' failed:\n' + (r.stdout || '') + (r.stderr || '')); process.exit(1); }
    return (r.stdout || '').trim();
  };
  const parse = (text, label) => {   // clasp prints a returned string quoted, an object as JavaScript
    const t = text.trim();
    try { return JSON.parse(t); } catch (e) { /* not plain JSON */ }
    try { const v = JSON.parse(t); if (typeof v === 'string') return JSON.parse(v); } catch (e) { /* not a JSON string */ }
    try { return JSON.parse((0, eval)('(' + t + ')')); } catch (e) { /* not a quoted JavaScript string */ }
    try { return (0, eval)('(' + t + ')'); } catch (e) { console.log(label + ': not an answer from the engine:\n' + t); process.exit(1); }
  };
  if (opt('push')) { console.log('Pushing the code to the test copy…'); clasp(['push', '-f'], 'Push'); }
  where = parse(clasp(['run', 'whereAmI'], 'whereAmI'), 'whereAmI');
  if (!where || !where.client || where.client === 'demo') { console.log('Refused: the test copy answered as ' + JSON.stringify(where)); process.exit(1); }
  callEngine = batch => {
    const r = parse(clasp(['run', 'scenarioRun', '-p', JSON.stringify([JSON.stringify(batch)])], 'scenarioRun'), 'scenarioRun');
    return typeof r === 'string' ? JSON.parse(r) : r;
  };
}

/* ------------------------------------------------------------ run in batches */
// After each batch the state is saved; --resume carries on from it (a run cut off by the time limit repeats no save).
const LIMIT = 24000, started = nowIst();
const stateFile = path.join(outDir, path.basename(file, '.js') + '-' + target + '.state.json');
const wired = steps.map(wire);
let results = [], vars = sc.vars || {}, tokens = {}, i = 0, stoppedAt = null;
if (opt('resume')) {
  if (target === 'sim') { console.log('The simulator starts empty each run: --resume is for the test copy.'); process.exit(2); }
  const st = JSON.parse(fs.readFileSync(stateFile, 'utf8')); results = st.results; vars = st.vars; tokens = st.tokens; i = st.next;
  console.log('Resuming at step ' + (i + 1) + ' of ' + steps.length + '.');
}
fs.mkdirSync(outDir, { recursive: true });
while (i < steps.length) {
  let end = steps.length;   // the simulator takes everything at once; the test copy what fits one command line
  if (target === 'test') { end = i + 1; while (end < steps.length && JSON.stringify(wired.slice(i, end + 1)).length < LIMIT) end++; }
  const ans = callEngine({ steps: wired.slice(i, end), base: i, from: i, vars, tokens });
  if (!ans.ok) { console.log('The engine refused: ' + ans.error); process.exit(1); }
  ans.results.forEach(r => { results[r.i] = r; process.stdout.write(r.ok ? '.' : (steps[r.i].mayFail ? 'x' : 'X')); });
  vars = ans.vars; tokens = ans.tokens;
  const next = ans.next === null ? end : ans.next;
  fs.writeFileSync(stateFile, JSON.stringify({ next, vars, tokens, results }));
  if (ans.next === null) { i = end; continue; }
  if (results[ans.next] && !results[ans.next].ok) { stoppedAt = ans.next; break; }   // refused where it should not have been
  if (!ans.results.length) { stoppedAt = i; break; }
  i = ans.next;   // the 4-minute stop: carry on with the next call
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
