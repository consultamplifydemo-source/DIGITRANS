/**
 * Drop 11.2 (design work/drop10/accounts-design.md): loans the company has taken. (Loans to employees are in PayInputs.gs; lending as a
 * business is module LOAN; overdrafts and cash credit are bank accounts.)
 * - fin.borrowing: entered by Accounts, approved by someone else (fin.borrowing.approve). Each loan has its own ledger (made under Loans
 *   and borrowings, or one already in the books), kept by this screen: no voucher posts to it.
 * - fin.borrowing_txn, raised by one person and posted by another: loan received (Dr bank and charges / Cr loan), interest (Dr interest /
 *   Cr interest accrued, less TDS), instalment paid (Dr loan, Dr interest accrued / Cr bank), paid back early, new rate (no posting),
 *   closing. Interest not yet booked when an instalment is paid is booked with it. The latest posted entry can be undone.
 * - fin.borrowing_due: the instalments (dtBorRows_), EMI or equal principal or interest with the principal at the end. A drawdown, early
 *   repayment, new rate or a different principal makes the rows left again (the old ones are void, not lost).
 * - Interest by days: what was paid up to a day is taken from the lender's own figures; from there balance × rate × days ÷ 365
 *   (dtBorInterest_). bor.interest shows what is not booked up to a day; booking is cumulative, so it catches up by itself.
 * - Balance sheet: principal due within twelve months is current maturities (st_borrowings): dtBorCurrent_, used by Finals.gs.
 * - Drop 11.3: loans given (side 'given') use the same engine with the journal turned round: the loan on the long-term loans and advances
 *   line, interest to receive and interest income, TDS the borrower kept back (fin.tds_credit), and write-off.
 * - Cash of loan.cash_limit or more is refused (sections 185 and 188, Income-tax Act 2025; the balance counts).
 */
var BORROWING_ACTIONS = {
  'bor.list': { p: 'fin.borrowing.view', fn: function (p, u) { return apiBorList_(p, u); } },
  'bor.get': { p: 'fin.borrowing.view', fn: function (p, u) { return apiBorGet_(p, u); } },
  'bor.preview': { any: ['fin.borrowing.create', 'fin.borrowing.edit'], fn: function (p, u) { return apiBorPreview_(p, u); } },
  'bor.save': { any: ['fin.borrowing.create', 'fin.borrowing.edit'], fn: function (p, u) { return apiBorSave_(p, u); } },
  'bor.approve': { p: 'fin.borrowing.approve', fn: function (p, u) { return apiBorApprove_(p, u); } },
  'bor.cancel': { any: ['fin.borrowing.edit', 'fin.borrowing.approve'], fn: function (p, u) { return apiBorCancel_(p, u); } },
  'bor.txnSave': { p: 'fin.borrowing_txn.create', fn: function (p, u) { return apiBorTxnSave_(p, u); } },
  'bor.txnPost': { p: 'fin.borrowing_txn.post', fn: function (p, u) { return apiBorTxnPost_(p, u); } },
  'bor.txnDrop': { any: ['fin.borrowing_txn.create', 'fin.borrowing_txn.post'], fn: function (p, u) { return apiBorTxnDrop_(p, u); } },
  'bor.undo': { p: 'fin.borrowing_txn.post', fn: function (p, u) { return apiBorUndo_(p, u); } },
  'bor.interest': { p: 'fin.borrowing.view', fn: function (p, u) { return apiBorInterest_(p, u); } },
  'bor.interestSave': { p: 'fin.borrowing_txn.create', fn: function (p, u) { return apiBorInterestSave_(p, u); } },
  'bor.postAll': { p: 'fin.borrowing_txn.post', fn: function (p, u) { return apiBorPostAll_(p, u); } },
  'bor.file': { p: 'fin.borrowing.view', fn: function (p, u) { return apiBorFile_(p, u); } }
};
var BOR_GIVEN_KINDS_ = ['group_loan', 'party_loan', 'deposit_given'];
function dtBorGiven_(b) { return b.side === 'given'; }
/** The ledger of a part of a loan, by its side. */
function dtBorLed_(user, b, key) { return Ledger.setting(user, dtBorGiven_(b) ? { loan_accrued: 'ledger.interest_receivable', loan_interest: 'ledger.interest_income', loan_charges: 'ledger.loan_fees' }[key] : 'ledger.' + key); }
var BOR_KINDS_ = ['term_loan', 'vehicle_loan', 'property_loan', 'director_loan', 'unsecured_loan'], BOR_METHODS_ = ['emi', 'equal_principal', 'bullet', 'on_demand'];

/* ---------------------------------------------------------------- reading */
function dtBorRow_(id, user) { var b = Store.get('fin.borrowing', id); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return b; }
function dtBorTxns_(id, posted) {
  return Store.find('fin.borrowing_txn', function (t) { return t.borrowing_id === id && (posted ? t.status === 'posted' : t.status !== 'cancelled'); })
    .sort(function (a, b) { return dtDay_(a.txn_date) - dtDay_(b.txn_date) || new Date(a.posted_at || a.created_at) - new Date(b.posted_at || b.created_at); });
}
function dtBorDues_(id) { return Store.find('fin.borrowing_due', function (d) { return d.borrowing_id === id && d.status !== 'void' && !d.deleted_at; }).sort(function (a, b) { return dtDay_(a.due_date) - dtDay_(b.due_date) || dtNum_(a.no) - dtNum_(b.no); }); }
function dtBorDays_(a, b) { return Math.round((dtDay_(b) - dtDay_(a)) / 864e5); }
/** The same day n months on (the last day of a shorter month). */
function dtBorAdd_(d, n) { d = dtDay_(d); var x = new Date(d.getFullYear(), d.getMonth() + n, 1), last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); return new Date(x.getFullYear(), x.getMonth(), Math.min(d.getDate(), last)); }
/** Principal owed at the end of a day (opening + received − paid). */
function dtBorOwed_(b, day, txns) {
  var s = dtBool_(b.is_opening) && (!day || !b.opening_date || dtDay_(b.opening_date) <= day) ? dtNum_(b.opening_principal) : 0;
  (txns || dtBorTxns_(b.id, true)).forEach(function (t) { if (day && dtDay_(t.txn_date) > day) return; if (t.kind === 'drawdown') s += dtNum_(t.principal); else if (t.kind === 'repayment' || t.kind === 'prepayment' || t.kind === 'write_off') s -= dtNum_(t.principal); });
  return Ledger.r2(s);
}
/** The yearly rate on a day. */
function dtBorRate_(b, day, txns) { var r = dtNum_(b.rate); (txns || dtBorTxns_(b.id, true)).forEach(function (t) { if (t.kind === 'rate_change' && dtDay_(t.txn_date) <= day) r = dtNum_(t.new_rate); }); return r; }
/** The first day interest is not settled for, as on a day. */
function dtBorFrom_(b, day, txns) {
  var f = dtBool_(b.is_opening) ? dtDay_(b.interest_from || b.opening_date) : null;
  txns.forEach(function (t) {
    if (dtDay_(t.txn_date) > day) return;
    if (t.kind === 'drawdown' && !f) f = dtDay_(t.txn_date);
    if (t.kind === 'repayment' && t.interest_to && (!f || dtDay_(t.interest_to) > f)) f = dtDay_(t.interest_to);
  });
  return f;
}
/** Interest from the first unsettled day to the end of a day (by days, 365 a year), not rounded to rupees. */
function dtBorDayInterest_(b, day, txns) {
  var f = dtBorFrom_(b, day, txns); if (!f || f > day) return 0;
  var cuts = [f]; txns.forEach(function (t) { var d = dtDay_(t.txn_date); if (d > f && d <= day) cuts.push(d); });
  cuts.sort(function (x, y) { return x - y; }); var s = 0, end = dtAddDays_(day, 1);
  cuts.forEach(function (c, i) { var n = i + 1 < cuts.length ? cuts[i + 1] : end; s += dtBorOwed_(b, c, txns) * dtBorRate_(b, c, txns) / 100 * dtBorDays_(c, n) / 365; });
  return Ledger.r2(s);
}
/** Interest booked and paid up to a day: {booked, paid, tds, cash, accrued (owed in the books, after TDS)}. */
function dtBorBooked_(b, day, txns) {
  var o = { booked: dtNum_(b.is_opening && dtBool_(b.is_opening) ? b.opening_interest : 0), paid: 0, tds: 0, cash: 0 };
  txns.forEach(function (t) {
    if (day && dtDay_(t.txn_date) > day) return;
    o.booked += dtNum_(t.tds_gross); o.tds += dtNum_(t.tds_amount);
    if (t.kind === 'repayment') { o.paid += dtNum_(t.interest); o.cash += dtNum_(t.cash) + dtNum_(t.tds_kept) - dtNum_(t.principal) - dtNum_(t.charges); }
    if (t.kind === 'closing') { o.paid += dtNum_(t.interest); o.cash += dtNum_(t.interest); }
  });
  ['booked', 'paid', 'tds', 'cash'].forEach(function (k) { o[k] = Ledger.r2(o[k]); });
  o.accrued = Ledger.r2(o.booked - o.tds - o.cash); return o;
}
/** Interest not yet booked up to the end of a day. */
function dtBorCharge_(b, day, txns) { txns = txns || dtBorTxns_(b.id, true); var k = dtBorBooked_(b, day, txns); return Ledger.r2(k.paid + dtBorDayInterest_(b, day, txns) - k.booked); }

