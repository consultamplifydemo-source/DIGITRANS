/**
 * DigiTrans web app entry points. Pages call api(action, payload, token) only.
 */
function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('DigiTrans')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}
function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

/** Tiles on the home screen: action key, permission needed, page. */
var TILES = [
  { a: 'order', p: 'sales.sales_order.view', page: 'orders' },
  { a: 'deliver', p: 'sales.delivery.create', page: 'deliver' },
  { a: 'bill', p: 'sales.invoice.view', page: 'bills' },
  { a: 'collect', p: 'fin.receipt.create', page: 'collect' },
  { a: 'buy', p: 'purchase.purchase_order.view', page: 'buy' },
  { a: 'issue', p: 'purchase.purchase_request.issue', page: 'issue' },
  { a: 'gate', any: ['purchase.gate_entry.create', 'purchase.gate_entry.release'], page: 'gate' },
  { a: 'receive', p: 'purchase.goods_receipt.create', page: 'receive' },
  { a: 'inspect', any: ['purchase.goods_receipt.inspect', 'purchase.goods_receipt.deviation'], page: 'inspect' },
  { a: 'lab', any: ['purchase.lab_sample.edit', 'purchase.lab_sample.report', 'purchase.lab_sample.override'], page: 'lab', setting: ['sampling.enabled', 'yes'] },
  { a: 'count', any: ['purchase.stock_count.create', 'purchase.stock_count.verify'], page: 'count', setting: ['stock.mode', 'daily_count'] },
  { a: 'returns', p: 'purchase.return_note.view', page: 'returns' },
  { a: 'claims', p: 'purchase.quality_claim.view', page: 'claims' },
  { a: 'disputes', p: 'purchase.bill_dispute.view', page: 'disputes' },
  { a: 'supplier_bill', p: 'purchase.supplier_bill.view', page: 'pbills' },
  { a: 'pay', p: 'fin.payment.create', page: 'pay' },
  { a: 'debit_notes', p: 'purchase.debit_note.view', page: 'debitNotes' },
  { a: 'landed', any: ['purchase.landed_cost.create'], page: 'landed' },
  { a: 'jobwork', p: 'purchase.job_work_challan.view', page: 'jobwork' },
  { a: 'credit_notes', any: ['sales.credit_note.view', 'sales.credit_note.receive'], page: 'creditNotes' },
  { a: 'bounces', p: 'fin.receipt.bounce', page: 'bounces' },
  { a: 'queue', any: ['fin.payment.create'], page: 'queue', setting: ['purchase.payment_mode', 'queue'] },
  { a: 'scores', p: 'purchase.vendor_score.view', page: 'scores' },
  { a: 'registers', any: ['purchase.registers.view', 'sales.credit_note.view', 'fin.receipt.bounce'], page: 'registers' },
  { a: 'request', p: 'purchase.purchase_request.create', page: 'requests' },
  { a: 'rfq', p: 'purchase.rfq.view', page: 'rfqs' },
  { a: 'contracts', p: 'purchase.vendor_contract.view', page: 'contracts' },
  { a: 'vendors', any: ['mdm.vendor.review', 'mdm.vendor.activate', 'mdm.vendor.edit'], page: 'vendors' },
  { a: 'party', any: ['mdm.customer.create', 'mdm.customer.edit', 'mdm.vendor.create', 'mdm.vendor.edit', 'mdm.party.edit', 'mdm.party.verify', 'mdm.customer.credit.edit', 'mdm.party.contacts'], page: 'parties' },
  { a: 'item', p: 'mdm.item.view', page: 'items' },
  { a: 'stock', p: 'purchase.stock_balance.view', page: 'stock' },
  { a: 'approve', p: 'wf.approval_request.approve', page: 'approvals' },
  { a: 'company', p: 'mdm.company.edit', page: 'company' },
  { a: 'hsn', p: 'mdm.item.tax.edit', page: 'hsn' },
  { a: 'settings', any: ['cfg.settings.edit', 'mdm.authority_rule.edit'], page: 'settings' },
  { a: 'departments', p: 'mdm.department.rules', page: 'departments' },
  { a: 'numbers', p: 'mdm.number_series.edit', page: 'numbers' },
  { a: 'archive', p: 'cfg.archive_policy.view', page: 'archive' },
  { a: 'users', p: 'mdm.user.view', page: 'users' },
  { a: 'switches', p: 'cfg.module_switch.view', page: 'modules' },
  { a: 'edit_log', p: 'wf.audit_log.view', page: 'editlog' }
];

