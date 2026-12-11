// Drop 11.5: consolidated accounts, on 24 Nov 2026. Figures worked by hand:
// A: capital 1,000,000, opening stock 200 kg at 40 = 8,000; buys 60 % of B for 300,000 on 1 Jul. B: capital 400,000, income 50,000 in May: equity 450,000 then;
// after that income 100,000 and expenses 20,000. A sells B 50 kg (cost 40) for 60: 3,000 + GST, B still holds them: profit 1,000 in stock; and 10 kg to others for 1,000.
// A lends B 100,000 at 12 % on 1 Sep: to 31 Oct 61 days = 2,005.48 on both sides.
// Goodwill 300,000 - 60 % of 450,000 = 30,000. B's equity 527,994.52: minority 40 % = 211,197.81. Other equity 1,008,000 + 1,600 + 2,005.48 + 60 % of 77,994.52 - 1,000 = 1,057,402.19.
// Profit: 1,000 + 100,000 - 400 - 20,000 = 80,600; minority 40 % of 77,994.52 = 31,197.81; owners 49,402.19.
// Finance app: no stock and no group-company orders or bills crossing between the books (Intercompany.gs is the purchase and sales
// desks'). A's 200 kg are an opening balance of 8,000 on a general ledger "Stock in hand (as counted)" that nothing moves; A bills B
// 50 kg at 60 (3,000 + GST) and the bakery 10 kg at 100 with bills without an order, and B enters A's bill as an expense bill to 5200
// Purchases and services (materials consumed). So, by hand: A has no cost of goods (profit 4,000 + 2,005.48 = 6,005.48); B's profit
// after buying is 100,000 - 20,000 - 2,005.48 - 3,000 = 74,994.52 and its equity 524,994.52. Sales within the group (3,000) come out
// of income and materials: materials 0 (not 400: no cost of the 10 kg, as no stock moves), profit 1,000 + 100,000 - 20,000 = 81,000
// (not 80,600); minority 40 % of 74,994.52 = 29,997.81 (not 31,197.81: B expensed the 3,000 it holds), owners 51,002.19; minority
// interest 209,997.81; other equity 1,008,000 + 6,005.48 + 60 % of 74,994.52 = 1,059,002.19; stock 8,000 (no profit in stock: B
// expensed its purchase); an associate at 30 %: 300,000 + 22,498.36. Goodwill, receivables, the loan and the interest are as before.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
shift = new Real('2026-11-24T10:00:00+05:30').getTime() - Real.now();
const { fullLedgers, check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'admin@demo.in', ['CLIENT_SUPER']), owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']), gm = addUser(dt, 'George Manager', 'george@demo.in', ['GM']), acc = addUser(dt, 'Arun Accounts', 'arun@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Anu Accountant', 'anu@demo.in', ['ACCOUNTANT']), sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']), store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
const A = Store.all('mdm.company')[0], across = f => Store.acrossCompanies(f), r2 = n => Math.round(n * 100) / 100, tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
check('dictionary dd-1.52', DT.DD_VERSION === 'finance-1.0' && ['fin.consol_entity', 'fin.consol_adjustment'].every(t => !!Config.table(t)));
check('with one company there is no tile', !tiles(owner).includes('consol'));
// ---- B
const B = Store.get('mdm.company', ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, sup), 'add').id);
ok(api('company.switch', { id: B.id }, dt), 'to B');
const mk = (name, login, roles) => { const x = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, x.tempPin, '583920'); };
const supB = mk('Bala Admin', 'bala@spices.in', ['CLIENT_SUPER']), accB = mk('Babu Accounts', 'babu@spices.in', ['ACC_MGR']), acctB = mk('Bindu Accountant', 'bindu@spices.in', ['ACCOUNTANT']), pexB = mk('Biju Purchase', 'biju@spices.in', ['PURCHASE_EXEC']), storeB = mk('Benny Store', 'benny@spices.in', ['STOREKEEPER']), ownerB = mk('Bose Owner', 'bose@spices.in', ['OWNER']);
const g5 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 5)[0].id;
const vendA = ok(api('parties.save', party({ name: 'Demo Traders', phone: '9847000111', customer: false, vendor: true }), pexB), 'vendor').party; ok(api('parties.verify', { id: vendA.id, version: Store.get('mdm.party', vendA.id).version }, accB), 'verify');
ok(api('groups.save', { name: 'Demo Traders', relation: 'holding', legal_form: 'company', holding_pct: 60, party_id: vendA.id, company_ref_id: A.id }, supB), 'link B');
ok(api('company.switch', { id: A.id }, dt), 'to A');
// ---- the books, posted directly
const J = (co, date, lines) => { Store.scope(co); const u = Jobs.sysUser(co), led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0].id; const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0].ledger_id; Tx.run('t', u, tx => Ledger.post(tx, u, { voucherType: 'journal', date: dtDay_(new Date(date + 'T00:00:00+05:30')), sourceTable: 'fin.voucher', sourceId: Utilities.getUuid(), narration: 'x', lines: lines.map(l => ({ ledger_id: l[0] === 'bank' ? bank : l[0].indexOf('.') > 0 ? Ledger.setting(u, l[0]) : led(l[0]), debit: l[1] > 0 ? l[1] : 0, credit: l[1] < 0 ? -l[1] : 0 })) })); Store.scope(null); };
J(A.id, '2026-04-01', [['bank', 1000000], ['ledger.opening', -1000000]]); J(A.id, '2026-07-01', [['ledger.inv_shares', 300000], ['bank', -300000]]);
J(B.id, '2026-04-01', [['bank', 400000], ['ledger.opening', -400000]]); J(B.id, '2026-05-10', [['bank', 50000], ['4900', -50000]]); J(B.id, '2026-08-10', [['bank', 100000], ['4900', -100000]]); J(B.id, '2026-09-10', [['5530', 20000], ['bank', -20000]]);
// ---- trading within the group
const itA = ok(api('items.save', { name: 'Brown sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 62 }, dt), 'item A').item; ok(api('items.verifyTax', { id: itA.id, version: Store.get('mdm.item', itA.id).version }, acc), 'tax A');
ok(api('coa.ledgerSave', { code: '1310', name: 'Stock in hand (as counted)', ledger_group_id: Store.find('mdm.ledger_group', x => x.name === 'Stock in hand' && x.company_id === A.id)[0].id }, acc), 'stock ledger');   // Finance app: no stock lists
J(A.id, '2026-04-01', [['1310', 8000], ['ledger.opening', -8000]]);
const t30 = ok(api('parties.get', {}, acc), 'lk').terms.find(t => t.name === '30 days').id, custB = ok(api('parties.save', party({ name: 'Kerala Spices LLP', gstin: '32AAKFK1234L1Z5', phone: '9847000222' }), sales), 'customer B').party, bakery = ok(api('parties.save', party({ name: 'Sweet Bakers', gstin: '32ABCDE1234F1Z5', phone: '9847011111' }), sales), 'bakery').party;
for (const c of [custB, bakery]) ok(editParty(acc, c.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: B.id }, owner), 'link A');
const sell = (c, qty, rate) => ok(api('invoices.direct', { customerId: Store.find('mdm.customer', x => x.party_id === c.id)[0].id, lines: [{ itemId: itA.id, qty, uom: 'KGS', rate, discount: 0 }] }, acct), 'direct bill');
const inv = sell(custB, 50, 60); sell(bakery, 10, 100);
// B enters A's bill as an expense bill (Finance app: for the bill that crossed to B's books and the goods received there)
{ let e = ok(api('vouchers.save', { kind: 'expense_bill', narration: 'Brown sugar', party_id: vendA.id, vendor_bill_no: Store.get('sales.invoice', inv.id).invoice_no, vendor_bill_date: dtYmd_(dtDay_()), lines: [{ ledger_id: across(() => Store.find('mdm.ledger', l => l.company_id === B.id && String(l.code) === '5200')[0].id), amount: 3000, tax_code_id: g5 }] }, acctB), 'B bill'); e = across(() => Store.get('fin.voucher', e.id)); ok(api('vouchers.post', { id: e.id, version: e.version }, accB), 'B post'); }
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
check('minority interest 209,997.81', L('minority_interest') === 209997.81, L('minority_interest'));
check('other equity 1,059,002.19', L('other_equity') === 1059002.19, L('other_equity'));
check('stock 8,000: A\'s counted stock; nothing to take out, B expensed what it bought', L('inventories') === 8000, L('inventories'));
check('owed within the group is gone: 1,050 to receive, nothing to pay', L('trade_receivables') === 1050 && L('trade_payables') === 0, [L('trade_receivables'), L('trade_payables')]);
check('the loan and its interest are gone', L('st_loans_advances') === 0 && L('st_borrowings') === 0 && L('lt_borrowings') === 0 && L('lt_loans_advances') === 0 && g.differences.length === 0, [g.differences, L('st_loans_advances')]);
check('income 1,000 and other income 100,000', P('revenue_operations') === 1000 && P('other_income') === 100000, [P('revenue_operations'), P('other_income')]);
check('materials 0 (B\'s 3,000 bought within the group taken out), interest none', P('materials_consumed') === 0 && P('finance_costs') === 0, P('materials_consumed'));
check('profit 81,000: minority 29,997.81, owners 51,002.19', g.pl.cur.profit === 81000 && g.pl.cur.nci === 29997.81 && g.pl.cur.owners === 51002.19, g.pl.cur);
check('cash is what both have', g.cf.close === L('cash_bank') && Math.abs(g.cf.net - (g.cf.close - g.cf.open)) < 0.01, [g.cf, L('cash_bank')]);
check('every adjustment balances', g.adj.every(a => Math.abs(a.bs.reduce((x, l) => x + l.amount, 0)) < 0.01) && ['investment', 'sales', 'balances', 'loans', 'interest'].every(k => adj(k).length >= 1) && !adj('stock').length, g.adj.map(a => [a.kind, r2(a.bs.reduce((x, l) => x + l.amount, 0))]));
check('the worksheet: companies + adjustments = group', g.work.every(w => Math.abs(w.cos.reduce((x, n) => x + n, 0) + w.adj - w.total) < 0.01) && g.companies.length === 2);
let q = ok(api('cons.get', { from: '2026-04-01', to: '2026-06-30' }, owner), 'q'); check('before it was bought it is not there', q.companies.length === 1 && q.diff === 0 && q.pl.cur.nci === 0);
check('one financial year at a time', /financial year/.test(err(api('cons.get', { from: '2026-01-01', to: '2026-06-30' }, owner))) && !api('cons.get', { from: '2026-09-01', to: '2026-08-01' }, owner).ok);

// ================= an adjustment
check('it must balance and say why', /agree/.test(err(api('cons.adjSave', { year: '2026-27', title: 'x', lines: [{ line: 'goodwill', credit: 5000 }, { line: 'other_expenses', debit: 4000 }] }, acc))) && /title/.test(err(api('cons.adjSave', { year: '2026-27', title: '', lines: [{ line: 'goodwill', credit: 5000 }, { line: 'other_expenses', debit: 5000 }] }, acc))));
s = ok(api('cons.adjSave', { year: '2026-27', title: 'Goodwill impaired', carry: true, lines: [{ line: 'other_expenses', debit: 5000 }, { line: 'goodwill', credit: 5000 }] }, acc), 'as'); const aj = s.adjustments[0];
check('not before approval', ok(api('cons.get', {}, owner), 'g').pl.cur.profit === 81000); check('not by its maker', !api('cons.approve', { kind: 'adjustment', id: aj.id }, acc).ok);
ok(api('cons.approve', { kind: 'adjustment', id: aj.id, version: aj.version }, owner), 'ap'); g = ok(api('cons.get', {}, owner), 'g'); check('goodwill 25,000, profit 76,000, balanced', L('goodwill') === 25000 && g.pl.cur.profit === 76000 && g.diff === 0 && L('other_equity') === 1054002.19, [g.pl.cur.profit, L('other_equity')]);
s = ok(api('cons.stop', { kind: 'adjustment', id: aj.id, reason: 'redo' }, acc), 'st'); check('cancelled with a reason', !s.adjustments.length && !api('cons.stop', { kind: 'entity', id: e.id }, acc).ok);

// ================= other ways of taking it in
const re = o => { const x = ok(api('cons.setup', {}, acc), 's').entities[0]; const y = ok(api('cons.entitySave', Object.assign({}, base, { id: x.id, version: x.version }, o), acc), 're').entities[0]; ok(api('cons.approve', { kind: 'entity', id: y.id, version: y.version }, owner), 'ap'); g = ok(api('cons.get', {}, owner), 'g'); };
re({ method: 'proportionate', pct: 50, cost: 300000 }); check('by share of every line: half of B, goodwill 75,000, no minority', g.diff === 0 && L('goodwill') === 75000 && L('minority_interest') === 0 && P('other_expenses') === 10000, [g.diff, L('goodwill'), P('other_expenses')]);
re({ method: 'equity_method', pct: 30 }); check('an associate: 300,000 + 30 % of 74,994.52 in one line', g.diff === 0 && L('nc_investments') === 322498.36 && g.pl.cur.associates === 22498.36 && g.companies.length === 1 && g.associates.length === 1 && L('trade_receivables') === 4200, [L('nc_investments'), g.pl.cur.associates]);
re({ method: 'full', pct: 60, cost: 250000 }); check('cost below our share: capital reserve, no goodwill', g.diff === 0 && L('goodwill') === 0 && L('nc_investments') === 50000, [g.diff, L('goodwill'), L('nc_investments')]);
s = ok(api('cons.stop', { kind: 'entity', id: e.id, reason: 'sold' }, acc), 'st'); check('taken out', !ok(api('cons.get', {}, owner), 'g').ready);
check('nothing was posted', r2(across(() => Store.find('fin.journal_line', () => true)).reduce((x, l) => x + Number(l.debit) - Number(l.credit), 0)) === 0);
done();
