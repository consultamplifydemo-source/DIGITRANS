// Drop 25: department dashboards (design work/drop25/dashboards-design.md).
// One engine for every department: a list of widgets in code (DASH_WIDGETS_, filled by Tasks 3 and 4), each a summary of the
// answer its own screen's action gives the person (dtDashCall_ runs that action with its own rights check, never a table read);
// defaults per company in cfg.dashboard_widget (seeded from this list by setupAll, tuned by DigiTrans); a person's own choices and
// an admin's locks in mdm.user_widget. Allowed is worked out on every call: a lock never widens what a person may see.
//
// Widget entry: { id, dept, kind: 'figure'|'chart'|'list', src: action name, params, may(user) (optional), mod (optional),
//   part (optional), slow (bool), open: {page, args} (optional), roles: [role codes] (starting defaults),
//   fn(answer, user, ctx) → {value, compare, unit, rows: [{label, value, sub}], series: [{label, value, value2}], note} }

var DASH_WIDGETS_ = [];
var DASH_DEPTS_ = ['sales', 'purchase', 'stores', 'accounts', 'hr', 'ops', 'mgmt'];
/** The dashboards of a role's department, for a role in no widget's list (a client's own role). */
var DASH_DEPT_OF_ = { D1: ['mgmt'], D2: ['accounts'], D3: ['sales'], D4: ['purchase', 'stores'], D5: ['ops'], D6: ['hr'] };
var DASH_SUPERS_ = ['DT_SUPER', 'CLIENT_SUPER'];

var DASH_ACTIONS = {
  'dash.get': { fn: function (p, u) { return apiDashGet_(p, u); } },   // every widget checks its own action's rights
  'dash.arrange': { any: ['mdm.user_widget.create', 'mdm.user_widget.edit'], fn: function (p, u) { return apiDashArrange_(p, u); } },
  'dash.setFor': { p: 'mdm.user_widget.lock', fn: function (p, u) { return apiDashSetFor_(p, u); } },
  'dash.defaults': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiDashDefaults_(p, u); } },   // DigiTrans only, checked inside
  'dash.defaultsSave': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiDashDefaultsSave_(p, u); } }
};

function dtDashWidget_(id) { for (var i = 0; i < DASH_WIDGETS_.length; i++) if (DASH_WIDGETS_[i].id === id) return DASH_WIDGETS_[i]; return null; }
function dtDashDeptOk_(dept) { if (DASH_DEPTS_.indexOf(dept) < 0) throw new DtError('invalid', 'invalid', [{ field: 'dept', message: 'Unknown dashboard' }]); return dept; }
function dtDashSuper_(user) { return !!user.isDigiTrans || (user.roles || []).indexOf('CLIENT_SUPER') >= 0; }

/**
 * Runs an action's handler as the person, after the same rights check api() makes (dtActionGuard_ in Api.gs), and keeps the answer
 * in the call's memo (ctx) so widgets of one dashboard that read the same screen share it. Throws no_access when the check fails.
 */
function dtDashCall_(user, action, params, ctx) {
  var key = 'call:' + action + ':' + JSON.stringify(params || {});
  if (ctx && Object.prototype.hasOwnProperty.call(ctx, key)) return ctx[key];
  var spec = dtActionSpec_(action);
  if (!spec) throw new DtError('unknown', 'Unknown action ' + action);
  if (!dtActionGuard_(action, spec, user)) throw new DtError('no_access', 'msg.no_access');
  var ans = spec.fn(JSON.parse(JSON.stringify(params || {})), user);   // a copy: handlers may write to their payload
  if (ctx) ctx[key] = ans;
  return ans;
}

/** May the person see this widget: its action's rights, its own condition, its module (on, not hidden for them), its part. */
function dtDashAllowed_(user, w) {
  if (!w) return false;
  var spec = dtActionSpec_(w.src);
  if (!spec || !dtActionGuard_(w.src, spec, user)) return false;
  if (w.mod && user.modules && user.modules[w.mod] === false) return false;
  if (w.mod && user.hiddenModules && user.hiddenModules[w.mod]) return false;
  if (w.part && user.partsOff && dtPartsAllOff_(user.partsOff, [w.part])) return false;
  if (typeof w.may === 'function' && !w.may(user)) return false;
  return true;
}

/** Defaults of a company: {widgetId: {dept, roles, sort, tuned}} from cfg.dashboard_widget, else the registry. */
function dtDashDefaults_(companyId) {
  var out = {}, rows = {};
  try { Store.find('cfg.dashboard_widget', function (r) { return r.company_id === companyId; }).forEach(function (r) { rows[r.widget_id] = r; }); } catch (e) {}   // before setupAll has made the tab
  DASH_WIDGETS_.forEach(function (w, i) {
    var r = rows[w.id];
    out[w.id] = r ? { dept: r.dept || w.dept, roles: dtDashRoles_(r.default_roles), sort: r.sort === '' || r.sort == null ? (i + 1) * 10 : Number(r.sort), tuned: !!r.tuned_by }
      : { dept: w.dept, roles: (w.roles || []).slice(), sort: (i + 1) * 10, tuned: false };
  });
  return out;
}
function dtDashRoles_(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }

