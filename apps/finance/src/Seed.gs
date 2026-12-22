/**
 * DigiTrans Finance — starter data loaded by setupAll(). Each table is seeded only while it is empty; the set-up of the
 * company (ledgers, settings, number series, approval types, TDS and TCS codes, bank accounts, item categories, fixed-asset
 * blocks and classes) is topped up by dtUpgrade_ whenever something is missing, so a later version adds its rows the same way.
 * Every value below is the full system's seed for the modules this app keeps (root src/Seed.gs: the first install and its
 * upgrade steps), never a value of its own. Demo values in [BRACKETS] are placeholders to be replaced on the Company page.
 */
/** A table of the full system that this app leaves out (DT_LEFT_OUT in Dictionary.gs): nothing is seeded into it. */
function dtSeedLeftOut_(full) { return typeof DT_LEFT_OUT !== 'undefined' && DT_LEFT_OUT.indexOf(full) >= 0; }

function dtSeed_(fileMap, colsBy, fy, cfg, mctx) {
  var log = [];
  var ss = {};
  fileMap.forEach(function (m) { ss[m.schema + (m.fy ? '|fy' : '')] = SpreadsheetApp.openById(m.id); });
  function book(schema) { return schema === 'cfg' ? cfg : ss[schema]; }
  function empty(schema, tab) { return book(schema).getSheetByName(tab).getLastRow() <= 1; }
  var ctx = {};
  function ins(schema, tab, rows) {
    if (dtSeedLeftOut_(schema + '.' + tab)) return rows;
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
  // captions and icons added by later versions: top up the keys that are missing, never overwrite edited ones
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
  ins('mdm', 'fiscal_year', [{ name: fy, start_date: r.start, end_date: r.end, status: 'open' }]);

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
  // payment terms: the first install's four and Drop 17.5's 60, 90 and 120 days
  ins('mdm', 'payment_term', [['Immediate', 0], ['15 days', 15], ['30 days', 30], ['45 days', 45], ['60 days', 60], ['90 days', 90], ['120 days', 120]].map(function (p) {
    return { name: p[0], days: p[1], basis: 'invoice_date', msme_capped: p[1] > 0 };
  }));
  // final fix: no reason codes are seeded (the full system's are for discounts, cancellations and lost sales; nothing here reads them)

  // Ledger groups (the ledgers themselves are added by dtUpgrade_ from SA_LEDGERS_)
  if (empty('mdm', 'ledger_group')) {
    var G = {};
    SA_GROUPS_.forEach(function (g) {
      var row = { name: g[0], parent_id: g[1] ? G[g[1]].id : '', nature: g[2], sort_order: g[3], sch3_line: g[4] || '' };
      dtSetupInsert_(book('mdm'), 'ledger_group', colsBy['mdm.ledger_group'], [row], ctx); G[g[0]] = row;
    });
    log.push('Seeded mdm.ledger_group (' + SA_GROUPS_.length + ')');
  }
  // GST 2.0 (22 Sep 2025): 0, 5, 18 and 40 %, plus 3 % (gold, silver, jewellery) and 0.25 % (rough diamonds)
  ins('mdm', 'tax_code', GST_RATES_.map(function (g) {
    return { name: 'GST ' + g + '%', kind: g === 0 ? 'gst_nil' : 'gst', gst_rate: g, cess_rate: 0, valid_from: r.start };
  }));
  ins('mdm', 'price_list', [{ name: 'Standard', segment: '', tax_inclusive: false, valid_from: r.start }]);
  // the first install's alerts but credit hold, which watches customer orders (not in this app)
  ins('wf', 'alert_rule', [
    ['pending_approval', 'Approval waiting', 'wf.approval_step.due_at', 0, 'assignee', 'CORE'],
    ['edit_log_health', 'Edit-log check failed', 'wf.audit_heartbeat.chain_valid', 0, 'OW', 'CORE']
  ].map(function (a) { return { code: a[0], name: a[1], watches: a[2], lead_days: a[3], assignee_role_code: a[4], module: a[5], active: true }; }));

  // Module switches: every module of the app is on (DigiTrans switched them on when the client bought the app)
  ins('cfg', 'module_switch', modules.map(function (m) {
    return { module_code: m.code, is_on: true, changed_by: dtUser.id, changed_at: dtNow_(), reason: 'Finance' };
  }));
  dtUpgrade_(book, colsBy, ctx, src, log, mctx || { dropped: {} });
  return log;
}

/**
 * The one upgrade routine for an existing installation. Each part checks before it writes, so running setupAll again
 * changes nothing.
 */
function dtUpgrade_(book, colsBy, ctx, src, log, mctx) {
  // 18 Dec 2026 (main 7664ef0, a846f05): a tab is read once and its copy handed out again until this upgrade writes to it (add, upd) or
  // part 5 rewrites tabs, so setupAll fits in six minutes; the reads and updates are counted in setup's marks (dtSetupMark_).
  var nRead = 0, nUpd = 0, memo = {};
  function tab(schema, name) {
    if (dtSeedLeftOut_(schema + '.' + name)) return dtRowsOf_([]);
    nRead++; if (typeof dtSetupMark_ === 'function') dtSetupMark_('upgrade read ' + nRead + ' ' + schema + '.' + name + ' (updates ' + nUpd + ')');
    var k = schema + '.' + name, m = memo[k] || (memo[k] = dtReadTab_(book(schema).getSheetByName(name)));
    return { header: m.header, rows: m.rows.map(function (r) { return Object.assign({}, r); }), height: m.height, values: m.values };
  }
  // writes here go straight to the tab, so the app's cached copy of that tab is dropped (it would otherwise be served for up to 6 hours)
  function forget(full) { try { Store.forget(full); } catch (e) {} }
  function add(schema, name, rows) { delete memo[schema + '.' + name]; if (rows.length && !dtSeedLeftOut_(schema + '.' + name)) { dtSetupInsert_(book(schema), name, colsBy[schema + '.' + name], rows, ctx); log.push('Added ' + rows.length + ' to ' + schema + '.' + name); forget(schema + '.' + name); } }
  function upd(schema, name, row, changes) { delete memo[schema + '.' + name]; if (dtSeedLeftOut_(schema + '.' + name)) return; nUpd++; if (typeof dtSetupMark_ === 'function') dtSetupMark_('upgrade update ' + nUpd + ' ' + schema + '.' + name + ' (reads ' + nRead + ')'); dtSetupUpdate_(book(schema), name, colsBy[schema + '.' + name], row, changes, ctx); forget(schema + '.' + name); }

  // 1. Permissions, roles and role rights follow the dictionary exactly (system roles only)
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
      if (!x.status) ch.status = 'active';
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

  // 2. The place of supply of exports (96), units, GST rates and archive policies the code ships with, where missing;
  //    a module the app gained since the install arrives on, like the rest
  if (!tab('mdm', 'gst_state').rows.some(function (x) { return String(x.code) === '96'; })) add('mdm', 'gst_state', [{ code: '96', name: 'Foreign country', is_union_territory: false }]);
  var hasU = {}; tab('mdm', 'uom').rows.forEach(function (u) { hasU[u.code] = true; });
  add('mdm', 'uom', UOMS_.filter(function (u) { return !hasU[u[0]]; }).map(function (u) { return { code: u[0], name: u[1], decimals: u[2], gst_uqc: u[3] || u[0] }; }));
  var company = tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; })[0];
  if (!company) return;
  var fyNow = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; })
    .sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
  var haveRate = {}; tab('mdm', 'tax_code').rows.forEach(function (t) { if ((t.kind === 'gst' || t.kind === 'gst_nil') && !t.valid_to) haveRate[Number(t.gst_rate)] = true; });
  add('mdm', 'tax_code', GST_RATES_.filter(function (g) { return !haveRate[g]; }).map(function (g) {
    return { name: 'GST ' + g + '%', kind: g === 0 ? 'gst_nil' : 'gst', gst_rate: g, cess_rate: 0, valid_from: fyNow ? fyNow.start_date : new Date(2026, 3, 1) };
  }));
  var pol = {}; tab('cfg', 'archive_policy').rows.forEach(function (x) { pol[x.module_code] = true; });
  add('cfg', 'archive_policy', ARCHIVE_MODULES.filter(function (m) { return !pol[m.code]; }).map(function (m) { return { module_code: m.code, auto: m.auto, after_days: m.days }; }));
  var sw = {}; tab('cfg', 'module_switch').rows.forEach(function (x) { sw[x.module_code] = true; });
  add('cfg', 'module_switch', src('module').filter(function (m) { return !sw[m.code]; }).map(function (m) { return { module_code: m.code, is_on: true, changed_by: ctx.userId || '', changed_at: dtNow_(), reason: 'Finance' }; }));

  // 3. The first company's set-up: ledgers with the settings that name them, settings, number series, approval types with
  //    their tiers, TDS and TCS codes, bank accounts and item categories. The other group companies get them from dtGroupTopUp_.
  var groups = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id && !g.deleted_at) groups[g.name] = g.id; });   // 21 Dec 2026 (main 824243b): whatever capitals the company keeps
  var led = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led[String(l.code)] = l; });
  var newLed = SA_LEDGERS_.filter(function (l) { return !led[l[0]] && groups[l[2]]; }).map(function (l) {
    return { code: l[0], name: l[1], ledger_group_id: groups[l[2]], ledger_type: l[3], cost_centre_required: false, allow_manual_posting: !!l[5], sch3_line: l[6] || '', status: 'active' };
  });
  add('mdm', 'ledger', newLed);
  newLed.forEach(function (l) { led[l.code] = l; });
  var setNow = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) setNow[x.key] = true; });
  add('cfg', 'settings', SA_LEDGERS_.filter(function (l) { return l[4] && !setNow[l[4][0]] && led[l[0]]; })
    .map(function (l) { return { key: l[4][0], value: led[l[0]].id, module: l[4][1], locked_by_digitrans: false }; })
    .concat(SA_SETTINGS_.filter(function (s) { return !setNow[s[0]]; }).map(function (s) { return { key: s[0], value: s[1], module: s[2], locked_by_digitrans: false }; })));
  if (fyNow) {
    var ns = {}; tab('mdm', 'number_series').rows.forEach(function (n) { if (n.company_id === company.id) ns[n.document_type] = true; });
    add('mdm', 'number_series', SA_SERIES_.filter(function (n) { return !ns[n[0]]; }).map(function (n) { return { document_type: n[0], fiscal_year_id: fyNow.id, pattern: n[1], next_number: 1 }; }));
  }
  var ttHave = {}; tab('mdm', 'transaction_type').rows.forEach(function (t) { ttHave[t.code] = t; });
  var newTt = SA_APPROVALS_.filter(function (a) { return !ttHave[a.type.code]; });
  var ttRows = newTt.map(function (a) { return Object.assign({}, a.type); });   // copies: the ids dtSetupInsert_ adds stay off SA_APPROVALS_
  add('mdm', 'transaction_type', ttRows);
  add('mdm', 'authority_rule', [].concat.apply([], newTt.map(function (a) {
    var tt = ttRows[newTt.indexOf(a)];
    return (a.tiers || []).map(function (x) { return { transaction_type_id: tt.id, authority_level: x[0], limit_value: x[1], valid_from: fyNow ? fyNow.start_date : new Date(), approved_by: ctx.userId || '' }; });
  })));
  // TDS codes of the full system (Drop 5.3, relabelled under section 393 by Drop 5.3.1) and 393(1) 5(iii) interest on loans,
  // was 194A (Drop 11.2), for loans taken and given
  var tds = {}; tab('mdm', 'tax_code').rows.forEach(function (t) { if (t.kind === 'tds') tds[t.name] = true; });
  add('mdm', 'tax_code', TDS_CODES_.filter(function (t) { return !tds[t[1]]; }).map(function (t) {
    return { name: t[1], kind: 'tds', section: t[0], old_section: t[7], rate: t[3], payee_kind: t[2], threshold_single: t[4] === null ? '' : t[4], threshold_annual: t[5] === null ? '' : t[5], threshold_mode: t[6], valid_from: t[7] === '194A' ? new Date(2026, 3, 1) : new Date(2025, 3, 1) };   // the 5(iii) loan-interest code from 1 April 2026, as the full system's step 49 seeds it
  }));
  // TCS on bills (off until Accounts switches tcs.enabled on and confirms the rate): the full system's code for scrap (Drop 10.6)
  if (!tab('mdm', 'tax_code').rows.some(function (t) { return t.kind === 'tcs'; }))
    add('mdm', 'tax_code', [{ name: 'TCS 394(1) scrap 2% (was 206C(1))', kind: 'tcs', section: '394(1)', old_section: '206C(1)', rate: 2, payee_kind: 'any', valid_from: new Date(2026, 3, 1) }]);
  if (!tab('mdm', 'bank_account').rows.some(function (b) { return b.company_id === company.id; }) && led['1200'] && led['1210']) add('mdm', 'bank_account', [
    { ledger_id: led['1200'].id, account_kind: 'cash', bank_name: '', is_default_receipt: false },
    { ledger_id: led['1210'].id, account_kind: 'current', bank_name: '[BANK NAME]', is_default_receipt: true }
  ]);
  var cats = tab('mdm', 'item_category').rows.filter(function (c) { return c.company_id === company.id && !c.deleted_at; });
  add('mdm', 'item_category', SA_CATEGORIES_.filter(function (c) { return !cats.some(function (x) { return dtLow_(x.name) === dtLow_(c[0]); }); })
    .map(function (c) { return { name: c[0], parent_id: '', purchase_class: c[1], default_ledger_id: c[2] && led[c[2]] ? led[c[2]].id : '', itc_blocked: false, status: 'active' }; }));
  // Fixed assets (Drop 10.7, module X2): the income-tax blocks and the asset classes on their ledgers, once for a company with none
  if (!tab('mdm', 'it_block').rows.some(function (b) { return b.company_id === company.id; })) {
    var blk = {}; SA_FA_BLOCKS_.forEach(function (b) { var n = { name: b[1], rate: b[2], status: 'active' }; add('mdm', 'it_block', [n]); blk[b[0]] = n.id; });
    if (!tab('mdm', 'asset_class').rows.some(function (c) { return c.company_id === company.id; }))
      add('mdm', 'asset_class', SA_FA_CLASSES_.filter(function (c) { return led[c[0]]; }).map(function (c) {
        return { name: c[1], asset_ledger_id: led[c[0]].id, accum_ledger_id: c[2] === 'no_dep' ? '' : (led[String(Number(c[0]) + 5)] || {}).id || '', method: c[2], life_months: c[3] || '', residual_pct: c[2] === 'no_dep' ? '' : c[4], it_block_id: blk[c[5]] || '', status: 'active' };
      }));
  }

  // 4. One designation on the org chart for each job role, off like its role (code JR-<role>). Switching the job role
  //    on or off on the Job roles screen switches its designation with it. Reports-to follows the role's usual line.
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
    var x = roles25.filter(function (y) { return y.id === roleId; })[0], up = x && rBy25[x.reports_to_role_code], d = null;
    if (up) d = byCode25[('JR-' + up.code).slice(0, 20)] || byRole25[up.id] ||
      des25.concat(new25).filter(function (y) { return String(y.title).toLowerCase() === String(up.name).toLowerCase() || (up.code === 'OWNER' && /managing director|chief executive|owner/i.test(y.title)); })[0];
    if (!d && top25) d = top25;
    return d && d.id !== selfId ? d.id : '';
  };
  new25.forEach(function (row) { row.reports_to_designation_id = lineFor25(row.default_role_id, row.id); });
  add('mdm', 'designation', new25);
  des25.filter(function (d) { return /^JR-/.test(String(d.code || '')) && !d.reports_to_designation_id; }).forEach(function (d) {
    var id = lineFor25(d.default_role_id, d.id); if (id) upd('mdm', 'designation', d, { reports_to_designation_id: id });
  });

  // 5. Typed text starts with a capital; old rows brought in step (Caps.gs)
  if (typeof dtCapsExisting_ === 'function') { try { dtCapsExisting_(ctx, log); } catch (e) { log.push('Capital first letters: ' + e.message); } memo = {}; }

  // 6. Drop 25 (main's step 67): dashboard widget defaults for every company
  //    a row per widget per company from the registry (Dashboards.gs); a row DigiTrans tuned is left alone. The other companies
  //    are also topped up by dtGroupTopUp_; both seed from the registry, never from another company's tuning.
  if (typeof dtDashSeed_ === 'function' && colsBy['cfg.dashboard_widget']) {
    var dwRows = tab('cfg', 'dashboard_widget').rows;
    tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (c) {
      var dwUpd = 0;
      dtDashSeed_(c.id, dwRows, function (rs) { add('cfg', 'dashboard_widget', rs); }, function (r, ch) { upd('cfg', 'dashboard_widget', r, ch); dwUpd++; });
      if (dwUpd) log.push('Dashboard defaults brought in step: ' + dwUpd);
    });
  }
}

