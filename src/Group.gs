/**
 * Drop 8.6.1 (design work/drop86/design.md): several group companies in one DigiTrans.
 * Every table with company_id is kept apart by the company in scope (Store.scope, set from the session by Auth.user); the
 * header's Switch company moves a session to another company the person holds a role in (Auth.switchTo).
 *  - companies.list: the companies in this DigiTrans, which ones the person can work in, and the form's lookups.
 *  - companies.add (mdm.company.create: the two Super admins): a new company set up like the one you are in. Its chart of
 *    accounts, settings, number formats (numbers from 1), approval rules, reasons, payment terms, item categories and their
 *    details, HR set-up (work rules, shifts, leave types, salary components, statutory rates, joining checklist, message
 *    templates) and module switches are copied (CLONE_TABLES_); a head office branch and a main store are made; its own
 *    documents folder (documents › <name>); the Super admins of this company get the Super admin role there; a group entity
 *    can be linked (company_ref_id). Nothing else is copied: no parties, items, stock, books or people.
 *  - dtGroupTopUp_ (setupAll): set-up rows added to the first company by later upgrades (settings, number series, ledgers,
 *    reasons, module switches) are added to the other companies too, so every company has them.
 */
var GROUP_ACTIONS = {
  'companies.list': { fn: function (p, u) { return apiCompaniesList_(p, u); } },
  'companies.add': { p: 'mdm.company.create', fn: function (p, u) { return apiCompanyAdd_(p, u); } },
  'group.report': { p: 'mdm.group.view', fn: function (p, u) { return apiGroupReport_(p, u); } }
};

/** The set-up tables a new company copies from the company it is added from, in an order that keeps references valid. */
var CLONE_TABLES_ = ['mdm.fiscal_year', 'mdm.company_profile', 'mdm.ledger_group', 'mdm.ledger', 'mdm.it_block', 'mdm.asset_class', 'mdm.bank_account', 'mdm.payment_term', 'mdm.price_list',
  'mdm.item_category', 'mdm.attribute_def', 'mdm.reason_code', 'mdm.authority_rule', 'mdm.decision_right', 'mdm.designation', 'mdm.work_rule', 'mdm.shift',
  'mdm.leave_type', 'mdm.salary_component', 'mdm.statutory_rate', 'mdm.onboarding_item', 'mdm.message_template', 'rnd.parameter', 'wf.alert_rule', 'cfg.archive_policy',
  'cfg.module_switch', 'cfg.settings', 'mdm.number_series'];
var STD_COLS_ = ['id', 'company_id', 'branch_id', 'version', 'created_by', 'created_at', 'updated_by', 'updated_at', 'deleted_at', 'tx_id'];
var UUID_RX_ = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** A company's name as shown. */
function dtCoName_(c) { return c ? (c.trade_name || c.legal_name || '') : ''; }
/** The company in scope (else the first). */
function dtCompanyNow_() { return (Store._co && Store.get('mdm.company', Store._co)) || Store.all('mdm.company')[0] || {}; }
/** The Drive folder for the documents of the company in scope: its own folder, or the main documents folder. */
function dtDocsRoot_() {
  var c = dtCompanyNow_();
  if (c && c.documents_folder) { try { return DriveApp.getFolderById(c.documents_folder); } catch (e) {} }
  return DriveApp.getFolderById(dtProps_().getProperty('DOCS_FOLDER_ID'));
}

function apiCompaniesList_(p, user) {
  var me = Store.get('mdm.user', user.id), mine = {}; Auth.companies(me).forEach(function (c) { mine[c.id] = true; });
  var canAdd = user.can('mdm.company.create');
  var links = {}; Store.acrossCompanies(function () { return Store.all('mdm.group_entity'); }).forEach(function (g) { if (g.company_ref_id) links[g.company_ref_id] = g.name; });
  var cs = Store.all('mdm.company').filter(function (c) { return mine[c.id] || canAdd; }).map(function (c) {
    return { id: c.id, name: dtCoName_(c), legal: c.legal_name, state: c.state_code, current: c.id === user.companyId, canWork: !!mine[c.id], entity: links[c.id] || '' };
  });
  return { companies: cs, canAdd: canAdd,
    states: canAdd ? Store.all('mdm.gst_state').filter(function (s) { return String(s.code) !== '96'; }).map(function (s) { return { code: s.code, name: s.name }; }) : [],
    constitutions: canAdd ? Config.table('mdm.company').cols.filter(function (x) { return x.n === 'constitution'; })[0].ch.split(',') : [] };
}

