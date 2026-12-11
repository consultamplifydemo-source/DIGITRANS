/**
 * DigiTrans — Drop 5.1: administration screens.
 *  - Access: what one user can see and do. Each feature comes from the user's roles; an override allows or denies it for this user only
 *    (mdm.user_permission, with reason and an optional end date). Hiding a module denies every feature of it the user has.
 *  - Settings: the configuration sheets (cfg.settings), changed now or from a future date, every change in the edit log.
 *  - Departments: indenting rules per department (head approval, categories, non-catalogue).
 *  - Approval limits: authority rules by level or by role (for example a General Manager tier).
 */
var ADMIN_ACTIONS = {
  'access.get': { p: 'mdm.user_permission.edit', fn: apiAccessGet_ },
  'access.save': { p: 'mdm.user_permission.edit', fn: apiAccessSave_ },
  'settings.list': { p: 'cfg.settings.edit', fn: apiSettings_ },
  'settings.save': { p: 'cfg.settings.edit', fn: apiSettingSave_ },
  'departments.list': { p: 'mdm.department.rules', fn: apiDepartments_ },
  'departments.save': { p: 'mdm.department.rules', fn: apiDepartmentSave_ },
  'limits.list': { p: 'mdm.authority_rule.edit', fn: apiLimits_ },
  'limits.save': { p: 'mdm.authority_rule.edit', fn: apiLimitSave_ }
};

// ---------------------------------------------------------------- access per user
/** Permissions only DigiTrans may hold, never granted through Access. */
var ACCESS_RESERVED = ['cfg.module_switch.switch'];

function dtTarget_(p, user) {
  var u = Store.get('mdm.user', p.userId); if (!u) throw new DtError('not_found', 'Not found');
  if (dtBool_(u.is_protected)) throw new DtError('no_access', 'msg.no_access');
  if (u.id === user.id) throw new DtError('sod', 'You cannot change your own access: ask another administrator');
  return u;
}

function apiAccessGet_(p, user) {
  var u = dtTarget_(p, user), company = Store.get('mdm.company', user.companyId) || Store.all('mdm.company')[0];
  var today = dtDay_();
  // what the roles alone give
  var roleIds = Store.find('mdm.user_role', function (r) { return r.user_id === u.id && dtRoleCurrent_(r); }).map(function (r) { return r.role_id; })
    .filter(function (id) { var r = Store.get('mdm.role', id); return r && dtRoleOn_(r); });   // same rule as the rights check (Auth.context)
  var fromRole = {}; Store.find('mdm.role_permission', function (rp) { return roleIds.indexOf(rp.role_id) >= 0; }).forEach(function (rp) { fromRole[rp.permission_id] = true; });
  var over = {}; Store.find('mdm.user_permission', function (x) { return x.user_id === u.id && (!x.valid_to || dtDay_(x.valid_to) >= today); }).forEach(function (x) { over[x.permission_id] = x; });
  var names = {}; Store.all('mdm.user', true).forEach(function (x) { names[x.id] = x.display_name; });
  var on = Modules.on(company.id), cat = {}; Store.all('cfg.module').forEach(function (m) { cat[m.code] = m; });
  var hid = Modules.hiddenFor(u.id);
  var byMod = {};
  Store.all('mdm.permission').forEach(function (pm) {
    if (ACCESS_RESERVED.indexOf(pm.code) >= 0 || on[pm.module] === false || !cat[pm.module]) return;
    var o = over[pm.id];
    (byMod[pm.module] = byMod[pm.module] || []).push({ code: pm.code, label: pm.description, action: pm.action, role: !!fromRole[pm.id],
      state: o ? o.effect : 'role', reason: o ? o.reason : '', until: o && o.valid_to ? o.valid_to : '', by: o ? names[o.granted_by] : '', mayGrant: user.can(pm.code) || user.roles.indexOf('CLIENT_SUPER') >= 0 || user.isDigiTrans });
  });
  var roles = Store.all('mdm.role').filter(function (r) { return roleIds.indexOf(r.id) >= 0; }).map(function (r) { return r.name; });
  return { user: { id: u.id, name: u.display_name, login: u.login, roles: roles },
    modules: Object.keys(byMod).map(function (code) {
      var f = byMod[code].sort(function (a, b) { return a.code.localeCompare(b.code); });
      var has = f.filter(function (x) { return x.state === 'allow' || (x.role && x.state !== 'deny'); }).length;
      var hidden = f.some(function (x) { return x.role || x.state === 'allow'; }) && f.every(function (x) { return x.state === 'deny' || (!x.role && x.state !== 'allow'); });
      // nothing from the role and nothing allowed: the module is simply not theirs; it is shown off and cannot be switched on as a whole
      // (allow single features below instead). Before, it showed on, and switching it off had nothing to apply.
      var empty = !f.some(function (x) { return x.role || x.state === 'allow'; });
      var hr = hid[code];
      return { code: code, name: cat[code].name, features: f, has: hr ? 0 : has, visible: !hr && !hidden && !empty, empty: empty && !hr,
        hiddenWhole: !!hr, hideReason: hr ? hr.reason : '', hideUntil: hr && hr.valid_to ? hr.valid_to : '', hideBy: hr ? names[hr.granted_by] || '' : '' };
    }).sort(function (a, b) { return (a.code === 'CORE' ? '0' : a.code).localeCompare(b.code === 'CORE' ? '0' : b.code); }) };
}

