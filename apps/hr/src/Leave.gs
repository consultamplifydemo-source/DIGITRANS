/**
 * Drop 8.2: leave, rebuilt from the HRMS (ATT project, LeaveLogic) on the DigiTrans core.
 *
 * Leave types are rows (mdm.leave_type), each with its own policy: how the balance comes (a fixed number of days a year,
 * earned by days worked as the Labour Codes' annual leave, given by HR as a comp-off, or no balance at all), half days,
 * the sandwich rule, what happens during the notice period, carry-forward and encashment.
 *
 * Balances are a ledger (hr.leave_ledger): every credit, use, cancellation, carry-forward, lapse, encashment and correction
 * is a row with plus or minus days, so a balance is always the sum and its history is never lost. A balance belongs to a
 * leave year (setting leave.year_start_month; January, as the Labour Codes count annual leave by calendar year), except a
 * comp-off, which belongs to no year and lapses after its own number of days.
 *
 * A request (hr.leave_request) counts the working days asked for. With the sandwich rule, holidays and weekly offs inside
 * the leave are counted too, and so is a run of them between this leave and another (the HRMS's bridging); without it they
 * are not. A half day is the first or second half of the person's own shift, never bridges and moves the expected check-in
 * (or check-out) to the middle of the shift. Waiting days are held against the balance until decided.
 *
 * Decisions go through the stages of the setting leave.route (line manager, HR, top), as attendance requests do; leave of
 * HR staff goes to the General Manager or owner in place of HR (leave.hr_own_route). Nobody decides their own.
 *
 * Notice period (leave.on_notice = notice_leave_only, the HRMS rule): only types allowed on notice may be taken, and
 * notice-period leave is decided by HR as loss of pay or a longer notice. Balances of types marked forfeit_on_notice are
 * given up once when the person goes on notice; leave earned by work is never forfeited (it is paid on exit).
 *
 * Approved leave is laid over the attendance plan (dtLeaveOn_ in dtAttPlan_), never written into the roster, so a
 * cancelled or turned-down leave leaves nothing to restore.
 *
 * Nightly (dtLeaveNightly_): the leave year's credits (yearly, monthly or earned by work), the year-end close (carry
 * forward up to the limit, the rest lapses or is encashed), comp-off for work on a holiday or weekly off
 * (leave.compoff_auto) and comp-off that lapses.
 */
var LEAVE_ACTIONS = {
  'leave.me': { fn: function (p, u) { return apiLeaveMe_(p, u); }, self: true },
  'leave.preview': { fn: function (p, u) { return apiLeavePreview_(p, u); }, self: true },
  'leave.ask': { fn: function (p, u) { return apiLeaveAsk_(p, u); }, self: true },
  'leave.withdraw': { fn: function (p, u) { return apiLeaveWithdraw_(p, u); }, self: true },
  'leave.cancel': { fn: function (p, u) { return apiLeaveCancel_(p, u); }, self: true },
  'leave.decide': { fn: function (p, u) { return apiLeaveDecide_(p, u); }, self: true },
  'leave.team': { fn: function (p, u) { return apiLeaveTeam_(p, u); }, self: true },
  'leave.employee': { fn: function (p, u) { return apiLeaveEmployee_(p, u); }, any: ['hr.leave_ledger.view', 'hr.leave_ledger.adjust'] },
  'leave.adjust': { fn: function (p, u) { return apiLeaveAdjust_(p, u); }, p: 'hr.leave_ledger.adjust' },
  'leave.encash': { fn: function (p, u) { return apiLeaveEncash_(p, u); }, p: 'hr.leave_ledger.encash' },
  'leave.types': { fn: function (p, u) { return apiLeaveTypes_(p, u); }, any: ['mdm.leave_type.view'] },
  'leave.typeSave': { fn: function (p, u) { return apiLeaveTypeSave_(p, u); }, any: ['mdm.leave_type.create', 'mdm.leave_type.edit'] },
  'leave.doc': { fn: function (p, u) { return apiLeaveDoc_(p, u); }, self: true }
};
var LEAVE_BALANCED_ = ['yearly', 'earned_by_work', 'granted'];
/** HR app (Task 7): how report 16.05 adds the ledger up: brought in (carried), given (credited), lapsed, encashed, given up or moved out (gone); taken is the balance's own. */
var LEAVE_PART_ = { opening: 'carried', carry_forward: 'carried', transfer_in: 'carried', credit: 'credited', accrual: 'credited', earned: 'credited', grant: 'credited', adjust: 'credited', lapse: 'gone', encash: 'gone', forfeit: 'gone', transfer_out: 'gone' };

/* ---------------------------------------------------------------- years and types */
function dtLeaveStartMonth_(user) { var m = Number(dtSetting_(user || { companyId: '' }, 'leave.year_start_month', '1')); return m >= 1 && m <= 12 ? m : 1; }
function dtLeaveYear_(ymd, user) { var y = Number(ymd.slice(0, 4)), m = Number(ymd.slice(5, 7)); return m < dtLeaveStartMonth_(user) ? y - 1 : y; }
function dtLeaveYearRange_(year, user) {
  var m = dtLeaveStartMonth_(user), p = function (n) { return (n < 10 ? '0' : '') + n; };
  var from = year + '-' + p(m) + '-01'; return { from: from, to: dtYmdAdd_((year + 1) + '-' + p(m) + '-01', -1) };
}
function dtLeaveTypes_(all) { return Store.find('mdm.leave_type', function (t) { return all || t.status === 'active'; }).sort(function (a, b) { return dtNum_(a.sort_order) - dtNum_(b.sort_order) || (a.code < b.code ? -1 : 1); }); }
function dtLeaveTypeFor_(emp, t) { return !t.eligible_gender || !emp.gender || emp.gender === t.eligible_gender; }
function dtLeaveUserCtx_(user) { return user && user.companyId ? user : { companyId: dtCompanyNow_().id || '' }; }

/* ---------------------------------------------------------------- balances */
/** {balance, waiting, available, taken} for one person, one type, one leave year (a comp-off: across all years). */
function dtLeaveBalance_(emp, t, year, exceptReq, pre) {
  // HR app (Task 7): pre {led: {employeeId|typeId: [ledger rows]}, req: {employeeId|typeId: [pending requests]}} read once by report 16.05; the ledger is
  // also added up by kind (LEAVE_PART_) as the report shows it
  var allYears = t.balance_kind === 'granted', bal = 0, taken = 0, waiting = 0, parts = { carried: 0, credited: 0, gone: 0 }, k = emp.id + '|' + t.id;
  (pre ? pre.led[k] || [] : Store.find('hr.leave_ledger', function (l) { return l.employee_id === emp.id && l.leave_type_id === t.id; })).filter(function (l) { return !l.deleted_at && (allYears || dtNum_(l.leave_year) === year); }).forEach(function (l) {
    var d = dtNum_(l.days); bal += d;
    if (l.kind === 'taken') taken -= d; if (l.kind === 'cancelled' && dtNum_(l.leave_year) === year) taken -= d;
    if (LEAVE_PART_[l.kind]) parts[LEAVE_PART_[l.kind]] += d;
  });
  (pre ? pre.req[k] || [] : Store.find('hr.leave_request', function (r) { return r.employee_id === emp.id && r.leave_type_id === t.id && r.status === 'pending'; })).filter(function (r) { return r.id !== exceptReq && (allYears || dtNum_(r.leave_year) === year); })
    .forEach(function (r) { waiting += dtNum_(r.days_charged); });
  var r2 = function (n) { return Math.round(n * 100) / 100; };
  return { balance: r2(bal), waiting: r2(waiting), available: r2(bal - waiting), taken: r2(taken), kept: LEAVE_BALANCED_.indexOf(t.balance_kind) >= 0,
    carried: r2(parts.carried), credited: r2(parts.credited), gone: r2(-parts.gone) };
}
function dtLeaveBalances_(emp, year) {
  return dtLeaveTypes_().filter(function (t) { return dtLeaveTypeFor_(emp, t); }).map(function (t) {
    var b = dtLeaveBalance_(emp, t, year);
    return { id: t.id, code: t.code, name: t.name, kind: t.balance_kind, paid: dtBool_(t.paid), half: dtBool_(t.half_day_allowed), colour: t.colour || '', balance: b.balance, waiting: b.waiting,
      available: b.available, taken: b.taken, kept: b.kept, notice: t.notice_rule, encashable: dtBool_(t.encashable), maxDays: dtNum_(t.max_days_per_request) || '', docAfter: t.document_after_days === '' ? '' : dtNum_(t.document_after_days) };
  });
}

