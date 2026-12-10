// Drop 25 task 4: the Accounts, HR, Production and operations and Management widgets. Each summarises its own screen's answer.
// Figures by hand: Asha bills 10 ropes at ₹100 (₹1,000 + 18 % GST = ₹1,180), cost 10 × ₹40 = ₹400; the bill falls due 10 days ago.
// Payables written to the books: Kerala Bolts (micro) ₹5,000 due in 3 days, Delta Steel ₹2,000 due 4 days ago, ₹3,000 in 20 days:
// Pay vendors' overdue and this week ₹7,000 (Kerala Bolts first, MSME); To pay ₹10,000 in all.
// People (hr20's chart): Suma looks after Anu and Babu; Anu is in today; Anu asked for leave (waiting for Suma), George asked too
// (waiting for the owner): Suma sees 1 waiting, HR sees 2. Approvals: 2 waiting (one for George, one for Asha), 1 approved:
// George (view_all) counts 2, Asha (no view_all) her own 1.
require('./lib.js');
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js'), hr20 = require('./hr20.js');
const S = sales19('2543');
const { dt, tok, ok } = S;
const H = hr20('2543', dt);
const asU = t => Auth.user(t), sys = () => asU(dt), day = n => dtAddDays_(dtDay_(), n), ymd = n => dtYmd_(day(n));
const user = (k, name, roles, pin) => { const login = k + '25c@demo.in', u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = require('./lib.js').signInAs(login, u.tempPin, pin); return Store.find('mdm.user', x => x.login === login)[0].id; };
user('cash', 'Cyril', ['CASHIER'], '604143'); user('hre', 'Hari', ['HR_EXEC'], '615243'); user('prod', 'Pradeep', ['PROD_SUP'], '626343'); user('sexec', 'Sara', ['SALES_EXEC'], '637443'); user('staff', 'Sinu', ['STAFF'], '648543');
const asha = Store.find('mdm.user', x => x.login === S.login('exec'))[0].id;
const uid = t => asU(t).id;
const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id;
const raw = (table, rows) => { Tx._raw(table, rows.map(r => Object.assign({ id: Utilities.getUuid(), company_id: co, branch_id: br }, r))); Store.forget(table); };

// ---------------- accounts data
const b1 = S.sell(10), inv1 = Store.get('sales.invoice', b1.id || b1.invoice.id);
const oi1 = Store.find('fin.open_item', x => x.kind === 'invoice' && x.document_no === inv1.invoice_no)[0];
Tx.run('test', sys(), tx => { tx.update('fin.open_item', oi1.id, { due_date: day(-10) }); });
const vend = (name, msme) => { const p = ok(api('parties.save', require('./lib.js').party({ name, phone: '98471' + String(name.length).padStart(5, '0'), vendor: true }), dt), 'v').party; if (msme) Tx.run('test', sys(), tx => tx.update('mdm.party', p.id, { msme_category: msme })); return p.id; };
const kb = vend('Kerala Bolts', 'micro'), ds = vend('Delta Steel');
const oi = (party, amt, due, no) => ({ side: 'payable', kind: 'bill', party_id: party, document_no: no, document_date: day(-30), due_date: day(due), amount: amt, balance: amt, status: 'open' });
raw('fin.open_item', [oi(kb, 5000, 3, 'KB/1'), oi(ds, 2000, -4, 'DS/1'), oi(ds, 3000, 20, 'DS/2')]);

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

