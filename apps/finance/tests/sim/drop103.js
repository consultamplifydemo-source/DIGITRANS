// Drop 10.3: trial balance, profit and loss, balance sheet, notes and cash flow. Figures worked by hand:
// Opening (cut-over 1 Apr 2026): bank 1,00,000; Sharma Traders owes OLD/1 ₹20,000 (due 9 Feb 2026); we owe Micro Fab (micro) MF/1
// ₹8,000 (due 1 Oct 2026); share capital 1,12,000. In the year: furniture bought 50,000; bank loan 40,000; cash sales 60,000; general
// expenses 15,000; depreciation 5,000; interest 2,000; income tax provided 9,000; Sharma pays 5,000.
// P&L: income 60,000 − expenses 22,000 = PBT 38,000 − tax 9,000 = profit 29,000.
// Balance sheet: bank 1,38,000 + receivables 15,000 + furniture 45,000 = 1,98,000 = capital 1,12,000 + profit 29,000 + loan 40,000
// + vendors 8,000 + tax provision 9,000.
// Cash flow: 38,000 + 5,000 + 2,000 + receivables 5,000 + provision 9,000 − tax 9,000 = 50,000; investing −50,000; financing
// 40,000 − 2,000 = 38,000; net 38,000 = 1,38,000 − 1,00,000.
// Last year (2025-26): bank 70,000, stock 90,000, general expenses 30,000 / sales 90,000, capital 1,00,000: profit 60,000.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || (r.error && r.error.message) || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const led = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];
const grp = n => Store.find('mdm.ledger_group', g => g.name === n)[0];
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const accU = Auth.user(acc);
let r;

check('dictionary dd-1.41: last year\'s balances; the statements right', DT.DD_VERSION === 'finance-1.0' && !!Config.table('fin.prior_balance'));
check('tiles: Accounts and the owner see Final statements; sales does not', tiles(acc).includes('finals') && tiles(acct).includes('finals') && tiles(owner).includes('finals') && !tiles(sales).includes('finals'));
check('sales cannot read the statements', !api('fs.get', {}, sales).ok);

// ================= set-up
const L = (code, name, g, line) => ok(api('coa.ledgerSave', Object.assign({ code, name, ledger_group_id: grp(g).id }, line ? { sch3_line: line } : {}), acc), code);
L('3000', 'Share capital', 'Capital and opening balances', 'share_capital');
L('1600', 'Furniture', 'Fixed assets');
L('5800', 'Depreciation', 'Indirect expenses', 'depreciation');
L('5810', 'Interest on loan', 'Indirect expenses', 'finance_costs');
L('5820', 'Income tax', 'Indirect expenses', 'tax_expense');
L('2600', 'Bank loan', 'Current liabilities', 'lt_borrowings');
L('2610', 'Provision for tax', 'Duties and taxes', 'st_provisions');
// Finance app: 5530 General expenses was seeded with the expense claims (left out: HR) and there is no stock ledger 1300; both are
// made here under the groups the full system's ledgers sit in, so the lines and figures are the same
L('5530', 'General expenses', 'Indirect expenses');
L('1310', 'Stock in hand (as counted)', 'Stock in hand');
const shar = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), sales), 'customer').party;
ok(api('parties.save', Object.assign(party({ name: 'Micro Fab', phone: '9847000401', customer: false, vendor: true }), { msme_category: 'micro', udyam_no: 'UDYAM-KL-07-0001234' }), pexec), 'micro');
ok(api('imports.run', { kind: 'opening_dues', rows: [
  { party: 'Sharma Traders', side: 'receivable', document_no: 'OLD/1', document_date: '10-01-2026', due_date: '09-02-2026', amount: '20000' },
  { party: 'Micro Fab', side: 'payable', document_no: 'MF/1', document_date: '01-09-2026', due_date: '01-10-2026', amount: '8000' }] }, sup), 'dues');
const fy = Store.find('mdm.fiscal_year', y => y.status === 'open')[0], cut = dtYmd_(dtDay_(fy.start_date));
ok(api('opening.save', { cutover: cut, lines: [{ ledger_id: led('1210').id, debit: 100000 }, { ledger_id: led('3000').id, credit: 112000 }] }, acc), 'opening');
const jv = (date, dr, cr, amt) => Tx.run('t', accU, tx => Ledger.post(tx, accU, { voucherType: 'journal', date: dtDay_(date), sourceTable: 'test', sourceId: Utilities.getUuid(), module: 'C1', narration: 'Test',
  lines: [{ ledger_id: led(dr).id, debit: amt }, { ledger_id: led(cr).id, credit: amt }] }));
