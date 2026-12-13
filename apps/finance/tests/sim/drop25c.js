// Drop 25 tasks 3 and 4 as the Finance app has them: the widgets whose screen action is here (Sales › Bills overdue; Accounts but
// Supplier bills on hold; Management but Stock value and People and payroll). Each summarises its own screen's answer.
// Figures by hand: the Accountant bills Sharma 10 ropes at ₹100 without an order (₹1,000 + 18 % GST = ₹1,180; no stock here, so no
// cost); the bill falls due 10 days ago. Payables written to the books: Kerala Bolts (micro) ₹5,000 due in 3 days, Delta Steel
// ₹2,000 due 4 days ago and ₹3,000 in 20 days: Pay vendors' overdue and this week ₹7,000 (Kerala Bolts first, MSME); To pay ₹10,000
// in all. Approvals: a journal voucher waits for George (GM), another for Asha (sales manager), a third is approved: George
// (view_all) counts every waiting one, Asha her own.
require('./lib.js');
const { check, done, signInAs, party } = require('./lib.js');
const sales19 = require('./sales19.js');
const S = sales19('2543');
const { dt, tok, ok } = S;
const asU = t => Auth.user(t), sys = () => asU(dt), day = n => dtAddDays_(dtDay_(), n);
const user = (k, name, roles, pin) => { const login = k + '25c@demo.in', u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); return Store.find('mdm.user', x => x.login === login)[0].id; };
user('cash', 'Cyril', ['CASHIER'], '604143'); user('own', 'Omar', ['OWNER'], '615243'); user('gm', 'George', ['GM'], '626343'); user('staff', 'Sinu', ['STAFF'], '637443');
const uid = t => asU(t).id;
const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id;
const raw = (table, rows) => { Tx._raw(table, rows.map(r => Object.assign({ id: Utilities.getUuid(), company_id: co, branch_id: br }, r))); Store.forget(table); };
const mk = n => dtDashMonthRange_(n).from.slice(0, 7);

// ---------------- the registry: exactly the widgets whose action the app has, none stubbed
const ids = ['sales_overdue', 'acc_cash', 'acc_receivable', 'acc_payable', 'acc_tax_due', 'acc_profit', 'acc_bank_match', 'mg_month', 'mg_cash', 'mg_dues', 'mg_approvals', 'mg_trend'];
check('the registry holds the 12 widgets whose screen action the app has, and no other', DASH_WIDGETS_.map(w => w.id).sort().join() === ids.slice().sort().join(), DASH_WIDGETS_.map(w => w.id));
check('every widget\'s action (and the second answers they read: tdsr.get, statements.ageing) is an action of this app', DASH_WIDGETS_.every(w => !!dtActionSpec_(w.src)) && ['tdsr.get', 'statements.ageing', 'fs.get', 'brc.home'].every(a => !!dtActionSpec_(a)));
check('the departments are those with a widget: sales, accounts, mgmt', DASH_DEPTS_.join() === 'sales,accounts,mgmt');
check('every widget opens a screen this app has and has default roles', ids.every(id => { const w = dtDashWidget_(id); return w && w.open && w.open.page && (w.roles || []).length; }));
const html = require('fs').readFileSync(require('path').join(__dirname, '../../src/Index.html'), 'utf8');
check('… each opened page is a page of Index.html', ids.every(id => new RegExp('PAGES\\.' + dtDashWidget_(id).open.page + '\\s*=').test(html)), ids.map(id => dtDashWidget_(id).open.page));

// ---------------- accounts data
const b1 = S.sell(10), inv1 = Store.get('sales.invoice', b1.id || b1.invoice.id);
const oi1 = Store.find('fin.open_item', x => x.kind === 'invoice' && x.document_no === inv1.invoice_no)[0];
Tx.run('test', sys(), tx => { tx.update('fin.open_item', oi1.id, { due_date: day(-10) }); });
const vend = (name, msme) => { const p = ok(api('parties.save', party({ name, phone: '98471' + String(name.length).padStart(5, '0'), vendor: true }), dt), 'v').party; if (msme) Tx.run('test', sys(), tx => tx.update('mdm.party', p.id, { msme_category: msme })); return p.id; };
const kb = vend('Kerala Bolts', 'micro'), ds = vend('Delta Steel');
const oi = (pty, amt, due, no) => ({ side: 'payable', kind: 'bill', party_id: pty, document_no: no, document_date: day(-30), due_date: day(due), amount: amt, balance: amt, status: 'open' });
raw('fin.open_item', [oi(kb, 5000, 3, 'KB/1'), oi(ds, 2000, -4, 'DS/1'), oi(ds, 3000, 20, 'DS/2')]);

