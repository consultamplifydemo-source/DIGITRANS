/**
 * Finance app (finance): the shared helpers that the full system keeps in files of departments this app leaves out.
 * Each block names the file it came from; the code is as it is there, less the branches that only served those departments.
 * - Purchase.gs, Receiving.gs, Sourcing.gs and the small files: names, notices, who holds a right, amount tiers, settings, dates, words,
 *   choices, and the approval sources (`dtApprovalSource_`: vouchers, party document waivers, document expiry exceptions).
 * - Purchase.gs: vendor payments (`payments.open`, `payments.create`, `payments.list`), which settle the payable open items of expense
 *   bills and opening dues (supplier bills are in the Purchase & Stores app).
 * - Payables.gs: the payment queue that Accounts confirms and the bank file in each bank account's layout (`payments.queue`,
 *   `payments.confirm`, `payments.bankFile`, `banks.layout`), without lab holds, quality claims or supplier bills.
 * - Tds.gs: TDS on an expense bill or loan interest (`dtTdsFor_`, `dtTdsLine_`) and the TDS codes (seeded, and picked on a vendor).
 * - Attendance.gs, Payroll.gs, Hr.gs, Stores.gs, Scoring.gs: dates, periods, rounding, money, HTML, unsealing.
 */
var COMMON_ACTIONS = {
  'notices.list': { fn: function (p, u) { return apiNotices_(p, u); } },
  'notices.read': { fn: function (p, u) { return apiNoticesRead_(p, u); } },
  'notices.ref': { fn: function (p, u) { var ref = dtNoticeRef_(String(p.no || '')); return { ref: ref && Store.leftOut(ref.table) ? null : ref }; } },   // finance: never a document of another department's app
  'payments.open': { p: 'fin.payment.create', fn: function (p, u) { return apiPaymentsOpen_(p, u); } },
  'payments.create': { p: 'fin.payment.create', fn: function (p, u) { return apiPaymentCreate_(p, u); } },
  'payments.list': { p: 'fin.payment.view', fn: function (p, u) { return apiPayments_(p, u); } },
  'payments.queue': { fn: function (p, u) { return apiPaymentQueue_(p, u); }, any: ['fin.payment.create', 'fin.payment.view'] },
  'payments.confirm': { fn: function (p, u) { return apiPaymentConfirm_(p, u); }, p: 'fin.payment.create' },
  'payments.bankFile': { fn: function (p, u) { return apiPaymentBankFile_(p, u); }, p: 'fin.payment.create' },   // Drop 19.4
  'banks.layout': { fn: function (p, u) { return apiBankLayout_(p, u); }, p: 'mdm.bank_account.edit' },   // Drop 19.70
  'payments.made': { fn: function (p, u) { return apiPaymentsMade_(p, u); }, any: ['fin.payment.create', 'fin.payment.view'] },   // Drop 19.69 (VendorMoney.gs)
  'payments.return': { fn: function (p, u) { return apiPaymentReturn_(p, u); }, p: 'fin.payment.create' },
  'payments.refund': { fn: function (p, u) { return apiVendorRefundCreate_(p, u); }, p: 'fin.payment.create' }
};

/* ---------------------------------------------------------------- from Purchase.gs */
function dtNames_() { var m = {}; Store.all('mdm.user', true).forEach(function (u) { m[u.id] = dtBool_(u.is_protected) && !DT_SEES_DT_ ? 'System' : u.display_name; }); return m; }   // Drop 22.2
/** An in-app notice for one person (the Notices page lists them). */
function dtNotify_(tx, userId, body, link) {
  if (!userId) return;
  tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: userId, channel: 'in_app', template: 'notice', body: dtHideDtText_(body), link: link || '', delivery_status: 'sent', sent_at: new Date() });
}
function dtItemsById_() { var m = {}; Store.all('mdm.item').forEach(function (i) { m[i.id] = i; }); return m; }
function dtUserName_(id) { var u = id ? Store.get('mdm.user', id) : null; return u ? u.display_name : ''; }
function dtVendorByParty_(partyId) { return Store.find('mdm.vendor', function (v) { return v.party_id === partyId; })[0] || null; }
function dtPSetting_(user, key, dflt) { return dtNum_(Config.setting(user.companyId, key, String(dflt))); }
function dtVendorState_(partyId) { var a = dtBillAddr_(partyId) || {}; return String(a.state_code || ''); }
function dtExpenseLedger_(user, item) { return item.expense_ledger_id || dtCategoryField_(item.item_category_id, 'default_ledger_id') || Ledger.setting(user, 'ledger.purchase_expense'); }
/**
 * Rules of a limit-type transaction (amount), lowest limit first. Each rule is a tier: a level (L3, L2…) or a role ('R:GM', a role with its
 * own limit between the department head and the owner). Above every limit the owner (L1) decides.
 * need(v) = the tier that must decide v; above(t) = the next tier up (spot purchases go one tier above their value); atLeast(t, u) = the higher of the two.
 */
