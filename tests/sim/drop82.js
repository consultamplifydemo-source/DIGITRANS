// Drop 8.2: leave. Seeded types; yearly credits (pro rata for joiners, monthly), opening balances, the sandwich rule
// (inside and bridging), half days of the person's own shift, documents, balances held while waiting, routes (HR staff to
// the top), decisions, cancellation, attendance laid over by leave, notice period (forfeit, notice-period leave decided by
// HR), year-end carry-forward / lapse / encashment, leave earned by days worked, comp-off for holiday work and its lapse.
require('./pindate.js')('2026-11-14T10:00');   // its dates are fixed: the last working day of 31 December 2026 must still be to come
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const sales = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const PHOTO = 'data:image/jpeg;base64,' + Buffer.from('\xff\xd8\xff\xe0 fake jpeg bytes for a selfie').toString('base64');
const PDF = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 medical certificate').toString('base64');
const at = (ymd, hm) => new Date(ymd + 'T' + hm + ':00+05:30');
const clock = (ymd, hm) => { DT_NOW_ = () => at(ymd, hm); };
const HO = { lat: 9.9816, lng: 76.2999 }, FAC = { lat: 10.0159, lng: 76.3419 };
const cron = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
const setS = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, dt), 'set ' + key); };

// ================= 0. people
const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: HO.lat, lng: HO.lng }, hr), 'ho').rows.find(s => s.name === 'Head office').id;
const fac = ok(api('worksites.save', { name: 'Factory', kind: 'factory', line1: 'KINFRA', city: 'Kochi', state: '32', pin: '682030', lat: FAC.lat, lng: FAC.lng, radius: 200 }, hr), 'fac').rows.find(s => s.name === 'Factory').id;
const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
des('hrx', { title: 'HR Executive', dept: 'D6', level: 'L3', reportsTo: D.gm, role: roleId('HR_EXEC') });
des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
des('op', { title: 'Machine Operator', dept: 'D5', level: 'L4', reportsTo: D.gm });
const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
pos('md', { designationId: D.md, headcount: 1, siteId: ho }); pos('gm', { designationId: D.gm, headcount: 1, siteId: ho }); pos('hrx', { designationId: D.hrx, headcount: 1, siteId: ho });
pos('oa', { designationId: D.oa, headcount: 3, siteId: ho }); pos('op', { designationId: D.op, headcount: 2, siteId: fac });
const T = {}, E = {};
const hire = (k, b) => {
  const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true }, b), hr), 'emp ' + k);
  E[k] = res.employee; if (res.secrets) T[k] = signInAs(res.secrets.login, res.secrets.pin, String(500000 + Object.keys(T).length * 1111 + 7));
};
hire('md', { first: 'Mathew', positionId: P.md, phone: '9847200001', att: { mode: 'not_tracked' } });
hire('gm', { first: 'George', positionId: P.gm, phone: '9847200002', joined: '2024-06-01' });
hire('hari', { first: 'Hari', positionId: P.hrx, phone: '9847200003' });
hire('anu', { first: 'Anu', positionId: P.oa, phone: '9847200004' });
hire('bina', { first: 'Bina', positionId: P.oa, phone: '9847200005', joined: '2025-01-10' });
hire('biju', { first: 'Biju', positionId: P.op, phone: '9847200006', joined: '2025-01-01', att: { mode: 'fixed_site' } });
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
check('every employee has the Leave tile; a user who is not an employee does not', tiles(T.anu).includes('my_leave') && !tiles(sales).includes('my_leave'));

// ================= 1. types and the first credits
const types = ok(api('leave.types', {}, hr), 'types').types, ty = c => types.find(t => t.code === c);
check('seven leave types are seeded: casual, sick, earned, maternity, comp-off, without pay, notice-period',
  ['CL', 'SL', 'EL', 'ML', 'CO', 'LOP', 'NPL'].every(ty) && ty('EL').balance_kind === 'earned_by_work' && Number(ty('EL').max_carry_forward) === 30 && ty('NPL').notice_rule === 'notice_leave');
