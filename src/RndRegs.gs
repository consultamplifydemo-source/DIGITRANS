/**
 * Drop 26 (task 7): the R&D registers 14.01 trials, 14.02 test results, 14.03 shelf-life checks (Registers.gs lists them and runs them
 * through RND_REG_FN_; the page, Excel and PDF take the same answer). Cost and target cost are columns only for someone who sees
 * the formulation (rnd.trial_line.view); a register never holds an ingredient, a quantity or a rate.
 * Statuses and grades are columns of kind rnd and every answer carries words: 'rnd', so the page (rndWord), Excel and the PDF
 * (dtRegPdfRndWord_) show the lab's own words (rnd.s_*), never the shared opt. ones (final review I2: opt.due is "payable" in Hindi
 * and Malayalam, opt.rejected "Turned down").
 */
function dtRndRegProjects_() { var o = {}; Config.has('rnd.project') && Store.all('rnd.project').forEach(function (p) { o[p.id] = p; }); return o; }
var RND_REG_FN_ = {
  rnd_trials: function (f, user) {
    var projects = dtRndRegProjects_(), names = dtNames_(), cost = dtRndSeesCost_(user);
    var rows = Store.find('rnd.trial', function (t) {
      return t.company_id === user.companyId && f.inP(t.made_on || t.created_at) && (!f.project || t.project_id === f.project) && (!f.status || t.status === f.status);
    }).sort(function (a, b) { return String(projects[a.project_id] ? projects[a.project_id].name : '').localeCompare(String(projects[b.project_id] ? projects[b.project_id].name : '')) || Number(a.version_no) - Number(b.version_no); }).map(function (t) {
      var pr = projects[t.project_id] || {}, o = { project: pr.name || '', trial: t.trial_no, version: Number(t.version_no), made_on: t.made_on || '', status: t.status };
      if (cost) { o.cost = dtRndNumOut_(t.cost_per_unit); o.target = dtRndNumOut_(pr.target_cost); }
      o.approved_by = t.status === 'approved' ? (names[t.decided_by] || '') : '';
      return o;
    });
    var cols = [C_('project', 'Project'), C_('trial', 'Trial'), C_('version', 'Version', 'num'), C_('made_on', 'Made on', 'date'), C_('status', 'Status', 'rnd')];
    if (cost) cols.push(C_('cost', 'Cost per unit', 'money'), C_('target', 'Target', 'money'));
    cols.push(C_('approved_by', 'Approved by'));
    return { columns: cols, rows: rows, words: 'rnd' };
  },
  rnd_results: function (f, user) {
    var projects = dtRndRegProjects_(), names = dtNames_(), trials = {}, specs = {}, points = {};
    Store.find('rnd.trial', function (t) { return t.company_id === user.companyId; }).forEach(function (t) { trials[t.id] = t; });
    Store.find('rnd.spec_line', function (l) { return l.company_id === user.companyId; }).forEach(function (l) { specs[l.id] = l; });
    if (Config.has('rnd.stability_point')) Store.find('rnd.stability_point', function (x) { return x.company_id === user.companyId; }).forEach(function (x) { points[x.id] = x; });
    var rows = Store.find('rnd.test_result', function (r) {
      var t = trials[r.trial_id], sl = specs[r.spec_line_id];
      return t && sl && f.inP(r.tested_on) && (!f.project || t.project_id === f.project) && (!f.param || sl.parameter_id === f.param) && (!f.grade || r.grade === f.grade);
    }).sort(function (a, b) { return String(dtYmd_(a.tested_on)).localeCompare(String(dtYmd_(b.tested_on))) || new Date(a.created_at) - new Date(b.created_at); }).map(function (r) {
      var t = trials[r.trial_id], sl = specs[r.spec_line_id], pt = r.point_id ? points[r.point_id] : null;
      return { project: (projects[t.project_id] || {}).name || '', trial: t.trial_no, parameter: sl.parameter, day: pt ? Number(pt.day) : null, value: r.value, grade: r.grade, tested_by: names[r.tested_by_user_id] || '', tested_on: r.tested_on };
    });
    return { columns: [C_('project', 'Project'), C_('trial', 'Trial'), C_('parameter', 'Parameter'), C_('day', 'Day (blank: first test)', 'num'), C_('value', 'Value'), C_('grade', 'Grade', 'rnd'), C_('tested_by', 'Tested by'), C_('tested_on', 'Tested on', 'date')], rows: rows, words: 'rnd' };
  },
  rnd_shelf: function (f, user) {
    var projects = dtRndRegProjects_(), trials = {}, studies = {}, today = dtRndToday_();
    if (!Config.has('rnd.stability_point')) return { columns: [], rows: [] };
    Store.find('rnd.trial', function (t) { return t.company_id === user.companyId; }).forEach(function (t) { trials[t.id] = t; });
    Store.find('rnd.stability_study', function (x) { return x.company_id === user.companyId; }).forEach(function (x) { studies[x.id] = x; });
    var rows = Store.find('rnd.stability_point', function (x) {
      var st = studies[x.study_id], t = st && trials[st.trial_id];
      var due = dtYmd_(x.due_on); return t && (f.inP(x.due_on) || (x.status === 'due' && due < today && (!f.status || f.status === 'due'))) &&   // a check still due and past due is always listed, whatever the period
       (!f.project || t.project_id === f.project) && (!f.condition || st.condition === f.condition) && (!f.status || x.status === f.status);
    }).sort(function (a, b) { return String(dtYmd_(a.due_on)).localeCompare(String(dtYmd_(b.due_on))) || Number(a.day) - Number(b.day); }).map(function (x) {
      var st = studies[x.study_id], t = trials[st.trial_id], due = dtYmd_(x.due_on), late = x.status === 'due' && due < today ? dtSrDays_(due, today) : null;
      return { project: (projects[t.project_id] || {}).name || '', trial: t.trial_no, condition: st.condition, day: Number(x.day), due_on: x.due_on, status: x.status, late: late, done_on: x.done_on || '' };
    });
    return { columns: [C_('project', 'Project'), C_('trial', 'Trial'), C_('condition', 'Condition', 'status'), C_('day', 'Day', 'num'), C_('due_on', 'Due on', 'date'), C_('status', 'Status', 'rnd'), C_('late', 'Days late', 'num'), C_('done_on', 'Done on', 'date')], rows: rows, words: 'rnd' };
  }
};
/** The choices the R&D register filters offer, only to someone who may run an R&D register: projects, library parameters, grades, conditions. */
function dtRndRegChoices_(user) {
  if (!Config.has('rnd.project')) return null;
  var byName = function (a, b) { return a.name.localeCompare(b.name); };
  return { projects: Store.find('rnd.project', function (p) { return p.company_id === user.companyId; }).map(function (p) { return { id: p.id, name: p.name }; }).sort(byName),
    params: Store.find('rnd.parameter', function (p) { return p.company_id === user.companyId; }).map(function (p) { return { id: p.id, name: p.name }; }).sort(byName),
    grades: dtRndChoices_('rnd.test_result', 'grade'), conditions: dtRndChoices_('rnd.stability_study', 'condition') };
}