function apiCompanyAdd_(p, user) {
  var errs = [], legal = String(p.legal_name || '').trim(), trade = String(p.trade_name || '').trim(), pan = String(p.pan || '').trim().toUpperCase();
  var cons = Config.table('mdm.company').cols.filter(function (x) { return x.n === 'constitution'; })[0].ch.split(',');
  var ent = p.groupEntityId ? Store.get('mdm.group_entity', p.groupEntityId) : null;
  if (p.groupEntityId && !ent) errs.push({ field: 'groupEntityId', message: 'Not found' });
  if (ent && ent.company_ref_id) errs.push({ field: 'groupEntityId', message: 'This group company is already kept here' });
  if (!legal) errs.push({ field: 'legal_name', code: 'required', message: 'msg.required' });
  if (cons.indexOf(String(p.constitution || '')) < 0) errs.push({ field: 'constitution', code: 'required', message: 'msg.required' });
  if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) errs.push({ field: 'pan', code: 'format', message: 'PAN looks like ABCDE1234F' });
  var st = Store.find('mdm.gst_state', function (s) { return String(s.code) === String(p.state_code || '') && String(s.code) !== '96'; })[0];
  if (!st) errs.push({ field: 'state_code', code: 'required', message: 'msg.required' });
  if (legal && Store.all('mdm.company').some(function (c) { return String(c.legal_name).trim().toLowerCase() === legal.toLowerCase(); })) errs.push({ field: 'legal_name', code: 'unique', message: 'A company of this name is already here' });
  if (pan && Store.all('mdm.company').some(function (c) { return c.pan && c.pan_last4 === pan.slice(-4) && dtCompanyPanOf_(c) === pan; })) errs.push({ field: 'pan', code: 'unique', message: 'A company with this PAN is already here' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);

  var from = Store.get('mdm.company', user.companyId), fromId = from.id;
  // what is copied, read under the company you are in
  var src = {}; CLONE_TABLES_.forEach(function (t) { src[t] = Store.find(t, function (r) { return r.company_id === fromId && dtCloneKeep_(t, r); }); });
  var store = Store.get('mdm.location', dtDefaultLoc_(user)) || {};
  var supers = dtUsersInRole_('CLIENT_SUPER').map(function (u) { return u.id; });
  if (user.roles.indexOf('CLIENT_SUPER') >= 0 && supers.indexOf(user.id) < 0) supers.push(user.id);
  var superRole = Store.find('mdm.role', function (r) { return r.code === 'CLIENT_SUPER'; })[0];

  // its own documents folder, made before the save and put in the bin if the save fails
  var folder = null, name = trade || legal;
  try { folder = DriveApp.getFolderById(dtProps_().getProperty('DOCS_FOLDER_ID')).createFolder(name.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80)); } catch (e) { folder = null; }
  var out = {};
  try {
    Tx.run('company_add', user, function (tx) {
      var coId = Utilities.getUuid(), brId = Utilities.getUuid(), map = {};
      map[fromId] = coId;
      CLONE_TABLES_.forEach(function (t) { src[t].forEach(function (r) { map[r.id] = Utilities.getUuid(); }); });
      var co = tx.insert('mdm.company', { id: coId, legal_name: legal, trade_name: trade, constitution: p.constitution, pan: Crypto.enc(pan), pan_last4: pan.slice(-4),
        registration_no: String(p.registration_no || ''), country_code: 'IN', address_line1: String(p.address_line1 || '[ADDRESS LINE 1]'), city: String(p.city || '[CITY]'),
        state_code: String(st.code), pin_code: String(p.pin_code || ''), fy_start_month: from.fy_start_month || 4, base_currency: from.base_currency || 'INR',
        inventory_method: from.inventory_method || 'perpetual', lock_frequency: from.lock_frequency || 'monthly', valuation_scope: from.valuation_scope || 'company',
        e_invoicing_applicable: false, credit_grace_days: from.credit_grace_days || 7, sign_in_secret: from.sign_in_secret || 'pin',
        default_session_timeout_minutes: from.default_session_timeout_minutes || 30, documents_folder: folder ? folder.getId() : '' });
      // the new company's own rows are checked and written as that company
      Store.scope(coId);
      tx.insert('mdm.branch', { id: brId, company_id: coId, branch_id: '', name: 'Head office', branch_type: 'head_office', gstin: String(p.gstin || ''), country_code: 'IN',
        address_line1: co.address_line1, city: co.city, state_code: String(st.code), pin_code: co.pin_code, opened_on: new Date() });
      var later = [];
      CLONE_TABLES_.forEach(function (t) {
        var cols = Config.table(t).cols, hasBr = cols.some(function (c) { return c.n === 'branch_id'; });
        src[t].forEach(function (r) {
          var row = dtCloneRow_(t, r, map, coId, user), defer = {};
          // a reference to a row copied later in this save is filled in once that row is there
          cols.forEach(function (c) { var v = row[c.n]; if (c.t === 'uuid' && v && map.__vals[v] && c.ref && c.ref.charAt(0) !== '@' && !tx.pending(c.ref, v)) { defer[c.n] = v; row[c.n] = ''; } });
          row.id = map[r.id]; row.company_id = coId; if (hasBr) row.branch_id = r.branch_id ? brId : '';
          tx.insert(t, row);
          if (Object.keys(defer).length) later.push([t, row.id, defer]);
        });
      });
      later.forEach(function (x) { tx.update(x[0], x[1], x[2]); });
      if (store.id) tx.insert('mdm.location', { company_id: coId, branch_id: brId, name: store.name || 'Main store', location_type: store.location_type, code: store.code || '',
        holds_stock: true, allow_negative: false, storage_class: store.storage_class || '', status: 'active' });
      if (superRole) supers.forEach(function (uid) { tx.insert('mdm.user_role', { company_id: coId, branch_id: '', user_id: uid, role_id: superRole.id, valid_from: new Date() }); });
      Store.scope(fromId);
      if (ent) tx.update('mdm.group_entity', ent.id, { company_ref_id: coId });
      tx.log('mdm.company', coId, 'insert', 'Group company added here: ' + name + ', set up like ' + dtCoName_(from));
      out.id = coId;
    });
  } catch (e) { Store.scope(fromId); if (folder) { try { folder.setTrashed(true); } catch (e2) {} } throw e; }
  return { id: out.id, name: name, list: apiCompaniesList_({}, user) };
}

