/**
 * Drop 8: HR core, rebuilt from the HRMS study (ATT, DB and ATS projects) on the DigiTrans core.
 *
 * Positions exist before people: the org chart is mdm.position (each reports to a position); a person holds one position,
 * and their designation, department, branch, line manager and department head follow from it. Designations carry the
 * usual line (reports_to_designation_id), so a new position proposes its manager position.
 * Work sites (mdm.work_site) carry the geotag and radius that attendance check-in uses (Drop 8.1).
 * Employees (mdm.employee): the employee ID (always with a letter, so it never looks like a mobile number), sealed
 * Aadhaar, PAN, date of birth and bank account; a second person checks every change of bank details; moves only through
 * hr.position_history (scheduled moves are applied each night); exit ends the person's sign-in at once and is refused while
 * a company asset is still with them (absconded and deceased excepted: the assets are marked).
 * Self-service: every employee who signs in has My profile. At first sign-in they complete their personal record
 * (setting hr.profile_on_first_sign_in); after that a change is a request (hr.profile_change) that HR applies or refuses.
 * Documents: hr.document, in Drive under documents › employees › <ID name>; restricted (HR and the person) or internal
 * (also the line manager). Assets: hr.asset_issue. Nominees: hr.nominee, shares per scheme add up to 100.
 */
var HR_ACTIONS = {
  'hr.lookups': { fn: function (p, u) { return apiHrLookups_(p, u); }, any: ['mdm.employee.view', 'mdm.position.view'] },
  'designations.list': { fn: function (p, u) { return apiDesignations_(p, u); }, p: 'mdm.designation.view' },
  'designations.save': { fn: function (p, u) { return apiDesignationSave_(p, u); }, any: ['mdm.designation.create', 'mdm.designation.edit'] },
  'orgchart.get': { fn: function (p, u) { return apiOrgChart_(p, u); }, p: 'mdm.position.view' },
  'positions.save': { fn: function (p, u) { return apiPositionSave_(p, u); }, any: ['mdm.position.create', 'mdm.position.edit', 'mdm.position.approve'] },
  'positions.approve': { fn: function (p, u) { return apiPositionApprove_(p, u); }, p: 'mdm.position.approve' },
  'worksites.list': { fn: function (p, u) { return apiWorkSites_(p, u); }, p: 'mdm.work_site.view' },
  'worksites.save': { fn: function (p, u) { return apiWorkSiteSave_(p, u); }, any: ['mdm.work_site.create', 'mdm.work_site.edit'] },
  'employees.list': { fn: function (p, u) { return apiEmployees_(p, u); }, p: 'mdm.employee.view' },
  'employees.coming': { fn: function (p, u) { return apiEmpComing_(p, u); }, p: 'mdm.employee.view' },   // Drop 19.62
  'employees.get': { fn: function (p, u) { return apiEmployeeGet_(p, u); }, p: 'mdm.employee.view' },
  'employees.save': { fn: function (p, u) { return apiEmployeeSave_(p, u); }, any: ['mdm.employee.create', 'mdm.employee.edit'] },
  'employees.access': { fn: function (p, u) { return apiEmployeeAccess_(p, u); }, p: 'mdm.employee.access' },
  'employees.link': { fn: function (p, u) { return apiEmployeeLink_(p, u); }, any: ['mdm.employee.access', 'mdm.user.edit'] },   // Drop 19.73
  'employees.unlink': { fn: function (p, u) { return apiEmployeeUnlink_(p, u); }, p: 'mdm.employee.access' },
  'employees.verifyBank': { fn: function (p, u) { return apiEmployeeVerifyBank_(p, u); }, p: 'mdm.employee.bank_verify' },
  'employees.move': { fn: function (p, u) { return apiEmployeeMove_(p, u); }, p: 'hr.position_history.create' },
  'employees.exit': { fn: function (p, u) { return apiEmployeeExit_(p, u); }, p: 'mdm.employee.exit' },
  'employees.docAdd': { fn: function (p, u) { return apiEmpDocAdd_(p, u); }, self: true },
  'employees.docGet': { fn: function (p, u) { return apiEmpDocGet_(p, u); }, self: true },
  'nominees.save': { fn: function (p, u) { return apiNomineesSave_(p, u); }, self: true },
  'assets.issue': { fn: function (p, u) { return apiAssetIssue_(p, u); }, p: 'hr.asset_issue.create' },
  'assets.return': { fn: function (p, u) { return apiAssetReturn_(p, u); }, p: 'hr.asset_issue.edit' },
  'profile.get': { fn: function (p, u) { return apiMyProfile_(p, u); }, self: true },
  'profile.submit': { fn: function (p, u) { return apiProfileSubmit_(p, u); }, self: true },
  'profile.ask': { fn: function (p, u) { return apiProfileAsk_(p, u); }, self: true },
  'profile.changes': { fn: function (p, u) { return apiProfileChanges_(p, u); }, p: 'hr.profile_change.decide' },
  'profile.decide': { fn: function (p, u) { return apiProfileDecide_(p, u); }, p: 'hr.profile_change.decide' }
};

/* ---------------------------------------------------------------- helpers */
function dtEmpOf_(user) {
  var u = Store.get('mdm.user', user.id); if (!u || !u.employee_id) return null;
  var e = Store.get('mdm.employee', u.employee_id); if (e || !Store._co) return e;
  // Drop 8.6.2: a person who moved between group companies has a record in each; in this company it is the one they came from
  var id = u.employee_id, n = 0;
  while (id && n++ < 6) { var x = dtTrEmp_(id); if (!x) return null; if (x.company_id === Store._co) return x; id = x.previous_employee_id; }
  return null;
}
/** The sign-in of an employee record: the user pointing to it, or (Drop 8.6.2) to the record in the company the person moved to. */
function dtUserOfEmp_(e) {
  var u = Store.find('mdm.user', function (x) { return x.employee_id === e.id; })[0]; if (u) return u;
  var next = Store.acrossCompanies(function () { return Store.find('mdm.employee', function (x) { return x.previous_employee_id === e.id; })[0]; });
  return next ? dtUserOfEmp_(next) : null;
}
function dtEmpName_(e) { return e ? (e.display_name || [e.first_name, e.last_name].filter(Boolean).join(' ')) : ''; }
/**
 * Drop 19.62: what comes up for people in the next 7 days (today included): work anniversaries (a whole year since service_from or
 * joining), probation ending, fixed terms ending. People who have left are not listed. For Home, quietly.
 */
function apiEmpComing_(p, user) {
  var today = dtDay_(), end = dtAddDays_(today, 6), out = [];
  var inWeek = function (d) { return d >= today && d <= end; };
  Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e); }).forEach(function (e) {
    var name = dtEmpName_(e), from = e.service_from || e.join_date;
    if (from) { var f = dtDay_(from); for (var y = today.getFullYear(); y <= end.getFullYear(); y++) { var d = new Date(y, f.getMonth(), f.getDate()), n = y - f.getFullYear(); if (n >= 1 && inWeek(d)) out.push({ kind: 'anniversary', id: e.id, name: name, on: dtYmd_(d), years: n }); } }
    if (e.probation_end_date && !e.confirmation_date && inWeek(dtDay_(e.probation_end_date))) out.push({ kind: 'probation', id: e.id, name: name, on: dtYmd_(e.probation_end_date) });
    if (e.fixed_term_end_date && inWeek(dtDay_(e.fixed_term_end_date))) out.push({ kind: 'term', id: e.id, name: name, on: dtYmd_(e.fixed_term_end_date) });
  });
  return { rows: out.sort(function (a, b) { return a.on.localeCompare(b.on) || a.name.localeCompare(b.name); }) };
}
function dtActiveEmp_(e) { return e && !e.deleted_at && e.status !== 'exited'; }
function dtPosTitle_(pos) { if (!pos) return ''; var d = Store.get('mdm.designation', pos.designation_id) || {}; return pos.title || d.title || ''; }
/** Who sits in a position now: its holders, else its acting holder, else the holders of the position that covers it. */
function dtHolders_(posId, seen, idx) {   // HR app (Task 7): idx {byPos: {positionId: [active employees]}} read once by a report
  var pos = Store.get('mdm.position', posId); if (!pos) return [];
  var h = idx ? (idx.byPos[posId] || []).slice() : Store.find('mdm.employee', function (e) { return e.position_id === posId && dtActiveEmp_(e); });
  if (!h.length && pos.acting_holder_employee_id && (!pos.acting_until || dtDay_(pos.acting_until) >= dtDay_())) { var a = Store.get('mdm.employee', pos.acting_holder_employee_id); if (dtActiveEmp_(a)) h = [a]; }
  seen = seen || {};
  if (!h.length && pos.held_by_position_id && !seen[pos.held_by_position_id]) { seen[posId] = true; h = dtHolders_(pos.held_by_position_id, seen, idx); }
  return h;
}
/** The line manager: the holders of the nearest position up the chart that has someone in it (several = the person picks, in Drop 8.2). */
function dtLineManagers_(emp, idx) {
  var pos = Store.get('mdm.position', emp.position_id), seen = {};
  while (pos && pos.reports_to_position_id && !seen[pos.id]) {
    seen[pos.id] = true;
    var up = Store.get('mdm.position', pos.reports_to_position_id); if (!up) break;
    var h = dtHolders_(up.id, null, idx).filter(function (x) { return x.id !== emp.id; });
    if (h.length) return h;
    pos = up;
  }
  return [];
}
/** The department head: the nearest position up the chart (or the person's own) whose designation is a department head; else the department's head position. */
function dtDeptHeads_(emp) {
  var pos = Store.get('mdm.position', emp.position_id), seen = {}, first = true;
  while (pos && !seen[pos.id]) {
    seen[pos.id] = true;
    var d = Store.get('mdm.designation', pos.designation_id) || {};
    if (!first && dtBool_(d.is_department_head)) { var h = dtHolders_(pos.id); if (h.length) return h; }
    first = false;
    pos = pos.reports_to_position_id ? Store.get('mdm.position', pos.reports_to_position_id) : null;
  }
  var own = Store.get('mdm.position', emp.position_id), des = own ? Store.get('mdm.designation', own.designation_id) : null;
  var dept = des ? Store.find('mdm.department', function (x) { return x.code === des.department_code; })[0] : null;
  return dept && dept.head_position_id ? dtHolders_(dept.head_position_id).filter(function (x) { return x.id !== emp.id; }) : [];
}
/** Positions under a position (any depth). */
function dtUnder_(posId) {
  var out = {}, kids = {}; Store.all('mdm.position').forEach(function (p) { if (p.reports_to_position_id) (kids[p.reports_to_position_id] = kids[p.reports_to_position_id] || []).push(p.id); });
  (function walk(id) { (kids[id] || []).forEach(function (k) { if (!out[k]) { out[k] = true; walk(k); } }); })(posId);
  return out;
}
/** Can this person see that employee's record at all: HR rights, or the employee is under them on the chart, or it is themselves. */
function dtCanSeeEmp_(user, emp) {
  if (user.can('mdm.employee.view')) return true;
  var me = dtEmpOf_(user); if (!me) return false;
  if (me.id === emp.id) return true;
  return !!dtUnder_(me.position_id)[emp.position_id];
}
function dtMask_(kind, last4) { if (!last4) return ''; return kind === 'aadhaar' ? 'XXXX XXXX ' + last4 : kind === 'bank' ? '•••• ' + last4 : '******' + last4; }
function dtUnseal_(v) { try { return v ? Crypto.dec(String(v)) : ''; } catch (e) { return ''; } }
function dtDateIn_(v) { if (!v) return ''; var d = new Date(v); return isNaN(d.getTime()) ? 'bad' : dtDay_(d); }