/* ---------------------------------------------------------------- instalments */
/**
 * The rows: o = {balance, from (first day of interest), first (first due), n, every (months), rate, method, io (interest only), emi (given),
 * keepEmi}. Interest of a period = balance × rate × months ÷ 12; a first period of another length goes by days. With keepEmi the number of
 * instalments follows from the instalment.
 */
function dtBorRows_(o) {
  var out = [], bal = Ledger.r2(o.balance), pr = o.rate / 100 * o.every / 12, n = Math.round(o.n || 0), io = o.method === 'bullet' ? n - 1 : Math.round(o.io || 0), first = dtDay_(o.first);
  if (!(bal > 0) || o.method === 'on_demand' || !(n > 0 || o.keepEmi)) return out;
  var emiOf = function (b, k) { return Math.ceil(pr > 0 ? b * pr / (1 - Math.pow(1 + pr, -k)) : b / k); };
  var emi = o.method === 'emi' ? (o.emi > 0 ? o.emi : emiOf(bal, n - io)) : 0, eq = o.method === 'equal_principal' ? Ledger.r2(bal / (n - io)) : 0;
  if (o.method === 'emi' && emi <= bal * pr) throw new DtError('invalid', 'invalid', [{ field: 'emi_amount', message: 'An instalment of ₹' + emi + ' does not cover the interest of ₹' + Ledger.r2(bal * pr).toFixed(2) }]);
  for (var i = 1; i <= 600 && bal > 0.004; i++) {
    var due = dtBorAdd_(first, (i - 1) * o.every), int = Ledger.r2(bal * pr);
    if (i === 1 && o.from) { var reg = dtBorAdd_(due, -o.every), gap = dtBorDays_(o.from, reg); if (Math.abs(gap) > 3) int = Ledger.r2(bal * o.rate / 100 * Math.max(0, dtBorDays_(o.from, due)) / 365); }
    var p = i <= io ? 0 : o.method === 'emi' ? Ledger.r2(emi - int) : o.method === 'equal_principal' ? eq : bal;
    var last = o.method === 'emi' && o.keepEmi ? p >= bal - 0.004 : i >= n;
    if (p < 0) p = 0; if (last || p > bal) p = bal;
    bal = Ledger.r2(bal - p); out.push({ no: i, due_date: due, principal: p, interest: int, balance: bal });
  }
  return out;
}
/** What the lender's terms give for a loan being entered. */
function dtBorPlan_(b) {
  return dtBorRows_({ balance: dtBool_(b.is_opening) ? dtNum_(b.opening_principal) : dtNum_(b.sanctioned_amount), from: dtBool_(b.is_opening) ? b.interest_from || b.opening_date : b.start || null, first: b.first_due_date, n: dtNum_(b.instalments), every: dtNum_(b.every_months) || 1, rate: dtNum_(b.rate), method: b.repay_method, io: dtNum_(b.interest_only_n), emi: dtNum_(b.emi_amount) });
}
/** Make the rows left again after an entry; keep = instalment | tenure. Called inside the save of the entry. */
function dtBorRebuild_(tx, b, txn, balance, rate, keep, start) {
  if (b.repay_method === 'on_demand') return;
  var dues = dtBorDues_(b.id).filter(function (d) { return d.status === 'due' && d.paid_txn_id !== txn.id && !(d.id === txn.borrowing_due_id && txn.kind === 'repayment'); }), done = dtBorDues_(b.id).length - dues.length, every = dtNum_(b.every_months) || 1;
  var first = dues.length ? dues[0].due_date : b.first_due_date, n = dues.length || dtNum_(b.instalments), emi = 0;
  var io = dues.length ? dues.filter(function (d) { return dtNum_(d.principal) < 0.005; }).length : dtNum_(b.interest_only_n);
  if (dues.length && keep === 'instalment') { var d0 = dues.filter(function (d) { return dtNum_(d.principal) > 0; })[0]; emi = d0 ? Ledger.r2(dtNum_(d0.principal) + dtNum_(d0.interest)) : 0; }
  else if (!dues.length) emi = dtNum_(b.emi_amount);
  dues.forEach(function (d) { tx.update('fin.borrowing_due', d.id, { status: 'void', void_by_txn_id: txn.id }); });
  dtBorRows_({ balance: balance, from: start, first: first, n: n, every: every, rate: rate, method: b.repay_method, io: io, emi: emi, keepEmi: keep === 'instalment' && emi > 0 && b.repay_method === 'emi' }).forEach(function (r) {
    tx.insert('fin.borrowing_due', { borrowing_id: b.id, no: done + r.no, due_date: r.due_date, principal: r.principal, interest: r.interest, balance: r.balance, made_by_txn_id: txn.id, status: 'due' });
  });
}
/** Principal of a loan due within twelve months after a day (and overdue): its current maturities. */
function dtBorCurrentOf_(b, day) {
  var owed = dtBorOwed_(b, day); if (!(owed > 0)) return 0; if (b.repay_method === 'on_demand') return owed;
  var lim = dtBorAdd_(day, 12), paid = {}, later = 0; dtBorTxns_(b.id, true).forEach(function (t) { if (dtDay_(t.txn_date) > day) paid[t.id] = true; });
  // rows as they stand now; what is due after the twelve months is long-term
  dtBorDues_(b.id).forEach(function (d) { if (dtDay_(d.due_date) > lim) later += dtNum_(d.principal); });
  return Ledger.r2(Math.max(0, owed - later));
}
/** {ledgerId: current maturities} as on a day, for the balance sheet. */
function dtBorCurrent_(user, day) {
  var out = {}; if (!Config.has('fin.borrowing')) return out;
  Store.find('fin.borrowing', function (b) { return b.company_id === user.companyId && (b.status === 'active' || b.status === 'closed') && b.ledger_id; }).forEach(function (b) { var c = dtBorCurrentOf_(b, day); if (c > 0.005) out[b.ledger_id] = Ledger.r2((out[b.ledger_id] || 0) + c); });
  return out;
}