/**
 * On by default: a current role of the person is in the widget's roles; else, when none of their roles is in any widget's roles (a
 * client's own role), the widget is of their roles' department (D4 both purchase and stores). The Super admins (DigiTrans and the
 * client's) take the Management defaults (the owner's and GM's widgets there) and have every allowed widget on elsewhere.
 */
function dtDashOnByDefault_(user, w, defaults) {
  var roles = user.roles || [], d = defaults[w.id] || { dept: w.dept, roles: w.roles || [] };
  var hit = function (list) { return list.some(function (c) { return roles.indexOf(c) >= 0; }); };
  if (dtDashSuper_(user)) return d.dept !== 'mgmt' || hit(d.roles) || d.roles.indexOf('OWNER') >= 0 || d.roles.indexOf('GM') >= 0;
  if (hit(d.roles)) return true;
  var listed = Object.keys(defaults).some(function (id) { return hit(defaults[id].roles); });
  if (listed) return false;
  var depts = {};
  Store.all('mdm.role').forEach(function (r) { if (roles.indexOf(r.code) >= 0) (DASH_DEPT_OF_[r.department_code] || []).forEach(function (x) { depts[x] = true; }); });
  return !!depts[d.dept];
}

/** The person's own rows (this company only: the store keeps companies apart). */
function dtDashRows_(userId) {
  var out = {};
  try { Store.find('mdm.user_widget', function (r) { return r.user_id === userId; }).forEach(function (r) { out[r.widget_id] = r; }); } catch (e) {}
  return out;
}

/** Every allowed widget of a dashboard with what the person sees: [{id, kind, shown, locked, lockedBy, sort, open, slow, fromRole}]. */
function dtDashLayout_(user, dept) {
  var defaults = dtDashDefaults_(user.companyId), rows = dtDashRows_(user.id), names = null;
  var out = DASH_WIDGETS_.filter(function (w) { return (defaults[w.id] || {}).dept === dept && dtDashAllowed_(user, w); }).map(function (w) {
    var r = rows[w.id], locked = !!r && dtBool_(r.locked);
    if (locked && !names) names = dtNames_();
    return { id: w.id, kind: w.kind, slow: !!w.slow, open: w.open || null,
      shown: r ? dtBool_(r.shown) : dtDashOnByDefault_(user, w, defaults), fromRole: !r, locked: locked, lockedBy: locked ? names[r.set_by] || '' : '',
      sort: r && r.sort !== '' && r.sort != null ? Number(r.sort) : defaults[w.id].sort };
  });
  out.sort(function (a, b) { return a.sort - b.sort; });
  return out;
}

/** A tile test: the person has one allowed widget on that dashboard. */
function dtDashTile_(dept) {
  return function (user) { return DASH_WIDGETS_.some(function (w) { return w.dept === dept && dtDashAllowed_(user, w); }); };
}

/** dash.get {dept, slow}: the layout and the figures of the widgets shown (quick ones, or with slow the others). One failing widget fails alone. */
function apiDashGet_(p, user) {
  var dept = dtDashDeptOk_(String(p.dept || '')), layout = dtDashLayout_(user, dept), ctx = {}, data = {}, slow = !!p.slow;
  layout.forEach(function (l) {
    if (!l.shown || l.slow !== slow) return;
    var w = dtDashWidget_(l.id);
    try { data[l.id] = w.fn(dtDashCall_(user, w.src, w.params || {}, ctx), user, ctx) || {}; }
    catch (e) { console.error('dashboard widget ' + l.id + ': ' + (e && e.message)); data[l.id] = { failed: true }; }
  });
  return { dept: dept, layout: layout, data: data, canLock: dtDashSuper_(user) || user.can('mdm.user_widget.lock') };
}

/**
 * dash.arrange {dept, items: [{id, shown, sort}], reset}: the person's own choices; only ever their own rows (no user id is taken).
 * A locked widget cannot be shown or hidden by the person (its place may change); reset removes their unlocked rows of the dashboard.
 */
