// Drop 8.6.4: the group report. The demo company (A) sells 50 kg of brown sugar to Kerala Spices (B), a group company here, for
// ₹3,000 + GST, and 10 kg to an outside bakery for ₹1,000 + GST; B posts A's bill. A's stock: 200 kg at ₹40 less 60 kg = ₹5,600;
// B's: 50 kg at ₹60 = ₹3,000. A staff transfer left A owing B ₹1,000. Payroll: one posted run in A (₹50,000 + ₹6,000 employer).
// The group total takes out the ₹3,000 sold within the group, the ₹3,150 owed within it and the ₹1,000 due between the companies.
// Figures by hand.
const { check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'admin@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const gm = addUser(dt, 'George Manager', 'george@demo.in', ['GM']);
const acc = addUser(dt, 'Arun Accounts', 'arun@demo.in', ['ACC_MGR']);
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const A = Store.all('mdm.company')[0];
const across = fn => Store.acrossCompanies(fn);
const today = dtYmd_(new Date()), month = today.slice(0, 7);

check('dictionary dd-1.30: the group report right, for the owner and the General Manager only',
  Number(DT.DD_VERSION) >= 1.30 && !!Store.find('mdm.permission', x => x.code === 'mdm.group.view')[0]);
check('with one company there is no Group report tile', !ok(api('me', {}, owner), 'me').tiles.some(t => t.a === 'group_report'));

// ================= 0. B and its people
const B = Store.get('mdm.company', ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, sup), 'add').id);
ok(api('company.switch', { id: B.id }, dt), 'dt to B');
const mk = (name, login, roles) => { const x = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, x.tempPin, '583920'); };
const supB = mk('Bala Admin', 'bala@spices.in', ['CLIENT_SUPER']), accB = mk('Babu Accounts', 'babu@spices.in', ['ACC_MGR']), acctB = mk('Bindu Accountant', 'bindu@spices.in', ['ACCOUNTANT']);
const pexB = mk('Biju Purchase', 'biju@spices.in', ['PURCHASE_EXEC']), storeB = mk('Benny Store', 'benny@spices.in', ['STOREKEEPER']), ownerB = mk('Bose Owner', 'bose@spices.in', ['OWNER']);
const g5 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 5)[0].id;
const itB = ok(api('items.save', { name: 'Brown Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 70, conversions: [{ uom: 'BAG', factor: 25 }], purchase_uom: 'BAG' }, dt), 'item B').item;
ok(api('items.verifyTax', { id: itB.id, version: Store.get('mdm.item', itB.id).version }, accB), 'tax B');
const vendA = ok(api('parties.save', party({ name: 'Demo Traders', phone: '9847000111', customer: false, vendor: true }), pexB), 'vendor').party;
ok(api('parties.verify', { id: vendA.id, version: Store.get('mdm.party', vendA.id).version }, accB), 'verify');
ok(api('groups.save', { name: 'Demo Traders', relation: 'holding', legal_form: 'company', holding_pct: 60, party_id: vendA.id, company_ref_id: A.id }, supB), 'link B');
const po = approvedPo(ok(api('po.save', { vendorPartyId: vendA.id, lines: [{ item_id: itB.id, qty: 2, uom: 'BAG', rate: 1500 }], submit: true }, pexB), 'po').order, pexB);
ok(api('company.switch', { id: A.id }, dt), 'dt to A');
check('with two companies the owner and the GM have the tile; Accounts does not', ok(api('me', {}, owner), 'me').tiles.some(t => t.a === 'group_report') &&
  ok(api('me', {}, gm), 'me').tiles.some(t => t.a === 'group_report') && !ok(api('me', {}, acc), 'me').tiles.some(t => t.a === 'group_report'));
check('the Group balances tile is for Accounts only (a sales executive does not get it)', ok(api('me', {}, acc), 'me').tiles.some(t => t.a === 'group_balances') && !ok(api('me', {}, sales), 'me').tiles.some(t => t.a === 'group_balances'));
check('Accounts cannot read the group report', !api('group.report', {}, acc).ok);

// ================= 1. A sells within the group and outside
const itA = ok(api('items.save', { name: 'Brown sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 62 }, dt), 'item A').item;
ok(api('items.verifyTax', { id: itA.id, version: Store.get('mdm.item', itA.id).version }, acc), 'tax A');
ok(api('items.opening', { id: itA.id, qty: 200, unit_cost: 40 }, dt), 'opening');
const t30 = ok(api('parties.get', {}, acc), 'lk').terms.find(t => t.name === '30 days').id;
const custB = ok(api('parties.save', party({ name: 'Kerala Spices LLP', gstin: '32AAKFK1234L1Z5', phone: '9847000222' }), sales), 'customer B').party;
const bakery = ok(api('parties.save', party({ name: 'Sweet Bakers', gstin: '32ABCDE1234F1Z5', phone: '9847011111' }), sales), 'bakery').party;
for (const c of [custB, bakery]) ok(editParty(acc, c.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: B.id }, owner), 'link A');
const sell = (so) => { ok(api('orders.confirm', { id: so.id }, sales), 'confirm'); const l = Store.find('sales.so_line', x => x.sales_order_id === so.id)[0];
  ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: l.id, qty: Number(l.qty) }] }, store), 'deliver'); return ok(api('invoices.create', { orderId: so.id }, sales), 'invoice'); };
