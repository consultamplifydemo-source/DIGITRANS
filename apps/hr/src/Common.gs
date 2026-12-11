/**
 * HR app (hr): the shared helpers that the full system keeps in files of departments this app leaves out.
 * Each block names the file it came from; the code is as it is there, less the branches that only served those departments.
 * - Purchase.gs, Receiving.gs, Sourcing.gs, Sales.gs and the small files: names, notices, who holds a right, settings, dates, words,
 *   choices; the approvals inbox (HR raises no approval of its own: a request the full system left is shown, and refused, by
 *   `dtApprovalSource_`).
 * - Masters.gs: phones in international form and the countries (employees and candidates); Docs.gs: a file sent from a screen.
 * - Accounts.gs and Payables.gs: the bank and cash accounts (Salary set-up › Bank and cash accounts), each one's bank file layout and
 *   its limit (Ledger.post), files sent with an expense claim.
 * - YearEnd.gs: the next financial year and its files (nightly), ledger balances for the staff provisions.
 */
var COMMON_ACTIONS = {
  'notices.list': { fn: function (p, u) { return apiNotices_(p, u); } },
  'notices.read': { fn: function (p, u) { return apiNoticesRead_(p, u); } },
  'notices.ref': { fn: function (p, u) { var ref = dtNoticeRef_(String(p.no || '')); return { ref: ref && Store.leftOut(ref.table) ? null : ref }; } },   // never a document of another department's app
  'approvals.list': { any: ['wf.approval_request.view'], fn: function (p, u) { return apiApprovals_(p, u); } },
  'approvals.decide': { any: ['wf.approval_request.approve'], fn: function (p, u) { return apiApprovalDecide_(p, u); } },   // the step's assignee is checked
  'banks.list': { any: ['mdm.bank_account.view', 'mdm.bank_account.create', 'mdm.bank_account.edit'], fn: function (p, u) { return apiBankList_(p, u); } },
  'banks.save': { any: ['mdm.bank_account.create', 'mdm.bank_account.edit'], fn: function (p, u) { return apiBankSave_(p, u); } },   // Drop 19.13
  'banks.layout': { p: 'mdm.bank_account.edit', fn: function (p, u) { return apiBankLayout_(p, u); } }   // Drop 19.70: the salary bank file keeps its own columns; the layout is kept for the other apps
};

