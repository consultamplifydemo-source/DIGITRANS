/**
 * Drop 20: people development (design work/drop20/od-design.md).
 * 20.1 Job descriptions, KRAs and KPIs on designations (module C7).
 * 20.2 Performance reviews and rewards (PRF).   20.3 The hiring route (in Recruit.gs).   20.4 Training (TRN).
 * 20.5 Workforce planning (WFP).   20.6 Staff feedback and surveys (FBK).
 */
var PEOPLE_ACTIONS = {
  'jd.get': { p: 'mdm.designation.view', fn: function (p, u) { return apiJdGet_(p, u); } },
  'jd.save': { p: 'mdm.designation.edit', fn: function (p, u) { return apiJdSave_(p, u); } },
  'jd.mine': { fn: function (p, u) { return apiJdMine_(p, u); } }
};

/* ---------------------------------------------------------------- shared */
function dtPdJson_(v) { if (v && typeof v === 'object') return v; try { return JSON.parse(v || 'null'); } catch (e) { return null; } }
/** The designation an employee holds now (through the position). */
function dtEmpDesignation_(emp) { var pos = emp && Store.get('mdm.position', emp.position_id); return pos ? Store.get('mdm.designation', pos.designation_id) : null; }
function dtPdName_(emp) { return emp ? dtEmpName_(emp) : ''; }