/** Ledger groups: [name, parent, nature, sort order, Schedule III line]. The first install's chart; Indirect income (Drop 6),
 *  Fixed assets (Drop 7), Loans and borrowings (Drop 11.2), Investments and Loans given (Drop 11.3). */
var SA_GROUPS_ = [
  ['Assets', null, 'asset', 1], ['Liabilities', null, 'liability', 2], ['Equity', null, 'equity', 3], ['Income', null, 'income', 4], ['Expenses', null, 'expense', 5],
  ['Current assets', 'Assets', 'asset', 11, 'other_current_assets'], ['Sundry debtors', 'Current assets', 'asset', 12, 'trade_receivables'],
  ['Cash and bank', 'Current assets', 'asset', 13, 'cash_bank'], ['Stock in hand', 'Current assets', 'asset', 14, 'inventories'],
  ['Fixed assets', 'Assets', 'asset', 15, 'ppe'], ['Investments', 'Assets', 'asset', 15, 'nc_investments'], ['Loans given', 'Assets', 'asset', 16, 'lt_loans_advances'],
  ['Current liabilities', 'Liabilities', 'liability', 21, 'other_current_liabilities'], ['Duties and taxes', 'Current liabilities', 'liability', 22, 'other_current_liabilities'],
  ['Loans and borrowings', 'Liabilities', 'liability', 23, 'lt_borrowings'],
  ['Capital and opening balances', 'Equity', 'equity', 31, 'other_equity'],
  ['Sales accounts', 'Income', 'income', 41, 'revenue_operations'], ['Indirect income', 'Income', 'income', 42, 'other_income'],
  ['Direct expenses', 'Expenses', 'expense', 51, 'materials_consumed'], ['Indirect expenses', 'Expenses', 'expense', 52, 'other_expenses']
];
/**
 * Ledgers: [code, name, group, ledger type, [setting, module] that names it, vouchers allowed, Schedule III line when not the group's].
 * The ledgers the code of this app posts to (Ledger.setting), the cash and bank accounts, the two expense ledgers the item
 * categories name, and the fixed-asset class ledgers. Each as the full system's install leaves it (vouchers allowed and the
 * Schedule III line as set by Drop 10.1 on the ledgers existing then). Where each came from in the full system: first install
 * 1100, 1200, 1210, 2100–2130, 3100, 4100, 5900; Drop 4.1 2300; Drop 5 1400–1430, 5200; Drop 5.3 2150; Drop 6 1440, 4110,
 * 4900, 5930; Drop 7 1500, 2160, 5310, 5320; Drop 8.6.2 1470, 2450 (read by consolidated accounts); Drop 10.4 4940, 5940;
 * Drop 10.5 1490, 5950; Drop 10.6 1495, 2155, 5960; Drop 10.7 1510, 1520–1615, 4950, 5970, 5980; Drop 10.8 1455, 2490, 3900;
 * Drop 11.2 2480, 5955, 5965; Drop 11.3 1475, 1705–1745, 4960, 4965, 4970, 4980, 5990, 5992, 5995; Drop 17.7 1497;
 * Drops 19.83 2488, 5996; Drop 21 (DROP14_) 1496, 5345 (MKP), 4966, 2496 (FUND; 4966 because Loan fees took 4965 first).
 */
