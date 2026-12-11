/**
 * Sales app (sales): the shared helpers that the full system keeps in files of departments this app leaves out.
 * Each block names the file it came from; the code is as it is there, less the branches that only served those departments.
 * - Purchase.gs, Receiving.gs, Sourcing.gs and the small files: names, notices, who holds a right, settings, dates, words, choices,
 *   the checklist in force (dispatch checks on deliveries), and the approval sources (`dtApprovalSource_`: quotations, document
 *   waivers and expiry exceptions, stock found; sales orders are decided in Sales.gs itself).
 * - Stores.gs: Add stock (`adjust.*`, goods found only: write-offs and counts are in the Purchase & Stores app) and its approval.
 * - Batches.gs: batch numbers for goods coming in and the batches chosen for goods going out, without expiry (EXP is not in this app).
 * - Storage.gs: details per item category (`attributes.list`, `attributes.save`), without storage conditions.
 * - TdsReturns.gs: TCS on a bill. Tds.gs: the TDS codes (seeded, and picked on a vendor). Work.gs: files sent with a record. Attendance.gs, Payroll.gs: dates, rounding, money, HTML.
 * - Accounts.gs: bank and cash accounts (`banks.list`, `banks.save`, the overdraft check inside `Ledger.post`) and files sent with a record.
 */
var COMMON_ACTIONS = {
  'banks.list': { any: ['mdm.bank_account.view', 'mdm.bank_account.create', 'mdm.bank_account.edit'], fn: function (p, u) { return apiBankList_(p, u); } },
  'banks.save': { any: ['mdm.bank_account.create', 'mdm.bank_account.edit'], fn: function (p, u) { return apiBankSave_(p, u); } },   // Drop 19.13
  'notices.list': { fn: function (p, u) { return apiNotices_(p, u); } },
  'notices.read': { fn: function (p, u) { return apiNoticesRead_(p, u); } },
  'notices.ref': { fn: function (p, u) { var ref = dtNoticeRef_(String(p.no || '')); return { ref: ref && Store.leftOut(ref.table) ? null : ref }; } },   // sales: never a document of another department's app
  'adjust.list': { any: ['purchase.inventory_adjustment.view', 'purchase.inventory_adjustment.create', 'purchase.inventory_adjustment.approve'], fn: function (p, u) { return apiAdjustments_(p, u); } },
  'adjust.save': { p: 'purchase.inventory_adjustment.create', fn: function (p, u) { return apiAdjustSave_(p, u); } },
  'adjust.get': { any: ['purchase.inventory_adjustment.view', 'purchase.inventory_adjustment.create', 'purchase.inventory_adjustment.approve'], fn: function (p, u) { return apiAdjustGet_(p, u); } },
  'adjust.cancel': { any: ['purchase.inventory_adjustment.create', 'purchase.inventory_adjustment.approve'], fn: function (p, u) { return apiAdjustCancel_(p, u); } },
  'attributes.list': { p: 'mdm.item_category.view', fn: function (p, u) { return apiAttrList_(p, u); } },
  'attributes.save': { any: ['mdm.item_category.edit', 'mdm.item_category.create'], fn: function (p, u) { return apiAttrSave_(p, u); } }
};

/* ---------------------------------------------------------------- from Purchase.gs */
function dtNames_() { var m = {}; Store.all('mdm.user', true).forEach(function (u) { m[u.id] = dtBool_(u.is_protected) && !DT_SEES_DT_ ? 'System' : u.display_name; }); return m; }   // Drop 22.2
/** An in-app notice for one person (the Notices page lists them). */
function dtNotify_(tx, userId, body, link) {
  if (!userId) return;
  tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: userId, channel: 'in_app', template: 'notice', body: dtHideDtText_(body), link: link || '', delivery_status: 'sent', sent_at: new Date() });
}
function dtItemsById_() { var m = {}; Store.all('mdm.item').forEach(function (i) { m[i.id] = i; }); return m; }
/** Approval hooks used by approvals.decide for purchase documents. */
function dtUserName_(id) { var u = id ? Store.get('mdm.user', id) : null; return u ? u.display_name : ''; }
function dtVendorByParty_(partyId) { return Store.find('mdm.vendor', function (v) { return v.party_id === partyId; })[0] || null; }
function dtInTreeFn_(loc, all) { var s = {}, day = dtDay_(); s[loc] = true; Stock._inside(loc).forEach(function (id) { s[id] = true; }); return function (b) { return !!s[b.location_id] && (all || Stock.lotUsable(b.lot_id, day)); }; }   // Drop 9.2: batches that may not be used do not count (all: they do)
function dtPSetting_(user, key, dflt) { return dtNum_(Config.setting(user.companyId, key, String(dflt))); }
/** Consumption, stock and receipt postings share one shape. */
function dtStockLedger_(user, item) { return item.inventory_ledger_id || Ledger.setting(user, 'ledger.stock'); }

/** Approvals: how a document other than a sales order shows and what deciding it means (approvals.list and approvals.decide in Sales.gs). */
function dtApprovalSource_(table) {
  if (table === 'sales.quotation') return QUOTE_SOURCE_;   // Drop 13.1
  if (table === 'mdm.party_document') return WAIVER_SOURCE_;
  if (table === 'mdm.party_doc_exception') return EXPIRY_SOURCE_;   // Drop 17.2
  if (table === 'purchase.inventory_adjustment') return ADJUST_SOURCE_;   // Drop 9.1: stock found worth more than stock.adjust_approval_above
  throw new DtError('setup', 'No approval handler for ' + table);
}

