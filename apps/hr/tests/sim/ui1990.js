// Drop 19.90 on screen, on a phone in Malayalam: HR record what a candidate or an outside interviewer did outside the links.
// HR app (call 13): the recruitment part only. The full system's ui1990 is the Purchase part (New vendor on Vendors, the promised date and
// the dispatch phoned in on a purchase order), which is Purchase's (call 10); here the candidate's consent given on paper and an outside
// interviewer's scorecard sent by e-mail are entered by HR on the candidate's page, as drop1990's recruitment part does through the server.
const { signInAs, addUser } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const owner = addUser(dt, 'Omana Owner', 'omana1990u@demo.in', ['OWNER']);
  const pin = ok(api('users.save', { name: 'Hema HR', login: 'hema1990u@demo.in', roles: ['HR_MGR'] }, dt), 'u').tempPin, hr = signInAs('hema1990u@demo.in', pin, '583931');
  const spin = ok(api('users.save', { name: 'Biju Clerk', login: 'biju1990u@demo.in', roles: ['STAFF'] }, dt), 's').tempPin; signInAs('biju1990u@demo.in', spin, '583932');
  ok(api('user.language', { lang: 'ml' }, hr), 'ml');
  const roleId = c => Store.find('mdm.role', x => x.code === c)[0].id;
  const fac = ok(api('worksites.save', { name: 'Factory', kind: 'factory', line1: 'KINFRA', city: 'Kochi', state: '32', pin: '682030', lat: 10.0159, lng: 76.3419, radius: 200 }, hr), 'fac').rows.find(s => s.name === 'Factory').id;
  const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
  des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
  des('op', { title: 'Machine Operator', dept: 'D5', level: 'L4', reportsTo: D.md });
  const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
  pos('md', { designationId: D.md, headcount: 1, siteId: fac }); pos('op', { designationId: D.op, headcount: 2, siteId: fac });
  ok(api('rec.reqSave', { positionId: P.op, headcount: 1, reason: 'new', justification: 'Second shift', type: 'permanent' }, hr), 'req');
  const reqId = Store.find('hr.requisition', x => x.position_id === P.op)[0].id;
  ok(api('rec.reqDecide', { id: reqId, version: Store.get('hr.requisition', reqId).version, decision: 'approve' }, owner), 'approve');
  const cand = ok(api('rec.candSave', { requisitionId: reqId, name: 'Ravi Kumar', phone: '9846011991', source: 'walk_in' }, hr), 'cand');
  const ext = ok(api('rec.extSave', { name: 'Dr Mathew', organisation: 'CNC Institute', phone: '9847055991', expires: dtYmd_(dtAddDays_(dtDay_(), 10)), candidateIds: [cand.id] }, hr), 'ext').rows.find(x => x.name === 'Dr Mathew');

  const k = await uikit('1990'), p = k.p;
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   // messages stay until tapped (Drop 17.8)
  let answer = 'signed form at the gate'; p.on('dialog', d => d.accept(answer));
  await k.signIn('hema1990u@demo.in', '583931');
  await p.evaluate(id => recOpen(id), cand.id); await k.wait(1500);
  k.expect('candidate: They agreed: record it is offered, in Malayalam', !!(await p.$('#rc_consent')) && (await p.textContent('#rc_consent')).includes('അവർ സമ്മതിച്ചു'));
  k.expect('candidate: Enter an outside scorecard is offered', !!(await p.$('#rc_outscore')));
  k.expect('the candidate page fits the phone', await k.fits()); await k.shot('1-candidate');
  await p.click('#rc_consent'); await k.wait(1200);
  const log = Store.find('hr.candidate_stage_log', l => l.candidate_id === cand.id && /signed form at the gate/.test(l.notes || ''));
  k.expect('the consent is recorded with how they agreed', !!Store.get('hr.candidate', cand.id).consent_at && log.length === 1, Store.get('hr.candidate', cand.id));
  k.expect('… and the button is gone', !(await p.$('#rc_consent')));

  await p.click('#rc_outscore'); await k.wait(600);
  await p.selectOption('#sc_ext', ext.id); await p.fill('#sc_how', 'e-mail of 2 Dec');
  const crit = await p.evaluate(() => S.rc.criteria.length);
  for (let i = 0; i < crit; i++) await p.selectOption('#sc_' + i, '4');
  await p.selectOption('#sc_rec', 'proceed'); await p.fill('#sc_com', 'Good on CNC');
  k.expect('the outside scorecard form fits the phone', await k.fits()); await k.shot('2-scorecard');
  await p.evaluate(() => sendScore()); await k.wait(1500);
  const iv = Store.find('hr.interview', i => i.candidate_id === cand.id && i.external_interviewer_id === ext.id);
  k.expect('the scorecard is saved as the outside interviewer\'s, not HR\'s', iv.length === 1 && !iv[0].interviewer_employee_id, iv);
  k.expect('the edit log says HR entered it and how', Store.find('wf.audit_log', a => a.record_id === cand.id && /entered by HR \(e-mail of 2 Dec\)/i.test(JSON.stringify(a))).length === 1);   // the page puts the capital in as one types (Drop 19.91): E-mail of 2 Dec
  k.expect('the candidate page fits the phone after both', await k.fits()); await k.shot('3-after');

  await k.signIn('biju1990u@demo.in', '583932');
  const tiles = await p.evaluate(() => (S.me && S.me.tiles || []).map(t => t.id || t.code || t.key));
  k.expect('a plain employee has no Recruitment tile', !JSON.stringify(tiles).includes('recruitment'), tiles);
  await k.done();
})();
