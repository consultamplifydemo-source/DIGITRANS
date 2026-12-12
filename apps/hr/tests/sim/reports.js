// HR app (Task 7): Reports. The registers tile is shown as Reports and lists the reports a person may open, in groups: People 16.01–16.03,
// Time 16.04, the attendance register (no number) and 16.05, Checks 10.13. Each report is the screens' own figures (apiAttRegister_,
// dtLeaveBalance_, dtPosVacancies_, dtLineManagers_), checked against the screen's action and against figures worked out by hand.
// Task 8 adds Pay (16.06 Payroll register, 16.07 PF, ESI, PT and TDS by month, 16.09 Loans and advances), 16.08 Overtime under Time and
// Hiring (16.10 Recruitment funnel), each the screens' own (dtStatSlips_, dtStatMonth_ = stat.home's dues, dtPayOtRate_, dtLoanOut_,
// apiRecReport_), checked against pay.run, stat.home, loan.list and rec.report and against figures by hand (the section at the end).
// The chart (made here, not hr20's: its owner, GM and stores head would sit in the headcount): Purchase & Stores (D4) › Store Keeper,
// one position of 3 places; HR & Administration (D6) › HR Executive, one position of 1, reporting to the Store Keeper position (so the
// line manager shows). A HR Executive joined 1 Nov 2026 on 90 days' probation (ends 29 Jan 2027); B storekeeper since 1 Apr 2025;
// C storekeeper since 1 Apr 2025, resigned, last day 20 Nov 2026. Then D storekeeper joined 15 Nov 2026; E storekeeper joined 2 Dec,
// left 5 Dec 2026.
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const mk = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, u.tempPin, pin); };
const hr = mk('Hema HR', 'hema7@demo.in', ['HR_MGR'], '482517');
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const desig = b => ok(api('designations.save', b, hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id;
const dSk = desig({ title: 'Store Keeper', dept: 'D4', level: 'L4', grade: 4 }), dHe = desig({ title: 'HR Executive', dept: 'D6', level: 'L4', grade: 4 });
const site = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'site').rows.find(s => s.name === 'Head office').id;
const pSk = ok(api('positions.save', { designationId: dSk, headcount: 3, siteId: site }, dt), 'pos sk').saved.id;
const pHe = ok(api('positions.save', { designationId: dHe, headcount: 1, siteId: site, reportsTo: pSk }, dt), 'pos he').saved.id;
const E = {}, TOK = {};
const hire = (k, b, pin) => { const res = ok(api('employees.save', Object.assign({ type: 'permanent', att: { mode: 'not_tracked' }, giveAccess: !!pin }, b), hr), 'emp ' + k); E[k] = res.employee; if (pin) TOK[k] = signInAs(res.secrets.login, res.secrets.pin, pin); };
const exit = (k, date, kind) => { const e = Store.get('mdm.employee', E[k].id); ok(api('employees.exit', { id: e.id, version: e.version, date, kind, reason: 'Moving on' }, hr), 'exit ' + k); };
hire('a', { first: 'Asha', last: 'A', positionId: pHe, joined: '2026-11-01', probationDays: 90, phone: '9847300011' }, '736517');
hire('b', { first: 'Babu', last: 'B', positionId: pSk, joined: '2025-04-01', phone: '9847300012', att: { mode: 'unbound' } }, '747517');
hire('c', { first: 'Cyril', last: 'C', positionId: pSk, joined: '2025-04-01', phone: '9847300013' });
exit('c', '2026-11-20', 'resigned');
const run = (id, extra, tok) => ok(api('registers.run', Object.assign({ id }, extra || {}), tok || hr), id);
const sub = (r, k) => (r.subtotals || []).find(s => s.key === k) || { totals: {} };
const col = (r, k) => r.columns.find(c => c.k === k) || {};
const SEALED = /pan|aadhaar|bank|birth|dob|salary|ctc|gross|pay/i;

// ---- the tile and the groups
const ui = uiBundle_('en'), uih = uiBundle_('hi'), uim = uiBundle_('ml');
check('the registers tile is called Reports, in three languages', ui.icons.registers && ui.icons.registers.caption === 'Reports' && uih.icons.registers.caption === uih.text['app.reports'] && uih.text['app.reports'] !== 'Reports' && uim.icons.registers.caption === uim.text['app.reports'] && uim.text['app.reports'] !== 'Reports', [ui.icons.registers, uih.icons.registers]);
const all = ok(api('registers.list', {}, hr), 'list');
const GROUP = { employees: 'people', movement: 'people', headcount: 'people', att_summary: 'time', att_register: 'time', leave: 'time', overtime: 'time', payroll: 'pay', statutory: 'pay', loans: 'pay', funnel: 'hiring', audit: 'checks' };
check('HR sees 16.01–16.10 and the attendance register, each in its group, in the groups\' order (10.13 needs wf.audit_log.view, which the HR Manager has not)', all.registers.map(r => r.no || r.id).join() === '16.01,16.02,16.03,16.04,att_register,16.05,16.08,16.06,16.07,16.09,16.10' && all.registers.every(r => r.group === GROUP[r.id]), all.registers.map(r => r.no + ':' + r.id + ':' + r.group));
check('the filters each report offers', JSON.stringify(all.registers.map(r => r.filters)) === JSON.stringify([['to', 'dept', 'desig', 'branch', 'status'], ['from', 'to', 'dept'], ['to', 'branch'], ['month', 'dept'], ['month'], ['year', 'dept', 'ltype'], ['from', 'to', 'dept', 'status'], ['month', 'kind', 'dept'], ['from', 'to'], ['to', 'status'], ['from', 'to', 'req']]), all.registers.map(r => r.filters));
check('the lists for the filters: designations, leave types and years', all.designations.some(d => d.name === 'Store Keeper') && all.leaveTypes.some(t => t.name === 'Casual leave') && all.years.some(y => y.id === '2026'), [all.designations.length, all.leaveTypes.length, all.years]);
const homeTiles = tok => ok(api('me', {}, tok), 'me').tiles.map(t => t.a);
check('HR has the Reports tile', homeTiles(hr).indexOf('registers') >= 0);

// a storekeeper (STORE_MGR: none of the report rights) sees no Reports tile and is refused every report
const sm = mk('Kumar Stores', 'kumar7@demo.in', ['STORE_MGR'], '815517');
check('a store manager without the rights has no Reports tile', homeTiles(sm).indexOf('registers') < 0, homeTiles(sm));
const IDS = ['employees', 'movement', 'headcount', 'att_summary', 'att_register', 'leave', 'overtime', 'payroll', 'statutory', 'loans', 'funnel', 'audit'];
check('… and cannot list or run a report', !api('registers.list', {}, sm).ok && IDS.every(id => !api('registers.run', { id }, sm).ok && !api('registers.pdf', { id }, sm).ok));

// ---- 16.01 Employee list (as on today: A and B on the books, C left)
let r = run('employees', { status: 'current' });
check('16.01: the columns', r.columns.map(c => c.label).join('|') === 'Code|Name|Department|Designation|Position|Branch|Work site|Joined|Line manager today|Probation ends|Status|People', r.columns.map(c => c.label));
check('16.01: no sealed or pay column (PAN, Aadhaar, bank, date of birth, salary)', !r.columns.some(c => SEALED.test(c.k + ' ' + c.label)) && !r.rows.some(x => Object.keys(x).some(k => SEALED.test(k))), r.columns.map(c => c.k));
check('16.01: active: 2 rows (Asha, Babu)', r.rows.length === 2 && r.rows.map(x => x.name).sort().join() === 'Asha A,Babu B', r.rows.map(x => x.name));
const asha = r.rows.find(x => x.name === 'Asha A') || {};
check('16.01: Asha: HR & Administration, HR Executive, joined 1 Nov 2026, probation ends 29 Jan 2027 (90 days), line manager Babu, work site Head office', asha.dept === 'HR & Administration' && asha.designation === 'HR Executive' && dtYmd_(asha.joined) === '2026-11-01' && dtYmd_(asha.probation) === '2027-01-29' && asha.manager === 'Babu B' && asha.site === 'Head office', asha);
check('16.01: the line manager is the screen\'s own (employees.get)', asha.manager === ok(api('employees.get', { id: E.a.id }, hr), 'get').employee.lineManagers.map(m => m.name).join(', '));
r = run('employees');
check('16.01: all: 3 rows; C shows as exited', r.rows.length === 3 && (r.rows.find(x => x.name === 'Cyril C') || {}).status === 'exited', r.rows.map(x => x.name + ':' + x.status));
check('16.01: counted by status: active 2, exited 1, total 3', sub(r, 'active').totals.n === 2 && sub(r, 'exited').totals.n === 1 && col(r, 'n').total === 3, r.subtotals);
check('16.01: equals the Employees screen (employees.list, current)', run('employees', { status: 'current' }).rows.map(x => x.code).sort().join() === ok(api('employees.list', {}, hr), 'el').rows.map(x => x.code).sort().join());
check('16.01: department HR & Administration: 1 (Asha)', run('employees', { dept: 'D6' }).rows.map(x => x.name).join() === 'Asha A');
check('16.01: designation Store Keeper: Babu and Cyril', run('employees', { desig: dSk }).rows.map(x => x.name).sort().join() === 'Babu B,Cyril C');
check('16.01: as on 15 Oct 2026: Babu and Cyril, both active (Asha not yet joined)', run('employees', { to: '2026-10-15' }).rows.map(x => x.name + ':' + x.status).sort().join() === 'Babu B:active,Cyril C:active');
check('16.01: the status filter offers current and exited', JSON.stringify(all.registers[0].choices) === '{"status":["current","exited"]}');

// ---- 16.02 Joiners and leavers: November 2026
hire('d', { first: 'Devi', last: 'D', positionId: pSk, joined: '2026-11-15', phone: '9847300014' });
hire('e', { first: 'Esha', last: 'E', positionId: pSk, joined: '2026-12-02', phone: '9847300015' });
exit('e', '2026-12-05', 'resigned');
r = run('movement', { from: '2026-11-01', to: '2026-11-30' });
check('16.02: the columns', r.columns.map(c => c.label).join('|') === 'Joined or left|Date|Code|Name|Department|Designation|How they left|Joined|Left', r.columns.map(c => c.label));
check('16.02: joiners Asha (1 Nov) and Devi (15 Nov), leaver Cyril (20 Nov, resigned), in date order; Esha (Dec) outside', r.rows.map(x => x.name + ':' + x.move + ':' + x.date + ':' + x.how).join() === 'Asha A:app.joiners:2026-11-01:,Devi D:app.joiners:2026-11-15:,Cyril C:app.leavers:2026-11-20:resigned', r.rows);
check('16.02: totals by hand: joined 2, left 1, net +1', col(r, 'joined').total === 2 && col(r, 'left').total === 1 && r.net === 1 && /Net \+1/.test(r.note) && sub(r, 'app.joiners').count === 2 && sub(r, 'app.leavers').count === 1, [r.columns.map(c => c.k + '=' + c.total), r.net]);
check('16.02: how they left is a choice shown in words', col(r, 'how').kind === 'status' && col(r, 'move').kind === 'status' && uiBundle_('en').text['app.joiners'] === 'Joiners');
check('16.02: department D4: Devi and Cyril', run('movement', { from: '2026-11-01', to: '2026-11-30', dept: 'D4' }).rows.map(x => x.name).join() === 'Devi D,Cyril C');
check('16.02: December: Esha joined and left', run('movement', { from: '2026-12-01', to: '2026-12-31' }).rows.map(x => x.name + ':' + x.move).join() === 'Esha E:app.joiners,Esha E:app.leavers');

// ---- 16.03 Headcount as on 30 Nov 2026
r = run('headcount', { to: '2026-11-30' });
const sk = r.rows.find(x => x.designation === 'Store Keeper') || {}, he = r.rows.find(x => x.designation === 'HR Executive') || {};
check('16.03: the columns', r.columns.map(c => c.label).join('|') === 'Department|Designation|People|Positions|Vacant today', r.columns.map(c => c.label));
check('16.03: Store Keeper 2 people (Babu, Devi; Cyril left 20 Nov, Esha not yet joined) of 3 places, 1 vacant', sk.people === 2 && sk.positions === 3 && sk.vacant === 1, sk);
check('16.03: HR Executive 1 of 1, none vacant', he.people === 1 && he.positions === 1 && he.vacant === 0, he);
check('16.03: totals by hand: people 3, positions 4, vacant 1', col(r, 'people').total === 3 && col(r, 'positions').total === 4 && col(r, 'vacant').total === 1, r.columns.map(c => c.k + '=' + c.total));
check('16.03: subtotals per department', sub(r, 'Purchase & Stores').totals.people === 2 && sub(r, 'HR & Administration').totals.positions === 1, r.subtotals);
check('16.03: the vacancy is the screens\' own (dtPosVacancies_)', sk.vacant === dtPosVacancies_(Store.get('mdm.position', pSk)) && he.vacant === dtPosVacancies_(Store.get('mdm.position', pHe)));

// ---- 16.04 Attendance summary, November 2026: Babu's rows written by hand: 21 present (2 late, 1 with an hour's overtime), 1 half day,
// 2 leave, 1 absent, 4 weekly off, 1 holiday = 30 days; 8 hours a present day, 4 the half day: 172 hours worked, 1 hour overtime
const days = { 1: 'weekly_off', 8: 'weekly_off', 15: 'weekly_off', 22: 'weekly_off', 29: 'holiday', 2: 'half_day', 3: 'leave', 4: 'leave', 5: 'absent' };
Tx.run('test_attendance', Auth.user(hr), tx => {
  for (let i = 1; i <= 30; i++) {
    const st = days[i] || 'present', row = { employee_id: E.b.id, attendance_date: dtYmdDate_('2026-11-' + (i < 10 ? '0' : '') + i), source: 'manual', status: st, missed_out: false };
    if (st === 'present') { row.worked_minutes = 480; if (i === 6 || i === 7) row.late_minutes = 10; if (i === 6) row.overtime_minutes = 60; }
    if (st === 'half_day') row.worked_minutes = 240; if (st === 'leave') row.leave_days = 1;
    tx.insert('hr.attendance', row);
  }
});
r = run('att_summary', { month: '2026-11' });
const bb = r.rows.find(x => x.code === E.b.code) || {};
check('16.04: the columns', r.columns.map(c => c.label).join('|') === 'Code|Name|Department|Present|Half days|Late|Leave|Absent|Weekly off|Holiday|Hours worked|Overtime hours', r.columns.map(c => c.label));
check('16.04: Babu by hand: present 21.5, half 1, late 2, leave 2, absent 1, weekly off 4, holiday 1, 172 hours, 1 hour overtime', bb.present === 21.5 && bb.half === 1 && bb.late === 2 && bb.leave === 2 && bb.absent === 1 && bb.wo === 4 && bb.hol === 1 && bb.worked === 172 && bb.ot === 1, bb);
const reg = ok(api('att.register', { month: '2026-11' }, hr), 'att.register'), regB = reg.rows.find(x => x.id === E.b.id) || { totals: {} };
check('16.04: Babu\'s row equals Team attendance\'s register totals', ['present', 'half', 'late', 'leave', 'absent', 'worked', 'ot'].every(k => regB.totals[k] === bb[k]) && regB.totals.off === bb.wo + bb.hol, [regB.totals, bb]);
check('16.04: only people whose attendance is kept (Babu), the department in words', r.rows.length === 1 && bb.dept === 'Purchase & Stores', r.rows);
check('16.04: totals: present 21.5, hours 172', col(r, 'present').total === 21.5 && col(r, 'worked').total === 172);
check('16.04: the note says people who have left since are not listed, as on Team attendance', /left since are not listed, as on Team attendance/.test(r.note), r.note);
check('16.04: department D6 has nobody', run('att_summary', { month: '2026-11', dept: 'D6' }).rows.length === 0);

// ---- the attendance register: Team attendance's own, in its scope
r = run('att_register', { month: '2026-11' });
const rb = r.rows.find(x => x.id === E.b.id) || {};
check('register: 30 day columns and the letters as Team attendance shows them', r.columns.filter(c => /^d\d+$/.test(c.k)).length === 30 && regB.days.every((c, i) => rb['d' + (i + 1)] === c) && rb.d1 === 'WO' && rb.d29 === 'H' && rb.d6 === 'P*' && rb.d2 === 'HD', [rb.d1, rb.d2, rb.d6, rb.d29]);
check('register: the totals are the register\'s', rb.present === 21.5 && rb.off === 5 && rb.worked === 172, rb);
check('register: HR (the whole company) sees it', all.registers.some(r => r.id === 'att_register'));
// Babu is Asha's line manager (her position reports to his) with no report right of his own: Team attendance's scope gives him the
// register alone, of his own people (Asha's attendance is not kept, so no row); Asha has nobody under her and no Reports tile
const bl = ok(api('registers.list', {}, TOK.b), 'babu list').registers.map(x => x.id);
check('register: Babu (a line manager) lists the attendance register only', bl.join() === 'att_register', bl);
check('register: … and runs it over his own people, not himself', !run('att_register', { month: '2026-11' }, TOK.b).rows.some(x => x.id === E.b.id) && !api('registers.run', { id: 'att_summary' }, TOK.b).ok && !api('registers.run', { id: 'employees' }, TOK.b).ok);
check('register: Asha, with nobody under her, has no Reports tile and is refused', homeTiles(TOK.a).indexOf('registers') < 0 && !api('registers.run', { id: 'att_register' }, TOK.a).ok, homeTiles(TOK.a));

// ---- 16.05 Leave taken and balances, leave year 2026 (January to December): Babu's Casual leave 12 credited on 1 April, 3 days taken,
// 1 day waiting; Earned leave 5 carried in, 2 taken
const ty = c => Store.find('mdm.leave_type', t => t.code === c)[0];
Tx.run('test_leave', Auth.user(hr), tx => {
  const L = (t, kind, days, d) => tx.insert('hr.leave_ledger', { employee_id: E.b.id, leave_type_id: ty(t).id, leave_year: 2026, entry_date: dtYmdDate_(d), kind, days });
  L('CL', 'credit', 12, '2026-04-01'); L('CL', 'taken', -3, '2026-06-10'); L('EL', 'carry_forward', 5, '2026-01-01'); L('EL', 'taken', -2, '2026-07-01');
  tx.insert('hr.leave_request', { employee_id: E.b.id, leave_type_id: ty('CL').id, leave_year: 2026, from_date: dtYmdDate_('2026-12-28'), to_date: dtYmdDate_('2026-12-28'), days_asked: 1, days_charged: 1, raised_by: Auth.user(hr).id, route: 'line_hr', stage: 1, status: 'pending' });
});
r = run('leave', { year: '2026' });
const cl = r.rows.find(x => x.id === E.b.id && x.type === 'Casual leave') || {}, el = r.rows.find(x => x.id === E.b.id && x.type === 'Earned leave') || {};
check('16.05: the columns', r.columns.map(c => c.label).join('|') === 'Code|Name|Department|Kind of leave|Carried in|Credited|Taken|Lapsed or encashed|Held by waiting requests|Balance', r.columns.map(c => c.label));
check('16.05: Casual leave by hand: credited 12, taken 3, held 1, balance 8', cl.credited === 12 && cl.taken === 3 && cl.held === 1 && cl.balance === 8 && cl.carried === 0 && cl.gone === 0, cl);
check('16.05: Earned leave by hand: carried 5, taken 2, balance 3', el.carried === 5 && el.taken === 2 && el.balance === 3 && el.held === 0, el);
const scr = ok(api('leave.employee', { employeeId: E.b.id, year: 2026 }, hr), 'leave.employee').balances, sc = c => scr.find(b => b.code === c) || {};
check('16.05: equals the Leave screen\'s balances (leave.employee: available, taken, waiting)', sc('CL').available === cl.balance && sc('CL').taken === cl.taken && sc('CL').waiting === cl.held && sc('EL').available === el.balance && sc('EL').taken === el.taken, [sc('CL'), sc('EL')]);
check('16.05: each row adds up: carried + credited − taken − lapsed − held = balance', r.rows.every(x => Math.round((x.carried + x.credited - x.taken - x.gone - x.held) * 100) === Math.round(x.balance * 100)), r.rows.filter(x => Math.round((x.carried + x.credited - x.taken - x.gone - x.held) * 100) !== Math.round(x.balance * 100)));
check('16.05: the kind of leave filter keeps Casual leave only', run('leave', { year: '2026', ltype: ty('CL').id }).rows.every(x => x.type === 'Casual leave'));
check('16.05: department D6 lists no Babu', !run('leave', { year: '2026', dept: 'D6' }).rows.some(x => x.id === E.b.id));

// ---- the PDF and the audit trail
const pdf = ok(api('registers.pdf', { id: 'headcount', to: '2026-11-30' }, hr), 'pdf');
check('a report as a PDF', /^16\.03 Headcount by department and designation\.pdf$/.test(pdf.name) && /^data:application\/pdf;base64,/.test(pdf.dataUrl), pdf.name);
check('10.13 runs for the DigiTrans account', run('audit', {}, dt).rows.length > 0 && ok(api('registers.list', {}, dt), 'dt list').registers.some(x => x.id === 'audit'));

// ---- rights: each report only for holders of its own right. A recruiter (mdm.employee.view only) sees the people reports; an internal
// auditor (wf.audit_log.view only) sees the audit trail; neither runs the others
ok(api('jobroles.apply', { changes: [{ code: 'RECRUITER', on: true }, { code: 'INT_AUDITOR', on: true }], reason: 'Reports test' }, dt), 'job role');
const rec = mk('Rekha Recruiter', 'rekha7@demo.in', ['RECRUITER'], '603517'), aud = mk('Ivan Auditor', 'ivan7@demo.in', ['INT_AUDITOR'], '604517');
const listed = tok => ok(api('registers.list', {}, tok), 'list').registers.map(x => x.no || x.id).join();
check('a recruiter lists 16.01–16.03 and 16.10 (hr.candidate.view) only', listed(rec) === '16.01,16.02,16.03,16.10', listed(rec));
check('an internal auditor lists 10.13 only', listed(aud) === '10.13', listed(aud));
[[rec, 'recruiter', ['att_summary', 'att_register', 'leave', 'overtime', 'payroll', 'statutory', 'loans', 'audit']], [aud, 'auditor', IDS.filter(id => id !== 'audit')]].forEach(x => x[2].forEach(id => check('refused for the ' + x[1] + ': ' + id, !api('registers.run', { id }, x[0]).ok && !api('registers.pdf', { id }, x[0]).ok)));
check('the recruiter runs 16.01', run('employees', {}, rec).rows.length === 5);

// ==================================================================== Task 8: pay and hiring
// P1 Priya basic ₹20,000 and P2 Paul basic ₹25,000, both joined 1 Aug 2026, under 58, no unpaid days (attendance not kept); the general
// work rule pays on 26 days and 8 hours, overtime twice (so the payslips pay 26 days). Paul's advance of ₹12,000 is paid out on 5 Sep
// 2026, six instalments of ₹2,000 from September; the September, October and November payrolls are posted, November's after a first
// November run is cancelled.
const acc = mk('Arun Accounts', 'arun8@demo.in', ['ACC_MGR'], '916517'), hx = mk('Hari HR Exec', 'hari8@demo.in', ['HR_EXEC'], '917517');
const setS = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, dt), 'set ' + key); };
setS('pay.loan_route', 'hr');
const gen = ok(api('att.setup', {}, hr), 'att').rules.find(x => x.code === 'GEN');
ok(api('att.ruleSave', Object.assign({}, gen, { pay_days_basis: 'fixed_26', daily_hours: 8, ot_rate_multiplier: 2, ot_countersign_above_hours: 3.5 }), hr), 'rule');
const dPk = desig({ title: 'Packer', dept: 'D4', level: 'L4', grade: 4 }), pPk = ok(api('positions.save', { designationId: dPk, headcount: 2, siteId: site, reportsTo: pSk }, dt), 'pos pk').saved.id;
hire('p1', { first: 'Priya', last: 'P', positionId: pPk, joined: '2026-08-01', phone: '9847300021' }, '718517');
hire('p2', { first: 'Paul', last: 'Q', positionId: pPk, joined: '2026-08-01', phone: '9847300022' }, '719517');
const salary = (k, from, basic, reason) => { const s = ok(api('pay.salarySave', { employeeId: E[k].id, from, components: { BASIC: basic }, reason, regime: 'new' }, hr), 'salary ' + k).salaries[0]; ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, dt), 'approve ' + k); };
salary('p1', '2026-08-01', 20000, 'joining'); salary('p2', '2026-08-01', 25000, 'joining');
ok(api('loan.ask', { kind: 'salary_advance', purpose: 'House repair', amount: 12000, instalments: 6 }, TOK.p2), 'ask');
let la = Store.find('hr.employee_account', a => a.employee_id === E.p2.id)[0];
ok(api('loan.decide', { id: la.id, version: la.version, decision: 'approve' }, hr), 'sanction');
const bank = ok(api('pay.banks', {}, acc), 'banks')[0];
la = Store.get('hr.employee_account', la.id);
ok(api('loan.pay', { id: la.id, version: la.version, bankId: bank.id, date: '2026-09-05', ref: 'NEFT-0905', firstPeriod: '2026-09' }, acc), 'pay out');
const ver = id => Store.get('hr.payroll_run', id).version;
const payroll = (period, cancelFirst) => {
  let x = ok(api('pay.calc', { period }, hr), 'calc ' + period);
  if (cancelFirst) { ok(api('pay.cancel', { id: x.run.id, version: ver(x.run.id), reason: 'Wrong attendance' }, hr), 'cancel'); x = ok(api('pay.calc', { period }, hr), 'calc again ' + period); }
  ok(api('pay.approve', { id: x.run.id, version: ver(x.run.id) }, acc), 'approve ' + period);
  ok(api('pay.authorise', { id: x.run.id, version: ver(x.run.id) }, hr), 'authorise ' + period);
  ok(api('pay.post', { id: x.run.id, version: ver(x.run.id) }, acc), 'post ' + period);
  return x.run.id;
};
payroll('2026-09'); payroll('2026-10');
const novCancelled = ok(api('pay.calc', { period: '2026-11' }, hr), 'calc nov').run.id;
ok(api('pay.cancel', { id: novCancelled, version: ver(novCancelled), reason: 'Wrong attendance' }, hr), 'cancel nov');
const novRun = payroll('2026-11');
check('8: the first November run is cancelled, the second posted', Store.get('hr.payroll_run', novCancelled).status === 'cancelled' && Store.get('hr.payroll_run', novRun).status === 'posted' && novCancelled !== novRun);
ok(api('pay.payDues', { id: novRun, version: ver(novRun), kind: 'pf', bankId: bank.id, date: '2026-12-10', ref: 'ECR-NOV' }, acc), 'pf dues');