// ---------------- approvals: one waits for George (GM), one for Asha, one is approved (on top of any the set-up raised)
const tt = Store.all('mdm.transaction_type')[0].id, so = S.order(2);   // (the order itself waits: Sharma has a bill overdue, so a credit release is asked)
const base = { all: dtApprovalsWaitingAll_(asU(H.T.gm)), gm: ok(api('approvals.list', {}, H.T.gm), 'al').length, asha: ok(api('approvals.list', {}, tok.exec), 'al2').length };
const reqs = [['submitted', H.T.gm], ['in_review', tok.exec], ['approved', H.T.gm]].map(([st, t]) => { const id = Utilities.getUuid(); raw('wf.approval_request', [{ id, transaction_type_id: tt, source_table: 'sales.sales_order', source_id: so.id, status: st, value: 100, raised_by: uid(tok.sexec), submitted_at: new Date() }]); raw('wf.approval_step', [{ approval_request_id: id, assignee_user_id: uid(t), step_no: 1, decision: st === 'approved' ? 'approve' : '' }]); return id; });

// ---------------- every widget, every role: allowed exactly when its screen's action lets the person in
const ids = ['acc_cash', 'acc_receivable', 'acc_payable', 'acc_tax_due', 'acc_held_bills', 'acc_profit', 'acc_bank_match', 'hr_headcount', 'hr_today', 'hr_leave_waiting', 'hr_coming', 'hr_payroll', 'hr_hiring', 'hr_notice',
  'ops_work_orders', 'ops_material_short', 'ops_output', 'ops_tickets', 'ops_service_jobs', 'mg_month', 'mg_cash', 'mg_dues', 'mg_stock', 'mg_people', 'mg_approvals', 'mg_trend'];
check('every widget of the brief is in the registry', ids.every(id => dtDashWidget_(id)), ids.filter(id => !dtDashWidget_(id)));
check('every widget opens a screen and has default roles', ids.every(id => { const w = dtDashWidget_(id); return w && w.open && w.open.page && (w.roles || []).length; }));
const people = { ACC_MGR: tok.acc, ACCOUNTANT: tok.acct, CASHIER: tok.cash, HR_MGR: H.hr, HR_EXEC: tok.hre, PROD_SUP: tok.prod, OWNER: H.owner, GM: H.T.gm, SALES_EXEC: tok.sexec, STAFF: tok.staff };
const matrix = (label) => {
  const gets = {}, bad = [];
  const get = (role, dept, slow) => { const k = role + dept + !!slow; return gets[k] = gets[k] || ok(api('dash.get', { dept, slow: !!slow }, people[role]), 'get ' + role + dept); };
  Object.keys(people).forEach(role => {
    const u = asU(people[role]);
    ids.forEach(id => {
      const w = dtDashWidget_(id); if (!w) return;
      let guard = true; try { dtDashCall_(u, w.src, dtDashParams_(w, u), {}); } catch (e) { if (e.code === 'no_access') guard = false; else bad.push(role + ' ' + id + ' threw ' + e.message); }
      const extra = (!w.mod || (u.modules[w.mod] !== false && !(u.hiddenModules || {})[w.mod])) && (!w.part || !u.partsOff || !dtPartsAllOff_(u.partsOff, [w.part])) && (typeof w.may !== 'function' || w.may(u));
      const g = get(role, w.dept, w.slow), l = g.layout.find(x => x.id === id);
      if (!!l !== (guard && extra)) bad.push(role + ' ' + id + ': in layout ' + !!l + ', guard ' + guard + ', extra ' + extra);
      if (!guard && l) bad.push(role + ' ' + id + ': a figure without the right');
      if (l && l.shown && (!g.data[id] || g.data[id].failed)) bad.push(role + ' ' + id + ': shown but ' + JSON.stringify(g.data[id]));
    });
  });
  if (process.env.MATRIX) Object.keys(people).forEach(role => console.log('MATRIX ' + label + ' ' + role + ': ' + ['accounts', 'hr', 'ops', 'mgmt'].map(d => d + '[' + get(role, d).layout.concat(get(role, d, true).layout).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i).filter(l => ids.includes(l.id)).map(l => l.id + (l.shown ? '*' : '')).join(' ') + ']').join(' ')));
  check('allowed ⇔ the screen\'s action and its own condition let the person in; shown widgets work out (' + label + ', 10 roles × 26 widgets)', !bad.length, bad);
  return get;
};
const opsIds = ids.filter(i => i.startsWith('ops_'));
const get0 = matrix('ops off');
check('ops widgets absent everywhere while PRD, MRP, TKT and SVC are off', Object.keys(people).every(r => !get0(r, 'ops').layout.concat(get0(r, 'ops', true).layout).some(l => opsIds.includes(l.id))));

