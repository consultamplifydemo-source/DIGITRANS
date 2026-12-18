/**
 * Drop 26: the R&D lab (module RND, department D7, schema rnd; design work/rnd/rnd-design.md). Projects with their specification,
 * the parameter library, trials (versioned formulations with cost), graded test results, shelf-life studies and approval.
 * Secrecy (Amplify answer 1): only R&D staff, the owner and the GM hold rnd rights; without rnd.trial_line.view the server never sends
 * trial lines, quantities, rates, amounts, a trial's cost or the project's target cost (dtRndSeesCost_).
 * Every action starts with dtRndOn_ (the module is on and its tables are there). Nothing here posts stock or journals.
 *
 * Sections: 1 shared helpers · 2 projects · 3 parameter library · 4 specification · 5 trials (Drop 26.3) · 6 test results (Drop 26.4) ·
 * 7 shelf-life studies and reminders (Drop 26.5) · 8 approval (Drop 26.6).
 */
var RND_ACTIONS = {
  'rnd.home': { fn: function (p, u) { return apiRndHome_(p, u); } },   // its right is checked inside, after the module: RND off answers module_off
  'rnd.projectGet': { p: 'rnd.project.view', fn: function (p, u) { return apiRndProjectGet_(p, u); } },
  'rnd.projectSave': { any: ['rnd.project.create', 'rnd.project.edit'], fn: function (p, u) { return apiRndProjectSave_(p, u); } },
  'rnd.projectStage': { p: 'rnd.project.edit', fn: function (p, u) { return apiRndProjectStage_(p, u); } },
  'rnd.params': { p: 'rnd.parameter.view', fn: function (p, u) { return apiRndParams_(p, u); } },
  'rnd.paramSave': { any: ['rnd.parameter.create', 'rnd.parameter.edit'], fn: function (p, u) { return apiRndParamSave_(p, u); } },
  'rnd.specSave': { any: ['rnd.spec_line.create', 'rnd.spec_line.edit'], fn: function (p, u) { return apiRndSpecSave_(p, u); } },
  'rnd.specRetire': { p: 'rnd.spec_line.edit', fn: function (p, u) { return apiRndSpecRetire_(p, u); } },
  'rnd.lookups': { p: 'rnd.trial_line.view', fn: function (p, u) { return apiRndLookups_(p, u); } },
  'rnd.trialGet': { p: 'rnd.trial.view', fn: function (p, u) { return apiRndTrialGet_(p, u); } },
  'rnd.trialSave': { any: ['rnd.trial.create', 'rnd.trial.edit'], fn: function (p, u) { return apiRndTrialSave_(p, u); } },
  'rnd.trialVersion': { p: 'rnd.trial.create', fn: function (p, u) { return apiRndTrialVersion_(p, u); } },
  'rnd.trialMade': { p: 'rnd.trial.edit', fn: function (p, u) { return apiRndTrialMade_(p, u); } },
  'rnd.trialDrop': { p: 'rnd.trial.view', fn: function (p, u) { return apiRndTrialDrop_(p, u); } },   // who may is checked inside: the maker, the creator or an approver
  'rnd.trialFile': { p: 'rnd.trial.edit', fn: function (p, u) { return apiRndTrialFile_(p, u); } },
  'rnd.file': { p: 'rnd.trial.view', fn: function (p, u) { return apiRndFile_(p, u); } },   // and rnd.trial_line.view, checked inside: files may hold the formulation
  'rnd.result': { p: 'rnd.test_result.create', fn: function (p, u) { return apiRndResult_(p, u); } },
  'rnd.studyStart': { p: 'rnd.stability_study.create', fn: function (p, u) { return apiRndStudyStart_(p, u); } },
  'rnd.studyStop': { p: 'rnd.stability_study.edit', fn: function (p, u) { return apiRndStudyStop_(p, u); } },
  'rnd.pointSkip': { p: 'rnd.stability_point.edit', fn: function (p, u) { return apiRndPointSkip_(p, u); } },
  'rnd.due': { p: 'rnd.stability_point.view', fn: function (p, u) { return apiRndDue_(p, u); } },
  'rnd.approve': { fn: function (p, u) { return apiRndApprove_(p, u); } },   // rnd.trial.approve, checked inside after the module: RND off answers module_off
  'rnd.reject': { fn: function (p, u) { return apiRndReject_(p, u); } }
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
/** A choice in the screens' words (opt.<code> first: status.dropped means Left elsewhere), small first letter as dtWordOf_ gives it.
 *  The opt. captions are gathered once a call (final review M5: it went through every caption on each word); a new read of the tab
 *  (the next call) gathers them again. */
var DT_RND_WORDS_ = null;
function dtRndWord_(c) {
  var w = '';
  try {
    Store.all('cfg.ui_text', true); var rows = Store._memo['cfg.ui_text'];
    if (!DT_RND_WORDS_ || DT_RND_WORDS_.rows !== rows) { var o = {}; (rows || []).forEach(function (x) { if (!x.deleted_at && /^opt\./.test(String(x.key))) o[x.key] = x.en; }); DT_RND_WORDS_ = { rows: rows, w: o }; }
    w = DT_RND_WORDS_.w['opt.' + c] || '';
  } catch (e) { /* no captions yet */ }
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
/** rnd.home {q}: the company's projects (every word of q in the code, name, type or form), newest first, also as rows (the page's Find engine); the due checks (Drop 26.5). */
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
  return { projects: projects, rows: projects, due: user.can('rnd.stability_point.view') ? apiRndDue_({}, user).due : [], can: { project: user.can('rnd.project.create'), param: user.can('rnd.parameter.create') || user.can('rnd.parameter.edit') } };
}
/** rnd.projectGet {id}: the project, its specification (active and retired lines) and its trials (Drop 26.3). */
function apiRndProjectGet_(p, user) {
  dtRndOn_(user);
  var x = dtRndRow_('rnd.project', p.id, user), open = x.stage !== 'dropped';
  return { project: dtRndProjectOut_(x, user), spec: dtRndSpecOf_(x.id), trials: dtRndTrialList_(x, user),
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
  var keep = function (k, col, date) { return p[k] !== undefined ? dtRndText_(p[k]) : !x ? '' : date ? dtYmd_(x[col]) : dtRndText_(x[col]); };   // a key left out keeps what is stored; '' clears
  var row = { name: dtRndText_(p.name), product_type: dtRndText_(p.productType), form: dtRndText_(p.form), objective: keep('objective', 'objective'), note: keep('note', 'note'),
    target_uom: keep('targetUom', 'target_uom'), owner_user_id: dtRndText_(p.ownerUserId) || (x ? x.owner_user_id || '' : user.id), start_on: keep('startOn', 'start_on', true), target_on: keep('targetOn', 'target_on', true) };
  if (!row.name) errs.push({ field: 'name', message: 'Enter the name of the project' });
  if (dtRndChoices_('rnd.project', 'product_type').indexOf(row.product_type) < 0) errs.push({ field: 'productType', message: 'Pick the kind of product' });
  if (dtRndChoices_('rnd.project', 'form').indexOf(row.form) < 0) errs.push({ field: 'form', message: 'Pick the form' });
  if (row.target_uom && !Store.find('mdm.uom', function (u) { return u.code === row.target_uom; }).length) errs.push({ field: 'targetUom', message: 'Pick a unit' });
  if (row.owner_user_id && !Store.get('mdm.user', row.owner_user_id)) errs.push({ field: 'ownerUserId', message: 'Pick who leads the project' });
  ['start_on', 'target_on'].forEach(function (k) { if (row[k] && (dtDateBad_(row[k]) || !dtYmd_(row[k]))) errs.push({ field: k === 'start_on' ? 'startOn' : 'targetOn', message: 'Enter a real date' }); else row[k] = dtYmd_(row[k]); });
  if (row.start_on && row.target_on && row.target_on < row.start_on) errs.push({ field: 'targetOn', message: 'The target date is before the start' });
  if (dtRndSeesCost_(user) && (p.targetCost !== undefined || !x)) {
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
    if (stage === 'dropped') dtRndStopStudies_(tx, dtRndTrialsOf_(x.id).map(function (t) { return t.id; }), reason);   // Drop 26.6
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
  var lines = Store.find('rnd.spec_line', function (l) { return l.project_id === pid; }), mine = {}, withRes = {};
  lines.forEach(function (l) { mine[l.id] = true; });
  Store.find('rnd.test_result', function (r) { return mine[r.spec_line_id]; }).forEach(function (r) { withRes[r.spec_line_id] = true; });
  return lines.sort(function (a, b) { return Number(a.seq) - Number(b.seq); }).map(function (l) {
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

/* ---------------------------------------------------------------- 5. trials (Drop 26.3) */
/** Units whose share of a batch can be worked out: family and size in the family's main unit. */
var RND_UNIT_FAMILY_ = { KGS: ['mass', 1], GMS: ['mass', 0.001], LTR: ['volume', 1], MLT: ['volume', 0.001] };
var RND_OPEN_TRIAL_ = ['draft', 'made', 'testing', 'passed', 'failed'];   // before a decision: may be dropped
function dtRndR2_(n) { return Math.round(n * 100 + 1e-9) / 100; }
/**
 * The cost of one base unit of an item: its average cost in stock (value ÷ quantity over every place) when it has stock, else its last
 * purchase rate, else its purchase rate, else 0.
 */
function dtRndRate_(item, held) {
  var q = 0, v = 0;
  if (held) { q = held[item.id] ? held[item.id].q : 0; v = held[item.id] ? held[item.id].v : 0; }   // the lookups: every item's stock read once (dtRndHeld_)
  else Store.find('purchase.stock_balance', function (b) { return b.item_id === item.id; }).forEach(function (b) { q += dtNum_(b.on_hand); v += dtNum_(b.value); });
  var r = q > 1e-9 ? v / q : dtNum_(item.last_purchase_rate) > 0 ? dtNum_(item.last_purchase_rate) : dtNum_(item.purchase_rate) > 0 ? dtNum_(item.purchase_rate) : 0;
  return Math.round(r * 1e4) / 1e4;
}
/**
 * A trial's lines worked out. lines: [{itemId, qty, uom, role, note}], each at the item's own rate now (dtRndRate_); refuses an item not in
 * the catalogue or inactive, a unit the item does not have, a quantity not above 0, a role not on the list (blank = other).
 * -> {lines: [{itemId, seq, role, qty, uom, factor, rate, amount, pct, note}], total, perUnit}. amount = qty × factor × rate to the paisa;
 * pct = the line's share of the batch, only when the batch and every line are all mass (KGS, GMS) or all volume (LTR, MLT); else null.
 */
function dtRndPlan_(lines, batchSize, batchUom) {
  var errs = [], roles = dtRndChoices_('rnd.trial_line', 'role'), out = [], fam = RND_UNIT_FAMILY_[batchUom], same = !!fam;
  if (!Array.isArray(lines) || !lines.length) errs.push({ field: 'lines', message: 'Add at least one ingredient' });
  (Array.isArray(lines) ? lines : []).forEach(function (l, i) {
    var f = 'lines[' + i + ']', it = l && l.itemId ? Store.get('mdm.item', String(l.itemId)) : null;
    if (!it || it.deleted_at) { errs.push({ field: f + '.itemId', message: 'Line ' + (i + 1) + ': pick an item' }); return; }
    if (it.status === 'inactive') { errs.push({ field: f + '.itemId', message: it.name + ' is ' + dtRndWord_('inactive') + ': pick another item' }); return; }
    var unit = null; try { unit = dtLineUnit_(it, dtRndText_(l.uom), it.base_uom); } catch (e) { errs.push({ field: f + '.uom', message: (e.errors && e.errors[0] && e.errors[0].message) || e.message }); }
    var qty = dtRndNumIn_(l.qty);
    if (qty === null || isNaN(qty) || qty <= 0) errs.push({ field: f + '.qty', message: it.name + ': enter a quantity above 0' });
    var role = dtRndText_(l.role) || 'other';
    if (roles.indexOf(role) < 0) errs.push({ field: f + '.role', message: it.name + ': pick what the item does in the formula' });
    if (!unit || qty === null || isNaN(qty) || qty <= 0) return;
    var rate = dtRndRate_(it), base = qty * unit.factor, bf = RND_UNIT_FAMILY_[it.base_uom];
    if (!bf || !fam || bf[0] !== fam[0]) same = false;
    out.push({ itemId: it.id, seq: out.length + 1, role: role, qty: qty, uom: unit.uom, factor: unit.factor, rate: rate, amount: dtRndR2_(base * rate), pct: null, note: dtRndText_(l.note), _base: bf ? base * bf[1] : 0 });
  });
  var size = dtRndNumIn_(batchSize);
  if (size === null || isNaN(size) || size <= 0) errs.push({ field: 'batchSize', message: 'Enter the batch size above 0' });
  if (!batchUom || !Store.find('mdm.uom', function (u) { return u.code === batchUom; }).length) errs.push({ field: 'batchUom', message: 'Pick the unit of the batch' });
  dtRndErr_(errs);
  var total = dtRndR2_(out.reduce(function (a, l) { return a + l.amount; }, 0));
  out.forEach(function (l) { if (same) l.pct = dtRndR2_(l._base / (size * fam[1]) * 100); delete l._base; });
  return { lines: out, total: total, perUnit: dtRndR2_(total / size) };
}
/** Every item's stock: {itemId: {q, v}} over every place, read once. */
function dtRndHeld_() { var o = {}; Store.all('purchase.stock_balance').forEach(function (b) { var x = o[b.item_id] = o[b.item_id] || { q: 0, v: 0 }; x.q += dtNum_(b.on_hand); x.v += dtNum_(b.value); }); return o; }
/** rnd.lookups: the catalogue's items with their units and today's rate (dtRndRate_: the trial form works out the cost as the save will), and the units. */
function apiRndLookups_(p, user) {
  dtRndOn_(user);
  var dec = {}, convs = {}, held = dtRndHeld_();
  Store.all('mdm.uom').forEach(function (u) { dec[u.code] = dtNum_(u.decimals); });
  Store.find('mdm.item_uom_conversion', function (c) { return dtNum_(c.factor) > 0; }).forEach(function (c) { (convs[c.item_id] = convs[c.item_id] || []).push({ uom: c.uom_code, factor: dtNum_(c.factor), decimals: dec[c.uom_code] || 0 }); });
  var items = Store.find('mdm.item', function (i) { return i.status !== 'inactive'; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).map(function (i) {
    var units = [{ uom: i.base_uom, factor: 1, decimals: dec[i.base_uom] || 0 }].concat((convs[i.id] || []).filter(function (c) { return c.uom !== i.base_uom; }).sort(function (a, b) { return a.factor - b.factor; }));
    return { id: i.id, name: i.name, code: i.code || '', uom: i.base_uom, units: units, rate: dtRndRate_(i, held) };
  });
  return { items: items, uoms: Store.all('mdm.uom').map(function (u) { return { code: u.code, name: u.name, decimals: dec[u.code] || 0 }; }) };
}
function dtRndTrialLines_(tid) { return Store.find('rnd.trial_line', function (l) { return l.trial_id === tid; }).sort(function (a, b) { return Number(a.seq) - Number(b.seq); }); }
/** The project's trials for its page, by version; the cost per unit only for someone who sees costs. */
function dtRndTrialList_(pr, user) {
  var all = dtRndTrialsOf_(pr.id), byId = {}, cost = dtRndSeesCost_(user);
  all.forEach(function (t) { byId[t.id] = t; });
  return all.sort(function (a, b) { return Number(a.version_no) - Number(b.version_no); }).map(function (t) {
    var o = { id: t.id, no: t.trial_no, version: Number(t.version_no), parentNo: t.parent_trial_id && byId[t.parent_trial_id] ? byId[t.parent_trial_id].trial_no : '', status: t.status,
      madeOn: dtYmd_(t.made_on), approved: t.status === 'approved' || pr.approved_trial_id === t.id };
    if (cost) o.costPerUnit = dtRndNumOut_(t.cost_per_unit);
    return o;
  });
}
function dtRndFiles_(t) { try { return JSON.parse(t.files || '[]') || []; } catch (e) { return []; } }
/** rnd.trialGet {id}: the trial; its lines and cost only for someone who sees costs; parent and children; files; what the person may do. */
function apiRndTrialGet_(p, user) {
  dtRndOn_(user);
  var t = dtRndRow_('rnd.trial', p.id, user), pr = dtRndRow_('rnd.project', t.project_id, user), names = dtNames_(), cost = dtRndSeesCost_(user);
  var par = t.parent_trial_id ? Store.get('rnd.trial', t.parent_trial_id) : null, draft = t.status === 'draft', open = pr.stage !== 'dropped';
  var trial = { id: t.id, version: Number(t.version), no: t.trial_no, versionNo: Number(t.version_no), projectId: pr.id, projectCode: pr.code, projectName: pr.name,
    batchSize: dtRndNumOut_(t.batch_size), batchUom: t.batch_uom, method: t.method || '', changes: t.changes || '', status: t.status, madeOn: dtYmd_(t.made_on),
    madeBy: names[t.made_by_user_id] || '', decidedBy: names[t.decided_by] || '', decidedAt: t.decided_at || '', decisionNote: t.decision_note || '' };
  var out = { trial: trial, parent: par ? { id: par.id, no: par.trial_no, version: Number(par.version_no) } : null,
    children: Store.find('rnd.trial', function (c) { return c.parent_trial_id === t.id; }).sort(function (a, b) { return Number(a.version_no) - Number(b.version_no); })
      .map(function (c) { return { id: c.id, no: c.trial_no, version: Number(c.version_no), status: c.status }; }),
    tests: dtRndTests_(t.id), studies: dtRndStudies_(t.id) };
  if (cost) out.files = dtRndFiles_(t);   // Drop 26.6: files may hold the formulation; the lab technician files results instead
  trial.shelfFlag = dtRndShelfFlag_(t.id);
  if (cost) {
    trial.costTotal = dtRndNumOut_(t.cost_total); trial.costPerUnit = dtRndNumOut_(t.cost_per_unit); trial.target = dtRndNumOut_(pr.target_cost);
    var items = {}; Store.all('mdm.item').forEach(function (i) { items[i.id] = i; });
    out.lines = dtRndTrialLines_(t.id).map(function (l) {
      var it = items[l.item_id] || {};
      return { id: l.id, seq: Number(l.seq), itemId: l.item_id, item: it.name || '', code: it.code || '', baseUom: it.base_uom || '', role: l.role, qty: dtRndNumOut_(l.qty), uom: l.uom,
        factor: dtUomFactor_(it, l.uom) || 1, rate: dtRndNumOut_(l.rate), amount: dtRndNumOut_(l.amount), pct: dtRndNumOut_(l.pct), note: l.note || '' };
    });
  }
  var lines = user.can('rnd.trial_line.edit'), mine = t.made_by_user_id === user.id || t.created_by === user.id;
  // Drop 26.6: each study and each check point says whether this person may stop or skip it; the trial's own flags only when one may
  var mayStop = user.can('rnd.stability_study.edit'), maySkip = user.can('rnd.stability_point.edit'), running = {};
  out.studies.forEach(function (x) { x.canStop = mayStop && x.status === 'running'; if (x.status === 'running') running[x.id] = true; });
  out.tests.cols.forEach(function (c) { if (c.pointId) c.canSkip = maySkip && c.status === 'due' && !!running[c.studyId]; });
  out.can = { edit: open && draft && user.can('rnd.trial.edit') && lines, made: open && draft && user.can('rnd.trial.edit'),
    version: open && user.can('rnd.trial.create') && user.can('rnd.trial_line.create'),
    drop: RND_OPEN_TRIAL_.indexOf(t.status) >= 0 && (mine || user.can('rnd.trial.approve')),
    approve: dtRndMayDecide_(user, t, pr, RND_APPROVE_TRIAL_), reject: dtRndMayDecide_(user, t, pr, RND_DECIDE_TRIAL_),
    study: open && user.can('rnd.stability_study.create') && RND_RESULT_TRIAL_.indexOf(t.status) >= 0,
    stopStudy: out.studies.some(function (x) { return x.canStop; }), skip: out.tests.cols.some(function (c) { return !!c.canSkip; }),
    test: open && user.can('rnd.test_result.create') && RND_RESULT_TRIAL_.indexOf(t.status) >= 0,
    file: t.status !== 'dropped' && user.can('rnd.trial.edit') && cost };
  return out;
}
/** Write a plan's lines onto a trial: the old lines changed in place by order, new ones added, the rest taken out (soft delete). */
function dtRndWriteLines_(tx, tid, plan) {
  var old = dtRndTrialLines_(tid);
  plan.lines.forEach(function (l, i) {
    var row = { seq: l.seq, item_id: l.itemId, role: l.role, qty: l.qty, uom: l.uom, pct: l.pct === null ? '' : l.pct, rate: l.rate, amount: l.amount, note: l.note };
    if (old[i]) tx.update('rnd.trial_line', old[i].id, row); else tx.insert('rnd.trial_line', Object.assign(row, { trial_id: tid }));
  });
  old.slice(plan.lines.length).forEach(function (l) { tx.update('rnd.trial_line', l.id, { deleted_at: new Date() }); });
}
function dtRndNextVersion_(pid) { return Store.all('rnd.trial', true).filter(function (t) { return t.project_id === pid; }).reduce(function (m, t) { return Math.max(m, Number(t.version_no) || 0); }, 0) + 1; }
/** A new trial in the project (Tx), the project moved from idea to trials. -> its id. */
function dtRndInsertTrial_(tx, user, pr, head, plan) {
  var row = Object.assign(head, { project_id: pr.id, trial_no: Numbers.next(tx, user, 'rnd_trial', dtIstYmd_(dtAttNow_())), version_no: dtRndNextVersion_(pr.id), status: 'draft',
    cost_total: plan.total, cost_per_unit: plan.perUnit });
  var id = tx.insert('rnd.trial', row).id;
  dtRndWriteLines_(tx, id, plan);
  var cur = Store.get('rnd.project', pr.id);
  if (cur.stage === 'idea') { tx.update('rnd.project', pr.id, { stage: 'trials' }); tx.log('rnd.project', pr.id, 'status', dtRndWord_('idea') + ' → ' + dtRndWord_('trials') + ': ' + row.trial_no); }
  return id;
}
/**
 * rnd.trialSave {projectId, id?, version?, batchSize, batchUom, method, changes, lines: [{itemId, qty, uom, role, note}]}: a draft, its rates
 * taken again from the items on every save. A new trial takes the next RDT number and the project's next version number.
 * What changed is required on a version (a trial with a parent).
 */
function apiRndTrialSave_(p, user) {
  dtRndOn_(user);
  var pr = dtRndRow_('rnd.project', p.projectId, user), x = p.id ? dtRndRow_('rnd.trial', p.id, user) : null;
  if (!(x ? user.can('rnd.trial.edit') && user.can('rnd.trial_line.edit') : user.can('rnd.trial.create') && user.can('rnd.trial_line.create'))) throw new DtError('no_access', 'msg.no_access');
  if (x && x.project_id !== pr.id) throw new DtError('not_found', 'Not found');
  if (pr.stage === 'dropped') throw new DtError('invalid', 'This project is ' + dtRndWord_(pr.stage) + ': it cannot be changed');
  if (x && x.status !== 'draft') throw new DtError('invalid', 'This trial is ' + dtRndWord_(x.status) + ': it cannot be changed (start a new version)');
  var batchUom = dtRndText_(p.batchUom), changes = dtRndText_(p.changes), plan;
  var noChange = x && x.parent_trial_id && !changes ? { field: 'changes', message: 'Say what changed from ' + Store.get('rnd.trial', x.parent_trial_id).trial_no } : null;   // a version says what changed
  try { plan = dtRndPlan_(p.lines, p.batchSize, batchUom); } catch (e) { if (noChange && e.errors) e.errors.push(noChange); throw e; }
  if (noChange) throw new DtError('invalid', 'invalid', [noChange]);
  var head = { batch_size: dtRndNumIn_(p.batchSize), batch_uom: batchUom, method: dtRndText_(p.method), changes: changes }, id = x ? x.id : null;
  Tx.run(x ? 'rnd_trial_edit' : 'rnd_trial_create', user, function (tx) {
    if (!x) { id = dtRndInsertTrial_(tx, user, pr, head, plan); return; }
    if (Store.get('rnd.trial', x.id).status !== 'draft') throw new DtError('invalid', 'This trial is no longer a draft');
    tx.update('rnd.trial', x.id, Object.assign(head, { cost_total: plan.total, cost_per_unit: plan.perUnit }), p.version);
    dtRndWriteLines_(tx, x.id, plan);
  });
  return apiRndTrialGet_({ id: id }, user);
}
/** rnd.trialVersion {id, changes}: a new draft from a trial, its lines (rates taken again), method and batch copied, with what changed. */
function apiRndTrialVersion_(p, user) {
  dtRndOn_(user);
  if (!user.can('rnd.trial_line.create')) throw new DtError('no_access', 'msg.no_access');
  var t = dtRndRow_('rnd.trial', p.id, user), pr = dtRndRow_('rnd.project', t.project_id, user), changes = dtRndText_(p.changes);
  if (pr.stage === 'dropped') throw new DtError('invalid', 'This project is ' + dtRndWord_(pr.stage) + ': it cannot be changed');
  if (!changes) throw new DtError('invalid', 'invalid', [{ field: 'changes', message: 'Say what changes in the new version' }]);
  var plan = dtRndPlan_(dtRndTrialLines_(t.id).map(function (l) { return { itemId: l.item_id, qty: l.qty, uom: l.uom, role: l.role, note: l.note }; }), t.batch_size, t.batch_uom), id;
  Tx.run('rnd_trial_version', user, function (tx) {
    id = dtRndInsertTrial_(tx, user, pr, { parent_trial_id: t.id, batch_size: dtNum_(t.batch_size), batch_uom: t.batch_uom, method: t.method || '', changes: changes }, plan);
    tx.log('rnd.trial', id, 'insert', 'New version of ' + t.trial_no + ': ' + changes);
  });
  return apiRndTrialGet_({ id: id }, user);
}
/** rnd.trialMade {id, madeOn}: a draft is made in the lab (by this person, on a day up to today); its rates stay as last saved. */
function apiRndTrialMade_(p, user) {
  dtRndOn_(user);
  var t = dtRndRow_('rnd.trial', p.id, user), pr = dtRndRow_('rnd.project', t.project_id, user), on = dtRndText_(p.madeOn);
  if (pr.stage === 'dropped') throw new DtError('invalid', 'This project is ' + dtRndWord_(pr.stage) + ': it cannot be changed');
  if (t.status !== 'draft') throw new DtError('invalid', 'This trial is ' + dtRndWord_(t.status) + ' already');
  if (!on || dtDateBad_(on) || !dtYmd_(on)) throw new DtError('invalid', 'invalid', [{ field: 'madeOn', message: 'Enter the day it was made' }]);
  on = dtYmd_(on);
  if (on > dtIstYmd_(dtAttNow_())) throw new DtError('invalid', 'invalid', [{ field: 'madeOn', message: 'The day it was made cannot be after today' }]);
  Tx.run('rnd_trial_made', user, function (tx) {
    if (Store.get('rnd.trial', t.id).status !== 'draft') throw new DtError('invalid', 'This trial is no longer a draft');
    tx.update('rnd.trial', t.id, { status: 'made', made_on: on, made_by_user_id: user.id }, p.version);
    tx.log('rnd.trial', t.id, 'status', dtRndWord_('draft') + ' → ' + dtRndWord_('made') + ' on ' + on);
  });
  return apiRndTrialGet_({ id: t.id }, user);
}
/** rnd.trialDrop {id, reason}: before a decision, by its maker, the person who saved it first, or an approver; a reason always. */
function apiRndTrialDrop_(p, user) {
  dtRndOn_(user);
  var t = dtRndRow_('rnd.trial', p.id, user), reason = dtRndText_(p.reason);
  if (!(t.made_by_user_id === user.id || t.created_by === user.id || user.can('rnd.trial.approve'))) throw new DtError('no_access', 'Only the person who made the trial, who saved it, or an approver can drop it');
  if (RND_OPEN_TRIAL_.indexOf(t.status) < 0) throw new DtError('invalid', 'This trial is ' + dtRndWord_(t.status) + ': it cannot be dropped');
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('rnd_trial_drop', user, function (tx) {
    if (RND_OPEN_TRIAL_.indexOf(Store.get('rnd.trial', t.id).status) < 0) throw new DtError('invalid', 'This trial was decided meanwhile');
    tx.update('rnd.trial', t.id, { status: 'dropped', decided_by: user.id, decided_at: new Date(), decision_note: reason });
    tx.log('rnd.trial', t.id, 'status', dtRndWord_(t.status) + ' → ' + dtRndWord_('dropped') + ': ' + reason);
    dtRndStopStudies_(tx, [t.id], reason);   // Drop 26.6
  });
  return apiRndTrialGet_({ id: t.id }, user);
}
/** Drive folder documents › rnd › <trial no>. */
function dtRndFolder_(trialNo) {
  var root = dtDocsRoot_(), it = root.getFoldersByName('rnd'), rf = it.hasNext() ? it.next() : root.createFolder('rnd');
  var m = rf.getFoldersByName(trialNo); return m.hasNext() ? m.next() : rf.createFolder(trialNo);
}
var RND_MAX_FILES_ = 20;
/** rnd.trialFile {id, files: [{dataUrl, name}]}: photos and reports (PDF, JPG, PNG; 5 MB each) filed in Drive and kept on the trial. */
function apiRndTrialFile_(p, user) {
  dtRndOn_(user);
  if (!dtRndSeesCost_(user)) throw new DtError('no_access', 'msg.no_access');   // Drop 26.6: trial files may hold the formulation
  var t = dtRndRow_('rnd.trial', p.id, user), errs = [];
  if (t.status === 'dropped') throw new DtError('invalid', 'This trial is ' + dtRndWord_(t.status) + ': it cannot be changed');
  var files = dtVoucherFilesIn_(p.files, errs);
  if (!files.length && !errs.length) errs.push({ field: 'files', message: 'Attach a PDF or a photo (JPG, PNG)' });
  if (files.length + dtRndFiles_(t).length > RND_MAX_FILES_) errs.push({ field: 'files', message: 'At most ' + RND_MAX_FILES_ + ' files on a trial' });
  dtRndErr_(errs);
  var made = [];
  try {
    var folder = dtRndFolder_(t.trial_no);
    files.forEach(function (f) { var file = folder.createFile(Utilities.newBlob(f.bytes, f.mime, f.name.replace(/\.[a-z0-9]+$/i, '') + '.' + f.ext)); made.push({ fileId: file.getId(), name: file.getName(), mime: f.mime, kb: f.kb }); });
    Tx.run('rnd_trial_file', user, function (tx) {
      var cur = Store.get('rnd.trial', t.id);
      tx.update('rnd.trial', t.id, { files: JSON.stringify(dtRndFiles_(cur).concat(made)) });
      tx.log('rnd.trial', t.id, 'update', 'Files added (' + made.length + ')');   // no names: they reach the edit log and History
    });
  } catch (e) { dtDocsTrash_(made); throw e; }
  return { id: t.id, files: dtRndFiles_(Store.get('rnd.trial', t.id)) };
}
/** rnd.file {id, fileId}: a file of the trial, for anyone who sees its formulation (Drop 26.6); logged as an export. */
function apiRndFile_(p, user) {
  dtRndOn_(user);
  if (!dtRndSeesCost_(user)) throw new DtError('no_access', 'msg.no_access');
  var t = dtRndRow_('rnd.trial', p.id, user), a = dtRndFiles_(t).filter(function (f) { return f.fileId === p.fileId; })[0];
  if (!a) throw new DtError('not_found', 'Not found');
  var f; try { f = DriveApp.getFileById(a.fileId); } catch (e) { throw new DtError('not_found', 'The file is no longer in Drive'); }
  Tx.run('rnd_file_open', user, function (tx) { tx.log('rnd.trial', t.id, 'export', 'File opened'); });
  return { name: a.name, mime: a.mime, dataUrl: 'data:' + a.mime + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes()) };
}

/* ---------------------------------------------------------------- 6. test results (Drop 26.4) */
var RND_RESULT_TRIAL_ = ['made', 'testing', 'passed', 'failed', 'approved'];   // a trial in these takes results
var RND_DECIDE_TRIAL_ = ['made', 'testing', 'passed', 'failed'];              // and in these a first test decides its status again
function dtRndPoints_(tid) {
  if (!Config.has('rnd.stability_point')) return [];
  var studies = {}; Store.find('rnd.stability_study', function (x) { return x.trial_id === tid; }).forEach(function (x) { studies[x.id] = x; });
  return Store.find('rnd.stability_point', function (x) { return !!studies[x.study_id]; }).map(function (x) { return { row: x, study: studies[x.study_id] }; })
    .sort(function (a, b) { return String(dtYmd_(a.study.start_on)).localeCompare(String(dtYmd_(b.study.start_on))) || Number(a.row.day) - Number(b.row.day); });
}
/** The latest result of each spec line at each point (or the first test, key 0) of a trial: {'<specLineId>|<pointId or 0>': {row, count}}. Later wins; on the same time, the later row. */
function dtRndLatest_(tid, extra) {
  var out = {}, rows = Store.find('rnd.test_result', function (r) { return r.trial_id === tid; });
  if (extra) rows = rows.concat([extra]);
  rows.forEach(function (r) {
    var k = r.spec_line_id + '|' + (r.point_id || 0), c = out[k];
    if (!c) { out[k] = { row: r, count: 1 }; return; }
    c.count++; if (new Date(r.created_at) >= new Date(c.row.created_at)) c.row = r;   // >=: two saves in the same millisecond, the later row (rows come in the order written) wins
  });
  return out;
}
/** The status a trial's first test gives: every active mandatory line good → passed; any rejected → failed; else (or with no mandatory line) testing. */
function dtRndFirstStatus_(pid, latest) {
  var mand = Store.find('rnd.spec_line', function (l) { return l.project_id === pid && l.status === 'active' && dtBool_(l.mandatory); }), grades = mand.map(function (l) { var c = latest[l.id + '|0']; return c ? c.row.grade : ''; });
  if (grades.indexOf('rejected') >= 0) return 'failed';
  return grades.length && grades.every(function (g) { return g === 'good'; }) ? 'passed' : 'testing';   // no mandatory line: never passed
}
/**
 * The trial's tests for its page, for every viewer (results carry no cost). lines: the project's active spec lines and its retired ones
 * that have a result on this trial; cols: the first test (pointId null), then each shelf-life point; cells keyed '<specLineId>|<pointId or 0>'
 * hold the latest result and how many were entered. A column is done once every active line has a result there.
 */
function dtRndTests_(tid) {
  var t = Store.get('rnd.trial', tid), latest = dtRndLatest_(tid), names = dtNames_(), used = {};
  Object.keys(latest).forEach(function (k) { used[k.split('|')[0]] = true; });
  var lines = Store.find('rnd.spec_line', function (l) { return l.project_id === t.project_id && (l.status === 'active' || used[l.id]); }).sort(function (a, b) { return Number(a.seq) - Number(b.seq); });
  var active = lines.filter(function (l) { return l.status === 'active'; });
  var colDone = function (key) { return active.length > 0 && active.every(function (l) { return !!latest[l.id + '|' + key]; }); };
  var cols = [{ pointId: null, day: null, dueOn: dtYmd_(t.made_on), status: colDone(0) ? 'done' : 'due' }].concat(dtRndPoints_(tid).map(function (x) {
    return { pointId: x.row.id, studyId: x.study.id, condition: x.study.condition, day: Number(x.row.day), dueOn: dtYmd_(x.row.due_on), status: x.row.status };
  }));
  var cells = {};
  Object.keys(latest).forEach(function (k) {
    var r = latest[k].row;
    cells[k] = { value: r.value, grade: r.grade, number: dtRndNumOut_(r.number_value), testedOn: dtYmd_(r.tested_on), by: names[r.tested_by_user_id] || '', note: r.method_note || '', file: r.file || '', count: latest[k].count };
  });
  return { lines: lines.map(function (l) { return { specLineId: l.id, parameter: l.parameter, unit: l.unit || '', kind: l.kind, mandatory: dtBool_(l.mandatory), min: dtRndNumOut_(l.min_value), max: dtRndNumOut_(l.max_value), method: l.method || '', status: l.status }; }),
    cols: cols, cells: cells };
}
/** A shelf-life flag: a latest result at a check point on an active mandatory line is rejected. */
function dtRndShelfFlag_(tid) {
  var t = Store.get('rnd.trial', tid), latest = dtRndLatest_(tid), mand = {};
  Store.find('rnd.spec_line', function (l) { return l.project_id === t.project_id && l.status === 'active' && dtBool_(l.mandatory); }).forEach(function (l) { mand[l.id] = true; });
  return Object.keys(latest).some(function (k) { var p = k.split('|'); return p[1] !== '0' && mand[p[0]] && latest[k].row.grade === 'rejected'; });
}
/**
 * rnd.result {trialId, specLineId, pointId?, value, testedOn?, note?, file?}: a result graded against the spec line. The trial is made,
 * testing, passed, failed or approved; the line active and of the trial's project; a point of one of the trial's studies and not skipped.
 * A new row every time (the earlier ones stay; the latest counts). A first test (no point) decides the status again while the trial is
 * made, testing, passed or failed. -> {result, trialStatus}
 */
function apiRndResult_(p, user) {
  dtRndOn_(user);
  var t = dtRndRow_('rnd.trial', p.trialId, user), pr = dtRndRow_('rnd.project', t.project_id, user), errs = [];
  if (pr.stage === 'dropped') errs.push({ field: 'trialId', message: 'This project is ' + dtRndWord_(pr.stage) + ': it takes no results' });
  else if (RND_RESULT_TRIAL_.indexOf(t.status) < 0) errs.push({ field: 'trialId', message: 'This trial is ' + dtRndWord_(t.status) + (t.status === 'draft' ? ': results are entered once it is made' : ': it takes no results') });
  var sl = p.specLineId ? Store.get('rnd.spec_line', String(p.specLineId)) : null;
  if (!sl || sl.deleted_at || sl.company_id !== user.companyId || sl.project_id !== pr.id) errs.push({ field: 'specLineId', message: 'Pick a line of this project\'s specification' });
  else if (sl.status !== 'active') errs.push({ field: 'specLineId', message: sl.parameter + ' is ' + dtRndWord_(sl.status) + ': it takes no results' });
  var pointId = dtRndText_(p.pointId), pt = null;
  if (pointId) {
    pt = Config.has('rnd.stability_point') ? Store.get('rnd.stability_point', pointId) : null;
    var st = pt ? Store.get('rnd.stability_study', pt.study_id) : null;
    if (!pt || pt.deleted_at || !st || st.trial_id !== t.id) { errs.push({ field: 'pointId', message: 'Pick a check point of this trial' }); pt = null; }
    else if (pt.status === 'skipped') errs.push({ field: 'pointId', message: 'This check point is ' + dtRndWord_(pt.status) });
  }
  var g = sl ? dtRndGrade_(sl.kind, sl.min_value, sl.max_value, p.value) : { error: '' };
  if (g.error) errs.push({ field: 'value', message: (sl ? sl.parameter + ': ' : '') + g.error });
  var on = dtRndText_(p.testedOn) || dtIstYmd_(dtAttNow_());
  if (dtDateBad_(on) || !dtYmd_(on)) errs.push({ field: 'testedOn', message: 'Enter the day it was tested' });
  else {
    on = dtYmd_(on);
    if (on > dtIstYmd_(dtAttNow_())) errs.push({ field: 'testedOn', message: 'The day it was tested cannot be after today' });
    else if (t.made_on && on < dtYmd_(t.made_on)) errs.push({ field: 'testedOn', message: 'The day it was tested is before the trial was made' });
  }
  dtRndErr_(errs);
  var row = { trial_id: t.id, spec_line_id: sl.id, point_id: pt ? pt.id : '', value: dtRndText_(p.value), number_value: g.number === null ? '' : g.number, grade: g.grade,
    tested_on: on, tested_by_user_id: user.id, method_note: dtRndText_(p.note), file: dtRndText_(p.file) }, status;
  Tx.run('rnd_result', user, function (tx) {
    var cur = Store.get('rnd.trial', t.id); status = cur.status;
    if (RND_RESULT_TRIAL_.indexOf(status) < 0) throw new DtError('invalid', 'invalid', [{ field: 'trialId', message: 'This trial is ' + dtRndWord_(status) + ': it takes no results' }]);
    row = tx.insert('rnd.test_result', row);
    if (pt) { dtRndPointMaybeDone_(tx, Store.get('rnd.stability_point', pt.id), pr.id, dtRndLatest_(t.id, row)); return; }
    if (RND_DECIDE_TRIAL_.indexOf(status) < 0) return;
    var next = dtRndFirstStatus_(pr.id, dtRndLatest_(t.id, row));
    if (next === status) return;
    tx.update('rnd.trial', t.id, { status: next });
    tx.log('rnd.trial', t.id, 'status', dtRndWord_(status) + ' → ' + dtRndWord_(next) + ': ' + sl.parameter + ' ' + row.value);
    status = next;
  });
  return { result: { id: row.id, specLineId: sl.id, pointId: pt ? pt.id : null, value: row.value, grade: row.grade, number: g.number, testedOn: on }, trialStatus: status };
}

/* ---------------------------------------------------------------- 7. shelf-life studies and reminders (Drop 26.5) */
var RND_DAYS_MAX_ = 3650;
function dtRndToday_() { return dtIstYmd_(dtAttNow_()); }
/** The check days as typed ("0, 30,90") -> {days: [0,30,90]} sorted, or {error}. Whole numbers 0–3650, each once, at least one. */
function dtRndDaysIn_(v) {
  var parts = dtRndText_(v).split(/[\s,]+/).filter(function (x) { return x !== ''; }), seen = {}, days = [];
  if (!parts.length) return { error: 'Enter the check days, e.g. 0,30,90,180' };
  for (var i = 0; i < parts.length; i++) {
    if (!/^\d+$/.test(parts[i]) || Number(parts[i]) > RND_DAYS_MAX_) return { error: parts[i] + ' is not a day: use whole numbers from 0 to ' + RND_DAYS_MAX_ };
    var d = Number(parts[i]); if (seen[d]) return { error: 'Day ' + d + ' is there twice' };
    seen[d] = true; days.push(d);
  }
  return { days: days.sort(function (a, b) { return a - b; }) };
}
/** The studies of a trial for its page, oldest first. */
function dtRndStudies_(tid) {
  if (!Config.has('rnd.stability_study')) return [];
  return Store.find('rnd.stability_study', function (x) { return x.trial_id === tid; }).sort(function (a, b) { return String(dtYmd_(a.start_on)).localeCompare(String(dtYmd_(b.start_on))) || new Date(a.created_at) - new Date(b.created_at); })
    .map(function (x) { return { id: x.id, version: Number(x.version), condition: x.condition, conditionNote: x.condition_note || '', startOn: dtYmd_(x.start_on), days: x.days, status: x.status, stopReason: x.stop_reason || '' }; });
}
/** Inside a save: a running study whose every point is done or skipped (with the changes of this save in `now`) becomes done. */
function dtRndStudyMaybeDone_(tx, st, now) {
  if (st.status !== 'running') return false;
  var all = Store.find('rnd.stability_point', function (x) { return x.study_id === st.id; });
  if (!all.length || !all.every(function (x) { var s = now[x.id] || x.status; return s === 'done' || s === 'skipped'; })) return false;
  tx.update('rnd.stability_study', st.id, { status: 'done' });
  tx.log('rnd.stability_study', st.id, 'status', dtRndWord_('running') + ' → ' + dtRndWord_('done'));
  return true;
}
/** Inside rnd.result: the point is done once every active spec line of the project has a result there; then maybe the study. */
function dtRndPointMaybeDone_(tx, pt, pid, latest) {
  if (pt.status !== 'due') return;
  var active = Store.find('rnd.spec_line', function (l) { return l.project_id === pid && l.status === 'active'; });
  if (!active.length || !active.every(function (l) { return !!latest[l.id + '|' + pt.id]; })) return;
  tx.update('rnd.stability_point', pt.id, { status: 'done', done_on: dtRndToday_() });
  var now = {}; now[pt.id] = 'done';
  dtRndStudyMaybeDone_(tx, Store.get('rnd.stability_study', pt.study_id), now);
}
/**
 * rnd.studyStart {trialId, condition, conditionNote?, startOn, days}: a shelf-life study of a trial that was made (made, testing, passed,
 * failed or approved), from startOn (not before it was made), one point a day (due on startOn + day). The project moves from idea or
 * trials to shelf life. -> the trial's page, with studyId
 */
function apiRndStudyStart_(p, user) {
  dtRndOn_(user);
  var t = dtRndRow_('rnd.trial', p.trialId, user), pr = dtRndRow_('rnd.project', t.project_id, user), errs = [];
  if (pr.stage === 'dropped') errs.push({ field: 'trialId', message: 'This project is ' + dtRndWord_(pr.stage) + ': it takes no shelf-life study' });
  else if (RND_RESULT_TRIAL_.indexOf(t.status) < 0) errs.push({ field: 'trialId', message: 'This trial is ' + dtRndWord_(t.status) + (t.status === 'draft' ? ': a study starts once it is made' : ': it takes no shelf-life study') });
  var cond = dtRndText_(p.condition), note = dtRndText_(p.conditionNote);
  if (dtRndChoices_('rnd.stability_study', 'condition').indexOf(cond) < 0) errs.push({ field: 'condition', message: 'Pick the storage condition' });
  else if (cond === 'other' && !note) errs.push({ field: 'conditionNote', message: 'Say what the condition is' });
  var on = dtRndText_(p.startOn);
  if (!on || dtDateBad_(on) || !dtYmd_(on)) errs.push({ field: 'startOn', message: 'Enter the day the study starts' });
  else { on = dtYmd_(on); if (t.made_on && on < dtYmd_(t.made_on)) errs.push({ field: 'startOn', message: 'The study cannot start before the trial was made (' + dtYmd_(t.made_on) + ')' }); }
  var d = dtRndDaysIn_(p.days);
  if (d.error) errs.push({ field: 'days', message: d.error });
  dtRndErr_(errs);
  var id;
  Tx.run('rnd_study_start', user, function (tx) {
    var cur = Store.get('rnd.trial', t.id);
    if (RND_RESULT_TRIAL_.indexOf(cur.status) < 0) throw new DtError('invalid', 'invalid', [{ field: 'trialId', message: 'This trial is ' + dtRndWord_(cur.status) + ': it takes no shelf-life study' }]);
    id = tx.insert('rnd.stability_study', { trial_id: t.id, condition: cond, condition_note: note, start_on: on, days: d.days.join(','), status: 'running', stop_reason: '' }).id;
    d.days.forEach(function (day) { tx.insert('rnd.stability_point', { study_id: id, day: day, due_on: dtYmdAdd_(on, day), status: 'due', done_on: '', told_on: '', skip_reason: '' }); });
    tx.log('rnd.trial', t.id, 'update', 'Shelf-life study: ' + dtRndWord_(cond) + (note ? ' (' + note + ')' : '') + ' from ' + on + ', days ' + d.days.join(','));
    var stage = Store.get('rnd.project', pr.id).stage;
    if (stage === 'idea' || stage === 'trials') { tx.update('rnd.project', pr.id, { stage: 'shelf_life' }); tx.log('rnd.project', pr.id, 'status', dtRndWord_(stage) + ' → ' + dtRndWord_('shelf_life') + ': ' + t.trial_no); }
  });
  var out = apiRndTrialGet_({ id: t.id }, user); out.studyId = id; return out;
}
/** rnd.studyStop {id, reason}: a running study is stopped; its due points are skipped with the reason. -> the trial's page */
function apiRndStudyStop_(p, user) {
  dtRndOn_(user);
  var st = dtRndRow_('rnd.stability_study', p.id, user), reason = dtRndText_(p.reason);
  if (st.status !== 'running') throw new DtError('invalid', 'This study is ' + dtRndWord_(st.status));
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why the study stops' }]);
  Tx.run('rnd_study_stop', user, function (tx) {
    if (Store.get('rnd.stability_study', st.id).status !== 'running') throw new DtError('invalid', 'This study was changed meanwhile');
    Store.find('rnd.stability_point', function (x) { return x.study_id === st.id && x.status === 'due'; }).forEach(function (x) { tx.update('rnd.stability_point', x.id, { status: 'skipped', skip_reason: reason }); });
    tx.update('rnd.stability_study', st.id, { status: 'stopped', stop_reason: reason }, p.version);
    tx.log('rnd.stability_study', st.id, 'status', dtRndWord_('running') + ' → ' + dtRndWord_('stopped') + ': ' + reason);
  });
  return apiRndTrialGet_({ id: st.trial_id }, user);
}
/** rnd.pointSkip {id, reason}: a due point of a running study is skipped; the study is done when nothing is left due. -> the trial's page */
function apiRndPointSkip_(p, user) {
  dtRndOn_(user);
  var pt = dtRndRow_('rnd.stability_point', p.id, user), st = dtRndRow_('rnd.stability_study', pt.study_id, user), reason = dtRndText_(p.reason);
  if (pt.status !== 'due') throw new DtError('invalid', 'This check point is ' + dtRndWord_(pt.status));
  if (st.status !== 'running') throw new DtError('invalid', 'This study is ' + dtRndWord_(st.status));
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why this check is skipped' }]);
  Tx.run('rnd_point_skip', user, function (tx) {
    if (Store.get('rnd.stability_point', pt.id).status !== 'due') throw new DtError('invalid', 'This check point was changed meanwhile');
    tx.update('rnd.stability_point', pt.id, { status: 'skipped', skip_reason: reason }, p.version);
    tx.log('rnd.stability_study', st.id, 'update', 'Day ' + Number(pt.day) + ' skipped: ' + reason);
    dtRndStudyMaybeDone_(tx, Store.get('rnd.stability_study', st.id), (function () { var o = {}; o[pt.id] = 'skipped'; return o; })());
  });
  return apiRndTrialGet_({ id: st.trial_id }, user);
}
/** Due points of the company's running studies, due on or before `until` (YYYY-MM-DD), oldest first, with their study and trial. */
function dtRndDuePoints_(user, until) {
  if (!Config.has('rnd.stability_point')) return [];
  var studies = {};
  Store.find('rnd.stability_study', function (x) { return x.company_id === user.companyId && x.status === 'running'; }).forEach(function (x) { studies[x.id] = x; });
  return Store.find('rnd.stability_point', function (x) { return studies[x.study_id] && x.status === 'due' && dtYmd_(x.due_on) <= until; })
    .sort(function (a, b) { return String(dtYmd_(a.due_on)).localeCompare(String(dtYmd_(b.due_on))) || Number(a.day) - Number(b.day); })
    .map(function (x) { return { row: x, study: studies[x.study_id] }; });
}
/** rnd.due: the checks due this week or late: [{pointId, studyId, trialId, trialNo, projectName, condition, day, dueOn, late}], oldest first. */
function apiRndDue_(p, user) {
  dtRndOn_(user);
  if (!user.can('rnd.stability_point.view')) throw new DtError('no_access', 'msg.no_access');
  var today = dtRndToday_(), trials = {}, projects = {};
  return { due: dtRndDuePoints_(user, dtYmdAdd_(today, 7)).map(function (x) {
    var t = trials[x.study.trial_id] = trials[x.study.trial_id] || Store.get('rnd.trial', x.study.trial_id) || {};
    var pr = projects[t.project_id] = projects[t.project_id] || Store.get('rnd.project', t.project_id) || {}, due = dtYmd_(x.row.due_on);
    return { pointId: x.row.id, studyId: x.study.id, trialId: x.study.trial_id, trialNo: t.trial_no || '', projectName: pr.name || '', condition: x.study.condition, day: Number(x.row.day), dueOn: due, late: due < today };
  }) };
}
/**
 * Nightly (job rnd): each due point of a running study, due today or earlier and not yet told, is told once to the trial's maker (while
 * they still hold rnd.project.view and are active) and every
 * holder of rnd.test_result.create in the company (each person once); told_on = today. Quiet ('off') while RND is off. -> {told: points}
 */
function dtRndNightly_(user) {
  if (user.modules.RND === false || !Config.has('rnd.stability_point')) return 'off';
  var today = dtRndToday_(), due = dtRndDuePoints_(user, today).filter(function (x) { return !x.row.told_on; });
  if (!due.length) return { told: 0 };
  var testers = dtUsersWith_(user, 'rnd.test_result.create').map(function (u) { return u.id; }), sees = {};
  dtUsersWith_(user, 'rnd.project.view').forEach(function (u) { sees[u.id] = true; });   // final review M6: the maker only while they still see R&D
  Tx.run('rnd_told', user, function (tx) {
    due.forEach(function (x) {
      var t = Store.get('rnd.trial', x.study.trial_id), pr = Store.get('rnd.project', t.project_id), who = {};
      [sees[t.made_by_user_id] ? t.made_by_user_id : ''].concat(testers).forEach(function (id) { if (id) who[id] = true; });
      var body = 'Shelf-life check due: trial ' + t.trial_no + ' of ' + pr.name + ', day ' + Number(x.row.day) + ' (' + dtRndWord_(x.study.condition) + '), due on ' + dtYmd_(x.row.due_on);
      Object.keys(who).forEach(function (id) { dtNotify_(tx, id, body, 'rndTrial|rnd.trial|' + t.id); });
      tx.update('rnd.stability_point', x.row.id, { told_on: today });
    });
  });
  return { told: due.length };
}

/* ---------------------------------------------------------------- 8. approval (Drop 26.6) */
var RND_APPROVE_TRIAL_ = ['passed', 'failed'];   // a trial in these may be approved (failed with a reason)
/** Inside a save: the running studies of these trials are stopped with the reason, their due points skipped with it (a dropped or rejected trial, a dropped project). */
function dtRndStopStudies_(tx, tids, reason) {
  if (!Config.has('rnd.stability_study') || !tids.length) return;
  var want = {}; tids.forEach(function (id) { want[id] = true; });
  Store.find('rnd.stability_study', function (x) { return want[x.trial_id] && x.status === 'running'; }).forEach(function (st) {
    Store.find('rnd.stability_point', function (x) { return x.study_id === st.id && x.status === 'due'; }).forEach(function (x) { tx.update('rnd.stability_point', x.id, { status: 'skipped', skip_reason: reason }); });
    tx.update('rnd.stability_study', st.id, { status: 'stopped', stop_reason: reason });
    tx.log('rnd.stability_study', st.id, 'status', dtRndWord_('running') + ' → ' + dtRndWord_('stopped') + ': ' + reason);
  });
}
/** May this person approve or reject the trial (its status in `statuses`)? An approver, never its maker nor whoever saved it, the project not dropped. */
function dtRndMayDecide_(user, t, pr, statuses) {
  return user.can('rnd.trial.approve') && t.made_by_user_id !== user.id && t.created_by !== user.id && pr.stage !== 'dropped' && statuses.indexOf(t.status) >= 0;
}
/** The checks both decisions share: the right, someone else than the maker or the person who saved it, the project open. -> {t, pr} */
function dtRndDecideCheck_(p, user) {
  dtRndOn_(user);
  if (!user.can('rnd.trial.approve')) throw new DtError('no_access', 'msg.no_access');
  var t = dtRndRow_('rnd.trial', p.id, user), pr = dtRndRow_('rnd.project', t.project_id, user);
  if (t.made_by_user_id === user.id || t.created_by === user.id) throw new DtError('no_access', 'Someone other than the person who made or saved the trial decides it');
  if (pr.stage === 'dropped') throw new DtError('invalid', 'This project is ' + dtRndWord_(pr.stage) + ': it cannot be changed');
  return { t: t, pr: pr };
}
/**
 * rnd.approve {id, reason?}: a passed trial is approved; a failed one, or a passed one with a shelf-life flag, only with a reason. The
 * project is approved and points at it; a trial approved earlier in the project goes back to the status its first tests give.
 */
function apiRndApprove_(p, user) {
  var x = dtRndDecideCheck_(p, user), t = x.t, pr = x.pr, reason = dtRndText_(p.reason);
  if (RND_APPROVE_TRIAL_.indexOf(t.status) < 0) throw new DtError('invalid', 'This trial is ' + dtRndWord_(t.status) + ': only a trial that ' + dtRndWord_('passed') + ' or ' + dtRndWord_('failed') + ' is approved');
  if (!reason && t.status === 'failed') throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'This trial failed its tests: say why it is approved' }]);
  if (!reason && dtRndShelfFlag_(t.id)) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'A mandatory check failed in the shelf-life study: say why it is approved' }]);
  Tx.run('rnd_trial_approve', user, function (tx) {
    var cur = Store.get('rnd.trial', t.id), proj = Store.get('rnd.project', pr.id);
    if (RND_APPROVE_TRIAL_.indexOf(cur.status) < 0 || proj.stage === 'dropped') throw new DtError('invalid', 'This trial was decided meanwhile');
    if (!reason && (cur.status === 'failed' || dtRndShelfFlag_(t.id))) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why it is approved: it failed a test meanwhile' }]);
    if (proj.approved_trial_id && proj.approved_trial_id !== t.id) {
      var old = Store.get('rnd.trial', proj.approved_trial_id);
      if (old && old.status === 'approved') {
        var back = dtRndFirstStatus_(pr.id, dtRndLatest_(old.id)) === 'failed' ? 'failed' : 'passed';
        tx.update('rnd.trial', old.id, { status: back });
        tx.log('rnd.trial', old.id, 'status', dtRndWord_('approved') + ' → ' + dtRndWord_(back) + ': ' + t.trial_no + ' approved instead');
      }
    }
    tx.update('rnd.trial', t.id, { status: 'approved', decided_by: user.id, decided_at: new Date(), decision_note: reason }, p.version);
    tx.log('rnd.trial', t.id, 'approve', dtRndWord_(cur.status) + ' → ' + dtRndWord_('approved') + (reason ? ': ' + reason : ''));
    tx.update('rnd.project', pr.id, { stage: 'approved', approved_trial_id: t.id });
    if (proj.stage !== 'approved') tx.log('rnd.project', pr.id, 'status', dtRndWord_(proj.stage) + ' → ' + dtRndWord_('approved') + ': ' + t.trial_no);
  });
  return apiRndTrialGet_({ id: t.id }, user);
}
/** rnd.reject {id, reason}: a made, testing, passed or failed trial is rejected with a reason; its running studies stop. */
function apiRndReject_(p, user) {
  var x = dtRndDecideCheck_(p, user), t = x.t, reason = dtRndText_(p.reason);
  if (RND_DECIDE_TRIAL_.indexOf(t.status) < 0) throw new DtError('invalid', 'This trial is ' + dtRndWord_(t.status) + ': it cannot be rejected');
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why the trial is rejected' }]);
  Tx.run('rnd_trial_reject', user, function (tx) {
    var cur = Store.get('rnd.trial', t.id);
    if (RND_DECIDE_TRIAL_.indexOf(cur.status) < 0) throw new DtError('invalid', 'This trial was decided meanwhile');
    tx.update('rnd.trial', t.id, { status: 'rejected', decided_by: user.id, decided_at: new Date(), decision_note: reason }, p.version);
    tx.log('rnd.trial', t.id, 'reject', dtRndWord_(cur.status) + ' → ' + dtRndWord_('rejected') + ': ' + reason);
    dtRndStopStudies_(tx, [t.id], reason);
  });
  return apiRndTrialGet_({ id: t.id }, user);
}