/* ---------------------------------------------------------------- leave on a day */
function dtLeaveReqsOf_(empId) { return Store.find('hr.leave_request', function (r) { return r.employee_id === empId && !r.deleted_at && r.status === 'approved'; }); }
/** Approved leave covering this day: {id, name, code, half, colour, paid}, or null. `basePlan` is the day's plan without leave. */
function dtLeaveOn_(emp, ymd, basePlan) {
  var reqs = dtLeaveReqsOf_(emp.id);
  for (var i = 0; i < reqs.length; i++) {
    var r = reqs[i], from = dtYmd_(r.charged_from || r.from_date), to = dtYmd_(r.charged_to || r.to_date);
    if (ymd < from || ymd > to) continue;
    var t = Store.get('mdm.leave_type', r.leave_type_id) || {};
    if (r.half_day) { if (ymd !== dtYmd_(r.from_date)) continue; }
    else if (!dtBool_(t.sandwich) && basePlan && basePlan.kind !== 'work') continue;   // without the sandwich rule a holiday inside stays a holiday
    return { id: r.id, name: t.name || 'Leave', code: t.code || 'L', half: r.half_day || '', colour: t.colour || '', paid: dtBool_(t.paid) };
  }
  return null;
}
function dtLeaveWorkDay_(emp, ymd) { return dtAttPlan_(emp, ymd, true).kind === 'work'; }
/** Another waiting or approved full-day leave of this person that ends (or starts) on this day. */
function dtLeaveTouches_(emp, ymd, edge, exceptId) {
  return Store.find('hr.leave_request', function (r) {
    if (r.employee_id !== emp.id || r.id === exceptId || r.half_day || ['pending', 'approved'].indexOf(r.status) < 0) return false;
    return dtYmd_(edge === 'end' ? (r.charged_to || r.to_date) : (r.charged_from || r.from_date)) === ymd;
  }).length > 0;
}
/** The days a request counts: {asked, charged, sandwich, from, to} or {error}. */
function dtLeaveCount_(emp, t, from, to, half, exceptId) {
  if (half) {
    if (!dtLeaveWorkDay_(emp, from)) return { error: 'This is not a working day for you' };
    return { asked: 0.5, charged: 0.5, sandwich: 0, from: from, to: from };
  }
  var work = [], n = 0;
  for (var d = from; d <= to && n < 400; d = dtYmdAdd_(d, 1), n++) if (dtLeaveWorkDay_(emp, d)) work.push(d);
  if (!work.length) return { error: 'There are no working days in these dates' };
  if (!dtBool_(t.sandwich)) return { asked: work.length, charged: work.length, sandwich: 0, from: from, to: to };
  var start = work[0], end = work[work.length - 1], cf = start, ct = end, k;
  // a run of holidays or weekly offs between this leave and another one is counted as leave too
  var back = [], c = dtYmdAdd_(start, -1);
  for (k = 0; k < 10 && !dtLeaveWorkDay_(emp, c); k++) { back.push(c); c = dtYmdAdd_(c, -1); }
  if (back.length && dtLeaveTouches_(emp, c, 'end', exceptId)) cf = back[back.length - 1];
  var fwd = []; c = dtYmdAdd_(end, 1);
  for (k = 0; k < 10 && !dtLeaveWorkDay_(emp, c); k++) { fwd.push(c); c = dtYmdAdd_(c, 1); }
  if (fwd.length && dtLeaveTouches_(emp, c, 'start', exceptId)) ct = fwd[fwd.length - 1];
  var charged = Math.round((dtYmdDate_(ct) - dtYmdDate_(cf)) / 86400000) + 1;
  return { asked: work.length, charged: charged, sandwich: charged - work.length, from: cf, to: ct };
}

/* ---------------------------------------------------------------- the checks behind a request */
/** Works out and checks a request; returns {row, count, type, errs, warnings}. Nothing is saved. */
function dtLeaveCheck_(p, user, emp, exceptId) {
  var errs = [], warn = [], t = p.typeId ? Store.get('mdm.leave_type', p.typeId) : null, today = dtIstYmd_(dtAttNow_());
  var half = p.half === 'first' || p.half === 'second' ? p.half : '', from = dtDateIn_(p.from), to = half ? from : dtDateIn_(p.to || p.from);
  var forOther = !!p.forOther;
  if (!t || t.status !== 'active') errs.push({ field: 'type', message: 'Pick the kind of leave' });
  if (!from || from === 'bad') errs.push({ field: 'from', message: 'Pick the first day' }); else from = dtYmd_(from);
  if (!to || to === 'bad') errs.push({ field: 'to', message: 'Pick the last day' }); else to = dtYmd_(to);
  if (errs.length) return { errs: errs };
  if (to < from) errs.push({ field: 'to', message: 'The last day is before the first' });
  if (dtYmdDate_(to) - dtYmdDate_(from) > 400 * 86400000) errs.push({ field: 'to', message: 'At most a year at a time' });
  var year = dtLeaveYear_(from, user);
  if (dtLeaveYear_(to, user) !== year) errs.push({ field: 'to', message: 'The leave runs into the next leave year: ask for the days in each year separately' });
  if (!dtLeaveTypeFor_(emp, t)) errs.push({ field: 'type', message: t.name + ' is not open to you' });
  if (half && !dtBool_(t.half_day_allowed)) errs.push({ field: 'half', message: t.name + ' is taken in whole days only' });
  var back = forOther ? 45 : Number(dtSetting_(user, 'leave.back_days', '7'));
  if (from < dtYmdAdd_(today, -back)) errs.push({ field: 'from', message: 'Leave can be asked for up to ' + back + ' days back. Ask HR for older days.' });
  var ahead = Number(dtSetting_(user, 'leave.advance_days', '0'));
  if (ahead > 0 && !p.emergency && !forOther && from >= today && from < dtYmdAdd_(today, ahead)) errs.push({ field: 'from', message: 'Ask at least ' + ahead + ' days ahead, or mark it as an emergency' });
  if (t.eligible_after_days !== '' && t.eligible_after_days !== undefined && dtNum_(t.eligible_after_days) > 0 && emp.join_date && from < dtYmdAdd_(dtYmd_(emp.join_date), dtNum_(t.eligible_after_days)))
    errs.push({ field: 'type', message: t.name + ' can be taken from ' + dtYmdAdd_(dtYmd_(emp.join_date), dtNum_(t.eligible_after_days)) });
  if (emp.join_date && from < dtYmd_(emp.join_date)) errs.push({ field: 'from', message: 'Before the date of joining' });
  // notice period
  var onNotice = emp.status === 'on_notice', mode = dtSetting_(user, 'leave.on_notice', 'notice_leave_only');
  if (t.notice_rule === 'notice_leave' && !onNotice) errs.push({ field: 'type', message: t.name + ' is only for the notice period' });
  if (onNotice && mode === 'notice_leave_only' && t.notice_rule === 'not_allowed') errs.push({ field: 'type', message: 'During the notice period ' + t.name + ' cannot be taken. Ask for notice-period leave: HR will decide whether it is unpaid or the notice period is extended.' });
  if (onNotice && emp.exit_date && to > dtYmd_(emp.exit_date) && t.notice_rule !== 'notice_leave') errs.push({ field: 'to', message: 'After your last working day (' + dtYmd_(emp.exit_date) + ')' });
  if (errs.length) return { errs: errs };
  var cnt = dtLeaveCount_(emp, t, from, to, half, exceptId);
  if (cnt.error) return { errs: [{ field: 'from', message: cnt.error }] };
  if (dtNum_(t.max_days_per_request) > 0 && cnt.charged > dtNum_(t.max_days_per_request)) errs.push({ field: 'to', message: t.name + ': at most ' + dtNum_(t.max_days_per_request) + ' days at a time' });
  // no two leaves on the same day (two different halves are fine)
  var clash = Store.find('hr.leave_request', function (r) {
    if (r.employee_id !== emp.id || r.id === exceptId || ['pending', 'approved'].indexOf(r.status) < 0) return false;
    var a = dtYmd_(r.charged_from || r.from_date), b = dtYmd_(r.charged_to || r.to_date);
    if (b < cnt.from || a > cnt.to) return false;
    return !(half && r.half_day && r.half_day !== half && a === from);
  })[0];
  if (clash) errs.push({ field: 'from', message: 'Leave from ' + dtYmd_(clash.from_date) + ' to ' + dtYmd_(clash.to_date) + ' is already ' + (clash.status === 'pending' ? 'waiting' : 'approved') + ' on some of these days' });
  var bal = dtLeaveBalance_(emp, t, year, exceptId);
  if (bal.kept && cnt.charged > bal.available) errs.push({ field: 'type', message: 'Not enough ' + t.name + ': ' + bal.available + ' available' + (bal.waiting ? ' (' + bal.waiting + ' waiting)' : '') + ', ' + cnt.charged + ' needed' });
  var needDoc = t.document_after_days !== '' && t.document_after_days !== undefined && t.document_after_days !== null && cnt.charged > dtNum_(t.document_after_days);
  if (cnt.sandwich > 0) warn.push(cnt.sandwich + ' holiday or weekly-off day(s) are counted as leave (sandwich rule)');
  if (from < today) warn.push('Some of these days have passed');
  var wfh = Store.find('hr.attendance_request', function (r) { return r.kind === 'wfh' && r.employee_id === emp.id && ['pending', 'approved'].indexOf(r.status) >= 0 && dtYmd_(r.from_date) <= cnt.to && dtYmd_(r.to_date) >= cnt.from; });
  if (wfh.length) warn.push('Work from home is also asked for on some of these days');
  return { errs: errs, warnings: warn, type: t, year: year, count: cnt, balance: bal, needDoc: needDoc, from: from, to: to, half: half };
}