/** Rows of a set-up table that a new company copies. */
function dtCloneKeep_(t, r) {
  if (t === 'mdm.designation') return /^JR-/.test(String(r.code || ''));   // the ready-made job designations; the company's own titles stay its own
  if (t === 'cfg.settings') return String(r.key).indexOf('brand.') !== 0;   // corporate colours are each company's own
  return true;
}
/** One copied row: references to copied rows point to the copies, references to anything else of the company are cleared. */
function dtCloneRow_(t, r, map, coId, user) {
  if (!map.__vals) { map.__vals = {}; Object.keys(map).forEach(function (k) { if (k.indexOf('__') !== 0) map.__vals[map[k]] = true; }); }
  var cols = Config.table(t).cols, row = {};
  cols.forEach(function (c) {
    if (STD_COLS_.indexOf(c.n) >= 0) return;
    var v = r[c.n];
    if (c.s === 'encrypt') { row[c.n] = ''; return; }
    if (typeof v === 'string' && v) v = v.replace(UUID_RX_, function (id) { return map[id] || id; });
    if (c.t === 'uuid' && v && c.ref && c.ref.charAt(0) !== '@' && !map.__vals[v] && dtCompanyTable_(c.ref)) v = '';
    row[c.n] = v === undefined ? '' : v;
  });
  if (t === 'mdm.number_series') row.next_number = 1;
  if (t === 'mdm.bank_account') { row.account_no = ''; row.account_no_last4 = ''; row.ifsc = ''; row.upi_id = ''; row.bank_party_id = ''; row.branch_name = ''; }
  if (t === 'cfg.module_switch') { row.changed_by = user.id; row.changed_at = new Date(); row.reason = 'Set up like ' + dtCoName_(Store.get('mdm.company', r.company_id)); }
  if (t === 'cfg.archive_policy') { row.last_run_at = ''; row.last_moved = ''; }
  return row;
}
/** A table whose rows belong to one company (it carries company_id and is not kept for the whole group). */
function dtCompanyTable_(full) {
  try { return !Store.SHARED[full] && Config.table(full).cols.some(function (c) { return c.n === 'company_id'; }); } catch (e) { return false; }
}
function dtCompanyPanOf_(c) { try { return String(Crypto.dec(c.pan)).toUpperCase(); } catch (e) { return ''; } }