// ---------------- approvals on journal vouchers: one waits for George, one for Asha, one is approved
const led = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];
const jv = ok(api('vouchers.save', { kind: 'journal', narration: 'Audit fees', lines: [{ ledger_id: led('5530').id, debit: 100 }, { ledger_id: led('5510').id, credit: 100 }] }, tok.acct), 'jv');
const tt = Store.all('mdm.transaction_type')[0].id;
const base = { all: dtApprovalsWaitingAll_(asU(tok.gm)), gm: ok(api('approvals.list', {}, tok.gm), 'al').length, asha: ok(api('approvals.list', {}, tok.exec), 'al2').length };
[['submitted', tok.gm], ['in_review', tok.exec], ['approved', tok.gm]].forEach(([st, t]) => { const id = Utilities.getUuid(); raw('wf.approval_request', [{ id, transaction_type_id: tt, source_table: 'fin.voucher', source_id: jv.id, status: st, value: 100, raised_by: uid(tok.acct), submitted_at: new Date() }]); raw('wf.approval_step', [{ approval_request_id: id, assignee_user_id: uid(t), step_no: 1, decision: st === 'approved' ? 'approve' : '' }]); });

// ---------------- every widget, every role: allowed exactly when its screen's action lets the person in
const people = { ACC_MGR: tok.acc, ACCOUNTANT: tok.acct, CASHIER: tok.cash, SALES_MGR: tok.exec, STORE_MGR: tok.store, OWNER: tok.own, GM: tok.gm, STAFF: tok.staff };
const gets = {}, bad = [];
const get = (role, dept, slow) => { const k = role + dept + !!slow; return gets[k] = gets[k] || ok(api('dash.get', { dept, slow: !!slow }, people[role]), 'get ' + role + dept); };
Object.keys(people).forEach(role => {
  const u = asU(people[role]);
  ids.forEach(id => {
    const w = dtDashWidget_(id);
    let guard = true; try { dtDashCall_(u, w.src, dtDashParams_(w, u), {}); } catch (e) { if (e.code === 'no_access') guard = false; else bad.push(role + ' ' + id + ' threw ' + e.message); }
    const extra = (!w.mod || (u.modules[w.mod] !== false && !(u.hiddenModules || {})[w.mod])) && (typeof w.may !== 'function' || w.may(u));
    const g = get(role, w.dept, w.slow), l = g.layout.find(x => x.id === id);
    if (!!l !== (guard && extra)) bad.push(role + ' ' + id + ': in layout ' + !!l + ', guard ' + guard + ', extra ' + extra);
    if (l && l.shown && (!g.data[id] || g.data[id].failed)) bad.push(role + ' ' + id + ': shown but ' + JSON.stringify(g.data[id]));
  });
});
check('allowed ⇔ the screen\'s action and its own condition let the person in; shown widgets work out (8 roles × 12 widgets)', !bad.length, bad);
check('every widget is allowed to at least one of its default roles that the app has, or to the owner and GM', DASH_WIDGETS_.every(w => Object.keys(people).some(r => (w.roles.includes(r)) && dtDashAllowed_(asU(people[r]), w))), DASH_WIDGETS_.filter(w => !Object.keys(people).some(r => w.roles.includes(r) && dtDashAllowed_(asU(people[r]), w))).map(w => w.id));

// one widget's figure as the person (its own action, then its summary)
const fig = (t, id) => { const u = asU(t), w = dtDashWidget_(id), ctx = {}; return w.fn(dtDashCall_(u, w.src, dtDashParams_(w, u), ctx), u, ctx); };

