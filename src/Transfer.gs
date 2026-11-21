/**
 * Drop 8.6.2 (design work/drop86/design.md, 8.6.2): a person moves from one group company kept in this DigiTrans to another.
 *
 * In the company they leave (A): HR raises a separation of kind transfer (exit.raise) naming the company they join (B) and what moves
 * with them: continuous service for gratuity (on unless HR unticks it), leave balances, loans and recoveries still owed. HR approves the
 * last working day as for any separation; there is no notice to serve. The record ends as transferred, the roles in A end on the last
 * day, the sign-in carries on. The full and final settlement in A pays the salary to the last day and what does not move; when it is
 * posted A books its half: the gratuity earned in A is owed to B (Dr gratuity / Cr due to group companies) and the loans and advances
 * still owed become due from B (Dr due from group companies / Cr loans to employees); the leave moved leaves A's leave ledger.
 *
 * In the company they join (B): HR sees the person under Employees › Joining from a group company and completes the joining on the
 * employee form, filled from the record in A (employees.save with transferFrom). The record in B keeps a link to the one in A
 * (previous_employee_id), continuous service for gratuity from A's (service_from), and the same identity, bank and statutory numbers;
 * the person's sign-in now points to the record in B and gets B's roles (Employee and the designation's default). Once A has posted its
 * settlement, B takes over (at the joining, the Take over button, or the nightly job): the leave days into B's leave ledger, new loan
 * accounts with their instalments, and its half of the books (loans: Dr loans to employees / Cr due to group companies; gratuity:
 * Dr due from group companies / Cr gratuity payable). When the person later leaves B, the gratuity taken over is paid from that
 * provision first.
 */
var TRANSFER_ACTIONS = {
  'transfers.incoming': { fn: function (p, u) { return apiTrIncoming_(p, u); }, p: 'mdm.employee.create' },
  'transfers.prefill': { fn: function (p, u) { return apiTrPrefill_(p, u); }, p: 'mdm.employee.create' },
  'transfers.takeOver': { fn: function (p, u) { return apiTrTakeOver_(p, u); }, p: 'mdm.employee.create' }
};

/** The other group companies in this DigiTrans (for the transfer form). */
function dtTrCompanies_(user) {
  return Store.all('mdm.company').filter(function (c) { return c.id !== user.companyId && !c.deleted_at; }).map(function (c) { return { id: c.id, name: dtCoName_(c) }; });
}
/** A separation of any company (transfers are read from the company the person joins). */
function dtTrSep_(id) { return Store.acrossCompanies(function () { return Store.get('hr.separation', id); }); }
function dtTrEmp_(id) { return id ? Store.acrossCompanies(function () { return Store.get('mdm.employee', id); }) : null; }
/** Change a row kept in another group company (the separation, from the company the person joins). */
function dtTrUpdateAcross_(tx, full, id, ch) { Store.acrossCompanies(function () { tx.update(full, id, ch); }); }
/** Notices to the holders of a right in another company: written as that company's, so they see them there. */
function dtTrNotifyIn_(tx, coId, perm, body, link) {
  var was = Store._co; Store.scope(coId);
  try {
    var co = Store.get('mdm.company', coId), seen = {};
    Store.all('mdm.user').forEach(function (u) {
      if (seen[u.id] || u.status !== 'active' || dtBool_(u.is_protected)) return;
      var c = Auth.context(u, co, ''); if (!c.can(perm)) return;
      seen[u.id] = 1; tx.insert('wf.notification', { company_id: coId, recipient_kind: 'user', recipient_id: u.id, channel: 'in_app', template: 'notice', body: body, link: link || 'employees', delivery_status: 'sent', sent_at: new Date() });
    });
  } finally { Store.scope(was); }
}
/** Gratuity earned in A up to the last day (whether or not the five years are reached): it moves with the person. */
function dtTrGratuityEarned_(user, e, lastY) {
  var svc = dtExitService_(dtYmd_(e.service_from || e.join_date), lastY), w = dtExitWages_(e.id, lastY);
  return { years: svc.counted, wages: w.wages, amount: dtR0_(15 * w.wages / 26 * svc.counted), service: svc };
}

