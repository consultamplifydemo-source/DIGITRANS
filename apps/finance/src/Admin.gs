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
var SETTING_SPEC = {   // finance: only the settings of this app's screens and jobs
  'cash.payment_limit': { group: 'payments', kind: 'amount', label: 'Cash payment limit to one party in a day (₹)' },
  'bank.overdraw': { group: 'payments', kind: 'choice', choices: ['off', 'warn', 'block'], label: 'Bank and cash: a payment that takes an account beyond its overdraft or cash credit limit (or below nil when it has none)' },   // Drop 19.13
  'pdf.footer': { group: 'documents', kind: 'text', label: 'A line at the foot of every PDF document; none = no line' },
  'pdf.show_bank': { group: 'documents', kind: 'choice', choices: ['yes', 'no'], label: 'Print the bank for receipts on orders, proforma and tax invoices' },
  'pdf.invoice_copies': { group: 'documents', kind: 'choice', choices: ['original', 'three'], label: 'Tax invoice PDF: original only, or original, duplicate and triplicate' },
  'pdf.terms_sales': { group: 'documents', kind: 'text', label: 'Terms printed on order confirmations, proforma and tax invoices; none = no terms' },
  'sales.prices_include_tax': { group: 'sales', kind: 'choice', choices: ['no', 'yes'], label: 'Order prices include GST by default' },
  'export.under_lut': { group: 'sales', kind: 'choice', choices: ['no', 'yes'], label: 'Exports under a Letter of Undertaking (no IGST)' },
  'email.daily_cap': { group: 'general', kind: 'int', min: 0, max: 1500, label: 'Emails a day at most' },
  'ui.languages': { group: 'general', kind: 'text', label: 'Languages offered (en, hi, ml)' },
  'purchase.payment_mode': { group: 'payments', kind: 'choice', choices: ['pay_here', 'queue'], label: 'Vendor payments: paid in DigiTrans, or a queue that Accounts confirms' },
  'loan.remind_days': { group: 'payments', kind: 'int', min: 0, max: 60, label: 'Remind about a loan instalment this many days before' },
  'loan.cash_limit': { group: 'payments', kind: 'amount', label: 'Loans: no cash from this amount (Income-tax Act 2025, sections 185 and 188)' },
  'invest.remind_days': { group: 'payments', kind: 'int', min: 0, max: 90, label: 'Remind about an investment this many days before it matures' },
  'budget.check': { group: 'budget', kind: 'choice', choices: ['off', 'warn', 'block'], label: 'Spending over the budget (requests, orders, vouchers)' },
  'budget.basis': { group: 'budget', kind: 'choice', choices: ['whole_year', 'to_date'], label: 'Compare with the budget of' },
  'budget.tolerance_pct': { group: 'budget', kind: 'number', label: 'Let a line go over by (%)' },
  'budget.alert_pct': { group: 'budget', kind: 'int', min: 0, max: 100, label: 'Tell when this much of a budget line is used (%; 0 = only when over)' },
  'audit.late_days': { group: 'audit', kind: 'int', min: 0, max: 90, label: 'Audit: an entry is late after this many days' },
  'audit.round_of': { group: 'audit', kind: 'amount', label: 'Audit: round amounts are multiples of' },
  'audit.cash_paid': { group: 'audit', kind: 'amount', label: 'Audit: cash paid to one party in a day above' },
  'audit.cash_received': { group: 'audit', kind: 'amount', label: 'Audit: cash received from one party in a day from' },
  'audit.proof_above': { group: 'audit', kind: 'amount', label: 'Audit: papers expected on vouchers from' },
  'tcs.enabled': { group: 'tds', kind: 'choice', choices: ['no', 'yes'], label: 'Collect TCS on our bills (goods with a TCS code)' },
  'tds.interest_pct': { group: 'tds', kind: 'amount', label: 'Interest suggested for late deposit of TDS (% a month or part)' },
  'tcs.interest_pct': { group: 'tds', kind: 'amount', label: 'Interest suggested for late deposit of TCS (% a month or part)' },
  'tds.enabled': { group: 'tds', kind: 'choice', choices: ['no', 'yes'], label: 'Deduct TDS from vendor bills (vendors with a TDS code)' },
  'receipts.auto_adjust': { group: 'receivables', kind: 'choice', choices: ['yes', 'no'], label: 'A new bill takes up the customer\'s advances and credits' },
  'cheque.hold_after': { group: 'receivables', kind: 'int', min: 0, max: 10, label: 'Put a customer on credit hold after this many returned cheques in a year (0 = never)' },
  'cheque.notice_days': { group: 'receivables', kind: 'int', min: 1, max: 30, label: 'Days to send the demand notice after a cheque is returned (s.138: 30)' },
  'backup.enabled': { group: 'general', kind: 'choice', choices: ['yes', 'no'], label: 'Copy every spreadsheet to the backup folder each night' },
  'backup.keep_days': { group: 'general', kind: 'int', min: 3, max: 120, label: 'Keep nightly backups for (days)' },
  'reminders.enabled': { group: 'general', kind: 'choice', choices: ['yes', 'no'], label: 'Send morning reminders (bills to pay, overdue customers)' },
  'gst.quarterly_from': { group: 'payments', kind: 'text', label: 'GST: quarterly returns (QRMP) from this month, the first of a quarter, as 2027-01; none = monthly' },
  'gst.quarterly_to': { group: 'payments', kind: 'text', label: 'GST: quarterly returns up to this month, the last of a quarter; none = still quarterly' },
  'gst.itc_2b_only': { group: 'payments', kind: 'choice', choices: ['yes', 'no'], label: 'GST: take input credit only when the bill is in GSTR-2B (section 16(2)(aa))' },
  'gst.match_tolerance': { group: 'payments', kind: 'amount', label: 'GST: a bill matches GSTR-2B when the amounts agree within (₹)' },
  'gst.b2cl_limit': { group: 'payments', kind: 'amount', label: 'GST: bills to unregistered buyers of other states above this are listed one by one (₹)' },
  'gst.einvoice': { group: 'payments', kind: 'choice', choices: ['yes', 'no'], label: 'GST: e-invoices are needed (turnover above ₹5 crore)' },
  'gst.eway_limit': { group: 'payments', kind: 'amount', label: 'GST: an e-way bill is needed for goods from (₹)' },
  'gst.rule37': { group: 'payments', kind: 'choice', choices: ['yes', 'no'], label: 'GST: hold back the input credit of bills unpaid 180 days after their date, and bring it back when paid (rule 37)' },   // Drop 17.7
  'msme.bank_rate': { group: 'payments', kind: 'number', min: 0, max: 20, label: 'MSME: the RBI bank rate (%); a micro or small supplier paid late is owed three times this, compounded monthly' },   // Drop 19.83
  'gst.rule37_interest_pct': { group: 'payments', kind: 'number', min: 0, max: 36, label: 'GST: interest a year on credit held back after 180 days (%), offered on the GSTR-3B set-off; 0 = not worked out' },   // Drop 17.12
  'bank.match_days': { group: 'payments', kind: 'int', min: 0, max: 30, label: 'Bank matching: same amount within this many days' },
  'bank.match_ref_days': { group: 'payments', kind: 'int', min: 1, max: 365, label: 'Bank matching: same amount and cheque or reference number within this many days' },
  'cheque.stale_days': { group: 'payments', kind: 'int', min: 30, max: 365, label: 'A cheque is out of date after (days)' },
  'reminders.payables_days': { group: 'payments', kind: 'int', min: 1, max: 15, label: 'Remind about bills due within (days)' },
  'reminders.weekday': { group: 'receivables', kind: 'int', min: 0, max: 6, label: 'Day for the overdue-customers reminder (0 Sunday … 6 Saturday)' },
  'receipts.refund_voucher': { group: 'receivables', kind: 'choice', choices: ['yes', 'no'], label: 'Use refund vouchers (pay back advances and extra receipts)' },
  'approvals.remind_hours': { group: 'general', kind: 'int', min: 0, max: 240, label: 'Remind approvers after (hours; 0 = no reminders)' },
  'approvals.escalate_hours': { group: 'general', kind: 'int', min: 0, max: 720, label: 'Tell the next level up after (hours; 0 = never)' },
  'parties.require_documents': { group: 'general', kind: 'choice', choices: ['yes', 'no'], label: 'New parties need their documents (GST certificate or no-GST declaration, PAN card, and for vendors a cancelled cheque); Accounts verifies only with them' },
  'parties.expired_docs': { group: 'general', kind: 'choice', choices: ['block', 'warn', 'off'], label: 'When a party\'s document has expired: block = no new orders, quotations, purchase orders or RFQs with them until it is renewed (business already agreed carries on); warn = a warning only; off = nothing' },
  'parties.expiry_remind_days': { group: 'general', kind: 'int', min: 0, max: 180, label: 'Days before a document expires to remind the party and the staff (0 = only on the day)' },
  'parties.expiry_exception_levels': { group: 'general', kind: 'list', choices: ['L1', 'L2', 'L3'], label: 'Levels that may let business with a party carry on although a document has expired (people with the right to decide it)' },
  'parties.read_documents': { group: 'general', kind: 'choice', choices: ['yes', 'no'], label: 'Read the text of uploaded party documents (GST, PAN, cheque) to check them against what was entered: Google Drive reads photos and PDFs inside this account' },
  'home.grouping': { group: 'general', kind: 'choice', choices: ['flat', 'grouped'], label: 'Home screen: all icons, or grouped by department (each person can change their own)' },
  'fund.reg_80g': { group: 'payments', kind: 'text', label: 'Donations: our 80G registration number, printed on receipts (none = not printed)' },   // Drop 21.18
  'loan.renew_days': { group: 'payments', kind: 'number', min: 1, max: 120, label: 'Insurance policies: days before renewal to remind' }   // Drop 21.16
};
var SETTING_HIDDEN_ = /^(brand\.|ledger\.|product\.|stock\.auto_indent$|purchase\.(spot_min_quotes|spot_repeat_limit|emergency_record_hours)$)/;   // colours live on the Company page; ledgers are chosen by DigiTrans at set-up; Drop 7.2: no automatic requests; Drop 23: the old spot and emergency tracks' settings (kept for orders from before)