/** The next employee ID from the pattern (setting hr.employee_code_pattern, e.g. E####): the highest number in use + 1. */
function dtNextEmpCode_(user) {
  var pat = String(Config.setting(user.companyId, 'hr.employee_code_pattern', 'E####') || 'E####');
  var m = /^(.*?)(#+)(.*)$/.exec(pat) || ['', 'E', '####', ''], pre = m[1], width = m[2].length, post = m[3], max = 0;
  var rx = new RegExp('^' + pre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\d+)' + post.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
  Store.all('mdm.employee', true).forEach(function (e) { var x = rx.exec(String(e.employee_code || '')); if (x) max = Math.max(max, Number(x[1])); });
  return pre + String(max + 1).padStart(width, '0') + post;
}

/* ---------------------------------------------------------------- lookups */
/** Columns of a table whose module is switched off for the company: a save keeps their old value (Rules.check), so a form leaves them out. */
function dtOffCols_(user, full) {
  var mods = (user && user.modules) || {};
  return Config.table(full).cols.filter(function (c) { return c.m && mods[c.m] === false; }).map(function (c) { return c.n; });
}
function apiHrLookups_(p, user) {
  var des = Store.find('mdm.designation', function (d) { return d.company_id === user.companyId && d.status !== 'inactive'; });
  var depts = {}; Store.all('mdm.department').forEach(function (d) { depts[d.code] = d.name; });
  var positions = Store.find('mdm.position', function (x) { return x.company_id === user.companyId && x.status !== 'abolished'; }).map(function (x) {
    var d = Store.get('mdm.designation', x.designation_id) || {}, filled = Store.find('mdm.employee', function (e) { return e.position_id === x.id && dtActiveEmp_(e); }).length;
    return { id: x.id, title: dtPosTitle_(x), designation: d.title || '', dept: depts[d.department_code] || '', status: x.status, headcount: dtNum_(x.headcount), filled: filled, site: x.work_site_id || '' };
  });
  return {
    designations: des.map(function (d) { return { id: d.id, title: d.title, dept: d.department_code }; }),
    positions: positions,
    sites: Store.find('mdm.work_site', function (s) { return s.company_id === user.companyId && s.status !== 'inactive'; }).map(function (s) { return { id: s.id, name: s.name, kind: s.site_kind, geo: !!(s.latitude && s.longitude) }; }),
    departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }),
    roles: Store.all('mdm.role').filter(function (r) { return ['DT_SUPER'].indexOf(r.code) < 0; }).map(function (r) { return { id: r.id, code: r.code, name: r.name, on: dtRoleOn_(r) }; }),
    choices: { employment_type: dtChoices_('mdm.employee', 'employment_type'), gender: dtChoices_('mdm.employee', 'gender'), blood_group: dtChoices_('mdm.employee', 'blood_group'),
      marital_status: dtChoices_('mdm.employee', 'marital_status'), change_kind: dtChoices_('hr.position_history', 'change_kind').filter(function (k) { return k !== 'joining'; }),
      exit_kind: dtChoices_('mdm.employee', 'exit_kind'), site_kind: dtChoices_('mdm.work_site', 'site_kind'), doc_kind: dtChoices_('hr.document', 'doc_kind'),
      asset_kind: dtChoices_('hr.asset_issue', 'asset_kind'), scheme: dtChoices_('hr.nominee', 'scheme'), attendance_mode: dtChoices_('mdm.employee', 'attendance_mode') },
    rules: Store.find('mdm.work_rule', function (r) { return r.status === 'active'; }).map(function (r) { return { id: r.id, code: r.code, name: r.name }; }),
    shifts: Store.find('mdm.shift', function (x) { return x.status === 'active'; }).map(function (x) { return { id: x.id, code: x.code, name: x.name, start: x.start_time, end: x.end_time }; }),
    nextCode: dtNextEmpCode_(user),
    offCols: dtOffCols_(user, 'mdm.employee'),   // 19 Dec 2026: columns of a module switched off (kept as they are on a save): the form leaves them out
    can: { edit: user.can('mdm.employee.edit'), create: user.can('mdm.employee.create'), sensitive: user.can('mdm.employee.view_sensitive'), access: user.can('mdm.employee.access'),
      bank: user.can('mdm.employee.bank_verify'), move: user.can('hr.position_history.create'), exit: user.can('mdm.employee.exit'), assets: user.can('hr.asset_issue.create'),
      docs: user.can('hr.document.view'), positions: user.can('mdm.position.create') || user.can('mdm.position.edit'), approvePositions: user.can('mdm.position.approve'), sites: user.can('mdm.work_site.edit') || user.can('mdm.work_site.create'),
      salary: user.can('hr.salary_structure.view'), facility: user.can('hr.facility_subscription.view'), suspend: user.can('mdm.employee.suspend'), recover: user.can('hr.employee_account.decide_hr') }
  };
}

