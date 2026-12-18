// Drop 26 task 4: test results graded against the specification; a trial passes or fails (server). Trial 1 of "Neem bio-pesticide"
// (rnd26.js): a result on the draft is refused; once made, Lalu (Lab technician) enters pH 7.0 → good, the trial is testing; Cell count
// "abc" is refused, 2e8 good; Contamination pass → every mandatory line good → passed (Moisture optional, not entered). Moisture 9 is
// rejected but optional: still passed. pH again 8.0 → rejected → failed; the 7.0 stays in the table, the cell shows 8.0 (2 results).
// A retired line, another project's line, Sam (Sales manager) refused; the edit log keeps both pH rows.
const { check, done } = require('./lib.js');
const rnd = require('./rnd26.js');
const c = rnd.setup('2604'), { ok, dt, users, ids } = c, { hari, sona, lalu, sam, gm } = users;
const err = r => (r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ');
const code = r => (r.errors || [])[0] && r.errors[0].code;
const S = c.spec, today = dtIstYmd_(new Date());

// ---- the helper builds trial 1 as drop26c
let t = rnd.trial(c);
check('helper: trial 1 is a draft of ₹381.50, ₹38.15 a KGS against a target of ₹120', t.trial.status === 'draft' && t.trial.costTotal === 381.5 && t.trial.costPerUnit === 38.15 && t.trial.target === 120, t.trial);
check('helper: the specification has four lines, Moisture optional', Object.keys(S).length === 4 && S['Moisture'].mandatory === false && S['pH'].mandatory && S['Cell count'].min === 1e8, Object.keys(S));
const tid = t.trial.id;
check('a draft shows no test button and an empty grid of the four lines', t.can.test === false && t.tests.lines.length === 4 && t.tests.cols.length === 1 && t.tests.cols[0].pointId === null && Object.keys(t.tests.cells).length === 0, t.tests);

let r = api('rnd.result', { trialId: tid, specLineId: S['pH'].id, value: '7.0' }, lalu);
check('a result on a draft trial is refused with a field error naming the status', !r.ok && /trialId/.test(err(r)) && /draft/i.test(err(r)), err(r));

t = ok(api('rnd.trialMade', { id: tid, madeOn: today }, sona), 'made');
check('made: Lalu (who holds rnd.test_result.create) may enter results; Sam cannot open it', ok(api('rnd.trialGet', { id: tid }, lalu), 'g').can.test === true && !api('rnd.trialGet', { id: tid }, sam).ok);
check('the GM sees the trial but may not enter results', ok(api('rnd.trialGet', { id: tid }, gm), 'g gm').can.test === false);

// ---- pH 7.0: good, testing
r = ok(api('rnd.result', { trialId: tid, specLineId: S['pH'].id, value: '7.0', note: '1:10 in water' }, lalu), 'ph 7');
check('pH 7.0 is good; the trial moves to testing', r.result.grade === 'good' && r.trialStatus === 'testing' && Store.get('rnd.trial', tid).status === 'testing', r);
const ph1 = Store.find('rnd.test_result', x => x.trial_id === tid && x.spec_line_id === S['pH'].id)[0];
check('the row keeps 7.0 as typed, its number, today, by Lalu, the note', ph1.value === '7.0' && Number(ph1.number_value) === 7 && dtYmd_(ph1.tested_on) === today && ph1.tested_by_user_id === ids.lalu && ph1.method_note === '1:10 in water' && !ph1.point_id, ph1);

// ---- Cell count: "abc" refused, 2e8 good; Contamination pass → passed
r = api('rnd.result', { trialId: tid, specLineId: S['Cell count'].id, value: 'abc' }, lalu);
check('Cell count "abc" is refused with a field error on the value', !r.ok && /^value: /.test(err(r)), err(r));
r = api('rnd.result', { trialId: tid, specLineId: S['Contamination'].id, value: 'maybe' }, lalu);
check('Contamination "maybe" is refused (pass or fail)', !r.ok && /value/.test(err(r)), err(r));
r = api('rnd.result', { trialId: tid, specLineId: S['Cell count'].id, value: '2e8', testedOn: '2099-01-01' }, lalu);
check('a test day after today is refused', !r.ok && /testedOn/.test(err(r)), err(r));
r = ok(api('rnd.result', { trialId: tid, specLineId: S['Cell count'].id, value: '2e8' }, lalu), 'cell');
check('Cell count 2e8 is good; still testing (Contamination not in)', r.result.grade === 'good' && r.trialStatus === 'testing', r);
r = ok(api('rnd.result', { trialId: tid, specLineId: S['Contamination'].id, value: 'pass' }, lalu), 'cont');
check('Contamination pass: every mandatory line good → passed (Moisture optional, not entered)', r.result.grade === 'good' && r.trialStatus === 'passed', r);

// ---- Moisture 9: optional and rejected, still passed
r = ok(api('rnd.result', { trialId: tid, specLineId: S['Moisture'].id, value: '9' }, lalu), 'moist');
check('Moisture 9 (above 8) is rejected but optional: still passed', r.result.grade === 'rejected' && r.trialStatus === 'passed', r);

// ---- pH again 8.0: rejected → failed; the earlier row stays
r = ok(api('rnd.result', { trialId: tid, specLineId: S['pH'].id, value: '8.0' }, sona), 'ph 8');
check('pH 8.0 is rejected → the trial failed', r.result.grade === 'rejected' && r.trialStatus === 'failed' && Store.get('rnd.trial', tid).status === 'failed', r);
const phRows = Store.find('rnd.test_result', x => x.trial_id === tid && x.spec_line_id === S['pH'].id);
check('both pH rows are kept (7.0 and 8.0)', phRows.length === 2 && phRows.map(x => x.value).sort().join() === '7.0,8.0', phRows.map(x => x.value));
t = ok(api('rnd.trialGet', { id: tid }, lalu), 'get');
const cell = t.tests.cells[S['pH'].id + '|0'];
check('the pH cell shows 8.0, rejected, by Sona, 2 results', cell && cell.value === '8.0' && cell.grade === 'rejected' && cell.count === 2 && cell.by === 'Sona' && cell.testedOn === today, cell);
check('the grid: Cell count 2e8 good, Contamination pass good, Moisture 9 rejected', t.tests.cells[S['Cell count'].id + '|0'].grade === 'good' && t.tests.cells[S['Contamination'].id + '|0'].value === 'pass' && t.tests.cells[S['Moisture'].id + '|0'].grade === 'rejected', t.tests.cells);
check('the grid lines carry parameter, unit, kind, mandatory and limits', t.tests.lines.map(l => l.parameter).join() === 'Cell count,pH,Contamination,Moisture' && t.tests.lines[1].min === 6.5 && t.tests.lines[1].max === 7.5 && t.tests.lines[3].mandatory === false && t.tests.lines[0].kind === 'number', t.tests.lines);
check('the first test column is done (every line has a result)', t.tests.cols[0].status === 'done', t.tests.cols);
check('Lalu still sees no cost on the trial', !('costTotal' in t.trial) && !t.lines, Object.keys(t.trial));
check('no shelf-life flag without check points', dtRndShelfFlag_(tid) === false);
r = ok(api('rnd.result', { trialId: tid, specLineId: S['pH'].id, value: '7.2' }, lalu), 'ph back');
check('pH 7.2 again: the latest counts → passed again', r.trialStatus === 'passed', r);

// ---- refusals
const ph = S['pH'], cont = S['Contamination'];
ok(api('rnd.specRetire', { id: S['Moisture'].id, reason: 'Method changed' }, sona), 'retire');
r = api('rnd.result', { trialId: tid, specLineId: S['Moisture'].id, value: '5' }, lalu);
check('a result against a retired spec line is refused', !r.ok && /specLineId/.test(err(r)), err(r));
t = ok(api('rnd.trialGet', { id: tid }, lalu), 'get2');
check('the retired line stays in the grid (it has a result), marked retired', t.tests.lines.some(l => l.specLineId === S['Moisture'].id && l.status === 'retired'), t.tests.lines);
const p2 = ok(api('rnd.projectSave', { name: 'Seaweed growth promoter', productType: 'growth_promoter', form: 'liquid' }, hari), 'p2').project;
const other = ok(api('rnd.specSave', { projectId: p2.id, parameterId: c.par('pH'), min: 5, max: 6, mandatory: true }, hari), 'other').spec[0];
r = api('rnd.result', { trialId: tid, specLineId: other.id, value: '5.5' }, lalu);
check("a result against another project's spec line is refused", !r.ok && /specLineId/.test(err(r)), err(r));
r = api('rnd.result', { trialId: tid, specLineId: ph.id, value: '7' }, sam);
check('Sam (Sales manager) is refused', !r.ok && code(r) === 'no_access', r);
r = api('rnd.result', { trialId: tid, specLineId: ph.id, value: '7', pointId: 'nope' }, lalu);
check('a check point that is not of this trial is refused', !r.ok && /pointId/.test(err(r)), err(r));

// a dropped trial takes no results
const t2 = ok(api('rnd.trialVersion', { id: tid, changes: 'Less talc' }, sona), 'v2');
ok(api('rnd.trialMade', { id: t2.trial.id, madeOn: today }, sona), 'made 2');
ok(api('rnd.result', { trialId: t2.trial.id, specLineId: cont.id, value: 'fail' }, lalu), 'fail 2');
check('version 2: Contamination fail → failed at once', Store.get('rnd.trial', t2.trial.id).status === 'failed');
ok(api('rnd.trialDrop', { id: t2.trial.id, reason: 'Contaminated batch' }, sona), 'drop 2');
r = api('rnd.result', { trialId: t2.trial.id, specLineId: ph.id, value: '7' }, lalu);
check('a dropped trial takes no results; the message says dropped', !r.ok && /trialId/.test(err(r)) && /dropped/i.test(err(r)), err(r));
check('a dropped trial shows no test button', ok(api('rnd.trialGet', { id: t2.trial.id }, lalu), 'g3').can.test === false);

// ---- the edit log and the project's spec
const log = Store.find('wf.audit_log', a => a.schema_table === 'rnd.test_result' && a.action === 'insert' && phRows.some(x => x.id === a.record_id));
check('the edit log has both pH rows', log.length === 2, log.length);
check('the trial moves are in the edit log (made → testing, testing → passed, passed → failed)', Store.find('wf.audit_log', a => a.record_id === tid && a.action === 'status').length >= 4, Store.find('wf.audit_log', a => a.record_id === tid && a.action === 'status').map(a => a.reason));
const pg = ok(api('rnd.projectGet', { id: c.project.id }, sona), 'pg');
// a project with no mandatory line: its first result never passes a trial
const p3 = ok(api('rnd.projectSave', { name: 'Neem soap', productType: 'insecticide', form: 'liquid' }, sona), 'p3').project;
const opt = ok(api('rnd.specSave', { projectId: p3.id, parameterId: c.par('pH'), min: 6, max: 8, mandatory: false }, sona), 'opt').spec[0];
const t3 = rnd.trial(Object.assign({}, c, { project: p3 }), { made: true });
r = ok(api('rnd.result', { trialId: t3.trial.id, specLineId: opt.id, value: '7' }, lalu), 'opt res');
check('no mandatory line: a good result leaves the trial testing, never passed', r.result.grade === 'good' && r.trialStatus === 'testing' && Store.get('rnd.trial', t3.trial.id).status === 'testing', r);
check('the project marks pH and Moisture as having results; the other project\'s pH none', pg.spec.find(x => x.id === ph.id).hasResults && pg.spec.find(x => x.id === S['Moisture'].id).hasResults && !ok(api('rnd.projectGet', { id: p2.id }, hari), 'pg2').spec[0].hasResults);
done();
