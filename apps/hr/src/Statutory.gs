/**
 * Drop 8.5: statutory returns from the payroll, and the annual statutory bonus.
 *
 * Every figure comes from the payslips of runs posted or paid for the month (regular, full and final, supplementary), so the returns
 * always agree with the books:
 *  - PF: the ECR text file for the EPFO unified portal: one line per member, 11 fields joined by #~# (UAN, name as per UAN, gross wages,
 *    EPF wages, EPS wages, EDLI wages, EPF employee share, EPS contribution, EPF employer share after the pension, NCP days, refund of
 *    advances). Due by the 15th of the next month.
 *  - ESI: the monthly contribution upload (IP number, name, days paid, wages, reason code for leavers, last working day). Due by the 15th.
 *  - Professional tax: the register by state, for the state's return.
 *  - TDS on salary: the quarter's deductions per employee for the statement in Form 138 (Form 24Q before April 2026); due 31 July,
 *    31 October, 31 January and 31 May.
 *  - The annual salary and tax statement of each employee, the employer's working for Form 130 (Form 16 before April 2026). Form 130 itself
 *    is downloaded from TRACES after the Form 138 statements are processed; this statement is its Part B working and the employee's copy.
 * Filings are recorded with their acknowledgement so the month shows what is done.
 *
 * Bonus (Code on Wages, s.26; notifications of 25 Aug 2026): for each accounting year, for people whose wages are within ₹21,000 a month and
 * who worked at least 30 days, at 8.33 % to 20 % of wages up to ₹7,000 a month (or the minimum wage). Paid as a payroll run of kind bonus,
 * within eight months of the year's end. Only when the company is covered (setting pay.bonus_applies = yes: 20 or more people).
 */
var STAT_ACTIONS = {
  'stat.home': { fn: function (p, u) { return apiStatHome_(p, u); }, any: ['hr.statutory.export', 'hr.statutory_filing.view'] },
  'stat.ecr': { fn: function (p, u) { return apiStatEcr_(p, u); }, p: 'hr.statutory.export' },
  'stat.esi': { fn: function (p, u) { return apiStatEsi_(p, u); }, p: 'hr.statutory.export' },
  'stat.pt': { fn: function (p, u) { return apiStatPt_(p, u); }, p: 'hr.statutory.export' },
  'stat.tds': { fn: function (p, u) { return apiStatTds_(p, u); }, p: 'hr.statutory.export' },
  'stat.statement': { fn: function (p, u) { return apiStatStatement_(p, u); }, p: 'hr.statutory.export' },
  'stat.fileSave': { fn: function (p, u) { return apiStatFileSave_(p, u); }, any: ['hr.statutory_filing.create', 'hr.statutory.export'] },
  'stat.bonusPreview': { fn: function (p, u) { return apiStatBonusPreview_(p, u); }, p: 'hr.payroll_run.create' },
  'stat.bonusCalc': { fn: function (p, u) { return apiStatBonusCalc_(p, u); }, p: 'hr.payroll_run.create' }
};

