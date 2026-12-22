/**
 * Purchase & Stores app (pstores): the shared helpers that the full system keeps in files of departments this app leaves out.
 * Each block names the file it came from; the code is as it is there, less the branches that only served those departments.
 * - Sales.gs: shared lookups (parties, addresses, the branch's state, the main store, tax codes, GST), the approvals engine
 *   (`dtRaiseApprovalFor_`, `approvals.list`, `approvals.decide`, without the sales-order branches; every source comes from
 *   `dtApprovalSource_` in Purchase.gs) and amounts in words.
 * - Attendance.gs, Hr.gs, Payroll.gs, Work.gs, Recruit.gs: dates, rounding, money, HTML, JSON lists, link hashes and the app's address.
 * - Accounts.gs: bank and cash accounts (`banks.list`, `banks.save`, the overdraft check inside `Ledger.post`) and files sent with a bill.
 */
var COMMON_ACTIONS = {
  'approvals.list': { any: ['wf.approval_request.view', 'purchase.quick_purchase.create'], fn: function (p, u) { return apiApprovals_(p, u); } },   // Drop 23: a senior named on a spot or emergency purchase
  'approvals.decide': { any: ['wf.approval_request.approve', 'mdm.party.expiry_exception', 'purchase.quick_purchase.create'], fn: function (p, u) { return apiApprovalDecide_(p, u); } },   // the step's assignee is checked
  'banks.list': { any: ['mdm.bank_account.view', 'mdm.bank_account.create', 'mdm.bank_account.edit'], fn: function (p, u) { return apiBankList_(p, u); } },
  'banks.save': { any: ['mdm.bank_account.create', 'mdm.bank_account.edit'], fn: function (p, u) { return apiBankSave_(p, u); } }   // Drop 19.13
};

