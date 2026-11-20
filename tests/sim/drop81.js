// Drop 8.1: attendance. Check-in and check-out with a photograph and the location (by attendance mode), the day's plan
// (roster, holiday, weekly off, usual shift), late / early / overtime / half day, night shifts, short permissions,
// corrections, work from home, routes and caps, HR voids and manual entries, the team board, the register, the roster,
// photographs, the nightly marking and the light check-in path.
const { check, signInAs, addUser, done } = require('./lib.js');
const G = require('./gas.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const sales = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const PHOTO = 'data:image/jpeg;base64,' + Buffer.from('\xff\xd8\xff\xe0 fake jpeg bytes for a selfie').toString('base64');
const at = (ymd, hm) => new Date(ymd + 'T' + hm + ':00+05:30');
const clock = (ymd, hm) => { DT_NOW_ = () => at(ymd, hm); };
const FAC = { lat: 10.0159, lng: 76.3419 }, HO = { lat: 9.9816, lng: 76.2999 }, HOME = { lat: 9.9312, lng: 76.2673 };
const MON = '2026-11-16', TUE = '2026-11-17', WED = '2026-11-18', THU = '2026-11-19', FRI = '2026-11-20';

// ================= 0. set-up: rules, shifts, org chart, people
let setup = ok(api('att.setup', {}, hr), 'setup');
const rule = c => setup.rules.find(r => r.code === c), shift = c => setup.shifts.find(s => s.code === c);
check('seeded: an office rule and a factory rule, the General shift and shifts A, B and C (C crosses midnight)',
  rule('GEN') && rule('FAC') && shift('GEN').start_time === '09:30' && shift('C').crosses_midnight === true && shift('A').site_kind === 'factory');
check('only HR changes work rules', !api('att.ruleSave', { code: 'X', name: 'x', daily_hours: 8 }, sales).ok);
let r = api('att.shiftSave', { code: 'WO', name: 'Bad', start_time: '09:00', end_time: '17:00' }, hr);
check('a shift code cannot be WO, H or OD', !r.ok && /not WO/.test(err(r)));
setup = ok(api('att.shiftSave', { code: 'N', name: 'Night watch', start_time: '20:00', end_time: '04:00', site_kind: 'factory' }, hr), 'shift N');
check('a new shift ending before it starts crosses midnight', setup.shifts.find(s => s.code === 'N').crosses_midnight === true);

const fac = ok(api('worksites.save', { name: 'Factory', kind: 'factory', line1: 'KINFRA', city: 'Kochi', state: '32', pin: '682030', lat: FAC.lat, lng: FAC.lng, radius: 200 }, hr), 'site').rows.find(s => s.name === 'Factory').id;
const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: HO.lat, lng: HO.lng }, hr), 'ho').rows.find(s => s.name === 'Head office').id;
const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
des('pm', { title: 'Production Manager', dept: 'D5', level: 'L2', reportsTo: D.gm, head: true, role: roleId('PROD_SUP') });
des('sup', { title: 'Production Supervisor', dept: 'D5', level: 'L3', reportsTo: D.pm, role: roleId('PROD_SUP') });
des('op', { title: 'Machine Operator', dept: 'D5', level: 'L4', reportsTo: D.sup });
des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
pos('md', { designationId: D.md, headcount: 1, siteId: ho }); pos('gm', { designationId: D.gm, headcount: 1, siteId: ho }); pos('pm', { designationId: D.pm, headcount: 1, siteId: fac });
pos('sup', { designationId: D.sup, headcount: 1, siteId: fac }); pos('op', { designationId: D.op, headcount: 3, siteId: fac }); pos('oa', { designationId: D.oa, headcount: 1, siteId: ho });
const T = {}, E = {};
const hire = (k, b) => {
  const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true }, b), hr), 'emp ' + k);
  E[k] = res.employee; if (res.secrets) T[k] = signInAs(res.secrets.login, res.secrets.pin, String(400000 + Object.keys(T).length * 1111 + 7));
};
hire('md', { first: 'Mathew', positionId: P.md, phone: '9847100001', att: { mode: 'not_tracked' } });
hire('gm', { first: 'George', positionId: P.gm, phone: '9847100002' });
hire('pm', { first: 'Prakash', positionId: P.pm, phone: '9847100003', att: { ruleId: rule('FAC').id } });
hire('sup', { first: 'Suresh', positionId: P.sup, phone: '9847100004', att: { ruleId: rule('FAC').id } });
hire('sunil', { first: 'Sunil', positionId: P.op, phone: '9847100005', att: { ruleId: rule('FAC').id, shiftId: shift('A').id, mode: 'roster_linked', sites: [ho] } });
hire('biju', { first: 'Biju', positionId: P.op, phone: '9847100006', att: { ruleId: rule('FAC').id, shiftId: shift('A').id, mode: 'fixed_site' } });
hire('anu', { first: 'Anu', positionId: P.oa, phone: '9847100007', att: { mode: 'fixed_site', wfh: true } });
check('the employee form keeps the attendance fields', E.sunil.att.mode === 'roster_linked' && E.sunil.att.sites.join() === ho && E.anu.att.wfh === true && E.md.att.mode === 'not_tracked');
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
check('every employee has Attendance; a supervisor with a team also has Team attendance', tiles(T.anu).includes('my_attendance') && !tiles(T.anu).includes('team_attendance') && tiles(T.sup).includes('team_attendance'));
check('HR has Team attendance and Shifts and holidays; a user who is not an employee has neither attendance tile', tiles(hr).includes('team_attendance') && tiles(hr).includes('att_setup') && !tiles(sales).includes('my_attendance') && !tiles(sales).includes('team_attendance'));