jv('2026-04-10', '1600', '1210', 50000);
jv('2026-05-01', '1210', '2600', 40000);
jv('2026-06-01', '1210', '4100', 60000);
jv('2026-07-01', '5530', '1210', 15000);
jv('2026-08-01', '5800', '1600', 5000);
jv('2026-09-01', '5810', '1210', 2000);
jv('2026-10-01', '5820', '2610', 9000);
ok(api('receipts.create', { partyId: shar.id, amount: 5000, mode: 'neft_rtgs', instrument_no: 'UTR-9' }, acc), 'receipt');

// ================= trial balance
let fs = ok(api('fs.get', {}, acct), 'fs');
const tb = code => fs.tb.rows.find(x => x.code === code) || {};
check('the year to date, from 1 April', fs.from === cut && fs.to === dtYmd_(dtDay_()));
check('trial balance: debits 2,29,000 = credits 2,29,000', fs.tb.totals.dr === 229000 && fs.tb.totals.cr === 229000 && fs.tb.diff === 0, fs.tb.totals);
check('bank: opening 1,00,000, in 1,05,000, out 67,000, closing 1,38,000', tb('1210').opening === 100000 && tb('1210').debit === 105000 && tb('1210').credit === 67000 && tb('1210').closing === 138000, tb('1210'));
check('the opening balances ledger is nil and not listed', !fs.tb.rows.some(x => x.code === '3100'));

// ================= profit and loss
const pll = (list, ln) => (list.find(x => x.line === ln) || {});
check('P&L: revenue 60,000; other expenses 15,000, depreciation 5,000, finance costs 2,000', pll(fs.pl.income, 'revenue_operations').cur === 60000 && pll(fs.pl.expenses, 'other_expenses').cur === 15000 &&
  pll(fs.pl.expenses, 'depreciation').cur === 5000 && pll(fs.pl.expenses, 'finance_costs').cur === 2000, fs.pl);
check('PBT 38,000, tax 9,000, profit 29,000', fs.pl.cur.pbt === 38000 && fs.pl.cur.tax === 9000 && fs.pl.cur.profit === 29000, fs.pl.cur);
check('no last year yet', !fs.prior.has && fs.prior.label === '2025-26' && fs.pl.prev === null);

// ================= balance sheet
const bsl = (side, ln) => { let f = null; fs.bs.sides.find(s => s.side === side).parts.forEach(p => p.lines.forEach(x => { if (x.line === ln) f = x; })); return f || {}; };
check('assets 1,98,000: furniture 45,000, receivables 15,000, cash 1,38,000', fs.bs.sides[1].cur === 198000 && bsl('assets', 'ppe').cur === 45000 && bsl('assets', 'trade_receivables').cur === 15000 && bsl('assets', 'cash_bank').cur === 138000, fs.bs.sides[1]);
check('equity and liabilities 1,98,000: capital 1,12,000, other equity (profit) 29,000, loan 40,000, payables 8,000, provision 9,000', fs.bs.sides[0].cur === 198000 && bsl('eq_liab', 'share_capital').cur === 112000 &&
  bsl('eq_liab', 'other_equity').cur === 29000 && bsl('eq_liab', 'lt_borrowings').cur === 40000 && bsl('eq_liab', 'trade_payables').cur === 8000 && bsl('eq_liab', 'st_provisions').cur === 9000 && fs.bs.diff === 0, fs.bs.sides[0]);
check('the profit so far is shown inside other equity in its note', fs.bs.profitYtd === 29000 && fs.notes.find(n => n.line === 'other_equity').rows.some(r => r.name === 'profit' && r.cur === 29000));
check('each line with a figure has a numbered note listing its ledgers', bsl('assets', 'cash_bank').note > 0 && fs.notes.find(n => n.no === bsl('assets', 'cash_bank').note).rows.some(r => r.code === '1210' && r.cur === 138000));

// ================= cash flow
const cf = fs.cf, wcl = ln => (cf.wc.find(x => x.line === ln) || {}).amount;
check('operating: PBT 38,000 + depreciation 5,000 + finance costs 2,000 + receivables 5,000 + provision 9,000 − tax 9,000 = 50,000', cf.pbt === 38000 && cf.dep === 5000 && cf.fin === 2000 && wcl('trade_receivables') === 5000 && wcl('st_provisions') === 9000 && cf.tax === 9000 && cf.operating === 50000, cf);
check('investing −50,000 (furniture); financing 40,000 − 2,000 = 38,000', cf.investingTotal === -50000 && cf.financingTotal === 38000, cf);
check('net 38,000 = cash 1,38,000 − 1,00,000, nothing unexplained', cf.net === 38000 && cf.open === 100000 && cf.close === 138000 && cf.unexplained === 0, cf);

