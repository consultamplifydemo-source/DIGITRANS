// HR app: the richer data set for the screen crawls, on top of hrdata.js and made only with the app's own actions: a requisition
// approved with a candidate, Babu's resignation accepted by his line manager, a review cycle opened, a training programme with a
// session, an award campaign, a staff survey and a job description with KRAs; and a purchase order's approval request left for the owner by
// the full system (written as rows: no action of this app makes one), which this app neither lists nor decides.
require('./hrdata.js');
const t = global.HRDATA;
const ok = (r, w) => { if (!r.ok) throw new Error('hrdata2: ' + w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
// recruitment: HR asks for a storekeeper, the owner approves, HR adds a candidate
let req = ok(api('rec.reqSave', { positionId: t.P.sk, headcount: 1, reason: 'new', justification: 'Night shift', type: 'permanent' }, t.hr), 'requisition');
req = Store.find('hr.requisition', x => x.position_id === t.P.sk)[0];
for (const w of [t.T.sm, t.T.gm, t.owner]) { req = Store.get('hr.requisition', req.id); if (req.status === 'approved') break; api('rec.reqDecide', { id: req.id, version: req.version, decision: 'approve' }, w); }
req = Store.get('hr.requisition', req.id);
ok(api('rec.candSave', { requisitionId: req.id, name: 'Ravi Kumar', phone: '9846011111', source: 'walk_in' }, t.hr), 'candidate');
// Babu resigns; Suma, his line manager, accepts
ok(api('exit.resign', { requestedLastDay: day(30), reason: 'Moving to Chennai' }, t.T.babu), 'resign');
const sep = Store.find('hr.separation', x => x.employee_id === t.E.babu.id)[0];
api('exit.accept', { id: sep.id, version: sep.version }, t.T.sm);
// a review cycle for the stores, opened by HR
const cy = ok(api('rv.cycleSave', { name: 'Annual review', kind: 'annual', from: day(-200), to: day(30), departments: ['D4'], selfDue: day(40), managerDue: day(50) }, t.hr), 'cycle');
const cyc = Store.find('hr.review_cycle', x => x.name === 'Annual review')[0];
ok(api('rv.cycleOpen', { id: cyc.id, version: cyc.version }, t.hr), 'cycle open');
// training: a programme and a session
const prog = ok(api('tr.programSave', { title: 'Fire safety', kind: 'safety', mode: 'classroom', hours: 3, mandatory: true, designations: [t.D.sk], refresh: 12 }, t.hr), 'programme');
const pr = Store.find('hr.training_program', x => x.title === 'Fire safety')[0];
ok(api('tr.sessionSave', { programId: pr.id, start: day(7), end: day(7), time: '10:00', place: 'Store', trainer: 'Fire officer', capacity: 5 }, t.hr), 'session');
// an award campaign and a survey
ok(api('aw.campaignSave', { name: 'Employee of the Month', kind: 'employee_of_month', prize: 'cash', amount: 2000, winners: 1, from: day(-10), to: day(20), departments: ['D4'], announce: true }, t.hr), 'campaign');
ok(api('sv.save', { title: 'How is work in the store?', questions: [{ q: 'How happy are you at work?', kind: 'rating' }, { q: 'Anything else?', kind: 'text' }], audience: 'departments', departments: ['D4'], anonymous: true, opens: day(0), closes: day(7), minAnswers: 2 }, t.hr), 'survey');
// a job description with KRAs for the storekeeper
const d = Store.get('mdm.designation', t.D.sk);
ok(api('jd.save', { designationId: t.D.sk, version: d.version, purpose: 'Keeps the stores', kras: [{ title: 'Stock accuracy', weight: 60 }, { title: 'Issues on time', weight: 40 }] }, t.hr), 'job description');
// another app's request waiting for the owner: approvals.list leaves it out, the page says Nothing waiting
const ownerId = Auth.user(t.owner).id, br = Store.all('mdm.branch')[0].id, now0 = new Date();
const std = { company_id: t.co, branch_id: br, version: 1, created_by: ownerId, created_at: now0, updated_by: ownerId, updated_at: now0, tx_id: 'hrdata2' };
const reqId = Utilities.getUuid();
Tx._raw('wf.approval_request', [Object.assign({ id: reqId, transaction_type_id: Utilities.getUuid(), source_table: 'purchase.purchase_order', source_id: Utilities.getUuid(), document_hash: 'x', value: 52000, department_code: 'D4', raised_by: t.E.sm ? (Store.find('mdm.user', u => u.employee_id === t.E.sm.id)[0] || {}).id : ownerId, status: 'submitted', owner_self_action: false, submitted_at: now0 }, std)]);
Tx._raw('wf.approval_step', [Object.assign({ id: Utilities.getUuid(), approval_request_id: reqId, sequence: 1, part: 'A', role_code: 'OWNER', assignee_user_id: ownerId, due_at: new Date(now0.getTime() + 864e5) }, std)]);
Store.forget('wf.approval_request'); Store.forget('wf.approval_step');
t.foreignRequest = reqId;
if (require.main === module) console.log('hrdata2: requisition ' + req.status + ', candidates ' + Store.all('hr.candidate').length + ', separation ' + Store.get('hr.separation', sep.id).status + ', cycle ' + Store.get('hr.review_cycle', cyc.id).status + ', sessions ' + Store.all('hr.training_session').length + ', campaigns ' + Store.all('hr.award_campaign').length + ', surveys ' + Store.all('hr.survey').length + ', approvals listed for the owner ' + api('approvals.list', {}, t.owner).data.length + ' of ' + Store.all('wf.approval_step').length + ' waiting steps');