var SA_LEDGERS_ = [
  ['1100', 'Customers (control)', 'Sundry debtors', 'receivable_control', ['ledger.receivable_control', 'C1'], false, 'trade_receivables'],
  ['1200', 'Cash in hand', 'Cash and bank', 'cash', null, true, 'cash_bank'],
  ['1210', 'Bank account', 'Cash and bank', 'bank', null, true, 'cash_bank'],
  ['1400', 'Input CGST', 'Current assets', 'tax', ['ledger.cgst_input', 'C2'], false, ''],
  ['1410', 'Input SGST', 'Current assets', 'tax', ['ledger.sgst_input', 'C2'], false, ''],
  ['1420', 'Input IGST', 'Current assets', 'tax', ['ledger.igst_input', 'C2'], false, ''],
  ['1430', 'Input cess', 'Current assets', 'tax', ['ledger.cess_input', 'C2'], false, ''],
  ['1440', 'GST paid on advances', 'Current assets', 'tax', ['ledger.gst_on_advance', 'C2'], false, ''],
  ['1455', 'Prepaid expenses', 'Current assets', 'prepaid', ['ledger.prepaid', 'C1'], true, 'other_current_assets'],
  ['1470', 'Due from group companies', 'Current assets', 'general', ['ledger.group_receivable', 'C8'], true, ''],
  ['1475', 'Interest receivable', 'Current assets', 'general', ['ledger.interest_receivable', 'C1'], true, 'other_current_assets'],
  ['1490', 'GST cash ledger', 'Current assets', 'general', ['ledger.gst_cash', 'C2'], false, ''],
  ['1495', 'TDS kept back by customers', 'Current assets', 'general', ['ledger.tds_receivable', 'C2'], false, ''],
  ['1496', 'TCS collected by marketplaces', 'Current assets', 'general', ['ledger.tcs_collected', 'MKP'], true, 'other_current_assets'],
  ['1497', 'Input GST held back (180 days)', 'Current assets', 'general', ['ledger.itc_held', 'C2'], false, 'other_current_assets'],
  ['1500', 'Capital goods bought (to be capitalised)', 'Fixed assets', 'general', ['ledger.capital_goods', 'X2'], true, 'cwip'],
  ['1510', 'Capital work in progress', 'Fixed assets', 'general', ['ledger.cwip', 'X2'], true, 'cwip'],
  ['1520', 'Land', 'Fixed assets', 'fixed_asset', null, false, ''],
  ['1530', 'Buildings', 'Fixed assets', 'fixed_asset', null, false, ''],
  ['1535', 'Depreciation: buildings', 'Fixed assets', 'accumulated_depreciation', null, false, ''],
  ['1540', 'Plant and machinery', 'Fixed assets', 'fixed_asset', null, false, ''],
  ['1545', 'Depreciation: plant and machinery', 'Fixed assets', 'accumulated_depreciation', null, false, ''],
  ['1550', 'Electrical installations', 'Fixed assets', 'fixed_asset', null, false, ''],
  ['1555', 'Depreciation: electrical installations', 'Fixed assets', 'accumulated_depreciation', null, false, ''],
  ['1560', 'Furniture and fittings', 'Fixed assets', 'fixed_asset', null, false, ''],
  ['1565', 'Depreciation: furniture and fittings', 'Fixed assets', 'accumulated_depreciation', null, false, ''],
  ['1570', 'Office equipment', 'Fixed assets', 'fixed_asset', null, false, ''],
  ['1575', 'Depreciation: office equipment', 'Fixed assets', 'accumulated_depreciation', null, false, ''],
  ['1580', 'Computers', 'Fixed assets', 'fixed_asset', null, false, ''],
  ['1585', 'Depreciation: computers', 'Fixed assets', 'accumulated_depreciation', null, false, ''],
  ['1590', 'Vehicles', 'Fixed assets', 'fixed_asset', null, false, ''],
  ['1595', 'Depreciation: vehicles', 'Fixed assets', 'accumulated_depreciation', null, false, ''],
  ['1610', 'Software', 'Fixed assets', 'fixed_asset', null, false, 'intangible_assets'],
  ['1615', 'Depreciation: software', 'Fixed assets', 'accumulated_depreciation', null, false, 'intangible_assets'],
  ['1705', 'Fixed deposits', 'Investments', 'general', ['ledger.inv_deposits', 'C1'], false, ''],
  ['1710', 'Mutual funds', 'Investments', 'general', ['ledger.inv_funds', 'C1'], false, ''],
  ['1720', 'Shares', 'Investments', 'general', ['ledger.inv_shares', 'C1'], false, ''],
  ['1730', 'Bonds and other investments', 'Investments', 'general', ['ledger.inv_other', 'C1'], false, ''],
  ['1740', 'Provision: current investments', 'Investments', 'general', ['ledger.inv_prov_current', 'C1'], false, 'current_investments'],
  ['1745', 'Provision: long-term investments', 'Investments', 'general', ['ledger.inv_prov_long', 'C1'], false, ''],
  ['2100', 'CGST payable', 'Duties and taxes', 'tax', ['ledger.cgst_output', 'C2'], false, ''],
  ['2110', 'SGST payable', 'Duties and taxes', 'tax', ['ledger.sgst_output', 'C2'], false, ''],
  ['2120', 'IGST payable', 'Duties and taxes', 'tax', ['ledger.igst_output', 'C2'], false, ''],
  ['2130', 'Cess payable', 'Duties and taxes', 'tax', ['ledger.cess_output', 'C2'], false, ''],
  ['2150', 'TDS payable', 'Duties and taxes', 'tax', ['ledger.tds_payable', 'C2'], false, ''],
  ['2155', 'TCS payable', 'Duties and taxes', 'tax', ['ledger.tcs_payable', 'C2'], false, ''],
  ['2160', 'GST payable under reverse charge', 'Duties and taxes', 'tax', ['ledger.gst_rcm_payable', 'C2'], false, ''],
  ['2300', 'Vendors (control)', 'Current liabilities', 'payable_control', ['ledger.payable_control', 'C1'], false, 'trade_payables'],
  ['2450', 'Due to group companies', 'Current liabilities', 'general', ['ledger.group_payable', 'C8'], true, ''],
  ['2480', 'Interest accrued on loans', 'Current liabilities', 'accrued_liability', ['ledger.loan_accrued', 'C1'], true, 'other_current_liabilities'],
  ['2488', 'Interest payable to MSME suppliers', 'Current liabilities', 'general', ['ledger.msme_interest_payable', 'C4'], true, 'other_current_liabilities'],
  ['2490', 'Expenses payable (accrued)', 'Current liabilities', 'accrued_liability', ['ledger.accrued', 'C1'], true, 'other_current_liabilities'],
  ['2496', 'Restricted funds and grants received', 'Current liabilities', 'general', ['ledger.restricted_funds', 'FUND'], true, 'other_current_liabilities'],
  ['3100', 'Opening balances', 'Capital and opening balances', 'general', ['ledger.opening', 'C1'], true, ''],
  ['3900', 'Retained earnings', 'Capital and opening balances', 'general', ['ledger.reserves', 'C1'], true, 'other_equity'],
  ['4100', 'Sales', 'Sales accounts', 'general', ['ledger.sales', 'C1'], true, ''],
  ['4110', 'Sales returns and allowances', 'Sales accounts', 'general', ['ledger.sales_returns', 'C3'], true, ''],
  ['4900', 'Charges recovered from customers', 'Indirect income', 'general', ['ledger.charges_recovered', 'C5'], true, ''],
  ['4940', 'Interest received', 'Indirect income', 'general', ['ledger.bank_interest', 'C5'], true, ''],
  ['4950', 'Profit on sale of fixed assets', 'Indirect income', 'general', ['ledger.asset_gain', 'X2'], true, ''],
  ['4960', 'Interest on loans and deposits', 'Indirect income', 'general', ['ledger.interest_income', 'C1'], true, ''],
  ['4965', 'Loan fees received', 'Indirect income', 'general', ['ledger.loan_fees', 'C1'], true, ''],
  ['4966', 'Donations received', 'Indirect income', 'general', ['ledger.donations', 'FUND'], true, ''],
  ['4970', 'Dividends received', 'Indirect income', 'general', ['ledger.dividend_income', 'C1'], true, ''],
  ['4980', 'Profit on sale of investments', 'Indirect income', 'general', ['ledger.inv_gain', 'C1'], true, ''],
  ['5200', 'Purchases and services', 'Direct expenses', 'general', ['ledger.purchase_expense', 'C4'], true, ''],
  ['5310', 'Consumables and stationery', 'Indirect expenses', 'general', null, true, ''],
  ['5320', 'Repairs and maintenance', 'Indirect expenses', 'general', null, true, ''],
  ['5345', 'Marketplace commission and fees', 'Indirect expenses', 'general', ['ledger.marketplace_fees', 'MKP'], true, ''],
  // The general expense ledgers the full system seeds with the expense claims (Drop 10.2.1, step 41: group Indirect expenses,
  // type general, vouchers allowed, no Schedule III line of their own). Finance leaves the claims out with HR but keeps the ledgers.
  ['5500', 'Travelling and conveyance', 'Indirect expenses', 'general', null, true, ''],
  ['5510', 'Staff welfare', 'Indirect expenses', 'general', null, true, ''],
  ['5520', 'Telephone and internet', 'Indirect expenses', 'general', null, true, ''],
  ['5530', 'General expenses', 'Indirect expenses', 'general', null, true, ''],
  ['5900', 'Round off', 'Indirect expenses', 'round_off', ['ledger.round_off', 'C1'], true, ''],
  ['5930', 'Bank charges', 'Indirect expenses', 'general', ['ledger.bank_charges', 'C5'], true, ''],
  ['5940', 'Interest paid to banks', 'Indirect expenses', 'general', ['ledger.bank_interest_paid', 'C5'], true, 'finance_costs'],
  ['5950', 'GST interest and late fees', 'Indirect expenses', 'general', ['ledger.gst_interest', 'C2'], false, ''],
  ['5955', 'Interest on loans', 'Indirect expenses', 'general', ['ledger.loan_interest', 'C1'], true, 'finance_costs'],
  ['5960', 'Interest and fees on TDS', 'Indirect expenses', 'general', ['ledger.tds_interest', 'C2'], false, ''],
  ['5965', 'Loan charges', 'Indirect expenses', 'general', ['ledger.loan_charges', 'C1'], true, 'finance_costs'],
  ['5970', 'Loss on sale of fixed assets', 'Indirect expenses', 'general', ['ledger.asset_loss', 'X2'], true, ''],
  ['5980', 'Depreciation', 'Indirect expenses', 'general', ['ledger.depreciation', 'X2'], true, 'depreciation'],
  ['5990', 'Loss on sale of investments', 'Indirect expenses', 'general', ['ledger.inv_loss', 'C1'], true, ''],
  ['5992', 'Fall in value of investments', 'Indirect expenses', 'general', ['ledger.inv_fall', 'C1'], true, ''],
  ['5995', 'Loans written off', 'Indirect expenses', 'general', ['ledger.loan_written_off', 'C1'], true, ''],
  ['5996', 'Interest on late payments to MSME suppliers', 'Indirect expenses', 'general', ['ledger.msme_interest', 'C4'], true, '']
];
/** Item categories of the first install and Drop 7, with their purchase class and default ledger: [name, purchase class, ledger code]. */
var SA_CATEGORIES_ = [['General goods', 'production', ''], ['Services', 'services', ''], ['Consumables and stationery', 'consumables', '5310'],
  ['Spares, tools and maintenance', 'maintenance', '5320'], ['Capital goods', 'capital', '1500']];
