// Drop 11.3: investments and loans given, on 24 Nov 2026. Figures worked by hand:
// Deposit 100,000 at 8% compounded quarterly from 1 Apr: to 30 Jun 2,000; to 30 Sep 4,040; to 31 Oct 104,040 × (1 + 8% × 31 ÷ 365) − 100,000 = 4,746.90.
//   TDS 400 kept (no cash); broken on 10 Nov for 100,000 + 3,000: received 3,400 in all, booked 4,040, so 640 is taken back.
// Fund: 1,000 at 100 + 50 and 500 at 120 = 160,050 (106.70 each). 600 sold at 130 less 100: cost 64,020, gain 13,880; first bought: 60,030, gain 17,870.
//   900 left cost 96,030: at 90 worth 81,000, fall 15,030; at 110 taken back; at 100 fall 6,030; all sold at 100: loss 6,030, the provision goes.
// Old shares: 100 for 50,000 bought 10 Jan 2023. At 300 nothing; not temporary: 20,000. Bonus 100; 100 sold at 400: cost 25,000, gain 15,000; first bought 50,000: −10,000, long.
// Bond 50,000 at 9% half-yearly from 1 Jul: to 30 Sep 92 days = 1,134.25.
// Loan given 200,000 at 12% on demand from 1 Jun: 30 days = 1,972.60, TDS 197 kept: bank 1,775.60; 50,000 written off.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
shift = new Real('2026-11-24T10:00:00+05:30').getTime() - Real.now();
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']), owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']), exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const co = Store.all('mdm.company')[0].id, r2 = n => Math.round(n * 100) / 100, LS = k => Config.setting(co, 'ledger.' + k, '');
const bal = id => r2(Store.find('fin.journal_line', l => l.ledger_id === id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)), B = k => bal(LS(k));
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
let r;
check('dictionary dd-1.50 and seed step 50', DT.DD_VERSION === 'finance-1.1' && ['fin.investment', 'fin.investment_txn'].every(t => !!Config.table(t)) && ['inv_deposits', 'inv_funds', 'inv_shares', 'inv_other', 'inv_prov_current', 'inv_gain', 'inv_loss', 'inv_fall', 'interest_receivable', 'interest_income', 'dividend_income', 'loan_written_off'].every(k => !!LS(k)));
check('tiles', tiles(acct).includes('investments') && tiles(owner).includes('investments') && !tiles(exec).includes('investments') && !api('inv.list', {}, exec).ok);
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
check('no voucher posts to an investment ledger', !api('vouchers.save', { kind: 'payment', voucher_date: '2026-06-01', narration: 'x', bank_account_id: bank.id, lines: [{ ledger_id: LS('inv_funds'), amount: 10 }] }, acct).ok);
const N = o => ok(api('inv.save', Object.assign({ issuer: 'X', bankAccountId: bank.id }, o), acct), 'save'), OK = x => ok(api('inv.approve', { id: x.id, version: x.version }, owner), 'approve'), make = o => OK(N(o));
const E = (id, o) => api('inv.txnSave', Object.assign({ invId: id, reference: 'R1' }, o), acct), P = id => { const t = Store.find('fin.investment_txn', x => x.investment_id === id && x.status === 'draft')[0]; return api('inv.txnPost', { id: t.id, version: t.version }, acc); }, EP = (id, o, w) => { ok(E(id, o), w || 'entry'); return ok(P(id), (w || 'entry') + ' post'); };