/* ---------------------------------------------------------------- from Receiving.gs: who holds a right, settings, the checklist in force */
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
var GRADES_ = ['good', 'acceptable', 'rejected'];
function dtRangeText_(x) {
  var lo = x.min_value !== '' && x.min_value != null ? dtNum_(x.min_value) : null, hi = x.max_value !== '' && x.max_value != null ? dtNum_(x.max_value) : null;
  var t = lo !== null && hi !== null ? lo + ' – ' + hi : lo !== null ? '≥ ' + lo : hi !== null ? '≤ ' + hi : '';
  return t + (x.unit ? ' ' + x.unit : '');
}
/** Drop 17.9: the good band of a graded number, e.g. " (good 11.9 – 12.1)". */
function dtGoodText_(x) {
  if (x.value_kind !== 'number') return '';
  var g = dtRangeText_({ min_value: x.good_min === '' || x.good_min == null ? x.min_value : x.good_min, max_value: x.good_max === '' || x.good_max == null ? x.max_value : x.good_max, unit: '' });
  var all = dtRangeText_({ min_value: x.min_value, max_value: x.max_value, unit: '' });
  return g && g !== all ? ' (good ' + g + ')' : '';
}
/** The checklist version in force for an item on a date: {cl, params} or null. */
function dtChecklistFor_(itemId, kind, date, partyId) {
  var d = dtDay_(date), item = itemId ? Store.get('mdm.item', itemId) : null, cats = [];
  for (var c = item && item.item_category_id ? Store.get('mdm.item_category', item.item_category_id) : null, seen = {}; c && !seen[c.id]; c = c.parent_id ? Store.get('mdm.item_category', c.parent_id) : null) { seen[c.id] = true; cats.push(c.id); }
  // most specific first: the item, its category (nearest first), the party, then a checklist for everything
  var rank = function (x) {
    var sc = x.scope || 'item';
    if (sc === 'item') return itemId && x.item_id === itemId ? 0 : -1;
    if (sc === 'category') { var i = cats.indexOf(x.item_category_id); return i >= 0 ? 1 + i / 100 : -1; }
    if (sc === 'party') return partyId && x.party_id === partyId ? 2 : -1;
    return sc === 'all' ? 3 : -1;
  };
  var cl = Store.find('mdm.item_checklist', function (x) { return x.kind === kind && x.status === 'active' && dtDay_(x.effective_from) <= d && rank(x) >= 0; })
    .sort(function (a, b) { return rank(a) - rank(b) || dtDay_(b.effective_from) - dtDay_(a.effective_from) || dtNum_(b.version_no) - dtNum_(a.version_no); })[0];
  if (!cl) return null;
  return { cl: cl, params: dtCheckParams_(cl.id) };
}
function dtCheckParams_(clId) { return Store.find('mdm.item_check_param', function (x) { return x.item_checklist_id === clId; }).sort(function (a, b) { return a.seq - b.seq; }); }
function dtParamOut_(x) {
  return { id: x.id, parameter: x.parameter, method: x.method || '', unit: x.unit || '', kind: x.value_kind, min: x.min_value === '' ? null : x.min_value, max: x.max_value === '' ? null : x.max_value,
    target: x.target === '' ? null : x.target, sample: x.sample_size || '', evidence: x.evidence || 'none',
    mandatory: dtMandatory_(x), goodMin: x.good_min === '' || x.good_min == null ? null : x.good_min, goodMax: x.good_max === '' || x.good_max == null ? null : x.good_max,
    range: x.value_kind === 'pass_fail' ? 'Pass' : x.value_kind === 'yes_no' ? 'Yes' : x.value_kind === 'text' ? 'Note it' : x.value_kind === 'document' ? 'Attach it' : x.value_kind === 'grade' ? 'Good, acceptable or rejected' : dtRangeText_(x) + dtGoodText_(x) };
}
/**
 * Drop 17.9: every parameter is graded good / acceptable / rejected and is mandatory or optional.
 * A number is rejected outside min–max, good inside the good band (good_min–good_max, blank = the limits), acceptable between;
 * pass / yes = good, fail / no = rejected (a document answered no, too); kind grade = the checker's pick; text is good once given.
 * A rejected mandatory parameter rejects the whole quantity (dtJudge_) and fails a check record; a rejected optional one is noted.
 * Parameters saved before 17.9 were converted by seed step 59 (critical and major = mandatory, minor = optional); until then the same rule is read from criticality.
 */
function dtMandatory_(pp) { var m = pp.mandatory; return m === '' || m == null ? pp.criticality !== 'minor' : dtBool_(m); }
function dtCheckGrade_(pp, observed) {
  if (observed === undefined || observed === null || String(observed).trim() === '') return null;
  var o = String(observed).trim().toLowerCase();
  if (pp.value_kind === 'grade') return GRADES_.indexOf(o) >= 0 ? o : null;
  if (pp.value_kind === 'pass_fail' || pp.value_kind === 'yes_no' || pp.value_kind === 'document') return /^(pass|ok|yes|y|good)$/.test(o) ? 'good' : /^(fail|no|n|rejected)$/.test(o) ? 'rejected' : pp.value_kind === 'document' ? 'good' : null;
  if (pp.value_kind === 'text') return 'good';
  var v = Number(observed); if (isNaN(v)) return null;
  var num = function (x, d) { return x === '' || x == null ? d : Number(x); };
  var lo = num(pp.min_value, -Infinity), hi = num(pp.max_value, Infinity);
  if (v < lo - 1e-9 || v > hi + 1e-9) return 'rejected';
  return v >= num(pp.good_min, lo) - 1e-9 && v <= num(pp.good_max, hi) + 1e-9 ? 'good' : 'acceptable';
}
/** One observed value: null (not answered), 'ok', or for a rejection 'critical' (mandatory) or 'minor' (optional); kept on the check rows for scoring. */
function dtCheckResult_(pp, observed) { var g = dtCheckGrade_(pp, observed); return g === null ? null : g !== 'rejected' ? 'ok' : dtMandatory_(pp) ? 'critical' : 'minor'; }

/* ---------------------------------------------------------------- from Sourcing.gs: notices */
function dtFmt_(d) { return d ? Utilities.formatDate(dtDay_(d), 'Asia/Kolkata', 'dd-MM-yyyy') : ''; }
/**
 * Drop 19.29: a person's notices from the latest rows of the notices tab only (it only grows: every page open read the whole year to
 * count the unread). The latest NOTICE_TAIL_ rows of the company hold weeks of notices; older ones are kept, just not listed.
 */
