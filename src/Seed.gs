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
    if (!colsBy[schema + '.' + tab]) return [];   // a table of the full system that the purchase system leaves out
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
    ['D4', 'Purchase & Stores', 'purchase'], ['D5', 'Operations', 'ops'], ['D6', 'HR & Administration', 'hr']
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
    e_invoicing_applicable: false, sign_in_secret: 'pin', default_session_timeout_minutes: 30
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

  // Number series (the purchase documents' series are added by upgrade steps 12–18; the full system also seeds sales series)
  ins('mdm', 'number_series', [['journal', 'JV/' + fy + '/'], ['approval', 'APR/' + fy + '/']]
    .map(function (n) { return { document_type: n[0], fiscal_year_id: year.id, pattern: n[1].replace(fy, '{FY}') + '####', next_number: 1 }; }));

  // Approval types and limits for purchase come with upgrade step 12 (the full system also seeds the sales discount and credit-hold types)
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
      ['email.daily_cap', '80', 'CORE'], ['ui.languages', 'en,hi,ml', 'CORE']
    ].map(function (s) { return { key: s[0], value: String(s[1]), module: s[2], locked_by_digitrans: false }; }));
  }
  ins('mdm', 'item_category', [{ name: 'General goods', parent_id: '' }, { name: 'Services', parent_id: '' }]);
  ins('mdm', 'location', [{ name: 'Main store', location_type: 'store', holds_stock: true, allow_negative: false }]);
  // (the full system also seeds the Standard price list and its alert rules here)

  // Module switches from the primary profile's defaults
  if (empty('cfg', 'module_switch')) {
    // the purchase system: every one of its modules starts on (purchase, inventory, vendors, quality, job work, payments)
    ins('cfg', 'module_switch', modules.map(function (m) {
      return { module_code: m.code, is_on: true, changed_by: dtUser.id, changed_at: dtNow_(), reason: 'Purchase Management System' };
    }));
  }
  dtUpgrade_(book, colsBy, ctx, src, log, mctx || { dropped: {} });
  return log;
}

/**
 * Upgrade steps for an existing installation. Each one checks before it writes, so running setupAll again changes nothing.
 */
