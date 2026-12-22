/**
 * DigiTrans HR — starter data loaded by setupAll(). Each table is seeded only while it is empty; the set-up of the company
 * (ledgers with the settings that name them, settings, number series, reasons, message templates, work rules and shifts, leave
 * types, salary components, statutory rates, the onboarding list, bank and cash accounts and the job designations) is topped up
 * by dtUpgrade_ whenever something is missing, so a later version adds its rows the same way.
 * Every value below is the full system's seed for the modules this app keeps (root src/Seed.gs: the first install and its upgrade
 * steps 17, 18, 21–23, 25–28, 36, 41, 52, 55 and 60), never a value of its own; each list names the step it comes from.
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

  // Ledger groups (the ledgers themselves are added by dtUpgrade_ from SA_LEDGERS_)
  if (empty('mdm', 'ledger_group')) {
    var G = {};
    SA_GROUPS_.forEach(function (g) {
      var row = { name: g[0], parent_id: g[1] ? G[g[1]].id : '', nature: g[2], sort_order: g[3], sch3_line: g[4] || '' };
      dtSetupInsert_(book('mdm'), 'ledger_group', colsBy['mdm.ledger_group'], [row], ctx); G[g[0]] = row;
    });
    log.push('Seeded mdm.ledger_group (' + SA_GROUPS_.length + ')');
  }
  // the first install's alerts but credit hold, which watches customer orders (not in this app)
  ins('wf', 'alert_rule', [
    ['pending_approval', 'Approval waiting', 'wf.approval_step.due_at', 0, 'assignee', 'CORE'],
    ['edit_log_health', 'Edit-log check failed', 'wf.audit_heartbeat.chain_valid', 0, 'OW', 'CORE']
  ].map(function (a) { return { code: a[0], name: a[1], watches: a[2], lead_days: a[3], assignee_role_code: a[4], module: a[5], active: true }; }));

  // Module switches: every module of the app is on (DigiTrans switched them on when the client bought the app)
  ins('cfg', 'module_switch', modules.map(function (m) {
    return { module_code: m.code, is_on: true, changed_by: dtUser.id, changed_at: dtNow_(), reason: 'HR' };
  }));
  dtUpgrade_(book, colsBy, ctx, src, log, mctx || { dropped: {} });
  return log;
}

/**
 * The one upgrade routine for an existing installation. Each part checks before it writes, so running setupAll again
 * changes nothing.
 */