// one widget's figure as the person (its own action, then its summary)
const fig = (t, id) => { const u = asU(t), w = dtDashWidget_(id), ctx = {}; return w.fn(dtDashCall_(u, w.src, dtDashParams_(w, u), ctx), u, ctx); };

// ---------------- Accounts, by hand
const accG = get0('ACC_MGR', 'accounts'), accS = get0('ACC_MGR', 'accounts', true);
const coa = ok(api('coa.get', {}, tok.acc), 'coa'), cashTot = coa.banks.reduce((t, b) => t + b.balance, 0);
check('Cash and bank: every account of the Chart of accounts and their total', accG.data.acc_cash.count === coa.banks.length && Math.abs(accG.data.acc_cash.value - cashTot) < 0.005, [accG.data.acc_cash, cashTot]);
const ag = ok(api('statements.ageing', { side: 'receivable' }, tok.acc), 'ag');
check('To receive: ₹1,180 (Ageing › To receive), all of it overdue', accG.data.acc_receivable.value === ag.totals.total && ag.totals.total === 1180 && accG.data.acc_receivable.overdue === 1180, accG.data.acc_receivable);
const pay = accG.data.acc_payable;
check('To pay this week: ₹7,000 (₹2,000 late + ₹5,000 this week), Kerala Bolts (MSME) first; To pay in all ₹10,000', pay.value === 7000 && pay.late === 2000 && pay.week === 5000 && pay.rows[0].label === 'Kerala Bolts' && pay.rows[0].msme && pay.total === 10000, pay);
const tax = accS.data.acc_tax_due;
check('Tax due: GSTR-1 and GSTR-3B of last month, due this month', tax && tax.rows.some(r => r.label === 'GSTR-1') && tax.rows.some(r => r.label === 'GSTR-3B') && tax.rows.every(r => r.sub.slice(0, 7) <= mk(0)), tax);
check('Bills on hold: none', accG.data.acc_held_bills.value === 0);
const fsM = ok(api('fs.get', dtDashMonthRange_(0), tok.acc), 'fs'), fsL = ok(api('fs.get', dtDashMonthRange_(-1), tok.acc), 'fsl');
check('Profit this month = fs.get\'s profit for the month (₹1,000 sales − ₹400 cost = ₹600); last month as fs.get', accS.data.acc_profit && accS.data.acc_profit.value === fsM.pl.cur.profit && fsM.pl.cur.profit === 600 && accS.data.acc_profit.compare === fsL.pl.cur.profit, [accS.data.acc_profit, fsM.pl.cur]);
check('Bank lines to match: none (no statement brought in)', accS.data.acc_bank_match.value === 0);

// ---------------- HR: the line manager sees their team, HR everyone
const hrG = get0('HR_MGR', 'hr');
check('Headcount: the employees list (4 people, not exited)', hrG.data.hr_headcount.value === ok(api('employees.list', {}, H.hr), 'e').rows.length && hrG.data.hr_headcount.value === 4, hrG.data.hr_headcount);
const attHr = ok(api('att.team', {}, H.hr), 'att'), attSm = ok(api('att.team', {}, H.T.sm), 'atts');
const sumaLay = ok(api('dash.get', { dept: 'hr' }, H.T.sm), 'sm hr').layout.map(l => l.id);
check('Suma (store manager, a line manager) is allowed Present today and Leave waiting on the HR dashboard', sumaLay.includes('hr_today') && sumaLay.includes('hr_leave_waiting'), sumaLay);
ok(api('dash.arrange', { dept: 'hr', items: [{ id: 'hr_today', shown: true }, { id: 'hr_leave_waiting', shown: true }] }, H.T.sm), 'arrange');
const smG = ok(api('dash.get', { dept: 'hr' }, H.T.sm), 'sm hr2');
const pres = a => (a.counts.in || 0) + (a.counts.out || 0);
check('Present today: Suma\'s team (Anu in, of 2) as her Team attendance shows; HR everyone (Anu in, of 4)', smG.data.hr_today.value === pres(attSm) && smG.data.hr_today.people === attSm.people.length && attSm.people.length === 2 && smG.data.hr_today.value === 1
  && hrG.data.hr_today.value === pres(attHr) && hrG.data.hr_today.people === attHr.people.length && attHr.people.length === 4 && hrG.data.hr_today.value === 1, [smG.data.hr_today, hrG.data.hr_today]);