/* ---------------------------------------------------------------- self-service */
function dtLeaveReqOut_(r) {
  var e = Store.get('mdm.employee', r.employee_id) || {}, t = Store.get('mdm.leave_type', r.leave_type_id) || {}, route = String(r.route || '').split(',').filter(Boolean);
  var by = Store.get('mdm.user', r.raised_by) || {}, hist = []; try { hist = JSON.parse(r.history || '[]'); } catch (x) {}
  return { id: r.id, version: r.version, employeeId: r.employee_id, employee: dtEmpName_(e), code: e.employee_code || '', onNotice: e.status === 'on_notice', exitDate: e.exit_date ? dtYmd_(e.exit_date) : '',
    typeId: t.id, type: t.name || '', typeCode: t.code || '', colour: t.colour || '', paid: dtBool_(t.paid), noticeLeave: t.notice_rule === 'notice_leave',
    from: dtYmd_(r.from_date), to: dtYmd_(r.to_date), half: r.half_day || '', asked: dtNum_(r.days_asked), charged: dtNum_(r.days_charged), sandwich: dtNum_(r.sandwich_days),
    chargedFrom: dtYmd_(r.charged_from || r.from_date), chargedTo: dtYmd_(r.charged_to || r.to_date), reason: r.reason || '', emergency: dtBool_(r.emergency), document: !!r.document_id, documentId: r.document_id || '',
    status: r.status, stage: route[dtNum_(r.stage)] || '', stageLabel: STAGE_LABEL_[route[dtNum_(r.stage)]] || '', route: route, decisionNote: r.decision_note || '', history: hist,
    treatment: r.notice_treatment || '', extension: dtNum_(r.notice_extension_days), cancelReason: r.cancel_reason || '', raisedBy: by.display_name || '',
    year: dtNum_(r.leave_year), at: r.created_at ? new Date(r.created_at).toISOString() : '' };
}
function apiLeaveMe_(p, user) {
  var emp = dtAttMeEmp_(user), today = dtIstYmd_(dtAttNow_()), year = /^\d{4}$/.test(String(p.year || '')) ? Number(p.year) : dtLeaveYear_(today, user);
  var reqs = Store.find('hr.leave_request', function (r) { return r.employee_id === emp.id && !r.deleted_at; }).sort(function (a, b) { return dtYmd_(b.from_date) < dtYmd_(a.from_date) ? -1 : 1; }).slice(0, 40).map(dtLeaveReqOut_);
  var range = dtLeaveYearRange_(year, user);
  return { employee: { id: emp.id, name: dtEmpName_(emp), code: emp.employee_code, onNotice: emp.status === 'on_notice', exitDate: emp.exit_date ? dtYmd_(emp.exit_date) : '' },
    today: today, year: year, yearFrom: range.from, yearTo: range.to, balances: dtLeaveBalances_(emp, year), requests: reqs,
    noticeMode: dtSetting_(user, 'leave.on_notice', 'notice_leave_only'), advance: Number(dtSetting_(user, 'leave.advance_days', '0')), back: Number(dtSetting_(user, 'leave.back_days', '7')),
    holidays: Store.find('mdm.holiday_calendar', function (h) { return h.status === 'active' && dtYmd_(h.holiday_date) >= today; }).filter(function (h) { return dtHolidayFor_(emp, dtYmd_(h.holiday_date)); })
      .map(function (h) { return { date: dtYmd_(h.holiday_date), name: h.name }; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(0, 8) };
}
function dtLeaveTarget_(p, user) {
  var me = dtEmpOf_(user), emp = p.employeeId ? Store.get('mdm.employee', p.employeeId) : me;
  if (!emp || !dtActiveEmp_(emp)) throw new DtError('not_found', 'Not found');
  var forOther = !me || me.id !== emp.id;
  if (forOther && !user.can('hr.leave_request.decide_hr')) throw new DtError('no_access', 'msg.no_access');
  return { emp: emp, forOther: forOther };
}
/** leave.preview: what a request would count, with its problems, before it is sent. */
function apiLeavePreview_(p, user) {
  var tg = dtLeaveTarget_(p, user), c = dtLeaveCheck_(Object.assign({}, p, { forOther: tg.forOther }), user, tg.emp, p.id || '');
  return { ok: !c.errs.length, errors: c.errs, warnings: c.warnings || [], asked: c.count ? c.count.asked : 0, charged: c.count ? c.count.charged : 0, sandwich: c.count ? c.count.sandwich : 0,
    chargedFrom: c.count ? c.count.from : '', chargedTo: c.count ? c.count.to : '', available: c.balance ? c.balance.available : '', kept: c.balance ? c.balance.kept : false, needDoc: !!c.needDoc };
}
function dtLeaveRoute_(user, emp) {
  var route = (ATT_ROUTES_[dtSetting_(user, 'leave.route', 'line_hr')] || ATT_ROUTES_.line_hr).slice();
  var u = Store.find('mdm.user', function (x) { return x.employee_id === emp.id && x.status === 'active'; })[0];
  var isHr = u && Auth.context(u, Store.get('mdm.company', user.companyId), '').can('hr.leave_request.decide_hr');
  if (isHr && dtSetting_(user, 'leave.hr_own_route', 'top') === 'top') route = route.map(function (s) { return s === 'hr' ? 'top' : s; }).filter(function (s, i, a) { return a.indexOf(s) === i; });
  return route;
}
function dtLeaveStageUsers_(user, emp, stage, raisedBy) {
  var users = [];
  if (stage === 'line') users = dtLineManagers_(emp).map(function (m) { return Store.find('mdm.user', function (u) { return u.employee_id === m.id && u.status === 'active'; })[0]; }).filter(Boolean);
  else users = dtUsersWith_(user, stage === 'hr' ? 'hr.leave_request.decide_hr' : 'hr.leave_request.decide_top');
  var own = Store.find('mdm.user', function (u) { return u.employee_id === emp.id; }).map(function (u) { return u.id; });
  return users.filter(function (u) { return own.indexOf(u.id) < 0 && u.id !== raisedBy; }).map(function (u) { return u.id; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
}
function dtLeaveNextStage_(user, emp, route, from, raisedBy, done) {
  for (var i = from; i < route.length; i++) {
    var ids = dtLeaveStageUsers_(user, emp, route[i], raisedBy).filter(function (id) { return !done || done.indexOf(id) < 0; });
    if (ids.length) return { stage: i, ids: ids };
  }
  return null;
}
function dtLeaveWhat_(r, t) { return (t ? t.name : 'Leave') + ' ' + (r.half_day ? dtYmd_(r.from_date) + ' (' + r.half_day + ' half)' : dtYmd_(r.from_date) + (dtYmd_(r.to_date) !== dtYmd_(r.from_date) ? ' to ' + dtYmd_(r.to_date) : '')); }
/** leave.ask {typeId, from, to, half?, reason, emergency?, employeeId?, document?: {dataUrl, fileName}}. */
function apiLeaveAsk_(p, user) {
  var tg = dtLeaveTarget_(p, user), emp = tg.emp, c = dtLeaveCheck_(Object.assign({}, p, { forOther: tg.forOther }), user, emp, '');
  var errs = c.errs.slice(), reason = String(p.reason || '').trim();
  if (!reason) errs.push({ field: 'reason', message: 'Say why' });
  var doc = null;
  if (!errs.length && p.document && p.document.dataUrl) { doc = dtDocsIn_([{ kind: 'other', dataUrl: p.document.dataUrl, fileName: p.document.fileName }], errs)[0] || null; }
  if (!errs.length && c.needDoc && !doc) errs.push({ field: 'document', message: c.type.name + ' longer than ' + dtNum_(c.type.document_after_days) + ' days needs a supporting document (for example a medical certificate)' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var route = dtLeaveRoute_(user, emp), next = dtLeaveNextStage_(user, emp, route, 0, user.id);
  if (!next) throw new DtError('invalid', 'Nobody can decide this yet: the org chart has no line manager for ' + dtEmpName_(emp) + ' and nobody holds the HR right. Ask HR.');
  var file = null;
  if (doc) { var label = emp.employee_code + ' ' + dtEmpName_(emp) + ' - leave ' + c.from + ' - ' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HHmm') + '.' + doc.ext; file = dtEmpFolder_(emp).createFile(Utilities.newBlob(doc.bytes, doc.mime, label)); doc.label = label; }
  var saved;
  try {
    Tx.run('leave_request', user, function (tx) {
      var docRow = file ? tx.insert('hr.document', { employee_id: emp.id, doc_kind: 'leave_support', title: 'Leave ' + c.from + (c.to !== c.from ? ' to ' + c.to : ''), file_ref: file.getId(), file_name: doc.label, mime_type: doc.mime, size_kb: doc.kb,
        access_class: 'restricted', uploaded_by: user.id, uploaded_at: new Date(), status: 'active' }) : null;
      saved = tx.insert('hr.leave_request', { employee_id: emp.id, leave_type_id: c.type.id, leave_year: c.year, from_date: dtYmdDate_(c.from), to_date: dtYmdDate_(c.to), half_day: c.half,
        days_asked: c.count.asked, days_charged: c.count.charged, sandwich_days: c.count.sandwich, charged_from: dtYmdDate_(c.count.from), charged_to: dtYmdDate_(c.count.to),
        reason: reason, emergency: !!p.emergency, document_id: docRow ? docRow.id : '', raised_by: user.id, route: route.join(','), stage: next.stage, approver_ids: next.ids.join(','), status: 'pending', history: '[]' });
      next.ids.forEach(function (id) { dtNotify_(tx, id, dtEmpName_(emp) + ' asks for ' + dtLeaveWhat_(saved, c.type) + ' (' + c.count.charged + ' day' + (c.count.charged === 1 ? '' : 's') + '). Please decide.', 'team_attendance|hr.leave_request|' + saved.id); });
      if (tg.forOther) dtNotifyEmp_(tx, emp.id, 'HR asked for ' + dtLeaveWhat_(saved, c.type) + ' for you.', 'my_leave');
    });
  } catch (err) { if (file) try { file.setTrashed(true); } catch (x) {} throw err; }
  return { request: dtLeaveReqOut_(Store.get('hr.leave_request', saved.id)), warnings: c.warnings };
}
function apiLeaveWithdraw_(p, user) {
  var r = Store.get('hr.leave_request', p.id), me = dtEmpOf_(user);
  if (!r || ((!me || me.id !== r.employee_id) && r.raised_by !== user.id)) throw new DtError('not_found', 'Not found');
  if (r.status !== 'pending') throw new DtError('invalid', 'Only a waiting request can be withdrawn. Cancel an approved leave instead.');
  Tx.run('leave_withdraw', user, function (tx) {
    tx.update('hr.leave_request', r.id, { status: 'withdrawn', approver_ids: '' }, p.version);
    String(r.approver_ids || '').split(',').filter(Boolean).forEach(function (id) { dtNotify_(tx, id, dtEmpName_(Store.get('mdm.employee', r.employee_id)) + ' withdrew ' + dtLeaveWhat_(r, Store.get('mdm.leave_type', r.leave_type_id)) + '.', 'team_attendance'); });
  });
  return dtLeaveReqOut_(Store.get('hr.leave_request', r.id));
}
/** leave.cancel {id, reason}: the employee cancels approved leave that has not started; HR (cancel_any) cancels any approved leave. */
function apiLeaveCancel_(p, user) {
  var r = Store.get('hr.leave_request', p.id), me = dtEmpOf_(user), today = dtIstYmd_(dtAttNow_()), reason = String(p.reason || '').trim();
  if (!r || r.status !== 'approved') throw new DtError('not_found', 'Only approved leave can be cancelled');
  var own = me && me.id === r.employee_id, hr = user.can('hr.leave_request.cancel_any') && !own;
  if (!own && !hr) throw new DtError('no_access', 'msg.no_access');
  if (own && dtYmd_(r.charged_from || r.from_date) <= today) throw new DtError('invalid', 'This leave has started. Ask HR to change it.');
  if (hr && !reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Give the reason; it stays in the record' }]);
  if (Store.find('hr.attendance', function (a) { return a.leave_request_id === r.id && dtBool_(a.locked); }).length) throw new DtError('invalid', 'A month of this leave is closed for payroll');
  var t = Store.get('mdm.leave_type', r.leave_type_id) || {};
  Tx.run('leave_cancel', user, function (tx) {
    tx.update('hr.leave_request', r.id, { status: 'cancelled', cancel_reason: reason || 'Cancelled by the employee' }, p.version);
    tx.insert('hr.leave_ledger', { employee_id: r.employee_id, leave_type_id: r.leave_type_id, leave_year: r.leave_year, entry_date: dtYmdDate_(today), kind: 'cancelled', days: dtNum_(r.days_charged), request_id: r.id,
      note: reason || 'Cancelled by the employee', by_user: user.id });
    // days already marked as leave in attendance go back to absent (HR corrects them if the person was at work)
    Store.find('hr.attendance', function (a) { return a.leave_request_id === r.id && dtAttActive_(a); }).forEach(function (a) {
      if (a.first_in) tx.update('hr.attendance', a.id, { leave_request_id: '', leave_days: '' });
      else tx.update('hr.attendance', a.id, { status: 'absent', leave_request_id: '', leave_days: '', notes: 'Leave cancelled: ' + (reason || 'by the employee') });
    });
    if (r.notice_treatment === 'extend_notice' && dtNum_(r.notice_extension_days) > 0) {
      var e = Store.get('mdm.employee', r.employee_id);
      if (e && e.status === 'on_notice' && e.exit_date) tx.update('mdm.employee', e.id, { exit_date: dtYmdDate_(dtYmdAdd_(dtYmd_(e.exit_date), -dtNum_(r.notice_extension_days))) });
    }
    tx.log('hr.leave_request', r.id, 'update', 'Leave cancelled' + (reason ? ': ' + reason : ''));
    if (hr) dtNotifyEmp_(tx, r.employee_id, 'HR cancelled your ' + dtLeaveWhat_(r, t) + ': ' + reason + '. The days are back in your balance.', 'my_leave');
  });
  return dtLeaveReqOut_(Store.get('hr.leave_request', r.id));
}

/* ---------------------------------------------------------------- decisions */
function dtLeaveWaiting_(user) { return Store.find('hr.leave_request', function (r) { return r.status === 'pending' && String(r.approver_ids || '').split(',').indexOf(user.id) >= 0; }); }
/** leave.decide {id, decision: approve | reject, note, treatment?: loss_of_pay | extend_notice}. */
function apiLeaveDecide_(p, user) {
  var r = Store.get('hr.leave_request', p.id);
  if (!r) throw new DtError('not_found', 'Not found');
  if (r.status !== 'pending' || String(r.approver_ids || '').split(',').indexOf(user.id) < 0) throw new DtError('no_access', 'This request is not waiting for you');
  var emp = Store.get('mdm.employee', r.employee_id), t = Store.get('mdm.leave_type', r.leave_type_id) || {}, route = String(r.route).split(','), note = String(p.note || '').trim();
  if (p.decision !== 'approve' && p.decision !== 'reject') throw new DtError('invalid', 'Approve or turn down');
  if (p.decision === 'reject' && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  var hist = []; try { hist = JSON.parse(r.history || '[]'); } catch (e) {}
  hist.push({ stage: route[dtNum_(r.stage)], by: user.id, name: user.name || '', at: new Date().toISOString(), decision: p.decision, note: note });
  var next = p.decision === 'approve' ? dtLeaveNextStage_(user, emp, route, dtNum_(r.stage) + 1, r.raised_by, hist.map(function (h) { return h.by; })) : null;
  var final = p.decision === 'approve' && !next, treatment = '';
  if (final) {
    // check again: the balance or the days may have changed since it was asked for
    var c = dtLeaveCheck_({ typeId: r.leave_type_id, from: dtYmd_(r.from_date), to: dtYmd_(r.to_date), half: r.half_day, emergency: true, forOther: true }, dtLeaveUserCtx_(user), emp, r.id);
    var hard = (c.errs || []).filter(function (e) { return e.field !== 'from' || !/days back/.test(e.message); });
    if (hard.length) throw new DtError('invalid', hard.map(function (e) { return e.message; }).join('. '));
    if (t.notice_rule === 'notice_leave') {
      treatment = p.treatment;
      if (['loss_of_pay', 'extend_notice'].indexOf(treatment) < 0) throw new DtError('invalid', 'invalid', [{ field: 'treatment', message: 'Pick: unpaid, or extend the notice period by the days' }]);
    }
  }
  Tx.run('leave_decide', user, function (tx) {
    var ch = { history: JSON.stringify(hist), decided_by: user.id, decided_at: new Date(), decision_note: note };
    if (p.decision !== 'approve') { ch.status = 'rejected'; ch.approver_ids = ''; }
    else if (next) { ch.stage = next.stage; ch.approver_ids = next.ids.join(','); }
    else {
      ch.status = 'approved'; ch.approver_ids = '';
      ch.days_charged = c.count.charged; ch.days_asked = c.count.asked; ch.sandwich_days = c.count.sandwich; ch.charged_from = dtYmdDate_(c.count.from); ch.charged_to = dtYmdDate_(c.count.to);
      if (treatment) { ch.notice_treatment = treatment; ch.notice_extension_days = treatment === 'extend_notice' ? c.count.charged : 0; }
    }
    var row = tx.update('hr.leave_request', r.id, ch, p.version);
    if (ch.status === 'approved') dtLeaveApply_(tx, row, emp, t, treatment, c.count.charged);
    if (next) next.ids.forEach(function (id) { dtNotify_(tx, id, dtEmpName_(emp) + ': ' + dtLeaveWhat_(r, t) + ' waits for you.', 'team_attendance|hr.leave_request|' + r.id); });
    if (ch.status) dtNotifyEmp_(tx, r.employee_id, 'Your ' + dtLeaveWhat_(r, t) + ' was ' + (ch.status === 'approved' ? 'approved' + (treatment === 'extend_notice' ? '; your notice period is extended by ' + c.count.charged + ' days' : treatment === 'loss_of_pay' ? ' as unpaid leave' : '') : 'turned down' + (note ? ': ' + note : '')) + '.', 'my_leave');
  });
  return dtLeaveReqOut_(Store.get('hr.leave_request', r.id));
}
/** Approval: the days leave the balance; days already marked absent become leave; notice-period leave as HR decided. */
function dtLeaveApply_(tx, r, emp, t, treatment, days) {
  var today = dtIstYmd_(dtAttNow_());
  tx.insert('hr.leave_ledger', { employee_id: emp.id, leave_type_id: t.id, leave_year: r.leave_year, entry_date: dtYmdDate_(today), kind: 'taken', days: -days, request_id: r.id, note: dtLeaveWhat_(r, t) });
  var from = dtYmd_(r.charged_from || r.from_date), to = dtYmd_(r.charged_to || r.to_date);
  Store.find('hr.attendance', function (a) { return a.employee_id === emp.id && dtAttActive_(a) && dtYmd_(a.attendance_date) >= from && dtYmd_(a.attendance_date) <= to && dtYmd_(a.attendance_date) < today; }).forEach(function (a) {
    var ymd = dtYmd_(a.attendance_date);
    if (r.half_day) { if (ymd === from) tx.update('hr.attendance', a.id, { leave_request_id: r.id, leave_days: 0.5 }); return; }
    if (a.first_in) return;   // they were at work that day: left for HR to sort out
    if (!dtBool_(t.sandwich) && ['holiday', 'weekly_off'].indexOf(a.status) >= 0) return;
    tx.update('hr.attendance', a.id, { status: 'leave', leave_request_id: r.id, leave_days: 1, notes: t.name });
  });
  if (treatment === 'extend_notice' && emp.exit_date) {
    var nd = dtYmdAdd_(dtYmd_(emp.exit_date), days);
    tx.update('mdm.employee', emp.id, { exit_date: dtYmdDate_(nd) });
    tx.log('mdm.employee', emp.id, 'update', 'Notice period extended by ' + days + ' days for notice-period leave; last day now ' + nd);
  }
}

/* ---------------------------------------------------------------- team and HR */
function apiLeaveTeam_(p, user) {
  var scope = dtAttScope_(user), ids = {}; scope.forEach(function (e) { ids[e.id] = true; });
  var waiting = dtLeaveWaiting_(user);
  if (!scope.length && !waiting.length) throw new DtError('no_access', 'msg.no_access');
  var today = dtIstYmd_(dtAttNow_()), month = /^\d{4}-\d\d$/.test(p.month || '') ? p.month : today.slice(0, 7), mFrom = month + '-01', mTo = dtYmdAdd_(dtYmd_(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)), -1);
  var inMonth = Store.find('hr.leave_request', function (r) { return ids[r.employee_id] && ['pending', 'approved'].indexOf(r.status) >= 0 && dtYmd_(r.charged_from || r.from_date) <= mTo && dtYmd_(r.charged_to || r.to_date) >= mFrom; })
    .sort(function (a, b) { return dtYmd_(a.from_date) < dtYmd_(b.from_date) ? -1 : 1; }).map(dtLeaveReqOut_);
  var others = Store.find('hr.leave_request', function (r) { return ids[r.employee_id] && r.status === 'pending' && String(r.approver_ids || '').split(',').indexOf(user.id) < 0; }).map(dtLeaveReqOut_);
  var out = { month: month, today: today, waiting: waiting.map(dtLeaveReqOut_), others: others, leaves: inMonth, canCancel: user.can('hr.leave_request.cancel_any'),
    canAsk: user.can('hr.leave_request.decide_hr'), canAdjust: user.can('hr.leave_ledger.adjust'), canEncash: user.can('hr.leave_ledger.encash') };
  if (user.can('hr.leave_ledger.view') || user.can('hr.leave_ledger.adjust')) {
    var year = dtLeaveYear_(today, user), types = dtLeaveTypes_().filter(function (t) { return LEAVE_BALANCED_.indexOf(t.balance_kind) >= 0; });
    out.year = year; out.types = types.map(function (t) { return { id: t.id, code: t.code, name: t.name, encashable: dtBool_(t.encashable), kind: t.balance_kind }; });
    out.balances = scope.map(function (e) { return { id: e.id, code: e.employee_code, name: dtEmpName_(e), onNotice: e.status === 'on_notice',
      cells: types.map(function (t) { if (!dtLeaveTypeFor_(e, t)) return null; var b = dtLeaveBalance_(e, t, year); return { balance: b.balance, waiting: b.waiting, available: b.available }; }) }; });
    out.employees = scope.map(function (e) { return { id: e.id, name: dtEmpName_(e), code: e.employee_code }; });
    out.allTypes = dtLeaveTypes_().map(function (t) { return { id: t.id, name: t.name, half: dtBool_(t.half_day_allowed), notice: t.notice_rule }; });
  }
  return out;
}
/** leave.employee {employeeId, year?}: one person's balances and ledger, for HR. */
function apiLeaveEmployee_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId); if (!e) throw new DtError('not_found', 'Not found');
  var year = /^\d{4}$/.test(String(p.year || '')) ? Number(p.year) : dtLeaveYear_(dtIstYmd_(dtAttNow_()), user), names = {};
  Store.all('mdm.user', true).forEach(function (u) { names[u.id] = u.display_name; });
  var types = {}; dtLeaveTypes_(true).forEach(function (t) { types[t.id] = t; });
  var ledger = Store.find('hr.leave_ledger', function (l) { return l.employee_id === e.id && !l.deleted_at && (dtNum_(l.leave_year) === year || (types[l.leave_type_id] || {}).balance_kind === 'granted'); })
    .sort(function (a, b) { return dtYmd_(a.entry_date) < dtYmd_(b.entry_date) ? -1 : dtYmd_(a.entry_date) > dtYmd_(b.entry_date) ? 1 : new Date(a.created_at) - new Date(b.created_at); })
    .map(function (l) { var t = types[l.leave_type_id] || {}; return { date: dtYmd_(l.entry_date), type: t.code || '', typeName: t.name || '', kind: l.kind, days: dtNum_(l.days), note: l.note || '', by: names[l.by_user] || '' }; });
  var me = dtEmpOf_(user);
  return { employee: { id: e.id, name: dtEmpName_(e), code: e.employee_code, onNotice: e.status === 'on_notice' }, year: year, balances: dtLeaveBalances_(e, year), ledger: ledger,
    canAdjust: user.can('hr.leave_ledger.adjust') && !(me && me.id === e.id), canEncash: user.can('hr.leave_ledger.encash') && !(me && me.id === e.id) };
}
/** leave.adjust {employeeId, typeId, kind: opening | grant | adjust, days, note, year?}. */
function apiLeaveAdjust_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId), t = Store.get('mdm.leave_type', p.typeId), me = dtEmpOf_(user), errs = [];
  if (!e || !dtActiveEmp_(e)) throw new DtError('not_found', 'Not found');
  if (me && me.id === e.id) throw new DtError('no_access', 'Someone else must change your own leave balance');
  var kind = ['opening', 'grant', 'adjust'].indexOf(p.kind) >= 0 ? p.kind : '', days = Math.round(Number(p.days) * 100) / 100, note = String(p.note || '').trim();
  var year = /^\d{4}$/.test(String(p.year || '')) ? Number(p.year) : dtLeaveYear_(dtIstYmd_(dtAttNow_()), user);
  if (!t || LEAVE_BALANCED_.indexOf(t.balance_kind) < 0) errs.push({ field: 'type', message: 'Pick a kind of leave that keeps a balance' });
  if (!kind) errs.push({ field: 'kind', message: 'Pick opening balance, given by HR or a correction' });
  if (!isFinite(days) || !days || Math.abs(days) > 400 || Math.round(days * 2) !== days * 2) errs.push({ field: 'days', message: 'Days in halves, e.g. 1, 1.5 or -2' });
  if (kind !== 'adjust' && days < 0) errs.push({ field: 'days', message: 'Only a correction can take days away' });
  if (t && kind === 'grant' && t.balance_kind !== 'granted') errs.push({ field: 'kind', message: t.name + ' is not given by HR; use a correction' });
  if (!note) errs.push({ field: 'note', message: 'Give the reason; it stays in the record' });
  if (t && kind === 'opening' && Store.find('hr.leave_ledger', function (l) { return l.employee_id === e.id && l.leave_type_id === t.id && l.kind === 'opening' && dtNum_(l.leave_year) === year; }).length) errs.push({ field: 'kind', message: 'The opening balance for ' + year + ' is already entered; use a correction' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (days < 0) { var b = dtLeaveBalance_(e, t, year); if (b.available + days < 0) throw new DtError('invalid', 'invalid', [{ field: 'days', message: 'Only ' + b.available + ' available' + (b.waiting ? ' (' + b.waiting + ' waiting)' : '') }]); }
  Tx.run('leave_adjust', user, function (tx) {
    tx.insert('hr.leave_ledger', { employee_id: e.id, leave_type_id: t.id, leave_year: year, entry_date: dtYmdDate_(dtIstYmd_(dtAttNow_())), kind: kind, days: days, note: note, by_user: user.id });
    if (kind === 'grant') dtNotifyEmp_(tx, e.id, 'You were given ' + days + ' day(s) of ' + t.name + ': ' + note + '.' + (dtNum_(t.credit_valid_days) ? ' Use within ' + dtNum_(t.credit_valid_days) + ' days.' : ''), 'my_leave');
  });
  return apiLeaveEmployee_({ employeeId: e.id, year: year }, user);
}
/** leave.encash {employeeId, typeId, days, note}: days paid out through payroll leave the balance. */
function apiLeaveEncash_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId), t = Store.get('mdm.leave_type', p.typeId), me = dtEmpOf_(user), errs = [];
  if (!e) throw new DtError('not_found', 'Not found');
  if (me && me.id === e.id) throw new DtError('no_access', 'Someone else must encash your own leave');
  var days = Math.round(Number(p.days) * 100) / 100, note = String(p.note || '').trim(), year = dtLeaveYear_(dtIstYmd_(dtAttNow_()), user);
  if (!t || !dtBool_(t.encashable)) errs.push({ field: 'type', message: 'Pick a kind of leave that can be encashed' });
  if (!(days > 0) || Math.round(days * 2) !== days * 2) errs.push({ field: 'days', message: 'Days in halves, more than 0' });
  if (!note) errs.push({ field: 'note', message: 'Give the reason; it stays in the record' });
  if (!errs.length) { var b = dtLeaveBalance_(e, t, year); if (days > b.available) errs.push({ field: 'days', message: 'Only ' + b.available + ' available' }); }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('leave_encash', user, function (tx) {
    tx.insert('hr.leave_ledger', { employee_id: e.id, leave_type_id: t.id, leave_year: year, entry_date: dtYmdDate_(dtIstYmd_(dtAttNow_())), kind: 'encash', days: -days, note: note + ' (to be paid through payroll)', by_user: user.id });
    dtNotifyEmp_(tx, e.id, days + ' day(s) of ' + t.name + ' were encashed; the amount comes through payroll.', 'my_leave');
  });
  return apiLeaveEmployee_({ employeeId: e.id, year: year }, user);
}
function apiLeaveDoc_(p, user) {
  var r = Store.get('hr.leave_request', p.id); if (!r || !r.document_id) throw new DtError('not_found', 'Not found');
  var e = Store.get('mdm.employee', r.employee_id), me = dtEmpOf_(user);
  var ok = (me && me.id === e.id) || user.can('hr.document.view') || String(r.approver_ids || '').split(',').indexOf(user.id) >= 0 || (me && dtLineManagers_(e).some(function (m) { return m.id === me.id; }));
  if (!ok) throw new DtError('no_access', 'msg.no_access');
  var d = Store.get('hr.document', r.document_id), f = DriveApp.getFileById(d.file_ref), b = f.getBlob();
  Tx.run('leave_document_open', user, function (tx) { tx.log('mdm.employee', e.id, 'export', 'Leave document opened (' + d.file_name + ')'); });
  return { name: d.file_name, mime: d.mime_type, dataUrl: 'data:' + d.mime_type + ';base64,' + Utilities.base64Encode(b.getBytes()) };
}

/* ---------------------------------------------------------------- leave types */
var LEAVE_TYPE_FIELDS_ = ['code', 'name', 'paid', 'balance_kind', 'days_per_year', 'credit', 'prorate_joiners', 'work_days_per_day', 'min_days_worked', 'eligible_after_days', 'max_carry_forward', 'year_end_excess',
  'encashable', 'credit_valid_days', 'max_days_per_request', 'half_day_allowed', 'sandwich', 'notice_rule', 'forfeit_on_notice', 'document_after_days', 'eligible_gender', 'colour', 'sort_order', 'status'];
function apiLeaveTypes_(p, user) {
  return { types: dtLeaveTypes_(true).map(dtPlain_), can: user.can('mdm.leave_type.edit') || user.can('mdm.leave_type.create') };
}
function apiLeaveTypeSave_(p, user) {
  var row = {}, errs = [], bools = ['paid', 'prorate_joiners', 'encashable', 'half_day_allowed', 'sandwich', 'forfeit_on_notice'];
  var nums = ['days_per_year', 'work_days_per_day', 'min_days_worked', 'eligible_after_days', 'max_carry_forward', 'credit_valid_days', 'max_days_per_request', 'document_after_days', 'sort_order'];
  LEAVE_TYPE_FIELDS_.forEach(function (k) { if (k in p) row[k] = p[k]; });
  bools.forEach(function (k) { row[k] = row[k] === true || row[k] === 'true' || row[k] === 'yes'; });
  nums.forEach(function (k) { if (row[k] === '' || row[k] === undefined || row[k] === null) { row[k] = ''; return; } row[k] = Number(row[k]); if (!isFinite(row[k]) || row[k] < 0) errs.push({ field: k, message: 'A number, 0 or more' }); });
  row.code = String(row.code || '').trim().toUpperCase(); row.name = String(row.name || '').trim(); row.status = row.status || 'active';
  if (!/^[A-Z0-9]{1,10}$/.test(row.code)) errs.push({ field: 'code', message: 'A short code of letters or digits' });
  if (Store.find('mdm.leave_type', function (t) { return t.code === row.code && t.id !== p.id; }).length) errs.push({ field: 'code', message: 'This code is in use' });
  if (!row.name) errs.push({ field: 'name', message: 'Give the name' });
  if (dtChoices_('mdm.leave_type', 'balance_kind').indexOf(row.balance_kind) < 0) errs.push({ field: 'balance_kind', message: 'Pick how the balance comes' });
  if (dtChoices_('mdm.leave_type', 'notice_rule').indexOf(row.notice_rule) < 0) errs.push({ field: 'notice_rule', message: 'Pick what happens during notice' });
  if (row.balance_kind === 'yearly') {
    if (!(row.days_per_year > 0)) errs.push({ field: 'days_per_year', message: 'Days a year' });
    if (['upfront', 'monthly'].indexOf(row.credit) < 0) errs.push({ field: 'credit', message: 'Pick when the days are given' });
  } else row.credit = row.balance_kind === 'yearly' ? row.credit : '';
  if (row.balance_kind === 'earned_by_work' && !(row.work_days_per_day > 0)) errs.push({ field: 'work_days_per_day', message: 'Days worked for one day of leave (20 under the Labour Codes)' });
  if (row.balance_kind === 'earned_by_work') row.forfeit_on_notice = false;   // paid on exit, never given up
  if (row.max_carry_forward !== '' && !row.year_end_excess) row.year_end_excess = 'lapse';
  if (row.eligible_gender && ['female', 'male'].indexOf(row.eligible_gender) < 0) row.eligible_gender = '';
  if (row.colour && !/^#[0-9a-f]{6}$/i.test(row.colour)) errs.push({ field: 'colour', message: 'A colour such as #2e7d32' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('leave_type_save', user, function (tx) { if (p.id) tx.update('mdm.leave_type', p.id, row, p.version); else tx.insert('mdm.leave_type', row); });
  return apiLeaveTypes_({}, user);
}

/* ---------------------------------------------------------------- notice period */
/** When a person goes on notice: the balances of types marked forfeit_on_notice are given up, once. */
function dtLeaveForfeit_(tx, user, emp) {
  var year = dtLeaveYear_(dtIstYmd_(dtAttNow_()), user), out = [];
  dtLeaveTypes_().filter(function (t) { return dtBool_(t.forfeit_on_notice) && t.balance_kind !== 'earned_by_work'; }).forEach(function (t) {
    if (Store.find('hr.leave_ledger', function (l) { return l.employee_id === emp.id && l.leave_type_id === t.id && l.kind === 'forfeit' && l.period === 'notice'; }).length) return;
    var b = dtLeaveBalance_(emp, t, year);
    if (b.balance > 0) { tx.insert('hr.leave_ledger', { employee_id: emp.id, leave_type_id: t.id, leave_year: year, entry_date: dtYmdDate_(dtIstYmd_(dtAttNow_())), kind: 'forfeit', days: -b.balance, period: 'notice', note: 'Given up on going on notice', by_user: user.id }); out.push(t.code + ' ' + b.balance); }
  });
  return out;
}

/* ---------------------------------------------------------------- nightly */
function dtLeaveHas_(ledger, empId, typeId, kind, period) { return (ledger[empId] || []).some(function (l) { return l.leave_type_id === typeId && l.kind === kind && String(l.period) === period && !l.deleted_at; }); }
/** Days worked in a span from attendance (present, work from home, on duty = 1; half day = ½) and days of leave (which count towards the threshold only). */
function dtLeaveWorked_(emp, from, to) {
  var worked = 0, leave = 0;
  Store.find('hr.attendance', function (a) { return a.employee_id === emp.id && dtAttActive_(a) && dtYmd_(a.attendance_date) >= from && dtYmd_(a.attendance_date) <= to; }).forEach(function (a) {
    if (['present', 'wfh', 'on_duty'].indexOf(a.status) >= 0) worked += dtNum_(a.leave_days) === 0.5 ? 0.5 : 1;
    else if (a.status === 'half_day') worked += 0.5;
    if (a.status === 'leave') leave += 1; else if (dtNum_(a.leave_days) === 0.5) leave += 0.5;
  });
  return { worked: worked, leave: leave };
}
function dtLeaveNightly_(user) {
  var today = dtIstYmd_(dtAttNow_()), year = dtLeaveYear_(today, user), range = dtLeaveYearRange_(year, user), prev = dtLeaveYearRange_(year - 1, user);
  var done = { credits: 0, carried: 0, lapsed: 0, encashed: 0, compoff: 0, expired: 0 }, types = dtLeaveTypes_();
  var emps = Store.find('mdm.employee', function (e) { return dtActiveEmp_(e) && e.join_date && dtYmd_(e.join_date) <= today; });
  var ledger = {}, r2 = function (n) { return Math.round(n * 100) / 100; };
  Store.all('hr.leave_ledger').forEach(function (l) { (ledger[l.employee_id] = ledger[l.employee_id] || []).push(l); });
  Tx.run('leave_nightly', user, function (tx) {
    var add = function (row) { row.entry_date = row.entry_date || dtYmdDate_(today); tx.insert('hr.leave_ledger', row); (ledger[row.employee_id] = ledger[row.employee_id] || []).push(row); };
    emps.forEach(function (e) {
      var joined = dtYmd_(e.join_date);
      types.filter(function (t) { return dtLeaveTypeFor_(e, t); }).forEach(function (t) {
        // 1. close last year: carry forward up to the limit, the rest lapses or is encashed (not for comp-off, which lapses by its own days)
        if (t.balance_kind === 'yearly' || t.balance_kind === 'earned_by_work') {
          if (joined <= prev.to && !dtLeaveHas_(ledger, e.id, t.id, 'carry_forward', 'close:' + (year - 1)) && !dtLeaveHas_(ledger, e.id, t.id, 'lapse', 'close:' + (year - 1)) && !dtLeaveHas_(ledger, e.id, t.id, 'encash', 'close:' + (year - 1))) {
            var bal = 0; (ledger[e.id] || []).forEach(function (l) { if (l.leave_type_id === t.id && dtNum_(l.leave_year) === year - 1 && !l.deleted_at) bal += dtNum_(l.days); }); bal = r2(bal);
            if (bal > 0) {
              var cap = t.max_carry_forward === '' || t.max_carry_forward === undefined ? 0 : dtNum_(t.max_carry_forward);
              // leave asked for and refused is carried forward beyond the limit (Labour Codes)
              if (t.balance_kind === 'earned_by_work') Store.find('hr.leave_request', function (r) { return r.employee_id === e.id && r.leave_type_id === t.id && r.status === 'rejected' && dtNum_(r.leave_year) === year - 1; }).forEach(function (r) { cap += dtNum_(r.days_charged); });
              var carry = Math.min(bal, cap), rest = r2(bal - carry), mark = 'close:' + (year - 1);
              if (carry > 0) { add({ employee_id: e.id, leave_type_id: t.id, leave_year: year - 1, kind: 'carry_forward', days: -carry, period: mark, note: 'Carried into ' + year });
                add({ employee_id: e.id, leave_type_id: t.id, leave_year: year, kind: 'carry_forward', days: carry, period: mark, note: 'Brought from ' + (year - 1) }); done.carried++; }
              if (rest > 0) { var enc = t.year_end_excess === 'encash'; add({ employee_id: e.id, leave_type_id: t.id, leave_year: year - 1, kind: enc ? 'encash' : 'lapse', days: -rest, period: mark,
                note: enc ? 'Above the carry-forward limit: to be paid through payroll' : 'Not carried forward' }); if (enc) done.encashed++; else done.lapsed++; }
            }
          }
        }
        // 2. this year's credits
        if (t.balance_kind === 'yearly') {
          var dpy = dtNum_(t.days_per_year);
          if (t.credit === 'monthly') {
            for (var m = dtYmdDate_(range.from); dtYmd_(m) <= today; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
              var per = dtYmd_(m).slice(0, 7); if (per < joined.slice(0, 7)) continue;
              if (!dtLeaveHas_(ledger, e.id, t.id, 'accrual', per)) { add({ employee_id: e.id, leave_type_id: t.id, leave_year: year, kind: 'accrual', days: r2(dpy / 12), period: per, note: 'Monthly credit ' + per }); done.credits++; }
            }
          } else if (!dtLeaveHas_(ledger, e.id, t.id, 'credit', String(year))) {
            var days = dpy;
            if (joined > range.from && dtBool_(t.prorate_joiners)) { var left = 12 - ((Number(joined.slice(0, 4)) - Number(range.from.slice(0, 4))) * 12 + Number(joined.slice(5, 7)) - Number(range.from.slice(5, 7))); days = Math.round(dpy * left / 12 * 2) / 2; }
            if (days > 0) { add({ employee_id: e.id, leave_type_id: t.id, leave_year: year, kind: 'credit', days: days, period: String(year), note: 'Yearly credit ' + year + (days !== dpy ? ' (from joining)' : '') }); done.credits++; }
          }
        } else if (t.balance_kind === 'earned_by_work' && joined <= prev.to && !dtLeaveHas_(ledger, e.id, t.id, 'earned', String(year - 1))) {
          var w = dtLeaveWorked_(e, joined > prev.from ? joined : prev.from, prev.to), per20 = dtNum_(t.work_days_per_day) || 20, min = dtNum_(t.min_days_worked);
          var earned = w.worked + w.leave >= min ? Math.floor(w.worked / per20) : 0;
          // the mark is written even for 0 days, so the year is looked at once
          add({ employee_id: e.id, leave_type_id: t.id, leave_year: year, kind: 'earned', days: earned, period: String(year - 1), note: 'Earned in ' + (year - 1) + ': ' + w.worked + ' days worked' + (earned ? '' : (w.worked + w.leave < min ? ' (fewer than ' + min + ')' : '')) });
          if (earned) done.credits++;
        }
        // 3. comp-off that lapses: what is left beyond the credits of the last N days
        if (t.balance_kind === 'granted' && dtNum_(t.credit_valid_days) > 0) {
          var cut = dtYmdAdd_(today, -dtNum_(t.credit_valid_days)), b = 0, recent = 0;
          (ledger[e.id] || []).forEach(function (l) { if (l.leave_type_id !== t.id || l.deleted_at) return; b += dtNum_(l.days); if (l.kind === 'grant' && dtNum_(l.days) > 0 && dtYmd_(l.entry_date) > cut) recent += dtNum_(l.days); });
          var waiting = 0; Store.find('hr.leave_request', function (r) { return r.employee_id === e.id && r.leave_type_id === t.id && r.status === 'pending'; }).forEach(function (r) { waiting += dtNum_(r.days_charged); });
          var gone = r2(b - Math.max(recent, waiting));
          if (gone > 0) { add({ employee_id: e.id, leave_type_id: t.id, leave_year: year, kind: 'lapse', days: -gone, period: 'expiry:' + today, note: 'Not used within ' + dtNum_(t.credit_valid_days) + ' days' }); done.expired++; }
        }
      });
    });
    // 4. comp-off for work on a holiday or weekly off yesterday
    var co = types.filter(function (t) { return t.balance_kind === 'granted'; })[0];
    if (co && dtSetting_(user, 'leave.compoff_auto', 'no') === 'yes') {
      var yest = dtYmdAdd_(today, -1);
      Store.find('hr.attendance', function (a) { return dtAttActive_(a) && a.first_in && dtYmd_(a.attendance_date) === yest && ['present', 'half_day', 'on_duty'].indexOf(a.status) >= 0; }).forEach(function (a) {
        var e = Store.get('mdm.employee', a.employee_id); if (!e || !dtActiveEmp_(e)) return;
        var pl = dtAttPlan_(e, yest, true); if (pl.kind !== 'holiday' && pl.kind !== 'weekly_off') return;
        if (dtLeaveHas_(ledger, e.id, co.id, 'grant', 'worked:' + yest)) return;
        var d = a.status === 'half_day' ? 0.5 : 1;
        add({ employee_id: e.id, leave_type_id: co.id, leave_year: dtLeaveYear_(yest, user), kind: 'grant', days: d, period: 'worked:' + yest, note: 'Worked on ' + (pl.kind === 'holiday' ? 'a holiday' + (pl.holiday ? ' (' + pl.holiday + ')' : '') : 'a weekly off') + ', ' + yest });
        dtNotifyEmp_(tx, e.id, 'You get ' + d + ' day of ' + co.name + ' for working on ' + yest + '.' + (dtNum_(co.credit_valid_days) ? ' Use it within ' + dtNum_(co.credit_valid_days) + ' days.' : ''), 'my_leave');
        done.compoff++;
      });
    }
  });
  return done;
}
