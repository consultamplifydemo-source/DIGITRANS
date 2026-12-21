/**
 * DigiTrans — starter data loaded by setupAll(). Each table is seeded only while it is empty.
 * Demo values in [BRACKETS] are placeholders to be replaced on the Company page.
 */
function dtSeed_(fileMap, colsBy, fy, cfg, mctx) {
  var log = [];
  var ss = {};
  fileMap.forEach(function (m) { ss[m.schema + (m.fy ? '|fy' : '')] = SpreadsheetApp.openById(m.id); });
  function book(schema) { return schema === 'cfg' ? cfg : ss[schema]; }
  function empty(schema, tab) { return book(schema).getSheetByName(tab).getLastRow() <= 1; }
  var ctx = {};
  function ins(schema, tab, rows) {
    if (!empty(schema, tab)) { return dtReadTab_(book(schema).getSheetByName(tab)).rows; }
    dtSetupInsert_(book(schema), tab, colsBy[schema + '.' + tab], rows, ctx);
    log.push('Seeded ' + schema + '.' + tab + ' (' + rows.length + ')');
    return rows;
  }
  function src(tab) { return dtReadTab_(cfg.getSheetByName('dd_' + tab)).rows; }

  // ---- platform catalogue (config file) ----
  var modules = src('module');
  ins('cfg', 'module', modules.map(function (m) {
    return { code: m.code, name: m.name, kind: m.kind, owner_dept: m.owner_dept, mandatory: dtBool_(m.mandatory), depends_on: m.depends_on ? JSON.stringify(String(m.depends_on).split(',')) : '[]' };
  }));
  var pm = [];
  src('profile_module').forEach(function (p) {
    String(p.default_modules).split(',').forEach(function (m) { pm.push({ profile_code: p.profile_code, module_code: m }); });
  });
  ins('cfg', 'profile_module', pm);
  ins('cfg', 'ui_action', src('ui_action').map(function (a) {
    return { action: a.action, icon: a.icon, module: a.module, caption_en: a.caption_en, caption_hi: a.caption_hi, caption_ml: a.caption_ml };
  }));
  ins('cfg', 'ui_text', src('ui_text').map(function (t) { return { key: t.key, en: t.en, hi: t.hi, ml: t.ml }; }));
  // captions and icons added by later drops: top up the keys that are missing, never overwrite edited ones
  [['ui_text', 'key', function (t) { return { key: t.key, en: t.en, hi: t.hi, ml: t.ml }; }],
   ['ui_action', 'action', function (a) { return { action: a.action, icon: a.icon, module: a.module, caption_en: a.caption_en, caption_hi: a.caption_hi, caption_ml: a.caption_ml }; }]].forEach(function (x) {
    var have = {}; dtReadTab_(cfg.getSheetByName(x[0])).rows.forEach(function (r) { have[r[x[1]]] = true; });
    var add = src(x[0]).filter(function (r) { return !have[r[x[1]]]; }).map(x[2]);
    if (add.length) { dtSetupInsert_(cfg, x[0], colsBy['cfg.' + x[0]], add, ctx); log.push('Added ' + add.length + ' to cfg.' + x[0]); }
  });

  // ---- organisation ----
  ins('mdm', 'department', [
    ['D1', 'Management', 'rpt'], ['D2', 'Finance & Accounts', 'fin'], ['D3', 'Sales & Marketing', 'sales'],
    ['D4', 'Purchase & Stores', 'purchase'], ['D5', 'Operations', 'ops'], ['D6', 'HR & Administration', 'hr'], ['D7', 'Research & Development', 'rnd']
  ].map(function (d) { return { code: d[0], name: d[1], transaction_schema: d[2] }; }));

  ins('mdm', 'gst_state', GST_STATES_.map(function (s) { return { code: s[0], name: s[1], is_union_territory: s[2] }; }));
  ins('mdm', 'country', COUNTRIES_.map(function (c) { return { code: c[0], name: c[1], dial_code: c[2], phone_min_digits: c[3], phone_max_digits: c[4], trunk_prefix: c[5], is_active: true }; }));
  ins('mdm', 'uom', UOMS_.map(function (u) { return { code: u[0], name: u[1], decimals: u[2], gst_uqc: u[3] || u[0] }; }));

  // Security catalogue
  var perms = ins('mdm', 'permission', src('permission').map(function (p) {
    return { code: p.code, module: p.module, action: p.action, description: p.description };
  }));
  var roleSrc = src('role');
  var roles = ins('mdm', 'role', roleSrc.map(function (r) {
    return { code: r.code, name: r.name, department_code: r.department, authority_level: r.authority_level, is_system: true,
      kind: r.kind || 'system', module_code: r.module || '', reports_to_role_code: r.reports_to || '', description: r.note || '', status: r.default_status || 'active' };   // job roles start off
  }));
  if (empty('mdm', 'role_permission')) {
    var permId = {}; perms.forEach(function (p) { permId[p.code] = p.id; });
    var roleId = {}; roles.forEach(function (r) { roleId[r.code] = r.id; });
    var rp = [];
    src('role_permission').forEach(function (row) {
      Object.keys(roleId).forEach(function (rc) { if (row[rc] === 'Y') rp.push({ role_id: roleId[rc], permission_id: permId[row.permission] }); });
    });
    ins('mdm', 'role_permission', rp);
  }

  // Company, branch, year
  var company = ins('mdm', 'company', [{
    legal_name: '[DEMO COMPANY PVT LTD]', trade_name: '[DEMO COMPANY]', constitution: 'private_ltd', pan: '', pan_last4: '',
    address_line1: '[ADDRESS LINE 1]', city: '[CITY]', state_code: '32', pin_code: '682001', country_code: 'IN',
    fy_start_month: 4, base_currency: 'INR', inventory_method: 'perpetual', lock_frequency: 'monthly', valuation_scope: 'company',
    e_invoicing_applicable: false, credit_grace_days: 7, sign_in_secret: 'pin', default_session_timeout_minutes: 30
  }])[0];
  ctx.companyId = company.id;
  var branch = ins('mdm', 'branch', [{
    name: 'Head office', branch_type: 'head_office', gstin: '', address_line1: '[ADDRESS LINE 1]', city: '[CITY]', state_code: '32',
    pin_code: '682001', country_code: 'IN', opened_on: new Date()
  }])[0];
  ctx.branchId = branch.id;
  ins('mdm', 'company_profile', [{ profile_code: 'T1', is_primary: true, active_from: new Date() }]);
  var bc = []; BUSINESS_CATEGORIES_.forEach(function (g, gi) { g[1].forEach(function (n, i) { bc.push({ group_name: g[0], name: n, sort_order: (gi + 1) * 100 + i, is_active: true }); }); });
  ins('mdm', 'business_category', bc);
  var r = dtFyRange_(fy);
  var year = ins('mdm', 'fiscal_year', [{ name: fy, start_date: r.start, end_date: r.end, status: 'open' }])[0];

  // DigiTrans Super admin (protected). Temporary PIN 246810, must be changed at first sign-in.
  var salt = dtRandomToken_();
  var dtUser = ins('mdm', 'user', [{
    login: 'digitrans.admin', display_name: 'DigiTrans Super admin', user_kind: 'digitrans', auth_method: 'pin',
    pin_hash: dtHashSecret_('246810', salt), pin_salt: salt, must_change_secret: true, mfa_enabled: false,
    ui_language: 'en', default_branch_id: branch.id, failed_attempts: 0, is_protected: true, status: 'active'
  }])[0];
  ctx.userId = dtUser.id;
  var roleByCode = {}; dtReadTab_(book('mdm').getSheetByName('role')).rows.forEach(function (x) { roleByCode[x.code] = x.id; });
  ins('mdm', 'user_role', [{ user_id: dtUser.id, role_id: roleByCode['DT_SUPER'], company_id: '', branch_id: '', valid_from: new Date() }]);

  // Number series
  ins('mdm', 'number_series', [
    ['sales_order', 'SO/' + fy + '/'], ['delivery', 'DL/' + fy + '/'], ['sales_invoice', 'INV/' + fy + '/'],
    ['receipt', 'RCT/' + fy + '/'], ['journal', 'JV/' + fy + '/'], ['approval', 'APR/' + fy + '/']
  ].map(function (n) { return { document_type: n[0], fiscal_year_id: year.id, pattern: n[1].replace(fy, '{FY}') + '####', next_number: 1 }; }));

  // Approvals: the discount rule from the authority matrix
  var tt = ins('mdm', 'transaction_type', [
    { code: 'sales_discount', name: 'Sales discount', kind: 'limit', category: 'commercial', department_code: 'D3', source_table: 'sales.sales_order', limit_unit: 'percent', self_authorise: true, response_hours: 24, budget_check: 'off', approval_fields: '["lines.manual_discount_pct","total_value"]', module: 'C3' },
    { code: 'credit_hold_release', name: 'Release an order from credit hold', kind: 'decision', category: 'financial', department_code: 'D2', source_table: 'sales.sales_order', limit_unit: '', self_authorise: false, response_hours: 4, budget_check: 'off', approval_fields: '["total_value"]', module: 'X10' }
  ]);
  ins('mdm', 'authority_rule', [['L4', 2], ['L3', 5], ['L2', 10]].map(function (a) {
    return { transaction_type_id: tt[0].id, authority_level: a[0], limit_value: a[1], valid_from: r.start, approved_by: dtUser.id };
  }));
  ins('mdm', 'decision_right', [
    { transaction_type_id: tt[1].id, role_code: 'DH', participation: 'P', valid_from: r.start, approved_by: dtUser.id },
    { transaction_type_id: tt[1].id, role_code: 'FN', participation: 'A', valid_from: r.start, approved_by: dtUser.id }
  ]);
  ins('mdm', 'reason_code', [
    ['discount', 'competition', 'Matching a competitor price'], ['discount', 'volume', 'Large order'], ['discount', 'old_stock', 'Old or slow-moving stock'],
    ['cancellation', 'customer_request', 'Customer asked to cancel'], ['cancellation', 'entry_error', 'Entered by mistake'],
    ['lost_sale', 'price', 'Price'], ['lost_sale', 'availability', 'Not in stock'], ['credit_note', 'rate_difference', 'Rate difference']
  ].map(function (x) { return { kind: x[0], code: x[1], label: x[2], active: true }; }));
  ins('mdm', 'payment_term', [['Immediate', 0], ['15 days', 15], ['30 days', 30], ['45 days', 45]].map(function (p) {
    return { name: p[0], days: p[1], basis: 'invoice_date', msme_capped: p[1] > 0 };
  }));

  // Chart of accounts for the slice
  if (empty('mdm', 'ledger_group')) {
    var G = {};
    var ins_force = function (schema, tab, rows) { dtSetupInsert_(book(schema), tab, colsBy[schema + '.' + tab], rows, ctx); };
    function grp(name, parent, nature, order) {
      var row = { name: name, parent_id: parent ? G[parent].id : '', nature: nature, sort_order: order };
      ins_force('mdm', 'ledger_group', [row]); G[name] = row;
    }
    grp('Assets', null, 'asset', 1); grp('Liabilities', null, 'liability', 2); grp('Equity', null, 'equity', 3);
    grp('Income', null, 'income', 4); grp('Expenses', null, 'expense', 5);
    grp('Current assets', 'Assets', 'asset', 11); grp('Sundry debtors', 'Current assets', 'asset', 12);
    grp('Cash and bank', 'Current assets', 'asset', 13); grp('Stock in hand', 'Current assets', 'asset', 14);
    grp('Current liabilities', 'Liabilities', 'liability', 21); grp('Duties and taxes', 'Current liabilities', 'liability', 22);
    grp('Capital and opening balances', 'Equity', 'equity', 31);
    grp('Sales accounts', 'Income', 'income', 41); grp('Direct expenses', 'Expenses', 'expense', 51); grp('Indirect expenses', 'Expenses', 'expense', 52);
    log.push('Seeded mdm.ledger_group (15)');
    var L = [
      ['1100', 'Customers (control)', 'Sundry debtors', 'receivable_control', false], ['1200', 'Cash in hand', 'Cash and bank', 'cash', true],
      ['1210', 'Bank account', 'Cash and bank', 'bank', true], ['1300', 'Stock in hand', 'Stock in hand', 'stock', false],
      ['2100', 'CGST payable', 'Duties and taxes', 'tax', false], ['2110', 'SGST payable', 'Duties and taxes', 'tax', false],
      ['2120', 'IGST payable', 'Duties and taxes', 'tax', false], ['2130', 'Cess payable', 'Duties and taxes', 'tax', false],
      ['2200', 'Customer advances', 'Current liabilities', 'customer_advance', false],
      ['3100', 'Opening balances', 'Capital and opening balances', 'general', true],
      ['4100', 'Sales', 'Sales accounts', 'general', false], ['5100', 'Cost of goods sold', 'Direct expenses', 'general', false],
      ['5900', 'Round off', 'Indirect expenses', 'round_off', false], ['5910', 'Discount allowed', 'Indirect expenses', 'general', false]
    ].map(function (l) { return { code: l[0], name: l[1], ledger_group_id: G[l[2]].id, ledger_type: l[3], cost_centre_required: false, allow_manual_posting: l[4] }; });
    ins('mdm', 'ledger', L);
    var led = {}; L.forEach(function (l) { led[l.code] = l.id; });
    // GST 2.0 (22 Sep 2025): 0, 5, 18 and 40 %, plus 3 % (gold, silver, jewellery) and 0.25 % (rough diamonds)
    ins('mdm', 'tax_code', GST_RATES_.map(function (g) {
      return { name: 'GST ' + g + '%', kind: g === 0 ? 'gst_nil' : 'gst', gst_rate: g, cess_rate: 0, valid_from: r.start };
    }));
    ins('mdm', 'bank_account', [
      { ledger_id: led['1200'], account_kind: 'cash', bank_name: '', is_default_receipt: false },
      { ledger_id: led['1210'], account_kind: 'current', bank_name: '[BANK NAME]', is_default_receipt: true }
    ]);
    ins('cfg', 'settings', [
      ['ledger.receivable_control', led['1100'], 'C1'], ['ledger.sales', led['4100'], 'C1'], ['ledger.cogs', led['5100'], 'C1'],
      ['ledger.stock', led['1300'], 'C1'], ['ledger.cgst_output', led['2100'], 'C2'], ['ledger.sgst_output', led['2110'], 'C2'],
      ['ledger.igst_output', led['2120'], 'C2'], ['ledger.cess_output', led['2130'], 'C2'], ['ledger.round_off', led['5900'], 'C1'],
      ['ledger.opening', led['3100'], 'C1'],
      ['credit.check', 'enforce', 'X10'], ['stock.reservation', 'on_confirm', 'X1'], ['cash.receipt_limit', '199999', 'C5'],
      ['email.daily_cap', '80', 'CORE'], ['ui.languages', 'en,hi,ml', 'CORE'], ['sales.prices_include_tax', 'no', 'C3']
    ].map(function (s) { return { key: s[0], value: String(s[1]), module: s[2], locked_by_digitrans: false }; }));
  }
  ins('mdm', 'item_category', [{ name: 'General goods', parent_id: '' }, { name: 'Services', parent_id: '' }]);
  ins('mdm', 'location', [{ name: 'Main store', location_type: 'store', holds_stock: true, allow_negative: false }]);
  ins('mdm', 'price_list', [{ name: 'Standard', segment: '', tax_inclusive: false, valid_from: r.start }]);

  // Alerts used in the slice
  ins('wf', 'alert_rule', [
    ['pending_approval', 'Approval waiting', 'wf.approval_step.due_at', 0, 'assignee', 'CORE'],
    ['credit_hold', 'Order on credit hold', 'sales.sales_order.status', 0, 'FN', 'X10'],
    ['edit_log_health', 'Edit-log check failed', 'wf.audit_heartbeat.chain_valid', 0, 'OW', 'CORE']
  ].map(function (a) { return { code: a[0], name: a[1], watches: a[2], lead_days: a[3], assignee_role_code: a[4], module: a[5], active: true }; }));

  // Module switches from the primary profile's defaults
  if (empty('cfg', 'module_switch')) {
    var on = {}; pm.filter(function (x) { return x.profile_code === 'T1'; }).forEach(function (x) { on[x.module_code] = true; });
    ins('cfg', 'module_switch', modules.map(function (m) {
      return { module_code: m.code, is_on: dtBool_(m.mandatory) || !!on[m.code], changed_by: dtUser.id, changed_at: dtNow_(), reason: 'Default for profile T1' };
    }));
  }
  dtUpgrade_(book, colsBy, ctx, src, log, mctx || { dropped: {} });
  return log;
}

/**
 * Upgrade steps for an existing installation. Each one checks before it writes, so running setupAll again changes nothing.
 */