/* ---------------------------------------------------------------- designations */
function apiDesignations_(p, user) {
  var all = Store.find('mdm.designation', function (d) { return d.company_id === user.companyId; });
  var held = {}; Store.find('mdm.position', function (x) { return x.status !== 'abolished'; }).forEach(function (x) { held[x.designation_id] = (held[x.designation_id] || 0) + 1; });
  return { rows: all.sort(function (a, b) { return (dtNum_(a.grade_level) || 99) - (dtNum_(b.grade_level) || 99) || String(a.title).localeCompare(b.title); }).map(function (d) {
    return { id: d.id, version: d.version, code: d.code || '', title: d.title, dept: d.department_code, level: d.authority_level, grade: dtNum_(d.grade_level) || '', reportsTo: d.reports_to_designation_id || '',
      head: dtBool_(d.is_department_head), role: d.default_role_id || '', status: d.status, positions: held[d.id] || 0,
      bandMin: user.can('mdm.designation.view_sensitive') && d.salary_band_min ? Number(dtUnseal_(d.salary_band_min)) : null, bandMax: user.can('mdm.designation.view_sensitive') && d.salary_band_max ? Number(dtUnseal_(d.salary_band_max)) : null };
  }), canEdit: user.can('mdm.designation.edit') || user.can('mdm.designation.create'), canBand: user.can('mdm.designation.view_sensitive') };
}
function apiDesignationSave_(p, user) {
  var drBefore = p.id ? (Store.get('mdm.designation', p.id) || {}).default_role_id : '';
  if (p.role && p.role !== drBefore) { var dr = Store.get('mdm.role', p.role); if (dr && !dtMayGiveRole_(user, dr)) throw new DtError('no_access', dr.name + ' is at your level or above: the Super admin sets it as a designation\'s role'); }
  var errs = [], title = String(p.title || '').trim(), code = String(p.code || '').trim().toUpperCase();
  if (!title) errs.push({ field: 'title', message: 'msg.required' });
  if (!Store.find('mdm.department', function (d) { return d.code === p.dept; }).length) errs.push({ field: 'department_code', message: 'Pick the department' });
  if (['L1', 'L2', 'L3', 'L4'].indexOf(p.level) < 0) errs.push({ field: 'authority_level', message: 'Pick the level' });
  var others = Store.find('mdm.designation', function (d) { return d.company_id === user.companyId && d.id !== p.id; });
  // Drop 23.9: a new designation named like a switched-off one in the department (a job role's JR- designation, seeded off, or the
  // company's own) takes that row: switched on, the company's own (no JR- code), with what was typed. Never two of one name.
  var twin = p.id ? null : others.filter(function (d) { return d.status === 'inactive' && d.department_code === p.dept && String(d.title).toLowerCase() === title.toLowerCase(); })
    .sort(function (a, b) { return (/^JR-/.test(String(a.code || '')) ? 1 : 0) - (/^JR-/.test(String(b.code || '')) ? 1 : 0); })[0] || null;
  if (twin) others = others.filter(function (d) { return d.id !== twin.id; });
  if (code && others.some(function (d) { return String(d.code || '').toUpperCase() === code; })) errs.push({ field: 'code', message: 'Another designation has this code' });
  if (others.some(function (d) { return String(d.title).toLowerCase() === title.toLowerCase() && d.department_code === p.dept && d.status !== 'inactive'; })) errs.push({ field: 'title', message: 'This designation already exists in the department' });
  if (p.reportsTo) {   // no loops in the usual line
    var seen = {}, x = Store.get('mdm.designation', p.reportsTo);
    if (!x) errs.push({ field: 'reports_to_designation_id', message: 'Not found' });
    while (x && !seen[x.id]) { if (x.id === p.id) { errs.push({ field: 'reports_to_designation_id', message: 'This would make a loop' }); break; } seen[x.id] = true; x = x.reports_to_designation_id ? Store.get('mdm.designation', x.reports_to_designation_id) : null; }
  }
  var bmin = p.bandMin === '' || p.bandMin == null ? null : Number(p.bandMin), bmax = p.bandMax === '' || p.bandMax == null ? null : Number(p.bandMax);
  if ((bmin != null || bmax != null) && !user.can('mdm.designation.view_sensitive')) { bmin = undefined; bmax = undefined; }
  if (bmin != null && bmax != null && bmin > bmax) errs.push({ field: 'salary_band_max', message: 'The top of the band is below its bottom' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { code: code, title: title, department_code: p.dept, authority_level: p.level, grade_level: p.grade || '', reports_to_designation_id: p.reportsTo || '', is_department_head: !!p.head, default_role_id: p.role || '', status: p.status || 'active' };
  if (bmin !== undefined) { row.salary_band_min = bmin == null ? '' : Crypto.enc(String(bmin)); row.salary_band_max = bmax == null ? '' : Crypto.enc(String(bmax)); }
  var out = {};
  Tx.run('designation_save', user, function (tx) {
    if (p.id) { tx.update('mdm.designation', p.id, row, p.version); out.id = p.id; }
    else if (twin) {
      tx.update('mdm.designation', twin.id, row, twin.version); out.id = twin.id;
      tx.log('mdm.designation', twin.id, 'update', 'Used the switched-off designation ' + twin.title + (twin.code ? ' (' + twin.code + ')' : '') + ': switched on, not made twice');
      if (typeof dtNote_ === 'function') dtNote_((typeof dtCapFirst_ === 'function' ? dtCapFirst_(title) : title) + ': a switched-off designation of this name was there, so it was switched on instead of making a second one.');
    }
    else out.id = tx.insert('mdm.designation', row).id;
    if (p.id && !dtSameText_(row.title, (Store.get('mdm.designation', p.id) || {}).title, user.companyId)) tx.log('mdm.designation', p.id, 'update', 'Renamed: every holder now shows ' + title);
  });
  return apiDesignations_({}, user);
}

/* ---------------------------------------------------------------- positions and the org chart */
function apiOrgChart_(p, user) {
  var depts = {}; Store.all('mdm.department').forEach(function (d) { depts[d.code] = d.name; });
  var sites = {}; Store.all('mdm.work_site').forEach(function (s) { sites[s.id] = s.name; });
  var pos = Store.find('mdm.position', function (x) { return x.company_id === user.companyId && (p.all || x.status !== 'abolished'); });
  var nodes = pos.map(function (x) {
    var d = Store.get('mdm.designation', x.designation_id) || {}, holders = Store.find('mdm.employee', function (e) { return e.position_id === x.id && dtActiveEmp_(e); });
    var acting = x.acting_holder_employee_id && (!x.acting_until || dtDay_(x.acting_until) >= dtDay_()) ? Store.get('mdm.employee', x.acting_holder_employee_id) : null;
    return { id: x.id, version: x.version, title: dtPosTitle_(x), ownTitle: x.title || '', designationId: x.designation_id, designation: d.title || '', dept: d.department_code, deptName: depts[d.department_code] || '',
      level: d.authority_level, grade: dtNum_(d.grade_level) || 99, head: dtBool_(d.is_department_head), reportsTo: x.reports_to_position_id || '', coveredBy: x.held_by_position_id || '',
      headcount: dtNum_(x.headcount), status: x.status, site: x.work_site_id || '', siteName: sites[x.work_site_id] || '', branchId: x.branch_id || '',
      holders: holders.map(function (e) { return { id: e.id, name: dtEmpName_(e), code: e.employee_code }; }), acting: acting ? { id: acting.id, name: dtEmpName_(acting), until: x.acting_until || '' } : null,
      vacant: Math.max(0, dtNum_(x.headcount) - holders.length) };
  });
  // the structure from the designations, so the chart shows something before any position is opened (and where job roles sit)
  var roleName = {}; Store.all('mdm.role').forEach(function (r) { roleName[r.id] = r.name; });
  var held = {}; pos.forEach(function (x) { held[x.designation_id] = (held[x.designation_id] || 0) + 1; });
  var structure = Store.find('mdm.designation', function (d) { return d.company_id === user.companyId; }).map(function (d) {
    return { id: d.id, title: d.title, code: d.code || '', dept: d.department_code, deptName: depts[d.department_code] || '', level: d.authority_level, grade: dtNum_(d.grade_level) || 99,
      reportsTo: d.reports_to_designation_id || '', status: d.status, job: /^JR-/.test(String(d.code || '')), role: roleName[d.default_role_id] || '', positions: held[d.id] || 0, head: dtBool_(d.is_department_head) };
  });
  return { nodes: nodes, canEdit: user.can('mdm.position.create') || user.can('mdm.position.edit'), canApprove: user.can('mdm.position.approve'),
    structure: structure,
    designations: Store.find('mdm.designation', function (d) { return d.company_id === user.companyId && d.status !== 'inactive'; }).map(function (d) { return { id: d.id, title: d.title, dept: d.department_code, reportsTo: d.reports_to_designation_id || '' }; }),
    sites: Store.find('mdm.work_site', function (s) { return s.company_id === user.companyId && s.status !== 'inactive'; }).map(function (s) { return { id: s.id, name: s.name }; }) };
}
/** Open or change a position. A new one, or abolishing one, waits for the Owner or GM unless the saver can approve it. */
function apiPositionSave_(p, user) {
  var errs = [], before = p.id ? Store.get('mdm.position', p.id) : null;
  var des = Store.get('mdm.designation', p.designationId);
  if (!des) errs.push({ field: 'designation_id', message: 'Pick the designation' });
  var hc = Number(p.headcount); if (!(hc >= 1) || Math.floor(hc) !== hc) errs.push({ field: 'headcount', message: 'A whole number, 1 or more' });
  var reports = p.reportsTo || '', top = !!p.top, oldTops = [];
  if (top) {   // put this position at the top: the position(s) at the top now report to it, in the same save
    if (!user.can('mdm.position.approve')) throw new DtError('no_access', 'Only the Owner or GM can put a position at the top of the chart');
    if (before && before.status === 'abolished') errs.push({ field: 'status', message: 'An abolished position cannot go on top' });
    reports = '';
    oldTops = Store.find('mdm.position', function (x) { return x.company_id === user.companyId && !x.reports_to_position_id && x.status !== 'abolished' && (!before || x.id !== before.id); });
  }
  if (!top && !reports && des && des.reports_to_designation_id) {   // the usual line proposes the manager position
    var up = Store.find('mdm.position', function (x) { return x.designation_id === des.reports_to_designation_id && x.status !== 'abolished'; });
    if (up.length === 1) reports = up[0].id;
  }
  if (reports) {
    var seen = {}, x = Store.get('mdm.position', reports);
    if (!x) errs.push({ field: 'reports_to_position_id', message: 'Not found' });
    while (x && !seen[x.id]) { if (before && x.id === before.id) { errs.push({ field: 'reports_to_position_id', message: 'This would make a loop' }); break; } seen[x.id] = true; x = x.reports_to_position_id ? Store.get('mdm.position', x.reports_to_position_id) : null; }
  } else if (!top && Store.find('mdm.position', function (x) { return x.company_id === user.companyId && !x.reports_to_position_id && x.status !== 'abolished' && (!before || x.id !== before.id); }).length)
    errs.push({ field: 'reports_to_position_id', message: 'Pick who this position reports to, or tick Put it at the top of the chart' });
  if (before) {
    var filled = Store.find('mdm.employee', function (e) { return e.position_id === before.id && dtActiveEmp_(e); }).length;
    if (hc < filled) errs.push({ field: 'headcount', message: filled + ' people hold this position now' });
    if (p.status === 'abolished' && filled) errs.push({ field: 'status', message: 'Move the ' + filled + ' holder(s) first' });
  }
  if (p.coveredBy && p.coveredBy === p.id) errs.push({ field: 'held_by_position_id', message: 'A position cannot cover itself' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var canApprove = user.can('mdm.position.approve'), out = {};
  var row = { designation_id: des.id, title: String(p.title || '').trim(), reports_to_position_id: reports, headcount: hc, held_by_position_id: p.coveredBy || '', work_site_id: p.siteId || '',
    acting_holder_employee_id: p.actingId || '', acting_until: p.actingUntil ? dtDateIn_(p.actingUntil) : '' };
  if (p.branchId) row.branch_id = p.branchId;
  Tx.run('position_save', user, function (tx) {
    if (before) {
      if (p.status && p.status !== before.status) {
        if ((p.status === 'abolished' || (p.status === 'open' && before.status === 'draft')) && !canApprove) { row.status = before.status; out.waiting = true; }
        else { row.status = p.status; if (p.status === 'abolished' || p.status === 'open') row.approved_by = user.id; }
      }
      tx.update('mdm.position', before.id, row, p.version); out.id = before.id;
    } else {
      row.status = canApprove ? 'open' : 'draft'; if (canApprove) row.approved_by = user.id;
      out.id = tx.insert('mdm.position', row).id; out.waiting = !canApprove;
    }
    if (top) dtPutOnTop_(tx, user, des, out.id, oldTops, out);
    if (out.waiting) dtUsersWith_(user, 'mdm.position.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Position ' + (p.status === 'abolished' ? 'to abolish' : 'to open') + ': ' + (row.title || des.title) + ' (by ' + user.name + ')', 'org_chart|mdm.position|' + out.id); });
  });
  var chart = apiOrgChart_({}, user); chart.saved = out; return chart;
}
/** The position just saved goes on top: the positions at the top before report to it, and so does the usual line of their
 *  designations (when they reported to nobody); its own designation then reports to nobody. Only the Owner or GM gets here. */
function dtPutOnTop_(tx, user, des, posId, oldTops, out) {
  var title = des.title;
  oldTops.forEach(function (x) {
    tx.update('mdm.position', x.id, { reports_to_position_id: posId });
    tx.log('mdm.position', x.id, 'update', 'Now reports to ' + title + ' (put at the top of the chart)');
  });
  out.movedUnder = oldTops.length;
  var fresh = Store.get('mdm.designation', des.id) || des;
  oldTops.forEach(function (x) {
    var d = Store.get('mdm.designation', x.designation_id);
    if (d && d.id !== des.id && !d.reports_to_designation_id) tx.update('mdm.designation', d.id, { reports_to_designation_id: des.id });
  });
  if (fresh.reports_to_designation_id) tx.update('mdm.designation', des.id, { reports_to_designation_id: '' });
}
function apiPositionApprove_(p, user) {
  var x = Store.get('mdm.position', p.id); if (!x) throw new DtError('not_found', 'Not found');
  var want = p.abolish ? 'abolished' : 'open';
  if (want === 'abolished' && Store.find('mdm.employee', function (e) { return e.position_id === x.id && dtActiveEmp_(e); }).length) throw new DtError('invalid', 'Move the holders first');
  Tx.run('position_approve', user, function (tx) { tx.update('mdm.position', x.id, { status: want, approved_by: user.id }); tx.log('mdm.position', x.id, 'approve', want === 'open' ? 'Position opened' : 'Position abolished'); });
  return apiOrgChart_({}, user);
}

/* ---------------------------------------------------------------- work sites */
function apiWorkSites_(p, user) {
  return { rows: Store.find('mdm.work_site', function (s) { return s.company_id === user.companyId; }).map(function (s) {
    var people = Store.find('mdm.employee', function (e) { return e.work_site_id === s.id && dtActiveEmp_(e); }).length;
    return { id: s.id, version: s.version, code: s.code || '', name: s.name, kind: s.site_kind, country: s.country_code || 'IN', line1: s.address_line1 || '', line2: s.address_line2 || '', city: s.city || '', district: s.district || '',
      state: s.state_code || '', region: s.region || '', pin: s.pin_code || '', lat: s.latitude === '' ? '' : dtNum_(s.latitude), lng: s.longitude === '' ? '' : dtNum_(s.longitude), radius: dtNum_(s.radius_m) || 150, status: s.status, people: people };
  }), canEdit: user.can('mdm.work_site.edit') || user.can('mdm.work_site.create'), states: Store.all('mdm.gst_state').filter(function (s) { return Number(s.code) < 90; }).map(function (s) { return { code: s.code, name: s.name }; }) };
}
function apiWorkSiteSave_(p, user) {
  var errs = [], name = String(p.name || '').trim();
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (dtChoices_('mdm.work_site', 'site_kind').indexOf(p.kind) < 0) errs.push({ field: 'site_kind', message: 'Pick the kind of site' });
  if (Store.find('mdm.work_site', function (s) { return s.company_id === user.companyId && s.id !== p.id && String(s.name).toLowerCase() === name.toLowerCase(); }).length) errs.push({ field: 'name', message: 'A work site of this name already exists' });
  var lat = p.lat === '' || p.lat == null ? '' : Number(p.lat), lng = p.lng === '' || p.lng == null ? '' : Number(p.lng);
  if ((lat === '') !== (lng === '')) errs.push({ field: lat === '' ? 'latitude' : 'longitude', message: 'Give both latitude and longitude, or neither' });
  if (lat !== '' && !(lat >= -90 && lat <= 90)) errs.push({ field: 'latitude', message: 'Between -90 and 90' });
  if (lng !== '' && !(lng >= -180 && lng <= 180)) errs.push({ field: 'longitude', message: 'Between -180 and 180' });
  var radius = Number(p.radius || 150); if (!(radius >= 25 && radius <= 5000)) errs.push({ field: 'radius_m', message: 'Between 25 and 5,000 metres' });
  if (p.kind !== 'remote' && !String(p.city || '').trim()) errs.push({ field: 'city', message: 'msg.required' });
  if ((p.country || 'IN') === 'IN' && p.kind !== 'remote' && p.state && !Store.find('mdm.gst_state', function (s) { return s.code === p.state; }).length) errs.push({ field: 'state_code', message: 'Pick the state' });
  var scode = String(p.code || '').trim().toUpperCase();
  if (scode && Store.find('mdm.work_site', function (s) { return s.company_id === user.companyId && s.id !== p.id && String(s.code || '').toUpperCase() === scode; }).length) errs.push({ field: 'code', message: 'Another site has this code' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { code: scode, name: name, site_kind: p.kind, country_code: p.country || 'IN', address_line1: String(p.line1 || '').trim(), address_line2: String(p.line2 || '').trim(),
    city: String(p.city || '').trim(), district: String(p.district || '').trim(), state_code: p.state || '', region: String(p.region || ''), pin_code: String(p.pin || '').trim(), latitude: lat, longitude: lng, radius_m: radius, status: p.status || 'active' };
  Tx.run('work_site_save', user, function (tx) { if (p.id) tx.update('mdm.work_site', p.id, row, p.version); else tx.insert('mdm.work_site', row); });
  return apiWorkSites_({}, user);
}

/* ---------------------------------------------------------------- employees */
function apiEmployees_(p, user) {
  var q = String(p.q || '').toLowerCase().trim(), st = p.status || 'current';
  var pos = {}; Store.all('mdm.position').forEach(function (x) { pos[x.id] = x; });
  var des = {}; Store.all('mdm.designation').forEach(function (d) { des[d.id] = d; });
  var sites = {}; Store.all('mdm.work_site').forEach(function (s) { sites[s.id] = s.name; });
  var users = {}; Store.all('mdm.user').forEach(function (u) { if (u.employee_id) users[u.employee_id] = u; });
  var pending = {}; Store.find('hr.profile_change', function (c) { return c.status === 'pending'; }).forEach(function (c) { pending[c.employee_id] = true; });
  var rows = Store.find('mdm.employee', function (e) {
    if (e.company_id !== user.companyId) return false;
    if (st === 'current' && e.status === 'exited') return false;
    if (st === 'exited' && e.status !== 'exited') return false;
    if (p.dept) { var d0 = des[(pos[e.position_id] || {}).designation_id] || {}; if (d0.department_code !== p.dept) return false; }
    if (p.site && e.work_site_id !== p.site) return false;
    return !q || [e.employee_code, e.display_name, e.first_name, e.middle_name, e.last_name, e.other_names, e.phone, e.work_email].join(' ').toLowerCase().indexOf(q) >= 0;
  }).map(function (e) {
    var x = pos[e.position_id] || {}, d = des[x.designation_id] || {}, u = users[e.id];
    return { id: e.id, code: e.employee_code, name: dtEmpName_(e), designation: x.title || d.title || '', dept: d.department_code || '', site: sites[e.work_site_id] || '', status: e.status, joined: e.join_date,
      phone: e.phone || '', access: u ? u.status : '', profileDone: !!e.profile_submitted_at, bankUnchecked: !!e.bank_last4 && !e.bank_verified_by, changeAsked: !!pending[e.id] };
  }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code), undefined, { numeric: true }); });
  return { rows: rows, counts: { current: Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.status !== 'exited'; }).length } };
}