const lvSm = ok(api('leave.team', {}, H.T.sm), 'lv'), lvHr = ok(api('leave.team', {}, H.hr), 'lvh');
check('Leave waiting: Suma 1 (Anu\'s, waiting for her), as leave.team; HR 2 (everyone\'s)', smG.data.hr_leave_waiting.value === lvSm.waiting.length + lvSm.others.length && smG.data.hr_leave_waiting.value === 1 && smG.data.hr_leave_waiting.mine === 1
  && hrG.data.hr_leave_waiting.value === lvHr.waiting.length + lvHr.others.length && hrG.data.hr_leave_waiting.value === 2, [smG.data.hr_leave_waiting, hrG.data.hr_leave_waiting]);
const anuLay = ok(api('dash.get', { dept: 'hr' }, H.T.anu), 'anu').layout.map(l => l.id);
check('Anu (no one under her) is not given Present today or Leave waiting', !anuLay.includes('hr_today') && !anuLay.includes('hr_leave_waiting'), anuLay);
check('Coming up this week: Babu\'s probation ends', hrG.data.hr_coming.value === 1 && hrG.data.hr_coming.rows[0].kind === 'probation' && hrG.data.hr_coming.rows[0].statusKey === 'hm.probation', hrG.data.hr_coming);
check('Payroll: this month\'s run, calculated, ₹44,900 net', hrG.data.hr_payroll.thisMonth && hrG.data.hr_payroll.value === 44900 && hrG.data.hr_payroll.status === 'calculated', hrG.data.hr_payroll);
check('Hiring: none open', hrG.data.hr_hiring.value === 0, hrG.data.hr_hiring);
check('Serving notice: Babu, last day in 20 days', hrG.data.hr_notice.value === 1 && hrG.data.hr_notice.rows[0].sub === ymd(20), hrG.data.hr_notice);