/* ---------------------------------------------------------------- 20.1 job descriptions and KRAs */
function dtKras_(designationId, all) {
  return Store.find('mdm.designation_kra', function (k) { return k.designation_id === designationId && !k.deleted_at && (all || k.status === 'active'); })
    .sort(function (a, b) { return dtNum_(a.sort_no) - dtNum_(b.sort_no); })
    .map(function (k) { return { id: k.id, version: k.version, title: k.title, weight: dtNum_(k.weight), description: k.description || '', kpis: (dtPdJson_(k.kpis) || []).map(function (x) { return { name: x.name, target: x.target == null ? '' : x.target, unit: x.unit || '', better: x.better === 'lower' ? 'lower' : 'higher' }; }), status: k.status }; });
}
function dtJdOut_(d) {
  var dept = Store.find('mdm.department', function (x) { return x.code === d.department_code; })[0] || {}, rep = d.reports_to_designation_id ? Store.get('mdm.designation', d.reports_to_designation_id) : null;
  return { id: d.id, version: d.version, title: d.title, dept: d.department_code, deptName: dept.name || d.department_code, level: d.authority_level, grade: dtNum_(d.grade_level) || '', reportsTo: rep ? rep.title : '',
    purpose: d.jd_purpose || '', duties: d.jd_duties || '', qualification: d.jd_qualification || '', experience: d.jd_experience || '', skills: d.jd_skills || '', kras: dtKras_(d.id) };
}
function apiJdGet_(p, user) {
  var d = Store.get('mdm.designation', p.designationId); if (!d || d.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  return Object.assign(dtJdOut_(d), { canEdit: user.can('mdm.designation.edit') });
}
/**
 * jd.save {designationId, version, purpose, duties, qualification, experience, skills, kras: [{id?, title, weight, description, kpis: [{name, target, unit, better}]}]}.
 * KRAs not sent are retired (kept for past reviews); the active weights add up to 100 when there are any.
 */
function apiJdSave_(p, user) {
  var d = Store.get('mdm.designation', p.designationId); if (!d || d.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var errs = [], kras = (p.kras || []).filter(function (k) { return String(k.title || '').trim() || String(k.weight || '').trim(); }), total = 0;
  kras.forEach(function (k, i) {
    var w = dtPrNo_(k.weight); if (!String(k.title || '').trim()) errs.push({ field: 'kra' + i + '_title', message: 'msg.required' });
    if (!(w > 0) || w > 100) errs.push({ field: 'kra' + i + '_weight', message: 'Between 1 and 100' }); total += w;
    (k.kpis || []).forEach(function (x, j) { if (!String(x.name || '').trim() && String(x.target || '').trim()) errs.push({ field: 'kra' + i + '_kpi' + j, message: 'Name the KPI' }); if (String(x.target || '').trim() && !isFinite(Number(String(x.target).replace(/,/g, '')))) errs.push({ field: 'kra' + i + '_kpi' + j, message: 'The target is a number' }); });
  });
  if (kras.length > 12) errs.push({ field: 'kras', message: 'At most 12 KRAs' });
  if (kras.length && Math.abs(total - 100) > 0.001) errs.push({ field: 'kras', message: 'The weights add up to ' + Ledger.r2(total) + '%: they must make 100%' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var old = dtKras_(d.id, true), keep = {};
  Tx.run('jd_save', user, function (tx) {
    tx.update('mdm.designation', d.id, { jd_purpose: String(p.purpose || '').trim(), jd_duties: String(p.duties || '').trim(), jd_qualification: String(p.qualification || '').trim(), jd_experience: String(p.experience || '').trim(), jd_skills: String(p.skills || '').trim() }, p.version);
    kras.forEach(function (k, i) {
      var row = { title: String(k.title).trim().slice(0, 120), weight: Ledger.r2(dtPrNo_(k.weight)), description: String(k.description || '').trim(), sort_no: i + 1, status: 'active',
        kpis: (k.kpis || []).filter(function (x) { return String(x.name || '').trim(); }).slice(0, 8).map(function (x) { return { name: String(x.name).trim(), target: String(x.target || '').trim() === '' ? '' : Number(String(x.target).replace(/,/g, '')), unit: String(x.unit || '').trim(), better: x.better === 'lower' ? 'lower' : 'higher' }; }) };
      var was = k.id && old.filter(function (o) { return o.id === k.id; })[0];
      if (was) { keep[was.id] = true; tx.update('mdm.designation_kra', was.id, row); } else tx.insert('mdm.designation_kra', Object.assign({ designation_id: d.id }, row));
    });
    old.forEach(function (o) { if (!keep[o.id] && o.status === 'active') tx.update('mdm.designation_kra', o.id, { status: 'retired' }); });
  });
  return apiJdGet_({ designationId: d.id }, user);
}
/** jd.mine: my job: my designation's description and KRAs. */
function apiJdMine_(p, user) {
  var emp = dtEmpOf_(user), d = dtEmpDesignation_(emp); if (!emp) return { none: true }; if (!d) return { noDesignation: true };
  return dtJdOut_(d);
}

/* ---------------------------------------------------------------- 20.2 performance reviews and rewards (PRF) */
var REVIEW_ACTIONS = {
  'rv.home': { fn: function (p, u) { return apiRvHome_(p, u); } },
  'rv.cycleSave': { p: 'hr.review_cycle.create', fn: function (p, u) { return apiRvCycleSave_(p, u); } },
  'rv.cycleOpen': { p: 'hr.review_cycle.open', fn: function (p, u) { return apiRvCycleOpen_(p, u); } },
  'rv.cycleClose': { p: 'hr.review_cycle.open', fn: function (p, u) { return apiRvCycleClose_(p, u); } },
  'rv.get': { fn: function (p, u) { return apiRvGet_(p, u); } },
  'rv.save': { fn: function (p, u) { return apiRvSave_(p, u); } },
  'rv.back': { fn: function (p, u) { return apiRvBack_(p, u); } },
  'rv.ack': { fn: function (p, u) { return apiRvAck_(p, u); } },
  'rv.history': { fn: function (p, u) { return apiRvHistory_(p, u); } }
};
Object.keys(REVIEW_ACTIONS).forEach(function (k) { PEOPLE_ACTIONS[k] = REVIEW_ACTIONS[k]; });
var RV_BANDS_ = '4.5:outstanding,3.5:exceeds,2.5:meets,1.5:below,0:improve', RV_INCR_ = 'outstanding:12,exceeds:9,meets:6,below:3,improve:0';
/** The Reviews tile: HR, and anyone with an employee record (their own reviews and the ones they do). */
function dtRvTile_(user) { return Config.has('hr.review') && (user.can('hr.review.view') || !!dtEmpOf_(user)); }
function dtRvOn_(user) { if (user.modules.PRF === false || !Config.has('hr.review')) throw new DtError('module_off', 'msg.module_off'); }
function dtRvSet_(user, k, d) { return String(Config.setting(user.companyId, 'review.' + k, d)).trim(); }
/** The bands, highest first: [{min, band}]; and the increment suggested for each band. */
function dtRvBands_(user) {
  var b = dtRvSet_(user, 'bands', RV_BANDS_).split(',').map(function (x) { var y = x.split(':'); return { min: Number(y[0]), band: String(y[1] || '').trim() }; }).filter(function (x) { return isFinite(x.min) && x.band; });
  return (b.length ? b : RV_BANDS_.split(',').map(function (x) { var y = x.split(':'); return { min: Number(y[0]), band: y[1] }; })).sort(function (a, c) { return c.min - a.min; });
}
function dtRvIncr_(user) { var m = {}; dtRvSet_(user, 'increment', RV_INCR_).split(',').forEach(function (x) { var y = x.split(':'); if (y[1] !== undefined && isFinite(Number(y[1]))) m[String(y[0]).trim()] = Number(y[1]); }); return m; }
function dtRvBandOf_(user, score) { var b = dtRvBands_(user); for (var i = 0; i < b.length; i++) if (score >= b[i].min - 1e-9) return b[i].band; return b.length ? b[b.length - 1].band : ''; }
/** Weighted score of a review's lines, 1 to 5: the second reviewer's rating where given, else the manager's. Null while a line has none. */
function dtRvScore_(lines) {
  var w = 0, s = 0, miss = false;
  lines.forEach(function (l) { var r = l.second_rating !== '' && l.second_rating != null ? dtNum_(l.second_rating) : l.manager_rating !== '' && l.manager_rating != null ? dtNum_(l.manager_rating) : null; if (r == null) { miss = true; return; } w += dtNum_(l.weight); s += dtNum_(l.weight) * r; });
  return miss || !w ? null : Math.round(s / w * 100) / 100;
}
function dtRvLines_(id) { return Store.find('hr.review_line', function (l) { return l.review_id === id && !l.deleted_at; }).sort(function (a, b) { return dtNum_(a.sort_no) - dtNum_(b.sort_no); }); }
function dtRvUserOf_(empId) { var e = empId && Store.get('mdm.employee', empId); var u = e ? dtUserOfEmp_(e) : null; return u ? u.id : ''; }
/** Who I am to a review: employee, reviewer, second, hr (may see all), final (may finalise). */
function dtRvRole_(r, user) {
  var me = dtEmpOf_(user), mine = me && me.id === r.employee_id;
  return { mine: !!mine, reviewer: !!(me && me.id === r.reviewer_employee_id), second: !!(me && me.id === r.second_employee_id), hr: user.can('hr.review.view'), final: user.can('hr.review.finalise') && !mine,
    noReviewer: !r.reviewer_employee_id };
}
function dtRvSees_(r, role) { return role.mine || role.reviewer || role.second || role.hr; }
/** Who acts now on a review. */
function dtRvActs_(r, role) {
  if (r.status !== 'open') return false;
  if (r.stage === 'self') return role.mine;
  if (r.stage === 'manager') return role.reviewer || (role.noReviewer && role.final);
  if (r.stage === 'second') return role.second;
  if (r.stage === 'hr') return role.final;
  return false;
}
function dtRvCycleOf_(id, user) { var c = Store.get('hr.review_cycle', id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return c; }
function dtRvOf_(id, user) { var r = Store.get('hr.review', id); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return r; }
function dtRvRow_(r, emps, cycles) {
  var e = emps[r.employee_id] || Store.get('mdm.employee', r.employee_id) || {}, c = cycles[r.review_cycle_id] || Store.get('hr.review_cycle', r.review_cycle_id) || {}, d = Store.get('mdm.designation', r.designation_id) || {};
  return { id: r.id, cycle: c.name || '', period: dtYmd_(c.period_from) + ' – ' + dtYmd_(c.period_to), employee: dtEmpName_(e), designation: d.title || '', stage: r.stage, status: r.status, score: r.score === '' || r.score == null ? null : dtNum_(r.score),
    band: r.final_band || r.band || '', increment: r.increment_pct === '' || r.increment_pct == null ? null : dtNum_(r.increment_pct), reward: r.reward_kind || '', due: r.stage === 'self' ? (c.self_due ? dtYmd_(c.self_due) : '') : r.stage === 'manager' ? (c.manager_due ? dtYmd_(c.manager_due) : '') : '', acked: !!r.acknowledged_at };
}
function apiRvHome_(p, user) {
  dtRvOn_(user);
  var me = dtEmpOf_(user), hr = user.can('hr.review.view'), emps = {}, cycles = {};
  Store.find('hr.review_cycle', function (c) { return c.company_id === user.companyId; }).forEach(function (c) { cycles[c.id] = c; });
  var all = Store.find('hr.review', function (r) { return r.company_id === user.companyId && r.status !== 'cancelled'; });
  var todo = all.filter(function (r) { return dtRvActs_(r, dtRvRole_(r, user)); }).map(function (r) { return dtRvRow_(r, emps, cycles); });
  var mine = me ? all.filter(function (r) { return r.employee_id === me.id; }).map(function (r) { return dtRvRow_(r, emps, cycles); }).sort(function (a, b) { return b.period.localeCompare(a.period); }) : [];
  var team = me ? all.filter(function (r) { return r.reviewer_employee_id === me.id || r.second_employee_id === me.id; }).map(function (r) { return dtRvRow_(r, emps, cycles); }) : [];
  var cyc = hr ? Object.keys(cycles).map(function (k) { var c = cycles[k], rs = all.filter(function (r) { return r.review_cycle_id === c.id; }), by = {}; rs.forEach(function (r) { var st = r.status === 'done' ? 'done' : r.stage; by[st] = (by[st] || 0) + 1; });
    return { id: c.id, version: c.version, name: c.name, kind: c.kind, from: dtYmd_(c.period_from), to: dtYmd_(c.period_to), departments: dtPdJson_(c.departments) || [], method: c.method, status: c.status, selfDue: c.self_due ? dtYmd_(c.self_due) : '', managerDue: c.manager_due ? dtYmd_(c.manager_due) : '', count: rs.length, by: by }; }).sort(function (a, b) { return b.from.localeCompare(a.from); }) : [];
  return { todo: todo, mine: mine, team: team, cycles: cyc, method: dtRvSet_(user, 'method', 'simple'), departments: Store.all('mdm.department').map(function (d) { return { id: d.code, name: d.name }; }),
    can: { create: user.can('hr.review_cycle.create'), open: user.can('hr.review_cycle.open'), finalise: user.can('hr.review.finalise'), hr: hr } };
}
/** rv.cycleSave {id, version, name, kind, from, to, departments, selfDue, managerDue}: a draft cycle. */
function apiRvCycleSave_(p, user) {
  dtRvOn_(user); var c = p.id ? dtRvCycleOf_(p.id, user) : null, errs = [], a = dtDateIn_(p.from), b = dtDateIn_(p.to), sd = p.selfDue ? dtDateIn_(p.selfDue) : '', md = p.managerDue ? dtDateIn_(p.managerDue) : '';
  if (c && c.status !== 'draft') throw new DtError('invalid', 'This cycle is already open');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (['annual', 'half_yearly', 'quarterly', 'probation'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'msg.required' });
  if (!a || a === 'bad') errs.push({ field: 'from', message: 'Pick a date' }); if (!b || b === 'bad' || (a && a !== 'bad' && b < a)) errs.push({ field: 'to', message: 'Pick a date after the start' });
  if (sd === 'bad') errs.push({ field: 'selfDue', message: 'Pick a date' }); if (md === 'bad' || (sd && md && sd !== 'bad' && md < sd)) errs.push({ field: 'managerDue', message: 'On or after the self review' });
  var depts = (p.departments || []).filter(function (x) { return Store.find('mdm.department', function (d) { return d.code === x; }).length; });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim().slice(0, 120), kind: p.kind, period_from: a, period_to: b, departments: depts, self_due: sd || '', manager_due: md || '' };
  Tx.run(c ? 'review_cycle_edit' : 'review_cycle_create', user, function (tx) { if (c) tx.update('hr.review_cycle', c.id, row, p.version); else tx.insert('hr.review_cycle', Object.assign(row, { method: dtRvSet_(user, 'method', 'simple'), self_review: dtRvSet_(user, 'self', 'yes') === 'yes', second_level: dtRvSet_(user, 'second_level', 'yes') === 'yes', status: 'draft' })); });
  return apiRvHome_({}, user);
}
/**
 * rv.cycleOpen {id, version}: a review for every person still working in the cycle's departments who joined before its end, with lines
 * from their designation's KRAs (scorecard) or one Overall line (simple, or no KRAs); the reviewer is the line manager, the second the
 * reviewer's own line manager. Each person and reviewer is told.
 */
function apiRvCycleOpen_(p, user) {
  dtRvOn_(user); var c = dtRvCycleOf_(p.id, user); if (c.status !== 'draft') throw new DtError('invalid', 'This cycle is already open');
  var depts = dtPdJson_(c.departments) || [], end = dtDay_(c.period_to), method = dtRvSet_(user, 'method', 'simple'), self = dtRvSet_(user, 'self', 'yes') === 'yes', second = dtRvSet_(user, 'second_level', 'yes') === 'yes';
  var emps = Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e) && (!e.join_date || dtDay_(e.join_date) <= end) && e.position_id && (!depts.length || depts.indexOf(dtEmpDept_(e).dept) >= 0); });
  if (!emps.length) throw new DtError('invalid', 'Nobody in these departments to review');
  var made = 0;
  Tx.run('review_cycle_open', user, function (tx) {
    tx.update('hr.review_cycle', c.id, { status: 'open', method: method, self_review: self, second_level: second, opened_by: user.id, opened_at: new Date() }, p.version);
    emps.forEach(function (e) {
      var des = dtEmpDesignation_(e), mg = dtLineManagers_(e)[0] || null, sec = mg && second ? (dtLineManagers_(mg)[0] || null) : null;
      var kras = method === 'scorecard' && des ? dtKras_(des.id) : [];
      var r = tx.insert('hr.review', { review_cycle_id: c.id, employee_id: e.id, designation_id: des ? des.id : '', reviewer_employee_id: mg ? mg.id : '', second_employee_id: sec && sec.id !== e.id ? sec.id : '', stage: self ? 'self' : 'manager', status: 'open' });
      (kras.length ? kras : [{ title: 'Overall', weight: 100, kpis: [] }]).forEach(function (k, i) { tx.insert('hr.review_line', { review_id: r.id, kra_title: k.title, weight: k.weight, kpis: (k.kpis || []).map(function (x) { return Object.assign({}, x, { actual: '' }); }), sort_no: i + 1 }); });
      var tell = self ? dtRvUserOf_(e.id) : mg ? dtRvUserOf_(mg.id) : '';
      if (tell) dtNotify_(tx, tell, (self ? 'Your review is open: ' : 'Review ' + dtEmpName_(e) + ': ') + c.name, 'reviews|hr.review|' + r.id);
      made++;
    });
  });
  var out = apiRvHome_({}, user); out.made = made; return out;
}
/** rv.cycleClose {id, version}: reviews not finished are cancelled. */
function apiRvCycleClose_(p, user) {
  dtRvOn_(user); var c = dtRvCycleOf_(p.id, user); if (c.status !== 'open') throw new DtError('invalid', 'Only an open cycle can be closed');
  var left = Store.find('hr.review', function (r) { return r.review_cycle_id === c.id && r.status === 'open'; });
  if (left.length && !String(p.note || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'note', message: left.length + ' reviews are not finished: say why the cycle closes' }]);
  Tx.run('review_cycle_close', user, function (tx) { tx.update('hr.review_cycle', c.id, { status: 'closed' }, p.version); left.forEach(function (r) { tx.update('hr.review', r.id, { status: 'cancelled' }); }); if (left.length) tx.log('hr.review_cycle', c.id, 'status', String(p.note).trim()); });
  return apiRvHome_({}, user);
}
/** One review, shown by who is looking: the employee sees the manager's ratings only once it is done. */
function apiRvGet_(p, user) {
  dtRvOn_(user); var r = dtRvOf_(p.id, user), role = dtRvRole_(r, user); if (!dtRvSees_(r, role)) throw new DtError('not_found', 'Not found');
  var c = Store.get('hr.review_cycle', r.review_cycle_id) || {}, e = Store.get('mdm.employee', r.employee_id) || {}, open = r.status === 'done' || !role.mine || role.reviewer || role.hr;
  var name = function (id) { return id ? dtEmpName_(Store.get('mdm.employee', id)) : ''; }, acts = dtRvActs_(r, role);
  var lines = dtRvLines_(r.id).map(function (l) { return { id: l.id, kra: l.kra_title, weight: dtNum_(l.weight), kpis: dtPdJson_(l.kpis) || [], self: l.self_rating === '' ? null : dtNum_(l.self_rating), selfComment: l.self_comment || '',
    manager: open && l.manager_rating !== '' ? dtNum_(l.manager_rating) : null, managerComment: open ? l.manager_comment || '' : '', second: open && l.second_rating !== '' ? dtNum_(l.second_rating) : null }; });
  var score = open ? (r.score === '' || r.score == null ? null : dtNum_(r.score)) : null;
  return { id: r.id, version: r.version, cycle: c.name, kind: c.kind, period: dtYmd_(c.period_from) + ' – ' + dtYmd_(c.period_to), method: c.method, employee: dtEmpName_(e), employeeId: e.id, designation: (Store.get('mdm.designation', r.designation_id) || {}).title || '',
    reviewer: name(r.reviewer_employee_id), second: name(r.second_employee_id), stage: r.stage, status: r.status, lines: lines, score: score, band: open ? r.band || '' : '', suggested: open && r.suggested_pct !== '' ? dtNum_(r.suggested_pct) : null,
    finalBand: r.status === 'done' || role.hr ? r.final_band || '' : '', increment: r.status === 'done' || role.hr ? (r.increment_pct === '' || r.increment_pct == null ? null : dtNum_(r.increment_pct)) : null,
    rewardKind: r.status === 'done' || role.hr ? r.reward_kind || '' : '', rewardAmount: (r.status === 'done' && role.mine) || user.can('hr.review.finalise') ? (r.reward_amount === '' ? null : dtNum_(r.reward_amount)) : null, rewardNote: r.status === 'done' || role.hr ? r.reward_note || '' : '',
    strengths: open ? r.strengths || '' : '', toImprove: open ? r.to_improve || '' : '', managerComment: open ? r.manager_comment || '' : '', secondComment: open && !role.mine ? r.second_comment || '' : '', employeeComment: r.employee_comment || '', acked: r.acknowledged_at ? dtYmd_(r.acknowledged_at) : '',
    bands: dtRvBands_(user).map(function (b) { return b.band; }), incr: dtRvIncr_(user), acts: acts, as: acts ? r.stage : '', canBack: acts && (r.stage === 'second' || r.stage === 'hr'), canAck: role.mine && r.status === 'done' && !r.acknowledged_at };
}
/**
 * rv.save {id, version, lines: [{id, rating, comment, actuals: [..]}], strengths, toImprove, comment, final: {band, increment, kind, amount, note}, submit}.
 * What can be written follows the stage and who is acting; submit checks every line has a rating and moves the review on.
 */
