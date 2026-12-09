// Drop 19.90: wherever an outside link lets someone do a step themselves, staff can do the same step for them.
// Vendors: Purchase add a vendor on the Vendors screen (the self-registration link stays); Purchase record the date the vendor promised
// and a dispatch the vendor phoned in, as the vendor would from the portal. Recruitment: HR record a candidate's consent given on paper
// and enter an outside interviewer's scorecard sent by e-mail. The portal keeps working alongside.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1990@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1990@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1990@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1990@demo.in', ['PURCHASE_EXEC']);
const pexec2 = addUser(dt, 'Anil Purchase', 'anil1990@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar1990@demo.in', ['STOREKEEPER']);
const owner = addUser(dt, 'Omana Owner', 'omana1990@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema1990@demo.in', ['HR_MGR']);
const today = dtYmd_(dtDay_()), later = dtYmd_(dtAddDays_(dtDay_(), 20));

// ================= vendors: the Vendors screen offers both ways
let vl = ok(api('vendors.list', { withCan: true }, pexec), 'vl');
check('Purchase may add a vendor and send the registration link from the Vendors screen', vl.canNew === true && vl.canLink === true && Array.isArray(vl.rows), vl);
const vs = ok(api('vendors.list', { withCan: true }, store), 'vs');
check('the storekeeper sees the list but neither button', vs.canNew === false && vs.canLink === false);
check('without withCan the list is still a plain list (older callers)', Array.isArray(ok(api('vendors.list', {}, pexec), 'plain')));
const blank = ok(api('parties.get', { id: null }, pexec), 'blank');
check('a new party opened from New vendor may be a vendor', blank.can.vendor === true && blank.can.create === true);
const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847001990', customer: false, vendor: true }), pexec), 'v').party;
check('staff registered the vendor', !!dtVendorByParty_(V.id));
const reg = ok(api('vendors.registerLink', {}, pexec), 'reg');
check('and the vendors\' own registration link still works', /\?vr=/.test(reg.url));

// ================= an order: promised date and dispatch, by staff and by the vendor
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: Store.get('mdm.item', it.id).version }, acct), 'vt');
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
const vend = dtVendorByParty_(V.id); Tx.run('t', Auth.user(sup), tx => tx.update('mdm.vendor', vend.id, { status: 'active' }));
const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines: [{ item_id: it.id, qty: 100, rate: 100 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
const line = po.lines[0].id;

let r = api('po.promise', { id: po.id, lines: [{ lineId: line, date: '2020-01-01' }] }, pexec2);
check('a promised date in the past is refused', !r.ok && /Today or later/.test(err(r)), err(r));
check('the storekeeper may not record a promise', !api('po.promise', { id: po.id, lines: [{ lineId: line, date: later }] }, store).ok);
const notesBefore = Store.find('wf.notification', n => n.recipient_id === Auth.user(pexec).id && /now promises/.test(n.body)).length;
let g = ok(api('po.promise', { id: po.id, lines: [{ lineId: line, date: later, note: 'Phoned: steel late at the mill' }] }, pexec2), 'promise').order;
check('the date the vendor promised on the phone shows on the order, marked as entered by staff', g.lines[0].promised === later && g.lines[0].promises[0].source === 'staff', g.lines[0].promises);
check('a later date than due tells the order\'s raiser (another person entered it)', Store.find('wf.notification', n => n.recipient_id === Auth.user(pexec).id && /now promises/.test(n.body)).length === notesBefore + 1);
ok(api('po.promise', { id: po.id, lines: [{ lineId: line, date: later }] }, pexec), 'own');
check('the raiser entering it themselves is not told about it', Store.find('wf.notification', n => n.recipient_id === Auth.user(pexec).id && /now promises/.test(n.body)).length === notesBefore + 1);

r = api('po.dispatchNote', { id: po.id, dispatched_on: today, lines: [{ poLineId: line, qty: 101 }] }, pexec2);
check('a dispatch of more than is still due is refused', !r.ok && /100/.test(err(r)), err(r));
g = ok(api('po.dispatchNote', { id: po.id, dispatched_on: today, vehicle_no: 'kl07 ab 1234', lr_no: '5521', transporter: 'Fast Lorry', lines: [{ poLineId: line, qty: 60 }], note: 'Called at 4 pm' }, pexec2), 'dn').order;
check('the dispatch phoned in shows on the order as entered by staff', g.dispatches.length === 1 && g.dispatches[0].source === 'staff' && g.dispatches[0].vehicle === 'KL07AB1234' && g.dispatches[0].lines[0].qty === 60, g.dispatches);
check('the gate sees it on the way, as a portal notice', JSON.stringify(ok(api('gate.expected', {}, store), 'gate')).includes('KL07AB1234'));

// the vendor still does the same from the portal
const token = /[?&]v=([A-Za-z0-9_\-]+)/.exec(ok(api('vendors.portalLink', { partyId: V.id }, pexec), 'link').url)[1];
ok(api('portal.v.dispatch', { token, poId: po.id, dispatched_on: today, vehicle_no: 'KL07CD9', lines: [{ poLineId: line, qty: 40 }] }), 'vendor dispatch');
ok(api('portal.v.promise', { token, poId: po.id, lines: [{ lineId: line, date: today }] }), 'vendor promise');
g = ok(api('po.get', { id: po.id }, pexec), 'g').order;
check('the vendor\'s own notice and promise sit beside the staff ones', g.dispatches.length === 2 && g.dispatches.some(x => x.source === 'vendor') && g.lines[0].promises[0].source === 'vendor' && g.lines[0].promised === today);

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
r = api('rec.consent', { id: c.id, how: '' }, hr);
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