/**
 * setupAll: an upgrade adds its new settings, number series, ledgers, reasons and module switches to the first company only.
 * Copy what another company lacks from the first company (by key), so every group company has them. One company: nothing.
 */
function dtGroupTopUp_() {
  if (typeof Store === 'undefined' || typeof Tx === 'undefined') return [];
  Store._memo = {}; Store._known = {};
  var cs = Store.acrossCompanies(function () { return Store.all('mdm.company'); }); if (cs.length < 2) return [];
  var first = cs[0], log = [];
  var keys = { 'cfg.settings': function (r) { return r.key; }, 'mdm.ledger': function (r) { return r.code; }, 'mdm.reason_code': function (r) { return r.kind + '|' + r.code; },
    'cfg.module_switch': function (r) { return r.module_code; }, 'mdm.message_template': function (r) { return r.code; }, 'mdm.number_series': null };
  var fyName = {}; Store.acrossCompanies(function () { return Store.all('mdm.fiscal_year'); }).forEach(function (y) { fyName[y.id] = y.name; });
  cs.slice(1).forEach(function (c) {
    if (typeof dtSetupMark_ === 'function') dtSetupMark_('group top-up, ' + dtCoName_(c), true);
    Store.scope(first.id);
    var sys = Jobs.sysUser(first.id); if (!sys) return;
    var src = {}; Object.keys(keys).forEach(function (t) { src[t] = Store.find(t, function (r) { return r.company_id === first.id; }); });
    var firstLedger = {}; src['mdm.ledger'].forEach(function (l) { firstLedger[l.id] = l.code; });
    Store.scope(c.id);
    var have = {}; Object.keys(keys).forEach(function (t) { have[t] = {}; Store.find(t, function (r) { return r.company_id === c.id; }).forEach(function (r) {
      have[t][t === 'mdm.number_series' ? r.document_type + '|' + fyName[r.fiscal_year_id] : keys[t](r)] = r; }); });
    var fyHere = {}; Store.find('mdm.fiscal_year', function (y) { return y.company_id === c.id; }).forEach(function (y) { fyHere[y.name] = y.id; });
    var groupHere = dtByNameMap_(); Store.find('mdm.ledger_group', function (g) { return g.company_id === c.id; }).forEach(function (g) { groupHere[g.name] = g.id; });
    var groupName = {}; Store.acrossCompanies(function () { return Store.all('mdm.ledger_group'); }).forEach(function (g) { groupName[g.id] = g.name; });
    var br = (Store.all('mdm.branch')[0] || {}).id || '', ctx = Auth.context(Store.get('mdm.user', sys.id), c, 'setup'), added = 0;
    Tx.run('group_top_up', ctx, function (tx) {
      var ledgerHere = {}; Object.keys(have['mdm.ledger']).forEach(function (k) { ledgerHere[k] = have['mdm.ledger'][k].id; });
      src['mdm.ledger'].forEach(function (l) {
        if (have['mdm.ledger'][l.code] || !groupHere[groupName[l.ledger_group_id]]) return;
        var n = tx.insert('mdm.ledger', { company_id: c.id, code: l.code, name: l.name, ledger_group_id: groupHere[groupName[l.ledger_group_id]], ledger_type: l.ledger_type, cost_centre_required: l.cost_centre_required, allow_manual_posting: l.allow_manual_posting });
        ledgerHere[l.code] = n.id; added++;
      });
      src['mdm.reason_code'].forEach(function (r) { if (have['mdm.reason_code'][r.kind + '|' + r.code]) return; tx.insert('mdm.reason_code', { company_id: c.id, kind: r.kind, code: r.code, label: r.label, active: r.active }); added++; });
      src['mdm.message_template'].forEach(function (r) { if (have['mdm.message_template'][r.code]) return; tx.insert('mdm.message_template', { company_id: c.id, code: r.code, name: r.name, audience: r.audience, body: r.body, status: r.status }); added++; });
      src['cfg.module_switch'].forEach(function (r) { if (have['cfg.module_switch'][r.module_code]) return; tx.insert('cfg.module_switch', { company_id: c.id, module_code: r.module_code, is_on: r.is_on, changed_by: sys.id, changed_at: new Date(), reason: 'Added by an upgrade' }); added++; });
      src['cfg.settings'].forEach(function (r) {
        if (have['cfg.settings'][r.key] || String(r.key).indexOf('brand.') === 0) return;
        var v = String(r.value == null ? '' : r.value).replace(UUID_RX_, function (id) { return firstLedger[id] && ledgerHere[firstLedger[id]] ? ledgerHere[firstLedger[id]] : id; });
        tx.insert('cfg.settings', { company_id: c.id, key: r.key, value: v, module: r.module, locked_by_digitrans: r.locked_by_digitrans, next_value: r.next_value || '', next_effective_from: r.next_effective_from || '' }); added++;
      });
      src['mdm.number_series'].forEach(function (r) {
        var fy = fyName[r.fiscal_year_id]; if (!fyHere[fy] || have['mdm.number_series'][r.document_type + '|' + fy]) return;
        tx.insert('mdm.number_series', { company_id: c.id, branch_id: r.branch_id ? br : '', document_type: r.document_type, fiscal_year_id: fyHere[fy], pattern: r.pattern, next_number: 1 }); added++;
      });
      // Drop 25: dashboard defaults from the registry (never the first company's tuning)
      if (typeof dtDashSeed_ === 'function' && Config.has('cfg.dashboard_widget')) added += dtDashSeed_(c.id, Store.find('cfg.dashboard_widget', function (r) { return r.company_id === c.id; }),
        function (rs) { rs.forEach(function (x) { tx.insert('cfg.dashboard_widget', x); }); }, function (r, ch) { tx.update('cfg.dashboard_widget', r.id, ch); });
    });
    if (added) log.push('Added ' + added + ' set-up rows to ' + dtCoName_(c));
  });
  Store.scope(null);
  return log;
}