// ================= 1. the day's plan and check-in
clock(MON, '09:20');
let me = ok(api('att.me', {}, T.anu), 'me anu');
check('Monday for the office assistant: the General shift 09:30–18:00, photograph needed', me.plan.kind === 'work' && me.plan.start === '09:30' && me.plan.end === '18:00' && me.photo === true);
const sunday = me.days.find(d => d.date === '2026-11-15');
check('Sunday is the weekly off on the month calendar', sunday.plan.kind === 'weekly_off');
check('the attendance page needs an employee record', !api('att.me', {}, sales).ok);
clock(MON, '09:35');
r = api('att.punch', { kind: 'in', lat: HO.lat, lng: HO.lng }, T.anu);
check('no photograph, no check-in', !r.ok && /photograph/.test(err(r) + JSON.stringify(r)));
r = api('att.punch', { kind: 'in', photo: PHOTO }, T.anu);
check('no location, no check-in (unless the person may check in anywhere)', !r.ok && /location/.test(JSON.stringify(r)));
r = api('att.punch', { kind: 'in', lat: FAC.lat, lng: FAC.lng, photo: PHOTO }, T.anu);
check('too far from her work site: refused, saying how far', !r.ok && /km|m from Head office/.test(JSON.stringify(r)));
const filesBefore = Object.keys(G.files).length;
Store._memo = {};
const inA = ok(api('att.punch', { kind: 'in', lat: HO.lat + 0.0005, lng: HO.lng, photo: PHOTO }, T.anu), 'anu in');
check('checked in within the radius: present, not late (inside the 10 minutes grace)', inA.status === 'present' && inA.late === 0 && inA.site === 'Head office' && inA.distance > 0 && inA.distance < 150);
check('the check-in read only the last rows of attendance, not the whole tab', !Store._memo['hr.attendance']);
check('the photograph is filed in Drive (documents › attendance › month)', Object.keys(G.files).length === filesBefore + 1 && Object.values(G.files).some(f => /E\d+ 2026-11-16 in/.test(f.name)));
r = api('att.punch', { kind: 'in', lat: HO.lat, lng: HO.lng, photo: PHOTO }, T.anu);
check('one check-in a day', !r.ok && /already checked in/.test(JSON.stringify(r)));
check('a refused check-in leaves no photograph behind', Object.values(G.files).filter(f => /2026-11-16 in/.test(f.name) && !f.trashed).length === 1);
r = api('att.punch', { kind: 'in', lat: HO.lat, lng: HO.lng, photo: PHOTO }, T.md);
check('someone whose attendance is not kept cannot check in', !r.ok && /not kept/.test(JSON.stringify(r)));