function dtAmountRule_(user, code) {
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === code; })[0], today = dtDay_();
  var rules = tt ? Store.find('mdm.authority_rule', function (r) {
    return r.transaction_type_id === tt.id && r.company_id === user.companyId && (!r.valid_from || dtDay_(r.valid_from) <= today) && (!r.valid_to || dtDay_(r.valid_to) >= today);
  }).sort(function (a, b) { return dtNum_(a.limit_value) - dtNum_(b.limit_value); }) : [];
  var tiers = rules.map(function (r) { return r.role_code ? 'R:' + r.role_code : r.authority_level; });
  if (tiers[tiers.length - 1] !== 'L1') tiers.push('L1');
  var rank = function (t) { var i = tiers.indexOf(t); return i < 0 ? (t === 'L1' ? tiers.length - 1 : 0) : i; };
  return { tt: tt, rules: rules, tiers: tiers,
    need: function (v) { for (var i = 0; i < rules.length; i++) if (v <= dtNum_(rules[i].limit_value) + 1e-9) return tiers[i]; return 'L1'; },
    above: function (t) { return tiers[Math.min(rank(t) + 1, tiers.length - 1)]; },
    atLeast: function (t, u) { return rank(t) >= rank(u) ? t : u; },
    manager: function () { for (var i = 0; i < tiers.length; i++) if (tiers[i] === 'L2' || tiers[i].indexOf('R:') === 0 || tiers[i] === 'L1') return tiers[i]; return 'L1'; } };
}
/** Can this user decide at tier `need` themselves? Levels compare by seniority; 'R:<role>' needs that role; 'U:<id>' is a named person. The owner (L1) always can. */
function dtMayDecide_(user, need) {
  if (user.level === 'L1') return true;
  if (String(need).indexOf('R:') === 0) return user.roles.indexOf(need.slice(2)) >= 0;
  if (String(need).indexOf('U:') === 0) return user.id === need.slice(2);
  return LEVELS_.indexOf(user.level) <= LEVELS_.indexOf(need);
}

/** Approvals: how a document shows and what deciding it means (approvals.list and approvals.decide in Sales.gs). */
function dtApprovalSource_(table) {
  if (table === 'fin.voucher') return VOUCHER_SOURCE_;   // Drop 10.1: vouchers and expense bills above the poster's tier
  if (table === 'mdm.party_document') return WAIVER_SOURCE_;
  if (table === 'mdm.party_doc_exception') return EXPIRY_SOURCE_;   // Drop 17.2
  throw new DtError('setup', 'No approval handler for ' + table);
}

/* ---------------------------------------------------------------- from Receiving.gs: who holds a right, settings */
/** Active users (not the DigiTrans account) who hold a permission. */
function dtUsersWith_(user, perm) {
  var company = Store.get('mdm.company', user.companyId);
  return Store.find('mdm.user', function (u) { return u.status === 'active' && !dtBool_(u.is_protected); }).filter(function (u) { return Auth.context(u, company, '').can(perm); });
}
function dtUsersInRole_(role) {
  // only current roles that are switched on (an ended or switched-off role no longer brings notices)
  var ids = {}; Store.find('mdm.user_role', function (r) { var ro = Store.get('mdm.role', r.role_id) || {}; return (r.role_code === role || ro.code === role) && dtRoleCurrent_(r) && dtRoleOn_(ro); }).forEach(function (r) { ids[r.user_id] = true; });
  return Store.find('mdm.user', function (u) { return ids[u.id] && u.status === 'active' && !dtBool_(u.is_protected); });
}
function dtSetting_(user, key, dflt) { return String(Config.setting(user.companyId, key, dflt)); }
/* ---------------------------------------------------------------- from Sourcing.gs: notices */
function dtFmt_(d) { return d ? Utilities.formatDate(dtDay_(d), 'Asia/Kolkata', 'dd-MM-yyyy') : ''; }
/**
 * Drop 19.29: a person's notices from the latest rows of the notices tab only (it only grows: every page open read the whole year to
 * count the unread). The latest NOTICE_TAIL_ rows of the company hold weeks of notices; older ones are kept, just not listed.
 */
var NOTICE_TAIL_ = 3000;
function dtMyNotices_(user) {
  // Drop 19.44: read once a call (me counts the unread and the critical ones); a save starts a new memo, so nothing stale is kept
  var m = dtMyNotices_._m; if (m && m.memo === Store._memo && m.known && m.known === Store._known['wf.notification'] && m.user === user.id) { Store._read('wf.notification'); return m.rows.slice(); }   // a write to the notices drops their _known, so they are read again
  var mine = function (n) { return n.recipient_kind === 'user' && n.recipient_id === user.id && n.channel === 'in_app'; }, rows;
  try { rows = Store.tail('wf.notification', NOTICE_TAIL_).filter(mine); } catch (e) { rows = Store.find('wf.notification', mine); }
  dtMyNotices_._m = { memo: Store._memo, known: Store._known['wf.notification'], user: user.id, rows: rows };
  return rows.slice();
}
function apiNotices_(p, user) {
  return dtMyNotices_(user)
    .sort(function (a, b) { return new Date(b.sent_at || b.created_at) - new Date(a.sent_at || a.created_at); }).slice(0, 100)
    .map(function (n) {
      // Drop 19.29: a document number in the text is looked up when the notice is opened (notices.ref), not for every notice listed (it read ~30 tabs a list)
      var parts = String(n.link || '').split('|'), ref = parts.length === 3 ? { table: parts[1], id: parts[2] } : null, no = ref ? '' : (String(n.body || '').match(/[A-Z]{1,6}\/[0-9A-Z-]+\/[0-9]{1,6}/) || [''])[0];
      return { id: n.id, body: n.body, link: parts[0], ref: ref, refNo: no, at: n.sent_at || n.created_at, unread: !n.read_at, read: n.read_at || '', kind: n.template || '' };
    });
}
/** Drop 7.1: a notice that names a document number ("PO/26-27/0007") opens that document. */
function dtNoticeRef_(body) {
  var toks = String(body || '').match(/[A-Z]{1,6}\/[0-9A-Z-]+\/[0-9]{1,6}/g);
  if (!toks || typeof NUMBER_TARGETS === 'undefined') return null;
  for (var i = 0; i < toks.length; i++) {
    var keys = Object.keys(NUMBER_TARGETS);
    for (var k = 0; k < keys.length; k++) {
      var t = NUMBER_TARGETS[keys[k]], hit;
      try { hit = Store.find(t[0], function (r) { return r[t[1]] === toks[i]; })[0]; } catch (e) { hit = null; }
      if (hit) return { table: t[0], id: hit.id, no: toks[i] };
    }
  }
  return null;
}
/** Marks the person's notices read;  */
function apiNoticesRead_(p, user) {
  var mine = dtMyNotices_(user).filter(function (n) { return !n.read_at && (!p.ids || p.ids.indexOf(n.id) >= 0); });
  if (mine.length) Tx.run('notices_read', user, function (tx) { var now = new Date(); mine.forEach(function (n) { tx.update('wf.notification', n.id, { read_at: now }); }); });
  return apiNotices_({}, user);
}
function dtUnread_(user) { return dtMyNotices_(user).filter(function (n) { return !n.read_at; }).length; }