// ---- 16.06 Payroll register, November 2026
r = run('payroll', { month: '2026-11' });
const P1 = r.rows.find(x => x.name === 'Priya P') || {}, P2 = r.rows.find(x => x.name === 'Paul Q') || {};
check('16.06: the columns', r.columns.map(c => c.label).join('|') === 'Code|Name|Department|Kind of run|Days paid|Gross|PF|ESI|Professional tax|TDS|Other deductions|Expense claims repaid|Net pay', r.columns.map(c => c.label));
check('16.06: one row per payslip of the posted run: Priya and Paul (Babu and the others have no salary); none of the cancelled run', r.rows.length === 2 && r.rows.every(x => x.runId === novRun), r.rows.map(x => x.name + ':' + x.runId));
check('16.06: Priya by hand: gross 20,000, PF 12 % 2,400, ESI 0.75 % 150, 26 days paid, nothing else deducted', P1.gross === 20000 && P1.pf === 2400 && P1.esi === 150 && P1.days === 26 && P1.other === 0, P1);
check('16.06: Paul by hand: gross 25,000, PF 3,000 (within the ₹25,000 ceiling), no ESI (above ₹21,000), the advance instalment 2,000 as other deductions', P2.gross === 25000 && P2.pf === 3000 && P2.esi === 0 && P2.other === 2000, P2);
check('16.06: Priya\'s net = gross − PF − ESI − PT − TDS', P1.net === 20000 - 2400 - 150 - P1.pt - P1.tds, P1);
check('16.06: each net = gross − PF − ESI − PT − TDS − other deductions + claims', r.rows.every(x => Math.round(x.net * 100) === Math.round((x.gross - x.pf - x.esi - x.pt - x.tds - x.other + x.claims) * 100)), r.rows);
check('16.06: totals by hand: gross 45,000, PF 5,400, ESI 150; net adds up', col(r, 'gross').total === 45000 && col(r, 'pf').total === 5400 && col(r, 'esi').total === 150 &&
  Math.round(col(r, 'net').total) === Math.round(45000 - 5400 - 150 - col(r, 'pt').total - col(r, 'tds').total - col(r, 'other').total + col(r, 'claims').total), r.columns.map(c => c.k + '=' + c.total));