check('statutory starting points: earned leave 1 day per 20 worked after 180 days, no sandwich; maternity 182 days', Number(ty('EL').work_days_per_day) === 20 && Number(ty('EL').min_days_worked) === 180 && ty('EL').sandwich === false && Number(ty('ML').max_days_per_request) === 182);
check('only HR changes leave types', !api('leave.typeSave', Object.assign({}, ty('CL'), { days_per_year: 30 }), sales).ok);
clock('2026-11-16', '01:00');
let night = dtLeaveNightly_(cron);
let me = ok(api('leave.me', {}, T.anu), 'me anu'), bal = c => me.balances.find(b => b.code === c);
check('the night gives the yearly credits: Anu joined in April, so 9 of the 12 casual and sick days', night.credits > 0 && bal('CL').balance === 9 && bal('SL').balance === 9 && bal('CL').available === 9);
check('earned leave starts empty (it is earned by days worked in a whole year)', bal('EL').balance === 0 && bal('EL').kept === true);
check('a second night gives nothing twice', dtLeaveNightly_(cron).credits === 0);
let r = api('leave.adjust', { employeeId: E.anu.id, typeId: ty('EL').id, kind: 'opening', days: 6, note: 'Carried from the old register' }, sales);
check('only HR enters balances', !r.ok);
r = api('leave.adjust', { employeeId: E.anu.id, typeId: ty('EL').id, kind: 'opening', days: 6, note: '' }, hr);
check('a balance entry needs a reason', !r.ok && /reason/.test(err(r)));
ok(api('leave.adjust', { employeeId: E.anu.id, typeId: ty('EL').id, kind: 'opening', days: 6, note: 'Carried from the old register' }, hr), 'opening');
r = api('leave.adjust', { employeeId: E.anu.id, typeId: ty('EL').id, kind: 'opening', days: 2, note: 'again' }, hr);
check('one opening balance a year; after that only corrections', !r.ok && /already entered/.test(err(r)));
check('HR\'s own balance is changed by someone else', !api('leave.adjust', { employeeId: E.hari.id, typeId: ty('EL').id, kind: 'opening', days: 2, note: 'x' }, T.hari).ok);

// ================= 2. counting: working days, the sandwich rule, half days
clock('2026-11-16', '10:00');
const pv = b => ok(api('leave.preview', b, T.anu), 'preview');
let x = pv({ typeId: ty('CL').id, from: '2026-11-20', to: '2026-11-23' });
check('casual leave Friday to Monday: 3 working days, and the Sunday inside counts too (sandwich rule) = 4', x.ok && x.asked === 3 && x.charged === 4 && x.sandwich === 1);
x = pv({ typeId: ty('SL').id, from: '2026-11-20', to: '2026-11-23' });
check('sick leave the same days: no sandwich rule, 3 days', x.asked === 3 && x.charged === 3 && x.sandwich === 0);
x = pv({ typeId: ty('CL').id, from: '2026-11-22', to: '2026-11-22' });
check('leave on a weekly off alone is refused', !x.ok && /no working days/.test(JSON.stringify(x.errors)));
x = pv({ typeId: ty('EL').id, from: '2026-11-24', to: '2026-11-24', half: 'first' });
check('earned leave is taken in whole days', !x.ok && /whole days/.test(JSON.stringify(x.errors)));
x = pv({ typeId: ty('CL').id, from: '2026-11-17', to: '2026-11-30' });
check('more than the balance is refused, saying what is available', !x.ok && /9 available/.test(JSON.stringify(x.errors)));
x = pv({ typeId: ty('NPL').id, from: '2026-11-24', to: '2026-11-24' });
check('notice-period leave is only for the notice period', !x.ok && /only for the notice period/.test(JSON.stringify(x.errors)));
x = pv({ typeId: ty('CL').id, from: '2026-12-30', to: '2027-01-02' });
check('leave running into the next leave year is asked for in two parts', !x.ok && /next leave year/.test(JSON.stringify(x.errors)));
x = pv({ typeId: ty('CL').id, from: '2026-11-02', to: '2026-11-02' });
check('leave goes back 7 days at most (setting)', !x.ok && /7 days back/.test(JSON.stringify(x.errors)));