// ---------------- Management: the same figures as their Accounts, Stores and HR twins for the same person
const own = H.owner, mgG = ok(api('dash.get', { dept: 'mgmt' }, own), 'mg'), mgS = ok(api('dash.get', { dept: 'mgmt', slow: true }, own), 'mgs');
const oc = fig(own, 'acc_cash'), ost = fig(own, 'st_value');
check('Owner: cash = Cash and bank\'s total', mgG.data.mg_cash.value === oc.value, [mgG.data.mg_cash, oc.value]);
const fsT = ok(api('fs.get', dtDashMonthRange_(0), own), 'fso'), fsLo = ok(api('fs.get', dtDashMonthRange_(-1), own), 'fslo'), pick = (f, ln) => dtDashFsLine_(f, ln);
const bsLine = (f, ln) => { let v = 0; f.bs.sides.forEach(sd => sd.parts.forEach(pt => pt.lines.forEach(x => { if (x.line === ln) v = x.cur; }))); return v; };
check('Owner: dues = the balance sheet as on today: trade receivables ₹1,180 (Asha\'s bill), trade payables as fs.get', mgS.data.mg_dues.value === bsLine(fsT, 'trade_receivables') && mgS.data.mg_dues.value === 1180 && mgS.data.mg_dues.payable === bsLine(fsT, 'trade_payables') && mgS.data.mg_dues.asOn === fsT.to, [mgS.data.mg_dues, fsT.to]);
check('Owner: stock = the Stores dashboard\'s value', mgG.data.mg_stock.value === ost.value && ost.value > 0, [mgG.data.mg_stock, ost]);
check('Owner: people = headcount (4) and the last posted payroll\'s cost (₹50,000 + ₹5,000)', mgG.data.mg_people.value === 4 && mgG.data.mg_people.payroll === 55000 && mgG.data.mg_people.period === mk(-1), mgG.data.mg_people);
const plLine = (f, ln) => { let v = 0; f.pl.income.concat(f.pl.expenses).forEach(x => { if (x.line === ln) v = x.cur; }); return v; };
check('Owner: this month = the profit and loss to today: sales ₹1,000 (revenue from operations, Asha\'s bill: not the owner\'s own), purchases ₹400 (cost of materials), profit ₹600; last month as fs.get', mgS.data.mg_month.sales === plLine(fsT, 'revenue_operations') && mgS.data.mg_month.sales === 1000
  && mgS.data.mg_month.purchases === plLine(fsT, 'materials_consumed') && mgS.data.mg_month.purchases === 400 && mgS.data.mg_month.value === fsT.pl.cur.profit && mgS.data.mg_month.value === 600
  && mgS.data.mg_month.salesLast === plLine(fsLo, 'revenue_operations') && mgS.data.mg_month.purchasesLast === plLine(fsLo, 'materials_consumed') && mgS.data.mg_month.compare === fsLo.pl.cur.profit, mgS.data.mg_month);
const fsMonth = i => { try { return ok(api('fs.get', dtDashMonthRange_(i - 11), own), 'fs' + i); } catch (e) { return null; } };
check('Owner: 12 months of the profit and loss, sales against purchases, each month as fs.get gives it (this month ₹1,000 against ₹400)', mgS.data.mg_trend.series.length === 12 && mgS.data.mg_trend.series.every((x, i) => { const f = fsMonth(i); return x.label === mk(i - 11) && (f ? x.value === plLine(f, 'revenue_operations') && x.value2 === plLine(f, 'materials_consumed') : x.value === null && x.value2 === null); })
  && mgS.data.mg_trend.series[11].value === 1000 && mgS.data.mg_trend.series[11].value2 === 400, mgS.data.mg_trend.series.slice(9));
// the GM holds fin.statement.view (the owner's decision, 11 Dec 2026), so the figures from the final statements are his too
const gmS = ok(api('dash.get', { dept: 'mgmt', slow: true }, H.T.gm), 'gms'), gmFs = api('fs.get', dtDashMonthRange_(0), H.T.gm);
check('George (GM): the final statements are his, so Management shows the month, the dues and the 12 months from them, as the owner sees them', gmFs.ok && ['mg_month', 'mg_dues', 'mg_trend'].every(id => gmS.layout.some(l => l.id === id && l.shown)) && gmS.data.mg_month.value === mgS.data.mg_month.value && gmS.data.mg_dues.value === mgS.data.mg_dues.value, gmS.layout.map(l => l.id));
const gmG = ok(api('dash.get', { dept: 'mgmt' }, H.T.gm), 'gm');
check('George (GM, view_all): approvals waiting in the company 2 more (every company request submitted or in review), his own 1 more', gmG.data.mg_approvals.value === base.all + 2 && gmG.data.mg_approvals.mine === base.gm + 1 && gmG.data.mg_approvals.all
  && gmG.data.mg_approvals.value === Store.find('wf.approval_request', r => ['submitted', 'in_review'].includes(r.status)).length, [gmG.data.mg_approvals, base]);