const prun = ok(api('pay.run', { id: novRun }, hr), 'pay.run');
check('16.06: equals the payroll screen (pay.run): gross, PF, ESI, PT, TDS, net per person', prun.slips.length === 2 && prun.slips.every(s => { const x = r.rows.find(y => y.code === s.code) || {}; return x.gross === s.gross && x.pf === s.pf && x.esi === s.esi && x.pt === s.pt && x.tds === s.tds && x.net === s.net; }), [prun.slips, r.rows]);
check('16.06: the kind of run filter: no bonus run in November; regular is the same two', run('payroll', { month: '2026-11', kind: 'bonus' }).rows.length === 0 && run('payroll', { month: '2026-11', kind: 'regular' }).rows.length === 2);
check('16.06: department D6 has nobody paid', run('payroll', { month: '2026-11', dept: 'D6' }).rows.length === 0 && run('payroll', { month: '2026-11', dept: 'D4' }).rows.length === 2);
check('16.06: the kind of run is a choice in words', col(r, 'kind').kind === 'status' && JSON.stringify(all.registers.find(x => x.id === 'payroll').choices) === '{"kind":["regular","supplementary","full_and_final","bonus"]}');

// ---- 16.07 PF, ESI, PT and TDS by month
const r7 = run('statutory', { from: '2026-09-01', to: '2026-11-30' }), nov = r7.rows.find(x => x.month === '2026-11') || {};
check('16.07: a row for each month with a posted payroll: September, October, November', r7.rows.map(x => x.month).join() === '2026-09,2026-10,2026-11', r7.rows.map(x => x.month));
check('16.07: November equals 16.06\'s totals: PF employees 5,400, ESI employees 150, PT and TDS', nov.pfEe === 5400 && nov.esiEe === 150 && nov.pt === col(r, 'pt').total && nov.tds === col(r, 'tds').total, nov);
check('16.07: ESI employer by hand: 3.25 % of Priya\'s 20,000 = 650; Paul none', nov.esiEr === 650 && nov.esi === 800, nov);
check('16.07: PF in all = employees + EPF + EPS + EDLI + admin', nov.pf === nov.pfEe + nov.pfEr + nov.eps + nov.edli + nov.admin, nov);
const home = ok(api('stat.home', { period: '2026-11' }, hr), 'stat.home'), due = k => (home.dues.find(x => x.kind === k) || {}).amount;
check('16.07: November equals stat.home\'s dues for November (PF, ESI, PT, TDS)', nov.pf === due('pf') && nov.esi === due('esi') && nov.pt === due('pt') && nov.tds === due('tds'), [nov, home.dues]);
check('16.07: PF paid on 10 Dec 2026; ESI not yet paid (blank)', nov.pfPaid === '2026-12-10' && nov.esiPaid === '', [nov.pfPaid, nov.esiPaid]);
check('16.07: the cancelled run counts nowhere (November\'s slips are the posted run\'s)', dtStatSlips_('2026-11').every(s => s.run.id === novRun));
check('16.07: without a From it starts with the financial year (April 2026)', dtYmd_(run('statutory', { to: '2026-11-30' }).from) === '2026-04-01');
// fix round 1: a second November run that owes no PF (the statutory bonus, Priya only: Paul's wages are above ₹21,000) never holds back
// PF's paid-on day, and stat.home's November dues stay the same
const homeBefore = JSON.stringify(home.dues.map(x => [x.kind, x.amount, x.paid.length]));
setS('pay.bonus_applies', 'yes');
const was0 = typeof DT_NOW_ === 'function' ? DT_NOW_ : null; DT_NOW_ = () => new Date('2026-11-28T10:00:00+05:30');
const bon = ok(api('stat.bonusCalc', { year: 2026, pct: 8.33 }, hr), 'bonus').run || Store.find('hr.payroll_run', x => x.run_kind === 'bonus')[0];
const bonId = bon.id;
ok(api('pay.approve', { id: bonId, version: ver(bonId) }, acc), 'approve bonus'); ok(api('pay.authorise', { id: bonId, version: ver(bonId) }, hr), 'authorise bonus'); ok(api('pay.post', { id: bonId, version: ver(bonId) }, acc), 'post bonus');
DT_NOW_ = was0;
check('16.07: a posted bonus run in November (no PF owed), listed by 16.06 under bonus', Store.get('hr.payroll_run', bonId).period === '2026-11' && Store.get('hr.payroll_run', bonId).status === 'posted' && run('payroll', { month: '2026-11', kind: 'bonus' }).rows.map(x => x.name).join() === 'Priya P');
const novB = run('statutory', { from: '2026-09-01', to: '2026-11-30' }).rows.find(x => x.month === '2026-11') || {};
check('16.07: PF still shows paid on 10 Dec 2026 with the bonus run in the month; the PF figures unchanged', novB.pfPaid === '2026-12-10' && novB.pf === nov.pf && novB.pfEe === 5400, novB);
const homeAfter = ok(api('stat.home', { period: '2026-11' }, hr), 'stat.home 2');
check('16.07: stat.home\'s November dues unchanged by the bonus run (PF, ESI, PT, TDS and what was paid)', JSON.stringify(homeAfter.dues.map(x => [x.kind, x.amount, x.paid.length])) === homeBefore, [homeBefore, homeAfter.dues]);
check('16.07: November still equals stat.home after the bonus run', novB.pf === due('pf') && novB.esi === due('esi'));