/**
 * p: {userId, changes: [{code, state: 'role'|'allow'|'deny'}], hide: [moduleCode], show: [moduleCode], reason, until}
 * Hiding a module writes one mdm.user_module row for the whole module (features added later stay hidden); showing it removes that row,
 * and for a module hidden the old way (Drop 5.1 to 8.2: every feature denied one by one) also those denials.
 */
function apiAccessSave_(p, user) {
  var u = dtTarget_(p, user), reason = String(p.reason || '').trim();
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why the access changes' }]);
  var until = p.until ? dtDay_(p.until) : '';
  if (until && until < dtDay_()) throw new DtError('invalid', 'invalid', [{ field: 'until', message: 'The end date has passed' }]);
  var cur = apiAccessGet_({ userId: u.id }, user), feat = {};
  cur.modules.forEach(function (m) { m.features.forEach(function (f) { feat[f.code] = f; }); });
  var want = {}, hideMods = [], showMods = [];
  (p.changes || []).forEach(function (c) { if (feat[c.code]) want[c.code] = c.state; });
  // hiding a module is one record for the whole module, so features added to it later (by an upgrade) stay hidden too
  (p.hide || []).forEach(function (mc) { cur.modules.filter(function (m) { return m.code === mc && m.visible; }).forEach(function (m) { hideMods.push(m.code); }); });
  (p.show || []).forEach(function (mc) { cur.modules.filter(function (m) { return m.code === mc && !m.visible && !m.empty; }).forEach(function (m) {
    showMods.push(m.code);
    // its feature denials go too (a module hidden the old way, each feature denied, keeps them after the upgrade), as showing always did
    m.features.forEach(function (f) { if (f.state === 'deny' && f.role && want[f.code] === undefined) want[f.code] = 'role'; });
  }); });
  var errs = [];
  Object.keys(want).forEach(function (code) {
    var f = feat[code], st = want[code];
    if (['role', 'allow', 'deny'].indexOf(st) < 0) errs.push({ field: code, message: 'Unknown choice' });
    if (st === 'allow' && !f.mayGrant) errs.push({ field: code, message: 'You can only give what you can do yourself: ' + f.label });
    if (st === f.state) delete want[code];
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (!Object.keys(want).length && !hideMods.length && !showMods.length) throw new DtError('invalid', 'Nothing to change');
  var perm = {}; Store.all('mdm.permission').forEach(function (x) { perm[x.code] = x; });
  var today = dtDay_(), existing = {};
  Store.find('mdm.user_permission', function (x) { return x.user_id === u.id; }).forEach(function (x) { existing[x.permission_id] = x; });
  var modRows = {}; try { Store.all('mdm.user_module', true).filter(function (x) { return x.user_id === u.id; }).forEach(function (x) { modRows[x.module_code] = x; }); } catch (e) {}
  Tx.run('access_save', user, function (tx) {
    hideMods.forEach(function (mc) {
      var row = { user_id: u.id, module_code: mc, effect: 'hide', reason: reason, granted_by: user.id, valid_to: until, deleted_at: '' };
      if (modRows[mc]) tx.update('mdm.user_module', modRows[mc].id, row); else tx.insert('mdm.user_module', row);
      tx.log('mdm.user', u.id, 'access', 'module ' + mc + ' hidden' + (until ? ' until ' + Utilities.formatDate(until, 'Asia/Kolkata', 'dd-MM-yyyy') : '') + ': ' + reason);
    });
    showMods.forEach(function (mc) {
      if (modRows[mc] && !modRows[mc].deleted_at) tx.update('mdm.user_module', modRows[mc].id, { deleted_at: new Date() });
      tx.log('mdm.user', u.id, 'access', 'module ' + mc + ' shown again: ' + reason);
    });
    Object.keys(want).forEach(function (code) {
      var pm = perm[code], old = existing[pm.id], st = want[code];
      if (st === 'role') { if (old) tx.update('mdm.user_permission', old.id, { deleted_at: new Date() }); }
      else {
        var row = { user_id: u.id, permission_id: pm.id, effect: st, reason: reason, granted_by: user.id, valid_to: until };
        if (old) tx.update('mdm.user_permission', old.id, row); else tx.insert('mdm.user_permission', row);
      }
      tx.log('mdm.user', u.id, 'access', code + ' → ' + (st === 'role' ? 'as role' : st) + (until ? ' until ' + Utilities.formatDate(until, 'Asia/Kolkata', 'dd-MM-yyyy') : '') + ': ' + reason);
    });
  });
  var out = apiAccessGet_({ userId: u.id }, user); out.changed = Object.keys(want).length + hideMods.length + showMods.length; return out;
}

// ---------------------------------------------------------------- settings (configuration sheets)
/** How each setting is shown and checked. Settings not listed here are shown as plain text. */
var SETTING_SPEC = {   // HR app: only the settings of this app's screens and jobs
  'bank.overdraw': { group: 'payments', kind: 'choice', choices: ['off', 'warn', 'block'], label: 'Bank and cash: a payment that takes an account beyond its overdraft or cash credit limit (or below nil when it has none)' },   // Drop 19.13
  'email.daily_cap': { group: 'general', kind: 'int', min: 0, max: 1500, label: 'Emails a day at most' },
  'ui.languages': { group: 'general', kind: 'text', label: 'Languages offered (en, hi, ml)' },
  'backup.enabled': { group: 'general', kind: 'choice', choices: ['yes', 'no'], label: 'Copy every spreadsheet to the backup folder each night' },
  'backup.keep_days': { group: 'general', kind: 'int', min: 3, max: 120, label: 'Keep nightly backups for (days)' },
  'claim.route': { group: 'payments', kind: 'choice', choices: ['line_accounts', 'accounts'], label: 'Expense claims are checked by: the line manager, then Accounts; or Accounts only' },
  'claim.km_rate': { group: 'payments', kind: 'amount', label: 'Expense claims: own vehicle, paid per km (₹)' },
  'claim.bill_above': { group: 'payments', kind: 'amount', label: 'Expense claims: a bill is needed for an expense above (₹; 0 = always)' },
  'claim.days_limit': { group: 'payments', kind: 'int', min: 0, max: 365, label: 'Expense claims: claim within this many days of spending (0 = no limit)' },
  'approvals.remind_hours': { group: 'general', kind: 'int', min: 0, max: 240, label: 'Remind approvers after (hours; 0 = no reminders)' },
  'approvals.escalate_hours': { group: 'general', kind: 'int', min: 0, max: 720, label: 'Tell the next level up after (hours; 0 = never)' },
  'home.grouping': { group: 'general', kind: 'choice', choices: ['flat', 'grouped'], label: 'Home screen: all icons, or grouped by department (each person can change their own)' },
  'att.route_regularisation': { group: 'attendance', kind: 'choice', choices: ['line', 'line_hr', 'hr'], label: 'Attendance corrections are decided by: the line manager; the line manager, then HR; or HR' },
  'att.route_short_permission': { group: 'attendance', kind: 'choice', choices: ['line', 'line_hr', 'hr'], label: 'Short permissions are decided by: the line manager; the line manager, then HR; or HR' },
  'att.route_wfh': { group: 'attendance', kind: 'choice', choices: ['line', 'line_hr', 'line_hr_top'], label: 'Work from home is decided by: the line manager; then HR; then the General Manager or owner' },
  'att.mark_absent': { group: 'attendance', kind: 'choice', choices: ['yes', 'no'], label: 'Each night, mark the day for everyone with no record: absent, weekly off or holiday' },
  'att.missed_out_hours': { group: 'attendance', kind: 'int', min: 1, max: 12, label: 'Hours after the shift end with no check-out before it is marked "No check-out"' },
  'att.photo_keep_days': { group: 'attendance', kind: 'int', min: 7, max: 400, label: 'Keep check-in photographs for (days)' },
  'rec.requisition_route': { group: 'recruitment', kind: 'choice', choices: ['top', 'head_top', 'head_hr_top'], label: 'Hiring requests are decided by: management; the department head, then management; or the department head, HR, then management' },   // Drop 20.3
  'review.method': { group: 'reviews', kind: 'choice', choices: ['simple', 'scorecard'], label: 'Reviews: one overall rating, or a scorecard of the KRAs of the designation' },   // Drop 20.2
  'review.self': { group: 'reviews', kind: 'choice', choices: ['yes', 'no'], label: 'Reviews: people rate themselves first' },
  'review.second_level': { group: 'reviews', kind: 'choice', choices: ['yes', 'no'], label: 'Reviews: the manager of the reviewer agrees or changes the ratings' },
  'review.bands': { group: 'reviews', kind: 'text', label: 'Reviews: bands, lowest score for each (e.g. 4.5:outstanding,3.5:exceeds,2.5:meets,1.5:below,0:improve)' },
  'review.increment': { group: 'reviews', kind: 'text', label: 'Reviews: increment % suggested for each band (e.g. outstanding:12,exceeds:9,meets:6,below:3,improve:0)' },
  'leave.route': { group: 'leave', kind: 'choice', choices: ['line', 'line_hr', 'hr', 'line_hr_top'], label: 'Leave is decided by: the line manager; the line manager, then HR; HR; or the line manager, HR, then the General Manager or owner' },
  'leave.hr_own_route': { group: 'leave', kind: 'choice', choices: ['top', 'hr'], label: 'Leave of HR staff goes to: the General Manager or owner in place of HR; or another HR person' },
  'leave.year_start_month': { group: 'leave', kind: 'int', min: 1, max: 12, label: 'The leave year starts in month (1 = January, as the Labour Codes count annual leave by calendar year)' },
  'leave.back_days': { group: 'leave', kind: 'int', min: 0, max: 60, label: 'Leave may be asked for days already past, up to (days back)' },
  'leave.advance_days': { group: 'leave', kind: 'int', min: 0, max: 60, label: 'Leave other than emergencies is asked for at least this many days ahead (0 = any time)' },
  'leave.compoff_auto': { group: 'leave', kind: 'choice', choices: ['yes', 'no'], label: 'Give a compensatory off each night to people who worked on a holiday or their weekly off' },
  'leave.on_notice': { group: 'leave', kind: 'choice', choices: ['notice_leave_only', 'as_usual'], label: 'During the notice period: only leave types allowed on notice (HR decides loss of pay or a longer notice for notice-period leave); or leave as usual' },
  'rec.cooling_months': { group: 'recruitment', kind: 'int', min: 0, max: 36, label: 'A candidate turned down may apply again after this many months (a warning, not a block)' },
  'rec.portal_days': { group: 'recruitment', kind: 'int', min: 7, max: 365, label: 'A candidate\'s link works for this many days (sending a new one stops the old)' },
  'rec.offer_days': { group: 'recruitment', kind: 'int', min: 1, max: 60, label: 'An offer is open for this many days' },
  'rec.external_days': { group: 'recruitment', kind: 'int', min: 1, max: 180, label: 'An outside interviewer\'s link works for this many days' },
  'rec.offer_approval': { group: 'recruitment', kind: 'choice', choices: ['above_range', 'always', 'never'], label: 'An offer needs the Owner or GM\'s approval: above the requisition\'s range; always; or never' },
  'rec.criteria': { group: 'recruitment', kind: 'text', label: 'Interview criteria, each scored 1 to 5, separated by |' },
  'rec.gratuity_in_ctc': { group: 'recruitment', kind: 'choice', choices: ['yes', 'no'], label: 'Cost to company includes gratuity (15 days\' wages a year)' },
  'rec.retention_months': { group: 'recruitment', kind: 'int', min: 1, max: 60, label: 'Personal details of candidates not taken are removed after this many months' },
  'rec.signatory_name': { group: 'recruitment', kind: 'text', label: 'Offer letters are signed by (name)' },
  'rec.signatory_title': { group: 'recruitment', kind: 'text', label: 'Signatory\'s designation' },
  'rec.app_url': { group: 'recruitment', kind: 'text', label: 'Web address of the app, for candidate and interviewer links (filled in by itself when blank)' },
  'pay.esi_base': { group: 'payroll', kind: 'choice', choices: ['code_wages', 'gross'], label: 'ESI is worked out on: wages as the Labour Codes define them (after the 50% rule, without overtime); or gross pay with overtime (the old practice). Check with your CA' },
  'pay.due_day': { group: 'payroll', kind: 'int', min: 1, max: 10, label: 'Salaries are due by this day of the next month (7 under the Code on Wages)' },
  'pay.deduction_cap_pct': { group: 'payroll', kind: 'int', min: 10, max: 100, label: 'Deductions other than tax and statutory contributions may not take more than this percent of wages; loan instalments are trimmed to fit' },
  'pay.variance_pct': { group: 'payroll', kind: 'int', min: 5, max: 100, label: 'Flag a person whose net pay moves more than this percent from last month' },
  'pay.std_deduction_new': { group: 'payroll', kind: 'amount', label: 'Income tax, new regime: standard deduction (₹ a year)' },
  'pay.std_deduction_old': { group: 'payroll', kind: 'amount', label: 'Income tax, old regime: standard deduction (₹ a year)' },
  'pay.rebate_new_limit': { group: 'payroll', kind: 'amount', label: 'New regime: no tax up to this taxable income (rebate), with marginal relief just above it' },
  'pay.rebate_new_max': { group: 'payroll', kind: 'amount', label: 'New regime: largest rebate' },
  'pay.rebate_old_limit': { group: 'payroll', kind: 'amount', label: 'Old regime: rebate up to this taxable income' },
  'pay.rebate_old_max': { group: 'payroll', kind: 'amount', label: 'Old regime: largest rebate' },
  'pay.cess_pct': { group: 'payroll', kind: 'int', min: 0, max: 10, label: 'Health and education cess on income tax (percent)' },
  'pay.loan_route': { group: 'payroll', kind: 'choice', choices: ['line', 'line_hr', 'hr', 'line_hr_top'], label: 'Loans and advances are decided by: the line manager; line manager then HR; HR; or line manager, HR, then the General Manager or owner' },
  'pay.advance_max_months': { group: 'payroll', kind: 'int', min: 0, max: 12, label: 'A salary advance may be up to this many months of gross pay (0 = no limit)' },
  'pay.loan_max_amount': { group: 'payroll', kind: 'amount', label: 'Largest loan (₹; 0 = no limit)' },
  'pay.loan_max_instalments': { group: 'payroll', kind: 'int', min: 1, max: 120, label: 'Most monthly instalments for a loan or advance' },
  'pay.subsistence_first_pct': { group: 'payroll', kind: 'int', min: 0, max: 100, label: 'Subsistence allowance during suspension, first period (percent of wages)' },
  'pay.subsistence_after_pct': { group: 'payroll', kind: 'int', min: 0, max: 100, label: 'Subsistence allowance after the first period (percent of wages)' },
  'pay.subsistence_switch_days': { group: 'payroll', kind: 'int', min: 1, max: 365, label: 'The first period of suspension lasts (days)' },
  'exit.notice_days': { group: 'payroll', kind: 'int', min: 0, max: 180, label: 'Leaving: notice period in days when the employee record has none' },
  'exit.settle_working_days': { group: 'payroll', kind: 'int', min: 1, max: 30, label: 'Leaving: the full and final settlement is due this many working days after the last working day (2 under the Code on Wages)' },
  'exit.notice_day_basis': { group: 'payroll', kind: 'int', min: 26, max: 31, label: 'Leaving: a day of notice is a month\'s gross pay divided by this' },
  'pay.gratuity_years': { group: 'payroll', kind: 'int', min: 1, max: 10, label: 'Gratuity after this many years of continuous service (5 under the Code on Social Security)' },
  'pay.gratuity_fixed_term_years': { group: 'payroll', kind: 'int', min: 0, max: 10, label: 'Gratuity for fixed-term staff after this many years of service' },
  'pay.gratuity_ceiling': { group: 'payroll', kind: 'amount', label: 'Most gratuity paid to one person (₹)' },
  'pay.gratuity_tax_exempt': { group: 'payroll', kind: 'amount', label: 'Gratuity free of income tax up to (₹)' },
  'pay.leave_encash_exempt': { group: 'payroll', kind: 'amount', label: 'Leave encashed on leaving, free of income tax up to (₹)' },
  'pay.retrenchment_tax_exempt': { group: 'payroll', kind: 'amount', label: 'Retrenchment compensation free of income tax up to (₹)' },
  'pay.bonus_applies': { group: 'payroll', kind: 'choice', choices: ['no', 'yes'], label: 'Statutory bonus applies (establishments with 20 or more people)' },
  'pay.bonus_pct': { group: 'payroll', kind: 'amount', label: 'Statutory bonus rate (percent, 8.33 to 20)' },
  'pay.bonus_eligible_wages': { group: 'payroll', kind: 'amount', label: 'Bonus: people with wages up to this a month are eligible (₹21,000)' },
  'pay.bonus_calc_ceiling': { group: 'payroll', kind: 'amount', label: 'Bonus is worked on wages up to this a month (₹7,000)' },
  'pay.bonus_min_wage_monthly': { group: 'payroll', kind: 'amount', label: 'Bonus: the minimum wage a month, when higher than the ceiling above (0 = not set)' },
  'pay.bonus_min_days': { group: 'payroll', kind: 'int', min: 1, max: 365, label: 'Bonus: days worked in the year to be eligible' }
};
var SETTING_HIDDEN_ = /^(brand\.|ledger\.|product\.|stock\.auto_indent$|purchase\.(spot_min_quotes|spot_repeat_limit|emergency_record_hours)$)/;   // colours live on the Company page; ledgers are chosen by DigiTrans at set-up; Drop 7.2: no automatic requests; Drop 23: the old spot and emergency tracks' settings (kept for orders from before)

/** HR app: a setting of this app's screens and jobs (in SETTING_SPEC, or one of HR's own without a label there). */
function dtSettingOurs_(key) { return !!SETTING_SPEC[key] || /^(hr|att|leave|pay|exit|rec|review|claim)\./.test(String(key)); }
function apiSettings_(p, user) {
  var names = {}, people = {}; Store.all('mdm.user', true).forEach(function (x) { names[x.id] = x.display_name; if (!dtBool_(x.is_protected)) people[x.id] = true; });
  var rows = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && !SETTING_HIDDEN_.test(x.key); }).map(function (x) {
    var by = Number(x.version) > 1 && people[x.updated_by] ? x.updated_by : '';   // Drop 19.54: last changed by a person here (not an upgrade or the DigiTrans account)
    var sp = SETTING_SPEC[x.key] || { group: String(x.key).split('.')[0], kind: 'text', label: x.key };
    if (!dtSettingOurs_(x.key)) return null;   // HR app: settings of other departments' apps are left out
    return { key: x.key, version: x.version, value: x.value, next: x.next_value || '', from: x.next_effective_from || '', group: sp.group, kind: sp.kind, choices: sp.choices || null, label: sp.label,
      locked: dtBool_(x.locked_by_digitrans) && !user.isDigiTrans, changedBy: by ? names[by] : '', changedAt: by ? x.updated_at : '' };
  }).filter(Boolean).sort(function (a, b) { return a.group.localeCompare(b.group) || a.label.localeCompare(b.label); });
  return { settings: rows, canLimits: user.can('mdm.authority_rule.edit') };
}