/** One employee, for HR or for the person themselves; sealed values only to those with view_sensitive (or the person). */
function dtEmpOut_(e, user, self) {
  var reveal = user.can('mdm.employee.view_sensitive') || self;
  var pos = Store.get('mdm.position', e.position_id) || {}, des = Store.get('mdm.designation', pos.designation_id) || {};
  var dept = Store.find('mdm.department', function (d) { return d.code === des.department_code; })[0] || {};
  var site = Store.get('mdm.work_site', e.work_site_id) || {};
  var u = Store.find('mdm.user', function (x) { return x.employee_id === e.id; })[0];
  var names = dtNames_();
  var out = {
    id: e.id, version: e.version, code: e.employee_code, first: e.first_name, middle: e.middle_name || '', last: e.last_name || '', otherNames: e.other_names || '', name: dtEmpName_(e), status: e.status,
    suspendedFrom: e.suspended_from ? dtYmd_(e.suspended_from) : '', suspensionReason: e.suspension_reason || '',
    positionId: e.position_id, position: dtPosTitle_(pos), designation: des.title || '', dept: des.department_code || '', deptName: dept.name || '', level: des.authority_level || '',
    siteId: e.work_site_id || '', site: site.name || '', type: e.employment_type, joined: e.join_date, probationEnd: e.probation_end_date || '', probationDays: e.probation_days !== '' && e.probation_days != null ? dtNum_(e.probation_days) : (e.probation_end_date && e.join_date ? Math.round((dtDay_(e.probation_end_date) - dtDay_(e.join_date)) / 864e5) + 1 : ''), confirmed: e.confirmation_date || '',
    fixedTermEnd: e.fixed_term_end_date || '', noticeDays: e.notice_period_days === '' ? '' : dtNum_(e.notice_period_days), exitDate: e.exit_date || '', exitKind: e.exit_kind || '',
    phone: e.phone || '', workEmail: e.work_email || '', personalEmail: e.personal_email || '', gender: e.gender || '', blood: e.blood_group || '', marital: e.marital_status || '',
    address: { country_code: e.country_code || 'IN', address_line1: e.address_line1 || '', address_line2: e.address_line2 || '', city: e.city || '', district: e.district || '', state_code: e.state_code || '', region: e.region || '', pin_code: e.pin_code || '' },
    emergency: { name: e.emergency_name || '', relation: e.emergency_relation || '', phone: e.emergency_phone || '' },
    uan: e.uan || '', esic: e.esic_no || '', ifsc: e.bank_ifsc || '',
    dob: reveal ? (dtUnseal_(e.date_of_birth) || '') : (e.date_of_birth ? 'hidden' : ''),
    pan: reveal ? dtUnseal_(e.pan) : dtMask_('pan', e.pan_last4), aadhaar: reveal ? dtUnseal_(e.aadhaar) : dtMask_('aadhaar', e.aadhaar_last4), bank: reveal ? dtUnseal_(e.bank_account_no) : dtMask_('bank', e.bank_last4),
    revealed: reveal, bankChecked: e.bank_verified_by ? { by: names[e.bank_verified_by] || '', on: e.bank_verified_on } : null, bankSet: !!e.bank_last4,
    profileSubmitted: e.profile_submitted_at || '',
    att: { ruleId: e.work_rule_id || '', shiftId: e.shift_id || '', mode: e.attendance_mode || 'fixed_site', sites: String(e.assigned_site_ids || '').split(',').filter(Boolean), weeklyOff: e.weekly_off || '',
      wfh: dtBool_(e.wfh_eligible), wfhCap: e.wfh_monthly_cap === '' || e.wfh_monthly_cap == null ? '' : dtNum_(e.wfh_monthly_cap) },
    lineManagers: dtLineManagers_(e).map(function (m) { return { id: m.id, name: dtEmpName_(m), code: m.employee_code }; }),
    deptHeads: dtDeptHeads_(e).map(function (m) { return { id: m.id, name: dtEmpName_(m), code: m.employee_code }; }),
    access: u ? { userId: u.id, login: u.login, status: u.status, hasPin: !!(u.pin_hash || (u.secret_hash && u.auth_method !== 'password')), hasPassword: !!(u.password_hash || (u.secret_hash && u.auth_method === 'password')), mustChange: dtBool_(u.must_change_secret), lastLogin: u.last_login_at || '', manage: dtMayManageUser_(user, u) } : null   // roles pass 5 (full system 6e662fe): New one-time PIN only where allowed
  };
  var lm = dtLineManagers_(e), me = dtEmpOf_(user), isManager = me && lm.some(function (m) { return m.id === me.id; });
  out.documents = Store.find('hr.document', function (d) { return d.employee_id === e.id && d.status === 'active'; }).filter(function (d) { return self || user.can('hr.document.view') || (isManager && d.access_class === 'internal'); }).map(function (d) {
    return { id: d.id, kind: d.doc_kind, title: d.title || '', no: d.doc_no || '', name: d.file_name, kb: dtNum_(d.size_kb), access: d.access_class, until: d.valid_until || '', by: names[d.uploaded_by] || '', at: d.uploaded_at };
  });
  out.nominees = Store.find('hr.nominee', function (n) { return n.employee_id === e.id && n.status === 'active'; }).map(function (n) {
    return { id: n.id, scheme: n.scheme, name: n.name, relationship: n.relationship, dob: n.date_of_birth || '', share: dtNum_(n.share_pct), guardian: n.guardian_name || '', declared: n.declared_on };
  });
  out.assets = Store.find('hr.asset_issue', function (a) { return a.employee_id === e.id; }).map(function (a) {
    return { id: a.id, version: a.version, kind: a.asset_kind, description: a.description, identifier: a.identifier || '', qty: dtNum_(a.qty), issued: a.issued_on, condition: a.condition_on_issue, due: a.expected_return_on || '',
      charge: a.charge_kind, cost: a.unit_cost === '' ? '' : dtNum_(a.unit_cost), returned: a.returned_on || '', status: a.status, returnCondition: a.condition_on_return || '' };
  });
  out.history = Store.find('hr.position_history', function (h) { return h.employee_id === e.id; }).sort(function (a, b) { return dtDay_(b.effective_from) - dtDay_(a.effective_from); }).map(function (h) {
    return { id: h.id, kind: h.change_kind, from: dtPosTitle_(Store.get('mdm.position', h.from_position_id)), to: dtPosTitle_(Store.get('mdm.position', h.to_position_id)),
      fromSite: (Store.get('mdm.work_site', h.from_work_site_id) || {}).name || '', toSite: (Store.get('mdm.work_site', h.to_work_site_id) || {}).name || '', date: h.effective_from, until: h.effective_to || '', reason: h.reason || '', status: h.status };
  });
  out.changes = Store.find('hr.profile_change', function (c) { return c.employee_id === e.id; }).sort(function (a, b) { return new Date(b.requested_at) - new Date(a.requested_at); }).slice(0, 10).map(function (c) { return dtChangeOut_(c, names, reveal); });
  return out;
}
function apiEmployeeGet_(p, user) {
  var e = Store.get('mdm.employee', p.id); if (!e || !dtCanSeeEmp_(user, e)) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user);
  var out = dtEmpOut_(e, user, !!(me && me.id === e.id));
  if (!out.access && e.status !== 'exited' && user.can('mdm.employee.access')) { var sm = dtSameSignIn_(user, e); out.linkable = dtUnlinkedUsers_(user).map(function (x) { x.same = !!(sm && sm.id === x.id); return x; }).sort(function (a, b) { return (b.same ? 1 : 0) - (a.same ? 1 : 0); }); }   // Drop 19.73
  if (!user.can('mdm.employee.view')) { out.pan = ''; out.aadhaar = ''; out.bank = ''; out.dob = ''; out.uan = ''; out.esic = ''; out.ifsc = ''; out.address = null; out.nominees = []; out.changes = []; out.teamView = true; }
  out.canLeave = user.can('hr.leave_ledger.view') || user.can('hr.leave_ledger.adjust');   // Drop 24: the Leave card's Balances (leave.employee's rights)
  return { employee: out, lookups: user.can('mdm.employee.view') ? apiHrLookups_({}, user) : null };
}