function apiSettings_(p, user) {
  var names = {}, people = {}; Store.all('mdm.user', true).forEach(function (x) { names[x.id] = x.display_name; if (!dtBool_(x.is_protected)) people[x.id] = true; });
  var rows = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && !SETTING_HIDDEN_.test(x.key); }).map(function (x) {
    var by = Number(x.version) > 1 && people[x.updated_by] ? x.updated_by : '';   // Drop 19.54: last changed by a person here (not an upgrade or the DigiTrans account)
    var sp = SETTING_SPEC[x.key] || { group: String(x.key).split('.')[0], kind: 'text', label: x.key };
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
  if (!r || SETTING_HIDDEN_.test(r.key)) throw new DtError('not_found', 'Not found');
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
  var cats = Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }).map(function (c) { return { id: c.id, name: c.name }; });
  var users = Store.find('mdm.user', function (u) { return u.status === 'active' && !dtBool_(u.is_protected); }).map(function (u) { return { id: u.id, name: u.display_name }; });
  return { rules: !dtDeptRulesHidden_(user), categories: cats, users: users, departments: Store.all('mdm.department').sort(function (a, b) { return a.code.localeCompare(b.code); }).map(function (d) {
    var allowed = []; try { allowed = d.allowed_category_ids ? JSON.parse(d.allowed_category_ids) : []; } catch (e) { allowed = []; }
    return { code: d.code, version: d.version, name: d.name, head: d.head_user_id || '', approval: d.head_approval || 'above_amount', above: d.head_approval_above === '' ? '' : dtNum_(d.head_approval_above),
      stockItems: dtBool_(d.head_approval_stock_items), categories: allowed, nonCatalogue: d.non_catalogue_allowed === '' || d.non_catalogue_allowed == null ? true : dtBool_(d.non_catalogue_allowed) };
  }) };
}