var NOTICE_TAIL_ = 3000;
function dtMyNotices_(user) {
  // Drop 19.44: read once a call (me counts the unread and the critical ones); a save starts a new memo, so nothing stale is kept
  var m = dtMyNotices_._m; if (m && m.memo === Store._memo && m.known && m.known === Store._known['wf.notification'] && m.user === user.id) return m.rows.slice();   // a write to the notices drops their _known, so they are read again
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

/* ---------------------------------------------------------------- from Attendance.gs, Payroll.gs, Work.gs: dates, rounding, money, HTML, files */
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
function dtPayJson_(v, dflt) { if (!v) return dflt; try { return JSON.parse(v); } catch (e) { return dflt; } }
function dtMoney_(n) { var v = dtR2_(n), neg = v < 0; v = Math.abs(v); var s = v.toFixed(2).split('.'), x = s[0], last = x.slice(-3), rest = x.slice(0, -3); if (rest) last = ',' + last; rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ','); return (neg ? '-' : '') + '₹' + rest + last + '.' + s[1]; }
function dtHtmlEsc_(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function dtWkJson_(v) { var x = v; if (typeof v === 'string') { try { x = JSON.parse(v || '[]'); } catch (e) { x = []; } } return Array.isArray(x) ? x : []; }
/** People who hold a right, for a picker (sales: designations come from employee records, which are in the HR app). */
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

/* ---------------------------------------------------------------- from TdsReturns.gs */
/** TCS on a bill: by code, on the value with GST. calc: [{it, taxable, g}]. */
function dtTcsFor_(user, pt, cust, calc) {
  var o = { base: 0, amount: 0, codes: [] }, by = {};
  if (dtSetting_(user, 'tcs.enabled', 'no') !== 'yes' || String((cust || {}).tcs_declaration || '').trim()) return o;
  calc.forEach(function (c) { var id = c.it.tcs_tax_code_id; if (!id) return; by[id] = Ledger.r2((by[id] || 0) + c.taxable + dtNum_(c.g.cgst) + dtNum_(c.g.sgst) + dtNum_(c.g.igst) + dtNum_(c.g.cess)); });
  Object.keys(by).forEach(function (id) {
    var tc = Store.get('mdm.tax_code', id); if (!tc || tc.kind !== 'tcs') return;
    var rate = dtNum_(tc.rate), pan = pt.pan_last4 || pt.pan || pt.gstin; if (!pan) rate = Math.max(rate * 2, 5);
    var a = Math.round(by[id] * rate / 100); if (!a) return;
    o.codes.push({ tc: tc, base: by[id], rate: rate, amount: a }); o.base = Ledger.r2(o.base + by[id]); o.amount = Ledger.r2(o.amount + a);
  });
  return o;
}

/* ---------------------------------------------------------------- from Tds.gs: the TDS codes a vendor (here an outside commission agent) carries; Accounts deducts in the Finance app */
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

/* ---------------------------------------------------------------- from Batches.gs: batches without expiry */
function dtLotNo_(s) { return String(s || '').trim().toUpperCase().replace(/\s+/g, ' '); }
/** The batch row of an item with this number (made earlier in this save, or stored). */
function dtLotFind_(tx, itemId, no) {
  var key = itemId + '|' + dtLotNo_(no);
  if (tx && tx._lots && tx._lots[key]) return tx._lots[key];
  return Store.find('purchase.stock_lot', function (l) { return l.item_id === itemId && dtLotNo_(l.lot_no) === dtLotNo_(no) && !l.deleted_at; })[0] || null;
}
/** Check the batch for goods coming in. o: {batch_no}. Adds errors to errs (field: the given field). A batch item needs a batch number. */
function dtLotCheck_(user, it, o, field, errs, label) {
  if (!Stock.tracked(it)) return;
  var name = label || it.name, no = dtLotNo_(o.batch_no);
  if (!no) { errs.push({ field: field, message: name + ': enter the batch number' }); return; }
  if (no.length > 40) errs.push({ field: field, message: name + ': a batch number is at most 40 characters' });
  var old = dtLotFind_(null, it.id, no);
  if (old && ['rejected', 'recalled'].indexOf(old.status) >= 0) errs.push({ field: field, message: name + ': batch ' + no + ' was ' + old.status + '; it cannot take more goods' });
}
/** Find or make the batch for goods coming in (after dtLotCheck_). o: {batch_no, coa_ref, date}. Returns its id, '' for items not kept by batch. */
function dtLotFor_(tx, user, it, o) {
  if (!Stock.tracked(it)) return '';
  var no = dtLotNo_(o.batch_no); if (!no) return '';   // goods from before batches were kept: no batch
  var lot = dtLotFind_(tx, it.id, no);
  if (lot) {
    if (o.coa_ref && !lot.coa_ref) { if (tx._lots && tx._lots[it.id + '|' + no] === lot) lot.coa_ref = o.coa_ref; else tx.update('purchase.stock_lot', lot.id, { coa_ref: o.coa_ref }); }
    return lot.id;
  }
  lot = tx.insert('purchase.stock_lot', { item_id: it.id, lot_no: no, mrp: '', received_on: dtDay_(o.date), coa_ref: o.coa_ref || '', status: 'available', status_reason: '', status_by: '', status_at: '' });
  tx._lots = tx._lots || {}; tx._lots[it.id + '|' + no] = lot;
  return lot.id;
}
/**
 * Check batches a person chose for goods out. lots: [{lot_id, qty}] summing to qty; reason needed when they differ from the
 * oldest-first split (refused when batch.fefo_strict = yes, unless purchase.stock_lot.override). o: {all, label, field, sale, exact}.
 * Returns null when nothing was chosen (the system picks), else {lots, reason}.
 */
function dtLotChosen_(user, it, locId, qty, lots, reason, o) {
  o = o || {};
  if (Stock.serial(it) && o.sale && (!lots || !lots.length)) throw new DtError('invalid', 'invalid', [{ field: o.field || 'lots', message: it.name + ': choose the serial numbers that go' }]);   // Drop 14.3
  if (!lots || !lots.length || !Stock.lotted(it)) return null;
  if (Stock.serial(it) && lots.some(function (x) { return dtNum_(x.qty) > 0 && (!x.lot_id || Math.abs(dtNum_(x.qty) - 1) > 1e-9); })) throw new DtError('invalid', 'invalid', [{ field: o.field || 'lots', message: it.name + ': one piece for each serial number' }]);
  var label = o.label || it.name, field = o.field || 'lots', tx0 = {}, day = dtDay_(), sum = 0, got = {};
  lots = lots.filter(function (x) { return dtNum_(x.qty) > 0; });
  lots.forEach(function (x) { sum += dtNum_(x.qty); got[x.lot_id || ''] = (got[x.lot_id || ''] || 0) + dtNum_(x.qty); });
  if (Math.abs(sum - qty) > 1e-6) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': the batches add up to ' + Ledger.r2(sum) + ', not ' + Ledger.r2(qty) }]);
  var places = [locId].concat(o.exact ? [] : Stock._inside(locId)), have = {};
  Stock._bals(tx0, it.id, places).forEach(function (b) { have[b.lot_id || ''] = (have[b.lot_id || ''] || 0) + b.on_hand; });
  Object.keys(got).forEach(function (k) {
    var lot = k ? Store.get('purchase.stock_lot', k) : null, no = lot ? lot.lot_no : 'no batch';
    if (k && (!lot || lot.item_id !== it.id)) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': not a batch of this item' }]);
    if (got[k] > (have[k] || 0) + 1e-6) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': batch ' + no + ' has only ' + Ledger.r2(have[k] || 0) + ' here' }]);
    if (!o.all && !Stock.lotUsable(k, day)) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': batch ' + no + ' may not be used (' + String(lot.status === 'available' ? 'out of date' : lot.status).replace('_', ' ') + ')' }]);
  });
  var pl = Stock.plan(tx0, it.id, locId, qty, { exact: o.exact }), want = {};
  pl.parts.forEach(function (x) { want[x.lot] = (want[x.lot] || 0) + x.q; });
  var same = Object.keys(got).concat(Object.keys(want)).every(function (k) { return Math.abs((got[k] || 0) - (want[k] || 0)) < 1e-6; });
  reason = String(reason || '').trim();
  if (!same && !o.all && !Stock.serial(it)) {
    if (dtSetting_(user, 'batch.fefo_strict', 'no') === 'yes' && !user.can('purchase.stock_lot.override')) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': batches go out earliest due first; only the store manager may take another' }]);
    if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'pick_reason', message: label + ': say why you are taking another batch' }]);
  }
  return { lots: Object.keys(got).map(function (k) { return { lot_id: k, qty: got[k] }; }), reason: same ? '' : reason };
}
function dtSerialList_(v) { return (Array.isArray(v) ? v : String(v || '').split(/[\n,;\t]+/)).map(dtLotNo_).filter(String); }   // from Serials.gs: serial numbers typed on a counter sale
/**
 * The batch goods came back into on a sales return: the one named (if it went out on this bill's order line), else the first batch
 * delivered on that line. '' for items not kept by batch.
 */