// factory: fixed site, late; roster-linked
clock(MON, '06:25');
const inB = ok(api('att.punch', { kind: 'in', lat: FAC.lat, lng: FAC.lng, photo: PHOTO }, T.biju), 'biju in');
check('shift A starts 06:00; in at 06:25 with 10 minutes grace = 15 minutes late', inB.late === 15);
r = api('att.punch', { kind: 'in', lat: HO.lat, lng: HO.lng, photo: PHOTO }, T.sunil);
check('roster-linked: shift A is a factory shift, so the head office (also his site) does not count', !r.ok && /Factory/.test(JSON.stringify(r)));
ok(api('att.punch', { kind: 'in', lat: FAC.lat, lng: FAC.lng, photo: PHOTO }, T.sunil), 'sunil in');

// check-out
clock(MON, '17:30');
const outA = ok(api('att.punch', { kind: 'out', lat: HO.lat, lng: HO.lng, photo: PHOTO }, T.anu), 'anu out');
check('out at 17:30: 30 minutes early, worked 7 h 55 min, still a full day', outA.early === 30 && outA.worked === 475 && outA.status === 'present');
r = api('att.punch', { kind: 'out', lat: HO.lat, lng: HO.lng, photo: PHOTO }, T.anu);
check('one check-out', !r.ok && /already checked out/.test(JSON.stringify(r)));
clock(MON, '10:00');
const outB = ok(api('att.punch', { kind: 'out', lat: 10.2, lng: 76.5, photo: PHOTO }, T.biju), 'biju out');
check('a check-out away from the site is recorded, not refused; 3 h 35 min is under the factory rule\'s 4.5 h: half day', outB.status === 'half_day' && Store.find('hr.attendance', x => x.employee_id === E.biju.id)[0].notes.includes('away from the site'));

// ================= 2. HR: void the check-out, void a record, manual entry
const anuRec = () => Store.find('hr.attendance', x => x.employee_id === E.anu.id && !x.voided_at && dtYmd_(x.attendance_date) === MON)[0];
r = api('att.void', { id: anuRec().id, part: 'out', reason: '' }, hr);
check('a void needs a reason', !r.ok);
check('only HR (and the owner) void', !api('att.void', { id: anuRec().id, part: 'out', reason: 'x' }, T.gm).ok);
let day = ok(api('att.void', { id: anuRec().id, part: 'out', reason: 'Tapped check-out by mistake' }, hr), 'void out');
check('voiding the check-out keeps the check-in and lets her check out again', !day.records[0].out && day.records[0].in && day.records[0].outVoid.includes('by mistake'));
clock(MON, '18:05');
ok(api('att.punch', { kind: 'out', lat: HO.lat, lng: HO.lng, photo: PHOTO }, T.anu), 'anu out again');
check('her second check-out counts: not early', anuRec().early_exit_minutes === 0 && anuRec().worked_minutes === 510);
const bRec = Store.find('hr.attendance', x => x.employee_id === E.biju.id && !x.voided_at)[0];
day = ok(api('att.void', { id: bRec.id, part: 'all', reason: 'Wrong person checked in on his phone' }, hr), 'void all');
check('a voided record stays, marked, with the reason', day.records[0].voided && day.records[0].voidReason.includes('Wrong person'));
r = api('att.mark', { employeeId: E.biju.id, date: MON, in: '06:00', out: '14:00', status: 'present', reason: 'Phone lost; supervisor confirms' }, hr);
day = ok(r, 'mark');
check('HR enters the day by hand: marked as entered by HR, with the reason', day.records.some(x => x.source === 'manual' && !x.voided && x.worked === 480 && /supervisor confirms/.test(x.notes)));
check('a second record for the same day is refused', !api('att.mark', { employeeId: E.biju.id, date: MON, in: '06:00', status: 'present', reason: 'again' }, hr).ok);

// ================= 3. night shift
ok(api('att.rosterSave', { month: '2026-11', rows: [{ id: E.biju.id, days: Array(30).fill('').map((_, i) => i === 16 ? 'C' : '') }] }, T.sup), 'roster C');
clock(TUE, '21:55');
const inC = ok(api('att.punch', { kind: 'in', lat: FAC.lat, lng: FAC.lng, photo: PHOTO }, T.biju), 'night in');
check('shift C on the roster: in at 21:55, on time', inC.day === TUE && inC.late === 0);
clock(WED, '06:05');
const outC = ok(api('att.punch', { kind: 'out', lat: FAC.lat, lng: FAC.lng, photo: PHOTO }, T.biju), 'night out');
check('the check-out next morning closes Tuesday\'s night shift: 8 h 10 min', outC.day === TUE && outC.worked === 490 && outC.early === 0);

