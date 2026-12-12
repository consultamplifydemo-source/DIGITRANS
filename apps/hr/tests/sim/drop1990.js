// Drop 19.90: wherever an outside link lets someone do a step themselves, staff can do the same step for them.
// Vendors: Purchase add a vendor on the Vendors screen (the self-registration link stays); Purchase record the date the vendor promised
// and a dispatch the vendor phoned in, as the vendor would from the portal. Recruitment: HR record a candidate's consent given on paper
// and enter an outside interviewer's scorecard sent by e-mail. The portal keeps working alongside.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1990@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1990@demo.in', ['ACC_MGR']);
const owner = addUser(dt, 'Omana Owner', 'omana1990@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema1990@demo.in', ['HR_MGR']);
const today = dtYmd_(dtDay_()), later = dtYmd_(dtAddDays_(dtDay_(), 20));

// HR app (call 13): the recruitment part only; vendors and purchase orders (the vendor portal, promises and dispatches) are Purchase's (call 10)

// ================= recruitment: consent and an outside scorecard by HR
const roleId = c => Store.find('mdm.role', x => x.code === c)[0].id;
const fac = ok(api('worksites.save', { name: 'Factory', kind: 'factory', line1: 'KINFRA', city: 'Kochi', state: '32', pin: '682030', lat: 10.0159, lng: 76.3419, radius: 200 }, hr), 'fac').rows.find(s => s.name === 'Factory').id;
const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
des('op', { title: 'Machine Operator', dept: 'D5', level: 'L4', reportsTo: D.md });
const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
pos('md', { designationId: D.md, headcount: 1, siteId: fac }); pos('op', { designationId: D.op, headcount: 2, siteId: fac });
const req = ok(api('rec.reqSave', { positionId: P.op, headcount: 1, reason: 'new', justification: 'Second shift', type: 'permanent' }, hr), 'req');
const reqId = (req.requisition || req.saved || req).id || Store.find('hr.requisition', x => x.position_id === P.op)[0].id;
ok(api('rec.reqDecide', { id: reqId, version: Store.get('hr.requisition', reqId).version, decision: 'approve' }, owner), 'approve');
const cand = ok(api('rec.candSave', { requisitionId: reqId, name: 'Ravi Kumar', phone: '9846011990', source: 'walk_in' }, hr), 'cand');
let c = ok(api('rec.cand', { id: cand.id }, hr), 'c');
check('a walk-in has not agreed yet: HR may record it', c.can.consent === true && !c.consent);
let r = api('rec.consent', { id: c.id, how: '' }, hr);
check('HR must say how they agreed', !r.ok && /how/.test(err(r)));
c = ok(api('rec.consent', { id: c.id, how: 'signed form at the gate' }, hr), 'consent');
check('consent given on paper is recorded, with how', !!c.consent && c.can.consent === false && Store.find('hr.candidate_stage_log', l => l.candidate_id === c.id && /signed form at the gate/.test(l.notes)).length === 1);
check('it cannot be recorded twice', !api('rec.consent', { id: c.id, how: 'again' }, hr).ok);

const ext = ok(api('rec.extSave', { name: 'Dr Mathew', organisation: 'CNC Institute', phone: '9847055990', expires: dtYmd_(dtAddDays_(dtDay_(), 10)), candidateIds: [c.id] }, hr), 'ext').rows.find(x => x.name === 'Dr Mathew');
c = ok(api('rec.cand', { id: c.id }, hr), 'c2');
check('the candidate shows the outside interviewer HR may enter a scorecard for', c.outsideFor.length === 1 && c.outsideFor[0].id === ext.id);
const sc = Object.fromEntries(c.criteria.map(k => [k, 4]));
r = api('rec.score', { candidateId: c.id, scores: sc, recommendation: 'proceed', externalId: ext.id }, hr);
check('HR must say how the scorecard came', !r.ok && /how/.test(err(r)));
c = ok(api('rec.score', { candidateId: c.id, scores: sc, recommendation: 'proceed', comments: 'Good on CNC', externalId: ext.id, how: 'e-mail of 2 Dec' }, hr), 'xs');
const iv = Store.find('hr.interview', i => i.candidate_id === c.id && i.external_interviewer_id === ext.id);
check('the scorecard is the outside interviewer\'s, not HR\'s', iv.length === 1 && !iv[0].interviewer_employee_id && c.scorecards.some(s => /outside/.test(s.who) && s.average === 4));
check('and the edit log says HR entered it and how', Store.find('wf.audit_log', a => a.record_id === c.id && /entered by HR \(e-mail of 2 Dec\)/.test(a.after || a.reason || a.summary || JSON.stringify(a))).length === 1);
const other = ok(api('rec.extSave', { name: 'Ms Lata', phone: '9847055991', expires: dtYmd_(dtAddDays_(dtDay_(), 10)) }, hr), 'oth').rows.find(x => x.name === 'Ms Lata');
check('not for an outside interviewer not given this candidate', !api('rec.score', { candidateId: c.id, scores: sc, recommendation: 'proceed', externalId: other.id, how: 'phone' }, hr).ok);
check('the books agree', dtIntegrityCheck_(Auth.user(acc)).issues === 0);
done();
