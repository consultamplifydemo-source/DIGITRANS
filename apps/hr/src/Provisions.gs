/**
 * Staff provisions, Month and year end › Staff provisions: gratuity (Drop 17.7) and leave encashment (Drop 17.10).
 * One engine for both kinds (PROVISION_KINDS_): a working of what is owed as on a day, the provision standing in the books that day,
 * a draft (fin.provision_run) posted by someone else, as the closing stock check (rights fin.stock_nrv.create / .post), only the
 * change posted. The list per person is shown only to those who may see payroll (hr.payroll_run.view); others see the totals.
 * - Gratuity: 15/26 of the month's wages (Labour Codes wages, dtExitWages_) for each year of service so far (days ÷ 365, from
 *   service_from or the joining day; no five-year minimum, since it is earned as the years go), capped at pay.gratuity_ceiling.
 *   Standing = credit balance of ledger.gratuity_liability (2465) and ledger.gratuity_provision (2460, taken over from group
 *   companies); posted Dr ledger.gratuity / Cr ledger.gratuity_liability (or back). Gratuity paid at an exit stays an expense.
 * - Leave encashment: the leave a settlement would pay on leaving (dtExitLeave_'s rule: leave earned by work and every paid leave type
 *   marked encashable), its balance in the leave ledger on that day (entries up to the day, that leave year), × the day's wages
 *   (the month's Labour Codes wages ÷ 26 for a fixed-26 or agreed-days work rule, ÷ 30 for calendar days). Standing = credit balance
 *   of ledger.leave_liability (2475); posted Dr ledger.leave_encash (5425) / Cr 2475. Leave paid at an exit or encashed in service
 *   stays an expense where it is; the next run brings the provision down.
 */