// ================= 4. short permissions
clock(TUE, '10:00');
r = api('att.ask', { kind: 'short_permission', from: WED, window: 'mid_day', time: '11:00', note: 'Bank visit' }, T.anu);
const sp = ok(r, 'ask sp');
check('a short permission goes to the line manager (General Manager for the office assistant)', sp.status === 'pending' && sp.stage === 'line' && Store.get('hr.attendance_request', sp.id).approver_ids === Store.find('mdm.user', u => u.employee_id === E.gm.id)[0].id);
check('the line manager is told', ok(api('notices.list', {}, T.gm), 'n').some(n => /short permission/.test(n.body)));
r = api('att.ask', { kind: 'short_permission', from: THU, window: 'early_departure', time: '16:00', note: 'Again' }, T.anu);
check('the monthly limit (1) counts a waiting request', !r.ok && /limit of 1/.test(err(r)));
check('nobody decides their own request', !api('att.decide', { id: sp.id, decision: 'approve' }, T.anu).ok);
check('someone not asked cannot decide', !api('att.decide', { id: sp.id, decision: 'approve' }, hr).ok);
ok(api('att.decide', { id: sp.id, decision: 'approve', note: 'OK' }, T.gm), 'approve sp');
check('approved; Anu is told', Store.get('hr.attendance_request', sp.id).status === 'approved' && ok(api('notices.list', {}, T.anu), 'n').some(n => /short permission .* approved/.test(n.body)));
clock(WED, '09:28'); ok(api('att.punch', { kind: 'in', lat: HO.lat, lng: HO.lng, photo: PHOTO }, T.anu), 'wed in');
clock(WED, '11:00');
me = ok(api('att.me', {}, T.anu), 'me wed');
check('the attendance page shows today\'s permission with Leaving now', me.permission && me.permission.id === sp.id && !me.permission.out);
ok(api('att.perm', { id: sp.id, step: 'out' }, T.anu), 'leaving');
clock(WED, '12:20');
const back = ok(api('att.perm', { id: sp.id, step: 'back' }, T.anu), 'back');
check('back after 80 minutes (60 allowed): the day becomes a half day, as the work rule says', back.outcome === 'half_day' && back.minutes === 80 &&
  Store.find('hr.attendance', x => x.employee_id === E.anu.id && dtYmd_(x.attendance_date) === WED)[0].status === 'half_day');
// early departure for Biju, decided by his supervisor
clock(WED, '09:00');
const ed = ok(api('att.ask', { kind: 'short_permission', from: THU, window: 'early_departure', time: '13:00', note: 'Child\'s school' }, T.biju), 'ed');
ok(api('att.decide', { id: ed.id, decision: 'approve' }, T.sup), 'sup approves');
clock(THU, '05:58'); ok(api('att.punch', { kind: 'in', lat: FAC.lat, lng: FAC.lng, photo: PHOTO }, T.biju), 'thu in');
clock(THU, '13:05');
const outE = ok(api('att.punch', { kind: 'out', lat: FAC.lat, lng: FAC.lng, photo: PHOTO }, T.biju), 'thu out');
check('leaving 55 minutes early with an approved early departure: no early minutes', outE.early === 0 && Store.get('hr.attendance_request', ed.id).status === 'completed');

