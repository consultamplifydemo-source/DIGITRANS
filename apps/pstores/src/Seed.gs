/**
 * DigiTrans Purchase & Stores — starter data loaded by setupAll(). Each table is seeded only while it is empty; the set-up
 * of the company (ledgers, settings, number series, approval types, TDS codes, bank accounts, item categories) is topped
 * up by dtUpgrade_ whenever something is missing, so a later version adds its rows the same way.
 * Demo values in [BRACKETS] are placeholders to be replaced on the Company page.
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
  ins('mdm', 'payment_term', [['Immediate', 0], ['15 days', 15], ['30 days', 30], ['45 days', 45], ['60 days', 60], ['90 days', 90], ['120 days', 120]].map(function (p) {
    return { name: p[0], days: p[1], basis: 'invoice_date', msme_capped: p[1] > 0 };
  }));

  // Ledger groups (the ledgers themselves are added by dtUpgrade_ from PS_LEDGERS_)
  if (empty('mdm', 'ledger_group')) {
    var G = {};
    PS_GROUPS_.forEach(function (g) {
      var row = { name: g[0], parent_id: g[1] ? G[g[1]].id : '', nature: g[2], sort_order: g[3], sch3_line: g[4] || '' };
      dtSetupInsert_(book('mdm'), 'ledger_group', colsBy['mdm.ledger_group'], [row], ctx); G[g[0]] = row;
    });
    log.push('Seeded mdm.ledger_group (' + PS_GROUPS_.length + ')');
  }
  // GST 2.0 (22 Sep 2025): 0, 5, 18 and 40 %, plus 3 % (gold, silver, jewellery) and 0.25 % (rough diamonds)
  ins('mdm', 'tax_code', GST_RATES_.map(function (g) {
    return { name: 'GST ' + g + '%', kind: g === 0 ? 'gst_nil' : 'gst', gst_rate: g, cess_rate: 0, valid_from: r.start };
  }));
  ins('mdm', 'location', [{ name: 'Main store', location_type: 'store', holds_stock: true, allow_negative: false }]);
  ins('wf', 'alert_rule', [
    ['pending_approval', 'Approval waiting', 'wf.approval_step.due_at', 0, 'assignee', 'CORE'],
    ['edit_log_health', 'Edit-log check failed', 'wf.audit_heartbeat.chain_valid', 0, 'OW', 'CORE']
  ].map(function (a) { return { code: a[0], name: a[1], watches: a[2], lead_days: a[3], assignee_role_code: a[4], module: a[5], active: true }; }));

  // Module switches: every module of the app is on (DigiTrans switched them on when the client bought the app)
  ins('cfg', 'module_switch', modules.map(function (m) {
    return { module_code: m.code, is_on: true, changed_by: dtUser.id, changed_at: dtNow_(), reason: 'Purchase & Stores' };
  }));
  dtUpgrade_(book, colsBy, ctx, src, log, mctx || { dropped: {} });
  return log;
}

/**
 * Upgrade steps for an existing installation. Each one checks before it writes, so running setupAll again changes nothing.
 */