function dtReturnLot_(il, named) {
  var it = Store.get('mdm.item', il.item_id); if (!Stock.tracked(it)) return '';
  var lots = Store.find('sales.delivery_line', function (d) { return d.so_line_id === il.so_line_id && d.lot_id; }).map(function (d) { return d.lot_id; });
  if (named && lots.indexOf(named) >= 0) return named;
  return lots[0] || '';
}

/* ---------------------------------------------------------------- from Storage.gs: details per item category */
/** Ready-made attribute sets: [code, label, kind, choices, unit]. */
var ATTR_SETS_ = {
  food: [['ins_no', 'INS / E number', 'text'], ['cas_no', 'CAS number', 'text'], ['fssai_category', 'FSSAI food category', 'text'], ['fssai_approval', 'FSSAI approval or licence number', 'text'],
    ['codex_ref', 'Codex reference', 'text'], ['adi', 'Acceptable daily intake (ADI)', 'number', '', 'mg/kg body weight'], ['mpl', 'Maximum permitted level', 'number', '', 'mg/kg'],
    ['halal', 'Halal', 'yes_no'], ['kosher', 'Kosher', 'yes_no'], ['vegan', 'Vegan', 'yes_no'], ['organic', 'Organic', 'yes_no'], ['msds_ref', 'MSDS reference', 'text']],
  pharma: [['drug_schedule', 'Drug schedule', 'choice', 'None,G,H,H1,X'], ['drug_licence', 'Drug licence number', 'text'], ['msds_ref', 'MSDS reference', 'text']],
  chem: [['cas_no', 'CAS number', 'text'], ['un_no', 'UN number', 'text'], ['purity_pct', 'Purity', 'number', '', '%'], ['msds_ref', 'MSDS reference', 'text']],
  hardware: [['grade', 'Grade', 'text'], ['standard', 'Standard (IS / ISO)', 'text'], ['finish', 'Finish', 'text']]
};
var ATTR_KINDS_ = ['text', 'number', 'yes_no', 'choice', 'date'];
function dtSplitList_(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(String); }
function dtCatChain_(catId) { var out = [], seen = {}, c = catId ? Store.get('mdm.item_category', catId) : null; while (c && !seen[c.id]) { out.push(c); seen[c.id] = true; c = c.parent_id ? Store.get('mdm.item_category', c.parent_id) : null; } return out; }
function dtAttrRow_(d, cat) {
  return { id: d.id, version: d.version, code: d.code, label: d.label, kind: d.kind, choices: dtSplitList_(d.choices), unit: d.unit || '', required: dtBool_(d.required), sort: dtNum_(d.sort_order),
    status: d.status || 'active', categoryId: d.item_category_id, from: cat ? cat.name : '' };
}
/** The attributes an item of a category carries: the category's own and those of the categories above it (top first). */
function dtAttrDefs_(catId) {
  var chain = dtCatChain_(catId).reverse(), out = [], codes = {};
  chain.forEach(function (c) {
    Store.find('mdm.attribute_def', function (d) { return d.item_category_id === c.id && d.status !== 'inactive'; }).sort(function (a, b) { return dtNum_(a.sort_order) - dtNum_(b.sort_order); })
      .forEach(function (d) { if (codes[d.code]) return; codes[d.code] = true; out.push(dtAttrRow_(d, c)); });
  });
  return out;
}
/** {categoryId: [defs]} for every category, for the item form. */
function dtAttrDefsAll_(user) {
  var m = {}; Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }).forEach(function (c) { var d = dtAttrDefs_(c.id); if (d.length) m[c.id] = d; });
  return m;
}
function dtItemAttrs_(itemId) { var m = {}; Store.find('mdm.item_attribute', function (a) { return a.item_id === itemId; }).forEach(function (a) { m[a.attribute_def_id] = a.value; }); return m; }
/** Check attribute values from an item save against the category's attributes: [{def, value}] or throws. */
function dtAttrsIn_(vals, catId) {
  var defs = dtAttrDefs_(catId), errs = [], out = [];
  defs.forEach(function (d) {
    var v = vals[d.id]; v = v === undefined || v === null ? '' : String(v).trim();
    if (!v) { if (d.required) errs.push({ field: 'attr_' + d.id, message: d.label + ': required' }); out.push({ def: d, value: '' }); return; }
    if (d.kind === 'number' && isNaN(Number(v))) errs.push({ field: 'attr_' + d.id, message: d.label + ': enter a number' });
    if (d.kind === 'yes_no' && ['yes', 'no'].indexOf(v) < 0) errs.push({ field: 'attr_' + d.id, message: d.label + ': yes or no' });
    if (d.kind === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) errs.push({ field: 'attr_' + d.id, message: d.label + ': enter a date' });
    if (d.kind === 'choice' && d.choices.indexOf(v) < 0) errs.push({ field: 'attr_' + d.id, message: d.label + ': pick one of ' + d.choices.join(', ') });
    out.push({ def: d, value: v });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  return out;
}
function dtAttrsWrite_(tx, itemId, list) {
  var old = {}; Store.find('mdm.item_attribute', function (a) { return a.item_id === itemId; }).forEach(function (a) { old[a.attribute_def_id] = a; });
  list.forEach(function (x) {
    var o = old[x.def.id];
    if (!o && x.value) tx.insert('mdm.item_attribute', { item_id: itemId, attribute_def_id: x.def.id, value: x.value });
    else if (o && !x.value) tx.update('mdm.item_attribute', o.id, { deleted_at: new Date() });
    else if (o && String(o.value) !== x.value) tx.update('mdm.item_attribute', o.id, { value: x.value });
  });
}
function apiAttrList_(p, user) {
  var cat = Store.get('mdm.item_category', p.category_id); if (!cat) throw new DtError('not_found', 'Not found');
  var own = Store.find('mdm.attribute_def', function (d) { return d.item_category_id === cat.id; }).sort(function (a, b) { return dtNum_(a.sort_order) - dtNum_(b.sort_order); }).map(function (d) { return dtAttrRow_(d, cat); });
  var above = dtAttrDefs_(cat.parent_id);
  var used = {}; Store.find('mdm.item_attribute', function (a) { return own.some(function (d) { return d.id === a.attribute_def_id; }); }).forEach(function (a) { used[a.attribute_def_id] = (used[a.attribute_def_id] || 0) + 1; });
  own.forEach(function (d) { d.used = used[d.id] || 0; });
  return { categoryId: cat.id, category: cat.name, own: own, inherited: above, kinds: ATTR_KINDS_, sets: Object.keys(ATTR_SETS_), canEdit: user.can('mdm.item_category.edit') };   // sales: no storage conditions
}
/** p: {category_id, defs: [{id?, label, kind, choices, unit, required, status}], add_set?} */
function apiAttrSave_(p, user) {
  var cat = Store.get('mdm.item_category', p.category_id); if (!cat) throw new DtError('not_found', 'Not found');
  if (!user.can('mdm.item_category.edit')) throw new DtError('no_access', 'msg.no_access');
  var old = Store.find('mdm.attribute_def', function (d) { return d.item_category_id === cat.id; }), byId = {}, errs = [];
  old.forEach(function (d) { byId[d.id] = d; });
  var codes = {}; old.forEach(function (d) { codes[d.code] = d.id; });
  var slug = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'detail'; };
  var defs = (p.defs || []).map(function (x, i) {
    var label = String(x.label || '').trim(), kind = ATTR_KINDS_.indexOf(x.kind) >= 0 ? x.kind : '', choices = dtSplitList_(x.choices).join(',');
    if (x.id && !byId[x.id]) { errs.push({ field: 'def' + i, message: 'Not a detail of this category' }); return null; }
    if (!label) { errs.push({ field: 'def' + i, message: 'Give the detail a name' }); return null; }
    if (!kind) { errs.push({ field: 'def' + i, message: label + ': pick the kind' }); return null; }
    if (kind === 'choice' && dtSplitList_(choices).length < 2) { errs.push({ field: 'def' + i, message: label + ': list at least two choices' }); return null; }
    return { id: x.id || '', label: label, kind: kind, choices: kind === 'choice' ? choices : '', unit: String(x.unit || '').trim(), required: !!x.required, sort_order: i + 1, status: x.status === 'inactive' ? 'inactive' : 'active' };
  }).filter(Boolean);
  var labels = {}; defs.forEach(function (d, i) { var k = d.label.toLowerCase(); if (labels[k] && d.status === 'active') errs.push({ field: 'def' + i, message: d.label + ' is listed twice' }); if (d.status === 'active') labels[k] = true; });
  if (p.add_set && !ATTR_SETS_[p.add_set]) errs.push({ field: 'add_set', message: 'Not a ready-made set' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var n = 0;
  Tx.run('attributes_save', user, function (tx) {
    var keep = {};
    defs.forEach(function (d) {
      if (d.id) { keep[d.id] = true; var o = byId[d.id], ch = {}; ['label', 'kind', 'choices', 'unit', 'required', 'sort_order', 'status'].forEach(function (k) { if (String(o[k]) !== String(d[k])) ch[k] = d[k]; }); if (Object.keys(ch).length) { tx.update('mdm.attribute_def', o.id, ch); n++; } return; }
      var code = slug(d.label), c0 = code, k = 2; while (codes[code]) code = c0 + '_' + (k++);
      codes[code] = true; var row = Object.assign({ item_category_id: cat.id, code: code }, d); delete row.id; tx.insert('mdm.attribute_def', row); n++;
    });
    if (p.defs) old.forEach(function (o) { if (!keep[o.id] && o.status !== 'inactive') { tx.update('mdm.attribute_def', o.id, { status: 'inactive' }); n++; } });
    if (p.add_set) {
      var at = defs.length || old.length;
      ATTR_SETS_[p.add_set].forEach(function (s) {
        if (codes[s[0]]) { var ex = old.filter(function (o) { return o.code === s[0] && o.status === 'inactive'; })[0]; if (ex) { tx.update('mdm.attribute_def', ex.id, { status: 'active' }); n++; } return; }
        codes[s[0]] = true; at++;
        tx.insert('mdm.attribute_def', { item_category_id: cat.id, code: s[0], label: s[1], kind: s[2], choices: s[3] || '', unit: s[4] || '', required: false, sort_order: at, status: 'active' }); n++;
      });
    }
    tx.log('mdm.item_category', cat.id, 'update', cat.name + ': details' + (p.add_set ? ' (set ' + p.add_set + ' added)' : ''));
  });
  var out = apiAttrList_({ category_id: cat.id }, user); out.changed = n; return out;
}

/* ---------------------------------------------------------------- from Stores.gs: Add stock (goods found) */
function dtPrPlaces_(user) { return Store.find('mdm.location', function (l) { return l.company_id === user.companyId && !l.parent_id && l.status !== 'inactive' && Stock.usable(l); }).map(function (l) { return { id: l.id, name: l.name }; }); }   // from Production.gs: the stores a counter may sell from
/** The kinds of place a person can make; the others (transit, job worker, customer site…) are made by the system. */
var LOC_KINDS_ = ['warehouse', 'store', 'area', 'rack', 'bin', 'shop_floor', 'showroom', 'quarantine', 'wip', 'van', 'project_site'];
function dtX1_(user) { if (user.modules && user.modules.X1 === false) throw new DtError('module_off', 'msg.module_off'); }
function dtLocActive_(l) { return !!l && !l.deleted_at && l.status !== 'inactive'; }
/** "Main store › Area A › Rack 3 › Bin 2" */
function dtLocPath_(id) {
  var names = [], seen = {}, l = Store.get('mdm.location', id);
  while (l && !seen[l.id]) { seen[l.id] = true; names.unshift(l.name); l = l.parent_id ? Store.get('mdm.location', l.parent_id) : null; }
  return names.join(' › ');
}
function dtBranchName_(id) { return (Store.get('mdm.branch', id) || {}).name || ''; }
function dtStockPlaces_(user) {
  return Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtLocActive_(l) && Stock.holds(l) && LOC_KINDS_.indexOf(l.location_type) >= 0; })
    .map(function (l) { return { id: l.id, name: dtLocPath_(l.id), code: l.code || '', kind: l.location_type, branchId: l.branch_id || '', branch: dtBranchName_(l.branch_id), usable: Stock.usable(l) }; })
    .sort(function (a, b) { return a.branch.localeCompare(b.branch) || a.name.localeCompare(b.name); });
}
var ADJ_IN_REASONS_ = ['found', 'other'];   // sales: goods taken out, written off or counted are in the Purchase & Stores app
function dtAdjRow_(a, names) {
  return { id: a.id, no: a.adj_no, date: a.adj_date, note: a.note || '', status: a.status, loss: dtNum_(a.loss_value), gain: dtNum_(a.gain_value), by: names[a.requested_by] || '', decidedBy: names[a.decided_by] || '' };
}
/** adjust.list: what was added, the places, the reasons and the items (the Add stock page; sales: goods in only). */
function apiAdjustments_(p, user) {
  dtX1_(user);
  var names = dtNames_();
  var all = Store.find('purchase.inventory_adjustment', function (a) { return a.company_id === user.companyId; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
  return { rows: all.slice(0, 80).map(function (a) { return dtAdjRow_(a, names); }), places: dtStockPlaces_(user), inReasons: ADJ_IN_REASONS_, outReasons: [],
    limit: dtNum_(Config.setting(user.companyId, 'stock.adjust_approval_above', '0')), canCreate: user.can('purchase.inventory_adjustment.create'), canApprove: user.can('purchase.inventory_adjustment.approve'),
    items: Store.find('mdm.item', function (i) { return dtBool_(i.is_stocked) && i.status !== 'inactive'; }).map(function (i) { return { id: i.id, name: i.name, code: i.code || '', uom: i.base_uom || '', batch: Stock.tracked(i), expiry: false }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) };
}
/** The cost goods found are valued at: the cost typed, else the average cost of what is held there (or anywhere). Sales: never a purchase rate. */
function dtAdjUnit_(user, it, locId, given) {
  if (given !== '' && given != null && Number(given) > 0) return Number(given);
  var tree = [locId].concat(Stock._inside(locId)), q = 0, v = 0;
  Store.find('purchase.stock_balance', function (b) { return b.item_id === it.id && tree.indexOf(b.location_id) >= 0; }).forEach(function (b) { q += dtNum_(b.on_hand); v += dtNum_(b.value); });
  if (q > 0) return v / q;
  q = 0; v = 0; Store.find('purchase.stock_balance', function (b) { return b.item_id === it.id; }).forEach(function (b) { q += dtNum_(b.on_hand); v += dtNum_(b.value); });
  return q > 0 ? v / q : 0;
}
function dtAdjHash_(lines) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(lines.map(function (l) { return [l.item_id, l.location_id, l.direction, dtNum_(l.qty), l.reason, dtNum_(l.unit_cost)]; })))); }
/** p: {date, note, evidence_ref, lines: [{item_id, location_id, direction: in, qty, reason, unit_cost?, lot_id?, batch_no?}]} (sales: goods in only) */
function apiAdjustSave_(p, user) {
  dtX1_(user);
  var errs = [], items = dtItemsById_(), lines = [];
  if (!String(p.note || '').trim()) errs.push({ field: 'note', message: 'Say what happened' });
  (p.lines || []).forEach(function (x, i) {
    if (!x.item_id && !x.qty) return;
    var it = items[x.item_id], loc = Store.get('mdm.location', x.location_id), q = Number(x.qty);
    if (x.direction && x.direction !== 'in') throw new DtError('no_access', 'msg.no_access');   // goods out are taken out in the Purchase & Stores app
    if (!it || !dtBool_(it.is_stocked)) { errs.push({ field: 'line' + i, message: 'Pick a stocked item' }); return; }
    if (!loc || !dtLocActive_(loc) || !Stock.holds(loc)) { errs.push({ field: 'line' + i, message: it.name + ': pick the place' }); return; }
    if (!(q > 0)) { errs.push({ field: 'line' + i, message: it.name + ': enter the quantity' }); return; }
    if (ADJ_IN_REASONS_.indexOf(x.reason) < 0) { errs.push({ field: 'line' + i, message: it.name + ': pick why' }); return; }
    if (x.unit_cost !== '' && x.unit_cost != null && !(Number(x.unit_cost) >= 0)) { errs.push({ field: 'line' + i, message: it.name + ': enter the cost as a number' }); return; }
    var unit = dtAdjUnit_(user, it, loc.id, x.unit_cost);
    if (!(unit > 0)) { errs.push({ field: 'line' + i, message: it.name + ': enter its cost (nothing to take it from)' }); return; }
    // Drop 9.2: goods in go into a batch kept already or a new one
    var lotId = '', lt = null, nb = null;
    if (Stock.tracked(it)) {
      if (x.lot_id) { lt = Store.get('purchase.stock_lot', x.lot_id); if (!lt || lt.item_id !== it.id) { errs.push({ field: 'line' + i, message: it.name + ': not a batch of this item' }); return; } lotId = lt.id; }
      if (lt && ['rejected', 'recalled'].indexOf(lt.status) >= 0) { errs.push({ field: 'line' + i, message: it.name + ': batch ' + lt.lot_no + ' is ' + lt.status + '; it takes no more goods' }); return; }
      if (!lotId) { var e0 = errs.length; dtLotCheck_(user, it, x, 'line' + i, errs); if (errs.length > e0) return; nb = { batch_no: dtLotNo_(x.batch_no) }; }
    }
    lines.push({ item_id: it.id, location_id: loc.id, direction: 'in', qty: q, reason: x.reason, unit_cost: Math.round(unit * 1e6) / 1e6, est: Ledger.r2(q * unit), it: it, loc: loc, lot_id: lotId, nb: nb });
  });
  if (!lines.length && !errs.length) errs.push({ field: 'lines', message: 'Add what changed' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var total = Ledger.r2(lines.reduce(function (s, l) { return s + l.est; }, 0)), limit = dtNum_(Config.setting(user.companyId, 'stock.adjust_approval_above', '0'));
  var needs = total > limit, res = {};
  Tx.run('stock_adjust', user, function (tx) {
    var date = dtDay_(p.date || new Date());
    var a = tx.insert('purchase.inventory_adjustment', { adj_no: Numbers.next(tx, user, 'inventory_adjustment', date), adj_date: date, note: String(p.note).trim(), evidence_ref: String(p.evidence_ref || '').trim(),
      status: needs ? 'pending' : 'posted', loss_value: 0, gain_value: 0, requested_by: user.id });
    var rows = lines.map(function (l, i) {
      return tx.insert('purchase.inventory_adjustment_line', { inventory_adjustment_id: a.id, line_no: i + 1, item_id: l.item_id, location_id: l.location_id, direction: 'in', qty: l.qty, reason: l.reason,
        unit_cost: l.unit_cost, value: l.est, branch_id: l.loc.branch_id, lot_id: l.lot_id || '', batch_no: l.nb ? l.nb.batch_no : '', mfg_date: '', expiry_date: '' });
    });
    if (needs) {
      var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'stock_adjustment'; })[0];
      var req = dtRaiseApprovalFor_(tx, user, tt, { table: 'purchase.inventory_adjustment', id: a.id, no: a.adj_no, total: total, hash: dtAdjHash_(rows), link: 'adjustments' }, total, '', 'D4',
        String(p.note).trim());
      tx.update('purchase.inventory_adjustment', a.id, { approval_id: req.id });
      tx.log('purchase.inventory_adjustment', a.id, 'insert', 'Waiting for approval: ₹' + total.toFixed(2) + ' (above ₹' + limit + ')');
      res.waitingFor = req._names;
    } else {
      dtAdjPost_(tx, user, a, rows);
      tx.log('purchase.inventory_adjustment', a.id, 'adjust', String(p.note).trim());
    }
    res.id = a.id;
  });
  var out = apiAdjustGet_({ id: res.id }, user); out.waitingFor = res.waitingFor || null; return out;
}
/** Move the stock in and post the journal of an adjustment (Dr stock / Cr stock found and gains). */
function dtAdjPost_(tx, user, a, rows) {
  var date = dtDay_(), gain = 0, dr = {}, items = dtItemsById_();
  rows.forEach(function (l) {
    var it = items[l.item_id], q = dtNum_(l.qty), led = dtStockLedger_(user, it);
    var unit = dtNum_(l.unit_cost) || dtAdjUnit_(user, it, l.location_id, '');
    var inLot = l.lot_id || (l.batch_no ? dtLotFor_(tx, user, it, { batch_no: l.batch_no, date: date }) : '');
    var mv = Stock.move(tx, user, [{ movement_type: 'adjustment', date: date, item_id: l.item_id, location_id: l.location_id, lot_id: inLot, qty_in: q, unit_cost: unit, source_table: 'purchase.inventory_adjustment', source_id: a.id }])[0];
    var g = Ledger.r2(Number(mv.value)); gain += g; dr[led] = Ledger.r2((dr[led] || 0) + g);
    tx.update('purchase.inventory_adjustment_line', l.id, { unit_cost: Math.round(unit * 1e6) / 1e6, value: g, stock_ledger_id: mv.id });
  });
  gain = Ledger.r2(gain);
  var jl = [];
  if (gain > 0) { Object.keys(dr).forEach(function (k) { if (dr[k]) jl.push({ ledger_id: k, debit: dr[k] }); }); jl.push({ ledger_id: Ledger.setting(user, 'ledger.stock_gain'), credit: gain, line_narration: 'Stock found' }); }
  var ch = { status: 'posted', loss_value: 0, gain_value: gain };
  if (jl.length) ch.journal_entry_id = Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.inventory_adjustment', sourceId: a.id, module: 'X1', narration: 'Stock adjustment ' + a.adj_no + ': ' + (a.note || ''), lines: jl }).id;
  tx.update('purchase.inventory_adjustment', a.id, ch);
  return ch;
}
function apiAdjustGet_(p, user) {
  var a = Store.get('purchase.inventory_adjustment', p.id); if (!a) throw new DtError('not_found', 'Not found');
  var names = dtNames_(), items = dtItemsById_();
  return Object.assign(dtAdjRow_(a, names), { version: a.version, itcReversed: 0, evidence: a.evidence_ref || '', decisionNote: a.decision_note || '', decidedAt: a.decided_at || '',
    canCancel: a.status === 'pending' && (a.requested_by === user.id || user.can('purchase.inventory_adjustment.approve')),
    lines: Store.find('purchase.inventory_adjustment_line', function (l) { return l.inventory_adjustment_id === a.id; }).sort(function (x, y) { return dtNum_(x.line_no) - dtNum_(y.line_no); }).map(function (l) {
      var it = items[l.item_id] || {};
      return { item: it.name || '', code: it.code || '', uom: it.base_uom || '', place: dtLocPath_(l.location_id), direction: l.direction, qty: dtNum_(l.qty), reason: l.reason, unit: dtNum_(l.unit_cost), value: dtNum_(l.value),
        batch: l.lot_id ? (Store.get('purchase.stock_lot', l.lot_id) || {}).lot_no || '' : l.batch_no || '' };
    }) });
}
function apiAdjustCancel_(p, user) {
  dtX1_(user);
  var a = Store.get('purchase.inventory_adjustment', p.id); if (!a) throw new DtError('not_found', 'Not found');
  if (a.status !== 'pending') throw new DtError('invalid', 'Only an adjustment waiting for approval can be withdrawn');
  if (a.requested_by !== user.id && !user.can('purchase.inventory_adjustment.approve')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('stock_adjust_cancel', user, function (tx) {
    tx.update('purchase.inventory_adjustment', a.id, { status: 'cancelled', decision_note: String(p.reason || '').trim() }, p.version);
    Store.find('wf.approval_request', function (r) { return r.source_id === a.id && ['submitted', 'in_review'].indexOf(r.status) >= 0; }).forEach(function (r) {
      tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: new Date() });
      Store.find('wf.approval_step', function (s) { return s.approval_request_id === r.id && !s.decision; }).forEach(function (s) { tx.update('wf.approval_step', s.id, { decision: 'noted', comment: 'Withdrawn', decided_at: new Date() }); });
    });
    tx.log('purchase.inventory_adjustment', a.id, 'withdraw', p.reason || '');
  });
  return apiAdjustGet_({ id: a.id }, user);
}
/** Approvals: how an adjustment shows and what deciding it means. */
var ADJUST_SOURCE_ = {
  link: 'adjustments',
  view: function (r, user) {
    var a = Store.get('purchase.inventory_adjustment', r.source_id) || {}, d = apiAdjustGet_({ id: a.id }, user);
    return { icon: 'edit_note', order: { id: a.id, no: a.adj_no, customer: d.note, total: dtNum_(r.value), status: a.status }, reason: (a.evidence_ref ? 'Proof: ' + a.evidence_ref : null),
      lines: d.lines.map(function (l) { return { item: l.item + ' · ' + l.place + ' · ' + dtOptLabel_(l.reason), qty: (l.direction === 'out' ? '−' : '+') + l.qty + ' ' + l.uom, list: l.unit || (l.qty ? Math.round(Math.abs(l.value) / l.qty * 100) / 100 : 0), pct: 0, net: Math.abs(l.value) }; }) };
  },
  decide: function (tx, user, r, decision, comment, now) {
    var a = Store.get('purchase.inventory_adjustment', r.source_id), rows = Store.find('purchase.inventory_adjustment_line', function (l) { return l.inventory_adjustment_id === a.id; });
    if (a.status !== 'pending') { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: now }); return { status: a.status, no: a.adj_no, message: 'It was withdrawn meanwhile' }; }
    if (decision === 'approve') {
      tx.update('wf.approval_request', r.id, { status: 'approved', closed_at: now });
      dtAdjPost_(tx, user, a, rows);
      tx.update('purchase.inventory_adjustment', a.id, { decided_by: user.id, decided_at: now, decision_note: comment || '' });
      tx.log('purchase.inventory_adjustment', a.id, 'approve', comment || '');
      return { status: 'posted', no: a.adj_no };
    }
    tx.update('wf.approval_request', r.id, { status: decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
    tx.update('purchase.inventory_adjustment', a.id, { status: 'rejected', decided_by: user.id, decided_at: now, decision_note: comment || '' });
    tx.log('purchase.inventory_adjustment', a.id, 'reject', comment || '');
    return { status: 'rejected', no: a.adj_no };
  }
};

