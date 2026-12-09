// Drop 11.5: consolidated accounts, on 24 Nov 2026. Figures worked by hand:
// A: capital 1,000,000, opening stock 200 kg at 40 = 8,000; buys 60 % of B for 300,000 on 1 Jul. B: capital 400,000, income 50,000 in May: equity 450,000 then;
// after that income 100,000 and expenses 20,000. A sells B 50 kg (cost 40) for 60: 3,000 + GST, B still holds them: profit 1,000 in stock; and 10 kg to others for 1,000.
// A lends B 100,000 at 12 % on 1 Sep: to 31 Oct 61 days = 2,005.48 on both sides.
// Goodwill 300,000 - 60 % of 450,000 = 30,000. B's equity 527,994.52: minority 40 % = 211,197.81. Other equity 1,008,000 + 1,600 + 2,005.48 + 60 % of 77,994.52 - 1,000 = 1,057,402.19.
// Profit: 1,000 + 100,000 - 400 - 20,000 = 80,600; minority 40 % of 77,994.52 = 31,197.81; owners 49,402.19.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
shift = new Real('2026-11-24T10:00:00+05:30').getTime() - Real.now();
const { check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'admin@demo.in', ['CLIENT_SUPER']), owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']), gm = addUser(dt, 'George Manager', 'george@demo.in', ['GM']), acc = addUser(dt, 'Arun Accounts', 'arun@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Anu Accountant', 'anu@demo.in', ['ACCOUNTANT']), sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']), store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const A = Store.all('mdm.company')[0], across = f => Store.acrossCompanies(f), r2 = n => Math.round(n * 100) / 100, tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
check('dictionary dd-1.52', Number(DT.DD_VERSION) >= 1.52 && ['fin.consol_entity', 'fin.consol_adjustment'].every(t => !!Config.table(t)));
check('with one company there is no tile', !tiles(owner).includes('consol'));
// ---- B
const B = Store.get('mdm.company', ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, sup), 'add').id);
ok(api('company.switch', { id: B.id }, dt), 'to B');
const mk = (name, login, roles) => { const x = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, x.tempPin, '583920'); };
const supB = mk('Bala Admin', 'bala@spices.in', ['CLIENT_SUPER']), accB = mk('Babu Accounts', 'babu@spices.in', ['ACC_MGR']), acctB = mk('Bindu Accountant', 'bindu@spices.in', ['ACCOUNTANT']), pexB = mk('Biju Purchase', 'biju@spices.in', ['PURCHASE_EXEC']), storeB = mk('Benny Store', 'benny@spices.in', ['STOREKEEPER']), ownerB = mk('Bose Owner', 'bose@spices.in', ['OWNER']);
const g5 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 5)[0].id;
const itB = ok(api('items.save', { name: 'Brown Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 70, conversions: [{ uom: 'BAG', factor: 25 }], purchase_uom: 'BAG' }, dt), 'item B').item; ok(api('items.verifyTax', { id: itB.id, version: Store.get('mdm.item', itB.id).version }, accB), 'tax B');
const vendA = ok(api('parties.save', party({ name: 'Demo Traders', phone: '9847000111', customer: false, vendor: true }), pexB), 'vendor').party; ok(api('parties.verify', { id: vendA.id, version: Store.get('mdm.party', vendA.id).version }, accB), 'verify');
ok(api('groups.save', { name: 'Demo Traders', relation: 'holding', legal_form: 'company', holding_pct: 60, party_id: vendA.id, company_ref_id: A.id }, supB), 'link B');
const po = approvedPo(ok(api('po.save', { vendorPartyId: vendA.id, lines: [{ item_id: itB.id, qty: 2, uom: 'BAG', rate: 1500 }], submit: true }, pexB), 'po').order, pexB);
ok(api('company.switch', { id: A.id }, dt), 'to A');
// ---- the books, posted directly
const J = (co, date, lines) => { Store.scope(co); const u = Jobs.sysUser(co), led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0].id; const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0].ledger_id; Tx.run('t', u, tx => Ledger.post(tx, u, { voucherType: 'journal', date: dtDay_(new Date(date + 'T00:00:00+05:30')), sourceTable: 'fin.voucher', sourceId: Utilities.getUuid(), narration: 'x', lines: lines.map(l => ({ ledger_id: l[0] === 'bank' ? bank : l[0].indexOf('.') > 0 ? Ledger.setting(u, l[0]) : led(l[0]), debit: l[1] > 0 ? l[1] : 0, credit: l[1] < 0 ? -l[1] : 0 })) })); Store.scope(null); };
J(A.id, '2026-04-01', [['bank', 1000000], ['ledger.opening', -1000000]]); J(A.id, '2026-07-01', [['ledger.inv_shares', 300000], ['bank', -300000]]);
J(B.id, '2026-04-01', [['bank', 400000], ['ledger.opening', -400000]]); J(B.id, '2026-05-10', [['bank', 50000], ['4900', -50000]]); J(B.id, '2026-08-10', [['bank', 100000], ['4900', -100000]]); J(B.id, '2026-09-10', [['5530', 20000], ['bank', -20000]]);
// ---- trading within the group
const itA = ok(api('items.save', { name: 'Brown sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 62 }, dt), 'item A').item; ok(api('items.verifyTax', { id: itA.id, version: Store.get('mdm.item', itA.id).version }, acc), 'tax A'); ok(api('items.opening', { id: itA.id, qty: 200, unit_cost: 40 }, dt), 'opening');
const t30 = ok(api('parties.get', {}, acc), 'lk').terms.find(t => t.name === '30 days').id, custB = ok(api('parties.save', party({ name: 'Kerala Spices LLP', gstin: '32AAKFK1234L1Z5', phone: '9847000222' }), sales), 'customer B').party, bakery = ok(api('parties.save', party({ name: 'Sweet Bakers', gstin: '32ABCDE1234F1Z5', phone: '9847011111' }), sales), 'bakery').party;
for (const c of [custB, bakery]) ok(editParty(acc, c.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: B.id }, owner), 'link A');
const sell = so => { ok(api('orders.confirm', { id: so.id }, sales), 'confirm'); const l = Store.find('sales.so_line', x => x.sales_order_id === so.id)[0]; ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: l.id, qty: Number(l.qty) }] }, store), 'deliver'); return ok(api('invoices.create', { orderId: so.id }, sales), 'invoice'); };
const inv = sell(ok(api('ic.makeOrder', { poId: po.id }, sales), 'make').order); sell(ok(api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === bakery.id)[0].id, lines: [{ item_id: itA.id, qty: 10, price: 100 }] }, sales), 'so').order);
const pol = Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0]; ok(api('grn.create', { poId: po.id, lines: [{ poLineId: pol.id, qty: 2 }] }, storeB), 'grn');
const ib = across(() => Store.find('purchase.ic_bill', x => x.invoice_id === inv.id)[0]); ok(api('ic.post', { id: ib.id, version: ib.version }, acctB), 'post');
// ---- a loan within the group
const loan = (tok, poster, boss, o, side) => { let l = ok(api('bor.save', Object.assign({ side, name: 'Group loan', kind: side === 'given' ? 'group_loan' : 'unsecured_loan', amount: 100000, method: 'on_demand', rate: 12 }, o), tok), 'loan'); l = ok(api('bor.approve', { id: l.id, version: l.version }, boss), 'ap'); const post = () => { const t = across(() => Store.find('fin.borrowing_txn', x => x.borrowing_id === l.id && x.status === 'draft')[0]); ok(api('bor.txnPost', { id: t.id, version: t.version }, poster), 'post'); }; ok(api('bor.txnSave', { loanId: l.id, kind: 'drawdown', date: '2026-09-01', principal: 100000, reference: 'L1', bankAccountId: o.bankAccountId }, tok), 'dr'); post(); ok(api('bor.interestSave', { side, to: '2026-10-31' }, tok), 'is'); post(); };
const bk = co => across(() => Store.find('mdm.bank_account', b => b.company_id === co && b.account_kind !== 'cash')[0].id);
loan(acct, acc, owner, { lender: 'Kerala Spices', partyId: custB.id, bankAccountId: bk(A.id) }, 'given'); loan(acctB, accB, ownerB, { lender: 'Demo Traders', partyId: vendA.id, bankAccountId: bk(B.id) }, 'taken');