// ---- 16.09 Loans and advances. Priya asks for a loan of ₹5,000, not yet decided
ok(api('loan.ask', { kind: 'loan', purpose: 'Bike', amount: 5000, instalments: 5 }, TOK.p1), 'ask loan');
r = run('loans');
const adv = r.rows.find(x => x.purpose === 'House repair') || {}, bike = r.rows.find(x => x.purpose === 'Bike') || {};
check('16.09: the columns', r.columns.map(c => c.label).join('|') === 'Code|Name|Kind|Purpose|Asked or sanctioned|Paid out|Recovered|Waived|Balance|Next instalment|Next amount|Status', r.columns.map(c => c.label));
check('16.09: the advance by hand: paid out 12,000, recovered 6,000 (September, October, November), balance 6,000, next 2,000 in December', adv.paidOut === 12000 && adv.recovered === 6000 && adv.balance === 6000 && adv.next === 2000 && adv.nextMonth === 'December 2026' && adv.status === 'running', adv);
check('16.09: the loan asked for is listed, waiting, balance 0', bike.status === 'pending' && bike.balance === 0 && bike.paidOut === 0 && bike.amount === 5000, bike);
check('16.09: totals by hand: paid out 12,000, recovered 6,000, balance 6,000', col(r, 'paidOut').total === 12000 && col(r, 'recovered').total === 6000 && col(r, 'balance').total === 6000, r.columns.map(c => c.k + '=' + c.total));
const ll = ok(api('loan.list', { all: true }, hr), 'loan.list').all, lAdv = ll.find(x => x.purpose === 'House repair') || {};
check('16.09: equals the loan screen (loan.list): recovered and outstanding', lAdv.recovered === adv.recovered && lAdv.outstanding === adv.balance && (ll.find(x => x.purpose === 'Bike') || {}).outstanding === bike.balance, [lAdv.recovered, lAdv.outstanding]);
const a31 = run('loans', { to: '2026-10-31' }).rows.find(x => x.purpose === 'House repair') || {};
check('16.09: as on 31 Oct 2026: recovered 4,000, balance 8,000, next November', a31.recovered === 4000 && a31.balance === 8000 && a31.nextMonth === 'November 2026', a31);
check('16.09: the status filter: waiting ones only', run('loans', { status: 'pending' }).rows.map(x => x.purpose).join() === 'Bike');

