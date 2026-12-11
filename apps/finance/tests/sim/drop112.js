// Drop 11.2: loans taken, on 24 Nov 2026. Figures worked by hand:
// Term loan 600,000 at 12% a year, 12 monthly instalments from 1 Jul 2026, received 1 Jun 2026 less charges 6,000: bank 594,000.
//   EMI 600,000 × 1% ÷ (1 − 1.01^-12) = 53,309.27 → 53,310. First: interest 6,000, principal 47,310, owed 552,690.
//   Second (1 Aug): interest 5,526.90, principal 47,783.10, owed 504,906.90.
// Interest to 30 Jun: 600,000 × 12% × 30 ÷ 365 = 5,917.81. Paid 6,000 on 1 Jul: 82.19 more is booked with it.
// To 31 Jul: 552,690 × 12% × 31 ÷ 365 = 5,632.90 (from 1 Jul).
// Paid early 100,000 on 1 Aug after the second instalment: owed 404,906.90; keeping the instalment 53,310: 10 left become 8 (7 full and the rest).
// Director's loan 300,000 at 10% on demand, TDS 10% above 10,000 a year: 1 Jul to 31 Oct, 123 days: 10,109.59, TDS 1,011 → owed 9,098.59.
// Old vehicle loan: 200,000 owed on 1 Apr, 9%, 20 left of equal principal 10,000, next 5 Apr; interest from 5 Mar, 1,400 owed at 31 Mar.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = ymd => { shift = new Real(ymd + 'T10:00:00+05:30').getTime() - Real.now(); };
at('2026-11-24');
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']), owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']), exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']), smgr = addUser(dt, 'Suma Stores', 'suma@demo.in', ['STORE_MGR']), cashier = addUser(dt, 'Cini Cashier', 'cini@demo.in', ['CASHIER']);
const co = Store.all('mdm.company')[0].id, r2 = n => Math.round(n * 100) / 100, LS = k => Config.setting(co, k, '');
const bal = id => r2(Store.find('fin.journal_line', l => l.ledger_id === id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const set = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, dt), 'set ' + key); };
let r;
check('dictionary dd-1.49 and seed step 49', DT.DD_VERSION === 'finance-1.0' && ['fin.borrowing', 'fin.borrowing_due', 'fin.borrowing_txn'].every(t => !!Config.table(t)) && ['ledger.loan_accrued', 'ledger.loan_interest', 'ledger.loan_charges'].every(k => !!LS(k)) && Store.find('mdm.ledger_group', g => g.name === 'Loans and borrowings')[0].sch3_line === 'lt_borrowings');
check('TDS on interest, once', Store.find('mdm.tax_code', t => t.old_section === '194A').length === 1 && Number(Store.find('mdm.tax_code', t => t.old_section === '194A')[0].threshold_annual) === 10000);
check('Accounts and the owner; not the cashier or sales', tiles(acct).includes('borrowings') && tiles(owner).includes('borrowings') && !tiles(cashier).includes('borrowings') && !api('bor.list', {}, exec).ok);
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0], cash = Store.find('mdm.bank_account', b => b.account_kind === 'cash')[0];

