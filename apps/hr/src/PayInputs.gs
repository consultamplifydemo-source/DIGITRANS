/**
 * Drop 8.3: what payroll takes in besides attendance and leave — loans and advances (HRMS FinancialAccounts), recoveries the company
 * imposes (uniform, damage), overtime (OvertimeLogic), canteen and other facilities (CafeteriaAndUniform) and suspension.
 *
 * Loans and advances: the employee asks; the stages of the setting pay.loan_route decide (line manager, HR, top); the last stage may
 * sanction less or change the instalments. Accounts pays the money out (Dr loans and advances to employees, Cr bank) and the instalment
 * schedule starts; payroll deducts each instalment and the balance falls. HR may skip an instalment (it moves to the end); the top
 * may waive what is owed (written off to salaries). A recovery (a chargeable uniform, sanctioned damage) is imposed by HR after its own
 * process and is recovered the same way, without a payment.
 *
 * Overtime: the line manager (or HR) records approved hours for a day, usually from the attendance's overtime minutes. Above the work
 * rule's hours in one day it also needs HR's countersignature. A record that would take the person past the quarterly cap is refused.
 *
 * Canteen and facilities: a plan with a rate per day on the premises (not work from home, on duty away, leave or absent) or per month.
 *
 * Suspension: from a date, with a reason; payroll pays subsistence allowance (pay.subsistence_*) for those days; ending it records the
 * last day.
 */
var PAY_INPUT_ACTIONS = {
  'loan.list': { fn: function (p, u) { return apiLoanList_(p, u); }, self: true },
  'loan.ask': { fn: function (p, u) { return apiLoanAsk_(p, u); }, self: true },
  'loan.withdraw': { fn: function (p, u) { return apiLoanWithdraw_(p, u); }, self: true },
  'loan.decide': { fn: function (p, u) { return apiLoanDecide_(p, u); }, self: true },
  'loan.pay': { fn: function (p, u) { return apiLoanPay_(p, u); }, p: 'hr.employee_account.pay' },
  'loan.recover': { fn: function (p, u) { return apiLoanRecover_(p, u); }, p: 'hr.employee_account.decide_hr' },
  'loan.skip': { fn: function (p, u) { return apiLoanSkip_(p, u); }, p: 'hr.employee_account.decide_hr' },
  'loan.waive': { fn: function (p, u) { return apiLoanWaive_(p, u); }, p: 'hr.employee_account.decide_top' },
  'ot.list': { fn: function (p, u) { return apiOtList_(p, u); }, self: true },
  'ot.save': { fn: function (p, u) { return apiOtSave_(p, u); }, self: true },
  'ot.decide': { fn: function (p, u) { return apiOtDecide_(p, u); }, p: 'hr.overtime_record.countersign' },
  'ot.cancel': { fn: function (p, u) { return apiOtCancel_(p, u); }, self: true },
  'fac.list': { fn: function (p, u) { return apiFacList_(p, u); }, any: ['hr.facility_subscription.view'] },
  'fac.save': { fn: function (p, u) { return apiFacSave_(p, u); }, any: ['hr.facility_subscription.create', 'hr.facility_subscription.edit'] },
  'fac.end': { fn: function (p, u) { return apiFacEnd_(p, u); }, any: ['hr.facility_subscription.edit'] },
  'emp.suspend': { fn: function (p, u) { return apiEmpSuspend_(p, u); }, p: 'mdm.employee.suspend' },
  'emp.reinstate': { fn: function (p, u) { return apiEmpReinstate_(p, u); }, p: 'mdm.employee.suspend' }
};

