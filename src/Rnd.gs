/**
 * Drop 26: the R&D lab (module RND, department D7, schema rnd; design work/rnd/rnd-design.md). Projects with their specification,
 * the parameter library, trials (versioned formulations with cost), graded test results, shelf-life studies and approval.
 * Secrecy (Amplify answer 1): only R&D staff, the owner and the GM hold rnd rights; without rnd.trial_line.view the server never sends
 * trial lines, quantities, rates, amounts, a trial's cost or the project's target cost (dtRndSeesCost_).
 * Every action starts with dtRndOn_ (the module is on and its tables are there). Nothing here posts stock or journals.
 *
 * Sections: 1 shared helpers · 2 projects · 3 parameter library · 4 specification. Later drops add trials, results, studies, approval.
 */
var RND_ACTIONS = {
  'rnd.home': { fn: function (p, u) { return apiRndHome_(p, u); } },   // its right is checked inside, after the module: RND off answers module_off
  'rnd.projectGet': { p: 'rnd.project.view', fn: function (p, u) { return apiRndProjectGet_(p, u); } },
  'rnd.projectSave': { any: ['rnd.project.create', 'rnd.project.edit'], fn: function (p, u) { return apiRndProjectSave_(p, u); } },
  'rnd.projectStage': { p: 'rnd.project.edit', fn: function (p, u) { return apiRndProjectStage_(p, u); } },
  'rnd.params': { p: 'rnd.parameter.view', fn: function (p, u) { return apiRndParams_(p, u); } },
  'rnd.paramSave': { any: ['rnd.parameter.create', 'rnd.parameter.edit'], fn: function (p, u) { return apiRndParamSave_(p, u); } },
  'rnd.specSave': { any: ['rnd.spec_line.create', 'rnd.spec_line.edit'], fn: function (p, u) { return apiRndSpecSave_(p, u); } },
  'rnd.specRetire': { p: 'rnd.spec_line.edit', fn: function (p, u) { return apiRndSpecRetire_(p, u); } }
};
dtIndRegister_(RND_ACTIONS);