const inv = sell(ok(api('ic.makeOrder', { poId: po.id }, sales), 'make').order);
sell(ok(api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === bakery.id)[0].id, lines: [{ item_id: itA.id, qty: 10, price: 100 }] }, sales), 'so bakery').order);

let rep = ok(api('group.report', {}, owner), 'report');
let a = rep.rows.find(x => x.id === A.id), b = rep.rows.find(x => x.id === B.id);
check('A: sales ₹4,000, ₹3,000 of it to a group company', a.f.sales === 4000 && a.f.icSales === 3000, a.f);
check('A: to receive ₹4,200, ₹3,150 of it from a group company', a.f.receivables === 4200 && a.f.icReceivables === 3150, a.f);
check('A: stock 140 kg at ₹40 = ₹5,600', a.f.stock === 5600, a.f.stock);
check('B has not posted A\'s bill yet: nothing bought, and the report says the two sides do not match', b.f.purchases === 0 && rep.mismatch === true);

// ================= 2. B receives and posts
const pol = Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0];
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: pol.id, qty: 2 }] }, storeB), 'grn');
const ib = across(() => Store.find('purchase.ic_bill', x => x.invoice_id === inv.id)[0]);
ok(api('ic.post', { id: ib.id, version: ib.version }, acctB), 'post');

// ================= 3. people, payroll and a staff-transfer balance
const emp = (co, first, status) => ({ company_id: co, employee_code: 'E' + Math.floor(Math.random() * 1e6), first_name: first, employment_type: 'permanent', join_date: new Date('2025-04-01'), status });
Tx._raw('mdm.employee', [emp(A.id, 'Anu', 'active'), emp(A.id, 'Ajay', 'on_notice'), emp(A.id, 'Amal', 'exited'), emp(B.id, 'Binu', 'active')]);
const run = (co, period, status) => ({ company_id: co, period, run_kind: 'regular', employee_count: 2, gross_total: 50000, deduction_total: 4000, net_total: 46000, employer_total: 6000, status });
Tx._raw('hr.payroll_run', [run(A.id, month, 'posted'), run(A.id, '2025-03', 'paid'), run(A.id, month, 'cancelled'), run(B.id, month, 'calculated')]);
['mdm.employee', 'hr.payroll_run'].forEach(t => Store.forget(t));
const jv = (co, key, side, other) => Tx.run('t', Jobs.sysUser(co), tx => Ledger.post(tx, Jobs.sysUser(co), { voucherType: 'journal', date: new Date(), sourceTable: 'hr.separation', sourceId: Utilities.getUuid(), narration: 'Transfer',
  lines: [Object.assign({ ledger_id: Ledger.setting(Jobs.sysUser(co), key) }, side === 'credit' ? { credit: 1000 } : { debit: 1000 }), Object.assign({ ledger_id: Ledger.setting(Jobs.sysUser(co), other) }, side === 'credit' ? { debit: 1000 } : { credit: 1000 })] }));
jv(A.id, 'ledger.group_payable', 'credit', 'ledger.gratuity');
jv(B.id, 'ledger.group_receivable', 'debit', 'ledger.gratuity_provision');