function dtCheckSetting_(key, value) {
  var sp = SETTING_SPEC[key]; if (!sp) return String(value);
  var v = String(value == null ? '' : value).trim();
  if (sp.kind === 'int' || sp.kind === 'number' || sp.kind === 'amount') {
    if (!/^\d+(\.\d+)?$/.test(v)) throw new DtError('invalid', 'invalid', [{ field: key, message: 'Enter a number' }]);
    var n = Number(v);
    if (sp.kind === 'int' && Math.floor(n) !== n) throw new DtError('invalid', 'invalid', [{ field: key, message: 'Enter a whole number' }]);
    if ((sp.min != null && n < sp.min) || (sp.max != null && n > sp.max)) throw new DtError('invalid', 'invalid', [{ field: key, message: 'Between ' + sp.min + ' and ' + sp.max }]);
  }
  if (sp.levels) {   // Drop 24: levels L1 to L4, comma-separated, or none
    var lv = v.split(',').map(function (x) { return x.trim().toUpperCase(); });
    if (lv.length === 1 && lv[0] === 'NONE') return 'none';
    if (!v || lv.some(function (x) { return !/^L[1-4]$/.test(x); })) throw new DtError('invalid', 'invalid', [{ field: key, message: 'Enter levels L1 to L4, separated by commas (e.g. L1,L2), or none' }]);
    v = lv.filter(function (x, i) { return lv.indexOf(x) === i; }).join(',');
  }
  if (sp.kind === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new DtError('invalid', 'invalid', [{ field: key, message: 'Enter a time as HH:MM, e.g. 17:30' }]);
  if (sp.kind === 'choice' && sp.choices.indexOf(v) < 0) throw new DtError('invalid', 'invalid', [{ field: key, message: 'Pick one of: ' + sp.choices.join(', ') }]);
  if (sp.kind === 'list') {
    var parts = v.split(',').map(function (x) { return x.trim(); }).filter(String);
    if (!parts.length || parts.some(function (x) { return sp.choices.indexOf(x) < 0; })) throw new DtError('invalid', 'invalid', [{ field: key, message: 'Pick from: ' + sp.choices.join(', ') }]);
    v = parts.join(',');
  }
  return v;
}

/** p: {key, version, value, from?}. A date after today stores the change to take effect then. */
function apiSettingSave_(p, user) {
  var r = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && x.key === p.key; })[0];
  if (!r || SETTING_HIDDEN_.test(r.key) || !dtSettingOurs_(r.key)) throw new DtError('not_found', 'Not found');
  if (dtBool_(r.locked_by_digitrans) && !user.isDigiTrans) throw new DtError('no_access', 'This setting is locked by DigiTrans');
  var v = dtCheckSetting_(r.key, p.value), from = p.from ? dtDay_(p.from) : null, today = dtDay_();
  Tx.run('setting_save', user, function (tx) {
    if (from && from > today) tx.update('cfg.settings', r.id, { next_value: v, next_effective_from: from }, p.version);
    else tx.update('cfg.settings', r.id, { value: v, next_value: '', next_effective_from: '' }, p.version);
    tx.log('cfg.settings', r.id, 'setting', r.key + ': ' + r.value + ' → ' + v + (from && from > today ? ' from ' + Utilities.formatDate(from, 'Asia/Kolkata', 'dd-MM-yyyy') : ''));
  });
  return apiSettings_({}, user);
}