function dtUpgrade_(book, colsBy, ctx, src, log, mctx) {
  // 18 Dec 2026 (main 7664ef0): a tab is read once and its copy handed out again until this upgrade writes to it (add, upd) or step 5
  // rewrites tabs, so setupAll fits in six minutes; each read and update is a mark (dtSetupMark_, main a846f05)
  var nRead = 0, nUpd = 0, memo = {};
  function tab(schema, name) {
    if (dtSeedLeftOut_(schema + '.' + name)) return dtRowsOf_([]);
    nRead++; if (typeof dtSetupMark_ === 'function') dtSetupMark_('upgrade read ' + nRead + ' ' + schema + '.' + name + ' (updates ' + nUpd + ')');
    var k = schema + '.' + name, m = memo[k] || (memo[k] = dtReadTab_(book(schema).getSheetByName(name)));
    return { header: m.header, rows: m.rows.map(function (r) { return Object.assign({}, r); }), height: m.height, values: m.values };
  }
  // writes here go straight to the tab, so the app's cached copy of that tab is dropped (it would otherwise be served for up to 6 hours)
  function forget(full) { delete memo[full]; try { Store.forget(full); } catch (e) {} }
  function add(schema, name, rows) { delete memo[schema + '.' + name]; if (rows.length && !dtSeedLeftOut_(schema + '.' + name)) { dtSetupInsert_(book(schema), name, colsBy[schema + '.' + name], rows, ctx); log.push('Added ' + rows.length + ' to ' + schema + '.' + name); forget(schema + '.' + name); } }
  function upd(schema, name, row, changes) { if (dtSeedLeftOut_(schema + '.' + name)) return; delete memo[schema + '.' + name]; nUpd++; if (typeof dtSetupMark_ === 'function') dtSetupMark_('upgrade update ' + nUpd + ' ' + schema + '.' + name + ' (reads ' + nRead + ')'); dtSetupUpdate_(book(schema), name, colsBy[schema + '.' + name], row, changes, ctx); forget(schema + '.' + name); }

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

  // 2. Units, GST rates and archive policies the code ships with, where missing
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
  // a module the app gained since the install arrives on, like the rest
  var sw = {}; tab('cfg', 'module_switch').rows.forEach(function (x) { sw[x.module_code] = true; });
  add('cfg', 'module_switch', src('module').filter(function (m) { return !sw[m.code]; }).map(function (m) { return { module_code: m.code, is_on: true, changed_by: ctx.userId || '', changed_at: dtNow_(), reason: 'Purchase & Stores' }; }));

  // 3. The first company's set-up: ledgers with the settings that name them, settings, number series, approval types with
  //    their tiers, TDS codes, bank accounts and item categories. The other group companies get them from dtGroupTopUp_.
  var groups = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id && !g.deleted_at) groups[g.name] = g.id; });
  var led = {}; tab('mdm', 'ledger').rows.forEach(function (l) { if (l.company_id === company.id) led[String(l.code)] = l; });
  var newLed = PS_LEDGERS_.filter(function (l) { return !led[l[0]] && groups[l[2]]; }).map(function (l) {
    return { code: l[0], name: l[1], ledger_group_id: groups[l[2]], ledger_type: l[3], cost_centre_required: false, allow_manual_posting: !!l[5], sch3_line: l[6] || '', status: 'active' };
  });
  add('mdm', 'ledger', newLed);
  newLed.forEach(function (l) { led[l.code] = l; });
  var setNow = {}; tab('cfg', 'settings').rows.forEach(function (x) { if (x.company_id === company.id) setNow[x.key] = true; });
  add('cfg', 'settings', PS_LEDGERS_.filter(function (l) { return l[4] && !setNow[l[4][0]] && led[l[0]]; })
    .map(function (l) { return { key: l[4][0], value: led[l[0]].id, module: l[4][1], locked_by_digitrans: false }; })
    .concat(PS_SETTINGS_.filter(function (s) { return !setNow[s[0]]; }).map(function (s) { return { key: s[0], value: s[1], module: s[2], locked_by_digitrans: false }; })));
  if (fyNow) {
    var ns = {}; tab('mdm', 'number_series').rows.forEach(function (n) { if (n.company_id === company.id) ns[n.document_type] = true; });
    add('mdm', 'number_series', PS_SERIES_.filter(function (n) { return !ns[n[0]]; }).map(function (n) { return { document_type: n[0], fiscal_year_id: fyNow.id, pattern: n[1], next_number: 1 }; }));
  }
  var ttHave = {}; tab('mdm', 'transaction_type').rows.forEach(function (t) { ttHave[t.code] = t; });
  var newTt = PS_APPROVALS_.filter(function (a) { return !ttHave[a.type.code]; });
  var ttRows = newTt.map(function (a) { return Object.assign({}, a.type); });   // copies: the ids dtSetupInsert_ adds stay off PS_APPROVALS_
  add('mdm', 'transaction_type', ttRows);
  add('mdm', 'authority_rule', [].concat.apply([], newTt.map(function (a) {
    var tt = ttRows[newTt.indexOf(a)];
    return (a.tiers || []).map(function (x) { return { transaction_type_id: tt.id, authority_level: x[0], limit_value: x[1], valid_from: fyNow ? fyNow.start_date : new Date(), approved_by: ctx.userId || '' }; });
  })));
  var tds = {}; tab('mdm', 'tax_code').rows.forEach(function (t) { if (t.kind === 'tds') tds[t.name] = true; });
  add('mdm', 'tax_code', TDS_CODES_.filter(function (t) { return !tds[t[1]] && t[7] !== '194A'; }).map(function (t) {   // 194A (interest on loans) belongs to the loans of the Accounts app
    return { name: t[1], kind: 'tds', section: t[0], old_section: t[7], rate: t[3], payee_kind: t[2], threshold_single: t[4] === null ? '' : t[4], threshold_annual: t[5] === null ? '' : t[5], threshold_mode: t[6], valid_from: new Date(2025, 3, 1) };
  }));
  if (!tab('mdm', 'bank_account').rows.some(function (b) { return b.company_id === company.id; }) && led['1200'] && led['1210']) add('mdm', 'bank_account', [
    { ledger_id: led['1200'].id, account_kind: 'cash', bank_name: '', is_default_receipt: false },
    { ledger_id: led['1210'].id, account_kind: 'current', bank_name: '[BANK NAME]', is_default_receipt: true }
  ]);
  // the five purchase classes: a top-level category for each, with the ledger its purchases go to
  var cats = tab('mdm', 'item_category').rows.filter(function (c) { return c.company_id === company.id && !c.deleted_at; }), hasCls = {};
  cats.forEach(function (c) { if (!c.parent_id && c.purchase_class) hasCls[c.purchase_class] = true; });
  add('mdm', 'item_category', PS_CATEGORIES_.filter(function (c) { return !hasCls[c[1]] && !cats.some(function (x) { return dtLow_(x.name) === dtLow_(c[0]); }); })
    .map(function (c) { return { name: c[0], parent_id: '', purchase_class: c[1], default_ledger_id: c[2] && led[c[2]] ? led[c[2]].id : '', itc_blocked: false, status: 'active' }; }));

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
  // 6. Drop 25: dashboard widget defaults for every company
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
}