// ================= a deposit
check('what is missing is said', /rate/.test(err(api('inv.save', { name: 'D', kind: 'fixed_deposit', issuer: 'SBI', rate: 0, maturity: '2027-04-01' }, acct))) && /maturity/.test(err(api('inv.save', { name: 'D', kind: 'fixed_deposit', issuer: 'SBI', rate: 8 }, acct))));
check('a bond says how often it pays', /payout/.test(err(api('inv.save', { name: 'B', kind: 'bonds', issuer: 'X', rate: 8, payout: 'at_maturity' }, acct))));
let d = N({ name: 'SBI deposit', kind: 'fixed_deposit', issuer: 'SBI', rate: 8, payout: 'at_maturity', maturity: '2027-04-01', folio: 'FD1' });
check('a draft; Accounts does not approve', d.status === 'draft' && /^IV\//.test(d.no) && !api('inv.approve', { id: d.id }, acc).ok);
check('nothing before approval', !E(d.id, { kind: 'buy', date: '2026-04-01', amount: 100000 }).ok); d = OK(d);
check('the bank reference is needed, not after it matures', /reference/.test(err(E(d.id, { kind: 'buy', date: '2026-04-01', amount: 100000, reference: '' }))) && /future|matures/.test(err(E(d.id, { kind: 'buy', date: '2027-04-02', amount: 1 }))));
ok(E(d.id, { kind: 'buy', date: '2026-04-01', amount: 100000 }), 'buy'); check('who raised it does not post', !api('inv.txnPost', { id: Store.find('fin.investment_txn', x => x.status === 'draft')[0].id }, acct).ok && !E(d.id, { kind: 'buy', date: '2026-04-01', amount: 1 }).ok);
d = ok(P(d.id), 'p'); check('bought: bank −100,000', d.status === 'active' && d.cost === 100000 && B('inv_deposits') === 100000 && bal(bank.ledger_id) === -100000);
check('a deposit is made once', !E(d.id, { kind: 'buy', date: '2026-05-01', amount: 100 }).ok && !d.canBuy);
const I = to => ok(api('inv.interest', { to }, acct), 'i').rows.find(x => x.id === d.id).amount;
check('interest compounds each quarter', I('2026-06-30') === 2000 && I('2026-09-30') === 4040 && I('2026-10-31') === 4746.9, [I('2026-06-30'), I('2026-09-30'), I('2026-10-31')]);
ok(api('inv.interestSave', { to: '2026-09-30' }, acct), 'is'); check('not posted by who booked it', !api('inv.postAll', {}, acct).ok); ok(api('inv.postAll', {}, acc), 'pa');
check('booked 4,040', B('interest_receivable') === 4040 && B('interest_income') === -4040 && I('2026-09-30') === 0);
d = EP(d.id, { kind: 'income', date: '2026-10-05', interest: 400, tdsKept: 400, reference: '' }, 'tds'); check('TDS kept, no cash', B('tds_receivable') === 400 && B('interest_receivable') === 3640 && bal(bank.ledger_id) === -100000);
d = EP(d.id, { kind: 'sell', date: '2026-11-10', amount: 100000, interest: 3000 }, 'break'); check('broken early: 640 taken back, nothing left', d.status === 'closed' && d.cost === 0 && B('interest_receivable') === 0 && B('interest_income') === -3400 && B('inv_deposits') === 0 && bal(bank.ledger_id) === 3000 && B('inv_gain') === 0);
d = ok(api('inv.undo', { id: d.lastTxn.id, version: d.lastTxn.version, reason: 'test' }, acc), 'undo'); check('undone: it is there again', d.status === 'active' && d.cost === 100000 && B('interest_receivable') === 3640 && B('interest_income') === -4040);
check('undo needs a reason and a poster', !api('inv.undo', { id: d.lastTxn.id }, acc).ok && !api('inv.undo', { id: d.lastTxn.id, reason: 'x' }, acct).ok);

// ================= a fund
let f = make({ name: 'Bluechip fund', kind: 'mutual_fund', issuer: 'AMC', isCurrent: true });
check('units are needed', /units/.test(err(E(f.id, { kind: 'buy', date: '2026-05-01', amount: 100000 }))));
EP(f.id, { kind: 'buy', date: '2026-05-01', units: 1000, amount: 100000, charges: 50 }); f = EP(f.id, { kind: 'buy', date: '2026-07-01', units: 500, amount: 60000 });
check('1,500 units at cost 160,050', f.units === 1500 && f.cost === 160050 && B('inv_funds') === 160050);
check('not more than held', /Held/.test(err(E(f.id, { kind: 'sell', date: '2026-09-01', units: 1501, amount: 1 }))));
check('in date order', /Not before/.test(err(E(f.id, { kind: 'sell', date: '2026-06-01', units: 1, amount: 1 }))));
f = EP(f.id, { kind: 'sell', date: '2026-09-01', units: 600, amount: 78000, charges: 100 }); check('sold at the average cost: gain 13,880', f.cost === 96030 && B('inv_gain') === -13880);
let g = ok(api('inv.gains', { year: '2026-27' }, acct), 'g').rows; check('for tax, first bought first sold: gain 17,870, short', g.length === 1 && g[0].cost === 60030 && g[0].got === 77900 && g[0].gain === 17870 && !g[0].long && g[0].bought === '2026-05-01', g);
f = EP(f.id, { kind: 'dividend', date: '2026-09-10', amount: 1000, tdsKept: 100 }); check('dividend with TDS', B('dividend_income') === -1000 && B('tds_receivable') === 500);
f = EP(f.id, { kind: 'price', date: '2026-09-30', price: 90 }); check('current: a fall of 15,030 is booked', f.provision === 15030 && B('inv_fall') === 15030 && B('inv_prov_current') === -15030 && f.value === 81000);
f = EP(f.id, { kind: 'price', date: '2026-10-15', price: 110 }); check('taken back, never above cost', f.provision === 0 && B('inv_fall') === 0);
f = EP(f.id, { kind: 'price', date: '2026-10-31', price: 100 }); check('a fall of 6,030', f.provision === 6030);

// ================= balance sheet and cash flow with what is held
let fs = ok(api('fs.get', { from: '2026-04-01', to: '2026-10-31' }, acct), 'fs'); const line = k => { let v = 0; fs.bs.sides.forEach(s => s.parts.forEach(q => q.lines.forEach(l => { if (l.line === k) v = l.cur; }))); return v; };
check('current investments: the fund less the fall, the deposit maturing within a year', line('current_investments') === 96030 - 6030 + 100000 && line('nc_investments') === 0, [line('current_investments'), line('nc_investments')]);
check('balances; the cash flow explains the cash', Math.abs(fs.bs.diff) < 0.01 && Math.abs(fs.cf.unexplained) < 0.01 && fs.cf.investingTotal === r2(-100000 - 160050 + 77900), [fs.bs.diff, fs.cf.unexplained, fs.cf.investingTotal]);
f = EP(f.id, { kind: 'sell', date: '2026-11-02', units: 900, amount: 90000 }); check('all sold at 100: loss 6,030, the provision goes', f.status === 'closed' && B('inv_loss') === 6030 && B('inv_fall') === 0 && B('inv_prov_current') === 0 && B('inv_funds') === 0);

// ================= shares already had
let s = make({ name: 'Old shares', kind: 'quoted_shares', issuer: 'Listed Ltd', isOpening: true, openingDate: '2026-04-01', boughtOn: '2023-01-10', openingUnits: 100, openingCost: 50000 });
check('starts at once, nothing posted; the ledger is compared', s.status === 'active' && s.cost === 50000 && B('inv_shares') === 0 && ok(api('inv.list', {}, acct), 'l').diff.some(x => x.diff === -50000));
s = EP(s.id, { kind: 'price', date: '2026-06-30', price: 300 }); check('long-term: a temporary fall is not booked', s.provision === 0 && s.value === 30000);
s = EP(s.id, { kind: 'price', date: '2026-07-31', price: 300, permanent: true }); check('not temporary: 20,000', s.provision === 20000 && B('inv_prov_long') === -20000);
s = EP(s.id, { kind: 'bonus_units', date: '2026-08-01', units: 100, reference: '' }); check('bonus: 200 units, the same cost', s.units === 200 && s.cost === 50000);
s = EP(s.id, { kind: 'sell', date: '2026-08-20', units: 100, amount: 40000 }); check('half sold: gain 15,000 in the books', B('inv_gain') === -28880 && s.cost === 25000 && s.provision === 10000);
g = ok(api('inv.gains', { year: '2026-27' }, acct), 'g').rows.find(x => x.name === 'Old shares'); check('for tax: the old ones first, a long-term loss of 10,000', g.gain === -10000 && g.long === true && g.bought === '2023-01-10', g);

// ================= a bond
let b = make({ name: 'Power bond', kind: 'bonds', issuer: 'PFC', rate: 9, payout: 'half_yearly', maturity: '2030-07-01' }); b = EP(b.id, { kind: 'buy', date: '2026-07-01', units: 50, amount: 50000 });
check('92 days to 30 September: 1,134.25', ok(api('inv.interest', { to: '2026-09-30' }, acct), 'i').rows.find(x => x.id === b.id).amount === 1134.25);
b = EP(b.id, { kind: 'income', date: '2026-10-01', interest: 1134.25, interestTo: '2026-10-01', tdsKept: 113 }, 'coupon'); check('received before it was booked: booked with it', b.receivable === 0 && Store.find('fin.investment_txn', t => t.investment_id === b.id && t.kind === 'income')[0].booked === 1134.25);
check('from then by days', ok(api('inv.interest', { to: '2026-10-31' }, acct), 'i').rows.find(x => x.id === b.id).amount === r2(50000 * .09 * 31 / 365));
check('long-term in the balance sheet', (() => { fs = ok(api('fs.get', { from: '2026-04-01', to: '2026-11-24' }, acct), 'fs'); return line('nc_investments') === 50000 + (25000 - 50000) - 10000 && Math.abs(fs.bs.diff) < 0.01; })(), line('nc_investments'));

// ================= a loan given
const cust = ok(api('parties.save', party({ name: 'Sister Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), exec), 'c').party;
check('kinds of its own', /kind/.test(err(api('bor.save', { side: 'given', name: 'L', lender: 'S', kind: 'term_loan', amount: 1, method: 'on_demand', rate: 12 }, acct))));
let l = ok(api('bor.save', { side: 'given', name: 'Sister loan', lender: 'Sister Traders', partyId: cust.id, kind: 'group_loan', amount: 200000, method: 'on_demand', rate: 12, bankAccountId: bank.id }, acct), 'l'); l = ok(api('bor.approve', { id: l.id, version: l.version }, owner), 'a');
check('its ledger is an asset', Store.get('mdm.ledger', l.ledgerId).sch3_line === 'lt_loans_advances' && l.side === 'given' && ok(api('bor.list', { side: 'given' }, acct), 'g').loans.length === 1 && ok(api('bor.list', {}, acct), 't').loans.length === 0);
const LE = o => api('bor.txnSave', Object.assign({ loanId: l.id, reference: 'G1' }, o), acct), LP = () => { const t = Store.find('fin.borrowing_txn', x => x.borrowing_id === l.id && x.status === 'draft')[0]; return ok(api('bor.txnPost', { id: t.id, version: t.version }, acc), 'lp'); }, cash0 = bal(bank.ledger_id);
ok(LE({ kind: 'drawdown', date: '2026-06-01', principal: 200000, charges: 1000 }), 'give'); l = LP(); check('given: bank −199,000, the fee is income', bal(l.ledgerId) === 200000 && bal(bank.ledger_id) === cash0 - 199000 && B('loan_fees') === -1000 && l.owed === 200000 && l.diff === 0);
check('interest 1,972.60', ok(api('bor.interest', { side: 'given', to: '2026-06-30' }, acct), 'i').rows[0].amount === 1972.6);
ok(api('bor.interestSave', { side: 'given', to: '2026-06-30' }, acct), 'is'); const ir0 = B('interest_receivable'); ok(api('bor.postAll', { side: 'given' }, acc), 'pa'); check('to receive', r2(B('interest_receivable') - ir0) === 1972.6);
check('TDS not more than the interest', /tdsKept/.test(err(LE({ kind: 'repayment', date: '2026-07-01', principal: 0, interest: 100, tdsKept: 101 }))));
const c1 = bal(bank.ledger_id); ok(LE({ kind: 'repayment', date: '2026-07-01', principal: 0, interest: 1972.6, interestTo: '2026-07-01', tdsKept: 197 }), 'in'); l = LP(); check('received less TDS 197', r2(bal(bank.ledger_id) - c1) === 1775.6 && l.accrued === 0);
check('a write-off says why', /note/.test(err(LE({ kind: 'write_off', date: '2026-08-01', principal: 50000 }))));
ok(LE({ kind: 'write_off', date: '2026-08-01', principal: 50000, note: 'Settled' }), 'wo'); l = LP(); check('written off', l.owed === 150000 && B('loan_written_off') === 50000);
check('a loan taken is not written off here', !api('bor.txnSave', { loanId: 'x', kind: 'write_off' }, acct).ok);
fs = ok(api('fs.get', { from: '2026-04-01', to: '2026-11-24' }, acct), 'fs'); check('on demand: short-term loans and advances', line('st_loans_advances') >= 150000 && line('lt_loans_advances') === 0);

// ================= TDS kept back, matched with the tax statement
let td = ok(api('tdsr.get', { year: '2026-27' }, acct), 'td').ours; check('in TDS kept back from us: the loan, the deposit, the dividend and the bond', td.onlyBooks.length === 4 && td.books === 197 + 400 + 100 + 113, td.onlyBooks);
Tx._raw('fin.tds_credit', [{ company_id: co, fiscal_year: '2026-27', tan: 'MUMA12345B', deductor: 'Sister Traders', section: '393', txn_date: new Date(2026, 6, 1), amount_paid: 1972.6, tds: 197, party_id: '', line_key: 'k1', receipt_id: '' }]); Store.forget('fin.tds_credit');
const c = Store.find('fin.tds_credit', () => true)[0], item = td.onlyBooks.find(x => x.tds === 197); td = ok(api('tdsr.link', { year: '2026-27', id: c.id, version: c.version, receiptId: item.id }, acct), 'link').ours;
check('matched', td.matched.length === 1 && td.matched[0].receipt.tds === 197 && td.onlyBooks.length === 3 && Store.find('fin.borrowing_txn', t => t.tds_credit_id === c.id).length === 1);
td = ok(api('tdsr.unlink', { year: '2026-27', id: c.id, version: Store.get('fin.tds_credit', c.id).version }, acct), 'un').ours; check('and undone', td.onlyBooks.length === 4);

// ================= checks, audit, reminders
check('month end asks for the interest', ok(api('pe.month', { period: '2026-10' }, acct), 'm').checks.some(x => x.key === 'c_invest'));
const lg = ok(api('au.notes', { year: '2026-27', form: 'caro' }, acct), 'au').topics.find(t => t.topic === 'c_loans'); check('audit: loans given', lg.figures.some(x => /Sister.*given/.test(x.label) && x.value === 200000));
const pk = ok(api('au.pack', { year: '2026-27' }, owner), 'pack').sheets.map(x => x.name); check('audit pack sheets', ['Loans given', 'Investments', 'Investment gains'].every(x => pk.includes(x)), pk);
const x = N({ name: 'Maybe', kind: 'mutual_fund', issuer: 'AMC' }); ok(api('inv.cancel', { id: x.id, version: x.version, reason: 'no' }, acct), 'cancel'); check('cancelled before it starts; not after', !ok(api('inv.list', {}, acct), 'l').rows.some(z => z.id === x.id) && !api('inv.cancel', { id: s.id, reason: 'x' }, acct).ok);
Store._memo = {}; shift = new Real('2027-03-20T10:00:00+05:30').getTime() - Real.now(); Store.scope(co); let n = dtInvNightly_(Jobs.sysUser(co)); Store.scope(null); check('told before the deposit matures, once', n === 1 && Store.find('wf.notification', z => /SBI deposit.*matures/.test(z.body)).length >= 1); Store._memo = {}; Store.scope(co); check('not again', dtInvNightly_(Jobs.sysUser(co)) === 0); Store.scope(null); shift = new Real('2026-11-24T10:00:00+05:30').getTime() - Real.now(); Store._memo = {};
check('debits = credits', r2(Store.find('fin.journal_line', () => true).reduce((a, z) => a + Number(z.debit) - Number(z.credit), 0)) === 0);
done();