var ACTIONS = {
  'me': { fn: apiMe_ },
  'auth.changeSecret': { fn: apiChangeSecret_, allowMustChange: true },
  'auth.signOut': { fn: apiSignOut_, allowMustChange: true },
  'user.language': { fn: apiLanguage_ },
  'modules.list': { p: 'cfg.module_switch.view', fn: apiModules_ },
  'modules.switch': { p: 'cfg.module_switch.switch', fn: apiModuleSwitch_ },
  'modules.apply': { p: 'cfg.module_switch.switch', fn: apiModuleApply_ },
  'users.list': { p: 'mdm.user.view', fn: apiUsers_ },
  'users.save': { p: 'mdm.user.edit', fn: apiUserSave_ },
  'users.resetPin': { p: 'mdm.user.reset_secret', fn: apiUserReset_ },
  'company.get': { p: 'mdm.company.view', fn: apiCompany_ },
  'company.save': { p: 'mdm.company.edit', fn: apiCompanySave_ },
  'company.logo': { p: 'mdm.company.edit', fn: apiCompanyLogo_ },
  'company.colours': { p: 'mdm.company.edit', fn: apiCompanyColours_ },
  'numbers.list': { p: 'mdm.number_series.view', fn: apiNumbers_ },
  'numbers.save': { p: 'mdm.number_series.edit', fn: apiNumberSave_ },
  'editlog.list': { p: 'wf.audit_log.view', fn: apiEditLog_ }
};

function api(action, payload, token) {
  try {
    if (action === 'auth.signIn') return Auth.signIn(payload.login, payload.secret, payload.code);
    if (action === 'ui.texts') return { ok: true, data: uiBundle_(payload && payload.lang) };
    if (action === 'brand') return { ok: true, data: dtBrand_() };
    if (typeof Archive !== 'undefined') Archive._memo = {};
    var spec = ACTIONS[action] || (typeof MASTER_ACTIONS !== 'undefined' && MASTER_ACTIONS[action]) || (typeof SALES_ACTIONS !== 'undefined' && SALES_ACTIONS[action]) ||
      (typeof PURCHASE_ACTIONS !== 'undefined' && PURCHASE_ACTIONS[action]) ||
      (typeof SOURCING_ACTIONS !== 'undefined' && SOURCING_ACTIONS[action]) ||
      (typeof ADMIN_ACTIONS !== 'undefined' && ADMIN_ACTIONS[action]) ||
      (typeof ARCHIVE_ACTIONS !== 'undefined' && ARCHIVE_ACTIONS[action]) ||
      (typeof RECEIVING_ACTIONS !== 'undefined' && RECEIVING_ACTIONS[action]) ||
      (typeof STOCKCOUNT_ACTIONS !== 'undefined' && STOCKCOUNT_ACTIONS[action]) ||
      (typeof PAYABLES_ACTIONS !== 'undefined' && PAYABLES_ACTIONS[action]) ||
      (typeof SCORING_ACTIONS !== 'undefined' && SCORING_ACTIONS[action]) ||
      (typeof REGISTER_ACTIONS !== 'undefined' && REGISTER_ACTIONS[action]) ||
      (typeof DEBIT_ACTIONS !== 'undefined' && DEBIT_ACTIONS[action]) ||
      (typeof LANDED_ACTIONS !== 'undefined' && LANDED_ACTIONS[action]) ||
      (typeof JOBWORK_ACTIONS !== 'undefined' && JOBWORK_ACTIONS[action]) ||
      (typeof CREDIT_ACTIONS !== 'undefined' && CREDIT_ACTIONS[action]) ||
      (typeof RECEIVABLE_ACTIONS !== 'undefined' && RECEIVABLE_ACTIONS[action]) ||
      (typeof EXTRA_ACTIONS !== 'undefined' && EXTRA_ACTIONS[action]);
    if (!spec) return { ok: false, errors: [{ code: 'unknown', message: 'Unknown action' }] };
    var user = Auth.user(token);
    if (user.mustChange && !spec.allowMustChange) return { ok: false, mustChange: true, errors: [{ code: 'must_change', message: 'signin.change_pin' }] };
    if (spec.p && !user.can(spec.p)) return { ok: false, errors: [{ code: 'no_access', message: 'msg.no_access' }] };
    if (spec.any && !spec.any.some(function (c) { return user.can(c); })) return { ok: false, errors: [{ code: 'no_access', message: 'msg.no_access' }] };
    var data = payload && payload.archived && ARCHIVE_READS[action] ? Store.withArchive(function () { return spec.fn(payload, user); }) : spec.fn(payload || {}, user);
    return { ok: true, data: dtJsonSafe_(data) };
  } catch (e) {
    if (e instanceof DtError) return { ok: false, session: e.code === 'session', errors: e.errors.length ? e.errors : [{ code: e.code, message: e.message }] };
    console.error(e && e.stack || e);
    return { ok: false, errors: [{ code: 'server', message: 'Something went wrong: ' + (e && e.message) }] };
  }
}