// ================= set-up
check('tile: owner, GM and the Accounts Manager; not the accountant or sales', tiles(owner).includes('consol') && tiles(acc).includes('consol') && !tiles(acct).includes('consol') && !tiles(sales).includes('consol') && !api('cons.get', {}, acct).ok);
let g = ok(api('cons.get', {}, owner), 'g'); check('nothing before the set-up', g.ready === false && !g.sides);
let s = ok(api('cons.setup', {}, acc), 's'); check('the group company is offered, linked, with its share', s.companies.length === 1 && s.companies[0].linked && s.companies[0].pct === 60);
const base = { companyId: B.id, method: 'full', pct: 60, acquired: '2026-07-01', cost: 300000, netAssets: 450000 };
check('what is missing is said', /pct/.test(err(api('cons.entitySave', Object.assign({}, base, { pct: 101 }), acc))) && /acquired/.test(err(api('cons.entitySave', Object.assign({}, base, { acquired: '' }), acc))) && /netAssets/.test(err(api('cons.entitySave', Object.assign({}, base, { netAssets: '' }), acc))) && /method/.test(err(api('cons.entitySave', Object.assign({}, base, { method: 'equity_method' }), acc))) && /companyId/.test(err(api('cons.entitySave', Object.assign({}, base, { companyId: A.id }), acc))) && /heldBy/.test(err(api('cons.entitySave', Object.assign({}, base, { heldBy: B.id }), acc))));
s = ok(api('cons.entitySave', base, acc), 'es'); let e = s.entities[0];
check('a draft is not taken in; its maker cannot approve', e.status === 'draft' && !ok(api('cons.get', {}, owner), 'g').ready && !api('cons.approve', { kind: 'entity', id: e.id }, acc).ok && !api('cons.entitySave', base, acct).ok);
check('not twice', !api('cons.entitySave', base, acc).ok);
ok(api('cons.approve', { kind: 'entity', id: e.id, version: e.version }, gm), 'ap');