function dtUpgrade_(book, colsBy, ctx, src, log, mctx) {
  // 18 Dec 2026: the 67 steps read the same few tabs (settings, number series, ledgers, companies) over 400 times; a tab is read once and
  // its copy handed out again until this upgrade writes to it (add, upd) or step 61 rewrites tabs, so setupAll fits in six minutes.
  var nRead = 0, nUpd = 0, memo = {};
  function tab(schema, name) {
    nRead++; if (typeof dtSetupMark_ === 'function') dtSetupMark_('upgrade read ' + nRead + ' ' + schema + '.' + name + ' (updates ' + nUpd + ')');
    var k = schema + '.' + name, m = memo[k] || (memo[k] = dtReadTab_(book(schema).getSheetByName(name)));
    return { header: m.header, rows: m.rows.map(function (r) { return Object.assign({}, r); }), height: m.height, values: m.values };
  }
  // writes here go straight to the tab; dtSetupInsert_ and dtSetupUpdate_ drop the cached copy and renew the change mark (Drop 24.5)
  function add(schema, name, rows) { delete memo[schema + '.' + name]; if (rows.length) { dtSetupInsert_(book(schema), name, colsBy[schema + '.' + name], rows, ctx); log.push('Added ' + rows.length + ' to ' + schema + '.' + name); } }   // dtSetupInsert_ renews the mark (Drop 24.5)
  function upd(schema, name, row, changes) { delete memo[schema + '.' + name]; nUpd++; if (typeof dtSetupMark_ === 'function') dtSetupMark_('upgrade update ' + nUpd + ' ' + schema + '.' + name + ' (reads ' + nRead + ')'); dtSetupUpdate_(book(schema), name, colsBy[schema + '.' + name], row, changes, ctx); }   // dtSetupUpdate_ renews the mark (Drop 24.5)

  // 1. GST place of supply for exports
  if (!tab('mdm', 'gst_state').rows.some(function (x) { return String(x.code) === '96'; })) add('mdm', 'gst_state', [{ code: '96', name: 'Foreign country', is_union_territory: false }]);

  // 2. Permissions, roles and role rights follow the dictionary exactly (system roles only)
  var want = src('permission'), perms = tab('mdm', 'permission').rows, have = {};
  perms.forEach(function (p) { have[p.code] = p; });
  add('mdm', 'permission', want.filter(function (p) { return !have[p.code]; }).map(function (p) { return { code: p.code, module: p.module, action: p.action, description: p.description }; }));
  var wantCodes = {}; want.forEach(function (p) { wantCodes[p.code] = true; });
  perms.forEach(function (p) { if (!wantCodes[p.code] && !p.deleted_at) { upd('mdm', 'permission', p, { deleted_at: new Date() }); log.push('Withdrew permission ' + p.code); } });
  var roleRows = tab('mdm', 'role').rows, roleBy = {};
  roleRows.forEach(function (r) { roleBy[r.code] = r; });
  // job roles arrive switched off (default_status); afterwards their on/off is the client's choice and is never reset here
  src('role').forEach(function (r) {
    var x = roleBy[r.code], meta = { kind: r.kind || 'system', module_code: r.module || '', reports_to_role_code: r.reports_to || '', description: r.note || '' };
    if (!x) add('mdm', 'role', [Object.assign({ code: r.code, name: r.name, department_code: r.department, authority_level: r.authority_level, is_system: true, status: r.default_status || 'active' }, meta)]);
    else {
      var ch = {}; if (x.name !== r.name) ch.name = r.name;
      Object.keys(meta).forEach(function (k) { if (String(x[k] || '') !== String(meta[k])) ch[k] = meta[k]; });
      if (!x.status) ch.status = 'active';   // roles from before Drop 8.2.3 are on
      if (Object.keys(ch).length) { upd('mdm', 'role', x, ch); if (ch.name) log.push('Renamed role ' + r.code + ' to ' + r.name); }
    }
  });
  var permId = {}; tab('mdm', 'permission').rows.forEach(function (p) { if (!p.deleted_at) permId[p.code] = p.id; });
  var roleId = {}; tab('mdm', 'role').rows.forEach(function (r) { if (dtBool_(r.is_system)) roleId[r.code] = r.id; });
  var wantRp = {};
  src('role_permission').forEach(function (row) { Object.keys(roleId).forEach(function (rc) { if (row[rc] === 'Y' && permId[row.permission]) wantRp[roleId[rc] + '|' + permId[row.permission]] = true; }); });
  var sysRole = {}; Object.keys(roleId).forEach(function (k) { sysRole[roleId[k]] = true; });
  var haveRp = {}, removed = 0;
  tab('mdm', 'role_permission').rows.forEach(function (x) {
    if (x.deleted_at) return;
    var k = x.role_id + '|' + x.permission_id; haveRp[k] = true;
    if (sysRole[x.role_id] && !wantRp[k]) { upd('mdm', 'role_permission', x, { deleted_at: new Date() }); removed++; }
  });
  if (removed) log.push('Withdrew ' + removed + ' role rights');
  add('mdm', 'role_permission', Object.keys(wantRp).filter(function (k) { return !haveRp[k]; }).map(function (k) { var a = k.split('|'); return { role_id: a[0], permission_id: a[1] }; }));

  // 3. Vendors: a payables control ledger and its setting; export setting
  var ledgers = tab('mdm', 'ledger').rows;
  if (ledgers.length && !ledgers.some(function (l) { return l.ledger_type === 'payable_control'; })) {
    var grp = tab('mdm', 'ledger_group').rows.filter(function (g) { return dtLow_(g.name) === 'current liabilities'; })[0];
    var vl = { code: '2300', name: 'Vendors (control)', ledger_group_id: grp ? grp.id : '', ledger_type: 'payable_control', cost_centre_required: false, allow_manual_posting: false };
    add('mdm', 'ledger', [vl]);
    ledgers.push(vl);
  }
  var settings = tab('cfg', 'settings').rows, hasSet = {};
  settings.forEach(function (x) { hasSet[x.key] = true; });
  var pc = ledgers.filter(function (l) { return l.ledger_type === 'payable_control'; })[0];
  var newSet = [];
  if (pc && !hasSet['ledger.payable_control']) newSet.push({ key: 'ledger.payable_control', value: pc.id, module: 'C1', locked_by_digitrans: false });
  if (!hasSet['export.under_lut']) newSet.push({ key: 'export.under_lut', value: 'no', module: 'C2', locked_by_digitrans: false });
  add('cfg', 'settings', newSet);

  // 4. Phones and emails move to mdm.party_contact_point (international form)
  var points = tab('mdm', 'party_contact_point').rows, hasPoint = {};
  points.forEach(function (x) { hasPoint[x.party_id + '|' + (x.party_contact_id || '') + '|' + x.channel + '|' + x.value] = true; });
  var newPoints = [], partyFix = [];
  function point(partyId, contactId, raw, primary, label) {
    raw = String(raw || '').trim(); if (!raw) return;
    var isMail = raw.indexOf('@') > 0;
    var digits = raw.replace(/\D/g, ''); if (!isMail && digits.length > 10 && digits.indexOf('91') === 0) digits = digits.slice(-10);
    var p = isMail ? { channel: 'email', value: raw.toLowerCase(), country_code: '', e164: '' } : { channel: 'mobile', value: digits, country_code: 'IN', e164: '+91' + digits };
    var k = partyId + '|' + (contactId || '') + '|' + p.channel + '|' + p.value;
    if (hasPoint[k]) return; hasPoint[k] = true;
    newPoints.push(Object.assign(p, { party_id: partyId, party_contact_id: contactId || '', label: label, has_whatsapp: false, is_primary: !!primary }));
    return p;
  }
  tab('mdm', 'party').rows.forEach(function (pt) {
    var ph = point(pt.id, '', pt.primary_phone, true, 'office');
    point(pt.id, '', pt.primary_email, true, 'office');
    if (ph && pt.primary_phone !== ph.e164) partyFix.push([pt, { primary_phone: ph.e164 }]);
  });
  (mctx.dropped['mdm.party_contact'] || []).forEach(function (c) {
    var row = tab('mdm', 'party_contact').rows.filter(function (x) { return x.id === c.id; })[0]; if (!row) return;
    point(row.party_id, row.id, c.phone, false, 'personal'); point(row.party_id, row.id, c.email, false, 'personal');
  });
  add('mdm', 'party_contact_point', newPoints);
  partyFix.forEach(function (x) { upd('mdm', 'party', x[0], x[1]); });

  // 5. Customer types from the first list move to the fuller one
  var SEG = { retail: 'retailer', wholesale: 'wholesaler', institutional: 'institution' }, moved = 0;
  tab('mdm', 'customer').rows.forEach(function (x) { if (SEG[x.segment]) { upd('mdm', 'customer', x, { segment: SEG[x.segment] }); moved++; } });
  if (moved) log.push('Customer type updated for ' + moved + ' customers');

  // 6. Units: GST unit codes, and the time units services need (man-hours, man-days)
  var uoms = tab('mdm', 'uom').rows, hasU = {};
  uoms.forEach(function (u) { hasU[u.code] = true; var w = UOMS_.filter(function (x) { return x[0] === u.code; })[0]; if (!u.gst_uqc) upd('mdm', 'uom', u, { gst_uqc: (w && w[3]) || u.code }); });
  add('mdm', 'uom', UOMS_.filter(function (u) { return !hasU[u[0]]; }).map(function (u) { return { code: u[0], name: u[1], decimals: u[2], gst_uqc: u[3] || u[0] }; }));

  // 7. GST 2.0: the new rates, and 12 % and 28 % ended (from 22 Sep 2025). Items and HSN codes on an ended rate go back to Accounts.
  var company = tab('mdm', 'company').rows[0];
  if (company) {
    var tcs = tab('mdm', 'tax_code').rows.filter(function (t) { return t.company_id === company.id && (t.kind === 'gst' || t.kind === 'gst_nil'); });
    var haveRate = {}; tcs.forEach(function (t) { if (!t.valid_to) haveRate[Number(t.gst_rate)] = true; });
    var fyRow = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id; })[0];
    add('mdm', 'tax_code', GST_RATES_.filter(function (g) { return !haveRate[g]; }).map(function (g) {
      return { name: 'GST ' + g + '%', kind: g === 0 ? 'gst_nil' : 'gst', gst_rate: g, cess_rate: 0, valid_from: fyRow ? fyRow.start_date : new Date(2026, 3, 1) };
    }));
    var ended = {};
    tcs.forEach(function (t) {
      if ([12, 28].indexOf(Number(t.gst_rate)) < 0) return;
      ended[t.id] = true;
      if (!t.valid_to) {
        var gst2 = new Date(2025, 8, 21), from = t.valid_from ? new Date(t.valid_from) : gst2;
        upd('mdm', 'tax_code', t, { valid_to: from > gst2 ? new Date(from.getTime() - 86400000) : gst2 });
        log.push('Ended ' + t.name + ' (GST 2.0)');
      }
    });
    var back = 0;
    tab('mdm', 'item').rows.forEach(function (i) { if (ended[i.tax_code_id] && i.tax_status !== 'proposed') { upd('mdm', 'item', i, { tax_status: 'proposed' }); back++; } });
    if (back) log.push(back + ' items on an ended GST rate sent back to Accounts');
  }

  // 8. HSN rate book: each code takes the rate its items already carry; items follow their code unless they differ
  var items = tab('mdm', 'item').rows;
  tab('mdm', 'hsn_sac').rows.forEach(function (h) {
    var mine = items.filter(function (i) { return String(i.hsn_sac) === String(h.code); });
    var ch = {};
    if (!h.tax_code_id && mine.length) ch.tax_code_id = mine[0].tax_code_id;
    if (!h.rate_status) ch.rate_status = mine.length && mine.every(function (i) { return i.tax_status === 'verified' && i.tax_code_id === (ch.tax_code_id || h.tax_code_id); }) && !ended[ch.tax_code_id || h.tax_code_id] ? 'verified' : 'proposed';
    if (h.rate_status === 'verified' && ended[h.tax_code_id]) ch.rate_status = 'proposed';
    if (Object.keys(ch).length) upd('mdm', 'hsn_sac', h, ch);
    mine.forEach(function (i) { if (i.tax_follows_hsn === '' || i.tax_follows_hsn === null || i.tax_follows_hsn === undefined) upd('mdm', 'item', i, { tax_follows_hsn: i.tax_code_id === (ch.tax_code_id || h.tax_code_id) }); });
  });

  // 9. Document numbers: the old prefix + padding become a pattern with {FY}
  var nsDropped = {}; (mctx.dropped['mdm.number_series'] || []).forEach(function (x) { nsDropped[x.id] = x; });
  var fyNames = {}; tab('mdm', 'fiscal_year').rows.forEach(function (y) { fyNames[y.id] = y.name; });
  tab('mdm', 'number_series').rows.forEach(function (n) {
    if (n.pattern) return;
    var old = nsDropped[n.id] || {}, pre = String(old.prefix || ''), fyn = fyNames[n.fiscal_year_id];
    if (fyn) pre = pre.split(fyn).join('{FY}');
    upd('mdm', 'number_series', n, { pattern: pre + new Array(Number(old.padding || 4) + 1).join('#') });
  });

  // 10. Order lines: the agreed price and amount, for orders made before prices could include tax
  tab('sales', 'so_line').rows.forEach(function (l) {
    if (l.line_amount !== '' && l.line_amount !== null && l.line_amount !== undefined) return;
    upd('sales', 'so_line', l, { entered_price: Number(l.net_rate || 0), line_amount: Math.round(Number(l.net_rate || 0) * Number(l.qty || 0) * 100) / 100 });
  });
  tab('sales', 'sales_order').rows.forEach(function (o) { if (o.tax_inclusive === '' || o.tax_inclusive === null || o.tax_inclusive === undefined) upd('sales', 'sales_order', o, { tax_inclusive: false }); });

  // 11. Archive policies with their defaults, and the tax-inclusive default setting
  if (company) {
    var pol = {}; tab('cfg', 'archive_policy').rows.forEach(function (x) { pol[x.module_code] = true; });
    add('cfg', 'archive_policy', ARCHIVE_MODULES.filter(function (m) { return !pol[m.code]; }).map(function (m) { return { module_code: m.code, auto: m.auto, after_days: m.days }; }));
    var setNow = {}; tab('cfg', 'settings').rows.forEach(function (x) { setNow[x.key] = true; });
    if (!setNow['sales.prices_include_tax']) add('cfg', 'settings', [{ key: 'sales.prices_include_tax', value: 'no', module: 'C3', locked_by_digitrans: false }]);
  }

  // 12. Drop 5, request to pay: ledgers, settings, number series and the two approval-by-amount rules
  if (company) {
    var groups = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { groups[g.name] = g.id; });
    var ledNow = {}; tab('mdm', 'ledger').rows.forEach(function (l) { ledNow[l.code] = l; });
    var wantLed = [
      ['1400', 'Input CGST', 'Current assets', 'tax'], ['1410', 'Input SGST', 'Current assets', 'tax'], ['1420', 'Input IGST', 'Current assets', 'tax'], ['1430', 'Input cess', 'Current assets', 'tax'],
      ['2310', 'Goods received, bill pending', 'Current liabilities', 'general'], ['5200', 'Purchases and services', 'Direct expenses', 'general'],
      ['5300', 'Stores consumed', 'Direct expenses', 'general'], ['5920', 'Purchase price differences', 'Indirect expenses', 'general']
    ].filter(function (l) { return !ledNow[l[0]]; }).map(function (l) {
      return { code: l[0], name: l[1], ledger_group_id: groups[l[2]] || '', ledger_type: l[3], cost_centre_required: false, allow_manual_posting: false };
    });
    add('mdm', 'ledger', wantLed);
    wantLed.forEach(function (l) { ledNow[l.code] = l; });
    var set12 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set12[x.key] = true; });
    add('cfg', 'settings', [
      ['ledger.cgst_input', ledNow['1400'], 'C2'], ['ledger.sgst_input', ledNow['1410'], 'C2'], ['ledger.igst_input', ledNow['1420'], 'C2'], ['ledger.cess_input', ledNow['1430'], 'C2'],
      ['ledger.grn_clearing', ledNow['2310'], 'C4'], ['ledger.purchase_expense', ledNow['5200'], 'C4'], ['ledger.consumption', ledNow['5300'], 'X1'], ['ledger.price_variance', ledNow['5920'], 'C4'],
      ['purchase.quotes_above', '50000', 'C4'], ['purchase.min_quotes', '3', 'C4'], ['purchase.rate_tolerance_pct', '0.5', 'C4'], ['purchase.rate_tolerance_amount', '1', 'C4'],
      ['cash.payment_limit', '10000', 'C5']
    ].filter(function (x) { return !set12[x[0]] && x[1]; }).map(function (x) { return { key: x[0], value: String(typeof x[1] === 'object' ? x[1].id : x[1]), module: x[2], locked_by_digitrans: false }; }));
    var fyNow = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; })
      .sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fyNow) {
      var nsHave = {}; tab('mdm', 'number_series').rows.forEach(function (n) { nsHave[n.document_type] = true; });
      add('mdm', 'number_series', [['purchase_request', 'PR/{FY}/####'], ['purchase_order', 'PO/{FY}/####'], ['goods_receipt', 'GRN/{FY}/####'], ['supplier_bill', 'PB/{FY}/####'], ['payment', 'PAY/{FY}/####']]
        .filter(function (n) { return !nsHave[n[0]]; }).map(function (n) { return { document_type: n[0], fiscal_year_id: fyNow.id, pattern: n[1], next_number: 1 }; }));
    }
    var ttHave = {}; tab('mdm', 'transaction_type').rows.forEach(function (t) { ttHave[t.code] = t; });
    var newTt = [
      { code: 'purchase_request', name: 'Purchase request', kind: 'limit', category: 'financial', department_code: '', source_table: 'purchase.purchase_request', limit_unit: 'INR', self_authorise: true, response_hours: 24, budget_check: 'off', approval_fields: '["estimated_value"]', module: 'C4' },
      { code: 'purchase_order', name: 'Purchase order', kind: 'limit', category: 'financial', department_code: 'D4', source_table: 'purchase.purchase_order', limit_unit: 'INR', self_authorise: true, response_hours: 24, budget_check: 'off', approval_fields: '["total_value"]', module: 'C4' }
    ].filter(function (t) { return !ttHave[t.code]; });
    add('mdm', 'transaction_type', newTt);
    var dtU = tab('mdm', 'user').rows.filter(function (u) { return dtBool_(u.is_protected); })[0];
    var limits = { purchase_request: [['L3', 25000], ['L2', 100000]], purchase_order: [['L3', 50000], ['L2', 200000]] };
    newTt.forEach(function (t) {
      add('mdm', 'authority_rule', limits[t.code].map(function (x) { return { transaction_type_id: t.id, authority_level: x[0], limit_value: x[1], valid_from: fyNow ? fyNow.start_date : new Date(), approved_by: dtU ? dtU.id : '' }; }));
    });
  }

  // 13. Drop 5.1: purchase tracks, indenting, vendor approval and alerts as settings; RFQ and rate-contract numbers
  if (company) {
    var set13 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set13[x.key] = true; });
    add('cfg', 'settings', [
      ['purchase.allowed_tracks', 'direct,standard,rfq'], ['purchase.default_track', 'direct'], ['purchase.spot_min_quotes', '3'], ['purchase.rfq_min_vendors', '3'],
      ['purchase.spot_repeat_limit', '3'], ['purchase.emergency_record_hours', '24'], ['purchase.vendor_approval', 'simple'], ['purchase.enforce_vendor_items', 'no'],
      ['purchase.contract_alert_days', '30'], ['purchase.document_alert_days', '30'], ['purchase.duplicate_window_days', '7'], ['purchase.ack_hours', '24']
    ].filter(function (x) { return !set13[x[0]]; }).map(function (x) { return { key: x[0], value: x[1], module: 'C4', locked_by_digitrans: false }; }));
    var fy13 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy13) {
      var ns13 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns13[n.document_type] = true; });
      add('mdm', 'number_series', [['rfq', 'RFQ/{FY}/####'], ['vendor_contract', 'RC/{FY}/####']].filter(function (n) { return !ns13[n[0]]; })
        .map(function (n) { return { document_type: n[0], fiscal_year_id: fy13.id, pattern: n[1], next_number: 1 }; }));
    }
  }

  // 14. Drop 5.2: receiving, lab sampling, day-end stock, scoring and payment settings; gate, return-note and claim numbers
  if (company) {
    var set14 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set14[x.key] = true; });
    add('cfg', 'settings', DROP52_SETTINGS_.filter(function (x) { return !set14[x[0]]; }).map(function (x) { return { key: x[0], value: x[1], module: x[2], locked_by_digitrans: false }; }));
    var fy14 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy14) {
      var ns14 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns14[n.document_type] = true; });
      add('mdm', 'number_series', [['gate_entry', 'GE/{FY}/####'], ['return_note', 'RN/{FY}/####'], ['quality_claim', 'QCL/{FY}/####']].filter(function (n) { return !ns14[n[0]]; })
        .map(function (n) { return { document_type: n[0], fiscal_year_id: fy14.id, pattern: n[1], next_number: 1 }; }));
    }
  }

  // 15. Drop 5.3: TDS payable and purchase-returns ledgers, TDS codes, settings, debit-note, freight and job-work numbers
  if (company) {
    var g15 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { g15[g.name] = g.id; });
    var led15 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { led15[l.code] = l; });
    var newLed15 = [['2150', 'TDS payable', g15['Duties and taxes'] ? 'Duties and taxes' : 'Current liabilities', 'tax'], ['5210', 'Purchase returns and claims', 'Direct expenses', 'general']]
      .filter(function (l) { return !led15[l[0]]; }).map(function (l) { return { code: l[0], name: l[1], ledger_group_id: g15[l[2]] || '', ledger_type: l[3], cost_centre_required: false, allow_manual_posting: false }; });
    add('mdm', 'ledger', newLed15);
    newLed15.forEach(function (l) { led15[l.code] = l; });
    var set15 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set15[x.key] = true; });
    add('cfg', 'settings', [['ledger.tds_payable', led15['2150'] && led15['2150'].id, 'C2'], ['ledger.purchase_returns', led15['5210'] && led15['5210'].id, 'C4'],
      ['tds.enabled', 'no', 'C2'], ['landed.lookback_days', '120', 'C4'], ['jobwork.return_months', '12', 'JOB'], ['jobwork.return_alert_days', '30', 'JOB']]
      .filter(function (x) { return !set15[x[0]] && x[1]; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
    var tc15 = {}; tab('mdm', 'tax_code').rows.forEach(function (t) { if (t.kind === 'tds') tc15[t.name] = true; });
    TDS_CODES_.forEach(function (t) { if (tc15[t[8]]) tc15[t[1]] = true; });   // Drop 5.3.1: a code still under its 1961 name is relabelled by step 38, not added again
    var fy15 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    add('mdm', 'tax_code', TDS_CODES_.filter(function (t) { return !tc15[t[1]] && t[7] !== '194A'; }).map(function (t) {
      return { name: t[1], kind: 'tds', section: t[0], old_section: t[7], rate: t[3], payee_kind: t[2], threshold_single: t[4] === null ? '' : t[4], threshold_annual: t[5] === null ? '' : t[5], threshold_mode: t[6], valid_from: new Date(2025, 3, 1) };
    }));
    if (fy15) {
      var ns15 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns15[n.document_type] = true; });
      add('mdm', 'number_series', [['debit_note', 'DN/{FY}/####'], ['landed_cost', 'LC/{FY}/####'], ['job_work_challan', 'JW/{FY}/####']].filter(function (n) { return !ns15[n[0]]; })
        .map(function (n) { return { document_type: n[0], fiscal_year_id: fy15.id, pattern: n[1], next_number: 1 }; }));
    }
  }

  // 16. Drop 6: sales returns, GST on advances, bank charges and charges recovered; settings; credit-note numbers
  if (company) {
    var g16 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { g16[g.name] = g; });
    if (!g16['Indirect income'] && g16['Income']) { var ng = { name: 'Indirect income', parent_id: g16['Income'].id, nature: 'income', sort_order: 42 }; add('mdm', 'ledger_group', [ng]); g16['Indirect income'] = ng; }
    var led16 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { led16[l.code] = l; });
    var newLed16 = [['4110', 'Sales returns and allowances', 'Sales accounts', 'general'], ['1440', 'GST paid on advances', 'Current assets', 'tax'], ['5930', 'Bank charges', 'Indirect expenses', 'general'], ['4900', 'Charges recovered from customers', 'Indirect income', 'general']]
      .filter(function (l) { return !led16[l[0]]; }).map(function (l) { return { code: l[0], name: l[1], ledger_group_id: (g16[l[2]] || {}).id || '', ledger_type: l[3], cost_centre_required: false, allow_manual_posting: false }; });
    add('mdm', 'ledger', newLed16);
    newLed16.forEach(function (l) { led16[l.code] = l; });
    var set16 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set16[x.key] = true; });
    add('cfg', 'settings', [['ledger.sales_returns', led16['4110'] && led16['4110'].id, 'C3'], ['ledger.gst_on_advance', led16['1440'] && led16['1440'].id, 'C2'], ['ledger.bank_charges', led16['5930'] && led16['5930'].id, 'C5'],
      ['ledger.charges_recovered', led16['4900'] && led16['4900'].id, 'C5'], ['receipts.auto_adjust', 'yes', 'C5'], ['cheque.hold_after', '2', 'X10'], ['cheque.notice_days', '30', 'C5']]
      .filter(function (x) { return !set16[x[0]] && x[1]; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
    var fy16 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy16) {
      var ns16 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns16[n.document_type] = true; });
      add('mdm', 'number_series', [['credit_note', 'CN/{FY}/####']].filter(function (n) { return !ns16[n[0]]; }).map(function (n) { return { document_type: n[0], fiscal_year_id: fy16.id, pattern: n[1], next_number: 1 }; }));
    }
  }

  // 17. Drop 6.1: backup and reminder settings
  if (company) {
    var set17 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set17[x.key] = true; });
    add('cfg', 'settings', [['backup.enabled', 'yes', 'CORE'], ['backup.keep_days', '14', 'CORE'], ['reminders.enabled', 'yes', 'CORE'], ['reminders.payables_days', '3', 'C5'], ['reminders.weekday', '1', 'C5']]
      .filter(function (x) { return !set17[x[0]]; }).map(function (x) { return { key: x[0], value: x[1], module: x[2], locked_by_digitrans: false }; }));
  }

  // 18. Drop 7: fixed assets group; ledgers for reverse-charge GST, stock written off, consumables, repairs, freight inward and capital goods;
  //     settings for returned goods, refunds, approval reminders, the grouped home screen and freight; purchase classes; refund and freight numbers
  if (company) {
    var g18 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { g18[g.name] = g; });
    if (!g18['Fixed assets'] && g18['Assets']) { var fa = { name: 'Fixed assets', parent_id: g18['Assets'].id, nature: 'asset', sort_order: 15 }; add('mdm', 'ledger_group', [fa]); g18['Fixed assets'] = fa; }
    var led18 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { led18[l.code] = l; });
    var newLed18 = [['1500', 'Capital goods bought (to be capitalised)', 'Fixed assets', 'general'], ['2160', 'GST payable under reverse charge', 'Duties and taxes', 'tax'],
      ['5220', 'Stock written off', 'Indirect expenses', 'general'], ['5310', 'Consumables and stationery', 'Indirect expenses', 'general'],
      ['5320', 'Repairs and maintenance', 'Indirect expenses', 'general'], ['5330', 'Freight inward', 'Direct expenses', 'general']]
      .filter(function (l) { return !led18[l[0]]; }).map(function (l) { return { code: l[0], name: l[1], ledger_group_id: (g18[l[2]] || {}).id || '', ledger_type: l[3], cost_centre_required: false, allow_manual_posting: false }; });
    add('mdm', 'ledger', newLed18);
    newLed18.forEach(function (l) { led18[l.code] = l; });
    var set18 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set18[x.key] = true; });
    add('cfg', 'settings', [['ledger.gst_rcm_payable', led18['2160'] && led18['2160'].id, 'C2'], ['ledger.stock_writeoff', led18['5220'] && led18['5220'].id, 'X1'], ['ledger.freight_inward', led18['5330'] && led18['5330'].id, 'C4'],
      ['returns.disposition', 'restock', 'X1'], ['returns.quarantine_days', '7', 'X1'], ['returns.scrap_approval_above', '5000', 'X1'], ['receipts.refund_voucher', 'no', 'C5'],
      ['approvals.remind_hours', '24', 'CORE'], ['approvals.escalate_hours', '48', 'CORE'], ['home.grouping', 'flat', 'CORE'], ['freight.cash_limit', '35000', 'C4']]
      .filter(function (x) { return !set18[x[0]] && x[1]; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
    // five purchase classes: existing top-level categories get one; the missing classes get a category each
    var cats18 = tab('mdm', 'item_category').rows.filter(function (c) { return c.company_id === company.id && !c.deleted_at; }), has18 = {};
    cats18.forEach(function (c) {
      if (c.parent_id) return;
      var cls = c.purchase_class || (dtLow_(c.name) === 'services' ? 'services' : 'production');
      if (!c.purchase_class) { upd('mdm', 'item_category', c, { purchase_class: cls, status: c.status || 'active' }); log.push('Item category ' + c.name + ': purchase class ' + cls); }
      has18[cls] = true;
    });
    add('mdm', 'item_category', [['Consumables and stationery', 'consumables', '5310'], ['Spares, tools and maintenance', 'maintenance', '5320'], ['Capital goods', 'capital', '1500'], ['Services', 'services', ''], ['General goods', 'production', '']]
      .filter(function (c) { return !has18[c[1]] && !cats18.some(function (x) { return dtLow_(x.name) === dtLow_(c[0]); }); })
      .map(function (c) { return { name: c[0], parent_id: '', purchase_class: c[1], default_ledger_id: c[2] && led18[c[2]] ? led18[c[2]].id : '', itc_blocked: false, status: 'active' }; }));
    var fy18 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy18) {
      var ns18 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns18[n.document_type] = true; });
      add('mdm', 'number_series', [['refund_voucher', 'RV/{FY}/####'], ['freight_payment', 'FP/{FY}/####']].filter(function (n) { return !ns18[n[0]]; })
        .map(function (n) { return { document_type: n[0], fiscal_year_id: fy18.id, pattern: n[1], next_number: 1 }; }));
    }
  }

  // 19. Drop 7.1: party documents are required for new parties
  if (company) {
    var set19 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set19[x.key] = true; });
    if (!set19['parties.require_documents']) add('cfg', 'settings', [{ key: 'parties.require_documents', value: 'yes', module: 'CORE', locked_by_digitrans: false }]);
  }
  // 20. Drop 7.2: document waivers are decided by top management; nothing is bought without someone asking (no automatic requests)
  if (company) {
    var tt20 = {}; tab('mdm', 'transaction_type').rows.forEach(function (t) { tt20[t.code] = true; });
    if (!tt20['document_waiver']) add('mdm', 'transaction_type', [{ code: 'document_waiver', name: 'Waive a party document', kind: 'decision', category: 'governance', department_code: 'D1', source_table: 'mdm.party_document',
      limit_unit: '', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'CORE' }]);
    var ai = tab('cfg', 'settings').rows.filter(function (x) { return x.key === 'stock.auto_indent' && x.value !== 'off'; })[0];
    if (ai) { upd('cfg', 'settings', ai, { value: 'off', next_value: '', next_effective_from: '' }); log.push('Automatic purchase requests switched off: purchases start from a request'); }
  }
  // 21. Drop 8: two ways to sign in. Each person's one secret moves to its own pair (PIN or password); the old copy stays
  //     until they set a new one, so nobody is locked out by the upgrade. HR settings and the HR roles' starting values.
  var moved = 0;
  tab('mdm', 'user').rows.forEach(function (u) {
    if (!u.secret_hash) return;
    var k = u.auth_method === 'password' ? 'password' : 'pin';
    if (u[k + '_hash']) return;
    var ch = {}; ch[k + '_hash'] = u.secret_hash; ch[k + '_salt'] = u.secret_salt; upd('mdm', 'user', u, ch); moved++;
  });
  if (moved) log.push('Sign-in secrets moved to PIN / password: ' + moved);
  if (company) {
    var set21 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set21[x.key] = true; });
    var add21 = [['hr.employee_code_pattern', 'E####', 'CORE'], ['hr.profile_on_first_sign_in', 'yes', 'C7'], ['hr.bank_check_by_second_person', 'yes', 'C8']]
      .filter(function (x) { return !set21[x[0]]; }).map(function (x) { return { key: x[0], value: x[1], module: x[2], locked_by_digitrans: false }; });
    if (add21.length) add('cfg', 'settings', add21);
  }
  // 22. Drop 8.1: attendance. Two work rules (office and factory), their shifts, the correction reasons and the settings.
  //     Existing employees keep a blank rule and shift, which means the company's first rule (General) and its shift.
  if (company) {
    var wr22 = tab('mdm', 'work_rule').rows.filter(function (r) { return r.company_id === company.id && !r.deleted_at; });
    if (!wr22.length) {
      var gen = dtUuid_(), fac = dtUuid_(), sGen = dtUuid_(), sA = dtUuid_();
      add('mdm', 'shift', [
        { id: sGen, code: 'GEN', name: 'General', work_rule_id: gen, start_time: '09:30', end_time: '18:00', crosses_midnight: false, site_kind: 'office', status: 'active' },
        { id: sA, code: 'A', name: 'Shift A (morning)', work_rule_id: fac, start_time: '06:00', end_time: '14:00', crosses_midnight: false, site_kind: 'factory', status: 'active' },
        { code: 'B', name: 'Shift B (afternoon)', work_rule_id: fac, start_time: '14:00', end_time: '22:00', crosses_midnight: false, site_kind: 'factory', status: 'active' },
        { code: 'C', name: 'Shift C (night)', work_rule_id: fac, start_time: '22:00', end_time: '06:00', crosses_midnight: true, site_kind: 'factory', status: 'active' }]);
      add('mdm', 'work_rule', [
        { id: gen, code: 'GEN', name: 'Office and general staff', establishment_law: 'shop_establishment', daily_hours: 8, weekly_hours: 48, ot_after_daily_hours: 8, grace_minutes: 10, checkin_early_minutes: 120,
          half_day_below_hours: 4, free_late_marks: 3, regularisation_cap: 2, short_permission_cap: 1, short_permission_minutes: 60, short_permission_breach: 'half_day', wfh_monthly_cap: 4,
          weekly_off: 'sun', photo_required: true, default_shift_id: sGen, status: 'active' },
        { id: fac, code: 'FAC', name: 'Factory workers', establishment_law: 'factory', daily_hours: 9, weekly_hours: 48, ot_after_daily_hours: 9, grace_minutes: 10, checkin_early_minutes: 120,
          half_day_below_hours: 4.5, free_late_marks: 3, regularisation_cap: 2, short_permission_cap: 1, short_permission_minutes: 60, short_permission_breach: 'half_day', wfh_monthly_cap: 0,
          weekly_off: 'sun', photo_required: true, default_shift_id: sA, status: 'active' }]);
    }
    var rc22 = {}; tab('mdm', 'reason_code').rows.forEach(function (r) { if (r.kind === 'regularisation') rc22[r.code] = true; });
    add('mdm', 'reason_code', [['missed_punch', 'Forgot to check in or out'], ['device_problem', 'Phone, camera or location did not work'], ['on_duty_outside', 'Working away from the site'],
      ['wrong_time', 'The time recorded is wrong'], ['other', 'Something else']].filter(function (r) { return !rc22[r[0]]; })
      .map(function (r) { return { kind: 'regularisation', code: r[0], label: r[1], active: true }; }));
    var set22 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set22[x.key] = true; });
    add('cfg', 'settings', [['att.route_regularisation', 'line_hr'], ['att.route_short_permission', 'line'], ['att.route_wfh', 'line_hr_top'], ['att.mark_absent', 'yes'],
      ['att.missed_out_hours', '4'], ['att.photo_keep_days', '90']].filter(function (x) { return !set22[x[0]]; })
      .map(function (x) { return { key: x[0], value: x[1], module: 'C7', locked_by_digitrans: false }; }));
  }
  // 23. Drop 8.2: leave. Seven leave types and the leave settings. Balances start empty: HR enters opening balances,
  //     and the yearly credits are given by the nightly job from the next month or year.
  if (company) {
    var lt23 = {}; tab('mdm', 'leave_type').rows.forEach(function (r) { if (r.company_id === company.id && !r.deleted_at) lt23[r.code] = true; });
    var base23 = { paid: true, days_per_year: '', credit: '', prorate_joiners: '', work_days_per_day: '', min_days_worked: '', eligible_after_days: '', max_carry_forward: '', year_end_excess: '',
      encashable: false, credit_valid_days: '', max_days_per_request: '', half_day_allowed: false, sandwich: false, notice_rule: 'not_allowed', forfeit_on_notice: false, document_after_days: '', eligible_gender: '', status: 'active' };
    add('mdm', 'leave_type', DROP82_LEAVE_TYPES_.filter(function (t) { return !lt23[t.code]; }).map(function (t) { var r = {}; for (var k in base23) r[k] = base23[k]; for (var j in t) r[j] = t[j]; return r; }));
    var set23 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set23[x.key] = true; });
    add('cfg', 'settings', DROP82_SETTINGS_.filter(function (x) { return !set23[x[0]]; })
      .map(function (x) { return { key: x[0], value: x[1], module: 'C7', locked_by_digitrans: false }; }));
  }
  // 24. Drop 8.2.2: a module hidden for a person the old way (every feature it had at the time denied one by one) becomes one
  //     mdm.user_module row, so features added to the module later stay hidden. A module counts as hidden that way when every
  //     feature the person's roles gave (or an override allowed) at the time of the last denial was denied.
  var um24 = tab('mdm', 'user_module').rows, um24by = {};
  um24.forEach(function (r) { um24by[r.user_id + '|' + r.module_code] = true; });
  var perms24 = tab('mdm', 'permission').rows.filter(function (x) { return !x.deleted_at; }), pById24 = {};
  perms24.forEach(function (x) { pById24[x.id] = x; });
  var rp24 = {}; tab('mdm', 'role_permission').rows.forEach(function (r) { if (!r.deleted_at) (rp24[r.role_id] = rp24[r.role_id] || {})[r.permission_id] = true; });
  var ur24 = {}, now24 = new Date(); tab('mdm', 'user_role').rows.forEach(function (r) { if (dtRoleCurrent_(r, now24)) (ur24[r.user_id] = ur24[r.user_id] || []).push(r.role_id); });
  var ov24 = {}; tab('mdm', 'user_permission').rows.forEach(function (r) { if (!r.deleted_at) (ov24[r.user_id] = ov24[r.user_id] || []).push(r); });
  var at24 = function (x) { var d = x.updated_at || x.created_at; return d ? new Date(d).getTime() : 0; };
  var adds24 = [];
  Object.keys(ov24).forEach(function (uid) {
    var rows = ov24[uid], byMod = {}, roleGives = {};
    (ur24[uid] || []).forEach(function (rid) { for (var k in (rp24[rid] || {})) roleGives[k] = true; });
    rows.filter(function (r) { return r.effect === 'deny' && pById24[r.permission_id]; }).forEach(function (r) { var m = pById24[r.permission_id].module; (byMod[m] = byMod[m] || []).push(r); });
    Object.keys(byMod).forEach(function (m) {
      if (um24by[uid + '|' + m]) return;
      var denies = byMod[m], when = Math.max.apply(null, denies.map(at24)), denied = {};
      denies.forEach(function (r) { denied[r.permission_id] = true; });
      var allowed = {}; rows.forEach(function (r) { if (r.effect === 'allow') allowed[r.permission_id] = true; });
      var then = perms24.filter(function (x) { return x.module === m && (roleGives[x.id] || allowed[x.id]) && (!x.created_at || new Date(x.created_at).getTime() <= when + 60000); });
      if (!then.length || !then.every(function (x) { return denied[x.id]; })) return;
      var last = denies.sort(function (a, b) { return at24(b) - at24(a); })[0];
      adds24.push({ user_id: uid, module_code: m, effect: 'hide', reason: last.reason || 'Hidden on the Access screen', granted_by: last.granted_by, valid_to: last.valid_to || '' });
      um24by[uid + '|' + m] = true;
    });
  });
  add('mdm', 'user_module', adds24);
  // 25. Drop 8.2.3: one designation on the org chart for each job role, off like its role (code JR-<role>). Switching the job role
  //     on or off on the Job roles screen switches its designation with it. Reports-to follows the role's usual line.
  if (company) {
    var des25 = tab('mdm', 'designation').rows.filter(function (d) { return !d.deleted_at && d.company_id === company.id; }), byCode25 = {}, byRole25 = {};
    des25.forEach(function (d) { if (d.code) byCode25[d.code] = d; if (d.default_role_id && !byRole25[d.default_role_id]) byRole25[d.default_role_id] = d; });
    var roles25 = tab('mdm', 'role').rows.filter(function (r) { return !r.deleted_at; }), rBy25 = {}; roles25.forEach(function (r) { rBy25[r.code] = r; });
    var grade25 = { L1: 1, L2: 2, L3: 3, L4: 4 }, jobs25 = roles25.filter(function (r) { return r.kind === 'job'; });
    var new25 = [];
    jobs25.forEach(function (r) {
      var code = ('JR-' + r.code).slice(0, 20);
      if (byCode25[code] || byRole25[r.id]) return;
      if (des25.some(function (d) { return String(d.title).toLowerCase() === String(r.name).toLowerCase() && d.department_code === r.department_code; })) return;   // the company's own designation of that name stays
      var row = { id: dtUuid_(), company_id: company.id, code: code, title: r.name, department_code: r.department_code || 'D1', authority_level: r.authority_level || 'L3', grade_level: grade25[r.authority_level] || 3,
        reports_to_designation_id: '', is_department_head: false, default_role_id: r.id, status: r.status === 'active' ? 'active' : 'inactive' };
      new25.push(row); byCode25[code] = row; byRole25[r.id] = row;
    });
    // the usual line: the reporting role's designation — a job role's own; else a designation given that role; else one with that
    // role's name (e.g. "General Manager"); else the top of the chart. Also fills job designations left without a line before.
    var top25 = des25.filter(function (d) { return d.status === 'active' && !d.reports_to_designation_id; }).sort(function (a, b) { return (Number(a.grade_level) || 9) - (Number(b.grade_level) || 9); })[0];
    var lineFor25 = function (roleId, selfId) {
      var r = roles25.filter(function (x) { return x.id === roleId; })[0], up = r && rBy25[r.reports_to_role_code], d = null;
      if (up) d = byCode25[('JR-' + up.code).slice(0, 20)] || byRole25[up.id] ||
        des25.concat(new25).filter(function (x) { return String(x.title).toLowerCase() === String(up.name).toLowerCase() || (up.code === 'OWNER' && /managing director|chief executive|owner/i.test(x.title)); })[0];
      if (!d && top25) d = top25;
      return d && d.id !== selfId ? d.id : '';
    };
    new25.forEach(function (row) { row.reports_to_designation_id = lineFor25(row.default_role_id, row.id); });
    add('mdm', 'designation', new25);
    des25.filter(function (d) { return /^JR-/.test(String(d.code || '')) && !d.reports_to_designation_id; }).forEach(function (d) {
      var id = lineFor25(d.default_role_id, d.id); if (id) upd('mdm', 'designation', d, { reports_to_designation_id: id });
    });
  }
  // 26. Drop 8.3: payroll. Payroll ledgers, the salary components, the statutory rates in force (each dated, so a change by
  //     notification is a new row), the payroll settings, and the overtime and pay-day fields of the two work rules.
  if (company) {
    var g26 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { g26[g.name] = g; });
    var led26 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { led26[l.code] = l; });
    var grp26 = function (n, alt) { return (g26[n] || g26[alt] || {}).id || ''; };
    var newLed26 = DROP83_LEDGERS_.filter(function (l) { return !led26[l[0]]; })
      .map(function (l) { return { code: l[0], name: l[1], ledger_group_id: grp26(l[2], l[4]), ledger_type: l[3], cost_centre_required: false, allow_manual_posting: false }; });
    add('mdm', 'ledger', newLed26);
    newLed26.forEach(function (l) { led26[l.code] = l; });
    var set26 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set26[x.key] = true; });
    add('cfg', 'settings', DROP83_LEDGERS_.map(function (l) { return [l[5], led26[l[0]] && led26[l[0]].id, 'C8']; }).concat(DROP83_SETTINGS_.map(function (x) { return [x[0], x[1], 'C8']; }))
      .filter(function (x) { return !set26[x[0]] && x[1] !== undefined && x[1] !== ''; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
    var sc26 = {}; tab('mdm', 'salary_component').rows.forEach(function (r) { if (r.company_id === company.id && !r.deleted_at) sc26[r.code] = true; });
    add('mdm', 'salary_component', DROP83_COMPONENTS_.filter(function (c) { return !sc26[c[0]]; })
      .map(function (c, i) { return { code: c[0], name: c[1], in_wages: c[2], in_ot_rate: c[3], prorate: true, taxable: true, sort_order: c[4], status: 'active' }; }));
    var sr26 = tab('mdm', 'statutory_rate').rows.filter(function (r) { return r.company_id === company.id && !r.deleted_at; });
    var date26 = function (ymd) { var x = String(ymd).split('-'); return new Date(Number(x[0]), Number(x[1]) - 1, Number(x[2])); };
    var ymd26 = function (v) { if (!v) return ''; var d = v instanceof Date ? v : new Date(v); if (isNaN(d.getTime())) return String(v).slice(0, 10); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
    var key26 = function (r) { return [r.scheme, r.state_code || '', Number(r.slab_from || 0), ymd26(r.valid_from)].join('|'); }, hasR26 = {};
    sr26.forEach(function (r) { hasR26[key26(r)] = true; });
    add('mdm', 'statutory_rate', DROP83_RATES_.map(function (r) {
      return { scheme: r[0], state_code: r[1] || '', slab_from: r[2] === '' ? '' : r[2], slab_to: r[3] === '' ? '' : r[3], rate: r[4] === '' ? '' : r[4], fixed_amount: r[5] === '' ? '' : r[5],
        wage_ceiling: r[6] === '' ? '' : r[6], period: r[7] || 'monthly', valid_from: date26(r[8]), valid_to: r[9] ? date26(r[9]) : '', note: r[10] || '', status: 'active' };
    }).filter(function (r) { return !hasR26[key26(r)]; }));
    tab('mdm', 'work_rule').rows.filter(function (r) { return r.company_id === company.id && !r.deleted_at; }).forEach(function (r) {
      var ch = {}, fac = r.establishment_law === 'factory';
      if (r.ot_rate_multiplier === '' || r.ot_rate_multiplier === undefined) ch.ot_rate_multiplier = 2;
      if (r.ot_quarterly_cap_hours === '' || r.ot_quarterly_cap_hours === undefined) ch.ot_quarterly_cap_hours = fac ? 75 : 50;
      if (r.ot_countersign_above_hours === '' || r.ot_countersign_above_hours === undefined) ch.ot_countersign_above_hours = 4;
      if (!r.pay_days_basis) ch.pay_days_basis = 'calendar';
      if (Object.keys(ch).length) upd('mdm', 'work_rule', r, ch);
    });
  }
  // 27. Drop 8.4: recruitment. Number series for requisitions and candidates, rejection reasons, the onboarding list from the
  //     HRMS, the message templates (the HRMS's eight WhatsApp messages and the offer letter) and the recruitment settings.
  if (company) {
    var fy27 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy27) {
      var ns27 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns27[n.document_type] = true; });
      add('mdm', 'number_series', [['requisition', 'REQ/{FY}/###'], ['candidate', 'CAN/{FY}/####']].filter(function (n) { return !ns27[n[0]]; })
        .map(function (n) { return { document_type: n[0], fiscal_year_id: fy27.id, pattern: n[1], next_number: 1 }; }));
    }
    var rc27 = {}; tab('mdm', 'reason_code').rows.forEach(function (r) { if (r.kind === 'candidate_rejection') rc27[r.code] = true; });
    add('mdm', 'reason_code', DROP84_REJECTIONS_.filter(function (r) { return !rc27[r[0]]; }).map(function (r) { return { kind: 'candidate_rejection', code: r[0], label: r[1], active: true }; }));
    if (!tab('mdm', 'onboarding_item').rows.some(function (r) { return r.company_id === company.id; }))
      add('mdm', 'onboarding_item', DROP84_ONBOARDING_.map(function (r, i) { return { category: r[0], task: r[1], required: r[2], owner_role: r[3], sort_order: i + 1, status: 'active' }; }));
    var mt27 = {}; tab('mdm', 'message_template').rows.forEach(function (r) { if (r.company_id === company.id) mt27[r.code] = true; });
    add('mdm', 'message_template', DROP84_TEMPLATES_.filter(function (r) { return !mt27[r[0]]; }).map(function (r) { return { code: r[0], name: r[1], audience: r[2], body: r[3], status: 'active' }; }));
    var set27 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set27[x.key] = true; });
    add('cfg', 'settings', DROP84_SETTINGS_.filter(function (x) { return !set27[x[0]] && x[1] !== ''; }).map(function (x) { return { key: x[0], value: x[1], module: 'C7', locked_by_digitrans: false }; }));
  }
  // 28. Drop 8.5: exit and statutory. Ledgers for gratuity, bonus, separation pay and notice recovered; the settings of the settlement,
  //     gratuity and bonus; reasons for leaving; relieving and experience letter templates.
  if (company) {
    var g28 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { g28[g.name] = g; });
    var led28 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { led28[l.code] = l; });
    var newLed28 = DROP85_LEDGERS_.filter(function (l) { return !led28[l[0]]; })
      .map(function (l) { return { code: l[0], name: l[1], ledger_group_id: (g28[l[2]] || g28[l[4]] || {}).id || '', ledger_type: l[3], cost_centre_required: false, allow_manual_posting: false }; });
    add('mdm', 'ledger', newLed28);
    newLed28.forEach(function (l) { led28[l.code] = l; });
    var set28 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set28[x.key] = true; });
    add('cfg', 'settings', DROP85_LEDGERS_.map(function (l) { return [l[5], led28[l[0]] && led28[l[0]].id, 'C8']; }).concat(DROP85_SETTINGS_)
      .filter(function (x) { return !set28[x[0]] && x[1] !== undefined && x[1] !== ''; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
    var rc28 = {}; tab('mdm', 'reason_code').rows.forEach(function (r) { if (r.kind === 'separation') rc28[r.code] = true; });
    add('mdm', 'reason_code', DROP85_REASONS_.filter(function (r) { return !rc28[r[0]]; }).map(function (r) { return { kind: 'separation', code: r[0], label: r[1], active: true }; }));
    var mt28 = {}; tab('mdm', 'message_template').rows.forEach(function (r) { if (r.company_id === company.id) mt28[r.code] = true; });
    add('mdm', 'message_template', DROP85_TEMPLATES_.filter(function (r) { return !mt28[r[0]]; }).map(function (r) { return { code: r[0], name: r[1], audience: 'letter', body: r[2], status: 'active' }; }));
  }
  // 29. Drop 9.1: locations and moving stock. Number series for transfers and adjustments, a ledger for stock found,
  //     the approval type for adjustments and the settings (all starting at the old behaviour: no early warning).
  if (company) {
    var fy29 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy29) {
      var ns29 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns29[n.document_type] = true; });
      add('mdm', 'number_series', [['stock_transfer', 'TRF/{FY}/####'], ['inventory_adjustment', 'ADJ/{FY}/####']].filter(function (n) { return !ns29[n[0]]; })
        .map(function (n) { return { document_type: n[0], fiscal_year_id: fy29.id, pattern: n[1], next_number: 1 }; }));
    }
    var g29 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { g29[g.name] = g; });
    var led29 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { led29[l.code] = l; });
    if (!led29['4930']) { var nl29 = { code: '4930', name: 'Stock found and gains', ledger_group_id: (g29['Indirect income'] || {}).id || '', ledger_type: 'general', cost_centre_required: false, allow_manual_posting: false }; add('mdm', 'ledger', [nl29]); led29['4930'] = nl29; }
    var tt29 = {}; tab('mdm', 'transaction_type').rows.forEach(function (t) { tt29[t.code] = true; });
    if (!tt29['stock_adjustment']) add('mdm', 'transaction_type', [{ code: 'stock_adjustment', name: 'Stock adjustment', kind: 'decision', category: 'financial', department_code: 'D4', source_table: 'purchase.inventory_adjustment',
      limit_unit: 'INR', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'X1' }]);
    var set29 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set29[x.key] = true; });
    add('cfg', 'settings', [['ledger.stock_gain', led29['4930'] && led29['4930'].id, 'X1']].concat(DROP91_SETTINGS_)
      .filter(function (x) { return !set29[x[0]] && x[1] !== undefined && x[1] !== ''; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
  }
  // 30. Drop 9.2: batches and expiry. Number series for recalls and the settings (old behaviour: no quarantine on receipt, picking not strict).
  if (company) {
    var fy30 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy30) {
      var ns30 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns30[n.document_type] = true; });
      if (!ns30['batch_recall']) add('mdm', 'number_series', [{ document_type: 'batch_recall', fiscal_year_id: fy30.id, pattern: 'RCL/{FY}/####', next_number: 1 }]);
    }
    var set30 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set30[x.key] = true; });
    add('cfg', 'settings', DROP92_SETTINGS_.filter(function (x) { return !set30[x[0]]; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
  }
  // 31. Drop 9.2.1: units. A Buy in or Sell in unit other than the base unit needs a conversion; one with factor 1 keeps
  //     what such an item did before (its quantities went into stock as they were). The log names them so the true factor can be put.
  if (company) {
    var cv31 = {}; tab('mdm', 'item_uom_conversion').rows.forEach(function (c) { if (!c.deleted_at) cv31[c.item_id + '|' + c.uom_code] = true; });
    var new31 = [], names31 = [];
    tab('mdm', 'item').rows.forEach(function (i) {
      if (i.company_id !== company.id || i.deleted_at) return;
      [i.purchase_uom, i.sales_uom].forEach(function (u) {
        if (!u || u === i.base_uom || cv31[i.id + '|' + u]) return;
        cv31[i.id + '|' + u] = true; new31.push({ item_id: i.id, uom_code: u, factor: 1 }); names31.push(i.name + ' (' + u + ')');
      });
    });
    if (new31.length) { add('mdm', 'item_uom_conversion', new31); log.push('Units with factor 1, check them on the item: ' + names31.join(', ')); }
  }
  // 32. Drop 9.3: storage conditions. The settings (every parameter in use; the check warns and asks; readings hold nothing).
  if (company) {
    var set32 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set32[x.key] = true; });
    add('cfg', 'settings', DROP93_SETTINGS_.filter(function (x) { return !set32[x[0]]; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
  }
  // 33. Drop 9.4: stock counts. The number series CNT and the settings (blind counts; full counts freeze; ABC 80 / 95; 30, 90, 180 days).
  if (company) {
    var set33 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set33[x.key] = true; });
    add('cfg', 'settings', DROP94_SETTINGS_.filter(function (x) { return !set33[x[0]]; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
    var fy33 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    var ns33 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns33[n.document_type] = true; });
    if (fy33 && !ns33['physical_count']) add('mdm', 'number_series', [{ document_type: 'physical_count', fiscal_year_id: fy33.id, pattern: 'CNT/{FY}/####', next_number: 1 }]);
  }
  // 34. Drop 9.5: picking, packing, labels. The number series PCK and the settings (pick lists optional, no scan needed, packing optional, capacity warns).
  if (company) {
    var set34 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set34[x.key] = true; });
    add('cfg', 'settings', DROP95_SETTINGS_.filter(function (x) { return !set34[x[0]]; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
    var fy34 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    var ns34 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns34[n.document_type] = true; });
    if (fy34 && !ns34['pick_list']) add('mdm', 'number_series', [{ document_type: 'pick_list', fiscal_year_id: fy34.id, pattern: 'PCK/{FY}/####', next_number: 1 }]);
  }
  // 35. Drop 8.6.1: roles given before group companies were kept here carry no company; while this is still a one-company
  //     DigiTrans they belong to that company (the DigiTrans account keeps its role for every company).
  var cos35 = tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; });
  if (cos35.length === 1) {
    var prot35 = {}; tab('mdm', 'user').rows.forEach(function (u) { if (dtBool_(u.is_protected)) prot35[u.id] = true; });
    var n35 = 0;
    tab('mdm', 'user_role').rows.forEach(function (r) { if (!r.company_id && !prot35[r.user_id]) { upd('mdm', 'user_role', r, { company_id: cos35[0].id }); n35++; } });
    if (n35) log.push('Roles kept for ' + (cos35[0].trade_name || cos35[0].legal_name) + ': ' + n35);
  }
  // 36. Drop 8.6.2: transfers between group companies. Ledgers for amounts due from and to group companies and for gratuity taken over,
  //     their settings and the transfer letter. Only the first company here: setupAll's top-up gives them to the other companies.
  if (company) {
    var g36 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g36[g.name] = g; });
    var led36 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led36[l.code] = l; });
    var newLed36 = DROP862_LEDGERS_.filter(function (l) { return !led36[l[0]]; })
      .map(function (l) { return { code: l[0], name: l[1], ledger_group_id: (g36[l[2]] || {}).id || '', ledger_type: l[3], cost_centre_required: false, allow_manual_posting: false }; });
    add('mdm', 'ledger', newLed36);
    newLed36.forEach(function (l) { led36[l.code] = l; });
    var set36 = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set36[x.key] = true; });
    add('cfg', 'settings', DROP862_LEDGERS_.filter(function (l) { return !set36[l[4]] && led36[l[0]]; }).map(function (l) { return { key: l[4], value: led36[l[0]].id, module: 'C8', locked_by_digitrans: false }; }));
    var mt36 = {}; tab('mdm', 'message_template').rows.forEach(function (r) { if (r.company_id === company.id) mt36[r.code] = true; });
    add('mdm', 'message_template', DROP862_TEMPLATES_.filter(function (r) { return !mt36[r[0]]; }).map(function (r) { return { code: r[0], name: r[1], audience: 'letter', body: r[2], status: 'active' }; }));
  }
  // 37. Drop 9.6: stock reports and the daily stores report (off until switched on; to the store manager and the owner; slow after 90 days, non-moving after 180).
  if (company) {
    var set37 = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set37[x.key] = true; });
    add('cfg', 'settings', DROP96_SETTINGS_.filter(function (x) { return !set37[x[0]]; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
  }
  // 38. Drop 5.3.1: TDS under the Income-tax Act 2025. The seeded codes take their row of section 393(1) and keep the 1961 section;
  //     a vendor's section copied from its code follows. Codes the client added are left alone.
  var tds38 = {}; TDS_CODES_.forEach(function (t) { tds38[t[8]] = t; });
  var re38 = {};
  tab('mdm', 'tax_code').rows.forEach(function (c) {
    var t = c.kind === 'tds' && tds38[c.name]; if (!t) return;
    upd('mdm', 'tax_code', c, { name: t[1], section: t[0], old_section: t[7] }); re38[c.id] = t;
  });
  tab('mdm', 'vendor').rows.forEach(function (v) { var t = re38[v.tds_tax_code_id]; if (t && (!v.tds_section || v.tds_section === t[7])) upd('mdm', 'vendor', v, { tds_section: t[0] }); });
  if (Object.keys(re38).length) log.push('TDS codes moved to section 393 of the Income-tax Act 2025: ' + Object.keys(re38).length);
  // 39. Drop 7.3: freight and charges on goods still waiting for inspection are held in 1480 until the goods are decided.
  if (company) {
    var g39 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g39[g.name] = g; });
    var led39 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led39[l.code] = l; });
    if (!led39['1480']) { var n39 = { code: '1480', name: 'Freight on goods awaiting inspection', ledger_group_id: (g39['Current assets'] || {}).id || '', ledger_type: 'general', cost_centre_required: false, allow_manual_posting: false }; add('mdm', 'ledger', [n39]); led39['1480'] = n39; }
    var set39 = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set39[x.key] = true; });
    if (!set39['ledger.freight_pending']) add('cfg', 'settings', [{ key: 'ledger.freight_pending', value: led39['1480'].id, module: 'C4', locked_by_digitrans: false }]);
  }
  // 40. Drop 10.1: chart of accounts and vouchers. Number series for the vouchers, the voucher approval type with its tiers,
  //     each seeded group and the ledgers that need it on a line of Schedule III, and vouchers allowed on general, bank and cash
  //     ledgers. Done once per company (marker accounts.seeded_101); the Accounts Manager's later choices are left alone.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    var set40 = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set40[x.key] = x; });
    var fy40 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy40) {
      var ns40 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { if (n.company_id === company.id) ns40[n.document_type] = true; });
      add('mdm', 'number_series', DROP101_SERIES_.filter(function (n) { return !ns40[n[0]]; }).map(function (n) { return { company_id: company.id, document_type: n[0], fiscal_year_id: fy40.id, pattern: n[1], next_number: 1 }; }));
    }
    var tt40 = tab('mdm', 'transaction_type').rows.filter(function (t) { return t.code === 'voucher'; })[0];
    if (!tt40) {
      tt40 = { code: 'voucher', name: 'Voucher or expense bill', kind: 'limit', category: 'financial', department_code: 'D2', source_table: 'fin.voucher', limit_unit: 'INR', self_authorise: true, response_hours: 24, budget_check: 'off', approval_fields: '["total_value"]', module: 'C1' };
      add('mdm', 'transaction_type', [tt40]);
    }
    if (!tab('mdm', 'authority_rule').rows.some(function (r) { return r.transaction_type_id === tt40.id && r.company_id === company.id; })) {
      var dt40 = tab('mdm', 'user').rows.filter(function (u) { return dtBool_(u.is_protected); })[0];
      add('mdm', 'authority_rule', [['L3', 50000], ['L2', 200000]].map(function (x) { return { company_id: company.id, transaction_type_id: tt40.id, authority_level: x[0], limit_value: x[1], valid_from: fy40 ? fy40.start_date : new Date(), approved_by: dt40 ? dt40.id : '' }; }));
    }
    if (!set40['accounts.seeded_101']) {
      tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id && !g.sch3_line && dtGroupLine101_(g.name)) upd('mdm', 'ledger_group', g, { sch3_line: dtGroupLine101_(g.name) }); });
      tab('mdm', 'ledger').rows.forEach(function (l) {
        if (l.company_id !== company.id) return;
        var ch = {}, line = dtSch3ForLedger_(l);
        if (!l.sch3_line && line) ch.sch3_line = line;
        if (!dtBool_(l.allow_manual_posting) && DROP101_MANUAL_TYPES_.indexOf(l.ledger_type) >= 0) ch.allow_manual_posting = true;
        if (Object.keys(ch).length) upd('mdm', 'ledger', l, ch);
      });
      add('cfg', 'settings', [{ company_id: company.id, key: 'accounts.seeded_101', value: 'yes', module: 'C1', locked_by_digitrans: false }]);   // the cut-over date is written by the first opening balances
    }
  });
  // 41. Drop 10.2.1: employees' expense claims. Expense claims payable (2470) and four expense ledgers claims are posted to, the
  //     ECL number series and the claim settings.
  if (company) {
    var g41 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g41[g.name] = g; });
    var led41 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led41[l.code] = l; });
    DROP1021_LEDGERS_.forEach(function (x) {
      if (led41[x[0]]) return;
      var n41 = { code: x[0], name: x[1], ledger_group_id: (g41[x[2]] || {}).id || '', ledger_type: x[3], cost_centre_required: false, allow_manual_posting: x[3] === 'general' };
      add('mdm', 'ledger', [n41]); led41[x[0]] = n41;
    });
    var set41 = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set41[x.key] = true; });
    if (!set41['ledger.claims_payable']) add('cfg', 'settings', [{ key: 'ledger.claims_payable', value: led41['2470'].id, module: 'C1', locked_by_digitrans: false }]);
    add('cfg', 'settings', DROP1021_SETTINGS_.filter(function (x) { return !set41[x[0]]; }).map(function (x) { return { key: x[0], value: x[1], module: 'C1', locked_by_digitrans: false }; }));
    var fy41 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy41 && !tab('mdm', 'number_series').rows.some(function (n) { return n.company_id === company.id && n.document_type === 'expense_claim'; }))
      add('mdm', 'number_series', [{ company_id: company.id, document_type: 'expense_claim', fiscal_year_id: fy41.id, pattern: 'ECL/{FY}/####', next_number: 1 }]);
  }
  // 42. Drop 10.4: bank reconciliation. Interest ledgers, the post-dated cheque series and the matching settings.
  if (company) {
    var g42 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g42[g.name] = g; });
    var led42 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led42[l.code] = l; });
    var set42 = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set42[x.key] = true; });
    DROP104_LEDGERS_.forEach(function (x) {
      if (set42[x[3]]) return;
      if (!led42[x[0]]) { var n42 = { code: x[0], name: x[1], ledger_group_id: (g42[x[2]] || {}).id || '', ledger_type: 'general', cost_centre_required: false, allow_manual_posting: true, sch3_line: x[4] }; add('mdm', 'ledger', [n42]); led42[x[0]] = n42; }
      add('cfg', 'settings', [{ key: x[3], value: led42[x[0]].id, module: 'C5', locked_by_digitrans: false }]);
    });
    add('cfg', 'settings', DROP104_SETTINGS_.filter(function (x) { return !set42[x[0]]; }).map(function (x) { return { key: x[0], value: x[1], module: 'C5', locked_by_digitrans: false }; }));
    var fy42 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy42 && !tab('mdm', 'number_series').rows.some(function (n) { return n.company_id === company.id && n.document_type === 'post_dated_cheque'; }))
      add('mdm', 'number_series', [{ company_id: company.id, document_type: 'post_dated_cheque', fiscal_year_id: fy42.id, pattern: 'PDC/{FY}/####', next_number: 1 }]);
  }
  // 43. Drop 10.5: GST returns. The GST cash ledger, interest and late fees, and the settings.
  if (company) {
    var g43 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g43[g.name] = g; });
    var led43 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led43[l.code] = l; });
    var set43 = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set43[x.key] = true; });
    DROP105_LEDGERS_.forEach(function (x) {
      if (set43[x[3]]) return;
      if (!led43[x[0]]) { var n43 = { code: x[0], name: x[1], ledger_group_id: (g43[x[2]] || {}).id || '', ledger_type: 'general', cost_centre_required: false, allow_manual_posting: false }; add('mdm', 'ledger', [n43]); led43[x[0]] = n43; }
      add('cfg', 'settings', [{ key: x[3], value: led43[x[0]].id, module: 'C2', locked_by_digitrans: false }]);
    });
    add('cfg', 'settings', DROP105_SETTINGS_.filter(function (x) { return !set43[x[0]]; }).map(function (x) { return { key: x[0], value: x[1], module: 'C2', locked_by_digitrans: false }; }));
  }
  // 44. Drop 10.6: TDS and TCS. Ledgers, settings, and the TCS code for scrap (off until Accounts switches TCS on and confirms the rate).
  if (company) {
    var g44 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g44[g.name] = g; });
    var led44 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led44[l.code] = l; });
    var set44 = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set44[x.key] = true; });
    DROP106_LEDGERS_.forEach(function (x) {
      if (set44[x[3]]) return;
      if (!led44[x[0]]) { var n44 = { code: x[0], name: x[1], ledger_group_id: (g44[x[2]] || {}).id || '', ledger_type: x[4], cost_centre_required: false, allow_manual_posting: false }; add('mdm', 'ledger', [n44]); led44[x[0]] = n44; }
      add('cfg', 'settings', [{ key: x[3], value: led44[x[0]].id, module: 'C2', locked_by_digitrans: false }]);
    });
    add('cfg', 'settings', DROP106_SETTINGS_.filter(function (x) { return !set44[x[0]]; }).map(function (x) { return { key: x[0], value: x[1], module: 'C2', locked_by_digitrans: false }; }));
    if (!tab('mdm', 'tax_code').rows.some(function (t) { return t.kind === 'tcs'; }))
      add('mdm', 'tax_code', [{ name: 'TCS 394(1) scrap 2% (was 206C(1))', kind: 'tcs', section: '394(1)', old_section: '206C(1)', rate: 2, payee_kind: 'any', valid_from: new Date(2026, 3, 1) }]);
  }
  // 45. Drop 10.7: fixed assets (module X2), every company: the number series, ledgers (found by their setting, else a free code),
  //     income-tax blocks and asset classes (once, marker fa.seeded). Capital goods (1500) go to the capital-work-in-progress line.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    var g45 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g45[g.name] = g; });
    var led45 = {}, set45 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led45[String(l.code)] = l; });
    tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set45[x.key] = x; });
    var free45 = function (code) { var n = Number(code); while (led45[String(n)]) n++; return String(n); };
    var mk45 = function (code, name, group, type, line) {
      var l = Object.keys(led45).map(function (k) { return led45[k]; }).filter(function (z) { return String(z.name).toLowerCase() === name.toLowerCase() && z.ledger_type === type; })[0]; if (l) return l;
      var c = free45(code), n = { company_id: company.id, code: c, name: name, ledger_group_id: (g45[group] || {}).id || '', ledger_type: type, cost_centre_required: false, allow_manual_posting: type === 'general', sch3_line: line || '' };
      add('mdm', 'ledger', [n]); led45[c] = n; return n;
    };
    var put45 = function (key, id) { if (!set45[key]) { add('cfg', 'settings', [{ company_id: company.id, key: key, value: id, module: 'X2', locked_by_digitrans: false }]); set45[key] = true; } };
    if (g45['Fixed assets']) {
      if (led45['1500'] && !set45['ledger.capital_goods']) {
        put45('ledger.capital_goods', led45['1500'].id);
        if (!led45['1500'].sch3_line) upd('mdm', 'ledger', led45['1500'], { sch3_line: 'cwip' });
      }
      DROP107_LEDGERS_.forEach(function (x) { if (!set45[x[4]]) put45(x[4], mk45(x[0], x[1], x[2], 'general', x[3]).id); });
      var fy45 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
      if (fy45 && !tab('mdm', 'number_series').rows.some(function (n) { return n.company_id === company.id && n.document_type === 'fixed_asset'; })) add('mdm', 'number_series', [{ company_id: company.id, document_type: 'fixed_asset', fiscal_year_id: fy45.id, pattern: 'FA/{FY2}/####', next_number: 1 }]);
      if (!set45['fa.seeded']) {
        var bl45 = {}; DROP107_BLOCKS_.forEach(function (b) { var n = { company_id: company.id, name: b[1], rate: b[2], status: 'active' }; add('mdm', 'it_block', [n]); bl45[b[0]] = n.id; });
        DROP107_CLASSES_.forEach(function (c) {
          var al = mk45(c[0], c[1], 'Fixed assets', 'fixed_asset', c[6] ? 'intangible_assets' : ''), dl = c[2] === 'no_dep' ? null : mk45(String(Number(c[0]) + 5), 'Depreciation: ' + c[1].toLowerCase(), 'Fixed assets', 'accumulated_depreciation', c[6] ? 'intangible_assets' : '');
          add('mdm', 'asset_class', [{ company_id: company.id, name: c[1], asset_ledger_id: al.id, accum_ledger_id: dl ? dl.id : '', method: c[2], life_months: c[3] || '', residual_pct: c[2] === 'no_dep' ? '' : c[4], it_block_id: bl45[c[5]] || '', status: 'active' }]);
        });
        put45('fa.seeded', 'yes');
      }
    }
  });
  // 46. Drop 10.8: month and year end, every company: prepaid, accrued, provision for stock, retained earnings and stock written down.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    var g46 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g46[g.name] = g; });
    var led46 = {}, set46 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led46[String(l.code)] = l; });
    tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set46[x.key] = x; });
    DROP108_LEDGERS_.forEach(function (x) {
      if (set46[x[5]] || !g46[x[2]]) return;
      var l = Object.keys(led46).map(function (k) { return led46[k]; }).filter(function (z) { return String(z.name).toLowerCase() === x[1].toLowerCase() && z.ledger_type === x[3]; })[0];
      if (!l) { var n46 = Number(x[0]); while (led46[String(n46)]) n46++; l = { company_id: company.id, code: String(n46), name: x[1], ledger_group_id: g46[x[2]].id, ledger_type: x[3], cost_centre_required: false, allow_manual_posting: x[5] !== 'ledger.stock_provision' && x[5] !== 'ledger.stock_writedown', sch3_line: x[4] }; add('mdm', 'ledger', [l]); led46[String(n46)] = l; }
      add('cfg', 'settings', [{ company_id: company.id, key: x[5], value: l.id, module: 'C1', locked_by_digitrans: false }]);
    });
  });
  // 47. Drop 10.9: audit. The limits of the scrutiny, every company.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    var set47 = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set47[x.key] = true; });
    add('cfg', 'settings', DROP109_SETTINGS_.filter(function (x) { return !set47[x[0]]; }).map(function (x) { return { company_id: company.id, key: x[0], value: x[1], module: 'C1', locked_by_digitrans: false }; }));
  });
  // 48. Drop 11.1: budgets. The settings of the check, every company.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    var set48 = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set48[x.key] = true; });
    add('cfg', 'settings', DROP111_SETTINGS_.filter(function (x) { return !set48[x[0]]; }).map(function (x) { return { company_id: company.id, key: x[0], value: x[1], module: 'X7', locked_by_digitrans: false }; }));
  });
  // 49. Drop 11.2: loans taken, every company: the group, ledgers, number series and settings; TDS on interest (once, for the group).
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    var g49 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g49[g.name] = g; });
    var led49 = {}, set49 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led49[String(l.code)] = l; });
    tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set49[x.key] = x; });
    if (!g49['Loans and borrowings'] && g49['Liabilities']) { var ng49 = { company_id: company.id, name: 'Loans and borrowings', parent_id: g49['Liabilities'].id, nature: 'liability', sort_order: 23, sch3_line: 'lt_borrowings' }; add('mdm', 'ledger_group', [ng49]); g49['Loans and borrowings'] = ng49; }
    DROP112_LEDGERS_.forEach(function (x) {
      if (set49[x[5]] || !g49[x[2]]) return;
      var l = Object.keys(led49).map(function (k) { return led49[k]; }).filter(function (z) { return String(z.name).toLowerCase() === x[1].toLowerCase() && z.ledger_type === x[3]; })[0];
      if (!l) { var n49 = Number(x[0]); while (led49[String(n49)]) n49++; l = { company_id: company.id, code: String(n49), name: x[1], ledger_group_id: g49[x[2]].id, ledger_type: x[3], cost_centre_required: false, allow_manual_posting: true, sch3_line: x[4] }; add('mdm', 'ledger', [l]); led49[l.code] = l; }
      add('cfg', 'settings', [{ company_id: company.id, key: x[5], value: l.id, module: 'C1', locked_by_digitrans: false }]);
    });
    add('cfg', 'settings', DROP112_SETTINGS_.filter(function (x) { return !set49[x[0]]; }).map(function (x) { return { company_id: company.id, key: x[0], value: x[1], module: 'C1', locked_by_digitrans: false }; }));
    var fy49 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy49 && !tab('mdm', 'number_series').rows.some(function (n) { return n.company_id === company.id && n.document_type === 'borrowing'; })) add('mdm', 'number_series', [{ company_id: company.id, document_type: 'borrowing', fiscal_year_id: fy49.id, pattern: 'LN/{FY}/####', next_number: 1 }]);
  });
  if (tab('mdm', 'company').rows.length && !tab('mdm', 'tax_code').rows.some(function (t) { return t.kind === 'tds' && (t.old_section === '194A' || /194A/.test(String(t.name))); })) {
    var t49 = TDS_CODES_.filter(function (t) { return t[7] === '194A'; })[0];
    add('mdm', 'tax_code', [{ name: t49[1], kind: 'tds', section: t49[0], old_section: t49[7], rate: t49[3], payee_kind: t49[2], threshold_single: '', threshold_annual: t49[5], threshold_mode: t49[6], valid_from: new Date(2026, 3, 1) }]);
  }
  // 50. Drop 11.3: investments and loans given, every company: groups, ledgers (no vouchers on the investment ledgers), series, setting.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    var g50 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g50[g.name] = g; });
    var led50 = {}, set50 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led50[String(l.code)] = l; });
    tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set50[x.key] = x; });
    [['Investments', 15, 'nc_investments'], ['Loans given', 16, 'lt_loans_advances']].forEach(function (x) { if (!g50[x[0]] && g50.Assets) { var n = { company_id: company.id, name: x[0], parent_id: g50.Assets.id, nature: 'asset', sort_order: x[1], sch3_line: x[2] }; add('mdm', 'ledger_group', [n]); g50[x[0]] = n; } });
    DROP113_LEDGERS_.forEach(function (x) {
      if (set50[x[5]] || !g50[x[2]]) return;
      var l = Object.keys(led50).map(function (k) { return led50[k]; }).filter(function (z) { return String(z.name).toLowerCase() === x[1].toLowerCase() && z.ledger_type === x[3]; })[0];
      if (!l) { var n50 = Number(x[0]); while (led50[String(n50)]) n50++; l = { company_id: company.id, code: String(n50), name: x[1], ledger_group_id: g50[x[2]].id, ledger_type: x[3], cost_centre_required: false, allow_manual_posting: x[2] !== 'Investments', sch3_line: x[4] }; add('mdm', 'ledger', [l]); led50[l.code] = l; }
      add('cfg', 'settings', [{ company_id: company.id, key: x[5], value: l.id, module: 'C1', locked_by_digitrans: false }]);
    });
    if (!set50['invest.remind_days']) add('cfg', 'settings', [{ company_id: company.id, key: 'invest.remind_days', value: '15', module: 'C1', locked_by_digitrans: false }]);
    var fy50 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy50 && !tab('mdm', 'number_series').rows.some(function (n) { return n.company_id === company.id && n.document_type === 'investment'; })) add('mdm', 'number_series', [{ company_id: company.id, document_type: 'investment', fiscal_year_id: fy50.id, pattern: 'IV/{FY}/####', next_number: 1 }]);
  });
  // 51. Drop 11.4: foreign currency, every company: exchange ledgers and the time to bring export money in.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    var g51 = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g51[g.name] = g; });
    var led51 = {}, set51 = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led51[String(l.code)] = l; });
    tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set51[x.key] = x; });
    DROP114_LEDGERS_.forEach(function (x) {
      if (set51[x[5]] || !g51[x[2]]) return;
      var l = Object.keys(led51).map(function (k) { return led51[k]; }).filter(function (z) { return String(z.name).toLowerCase() === x[1].toLowerCase() && z.ledger_type === x[3]; })[0];
      if (!l) { var n51 = Number(x[0]); while (led51[String(n51)]) n51++; l = { company_id: company.id, code: String(n51), name: x[1], ledger_group_id: g51[x[2]].id, ledger_type: x[3], cost_centre_required: false, allow_manual_posting: true, sch3_line: x[4] }; add('mdm', 'ledger', [l]); led51[l.code] = l; }
      add('cfg', 'settings', [{ company_id: company.id, key: x[5], value: l.id, module: 'EXIM', locked_by_digitrans: false }]);
    });
    if (!set51['fx.realise_months']) add('cfg', 'settings', [{ company_id: company.id, key: 'fx.realise_months', value: '9', module: 'EXIM', locked_by_digitrans: false }]);
  });
  // 52. Drop 12.5: the income-tax slabs of 2023-24 and 2024-25, for relief on salary of those years paid now. Every company once.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    var d52 = function (y) { var x = y.split('-'); return new Date(Number(x[0]), Number(x[1]) - 1, Number(x[2])); }, k52 = function (v) { var d = v instanceof Date ? v : new Date(v); return isNaN(d.getTime()) ? '' : d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }, has = {};
    tab('mdm', 'statutory_rate').rows.forEach(function (r) { if (r.company_id === company.id && /^tax_/.test(r.scheme)) has[r.scheme + k52(r.valid_from)] = true; });
    add('mdm', 'statutory_rate', DROP125_SLABS_.filter(function (r) { return !has[r[0] + r[4].slice(0, 7)]; }).map(function (r) { return { company_id: company.id, scheme: r[0], state_code: '', slab_from: r[1], slab_to: r[2], rate: r[3], fixed_amount: '', wage_ceiling: '', period: 'yearly', valid_from: d52(r[4]), valid_to: d52(r[5]), note: 'For arrears of that year', status: 'active' }; }));
  });
  // 53. Drop 12.6: quarterly GST returns, off.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    ['gst.quarterly_from', 'gst.quarterly_to'].forEach(function (k) { if (!tab('cfg', 'settings').rows.some(function (x) { return x.company_id === company.id && x.key === k; })) add('cfg', 'settings', [{ company_id: company.id, key: k, value: 'none', module: 'C2', locked_by_digitrans: false }]); });
  });
  // 54. Drop 13.1: leads and quotations, every company: settings and number series.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    [['quote.valid_days', '15', 'C3'], ['quote.terms', 'none', 'C3'], ['crm.idle_days', '7', 'C9']].forEach(function (k) { if (!tab('cfg', 'settings').rows.some(function (x) { return x.company_id === company.id && x.key === k[0]; })) add('cfg', 'settings', [{ company_id: company.id, key: k[0], value: k[1], module: k[2], locked_by_digitrans: false }]); });
    var fy54 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy54) [['lead', 'LD/{FY}/####'], ['quotation', 'QT/{FY}/####']].forEach(function (n) { if (!tab('mdm', 'number_series').rows.some(function (z) { return z.company_id === company.id && z.document_type === n[0]; })) add('mdm', 'number_series', [{ company_id: company.id, document_type: n[0], fiscal_year_id: fy54.id, pattern: n[1], next_number: 1 }]); });
  });
  // 55. Drops 14 to 16, every company: settings, number series and ledgers of DROP14_ that are not there yet.
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (company) {
    var set55 = {}, led55 = {}, g55 = dtByNameMap_(); tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) set55[x.key] = x; });
    tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id) g55[g.name] = g; }); tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led55[String(l.code)] = l; });
    DROP14_.settings.forEach(function (x) { if (!set55[x[0]]) add('cfg', 'settings', [{ company_id: company.id, key: x[0], value: x[1], module: x[2], locked_by_digitrans: false }]); });
    DROP14_.ledgers.forEach(function (x) {   // [code, name, group, type, Schedule III line, setting, module]
      if (set55[x[5]] || !g55[x[2]]) return;
      var l = Object.keys(led55).map(function (k) { return led55[k]; }).filter(function (z) { return String(z.name).toLowerCase() === x[1].toLowerCase() && z.ledger_type === x[3]; })[0];
      if (!l) { var n = Number(x[0]); while (led55[String(n)]) n++; l = { company_id: company.id, code: String(n), name: x[1], ledger_group_id: g55[x[2]].id, ledger_type: x[3], cost_centre_required: false, allow_manual_posting: x[7] !== 'no', sch3_line: x[4] }; add('mdm', 'ledger', [l]); led55[l.code] = l; }
      add('cfg', 'settings', [{ company_id: company.id, key: x[5], value: l.id, module: x[6], locked_by_digitrans: false }]);
    });
    var fy55 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy55) DROP14_.series.forEach(function (n) { if (!tab('mdm', 'number_series').rows.some(function (z) { return z.company_id === company.id && z.document_type === n[0]; })) add('mdm', 'number_series', [{ company_id: company.id, document_type: n[0], fiscal_year_id: fy55.id, pattern: n[1], next_number: 1 }]); });
  });
  // 56. Drop 17.2: expired documents. The approval type for carrying on, and the vendor documents folded into the party documents once per company.
  var tt56 = tab('mdm', 'transaction_type').rows.some(function (t) { return t.code === 'document_expiry'; });
  if (!tt56 && company) add('mdm', 'transaction_type', [{ code: 'document_expiry', name: 'Carry on with expired documents', kind: 'decision', category: 'governance', department_code: 'D1', source_table: 'mdm.party_doc_exception',
    limit_unit: '', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'CORE' }]);
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (co) {
    if (tab('cfg', 'settings').rows.some(function (x) { return x.company_id === co.id && x.key === 'docs.vendor_folded'; })) return;
    var KINDS56 = { gst_certificate: 1, pan_card: 1, cancelled_cheque: 1, msme_udyam: 1, fssai: 1, drug_licence: 1, pollution_consent: 1, trade_licence: 1, iso_certificate: 1, agreement: 1 }, n56 = 0;
    tab('mdm', 'vendor_document').rows.filter(function (v) { return v.company_id === co.id && !v.deleted_at; }).forEach(function (v) {
      var kind = v.doc_kind === 'pan' ? 'pan_card' : KINDS56[v.doc_kind] ? v.doc_kind : 'other', label = kind === 'other' ? String(v.doc_kind || 'Document').replace(/_/g, ' ') : '';
      var on = v.valid_to ? dtDay_(v.valid_to) : null;
      var have = tab('mdm', 'party_document').rows.filter(function (d) { return d.party_id === v.vendor_party_id && d.status === 'active' && d.doc_kind === kind && (kind !== 'other' || String(d.label || '').toLowerCase() === label.toLowerCase()); })[0];
      if (have) { if (on && !have.expires_on) upd('mdm', 'party_document', have, { expires: true, expires_on: on, doc_no: have.doc_no || v.doc_no || '' }); return; }   // the file is there already: it takes the date
      add('mdm', 'party_document', [{ company_id: co.id, party_id: v.vendor_party_id, doc_kind: kind, label: label, doc_no: v.doc_no || '', file_ref: '', file_name: '', mime_type: '', size_kb: '',
        uploaded_by: v.verified_by || v.created_by || ((tab('mdm', 'user').rows.filter(function (u) { return dtBool_(u.is_protected); })[0] || {}).id || ''), uploaded_at: v.created_at || new Date(), status: 'active', expires: !!on, expires_on: on || '' }]);
      n56++;
    });
    add('cfg', 'settings', [{ company_id: co.id, key: 'docs.vendor_folded', value: 'yes', module: 'CORE', locked_by_digitrans: false }]);
    if (n56) log.push('Vendor documents moved to the party documents: ' + n56);
  });
  // 57. Drop 17.5: payment terms of 60, 90 and 120 days for every company, once (Accounts adds others on the party form)
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (co) {
    if (tab('cfg', 'settings').rows.some(function (x) { return x.company_id === co.id && x.key === 'terms.seeded57'; })) return;
    [60, 90, 120].forEach(function (d) {
      if (!tab('mdm', 'payment_term').rows.some(function (t) { return t.company_id === co.id && !t.deleted_at && Number(t.days) === d && (t.basis || 'invoice_date') === 'invoice_date'; }))
        add('mdm', 'payment_term', [{ company_id: co.id, name: d + ' days', days: d, basis: 'invoice_date', msme_capped: true }]);
    });
    add('cfg', 'settings', [{ company_id: co.id, key: 'terms.seeded57', value: 'yes', module: 'CORE', locked_by_digitrans: false }]);
  });
  // 58. Captions renamed by a drop: the old wording is replaced, a caption the client changed is kept (setup only tops up missing ones)
  RENAMED_CAPTIONS_.forEach(function (c) {
    var key = c[0] === 'ui_action' ? 'action' : 'key', f = c[0] === 'ui_action' ? ['caption_en', 'caption_hi', 'caption_ml'] : ['en', 'hi', 'ml'];
    tab('cfg', c[0]).rows.filter(function (r) { return r[key] === c[1]; }).forEach(function (r) {
      var ch = {}; f.forEach(function (k, i) { if (String(r[k] || '') === c[2][i]) ch[k] = c[3][i]; });
      if (Object.keys(ch).length) { upd('cfg', c[0], r, ch); log.push('Caption renamed: ' + c[1]); }
    });
  });
  // 59. Drop 17.9.1: every checklist parameter graded; critical and major become mandatory, minor optional (only rows not yet marked)
  var cp59 = tab('mdm', 'item_check_param');
  if (cp59.rows.length && cp59.rows[0].hasOwnProperty('mandatory')) {
    var n59 = 0;
    cp59.rows.forEach(function (x) { if (x.mandatory === '' || x.mandatory == null) { var m = x.criticality !== 'minor'; upd('mdm', 'item_check_param', x, { mandatory: m, criticality: m ? 'critical' : 'minor' }); n59++; } });
    if (n59) log.push('Checklist parameters graded: ' + n59 + ' (critical and major mandatory, minor optional)');
  }
  // 60. Drop 20.7: the experience letter lists awards ({{RECOGNITION}}) where the company has not changed the seeded wording
  var nt60 = DROP85_TEMPLATES_.filter(function (x) { return x[0] === 'EXPERIENCE_LETTER'; })[0];
  tab('mdm', 'message_template').rows.forEach(function (x) { if (x.code === 'EXPERIENCE_LETTER' && String(x.body).replace(/\r/g, '') === EXP_LETTER_OLD_ && nt60) { upd('mdm', 'message_template', x, { body: nt60[2] }); log.push('Experience letter: awards added'); } });
  // 61. Drop 19.80: typed text starts with a capital; old rows brought in step (Caps.gs)
  if (typeof dtCapsExisting_ === 'function') { try { dtCapsExisting_(ctx, log); } catch (e) { log.push('Capital first letters: ' + e.message); } memo = {}; }
  // 62. Drop 23: the approval type of spot and emergency purchases (decided by the one senior the buyer names, not by a right)
  if (company && !tab('mdm', 'transaction_type').rows.some(function (t) { return t.code === 'quick_purchase'; })) add('mdm', 'transaction_type', [{ code: 'quick_purchase', name: 'Spot or emergency purchase', kind: 'decision', category: 'financial', department_code: 'D4', source_table: 'purchase.quick_purchase',
    limit_unit: '', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'C4' }]);
  // 63. Drop 23: the purchase-order tracks spot and emergency are retired (Spot or emergency buy replaces them): taken out of each company's
  //     tracks in use (and a value waiting for a future date), leaving the rest; nothing left = the default. A default track on them goes back to direct.
  var drop63 = function (v) { var all = String(v || '').split(',').map(function (x) { return x.trim(); }).filter(String), keep = all.filter(function (x) { return x !== 'spot' && x !== 'emergency'; }); return keep.length === all.length ? null : (keep.length ? keep.join(',') : 'direct,standard,rfq'); };
  tab('cfg', 'settings').rows.forEach(function (x) {
    if (x.key === 'purchase.allowed_tracks') {
      var ch63 = {}, v63 = drop63(x.value), n63 = x.next_value ? drop63(x.next_value) : null;
      if (v63) ch63.value = v63; if (n63) ch63.next_value = n63;
      if (Object.keys(ch63).length) { upd('cfg', 'settings', x, ch63); log.push('Purchase tracks: spot and emergency taken out (Spot or emergency buy replaces them)'); }
    }
    if (x.key === 'purchase.default_track' && (x.value === 'spot' || x.value === 'emergency' || x.next_value === 'spot' || x.next_value === 'emergency')) {
      var d63 = {}; if (x.value === 'spot' || x.value === 'emergency') d63.value = 'direct'; if (x.next_value === 'spot' || x.next_value === 'emergency') d63.next_value = 'direct';
      upd('cfg', 'settings', x, d63); log.push('Default purchase track: back to direct');
    }
  });
  // 64. Drop 23.7: the Purchase desk takes in goods and gives them out (receiving and stock on hand are part of it): a company on the
  //     Purchase desk has the two parts taken out of its parts switched off. A company with single parts switched (Custom) is left alone.
  var desk64 = {};
  tab('cfg', 'settings').rows.forEach(function (x) { if (x.key === 'product.code' && x.value === 'desk') desk64[x.company_id] = true; });
  tab('cfg', 'settings').rows.forEach(function (x) {
    if (x.key !== 'product.parts_off' || !desk64[x.company_id]) return;
    var all64 = String(x.value || '').split(',').map(function (c) { return c.trim(); }).filter(function (c) { return c && c !== 'none'; }),
      keep64 = all64.filter(function (c) { return c !== 'receiving' && c !== 'onhand'; });
    if (keep64.length !== all64.length) { upd('cfg', 'settings', x, { value: keep64.length ? keep64.join(',') : 'none' }); log.push('Purchase desk: receiving and stock on hand switched on'); }
  });
  // 65. Drop 23.9: no designation twice. A job role's switched-off designation (JR-) beside an active designation of the same name in the
  //     same department (made on the screen before 23.9 skipped switched-off ones) is retired, when no position, KRA, review, workforce
  //     plan or training programme uses it; designations that reported to it report to the active one. One in use is left as it is.
  var des65 = tab('mdm', 'designation').rows.filter(function (d) { return !d.deleted_at; }), used65 = {};
  var use65 = function (schema, name, col, many) {
    try { tab(schema, name).rows.forEach(function (r) { if (r.deleted_at) return; if (many) String(r[col] || '').split(/[,\s"\[\]]+/).forEach(function (v) { if (v) used65[v] = true; }); else if (r[col]) used65[r[col]] = true; }); } catch (e) {}
  };
  use65('mdm', 'position', 'designation_id'); use65('mdm', 'designation_kra', 'designation_id'); use65('hr', 'review', 'designation_id');
  use65('hr', 'workforce_plan_line', 'designation_id'); use65('hr', 'training_program', 'designation_ids', true);
  des65.forEach(function (d) {
    if (d.status !== 'inactive' || !/^JR-/.test(String(d.code || '')) || used65[d.id]) return;
    var on65 = des65.filter(function (x) { return x.id !== d.id && !x.deleted_at && x.status === 'active' && x.company_id === d.company_id && x.department_code === d.department_code && String(x.title).toLowerCase() === String(d.title).toLowerCase(); })[0];
    if (!on65) return;
    des65.forEach(function (x) { if (x.id !== d.id && !x.deleted_at && x.reports_to_designation_id === d.id) { upd('mdm', 'designation', x, { reports_to_designation_id: on65.id }); x.reports_to_designation_id = on65.id; } });
    upd('mdm', 'designation', d, { deleted_at: new Date() }); d.deleted_at = new Date();
    log.push('Designation ' + d.title + ': the switched-off job designation ' + d.code + ' retired, the one in use kept');
  });
  // 66. Drop 24: the approval type of asking to cancel a sent purchase order (decided one level above the asker, never by the asker)
  if (company && !tab('mdm', 'transaction_type').rows.some(function (t) { return t.code === 'po_cancel'; })) add('mdm', 'transaction_type', [{ code: 'po_cancel', name: 'Cancel a purchase order', kind: 'limit', category: 'financial', department_code: 'D4', source_table: 'purchase.purchase_order',
    limit_unit: 'INR', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'C4' }]);
  // 67. Drop 25: dashboard widget defaults for every company
  //     a row per widget per company from the registry (Dashboards.gs); a row DigiTrans tuned is left alone. The other companies
  //     are also topped up by dtGroupTopUp_; both seed from the registry, never from another company's tuning.
  if (typeof dtDashSeed_ === 'function' && colsBy['cfg.dashboard_widget']) {
    var dwRows = tab('cfg', 'dashboard_widget').rows;
    tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (c) {
      var dwUpd = 0;
      dtDashSeed_(c.id, dwRows, function (rs) { add('cfg', 'dashboard_widget', rs); }, function (r, ch) { upd('cfg', 'dashboard_widget', r, ch); dwUpd++; });
      if (dwUpd) log.push('Dashboard defaults brought in step: ' + dwUpd);
    });
  }
  // 68. Drop 26: research and development. Department D7 (shared, one row) on schema rnd; the number series RDP and RDT come with
  //     step 55 (DROP14_.series); a starter parameter library for every company that has none; the job roles and their
  //     designations come from steps 2 and 25. The module catalogue is seeded only into an empty tab, so a module the dictionary
  //     gained since (RND) is topped up here with its profile defaults, and every company gets a switch row for each catalogue
  //     module it lacks: on only when mandatory (RND off). Without the row Modules.on leaves the module undefined and every
  //     `=== false` gate stays open (final review C1).
  var mod68 = {}; tab('cfg', 'module').rows.forEach(function (m) { mod68[m.code] = true; });
  add('cfg', 'module', src('module').filter(function (m) { return !mod68[m.code]; }).map(function (m) {
    return { code: m.code, name: m.name, kind: m.kind, owner_dept: m.owner_dept, mandatory: dtBool_(m.mandatory), depends_on: m.depends_on ? JSON.stringify(String(m.depends_on).split(',')) : '[]' };
  }));
  var pm68 = {}, pmAdd68 = []; tab('cfg', 'profile_module').rows.forEach(function (x) { pm68[x.profile_code + '|' + x.module_code] = true; });
  src('profile_module').forEach(function (p) { String(p.default_modules).split(',').forEach(function (m) { if (m && !pm68[p.profile_code + '|' + m]) { pm68[p.profile_code + '|' + m] = true; pmAdd68.push({ profile_code: p.profile_code, module_code: m }); } }); });
  add('cfg', 'profile_module', pmAdd68);
  var sw68 = {}; tab('cfg', 'module_switch').rows.forEach(function (x) { if (!x.deleted_at) sw68[x.company_id + '|' + x.module_code] = true; });
  var cat68 = tab('cfg', 'module').rows.filter(function (m) { return !m.deleted_at; }), swAdd68 = [];
  tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (c) {
    cat68.forEach(function (m) { if (!sw68[c.id + '|' + m.code]) { sw68[c.id + '|' + m.code] = true; swAdd68.push({ company_id: c.id, module_code: m.code, is_on: dtBool_(m.mandatory), changed_by: ctx && ctx.userId || '', changed_at: new Date(), reason: 'Added by an upgrade' }); } });
  });
  add('cfg', 'module_switch', swAdd68);
  if (!tab('mdm', 'department').rows.some(function (d) { return d.code === 'D7'; })) add('mdm', 'department', [{ code: 'D7', name: 'Research & Development', transaction_schema: 'rnd' }]);
  if (colsBy['rnd.parameter']) {
    var par68 = {}; tab('rnd', 'parameter').rows.forEach(function (x) { par68[x.company_id] = true; });
    tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at && !par68[c.id]; }).forEach(function (c) {
      add('rnd', 'parameter', RND_PARAMS_.map(function (x) { return { company_id: c.id, name: x[0], unit: x[1], kind: x[2], method: x[3], status: 'active' }; }));
    });
  }
}
/** Drop 26 (step 68): the starter list of R&D test parameters [name, unit, kind, usual method]; R&D adds their own. */
var RND_PARAMS_ = [['Cell count', 'CFU/g', 'number', 'Serial dilution and plate count'], ['pH', '', 'number', 'pH meter, 1:10 suspension'], ['Moisture', '%', 'number', 'Loss on drying at 105 °C'],
  ['Particle size', 'µm', 'number', 'Sieve analysis'], ['Contamination', '', 'pass_fail', 'Plate for contaminants'], ['Active content', '%', 'number', 'As per the product method'],
  ['Viscosity', 'cP', 'number', 'Brookfield viscometer']];