// ================= the loan
const base = { name: 'Machine loan', kind: 'term_loan', lender: 'State Bank', bankAccountId: bank.id, sanctionRef: 'SB/77', amount: 600000, method: 'emi', every: 1, instalments: 12, rate: 12, rateType: 'floating_rate', firstDue: '2026-07-01' };
check('what is missing is said', /name/.test(err(api('bor.save', Object.assign({}, base, { name: '' }), acct))) && /instalments/.test(err(api('bor.save', Object.assign({}, base, { instalments: 0 }), acct))) && /firstDue/.test(err(api('bor.save', Object.assign({}, base, { firstDue: '' }), acct))));
check('an instalment below the interest is refused', /does not cover/.test(err(api('bor.save', Object.assign({}, base, { emi: 5000 }), acct))));
check('TDS needs the lender as a party', /partyId/.test(err(api('bor.save', Object.assign({}, base, { tdsCodeId: Store.find('mdm.tax_code', t => t.old_section === '194A')[0].id }), acct))));
r = ok(api('bor.preview', base, acct), 'preview').rows;
check('instalments: 53,310, the last clears it', r.length === 12 && r[0].interest === 6000 && r[0].principal === 47310 && r[1].interest === 5526.9 && r[1].balance === 504906.9 && r[11].balance === 0 && r[11].total < 53310, r[11]);
let b = ok(api('bor.save', base, acct), 'save');
check('a draft with its number; the owner is told', b.status === 'draft' && /^LN\//.test(b.no) && Store.find('wf.notification', n => /waits for your approval/.test(n.body) && /State Bank/.test(n.body)).length >= 1);
check('Accounts does not approve', !api('bor.approve', { id: b.id, version: b.version }, acc).ok && !api('bor.approve', { id: b.id }, acct).ok);
check('nothing is received before approval', !api('bor.txnSave', { loanId: b.id, kind: 'drawdown', date: '2026-06-01', principal: 600000, reference: 'x' }, acct).ok);
b = ok(api('bor.approve', { id: b.id, version: b.version }, owner), 'approve');
const led = b.ledgerId;
check('approved with its own ledger, which takes no vouchers', b.status === 'approved' && Store.get('mdm.ledger', led).name === 'Loan: Machine loan' && !api('vouchers.save', { kind: 'receipt', voucher_date: '2026-06-01', narration: 'x', bank_account_id: bank.id, lines: [{ ledger_id: led, amount: 10 }] }, acct).ok);
const E = (o, tok) => api('bor.txnSave', Object.assign({ loanId: b.id, reference: 'UTR1' }, o), tok || acct), draft = id => Store.find('fin.borrowing_txn', t => t.borrowing_id === (id || b.id) && t.status === 'draft')[0], P = (id, tok) => { const t = draft(id); return api('bor.txnPost', { id: t.id, version: t.version }, tok || acc); };
check('not more than the loan', /left/.test(err(E({ kind: 'drawdown', date: '2026-06-01', principal: 600001 }))));
check('not in the future', /future/.test(err(E({ kind: 'drawdown', date: '2026-12-01', principal: 600000 }))));
check('not in cash', /185/.test(err(E({ kind: 'drawdown', date: '2026-06-01', principal: 600000, bankAccountId: cash.id }))));
check('the bank reference is needed', /reference/.test(err(E({ kind: 'drawdown', date: '2026-06-01', principal: 600000, reference: '' }))));
ok(E({ kind: 'drawdown', date: '2026-06-01', principal: 600000, charges: 6000 }), 'draw');
check('one entry at a time', !E({ kind: 'drawdown', date: '2026-06-01', principal: 1 }).ok);
check('who raised it does not post', !P(b.id, acct).ok);
r = ok(P(), 'post');
check('received: bank 594,000, charges 6,000, owed 600,000', r.status === 'active' && r.owed === 600000 && bal(led) === -600000 && bal(LS('ledger.loan_charges')) === 6000 && bal(bank.ledger_id) === 594000 && r.diff === 0);
check('its twelve instalments', r.dues.length === 12 && r.next.date === '2026-07-01' && r.next.total === 53310 && r.next.interest === 6000, r.next);

// ================= interest
let x = ok(api('bor.interest', { to: '2026-06-30' }, acct), 'int'); check('interest to 30 June', x.rows[0].amount === 5917.81, x.rows);
check('not up to the future', !api('bor.interest', { to: '2026-12-31' }, acct).ok);
ok(api('bor.interestSave', { to: '2026-06-30' }, acct), 'intsave');
check('waiting to be posted; not worked out twice', ok(api('bor.list', {}, acct), 'l').waiting.length === 1 && !api('bor.interestSave', { to: '2026-06-30' }, acct).ok);
check('who raised them cannot post all', !api('bor.postAll', {}, acct).ok);
ok(api('bor.postAll', {}, acc), 'postall');
check('booked', bal(LS('ledger.loan_interest')) === 5917.81 && bal(LS('ledger.loan_accrued')) === -5917.81 && ok(api('bor.interest', { to: '2026-06-30' }, acct), 'i').rows[0].amount === 0);

// ================= instalments
check('not before the last entry', /Not before/.test(err(E({ kind: 'repayment', date: '2026-06-15', principal: 47310, interest: 6000 }))));
check('not more principal than owed', /owed/.test(err(E({ kind: 'repayment', date: '2026-07-01', principal: 700000, interest: 6000 }))));
ok(E({ kind: 'repayment', date: '2026-07-01', principal: 47310, interest: 6000 }), 'rep'); r = ok(P(), 'p');
check('paid: 82.19 more interest booked, none left owed', bal(LS('ledger.loan_interest')) === 6000 && bal(LS('ledger.loan_accrued')) === 0 && bal(led) === -552690 && bal(bank.ledger_id) === 594000 - 53310 && r.owed === 552690);
check('the instalment is paid, the next is 1 August', r.dues[0].status === 'paid' && r.next.date === '2026-08-01');
x = ok(api('bor.interest', { to: '2026-07-31' }, acct), 'int'); check('July: 5,632.90', x.rows[0].amount === 5632.9, x.rows);
ok(E({ kind: 'repayment', date: '2026-08-01', principal: 47783.1, interest: 5526.9 }), 'rep2'); r = ok(P(), 'p2'); check('owed 504,906.90', r.owed === 504906.9);
ok(E({ kind: 'prepayment', date: '2026-08-01', principal: 100000, charges: 500, keep: 'instalment' }), 'pre'); r = ok(P(), 'pp');
const left = r.dues.filter(d => d.status === 'due');
check('paid early, same instalment: eight left, the last smaller', r.owed === 404906.9 && left.length === 8 && left[0].total === 53310 && left[0].date === '2026-09-01' && left[0].interest === 4049.07 && left[7].total < 53310 && left[7].balance === 0, left.map(d => d.total));
check('the old rows are kept as replaced', Store.find('fin.borrowing_due', d => d.borrowing_id === b.id && d.status === 'void').length === 10);
// undo
const lastT = r.lastTxn; check('undo needs a reason and a poster', !api('bor.undo', { id: lastT.id, version: lastT.version }, acc).ok && !api('bor.undo', { id: lastT.id, reason: 'x' }, acct).ok);
r = ok(api('bor.undo', { id: lastT.id, version: lastT.version, reason: 'bank returned it' }, acc), 'undo');
check('undone: owed and instalments as before', r.owed === 504906.9 && r.dues.filter(d => d.status === 'due').length === 10 && bal(led) === -504906.9 && bal(LS('ledger.loan_charges')) === 6000);
ok(E({ kind: 'prepayment', date: '2026-08-01', principal: 100000, keep: 'tenure' }), 'pre2'); r = ok(P(), 'pp2');
check('or the same number: ten left, a smaller instalment 42,751', r.dues.filter(d => d.status === 'due').length === 10 && r.next.total === 42751, r.next);
ok(E({ kind: 'rate_change', date: '2026-08-15', newRate: 15, keep: 'tenure' }), 'rate'); r = ok(P(), 'pr');
check('a new rate: ten left at 15%', r.rate === 15 && r.dues.filter(d => d.status === 'due').length === 10 && r.next.total > 42751, r.next);
x = ok(api('bor.interest', { to: '2026-08-31' }, acct), 'int'); // 404,906.90 × (12% × 14 + 15% × 17) ÷ 365 − (5,632.90 − 5,526.90 is not booked)
check('August: 14 days at 12%, 17 at 15%', x.rows[0].amount === r2(404906.9 * .12 * 14 / 365 + 404906.9 * .15 * 17 / 365), x.rows[0].amount);

// ================= balance sheet
let fs = ok(api('fs.get', { from: '2026-04-01', to: '2026-08-31' }, acct), 'fs'), line = k => { let v = 0; fs.bs.sides.forEach(s => s.parts.forEach(q => q.lines.forEach(l => { if (l.line === k) v = l.cur; }))); return v; };
check('all due within a year: short-term borrowings', line('st_borrowings') === 404906.9 && line('lt_borrowings') === 0, [line('st_borrowings'), line('lt_borrowings')]);
fs = ok(api('fs.get', { from: '2026-04-01', to: '2026-06-30' }, acct), 'fs'); check('the balance sheet still balances', fs.bs.sides[0].cur === fs.bs.sides[1].cur || Math.abs(fs.bs.sides[0].cur - fs.bs.sides[1].cur) < 0.01);

// ================= a loan already had
const old = { name: 'Van loan', kind: 'vehicle_loan', lender: 'HDFC', bankAccountId: bank.id, amount: 400000, method: 'equal_principal', every: 1, instalments: 20, rate: 9, firstDue: '2026-04-05', isOpening: true, openingDate: '2026-04-01', openingPrincipal: 200000, openingInterest: 1400, interestFrom: '2026-03-05' };
let v = ok(api('bor.save', old, acct), 'old'); v = ok(api('bor.approve', { id: v.id, version: v.version }, owner), 'app');
check('starts at once, nothing posted', v.status === 'active' && v.owed === 200000 && v.dues.length === 20 && v.dues[0].principal === 10000 && bal(v.ledgerId) === 0);
check('the ledger is compared: opening balance not entered yet', v.diff === -200000);
check('13 rows due within a year of November stay long-term after that', dtBorCurrentOf_(Store.get('fin.borrowing', v.id), dtDay_('2026-04-30')) === 130000, dtBorCurrentOf_(Store.get('fin.borrowing', v.id), dtDay_('2026-04-30')));
check('overdue is shown', v.overdue > 0 && ok(api('bor.list', {}, acct), 'l').totals.overdue > 0);
check('no drawdown on it', !v.canDraw && !api('bor.txnSave', { loanId: v.id, kind: 'drawdown', date: '2026-05-01', principal: 10, reference: 'x' }, acct).ok);
ok(api('bor.txnSave', { loanId: v.id, kind: 'repayment', date: '2026-04-05', principal: 10000, interest: 1528.77, reference: 'E1' }, acct), 'vr'); v = ok(P(v.id), 'vp');
check('first instalment: 1,400 was owed, 128.77 more', v.owed === 190000 && v.accrued === 0 && Store.find('fin.borrowing_txn', t => t.borrowing_id === v.id)[0].tds_gross === 128.77);

// ================= a director's loan, TDS
set('tds.enabled', 'yes');
const dir = ok(api('parties.save', party({ name: 'Thomas Director', phone: '9847099999', customer: false, vendor: true, pan: 'ABCPD1234E' }), smgr), 'dir').party;
const tcode = Store.find('mdm.tax_code', t => t.old_section === '194A')[0].id;
let d = ok(api('bor.save', { name: 'Director loan', kind: 'director_loan', lender: 'Thomas Director', partyId: dir.id, bankAccountId: bank.id, amount: 300000, method: 'on_demand', every: 1, rate: 10, tdsCodeId: tcode }, acct), 'd'); d = ok(api('bor.approve', { id: d.id, version: d.version }, owner), 'a');
ok(api('bor.txnSave', { loanId: d.id, kind: 'drawdown', date: '2026-07-01', principal: 300000, reference: 'D1' }, acct), 'dd'); d = ok(P(d.id), 'dp');
check('on demand: no instalments, all current', d.dues.length === 0 && d.inYear === 300000);
x = ok(api('bor.interest', { to: '2026-10-31' }, acct), 'i').rows.find(z => z.id === d.id); check('123 days: 10,109.59', x.amount === 10109.59, x);
ok(api('bor.interestSave', { to: '2026-10-31' }, acct), 'is'); { const t = draft(d.id); d = ok(api('bor.txnPost', { id: t.id, version: t.version }, acc), 'p'); }
const t194 = Store.find('fin.borrowing_txn', t => t.borrowing_id === d.id && t.kind === 'interest')[0];
check('above 10,000 in the year: TDS 10%', Number(t194.tds_amount) === 1011 && d.accrued === 9098.59, [t194.tds_amount, d.accrued]);
check('it is in TDS to deposit, with the lender', ok(api('tdsr.get', { year: '2026-27', quarter: 3 }, acct), 'td') && dtTdList_({ companyId: co }).some(z => z.party === 'Thomas Director' && z.amount === 1011 && /5\(iii\)/.test(z.section)));
ok(api('bor.txnSave', { loanId: d.id, kind: 'repayment', date: '2026-11-01', principal: 0, interest: 10109.59, interestTo: '2026-11-01', reference: 'D2' }, acct), 'di'); d = ok(P(d.id), 'dip');
check('paid after TDS: 9,098.59', d.accrued === 0 && Number(Store.find('fin.borrowing_txn', t => t.borrowing_id === d.id && t.kind === 'repayment')[0].cash) === 9098.59);
ok(api('bor.txnSave', { loanId: d.id, kind: 'prepayment', date: '2026-11-10', principal: 300000, reference: 'D3' }, acct), 'dr'); d = ok(P(d.id), 'drp');
check('paid back: interest to 9 November still to book; can be closed', d.owed === 0 && d.canClose && d.unbooked === r2(300000 * .1 * 9 / 365), d.unbooked);
ok(api('bor.interestSave', { to: '2026-11-23' }, acct), 'is2'); { Store.find('fin.borrowing_txn', t => t.status === 'draft').forEach(t => ok(api('bor.txnPost', { id: t.id, version: t.version }, acc), 'p')); }
d = ok(api('bor.get', { id: d.id }, acct), 'g'); check('TDS on all of it now', d.accrued === r2(739.73 - 74));
ok(api('bor.txnSave', { loanId: d.id, kind: 'repayment', date: '2026-11-23', principal: 0, interest: 739.73, interestTo: '2026-11-23', reference: 'D4' }, acct), 'r'); ok(P(d.id), 'p');
ok(api('bor.txnSave', { loanId: d.id, kind: 'closing', date: '2026-11-24' }, acct), 'c'); d = ok(P(d.id), 'cp'); check('closed', d.status === 'closed' && Store.find('fin.borrowing', z => z.id === d.id)[0].closed_on);

// ================= trial balance, checks, audit, reminders
const tb = r2(Store.find('fin.journal_line', () => true).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)); check('debits = credits', tb === 0);
const m = ok(api('pe.month', { period: '2026-10' }, acct), 'm').checks.find(c => c.key === 'c_loans'); check('month end asks for the interest', !!m);
const an = ok(api('au.notes', { year: '2026-27', form: 'tax' }, acct), 'au'), tl = an.topics.find(t => t.topic === 't_loans'); check('audit: loans taken and paid back by lender', tl && tl.figures.some(f => /State Bank.*taken/.test(f.label) && f.value === 600000) && tl.figures.some(f => /Thomas Director.*paid back/.test(f.label) && f.value === 300000));
const cd = ok(api('au.notes', { year: '2026-27', form: 'caro' }, acct), 'au').topics.find(t => t.topic === 'c_default'); check('audit: instalments overdue', cd.figures[0].value > 0);
check('years of a loan', (() => { const y = ok(api('bor.get', { id: b.id }, acct), 'g').years[0]; return y.year === '2026-27' && y.taken === 600000 && y.paid === 195093.1 && y.closing === 404906.9; })());
Store._memo = {}; Store.scope(co); let n = dtBorNightly_(Jobs.sysUser(co)); Store.scope(null); check('reminders of instalments due and overdue', n > 0 && Store.find('wf.notification', z => /instalment of/.test(z.body)).length > 0, n);
Store._memo = {}; Store.scope(co); n = dtBorNightly_(Jobs.sysUser(co)); Store.scope(null); check('once each', n === 0);
let c = ok(api('bor.save', Object.assign({}, base, { name: 'Other' }), acct), 'c'); check('cancelling needs a reason', !api('bor.cancel', { id: c.id }, acct).ok); ok(api('bor.cancel', { id: c.id, version: c.version, reason: 'not taken' }, acct), 'cancel');
check('cancelled, and gone from the list', !ok(api('bor.list', {}, acct), 'l').loans.some(z => z.id === c.id) && !api('bor.cancel', { id: b.id, reason: 'x' }, acct).ok);
check('sales cannot', !api('bor.save', base, exec).ok && !api('bor.txnSave', { loanId: b.id, kind: 'repayment' }, exec).ok);
done();