// ================= 3. asking, deciding
r = api('leave.ask', { typeId: ty('CL').id, from: '2026-11-20', to: '2026-11-20' }, T.anu);
check('a request needs a reason', !r.ok && /reason/.test(err(r)));
const a1 = ok(api('leave.ask', { typeId: ty('CL').id, from: '2026-11-20', to: '2026-11-21', reason: 'Family function' }, T.anu), 'ask 1').request;
check('Friday and Saturday asked: 2 days, waiting for the line manager (the General Manager on the chart)', a1.charged === 2 && a1.status === 'pending' && a1.stage === 'line');
me = ok(api('leave.me', {}, T.anu), 'me');
check('waiting days are held: 9 casual, 2 waiting, 7 available', bal('CL').balance === 9 && bal('CL').waiting === 2 && bal('CL').available === 7);
x = pv({ typeId: ty('CL').id, from: '2026-11-21', to: '2026-11-21' });
check('two leaves on the same day are refused', !x.ok && /already waiting/.test(JSON.stringify(x.errors)));
x = pv({ typeId: ty('CL').id, from: '2026-11-23', to: '2026-11-23' });
check('Monday after it: the Sunday between the two leaves is counted (bridging) = 2 days', x.ok && x.asked === 1 && x.charged === 2 && x.chargedFrom === '2026-11-22');
check('Anu cannot decide her own leave', !api('leave.decide', { id: a1.id, decision: 'approve' }, T.anu).ok);
check('HR cannot decide before the line manager', !api('leave.decide', { id: a1.id, decision: 'approve' }, hr).ok);
const gmTeam = ok(api('leave.team', {}, T.gm), 'gm team');
check('the General Manager sees it waiting for him', gmTeam.waiting.some(q => q.id === a1.id));
check('the request reaches him as a notice', Store.find('wf.notification', n => /asks for Casual leave 2026-11-20/.test(n.body)).length >= 1);
let d1 = ok(api('leave.decide', { id: a1.id, decision: 'approve', note: 'OK', version: Store.get('hr.leave_request', a1.id).version }, T.gm), 'gm ok');
check('after the line manager it waits for HR', d1.status === 'pending' && d1.stage === 'hr');
r = api('leave.decide', { id: a1.id, decision: 'reject', version: Store.get('hr.leave_request', a1.id).version }, hr);
check('turning down needs a reason', !r.ok && /Say why/.test(err(r)));
d1 = ok(api('leave.decide', { id: a1.id, decision: 'approve', version: Store.get('hr.leave_request', a1.id).version }, hr), 'hr ok');
me = ok(api('leave.me', {}, T.anu), 'me');
check('approved: the days leave the balance (9 − 2 = 7), taken this year 2', d1.status === 'approved' && bal('CL').balance === 7 && bal('CL').waiting === 0 && bal('CL').taken === 2);
check('the ledger keeps the use', Store.find('hr.leave_ledger', l => l.request_id === a1.id && l.kind === 'taken' && Number(l.days) === -2).length === 1);
check('Anu is told', Store.find('wf.notification', n => /Your Casual leave 2026-11-20 to 2026-11-21 was approved/.test(n.body)).length === 1);
const a2 = ok(api('leave.ask', { typeId: ty('CL').id, from: '2026-11-23', to: '2026-11-23', reason: 'Travel back' }, T.anu), 'ask 2').request;
check('the Monday request counts the bridged Sunday: 2 days from 22 Nov', a2.charged === 2 && a2.sandwich === 1 && a2.chargedFrom === '2026-11-22');
ok(api('leave.withdraw', { id: a2.id, version: Store.get('hr.leave_request', a2.id).version }, T.anu), 'withdraw');
check('withdrawn: nothing held any more', ok(api('leave.me', {}, T.anu), 'me').balances.find(b => b.code === 'CL').waiting === 0);

