/**
 * Drop 17.7: the gratuity provision (AS 15), Month and year end › Gratuity.
 * - What is owed as on a day to everyone still working: 15/26 of the month's wages (Labour Codes wages, dtExitWages_) for each year of
 *   service so far (days ÷ 365, from service_from or the joining day; no five-year minimum, since it is earned as the years go), capped at
 *   pay.gratuity_ceiling. Fixed-term staff the same.
 * - Standing = the credit balance of ledger.gratuity_liability (2465 Provision for gratuity) and ledger.gratuity_provision (2460, taken
 *   over from group companies) on that day. Only the change is posted: Dr ledger.gratuity / Cr ledger.gratuity_liability (or back).
 *   Gratuity paid at an exit stays an expense; the next run takes the person out and brings the provision down.
 * - Raised as a draft (fin.provision_run), posted by someone else, as the closing stock check: rights fin.stock_nrv.create / .post.
 *   The list per person is shown only to those who may see payroll (hr.payroll_run.view); others see the totals.
 */
function dtGratWorking_(user, asOn) {
  var ymd = dtYmd_(asOn), ceil = dtNum_(Config.setting(user.companyId, 'pay.gratuity_ceiling', '2000000')) || 2000000, rows = [], total = 0;
  Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.status !== 'exited' && e.join_date && dtYmd_(e.join_date) <= ymd && !(e.exit_date && dtYmd_(e.exit_date) < ymd); }).forEach(function (e) {
    var from = dtYmd_(e.service_from || e.join_date), svc = dtExitService_(from, ymd), w = dtExitWages_(e.id, ymd), years = Math.round(svc.days / 365 * 100) / 100;
    var amt = Math.min(ceil, dtR0_(15 * w.wages / 26 * svc.days / 365));
    rows.push({ empId: e.id, name: dtEmpName_(e), code: e.employee_code || '', from: from, years: years, wages: w.wages, amount: amt, noSalary: !w.salary });
    total += amt;
  });
  rows.sort(function (a, b) { return b.amount - a.amount; });
  return { rows: rows, total: dtR0_(total), ceiling: ceil };
}
function dtGratStanding_(user, asOn) {
  var bal = dtPeBalances_(user, dtDay_(asOn)).all, a = Config.setting(user.companyId, 'ledger.gratuity_liability', ''), b = Config.setting(user.companyId, 'ledger.gratuity_provision', '');
  return Ledger.r2(-((a ? bal[a] || 0 : 0) + (b && b !== a ? bal[b] || 0 : 0)));
}
function dtGratRuns_(user) { return Config.has('fin.provision_run') ? Store.find('fin.provision_run', function (r) { return r.company_id === user.companyId && r.kind === 'gratuity'; }) : []; }
function dtGratLast_(user) { return dtGratRuns_(user).filter(function (r) { return r.status === 'posted'; }).sort(function (a, b) { return dtDay_(b.as_on) - dtDay_(a.as_on); })[0] || null; }
/** pe.gratuity {asOn?}: the working as on a day, what stands, and a draft waiting to be posted. */
function apiPeGratuity_(p, user) {
  var on = p.asOn ? dtDateIn_(p.asOn) : dtDay_(); if (!on || on === 'bad' || on > dtDay_()) throw dtPeErr_('asOn', 'Pick a date up to today');
  var w = dtGratWorking_(user, on), see = user.can('hr.payroll_run.view'), names = dtNames_(), last = dtGratLast_(user);
  var dr = dtGratRuns_(user).filter(function (r) { return r.status === 'draft'; })[0];
  var hide = function (rows) { return see ? rows : []; };
  return { asOn: dtYmd_(on), total: w.total, standing: dtGratStanding_(user, on), change: Ledger.r2(w.total - dtGratStanding_(user, on)), people: w.rows.length, rows: hide(w.rows), noSalary: w.rows.filter(function (r) { return r.noSalary; }).length,
    ceiling: w.ceiling, last: last ? { asOn: dtYmd_(last.as_on), total: dtNum_(last.liability) } : null, seeRows: see,
    draft: dr ? { id: dr.id, version: dr.version, asOn: dtYmd_(dr.as_on), total: dtNum_(dr.liability), standing: dtNum_(dr.standing), change: dtNum_(dr.change_amount), people: dtNum_(dr.people), by: names[dr.raised_by] || '', mine: dr.raised_by === user.id, rows: hide(dtPayJson_(dr.lines, [])) } : null,
    can: { save: user.can('fin.stock_nrv.create'), post: user.can('fin.stock_nrv.post') } };
}
/** pe.gratuitySave {asOn}: a draft of the working as on that day. */
function apiPeGratuitySave_(p, user) {
  if (!user.can('fin.stock_nrv.create')) throw new DtError('no_access', 'msg.no_access');
  var d = apiPeGratuity_({ asOn: p.asOn }, user); if (d.draft) throw new DtError('invalid', 'One already waits to be posted');
  var last = dtGratLast_(user); if (last && dtDay_(d.asOn) < dtDay_(last.as_on)) throw dtPeErr_('asOn', 'Brought up to date to ' + dtFmt_(last.as_on) + ' already');
  var w = dtGratWorking_(user, dtDay_(d.asOn));
  Tx.run('gratuity_provision', user, function (tx) {
    tx.insert('fin.provision_run', { kind: 'gratuity', as_on: dtDay_(d.asOn), liability: w.total, standing: d.standing, change_amount: Ledger.r2(w.total - d.standing), people: w.rows.length,
      lines: JSON.stringify(w.rows.map(function (r) { return { empId: r.empId, name: r.name, code: r.code, from: r.from, years: r.years, wages: r.wages, amount: r.amount }; })), raised_by: user.id, status: 'draft' });
  });
  return apiPeGratuity_({ asOn: d.asOn }, user);
}
/** pe.gratuityPost {id, version}: by someone other than who raised it; the change against what stands on that day now. */
function apiPeGratuityPost_(p, user) {
  Tx.run('gratuity_provision_post', user, function (tx) {
    var r = Store.get('fin.provision_run', p.id); if (!r || r.company_id !== user.companyId || r.status !== 'draft') throw new DtError('changed', 'This was posted or cancelled meanwhile');
    if (r.raised_by === user.id) throw new DtError('sod', 'You raised this, so someone else in Accounts must post it');
    var change = Ledger.r2(dtNum_(r.liability) - dtGratStanding_(user, r.as_on)), je = null, ex = Ledger.setting(user, 'ledger.gratuity'), pv = Ledger.setting(user, 'ledger.gratuity_liability');
    if (change) je = Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(r.as_on), sourceTable: 'fin.provision_run', sourceId: r.id, module: 'C1', narration: 'Gratuity earned to ' + dtFmt_(r.as_on) + ' by ' + dtNum_(r.people) + ' people (provision)',
      lines: change > 0 ? [{ ledger_id: ex, debit: change }, { ledger_id: pv, credit: change }] : [{ ledger_id: pv, debit: -change }, { ledger_id: ex, credit: -change }] });
    tx.update('fin.provision_run', r.id, { status: 'posted', change_amount: change, posted_by: user.id, posted_at: new Date(), journal_entry_id: je ? je.id : '' }, p.version);
    tx.log('fin.provision_run', r.id, 'post', 'Gratuity provision ₹' + dtNum_(r.liability).toFixed(2) + ' (change ₹' + change.toFixed(2) + ')');
  });
  return apiPeGratuity_({}, user);
}
function apiPeGratuityDrop_(p, user) {
  var r = Store.get('fin.provision_run', p.id); if (!r || r.company_id !== user.companyId || r.status !== 'draft') throw new DtError('not_found', 'Not found');
  if (r.raised_by !== user.id && !user.can('fin.stock_nrv.post')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('gratuity_provision_drop', user, function (tx) { tx.update('fin.provision_run', r.id, { status: 'cancelled' }, p.version); tx.log('fin.provision_run', r.id, 'cancel', ''); });
  return apiPeGratuity_({}, user);
}
/** Year-end check: the provision brought up to the year's last day (only where payroll is on and people work here). */
function dtGratDoneBy_(user, to) { var l = dtGratLast_(user); return !!l && dtDay_(l.as_on) >= dtDay_(to); }
