/**
 * Drop 5.2 — registers, each a filtered table that can be printed or exported. HR app: the tile is Reports (Task 7), in groups:
 * People (16.01 Employee list, 16.02 Joiners and leavers, 16.03 Headcount), Time (16.04 Attendance summary, the attendance register,
 * 16.05 Leave taken and balances, 16.08 Overtime), Pay (16.06 Payroll register, 16.07 PF, ESI, PT and TDS by month, 16.09 Loans and
 * advances; Task 8), Hiring (16.10 Recruitment funnel) and Checks (10.13 the audit trail). The purchase, stock, sales and accounts
 * registers belong to the other apps.
 * Each report is worked out by the screens' own code (apiAttRegister_, dtLeaveBalance_, dtPosVacancies_, dtLineManagers_, dtStatSlips_,
 * dtStatMonth_ (stat.home's dues), dtPayOtRate_, dtLoanOut_, apiRecReport_), never a formula of its own; each table is read once a call.
 * No report shows a sealed value (PAN, Aadhaar, bank account, date of birth); pay figures only in the pay reports and 16.08, each under
 * its own right. Filters: from, to, as on (to), month, year, department, designation, branch, status, leave type, kind of run,
 * requisition. Columns carry a kind (text, date,
 * datetime, money, num, pct, status) for display; num columns marked sum are added up like money.
 */
/** The rights of the registers listed (the attendance register follows Team attendance's own scope instead, dtAttScope_). */
var REG_RIGHTS_ = ['mdm.employee.view', 'hr.attendance.view', 'hr.leave_ledger.view', 'hr.overtime_record.view', 'hr.payroll_run.view', 'hr.statutory_filing.view', 'hr.employee_account.view', 'hr.candidate.view', 'wf.audit_log.view'];
/** Task 7: no right on the action itself: each register checks its own (dtRegAllowed_), and a person who may open none is refused. */
var REGISTER_ACTIONS = {
  'registers.list': { fn: function (p, u) { return apiRegisters_(p, u); } },
  'registers.run': { fn: function (p, u) { return apiRegisterRun_(p, u); } },
  'registers.pdf': { fn: function (p, u) { return apiRegisterPdf_(p, u); } }
};
/** [number, id, title, about, right (a right, or a function of the user), filters the screen shows]; listed in the order of the groups. */
var REGISTERS_ = [
  ['16.01', 'employees', 'Employee list', 'Everyone on the books as on a date: department, designation, position, branch, work site, joining, line manager, probation and status; counted by status', 'mdm.employee.view', ['to', 'dept', 'desig', 'branch', 'status']],
  ['16.02', 'movement', 'Joiners and leavers', 'People who joined in the period by their joining date, and people who left by their last day with how they left', 'mdm.employee.view', ['from', 'to', 'dept']],
  ['16.03', 'headcount', 'Headcount by department and designation', 'People, positions and vacancies per designation, added up per department', 'mdm.employee.view', ['to', 'branch']],
  ['16.04', 'att_summary', 'Attendance summary', 'Each person\'s month as Team attendance\'s register adds it up: present, half days, late, leave, absent, weekly off, holidays, hours and overtime', 'hr.attendance.view', ['month', 'dept']],
  ['', 'att_register', 'Attendance register', 'The month day by day with each day\'s letter and the totals, for the people you look after', function (u) { return dtAttScope_(u).length > 0; }, ['month']],
  ['16.05', 'leave', 'Leave taken and balances', 'Per person and kind of leave in a leave year: carried in, credited, taken, lapsed or encashed, held by waiting requests, and the balance left', 'hr.leave_ledger.view', ['year', 'dept', 'ltype']],
  ['16.08', 'overtime', 'Overtime', 'Overtime recorded in the period: hours, the rate an hour, the amount, its status and the payroll that paid it; added up per status', 'hr.overtime_record.view', ['from', 'to', 'dept', 'status']],
  ['16.06', 'payroll', 'Payroll register', 'Every payslip of the month\'s posted or paid payroll: days paid, gross, PF, ESI, professional tax, TDS, other deductions, expense claims repaid and net pay', 'hr.payroll_run.view', ['month', 'kind', 'dept']],
  ['16.07', 'statutory', 'PF, ESI, PT and TDS by month', 'Per month the statutory dues from the posted payslips: PF of the employees and the employer (EPF, pension, EDLI, admin), ESI of both, professional tax and TDS, and the day each was paid', 'hr.statutory_filing.view', ['from', 'to']],
  ['16.09', 'loans', 'Loans and advances', 'Each loan, advance and recovery as on a date: sanctioned, paid out, recovered, balance and the next instalment', 'hr.employee_account.view', ['to', 'status']],
  ['16.10', 'funnel', 'Recruitment funnel', 'Candidates who reached each stage, the days spent in each stage, and how the others closed', 'hr.candidate.view', ['from', 'to', 'req']],
  ['10.13', 'audit', 'Audit trail', 'Everything changed in the period', 'wf.audit_log.view']
];
/** Task 7: Reports lists the registers in groups, by their id. */
var REG_GROUP_ = { employees: 'people', movement: 'people', headcount: 'people', att_summary: 'time', att_register: 'time', leave: 'time', overtime: 'time',
  payroll: 'pay', statutory: 'pay', loans: 'pay', funnel: 'hiring', audit: 'checks' };
/** The choices a report's status or kind filter offers: 16.01 everyone still with us or those who left; 16.06 the kind of payroll run;
 *  16.08 overtime's status; 16.09 the account's status (blank: all but turned down and withdrawn). */
