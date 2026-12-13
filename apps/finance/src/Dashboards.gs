// Drop 25: department dashboards (design work/drop25/dashboards-design.md).
// Finance app: ported from main's Dashboards.gs (Drops 25, 25.1 and their review fixes) with DASH_WIDGETS_ cut to the widgets whose
// screen action the app holds: Sales › Bills overdue; every Accounts widget but Supplier bills on hold (pbills.list); Management
// but Stock value (stores.dashboard) and People and payroll (employees.list). A widget without its action is left out, not stubbed.
// One engine for every department: a list of widgets in code (DASH_WIDGETS_, filled by Tasks 3 and 4), each a summary of the
// answer its own screen's action gives the person (dtDashCall_ runs that action with its own rights check, never a table read);
// defaults per company in cfg.dashboard_widget (seeded from this list by setupAll, tuned by DigiTrans); a person's own choices and
// an admin's locks in mdm.user_widget. Allowed is worked out on every call: a lock never widens what a person may see.
//
// Widget entry: { id, dept, kind: 'figure'|'chart'|'list', src: action name, params ({} or function (user) → {}), may(user) (optional), mod (optional),
//   part (optional), slow (bool), open: {page, args} (optional), roles: [role codes] (starting defaults),
//   fn(answer, user, ctx) → {value, compare, unit, rows: [{label, value, sub}], series: [{label, value, value2}], note} }

var DASH_WIDGETS_ = [];   // filled below (Task 3: Sales, Purchase, Stores; Task 4: the others)
var DASH_DEPTS_ = ['sales', 'accounts', 'mgmt'];   // Finance app: the departments with a widget here
/** The dashboards of a role's department, for a role in no widget's list (a client's own role). */
var DASH_DEPT_OF_ = { D1: ['mgmt'], D2: ['accounts'], D3: ['sales'] };
var DASH_SUPERS_ = ['DT_SUPER', 'CLIENT_SUPER'];
/** Rule 7: a dashboard call stops starting work after DASH_BUDGET_MS_ (test hook DT_DASH_BUDGET_MS_); what is left says late. */
var DASH_BUDGET_MS_ = 8000;
/** List screens that send at most this many rows: a widget whose answer is that long says 200+ (capped). */
var DASH_CAP_ = { 'invoices.list': 200 };

var DASH_ACTIONS = {
  'dash.get': { fn: function (p, u) { return apiDashGet_(p, u); } },   // every widget checks its own action's rights
  'dash.arrange': { any: ['mdm.user_widget.create', 'mdm.user_widget.edit'], fn: function (p, u) { return apiDashArrange_(p, u); } },
  'dash.setFor': { p: 'mdm.user_widget.lock', fn: function (p, u) { return apiDashSetFor_(p, u); } },
  'dash.people': { p: 'mdm.user_widget.lock', fn: function (p, u) { return apiDashPeople_(p, u); } },   // the people whose dashboards one may set (a GM has no Users screen)
  'dash.widgetsFor': { p: 'mdm.user_widget.lock', fn: function (p, u) { return apiDashWidgetsForGet_(p, u); } },   // the Dashboards pop-up on Users, for those without Users › Access
  'dash.defaults': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiDashDefaults_(p, u); } },   // DigiTrans only, checked inside
  'dash.defaultsSave': { p: 'cfg.module_switch.switch', fn: function (p, u) { return apiDashDefaultsSave_(p, u); } }
};

/** A widget's params: fixed, or worked out for the person and the day (params: function (user) → {}). */
function dtDashParams_(w, user) { return typeof w.params === 'function' ? w.params(user) || {} : w.params || {}; }
function dtDashWidget_(id) { for (var i = 0; i < DASH_WIDGETS_.length; i++) if (DASH_WIDGETS_[i].id === id) return DASH_WIDGETS_[i]; return null; }
function dtDashDeptOk_(dept) { if (DASH_DEPTS_.indexOf(dept) < 0) throw new DtError('invalid', 'invalid', [{ field: 'dept', message: 'Unknown dashboard' }]); return dept; }
function dtDashSuper_(user) { return !!user.isDigiTrans || (user.roles || []).indexOf('CLIENT_SUPER') >= 0; }

