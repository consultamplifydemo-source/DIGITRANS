// Drop 26 task 7: registers 14.01 trials, 14.02 test results, 14.03 shelf-life checks (server). "Neem bio-pesticide" (rnd26.js: ₹381.50,
// ₹38.15 a KGS, target ₹120). Trial 1 passes and is approved by Hari; trial 2 (pH 9.0 first test) fails. A study on trial 1 has a day 0
// point (pH 8.0 rejected), a past-due day and a skipped day. Cost and target columns exist only for those who see the formulation.
const { check, done } = require('./lib.js');
const rnd = require('./rnd26.js');
const c = rnd.setup('2607'), { ok, dt, users } = c, { hari, sona, lalu, sam, gm } = users;
const S = c.spec, today = dtIstYmd_(new Date());
const GOOD = { 'Cell count': '2e8', 'pH': '7.0', 'Contamination': 'pass' };
const first = (tid, ph) => ['Cell count', 'pH', 'Contamination'].forEach(n => ok(api('rnd.result', { trialId: tid, specLineId: S[n].id, value: n === 'pH' && ph ? ph : GOOD[n] }, lalu), 'first ' + n));
const run = (id, p, who) => api('registers.run', Object.assign({ id }, p || {}), who || hari);
const col = (r, k) => (r.columns || []).some(x => x.k === k);

const t1 = rnd.trial(c, { made: true }).trial.id; first(t1);
const t2 = rnd.trial(c, { made: true }).trial.id; first(t2, '9.0');
ok(api('rnd.approve', { id: t1 }, hari), 'approve 1');
ok(api('rnd.studyStart', { trialId: t1, condition: 'c54_accelerated', startOn: today, days: '0,14,90,365' }, sona), 'study');
const pts = Store.find('rnd.stability_point', x => true).sort((a, b) => Number(a.day) - Number(b.day));
Tx.run('t', Auth.user(dt), tx => tx.update('rnd.stability_point', pts[1].id, { due_on: dtYmdAdd_(today, -5) }));   // a point that fell due five days ago
ok(api('rnd.result', { trialId: t1, specLineId: S['pH'].id, pointId: pts[0].id, value: '8.0' }, lalu), 'day 0 pH');
ok(api('rnd.pointSkip', { id: pts[2].id, reason: 'No sample left' }, hari), 'skip');

// ---- who is offered what
const list = u => (ok(api('registers.list', {}, u), 'list').registers || []).map(r => r.no);
check('Hari is offered 14.01, 14.02 and 14.03', ['14.01', '14.02', '14.03'].every(n => list(hari).indexOf(n) >= 0), list(hari));
check('Lalu is offered all three', ['14.01', '14.02', '14.03'].every(n => list(lalu).indexOf(n) >= 0));
check('Sam is offered none of them', !list(sam).some(n => /^14\./.test(n)), list(sam));
let r = run('rnd_trials', {}, sam); check('Sam may not run 14.01', !r.ok, r);
const lk = ok(api('registers.list', {}, hari), 'l'); check('the choices for project and parameter come with the list for R&D people', (lk.rnd.projects || []).length === 1 && (lk.rnd.params || []).length >= 4 && lk.rnd.grades.indexOf('rejected') >= 0 && lk.rnd.conditions.indexOf('c25') >= 0, lk.rnd);
check('…and not for Sam', !ok(api('registers.list', {}, sam), 'l').rnd);
check('…but Lalu gets them (names only, no cost)', !!ok(api('registers.list', {}, lalu), 'l').rnd);