// sick leave longer than 2 days needs a document
r = api('leave.ask', { typeId: ty('SL').id, from: '2026-11-25', to: '2026-11-27', reason: 'Fever' }, T.anu);
check('sick leave of 3 days needs a supporting document', !r.ok && /supporting document/.test(err(r)));
const s1 = ok(api('leave.ask', { typeId: ty('SL').id, from: '2026-11-25', to: '2026-11-27', reason: 'Fever', document: { dataUrl: PDF, fileName: 'cert.pdf' } }, T.anu), 'sick').request;
check('with the certificate it is sent, filed as the employee\'s document', s1.document && Store.get('hr.document', s1.documentId).doc_kind === 'leave_support');
check('the line manager can open the certificate; another employee cannot', api('leave.doc', { id: s1.id }, T.gm).ok && !api('leave.doc', { id: s1.id }, T.bina).ok);
ok(api('leave.decide', { id: s1.id, decision: 'reject', note: 'Please see HR first', version: Store.get('hr.leave_request', s1.id).version }, T.gm), 'reject');
check('turned down at the first stage: it goes no further', Store.get('hr.leave_request', s1.id).status === 'rejected' && ok(api('leave.me', {}, T.anu), 'me').balances.find(b => b.code === 'SL').waiting === 0);

// HR staff's own leave goes to the top in place of HR
const h1 = ok(api('leave.ask', { typeId: ty('CL').id, from: '2026-11-19', to: '2026-11-19', reason: 'Personal' }, T.hari), 'hari').request;
check('HR staff\'s leave: line manager, then the General Manager or owner (not HR)', h1.route.join() === 'line,top');
ok(api('leave.decide', { id: h1.id, decision: 'approve', version: Store.get('hr.leave_request', h1.id).version }, T.gm), 'gm hari');
const h1b = dtLeaveReqOut_(Store.get('hr.leave_request', h1.id));
check('the General Manager decided the line stage, so the owner decides the top one', h1b.stage === 'top' && Store.get('hr.leave_request', h1.id).approver_ids.split(',').every(id => id !== Auth.user(T.gm).id));
check('HR cannot decide it', !api('leave.decide', { id: h1.id, decision: 'approve', version: Store.get('hr.leave_request', h1.id).version }, hr).ok);
ok(api('leave.decide', { id: h1.id, decision: 'approve', version: Store.get('hr.leave_request', h1.id).version }, owner), 'owner hari');
check('the owner approves it', Store.get('hr.leave_request', h1.id).status === 'approved');

// ================= 4. leave in attendance
clock('2026-11-20', '09:35');
r = api('att.punch', { kind: 'in', lat: HO.lat, lng: HO.lng, photo: PHOTO }, T.anu);
check('on a day of approved leave the check-in is refused, saying how to work instead', !r.ok && /on leave today/.test(JSON.stringify(r)));
let att = ok(api('att.me', {}, T.anu), 'att me');
check('the attendance calendar shows the leave', att.plan.kind === 'leave' && att.plan.leave.code === 'CL' && att.days.find(d => d.date === '2026-11-21').plan.kind === 'leave');
clock('2026-11-21', '01:00'); dtAttNightly_(cron);
const rec = (id, ymd) => Store.find('hr.attendance', a => a.employee_id === id && dtYmd_(a.attendance_date) === ymd && !a.voided_at)[0];
check('the night marks the day as leave, linked to the request', rec(E.anu.id, '2026-11-20').status === 'leave' && rec(E.anu.id, '2026-11-20').leave_request_id === a1.id);
// half day: first half off, the shift starts in the middle
clock('2026-11-17', '10:00');
const hd = ok(api('leave.ask', { typeId: ty('CL').id, from: '2026-11-24', half: 'first', reason: 'Bank work' }, T.anu), 'half').request;
check('a half day counts ½', hd.charged === 0.5 && hd.half === 'first');
ok(api('leave.decide', { id: hd.id, decision: 'approve', version: Store.get('hr.leave_request', hd.id).version }, T.gm), 'hd gm');
ok(api('leave.decide', { id: hd.id, decision: 'approve', version: Store.get('hr.leave_request', hd.id).version }, hr), 'hd hr');
clock('2026-11-24', '13:40');
att = ok(api('att.me', {}, T.anu), 'att me');
check('first-half leave: her day starts at the middle of the shift (13:45)', att.plan.kind === 'work' && att.plan.start === '13:45' && att.plan.leave.half === 'first');
clock('2026-11-24', '13:50');
const inH = ok(api('att.punch', { kind: 'in', lat: HO.lat, lng: HO.lng, photo: PHOTO }, T.anu), 'half in');
check('in at 13:50 is not late (grace 10 minutes from 13:45)', inH.late === 0 && rec(E.anu.id, '2026-11-24').leave_days === 0.5);
clock('2026-11-24', '18:05');
const outH = ok(api('att.punch', { kind: 'out', lat: HO.lat, lng: HO.lng, photo: PHOTO }, T.anu), 'half out');
check('about 4 hours worked is not turned into a half-day absence on a half-day leave', outH.status === 'present');
const reg = ok(api('att.register', { month: '2026-11' }, hr), 'reg'), anuRow = reg.rows.find(q => q.name === 'Anu');
check('the register: L on leave days, P/L on the half day, leave totalled', anuRow.days[19] === 'L' && anuRow.days[23] === 'P/L' && anuRow.totals.leave === 1.5);
const ro = ok(api('att.roster', { month: '2026-11' }, hr), 'roster');
check('the roster shows the leave over the plan without changing it', ro.rows.find(q => q.name === 'Anu').leaves[19] === 'CL' && ro.rows.find(q => q.name === 'Anu').days[19] === '');