/* ---------------------------------------------------------------- the month's payslips */
function dtStatSlips_(period, kinds) { return dtStatSlipsIn_(period, period, kinds); }
/** The payslips of posted or paid runs of the months from to to (YYYY-MM), each table read once (Task 8: 16.07 groups them by month). */
function dtStatSlipsIn_(from, to, kinds) {
  var runs = {}; Store.find('hr.payroll_run', function (r) { return String(r.period) >= from && String(r.period) <= to && (r.status === 'posted' || r.status === 'paid') && (!kinds || kinds.indexOf(r.run_kind) >= 0); }).forEach(function (r) { runs[r.id] = r; });
  return Store.find('hr.payslip', function (s) { return runs[s.payroll_run_id] && s.status === 'authorised'; }).map(function (s) {
    return { row: s, run: runs[s.payroll_run_id], emp: Store.get('mdm.employee', s.employee_id) || {}, data: dtPaySealed_(s.data, {}) };
  }).sort(function (a, b) { return String(a.emp.employee_code) < String(b.emp.employee_code) ? -1 : 1; });
}
function dtStatCsv_(rows) { return rows.map(function (x) { return x.map(function (v) { v = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n'); }
function dtStatDue_(period, kind) {
  var next = dtPeriodAdd_(period, 1);
  if (kind === 'pf' || kind === 'esi') return next + '-15';
  if (kind === 'tds') return period.slice(5) === '03' ? next + '-30' : next + '-07';   // March: 30 April
  return '';
}
function dtStatLog_(user, what) { Tx.run('statutory_export', user, function (tx) { tx.log('hr.statutory_filing', '', 'export', what); }); }

/** The month's statutory dues from its payslips, as stat.home shows them, with each part apart (Task 8: 16.07 adds these up per month):
 *  PF employee, employer (EPF), pension (EPS), EDLI and admin; ESI employee and employer; PT; TDS; and what each run paid when.
 *  slips: the month's payslips when already read (16.07); unpaid[k]: a run of the month owes k and has not paid it (a run owing none,
 *  such as a bonus run's PF, never holds the paid-on day back). */
function dtStatMonth_(period, slips) {
  slips = slips || dtStatSlips_(period);
  var owe = {}, dues = { pf: 0, esi: 0, pt: 0, tds: 0 }, paid = {}, people = { pf: 0, esi: 0, pt: 0, tds: 0 }, missing = { uan: [], esic: [], pan: [] }, runs = {};
  var parts = { pfEe: 0, pfEr: 0, eps: 0, edli: 0, admin: 0, esiEe: 0, esiEr: 0, pt: 0, tds: 0 };
  slips.forEach(function (s) {
    var d = s.data, pf = d.pf || {}, esi = d.esi || {}; runs[s.run.id] = s.run;
    var pfAmt = dtNum_(pf.employee) + dtNum_(pf.employer) + dtNum_(pf.eps) + dtNum_(pf.edli) + dtNum_(pf.admin), o = owe[s.run.id] = owe[s.run.id] || { pf: 0, esi: 0, pt: 0, tds: 0 };
    o.pf += pfAmt; if (esi.covered) o.esi += dtNum_(esi.employee) + dtNum_(esi.employer); o.pt += dtNum_((d.pt || {}).amount); o.tds += dtNum_((d.tax || {}).amount);
    if (pfAmt) { dues.pf += pfAmt; people.pf++; if (!s.emp.uan) missing.uan.push(dtEmpName_(s.emp)); parts.pfEe += dtNum_(pf.employee); parts.pfEr += dtNum_(pf.employer); parts.eps += dtNum_(pf.eps); parts.edli += dtNum_(pf.edli); parts.admin += dtNum_(pf.admin); }
    if (esi.covered && (dtNum_(esi.employee) + dtNum_(esi.employer))) { dues.esi += dtNum_(esi.employee) + dtNum_(esi.employer); people.esi++; if (!s.emp.esic_no) missing.esic.push(dtEmpName_(s.emp)); parts.esiEe += dtNum_(esi.employee); parts.esiEr += dtNum_(esi.employer); }
    if (dtNum_((d.pt || {}).amount)) { dues.pt += dtNum_(d.pt.amount); people.pt++; parts.pt += dtNum_(d.pt.amount); }
    if (dtNum_((d.tax || {}).amount)) { dues.tds += dtNum_(d.tax.amount); people.tds++; if (!s.emp.pan_last4) missing.pan.push(dtEmpName_(s.emp)); parts.tds += dtNum_(d.tax.amount); }
  });
  var unpaid = {};
  Object.keys(runs).forEach(function (id) { var pd = dtPayJson_(runs[id].dues, {}); ['pf', 'esi', 'pt', 'tds'].forEach(function (k) { if (pd[k]) (paid[k] = paid[k] || []).push({ run: dtPeriodName_(period) + ' · ' + runs[id].run_kind, amount: pd[k].amount, date: pd[k].date, ref: pd[k].ref }); else if (owe[id][k] > 0) unpaid[k] = true; }); });
  return { slips: slips, dues: dues, parts: parts, people: people, missing: missing, runs: runs, paid: paid, unpaid: unpaid };
}
/** stat.home {period}: the month's dues, the files to make, and filings recorded. */
function apiStatHome_(p, user) {
  var today = dtIstYmd_(dtAttNow_()), period = dtPeriodOk_(p.period) ? String(p.period) : dtPeriodAdd_(today.slice(0, 7), -1);
  var mo = dtStatMonth_(period), slips = mo.slips, dues = mo.dues, paid = mo.paid, people = mo.people, missing = mo.missing, runs = mo.runs;
  var filings = Store.find('hr.statutory_filing', function (f) { return !f.deleted_at; }).sort(function (a, b) { return new Date(b.filed_on) - new Date(a.filed_on); }).slice(0, 60).map(function (f) {
    return { id: f.id, period: String(f.period), kind: f.kind, filedOn: dtYmd_(f.filed_on), reference: f.reference, amount: f.amount === '' ? '' : dtNum_(f.amount), note: f.note || '', by: dtExitUser_(f.filed_by) };
  });
  var m = Number(period.slice(5, 7)), qEnd = m <= 3 ? period.slice(0, 4) + '-03' : m <= 6 ? period.slice(0, 4) + '-06' : m <= 9 ? period.slice(0, 4) + '-09' : period.slice(0, 4) + '-12';
  var ty = dtTaxYear_(period), emps = Store.find('mdm.employee', function (e) { return !e.deleted_at; }).map(function (e) { return { id: e.id, name: dtEmpName_(e), code: e.employee_code }; });
  return { period: period, name: dtPeriodName_(period), runs: Object.keys(runs).length, slips: slips.length,
    dues: ['pf', 'esi', 'pt', 'tds'].map(function (k) { return { kind: k, amount: dtR0_(dues[k]), people: people[k], due: dtStatDue_(period, k), paid: paid[k] || [] }; }),
    missing: missing, filings: filings, quarterEnd: qEnd, taxYear: ty, employees: emps, bonusApplies: dtSetting_(user, 'pay.bonus_applies', 'no') === 'yes',
    can: { export: user.can('hr.statutory.export'), file: user.can('hr.statutory_filing.create') || user.can('hr.statutory.export'), bonus: user.can('hr.payroll_run.create') } };
}
/** stat.ecr {period}: the PF ECR text file (ECR 2.0, 11 fields #~#). */
function apiStatEcr_(p, user) {
  if (!dtPeriodOk_(p.period)) throw new DtError('invalid', 'Pick the month');
  var lines = [], missing = [], tot = { ee: 0, eps: 0, er: 0 }, by = {};
  dtStatSlips_(String(p.period)).forEach(function (s) {
    var d = s.data, pf = d.pf || {}; if (!pf.member || !(dtNum_(pf.employee) || dtNum_(pf.eps) || dtNum_(pf.employer))) return;
    if (!s.emp.uan) { missing.push(dtEmpName_(s.emp) + ' (' + s.emp.employee_code + ')'); return; }
    var k = s.emp.uan, x = by[k] = by[k] || { uan: k, name: dtEmpName_(s.emp).toUpperCase(), gross: 0, epf: 0, eps: 0, edli: 0, ee: 0, epsC: 0, er: 0, ncp: 0 };
    var epsWages = dtNum_(pf.eps) ? Math.min(dtNum_(pf.base), dtNum_(pf.ceiling) || dtNum_(pf.base)) : 0;
    x.gross += dtNum_(d.gross); x.epf += dtNum_(pf.base); x.eps += epsWages; x.edli += Math.min(dtNum_(pf.base), dtNum_(pf.ceiling) || dtNum_(pf.base));
    x.ee += dtNum_(pf.employee); x.epsC += dtNum_(pf.eps); x.er += dtNum_(pf.employer); x.ncp += Math.round(dtNum_(d.lopDays));   // half-day NCP is not allowed
  });
  Object.keys(by).forEach(function (k) {
    var x = by[k], dim = dtPeriodRange_(String(p.period)).dim;
    lines.push([x.uan, x.name, dtR0_(x.gross), dtR0_(Math.min(x.epf, x.gross)), dtR0_(x.eps), dtR0_(x.edli), dtR0_(x.ee), dtR0_(x.epsC), dtR0_(x.er), Math.min(dim, x.ncp), 0].join('#~#'));
    tot.ee += x.ee; tot.eps += x.epsC; tot.er += x.er;
  });
  dtStatLog_(user, 'PF ECR file of ' + dtPeriodName_(String(p.period)) + ' made (' + lines.length + ' members)');
  return { fileName: 'ECR-' + p.period + '.txt', text: lines.join('\n'), count: lines.length, totals: { employee: dtR0_(tot.ee), pension: dtR0_(tot.eps), employer: dtR0_(tot.er) }, missing: missing };
}
/** stat.esi {period}: the ESI monthly contribution upload (CSV). */
function apiStatEsi_(p, user) {
  if (!dtPeriodOk_(p.period)) throw new DtError('invalid', 'Pick the month');
  var period = String(p.period), range = dtPeriodRange_(period), rows = [['IP Number', 'IP Name', 'No of Days for which wages paid', 'Total Monthly Wages', 'Reason Code for Zero workings days', 'Last Working Day']], missing = [], by = {};
  dtStatSlips_(period).forEach(function (s) {
    var d = s.data, esi = d.esi || {}; if (!esi.covered) return;
    if (!s.emp.esic_no) { missing.push(dtEmpName_(s.emp) + ' (' + s.emp.employee_code + ')'); return; }
    var x = by[s.emp.esic_no] = by[s.emp.esic_no] || { no: s.emp.esic_no, name: dtEmpName_(s.emp), days: 0, wages: 0, emp: s.emp };
    x.days += dtNum_(d.paidDays); x.wages += dtNum_(esi.base);
  });
  Object.keys(by).forEach(function (k) {
    var x = by[k], exit = dtYmd_(x.emp.exit_date), left = exit && exit >= range.from && exit <= range.to;
    rows.push([x.no, x.name, Math.round(x.days), dtR0_(x.wages), x.days ? (left ? 2 : 0) : (left ? 2 : 1), left ? Utilities.formatDate(dtYmdDate_(exit), 'Asia/Kolkata', 'dd/MM/yyyy') : '']);
  });
  dtStatLog_(user, 'ESI contribution file of ' + dtPeriodName_(period) + ' made (' + (rows.length - 1) + ' people)');
  return { fileName: 'ESI-' + period + '.csv', csv: dtStatCsv_(rows), count: rows.length - 1, missing: missing };
}
/** stat.pt {period}: the professional tax register by state (CSV). */
function apiStatPt_(p, user) {
  if (!dtPeriodOk_(p.period)) throw new DtError('invalid', 'Pick the month');
  var rows = [['State', 'Employee ID', 'Name', 'Gross for professional tax', 'Professional tax']], tot = {};
  dtStatSlips_(String(p.period)).forEach(function (s) {
    var pt = s.data.pt || {}; if (!dtNum_(pt.amount)) return;
    rows.push([pt.state || '', s.emp.employee_code, dtEmpName_(s.emp), dtR0_(s.data.ptGross), dtR0_(pt.amount)]); tot[pt.state || ''] = (tot[pt.state || ''] || 0) + dtNum_(pt.amount);
  });
  dtStatLog_(user, 'Professional tax register of ' + dtPeriodName_(String(p.period)) + ' made');
  return { fileName: 'PT-' + p.period + '.csv', csv: dtStatCsv_(rows), count: rows.length - 1, totals: tot };
}
/** stat.tds {year, quarter}: salary TDS of a quarter per employee and month, for the Form 138 statement (CSV). PAN in full needs the right to see it. */
function apiStatTds_(p, user) {
  var y = Number(p.year), q = Number(p.quarter); if (!(y > 2000) || [1, 2, 3, 4].indexOf(q) < 0) throw new DtError('invalid', 'Pick the year and quarter');
  var months = [[4, 5, 6], [7, 8, 9], [10, 11, 12], [1, 2, 3]][q - 1].map(function (m) { return (m <= 3 ? y + 1 : y) + '-' + (m < 10 ? '0' : '') + m; });
  var full = user.can('mdm.employee.view_sensitive'), rows = [['Month', 'Employee ID', 'Name', 'PAN', 'Taxable salary paid', 'TDS deducted', 'Tax regime', 'Date paid to the government', 'Challan']], tot = 0, noPan = [];
  months.forEach(function (period) {
    dtStatSlips_(period).forEach(function (s) {
      var d = s.data, tax = d.tax || {}; if (!dtNum_(d.taxable) && !dtNum_(tax.amount)) return;
      var pan = full ? dtUnseal_(s.emp.pan) : (s.emp.pan_last4 ? '******' + s.emp.pan_last4 : ''); if (!s.emp.pan_last4) noPan.push(dtEmpName_(s.emp));
      var pd = dtPayJson_(s.run.dues, {}).tds || {};
      rows.push([period, s.emp.employee_code, dtEmpName_(s.emp), pan, dtR0_(d.taxable), dtR0_(tax.amount), tax.regime || '', pd.date || '', pd.ref || '']); tot += dtNum_(tax.amount);
    });
  });
  dtStatLog_(user, 'Salary TDS of ' + y + '-' + String(y + 1).slice(2) + ' Q' + q + ' made for Form 138');
  return { fileName: 'Form138-' + y + '-Q' + q + '.csv', csv: dtStatCsv_(rows), count: rows.length - 1, total: dtR0_(tot), fullPan: full, noPan: noPan, due: ['', (y) + '-07-31', y + '-10-31', (y + 1) + '-01-31', (y + 1) + '-05-31'][q] };
}
/** stat.statement {employeeId, year}: the employee's annual salary and tax statement (the employer's working for Form 130) as a PDF. */
function apiStatStatement_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId), y = Number(p.year); if (!e || !(y > 2000)) throw new DtError('invalid', 'Pick the employee and the tax year');
  var from = y + '-04', to = (y + 1) + '-03', rows = [], tot = { gross: 0, taxable: 0, tds: 0, pf: 0, pt: 0 }, last = null, q = [0, 0, 0, 0];
  dtPayHistory_(e.id).forEach(function (h) {
    if (h.period < from || h.period > to || ['posted', 'paid'].indexOf(h.run.status) < 0) return;
    var d = h.data, tds = dtNum_((d.tax || {}).amount), m = Number(h.period.slice(5, 7)), qi = m >= 4 && m <= 6 ? 0 : m <= 9 && m >= 7 ? 1 : m >= 10 ? 2 : 3;
    rows.push([dtPeriodName_(h.period) + (h.run.run_kind !== 'regular' ? ' (' + String(h.run.run_kind).replace(/_/g, ' ') + ')' : ''), d.gross, d.taxable, (d.pf || {}).employee || 0, (d.pt || {}).amount || 0, tds]);
    tot.gross += dtNum_(d.gross); tot.taxable += dtNum_(d.taxable); tot.tds += tds; tot.pf += dtNum_((d.pf || {}).employee); tot.pt += dtNum_((d.pt || {}).amount); q[qi] += tds;
    if (d.tax && d.tax.annual !== undefined) last = d.tax;
  });
  if (!rows.length) throw new DtError('invalid', 'No posted payslips for ' + dtEmpName_(e) + ' in ' + y + '-' + String(y + 1).slice(2));
  var r = function (list) { return list.map(function (x) { return '<tr><td>' + dtHtmlEsc_(x[0]) + '</td>' + x.slice(1).map(function (v) { return '<td class="r">' + dtMoney_(v) + '</td>'; }).join('') + '</tr>'; }).join(''); };
  var t = last || {}, css = 'body{font-family:Arial,sans-serif;font-size:11px;color:#222;margin:24px}h1{font-size:16px;margin:0}h2{font-size:12px;margin:14px 0 4px}table{width:100%;border-collapse:collapse}td,th{padding:4px 6px;border-bottom:1px solid #ddd;text-align:left}.r{text-align:right}.t td{font-weight:bold;border-top:2px solid #333}.m{color:#555}';
  var html = '<html><head><meta charset="utf-8"><style>' + css + '</style></head><body><h1>' + dtHtmlEsc_(dtRecCompany_()) + '</h1><div class="m">Annual salary and tax statement · tax year ' + y + '-' + String(y + 1).slice(2) + ' (April ' + y + ' to March ' + (y + 1) + ')</div>' +
    '<h2>Employee</h2><table><tr><td>' + dtHtmlEsc_(dtEmpName_(e)) + ' (' + dtHtmlEsc_(e.employee_code) + ')</td><td>PAN ' + dtHtmlEsc_(e.pan_last4 ? '******' + e.pan_last4 : '—') + '</td></tr></table>' +
    '<h2>Month by month</h2><table><tr><th>Month</th><th class="r">Gross pay</th><th class="r">Taxable</th><th class="r">PF (yours)</th><th class="r">Professional tax</th><th class="r">TDS</th></tr>' + r(rows) +
    '<tr class="t"><td>Total</td><td class="r">' + dtMoney_(tot.gross) + '</td><td class="r">' + dtMoney_(tot.taxable) + '</td><td class="r">' + dtMoney_(tot.pf) + '</td><td class="r">' + dtMoney_(tot.pt) + '</td><td class="r">' + dtMoney_(tot.tds) + '</td></tr></table>' +
    '<h2>Tax worked out</h2><table><tr><td>Regime</td><td class="r">' + dtHtmlEsc_(t.regime === 'old' ? 'Old' : 'New') + '</td></tr><tr><td>Income from salary (projected for the year)</td><td class="r">' + dtMoney_(t.projected) + '</td></tr>' +
    '<tr><td>Less: standard deduction and deductions allowed</td><td class="r">' + dtMoney_(t.deductions) + '</td></tr><tr><td>Taxable income</td><td class="r">' + dtMoney_(t.taxable) + '</td></tr>' +
    '<tr><td>Tax on it</td><td class="r">' + dtMoney_(t.slabTax) + '</td></tr><tr><td>Less: rebate</td><td class="r">' + dtMoney_(t.rebate) + '</td></tr>' + (t.surcharge ? '<tr><td>Surcharge</td><td class="r">' + dtMoney_(t.surcharge) + '</td></tr>' : '') + '<tr><td>Health and education cess</td><td class="r">' + dtMoney_(t.cess) + '</td></tr>' + (t.relief ? '<tr><td>Less: relief for salary of earlier years (section 157)</td><td class="r">' + dtMoney_(t.relief) + '</td></tr>' : '') +
    '<tr class="t"><td>Tax for the year</td><td class="r">' + dtMoney_(t.annual) + '</td></tr><tr><td>Tax deducted by an earlier employer</td><td class="r">' + dtMoney_(t.prevEmployer) + '</td></tr></table>' +
    '<h2>Tax deducted by quarter</h2><table><tr><td>April–June</td><td class="r">' + dtMoney_(q[0]) + '</td></tr><tr><td>July–September</td><td class="r">' + dtMoney_(q[1]) + '</td></tr><tr><td>October–December</td><td class="r">' + dtMoney_(q[2]) + '</td></tr><tr><td>January–March</td><td class="r">' + dtMoney_(q[3]) + '</td></tr></table>' +
    '<div class="m">The certificate of tax deducted is Form 130 (Form 16 before April 2026). Its Part A is downloaded from TRACES once the quarterly statements in Form 138 are processed; this statement is the employer\'s working for Parts B and C.</div></body></html>';
  var name = e.employee_code + ' tax statement ' + y + '-' + String(y + 1).slice(2) + '.pdf', blob = Utilities.newBlob(html, 'text/html', name.replace('.pdf', '.html')).getAs('application/pdf'); blob.setName(name);
  var file = dtEmpFolder_(e).createFile(blob);
  Tx.run('statutory_statement', user, function (tx) { tx.log('mdm.employee', e.id, 'export', 'Annual salary and tax statement ' + y + '-' + String(y + 1).slice(2) + ' made'); });
  return { name: file.getName(), dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(file.getBlob().getBytes()), totals: { gross: dtR0_(tot.gross), taxable: dtR0_(tot.taxable), tds: dtR0_(tot.tds) } };
}
/** stat.fileSave {period, kind, filedOn, reference, amount, note}: a filing done on the government portal, recorded. */
function apiStatFileSave_(p, user) {
  var errs = [], on = dtDateIn_(p.filedOn), kinds = dtChoices_('hr.statutory_filing', 'kind');
  if (!dtPeriodOk_(p.period)) errs.push({ field: 'period', message: 'Pick the month' });
  if (kinds.indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick what was filed' });
  if (!on || on === 'bad') errs.push({ field: 'filedOn', message: 'Pick the date' });
  if (!String(p.reference || '').trim()) errs.push({ field: 'reference', message: 'The acknowledgement or reference number' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (Store.find('hr.statutory_filing', function (f) { return !f.deleted_at && String(f.period) === p.period && f.kind === p.kind && dtNameIs_(f.reference, String(p.reference).trim()); }).length) throw new DtError('invalid', 'Already recorded');
  Tx.run('statutory_filing', user, function (tx) {
    var f = tx.insert('hr.statutory_filing', { period: p.period, kind: p.kind, filed_on: on, reference: String(p.reference).trim(), amount: p.amount === '' || p.amount === undefined ? '' : dtR2_(Number(p.amount)), note: String(p.note || '').trim(), filed_by: user.id });
    tx.log('hr.statutory_filing', f.id, 'insert', String(p.kind).replace(/_/g, ' ') + ' of ' + dtPeriodName_(p.period) + ' filed: ' + p.reference);
  });
  return apiStatHome_({ period: p.period }, user);
}

/* ---------------------------------------------------------------- bonus */
function dtStatBonusRows_(user, year) {
  var out = [];
  Store.find('mdm.employee', function (e) { return !e.deleted_at; }).forEach(function (e) {
    var exit = dtYmd_(e.exit_date); if (exit && exit < year + '-04-01') return;
    var sep = Store.find('hr.separation', function (s) { return s.employee_id === e.id && dtBool_(s.misconduct) && ['approved', 'settled'].indexOf(s.status) >= 0; })[0];
    var inFf = Store.find('hr.payroll_run', function (r) { return r.run_kind === 'full_and_final' && r.employee_id === e.id && ['posted', 'paid'].indexOf(r.status) >= 0; }).some(function (r) {
      return Store.find('hr.payslip', function (s) { return s.payroll_run_id === r.id && s.status === 'authorised'; }).some(function (s) { var ff = dtPaySealed_(s.data, {}).ff || {}; return ff.bonus && dtNum_(ff.bonus.year) === year && dtNum_(ff.bonus.amount) > 0; });
    });
    var b = dtBonusFor_(user, e, year, null);
    if (!b.months.length) return;
    out.push({ emp: e, bonus: b, skip: sep ? 'Dismissed for misconduct: forfeited' : inFf ? 'Paid in the full and final settlement' : !b.eligible ? (b.days < dtExitNum_(user, 'pay.bonus_min_days', 30) ? 'Worked fewer than ' + dtExitNum_(user, 'pay.bonus_min_days', 30) + ' days' : 'Wages above the limit every month') : '' });
  });
  return out;
}
/** stat.bonusPreview {year, pct}: who gets how much. */
function apiStatBonusPreview_(p, user) {
  var y = Number(p.year), pct = Number(p.pct || dtSetting_(user, 'pay.bonus_pct', '8.33')); if (!(y > 2000)) throw new DtError('invalid', 'Pick the year');
  var rows = dtStatBonusRows_(user, y).map(function (r) { var amt = r.skip ? 0 : dtR0_(r.bonus.base * pct / 100); return { employeeId: r.emp.id, name: dtEmpName_(r.emp), code: r.emp.employee_code, days: r.bonus.days, base: r.bonus.base, amount: amt, skip: r.skip }; });
  var tot = 0; rows.forEach(function (r) { tot += r.amount; });
  var run = Store.find('hr.payroll_run', function (r) { return r.run_kind === 'bonus' && dtNum_(r.bonus_year) === y && r.status !== 'cancelled'; })[0];
  return { year: y, pct: pct, rows: rows, total: dtR0_(tot), due: (y + 1) + '-11-30', run: run ? dtPayRunOut_(run) : null, applies: dtSetting_(user, 'pay.bonus_applies', 'no') === 'yes' };
}
/** stat.bonusCalc {year, pct}: the bonus as a payroll run of kind bonus, in the current month; it then goes the usual way to payment. */
function apiStatBonusCalc_(p, user) {
  var y = Number(p.year), pct = Number(p.pct), today = dtIstYmd_(dtAttNow_());
  if (dtSetting_(user, 'pay.bonus_applies', 'no') !== 'yes') throw new DtError('invalid', 'Statutory bonus is switched off for this company (Settings › Payroll: bonus applies)');
  if (!(y > 2000)) throw new DtError('invalid', 'invalid', [{ field: 'year', message: 'Pick the year' }]);
  if (!(pct >= 8.33 && pct <= 20)) throw new DtError('invalid', 'invalid', [{ field: 'pct', message: 'Between 8.33 and 20' }]);
  var run = Store.find('hr.payroll_run', function (r) { return r.run_kind === 'bonus' && dtNum_(r.bonus_year) === y && r.status !== 'cancelled'; })[0];
  if (run && run.status !== 'calculated') throw new DtError('invalid', 'The bonus of ' + y + '-' + String(y + 1).slice(2) + ' is ' + dtWordOf_(run.status));
  var rows = dtStatBonusRows_(user, y).filter(function (r) { return !r.skip; });
  if (!rows.length) throw new DtError('invalid', 'Nobody is due a bonus for ' + y + '-' + String(y + 1).slice(2));
  var period = today.slice(0, 7), checks = [], tot = 0, saved;
  if (today < (y + 1) + '-04-01') checks.push({ message: 'The accounting year has not ended: months still to come are not counted' });
  checks.push({ message: 'Income tax on the bonus is taken in the next monthly payrolls, which count it in the year\'s income' });
  var data = rows.map(function (r) {
    var amt = dtR0_(r.bonus.base * pct / 100); tot += amt;
    r.bonus.pct = pct; r.bonus.amount = amt;
    return { emp: r.emp, d: { period: period, kind: 'bonus', emp: dtPayEmpInfo_(r.emp), bonus: r.bonus, earnings: [{ code: 'BONUS', name: 'Statutory bonus ' + y + '-' + String(y + 1).slice(2) + ' (' + pct + '%)', monthly: 0, amount: amt, extra: 'ledger.bonus' }],
      gross: amt, taxable: amt, ptGross: 0, wages: { codeWages: 0 }, paidDays: 0, lopDays: 0, basisDays: 0, dim: dtPeriodRange_(period).dim, pf: {}, esi: {}, pt: { amount: 0 }, tax: { amount: 0, regime: '' },
      loans: [], facilities: [], deductions: [], totalDeductions: 0, net: amt, employer: { total: 0 }, warnings: r.bonus.warnings } };
  });
  Tx.run('bonus_calc', user, function (tx) {
    var vals = { period: period, run_kind: 'bonus', bonus_year: y, bonus_pct: pct, employee_count: data.length, gross_total: dtR2_(tot), deduction_total: 0, net_total: dtR2_(tot), employer_total: 0,
      checks: JSON.stringify(checks), prepared_by: user.id, prepared_at: dtAttNow_(), approved_by: '', approved_at: '', authorised_by: '', authorised_at: '', pay_due_on: dtYmdDate_((y + 1) + '-11-30'), status: 'calculated' };
    if (run) { tx.update('hr.payroll_run', run.id, vals); saved = run; } else saved = tx.insert('hr.payroll_run', vals);
    var old = {}; Store.find('hr.payslip', function (s) { return s.payroll_run_id === saved.id; }).forEach(function (s) { old[s.employee_id] = s; });
    data.forEach(function (x) {
      var row = { payroll_run_id: saved.id, employee_id: x.emp.id, period: period, data: Crypto.enc(JSON.stringify(x.d)), esi_covered: false, file_ref: '', status: 'calculated' };
      if (old[x.emp.id]) { tx.update('hr.payslip', old[x.emp.id].id, row); delete old[x.emp.id]; } else tx.insert('hr.payslip', row);
    });
    Object.keys(old).forEach(function (k) { tx.update('hr.payslip', old[k].id, { status: 'cancelled' }); });
    tx.log('hr.payroll_run', saved.id, 'update', 'Bonus ' + y + '-' + String(y + 1).slice(2) + ' at ' + pct + '% worked out for ' + data.length + ' people');
  });
  return apiPayRun_({ id: saved.id }, user);
}