rep = ok(api('group.report', {}, owner), 'report');
a = rep.rows.find(x => x.id === A.id); b = rep.rows.find(x => x.id === B.id);
check('B: purchases ₹3,000 (all from A), to pay ₹3,150 (all to A), stock 50 kg at ₹60 = ₹3,000', b.f.purchases === 3000 && b.f.icPurchases === 3000 && b.f.payables === 3150 && b.f.icPayables === 3150 && b.f.stock === 3000, b.f);
check('people: A 2 (one on notice; the one who left is not counted), B 1', a.f.headcount === 2 && b.f.headcount === 1, [a.f.headcount, b.f.headcount]);
check('payroll cost: A\'s posted run this period ₹56,000 (the old run, the cancelled one and B\'s run not yet posted are left out)', a.f.payroll === 56000 && b.f.payroll === 0, [a.f.payroll, b.f.payroll]);
check('due between the companies: A owes ₹1,000, B is owed ₹1,000', a.f.dueTo === 1000 && b.f.dueFrom === 1000, [a.f.dueTo, b.f.dueFrom]);
const T = rep.total;
check('group total: sales ₹1,000 (only the bakery), purchases ₹0, stock ₹8,600', T.sales === 1000 && T.purchases === 0 && T.stock === 8600, T);
check('group total: to receive ₹1,050, to pay ₹0, 3 people, payroll ₹56,000', T.receivables === 1050 && T.payables === 0 && T.headcount === 3 && T.payroll === 56000, T);
check('taken out: ₹3,000 sold and bought within the group, ₹3,150 owed, ₹1,000 due between the companies', T.takenOut.sales === 3000 && T.takenOut.purchases === 3000 && T.takenOut.receivables === 3150 && T.takenOut.dueTo === 1000 && T.takenOut.dueFrom === 1000, T.takenOut);
check('both sides now match', rep.mismatch === false);
check('the owner can open A (works there) but not B (no role there)', a.canOpen && a.current && !b.canOpen, [a.canOpen, b.canOpen]);
check('B\'s owner sees the same report from B', (x => x.total.sales === 1000 && x.rows.find(r => r.id === B.id).current)(ok(api('group.report', {}, ownerB), 'B report')));

// ================= Drop 19.18: profit and cash by company
const own = (co, fn) => dtConsIn_(co, fn);
const pA = own(A.id, u => apiFsGet_({ from: rep.from, to: rep.to }, u).pl.cur.profit), pB = own(B.id, u => apiFsGet_({ from: rep.from, to: rep.to }, u).pl.cur.profit);
check('19.18: each company shows the profit of its own profit and loss for the period', a.f.profit === Math.round(pA * 100) / 100 && b.f.profit === Math.round(pB * 100) / 100, [a.f.profit, pA, b.f.profit, pB]);
check('19.18: by hand, A made ₹600 (₹4,000 sold less ₹2,400 cost of the 60 kg and ₹1,000 gratuity carried; the payroll rows here have no journal), B nothing (its sugar is in stock)', a.f.profit === 600 && b.f.profit === 0, [a.f.profit, b.f.profit]);
check('19.18: the group profit is the two added', T.profit === Math.round((a.f.profit + b.f.profit) * 100) / 100, T.profit);
const cashOf = co => across(() => { const ids = {}; Store.find('mdm.bank_account', x => x.company_id === co && !x.deleted_at).forEach(x => ids[x.ledger_id] = 1); return Math.round(Store.find('fin.journal_line', l => ids[l.ledger_id] && !l.deleted_at).reduce((t, l) => t + Number(l.debit || 0) - Number(l.credit || 0), 0) * 100) / 100; });
check('19.18: cash and bank of each company and the group', a.f.cash === cashOf(A.id) && b.f.cash === cashOf(B.id) && T.cash === Math.round((a.f.cash + b.f.cash) * 100) / 100, [a.f.cash, b.f.cash, T.cash]);

// ================= 4. the period
const y = dtYmd_(dtAddDays_(new Date(), -1));
rep = ok(api('group.report', { from: y, to: y }, owner), 'yesterday');
check('a period before the sales: no sales or purchases, payroll left out; stock, dues and people stay as of today', rep.total.sales === 0 && rep.total.purchases === 0 && (rep.total.payroll === 0 || y.slice(0, 7) === month) && rep.total.stock === 8600 && rep.total.headcount === 3, rep.total);
const r = api('group.report', { from: today, to: y }, owner);
check('a start after the end is refused', !r.ok && /start is after the end/.test(err(r)), err(r));
done();