/* ---------------------------------------------------------------- from DebitNotes.gs, LandedCost.gs, Production.gs, Storage.gs: small helpers */
function dtChoices_(table, col) { return (Config.table(table).cols.filter(function (x) { return x.n === col; })[0] || { ch: '' }).ch.split(',').filter(String); }
function dtOptLabel_(code) { return String(code || '').replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }); }
function dtPrNo_(v) { var n = Number(String(v === undefined || v === null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; }
function dtWords_(code) { return String(code || '').replace(/_/g, ' '); }
function dtBranchName_(id) { return (Store.get('mdm.branch', id) || {}).name || ''; }   // from Stores.gs
function dtPeriod_(d) { return Utilities.formatDate(new Date(d), 'Asia/Kolkata', 'yyyy-MM'); }   // from Scoring.gs

/* ---------------------------------------------------------------- from Attendance.gs, Payroll.gs, Hr.gs: dates, periods, rounding, money, HTML, unsealing */
var DT_NOW_ = null;   // tests may set the clock (from StockCount.gs)
function dtAttNow_() { return DT_NOW_ ? DT_NOW_() : new Date(); }
function dtYmd_(v) {
  if (!v) return '';
  if (v instanceof Date) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return v.getFullYear() + '-' + p(v.getMonth() + 1) + '-' + p(v.getDate()); }
  var s = String(v).trim(); if (/^\d{4}-\d\d-\d\d$/.test(s)) return s;
  var d = new Date(s); return isNaN(d.getTime()) ? '' : dtYmd_(d);   // a timestamp: the local (India) day
}
function dtIstYmd_(d) { return Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd'); }
function dtDateIn_(v) { if (!v) return ''; var d = new Date(v); return isNaN(d.getTime()) ? 'bad' : dtDay_(d); }
function dtR2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function dtR0_(n) { return Math.round(Number(n) || 0); }
function dtPeriodAdd_(period, n) { var y = Number(period.slice(0, 4)), m = Number(period.slice(5, 7)) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12 + 1; return y + '-' + (m < 10 ? '0' : '') + m; }
function dtPayJson_(v, dflt) { if (!v) return dflt; try { return JSON.parse(v); } catch (e) { return dflt; } }
function dtMoney_(n) { var v = dtR2_(n), neg = v < 0; v = Math.abs(v); var s = v.toFixed(2).split('.'), x = s[0], last = x.slice(-3), rest = x.slice(0, -3); if (rest) last = ',' + last; rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ','); return (neg ? '-' : '') + '₹' + rest + last + '.' + s[1]; }
function dtHtmlEsc_(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function dtUnseal_(v) { try { return v ? Crypto.dec(String(v)) : ''; } catch (e) { return ''; } }

/* ---------------------------------------------------------------- from Tds.gs */

/** The TDS on a bill of `taxable` from a vendor on a date, or null. */
function dtTdsFor_(user, partyId, taxable, date, codeId) {
  if (Config.setting(user.companyId, 'tds.enabled', 'no') !== 'yes') return null;
  var v = dtVendorByParty_(partyId) || {}, tc = Store.get('mdm.tax_code', codeId || v.tds_tax_code_id);
  if (!tc || tc.kind !== 'tds') return null;
  var fy = Ledger.year(user, date), from = new Date(fy.start_date), to = new Date(fy.end_date);
  var inYear = function (d) { d = new Date(d); return d >= from && d <= to; };
  // finance: expense bills and loan interest count towards the yearly limit (supplier bills and landed costs are in the Purchase & Stores app)
  var done = [].concat(Store.find('fin.voucher', function (b) { return b.kind === 'expense_bill' && b.party_id === partyId && b.status === 'posted' && inYear(b.vendor_bill_date); })   // Drop 10.6: expense bills count towards the yearly limit too
      .map(function (b) { return { value: dtNum_(b.taxable_value), base: dtNum_(b.tds_base) || (dtNum_(b.tds_amount) ? dtNum_(b.taxable_value) : 0) }; }))
    .concat(Config.has('fin.borrowing_txn') ? Store.find('fin.borrowing_txn', function (b) { return b.party_id === partyId && b.status === 'posted' && dtNum_(b.tds_gross) > 0 && inYear(b.txn_date); })   // Drop 11.2: interest on loans
      .map(function (b) { return { value: dtNum_(b.tds_gross), base: dtNum_(b.tds_base) }; }) : []);
  var ytd = done.reduce(function (s, x) { return s + x.value; }, 0), taxedYtd = done.reduce(function (s, x) { return s + x.base; }, 0);
  var single = tc.threshold_single === '' || tc.threshold_single == null ? null : dtNum_(tc.threshold_single);
  var annual = tc.threshold_annual === '' || tc.threshold_annual == null ? null : dtNum_(tc.threshold_annual);
  var base = 0, note = '';
  if (tc.threshold_mode === 'annual_excess') {
    var lim = annual || 0;
    base = Math.max(0, ytd + taxable - lim) - Math.max(0, ytd - lim);
    if (base > 0 && base < taxable) note = 'Only the value above ₹' + lim.toLocaleString('en-IN') + ' in the year is taxed';
  } else if (single === null && annual === null) base = taxable;
  else if (annual !== null && ytd + taxable > annual) { base = taxable + Math.max(0, ytd - taxedYtd); if (ytd - taxedYtd > 0.5) note = 'Yearly limit passed: earlier bills of ₹' + Ledger.r2(ytd - taxedYtd).toLocaleString('en-IN') + ' are taxed with this one'; }
  else if (single !== null && taxable > single) base = taxable;
  base = Ledger.r2(base);
  if (base <= 0) return { tc: tc, base: 0, rate: 0, amount: 0, note: 'Below the TDS limit' };
  var party = dtParty_(partyId), rate = dtNum_(tc.rate);
  if (v.tds_lower_rate !== '' && v.tds_lower_rate != null && v.tds_lower_valid_to && dtDay_(v.tds_lower_valid_to) >= dtDay_(date)) { rate = dtNum_(v.tds_lower_rate); note = (note ? note + '; ' : '') + 'Lower-deduction certificate ' + (v.tds_lower_cert_no || ''); }
  if (!party.pan_last4 && !party.pan) { rate = Math.max(rate, 20); note = (note ? note + '; ' : '') + 'No PAN: 20%'; }
  return { tc: tc, base: base, rate: rate, amount: Math.round(base * rate / 100), note: note };
}

/** Journal lines for a deduction: credit TDS payable, with the tax line the TDS register reads. */
function dtTdsLine_(user, t, party) {
  if (!t || !t.amount) return null;
  return { ledger_id: Ledger.setting(user, 'ledger.tds_payable'), credit: t.amount, line_narration: 'TDS ' + (t.tc.section || '') + ' @ ' + t.rate + '%',
    tax: { tax_code_id: t.tc.id, component: 'tds', direction: 'deducted_by_us', taxable_value: t.base, rate: t.rate, party_gstin: party.gstin || '' } };
}

/** TDS codes for the vendor screen. */
function dtTdsCodes_(user) {
  return Store.find('mdm.tax_code', function (t) { return t.kind === 'tds' && (!t.valid_to || dtDay_(t.valid_to) >= dtDay_()); })
    .map(function (t) { return { id: t.id, name: t.name, section: t.section, rate: dtNum_(t.rate) }; }).sort(function (a, b) { return String(a.section).localeCompare(String(b.section)) || a.rate - b.rate; });
}

/**
 * [section (row of the table in s.393(1), Income-tax Act 2025), name, payee kind, rate %, single-bill limit, yearly limit, mode, 1961 section, name before Drop 5.3.1].
 * Rows and rates as on the Income Tax Department's TDS rates for tax year 2026-27; limits as before.
 */
var TDS_CODES_ = [
  ['393(1) 6(i)', 'TDS 393(1) 6(i) contractor (individual or HUF) 1% (was 194C)', 'individual_huf', 1, 30000, 100000, 'single_or_annual', '194C', 'TDS 194C contractor (individual or HUF) 1%'],
  ['393(1) 6(i)', 'TDS 393(1) 6(i) contractor (others) 2% (was 194C)', 'others', 2, 30000, 100000, 'single_or_annual', '194C', 'TDS 194C contractor (others) 2%'],
  ['393(1) 6(iii)', 'TDS 393(1) 6(iii) professional fees 10% (was 194J)', 'any', 10, null, 50000, 'single_or_annual', '194J', 'TDS 194J professional fees 10%'],
  ['393(1) 6(iii)', 'TDS 393(1) 6(iii) technical services 2% (was 194J)', 'any', 2, null, 50000, 'single_or_annual', '194J', 'TDS 194J technical services 2%'],
  ['393(1) 2(ii)', 'TDS 393(1) 2(ii) rent of land or building 10% (was 194I)', 'any', 10, 50000, null, 'single_or_annual', '194I', 'TDS 194I rent of land or building 10%'],
  ['393(1) 2(ii)', 'TDS 393(1) 2(ii) rent of plant or machinery 2% (was 194I)', 'any', 2, 50000, null, 'single_or_annual', '194I', 'TDS 194I rent of plant or machinery 2%'],
  ['393(1) 1(ii)', 'TDS 393(1) 1(ii) commission or brokerage 2% (was 194H)', 'any', 2, null, 20000, 'single_or_annual', '194H', 'TDS 194H commission or brokerage 2%'],
  ['393(1) 5(iii)', 'TDS 393(1) 5(iii) interest on loans 10% (was 194A)', 'any', 10, null, 10000, 'single_or_annual', '194A', 'TDS 194A interest 10%'],
  ['393(1) 8(ii)', 'TDS 393(1) 8(ii) purchase of goods 0.1% (was 194Q)', 'any', 0.1, null, 5000000, 'annual_excess', '194Q', 'TDS 194Q purchase of goods 0.1%']
];
/** The section to print for a bill: the 1961 one for a bill dated before the 2025 Act came in (1 April 2026). */
function dtTdsSectionOn_(tc, date) { return tc && tc.old_section && date && Utilities.formatDate(new Date(date), 'Asia/Kolkata', 'yyyy-MM-dd') < '2026-04-01' ? tc.old_section : (tc && tc.section) || ''; }

/* ---------------------------------------------------------------- from Purchase.gs: vendor payments (expense bills and opening dues) */
function apiPaymentsOpen_(p, user) {
  var open = Store.find('fin.open_item', function (x) { return x.side === 'payable' && dtNum_(x.balance) > 0.005 && (x.kind === 'bill' || x.kind === 'opening') });
  var by = {};
  open.forEach(function (x) { (by[x.party_id] = by[x.party_id] || []).push(x); });
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, kind: b.account_kind, name: l.name || b.bank_name }; });
  // Drop 19.66: what is overdue, and what falls due in the next 7 days, by vendor (MSME vendors marked)
  var today0 = dtDay_(), wk = dtAddDays_(today0, 7), sum = { late: 0, week: 0, vendors: [] }, vs = {};
  open.forEach(function (x) { var d = x.due_date ? dtDay_(x.due_date) : today0, b = dtNum_(x.balance), k = d < today0 ? 'late' : d <= wk ? 'week' : ''; if (!k) return; sum[k] += b; var v = vs[x.party_id] = vs[x.party_id] || { partyId: x.party_id, late: 0, week: 0 }; v[k] += b; });
  sum.vendors = Object.keys(vs).map(function (k) { var v = vs[k], pt = dtParty_(k); return { partyId: k, name: pt.name, late: Ledger.r2(v.late), week: Ledger.r2(v.week), msme: !!pt.msme_category && pt.msme_category !== 'none' }; })
    .sort(function (a, b) { return (b.msme - a.msme) || (b.late - a.late) || (b.week - a.week); });
  sum.late = Ledger.r2(sum.late); sum.week = Ledger.r2(sum.week);
  return { banks: banks, cashLimit: dtPSetting_(user, 'cash.payment_limit', 10000), soon: sum, vendors: Object.keys(by).map(function (pid) {
    var pt = dtParty_(pid), today = dtDay_();
    return { partyId: pid, name: pt.name, due: Ledger.r2(by[pid].reduce(function (s, x) { return s + dtNum_(x.balance); }, 0)),
      bills: by[pid].sort(function (a, b) { return new Date(a.due_date) - new Date(b.due_date); }).map(function (x) { return { id: x.id, no: x.document_no, date: x.document_date, due: x.due_date, balance: dtNum_(x.balance), late: dtDay_(x.due_date) < today }; }) };
  }).sort(function (a, b) { return a.name.localeCompare(b.name); }) };
}