/** Step 58: [tab, action or key, old [en, hi, ml], new [en, hi, ml]]. */
var RENAMED_CAPTIONS_ = [
  ['ui_action', 'verify_parties', ['Verify parties', 'पार्टी सत्यापन', 'പാർട്ടി പരിശോധന'], ['Verify', 'सत्यापन', 'പരിശോധന']],   // Drop 17.5
  ['ui_text', 'page.verify_parties', ['Verify parties', 'पार्टी सत्यापन', 'പാർട്ടി പരിശോധന'], ['Verify', 'सत्यापन', 'പരിശോധന']]
];
/** Drops 14 to 16 (step 55). settings [key, value, module]; series [document type, pattern]; ledgers [code, name, group, type, Schedule III line, setting, module, 'no' = no vouchers]. */
var DROP14_ = {
  settings: [
    ['text.capitals', 'first', 'CORE'],   // 21 Dec 2026: first letter, or all capitals (Caps.gs)
    ['parties.expired_docs', 'warn', 'CORE'],   // Drop 17.2
    ['product.code', 'full', 'CORE'], ['product.parts_off', 'none', 'CORE'],   // Drop 22 (hidden: switched by DigiTrans on the Modules page; none = no part off)
    ['parties.expiry_remind_days', '30', 'CORE'],
    ['parties.expiry_exception_levels', 'L1,L2', 'CORE'],
    ['parties.strict_ids', 'yes', 'CORE'],   // Drop 17.3 (hidden: the tests switch it off)
    ['parties.verify_checklist', 'yes', 'CORE'],
    ['parties.read_documents', 'yes', 'CORE'],
    ['pdf.footer', 'none', 'CORE'],
    ['pdf.show_bank', 'yes', 'CORE'],
    ['pdf.invoice_copies', 'original', 'CORE'],
    ['pdf.terms_sales', 'none', 'CORE'],
    ['pdf.terms_purchase', 'none', 'CORE'],
    ['rec.requisition_route', 'top', 'C7'],   // Drop 20.3
    ['review.method', 'simple', 'PRF'], ['review.self', 'yes', 'PRF'], ['review.second_level', 'yes', 'PRF'],   // Drop 20.2
    ['review.bands', '4.5:outstanding,3.5:exceeds,2.5:meets,1.5:below,0:improve', 'PRF'], ['review.increment', 'outstanding:12,exceeds:9,meets:6,below:3,improve:0', 'PRF'],
    ['pos.customer', 'none', 'POS'],
    ['pos.location', 'none', 'POS'],
    ['pos.receipt_width', '80', 'POS'],   // Drop 19.2: thermal receipt paper, 58 or 80 mm
    ['pos.credit_sales', 'no', 'POS'],   // Drop 19.9: a named customer may pay later at the counter
    ['bank.overdraw', 'warn', 'C5'],
    ['count.recount_other', 'no', 'X1'],
    ['book.online', 'no', 'APT'], ['book.days_ahead', '30', 'APT'], ['book.open_per_phone', '2', 'APT'], ['book.per_hour', '30', 'APT'], ['book.escalate_minutes', '30', 'APT'], ['book.lead_minutes', '60', 'APT'], ['book.terms', 'none', 'APT'],   // Drop 19.77: the online booking page
    ['rfq.sealed', 'yes', 'C4'], ['vendor.portal_days', '365', 'C4'], ['vendor.register_on', 'no', 'C4'], ['vendor.register_per_hour', '10', 'C4'],   // Drop 19.78: the vendor portal
    ['purchase.receive_own_order', 'no', 'C4'],   // Drop 19.31: the person who raised an order may receive its goods (small firms)   // Drop 19.23: a line sent back for a recount is counted by someone else   // Drop 19.13: a payment beyond a bank account's limit (or below nil): off, warn, block
    ['rfq.weight_delivery', '40', 'C4'], ['rfq.weight_payment', '20', 'C4'], ['rfq.weight_vendor', '40', 'C4'],   // Drop 19.11: the secondary score of quotes
    ['commission.who', 'maker', 'COM'],
    ['sla.urgent', '1/4', 'TKT'],
    ['sla.high', '2/9', 'TKT'],
    ['sla.normal', '4/27', 'TKT'],
    ['sla.low', '9/45', 'TKT'],
    ['sla.days', '1,2,3,4,5,6', 'TKT'],
    ['sla.from', '09:00', 'TKT'],
    ['sla.to', '18:00', 'TKT'],
    ['ticket.close_days', '3', 'TKT'],
    ['prod.over_pct', '10', 'PRD'],
    ['mrp.buy_days', '7', 'MRP'],
    ['gst.rule37', 'yes', 'C2'],   // Drop 17.7
    ['fleet.remind_days', '15', 'FLT'],   // Drop 21.3
    ['loan.renew_days', '30', 'LOAN'],   // Drop 21.16
    ['fund.reg_80g', 'none', 'FUND'],   // Drop 21.18: the 80G registration number printed on receipts
    ['gst.rule37_interest_pct', '18', 'C2'],   // Drop 17.12: section 50(3)
    ['msme.bank_rate', '5.75', 'C4'],   // Drop 19.83: the RBI bank rate; check it
    ['gst.reverse_on_loss', 'yes', 'C2'],
    ['quick.spot_cap', '5000', 'C4'], ['quick.emergency_cap', '50000', 'C4'], ['quick.company_pays_above', '10000', 'C4'], ['quick.per_person_limit', '2', 'C4'],   // Drop 23: spot and emergency purchases
    ['quick.period_days', '30', 'C4'], ['quick.bill_hours', '24', 'C4'], ['quick.review_days', '7', 'C4'], ['quick.vendor_after', '3', 'C4'], ['quick.vendor_days', '90', 'C4'],
    ['purchase.self_approve_levels', 'L1', 'C4'],   // Drop 24: whose purchase orders are approved as sent (and cancelled at once)
    ['quick.kinds', 'repair,gift,safety,other', 'C4'], ['quick.no_approver_levels', 'L1,L2', 'C4'], ['quick.refused_kinds', 'fuel,ev_charging', 'C4'],
    ['gst.loss_reasons', 'damaged,expired,lost,theft,write_off,sample,count_correction', 'C2'],
  ],
  series: [
    ['contract', 'CT/{FY}/####'],
    ['ticket', 'TK/{FY}/####'],
    ['service_job', 'SJ/{FY}/####'],
    ['work_order', 'WO/{FY}/####'],
    ['rental', 'RNT/{FY}/####'],   // Drop 21.1
    ['trip', 'TRP/{FY}/####'],   // Drop 21.3
    ['warehouse_inward', 'WIN/{FY}/####'],   // Drop 21.4
    ['warehouse_outward', 'WOT/{FY}/####'],
    ['kitchen_order', 'KOT/{FY}/####'],   // Drop 21.5
    ['booking', 'BKG/{FY}/####'],   // Drop 21.6
    ['appointment', 'APT/{FY}/####'],   // Drop 21.7
    ['patient_visit', 'PV/{FY}/####'],   // Drop 21.8
    ['enrolment', 'ENR/{FY}/####'],   // Drop 21.9
    ['event', 'EVT/{FY}/####'],   // Drop 21.10
    ['membership', 'MEM/{FY}/####'],   // Drop 21.11
    ['online_order', 'ONL/{FY}/####'],   // Drop 21.14
    ['settlement', 'STL/{FY}/####'],   // Drop 21.15
    ['lease', 'LSE/{FY}/####'],   // Drop 21.17
    ['donation', 'DON/{FY}/####'],   // Drop 21.18
    ['crop_cycle', 'CYC/{FY}/####'],   // Drop 21.19
    ['weighing', 'WT/{FY}/####'],   // Drop 21.20
    ['vendor_refund', 'VRF/{FY}/####'],   // Drop 19.69
    ['quick_purchase', 'QP/{FY}/####'],   // Drop 23
    ['transfer_invoice', 'TI/{FY}/####'],   // Drop 17.7
    ['rnd_project', 'RDP/{FY}/####'],   // Drop 26
    ['rnd_trial', 'RDT/{FY}/####'],
  ],
  ledgers: [
    ['2478', 'Owed to employees for purchases', 'Current liabilities', 'general', 'other_current_liabilities', 'ledger.employee_purchases', 'C4', 'no'],   // Drop 23: spot and emergency purchases paid by an employee
    ['5996', 'Interest on late payments to MSME suppliers', 'Indirect expenses', 'general', '', 'ledger.msme_interest', 'C4'],   // Drop 19.83 (not deductible: MSMED Act section 23)
    ['2488', 'Interest payable to MSME suppliers', 'Current liabilities', 'general', 'other_current_liabilities', 'ledger.msme_interest_payable', 'C4'],
    ['4965', 'Donations received', 'Indirect income', 'general', '', 'ledger.donations', 'FUND'],   // Drop 21.18
    ['2496', 'Restricted funds and grants received', 'Current liabilities', 'general', 'other_current_liabilities', 'ledger.restricted_funds', 'FUND'],
    ['5345', 'Marketplace commission and fees', 'Indirect expenses', 'general', '', 'ledger.marketplace_fees', 'MKP'],   // Drop 21.15
    ['1496', 'TCS collected by marketplaces', 'Current assets', 'general', 'other_current_assets', 'ledger.tcs_collected', 'MKP'],
    ['5340', 'Vehicle running expenses', 'Direct expenses', 'general', '', 'ledger.vehicle_running', 'FLT'],   // Drop 21.3
    ['5435', 'Staff awards and incentives', 'Indirect expenses', 'general', 'employee_benefits', 'ledger.staff_awards', 'PRF'],   // Drop 20.7
    ['5975', 'Counter cash short or over', 'Indirect expenses', 'general', '', 'ledger.pos_difference', 'POS'],
    ['5985', 'Sales commission', 'Indirect expenses', 'general', '', 'ledger.commission', 'COM'],
    ['2485', 'Commission payable', 'Current liabilities', 'general', 'other_current_liabilities', 'ledger.commission_payable', 'COM'],
    ['5245', 'Warranty and free service', 'Direct expenses', 'general', '', 'ledger.warranty', 'SVC'],
    ['1466', 'Work in progress', 'Stock in hand', 'general', 'inventories', 'ledger.wip', 'PRD', 'no'],
    ['5230', 'Production costs absorbed', 'Direct expenses', 'general', '', 'ledger.production_absorbed', 'PRD'],
    ['5235', 'Production differences', 'Direct expenses', 'general', '', 'ledger.production_variance', 'PRD'],
    ['1497', 'Input GST held back (180 days)', 'Current assets', 'general', 'other_current_assets', 'ledger.itc_held', 'C2', 'no'],   // Drop 17.7
    ['2465', 'Provision for gratuity', 'Current liabilities', 'general', 'lt_provisions', 'ledger.gratuity_liability', 'C8', 'no'],
    ['2475', 'Provision for leave encashment', 'Current liabilities', 'general', 'st_provisions', 'ledger.leave_liability', 'C8', 'no'],   // Drop 17.10
    ['5425', 'Leave encashment', 'Indirect expenses', 'general', 'employee_benefits', 'ledger.leave_encash', 'C8'],
  ]
};
/** Drop 12.5 (step 52): [scheme, from, to, %, valid from, valid to]. */
var DROP125_SLABS_ = (function () {
  var out = [], set = function (scheme, from, to, list) { list.forEach(function (s, i) { out.push([scheme, s[0], i + 1 < list.length ? list[i + 1][0] : '', s[1], from, to]); }); };
  set('tax_new', '2024-04-01', '2025-03-31', [[0, 0], [300000, 5], [700000, 10], [1000000, 15], [1200000, 20], [1500000, 30]]);
  set('tax_new', '2023-04-01', '2024-03-31', [[0, 0], [300000, 5], [600000, 10], [900000, 15], [1200000, 20], [1500000, 30]]);
  set('tax_old', '2023-04-01', '2025-03-31', [[0, 0], [250000, 5], [500000, 20], [1000000, 30]]);
  return out;
})();
/** Drop 11.4 (step 51): [code, name, group, ledger type, Schedule III line, setting]. */
var DROP114_LEDGERS_ = [['1485', 'Exchange difference not yet realised', 'Current assets', 'general', 'other_current_assets', 'ledger.fx_reval'], ['4985', 'Exchange gain', 'Indirect income', 'fx_gain_loss', '', 'ledger.fx_gain'], ['5994', 'Exchange loss', 'Indirect expenses', 'fx_gain_loss', '', 'ledger.fx_loss']];
/** Drop 11.3 (step 50): [code, name, group, ledger type, Schedule III line, setting]. */
var DROP113_LEDGERS_ = [['1475', 'Interest receivable', 'Current assets', 'general', 'other_current_assets', 'ledger.interest_receivable'], ['1705', 'Fixed deposits', 'Investments', 'general', '', 'ledger.inv_deposits'], ['1710', 'Mutual funds', 'Investments', 'general', '', 'ledger.inv_funds'], ['1720', 'Shares', 'Investments', 'general', '', 'ledger.inv_shares'], ['1730', 'Bonds and other investments', 'Investments', 'general', '', 'ledger.inv_other'],
  ['1740', 'Provision: current investments', 'Investments', 'general', 'current_investments', 'ledger.inv_prov_current'], ['1745', 'Provision: long-term investments', 'Investments', 'general', '', 'ledger.inv_prov_long'], ['4960', 'Interest on loans and deposits', 'Indirect income', 'general', '', 'ledger.interest_income'], ['4965', 'Loan fees received', 'Indirect income', 'general', '', 'ledger.loan_fees'], ['4970', 'Dividends received', 'Indirect income', 'general', '', 'ledger.dividend_income'], ['4980', 'Profit on sale of investments', 'Indirect income', 'general', '', 'ledger.inv_gain'],
  ['5990', 'Loss on sale of investments', 'Indirect expenses', 'general', '', 'ledger.inv_loss'], ['5992', 'Fall in value of investments', 'Indirect expenses', 'general', '', 'ledger.inv_fall'], ['5995', 'Loans written off', 'Indirect expenses', 'general', '', 'ledger.loan_written_off']];