// ================= a quarter: July to September
fs = ok(api('fs.get', { from: '2026-07-01', to: '2026-09-30' }, acct), 'q2');
check('July–September: expenses 22,000, loss 22,000', fs.pl.cur.expenses === 22000 && fs.pl.cur.profit === -22000);
check('…cash 1,50,000 to 1,33,000: operating −15,000, investing 0, financing −2,000', fs.cf.open === 150000 && fs.cf.close === 133000 && fs.cf.operating === -15000 && fs.cf.investingTotal === 0 && fs.cf.financingTotal === -2000 && fs.cf.unexplained === 0, fs.cf);
check('…the balance sheet on 30 September balances, with the profit so far 60,000 − 22,000 = 38,000 (tax comes in October)', fs.bs.diff === 0 && fs.tb.diff === 0 && fs.bs.profitYtd === 38000, fs.bs.profitYtd);
check('…receivables ageing as on 30 September: OLD/1 ₹20,000 at 6 months to 1 year (233 days past due)', fs.ageing.receivable.rows[0].b['6m1y'] === 20000, fs.ageing.receivable);
check('…payables: MF/1 ₹8,000 of a micro enterprise not yet due', fs.ageing.payable.rows.find(x => x.kind === 'msme').b.not_due === 8000, fs.ageing.payable);
r = api('fs.get', { from: '2025-07-01', to: '2026-09-30' }, acct);
check('dates across two financial years are refused', !r.ok && /one financial year/.test(err(r)), err(r));

// ================= ageing today
fs = ok(api('fs.get', {}, acc), 'today');
check('receivables today: ₹15,000 at 6 months to 1 year (Schedule III buckets)', fs.ageing.receivable.rows[0].b['6m1y'] === 15000 && fs.ageing.receivable.buckets.join(',') === 'not_due,lt6m,6m1y,1y2y,2y3y,gt3y');
check('payables today: micro and small ₹8,000 less than 1 year past due; others nil', fs.ageing.payable.rows.find(x => x.kind === 'msme').b.lt1y === 8000 && fs.ageing.payable.rows.find(x => x.kind === 'others').total === 0);

// ================= last year
let pr = ok(api('fs.prior', {}, acc), 'prior');
check('last year is 2025-26 to 31 March 2026, a box per ledger', pr.label === '2025-26' && pr.end === '2026-03-31' && pr.rows.some(x => x.code === '1210') && pr.canEdit);
const P = (code, side, amt) => ({ ledger_id: led(code).id, [side]: amt });
r = api('fs.priorSave', { lines: [P('1210', 'debit', 70000), P('4100', 'credit', 90000)] }, acc);
check('it must balance', !r.ok && /differ by ₹20000/.test(err(r)), err(r));
check('sales cannot enter last year\'s figures', !api('fs.priorSave', { lines: [] }, sales).ok);
pr = ok(api('fs.priorSave', { lines: [P('1210', 'debit', 70000), P('1310', 'debit', 90000), P('5530', 'debit', 30000), P('4100', 'credit', 90000), P('3000', 'credit', 100000)] }, acc), 'prior save');
check('saved: five ledgers', Store.find('fin.prior_balance', x => !x.deleted_at).length === 5);
fs = ok(api('fs.get', {}, acc), 'with prior');
check('last year\'s P&L: revenue 90,000, other expenses 30,000, profit 60,000', fs.prior.has && pll(fs.pl.income, 'revenue_operations').prev === 90000 && pll(fs.pl.expenses, 'other_expenses').prev === 30000 && fs.pl.prev.profit === 60000, fs.pl.prev);
check('last year\'s balance sheet: 1,60,000 both sides; inventories 90,000; other equity 60,000 (the profit)', fs.bs.sides[1].prev === 160000 && fs.bs.sides[0].prev === 160000 && bsl('assets', 'inventories').prev === 90000 && bsl('eq_liab', 'other_equity').prev === 60000 && fs.bs.diffPrev === 0);
check('this year\'s figures are unchanged', fs.pl.cur.profit === 29000 && fs.bs.sides[1].cur === 198000);
pr = ok(api('fs.priorSave', { lines: [P('1210', 'debit', 70000), P('1310', 'debit', 90000), P('5530', 'debit', 30000), P('4100', 'credit', 90000), P('3000', 'credit', 100000)] }, acc), 'same again');
check('saving the same again changes nothing', Store.find('fin.prior_balance', x => !x.deleted_at).length === 5);
ok(api('fs.priorSave', { lines: [P('1210', 'debit', 160000), P('3000', 'credit', 160000)] }, acc), 'smaller');
check('a ledger left out is taken off', Store.find('fin.prior_balance', x => !x.deleted_at).length === 2);

// ================= a ledger with no line
L('1700', 'Security deposits', 'Assets');
jv('2026-10-20', '1700', '1210', 1000);
fs = ok(api('fs.get', {}, acc), 'unmapped');
check('a ledger under a main group with no line is shown under other current assets and listed', fs.unmapped.some(x => x.code === '1700') && bsl('assets', 'other_current_assets').cur === 1000 && fs.bs.diff === 0);

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