/** Ledger groups: [name, parent, nature, sort order, Schedule III line]. */
var PS_GROUPS_ = [
  ['Assets', null, 'asset', 1], ['Liabilities', null, 'liability', 2], ['Equity', null, 'equity', 3], ['Income', null, 'income', 4], ['Expenses', null, 'expense', 5],
  ['Current assets', 'Assets', 'asset', 11, 'other_current_assets'], ['Cash and bank', 'Current assets', 'asset', 13, 'cash_bank'], ['Stock in hand', 'Current assets', 'asset', 14, 'inventories'],
  ['Fixed assets', 'Assets', 'asset', 15, 'ppe'],
  ['Current liabilities', 'Liabilities', 'liability', 21, 'other_current_liabilities'], ['Duties and taxes', 'Current liabilities', 'liability', 22, 'other_current_liabilities'],
  ['Capital and opening balances', 'Equity', 'equity', 31, 'other_equity'],
  ['Indirect income', 'Income', 'income', 42, 'other_income'], ['Direct expenses', 'Expenses', 'expense', 51, 'materials_consumed'], ['Indirect expenses', 'Expenses', 'expense', 52, 'other_expenses']
];
/** Ledgers: [code, name, group, ledger type, [setting, module] that names it, vouchers allowed, Schedule III line when not the group's]. */
var PS_LEDGERS_ = [
  ['1200', 'Cash in hand', 'Cash and bank', 'cash', null, true, 'cash_bank'], ['1210', 'Bank account', 'Cash and bank', 'bank', null, true, 'cash_bank'],
  ['1300', 'Stock in hand', 'Stock in hand', 'stock', ['ledger.stock', 'C1'], false, 'inventories'],
  ['1400', 'Input CGST', 'Current assets', 'tax', ['ledger.cgst_input', 'C2']], ['1410', 'Input SGST', 'Current assets', 'tax', ['ledger.sgst_input', 'C2']],
  ['1420', 'Input IGST', 'Current assets', 'tax', ['ledger.igst_input', 'C2']], ['1430', 'Input cess', 'Current assets', 'tax', ['ledger.cess_input', 'C2']],
  ['1480', 'Freight on goods awaiting inspection', 'Current assets', 'general', ['ledger.freight_pending', 'C4']],
  ['1497', 'Input GST held back (180 days)', 'Current assets', 'general', ['ledger.itc_held', 'C2']],
  ['1500', 'Capital goods bought (to be capitalised)', 'Fixed assets', 'general', ['ledger.capital_goods', 'C4'], false, 'cwip'],
  // output GST: a tax invoice for goods sent to a branch with another GSTIN (ItcReversal.gs)
  ['2100', 'CGST payable', 'Duties and taxes', 'tax', ['ledger.cgst_output', 'C2']], ['2110', 'SGST payable', 'Duties and taxes', 'tax', ['ledger.sgst_output', 'C2']],
  ['2120', 'IGST payable', 'Duties and taxes', 'tax', ['ledger.igst_output', 'C2']], ['2130', 'Cess payable', 'Duties and taxes', 'tax', ['ledger.cess_output', 'C2']],
  ['2150', 'TDS payable', 'Duties and taxes', 'tax', ['ledger.tds_payable', 'C2']], ['2160', 'GST payable under reverse charge', 'Duties and taxes', 'tax', ['ledger.gst_rcm_payable', 'C2']],
  ['2300', 'Vendors (control)', 'Current liabilities', 'payable_control', ['ledger.payable_control', 'C1'], false, 'trade_payables'],
  ['2310', 'Goods received, bill pending', 'Current liabilities', 'general', ['ledger.grn_clearing', 'C4']],
  ['2478', 'Owed to employees for purchases', 'Current liabilities', 'general', ['ledger.employee_purchases', 'C4']],
  ['3100', 'Opening balances', 'Capital and opening balances', 'general', ['ledger.opening', 'C1'], true],
  ['4930', 'Stock found and gains', 'Indirect income', 'general', ['ledger.stock_gain', 'X1']],
  ['5200', 'Purchases and services', 'Direct expenses', 'general', ['ledger.purchase_expense', 'C4']],
  ['5210', 'Purchase returns and claims', 'Direct expenses', 'general', ['ledger.purchase_returns', 'C4']],
  ['5220', 'Stock written off', 'Indirect expenses', 'general', ['ledger.stock_writeoff', 'X1']],
  ['5300', 'Stores consumed', 'Direct expenses', 'general', ['ledger.consumption', 'X1']],
  ['5310', 'Consumables and stationery', 'Indirect expenses', 'general'], ['5320', 'Repairs and maintenance', 'Indirect expenses', 'general'],
  ['5330', 'Freight inward', 'Direct expenses', 'general', ['ledger.freight_inward', 'C4']],
  ['5900', 'Round off', 'Indirect expenses', 'round_off', ['ledger.round_off', 'C1'], true],
  ['5920', 'Purchase price differences', 'Indirect expenses', 'general', ['ledger.price_variance', 'C4']],
  ['5930', 'Bank charges', 'Indirect expenses', 'general', ['ledger.bank_charges', 'C5'], true]
];
/** Item categories, one for each purchase class: [name, purchase class, default ledger code]. */
var PS_CATEGORIES_ = [['General goods', 'production', ''], ['Consumables and stationery', 'consumables', '5310'], ['Spares, tools and maintenance', 'maintenance', '5320'],
  ['Capital goods', 'capital', '1500'], ['Services', 'services', '']];