function apiRvSave_(p, user) {
  dtRvOn_(user); var r = dtRvOf_(p.id, user), role = dtRvRole_(r, user); if (!dtRvActs_(r, role)) throw new DtError('no_access', 'msg.no_access');
  var st = r.stage, lines = dtRvLines_(r.id), byId = {}, errs = [], c = Store.get('hr.review_cycle', r.review_cycle_id) || {};
  (p.lines || []).forEach(function (x) { byId[x.id] = x; });
  var rate = function (v, f) { if (v === '' || v == null) return ''; var n = Number(v); if (!(n >= 1 && n <= 5)) { errs.push({ field: f, message: '1 to 5' }); return ''; } return Math.round(n * 2) / 2; };
  var upd = lines.map(function (l) {
    var x = byId[l.id] || {}, ch = {};
    if (st === 'self') { ch.self_rating = rate(x.rating, 'r_' + l.id); ch.self_comment = String(x.comment || '').trim(); }
    if (st === 'manager') { ch.manager_rating = rate(x.rating, 'r_' + l.id); ch.manager_comment = String(x.comment || '').trim(); }
    if (st === 'second') ch.second_rating = rate(x.rating, 'r_' + l.id);
    if ((st === 'self' || st === 'manager') && x.actuals) { var k = dtPdJson_(l.kpis) || []; k.forEach(function (y, j) { var a = x.actuals[j]; if (a !== undefined) y.actual = String(a).trim() === '' ? '' : Number(String(a).replace(/,/g, '')); }); ch.kpis = k; }
    if (p.submit && (st === 'self' || st === 'manager') && ch[st === 'self' ? 'self_rating' : 'manager_rating'] === '') errs.push({ field: 'r_' + l.id, message: 'Rate this' });
    return { l: l, ch: ch };
  });
  var fin = p.final || {}, rows = upd.map(function (u) { return Object.assign({}, u.l, u.ch); }), score = dtRvScore_(rows), band = score == null ? '' : dtRvBandOf_(user, score), sug = band ? dtRvIncr_(user)[band] : '';
  if (st === 'hr' && p.submit) {
    var bands = dtRvBands_(user).map(function (b) { return b.band; }); if (bands.indexOf(fin.band) < 0) errs.push({ field: 'band', message: 'Pick a band' });
    if (fin.band && fin.band !== r.band && !String(fin.note || '').trim()) errs.push({ field: 'note', message: 'Say why the band is not the one worked out' });
    if (['none', 'increment', 'bonus', 'promotion', 'letter'].indexOf(fin.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
    if (fin.increment !== '' && fin.increment != null && !(Number(fin.increment) >= 0 && Number(fin.increment) <= 100)) errs.push({ field: 'increment', message: '0 to 100' });
    if (fin.kind === 'bonus' && !(Number(fin.amount) > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var next = st, done = false;
  if (p.submit) next = st === 'self' ? 'manager' : st === 'manager' ? (r.second_employee_id && dtBool_(c.second_level) ? 'second' : 'hr') : st === 'second' ? 'hr' : 'done';
  Tx.run('review_' + st + (p.submit ? '_submit' : '_save'), user, function (tx) {
    upd.forEach(function (u) { if (Object.keys(u.ch).length) tx.update('hr.review_line', u.l.id, u.ch); });
    var ch = { stage: next };
    if (st === 'manager') { ch.strengths = String(p.strengths || '').trim(); ch.to_improve = String(p.toImprove || '').trim(); ch.manager_comment = String(p.comment || '').trim(); }
    if (st === 'second') ch.second_comment = String(p.comment || '').trim();
    if (st !== 'self') { ch.score = score == null ? '' : score; ch.band = band; ch.suggested_pct = sug === undefined ? '' : sug; }
    if (p.submit) ch[st === 'hr' ? 'final_at' : st + '_at'] = new Date();
    if (st === 'hr' && p.submit) { done = true; Object.assign(ch, { status: 'done', final_band: fin.band, increment_pct: fin.increment === '' || fin.increment == null ? '' : Ledger.r2(Number(fin.increment)), reward_kind: fin.kind, reward_amount: fin.kind === 'bonus' ? Ledger.r2(Number(fin.amount)) : '', reward_note: String(fin.note || '').trim(), final_by: user.id }); }
    tx.update('hr.review', r.id, ch, p.version);
    if (p.submit) {
      var e = Store.get('mdm.employee', r.employee_id) || {}, who = dtEmpName_(e), link = 'reviews|hr.review|' + r.id;
      var to = next === 'manager' ? (r.reviewer_employee_id ? [dtRvUserOf_(r.reviewer_employee_id)] : dtUsersWith_(user, 'hr.review.finalise').map(function (u) { return u.id; })) : next === 'second' ? [dtRvUserOf_(r.second_employee_id)] : next === 'hr' ? dtUsersWith_(user, 'hr.review.finalise').map(function (u) { return u.id; }) : [dtRvUserOf_(r.employee_id)];
      to.filter(function (u) { return u && u !== user.id; }).forEach(function (u) { dtNotify_(tx, u, (done ? 'Your review is finished: ' : 'Review of ' + who + ' waits for you: ') + c.name, link); });
      if (done && ((fin.kind === 'increment' && Number(fin.increment) > 0) || fin.kind === 'bonus' || fin.kind === 'promotion')) dtUsersWith_(user, 'hr.salary_structure.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, who + ': ' + fin.kind + (fin.kind === 'increment' ? ' ' + Number(fin.increment) + '%' : fin.kind === 'bonus' ? ' ₹' + Number(fin.amount) : '') + ' from the review ' + c.name + '. Change the salary on Salary set-up.', link); });
    }
  });
  return apiRvGet_({ id: r.id }, user);
}
/** rv.back {id, version, note}: the second reviewer or HR sends it back to the reviewer. */
function apiRvBack_(p, user) {
  dtRvOn_(user); var r = dtRvOf_(p.id, user), role = dtRvRole_(r, user); if (!dtRvActs_(r, role) || (r.stage !== 'second' && r.stage !== 'hr')) throw new DtError('no_access', 'msg.no_access');
  var note = String(p.note || '').trim(); if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say what to look at again' }]);
  Tx.run('review_back', user, function (tx) { tx.update('hr.review', r.id, { stage: 'manager' }, p.version); tx.log('hr.review', r.id, 'status', 'Sent back: ' + note); var to = r.reviewer_employee_id ? dtRvUserOf_(r.reviewer_employee_id) : ''; if (to) dtNotify_(tx, to, 'A review came back to you: ' + note, 'reviews|hr.review|' + r.id); });
  return apiRvGet_({ id: r.id }, user);
}
/** rv.ack {id, version, comment}: the employee has seen the result. */
function apiRvAck_(p, user) {
  dtRvOn_(user); var r = dtRvOf_(p.id, user), role = dtRvRole_(r, user); if (!role.mine || r.status !== 'done' || r.acknowledged_at) throw new DtError('no_access', 'msg.no_access');
  Tx.run('review_ack', user, function (tx) { tx.update('hr.review', r.id, { acknowledged_at: new Date(), employee_comment: String(p.comment || '').trim() }, p.version); });
  return apiRvGet_({ id: r.id }, user);
}
/** rv.history {employeeId}: finished reviews of one person, for HR and the people above them on the chart. */
function apiRvHistory_(p, user) {
  if (user.modules.PRF === false || !Config.has('hr.review')) return { rows: null };
  var e = Store.get('mdm.employee', p.employeeId); if (!e || e.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user), above = false, x = e, n = 0; while (me && x && n++ < 12) { var m = dtLineManagers_(x)[0]; if (!m) break; if (m.id === me.id) { above = true; break; } x = m; }
  if (!user.can('hr.review.view') && !above && !(me && me.id === e.id)) return { rows: null };
  var cycles = {}; return { rows: Store.find('hr.review', function (r) { return r.employee_id === e.id && r.status === 'done'; }).map(function (r) { return dtRvRow_(r, {}, cycles); }).sort(function (a, b) { return b.period.localeCompare(a.period); }) };
}
