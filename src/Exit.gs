/**
 * Drop 8.5: separation and the full and final settlement (HR schema, "Separation and full and final settlement"; HRMS study, Drop 8.5).
 *
 * A separation is raised by the employee (resign, in self-service) or by HR (any kind). Two routes out:
 *  - notice: resignation, retirement, end of contract, retrenchment. The line manager accepts a resignation, HR approves and sets the last
 *    working day (retrenchment: the Owner or GM). The person is on notice until that day; the nightly job ends their sign-in on the day.
 *  - immediate: termination and dismissal (Owner or GM approve), death and absconding (HR). Access ends as soon as it is approved.
 * Nobody approves a separation they raised, or their own.
 *
 * On approval the exit clearance is drawn up from every schema: assets with the person, loans and advances, open purchase requests,
 * approvals waiting for them, delegations, customers they look after, and their sign-in. Each department clears its own rows or marks an
 * amount to recover from the settlement; waiving one needs the Owner, GM or HR manager. A laptop not yet returned never holds up cutting access.
 *
 * The settlement is a payroll run of kind full_and_final for one person, for the month of the last working day: salary to the last day,
 * overtime and leave already encashed (the monthly engine, dtPayCalc_), plus encashment of the leave balance, gratuity, statutory bonus for
 * the year so far, notice pay or notice recovery, retrenchment compensation, less loans and advances still owed and items to recover, with
 * income tax worked out again on the whole. It is due two working days after the last working day (Code on Wages, s.17(2)).
 * It then goes the usual way: approved (not by the preparer; only once every clearance row is decided), released, posted, paid.
 * On payment the separation is settled and the relieving and experience letters can be made.
 *
 * Statutory figures are settings (gratuity ceiling and years, bonus limits, tax exemptions), so a notification is a setting, not a change of code.
 */
var EXIT_ACTIONS = {
  'exit.home': { fn: function (p, u) { return apiExitHome_(p, u); } },
  'exit.get': { fn: function (p, u) { return apiExitGet_(p, u); } },
  'exit.mine': { fn: function (p, u) { return apiExitMine_(p, u); } },
  'exit.resign': { fn: function (p, u) { return apiExitResign_(p, u); } },
  'exit.raise': { fn: function (p, u) { return apiExitRaise_(p, u); }, p: 'hr.separation.create' },
  'exit.accept': { fn: function (p, u) { return apiExitAccept_(p, u); } },
  'exit.decide': { fn: function (p, u) { return apiExitDecide_(p, u); }, any: ['hr.separation.approve', 'hr.separation.approve_top'] },
  'exit.withdraw': { fn: function (p, u) { return apiExitWithdraw_(p, u); } },
  'exit.revoke': { fn: function (p, u) { return apiExitRevoke_(p, u); }, any: ['hr.separation.approve', 'hr.separation.approve_top'] },
  'exit.extend': { fn: function (p, u) { return apiExitExtend_(p, u); }, p: 'hr.separation.edit' },
  'exit.clear': { fn: function (p, u) { return apiExitClear_(p, u); }, any: ['hr.exit_clearance.clear', 'hr.exit_clearance.waive'] },
  'exit.clearAdd': { fn: function (p, u) { return apiExitClearAdd_(p, u); }, p: 'hr.separation.edit' },
  'exit.interview': { fn: function (p, u) { return apiExitInterview_(p, u); }, p: 'hr.separation.edit' },
  'exit.settle': { fn: function (p, u) { return apiExitSettle_(p, u); }, p: 'hr.payroll_run.create' },
  'exit.letter': { fn: function (p, u) { return apiExitLetter_(p, u); } }
};

var EXIT_KIND_ = { resignation: 'resigned', retirement: 'retired', end_of_contract: 'contract_ended', termination: 'terminated', dismissal: 'dismissed', retrenchment: 'retrenched', death: 'deceased', absconding: 'absconded', transfer: 'transferred' };
var EXIT_IMMEDIATE_ = ['termination', 'dismissal', 'death', 'absconding'];
var EXIT_TOP_ = ['termination', 'dismissal', 'retrenchment'];
var EXIT_OPEN_ = ['raised', 'accepted', 'approved'];

/* ---------------------------------------------------------------- small helpers */
function dtExitToday_() { return dtIstYmd_(dtAttNow_()); }
function dtExitNum_(user, key, dflt) { var v = Number(dtSetting_(user, key, String(dflt))); return isNaN(v) ? dflt : v; }
function dtExitUser_(id) { var u = id ? Store.get('mdm.user', id) : null; return u ? (u.display_name || '') : ''; }
function dtExitUserOf_(emp) { return Store.find('mdm.user', function (x) { return x.employee_id === emp.id; })[0] || null; }
function dtExitNotice_(emp, user) { var n = emp.notice_period_days === '' || emp.notice_period_days === undefined ? NaN : Number(emp.notice_period_days); return isNaN(n) ? dtExitNum_(user, 'exit.notice_days', 30) : n; }
/** The working day count after a date: Sundays and the person's holidays skipped. */
function dtExitWorkingDaysAfter_(emp, ymd, n) {
  var d = ymd, left = n, guard = 0;
  while (left > 0 && guard++ < 60) {
    d = dtYmdAdd_(d, 1);
    var off = dtYmdDate_(d).getDay() === 0;
    if (!off && typeof dtAttPlan_ === 'function') { try { var pl = dtAttPlan_(emp, d, true); off = pl.kind === 'holiday'; } catch (e) { off = false; } }
    if (!off) left--;
  }
  return d;
}
/** Days of service, and completed years with a part-year over six months counted as a year (Social Security (Central) Rules, rule 33). */
function dtExitService_(joinYmd, lastYmd) {
  var a = dtYmdDate_(joinYmd), b = dtYmdDate_(dtYmdAdd_(lastYmd, 1));
  var months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()); if (b.getDate() < a.getDate()) months--;
  var years = Math.floor(months / 12), rest = months - years * 12;
  var anchor = new Date(a.getFullYear(), a.getMonth() + months, a.getDate()), extraDays = Math.round((b - anchor) / 864e5);
  var over6 = rest > 6 || (rest === 6 && extraDays > 0);
  return { days: Math.round((b - a) / 864e5), years: years, months: rest, extraDays: extraDays, counted: years + (over6 ? 1 : 0) };
}
/** Monthly wages under the Labour Codes from the salary in force on a day: components counted as wages, plus allowances above half of pay. */
function dtExitWages_(empId, ymd) {
  var s = dtPaySalaryOn_(dtPaySalaries_(empId), ymd); if (!s) return { wages: 0, gross: 0, salary: null };
  var inW = 0, ex = 0; dtPayComponents_(true).forEach(function (c) { var v = dtNum_(s.comp[c.code]); if (dtBool_(c.in_wages)) inW += v; else ex += v; });
  var all = inW + ex, deemed = Math.max(0, ex - all / 2);
  return { wages: dtR0_(inW + deemed), gross: dtR0_(all), salary: s };
}

/* ---------------------------------------------------------------- gratuity and bonus */
/**
 * Gratuity (Code on Social Security, s.53): 15 days' wages for each completed year, a part-year over six months counting as a year;
 * wages = the last drawn wages as the Code defines them, a day's wages being a month's ÷ 26. Payable after five years of continuous service,
 * after the setting's years for fixed-term staff, and with no minimum on death or disablement. Capped at the notified ceiling.
 */
function dtGratuity_(user, emp, lastYmd, sepKind) {
  // continuous service from the group company the person came from, when it was carried over (Drop 8.6.2)
  var svc = dtExitService_(dtYmd_(emp.service_from || emp.join_date), lastYmd), w = dtExitWages_(emp.id, lastYmd);
  var minYears = emp.employment_type === 'fixed_term' ? dtExitNum_(user, 'pay.gratuity_fixed_term_years', 1) : dtExitNum_(user, 'pay.gratuity_years', 5);
  var noMin = sepKind === 'death', eligible = noMin ? svc.days > 0 : (svc.years + svc.months / 12 + svc.extraDays / 365) >= minYears;
  var years = svc.counted, raw = dtR0_(15 * w.wages / 26 * years), ceil = dtExitNum_(user, 'pay.gratuity_ceiling', 2000000);
  var amount = eligible ? Math.min(raw, ceil) : 0;
  return { eligible: eligible, service: svc, minYears: minYears, wages: w.wages, years: years, amount: amount, capped: eligible && raw > ceil, ceiling: ceil,
    reason: eligible ? '' : 'Service of ' + svc.years + ' year(s) ' + svc.months + ' month(s) is less than the ' + minYears + ' year(s) needed' };
}
/** The accounting year (April to March) of a day: 2026 = April 2026 to March 2027. */
function dtBonusYear_(ymd) { var y = Number(ymd.slice(0, 4)), m = Number(ymd.slice(5, 7)); return m >= 4 ? y : y - 1; }
/**
 * Statutory bonus for an accounting year from the person's posted payslips (Code on Wages, s.26; notifications of 25 Aug 2026):
 * eligible when wages are within ₹21,000 a month and the person worked at least 30 days in the year; worked on wages up to ₹7,000 a month
 * (or the minimum wage, if higher). extra = this month's payslip data not yet posted (the settlement's own salary).
 */