// ================= 5. corrections (two stages: line manager, then HR)
clock(THU, '15:00');
r = api('att.ask', { kind: 'regularisation', from: MON, in: '06:00', out: '14:05', status: 'present', reasonId: '', note: 'Forgot' }, T.sunil);
check('a correction needs a reason', !r.ok && /reason/.test(err(r)));
const reasons = ok(api('att.me', {}, T.sunil), 'me').reasons;
const rg = ok(api('att.ask', { kind: 'regularisation', from: MON, in: '06:00', out: '14:05', status: 'present', reasonId: reasons.find(x => /Forgot/.test(x.label)).id, note: 'Forgot to check out' }, T.sunil), 'rg');
check('the correction keeps the record as it stood', rg.before && rg.before.in && !rg.before.out && rg.stage === 'line');
ok(api('att.decide', { id: rg.id, decision: 'approve' }, T.sup), 'line ok');
let rq = Store.get('hr.attendance_request', rg.id);
check('after the line manager it waits for HR', rq.status === 'pending' && rq.stage === 1 && rq.approver_ids.split(',').includes(Store.find('mdm.user', u => u.login === 'hema@demo.in')[0].id));
ok(api('att.decide', { id: rg.id, decision: 'approve', out: '14:00', note: 'Gate register says 14:00' }, hr), 'hr ok');
const sRec = Store.find('hr.attendance', x => x.employee_id === E.sunil.id && dtYmd_(x.attendance_date) === MON && !x.voided_at)[0];
check('HR applies it (with the time corrected): the day is corrected, 8 hours', Store.get('hr.attendance_request', rg.id).status === 'approved' && sRec.source === 'regularised' && sRec.worked_minutes === 480 && sRec.request_id === rg.id);
const rg2 = ok(api('att.ask', { kind: 'regularisation', from: TUE, in: '06:00', out: '14:00', status: 'present', reasonId: reasons[0].id, note: 'Phone died' }, T.sunil), 'rg2');
r = api('att.ask', { kind: 'regularisation', from: WED, in: '06:00', out: '14:00', status: 'present', reasonId: reasons[0].id, note: 'Again' }, T.sunil);
check('the monthly limit of corrections (2)', !r.ok && /limit of 2 corrections/.test(err(r)));
ok(api('att.decide', { id: rg2.id, decision: 'reject', note: 'No proof' }, T.sup), 'reject');
check('turned down at the first stage: it stops there, and a refusal needs a reason', Store.get('hr.attendance_request', rg2.id).status === 'rejected' && !api('att.decide', { id: rg2.id, decision: 'reject' }, T.sup).ok);
const onBehalf = ok(api('att.ask', { kind: 'regularisation', employeeId: E.biju.id, from: WED, in: '06:00', out: '14:00', status: 'present', reasonId: reasons[0].id, note: 'Device problem at gate' }, T.sup), 'behalf');
check('a line manager can ask for a correction for his team member; his own stage is skipped and it goes to HR', onBehalf.stage === 'hr' && !onBehalf.raisedBySelf);
check('someone else\'s manager cannot', !api('att.ask', { kind: 'regularisation', employeeId: E.anu.id, from: WED, in: '09:30', status: 'present', reasonId: reasons[0].id, note: 'x' }, T.sup).ok);

// ================= 6. work from home (line manager, HR, top)
clock(THU, '16:00');
r = api('att.ask', { kind: 'wfh', from: '2026-11-23', to: '2026-11-25', note: 'Plumber at home' }, T.biju);
check('work from home is only for those marked eligible', !r.ok && /not open to you/.test(err(r)));
const wf = ok(api('att.ask', { kind: 'wfh', from: '2026-11-23', to: '2026-11-25', note: 'Renovation at home' }, T.anu), 'wfh');
check('three working days asked; the route is line manager, HR, then the General Manager or owner', wf.days === 3 && wf.route.join() === 'line,hr,top');
r = api('att.ask', { kind: 'wfh', from: '2026-11-26', to: '2026-11-27', note: 'More' }, T.anu);
check('the monthly limit (4 days) counts what is already asked', !r.ok && /limit is 4/.test(err(r)));
ok(api('att.decide', { id: wf.id, decision: 'approve' }, T.gm), 'wfh line');
ok(api('att.decide', { id: wf.id, decision: 'approve' }, hr), 'wfh hr');
rq = Store.get('hr.attendance_request', wf.id);
const omanaId = Store.find('mdm.user', u => u.login === 'omana@demo.in')[0].id, georgeId = Store.find('mdm.user', u => u.employee_id === E.gm.id)[0].id;
check('the top stage goes to the owner, not to the GM who already decided as line manager', rq.stage === 2 && rq.approver_ids.split(',').includes(omanaId) && !rq.approver_ids.split(',').includes(georgeId));
ok(api('att.decide', { id: wf.id, decision: 'approve' }, owner), 'wfh top');
check('approved after three stages', Store.get('hr.attendance_request', wf.id).status === 'approved');
clock('2026-11-23', '09:31');
const inW = ok(api('att.punch', { kind: 'in', lat: HOME.lat, lng: HOME.lng, photo: PHOTO }, T.anu), 'wfh in');
check('on a work-from-home day she checks in from home: status work from home, photograph still taken', inW.status === 'wfh');