/* ---------------------------------------------------------------- from Sales.gs: shared lookups */
var LEVELS_ = ['L1', 'L2', 'L3', 'L4'];   // L1 is the highest authority
// ---------------------------------------------------------------- shared lookups
function dtParty_(partyId) { return Store.get('mdm.party', partyId) || {}; }
function dtBillAddr_(partyId) {
  return Store.find('mdm.party_address', function (a) { return a.party_id === partyId && (a.address_kind === 'billing' || a.address_kind === 'registered'); })[0] || null;
}
function dtBranchState_(user) { var b = Store.get('mdm.branch', user.branchId) || Store.all('mdm.branch')[0]; return String(b.state_code || (Store.get('mdm.company', user.companyId) || {}).state_code); }
/** The main store: the first stand-alone place that holds usable stock (Drop 9.1: not a bin inside a store, not an inactive one). */
function dtDefaultLoc_(user) {
  var ls = Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtBool_(l.holds_stock); });
  return ((ls.filter(function (l) { return !l.parent_id && l.status !== 'inactive' && Stock.usable(l); })[0] || ls[0]) || {}).id || '';
}
function dtTaxCode_(id) { return Store.get('mdm.tax_code', id) || { gst_rate: 0, cess_rate: 0 }; }
function dtNum_(n) { return Number(n || 0); }
function dtAddDays_(d, n) { var x = new Date(d); x.setDate(x.getDate() + Number(n || 0)); return x; }
function dtR4_(n) { return Math.round(Number(n) * 10000) / 10000; }
/** GST on a taxable value: CGST+SGST inside the branch's state, IGST across states. */
function dtGst_(taxable, taxCode, intra, zeroRated) {
  var rate = zeroRated ? 0 : dtNum_(taxCode.gst_rate), cessRate = zeroRated ? 0 : dtNum_(taxCode.cess_rate);
  var t = { rate: rate, cgst: 0, sgst: 0, igst: 0, cess: Ledger.r2(taxable * cessRate / 100) };
  if (intra) { t.cgst = Ledger.r2(taxable * rate / 200); t.sgst = Ledger.r2(taxable * rate / 200); } else t.igst = Ledger.r2(taxable * rate / 100);
  t.total = Ledger.r2(t.cgst + t.sgst + t.igst + t.cess);
  return t;
}
/** Indian numbering in words: 1,23,456 → One Lakh Twenty-Three Thousand Four Hundred Fifty-Six Rupees Only. */
function dtRupeesInWords_(n) {
  var a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var t = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function two(x) { return x < 20 ? a[x] : t[Math.floor(x / 10)] + (x % 10 ? '-' + a[x % 10] : ''); }
  function three(x) { return (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : ''); }
  var r = Math.floor(n), p = Math.round((n - r) * 100), parts = [];
  var cr = Math.floor(r / 10000000), lk = Math.floor(r / 100000) % 100, th = Math.floor(r / 1000) % 100, rest = r % 1000;
  if (cr) parts.push(three(cr) + ' Crore'); if (lk) parts.push(two(lk) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand'); if (rest) parts.push(three(rest));
  return (parts.length ? parts.join(' ') : 'Zero') + ' Rupees' + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only';
}

/* ---------------------------------------------------------------- from Sales.gs: approvals */
/**
 * Users who may decide: for a limit type, people of the required level or higher in the department with the approve right;
 * for a decision type, people holding the decision permission. Never the person who raised it. Falls back to L1.
 */
/** The right that decides each kind of approval (others: wf.approval_request.approve). */
var APPROVAL_RIGHT_ = { document_waiver: 'mdm.party.waive', document_expiry: 'mdm.party.expiry_exception', stock_adjustment: 'purchase.inventory_adjustment.approve' };
function dtApprovers_(user, tt, need, dept, makers) {
  var company = Store.get('mdm.company', user.companyId);
  // pass 5: never the raiser, nor whoever made the document (an order drafted by one person and sent by another)
  var people = Store.find('mdm.user', function (u) { return u.status === 'active' && u.id !== user.id && (makers || []).indexOf(u.id) < 0; }).map(function (u) { return { u: u, c: Auth.context(u, company, '') }; });
  var depOf = {}; Store.all('mdm.role').forEach(function (r) { depOf[r.code] = r.department_code; });
  var perm = APPROVAL_RIGHT_[tt.code] || 'wf.approval_request.approve';
  var ok = people.filter(function (x) {
    if (!x.c.can(perm)) return false;
    if (tt.kind === 'decision') return true;
    if (String(need).indexOf('R:') === 0) return x.c.roles.indexOf(need.slice(2)) >= 0;   // a role tier, such as the General Manager
    if (String(need).indexOf('U:') === 0) return x.u.id === need.slice(2);                  // a named person, such as a department head
    return LEVELS_.indexOf(x.c.level) <= LEVELS_.indexOf(need) && x.c.roles.some(function (r) { return depOf[r] === dept; });
  });
  if (tt.code === 'document_expiry') { var lv = dtDxLevels_(user); ok = ok.filter(function (x) { return lv.indexOf(x.c.level) >= 0; }); }   // Drop 17.2: levels named in the setting
  if (!ok.length) ok = people.filter(function (x) { return x.c.level === 'L1' && x.c.can(perm); });
  // the DigiTrans account only steps in when nobody at the client can
  var client = ok.filter(function (x) { return !x.c.isDigiTrans; });
  return (client.length ? client : ok);
}
/**
 * Raise an approval for any document. doc: {table, id, no, total, hash, link, to?}. need = the authority level required (limit types).
 * Drop 23: doc.to = [user ids] names the approvers outright (a spot or emergency purchase goes to the one senior the buyer named),
 * skipping the search by right and level.
 */
function dtRaiseApprovalFor_(tx, user, tt, doc, value, need, dept, reason) {
  if (!tt) throw new DtError('setup', 'Approval type missing');
  var company = doc.to ? Store.get('mdm.company', user.companyId) : null;
  var who = doc.to ? doc.to.map(function (id) { var u = Store.get('mdm.user', id); return u ? { u: u, c: Auth.context(u, company, '') } : null; }).filter(Boolean) : dtApprovers_(user, tt, need, tt.department_code || dept, doc.makers);
  if (!who.length) throw new DtError('setup', 'Nobody can approve this yet. Ask your administrator to give someone the approve right.');
  var rule = need ? Store.find('mdm.authority_rule', function (r) { return r.transaction_type_id === tt.id && (String(need).indexOf('R:') === 0 ? r.role_code === need.slice(2) : r.authority_level === need && !r.role_code); })[0] : null;
  var req = tx.insert('wf.approval_request', { transaction_type_id: tt.id, source_table: doc.table, source_id: doc.id, document_hash: doc.hash,
    value: value, unit: tt.limit_unit || 'amount', department_code: tt.department_code || dept, raised_by: user.id, authority_rule_id: rule ? rule.id : '',
    decision_right_ids: [], status: 'submitted', owner_self_action: false, submitted_at: new Date(), reason: reason || '' });
  var due = new Date(Date.now() + dtNum_(tt.response_hours || 24) * 3600000);
  who.forEach(function (x, i) {
    tx.insert('wf.approval_step', { approval_request_id: req.id, sequence: 1, part: doc.part || 'A', role_code: x.c.roles[0] || '', assignee_user_id: x.u.id, due_at: due });
    tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: x.u.id, channel: 'in_app', template: 'approval_waiting',
      body: tt.name + ': ' + doc.no + ' · ₹' + dtNum_(doc.total).toFixed(2) + (reason ? ' · ' + reason : ''), link: 'approvals', delivery_status: 'sent', sent_at: new Date() });
  });
  req._names = who.map(function (x) { return x.u.display_name; });
  return req;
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
/** pass 5: who made the document an approval is about (beside its raiser): never asked to decide it. An order and its amendments: the
 *  order's maker; a request: the person it is for. A cancel asked, a spot purchase and the other kinds: the raiser alone. */