/** Drop 11.2 (step 49): [code, name, group, ledger type, Schedule III line, setting]. */
var DROP112_LEDGERS_ = [['2480', 'Interest accrued on loans', 'Current liabilities', 'accrued_liability', 'other_current_liabilities', 'ledger.loan_accrued'], ['5955', 'Interest on loans', 'Indirect expenses', 'general', 'finance_costs', 'ledger.loan_interest'], ['5965', 'Loan charges', 'Indirect expenses', 'general', 'finance_costs', 'ledger.loan_charges']];
var DROP112_SETTINGS_ = [['loan.remind_days', '7'], ['loan.cash_limit', '20000']];
/** Drop 11.1 (step 48): how spending over a budget is treated. */
var DROP111_SETTINGS_ = [['budget.check', 'warn'], ['budget.basis', 'whole_year'], ['budget.tolerance_pct', '0'], ['budget.alert_pct', '80']];
/** Drop 10.9 (step 47): what the scrutiny looks for. */
var DROP109_SETTINGS_ = [['audit.late_days', '7'], ['audit.round_of', '10000'], ['audit.cash_paid', '10000'], ['audit.cash_received', '200000'], ['audit.proof_above', '5000']];
/** Drop 10.8 (step 46): [code, name, group, ledger type, Schedule III line, setting]. */
var DROP108_LEDGERS_ = [['1455', 'Prepaid expenses', 'Current assets', 'prepaid', 'other_current_assets', 'ledger.prepaid'], ['1305', 'Provision for stock written down', 'Stock in hand', 'general', 'inventories', 'ledger.stock_provision'],
  ['2490', 'Expenses payable (accrued)', 'Current liabilities', 'accrued_liability', 'other_current_liabilities', 'ledger.accrued'], ['3900', 'Retained earnings', 'Capital and opening balances', 'general', 'other_equity', 'ledger.reserves'],
  ['5240', 'Stock written down to what it would fetch', 'Direct expenses', 'general', 'materials_consumed', 'ledger.stock_writedown']];