// ================= 7. holidays, the roster and the nightly job
ok(api('att.holidaySave', { holiday_date: FRI, name: 'Company foundation day', kind: 'company', applies_to: 'all' }, hr), 'holiday');
check('a holiday on the calendar makes the day a holiday in everyone\'s plan', dtAttPlan_(Store.get('mdm.employee', E.anu.id), FRI).kind === 'holiday');
r = api('att.rosterSave', { month: '2026-11', rows: [{ id: E.sunil.id, days: ['A', 'XYZ'] }] }, T.sup);
check('a roster code must be a shift, WO, H or OD', !r.ok && /not a shift code/.test(err(r)));
r = api('att.rosterSave', { month: '2026-11', rows: [{ id: E.anu.id, days: ['A'] }] }, T.sup);
check('a supervisor rosters only his own team', !r.ok);
const ro = ok(api('att.roster', { month: '2026-11' }, T.sup), 'roster');
check('the roster shows his team with their usual pattern', ro.rows.map(x => x.name).sort().join() === 'Biju,Sunil' && ro.rows[0].usual[14] === 'WO' && ro.rows[0].usual[15] === 'A');
// nightly on Friday 01:00: Thursday is marked for those with no record; no check-out → flagged
clock(THU, '06:10'); ok(api('att.punch', { kind: 'in', lat: FAC.lat, lng: FAC.lng, photo: PHOTO }, T.sunil), 'sunil thu');
clock(FRI, '01:00');
const cron = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
const old = G.folderObj(dtProps_().getProperty('DOCS_FOLDER_ID')).getFoldersByName('attendance').next().createFolder('2026-05');
const night = dtAttNightly_(cron);
const thu = id => Store.find('hr.attendance', x => x.employee_id === id && dtYmd_(x.attendance_date) === THU && !x.voided_at)[0];
check('the night: no check-out by shift end + 4 hours = "No check-out", and he is told', night.missedOut >= 1 && thu(E.sunil.id).missed_out === true);
check('the night marks Thursday absent for those with no record (not for someone whose attendance is not kept)', thu(E.gm.id).status === 'absent' && thu(E.gm.id).source === 'system' && !thu(E.md.id));
check('photographs older than the days kept are moved to the bin', night.photosBinned === 1 && G.folders[old.getId()].trashed === true);
clock('2026-11-21', '01:00'); dtAttNightly_(cron);
check('the next night marks Friday as the holiday', Store.find('hr.attendance', x => x.employee_id === E.gm.id && dtYmd_(x.attendance_date) === FRI)[0].status === 'holiday');

// ================= 8. team board, register, photographs
clock(THU, '10:00');
const tb = ok(api('att.team', { date: THU }, T.sup), 'team');
check('the supervisor\'s board: his two operators, who is in, who is late', tb.people.length === 2 && tb.people.every(p => ['in', 'out', 'not_in', 'due'].includes(p.state)));
check('a team member without a team sees no board', !api('att.team', {}, T.anu).ok);
const all = ok(api('att.team', { date: MON }, hr), 'hr team');
check('HR sees everyone whose attendance is kept', all.people.length === 6 && all.all === true);
const reg = ok(api('att.register', { month: '2026-11' }, hr), 'register');
const anuRow = reg.rows.find(x => x.name === 'Anu');
check('the register: one letter a day and the month\'s totals', anuRow.days[15] === 'P' && anuRow.days[17].startsWith('HD') && anuRow.days[22] === 'WFH' && anuRow.totals.half === 1);
const recId = anuRec().id;
check('Anu can see her own photograph', !!ok(api('att.photo', { id: recId, which: 'in' }, T.anu), 'photo').dataUrl);
check('HR can see it; a supervisor of another team cannot', api('att.photo', { id: recId, which: 'in' }, hr).ok && !api('att.photo', { id: recId, which: 'in' }, T.sup).ok);
const rq2 = ok(api('att.requests', {}, hr), 'reqs');
check('HR\'s requests: the correction raised for Biju waits for HR', rq2.waiting.some(x => x.id === onBehalf.id));
const help = ok(api('help.guide', {}, T.anu), 'help');
check('Help explains attendance to every employee', help.topics.some(t => t.id === 'my_attendance'));
DT_NOW_ = null;
done();