/** Lists and screens that can show archived records when asked (payload.archived). */
var ARCHIVE_READS = { 'requests.list': 1, 'requests.get': 1, 'po.list': 1, 'po.get': 1, 'pbills.list': 1, 'pbills.get': 1, 'orders.list': 1, 'orders.get': 1, 'invoices.list': 1, 'invoices.get': 1, 'parties.list': 1, 'parties.get': 1, 'items.list': 1, 'items.get': 1 };
function dtJsonSafe_(v) { return JSON.parse(JSON.stringify(v, function (k, x) { return k === '_row' ? undefined : x; })); }

function uiBundle_(lang) {
  lang = ['en', 'hi', 'ml'].indexOf(lang) >= 0 ? lang : 'en';
  var text = {}, icons = {};
  Store.all('cfg.ui_text').forEach(function (r) { text[r.key] = r[lang] || r.en; });
  Store.all('cfg.ui_action').forEach(function (r) { icons[r.action] = { icon: r.icon, caption: r['caption_' + lang] || r.caption_en, module: r.module }; });
  return { lang: lang, text: text, icons: icons };
}

// ---------------------------------------------------------------- actions
function apiMe_(p, user) {
  var tiles = TILES.filter(function (t) { return (t.any ? t.any.some(function (x) { return user.can(x); }) : user.can(t.p)) && (!t.setting || Config.setting(user.companyId, t.setting[0], '') === t.setting[1]); }).map(function (t) { return { a: t.a, page: t.page }; });
  var waiting = Store.find('wf.approval_step', function (s) { return s.assignee_user_id === user.id && !s.decision; }).length;
  return { id: user.id, name: user.name, lang: user.lang, company: user.companyName, roles: user.roles, level: user.level,
    isDigiTrans: user.isDigiTrans, mustChange: user.mustChange, tiles: tiles, waiting: waiting, ui: uiBundle_(user.lang), logo: dtLogo_(user.companyId), colours: dtColours_(user.companyId), unread: typeof dtUnread_ === 'function' ? dtUnread_(user) : 0 };
}

function apiChangeSecret_(p, user) {
  var u = Store.get('mdm.user', user.id), s = String(p.secret || '');
  var company = Store.all('mdm.company')[0];
  if (u.auth_method === 'pin' ? !/^\d{6}$/.test(s) : s.length < 8) throw new DtError('invalid', 'invalid', [{ field: 'secret', code: 'weak', message: u.auth_method === 'pin' ? 'Use 6 digits' : 'Use at least 8 characters' }]);
  if (/^(\d)\1{5}$/.test(s) || s === '123456' || s === '246810') throw new DtError('invalid', 'invalid', [{ field: 'secret', code: 'weak', message: 'Choose a less obvious PIN' }]);
  if (s !== String(p.confirm || '')) throw new DtError('invalid', 'invalid', [{ field: 'confirm', code: 'mismatch', message: 'The two entries differ' }]);
  var salt = dtRandomToken_();
  Tx.run('change_secret', user, function (tx) { tx.update('mdm.user', user.id, { secret_hash: dtHashSecret_(s, salt), secret_salt: salt, must_change_secret: false }); });
  return { changed: true };
}

