/**
 * Drop 10.2 (design work/drop10/accounts-design.md): books of account, party statements, ageing and petty cash.
 * - Books: any ledger with its opening balance, every entry with a running balance and the document behind it, and the closing
 *   balance; the day book (every journal of a period); the cash and bank books are the ledgers of the cash and bank accounts.
 *   The books read the journals of the financial year kept live (one file a year).
 * - Statements: a customer's or vendor's account for a period (their lines on the control and advance ledgers), with the bills still
 *   unpaid; printed, e-mailed (within the daily cap) or sent as a WhatsApp message.
 * - Ageing: what customers owe and what is owed to vendors, by days past due; micro and small vendors' bills older than 45 days are
 *   marked (MSMED Act s.15; Income-tax s.43B(h) disallows them if unpaid at year end).
 * - Petty cash: a cash account with a float and the person who keeps it. The keeper raises payments from it (drafts Accounts posts);
 *   Accounts tops it up with a contra from the bank for what was spent.
 */
var BOOKS_ACTIONS = {
  'books.lookups': { any: ['fin.journal_entry.view'], fn: function (p, u) { return apiBooksLookups_(p, u); } },
  'books.ledger': { any: ['fin.journal_entry.view'], fn: function (p, u) { return apiBooksLedger_(p, u); } },
  'books.day': { any: ['fin.journal_entry.view'], fn: function (p, u) { return apiBooksDay_(p, u); } },
  'books.entry': { any: ['fin.journal_entry.view'], fn: function (p, u) { return apiBooksEntry_(p, u); } },
  'statements.parties': { any: ['fin.open_item.view'], fn: function (p, u) { return apiStatementParties_(p, u); } },
  'statements.party': { any: ['fin.open_item.view'], fn: function (p, u) { return apiStatementParty_(p, u); } },
  'statements.send': { any: ['fin.open_item.view'], fn: function (p, u) { return apiStatementSend_(p, u); } },
  'statements.ageing': { any: ['fin.open_item.view'], fn: function (p, u) { return apiAgeing_(p, u); } },
  'statements.match': { any: ['fin.open_item.view'], fn: function (p, u) { return apiStatementMatch_(p, u); } },   // Drop 19.88
  'petty.list': { fn: function (p, u) { return apiPettyList_(p, u); } },
  'petty.setup': { p: 'mdm.bank_account.edit', fn: function (p, u) { return apiPettySetup_(p, u); } },
  'petty.pay': { fn: function (p, u) { return apiPettyPay_(p, u); } },
  'petty.topUp': { p: 'fin.voucher.create', fn: function (p, u) { return apiPettyTopUp_(p, u); } }
};
var AGE_BUCKETS_ = [[0, 'not_due'], [30, '1-30'], [60, '31-60'], [90, '61-90'], [180, '91-180'], [Infinity, '180+']];
var PARTY_LEDGER_TYPES_ = ['receivable_control', 'payable_control', 'customer_advance', 'vendor_advance'];

/* ---------------------------------------------------------------- books */
function dtJournalsById_() { var m = {}; Store.find('fin.journal_entry', function () { return true; }).forEach(function (e) { m[e.id] = e; }); return m; }
function dtLedgersById_(user) { var m = {}; Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).forEach(function (l) { m[l.id] = l; }); return m; }
function dtFyNow_(user) { try { return Ledger.year(user, dtDay_()); } catch (e) { return null; } }
/** The period asked, else the financial year to date. */
function dtBooksPeriod_(user, p) {
  var fy = dtFyNow_(user), from = p.from ? dtDay_(p.from) : fy ? dtDay_(fy.start_date) : dtAddDays_(dtDay_(), -30), to = p.to ? dtDay_(p.to) : dtDay_();
  if (to < from) throw new DtError('invalid', 'invalid', [{ field: 'to', message: 'The end is before the start' }]);
  return { from: from, to: to, end: dtAddDays_(to, 1) };
}
/** Where a journal came from, for opening it: {table, id, no}. */
function dtJournalSource_(e) {
  var t = String(e.source_table || '').split('.').slice(0, 2).join('.'), id = e.source_id || '', no = '';   // a payroll's payment posts as hr.payroll_run.paid
  var row = null; try { row = t && id ? Store.get(t, id) : null; } catch (x) { row = null; }
  if (row) no = row.qp_no || row.voucher_no || row.invoice_no || row.bill_no || row.receipt_no || row.payment_no || row.credit_no || row.debit_no || row.lc_no || row.freight_no || row.adj_no || row.grn_no || row.refund_no || row.claim_no || row.reference || '';
  return { table: t, id: id, no: no };
}