/**
 * Runs an action's handler as the person, after the same rights check api() makes (dtActionGuard_ in Api.gs), and keeps the answer
 * in the call's memo (ctx) so widgets of one dashboard that read the same screen share it. Throws no_access when the check fails.
 */
function dtDashCall_(user, action, params, ctx) {
  var key = 'call:' + action + ':' + JSON.stringify(params || {});
  if (ctx && Object.prototype.hasOwnProperty.call(ctx, key)) return dtDashClone_(ctx[key]);
  if (ctx && ctx._deadline && Date.now() > ctx._deadline) throw new DtError('late', 'Out of time');   // rule 7: no new screen read once the budget is spent
  var spec = dtActionSpec_(action);
  if (!spec) throw new DtError('unknown', 'Unknown action ' + action);
  if (!dtActionGuard_(action, spec, user)) throw new DtError('no_access', 'msg.no_access');
  var ans = spec.fn(JSON.parse(JSON.stringify(params || {})), user);   // a copy: handlers may write to their payload
  if (ctx) ctx[key] = ans;
  return dtDashClone_(ans);   // each widget gets its own copy: one cannot change the answer another reads
}
/** A deep copy that keeps dates as dates. */
function dtDashClone_(x) {
  if (x === null || typeof x !== 'object') return x;
  if (x instanceof Date) return new Date(x.getTime());
  if (Array.isArray(x)) return x.map(dtDashClone_);
  var o = {}; Object.keys(x).forEach(function (k) { o[k] = dtDashClone_(x[k]); }); return o;
}