/* ---------------------------------------------------------------- list and one loan */
function dtBorCan_(user) { return { create: user.can('fin.borrowing.create'), approve: user.can('fin.borrowing.approve'), entry: user.can('fin.borrowing_txn.create'), post: user.can('fin.borrowing_txn.post') }; }
function dtBorSum_(user, b) {
  var txns = dtBorTxns_(b.id, true), today = dtDay_(), owed = dtBorOwed_(b, null, txns), k = dtBorBooked_(b, null, txns), dues = dtBorDues_(b.id).filter(function (d) { return d.status === 'due'; }), next = dues[0], over = dues.filter(function (d) { return dtDay_(d.due_date) < today; });
  return { id: b.id, version: b.version, side: dtBorGiven_(b) ? 'given' : 'taken', no: b.loan_no, name: b.name, kind: b.kind, lender: b.lender, status: b.status, owed: owed, accrued: k.accrued, rate: dtBorRate_(b, today, txns), amount: dtNum_(b.sanctioned_amount), method: b.repay_method,
    next: next ? { id: next.id, date: dtYmd_(next.due_date), principal: dtNum_(next.principal), interest: dtNum_(next.interest), total: Ledger.r2(dtNum_(next.principal) + dtNum_(next.interest)) } : null,
    overdue: Ledger.r2(over.reduce(function (s, d) { return s + dtNum_(d.principal) + dtNum_(d.interest); }, 0)), inYear: b.status === 'active' ? dtBorCurrentOf_(b, today) : 0, mine: b.prepared_by === user.id };
}
function apiBorList_(p, user) {
  var side = p.side === 'given' ? 'given' : 'taken', loans = Store.find('fin.borrowing', function (b) { return b.company_id === user.companyId && b.status !== 'cancelled' && dtBorGiven_(b) === (side === 'given'); }), names = dtNames_(), today = dtDay_();
  var rows = loans.map(function (b) { return dtBorSum_(user, b); }).sort(function (a, b) { return (a.status === 'closed') - (b.status === 'closed') || String(a.no).localeCompare(String(b.no)); }), by = {}; rows.forEach(function (r) { by[r.id] = r; });
  var lim = dtAddDays_(today, 60), dues = [];
  loans.filter(function (b) { return b.status === 'active'; }).forEach(function (b) { dtBorDues_(b.id).forEach(function (d) { if (d.status === 'due' && dtDay_(d.due_date) <= lim) dues.push({ id: d.id, loanId: b.id, loan: b.name, date: dtYmd_(d.due_date), no: dtNum_(d.no), principal: dtNum_(d.principal), interest: dtNum_(d.interest), total: Ledger.r2(dtNum_(d.principal) + dtNum_(d.interest)), late: dtDay_(d.due_date) < today }); }); });
  var act = rows.filter(function (r) { return r.status === 'active'; }), sum = function (f) { return Ledger.r2(act.reduce(function (s, r) { return s + r[f]; }, 0)); };
  return { side: side, can: dtBorCan_(user), today: dtYmd_(today), monthEnd: dtYmd_(dtAddDays_(new Date(today.getFullYear(), today.getMonth(), 1), -1)), loans: rows, dues: dues.sort(function (a, b) { return a.date.localeCompare(b.date); }), totals: { owed: sum('owed'), accrued: sum('accrued'), overdue: sum('overdue'), inYear: sum('inYear') },
    waiting: Store.find('fin.borrowing_txn', function (t) { return t.company_id === user.companyId && t.status === 'draft' && by[t.borrowing_id]; }).map(function (t) { return dtBorTxnOut_(user, t, names, (by[t.borrowing_id] || {}).name); }),
    banks: Store.find('mdm.bank_account', function (x) { return x.company_id === user.companyId; }).map(function (x) { var l = Store.get('mdm.ledger', x.ledger_id) || {}; return { id: x.id, name: l.name || x.bank_name, cash: x.account_kind === 'cash' }; }),
    lenders: (side === 'given' ? Store.find('mdm.party', function (v) { return v.company_id === user.companyId; }).map(function (v) { return { id: v.id, name: v.name }; }) : Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; }).map(function (v) { return { id: v.party_id, name: dtParty_(v.party_id).name || '' }; })).filter(function (x) { return x.name; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    tds: dtTdsCodes_(user), tdsOn: side === 'taken' && dtSetting_(user, 'tds.enabled', 'no') === 'yes', ledgers: dtBorFreeLedgers_(user, '', side) };
}
/** Borrowing ledgers already in the books and not kept by another loan. */
function dtBorFreeLedgers_(user, exceptId, side) {
  var lines = side === 'given' ? ['lt_loans_advances', 'st_loans_advances', 'other_nc_assets'] : ['lt_borrowings', 'st_borrowings'];
  var byG = dtLedgerGroupsById_(user), used = {}; Store.find('fin.borrowing', function (b) { return b.company_id === user.companyId && b.status !== 'cancelled' && b.id !== exceptId; }).forEach(function (b) { if (b.ledger_id) used[b.ledger_id] = true; });
  return Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && !used[l.id] && l.status !== 'stopped' && (l.ledger_type === 'general' || l.ledger_type === 'loan') && lines.indexOf(l.sch3_line || dtGroupLine_(byG, l.ledger_group_id)) >= 0; }).map(function (l) { return { id: l.id, name: l.code + ' · ' + l.name }; });
}
function dtBorTxnOut_(user, t, names, loan) {
  return { id: t.id, version: t.version, loanId: t.borrowing_id, loan: loan || '', kind: t.kind, date: dtYmd_(t.txn_date), principal: dtNum_(t.principal), interest: dtNum_(t.interest), charges: dtNum_(t.charges), tds: dtNum_(t.tds_amount) || dtNum_(t.tds_kept), cash: dtNum_(t.cash), newRate: t.kind === 'rate_change' ? dtNum_(t.new_rate) : null, keep: t.keep || '', reference: t.reference || '', note: t.note || '', status: t.status,
    by: names[t.raised_by] || '', postedBy: names[t.posted_by] || '', mine: t.raised_by === user.id, canPost: t.status === 'draft' && t.raised_by !== user.id && user.can('fin.borrowing_txn.post'), canDrop: t.status === 'draft' && (t.raised_by === user.id || user.can('fin.borrowing_txn.post')) };
}
function dtBorLedgerBal_(id, given) { return id ? Ledger.r2((given ? 1 : -1) * Store.find('fin.journal_line', function (l) { return l.ledger_id === id; }).reduce(function (s, l) { return s + dtNum_(l.debit) - dtNum_(l.credit); }, 0)) : 0; }
/** By financial year: opening, received, paid, interest charged, interest paid, closing. */
function dtBorYears_(b, txns) {
  var by = {}, name = function (d) { return dtFaFyName_(d); }, get = function (y) { return by[y] || (by[y] = { year: y, taken: 0, paid: 0, interest: 0, interestPaid: 0, tds: 0 }); };
  if (dtBool_(b.is_opening) && b.opening_date) get(name(b.opening_date));
  txns.forEach(function (t) { var y = get(name(t.txn_date)); if (t.kind === 'drawdown') y.taken += dtNum_(t.principal); if (t.kind === 'repayment' || t.kind === 'prepayment' || t.kind === 'write_off') y.paid += dtNum_(t.principal); if (t.kind === 'repayment') y.interestPaid += dtNum_(t.interest); y.interest += dtNum_(t.tds_gross); y.tds += dtNum_(t.tds_amount) + dtNum_(t.tds_kept); });
  return Object.keys(by).sort().map(function (k) { var y = by[k], end = dtFaYear_({ year: k }).end; ['taken', 'paid', 'interest', 'interestPaid', 'tds'].forEach(function (f) { y[f] = Ledger.r2(y[f]); }); y.closing = dtBorOwed_(b, end, txns); y.opening = Ledger.r2(y.closing - y.taken + y.paid); return y; });
}
function apiBorGet_(p, user) {
  var b = dtBorRow_(p.id, user), names = dtNames_(), txns = dtBorTxns_(b.id, true), o = dtBorSum_(user, b), led = b.ledger_id ? Store.get('mdm.ledger', b.ledger_id) : null, lb = dtBorLedgerBal_(b.ledger_id, dtBorGiven_(b)), last = txns[txns.length - 1];
  var drafts = dtBorTxns_(b.id).filter(function (t) { return t.status === 'draft'; });
  return Object.assign(o, { can: dtBorCan_(user), partyId: b.party_id || '', ledgerId: b.ledger_id || '', ledger: led ? led.code + ' · ' + led.name : '', bankAccountId: b.bank_account_id || '', sanctionRef: b.sanction_ref || '', security: b.security || '', every: dtNum_(b.every_months), instalments: dtNum_(b.instalments) || '', io: dtNum_(b.interest_only_n) || '', emi: dtNum_(b.emi_amount) || '', firstRate: dtNum_(b.rate), rateType: b.rate_type, firstDue: b.first_due_date ? dtYmd_(b.first_due_date) : '', tdsCodeId: b.tds_tax_code_id || '', isOpening: dtBool_(b.is_opening), openingDate: b.opening_date ? dtYmd_(b.opening_date) : '', openingPrincipal: dtNum_(b.opening_principal) || '', openingInterest: dtNum_(b.opening_interest) || '', interestFrom: b.interest_from ? dtYmd_(b.interest_from) : '', note: b.note || '',
    by: names[b.prepared_by] || '', approvedBy: names[b.approved_by] || '', files: dtPayJson_(b.attachments, []).map(function (a) { return { fileId: a.fileId, name: a.name }; }), drawn: Ledger.r2(txns.reduce(function (s, t) { return s + (t.kind === 'drawdown' ? dtNum_(t.principal) : 0); }, 0)),
    diff: b.ledger_id && b.status !== 'draft' && b.status !== 'approved' ? Ledger.r2(lb - o.owed) : 0, unbooked: b.status === 'active' ? dtBorCharge_(b, dtDay_(), txns) : 0,
    dues: dtBorDues_(b.id).map(function (d) { return { id: d.id, no: dtNum_(d.no), date: dtYmd_(d.due_date), principal: dtNum_(d.principal), interest: dtNum_(d.interest), total: Ledger.r2(dtNum_(d.principal) + dtNum_(d.interest)), balance: dtNum_(d.balance), status: d.status, late: d.status === 'due' && dtDay_(d.due_date) < dtDay_() }; }),
    txns: txns.concat(drafts).map(function (t) { return dtBorTxnOut_(user, t, names, b.name); }).reverse(), years: dtBorYears_(b, txns),
    plan: b.status === 'draft' || b.status === 'approved' ? dtBorPlan_(b).map(function (r) { return { no: r.no, date: dtYmd_(r.due_date), principal: r.principal, interest: r.interest, total: Ledger.r2(r.principal + r.interest), balance: r.balance }; }) : [],
    canEdit: b.status === 'draft' && user.can('fin.borrowing.create'), canApprove: b.status === 'draft' && b.prepared_by !== user.id && user.can('fin.borrowing.approve'), canDraw: !dtBool_(b.is_opening) ? (b.status === 'approved' || b.status === 'active') && user.can('fin.borrowing_txn.create') && Ledger.r2(dtNum_(b.sanctioned_amount) - txns.reduce(function (s, t) { return s + (t.kind === 'drawdown' ? dtNum_(t.principal) : 0); }, 0)) > 0.004 : false,
    canUndo: !!last && user.can('fin.borrowing_txn.post') && !drafts.length, lastTxn: last ? { id: last.id, version: last.version } : null, canClose: b.status === 'active' && Math.abs(o.owed) < 0.005 && user.can('fin.borrowing_txn.create') && !drafts.length });
}