function apiPaymentCreate_(p, user) {
  if (user.modules.C5 === false) throw new DtError('module_off', 'msg.module_off');
  var amt = Ledger.r2(p.amount), mode = p.mode || 'neft_rtgs', errs = [];
  var v = dtVendorByParty_(p.partyId);
  if (!v) errs.push({ field: 'partyId', message: 'Pick a vendor' });
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount paid' });
  if (['cash', 'cheque', 'neft_rtgs', 'upi'].indexOf(mode) < 0) errs.push({ field: 'mode', message: 'Pick how it was paid' });
  var limit = dtPSetting_(user, 'cash.payment_limit', 10000), date = dtDay_(p.payment_date);
  if (mode === 'cash') {
    var sameDay = Store.find('fin.payment', function (x) { return x.party_id === p.partyId && x.mode === 'cash' && x.status === 'posted' && dtDay_(x.payment_date).getTime() === date.getTime(); }).reduce(function (s, x) { return s + dtNum_(x.amount); }, 0);
    if (sameDay + amt > limit) errs.push({ field: 'amount', message: 'Cash payments to one party above ₹' + limit.toLocaleString('en-IN') + ' in a day are not allowed as an expense (Income Tax s.40A(3)). Pay by bank or UPI.' });
  }
  if (['cheque', 'neft_rtgs', 'upi'].indexOf(mode) >= 0 && !String(p.instrument_no || '').trim()) errs.push({ field: 'instrument_no', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; });
  var bank = p.bank_account_id ? banks.filter(function (b) { return b.id === p.bank_account_id; })[0] : (mode === 'cash' ? banks.filter(function (b) { return b.account_kind === 'cash'; })[0] : banks.filter(function (b) { return b.account_kind !== 'cash'; })[0]);
  if (!bank) throw new DtError('setup', 'No cash or bank account set up');
  if ((mode === 'cash') !== (bank.account_kind === 'cash')) throw new DtError('invalid', 'invalid', [{ field: 'bank_account_id', message: mode === 'cash' ? 'Cash comes from the cash account' : 'Pick a bank account' }]);
  var pt = dtParty_(p.partyId), res = {};
  Tx.run('payment_create', user, function (tx) {
    var pay = tx.insert('fin.payment', { payment_no: Numbers.next(tx, user, 'payment', date), payment_date: date, party_id: pt.id, bank_account_id: bank.id, mode: mode, instrument_no: p.instrument_no || '', amount: amt, paid_by: user.id, status: 'posted' });
    var je = Ledger.post(tx, user, { voucherType: 'payment', date: date, sourceTable: 'fin.payment', sourceId: pay.id, module: 'C5', narration: 'Paid to ' + pt.name + ' · ' + pay.payment_no,
      lines: [{ ledger_id: v.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), debit: amt, party_id: pt.id, _pay: true }, { ledger_id: bank.ledger_id, credit: amt }] });
    tx.update('fin.payment', pay.id, { journal_entry_id: je.id });
    dtBrcTaken_(tx, je, bank.ledger_id); dtPdcTaken_(tx, 'payment', pay.id);   // Drop 10.4
    var debit = tx.insert('fin.open_item', { party_id: pt.id, side: 'payable', kind: 'payment', journal_line_id: je._lines.filter(function (l) { return l._pay; })[0]._line.id,
      document_no: pay.payment_no, document_date: date, due_date: date, amount: -amt, balance: -amt, status: 'open' });
    var left = amt, chosen = p.billIds || [];
    var bills = Store.find('fin.open_item', function (x) { return x.party_id === pt.id && x.side === 'payable' && (x.kind === 'bill' || x.kind === 'opening') && dtNum_(x.balance) > 0.005; })
      .sort(function (a, b) { var ca = chosen.indexOf(a.id) >= 0 ? 0 : 1, cb = chosen.indexOf(b.id) >= 0 ? 0 : 1; return ca - cb || new Date(a.due_date) - new Date(b.due_date); });
    res.settled = [];
    bills.forEach(function (b) {
      if (left <= 0.005) return;
      var take = Ledger.r2(Math.min(left, dtNum_(b.balance)));
      tx.insert('fin.allocation', { from_open_item_id: debit.id, to_open_item_id: b.id, amount: take, allocated_on: date, discount_amount: 0 });
      var nb = Ledger.r2(dtNum_(b.balance) - take);
      tx.update('fin.open_item', b.id, { balance: nb, status: nb <= 0.005 ? 'settled' : 'part_settled' });
      left = Ledger.r2(left - take); res.settled.push({ no: b.document_no, amount: take });
    });
    tx.update('fin.open_item', debit.id, { balance: -left, status: left <= 0.005 ? 'settled' : left < amt ? 'part_settled' : 'open' });
    res.id = pay.id; res.no = pay.payment_no; res.advance = left;
  });
  return res;
}