/** Number series: [document type, pattern]. Only the documents this app numbers (Numbers.next). */
var PS_SERIES_ = [
  ['purchase_request', 'PR/{FY}/####'], ['purchase_order', 'PO/{FY}/####'], ['goods_receipt', 'GRN/{FY}/####'], ['supplier_bill', 'PB/{FY}/####'], ['payment', 'PAY/{FY}/####'],
  ['rfq', 'RFQ/{FY}/####'], ['vendor_contract', 'RC/{FY}/####'], ['gate_entry', 'GE/{FY}/####'], ['return_note', 'RN/{FY}/####'], ['quality_claim', 'QCL/{FY}/####'],
  ['debit_note', 'DN/{FY}/####'], ['landed_cost', 'LC/{FY}/####'], ['job_work_challan', 'JW/{FY}/####'], ['freight_payment', 'FP/{FY}/####'],
  ['stock_transfer', 'TRF/{FY}/####'], ['inventory_adjustment', 'ADJ/{FY}/####'], ['batch_recall', 'RCL/{FY}/####'], ['physical_count', 'CNT/{FY}/####'], ['pick_list', 'PCK/{FY}/####'],
  ['journal', 'JV/{FY}/####'], ['vendor_refund', 'VRF/{FY}/####'], ['quick_purchase', 'QP/{FY}/####'], ['transfer_invoice', 'TI/{FY}/####'],
  ['warehouse_inward', 'WIN/{FY}/####'], ['warehouse_outward', 'WOT/{FY}/####']
];
/** Approval types: the type row and, for approvals by amount, the tiers [level, up to ₹]. */
var PS_APPROVALS_ = [
  { type: { code: 'purchase_request', name: 'Purchase request', kind: 'limit', category: 'financial', department_code: '', source_table: 'purchase.purchase_request', limit_unit: 'INR', self_authorise: true, response_hours: 24, budget_check: 'off', approval_fields: '["estimated_value"]', module: 'C4' },
    tiers: [['L3', 25000], ['L2', 100000]] },
  { type: { code: 'purchase_order', name: 'Purchase order', kind: 'limit', category: 'financial', department_code: 'D4', source_table: 'purchase.purchase_order', limit_unit: 'INR', self_authorise: true, response_hours: 24, budget_check: 'off', approval_fields: '["total_value"]', module: 'C4' },
    tiers: [['L3', 50000], ['L2', 200000]] },
  { type: { code: 'po_cancel', name: 'Cancel a purchase order', kind: 'limit', category: 'financial', department_code: 'D4', source_table: 'purchase.purchase_order', limit_unit: 'INR', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'C4' } },
  { type: { code: 'quick_purchase', name: 'Spot or emergency purchase', kind: 'decision', category: 'financial', department_code: 'D4', source_table: 'purchase.quick_purchase', limit_unit: '', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'C4' } },
  { type: { code: 'stock_adjustment', name: 'Stock adjustment', kind: 'decision', category: 'financial', department_code: 'D4', source_table: 'purchase.inventory_adjustment', limit_unit: 'INR', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'X1' } },
  { type: { code: 'document_waiver', name: 'Waive a party document', kind: 'decision', category: 'governance', department_code: 'D1', source_table: 'mdm.party_document', limit_unit: '', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'CORE' } },
  { type: { code: 'document_expiry', name: 'Carry on with expired documents', kind: 'decision', category: 'governance', department_code: 'D1', source_table: 'mdm.party_doc_exception', limit_unit: '', self_authorise: false, response_hours: 24, budget_check: 'off', approval_fields: '[]', module: 'CORE' } }
];
/** Settings: [key, value, module]. Only settings the code of this app reads; ledger settings come with PS_LEDGERS_. */
var PS_SETTINGS_ = [
  // general
  ['backup.enabled', 'yes', 'CORE'], ['backup.keep_days', '14', 'CORE'], ['reminders.enabled', 'yes', 'CORE'], ['approvals.remind_hours', '24', 'CORE'], ['approvals.escalate_hours', '48', 'CORE'],
  ['text.capitals', 'first', 'CORE'],   // 21 Dec 2026 (main 824243b): first letter, or all capitals (Caps.gs)
  ['home.grouping', 'flat', 'CORE'], ['parties.require_documents', 'yes', 'CORE'], ['parties.expired_docs', 'warn', 'CORE'], ['parties.expiry_remind_days', '30', 'CORE'],
  ['parties.expiry_exception_levels', 'L1,L2', 'CORE'], ['parties.strict_ids', 'yes', 'CORE'], ['parties.verify_checklist', 'yes', 'CORE'], ['parties.read_documents', 'yes', 'CORE'],
  ['pdf.footer', 'none', 'CORE'], ['pdf.show_bank', 'yes', 'CORE'], ['pdf.terms_purchase', 'none', 'CORE'],
  // GST and TDS
  ['tds.enabled', 'no', 'C2'], ['gst.itc_2b_only', 'yes', 'C2'], ['gst.eway_limit', '50000', 'C2'], ['gst.rule37', 'yes', 'C2'], ['gst.reverse_on_loss', 'yes', 'C2'],
  ['gst.loss_reasons', 'damaged,expired,lost,theft,write_off,sample,count_correction', 'C2'],
  // purchase
  ['purchase.quotes_above', '50000', 'C4'], ['purchase.min_quotes', '3', 'C4'], ['purchase.rate_tolerance_pct', '0.5', 'C4'], ['purchase.rate_tolerance_amount', '1', 'C4'],
  ['purchase.allowed_tracks', 'direct,standard,rfq', 'C4'], ['purchase.default_track', 'direct', 'C4'], ['purchase.rfq_min_vendors', '3', 'C4'],
  ['purchase.vendor_approval', 'simple', 'C4'], ['purchase.enforce_vendor_items', 'no', 'C4'], ['purchase.contract_alert_days', '30', 'C4'], ['purchase.document_alert_days', '30', 'C4'],
  ['purchase.duplicate_window_days', '7', 'C4'], ['purchase.gate_entry_required', 'no', 'C4'], ['purchase.short_supply_pct', '95', 'C4'], ['purchase.top_tier_recommend', 'no', 'C4'],
  ['purchase.receive_own_order', 'no', 'C4'], ['purchase.self_approve_levels', 'L1', 'C4'],
  ['score.weight_otd', '20', 'C4'], ['score.weight_rejection', '15', 'C4'], ['score.weight_short', '10', 'C4'], ['score.weight_invoice', '10', 'C4'],
  ['score.weight_coa', '5', 'C4'], ['score.weight_checklist', '20', 'C4'], ['score.weight_lab', '20', 'C4'], ['score.watch_below', '70', 'C4'],
  ['landed.lookback_days', '120', 'C4'], ['freight.cash_limit', '35000', 'C4'], ['msme.bank_rate', '5.75', 'C4'],
  ['rfq.sealed', 'yes', 'C4'], ['rfq.weight_delivery', '40', 'C4'], ['rfq.weight_payment', '20', 'C4'], ['rfq.weight_vendor', '40', 'C4'],
  ['vendor.portal_days', '365', 'C4'], ['vendor.register_on', 'no', 'C4'], ['vendor.register_per_hour', '10', 'C4'],
  ['quick.spot_cap', '5000', 'C4'], ['quick.emergency_cap', '50000', 'C4'], ['quick.company_pays_above', '10000', 'C4'], ['quick.per_person_limit', '2', 'C4'],
  ['quick.period_days', '30', 'C4'], ['quick.bill_hours', '24', 'C4'], ['quick.review_days', '7', 'C4'], ['quick.vendor_after', '3', 'C4'], ['quick.vendor_days', '90', 'C4'],
  ['quick.kinds', 'repair,gift,safety,other', 'C4'], ['quick.no_approver_levels', 'L1,L2', 'C4'], ['quick.refused_kinds', 'fuel,ev_charging', 'C4'],
  // payments
  ['cash.payment_limit', '10000', 'C5'], ['purchase.payment_mode', 'pay_here', 'C5'], ['reminders.payables_days', '3', 'C5'], ['bank.overdraw', 'warn', 'C5'],
  // quality
  ['purchase.inspection_by', 'inspector', 'QC'], ['sampling.enabled', 'no', 'QC'], ['sampling.base_rate_pct', '10', 'QC'], ['sampling.new_vendor_n', '3', 'QC'],
  ['sampling.watch_multiplier', '2', 'QC'], ['sampling.failure_multiplier', '3', 'QC'], ['sampling.failure_deliveries', '5', 'QC'], ['sampling.max_gap', '10', 'QC'],
  ['sampling.value_above', '50000', 'QC'], ['sampling.value_multiplier', '1.5', 'QC'], ['sampling.capacity_week', '8', 'QC'], ['sampling.tat_days', '7', 'QC'],
  ['sampling.escalation_days', '10', 'QC'], ['sampling.escalate_to', 'GM', 'QC'], ['sampling.blind', 'yes', 'QC'], ['sampling.payment_hold', 'no', 'QC'], ['sampling.retention_days', '90', 'QC'],
  // stock
  ['stock.mode', 'ledger', 'X1'], ['stock.count_open_time', '17:00', 'X1'], ['stock.count_cutoff', '18:30', 'X1'], ['stock.escalate_to', 'STORE_MGR', 'X1'],
  ['stock.usage_tolerance_pct', '40', 'X1'], ['stock.stale_days', '7', 'X1'], ['stock.second_level', 'yes', 'X1'], ['stock.recount_day', '1', 'X1'],
  ['stock.early_warning_pct', '0', 'X1'], ['stock.adjust_approval_above', '0', 'X1'], ['transfer.eway_limit', '50000', 'X1'], ['transfer.cross_gstin', 'refuse', 'X1'],
  ['batch.fefo_strict', 'no', 'X1'], ['batch.expiry_warn_days', '30', 'X1'], ['batch.quarantine_on_receipt', 'no', 'X1'],
  ['storage.params', 'temperature,humidity,class,hazard,odour,allergens,keep_away,light,cold_chain,pests,stacking', 'X1'], ['storage.check', 'advise', 'X1'], ['storage.hold_on_breach', 'no', 'X1'],
  ['count.blind', 'yes', 'X1'], ['count.freeze_full', 'yes', 'X1'], ['count.recount_above_pct', '5', 'X1'], ['count.abc_a_pct', '80', 'X1'], ['count.abc_b_pct', '95', 'X1'],
  ['count.days_a', '30', 'X1'], ['count.days_b', '90', 'X1'], ['count.days_c', '180', 'X1'], ['count.cycle_per_day', '20', 'X1'], ['count.recount_other', 'no', 'X1'],
  ['pick.required', 'no', 'X1'], ['pick.scan', 'none', 'X1'], ['capacity.check', 'advise', 'X1'],
  ['stores.daily_report', 'no', 'X1'], ['stores.report_roles', 'STORE_MGR,OWNER', 'X1'], ['stock.slow_days', '90', 'X1'], ['stock.non_moving_days', '180', 'X1'],
  // job work
  ['jobwork.return_months', '12', 'JOB'], ['jobwork.return_alert_days', '30', 'JOB']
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