// cancel: the employee before it starts; HR after
clock('2026-11-25', '10:00');
const c1 = ok(api('leave.ask', { typeId: ty('CL').id, from: '2026-12-01', to: '2026-12-02', reason: 'Wedding' }, T.anu), 'c1').request;
ok(api('leave.decide', { id: c1.id, decision: 'approve', version: Store.get('hr.leave_request', c1.id).version }, T.gm), 'c1 gm');
ok(api('leave.decide', { id: c1.id, decision: 'approve', version: Store.get('hr.leave_request', c1.id).version }, hr), 'c1 hr');
const before = ok(api('leave.me', {}, T.anu), 'me').balances.find(b => b.code === 'CL').balance;
ok(api('leave.cancel', { id: c1.id, version: Store.get('hr.leave_request', c1.id).version }, T.anu), 'cancel');
check('cancelled before it starts: the 2 days come back', ok(api('leave.me', {}, T.anu), 'me').balances.find(b => b.code === 'CL').balance === before + 2);
r = api('leave.cancel', { id: a1.id, version: Store.get('hr.leave_request', a1.id).version }, T.anu);
check('leave that has started is cancelled by HR, not the employee', !r.ok && /has started/.test(JSON.stringify(r)));
r = api('leave.cancel', { id: a1.id, version: Store.get('hr.leave_request', a1.id).version }, hr);
check('HR gives a reason to cancel', !r.ok && /reason/.test(err(r)));
ok(api('leave.cancel', { id: a1.id, reason: 'She came to work on Saturday', version: Store.get('hr.leave_request', a1.id).version }, hr), 'hr cancel');
check('HR\'s cancellation: the days come back and the days marked as leave become absent for HR to correct', rec(E.anu.id, '2026-11-20').status === 'absent' && !rec(E.anu.id, '2026-11-20').leave_request_id);

// backdated sick leave turns an absence into leave
clock('2026-11-26', '01:00'); dtAttNightly_(cron);
check('Bina had no record on the 25th: absent', rec(E.bina.id, '2026-11-25').status === 'absent');
clock('2026-11-26', '10:00');
const bs = ok(api('leave.ask', { typeId: ty('SL').id, from: '2026-11-25', to: '2026-11-25', reason: 'Unwell' }, T.bina), 'bina sick').request;
ok(api('leave.decide', { id: bs.id, decision: 'approve', version: Store.get('hr.leave_request', bs.id).version }, T.gm), 'bs gm');
ok(api('leave.decide', { id: bs.id, decision: 'approve', version: Store.get('hr.leave_request', bs.id).version }, hr), 'bs hr');
check('approved after the day: the absent day becomes sick leave', rec(E.bina.id, '2026-11-25').status === 'leave');