check('dtApprovalsWaitingAll_ refuses without view_all', (() => { try { dtApprovalsWaitingAll_(asU(tok.exec)); return false; } catch (e) { return e.code === 'no_access'; } })());
const ashaLay = ok(api('dash.get', { dept: 'mgmt' }, tok.exec), 'asha').layout.find(l => l.id === 'mg_approvals');
check('Asha (sales manager) may have Approvals waiting, off by default', ashaLay && !ashaLay.shown, ashaLay);
ok(api('dash.setFor', { userId: asha, items: [{ id: 'mg_approvals', shown: true, locked: true }], reason: 'Watch the approvals' }, dt), 'setFor');
const ashaG = ok(api('dash.get', { dept: 'mgmt' }, tok.exec), 'asha2');
check('Asha given it by Access: only her own waiting approval (1 more), not the company\'s', ashaG.data.mg_approvals.value === base.asha + 1 && ashaG.data.mg_approvals.value === ok(api('approvals.list', {}, tok.exec), 'al3').length && !ashaG.data.mg_approvals.all, [ashaG.data.mg_approvals, base]);

// ---------------- Production and operations: switched on by DigiTrans, then shown with figures
ok(api('modules.apply', { changes: ['X1', 'X3', 'PRD', 'MRP', 'TKT', 'SVC'].filter(c => asU(dt).modules[c] === false).map(c => ({ code: c, on: true })), reason: 'Operations widgets' }, dt), 'ops on');
const item = S.rope.id, now = new Date();
const wo1 = Utilities.getUuid(), wo3 = Utilities.getUuid();
raw('ops.work_order', [{ id: wo1, wo_no: 'WO/25C/1', item_id: item, qty: 10, done_qty: 0, status: 'released', due_on: day(-3) }, { wo_no: 'WO/25C/2', item_id: item, qty: 5, done_qty: 0, status: 'planned', due_on: day(5) },
  { id: wo3, wo_no: 'WO/25C/3', item_id: item, qty: 8, done_qty: 8, status: 'completed', due_on: day(-1) }]);
raw('ops.wo_output', [{ work_order_id: wo3, output_date: dtDay_(), good_qty: 8, rejected_qty: 0, value: 320 }]);
raw('ops.ticket', [{ ticket_no: 'TK/1', opened_at: day(-5), subject: 'Rope frayed', kind: 'complaint', priority: 'normal', reply_by: day(-4), solve_by: day(-2), status: 'open' },
  { ticket_no: 'TK/2', opened_at: now, subject: 'Rope length', kind: 'question', priority: 'normal', reply_by: day(1), solve_by: day(3), status: 'in_progress', first_reply_at: now }]);
raw('ops.service_job', [{ job_no: 'SJ/1', party_id: S.cust.partyId, kind: 'repair', place: 'workshop', received_on: day(-3), promised_on: day(-1), status: 'received' }, { job_no: 'SJ/2', party_id: S.cust.partyId, kind: 'repair', place: 'workshop', received_on: day(-3), status: 'handed_over' }]);
const get1 = matrix('ops on');
const opG = get1('PROD_SUP', 'ops'), opS = get1('PROD_SUP', 'ops', true), psLay = opG.layout.concat(opS.layout);
check('production widgets shown for the production supervisor once switched on', ['ops_work_orders', 'ops_material_short', 'ops_output'].every(id => psLay.some(l => l.id === id && l.shown)), psLay.map(l => l.id));
check('tickets and service jobs follow their screens\' rights: not for the production supervisor (no ops.ticket.view, ops.service_job.view)', !psLay.some(l => l.id === 'ops_tickets' || l.id === 'ops_service_jobs'));
const gmO = get1('GM', 'ops'), seO = get1('SALES_EXEC', 'ops');
check('tickets and service jobs shown by default for the roles that see them (the GM, the sales executive)', ['ops_tickets', 'ops_service_jobs'].every(id => [gmO, seO].every(g => g.layout.some(l => l.id === id && l.shown))), [gmO.layout, seO.layout].map(x => x.map(l => l.id + ':' + l.shown)));
const dtO = ok(api('dash.get', { dept: 'ops' }, dt), 'dto');
check('every ops widget allowed for the Super admin once switched on', opsIds.every(id => dtO.layout.concat(ok(api('dash.get', { dept: 'ops', slow: true }, dt), 'dtos').layout).some(l => l.id === id)), dtO.layout.map(l => l.id));
check('Work orders: 2 open, 1 late (WO/25C/1)', opG.data.ops_work_orders.value === 2 && opG.data.ops_work_orders.late === 1 && opG.data.ops_work_orders.rows[0].sub === 'WO/25C/1', opG.data.ops_work_orders);
check('Output this month: 1 work order, 8 ropes', opS.data.ops_output.value === 1 && opS.data.ops_output.rows[0].value === 8, opS.data.ops_output);
check('Tickets (the GM\'s dashboard): 2 open, 1 late', gmO.data.ops_tickets.value === 2 && gmO.data.ops_tickets.late === 1, gmO.data.ops_tickets);
check('Service jobs (the GM\'s dashboard): 1 open, late', gmO.data.ops_service_jobs.value === 1 && gmO.data.ops_service_jobs.late === 1, gmO.data.ops_service_jobs);