function apiBooksLookups_(p, user) {
  var byG = dtLedgerGroupsById_(user), fy = dtFyNow_(user);
  return { ledgers: Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); })
      .map(function (l) { return { id: l.id, code: l.code, name: l.name, nature: (byG[l.ledger_group_id] || {}).nature || '' }; }),
    banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, ledgerId: b.ledger_id, name: l.name || b.bank_name, cash: b.account_kind === 'cash' }; }),
    fyStart: fy ? dtYmd_(dtDay_(fy.start_date)) : '', today: dtYmd_(dtDay_()) };
}

/** p: {ledgerId, from, to}. The ledger with its opening balance, each entry with a running balance, and the closing balance. */
function apiBooksLedger_(p, user) {
  var led = Store.get('mdm.ledger', p.ledgerId); if (!led || led.company_id !== user.companyId) throw new DtError('invalid', 'invalid', [{ field: 'ledgerId', message: 'Pick a ledger' }]);
  var per = dtBooksPeriod_(user, p), je = dtJournalsById_(), opening = 0, rows = [], nat = dtLedgerNature_(dtLedgerGroupsById_(user), led), fy0 = dtPeYearOf_(user, per.from), yr0 = (nat === 'income' || nat === 'expense') && fy0 ? dtDay_(fy0.start_date) : null;   // Drop 10.8: they start afresh each year
  Store.find('fin.journal_line', function (l) { return l.ledger_id === led.id; }).forEach(function (l) {
    var e = je[l.journal_entry_id]; if (!e) return;
    var d = dtDay_(e.posting_date), n = Ledger.r2(dtNum_(l.debit) - dtNum_(l.credit));
    if (yr0 && d < yr0) return;
    if (d < per.from) { opening = Ledger.r2(opening + n); return; }
    if (d >= per.end) return;
    rows.push({ e: e, l: l, d: d });
  });
  rows.sort(function (a, b) { return a.d - b.d || String(a.e.voucher_no).localeCompare(String(b.e.voucher_no)); });
  var bal = opening, dr = 0, cr = 0;
  var out = rows.map(function (x) {
    var d = dtNum_(x.l.debit), c = dtNum_(x.l.credit); bal = Ledger.r2(bal + d - c); dr = Ledger.r2(dr + d); cr = Ledger.r2(cr + c);
    return { entryId: x.e.id, date: x.e.posting_date, no: x.e.voucher_no, type: x.e.voucher_type, narration: x.l.line_narration || x.e.narration || '',
      party: x.l.party_id ? dtParty_(x.l.party_id).name : '', source: dtJournalSource_(x.e), debit: d, credit: c, balance: bal };
  });
  return { ledger: { id: led.id, code: led.code, name: led.name }, from: dtYmd_(per.from), to: dtYmd_(per.to), opening: opening, rows: out, debit: dr, credit: cr, closing: bal };
}