// ================= 5. notice period
ok(api('leave.adjust', { employeeId: E.bina.id, typeId: ty('EL').id, kind: 'opening', days: 10, note: 'Old register' }, hr), 'bina el');
const bv = Store.get('mdm.employee', E.bina.id).version;
ok(api('employees.exit', { id: E.bina.id, date: '2026-12-31', kind: 'resigned', reason: 'Moving', version: bv }, hr), 'notice');
let bb = ok(api('leave.employee', { employeeId: E.bina.id }, hr), 'bina bal'), bbal = c => bb.balances.find(b => b.code === c);
check('going on notice: casual and sick leave are given up once; earned leave is kept (it is paid on exit)', bbal('CL').balance === 0 && bbal('SL').balance === 0 && bbal('EL').balance === 10 && bb.ledger.some(l => l.kind === 'forfeit'));
const bme = ok(api('leave.me', {}, T.bina), 'bina me');
check('she sees that she is on notice', bme.employee.onNotice === true && bme.employee.exitDate === '2026-12-31');
r = api('leave.preview', { typeId: ty('EL').id, from: '2026-12-03', to: '2026-12-03' }, T.bina);
check('during notice ordinary leave is not taken', !ok(r, 'pv').ok && /notice-period leave/.test(JSON.stringify(ok(r, 'pv').errors)));
const np = ok(api('leave.ask', { typeId: ty('NPL').id, from: '2026-12-03', to: '2026-12-04', reason: 'Exam' }, T.bina), 'npl').request;
ok(api('leave.decide', { id: np.id, decision: 'approve', version: Store.get('hr.leave_request', np.id).version }, T.gm), 'np gm');
r = api('leave.decide', { id: np.id, decision: 'approve', version: Store.get('hr.leave_request', np.id).version }, hr);
check('HR must choose: unpaid, or extend the notice period', !r.ok && /extend the notice/.test(err(r)));
ok(api('leave.decide', { id: np.id, decision: 'approve', treatment: 'extend_notice', version: Store.get('hr.leave_request', np.id).version }, hr), 'np hr');
check('extended: her last day moves on by the 2 days', dtYmd_(Store.get('mdm.employee', E.bina.id).exit_date) === '2027-01-02' && Store.get('hr.leave_request', np.id).notice_treatment === 'extend_notice');
ok(api('leave.encash', { employeeId: E.bina.id, typeId: ty('EL').id, days: 4, note: 'Asked for encashment' }, hr), 'encash');
check('earned leave encashed leaves the balance (paid through payroll)', ok(api('leave.employee', { employeeId: E.bina.id }, hr), 'b').balances.find(b => b.code === 'EL').balance === 6);
check('casual leave cannot be encashed', !api('leave.encash', { employeeId: E.anu.id, typeId: ty('CL').id, days: 1, note: 'x' }, hr).ok);

// ================= 6. comp-off for work on a weekly off, and its lapse
setS('leave.compoff_auto', 'yes');
clock('2026-11-29', '06:00');
ok(api('att.punch', { kind: 'in', lat: FAC.lat, lng: FAC.lng, photo: PHOTO }, T.biju), 'biju sunday');
clock('2026-11-29', '14:05'); ok(api('att.punch', { kind: 'out', lat: FAC.lat, lng: FAC.lng, photo: PHOTO }, T.biju), 'biju out');
clock('2026-11-30', '01:00'); dtAttNightly_(cron); night = dtLeaveNightly_(cron);
let bj = ok(api('leave.me', {}, T.biju), 'biju me');
check('worked on his Sunday off: a comp-off day is given and he is told', night.compoff === 1 && bj.balances.find(b => b.code === 'CO').balance === 1 && Store.find('wf.notification', n => /Compensatory off for working on 2026-11-29/.test(n.body)).length === 1);
check('not given twice', dtLeaveNightly_(cron).compoff === 0);