/** Drop 10.7 (step 45): [code, name, group, Schedule III line, setting]. */
var DROP107_LEDGERS_ = [['1510', 'Capital work in progress', 'Fixed assets', 'cwip', 'ledger.cwip'], ['5980', 'Depreciation', 'Indirect expenses', 'depreciation', 'ledger.depreciation'],
  ['4950', 'Profit on sale of fixed assets', 'Indirect income', '', 'ledger.asset_gain'], ['5970', 'Loss on sale of fixed assets', 'Indirect expenses', '', 'ledger.asset_loss']];
/** Income-tax blocks [key, name, rate %]: starting rates, to be confirmed by the CA. */
var DROP107_BLOCKS_ = [['bld', 'Buildings 10%', 10], ['furn', 'Furniture and fittings 10%', 10], ['plant', 'Plant and machinery 15%', 15], ['comp', 'Computers and software 40%', 40], ['intan', 'Intangible assets 25%', 25]];
/** Asset classes [code, name, method, useful life in months (Schedule II), residual %, block, intangible]. */
var DROP107_CLASSES_ = [['1520', 'Land', 'no_dep', 0, 0, ''], ['1530', 'Buildings', 'slm', 360, 5, 'bld'], ['1540', 'Plant and machinery', 'slm', 180, 5, 'plant'], ['1550', 'Electrical installations', 'slm', 120, 5, 'furn'],
  ['1560', 'Furniture and fittings', 'slm', 120, 5, 'furn'], ['1570', 'Office equipment', 'slm', 60, 5, 'plant'], ['1580', 'Computers', 'slm', 36, 5, 'comp'], ['1590', 'Vehicles', 'slm', 96, 5, 'plant'], ['1610', 'Software', 'slm', 60, 0, 'comp', true]];