function dtBonusFor_(user, emp, year, extra) {
  var from = year + '-04', to = (year + 1) + '-03', months = {}, warnings = [];
  var put = function (period, d) { var m = months[period] = months[period] || { wages: 0, days: 0, basis: 0 }; m.wages += dtNum_((d.wages || {}).codeWages); m.days += dtNum_(d.paidDays); m.basis = Math.max(m.basis, dtNum_(d.basisDays)); };
  dtPayHistory_(emp.id).forEach(function (h) {
    if (h.period < from || h.period > to || h.run.run_kind === 'bonus' || ['posted', 'paid'].indexOf(h.run.status) < 0) return;
    put(h.period, h.data);
  });
  if (extra && extra.period >= from && extra.period <= to) put(extra.period, extra);
  var limit = dtExitNum_(user, 'pay.bonus_eligible_wages', 21000), ceil = Math.max(dtExitNum_(user, 'pay.bonus_calc_ceiling', 7000), dtExitNum_(user, 'pay.bonus_min_wage_monthly', 0));
  var pct = dtExitNum_(user, 'pay.bonus_pct', 8.33), keys = Object.keys(months).sort(), days = 0, base = 0, over = 0, list = [];
  keys.forEach(function (k) {
    // eligibility goes by the month's wage rate (the salary in force at the month's end), not by what a part month earned
    var m = months[k], r = dtPeriodRange_(k), rate = dtExitWages_(emp.id, r.to).wages || m.wages; days += m.days;
    if (rate > limit) { over++; list.push({ period: k, wages: dtR0_(m.wages), rate: rate, counted: 0 }); return; }
    var part = m.basis ? Math.min(1, m.days / m.basis) : 1, c = Math.min(m.wages, ceil * part); base += c; list.push({ period: k, wages: dtR0_(m.wages), rate: rate, counted: dtR0_(c) });
  });
  if (over) warnings.push(over + ' month(s) with wages above ₹' + limit + ' are left out of the bonus');
  var eligible = days >= dtExitNum_(user, 'pay.bonus_min_days', 30) && base > 0;
  return { year: year, pct: pct, months: list, days: dtR2_(days), base: dtR0_(base), ceiling: ceil, limit: limit, eligible: eligible, amount: eligible ? dtR0_(base * pct / 100) : 0, warnings: warnings };
}

/* ---------------------------------------------------------------- reading */
function dtSepOut_(s, user) {
  var e = Store.get('mdm.employee', s.employee_id) || {}, pos = Store.get('mdm.position', e.position_id), run = s.payroll_run_id ? Store.get('hr.payroll_run', s.payroll_run_id) : null;
  var rc = s.reason_code ? Store.find('mdm.reason_code', function (r) { return r.kind === 'separation' && r.code === s.reason_code; })[0] : null;
  return { id: s.id, version: s.version, employeeId: s.employee_id, employee: dtEmpName_(e), code: e.employee_code || '', position: dtPosTitle_(pos), type: e.employment_type || '', joined: dtYmd_(e.join_date),
    kind: s.kind, route: s.route, noticeOn: dtYmd_(s.notice_received_on), noticeDays: s.notice_period_days === '' ? '' : dtNum_(s.notice_period_days), requested: dtYmd_(s.requested_last_day),
    proposed: dtYmd_(s.proposed_last_day), lastDay: dtYmd_(s.approved_last_day) || dtYmd_(s.proposed_last_day), approvedLastDay: dtYmd_(s.approved_last_day), extension: dtNum_(s.notice_extension_days),
    shortfall: dtNum_(s.notice_shortfall_days), noticeSettlement: s.notice_settlement || '', reason: s.reason_code || '', reasonLabel: rc ? rc.label : '', note: s.reason_note || '', misconduct: dtBool_(s.misconduct),
    rehire: s.rehire_eligible || '', interview: dtPayJson_(s.exit_interview, null), raisedBy: dtExitUser_(s.raised_by), byEmployee: dtBool_(s.raised_by_employee), acceptedBy: dtExitUser_(s.accepted_by),
    approvedBy: dtExitUser_(s.approved_by), decisionNote: s.decision_note || '', due: dtYmd_(s.settlement_due_on), runId: s.payroll_run_id || '', runStatus: run ? run.status : '', net: run ? dtNum_(run.net_total) : '',
    settledOn: dtYmd_(s.settled_on), letters: Object.keys(dtPayJson_(s.letters, {})), history: dtPayJson_(s.history, []), status: s.status, empStatus: e.status || '',
    transfer: s.kind === 'transfer' ? { to: dtCoName_(Store.get('mdm.company', s.to_company_id)), carryService: dtBool_(s.carry_service), carryLeave: dtBool_(s.carry_leave), carryLoans: dtBool_(s.carry_loans),
      carried: dtPayJson_(s.carried, null), joined: !!s.joined_employee_id, takenOver: s.taken_over_at || '' } : null };
}
function dtSepFind_(id) { var s = Store.get('hr.separation', id); if (!s) throw new DtError('not_found', 'Not found'); return s; }
/** Who may see a separation: HR, a department that clears its items, the person's line managers, the person. */
function dtSepCanSee_(user, s) {
  if (user.can('hr.separation.view') || user.can('hr.exit_clearance.clear')) return true;
  var me = dtEmpOf_(user); if (!me) return false;
  if (me.id === s.employee_id) return true;
  var e = Store.get('mdm.employee', s.employee_id); return !!e && dtLineManagers_(e).some(function (x) { return x.id === me.id; });
}
function dtSepIsLine_(user, s) { var me = dtEmpOf_(user), e = Store.get('mdm.employee', s.employee_id); return !!(me && e && dtLineManagers_(e).some(function (x) { return x.id === me.id; })); }
function dtSepCanDecide_(user, s) {
  var me = dtEmpOf_(user);
  if (me && me.id === s.employee_id) return false;
  if (s.raised_by === user.id) return false;
  return EXIT_TOP_.indexOf(s.kind) >= 0 ? user.can('hr.separation.approve_top') : user.can('hr.separation.approve');
}
/** exit.home {status?}: the separations a person may see, and those waiting for them. */
function apiExitHome_(p, user) {
  var rows = Store.find('hr.separation', function (s) { return !s.deleted_at; }).filter(function (s) { return dtSepCanSee_(user, s); })
    .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
  var waiting = rows.filter(function (s) {
    if (s.status === 'raised' && s.kind === 'resignation' && dtSepIsLine_(user, s)) return true;
    if ((s.status === 'raised' || s.status === 'accepted') && dtSepCanDecide_(user, s)) return true;
    return s.status === 'approved' && user.can('hr.exit_clearance.clear') && Store.find('hr.exit_clearance', function (c) { return c.separation_id === s.id && c.status === 'open' && dtClearMine_(user, c); }).length > 0;
  }).map(function (s) { return s.id; });
  return { rows: rows.map(function (s) { return dtSepOut_(s, user); }), waiting: waiting,
    reasons: Store.find('mdm.reason_code', function (r) { return r.kind === 'separation' && dtBool_(r.active); }).map(function (r) { return { code: r.code, label: r.label }; }),
    kinds: dtChoices_('hr.separation', 'kind').filter(function (k) { return k !== 'transfer' || dtTrCompanies_(user).length; }), companies: dtTrCompanies_(user), can: { raise: user.can('hr.separation.create') } };
}
/** Is a clearance row one this person's department clears. */
function dtClearMine_(user, c) {
  if (user.can('hr.exit_clearance.waive')) return true;
  var dept = { D2: ['ACC_MGR', 'ACCOUNTANT'], D3: ['SALES_MGR'], D4: ['STORE_MGR'], D6: ['HR_MGR', 'HR_EXEC'], D1: ['OWNER', 'GM'], D7: ['RND_HEAD'] }[c.department_code] || [];
  return (user.roles || []).some(function (r) { return dept.indexOf(r) >= 0; });
}
function dtClearOut_(c, user) {
  return { id: c.id, version: c.version, department: c.department_code, source: c.source, item: c.item, amount: c.amount_recoverable === '' ? '' : dtNum_(c.amount_recoverable), status: c.status,
    by: dtExitUser_(c.cleared_by), at: c.cleared_at || '', note: c.note || '', mine: dtClearMine_(user, c) && user.can('hr.exit_clearance.clear'), fixed: c.source === 'loan' || c.source === 'access' };
}
/** exit.get {id}: one separation with its clearance, the settlement and what the person may do. */
function apiExitGet_(p, user) {
  var s = dtSepFind_(p.id); if (!dtSepCanSee_(user, s)) throw new DtError('no_access', 'msg.no_access');
  if (s.status === 'approved' || s.status === 'settled') dtClearSync_(s, user);
  s = Store.get('hr.separation', s.id);
  var me = dtEmpOf_(user), own = me && me.id === s.employee_id, hr = user.can('hr.separation.view') || user.can('hr.exit_clearance.clear');
  var out = dtSepOut_(s, user);
  if (own && !hr) { delete out.interview; delete out.misconduct; delete out.rehire; delete out.decisionNote; }
  var clear = hr ? Store.find('hr.exit_clearance', function (c) { return c.separation_id === s.id; }).map(function (c) { return dtClearOut_(c, user); }) : [];
  var lastDay = out.lastDay, e = Store.get('mdm.employee', s.employee_id), today = dtExitToday_();
  return { sep: out, clearance: clear, preview: hr && s.status !== 'withdrawn' && s.status !== 'rejected' && e ? dtExitPreview_(user, s, e) : null,
    can: {
      accept: s.status === 'raised' && s.kind === 'resignation' && dtSepIsLine_(user, s) && !own,
      decide: (s.status === 'raised' || s.status === 'accepted') && dtSepCanDecide_(user, s),
      withdraw: (s.status === 'raised' || s.status === 'accepted') && (own || s.raised_by === user.id || user.can('hr.separation.edit')),
      revoke: s.status === 'approved' && lastDay > today && !s.payroll_run_id && dtSepCanDecide_(user, s),
      extend: s.status === 'approved' && s.route === 'notice' && lastDay >= today && user.can('hr.separation.edit') && !s.payroll_run_id,
      interview: user.can('hr.separation.edit') && s.status !== 'withdrawn' && s.status !== 'rejected',
      addItem: user.can('hr.separation.edit') && s.status === 'approved',
      settle: user.can('hr.payroll_run.create') && s.status === 'approved' && (!s.payroll_run_id || ['calculated', 'cancelled'].indexOf((Store.get('hr.payroll_run', s.payroll_run_id) || {}).status) >= 0),
      transfer: s.kind === 'transfer' && (s.status === 'approved' || s.status === 'settled') && (hr || own),
      letters: s.status === 'settled' && s.kind !== 'transfer' && (hr || own), experience: (s.status === 'settled' || (s.status === 'approved' && e && e.status === 'exited')) && (hr || own)
    } };
}
/** A rough settlement before it is worked out properly: gratuity, leave balance, notice and loans, for the screen. */
function dtExitPreview_(user, s, e) {
  var last = dtYmd_(s.approved_last_day) || dtYmd_(s.proposed_last_day); if (!last) return null;
  var g = dtGratuity_(user, e, last, s.kind), owed = 0;
  Store.find('hr.employee_account', function (a) { return a.employee_id === e.id && a.status === 'running'; }).forEach(function (a) { owed += dtLoanOutstanding_(a); });
  var leave = dtExitLeave_(user, e, last);
  return { lastDay: last, gratuity: { eligible: g.eligible, amount: g.amount, years: g.years, reason: g.reason, service: g.service }, leave: leave.lines, owed: dtR0_(owed) };
}
/** exit.mine: the person's own separation, if any, and their notice period. */
function apiExitMine_(p, user) {
  var me = dtEmpOf_(user); if (!me) return { sep: null, notice: 0, can: {} };
  var s = Store.find('hr.separation', function (x) { return x.employee_id === me.id && !x.deleted_at && ['withdrawn', 'rejected', 'revoked'].indexOf(x.status) < 0; })
    .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); })[0];
  var notice = dtExitNotice_(me, user), today = dtExitToday_();
  return { sep: s ? apiExitGet_({ id: s.id }, user) : null, notice: notice, proposed: dtYmdAdd_(today, Math.max(0, notice - 1)), today: today,
    reasons: Store.find('mdm.reason_code', function (r) { return r.kind === 'separation' && dtBool_(r.active) && ['misconduct', 'performance', 'redundancy'].indexOf(r.code) < 0; }).map(function (r) { return { code: r.code, label: r.label }; }),
    can: { resign: !s && me.status === 'active' } };
}

