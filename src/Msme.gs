/**
 * Drop 19.83. Late payments to micro and small enterprises.
 * MSMED Act section 15: a micro or small supplier is paid within the days agreed, never more than 45 days after the bill (15 days
 * when nothing is agreed). Section 16: paid later, the supplier is owed interest at three times the RBI bank rate
 * (setting msme.bank_rate), compounded with monthly rests; worked out here by days, a month counted as 30 days, payments
 * taking the principal first. Income-tax 43B(h): what is owed to them past that day at the year's end is deductible only when paid.
 * MSME-1 (half-yearly to the Registrar of Companies): what was owed to them for more than 45 days at the half-year's end.
 * Medium enterprises are left out of all three. Nothing is posted by itself: msme.book makes a draft journal for Accounts.
 */
var MSME_ACTIONS = {
  'msme.report': { any: ['fin.open_item.view'], fn: function (p, u) { return apiMsmeReport_(p, u); } },
  'msme.form1': { any: ['fin.open_item.view'], fn: function (p, u) { return apiMsmeForm1_(p, u); } },
  'msme.book': { p: 'fin.voucher.create', fn: function (p, u) { return apiMsmeBook_(p, u); } }
};
var MSME_SMALL_ = ['micro', 'small'];
function dtMsmeParty_(partyId) { var pt = Store.get('mdm.party', partyId); return !!pt && MSME_SMALL_.indexOf(pt.msme_category) >= 0; }
/** The day a micro or small supplier's bill must be paid by (section 15); '' for anyone else. */
function dtMsmeDeadline_(partyId, docDate, dueDate) {
  if (!dtMsmeParty_(partyId)) return '';
  var d = dtDay_(docDate), agreed = dueDate ? Math.round((dtDay_(dueDate) - d) / 864e5) : 0;
  return dtAddDays_(d, agreed > 0 ? Math.min(agreed, 45) : 15);
}
function dtMsmeRate_(user) { return Ledger.r2(3 * (Number(Config.setting(user.companyId, 'msme.bank_rate', '5.75')) || 0)); }
/** Interest on one bill as on a day: [{date, amount}] reductions in date order; compounding monthly from the day after the deadline. */
function dtMsmeInterest_(amount, deadline, cuts, asOn, rate) {
  var i = rate / 1200, p = dtNum_(amount), acc = 0, from = dtDay_(deadline), end = dtDay_(asOn), late = 0, last = null;
  var step = function (to) { var d = Math.round((to - from) / 864e5); if (d <= 0 || p <= 0.005) return; acc = (p + acc) * Math.pow(1 + i, d / 30) - p; late += d; from = to; };
  cuts.forEach(function (c) { var on = dtDay_(c.date); if (on > end) return; if (on > from) step(on); p = Ledger.r2(p - c.amount); if (p <= 0.005) last = on; });
  if (p > 0.005 && end > from) step(end);
  return { interest: Ledger.r2(Math.max(0, acc)), daysLate: late, unpaid: Ledger.r2(Math.max(0, p)), paidOn: last };
}
/** The micro and small suppliers' bills with what was set against them: [{oi, party, deadline, cuts}]. */
function dtMsmeBills_(user, asOn) {
  var small = {}; Store.find('mdm.party', function (x) { return x.company_id === user.companyId && MSME_SMALL_.indexOf(x.msme_category) >= 0; }).forEach(function (x) { small[x.id] = x; });
  var bills = Store.find('fin.open_item', function (o) { return o.side === 'payable' && (o.kind === 'bill' || o.kind === 'opening') && small[o.party_id] && dtDay_(o.document_date) <= asOn && !dtIsFx_(o); });
  var ids = {}; bills.forEach(function (o) { ids[o.id] = { oi: o, party: small[o.party_id], cuts: [] }; });
  Store.find('fin.allocation', function (a) { return ids[a.to_open_item_id] || ids[a.from_open_item_id]; }).forEach(function (a) {
    var b = ids[a.to_open_item_id] || ids[a.from_open_item_id]; b.cuts.push({ date: a.allocated_on || a.created_at, amount: Math.abs(dtNum_(a.amount)) + Math.abs(dtNum_(a.discount_amount)) });
  });
  return Object.keys(ids).map(function (k) { var b = ids[k]; b.cuts.sort(function (x, y) { return dtDay_(x.date) - dtDay_(y.date); }); b.deadline = b.oi.msme_deadline ? dtDay_(b.oi.msme_deadline) : dtMsmeDeadline_(b.party.id, b.oi.document_date, b.oi.due_date); return b; });
}
/** Reports 8 (from the Purchase & Stores app's pass 8): the financial year of a day; a day outside the years kept (before the company's
 * first) takes its April to March, so the report is empty rather than an error. */