function apiPayments_(p, user) {
  return Store.find('fin.payment', function (x) { return x.company_id === user.companyId; }).map(function (x) {
    return { id: x.id, no: x.payment_no, date: x.payment_date, vendor: dtParty_(x.party_id).name, amount: dtNum_(x.amount), mode: x.mode, status: x.status };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

/* ---------------------------------------------------------------- from Payables.gs: the payment queue and the bank file */
function apiPaymentQueue_(p, user) {
  var today = dtDay_();   // finance: the payable open items of expense bills and opening dues (no supplier bills, lab holds or quality claims here)
  var creditOf = {};   // final fix M4: each vendor's credits (payable items below nil: advances, notes) added up once, not once per bill
  Store.find('fin.open_item', function (y) { return y.side === 'payable' && dtNum_(y.balance) < -0.005; }).forEach(function (y) { creditOf[y.party_id] = (creditOf[y.party_id] || 0) - dtNum_(y.balance); });
  var rows = Store.find('fin.open_item', function (x) { return x.side === 'payable' && (x.kind === 'bill' || x.kind === 'opening') && dtNum_(x.balance) > 0.005; }).map(function (x) {
    var v = dtVendorByParty_(x.party_id) || {}, credit = creditOf[x.party_id] || 0;
    return { id: x.id, version: x.version, vendorId: x.party_id, vendor: dtParty_(x.party_id).name, bill: x.document_no, billId: '', po: '', date: x.document_date, due: x.due_date,
      late: dtDay_(x.due_date) < today, amount: dtNum_(x.amount), balance: dtNum_(x.balance), held: '', claim: 0, advance: Ledger.r2(credit),
      term: (Store.get('mdm.payment_term', v.payment_term_id) || {}).name || '', tds: v.tds_section || '' };
  }).sort(function (a, b) { return new Date(a.due) - new Date(b.due); });
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, kind: b.account_kind, name: l.name || b.bank_name }; });
  return { mode: dtSetting_(user, 'purchase.payment_mode', 'pay_here'), rows: rows, banks: banks, total: Ledger.r2(rows.reduce(function (s, r) { return s + r.balance; }, 0)),
    dueNow: Ledger.r2(rows.filter(function (r) { return dtDay_(r.due) <= today && !r.held; }).reduce(function (s, r) { return s + r.balance; }, 0)), canPay: user.can('fin.payment.create') };
}
/** Accounts confirms a payment made (in DigiTrans or outside it): the reference closes the purchase cycle. p: {id, amount?, mode, reference, paid_on, bank_account_id}. */
/**
 * Drop 19.4: payments.bankFile {ids}: the ticked bills of the queue as one row per vendor for the bank's bulk upload (CSV): the main
 * active bank account of a verified party (a changed account sends the party back for verification, Drop 17.3), the bills' balances
 * added up, the bill numbers as narration. Vendors without one are listed apart. Logged as an export; payments are confirmed as before.
 */