/** Nightly: settings whose date has come take their new value. */
function dtSettingsPromote_(user) {
  var today = dtDay_(), due = Store.find('cfg.settings', function (x) { return x.next_effective_from && dtDay_(x.next_effective_from) <= today; });
  if (!due.length) return 0;
  Tx.run('settings_promote', user, function (tx) {
    due.forEach(function (x) { tx.update('cfg.settings', x.id, { value: x.next_value, next_value: '', next_effective_from: '' }); tx.log('cfg.settings', x.id, 'setting', x.key + ': ' + x.value + ' → ' + x.next_value + ' (scheduled)'); });
  });
  return due.length;
}

// ---------------------------------------------------------------- departments: indenting rules
function apiDepartments_(p, user) {
  var users = Store.find('mdm.user', function (u) { return u.status === 'active' && !dtBool_(u.is_protected); }).map(function (u) { return { id: u.id, name: u.display_name }; });
  return { rules: false, categories: [], users: users, departments: Store.all('mdm.department').sort(function (a, b) { return a.code.localeCompare(b.code); }).map(function (d) {
    var allowed = []; try { allowed = d.allowed_category_ids ? JSON.parse(d.allowed_category_ids) : []; } catch (e) { allowed = []; }
    return { code: d.code, version: d.version, name: d.name, head: d.head_user_id || '', approval: d.head_approval || 'above_amount', above: d.head_approval_above === '' ? '' : dtNum_(d.head_approval_above),
      stockItems: dtBool_(d.head_approval_stock_items), categories: allowed, nonCatalogue: d.non_catalogue_allowed === '' || d.non_catalogue_allowed == null ? true : dtBool_(d.non_catalogue_allowed) };
  }) };
}