function apiDepartmentSave_(p, user) {
  var d = Store.find('mdm.department', function (x) { return x.code === p.code; })[0]; if (!d) throw new DtError('not_found', 'Not found');
  var errs = [];
  if (['always', 'above_amount', 'never'].indexOf(p.approval) < 0) errs.push({ field: 'approval', message: 'Pick always, above an amount, or never' });
  if (p.approval === 'above_amount' && p.above !== '' && p.above != null && !(Number(p.above) >= 0)) errs.push({ field: 'above', message: 'Enter an amount' });
  if (p.head && !Store.get('mdm.user', p.head)) errs.push({ field: 'head', message: 'Unknown person' });
  var cats = (p.categories || []).filter(function (id) { return Store.get('mdm.item_category', id); });
  var rulesOff = dtDeptRulesHidden_(user);   // Drop 22: the request rules belong to the purchase desk; with it off they keep what they were
  if (rulesOff) errs = errs.filter(function (e) { return e.field !== 'approval' && e.field !== 'above'; });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('department_rules', user, function (tx) {
    var ch = { name: String(p.name || d.name).trim() || d.name, head_user_id: p.head || '' };
    if (!rulesOff) Object.assign(ch, { head_approval: p.approval, head_approval_above: p.approval === 'above_amount' && p.above !== '' && p.above != null ? Number(p.above) : '',
      head_approval_stock_items: !!p.stockItems, allowed_category_ids: cats.length ? JSON.stringify(cats) : '', non_catalogue_allowed: p.nonCatalogue !== false });
    tx.update('mdm.department', d.id, ch, p.version);
  });
  return apiDepartments_({}, user);
}

/** Drop 22: department rules are the rules of requests to buy (purchase.purchase_request). */
function dtDeptRulesHidden_(user) { return Store.leftOut('purchase.purchase_request'); }   // finance: requests to buy are the Purchase app's

// ---------------------------------------------------------------- approval limits
/** An approval type whose document (source_table) this app leaves out is not shown. */
function dtLimitHidden_(user, t) { return !!(t.source_table && Store.leftOut(t.source_table)); }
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