function dtUpgrade_(book, colsBy, ctx, src, log, mctx) {
  // 18 Dec 2026: the steps read the same few tabs (settings, number series, ledgers, companies) many times; a tab is read once and its copy
  // handed out again until this upgrade writes to it (add, upd) or step 8 rewrites tabs, so setupAll fits in six minutes.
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

  // 2. The place of supply of exports (96, step 1 of the full system), archive policies and modules the app gained, where missing
  if (!tab('mdm', 'gst_state').rows.some(function (x) { return String(x.code) === '96'; })) add('mdm', 'gst_state', [{ code: '96', name: 'Foreign country', is_union_territory: false }]);
  var pol = {}; tab('cfg', 'archive_policy').rows.forEach(function (x) { pol[x.module_code] = true; });
  add('cfg', 'archive_policy', ARCHIVE_MODULES.filter(function (m) { return !pol[m.code]; }).map(function (m) { return { module_code: m.code, auto: m.auto, after_days: m.days }; }));
  var sw = {}; tab('cfg', 'module_switch').rows.forEach(function (x) { sw[x.module_code] = true; });
  add('cfg', 'module_switch', src('module').filter(function (m) { return !sw[m.code]; }).map(function (m) { return { module_code: m.code, is_on: true, changed_by: ctx.userId || '', changed_at: dtNow_(), reason: 'HR' }; }));
  var company = tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; })[0];
  if (!company) return;
  var fyNow = tab('mdm', 'fiscal_year').rows.filter(function (y) { return y.company_id === company.id && y.status === 'open'; })
    .sort(function (a, c) { return new Date(c.start_date) - new Date(a.start_date); })[0];
  var mine = function (name) { return tab('mdm', name).rows.filter(function (x) { return x.company_id === company.id && !x.deleted_at; }); };

  // 3. The first company's books: ledgers with the settings that name them, settings, number series, approval types, bank and
  //    cash accounts. The other group companies get them from dtGroupTopUp_.
  var groups = dtByNameMap_(); tab('mdm', 'ledger_group').rows.forEach(function (g) { if (g.company_id === company.id && !g.deleted_at) groups[g.name] = g.id; });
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
  add('mdm', 'transaction_type', SA_APPROVALS_.filter(function (a) { return !ttHave[a.type.code]; }).map(function (a) { return Object.assign({}, a.type); }));
  if (!tab('mdm', 'bank_account').rows.some(function (b) { return b.company_id === company.id; }) && led['1200'] && led['1210']) add('mdm', 'bank_account', [
    { ledger_id: led['1200'].id, account_kind: 'cash', bank_name: '', is_default_receipt: false },
    { ledger_id: led['1210'].id, account_kind: 'current', bank_name: '[BANK NAME]', is_default_receipt: true }
  ]);

  // 4. Reasons (correction, rejection, leaving) and message templates (recruitment messages, offer, relieving, experience and
  //    transfer letters), each kind and code once
  var rc = {}; tab('mdm', 'reason_code').rows.forEach(function (x) { rc[x.kind + '|' + x.code] = true; });
  add('mdm', 'reason_code', SA_REASONS_.filter(function (x) { return !rc[x[0] + '|' + x[1]]; }).map(function (x) { return { kind: x[0], code: x[1], label: x[2], active: true }; }));
  var mt = {}; mine('message_template').forEach(function (x) { mt[x.code] = true; });
  add('mdm', 'message_template', SA_TEMPLATES_.filter(function (x) { return !mt[x[0]]; }).map(function (x) { return { code: x[0], name: x[1], audience: x[2], body: x[3], status: 'active' }; }));

  // 5. Attendance (step 22, with step 26's overtime and pay-day fields): the two work rules and their shifts, once for a company with none
  if (!mine('work_rule').length) {
    var ruleId = {}, shiftId = {};
    SA_WORK_RULES_.forEach(function (w) { ruleId[w.code] = dtUuid_(); });
    SA_SHIFTS_.forEach(function (s) { shiftId[s[0]] = dtUuid_(); });
    add('mdm', 'shift', SA_SHIFTS_.map(function (s) { return { id: shiftId[s[0]], code: s[0], name: s[1], work_rule_id: ruleId[s[2]], start_time: s[3], end_time: s[4], crosses_midnight: s[5], site_kind: s[6], status: 'active' }; }));
    add('mdm', 'work_rule', SA_WORK_RULES_.map(function (w) { var o = Object.assign({}, w, { id: ruleId[w.code], default_shift_id: shiftId[w.shift], status: 'active' }); delete o.shift; return o; }));
  }
  // 6. Leave types (step 23), salary components (step 26), statutory rates (steps 26 and 52), the onboarding list (step 27)
  var lt = {}; mine('leave_type').forEach(function (x) { lt[x.code] = true; });
  add('mdm', 'leave_type', SA_LEAVE_TYPES_.filter(function (t) { return !lt[t.code]; }).map(function (t) { return Object.assign({}, SA_LEAVE_BASE_, t); }));
  var sc = {}; mine('salary_component').forEach(function (x) { sc[x.code] = true; });
  add('mdm', 'salary_component', SA_COMPONENTS_.filter(function (c) { return !sc[c[0]]; })
    .map(function (c) { return { code: c[0], name: c[1], in_wages: c[2], in_ot_rate: c[3], prorate: true, taxable: true, sort_order: c[4], status: 'active' }; }));
  var day = function (ymd) { var x = String(ymd).split('-'); return new Date(Number(x[0]), Number(x[1]) - 1, Number(x[2])); };
  var ymd = function (v) { if (!v) return ''; var d = v instanceof Date ? v : new Date(v); if (isNaN(d.getTime())) return String(v).slice(0, 10); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var rateKey = function (scheme, state, from, validFrom) { return [scheme, state || '', Number(from || 0), validFrom].join('|'); }, hasRate = {};
  mine('statutory_rate').forEach(function (x) { hasRate[rateKey(x.scheme, x.state_code, x.slab_from, ymd(x.valid_from))] = true; });
  add('mdm', 'statutory_rate', SA_RATES_.filter(function (x) { return !hasRate[rateKey(x[0], x[1], x[2], x[8])]; }).map(function (x) {
    return { scheme: x[0], state_code: x[1] || '', slab_from: x[2] === '' ? '' : x[2], slab_to: x[3] === '' ? '' : x[3], rate: x[4] === '' ? '' : x[4], fixed_amount: x[5] === '' ? '' : x[5],
      wage_ceiling: x[6] === '' ? '' : x[6], period: x[7] || 'monthly', valid_from: day(x[8]), valid_to: x[9] ? day(x[9]) : '', note: x[10] || '', status: 'active' };
  }));
  if (!mine('onboarding_item').length)
    add('mdm', 'onboarding_item', SA_ONBOARDING_.map(function (x, i) { return { category: x[0], task: x[1], required: x[2], owner_role: x[3], sort_order: i + 1, status: 'active' }; }));

  // 7. One designation on the org chart for each job role, off like its role (code JR-<role>; step 25). Switching the job role
  //    on or off on the Job roles screen switches its designation with it. Reports-to follows the role's usual line.
  var des25 = tab('mdm', 'designation').rows.filter(function (d) { return !d.deleted_at && d.company_id === company.id; }), byCode25 = {}, byRole25 = {};
  des25.forEach(function (d) { if (d.code) byCode25[d.code] = d; if (d.default_role_id && !byRole25[d.default_role_id]) byRole25[d.default_role_id] = d; });
  var roles25 = tab('mdm', 'role').rows.filter(function (x) { return !x.deleted_at; }), rBy25 = {}; roles25.forEach(function (x) { rBy25[x.code] = x; });
  var grade25 = { L1: 1, L2: 2, L3: 3, L4: 4 }, jobs25 = roles25.filter(function (x) { return x.kind === 'job'; });
  var new25 = [];
  jobs25.forEach(function (x) {
    var code = ('JR-' + x.code).slice(0, 20);
    if (byCode25[code] || byRole25[x.id]) return;
    if (des25.some(function (d) { return String(d.title).toLowerCase() === String(x.name).toLowerCase() && d.department_code === x.department_code; })) return;   // the company's own designation of that name stays
    var row = { id: dtUuid_(), company_id: company.id, code: code, title: x.name, department_code: x.department_code || 'D1', authority_level: x.authority_level || 'L3', grade_level: grade25[x.authority_level] || 3,
      reports_to_designation_id: '', is_department_head: false, default_role_id: x.id, status: x.status === 'active' ? 'active' : 'inactive' };
    new25.push(row); byCode25[code] = row; byRole25[x.id] = row;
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

  // 8. Typed text starts with a capital; old rows brought in step (Caps.gs)
  if (typeof dtCapsExisting_ === 'function') { try { dtCapsExisting_(ctx, log); } catch (e) { log.push('Capital first letters: ' + e.message); } memo = {}; }   // it rewrites tabs: read them again

  // 9. Dashboard widget defaults for every company (the full system's step 67, Drop 25): a row per widget per company from the
  //    registry (Dashboards.gs); a row DigiTrans tuned is left alone. The other group companies are also topped up by dtGroupTopUp_;
  //    both seed from the registry, never from another company's tuning.
  if (typeof dtDashSeed_ === 'function' && colsBy['cfg.dashboard_widget']) {
    var dwRows = tab('cfg', 'dashboard_widget').rows;
    tab('mdm', 'company').rows.filter(function (c) { return !c.deleted_at; }).forEach(function (c) {
      var dwUpd = 0;
      dtDashSeed_(c.id, dwRows, function (rs) { add('cfg', 'dashboard_widget', rs); }, function (r, ch) { upd('cfg', 'dashboard_widget', r, ch); dwUpd++; });
      if (dwUpd) log.push('Dashboard defaults brought in step: ' + dwUpd);
    });
  }
}

/** Ledger groups: [name, parent, nature, sort order, Schedule III line], as the full system's first install and Drop 10.1 leave
 *  them; only the groups the ledgers below sit in (and their parents). */
var SA_GROUPS_ = [
  ['Assets', null, 'asset', 1], ['Liabilities', null, 'liability', 2], ['Income', null, 'income', 4], ['Expenses', null, 'expense', 5],
  ['Current assets', 'Assets', 'asset', 11, 'other_current_assets'], ['Cash and bank', 'Current assets', 'asset', 13, 'cash_bank'],
  ['Current liabilities', 'Liabilities', 'liability', 21, 'other_current_liabilities'], ['Duties and taxes', 'Current liabilities', 'liability', 22, 'other_current_liabilities'],
  ['Indirect income', 'Income', 'income', 42, 'other_income'], ['Indirect expenses', 'Expenses', 'expense', 52, 'other_expenses']
];
/**
 * Ledgers: [code, name, group, ledger type, [setting, module] that names it, vouchers allowed, Schedule III line when set].
 * The ledgers HR posts to (Ledger.setting) and the cash and bank accounts, each as the full system's install leaves it (vouchers
 * allowed and the Schedule III line as Drop 10.1's step 40 sets them). Where each came from in the full system: first install 1200,
 * 1210; Drop 8.3 (step 26) 1460, 2400–2440, 4910, 5400–5420; Drop 8.5 (step 28) 4920, 5430–5450; Drop 8.6.2 (step 36) 1470, 2450,
 * 2460; Drop 7 (step 18) 5310; Drop 10.2.1 (step 41) 2470, 5500–5530; Drops 17.7, 17.10 and 20.7 (step 55, DROP14_) 2465, 2475, 5425, 5435.
 */
var SA_LEDGERS_ = [
  ['1200', 'Cash in hand', 'Cash and bank', 'cash', null, true, 'cash_bank'],
  ['1210', 'Bank account', 'Cash and bank', 'bank', null, true, 'cash_bank'],
  ['1460', 'Loans and advances to employees', 'Current assets', 'employee_advance', ['ledger.employee_advances', 'C8'], false, 'st_loans_advances'],
  ['1470', 'Due from group companies', 'Current assets', 'general', ['ledger.group_receivable', 'C8'], true, ''],
  ['2400', 'Salaries payable', 'Current liabilities', 'employee_payable', ['ledger.salaries_payable', 'C8'], false, 'other_current_liabilities'],
  ['2410', 'Provident fund payable', 'Duties and taxes', 'accrued_liability', ['ledger.pf_payable', 'C8'], true, 'other_current_liabilities'],
  ['2420', 'ESI payable', 'Duties and taxes', 'accrued_liability', ['ledger.esi_payable', 'C8'], true, 'other_current_liabilities'],
  ['2430', 'Professional tax payable', 'Duties and taxes', 'tax', ['ledger.pt_payable', 'C8'], false, ''],
  ['2440', 'TDS on salaries payable', 'Duties and taxes', 'tax', ['ledger.salary_tds_payable', 'C8'], false, ''],
  ['2450', 'Due to group companies', 'Current liabilities', 'general', ['ledger.group_payable', 'C8'], true, ''],
  ['2460', 'Gratuity payable (taken over)', 'Current liabilities', 'general', ['ledger.gratuity_provision', 'C8'], true, ''],
  ['2465', 'Provision for gratuity', 'Current liabilities', 'general', ['ledger.gratuity_liability', 'C8'], false, 'lt_provisions'],
  ['2470', 'Expense claims payable', 'Current liabilities', 'employee_payable', ['ledger.claims_payable', 'C1'], false, ''],
  ['2475', 'Provision for leave encashment', 'Current liabilities', 'general', ['ledger.leave_liability', 'C8'], false, 'st_provisions'],
  ['4910', 'Recoveries from employees', 'Indirect income', 'general', ['ledger.employee_recoveries', 'C8'], true, ''],
  ['4920', 'Notice pay recovered', 'Indirect income', 'general', ['ledger.notice_recovery', 'C8'], true, ''],
  ['5400', 'Salaries and wages', 'Indirect expenses', 'general', ['ledger.salaries', 'C8'], true, 'employee_benefits'],
  ['5410', 'Employer contribution to PF and pension', 'Indirect expenses', 'general', ['ledger.employer_pf', 'C8'], true, 'employee_benefits'],
  ['5420', 'Employer contribution to ESI', 'Indirect expenses', 'general', ['ledger.employer_esi', 'C8'], true, 'employee_benefits'],
  ['5425', 'Leave encashment', 'Indirect expenses', 'general', ['ledger.leave_encash', 'C8'], true, 'employee_benefits'],
  ['5430', 'Gratuity', 'Indirect expenses', 'general', ['ledger.gratuity', 'C8'], true, 'employee_benefits'],
  ['5435', 'Staff awards and incentives', 'Indirect expenses', 'general', ['ledger.staff_awards', 'PRF'], true, 'employee_benefits'],
  ['5440', 'Bonus to employees', 'Indirect expenses', 'general', ['ledger.bonus', 'C8'], true, 'employee_benefits'],
  ['5450', 'Notice pay and separation compensation', 'Indirect expenses', 'general', ['ledger.separation_pay', 'C8'], true, ''],
  ['5310', 'Consumables and stationery', 'Indirect expenses', 'general', null, true, ''],   // Drop 7 (step 18): the ledger of a claim's local purchase (CLAIM_KINDS_)
  ['5500', 'Travelling and conveyance', 'Indirect expenses', 'general', null, true, ''],
  ['5510', 'Staff welfare', 'Indirect expenses', 'general', null, true, ''],
  ['5520', 'Telephone and internet', 'Indirect expenses', 'general', null, true, ''],
  ['5530', 'General expenses', 'Indirect expenses', 'general', null, true, '']
];
/** Number series: [document type, pattern]. Only the documents this app numbers (Numbers.next). */
var SA_SERIES_ = [
  ['journal', 'JV/{FY}/####'],   // first install
  ['requisition', 'REQ/{FY}/###'], ['candidate', 'CAN/{FY}/####'],   // Drop 8.4 (step 27)
  ['expense_claim', 'ECL/{FY}/####']   // Drop 10.2.1 (step 41)
];
/** Approval types. HR's requests (leave, attendance, loans, claims, requisitions, separations) carry their own stages, so it raises
 *  no approval request of its own (ruling RH3: no Approvals tile, list or reminder job): none is seeded. */
var SA_APPROVALS_ = [];
/** Settings: [key, value, module]. Only settings the code of this app reads; ledger settings come with SA_LEDGERS_. The full system
 *  also seeds hr.bank_check_by_second_person (step 21) and reminders.enabled (step 17): nothing here reads them. */
var SA_SETTINGS_ = [
  // general
  ['backup.enabled', 'yes', 'CORE'], ['backup.keep_days', '14', 'CORE'],   // Drop 6.1 (step 17)
  ['text.capitals', 'first', 'CORE'],   // 21 Dec 2026: typed text saved with a capital first letter (first) or ALL CAPITALS (all)
  // not home.grouping: retired by Drop 25.1 (Home always shows departments; a row an older install has stays, kept off Settings);
  // not approvals.remind_hours / escalate_hours: HR raises no approval request (RH3)
  ['export.under_lut', 'no', 'C2'],   // Drop 4.1 (step 3): the Company page's LUT choice
  // people
  ['hr.employee_code_pattern', 'E####', 'CORE'], ['hr.profile_on_first_sign_in', 'yes', 'C7'],   // Drop 8 (step 21)
  ['att.route_regularisation', 'line_hr', 'C7'], ['att.route_short_permission', 'line', 'C7'], ['att.route_wfh', 'line_hr_top', 'C7'], ['att.mark_absent', 'yes', 'C7'],
  ['att.missed_out_hours', '4', 'C7'], ['att.photo_keep_days', '90', 'C7'],   // Drop 8.1 (step 22)
  ['leave.route', 'line_hr', 'C7'], ['leave.hr_own_route', 'top', 'C7'], ['leave.year_start_month', '1', 'C7'], ['leave.back_days', '7', 'C7'], ['leave.advance_days', '0', 'C7'],
  ['leave.compoff_auto', 'no', 'C7'], ['leave.on_notice', 'notice_leave_only', 'C7'],   // Drop 8.2 (step 23)
  ['rec.cooling_months', '6', 'C7'], ['rec.portal_days', '90', 'C7'], ['rec.offer_days', '7', 'C7'], ['rec.external_days', '30', 'C7'], ['rec.offer_approval', 'above_range', 'C7'],
  ['rec.criteria', 'Relevant experience|Role knowledge|Communication|Attitude and fit|Reliability', 'C7'], ['rec.gratuity_in_ctc', 'yes', 'C7'], ['rec.retention_months', '6', 'C7'],   // Drop 8.4 (step 27; the blank signatory and address are not seeded)
  ['exit.notice_days', '30', 'C7'], ['exit.settle_working_days', '2', 'C7'], ['exit.notice_day_basis', '30', 'C7'],   // Drop 8.5 (step 28)
  ['rec.requisition_route', 'top', 'C7'],   // Drop 20.3 (step 55)
  // payroll
  ['pay.esi_base', 'code_wages', 'C8'], ['pay.due_day', '7', 'C8'], ['pay.deduction_cap_pct', '50', 'C8'], ['pay.variance_pct', '25', 'C8'],
  ['pay.std_deduction_new', '75000', 'C8'], ['pay.std_deduction_old', '50000', 'C8'], ['pay.rebate_new_limit', '1200000', 'C8'], ['pay.rebate_new_max', '60000', 'C8'],
  ['pay.rebate_old_limit', '500000', 'C8'], ['pay.rebate_old_max', '12500', 'C8'], ['pay.cess_pct', '4', 'C8'],
  ['pay.loan_route', 'line_hr_top', 'C8'], ['pay.advance_max_months', '2', 'C8'], ['pay.loan_max_amount', '0', 'C8'], ['pay.loan_max_instalments', '24', 'C8'],
  ['pay.subsistence_first_pct', '50', 'C8'], ['pay.subsistence_after_pct', '75', 'C8'], ['pay.subsistence_switch_days', '90', 'C8'],   // Drop 8.3 (step 26)
  ['pay.gratuity_years', '5', 'C8'], ['pay.gratuity_fixed_term_years', '1', 'C8'], ['pay.gratuity_ceiling', '2000000', 'C8'], ['pay.gratuity_tax_exempt', '2000000', 'C8'],
  ['pay.leave_encash_exempt', '2500000', 'C8'], ['pay.retrenchment_tax_exempt', '500000', 'C8'], ['pay.bonus_applies', 'no', 'C8'], ['pay.bonus_pct', '8.33', 'C8'],
  ['pay.bonus_eligible_wages', '21000', 'C8'], ['pay.bonus_calc_ceiling', '7000', 'C8'], ['pay.bonus_min_wage_monthly', '0', 'C8'], ['pay.bonus_min_days', '30', 'C8'],   // Drop 8.5 (step 28)
  // expense claims
  ['claim.route', 'line_accounts', 'C1'], ['claim.km_rate', '5', 'C1'], ['claim.bill_above', '200', 'C1'], ['claim.days_limit', '60', 'C1'],   // Drop 10.2.1 (step 41)
  // reviews
  ['review.method', 'simple', 'PRF'], ['review.self', 'yes', 'PRF'], ['review.second_level', 'yes', 'PRF'],
  ['review.bands', '4.5:outstanding,3.5:exceeds,2.5:meets,1.5:below,0:improve', 'PRF'], ['review.increment', 'outstanding:12,exceeds:9,meets:6,below:3,improve:0', 'PRF']   // Drop 20.2 (step 55)
];
/** Reasons: [kind, code, label]. Attendance corrections (Drop 8.1, step 22), candidate rejections (Drop 8.4, step 27), reasons for
 *  leaving (Drop 8.5, step 28). */
var SA_REASONS_ = [
  ['regularisation', 'missed_punch', 'Forgot to check in or out'], ['regularisation', 'device_problem', 'Phone, camera or location did not work'], ['regularisation', 'on_duty_outside', 'Working away from the site'],
  ['regularisation', 'wrong_time', 'The time recorded is wrong'], ['regularisation', 'other', 'Something else']
].concat([['experience', 'Not enough relevant experience'], ['salary', 'Salary expectation does not match'], ['assessment', 'Did not clear the assessment'],
  ['withdrew', 'Candidate withdrew'], ['filled', 'Position filled'], ['fit', 'Not a fit for the role'], ['reference', 'Did not clear the reference check'],
  ['no_response', 'No response from the candidate'], ['no_show', 'Did not attend the interview'], ['line_manager', 'Turned down by the line manager'], ['other', 'Other']].map(function (r) { return ['candidate_rejection', r[0], r[1]]; }))
 .concat([['better_job', 'A better job elsewhere'], ['pay', 'Pay and benefits'], ['growth', 'Growth and learning'], ['relocation', 'Moving to another place'],
  ['studies', 'Higher studies'], ['family', 'Family or personal reasons'], ['health', 'Health'], ['work_environment', 'Work environment or manager'], ['retirement', 'Retirement'],
  ['contract_end', 'Contract ended'], ['performance', 'Performance'], ['misconduct', 'Misconduct'], ['redundancy', 'Role no longer needed'], ['other', 'Other']].map(function (r) { return ['separation', r[0], r[1]]; }));
/** Message templates: [code, name, audience, body]. Recruitment messages and the offer letter (Drop 8.4, step 27), relieving and
 *  experience letters (Drop 8.5, step 28; the experience letter with {{RECOGNITION}} as Drop 20.7 left it), the transfer letter
 *  (Drop 8.6.2, step 36). */
var SA_TEMPLATES_ = [
  ['APPLICATION_RECEIVED', 'Application received', 'candidate', 'Hi {{CANDIDATE_NAME}}, thank you for applying for {{POSITION}} at {{COMPANY}}. We have received your application and will review it shortly. You can see where it stands here: {{PORTAL_LINK}}'],
  ['SHORTLISTED', 'Moved to the next stage', 'candidate', 'Hi {{CANDIDATE_NAME}}, good news: your application for {{POSITION}} has moved to the next stage. Our team will call you shortly; please keep your phone handy.'],
  ['INTERVIEW_SCHEDULED', 'Interview scheduled', 'candidate', 'Hi {{CANDIDATE_NAME}}, your interview for {{POSITION}} at {{COMPANY}} is on {{INTERVIEW_DATE}} at {{INTERVIEW_TIME}} ({{INTERVIEW_MODE}}). {{INTERVIEW_VENUE}} Please confirm that you can come.'],
  ['INTERVIEWER_ASSIGNED', 'To the interviewer', 'interviewer', 'Hi {{INTERVIEWER_NAME}}, please interview {{CANDIDATE_NAME}} for {{POSITION}} on {{INTERVIEW_DATE}} at {{INTERVIEW_TIME}}. {{INTERVIEWER_LINK}}'],
  ['REGRET', 'Not selected', 'candidate', 'Hi {{CANDIDATE_NAME}}, thank you for your interest in {{POSITION}} at {{COMPANY}} and for the time you gave us. After careful thought we will not be going ahead with your application this time. We wish you the very best.'],
  ['OFFER_SENT', 'Offer sent', 'candidate', 'Hi {{CANDIDATE_NAME}}, congratulations! We are pleased to offer you the position of {{POSITION}} at {{COMPANY}}. See the offer letter and reply here: {{PORTAL_LINK}} (valid until {{EXPIRY_DATE}}).'],
  ['OFFER_ACCEPTED', 'Offer accepted', 'candidate', 'Hi {{CANDIDATE_NAME}}, thank you for accepting our offer for {{POSITION}}. We look forward to you joining us on {{JOINING_DATE}}. HR will be in touch about your first day. Welcome to {{COMPANY}}!'],
  ['OFFER_DECLINED', 'Offer declined', 'candidate', 'Hi {{CANDIDATE_NAME}}, thank you for letting us know. We appreciate you considering {{COMPANY}} and wish you the very best ahead.'],
  ['OFFER_LETTER', 'Offer letter', 'letter', '{{OFFER_DATE}}\n\nDear {{CANDIDATE_NAME}},\n\nWe are pleased to offer you the position of {{POSITION}} in {{DEPARTMENT}} at {{COMPANY}}, on {{EMPLOYMENT_TYPE}} terms, from {{JOINING_DATE}}.\n\nYour cost to the company will be {{CTC_ANNUAL}} a year ({{CTC_MONTHLY}} a month), made up as set out below. The take-home shown is an estimate: income tax depends on your own declarations.\n\n{{SALARY_TABLE}}\n\nProbation: {{PROBATION}}. Notice period: {{NOTICE}}. Your work, hours, leave and other terms follow the company\'s rules and the law in force.\n\nPlease accept this offer by {{EXPIRY_DATE}}.\n\nYours sincerely,\n\n{{SIGNATORY_NAME}}\n{{SIGNATORY_TITLE}}']
]
  .concat([
  ['RELIEVING_LETTER', 'Relieving letter', '{{LETTER_DATE}}\n\nDear {{EMPLOYEE_NAME}} ({{EMPLOYEE_CODE}}),\n\nThis is to confirm that you have been relieved of your duties as {{POSITION}} in {{DEPARTMENT}} at {{COMPANY}} at the close of work on {{LAST_DAY}}. Your full and final settlement has been paid and there are no dues between us.\n\nWe thank you for your service and wish you well.\n\nYours sincerely,\n\n{{SIGNATORY_NAME}}\n{{SIGNATORY_TITLE}}'],
  ['EXPERIENCE_LETTER', 'Experience letter', '{{LETTER_DATE}}\n\nTO WHOM IT MAY CONCERN\n\nThis is to certify that {{EMPLOYEE_NAME}} worked with {{COMPANY}} from {{JOIN_DATE}} to {{LAST_DAY}}, last as {{POSITION}} in {{DEPARTMENT}}.\n\n{{RECOGNITION}}\n\nWe wish them every success.\n\n{{SIGNATORY_NAME}}\n{{SIGNATORY_TITLE}}']
].map(function (r) { return [r[0], r[1], 'letter', r[2]]; }))
  .concat([
  ['TRANSFER_LETTER', 'Transfer letter', '{{LETTER_DATE}}\n\nDear {{EMPLOYEE_NAME}} ({{EMPLOYEE_CODE}}),\n\nWith your agreement, you are transferred from {{COMPANY}} to {{TO_COMPANY}}, a company of our group. Your last working day with {{COMPANY}} is {{LAST_DAY}} and you join {{TO_COMPANY}} on {{JOIN_DAY}}.\n\n{{TERMS}}\n\nYour sign-in to DigiTrans stays the same.\n\nYours sincerely,\n\n{{SIGNATORY_NAME}}\n{{SIGNATORY_TITLE}}']
].map(function (r) { return [r[0], r[1], 'letter', r[2]]; }));
/** Drop 8.1 (step 22): the two work rules, with Drop 8.3's overtime and pay-day fields (step 26: OT twice the rate, a quarter's cap
 *  75 h in a factory and 50 h elsewhere, countersigned above 4 h, pay days by the calendar). `shift` = the code of its usual shift. */
var SA_WORK_RULES_ = [
  { code: 'GEN', name: 'Office and general staff', establishment_law: 'shop_establishment', daily_hours: 8, weekly_hours: 48, ot_after_daily_hours: 8, grace_minutes: 10, checkin_early_minutes: 120,
    half_day_below_hours: 4, free_late_marks: 3, regularisation_cap: 2, short_permission_cap: 1, short_permission_minutes: 60, short_permission_breach: 'half_day', wfh_monthly_cap: 4,
    weekly_off: 'sun', photo_required: true, ot_rate_multiplier: 2, ot_quarterly_cap_hours: 50, ot_countersign_above_hours: 4, pay_days_basis: 'calendar', shift: 'GEN' },
  { code: 'FAC', name: 'Factory workers', establishment_law: 'factory', daily_hours: 9, weekly_hours: 48, ot_after_daily_hours: 9, grace_minutes: 10, checkin_early_minutes: 120,
    half_day_below_hours: 4.5, free_late_marks: 3, regularisation_cap: 2, short_permission_cap: 1, short_permission_minutes: 60, short_permission_breach: 'half_day', wfh_monthly_cap: 0,
    weekly_off: 'sun', photo_required: true, ot_rate_multiplier: 2, ot_quarterly_cap_hours: 75, ot_countersign_above_hours: 4, pay_days_basis: 'calendar', shift: 'A' }
];
/** Drop 8.1 (step 22): shifts [code, name, work rule, start, end, crosses midnight, site kind]. */
var SA_SHIFTS_ = [
  ['GEN', 'General', 'GEN', '09:30', '18:00', false, 'office'], ['A', 'Shift A (morning)', 'FAC', '06:00', '14:00', false, 'factory'],
  ['B', 'Shift B (afternoon)', 'FAC', '14:00', '22:00', false, 'factory'], ['C', 'Shift C (night)', 'FAC', '22:00', '06:00', true, 'factory']
];
/** Drop 8.2 (step 23): what a leave type is when its row says nothing. */
var SA_LEAVE_BASE_ = { paid: true, days_per_year: '', credit: '', prorate_joiners: '', work_days_per_day: '', min_days_worked: '', eligible_after_days: '', max_carry_forward: '', year_end_excess: '',
  encashable: false, credit_valid_days: '', max_days_per_request: '', half_day_allowed: false, sandwich: false, notice_rule: 'not_allowed', forfeit_on_notice: false, document_after_days: '', eligible_gender: '', status: 'active' };
/** Drop 8.2 (step 23): the leave types every company starts with. Statutory points (Labour Codes, in force 21 Nov 2025): annual leave is one day for every 20 days
 *  worked once 180 days are worked in the calendar year, at most 30 days carried forward with the excess encashed, holidays at either end are not counted,
 *  and unused annual leave is paid on exit; maternity leave is 26 weeks. State rules on casual and sick leave differ: these are starting values. */
var SA_LEAVE_TYPES_ = [
  { code: 'CL', name: 'Casual leave', balance_kind: 'yearly', days_per_year: 12, credit: 'upfront', prorate_joiners: true, half_day_allowed: true, sandwich: true, forfeit_on_notice: true, year_end_excess: 'lapse', colour: '#2e7d32', sort_order: 1 },
  { code: 'SL', name: 'Sick leave', balance_kind: 'yearly', days_per_year: 12, credit: 'upfront', prorate_joiners: true, half_day_allowed: true, forfeit_on_notice: true, year_end_excess: 'lapse', document_after_days: 2, colour: '#c62828', sort_order: 2 },
  { code: 'EL', name: 'Earned leave', balance_kind: 'earned_by_work', work_days_per_day: 20, min_days_worked: 180, max_carry_forward: 30, year_end_excess: 'encash', encashable: true, colour: '#1565c0', sort_order: 3 },
  { code: 'ML', name: 'Maternity leave', balance_kind: 'none', max_days_per_request: 182, notice_rule: 'allowed', eligible_gender: 'female', colour: '#ad1457', sort_order: 4 },
  { code: 'CO', name: 'Compensatory off', balance_kind: 'granted', credit_valid_days: 60, half_day_allowed: true, forfeit_on_notice: true, colour: '#6a1b9a', sort_order: 5 },
  { code: 'LOP', name: 'Leave without pay', paid: false, balance_kind: 'none', half_day_allowed: true, sandwich: true, colour: '#616161', sort_order: 6 },
  { code: 'NPL', name: 'Notice-period leave', paid: false, balance_kind: 'none', sandwich: true, notice_rule: 'notice_leave', colour: '#ef6c00', sort_order: 7 }
];
/** Drop 8.3 (step 26): [code, name, counts as wages under the Labour Codes, in the ordinary rate for overtime, order]. The Code on Wages counts all pay as
 *  wages except what it lists: house rent and conveyance allowances, bonus, overtime, commission, gratuity, employer contributions and a few others.
 *  So special, medical, night-shift and other allowances count as wages unless the company's CA advises otherwise for a particular allowance. */
var SA_COMPONENTS_ = [
  ['BASIC', 'Basic pay', true, true, 1], ['DA', 'Dearness allowance', true, true, 2], ['HRA', 'House rent allowance', false, false, 3],
  ['CONV', 'Conveyance allowance', false, false, 4], ['SPECIAL', 'Special allowance', true, false, 5], ['MEDICAL', 'Medical allowance', true, false, 6],
  ['NIGHT', 'Night shift allowance', true, false, 7], ['OTHER', 'Other allowance', true, false, 8]
];
/**
 * Statutory rates, each with its date: [scheme, state, slab from, slab to, rate %, fixed amount, wage ceiling, period, valid from, valid to, note].
 * Drop 8.3 (step 26): the rates in force on 15 Nov 2026, to be checked by the company's CA before the first live payroll.
 *  - PF, pension and EDLI: wage ceiling ₹15,000 until 16 Sep 2026, ₹25,000 from 17 Sep 2026 (S.O. 5109(E), Code on Social Security).
 *  - ESI: 0.75 % and 3.25 %, coverage up to ₹21,000 of wages a month (unchanged).
 *  - Kerala professional tax: half-yearly slabs revised from 1 Oct 2024; at most ₹1,250 a half-year.
 *  - Income tax: tax years 2025-26 and 2026-27 (Budget 2026 kept the slabs); new regime default.
 * Drop 12.5 (step 52): the income-tax slabs of 2023-24 and 2024-25, for relief on salary of those years paid now.
 */
var SA_RATES_ = [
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
].concat((function () {
  var out = [], set = function (scheme, from, to, list) { list.forEach(function (s, i) { out.push([scheme, '', s[0], i + 1 < list.length ? list[i + 1][0] : '', s[1], '', '', 'yearly', from, to, 'For arrears of that year']); }); };
  set('tax_new', '2024-04-01', '2025-03-31', [[0, 0], [300000, 5], [700000, 10], [1000000, 15], [1200000, 20], [1500000, 30]]);
  set('tax_new', '2023-04-01', '2024-03-31', [[0, 0], [300000, 5], [600000, 10], [900000, 15], [1200000, 20], [1500000, 30]]);
  set('tax_old', '2023-04-01', '2025-03-31', [[0, 0], [250000, 5], [500000, 20], [1000000, 30]]);
  return out;
})());
/** Drop 8.4 (step 27): the onboarding list (HRMS ONBOARDING_TEMPLATE): [category, task, required, owner]. */
var SA_ONBOARDING_ = [
  ['documents', 'Aadhaar card copy', true, 'hr'], ['documents', 'PAN card copy', true, 'hr'], ['documents', 'Bank account proof (cancelled cheque or passbook)', true, 'hr'],
  ['documents', 'Educational certificates', true, 'hr'], ['documents', 'Relieving letter from the previous employer', false, 'hr'], ['documents', 'Passport-size photographs', true, 'hr'],
  ['documents', 'Signed offer acceptance', true, 'hr'], ['statutory', 'UAN / PF details collected', true, 'hr'], ['statutory', 'ESI enrolment (if applicable)', false, 'hr'],
  ['statutory', 'Nominee and emergency contact details', true, 'hr'], ['statutory', 'Bank account verified by a second person', true, 'accounts'],
  ['it', 'Email account created', false, 'it'], ['it', 'App sign-in given', false, 'hr'], ['workplace', 'Workstation or work area assigned', false, 'admin'],
  ['workplace', 'Uniform issued (if applicable)', false, 'admin'], ['workplace', 'Company assets issued and recorded', false, 'admin'], ['induction', 'Buddy assigned', false, 'line_manager'],
  ['induction', 'Safety and workplace induction completed', true, 'line_manager'], ['induction', 'Work rule, shift and attendance set', true, 'hr']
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