function apiSignOut_(p, user) {
  CacheService.getScriptCache().remove('s:' + Auth._h(p.token || ''));
  var row = Store.find('cfg.session', function (x) { return x.token_hash === Auth._h(p.token || ''); })[0];
  if (row) { var r = {}; Object.keys(row).forEach(function (k) { if (k !== '_row') r[k] = row[k]; }); r.ended_at = new Date(); Store.apply('cfg.session', [], [{ id: row.id, row: r }]); }
  return { signedOut: true };
}

function apiLanguage_(p, user) {
  if (['en', 'hi', 'ml'].indexOf(p.lang) < 0) throw new DtError('invalid', 'invalid', [{ field: 'lang', message: 'Unknown language' }]);
  Tx.run('language', user, function (tx) { tx.update('mdm.user', user.id, { ui_language: p.lang }); });
  return uiBundle_(p.lang);
}

function apiModules_(p, user) {
  var cat = Store.all('cfg.module');
  var sw = {}; Store.find('cfg.module_switch', function (r) { return r.company_id === user.companyId; }).forEach(function (r) { sw[r.module_code] = r; });
  var profiles = Store.find('mdm.company_profile', function (r) { return r.company_id === user.companyId; }).map(function (r) { return r.profile_code; });
  return { profiles: profiles, modules: cat.map(function (m) {
    var s = sw[m.code] || {};
    return { code: m.code, name: m.name, kind: m.kind, mandatory: dtBool_(m.mandatory), dependsOn: JSON.parse(m.depends_on || '[]'),
      on: dtBool_(s.is_on) || dtBool_(m.mandatory), id: s.id, version: s.version };
  }).filter(function (m) { return user.isDigiTrans || m.on; }),   // the client sees what it has; DigiTrans sees the whole catalogue
  canSwitch: user.isDigiTrans && user.can('cfg.module_switch.switch') };
}

function apiModuleSwitch_(p, user) { return apiModuleApply_({ changes: [{ code: p.code, on: !!p.on }], reason: p.reason, confirm: p.confirm }, user); }

/** Several module changes checked together and saved in one go: dependencies are judged on the state after all of them. */
function apiModuleApply_(p, user) {
  if (!user.isDigiTrans) throw new DtError('no_access', 'msg.no_access');   // switched on after purchase and a workflow study: DigiTrans only
  var cat = {}; Store.all('cfg.module').forEach(function (m) { cat[m.code] = m; });
  var now = Modules.on(user.companyId), after = {}, changes = [], seen = {};
  Object.keys(now).forEach(function (k) { if (now[k]) after[k] = true; });
  (p.changes || []).forEach(function (c) {
    var m = cat[c.code];
    if (!m) throw new DtError('invalid', 'Unknown module ' + c.code);
    if (seen[c.code]) return; seen[c.code] = true;
    if (dtBool_(m.mandatory)) throw new DtError('invalid', m.code + ' is always on');
    if (!!c.on === !!now[c.code]) return;   // no change
    changes.push({ code: c.code, on: !!c.on });
    if (c.on) after[c.code] = true; else delete after[c.code];
  });
  if (!changes.length) throw new DtError('invalid', 'Nothing to change');
  var problems = [];
  Object.keys(after).forEach(function (k) {
    var m = cat[k]; if (!m) return;
    var miss = JSON.parse(m.depends_on || '[]').filter(function (d) { return !after[d] && !dtBool_((cat[d] || {}).mandatory); });
    if (miss.length) problems.push(k + ' needs ' + miss.join(', '));
  });
  if (problems.length) throw new DtError('invalid', 'These changes leave modules without what they need: ' + problems.join('; '));
  var open = [];
  changes.forEach(function (c) { if (!c.on) dtOpenDocs_(c.code, user).forEach(function (x) { open.push(c.code + ': ' + x); }); });
  if (open.length && !p.confirm) return { needConfirm: true, open: open.slice(0, 50) };
  var rows = {}; Store.find('cfg.module_switch', function (r) { return r.company_id === user.companyId; }).forEach(function (r) { rows[r.module_code] = r; });
  Tx.run('module_switch', user, function (tx) {
    changes.forEach(function (c) {
      var s = rows[c.code], v = { is_on: c.on, changed_by: user.id, changed_at: new Date(), reason: p.reason || '' };
      if (s) tx.update('cfg.module_switch', s.id, v); else tx.insert('cfg.module_switch', Object.assign({ module_code: c.code }, v));
      tx.log('cfg.module_switch', c.code, 'switch', (c.on ? 'on' : 'off') + (p.reason ? ': ' + p.reason : ''));
    });
  });
  var out = apiModules_({}, Auth.context(Store.get('mdm.user', user.id), Store.all('mdm.company')[0], user.sessionRef));
  out.applied = changes;
  return out;
}

