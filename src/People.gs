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