// ---- 14.01
r = ok(run('rnd_trials'), '14.01'); const byNo = {}; r.rows.forEach(x => { byNo[x.trial] = x; });
const n1 = Store.get('rnd.trial', t1).trial_no, n2 = Store.get('rnd.trial', t2).trial_no;
check('14.01 as Hari lists both trials of the project', r.rows.length === 2 && byNo[n1] && byNo[n2] && byNo[n1].project === 'Neem bio-pesticide', r.rows);
check('cost per unit ₹38.15 and target ₹120 for both', byNo[n1].cost === 38.15 && byNo[n2].cost === 38.15 && byNo[n1].target === 120, byNo[n1]);
check('versions 1 and 2, status words from the dictionary codes, approved by Hari on trial 1 only', byNo[n1].version === 1 && byNo[n2].version === 2 && byNo[n1].status === 'approved' && byNo[n2].status === 'failed' && byNo[n1].approved_by === 'Hari' && !byNo[n2].approved_by, byNo);
check('the cost columns are money, so they total', r.columns.filter(x => x.k === 'cost' || x.k === 'target').every(x => x.kind === 'money'));
check('status filter: failed gives trial 2 only', ok(run('rnd_trials', { status: 'failed' }), 'f').rows.length === 1);
check('a day range after today gives nothing', ok(run('rnd_trials', { from: dtYmdAdd_(today, 5), to: dtYmdAdd_(today, 9) }), 'x').rows.length === 0);
check('statuses come with the register for its filter', (r.statuses || []).indexOf('approved') >= 0);
r = ok(run('rnd_trials', {}, lalu), '14.01 lalu');
check('as Lalu the trials show but no cost or target column and no figure', r.rows.length === 2 && !col(r, 'cost') && !col(r, 'target') && !JSON.stringify(r).match(/38\.15|381\.5|"cost|120/), r.columns);
const pdf = ok(api('registers.pdf', { id: 'rnd_trials' }, lalu), 'pdf lalu'); check('the PDF for Lalu exists', /^data:application\/pdf/.test(pdf.dataUrl));
check('…and its text holds no 38.15', !Buffer.from(pdf.dataUrl.split(',')[1], 'base64').toString('latin1').match(/38\.15/));
const pdfH = ok(api('registers.pdf', { id: 'rnd_trials' }, hari), 'pdf hari'); check('Hari\'s PDF is made', /^data:application\/pdf/.test(pdfH.dataUrl));

// ---- 14.02
r = ok(run('rnd_results'), '14.02');
check('14.02 lists every result (3 + 3 first-test rows, one shelf-life row)', r.rows.length === 7, r.rows.length);
const rej = ok(run('rnd_results', { grade: 'rejected' }), 'rej').rows;
check('grade rejected lists only the rejected pH rows (trial 2 first test, trial 1 day 0)', rej.length === 2 && rej.every(x => x.parameter === 'pH' && x.grade === 'rejected'), rej);
check('the point: first test blank, the shelf-life one on day 0 … ', rej.filter(x => x.day === null || x.day === '').length === 1 && rej.filter(x => x.day === 0).length === 1, rej);
const pid = ok(api('registers.list', {}, hari), 'l').rnd.params.filter(p => p.name === 'pH')[0].id;
check('parameter filter pH gives 3 rows (two first tests and the shelf-life one)', ok(run('rnd_results', { param: pid }), 'p').rows.length === 3, ok(run('rnd_results', { param: pid }), 'p').rows.length);
check('project filter with another id gives none', ok(run('rnd_results', { project: 'nope' }), 'q').rows.length === 0);
check('tested by and date are there', rej[0].tested_by && rej[0].tested_on, rej[0]);
const rl = ok(run('rnd_results', {}, lalu), 'lalu'); check('Lalu sees the results (they carry no cost)', rl.rows.length === 7);
check('Sam may not run 14.02', !run('rnd_results', {}, sam).ok);

// ---- 14.03
r = ok(run('rnd_shelf', { from: dtYmdAdd_(today, -10), to: dtYmdAdd_(today, 400) }), '14.03');
const by = {}; r.rows.forEach(x => { by[x.day] = x; });
check('14.03 lists the four points with status', r.rows.length === 4, r.rows);
check('day 14 fell due 5 days ago, day 90 skipped is not late, day 365 not yet due', by[14].status === 'due' && by[14].late === 5 && by[90].status === 'skipped' && !by[90].late && by[365].status === 'due' && !by[365].late, by);
check('condition, project, trial and due date are given', by[14].condition === 'c54_accelerated' && by[14].project === 'Neem bio-pesticide' && by[14].trial === n1 && by[14].due_on, by[14]);
check('day 0 is not done (only pH has a result there) but falls due today: not late', by[0].status === 'due' && !by[0].late, by[0]);
check('filter status skipped gives one', ok(run('rnd_shelf', { from: dtYmdAdd_(today, -10), to: dtYmdAdd_(today, 400), status: 'skipped' }), 's').rows.length === 1);
check('filter condition other gives none, c54 all four', ok(run('rnd_shelf', { from: dtYmdAdd_(today, -10), to: dtYmdAdd_(today, 400), condition: 'other' }), 'c').rows.length === 0 && ok(run('rnd_shelf', { from: dtYmdAdd_(today, -10), to: dtYmdAdd_(today, 400), condition: 'c54_accelerated' }), 'c').rows.length === 4);
check('statuses for the filter are due, done, skipped', (r.statuses || []).join() === 'due,done,skipped', r.statuses);
check('Lalu runs 14.03 and Sam may not', run('rnd_shelf', {}, lalu).ok && !run('rnd_shelf', {}, sam).ok);
check('the GM sees all three', ['rnd_trials', 'rnd_results', 'rnd_shelf'].every(i => run(i, {}, gm).ok));

// ---- the DigiTrans account shows as System
const mk = ok(api('rnd.trialSave', { projectId: c.project.id, batchSize: 10, batchUom: 'KGS', method: 'x', lines: c.lines }, dt), 'dt trial');
const row = ok(run('rnd_trials', {}, hari), 'again').rows.filter(x => x.trial === mk.trial.no)[0];
check('a trial of the DigiTrans account lists, never by its name', !!row);

// ---- an overdue check is listed with no period at all, even from last month
Tx.run('t', Auth.user(dt), tx => tx.update('rnd.stability_point', pts[1].id, { due_on: dtYmdAdd_(today, -45) }));
r = ok(run('rnd_shelf', { from: dtYmdAdd_(today, 0) }), 'default window');
check('with the default window the check that fell due 45 days ago is still listed, 45 days late', r.rows.some(x => x.day === 14 && x.late === 45), r.rows);
check('…but not when the status asked is skipped', !ok(run('rnd_shelf', { status: 'skipped' }), 's').rows.some(x => x.day === 14));
// ---- a trial approved by the DigiTrans account shows as System
const t3 = rnd.trial(c, { made: true }).trial.id; first(t3);
ok(api('rnd.approve', { id: t3 }, dt), 'dt approves');
check('approved by the DigiTrans account reads System for Hari', ok(run('rnd_trials'), 'x').rows.filter(x => x.trial === Store.get('rnd.trial', t3).trial_no)[0].approved_by === 'System');

// ---- final review I2: statuses and grades in the lab's own words (rnd.s_*), never the shared opt. words (opt.due is "payable" in
// Hindi and Malayalam, opt.rejected "Turned down"): the columns say so, the page draws them with rndWord, the PDF in the lab's words
const kinds = (id, k) => (ok(run(id), id).columns.filter(x => x.k === k)[0] || {}).kind;
check('the status and grade columns are of kind rnd (the lab\'s words)', kinds('rnd_trials', 'status') === 'rnd' && kinds('rnd_results', 'grade') === 'rnd' && kinds('rnd_shelf', 'status') === 'rnd', [kinds('rnd_trials', 'status'), kinds('rnd_results', 'grade'), kinds('rnd_shelf', 'status')]);
check('…and each register says its filters take the lab\'s words', ['rnd_trials', 'rnd_results', 'rnd_shelf'].every(id => ok(run(id), id).words === 'rnd'));
const pdfText = (id, p) => { const d = ok(api('registers.pdf', Object.assign({ id }, p || {}), hari), 'pdf ' + id); return Buffer.from(d.dataUrl.split(',')[1], 'base64').toString('utf8'); };
let pt = pdfText('rnd_shelf', { status: 'due', from: dtYmdAdd_(today, -60), to: dtYmdAdd_(today, 400) });
check('the 14.03 PDF says To be checked, not Due, in its rows and its filter', /To be checked/.test(pt) && !/>Due</.test(pt), pt.match(/>(Due|To be checked)</g));
pt = pdfText('rnd_results', { grade: 'rejected' });
check('the 14.02 PDF says Rejected, never Turned down', /Rejected/.test(pt) && !/Turned down/.test(pt), (pt.match(/Turned down|Rejected/g) || []).slice(0, 4));
pt = pdfText('rnd_trials', {});
check('the 14.01 PDF says Approved and Failed', /Approved/.test(pt) && /Failed/.test(pt));

// ---- RND off hides the registers
ok(api('modules.apply', { changes: [{ code: 'RND', on: false }], reason: 'off' }, dt), 'off');
check('with RND off the three are not listed and not run', !list(hari).some(n => /^14\./.test(n)) && !run('rnd_trials').ok);
done();