// ================= the statements
g = ok(api('cons.get', {}, owner), 'g'); const L = k => { let v = 0; g.sides.forEach(x => x.parts.forEach(q => q.lines.forEach(l => { if (l.line === k) v = l.cur; }))); return v; }, adj = k => g.adj.filter(x => x.kind === k), P = k => (g.pl.income.concat(g.pl.expenses, g.pl.tax).find(l => l.line === k) || { cur: 0 }).cur;
check('the balance sheet balances', g.diff === 0, [g.sides[0].cur, g.sides[1].cur]);
check('goodwill 30,000; the shares are gone', L('goodwill') === 30000 && L('nc_investments') === 0 && L('current_investments') === 0);
check('minority interest 211,197.81', L('minority_interest') === 211197.81, L('minority_interest'));
check('other equity 1,057,402.19', L('other_equity') === 1057402.19, L('other_equity'));
check('stock 7,600 without the profit made within the group', L('inventories') === 7600, L('inventories'));
check('owed within the group is gone: 1,050 to receive, nothing to pay', L('trade_receivables') === 1050 && L('trade_payables') === 0, [L('trade_receivables'), L('trade_payables')]);
check('the loan and its interest are gone', L('st_loans_advances') === 0 && L('st_borrowings') === 0 && L('lt_borrowings') === 0 && L('lt_loans_advances') === 0 && g.differences.length === 0, [g.differences, L('st_loans_advances')]);
check('income 1,000 and other income 100,000', P('revenue_operations') === 1000 && P('other_income') === 100000, [P('revenue_operations'), P('other_income')]);
check('materials 400, interest none', P('materials_consumed') === 400 && P('finance_costs') === 0, P('materials_consumed'));
check('profit 80,600: minority 31,197.81, owners 49,402.19', g.pl.cur.profit === 80600 && g.pl.cur.nci === 31197.81 && g.pl.cur.owners === 49402.19, g.pl.cur);
check('cash is what both have', g.cf.close === L('cash_bank') && Math.abs(g.cf.net - (g.cf.close - g.cf.open)) < 0.01, [g.cf, L('cash_bank')]);
check('every adjustment balances', g.adj.every(a => Math.abs(a.bs.reduce((x, l) => x + l.amount, 0)) < 0.01) && ['investment', 'sales', 'stock', 'balances', 'loans', 'interest'].every(k => adj(k).length >= 1), g.adj.map(a => [a.kind, r2(a.bs.reduce((x, l) => x + l.amount, 0))]));
check('the worksheet: companies + adjustments = group', g.work.every(w => Math.abs(w.cos.reduce((x, n) => x + n, 0) + w.adj - w.total) < 0.01) && g.companies.length === 2);
let q = ok(api('cons.get', { from: '2026-04-01', to: '2026-06-30' }, owner), 'q'); check('before it was bought it is not there', q.companies.length === 1 && q.diff === 0 && q.pl.cur.nci === 0);
check('one financial year at a time', /financial year/.test(err(api('cons.get', { from: '2026-01-01', to: '2026-06-30' }, owner))) && !api('cons.get', { from: '2026-09-01', to: '2026-08-01' }, owner).ok);