// ---- 16.08 Overtime: Priya's salary is ₹20,800 from 1 Dec 2026; the rate is 20,800 ÷ (26 × 8) × 2 = ₹200 an hour. Approved 4 h and 2.5 h
// (HR records them and may countersign); then the rule's countersignature limit goes to 2.5 h, so the 3 h an HR executive records waits
salary('p1', '2026-12-01', 20800, 'annual');
const was = typeof DT_NOW_ === 'function' ? DT_NOW_ : null; DT_NOW_ = () => new Date('2026-12-10T10:00:00+05:30');
ok(api('ot.save', { employeeId: E.p1.id, date: '2026-12-01', hours: 4, note: 'Stock count' }, hr), 'ot 4');
ok(api('ot.save', { employeeId: E.p1.id, date: '2026-12-02', hours: 2.5, note: 'Stock count' }, hr), 'ot 2.5');
const gen2 = ok(api('att.setup', {}, hr), 'att').rules.find(x => x.code === 'GEN');
ok(api('att.ruleSave', Object.assign({}, gen2, { ot_countersign_above_hours: 2.5 }), hr), 'rule limit');
ok(api('ot.save', { employeeId: E.p1.id, date: '2026-12-03', hours: 3, note: 'Audit' }, hx), 'ot 3 waits');
DT_NOW_ = was;
r = run('overtime', { from: '2026-12-01', to: '2026-12-31' });
const appr = sub(r, 'approved'), wait = r.rows.find(x => x.date === '2026-12-03') || {};
check('16.08: the columns', r.columns.map(c => c.label).join('|') === 'Date|Code|Name|Department|Hours|Rate an hour|Amount|Status|Paid in', r.columns.map(c => c.label));
check('16.08: the rate by hand: ₹200 an hour on every row', r.rows.length === 3 && r.rows.every(x => x.rate === 200), r.rows.map(x => x.rate));
check('16.08: approved by hand: 6.5 hours, ₹1,300', appr.count === 2 && appr.totals.hours === 6.5 && appr.totals.amount === 1300, appr);
check('16.08: the 3 hours waiting are listed as pending and outside the approved totals; no grand total adds them together', wait.status === 'pending' && wait.hours === 3 && sub(r, 'pending').totals.hours === 3 && r.columns.every(c => c.total == null), [wait, r.columns.map(c => c.total)]);
check('16.08: the rate is payroll\'s own (dtPayOtRate_)', (o => o.rate * o.mult)(dtPayOtRate_(Store.find('mdm.work_rule', x => x.code === 'GEN')[0], 26, 20800)) === 200);
const otl = ok(api('ot.list', { month: '2026-12' }, hr), 'ot.list').records;
check('16.08: equals the overtime screen (ot.list): the same records, hours and status', otl.length === 3 && otl.every(o => { const x = r.rows.find(y => y.id === o.id) || {}; return x.hours === o.hours && x.status === o.status; }), otl);
check('16.08: the status filter keeps the waiting one', run('overtime', { from: '2026-12-01', to: '2026-12-31', status: 'pending' }).rows.map(x => x.date).join() === '2026-12-03');
check('16.08: November has no overtime', run('overtime', { from: '2026-11-01', to: '2026-11-30' }).rows.length === 0);
// fix round 1: the rate and the amount give the salary away (rate × 104 = the monthly base): only for those who see payroll or salaries.
// The HR executive holds overtime's right (as on the overtime screen: hours and status) but neither
const rx = run('overtime', { from: '2026-12-01', to: '2026-12-31' }, hx);
check('16.08 for the HR executive: no rate or amount column', rx.columns.map(c => c.label).join('|') === 'Date|Code|Name|Department|Hours|Status|Paid in', rx.columns.map(c => c.label));
check('16.08 for the HR executive: no rate or amount in any row or total, hours still added up per status', rx.rows.length === 3 && rx.rows.every(x => !('rate' in x) && !('amount' in x)) && (rx.subtotals || []).every(g => !('amount' in g.totals) && !('rate' in g.totals)) && sub(rx, 'approved').totals.hours === 6.5, [rx.rows, rx.subtotals]);
const pdfx = Buffer.from(ok(api('registers.pdf', { id: 'overtime', from: '2026-12-01', to: '2026-12-31' }, hx), 'pdf ot').dataUrl.split(',')[1], 'base64').toString('utf8');
check('16.08 for the HR executive: the PDF has no rate or amount (no money at all)', !/Rate an hour|Amount|1,300|₹/.test(pdfx) && /Paid in/.test(pdfx), pdfx.slice(0, 300));
// a paid record: December's payroll pays Priya's 6.5 approved hours (the 3 hours still waiting stay unpaid)
const was2 = typeof DT_NOW_ === 'function' ? DT_NOW_ : null; DT_NOW_ = () => new Date('2026-12-31T18:00:00+05:30');
const decRun = payroll('2026-12');
DT_NOW_ = was2;
const decSlip = dtPaySealed_(Store.find('hr.payslip', s => s.payroll_run_id === decRun && s.employee_id === E.p1.id)[0].data, {});
r = run('overtime', { from: '2026-12-01', to: '2026-12-31' });
const paid4 = r.rows.find(x => x.date === '2026-12-01') || {}, paid25 = r.rows.find(x => x.date === '2026-12-02') || {};
check('16.08: December\'s payslip paid 6.5 hours at ₹100 twice over: ₹1,300', decSlip.ot.hours === 6.5 && decSlip.ot.amount === 1300, decSlip.ot);
check('16.08: the paid records take their share by hours of what the payslip paid: ₹800 and ₹500, rate ₹200, paid in December 2026', paid4.amount === 800 && paid25.amount === 500 && paid4.rate === 200 && paid4.run === 'December 2026 · regular' && paid25.run === 'December 2026 · regular', [paid4, paid25]);
check('16.08: approved totals still ₹1,300 = the payslip\'s overtime; the waiting 3 hours unpaid', sub(r, 'approved').totals.amount === decSlip.ot.amount && (r.rows.find(x => x.date === '2026-12-03') || {}).run === '', r.subtotals);

