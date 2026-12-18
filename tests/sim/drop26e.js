// Drop 26 task 5: shelf-life studies, check points and nightly reminders (server). Trial 1 of "Neem bio-pesticide" (rnd26.js) is made on
// 1 Dec 2026 (the clock moved) and passes its first test. A study at 54 °C accelerated from 1 Dec with days "0,14" → points due 1 Dec and
// 15 Dec; the project moves to shelf life. The night of 1 Dec tells Sona (the maker), Lalu and Hari (who enter results) once each about
// day 0; a second run tells nobody. Four results at day 0 → the point is done. On 10 Dec the due list has day 14 (not late), on 16 Dec
// late. pH 8.0 at day 14 is rejected → the shelf-life flag, the trial still passed; all four lines → the study is done. A second study
// stopped with a reason: its points are skipped and never told. A third study: day 10 skipped by hand; RND switched off on its day 0 →
// the night says off and writes nothing; on again the next day → day 0 is told; its results → the study is done.
const { check, done } = require('./lib.js');
const rnd = require('./rnd26.js');
const c = rnd.setup('2605'), { ok, dt, users, ids } = c, { hari, sona, lalu, sam } = users;
const err = r => (r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ');
const code = r => (r.errors || [])[0] && r.errors[0].code;
const S = c.spec, LINES = ['Cell count', 'pH', 'Contamination', 'Moisture'], GOOD = { 'Cell count': '2e8', 'pH': '7.0', 'Contamination': 'pass', 'Moisture': '5' };
const clock = ymd => { DT_NOW_ = () => new Date(ymd + 'T10:00:00+05:30'); };
const companyId = Store.find('mdm.user', u => u.id === ids.sona)[0].company_id;
const night = () => dtRndNightly_(Jobs.sysUser(companyId));
const notes = (uid, tid) => Store.find('wf.notification', n => n.recipient_id === uid && n.link === 'rndTrial|rnd.trial|' + tid);
const pointsOf = sid => Store.find('rnd.stability_point', x => x.study_id === sid).sort((a, b) => Number(a.day) - Number(b.day));

clock('2026-12-01');
let t = rnd.trial(c);
const tid = t.trial.id;
let r = api('rnd.studyStart', { trialId: tid, condition: 'c54_accelerated', startOn: '2026-12-01', days: '0,14' }, sona);
check('a study on a draft trial is refused with a field error', !r.ok && /trialId/.test(err(r)) && /draft/i.test(err(r)), err(r));
ok(api('rnd.trialMade', { id: tid, madeOn: '2026-12-01' }, sona), 'made');
['Cell count', 'pH', 'Contamination'].forEach(n => ok(api('rnd.result', { trialId: tid, specLineId: S[n].id, value: GOOD[n] }, lalu), 'first ' + n));
check('the first test passes the trial', Store.get('rnd.trial', tid).status === 'passed');

// ---- refusals
const start = (p, who) => api('rnd.studyStart', Object.assign({ trialId: tid, condition: 'c54_accelerated', startOn: '2026-12-01', days: '0,14' }, p), who || sona);
r = start({ days: '0,0' }); check('days "0,0" are refused (twice the same day)', !r.ok && /^days: /.test(err(r)), err(r));
r = start({ days: '-3' }); check('days "-3" are refused', !r.ok && /^days: /.test(err(r)), err(r));
r = start({ days: '' }); check('no days are refused', !r.ok && /^days: /.test(err(r)), err(r));
r = start({ days: '0,4000' }); check('a day past 3650 is refused', !r.ok && /^days: /.test(err(r)), err(r));
r = start({ days: '0,1.5' }); check('a day that is not whole is refused', !r.ok && /^days: /.test(err(r)), err(r));
r = start({ condition: 'other' }); check('condition other without a note is refused', !r.ok && /conditionNote/.test(err(r)), err(r));
r = start({ condition: 'sauna' }); check('an unknown condition is refused', !r.ok && /condition/.test(err(r)), err(r));
r = start({ startOn: '2026-11-30' }); check('a start before the trial was made is refused', !r.ok && /startOn/.test(err(r)), err(r));
r = start({ startOn: 'soon' }); check('a start that is not a date is refused', !r.ok && /startOn/.test(err(r)), err(r));
r = start({}, lalu); check('Lalu (Lab technician) may not start a study', !r.ok && code(r) === 'no_access', r);
r = start({}, sam); check('Sam (Sales manager) may not start a study', !r.ok && code(r) === 'no_access', r);
check('nothing was written by the refusals', Store.find('rnd.stability_study', x => x.trial_id === tid).length === 0);

// ---- the study and its points
t = ok(start({ days: '14, 0' }), 'study');
const st1 = Store.find('rnd.stability_study', x => x.trial_id === tid)[0];
let pts = pointsOf(st1.id);
check('the study is running at 54 °C accelerated from 1 Dec, days kept sorted "0,14"', st1.status === 'running' && st1.condition === 'c54_accelerated' && dtYmd_(st1.start_on) === '2026-12-01' && st1.days === '0,14', st1);
check('two points: day 0 due 1 Dec and day 14 due 15 Dec', pts.length === 2 && Number(pts[0].day) === 0 && dtYmd_(pts[0].due_on) === '2026-12-01' && Number(pts[1].day) === 14 && dtYmd_(pts[1].due_on) === '2026-12-15' && pts.every(x => x.status === 'due' && !x.told_on), pts);
check('the project moved to shelf life', Store.get('rnd.project', c.project.id).stage === 'shelf_life');
check('the answer is the trial with its two check columns and the study', t.tests.cols.length === 3 && t.tests.cols[1].day === 0 && t.tests.cols[2].day === 14 && t.tests.cols[2].status === 'due' && t.studies.length === 1 && t.studies[0].status === 'running', t.tests.cols);
check('Sona may start, stop and skip; Lalu only sees', t.can.study && t.can.stopStudy && t.can.skip && !ok(api('rnd.trialGet', { id: tid }, lalu), 'gl').can.study, t.can);

// ---- the night of 1 Dec
let n = night();
check('the night of 1 Dec tells one point (day 0)', n && n.told === 1, n);
check('Sona (the maker), Lalu and Hari are each told once, linked to the trial', notes(ids.sona, tid).length === 1 && notes(ids.lalu, tid).length === 1 && notes(ids.hari, tid).length === 1, [notes(ids.sona, tid).length, notes(ids.lalu, tid).length, notes(ids.hari, tid).length]);
const body = notes(ids.lalu, tid)[0].body;
check('the notice names the trial, the project and the day', body.indexOf(t.trial.no) >= 0 && /Neem bio-pesticide/.test(body) && /day 0/i.test(body) && /2026-12-01/.test(body), body);
check('Sam is not told', Store.find('wf.notification', x => x.recipient_id === ids.sam && /rnd/.test(x.link)).length === 0);
pts = pointsOf(st1.id);
check('day 0 is marked told on 1 Dec; day 14 not', dtYmd_(pts[0].told_on) === '2026-12-01' && !pts[1].told_on, pts.map(x => x.told_on));
n = night();
check('a second run the same day tells nobody', n.told === 0 && notes(ids.lalu, tid).length === 1 && notes(ids.sona, tid).length === 1, n);

// ---- day 0 results
const p0 = pts[0].id, p14 = pts[1].id;
['Cell count', 'pH', 'Contamination'].forEach(x => ok(api('rnd.result', { trialId: tid, specLineId: S[x].id, pointId: p0, value: GOOD[x] }, lalu), 'd0 ' + x));
check('three of four lines at day 0: the point is still due', Store.get('rnd.stability_point', p0).status === 'due');
ok(api('rnd.result', { trialId: tid, specLineId: S['Moisture'].id, pointId: p0, value: '5' }, lalu), 'd0 moist');
check('all four active lines at day 0: the point is done on 1 Dec', Store.get('rnd.stability_point', p0).status === 'done' && dtYmd_(Store.get('rnd.stability_point', p0).done_on) === '2026-12-01');
check('day 14 not yet; the study still running', Store.get('rnd.stability_point', p14).status === 'due' && Store.get('rnd.stability_study', st1.id).status === 'running');

// ---- the due list
clock('2026-12-07');
check('on 7 Dec day 14 (due 15 Dec) is more than a week away: nothing due', ok(api('rnd.due', {}, lalu), 'due7').due.length === 0);
clock('2026-12-10');
let due = ok(api('rnd.due', {}, lalu), 'due10').due;
check('on 10 Dec the due list has day 14, not late', due.length === 1 && due[0].pointId === p14 && due[0].day === 14 && due[0].dueOn === '2026-12-15' && due[0].late === false && due[0].trialNo === t.trial.no && due[0].projectName === 'Neem bio-pesticide' && due[0].condition === 'c54_accelerated' && due[0].studyId === st1.id && due[0].trialId === tid, due);
check('rnd.home carries the same due list', JSON.stringify(ok(api('rnd.home', {}, lalu), 'home').due) === JSON.stringify(due));
check('the night of 10 Dec tells nothing (day 14 not due yet)', night().told === 0);
r = api('rnd.due', {}, sam); check('Sam may not see the due list', !r.ok && code(r) === 'no_access', r);
clock('2026-12-16');
due = ok(api('rnd.due', {}, lalu), 'due16').due;
check('on 16 Dec day 14 is late', due.length === 1 && due[0].late === true, due);
check('the night of 16 Dec tells day 14 once', night().told === 1 && notes(ids.lalu, tid).length === 2 && night().told === 0);

// ---- day 14: pH rejected → flag; the trial stays passed
r = ok(api('rnd.result', { trialId: tid, specLineId: S['pH'].id, pointId: p14, value: '8.0' }, lalu), 'd14 ph');
check('pH 8.0 at day 14 is rejected; the trial is still passed', r.result.grade === 'rejected' && r.trialStatus === 'passed' && Store.get('rnd.trial', tid).status === 'passed', r);
check('the shelf-life flag is up', dtRndShelfFlag_(tid) === true && ok(api('rnd.trialGet', { id: tid }, sona), 'g14').trial.shelfFlag === true);
['Cell count', 'Contamination', 'Moisture'].forEach(x => ok(api('rnd.result', { trialId: tid, specLineId: S[x].id, pointId: p14, value: GOOD[x] }, lalu), 'd14 ' + x));
check('all lines at day 14: the point is done and so is the study', Store.get('rnd.stability_point', p14).status === 'done' && Store.get('rnd.stability_study', st1.id).status === 'done', Store.get('rnd.stability_study', st1.id).status);
check('nothing is due any more', ok(api('rnd.due', {}, lalu), 'due').due.length === 0);
r = api('rnd.studyStop', { id: st1.id, reason: 'No need' }, sona);
check('a done study cannot be stopped', !r.ok, r);

// ---- a second study, stopped
t = ok(start({ condition: 'other', conditionNote: 'Shed on the roof', startOn: '2026-12-16', days: '30,7' }), 'study 2');
const st2 = Store.find('rnd.stability_study', x => x.trial_id === tid && x.id !== st1.id)[0];
check('study 2: other with its note, days "7,30"', st2.condition === 'other' && st2.condition_note === 'Shed on the roof' && st2.days === '7,30' && pointsOf(st2.id).length === 2, st2);
r = api('rnd.studyStop', { id: st2.id, reason: ' ' }, sona); check('a stop without a reason is refused', !r.ok && /reason/.test(err(r)), err(r));
r = api('rnd.studyStop', { id: st2.id, reason: 'Roof leaks' }, lalu); check('Lalu may not stop a study', !r.ok && code(r) === 'no_access', r);
ok(api('rnd.studyStop', { id: st2.id, reason: 'Roof leaks' }, sona), 'stop');
check('study 2 is stopped with its reason; both points skipped with it', Store.get('rnd.stability_study', st2.id).status === 'stopped' && Store.get('rnd.stability_study', st2.id).stop_reason === 'Roof leaks' && pointsOf(st2.id).every(x => x.status === 'skipped' && x.skip_reason === 'Roof leaks'), pointsOf(st2.id));
r = api('rnd.result', { trialId: tid, specLineId: S['pH'].id, pointId: pointsOf(st2.id)[0].id, value: '7' }, lalu);
check('a skipped point takes no result', !r.ok && /pointId/.test(err(r)), err(r));
r = api('rnd.studyStop', { id: st2.id, reason: 'Again' }, sona); check('a stopped study cannot be stopped again', !r.ok, r);
clock('2027-01-20');
check('past both days: the night tells none of the stopped study', night().told === 0 && pointsOf(st2.id).every(x => !x.told_on));
check('and the due list has none', ok(api('rnd.due', {}, lalu), 'due j').due.length === 0);

// ---- a third study: a point skipped by hand; RND off and on
ok(start({ condition: 'refrigerated', startOn: '2027-01-20', days: '0,10' }), 'study 3');
const st3 = Store.find('rnd.stability_study', x => x.trial_id === tid && x.condition === 'refrigerated')[0], q = pointsOf(st3.id);
r = api('rnd.pointSkip', { id: q[1].id, reason: '' }, sona); check('a skip without a reason is refused', !r.ok && /reason/.test(err(r)), err(r));
r = api('rnd.pointSkip', { id: q[1].id, reason: 'Fridge broke' }, lalu); check('Lalu may not skip a point', !r.ok && code(r) === 'no_access', r);
ok(api('rnd.pointSkip', { id: q[1].id, reason: 'Fridge broke' }, sona), 'skip');
check('day 10 is skipped with its reason; the study still running (day 0 due)', Store.get('rnd.stability_point', q[1].id).status === 'skipped' && Store.get('rnd.stability_point', q[1].id).skip_reason === 'Fridge broke' && Store.get('rnd.stability_study', st3.id).status === 'running');
r = api('rnd.pointSkip', { id: q[1].id, reason: 'Again' }, sona); check('a skipped point cannot be skipped again', !r.ok, r);
ok(api('modules.apply', { changes: [{ code: 'RND', on: false }], reason: 'Lab closed for a day' }, dt), 'off');
const before = Store.all('wf.notification').length;
check('RND off: the night says off', night() === 'off');
check('and writes nothing (no notice, day 0 not told)', Store.all('wf.notification').length === before && !Store.get('rnd.stability_point', q[0].id).told_on);
clock('2027-01-21');
ok(api('modules.apply', { changes: [{ code: 'RND', on: true }], reason: 'Lab open again' }, dt), 'on');
n = night();
check('RND on again the next day: the untold day 0 is told', n.told === 1 && dtYmd_(Store.get('rnd.stability_point', q[0].id).told_on) === '2027-01-21' && notes(ids.sona, tid).length === 3, n);
LINES.forEach(x => ok(api('rnd.result', { trialId: tid, specLineId: S[x].id, pointId: q[0].id, value: GOOD[x] }, lalu), 'd0 ' + x));
check('day 0 done and day 10 skipped: study 3 is done', Store.get('rnd.stability_point', q[0].id).status === 'done' && Store.get('rnd.stability_study', st3.id).status === 'done');
check('the studies on the trial page: done, stopped, done', ok(api('rnd.trialGet', { id: tid }, lalu), 'gs').studies.map(x => x.status).join() === 'done,stopped,done');

// ---- a fourth study: skipping its last due point makes it done (Drop 26.6)
ok(start({ condition: 'c40', startOn: '2027-01-21', days: '0' }), 'study 4');
const st4 = Store.find('rnd.stability_study', x => x.trial_id === tid && x.condition === 'c40')[0];
let g4 = ok(api('rnd.trialGet', { id: tid }, sona), 'g4');
check('its one point is offered Skip, the study Stop', g4.tests.cols.filter(x => x.studyId === st4.id).every(x => x.canSkip === true) && g4.studies.filter(x => x.id === st4.id)[0].canStop === true);
ok(api('rnd.pointSkip', { id: pointsOf(st4.id)[0].id, reason: 'Oven failed' }, sona), 'skip last');
check('skipping the last due point of a running study makes the study done', Store.get('rnd.stability_study', st4.id).status === 'done' && pointsOf(st4.id)[0].status === 'skipped');
g4 = ok(api('rnd.trialGet', { id: tid }, sona), 'g4b');
check('…and it offers no Stop or Skip any more', g4.studies.filter(x => x.id === st4.id)[0].canStop === false && g4.tests.cols.filter(x => x.studyId === st4.id).every(x => x.canSkip === false));

// ---- the edit log
const logs = Store.find('wf.audit_log', a => [st1.id, st2.id, st3.id].indexOf(a.record_id) >= 0);
check('the studies are in the edit log (started, stopped)', logs.some(a => a.record_id === st2.id && /Roof leaks/.test(a.reason || '')), logs.map(a => a.action + ' ' + (a.reason || '')));
// ---- final review M6: a maker who no longer sees R&D is not reminded; the testers still are
ok(start({ condition: 'c25', startOn: '2027-01-22', days: '0' }), 'study 5');
const st5 = Store.find('rnd.stability_study', x => x.trial_id === tid && x.condition === 'c25')[0];
{ const u = Store.get('mdm.user', ids.sona); ok(api('users.save', { id: ids.sona, version: u.version, name: u.display_name, login: u.login, roles: ['SALES_EXEC'] }, dt), 'sona moves to sales'); }
clock('2027-01-22');
const sonaBefore = notes(ids.sona, tid).length, laluBefore = notes(ids.lalu, tid).length;
n = night();
check('the night tells study 5 day 0', n.told === 1 && !!Store.get('rnd.stability_point', pointsOf(st5.id)[0].id).told_on, n);
check('…to Lalu, not to Sona (now in Sales, no R&D right)', notes(ids.lalu, tid).length === laluBefore + 1 && notes(ids.sona, tid).length === sonaBefore, [notes(ids.lalu, tid).length - laluBefore, notes(ids.sona, tid).length - sonaBefore]);
DT_NOW_ = null;
done();