// ================= 7. year end and leave earned by days worked
// Biju worked 2026: 230 more days present on record
clock('2026-12-31', '20:00');
const bu = Auth.user(T.biju);
Tx.run('test_attendance', Auth.user(hr), tx => {
  let n = 0;
  for (let d = '2026-01-02'; n < 230; d = dtYmdAdd_(d, 1)) { if (dtYmdDate_(d).getDay() === 0 || Store.find('hr.attendance', a => a.employee_id === E.biju.id && dtYmd_(a.attendance_date) === d).length) continue; tx.insert('hr.attendance', { employee_id: E.biju.id, attendance_date: dtYmdDate_(d), source: 'manual', status: 'present', missed_out: false }); n++; }
});
ok(api('leave.adjust', { employeeId: E.gm.id, typeId: ty('EL').id, kind: 'opening', days: 42, note: 'Old register' }, hr), 'gm el');
const gmCl = ok(api('leave.employee', { employeeId: E.gm.id }, hr), 'gm').balances.find(b => b.code === 'CL').balance;
clock('2027-01-01', '01:00'); night = dtLeaveNightly_(cron);
const g27 = ok(api('leave.employee', { employeeId: E.gm.id, year: 2027 }, hr), 'gm 27'), g26 = ok(api('leave.employee', { employeeId: E.gm.id, year: 2026 }, hr), 'gm 26');
check('year end: 30 days of earned leave carried forward; the 12 above the limit are encashed', g27.ledger.some(l => l.type === 'EL' && l.kind === 'carry_forward' && l.days === 30) && g26.ledger.some(l => l.type === 'EL' && l.kind === 'encash' && l.days === -12));
check('casual leave left at the year end lapses', gmCl > 0 && g26.ledger.some(l => l.type === 'CL' && l.kind === 'lapse' && l.days === -gmCl) && g26.balances.find(b => b.code === 'CL').balance === 0);
check('the new year\'s casual and sick leave are given in full', g27.balances.find(b => b.code === 'CL').balance === 12 && g27.balances.find(b => b.code === 'SL').balance === 12);
const b27 = ok(api('leave.employee', { employeeId: E.biju.id, year: 2027 }, hr), 'biju 27');
check('earned leave from days worked: 231 days in 2026 (230 on record and the Sunday he worked) ÷ 20 = 11 days for 2027', b27.balances.find(b => b.code === 'EL').balance === 11 && b27.ledger.some(l => l.kind === 'earned' && /231 days worked/.test(l.note)));
const a27 = ok(api('leave.employee', { employeeId: E.anu.id, year: 2027 }, hr), 'anu 27');
check('fewer than 180 days worked: no earned leave yet, and the year is looked at once', a27.ledger.some(l => l.type === 'EL' && l.kind === 'earned' && l.days === 0));
check('the year end runs once', (() => { const n2 = dtLeaveNightly_(cron); return n2.carried === 0 && n2.encashed === 0 && n2.lapsed === 0 && n2.credits === 0; })());
clock('2027-01-29', '01:00'); night = dtLeaveNightly_(cron);
check('unused after 60 days, the comp-off lapses', night.expired >= 1 && ok(api('leave.me', {}, T.biju), 'biju').balances.find(b => b.code === 'CO').balance === 0);

// ================= 8. a monthly credit, HR's view, help
clock('2027-03-02', '01:00');
ok(api('leave.typeSave', Object.assign({}, ty('SL'), { credit: 'monthly' }), hr), 'monthly SL');
dtLeaveNightly_(cron);
const anuSL = Store.find('hr.leave_ledger', l => l.employee_id === E.anu.id && l.kind === 'accrual' && Number(l.leave_year) === 2027);
check('sick leave credited monthly: a twelfth each month (January to March)', anuSL.length === 3 && anuSL.every(l => Number(l.days) === 1));
const team = ok(api('leave.team', { month: '2026-11' }, hr), 'hr team');
check('HR sees everyone\'s balances and can adjust and encash', team.balances.length >= 5 && team.canAdjust && team.canEncash && team.types.some(t => t.code === 'EL'));
check('a member of staff without a team has no team leave view', !api('leave.team', {}, T.anu).ok);
const help = ok(api('help.guide', {}, T.anu), 'help');
check('Help explains leave to every employee', help.topics.some(t => t.id === 'my_leave') && help.flows.some(f => f.id === 'leave'));
DT_NOW_ = null;
done();