/** Open documents that would become read-only if a module is switched off. */
function dtOpenDocs_(code, user) {
  var out = [];
  if (code === 'C3') Store.find('sales.sales_order', function (r) { return ['closed', 'cancelled', 'invoiced'].indexOf(r.status) < 0; }).forEach(function (r) { out.push('Order ' + r.so_no); });
  if (code === 'X1') Store.find('sales.delivery', function (r) { return ['delivered', 'returned'].indexOf(r.status) < 0; }).forEach(function (r) { out.push('Delivery ' + r.delivery_no); });
  if (code === 'C5') Store.find('fin.receipt', function (r) { return r.status === 'draft'; }).forEach(function (r) { out.push('Receipt ' + r.receipt_no); });
  return out.slice(0, 50);
}

function apiUsers_(p, user) {
  var roles = Store.all('mdm.role').filter(function (r) { return r.code !== 'DT_SUPER' || user.isDigiTrans; });
  var ur = Store.all('mdm.user_role');
  var users = Store.all('mdm.user').filter(function (u) { return !dtBool_(u.is_protected) || user.isDigiTrans; }).map(function (u) {
    return { id: u.id, version: u.version, login: u.login, name: u.display_name, kind: u.user_kind, method: u.auth_method, lang: u.ui_language,
      status: u.status, protected: dtBool_(u.is_protected), mustChange: dtBool_(u.must_change_secret),
      roles: ur.filter(function (x) { return x.user_id === u.id && !x.valid_to; }).map(function (x) { var r = Store.get('mdm.role', x.role_id); return r ? r.code : ''; }) };
  });
  return { users: users, roles: roles.map(function (r) { return { code: r.code, name: r.name, level: r.authority_level }; }), canEdit: user.can('mdm.user.edit'), canReset: user.can('mdm.user.reset_secret'), canAccess: user.can('mdm.user_permission.edit'), me: user.id };
}

function apiUserSave_(p, user) {
  var roles = {}; Store.all('mdm.role').forEach(function (r) { roles[r.code] = r; });
  var want = (p.roles || []).filter(function (c) { return roles[c]; });
  if (want.indexOf('DT_SUPER') >= 0 && !user.isDigiTrans) throw new DtError('no_access', 'msg.no_access');
  if (want.indexOf('CLIENT_SUPER') >= 0 && !(user.isDigiTrans || user.roles.indexOf('CLIENT_SUPER') >= 0)) throw new DtError('no_access', 'msg.no_access');
  var pin = null, result = {};
  Tx.run('user_save', user, function (tx) {
    var id = p.id;
    if (id) {
      var before = Store.get('mdm.user', id);
      if (dtBool_(before.is_protected) && !(user.isDigiTrans && user.id === id)) throw new DtError('no_access', 'msg.no_access');
      tx.update('mdm.user', id, { login: String(p.login).trim().toLowerCase(), display_name: p.name, ui_language: p.lang || 'en', status: p.status || 'active', auth_method: p.method || 'pin' }, p.version);
    } else {
      pin = String(Math.floor(100000 + Math.random() * 900000));
      var salt = dtRandomToken_();
      var row = tx.insert('mdm.user', { login: String(p.login || '').trim().toLowerCase(), display_name: p.name, user_kind: 'employee', auth_method: p.method || 'pin',
        secret_hash: dtHashSecret_(pin, salt), secret_salt: salt, must_change_secret: true, mfa_enabled: false, ui_language: p.lang || 'en',
        default_branch_id: user.branchId, failed_attempts: 0, is_protected: false, status: 'active' });
      id = row.id;
    }
    var current = Store.find('mdm.user_role', function (x) { return x.user_id === id && !x.valid_to; });
    current.forEach(function (x) {
      var code = (Store.get('mdm.role', x.role_id) || {}).code;
      if (want.indexOf(code) < 0) {
        if (code === 'DT_SUPER' && !user.isDigiTrans) return;
        tx.update('mdm.user_role', x.id, { valid_to: new Date() });
      }
    });
    want.forEach(function (code) {
      if (!current.some(function (x) { return (Store.get('mdm.role', x.role_id) || {}).code === code; }))
        tx.insert('mdm.user_role', { user_id: id, role_id: roles[code].id, company_id: '', branch_id: '', valid_from: new Date() });
    });
    result.id = id;
  });
  return { id: result.id, tempPin: pin };
}