function dtApprovalMakers_(r) {
  var tt = Store.get('mdm.transaction_type', r.transaction_type_id) || {};
  if (r.source_table === 'purchase.purchase_order' && tt.code !== 'po_cancel') { var o = Store.get('purchase.purchase_order', r.source_id); return o && o.created_by ? [o.created_by] : []; }
  if (r.source_table === 'purchase.po_amendment') { var a = Store.get('purchase.po_amendment', r.source_id), o2 = a && Store.get('purchase.purchase_order', a.purchase_order_id); return o2 && o2.created_by ? [o2.created_by] : []; }
  if (r.source_table === 'purchase.purchase_request') { var q = Store.get('purchase.purchase_request', r.source_id); return q ? [q.requested_by, q.created_by].filter(Boolean) : []; }
  return [];
}
function apiApprovalDecide_(p, user) {
  var s = Store.get('wf.approval_step', p.stepId);
  if (!s || s.assignee_user_id !== user.id) throw new DtError('no_access', 'msg.no_access');
  if (s.decision) throw new DtError('invalid', 'Already decided');
  var r = Store.get('wf.approval_request', s.approval_request_id);
  if (['submitted', 'in_review'].indexOf(r.status) < 0) throw new DtError('invalid', 'This request is already ' + dtWordOf_(r.status));
  if (r.raised_by === user.id || dtApprovalMakers_(r).indexOf(user.id) >= 0) throw new DtError('sod', 'msg.own_approval');
  // Drop 23: the quick-purchase right alone only decides quick purchases; every other document keeps its old rights
  if (r.source_table !== 'purchase.quick_purchase' && !user.can('wf.approval_request.approve') && !user.can('mdm.party.expiry_exception')) throw new DtError('no_access', 'msg.no_access');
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
  // every document's own module decides what approval means (dtApprovalSource_ in Purchase.gs)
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

/* ---------------------------------------------------------------- from Attendance.gs, Hr.gs, Payroll.gs, Work.gs, Recruit.gs */
/* ---------------------------------------------------------------- time */
function dtAttNow_() { return DT_NOW_ ? DT_NOW_() : new Date(); }
function dtYmd_(v) {
  if (!v) return '';
  if (v instanceof Date) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return v.getFullYear() + '-' + p(v.getMonth() + 1) + '-' + p(v.getDate()); }
  var s = String(v).trim(); if (/^\d{4}-\d\d-\d\d$/.test(s)) return s;
  var d = new Date(s); return isNaN(d.getTime()) ? '' : dtYmd_(d);   // a timestamp: the local (India) day
}
function dtIstYmd_(d) { return Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd'); }
function dtDateIn_(v) { if (!v) return ''; var d = new Date(v); return isNaN(d.getTime()) ? 'bad' : dtDay_(d); }
/* ---------------------------------------------------------------- small helpers */
function dtR2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function dtPayJson_(v, dflt) { if (!v) return dflt; try { return JSON.parse(v); } catch (e) { return dflt; } }
function dtMoney_(n) { var v = dtR2_(n), neg = v < 0; v = Math.abs(v); var s = v.toFixed(2).split('.'), x = s[0], last = x.slice(-3), rest = x.slice(0, -3); if (rest) last = ',' + last; rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ','); return (neg ? '-' : '') + '₹' + rest + last + '.' + s[1]; }
function dtHtmlEsc_(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
/* ---------------------------------------------------------------- shared */
function dtWkJson_(v) { var x = v; if (typeof v === 'string') { try { x = JSON.parse(v || '[]'); } catch (e) { x = []; } } return Array.isArray(x) ? x : []; }
function dtRecHash_(t) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'dtrec|' + t, Utilities.Charset.UTF_8)); }
function dtAppUrl_(user) {
  var u = dtSetting_(user, 'rec.app_url', '');
  if (u) return u;
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

/* ---------------------------------------------------------------- from Accounts.gs: bank and cash accounts, files sent with a bill */
/* ---------------------------------------------------------------- Drop 19.13: bank and cash accounts */
var BANK_KINDS_ = ['current', 'savings', 'overdraft', 'cash_credit', 'cash', 'upi_wallet'], BANK_LIMITED_ = ['overdraft', 'cash_credit'];
/** The accounts with their balance and what is left: for an overdraft or cash credit the limit plus the balance, else the balance. */
function dtBankRows_(user, bal) {
  return Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) {
    var l = Store.get('mdm.ledger', b.ledger_id) || {}, lim = BANK_LIMITED_.indexOf(b.account_kind) >= 0 ? dtNum_(b.limit_amount) : 0, bl = Ledger.r2(bal[b.ledger_id] || 0);
    return { id: b.id, version: b.version, name: l.name || b.bank_name || '', code: l.code || '', kind: b.account_kind, bankName: b.bank_name || '', branch: b.branch_name || '', last4: b.account_no_last4 || '', ifsc: b.ifsc || '', upi: b.upi_id || '',
      defaultReceipt: dtBool_(b.is_default_receipt), limit: lim, balance: bl, available: Ledger.r2(lim + bl),
      layout: b.account_kind === 'cash' || typeof dtBankLayout_ !== 'function' ? null : dtBankLayout_(b), customLayout: !!b.payment_file_layout };   // Drop 19.70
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
    if (old) { var l = Store.get('mdm.ledger', old.ledger_id); if (l && !dtSameText_(l.name, name, user.companyId)) tx.update('mdm.ledger', l.id, { name: name }); tx.update('mdm.bank_account', old.id, row, p.version); return; }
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