/* ---------------------------------------------------------------- 1. shared helpers */
/** The module is on and its tables are there; else module_off. */
function dtRndOn_(user) { dtIndOn_(user, 'RND', 'rnd.project'); }
/** May this person see ingredients and cost (trial lines, a trial's cost, a project's target cost)? */
function dtRndSeesCost_(user) { return user.can('rnd.trial_line.view'); }
/** The choices of a column, from the dictionary. */
function dtRndChoices_(full, col) { var c = Config.table(full).cols.filter(function (x) { return x.n === col; })[0]; return c && c.ch ? String(c.ch).split(',') : []; }
function dtRndText_(v) { return v === undefined || v === null ? '' : String(v).trim(); }
/** A typed number: '' (or null) is blank; else the number, or NaN when it is not one ("1,00,000" and "1e8" are numbers). */
function dtRndNumIn_(v) { var s = dtRndText_(v).replace(/,/g, ''); if (s === '') return null; var n = Number(s); return isFinite(n) ? n : NaN; }
/** A number column as read: blank stays null. */
function dtRndNumOut_(v) { return v === '' || v === null || v === undefined ? null : Number(v); }
/** A choice in the screens' words (opt.<code> first: status.dropped means Left elsewhere), small first letter as dtWordOf_ gives it. */
function dtRndWord_(c) {
  var w = ''; try { Store.all('cfg.ui_text').forEach(function (x) { if (x.key === 'opt.' + c) w = x.en; }); } catch (e) { /* no captions yet */ }
  if (!w) return dtWordOf_(c);
  return w.length > 1 && /[A-Z]/.test(w.charAt(1)) ? w : w.charAt(0).toLowerCase() + w.slice(1);
}
function dtRndErr_(errs) { if (errs.length) throw new DtError('invalid', 'invalid', errs); }
/** A row of this company, or not_found. */
function dtRndRow_(full, id, user) { var r = id ? Store.get(full, String(id)) : null; if (!r || r.deleted_at || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return r; }
/**
 * Grade a result against a spec line's kind and limits. number: inside min–max (either may be blank) good, outside rejected;
 * pass_fail: pass good, fail rejected; text: good once entered. -> {grade: 'good'|'rejected'|'', number: Number|null, error: ''}
 */
function dtRndGrade_(kind, min, max, value) {
  var v = dtRndText_(value), out = { grade: '', number: null, error: '' };
  if (v === '') { out.error = 'Enter the result'; return out; }
  if (kind === 'number') {
    var n = dtRndNumIn_(v); if (n === null || isNaN(n)) { out.error = 'Enter a number'; return out; }
    var lo = dtRndNumIn_(min), hi = dtRndNumIn_(max); out.number = n;
    out.grade = (lo === null || isNaN(lo) || n >= lo) && (hi === null || isNaN(hi) || n <= hi) ? 'good' : 'rejected'; return out;
  }
  if (kind === 'pass_fail') { var w = v.toLowerCase(); if (w === 'pass') out.grade = 'good'; else if (w === 'fail') out.grade = 'rejected'; else out.error = 'Pick pass or fail'; return out; }
  out.grade = 'good'; return out;
}

/* ---------------------------------------------------------------- 2. projects */
var RND_HAND_STAGES_ = ['on_hold', 'dropped', 'trials'];
function dtRndTrialsOf_(pid) { return Config.has('rnd.trial') ? Store.find('rnd.trial', function (t) { return t.project_id === pid; }) : []; }
function dtRndProjectOut_(x, user) {
  var names = dtNames_(), ap = x.approved_trial_id ? Store.get('rnd.trial', x.approved_trial_id) : null;
  var o = { id: x.id, version: Number(x.version), code: x.code, name: x.name, productType: x.product_type, form: x.form, objective: x.objective || '',
    targetUom: x.target_uom || '', ownerUserId: x.owner_user_id || '', owner: names[x.owner_user_id] || '', startOn: dtYmd_(x.start_on), targetOn: dtYmd_(x.target_on),
    stage: x.stage, stageReason: x.stage_reason || '', approvedTrialId: x.approved_trial_id || '', approvedNo: ap ? ap.trial_no : '', note: x.note || '' };
  if (dtRndSeesCost_(user)) o.targetCost = dtRndNumOut_(x.target_cost);
  return o;
}
/** rnd.home {q}: the company's projects (every word of q in the code, name, type or form), newest first; the due checks (Drop 26.5). */
function apiRndHome_(p, user) {
  dtRndOn_(user); if (!user.can('rnd.project.view')) throw new DtError('no_access', 'msg.no_access');
  var words = dtRndText_(p.q).toLowerCase().split(/\s+/).filter(String), trials = {};
  Store.find('rnd.trial', function (t) { return t.company_id === user.companyId; }).forEach(function (t) { trials[t.project_id] = (trials[t.project_id] || 0) + 1; });
  var projects = Store.find('rnd.project', function (x) { return x.company_id === user.companyId; }).filter(function (x) {
    var hay = [x.code, x.name, x.product_type, x.form].join(' ').toLowerCase().replace(/_/g, ' ');
    return words.every(function (w) { return hay.indexOf(w) >= 0; });
  }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }).map(function (x) {
    var ap = x.approved_trial_id ? Store.get('rnd.trial', x.approved_trial_id) : null;
    return { id: x.id, code: x.code, name: x.name, stage: x.stage, productType: x.product_type, form: x.form, trials: trials[x.id] || 0, approvedNo: ap ? ap.trial_no : '' };
  });
  return { projects: projects, due: [], can: { project: user.can('rnd.project.create'), param: user.can('rnd.parameter.create') || user.can('rnd.parameter.edit') } };
}
/** rnd.projectGet {id}: the project, its specification (active and retired lines) and its trials (Drop 26.3). */
function apiRndProjectGet_(p, user) {
  dtRndOn_(user);
  var x = dtRndRow_('rnd.project', p.id, user), open = x.stage !== 'dropped';
  return { project: dtRndProjectOut_(x, user), spec: dtRndSpecOf_(x.id), trials: [],
    can: { edit: open && user.can('rnd.project.edit'), spec: open && (user.can('rnd.spec_line.create') || user.can('rnd.spec_line.edit')), trial: open && user.can('rnd.trial.create'), stage: user.can('rnd.project.edit') && x.stage !== 'dropped' && x.stage !== 'approved' } };
}
/**
 * rnd.projectSave {id, version, name, productType, form, objective, targetCost, targetUom, ownerUserId, startOn, targetOn, note}.
 * A new project takes the next RDP number and starts at the idea stage, led by its maker unless another person is named.
 * The target cost is taken only from someone who sees costs. A dropped project is not changed.
 */
