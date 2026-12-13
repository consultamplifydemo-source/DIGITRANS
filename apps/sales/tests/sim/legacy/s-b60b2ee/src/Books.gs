/**
 * Drop 10.2 (design work/drop10/accounts-design.md): party statements and ageing.
 * Sales app: the customers' side only. The books of account, petty cash and the vendors' side are in the Finance and Purchase & Stores apps.
 * - Statements: a customer's account for a period (their lines on the control and advance ledgers), with the bills still unpaid;
 *   printed, e-mailed (within the daily cap) or sent as a WhatsApp message.
 * - Ageing: what customers owe, by days past due.
 */
var BOOKS_ACTIONS = {
  'statements.parties': { any: ['fin.open_item.view'], fn: function (p, u) { return apiStatementParties_(p, u); } },
  'statements.party': { any: ['fin.open_item.view'], fn: function (p, u) { return apiStatementParty_(p, u); } },
  'statements.send': { any: ['fin.open_item.view'], fn: function (p, u) { return apiStatementSend_(p, u); } },
  'statements.ageing': { any: ['fin.open_item.view'], fn: function (p, u) { return apiAgeing_(p, u); } }
};
var AGE_BUCKETS_ = [[0, 'not_due'], [30, '1-30'], [60, '31-60'], [90, '61-90'], [180, '91-180'], [Infinity, '180+']];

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

/** Customers' side for those who see sales, receipts or the journals (Sales app: no vendors' side). */
function dtSides_(user) {
  return { receivable: user.can('fin.journal_entry.view') || user.can('sales.invoice.view') || user.can('fin.receipt.view'), payable: false };
}
function apiStatementParties_(p, user) {
  var sides = dtSides_(user), out = [];
  if (sides.receivable) Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; }).forEach(function (c) { var pt = dtParty_(c.party_id); if (pt.name) out.push({ id: pt.id, name: pt.name, side: 'receivable' }); });
  return { parties: out.sort(function (a, b) { return a.name.localeCompare(b.name) || a.side.localeCompare(b.side); }), sides: sides };
}
/** The party's main e-mail and WhatsApp number. */
function dtPartyContacts_(partyId) {
  var pts = Store.find('mdm.party_contact_point', function (x) { return x.party_id === partyId && !x.party_contact_id; });
  var mail = pts.filter(function (x) { return x.channel === 'email' && dtBool_(x.is_primary); })[0] || pts.filter(function (x) { return x.channel === 'email'; })[0];
  var wa = pts.filter(function (x) { return x.channel === 'mobile' && dtBool_(x.has_whatsapp); })[0] || pts.filter(function (x) { return x.channel === 'mobile' && dtBool_(x.is_primary); })[0];
  return { email: mail ? mail.value : '', whatsapp: wa ? String(wa.e164 || '').replace(/^\+/, '') : '' };
}
/** p: {partyId, from, to}. The customer's account: opening, every line on the control and advance ledgers with a running balance
 *  (what they owe us is positive), closing, and the bills still unpaid. */
function apiStatementParty_(p, user) {
  var pt = Store.get('mdm.party', p.partyId); if (!pt || pt.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var side = 'receivable', sides = dtSides_(user);
  if (!sides[side]) throw new DtError('no_access', 'msg.no_access');
  var per = dtBooksPeriod_(user, p), je = dtJournalsById_(), leds = dtLedgersById_(user), sign = 1;
  var want = ['receivable_control', 'customer_advance'];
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
 * p: {asOn}. Every customer's open items by days past due on the date (not yet due, 1–30, 31–60, 61–90, 91–180, over 180), credits
 * not yet set off apart (on account).
 */
function apiAgeing_(p, user) {
  if (!dtSides_(user).receivable) throw new DtError('no_access', 'msg.no_access');
  return dtAgeing_(p.asOn ? dtDay_(p.asOn) : dtDay_(), '');
}
/** The ageing itself, shared by Statements and ageing and report 14.06 (Registers.gs): asOn a day; partyId '' for every customer. */
function dtAgeing_(asOn, partyId) {
  var side = 'receivable', by = {}, msmeOf = {}, past = asOn < dtDay_(), toIt = {}, fromIt = {};
  // on a past date, each item's balance is worked out from the allocations made up to that date
  if (past) Store.find('fin.allocation', function (x) { return dtDay_(x.allocated_on) <= asOn; }).forEach(function (x) {
    toIt[x.to_open_item_id] = Ledger.r2((toIt[x.to_open_item_id] || 0) + dtNum_(x.amount)); fromIt[x.from_open_item_id] = Ledger.r2((fromIt[x.from_open_item_id] || 0) + dtNum_(x.amount));
  });
  var balOf = function (x) { if (!past) return dtNum_(x.balance); var a = dtNum_(x.amount); return a < 0 ? Ledger.r2(a + (fromIt[x.id] || 0)) : Ledger.r2(a - (toIt[x.id] || 0)); };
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