// ---------------- every widget of Tasks 3 and 4: with the modules it needs switched on, one of its default roles is allowed it
ok(api('modules.apply', { changes: Array.from(new Set(DASH_WIDGETS_.map(w => w.mod).filter(Boolean))).filter(c => asU(dt).modules[c] === false).map(c => ({ code: c, on: true })), reason: 'Every widget' }, dt), 'all mods');
const roleTok = {}, roleOn = r => { const row = Store.find('mdm.role', x => x.code === r)[0]; return row && dtRoleOn_(row); };
let pinN = 0;
const tokOf = r => { if (r in roleTok) return roleTok[r]; if (!roleOn(r)) return roleTok[r] = null;
  const login = 'r' + r.toLowerCase() + '25c@demo.in', res = api('users.save', { name: 'Role ' + r, login, roles: [r] }, dt);
  return roleTok[r] = res.ok ? require('./lib.js').signInAs(login, res.data.tempPin, String(910000 + (++pinN) * 7)) : null; };
const noDefault = DASH_WIDGETS_.filter(w => !(w.roles || []).some(r => { const t = tokOf(r); return t && dtDashAllowed_(asU(t), w); }));
check('every widget (' + DASH_WIDGETS_.length + ') is allowed to at least one of its default roles, modules on', DASH_WIDGETS_.length === 47 && !noDefault.length, noDefault.map(w => w.id + ' ' + w.roles.join(',')));
check('Material short: as material planning lists it', typeof opS.data.ops_material_short.value === 'number' && opS.data.ops_material_short.value === ok(api('mrp.run', {}, tok.prod), 'mrp').rows.filter(r => r.qty > 0).length, opS.data.ops_material_short);

// ---------------- the rows' captions exist
const dd = JSON.stringify(require('./dictionary.json')), keys = [];
[accG, accS, hrG, smG, mgG, mgS, opG, opS, gmO, dtO].forEach(g => Object.keys(g.data).forEach(id => (g.data[id].rows || []).forEach(r => { if (r.statusKey) keys.push(r.statusKey); })));
check('every status shown carries a caption key the dictionary has', keys.every(k => dd.includes('"' + k + '"')), keys.filter(k => !dd.includes('"' + k + '"')));
check('every widget of this task has its caption dash.<id> in three languages', ids.every(id => { const r = require('./dictionary.json').ui_text.find(x => x[0] === 'dash.' + id); return r && r.slice(1, 4).every(Boolean); }), ids.filter(id => !require('./dictionary.json').ui_text.find(x => x[0] === 'dash.' + id)));
setupAll(); Store._memo = {}; Store._known = {};
check('setupAll seeds a row per widget for the 47 widgets', ids.every(id => Store.find('cfg.dashboard_widget', r => r.widget_id === id).length >= 1));
done();