// ---- 16.10 Recruitment funnel: requisition R1 with 5 candidates: 5 applied, 4 reached screening, 3 the first interview, 2 an offer,
// 1 joined; one turned down at screening (experience), one after the interview (assessment), one declined the offer. R2 has 1 candidate.
const me8 = Auth.user(hr), rq = {};
Tx.run('test_recruit', me8, tx => {
  rq.r1 = tx.insert('hr.requisition', { requisition_no: 'REQ/T/1', position_id: pPk, reason: 'new', justification: 'Packing', headcount: 1, employment_type: 'permanent', raised_by: me8.id, status: 'approved' }).id;
  rq.r2 = tx.insert('hr.requisition', { requisition_no: 'REQ/T/2', position_id: pSk, reason: 'new', justification: 'Stores', headcount: 1, employment_type: 'permanent', raised_by: me8.id, status: 'approved' }).id;
  const cand = (no, req, stages, status, extra) => {
    const c = tx.insert('hr.candidate', Object.assign({ candidate_no: no, requisition_id: req, full_name: 'Candidate ' + no, phone: '+9198473000' + no.slice(-2), source: 'job_portal', stage: stages[stages.length - 1], status }, extra || {}));
    let from = ''; stages.forEach((s, i) => { tx.insert('hr.candidate_stage_log', { candidate_id: c.id, from_stage: from, to_stage: s, outcome: i === stages.length - 1 && status === 'withdrawn' ? 'declined' : i === stages.length - 1 && status === 'joined' ? 'joined' : 'passed', changed_by: me8.id }); from = s; });
  };
  cand('C01', rq.r1, ['applied'], 'rejected', { rejection_reason: 'experience' });
  cand('C02', rq.r1, ['applied', 'screening', 'interview_1'], 'rejected', { rejection_reason: 'assessment' });
  cand('C03', rq.r1, ['applied', 'screening', 'interview_1', 'offer_issued', 'offer_response'], 'withdrawn');
  cand('C04', rq.r1, ['applied', 'screening', 'interview_1', 'offer_issued', 'offer_response', 'joined'], 'joined');
  cand('C05', rq.r1, ['applied', 'screening'], 'active');
  cand('C06', rq.r2, ['applied'], 'active');
});
r = run('funnel', { req: rq.r1 });
const st = k => (r.rows.find(x => x.part === 'app.rec_funnel' && x.key === k) || {}).n;
check('16.10: the columns', r.columns.map(c => c.label).join('|') === 'Part|Stage, or how they closed|Candidates|Average days in the stage', r.columns.map(c => c.label));
check('16.10: by hand: 5 applied, 4 screening, 3 first interview, 2 offered, 1 joined', st('applied') === 5 && st('screening') === 4 && st('interview_1') === 3 && st('offer_issued') === 2 && st('joined') === 1, r.rows.filter(x => x.part === 'app.rec_funnel').map(x => x.key + '=' + x.n));
const closed = k => (r.rows.find(x => x.part === 'app.rec_closed' && x.key === k) || {}).n;
check('16.10: how they closed: 1 experience (at screening), 1 assessment (after the interview), 1 withdrew or declined the offer', closed('experience') === 1 && closed('assessment') === 1 && closed('withdrawn') === 1, r.rows.filter(x => x.part === 'app.rec_closed'));
const rr = ok(api('rec.report', { requisitionId: rq.r1 }, hr), 'rec.report');
check('16.10: each stage\'s count and days equal rec.report\'s', rr.funnel.every(s => { const x = r.rows.find(y => y.part === 'app.rec_funnel' && y.key === s.stage) || {}; return x.n === s.count && (x.days === '' ? s.avgDays === null : x.days === s.avgDays); }) && rr.total === 5, rr.funnel);
const rAll = run('funnel'), allApplied = (rAll.rows.find(x => x.key === 'applied') || {}).n;
check('16.10: every requisition: 6 applied, as rec.report without one', allApplied === 6 && allApplied === ok(api('rec.report', {}, hr), 'rr').funnel[0].count, allApplied);
check('16.10: the requisitions are offered as a filter', ok(api('registers.list', {}, hr), 'list').requisitions.some(q => q.id === rq.r1 && /^REQ\/T\/1 · Packer$/.test(q.name)));