/* ---------------------------------------------------------------- entering a loan */
function dtBorIn_(p, user, errs) {
  var op = !!p.isOpening, date = function (v, f, must) { var d = v ? dtDateIn_(v) : ''; if (d === 'bad' || (must && !d)) { errs.push({ field: f, message: 'Enter the date' }); return ''; } return d; };
  var given = p.side === 'given', r = { side: given ? 'given' : 'taken', name: String(p.name || '').trim(), kind: p.kind, lender: String(p.lender || '').trim(), party_id: p.partyId || '', ledger_id: p.ledgerId || '', bank_account_id: p.bankAccountId || '', sanction_ref: String(p.sanctionRef || '').trim(), sanctioned_amount: Ledger.r2(dtNum_(p.amount)), security: String(p.security || '').trim(), repay_method: p.method, every_months: dtNum_(p.every) || 1,
    instalments: p.method === 'on_demand' ? '' : Math.round(dtNum_(p.instalments)), interest_only_n: Math.round(dtNum_(p.io)), emi_amount: p.method === 'emi' ? Ledger.r2(dtNum_(p.emi)) || '' : '', rate: dtNum_(p.rate), rate_type: p.rateType === 'floating_rate' ? 'floating_rate' : 'fixed_rate', first_due_date: p.method === 'on_demand' ? '' : date(p.firstDue, 'firstDue', true), tds_tax_code_id: p.tdsCodeId || '', is_opening: op,
    opening_date: op ? date(p.openingDate, 'openingDate', true) : '', opening_principal: op ? Ledger.r2(dtNum_(p.openingPrincipal)) : '', opening_interest: op ? Ledger.r2(dtNum_(p.openingInterest)) : '', interest_from: op ? date(p.interestFrom, 'interestFrom', true) : '', note: String(p.note || '').trim() };
  if (!r.name) errs.push({ field: 'name', message: 'msg.required' });
  if (!r.lender) errs.push({ field: 'lender', message: 'msg.required' });
  if (given) r.tds_tax_code_id = '';
  if ((given ? BOR_GIVEN_KINDS_ : BOR_KINDS_).indexOf(r.kind) < 0) errs.push({ field: 'kind', message: 'msg.required' });
  if (BOR_METHODS_.indexOf(r.repay_method) < 0) errs.push({ field: 'method', message: 'msg.required' });
  if (!(r.sanctioned_amount > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
  if (r.rate < 0 || r.rate > 60) errs.push({ field: 'rate', message: 'Enter the interest % a year' });
  if ([1, 3, 6, 12].indexOf(r.every_months) < 0) errs.push({ field: 'every', message: 'Pick 1, 3, 6 or 12 months' });
  if (r.repay_method !== 'on_demand' && !(r.instalments >= 1 && r.instalments <= 600)) errs.push({ field: 'instalments', message: 'Enter the number of instalments' });
  if (r.interest_only_n < 0 || (r.repay_method !== 'on_demand' && r.interest_only_n >= r.instalments && r.instalments >= 1)) errs.push({ field: 'io', message: 'Fewer than the instalments' });
  if (r.bank_account_id) { var bk = Store.get('mdm.bank_account', r.bank_account_id); if (!bk || bk.company_id !== user.companyId) errs.push({ field: 'bankAccountId', message: 'Pick the bank account' }); }
  if (r.party_id) { var pt = Store.get('mdm.party', r.party_id); if (!pt || pt.company_id !== user.companyId) errs.push({ field: 'partyId', message: 'Pick the lender' }); }
  if (r.tds_tax_code_id) { var tc = Store.get('mdm.tax_code', r.tds_tax_code_id); if (!tc || tc.kind !== 'tds') errs.push({ field: 'tdsCodeId', message: 'Pick the TDS code' }); else if (!r.party_id) errs.push({ field: 'partyId', message: 'TDS needs the lender as a party (a vendor)' }); }
  if (r.ledger_id && !dtBorFreeLedgers_(user, p.id || '', r.side).some(function (l) { return l.id === r.ledger_id; })) errs.push({ field: 'ledgerId', message: 'Pick a loan ledger no other loan uses' });
  if (op) {
    if (!(r.opening_principal > 0)) errs.push({ field: 'openingPrincipal', message: 'Enter what was owed' });
    if (r.opening_principal > r.sanctioned_amount + 0.004) errs.push({ field: 'openingPrincipal', message: 'More than the loan' });
    if (r.opening_interest < 0) errs.push({ field: 'openingInterest', message: 'No minus amounts' });
    if (r.opening_date && r.interest_from && r.interest_from > dtAddDays_(r.opening_date, 1)) errs.push({ field: 'interestFrom', message: 'Not after the books were taken over' });
    if (r.first_due_date && r.opening_date && r.first_due_date < r.opening_date) errs.push({ field: 'firstDue', message: 'The next instalment is after the books were taken over' });
  }
  if (!errs.length) dtBorPlan_(r);   // refuses an instalment that does not cover the interest
  return r;
}
function apiBorPreview_(p, user) {
  var errs = []; p = Object.assign({ name: 'x', lender: 'x' }, p); if (!p.name) p.name = 'x'; if (!p.lender) p.lender = 'x'; var r = dtBorIn_(p, user, errs); if (errs.length) throw new DtError('invalid', 'invalid', errs);
  return { rows: dtBorPlan_(r).map(function (x) { return { no: x.no, date: dtYmd_(x.due_date), principal: x.principal, interest: x.interest, total: Ledger.r2(x.principal + x.interest), balance: x.balance }; }) };
}
function apiBorSave_(p, user) {
  var old = p.id ? dtBorRow_(p.id, user) : null, errs = []; if (old && old.status !== 'draft') throw new DtError('invalid', 'This loan is ' + dtOptLabel_(old.status).toLowerCase());
  if (old) p.side = dtBorGiven_(old) ? 'given' : 'taken';
  var r = dtBorIn_(p, user, errs), files = dtVoucherFilesIn_(p.files, errs); if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var made = [], id;
  if (files.length) { var root = dtDocsRoot_(), it = root.getFoldersByName('loans'), f0 = it.hasNext() ? it.next() : root.createFolder('loans'); files.forEach(function (f) { var file = f0.createFile(Utilities.newBlob(f.bytes, f.mime, f.name.replace(/\.[a-z0-9]+$/i, '') + '.' + f.ext)); made.push({ fileId: file.getId(), name: file.getName(), mime: f.mime, kb: f.kb }); }); }
  try {
    Tx.run('loan_save', user, function (tx) {
      r.prepared_by = user.id; r.attachments = JSON.stringify(dtPayJson_(old && old.attachments, []).concat(made));
      if (old) { tx.update('fin.borrowing', old.id, r, p.version); id = old.id; }
      else { r.loan_no = Numbers.next(tx, user, 'borrowing', dtDay_()); r.status = 'draft'; id = tx.insert('fin.borrowing', r).id; dtUsersWith_(user, 'fin.borrowing.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Loan ' + r.loan_no + (r.side === 'given' ? ' to ' : ' from ') + r.lender + ' (₹' + r.sanctioned_amount + ') waits for your approval', 'borrowings|fin.borrowing|' + id); }); }
    });
  } catch (e) { made.forEach(function (m) { try { DriveApp.getFileById(m.fileId).setTrashed(true); } catch (e2) { /* nothing to undo */ } }); throw e; }
  return apiBorGet_({ id: id }, user);
}
/** Approved by someone else: the loan's ledger is made (or taken over). A loan already had starts at once. */
function apiBorApprove_(p, user) {
  var b = dtBorRow_(p.id, user); if (b.status !== 'draft') throw new DtError('changed', 'msg.record_changed');
  if (b.prepared_by === user.id) throw new DtError('sod', 'You entered this loan, so someone else must approve it');
  Tx.run('loan_approve', user, function (tx) {
    var ledId = b.ledger_id;
    if (!ledId) {
      var g = Store.find('mdm.ledger_group', function (x) { return x.company_id === user.companyId && dtNameIs_(x.name, dtBorGiven_(b) ? 'Loans given' : 'Loans and borrowings'); })[0] || Store.find('mdm.ledger_group', function (x) { return x.company_id === user.companyId && dtNameIs_(x.name, dtBorGiven_(b) ? 'Assets' : 'Liabilities'); })[0];
      var codes = {}, n = dtBorGiven_(b) ? 1760 : 2600; Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).forEach(function (l) { codes[String(l.code)] = true; }); while (codes[String(n)]) n++;
      ledId = tx.insert('mdm.ledger', { code: String(n), name: ((dtBorGiven_(b) ? 'Loan given: ' : 'Loan: ') + b.name).slice(0, 80), ledger_group_id: g.id, ledger_type: 'loan', cost_centre_required: false, allow_manual_posting: false, sch3_line: dtBorGiven_(b) ? 'lt_loans_advances' : 'lt_borrowings', status: 'active' }).id;
    } else tx.update('mdm.ledger', ledId, { allow_manual_posting: false });
    var ch = { status: dtBool_(b.is_opening) ? 'active' : 'approved', approved_by: user.id, approved_at: new Date(), ledger_id: ledId };
    if (dtBool_(b.is_opening)) dtBorPlan_(b).forEach(function (r) { tx.insert('fin.borrowing_due', Object.assign({ borrowing_id: b.id, status: 'due' }, r)); });
    tx.update('fin.borrowing', b.id, ch, p.version);
    tx.log('fin.borrowing', b.id, 'approve', b.loan_no + ' ' + b.name);
    dtNotify_(tx, b.prepared_by, 'Loan ' + b.loan_no + ' is approved', 'borrowings|fin.borrowing|' + b.id);
  });
  return apiBorGet_({ id: b.id }, user);
}
function apiBorCancel_(p, user) {
  var b = dtBorRow_(p.id, user), why = String(p.reason || '').trim(); if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  if (b.status !== 'draft' && b.status !== 'approved') throw new DtError('invalid', 'This loan has started: it is closed when it is paid back');
  if (dtBorTxns_(b.id).length) throw new DtError('invalid', 'It has entries: remove or undo them first');
  Tx.run('loan_cancel', user, function (tx) {
    if (b.status === 'approved' && b.ledger_id) { var l = Store.get('mdm.ledger', b.ledger_id); if (l && /^Loan( given)?: /i.test(l.name)) tx.update('mdm.ledger', l.id, { status: 'stopped' }); else if (l) tx.update('mdm.ledger', l.id, { allow_manual_posting: true }); }
    tx.update('fin.borrowing', b.id, { status: 'cancelled' }, p.version); tx.log('fin.borrowing', b.id, 'cancel', why);
  });
  return apiBorList_({ side: dtBorGiven_(b) ? 'given' : 'taken' }, user);
}