/** HR app: the Staff provisions actions (in the full system they sit in Month and year end, YearEnd.gs PERIOD_ACTIONS). */
var PROVISION_ACTIONS = {
  'pe.gratuity': { any: ['fin.stock_nrv.view', 'fin.stock_nrv.create', 'fin.stock_nrv.post'], fn: function (p, u) { return apiPeGratuity_(p, u); } },   // Drop 17.7
  'pe.gratuitySave': { p: 'fin.stock_nrv.create', fn: function (p, u) { return apiPeGratuitySave_(p, u); } },
  'pe.gratuityPost': { p: 'fin.stock_nrv.post', fn: function (p, u) { return apiPeGratuityPost_(p, u); } },
  'pe.gratuityDrop': { any: ['fin.stock_nrv.create', 'fin.stock_nrv.post'], fn: function (p, u) { return apiPeGratuityDrop_(p, u); } },
  'pe.leave': { any: ['fin.stock_nrv.view', 'fin.stock_nrv.create', 'fin.stock_nrv.post'], fn: function (p, u) { return apiPeProv_('leave_encash', p, u); } },   // Drop 17.10
  'pe.leaveSave': { p: 'fin.stock_nrv.create', fn: function (p, u) { return apiPeProvSave_('leave_encash', p, u); } },
  'pe.leavePost': { p: 'fin.stock_nrv.post', fn: function (p, u) { return apiPeProvPost_('leave_encash', p, u); } },
  'pe.leaveDrop': { any: ['fin.stock_nrv.create', 'fin.stock_nrv.post'], fn: function (p, u) { return apiPeProvDrop_('leave_encash', p, u); } }
};
var PROVISION_KINDS_ = {
  gratuity: { working: function (u, on) { return dtGratWorking_(u, on); }, liability: ['ledger.gratuity_liability', 'ledger.gratuity_provision'], expense: 'ledger.gratuity',
    what: 'Gratuity earned', log: 'Gratuity provision' },
  leave_encash: { working: function (u, on) { return dtLeaveProvWorking_(u, on); }, liability: ['ledger.leave_liability'], expense: 'ledger.leave_encash',
    what: 'Leave not yet taken, valued', log: 'Leave encashment provision' }
};
/** Everyone still working on the day. */
function dtProvStaff_(user, ymd) {
  return Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.status !== 'exited' && e.join_date && dtYmd_(e.join_date) <= ymd && !(e.exit_date && dtYmd_(e.exit_date) < ymd); });
}
function dtGratWorking_(user, asOn) {
  var ymd = dtYmd_(asOn), ceil = dtNum_(Config.setting(user.companyId, 'pay.gratuity_ceiling', '2000000')) || 2000000, rows = [], total = 0;
  dtProvStaff_(user, ymd).forEach(function (e) {
    var from = dtYmd_(e.service_from || e.join_date), svc = dtExitService_(from, ymd), w = dtExitWages_(e.id, ymd), years = Math.round(svc.days / 365 * 100) / 100;
    var amt = Math.min(ceil, dtR0_(15 * w.wages / 26 * svc.days / 365));
    rows.push({ empId: e.id, name: dtEmpName_(e), code: e.employee_code || '', from: from, years: years, wages: w.wages, amount: amt, noSalary: !w.salary });
    total += amt;
  });
  rows.sort(function (a, b) { return b.amount - a.amount; });
  return { rows: rows, total: dtR0_(total), ceiling: ceil };
}
/** Leave balances on a day (entries dated up to it, in that day's leave year; comp-off and other granted kinds across years). */
function dtLeaveProvWorking_(user, asOn) {
  var ymd = dtYmd_(asOn), rows = [], total = 0, year = typeof dtLeaveYear_ === 'function' ? dtLeaveYear_(ymd, user) : Number(ymd.slice(0, 4));
  var types = typeof dtLeaveTypes_ === 'function' ? dtLeaveTypes_().filter(function (t) { return (t.balance_kind === 'earned_by_work' || dtBool_(t.encashable)) && dtBool_(t.paid); }) : [];
  if (!types.length) return { rows: rows, total: 0 };
  var byType = {}; types.forEach(function (t) { byType[t.id] = t; });
  var bal = {}; Store.find('hr.leave_ledger', function (l) { var t = byType[l.leave_type_id]; return t && !l.deleted_at && dtYmd_(l.entry_date) <= ymd && (t.balance_kind === 'granted' || dtNum_(l.leave_year) === year); })
    .forEach(function (l) { var k = l.employee_id + '|' + l.leave_type_id; bal[k] = (bal[k] || 0) + dtNum_(l.days); });
  dtProvStaff_(user, ymd).forEach(function (e) {
    var lines = []; types.forEach(function (t) { var d = dtR2_(bal[e.id + '|' + t.id] || 0); if (d > 0 && dtLeaveTypeFor_(e, t)) lines.push({ code: t.code, days: d }); });
    var days = dtR2_(lines.reduce(function (s, x) { return s + x.days; }, 0)); if (!days) return;
    var rule = (typeof dtWorkRule_ === 'function' ? dtWorkRule_(e) : null) || {}, basis = rule.pay_days_basis === 'calendar' ? 30 : 26;
    var w = dtExitWages_(e.id, ymd), rate = dtR2_(w.wages / basis), amt = dtR0_(days * w.wages / basis);
    rows.push({ empId: e.id, name: dtEmpName_(e), code: e.employee_code || '', days: days, leave: lines.map(function (x) { return x.code + ' ' + x.days; }).join(', '), rate: rate, basis: basis, wages: w.wages, amount: amt, noSalary: !w.salary });
    total += amt;
  });
  rows.sort(function (a, b) { return b.amount - a.amount; });
  return { rows: rows, total: dtR0_(total) };
}
function dtProvStanding_(user, kind, asOn) {
  var bal = dtPeBalances_(user, dtDay_(asOn)).all, seen = {}, sum = 0;
  PROVISION_KINDS_[kind].liability.forEach(function (k) { var id = Config.setting(user.companyId, k, ''); if (id && !seen[id]) { seen[id] = true; sum += bal[id] || 0; } });
  return Ledger.r2(-sum);
}
function dtProvRuns_(user, kind) { return Config.has('fin.provision_run') ? Store.find('fin.provision_run', function (r) { return r.company_id === user.companyId && r.kind === kind; }) : []; }
function dtProvLast_(user, kind) { return dtProvRuns_(user, kind).filter(function (r) { return r.status === 'posted'; }).sort(function (a, b) { return dtDay_(b.as_on) - dtDay_(a.as_on); })[0] || null; }
function dtProvKind_(k) { if (!PROVISION_KINDS_[k]) throw new DtError('invalid', 'Unknown provision'); return k; }
/** The working as on a day, what stands, and a draft waiting to be posted. */
function apiPeProv_(kind, p, user) {
  var on = p.asOn ? dtDateIn_(p.asOn) : dtDay_(); if (!on || on === 'bad' || on > dtDay_()) throw dtPeErr_('asOn', 'Pick a date up to today');
  var w = PROVISION_KINDS_[kind].working(user, on), see = user.can('hr.payroll_run.view'), names = dtNames_(), last = dtProvLast_(user, kind), standing = dtProvStanding_(user, kind, on);
  var dr = dtProvRuns_(user, kind).filter(function (r) { return r.status === 'draft'; })[0];
  var hide = function (rows) { return see ? rows : []; };
  return { kind: kind, asOn: dtYmd_(on), total: w.total, standing: standing, change: Ledger.r2(w.total - standing), people: w.rows.length, rows: hide(w.rows), noSalary: w.rows.filter(function (r) { return r.noSalary; }).length,
    ceiling: w.ceiling || null, last: last ? { asOn: dtYmd_(last.as_on), total: dtNum_(last.liability) } : null, seeRows: see,
    draft: dr ? { id: dr.id, version: dr.version, asOn: dtYmd_(dr.as_on), total: dtNum_(dr.liability), standing: dtNum_(dr.standing), change: dtNum_(dr.change_amount), people: dtNum_(dr.people), by: names[dr.raised_by] || '', mine: dr.raised_by === user.id, rows: hide(dtPayJson_(dr.lines, [])) } : null,
    can: { save: user.can('fin.stock_nrv.create'), post: user.can('fin.stock_nrv.post') } };
}
/** A draft of the working as on that day. */
function apiPeProvSave_(kind, p, user) {
  if (!user.can('fin.stock_nrv.create')) throw new DtError('no_access', 'msg.no_access');
  var d = apiPeProv_(kind, { asOn: p.asOn }, user); if (d.draft) throw new DtError('invalid', 'One already waits to be posted');
  var last = dtProvLast_(user, kind); if (last && dtDay_(d.asOn) < dtDay_(last.as_on)) throw dtPeErr_('asOn', 'Brought up to date to ' + dtFmt_(last.as_on) + ' already');
  var w = PROVISION_KINDS_[kind].working(user, dtDay_(d.asOn));
  Tx.run(kind + '_provision', user, function (tx) {
    tx.insert('fin.provision_run', { kind: kind, as_on: dtDay_(d.asOn), liability: w.total, standing: d.standing, change_amount: Ledger.r2(w.total - d.standing), people: w.rows.length,
      lines: JSON.stringify(w.rows.map(function (r) { var o = Object.assign({}, r); delete o.noSalary; return o; })), raised_by: user.id, status: 'draft' });
  });
  return apiPeProv_(kind, { asOn: d.asOn }, user);
}
/** By someone other than who raised it; the change against what stands on that day now. */
function apiPeProvPost_(kind, p, user) {
  var K = PROVISION_KINDS_[kind];
  Tx.run(kind + '_provision_post', user, function (tx) {
    var r = Store.get('fin.provision_run', p.id); if (!r || r.company_id !== user.companyId || r.kind !== kind || r.status !== 'draft') throw new DtError('changed', 'This was posted or cancelled meanwhile');
    if (r.raised_by === user.id) throw new DtError('sod', 'You raised this, so someone else in Accounts must post it');
    var change = Ledger.r2(dtNum_(r.liability) - dtProvStanding_(user, kind, r.as_on)), je = null, ex = Ledger.setting(user, K.expense), pv = Ledger.setting(user, K.liability[0]);
    if (change) je = Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(r.as_on), sourceTable: 'fin.provision_run', sourceId: r.id, module: 'C1', narration: K.what + ' to ' + dtFmt_(r.as_on) + ' by ' + dtNum_(r.people) + ' people (provision)',
      lines: change > 0 ? [{ ledger_id: ex, debit: change }, { ledger_id: pv, credit: change }] : [{ ledger_id: pv, debit: -change }, { ledger_id: ex, credit: -change }] });
    tx.update('fin.provision_run', r.id, { status: 'posted', change_amount: change, posted_by: user.id, posted_at: new Date(), journal_entry_id: je ? je.id : '' }, p.version);
    tx.log('fin.provision_run', r.id, 'post', K.log + ' ₹' + dtNum_(r.liability).toFixed(2) + ' (change ₹' + change.toFixed(2) + ')');
  });
  return apiPeProv_(kind, {}, user);
}
function apiPeProvDrop_(kind, p, user) {
  var r = Store.get('fin.provision_run', p.id); if (!r || r.company_id !== user.companyId || r.kind !== kind || r.status !== 'draft') throw new DtError('not_found', 'Not found');
  if (r.raised_by !== user.id && !user.can('fin.stock_nrv.post')) throw new DtError('no_access', 'msg.no_access');
  Tx.run(kind + '_provision_drop', user, function (tx) { tx.update('fin.provision_run', r.id, { status: 'cancelled' }, p.version); tx.log('fin.provision_run', r.id, 'cancel', ''); });
  return apiPeProv_(kind, {}, user);
}
// the gratuity actions as they were (Drop 17.7)
function apiPeGratuity_(p, user) { return apiPeProv_('gratuity', p, user); }
function apiPeGratuitySave_(p, user) { return apiPeProvSave_('gratuity', p, user); }
function apiPeGratuityPost_(p, user) { return apiPeProvPost_('gratuity', p, user); }
function apiPeGratuityDrop_(p, user) { return apiPeProvDrop_('gratuity', p, user); }
function dtGratStanding_(user, asOn) { return dtProvStanding_(user, 'gratuity', asOn); }
/** Year-end checks: the provision brought up to the year's last day (only where payroll is on and people work here). */
function dtProvDoneBy_(user, kind, to) { var l = dtProvLast_(user, kind); return !!l && dtDay_(l.as_on) >= dtDay_(to); }
function dtGratDoneBy_(user, to) { return dtProvDoneBy_(user, 'gratuity', to); }