function apiPaymentBankFile_(p, user) {
  var ids = (p.ids || []).filter(function (x) { return typeof x === 'string'; }), by = {}, order = [];
  if (!ids.length) throw new DtError('invalid', 'Tick the bills to pay', [{ field: 'ids', message: 'Tick the bills to pay' }]);
  ids.forEach(function (id) {
    var x = Store.get('fin.open_item', id); if (!x || x.company_id !== user.companyId || x.side !== 'payable' || dtNum_(x.balance) <= 0.005) return;
    if (!by[x.party_id]) { by[x.party_id] = { amount: 0, bills: [] }; order.push(x.party_id); }
    by[x.party_id].amount = Ledger.r2(by[x.party_id].amount + dtNum_(x.balance)); by[x.party_id].bills.push(String(x.document_no || '').split(' (')[0]);
  });
  // Drop 19.70: the file is in the layout of the bank account it is paid from (the one picked, else the one printed on bills, else the first)
  var ourBanks = Store.find('mdm.bank_account', function (x) { return x.company_id === user.companyId && x.account_kind !== 'cash' && !x.deleted_at; });
  var from = (p.bank_account_id && ourBanks.filter(function (x) { return x.id === p.bank_account_id; })[0]) || ourBanks.filter(function (x) { return dtBool_(x.is_default_receipt); })[0] || ourBanks[0] || null;
  var lay = dtBankLayout_(from), ours = { account: from && from.account_no ? Crypto.dec(from.account_no) : '', ifsc: from ? from.ifsc || '' : '' };
  var needs = function (f) { return lay.cols.some(function (c) { return c.f === f; }); };
  if (needs('debit_account') && !ours.account) throw new DtError('invalid', 'invalid', [{ field: 'bank_account_id', message: 'The bank file needs our account number: enter it on ' + ((Store.get('mdm.ledger', from ? from.ledger_id : '') || {}).name || 'the bank account') + ' (Chart of accounts › Bank and cash accounts)' }]);
  var lines = [], missing = [], total = 0, today = dtDay_();
  order.forEach(function (pid) {
    var g = by[pid], pt = Store.get('mdm.party', pid) || {}, name = dtPartyLegal_(pt);
    var acc = dtBanks_(pid).sort(function (a, b) { return (dtBool_(b.is_primary) ? 1 : 0) - (dtBool_(a.is_primary) ? 1 : 0); })[0];
    var why = pt.verification !== 'verified' ? 'The party is not verified' : !acc ? 'No bank account on the party' : !acc.ifsc ? 'No IFSC' : '';
    if (why) { missing.push({ vendor: name, amount: g.amount, why: why }); return; }
    var ct = (needs('email') || needs('mobile')) ? dtPartyContacts_(pid) : {};
    lines.push({ name: acc.holder_name || name, account: Crypto.dec(acc.account_no), ifsc: acc.ifsc, amount: g.amount, bills: g.bills, email: ct.email || '', mobile: String(ct.whatsapp || '').replace(/^91(?=\d{10}$)/, ''), gstin: pt.gstin || '' });
    total = Ledger.r2(total + g.amount);
  });
  var rows = (lay.header ? [lay.cols.map(function (c) { return c.h || c.f; })] : []).concat(lines.map(function (ln) { return lay.cols.map(function (c) { return dtBankCell_(c, ln, lay, ours, today); }); }));
  var quote = function (v) { v = String(v); return lay.sep === ',' && /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  Tx.run('payment_bank_file', user, function (tx) { tx.log('fin.payment', user.companyId, 'export', 'Vendor bank file made (' + lines.length + ' vendors, ' + total.toFixed(2) + ')' + (from ? ' from ' + ((Store.get('mdm.ledger', from.ledger_id) || {}).name || from.bank_name) : '')); });
  var csv = rows.map(function (x) { return x.map(quote).join(lay.sep); }).join('\n');
  return { fileName: 'vendor-payments-' + dtYmd_(today) + '.' + (lay.ext || 'csv'), csv: csv, mime: lay.ext === 'txt' ? 'text/plain' : 'text/csv', count: lines.length, total: total, missing: missing,
    from: from ? from.id : '', custom: !!(from && from.payment_file_layout) };
}
function apiPaymentConfirm_(p, user) {
  var x = Store.get('fin.open_item', p.id); if (!x || x.side !== 'payable' || x.kind !== 'bill') throw new DtError('not_found', 'Not found');
  if (dtNum_(x.balance) <= 0.005) throw new DtError('invalid', 'Already paid');
  if (!String(p.reference || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reference', message: 'The payment reference (UTR, cheque or UPI number)' }]);
  var r = apiPaymentCreate_({ partyId: x.party_id, amount: p.amount || dtNum_(x.balance), mode: p.mode || 'neft_rtgs', instrument_no: p.reference, payment_date: p.paid_on, bank_account_id: p.bank_account_id, billIds: [x.id] }, user);
  var out = apiPaymentQueue_({}, user); out.result = r; return out;
}
/**
 * Drop 19.70: the bank file in the layout of each of our bank accounts (mdm.bank_account.payment_file_layout). Banks change their
 * bulk-upload layouts and differ by product, so the layout is set once from the bank's sample file: the columns in order, their
 * headings, separator, heading row, date format, fixed text. Without one the file stays the Drop 19.4 layout.
 */
var BANK_FILE_FIELDS_ = ['name', 'account', 'ifsc', 'amount', 'narration', 'bills', 'type', 'debit_account', 'debit_ifsc', 'date', 'email', 'mobile', 'gstin', 'text'];
var BANK_FILE_SEPS_ = { ',': 'comma', '|': 'pipe', '\t': 'tab', ';': 'semicolon' };
var BANK_FILE_DATES_ = ['dd-MM-yyyy', 'dd/MM/yyyy', 'yyyy-MM-dd', 'ddMMyyyy', 'dd-MMM-yyyy'];
var BANK_FILE_DEFAULT_ = { sep: ',', header: true, excelText: true, date: 'dd-MM-yyyy', ext: 'csv',
  cols: [{ f: 'name', h: 'Beneficiary name' }, { f: 'account', h: 'Account number' }, { f: 'ifsc', h: 'IFSC' }, { f: 'amount', h: 'Amount' }, { f: 'narration', h: 'Narration', max: 60 }] };
/** The layout of one of our bank accounts, or the standard one. */
function dtBankLayout_(acc) {
  var x = acc && acc.payment_file_layout; if (typeof x === 'string') { try { x = x ? JSON.parse(x) : null; } catch (e) { x = null; } }
  return x && x.cols && x.cols.length ? x : JSON.parse(JSON.stringify(BANK_FILE_DEFAULT_));
}
/** Checks a layout sent from the screen; null clears it (the standard layout). */
function dtBankLayoutIn_(x) {
  if (x === null || x === '' || x === undefined) return null;
  var errs = [], cols = Array.isArray(x.cols) ? x.cols : [];
  if (!BANK_FILE_SEPS_[x.sep]) errs.push({ field: 'sep', message: 'Pick the separator' });
  if (BANK_FILE_DATES_.indexOf(x.date || 'dd-MM-yyyy') < 0) errs.push({ field: 'date', message: 'Pick the date format' });
  if (!cols.length || cols.length > 30) errs.push({ field: 'cols', message: 'Add the columns of the bank\'s file (1 to 30)' });
  var out = cols.map(function (c, i) {
    var f = String(c.f || ''), h = String(c.h || '').trim().slice(0, 60), v = String(c.v || '').trim().slice(0, 60), max = Math.floor(dtNum_(c.max));
    if (BANK_FILE_FIELDS_.indexOf(f) < 0) errs.push({ field: 'col' + i, message: 'Pick what goes in column ' + (i + 1) });
    if (f === 'text' && !v) errs.push({ field: 'colv' + i, message: 'Enter the text for column ' + (i + 1) });
    if (max < 0 || max > 250) errs.push({ field: 'colm' + i, message: 'Most characters: 0 to 250' });
    var o = { f: f, h: h }; if (f === 'text') o.v = v; if (max) o.max = max; return o;
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  return { sep: x.sep, header: !!x.header, excelText: !!x.excelText, date: x.date || 'dd-MM-yyyy', ext: x.ext === 'txt' ? 'txt' : 'csv', cols: out };
}
/** banks.layout {id, version, layout}: the bank file layout of one of our bank accounts (layout null = the standard one). */
function apiBankLayout_(p, user) {
  var b = Store.get('mdm.bank_account', p.id); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (b.account_kind === 'cash') throw new DtError('invalid', 'A cash account has no bank file');
  var lay = dtBankLayoutIn_(p.layout);
  Tx.run('bank_layout', user, function (tx) {
    tx.update('mdm.bank_account', b.id, { payment_file_layout: lay ? JSON.stringify(lay) : '' }, p.version);
    tx.log('mdm.bank_account', b.id, 'update', lay ? 'Bank file layout: ' + lay.cols.map(function (c) { return c.h || c.f; }).join(BANK_FILE_SEPS_[lay.sep] === 'tab' ? ' / ' : lay.sep) : 'Bank file layout: standard');
  });
  var nb = Store.get('mdm.bank_account', b.id);
  return { id: nb.id, version: nb.version, layout: dtBankLayout_(nb), custom: !!lay };
}
/** One cell of the bank file for a vendor's line. */
function dtBankCell_(c, ln, lay, ours, today) {
  var v = '';
  switch (c.f) {
    case 'name': v = ln.name; break;
    case 'account': v = (lay.excelText ? "'" : '') + ln.account; break;
    case 'ifsc': v = ln.ifsc; break;
    case 'amount': v = ln.amount.toFixed(2); break;
    case 'narration': v = 'Bills ' + ln.bills.join(', '); break;
    case 'bills': v = ln.bills.join(' '); break;
    case 'type': v = ln.amount >= 200000 ? 'RTGS' : 'NEFT'; break;   // RTGS from ₹2,00,000
    case 'debit_account': v = (lay.excelText ? "'" : '') + ours.account; break;
    case 'debit_ifsc': v = ours.ifsc; break;
    case 'date': v = Utilities.formatDate(today, 'Asia/Kolkata', lay.date); break;
    case 'email': v = ln.email; break;
    case 'mobile': v = ln.mobile; break;
    case 'gstin': v = ln.gstin; break;
    case 'text': v = c.v || ''; break;
  }
  v = String(v == null ? '' : v).replace(/[\r\n]+/g, ' ');
  if (lay.sep !== ',') v = v.split(lay.sep).join(' ');   // the separator never inside a value
  return c.max ? v.slice(0, c.max) : v;
}

/* ---------------------------------------------------------------- from Intercompany.gs: the group companies a company has linked (Consol.gs) */
function dtIcCo_(id) { return Store.acrossCompanies(function () { return Store.get('mdm.company', id); }) || {}; }
/** The group companies a company has linked: other company id → {entityId, name, partyId}. */
function dtIcLinks_(companyId) {
  var out = {};
  Store.acrossCompanies(function () { return Store.find('mdm.group_entity', function (g) { return g.company_id === companyId && g.company_ref_id && g.status === 'active'; }); })
    .forEach(function (g) { if (g.company_ref_id !== companyId && !out[g.company_ref_id]) out[g.company_ref_id] = { entityId: g.id, name: g.name, partyId: g.party_id || '' }; });
  return out;
}

/* ---------------------------------------------------------------- from Work.gs: files and people for the licence register (Records.gs) */
function dtWkJson_(v) { var x = v; if (typeof v === 'string') { try { x = JSON.parse(v || '[]'); } catch (e) { x = []; } } return Array.isArray(x) ? x : []; }
/** People who hold a right, for a picker (finance: designations come from employee records, which are in the HR app). */
function dtWkPeople_(user, perm) {
  return dtUsersWith_(user, perm).map(function (u) { return { id: u.id, name: u.display_name, title: '' }; })
    .sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
}
/** Files to Drive (documents › work) before the save; call dtDocsTrash_ when the save fails. */
function dtWkFiles_(list) {
  var errs = [], files = dtVoucherFilesIn_(list, errs), made = [];
  if (files.length > 5) errs.push({ field: 'files', message: 'At most 5 files' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (files.length) {
    var root = dtDocsRoot_(), it = root.getFoldersByName('work'), f0 = it.hasNext() ? it.next() : root.createFolder('work');
    files.forEach(function (f) { var file = f0.createFile(Utilities.newBlob(f.bytes, f.mime, f.name.replace(/\.[a-z0-9]+$/i, '') + '.' + f.ext)); made.push({ fileId: file.getId(), name: file.getName(), mime: f.mime, kb: f.kb }); });
  }
  return made;
}
function dtWkSave_(made, fn) { try { return fn(); } catch (e) { dtDocsTrash_(made); throw e; } }
function dtWkFileOut_(list, fileId) {
  var a = list.filter(function (x) { return x.fileId === fileId; })[0]; if (!a) throw new DtError('not_found', 'Not found');
  var f; try { f = DriveApp.getFileById(a.fileId); } catch (e) { throw new DtError('not_found', 'The file is no longer in Drive'); }
  var blob = f.getBlob(); return { name: a.name, dataUrl: 'data:' + (a.mime || blob.getContentType()) + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}
function dtWkFilesShow_(v) { return dtWkJson_(v).map(function (a) { return { fileId: a.fileId, name: a.name }; }); }
/** The ids sent, kept only when they work here. */
function dtWkIds_(list, people) { var ok = {}; people.forEach(function (x) { ok[x.id] = true; }); var seen = {}; return (list || []).map(String).filter(function (x) { if (!ok[x] || seen[x]) return false; seen[x] = true; return true; }); }