/* ---------------------------------------------------------------- from Accounts.gs: bank and cash accounts, files sent with a record */
var BANK_KINDS_ = ['current', 'savings', 'overdraft', 'cash_credit', 'cash', 'upi_wallet'], BANK_LIMITED_ = ['overdraft', 'cash_credit'];
/** The accounts with their balance and what is left: for an overdraft or cash credit the limit plus the balance, else the balance. */
function dtBankRows_(user, bal) {
  return Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) {
    var l = Store.get('mdm.ledger', b.ledger_id) || {}, lim = BANK_LIMITED_.indexOf(b.account_kind) >= 0 ? dtNum_(b.limit_amount) : 0, bl = Ledger.r2(bal[b.ledger_id] || 0);
    return { id: b.id, version: b.version, name: l.name || b.bank_name || '', code: l.code || '', kind: b.account_kind, bankName: b.bank_name || '', branch: b.branch_name || '', last4: b.account_no_last4 || '', ifsc: b.ifsc || '', upi: b.upi_id || '',
      defaultReceipt: dtBool_(b.is_default_receipt), limit: lim, balance: bl, available: Ledger.r2(lim + bl) };
  }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); });
}
/** banks.list: the bank and cash accounts with their balances (the Chart of accounts card of the full system). */
function apiBankList_(p, user) {
  var leds = {}, bal = {}; Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).forEach(function (b) { leds[b.ledger_id] = true; });
  Store.find('fin.journal_line', function (l) { return leds[l.ledger_id]; }).forEach(function (l) { bal[l.ledger_id] = Ledger.r2((bal[l.ledger_id] || 0) + dtNum_(l.debit) - dtNum_(l.credit)); });
  return { banks: dtBankRows_(user, bal), canBank: user.can('mdm.bank_account.create') || user.can('mdm.bank_account.edit') };
}
/** banks.save {id?, version, name, kind, bank_name, branch_name, account_no, account_no_confirm, ifsc, upi_id, is_default_receipt, limit_amount}: a new one gets its own ledger. */
function apiBankSave_(p, user) {
  var old = p.id ? Store.get('mdm.bank_account', p.id) : null; if (p.id && (!old || old.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!user.can(old ? 'mdm.bank_account.edit' : 'mdm.bank_account.create')) throw new DtError('no_access', 'msg.no_access');
  var errs = [], name = String(p.name || '').trim(), kind = old ? (p.kind || old.account_kind) : p.kind, lim = dtNum_(p.limit_amount), ifsc = String(p.ifsc || '').toUpperCase().replace(/\s+/g, ''), acc = String(p.account_no || '').replace(/[\s-]/g, '').toUpperCase();
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (BANK_KINDS_.indexOf(kind) < 0) errs.push({ field: 'kind', message: 'Pick the kind of account' });
  if (old && (old.account_kind === 'cash') !== (kind === 'cash')) errs.push({ field: 'kind', message: 'A cash account stays cash, a bank account stays a bank account' });
  if (lim < 0) errs.push({ field: 'limit_amount', message: 'Enter the limit as a positive amount' }); else if (lim > 0 && BANK_LIMITED_.indexOf(kind) < 0) errs.push({ field: 'limit_amount', message: 'A limit is only for overdraft and cash credit accounts' });
  if (ifsc && !IFSC_RE.test(ifsc)) errs.push({ field: 'ifsc', message: 'Check the IFSC: 4 letters, 0, then 6 letters or digits' });
  if (acc && acc.indexOf('*') < 0) { if (!/^[A-Z0-9]{6,20}$/.test(acc)) errs.push({ field: 'account_no', message: 'Check the account number' }); else if (String(p.account_no_confirm || '').replace(/[\s-]/g, '').toUpperCase() !== acc) errs.push({ field: 'account_no_confirm', message: 'The two account numbers are not the same' }); } else acc = '';
  var dupName = Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && String(l.name).toLowerCase() === name.toLowerCase() && (!old || l.id !== old.ledger_id); }).length; if (name && dupName) errs.push({ field: 'name', message: 'A ledger with this name exists' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { account_kind: kind, bank_name: String(p.bank_name || '').trim(), branch_name: String(p.branch_name || '').trim(), ifsc: ifsc, upi_id: String(p.upi_id || '').trim(), is_default_receipt: kind !== 'cash' && !!p.is_default_receipt, limit_amount: BANK_LIMITED_.indexOf(kind) >= 0 ? lim : '' };
  if (acc) { row.account_no = Crypto.enc(acc); row.account_no_last4 = acc.slice(-4); }
  Tx.run(old ? 'bank_edit' : 'bank_create', user, function (tx) {
    if (row.is_default_receipt) Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && dtBool_(b.is_default_receipt) && (!old || b.id !== old.id); }).forEach(function (b) { tx.update('mdm.bank_account', b.id, { is_default_receipt: false }); });
    if (old) { var l = Store.get('mdm.ledger', old.ledger_id); if (l && l.name !== name) tx.update('mdm.ledger', l.id, { name: name }); tx.update('mdm.bank_account', old.id, row, p.version); return; }
    var type = kind === 'cash' ? 'cash' : 'bank', same = Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && l.ledger_type === type; }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); })[0]
      || Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && (l.ledger_type === 'bank' || l.ledger_type === 'cash'); })[0];
    if (!same) throw new DtError('invalid', 'There is no bank or cash group in the Chart of accounts');
    var taken = {}; Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).forEach(function (l) { taken[String(l.code)] = true; });
    var code = Number(same.code) || 1210; do { code++; } while (taken[String(code)]);
    var led = tx.insert('mdm.ledger', { code: String(code), name: name, ledger_group_id: same.ledger_group_id, ledger_type: type, sch3_line: same.sch3_line || '', cost_centre_required: false, allow_manual_posting: true, status: 'active', note: '' });
    tx.insert('mdm.bank_account', Object.assign({ ledger_id: led.id }, row));
  });
  return apiBankList_({}, user);
}
/**
 * Inside Ledger.post: money going out of a bank or cash account beyond its overdraft or cash credit limit (or below nil when it has none).
 * Setting bank.overdraw: off; warn (a note with the save); block (refused). The balance is what is posted so far plus this entry.
 */