function apiUserReset_(p, user) {
  var u = Store.get('mdm.user', p.id);
  if (!u) throw new DtError('not_found', 'Not found');
  if (dtBool_(u.is_protected) && !(user.isDigiTrans && user.id === u.id)) throw new DtError('no_access', 'msg.no_access');
  var pin = String(Math.floor(100000 + Math.random() * 900000)), salt = dtRandomToken_();
  Tx.run('reset_secret', user, function (tx) { tx.update('mdm.user', u.id, { auth_method: 'pin', secret_hash: dtHashSecret_(pin, salt), secret_salt: salt, must_change_secret: true, failed_attempts: 0, locked_until: '' }); });
  return { tempPin: pin };
}

var COMPANY_FIELDS = ['legal_name', 'trade_name', 'constitution', 'pan', 'registration_no', 'address_line1', 'address_line2', 'city', 'district', 'state_code', 'pin_code', 'default_session_timeout_minutes'];
function apiCompany_(p, user) {
  var c = Store.get('mdm.company', user.companyId), out = { id: c.id, version: c.version };
  COMPANY_FIELDS.forEach(function (f) { out[f] = f === 'pan' ? (c.pan_last4 ? '******' + c.pan_last4 : '') : c[f]; });
  out.states = Store.all('mdm.gst_state').map(function (s) { return { code: s.code, name: s.name }; });
  out.constitutions = Config.table('mdm.company').cols.filter(function (x) { return x.n === 'constitution'; })[0].ch.split(',');
  out.export_under_lut = String(Config.setting(user.companyId, 'export.under_lut', 'no')) === 'yes' ? 'yes' : 'no';
  return out;
}
function apiCompanySave_(p, user) {
  var ch = {};
  COMPANY_FIELDS.forEach(function (f) { if (p[f] !== undefined) ch[f] = p[f]; });
  if (ch.pan && /^[A-Z]{5}\d{4}[A-Z]$/.test(String(ch.pan).toUpperCase())) { ch.pan = Crypto.enc(String(ch.pan).toUpperCase()); ch.pan_last4 = String(p.pan).slice(-4).toUpperCase(); }
  else if (ch.pan && String(ch.pan).indexOf('******') === 0) delete ch.pan;
  else if (ch.pan) throw new DtError('invalid', 'invalid', [{ field: 'pan', code: 'format', message: 'PAN looks like ABCDE1234F' }]);
  if (ch.pin_code && !/^\d{6}$/.test(String(ch.pin_code))) throw new DtError('invalid', 'invalid', [{ field: 'pin_code', code: 'format', message: '6 digits' }]);
  var lut = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && x.key === 'export.under_lut'; })[0];
  var wantLut = p.export_under_lut === 'yes' ? 'yes' : p.export_under_lut === 'no' ? 'no' : null;
  Tx.run('company_save', user, function (tx) {
    tx.update('mdm.company', user.companyId, ch, p.version);
    // exports under a Letter of Undertaking (LUT) are billed without IGST
    if (wantLut && lut && lut.value !== wantLut) tx.update('cfg.settings', lut.id, { value: wantLut });
    else if (wantLut && !lut) tx.insert('cfg.settings', { key: 'export.under_lut', value: wantLut, module: 'C2', locked_by_digitrans: false });
  });
  return apiCompany_({}, user);
}