/** Drop 10.6 (step 44): TDS kept back from us, TCS to pay, interest, and the settings. */
var DROP106_LEDGERS_ = [['1495', 'TDS kept back by customers', 'Current assets', 'ledger.tds_receivable', 'general'], ['2155', 'TCS payable', 'Duties and taxes', 'ledger.tcs_payable', 'tax'], ['5960', 'Interest and fees on TDS', 'Indirect expenses', 'ledger.tds_interest', 'general']];
var DROP106_SETTINGS_ = [['tcs.enabled', 'no'], ['tds.interest_pct', '1.5'], ['tcs.interest_pct', '1']];
/** Drop 10.5 (step 43): the electronic cash ledger, interest and late fees, and the GST settings. */
var DROP105_LEDGERS_ = [['1490', 'GST cash ledger', 'Current assets', 'ledger.gst_cash'], ['5950', 'GST interest and late fees', 'Indirect expenses', 'ledger.gst_interest']];
var DROP105_SETTINGS_ = [['gst.itc_2b_only', 'yes'], ['gst.match_tolerance', '1'], ['gst.b2cl_limit', '100000'], ['gst.einvoice', 'no'], ['gst.eway_limit', '50000']];
/** Drop 10.4 (step 42): interest ledgers, the PDC series and the matching settings. */
var DROP104_LEDGERS_ = [['4940', 'Interest received', 'Indirect income', 'ledger.bank_interest', ''], ['5940', 'Interest paid to banks', 'Indirect expenses', 'ledger.bank_interest_paid', 'finance_costs']];
var DROP104_SETTINGS_ = [['bank.match_days', '3'], ['bank.match_ref_days', '90'], ['cheque.stale_days', '90']];
/** Drop 10.2.1 ledgers: [code, name, group, type]. */
var DROP1021_LEDGERS_ = [['2470', 'Expense claims payable', 'Current liabilities', 'employee_payable'], ['5500', 'Travelling and conveyance', 'Indirect expenses', 'general'],
  ['5510', 'Staff welfare', 'Indirect expenses', 'general'], ['5520', 'Telephone and internet', 'Indirect expenses', 'general'], ['5530', 'General expenses', 'Indirect expenses', 'general']];
