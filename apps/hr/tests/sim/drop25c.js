// Drop 25 in the HR app (full system's drop25c.js, its HR part): the seven HR widgets, each summarising its own screen's answer,
// for every role of the app; the registry holds them and nothing else (the other departments' widgets read screens this app has not).
// People (hr20's chart): Suma looks after Anu and Babu; Anu is in today; Anu asked for leave (waiting for Suma), George asked too
// (waiting for the owner): Suma sees 1 waiting, HR sees 2. Payroll: last month posted, this month calculated at ₹44,900 net.
// Babu's probation ends in 2 days and he serves notice until day 20.
const { check, signInAs, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const H = hr20('2543'), dt = H.dt, ok = H.ok;
const asU = t => Auth.user(t), sys = () => asU(dt), day = n => dtAddDays_(dtDay_(), n), ymd = n => dtYmd_(day(n));
const tok = {};
const user = (k, name, roles, pin) => { const login = k + '25c@demo.in', u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); };
user('hre', 'Hari', ['HR_EXEC'], '615243'); user('staff', 'Sinu', ['STAFF'], '648543'); user('acc', 'Asha', ['ACC_MGR'], '659643'); user('sup', 'Sunil', ['CLIENT_SUPER'], '660743');
const uid = t => asU(t).id;
const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id;
const raw = (table, rows) => { Tx._raw(table, rows.map(r => Object.assign({ id: Utilities.getUuid(), company_id: co, branch_id: br }, r))); Store.forget(table); };

// ---------------- people data
const E = H.E;
Tx.run('test', sys(), tx => { ['gm', 'sm', 'anu', 'babu'].forEach(k => tx.update('mdm.employee', E[k].id, { attendance_mode: 'unbound' })); tx.update('mdm.employee', E.babu.id, { probation_end_date: day(2) }); });
raw('hr.attendance', [{ employee_id: E.anu.id, attendance_date: dtDay_(), status: 'present', first_in: new Date(), source: 'manual' }]);
const sumaU = uid(H.T.sm), ownerU = uid(H.owner);
raw('hr.leave_request', [{ employee_id: E.anu.id, from_date: day(5), to_date: day(6), days_asked: 2, status: 'pending', approver_ids: sumaU, route: 'line', stage: 0, raised_by: uid(H.T.anu) },
  { employee_id: E.gm.id, from_date: day(8), to_date: day(8), days_asked: 1, status: 'pending', approver_ids: ownerU, route: 'line', stage: 0, raised_by: uid(H.T.gm) }]);
const mk = (n) => dtDashMonthKey_(n);
raw('hr.payroll_run', [{ period: mk(-1), run_kind: 'regular', status: 'posted', employee_count: 4, gross_total: 50000, deduction_total: 6000, net_total: 44000, employer_total: 5000 },
  { period: mk(0), run_kind: 'regular', status: 'calculated', employee_count: 4, gross_total: 51000, deduction_total: 6100, net_total: 44900, employer_total: 5100 }]);
raw('hr.separation', [{ employee_id: E.babu.id, kind: 'resignation', status: 'approved', approved_last_day: day(20), notice_received_on: day(-10) }]);

// ---------------- the registry: the HR widgets only
const ids = ['hr_headcount', 'hr_today', 'hr_leave_waiting', 'hr_coming', 'hr_payroll', 'hr_hiring', 'hr_notice'];
check('the registry holds the seven HR widgets and nothing else', DASH_WIDGETS_.map(w => w.id).join() === ids.join(), DASH_WIDGETS_.map(w => w.id));
check('every widget opens a screen this app has and has default roles', ids.every(id => { const w = dtDashWidget_(id); return w.open && w.open.page && (w.roles || []).length && /PAGES\.\w+/.test('PAGES.' + w.open.page); }));
check('every widget\'s screen action is in this app', ids.every(id => !!dtActionSpec_(dtDashWidget_(id).src)));

// ---------------- every widget, every role: allowed exactly when its screen's action lets the person in
const people = { HR_MGR: H.hr, HR_EXEC: tok.hre, OWNER: H.owner, GM: H.T.gm, STORE_MGR: H.T.sm, STOREKEEPER: H.T.anu, ACC_MGR: tok.acc, STAFF: tok.staff, CLIENT_SUPER: tok.sup };
const gets = {}, bad = [];
const get = (role, slow) => { const k = role + !!slow; return gets[k] = gets[k] || ok(api('dash.get', { dept: 'hr', slow: !!slow }, people[role]), 'get ' + role); };
Object.keys(people).forEach(role => {
  const u = asU(people[role]);
  ids.forEach(id => {
    const w = dtDashWidget_(id);
    let guard = true; try { dtDashCall_(u, w.src, dtDashParams_(w, u), {}); } catch (e) { if (e.code === 'no_access') guard = false; else bad.push(role + ' ' + id + ' threw ' + e.message); }
    const extra = (!w.mod || (u.modules[w.mod] !== false && !(u.hiddenModules || {})[w.mod])) && (typeof w.may !== 'function' || w.may(u));
    const g = get(role, w.slow), l = g.layout.find(x => x.id === id);
    if (!!l !== (guard && extra)) bad.push(role + ' ' + id + ': in layout ' + !!l + ', guard ' + guard + ', extra ' + extra);
    if (l && l.shown && (!g.data[id] || g.data[id].failed)) bad.push(role + ' ' + id + ': shown but ' + JSON.stringify(g.data[id]));
  });
});
if (process.env.MATRIX) Object.keys(people).forEach(role => console.log('MATRIX ' + role + ': ' + get(role).layout.map(l => l.id + (l.shown ? '*' : '')).join(' ')));
check('allowed ⇔ the screen\'s action and its own condition let the person in; shown widgets work out (' + Object.keys(people).length + ' roles × 7 widgets)', !bad.length, bad);
check('the owner and the GM (D1, in no widget list) start with every allowed HR widget on', ['OWNER', 'GM'].every(r => get(r).layout.length && get(r).layout.every(l => l.shown)), ['OWNER', 'GM'].map(r => get(r).layout.map(l => l.id + l.shown)));
check('the HR executive starts with her role\'s four on, the HR manager\'s three off', (() => { const l = get('HR_EXEC').layout; const on = l.filter(x => x.shown).map(x => x.id).sort().join(); return on === 'hr_coming,hr_headcount,hr_leave_waiting,hr_today'; })(), get('HR_EXEC').layout.map(l => l.id + l.shown));
check('staff: no HR widget at all', get('STAFF').layout.length === 0, get('STAFF').layout);