/* ---------------------------------------------------------------- entries */
/** p: {loanId, kind, date, principal, interest, charges, interestTo, newRate, keep, bankAccountId, reference, dueId, note}: a draft. */
function apiBorTxnSave_(p, user) {
  var b = dtBorRow_(p.loanId, user), errs = [], kind = p.kind, day = p.date ? dtDateIn_(p.date) : '', txns = dtBorTxns_(b.id, true), today = dtDay_();
  if (['drawdown', 'repayment', 'prepayment', 'rate_change', 'write_off', 'closing'].indexOf(kind) < 0 || (kind === 'write_off' && !dtBorGiven_(b))) throw new DtError('invalid', 'Pick what happened');
  if (kind === 'drawdown' ? ['approved', 'active'].indexOf(b.status) < 0 || dtBool_(b.is_opening) : b.status !== 'active') throw new DtError('invalid', 'This loan is ' + dtOptLabel_(b.status).toLowerCase());
  if (dtBorTxns_(b.id).some(function (t) { return t.status === 'draft'; })) throw new DtError('invalid', 'An entry of this loan waits to be posted: post or remove it first');
  if (!day || day === 'bad') errs.push({ field: 'date', message: 'Enter the date' });
  else if (day > today && kind !== 'rate_change') errs.push({ field: 'date', message: 'Not in the future' });
  else if (txns.length && day < dtDay_(txns[txns.length - 1].txn_date)) errs.push({ field: 'date', message: 'Not before the last entry (' + dtFmt_(txns[txns.length - 1].txn_date) + ')' });
  else if (dtBool_(b.is_opening) && day < dtDay_(b.opening_date)) errs.push({ field: 'date', message: 'Not before the books were taken over' });
  var owed = dtBorOwed_(b, null, txns), P = kind === 'rate_change' || kind === 'closing' ? 0 : Ledger.r2(dtNum_(p.principal)), I = kind === 'repayment' ? Ledger.r2(dtNum_(p.interest)) : 0, C = kind === 'rate_change' || kind === 'closing' || kind === 'write_off' ? 0 : Ledger.r2(dtNum_(p.charges)), due = null;
  if (P < 0 || I < 0 || C < 0) errs.push({ field: 'principal', message: 'No minus amounts' });
  var row = { borrowing_id: b.id, party_id: b.party_id || '', kind: kind, txn_date: day || '', principal: P, interest: I, charges: C, bank_account_id: '', reference: String(p.reference || '').trim(), note: String(p.note || '').trim(), raised_by: user.id, status: 'draft' };
  if (kind === 'drawdown') {
    if (!(P > 0)) errs.push({ field: 'principal', message: 'Enter the amount' });
    var drawn = txns.reduce(function (s, t) { return s + (t.kind === 'drawdown' ? dtNum_(t.principal) : 0); }, 0);
    if (drawn + P > dtNum_(b.sanctioned_amount) + 0.004) errs.push({ field: 'principal', message: 'More than the loan: ₹' + Ledger.r2(dtNum_(b.sanctioned_amount) - drawn).toFixed(2) + ' is left' });
    if (C >= P && P > 0) errs.push({ field: 'charges', message: 'The charges are more than the amount' });
    if (b.first_due_date && day && day !== 'bad' && !txns.length && dtDay_(b.first_due_date) <= day) errs.push({ field: 'date', message: 'The first instalment (' + dtFmt_(b.first_due_date) + ') is not after this day: change the loan' });
  }
  if (kind === 'repayment') {
    if (!(P + I > 0)) errs.push({ field: 'principal', message: 'Enter the amount' });
    if (P > owed + 0.004) errs.push({ field: 'principal', message: 'Only ₹' + owed.toFixed(2) + ' is owed' });
    var open = dtBorDues_(b.id).filter(function (d) { return d.status === 'due'; });
    due = p.dueId ? open.filter(function (d) { return d.id === p.dueId; })[0] : open[0]; row.borrowing_due_id = due ? due.id : '';
    if (p.dueId && !due) errs.push({ field: 'dueId', message: 'That instalment is paid' });
    if (due && open[0] && due.id !== open[0].id) errs.push({ field: 'dueId', message: 'Pay the instalment of ' + dtFmt_(open[0].due_date) + ' first' });
    var it = p.interestTo ? dtDateIn_(p.interestTo) : due ? dtDay_(due.due_date) : day; if (it === 'bad') errs.push({ field: 'interestTo', message: 'Enter the date' });
    var f = day && day !== 'bad' ? dtBorFrom_(b, day, txns) : null; if (it && it !== 'bad' && f && it < f) errs.push({ field: 'interestTo', message: 'Interest is already paid up to ' + dtFmt_(f) });
    row.interest_to = I > 0 ? it : '';
  }
  if (dtBorGiven_(b) && kind === 'repayment') { row.tds_kept = Ledger.r2(dtNum_(p.tdsKept)); if (row.tds_kept < 0 || row.tds_kept > I + 0.004) errs.push({ field: 'tdsKept', message: 'Not more than the interest' }); }
  if (kind === 'write_off' && !row.note) errs.push({ field: 'note', message: 'Say why' });
  if (kind === 'prepayment' || kind === 'write_off') { if (!(P > 0)) errs.push({ field: 'principal', message: 'Enter the amount' }); if (P > owed + 0.004) errs.push({ field: 'principal', message: 'Only ₹' + owed.toFixed(2) + ' is owed' }); }
  if (kind === 'prepayment' || kind === 'rate_change' || kind === 'write_off') row.keep = p.keep === 'instalment' && b.repay_method === 'emi' ? 'instalment' : 'tenure';
  if (kind === 'rate_change') { row.new_rate = dtNum_(p.newRate); if (!(row.new_rate >= 0 && row.new_rate <= 60) || p.newRate === '' || p.newRate == null) errs.push({ field: 'newRate', message: 'Enter the interest % a year' }); if (day && day !== 'bad' && day > today) errs.push({ field: 'date', message: 'Enter it when the day comes' }); }
  if (kind === 'closing') { if (Math.abs(owed) > 0.004) errs.push({ field: 'date', message: 'Still owed: ₹' + owed.toFixed(2) }); }
  if (['drawdown', 'repayment', 'prepayment'].indexOf(kind) >= 0) {
    var bk = Store.get('mdm.bank_account', p.bankAccountId || b.bank_account_id);
    if (!bk || bk.company_id !== user.companyId) errs.push({ field: 'bankAccountId', message: 'Pick the bank account' });
    else {
      row.bank_account_id = bk.id; var lim = dtNum_(dtSetting_(user, 'loan.cash_limit', '20000')), tot = kind === 'drawdown' ? owed + P : Math.max(owed, P) + I;
      if (bk.account_kind === 'cash' && lim > 0 && tot >= lim) errs.push({ field: 'bankAccountId', message: 'Not in cash: loans of ₹' + lim.toLocaleString('en-IN') + ' or more (with what is owed) go through a bank (sections 185 and 188)' });
      if (bk.account_kind !== 'cash' && !row.reference) errs.push({ field: 'reference', message: 'Enter the bank reference' });
    }
    row.cash = kind === 'drawdown' ? Ledger.r2(P - C) : Ledger.r2(P + I + C - dtNum_(row.tds_kept));
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('loan_entry', user, function (tx) { tx.insert('fin.borrowing_txn', row); });
  return apiBorGet_({ id: b.id }, user);
}
/** Book interest: journal lines and the figures to keep. */
function dtBorBook_(user, b, amount, date) {
  var L = [], t = null, tds = 0;
  if (amount > 0 && b.tds_tax_code_id && b.party_id && !dtBorGiven_(b)) { t = dtTdsFor_(user, b.party_id, amount, date, b.tds_tax_code_id); tds = t && t.amount ? t.amount : 0; if (tds > amount) tds = amount; }
  L.push({ ledger_id: dtBorLed_(user, b, 'loan_interest'), debit: amount, line_narration: b.name });
  if (tds) L.push(dtTdsLine_(user, t, dtParty_(b.party_id)));
  return { lines: L, gross: amount, tds: tds, base: tds ? t.base : 0 };
}
function dtBorPost_(tx, user, t, version) {
  var b = Store.get('fin.borrowing', t.borrowing_id), date = dtDay_(t.txn_date), txns = dtBorTxns_(b.id, true), acc = dtBorLed_(user, b, 'loan_accrued'), jl = [], ch = { status: 'posted', posted_by: user.id, posted_at: new Date() }, bankLed = t.bank_account_id ? Store.get('mdm.bank_account', t.bank_account_id).ledger_id : '', P = dtNum_(t.principal), I = dtNum_(t.interest), C = dtNum_(t.charges), owed = dtBorOwed_(b, null, txns), chLed = C ? dtBorLed_(user, b, 'loan_charges') : '', kept = dtNum_(t.tds_kept);
  if (txns.length && date < dtDay_(txns[txns.length - 1].txn_date)) throw new DtError('changed', 'A later entry was posted meanwhile: remove this one');
  if (t.kind === 'interest') {
    var now = dtBorCharge_(b, date, txns); if (Math.abs(now - I) > 0.004) throw new DtError('changed', b.name + ': the interest changed since it was worked out: remove this and work it out again');
    var k = dtBorBook_(user, b, I, date); jl = k.lines; jl.push({ ledger_id: acc, credit: Ledger.r2(I - k.tds) }); ch.tds_gross = I; ch.tds_amount = k.tds; ch.tds_base = k.base;
    if (I < 0) jl = [{ ledger_id: acc, debit: -I }, { ledger_id: dtBorLed_(user, b, 'loan_interest'), credit: -I, line_narration: b.name }];
  } else if (t.kind === 'drawdown') {
    jl = [{ ledger_id: bankLed, debit: Ledger.r2(P - C) }]; if (C) jl.push({ ledger_id: chLed, debit: C, line_narration: b.name }); jl.push({ ledger_id: b.ledger_id, credit: P, line_narration: b.lender });
  } else if (t.kind === 'repayment') {
    var s = dtBorBooked_(b, null, txns), more = Ledger.r2(s.paid + I - s.booked), bk = more > 0.004 ? dtBorBook_(user, b, more, date) : { lines: [], gross: 0, tds: 0, base: 0 };
    var out = Ledger.r2(s.booked + bk.gross - s.paid), net = Ledger.r2(s.accrued + bk.gross - bk.tds), cashI = I >= out - 0.004 ? net : Ledger.r2(net * I / out);
    jl = bk.lines.slice(); if (bk.gross) jl.push({ ledger_id: acc, credit: Ledger.r2(bk.gross - bk.tds) });
    if (P) jl.push({ ledger_id: b.ledger_id, debit: P, line_narration: b.lender }); if (I) jl.push({ ledger_id: acc, debit: cashI, line_narration: b.name }); if (C) jl.push({ ledger_id: chLed, debit: C, line_narration: b.name });
    ch.cash = Ledger.r2(P + cashI + C - kept); if (ch.cash) jl.push({ ledger_id: bankLed, credit: ch.cash }); if (kept) jl.push({ ledger_id: Ledger.setting(user, 'ledger.tds_receivable'), credit: kept, line_narration: b.lender }); ch.tds_gross = bk.gross; ch.tds_amount = bk.tds; ch.tds_base = bk.base;
  } else if (t.kind === 'prepayment') {
    jl = [{ ledger_id: b.ledger_id, debit: P, line_narration: b.lender }]; if (C) jl.push({ ledger_id: chLed, debit: C, line_narration: b.name }); jl.push({ ledger_id: bankLed, credit: Ledger.r2(P + C) });
  } else if (t.kind === 'write_off') {
    jl = [{ ledger_id: b.ledger_id, debit: P, line_narration: b.lender }, { ledger_id: Ledger.setting(user, 'ledger.loan_written_off'), credit: P, line_narration: t.note }];
  } else if (t.kind === 'closing') {
    if (Math.abs(owed) > 0.004) throw new DtError('changed', 'Still owed: ₹' + owed.toFixed(2));
    var left = dtBorBooked_(b, null, txns).accrued; ch.interest = left;
    if (Math.abs(left) > 0.004) { var il = dtBorLed_(user, b, 'loan_interest'); jl = left > 0 ? [{ ledger_id: acc, debit: left }, { ledger_id: il, credit: left, line_narration: b.name }] : [{ ledger_id: il, debit: -left, line_narration: b.name }, { ledger_id: acc, credit: -left }]; }
  }
  if (P > owed + 0.004 && t.kind !== 'drawdown') throw new DtError('changed', 'Only ₹' + owed.toFixed(2) + ' is owed');
  if (dtBorGiven_(b)) jl = jl.map(function (l) { return Object.assign({}, l, { debit: l.credit || 0, credit: l.debit || 0 }); });   // a loan given: the other way round
  if (jl.length) {
    var out2 = (t.kind === 'drawdown') === dtBorGiven_(b), je = Ledger.post(tx, user, { voucherType: t.kind === 'drawdown' || t.kind === 'repayment' || t.kind === 'prepayment' ? (out2 ? 'payment' : 'receipt') : 'journal', date: date, sourceTable: 'fin.borrowing_txn', sourceId: t.id, module: 'C1', narration: b.loan_no + ' ' + b.name + ' · ' + dtOptLabel_(t.kind) + (t.reference ? ' · ' + t.reference : ''), lines: jl });
    ch.journal_entry_id = je.id;
  }
  tx.update('fin.borrowing_txn', t.id, ch, version);
  var bal = Ledger.r2(owed + (t.kind === 'drawdown' ? P : t.kind === 'repayment' || t.kind === 'prepayment' || t.kind === 'write_off' ? -P : 0)), rate = t.kind === 'rate_change' ? dtNum_(t.new_rate) : dtBorRate_(b, date, txns), after = txns.concat([Object.assign({}, t, ch)]), from = dtBorFrom_(b, date, after);
  if (t.kind === 'drawdown') { dtBorRebuild_(tx, b, t, bal, rate, 'tenure', from); if (b.status !== 'active') tx.update('fin.borrowing', b.id, { status: 'active' }); }
  if (t.kind === 'prepayment' || t.kind === 'rate_change' || t.kind === 'write_off') dtBorRebuild_(tx, b, t, bal, rate, t.keep, from);
  if (t.kind === 'repayment' && t.borrowing_due_id) {
    var d = Store.get('fin.borrowing_due', t.borrowing_due_id), same = d && Math.abs(dtNum_(d.principal) - P) < 0.5;
    if (d) tx.update('fin.borrowing_due', d.id, { status: 'paid', paid_txn_id: t.id });
    if (d && !same) dtBorRebuild_(tx, b, t, bal, rate, 'tenure', from);   // the lender's split differs: the rows left follow the balance
  }
  if (t.kind === 'closing') tx.update('fin.borrowing', b.id, { status: 'closed', closed_on: date });
  tx.log('fin.borrowing_txn', t.id, 'post', b.loan_no + ' ' + dtOptLabel_(t.kind) + ' ₹' + Ledger.r2(P + I + C).toFixed(2));
  if (t.raised_by !== user.id) dtNotify_(tx, t.raised_by, b.loan_no + ': ' + dtOptLabel_(t.kind).toLowerCase() + ' posted', 'borrowings|fin.borrowing|' + b.id);
}
function dtBorTxnFor_(p, user) {
  var t = Store.get('fin.borrowing_txn', p.id); if (!t || t.company_id !== user.companyId || t.status !== 'draft') throw new DtError('changed', 'This was posted or removed meanwhile');
  return t;
}
function apiBorTxnPost_(p, user) {
  var t = dtBorTxnFor_(p, user); if (t.raised_by === user.id) throw new DtError('sod', 'You raised this entry, so someone else in Accounts must post it');
  Tx.run('loan_post', user, function (tx) { dtBorPost_(tx, user, t, p.version); });
  return apiBorGet_({ id: t.borrowing_id }, user);
}
function apiBorTxnDrop_(p, user) {
  var t = dtBorTxnFor_(p, user); if (t.raised_by !== user.id && !user.can('fin.borrowing_txn.post')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('loan_drop', user, function (tx) { tx.update('fin.borrowing_txn', t.id, { status: 'cancelled', cancel_reason: 'Removed before posting' }, p.version); });
  return apiBorGet_({ id: t.borrowing_id }, user);
}
/** Undo the latest posted entry: a reversing journal, and the instalments as they were. */
function apiBorUndo_(p, user) {
  var t = Store.get('fin.borrowing_txn', p.id), why = String(p.reason || '').trim(); if (!t || t.company_id !== user.companyId || t.status !== 'posted') throw new DtError('changed', 'msg.record_changed');
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  var b = Store.get('fin.borrowing', t.borrowing_id), txns = dtBorTxns_(b.id, true); if (txns[txns.length - 1].id !== t.id || dtBorTxns_(b.id).some(function (x) { return x.status === 'draft'; })) throw new DtError('invalid', 'Only the last entry can be undone');
  if (dtNum_(t.tds_amount) && dtTdList_(user).some(function (x) { return x.entryId === t.journal_entry_id && x.challan; })) throw new DtError('invalid', 'Its TDS is already deposited');
  if (t.tds_credit_id) throw new DtError('invalid', 'Its TDS is matched with the tax statement: undo the match first');
  if (t.journal_entry_id && Store.find('fin.bank_match', function (m) { var l = m.journal_line_id ? Store.get('fin.journal_line', m.journal_line_id) : null; return l && l.journal_entry_id === t.journal_entry_id; }).length) throw new DtError('invalid', 'It is matched in the bank reconciliation: undo the match first');
  Tx.run('loan_undo', user, function (tx) {
    if (t.journal_entry_id) {
      Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(t.txn_date), sourceTable: 'fin.borrowing_txn.undo', sourceId: t.id, module: 'C1', narration: b.loan_no + ' ' + b.name + ' · undone: ' + why,
        lines: Store.find('fin.journal_line', function (l) { return l.journal_entry_id === t.journal_entry_id; }).map(function (l) { return { ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit), line_narration: l.line_narration || '' }; }) });
      tx.update('fin.journal_entry', t.journal_entry_id, { is_reversed: true });
    }
    tx.update('fin.borrowing_txn', t.id, { status: 'cancelled', cancel_reason: why }, p.version);
    Store.find('fin.borrowing_due', function (d) { return d.borrowing_id === b.id; }).forEach(function (d) {
      if (d.made_by_txn_id === t.id) tx.update('fin.borrowing_due', d.id, { status: 'void', deleted_at: new Date() });
      else if (d.void_by_txn_id === t.id) tx.update('fin.borrowing_due', d.id, { status: 'due', void_by_txn_id: '' });
      else if (d.paid_txn_id === t.id) tx.update('fin.borrowing_due', d.id, { status: 'due', paid_txn_id: '' });
    });
    if (t.kind === 'closing') tx.update('fin.borrowing', b.id, { status: 'active', closed_on: '' });
    if (t.kind === 'drawdown' && txns.length === 1 && !dtBool_(b.is_opening)) tx.update('fin.borrowing', b.id, { status: 'approved' });
    tx.log('fin.borrowing_txn', t.id, 'cancel', why);
  });
  return apiBorGet_({ id: b.id }, user);
}