// ---- rights: no pay figure to anyone without the report's right. The HR executive holds overtime (hr.overtime_record.view) and
// candidates but not payroll, statutory returns or loans; the recruiter sees only the funnel of these
const hl = listed(hx);
check('8: the HR executive lists 16.08 and 16.10 of the new reports, not 16.06, 16.07 or 16.09', /16\.08/.test(hl) && /16\.10/.test(hl) && !/16\.06|16\.07|16\.09/.test(hl), hl);
['payroll', 'statutory', 'loans'].forEach(id => check('8: refused for the HR executive: ' + id, !api('registers.run', { id, month: '2026-11' }, hx).ok && !api('registers.pdf', { id, month: '2026-11' }, hx).ok));
check('8: the recruiter runs 16.10 and is refused the pay reports', run('funnel', {}, rec).rows.length > 0 && ['payroll', 'statutory', 'loans', 'overtime'].every(id => !api('registers.run', { id }, rec).ok));
check('8: a line manager (Babu) still lists the attendance register only', ok(api('registers.list', {}, TOK.b), 'b').registers.map(x => x.id).join() === 'att_register');
const pdf8 = ok(api('registers.pdf', { id: 'payroll', month: '2026-11' }, acc), 'pdf8');
check('8: 16.06 as a PDF for Accounts', pdf8.name === '16.06 Payroll register.pdf' && /^data:application\/pdf;base64,/.test(pdf8.dataUrl), pdf8.name);
done();