function apiDepartmentSave_(p, user) {
  var d = Store.find('mdm.department', function (x) { return x.code === p.code; })[0]; if (!d) throw new DtError('not_found', 'Not found');
  var errs = [];
  if (p.head && !Store.get('mdm.user', p.head)) errs.push({ field: 'head', message: 'Unknown person' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('department_rules', user, function (tx) {
    var ch = { name: String(p.name || d.name).trim() || d.name, head_user_id: p.head || '' };   // HR app: the request rules (head approval, categories) are the Purchase & Stores app's; they keep what they were
    tx.update('mdm.department', d.id, ch, p.version);
  });
  return apiDepartments_({}, user);
}


// ---------------------------------------------------------------- approval limits
/** HR app: no approval limits of its own (HR's requests have their own stages); the limits of the other apps' documents are kept there. */
var LIMIT_CODES_ = [];
function dtLimitHidden_(user, t) { return LIMIT_CODES_.indexOf(t.code) < 0; }
function apiLimits_(p, user) {
  var tts = Store.find('mdm.transaction_type', function (t) { return t.kind === 'limit' && !dtLimitHidden_(user, t); });
  var today = dtDay_();
  return { levels: LEVELS_, roles: Store.all('mdm.role').filter(function (r) { return ['DT_SUPER', 'CLIENT_SUPER', 'SYS_ADMIN'].indexOf(r.code) < 0; }).map(function (r) { return { code: r.code, name: r.name, level: r.authority_level }; }),
    types: tts.map(function (t) {
      var rules = Store.find('mdm.authority_rule', function (r) { return r.transaction_type_id === t.id && r.company_id === user.companyId && (!r.valid_to || dtDay_(r.valid_to) >= today) && (!r.valid_from || dtDay_(r.valid_from) <= today); })
        .sort(function (a, b) { return dtNum_(a.limit_value) - dtNum_(b.limit_value); });
      return { code: t.code, name: t.name, unit: t.limit_unit, rules: rules.map(function (r) { return { level: r.authority_level, role: r.role_code || '', limit: dtNum_(r.limit_value) }; }) };
    }) };
}

/** p: {code, rules:[{level, role, limit}]}. The current rules end today; the new ones start today. Above the highest limit the owner (L1) decides. */
function apiLimitSave_(p, user) {
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === p.code && t.kind === 'limit'; })[0]; if (!tt || dtLimitHidden_(user, tt)) throw new DtError('not_found', 'Not found');
  var roleCodes = {}; Store.all('mdm.role').forEach(function (r) { roleCodes[r.code] = r; });
  var rules = (p.rules || []).map(function (r, i) {
    var lim = Number(r.limit);
    if (!(lim >= 0)) throw new DtError('invalid', 'invalid', [{ field: 'limit' + i, message: 'Enter an amount' }]);
    if (r.role && !roleCodes[r.role]) throw new DtError('invalid', 'invalid', [{ field: 'role' + i, message: 'Unknown role' }]);
    var level = r.role ? roleCodes[r.role].authority_level : r.level;
    if (LEVELS_.indexOf(level) < 0) throw new DtError('invalid', 'invalid', [{ field: 'level' + i, message: 'Pick a level' }]);
    return { level: level, role: r.role || '', limit: lim };
  }).sort(function (a, b) { return a.limit - b.limit; });
  var seen = {}; rules.forEach(function (r) { var k = r.level + '|' + r.role; if (seen[k]) throw new DtError('invalid', 'The same level or role is listed twice'); seen[k] = true; });
  var today = dtDay_(), yesterday = dtAddDays_(today, -1);
  var cur = Store.find('mdm.authority_rule', function (r) { return r.transaction_type_id === tt.id && r.company_id === user.companyId && (!r.valid_to || dtDay_(r.valid_to) >= today); });
  Tx.run('limits_save', user, function (tx) {
    cur.forEach(function (r) {
      if (r.valid_from && dtDay_(r.valid_from).getTime() === today.getTime()) tx.update('mdm.authority_rule', r.id, { deleted_at: new Date() });   // replaced the same day
      else tx.update('mdm.authority_rule', r.id, { valid_to: yesterday });
    });
    rules.forEach(function (r) { tx.insert('mdm.authority_rule', { transaction_type_id: tt.id, authority_level: r.level, role_code: r.role, limit_value: r.limit, valid_from: today, approved_by: user.id }); });
    tx.log('mdm.transaction_type', tt.id, 'setting', tt.name + ' limits: ' + rules.map(function (r) { return (r.role || r.level) + ' ₹' + r.limit; }).join(', '));
  });
  return apiLimits_({}, user);
}