var EMP_SEALED_ = { pan: 'pan_last4', aadhaar: 'aadhaar_last4', bank_account_no: 'bank_last4' };
/** Check and clean the personal fields (HR's form, the first-sign-in form and change requests share it). */
function dtEmpPersonalIn_(p, errs, before) {
  var ch = {}, cs = dtCountries_();
  if (p.gender !== undefined) { if (p.gender && dtChoices_('mdm.employee', 'gender').indexOf(p.gender) < 0) errs.push({ field: 'gender', message: 'Pick one' }); ch.gender = p.gender || ''; }
  if (p.blood !== undefined) ch.blood_group = p.blood || '';
  if (p.marital !== undefined) ch.marital_status = p.marital || '';
  if (p.personalEmail !== undefined) { var pe = String(p.personalEmail || '').trim(); if (pe && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(pe)) errs.push({ field: 'personal_email', message: 'Check the email' }); ch.personal_email = pe.toLowerCase(); }
  if (p.dob !== undefined) {
    var d = dtDateIn_(p.dob);
    if (d === 'bad') errs.push({ field: 'date_of_birth', message: 'Check the date' });
    else if (d) { var age = (dtDay_() - d) / (365.25 * 864e5); if (age < 14 || age > 100) errs.push({ field: 'date_of_birth', message: 'Check the year' }); else ch.date_of_birth = Crypto.enc(Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd')); }
    else ch.date_of_birth = '';
  }
  if (p.address) {
    var a = p.address;
    ['country_code', 'address_line1', 'address_line2', 'city', 'district', 'state_code', 'region', 'pin_code'].forEach(function (k) { ch[k] = String(a[k] || '').trim(); });
    if (!ch.country_code) ch.country_code = 'IN';
    if (ch.country_code === 'IN' && ch.pin_code && !/^\d{6}$/.test(ch.pin_code)) errs.push({ field: 'pin_code', message: '6 digits' });
  }
  if (p.emergency) {
    ch.emergency_name = String(p.emergency.name || '').trim(); ch.emergency_relation = String(p.emergency.relation || '').trim();
    var ep = String(p.emergency.phone || '').trim();
    if (ep) { var n = dtIntlPhone_('IN', ep, cs); if (n.error && !/^\+/.test(ep)) errs.push({ field: 'emergency_phone', message: n.error }); ch.emergency_phone = n.e164 || ep; } else ch.emergency_phone = '';
  }
  var sealed = function (k, v, rx, msg, field) {
    var s = String(v || '').replace(/\s/g, '').toUpperCase();
    if (!s) { ch[k] = ''; ch[EMP_SEALED_[k]] = ''; return; }
    if (/^[X•*]/.test(s)) return;   // the masked value came back unchanged
    if (!rx.test(s)) { errs.push({ field: field, message: msg }); return; }
    ch[k] = Crypto.enc(s); ch[EMP_SEALED_[k]] = s.slice(-4);
  };
  if (p.pan !== undefined) sealed('pan', p.pan, /^[A-Z]{5}\d{4}[A-Z]$/, 'PAN: 5 letters, 4 digits, 1 letter', 'pan');
  if (p.aadhaar !== undefined) sealed('aadhaar', p.aadhaar, /^[2-9]\d{11}$/, 'Aadhaar: 12 digits', 'aadhaar');
  if (p.bank !== undefined) sealed('bank_account_no', p.bank, /^\d{6,18}$/, 'Bank account: 6 to 18 digits', 'bank_account_no');
  if (p.ifsc !== undefined) { var f = String(p.ifsc || '').trim().toUpperCase(); if (f && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(f)) errs.push({ field: 'bank_ifsc', message: 'IFSC: 11 characters, the 5th is 0' }); ch.bank_ifsc = f; }
  // a change of bank details needs a second person's check (setting hr.bank_check_by_second_person)
  if ((ch.bank_last4 !== undefined && (!before || ch.bank_account_no !== undefined && dtUnseal_(before.bank_account_no) !== dtUnseal_(ch.bank_account_no))) || (ch.bank_ifsc !== undefined && before && ch.bank_ifsc !== (before.bank_ifsc || ''))) {
    if (!before || dtUnseal_(before.bank_account_no) !== (ch.bank_account_no ? dtUnseal_(ch.bank_account_no) : dtUnseal_(before.bank_account_no)) || ch.bank_ifsc !== undefined && ch.bank_ifsc !== (before.bank_ifsc || '')) { ch.bank_verified_by = ''; ch.bank_verified_on = ''; ch._bankChanged = true; }
  }
  return ch;
}
function apiEmployeeSave_(p, user) {
  var before = p.id ? Store.get('mdm.employee', p.id) : null, errs = [];
  if (before && !user.can('mdm.employee.edit')) throw new DtError('no_access', 'msg.no_access');
  if (!before && !user.can('mdm.employee.create')) throw new DtError('no_access', 'msg.no_access');
  if (before && before.status === 'exited') throw new DtError('invalid', 'This person has left; their record is read-only');
  var tr = !before && p.transferFrom ? dtTrJoinCheck_(p, user) : null;   // Drop 8.6.2: joining from a group company
  if (tr) p.giveAccess = false;
  var first = String(p.first || '').trim(), last = String(p.last || '').trim(), middle = String(p.middle || '').trim(), others = String(p.otherNames || '').trim();   // Drop 17.5: middle and other names
  if (!first) errs.push({ field: 'first_name', message: 'msg.required' });
  var code = String(p.code || '').trim().toUpperCase();
  if (!before) {
    if (!code) code = dtNextEmpCode_(user);
    if (!/[A-Z]/.test(code)) errs.push({ field: 'employee_code', message: 'The employee ID needs at least one letter, so it never looks like a mobile number' });
    else if (!/^[A-Z0-9\-\/]{2,20}$/.test(code)) errs.push({ field: 'employee_code', message: 'Letters, digits, - and / only' });
    else if (Store.all('mdm.employee', true).some(function (e) { return String(e.employee_code).toUpperCase() === code; })) errs.push({ field: 'employee_code', message: 'This employee ID is already in use' });
  }
  if (dtChoices_('mdm.employee', 'employment_type').indexOf(p.type) < 0) errs.push({ field: 'employment_type', message: 'Pick one' });
  var join = dtDateIn_(p.joined); if (!join || join === 'bad') errs.push({ field: 'join_date', message: 'msg.required' });
  var pos = null;
  if (!before) {
    pos = Store.get('mdm.position', p.positionId);
    if (!pos || pos.status === 'abolished') errs.push({ field: 'position_id', message: 'Pick the position' });
    else if (pos.status !== 'open') errs.push({ field: 'position_id', message: 'This position is not open yet (the Owner or GM opens it)' });
    else { var filled = Store.find('mdm.employee', function (e) { return e.position_id === pos.id && dtActiveEmp_(e); }).length; if (filled >= dtNum_(pos.headcount)) errs.push({ field: 'position_id', message: 'This position is full (' + filled + ' of ' + dtNum_(pos.headcount) + '). Raise its headcount on the org chart first' }); }
  }
  var cs = dtCountries_(), phone = String(p.phone || '').trim(), e164 = '';
  if (phone) { var n = dtIntlPhone_(p.phoneCountry || 'IN', phone, cs); if (n.error) errs.push({ field: 'phone', message: n.error }); else e164 = n.e164; }
  if (e164 && Store.find('mdm.employee', function (e) { return e.phone === e164 && (!before || e.id !== before.id) && e.status !== 'exited'; }).length) errs.push({ field: 'phone', message: 'Another employee has this mobile number' });
  var we = String(p.workEmail || '').trim().toLowerCase(); if (we && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(we)) errs.push({ field: 'work_email', message: 'Check the email' });
  // Drop 17.5: probation in days; the end is worked out from the joining date (an end date sent alone, as before, gives its days)
  var probDays = p.probationDays === undefined || p.probationDays === null || String(p.probationDays).trim() === '' ? null : Number(p.probationDays), probation = '';
  if (probDays !== null && !(probDays >= 0 && probDays <= 730 && Math.floor(probDays) === probDays)) errs.push({ field: 'probation_days', message: 'Enter whole days, from 0 to 730' });
  else if (probDays === null && p.probationEnd) { probation = dtDateIn_(p.probationEnd); if (probation === 'bad') errs.push({ field: 'probation_days', message: 'Check the date' }); else if (join && join !== 'bad') probDays = Math.round((probation - join) / 864e5) + 1; }
  if (probDays && join && join !== 'bad') probation = dtDay_(dtYmdDate_(dtYmdAdd_(dtYmd_(join), probDays - 1)));
  var fte = dtDateIn_(p.fixedTermEnd);
  if (fte === 'bad') errs.push({ field: 'fixed_term_end_date', message: 'Check the date' });
  if (p.type === 'fixed_term' && !fte) errs.push({ field: 'fixed_term_end_date', message: 'A fixed-term employee needs the end date' });
  var personal = dtEmpPersonalIn_(p, errs, before);
  if (p.siteId && !Store.get('mdm.work_site', p.siteId)) errs.push({ field: 'work_site_id', message: 'Not found' });
  var att = dtEmpAttIn_(p.att, errs, before);
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var bankChanged = personal._bankChanged; delete personal._bankChanged;
  var row = Object.assign({ first_name: first, middle_name: middle, last_name: last, other_names: others, display_name: String(p.displayName || '').trim() || [first, middle, last].filter(Boolean).join(' '), employment_type: p.type, join_date: join,
    probation_days: probDays === null ? '' : probDays, probation_end_date: probation || '', confirmation_date: p.confirmed ? dtDateIn_(p.confirmed) : (before ? before.confirmation_date || '' : ''), fixed_term_end_date: fte || '', notice_period_days: p.noticeDays === '' || p.noticeDays == null ? '' : Number(p.noticeDays),
    phone: e164, work_email: we, uan: String(p.uan || '').trim(), esic_no: String(p.esic || '').trim() }, personal, att);
  if (tr) dtTrJoinRow_(row, tr);
  var out = {}, secrets = null;
  Tx.run(before ? 'employee_edit' : 'employee_join', user, function (tx) {
    if (before) { tx.update('mdm.employee', before.id, row, p.version); out.id = before.id; }
    else {
      row.employee_code = code; row.position_id = pos.id; row.work_site_id = p.siteId || pos.work_site_id || ''; row.status = 'active';
      out.id = tx.insert('mdm.employee', row).id;
      tx.insert('hr.position_history', { employee_id: out.id, change_kind: 'joining', from_position_id: '', to_position_id: pos.id, from_work_site_id: '', to_work_site_id: row.work_site_id, effective_from: join, reason: tr ? 'Joined from a group company' : 'Joined', applied_at: new Date(), status: 'applied' });
      if (tr) dtTrJoined_(tx, user, tr, Object.assign({}, row, { id: out.id }), pos);
    }
    if (bankChanged) {
      tx.log('mdm.employee', out.id, 'update', 'Bank details changed by ' + user.name);
      dtUsersWith_(user, 'mdm.employee.bank_verify').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Check the bank details of ' + row.display_name + ' (' + (before ? before.employee_code : code) + '), changed by ' + user.name, 'employees|mdm.employee|' + out.id); });
    }
    if (!before && p.linkUserId && (user.can('mdm.employee.access') || user.can('mdm.user.edit'))) secrets = dtLinkUser_(tx, user, Object.assign({}, row, { id: out.id, employee_code: code }), Store.get('mdm.user', p.linkUserId), pos);   // Drop 19.73
    else if (!before && p.giveAccess && user.can('mdm.employee.access')) secrets = dtGiveAccess_(tx, user, Object.assign({}, row, { id: out.id, employee_code: code }), pos);
  });
  var res = apiEmployeeGet_({ id: out.id }, user);
  if (secrets) res.secrets = secrets;
  return res;
}

/** Drop 8.1: the attendance fields of the employee form (left as they were when the form does not send them). */
function dtEmpAttIn_(a, errs, before) {
  if (!a) return before ? {} : { attendance_mode: 'fixed_site' };
  var out = { work_rule_id: a.ruleId || '', shift_id: a.shiftId || '', attendance_mode: a.mode || 'fixed_site', weekly_off: String(a.weeklyOff || '').toLowerCase().split(/[ ,]+/).filter(function (d) { return DOW_.indexOf(d) >= 0; }).join(','),
    wfh_eligible: !!a.wfh, wfh_monthly_cap: a.wfhCap === '' || a.wfhCap == null ? '' : Number(a.wfhCap) };
  if (out.work_rule_id && !Store.get('mdm.work_rule', out.work_rule_id)) errs.push({ field: 'work_rule_id', message: 'Not found' });
  if (out.shift_id && !Store.get('mdm.shift', out.shift_id)) errs.push({ field: 'shift_id', message: 'Not found' });
  if (dtChoices_('mdm.employee', 'attendance_mode').indexOf(out.attendance_mode) < 0) errs.push({ field: 'attendance_mode', message: 'Pick one' });
  if (out.wfh_monthly_cap !== '' && !(out.wfh_monthly_cap >= 0 && out.wfh_monthly_cap <= 31)) errs.push({ field: 'wfh_monthly_cap', message: '0 to 31' });
  var sites = (a.sites || []).filter(function (id) { return id && Store.get('mdm.work_site', id); });
  out.assigned_site_ids = sites.join(',');
  return out;
}
/** Sign-in for an employee: login = their mobile (else work email, else employee ID); roles: Employee plus the designation's default role. */
function dtGiveAccess_(tx, user, emp, pos) {
  if (Store.find('mdm.user', function (u) { return u.employee_id === emp.id; }).length) throw new DtError('invalid', 'This person can already sign in');
  var same = dtSameSignIn_(user, emp); if (same) return dtLinkUser_(tx, user, emp, same, pos);   // Drop 19.73: they already sign in: linked, keeping their PIN
  var login = emp.phone || emp.work_email || String(emp.employee_code).toLowerCase();
  if (Store.find('mdm.user', function (u) { return String(u.login).toLowerCase() === String(login).toLowerCase(); }).length) login = String(emp.employee_code).toLowerCase();
  var ts = dtTempSecrets_();
  var u = tx.insert('mdm.user', Object.assign({ employee_id: emp.id, login: login, display_name: emp.display_name, user_kind: 'employee', auth_method: 'pin', mfa_enabled: false, ui_language: 'en',
    default_branch_id: (pos && pos.branch_id) || user.branchId, failed_attempts: 0, is_protected: false, status: 'active' }, ts.fields));
  var roles = {}; Store.all('mdm.role').forEach(function (r) { roles[r.code] = r; });
  var des = pos ? Store.get('mdm.designation', pos.designation_id) : null, give = ['STAFF'];
  var def = des && des.default_role_id ? Store.get('mdm.role', des.default_role_id) : null;
  if (def && ['DT_SUPER', 'CLIENT_SUPER'].indexOf(def.code) < 0) give.push(def.code);
  give.forEach(function (c) { if (roles[c]) tx.insert('mdm.user_role', { user_id: u.id, role_id: roles[c].id, branch_id: '', valid_from: new Date() }); });
  tx.log('mdm.employee', emp.id, 'update', 'Sign-in given: ' + login + ' or ' + emp.employee_code + ' (roles ' + give.join(', ') + ')');
  return { login: login, employeeCode: emp.employee_code, pin: ts.pin, password: ts.password };
}
/** Give access later, or issue new one-time secrets. */
function apiEmployeeAccess_(p, user) {
  var e = Store.get('mdm.employee', p.id); if (!e || e.status === 'exited') throw new DtError('not_found', 'Not found');
  var u = Store.find('mdm.user', function (x) { return x.employee_id === e.id; })[0], secrets;
  if (u) {
    if (dtBool_(u.is_protected)) throw new DtError('no_access', 'msg.no_access');
    var r = apiUserReset_({ id: u.id }, user); secrets = { login: u.login, employeeCode: e.employee_code, pin: r.tempPin, password: r.tempPassword };
  } else Tx.run('employee_access', user, function (tx) { secrets = dtGiveAccess_(tx, user, e, Store.get('mdm.position', e.position_id)); });
  var res = apiEmployeeGet_({ id: e.id }, user); res.secrets = secrets; return res;
}
function apiEmployeeVerifyBank_(p, user) {
  var e = Store.get('mdm.employee', p.id); if (!e) throw new DtError('not_found', 'Not found');
  if (!e.bank_last4) throw new DtError('invalid', 'No bank details to check');
  var changer = Store.find('wf.audit_log', function (a) { return a.schema_table === 'mdm.employee' && a.record_id === e.id && /^Bank details changed/.test(String(a.reason || '')); });
  var last = changer.sort(function (a, b) { return Number(b.seq) - Number(a.seq); })[0];
  var by = last ? last.user_id : e.updated_by;
  if (by === user.id) throw new DtError('invalid', 'Someone other than the person who entered the bank details must check them');
  Tx.run('employee_bank_check', user, function (tx) { tx.update('mdm.employee', e.id, { bank_verified_by: user.id, bank_verified_on: dtDay_() }, p.version); tx.log('mdm.employee', e.id, 'approve', 'Bank details checked'); });
  return apiEmployeeGet_({ id: e.id }, user);
}

/* ---------------------------------------------------------------- moves and exit */
function apiEmployeeMove_(p, user) {
  var e = Store.get('mdm.employee', p.id); if (!e || e.status === 'exited') throw new DtError('not_found', 'Not found');
  var errs = [], kind = p.kind, to = p.toPositionId ? Store.get('mdm.position', p.toPositionId) : null, site = p.toSiteId ? Store.get('mdm.work_site', p.toSiteId) : null;
  if (dtChoices_('hr.position_history', 'change_kind').indexOf(kind) < 0 || kind === 'joining') errs.push({ field: 'change_kind', message: 'Pick the kind of move' });
  if (kind === 'site_change') { if (!site) errs.push({ field: 'to_work_site_id', message: 'Pick the new work site' }); else if (site.id === e.work_site_id) errs.push({ field: 'to_work_site_id', message: 'Already at this site' }); to = Store.get('mdm.position', e.position_id); }
  else if (!to || to.status !== 'open') errs.push({ field: 'to_position_id', message: 'Pick an open position' });
  else if (to.id === e.position_id && kind !== 'acting_charge') errs.push({ field: 'to_position_id', message: 'Already in this position' });
  else if (kind !== 'acting_charge' && Store.find('mdm.employee', function (x) { return x.position_id === to.id && dtActiveEmp_(x); }).length >= dtNum_(to.headcount)) errs.push({ field: 'to_position_id', message: 'That position is full' });
  if (kind === 'company_change') errs.push({ field: 'change_kind', message: 'A move to a group company is an exit here and a joining there (statutory records stay with each employer)' });
  var when = dtDateIn_(p.date); if (!when || when === 'bad') errs.push({ field: 'effective_from', message: 'msg.required' });
  var until = kind === 'acting_charge' ? dtDateIn_(p.until) : '';
  if (kind === 'acting_charge' && (!until || until === 'bad' || until < when)) errs.push({ field: 'effective_to', message: 'An acting charge needs its end date' });
  if (!String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { employee_id: e.id, change_kind: kind, from_position_id: e.position_id, to_position_id: to.id, from_work_site_id: e.work_site_id || '', to_work_site_id: site ? site.id : (kind === 'site_change' ? '' : (to.work_site_id || e.work_site_id || '')),
    effective_from: when, effective_to: until || '', reason: String(p.reason).trim(), status: 'scheduled' };
  Tx.run('employee_move', user, function (tx) {
    var h = tx.insert('hr.position_history', row);
    tx.log('mdm.employee', e.id, 'update', 'Move: ' + kind + ' from ' + dtFmt_(when) + ' · ' + row.reason);
    if (when <= dtDay_()) dtApplyMove_(tx, user, h);
  });
  return apiEmployeeGet_({ id: e.id }, user);
}
/** Put a move into effect: the employee's position and site; the role from the new designation replaces the old one; an acting charge sets the position's acting holder. */
function dtApplyMove_(tx, user, h) {
  var e = Store.get('mdm.employee', h.employee_id); if (!e) return;
  if (h.change_kind === 'acting_charge') {
    tx.update('mdm.position', h.to_position_id, { acting_holder_employee_id: e.id, acting_until: h.effective_to });
  } else {
    var ch = { position_id: h.to_position_id }; if (h.to_work_site_id) ch.work_site_id = h.to_work_site_id;
    tx.update('mdm.employee', e.id, ch);
    var oldPos = Store.get('mdm.position', h.from_position_id), newPos = Store.get('mdm.position', h.to_position_id);
    var oldRole = oldPos ? (Store.get('mdm.designation', oldPos.designation_id) || {}).default_role_id : '', newRole = newPos ? (Store.get('mdm.designation', newPos.designation_id) || {}).default_role_id : '';
    var u = Store.find('mdm.user', function (x) { return x.employee_id === e.id; })[0];
    if (u && oldRole !== newRole) {
      if (oldRole) Store.find('mdm.user_role', function (r) { return r.user_id === u.id && r.role_id === oldRole && !r.valid_to; }).forEach(function (r) { tx.update('mdm.user_role', r.id, { valid_to: dtDay_(h.effective_from) }); });
      var nr = newRole ? Store.get('mdm.role', newRole) : null;
      if (nr && ['DT_SUPER', 'CLIENT_SUPER'].indexOf(nr.code) < 0 && !Store.find('mdm.user_role', function (r) { return r.user_id === u.id && r.role_id === newRole && !r.valid_to; }).length)
        tx.insert('mdm.user_role', { user_id: u.id, role_id: newRole, branch_id: '', valid_from: dtDay_(h.effective_from) });
    }
  }
  tx.update('hr.position_history', h.id, { status: 'applied', applied_at: new Date() });
}
/** Record an exit. On or after the date the person is exited and their sign-in ends at once; before it they are on notice. */
function apiEmployeeExit_(p, user) {
  var e = Store.get('mdm.employee', p.id); if (!e || e.status === 'exited') throw new DtError('not_found', 'Not found');
  var errs = [], when = dtDateIn_(p.date), kind = p.kind;
  if (!when || when === 'bad') errs.push({ field: 'exit_date', message: 'msg.required' });
  else if (when < dtDay_(e.join_date)) errs.push({ field: 'exit_date', message: 'Before the joining date' });
  if (dtChoices_('mdm.employee', 'exit_kind').indexOf(kind) < 0) errs.push({ field: 'exit_kind', message: 'Pick the reason' });
  if (!String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'msg.required' });
  var held = Store.find('hr.asset_issue', function (a) { return a.employee_id === e.id && a.status === 'with_employee'; });
  var now = when && when !== 'bad' && when <= dtDay_();
  if (held.length && now && ['absconded', 'deceased'].indexOf(kind) < 0)
    errs.push({ field: 'assets', message: 'Still with the person: ' + held.map(function (a) { return a.description + (a.identifier ? ' (' + a.identifier + ')' : ''); }).join(', ') + '. Record their return first' });
  if (Store.find('mdm.position', function (x) { return x.acting_holder_employee_id === e.id && (!x.acting_until || dtDay_(x.acting_until) >= dtDay_()); }).length && now) errs.push({ field: 'assets', message: 'End their acting charge first' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var u = Store.find('mdm.user', function (x) { return x.employee_id === e.id; })[0];
  if (u && dtBool_(u.is_protected)) throw new DtError('no_access', 'msg.no_access');
  Tx.run('employee_exit', user, function (tx) {
    tx.update('mdm.employee', e.id, { exit_date: when, exit_kind: kind, status: now ? 'exited' : 'on_notice' }, p.version);
    tx.log('mdm.employee', e.id, 'update', 'Exit: ' + kind + ' on ' + dtFmt_(when) + ' · ' + String(p.reason).trim());
    if (now) dtExitNow_(tx, e, u, kind);
    else if (e.status !== 'on_notice' && typeof dtLeaveForfeit_ === 'function') { var gone = dtLeaveForfeit_(tx, user, e); if (gone.length) tx.log('mdm.employee', e.id, 'update', 'Leave given up on going on notice: ' + gone.join(', ')); }
  });
  if (now && u) Auth.endSessions(u.id, 'employee_exit');
  return apiEmployeeGet_({ id: e.id }, user);
}
function dtExitNow_(tx, e, u, kind) {
  if (kind === 'transferred') { u = u || dtUserOfEmp_(e); if (u) Store.find('mdm.user_role', function (r) { return r.user_id === u.id && !r.valid_to && r.company_id; }).forEach(function (r) { tx.update('mdm.user_role', r.id, { valid_to: new Date() }); }); u = null; }   // roles here end; the sign-in carries on in the other company
  if (u) { tx.update('mdm.user', u.id, { status: 'disabled' }); Store.find('mdm.user_role', function (r) { return r.user_id === u.id && !r.valid_to; }).forEach(function (r) { tx.update('mdm.user_role', r.id, { valid_to: new Date() }); }); }
  if (['absconded', 'deceased'].indexOf(kind) >= 0) Store.find('hr.asset_issue', function (a) { return a.employee_id === e.id && a.status === 'with_employee'; }).forEach(function (a) { tx.update('hr.asset_issue', a.id, { status: 'lost', return_status: 'lost', condition_on_return: kind === 'absconded' ? 'Not returned: absconded' : 'Not returned' }); });
  Store.find('hr.position_history', function (h) { return h.employee_id === e.id && h.status === 'scheduled'; }).forEach(function (h) { tx.update('hr.position_history', h.id, { status: 'cancelled' }); });
}
/** Nightly: scheduled moves that fall due, acting charges that end, exits whose date has come. */
function dtHrNightly_(user) {
  var today = typeof DT_NOW_ !== 'undefined' && DT_NOW_ ? dtYmdDate_(dtIstYmd_(DT_NOW_())) : dtDay_(), done = { moves: 0, acting: 0, exits: 0 };
  Tx.run('hr_nightly', user, function (tx) {
    Store.find('hr.position_history', function (h) { return h.status === 'scheduled' && dtDay_(h.effective_from) <= today; }).forEach(function (h) { dtApplyMove_(tx, user, h); done.moves++; });
    Store.find('mdm.position', function (x) { return x.acting_holder_employee_id && x.acting_until && dtDay_(x.acting_until) < today; }).forEach(function (x) { tx.update('mdm.position', x.id, { acting_holder_employee_id: '', acting_until: '' }); done.acting++; });
    Store.find('mdm.employee', function (e) { return e.status === 'on_notice' && e.exit_date && dtDay_(e.exit_date) <= today; }).forEach(function (e) {
      var u = Store.find('mdm.user', function (x) { return x.employee_id === e.id; })[0];
      tx.update('mdm.employee', e.id, { status: 'exited' }); dtExitNow_(tx, e, u, e.exit_kind); done.exits++; if (u && e.exit_kind !== 'transferred') done['u' + done.exits] = u.id;
    });
  });
  Object.keys(done).filter(function (k) { return /^u\d+$/.test(k); }).forEach(function (k) { Auth.endSessions(done[k], 'employee_exit'); delete done[k]; });
  return done;
}

/* ---------------------------------------------------------------- documents */
function dtEmpFolder_(e) {
  var root = dtDocsRoot_();
  var it = root.getFoldersByName('employees'), base = it.hasNext() ? it.next() : root.createFolder('employees');
  var clean = (e.employee_code + ' ' + dtEmpName_(e)).replace(/[\\\/:*?"<>|]/g, ' ').trim().slice(0, 80);
  var f = base.getFoldersByName(clean); return f.hasNext() ? f.next() : base.createFolder(clean);
}
/** May this person add or open documents of that employee: HR, or the person themselves (their own). */
function dtEmpDocAllowed_(user, e, write) {
  var me = dtEmpOf_(user);
  if (me && me.id === e.id) return true;
  return write ? user.can('hr.document.create') : user.can('hr.document.view');
}
function apiEmpDocAdd_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId); if (!e || !dtEmpDocAllowed_(user, e, true)) throw new DtError('not_found', 'Not found');
  if (dtChoices_('hr.document', 'doc_kind').indexOf(p.kind) < 0) throw new DtError('invalid', 'invalid', [{ field: 'doc_kind', message: 'Pick the kind of document' }]);
  var errs = [], docs = dtDocsIn_([{ kind: 'other', dataUrl: p.dataUrl, fileName: p.fileName, doc_no: p.no }], errs);
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var d = docs[0], folder = dtEmpFolder_(e), label = e.employee_code + ' ' + dtEmpName_(e) + ' - ' + String(p.kind).replace(/_/g, ' ') + ' - ' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HHmm') + '.' + d.ext;
  var f = folder.createFile(Utilities.newBlob(d.bytes, d.mime, label));
  var until = dtDateIn_(p.until);
  try {
    Tx.run('employee_document', user, function (tx) {
      if (p.kind !== 'other') Store.find('hr.document', function (x) { return x.employee_id === e.id && x.doc_kind === p.kind && x.status === 'active'; }).forEach(function (x) { tx.update('hr.document', x.id, { status: 'replaced' }); });
      tx.insert('hr.document', { employee_id: e.id, doc_kind: p.kind, title: String(p.title || '').trim(), doc_no: String(p.no || '').trim(), file_ref: f.getId(), file_name: label, mime_type: d.mime, size_kb: d.kb,
        access_class: p.access === 'internal' ? 'internal' : 'restricted', valid_until: until && until !== 'bad' ? until : '', uploaded_by: user.id, uploaded_at: new Date(), status: 'active' });
      if (p.kind === 'photo') tx.update('mdm.employee', e.id, { photo_file_ref: f.getId() });
      tx.log('mdm.employee', e.id, 'update', 'Document filed: ' + p.kind + ' (' + label + ')');
    });
  } catch (err) { try { f.setTrashed(true); } catch (x) {} throw err; }
  return { documents: dtEmpOut_(Store.get('mdm.employee', e.id), user, !!(dtEmpOf_(user) && dtEmpOf_(user).id === e.id)).documents };
}
function apiEmpDocGet_(p, user) {
  var d = Store.get('hr.document', p.id); if (!d) throw new DtError('not_found', 'Not found');
  var e = Store.get('mdm.employee', d.employee_id), me = dtEmpOf_(user);
  var ok = dtEmpDocAllowed_(user, e, false) || (d.access_class === 'internal' && me && dtLineManagers_(e).some(function (m) { return m.id === me.id; }));
  if (!ok) throw new DtError('no_access', 'msg.no_access');
  var f = DriveApp.getFileById(d.file_ref), blob = f.getBlob();
  Tx.run('employee_document_open', user, function (tx) { tx.log('mdm.employee', e.id, 'export', 'Document opened: ' + d.doc_kind + ' (' + d.file_name + ')'); });
  return { id: d.id, kind: d.doc_kind, name: d.file_name, mime: d.mime_type, dataUrl: 'data:' + d.mime_type + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

/* ---------------------------------------------------------------- nominees and assets */
function apiNomineesSave_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId), me = dtEmpOf_(user);
  var self = me && e && me.id === e.id;
  if (!e || !(self || user.can('hr.nominee.edit') || user.can('hr.nominee.create'))) throw new DtError('not_found', 'Not found');
  if (self && e.profile_submitted_at && !user.can('hr.nominee.edit')) throw new DtError('invalid', 'msg.profile_locked');
  var scheme = p.scheme, rows = (p.rows || []).filter(function (r) { return r && String(r.name || '').trim(); }), errs = [];
  if (dtChoices_('hr.nominee', 'scheme').indexOf(scheme) < 0) errs.push({ field: 'scheme', message: 'Pick the scheme' });
  var total = 0;
  rows.forEach(function (r, i) {
    var s = Number(r.share); if (!(s > 0 && s <= 100)) errs.push({ field: 'share_' + i, message: 'Share: 1 to 100' }); else total += s;
    if (!String(r.relationship || '').trim()) errs.push({ field: 'relationship_' + i, message: 'msg.required' });
    var dob = dtDateIn_(r.dob); if (dob === 'bad') errs.push({ field: 'dob_' + i, message: 'Check the date' });
    if (dob && dob !== 'bad' && (dtDay_() - dob) / (365.25 * 864e5) < 18 && !String(r.guardian || '').trim()) errs.push({ field: 'guardian_' + i, message: 'A minor nominee needs a guardian' });
  });
  if (rows.length && Math.abs(total - 100) > 0.001) errs.push({ field: 'share_0', message: 'Shares add up to ' + total + '; they must make 100' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('nominees_save', user, function (tx) {
    Store.find('hr.nominee', function (n) { return n.employee_id === e.id && n.scheme === scheme && n.status === 'active'; }).forEach(function (n) { tx.update('hr.nominee', n.id, { status: 'replaced' }); });
    rows.forEach(function (r) { var dob = dtDateIn_(r.dob); tx.insert('hr.nominee', { employee_id: e.id, scheme: scheme, name: String(r.name).trim(), relationship: String(r.relationship).trim(), date_of_birth: dob || '', share_pct: Number(r.share), guardian_name: String(r.guardian || '').trim(), declared_on: dtDay_(), status: 'active' }); });
    tx.log('mdm.employee', e.id, 'update', 'Nominees for ' + scheme + ': ' + rows.map(function (r) { return r.name + ' ' + r.share + '%'; }).join(', '));
  });
  return { nominees: dtEmpOut_(Store.get('mdm.employee', e.id), user, self).nominees };
}
function apiAssetIssue_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId); if (!e || e.status === 'exited') throw new DtError('not_found', 'Not found');
  var errs = [], qty = Number(p.qty || 1), when = dtDateIn_(p.issued || new Date());
  if (dtChoices_('hr.asset_issue', 'asset_kind').indexOf(p.kind) < 0) errs.push({ field: 'asset_kind', message: 'Pick one' });
  if (!String(p.description || '').trim()) errs.push({ field: 'description', message: 'msg.required' });
  if (!(qty > 0)) errs.push({ field: 'qty', message: 'Above 0' });
  if (p.identifier && Store.find('hr.asset_issue', function (a) { return a.status === 'with_employee' && String(a.identifier).toLowerCase() === String(p.identifier).trim().toLowerCase() && a.asset_kind === p.kind; }).length) errs.push({ field: 'identifier', message: 'This one is already with someone' });
  if (p.charge === 'chargeable' && !(Number(p.cost) > 0)) errs.push({ field: 'unit_cost', message: 'A chargeable item needs its cost' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('asset_issue', user, function (tx) {
    tx.insert('hr.asset_issue', { employee_id: e.id, asset_kind: p.kind, description: String(p.description).trim(), identifier: String(p.identifier || '').trim(), qty: qty, issued_on: when, condition_on_issue: p.condition || 'good',
      expected_return_on: p.due ? dtDateIn_(p.due) : '', charge_kind: p.charge === 'chargeable' ? 'chargeable' : 'company_cost', unit_cost: p.cost === '' || p.cost == null ? '' : Number(p.cost), issued_by: user.id, status: 'with_employee' });
    tx.log('mdm.employee', e.id, 'update', 'Asset issued: ' + p.description + (p.identifier ? ' (' + p.identifier + ')' : ''));
  });
  return { assets: dtEmpOut_(Store.get('mdm.employee', e.id), user, false).assets };
}
function apiAssetReturn_(p, user) {
  var a = Store.get('hr.asset_issue', p.id); if (!a || a.status !== 'with_employee') throw new DtError('not_found', 'Not found');
  var st = ['returned', 'lost', 'damaged', 'written_off'].indexOf(p.status) >= 0 ? p.status : 'returned';
  if (st !== 'returned' && !String(p.condition || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'condition_on_return', message: 'Say what happened' }]);
  Tx.run('asset_return', user, function (tx) {
    tx.update('hr.asset_issue', a.id, { returned_on: st === 'returned' || st === 'damaged' ? dtDay_() : '', return_status: st, condition_on_return: String(p.condition || '').trim(), status: st }, p.version);
    tx.log('mdm.employee', a.employee_id, 'update', 'Asset ' + st + ': ' + a.description);
  });
  return { assets: dtEmpOut_(Store.get('mdm.employee', a.employee_id), user, false).assets };
}

/* ---------------------------------------------------------------- self-service */
var SELF_FIELDS_ = ['dob', 'gender', 'personalEmail', 'address', 'blood', 'marital', 'emergency', 'pan', 'aadhaar', 'bank', 'ifsc'];
function dtNeedsProfile_(user, e) { return !!e && !e.profile_submitted_at && e.status !== 'exited' && String(Config.setting(user.companyId, 'hr.profile_on_first_sign_in', 'yes')) === 'yes'; }
function apiMyProfile_(p, user) {
  var e = dtEmpOf_(user); if (!e) return { none: true };
  var out = dtEmpOut_(e, user, true), u = Store.get('mdm.user', user.id);
  out.needsProfile = dtNeedsProfile_(user, e);
  out.signIn = { login: u.login, code: e.employee_code, hasPin: !!(u.pin_hash || (u.secret_hash && u.auth_method !== 'password')), hasPassword: !!(u.password_hash || (u.secret_hash && u.auth_method === 'password')) };
  return { employee: out, choices: { gender: dtChoices_('mdm.employee', 'gender'), blood_group: dtChoices_('mdm.employee', 'blood_group'), marital_status: dtChoices_('mdm.employee', 'marital_status'), scheme: dtChoices_('hr.nominee', 'scheme'), doc_kind: dtChoices_('hr.document', 'doc_kind') } };
}
/** First completion of the personal record by the person; after that it is locked and changes go to HR. */
function apiProfileSubmit_(p, user) {
  var e = dtEmpOf_(user); if (!e) throw new DtError('not_found', 'Not found');
  if (e.profile_submitted_at) throw new DtError('invalid', 'msg.profile_locked');
  var errs = [], sub = {}; SELF_FIELDS_.forEach(function (k) { if (p[k] !== undefined) sub[k] = p[k]; });
  var need = [['dob', 'date_of_birth'], ['gender', 'gender']];
  need.forEach(function (n) { if (!sub[n[0]]) errs.push({ field: n[1], message: 'msg.required' }); });
  if (!sub.address || !String(sub.address.address_line1 || '').trim() || !String(sub.address.city || '').trim()) errs.push({ field: 'address_line1', message: 'Your current address' });
  if (!sub.emergency || !String(sub.emergency.name || '').trim() || !String(sub.emergency.phone || '').trim()) errs.push({ field: 'emergency_name', message: 'Someone to call in an emergency' });
  var ch = dtEmpPersonalIn_(sub, errs, e);
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var bankChanged = ch._bankChanged; delete ch._bankChanged;
  ch.profile_submitted_at = new Date();
  Tx.run('profile_submit', user, function (tx) {
    tx.update('mdm.employee', e.id, ch);
    tx.log('mdm.employee', e.id, 'update', 'Profile completed by the employee');
    if (bankChanged) { tx.log('mdm.employee', e.id, 'update', 'Bank details changed by ' + user.name); dtUsersWith_(user, 'mdm.employee.bank_verify').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Check the bank details of ' + dtEmpName_(e) + ' (' + e.employee_code + '), entered by the employee', 'employees|mdm.employee|' + e.id); }); }
  });
  return apiMyProfile_({}, user);
}
/** A change to a submitted profile: a request HR applies or refuses (sensitive values are sealed in the request). */
function apiProfileAsk_(p, user) {
  var e = dtEmpOf_(user); if (!e) throw new DtError('not_found', 'Not found');
  var sub = {}; SELF_FIELDS_.concat(['phone']).forEach(function (k) { if (p[k] !== undefined && p[k] !== null) sub[k] = p[k]; });
  if (!Object.keys(sub).length) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say what should change' }]);
  var errs = []; dtEmpPersonalIn_(sub, errs, e);
  if (sub.phone) { var n = dtIntlPhone_('IN', sub.phone, dtCountries_()); if (n.error) errs.push({ field: 'phone', message: n.error }); else sub.phone = n.e164; }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  ['pan', 'aadhaar', 'bank'].forEach(function (k) { if (sub[k]) sub[k] = Crypto.enc(String(sub[k]).replace(/\s/g, '').toUpperCase()); });
  if (sub.dob) sub.dob = Crypto.enc(String(sub.dob));
  if (Store.find('hr.profile_change', function (c) { return c.employee_id === e.id && c.status === 'pending'; }).length) throw new DtError('invalid', 'You already have a change waiting for HR');
  Tx.run('profile_ask', user, function (tx) {
    var c = tx.insert('hr.profile_change', { employee_id: e.id, changes: JSON.stringify(sub), note: String(p.note || '').trim(), requested_by: user.id, requested_at: new Date(), status: 'pending' });
    dtUsersWith_(user, 'hr.profile_change.decide').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, dtEmpName_(e) + ' (' + e.employee_code + ') asks to change their profile: ' + Object.keys(sub).join(', '), 'profile_changes|hr.profile_change|' + c.id); });
  });
  return apiMyProfile_({}, user);
}
function dtChangeOut_(c, names, reveal) {
  var ch = {}; try { ch = JSON.parse(c.changes || '{}'); } catch (x) {}
  var shown = {}; Object.keys(ch).forEach(function (k) { shown[k] = ['pan', 'aadhaar', 'bank', 'dob'].indexOf(k) >= 0 ? (reveal ? dtUnseal_(ch[k]) : 'hidden') : ch[k]; });
  return { id: c.id, version: c.version, employeeId: c.employee_id, changes: shown, note: c.note || '', by: names[c.requested_by] || '', at: c.requested_at, status: c.status, decidedBy: names[c.decided_by] || '', decidedAt: c.decided_at || '', decision: c.decision_note || '' };
}
function apiProfileChanges_(p, user) {
  var names = dtNames_(), reveal = user.can('mdm.employee.view_sensitive');
  return { rows: Store.find('hr.profile_change', function (c) { return c.company_id === user.companyId && (p.all || c.status === 'pending'); }).map(function (c) {
    var o = dtChangeOut_(c, names, reveal), e = Store.get('mdm.employee', c.employee_id) || {}; o.employee = dtEmpName_(e); o.code = e.employee_code; return o;
  }) };
}
function apiProfileDecide_(p, user) {
  var c = Store.get('hr.profile_change', p.id); if (!c || c.status !== 'pending') throw new DtError('not_found', 'Not found');
  var e = Store.get('mdm.employee', c.employee_id), me = dtEmpOf_(user);
  if (me && me.id === e.id) throw new DtError('invalid', 'Someone else in HR decides a change to your own profile');
  var apply = !!p.apply;
  if (!apply && !String(p.note || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'decision_note', message: 'Say why it is refused' }]);
  var ch = {}, errs = [], bankChanged = false;
  if (apply) {
    var sub = JSON.parse(c.changes || '{}');
    ['pan', 'aadhaar', 'bank', 'dob'].forEach(function (k) { if (sub[k]) sub[k] = dtUnseal_(sub[k]); });
    var phone = sub.phone; delete sub.phone;
    ch = dtEmpPersonalIn_(sub, errs, e); if (phone) ch.phone = phone;
    if (errs.length) throw new DtError('invalid', 'invalid', errs);
    bankChanged = ch._bankChanged; delete ch._bankChanged;
  }
  Tx.run('profile_decide', user, function (tx) {
    if (apply) tx.update('mdm.employee', e.id, ch);
    tx.update('hr.profile_change', c.id, { status: apply ? 'applied' : 'refused', decided_by: user.id, decided_at: new Date(), decision_note: String(p.note || '').trim() }, p.version);
    tx.log('mdm.employee', e.id, apply ? 'approve' : 'reject', 'Profile change ' + (apply ? 'applied' : 'refused') + (p.note ? ': ' + p.note : ''));
    if (bankChanged) { tx.log('mdm.employee', e.id, 'update', 'Bank details changed by ' + user.name); dtUsersWith_(user, 'mdm.employee.bank_verify').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Check the bank details of ' + dtEmpName_(e) + ' (' + e.employee_code + ')', 'employees|mdm.employee|' + e.id); }); }
    var u = Store.find('mdm.user', function (x) { return x.employee_id === e.id; })[0];
    if (u) dtNotify_(tx, u.id, 'Your profile change was ' + (apply ? 'applied' : 'refused') + (p.note ? ': ' + p.note : ''), 'my_profile');
  });
  return apiProfileChanges_({}, user);
}

/* ---------------------------------------------------------------- Drop 19.73: a sign-in that already exists, linked to an employee record */
/** Active sign-ins of people who work in this company and have no employee record (never the DigiTrans account or an auditor). */
function dtUnlinkedUsers_(user) {
  var many = Store.all('mdm.company').length > 1;
  return Store.all('mdm.user').filter(function (u) { return !u.employee_id && u.status === 'active' && !dtBool_(u.is_protected) && u.user_kind !== 'auditor' && (!many || Auth.companies(u).some(function (c) { return c.id === user.companyId; })); })
    .map(function (u) { return { id: u.id, name: u.display_name, login: u.login }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
}
/** The unlinked sign-in that is plainly this person: its login is their mobile (last 10 digits) or one of their e-mails. */
function dtSameSignIn_(user, emp) {
  var ph = String(emp.phone || '').replace(/\D/g, '').slice(-10), mails = [emp.work_email, emp.personal_email].map(function (x) { return String(x || '').trim().toLowerCase(); }).filter(Boolean);
  return Store.all('mdm.user').filter(function (u) {
    if (u.employee_id || u.status !== 'active' || dtBool_(u.is_protected) || u.user_kind === 'auditor') return false;
    var l = String(u.login || '').trim().toLowerCase(), d = l.replace(/\D/g, '');
    return (ph.length === 10 && /^\+?[\d\s-]+$/.test(l) && d.slice(-10) === ph) || mails.indexOf(l) >= 0;
  })[0] || null;
}
/**
 * Links a sign-in to an employee record in the save: the person keeps their login and PIN; the roles of an employee (Employee and the
 * designation's usual role) are added when they do not hold them, so My profile, Attendance, Leave and My pay open for them.
 */
function dtLinkUser_(tx, user, emp, u, pos) {
  if (!u || u.status !== 'active') throw new DtError('invalid', 'invalid', [{ field: 'userId', message: 'Pick a sign-in that is in use' }]);
  if (dtBool_(u.is_protected) || u.user_kind === 'auditor') throw new DtError('no_access', 'msg.no_access');
  if (u.employee_id && u.employee_id !== emp.id) throw new DtError('invalid', 'invalid', [{ field: 'userId', message: u.display_name + '’s sign-in is already linked to another employee record' }]);
  var other = Store.find('mdm.user', function (x) { return x.employee_id === emp.id && x.id !== u.id; })[0];
  if (other) throw new DtError('invalid', 'invalid', [{ field: 'userId', message: dtEmpName_(emp) + ' already signs in as ' + other.login }]);
  tx.update('mdm.user', u.id, { employee_id: emp.id });
  var roles = {}; Store.all('mdm.role').forEach(function (r) { roles[r.code] = r; });
  var held = {}; Store.find('mdm.user_role', function (x) { return x.user_id === u.id && dtRoleCurrent_(x); }).forEach(function (x) { held[(Store.get('mdm.role', x.role_id) || {}).code] = 1; });
  var des = pos ? Store.get('mdm.designation', pos.designation_id) : null, def = des && des.default_role_id ? Store.get('mdm.role', des.default_role_id) : null, give = ['STAFF'], added = [];
  if (def && ['DT_SUPER', 'CLIENT_SUPER'].indexOf(def.code) < 0 && dtRoleOn_(def)) give.push(def.code);
  give.forEach(function (c) { if (roles[c] && !held[c]) { tx.insert('mdm.user_role', { user_id: u.id, role_id: roles[c].id, branch_id: '', valid_from: new Date() }); added.push(c); } });
  tx.log('mdm.employee', emp.id, 'update', 'Sign-in linked: ' + u.login + (added.length ? ' (roles added ' + added.join(', ') + ')' : ''));
  tx.log('mdm.user', u.id, 'update', 'Linked to employee ' + emp.employee_code + ' ' + dtEmpName_(emp));
  return { linked: true, login: u.login, name: u.display_name, rolesAdded: added };
}
/** employees.link {id, userId}: link a sign-in that exists to this employee record. */
function apiEmployeeLink_(p, user) {
  var e = Store.get('mdm.employee', p.id); if (!e || e.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (e.status === 'exited') throw new DtError('invalid', 'This person has left; their record is read-only');
  var u = Store.get('mdm.user', p.userId), res;
  if (u && Store.all('mdm.company').length > 1 && !Auth.companies(u).some(function (c) { return c.id === user.companyId; })) throw new DtError('invalid', 'invalid', [{ field: 'userId', message: 'Give them a role in this company first (Users)' }]);
  Tx.run('employee_link', user, function (tx) { res = dtLinkUser_(tx, user, e, u, Store.get('mdm.position', e.position_id)); });
  var out = apiEmployeeGet_({ id: e.id }, user); out.linked = res; return out;
}
/** employees.unlink {id, reason}: the link was a mistake. The sign-in stays as it is, roles included; only the link goes. */
function apiEmployeeUnlink_(p, user) {
  var e = Store.get('mdm.employee', p.id); if (!e || e.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var u = Store.find('mdm.user', function (x) { return x.employee_id === e.id; })[0]; if (!u) throw new DtError('invalid', 'This person has no sign-in');
  if (dtBool_(u.is_protected)) throw new DtError('no_access', 'msg.no_access');
  if (u.id === user.id) throw new DtError('invalid', 'Someone else must unlink your own sign-in');
  var why = String(p.reason || '').trim(); if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('employee_unlink', user, function (tx) {
    tx.update('mdm.user', u.id, { employee_id: '' });
    tx.log('mdm.employee', e.id, 'update', 'Sign-in unlinked: ' + u.login + ' (' + why + ')'); tx.log('mdm.user', u.id, 'update', 'Unlinked from employee ' + e.employee_code + ': ' + why);
  });
  return apiEmployeeGet_({ id: e.id }, user);
}