function apiRndProjectSave_(p, user) {
  dtRndOn_(user);
  var x = p.id ? dtRndRow_('rnd.project', p.id, user) : null, errs = [];
  if (!user.can(x ? 'rnd.project.edit' : 'rnd.project.create')) throw new DtError('no_access', 'msg.no_access');
  if (x && x.stage === 'dropped') throw new DtError('invalid', 'This project is ' + dtRndWord_(x.stage) + ': it cannot be changed');
  var row = { name: dtRndText_(p.name), product_type: dtRndText_(p.productType), form: dtRndText_(p.form), objective: dtRndText_(p.objective), note: dtRndText_(p.note),
    target_uom: dtRndText_(p.targetUom), owner_user_id: dtRndText_(p.ownerUserId) || (x ? x.owner_user_id || '' : user.id), start_on: dtRndText_(p.startOn), target_on: dtRndText_(p.targetOn) };
  if (!row.name) errs.push({ field: 'name', message: 'Enter the name of the project' });
  if (dtRndChoices_('rnd.project', 'product_type').indexOf(row.product_type) < 0) errs.push({ field: 'productType', message: 'Pick the kind of product' });
  if (dtRndChoices_('rnd.project', 'form').indexOf(row.form) < 0) errs.push({ field: 'form', message: 'Pick the form' });
  if (row.target_uom && !Store.find('mdm.uom', function (u) { return u.code === row.target_uom; }).length) errs.push({ field: 'targetUom', message: 'Pick a unit' });
  if (row.owner_user_id && !Store.get('mdm.user', row.owner_user_id)) errs.push({ field: 'ownerUserId', message: 'Pick who leads the project' });
  ['start_on', 'target_on'].forEach(function (k) { if (row[k] && (dtDateBad_(row[k]) || !dtYmd_(row[k]))) errs.push({ field: k === 'start_on' ? 'startOn' : 'targetOn', message: 'Enter a real date' }); else row[k] = dtYmd_(row[k]); });
  if (row.start_on && row.target_on && row.target_on < row.start_on) errs.push({ field: 'targetOn', message: 'The target date is before the start' });
  if (dtRndSeesCost_(user)) {
    var tc = dtRndNumIn_(p.targetCost);
    if (tc !== null && (isNaN(tc) || tc < 0)) errs.push({ field: 'targetCost', message: 'Enter the target cost as a number' }); else row.target_cost = tc === null ? '' : tc;
  }
  dtRndErr_(errs);
  var id = x ? x.id : null;
  Tx.run(x ? 'rnd_project_edit' : 'rnd_project_create', user, function (tx) {
    if (x) { tx.update('rnd.project', x.id, row, p.version); return; }
    row.code = Numbers.next(tx, user, 'rnd_project', row.start_on || dtYmd_(new Date())); row.stage = 'idea';
    id = tx.insert('rnd.project', row).id;
  });
  return apiRndProjectGet_({ id: id }, user);
}
/** rnd.projectStage {id, stage, reason}: on hold and dropped by hand with a reason; back to trials only from on hold. */
function apiRndProjectStage_(p, user) {
  dtRndOn_(user);
  var x = dtRndRow_('rnd.project', p.id, user), stage = dtRndText_(p.stage), reason = dtRndText_(p.reason);
  if (RND_HAND_STAGES_.indexOf(stage) < 0) throw new DtError('invalid', 'invalid', [{ field: 'stage', message: 'Pick on hold, dropped or back to trials' }]);
  if (x.stage === 'dropped' || x.stage === 'approved') throw new DtError('invalid', 'This project is ' + dtRndWord_(x.stage) + ': its stage cannot be changed');
  if (stage === x.stage) throw new DtError('invalid', 'This project is ' + dtRndWord_(x.stage) + ' already');
  if (stage === 'trials' && x.stage !== 'on_hold') throw new DtError('invalid', 'Only a project ' + dtRndWord_('on_hold') + ' goes back to ' + dtRndWord_('trials'));
  if (stage !== 'trials' && !reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('rnd_project_stage', user, function (tx) {
    tx.update('rnd.project', x.id, { stage: stage, stage_reason: reason });
    tx.log('rnd.project', x.id, 'status', dtRndWord_(x.stage) + ' → ' + dtRndWord_(stage) + (reason ? ': ' + reason : ''));
  });
  return apiRndProjectGet_({ id: x.id }, user);
}

/* ---------------------------------------------------------------- 3. parameter library */
function dtRndParamOut_(x) { return { id: x.id, version: Number(x.version), name: x.name, unit: x.unit || '', kind: x.kind, method: x.method || '', status: x.status }; }
function dtRndKey_(s) { return dtRndText_(s).toLowerCase().replace(/\s+/g, ' '); }
/** rnd.params: the company's parameters, active first, by name; retired ones are kept and listed. */
function apiRndParams_(p, user) {
  dtRndOn_(user);
  var params = Store.find('rnd.parameter', function (x) { return x.company_id === user.companyId; }).map(dtRndParamOut_)
    .sort(function (a, b) { return (a.status === 'active' ? 0 : 1) - (b.status === 'active' ? 0 : 1) || a.name.localeCompare(b.name); });
  return { params: params, can: { create: user.can('rnd.parameter.create'), edit: user.can('rnd.parameter.edit') } };
}
/**
 * rnd.paramSave {id, version, name, unit, kind, method, status}: the name unique (any capitals or spaces) among active parameters;
 * retired, never deleted. A parameter a specification uses keeps its kind.
 */
function apiRndParamSave_(p, user) {
  dtRndOn_(user);
  var x = p.id ? dtRndRow_('rnd.parameter', p.id, user) : null, errs = [];
  if (!user.can(x ? 'rnd.parameter.edit' : 'rnd.parameter.create')) throw new DtError('no_access', 'msg.no_access');
  var row = { name: dtRndText_(p.name), unit: dtRndText_(p.unit), kind: dtRndText_(p.kind), method: dtRndText_(p.method), status: dtRndText_(p.status) || 'active' };
  if (!row.name) errs.push({ field: 'name', message: 'Enter what is tested' });
  else if (row.status === 'active' && Store.find('rnd.parameter', function (o) { return o.company_id === user.companyId && o.status === 'active' && (!x || o.id !== x.id) && dtRndKey_(o.name) === dtRndKey_(row.name); }).length)
    errs.push({ field: 'name', message: row.name + ' is in the library already' });
  if (dtRndChoices_('rnd.parameter', 'kind').indexOf(row.kind) < 0) errs.push({ field: 'kind', message: 'Pick a number, pass or fail, or text' });
  else if (x && x.kind !== row.kind && Store.find('rnd.spec_line', function (l) { return l.parameter_id === x.id; }).length) errs.push({ field: 'kind', message: 'A specification uses this parameter: its kind stays ' + dtRndWord_(x.kind) });
  if (dtRndChoices_('rnd.parameter', 'status').indexOf(row.status) < 0) errs.push({ field: 'status', message: 'Pick active or retired' });
  dtRndErr_(errs);
  var id = x ? x.id : null;
  Tx.run(x ? 'rnd_param_edit' : 'rnd_param_create', user, function (tx) { if (x) tx.update('rnd.parameter', x.id, row, p.version); else id = tx.insert('rnd.parameter', row).id; });
  return { param: dtRndParamOut_(Store.get('rnd.parameter', id)), params: apiRndParams_({}, user).params };
}

/* ---------------------------------------------------------------- 4. specification */
function dtRndHasResults_(specId) { return Store.find('rnd.test_result', function (r) { return r.spec_line_id === specId; }).length > 0; }
/** The project's spec lines (active and retired), in order. */
function dtRndSpecOf_(pid) {
  var withRes = {}; Store.find('rnd.test_result', function () { return true; }).forEach(function (r) { withRes[r.spec_line_id] = true; });
  return Store.find('rnd.spec_line', function (l) { return l.project_id === pid; }).sort(function (a, b) { return Number(a.seq) - Number(b.seq); }).map(function (l) {
    return { id: l.id, version: Number(l.version), seq: Number(l.seq), parameterId: l.parameter_id || '', parameter: l.parameter, unit: l.unit || '', kind: l.kind,
      min: dtRndNumOut_(l.min_value), max: dtRndNumOut_(l.max_value), target: l.target_value || '', method: l.method || '', mandatory: dtBool_(l.mandatory), status: l.status, hasResults: !!withRes[l.id] };
  });
}
/**
 * rnd.specSave {projectId, id, version, parameterId, unit, min, max, target, method, mandatory}: the parameter brings its name, unit,
 * kind and method; the line may change the limits, unit and method. Limits only for a number (min ≤ max when both). A parameter once
 * in the active specification; a line with results keeps its parameter (retire it and add another); a retired line is not changed.
 */
function apiRndSpecSave_(p, user) {
  dtRndOn_(user);
  var pr = dtRndRow_('rnd.project', p.projectId, user), x = p.id ? dtRndRow_('rnd.spec_line', p.id, user) : null, errs = [];
  if (!user.can(x ? 'rnd.spec_line.edit' : 'rnd.spec_line.create')) throw new DtError('no_access', 'msg.no_access');
  if (pr.stage === 'dropped') throw new DtError('invalid', 'This project is ' + dtRndWord_(pr.stage) + ': it cannot be changed');
  if (x && x.project_id !== pr.id) throw new DtError('not_found', 'Not found');
  if (x && x.status !== 'active') throw new DtError('invalid', 'This line is ' + dtRndWord_(x.status) + ': add a new one');
  var par = p.parameterId ? Store.get('rnd.parameter', String(p.parameterId)) : null, same = x && par && par.id === x.parameter_id;
  if (!par || par.deleted_at || par.company_id !== user.companyId || (par.status !== 'active' && !same)) errs.push({ field: 'parameterId', message: 'Pick a parameter from the library' });
  else if (x && !same && dtRndHasResults_(x.id)) errs.push({ field: 'parameterId', message: 'This line has results: retire it and add a new one' });
  else if (Store.find('rnd.spec_line', function (l) { return l.project_id === pr.id && l.status === 'active' && l.parameter_id === par.id && (!x || l.id !== x.id); }).length) errs.push({ field: 'parameterId', message: par.name + ' is in the specification already' });
  var kind = par ? par.kind : (x ? x.kind : ''), min = dtRndNumIn_(p.min), max = dtRndNumIn_(p.max);
  if (kind === 'number') {
    if (min !== null && isNaN(min)) errs.push({ field: 'min', message: 'Enter the lowest as a number' });
    if (max !== null && isNaN(max)) errs.push({ field: 'max', message: 'Enter the highest as a number' });
    if (min !== null && max !== null && !isNaN(min) && !isNaN(max) && min > max) errs.push({ field: 'max', message: 'The highest is below the lowest' });
  } else { min = null; max = null; }
  dtRndErr_(errs);
  var given = function (v) { return v !== undefined && v !== null; };
  var row = { parameter_id: par.id, parameter: par.name, kind: par.kind, unit: given(p.unit) ? dtRndText_(p.unit) : (same ? x.unit || '' : par.unit || ''),
    min_value: min === null ? '' : min, max_value: max === null ? '' : max, target_value: dtRndText_(p.target), mandatory: given(p.mandatory) ? dtBool_(p.mandatory) : (x ? dtBool_(x.mandatory) : true),
    method: dtRndText_(p.method) || (same ? x.method || '' : '') || par.method || '' };
  Tx.run(x ? 'rnd_spec_edit' : 'rnd_spec_add', user, function (tx) {
    if (x) { tx.update('rnd.spec_line', x.id, row, p.version); return; }
    var seq = Store.all('rnd.spec_line', true).filter(function (l) { return l.project_id === pr.id; }).reduce(function (m, l) { return Math.max(m, Number(l.seq) || 0); }, 0);
    tx.insert('rnd.spec_line', Object.assign(row, { project_id: pr.id, seq: seq + 1, status: 'active' }));
  });
  return { spec: dtRndSpecOf_(pr.id) };
}
/** rnd.specRetire {id, reason}: a line with results is retired and kept; one without results is taken out (soft delete). */
function apiRndSpecRetire_(p, user) {
  dtRndOn_(user);
  var x = dtRndRow_('rnd.spec_line', p.id, user), reason = dtRndText_(p.reason), pr = dtRndRow_('rnd.project', x.project_id, user);
  if (pr.stage === 'dropped') throw new DtError('invalid', 'This project is ' + dtRndWord_(pr.stage) + ': it cannot be changed');
  if (x.status !== 'active') throw new DtError('invalid', 'This line is ' + dtRndWord_(x.status) + ' already');
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  var keep = dtRndHasResults_(x.id);
  Tx.run('rnd_spec_retire', user, function (tx) {
    tx.update('rnd.spec_line', x.id, keep ? { status: 'retired' } : { deleted_at: new Date() });
    tx.log('rnd.spec_line', x.id, 'status', (keep ? 'Retired ' : 'Taken out ') + x.parameter + ': ' + reason);
  });
  return { spec: dtRndSpecOf_(pr.id) };
}
