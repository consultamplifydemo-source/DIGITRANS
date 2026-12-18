// Drop 26 task 6: approval by someone else, secrecy of formulations and cost everywhere, group companies and RND off (server).
// Trial 1 of "Neem bio-pesticide" (rnd26.js: ₹381.50, ₹38.15 a KGS, target ₹120) is made by Sona and passes; trial 2 is saved by Ravi
// (a scientist given R&D Head too) and made by Sona. Neither Sona (with R&D Head as a second role) nor Ravi may approve; Hari may.
// A failed trial and a passed one with a shelf-life flag need a reason. Rejecting, dropping a trial and dropping a project stop running
// studies. The lab technician and the Super admin see no ingredient, quantity, rate or cost anywhere. A group company gets the parameters
// and series; RND off hides it all.
const { check, signInAs, addUser, done } = require('./lib.js');
const rnd = require('./rnd26.js');
const c = rnd.setup('2606'), { ok, dt, users, ids } = c, { hari, sona, lalu, sam, gm } = users;
const err = r => (r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ');
const code = r => (r.errors || [])[0] && r.errors[0].code;
const S = c.spec, GOOD = { 'Cell count': '2e8', 'pH': '7.0', 'Contamination': 'pass', 'Moisture': '5' };
const today = dtIstYmd_(new Date());
const pass = (tid, ph) => ['Cell count', 'pH', 'Contamination'].forEach(n => ok(api('rnd.result', { trialId: tid, specLineId: S[n].id, value: n === 'pH' && ph ? ph : GOOD[n] }, lalu), 'first ' + n));
const get = (tid, who) => ok(api('rnd.trialGet', { id: tid }, who || hari), 'get');
const st = tid => Store.get('rnd.trial', tid).status;
const pointsOf = sid => Store.find('rnd.stability_point', x => x.study_id === sid).sort((a, b) => Number(a.day) - Number(b.day));
const studyOf = tid => Store.find('rnd.stability_study', x => x.trial_id === tid)[0];
const roleUser = (id, roles) => { const u = Store.get('mdm.user', id); ok(api('users.save', { id, version: u.version, name: u.display_name, login: u.login, roles }, dt), 'roles'); };

// ---- trial 1 (Sona) and trial 2 (saved by Ravi, made by Sona), both passed
const t1 = rnd.trial(c, { made: true }).trial.id; pass(t1);
const ravi = (() => { const login = 'ravi2606@demo.in', tok = signInAs(login, ok(api('users.save', { name: 'Ravi', login, roles: ['RND_SCIENTIST'] }, dt), 'ravi').tempPin, '669606'); ids.ravi = Store.find('mdm.user', u => u.login === login)[0].id; return tok; })();
const t2 = rnd.trial(c, { made: true, by: ravi }).trial.id; pass(t2);
check('trial 2 was saved by Ravi and made by Sona', Store.get('rnd.trial', t2).created_by === ids.ravi && Store.get('rnd.trial', t2).made_by_user_id === ids.sona);
roleUser(ids.sona, ['RND_SCIENTIST', 'RND_HEAD']); roleUser(ids.ravi, ['RND_SCIENTIST', 'RND_HEAD']);

let r = api('rnd.approve', { id: t1 }, sona);
check('Sona (who made it, R&D Head as a second role) may not approve trial 1', !r.ok && code(r) === 'no_access', r);
check('…and is not offered Approve or Reject', get(t1, sona).can.approve === false && get(t1, sona).can.reject === false);
r = api('rnd.approve', { id: t2 }, ravi);
check('Ravi (who only saved the draft of trial 2) may not approve it', !r.ok && code(r) === 'no_access', r);
check('…and is not offered Approve', get(t2, ravi).can.approve === false);
r = api('rnd.approve', { id: t1 }, sam); check('Sam may not approve', !r.ok && code(r) === 'no_access', r);
r = api('rnd.approve', { id: t1 }, lalu); check('Lalu may not approve', !r.ok && code(r) === 'no_access', r);
check('Hari is offered Approve and Reject on trial 1', get(t1).can.approve === true && get(t1).can.reject === true);
let a = ok(api('rnd.approve', { id: t1 }, hari), 'approve 1');
let pr = Store.get('rnd.project', c.project.id), row = Store.get('rnd.trial', t1);
check('Hari approves trial 1 without a reason', row.status === 'approved' && row.decided_by === ids.hari && !!row.decided_at && a.trial.status === 'approved', row);
check('the project is approved and points at trial 1', pr.stage === 'approved' && pr.approved_trial_id === t1, pr.stage);
check('an approved trial is offered neither Approve nor Reject', get(t1).can.approve === false && get(t1).can.reject === false);
r = api('rnd.approve', { id: t1 }, hari); check('an approved trial cannot be approved again', !r.ok, r);
ok(api('rnd.approve', { id: t2 }, hari), 'approve 2');
check('approving trial 2: trial 1 goes back to passed, the project points at trial 2', st(t1) === 'passed' && st(t2) === 'approved' && Store.get('rnd.project', c.project.id).approved_trial_id === t2);

// ---- a failed trial: a reason is needed
const t3 = rnd.trial(c, { made: true }).trial.id; pass(t3, '9.0');
check('trial 3 failed (pH 9.0)', st(t3) === 'failed');
r = api('rnd.approve', { id: t3 }, gm); check('the GM may not approve a failed trial without a reason', !r.ok && /^reason: /.test(err(r)), err(r));
check('nothing changed', st(t3) === 'failed' && st(t2) === 'approved');
ok(api('rnd.approve', { id: t3, reason: 'pH corrected at packing' }, gm), 'approve 3');
check('with a reason it is approved, the note kept; trial 2 back to passed', st(t3) === 'approved' && Store.get('rnd.trial', t3).decision_note === 'pH corrected at packing' && st(t2) === 'passed' && Store.get('rnd.project', c.project.id).approved_trial_id === t3);

// ---- a passed trial with a shelf-life flag: a reason is needed
ok(api('rnd.studyStart', { trialId: t2, condition: 'c54_accelerated', startOn: today, days: '0,14' }, sona), 'study t2');
const s2 = studyOf(t2), p2 = pointsOf(s2.id);
ok(api('rnd.result', { trialId: t2, specLineId: S['pH'].id, pointId: p2[0].id, value: '8.0' }, lalu), 'flag');
check('trial 2 passed with a shelf-life flag', st(t2) === 'passed' && dtRndShelfFlag_(t2) === true);
r = api('rnd.approve', { id: t2 }, hari); check('a passed trial with a shelf-life flag needs a reason', !r.ok && /^reason: /.test(err(r)), err(r));
ok(api('rnd.approve', { id: t2, reason: 'Day 0 pH was a bad reading' }, hari), 'approve 2 again');
check('with a reason it is approved; trial 3 goes back to failed (its first tests)', st(t2) === 'approved' && st(t3) === 'failed' && Store.get('rnd.project', c.project.id).approved_trial_id === t2);

// ---- honest can flags for studies and points (Hari approves, but he is not the maker)
let g = get(t2, sona);
check('a running study offers Stop and its due points Skip', g.studies[0].canStop === true && g.tests.cols.filter(x => x.pointId).every(x => x.canSkip === true) && g.can.stopStudy && g.can.skip, g.tests.cols);
check('the first test column offers no Skip', g.tests.cols[0].pointId === null && !g.tests.cols[0].canSkip);
g = get(t1, sona);
check('a trial without a study offers no Stop and no Skip', g.can.stopStudy === false && g.can.skip === false, g.can);
g = get(t2, lalu);
check('Lalu is offered neither', g.studies[0].canStop === false && g.can.stopStudy === false && g.can.skip === false, g.can);

// ---- reject: a reason, never the maker; the trial takes no results; its study stops
const t4 = rnd.trial(c, { made: true }).trial.id;
ok(api('rnd.studyStart', { trialId: t4, condition: 'refrigerated', startOn: today, days: '0,30' }, sona), 'study t4');
r = api('rnd.reject', { id: t4, reason: '' }, hari); check('a reject without a reason is refused', !r.ok && /^reason: /.test(err(r)), err(r));
r = api('rnd.reject', { id: t4, reason: 'No good' }, sona); check('the maker may not reject', !r.ok && code(r) === 'no_access', r);
r = api('rnd.reject', { id: t4, reason: 'No good' }, lalu); check('Lalu may not reject', !r.ok && code(r) === 'no_access', r);
ok(api('rnd.reject', { id: t4, reason: 'Smells of solvent' }, hari), 'reject');
const s4 = studyOf(t4);
check('trial 4 is rejected with its reason', st(t4) === 'rejected' && Store.get('rnd.trial', t4).decision_note === 'Smells of solvent' && Store.get('rnd.trial', t4).decided_by === ids.hari);
check('its study is stopped with the reason, its points skipped', s4.status === 'stopped' && s4.stop_reason === 'Smells of solvent' && pointsOf(s4.id).every(x => x.status === 'skipped' && x.skip_reason === 'Smells of solvent'), pointsOf(s4.id));
r = api('rnd.result', { trialId: t4, specLineId: S['pH'].id, value: '7' }, lalu); check('a rejected trial takes no results', !r.ok && /trialId/.test(err(r)), err(r));
r = api('rnd.reject', { id: t4, reason: 'Again' }, hari); check('a rejected trial cannot be rejected again', !r.ok, r);
r = api('rnd.approve', { id: t4, reason: 'x' }, hari); check('…nor approved', !r.ok, r);
g = get(t4, sona);
check('its stopped study offers no Stop, its skipped points no Skip; the trial neither', g.studies[0].canStop === false && g.tests.cols.filter(x => x.pointId).every(x => x.canSkip === false) && !g.can.stopStudy && !g.can.skip, g.can);

// ---- dropping a trial stops its study
const t5 = rnd.trial(c, { made: true }).trial.id;
ok(api('rnd.studyStart', { trialId: t5, condition: 'refrigerated', startOn: today, days: '0' }, sona), 'study t5');
ok(api('rnd.trialDrop', { id: t5, reason: 'Batch spilt' }, sona), 'drop t5');
const s5 = studyOf(t5);
check('dropping trial 5 stops its study with the reason; its point skipped', s5.status === 'stopped' && s5.stop_reason === 'Batch spilt' && pointsOf(s5.id).every(x => x.status === 'skipped' && x.skip_reason === 'Batch spilt'));

// ---- dropping a project stops its trials' studies
const prB = ok(api('rnd.projectSave', { name: 'Carrier study', productType: 'biopesticide', form: 'powder' }, sona), 'project B').project;
const tB = ok(api('rnd.trialSave', { projectId: prB.id, batchSize: 10, batchUom: 'KGS', lines: c.lines }, sona), 'tB').trial.id;
ok(api('rnd.trialMade', { id: tB, madeOn: today }, sona), 'made B');
ok(api('rnd.studyStart', { trialId: tB, condition: 'ambient', startOn: today, days: '0,7' }, sona), 'study B');
ok(api('rnd.projectStage', { id: prB.id, stage: 'dropped', reason: 'Customer withdrew' }, sona), 'drop B');
const sB = studyOf(tB);
check('dropping the project stops its studies with the reason', sB.status === 'stopped' && sB.stop_reason === 'Customer withdrew' && pointsOf(sB.id).every(x => x.status === 'skipped' && x.skip_reason === 'Customer withdrew'));
const companyId = Store.get('rnd.project', c.project.id).company_id;
check('the night tells none of the stopped studies; the due list has none of them',
  (() => { const n = dtRndNightly_(Jobs.sysUser(companyId)); const due = ok(api('rnd.due', {}, lalu), 'due').due; return [s4, s5, sB].every(x => pointsOf(x.id).every(p => !p.told_on)) && due.every(d => [s4.id, s5.id, sB.id].indexOf(d.studyId) < 0) && n !== 'off'; })());

// ---- a file on trial 1: only for people who see the formulation
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const tf = ok(api('rnd.trialFile', { id: t1, files: [{ dataUrl: png, name: 'formula.png' }] }, sona), 'file');
check('Hari sees the files of trial 1', get(t1).files.length === 1);
ok(api('rnd.file', { id: t1, fileId: tf.files[0].fileId }, hari), 'open');   // logged as an export

// ---- secrecy as Lalu (lab technician)
const SECRET = ['Neem cake', 'Talc', 'Trichoderma', '381.5', '38.15', 'formula', tf.files[0].fileId];   // the file's name and Drive id too
const clean = (what, x) => { const j = JSON.stringify(x), hit = SECRET.filter(w => j.indexOf(w) >= 0); check(what + ' holds no ingredient or cost', hit.length === 0, hit); };
g = get(t1, lalu);
clean('Lalu: rnd.trialGet', g);
check('Lalu: no lines, no cost, no files, no file button', !('lines' in g) && !('costTotal' in g.trial) && !('costPerUnit' in g.trial) && !('files' in g) && g.can.file === false, Object.keys(g));
r = api('rnd.file', { id: t1, fileId: tf.files[0].fileId }, lalu); check('Lalu may not open a trial file', !r.ok && code(r) === 'no_access', r);
r = api('rnd.trialFile', { id: t1, files: [{ dataUrl: png, name: 'x.png' }] }, lalu); check('Lalu may not add a trial file', !r.ok, r);
const pg = ok(api('rnd.projectGet', { id: c.project.id }, lalu), 'pg');
clean('Lalu: rnd.projectGet', pg);
check('Lalu: no target cost on the project', !('targetCost' in pg.project), pg.project);
const ht = ok(api('history.get', { table: 'rnd.trial', id: t1 }, lalu), 'ht'), hp = ok(api('history.get', { table: 'rnd.project', id: c.project.id }, lalu), 'hp');
clean('Lalu: History of trial 1', ht); clean('Lalu: History of the project', hp);
check('Lalu: History of the project does not show the target cost 120', !/120/.test(JSON.stringify(hp)), hp.lines.map(l => l.text));
// a draft changed: its line and its cost change in History, masked for Lalu
const d6 = rnd.trial(c).trial, l6 = c.lines.map((l, i) => i === 1 ? Object.assign({}, l, { itemId: c.items.neem.id, qty: 0.05, uom: 'BAG' }) : l);
ok(api('rnd.trialSave', { projectId: c.project.id, id: d6.id, version: Store.get('rnd.trial', d6.id).version, batchSize: 10, batchUom: 'KGS', lines: l6 }, sona), 'resave');
const hs6 = ok(api('history.get', { table: 'rnd.trial', id: d6.id }, sona), 'hs6'), hl6 = ok(api('history.get', { table: 'rnd.trial', id: d6.id }, lalu), 'hl6');
check('Sona\'s History of the changed draft names the ingredient and the cost', /Neem cake/.test(JSON.stringify(hs6)) && /381\.5/.test(JSON.stringify(hs6)), hs6.lines.map(l => l.text));
clean('Lalu: History of the changed draft', hl6);
check('…where the changed line and the cost show ***', /\*\*\*/.test(JSON.stringify(hl6)) && hl6.lines.length === hs6.lines.length, hl6.lines.map(l => l.text));
const no = Store.get('rnd.trial', t1).trial_no;
r = api('editlog.list', { q: no }, lalu);
check('Lalu: the edit log is not his, or shows no cost', !r.ok ? code(r) === 'no_access' : SECRET.every(w => JSON.stringify(r.data).indexOf(w) < 0), r);

// ---- the Super admin: no R&D, and a masked edit log
const sup = addUser(dt, 'Ravi Admin', 'sup2606@demo.in', ['CLIENT_SUPER']);
r = api('rnd.home', {}, sup); check('the Super admin may not open the R&D lab', !r.ok && code(r) === 'no_access', r);
check('…and has no R&D lab tile', !ok(api('me', {}, sup), 'me sup').tiles.some(t => t.a === 'rnd_lab'));
// final review I1: whoever sees no R&D (the Super admin, Accounts, auditors) finds no R&D row in the edit log, its search, the audit
// trail, register 10.13 or the audit pack's count; R&D staff and the DigiTrans account still do (masked as above for the lab technician)
const RND_TEXT = ['Neem bio-pesticide', 'Mix dry', 'sieve 100 mesh', 'pH corrected at packing', 'RDT/', 'RDP/', tf.files[0].fileId];
const noRnd = (what, rows) => { const j = JSON.stringify(rows), hit = RND_TEXT.filter(w => j.indexOf(w) >= 0); check(what + ': no R&D row, no R&D text', !rows.some(x => /^rnd\./.test(x.table || '')) && hit.length === 0, hit.concat(rows.filter(x => /^rnd\./.test(x.table || '')).slice(0, 2))); };
const acm = addUser(dt, 'Meera Accounts', 'acm2606@demo.in', ['ACC_MGR']);
[['the Super admin', sup], ['the Accounts Manager', acm]].forEach(([who, tok]) => {
  noRnd(who + ': edit log', ok(api('editlog.list', {}, tok), 'el ' + who));
  ['Mix dry', 'Neem', 'rnd', 'pH', 'trial'].forEach(q => noRnd(who + ': edit log search "' + q + '"', ok(api('editlog.list', { q }, tok), 'els ' + who)));
});
const trA = ok(api('au.trail', { from: dtIstYmd_(dtAddDays_(new Date(), -2)), to: today }, acm), 'trail acm');
noRnd('the Accounts Manager: audit trail', trA.rows);
check('…and no R&D table to filter by, nor counted', !trA.tables.some(t => /^rnd\./.test(t.id)) && trA.count === trA.rows.length, trA.tables.filter(t => /^rnd\./.test(t.id)));
const regA = api('registers.run', { id: 'audit', from: dtIstYmd_(dtAddDays_(new Date(), -2)), to: today }, acm);
if (regA.ok) { const rl = Object.keys(Config.dd().tables).filter(t => /^rnd\./.test(t)).map(t => Config.dd().tables[t].label || t); noRnd('the Accounts Manager: register 10.13 (edit log)', regA.data.rows.map(x => ({ table: rl.indexOf(x.table) >= 0 ? 'rnd.' + x.table : x.table, reason: x.reason }))); } else check('register 10.13 answers', false, regA);
const trH = ok(api('au.trail', { from: dtIstYmd_(dtAddDays_(new Date(), -2)), to: today }, dt), 'trail dt');
check('…while the DigiTrans account\'s audit trail still has the R&D rows', trH.rows.some(x => /^rnd\./.test(x.table)));
const elDtAll = ok(api('editlog.list', { q: 'Mix dry' }, dt), 'el dt q');
check('…and the DigiTrans account finds the trial by its method', elDtAll.some(x => x.table === 'rnd.trial'));
const elg = ok(api('editlog.list', {}, dt), 'el dt').filter(x => x.table === 'rnd.trial_line');
check('the DigiTrans account (who sees formulations) has the trial lines unmasked', elg.some(x => { const o = JSON.parse(x.after || '{}'); return 'qty' in o && o.qty !== '***'; }));

// ---- group companies
const add = ok(api('companies.add', { legal_name: 'Neem Labs LLP', trade_name: 'Neem Labs', constitution: 'llp', pan: 'AAKFN1234L', state_code: '32', city: 'Kochi' }, dt), 'add');
const B = add.id, inB = fn => Store.acrossCompanies(fn);
check('the new company has the seven parameters', inB(() => Store.all('rnd.parameter').filter(x => x.company_id === B).length) === 7);
check('…and the series RDP and RDT', inB(() => ['rnd_project', 'rnd_trial'].every(d => Store.all('mdm.number_series').some(n => n.company_id === B && n.document_type === d))));
ok(api('company.switch', { id: B }, dt), 'switch');
check('the new company took RND on from the company it was added from', ok(api('me', {}, dt), 'me B').companyId === B && Store.acrossCompanies(() => Store.all('cfg.module_switch')).some(m => m.company_id === B && m.module_code === 'RND' && dtBool_(m.is_on)));
const pb = ok(api('rnd.projectSave', { name: 'Neem Labs cream', productType: 'biopesticide', form: 'powder' }, dt), 'project in B').project;
check('a project made in the new company carries its company', Store.acrossCompanies(() => Store.get('rnd.project', pb.id)).company_id === B);
check('…and is not listed in the first company', ok(api('rnd.home', {}, hari), 'home A').projects.every(x => x.id !== pb.id));
r = api('rnd.projectGet', { id: pb.id }, hari); check('…nor opened there', !r.ok, r);
ok(api('company.switch', { id: companyId }, dt), 'switch back');

// ---- RND off
// the tile itself comes with the screens (task 8): until then only its absence is checked
const tileMade = JSON.stringify(TILES).indexOf('rnd_lab') >= 0;
check('with RND on, Hari has the R&D lab tile (once the screens add it)', !tileMade || ok(api('me', {}, hari), 'me').tiles.some(t => t.a === 'rnd_lab'));
ok(api('modules.apply', { changes: [{ code: 'RND', on: false }], reason: 'Lab closed' }, dt), 'off');
r = api('rnd.home', {}, hari); check('RND off: rnd.home answers module_off', !r.ok && code(r) === 'module_off', r);
r = api('rnd.approve', { id: t3 }, hari); check('RND off: rnd.approve answers module_off', !r.ok && code(r) === 'module_off', r);
check('RND off: the tile is gone', !ok(api('me', {}, hari), 'me off').tiles.some(t => t.a === 'rnd_lab'));
// on again, so the crawls over this data set (buttoncrawl, opencrawl, capscrawl drop26f.js) go through the lab and its records
ok(api('modules.apply', { changes: [{ code: 'RND', on: true }], reason: 'Lab open again' }, dt), 'on again');
check('RND on again: the tile and the trials are back as they were', ok(api('me', {}, hari), 'me on').tiles.some(t => t.a === 'rnd_lab') && ok(api('rnd.trialGet', { id: t3 }, hari), 'trial again').trial.id === t3);
done();
