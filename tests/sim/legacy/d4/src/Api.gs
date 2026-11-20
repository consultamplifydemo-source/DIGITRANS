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
  { a: 'customer', p: 'mdm.customer.view', page: 'customers' },
  { a: 'item', p: 'mdm.item.view', page: 'items' },
  { a: 'stock', p: 'purchase.stock_balance.view', page: 'stock' },
  { a: 'approve', p: 'wf.approval_request.approve', page: 'approvals' },
  { a: 'company', p: 'mdm.company.edit', page: 'company' },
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
  'modules.lock': { p: 'cfg.module_switch.lock', fn: apiModuleLock_ },
  'users.list': { p: 'mdm.user.view', fn: apiUsers_ },
  'users.save': { p: 'mdm.user.edit', fn: apiUserSave_ },
  'users.resetPin': { p: 'mdm.user.reset_secret', fn: apiUserReset_ },
  'company.get': { p: 'mdm.company.view', fn: apiCompany_ },
  'company.save': { p: 'mdm.company.edit', fn: apiCompanySave_ },
  'editlog.list': { p: 'wf.audit_log.view', fn: apiEditLog_ }
};

function api(action, payload, token) {
  try {
    if (action === 'auth.signIn') return Auth.signIn(payload.login, payload.secret, payload.code);
    if (action === 'ui.texts') return { ok: true, data: uiBundle_(payload && payload.lang) };
    var spec = ACTIONS[action] || (typeof MASTER_ACTIONS !== 'undefined' && MASTER_ACTIONS[action]) || (typeof SALES_ACTIONS !== 'undefined' && SALES_ACTIONS[action]);
    if (!spec) return { ok: false, errors: [{ code: 'unknown', message: 'Unknown action' }] };
    var user = Auth.user(token);
    if (user.mustChange && !spec.allowMustChange) return { ok: false, mustChange: true, errors: [{ code: 'must_change', message: 'signin.change_pin' }] };
    if (spec.p && !user.can(spec.p)) return { ok: false, errors: [{ code: 'no_access', message: 'msg.no_access' }] };
    var data = spec.fn(payload || {}, user);
    return { ok: true, data: dtJsonSafe_(data) };
  } catch (e) {
    if (e instanceof DtError) return { ok: false, session: e.code === 'session', errors: e.errors.length ? e.errors : [{ code: e.code, message: e.message }] };
    console.error(e && e.stack || e);
    return { ok: false, errors: [{ code: 'server', message: 'Something went wrong: ' + (e && e.message) }] };
  }
}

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
  var tiles = TILES.filter(function (t) { return user.can(t.p); }).map(function (t) { return { a: t.a, page: t.page }; });
  var waiting = Store.find('wf.approval_step', function (s) { return s.assignee_user_id === user.id && !s.decision; }).length;
  return { id: user.id, name: user.name, lang: user.lang, company: user.companyName, roles: user.roles, level: user.level,
    isDigiTrans: user.isDigiTrans, mustChange: user.mustChange, tiles: tiles, waiting: waiting, ui: uiBundle_(user.lang) };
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
      on: dtBool_(s.is_on) || dtBool_(m.mandatory), locked: dtBool_(s.locked_by_digitrans), id: s.id, version: s.version };
  }), canSwitch: user.can('cfg.module_switch.switch'), canLock: user.can('cfg.module_switch.lock') };
}

function apiModuleSwitch_(p, user) {
  var m = Store.find('cfg.module', function (x) { return x.code === p.code; })[0];
  if (!m) throw new DtError('invalid', 'Unknown module');
  if (dtBool_(m.mandatory)) throw new DtError('invalid', 'This module is always on');
  var s = Store.find('cfg.module_switch', function (r) { return r.company_id === user.companyId && r.module_code === p.code; })[0];
  if (s && dtBool_(s.locked_by_digitrans) && !user.isDigiTrans) throw new DtError('locked', 'DigiTrans has locked this switch');
  var on = !!p.on, cat = Store.all('cfg.module'), sw = Modules.on(user.companyId);
  if (on) {
    var missing = JSON.parse(m.depends_on || '[]').filter(function (d) { return !sw[d]; });
    if (missing.length) throw new DtError('invalid', 'Switch on first: ' + missing.join(', '));
  } else {
    var needers = cat.filter(function (x) { return sw[x.code] && JSON.parse(x.depends_on || '[]').indexOf(p.code) >= 0; }).map(function (x) { return x.code; });
    if (needers.length) throw new DtError('invalid', 'Switch off first: ' + needers.join(', '));
    var open = dtOpenDocs_(p.code, user);
    if (open.length && !p.confirm) return { needConfirm: true, open: open };
  }
  Tx.run('module_switch', user, function (tx) {
    if (s) tx.update('cfg.module_switch', s.id, { is_on: on, changed_by: user.id, changed_at: new Date(), reason: p.reason || '' });
    else tx.insert('cfg.module_switch', { module_code: p.code, is_on: on, locked_by_digitrans: false, changed_by: user.id, changed_at: new Date(), reason: p.reason || '' });
    tx.log('cfg.module_switch', p.code, 'switch', (on ? 'on' : 'off') + (p.reason ? ': ' + p.reason : ''));
  });
  return apiModules_({}, Auth.context(Store.get('mdm.user', user.id), Store.all('mdm.company')[0], user.sessionRef));
}

function apiModuleLock_(p, user) {
  var s = Store.find('cfg.module_switch', function (r) { return r.company_id === user.companyId && r.module_code === p.code; })[0];
  if (!s) throw new DtError('invalid', 'Unknown module');
  Tx.run('module_lock', user, function (tx) { tx.update('cfg.module_switch', s.id, { locked_by_digitrans: !!p.locked, changed_by: user.id, changed_at: new Date() }); });
  return apiModules_({}, user);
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
  return { users: users, roles: roles.map(function (r) { return { code: r.code, name: r.name, level: r.authority_level }; }), canEdit: user.can('mdm.user.edit'), canReset: user.can('mdm.user.reset_secret') };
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
  return out;
}
function apiCompanySave_(p, user) {
  var ch = {};
  COMPANY_FIELDS.forEach(function (f) { if (p[f] !== undefined) ch[f] = p[f]; });
  if (ch.pan && /^[A-Z]{5}\d{4}[A-Z]$/.test(String(ch.pan).toUpperCase())) { ch.pan = Crypto.enc(String(ch.pan).toUpperCase()); ch.pan_last4 = String(p.pan).slice(-4).toUpperCase(); }
  else if (ch.pan && String(ch.pan).indexOf('******') === 0) delete ch.pan;
  else if (ch.pan) throw new DtError('invalid', 'invalid', [{ field: 'pan', code: 'format', message: 'PAN looks like ABCDE1234F' }]);
  if (ch.pin_code && !/^\d{6}$/.test(String(ch.pin_code))) throw new DtError('invalid', 'invalid', [{ field: 'pin_code', code: 'format', message: '6 digits' }]);
  Tx.run('company_save', user, function (tx) { tx.update('mdm.company', user.companyId, ch, p.version); });
  return apiCompany_({}, user);
}

function apiEditLog_(p, user) {
  var rows = Store.all('wf.audit_log').slice(-200).reverse();
  var names = {}; Store.all('mdm.user', true).forEach(function (u) { names[u.id] = u.display_name; });
  return rows.map(function (r) {
    return { seq: r.seq, at: r.logged_at, who: names[r.user_id] || r.job_name || '', table: r.schema_table, action: r.action, before: r.before, after: r.after, reason: r.reason };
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