var DROP1021_SETTINGS_ = [['claim.route', 'line_accounts'], ['claim.km_rate', '5'], ['claim.bill_above', '200'], ['claim.days_limit', '60']];
/** Drop 10.1 number series: [document type, pattern]. */
var DROP101_SERIES_ = [['journal_voucher', 'MJ/{FY}/####'], ['contra_voucher', 'CT/{FY}/####'], ['payment_voucher', 'BP/{FY}/####'], ['receipt_voucher', 'BR/{FY}/####'], ['expense_bill', 'EB/{FY}/####'], ['opening_balance', 'OB/{FY}/####']];
/** Drop 10.1: the Schedule III line of each seeded ledger group. */
function dtGroupLine101_(name) { return DROP101_GROUP_LINE_[Object.keys(DROP101_GROUP_LINE_).filter(function (k) { return dtLow_(k) === dtLow_(name); })[0]]; }
var DROP101_GROUP_LINE_ = { 'Current assets': 'other_current_assets', 'Sundry debtors': 'trade_receivables', 'Cash and bank': 'cash_bank', 'Stock in hand': 'inventories',
  'Fixed assets': 'ppe', 'Current liabilities': 'other_current_liabilities', 'Duties and taxes': 'other_current_liabilities', 'Capital and opening balances': 'other_equity',
  'Sales accounts': 'revenue_operations', 'Indirect income': 'other_income', 'Direct expenses': 'materials_consumed', 'Indirect expenses': 'other_expenses' };
/** Drop 10.1: ledger types a voucher may post to (the others are kept by the documents that post there). */
var DROP101_MANUAL_TYPES_ = ['general', 'bank', 'cash', 'round_off', 'prepaid', 'accrued_liability', 'suspense', 'drawings', 'loan', 'member_capital', 'member_current', 'fx_gain_loss'];
/** Drop 10.1: a ledger's own Schedule III line where its group's would be wrong (blank = the group's). */
function dtSch3ForLedger_(l) {
  var byType = { receivable_control: 'trade_receivables', payable_control: 'trade_payables', grni: 'trade_payables', stock: 'inventories', bank: 'cash_bank', cash: 'cash_bank',
    customer_advance: 'other_current_liabilities', customer_deposit: 'other_current_liabilities', vendor_advance: 'st_loans_advances', employee_advance: 'st_loans_advances',
    fixed_asset: 'ppe', accumulated_depreciation: 'ppe', employee_payable: 'other_current_liabilities', prepaid: 'other_current_assets', accrued_liability: 'other_current_liabilities' };
  if (byType[l.ledger_type]) return byType[l.ledger_type];
  var n = String(l.name || ''), c = String(l.code || '');
  if (c.charAt(0) === '5' || c.charAt(0) === '6') {
    if (/salar|wage|bonus|gratuity|provident|\bpf\b|\besi\b|staff|employee|overtime|leave encash/i.test(n)) return 'employee_benefits';
    if (/interest/i.test(n)) return 'finance_costs';
    if (/depreciation|amortis/i.test(n)) return 'depreciation';
  }
  return '';
}
/** Drop 9.6 settings: [key, value, module]. */
var DROP96_SETTINGS_ = [['stores.daily_report', 'no', 'X1'], ['stores.report_roles', 'STORE_MGR,OWNER', 'X1'], ['stock.slow_days', '90', 'X1'], ['stock.non_moving_days', '180', 'X1']];
/** Drop 8.6.2: [code, name, group, ledger type, setting]. */
var DROP862_LEDGERS_ = [
  ['1470', 'Due from group companies', 'Current assets', 'general', 'ledger.group_receivable'],
  ['2450', 'Due to group companies', 'Current liabilities', 'general', 'ledger.group_payable'],
  ['2460', 'Gratuity payable (taken over)', 'Current liabilities', 'general', 'ledger.gratuity_provision']
];
var DROP862_TEMPLATES_ = [
  ['TRANSFER_LETTER', 'Transfer letter', '{{LETTER_DATE}}\n\nDear {{EMPLOYEE_NAME}} ({{EMPLOYEE_CODE}}),\n\nWith your agreement, you are transferred from {{COMPANY}} to {{TO_COMPANY}}, a company of our group. Your last working day with {{COMPANY}} is {{LAST_DAY}} and you join {{TO_COMPANY}} on {{JOIN_DAY}}.\n\n{{TERMS}}\n\nYour sign-in to DigiTrans stays the same.\n\nYours sincerely,\n\n{{SIGNATORY_NAME}}\n{{SIGNATORY_TITLE}}']
];
/** Drop 9.5 settings: [key, value, module]. */
var DROP95_SETTINGS_ = [['pick.required', 'no', 'X1'], ['pick.scan', 'none', 'X1'], ['pack.required', 'no', 'X1'], ['capacity.check', 'advise', 'X1']];
/** Drop 9.4 settings: [key, value, module]. */
var DROP94_SETTINGS_ = [['count.blind', 'yes', 'X1'], ['count.freeze_full', 'yes', 'X1'], ['count.recount_above_pct', '5', 'X1'], ['count.abc_a_pct', '80', 'X1'], ['count.abc_b_pct', '95', 'X1'],
  ['count.days_a', '30', 'X1'], ['count.days_b', '90', 'X1'], ['count.days_c', '180', 'X1'], ['count.cycle_per_day', '20', 'X1']];
/** Drop 9.3 settings: [key, value, module]. */
var DROP93_SETTINGS_ = [['storage.params', 'temperature,humidity,class,hazard,odour,allergens,keep_away,light,cold_chain,pests,stacking', 'X1'], ['storage.check', 'advise', 'X1'], ['storage.hold_on_breach', 'no', 'X1']];
/** Drop 9.2 settings: [key, value, module]. */
var DROP92_SETTINGS_ = [['batch.fefo_strict', 'no', 'X1'], ['batch.expiry_warn_days', '30', 'X1'], ['batch.quarantine_on_receipt', 'no', 'X1']];
/** Drop 9.1 settings: [key, value, module]. */
var DROP91_SETTINGS_ = [['stock.early_warning_pct', '0', 'X1'], ['stock.adjust_approval_above', '0', 'X1'], ['transfer.eway_limit', '50000', 'X1'], ['transfer.cross_gstin', 'refuse', 'X1']];
/** Drop 8.5: [code, name, group, type, group if the first is missing, setting]. */
var DROP85_LEDGERS_ = [
  ['5430', 'Gratuity', 'Indirect expenses', 'general', 'Direct expenses', 'ledger.gratuity'],
  ['5440', 'Bonus to employees', 'Indirect expenses', 'general', 'Direct expenses', 'ledger.bonus'],
  ['5450', 'Notice pay and separation compensation', 'Indirect expenses', 'general', 'Direct expenses', 'ledger.separation_pay'],
  ['4920', 'Notice pay recovered', 'Indirect income', 'general', 'Indirect income', 'ledger.notice_recovery']
];
/** Drop 8.5 settings: [key, value, module]. Gratuity under the Code on Social Security (ceiling and tax-free limit ₹20 lakh), bonus under
 *  the Code on Wages (eligible up to ₹21,000 a month, worked on up to ₹7,000, 8.33 % to 20 %; switched off until the company says it applies). */
var DROP85_SETTINGS_ = [['exit.notice_days', '30', 'C7'], ['exit.settle_working_days', '2', 'C7'], ['exit.notice_day_basis', '30', 'C7'],
  ['pay.gratuity_years', '5', 'C8'], ['pay.gratuity_fixed_term_years', '1', 'C8'], ['pay.gratuity_ceiling', '2000000', 'C8'], ['pay.gratuity_tax_exempt', '2000000', 'C8'],
  ['pay.leave_encash_exempt', '2500000', 'C8'], ['pay.retrenchment_tax_exempt', '500000', 'C8'], ['pay.bonus_applies', 'no', 'C8'], ['pay.bonus_pct', '8.33', 'C8'],
  ['pay.bonus_eligible_wages', '21000', 'C8'], ['pay.bonus_calc_ceiling', '7000', 'C8'], ['pay.bonus_min_wage_monthly', '0', 'C8'], ['pay.bonus_min_days', '30', 'C8']];
var DROP85_REASONS_ = [['better_job', 'A better job elsewhere'], ['pay', 'Pay and benefits'], ['growth', 'Growth and learning'], ['relocation', 'Moving to another place'],
  ['studies', 'Higher studies'], ['family', 'Family or personal reasons'], ['health', 'Health'], ['work_environment', 'Work environment or manager'], ['retirement', 'Retirement'],
  ['contract_end', 'Contract ended'], ['performance', 'Performance'], ['misconduct', 'Misconduct'], ['redundancy', 'Role no longer needed'], ['other', 'Other']];
/** Drop 20.7: the experience letter as first seeded; step 60 brings a template still worded so up to the one with {{RECOGNITION}}. */
var EXP_LETTER_OLD_ = '{{LETTER_DATE}}\n\nTO WHOM IT MAY CONCERN\n\nThis is to certify that {{EMPLOYEE_NAME}} worked with {{COMPANY}} from {{JOIN_DATE}} to {{LAST_DAY}}, last as {{POSITION}} in {{DEPARTMENT}}.\n\nWe wish them every success.\n\n{{SIGNATORY_NAME}}\n{{SIGNATORY_TITLE}}';
var DROP85_TEMPLATES_ = [
  ['RELIEVING_LETTER', 'Relieving letter', '{{LETTER_DATE}}\n\nDear {{EMPLOYEE_NAME}} ({{EMPLOYEE_CODE}}),\n\nThis is to confirm that you have been relieved of your duties as {{POSITION}} in {{DEPARTMENT}} at {{COMPANY}} at the close of work on {{LAST_DAY}}. Your full and final settlement has been paid and there are no dues between us.\n\nWe thank you for your service and wish you well.\n\nYours sincerely,\n\n{{SIGNATORY_NAME}}\n{{SIGNATORY_TITLE}}'],
  ['EXPERIENCE_LETTER', 'Experience letter', '{{LETTER_DATE}}\n\nTO WHOM IT MAY CONCERN\n\nThis is to certify that {{EMPLOYEE_NAME}} worked with {{COMPANY}} from {{JOIN_DATE}} to {{LAST_DAY}}, last as {{POSITION}} in {{DEPARTMENT}}.\n\n{{RECOGNITION}}\n\nWe wish them every success.\n\n{{SIGNATORY_NAME}}\n{{SIGNATORY_TITLE}}']
];
/** Drop 8.4: the HRMS's rejection reasons. */
var DROP84_REJECTIONS_ = [['experience', 'Not enough relevant experience'], ['salary', 'Salary expectation does not match'], ['assessment', 'Did not clear the assessment'],
  ['withdrew', 'Candidate withdrew'], ['filled', 'Position filled'], ['fit', 'Not a fit for the role'], ['reference', 'Did not clear the reference check'],
  ['no_response', 'No response from the candidate'], ['no_show', 'Did not attend the interview'], ['line_manager', 'Turned down by the line manager'], ['other', 'Other']];
/** Drop 8.4: the onboarding list (HRMS ONBOARDING_TEMPLATE): [category, task, required, owner]. */
var DROP84_ONBOARDING_ = [
  ['documents', 'Aadhaar card copy', true, 'hr'], ['documents', 'PAN card copy', true, 'hr'], ['documents', 'Bank account proof (cancelled cheque or passbook)', true, 'hr'],
  ['documents', 'Educational certificates', true, 'hr'], ['documents', 'Relieving letter from the previous employer', false, 'hr'], ['documents', 'Passport-size photographs', true, 'hr'],
  ['documents', 'Signed offer acceptance', true, 'hr'], ['statutory', 'UAN / PF details collected', true, 'hr'], ['statutory', 'ESI enrolment (if applicable)', false, 'hr'],
  ['statutory', 'Nominee and emergency contact details', true, 'hr'], ['statutory', 'Bank account verified by a second person', true, 'accounts'],
  ['it', 'Email account created', false, 'it'], ['it', 'App sign-in given', false, 'hr'], ['workplace', 'Workstation or work area assigned', false, 'admin'],
  ['workplace', 'Uniform issued (if applicable)', false, 'admin'], ['workplace', 'Company assets issued and recorded', false, 'admin'], ['induction', 'Buddy assigned', false, 'line_manager'],
  ['induction', 'Safety and workplace induction completed', true, 'line_manager'], ['induction', 'Work rule, shift and attendance set', true, 'hr']
];
/** Drop 8.4: message templates. Candidate messages are prepared as WhatsApp click-to-chat links; nothing is sent by the system. */
var DROP84_TEMPLATES_ = [
  ['APPLICATION_RECEIVED', 'Application received', 'candidate', 'Hi {{CANDIDATE_NAME}}, thank you for applying for {{POSITION}} at {{COMPANY}}. We have received your application and will review it shortly. You can see where it stands here: {{PORTAL_LINK}}'],
  ['SHORTLISTED', 'Moved to the next stage', 'candidate', 'Hi {{CANDIDATE_NAME}}, good news: your application for {{POSITION}} has moved to the next stage. Our team will call you shortly; please keep your phone handy.'],
  ['INTERVIEW_SCHEDULED', 'Interview scheduled', 'candidate', 'Hi {{CANDIDATE_NAME}}, your interview for {{POSITION}} at {{COMPANY}} is on {{INTERVIEW_DATE}} at {{INTERVIEW_TIME}} ({{INTERVIEW_MODE}}). {{INTERVIEW_VENUE}} Please confirm that you can come.'],
  ['INTERVIEWER_ASSIGNED', 'To the interviewer', 'interviewer', 'Hi {{INTERVIEWER_NAME}}, please interview {{CANDIDATE_NAME}} for {{POSITION}} on {{INTERVIEW_DATE}} at {{INTERVIEW_TIME}}. {{INTERVIEWER_LINK}}'],
  ['REGRET', 'Not selected', 'candidate', 'Hi {{CANDIDATE_NAME}}, thank you for your interest in {{POSITION}} at {{COMPANY}} and for the time you gave us. After careful thought we will not be going ahead with your application this time. We wish you the very best.'],
  ['OFFER_SENT', 'Offer sent', 'candidate', 'Hi {{CANDIDATE_NAME}}, congratulations! We are pleased to offer you the position of {{POSITION}} at {{COMPANY}}. See the offer letter and reply here: {{PORTAL_LINK}} (valid until {{EXPIRY_DATE}}).'],
  ['OFFER_ACCEPTED', 'Offer accepted', 'candidate', 'Hi {{CANDIDATE_NAME}}, thank you for accepting our offer for {{POSITION}}. We look forward to you joining us on {{JOINING_DATE}}. HR will be in touch about your first day. Welcome to {{COMPANY}}!'],
  ['OFFER_DECLINED', 'Offer declined', 'candidate', 'Hi {{CANDIDATE_NAME}}, thank you for letting us know. We appreciate you considering {{COMPANY}} and wish you the very best ahead.'],
  ['OFFER_LETTER', 'Offer letter', 'letter', '{{OFFER_DATE}}\n\nDear {{CANDIDATE_NAME}},\n\nWe are pleased to offer you the position of {{POSITION}} in {{DEPARTMENT}} at {{COMPANY}}, on {{EMPLOYMENT_TYPE}} terms, from {{JOINING_DATE}}.\n\nYour cost to the company will be {{CTC_ANNUAL}} a year ({{CTC_MONTHLY}} a month), made up as set out below. The take-home shown is an estimate: income tax depends on your own declarations.\n\n{{SALARY_TABLE}}\n\nProbation: {{PROBATION}}. Notice period: {{NOTICE}}. Your work, hours, leave and other terms follow the company\'s rules and the law in force.\n\nPlease accept this offer by {{EXPIRY_DATE}}.\n\nYours sincerely,\n\n{{SIGNATORY_NAME}}\n{{SIGNATORY_TITLE}}']
];
/** Drop 8.4 settings. */
var DROP84_SETTINGS_ = [['rec.cooling_months', '6'], ['rec.portal_days', '90'], ['rec.offer_days', '7'], ['rec.external_days', '30'], ['rec.offer_approval', 'above_range'],
  ['rec.criteria', 'Relevant experience|Role knowledge|Communication|Attitude and fit|Reliability'], ['rec.gratuity_in_ctc', 'yes'], ['rec.retention_months', '6'],
  ['rec.signatory_name', ''], ['rec.signatory_title', ''], ['rec.app_url', '']];