/* ---------------------------------------------------------------- from Purchase.gs, Receiving.gs, Sales.gs: names, notices, rights, settings */
var LEVELS_ = ['L1', 'L2', 'L3', 'L4'];   // L1 is the highest authority
function dtNames_() { var m = {}; Store.all('mdm.user', true).forEach(function (u) { m[u.id] = dtBool_(u.is_protected) && !DT_SEES_DT_ ? 'System' : u.display_name; }); return m; }   // Drop 22.2
/** An in-app notice for one person (the Notices page lists them). */
function dtNotify_(tx, userId, body, link) {
  if (!userId) return;
  tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: userId, channel: 'in_app', template: 'notice', body: dtHideDtText_(body), link: link || '', delivery_status: 'sent', sent_at: new Date() });
}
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
function dtNum_(n) { return Number(n || 0); }
function dtAddDays_(d, n) { var x = new Date(d); x.setDate(x.getDate() + Number(n || 0)); return x; }
function dtChoices_(table, col) { return (Config.table(table).cols.filter(function (x) { return x.n === col; })[0] || { ch: '' }).ch.split(',').filter(String); }
function dtPrNo_(v) { var n = Number(String(v === undefined || v === null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; }
var DT_NOW_ = null;   // tests may set the clock (from StockCount.gs)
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
  if (!toks) return null;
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
/* ---------------------------------------------------------------- from Sales.gs: approvals */
/** HR raises no approval request of its own (its requests have their own stages); one the full system left for a person here is listed and refused. */
function dtApprovalSource_(table) {
  return {
    link: 'approvals',
    view: function (r, user) { return { icon: 'approval', source: table || '', other: true }; },
    decide: function () { throw new DtError('invalid', 'This document is not in this app: decide it in the app that keeps it'); }
  };
}
// ---------------------------------------------------------------- approvals
function apiApprovals_(p, user) {
  var names = {}; Store.all('mdm.user', true).forEach(function (u) { names[u.id] = u.display_name; });
  var mine = Store.find('wf.approval_step', function (s) { return s.assignee_user_id === user.id && !s.decision; });
  return mine.map(function (s) {
    var r = Store.get('wf.approval_request', s.approval_request_id) || {}, tt = Store.get('mdm.transaction_type', r.transaction_type_id) || {};
    var view = dtApprovalSource_(r.source_table).view(r, user);
    return Object.assign({ stepId: s.id, version: s.version, kind: tt.code, title: tt.name, value: dtNum_(r.value), unit: r.unit, raisedBy: names[r.raised_by], at: r.submitted_at, due: s.due_at, recommend: s.part === 'R' }, view);
  }).filter(function (x) { return ['submitted', 'in_review'].indexOf((Store.get('wf.approval_request', Store.get('wf.approval_step', x.stepId).approval_request_id) || {}).status) >= 0; })
    .map(function (x) { var now = new Date(); x.waitDays = x.at ? Math.max(0, Math.floor((now - new Date(x.at)) / 864e5)) : 0; x.pastDue = !!(x.due && new Date(x.due) < now); return x; })   // Drop 19.53: how long it has waited
    .sort(function (a, b) { return new Date(a.at || 0) - new Date(b.at || 0); });   // the oldest first
}
function apiApprovalDecide_(p, user) {
  var s = Store.get('wf.approval_step', p.stepId);
  if (!s || s.assignee_user_id !== user.id) throw new DtError('no_access', 'msg.no_access');
  if (s.decision) throw new DtError('invalid', 'Already decided');
  var r = Store.get('wf.approval_request', s.approval_request_id);
  if (['submitted', 'in_review'].indexOf(r.status) < 0) throw new DtError('invalid', 'This request is already ' + r.status);
  if (r.raised_by === user.id) throw new DtError('sod', 'msg.own_approval');
  if (!user.can('wf.approval_request.approve')) throw new DtError('no_access', 'msg.no_access');
  if (['approve', 'reject', 'return'].indexOf(p.decision) < 0) throw new DtError('invalid', 'Pick approve, reject or return');
  if (p.decision !== 'approve' && !String(p.comment || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'comment', message: 'Say why, so the sender can fix it' }]);
  var tt = Store.get('mdm.transaction_type', r.transaction_type_id);
  var out = {};
  var closeSteps = function (tx, now) {
    tx.update('wf.approval_step', s.id, { decision: p.decision, comment: p.comment || '', decided_at: now }, p.version);
    Store.find('wf.approval_step', function (x) { return x.approval_request_id === r.id && x.id !== s.id && !x.decision; }).forEach(function (x) {
      tx.update('wf.approval_step', x.id, { decision: 'noted', comment: 'Decided by ' + user.name, decided_at: now });
    });
  };
  var src = dtApprovalSource_(r.source_table);
  Tx.run('approval_decide', user, function (tx) {
    var now = new Date();
    closeSteps(tx, now);
    out.result = src.decide(tx, user, r, p.decision, p.comment || '', now);
    tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: r.raised_by, channel: 'in_app', template: 'approval_' + p.decision,
      body: tt.name + ' ' + (out.result.no || '') + ': ' + p.decision + (p.comment ? ' · ' + p.comment : ''), link: src.link, delivery_status: 'sent', sent_at: now });
  });
  return { result: out.result, waiting: apiApprovals_({}, user) };
}
/* ---------------------------------------------------------------- from Masters.gs: phones and countries */
/** Normalise a phone: national digits (trunk 0 dropped) and +<dial><digits>. Returns {value, e164} or {error}. */
function dtIntlPhone_(countryCode, raw, countries) {
  var c = countries[countryCode || 'IN'];
  if (!c) return { error: 'Pick the country' };
  var d = String(raw || '').replace(/\D/g, '');
  var dial = String(c.dial_code);
  if (String(raw || '').trim().charAt(0) === '+' && d.indexOf(dial) === 0) d = d.slice(dial.length);   // typed with the code
  var trunk = String(c.trunk_prefix || '');                                                              // e.g. 0 in 0484 234 5678
  if (trunk && d.indexOf(trunk) === 0 && d.length - trunk.length >= Number(c.phone_min_digits)) d = d.slice(trunk.length);
  if (d.length < Number(c.phone_min_digits) || d.length > Number(c.phone_max_digits)) {
    var n = c.phone_min_digits === c.phone_max_digits ? c.phone_min_digits : c.phone_min_digits + '–' + c.phone_max_digits;
    return { error: c.name + ' numbers have ' + n + ' digits after +' + dial };
  }
  if (countryCode === 'IN' && d.length === 10 && !/^[2-9]/.test(d)) return { error: 'Check the number' };
  return { value: d, e164: '+' + dial + d };
}
function dtCountries_() {
  var out = {}; Store.all('mdm.country').forEach(function (c) { out[c.code] = c; }); return out;
}
/* ---------------------------------------------------------------- from Docs.gs: a file sent from a screen */
var DOC_MIMES_ = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
var DOC_MAX_KB_ = 5120;
/** Check files sent from the screen: [{kind, dataUrl, fileName, doc_no}] → [{kind, mime, bytes, ext, fileName, doc_no, kb}]. HR files are of kind other (party documents are in the full system). */
function dtDocsIn_(list, errs) {
  return (list || []).filter(function (d) { return d && d.dataUrl; }).map(function (d) {
    var m = /^data:([a-z\/+.-]+);base64,(.+)$/i.exec(String(d.dataUrl)), field = 'doc_' + d.kind;
    if (d.kind !== 'other') { errs.push({ field: field, message: 'Pick what the document is' }); return null; }
    if (!m || !DOC_MIMES_[m[1].toLowerCase()]) { errs.push({ field: field, message: 'Attach a PDF or a photo (JPG, PNG)' }); return null; }
    var bytes = Utilities.base64Decode(m[2]), kb = Math.ceil(bytes.length / 1024);
    if (kb > DOC_MAX_KB_) { errs.push({ field: field, message: 'The file is ' + Math.round(kb / 1024) + ' MB: at most 5 MB' }); return null; }
    return { kind: d.kind, mime: m[1].toLowerCase(), ext: DOC_MIMES_[m[1].toLowerCase()], bytes: bytes, kb: kb, fileName: String(d.fileName || ''), doc_no: String(d.doc_no || '').trim().toUpperCase(), dx: {}, hash: '' };
  }).filter(Boolean);
}
/* ---------------------------------------------------------------- from Accounts.gs and Payables.gs: bank and cash accounts (Drops 19.13, 19.70) */
var IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;   // from Verify.gs
var BANK_KINDS_ = ['current', 'savings', 'overdraft', 'cash_credit', 'cash', 'upi_wallet'], BANK_LIMITED_ = ['overdraft', 'cash_credit'];
/** The accounts with their balance and what is left: for an overdraft or cash credit the limit plus the balance, else the balance. */
function dtBankRows_(user, bal) {
  return Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) {
    var l = Store.get('mdm.ledger', b.ledger_id) || {}, lim = BANK_LIMITED_.indexOf(b.account_kind) >= 0 ? dtNum_(b.limit_amount) : 0, bl = Ledger.r2(bal[b.ledger_id] || 0);
    return { id: b.id, version: b.version, name: l.name || b.bank_name || '', code: l.code || '', kind: b.account_kind, bankName: b.bank_name || '', branch: b.branch_name || '', last4: b.account_no_last4 || '', ifsc: b.ifsc || '', upi: b.upi_id || '',
      defaultReceipt: dtBool_(b.is_default_receipt), limit: lim, balance: bl, available: Ledger.r2(lim + bl),
      layout: b.account_kind === 'cash' ? null : dtBankLayout_(b), customLayout: !!b.payment_file_layout };   // Drop 19.70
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
/* ---------------------------------------------------------------- from YearEnd.gs: years, balances */
function dtPeErr_(field, message) { return new DtError('invalid', 'invalid', [{ field: field, message: message }]); }
function dtPeYearRows_(user) { return Store.find('mdm.fiscal_year', function (y) { return y.company_id === user.companyId; }).sort(function (a, b) { return dtDay_(a.start_date) - dtDay_(b.start_date); }); }
/** Ledger balances up to a day: {all: every entry, any: ledgers with entries, lineEntry: line → entry}. */
function dtPeBalances_(user, to) {
  var je = {}, o = { all: {}, any: {}, lineEntry: {} }; Store.find('fin.journal_entry', function (e) { return e.company_id === user.companyId && dtDay_(e.posting_date) <= to; }).forEach(function (e) { je[e.id] = e; });
  Store.find('fin.journal_line', function (l) { return je[l.journal_entry_id]; }).forEach(function (l) { o.lineEntry[l.id] = je[l.journal_entry_id]; o.any[l.ledger_id] = true; o.all[l.ledger_id] = Ledger.r2((o.all[l.ledger_id] || 0) + dtNum_(l.debit) - dtNum_(l.credit)); });
  return o;
}
/** Make this year's files with all their tabs, when they are missing. Returns the number of files made. */
function dtYearFiles_() {
  var cur = dtFyLabel_(), files = Config.files(), need = {}, made = 0;
  Object.keys(Config.dd().tables).forEach(function (k) { var t = Config.dd().tables[k]; if (t.split === 'fy' && !files[t.schema + '|' + cur]) (need[t.schema] = need[t.schema] || []).push(t.table); });
  if (!Object.keys(need).length) return 0;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return 0;
  try {
    Config._files = null; Cache_.drop('files'); files = Config.files();
    var cfg = Config.configSS(), cols = {}, root = dtFolder_(dtRootPath_().concat(['data']), true), it = root.getFoldersByName(cur), folder = it.hasNext() ? it.next() : root.createFolder(cur);
    dtReadTab_(cfg.getSheetByName('dd_column')).rows.forEach(function (c) { var k = c.schema + '.' + c.table; (cols[k] = cols[k] || []).push(c); });
    Object.keys(need).forEach(function (schema) {
      if (files[schema + '|' + cur]) return;
      var name = dtClient_() + '_' + schema + '_' + cur, f = dtFindSheetFile_(folder, name), ss = f ? SpreadsheetApp.openById(f.getId()) : SpreadsheetApp.create(name);
      if (!f) DriveApp.getFileById(ss.getId()).moveTo(folder);
      ss.setSpreadsheetTimeZone('Asia/Kolkata');
      need[schema].forEach(function (tb) { var list = cols[schema + '.' + tb].sort(function (a, b) { return a.pos - b.pos; }); if (!ss.getSheetByName(tb)) dtEnsureTab_(ss, tb, list); });
      ['Sheet1', 'Sheet 1'].forEach(function (d) { var sh = ss.getSheetByName(d); if (sh && ss.getSheets().length > 1 && sh.getLastRow() === 0) ss.deleteSheet(sh); });
      // listed only when every tab is there, so nobody writes into a half-made file
      var ft = cfg.getSheetByName('files'), fh = ft.getRange(1, 1, 1, ft.getLastColumn()).getValues()[0], row = { id: dtUuid_(), schema: schema, fiscal_year: cur, spreadsheet_id: ss.getId(), created_at: new Date(), version: 1, created_by: '', updated_by: '', updated_at: new Date(), deleted_at: '', tx_id: 'new_year' };
      ft.getRange(ft.getLastRow() + 1, 1, 1, fh.length).setValues([fh.map(function (h) { return row[h] === undefined ? '' : row[h]; })]);
      made++;
    });
    Cache_.drop('files'); Config._files = null; Store._memo = {}; Store._known = {};
  } finally { dtUnlock_(lock); }
  return made;
}
/** The next financial year, once it starts within a month (or when asked for). */
function dtPeNewYear_(user, force) {
  var ys = dtPeYearRows_(user), last = ys[ys.length - 1], n = 0; if (!last) return 0;
  while (n < 5) {
    var start = dtAddDays_(dtDay_(last.end_date), 1); if (!(force && n === 0 && start <= dtAddDays_(dtDay_(), 100)) && start > dtAddDays_(dtDay_(), 31)) break;
    var row = { name: dtFyLabel_(start), start_date: start, end_date: new Date(start.getFullYear() + 1, start.getMonth(), start.getDate() - 1), status: 'open' };
    Tx.run('new_year', user, function (tx) { last = tx.insert('mdm.fiscal_year', row); tx.log('mdm.fiscal_year', last.id, 'commit', 'Financial year ' + row.name); }); n++;
  }
  return n;
}