/* ---------------------------------------------------------------- interest */
function dtBorActive_(user) { return Store.find('fin.borrowing', function (b) { return b.company_id === user.companyId && b.status === 'active'; }); }
/** p.to: what is not booked up to the end of that day, per loan. */
function apiBorInterest_(p, user) {
  var side = p.side === 'given' ? 'given' : 'taken';
  var t0 = dtDay_(), to = p.to ? dtDateIn_(p.to) : dtAddDays_(new Date(t0.getFullYear(), t0.getMonth(), 1), -1); if (to === 'bad' || to > t0) throw new DtError('invalid', 'invalid', [{ field: 'to', message: 'Not in the future' }]);
  var rows = dtBorActive_(user).filter(function (b) { return dtBorGiven_(b) === (side === 'given'); }).map(function (b) {
    var all = dtBorTxns_(b.id, true), last = all[all.length - 1], c = dtBorCharge_(b, to, all.filter(function (t) { return dtDay_(t.txn_date) <= to; })), wait = dtBorTxns_(b.id).some(function (t) { return t.status === 'draft'; });
    return { id: b.id, side: dtBorGiven_(b) ? 'given' : 'taken', no: b.loan_no, name: b.name, lender: b.lender, owed: dtBorOwed_(b, to, all), rate: dtBorRate_(b, to, all), amount: c, waiting: wait, later: !!last && dtDay_(last.txn_date) > to };
  });
  return { to: dtYmd_(to), can: dtBorCan_(user), rows: rows, total: Ledger.r2(rows.reduce(function (s, r) { return s + (r.later || r.waiting ? 0 : r.amount); }, 0)) };
}
function apiBorInterestSave_(p, user) {
  var x = apiBorInterest_(p, user), n = 0, day = dtDay_(x.to);
  Tx.run('loan_interest', user, function (tx) {
    x.rows.forEach(function (r) {
      if (r.later || r.waiting || Math.abs(r.amount) < 0.01) return; n++;
      var b = Store.get('fin.borrowing', r.id); tx.insert('fin.borrowing_txn', { borrowing_id: r.id, party_id: b.party_id || '', kind: 'interest', txn_date: day, principal: 0, interest: r.amount, charges: 0, raised_by: user.id, status: 'draft' });
    });
    if (!n) throw new DtError('invalid', 'No interest to book up to ' + dtFmt_(day));
  });
  return apiBorList_(p, user);
}
/** Post every waiting interest entry someone else raised. */
function apiBorPostAll_(p, user) {
  var ts = Store.find('fin.borrowing_txn', function (t) { return t.company_id === user.companyId && t.status === 'draft' && t.kind === 'interest' && t.raised_by !== user.id && dtBorGiven_(Store.get('fin.borrowing', t.borrowing_id) || {}) === (p.side === 'given'); });
  if (!ts.length) throw new DtError('invalid', 'Nothing raised by someone else waits to be posted');
  // one save for each: the year's TDS limit counts the entries before it
  ts.forEach(function (t) { Tx.run('loan_post', user, function (tx) { dtBorPost_(tx, user, t, t.version); }); });
  return apiBorList_(p, user);
}