/** May the person see this widget: its action's rights, its own condition, its module (on, not hidden for them), its part. */
function dtDashAllowed_(user, w) {
  if (!w) return false;
  var spec = dtActionSpec_(w.src);
  if (!spec || !dtActionGuard_(w.src, spec, user)) return false;
  if (w.mod && user.modules && user.modules[w.mod] === false) return false;
  if (w.mod && user.hiddenModules && user.hiddenModules[w.mod]) return false;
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
function dtDashOnByDefault_(user, w, defaults, pre) {
  var roles = user.roles || [], d = defaults[w.id] || { dept: w.dept, roles: w.roles || [] };
  var hit = function (list) { return list.some(function (c) { return roles.indexOf(c) >= 0; }); };
  if (dtDashSuper_(user)) return d.dept !== 'mgmt' || hit(d.roles) || d.roles.indexOf('OWNER') >= 0 || d.roles.indexOf('GM') >= 0;
  if (hit(d.roles)) return true;
  pre = pre || dtDashPre_(user, defaults);
  return !pre.listed && !!pre.depts[d.dept];
}
/** Worked out once per person and layout (not per widget): is any of their roles in a widget's list, and their roles' dashboards. */
function dtDashPre_(user, defaults) {
  var roles = user.roles || [], depts = {};
  var listed = Object.keys(defaults).some(function (id) { return defaults[id].roles.some(function (c) { return roles.indexOf(c) >= 0; }); });
  if (!listed) Store.all('mdm.role').forEach(function (r) { if (roles.indexOf(r.code) >= 0) (DASH_DEPT_OF_[r.department_code] || []).forEach(function (x) { depts[x] = true; }); });
  return { listed: listed, depts: depts };
}

/** The person's own rows (this company only: the store keeps companies apart). */
function dtDashRows_(userId) {
  var out = {};
  try { Store.find('mdm.user_widget', function (r) { return r.user_id === userId; }).forEach(function (r) { out[r.widget_id] = r; }); } catch (e) {}
  return out;
}

/** Every allowed widget of a dashboard with what the person sees: [{id, kind, shown, locked, lockedBy, sort, open, slow, fromRole}]. */
function dtDashLayout_(user, dept) {
  var defaults = dtDashDefaults_(user.companyId), rows = dtDashRows_(user.id), names = null, pre = null;
  var out = DASH_WIDGETS_.filter(function (w) { return (defaults[w.id] || {}).dept === dept && dtDashAllowed_(user, w); }).map(function (w) {
    var r = rows[w.id], locked = !!r && dtBool_(r.locked);
    if (locked && !names) names = dtNames_();
    return { id: w.id, kind: w.kind, slow: !!w.slow, open: w.open || null,
      shown: r ? dtBool_(r.shown) : dtDashOnByDefault_(user, w, defaults, pre = pre || dtDashPre_(user, defaults)), fromRole: !r, locked: locked, lockedBy: locked ? names[r.set_by] || '' : '',
      sort: r && r.sort !== '' && r.sort != null ? Number(r.sort) : defaults[w.id].sort };
  });
  out.sort(function (a, b) { return a.sort - b.sort; });
  return out;
}

/** A tile test: the person has one allowed widget on that dashboard. */
function dtDashTile_(dept) {
  return function (user) { var d = dtDashDefaults_(user.companyId); return DASH_WIDGETS_.some(function (w) { return (d[w.id] || {}).dept === dept && dtDashAllowed_(user, w); }); };   // the company's row, else the registry, as the layout
}

/** dash.get {dept, slow}: the layout and the figures of the widgets shown (quick ones, or with slow the others). One failing widget fails alone. */
function apiDashGet_(p, user) {
  var budget = typeof DT_DASH_BUDGET_MS_ === 'number' ? DT_DASH_BUDGET_MS_ : DASH_BUDGET_MS_, t0 = Date.now();
  var dept = dtDashDeptOk_(String(p.dept || '')), layout = dtDashLayout_(user, dept), ctx = { _deadline: t0 + budget }, data = {}, slow = !!p.slow;
  layout.forEach(function (l) {
    if (!l.shown || l.slow !== slow) return;
    if (Date.now() > ctx._deadline) { data[l.id] = { failed: true, late: true }; return; }   // not reached in time: says so, the rest of the page shows
    var w = dtDashWidget_(l.id);
    try {
      var a = dtDashCall_(user, w.src, dtDashParams_(w, user), ctx), cap = DASH_CAP_[w.src], list = Array.isArray(a) ? a : a && Array.isArray(a.rows) ? a.rows : null;
      data[l.id] = w.fn(a, user, ctx) || {};
      if (typeof cap === 'number' && list && list.length >= cap) data[l.id].capped = true;   // the screen sent its most: the count is at least this
    } catch (e) {
      var late = !!(e && e.code === 'late');
      if (!late) console.error('dashboard widget ' + l.id + ': ' + (e && e.message));
      data[l.id] = late ? { failed: true, late: true } : { failed: true };
    }
  });
  return { dept: dept, layout: layout, data: data, canLock: dtDashSuper_(user) || user.can('mdm.user_widget.lock'),
    canArrange: user.can('mdm.user_widget.create') || user.can('mdm.user_widget.edit') };   // Finance app: no Stores dashboard (full)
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
    var defs = dtDashDefaults_(user.companyId);
    Object.keys(rows).forEach(function (id) { var w = dtDashWidget_(id), r = rows[id]; if (w && (defs[w.id] || {}).dept === dept && !dtBool_(r.locked)) work.push({ del: r }); });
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
  return Auth.context(u, co, 'dash');   // Finance app: no products and parts
}
/** The person one may set: dtDashTarget_, and a GM only people below their level (L3, L4); the Super admins anyone. */
function dtDashSetTarget_(p, user) {
  var t = dtDashTarget_(p, user);
  if (!dtDashSuper_(user) && ['L1', 'L2'].indexOf(t.level) >= 0) throw new DtError('no_access', 'msg.no_access');
  return t;
}
/** May this person set that user's dashboard (for the Users list: the same rule as dtDashSetTarget_, from the user's roles). */
function dtDashMaySet_(user, u, levels) {
  if (!user.can('mdm.user_widget.lock') || u.id === user.id || dtBool_(u.is_protected)) return false;
  return dtDashSuper_(user) || ['L1', 'L2'].indexOf(levels || 'L4') < 0;
}
/** The level a user's current roles give (the best of them), as Auth.context works it out. */
function dtDashUserLevel_(u) {
  return Store.find('mdm.user_role', function (x) { return x.user_id === u.id && dtRoleCurrent_(x); })
    .map(function (x) { var r = Store.get('mdm.role', x.role_id); return r && dtRoleOn_(r) && r.authority_level; }).filter(Boolean).sort()[0] || 'L4';   // a switched-off role counts for nothing, as in Auth.context
}
/** dash.people: the active people of this company whose dashboards one may set, by name, with their roles' names. */
function apiDashPeople_(p, user) {
  var names = {}; Store.all('mdm.role').forEach(function (r) { names[r.id] = r.name; });
  var people = Store.all('mdm.user').filter(function (u) {
    return !u.deleted_at && u.status === 'active' && Auth.companies(u).some(function (c) { return c.id === user.companyId; }) && dtDashMaySet_(user, u, dtDashUserLevel_(u));
  }).map(function (u) {
    return { id: u.id, name: u.display_name, roles: Store.find('mdm.user_role', function (x) { return x.user_id === u.id && dtRoleCurrent_(x); }).map(function (x) { return names[x.role_id] || ''; }).filter(Boolean) };
  });
  return { people: people.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }) };
}
/** dash.widgetsFor {userId}: a person's widgets for the Dashboards card (right mdm.user_widget.lock, the same people as dash.setFor). */
function apiDashWidgetsForGet_(p, user) {
  var t = dtDashSetTarget_(p, user);
  return { userId: t.id, name: t.name || '', widgets: dtDashWidgetsFor_(t) };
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
  var t = dtDashSetTarget_(p, user), reason = String(p.reason || '').trim();
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  var rows = dtDashRows_(t.id), defaults = dtDashDefaults_(user.companyId), pre = dtDashPre_(t, defaults), errs = [], work = [];
  (p.items || []).forEach(function (it) {
    var w = dtDashWidget_(it.id);
    if (!w || !dtDashAllowed_(t, w)) { errs.push({ field: 'id', code: 'no_access', message: 'msg.no_access' }); return; }
    var r = rows[it.id], locked = !!it.locked;
    if (r && dtBool_(r.locked) && !dtDashSuper_(user) && dtDashSuperUser_(r.set_by)) { errs.push({ field: 'locked', code: 'locked', message: 'dash.locked_super' }); return; }   // a lock set by a Super admin stays theirs
    if ((it.shown === null || it.shown === undefined) && !locked) { if (r) work.push({ del: r, id: w.id }); return; }
    var shown = it.shown === null || it.shown === undefined ? dtDashOnByDefault_(t, w, defaults, pre) : !!it.shown;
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
/** Is this user one of the Super admins (the DigiTrans account, or a current Super admin role that is on)? */
function dtDashSuperUser_(userId) {
  var u = userId && Store.get('mdm.user', userId); if (!u) return false;
  if (dtBool_(u.is_protected)) return true;
  return Store.find('mdm.user_role', function (x) { return x.user_id === u.id && dtRoleCurrent_(x); }).some(function (x) { var r = Store.get('mdm.role', x.role_id); return r && dtRoleOn_(r) && DASH_SUPERS_.indexOf(r.code) >= 0; });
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
    roles: Store.all('mdm.role').map(function (r) { return { code: r.code, name: r.name, dept: r.department_code || '', on: dtRoleOn_(r) }; }) };   // switched-off roles too, for their names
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

/* ---------------------------------------------------------------- Task 3: Sales, Purchase and Stores widgets
 * Each fn only summarises the answer of its screen's action (as the person); a second answer it needs (last month) comes through
 * dtDashCall_ too. Lists give at most 5 rows {label, sub, value, statusKey}; value is the count (or the total where said); amounts are
 * numbers (the page formats them). open.args are the screen's own filter state (S.<key> = value) set before it opens.
 */
function dtDashTop_(rows, map) { return (rows || []).slice(0, 5).map(map); }
function dtDashSum_(rows, f) { return Ledger.r2((rows || []).reduce(function (t, r) { return t + (Number(f(r)) || 0); }, 0)); }
function dtDashMonths_(n) { var t = dtDay_(), out = []; for (var i = n - 1; i >= 0; i--) { var d = new Date(t.getFullYear(), t.getMonth() - i, 1); out.push(d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2)); } return out; }
/** Per name (customer, vendor) the sum of a figure, largest first, top 5 as rows. */
function dtDashBy_(rows, name, val) {
  var by = {}, n = {}; (rows || []).forEach(function (r) { var k = name(r) || ''; by[k] = Ledger.r2((by[k] || 0) + (Number(val(r)) || 0)); n[k] = (n[k] || 0) + 1; });
  return Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).slice(0, 5).map(function (k) { return { label: k, value: by[k], count: n[k] }; });
}
var DASH_CAPS_ = { rows: null, keys: null };
/** A status's caption key that the dictionary has: status.<code> (as the page's chips), else opt.<code>, else '' (the page then words the code). */
function dtDashStatus_(s) {
  var rows = Store.all('cfg.ui_text'), keys = DASH_CAPS_.rows === rows ? DASH_CAPS_.keys : null;   // the key list built once per read of the captions
  if (!keys) { keys = {}; rows.forEach(function (r) { keys[r.key] = true; }); DASH_CAPS_.rows = rows; DASH_CAPS_.keys = keys; }
  return keys['status.' + s] ? 'status.' + s : keys['opt.' + s] ? 'opt.' + s : '';
}

DASH_WIDGETS_.push(
  // ---- Sales
  { id: 'sales_overdue', dept: 'sales', kind: 'list', src: 'invoices.list', params: { overdue: true }, roles: ['SALES_MGR', 'ACC_MGR'], open: { page: 'bills', args: { bOver: true } },
    // the total the Bills › Overdue banner shows, and the 5 customers owing most
    fn: function (a) { return { value: dtDashSum_(a, function (b) { return b.balance; }), unit: 'INR', count: a.length, rows: dtDashBy_(a, function (b) { return b.customer; }, function (b) { return b.balance; }).map(function (x) { return { label: x.label, value: x.value, sub: x.count }; }) }; } }
);

/* ---------------------------------------------------------------- Task 4: Accounts, HR, Production and operations, Management
 * As Task 3: each fn summarises its own screen's answer for the person. Where a screen checks the person inside its handler (no p/any),
 * may is that screen's own condition (statements: dtSides_).
 * Management reuses the Accounts, Stores, Sales and Purchase answers, so its figures equal those widgets' for the same person.
 */
function dtDashMayAct_(u, action) { var s = dtActionSpec_(action); return !!s && dtActionGuard_(action, s, u); }
/** A second answer the person's widget adds when they may open that screen too; null when they may not. */
function dtDashTry_(user, action, params, ctx) { return dtDashMayAct_(user, action) ? dtDashCall_(user, action, params, ctx) : null; }
/** {from, to} of this month to today (n = 0) or of a whole earlier month (n = -1 …), as yyyy-mm-dd. */
function dtDashMonthRange_(n) {
  var t = dtDay_(), f = new Date(t.getFullYear(), t.getMonth() + (n || 0), 1), e = n ? new Date(t.getFullYear(), t.getMonth() + n + 1, 0) : t;
  return { from: dtYmd_(f), to: dtYmd_(e) };
}
function dtDashProfit_(user, n, ctx) { return dtNum_(dtDashCall_(user, 'fs.get', dtDashMonthRange_(n), ctx).pl.cur.profit); }
// the shared summaries (an Accounts widget and its Management twin call the same one)
function dtDashCash_(a) { var b = a.banks || []; return { value: dtDashSum_(b, function (x) { return x.balance; }), unit: 'INR', count: b.length, rows: dtDashTop_(b, function (x) { return { id: x.id, label: x.name, value: x.balance, statusKey: dtDashStatus_(x.kind), available: x.limit ? x.available : null }; }) }; }
function dtDashRecv_(a) {
  var t = a.totals || { buckets: {} }, over = 0; Object.keys(t.buckets).forEach(function (k) { if (k !== 'not_due') over = Ledger.r2(over + t.buckets[k]); });
  return { value: t.total || 0, overdue: over, unit: 'INR', parties: (a.rows || []).length };
}
function dtDashPayTotal_(user, ctx) { var g = dtDashSides_(user).payable ? dtDashCall_(user, 'statements.ageing', { side: 'payable' }, ctx) : null; return g ? g.totals.total || 0 : null; }
function dtDashSides_(u) { return typeof dtSides_ === 'function' ? dtSides_(u) : {}; }
/** A Schedule III line's figure in a fs.get answer: the profit and loss lines, else the balance sheet's (0 when it has none). */
function dtDashFsLine_(f, line) {
  var hit = null, look = function (rows) { (rows || []).forEach(function (x) { if (x.line === line) hit = dtNum_(x.cur); }); };
  look(f.pl.income); look(f.pl.expenses); look(f.pl.tax);
  if (hit === null) (f.bs.sides || []).forEach(function (sd) { (sd.parts || []).forEach(function (pt) { look(pt.lines); }); });
  return hit === null ? 0 : hit;
}

DASH_WIDGETS_.push(
  // ---- Accounts
  { id: 'acc_cash', dept: 'accounts', kind: 'list', src: 'coa.get', params: {}, roles: ['ACC_MGR', 'ACCOUNTANT', 'CASHIER'], open: { page: 'coa' },
    fn: function (a) { return dtDashCash_(a); } },   // each bank and cash account (Chart of accounts › Bank and cash accounts) and the total
  { id: 'acc_receivable', dept: 'accounts', kind: 'figure', src: 'statements.ageing', params: { side: 'receivable' }, may: function (u) { return !!dtDashSides_(u).receivable; }, roles: ['ACC_MGR', 'ACCOUNTANT'], open: { page: 'statements', args: { pst: { tab: 'ageing', ageSide: 'receivable' } } },
    fn: function (a) { return dtDashRecv_(a); } },   // Ageing › To receive: the total, and what is past its due date
  { id: 'acc_payable', dept: 'accounts', kind: 'list', src: 'payments.open', params: {}, roles: ['ACC_MGR', 'ACCOUNTANT'], open: { page: 'pay' },
    // Pay vendors' overdue and due this week (MSME vendors first); total = Ageing › To pay, as Management's dues
    fn: function (a, user, ctx) {
      var s = a.soon || { late: 0, week: 0, vendors: [] };
      return { value: Ledger.r2(s.late + s.week), late: s.late, week: s.week, unit: 'INR', total: dtDashPayTotal_(user, ctx),
        rows: dtDashTop_(s.vendors, function (v) { return { id: v.partyId, label: v.name, value: Ledger.r2(v.late + v.week), late: v.late, msme: v.msme }; }) };
    } },
  { id: 'acc_tax_due', dept: 'accounts', kind: 'list', src: 'gst.get', params: {}, slow: true, roles: ['ACC_MGR'], open: { page: 'gstReturns' },
    // GST returns of last month (gst.get's due dates, those not filed) and TDS / TCS to deposit (the TDS page's groups), due this month or late
    fn: function (a, user, ctx) {
      var end = dtDashMonthRange_(0).from.slice(0, 7) + '-31', today = dtYmd_(dtDay_()), rows = [], due = (a.q || {}).due || {}, ret = a.ret || {};
      var add = function (label, on, value) { if (on && on <= end) rows.push({ label: label, sub: on, value: value == null ? null : value, late: on < today }); };
      if (!ret.r1Arn) { add('GSTR-1', due.r1); add('IFF', due.iff); }
      if (!ret.r3Arn) { add('GSTR-3B', due.r3b, a.shortTotal || null); add('PMT-06', due.pmt); }
      var td = dtDashTry_(user, 'tdsr.get', {}, ctx);
      if (td) {
        (td.groups || []).forEach(function (g) { add((g.kind === 'tcs' ? 'TCS ' : 'TDS ') + (g.section || ''), g.due, g.amount); });
        (td.forms || []).forEach(function (f) { if (!f.filed && f.count) add((f.form === 'f143' ? 'Form 143 Q' : 'Form 140 Q') + td.quarter, f.due, f.amount); });
      }
      rows.sort(function (x, y) { return x.sub < y.sub ? -1 : x.sub > y.sub ? 1 : 0; });
      return { value: rows.length, late: rows.filter(function (r) { return r.late; }).length, rows: rows.slice(0, 5) };
    } },
  { id: 'acc_profit', dept: 'accounts', kind: 'figure', src: 'fs.get', params: function () { return dtDashMonthRange_(0); }, slow: true, roles: ['ACC_MGR'], open: { page: 'finals', args: { fs: { tab: 'pl' } } },
    // Profit and loss of this month so far, against the whole of last month
    fn: function (a, user, ctx) { return { value: dtNum_(a.pl.cur.profit), compare: dtDashProfit_(user, -1, ctx), unit: 'INR', income: dtNum_(a.pl.cur.income), expenses: dtNum_(a.pl.cur.expenses) }; } },
  { id: 'acc_bank_match', dept: 'accounts', kind: 'figure', src: 'brc.home', params: {}, slow: true, roles: ['ACC_MGR', 'ACCOUNTANT'], open: { page: 'bankRecon' },
    // statement lines still to match, every bank account (each as Bank reconciliation shows it)
    fn: function (a, user, ctx) {
      var rows = (a.banks || []).map(function (b) { var x = b.id === a.bankId ? a : dtDashCall_(user, 'brc.home', { bankId: b.id }, ctx); return { id: b.id, label: b.name, value: x.openCount || 0, sub: x.to || '' }; });
      return { value: rows.reduce(function (t, r) { return t + r.value; }, 0), rows: rows.filter(function (r) { return r.value; }).slice(0, 5) };
    } },
  // ---- Management
  { id: 'mg_month', dept: 'mgmt', kind: 'figure', src: 'fs.get', params: function () { return dtDashMonthRange_(0); }, slow: true, roles: ['OWNER', 'GM'], open: { page: 'finals', args: { fs: { tab: 'pl' } } },
    // the company's profit and loss this month to today, against the whole of last month: revenue from operations (sales), cost of
    // materials and purchases (purchases), profit for the period
    fn: function (a, user, ctx) {
      var l = dtDashCall_(user, 'fs.get', dtDashMonthRange_(-1), ctx);
      return { unit: 'INR', value: dtNum_(a.pl.cur.profit), compare: dtNum_(l.pl.cur.profit), sales: dtDashFsLine_(a, 'revenue_operations'), salesLast: dtDashFsLine_(l, 'revenue_operations'),
        purchases: dtDashFsLine_(a, 'materials_consumed'), purchasesLast: dtDashFsLine_(l, 'materials_consumed') };
    } },
  { id: 'mg_cash', dept: 'mgmt', kind: 'figure', src: 'coa.get', params: {}, roles: ['OWNER', 'GM'], open: { page: 'coa' },
    fn: function (a) { var c = dtDashCash_(a); return { value: c.value, unit: 'INR', count: c.count }; } },
  { id: 'mg_dues', dept: 'mgmt', kind: 'figure', src: 'fs.get', params: function () { return dtDashMonthRange_(0); }, slow: true, roles: ['OWNER', 'GM'], open: { page: 'finals', args: { fs: { tab: 'bs' } } },
    // the balance sheet as on today: trade receivables and trade payables
    fn: function (a) { return { value: dtDashFsLine_(a, 'trade_receivables'), payable: dtDashFsLine_(a, 'trade_payables'), unit: 'INR', asOn: a.to }; } },
  { id: 'mg_approvals', dept: 'mgmt', kind: 'figure', src: 'approvals.list', params: {}, roles: ['OWNER', 'GM'], open: { page: 'approvals' },
    // every approval waiting in the company for those with wf.approval_request.view_all; otherwise only those waiting for the person
    fn: function (a, user) { var all = user.can('wf.approval_request.view_all'); return { value: all ? dtApprovalsWaitingAll_(user) : a.length, mine: a.length, all: all, overdue: a.filter(function (x) { return x.pastDue; }).length }; } },
  { id: 'mg_trend', dept: 'mgmt', kind: 'chart', src: 'fs.get', params: function () { return dtDashMonthRange_(0); }, slow: true, roles: ['OWNER', 'GM'], open: { page: 'finals', args: { fs: { tab: 'pl' } } },
    // 12 months of the profit and loss: revenue from operations against cost of materials and purchases; a month the books cannot give
    // (before the first financial year kept here) is null
    fn: function (a, user, ctx) {
      return { unit: 'INR', series: dtDashMonths_(12).map(function (k, i) {
        var f = null; try { f = i === 11 ? a : dtDashCall_(user, 'fs.get', dtDashMonthRange_(i - 11), ctx); } catch (e) { if (e && e.code === 'late') throw e; f = null; }
        return { label: k, value: f ? dtDashFsLine_(f, 'revenue_operations') : null, value2: f ? dtDashFsLine_(f, 'materials_consumed') : null };
      }) };
    } }
);
/** Every approval request of the company still waiting (submitted or in review); only for holders of wf.approval_request.view_all. */
function dtApprovalsWaitingAll_(user) {
  if (!user.can('wf.approval_request.view_all')) throw new DtError('no_access', 'msg.no_access');
  return Store.find('wf.approval_request', function (r) { return r.company_id === user.companyId && !r.deleted_at && (r.status === 'submitted' || r.status === 'in_review'); }).length;
}
