/**
 * Drop 8.1: attendance, rebuilt from the HRMS (ATT project) on the DigiTrans core.
 *
 * Check-in and check-out: a live photograph and the phone's location. The location must fall inside a work site's radius,
 * by the person's attendance mode (mdm.employee.attendance_mode): fixed_site = the main site; multi_site = any of their sites;
 * roster_linked = their sites of the kind the day's shift is worked at; unbound = anywhere (location recorded); not_tracked.
 * Approved work from home and a roster day "OD" (on duty away) accept any place. Check-out location is recorded, never refused.
 *
 * The day's plan (dtAttPlan_): the roster code for the day (hr.roster, one row per person per month), else a holiday from
 * mdm.holiday_calendar, else the weekly off (the person's, else the work rule's), else the usual shift (the person's, else the
 * work rule's default). Lateness counts from the shift start plus the grace minutes; early exit to the shift end; overtime
 * beyond the work rule's daily hours (for information); worked less than the rule's half-day hours = half day.
 *
 * Light by design for the morning rush: the photograph is filed in Drive before the save's lock; the save reads only the last
 * rows of hr.attendance (Store.tail) and writes one row; a check-out updates that row in place.
 *
 * Requests (hr.attendance_request): corrections (regularisation, capped a month), short permissions (capped; out in the day
 * or leaving early; not back in time = the rule's breach outcome) and work from home (eligible people, within a monthly cap,
 * one request at a time). Each goes through the stages its setting names (att.route_*): line manager, HR, top; nobody decides
 * their own, and a stage with nobody to decide is skipped. Voids (whole record or the check-out only) are HR's, with a reason.
 *
 * Nightly (dtAttNightly_): no check-out after the shift end + att.missed_out_hours = "No check-out"; yesterday is marked for
 * everyone with no record (absent, weekly off or holiday); short permissions not closed become breaches; photographs older than
 * att.photo_keep_days are moved to the bin.
 */
var ATT_ACTIONS = {
  'att.me': { fn: function (p, u) { return apiAttMe_(p, u); }, self: true },
  'att.punch': { fn: function (p, u) { return apiAttPunch_(p, u); }, self: true },
  'att.perm': { fn: function (p, u) { return apiAttPerm_(p, u); }, self: true },
  'att.ask': { fn: function (p, u) { return apiAttAsk_(p, u); }, self: true },
  'att.withdraw': { fn: function (p, u) { return apiAttWithdraw_(p, u); }, self: true },
  'att.team': { fn: function (p, u) { return apiAttTeam_(p, u); }, self: true },
  'att.register': { fn: function (p, u) { return apiAttRegister_(p, u); }, self: true },
  'att.requests': { fn: function (p, u) { return apiAttRequests_(p, u); }, self: true },
  'att.decide': { fn: function (p, u) { return apiAttDecide_(p, u); }, self: true },
  'att.roster': { fn: function (p, u) { return apiAttRoster_(p, u); }, self: true },
  'att.rosterSave': { fn: function (p, u) { return apiAttRosterSave_(p, u); }, self: true },
  'att.day': { fn: function (p, u) { return apiAttDay_(p, u); }, self: true },
  'att.void': { fn: function (p, u) { return apiAttVoid_(p, u); }, p: 'hr.attendance.void' },
  'att.mark': { fn: function (p, u) { return apiAttMark_(p, u); }, p: 'hr.attendance.create' },
  'att.photo': { fn: function (p, u) { return apiAttPhoto_(p, u); }, self: true },
  'att.setup': { fn: function (p, u) { return apiAttSetup_(p, u); }, any: ['mdm.work_rule.view', 'mdm.shift.view', 'mdm.holiday_calendar.view'] },
  'att.ruleSave': { fn: function (p, u) { return apiAttRuleSave_(p, u); }, any: ['mdm.work_rule.create', 'mdm.work_rule.edit'] },
  'att.shiftSave': { fn: function (p, u) { return apiAttShiftSave_(p, u); }, any: ['mdm.shift.create', 'mdm.shift.edit'] },
  'att.holidaySave': { fn: function (p, u) { return apiAttHolidaySave_(p, u); }, any: ['mdm.holiday_calendar.create', 'mdm.holiday_calendar.edit'] }
};

/* ---------------------------------------------------------------- time */
function dtAttNow_() { return DT_NOW_ ? DT_NOW_() : new Date(); }
function dtYmd_(v) {
  if (!v) return '';
  if (v instanceof Date) { var p = function (n) { return (n < 10 ? '0' : '') + n; }; return v.getFullYear() + '-' + p(v.getMonth() + 1) + '-' + p(v.getDate()); }
  var s = String(v).trim(); if (/^\d{4}-\d\d-\d\d$/.test(s)) return s;
  var d = new Date(s); return isNaN(d.getTime()) ? '' : dtYmd_(d);   // a timestamp: the local (India) day
}
function dtIstYmd_(d) { return Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd'); }
function dtIstHm_(d) { return Utilities.formatDate(d, 'Asia/Kolkata', 'HH:mm'); }
function dtAtIst_(ymd, hm) { return new Date(ymd + 'T' + hm + ':00+05:30'); }
function dtYmdDate_(ymd) { var a = ymd.split('-'); return new Date(Number(a[0]), Number(a[1]) - 1, Number(a[2])); }
function dtYmdAdd_(ymd, n) { var d = dtYmdDate_(ymd); d.setDate(d.getDate() + n); return dtYmd_(d); }
function dtMinutes_(a, b) { return Math.round((b.getTime() - a.getTime()) / 60000); }
function dtHmOk_(s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || '')); }
var DOW_ = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/* ---------------------------------------------------------------- the day's plan */
function dtWorkRule_(emp) {
  var r = emp && emp.work_rule_id ? Store.get('mdm.work_rule', emp.work_rule_id) : null;
  if (r && r.status === 'active') return r;
  var act = Store.find('mdm.work_rule', function (x) { return x.status === 'active'; });
  return act.filter(function (x) { return x.code === 'GEN'; })[0] || act[0] || null;   // blank = the company's general rule
}
function dtShiftByCode_(code) { return Store.find('mdm.shift', function (s) { return s.code === code && s.status === 'active'; })[0] || null; }
function dtUsualShift_(emp, rule) {
  var s = emp && emp.shift_id ? Store.get('mdm.shift', emp.shift_id) : null;
  if (!s && rule && rule.default_shift_id) s = Store.get('mdm.shift', rule.default_shift_id);
  return s && s.status === 'active' ? s : null;
}
function dtRosterRow_(emp, month) { return Store.find('hr.roster', function (r) { return r.employee_id === emp.id && String(r.month) === month; })[0] || null; }
function dtRosterCode_(emp, ymd) {
  var r = dtRosterRow_(emp, ymd.slice(0, 7)); if (!r) return '';
  return String(String(r.days || '').split(',')[Number(ymd.slice(8, 10)) - 1] || '').trim();
}
function dtEmpDept_(emp) { var pos = Store.get('mdm.position', emp.position_id), des = pos ? Store.get('mdm.designation', pos.designation_id) : null; return { dept: des ? des.department_code : '', branch: pos ? pos.branch_id : '' }; }
function dtHolidayFor_(emp, ymd) {
  var where = null;
  return Store.find('mdm.holiday_calendar', function (h) {
    if (h.status !== 'active' || dtYmd_(h.holiday_date) !== ymd) return false;
    if (h.applies_to === 'all') return true;
    where = where || dtEmpDept_(emp);
    return h.applies_to === 'branch' ? h.branch_id === where.branch : h.department_code === where.dept;
  })[0] || null;
}
function dtWeeklyOff_(emp, rule) { return String((emp && emp.weekly_off) || (rule && rule.weekly_off) || 'sun').toLowerCase().split(/[ ,]+/).filter(Boolean); }
function dtWfhOn_(emp, ymd) {
  return Store.find('hr.attendance_request', function (r) { return r.kind === 'wfh' && r.employee_id === emp.id && r.status === 'approved' && dtYmd_(r.from_date) <= ymd && dtYmd_(r.to_date) >= ymd; })[0] || null;
}
/** What the day is for this person: {kind: work | weekly_off | holiday, code, shift, start, end, crosses, onDuty, wfh, holiday}. */
function dtAttPlan_(emp, ymd, noLeave) {
  var rule = dtWorkRule_(emp), code = dtRosterCode_(emp, ymd), usual = dtUsualShift_(emp, rule), shift = usual, kind = 'work', hol = null, onDuty = false;
  if (code === 'WO') kind = 'weekly_off';
  else if (code === 'H') { kind = 'holiday'; hol = dtHolidayFor_(emp, ymd); }
  else if (code === 'OD') onDuty = true;
  else if (code) { shift = dtShiftByCode_(code) || usual; }
  else {
    hol = dtHolidayFor_(emp, ymd);
    if (hol) kind = 'holiday';
    else if (dtWeeklyOff_(emp, rule).indexOf(DOW_[dtYmdDate_(ymd).getDay()]) >= 0) kind = 'weekly_off';
  }
  var start = shift ? String(shift.start_time) : '', end = shift ? String(shift.end_time) : '';
  var out = { kind: kind, code: code, rule: rule, shift: shift, start: start, end: end, crosses: !!(start && end && end <= start), onDuty: onDuty,
    wfh: kind === 'work' ? dtWfhOn_(emp, ymd) : null, holiday: hol ? hol.name : '', leave: null };
  // Drop 8.2: approved leave is laid over the plan (never written into the roster)
  if (!noLeave && typeof dtLeaveOn_ === 'function') {
    var lv = dtLeaveOn_(emp, ymd, out);
    if (lv) {
      out.leave = lv;
      if (lv.half) { var hs = dtHalfShift_(out.start, out.end, lv.half); out.start = hs.start; out.end = hs.end; out.crosses = !!(hs.start && hs.end && hs.end <= hs.start); }
      else { out.kind = 'leave'; out.wfh = null; }
    }
  }
  return out;
}
/** The half of the shift the person works when the other half is leave: first-half leave = from the middle to the end. */
function dtHalfShift_(start, end, half) {
  if (!start || !end) return { start: start, end: end };
  var m = function (hm) { return Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5)); }, s = m(start), e = m(end); if (e <= s) e += 1440;
  var mid = Math.round((s + e) / 2) % 1440, hm = (mid < 600 ? '0' : '') + Math.floor(mid / 60) + ':' + (mid % 60 < 10 ? '0' : '') + (mid % 60);
  return half === 'first' ? { start: hm, end: end } : { start: start, end: hm };
}
function dtLeavePlanOut_(lv) { return lv ? { name: lv.name, code: lv.code, half: lv.half || '', colour: lv.colour || '' } : null; }
function dtPlanEnd_(plan, ymd) { return plan.end ? dtAtIst_(plan.crosses ? dtYmdAdd_(ymd, 1) : ymd, plan.end) : null; }