/* ---------------------------------------------------------------- the company the person joins */
function dtTrOut_(s) {
  var e = dtTrEmp_(s.employee_id) || {}, from = Store.acrossCompanies(function () { return Store.get('mdm.company', s.company_id); }) || {};
  var last = dtYmd_(s.approved_last_day || s.proposed_last_day), carried = dtPayJson_(s.carried, null);
  return { id: s.id, employee: dtEmpName_(e), code: e.employee_code || '', from: dtCoName_(from), lastDay: last, joinsOn: last ? dtYmdAdd_(last, 1) : '', status: s.status,
    carryService: dtBool_(s.carry_service), carryLeave: dtBool_(s.carry_leave), carryLoans: dtBool_(s.carry_loans), joinedId: s.joined_employee_id || '',
    carried: carried, settled: !!carried, takenOver: s.taken_over_at || '' };
}
/** transfers.incoming: people joining this company from a group company (approved, not yet joined) and those joined with balances to take over. */
function apiTrIncoming_(p, user) {
  var rows = Store.acrossCompanies(function () { return Store.find('hr.separation', function (s) { return s.kind === 'transfer' && s.to_company_id === user.companyId && ['approved', 'settled'].indexOf(s.status) >= 0; }); });
  return { rows: rows.filter(function (s) { return !s.joined_employee_id || !s.taken_over_at; }).map(dtTrOut_) };
}
/** transfers.prefill {id}: the employee form filled from the person's record in the company they leave (sealed numbers stay masked). */
function apiTrPrefill_(p, user) {
  var s = dtTrSep_(p.id); if (!s || s.kind !== 'transfer' || s.to_company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (s.joined_employee_id) throw new DtError('invalid', 'Already joined');
  var e = dtTrEmp_(s.employee_id), last = dtYmd_(s.approved_last_day || s.proposed_last_day);
  return { transfer: dtTrOut_(s), prefill: { first: e.first_name, last: e.last_name || '', displayName: e.display_name || '', type: e.employment_type, joined: dtYmdAdd_(last, 1), noticeDays: e.notice_period_days === '' ? '' : dtNum_(e.notice_period_days),
    phone: e.phone || '', workEmail: e.work_email || '', personalEmail: e.personal_email || '', gender: e.gender || '', blood: e.blood_group || '', marital: e.marital_status || '',
    address: { country_code: e.country_code || 'IN', address_line1: e.address_line1 || '', address_line2: e.address_line2 || '', city: e.city || '', district: e.district || '', state_code: e.state_code || '', region: e.region || '', pin_code: e.pin_code || '' },
    emergency: { name: e.emergency_name || '', relation: e.emergency_relation || '', phone: e.emergency_phone || '' }, uan: e.uan || '', esic: e.esic_no || '', ifsc: e.bank_ifsc || '',
    pan: dtMask_('pan', e.pan_last4), aadhaar: dtMask_('aadhaar', e.aadhaar_last4), bank: dtMask_('bank', e.bank_last4), dob: '' } };
}
/**
 * employees.save with transferFrom: checks before the save (the joining day is after the last day in the other company) and the
 * fields the form cannot send (sealed numbers, date of birth, bank check) taken from the record there.
 */
function dtTrJoinCheck_(p, user) {
  var s = dtTrSep_(p.transferFrom);
  if (!s || s.kind !== 'transfer' || s.to_company_id !== user.companyId || ['approved', 'settled'].indexOf(s.status) < 0) throw new DtError('not_found', 'Not found');
  if (s.joined_employee_id) throw new DtError('invalid', 'Already joined');
  var from = dtTrEmp_(s.employee_id), last = dtYmd_(s.approved_last_day), j = dtDateIn_(p.joined);
  if (j && j !== 'bad' && dtYmd_(j) <= last) throw new DtError('invalid', 'invalid', [{ field: 'join_date', message: 'After the last day there (' + dtFmt_(last) + ')' }]);
  return { sep: s, from: from };
}
/** The fields copied from the record in the other company into the new one (inside the save). */
function dtTrJoinRow_(row, t) {
  var a = t.from;
  ['pan', 'pan_last4', 'aadhaar', 'aadhaar_last4', 'bank_account_no', 'bank_last4', 'date_of_birth'].forEach(function (k) { if (!row[k] && a[k]) row[k] = a[k]; });
  if (row.bank_account_no === a.bank_account_no && (row.bank_ifsc || '') === (a.bank_ifsc || '') && a.bank_verified_by) { row.bank_verified_by = a.bank_verified_by; row.bank_verified_on = a.bank_verified_on; }
  ['uan', 'esic_no'].forEach(function (k) { if (!row[k] && a[k]) row[k] = a[k]; });
  row.previous_employee_id = a.id;
  row.service_from = dtBool_(t.sep.carry_service) ? (a.service_from || a.join_date) : '';
  return row;
}
/** After the new record is written: the same sign-in now works here with this company's roles; the separation knows the new record. */
function dtTrJoined_(tx, user, t, emp, pos) {
  var u = Store.acrossCompanies(function () { return Store.find('mdm.user', function (x) { return x.employee_id === t.from.id; })[0]; });
  if (u && !dtBool_(u.is_protected)) {
    tx.update('mdm.user', u.id, { employee_id: emp.id, status: 'active' });
    var roles = {}; Store.all('mdm.role').forEach(function (r) { roles[r.code] = r; });
    var des = pos ? Store.get('mdm.designation', pos.designation_id) : null, give = ['STAFF'];
    var def = des && des.default_role_id ? Store.get('mdm.role', des.default_role_id) : null;
    if (def && ['DT_SUPER', 'CLIENT_SUPER'].indexOf(def.code) < 0) give.push(def.code);
    var have = {}; Store.find('mdm.user_role', function (r) { return r.user_id === u.id && dtRoleCurrent_(r, new Date()); }).forEach(function (r) { have[r.role_id] = true; });
    give.forEach(function (c) { if (roles[c] && !have[roles[c].id]) tx.insert('mdm.user_role', { user_id: u.id, role_id: roles[c].id, branch_id: '', valid_from: dtYmdDate_(dtYmd_(emp.join_date)) }); });
    tx.log('mdm.employee', emp.id, 'update', 'Joined from a group company with the same sign-in (' + u.login + '); roles ' + give.join(', '));
  }
  var s = t.sep;
  dtTrUpdateAcross_(tx, 'hr.separation', s.id, { joined_employee_id: emp.id, history: dtSepHistory_(s, 'joined', user, 'Joined ' + user.companyName + ' as ' + emp.employee_code) });
  if (dtPayJson_(s.carried, null)) dtTrTakeOverIn_(tx, user, s, emp);
}
/** transfers.takeOver {id}: take over the leave, loans and gratuity once the other company has posted its settlement. */
function apiTrTakeOver_(p, user) {
  var s = dtTrSep_(p.id); if (!s || s.kind !== 'transfer' || s.to_company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (!s.joined_employee_id) throw new DtError('invalid', 'Complete the joining first');
  if (s.taken_over_at) throw new DtError('invalid', 'Already taken over');
  if (!dtPayJson_(s.carried, null)) throw new DtError('invalid', 'The other company has not posted the settlement yet');
  var emp = Store.get('mdm.employee', s.joined_employee_id);
  Tx.run('transfer_take_over', user, function (tx) { dtTrTakeOverIn_(tx, user, s, emp); });
  return apiTrIncoming_({}, user);
}
/** What moves arrives here: leave days, loan accounts with their instalments, and this company's half of the books. */
function dtTrTakeOverIn_(tx, user, s, emp) {
  var c = dtPayJson_(s.carried, {}), from = Store.acrossCompanies(function () { return Store.get('mdm.company', s.company_id); }) || {}, fromName = dtCoName_(from);
  var joinY = dtYmd_(emp.join_date), lines = [], date = dtYmdDate_(joinY > dtExitToday_() ? dtExitToday_() : joinY);
  // leave: by the leave type's code, into the leave year of the joining day
  if (typeof dtLeaveTypes_ === 'function') {
    var types = {}; dtLeaveTypes_().forEach(function (t) { types[t.code] = t; });
    (c.leave || []).forEach(function (l) {
      var t = types[l.code]; if (!t || !(l.days > 0)) return;
      tx.insert('hr.leave_ledger', { employee_id: emp.id, leave_type_id: t.id, leave_year: dtLeaveYear_(joinY, user), entry_date: dtYmdDate_(joinY), kind: 'transfer_in', days: l.days, period: 'transfer:' + String(s.id).slice(0, 18), request_id: '', note: 'Brought from ' + fromName, by_user: user.id });
    });
  }
  // loans, advances and recoveries: a new account each, recovered from the first month here
  var adv = 0, first = joinY.slice(0, 7);
  if (Store.find('hr.payroll_run', function (r) { return String(r.period) === first && r.run_kind === 'regular' && ['posted', 'paid'].indexOf(r.status) >= 0; }).length) first = dtPeriodAdd_(first, 1);
  (c.loans || []).forEach(function (l) {
    if (!(l.amount > 0)) return;
    var n = Math.max(1, Math.ceil(l.amount / (l.instalment || l.amount)));
    var a = tx.insert('hr.employee_account', { employee_id: emp.id, kind: l.kind, purpose: l.purpose + ' (from ' + fromName + ')', principal: l.amount, sanctioned: l.amount, instalments: n, instalment_amount: dtR2_(Math.min(l.instalment || l.amount, l.amount)),
      first_period: first, recovered: 0, waived: 0, raised_by: user.id, route: '', stage: '', approver_ids: '[]', history: JSON.stringify([{ step: 'transfer_in', by: user.name, at: new Date().toISOString(), note: 'Brought from ' + fromName }]), paid_on: date, status: 'running' });
    dtLoanSchedule_(tx, a, emp.id, l.amount, n, first);
    if (l.kind !== 'recovery') adv += l.amount;
  });
  if (adv) lines.push({ ledger_id: Ledger.setting(user, 'ledger.employee_advances'), debit: adv, employee_id: emp.id, line_narration: 'Loans and advances brought from ' + fromName }, { ledger_id: Ledger.setting(user, 'ledger.group_payable'), credit: adv, line_narration: 'Owed to ' + fromName });
  var g = c.gratuity && c.gratuity.amount > 0 ? c.gratuity.amount : 0;
  if (g) lines.push({ ledger_id: Ledger.setting(user, 'ledger.group_receivable'), debit: g, line_narration: 'Gratuity earned in ' + fromName }, { ledger_id: Ledger.setting(user, 'ledger.gratuity_provision'), credit: g, employee_id: emp.id, line_narration: 'Gratuity taken over: ' + dtEmpName_(emp) });
  if (lines.length) Ledger.post(tx, user, { date: date, voucherType: 'journal', module: 'payroll', sourceTable: 'hr.separation.transfer_in', sourceId: s.id, narration: 'Transfer of ' + dtEmpName_(emp) + ' from ' + fromName, lines: lines });
  dtTrUpdateAcross_(tx, 'hr.separation', s.id, { taken_over_at: new Date() });
  tx.log('mdm.employee', emp.id, 'update', 'Taken over from ' + fromName + ': ' + [(c.leave || []).map(function (l) { return l.days + ' ' + l.name; }).join(', '), (c.loans || []).length ? (c.loans || []).length + ' loan(s) ₹' + (c.loans || []).reduce(function (x, l) { return x + l.amount; }, 0) : '', g ? 'gratuity ₹' + g : ''].filter(Boolean).join('; '));
}
/** Nightly, per company: take over transfers whose other company has posted the settlement since. */
function dtTrNightly_(user) {
  var due = Store.acrossCompanies(function () { return Store.find('hr.separation', function (s) { return s.kind === 'transfer' && s.to_company_id === user.companyId && s.joined_employee_id && s.carried && !s.taken_over_at; }); });
  var n = 0;
  due.forEach(function (s) { var emp = Store.get('mdm.employee', s.joined_employee_id); if (!emp) return; Tx.run('transfer_take_over', user, function (tx) { dtTrTakeOverIn_(tx, user, s, emp); }); n++; });
  return n;
}

/* ---------------------------------------------------------------- the company the person leaves */
/** The terms on the transfer letter: what moves with the person. */
function dtTrTerms_(s) {
  var t = [];
  t.push(dtBool_(s.carry_service) ? 'Your service continues: for gratuity, your service with us counts as service with the new company.' : 'Your service here ends with your last working day; any gratuity due is paid in your settlement here.');
  t.push(dtBool_(s.carry_leave) ? 'Your leave balances move with you.' : 'Your leave balances are encashed in your settlement here.');
  t.push(dtBool_(s.carry_loans) ? 'Any loan, advance or recovery still owed moves with you and is recovered by the new company on the same instalments.' : 'Any loan, advance or recovery still owed is taken from your settlement here.');
  return t.join('\n');
}
/** The settlement's posting: what moves leaves this company's books and ledgers, and the other company is told. */
function dtTrOnPost_(tx, user, s, slip, ff) {
  var e = Store.get('mdm.employee', s.employee_id), to = Store.get('mdm.company', s.to_company_id) || {}, toName = dtCoName_(to), carried = { leave: [], loans: [], gratuity: null, postedOn: dtYmd_(new Date()) };
  if (ff.leaveCarried) ff.leaveCarried.forEach(function (l) {
    tx.insert('hr.leave_ledger', { employee_id: e.id, leave_type_id: l.typeId, leave_year: l.year, entry_date: dtYmdDate_(ff.lastDay), kind: 'transfer_out', days: -l.days, period: 'transfer:' + String(s.id).slice(0, 18), request_id: '', note: 'Moved to ' + toName, by_user: user.id });
    carried.leave.push({ code: l.code, name: l.name, days: l.days });
  });
  var adv = 0, inst = {}, instIds = {};
  (ff.monthLoans || []).forEach(function (l) { inst[l.accountId] = (inst[l.accountId] || 0) + dtNum_(l.amount); instIds[l.instalmentId] = true; });
  (ff.loansCarried || []).forEach(function (l) {
    var a = Store.get('hr.employee_account', l.accountId); if (!a) return;
    tx.update('hr.employee_account', a.id, { recovered: dtR2_(dtNum_(a.recovered) + (inst[a.id] || 0)), status: 'transferred', history: JSON.stringify(dtPayJson_(a.history, []).concat([{ step: 'transferred', by: user.name, at: new Date().toISOString(), note: '₹' + l.amount + ' moved to ' + toName }])) });
    Store.find('hr.recovery_instalment', function (i) { return i.employee_account_id === a.id && i.status === 'scheduled' && !instIds[i.id]; }).forEach(function (i) { tx.update('hr.recovery_instalment', i.id, { status: 'skipped', note: 'Moved to ' + toName, payslip_id: slip.id }); });
    carried.loans.push({ kind: a.kind, purpose: a.purpose, amount: l.amount, instalment: dtNum_(a.instalment_amount) });
    if (a.kind !== 'recovery') adv += l.amount;
  });
  var lines = [];
  if (adv) lines.push({ ledger_id: Ledger.setting(user, 'ledger.group_receivable'), debit: adv, line_narration: 'Owed by ' + toName }, { ledger_id: Ledger.setting(user, 'ledger.employee_advances'), credit: adv, employee_id: e.id, line_narration: 'Loans and advances moved to ' + toName });
  if (ff.gratuityCarried && ff.gratuityCarried.amount > 0) {
    var g = ff.gratuityCarried.amount; carried.gratuity = ff.gratuityCarried;
    lines.push({ ledger_id: Ledger.setting(user, 'ledger.gratuity'), debit: g, employee_id: e.id, line_narration: 'Gratuity earned here, taken over by ' + toName }, { ledger_id: Ledger.setting(user, 'ledger.group_payable'), credit: g, line_narration: 'Owed to ' + toName });
  }
  if (lines.length) Ledger.post(tx, user, { date: dtYmdDate_(ff.lastDay > dtExitToday_() ? dtExitToday_() : ff.lastDay), voucherType: 'journal', module: 'payroll', sourceTable: 'hr.separation.transfer_out', sourceId: s.id, narration: 'Transfer of ' + dtEmpName_(e) + ' to ' + toName, lines: lines });
  tx.update('hr.separation', s.id, { carried: JSON.stringify(carried) });
  tx.log('hr.separation', s.id, 'update', 'Moved to ' + toName + ': ' + [carried.leave.map(function (l) { return l.days + ' ' + l.name; }).join(', '), carried.loans.length ? carried.loans.length + ' loan(s) ₹' + adv : '', carried.gratuity ? 'gratuity ₹' + carried.gratuity.amount : ''].filter(Boolean).join('; '));
  dtTrNotifyIn_(tx, s.to_company_id, 'mdm.employee.create', dtEmpName_(e) + ' is joining from ' + user.companyName + ': their settlement there is posted' + (s.joined_employee_id ? '; the leave, loans and gratuity are taken over tonight, or tap Take over' : '; complete the joining under Employees'), 'employees');
}
/** The gratuity taken over for a person from the company they came from (it already counts any company before that); paid from the provision first. */
function dtTrGratuityProvision_(e) {
  if (!e.previous_employee_id) return 0;
  var s = Store.acrossCompanies(function () { return Store.find('hr.separation', function (x) { return x.employee_id === e.previous_employee_id && x.kind === 'transfer' && x.taken_over_at; })[0]; });
  var c = s ? dtPayJson_(s.carried, {}) : {};
  return c.gratuity ? dtR0_(dtNum_(c.gratuity.amount)) : 0;
}