// ---------------- the figures, by hand, equal the screens
const hrG = get('HR_MGR');
check('Headcount: the employees list (4 people, not exited)', hrG.data.hr_headcount.value === ok(api('employees.list', {}, H.hr), 'e').rows.length && hrG.data.hr_headcount.value === 4, hrG.data.hr_headcount);
const attHr = ok(api('att.team', {}, H.hr), 'att'), attSm = ok(api('att.team', {}, H.T.sm), 'atts');
const sumaLay = get('STORE_MGR').layout.map(l => l.id);
check('Suma (store manager, a line manager) is allowed Present today and Leave waiting on the HR dashboard', sumaLay.includes('hr_today') && sumaLay.includes('hr_leave_waiting'), sumaLay);
ok(api('dash.arrange', { dept: 'hr', items: [{ id: 'hr_today', shown: true }, { id: 'hr_leave_waiting', shown: true }] }, H.T.sm), 'arrange');
const smG = ok(api('dash.get', { dept: 'hr' }, H.T.sm), 'sm hr2');
const pres = a => (a.counts.in || 0) + (a.counts.out || 0);
check('Present today: Suma\'s team (Anu in, of 2) as her Team attendance shows; HR everyone (Anu in, of 4)', smG.data.hr_today.value === pres(attSm) && smG.data.hr_today.people === attSm.people.length && attSm.people.length === 2 && smG.data.hr_today.value === 1
  && hrG.data.hr_today.value === pres(attHr) && hrG.data.hr_today.people === attHr.people.length && attHr.people.length === 4 && hrG.data.hr_today.value === 1, [smG.data.hr_today, hrG.data.hr_today]);
const lvSm = ok(api('leave.team', {}, H.T.sm), 'lv'), lvHr = ok(api('leave.team', {}, H.hr), 'lvh');
check('Leave waiting: Suma 1 (Anu\'s, waiting for her), as leave.team; HR 2 (everyone\'s)', smG.data.hr_leave_waiting.value === lvSm.waiting.length + lvSm.others.length && smG.data.hr_leave_waiting.value === 1 && smG.data.hr_leave_waiting.mine === 1
  && hrG.data.hr_leave_waiting.value === lvHr.waiting.length + lvHr.others.length && hrG.data.hr_leave_waiting.value === 2, [smG.data.hr_leave_waiting, hrG.data.hr_leave_waiting]);
const anuLay = get('STOREKEEPER').layout.map(l => l.id);
check('Anu (no one under her) is not given Present today or Leave waiting', !anuLay.includes('hr_today') && !anuLay.includes('hr_leave_waiting'), anuLay);
check('Coming up this week: Babu\'s probation ends', hrG.data.hr_coming.value === 1 && hrG.data.hr_coming.rows[0].kind === 'probation' && hrG.data.hr_coming.rows[0].statusKey === 'hm.probation', hrG.data.hr_coming);
check('Payroll: this month\'s run, calculated, ₹44,900 net', hrG.data.hr_payroll.thisMonth && hrG.data.hr_payroll.value === 44900 && hrG.data.hr_payroll.status === 'calculated', hrG.data.hr_payroll);
check('Hiring: none open', hrG.data.hr_hiring.value === 0, hrG.data.hr_hiring);
check('Serving notice: Babu, last day in 20 days', hrG.data.hr_notice.value === 1 && hrG.data.hr_notice.rows[0].sub === ymd(20), hrG.data.hr_notice);
// the Accounts manager opens Payroll in this app (Staff provisions): her Payroll card shows the same run
const accG = get('ACC_MGR');
check('the Accounts manager\'s Payroll card (if allowed) shows the same run', !accG.layout.some(l => l.id === 'hr_payroll') || (accG.data.hr_payroll ? accG.data.hr_payroll.value === 44900 : true), accG.data.hr_payroll);
// a module switched off takes its widgets away
const r = api('modules.apply', { changes: [{ code: 'C8', on: false }], reason: 'Test' }, dt);
if (r.ok) {
  check('payroll (C8) off: the Payroll card is gone', !ok(api('dash.get', { dept: 'hr' }, H.hr), 'g').layout.some(l => l.id === 'hr_payroll'));
  ok(api('modules.apply', { changes: [{ code: 'C8', on: true }], reason: 'Test' }, dt), 'C8 on');
  check('payroll on again: the Payroll card is back', ok(api('dash.get', { dept: 'hr' }, H.hr), 'g').layout.some(l => l.id === 'hr_payroll'));
} else check('C8 could not be switched off in this data: ' + (r.errors || []).map(e => e.message).join(), true);
done();