/* ---------------------------------------------------------------- records */
function dtAttTailRows_() { var n = Store.find('mdm.employee', function (e) { return dtActiveEmp_(e); }).length; return Math.max(400, n * 4); }
function dtAttActive_(r) { return r && !r.deleted_at && !r.voided_at; }
function dtAttFind_(rows, empId, ymd) { return rows.filter(function (r) { return dtAttActive_(r) && r.employee_id === empId && dtYmd_(r.attendance_date) === ymd; })[0] || null; }
/** Late, early, worked, overtime and status from the times. */
function dtAttWork_(plan, ymd, inAt, outAt, base) {
  var rule = plan.rule || {}, out = {};
  if (inAt && plan.start) {
    var st = dtAtIst_(ymd, plan.start);
    out.late_minutes = Math.max(0, dtMinutes_(st, inAt) - dtNum_(rule.grace_minutes));
  } else out.late_minutes = 0;
  if (outAt) {
    var end = dtPlanEnd_(plan, ymd);
    out.early_exit_minutes = end ? Math.max(0, dtMinutes_(outAt, end)) : 0;
    out.worked_minutes = inAt ? Math.max(0, dtMinutes_(inAt, outAt)) : 0;
    var otAfter = dtNum_(rule.ot_after_daily_hours || rule.daily_hours) * 60;
    out.overtime_minutes = otAfter ? Math.max(0, out.worked_minutes - otAfter) : 0;
    var half = dtNum_(rule.half_day_below_hours) * 60;
    if (half && !(plan.leave && plan.leave.half) && out.worked_minutes < half && ['present', 'wfh', 'on_duty'].indexOf(base) >= 0) out.status = 'half_day';
  }
  return out;
}
function dtAttRowOut_(r) {
  if (!r) return null;
  var t = function (v) { return v ? new Date(v).toISOString() : ''; };
  return { id: r.id, date: dtYmd_(r.attendance_date), status: r.status, source: r.source, in: t(r.first_in), out: t(r.last_out), late: dtNum_(r.late_minutes), early: dtNum_(r.early_exit_minutes),
    worked: dtNum_(r.worked_minutes), ot: dtNum_(r.overtime_minutes), missedOut: dtBool_(r.missed_out), shiftStart: r.shift_start || '', shiftEnd: r.shift_end || '',
    site: r.work_site_id ? ((Store.get('mdm.work_site', r.work_site_id) || {}).name || '') : '', inDist: r.in_distance_m === '' ? '' : dtNum_(r.in_distance_m),
    inPhoto: !!r.in_photo_ref, outPhoto: !!r.out_photo_ref, notes: r.notes || '', voided: !!r.voided_at, voidReason: r.void_reason || '', outVoid: r.out_void_reason || '', edited: !!r.request_id,
    leaveDays: dtNum_(r.leave_days) };
}

