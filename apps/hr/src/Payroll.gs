/**
 * Drop 8.3: payroll, rebuilt from the HRMS (ATT project: PayrollEngine, OvertimeLogic, FinancialAccounts, CafeteriaAndUniform, PayslipPdf)
 * on the DigiTrans core, and brought up to the law as it stands on 15 Nov 2026.
 *
 * Inputs are records, never typed totals: the approved salary in force each day (hr.salary_structure, sealed), attendance and leave
 * for unpaid days and late marks, approved overtime, loan and advance instalments, canteen and other facility charges, leave encashed,
 * suspension (subsistence allowance) and arrears of a salary revised back into a month already paid.
 *
 * Statutory figures come from dated rows (mdm.statutory_rate) and settings, so a notification is a new row, not a code change:
 *  - Wages under the Labour Codes (in force 21 Nov 2025): components marked in_wages; when the rest is more than half of all pay, the excess
 *    counts as wages (the 50% rule). Overtime, leave encashment and arrears of excluded allowances stay outside.
 *  - PF: 12 % + 12 % on wages up to the ceiling (₹15,000; ₹25,000 from 17 Sep 2026; a month that straddles a change uses the days on each),
 *    or on full wages by joint option; pension 8.33 % of wages up to the ceiling for members below 58; EDLI 0.5 %; admin 0.5 %.
 *  - ESI: 0.75 % + 3.25 % (each rounded up to the rupee) for people whose wages are within ₹21,000 at the start of the contribution period
 *    (April–September, October–March); they stay covered to the end of the period. No employee share at an average wage of ₹176 a day or less.
 *    The base is the Code's wages (setting pay.esi_base = code_wages) or gross pay with overtime (gross).
 *  - Professional tax by the state of the person's work site (else branch, else company): Kerala is half-yearly, so the half-year's tax is
 *    worked out on the half-year's projected income and spread over its months.
 *  - TDS on salary (section 392 of the Income-tax Act, 2025; section 192 before April 2026): projected taxable salary for the tax year (April–
 *    March) less the standard deduction (and, in the old regime, verified deductions and HRA exemption), slab tax, rebate with marginal relief
 *    in the new regime, cess; what is left after tax already deducted is spread over the months left. Surcharge above ₹50 lakh and relief for arrears: Drop 12.5.
 *
 * A run goes: calculated (HR or payroll) → approved (someone else: Accounts Manager, GM or owner) → payslips released (HR) → posted to the
 * accounts (one journal) → paid (the salary transfer, with a bank file). Statutory dues are paid from the run. Nobody approves their own pay:
 * a payslip of the approver is refused at approval.
 */
var PAY_ACTIONS = {
  'pay.home': { fn: function (p, u) { return apiPayHome_(p, u); }, any: ['hr.payroll_run.view', 'fin.stock_nrv.view', 'fin.stock_nrv.create', 'fin.stock_nrv.post'] },   // HR app (call 4): the provision holders open the tile too
  'pay.calc': { fn: function (p, u) { return apiPayCalc_(p, u); }, p: 'hr.payroll_run.create' },
  'pay.run': { fn: function (p, u) { return apiPayRun_(p, u); }, any: ['hr.payroll_run.view'] },
  'pay.slip': { fn: function (p, u) { return apiPaySlip_(p, u); }, self: true },
  'pay.approve': { fn: function (p, u) { return apiPayApprove_(p, u); }, p: 'hr.payroll_run.approve' },
  'pay.authorise': { fn: function (p, u) { return apiPayAuthorise_(p, u); }, p: 'hr.payroll_run.authorise' },
  'pay.post': { fn: function (p, u) { return apiPayPost_(p, u); }, p: 'hr.payroll_run.post' },
  'pay.bankFile': { fn: function (p, u) { return apiPayBankFile_(p, u); }, p: 'hr.payroll_run.post' },
  'pay.markPaid': { fn: function (p, u) { return apiPayMarkPaid_(p, u); }, p: 'hr.payroll_run.post' },
  'pay.payDues': { fn: function (p, u) { return apiPayDues_(p, u); }, p: 'hr.payroll_run.post' },
  'pay.cancel': { fn: function (p, u) { return apiPayCancel_(p, u); }, p: 'hr.payroll_run.create' },
  'pay.mine': { fn: function (p, u) { return apiPayMine_(p, u); }, self: true },
  'pay.pdf': { fn: function (p, u) { return apiPayPdf_(p, u); }, self: true },
  'pay.salaries': { fn: function (p, u) { return apiPaySalaries_(p, u); }, any: ['hr.salary_structure.view'] },
  'pay.salarySave': { fn: function (p, u) { return apiPaySalarySave_(p, u); }, any: ['hr.salary_structure.create', 'hr.salary_structure.edit'] },
  'pay.salaryDecide': { fn: function (p, u) { return apiPaySalaryDecide_(p, u); }, p: 'hr.salary_structure.approve' },
  'pay.setup': { fn: function (p, u) { return apiPaySetup_(p, u); }, any: ['mdm.salary_component.view', 'mdm.statutory_rate.view'] },
  'pay.componentSave': { fn: function (p, u) { return apiPayComponentSave_(p, u); }, any: ['mdm.salary_component.create', 'mdm.salary_component.edit'] },
  'pay.rateSave': { fn: function (p, u) { return apiPayRateSave_(p, u); }, any: ['mdm.statutory_rate.create', 'mdm.statutory_rate.edit'] },
  'pay.taxSave': { fn: function (p, u) { return apiPayTaxSave_(p, u); }, self: true },
  'pay.taxList': { fn: function (p, u) { return apiPayTaxList_(p, u); }, p: 'hr.tax_declaration.verify' },
  'pay.taxVerify': { fn: function (p, u) { return apiPayTaxVerify_(p, u); }, p: 'hr.tax_declaration.verify' },
  'pay.banks': { fn: function (p, u) { return dtPayBanks_(u); }, any: ['hr.payroll_run.post', 'hr.employee_account.pay'] }
};

/* ---------------------------------------------------------------- small helpers */
function dtR2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function dtR0_(n) { return Math.round(Number(n) || 0); }
function dtPeriodOk_(s) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s || '')); }
function dtPeriodRange_(period) {
  var y = Number(period.slice(0, 4)), m = Number(period.slice(5, 7)), dim = new Date(y, m, 0).getDate();
  return { from: period + '-01', to: period + '-' + (dim < 10 ? '0' : '') + dim, dim: dim, y: y, m: m };
}
function dtPeriodAdd_(period, n) { var y = Number(period.slice(0, 4)), m = Number(period.slice(5, 7)) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12 + 1; return y + '-' + (m < 10 ? '0' : '') + m; }
function dtPeriodName_(period) { var r = dtPeriodRange_(period); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][r.m - 1] + ' ' + r.y; }
/** The tax year (April–March) a period falls in: 2026 = April 2026 to March 2027. */
function dtTaxYear_(period) { var y = Number(period.slice(0, 4)), m = Number(period.slice(5, 7)); return m >= 4 ? y : y - 1; }
function dtPayJson_(v, dflt) { if (!v) return dflt; try { return JSON.parse(v); } catch (e) { return dflt; } }
function dtPaySealed_(v, dflt) { var s = dtUnseal_(v); return s ? dtPayJson_(s, dflt) : dflt; }
function dtPayNum_(user, key, dflt) { var v = Number(dtSetting_(user, key, String(dflt))); return isNaN(v) ? dflt : v; }
function dtPayUserCtx_(user) { return user && user.companyId ? user : { companyId: dtCompanyNow_().id || '' }; }
function dtPayComponents_(all) { return Store.find('mdm.salary_component', function (c) { return all || c.status === 'active'; }).sort(function (a, b) { return dtNum_(a.sort_order) - dtNum_(b.sort_order); }); }

/* ---------------------------------------------------------------- statutory rates */
function dtRateRows_(scheme, ymd, state) {
  return Store.find('mdm.statutory_rate', function (r) {
    if (r.status !== 'active' || r.scheme !== scheme || dtYmd_(r.valid_from) > ymd || (r.valid_to && dtYmd_(r.valid_to) < ymd)) return false;
    return state === undefined ? !r.state_code : String(r.state_code || '') === String(state || '');
  }).sort(function (a, b) { return dtNum_(a.slab_from) - dtNum_(b.slab_from); });
}
function dtRate_(scheme, ymd) { var r = dtRateRows_(scheme, ymd)[0]; return r ? { rate: dtNum_(r.rate), ceiling: r.wage_ceiling === '' ? 0 : dtNum_(r.wage_ceiling), row: r } : null; }
/** The wage ceiling of a scheme for a month, weighted by the days each ceiling was in force (PF rose from ₹15,000 to ₹25,000 on 17 Sep 2026). */
function dtRateCeiling_(scheme, range) {
  var sum = 0, n = 0;
  for (var d = range.from; d <= range.to; d = dtYmdAdd_(d, 1)) { var r = dtRate_(scheme, d); if (r) { sum += r.ceiling; n++; } }
  return n ? dtR2_(sum / n) : 0;
}
/** Tax on an income by slabs (income above slab_from up to slab_to at the slab's rate). */
function dtSlabTax_(rows, income) {
  var tax = 0;
  rows.forEach(function (r) { var lo = dtNum_(r.slab_from), hi = r.slab_to === '' ? Infinity : dtNum_(r.slab_to); if (income > lo) tax += (Math.min(income, hi) - lo) * dtNum_(r.rate) / 100; });
  return tax;
}
/** Professional tax for an income from a state's slabs (fixed amount of the slab the income falls in). */
function dtPtSlab_(rows, income) {
  var hit = rows.filter(function (r) { return income >= dtNum_(r.slab_from) && (r.slab_to === '' || income <= dtNum_(r.slab_to)); })[0];
  return hit ? dtNum_(hit.fixed_amount) : 0;
}
/** Annual income tax on taxable income: slabs, rebate (new regime: marginal relief just above the limit), cess. */
function dtIncomeTax_(user, taxable, regime, ymd) {
  var rows = dtRateRows_(regime === 'old' ? 'tax_old' : 'tax_new', ymd), tax = dtSlabTax_(rows, taxable);
  var lim = dtPayNum_(user, regime === 'old' ? 'pay.rebate_old_limit' : 'pay.rebate_new_limit', regime === 'old' ? 500000 : 1200000);
  var max = dtPayNum_(user, regime === 'old' ? 'pay.rebate_old_max' : 'pay.rebate_new_max', regime === 'old' ? 12500 : 60000), rebate = 0;
  if (regime !== 'old' && ymd < '2025-04-01') { lim = 700000; max = 25000; }   // Drop 12.5: the rebate of 2023-24 and 2024-25, for arrears of those years
  if (taxable <= lim) rebate = Math.min(tax, max);
  else if (regime !== 'old' && tax > taxable - lim) rebate = tax - (taxable - lim);   // marginal relief: never more tax than the income above the limit
  var sur = dtSurcharge_(function (x) { return dtSlabTax_(rows, x); }, taxable, regime);
  var net = Math.max(0, tax - rebate) + sur, cess = net * dtPayNum_(user, 'pay.cess_pct', 4) / 100;
  return { slabTax: dtR0_(tax), rebate: dtR0_(rebate), surcharge: dtR0_(sur), cess: dtR0_(cess), total: dtR0_(net + cess), rows: rows.length };
}
/** Drop 12.5: surcharge on income tax [above, % new regime, % old regime]. */
var PAY_SURCHARGE_ = [[5000000, 10, 10], [10000000, 15, 15], [20000000, 25, 25], [50000000, 25, 37]];
/** The surcharge, with marginal relief: tax and surcharge never grow by more than the income above the limit. */
function dtSurcharge_(taxOf, income, regime) {
  var k = regime === 'old' ? 2 : 1, i = -1; PAY_SURCHARGE_.forEach(function (t, j) { if (income > t[0]) i = j; }); if (i < 0) return 0;
  var tax = taxOf(income), at = PAY_SURCHARGE_[i][0], cap = taxOf(at) * (1 + (i ? PAY_SURCHARGE_[i - 1][k] : 0) / 100) + (income - at);
  return Math.max(0, Math.min(tax * PAY_SURCHARGE_[i][k] / 100, cap - tax));
}
/**
 * Drop 12.5: relief for salary of earlier years paid now (section 157 of the Income-tax Act 2025, section 89 before; Form 39, Form 10E before),
 * from a verified declaration: detail.relief [{year, taxable, regime, amount}]. The tax the arrears add this year, less the tax they would have
 * added in the years they belong to; never below 0. A year whose slabs are not kept gives no relief (missing).
 */