var REG_CHOICES_ = { employees: { status: ['current', 'exited'] }, payroll: { kind: ['regular', 'supplementary', 'full_and_final', 'bonus'] },
  overtime: { status: ['approved', 'pending', 'rejected', 'cancelled'] }, loans: { status: ['pending', 'sanctioned', 'running', 'closed', 'transferred', 'rejected', 'withdrawn'] } };

function dtRegAllowed_(r, user) { return typeof r[4] === 'function' ? !!r[4](user) : user.can(r[4]); }
function apiRegisters_(p, user) {
  var regs = REGISTERS_.filter(function (r) { return dtRegAllowed_(r, user); });
  if (!regs.length) throw new DtError('no_access', 'msg.no_access');
  var has = {}; regs.forEach(function (r) { has[r[1]] = true; });
  var people = has.employees || has.movement || has.headcount;
  var byName = function (a, b) { return String(a.name).localeCompare(String(b.name)); };
  var thisYear = dtLeaveYear_(dtIstYmd_(dtAttNow_()), user), years = []; for (var y = thisYear + 1; y >= thisYear - 4; y--) years.push({ id: String(y), name: String(y) });
  return { registers: regs.map(function (r) { return { no: r[0], id: r[1], title: r[2], about: r[3], filters: r[5] || null, group: REG_GROUP_[r[1]], choices: REG_CHOICES_[r[1]] || null }; }),
    departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }),
    designations: people ? Store.find('mdm.designation', function (d) { return d.company_id === user.companyId && d.status !== 'inactive'; }).map(function (d) { return { id: d.id, name: d.title }; }).sort(byName) : [],
    branches: people ? Store.find('mdm.branch', function (b) { return b.company_id === user.companyId; }).map(function (b) { return { id: b.id, name: b.name || b.code }; }).sort(byName) : [],
    leaveTypes: has.leave ? dtLeaveTypes_(true).map(function (t) { return { id: t.id, name: t.name }; }) : [],
    requisitions: has.funnel ? Store.find('hr.requisition', function (q) { return q.company_id === user.companyId; }).sort(function (a, b) { return String(b.requisition_no).localeCompare(String(a.requisition_no), undefined, { numeric: true }); })
      .map(function (q) { return { id: q.id, name: q.requisition_no + ' · ' + dtPosTitle_(Store.get('mdm.position', q.position_id)) }; }) : [],
    years: has.leave ? years : [], thisYear: String(thisYear) };
}
function apiRegisterRun_(p, user) {
  var def = REGISTERS_.filter(function (r) { return r[1] === p.id; })[0]; if (!def) throw new DtError('not_found', 'Not found');
  if (!dtRegAllowed_(def, user)) throw new DtError('no_access', 'msg.no_access');
  var today = dtDay_(), from = p.from ? dtDay_(p.from) : new Date(today.getFullYear(), today.getMonth(), 1), to = p.to ? dtDay_(p.to) : today;
  var f = { user: user, from: from, to: to, fromY: dtYmd_(from), toY: dtYmd_(to), fromSet: !!p.from, dept: p.dept || '', desig: p.desig || '', branch: p.branch || '', status: p.status || '', ltype: p.ltype || '', kind: p.kind || '', req: p.req || '',
    month: /^\d{4}-\d\d$/.test(p.month || '') ? p.month : dtIstYmd_(dtAttNow_()).slice(0, 7), year: /^\d{4}$/.test(String(p.year || '')) ? Number(p.year) : null,
    inP: function (d) { if (!d) return false; var x = dtDay_(d); return x >= from && x <= to; } };
  var r = REGISTER_FN_[def[1]](f, user);
  r.filters = def[5] || null;
  r.no = def[0]; r.title = def[2]; r.about = def[3]; r.from = r.from || from; r.to = r.to || to; r.count = r.rows.length;
  var adds = function (c) { return c.kind === 'money' || c.sum; }, add = function (rs, c) { var n = rs.reduce(function (s, x) { return s + (Number(x[c.k]) || 0); }, 0); return c.kind === 'money' ? Ledger.r2(n) : Math.round(n * 1000) / 1000; };
  // 16.08: no grand total (approved and waiting overtime are not added together); the totals are per status
  (r.columns || []).forEach(function (c) { if (adds(c) && !r.noGrand) c.total = add(r.rows, c); });
  delete r.noGrand;
  // as the Finance app: a register with groupBy adds its rows up per value of that column too, in the order given (16.01: per status; 16.02:
  // joiners and leavers; 16.03: per department, groupRaw showing the value itself as the group's name)
  if (r.groupBy) r.subtotals = (r.groupOrder || []).map(function (key) {
    var rs = r.rows.filter(function (x) { return x[r.groupBy] === key; }), t = {};
    r.columns.forEach(function (c) { if (adds(c)) t[c.k] = add(rs, c); });
    var g = { key: key, by: r.groupBy, count: rs.length, totals: t }; if (r.groupRaw) g.label = key;
    return g;
  }).filter(function (g) { return g.count; });
  delete r.groupRaw;
  return r;
}
/**
 * Task 7: a register as a PDF, made only when the person taps PDF, with the same filters and checks as registers.run: a plain table with
 * the company's name, the totals per group and in all (this app has no document letterhead; payslips and letters keep their own).
 */