/** Drop 10.7: income-tax blocks [key, name, rate %] and asset classes [ledger code, name, method, useful life in months
 *  (Schedule II), residual %, block]; the depreciation ledger of a class is its code + 5. */
var SA_FA_BLOCKS_ = [['bld', 'Buildings 10%', 10], ['furn', 'Furniture and fittings 10%', 10], ['plant', 'Plant and machinery 15%', 15], ['comp', 'Computers and software 40%', 40], ['intan', 'Intangible assets 25%', 25]];
var SA_FA_CLASSES_ = [['1520', 'Land', 'no_dep', 0, 0, ''], ['1530', 'Buildings', 'slm', 360, 5, 'bld'], ['1540', 'Plant and machinery', 'slm', 180, 5, 'plant'], ['1550', 'Electrical installations', 'slm', 120, 5, 'furn'],
  ['1560', 'Furniture and fittings', 'slm', 120, 5, 'furn'], ['1570', 'Office equipment', 'slm', 60, 5, 'plant'], ['1580', 'Computers', 'slm', 36, 5, 'comp'], ['1590', 'Vehicles', 'slm', 96, 5, 'plant'], ['1610', 'Software', 'slm', 60, 0, 'comp']];
/** Number series: [document type, pattern]. Only the documents this app numbers (Numbers.next and the voucher kinds). */
var SA_SERIES_ = [
  ['sales_invoice', 'INV/{FY}/####'], ['receipt', 'RCT/{FY}/####'], ['journal', 'JV/{FY}/####'],   // first install
  ['payment', 'PAY/{FY}/####'],   // Drop 5
  ['credit_note', 'CN/{FY}/####'],   // Drop 6
  ['refund_voucher', 'RV/{FY}/####'],   // Drop 7
  ['journal_voucher', 'MJ/{FY}/####'], ['contra_voucher', 'CT/{FY}/####'], ['payment_voucher', 'BP/{FY}/####'], ['receipt_voucher', 'BR/{FY}/####'], ['expense_bill', 'EB/{FY}/####'], ['opening_balance', 'OB/{FY}/####'],   // Drop 10.1
  ['post_dated_cheque', 'PDC/{FY}/####'],   // Drop 10.4
  ['fixed_asset', 'FA/{FY2}/####'],   // Drop 10.7
  ['borrowing', 'LN/{FY}/####'],   // Drop 11.2
  ['investment', 'IV/{FY}/####'],   // Drop 11.3
  ['settlement', 'STL/{FY}/####'], ['donation', 'DON/{FY}/####'],   // Drop 21 (MKP, FUND)
  ['vendor_refund', 'VRF/{FY}/####']   // Drop 19.69
];
/** Approval types: the type row and, for approvals by amount, the tiers [level, up to]. */
var SA_APPROVALS_ = [
  { type: { code: 'voucher', name: 'Voucher or expense bill', kind: 'limit', category: 'financial', department_code: 'D2', source_table: 'fin.voucher', limit_unit: 'INR', self_authorise: true, response_hours: 24, budget_check: 'off', approval_fields: '["total_value"]', module: 'C1' },
    tiers: [['L3', 50000], ['L2', 200000]] },   // Drop 10.1 (above L2, the owner)
  { type: { code: 'document_waiver', name: 'Waive a party document', kind: 'decision', category: 'governance', department_code: 'D1', source_table: 'mdm.party_document', limit_unit: '', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'CORE' } },   // Drop 7.2
  { type: { code: 'document_expiry', name: 'Carry on with expired documents', kind: 'decision', category: 'governance', department_code: 'D1', source_table: 'mdm.party_doc_exception', limit_unit: '', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'CORE' } }   // Drop 17.2
];
/** Settings: [key, value, module]. Only settings the code of this app reads; ledger settings come with SA_LEDGERS_. */
var SA_SETTINGS_ = [
  // general
  ['backup.enabled', 'yes', 'CORE'], ['backup.keep_days', '14', 'CORE'], ['reminders.enabled', 'yes', 'CORE'],   // Drop 6.1
  ['approvals.remind_hours', '24', 'CORE'], ['approvals.escalate_hours', '48', 'CORE'], ['home.grouping', 'flat', 'CORE'],   // Drop 7
  ['parties.require_documents', 'yes', 'CORE'],   // Drop 7.1
  ['text.capitals', 'first', 'CORE'],   // 21 Dec 2026 (main 824243b): first letter, or all capitals (Caps.gs)
  ['parties.expired_docs', 'warn', 'CORE'], ['parties.expiry_remind_days', '30', 'CORE'], ['parties.expiry_exception_levels', 'L1,L2', 'CORE'],   // Drop 17.2
  ['parties.strict_ids', 'yes', 'CORE'], ['parties.verify_checklist', 'yes', 'CORE'], ['parties.read_documents', 'yes', 'CORE'],   // Drop 17.3
  ['pdf.footer', 'none', 'CORE'], ['pdf.show_bank', 'yes', 'CORE'], ['pdf.invoice_copies', 'original', 'CORE'], ['pdf.terms_sales', 'none', 'CORE'],   // Drop 17.1
  // GST, TDS and TCS
  ['export.under_lut', 'no', 'C2'],   // Drop 4.1
  ['tds.enabled', 'no', 'C2'],   // Drop 5.3
  ['gst.itc_2b_only', 'yes', 'C2'], ['gst.match_tolerance', '1', 'C2'], ['gst.b2cl_limit', '100000', 'C2'], ['gst.einvoice', 'no', 'C2'], ['gst.eway_limit', '50000', 'C2'],   // Drop 10.5
  ['tcs.enabled', 'no', 'C2'], ['tds.interest_pct', '1.5', 'C2'], ['tcs.interest_pct', '1', 'C2'],   // Drop 10.6
  ['gst.quarterly_from', 'none', 'C2'], ['gst.quarterly_to', 'none', 'C2'],   // Drop 12.6
  ['gst.rule37', 'yes', 'C2'],   // Drop 17.7
  ['gst.rule37_interest_pct', '18', 'C2'],   // Drop 17.12
  // bills and credit
  ['sales.prices_include_tax', 'no', 'C3'],   // first install (the direct bill)
  ['credit.check', 'enforce', 'X10'],   // first install
  ['cheque.hold_after', '2', 'X10'],   // Drop 6
  // payments
  ['cash.receipt_limit', '199999', 'C5'],   // first install (s.269ST)
  ['cash.payment_limit', '10000', 'C5'],   // Drop 5 (s.40A(3))
  ['purchase.payment_mode', 'pay_here', 'C5'],   // Drop 5.2 (the payment queue)
  ['receipts.auto_adjust', 'yes', 'C5'], ['cheque.notice_days', '30', 'C5'],   // Drop 6
  ['reminders.payables_days', '3', 'C5'], ['reminders.weekday', '1', 'C5'],   // Drop 6.1
  ['receipts.refund_voucher', 'no', 'C5'],   // Drop 7
  ['bank.match_days', '3', 'C5'], ['bank.match_ref_days', '90', 'C5'], ['cheque.stale_days', '90', 'C5'],   // Drop 10.4
  ['bank.overdraw', 'warn', 'C5'],   // Drop 19.13
  ['msme.bank_rate', '5.75', 'C4'],   // Drop 19.83 (MSME interest on late payments)
  // accounts
  ['audit.late_days', '7', 'C1'], ['audit.round_of', '10000', 'C1'], ['audit.cash_paid', '10000', 'C1'], ['audit.cash_received', '200000', 'C1'], ['audit.proof_above', '5000', 'C1'],   // Drop 10.9
  ['budget.check', 'warn', 'X7'], ['budget.basis', 'whole_year', 'X7'], ['budget.tolerance_pct', '0', 'X7'], ['budget.alert_pct', '80', 'X7'],   // Drop 11.1
  ['loan.remind_days', '7', 'C1'], ['loan.cash_limit', '20000', 'C1'],   // Drop 11.2
  ['invest.remind_days', '15', 'C1'],   // Drop 11.3
  ['loan.renew_days', '30', 'LOAN'],   // Drop 21.16
  ['fund.reg_80g', 'none', 'FUND']   // Drop 21.19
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