function dtTaxRelief_(user, decl, taxable, regime, ymd) {
  var out = { amount: 0, arrears: 0, missing: [] }; if (!decl || decl.status !== 'verified') return out;
  var rows = (dtPayJson_(decl.detail, {}).relief || []).filter(function (x) { return dtNum_(x.amount) > 0 && dtNum_(x.year) < dtNum_(decl.tax_year); }), then = 0; if (!rows.length) return out;
  rows.forEach(function (x) {
    var d = (dtNum_(x.year) + 1) + '-03-31', rg = x.regime === 'old' ? 'old' : 'new', a = dtIncomeTax_(user, dtNum_(x.taxable), rg, d), b = dtIncomeTax_(user, dtNum_(x.taxable) + dtNum_(x.amount), rg, d);
    if (!a.rows) { out.missing.push(x.year + '-' + String(dtNum_(x.year) + 1).slice(2)); return; }
    out.arrears += dtNum_(x.amount); then += b.total - a.total;
  });
  if (out.missing.length) { out.arrears = 0; return out; }
  out.amount = Math.max(0, dtR0_(dtIncomeTax_(user, taxable, regime, ymd).total - dtIncomeTax_(user, Math.max(0, taxable - out.arrears), regime, ymd).total - then));
  return out;
}

/* ---------------------------------------------------------------- the person */
function dtPayState_(emp) {
  var site = emp.work_site_id ? Store.get('mdm.work_site', emp.work_site_id) : null;
  if (site && site.state_code) return String(site.state_code);
  var pos = Store.get('mdm.position', emp.position_id), br = pos && pos.branch_id ? Store.get('mdm.branch', pos.branch_id) : null;
  if (br && br.state_code) return String(br.state_code);
  var co = Store.get('mdm.company', emp.company_id) || Store.all('mdm.company')[0] || {};
  return String(co.state_code || '');
}
function dtPayEmpInfo_(emp) {
  var pos = Store.get('mdm.position', emp.position_id), des = pos ? Store.get('mdm.designation', pos.designation_id) : null, dept = des ? Store.find('mdm.department', function (d) { return d.code === des.department_code; })[0] : null;
  return { id: emp.id, code: emp.employee_code, name: dtEmpName_(emp), designation: des ? des.title : '', department: dept ? dept.name : (des ? des.department_code : ''),
    join: dtYmd_(emp.join_date), exit: dtYmd_(emp.exit_date), uan: emp.uan || '', esic: emp.esic_no || '', pan: emp.pan_last4 ? '******' + emp.pan_last4 : '',
    bank: emp.bank_last4 ? 'xxxx' + emp.bank_last4 : '', ifsc: emp.bank_ifsc || '' };
}
function dtPayAge_(emp, ymd) { var dob = dtUnseal_(emp.date_of_birth); if (!dob) return null; var a = dtYmdDate_(dob), b = dtYmdDate_(ymd); var y = b.getFullYear() - a.getFullYear(); if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) y--; return y; }
/** Approved salaries of a person, oldest first, with their components unsealed. pre (Task 8: 16.08): {empId: [salary rows]} read once. */
function dtPaySalaries_(empId, withPending, pre) {
  return (pre ? (pre[empId] || []).filter(function (s) { return s.status === 'approved' || (withPending && s.status === 'pending'); }) : Store.find('hr.salary_structure', function (s) { return s.employee_id === empId && (s.status === 'approved' || (withPending && s.status === 'pending')); }))
    .sort(function (a, b) { return dtYmd_(a.effective_from) < dtYmd_(b.effective_from) ? -1 : dtYmd_(a.effective_from) > dtYmd_(b.effective_from) ? 1 : (new Date(a.created_at) - new Date(b.created_at)); })
    .map(function (s) { return { row: s, id: s.id, from: dtYmd_(s.effective_from), comp: dtPaySealed_(s.components, {}) }; });
}
function dtPaySalaryOn_(sals, ymd) { var hit = null; sals.forEach(function (s) { if (s.from <= ymd) hit = s; }); return hit; }
/** The overtime rate of an hour before the multiplier, and the multiplier: the components in the overtime rate ÷ (26 days on calendar
 *  pay, else the pay-day basis) ÷ the rule's daily hours; at least twice (Task 8: 16.08 uses it for overtime not yet paid). */
function dtPayOtRate_(rule, B, otRateBase) {
  var workDays = (rule.pay_days_basis || 'calendar') === 'calendar' ? 26 : B, dailyH = dtNum_(rule.daily_hours) || 8, mult = Math.max(2, dtNum_(rule.ot_rate_multiplier) || 2);
  return { rate: dtR2_(otRateBase / (workDays * dailyH)), mult: mult };
}
function dtPayGross_(comp) { var t = 0; for (var k in comp) t += dtNum_(comp[k]); return dtR2_(t); }

/* ---------------------------------------------------------------- earlier payslips */
/** The person's payslips of non-cancelled runs, with their data unsealed (latest run per period). */
function dtPayHistory_(empId, exceptRunId) {
  var runs = {}; Store.find('hr.payroll_run', function (r) { return r.status !== 'cancelled'; }).forEach(function (r) { runs[r.id] = r; });
  return Store.find('hr.payslip', function (s) { return s.employee_id === empId && s.status !== 'cancelled' && runs[s.payroll_run_id] && s.payroll_run_id !== exceptRunId; })
    .map(function (s) { return { row: s, run: runs[s.payroll_run_id], period: String(s.period), data: dtPaySealed_(s.data, {}) }; })
    .sort(function (a, b) { return a.period < b.period ? -1 : 1; });
}

/**
 * Work out one person's payslip for a period. ctx: {user, period, range, runId, attByEmp, today}. Returns the payslip data, or null when the
 * person was not employed in the period.
 */