var REG_PDF_MAX_ = 2000;   // rows a register PDF holds; Excel on the page has them all
function apiRegisterPdf_(p, user) {
  var r = apiRegisterRun_(p, user), cs = r.columns || [], en = {};
  Store.all('cfg.ui_text').forEach(function (x) { if (x.key && x.en) en[x.key] = x.en; });
  // a code reads as the screen shows it: app.<x> is the app's own caption, else opt.<code>; only a code with no caption falls back to sentence case
  var words = function (v) { v = String(v); var t = /^app\./.test(v) ? en[v] : en['opt.' + v]; if (t) return t; v = v.replace(/^app\./, '').replace(/_/g, ' '); return v.charAt(0).toUpperCase() + v.slice(1); };
  var num = function (c, v) { return c.kind === 'money' ? dtMoney_(v) : String(v); };
  var cell = function (c, x) {
    var v = x[c.k]; if (v === null || v === undefined || v === '') return '';
    if (c.kind === 'money' || c.kind === 'num' || c.kind === 'pct') return num(c, v);
    if (c.kind === 'date') return dtFmt_(v);
    if (c.kind === 'datetime') return Utilities.formatDate(new Date(v), 'Asia/Kolkata', 'dd-MM-yyyy HH:mm');
    if (c.kind === 'status') return words(v);
    return String(v);
  };
  var right = function (c) { return c.kind === 'money' || c.kind === 'num' || c.kind === 'pct'; }, esc = dtHtmlEsc_;
  var tr = function (cells, b) { return '<tr' + (b ? ' class="t"' : '') + '>' + cells.map(function (v, i) { return '<td' + (right(cs[i]) ? ' class="r"' : '') + '>' + esc(v) + '</td>'; }).join('') + '</tr>'; };
  var shown = r.rows.slice(0, REG_PDF_MAX_), cut = r.rows.length > shown.length, co = dtCompanyNow_();
  var foot = (r.subtotals || []).map(function (g) { return tr(cs.map(function (c, k) { var t = g.totals[c.k]; return t != null ? num(c, t) : k === 0 ? 'Total ' + (g.label || words(g.key)) : ''; }), true); })
    .concat(cs.some(function (c) { return c.total != null; }) ? [tr(cs.map(function (c, k) { return c.total != null ? num(c, c.total) : k === 0 ? 'Total' : ''; }), true)] : []);
  var period = dtYmd_(r.from) === dtYmd_(r.to) ? dtFmt_(r.to) : dtFmt_(r.from) + ' to ' + dtFmt_(r.to);
  var html = '<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;font-size:9pt}h1{font-size:13pt;margin:0}table{border-collapse:collapse;width:100%;margin-top:8px}td,th{border:1px solid #bbb;padding:3px 4px;vertical-align:top}th{background:#eee;text-align:left}.r{text-align:right}.t td{font-weight:bold;background:#f6f6f6}.m{color:#555}</style></head><body>' +
    '<div class="m">' + esc(co.legal_name || co.trade_name || '') + '</div><h1>' + esc((r.no ? r.no + ' ' : '') + r.title) + '</h1><div class="m">' + esc(period + ' · ' + r.count + ' rows · ' + r.about + (r.note ? ' · ' + r.note : '')) + '</div>' +
    '<table><thead><tr>' + cs.map(function (c) { return '<th' + (right(c) ? ' class="r"' : '') + '>' + esc(c.label) + '</th>'; }).join('') + '</tr></thead><tbody>' + shown.map(function (x) { return tr(cs.map(function (c) { return cell(c, x); })); }).join('') + foot.join('') + '</tbody></table>' +
    (cut ? '<p class="m">First ' + shown.length + ' rows of ' + r.rows.length + '; use Excel for all. The totals cover all rows.</p>' : '') + '</body></html>';
  var name = ((r.no ? r.no + ' ' : '') + r.title).replace(/[\/\:*?"<>|]+/g, '-') + '.pdf';
  var b = Utilities.newBlob(html, 'text/html', name.replace(/\.pdf$/, '.html')).getAs('application/pdf'); b.setName(name);
  return { name: name, dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(b.getBytes()) };
}

/** Reports 8 (full system 3244121): a table by its label in the dictionary (Employee), not its name (mdm.employee). */
function dtRegTable_(t) { if (!t) return ''; var d = Config.has(t) ? Config.table(t) : null; return d && d.label ? String(d.label) : String(t).split('.').pop().replace(/_/g, ' '); }
/** Reports 8: a code written as a detail (ok, accepted, email) in words: its caption, else in sentence case. */
function dtRegWord_(c) { var t = Store.find('cfg.ui_text', function (x) { return x.key === 'opt.' + c; })[0]; if (t && t.en) return t.en; var w = String(c).replace(/_/g, ' '); return w.charAt(0).toUpperCase() + w.slice(1); }
function C_(k, label, kind, more) { var c = { k: k, label: label, kind: kind || 'text' }; Object.keys(more || {}).forEach(function (x) { c[x] = more[x]; }); return c; }
/** Task 7: what the people reports read, once a call: positions, designations, departments, branches, work sites and employees by position. */
function dtRegOrg_(user) {
  var o = { pos: {}, des: {}, dept: {}, branch: {}, site: {}, byPos: {} };
  Store.all('mdm.position').forEach(function (x) { o.pos[x.id] = x; });
  Store.all('mdm.designation').forEach(function (x) { o.des[x.id] = x; });
  Store.all('mdm.department').forEach(function (x) { o.dept[x.code] = x.name; });
  Store.all('mdm.branch').forEach(function (x) { o.branch[x.id] = x.name || x.code; });
  Store.all('mdm.work_site').forEach(function (x) { o.site[x.id] = x.name; });
  o.emps = Store.find('mdm.employee', function (e) { return e.company_id === user.companyId; });
  o.emps.forEach(function (e) { if (dtActiveEmp_(e) && e.position_id) (o.byPos[e.position_id] = o.byPos[e.position_id] || []).push(e); });
  o.of = function (e) { var x = o.pos[e.position_id] || {}, d = o.des[x.designation_id] || {}; return { pos: x, des: d, dept: d.department_code || '', deptName: o.dept[d.department_code] || d.department_code || '', branch: x.branch_id || '' }; };
  return o;
}
/** Task 7: was the person on the books on a day (joined by then, and their last day not before it). */
function dtRegOnBooks_(e, ymd) { return (!e.join_date || dtYmd_(e.join_date) <= ymd) && !(e.status === 'exited' && e.exit_date && dtYmd_(e.exit_date) < ymd); }
var REGISTER_FN_ = {
  // 16.01: everyone on the books as on the To date (status as it then stood), counted per status
  employees: function (f, user) {
    var o = dtRegOrg_(user), on = f.toY, idx = { byPos: o.byPos };
    var rows = o.emps.filter(function (e) { return !e.join_date || dtYmd_(e.join_date) <= on; }).map(function (e) {
      var w = o.of(e), left = e.exit_date && dtYmd_(e.exit_date) < on && e.status === 'exited';
      var st = left ? 'exited' : e.status === 'exited' ? 'active' : e.status;
      return { e: e, w: w, st: st };
    }).filter(function (x) {
      if (f.status === 'current' && x.st === 'exited') return false; if (f.status === 'exited' && x.st !== 'exited') return false;
      if (f.dept && x.w.dept !== f.dept) return false; if (f.desig && x.w.des.id !== f.desig) return false; if (f.branch && x.w.branch !== f.branch) return false;
      return true;
    }).map(function (x) {
      var e = x.e, w = x.w;
      return { code: e.employee_code, name: dtEmpName_(e), dept: w.deptName, designation: w.des.title || '', position: dtPosTitle_(w.pos), branch: o.branch[w.branch] || '', site: o.site[e.work_site_id] || '',
        joined: e.join_date || '', manager: x.st === 'exited' ? '' : dtLineManagers_(e, idx).map(dtEmpName_).join(', '), probation: e.probation_end_date || '', status: x.st, n: 1 };
    }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code), undefined, { numeric: true }); });
    var order = []; rows.forEach(function (x) { if (order.indexOf(x.status) < 0) order.push(x.status); });
    return { columns: [C_('code', 'Code'), C_('name', 'Name'), C_('dept', 'Department'), C_('designation', 'Designation'), C_('position', 'Position'), C_('branch', 'Branch'), C_('site', 'Work site'), C_('joined', 'Joined', 'date'),
      C_('manager', 'Line manager today'), C_('probation', 'Probation ends', 'date'), C_('status', 'Status', 'status'), C_('n', 'People', 'num', { sum: true })], rows: rows, from: f.to, to: f.to,
      groupBy: 'status', groupOrder: order.sort() };
  },
  // 16.02: joiners by joining date and leavers by their last day, in the period
  movement: function (f, user) {
    var o = dtRegOrg_(user), rows = [];
    o.emps.forEach(function (e) {
      var w = o.of(e); if (f.dept && w.dept !== f.dept) return;
      var base = { code: e.employee_code, name: dtEmpName_(e), dept: w.deptName, designation: w.des.title || dtPosTitle_(w.pos) };
      var j = dtYmd_(e.join_date); if (j && j >= f.fromY && j <= f.toY) rows.push(Object.assign({ move: 'app.joiners', date: j, how: '', joined: 1, left: 0 }, base));
      var x = dtYmd_(e.exit_date); if (x && e.status === 'exited' && x >= f.fromY && x <= f.toY) rows.push(Object.assign({ move: 'app.leavers', date: x, how: e.exit_kind || '', joined: 0, left: 1 }, base));
    });
    rows.sort(function (a, b) { return a.date.localeCompare(b.date) || String(a.code).localeCompare(String(b.code), undefined, { numeric: true }); });
    var jn = rows.filter(function (x) { return x.joined; }).length, lf = rows.length - jn, net = jn - lf;
    return { columns: [C_('move', 'Joined or left', 'status'), C_('date', 'Date', 'date'), C_('code', 'Code'), C_('name', 'Name'), C_('dept', 'Department'), C_('designation', 'Designation'), C_('how', 'How they left', 'status'),
      C_('joined', 'Joined', 'num', { sum: true }), C_('left', 'Left', 'num', { sum: true })], rows: rows, net: net, note: 'Net ' + (net > 0 ? '+' : '') + net,
      groupBy: 'move', groupOrder: ['app.joiners', 'app.leavers'] };
  },
  // 16.03: per designation, the people on the books as on the date, the positions (headcount of open and frozen ones) and the vacancies now
  // (dtPosVacancies_: headcount less holders less places still open on live requisitions), added up per department
  headcount: function (f, user) {
    var o = dtRegOrg_(user), on = f.toY, people = {}, rows = {};
    var reqs = {}, joined = {}; Store.find('hr.requisition', function (r) { return r.status === 'pending' || r.status === 'approved'; }).forEach(function (r) { (reqs[r.position_id] = reqs[r.position_id] || []).push(r); });
    Store.find('hr.candidate', function (c) { return c.status === 'joined'; }).forEach(function (c) { joined[c.requisition_id] = (joined[c.requisition_id] || 0) + 1; });
    var idx = { holders: o.byPos, reqs: reqs, joined: joined };
    var line = function (d) { var k = d.id; if (!rows[k]) rows[k] = { dept: o.dept[d.department_code] || d.department_code || '', designation: d.title || '', people: 0, positions: 0, vacant: 0 }; return rows[k]; };
    Object.keys(o.pos).map(function (k) { return o.pos[k]; }).filter(function (x) { return x.company_id === user.companyId && (x.status === 'open' || x.status === 'frozen') && (!f.branch || x.branch_id === f.branch); }).forEach(function (x) {
      var d = o.des[x.designation_id]; if (!d) return; var l = line(d); l.positions += dtNum_(x.headcount); l.vacant += dtPosVacancies_(x, undefined, idx);
    });
    o.emps.forEach(function (e) { var w = o.of(e); if (!w.des.id || !dtRegOnBooks_(e, on) || (f.branch && w.branch !== f.branch)) return; line(w.des).people++; });
    var list = Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) { return a.dept.localeCompare(b.dept) || a.designation.localeCompare(b.designation); }), order = [];
    list.forEach(function (x) { if (order.indexOf(x.dept) < 0) order.push(x.dept); });
    return { columns: [C_('dept', 'Department'), C_('designation', 'Designation'), C_('people', 'People', 'num', { sum: true }), C_('positions', 'Positions', 'num', { sum: true }), C_('vacant', 'Vacant today', 'num', { sum: true })], rows: list, from: f.to, to: f.to,
      groupBy: 'dept', groupOrder: order, groupRaw: true, note: 'People as on the date; vacancies as they stand today' };
  },
  // 16.04: Team attendance's register (apiAttRegister_) for the month, its totals per person
  att_summary: function (f, user) {
    var reg = apiAttRegister_({ month: f.month }, user), o = dtRegOrg_(user), emp = {}; o.emps.forEach(function (e) { emp[e.id] = e; });
    var rows = reg.rows.map(function (x) { var w = o.of(emp[x.id] || {}); return { id: x.id, code: x.code, name: x.name, deptCode: w.dept, dept: w.deptName, present: x.totals.present, half: x.totals.half, late: x.totals.late, leave: x.totals.leave,
      absent: x.totals.absent, wo: x.totals.wo, hol: x.totals.hol, worked: x.totals.worked, ot: x.totals.ot }; }).filter(function (x) { return !f.dept || x.deptCode === f.dept; });
    rows.forEach(function (x) { delete x.deptCode; });
    var n = function (k, l) { return C_(k, l, 'num', { sum: true }); };
    return { columns: [C_('code', 'Code'), C_('name', 'Name'), C_('dept', 'Department'), n('present', 'Present'), n('half', 'Half days'), n('late', 'Late'), n('leave', 'Leave'), n('absent', 'Absent'), n('wo', 'Weekly off'), n('hol', 'Holiday'),
      n('worked', 'Hours worked'), n('ot', 'Overtime hours')], rows: rows, month: reg.month, from: dtYmdDate_(reg.month + '-01'), to: dtYmdDate_(reg.month + '-' + reg.days),
      note: 'People whose attendance is kept and who are with us today; people who have left since are not listed, as on Team attendance' };
  },
  // the attendance register: Team attendance's own (apiAttRegister_, its scope), the day letters and the totals
  att_register: function (f, user) {
    var reg = apiAttRegister_({ month: f.month }, user), cols = [C_('code', 'Code'), C_('name', 'Name')];
    for (var i = 1; i <= reg.days; i++) cols.push(C_('d' + i, String(i)));
    var n = function (k, l) { return C_(k, l, 'num', { sum: true }); };
    cols = cols.concat([n('present', 'Present'), n('half', 'Half days'), n('late', 'Late'), n('leave', 'Leave'), n('absent', 'Absent'), n('off', 'Off days'), n('worked', 'Hours worked'), n('ot', 'Overtime hours')]);
    var rows = reg.rows.map(function (x) { var r = { id: x.id, code: x.code, name: x.name }; x.days.forEach(function (c, k) { r['d' + (k + 1)] = c; }); ['present', 'half', 'late', 'leave', 'absent', 'off', 'worked', 'ot'].forEach(function (k) { r[k] = x.totals[k]; }); return r; });
    return { columns: cols, rows: rows, month: reg.month, from: dtYmdDate_(reg.month + '-01'), to: dtYmdDate_(reg.month + '-' + reg.days),
      note: 'P present, P* late, HD half day, A absent, L leave, H holiday, WO weekly off, OD on duty, WFH from home, – not marked' };
  },
  // 16.05: per person and kind of leave, the leave ledger of the year added up as dtLeaveBalance_ works it out (the Leave screen's own balance)
  leave: function (f, user) {
    var year = f.year || dtLeaveYear_(dtIstYmd_(dtAttNow_()), user), o = dtRegOrg_(user), types = dtLeaveTypes_(true).filter(function (t) { return !f.ltype || t.id === f.ltype; });
    var pre = { led: {}, req: {} }, any = {};
    Store.all('hr.leave_ledger').forEach(function (l) { var k = l.employee_id + '|' + l.leave_type_id; (pre.led[k] = pre.led[k] || []).push(l); if (dtNum_(l.leave_year) === year) any[k] = true; });
    Store.find('hr.leave_request', function (r) { return r.status === 'pending'; }).forEach(function (r) { var k = r.employee_id + '|' + r.leave_type_id; (pre.req[k] = pre.req[k] || []).push(r); if (dtNum_(r.leave_year) === year) any[k] = true; });
    var rows = [];
    o.emps.filter(function (e) { var w = o.of(e); return !f.dept || w.dept === f.dept; }).sort(function (a, b) { return String(a.employee_code).localeCompare(String(b.employee_code), undefined, { numeric: true }); }).forEach(function (e) {
      var w = o.of(e);
      types.forEach(function (t) {
        var k = e.id + '|' + t.id; if (!dtLeaveTypeFor_(e, t)) return;
        if (!any[k] && !(dtActiveEmp_(e) && LEAVE_BALANCED_.indexOf(t.balance_kind) >= 0 && t.status === 'active')) return;
        var b = dtLeaveBalance_(e, t, year, null, pre);
        rows.push({ id: e.id, typeId: t.id, code: e.employee_code, name: dtEmpName_(e), dept: w.deptName, type: t.name, carried: b.carried, credited: b.credited, taken: b.taken, gone: b.gone, held: b.waiting, balance: b.available });
      });
    });
    var n = function (k, l) { return C_(k, l, 'num', { sum: true }); };
    var range = dtLeaveYearRange_(year, user);
    return { columns: [C_('code', 'Code'), C_('name', 'Name'), C_('dept', 'Department'), C_('type', 'Kind of leave'), n('carried', 'Carried in'), n('credited', 'Credited'), n('taken', 'Taken'), n('gone', 'Lapsed or encashed'), n('held', 'Held by waiting requests'), n('balance', 'Balance')],
      rows: rows, year: year, from: dtYmdDate_(range.from), to: dtYmdDate_(range.to), note: 'Balance is what can still be asked for: carried in and credited, less taken, lapsed or encashed, less what waiting requests hold' };
  },
  // 16.08: overtime records of the period; added up per status, never all together. The rate and the amount (they give away the salary) only
  // for holders of hr.payroll_run.view or hr.salary_structure.view, as the overtime screen itself shows hours and status only: a paid record
  // takes its share by hours of the overtime its payslip paid; the others are worked out at the rate payroll would pay (dtPayOtRate_ on the
  // salary in force that day)
  overtime: function (f, user) {
    var pay = user.can('hr.payroll_run.view') || user.can('hr.salary_structure.view');
    var o = dtRegOrg_(user), emp = {}; o.emps.forEach(function (e) { emp[e.id] = e; });
    var recs = Store.find('hr.overtime_record', function (x) { var d = dtYmd_(x.ot_date); return d >= f.fromY && d <= f.toY && (f.status ? x.status === f.status : x.status !== 'cancelled') && emp[x.employee_id]; });
    var slipIds = {}; recs.forEach(function (x) { if (x.payslip_id) slipIds[x.payslip_id] = true; });
    var slips = {}, runs = {}, sal = {}, rules = {};
    if (Object.keys(slipIds).length) { Store.find('hr.payslip', function (s) { return slipIds[s.id]; }).forEach(function (s) { slips[s.id] = s; }); Store.all('hr.payroll_run').forEach(function (r) { runs[r.id] = r; }); }
    if (pay) Store.all('hr.salary_structure').forEach(function (s) { (sal[s.employee_id] = sal[s.employee_id] || []).push(s); });
    var inRate = {}; dtPayComponents_(true).forEach(function (c) { if (dtBool_(c.in_ot_rate)) inRate[c.code] = true; });
    var rows = recs.map(function (x) {
      var e = emp[x.employee_id], w = o.of(e), date = dtYmd_(x.ot_date), slip = slips[x.payslip_id], rate = 0, amount = 0, run = slip ? runs[slip.payroll_run_id] : null;
      if (!pay) {}
      else if (slip) { var ot = (dtPaySealed_(slip.data, {}).ot) || {}; rate = dtR2_(dtNum_(ot.rate) * dtNum_(ot.multiplier)); amount = dtNum_(ot.hours) ? dtR2_(dtNum_(ot.amount) * dtNum_(x.hours) / dtNum_(ot.hours)) : 0; }
      else {
        var rule = rules[e.id] = rules[e.id] || dtWorkRule_(e) || {}, s = dtPaySalaryOn_(dtPaySalaries_(e.id, false, sal), date), base = 0;
        if (s) Object.keys(s.comp).forEach(function (k) { if (inRate[k]) base += dtNum_(s.comp[k]); });
        var basis = rule.pay_days_basis || 'calendar', B = basis === 'fixed_26' ? 26 : basis === 'agreed_days' ? (dtNum_(s && s.row.agreed_days) || 26) : 26;
        var r = dtPayOtRate_(rule, B, base); rate = dtR2_(r.rate * r.mult); amount = dtR2_(dtNum_(x.hours) * rate);
      }
      var row = { id: x.id, empId: e.id, deptCode: w.dept, code: e.employee_code, name: dtEmpName_(e), dept: w.deptName, date: date, hours: dtNum_(x.hours), status: x.status, run: run ? dtPeriodName_(String(run.period)) + ' · ' + run.run_kind : '' };
      if (pay) { row.rate = rate; row.amount = amount; }
      return row;
    }).filter(function (x) { return !f.dept || x.deptCode === f.dept; }).sort(function (a, b) { return a.date.localeCompare(b.date) || String(a.code).localeCompare(String(b.code), undefined, { numeric: true }); });
    rows.forEach(function (x) { delete x.deptCode; });
    var order = REG_CHOICES_.overtime.status.filter(function (s) { return rows.some(function (x) { return x.status === s; }); });
    var cols = [C_('date', 'Date', 'date'), C_('code', 'Code'), C_('name', 'Name'), C_('dept', 'Department'), C_('hours', 'Hours', 'num', { sum: true })];
    if (pay) cols.push(C_('rate', 'Rate an hour', 'money'), C_('amount', 'Amount', 'money', { sum: true }));
    return { columns: cols.concat([C_('status', 'Status', 'status'), C_('run', 'Paid in')]), rows: rows, groupBy: 'status', groupOrder: order, noGrand: true,
      note: 'Added up per status.' + (pay ? ' A paid record: its share by hours of the overtime its payslip paid; the others worked out at the rate payroll would pay on the salary of that day' : ' Rates and amounts are shown to those who see payroll or salaries') };
  },
  // 16.06: every payslip of the month's posted or paid runs (dtStatSlips_, as the statutory returns read them); a cancelled run is never here
  payroll: function (f, user) {
    var dept = f.dept ? (Store.find('mdm.department', function (d) { return d.code === f.dept; })[0] || {}).name || f.dept : '';
    var rows = dtStatSlips_(f.month, f.kind ? [f.kind] : null).filter(function (s) { return !dept || (s.data.emp || {}).department === dept; }).map(function (s) {
      var d = s.data, x = { id: s.row.id, runId: s.run.id, code: s.emp.employee_code, name: dtEmpName_(s.emp), dept: (d.emp || {}).department || '', kind: s.run.run_kind, days: dtNum_(d.paidDays), gross: dtNum_(d.gross),
        pf: dtNum_((d.pf || {}).employee), esi: dtNum_((d.esi || {}).employee), pt: dtNum_((d.pt || {}).amount), tds: dtNum_((d.tax || {}).amount), claims: dtNum_((d.claims || {}).amount), net: dtNum_(d.net) };
      x.other = Ledger.r2(dtNum_(d.totalDeductions) - x.pf - x.esi - x.pt - x.tds);
      return x;
    });
    var m = function (k, l) { return C_(k, l, 'money'); };
    return { columns: [C_('code', 'Code'), C_('name', 'Name'), C_('dept', 'Department'), C_('kind', 'Kind of run', 'status'), C_('days', 'Days paid', 'num', { sum: true }), m('gross', 'Gross'), m('pf', 'PF'), m('esi', 'ESI'),
      m('pt', 'Professional tax'), m('tds', 'TDS'), m('other', 'Other deductions'), m('claims', 'Expense claims repaid'), m('net', 'Net pay')], rows: rows, month: f.month,
      from: dtYmdDate_(f.month + '-01'), to: dtYmdDate_(dtPeriodRange_(f.month).to), note: 'Posted or paid payrolls of the month; net pay = gross − deductions + expense claims repaid' };
  },
  // 16.07: per month the statutory dues as stat.home works them out (dtStatMonth_ on the month's payslips, all read in one pass), each part
  // apart, and the day each was paid (blank while a payroll of the month owing it has not paid it); from the start of the financial year
  // when no From is given
  statutory: function (f, user) {
    var to = f.toY.slice(0, 7), from = f.fromSet ? f.fromY.slice(0, 7) : (Number(to.slice(0, 4)) - (Number(to.slice(5, 7)) < 4 ? 1 : 0)) + '-04', rows = [], n = 0;
    var byMonth = {}; dtStatSlipsIn_(from, to).forEach(function (s) { (byMonth[String(s.run.period)] = byMonth[String(s.run.period)] || []).push(s); });
    for (var m = from; m <= to && n < 36; m = dtPeriodAdd_(m, 1), n++) {
      if (!byMonth[m]) continue;
      var mo = dtStatMonth_(m, byMonth[m]), p = mo.parts;
      var on = function (k) { var x = mo.paid[k] || []; if (!x.length || mo.unpaid[k]) return ''; return x.map(function (y) { return String(y.date || ''); }).sort().pop(); };
      rows.push({ month: m, name: dtPeriodName_(m), pfEe: dtR0_(p.pfEe), pfEr: dtR0_(p.pfEr), eps: dtR0_(p.eps), edli: dtR0_(p.edli), admin: dtR0_(p.admin), pf: dtR0_(mo.dues.pf), pfPaid: on('pf'),
        esiEe: dtR0_(p.esiEe), esiEr: dtR0_(p.esiEr), esi: dtR0_(mo.dues.esi), esiPaid: on('esi'), pt: dtR0_(mo.dues.pt), ptPaid: on('pt'), tds: dtR0_(mo.dues.tds), tdsPaid: on('tds') });
    }
    var m2 = function (k, l) { return C_(k, l, 'money'); };
    return { columns: [C_('name', 'Month'), m2('pfEe', 'PF employees'), m2('pfEr', 'PF employer (EPF)'), m2('eps', 'Pension (EPS)'), m2('edli', 'EDLI'), m2('admin', 'PF admin'), m2('pf', 'PF in all'), C_('pfPaid', 'PF paid on', 'date'),
      m2('esiEe', 'ESI employees'), m2('esiEr', 'ESI employer'), m2('esi', 'ESI in all'), C_('esiPaid', 'ESI paid on', 'date'), m2('pt', 'Professional tax'), C_('ptPaid', 'PT paid on', 'date'), m2('tds', 'TDS'), C_('tdsPaid', 'TDS paid on', 'date')],
      rows: rows, from: dtYmdDate_(from + '-01'), to: dtYmdDate_(dtPeriodRange_(to).to), note: 'From the posted or paid payslips of each month, as Statutory returns shows the dues; a paid-on day shows once every payroll of the month has paid it' };
  },
  // 16.09: each loan, advance and recovery as on a date, from the account and its instalments as the loan screens show them (dtLoanOut_):
  // paid out by then, instalments deducted in payrolls up to that month, the balance and the next instalment
  loans: function (f, user) {
    var on = f.toY, mo = on.slice(0, 7), idx = { ins: {} };
    Store.all('hr.recovery_instalment').forEach(function (i) { (idx.ins[i.employee_account_id] = idx.ins[i.employee_account_id] || []).push(i); });
    var rows = Store.find('hr.employee_account', function (a) { return (dtYmd_(a.created_at) <= on || (a.paid_on && dtYmd_(a.paid_on) <= on)) && (f.status ? a.status === f.status : ['rejected', 'withdrawn'].indexOf(a.status) < 0); }).map(function (a) {
      var x = dtLoanOut_(a, idx), done = x.schedule.filter(function (i) { return i.status === 'deducted' && i.period <= mo; });
      var recovered = done.reduce(function (s, i) { return s + i.deducted; }, 0), owed = x.kind === 'recovery' ? dtNum_(x.sanctioned) : (x.paidOn && x.paidOn <= on ? dtNum_(x.sanctioned) : 0);
      var next = x.schedule.filter(function (i) { return done.indexOf(i) < 0 && (i.status === 'scheduled' || i.status === 'deducted'); })[0];
      return { id: x.id, code: x.code, name: x.employee, kind: x.kind, purpose: x.purpose, amount: x.sanctioned === '' ? x.principal : x.sanctioned, paidOut: x.kind === 'recovery' ? 0 : owed, recovered: Ledger.r2(recovered),
        waived: x.waived, balance: owed ? Ledger.r2(owed - recovered - x.waived) : 0, nextMonth: next && owed ? next.name : '', next: next && owed ? next.amount : '', status: x.status };
    }).sort(function (a, b) { return String(a.code).localeCompare(String(b.code), undefined, { numeric: true }) || a.purpose.localeCompare(b.purpose); });
    var m = function (k, l) { return C_(k, l, 'money'); };
    return { columns: [C_('code', 'Code'), C_('name', 'Name'), C_('kind', 'Kind', 'status'), C_('purpose', 'Purpose'), m('amount', 'Asked or sanctioned'), m('paidOut', 'Paid out'), m('recovered', 'Recovered'), m('waived', 'Waived'),
      m('balance', 'Balance'), C_('nextMonth', 'Next instalment'), C_('next', 'Next amount', 'money'), C_('status', 'Status', 'status')], rows: rows, from: f.to, to: f.to,
      note: 'Paid out by the date and instalments deducted in payrolls up to its month; waivers and the status as they stand today' };
  },
  // 16.10: rec.report's own funnel (apiRecReport_): candidates who reached each stage and the days spent in it, then how the others closed
  funnel: function (f, user) {
    var rep = apiRecReport_({ from: f.fromSet ? f.fromY : '', to: f.toY, requisitionId: f.req }, user), rows = [];
    rep.funnel.forEach(function (s) { rows.push({ part: 'app.rec_funnel', key: s.stage, what: s.label, n: s.count, days: s.avgDays == null ? '' : s.avgDays }); });
    rep.reasons.forEach(function (x) { rows.push({ part: 'app.rec_closed', key: x.code, what: x.label, n: x.count, days: '' }); });
    if (rep.closed.withdrawn) rows.push({ part: 'app.rec_closed', key: 'withdrawn', what: 'Withdrew or declined the offer', n: rep.closed.withdrawn, days: '' });
    if (rep.closed.expired) rows.push({ part: 'app.rec_closed', key: 'expired', what: 'The offer expired', n: rep.closed.expired, days: '' });
    return { columns: [C_('part', 'Part', 'status'), C_('what', 'Stage, or how they closed'), C_('n', 'Candidates', 'num'), C_('days', 'Average days in the stage', 'num')], rows: rows, total: rep.total,
      from: f.fromSet ? f.from : f.to, to: f.to, note: rep.total + ' candidates' + (f.fromSet ? ' who applied in the period' : ' who applied up to the date') };
  },
  audit: function (f) {
    var names = dtNames_();
    var rows = Store.find('wf.audit_log', function (a) { return f.inP(a.logged_at); }).sort(function (a, b) { return dtNum_(b.seq) - dtNum_(a.seq); }).slice(0, 2000).map(function (a) {
      return { seq: dtNum_(a.seq), at: a.logged_at, by: names[a.user_id] || a.job_name || 'System', table: dtRegTable_(a.schema_table), action: a.action, reason: /^[a-z]+(_[a-z0-9]+)*$/.test(String(a.reason || '')) ? dtRegWord_(a.reason) : a.reason || '' };
    });
    return { columns: [C_('seq', '#', 'num'), C_('at', 'When', 'datetime'), C_('by', 'Who'), C_('table', 'Record'), C_('action', 'What', 'status'), C_('reason', 'Detail')], rows: rows };
  }
};