/** Drop 8.3: [code, name, group, type, group if the first is missing, setting]. */
var DROP83_LEDGERS_ = [
  ['5400', 'Salaries and wages', 'Indirect expenses', 'general', 'Direct expenses', 'ledger.salaries'],
  ['5410', 'Employer contribution to PF and pension', 'Indirect expenses', 'general', 'Direct expenses', 'ledger.employer_pf'],
  ['5420', 'Employer contribution to ESI', 'Indirect expenses', 'general', 'Direct expenses', 'ledger.employer_esi'],
  ['2400', 'Salaries payable', 'Current liabilities', 'employee_payable', 'Current liabilities', 'ledger.salaries_payable'],
  ['2410', 'Provident fund payable', 'Duties and taxes', 'accrued_liability', 'Current liabilities', 'ledger.pf_payable'],
  ['2420', 'ESI payable', 'Duties and taxes', 'accrued_liability', 'Current liabilities', 'ledger.esi_payable'],
  ['2430', 'Professional tax payable', 'Duties and taxes', 'tax', 'Current liabilities', 'ledger.pt_payable'],
  ['2440', 'TDS on salaries payable', 'Duties and taxes', 'tax', 'Current liabilities', 'ledger.salary_tds_payable'],
  ['1460', 'Loans and advances to employees', 'Current assets', 'employee_advance', 'Current assets', 'ledger.employee_advances'],
  ['4910', 'Recoveries from employees', 'Indirect income', 'general', 'Indirect income', 'ledger.employee_recoveries']
];
/** Drop 8.3: [code, name, counts as wages under the Labour Codes, in the ordinary rate for overtime, order]. The Code on Wages counts all pay as
 *  wages except what it lists: house rent and conveyance allowances, bonus, overtime, commission, gratuity, employer contributions and a few others.
 *  So special, medical, night-shift and other allowances count as wages unless the company's CA advises otherwise for a particular allowance. */
var DROP83_COMPONENTS_ = [
  ['BASIC', 'Basic pay', true, true, 1], ['DA', 'Dearness allowance', true, true, 2], ['HRA', 'House rent allowance', false, false, 3],
  ['CONV', 'Conveyance allowance', false, false, 4], ['SPECIAL', 'Special allowance', true, false, 5], ['MEDICAL', 'Medical allowance', true, false, 6],
  ['NIGHT', 'Night shift allowance', true, false, 7], ['OTHER', 'Other allowance', true, false, 8]
];
/**
 * Drop 8.3: statutory rates in force on 15 Nov 2026, each with its date. [scheme, state, slab from, slab to, rate %, fixed amount, wage ceiling,
 * period, valid from, valid to, notification]. To be checked by the company's CA before the first live payroll.
 *  - PF, pension and EDLI: wage ceiling ₹15,000 until 16 Sep 2026, ₹25,000 from 17 Sep 2026 (S.O. 5109(E), Code on Social Security).
 *  - ESI: 0.75 % and 3.25 %, coverage up to ₹21,000 of wages a month (unchanged).
 *  - Kerala professional tax: half-yearly slabs revised from 1 Oct 2024; at most ₹1,250 a half-year.
 *  - Income tax: tax years 2025-26 and 2026-27 (Budget 2026 kept the slabs); new regime default.
 */
var DROP83_RATES_ = [
  ['pf_employee', '', '', '', 12, '', 15000, 'monthly', '2014-09-01', '2026-09-16', 'EPF wage ceiling ₹15,000'],
  ['pf_employee', '', '', '', 12, '', 25000, 'monthly', '2026-09-17', '', 'S.O. 5109(E) of 17 Sep 2026: ceiling ₹25,000'],
  ['pf_employer', '', '', '', 12, '', 15000, 'monthly', '2014-09-01', '2026-09-16', 'Employer share, of which the pension share below'],
  ['pf_employer', '', '', '', 12, '', 25000, 'monthly', '2026-09-17', '', 'S.O. 5109(E) of 17 Sep 2026'],
  ['eps', '', '', '', 8.33, '', 15000, 'monthly', '2014-09-01', '2026-09-16', 'Pension scheme, out of the employer share'],
  ['eps', '', '', '', 8.33, '', 25000, 'monthly', '2026-09-17', '', 'S.O. 5109(E) of 17 Sep 2026'],
  ['edli', '', '', '', 0.5, '', 15000, 'monthly', '2014-09-01', '2026-09-16', 'Deposit-linked insurance'],
  ['edli', '', '', '', 0.5, '', 25000, 'monthly', '2026-09-17', '', 'S.O. 5109(E) of 17 Sep 2026'],
  ['pf_admin', '', '', '', 0.5, '', '', 'monthly', '2018-06-01', '', 'Administration charges on the wages PF is paid on (at least ₹500 a month per establishment, paid with the challan)'],
  ['esi_employee', '', '', '', 0.75, '', 21000, 'monthly', '2019-07-01', '', 'ESI employee share; covered up to ₹21,000 of wages a month'],
  ['esi_employer', '', '', '', 3.25, '', 21000, 'monthly', '2019-07-01', '', 'ESI employer share'],
  ['pt', '32', 0, 11999, '', 0, '', 'half_yearly', '2024-10-01', '', 'Kerala professional tax (half-yearly income)'],
  ['pt', '32', 12000, 17999, '', 320, '', 'half_yearly', '2024-10-01', '', ''],
  ['pt', '32', 18000, 29999, '', 450, '', 'half_yearly', '2024-10-01', '', ''],
  ['pt', '32', 30000, 44999, '', 600, '', 'half_yearly', '2024-10-01', '', ''],
  ['pt', '32', 45000, 99999, '', 750, '', 'half_yearly', '2024-10-01', '', ''],
  ['pt', '32', 100000, 124999, '', 1000, '', 'half_yearly', '2024-10-01', '', ''],
  ['pt', '32', 125000, '', '', 1250, '', 'half_yearly', '2024-10-01', '', ''],
  ['tax_new', '', 0, 400000, 0, '', '', 'yearly', '2025-04-01', '', 'New regime (default), Finance Act 2025; unchanged for 2026-27'],
  ['tax_new', '', 400000, 800000, 5, '', '', 'yearly', '2025-04-01', '', ''],
  ['tax_new', '', 800000, 1200000, 10, '', '', 'yearly', '2025-04-01', '', ''],
  ['tax_new', '', 1200000, 1600000, 15, '', '', 'yearly', '2025-04-01', '', ''],
  ['tax_new', '', 1600000, 2000000, 20, '', '', 'yearly', '2025-04-01', '', ''],
  ['tax_new', '', 2000000, 2400000, 25, '', '', 'yearly', '2025-04-01', '', ''],
  ['tax_new', '', 2400000, '', 30, '', '', 'yearly', '2025-04-01', '', ''],
  ['tax_old', '', 0, 250000, 0, '', '', 'yearly', '2025-04-01', '', 'Old regime (individuals below 60)'],
  ['tax_old', '', 250000, 500000, 5, '', '', 'yearly', '2025-04-01', '', ''],
  ['tax_old', '', 500000, 1000000, 20, '', '', 'yearly', '2025-04-01', '', ''],
  ['tax_old', '', 1000000, '', 30, '', '', 'yearly', '2025-04-01', '', '']
];
/** Drop 8.3 settings: [key, default]. */
var DROP83_SETTINGS_ = [
  ['pay.esi_base', 'code_wages'], ['pay.due_day', '7'], ['pay.deduction_cap_pct', '50'], ['pay.variance_pct', '25'],
  ['pay.std_deduction_new', '75000'], ['pay.std_deduction_old', '50000'], ['pay.rebate_new_limit', '1200000'], ['pay.rebate_new_max', '60000'],
  ['pay.rebate_old_limit', '500000'], ['pay.rebate_old_max', '12500'], ['pay.cess_pct', '4'],
  ['pay.loan_route', 'line_hr_top'], ['pay.advance_max_months', '2'], ['pay.loan_max_amount', '0'], ['pay.loan_max_instalments', '24'],
  ['pay.subsistence_first_pct', '50'], ['pay.subsistence_after_pct', '75'], ['pay.subsistence_switch_days', '90']
];
/** Drop 8.2: the leave types every company starts with. Statutory points (Labour Codes, in force 21 Nov 2025): annual leave is one day for every 20 days
 *  worked once 180 days are worked in the calendar year, at most 30 days carried forward with the excess encashed, holidays at either end are not counted,
 *  and unused annual leave is paid on exit; maternity leave is 26 weeks. State rules on casual and sick leave differ: these are starting values. */
var DROP82_LEAVE_TYPES_ = [
  { code: 'CL', name: 'Casual leave', balance_kind: 'yearly', days_per_year: 12, credit: 'upfront', prorate_joiners: true, half_day_allowed: true, sandwich: true, forfeit_on_notice: true, year_end_excess: 'lapse', colour: '#2e7d32', sort_order: 1 },
  { code: 'SL', name: 'Sick leave', balance_kind: 'yearly', days_per_year: 12, credit: 'upfront', prorate_joiners: true, half_day_allowed: true, forfeit_on_notice: true, year_end_excess: 'lapse', document_after_days: 2, colour: '#c62828', sort_order: 2 },
  { code: 'EL', name: 'Earned leave', balance_kind: 'earned_by_work', work_days_per_day: 20, min_days_worked: 180, max_carry_forward: 30, year_end_excess: 'encash', encashable: true, colour: '#1565c0', sort_order: 3 },
  { code: 'ML', name: 'Maternity leave', balance_kind: 'none', max_days_per_request: 182, notice_rule: 'allowed', eligible_gender: 'female', colour: '#ad1457', sort_order: 4 },
  { code: 'CO', name: 'Compensatory off', balance_kind: 'granted', credit_valid_days: 60, half_day_allowed: true, forfeit_on_notice: true, colour: '#6a1b9a', sort_order: 5 },
  { code: 'LOP', name: 'Leave without pay', paid: false, balance_kind: 'none', half_day_allowed: true, sandwich: true, colour: '#616161', sort_order: 6 },
  { code: 'NPL', name: 'Notice-period leave', paid: false, balance_kind: 'none', sandwich: true, notice_rule: 'notice_leave', colour: '#ef6c00', sort_order: 7 }
];
var DROP82_SETTINGS_ = [['leave.route', 'line_hr'], ['leave.hr_own_route', 'top'], ['leave.year_start_month', '1'], ['leave.back_days', '7'], ['leave.advance_days', '0'],
  ['leave.compoff_auto', 'no'], ['leave.on_notice', 'notice_leave_only']];
/** [key, default, module] for Drop 5.2. */
var DROP52_SETTINGS_ = [
  ['purchase.inspection_by', 'inspector', 'QC'], ['purchase.gate_entry_required', 'no', 'C4'], ['purchase.short_supply_pct', '95', 'C4'],
  ['purchase.payment_mode', 'pay_here', 'C5'], ['purchase.top_tier_recommend', 'no', 'C4'],
  ['sampling.enabled', 'no', 'QC'], ['sampling.base_rate_pct', '10', 'QC'], ['sampling.new_vendor_n', '3', 'QC'], ['sampling.watch_multiplier', '2', 'QC'],
  ['sampling.failure_multiplier', '3', 'QC'], ['sampling.failure_deliveries', '5', 'QC'], ['sampling.max_gap', '10', 'QC'], ['sampling.value_above', '50000', 'QC'],
  ['sampling.value_multiplier', '1.5', 'QC'], ['sampling.capacity_week', '8', 'QC'], ['sampling.tat_days', '7', 'QC'], ['sampling.escalation_days', '10', 'QC'],
  ['sampling.escalate_to', 'GM', 'QC'], ['sampling.blind', 'yes', 'QC'], ['sampling.payment_hold', 'no', 'QC'], ['sampling.retention_days', '90', 'QC'],
  ['stock.mode', 'ledger', 'X1'], ['stock.count_open_time', '17:00', 'X1'], ['stock.count_cutoff', '18:30', 'X1'], ['stock.escalate_to', 'STORE_MGR', 'X1'],
  ['stock.usage_tolerance_pct', '40', 'X1'], ['stock.stale_days', '7', 'X1'], ['stock.second_level', 'yes', 'X1'], ['stock.auto_indent', 'off', 'X1'], ['stock.recount_day', '1', 'X1'],
  ['score.weight_otd', '20', 'C4'], ['score.weight_rejection', '15', 'C4'], ['score.weight_short', '10', 'C4'], ['score.weight_invoice', '10', 'C4'],
  ['score.weight_coa', '5', 'C4'], ['score.weight_checklist', '20', 'C4'], ['score.weight_lab', '20', 'C4'], ['score.watch_below', '70', 'C4']
];

/** Change one row during setup (version and updated_at move on; tx_id marks it as setup). */
function dtSetupUpdate_(ss, tab, cols, row, changes, ctx) {
  var sh = ss.getSheetByName(tab), header = cols.map(function (c) { return c.column; });
  var full = {}; header.forEach(function (h) { full[h] = row[h] === undefined || row[h] === null ? '' : row[h]; });
  Object.keys(changes).forEach(function (k) { full[k] = changes[k]; });
  full.version = Number(full.version || 0) + 1; full.updated_at = dtNow_(); full.updated_by = (ctx && ctx.userId) || ''; full.tx_id = 'setup';
  sh.getRange(row._row, 1, 1, header.length).setValues([header.map(function (h) { return full[h]; })]);
  Object.keys(changes).forEach(function (k) { row[k] = changes[k]; });
  if (cols[0] && cols[0].schema) { try { Store.forget(cols[0].schema + '.' + cols[0].table); } catch (e) {} }   // Drop 24.5: the change mark is renewed
}

var GST_STATES_ = [
  ['01', 'Jammu and Kashmir', true], ['02', 'Himachal Pradesh', false], ['03', 'Punjab', false], ['04', 'Chandigarh', true],
  ['05', 'Uttarakhand', false], ['06', 'Haryana', false], ['07', 'Delhi', true], ['08', 'Rajasthan', false], ['09', 'Uttar Pradesh', false],
  ['10', 'Bihar', false], ['11', 'Sikkim', false], ['12', 'Arunachal Pradesh', false], ['13', 'Nagaland', false], ['14', 'Manipur', false],
  ['15', 'Mizoram', false], ['16', 'Tripura', false], ['17', 'Meghalaya', false], ['18', 'Assam', false], ['19', 'West Bengal', false],
  ['20', 'Jharkhand', false], ['21', 'Odisha', false], ['22', 'Chhattisgarh', false], ['23', 'Madhya Pradesh', false], ['24', 'Gujarat', false],
  ['26', 'Dadra and Nagar Haveli and Daman and Diu', true], ['27', 'Maharashtra', false], ['29', 'Karnataka', false], ['30', 'Goa', false],
  ['31', 'Lakshadweep', true], ['32', 'Kerala', false], ['33', 'Tamil Nadu', false], ['34', 'Puducherry', true],
  ['35', 'Andaman and Nicobar Islands', true], ['36', 'Telangana', false], ['37', 'Andhra Pradesh', false], ['38', 'Ladakh', true],
  ['97', 'Other Territory', true]
];
/** Kinds of business a party can run (mdm.business_category). Companies can add their own. */
var BUSINESS_CATEGORIES_ = [
  ['Manufacturing', ['Food and beverages', 'Spices and plantation produce processing', 'Seafood processing', 'Textiles and garments', 'Leather and footwear',
    'Coir and coconut products', 'Wood and furniture', 'Paper, printing and packaging', 'Chemicals', 'Pharmaceuticals', 'Ayurveda and herbal products',
    'Cosmetics and personal care', 'Plastics and rubber', 'Glass, ceramics and cement', 'Building materials', 'Metals and metal products',
    'Machinery and equipment', 'Electrical and electronics', 'Automobile and auto parts', 'Gems and jewellery', 'Handicrafts', 'Other manufacturing']],
  ['Trade', ['Retail shop', 'Supermarket or department store', 'Wholesale trader', 'Distributor or stockist', 'Dealer or authorised agent', 'Importer',
    'Exporter', 'Merchant exporter', 'Commission agent', 'E-commerce seller', 'Other trade']],
  ['Agriculture and allied', ['Farming', 'Plantation (tea, coffee, rubber, spices)', 'Dairy', 'Poultry', 'Fisheries and aquaculture', 'Animal husbandry',
    'Forestry', 'Agri-inputs (seed, fertiliser, feed)', 'Agricultural co-operative']],
  ['Construction and real estate', ['Building contractor', 'Civil and infrastructure contractor', 'Real estate developer', 'Interior design and fit-out',
    'Architect or engineer', 'Electrical, plumbing and HVAC contractor']],
  ['Hospitality and travel', ['Hotel or resort', 'Restaurant or café', 'Caterer', 'Bakery or sweet shop', 'Homestay', 'Travel agency or tour operator']],
  ['Healthcare', ['Hospital', 'Clinic', 'Diagnostic laboratory', 'Pharmacy', 'Medical equipment supplier', 'Ayurveda or wellness centre']],
  ['Education', ['School', 'College or university', 'Training institute', 'Coaching centre']],
  ['Transport and logistics', ['Transporter or fleet owner', 'Courier', 'Freight forwarder', 'Customs broker', 'Warehousing', 'Shipping line or agent']],
  ['Services', ['IT and software', 'Consultancy', 'Accounting and tax practice', 'Legal practice', 'Advertising and marketing', 'Printing services',
    'Repair and maintenance', 'Security services', 'Housekeeping and facility management', 'Manpower supply', 'Event management', 'Salon and beauty',
    'Laundry', 'Photography and media', 'Rental services', 'Telecom services', 'Other services']],
  ['Finance', ['Bank', 'NBFC', 'Insurance', 'Microfinance or chit fund', 'Stock broking']],
  ['Public sector and non-profit', ['Central government', 'State government', 'Local body (panchayat, municipality)', 'Public sector undertaking', 'Defence',
    'Religious institution', 'Charitable trust or NGO', 'Co-operative society', 'Club or association']],
  ['Energy and utilities', ['Power generation', 'Solar and renewable energy', 'Fuel station', 'Gas distribution', 'Water supply']],
  ['Mining and minerals', ['Mining and quarrying', 'Granite and stone']],
  ['Individuals', ['Individual consumer', 'Professional (doctor, lawyer, chartered accountant)', 'Farmer']]
];
/** Units: [code, name, decimals, GST unit code (UQC) when it differs from the code]. Time units for services print as OTH. */
var UOMS_ = [
  ['NOS', 'Numbers', 0], ['PCS', 'Pieces', 0], ['KGS', 'Kilograms', 3], ['GMS', 'Grams', 0], ['LTR', 'Litres', 3], ['MLT', 'Millilitres', 0],
  ['MTR', 'Metres', 2], ['BOX', 'Box', 0], ['PAC', 'Packs', 0], ['SET', 'Sets', 0], ['BTL', 'Bottles', 0], ['BAG', 'Bags', 0],
  ['DOZ', 'Dozens', 0], ['OTH', 'Others', 2],
  ['MHR', 'Man-hours', 2, 'OTH'], ['MDY', 'Man-days', 2, 'OTH'], ['HRS', 'Hours', 2, 'OTH'], ['DAY', 'Days', 2, 'OTH'], ['MON', 'Months', 2, 'OTH']
];
var GST_RATES_ = [0, 0.25, 3, 5, 18, 40];