/* ---------------------------------------------------------------- files, audit, nightly */
function apiBorFile_(p, user) {
  var b = dtBorRow_(p.id, user), a = dtPayJson_(b.attachments, []).filter(function (x) { return x.fileId === p.fileId; })[0]; if (!a) throw new DtError('not_found', 'Not found');
  var f; try { f = DriveApp.getFileById(a.fileId); } catch (e) { throw new DtError('not_found', 'The file is no longer in Drive'); }
  var blob = f.getBlob(); return { name: a.name, dataUrl: 'data:' + (a.mime || blob.getContentType()) + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}
/** Loans of a year for the audit: [{lender, name, opening, taken, paid, closing, interest, overdue}]. */
function dtBorYearRows_(user, from, to, given) {
  if (!Config.has('fin.borrowing')) return [];
  return Store.find('fin.borrowing', function (b) { return b.company_id === user.companyId && dtBorGiven_(b) === !!given && (b.status === 'active' || b.status === 'closed'); }).map(function (b) {
    var tx = dtBorTxns_(b.id, true), y = { lender: b.lender, name: b.name, taken: 0, paid: 0, interest: 0 };
    tx.forEach(function (t) { var d = dtDay_(t.txn_date); if (d < from || d > to) return; if (t.kind === 'drawdown') y.taken += dtNum_(t.principal); if (t.kind === 'repayment' || t.kind === 'prepayment' || t.kind === 'write_off') y.paid += dtNum_(t.principal); y.interest += dtNum_(t.tds_gross); });
    y.taken = Ledger.r2(y.taken); y.paid = Ledger.r2(y.paid); y.interest = Ledger.r2(y.interest); y.closing = dtBorOwed_(b, to, tx); y.opening = Ledger.r2(y.closing - y.taken + y.paid);
    y.overdue = Ledger.r2(dtBorDues_(b.id).filter(function (d) { return d.status === 'due' && dtDay_(d.due_date) < to; }).reduce(function (s, d) { return s + dtNum_(d.principal) + dtNum_(d.interest); }, 0)); return y;
  }).filter(function (y) { return y.opening || y.taken || y.paid || y.closing || y.interest; });
}
/** Month check: {waiting, unbooked} up to a day. */
function dtBorMonth_(user, to) {
  var w = Store.find('fin.borrowing_txn', function (t) { return t.company_id === user.companyId && t.status === 'draft' && dtDay_(t.txn_date) <= to; }).length, u = 0, any = 0;
  dtBorActive_(user).forEach(function (b) { var tx = dtBorTxns_(b.id, true).filter(function (t) { return dtDay_(t.txn_date) <= to; }), c = dtBorCharge_(b, to, tx); any++; if (c > 1) u = Ledger.r2(u + c); });
  return { waiting: w, unbooked: u, any: any };
}
function dtBorNightly_(user) {
  if (!Config.has('fin.borrowing')) return 0;
  var today = dtDay_(), lim = dtAddDays_(today, dtNum_(dtSetting_(user, 'loan.remind_days', '7'))), hits = [];
  dtBorActive_(user).forEach(function (b) { dtBorDues_(b.id).forEach(function (d) { if (d.status !== 'due') return; var dd = dtDay_(d.due_date), late = dd < today, was = d.reminded_on ? dtDay_(d.reminded_on) : null; if ((late && (!was || was <= dd)) || (!late && dd <= lim && !was)) hits.push({ b: b, d: d, late: late }); }); });
  if (!hits.length) return 0;
  var to = dtUsersWith_(user, 'fin.borrowing_txn.create');
  Tx.run('loan_reminders', user, function (tx) {
    hits.forEach(function (h) {
      tx.update('fin.borrowing_due', h.d.id, { reminded_on: today });
      to.forEach(function (u) { dtNotify_(tx, u.id, h.b.name + (dtBorGiven_(h.b) ? ' (to receive)' : '') + ': instalment of ₹' + Ledger.r2(dtNum_(h.d.principal) + dtNum_(h.d.interest)).toFixed(2) + (h.late ? ' was due on ' : ' is due on ') + dtFmt_(h.d.due_date), 'borrowings|fin.borrowing|' + h.b.id); });
    });
  });
  return hits.length;
}
