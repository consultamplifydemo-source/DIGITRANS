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
    awards: Config.has('hr.award') ? Store.find('hr.award', function (w) { var d = dtYmd_(w.award_date); return w.employee_id === r.employee_id && (w.status === 'approved' || w.status === 'paid') && d >= dtYmd_(c.period_from) && d <= dtYmd_(c.period_to); }).map(function (w) { return { title: w.title, date: dtYmd_(w.award_date), citation: w.citation }; }) : [],   // Drop 20.7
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

/* ---------------------------------------------------------------- 20.4 training and development (TRN) */
var TRAINING_ACTIONS = {
  'tr.home': { fn: function (p, u) { return apiTrHome_(p, u); } },
  'tr.programSave': { any: ['hr.training_program.create', 'hr.training_program.edit'], fn: function (p, u) { return apiTrProgramSave_(p, u); } },
  'tr.sessionSave': { any: ['hr.training_session.create', 'hr.training_session.edit'], fn: function (p, u) { return apiTrSessionSave_(p, u); } },
  'tr.session': { fn: function (p, u) { return apiTrSession_(p, u); } },
  'tr.nominate': { fn: function (p, u) { return apiTrNominate_(p, u); } },
  'tr.mark': { p: 'hr.training_session.edit', fn: function (p, u) { return apiTrMark_(p, u); } },
  'tr.cancel': { p: 'hr.training_session.edit', fn: function (p, u) { return apiTrCancel_(p, u); } },
  'tr.feedback': { fn: function (p, u) { return apiTrFeedback_(p, u); } },
  'tr.history': { fn: function (p, u) { return apiTrHistory_(p, u); } }
};
Object.keys(TRAINING_ACTIONS).forEach(function (k) { PEOPLE_ACTIONS[k] = TRAINING_ACTIONS[k]; });
var TR_KINDS_ = ['induction', 'safety', 'skill', 'compliance', 'soft_skill', 'other'], TR_MODES_ = ['classroom', 'on_the_job', 'online', 'external'];
function dtTrTile_(user) { return Config.has('hr.training_session') && (user.can('hr.training_session.view') || !!dtEmpOf_(user)); }
function dtTrOn_(user) { if (user.modules.TRN === false || !Config.has('hr.training_session')) throw new DtError('module_off', 'msg.module_off'); }
/** The people who report to me (directly), still working. */
function dtMyTeam_(user) { var me = dtEmpOf_(user); if (!me) return []; return Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e) && e.id !== me.id && dtLineManagers_(e).some(function (m) { return m.id === me.id; }); }); }
function dtTrMay_(user, emp) { return user.can('hr.training_session.edit') || dtMyTeam_(user).some(function (e) { return e.id === emp.id; }); }
function dtTrPrograms_(user) { return Store.find('hr.training_program', function (x) { return x.company_id === user.companyId && !x.deleted_at; }); }
/** Training an employee must have and has not (or not within the refresher months): mandatory programmes for their designation. */
function dtTrDue_(user, emp, progs, att) {
  var des = dtEmpDesignation_(emp); if (!des) return [];
  var today = dtDay_();
  return progs.filter(function (pr) { return pr.status === 'active' && dtBool_(pr.mandatory) && (dtPdJson_(pr.designation_ids) || []).indexOf(des.id) >= 0; }).map(function (pr) {
    var last = att.filter(function (a) { return a.emp === emp.id && a.prog === pr.id; }).sort(function (a, b) { return b.on.localeCompare(a.on); })[0];
    var m = dtNum_(pr.refresh_months), dueOn = !last ? '' : m ? dtYmd_(new Date(dtDay_(last.on).getFullYear(), dtDay_(last.on).getMonth() + m, dtDay_(last.on).getDate())) : null;
    if (last && (dueOn === null || dtDay_(dueOn) > today)) return null;
    return { employeeId: emp.id, employee: dtEmpName_(emp), programId: pr.id, program: pr.title, last: last ? last.on : '', dueOn: dueOn || '' };
  }).filter(Boolean);
}
/** Attendance passed, by employee and programme: [{emp, prog, on}]. */
function dtTrAttended_(user) {
  var ses = {}; Store.find('hr.training_session', function (s) { return s.company_id === user.companyId && s.status === 'done'; }).forEach(function (s) { ses[s.id] = s; });
  return Store.find('hr.training_attendee', function (a) { return ses[a.training_session_id] && a.status === 'attended' && a.passed !== false && String(a.passed) !== 'false'; }).map(function (a) { var s = ses[a.training_session_id]; return { emp: a.employee_id, prog: s.training_program_id || '', on: dtYmd_(s.end_on || s.start_on) }; });
}
function dtTrSesRow_(s, att) {
  var list = att.filter(function (a) { return a.training_session_id === s.id && a.status !== 'cancelled'; });
  return { id: s.id, title: s.title, programId: s.training_program_id || '', start: dtYmd_(s.start_on), end: dtYmd_(s.end_on), time: s.time_from || '', place: s.place || '', trainer: s.trainer || '', capacity: s.capacity === '' || s.capacity == null ? null : dtNum_(s.capacity), status: s.status, nominated: list.length };
}
function apiTrHome_(p, user) {
  dtTrOn_(user);
  var me = dtEmpOf_(user), hr = user.can('hr.training_session.view'), year = Number(p.year) || dtDay_().getFullYear(), from = year + '-01-01', to = year + '-12-31';
  var team = dtMyTeam_(user), teamIds = {}; team.forEach(function (e) { teamIds[e.id] = true; });
  var att = Store.find('hr.training_attendee', function (a) { return a.company_id === user.companyId; });
  var mineIds = {}; att.forEach(function (a) { if ((me && a.employee_id === me.id) || teamIds[a.employee_id]) mineIds[a.training_session_id] = true; });
  var sessions = Store.find('hr.training_session', function (s) { var d = dtYmd_(s.start_on); return s.company_id === user.companyId && d >= from && d <= to && (hr || mineIds[s.id] || (team.length && s.status === 'planned')); })
    .map(function (s) { return dtTrSesRow_(s, att); }).sort(function (a, b) { return a.start.localeCompare(b.start); });
  var progs = dtTrPrograms_(user), done = dtTrAttended_(user), due = [];
  (hr ? Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e); }) : team.concat(me ? [me] : [])).forEach(function (e) { due = due.concat(dtTrDue_(user, e, progs, done)); });
  var mine = me ? att.filter(function (a) { return a.employee_id === me.id && a.status !== 'cancelled'; }).map(function (a) { var s = Store.get('hr.training_session', a.training_session_id) || {}; return { attendeeId: a.id, version: a.version, sessionId: s.id, title: s.title, start: dtYmd_(s.start_on), status: a.status, sessionStatus: s.status, score: a.score === '' ? null : dtNum_(a.score), passed: a.passed === '' ? null : dtBool_(a.passed), rating: a.rating === '' ? null : dtNum_(a.rating) }; }).sort(function (a, b) { return b.start.localeCompare(a.start); }) : [];
  return { year: year, sessions: sessions, due: due.sort(function (a, b) { return a.employee.localeCompare(b.employee) || a.program.localeCompare(b.program); }), mine: mine,
    programs: hr ? progs.map(function (x) { return { id: x.id, version: x.version, title: x.title, kind: x.kind, mode: x.mode, provider: x.provider || '', hours: x.hours === '' ? '' : dtNum_(x.hours), skills: x.skills || '', designations: dtPdJson_(x.designation_ids) || [], mandatory: dtBool_(x.mandatory), refresh: x.refresh_months === '' ? '' : dtNum_(x.refresh_months), status: x.status }; }).sort(function (a, b) { return a.title.localeCompare(b.title); }) : progs.filter(function (x) { return x.status === 'active'; }).map(function (x) { return { id: x.id, title: x.title }; }),
    designations: hr ? Store.find('mdm.designation', function (d) { return d.company_id === user.companyId && d.status === 'active'; }).map(function (d) { return { id: d.id, title: d.title }; }).sort(function (a, b) { return a.title.localeCompare(b.title); }) : [],
    kinds: TR_KINDS_, modes: TR_MODES_, can: { manage: user.can('hr.training_session.edit'), programs: user.can('hr.training_program.create'), nominate: user.can('hr.training_session.edit') || team.length > 0 } };
}
/** tr.programSave {id, version, title, kind, mode, provider, hours, skills, designations, mandatory, refresh, status}. */
function apiTrProgramSave_(p, user) {
  dtTrOn_(user); var x = p.id ? Store.get('hr.training_program', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!String(p.title || '').trim()) errs.push({ field: 'title', message: 'msg.required' }); if (TR_KINDS_.indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'msg.required' }); if (TR_MODES_.indexOf(p.mode) < 0) errs.push({ field: 'mode', message: 'msg.required' });
  var rm = p.refresh === '' || p.refresh == null ? '' : Math.round(dtPrNo_(p.refresh)); if (rm !== '' && (rm < 1 || rm > 120)) errs.push({ field: 'refresh', message: '1 to 120 months' });
  if (dtBool_(p.mandatory) && !(p.designations || []).length) errs.push({ field: 'designations', message: 'Pick the designations that must have it' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { title: String(p.title).trim().slice(0, 120), kind: p.kind, mode: p.mode, provider: String(p.provider || '').trim(), hours: p.hours === '' || p.hours == null ? '' : Ledger.r2(dtPrNo_(p.hours)), skills: String(p.skills || '').trim(), designation_ids: (p.designations || []).filter(function (id) { var d = Store.get('mdm.designation', id); return d && d.company_id === user.companyId; }), mandatory: dtBool_(p.mandatory), refresh_months: rm, status: p.status === 'retired' ? 'retired' : 'active' };
  Tx.run(x ? 'training_program_edit' : 'training_program_create', user, function (tx) { if (x) tx.update('hr.training_program', x.id, row, p.version); else tx.insert('hr.training_program', row); });
  return apiTrHome_({ year: p.year }, user);
}
/** tr.sessionSave {id, version, programId, title, start, end, time, place, trainer, capacity, cost, note}. */
function apiTrSessionSave_(p, user) {
  dtTrOn_(user); var s = p.id ? Store.get('hr.training_session', p.id) : null, errs = [], a = dtDateIn_(p.start), b = p.end ? dtDateIn_(p.end) : a;
  if (p.id && (!s || s.company_id !== user.companyId)) throw new DtError('not_found', 'Not found'); if (s && s.status !== 'planned') throw new DtError('invalid', 'Only a planned session can be changed');
  var pr = p.programId ? Store.get('hr.training_program', p.programId) : null; if (p.programId && (!pr || pr.company_id !== user.companyId)) errs.push({ field: 'programId', message: 'Pick a programme' });
  var title = String(p.title || '').trim() || (pr ? pr.title : ''); if (!title) errs.push({ field: 'title', message: 'Name the session or pick a programme' });
  if (!a || a === 'bad') errs.push({ field: 'start', message: 'Pick a date' }); if (!b || b === 'bad' || (a && a !== 'bad' && b < a)) errs.push({ field: 'end', message: 'On or after the first day' });
  if (p.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(p.time))) errs.push({ field: 'time', message: 'HH:MM' });
  var cap = p.capacity === '' || p.capacity == null ? '' : Math.round(dtPrNo_(p.capacity)); if (cap !== '' && cap < 1) errs.push({ field: 'capacity', message: 'At least 1' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { training_program_id: pr ? pr.id : '', title: title.slice(0, 120), start_on: a, end_on: b, time_from: String(p.time || ''), place: String(p.place || '').trim(), trainer: String(p.trainer || '').trim(), capacity: cap, cost: p.cost === '' || p.cost == null ? '' : Ledger.r2(dtPrNo_(p.cost)), note: String(p.note || '').trim() }, id;
  Tx.run(s ? 'training_session_edit' : 'training_session_create', user, function (tx) { if (s) { tx.update('hr.training_session', s.id, row, p.version); id = s.id; } else id = tx.insert('hr.training_session', Object.assign(row, { status: 'planned' })).id; });
  return apiTrSession_({ id: id }, user);
}
function dtTrSesOf_(id, user) { var s = Store.get('hr.training_session', id); if (!s || s.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return s; }
/** One session with who is in it: HR sees everyone; a manager their own people; an employee themselves. */
function apiTrSession_(p, user) {
  dtTrOn_(user); var s = dtTrSesOf_(p.id, user), hr = user.can('hr.training_session.view'), me = dtEmpOf_(user), team = dtMyTeam_(user), ids = {}; team.forEach(function (e) { ids[e.id] = true; });
  var all = Store.find('hr.training_attendee', function (a) { return a.training_session_id === s.id && a.status !== 'cancelled'; });
  var mine = all.filter(function (a) { return me && a.employee_id === me.id; })[0];
  if (!hr && !mine && !team.length) throw new DtError('not_found', 'Not found');
  var seen = all.filter(function (a) { return hr || ids[a.employee_id] || (me && a.employee_id === me.id); });
  var pr = s.training_program_id ? Store.get('hr.training_program', s.training_program_id) : null;
  return { session: Object.assign(dtTrSesRow_(s, all), { version: s.version, cost: hr && s.cost !== '' ? dtNum_(s.cost) : null, note: s.note || '', program: pr ? pr.title : '', kind: pr ? pr.kind : '', mode: pr ? pr.mode : '', hours: pr && pr.hours !== '' ? dtNum_(pr.hours) : null }),
    attendees: seen.map(function (a) { var e = Store.get('mdm.employee', a.employee_id) || {}; return { id: a.id, version: a.version, employeeId: e.id, name: dtEmpName_(e), status: a.status, score: a.score === '' ? null : dtNum_(a.score), passed: a.passed === '' || a.passed == null ? null : dtBool_(a.passed), rating: a.rating === '' ? null : dtNum_(a.rating), comment: hr ? a.comment || '' : '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    canPick: s.status === 'planned' ? (hr && user.can('hr.training_session.edit') ? Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e); }) : team).filter(function (e) { return !all.some(function (a) { return a.employee_id === e.id; }); }).map(function (e) { return { id: e.id, name: dtEmpName_(e) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) : [],
    mine: mine ? { id: mine.id, version: mine.version, status: mine.status, rating: mine.rating === '' ? null : dtNum_(mine.rating) } : null,
    can: { manage: user.can('hr.training_session.edit'), rate: !!mine && s.status === 'done' && mine.status === 'attended' && (mine.rating === '' || mine.rating == null) } };
}
/** tr.nominate {sessionId, employeeIds}: HR anyone, a manager their own people; within the capacity; each person is told. */
function apiTrNominate_(p, user) {
  dtTrOn_(user); var s = dtTrSesOf_(p.sessionId, user); if (s.status !== 'planned') throw new DtError('invalid', 'Only a planned session takes people');
  var ids = (p.employeeIds || []).filter(function (x, i, a) { return a.indexOf(x) === i; }), errs = [];
  var have = Store.find('hr.training_attendee', function (a) { return a.training_session_id === s.id && a.status !== 'cancelled'; });
  var emps = ids.map(function (id) { var e = Store.get('mdm.employee', id); if (!e || e.company_id !== user.companyId || !dtActiveEmp_(e)) errs.push({ field: 'employeeIds', message: 'Not found' }); else if (!dtTrMay_(user, e)) errs.push({ field: 'employeeIds', message: dtEmpName_(e) + ' is not in your team' }); return e; }).filter(function (e) { return e && !have.some(function (a) { return a.employee_id === e.id; }); });
  if (!ids.length) errs.push({ field: 'employeeIds', message: 'Pick the people' });
  if (s.capacity !== '' && s.capacity != null && have.length + emps.length > dtNum_(s.capacity)) errs.push({ field: 'employeeIds', message: 'Only ' + Math.max(0, dtNum_(s.capacity) - have.length) + ' places left' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('training_nominate', user, function (tx) { emps.forEach(function (e) { tx.insert('hr.training_attendee', { training_session_id: s.id, employee_id: e.id, nominated_by: user.id, status: 'nominated' }); var u = dtRvUserOf_(e.id); if (u && u !== user.id) dtNotify_(tx, u, 'Training: ' + s.title + ' on ' + dtYmd_(s.start_on) + (s.place ? ', ' + s.place : ''), 'training|hr.training_session|' + s.id); }); });
  return apiTrSession_({ id: s.id }, user);
}
/** tr.mark {sessionId, version, rows: [{id, status: attended | absent, score, passed}], done}: attendance and results; done closes the session. */
function apiTrMark_(p, user) {
  dtTrOn_(user); var s = dtTrSesOf_(p.sessionId, user); if (s.status !== 'planned') throw new DtError('invalid', 'This session is already closed');
  var errs = [], rows = (p.rows || []).map(function (r) { var a = Store.get('hr.training_attendee', r.id); if (!a || a.training_session_id !== s.id) errs.push({ field: 'rows', message: 'Not found' }); if (['attended', 'absent', 'nominated'].indexOf(r.status) < 0) errs.push({ field: 'st_' + r.id, message: 'Attended or absent' }); var sc = r.score === '' || r.score == null ? '' : dtPrNo_(r.score); if (sc !== '' && (sc < 0 || sc > 100)) errs.push({ field: 'sc_' + r.id, message: '0 to 100' }); return { a: a, r: r, sc: sc }; });
  if (p.done && rows.some(function (x) { return x.r.status === 'nominated'; })) errs.push({ field: 'rows', message: 'Mark everyone attended or absent first' });
  if (p.done && dtDay_(s.start_on) > dtDay_()) errs.push({ field: 'rows', message: 'The session has not started yet' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run(p.done ? 'training_done' : 'training_mark', user, function (tx) {
    rows.forEach(function (x) { tx.update('hr.training_attendee', x.a.id, { status: x.r.status, score: x.r.status === 'attended' ? x.sc : '', passed: x.r.status === 'attended' ? (x.r.passed === false || x.r.passed === 'no' ? false : true) : '' }); });
    if (p.done) { tx.update('hr.training_session', s.id, { status: 'done' }, p.version); rows.forEach(function (x) { if (x.r.status === 'attended') { var u = dtRvUserOf_(x.a.employee_id); if (u) dtNotify_(tx, u, 'How was the training ' + s.title + '? Rate it in Training.', 'training|hr.training_session|' + s.id); } }); }
  });
  return apiTrSession_({ id: s.id }, user);
}
function apiTrCancel_(p, user) {
  dtTrOn_(user); var s = dtTrSesOf_(p.sessionId, user), note = String(p.note || '').trim(); if (s.status !== 'planned') throw new DtError('invalid', 'Only a planned session can be cancelled'); if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  var att = Store.find('hr.training_attendee', function (a) { return a.training_session_id === s.id && a.status === 'nominated'; });
  Tx.run('training_cancel', user, function (tx) { tx.update('hr.training_session', s.id, { status: 'cancelled', note: (s.note ? s.note + ' · ' : '') + note }, p.version); att.forEach(function (a) { tx.update('hr.training_attendee', a.id, { status: 'cancelled' }); var u = dtRvUserOf_(a.employee_id); if (u) dtNotify_(tx, u, 'Training cancelled: ' + s.title + ' (' + note + ')', 'training'); }); });
  return apiTrSession_({ id: s.id }, user);
}
/** tr.feedback {id, version, rating 1-5, comment}: the attendee rates a session they attended. */
function apiTrFeedback_(p, user) {
  dtTrOn_(user); var a = Store.get('hr.training_attendee', p.id), me = dtEmpOf_(user); if (!a || !me || a.employee_id !== me.id || a.status !== 'attended') throw new DtError('no_access', 'msg.no_access');
  var n = Math.round(Number(p.rating)); if (!(n >= 1 && n <= 5)) throw new DtError('invalid', 'invalid', [{ field: 'rating', message: '1 to 5' }]);
  Tx.run('training_feedback', user, function (tx) { tx.update('hr.training_attendee', a.id, { rating: n, comment: String(p.comment || '').trim() }, p.version); });
  return apiTrSession_({ id: a.training_session_id }, user);
}
/** tr.history {employeeId}: sessions a person attended, and what is due, for HR, their managers and themselves. */
function apiTrHistory_(p, user) {
  if (user.modules.TRN === false || !Config.has('hr.training_session')) return { rows: null };
  var e = Store.get('mdm.employee', p.employeeId); if (!e || e.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user); if (!user.can('hr.training_session.view') && !(me && me.id === e.id) && !dtLineManagers_(e).some(function (m) { return me && m.id === me.id; })) return { rows: null };
  var rows = Store.find('hr.training_attendee', function (a) { return a.employee_id === e.id && (a.status === 'attended' || a.status === 'absent'); }).map(function (a) { var s = Store.get('hr.training_session', a.training_session_id) || {}; return { sessionId: s.id, title: s.title, start: dtYmd_(s.start_on), status: a.status, score: a.score === '' ? null : dtNum_(a.score), passed: a.passed === '' || a.passed == null ? null : dtBool_(a.passed) }; }).sort(function (a, b) { return b.start.localeCompare(a.start); });
  return { rows: rows, due: dtTrDue_(user, e, dtTrPrograms_(user), dtTrAttended_(user)) };
}

/* ---------------------------------------------------------------- 20.5 workforce planning (WFP) */
var WORKFORCE_ACTIONS = {
  'wf.home': { fn: function (p, u) { return apiWfHome_(p, u); } },
  'wf.save': { fn: function (p, u) { return apiWfSave_(p, u); } },
  'wf.decide': { p: 'hr.workforce_plan.approve', fn: function (p, u) { return apiWfDecide_(p, u); } }
};
Object.keys(WORKFORCE_ACTIONS).forEach(function (k) { PEOPLE_ACTIONS[k] = WORKFORCE_ACTIONS[k]; });
function dtWfOn_(user) { if (user.modules.WFP === false || !Config.has('hr.workforce_plan')) throw new DtError('module_off', 'msg.module_off'); }
/** Departments I head (a department-head designation, or a department's head position). */
function dtMyDepts_(user) {
  var me = dtEmpOf_(user); if (!me || !me.position_id) return [];
  var pos = Store.get('mdm.position', me.position_id), des = pos && Store.get('mdm.designation', pos.designation_id), out = {};
  if (des && dtBool_(des.is_department_head)) out[des.department_code] = true;
  Store.all('mdm.department').forEach(function (d) { if (d.head_position_id && d.head_position_id === me.position_id) out[d.code] = true; });
  return Object.keys(out);
}
function dtWfTile_(user) { return Config.has('hr.workforce_plan') && (user.can('hr.workforce_plan.view') || user.can('hr.workforce_plan.approve') || dtMyDepts_(user).length > 0); }
function dtWfDepts_(user) { var all = Store.all('mdm.department'); return user.can('hr.workforce_plan.view') || user.can('hr.workforce_plan.approve') ? all : all.filter(function (d) { return dtMyDepts_(user).indexOf(d.code) >= 0; }); }
function dtFyOf_(d) { var y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return y + '-' + String(y + 1).slice(2); }
function dtFyStart_(fy) { return new Date(Number(String(fy).slice(0, 4)), 3, 1); }
/** People of a department now and over the last 12 months, by designation; vacancies, people leaving within the year, attrition. */
function dtWfFacts_(user, dept, fy) {
  var today = dtDay_(), from = dtFyStart_(fy), to = new Date(from.getFullYear() + 1, 2, 31), yearAgo = dtAddDays_(today, -365), by = {};
  var des = Store.find('mdm.designation', function (d) { return d.company_id === user.companyId && d.department_code === dept && d.status === 'active'; });
  des.forEach(function (d) { by[d.id] = { designationId: d.id, title: d.title, now: 0, vacant: 0, leaving: 0, band: user.can('mdm.designation.view_sensitive') && d.salary_band_min && d.salary_band_max ? Math.round((Number(dtUnseal_(d.salary_band_min)) + Number(dtUnseal_(d.salary_band_max))) / 2 / 12) : null }; });
  Store.find('mdm.position', function (x) { return by[x.designation_id] && x.status !== 'abolished'; }).forEach(function (x) { var h = dtPosHolders_(x.id).length; by[x.designation_id].now += h; if (x.status === 'open') by[x.designation_id].vacant += Math.max(0, dtNum_(x.headcount) - h); });
  var left = 0;
  Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.position_id; }).forEach(function (e) {
    var pos = Store.get('mdm.position', e.position_id), d = pos && by[pos.designation_id]; if (!d) return;
    var ex = e.exit_date ? dtDay_(e.exit_date) : null, ft = e.fixed_term_end_date ? dtDay_(e.fixed_term_end_date) : null;
    if (e.status === 'exited') { if (ex && ex >= yearAgo) left++; return; }
    if ((ex && ex >= today && ex <= to) || (ft && ft >= today && ft <= to)) d.leaving++;
  });
  var rows = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return a.title.localeCompare(b.title); });
  var now = rows.reduce(function (s, r) { return s + r.now; }, 0), avg = (now + now + left) / 2;
  return { rows: rows, now: now, leftYear: left, attrition: avg > 0 ? Math.round(left / avg * 1000) / 10 : 0 };
}
/** The department head's page: today's people, vacancies, hiring asked, attendance, leave and overtime this month. */
function dtWfPage_(user, dept, facts) {
  var today = dtDay_(), m0 = new Date(today.getFullYear(), today.getMonth(), 1), ym = dtYmd_(today).slice(0, 7), emps = {};
  Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e) && dtEmpDept_(e).dept === dept; }).forEach(function (e) { emps[e.id] = e; });
  var att = Store.find('hr.attendance', function (a) { return emps[a.employee_id] && String(dtYmd_(a.attendance_date)).slice(0, 7) === ym && !a.voided_at; });
  var work = att.filter(function (a) { return ['present', 'half_day', 'absent', 'on_duty', 'wfh'].indexOf(a.status) >= 0; }), absent = work.filter(function (a) { return a.status === 'absent'; }).length;
  var leave = Store.find('hr.leave_request', function (l) { return emps[l.employee_id] && l.status === 'approved' && dtDay_(l.to_date) >= m0 && dtDay_(l.from_date) <= today; }).reduce(function (s, l) { return s + dtNum_(l.days_charged || l.days_asked); }, 0);
  var ot = Store.find('hr.overtime_record', function (o) { return emps[o.employee_id] && o.status === 'approved' && String(dtYmd_(o.ot_date)).slice(0, 7) === ym; }).reduce(function (s, o) { return s + dtNum_(o.hours); }, 0);
  var reqs = Store.find('hr.requisition', function (r) { var pos = Store.get('mdm.position', r.position_id), d = pos && Store.get('mdm.designation', pos.designation_id); return d && d.department_code === dept && (r.status === 'pending' || r.status === 'approved'); });
  return { people: Object.keys(emps).length, vacant: facts.rows.reduce(function (s, r) { return s + r.vacant; }, 0), leaving: facts.rows.reduce(function (s, r) { return s + r.leaving; }, 0), attrition: facts.attrition, leftYear: facts.leftYear,
    present: work.length ? Math.round((work.length - absent) / work.length * 1000) / 10 : null, absentDays: absent, leaveDays: Ledger.r2(leave), otHours: Ledger.r2(ot), hiring: reqs.map(function (r) { return { no: r.requisition_no, position: dtPosTitle_(Store.get('mdm.position', r.position_id)), headcount: dtNum_(r.headcount), status: r.status, stage: r.stage || '' }; }) };
}
function dtWfPlan_(user, dept, fy) { return Store.find('hr.workforce_plan', function (x) { return x.company_id === user.companyId && x.department_code === dept && x.fiscal_year === fy; })[0] || null; }
/** wf.home {dept, fy}: the department page, the plan for the year with the forecast beside each designation. */
function apiWfHome_(p, user) {
  dtWfOn_(user); var depts = dtWfDepts_(user); if (!depts.length) throw new DtError('no_access', 'msg.no_access');
  var dept = depts.some(function (d) { return d.code === p.dept; }) ? p.dept : depts[0].code, nowFy = dtFyOf_(dtDay_()), nextFy = dtFyOf_(new Date(dtDay_().getFullYear() + 1, dtDay_().getMonth(), 1));
  var fy = [nowFy, nextFy].indexOf(p.fy) >= 0 ? p.fy : nextFy, facts = dtWfFacts_(user, dept, fy), plan = dtWfPlan_(user, dept, fy), names = dtNames_();
  var lines = plan ? Store.find('hr.workforce_plan_line', function (l) { return l.workforce_plan_id === plan.id && !l.deleted_at; }) : [];
  var rows = facts.rows.map(function (r) {
    var l = lines.filter(function (x) { return x.designation_id === r.designationId; })[0], planned = l ? dtNum_(l.planned) : r.now + r.vacant, fromM = l && l.from_month !== '' ? dtNum_(l.from_month) : 1, cost = l && l.monthly_cost !== '' ? dtNum_(l.monthly_cost) : r.band;
    var expected = Math.round(facts.attrition / 100 * Math.max(0, r.now - r.leaving)), hires = Math.max(0, planned - r.now + r.leaving + expected);
    return Object.assign({}, r, { planned: planned, fromMonth: fromM, monthlyCost: cost == null ? '' : cost, reason: l ? l.reason || '' : '', expected: expected, hires: hires, yearCost: cost == null ? null : Math.round(planned * cost * (13 - fromM)) });
  });
  var mayEdit = (user.can('hr.workforce_plan.edit') || dtMyDepts_(user).indexOf(dept) >= 0) && (!plan || plan.status === 'draft' || plan.status === 'returned');
  return { depts: depts.map(function (d) { return { id: d.code, name: d.name }; }), dept: dept, fy: fy, years: [nowFy, nextFy], page: dtWfPage_(user, dept, facts), rows: rows,
    total: { now: facts.now, planned: rows.reduce(function (s, r) { return s + r.planned; }, 0), hires: rows.reduce(function (s, r) { return s + r.hires; }, 0), cost: rows.some(function (r) { return r.yearCost == null; }) ? null : rows.reduce(function (s, r) { return s + r.yearCost; }, 0) },
    plan: plan ? { id: plan.id, version: plan.version, status: plan.status, note: plan.note || '', by: names[plan.prepared_by] || '', decidedBy: names[plan.decided_by] || '', decisionNote: plan.decision_note || '', mine: plan.prepared_by === user.id } : null,
    can: { edit: mayEdit, decide: !!plan && plan.status === 'submitted' && user.can('hr.workforce_plan.approve') && plan.prepared_by !== user.id } };
}
/** wf.save {dept, fy, version, lines: [{designationId, planned, fromMonth, monthlyCost, reason}], note, submit}. */
function apiWfSave_(p, user) {
  dtWfOn_(user); var h = apiWfHome_({ dept: p.dept, fy: p.fy }, user); if (h.dept !== p.dept || h.fy !== p.fy || !h.can.edit) throw new DtError('no_access', 'msg.no_access');
  var plan = dtWfPlan_(user, p.dept, p.fy), errs = [], ok = {}; h.rows.forEach(function (r) { ok[r.designationId] = r; });
  var lines = (p.lines || []).filter(function (l) { return ok[l.designationId]; }).map(function (l, i) {
    var n = Math.round(dtPrNo_(l.planned)), m = l.fromMonth === '' || l.fromMonth == null ? 1 : Math.round(dtPrNo_(l.fromMonth)), c = l.monthlyCost === '' || l.monthlyCost == null ? '' : Ledger.r2(dtPrNo_(l.monthlyCost));
    if (n < 0 || n > 9999) errs.push({ field: 'pl_' + l.designationId, message: '0 to 9999' }); if (m < 1 || m > 12) errs.push({ field: 'fm_' + l.designationId, message: '1 (April) to 12 (March)' }); if (c !== '' && c < 0) errs.push({ field: 'mc_' + l.designationId, message: 'Not below 0' });
    if (n !== ok[l.designationId].now && !String(l.reason || '').trim()) errs.push({ field: 'rs_' + l.designationId, message: 'Say why the number changes' });
    return { designation_id: l.designationId, now_count: ok[l.designationId].now, planned: n, from_month: m, monthly_cost: c, reason: String(l.reason || '').trim() };
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run(p.submit ? 'workforce_submit' : 'workforce_save', user, function (tx) {
    var id; if (plan) { tx.update('hr.workforce_plan', plan.id, { status: p.submit ? 'submitted' : 'draft', note: String(p.note || '').trim(), prepared_by: user.id, submitted_at: p.submit ? new Date() : plan.submitted_at || '' }, p.version); id = plan.id; Store.find('hr.workforce_plan_line', function (l) { return l.workforce_plan_id === id && !l.deleted_at; }).forEach(function (l) { tx.update('hr.workforce_plan_line', l.id, { deleted_at: new Date() }); }); }
    else id = tx.insert('hr.workforce_plan', { fiscal_year: p.fy, department_code: p.dept, status: p.submit ? 'submitted' : 'draft', prepared_by: user.id, submitted_at: p.submit ? new Date() : '', note: String(p.note || '').trim() }).id;
    lines.forEach(function (l) { tx.insert('hr.workforce_plan_line', Object.assign({ workforce_plan_id: id }, l)); });
    if (p.submit) dtUsersWith_(user, 'hr.workforce_plan.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Workforce plan ' + p.fy + ' for ' + ((Store.find('mdm.department', function (d) { return d.code === p.dept; })[0] || {}).name || p.dept) + ' waits for you.', 'workforce'); });
  });
  return apiWfHome_({ dept: p.dept, fy: p.fy }, user);
}
/** wf.decide {id, version, decision: approve | return, note}: management, never the preparer. */
function apiWfDecide_(p, user) {
  dtWfOn_(user); var x = Store.get('hr.workforce_plan', p.id), note = String(p.note || '').trim(); if (!x || x.company_id !== user.companyId || x.status !== 'submitted') throw new DtError('not_found', 'Nothing waiting');
  if (x.prepared_by === user.id) throw new DtError('no_access', 'Someone other than the person who prepared it must decide');
  if (['approve', 'return'].indexOf(p.decision) < 0) throw new DtError('invalid', 'Approve or send back'); if (p.decision === 'return' && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  Tx.run('workforce_decide', user, function (tx) { tx.update('hr.workforce_plan', x.id, { status: p.decision === 'approve' ? 'approved' : 'returned', decided_by: user.id, decided_at: new Date(), decision_note: note }, p.version); dtNotify_(tx, x.prepared_by, 'Workforce plan ' + x.fiscal_year + (p.decision === 'approve' ? ' approved.' : ' sent back: ' + note), 'workforce'); });
  return apiWfHome_({ dept: x.department_code, fy: x.fiscal_year }, user);
}

/* ---------------------------------------------------------------- 20.6 staff feedback and surveys (FBK) */
var FEEDBACK_ACTIONS = {
  'fb.home': { fn: function (p, u) { return apiFbHome_(p, u); } },
  'fb.send': { fn: function (p, u) { return apiFbSend_(p, u); } },
  'fb.reply': { fn: function (p, u) { return apiFbReply_(p, u); } },
  'sv.save': { any: ['hr.survey.create', 'hr.survey.edit'], fn: function (p, u) { return apiSvSave_(p, u); } },
  'sv.status': { any: ['hr.survey.create', 'hr.survey.edit'], fn: function (p, u) { return apiSvStatus_(p, u); } },
  'sv.get': { fn: function (p, u) { return apiSvGet_(p, u); } },
  'sv.answer': { fn: function (p, u) { return apiSvAnswer_(p, u); } },
  'sv.results': { fn: function (p, u) { return apiSvResults_(p, u); } }
};
Object.keys(FEEDBACK_ACTIONS).forEach(function (k) { PEOPLE_ACTIONS[k] = FEEDBACK_ACTIONS[k]; });
var FB_KINDS_ = ['suggestion', 'concern', 'praise', 'idea'], SV_KINDS_ = ['rating', 'yes_no', 'text'];
function dtFbOn_(user) { if (user.modules.FBK === false || !Config.has('hr.feedback')) throw new DtError('module_off', 'msg.module_off'); }
function dtFbTile_(user) { return Config.has('hr.feedback') && (!!dtEmpOf_(user) || user.can('hr.feedback.view') || user.can('hr.feedback.management') || user.can('hr.survey.view')); }
/** A keyed hash of a person for one purpose: it lets a person find their own anonymous rows; the rows hold no user. */
function dtFbKey_(userId, scope) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'dtfb|' + (Crypto._key() || '') + '|' + userId + '|' + scope, Utilities.Charset.UTF_8)); }
/** Who reads feedback sent to a place: the department head(s) of the giver's department, HR, or management. */
function dtFbReads_(f, user) {
  if (f.company_id !== user.companyId) return false;
  if (f.to_whom === 'hr') return user.can('hr.feedback.view');
  if (f.to_whom === 'management') return user.can('hr.feedback.management');
  return dtMyDepts_(user).indexOf(f.department_code) >= 0;
}
function dtFbRow_(f, names, mine) {
  return { id: f.id, version: f.version, to: f.to_whom, kind: f.kind, text: f.text, anonymous: dtBool_(f.anonymous), from: dtBool_(f.anonymous) ? '' : names[f.giver_user_id] || '', dept: f.department_code || '', status: f.status, reply: f.reply || '', repliedBy: f.reply ? (mine && dtBool_(f.anonymous) ? '' : names[f.replied_by] || '') : '', at: new Date(f.created_at).toISOString() };
}
function dtSvFor_(s, emp) { if (s.audience !== 'departments') return true; var d = dtEmpDept_(emp).dept; return (dtPdJson_(s.departments) || []).indexOf(d) >= 0; }
function apiFbHome_(p, user) {
  dtFbOn_(user); var me = dtEmpOf_(user), names = dtNames_(), key = dtFbKey_(user.id, 'feedback');
  var all = Store.find('hr.feedback', function (f) { return f.company_id === user.companyId; });
  var mine = all.filter(function (f) { return f.giver_user_id === user.id || f.giver_key === key; }).map(function (f) { return dtFbRow_(f, names, true); });
  var inbox = all.filter(function (f) { return dtFbReads_(f, user); }).map(function (f) { return dtFbRow_(f, names, false); });
  var sort = function (a, b) { return b.at.localeCompare(a.at); }; mine.sort(sort); inbox.sort(sort);
  var today = dtYmd_(dtDay_()), surveys = Store.find('hr.survey', function (s) { return s.company_id === user.companyId; });
  var answered = {}; Store.find('hr.survey_answer', function (a) { return a.company_id === user.companyId; }).forEach(function (a) { answered[a.survey_id + '|' + a.respondent_key] = true; });
  var open = me ? surveys.filter(function (s) { return s.status === 'open' && dtYmd_(s.opens_on) <= today && dtYmd_(s.closes_on) >= today && dtSvFor_(s, me) && !answered[s.id + '|' + dtFbKey_(user.id, 'survey|' + s.id)]; }).map(function (s) { return { id: s.id, title: s.title, closes: dtYmd_(s.closes_on), anonymous: dtBool_(s.anonymous), questions: (dtPdJson_(s.questions) || []).length }; }) : [];
  var hrs = user.can('hr.survey.view') || dtMyDepts_(user).length ? surveys.filter(function (s) { return user.can('hr.survey.view') || s.audience !== 'departments' || (dtPdJson_(s.departments) || []).some(function (d) { return dtMyDepts_(user).indexOf(d) >= 0; }); }).map(function (s) { return { id: s.id, version: s.version, title: s.title, status: s.status, opens: dtYmd_(s.opens_on), closes: dtYmd_(s.closes_on), anonymous: dtBool_(s.anonymous), answers: Store.find('hr.survey_answer', function (a) { return a.survey_id === s.id; }).length, minAnswers: dtNum_(s.min_answers) }; }).sort(function (a, b) { return b.opens.localeCompare(a.opens); }) : [];
  var heads = me ? dtDeptHeads_(me) : [];
  return { mine: mine, inbox: inbox, open: open, surveys: hrs, departments: Store.all('mdm.department').map(function (d) { return { id: d.code, name: d.name }; }),
    can: { give: !!me, head: heads.length > 0, survey: user.can('hr.survey.create'), inbox: inbox.length > 0 || user.can('hr.feedback.view') || user.can('hr.feedback.management') || dtMyDepts_(user).length > 0 } };
}
/** fb.send {to: head | hr | management, kind, text, anonymous}: from a person with an employee record; anonymous is written as the system user. */
function apiFbSend_(p, user) {
  dtFbOn_(user); var me = dtEmpOf_(user), errs = []; if (!me) throw new DtError('no_access', 'Only staff with an employee record can send feedback');
  if (['head', 'hr', 'management'].indexOf(p.to) < 0) errs.push({ field: 'to', message: 'Pick who it is for' }); if (FB_KINDS_.indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
  var text = String(p.text || '').trim(); if (text.length < 5) errs.push({ field: 'text', message: 'Write what you want to say' });
  var heads = dtDeptHeads_(me); if (p.to === 'head' && !heads.length) errs.push({ field: 'to', message: 'Your department has no head on the chart: send it to HR or management' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var anon = dtBool_(p.anonymous), dept = dtEmpDept_(me).dept, as = anon ? Jobs.sysUser(user.companyId) : user; if (!as) throw new DtError('invalid', 'Anonymous feedback cannot be saved now');
  var to = p.to === 'head' ? heads.map(function (e) { return dtUserOfEmp_(e); }).filter(Boolean) : dtUsersWith_(user, p.to === 'hr' ? 'hr.feedback.view' : 'hr.feedback.management');
  Tx.run('feedback_send', as, function (tx) {
    var f = tx.insert('hr.feedback', { to_whom: p.to, kind: p.kind, text: text.slice(0, 2000), anonymous: anon, giver_user_id: anon ? '' : user.id, giver_key: anon ? dtFbKey_(user.id, 'feedback') : '', department_code: dept, status: 'new' });
    to.forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, (anon ? 'Feedback (anonymous): ' : 'Feedback from ' + (user.name || '') + ': ') + text.slice(0, 80), 'feedback|hr.feedback|' + f.id); });
  });
  return apiFbHome_({}, user);
}
/** fb.reply {id, version, reply, close}: the people it was sent to answer it; the giver sees the answer under Mine. */
function apiFbReply_(p, user) {
  dtFbOn_(user); var f = Store.get('hr.feedback', p.id); if (!f || !dtFbReads_(f, user)) throw new DtError('not_found', 'Not found');
  var reply = String(p.reply || '').trim(); if (!reply && !p.close) throw new DtError('invalid', 'invalid', [{ field: 'reply', message: 'Write the answer' }]);
  Tx.run('feedback_reply', user, function (tx) {
    var ch = { status: p.close ? 'closed' : 'answered' }; if (reply) { ch.reply = reply; ch.replied_by = user.id; ch.replied_at = new Date(); }
    tx.update('hr.feedback', f.id, ch, p.version);
    if (reply && f.giver_user_id) dtNotify_(tx, f.giver_user_id, 'Answer to your feedback: ' + reply.slice(0, 80), 'feedback|hr.feedback|' + f.id);
  });
  return apiFbHome_({}, user);
}
function dtSvOf_(id, user) { var s = Store.get('hr.survey', id); if (!s || s.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return s; }
/** sv.save {id, version, title, questions: [{q, kind}], audience, departments, anonymous, opens, closes, minAnswers}: a draft. */
function apiSvSave_(p, user) {
  dtFbOn_(user); var s = p.id ? dtSvOf_(p.id, user) : null, errs = []; if (s && s.status !== 'draft') throw new DtError('invalid', 'Only a draft survey can be changed');
  if (!String(p.title || '').trim()) errs.push({ field: 'title', message: 'msg.required' });
  var qs = (p.questions || []).filter(function (q) { return String(q.q || '').trim(); }).map(function (q) { return { q: String(q.q).trim().slice(0, 300), kind: SV_KINDS_.indexOf(q.kind) >= 0 ? q.kind : 'rating' }; });
  if (!qs.length) errs.push({ field: 'questions', message: 'Add at least one question' }); if (qs.length > 30) errs.push({ field: 'questions', message: 'At most 30 questions' });
  var a = dtDateIn_(p.opens), b = dtDateIn_(p.closes); if (!a || a === 'bad') errs.push({ field: 'opens', message: 'Pick a date' }); if (!b || b === 'bad' || (a && a !== 'bad' && b < a)) errs.push({ field: 'closes', message: 'On or after the first day' });
  var depts = p.audience === 'departments' ? (p.departments || []).filter(function (x) { return Store.find('mdm.department', function (d) { return d.code === x; }).length; }) : [];
  if (p.audience === 'departments' && !depts.length) errs.push({ field: 'departments', message: 'Pick the departments' });
  var min = p.minAnswers === '' || p.minAnswers == null ? 5 : Math.round(dtPrNo_(p.minAnswers)); if (min < 1 || min > 500) errs.push({ field: 'minAnswers', message: '1 to 500' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { title: String(p.title).trim().slice(0, 150), questions: qs, audience: p.audience === 'departments' ? 'departments' : 'everyone', departments: depts, anonymous: dtBool_(p.anonymous), opens_on: a, closes_on: b, min_answers: min }, id;
  Tx.run(s ? 'survey_edit' : 'survey_create', user, function (tx) { if (s) { tx.update('hr.survey', s.id, row, p.version); id = s.id; } else id = tx.insert('hr.survey', Object.assign(row, { status: 'draft' })).id; });
  return apiSvGet_({ id: id }, user);
}
/** sv.status {id, version, to: open | closed}: opening tells everyone in the audience. */
function apiSvStatus_(p, user) {
  dtFbOn_(user); var s = dtSvOf_(p.id, user); if (!((p.to === 'open' && s.status === 'draft') || (p.to === 'closed' && s.status === 'open'))) throw new DtError('invalid', 'Not now');
  Tx.run('survey_' + p.to, user, function (tx) {
    tx.update('hr.survey', s.id, { status: p.to }, p.version);
    if (p.to === 'open') Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e) && dtSvFor_(s, e); }).forEach(function (e) { var u = dtUserOfEmp_(e); if (u && u.id !== user.id) dtNotify_(tx, u.id, 'Survey: ' + s.title + ' (until ' + dtYmd_(s.closes_on) + ')' + (dtBool_(s.anonymous) ? ', anonymous' : ''), 'feedback|hr.survey|' + s.id); });
  });
  return apiSvGet_({ id: s.id }, user);
}
function apiSvGet_(p, user) {
  dtFbOn_(user); var s = dtSvOf_(p.id, user), me = dtEmpOf_(user), today = dtYmd_(dtDay_());
  var mayEdit = user.can('hr.survey.create') || user.can('hr.survey.edit'), done = Store.find('hr.survey_answer', function (a) { return a.survey_id === s.id && a.respondent_key === dtFbKey_(user.id, 'survey|' + s.id); }).length > 0;
  if (!mayEdit && !(me && dtSvFor_(s, me) && s.status !== 'draft')) throw new DtError('not_found', 'Not found');
  return { id: s.id, version: s.version, title: s.title, questions: dtPdJson_(s.questions) || [], audience: s.audience, departments: dtPdJson_(s.departments) || [], anonymous: dtBool_(s.anonymous), opens: dtYmd_(s.opens_on), closes: dtYmd_(s.closes_on), minAnswers: dtNum_(s.min_answers), status: s.status,
    answered: done, canAnswer: !!me && !done && s.status === 'open' && dtYmd_(s.opens_on) <= today && dtYmd_(s.closes_on) >= today && dtSvFor_(s, me), canEdit: mayEdit && s.status === 'draft', canOpen: mayEdit && s.status === 'draft', canClose: mayEdit && s.status === 'open',
    departmentsAll: Store.all('mdm.department').map(function (d) { return { id: d.code, name: d.name }; }) };
}
/** sv.answer {id, answers: [..]}: once a person; anonymous is written as the system user. */
function apiSvAnswer_(p, user) {
  dtFbOn_(user); var g = apiSvGet_({ id: p.id }, user); if (!g.canAnswer) throw new DtError('invalid', g.answered ? 'You have answered this survey' : 'This survey is not open for you');
  var me = dtEmpOf_(user), errs = [], ans = g.questions.map(function (q, i) { var x = (p.answers || [])[i]; if (q.kind === 'rating') { var n = Math.round(Number(x)); if (!(n >= 1 && n <= 5)) errs.push({ field: 'q' + i, message: '1 to 5' }); return n; } if (q.kind === 'yes_no') { if (x !== 'yes' && x !== 'no') errs.push({ field: 'q' + i, message: 'Yes or no' }); return x; } return String(x || '').trim().slice(0, 1000); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var as = g.anonymous ? Jobs.sysUser(user.companyId) : user; if (!as) throw new DtError('invalid', 'Cannot be saved now');
  Tx.run('survey_answer', as, function (tx) { tx.insert('hr.survey_answer', { survey_id: g.id, respondent_key: dtFbKey_(user.id, 'survey|' + g.id), department_code: dtEmpDept_(me).dept, answers: ans }); });
  return apiSvGet_({ id: g.id }, user);
}
/**
 * sv.results {id}: HR, and department heads for surveys of their department: averages of ratings, yes %, the written answers;
 * nothing until the least number of answers is in; a department shown apart only when it has that many.
 */
function apiSvResults_(p, user) {
  dtFbOn_(user); var s = dtSvOf_(p.id, user), mine = dtMyDepts_(user);
  var aud = s.audience === 'departments' ? dtPdJson_(s.departments) || [] : null;
  if (!user.can('hr.survey.view') && !(mine.length && (!aud || aud.some(function (d) { return mine.indexOf(d) >= 0; })))) throw new DtError('no_access', 'msg.no_access');
  var qs = dtPdJson_(s.questions) || [], min = dtNum_(s.min_answers) || 5, rows = Store.find('hr.survey_answer', function (a) { return a.survey_id === s.id; }).map(function (a) { return { dept: a.department_code || '', ans: dtPdJson_(a.answers) || [] }; });
  if (!user.can('hr.survey.view')) rows = rows.filter(function (r) { return mine.indexOf(r.dept) >= 0; });
  var sum = function (list) { return qs.map(function (q, i) { var v = list.map(function (r) { return r.ans[i]; }).filter(function (x) { return x !== '' && x != null; });
    return q.kind === 'rating' ? { q: q.q, kind: q.kind, avg: v.length ? Math.round(v.reduce(function (t, x) { return t + Number(x); }, 0) / v.length * 10) / 10 : null, n: v.length } : q.kind === 'yes_no' ? { q: q.q, kind: q.kind, yes: v.length ? Math.round(v.filter(function (x) { return x === 'yes'; }).length / v.length * 100) : null, n: v.length } : { q: q.q, kind: q.kind, texts: v.filter(String).slice(0, 200), n: v.length }; }); };
  if (rows.length < min) return { id: s.id, title: s.title, answers: rows.length, minAnswers: min, hidden: true };
  var by = {}; rows.forEach(function (r) { (by[r.dept] = by[r.dept] || []).push(r); });
  var depts = Object.keys(by).filter(function (d) { return d && by[d].length >= min; }).map(function (d) { return { dept: d, name: ((Store.find('mdm.department', function (x) { return x.code === d; })[0]) || {}).name || d, answers: by[d].length, questions: sum(by[d]).map(function (x) { return x.kind === 'text' ? { q: x.q, kind: x.kind, n: x.n } : x; }) }; });
  return { id: s.id, title: s.title, answers: rows.length, minAnswers: min, hidden: false, questions: sum(rows), departments: depts };
}

/* ---------------------------------------------------------------- 20.7 awards, campaigns and spot bonuses (PRF) */
var AWARD_ACTIONS = {
  'aw.home': { fn: function (p, u) { return apiAwHome_(p, u); } },
  'aw.campaignSave': { any: ['hr.award_campaign.create', 'hr.award_campaign.edit'], fn: function (p, u) { return apiAwCampaignSave_(p, u); } },
  'aw.campaignStatus': { any: ['hr.award_campaign.create', 'hr.award_campaign.edit'], fn: function (p, u) { return apiAwCampaignStatus_(p, u); } },
  'aw.nominate': { fn: function (p, u) { return apiAwNominate_(p, u); } },
  'aw.decide': { p: 'hr.award.approve', fn: function (p, u) { return apiAwDecide_(p, u); } },
  'aw.pick': { p: 'hr.award.approve', fn: function (p, u) { return apiAwPick_(p, u); } },
  'aw.letter': { p: 'hr.award.edit', fn: function (p, u) { return apiAwLetter_(p, u); } },
  'aw.history': { fn: function (p, u) { return apiAwHistory_(p, u); } }
};
Object.keys(AWARD_ACTIONS).forEach(function (k) { PEOPLE_ACTIONS[k] = AWARD_ACTIONS[k]; });
var AW_KINDS_ = ['employee_of_month', 'employee_of_quarter', 'employee_of_year', 'performance_award', 'special', 'other'], AW_PRIZES_ = ['cash', 'gift', 'certificate', 'recognition'];
function dtAwOn_(user) { if (user.modules.PRF === false || !Config.has('hr.award')) throw new DtError('module_off', 'msg.module_off'); }
function dtAwRow_(a, names, mayMoney) {
  var e = Store.get('mdm.employee', a.employee_id) || {}, c = a.award_campaign_id ? Store.get('hr.award_campaign', a.award_campaign_id) : null;
  return { id: a.id, version: a.version, employeeId: e.id, employee: dtEmpName_(e), campaignId: c ? c.id : '', campaign: c ? c.name : '', title: a.title, citation: a.citation, prize: a.prize_kind, amount: mayMoney && a.amount !== '' ? dtNum_(a.amount) : null, payHow: a.pay_how,
    date: dtYmd_(a.award_date), status: a.status, by: names[a.nominated_by] || '', decidedBy: names[a.decided_by] || '', note: a.decision_note || '', onLetter: dtBool_(a.on_letter), paid: a.status === 'paid' };
}
/** Who may nominate this person: HR anyone; a manager the people under them on the chart. */
function dtAwMayNominate_(user, emp) { return user.can('hr.award.create') || dtMyTeam_(user).some(function (e) { return e.id === emp.id; }); }
function apiAwHome_(p, user) {
  dtAwOn_(user); var me = dtEmpOf_(user), hr = user.can('hr.award.view'), names = dtNames_(), money = user.can('hr.award.view') || user.can('hr.award.approve'), team = dtMyTeam_(user), tIds = {}; team.forEach(function (e) { tIds[e.id] = true; });
  var all = Store.find('hr.award', function (a) { return a.company_id === user.companyId && a.status !== 'cancelled'; });
  var camps = Store.find('hr.award_campaign', function (c) { return c.company_id === user.companyId; }).sort(function (a, b) { return dtYmd_(b.period_from).localeCompare(dtYmd_(a.period_from)); });
  var seen = all.filter(function (a) { return hr || user.can('hr.award.approve') || a.nominated_by === user.id || tIds[a.employee_id]; });
  return { campaigns: camps.filter(function (c) { return hr || user.can('hr.award.approve') || c.status === 'open' || c.status === 'decided'; }).map(function (c) {
      var noms = all.filter(function (a) { return a.award_campaign_id === c.id; });
      return { id: c.id, version: c.version, name: c.name, kind: c.kind, from: dtYmd_(c.period_from), to: dtYmd_(c.period_to), departments: dtPdJson_(c.departments) || [], prize: c.prize_kind, amount: money && c.prize_amount !== '' ? dtNum_(c.prize_amount) : null, winners: dtNum_(c.winners), nominateBy: c.nominate_by ? dtYmd_(c.nominate_by) : '', announce: dtBool_(c.announce), note: c.note || '', status: c.status,
        nominations: noms.filter(function (a) { return hr || user.can('hr.award.approve') || a.nominated_by === user.id || a.status === 'approved' || a.status === 'paid'; }).map(function (a) { return dtAwRow_(a, names, money); }) };
    }),
    waiting: user.can('hr.award.approve') ? all.filter(function (a) { return a.status === 'nominated' && !a.award_campaign_id && a.nominated_by !== user.id; }).map(function (a) { return dtAwRow_(a, names, true); }) : [],
    awards: seen.filter(function (a) { return a.status === 'approved' || a.status === 'paid' || a.status === 'nominated'; }).map(function (a) { return dtAwRow_(a, names, money || a.nominated_by === user.id); }).sort(function (a, b) { return b.date.localeCompare(a.date); }),
    mine: me ? all.filter(function (a) { return a.employee_id === me.id && (a.status === 'approved' || a.status === 'paid'); }).map(function (a) { return dtAwRow_(a, names, true); }).sort(function (a, b) { return b.date.localeCompare(a.date); }) : [],
    canPick: (user.can('hr.award.create') ? Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e); }) : team).map(function (e) { return { id: e.id, name: dtEmpName_(e) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    departments: Store.all('mdm.department').map(function (d) { return { id: d.code, name: d.name }; }), kinds: AW_KINDS_, prizes: AW_PRIZES_,
    can: { campaigns: user.can('hr.award_campaign.create'), approve: user.can('hr.award.approve'), nominate: user.can('hr.award.create') || team.length > 0, money: money } };
}
/** aw.campaignSave {id, version, name, kind, from, to, departments, prize, amount, winners, nominateBy, announce, note}: a draft. */
function apiAwCampaignSave_(p, user) {
  dtAwOn_(user); var c = p.id ? Store.get('hr.award_campaign', p.id) : null, errs = []; if (p.id && (!c || c.company_id !== user.companyId)) throw new DtError('not_found', 'Not found'); if (c && c.status !== 'draft') throw new DtError('invalid', 'Only a draft campaign can be changed');
  var a = dtDateIn_(p.from), b = dtDateIn_(p.to), nb = p.nominateBy ? dtDateIn_(p.nominateBy) : '';
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' }); if (AW_KINDS_.indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' }); if (AW_PRIZES_.indexOf(p.prize) < 0) errs.push({ field: 'prize', message: 'Pick one' });
  if (!a || a === 'bad') errs.push({ field: 'from', message: 'Pick a date' }); if (!b || b === 'bad' || (a && a !== 'bad' && b < a)) errs.push({ field: 'to', message: 'On or after the first day' }); if (nb === 'bad') errs.push({ field: 'nominateBy', message: 'Pick a date' });
  var w = Math.round(dtPrNo_(p.winners || 1)); if (w < 1 || w > 50) errs.push({ field: 'winners', message: '1 to 50' });
  var amt = p.amount === '' || p.amount == null ? '' : Ledger.r2(dtPrNo_(p.amount)); if (p.prize === 'cash' && !(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim().slice(0, 120), kind: p.kind, period_from: a, period_to: b, departments: (p.departments || []).filter(function (x) { return Store.find('mdm.department', function (d) { return d.code === x; }).length; }), prize_kind: p.prize, prize_amount: amt, winners: w, nominate_by: nb || '', announce: dtBool_(p.announce), note: String(p.note || '').trim() };
  Tx.run(c ? 'award_campaign_edit' : 'award_campaign_create', user, function (tx) { if (c) tx.update('hr.award_campaign', c.id, row, p.version); else tx.insert('hr.award_campaign', Object.assign(row, { status: 'draft' })); });
  return apiAwHome_({}, user);
}
/** aw.campaignStatus {id, version, to: open | closed}: opening tells the managers who may nominate. */
function apiAwCampaignStatus_(p, user) {
  dtAwOn_(user); var c = Store.get('hr.award_campaign', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (!((p.to === 'open' && c.status === 'draft') || (p.to === 'closed' && (c.status === 'open' || c.status === 'decided')))) throw new DtError('invalid', 'Not now');
  var left = Store.find('hr.award', function (a) { return a.award_campaign_id === c.id && a.status === 'nominated'; });
  Tx.run('award_campaign_' + p.to, user, function (tx) {
    tx.update('hr.award_campaign', c.id, { status: p.to }, p.version);
    if (p.to === 'closed') left.forEach(function (a) { tx.update('hr.award', a.id, { status: 'not_chosen' }); });
    if (p.to === 'open') { var seen = {}; Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e); }).forEach(function (e) { dtLineManagers_(e).forEach(function (m) { var u = dtUserOfEmp_(m); if (u && !seen[u.id] && u.id !== user.id) { seen[u.id] = true; dtNotify_(tx, u.id, 'Nominate for ' + c.name + (c.nominate_by ? ' by ' + dtYmd_(c.nominate_by) : ''), 'reviews|hr.award_campaign|' + c.id); } }); }); }
  });
  return apiAwHome_({}, user);
}
/** aw.nominate {employeeId, campaignId?, title, citation, prize, amount, payHow, date}: for a campaign, or a spot or special award. */
function apiAwNominate_(p, user) {
  dtAwOn_(user); var e = Store.get('mdm.employee', p.employeeId), errs = []; if (!e || e.company_id !== user.companyId || !dtActiveEmp_(e)) throw new DtError('invalid', 'invalid', [{ field: 'employeeId', message: 'Pick a person' }]);
  if (!dtAwMayNominate_(user, e)) throw new DtError('no_access', 'You may put forward only people in your team');
  var me = dtEmpOf_(user); if (me && me.id === e.id) throw new DtError('no_access', 'You cannot put yourself forward');
  var c = p.campaignId ? Store.get('hr.award_campaign', p.campaignId) : null; if (p.campaignId && (!c || c.company_id !== user.companyId || c.status !== 'open')) throw new DtError('invalid', 'This campaign is not taking nominations');
  if (c && c.nominate_by && dtDay_() > dtDay_(c.nominate_by)) throw new DtError('invalid', 'Nominations for this campaign closed on ' + dtYmd_(c.nominate_by));
  if (c && (dtPdJson_(c.departments) || []).length && (dtPdJson_(c.departments) || []).indexOf(dtEmpDept_(e).dept) < 0) errs.push({ field: 'employeeId', message: 'This campaign is for other departments' });
  if (c && Store.find('hr.award', function (a) { return a.award_campaign_id === c.id && a.employee_id === e.id && a.status !== 'cancelled'; }).length) errs.push({ field: 'employeeId', message: dtEmpName_(e) + ' is already put forward' });
  var prize = c ? c.prize_kind : p.prize, cit = String(p.citation || '').trim(), title = c ? c.name : String(p.title || '').trim();
  if (!title) errs.push({ field: 'title', message: 'Name the award' }); if (cit.length < 5) errs.push({ field: 'citation', message: 'Say why' }); if (AW_PRIZES_.indexOf(prize) < 0) errs.push({ field: 'prize', message: 'Pick one' });
  var amt = c ? (c.prize_amount === '' ? '' : dtNum_(c.prize_amount)) : p.amount === '' || p.amount == null ? '' : Ledger.r2(dtPrNo_(p.amount));
  if (prize === 'cash' && !(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
  var how = prize === 'cash' ? (['salary', 'bank'].indexOf(p.payHow) >= 0 ? p.payHow : 'salary') : 'none';
  var dt = p.date ? dtDateIn_(p.date) : dtDay_(); if (dt === 'bad') errs.push({ field: 'date', message: 'Pick a date' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('award_nominate', user, function (tx) {
    var a = tx.insert('hr.award', { employee_id: e.id, award_campaign_id: c ? c.id : '', title: title.slice(0, 120), citation: cit.slice(0, 1000), prize_kind: prize, amount: prize === 'cash' ? amt : '', pay_how: how, award_date: c ? c.period_to : dt, nominated_by: user.id, status: 'nominated', on_letter: true });
    if (!c) dtUsersWith_(user, 'hr.award.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, (user.name || '') + ' puts forward ' + dtEmpName_(e) + ' for ' + title + '. Please decide.', 'reviews|hr.award|' + a.id); });
  });
  return apiAwHome_({}, user);
}
/** Pays or records an award once approved: a draft payment voucher for bank; salary waits for the payroll run. Returns the voucher id. */
function dtAwVoucher_(user, a, emp, bankId) {
  var bank = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash' && b.status !== 'stopped' && (bankId ? b.id === bankId : true); }).sort(function (x, y) { return dtBool_(y.is_default_receipt) - dtBool_(x.is_default_receipt); })[0];
  if (!bank) throw new DtError('invalid', 'Add a bank account first, or pay it with the salary');
  var led = dtPayLedger_(user, 'ledger.staff_awards');
  var v = apiVoucherSave_({ kind: 'payment', voucher_date: dtYmd_(dtDay_()), narration: a.title + ': ' + dtEmpName_(emp) + ' (' + (emp.employee_code || '') + ')', bank_account_id: bank.id, lines: [{ ledger_id: led, amount: dtNum_(a.amount) }] }, user);
  return (v && (v.voucher || v).id) || '';
}
function dtAwAnnounce_(user, list) {
  var tell = list.filter(function (x) { return x.announce; }); if (!tell.length) return;
  var body = tell.map(function (x) { return x.who + ': ' + x.title + (x.citation ? ', ' + x.citation : ''); }).join('\n');
  try { if (user.modules.X8 !== false && typeof apiAnnSave_ === 'function' && user.can('wf.announcement.create')) { apiAnnSave_({ title: tell.length === 1 ? 'Congratulations ' + tell[0].who : 'Congratulations to our winners', body: body, audience: 'everyone', ids: [] }, user); return; } } catch (e) { /* fall back to notices */ }
  Tx.run('award_announce', user, function (tx) { Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e); }).forEach(function (e) { var u = dtUserOfEmp_(e); if (u) dtNotify_(tx, u.id, 'Congratulations! ' + body.slice(0, 200), 'reviews'); }); });
}
function dtAwApprove_(user, a, note, bankId) {
  var emp = Store.get('mdm.employee', a.employee_id) || {}, vid = a.prize_kind === 'cash' && a.pay_how === 'bank' ? dtAwVoucher_(user, a, emp, bankId) : '';
  Tx.run('award_approve', user, function (tx) {
    tx.update('hr.award', a.id, { status: 'approved', decided_by: user.id, decided_at: new Date(), decision_note: note || '', voucher_id: vid || '' });
    var u = dtUserOfEmp_(emp); if (u) dtNotify_(tx, u.id, 'Congratulations! ' + a.title + ': ' + a.citation, 'reviews|hr.award|' + a.id);
    if (a.nominated_by !== user.id) dtNotify_(tx, a.nominated_by, a.title + ' approved for ' + dtEmpName_(emp), 'reviews|hr.award|' + a.id);
    if (vid) dtUsersWith_(user, 'fin.voucher.post').forEach(function (x) { if (x.id !== user.id) dtNotify_(tx, x.id, 'Award to pay by bank: ' + dtEmpName_(emp) + ' ₹' + dtNum_(a.amount) + '. Post the payment voucher.', 'vouchers|fin.voucher|' + vid); });
  });
  return dtEmpName_(emp);
}
/** aw.decide {id, version, decision: approve | reject, note, bankAccountId}: a spot or special award; never the person who put it forward. */
function apiAwDecide_(p, user) {
  dtAwOn_(user); var a = Store.get('hr.award', p.id), note = String(p.note || '').trim(); if (!a || a.company_id !== user.companyId || a.status !== 'nominated' || a.award_campaign_id) throw new DtError('not_found', 'Nothing waiting');
  if (a.nominated_by === user.id) throw new DtError('no_access', 'Someone other than the person who put it forward must decide');
  var me = dtEmpOf_(user); if (me && me.id === a.employee_id) throw new DtError('no_access', 'msg.no_access');
  if (p.decision === 'reject') { if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]); Tx.run('award_reject', user, function (tx) { tx.update('hr.award', a.id, { status: 'rejected', decided_by: user.id, decided_at: new Date(), decision_note: note }, p.version); dtNotify_(tx, a.nominated_by, a.title + ' not approved: ' + note, 'reviews'); }); return apiAwHome_({}, user); }
  if (p.decision !== 'approve') throw new DtError('invalid', 'Approve or turn down');
  var who = dtAwApprove_(user, a, note, p.bankAccountId); if (p.announce) dtAwAnnounce_(user, [{ announce: true, who: who, title: a.title, citation: a.citation }]);
  return apiAwHome_({}, user);
}
/** aw.pick {campaignId, version, winners: [award ids], note}: the winners of a campaign (up to its number); the others are not chosen. */
function apiAwPick_(p, user) {
  dtAwOn_(user); var c = Store.get('hr.award_campaign', p.campaignId); if (!c || c.company_id !== user.companyId || c.status !== 'open') throw new DtError('invalid', 'This campaign is not open');
  var noms = Store.find('hr.award', function (a) { return a.award_campaign_id === c.id && a.status === 'nominated'; }), ids = (p.winners || []).filter(function (id) { return noms.some(function (a) { return a.id === id; }); });
  if (!ids.length) throw new DtError('invalid', 'invalid', [{ field: 'winners', message: 'Pick the winner' }]); if (ids.length > dtNum_(c.winners)) throw new DtError('invalid', 'invalid', [{ field: 'winners', message: 'At most ' + dtNum_(c.winners) + ' winner(s)' }]);
  var me = dtEmpOf_(user); if (noms.some(function (a) { return ids.indexOf(a.id) >= 0 && (a.nominated_by === user.id || (me && me.id === a.employee_id)); })) throw new DtError('no_access', 'You cannot pick someone you put forward yourself');
  var told = [];
  noms.filter(function (a) { return ids.indexOf(a.id) >= 0; }).forEach(function (a) { told.push({ announce: dtBool_(c.announce), who: dtAwApprove_(user, a, String(p.note || '').trim(), p.bankAccountId), title: a.title, citation: a.citation }); });
  Tx.run('award_campaign_decided', user, function (tx) { tx.update('hr.award_campaign', c.id, { status: 'decided' }, p.version); noms.filter(function (a) { return ids.indexOf(a.id) < 0; }).forEach(function (a) { tx.update('hr.award', a.id, { status: 'not_chosen', decided_by: user.id, decided_at: new Date() }); }); });
  dtAwAnnounce_(user, told);
  return apiAwHome_({}, user);
}
/** aw.letter {id, version, on}: HR leaves a win off (or puts it back on) the experience letter. */
function apiAwLetter_(p, user) { dtAwOn_(user); var a = Store.get('hr.award', p.id); if (!a || a.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); Tx.run('award_letter', user, function (tx) { tx.update('hr.award', a.id, { on_letter: !!p.on }, p.version); }); return apiAwHistory_({ employeeId: a.employee_id }, user); }
/** aw.history {employeeId}: a person's wins, for HR, the people above them and themselves. */
function apiAwHistory_(p, user) {
  if (user.modules.PRF === false || !Config.has('hr.award')) return { rows: null };
  var e = Store.get('mdm.employee', p.employeeId); if (!e || e.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user), hr = user.can('hr.award.view'); if (!hr && !(me && me.id === e.id) && !dtLineManagers_(e).some(function (m) { return me && m.id === me.id; })) return { rows: null };
  var names = dtNames_(); return { rows: Store.find('hr.award', function (a) { return a.employee_id === e.id && (a.status === 'approved' || a.status === 'paid'); }).map(function (a) { return dtAwRow_(a, names, hr || (me && me.id === e.id)); }).sort(function (a, b) { return b.date.localeCompare(a.date); }), canLetter: user.can('hr.award.edit') };
}
/** Payroll (Payroll.gs): awards approved to be paid with the salary, dated on or before the period's end, not yet paid. */
function dtAwForPay_(emp, periodTo, ownSlips) {
  if (!Config.has('hr.award')) return { amount: 0, ids: [] };
  var list = Store.find('hr.award', function (a) { return a.employee_id === emp.id && a.prize_kind === 'cash' && a.pay_how === 'salary' && a.status === 'approved' && dtYmd_(a.award_date) <= periodTo && (!a.payslip_id || ownSlips[a.payslip_id]); });
  return { amount: Ledger.r2(list.reduce(function (s, a) { return s + dtNum_(a.amount); }, 0)), ids: list.map(function (a) { return a.id; }), titles: list.map(function (a) { return a.title; }) };
}
/** Awards paid by bank in the tax year: part of the year's taxable salary for TDS. */
function dtAwBankInYear_(emp, from, to) {
  if (!Config.has('hr.award')) return 0;
  return Store.find('hr.award', function (a) { var d = dtYmd_(a.award_date).slice(0, 7); return a.employee_id === emp.id && a.prize_kind === 'cash' && a.pay_how === 'bank' && (a.status === 'approved' || a.status === 'paid') && d >= from && d <= to; }).reduce(function (s, a) { return s + dtNum_(a.amount); }, 0);
}
function dtAwPaid_(tx, d, slipId) { ((d.awards || {}).ids || []).forEach(function (id) { tx.update('hr.award', id, { status: 'paid', payslip_id: slipId }); }); }
/** The experience letter's recognition line: wins marked on letter. */
function dtAwRecognition_(emp) {
  if (!Config.has('hr.award')) return '';
  var list = Store.find('hr.award', function (a) { return a.employee_id === emp.id && (a.status === 'approved' || a.status === 'paid') && dtBool_(a.on_letter); }).sort(function (a, b) { return dtYmd_(a.award_date).localeCompare(dtYmd_(b.award_date)); });
  if (!list.length) return '';
  return 'During their service they received: ' + list.map(function (a) { var d = dtDay_(a.award_date); return a.title + ' (' + d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) + ')'; }).join('; ') + '.';
}