/**
 * Logo shown in the title bar of every screen. The page sends a PNG or JPEG already scaled down (data URL);
 * it is kept as a file in the documents folder and its id in mdm.company.logo_drive_file. remove: true takes it away.
 */
function apiCompanyLogo_(p, user) {
  var c = Store.get('mdm.company', user.companyId), fileId = '';
  if (!p.remove) {
    var m = /^data:(image\/(png|jpeg));base64,([A-Za-z0-9+\/=]+)$/.exec(String(p.dataUrl || ''));
    if (!m) throw new DtError('invalid', 'invalid', [{ field: 'logo', message: 'Use a PNG or JPG picture' }]);
    var bytes = Utilities.base64Decode(m[3]);
    if (bytes.length > 200 * 1024) throw new DtError('invalid', 'invalid', [{ field: 'logo', message: 'The picture is too large (200 KB at most)' }]);
    var folder = DriveApp.getFolderById(dtProps_().getProperty('DOCS_FOLDER_ID'));
    fileId = folder.createFile(Utilities.newBlob(bytes, m[1], 'logo.' + (m[2] === 'png' ? 'png' : 'jpg'))).getId();
  }
  var old = c.logo_drive_file;
  try {
    Tx.run(p.remove ? 'logo_remove' : 'logo_upload', user, function (tx) { tx.update('mdm.company', c.id, { logo_drive_file: fileId }); });
  } catch (e) {
    if (fileId) DriveApp.getFileById(fileId).setTrashed(true);
    if (e instanceof DtError && e.errors.length) throw new DtError('invalid', 'invalid', [{ field: 'logo', message: 'Complete and save the company details first (missing: ' + e.errors.map(function (x) { return x.field; }).join(', ') + ')' }]);
    throw e;
  }
  if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) { /* already gone */ } }
  Cache_.drop('logo:' + c.id);
  return { logo: dtLogo_(c.id) };
}

/** The company's logo as a data URL (cached), or ''. */
function dtLogo_(companyId) {
  var c = Store.get('mdm.company', companyId);
  if (!c || !c.logo_drive_file) return '';
  var key = 'logo:' + c.id, hit = Cache_.get(key);
  if (hit && hit.f === c.logo_drive_file) return hit.u;
  try {
    var blob = DriveApp.getFileById(c.logo_drive_file).getBlob();
    var u = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
    Cache_.put(key, { f: c.logo_drive_file, u: u });
    return u;
  } catch (e) { return ''; }
}