function dtMsmeYear_(user, d) {
  try { return Ledger.year(user, d); } catch (e) { var y = d.getMonth() < 3 ? d.getFullYear() - 1 : d.getFullYear(); return { start_date: new Date(y, 3, 1), end_date: new Date(y + 1, 2, 31) }; }
}
/** msme.report {asOn}: interest per bill paid or owed late, and the year-end effect. */
function apiMsmeReport_(p, user) {
  if (typeof dtSides_ === 'function' && !dtSides_(user).payable) throw new DtError('no_access', 'msg.no_access');
  var asOn = p.asOn ? dtDay_(p.asOn) : dtDay_(), rate = dtMsmeRate_(user), fy = dtMsmeYear_(user, asOn), fyStart = dtDay_(fy.start_date), fyEnd = dtDay_(fy.end_date);
  var rows = [], pastDue = 0, payBy = [];
  dtMsmeBills_(user, asOn).forEach(function (b) {
    var x = dtMsmeInterest_(b.oi.amount, b.deadline, b.cuts, asOn, rate);
    if (x.unpaid > 0.005 && b.deadline < asOn) pastDue = Ledger.r2(pastDue + x.unpaid);
    if (x.unpaid > 0.005 && b.deadline >= asOn) payBy.push({ billNo: b.oi.document_no, vendor: b.party.name, payBy: dtYmd_(b.deadline), balance: x.unpaid });
    if (!x.daysLate) return;
    if (!x.unpaid && x.paidOn && x.paidOn < fyStart) return;   // paid late in an earlier year
    rows.push({ vendor: b.party.name, category: b.party.msme_category, billNo: b.oi.document_no, billDate: dtYmd_(b.oi.document_date), payBy: dtYmd_(b.deadline), amount: dtNum_(b.oi.amount),
      unpaid: x.unpaid, paidOn: x.paidOn ? dtYmd_(x.paidOn) : '', daysLate: x.daysLate, interest: x.interest });
  });
  rows.sort(function (a, b) { return b.interest - a.interest; });
  return { asOn: dtYmd_(asOn), rate: rate, bankRate: Number(Config.setting(user.companyId, 'msme.bank_rate', '5.75')), rows: rows, totalInterest: Ledger.r2(rows.reduce(function (s, r) { return s + r.interest; }, 0)),
    yearEnd: { fyEnd: dtYmd_(fyEnd), pastDue: pastDue, payBy: payBy.sort(function (a, b) { return a.payBy < b.payBy ? -1 : 1; }) }, canBook: user.can('fin.voucher.create') };
}
/** msme.form1 {half: 'YYYY-H1' | 'YYYY-H2'}: MSME-1 rows (outstanding more than 45 days at the half-year's end, or today if sooner). */
function apiMsmeForm1_(p, user) {
  if (typeof dtSides_ === 'function' && !dtSides_(user).payable) throw new DtError('no_access', 'msg.no_access');
  var today = dtDay_(), y = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1, h = today.getMonth() >= 3 && today.getMonth() <= 8 ? 1 : 2;
  var m = /^(\d{4})-H([12])$/.exec(String(p.half || '')); if (m) { y = Number(m[1]); h = Number(m[2]); }
  var start = h === 1 ? new Date(y, 3, 1) : new Date(y, 9, 1), end = h === 1 ? new Date(y, 8, 30) : new Date(y + 1, 2, 31), asOn = end < today ? end : today, rate = dtMsmeRate_(user);
  var fullPan = user.can('mdm.party.verify') || user.can('fin.voucher.post');
  var rows = dtMsmeBills_(user, asOn).map(function (b) {
    var x = dtMsmeInterest_(b.oi.amount, b.deadline, b.cuts, asOn, rate), pt = b.party;
    if (x.unpaid <= 0.005 || Math.round((asOn - dtDay_(b.oi.document_date)) / 864e5) <= 45) return null;
    var pan = ''; try { pan = pt.pan ? (fullPan ? Crypto.dec(pt.pan) : '******' + (pt.pan_last4 || '')) : ''; } catch (e) { pan = pt.pan_last4 ? '******' + pt.pan_last4 : ''; }
    return { vendor: dtPartyLegal_(pt), pan: pan, udyam: pt.udyam_no || '', billNo: b.oi.document_no, billDate: dtYmd_(b.oi.document_date), amount: x.unpaid, from: dtYmd_(dtAddDays_(b.deadline, 1)), reason: '' };
  }).filter(Boolean);
  var q = function (s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  var csv = ['Supplier,PAN,Udyam number,Bill,Bill date,Amount due,Due from,Reason for delay'].concat(rows.map(function (r) { return [r.vendor, r.pan, r.udyam, r.billNo, r.billDate, r.amount, r.from, r.reason].map(q).join(','); })).join('\n');
  return { half: y + '-H' + h, from: dtYmd_(start), to: dtYmd_(end), asOn: dtYmd_(asOn), rows: rows, total: Ledger.r2(rows.reduce(function (s, r) { return s + r.amount; }, 0)), csv: csv, dueBy: h === 1 ? y + '-10-31' : (y + 1) + '-04-30' };
}
/** msme.book {asOn}: a draft journal for the interest worked out to the day and not booked before (Dr interest / Cr interest payable). */
function apiMsmeBook_(p, user) {
  var rep = apiMsmeReport_(p, user), L = function (k) { return Ledger.setting(user, k); };
  var payable = L('ledger.msme_interest_payable'), booked = 0;
  Store.find('fin.voucher', function (v) { return v.company_id === user.companyId && v.kind === 'journal' && v.status !== 'cancelled' && /^MSME interest/i.test(v.narration || ''); }).forEach(function (v) {
    Store.find('fin.voucher_line', function (l) { return l.voucher_id === v.id && !l.deleted_at && l.ledger_id === payable; }).forEach(function (l) { booked += dtNum_(l.credit) - dtNum_(l.debit); });
  });
  var add = Ledger.r2(rep.totalInterest - booked);
  if (add < 0.01) throw new DtError('invalid', 'Nothing new to book: the interest to ' + rep.asOn + ' is booked already');
  return apiVoucherSave_({ kind: 'journal', voucher_date: rep.asOn, narration: 'MSME interest to ' + rep.asOn + ' (section 16, not deductible)', lines: [{ ledger_id: L('ledger.msme_interest'), debit: add }, { ledger_id: payable, credit: add }] }, user);
}