/* ---------------------------------------------------------------- Drop 8.6.4: the group report */
/**
 * group.report: every company in this DigiTrans side by side, read across the group (owner and GM: mdm.group.view).
 * Sales, purchases and payroll cost for the period (from–to, default the financial year to date); stock value, amounts to receive
 * and pay, and people as of today. Each figure also says how much of it is with group companies here (parties linked on Group
 * companies, Drop 8.6.3); the group total takes that out, and leaves out the amounts staff transfers left due between companies.
 */
function apiGroupReport_(p, user) {
  var fy = Ledger.year(user, new Date()), from = p.from ? dtYmd_(p.from) : dtYmd_(fy.start_date), to = p.to ? dtYmd_(p.to) : dtYmd_(new Date());
  if (from > to) throw new DtError('invalid', 'invalid', [{ field: 'from', message: 'The start is after the end' }]);
  var r2 = Ledger.r2, inP = function (d) { var y = d ? dtYmd_(d) : ''; return y && y >= from && y <= to; };
  var mine = Auth.companies(Store.get('mdm.user', user.id) || {}).map(function (c) { return c.id; });
  var rows = Store.all('mdm.company').filter(function (c) { return !c.deleted_at; }).map(function (c) {
    return Store.acrossCompanies(function () {
      var co = c.id, own = function (r) { return r.company_id === co && !r.deleted_at; };
      var links = typeof dtIcLinks_ === 'function' ? dtIcLinks_(co) : {}, icParty = {};
      Object.keys(links).forEach(function (k) { if (links[k].partyId) icParty[links[k].partyId] = true; });
      var f = { sales: 0, icSales: 0, purchases: 0, icPurchases: 0, stock: 0, receivables: 0, icReceivables: 0, payables: 0, icPayables: 0, headcount: 0, payroll: 0, dueFrom: 0, dueTo: 0 };
      Store.find('sales.invoice', function (x) { return own(x) && x.status !== 'cancelled' && x.status !== 'draft' && inP(x.invoice_date); }).forEach(function (x) { var v = dtNum_(x.taxable_value); f.sales += v; if (icParty[x.customer_party_id]) f.icSales += v; });
      Store.find('sales.credit_note', function (x) { return own(x) && x.status === 'posted' && inP(x.credit_date); }).forEach(function (x) { var v = dtNum_(x.taxable_value); f.sales -= v; if (icParty[x.customer_party_id]) f.icSales -= v; });
      Store.find('purchase.supplier_bill', function (x) { return own(x) && x.status === 'posted' && inP(x.vendor_bill_date); }).forEach(function (x) { var v = dtNum_(x.taxable_value); f.purchases += v; if (icParty[x.vendor_party_id]) f.icPurchases += v; });
      Store.find('purchase.debit_note', function (x) { return own(x) && x.status === 'posted' && inP(x.debit_date); }).forEach(function (x) { var v = dtNum_(x.taxable_value); f.purchases -= v; if (icParty[x.vendor_party_id]) f.icPurchases -= v; });
      Store.find('purchase.stock_balance', own).forEach(function (x) { f.stock += dtNum_(x.value); });
      Store.find('fin.open_item', function (x) { return own(x) && x.status !== 'cancelled'; }).forEach(function (x) {
        var v = dtNum_(x.balance);
        if (x.side === 'receivable') { f.receivables += v; if (icParty[x.party_id]) f.icReceivables += v; }
        else if (x.side === 'payable') { f.payables += v; if (icParty[x.party_id]) f.icPayables += v; }
      });
      f.headcount = Store.find('mdm.employee', function (e) { return own(e) && e.status !== 'exited'; }).length;
      Store.find('hr.payroll_run', function (x) { return own(x) && ['posted', 'paid'].indexOf(x.status) >= 0 && String(x.period || '') >= from.slice(0, 7) && String(x.period || '') <= to.slice(0, 7); })
        .forEach(function (x) { f.payroll += dtNum_(x.gross_total) + dtNum_(x.employer_total); });
      var bal = function (key) {
        var id = Config.setting(co, key, ''); if (!id) return 0;
        return Store.find('fin.journal_line', function (l) { return l.ledger_id === id && !l.deleted_at; }).reduce(function (s, l) { return s + dtNum_(l.debit) - dtNum_(l.credit); }, 0);
      };
      f.dueFrom = r2(bal('ledger.group_receivable')); f.dueTo = r2(-bal('ledger.group_payable'));
      Object.keys(f).forEach(function (k) { if (k !== 'headcount') f[k] = r2(f[k]); });
      var cashIds = {}; Store.find('mdm.bank_account', own).forEach(function (b) { if (b.ledger_id) cashIds[b.ledger_id] = true; });   // Drop 19.18
      f.cash = r2(Store.find('fin.journal_line', function (l) { return cashIds[l.ledger_id] && !l.deleted_at; }).reduce(function (s, l) { return s + dtNum_(l.debit) - dtNum_(l.credit); }, 0));
      return { id: co, name: dtCoName_(c), current: co === user.companyId, canOpen: mine.indexOf(co) >= 0, f: f };
    });
  });
  rows.forEach(function (x) { try { x.f.profit = r2(dtConsIn_(x.id, function (u) { return apiFsGet_({ from: from, to: to }, u).pl.cur.profit; })); } catch (e) { x.f.profit = 0; x.f.profitMissing = true; } });   // Drop 19.18: each company's own profit and loss
  var sum = function (k) { return r2(rows.reduce(function (s, x) { return s + x.f[k]; }, 0)); };
  var total = { sales: r2(sum('sales') - sum('icSales')), purchases: r2(sum('purchases') - sum('icPurchases')), stock: sum('stock'),
    receivables: r2(sum('receivables') - sum('icReceivables')), payables: r2(sum('payables') - sum('icPayables')), headcount: sum('headcount'), payroll: sum('payroll'), profit: sum('profit'), cash: sum('cash'),
    takenOut: { sales: sum('icSales'), purchases: sum('icPurchases'), receivables: sum('icReceivables'), payables: sum('icPayables'), dueFrom: sum('dueFrom'), dueTo: sum('dueTo') } };
  return { from: from, to: to, rows: rows, total: total, mismatch: Math.abs(total.takenOut.sales - total.takenOut.purchases) > 0.5 };
}