function dtUpgrade_(book, colsBy, ctx, src, log, mctx) {
  // The purchase system has only part of the full dictionary: a table it leaves out reads as empty and is never written,
  // and a setting of a module it does not have is not added.
  var mods = {}; src('module').forEach(function (m) { mods[m.code] = true; });
  function here(schema, name) { return !!colsBy[schema + '.' + name]; }
  function tab(schema, name) { return here(schema, name) ? dtReadTab_(book(schema).getSheetByName(name)) : { rows: [] }; }
  // writes here go straight to the tab, so the app's cached copy of that tab is dropped (it would otherwise be served for up to 6 hours)
  function forget(full) { try { Store.forget(full); } catch (e) {} }
  function add(schema, name, rows) {
    if (!here(schema, name)) return;
    if (schema === 'cfg' && name === 'settings') rows = rows.filter(function (x) { return !x.module || mods[x.module]; });
    if (rows.length) { dtSetupInsert_(book(schema), name, colsBy[schema + '.' + name], rows, ctx); log.push('Added ' + rows.length + ' to ' + schema + '.' + name); forget(schema + '.' + name); }
  }
  function upd(schema, name, row, changes) { if (!here(schema, name)) return; dtSetupUpdate_(book(schema), name, colsBy[schema + '.' + name], row, changes, ctx); forget(schema + '.' + name); }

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
    var grp = tab('mdm', 'ledger_group').rows.filter(function (g) { return g.name === 'Current liabilities'; })[0];
    var vl = { code: '2300', name: 'Vendors (control)', ledger_group_id: grp ? grp.id : '', ledger_type: 'payable_control', cost_centre_required: false, allow_manual_posting: false };
    add('mdm', 'ledger', [vl]);
    ledgers.push(vl);
  }
  var settings = tab('cfg', 'settings').rows, hasSet = {};
  settings.forEach(function (x) { hasSet[x.key] = true; });
  var pc = ledgers.filter(function (l) { return l.ledger_type === 'payable_control'; })[0];
  var newSet = [];
  if (pc && !hasSet['ledger.payable_control']) newSet.push({ key: 'ledger.payable_control', value: pc.id, module: 'C1', locked_by_digitrans: false });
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

  // 5. (full system: customer types move to the fuller list)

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

  // 10. (full system: sales order lines get their agreed price and amount)

  // 11. Archive policies with their defaults
  if (company) {
    var pol = {}; tab('cfg', 'archive_policy').rows.forEach(function (x) { pol[x.module_code] = true; });
    add('cfg', 'archive_policy', ARCHIVE_MODULES.filter(function (m) { return !pol[m.code]; }).map(function (m) { return { module_code: m.code, auto: m.auto, after_days: m.days }; }));
  }

  // 12. Drop 5, request to pay: ledgers, settings, number series and the two approval-by-amount rules
  if (company) {
    var groups = {}; tab('mdm', 'ledger_group').rows.forEach(function (g) { groups[g.name] = g.id; });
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
      ['purchase.allowed_tracks', 'direct,standard,rfq,spot,emergency'], ['purchase.default_track', 'direct'], ['purchase.spot_min_quotes', '3'], ['purchase.rfq_min_vendors', '3'],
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
    var g15 = {}; tab('mdm', 'ledger_group').rows.forEach(function (g) { g15[g.name] = g.id; });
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
    var fy15 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    add('mdm', 'tax_code', TDS_CODES_.filter(function (t) { return !tc15[t[1]]; }).map(function (t) {
      return { name: t[1], kind: 'tds', section: t[0], rate: t[3], payee_kind: t[2], threshold_single: t[4] === null ? '' : t[4], threshold_annual: t[5] === null ? '' : t[5], threshold_mode: t[6], valid_from: new Date(2025, 3, 1) };
    }));
    if (fy15) {
      var ns15 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns15[n.document_type] = true; });
      add('mdm', 'number_series', [['debit_note', 'DN/{FY}/####'], ['landed_cost', 'LC/{FY}/####'], ['job_work_challan', 'JW/{FY}/####']].filter(function (n) { return !ns15[n[0]]; })
        .map(function (n) { return { document_type: n[0], fiscal_year_id: fy15.id, pattern: n[1], next_number: 1 }; }));
    }
  }

  // 16. (full system: Drop 6 sales returns, GST on advances, bank charges, charges recovered and credit-note numbers)

  // 17. Drop 6.1: backup and reminder settings
  if (company) {
    var set17 = {}; tab('cfg', 'settings').rows.forEach(function (x) { set17[x.key] = true; });
    add('cfg', 'settings', [['backup.enabled', 'yes', 'CORE'], ['backup.keep_days', '14', 'CORE'], ['reminders.enabled', 'yes', 'CORE'], ['reminders.payables_days', '3', 'C5'], ['reminders.weekday', '1', 'C5']]
      .filter(function (x) { return !set17[x[0]]; }).map(function (x) { return { key: x[0], value: x[1], module: x[2], locked_by_digitrans: false }; }));
  }

  // 18. Drop 7: fixed assets group; ledgers for reverse-charge GST, stock written off, consumables, repairs, freight inward and capital goods;
  //     settings for returned goods, refunds, approval reminders, the grouped home screen and freight; purchase classes; refund and freight numbers
  if (company) {
    var g18 = {}; tab('mdm', 'ledger_group').rows.forEach(function (g) { g18[g.name] = g; });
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
      ['approvals.remind_hours', '24', 'CORE'], ['approvals.escalate_hours', '48', 'CORE'], ['home.grouping', 'flat', 'CORE'], ['freight.cash_limit', '35000', 'C4']]
      .filter(function (x) { return !set18[x[0]] && x[1]; }).map(function (x) { return { key: x[0], value: String(x[1]), module: x[2], locked_by_digitrans: false }; }));
    // five purchase classes: existing top-level categories get one; the missing classes get a category each
    var cats18 = tab('mdm', 'item_category').rows.filter(function (c) { return c.company_id === company.id && !c.deleted_at; }), has18 = {};
    cats18.forEach(function (c) {
      if (c.parent_id) return;
      var cls = c.purchase_class || (c.name === 'Services' ? 'services' : 'production');
      if (!c.purchase_class) { upd('mdm', 'item_category', c, { purchase_class: cls, status: c.status || 'active' }); log.push('Item category ' + c.name + ': purchase class ' + cls); }
      has18[cls] = true;
    });
    add('mdm', 'item_category', [['Consumables and stationery', 'consumables', '5310'], ['Spares, tools and maintenance', 'maintenance', '5320'], ['Capital goods', 'capital', '1500'], ['Services', 'services', ''], ['General goods', 'production', '']]
      .filter(function (c) { return !has18[c[1]] && !cats18.some(function (x) { return x.name === c[0]; }); })
      .map(function (c) { return { name: c[0], parent_id: '', purchase_class: c[1], default_ledger_id: c[2] && led18[c[2]] ? led18[c[2]].id : '', itc_blocked: false, status: 'active' }; }));
    var fy18 = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; }).sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
    if (fy18) {
      var ns18 = {}; tab('mdm', 'number_series').rows.forEach(function (n) { ns18[n.document_type] = true; });
      add('mdm', 'number_series', [['freight_payment', 'FP/{FY}/####']].filter(function (n) { return !ns18[n[0]]; })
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
  // (full system: the HR settings of step 21, and steps 22 attendance and 23 leave)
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
  // (full system: steps 25 job-role designations, 26 payroll, 27 recruitment and 28 exit and statutory)
}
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