/* ---------------------------------------------------------------- raising */
function dtSepHistory_(s, step, user, note) { var h = dtPayJson_(s && s.history, []); h.push({ step: step, by: user.name || dtExitUser_(user.id), at: dtAttNow_().toISOString(), note: note || '' }); return JSON.stringify(h); }
function dtSepNew_(user, emp, v) {
  if (Store.find('hr.separation', function (x) { return x.employee_id === emp.id && EXIT_OPEN_.indexOf(x.status) >= 0; }).length) throw new DtError('invalid', 'A separation is already open for ' + dtEmpName_(emp));
  if (emp.status === 'exited') throw new DtError('invalid', dtEmpName_(emp) + ' has already left');
  var saved;
  Tx.run('separation_raise', user, function (tx) {
    v.history = dtSepHistory_(null, 'raised', user, v.reason_note);
    saved = tx.insert('hr.separation', v);
    tx.log('mdm.employee', emp.id, 'update', 'Separation raised: ' + v.kind + ', last day ' + dtFmt_(v.proposed_last_day));
    var who = dtEmpName_(emp), msg = (v.raised_by_employee ? who + ' has resigned' : 'Separation of ' + who + ' (' + String(v.kind).replace(/_/g, ' ') + ')') + '. Last working day proposed: ' + dtFmt_(v.proposed_last_day) + '.';
    var told = {};
    if (v.kind === 'resignation') dtLineManagers_(emp).forEach(function (m) { var u = dtExitUserOf_(m); if (u && !told[u.id]) { told[u.id] = 1; dtNotify_(tx, u.id, msg + ' Accept or talk to them.', 'exits'); } });
    dtUsersWith_(user, EXIT_TOP_.indexOf(v.kind) >= 0 ? 'hr.separation.approve_top' : 'hr.separation.approve').forEach(function (u) { if (u.id !== user.id && !told[u.id]) { told[u.id] = 1; dtNotify_(tx, u.id, msg, 'exits'); } });
  });
  return saved;
}
/** exit.resign {requestedLastDay?, reason, note}: the employee resigns. The notice period runs from today. */
function apiExitResign_(p, user) {
  var me = dtEmpOf_(user); if (!me) throw new DtError('no_access', 'msg.no_access');
  var today = dtExitToday_(), notice = dtExitNotice_(me, user), proposed = dtYmdAdd_(today, Math.max(0, notice - 1)), req = p.requestedLastDay ? dtDateIn_(p.requestedLastDay) : '', errs = [];
  if (req === 'bad' || (req && dtYmd_(req) < today)) errs.push({ field: 'requestedLastDay', message: 'Pick a day from today' });
  if (!String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var s = dtSepNew_(user, me, { employee_id: me.id, kind: 'resignation', route: 'notice', notice_received_on: dtYmdDate_(today), notice_period_days: notice, requested_last_day: req ? dtYmdDate_(dtYmd_(req)) : '',
    proposed_last_day: dtYmdDate_(req && dtYmd_(req) < proposed ? dtYmd_(req) : proposed), reason_code: String(p.reason), reason_note: String(p.note || '').trim(), raised_by: user.id, raised_by_employee: true, status: 'raised' });
  return apiExitMine_({}, user);
}
/** exit.raise {employeeId, kind, noticeOn, lastDay, reason, note, misconduct}: HR raises any kind. */
function apiExitRaise_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId), errs = [], kind = p.kind, today = dtExitToday_();
  if (!e || e.deleted_at) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user); if (me && me.id === e.id) throw new DtError('no_access', 'Use Resign for your own separation');
  if (!EXIT_KIND_[kind]) errs.push({ field: 'kind', message: 'Pick the kind' });
  var on = p.noticeOn ? dtDateIn_(p.noticeOn) : dtYmdDate_(today); if (on === 'bad') errs.push({ field: 'noticeOn', message: 'Pick the date' });
  var last = p.lastDay ? dtDateIn_(p.lastDay) : ''; if (last === 'bad') errs.push({ field: 'lastDay', message: 'Pick the date' });
  if (!String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'msg.required' });
  // Drop 8.6.2: a transfer names the group company the person joins and their last day here; there is no notice to serve
  var to = kind === 'transfer' ? Store.get('mdm.company', p.toCompanyId) : null;
  if (kind === 'transfer' && (!to || to.id === user.companyId)) errs.push({ field: 'toCompanyId', message: 'Pick the group company' });
  if (kind === 'transfer' && !last) errs.push({ field: 'lastDay', message: 'Pick the last working day here' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (kind === 'transfer') {
    if (dtYmd_(last) < dtYmd_(e.join_date)) throw new DtError('invalid', 'invalid', [{ field: 'lastDay', message: 'Before the joining date' }]);
    dtSepNew_(user, e, { employee_id: e.id, kind: kind, route: 'notice', notice_received_on: on, notice_period_days: 0, requested_last_day: last, proposed_last_day: last, reason_code: String(p.reason), reason_note: String(p.note || '').trim(),
      raised_by: user.id, raised_by_employee: false, status: 'raised', to_company_id: to.id, carry_service: p.carryService !== false, carry_leave: p.carryLeave !== false, carry_loans: p.carryLoans !== false });
    return apiExitHome_({}, user);
  }
  var route = EXIT_IMMEDIATE_.indexOf(kind) >= 0 ? 'immediate' : 'notice', onY = dtYmd_(on), notice = route === 'notice' ? dtExitNotice_(e, user) : 0;
  var proposed = last ? dtYmd_(last) : (route === 'immediate' ? onY : dtYmdAdd_(onY, Math.max(0, notice - 1)));
  if (kind === 'end_of_contract' && !last && e.fixed_term_end_date) proposed = dtYmd_(e.fixed_term_end_date);
  if (proposed < dtYmd_(e.join_date)) throw new DtError('invalid', 'invalid', [{ field: 'lastDay', message: 'Before the joining date' }]);
  dtSepNew_(user, e, { employee_id: e.id, kind: kind, route: route, notice_received_on: on, notice_period_days: route === 'notice' ? notice : '', requested_last_day: last || '', proposed_last_day: dtYmdDate_(proposed),
    reason_code: String(p.reason), reason_note: String(p.note || '').trim(), misconduct: kind === 'dismissal' && !!p.misconduct, raised_by: user.id, raised_by_employee: false, status: 'raised' });
  return apiExitHome_({}, user);
}
/** exit.accept {id, version, note}: the line manager accepts a resignation. */
function apiExitAccept_(p, user) {
  var s = dtSepFind_(p.id);
  if (s.status !== 'raised' || s.kind !== 'resignation') throw new DtError('invalid', 'Only a resignation waiting for the line manager can be accepted');
  if (!dtSepIsLine_(user, s)) throw new DtError('no_access', 'msg.no_access');
  Tx.run('separation_accept', user, function (tx) {
    tx.update('hr.separation', s.id, { status: 'accepted', accepted_by: user.id, accepted_at: dtAttNow_(), history: dtSepHistory_(s, 'accepted', user, p.note) }, p.version);
    tx.log('hr.separation', s.id, 'acknowledge', 'Resignation accepted by the line manager' + (p.note ? ': ' + p.note : ''));
    dtNotifyEmp_(tx, s.employee_id, 'Your line manager has accepted your resignation. HR will confirm your last working day.', 'my_exit');
  });
  return apiExitGet_({ id: s.id }, user);
}
/** exit.withdraw {id, version}: the employee (or the raiser, or HR) withdraws before approval. */
function apiExitWithdraw_(p, user) {
  var s = dtSepFind_(p.id), me = dtEmpOf_(user), own = me && me.id === s.employee_id;
  if (s.status !== 'raised' && s.status !== 'accepted') throw new DtError('invalid', 'It is already ' + dtWordOf_(s.status) + '; ask HR to cancel it');
  if (!own && s.raised_by !== user.id && !user.can('hr.separation.edit')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('separation_withdraw', user, function (tx) {
    tx.update('hr.separation', s.id, { status: 'withdrawn', history: dtSepHistory_(s, 'withdrawn', user, p.note) }, p.version);
    tx.log('hr.separation', s.id, 'withdraw', 'Separation withdrawn' + (p.note ? ': ' + p.note : ''));
    if (!own) dtNotifyEmp_(tx, s.employee_id, 'The separation raised for you has been withdrawn.', 'my_exit');
  });
  return own ? apiExitMine_({}, user) : apiExitGet_({ id: s.id }, user);
}

/* ---------------------------------------------------------------- the decision */
/** exit.decide {id, version, decision: approve | reject, lastDay, noticeSettlement, note}. */
function apiExitDecide_(p, user) {
  var s = dtSepFind_(p.id), e = Store.get('mdm.employee', s.employee_id), today = dtExitToday_(), errs = [];
  if (s.status !== 'raised' && s.status !== 'accepted') throw new DtError('invalid', 'This separation is ' + dtWordOf_(s.status));
  if (!dtSepCanDecide_(user, s)) throw new DtError('no_access', EXIT_TOP_.indexOf(s.kind) >= 0 ? 'A ' + s.kind + ' is approved by the Owner or the General Manager, never by the person who raised it' : 'Someone other than the person who raised it must decide');
  if (p.decision === 'reject') {
    if (!String(p.note || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
    Tx.run('separation_reject', user, function (tx) {
      tx.update('hr.separation', s.id, { status: 'rejected', approved_by: user.id, approved_at: dtAttNow_(), decision_note: String(p.note).trim(), history: dtSepHistory_(s, 'rejected', user, p.note) }, p.version);
      tx.log('hr.separation', s.id, 'reject', 'Separation turned down: ' + p.note);
      dtNotifyEmp_(tx, s.employee_id, 'The separation was not approved: ' + p.note, 'my_exit');
      if (s.raised_by !== user.id) dtNotify_(tx, s.raised_by, 'Separation of ' + dtEmpName_(e) + ' turned down: ' + p.note, 'exits');
    });
    return apiExitGet_({ id: s.id }, user);
  }
  if (p.decision !== 'approve') throw new DtError('invalid', 'Approve or turn down');
  var last = p.lastDay ? dtDateIn_(p.lastDay) : dtYmdDate_(dtYmd_(s.proposed_last_day));
  if (!last || last === 'bad') errs.push({ field: 'lastDay', message: 'Pick the last working day' });
  else if (dtYmd_(last) < dtYmd_(e.join_date)) errs.push({ field: 'lastDay', message: 'Before the joining date' });
  var notice = dtNum_(s.notice_period_days), served = last && last !== 'bad' ? Math.round((dtYmdDate_(dtYmd_(last)) - dtYmdDate_(dtYmd_(s.notice_received_on))) / 864e5) + 1 : 0;
  var shortfall = s.route === 'notice' ? Math.max(0, notice - served) : 0;
  var settle = p.noticeSettlement || (shortfall ? (s.raised_by_employee || s.kind === 'resignation' ? 'recover' : 'pay_in_lieu') : 'none');
  if (['recover', 'waive', 'pay_in_lieu', 'none'].indexOf(settle) < 0) errs.push({ field: 'noticeSettlement', message: 'Pick how the notice is settled' });
  if (shortfall && settle === 'none') errs.push({ field: 'noticeSettlement', message: shortfall + ' day(s) of notice are not served: recover, waive or pay in lieu' });
  if (s.kind === 'retrenchment' && shortfall && settle !== 'pay_in_lieu') errs.push({ field: 'noticeSettlement', message: 'A retrenchment needs a month\'s notice or wages in lieu of it' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var lastY = dtYmd_(last), now = lastY <= today, u = dtExitUserOf_(e), due = dtExitWorkingDaysAfter_(e, lastY, dtExitNum_(user, 'exit.settle_working_days', 2));
  if (u && dtBool_(u.is_protected)) throw new DtError('no_access', 'msg.no_access');
  Tx.run('separation_approve', user, function (tx) {
    tx.update('hr.separation', s.id, { status: 'approved', approved_by: user.id, approved_at: dtAttNow_(), approved_last_day: dtYmdDate_(lastY), notice_shortfall_days: shortfall, notice_settlement: settle,
      settlement_due_on: dtYmdDate_(due), decision_note: String(p.note || '').trim(), history: dtSepHistory_(s, 'approved', user, 'Last working day ' + dtFmt_(lastY) + (p.note ? ': ' + p.note : '')) }, p.version);
    dtExitApply_(tx, user, s, e, u, lastY, now);
    tx.log('hr.separation', s.id, 'approve', 'Separation approved: ' + s.kind + ', last working day ' + dtFmt_(lastY) + (shortfall ? ', notice short by ' + shortfall + ' day(s), ' + settle.replace(/_/g, ' ') : ''));
    dtNotifyEmp_(tx, s.employee_id, 'Your last working day is confirmed: ' + dtFmt_(lastY) + '. Your settlement is due by ' + dtFmt_(due) + '.', 'my_exit');
    if (s.raised_by !== user.id) dtNotify_(tx, s.raised_by, 'Separation of ' + dtEmpName_(e) + ' approved: last day ' + dtFmt_(lastY) + '.', 'exits');
    dtExitClearBuild_(tx, user, s, e, u);
    if (s.kind === 'transfer') dtTrNotifyIn_(tx, s.to_company_id, 'mdm.employee.create', dtEmpName_(e) + ' joins from ' + user.companyName + ' after ' + dtFmt_(lastY) + ': complete the joining under Employees', 'employees');
    var sent = {};
    ['hr.exit_clearance.clear', 'hr.payroll_run.create'].forEach(function (perm) { dtUsersWith_(user, perm).forEach(function (x) { if (x.id !== user.id && !sent[x.id]) { sent[x.id] = 1; dtNotify_(tx, x.id, 'Exit clearance of ' + dtEmpName_(e) + ': last day ' + dtFmt_(lastY) + ', settlement due ' + dtFmt_(due) + '.', 'exits'); } }); });
  });
  if (now && u && s.kind !== 'transfer') Auth.endSessions(u.id, 'employee_exit');
  return apiExitGet_({ id: s.id }, user);
}
/** The employee record follows the approved separation: on notice until the last day, then exited (the nightly job does it on the day). */
function dtExitApply_(tx, user, s, e, u, lastY, now) {
  tx.update('mdm.employee', e.id, { exit_date: dtYmdDate_(lastY), exit_kind: EXIT_KIND_[s.kind], status: now ? 'exited' : 'on_notice' });
  tx.log('mdm.employee', e.id, 'update', 'Exit: ' + EXIT_KIND_[s.kind] + ' on ' + dtFmt_(lastY));
  if (now) dtExitNow_(tx, e, u, EXIT_KIND_[s.kind]);
  else if (e.status !== 'on_notice' && s.kind !== 'transfer' && typeof dtLeaveForfeit_ === 'function') { var gone = dtLeaveForfeit_(tx, user, e); if (gone.length) tx.log('mdm.employee', e.id, 'update', 'Leave given up on going on notice: ' + gone.join(', ')); }
}
/** exit.revoke {id, version, reason}: an approved separation called off before the last day; the person is active again. */
function apiExitRevoke_(p, user) {
  var s = dtSepFind_(p.id), e = Store.get('mdm.employee', s.employee_id), today = dtExitToday_();
  if (s.status !== 'approved' || dtYmd_(s.approved_last_day) <= today) throw new DtError('invalid', 'Only an approved separation before the last working day can be cancelled');
  if (s.payroll_run_id) throw new DtError('invalid', 'Cancel the settlement first');
  if (!dtSepCanDecide_(user, s)) throw new DtError('no_access', 'msg.no_access');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('separation_revoke', user, function (tx) {
    tx.update('hr.separation', s.id, { status: 'revoked', history: dtSepHistory_(s, 'revoked', user, p.reason) }, p.version);
    tx.update('mdm.employee', e.id, { exit_date: '', exit_kind: '', status: 'active' });
    Store.find('hr.exit_clearance', function (c) { return c.separation_id === s.id && c.status === 'open'; }).forEach(function (c) { tx.update('hr.exit_clearance', c.id, { status: 'cleared', note: 'Separation cancelled' }); });
    tx.log('hr.separation', s.id, 'cancel', 'Separation cancelled before the last day: ' + p.reason + '. Leave given up on going on notice is not given back automatically: correct the balance if it should be.');
    dtNotifyEmp_(tx, s.employee_id, 'Your separation has been cancelled: you stay with us.', 'my_exit');
  });
  return apiExitGet_({ id: s.id }, user);
}
/** exit.extend {id, version, days, reason}: leave taken during notice, or agreed: the last working day moves on. */
function apiExitExtend_(p, user) {
  var s = dtSepFind_(p.id), n = Math.round(Number(p.days)), today = dtExitToday_();
  if (s.status !== 'approved' || s.route !== 'notice' || s.payroll_run_id) throw new DtError('invalid', 'Only a notice that is running can be extended');
  if (dtYmd_(s.approved_last_day) < today) throw new DtError('invalid', 'The last working day has passed');
  if (!(n > 0 && n <= 180)) throw new DtError('invalid', 'invalid', [{ field: 'days', message: 'Days to add, 1 to 180' }]);
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  var e = Store.get('mdm.employee', s.employee_id), last = dtYmdAdd_(dtYmd_(s.approved_last_day), n), due = dtExitWorkingDaysAfter_(e, last, dtExitNum_(user, 'exit.settle_working_days', 2));
  Tx.run('separation_extend', user, function (tx) {
    tx.update('hr.separation', s.id, { approved_last_day: dtYmdDate_(last), notice_extension_days: dtNum_(s.notice_extension_days) + n, settlement_due_on: dtYmdDate_(due), history: dtSepHistory_(s, 'extended', user, n + ' day(s): ' + p.reason) }, p.version);
    tx.update('mdm.employee', e.id, { exit_date: dtYmdDate_(last) });
    tx.log('hr.separation', s.id, 'update', 'Notice extended by ' + n + ' day(s) to ' + dtFmt_(last) + ': ' + p.reason);
    dtNotifyEmp_(tx, s.employee_id, 'Your last working day has moved to ' + dtFmt_(last) + ': ' + p.reason, 'my_exit');
  });
  return apiExitGet_({ id: s.id }, user);
}

/* ---------------------------------------------------------------- clearance */
/** The clearance rows, drawn up from every schema when the separation is approved. */
function dtExitClearBuild_(tx, user, s, e, u) {
  var rows = [], add = function (dept, source, table, id, item, amount, status) { rows.push({ separation_id: s.id, employee_id: e.id, department_code: dept, source: source, source_table: table || '', source_id: id || '', item: item, amount_recoverable: amount === '' || amount === undefined ? '' : dtR2_(amount), status: status || 'open', note: '' }); };
  Store.find('hr.asset_issue', function (a) { return a.employee_id === e.id && a.status === 'with_employee'; }).forEach(function (a) {
    var cost = dtNum_(a.unit_cost) * (dtNum_(a.qty) || 1);
    add('D6', 'asset', 'hr.asset_issue', a.id, 'Return: ' + a.description + (a.identifier ? ' (' + a.identifier + ')' : ''), cost || '', 'open');
  });
  if (Config.has('mdm.asset')) Store.find('mdm.asset', function (a) { return a.custodian_employee_id === e.id && a.status === 'in_use'; }).forEach(function (a) { add('D2', 'asset', 'mdm.asset', a.id, 'Hand over: ' + a.asset_no + ' ' + a.name, '', 'open'); });   // Drop 10.7
  Store.find('hr.employee_account', function (a) { return a.employee_id === e.id && a.status === 'running'; }).forEach(function (a) {
    if (s.kind === 'transfer' && dtBool_(s.carry_loans)) add('D2', 'loan', 'hr.employee_account', a.id, (a.kind === 'recovery' ? 'Recovery: ' : String(a.kind).replace(/_/g, ' ') + ': ') + a.purpose + ' — still owed, moves to ' + dtCoName_(Store.get('mdm.company', s.to_company_id)), '', 'cleared');
    else add('D2', 'loan', 'hr.employee_account', a.id, (a.kind === 'recovery' ? 'Recovery: ' : String(a.kind).replace(/_/g, ' ') + ': ') + a.purpose + ' — still owed, taken from the settlement', dtLoanOutstanding_(a), 'recover');
  });
  if (u) {
    Store.find('purchase.purchase_request', function (r) { return r.requested_by === u.id && ['draft', 'awaiting_approval', 'approved', 'acknowledged', 'deferred', 'part_done'].indexOf(r.status) >= 0 && !r.deleted_at; }).forEach(function (r) {
      add('D4', 'purchase_request', 'purchase.purchase_request', r.id, 'Purchase request ' + (r.pr_no || '') + ' is open: hand it over or close it', '', 'open');
    });
    var steps = Store.find('wf.approval_step', function (x) { return x.assignee_user_id === u.id && !x.decision; });
    if (steps.length) add('D6', 'approval', 'wf.approval_step', '', steps.length + ' approval(s) waiting for them: hand over with a delegation, or decide', '', 'open');
    var now = dtAttNow_();
    Store.find('wf.delegation', function (d) { return (d.from_user_id === u.id || d.to_user_id === u.id) && new Date(d.valid_to) > now && !d.deleted_at; }).forEach(function (d) {
      add('D6', 'delegation', 'wf.delegation', d.id, 'Delegation ' + (d.from_user_id === u.id ? 'given to ' + dtExitUser_(d.to_user_id) : 'received from ' + dtExitUser_(d.from_user_id)) + ' ends on the last day', '', 'open');
    });
    if (s.kind === 'transfer') add('D6', 'access', 'mdm.user', u.id, 'Roles here end on the last working day; the sign-in carries on in ' + dtCoName_(Store.get('mdm.company', s.to_company_id)), '', 'cleared');
    else add('D6', 'access', 'mdm.user', u.id, 'Sign-in and roles end on the last working day', '', e.status === 'exited' ? 'cleared' : 'open');
  }
  var cust = Store.find('mdm.customer', function (c) { return c.salesperson_employee_id === e.id && !c.deleted_at && c.status !== 'inactive'; });
  if (cust.length) add('D3', 'customer', 'mdm.customer', '', cust.length + ' customer(s) look to them as salesperson: give them to someone else', '', 'open');
  rows.forEach(function (r) { tx.insert('hr.exit_clearance', r); });
}
/** Rows that clear themselves: an asset returned, a loan repaid, the sign-in ended. */
function dtClearSync_(s, user) {
  var ch = [];
  Store.find('hr.exit_clearance', function (c) { return c.separation_id === s.id && (c.status === 'open' || c.status === 'recover'); }).forEach(function (c) {
    if (c.source_table === 'mdm.asset') { var fx = Store.get('mdm.asset', c.source_id); if (fx && (fx.status !== 'in_use' || fx.custodian_employee_id !== s.employee_id)) ch.push([c, { status: 'cleared', note: 'Handed over' }]); }
    else if (c.source === 'asset') { var a = Store.get('hr.asset_issue', c.source_id); if (a && a.status === 'returned') ch.push([c, { status: 'cleared', note: 'Returned on ' + dtFmt_(a.returned_on) }]); else if (a && a.deleted_at) ch.push([c, { status: 'cleared', note: 'The asset record was taken off' }]); }
    else if (c.source === 'loan') { var l = Store.get('hr.employee_account', c.source_id); if (l && l.status === 'closed' && c.status === 'recover') ch.push([c, { status: 'cleared', amount_recoverable: 0, note: 'Repaid' }]); }
    else if (c.source === 'access') { var e = Store.get('mdm.employee', s.employee_id); if (e && e.status === 'exited' && c.status === 'open') ch.push([c, { status: 'cleared', note: 'Ended on the last day' }]); }
  });
  if (!ch.length) return;
  Tx.run('clearance_sync', user, function (tx) { ch.forEach(function (x) { tx.update('hr.exit_clearance', x[0].id, x[1]); }); });
}
/** exit.clear {rowId, version, action: cleared | recover | waive | open, amount, note}. */
function apiExitClear_(p, user) {
  var c = Store.get('hr.exit_clearance', p.rowId); if (!c) throw new DtError('not_found', 'Not found');
  var s = Store.get('hr.separation', c.separation_id);
  if (!s || s.status !== 'approved') throw new DtError('invalid', 'The separation is ' + (s ? s.status : 'gone'));
  if (s.payroll_run_id && ['approved', 'authorised', 'posted', 'paid'].indexOf((Store.get('hr.payroll_run', s.payroll_run_id) || {}).status) >= 0) throw new DtError('invalid', 'The settlement is approved: the clearance is closed');
  if (c.source === 'loan' || c.source === 'access') throw new DtError('invalid', 'This clears itself: a loan through the settlement or its own waiver, the sign-in on the last day');
  var a = p.action, ch = { cleared_by: user.id, cleared_at: dtAttNow_(), note: String(p.note || '').trim() };
  if (a === 'waive') { if (!user.can('hr.exit_clearance.waive')) throw new DtError('no_access', 'Waiving needs the Owner, the General Manager or the HR manager'); if (!ch.note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]); ch.status = 'waived'; }
  else {
    if (!dtClearMine_(user, c) || !user.can('hr.exit_clearance.clear')) throw new DtError('no_access', 'This item is cleared by another department');
    if (a === 'cleared') ch.status = 'cleared';
    else if (a === 'recover') { var amt = Number(p.amount); if (!(amt > 0)) throw new DtError('invalid', 'invalid', [{ field: 'amount', message: 'The amount to recover' }]); ch.status = 'recover'; ch.amount_recoverable = dtR2_(amt); }
    else if (a === 'open') { ch.status = 'open'; ch.cleared_by = ''; ch.cleared_at = ''; }
    else throw new DtError('invalid', 'Pick what to do');
  }
  Tx.run('clearance_' + (a === 'waive' ? 'waive' : 'clear'), user, function (tx) {
    tx.update('hr.exit_clearance', c.id, ch, p.version);
    tx.log('hr.separation', s.id, a === 'waive' ? 'approve' : 'update', 'Clearance "' + c.item + '": ' + (ch.status === 'recover' ? 'recover ₹' + ch.amount_recoverable : ch.status) + (ch.note ? ' · ' + ch.note : ''));
  });
  return apiExitGet_({ id: s.id }, user);
}
/** exit.clearAdd {id, department, item, amount}: an item HR adds by hand (a key, a training bond, an advance outside the app). */
function apiExitClearAdd_(p, user) {
  var s = dtSepFind_(p.id); if (s.status !== 'approved') throw new DtError('invalid', 'The separation is ' + dtWordOf_(s.status));
  var errs = [], dept = String(p.department || ''), amt = p.amount === '' || p.amount === undefined ? '' : Number(p.amount);
  if (!/^D[1-6]$/.test(dept)) errs.push({ field: 'department', message: 'Pick the department' });
  if (!String(p.item || '').trim()) errs.push({ field: 'item', message: 'msg.required' });
  if (amt !== '' && !(amt >= 0)) errs.push({ field: 'amount', message: 'An amount, or blank' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('clearance_add', user, function (tx) {
    tx.insert('hr.exit_clearance', { separation_id: s.id, employee_id: s.employee_id, department_code: dept, source: 'other', source_table: '', source_id: '', item: String(p.item).trim(), amount_recoverable: amt === '' ? '' : dtR2_(amt), status: amt > 0 ? 'recover' : 'open', note: '' });
    tx.log('hr.separation', s.id, 'update', 'Clearance item added: ' + p.item);
  });
  return apiExitGet_({ id: s.id }, user);
}
/** exit.interview {id, version, answers, rehire}. */
function apiExitInterview_(p, user) {
  var s = dtSepFind_(p.id);
  if (['yes', 'no', 'with_review', ''].indexOf(p.rehire || '') < 0) throw new DtError('invalid', 'invalid', [{ field: 'rehire', message: 'Pick one' }]);
  Tx.run('separation_interview', user, function (tx) {
    tx.update('hr.separation', s.id, { exit_interview: JSON.stringify(p.answers || {}), rehire_eligible: p.rehire || '' }, p.version);
    tx.log('hr.separation', s.id, 'update', 'Exit interview recorded');
  });
  return apiExitGet_({ id: s.id }, user);
}

/* ---------------------------------------------------------------- the settlement */
/** Leave to be paid on leaving: the balance of leave earned by work, and of every leave type marked encashable. */
function dtExitLeave_(user, e, lastY) {
  var year = typeof dtLeaveYear_ === 'function' ? dtLeaveYear_(lastY, user) : Number(lastY.slice(0, 4)), lines = [];
  if (typeof dtLeaveTypes_ !== 'function') return { lines: lines, days: 0 };
  dtLeaveTypes_().filter(function (t) { return (t.balance_kind === 'earned_by_work' || dtBool_(t.encashable)) && dtBool_(t.paid) && dtLeaveTypeFor_(e, t); }).forEach(function (t) {
    var b = dtLeaveBalance_(e, t, year), days = Math.max(0, dtR2_(b.balance));
    if (days > 0) lines.push({ typeId: t.id, code: t.code, name: t.name, days: days, year: year });
  });
  var tot = 0; lines.forEach(function (l) { tot += l.days; });
  return { lines: lines, days: dtR2_(tot) };
}
/**
 * The settlement's figures: the month's pay (dtPayCalc_) with the extras on top, and income tax worked out again on the whole.
 * Extras carry `extra` = the ledger setting they post to.
 */
function dtExitCalc_(user, s, e, run, opts) {
  var lastY = dtYmd_(s.approved_last_day), period = lastY.slice(0, 7), range = dtPeriodRange_(period), today = dtExitToday_(), warnings = [];
  var ownSlips = {}; if (run) Store.find('hr.payslip', function (x) { return x.payroll_run_id === run.id; }).forEach(function (x) { ownSlips[x.id] = true; });
  var regPosted = Store.find('hr.payroll_run', function (r) { return String(r.period) === period && r.run_kind === 'regular' && (r.status === 'posted' || r.status === 'paid') && dtPayInRun_(r, e.id); })[0];
  var ctx = { user: user, period: period, range: range, runId: run ? run.id : '', attByEmp: dtPayAttByEmp_(range), today: today, ownSlips: ownSlips };
  var d = regPosted ? null : dtPayCalc_(e, ctx);
  if (regPosted) warnings.push('The salary of ' + dtPeriodName_(period) + ' was paid in the regular payroll: this settlement adds only the amounts due on leaving');
  if (!d) {
    var empty = dtPayCalc_(e, ctx) || {};
    d = { period: period, emp: dtPayEmpInfo_(e), basis: empty.basis || 'calendar', basisDays: empty.basisDays || range.dim, dim: range.dim, employedDays: 0, salaryDays: 0, lopDays: 0, lateMarks: 0, lateDays: 0, suspendedDays: 0, paidDays: 0, onPremisesDays: 0,
      earnings: [], subsistence: 0, ot: { hours: 0, rate: 0, multiplier: 2, amount: 0, ids: [] }, arrears: [], arrearsFor: [], encash: { ids: [], days: 0, amount: 0 }, gross: 0, taxable: 0, ptGross: 0,
      wages: { inWages: 0, excluded: 0, deemed: 0, codeWages: 0, outside: 0 }, pf: { member: false, employee: 0, employer: 0, eps: 0, edli: 0, admin: 0 }, esi: { covered: false, employee: 0, employer: 0 }, pt: { amount: 0 },
      tax: empty.tax || { regime: 'new', projected: 0, deductions: 0, deductedBefore: 0, prevEmployer: 0, amount: 0 }, loans: [], facilities: [], deductions: [], totalDeductions: 0, net: 0,
      employer: { pf: 0, eps: 0, edli: 0, admin: 0, esi: 0, total: 0 }, structureIds: [], suspended: false, warnings: [] };
    if (d.tax && d.tax.amount) { d.tax = JSON.parse(JSON.stringify(d.tax)); d.tax.amount = 0; }
  }
  if (lastY > today) warnings.push('The last working day (' + dtFmt_(lastY) + ') is still to come: days to come are paid as worked');
  var w = dtExitWages_(e.id, lastY), monthlyGross = w.gross, B = dtNum_(d.basisDays) || 26, dayRate = monthlyGross / dtExitNum_(user, 'exit.notice_day_basis', 30);
  if (!w.salary) warnings.push('No approved salary on the last working day: amounts due on leaving cannot be worked out');
  var extras = [], ff = { separationId: s.id, kind: s.kind, lastDay: lastY, wages: w.wages, monthlyGross: monthlyGross };
  var addEarn = function (code, name, amount, ledgerKey, taxablePart) { amount = dtR0_(amount); if (!amount) return; extras.push({ code: code, name: name, amount: amount, extra: ledgerKey, taxable: dtR0_(taxablePart === undefined ? amount : taxablePart) }); };
  // notice
  var short = dtNum_(s.notice_shortfall_days), settle = s.notice_settlement || 'none';
  ff.notice = { days: dtNum_(s.notice_period_days), shortfall: short, settlement: settle, dayRate: dtR2_(dayRate), amount: 0 };
  if (short && settle === 'pay_in_lieu') { ff.notice.amount = dtR0_(short * dayRate); addEarn('NOTICE_PAY', 'Wages in lieu of notice (' + short + ' days)', ff.notice.amount, 'ledger.separation_pay'); }
  // leave balance
  var tr = s.kind === 'transfer', lv = dtExitLeave_(user, e, lastY);
  if (tr && dtBool_(s.carry_leave)) { ff.leaveCarried = lv.lines; lv = { lines: [], days: 0 }; }
  var encDays = lv.days, encRate = w.wages / B, encAmt = dtR0_(encDays * encRate);
  var encExempt = Math.min(encAmt, dtExitNum_(user, 'pay.leave_encash_exempt', 2500000));
  ff.leave = { lines: lv.lines, days: encDays, rate: dtR2_(encRate), amount: encAmt, exempt: encExempt };
  if (encAmt) addEarn('LEAVE_ENC', 'Leave encashed on leaving (' + encDays + ' days)', encAmt, 'ledger.salaries', encAmt - encExempt);
  // gratuity
  var g = dtGratuity_(user, e, lastY, s.kind), gExempt = Math.min(g.amount, dtExitNum_(user, 'pay.gratuity_tax_exempt', 2000000));
  if (tr && dtBool_(s.carry_service)) { ff.gratuityCarried = dtTrGratuityEarned_(user, e, lastY); g = { eligible: false, carried: true, amount: 0, years: g.years, service: g.service }; }
  ff.gratuity = g;
  // gratuity taken over from a group company is paid from that provision first (Drop 8.6.2)
  var prov = g.amount && typeof dtTrGratuityProvision_ === 'function' ? Math.min(g.amount, dtTrGratuityProvision_(e)) : 0;
  if (prov) { var pExempt = Math.min(prov, gExempt); addEarn('GRATUITY_TO', 'Gratuity taken over from a group company', prov, 'ledger.gratuity_provision', prov - pExempt); gExempt -= pExempt; }
  if (g.amount - prov) addEarn('GRATUITY', 'Gratuity (' + g.years + ' year' + (g.years === 1 ? '' : 's') + ')', g.amount - prov, 'ledger.gratuity', g.amount - prov - gExempt);
  if (g.capped) warnings.push('Gratuity capped at the ceiling of ₹' + g.ceiling);
  // retrenchment compensation (Industrial Relations Code, s.70): 15 days' average pay a completed year, part over six months counting
  if (s.kind === 'retrenchment') {
    var svc = dtExitService_(dtYmd_(e.join_date), lastY), rc = svc.years >= 1 ? dtR0_(15 * w.wages / 26 * svc.counted) : 0, rcExempt = Math.min(rc, dtExitNum_(user, 'pay.retrenchment_tax_exempt', 500000));
    ff.retrenchment = { years: svc.counted, amount: rc };
    if (rc) addEarn('RETRENCH', 'Retrenchment compensation (' + svc.counted + ' years)', rc, 'ledger.separation_pay', rc - rcExempt);
    warnings.push('Retrenchment: the employer also pays 15 days\' last wages to the worker re-skilling fund (Industrial Relations Code, s.83); pay it separately');
  }
  // statutory bonus for the year so far
  ff.bonus = null;
  if (dtSetting_(user, 'pay.bonus_applies', 'no') === 'yes') {
    var by = dtBonusYear_(lastY), paidBonus = Store.find('hr.payroll_run', function (r) { return r.run_kind === 'bonus' && dtNum_(r.bonus_year) === by && r.status !== 'cancelled' && dtPayInRun_(r, e.id); }).length;
    if (dtBool_(s.misconduct)) { ff.bonus = { year: by, amount: 0, forfeited: true }; warnings.push('Dismissed for misconduct: statutory bonus forfeited'); }
    else if (paidBonus) warnings.push('The bonus of ' + by + '-' + String(by + 1).slice(2) + ' is already in a bonus run');
    else { var bn = dtBonusFor_(user, e, by, d); ff.bonus = bn; bn.warnings.forEach(function (x) { warnings.push(x); }); if (bn.amount) addEarn('BONUS', 'Statutory bonus ' + by + '-' + String(by + 1).slice(2) + ' (' + bn.pct + '%)', bn.amount, 'ledger.bonus'); }
  }
  // earnings into the payslip
  var addGross = 0, addTaxable = 0;
  extras.forEach(function (x) { d.earnings.push({ code: x.code, name: x.name, monthly: 0, amount: x.amount, extra: x.extra }); addGross += x.amount; addTaxable += x.taxable; });
  d.gross = dtR0_(d.gross + addGross); d.taxable = dtR0_(d.taxable + addTaxable);
  // income tax on the whole: the year's projected salary (no months left after the exit) plus the taxable part of the extras
  var t = d.tax || {}, regime = t.regime || 'new', ti = Math.max(0, Math.round((dtNum_(t.projected) + addTaxable - dtNum_(t.deductions)) / 10) * 10), it = dtIncomeTax_(user, ti, regime, lastY);
  var rel = dtTaxRelief_(user, t.verified ? Store.find('hr.tax_declaration', function (x) { return x.employee_id === e.id && dtNum_(x.tax_year) === dtNum_(t.year); })[0] : null, ti, regime, lastY), annualTax = Math.max(0, it.total - rel.amount);
  var tds = Math.max(0, dtR0_(annualTax - dtNum_(t.deductedBefore) - dtNum_(t.prevEmployer)));
  warnings = warnings.filter(function (w) { return !/surcharge of/.test(w); }); if (it.surcharge) warnings.push('Taxable income above ₹50 lakh: surcharge of ₹' + it.surcharge + ' for the year is in the TDS');
  if (addTaxable && ti) warnings.push('Payments on leaving can claim relief under the income-tax law for salary paid in arrears or in advance; the employee claims it in their return');
  d.tax = { regime: regime, year: t.year, projected: dtNum_(t.projected) + addTaxable, deductions: dtNum_(t.deductions), taxable: ti, slabTax: it.slabTax, rebate: it.rebate, surcharge: it.surcharge, cess: it.cess, relief: rel.amount, annual: annualTax,
    deductedBefore: dtNum_(t.deductedBefore), prevEmployer: dtNum_(t.prevEmployer), monthsLeft: 0, amount: tds, declared: t.declared, verified: t.verified, extrasTaxable: addTaxable };
  d.deductions = d.deductions.filter(function (x) { return x.code !== 'TDS'; });
  if (tds) d.deductions.push({ code: 'TDS', name: 'Income tax (TDS)', amount: tds });
  // recoveries: notice not served, items to recover, loans still owed — trimmed so the settlement is not below nil (the rest stays owed)
  var room = function () { var td = 0; d.deductions.forEach(function (x) { td += x.amount; }); return d.gross - td; };
  var recs = [];
  if (short && settle === 'recover') { ff.notice.amount = dtR0_(short * dayRate); recs.push({ code: 'NOTICE_REC', name: 'Notice not served (' + short + ' days)', amount: ff.notice.amount, extra: 'ledger.notice_recovery' }); }
  var clear = Store.find('hr.exit_clearance', function (c) { return c.separation_id === s.id && c.status === 'recover' && c.source !== 'loan'; });
  ff.clearance = [];
  clear.forEach(function (c) { recs.push({ code: 'CLEAR', name: 'Recovered: ' + c.item.replace(/^Return: /, ''), amount: dtR0_(c.amount_recoverable), extra: 'ledger.employee_recoveries', rowId: c.id }); });
  var inst = {}; (d.loans || []).forEach(function (l) { inst[l.accountId] = (inst[l.accountId] || 0) + dtNum_(l.amount); });
  ff.payoff = []; ff.loansCarried = []; ff.monthLoans = (d.loans || []).map(function (l) { return { accountId: l.accountId, amount: l.amount, instalmentId: l.instalmentId }; });
  Store.find('hr.employee_account', function (a) { return a.employee_id === e.id && a.status === 'running'; }).forEach(function (a) {
    var left = dtR0_(dtLoanOutstanding_(a) - (inst[a.id] || 0));
    if (tr && dtBool_(s.carry_loans)) { if (left > 0) ff.loansCarried.push({ accountId: a.id, kind: a.kind, amount: left }); return; }
    if (left > 0) recs.push({ code: 'PAYOFF', name: (a.kind === 'recovery' ? 'Recovery: ' : 'Balance of ' + String(a.kind).replace(/_/g, ' ') + ': ') + a.purpose, amount: left, extra: a.kind === 'recovery' ? 'ledger.employee_recoveries' : 'ledger.employee_advances', accountId: a.id, kind: a.kind });
  });
  var owedAfter = 0;
  recs.forEach(function (r) {
    var can = Math.max(0, room()), take = Math.min(r.amount, can);
    if (take < r.amount) owedAfter += r.amount - take;
    if (take <= 0) return;
    d.deductions.push({ code: r.code, name: r.name, amount: take, extra: r.extra });
    if (r.code === 'CLEAR') ff.clearance.push({ rowId: r.rowId, amount: take, full: take >= r.amount });
    if (r.code === 'PAYOFF') ff.payoff.push({ accountId: r.accountId, kind: r.kind, amount: take });
  });
  if (owedAfter) { ff.owedAfter = dtR0_(owedAfter); warnings.push('₹' + ff.owedAfter + ' is still owed by the person after the settlement: recover it separately or waive it'); }
  var td = 0; d.deductions.forEach(function (x) { td += x.amount; }); d.totalDeductions = dtR0_(td); d.net = dtR2_(d.gross - td + dtNum_((d.claims || {}).amount) + dtNum_((d.purchases || {}).amount));   // Drop 23: purchases repaid ride with the settlement
  var half = d.gross / 2, wageDed = 0; d.deductions.forEach(function (x) { if (['PF', 'ESI', 'PT', 'TDS', 'LOAN', 'FAC'].indexOf(x.code) < 0) wageDed += x.amount; });
  if (wageDed > half) warnings.push('Recoveries are more than half of what is paid: the Code on Wages limits deductions from wages to half; confirm with your CA');
  if (!e.bank_account_no) warnings.push('No bank account: pay the settlement another way');
  d.ff = ff; d.kind = 'full_and_final';
  d.warnings = (d.warnings || []).concat(warnings);
  return d;
}
/** exit.settle {id}: work out (or again) the full and final settlement as a payroll run of its own. */
function apiExitSettle_(p, user) {
  var s = dtSepFind_(p.id), e = Store.get('mdm.employee', s.employee_id);
  if (s.status !== 'approved') throw new DtError('invalid', 'The separation must be approved first');
  var run = s.payroll_run_id ? Store.get('hr.payroll_run', s.payroll_run_id) : null;
  if (run && run.status === 'cancelled') run = null;
  if (run && run.status !== 'calculated') throw new DtError('invalid', 'The settlement is ' + dtWordOf_(run.status) + '; it cannot be worked out again');
  var lastY = dtYmd_(s.approved_last_day), period = lastY.slice(0, 7);
  // earlier months must be posted: the settlement's tax and professional tax build on them
  var open = Store.find('hr.payroll_run', function (r) { return r.run_kind === 'regular' && String(r.period) < period && ['calculated', 'approved', 'authorised'].indexOf(r.status) >= 0 && dtPayInRun_(r, e.id); })[0];
  if (open) throw new DtError('invalid', 'Post the payroll of ' + dtPeriodName_(String(open.period)) + ' first');
  // the same month in a regular run not yet posted: the person is taken out of it (the settlement pays the month)
  var reg = Store.find('hr.payroll_run', function (r) { return r.run_kind === 'regular' && String(r.period) === period && ['calculated', 'approved', 'authorised'].indexOf(r.status) >= 0 && dtPayInRun_(r, e.id); })[0];
  var d = dtExitCalc_(user, s, e, run);
  if (!d.gross && !d.totalDeductions && !(d.ff && d.ff.owedAfter)) throw new DtError('invalid', 'Nothing to settle: give ' + dtEmpName_(e) + ' an approved salary first');
  var saved;
  Tx.run('settlement_calc', user, function (tx) {
    if (reg) {
      var slip = Store.find('hr.payslip', function (x) { return x.payroll_run_id === reg.id && x.employee_id === e.id && x.status !== 'cancelled'; })[0], sd = dtPaySealed_(slip.data, {});
      tx.update('hr.payslip', slip.id, { status: 'cancelled' });
      tx.update('hr.payroll_run', reg.id, { employee_count: dtNum_(reg.employee_count) - 1, gross_total: dtR2_(dtNum_(reg.gross_total) - dtNum_(sd.gross)), deduction_total: dtR2_(dtNum_(reg.deduction_total) - dtNum_(sd.totalDeductions)),
        net_total: dtR2_(dtNum_(reg.net_total) - dtNum_(sd.net)), employer_total: dtR2_(dtNum_(reg.employer_total) - dtNum_((sd.employer || {}).total)), status: 'calculated', approved_by: '', approved_at: '', authorised_by: '', authorised_at: '' });
      tx.log('hr.payroll_run', reg.id, 'update', dtEmpName_(e) + ' taken out of the payroll of ' + dtPeriodName_(period) + ': paid in the full and final settlement' + (reg.status !== 'calculated' ? '; the payroll goes back for approval' : ''));
    }
    var checks = (d.warnings || []).map(function (w) { return { employeeId: e.id, name: dtEmpName_(e), code: e.employee_code, message: w }; });
    var vals = { period: period, run_kind: 'full_and_final', employee_id: e.id, separation_id: s.id, employee_count: 1, gross_total: d.gross, deduction_total: d.totalDeductions, net_total: d.net, employer_total: dtNum_((d.employer || {}).total),
      checks: JSON.stringify(checks), prepared_by: user.id, prepared_at: dtAttNow_(), approved_by: '', approved_at: '', authorised_by: '', authorised_at: '', pay_due_on: s.settlement_due_on, status: 'calculated' };
    if (run) { tx.update('hr.payroll_run', run.id, vals); saved = run; } else saved = tx.insert('hr.payroll_run', vals);
    var row = { payroll_run_id: saved.id, employee_id: e.id, period: period, data: Crypto.enc(JSON.stringify(d)), esi_covered: !!(d.esi && d.esi.covered), file_ref: '', status: 'calculated' };
    var old = Store.find('hr.payslip', function (x) { return x.payroll_run_id === saved.id && x.employee_id === e.id; })[0];
    if (old) tx.update('hr.payslip', old.id, row); else tx.insert('hr.payslip', row);
    if (!run) tx.update('hr.separation', s.id, { payroll_run_id: saved.id, history: dtSepHistory_(s, 'settlement', user, 'Net ₹' + d.net) });
    tx.log('hr.separation', s.id, 'update', 'Full and final settlement worked out: net ₹' + d.net);
  });
  return apiPayRun_({ id: saved.id }, user);
}
/** Before a settlement is approved every clearance row must be decided. */
function dtExitBeforeApprove_(r) {
  if (r.run_kind !== 'full_and_final') return;
  var open = Store.find('hr.exit_clearance', function (c) { return c.separation_id === r.separation_id && c.status === 'open'; });
  if (open.length) throw new DtError('invalid', 'Exit clearance still open: ' + open.map(function (c) { return c.item; }).slice(0, 4).join('; ') + (open.length > 4 ? '…' : '') + '. Clear, recover or waive each first');
}
/** On posting a settlement: leave encashed into the leave ledger, loans settled, items recovered. */
function dtExitOnPost_(tx, user, r, slip, d) {
  var ff = d.ff; if (!ff) return;
  var sep = Store.get('hr.separation', ff.separationId);
  if (sep && sep.kind === 'transfer' && typeof dtTrOnPost_ === 'function') dtTrOnPost_(tx, user, sep, slip, ff);
  (ff.leave && ff.leave.lines || []).forEach(function (l) {
    tx.insert('hr.leave_ledger', { employee_id: slip.employee_id, leave_type_id: l.typeId, leave_year: l.year, entry_date: dtYmdDate_(ff.lastDay), kind: 'encash', days: -l.days, period: 'exit:' + ff.lastDay, request_id: '', note: 'Encashed in the full and final settlement', by_user: user.id });
  });
  // the month's instalments were taken by the payroll's own step just before; count them, and leave their rows to it
  var inst = {}, instIds = {}; (d.loans || []).forEach(function (l) { inst[l.accountId] = (inst[l.accountId] || 0) + dtNum_(l.amount); instIds[l.instalmentId] = true; });
  (ff.payoff || []).forEach(function (o) {
    var a = Store.get('hr.employee_account', o.accountId); if (!a) return;
    var rec = dtR2_(dtNum_(a.recovered) + (inst[a.id] || 0) + o.amount), owed = dtR2_(dtNum_(a.sanctioned || a.principal) - rec - dtNum_(a.waived));
    tx.update('hr.employee_account', a.id, owed <= 0 ? { recovered: rec, status: 'closed' } : { recovered: rec });
    Store.find('hr.recovery_instalment', function (i) { return i.employee_account_id === a.id && i.status === 'scheduled' && !instIds[i.id]; }).forEach(function (i) { tx.update('hr.recovery_instalment', i.id, { status: 'skipped', note: 'Settled in the full and final settlement', payslip_id: slip.id }); });
  });
  (ff.clearance || []).forEach(function (c) { tx.update('hr.exit_clearance', c.rowId, { status: c.full ? 'recovered' : 'recover', note: 'Recovered ₹' + c.amount + ' in the settlement' }); });
  Store.find('hr.exit_clearance', function (c) { return c.separation_id === ff.separationId && c.source === 'loan' && c.status === 'recover'; }).forEach(function (c) { tx.update('hr.exit_clearance', c.id, { status: 'recovered' }); });
}
/** On payment of a settlement the separation is settled. */
function dtExitOnPaid_(tx, user, r, date) {
  if (r.run_kind !== 'full_and_final' || !r.separation_id) return;
  var s = Store.get('hr.separation', r.separation_id); if (!s) return;
  var late = s.settlement_due_on && dtYmd_(date) > dtYmd_(s.settlement_due_on);
  tx.update('hr.separation', s.id, { status: 'settled', settled_on: date, history: dtSepHistory_(s, 'settled', user, late ? 'Paid after the due date ' + dtFmt_(s.settlement_due_on) : '') });
  tx.log('hr.separation', s.id, 'update', 'Full and final settlement paid on ' + dtFmt_(date) + (late ? ' — after the due date ' + dtFmt_(s.settlement_due_on) : ''));
  dtNotifyEmp_(tx, s.employee_id, 'Your full and final settlement has been paid. Your relieving and experience letters can be downloaded.', 'my_exit');
}
function dtExitOnCancel_(tx, r) { if (r.run_kind === 'full_and_final' && r.separation_id) tx.update('hr.separation', r.separation_id, { payroll_run_id: '' }); }

/* ---------------------------------------------------------------- letters */
/** exit.letter {id, kind: relieving | experience}: a PDF from the template, made once and kept in the employee's folder. */
function apiExitLetter_(p, user) {
  var g = apiExitGet_({ id: p.id }, user), s = Store.get('hr.separation', p.id), e = Store.get('mdm.employee', s.employee_id), kind = p.kind;
  if (kind !== 'relieving' && kind !== 'experience' && kind !== 'transfer') throw new DtError('invalid', 'Pick the letter');
  if (kind === 'transfer' && !g.can.transfer) throw new DtError('invalid', 'The transfer letter is made once the transfer is approved');
  if (kind !== 'transfer' && (kind === 'relieving' ? !g.can.letters : !g.can.experience)) throw new DtError('invalid', kind === 'relieving' ? 'The relieving letter is made once the settlement is paid' : 'The experience letter is made once the person has left');
  var made = dtPayJson_(s.letters, {}), file = null;
  if (made[kind]) { try { file = DriveApp.getFileById(made[kind]); } catch (x) { file = null; } }
  if (!file) {
    var code = kind === 'relieving' ? 'RELIEVING_LETTER' : kind === 'transfer' ? 'TRANSFER_LETTER' : 'EXPERIENCE_LETTER', tpl = Store.find('mdm.message_template', function (t) { return t.code === code && t.status === 'active'; })[0];
    var pos = Store.get('mdm.position', e.position_id), des = pos ? Store.get('mdm.designation', pos.designation_id) : null;
    var dept = des ? Store.find('mdm.department', function (x) { return x.code === des.department_code; })[0] : null;
    var df = function (ymd) { return ymd ? Utilities.formatDate(dtYmdDate_(ymd), 'Asia/Kolkata', 'dd MMMM yyyy') : ''; };
    var vals = { EMPLOYEE_NAME: dtEmpName_(e), EMPLOYEE_CODE: e.employee_code, POSITION: dtPosTitle_(pos), DEPARTMENT: dept ? dept.name : '', COMPANY: dtRecCompany_(), JOIN_DATE: df(dtYmd_(e.join_date)),
      LAST_DAY: df(dtYmd_(s.approved_last_day)), LETTER_DATE: df(dtExitToday_()), TO_COMPANY: s.to_company_id ? dtCoName_(Store.get('mdm.company', s.to_company_id)) : '', JOIN_DAY: s.approved_last_day ? df(dtYmdAdd_(dtYmd_(s.approved_last_day), 1)) : '',
      TERMS: s.kind === 'transfer' ? dtTrTerms_(s) : '', RECOGNITION: typeof dtAwRecognition_ === 'function' ? dtAwRecognition_(e) : '', SIGNATORY_NAME: dtSetting_(user, 'rec.signatory_name', '') || '', SIGNATORY_TITLE: dtSetting_(user, 'rec.signatory_title', '') || '' };
    var body = dtHtmlEsc_(tpl ? tpl.body : '').replace(/\{\{([A-Z_]+)\}\}/g, function (m, k) { return vals[k] !== undefined ? dtHtmlEsc_(vals[k]) : m; }).replace(/\\n|\n/g, '<br>').replace(/(<br>){3,}/g, '<br><br>');   // Drop 20.7: an empty recognition line leaves no gap
    var css = 'body{font-family:Arial,sans-serif;font-size:12px;color:#222;margin:40px;line-height:1.6}h1{font-size:16px}';
    var html = '<html><head><meta charset="utf-8"><style>' + css + '</style></head><body><h1>' + dtHtmlEsc_(dtRecCompany_()) + '</h1>' + body + '</body></html>';
    var name = e.employee_code + ' ' + kind + ' letter.pdf', blob = Utilities.newBlob(html, 'text/html', name.replace('.pdf', '.html')).getAs('application/pdf'); blob.setName(name);
    file = dtEmpFolder_(e).createFile(blob); made[kind] = file.getId();
    Tx.run('separation_letter', user, function (tx) { tx.update('hr.separation', s.id, { letters: JSON.stringify(made) }); tx.log('hr.separation', s.id, 'export', (kind === 'relieving' ? 'Relieving' : kind === 'transfer' ? 'Transfer' : 'Experience') + ' letter made'); });
  }
  return { name: file.getName(), dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(file.getBlob().getBytes()) };
}

/* ---------------------------------------------------------------- nightly */
/** Nightly: reminders two days before a last working day, and for settlements not paid by their due date. */
function dtExitNightly_(user) {
  var today = dtExitToday_(), soon = dtYmdAdd_(today, 2), done = { lastDaySoon: 0, overdue: 0 };
  var hr = dtUsersWith_(user, 'hr.separation.edit'), pay = dtUsersWith_(user, 'hr.payroll_run.post');
  Tx.run('exit_nightly', user, function (tx) {
    Store.find('hr.separation', function (s) { return s.status === 'approved'; }).forEach(function (s) {
      var e = Store.get('mdm.employee', s.employee_id) || {}, last = dtYmd_(s.approved_last_day), due = dtYmd_(s.settlement_due_on);
      if (last === soon) { hr.forEach(function (u) { dtNotify_(tx, u.id, dtEmpName_(e) + ' leaves on ' + dtFmt_(last) + ': finish the clearance and work out the settlement.', 'exits'); }); done.lastDaySoon++; }
      if (due && due < today) {
        var run = s.payroll_run_id ? Store.get('hr.payroll_run', s.payroll_run_id) : null;
        if (!run || run.status !== 'paid') { hr.concat(pay).forEach(function (u) { dtNotify_(tx, u.id, 'Settlement of ' + dtEmpName_(e) + ' was due on ' + dtFmt_(due) + ' and is not paid.', 'exits'); }); done.overdue++; }
      }
    });
  });
  return done;
}
/** The tile: HR, the departments that clear, line managers with a resignation to accept. */
function dtExitTile_(u) {
  if (u.can('hr.separation.view') || u.can('hr.exit_clearance.clear')) return true;
  return Store.find('hr.separation', function (s) { return s.status === 'raised' && s.kind === 'resignation'; }).some(function (s) { return dtSepIsLine_(u, s); });
}
