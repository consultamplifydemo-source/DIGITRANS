/**
 * Drop 8.2.3: job roles. The 18 system roles are always on. The job-role catalogue (75 roles across every module, from the
 * dictionary's role sheet, kind 'job') arrives switched off; an admin (right mdm.role.switch: Super admin, System
 * administrator, Owner) switches the ones the organisation uses on, several at once, with one Update.
 *
 * Off means off everywhere: Auth.context drops a role that is off (dtRoleOn_), so nobody holding it keeps any right from it;
 * the Access screen, notices to role holders and the pickers follow the same rule. Its designation on the org chart
 * (JR-<role>, seed step 25) is switched with it, so new positions cannot be opened for it. Assignments are kept: switching
 * the role on again gives the same people their rights back.
 */
var ROLE_ACTIONS = {
  'jobroles.list': { fn: function (p, u) { return apiJobRoles_(p, u); }, any: ['mdm.role.switch', 'mdm.role.view'] },
  'jobroles.rights': { fn: function (p, u) { return apiJobRoleRights_(p, u); }, any: ['mdm.role.switch', 'mdm.role.view'] },
  'jobroles.apply': { fn: function (p, u) { return apiJobRolesApply_(p, u); }, p: 'mdm.role.switch' }
};
var DEPT_NAMES_ = { D1: 'Management', D2: 'Finance & Accounts', D3: 'Sales & Marketing', D4: 'Purchase & Stores', D5: 'Operations', D6: 'HR & Administration', D7: 'Research & Development' };

function dtRoleHolders_(roleId) {
  var now = new Date(), ids = {};
  Store.find('mdm.user_role', function (r) { return r.role_id === roleId && dtRoleCurrent_(r, now); }).forEach(function (r) { ids[r.user_id] = true; });
  return Store.find('mdm.user', function (u) { return ids[u.id] && u.status === 'active' && !dtBool_(u.is_protected); });
}
function dtJobDesignation_(role) {
  return Store.find('mdm.designation', function (d) { return d.code === ('JR-' + role.code).slice(0, 20) || (d.default_role_id === role.id && String(d.code || '').indexOf('JR-') === 0); })[0] || null;
}
/** The usual line for a job role's designation, from the chart as it is now: the reporting role's own job designation, a designation
 *  given that role, one carrying that role's name, else the top of the chart. */