/* ---------------------------------------------------------------- where check-in is accepted */
function dtHaversine_(lat1, lon1, lat2, lon2) {
  var R = 6371000, toR = function (d) { return d * Math.PI / 180; }, dLat = toR(lat2 - lat1), dLon = toR(lon2 - lon1);
  var a = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(toR(lat1)) * Math.cos(toR(lat2)) * Math.pow(Math.sin(dLon / 2), 2);
  a = Math.min(1, Math.max(0, a)); return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function dtEmpSites_(emp) {
  var ids = [emp.work_site_id].concat(String(emp.assigned_site_ids || '').split(',')).map(function (x) { return String(x || '').trim(); }).filter(Boolean);
  return ids.filter(function (v, i) { return ids.indexOf(v) === i; }).map(function (id) { return Store.get('mdm.work_site', id); }).filter(function (s) { return s && s.status === 'active'; });
}
/** {ok, site, distance, anywhere, msg}: the nearest allowed site and whether the place is inside its radius. */
function dtAttWhere_(emp, plan, lat, lng, strict) {
  var mode = emp.attendance_mode || 'fixed_site';
  if (mode === 'not_tracked') return { ok: false, msg: 'Attendance is not kept for you. Speak to HR if this is wrong.' };
  var anywhere = mode === 'unbound' || plan.onDuty || !!plan.wfh;
  var sites = dtEmpSites_(emp);
  if (mode === 'fixed_site') sites = sites.filter(function (s) { return s.id === emp.work_site_id; });
  if (mode === 'roster_linked' && plan.shift && plan.shift.site_kind) {
    var kind = plan.shift.site_kind, match = sites.filter(function (s) { return s.site_kind === kind; });
    if (!match.length && !anywhere) return { ok: false, msg: 'Your shift today is worked at a ' + kind.replace(/_/g, ' ') + ' site, and none of your work sites is one. Ask HR to correct your sites or the roster.' };
    sites = match;
  }
  var located = lat !== '' && lat !== null && lat !== undefined && !isNaN(Number(lat)) && !isNaN(Number(lng)) && lng !== '' && lng !== null;
  if (!located) return anywhere && !strict ? { ok: true, anywhere: true, site: null, distance: '' } : { ok: false, msg: 'Allow the location on your phone so the app can see where you are, then try again.' };
  var best = null;
  sites.forEach(function (s) {
    if (s.latitude === '' || s.longitude === '' || isNaN(Number(s.latitude)) || isNaN(Number(s.longitude))) return;
    var d = dtHaversine_(Number(lat), Number(lng), Number(s.latitude), Number(s.longitude));
    if (!best || d < best.distance) best = { site: s, distance: Math.round(d), radius: dtNum_(s.radius_m) || 150 };
  });
  if (anywhere) return { ok: true, anywhere: true, site: best ? best.site : null, distance: best ? best.distance : '' };
  if (!sites.length) return { ok: false, msg: 'No work site is set for you yet. Ask HR to set your work site.' };
  if (!best) return { ok: false, msg: 'Your work site has no location set. Ask HR to set it on the Work sites page.' };
  if (best.distance > best.radius) return { ok: false, site: best.site, distance: best.distance, msg: 'You are ' + best.distance + ' m from ' + best.site.name + ', outside the ' + best.radius + ' m allowed. If you are at work, ask for a correction.' };
  return { ok: true, site: best.site, distance: best.distance };
}

/* ---------------------------------------------------------------- photographs */
function dtAttFolder_(ymd) {
  var root = dtDocsRoot_();
  var it = root.getFoldersByName('attendance'), base = it.hasNext() ? it.next() : root.createFolder('attendance');
  var m = base.getFoldersByName(ymd.slice(0, 7)); return m.hasNext() ? m.next() : base.createFolder(ymd.slice(0, 7));
}
function dtAttPhotoIn_(emp, ymd, which, dataUrl, rule) {
  if (!dataUrl) { if (rule && dtBool_(rule.photo_required)) throw new DtError('invalid', 'invalid', [{ field: 'photo', message: 'Take a photograph to ' + (which === 'in' ? 'check in' : 'check out') }]); return null; }
  var errs = [], d = dtDocsIn_([{ kind: 'other', dataUrl: dataUrl, fileName: 'photo.jpg' }], errs);
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  d = d[0]; if (['jpg', 'jpeg', 'png', 'webp'].indexOf(String(d.ext).toLowerCase()) < 0) throw new DtError('invalid', 'invalid', [{ field: 'photo', message: 'The photograph must be a picture' }]);
  return dtAttFolder_(ymd).createFile(Utilities.newBlob(d.bytes, d.mime, emp.employee_code + ' ' + ymd + ' ' + which + ' ' + dtIstHm_(dtAttNow_()).replace(':', '') + '.' + d.ext));
}

/* ---------------------------------------------------------------- my attendance */
function dtAttMeEmp_(user) {
  var e = dtEmpOf_(user); if (!e || !dtActiveEmp_(e)) throw new DtError('not_found', 'Attendance is for employees. Your sign-in is not linked to an employee record.');
  return e;
}
function dtCountMonth_(emp, kind, month, exceptId) {
  return Store.find('hr.attendance_request', function (r) { return r.employee_id === emp.id && r.kind === kind && r.id !== exceptId && ['rejected', 'withdrawn'].indexOf(r.status) < 0 && dtYmd_(r.from_date).slice(0, 7) === month; })
    .reduce(function (s, r) { return s + (kind === 'wfh' ? dtNum_(r.days) : 1); }, 0);
}
function dtWfhCap_(emp, rule) { return emp.wfh_monthly_cap !== '' && emp.wfh_monthly_cap !== null && emp.wfh_monthly_cap !== undefined ? dtNum_(emp.wfh_monthly_cap) : dtNum_(rule && rule.wfh_monthly_cap); }
function apiAttMe_(p, user) {
  var emp = dtAttMeEmp_(user), now = dtAttNow_(), today = dtIstYmd_(now), month = /^\d{4}-\d\d$/.test(p.month || '') ? p.month : today.slice(0, 7);
  // this month: the last rows only (light at the morning rush); an older month: the whole tab
  var src = month >= dtYmdAdd_(today, -1).slice(0, 7) ? Store.tail('hr.attendance', dtAttTailRows_() * 9) : Store.all('hr.attendance');
  var rows = src.filter(function (r) { return r.employee_id === emp.id && (dtYmd_(r.attendance_date).slice(0, 7) === month || dtYmd_(r.attendance_date) >= dtYmdAdd_(today, -1)); });
  var yest = dtYmdAdd_(today, -1), yPlan = dtAttPlan_(emp, yest), open = dtAttFind_(rows, emp.id, yest);
  var day = today;
  if (open && open.first_in && !open.last_out && yPlan.crosses && now < dtAtIst_(today, yPlan.end || '00:00')) day = yest;   // still on last night's shift
  var plan = dtAttPlan_(emp, day), rec = dtAttFind_(rows, emp.id, day), rule = plan.rule || {};
  var days = [], dim = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  for (var i = 1; i <= dim; i++) {
    var ymd = month + '-' + (i < 10 ? '0' : '') + i, r = dtAttFind_(rows, emp.id, ymd), pl = ymd <= dtYmdAdd_(today, 31) ? dtAttPlan_(emp, ymd) : null;
    days.push({ date: ymd, rec: dtAttRowOut_(r), plan: pl ? { kind: pl.kind, code: pl.code || (pl.shift ? pl.shift.code : ''), start: pl.start, end: pl.end, holiday: pl.holiday, wfh: !!pl.wfh, onDuty: pl.onDuty, leave: dtLeavePlanOut_(pl.leave) } : null });
  }
  var reqs = Store.find('hr.attendance_request', function (r) { return r.employee_id === emp.id; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }).slice(0, 30).map(dtAttReqOut_);
  var perm = Store.find('hr.attendance_request', function (r) { return r.employee_id === emp.id && r.kind === 'short_permission' && r.status === 'approved' && dtYmd_(r.from_date) === today; })[0];
  var reasons = Store.find('mdm.reason_code', function (r) { return r.kind === 'regularisation' && dtBool_(r.active); }).map(function (r) { return { id: r.id, label: r.label }; });
  var wfhCap = dtWfhCap_(emp, rule), m = today.slice(0, 7);
  return { employee: { id: emp.id, code: emp.employee_code, name: dtEmpName_(emp), mode: emp.attendance_mode || 'fixed_site', wfh: dtBool_(emp.wfh_eligible) && wfhCap > 0 },
    today: today, day: day, now: now.toISOString(), record: dtAttRowOut_(rec),
    plan: { kind: plan.kind, code: plan.code, shift: plan.shift ? plan.shift.name : '', start: plan.start, end: plan.end, holiday: plan.holiday, onDuty: plan.onDuty, wfh: !!plan.wfh, leave: dtLeavePlanOut_(plan.leave) },
    photo: dtBool_(rule.photo_required), month: month, days: days, requests: reqs, reasons: reasons,
    permission: perm ? { id: perm.id, window: perm.window, time: perm.intended_time || '', out: perm.actual_out ? new Date(perm.actual_out).toISOString() : '', back: perm.actual_back ? new Date(perm.actual_back).toISOString() : '', minutes: dtNum_(rule.short_permission_minutes) || 60 } : null,
    caps: { regularisation: [dtCountMonth_(emp, 'regularisation', m), dtNum_(rule.regularisation_cap)], short_permission: [dtCountMonth_(emp, 'short_permission', m), dtNum_(rule.short_permission_cap)], wfh: [dtCountMonth_(emp, 'wfh', m), wfhCap] },
    holidays: Store.find('mdm.holiday_calendar', function (h) { return h.status === 'active' && dtYmd_(h.holiday_date).slice(0, 4) === month.slice(0, 4); })
      .filter(function (h) { return h.applies_to === 'all' || dtHolidayFor_(emp, dtYmd_(h.holiday_date)); }).map(function (h) { return { date: dtYmd_(h.holiday_date), name: h.name, kind: h.kind }; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; }) };
}

/** att.punch {kind: in | out, lat, lng, photo}: check in or out now. */
function apiAttPunch_(p, user) {
  var emp = dtAttMeEmp_(user), now = dtAttNow_(), today = dtIstYmd_(now), yest = dtYmdAdd_(today, -1), kind = p.kind === 'out' ? 'out' : 'in';
  var lat = p.lat, lng = p.lng, file = null, result = {};
  // Which day: a night shift that started yesterday is still yesterday's until it ends.
  var tailFirst = Store.tail('hr.attendance', dtAttTailRows_());
  var yPlan = dtAttPlan_(emp, yest), yRec = dtAttFind_(tailFirst, emp.id, yest);
  var day = today;
  if (kind === 'out' && yRec && yRec.first_in && !yRec.last_out && !dtAttFind_(tailFirst, emp.id, today)) day = yest;
  if (kind === 'in' && yPlan.crosses && yPlan.kind === 'work' && !yRec && now < dtAtIst_(today, yPlan.end)) day = yest;
  var plan = dtAttPlan_(emp, day), rule = plan.rule;
  if (!rule) throw new DtError('invalid', 'No work rule is set up yet. Ask HR to set up shifts and work rules.');
  if (kind === 'in' && plan.kind === 'leave') throw new DtError('invalid', 'You are on leave today (' + plan.leave.name + '). To work instead, cancel the leave on the Leave screen first.');
  var where = dtAttWhere_(emp, plan, lat, lng, kind === 'in');
  if (kind === 'in' && !where.ok) throw new DtError('invalid', where.msg);
  if (kind === 'out' && emp.attendance_mode === 'not_tracked') throw new DtError('invalid', where.msg);
  file = dtAttPhotoIn_(emp, day, kind, p.photo, rule);
  try {
    Tx.run('attendance_' + kind, user, function (tx) {
      var rows = Store.tail('hr.attendance', dtAttTailRows_()), rec = dtAttFind_(rows, emp.id, day);
      if (kind === 'in') {
        if (rec && rec.first_in) throw new DtError('invalid', 'You have already checked in for ' + day + '. If you checked out by mistake, ask HR to void the check-out.');
        var base = plan.wfh ? 'wfh' : plan.onDuty ? 'on_duty' : 'present', work = dtAttWork_(plan, day, now, null, base);
        var row = { employee_id: emp.id, attendance_date: dtYmdDate_(day), shift_id: plan.shift ? plan.shift.id : '', shift_start: plan.start, shift_end: plan.end,
          work_site_id: where.site ? where.site.id : '', first_in: now, in_lat: dtLatIn_(lat), in_lng: dtLatIn_(lng), in_distance_m: where.distance === '' || where.distance === undefined ? '' : where.distance,
          in_photo_ref: file ? file.getId() : '', source: plan.wfh ? 'wfh' : 'app', status: base, late_minutes: work.late_minutes, missed_out: false,
          notes: plan.kind === 'holiday' ? 'Worked on a holiday' + (plan.holiday ? ' (' + plan.holiday + ')' : '') : plan.kind === 'weekly_off' ? 'Worked on a weekly off' : '',
          leave_request_id: plan.leave ? plan.leave.id : '', leave_days: plan.leave ? 0.5 : '' };
        if (rec) tx.update('hr.attendance', rec.id, row); else rec = tx.insert('hr.attendance', row);
        result = { status: base, late: work.late_minutes, at: now.toISOString(), day: day, site: where.site ? where.site.name : '', distance: where.distance };
      } else {
        if (!rec || !rec.first_in) throw new DtError('invalid', 'No check-in found for today. Check in first.');
        if (rec.last_out) throw new DtError('invalid', 'You have already checked out. If you need to check out again, ask HR to void the check-out.');
        var st = rec.status === 'half_day' ? 'present' : rec.status, w = dtAttWork_(plan, day, new Date(rec.first_in), now, st);
        var perm = Store.find('hr.attendance_request', function (r) { return r.employee_id === emp.id && r.kind === 'short_permission' && r.window === 'early_departure' && r.status === 'approved' && dtYmd_(r.from_date) === day; })[0];
        var ch = { last_out: now, out_lat: dtLatIn_(lat), out_lng: dtLatIn_(lng), out_distance_m: where.distance === undefined ? '' : where.distance, out_photo_ref: file ? file.getId() : '',
          worked_minutes: w.worked_minutes, early_exit_minutes: w.early_exit_minutes, overtime_minutes: w.overtime_minutes, status: w.status || st, missed_out: false };
        if (perm) {
          var allowed = dtNum_(rule.short_permission_minutes) || 60;
          ch.early_exit_minutes = Math.max(0, w.early_exit_minutes - allowed);
          if (w.status === 'half_day' && w.worked_minutes + allowed >= dtNum_(rule.half_day_below_hours) * 60) ch.status = st;
          ch.permission_id = perm.id;
          tx.update('hr.attendance_request', perm.id, { status: 'completed', actual_out: now, outcome: ch.early_exit_minutes > 0 ? perm.outcome || 'none' : 'none', attendance_id: rec.id });
        }
        if (!where.ok && where.msg) ch.notes = [rec.notes, 'Checked out away from the site (' + (where.distance || '?') + ' m)'].filter(Boolean).join('; ');
        tx.update('hr.attendance', rec.id, ch);
        result = { status: ch.status, worked: ch.worked_minutes, early: ch.early_exit_minutes, at: now.toISOString(), day: day };
      }
    });
  } catch (err) { if (file) try { file.setTrashed(true); } catch (x) {} throw err; }
  return result;
}
function dtLatIn_(v) { return v === '' || v === null || v === undefined || isNaN(Number(v)) ? '' : Math.round(Number(v) * 1e7) / 1e7; }

/** att.perm {id, step: out | back}: leaving now and back now for an approved short permission in the day. */
function apiAttPerm_(p, user) {
  var emp = dtAttMeEmp_(user), now = dtAttNow_(), r = Store.get('hr.attendance_request', p.id);
  if (!r || r.employee_id !== emp.id || r.kind !== 'short_permission' || r.status !== 'approved' || r.window !== 'mid_day') throw new DtError('not_found', 'Not found');
  if (dtYmd_(r.from_date) !== dtIstYmd_(now)) throw new DtError('invalid', 'This permission is for ' + dtYmd_(r.from_date) + '.');
  var rule = dtWorkRule_(emp) || {}, allowed = dtNum_(rule.short_permission_minutes) || 60, out = {};
  Tx.run('short_permission_' + p.step, user, function (tx) {
    var rec = dtAttFind_(Store.tail('hr.attendance', dtAttTailRows_()), emp.id, dtYmd_(r.from_date));
    if (p.step === 'out') {
      if (!rec || !rec.first_in) throw new DtError('invalid', 'Check in first.');
      if (r.actual_out) throw new DtError('invalid', 'Already recorded at ' + dtIstHm_(new Date(r.actual_out)) + '.');
      tx.update('hr.attendance_request', r.id, { actual_out: now, attendance_id: rec.id }); out = { out: now.toISOString() };
    } else {
      if (!r.actual_out) throw new DtError('invalid', 'Tap Leaving now when you go out.');
      var gap = dtMinutes_(new Date(r.actual_out), now), breach = gap > allowed;
      out = dtAttBreach_(tx, r, rec, rule, breach, now); out.minutes = gap;
    }
  });
  return out;
}
/** Close a short permission: within time = no deduction; over = the work rule's outcome and the day becomes a half day. */
function dtAttBreach_(tx, r, rec, rule, breach, backAt) {
  var outcome = breach ? (rule.short_permission_breach || 'half_day') : 'none';
  tx.update('hr.attendance_request', r.id, { actual_back: backAt || '', outcome: outcome, status: 'completed', attendance_id: rec ? rec.id : r.attendance_id || '' });
  if (rec) tx.update('hr.attendance', rec.id, { permission_id: r.id, status: breach ? 'half_day' : rec.status,
    notes: breach ? [rec.notes, 'Short permission overran: ' + (outcome === 'loss_of_pay' ? 'half day, loss of pay' : 'half day')].filter(Boolean).join('; ') : rec.notes || '' });
  if (breach) dtNotifyEmp_(tx, r.employee_id, 'You were not back within the short permission time on ' + dtYmd_(r.from_date) + '. The day is marked as a half day.', 'my_attendance');
  return { outcome: outcome };
}
function dtNotifyEmp_(tx, empId, body, link) { var u = Store.find('mdm.user', function (x) { return x.employee_id === empId && x.status === 'active'; })[0]; if (u) dtNotify_(tx, u.id, body, link); }

/* ---------------------------------------------------------------- requests */
var ATT_ROUTES_ = { line: ['line'], line_hr: ['line', 'hr'], hr: ['hr'], line_hr_top: ['line', 'hr', 'top'] };
function dtAttRoute_(user, kind) {
  var key = kind === 'wfh' ? 'att.route_wfh' : kind === 'short_permission' ? 'att.route_short_permission' : 'att.route_regularisation';
  var dflt = kind === 'wfh' ? 'line_hr_top' : kind === 'short_permission' ? 'line' : 'line_hr';
  return ATT_ROUTES_[dtSetting_(user, key, dflt)] || ATT_ROUTES_[dflt];
}
function dtAttStageUsers_(user, emp, stage, raisedBy) {
  var users = [];
  if (stage === 'line') users = dtLineManagers_(emp).map(function (m) { return Store.find('mdm.user', function (u) { return u.employee_id === m.id && u.status === 'active'; })[0]; }).filter(Boolean);
  else users = dtUsersWith_(user, stage === 'hr' ? 'hr.attendance_request.decide_hr' : 'hr.attendance_request.decide_top');
  var own = Store.find('mdm.user', function (u) { return u.employee_id === emp.id; }).map(function (u) { return u.id; });
  return users.filter(function (u) { return own.indexOf(u.id) < 0 && u.id !== raisedBy; }).map(function (u) { return u.id; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
}
/** The first stage at or after `from` that has someone to decide it: {stage, ids}, or null when none has. */
function dtAttNextStage_(user, emp, route, from, raisedBy) {
  for (var i = from; i < route.length; i++) { var ids = dtAttStageUsers_(user, emp, route[i], raisedBy); if (ids.length) return { stage: i, ids: ids }; }
  return null;
}
var STAGE_LABEL_ = { line: 'line manager', hr: 'HR', top: 'General Manager or owner' };
function dtAttReqOut_(r) {
  var e = Store.get('mdm.employee', r.employee_id) || {}, route = String(r.route || '').split(',').filter(Boolean);
  var rc = r.reason_code_id ? Store.get('mdm.reason_code', r.reason_code_id) : null, by = Store.get('mdm.user', r.raised_by) || {};
  return { id: r.id, kind: r.kind, employeeId: r.employee_id, employee: dtEmpName_(e), code: e.employee_code || '', from: dtYmd_(r.from_date), to: dtYmd_(r.to_date), days: dtNum_(r.days),
    status: r.status, requestedStatus: r.requested_status || '', in: r.requested_in || '', out: r.requested_out || '', window: r.window || '', time: r.intended_time || '',
    reason: rc ? rc.label : '', note: r.description || '', raisedBy: by.display_name || '', raisedBySelf: (Store.find('mdm.user', function (u) { return u.employee_id === r.employee_id; })[0] || {}).id === r.raised_by,
    stage: route[dtNum_(r.stage)] || '', stageLabel: STAGE_LABEL_[route[dtNum_(r.stage)]] || '', route: route, decisionNote: r.decision_note || '', outcome: r.outcome || '',
    before: r.before ? (function () { try { return JSON.parse(r.before); } catch (e) { return null; } })() : null, at: r.created_at ? new Date(r.created_at).toISOString() : '' };
}
/** att.ask {kind, employeeId?, from, to?, status?, in?, out?, window?, time?, reasonId?, note}: the employee asks, or their line manager asks for them (corrections). */
function apiAttAsk_(p, user) {
  var me = dtEmpOf_(user), emp = p.employeeId ? Store.get('mdm.employee', p.employeeId) : me, kind = p.kind;
  if (!emp || !dtActiveEmp_(emp)) throw new DtError('not_found', 'Not found');
  if (['regularisation', 'short_permission', 'wfh'].indexOf(kind) < 0) throw new DtError('invalid', 'Pick what you are asking for');
  var forOther = !me || me.id !== emp.id;
  if (forOther && (kind !== 'regularisation' || !(me && dtLineManagers_(emp).some(function (m) { return m.id === me.id; })) && !user.can('hr.attendance.create'))) throw new DtError('no_access', 'msg.no_access');
  var rule = dtWorkRule_(emp) || {}, errs = [], from = dtDateIn_(p.from), to = kind === 'wfh' ? dtDateIn_(p.to || p.from) : from, today = dtIstYmd_(dtAttNow_());
  if (!from || from === 'bad') errs.push({ field: 'from', message: 'Pick the date' });
  else from = dtYmd_(from);
  if (to && to !== 'bad') to = dtYmd_(to); else if (kind === 'wfh') errs.push({ field: 'to', message: 'Pick the last date' });
  var row = { kind: kind, employee_id: emp.id, raised_by: user.id, description: String(p.note || '').trim(), status: 'pending' }, days = 1;
  if (!errs.length) {
    if (kind === 'regularisation') {
      if (from > today) errs.push({ field: 'from', message: 'A correction is for a day that has passed or today' });
      if (from < dtYmdAdd_(today, -45)) errs.push({ field: 'from', message: 'Corrections can go back 45 days at most' });
      var rs = p.status || 'present';
      if (['present', 'on_duty', 'half_day'].indexOf(rs) < 0) errs.push({ field: 'status', message: 'Pick what the day should be' });
      if (!dtHmOk_(p.in)) errs.push({ field: 'in', message: 'Give the check-in time (HH:MM)' });
      if (p.out && !dtHmOk_(p.out)) errs.push({ field: 'out', message: 'Give the check-out time (HH:MM)' });
      var rc = p.reasonId ? Store.get('mdm.reason_code', p.reasonId) : null;
      if (!rc || rc.kind !== 'regularisation') errs.push({ field: 'reason', message: 'Pick the reason' });
      if (!row.description) errs.push({ field: 'note', message: 'Say what happened' });
      var cur = Store.find('hr.attendance', function (r) { return dtAttActive_(r) && r.employee_id === emp.id && dtYmd_(r.attendance_date) === from; })[0];
      Object.assign(row, { requested_status: rs, requested_in: p.in, requested_out: p.out || '', reason_code_id: rc ? rc.id : '', before: cur ? JSON.stringify(dtAttRowOut_(cur)) : '' });
      if (Store.find('hr.attendance_request', function (r) { return r.kind === 'regularisation' && r.employee_id === emp.id && r.status === 'pending' && dtYmd_(r.from_date) === from; }).length) errs.push({ field: 'from', message: 'A correction for this day is already waiting' });
      if (dtCountMonth_(emp, 'regularisation', from.slice(0, 7)) >= dtNum_(rule.regularisation_cap)) errs.push({ field: 'from', message: 'The limit of ' + dtNum_(rule.regularisation_cap) + ' corrections in ' + from.slice(0, 7) + ' is used up' });
    } else if (kind === 'short_permission') {
      if (from < today) errs.push({ field: 'from', message: 'Ask on or before the day' });
      if (['early_departure', 'mid_day'].indexOf(p.window) < 0) errs.push({ field: 'window', message: 'Pick leaving early or out during the day' });
      if (!dtHmOk_(p.time)) errs.push({ field: 'time', message: 'Give the time you mean to leave (HH:MM)' });
      if (!row.description) errs.push({ field: 'note', message: 'Say why' });
      Object.assign(row, { window: p.window, intended_time: p.time });
      if (dtCountMonth_(emp, 'short_permission', from.slice(0, 7)) >= dtNum_(rule.short_permission_cap)) errs.push({ field: 'from', message: 'The limit of ' + dtNum_(rule.short_permission_cap) + ' short permission(s) in ' + from.slice(0, 7) + ' is used up' });
    } else {
      var cap = dtWfhCap_(emp, rule);
      if (!dtBool_(emp.wfh_eligible) || cap <= 0) errs.push({ field: 'from', message: 'Work from home is not open to you. Speak to HR.' });
      if (from < today) errs.push({ field: 'from', message: 'Ask before the day' });
      if (to < from) errs.push({ field: 'to', message: 'The last date is before the first' });
      if (from.slice(0, 7) !== to.slice(0, 7)) errs.push({ field: 'to', message: 'Ask month by month' });
      days = 0; for (var d = from; d <= to && days < 40; d = dtYmdAdd_(d, 1)) if (dtAttPlan_(emp, d).kind === 'work') days++;
      if (!days) errs.push({ field: 'from', message: 'These are not working days' });
      if (!row.description) errs.push({ field: 'note', message: 'Say why' });
      var used = dtCountMonth_(emp, 'wfh', from.slice(0, 7));
      if (cap > 0 && used + days > cap) errs.push({ field: 'to', message: 'This would be ' + (used + days) + ' days of work from home in ' + from.slice(0, 7) + '; the limit is ' + cap });
      if (Store.find('hr.attendance_request', function (r) { return r.kind === 'wfh' && r.employee_id === emp.id && ['pending', 'approved'].indexOf(r.status) >= 0 && dtYmd_(r.from_date) <= to && dtYmd_(r.to_date) >= from; }).length) errs.push({ field: 'from', message: 'Work from home is already asked for on some of these days' });
    }
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var route = dtAttRoute_(user, kind), next = dtAttNextStage_(user, emp, route, 0, user.id);
  if (!next) throw new DtError('invalid', 'Nobody can decide this yet: the org chart has no line manager for ' + dtEmpName_(emp) + ' and nobody holds the HR right. Ask HR.');
  Object.assign(row, { from_date: dtYmdDate_(from), to_date: dtYmdDate_(to), days: days, route: route.join(','), stage: next.stage, approver_ids: next.ids.join(','), history: '[]' });
  var saved;
  Tx.run('attendance_request', user, function (tx) {
    saved = tx.insert('hr.attendance_request', row);
    var what = { regularisation: 'an attendance correction for ' + from, short_permission: 'a short permission on ' + from, wfh: 'work from home ' + from + (to !== from ? ' to ' + to : '') }[kind];
    next.ids.forEach(function (id) { dtNotify_(tx, id, dtEmpName_(emp) + ' asks for ' + what + '. Please decide.', 'team_attendance|hr.attendance_request|' + saved.id); });
  });
  return dtAttReqOut_(Store.get('hr.attendance_request', saved.id));
}
function apiAttWithdraw_(p, user) {
  var r = Store.get('hr.attendance_request', p.id), me = dtEmpOf_(user);
  if (!r || ((!me || me.id !== r.employee_id) && r.raised_by !== user.id)) throw new DtError('not_found', 'Not found');
  if (r.status !== 'pending' && !(r.status === 'approved' && dtYmd_(r.from_date) > dtIstYmd_(dtAttNow_()))) throw new DtError('invalid', 'Only a waiting request, or one for a later day, can be withdrawn');
  Tx.run('attendance_request_withdraw', user, function (tx) { tx.update('hr.attendance_request', r.id, { status: 'withdrawn', approver_ids: '' }, p.version); });
  return dtAttReqOut_(Store.get('hr.attendance_request', r.id));
}
/** att.decide {id, decision: approve | reject, note, in?, out?, status?}: the person whose stage it is decides. */
function apiAttDecide_(p, user) {
  var r = Store.get('hr.attendance_request', p.id);
  if (!r) throw new DtError('not_found', 'Not found');
  if (r.status !== 'pending' || String(r.approver_ids || '').split(',').indexOf(user.id) < 0) throw new DtError('no_access', 'This request is not waiting for you');
  var emp = Store.get('mdm.employee', r.employee_id), route = String(r.route).split(','), note = String(p.note || '').trim();
  if (p.decision === 'reject' && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  if (p.in && !dtHmOk_(p.in)) throw new DtError('invalid', 'invalid', [{ field: 'in', message: 'HH:MM' }]);
  if (p.out && !dtHmOk_(p.out)) throw new DtError('invalid', 'invalid', [{ field: 'out', message: 'HH:MM' }]);
  var hist = []; try { hist = JSON.parse(r.history || '[]'); } catch (e) {}
  hist.push({ stage: route[dtNum_(r.stage)], by: user.id, name: user.name || '', at: new Date().toISOString(), decision: p.decision, note: note });
  var next = p.decision === 'approve' ? dtAttNextStage_(user, emp, route, dtNum_(r.stage) + 1, r.raised_by) : null;
  // the same person never decides two stages
  if (next) { var done = hist.map(function (h) { return h.by; }); next.ids = next.ids.filter(function (id) { return done.indexOf(id) < 0; }); if (!next.ids.length) next = dtAttNextStage_(user, emp, route, next.stage + 1, r.raised_by); }
  Tx.run('attendance_request_decide', user, function (tx) {
    var ch = { history: JSON.stringify(hist), decided_by: user.id, decided_at: new Date(), decision_note: note };
    if (p.in) ch.requested_in = p.in; if (p.out !== undefined && p.out !== null && p.out !== '') ch.requested_out = p.out; if (p.status) ch.requested_status = p.status;
    if (p.decision !== 'approve') { ch.status = 'rejected'; ch.approver_ids = ''; }
    else if (next) { ch.stage = next.stage; ch.approver_ids = next.ids.join(','); }
    else { ch.status = 'approved'; ch.approver_ids = ''; }
    var row = tx.update('hr.attendance_request', r.id, ch, p.version);
    if (ch.status === 'approved' && r.kind === 'regularisation') dtAttApplyCorrection_(tx, user, row, emp);
    if (next) next.ids.forEach(function (id) { dtNotify_(tx, id, dtEmpName_(emp) + ': a ' + { regularisation: 'correction', short_permission: 'short permission', wfh: 'work from home request' }[r.kind] + ' for ' + dtYmd_(r.from_date) + ' waits for you.', 'team_attendance|hr.attendance_request|' + r.id); });
    if (ch.status) dtNotifyEmp_(tx, r.employee_id, 'Your ' + { regularisation: 'attendance correction', short_permission: 'short permission', wfh: 'work from home request' }[r.kind] + ' for ' + dtYmd_(r.from_date) + ' was ' + (ch.status === 'approved' ? 'approved' : 'turned down' + (note ? ': ' + note : '')) + '.', 'my_attendance');
  });
  return dtAttReqOut_(Store.get('hr.attendance_request', r.id));
}
/** An approved correction writes the day: times, status, recomputed late/early/worked; the old record stays in the request. */
function dtAttApplyCorrection_(tx, user, r, emp) {
  var ymd = dtYmd_(r.from_date), plan = dtAttPlan_(emp, ymd), inAt = dtAtIst_(ymd, r.requested_in), outAt = r.requested_out ? dtAtIst_(ymd, r.requested_out) : null;
  if (outAt && outAt <= inAt) outAt = new Date(outAt.getTime() + 86400000);
  var st = r.requested_status || 'present', w = dtAttWork_(plan, ymd, inAt, outAt, st);
  var ch = { first_in: inAt, last_out: outAt || '', late_minutes: w.late_minutes, early_exit_minutes: outAt ? w.early_exit_minutes : '', worked_minutes: outAt ? w.worked_minutes : '',
    overtime_minutes: outAt ? w.overtime_minutes : '', status: st === 'half_day' ? 'half_day' : (w.status || st), source: 'regularised', request_id: r.id, missed_out: false,
    shift_id: plan.shift ? plan.shift.id : '', shift_start: plan.start, shift_end: plan.end };
  var cur = Store.find('hr.attendance', function (x) { return dtAttActive_(x) && x.employee_id === emp.id && dtYmd_(x.attendance_date) === ymd; })[0];
  if (cur) tx.update('hr.attendance', cur.id, ch);
  else { ch.employee_id = emp.id; ch.attendance_date = dtYmdDate_(ymd); cur = tx.insert('hr.attendance', ch); }
  tx.update('hr.attendance_request', r.id, { attendance_id: cur.id });
}

/* ---------------------------------------------------------------- team */
/** The people this person looks after: everyone (HR, owner, GM, Accounts) or those under them on the chart. */
function dtAttScope_(user) {
  var all = user.can('hr.attendance.view'), me = dtEmpOf_(user), under = me ? dtUnder_(me.position_id) : {};
  return Store.find('mdm.employee', function (e) { return dtActiveEmp_(e) && (all || under[e.position_id]); }).sort(function (a, b) { return dtEmpName_(a) < dtEmpName_(b) ? -1 : 1; });
}
function dtHasTeam_(user) { return user.can('hr.attendance.view') || dtAttScope_(user).length > 0 || dtAttWaiting_(user).length > 0 || (typeof dtLeaveWaiting_ === 'function' && dtLeaveWaiting_(user).length > 0); }
/** Drop 24: which Team attendance tabs can show anything for this person (the others refuse, so the page hides them). */
function dtTeamTabs_(user, scope) {
  scope = scope || dtAttScope_(user);
  var lv = typeof dtLeaveWaiting_ === 'function' ? dtLeaveWaiting_(user).length : 0, att = dtAttWaiting_(user).length;
  return { board: !!(scope.length || att || lv), requests: true, leave: !!(scope.length || lv), register: scope.length > 0,
    roster: scope.some(function (e) { return (e.attendance_mode || 'fixed_site') !== 'not_tracked' && dtCanRoster_(user, e); }) };
}
function dtAttWaiting_(user) { return Store.find('hr.attendance_request', function (r) { return r.status === 'pending' && String(r.approver_ids || '').split(',').indexOf(user.id) >= 0; }); }
function dtCanRoster_(user, emp) { if (user.can('hr.roster.edit')) return true; var me = dtEmpOf_(user); return !!(me && dtUnder_(me.position_id)[emp.position_id]); }
function apiAttTeam_(p, user) {
  var scope = dtAttScope_(user), now = dtAttNow_(), day = /^\d{4}-\d\d-\d\d$/.test(p.date || '') ? p.date : dtIstYmd_(now);
  if (!scope.length && !dtAttWaiting_(user).length && !(typeof dtLeaveWaiting_ === 'function' && dtLeaveWaiting_(user).length)) throw new DtError('no_access', 'msg.no_access');
  var recs = Store.find('hr.attendance', function (r) { return dtAttActive_(r) && dtYmd_(r.attendance_date) === day; }), by = {};
  recs.forEach(function (r) { by[r.employee_id] = r; });
  var people = scope.filter(function (e) { return (e.attendance_mode || 'fixed_site') !== 'not_tracked'; }).map(function (e) {
    var pl = dtAttPlan_(e, day), r = by[e.id];
    var state = r ? (r.last_out ? 'out' : 'in') : pl.kind !== 'work' ? pl.kind : (pl.start && day === dtIstYmd_(now) && now < dtAtIst_(day, pl.start)) ? 'due' : 'not_in';
    return { id: e.id, code: e.employee_code, name: dtEmpName_(e), state: state, plan: { kind: pl.kind, code: pl.code || (pl.shift ? pl.shift.code : ''), start: pl.start, end: pl.end, wfh: !!pl.wfh, onDuty: pl.onDuty, holiday: pl.holiday, leave: dtLeavePlanOut_(pl.leave) },
      rec: dtAttRowOut_(r), canRoster: dtCanRoster_(user, e) };
  });
  var counts = {}; people.forEach(function (x) { counts[x.state] = (counts[x.state] || 0) + 1; counts.late = (counts.late || 0) + (x.rec && x.rec.late > 0 ? 1 : 0); });
  return { date: day, people: people, counts: counts, waiting: dtAttWaiting_(user).length, leaveWaiting: typeof dtLeaveWaiting_ === 'function' ? dtLeaveWaiting_(user).length : 0, canVoid: user.can('hr.attendance.void'), canMark: user.can('hr.attendance.create'), all: user.can('hr.attendance.view'), tabs: dtTeamTabs_(user, scope) };
}
var ATT_LETTER_ = { present: 'P', half_day: 'HD', absent: 'A', leave: 'L', holiday: 'H', weekly_off: 'WO', on_duty: 'OD', wfh: 'WFH' };
function apiAttRegister_(p, user) {
  var scope = dtAttScope_(user); if (!scope.length) throw new DtError('no_access', 'msg.no_access');
  var month = /^\d{4}-\d\d$/.test(p.month || '') ? p.month : dtIstYmd_(dtAttNow_()).slice(0, 7), dim = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  var today = dtIstYmd_(dtAttNow_()), ids = {}; scope.forEach(function (e) { ids[e.id] = true; });
  var recs = {}; Store.find('hr.attendance', function (r) { return dtAttActive_(r) && ids[r.employee_id] && dtYmd_(r.attendance_date).slice(0, 7) === month; }).forEach(function (r) { recs[r.employee_id + dtYmd_(r.attendance_date)] = r; });
  var rows = scope.filter(function (e) { return (e.attendance_mode || 'fixed_site') !== 'not_tracked'; }).map(function (e) {
    var t = { present: 0, absent: 0, late: 0, half: 0, worked: 0, ot: 0, off: 0, leave: 0, wo: 0, hol: 0 }, days = [];   // HR app (Task 7): weekly off and holiday apart too, for report 16.04
    for (var i = 1; i <= dim; i++) {
      var ymd = month + '-' + (i < 10 ? '0' : '') + i, r = recs[e.id + ymd], c = '';
      if (r) {
        c = ATT_LETTER_[r.status] || '?'; if (r.status === 'present' && dtNum_(r.late_minutes) > 0) c = 'P*'; if (dtNum_(r.leave_days) === 0.5) c += '/L'; if (dtBool_(r.missed_out)) c += '!';
        if (r.status === 'leave') t.leave += dtNum_(r.leave_days) || 1; else if (dtNum_(r.leave_days) === 0.5) t.leave += 0.5;
        if (['present', 'on_duty', 'wfh'].indexOf(r.status) >= 0) t.present++; if (r.status === 'half_day') { t.present += 0.5; t.half++; }
        if (r.status === 'absent') t.absent++; if (['holiday', 'weekly_off'].indexOf(r.status) >= 0) t.off++; if (r.status === 'weekly_off') t.wo++; if (r.status === 'holiday') t.hol++;
        if (dtNum_(r.late_minutes) > 0) t.late++; t.worked += dtNum_(r.worked_minutes); t.ot += dtNum_(r.overtime_minutes);
      } else if (ymd < today && e.join_date && dtYmd_(e.join_date) <= ymd) { var pl = dtAttPlan_(e, ymd); c = pl.kind === 'work' ? '–' : ATT_LETTER_[pl.kind]; }
      days.push(c);
    }
    t.worked = Math.round(t.worked / 6) / 10; t.ot = Math.round(t.ot / 6) / 10;
    return { id: e.id, code: e.employee_code, name: dtEmpName_(e), days: days, totals: t };
  });
  return { month: month, days: dim, rows: rows };
}
function apiAttRequests_(p, user) {
  var scope = {}; dtAttScope_(user).forEach(function (e) { scope[e.id] = true; });
  var mine = dtAttWaiting_(user).map(dtAttReqOut_);
  var recent = Store.find('hr.attendance_request', function (r) { return scope[r.employee_id] && r.status !== 'pending' && new Date(r.updated_at) > new Date(Date.now() - 45 * 86400000); })
    .sort(function (a, b) { return new Date(b.updated_at) - new Date(a.updated_at); }).slice(0, 60).map(dtAttReqOut_);
  var open = Store.find('hr.attendance_request', function (r) { return scope[r.employee_id] && r.status === 'pending' && String(r.approver_ids || '').split(',').indexOf(user.id) < 0; }).map(dtAttReqOut_);
  var reasons = Store.find('mdm.reason_code', function (r) { return r.kind === 'regularisation' && dtBool_(r.active); }).map(function (r) { return { id: r.id, label: r.label }; });
  return { waiting: mine, others: open, recent: recent, reasons: reasons, tabs: dtTeamTabs_(user) };
}

/* ---------------------------------------------------------------- roster */
var ROSTER_FIXED_ = ['WO', 'H', 'OD'];
function apiAttRoster_(p, user) {
  var month = /^\d{4}-\d\d$/.test(p.month || '') ? p.month : dtIstYmd_(dtAttNow_()).slice(0, 7), dim = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  var people = dtAttScope_(user).filter(function (e) { return (e.attendance_mode || 'fixed_site') !== 'not_tracked' && dtCanRoster_(user, e); });
  if (!people.length) throw new DtError('no_access', 'msg.no_access');
  var shifts = Store.find('mdm.shift', function (s) { return s.status === 'active'; }).map(function (s) { return { code: s.code, name: s.name, start: s.start_time, end: s.end_time }; });
  return { month: month, days: dim, shifts: shifts, rows: people.map(function (e) {
    var r = dtRosterRow_(e, month), saved = r ? String(r.days).split(',') : [], usual = [];
    var leaves = [];
    for (var i = 1; i <= dim; i++) { var ymdR = month + '-' + (i < 10 ? '0' : '') + i, pl = dtAttPlan_(e, ymdR, true); usual.push(pl.kind === 'weekly_off' ? 'WO' : pl.kind === 'holiday' ? 'H' : (pl.shift ? pl.shift.code : ''));
      var lvR = typeof dtLeaveOn_ === 'function' ? dtLeaveOn_(e, ymdR, pl) : null; leaves.push(lvR ? lvR.code + (lvR.half ? '½' : '') : ''); }
    var usualNoRoster = []; for (var j = 0; j < dim; j++) usualNoRoster.push(saved[j] ? '' : usual[j]);
    return { id: e.id, code: e.employee_code, name: dtEmpName_(e), version: r ? r.version : '', days: Array.apply(null, Array(dim)).map(function (_, k) { return String(saved[k] || '').trim(); }), usual: usual, leaves: leaves };
  }) };
}
/** att.rosterSave {month, rows: [{id, days: [...]}]} — codes: a shift code, WO, H, OD or blank (usual). */
function apiAttRosterSave_(p, user) {
  var month = String(p.month || ''); if (!/^\d{4}-\d\d$/.test(month)) throw new DtError('invalid', 'Pick the month');
  var dim = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate(), codes = {};
  Store.find('mdm.shift', function (s) { return s.status === 'active'; }).forEach(function (s) { codes[s.code] = true; }); ROSTER_FIXED_.forEach(function (c) { codes[c] = true; });
  var errs = [], n = 0;
  (p.rows || []).forEach(function (row, i) {
    var e = Store.get('mdm.employee', row.id); if (!e || !dtCanRoster_(user, e)) { errs.push({ field: 'row' + i, message: 'You cannot change this person\'s roster' }); return; }
    (row.days || []).forEach(function (c, d) { c = String(c || '').trim().toUpperCase(); if (c && !codes[c]) errs.push({ field: 'r' + i + 'd' + d, message: dtEmpName_(e) + ', day ' + (d + 1) + ': "' + c + '" is not a shift code' }); });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('roster_save', user, function (tx) {
    (p.rows || []).forEach(function (row) {
      var e = Store.get('mdm.employee', row.id), days = []; for (var d = 0; d < dim; d++) days.push(String((row.days || [])[d] || '').trim().toUpperCase());
      var txt = days.join(','), cur = dtRosterRow_(e, month);
      if (cur) { if (String(cur.days) !== txt) { tx.update('hr.roster', cur.id, { days: txt }, row.version); n++; } }
      else if (days.some(Boolean)) { tx.insert('hr.roster', { employee_id: e.id, month: month, days: txt }); n++; }
    });
  });
  return { saved: n, roster: apiAttRoster_({ month: month }, user) };
}

/* ---------------------------------------------------------------- HR: records, voids, manual entries, photographs */
function apiAttDay_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId); if (!e) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user), mine = me && me.id === e.id;
  if (!mine && !user.can('hr.attendance.view') && !(me && dtUnder_(me.position_id)[e.position_id])) throw new DtError('no_access', 'msg.no_access');
  var ymd = dtYmd_(dtDateIn_(p.date) || dtIstYmd_(dtAttNow_()));
  var rows = Store.find('hr.attendance', function (r) { return !r.deleted_at && r.employee_id === e.id && dtYmd_(r.attendance_date) === ymd; }).map(dtAttRowOut_);
  return { employee: { id: e.id, name: dtEmpName_(e), code: e.employee_code }, date: ymd, records: rows, canVoid: user.can('hr.attendance.void') && !mine };
}
/** att.void {id, part: all | out, reason}: a wrong record is voided, never deleted; voiding the check-out lets the person check out again. */
function apiAttVoid_(p, user) {
  var r = Store.get('hr.attendance', p.id), reason = String(p.reason || '').trim();
  if (!r || r.voided_at) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user); if (me && me.id === r.employee_id) throw new DtError('no_access', 'Someone else must change your own attendance');
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Give the reason; it stays in the record' }]);
  if (dtBool_(r.locked)) throw new DtError('invalid', 'This month is closed for payroll');
  Tx.run('attendance_void', user, function (tx) {
    if (p.part === 'out') {
      if (!r.last_out) throw new DtError('invalid', 'There is no check-out to void');
      tx.update('hr.attendance', r.id, { last_out: '', out_lat: '', out_lng: '', out_distance_m: '', out_photo_ref: '', worked_minutes: '', early_exit_minutes: '', overtime_minutes: '',
        status: r.status === 'half_day' ? 'present' : r.status, out_void_reason: reason + ' (' + (user.name || '') + ', ' + dtIstYmd_(new Date()) + ')' }, p.version);
      tx.log('hr.attendance', r.id, 'update', 'Check-out voided: ' + reason);
    } else {
      tx.update('hr.attendance', r.id, { voided_at: new Date(), voided_by: user.id, void_reason: reason }, p.version);
      tx.log('hr.attendance', r.id, 'update', 'Attendance voided: ' + reason);
    }
    dtNotifyEmp_(tx, r.employee_id, 'HR ' + (p.part === 'out' ? 'cleared your check-out' : 'voided your attendance') + ' for ' + dtYmd_(r.attendance_date) + ': ' + reason + '. ' + (p.part === 'out' ? 'Check out again.' : 'You can check in again.'), 'my_attendance');
  });
  return apiAttDay_({ employeeId: r.employee_id, date: dtYmd_(r.attendance_date) }, user);
}
/** att.mark {employeeId, date, in, out?, status, reason}: HR enters a day by hand (marked as entered by HR). */
function apiAttMark_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId); if (!e || !dtActiveEmp_(e)) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user); if (me && me.id === e.id) throw new DtError('no_access', 'Someone else must enter your own attendance');
  var errs = [], ymd = dtDateIn_(p.date), st = p.status || 'present', reason = String(p.reason || '').trim();
  if (!ymd || ymd === 'bad') errs.push({ field: 'date', message: 'Pick the date' }); else ymd = dtYmd_(ymd);
  if (ymd > dtIstYmd_(dtAttNow_())) errs.push({ field: 'date', message: 'Not a day in the future' });
  if (dtChoices_('hr.attendance', 'status').indexOf(st) < 0) errs.push({ field: 'status', message: 'Pick the status' });
  var timed = ['present', 'half_day', 'on_duty', 'wfh'].indexOf(st) >= 0;
  if (timed && !dtHmOk_(p.in)) errs.push({ field: 'in', message: 'HH:MM' });
  if (p.out && !dtHmOk_(p.out)) errs.push({ field: 'out', message: 'HH:MM' });
  if (!reason) errs.push({ field: 'reason', message: 'Say why it is entered by hand' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (Store.find('hr.attendance', function (r) { return dtAttActive_(r) && r.employee_id === e.id && dtYmd_(r.attendance_date) === ymd; }).length) throw new DtError('invalid', 'There is already a record for that day. Void it first, or ask for a correction.');
  var plan = dtAttPlan_(e, ymd), inAt = timed ? dtAtIst_(ymd, p.in) : null, outAt = timed && p.out ? dtAtIst_(ymd, p.out) : null;
  if (outAt && outAt <= inAt) outAt = new Date(outAt.getTime() + 86400000);
  var w = timed ? dtAttWork_(plan, ymd, inAt, outAt, st) : {};
  Tx.run('attendance_mark', user, function (tx) {
    var row = tx.insert('hr.attendance', { employee_id: e.id, attendance_date: dtYmdDate_(ymd), shift_id: plan.shift ? plan.shift.id : '', shift_start: plan.start, shift_end: plan.end,
      first_in: inAt || '', last_out: outAt || '', source: 'manual', status: st === 'half_day' ? 'half_day' : (w.status || st), late_minutes: w.late_minutes || 0, early_exit_minutes: outAt ? w.early_exit_minutes : '',
      worked_minutes: outAt ? w.worked_minutes : '', overtime_minutes: outAt ? w.overtime_minutes : '', missed_out: false, notes: 'Entered by hand: ' + reason });
    tx.log('hr.attendance', row.id, 'insert', 'Entered by hand: ' + reason);
  });
  return apiAttDay_({ employeeId: e.id, date: ymd }, user);
}
function apiAttPhoto_(p, user) {
  var r = Store.get('hr.attendance', p.id); if (!r) throw new DtError('not_found', 'Not found');
  var e = Store.get('mdm.employee', r.employee_id), me = dtEmpOf_(user);
  var ok = (me && me.id === e.id) || user.can('hr.attendance.view') || (me && dtUnder_(me.position_id)[e.position_id]);
  if (!ok) throw new DtError('no_access', 'msg.no_access');
  var ref = p.which === 'out' ? r.out_photo_ref : r.in_photo_ref; if (!ref) throw new DtError('not_found', 'No photograph (it may be past the days photographs are kept)');
  var f; try { f = DriveApp.getFileById(ref); } catch (x) { throw new DtError('not_found', 'The photograph is no longer kept'); }
  var b = f.getBlob();
  if (!(me && me.id === e.id)) Tx.run('attendance_photo_open', user, function (tx) { tx.log('hr.attendance', r.id, 'export', 'Attendance photograph opened (' + (p.which || 'in') + ')'); });
  return { dataUrl: 'data:' + (b.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(b.getBytes()) };
}

/* ---------------------------------------------------------------- set-up: work rules, shifts, holidays */
function apiAttSetup_(p, user) {
  var year = /^\d{4}$/.test(String(p.year || '')) ? String(p.year) : dtIstYmd_(dtAttNow_()).slice(0, 4);
  return {
    rules: Store.all('mdm.work_rule').map(function (r) { var o = dtPlain_(r); o.default_shift_code = r.default_shift_id ? (Store.get('mdm.shift', r.default_shift_id) || {}).code || '' : ''; return o; }),
    shifts: Store.all('mdm.shift').map(dtPlain_), year: year,
    holidays: Store.find('mdm.holiday_calendar', function (h) { return dtYmd_(h.holiday_date).slice(0, 4) === year; }).map(function (h) { var o = dtPlain_(h); o.holiday_date = dtYmd_(h.holiday_date); return o; }).sort(function (a, b) { return a.holiday_date < b.holiday_date ? -1 : 1; }),
    departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }), branches: Store.all('mdm.branch').map(function (b) { return { id: b.id, name: b.name || b.code }; }),
    can: { rule: user.can('mdm.work_rule.edit') || user.can('mdm.work_rule.create'), shift: user.can('mdm.shift.edit') || user.can('mdm.shift.create'), holiday: user.can('mdm.holiday_calendar.edit') || user.can('mdm.holiday_calendar.create') }
  };
}
function dtPlain_(r) { var o = {}; Object.keys(r).forEach(function (k) { if (k !== '_row') o[k] = r[k] instanceof Date ? r[k].toISOString() : r[k]; }); return o; }
var RULE_FIELDS_ = ['code', 'name', 'establishment_law', 'daily_hours', 'weekly_hours', 'ot_after_daily_hours', 'grace_minutes', 'checkin_early_minutes', 'half_day_below_hours', 'free_late_marks',
  'regularisation_cap', 'short_permission_cap', 'short_permission_minutes', 'short_permission_breach', 'wfh_monthly_cap', 'weekly_off', 'photo_required', 'default_shift_id', 'status',
  'late_penalty_days', 'ot_rate_multiplier', 'ot_quarterly_cap_hours', 'ot_countersign_above_hours', 'pay_days_basis'];
function apiAttRuleSave_(p, user) {
  var row = {}; RULE_FIELDS_.forEach(function (k) { if (k in p) row[k] = p[k]; });
  row.code = String(row.code || '').trim().toUpperCase(); row.weekly_off = String(row.weekly_off || '').toLowerCase().split(/[ ,]+/).filter(function (d) { return DOW_.indexOf(d) >= 0; }).join(',');
  row.photo_required = row.photo_required === true || row.photo_required === 'true' || row.photo_required === 'yes';
  ['daily_hours', 'weekly_hours', 'ot_after_daily_hours', 'grace_minutes', 'checkin_early_minutes', 'half_day_below_hours', 'free_late_marks', 'regularisation_cap', 'short_permission_cap', 'short_permission_minutes', 'wfh_monthly_cap',
   'late_penalty_days', 'ot_rate_multiplier', 'ot_quarterly_cap_hours', 'ot_countersign_above_hours']
    .forEach(function (k) { if (row[k] === '' || row[k] === undefined) return; row[k] = Number(row[k]); });
  var errs = [];
  if (!row.code) errs.push({ field: 'code', message: 'Give a short code' });
  if (Store.find('mdm.work_rule', function (r) { return r.code === row.code && r.id !== p.id; }).length) errs.push({ field: 'code', message: 'This code is in use' });
  if (!(row.daily_hours > 0 && row.daily_hours <= 12)) errs.push({ field: 'daily_hours', message: 'Hours a day: more than 0, at most 12' });
  if (row.ot_rate_multiplier !== undefined && row.ot_rate_multiplier !== '' && row.ot_rate_multiplier < 2) errs.push({ field: 'ot_rate_multiplier', message: 'Overtime is paid at least twice the ordinary rate (Labour Codes)' });
  if (row.late_penalty_days !== undefined && row.late_penalty_days !== '' && !(row.late_penalty_days >= 0 && row.late_penalty_days <= 1)) errs.push({ field: 'late_penalty_days', message: 'A fraction of a day, 0 to 1' });
  if (row.pay_days_basis && ['calendar', 'fixed_26', 'agreed_days'].indexOf(row.pay_days_basis) < 0) errs.push({ field: 'pay_days_basis', message: 'Pick how a day\'s pay is worked out' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var id;
  Tx.run('work_rule_save', user, function (tx) { if (p.id) { tx.update('mdm.work_rule', p.id, row, p.version); id = p.id; } else id = tx.insert('mdm.work_rule', row).id; });
  return apiAttSetup_({}, user);
}
function apiAttShiftSave_(p, user) {
  var row = { code: String(p.code || '').trim().toUpperCase(), name: String(p.name || '').trim(), work_rule_id: p.work_rule_id || '', start_time: p.start_time, end_time: p.end_time, site_kind: p.site_kind || '', status: p.status || 'active' }, errs = [];
  if (!/^[A-Z0-9]{1,6}$/.test(row.code) || ROSTER_FIXED_.indexOf(row.code) >= 0) errs.push({ field: 'code', message: 'A short code of letters or digits (not WO, H or OD)' });
  if (Store.find('mdm.shift', function (s) { return s.code === row.code && s.id !== p.id; }).length) errs.push({ field: 'code', message: 'This code is in use' });
  if (!dtHmOk_(row.start_time)) errs.push({ field: 'start_time', message: 'HH:MM' });
  if (!dtHmOk_(row.end_time)) errs.push({ field: 'end_time', message: 'HH:MM' });
  if (row.start_time === row.end_time) errs.push({ field: 'end_time', message: 'The end must differ from the start' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  row.crosses_midnight = row.end_time < row.start_time;
  Tx.run('shift_save', user, function (tx) { if (p.id) tx.update('mdm.shift', p.id, row, p.version); else tx.insert('mdm.shift', row); });
  return apiAttSetup_({}, user);
}
function apiAttHolidaySave_(p, user) {
  var d = dtDateIn_(p.holiday_date), row = { holiday_date: d && d !== 'bad' ? dtYmdDate_(dtYmd_(d)) : '', name: String(p.name || '').trim(), kind: p.kind || 'company', applies_to: p.applies_to || 'all',
    branch_id: p.applies_to === 'branch' ? p.branch_id || '' : '', department_code: p.applies_to === 'department' ? p.department_code || '' : '', status: p.status || 'active' }, errs = [];
  if (!row.holiday_date) errs.push({ field: 'holiday_date', message: 'Pick the date' });
  if (!row.name) errs.push({ field: 'name', message: 'Give the name' });
  if (row.applies_to === 'branch' && !row.branch_id) errs.push({ field: 'branch_id', message: 'Pick the branch' });
  if (row.applies_to === 'department' && !row.department_code) errs.push({ field: 'department_code', message: 'Pick the department' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('holiday_save', user, function (tx) { if (p.id) tx.update('mdm.holiday_calendar', p.id, row, p.version); else tx.insert('mdm.holiday_calendar', row); });
  return apiAttSetup_({ year: dtYmd_(row.holiday_date).slice(0, 4) }, user);
}

/* ---------------------------------------------------------------- nightly */
function dtAttNightly_(user) {
  var now = dtAttNow_(), today = dtIstYmd_(now), yest = dtYmdAdd_(today, -1), done = { missedOut: 0, marked: 0, breaches: 0, photosBinned: 0 };
  var missedH = Number(dtSetting_(user, 'att.missed_out_hours', '4')) || 4, mark = dtSetting_(user, 'att.mark_absent', 'yes') === 'yes';
  Tx.run('attendance_nightly', user, function (tx) {
    var rows = Store.tail('hr.attendance', dtAttTailRows_() * 3);
    rows.filter(function (r) { return dtAttActive_(r) && r.first_in && !r.last_out && !dtBool_(r.missed_out); }).forEach(function (r) {
      var ymd = dtYmd_(r.attendance_date), end = r.shift_end ? dtAtIst_(r.shift_start && r.shift_end <= r.shift_start ? dtYmdAdd_(ymd, 1) : ymd, r.shift_end) : dtAtIst_(ymd, '23:59');
      if (now.getTime() > end.getTime() + missedH * 3600000) {
        tx.update('hr.attendance', r.id, { missed_out: true }); done.missedOut++;
        dtNotifyEmp_(tx, r.employee_id, 'You did not check out on ' + ymd + '. Ask for a correction so the day counts in full.', 'my_attendance');
      }
    });
    if (mark) {
      var have = {}; rows.forEach(function (r) { if (dtAttActive_(r) && dtYmd_(r.attendance_date) === yest) have[r.employee_id] = true; });
      Store.find('mdm.employee', function (e) { return dtActiveEmp_(e) && (e.attendance_mode || 'fixed_site') !== 'not_tracked' && e.join_date && dtYmd_(e.join_date) <= yest && !have[e.id]; }).forEach(function (e) {
        var pl = dtAttPlan_(e, yest);
        tx.insert('hr.attendance', { employee_id: e.id, attendance_date: dtYmdDate_(yest), shift_id: pl.shift ? pl.shift.id : '', shift_start: pl.start, shift_end: pl.end, source: 'system',
          status: pl.kind === 'work' ? 'absent' : pl.kind, missed_out: false, leave_request_id: pl.leave ? pl.leave.id : '', leave_days: pl.leave ? (pl.leave.half ? 0.5 : 1) : '',
          notes: pl.leave ? pl.leave.name + (pl.leave.half ? ' (' + pl.leave.half + ' half); not at work for the other half' : '') : pl.holiday || '' });
        done.marked++;
      });
    }
    Store.find('hr.attendance_request', function (r) { return r.kind === 'short_permission' && r.status === 'approved' && dtYmd_(r.from_date) < today; }).forEach(function (r) {
      var e = Store.get('mdm.employee', r.employee_id), rule = dtWorkRule_(e) || {};
      var rec = Store.find('hr.attendance', function (x) { return dtAttActive_(x) && x.employee_id === r.employee_id && dtYmd_(x.attendance_date) === dtYmd_(r.from_date); })[0];
      if (r.window === 'mid_day' && r.actual_out && !r.actual_back) { dtAttBreach_(tx, r, rec, rule, true, ''); done.breaches++; }
      else tx.update('hr.attendance_request', r.id, { status: 'completed', outcome: r.outcome || 'none' });
    });
  });
  try {
    var keep = Number(dtSetting_(user, 'att.photo_keep_days', '90')) || 90, cut = dtIstYmd_(new Date(now.getTime() - keep * 86400000)).slice(0, 7);
    var root = dtDocsRoot_(), it = root.getFoldersByName('attendance');
    if (it.hasNext()) { var months = it.next().getFolders(); while (months.hasNext()) { var f = months.next(); if (/^\d{4}-\d\d$/.test(f.getName()) && f.getName() < cut) { f.setTrashed(true); done.photosBinned++; } } }
  } catch (e) { done.photoError = String(e.message || e); }
  return done;
}