function dtPayCalc_(emp, ctx) {
  var user = ctx.user, range = ctx.range, period = ctx.period, warnings = [];
  var join = dtYmd_(emp.join_date), exit = dtYmd_(emp.exit_date);
  if ((join && join > range.to) || (exit && exit < range.from)) return null;
  var rule = dtWorkRule_(emp) || {}, basis = rule.pay_days_basis || 'calendar', sals = dtPaySalaries_(emp.id);
  var pend = Store.find('hr.salary_structure', function (s) { return s.employee_id === emp.id && s.status === 'pending' && dtYmd_(s.effective_from) <= range.to; });
  if (pend.length) warnings.push('A salary change waits for approval; it is not used until approved');
  var latest = dtPaySalaryOn_(sals, range.to);
  var B = basis === 'fixed_26' ? 26 : basis === 'agreed_days' ? (dtNum_(latest && latest.row.agreed_days) || 26) : range.dim;
  var comps = dtPayComponents_(true), compBy = {}; comps.forEach(function (c) { compBy[c.code] = c; });
  var att = ctx.attByEmp[emp.id] || {}, today = ctx.today, tracked = emp.attendance_mode !== 'not_tracked';
  var suspFrom = emp.suspended_from ? dtYmd_(emp.suspended_from) : '', suspTo = emp.suspended_to ? dtYmd_(emp.suspended_to) : '';
  var firstPct = dtPayNum_(user, 'pay.subsistence_first_pct', 50), afterPct = dtPayNum_(user, 'pay.subsistence_after_pct', 75), switchDays = dtPayNum_(user, 'pay.subsistence_switch_days', 90);
  var employed = 0, salDays = 0, noSal = 0, lop = 0, susp = 0, suspPct = 0, lateMarks = 0, onPremises = 0, missing = 0, future = 0, sumComp = {}, usedSal = {};
  for (var d = range.from; d <= range.to; d = dtYmdAdd_(d, 1)) {
    if ((join && d < join) || (exit && d > exit)) continue;
    employed++;
    var s = dtPaySalaryOn_(sals, d);
    if (!s) { noSal++; continue; }
    salDays++; usedSal[s.id] = true;
    for (var k in s.comp) sumComp[k] = (sumComp[k] || 0) + dtNum_(s.comp[k]);
    if (suspFrom && d >= suspFrom && (!suspTo || d <= suspTo)) { susp++; var since = Math.round((dtYmdDate_(d) - dtYmdDate_(suspFrom)) / 864e5); suspPct += (since < switchDays ? firstPct : afterPct) / 100; continue; }
    var row = att[d] || null, plan = null;
    if (row) {
      var st = row.status;
      if (st === 'absent') lop += 1;
      else if (st === 'half_day') { plan = dtAttPlan_(emp, d); lop += plan.leave && plan.leave.half && plan.leave.paid ? 0 : 0.5; }
      else if (st === 'leave') { plan = plan || dtAttPlan_(emp, d); if (plan.leave && !plan.leave.paid) lop += dtNum_(row.leave_days) === 0.5 ? 0.5 : 1; }
      if (dtNum_(row.late_minutes) > 0 && ['present', 'half_day', 'wfh'].indexOf(st) >= 0) lateMarks++;
      if (st === 'present' || st === 'half_day') onPremises++;
    } else {
      plan = dtAttPlan_(emp, d);
      if (plan.kind === 'leave') { if (plan.leave && !plan.leave.paid) lop += 1; }
      else if (plan.kind === 'work') {
        if (plan.leave && plan.leave.half && !plan.leave.paid) lop += 0.5;
        if (d > today) future++; else if (tracked) missing++;
      }
    }
  }
  if (!employed) return null;
  if (!salDays) warnings.push('No approved salary for the month');
  else if (noSal) warnings.push(noSal + ' day(s) without an approved salary are unpaid');
  if (missing) warnings.push(missing + ' working day(s) without attendance were paid as worked');
  if (future) warnings.push('The month has not ended: ' + future + ' day(s) still to come are paid as worked');
  var M = {}; for (var k2 in sumComp) M[k2] = salDays ? sumComp[k2] / salDays : 0;   // average monthly amount over the days paid on a salary
  var free = dtNum_(rule.free_late_marks), pen = dtNum_(rule.late_penalty_days), lateDays = pen > 0 ? Math.max(0, lateMarks - free) * pen : 0;
  // days paid, counted on the pay-day basis: calendar days in the month, a fixed 26, or the agreed days
  var salBasis = salDays * B / range.dim, suspBasis = susp * B / range.dim;
  var paidDays = Math.max(0, dtR2_(salBasis - suspBasis - lop - lateDays));
  if (salBasis - suspBasis - lop - lateDays < 0) warnings.push('Unpaid days are more than the days in the month');
  var earnings = [], gross = 0, inWages = 0, excl = 0, taxable = 0, otRateBase = 0;
  comps.forEach(function (c) {
    var monthly = dtR2_(M[c.code] || 0); if (!monthly) return;
    var amt = dtR0_(dtBool_(c.prorate) ? monthly * paidDays / B : monthly * (salBasis - suspBasis) / B);
    earnings.push({ code: c.code, name: c.name, monthly: monthly, amount: amt });
    gross += amt; if (dtBool_(c.in_wages)) inWages += amt; else excl += amt;
    if (dtBool_(c.taxable)) taxable += amt;
    if (dtBool_(c.in_ot_rate)) otRateBase += monthly;
  });
  Object.keys(M).forEach(function (k) { if (!compBy[k] && M[k]) warnings.push('Salary component ' + k + ' is not in the component list; not paid'); });
  // subsistence allowance during suspension
  var monthlyAll = 0; comps.forEach(function (c) { monthlyAll += M[c.code] || 0; });
  var subsistence = susp ? dtR0_(monthlyAll * suspPct / range.dim) : 0;
  // kept outside PF and ESI wages, as the HRMS did pending advice: it is paid for a period of no work
  if (subsistence) { gross += subsistence; taxable += subsistence; warnings.push('Suspended ' + susp + ' day(s): subsistence allowance paid, kept outside PF and ESI wages (check with your CA)'); }
  // overtime: approved records of the month not paid in another run
  var otRecs = Store.find('hr.overtime_record', function (o) { return o.employee_id === emp.id && o.status === 'approved' && String(dtYmd_(o.ot_date)).slice(0, 7) === period && (!o.payslip_id || ctx.ownSlips[o.payslip_id]); });
  var otHours = 0; otRecs.forEach(function (o) { otHours += dtNum_(o.hours); });
  var otR = dtPayOtRate_(rule, B, otRateBase), otRate = otR.rate, mult = otR.mult, otAmt = dtR0_(otHours * otRate * mult);
  if (otRecs.length && !otRateBase) warnings.push('Overtime hours but no salary component in the overtime rate');
  var pendOt = Store.find('hr.overtime_record', function (o) { return o.employee_id === emp.id && o.status === 'pending' && String(dtYmd_(o.ot_date)).slice(0, 7) === period; }).length;
  if (pendOt) warnings.push(pendOt + ' overtime record(s) wait for countersignature and are not paid');
  // arrears: a salary approved later for a month already paid
  var hist = dtPayHistory_(emp.id, ctx.runId).filter(function (h) { return h.period < period; }), arrears = [], arrearsFor = [], paidArrears = {};
  hist.forEach(function (h) { (h.data.arrearsFor || []).forEach(function (a) { paidArrears[a.period + '|' + a.structureId] = true; }); });
  hist.filter(function (h) { return h.run.status === 'posted' || h.run.status === 'paid'; }).forEach(function (h) {
    var r2 = dtPeriodRange_(h.period), s2 = dtPaySalaryOn_(sals, r2.to);
    if (!s2 || (h.data.structureIds || []).indexOf(s2.id) >= 0 || paidArrears[h.period + '|' + s2.id]) return;
    var ratio = dtNum_(h.data.basisDays) ? dtNum_(h.data.paidDays) / dtNum_(h.data.basisDays) : 0, was = {};
    (h.data.earnings || []).forEach(function (e) { was[e.code] = dtNum_(e.amount); });
    comps.forEach(function (c) {
      var should = dtR0_(dtNum_(s2.comp[c.code]) * ratio), diff = should - (was[c.code] || 0);
      if (!diff) return;
      arrears.push({ period: h.period, code: c.code, name: c.name + ' arrears (' + dtPeriodName_(h.period) + ')', amount: diff, inWages: dtBool_(c.in_wages) });
    });
    arrearsFor.push({ period: h.period, structureId: s2.id });
  });
  var arrearsAmt = 0; arrears.forEach(function (a) { arrearsAmt += a.amount; gross += a.amount; taxable += a.amount; if (a.inWages) inWages += a.amount; else excl += a.amount; });
  // leave encashed and not yet paid: days × wages a day
  var paidEnc = {}; hist.forEach(function (h) { ((h.data.encash || {}).ids || []).forEach(function (id) { paidEnc[id] = true; }); });
  var wagesMonthly = 0; comps.forEach(function (c) { if (dtBool_(c.in_wages)) wagesMonthly += dtNum_((latest || { comp: {} }).comp[c.code]); });
  var enc = Store.find('hr.leave_ledger', function (l) { return l.employee_id === emp.id && l.kind === 'encash' && dtYmd_(l.entry_date) <= range.to && !paidEnc[l.id]; });
  var encDays = 0; enc.forEach(function (l) { encDays += Math.abs(dtNum_(l.days)); });
  var encAmt = dtR0_(encDays * wagesMonthly / B);
  if (encAmt) { gross += encAmt; taxable += encAmt; }
  // Drop 20.7: awards to be paid with the salary: taxable, outside PF, ESI and Labour Code wages (as a bonus), on their own ledger
  var aw = typeof dtAwForPay_ === 'function' ? dtAwForPay_(emp, range.to, ctx.ownSlips || {}) : { amount: 0, ids: [] }, awAmt = dtR0_(aw.amount);
  if (awAmt) { gross += awAmt; taxable += awAmt; earnings.push({ code: 'AWARD', name: 'Awards and incentives' + (aw.titles && aw.titles.length ? ' (' + aw.titles.join(', ') + ')' : ''), monthly: 0, amount: awAmt, extra: 'ledger.staff_awards' }); }
  var otherPay = otAmt + encAmt + awAmt;   // outside wages under the Code
  // wages under the Labour Codes (the 50% rule): allowances outside wages may be at most half of all pay; the excess counts as wages
  var allPay = inWages + excl, deemed = Math.max(0, excl - allPay / 2), codeWages = dtR0_(inWages + deemed);
  // ---- PF
  var sal = latest ? latest.row : {}, pfMember = dtBool_(sal.pf_member), pf = { member: pfMember, base: 0, employee: 0, employer: 0, eps: 0, edli: 0, admin: 0, ceiling: 0 };
  if (pfMember && codeWages > 0) {
    var ceil = dtRateCeiling_('pf_employee', range), pe = dtRate_('pf_employee', range.to), pr = dtRate_('pf_employer', range.to), eps = dtRate_('eps', range.to), edli = dtRate_('edli', range.to), adm = dtRate_('pf_admin', range.to);
    var base = dtBool_(sal.pf_on_full) ? codeWages : Math.min(codeWages, ceil), capped = Math.min(codeWages, ceil || codeWages), age = dtPayAge_(emp, range.from);
    var epsOn = sal.eps_member === '' || sal.eps_member === undefined ? true : dtBool_(sal.eps_member);
    if (age !== null && age >= 58) epsOn = false;
    pf.ceiling = ceil; pf.base = dtR0_(base);
    pf.employee = dtR0_(base * (pe ? pe.rate : 12) / 100);
    var erTotal = dtR0_(base * (pr ? pr.rate : 12) / 100);
    pf.eps = epsOn ? dtR0_(capped * (eps ? eps.rate : 8.33) / 100) : 0;
    pf.employer = erTotal - pf.eps;   // the employer's share to the provident fund account, after the pension share
    pf.edli = dtR0_(capped * (edli ? edli.rate : 0.5) / 100);
    pf.admin = dtR0_(base * (adm ? adm.rate : 0.5) / 100);
    if (!emp.uan) warnings.push('PF member without a UAN');
  }
  // ---- ESI: coverage is fixed at the start of the contribution period (April–September, October–March)
  var esiMode = dtSetting_(user, 'pay.esi_base', 'code_wages'), esiBase = esiMode === 'gross' ? dtR0_(gross + otAmt) - encAmt : codeWages;
  var cpStart = range.m >= 4 && range.m <= 9 ? range.y + '-04' : (range.m >= 10 ? range.y + '-10' : (range.y - 1) + '-10');
  var esiEmp = dtRate_('esi_employee', range.to), esiEr = dtRate_('esi_employer', range.to), esiCeil = esiEmp ? esiEmp.ceiling : 21000;
  var earlier = hist.filter(function (h) { return h.period >= cpStart && h.period < period; });
  // once covered, a person stays covered to the end of the period even if wages rise; someone above the limit comes in once wages are within it
  var wasCovered = earlier.length && earlier[earlier.length - 1].data.esi && earlier[earlier.length - 1].data.esi.covered;
  var covered = !!esiEmp && esiBase > 0 && (wasCovered || esiBase <= esiCeil);
  var esi = { covered: covered, base: covered ? esiBase : 0, employee: 0, employer: 0 };
  if (covered && esiBase > 0) {
    var daily = paidDays > 0 ? esiBase / paidDays : 0;
    esi.employee = daily > 0 && daily <= 176 ? 0 : Math.ceil(esiBase * esiEmp.rate / 100);
    esi.employer = Math.ceil(esiBase * (esiEr ? esiEr.rate : 3.25) / 100);
    if (!emp.esic_no) warnings.push('Covered by ESI without an ESI number');
  }
  // ---- professional tax
  var state = dtPayState_(emp), ptRows = dtRateRows_('pt', range.to, state), pt = { state: state, amount: 0 }, ptGross = dtR0_(gross + otAmt);
  if ((sal.pt_applicable === '' || sal.pt_applicable === undefined || dtBool_(sal.pt_applicable)) && ptRows.length && ptGross > 0) {
    var per = ptRows[0].period;
    if (per === 'monthly') pt.amount = dtPtSlab_(ptRows, ptGross);
    else {
      // the half-year (April–September, October–March) or the year (April–March) the month falls in
      var len = per === 'half_yearly' ? 6 : 12, pStart;
      if (per === 'half_yearly') pStart = range.m >= 4 && range.m <= 9 ? range.y + '-04' : range.m >= 10 ? range.y + '-10' : (range.y - 1) + '-10';
      else pStart = range.m >= 4 ? range.y + '-04' : (range.y - 1) + '-04';
      var pEnd = dtPeriodAdd_(pStart, len - 1), done = 0, paidPt = 0;
      hist.forEach(function (h) { if (h.period >= pStart && h.period < period) { done += dtNum_(h.data.ptGross); paidPt += dtNum_((h.data.pt || {}).amount); } });
      var left = 0; for (var pp = dtPeriodAdd_(period, 1); pp <= pEnd; pp = dtPeriodAdd_(pp, 1)) { if (exit && pp > exit.slice(0, 7)) break; left++; }
      var projected = done + ptGross + dtR0_(monthlyAll) * left, due = dtPtSlab_(ptRows, projected);   // the months left at the regular salary
      pt.amount = Math.max(0, dtR0_((due - paidPt) / (left + 1)));
      pt.halfIncome = dtR0_(projected); pt.due = due; pt.from = pStart; pt.to = pEnd;
    }
  }
  // ---- income tax (TDS on salary)
  var ty = dtTaxYear_(period), regime = sal.tax_regime === 'old' ? 'old' : 'new';
  var decl = Store.find('hr.tax_declaration', function (t) { return t.employee_id === emp.id && dtNum_(t.tax_year) === ty; })[0] || null;
  if (decl && decl.regime) regime = decl.regime;
  var ver = decl && decl.status === 'verified';
  var tyStart = ty + '-04', tyEnd = (ty + 1) + '-03', ytdTax = 0, ytdTds = 0, ytdPt = 0;
  hist.forEach(function (h) { if (h.period >= tyStart && h.period < period) { ytdTax += dtNum_(h.data.taxable); ytdTds += dtNum_((h.data.tax || {}).amount); ytdPt += dtNum_((h.data.pt || {}).amount); } });
  var regular = 0; earnings.forEach(function (e) { var c = compBy[e.code]; if (c && dtBool_(c.taxable)) regular += dtNum_(e.monthly); });
  var monthsLeft = 0; for (var q = dtPeriodAdd_(period, 1); q <= tyEnd; q = dtPeriodAdd_(q, 1)) { if (exit && q > exit.slice(0, 7)) break; monthsLeft++; }
  var awBank = typeof dtAwBankInYear_ === 'function' ? dtR0_(dtAwBankInYear_(emp, tyStart, tyEnd)) : 0;   // Drop 20.7: awards paid by bank are salary for the year too
  var curTaxable = dtR0_(taxable + otAmt), projectedIncome = ytdTax + curTaxable + regular * monthsLeft + awBank + (ver ? dtNum_(decl.prev_employer_income) + dtNum_(decl.other_income) : 0);
  var std = dtPayNum_(user, regime === 'old' ? 'pay.std_deduction_old' : 'pay.std_deduction_new', regime === 'old' ? 50000 : 75000);
  var ded = std + (regime === 'old' ? (ver ? dtNum_(decl.deductions) + dtNum_(decl.hra_exemption) : 0) + ytdPt + pt.amount * (monthsLeft + 1) : 0);
  var taxableIncome = Math.max(0, Math.round((projectedIncome - ded) / 10) * 10), it = dtIncomeTax_(user, taxableIncome, regime, range.to);
  var rel = dtTaxRelief_(user, ver ? decl : null, taxableIncome, regime, range.to), annualTax = Math.max(0, it.total - rel.amount);
  var prevTds = ver ? dtNum_(decl.prev_employer_tds) : 0, tdsLeft = Math.max(0, annualTax - ytdTds - prevTds), tds = dtR0_(tdsLeft / (monthsLeft + 1));
  if (it.surcharge) warnings.push('Taxable income above ₹50 lakh: surcharge of ₹' + it.surcharge + ' for the year is in the TDS');
  if (rel.missing.length) warnings.push('Relief for arrears not given: no income-tax slabs for ' + rel.missing.join(', '));
  if (arrearsAmt > 0 && !rel.amount && arrears.some(function (a) { return a.period < tyStart; })) warnings.push('Arrears of an earlier year: the employee may claim relief (Form 39) in the tax declaration');
  if (!it.rows) warnings.push('No income-tax slabs for this date');
  var tax = { regime: regime, year: ty, projected: projectedIncome, deductions: ded, taxable: taxableIncome, slabTax: it.slabTax, rebate: it.rebate, surcharge: it.surcharge, cess: it.cess, relief: rel.amount, annual: annualTax,
    deductedBefore: ytdTds, prevEmployer: prevTds, monthsLeft: monthsLeft, amount: tds, declared: !!decl, verified: !!ver };
  // ---- recoveries: loan and advance instalments, facility charges; trimmed to the deductions cap
  var statutory = pf.employee + esi.employee + pt.amount + tds, capPct = dtPayNum_(user, 'pay.deduction_cap_pct', 50), grossAll = dtR0_(gross + otAmt), room = Math.max(0, grossAll * capPct / 100 - statutory);
  var loans = [], facilities = [];
  Store.find('hr.recovery_instalment', function (i) { return i.employee_id === emp.id && String(i.period) <= period && i.status === 'scheduled' && (!i.payslip_id || ctx.ownSlips[i.payslip_id]); })
    .sort(function (a, b) { return String(a.period) < String(b.period) ? -1 : 1; }).forEach(function (i) {
      var acc = Store.get('hr.employee_account', i.employee_account_id); if (!acc || acc.status !== 'running') return;
      var want = dtNum_(i.amount), take = Math.min(want, room); room -= take;
      loans.push({ accountId: acc.id, instalmentId: i.id, kind: acc.kind, purpose: acc.purpose, amount: dtR0_(take), scheduled: want, trimmed: take < want });
      if (take < want) warnings.push('Instalment of ' + acc.purpose + ' cut to ₹' + dtR0_(take) + ' to keep deductions within ' + capPct + '% of pay');
    });
  Store.find('hr.facility_subscription', function (f) { return f.employee_id === emp.id && f.status !== 'deleted' && dtYmd_(f.from_date) <= range.to && (!f.to_date || dtYmd_(f.to_date) >= range.from); }).forEach(function (f) {
    var amt = 0, days = 0;
    if (f.rate_basis === 'per_day_present') {
      var a = dtYmd_(f.from_date) > range.from ? dtYmd_(f.from_date) : range.from, b = f.to_date && dtYmd_(f.to_date) < range.to ? dtYmd_(f.to_date) : range.to;
      for (var x = a; x <= b; x = dtYmdAdd_(x, 1)) { var rr = att[x]; if (rr && (rr.status === 'present' || rr.status === 'half_day')) days++; }
      amt = days * dtNum_(f.rate);
    } else amt = dtNum_(f.rate) * (salBasis - suspBasis) / B;
    amt = dtR0_(amt); var take = Math.min(amt, room); room -= take;
    if (take < amt) warnings.push(f.facility + ' charge cut to keep deductions within ' + capPct + '% of pay');
    if (take > 0) facilities.push({ id: f.id, facility: f.facility, plan: f.plan || '', days: days, amount: dtR0_(take) });
  });
  var deductions = [];
  if (pf.employee) deductions.push({ code: 'PF', name: 'Provident fund', amount: pf.employee });
  if (esi.employee) deductions.push({ code: 'ESI', name: 'ESI', amount: esi.employee });
  if (pt.amount) deductions.push({ code: 'PT', name: 'Professional tax', amount: pt.amount });
  if (tds) deductions.push({ code: 'TDS', name: 'Income tax (TDS)', amount: tds });
  loans.forEach(function (l) { if (l.amount) deductions.push({ code: 'LOAN', name: (l.kind === 'recovery' ? 'Recovery: ' : 'Instalment: ') + l.purpose, amount: l.amount }); });
  facilities.forEach(function (f) { deductions.push({ code: 'FAC', name: f.facility.charAt(0).toUpperCase() + f.facility.slice(1) + (f.plan ? ' (' + f.plan + ')' : '') + (f.days ? ', ' + f.days + ' days' : ''), amount: f.amount }); });
  var totalDed = 0; deductions.forEach(function (x) { totalDed += x.amount; });
  // Drop 10.2.1: approved expense claims repaid with the salary, outside the pay (no tax, PF or ESI)
  var claims = typeof dtEclForPay_ === 'function' ? dtEclForPay_(emp) : { ids: [], nos: [], amount: 0 };
  var net = grossAll - totalDed + claims.amount;   // HR app: no spot or emergency purchases repaid with the salary (Purchase & Stores app)
  if (net < 0) warnings.push('Deductions are more than the pay');
  var prev = hist.filter(function (h) { return h.run.run_kind === 'regular'; }).pop();
  var vp = dtPayNum_(user, 'pay.variance_pct', 25);
  if (prev && dtNum_(prev.data.net) > 0 && Math.abs(net - dtNum_(prev.data.net)) / dtNum_(prev.data.net) * 100 > vp) warnings.push('Net pay moved more than ' + vp + '% from ' + dtPeriodName_(prev.period) + ' (₹' + dtR0_(prev.data.net) + ')');
  if (!emp.bank_account_no) warnings.push('No bank account: not in the bank file');
  if (typeof dtOnboardingOpen_ === 'function') { var onb = dtOnboardingOpen_(emp.id); if (onb) warnings.push(onb + ' required joining task(s) still open (Recruitment)'); }
  var employerTotal = pf.employer + pf.eps + pf.edli + pf.admin + esi.employer;
  return {
    period: period, emp: dtPayEmpInfo_(emp), basis: basis, basisDays: B, dim: range.dim, employedDays: employed, salaryDays: salDays, lopDays: dtR2_(lop),
    lateMarks: lateMarks, lateDays: dtR2_(lateDays), suspendedDays: susp, paidDays: paidDays, onPremisesDays: onPremises,
    earnings: earnings, awards: { amount: awAmt, ids: aw.ids, bank: awBank }, subsistence: subsistence, ot: { hours: dtR2_(otHours), rate: otRate, multiplier: mult, amount: otAmt, ids: otRecs.map(function (o) { return o.id; }) },
    arrears: arrears, arrearsFor: arrearsFor, encash: { ids: enc.map(function (l) { return l.id; }), days: encDays, amount: encAmt },
    gross: grossAll, taxable: dtR0_(taxable + otAmt), ptGross: ptGross,
    wages: { inWages: dtR0_(inWages), excluded: dtR0_(excl), deemed: dtR0_(deemed), codeWages: codeWages, outside: dtR0_(otherPay) },
    pf: pf, esi: esi, pt: pt, tax: tax, loans: loans, facilities: facilities, deductions: deductions, totalDeductions: dtR0_(totalDed), claims: claims, net: dtR2_(net),
    employer: { pf: pf.employer, eps: pf.eps, edli: pf.edli, admin: pf.admin, esi: esi.employer, total: dtR0_(employerTotal) },
    structureIds: Object.keys(usedSal), suspended: susp > 0, warnings: warnings
  };
}

