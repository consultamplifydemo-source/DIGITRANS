// HR app (Task 7): Reports. The registers tile is shown as Reports and lists the reports a person may open, in groups: People 16.01–16.03,
// Time 16.04, the attendance register (no number) and 16.05, Checks 10.13. Each report is the screens' own figures (apiAttRegister_,
// dtLeaveBalance_, dtPosVacancies_, dtLineManagers_), checked against the screen's action and against figures worked out by hand.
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
const GROUP = { employees: 'people', movement: 'people', headcount: 'people', att_summary: 'time', att_register: 'time', leave: 'time', audit: 'checks' };
check('HR sees 16.01–16.05 and the attendance register, each in its group, in order (10.13 needs wf.audit_log.view, which the HR Manager has not)', all.registers.map(r => r.no || r.id).join() === '16.01,16.02,16.03,16.04,att_register,16.05' && all.registers.every(r => r.group === GROUP[r.id]), all.registers.map(r => r.no + ':' + r.id + ':' + r.group));
check('the filters each report offers', JSON.stringify(all.registers.map(r => r.filters)) === JSON.stringify([['to', 'dept', 'desig', 'branch', 'status'], ['from', 'to', 'dept'], ['to', 'branch'], ['month', 'dept'], ['month'], ['year', 'dept', 'ltype']]), all.registers.map(r => r.filters));
check('the lists for the filters: designations, leave types and years', all.designations.some(d => d.name === 'Store Keeper') && all.leaveTypes.some(t => t.name === 'Casual leave') && all.years.some(y => y.id === '2026'), [all.designations.length, all.leaveTypes.length, all.years]);
const homeTiles = tok => ok(api('me', {}, tok), 'me').tiles.map(t => t.a);
check('HR has the Reports tile', homeTiles(hr).indexOf('registers') >= 0);

// a storekeeper (STORE_MGR: none of the report rights) sees no Reports tile and is refused every report
const sm = mk('Kumar Stores', 'kumar7@demo.in', ['STORE_MGR'], '815517');
check('a store manager without the rights has no Reports tile', homeTiles(sm).indexOf('registers') < 0, homeTiles(sm));
check('… and cannot list or run a report', !api('registers.list', {}, sm).ok && ['employees', 'movement', 'headcount', 'att_summary', 'att_register', 'leave', 'audit'].every(id => !api('registers.run', { id }, sm).ok && !api('registers.pdf', { id }, sm).ok));

// ---- 16.01 Employee list (as on today: A and B on the books, C left)
let r = run('employees', { status: 'current' });
check('16.01: the columns', r.columns.map(c => c.label).join('|') === 'Code|Name|Department|Designation|Position|Branch|Work site|Joined|Line manager|Probation ends|Status|People', r.columns.map(c => c.label));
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
check('16.03: the columns', r.columns.map(c => c.label).join('|') === 'Department|Designation|People|Positions|Vacant', r.columns.map(c => c.label));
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
check('a recruiter lists 16.01–16.03 only', listed(rec) === '16.01,16.02,16.03', listed(rec));
check('an internal auditor lists 10.13 only', listed(aud) === '10.13', listed(aud));
[[rec, 'recruiter', ['att_summary', 'att_register', 'leave', 'audit']], [aud, 'auditor', ['employees', 'movement', 'headcount', 'att_summary', 'att_register', 'leave']]].forEach(x => x[2].forEach(id => check('refused for the ' + x[1] + ': ' + id, !api('registers.run', { id }, x[0]).ok && !api('registers.pdf', { id }, x[0]).ok)));
check('the recruiter runs 16.01', run('employees', {}, rec).rows.length === 5);
done();