/** p: {from, to}. Every journal of the period with its lines (500 at most, the latest kept). */
function apiBooksDay_(p, user) {
  var per = dtBooksPeriod_(user, p.from || p.to ? p : { from: dtYmd_(dtDay_()), to: dtYmd_(dtDay_()) }), leds = dtLedgersById_(user), by = {};
  Store.find('fin.journal_line', function () { return true; }).forEach(function (l) { (by[l.journal_entry_id] = by[l.journal_entry_id] || []).push(l); });
  var es = Store.find('fin.journal_entry', function (e) { var d = dtDay_(e.posting_date); return d >= per.from && d < per.end; })
    .sort(function (a, b) { return dtDay_(a.posting_date) - dtDay_(b.posting_date) || String(a.voucher_no).localeCompare(String(b.voucher_no)); });
  var more = es.length > 500; if (more) es = es.slice(es.length - 500);
  var dr = 0;
  var out = es.map(function (e) {
    var ls = (by[e.id] || []).sort(function (a, b) { return a.line_no - b.line_no; });
    ls.forEach(function (l) { dr = Ledger.r2(dr + dtNum_(l.debit)); });
    return { id: e.id, date: e.posting_date, no: e.voucher_no, type: e.voucher_type, narration: e.narration || '', source: dtJournalSource_(e),
      lines: ls.map(function (l) { var x = leds[l.ledger_id] || {}; return { ledger: (x.code ? x.code + ' ' : '') + (x.name || ''), party: l.party_id ? dtParty_(l.party_id).name : '', debit: dtNum_(l.debit), credit: dtNum_(l.credit) }; }) };
  });
  return { from: dtYmd_(per.from), to: dtYmd_(per.to), entries: out, total: dr, more: more };
}
/** One journal with its lines (for a line whose document has no screen of its own). */
function apiBooksEntry_(p, user) {
  if (typeof dtAside_ === 'function' && dtAside_() && !Store._whole && !Store.all('fin.journal_entry').some(function (x) { return x.id === p.id; })) return Store.withAside(function () { return apiBooksEntry_(p, user); });   // Drop 12.4
  var e = Store.get('fin.journal_entry', p.id); if (!e) throw new DtError('not_found', 'Not found');
  var leds = dtLedgersById_(user);
  return { id: e.id, date: e.posting_date, no: e.voucher_no, type: e.voucher_type, narration: e.narration || '', source: dtJournalSource_(e),
    lines: Store.find('fin.journal_line', function (l) { return l.journal_entry_id === e.id; }).sort(function (a, b) { return a.line_no - b.line_no; }).map(function (l) {
      var x = leds[l.ledger_id] || {}; return { ledger: (x.code ? x.code + ' ' : '') + (x.name || ''), party: l.party_id ? dtParty_(l.party_id).name : '', debit: dtNum_(l.debit), credit: dtNum_(l.credit), narration: l.line_narration || '' };
    }) };
}

/* ---------------------------------------------------------------- statements and ageing */
/** Customers' side for those who see sales, vendors' side for those who see purchase bills or payments (Accounts sees both). */
function dtSides_(user) {
  var acc = user.can('fin.journal_entry.view');
  return { receivable: acc || user.can('sales.invoice.view') || user.can('fin.receipt.view'), payable: acc || user.can('fin.payment.view') };
}
function apiStatementParties_(p, user) {
  var sides = dtSides_(user), out = [];
  if (sides.receivable) Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; }).forEach(function (c) { var pt = dtParty_(c.party_id); if (pt.name) out.push({ id: pt.id, name: pt.name, side: 'receivable' }); });
  if (sides.payable) Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; }).forEach(function (v) { var pt = dtParty_(v.party_id); if (pt.name) out.push({ id: pt.id, name: pt.name, side: 'payable' }); });
  return { parties: out.sort(function (a, b) { return a.name.localeCompare(b.name) || a.side.localeCompare(b.side); }), sides: sides };
}
/** The party's main e-mail and WhatsApp number. */
function dtPartyContacts_(partyId) {
  var pts = Store.find('mdm.party_contact_point', function (x) { return x.party_id === partyId && !x.party_contact_id; });
  var mail = pts.filter(function (x) { return x.channel === 'email' && dtBool_(x.is_primary); })[0] || pts.filter(function (x) { return x.channel === 'email'; })[0];
  var wa = pts.filter(function (x) { return x.channel === 'mobile' && dtBool_(x.has_whatsapp); })[0] || pts.filter(function (x) { return x.channel === 'mobile' && dtBool_(x.is_primary); })[0];
  return { email: mail ? mail.value : '', whatsapp: wa ? String(wa.e164 || '').replace(/^\+/, '') : '' };
}
/**
 * p: {partyId, side: receivable|payable, from, to}. The party's account: opening, every line on the control and advance ledgers with a
 * running balance (what they owe us is positive; for a vendor, what we owe them is positive), closing, and the bills still unpaid.
 */
/** Drop 19.88: a vendor's own statement against our books. p: {partyId, rows: [{date, document, debit, credit}]} in the vendor's view
 *  (their debit = a bill to us, their credit = what we paid). A line agrees when the amount is the same and the document number is
 *  in ours (letters and digits, any case), or, without a number, the amount is the same within 7 days. */