/** Corporate colours (cfg.settings brand.primary / brand.accent); empty means the standard DigiTrans colours. */
function dtColours_(companyId) {
  return { primary: Config.setting(companyId, 'brand.primary', ''), accent: Config.setting(companyId, 'brand.accent', '') };
}
function apiCompanyColours_(p, user) {
  var want = { 'brand.primary': String(p.primary || '').toUpperCase(), 'brand.accent': String(p.accent || '').toUpperCase() };
  Object.keys(want).forEach(function (k) { if (want[k] && !/^#[0-9A-F]{6}$/.test(want[k])) throw new DtError('invalid', 'invalid', [{ field: k === 'brand.primary' ? 'primary' : 'accent', message: 'Pick a colour' }]); });
  Tx.run('brand_colours', user, function (tx) {
    Object.keys(want).forEach(function (k) {
      var row = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && x.key === k; })[0];
      if (row) { if (row.value !== want[k]) tx.update('cfg.settings', row.id, { value: want[k] }); }
      else tx.insert('cfg.settings', { key: k, value: want[k], module: 'CORE', locked_by_digitrans: false });
    });
  });
  return { colours: dtColours_(user.companyId) };
}
/** Document numbers: the format and next number of each kind of document in the current year, with a preview. */
function apiNumbers_(p, user) {
  var fy = Ledger.year(user, new Date());
  var rows = Store.find('mdm.number_series', function (r) { return r.company_id === user.companyId && r.fiscal_year_id === fy.id; });
  return { year: fy.name, canEdit: user.can('mdm.number_series.edit'), rows: rows.map(function (r) {
    var ctx = { fy: fy.name, date: new Date() };
    return { id: r.id, version: r.version, type: r.document_type, pattern: r.pattern, next: Number(r.next_number),
      preview: [Numbers.format(r.pattern, Number(r.next_number), ctx), Numbers.format(r.pattern, Number(r.next_number) + 1, ctx)], problems: Numbers.check(r.document_type, r.pattern, ctx) };
  }).sort(function (a, b) { return Object.keys(NUMBER_TARGETS).indexOf(a.type) - Object.keys(NUMBER_TARGETS).indexOf(b.type); }) };
}
function apiNumberSave_(p, user) {
  var r = Store.get('mdm.number_series', p.id); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var fy = Store.get('mdm.fiscal_year', r.fiscal_year_id) || {}, pattern = String(p.pattern || '').trim(), next = Number(p.next);
  var probs = Numbers.check(r.document_type, pattern, { fy: fy.name, date: new Date() }), errs = probs.map(function (m) { return { field: 'pattern', message: m }; });
  // the running number may move forward, never back: going back could repeat numbers already issued
  if (!(next >= 1) || Math.floor(next) !== next) errs.push({ field: 'next', message: 'Enter a whole number' });
  else if (next < Number(r.next_number)) errs.push({ field: 'next', message: 'The next number can only go up (it is ' + r.next_number + ' now)' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('number_format', user, function (tx) { tx.update('mdm.number_series', r.id, { pattern: pattern, next_number: next }, p.version); });
  return apiNumbers_({}, user);
}
/** Name and logo for the sign-in screen (no sign-in needed). */
function dtBrand_() {
  var c = Store.all('mdm.company')[0] || {};
  return { name: c.trade_name || c.legal_name || 'DigiTrans', logo: c.id ? dtLogo_(c.id) : '', colours: c.id ? dtColours_(c.id) : {} };
}

function apiEditLog_(p, user) {
  var rows = Store.all('wf.audit_log').slice(-200).reverse();
  var names = {}, hidden = {};
  Store.all('mdm.user', true).forEach(function (u) { names[u.id] = u.display_name; if (dtBool_(u.is_protected) && !user.isDigiTrans) hidden[u.id] = true; });
  return rows.map(function (r) {
    // the client never sees the DigiTrans account by name: its changes show as "System"
    return { seq: r.seq, at: r.logged_at, who: hidden[r.user_id] ? '' : (names[r.user_id] || r.job_name || ''), system: !!hidden[r.user_id] || (!r.user_id && !!r.job_name),
      table: r.schema_table, action: r.action, before: r.before, after: r.after, reason: r.reason };
  });
}

/** Field encryption: AES is not built into Apps Script, so values are sealed with an HMAC keystream (key in Script Properties). */
var Crypto = {
  _key: function () { return dtProps_().getProperty('ENC_KEY'); },
  enc: function (plain) {
    var iv = Utilities.getUuid(), bytes = Utilities.newBlob(plain).getBytes(), ks = Crypto._stream(iv, bytes.length);
    var x = bytes.map(function (b, i) { return (b ^ ks[i]) << 24 >> 24; });
    return 'enc1:' + iv + ':' + Utilities.base64Encode(x);
  },
  dec: function (sealed) {
    var parts = String(sealed).split(':'); if (parts[0] !== 'enc1') return sealed;
    var bytes = Utilities.base64Decode(parts[2]), ks = Crypto._stream(parts[1], bytes.length);
    return Utilities.newBlob(bytes.map(function (b, i) { return (b ^ ks[i]) << 24 >> 24; })).getDataAsString();
  },
  _stream: function (iv, n) {
    var out = [], i = 0;
    while (out.length < n) { out = out.concat(Utilities.computeHmacSha256Signature(iv + ':' + (i++), Crypto._key())); }
    return out.slice(0, n);
  }
};