function dtJobLine_(role, self) {
  var all = Store.find('mdm.designation', function (x) { return x.id !== self.id && x.company_id === self.company_id; });
  var up = role.reports_to_role_code ? Store.find('mdm.role', function (r) { return r.code === role.reports_to_role_code; })[0] : null, d = null;
  if (up) d = all.filter(function (x) { return x.code === ('JR-' + up.code).slice(0, 20); })[0] || all.filter(function (x) { return x.status === 'active' && x.default_role_id === up.id; })[0] ||
    all.filter(function (x) { return x.status === 'active' && (String(x.title).toLowerCase() === String(up.name).toLowerCase() || (up.code === 'OWNER' && /managing director|chief executive|owner/i.test(x.title))); })[0];
  if (!d) d = all.filter(function (x) { return x.status === 'active' && !x.reports_to_designation_id; }).sort(function (a, b) { return (Number(a.grade_level) || 9) - (Number(b.grade_level) || 9); })[0];
  return d ? d.id : '';
}
function apiJobRoles_(p, user) {
  var on = Modules.on(user.companyId), cat = {}; Store.all('cfg.module').forEach(function (m) { cat[m.code] = m; });
  var rights = {}; Store.all('mdm.role_permission').forEach(function (rp) { rights[rp.role_id] = (rights[rp.role_id] || 0) + 1; });
  var byCode = {}; Store.all('mdm.role').forEach(function (r) { byCode[r.code] = r; });
  var roles = Store.all('mdm.role').filter(function (r) { return ['DT_SUPER', 'CLIENT_SUPER', 'STAFF'].indexOf(r.code) < 0; }).map(function (r) {
    var holders = dtRoleHolders_(r.id), mod = r.module_code || '';
    return { id: r.id, code: r.code, name: r.name, kind: r.kind || 'system', dept: r.department_code || '', deptName: DEPT_NAMES_[r.department_code] || 'General', level: r.authority_level || '',
      module: mod, moduleName: mod && cat[mod] ? cat[mod].name : '', moduleOn: !mod || on[mod] !== false, on: dtRoleOn_(r), description: r.description || '',
      reportsTo: r.reports_to_role_code && byCode[r.reports_to_role_code] ? byCode[r.reports_to_role_code].name : '', rights: rights[r.id] || 0,
      holders: holders.map(function (u) { return u.display_name; }), switchedAt: r.switched_at ? new Date(r.switched_at).toISOString() : '', reason: r.switch_reason || '' };
  }).sort(function (a, b) { return (a.dept || 'D9').localeCompare(b.dept || 'D9') || (a.kind === b.kind ? 0 : a.kind === 'system' ? -1 : 1) || a.level.localeCompare(b.level) || a.name.localeCompare(b.name); });
  return { roles: roles, canSwitch: user.can('mdm.role.switch'), onCount: roles.filter(function (r) { return r.kind === 'job' && r.on; }).length, jobCount: roles.filter(function (r) { return r.kind === 'job'; }).length };
}
/** jobroles.rights {code}: what the role lets a person do, by module, in plain words. */
function apiJobRoleRights_(p, user) {
  var r = Store.find('mdm.role', function (x) { return x.code === p.code; })[0]; if (!r) throw new DtError('not_found', 'Not found');
  var cat = {}; Store.all('cfg.module').forEach(function (m) { cat[m.code] = m.name; });
  var perm = {}; Store.all('mdm.permission').forEach(function (x) { perm[x.id] = x; });
  var by = {};
  Store.find('mdm.role_permission', function (rp) { return rp.role_id === r.id; }).forEach(function (rp) {
    var x = perm[rp.permission_id]; if (!x) return; (by[x.module] = by[x.module] || []).push({ code: x.code, action: x.action, label: x.description });
  });
  return { code: r.code, name: r.name, description: r.description || '', modules: Object.keys(by).sort().map(function (m) { return { code: m, name: cat[m] || m, rights: by[m].sort(function (a, b) { return a.label.localeCompare(b.label); }) }; }) };
}
/** jobroles.apply {changes: [{code, on}], reason, confirm}: switch job roles; switching off a role people hold asks first. */
function apiJobRolesApply_(p, user) {
  var reason = String(p.reason || '').trim(), byCode = {}; Store.all('mdm.role').forEach(function (r) { byCode[r.code] = r; });
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why the job roles change' }]);
  var todo = [];
  dtList_(p.changes, 'changes').forEach(function (c) {
    var r = c && byCode[c.code];
    if (!r) throw new DtError('invalid', 'Unknown role ' + dtShown_(c && c.code));
    if ((r.kind || 'system') !== 'job') throw new DtError('invalid', r.name + ' is a system role and is always on');
    if (!!c.on !== dtRoleOn_(r)) todo.push({ role: r, on: !!c.on });
  });
  if (!todo.length) throw new DtError('invalid', 'Nothing to change');
  var affected = [];
  todo.filter(function (t) { return !t.on; }).forEach(function (t) { var h = dtRoleHolders_(t.role.id); if (h.length) affected.push(t.role.name + ': ' + h.map(function (u) { return u.display_name; }).join(', ')); });
  if (affected.length && !p.confirm) return { needConfirm: true, affected: affected };
  Tx.run('job_roles', user, function (tx) {
    todo.forEach(function (t) {
      tx.update('mdm.role', t.role.id, { status: t.on ? 'active' : 'inactive', switched_by: user.id, switched_at: new Date(), switch_reason: reason });
      var d = dtJobDesignation_(t.role);
      // switched on: its designation too, unless the company already uses that title in the department (theirs stays the one in use)
      var clash = d && t.on && Store.find('mdm.designation', function (x) { return x.id !== d.id && x.status === 'active' && String(x.title).toLowerCase() === String(d.title).toLowerCase() && x.department_code === d.department_code; }).length;
      if (d && !clash && (d.status === 'active') !== t.on) {
        var dch = { status: t.on ? 'active' : 'inactive' };
        if (t.on && !d.reports_to_designation_id) { var line = dtJobLine_(t.role, d); if (line) dch.reports_to_designation_id = line; }
        tx.update('mdm.designation', d.id, dch);
      }
      tx.log('mdm.role', t.role.id, 'update', 'Job role ' + t.role.name + (t.on ? ' switched on' : ' switched off') + ': ' + reason);
      if (!t.on) dtRoleHolders_(t.role.id).forEach(function (u) { dtNotify_(tx, u.id, 'The job role ' + t.role.name + ' was switched off: what it let you do is not available until it is switched on again.', 'home'); });
    });
  });
  var out = apiJobRoles_({}, user); out.applied = todo.map(function (t) { return t.role.code; }); return out;
}