function apiStatementMatch_(p, user) {
  var s = apiStatementParty_({ partyId: p.partyId, side: 'payable', from: p.from, to: p.to }, user), norm = function (x) { return String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var refs = {}; Store.find('fin.payment', function (x) { return x.party_id === p.partyId; }).forEach(function (x) { refs[x.payment_no] = x.instrument_no || ''; });   // a payment is known to the vendor by its bank reference
  var ours = s.lines.map(function (l, i) { return { i: i, date: dtYmd_(l.date), document: l.document, ref: refs[l.document] || '', amount: Ledger.r2(l.credit || l.debit), side: l.credit ? 'bill' : 'paid', used: false }; });
  var matched = [], onlyTheirs = [], theirBal = 0;
  dtList_(p.rows, 'rows').forEach(function (r) {
    var dr = Ledger.r2(dtNum_(r.debit)), cr = Ledger.r2(dtNum_(r.credit)), amt = dr || cr, side = dr ? 'bill' : 'paid', doc = norm(r.document); if (!amt) return;
    theirBal = Ledger.r2(theirBal + dr - cr);
    var hit = ours.filter(function (o) { return !o.used && o.side === side && Math.abs(o.amount - amt) < 0.01 && (doc ? norm(o.document).indexOf(doc) >= 0 || (o.ref && norm(o.ref) === doc) : Math.abs(dtDay_(o.date) - dtDay_(dtDateIn_(r.date) || o.date)) <= 7 * 864e5); })[0];
    if (hit) { hit.used = true; matched.push({ theirs: r.document || '', ours: hit.document, amount: amt, date: hit.date }); } else onlyTheirs.push({ document: r.document || '', date: r.date || '', amount: amt, side: side });
  });
  var ourBal = Ledger.r2(s.closing - s.opening);
  return { vendor: s.party.name, matched: matched, onlyTheirs: onlyTheirs, onlyOurs: ours.filter(function (o) { return !o.used; }).map(function (o) { return { document: o.document, date: o.date, amount: o.amount, side: o.side }; }),
    theirBalance: theirBal, ourBalance: ourBal, difference: Ledger.r2(theirBal - ourBal) };
}
function apiStatementParty_(p, user) {
  var pt = Store.get('mdm.party', p.partyId); if (!pt || pt.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var side = p.side === 'payable' ? 'payable' : 'receivable', sides = dtSides_(user);
  if (!sides[side]) throw new DtError('no_access', 'msg.no_access');
  var per = dtBooksPeriod_(user, p), je = dtJournalsById_(), leds = dtLedgersById_(user), sign = side === 'receivable' ? 1 : -1;
  var want = side === 'receivable' ? ['receivable_control', 'customer_advance'] : ['payable_control', 'vendor_advance'];
  var oiByLine = {}; Store.find('fin.open_item', function (x) { return x.party_id === pt.id && x.side === side; }).forEach(function (x) { oiByLine[x.journal_line_id] = x; });
  var opening = 0, rows = [];
  Store.find('fin.journal_line', function (l) { return l.party_id === pt.id && want.indexOf((leds[l.ledger_id] || {}).ledger_type) >= 0; }).forEach(function (l) {
    var e = je[l.journal_entry_id]; if (!e) return;
    var d = dtDay_(e.posting_date), n = Ledger.r2((dtNum_(l.debit) - dtNum_(l.credit)) * sign);
    if (d < per.from) { opening = Ledger.r2(opening + n); return; }
    if (d >= per.end) return;
    rows.push({ e: e, l: l, d: d, n: n });
  });
  rows.sort(function (a, b) { return a.d - b.d || String(a.e.voucher_no).localeCompare(String(b.e.voucher_no)); });
  var bal = opening;
  var lines = rows.map(function (x) {
    bal = Ledger.r2(bal + x.n); var oi = oiByLine[x.l.id];
    return { date: x.e.posting_date, document: oi ? oi.document_no : (dtJournalSource_(x.e).no || x.e.voucher_no), kind: oi ? oi.kind : x.e.voucher_type, narration: x.e.narration || '',
      debit: dtNum_(x.l.debit), credit: dtNum_(x.l.credit), balance: bal };
  });
  var today = dtDay_();
  var unpaid = Store.find('fin.open_item', function (x) { return x.party_id === pt.id && x.side === side && dtNum_(x.balance) > 0.005 && x.status !== 'written_off'; })
    .sort(function (a, b) { return new Date(a.due_date) - new Date(b.due_date); }).map(function (x) {
      var late = Math.floor((today - dtDay_(x.due_date)) / 864e5);
      return { document: x.document_no, date: x.document_date, due: x.due_date, amount: dtNum_(x.amount), balance: dtNum_(x.balance), late: late > 0 ? late : 0 };
    });
  var co = dtCompanyNow_(), br = Store.get('mdm.branch', user.branchId) || {}, addr = dtBillAddr_(pt.id) || {}, contacts = dtPartyContacts_(pt.id);
  return { party: { id: pt.id, name: pt.legal_name || pt.name, gstin: pt.gstin || '', addr: [addr.address_line1, addr.city, addr.pin_code].filter(Boolean).join(', '), email: contacts.email, whatsapp: contacts.whatsapp },
    company: { name: co.legal_name || co.trade_name || '', gstin: br.gstin || '', addr: [br.address_line1 || co.address_line1, br.city || co.city].filter(Boolean).join(', ') },
    side: side, from: dtYmd_(per.from), to: dtYmd_(per.to), opening: opening, lines: lines, closing: bal, unpaid: unpaid, canEmail: !!contacts.email };
}
/** p: {partyId, side, from, to}: the statement e-mailed to the party's main address (not when 20 or fewer of the day's e-mails are left). */
function apiStatementSend_(p, user) {
  var s = apiStatementParty_(p, user);
  if (!s.party.email) throw new DtError('invalid', 'This party has no e-mail address: add one under Parties');
  if (typeof MailApp === 'undefined') throw new DtError('setup', 'E-mail is not available here');
  if (MailApp.getRemainingDailyQuota() <= 20) throw new DtError('invalid', 'Today\'s e-mails are nearly used up: send it tomorrow or by WhatsApp');
  var fmt = function (n) { return '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var html = '<p>Dear ' + s.party.name + ',</p><p>Your account with ' + s.company.name + ' from ' + s.from + ' to ' + s.to + '.</p>' +
    '<table border="1" cellpadding="4" style="border-collapse:collapse"><tr><th>Date</th><th>Document</th><th>Debit</th><th>Credit</th><th>Balance</th></tr>' +
    '<tr><td colspan="4">Opening balance</td><td>' + fmt(s.opening) + '</td></tr>' +
    s.lines.map(function (l) { return '<tr><td>' + dtYmd_(dtDay_(l.date)) + '</td><td>' + l.document + '</td><td>' + (l.debit ? fmt(l.debit) : '') + '</td><td>' + (l.credit ? fmt(l.credit) : '') + '</td><td>' + fmt(l.balance) + '</td></tr>'; }).join('') +
    '<tr><td colspan="4"><b>Closing balance</b></td><td><b>' + fmt(s.closing) + '</b></td></tr></table><p>Please let us know of any difference.</p><p>' + s.company.name + '</p>';
  MailApp.sendEmail({ to: s.party.email, subject: 'Statement of account · ' + s.company.name + ' · ' + s.to, htmlBody: html, name: s.company.name || 'DigiTrans' });
  Tx.run('statement_send', user, function (tx) { tx.log('mdm.party', s.party.id, 'export', 'Statement ' + s.from + ' to ' + s.to + ' e-mailed to ' + s.party.email); });
  return { sent: s.party.email };
}

/**
 * p: {side, asOn}. Every party's open items by days past due on the date (not yet due, 1–30, 31–60, 61–90, 91–180, over 180), credits
 * not yet set off apart (on account). Payables: micro and small vendors' bills older than 45 days are counted and marked.
 */
function apiAgeing_(p, user) {
  var side = p.side === 'payable' ? 'payable' : 'receivable';
  if (!dtSides_(user)[side]) throw new DtError('no_access', 'msg.no_access');
  return dtAgeing_(user, side, p.asOn ? dtDay_(p.asOn) : dtDay_(), '');
}
/** Task 8: the ageing of one side as on a date (Statements and ageing, and report 15.06): past dates from the allocations made up to them; payable bills of micro and small suppliers marked MSME. */
function dtAgeing_(user, side, asOn, partyId) {
  var by = {}, msmeOf = {}, past = asOn < dtDay_(), toIt = {}, fromIt = {};
  // on a past date, each item's balance is worked out from the allocations made up to that date
  if (past) Store.find('fin.allocation', function (x) { return dtDay_(x.allocated_on) <= asOn; }).forEach(function (x) {
    toIt[x.to_open_item_id] = Ledger.r2((toIt[x.to_open_item_id] || 0) + dtNum_(x.amount)); fromIt[x.from_open_item_id] = Ledger.r2((fromIt[x.from_open_item_id] || 0) + dtNum_(x.amount));
  });
  var balOf = function (x) { if (!past) return dtNum_(x.balance); var a = dtNum_(x.amount); return a < 0 ? Ledger.r2(a + (fromIt[x.id] || 0)) : Ledger.r2(a - (toIt[x.id] || 0)); };
  if (side === 'payable') Store.find('mdm.party', function (x) { return x.company_id === user.companyId; }).forEach(function (x) { msmeOf[x.id] = x.msme_category === 'micro' || x.msme_category === 'small'; });
  Store.find('fin.open_item', function (x) { return x.side === side && x.status !== 'written_off' && x.party_id && (!partyId || x.party_id === partyId) && dtDay_(x.document_date) <= asOn && Math.abs(balOf(x)) > 0.005; }).forEach(function (x) {
    var r = by[x.party_id] = by[x.party_id] || { partyId: x.party_id, name: dtParty_(x.party_id).name, msme: !!msmeOf[x.party_id], buckets: {}, onAccount: 0, total: 0, msmeLate: 0, oldest: 0 };
    var b = balOf(x);
    if (b < 0) { r.onAccount = Ledger.r2(r.onAccount + b); r.total = Ledger.r2(r.total + b); return; }
    var late = Math.floor((asOn - dtDay_(x.due_date)) / 864e5), key = '';
    for (var i = 0; i < AGE_BUCKETS_.length; i++) if (late <= AGE_BUCKETS_[i][0]) { key = AGE_BUCKETS_[i][1]; break; }
    r.buckets[key] = Ledger.r2((r.buckets[key] || 0) + b); r.total = Ledger.r2(r.total + b); r.oldest = Math.max(r.oldest, late);
    if (r.msme && Math.floor((asOn - dtDay_(x.document_date)) / 864e5) > 45) r.msmeLate = Ledger.r2(r.msmeLate + b);
  });
  var rows = Object.keys(by).map(function (k) { return by[k]; }).filter(function (r) { return Math.abs(r.total) > 0.005 || r.onAccount; }).sort(function (a, b) { return b.total - a.total; });
  var tot = { onAccount: 0, total: 0, msmeLate: 0, buckets: {} };
  rows.forEach(function (r) { tot.onAccount = Ledger.r2(tot.onAccount + r.onAccount); tot.total = Ledger.r2(tot.total + r.total); tot.msmeLate = Ledger.r2(tot.msmeLate + r.msmeLate);
    Object.keys(r.buckets).forEach(function (k) { tot.buckets[k] = Ledger.r2((tot.buckets[k] || 0) + r.buckets[k]); }); });
  return { side: side, asOn: dtYmd_(asOn), buckets: AGE_BUCKETS_.map(function (b) { return b[1]; }), rows: rows, totals: tot };
}

/* ---------------------------------------------------------------- petty cash */
function dtPettyMine_(user, b) { return b.custodian_user_id === user.id; }
function dtPettyRow_(user, b, bal, names) {
  var l = Store.get('mdm.ledger', b.ledger_id) || {}, fl = dtNum_(b.float_amount), balance = Ledger.r2(bal[b.ledger_id] || 0);
  return { id: b.id, version: b.version, name: l.name || b.bank_name, ledgerId: b.ledger_id, float: fl, balance: balance, spent: fl ? Ledger.r2(Math.max(0, fl - balance)) : 0,
    custodianId: b.custodian_user_id || '', custodian: names[b.custodian_user_id] || '', mine: dtPettyMine_(user, b),
    recent: Store.find('fin.voucher', function (v) { return v.bank_account_id === b.id && v.kind === 'payment' && v.status !== 'cancelled'; })
      .sort(function (a, c) { return String(c.voucher_no).localeCompare(String(a.voucher_no)); }).slice(0, 20)
      .map(function (v) { return { id: v.id, no: v.voucher_no, date: v.voucher_date, narration: v.narration, total: dtNum_(v.total_value), status: v.status }; }) };
}
/** The cash accounts: Accounts sees them all; a keeper sees the one they keep. */
function apiPettyList_(p, user) {
  var acc = user.can('fin.voucher.create') || user.can('fin.voucher.post') || user.can('mdm.bank_account.edit');
  var cash = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind === 'cash' && (acc || dtPettyMine_(user, b)); });
  if (!acc && !cash.length) throw new DtError('no_access', 'msg.no_access');
  var bal = dtLedgerBalances_(user), names = dtNames_(), byG = dtLedgerGroupsById_(user);
  return { accounts: cash.map(function (b) { return dtPettyRow_(user, b, bal, names); }), canSetUp: user.can('mdm.bank_account.edit'), canTopUp: user.can('fin.voucher.create'),
    banks: acc ? Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash'; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, name: l.name || b.bank_name }; }) : [],
    people: user.can('mdm.bank_account.edit') ? Store.find('mdm.user', function (u) { return u.status === 'active' && !dtBool_(u.is_protected); }).map(function (u) { return { id: u.id, name: u.display_name }; }) : [],
    ledgers: Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && dtVoucherAllowed_(l) && (byG[l.ledger_group_id] || {}).nature === 'expense'; })
      .sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); }).map(function (l) { return { id: l.id, code: l.code, name: l.name }; }) };
}
/** p: {id, version, custodian_user_id, float_amount}. */
function apiPettySetup_(p, user) {
  var b = Store.get('mdm.bank_account', p.id); if (!b || b.company_id !== user.companyId || b.account_kind !== 'cash') throw new DtError('not_found', 'Not found');
  var fl = Ledger.r2(dtNum_(p.float_amount)), errs = [];
  if (fl < 0) errs.push({ field: 'float_amount', message: 'Enter the float' });
  if (p.custodian_user_id && !Store.get('mdm.user', p.custodian_user_id)) errs.push({ field: 'custodian_user_id', message: 'Pick a person' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('petty_setup', user, function (tx) {
    tx.update('mdm.bank_account', b.id, { custodian_user_id: p.custodian_user_id || '', float_amount: fl }, p.version);
    if (p.custodian_user_id && p.custodian_user_id !== b.custodian_user_id) dtNotify_(tx, p.custodian_user_id, 'You keep the petty cash (float ₹' + fl.toLocaleString('en-IN') + '): pay from it under Petty cash', 'petty_cash');
  });
  return apiPettyList_({}, user);
}
/** p: {id, ledger_id, amount, narration, voucher_date, files}: the keeper (or Accounts) raises a payment from the petty cash; Accounts posts it. */
function apiPettyPay_(p, user) {
  var b = Store.get('mdm.bank_account', p.id); if (!b || b.company_id !== user.companyId || b.account_kind !== 'cash') throw new DtError('not_found', 'Not found');
  if (!dtPettyMine_(user, b) && !user.can('fin.voucher.create')) throw new DtError('no_access', 'msg.no_access');
  var led = Store.get('mdm.ledger', p.ledger_id), nat = led ? (dtLedgerGroupsById_(user)[led.ledger_group_id] || {}).nature : '';
  if (!led || nat !== 'expense') throw new DtError('invalid', 'invalid', [{ field: 'ledger_id', message: 'Pick what it was spent on' }]);
  var bal = dtLedgerBalances_(user)[b.ledger_id] || 0, amt = Ledger.r2(dtNum_(p.amount));
  if (amt > bal + 0.005) throw new DtError('invalid', 'invalid', [{ field: 'amount', message: 'Only ₹' + Ledger.r2(bal).toLocaleString('en-IN') + ' is in the petty cash: ask Accounts to top it up' }]);
  return apiVoucherSave_({ kind: 'payment', voucher_date: p.voucher_date || dtYmd_(dtDay_()), narration: p.narration, bank_account_id: b.id, lines: [{ ledger_id: led.id, amount: amt }], files: p.files || [] }, user);
}
/** p: {id, fromBankAccountId}: a draft contra from the bank for what was spent (float less balance); posted like any voucher. */
function apiPettyTopUp_(p, user) {
  var b = Store.get('mdm.bank_account', p.id); if (!b || b.company_id !== user.companyId || b.account_kind !== 'cash') throw new DtError('not_found', 'Not found');
  var fl = dtNum_(b.float_amount), bal = dtLedgerBalances_(user)[b.ledger_id] || 0, need = Ledger.r2(fl - bal);
  if (!fl) throw new DtError('invalid', 'Set its float first');
  if (need <= 0.005) throw new DtError('invalid', 'It is full: nothing to top up');
  return apiVoucherSave_({ kind: 'contra', voucher_date: dtYmd_(dtDay_()), narration: 'Petty cash top-up to the float of ₹' + fl.toLocaleString('en-IN'), bank_account_id: p.fromBankAccountId, to_bank_account_id: b.id, amount: need }, user);
}