// ---------------- Sales: Bills overdue
const sl = get('ACC_MGR', 'sales');
check('Bills overdue (the accounts manager\'s Sales dashboard): ₹1,180 owed by Sharma, 1 bill, as Bills › Overdue lists it', sl.data.sales_overdue && sl.data.sales_overdue.value === 1180 && sl.data.sales_overdue.count === 1 && sl.data.sales_overdue.rows[0].label === 'Sharma'
  && sl.data.sales_overdue.value === ok(api('invoices.list', { overdue: true }, tok.acc), 'ov').reduce((t, b) => t + b.balance, 0), sl.data.sales_overdue);

// ---------------- Accounts, by hand
const accG = get('ACC_MGR', 'accounts'), accS = get('ACC_MGR', 'accounts', true);
const coa = ok(api('coa.get', {}, tok.acc), 'coa'), cashTot = coa.banks.reduce((t, b) => t + b.balance, 0);
check('Cash and bank: every account of the Chart of accounts and their total', accG.data.acc_cash.count === coa.banks.length && Math.abs(accG.data.acc_cash.value - cashTot) < 0.005, [accG.data.acc_cash, cashTot]);
const ag = ok(api('statements.ageing', { side: 'receivable' }, tok.acc), 'ag');
check('To receive: ₹1,180 (Ageing › To receive), all of it overdue', accG.data.acc_receivable.value === ag.totals.total && ag.totals.total === 1180 && accG.data.acc_receivable.overdue === 1180, accG.data.acc_receivable);
const pay = accG.data.acc_payable;
check('To pay this week: ₹7,000 (₹2,000 late + ₹5,000 this week), Kerala Bolts (MSME) first; To pay in all ₹10,000', pay.value === 7000 && pay.late === 2000 && pay.week === 5000 && pay.rows[0].label === 'Kerala Bolts' && pay.rows[0].msme && pay.total === 10000, pay);
const tax = accS.data.acc_tax_due;
check('Tax due: GSTR-1 and GSTR-3B of last month, due this month', tax && tax.rows.some(r => r.label === 'GSTR-1') && tax.rows.some(r => r.label === 'GSTR-3B') && tax.rows.every(r => r.sub.slice(0, 7) <= mk(0)), tax);
const fsM = ok(api('fs.get', dtDashMonthRange_(0), tok.acc), 'fs'), fsL = ok(api('fs.get', dtDashMonthRange_(-1), tok.acc), 'fsl');
check('Profit this month = fs.get\'s profit for the month (₹1,000 sales, no stock cost here); last month as fs.get', accS.data.acc_profit && accS.data.acc_profit.value === fsM.pl.cur.profit && fsM.pl.cur.profit === 1000 && accS.data.acc_profit.compare === fsL.pl.cur.profit, [accS.data.acc_profit, fsM.pl.cur]);
check('Bank lines to match: none (no statement brought in)', accS.data.acc_bank_match.value === 0);
check('Supplier bills on hold is not on the Accounts dashboard (no supplier bills here)', !accG.layout.concat(accS.layout).some(l => l.id === 'acc_held_bills'));

// ---------------- Management: the same figures as their Accounts twins for the same person
const own = tok.own, mgG = ok(api('dash.get', { dept: 'mgmt' }, own), 'mg'), mgS = ok(api('dash.get', { dept: 'mgmt', slow: true }, own), 'mgs');
check('Owner: cash = Cash and bank\'s total', mgG.data.mg_cash.value === fig(own, 'acc_cash').value, mgG.data.mg_cash);
const fsT = ok(api('fs.get', dtDashMonthRange_(0), own), 'fso'), fsLo = ok(api('fs.get', dtDashMonthRange_(-1), own), 'fslo');
const bsLine = (f, ln) => { let v = 0; f.bs.sides.forEach(sd => sd.parts.forEach(pt => pt.lines.forEach(x => { if (x.line === ln) v = x.cur; }))); return v; };
check('Owner: dues = the balance sheet as on today: trade receivables ₹1,180, trade payables as fs.get', mgS.data.mg_dues.value === bsLine(fsT, 'trade_receivables') && mgS.data.mg_dues.value === 1180 && mgS.data.mg_dues.payable === bsLine(fsT, 'trade_payables'), mgS.data.mg_dues);
const plLine = (f, ln) => { let v = 0; f.pl.income.concat(f.pl.expenses).forEach(x => { if (x.line === ln) v = x.cur; }); return v; };
check('Owner: this month = the profit and loss to today: sales ₹1,000, purchases nil, profit ₹1,000; last month as fs.get', mgS.data.mg_month.sales === plLine(fsT, 'revenue_operations') && mgS.data.mg_month.sales === 1000
  && mgS.data.mg_month.purchases === plLine(fsT, 'materials_consumed') && mgS.data.mg_month.value === fsT.pl.cur.profit && mgS.data.mg_month.value === 1000 && mgS.data.mg_month.compare === fsLo.pl.cur.profit, mgS.data.mg_month);