/* ---------------------------------------------------------------- loans and advances */
var LOAN_KINDS_ = ['salary_advance', 'loan', 'special_benefit'];
function dtLoanStageUsers_(user, emp, stage, raisedBy) {
  var users = [];
  if (stage === 'line') users = dtLineManagers_(emp).map(function (m) { return Store.find('mdm.user', function (u) { return u.employee_id === m.id && u.status === 'active'; })[0]; }).filter(Boolean);
  else users = dtUsersWith_(user, stage === 'hr' ? 'hr.employee_account.decide_hr' : 'hr.employee_account.decide_top');
  var own = Store.find('mdm.user', function (u) { return u.employee_id === emp.id; }).map(function (u) { return u.id; });
  return users.filter(function (u) { return own.indexOf(u.id) < 0 && u.id !== raisedBy; }).map(function (u) { return u.id; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
}
function dtLoanNextStage_(user, emp, route, from, raisedBy, done) {
  for (var i = from; i < route.length; i++) {
    var ids = dtLoanStageUsers_(user, emp, route[i], raisedBy).filter(function (id) { return !done || done.indexOf(id) < 0; });
    if (ids.length) return { stage: i, ids: ids };
  }
  return null;
}
function dtLoanOutstanding_(a) { return dtR2_(dtNum_(a.sanctioned || a.principal) - dtNum_(a.recovered) - dtNum_(a.waived)); }
/** An account as the screens show it. idx (Task 8: 16.09) is {ins: {accountId: [instalments]}} read once for many accounts; a map's index
 *  number is not an index. */
function dtLoanOut_(a, idx) {
  var e = Store.get('mdm.employee', a.employee_id) || {}, route = String(a.route || '').split(',').filter(Boolean);
  var ins = (idx && typeof idx === 'object' && idx.ins ? (idx.ins[a.id] || []).slice() : Store.find('hr.recovery_instalment', function (i) { return i.employee_account_id === a.id; })).sort(function (x, y) { return dtNum_(x.instalment_no) - dtNum_(y.instalment_no); })
    .map(function (i) { return { id: i.id, no: dtNum_(i.instalment_no), period: String(i.period), name: dtPeriodName_(String(i.period)), amount: dtNum_(i.amount), deducted: dtNum_(i.deducted), status: i.status, note: i.note || '' }; });
  return { id: a.id, version: a.version, employeeId: a.employee_id, employee: dtEmpName_(e), code: e.employee_code || '', kind: a.kind, purpose: a.purpose, principal: dtNum_(a.principal),
    sanctioned: a.sanctioned === '' ? '' : dtNum_(a.sanctioned), instalments: dtNum_(a.instalments), instalment: dtNum_(a.instalment_amount), firstPeriod: a.first_period || '',
    recovered: dtNum_(a.recovered), waived: dtNum_(a.waived), outstanding: a.status === 'pending' || a.status === 'rejected' || a.status === 'withdrawn' ? 0 : dtLoanOutstanding_(a),
    status: a.status, lastStage: a.status === 'pending' && dtNum_(a.stage) >= route.length - 1, stage: route[dtNum_(a.stage)] || '', stageLabel: STAGE_LABEL_[route[dtNum_(a.stage)]] || '', history: dtPayJson_(a.history, []), paidOn: dtYmd_(a.paid_on), schedule: ins,
    at: a.created_at ? new Date(a.created_at).toISOString() : '' };
}
function dtLoanMine_(emp) { return Store.find('hr.employee_account', function (a) { return a.employee_id === emp.id; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }).map(dtLoanOut_); }
function apiLoanList_(p, user) {
  var me = dtEmpOf_(user), waiting = Store.find('hr.employee_account', function (a) { return a.status === 'pending' && String(a.approver_ids || '').split(',').indexOf(user.id) >= 0; });
  var all = user.can('hr.employee_account.view') ? Store.find('hr.employee_account', function (a) { return ['sanctioned', 'running', 'pending'].indexOf(a.status) >= 0 || p.all; }) : [];
  return { mine: me ? dtLoanMine_(me) : [], waiting: waiting.map(dtLoanOut_), all: all.sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }).map(dtLoanOut_),
    limits: me ? dtLoanLimits_(user, me) : null,
    can: { pay: user.can('hr.employee_account.pay'), recover: user.can('hr.employee_account.decide_hr'), skip: user.can('hr.employee_account.decide_hr'), waive: user.can('hr.employee_account.decide_top') } };
}
function dtLoanLimits_(user, emp) {
  var sal = dtPaySalaryOn_(dtPaySalaries_(emp.id), dtIstYmd_(dtAttNow_())), gross = sal ? dtPayGross_(sal.comp) : 0, months = dtPayNum_(user, 'pay.advance_max_months', 2);
  return { gross: gross, maxAdvance: months > 0 ? dtR0_(gross * months) : 0, maxLoan: dtPayNum_(user, 'pay.loan_max_amount', 0), maxInstalments: dtPayNum_(user, 'pay.loan_max_instalments', 24) };
}
/** loan.ask {kind, purpose, amount, instalments}. */
function apiLoanAsk_(p, user) {
  var me = dtEmpOf_(user); if (!me || !dtActiveEmp_(me)) throw new DtError('no_access', 'Only employees can ask');
  var errs = [], amt = dtR2_(Number(p.amount)), n = Math.round(Number(p.instalments)), purpose = String(p.purpose || '').trim(), lim = dtLoanLimits_(user, me);
  if (LOAN_KINDS_.indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick what you ask for' });
  if (!purpose) errs.push({ field: 'purpose', message: 'Say what it is for' });
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'An amount above 0' });
  else if (p.kind === 'salary_advance' && lim.maxAdvance && amt > lim.maxAdvance) errs.push({ field: 'amount', message: 'An advance may be up to ₹' + lim.maxAdvance + ' (' + dtPayNum_(user, 'pay.advance_max_months', 2) + ' months of gross pay)' });
  else if (p.kind === 'loan' && lim.maxLoan && amt > lim.maxLoan) errs.push({ field: 'amount', message: 'A loan may be up to ₹' + lim.maxLoan + '; for more, speak to HR' });
  if (!(n >= 1) || n > lim.maxInstalments) errs.push({ field: 'instalments', message: '1 to ' + lim.maxInstalments + ' monthly instalments' });
  if (!lim.gross) errs.push({ field: 'amount', message: 'You have no approved salary yet' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var route = (ATT_ROUTES_[dtSetting_(user, 'pay.loan_route', 'line_hr_top')] || ATT_ROUTES_.line_hr_top).slice(), next = dtLoanNextStage_(user, me, route, 0, user.id), saved;
  if (!next) throw new DtError('invalid', 'Nobody can decide this yet: ask HR');
  Tx.run('loan_ask', user, function (tx) {
    saved = tx.insert('hr.employee_account', { employee_id: me.id, kind: p.kind, purpose: purpose, principal: amt, sanctioned: '', instalments: n, instalment_amount: Math.ceil(amt / n), first_period: '', recovered: 0, waived: 0,
      raised_by: user.id, route: route.join(','), stage: next.stage, approver_ids: next.ids.join(','), history: '[]', status: 'pending' });
    next.ids.forEach(function (id) { dtNotify_(tx, id, dtEmpName_(me) + ' asks for a ' + String(p.kind).replace('_', ' ') + ' of ₹' + amt + ' (' + purpose + '). Please decide.', 'my_pay'); });
  });
  return apiLoanList_({}, user);
}
function apiLoanWithdraw_(p, user) {
  var a = Store.get('hr.employee_account', p.id), me = dtEmpOf_(user);
  if (!a || !me || a.employee_id !== me.id) throw new DtError('not_found', 'Not found');
  if (a.status !== 'pending') throw new DtError('invalid', 'Only a waiting request can be withdrawn');
  Tx.run('loan_withdraw', user, function (tx) { tx.update('hr.employee_account', a.id, { status: 'withdrawn', approver_ids: '' }, p.version); });
  return apiLoanList_({}, user);
}
/** loan.decide {id, decision, note, sanctioned?, instalments?}: the last stage may sanction less and change the instalments. */
function apiLoanDecide_(p, user) {
  var a = Store.get('hr.employee_account', p.id); if (!a) throw new DtError('not_found', 'Not found');
  if (a.status !== 'pending' || String(a.approver_ids || '').split(',').indexOf(user.id) < 0) throw new DtError('no_access', 'This request is not waiting for you');
  var emp = Store.get('mdm.employee', a.employee_id), route = String(a.route).split(','), note = String(p.note || '').trim();
  if (p.decision !== 'approve' && p.decision !== 'reject') throw new DtError('invalid', 'Approve or turn down');
  if (p.decision === 'reject' && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  var hist = dtPayJson_(a.history, []); hist.push({ stage: route[dtNum_(a.stage)], by: user.id, name: user.name || '', at: new Date().toISOString(), decision: p.decision, note: note });
  var next = p.decision === 'approve' ? dtLoanNextStage_(user, emp, route, dtNum_(a.stage) + 1, a.raised_by, hist.map(function (h) { return h.by; })) : null;
  var ch = { history: JSON.stringify(hist) };
  if (p.decision !== 'approve') { ch.status = 'rejected'; ch.approver_ids = ''; }
  else if (next) { ch.stage = next.stage; ch.approver_ids = next.ids.join(','); }
  else {
    var amt = p.sanctioned !== undefined && p.sanctioned !== '' ? dtR2_(Number(p.sanctioned)) : dtNum_(a.principal), n = p.instalments ? Math.round(Number(p.instalments)) : dtNum_(a.instalments);
    if (!(amt > 0) || amt > dtNum_(a.principal)) throw new DtError('invalid', 'invalid', [{ field: 'sanctioned', message: 'Up to the amount asked for' }]);
    if (!(n >= 1) || n > dtPayNum_(user, 'pay.loan_max_instalments', 24)) throw new DtError('invalid', 'invalid', [{ field: 'instalments', message: 'Check the instalments' }]);
    ch.status = 'sanctioned'; ch.approver_ids = ''; ch.sanctioned = amt; ch.instalments = n; ch.instalment_amount = Math.ceil(amt / n);
  }
  Tx.run('loan_decide', user, function (tx) {
    tx.update('hr.employee_account', a.id, ch, p.version);
    if (ch.status === 'rejected') dtNotifyEmp_(tx, a.employee_id, 'Your request (' + a.purpose + ') was turned down: ' + note, 'my_pay');
    else if (next) next.ids.forEach(function (id) { dtNotify_(tx, id, dtEmpName_(emp) + ' asks for ₹' + a.principal + ' (' + a.purpose + '). Please decide.', 'my_pay'); });
    else {
      dtNotifyEmp_(tx, a.employee_id, 'Your request (' + a.purpose + ') is sanctioned: ₹' + ch.sanctioned + ' in ' + ch.instalments + ' instalment(s). Accounts will pay it out.', 'my_pay');
      dtUsersWith_(user, 'hr.employee_account.pay').forEach(function (u) { dtNotify_(tx, u.id, 'Pay out ₹' + ch.sanctioned + ' to ' + dtEmpName_(emp) + ' (' + a.purpose + ').', 'my_pay'); });
    }
  });
  return apiLoanList_({}, user);
}
function dtLoanSchedule_(tx, a, empId, amount, n, first) {
  var each = Math.ceil(amount / n), left = amount;
  for (var i = 1; i <= n && left > 0; i++) {
    var amt = i === n ? left : Math.min(each, left);
    tx.insert('hr.recovery_instalment', { employee_account_id: a.id, employee_id: empId, instalment_no: i, period: dtPeriodAdd_(first, i - 1), amount: dtR2_(amt), deducted: 0, payslip_id: '', status: 'scheduled', note: '' });
    left = dtR2_(left - amt);
  }
}
/** loan.pay {id, bankId, date, ref, firstPeriod?}: Accounts pays out a sanctioned loan or advance; the schedule starts. */
function apiLoanPay_(p, user) {
  var a = Store.get('hr.employee_account', p.id); if (!a || a.status !== 'sanctioned') throw new DtError('invalid', 'Only a sanctioned request can be paid out');
  var emp = Store.get('mdm.employee', a.employee_id), me = dtEmpOf_(user), bank = Store.get('mdm.bank_account', p.bankId), date = dtDateIn_(p.date), ref = String(p.ref || '').trim(), errs = [];
  if (me && me.id === a.employee_id) throw new DtError('no_access', 'Someone else must pay out your own loan');
  if (!bank) errs.push({ field: 'bankId', message: 'Pick the bank account' });
  if (!date || date === 'bad') errs.push({ field: 'date', message: 'Pick the date paid' });
  if (!ref) errs.push({ field: 'ref', message: 'Give the bank reference' });
  var first = p.firstPeriod && dtPeriodOk_(p.firstPeriod) ? String(p.firstPeriod) : (date && date !== 'bad' ? dtPeriodAdd_(dtYmd_(date).slice(0, 7), 1) : '');
  if (first && Store.find('hr.payroll_run', function (r) { return String(r.period) === first && ['posted', 'paid'].indexOf(r.status) >= 0; }).length) errs.push({ field: 'firstPeriod', message: 'The payroll of that month is posted: start later' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var amt = dtNum_(a.sanctioned);
  Tx.run('loan_pay', user, function (tx) {
    var je = Ledger.post(tx, user, { date: date, voucherType: 'payment', module: 'payroll', sourceTable: 'hr.employee_account', sourceId: a.id, narration: String(a.kind).replace('_', ' ') + ' to ' + emp.employee_code + ': ' + a.purpose + ' ' + ref,
      lines: [{ ledger_id: Ledger.setting(user, 'ledger.employee_advances'), debit: amt, employee_id: emp.id, line_narration: a.purpose }, { ledger_id: bank.ledger_id, credit: amt, line_narration: ref }] });
    tx.update('hr.employee_account', a.id, { status: 'running', paid_on: date, journal_entry_id: je.id, first_period: first }, p.version);
    dtLoanSchedule_(tx, a, emp.id, amt, dtNum_(a.instalments), first);
    dtNotifyEmp_(tx, emp.id, '₹' + amt + ' (' + a.purpose + ') was paid to you. Instalments start with the salary of ' + dtPeriodName_(first) + '.', 'my_pay');
  });
  return apiLoanList_({}, user);
}
/** loan.recover {employeeId, purpose, amount, instalments, firstPeriod}: a recovery the company imposes after its own process (uniform, damage). */
function apiLoanRecover_(p, user) {
  var emp = Store.get('mdm.employee', p.employeeId), me = dtEmpOf_(user), errs = [], amt = dtR2_(Number(p.amount)), n = Math.round(Number(p.instalments)), purpose = String(p.purpose || '').trim();
  if (!emp || !dtActiveEmp_(emp)) throw new DtError('not_found', 'Not found');
  if (me && me.id === emp.id) throw new DtError('no_access', 'Not for your own record');
  if (!purpose) errs.push({ field: 'purpose', message: 'Say what is recovered and why' });
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'An amount above 0' });
  if (!(n >= 1) || n > dtPayNum_(user, 'pay.loan_max_instalments', 24)) errs.push({ field: 'instalments', message: 'Check the instalments' });
  var first = p.firstPeriod && dtPeriodOk_(p.firstPeriod) ? String(p.firstPeriod) : dtPeriodAdd_(dtIstYmd_(dtAttNow_()).slice(0, 7), 0);
  if (Store.find('hr.payroll_run', function (r) { return String(r.period) === first && ['posted', 'paid'].indexOf(r.status) >= 0; }).length) errs.push({ field: 'firstPeriod', message: 'The payroll of that month is posted: start later' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('loan_recover', user, function (tx) {
    var a = tx.insert('hr.employee_account', { employee_id: emp.id, kind: 'recovery', purpose: purpose, principal: amt, sanctioned: amt, instalments: n, instalment_amount: Math.ceil(amt / n), first_period: first, recovered: 0, waived: 0,
      raised_by: user.id, route: '', stage: 0, approver_ids: '', history: JSON.stringify([{ by: user.id, name: user.name || '', at: new Date().toISOString(), decision: 'impose', note: purpose }]), status: 'running' });
    dtLoanSchedule_(tx, a, emp.id, amt, n, first);
    dtNotifyEmp_(tx, emp.id, '₹' + amt + ' will be recovered from your salary in ' + n + ' instalment(s) from ' + dtPeriodName_(first) + ': ' + purpose, 'my_pay');
  });
  return apiLoanList_({ all: true }, user);
}
/** loan.skip {instalmentId, note}: this month's instalment is skipped and added after the last one. */
function apiLoanSkip_(p, user) {
  var i = Store.get('hr.recovery_instalment', p.instalmentId), note = String(p.note || '').trim();
  if (!i || i.status !== 'scheduled') throw new DtError('invalid', 'Only a scheduled instalment can be skipped');
  if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  if (Store.find('hr.payroll_run', function (r) { return String(r.period) === String(i.period) && ['posted', 'paid'].indexOf(r.status) >= 0; }).length) throw new DtError('invalid', 'That month is posted');
  Tx.run('loan_skip', user, function (tx) {
    tx.update('hr.recovery_instalment', i.id, { status: 'skipped', note: note });
    dtPayCarryInstalment_(tx, i.employee_account_id, i.employee_id, dtNum_(i.amount), String(i.period));
    dtNotifyEmp_(tx, i.employee_id, 'Your instalment of ' + dtPeriodName_(String(i.period)) + ' is skipped (' + note + '); it is added at the end.', 'my_pay');
  });
  return apiLoanList_({ all: true }, user);
}
/** loan.waive {id, amount, note}: the top waives what is owed; scheduled instalments are dropped from the end. Money lent is written off to salaries. */
function apiLoanWaive_(p, user) {
  var a = Store.get('hr.employee_account', p.id), note = String(p.note || '').trim(); if (!a || a.status !== 'running') throw new DtError('invalid', 'Only a loan being recovered can be waived');
  var me = dtEmpOf_(user); if (me && me.id === a.employee_id) throw new DtError('no_access', 'Not for your own loan');
  var owed = dtLoanOutstanding_(a), amt = dtR2_(Number(p.amount)), pendSched = 0;
  Store.find('hr.recovery_instalment', function (i) { return i.employee_account_id === a.id && i.status === 'scheduled'; }).forEach(function (i) { pendSched += dtNum_(i.amount); });
  if (!(amt > 0) || amt > owed) throw new DtError('invalid', 'invalid', [{ field: 'amount', message: 'Up to ₹' + owed }]);
  if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Give the reason' }]);
  Tx.run('loan_waive', user, function (tx) {
    if (a.kind !== 'recovery') Ledger.post(tx, user, { date: dtDay_(), voucherType: 'journal', module: 'payroll', sourceTable: 'hr.employee_account.waive', sourceId: a.id + ':' + Date.now(), narration: 'Waived: ' + a.purpose + ' — ' + note,
      lines: [{ ledger_id: Ledger.setting(user, 'ledger.salaries'), debit: amt, employee_id: a.employee_id }, { ledger_id: Ledger.setting(user, 'ledger.employee_advances'), credit: amt, employee_id: a.employee_id }] });
    var left = amt;
    Store.find('hr.recovery_instalment', function (i) { return i.employee_account_id === a.id && i.status === 'scheduled'; }).sort(function (x, y) { return dtNum_(y.instalment_no) - dtNum_(x.instalment_no); }).forEach(function (i) {
      if (left <= 0) return;
      var amtI = dtNum_(i.amount);
      if (amtI <= left) { tx.update('hr.recovery_instalment', i.id, { status: 'waived', note: note }); left = dtR2_(left - amtI); }
      else { tx.update('hr.recovery_instalment', i.id, { amount: dtR2_(amtI - left), note: 'Part waived: ' + note }); left = 0; }
    });
    var waived = dtR2_(dtNum_(a.waived) + amt), ch = { waived: waived }; if (dtR2_(owed - amt) <= 0) ch.status = 'closed';
    tx.update('hr.employee_account', a.id, ch, p.version);
    tx.log('hr.employee_account', a.id, 'adjust', 'Waived ₹' + amt + ': ' + note);
    dtNotifyEmp_(tx, a.employee_id, '₹' + amt + ' of ' + a.purpose + ' was waived.', 'my_pay');
  });
  return apiLoanList_({ all: true }, user);
}

/* ---------------------------------------------------------------- overtime */
function dtOtQuarter_(ymd) { var m = Number(ymd.slice(5, 7)); return ymd.slice(0, 4) + '-Q' + Math.ceil(m / 3); }
function dtOtScope_(user) {
  var me = dtEmpOf_(user);
  if (user.can('hr.overtime_record.create') || user.can('hr.overtime_record.countersign')) return Store.find('mdm.employee', function (e) { return dtActiveEmp_(e) && (!me || e.id !== me.id); });
  if (!me) return [];
  return Store.find('mdm.employee', function (e) { return dtActiveEmp_(e) && e.id !== me.id && dtLineManagers_(e).some(function (m) { return m.id === me.id; }); });
}
function dtOtOut_(o) {
  var e = Store.get('mdm.employee', o.employee_id) || {}, by = Store.get('mdm.user', o.recorded_by) || {}, dec = o.decided_by ? Store.get('mdm.user', o.decided_by) : null;
  return { id: o.id, version: o.version, employeeId: o.employee_id, employee: dtEmpName_(e), code: e.employee_code || '', date: dtYmd_(o.ot_date), hours: dtNum_(o.hours), note: o.note || '', status: o.status,
    recordedBy: by.display_name || '', decidedBy: dec ? dec.display_name : '', paid: !!o.payslip_id, mine: o.recorded_by };
}
/** ot.list {month}: the people I record overtime for, the attendance overtime of the month not yet recorded, and the records. */
function apiOtList_(p, user) {
  var month = dtPeriodOk_(p.month) ? String(p.month) : dtIstYmd_(dtAttNow_()).slice(0, 7), scope = dtOtScope_(user), ids = {}; scope.forEach(function (e) { ids[e.id] = true; });
  var me = dtEmpOf_(user), recs = Store.find('hr.overtime_record', function (o) { return String(dtYmd_(o.ot_date)).slice(0, 7) === month && o.status !== 'cancelled' && (ids[o.employee_id] || (me && o.employee_id === me.id)); });
  var have = {}; recs.forEach(function (o) { have[o.employee_id + '|' + dtYmd_(o.ot_date)] = true; });
  var fromAtt = Store.find('hr.attendance', function (a) { return dtAttActive_(a) && ids[a.employee_id] && dtNum_(a.overtime_minutes) >= 30 && String(dtYmd_(a.attendance_date)).slice(0, 7) === month && !have[a.employee_id + '|' + dtYmd_(a.attendance_date)]; })
    .map(function (a) { var e = Store.get('mdm.employee', a.employee_id) || {}; return { attendanceId: a.id, employeeId: a.employee_id, employee: dtEmpName_(e), code: e.employee_code, date: dtYmd_(a.attendance_date), hours: Math.round(dtNum_(a.overtime_minutes) / 30) / 2 }; });
  return { month: month, people: scope.map(function (e) { return { id: e.id, name: dtEmpName_(e), code: e.employee_code }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }),
    fromAttendance: fromAtt, records: recs.sort(function (a, b) { return dtYmd_(a.ot_date) < dtYmd_(b.ot_date) ? -1 : 1; }).map(dtOtOut_),
    waiting: user.can('hr.overtime_record.countersign') ? Store.find('hr.overtime_record', function (o) { return o.status === 'pending' && o.recorded_by !== user.id && (!me || o.employee_id !== me.id); }).map(dtOtOut_) : [],
    can: { countersign: user.can('hr.overtime_record.countersign'), record: scope.length > 0 } };
}
/** ot.save {employeeId, date, hours, note, attendanceId?}: approved hours for a day; above the rule's hours it waits for HR's countersignature. */
function apiOtSave_(p, user) {
  var emp = Store.get('mdm.employee', p.employeeId), errs = [], date = dtDateIn_(p.date), hours = Math.round(Number(p.hours) * 4) / 4;
  if (!emp || !dtOtScope_(user).some(function (e) { return e.id === emp.id; })) throw new DtError('no_access', 'You do not record overtime for this person');
  if (!date || date === 'bad') errs.push({ field: 'date', message: 'Pick the day' }); else date = dtYmd_(date);
  if (date && date > dtIstYmd_(dtAttNow_())) errs.push({ field: 'date', message: 'Overtime is recorded after it is worked' });
  if (!(hours > 0) || hours > 12) errs.push({ field: 'hours', message: 'Hours between 0.25 and 12' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (Store.find('hr.payroll_run', function (r) { return String(r.period) === date.slice(0, 7) && ['posted', 'paid'].indexOf(r.status) >= 0; }).length) throw new DtError('invalid', 'The payroll of that month is posted');
  var rule = dtWorkRule_(emp) || {}, q = dtOtQuarter_(date), cap = dtNum_(rule.ot_quarterly_cap_hours), old = Store.find('hr.overtime_record', function (o) { return o.employee_id === emp.id && dtYmd_(o.ot_date) === date; })[0];
  if (old && old.payslip_id) throw new DtError('invalid', 'Already paid');
  var inQ = 0; Store.find('hr.overtime_record', function (o) { return o.employee_id === emp.id && o.quarter === q && (o.status === 'approved' || o.status === 'pending') && (!old || o.id !== old.id); }).forEach(function (o) { inQ += dtNum_(o.hours); });
  if (cap && inQ + hours > cap) throw new DtError('invalid', 'invalid', [{ field: 'hours', message: 'That would make ' + (inQ + hours) + ' hours this quarter; the limit is ' + cap }]);
  var above = dtNum_(rule.ot_countersign_above_hours), needs = above > 0 && hours > above && !user.can('hr.overtime_record.countersign');
  var vals = { employee_id: emp.id, ot_date: dtYmdDate_(date), attendance_id: p.attendanceId || '', hours: hours, quarter: q, note: String(p.note || '').trim(), recorded_by: user.id,
    status: needs ? 'pending' : 'approved', decided_by: needs ? '' : user.id, decided_at: needs ? '' : new Date(), payslip_id: '' };
  Tx.run('overtime_save', user, function (tx) {
    if (old) tx.update('hr.overtime_record', old.id, vals); else tx.insert('hr.overtime_record', vals);
    if (needs) dtUsersWith_(user, 'hr.overtime_record.countersign').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, hours + ' h of overtime for ' + dtEmpName_(emp) + ' on ' + date + ' need your countersignature.', 'overtime'); });
  });
  return apiOtList_({ month: date.slice(0, 7) }, user);
}
function apiOtDecide_(p, user) {
  var o = Store.get('hr.overtime_record', p.id); if (!o || o.status !== 'pending') throw new DtError('not_found', 'Nothing waiting');
  var me = dtEmpOf_(user), note = String(p.note || '').trim();
  if (o.recorded_by === user.id || (me && me.id === o.employee_id)) throw new DtError('no_access', 'Someone else must countersign');
  if (p.decision !== 'approve' && p.decision !== 'reject') throw new DtError('invalid', 'Approve or turn down');
  if (p.decision === 'reject' && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]);
  Tx.run('overtime_decide', user, function (tx) {
    tx.update('hr.overtime_record', o.id, { status: p.decision === 'approve' ? 'approved' : 'rejected', decided_by: user.id, decided_at: new Date(), note: note ? (o.note ? o.note + ' — ' : '') + note : o.note }, p.version);
    dtNotify_(tx, o.recorded_by, 'Overtime of ' + dtEmpName_(Store.get('mdm.employee', o.employee_id)) + ' on ' + dtYmd_(o.ot_date) + (p.decision === 'approve' ? ' countersigned.' : ' turned down: ' + note), 'overtime');
  });
  return apiOtList_({ month: String(dtYmd_(o.ot_date)).slice(0, 7) }, user);
}
function apiOtCancel_(p, user) {
  var o = Store.get('hr.overtime_record', p.id); if (!o || o.status === 'cancelled') throw new DtError('not_found', 'Not found');
  if (o.payslip_id) throw new DtError('invalid', 'Already paid');
  if (o.recorded_by !== user.id && !user.can('hr.overtime_record.countersign')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('overtime_cancel', user, function (tx) { tx.update('hr.overtime_record', o.id, { status: 'cancelled' }, p.version); });
  return apiOtList_({ month: String(dtYmd_(o.ot_date)).slice(0, 7) }, user);
}

/* ---------------------------------------------------------------- canteen and facilities */
function dtFacOut_(f) { return { id: f.id, version: f.version, facility: f.facility, plan: f.plan || '', rate: dtNum_(f.rate), basis: f.rate_basis, from: dtYmd_(f.from_date), to: dtYmd_(f.to_date), status: f.status }; }
function apiFacList_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId); if (!e) throw new DtError('not_found', 'Not found');
  return { rows: Store.find('hr.facility_subscription', function (f) { return f.employee_id === e.id; }).sort(function (a, b) { return dtYmd_(a.from_date) < dtYmd_(b.from_date) ? 1 : -1; }).map(dtFacOut_),
    can: { edit: user.can('hr.facility_subscription.create') || user.can('hr.facility_subscription.edit') } };
}
/** fac.save {employeeId, facility, plan, rate, basis, from}: a new plan; the person's current plan for that facility ends the day before. */
function apiFacSave_(p, user) {
  var e = Store.get('mdm.employee', p.employeeId), errs = [], from = dtDateIn_(p.from), rate = dtR2_(Number(p.rate));
  if (!e) throw new DtError('not_found', 'Not found');
  if (['canteen', 'transport', 'accommodation', 'other'].indexOf(p.facility) < 0) errs.push({ field: 'facility', message: 'Pick the facility' });
  if (['per_day_present', 'per_month'].indexOf(p.basis) < 0) errs.push({ field: 'basis', message: 'Per day present or per month' });
  if (!(rate >= 0)) errs.push({ field: 'rate', message: 'A rate of 0 or more' });
  if (!from || from === 'bad') errs.push({ field: 'from', message: 'Pick the start date' }); else from = dtYmd_(from);
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (Store.find('hr.payroll_run', function (r) { return String(r.period) >= from.slice(0, 7) && ['posted', 'paid'].indexOf(r.status) >= 0; }).length) throw new DtError('invalid', 'invalid', [{ field: 'from', message: 'A month already posted: start later' }]);
  Tx.run('facility_save', user, function (tx) {
    Store.find('hr.facility_subscription', function (f) { return f.employee_id === e.id && f.facility === p.facility && f.status === 'active' && (!f.to_date || dtYmd_(f.to_date) >= from); }).forEach(function (f) {
      if (dtYmd_(f.from_date) >= from) tx.update('hr.facility_subscription', f.id, { status: 'ended', to_date: dtYmdDate_(dtYmd_(f.from_date)) });
      else tx.update('hr.facility_subscription', f.id, { status: 'ended', to_date: dtYmdDate_(dtYmdAdd_(from, -1)) });
    });
    if (p.plan !== 'none') tx.insert('hr.facility_subscription', { employee_id: e.id, facility: p.facility, plan: String(p.plan || '').trim(), rate: rate, rate_basis: p.basis, from_date: dtYmdDate_(from), to_date: '', set_by: user.id, status: 'active' });
  });
  return apiFacList_({ employeeId: e.id }, user);
}
function apiFacEnd_(p, user) {
  var f = Store.get('hr.facility_subscription', p.id), to = dtDateIn_(p.to); if (!f || f.status !== 'active') throw new DtError('not_found', 'Not found');
  if (!to || to === 'bad' || dtYmd_(to) < dtYmd_(f.from_date)) throw new DtError('invalid', 'invalid', [{ field: 'to', message: 'Pick the last day' }]);
  Tx.run('facility_end', user, function (tx) { tx.update('hr.facility_subscription', f.id, { status: 'ended', to_date: to }, p.version); });
  return apiFacList_({ employeeId: f.employee_id }, user);
}

/* ---------------------------------------------------------------- suspension */
function apiEmpSuspend_(p, user) {
  var e = Store.get('mdm.employee', p.id), from = dtDateIn_(p.from), reason = String(p.reason || '').trim(), errs = [];
  if (!e || !dtActiveEmp_(e)) throw new DtError('not_found', 'Not found');
  var me = dtEmpOf_(user); if (me && me.id === e.id) throw new DtError('no_access', 'Not for your own record');
  if (e.status === 'suspended') throw new DtError('invalid', 'Already suspended');
  if (!from || from === 'bad') errs.push({ field: 'from', message: 'Pick the date' });
  if (!reason) errs.push({ field: 'reason', message: 'Give the reason' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('employee_suspend', user, function (tx) {
    tx.update('mdm.employee', e.id, { status: 'suspended', suspended_from: from, suspended_to: '', suspension_reason: reason }, p.version);
    tx.log('mdm.employee', e.id, 'hold', 'Suspended from ' + dtYmd_(from) + ': ' + reason);
    dtUsersWith_(user, 'hr.payroll_run.create').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, dtEmpName_(e) + ' is suspended from ' + dtYmd_(from) + '; payroll pays subsistence allowance.', 'payroll'); });
  });
  return { id: e.id, status: 'suspended' };
}
function apiEmpReinstate_(p, user) {
  var e = Store.get('mdm.employee', p.id), to = dtDateIn_(p.date), note = String(p.note || '').trim();
  if (!e || e.status !== 'suspended') throw new DtError('invalid', 'Not suspended');
  if (!to || to === 'bad' || dtYmd_(to) < dtYmd_(e.suspended_from)) throw new DtError('invalid', 'invalid', [{ field: 'date', message: 'Pick the day the person is back' }]);
  if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Record the outcome' }]);
  Tx.run('employee_reinstate', user, function (tx) {
    tx.update('mdm.employee', e.id, { status: 'active', suspended_to: dtYmdDate_(dtYmdAdd_(dtYmd_(to), -1)) }, p.version);
    tx.log('mdm.employee', e.id, 'release', 'Suspension ended; back from ' + dtYmd_(to) + ': ' + note);
  });
  return { id: e.id, status: 'active' };
}