// ================= an adjustment
check('it must balance and say why', /agree/.test(err(api('cons.adjSave', { year: '2026-27', title: 'x', lines: [{ line: 'goodwill', credit: 5000 }, { line: 'other_expenses', debit: 4000 }] }, acc))) && /title/.test(err(api('cons.adjSave', { year: '2026-27', title: '', lines: [{ line: 'goodwill', credit: 5000 }, { line: 'other_expenses', debit: 5000 }] }, acc))));
s = ok(api('cons.adjSave', { year: '2026-27', title: 'Goodwill impaired', carry: true, lines: [{ line: 'other_expenses', debit: 5000 }, { line: 'goodwill', credit: 5000 }] }, acc), 'as'); const aj = s.adjustments[0];
check('not before approval', ok(api('cons.get', {}, owner), 'g').pl.cur.profit === 80600); check('not by its maker', !api('cons.approve', { kind: 'adjustment', id: aj.id }, acc).ok);
ok(api('cons.approve', { kind: 'adjustment', id: aj.id, version: aj.version }, owner), 'ap'); g = ok(api('cons.get', {}, owner), 'g'); check('goodwill 25,000, profit 75,600, balanced', L('goodwill') === 25000 && g.pl.cur.profit === 75600 && g.diff === 0 && L('other_equity') === 1052402.19);
s = ok(api('cons.stop', { kind: 'adjustment', id: aj.id, reason: 'redo' }, acc), 'st'); check('cancelled with a reason', !s.adjustments.length && !api('cons.stop', { kind: 'entity', id: e.id }, acc).ok);

// ================= other ways of taking it in
const re = o => { const x = ok(api('cons.setup', {}, acc), 's').entities[0]; const y = ok(api('cons.entitySave', Object.assign({}, base, { id: x.id, version: x.version }, o), acc), 're').entities[0]; ok(api('cons.approve', { kind: 'entity', id: y.id, version: y.version }, owner), 'ap'); g = ok(api('cons.get', {}, owner), 'g'); };
re({ method: 'proportionate', pct: 50, cost: 300000 }); check('by share of every line: half of B, goodwill 75,000, no minority', g.diff === 0 && L('goodwill') === 75000 && L('minority_interest') === 0 && P('other_expenses') === 10000, [g.diff, L('goodwill'), P('other_expenses')]);
re({ method: 'equity_method', pct: 30 }); check('an associate: 300,000 + 30 % of 77,994.52 in one line', g.diff === 0 && L('nc_investments') === 323398.36 && g.pl.cur.associates === 23398.36 && g.companies.length === 1 && g.associates.length === 1 && L('trade_receivables') === 4200, [L('nc_investments'), g.pl.cur.associates]);
re({ method: 'full', pct: 60, cost: 250000 }); check('cost below our share: capital reserve, no goodwill', g.diff === 0 && L('goodwill') === 0 && L('nc_investments') === 50000, [g.diff, L('goodwill'), L('nc_investments')]);
s = ok(api('cons.stop', { kind: 'entity', id: e.id, reason: 'sold' }, acc), 'st'); check('taken out', !ok(api('cons.get', {}, owner), 'g').ready);
check('nothing was posted', r2(across(() => Store.find('fin.journal_line', () => true)).reduce((x, l) => x + Number(l.debit) - Number(l.credit), 0)) === 0);
done();