function apiDashArrange_(p, user) {
  var dept = dtDashDeptOk_(String(p.dept || '')), layout = dtDashLayout_(user, dept), by = {}, rows = dtDashRows_(user.id);
  layout.forEach(function (l) { by[l.id] = l; });
  var errs = [], work = [];
  if (p.reset) {
    Object.keys(rows).forEach(function (id) { var w = dtDashWidget_(id), r = rows[id]; if (w && w.dept === dept && !dtBool_(r.locked)) work.push({ del: r }); });
  } else {
    (p.items || []).forEach(function (it) {
      var l = by[it.id]; if (!l) { errs.push({ field: 'id', code: 'no_access', message: 'msg.no_access' }); return; }
      var r = rows[it.id], shown = it.shown === undefined || it.shown === null ? l.shown : !!it.shown;
      var sort = it.sort === undefined || it.sort === null || it.sort === '' ? (r && r.sort !== '' ? r.sort : '') : Number(it.sort);
      if (l.locked && shown !== l.shown) { errs.push({ field: 'locked', code: 'locked', message: 'dash.locked_by' }); return; }
      if (r) { var ch = {}; if (!l.locked && dtBool_(r.shown) !== shown) ch.shown = shown; if (String(r.sort) !== String(sort)) ch.sort = sort; if (Object.keys(ch).length) work.push({ upd: r, ch: ch }); }
      else if (shown !== l.shown || sort !== '') work.push({ ins: { user_id: user.id, widget_id: it.id, shown: shown, sort: sort, locked: false, set_by: user.id, reason: '' } });
    });
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (work.length) Tx.run('dash_arrange', user, function (tx) {
    work.forEach(function (x) {
      if (x.del) tx.update('mdm.user_widget', x.del.id, { deleted_at: new Date() });
      else if (x.upd) tx.update('mdm.user_widget', x.upd.id, x.ch);
      else tx.insert('mdm.user_widget', x.ins);
    });
  });
  return { dept: dept, layout: dtDashLayout_(user, dept) };
}

/** The person another person sets: as the rights check sees them, in the company of the one setting. */
function dtDashTarget_(p, user) {
  var u = Store.get('mdm.user', p.userId); if (!u || u.deleted_at) throw new DtError('not_found', 'Not found');
  if (dtBool_(u.is_protected)) throw new DtError('no_access', 'msg.no_access');   // the DigiTrans account is never set
  if (u.id === user.id) throw new DtError('sod', 'You cannot set your own dashboard here: use Arrange');
  var co = Store.get('mdm.company', user.companyId);
  if (!co || !Auth.companies(u).some(function (c) { return c.id === co.id; })) throw new DtError('not_found', 'Not found');
  return dtPartsApply_(Auth.context(u, co, 'dash'));
}
/** Every allowed widget of a person, by dashboard, for the Access card: [{dept, id, kind, shown, locked, fromRole}]. */
function dtDashWidgetsFor_(target) {
  var out = [];
  DASH_DEPTS_.forEach(function (d) { dtDashLayout_(target, d).forEach(function (l) { out.push({ dept: d, id: l.id, kind: l.kind, shown: l.shown, locked: l.locked, lockedBy: l.lockedBy, fromRole: l.fromRole }); }); });
  return out;
}

/**
 * dash.setFor {userId, items: [{id, shown, locked}], reason}: an admin sets or locks a person's widgets (right mdm.user_widget.lock).
 * Never one's own, never the DigiTrans account; a GM only people below their level (L3, L4), the Super admins anyone. Only widgets
 * allowed for that person. shown null and not locked takes the row away (From role). The person is told.
 */
function apiDashSetFor_(p, user) {
  var t = dtDashTarget_(p, user), reason = String(p.reason || '').trim();
  if (!dtDashSuper_(user) && ['L1', 'L2'].indexOf(t.level) >= 0) throw new DtError('no_access', 'msg.no_access');
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  var rows = dtDashRows_(t.id), defaults = dtDashDefaults_(user.companyId), errs = [], work = [];
  (p.items || []).forEach(function (it) {
    var w = dtDashWidget_(it.id);
    if (!w || !dtDashAllowed_(t, w)) { errs.push({ field: 'id', code: 'no_access', message: 'msg.no_access' }); return; }
    var r = rows[it.id], locked = !!it.locked;
    if ((it.shown === null || it.shown === undefined) && !locked) { if (r) work.push({ del: r, id: w.id }); return; }
    var shown = it.shown === null || it.shown === undefined ? dtDashOnByDefault_(t, w, defaults) : !!it.shown;
    var row = { shown: shown, locked: locked, set_by: user.id, reason: reason };
    if (r) work.push({ upd: r, ch: row, id: w.id }); else work.push({ ins: Object.assign({ user_id: t.id, widget_id: w.id, sort: '' }, row), id: w.id });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (work.length) Tx.run('dash_set_for', user, function (tx) {
    work.forEach(function (x) {
      if (x.del) tx.update('mdm.user_widget', x.del.id, { deleted_at: new Date() });
      else if (x.upd) tx.update('mdm.user_widget', x.upd.id, x.ch);
      else tx.insert('mdm.user_widget', x.ins);
      tx.log('mdm.user', t.id, 'access', 'dashboard ' + x.id + (x.del ? ' from role' : (x.ch || x.ins).locked ? ((x.ch || x.ins).shown ? ' locked shown' : ' locked hidden') : ((x.ch || x.ins).shown ? ' shown' : ' hidden')) + ': ' + reason);
    });
    dtNotify_(tx, t.id, dtDashCaption_('dash.notice_set', t.lang, 'Your dashboard was changed by {name}').replace('{name}', user.name || ''));
  });
  return { userId: t.id, widgets: dtDashWidgetsFor_(dtDashTarget_(p, user)) };
}
function dtDashCaption_(key, lang, dflt) {
  var r = Store.all('cfg.ui_text').filter(function (x) { return x.key === key; })[0];
  return r ? r[lang] || r.en || dflt : dflt;
}

/** dash.defaults: every widget with its dashboard and the roles it starts on for (DigiTrans only). */
function apiDashDefaults_(p, user) {
  if (!user.isDigiTrans) throw new DtError('no_access', 'msg.no_access');
  var d = dtDashDefaults_(user.companyId);
  return { widgets: DASH_WIDGETS_.map(function (w) { return { id: w.id, dept: d[w.id].dept, kind: w.kind, roles: d[w.id].roles, sort: d[w.id].sort, tuned: d[w.id].tuned }; }),
    roles: Store.all('mdm.role').filter(function (r) { return dtRoleOn_(r); }).map(function (r) { return { code: r.code, name: r.name, dept: r.department_code || '' }; }) };
}
/** dash.defaultsSave {widgetId, roles, reason}: DigiTrans tunes the roles a widget starts on for, in this company; setupAll leaves it. */
function apiDashDefaultsSave_(p, user) {
  if (!user.isDigiTrans) throw new DtError('no_access', 'msg.no_access');
  var w = dtDashWidget_(p.widgetId), reason = String(p.reason || '').trim();
  if (!w) throw new DtError('invalid', 'invalid', [{ field: 'widgetId', message: 'Unknown widget' }]);
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  var codes = {}; Store.all('mdm.role').forEach(function (r) { codes[r.code] = true; });
  var roles = (p.roles || []).map(function (c) { return String(c).trim(); }).filter(Boolean);
  var bad = roles.filter(function (c) { return !codes[c]; });
  if (bad.length) throw new DtError('invalid', 'invalid', [{ field: 'roles', message: 'Unknown role ' + bad.join(', ') }]);
  roles = roles.filter(function (c, i) { return roles.indexOf(c) === i; });
  var row = Store.find('cfg.dashboard_widget', function (r) { return r.company_id === user.companyId && r.widget_id === w.id; })[0], d = dtDashDefaults_(user.companyId)[w.id];
  var ch = { default_roles: roles.join(','), tuned_by: user.id, tuned_at: new Date(), tune_reason: reason };
  Tx.run('dash_defaults', user, function (tx) {
    var id = row ? row.id : tx.insert('cfg.dashboard_widget', Object.assign({ widget_id: w.id, dept: d.dept, sort: d.sort }, ch)).id;
    if (row) tx.update('cfg.dashboard_widget', row.id, ch);
    tx.log('cfg.dashboard_widget', id, 'switch', 'Dashboard ' + w.id + ' starts on for ' + (roles.join(', ') || 'nobody') + ': ' + reason);
  });
  return apiDashDefaults_(p, user);
}

/**
 * Seeds a company's defaults from the registry (setupAll step 67 and the group top-up): a row for each widget the company lacks;
 * a row nobody tuned follows the registry's dept, roles and order. rows: the tab's rows (any company); add(rowsToAdd); upd(row, changes).
 */
function dtDashSeed_(companyId, rows, add, upd) {
  var have = {}, n = 0;
  (rows || []).forEach(function (r) { if (r.company_id === companyId && !r.deleted_at) have[r.widget_id] = r; });
  var toAdd = [];
  DASH_WIDGETS_.forEach(function (w, i) {
    var want = { dept: w.dept, default_roles: (w.roles || []).join(','), sort: (i + 1) * 10 }, r = have[w.id];
    if (!r) { toAdd.push(Object.assign({ company_id: companyId, widget_id: w.id, tuned_by: '', tuned_at: '', tune_reason: '' }, want)); return; }
    if (r.tuned_by) return;
    var ch = {}; Object.keys(want).forEach(function (k) { if (String(r[k] == null ? '' : r[k]) !== String(want[k])) ch[k] = want[k]; });
    if (Object.keys(ch).length) { upd(r, ch); n++; }
  });
  if (toAdd.length) add(toAdd);
  return toAdd.length + n;
}