/* ---------------------------------------------------------------- runs */
function dtPayRunOut_(r) {
  var by = function (id) { var u = id ? Store.get('mdm.user', id) : null; return u ? (u.display_name || '') : ''; };
  return { id: r.id, version: r.version, period: String(r.period), name: dtPeriodName_(String(r.period)), kind: r.run_kind, status: r.status, count: dtNum_(r.employee_count),
    gross: dtNum_(r.gross_total), deductions: dtNum_(r.deduction_total), net: dtNum_(r.net_total), employer: dtNum_(r.employer_total), checks: dtPayJson_(r.checks, []),
    preparedBy: by(r.prepared_by), preparedAt: r.prepared_at || '', approvedBy: by(r.approved_by), approvedAt: r.approved_at || '', authorisedBy: by(r.authorised_by), authorisedAt: r.authorised_at || '',
    dueOn: dtYmd_(r.pay_due_on), paidOn: dtYmd_(r.paid_on), paidRef: r.paid_ref || '', dues: dtPayJson_(r.dues, {}), journal: r.journal_entry_id || '',
    employee: r.employee_id ? dtEmpName_(Store.get('mdm.employee', r.employee_id)) : '', separationId: r.separation_id || '', bonusYear: r.bonus_year === '' || r.bonus_year === undefined ? '' : dtNum_(r.bonus_year), bonusPct: r.bonus_pct === '' || r.bonus_pct === undefined ? '' : dtNum_(r.bonus_pct) };
}
function apiPayHome_(p, user) {
  var seeRuns = user.can('hr.payroll_run.view');   // HR app (call 4): a provision holder without payroll rights sees no runs, only Staff provisions
  var runs = Store.find('hr.payroll_run', function () { return seeRuns; }).sort(function (a, b) { return String(b.period) < String(a.period) ? -1 : String(b.period) > String(a.period) ? 1 : new Date(b.created_at) - new Date(a.created_at); });
  var today = dtIstYmd_(dtAttNow_()), last = dtPeriodAdd_(today.slice(0, 7), -1);
  var waitSal = user.can('hr.salary_structure.approve') ? Store.find('hr.salary_structure', function (s) { return s.status === 'pending' && s.entered_by !== user.id; }).length : 0;
  return { runs: runs.map(dtPayRunOut_), suggest: runs.some(function (r) { return String(r.period) === last && r.status !== 'cancelled'; }) ? today.slice(0, 7) : last,
    can: { runs: seeRuns, calc: user.can('hr.payroll_run.create'), approve: user.can('hr.payroll_run.approve'), authorise: user.can('hr.payroll_run.authorise'), post: user.can('hr.payroll_run.post'),
      salary: user.can('hr.salary_structure.create') || user.can('hr.salary_structure.edit'), salaryApprove: user.can('hr.salary_structure.approve'), taxList: user.can('hr.tax_declaration.verify'),
      provisions: user.can('fin.stock_nrv.view') || user.can('fin.stock_nrv.create') || user.can('fin.stock_nrv.post') }, salariesWaiting: waitSal };   // HR app (call 4): the Staff provisions tab
}
function dtPayAttByEmp_(range) {
  var by = {};
  Store.find('hr.attendance', function (a) { return dtAttActive_(a); }).forEach(function (a) { var d = dtYmd_(a.attendance_date); if (d < range.from || d > range.to) return; (by[a.employee_id] = by[a.employee_id] || {})[d] = a; });
  return by;
}
/** pay.calc {period, employeeIds?}: calculate (or calculate again) the month's regular run. */
function apiPayCalc_(p, user) {
  var period = String(p.period || '');
  if (!dtPeriodOk_(period)) throw new DtError('invalid', 'invalid', [{ field: 'period', message: 'Pick the month' }]);
  var range = dtPeriodRange_(period), today = dtIstYmd_(dtAttNow_());
  if (range.from > today) throw new DtError('invalid', 'invalid', [{ field: 'period', message: 'That month has not started' }]);
  var run = Store.find('hr.payroll_run', function (r) { return String(r.period) === period && r.run_kind === 'regular' && r.status !== 'cancelled'; })[0] || null;
  if (run && ['calculated', 'approved', 'authorised'].indexOf(run.status) < 0) throw new DtError('invalid', 'The payroll of ' + dtPeriodName_(period) + ' is posted; it cannot be calculated again');
  var prevOpen = Store.find('hr.payroll_run', function (r) { return String(r.period) < period && r.run_kind === 'regular' && ['calculated', 'approved', 'authorised'].indexOf(r.status) >= 0; })[0];
  if (prevOpen) throw new DtError('invalid', 'Post the payroll of ' + dtPeriodName_(String(prevOpen.period)) + ' first: this month\'s tax and professional tax build on it');
  var ownSlips = {}; if (run) Store.find('hr.payslip', function (s) { return s.payroll_run_id === run.id; }).forEach(function (s) { ownSlips[s.id] = true; });
  var ctx = { user: user, period: period, range: range, runId: run ? run.id : '', attByEmp: dtPayAttByEmp_(range), today: today, ownSlips: ownSlips };
  var emps = Store.find('mdm.employee', function (e) { return !e.deleted_at; }), out = [], checks = [];
  // Drop 8.5: someone whose full and final settlement pays this month is not in the regular run
  var ffBy = {}; Store.find('hr.payroll_run', function (r) { return r.run_kind === 'full_and_final' && String(r.period) === period && r.status !== 'cancelled'; }).forEach(function (r) { ffBy[r.employee_id] = true; });
  emps.forEach(function (e) {
    if (ffBy[e.id]) return;
    var d = dtPayCalc_(e, ctx); if (!d) return;
    if (!d.salaryDays) { checks.push({ employeeId: e.id, name: dtEmpName_(e), code: e.employee_code, message: 'No approved salary: left out' }); return; }
    out.push({ emp: e, data: d });
    d.warnings.forEach(function (w) { checks.push({ employeeId: e.id, name: dtEmpName_(e), code: e.employee_code, message: w }); });
  });
  if (!out.length) throw new DtError('invalid', 'Nobody to pay for ' + dtPeriodName_(period) + ': give employees an approved salary first');
  var bad = out.filter(function (x) { return x.data.net < 0; });
  if (bad.length) throw new DtError('invalid', 'Deductions are more than the pay for ' + bad.map(function (x) { return dtEmpName_(x.emp); }).join(', ') + '. Skip an instalment or correct the salary.');
  var tot = { gross: 0, ded: 0, net: 0, er: 0 }; out.forEach(function (x) { tot.gross += x.data.gross; tot.ded += x.data.totalDeductions; tot.net += x.data.net; tot.er += x.data.employer.total; });
  var due = dtPeriodAdd_(period, 1) + '-' + ('0' + Math.min(28, dtPayNum_(user, 'pay.due_day', 7))).slice(-2), saved;
  Tx.run('payroll_calc', user, function (tx) {
    var vals = { period: period, run_kind: 'regular', employee_count: out.length, gross_total: dtR2_(tot.gross), deduction_total: dtR2_(tot.ded), net_total: dtR2_(tot.net), employer_total: dtR2_(tot.er),
      checks: JSON.stringify(checks.slice(0, 300)), prepared_by: user.id, prepared_at: new Date(), approved_by: '', approved_at: '', authorised_by: '', authorised_at: '', pay_due_on: dtYmdDate_(due), status: 'calculated' };
    if (run) { tx.update('hr.payroll_run', run.id, vals, p.version); saved = run; } else saved = tx.insert('hr.payroll_run', vals);
    var old = {}; Store.find('hr.payslip', function (s) { return s.payroll_run_id === saved.id; }).forEach(function (s) { old[s.employee_id] = s; });
    out.forEach(function (x) {
      var row = { payroll_run_id: saved.id, employee_id: x.emp.id, period: period, data: Crypto.enc(JSON.stringify(x.data)), esi_covered: !!x.data.esi.covered, file_ref: '', status: 'calculated' };
      if (old[x.emp.id]) { tx.update('hr.payslip', old[x.emp.id].id, row); delete old[x.emp.id]; } else tx.insert('hr.payslip', row);
    });
    Object.keys(old).forEach(function (k) { tx.update('hr.payslip', old[k].id, { status: 'cancelled' }); });
    if (run) tx.log('hr.payroll_run', run.id, 'update', 'Calculated again');
  });
  return apiPayRun_({ id: saved.id }, user);
}
function apiPayRun_(p, user) {
  var r = Store.get('hr.payroll_run', p.id); if (!r) throw new DtError('not_found', 'Not found');
  var slips = Store.find('hr.payslip', function (s) { return s.payroll_run_id === r.id && s.status !== 'cancelled'; }).map(function (s) {
    var d = dtPaySealed_(s.data, {}), e = Store.get('mdm.employee', s.employee_id) || {};
    return { id: s.id, employeeId: s.employee_id, code: e.employee_code || '', name: dtEmpName_(e), department: (d.emp || {}).department || '', paidDays: d.paidDays, lopDays: d.lopDays, gross: d.gross,
      deductions: d.totalDeductions, net: d.net, pf: (d.pf || {}).employee || 0, esi: (d.esi || {}).employee || 0, pt: (d.pt || {}).amount || 0, tds: (d.tax || {}).amount || 0,
      ot: (d.ot || {}).amount || 0, warnings: (d.warnings || []).length, suspended: !!d.suspended, bank: !!e.bank_account_no };
  }).sort(function (a, b) { return a.code < b.code ? -1 : 1; });
  var dues = dtPayDuesOf_(r);
  var self = dtEmpOf_(user);
  return { run: dtPayRunOut_(r), slips: slips, dues: dues, mine: self ? slips.some(function (s) { return s.employeeId === self.id; }) : false,
    can: { calc: user.can('hr.payroll_run.create') && ['calculated', 'approved', 'authorised'].indexOf(r.status) >= 0, approve: user.can('hr.payroll_run.approve') && r.status === 'calculated' && r.prepared_by !== user.id,
      authorise: user.can('hr.payroll_run.authorise') && r.status === 'approved', post: user.can('hr.payroll_run.post') && r.status === 'authorised', pay: user.can('hr.payroll_run.post') && r.status === 'posted',
      dues: user.can('hr.payroll_run.post') && (r.status === 'posted' || r.status === 'paid'), cancel: user.can('hr.payroll_run.create') && ['calculated', 'approved', 'authorised'].indexOf(r.status) >= 0 } };
}
/** The statutory dues of a run: what is owed and what has been paid. */
function dtPayDuesOf_(r) {
  var paid = dtPayJson_(r.dues, {}), sum = { pf: 0, esi: 0, pt: 0, tds: 0, pfEmployee: 0, pfEmployer: 0, eps: 0, edli: 0, admin: 0, esiEmployee: 0, esiEmployer: 0 };
  Store.find('hr.payslip', function (s) { return s.payroll_run_id === r.id && s.status !== 'cancelled'; }).forEach(function (s) {
    var d = dtPaySealed_(s.data, {}), pf = d.pf || {}, esi = d.esi || {};
    sum.pfEmployee += dtNum_(pf.employee); sum.pfEmployer += dtNum_(pf.employer); sum.eps += dtNum_(pf.eps); sum.edli += dtNum_(pf.edli); sum.admin += dtNum_(pf.admin);
    sum.esiEmployee += dtNum_(esi.employee); sum.esiEmployer += dtNum_(esi.employer); sum.pt += dtNum_((d.pt || {}).amount); sum.tds += dtNum_((d.tax || {}).amount);
  });
  sum.pf = sum.pfEmployee + sum.pfEmployer + sum.eps + sum.edli + sum.admin; sum.esi = sum.esiEmployee + sum.esiEmployer;
  var due = {}; ['pf', 'esi', 'pt', 'tds'].forEach(function (k) { due[k] = { amount: dtR0_(sum[k]), paid: paid[k] || null }; });
  due.detail = sum; return due;
}
function dtPayRunFor_(p, status) {
  var r = Store.get('hr.payroll_run', p.id); if (!r) throw new DtError('not_found', 'Not found');
  if (status && (Array.isArray(status) ? status.indexOf(r.status) < 0 : r.status !== status)) throw new DtError('invalid', 'This payroll is ' + r.status.replace('_', ' '));
  return r;
}
function dtPayInRun_(r, empId) { return !!Store.find('hr.payslip', function (s) { return s.payroll_run_id === r.id && s.employee_id === empId && s.status !== 'cancelled'; }).length; }
function apiPayApprove_(p, user) {
  var r = dtPayRunFor_(p, 'calculated'), me = dtEmpOf_(user);
  if (r.prepared_by === user.id) throw new DtError('no_access', 'Someone other than the person who prepared it must approve the payroll');
  if (typeof dtExitBeforeApprove_ === 'function') dtExitBeforeApprove_(r);
  if (me && dtPayInRun_(r, me.id) && !user.can('cfg.settings.edit') && user.level !== 'L1') throw new DtError('no_access', 'Your own pay is in this payroll: someone above you must approve it');
  Tx.run('payroll_approve', user, function (tx) {
    tx.update('hr.payroll_run', r.id, { status: 'approved', approved_by: user.id, approved_at: new Date() }, p.version);
    tx.log('hr.payroll_run', r.id, 'approve', 'Payroll of ' + dtPeriodName_(String(r.period)) + ' approved' + (p.note ? ': ' + p.note : ''));
    if (r.prepared_by) dtNotify_(tx, r.prepared_by, 'Payroll of ' + dtPeriodName_(String(r.period)) + ' approved by ' + (user.name || '') + '.', 'payroll');
    dtUsersWith_(user, 'hr.payroll_run.authorise').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Payroll of ' + dtPeriodName_(String(r.period)) + ' is approved: release the payslips.', 'payroll'); });
  });
  return apiPayRun_({ id: r.id }, user);
}
function apiPayAuthorise_(p, user) {
  var r = dtPayRunFor_(p, 'approved');
  Tx.run('payroll_authorise', user, function (tx) {
    tx.update('hr.payroll_run', r.id, { status: 'authorised', authorised_by: user.id, authorised_at: new Date() }, p.version);
    Store.find('hr.payslip', function (s) { return s.payroll_run_id === r.id && s.status === 'calculated'; }).forEach(function (s) {
      tx.update('hr.payslip', s.id, { status: 'authorised' });
      dtNotifyEmp_(tx, s.employee_id, 'Your payslip for ' + dtPeriodName_(String(r.period)) + ' is ready.', 'my_pay');
    });
    tx.log('hr.payroll_run', r.id, 'approve', 'Payslips of ' + dtPeriodName_(String(r.period)) + ' released to employees');
    dtUsersWith_(user, 'hr.payroll_run.post').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Payroll of ' + dtPeriodName_(String(r.period)) + ' is ready to post and pay.', 'payroll'); });
  });
  return apiPayRun_({ id: r.id }, user);
}
function dtPayLedger_(user, key) { return Ledger.setting(user, key); }
/** pay.post {id, date?}: one journal for the run; instalments, overtime and encashment marked as paid; the month's attendance locked. */
function apiPayPost_(p, user) {
  var r = dtPayRunFor_(p, 'authorised'), period = String(r.period), range = dtPeriodRange_(period);
  var slips = Store.find('hr.payslip', function (s) { return s.payroll_run_id === r.id && s.status === 'authorised'; }).map(function (s) { return { row: s, data: dtPaySealed_(s.data, {}) }; });
  if (!slips.length) throw new DtError('invalid', 'No payslips to post');
  var L = {}; ['salaries', 'employer_pf', 'employer_esi', 'salaries_payable', 'pf_payable', 'esi_payable', 'pt_payable', 'salary_tds_payable', 'employee_advances', 'employee_recoveries']
    .forEach(function (k) { L[k] = dtPayLedger_(user, 'ledger.' + k); });
  var t = { gross: 0, erPf: 0, erEsi: 0, pf: 0, esi: 0, pt: 0, tds: 0, rec: 0 }, lines = [], extraDr = {}, by = { gross: {}, erPf: {}, erEsi: {} };
  slips.forEach(function (s) {
    var d = s.data, pf = d.pf || {}, esi = d.esi || {}, cc = '', put = function (o, a) { o[cc] = dtR2_((o[cc] || 0) + a); };   // HR app: no cost centres (budgets are in the Finance app)
    // Drop 8.5: amounts with a ledger of their own (gratuity, bonus, notice pay, leave on leaving) and recoveries on leaving
    var own = 0; (d.earnings || []).forEach(function (x) { if (x.extra) { own += dtNum_(x.amount); extraDr[x.extra + '|' + cc] = (extraDr[x.extra + '|' + cc] || 0) + dtNum_(x.amount); } });
    (d.deductions || []).forEach(function (x) { if (x.extra && dtNum_(x.amount)) lines.push({ ledger_id: dtPayLedger_(user, x.extra), credit: dtNum_(x.amount), employee_id: s.row.employee_id, line_narration: x.name }); });
    t.gross += dtNum_(d.gross) - own; t.erPf += dtNum_(pf.employer) + dtNum_(pf.eps) + dtNum_(pf.edli) + dtNum_(pf.admin); t.erEsi += dtNum_(esi.employer);
    put(by.gross, dtNum_(d.gross) - own); put(by.erPf, dtNum_(pf.employer) + dtNum_(pf.eps) + dtNum_(pf.edli) + dtNum_(pf.admin)); put(by.erEsi, dtNum_(esi.employer));
    t.pf += dtNum_(pf.employee) + dtNum_(pf.employer) + dtNum_(pf.eps) + dtNum_(pf.edli) + dtNum_(pf.admin); t.esi += dtNum_(esi.employee) + dtNum_(esi.employer);
    t.pt += dtNum_((d.pt || {}).amount); t.tds += dtNum_((d.tax || {}).amount);
    (d.loans || []).forEach(function (l) { if (l.amount) lines.push({ ledger_id: l.kind === 'recovery' ? L.employee_recoveries : L.employee_advances, credit: l.amount, employee_id: s.row.employee_id, line_narration: 'Recovered: ' + l.purpose }); });
    (d.facilities || []).forEach(function (f) { t.rec += dtNum_(f.amount); });
    if (d.claims && dtNum_(d.claims.amount)) lines.push({ ledger_id: dtPayLedger_(user, 'ledger.claims_payable'), debit: dtNum_(d.claims.amount), employee_id: s.row.employee_id, line_narration: 'Expense claims repaid ' + (d.claims.nos || []).join(', ') });
    if (dtNum_(d.net)) lines.push({ ledger_id: L.salaries_payable, credit: dtNum_(d.net), employee_id: s.row.employee_id, line_narration: 'Net pay ' + d.emp.code });
  });
  var date = dtYmdDate_(range.to), je;
  var extraLines = Object.keys(extraDr).map(function (k) { return { ledger_id: dtPayLedger_(user, k.split('|')[0]), debit: dtR2_(extraDr[k]), line_narration: (r.run_kind === 'bonus' ? 'Bonus ' : r.run_kind === 'full_and_final' ? 'Full and final settlement ' : '') + dtPeriodName_(period) }; });
  var split = function (led, o, text) { return Object.keys(o).map(function (k) { return { ledger_id: led, debit: o[k], line_narration: text || '' }; }); };
  var all = extraLines.concat(split(L.salaries, by.gross, 'Salaries and wages ' + dtPeriodName_(period)), split(L.employer_pf, by.erPf), split(L.employer_esi, by.erEsi), [
    { ledger_id: L.pf_payable, credit: t.pf }, { ledger_id: L.esi_payable, credit: t.esi }, { ledger_id: L.pt_payable, credit: t.pt }, { ledger_id: L.salary_tds_payable, credit: t.tds },
    { ledger_id: L.employee_recoveries, credit: t.rec, line_narration: 'Canteen and facilities' }]).concat(lines);
  Tx.run('payroll_post', user, function (tx) {
    je = Ledger.post(tx, user, { date: date, voucherType: 'payroll', module: 'payroll', sourceTable: 'hr.payroll_run', sourceId: r.id, narration: 'Payroll ' + dtPeriodName_(period), lines: all });
    tx.update('hr.payroll_run', r.id, { status: 'posted', journal_entry_id: je.id }, p.version);
    slips.forEach(function (s) {
      var d = s.data;
      (d.loans || []).forEach(function (l) {
        tx.update('hr.recovery_instalment', l.instalmentId, { status: 'deducted', deducted: l.amount, payslip_id: s.row.id, note: l.trimmed ? 'Cut to fit the deductions limit' : '' });
        if (l.trimmed && l.scheduled - l.amount > 0) dtPayCarryInstalment_(tx, l.accountId, s.row.employee_id, l.scheduled - l.amount, period);
        dtPayAccountRecovered_(tx, l.accountId, l.amount, s.row.employee_id);
      });
      (d.ot && d.ot.ids || []).forEach(function (id) { tx.update('hr.overtime_record', id, { payslip_id: s.row.id }); });
      if (d.ff && typeof dtExitOnPost_ === 'function') dtExitOnPost_(tx, user, r, s.row, d);
      if (typeof dtEclPaid_ === 'function') dtEclPaid_(tx, d, s.row.id, date, je.id);
      if (typeof dtAwPaid_ === 'function') dtAwPaid_(tx, d, s.row.id);   // Drop 20.7
    });
    // the month's attendance is closed for payroll: later corrections are paid or recovered as arrears
    var inRun = {}; slips.forEach(function (s) { inRun[s.row.employee_id] = true; });
    Store.find('hr.attendance', function (a) { var dd = dtYmd_(a.attendance_date); return inRun[a.employee_id] && dd >= range.from && dd <= range.to && !dtBool_(a.locked) && !a.deleted_at; })
      .forEach(function (a) { tx.update('hr.attendance', a.id, { locked: true }); });
    tx.log('hr.payroll_run', r.id, 'post', 'Payroll of ' + dtPeriodName_(period) + ' posted to the accounts');
  });
  return apiPayRun_({ id: r.id }, user);
}
/** An instalment cut short: the rest is added as a new instalment in the month after the last scheduled one. */
function dtPayCarryInstalment_(tx, accId, empId, amount, period) {
  var ins = Store.find('hr.recovery_instalment', function (i) { return i.employee_account_id === accId; }), last = period, n = 0;
  ins.forEach(function (i) { if (String(i.period) > last) last = String(i.period); n = Math.max(n, dtNum_(i.instalment_no)); });
  tx.insert('hr.recovery_instalment', { employee_account_id: accId, employee_id: empId, instalment_no: n + 1, period: dtPeriodAdd_(last, 1), amount: dtR0_(amount), deducted: 0, payslip_id: '', status: 'scheduled', note: 'Balance of the instalment of ' + dtPeriodName_(period) });
}
function dtPayAccountRecovered_(tx, accId, amount, empId) {
  var a = Store.get('hr.employee_account', accId); if (!a) return;
  var rec = dtR2_(dtNum_(a.recovered) + amount), owed = dtR2_(dtNum_(a.sanctioned || a.principal) - rec - dtNum_(a.waived));
  var ch = { recovered: rec }; if (owed <= 0) ch.status = 'closed';
  tx.update('hr.employee_account', a.id, ch);
  if (owed <= 0) dtNotifyEmp_(tx, empId, 'Your ' + (a.kind === 'recovery' ? 'recovery' : String(a.kind).replace('_', ' ')) + ' (' + a.purpose + ') is fully repaid.', 'my_pay');
}
function dtPayBanks_(user) {
  return Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash'; }).map(function (b) {
    var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, name: l.name || b.bank_name || 'Bank', last4: b.account_no_last4 || '' };
  });
}
/** pay.bankFile {id}: net pay per person for the bank's bulk upload (CSV). People without a bank account are listed apart. */
function apiPayBankFile_(p, user) {
  var r = dtPayRunFor_(p, ['posted', 'paid']), rows = [['Employee ID', 'Name', 'Account number', 'IFSC', 'Amount', 'Narration']], missing = [], total = 0;
  Store.find('hr.payslip', function (s) { return s.payroll_run_id === r.id && s.status === 'authorised'; }).forEach(function (s) {
    var e = Store.get('mdm.employee', s.employee_id) || {}, d = dtPaySealed_(s.data, {}), acc = dtUnseal_(e.bank_account_no);
    if (!dtNum_(d.net)) return;
    if (!acc || !e.bank_ifsc) { missing.push({ code: e.employee_code, name: dtEmpName_(e), net: d.net }); return; }
    rows.push([e.employee_code, dtEmpName_(e), "'" + acc, e.bank_ifsc, dtNum_(d.net).toFixed(2), 'Salary ' + dtPeriodName_(String(r.period))]); total += dtNum_(d.net);
  });
  Tx.run('payroll_bank_file', user, function (tx) { tx.log('hr.payroll_run', r.id, 'export', 'Bank file of ' + dtPeriodName_(String(r.period)) + ' made (' + (rows.length - 1) + ' people)'); });
  var csv = rows.map(function (x) { return x.map(function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
  return { fileName: 'salary-' + r.period + '.csv', csv: csv, count: rows.length - 1, total: dtR2_(total), missing: missing };
}
/** pay.markPaid {id, bankId, date, ref}: the salary transfer; salaries payable cleared, the run marked paid and whether it was on time. */
function apiPayMarkPaid_(p, user) {
  var r = dtPayRunFor_(p, 'posted'), errs = [], bank = Store.get('mdm.bank_account', p.bankId), date = dtDateIn_(p.date), ref = String(p.ref || '').trim();
  if (!bank) errs.push({ field: 'bankId', message: 'Pick the bank account' });
  if (!date || date === 'bad') errs.push({ field: 'date', message: 'Pick the date paid' });
  if (!ref) errs.push({ field: 'ref', message: 'Give the bank reference' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var L = dtPayLedger_(user, 'ledger.salaries_payable'), lines = [], total = 0;
  Store.find('hr.payslip', function (s) { return s.payroll_run_id === r.id && s.status === 'authorised'; }).forEach(function (s) {
    var d = dtPaySealed_(s.data, {}); if (!dtNum_(d.net)) return; lines.push({ ledger_id: L, debit: dtNum_(d.net), employee_id: s.employee_id, line_narration: 'Salary paid ' + d.emp.code }); total += dtNum_(d.net);
  });
  lines.push({ ledger_id: bank.ledger_id, credit: dtR2_(total), line_narration: 'Salary ' + dtPeriodName_(String(r.period)) + ' ' + ref });
  Tx.run('payroll_paid', user, function (tx) {
    var je = Ledger.post(tx, user, { date: date, voucherType: 'payment', module: 'payroll', sourceTable: 'hr.payroll_run.paid', sourceId: r.id, narration: 'Salary paid ' + dtPeriodName_(String(r.period)) + ' ' + ref, lines: lines });
    tx.update('hr.payroll_run', r.id, { status: 'paid', paid_on: date, paid_ref: ref, paid_journal_id: je.id }, p.version);
    var late = r.pay_due_on && dtYmd_(date) > dtYmd_(r.pay_due_on);
    tx.log('hr.payroll_run', r.id, 'update', 'Salary of ' + dtPeriodName_(String(r.period)) + ' paid on ' + dtYmd_(date) + (late ? ' — after the due date ' + dtYmd_(r.pay_due_on) : ''));
    if (typeof dtExitOnPaid_ === 'function') dtExitOnPaid_(tx, user, r, date);
  });
  return apiPayRun_({ id: r.id }, user);
}
/** pay.payDues {id, kind: pf | esi | pt | tds, bankId, date, ref}: the challan paid; the payable cleared from the bank. */
function apiPayDues_(p, user) {
  var r = dtPayRunFor_(p, ['posted', 'paid']), kind = p.kind, keys = { pf: 'ledger.pf_payable', esi: 'ledger.esi_payable', pt: 'ledger.pt_payable', tds: 'ledger.salary_tds_payable' };
  if (!keys[kind]) throw new DtError('invalid', 'Pick what is paid');
  var dues = dtPayDuesOf_(r), amt = dues[kind].amount, bank = Store.get('mdm.bank_account', p.bankId), date = dtDateIn_(p.date), ref = String(p.ref || '').trim(), errs = [];
  if (dues[kind].paid) throw new DtError('invalid', 'Already paid on ' + dues[kind].paid.date);
  if (!amt) throw new DtError('invalid', 'Nothing is due');
  if (!bank) errs.push({ field: 'bankId', message: 'Pick the bank account' });
  if (!date || date === 'bad') errs.push({ field: 'date', message: 'Pick the date paid' });
  if (!ref) errs.push({ field: 'ref', message: 'Give the challan number' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var names = { pf: 'Provident fund', esi: 'ESI', pt: 'Professional tax', tds: 'TDS on salaries' };
  Tx.run('payroll_dues', user, function (tx) {
    var je = Ledger.post(tx, user, { date: date, voucherType: 'payment', module: 'payroll', sourceTable: 'hr.payroll_run.' + kind, sourceId: r.id, narration: names[kind] + ' ' + dtPeriodName_(String(r.period)) + ' challan ' + ref,
      lines: [{ ledger_id: dtPayLedger_(user, keys[kind]), debit: amt }, { ledger_id: bank.ledger_id, credit: amt }] });
    var paid = dtPayJson_(r.dues, {}); paid[kind] = { amount: amt, date: dtYmd_(date), ref: ref, journal: je.id, by: user.id };
    tx.update('hr.payroll_run', r.id, { dues: JSON.stringify(paid) }, p.version);
  });
  return apiPayRun_({ id: r.id }, user);
}
function apiPayCancel_(p, user) {
  var r = dtPayRunFor_(p, ['calculated', 'approved', 'authorised']), reason = String(p.reason || '').trim();
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('payroll_cancel', user, function (tx) {
    tx.update('hr.payroll_run', r.id, { status: 'cancelled' }, p.version);
    Store.find('hr.payslip', function (s) { return s.payroll_run_id === r.id && s.status !== 'cancelled'; }).forEach(function (s) { tx.update('hr.payslip', s.id, { status: 'cancelled' }); });
    if (typeof dtExitOnCancel_ === 'function') dtExitOnCancel_(tx, r);
    tx.log('hr.payroll_run', r.id, 'cancel', 'Payroll of ' + dtPeriodName_(String(r.period)) + ' cancelled: ' + reason);
  });
  return apiPayHome_({}, user);
}

/* ---------------------------------------------------------------- payslips */
function dtPaySlipView_(s, run) {
  var d = dtPaySealed_(s.data, {});
  return { id: s.id, period: String(s.period), name: dtPeriodName_(String(s.period)), status: s.status, runStatus: run ? run.status : '', paidOn: run ? dtYmd_(run.paid_on) : '', data: d,
    company: dtCompanyNow_().trade_name || dtCompanyNow_().legal_name || '' };
}
/** pay.slip {id}: one payslip — the employee's own once released; payroll people any. Every view by someone else is logged. */
function apiPaySlip_(p, user) {
  var s = Store.get('hr.payslip', p.id); if (!s || s.status === 'cancelled') throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user), own = me && me.id === s.employee_id, run = Store.get('hr.payroll_run', s.payroll_run_id);
  if (own && s.status !== 'authorised') throw new DtError('not_found', 'Not found');
  if (!own && !user.can('hr.payroll_run.view')) throw new DtError('no_access', 'msg.no_access');
  if (!own) Tx.run('payslip_view', user, function (tx) { tx.log('mdm.employee', s.employee_id, 'view_sensitive', 'Payslip ' + s.period + ' opened'); });
  return dtPaySlipView_(s, run);
}
function apiPayMine_(p, user) {
  var me = dtEmpOf_(user); if (!me) return { slips: [], salary: null, loans: [], tax: null };
  var slips = Store.find('hr.payslip', function (s) { return s.employee_id === me.id && s.status === 'authorised'; }).map(function (s) {
    var d = dtPaySealed_(s.data, {}), run = Store.get('hr.payroll_run', s.payroll_run_id) || {};
    return { id: s.id, period: String(s.period), name: dtPeriodName_(String(s.period)), gross: d.gross, deductions: d.totalDeductions, net: d.net, paidOn: dtYmd_(run.paid_on) };
  }).sort(function (a, b) { return a.period < b.period ? 1 : -1; });
  var cur = dtPaySalaryOn_(dtPaySalaries_(me.id), dtIstYmd_(dtAttNow_())), ty = dtTaxYear_(dtIstYmd_(dtAttNow_()).slice(0, 7));
  var decl = Store.find('hr.tax_declaration', function (t) { return t.employee_id === me.id && dtNum_(t.tax_year) === ty; })[0] || null;
  var comps = {}; dtPayComponents_(true).forEach(function (c) { comps[c.code] = c.name; });
  return { slips: slips, salary: cur ? { from: cur.from, gross: dtPayGross_(cur.comp), lines: Object.keys(cur.comp).map(function (k) { return { code: k, name: comps[k] || k, amount: dtNum_(cur.comp[k]) }; }), regime: cur.row.tax_regime } : null,
    loans: typeof dtLoanMine_ === 'function' ? dtLoanMine_(me) : [], taxYear: ty, tax: decl ? dtTaxOut_(decl) : null };
}
/** pay.pdf {id}: the payslip as a PDF, made once and filed in the employee's folder. */
function apiPayPdf_(p, user) {
  var view = apiPaySlip_(p, user), s = Store.get('hr.payslip', p.id), e = Store.get('mdm.employee', s.employee_id), file = null;
  if (s.file_ref) { try { file = DriveApp.getFileById(s.file_ref); } catch (x) { file = null; } }
  if (!file) {
    var html = dtPayslipHtml_(view), name = e.employee_code + ' payslip ' + s.period + '.pdf';
    var blob = Utilities.newBlob(html, 'text/html', name.replace('.pdf', '.html')).getAs('application/pdf'); blob.setName(name);
    file = dtEmpFolder_(e).createFile(blob);
    Tx.run('payslip_pdf', user, function (tx) { tx.update('hr.payslip', s.id, { file_ref: file.getId() }); });
  }
  return { name: file.getName(), dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(file.getBlob().getBytes()) };
}
function dtMoney_(n) { var v = dtR2_(n), neg = v < 0; v = Math.abs(v); var s = v.toFixed(2).split('.'), x = s[0], last = x.slice(-3), rest = x.slice(0, -3); if (rest) last = ',' + last; rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ','); return (neg ? '-' : '') + '₹' + rest + last + '.' + s[1]; }
function dtHtmlEsc_(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
/** The printable payslip: every earning and deduction on its own line, and the employer's contributions apart ("not deducted from your pay"). */
function dtPayslipHtml_(v) {
  var d = v.data, e = d.emp || {}, rows = function (list) { return list.map(function (x) { return '<tr><td>' + dtHtmlEsc_(x[0]) + '</td><td class="r">' + dtMoney_(x[1]) + '</td></tr>'; }).join(''); };
  var earn = (d.earnings || []).map(function (x) { return [x.name, x.amount]; });
  if (d.subsistence) earn.push(['Subsistence allowance (suspension, ' + d.suspendedDays + ' days)', d.subsistence]);
  if (d.ot && d.ot.amount) earn.push(['Overtime (' + d.ot.hours + ' h at ' + d.ot.multiplier + '× ' + dtMoney_(d.ot.rate) + ')', d.ot.amount]);
  (d.arrears || []).forEach(function (a) { earn.push([a.name, a.amount]); });
  if (d.encash && d.encash.amount) earn.push(['Leave encashed (' + d.encash.days + ' days)', d.encash.amount]);
  var ded = (d.deductions || []).map(function (x) { return [x.name, x.amount]; }), er = d.employer || {};
  var erRows = [['Provident fund (employer)', er.pf], ['Pension scheme', er.eps], ['Deposit-linked insurance', er.edli], ['PF administration charges', er.admin], ['ESI (employer)', er.esi]].filter(function (x) { return dtNum_(x[1]); });
  var css = 'body{font-family:Arial,sans-serif;font-size:11px;color:#222;margin:24px}h1{font-size:16px;margin:0}h2{font-size:12px;margin:14px 0 4px}table{width:100%;border-collapse:collapse}td{padding:4px 6px;border-bottom:1px solid #ddd}.r{text-align:right}.t td{font-weight:bold;border-top:2px solid #333}.g{display:flex;gap:16px}.g>div{flex:1}.m{color:#555}.net{font-size:14px;font-weight:bold;margin-top:10px}';
  return '<html><head><meta charset="utf-8"><style>' + css + '</style></head><body><h1>' + dtHtmlEsc_(v.company) + '</h1><div class="m">Payslip for ' + dtHtmlEsc_(v.name) + '</div>' +
    '<h2>Employee</h2><table><tr><td>' + dtHtmlEsc_(e.name) + ' (' + dtHtmlEsc_(e.code) + ')</td><td>' + dtHtmlEsc_(e.designation) + ', ' + dtHtmlEsc_(e.department) + '</td></tr>' +
    '<tr><td>UAN ' + dtHtmlEsc_(e.uan || '—') + ' · ESI ' + dtHtmlEsc_(e.esic || '—') + '</td><td>PAN ' + dtHtmlEsc_(e.pan || '—') + ' · Bank ' + dtHtmlEsc_(e.bank || '—') + '</td></tr>' +
    '<tr><td>Days in month ' + d.dim + ' · paid ' + d.paidDays + ' (of ' + d.basisDays + ')</td><td>Unpaid days ' + d.lopDays + (d.lateDays ? ' · late-mark days ' + d.lateDays : '') + '</td></tr></table>' +
    '<div class="g"><div><h2>Earnings</h2><table>' + rows(earn) + '<tr class="t"><td>Gross pay</td><td class="r">' + dtMoney_(d.gross) + '</td></tr></table></div>' +
    '<div><h2>Deductions</h2><table>' + rows(ded) + '<tr class="t"><td>Total deductions</td><td class="r">' + dtMoney_(d.totalDeductions) + '</td></tr></table></div></div>' +
    (d.claims && dtNum_(d.claims.amount) ? '<h2>Expense claims repaid — not part of your pay</h2><table>' + rows([[(d.claims.nos || []).join(', '), d.claims.amount]]) + '</table>' : '') +
    '<div class="net">Net pay ' + dtMoney_(d.net) + '</div>' +
    (erRows.length ? '<h2>Employer contributions — not deducted from your pay</h2><table>' + rows(erRows) + '</table>' : '') +
    (d.wages && d.wages.deemed ? '<div class="m">Wages for PF and gratuity include ' + dtMoney_(d.wages.deemed) + ' of allowances above half of pay (Labour Codes).</div>' : '') +
    '<div class="m">Income tax: ' + (d.tax && d.tax.regime === 'old' ? 'old' : 'new') + ' regime; projected taxable income ' + dtMoney_(d.tax ? d.tax.taxable : 0) + ', tax for the year ' + dtMoney_(d.tax ? d.tax.annual : 0) + '.</div>' +
    '<div class="m">This payslip is computer generated.</div></body></html>';
}

/* ---------------------------------------------------------------- salaries */
function dtPaySalOut_(s, compNames) {
  var c = dtPaySealed_(s.components, {}), by = function (id) { var u = id ? Store.get('mdm.user', id) : null; return u ? u.display_name : ''; };
  return { id: s.id, version: s.version, from: dtYmd_(s.effective_from), status: s.status, reason: s.reason, note: s.note || '', gross: dtPayGross_(c),
    lines: Object.keys(c).map(function (k) { return { code: k, name: compNames[k] || k, amount: dtNum_(c[k]) }; }), components: c,
    pfMember: dtBool_(s.pf_member), pfOnFull: dtBool_(s.pf_on_full), epsMember: s.eps_member === '' ? true : dtBool_(s.eps_member), ptApplicable: dtBool_(s.pt_applicable), regime: s.tax_regime, agreedDays: s.agreed_days || '',
    enteredBy: by(s.entered_by), enteredById: s.entered_by, decidedBy: by(s.decided_by), decisionNote: s.decision_note || '' };
}
function apiPaySalaries_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId); if (!e) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user); if (me && me.id === e.id && !user.can('hr.salary_structure.approve')) throw new DtError('no_access', 'Your own salary is shown on My pay');
  var names = {}; dtPayComponents_(true).forEach(function (c) { names[c.code] = c.name; });
  Tx.run('salary_view', user, function (tx) { tx.log('mdm.employee', e.id, 'view_sensitive', 'Salary opened'); });
  var rows = Store.find('hr.salary_structure', function (s) { return s.employee_id === e.id; }).sort(function (a, b) { return dtYmd_(a.effective_from) < dtYmd_(b.effective_from) ? 1 : -1; });
  return { employee: { id: e.id, name: dtEmpName_(e), code: e.employee_code }, salaries: rows.map(function (s) { var o = dtPaySalOut_(s, names); o.canDecide = s.status === 'pending' && user.can('hr.salary_structure.approve') && s.entered_by !== user.id && !(me && me.id === e.id); return o; }),
    components: dtPayComponents_().map(function (c) { return { code: c.code, name: c.name, inWages: dtBool_(c.in_wages) }; }),
    can: { edit: user.can('hr.salary_structure.create') || user.can('hr.salary_structure.edit'), approve: user.can('hr.salary_structure.approve') } };
}
/** pay.salarySave {employeeId, id?, from, components: {code: amount}, pfMember, pfOnFull, epsMember, ptApplicable, regime, agreedDays, reason, note}. */
function apiPaySalarySave_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId); if (!e) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user); if (me && me.id === e.id) throw new DtError('no_access', 'Someone else must enter your own salary');
  var old = p.id ? Store.get('hr.salary_structure', p.id) : null;
  if (old && (old.status !== 'pending' || old.employee_id !== e.id)) throw new DtError('invalid', 'Only a salary waiting for approval can be changed; enter a revision instead');
  var errs = [], from = dtDateIn_(p.from), comps = {}, codes = {}; dtPayComponents_().forEach(function (c) { codes[c.code] = true; });
  if (!from || from === 'bad') errs.push({ field: 'from', message: 'Pick the date it starts' }); else from = dtYmd_(from);
  if (from && e.join_date && from < dtYmd_(e.join_date)) errs.push({ field: 'from', message: 'Before the joining date' });
  Object.keys(p.components || {}).forEach(function (k) { var v = Number(p.components[k]); if (!codes[k]) return; if (isNaN(v) || v < 0) errs.push({ field: 'c_' + k, message: 'An amount of 0 or more' }); else if (v > 0) comps[k] = dtR2_(v); });
  if (!Object.keys(comps).length) errs.push({ field: 'components', message: 'Enter at least one amount' });
  if (['joining', 'annual', 'promotion', 'confirmation', 'correction', 'other'].indexOf(p.reason) < 0) errs.push({ field: 'reason', message: 'Pick the reason' });
  if (['new', 'old'].indexOf(p.regime || 'new') < 0) errs.push({ field: 'regime', message: 'Pick the tax regime' });
  var rule = dtWorkRule_(e) || {}; if (rule.pay_days_basis === 'agreed_days' && !(Number(p.agreedDays) > 0 && Number(p.agreedDays) <= 31)) errs.push({ field: 'agreedDays', message: 'The work rule pays on agreed days: enter them' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var vals = { employee_id: e.id, effective_from: dtYmdDate_(from), components: Crypto.enc(JSON.stringify(comps)), monthly_gross: Crypto.enc(String(dtPayGross_(comps))), agreed_days: p.agreedDays ? Number(p.agreedDays) : '',
    pf_member: p.pfMember !== false, pf_on_full: !!p.pfOnFull, eps_member: p.epsMember !== false, pt_applicable: p.ptApplicable !== false, tax_regime: p.regime || 'new', reason: p.reason, note: String(p.note || '').trim(),
    entered_by: user.id, status: 'pending', decided_by: '', decided_at: '', decision_note: '' }, saved;
  var paidMonth = Store.find('hr.payroll_run', function (r) { return ['posted', 'paid'].indexOf(r.status) >= 0 && String(r.period) >= from.slice(0, 7); }).length;
  Tx.run('salary_save', user, function (tx) {
    saved = old ? (tx.update('hr.salary_structure', old.id, vals, p.version), old) : tx.insert('hr.salary_structure', vals);
    dtUsersWith_(user, 'hr.salary_structure.approve').forEach(function (u) { if (u.id !== user.id && u.employee_id !== e.id) dtNotify_(tx, u.id, 'A salary for ' + dtEmpName_(e) + ' from ' + from + ' waits for your approval.', 'employees|mdm.employee|' + e.id); });
  });
  var out = apiPaySalaries_({ employeeId: e.id }, user); out.arrears = paidMonth > 0; return out;
}
function apiPaySalaryDecide_(p, user) {
  var s = Store.get('hr.salary_structure', p.id); if (!s || s.status !== 'pending') throw new DtError('not_found', 'Nothing waiting');
  var e = Store.get('mdm.employee', s.employee_id), me = dtEmpOf_(user), note = String(p.note || '').trim();
  if (s.entered_by === user.id) throw new DtError('no_access', 'Someone other than the person who entered it must approve the salary');
  if (me && me.id === e.id) throw new DtError('no_access', 'Someone else must approve your own salary');
  if (p.decision !== 'approve' && p.decision !== 'reject') throw new DtError('invalid', 'Approve or turn down');
  if (p.decision === 'reject' && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  Tx.run('salary_decide', user, function (tx) {
    tx.update('hr.salary_structure', s.id, { status: p.decision === 'approve' ? 'approved' : 'rejected', decided_by: user.id, decided_at: new Date(), decision_note: note }, p.version);
    tx.log('mdm.employee', e.id, p.decision === 'approve' ? 'approve' : 'reject', 'Salary from ' + dtYmd_(s.effective_from) + (p.decision === 'approve' ? ' approved' : ' turned down: ' + note));
    dtNotify_(tx, s.entered_by, 'Salary of ' + dtEmpName_(e) + ' from ' + dtYmd_(s.effective_from) + (p.decision === 'approve' ? ' approved.' : ' turned down: ' + note), 'employees|mdm.employee|' + e.id);
  });
  return apiPaySalaries_({ employeeId: e.id }, user);
}

/* ---------------------------------------------------------------- set-up: components and statutory rates */
function apiPaySetup_(p, user) {
  var states = {}; Store.all('mdm.gst_state').forEach(function (s) { states[s.code] = s.name; });
  return {
    components: dtPayComponents_(true).map(function (c) { return { id: c.id, version: c.version, code: c.code, name: c.name, inWages: dtBool_(c.in_wages), inOtRate: dtBool_(c.in_ot_rate), prorate: dtBool_(c.prorate), taxable: dtBool_(c.taxable), order: dtNum_(c.sort_order), status: c.status }; }),
    rates: Store.find('mdm.statutory_rate', function () { return true; }).sort(function (a, b) { return a.scheme < b.scheme ? -1 : a.scheme > b.scheme ? 1 : dtYmd_(a.valid_from) < dtYmd_(b.valid_from) ? 1 : dtYmd_(a.valid_from) > dtYmd_(b.valid_from) ? -1 : dtNum_(a.slab_from) - dtNum_(b.slab_from); })
      .map(function (r) { return { id: r.id, version: r.version, scheme: r.scheme, state: r.state_code || '', stateName: states[r.state_code] || '', from: r.slab_from === '' ? '' : dtNum_(r.slab_from), to: r.slab_to === '' ? '' : dtNum_(r.slab_to),
        rate: r.rate === '' ? '' : dtNum_(r.rate), fixed: r.fixed_amount === '' ? '' : dtNum_(r.fixed_amount), ceiling: r.wage_ceiling === '' ? '' : dtNum_(r.wage_ceiling), period: r.period, validFrom: dtYmd_(r.valid_from), validTo: dtYmd_(r.valid_to), note: r.note || '', status: r.status }; }),
    can: { components: user.can('mdm.salary_component.edit') || user.can('mdm.salary_component.create'), rates: user.can('mdm.statutory_rate.edit') || user.can('mdm.statutory_rate.create') }
  };
}
function apiPayComponentSave_(p, user) {
  var old = p.id ? Store.get('mdm.salary_component', p.id) : null, code = String(p.code || '').trim().toUpperCase(), name = String(p.name || '').trim(), errs = [];
  if (!old && !/^[A-Z][A-Z0-9_]{1,11}$/.test(code)) errs.push({ field: 'code', message: '2 to 12 capital letters or digits' });
  if (!old && Store.find('mdm.salary_component', function (c) { return c.code === code; }).length) errs.push({ field: 'code', message: 'Already in use' });
  if (!name) errs.push({ field: 'name', message: 'Give the name' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var vals = { name: name, in_wages: !!p.inWages, in_ot_rate: !!p.inOtRate, prorate: p.prorate !== false, taxable: p.taxable !== false, sort_order: Number(p.order) || 0, status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run('salary_component_save', user, function (tx) { if (old) tx.update('mdm.salary_component', old.id, vals, p.version); else { vals.code = code; tx.insert('mdm.salary_component', vals); } });
  return apiPaySetup_({}, user);
}
/** pay.rateSave {id?, scheme, state, from, to, rate, fixed, ceiling, period, validFrom, validTo, note}: a rate changed by notification is a new row with its date; the old row gets an end date. */
function apiPayRateSave_(p, user) {
  var old = p.id ? Store.get('mdm.statutory_rate', p.id) : null, errs = [], vf = dtDateIn_(p.validFrom), vt = p.validTo ? dtDateIn_(p.validTo) : '';
  var schemes = ['pf_employee', 'pf_employer', 'eps', 'edli', 'pf_admin', 'esi_employee', 'esi_employer', 'pt', 'lwf_employee', 'lwf_employer', 'tax_new', 'tax_old'];
  if (schemes.indexOf(p.scheme) < 0) errs.push({ field: 'scheme', message: 'Pick the scheme' });
  if (!vf || vf === 'bad') errs.push({ field: 'validFrom', message: 'Pick the date from which it applies' });
  if (vt === 'bad' || (vt && vf && vt < vf)) errs.push({ field: 'validTo', message: 'After the start' });
  if ((p.scheme === 'pt' || /^lwf/.test(p.scheme)) && !p.state) errs.push({ field: 'state', message: 'Pick the state' });
  var num = function (v) { return v === '' || v === null || v === undefined ? '' : Number(v); };
  ['from', 'to', 'rate', 'fixed', 'ceiling'].forEach(function (k) { var v = num(p[k]); if (v !== '' && (isNaN(v) || v < 0)) errs.push({ field: k, message: 'A number of 0 or more' }); });
  if (num(p.rate) === '' && num(p.fixed) === '') errs.push({ field: 'rate', message: 'Give a rate or a fixed amount' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var vals = { scheme: p.scheme, state_code: p.state || '', slab_from: num(p.from), slab_to: num(p.to), rate: num(p.rate), fixed_amount: num(p.fixed), wage_ceiling: num(p.ceiling), period: ['monthly', 'half_yearly', 'yearly'].indexOf(p.period) >= 0 ? p.period : 'monthly',
    valid_from: vf, valid_to: vt || '', note: String(p.note || '').trim(), status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run('statutory_rate_save', user, function (tx) { if (old) tx.update('mdm.statutory_rate', old.id, vals, p.version); else tx.insert('mdm.statutory_rate', vals); });
  return apiPaySetup_({}, user);
}

/* ---------------------------------------------------------------- tax declarations */
function dtTaxOut_(t) {
  var u = t.verified_by ? Store.get('mdm.user', t.verified_by) : null;
  return { id: t.id, version: t.version, year: dtNum_(t.tax_year), regime: t.regime, deductions: dtNum_(t.deductions), hra: dtNum_(t.hra_exemption), otherIncome: dtNum_(t.other_income),
    prevIncome: dtNum_(t.prev_employer_income), prevTds: dtNum_(t.prev_employer_tds), detail: dtPayJson_(t.detail, {}), status: t.status, verifiedBy: u ? u.display_name : '' };
}
/** pay.taxSave {year, regime, deductions, hra, otherIncome, prevIncome, prevTds, detail}: the employee's own declaration; HR verifies it before payroll uses the amounts. */
/** Salary of earlier years paid this year, as declared (Form 39). */
function dtTaxDetail_(p, year, errs) {
  var d = p.detail || {}, out = []; if (!Array.isArray(p.relief)) return d;
  p.relief.forEach(function (x) {
    if (!dtNum_(x.amount) && !dtNum_(x.taxable)) return; var y = Math.round(dtNum_(x.year));
    if (!(y < year && y >= year - 5)) errs.push({ field: 'relief', message: 'Pick the year the salary belongs to' }); else if (out.some(function (z) { return z.year === y; })) errs.push({ field: 'relief', message: 'A year is there twice' });
    if (!(dtNum_(x.amount) > 0) || dtNum_(x.taxable) < 0) errs.push({ field: 'relief', message: 'Enter the arrears and the taxable income of that year' });
    out.push({ year: y, taxable: dtR0_(dtNum_(x.taxable)), regime: x.regime === 'old' ? 'old' : 'new', amount: dtR0_(dtNum_(x.amount)) });
  });
  d.relief = out; return d;
}
function apiPayTaxSave_(p, user) {
  var me = dtEmpOf_(user); if (!me) throw new DtError('no_access', 'Only employees declare');
  var year = Number(p.year) || dtTaxYear_(dtIstYmd_(dtAttNow_()).slice(0, 7)), errs = [];
  if (['new', 'old'].indexOf(p.regime) < 0) errs.push({ field: 'regime', message: 'Pick the regime' });
  var n = function (k) { var v = Number(p[k] || 0); if (isNaN(v) || v < 0) errs.push({ field: k, message: 'An amount of 0 or more' }); return dtR2_(v); };
  var vals = { employee_id: me.id, tax_year: year, regime: p.regime, deductions: n('deductions'), hra_exemption: n('hra'), other_income: n('otherIncome'), prev_employer_income: n('prevIncome'), prev_employer_tds: n('prevTds'),
    detail: JSON.stringify(dtTaxDetail_(p, year, errs)), status: 'submitted', verified_by: '', verified_at: '' };
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var old = Store.find('hr.tax_declaration', function (t) { return t.employee_id === me.id && dtNum_(t.tax_year) === year; })[0];
  Tx.run('tax_declaration', user, function (tx) {
    if (old) tx.update('hr.tax_declaration', old.id, vals, p.version); else tx.insert('hr.tax_declaration', vals);
    dtUsersWith_(user, 'hr.tax_declaration.verify').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, dtEmpName_(me) + ' sent a tax declaration for ' + year + '-' + String(year + 1).slice(2) + '.', 'payroll'); });
  });
  return apiPayMine_({}, user);
}
function apiPayTaxList_(p, user) {
  return Store.find('hr.tax_declaration', function (t) { return !p.year || dtNum_(t.tax_year) === Number(p.year); }).map(function (t) { var e = Store.get('mdm.employee', t.employee_id) || {}; var o = dtTaxOut_(t); o.employee = dtEmpName_(e); o.code = e.employee_code; o.employeeId = e.id; return o; })
    .sort(function (a, b) { return a.status === b.status ? (a.code < b.code ? -1 : 1) : a.status === 'submitted' ? -1 : 1; });
}
function apiPayTaxVerify_(p, user) {
  var t = Store.get('hr.tax_declaration', p.id); if (!t) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user); if (me && me.id === t.employee_id) throw new DtError('no_access', 'Someone else must verify your own declaration');
  var ch = { status: 'verified', verified_by: user.id, verified_at: new Date() };
  ['deductions', 'hra', 'otherIncome', 'prevIncome', 'prevTds'].forEach(function (k) { if (p[k] !== undefined && p[k] !== '') ch[{ deductions: 'deductions', hra: 'hra_exemption', otherIncome: 'other_income', prevIncome: 'prev_employer_income', prevTds: 'prev_employer_tds' }[k]] = dtR2_(Number(p[k])); });
  Tx.run('tax_verify', user, function (tx) {
    tx.update('hr.tax_declaration', t.id, ch, p.version);
    dtNotifyEmp_(tx, t.employee_id, 'Your tax declaration for ' + t.tax_year + '-' + String(Number(t.tax_year) + 1).slice(2) + ' is verified; payroll now uses it.', 'my_pay');
  });
  return apiPayTaxList_({ year: t.tax_year }, user);
}