function dtBankLimitCheck_(user, lines) {
  var mode = dtSetting_(user, 'bank.overdraw', 'warn'); if (mode === 'off' || !Config.has('mdm.bank_account')) return;
  var net = {}; lines.forEach(function (l) { net[l.ledger_id] = Ledger.r2((net[l.ledger_id] || 0) + dtNum_(l.credit) - dtNum_(l.debit)); });
  Object.keys(net).forEach(function (lid) {
    if (!(net[lid] > 0.005)) return;
    var b = Store.find('mdm.bank_account', function (x) { return x.ledger_id === lid; })[0]; if (!b) return;
    var bal = Store.find('fin.journal_line', function (x) { return x.ledger_id === lid; }).reduce(function (s, x) { return s + dtNum_(x.debit) - dtNum_(x.credit); }, 0);
    var lim = BANK_LIMITED_.indexOf(b.account_kind) >= 0 ? dtNum_(b.limit_amount) : 0, after = Ledger.r2(bal - net[lid]); if (after >= -lim - 0.005) return;
    var nm = (Store.get('mdm.ledger', lid) || {}).name || b.bank_name, over = Ledger.r2(-lim - after), amt = '₹' + over.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    var msg = lim ? nm + ' goes ' + amt + ' beyond its limit of ₹' + lim.toLocaleString('en-IN') : nm + ' goes below nil by ' + amt;
    if (mode === 'block') throw new DtError('invalid', 'invalid', [{ field: 'bank_account_id', message: msg + ': not saved. Bring money in first, or ask Accounts' }]);
    dtNote_(msg + '. Check the account.');
  });
}
/** Files sent with a voucher: [{dataUrl, name}], PDF or a photo, 5 MB each. */
function dtVoucherFilesIn_(files, errs) {
  return (files || []).filter(function (f) { return f && f.dataUrl; }).map(function (f, i) {
    var m = /^data:([a-z\/+.-]+);base64,(.+)$/i.exec(String(f.dataUrl));
    if (!m || !DOC_MIMES_[m[1].toLowerCase()]) { errs.push({ field: 'files', message: 'Attach a PDF or a photo (JPG, PNG)' }); return null; }
    var bytes = Utilities.base64Decode(m[2]), kb = Math.ceil(bytes.length / 1024);
    if (kb > DOC_MAX_KB_) { errs.push({ field: 'files', message: 'A file is ' + Math.round(kb / 1024) + ' MB: at most 5 MB' }); return null; }
    return { bytes: bytes, mime: m[1].toLowerCase(), ext: DOC_MIMES_[m[1].toLowerCase()], name: String(f.name || 'file').slice(0, 80), kb: kb };
  }).filter(Boolean);
}