check('Owner: 12 months of the profit and loss, this month ₹1,000 of sales', mgS.data.mg_trend.series.length === 12 && mgS.data.mg_trend.series[11].value === 1000, mgS.data.mg_trend.series.slice(9));
check('Stock value and People and payroll are not on the Management dashboard (no stock or payroll here)', !mgG.layout.concat(mgS.layout).some(l => l.id === 'mg_stock' || l.id === 'mg_people'));
const gmS = ok(api('dash.get', { dept: 'mgmt', slow: true }, tok.gm), 'gms');
check('George (GM): the final statements are his, so Management shows the month, the dues and the 12 months', api('fs.get', dtDashMonthRange_(0), tok.gm).ok && ['mg_month', 'mg_dues', 'mg_trend'].every(id => gmS.layout.some(l => l.id === id && l.shown)) && gmS.data.mg_month.value === 1000);
const gmG = ok(api('dash.get', { dept: 'mgmt' }, tok.gm), 'gm');
check('George (GM, view_all): approvals waiting in the company 2 more, his own 1 more', gmG.data.mg_approvals.value === base.all + 2 && gmG.data.mg_approvals.mine === base.gm + 1 && gmG.data.mg_approvals.all === true, [gmG.data.mg_approvals, base]);
check('dtApprovalsWaitingAll_ refuses without view_all', (() => { try { dtApprovalsWaitingAll_(asU(tok.exec)); return false; } catch (e) { return e.code === 'no_access'; } })());
const asha = uid(tok.exec), ashaLay = ok(api('dash.get', { dept: 'mgmt' }, tok.exec), 'asha').layout.find(l => l.id === 'mg_approvals');
check('Asha (sales manager) may have Approvals waiting, off by default', ashaLay && !ashaLay.shown, ashaLay);
ok(api('dash.setFor', { userId: asha, items: [{ id: 'mg_approvals', shown: true, locked: true }], reason: 'Watch the approvals' }, dt), 'setFor');
const ashaG = ok(api('dash.get', { dept: 'mgmt' }, tok.exec), 'asha2');
check('Asha given it by Access: only her own waiting approval (1 more), not the company\'s', ashaG.data.mg_approvals.value === base.asha + 1 && ashaG.data.mg_approvals.value === ok(api('approvals.list', {}, tok.exec), 'al3').length && !ashaG.data.mg_approvals.all, ashaG.data.mg_approvals);

// ---------------- the rows' captions exist
const ddj = require('./dictionary.json'), dd = JSON.stringify(ddj), keys = [];
[sl, accG, accS, mgG, mgS, gmG].forEach(g => Object.keys(g.data).forEach(id => (g.data[id].rows || []).forEach(r => { if (r.statusKey) keys.push(r.statusKey); })));
check('every status shown carries a caption key the dictionary has', keys.every(k => dd.includes('"' + k + '"')), keys.filter(k => !dd.includes('"' + k + '"')));
check('every widget has its caption dash.<id> in three languages', ids.every(id => { const r = ddj.ui_text.find(x => x[0] === 'dash.' + id); return r && r.slice(1, 4).every(Boolean); }), ids.filter(id => !ddj.ui_text.find(x => x[0] === 'dash.' + id)));
setupAll(); Store._memo = {}; Store._known = {};
check('setupAll seeds a row per widget for the 12 widgets', ids.every(id => Store.find('cfg.dashboard_widget', r => r.widget_id === id).length === 1));
done();
