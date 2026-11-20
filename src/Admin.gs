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
var SETTING_SPEC = {
  'purchase.allowed_tracks': { group: 'purchase', kind: 'list', choices: ['direct', 'standard', 'rfq', 'spot', 'emergency'], label: 'Purchase tracks in use' },
  'purchase.default_track': { group: 'purchase', kind: 'choice', choices: ['direct', 'standard', 'rfq', 'spot', 'emergency'], label: 'Track a new order starts with' },
  'purchase.quotes_above': { group: 'purchase', kind: 'amount', label: 'Quotes needed above (₹, before GST)' },
  'purchase.min_quotes': { group: 'purchase', kind: 'int', min: 0, max: 10, label: 'Quotes needed (direct and RFQ)' },
  'purchase.spot_min_quotes': { group: 'purchase', kind: 'int', min: 0, max: 10, label: 'Quotes needed for a spot purchase' },
  'purchase.rfq_min_vendors': { group: 'purchase', kind: 'int', min: 1, max: 20, label: 'Vendors to invite on an RFQ' },
  'purchase.spot_repeat_limit': { group: 'purchase', kind: 'int', min: 0, max: 20, label: 'Spot buys from one vendor in 90 days before a rate contract is suggested' },
  'purchase.emergency_record_hours': { group: 'purchase', kind: 'int', min: 1, max: 168, label: 'Hours to record an oral emergency approval in writing' },
  'purchase.vendor_approval': { group: 'purchase', kind: 'choice', choices: ['simple', 'two_level'], label: 'Vendor approval: simple (Accounts verifies) or two levels (Purchase head, then GM)' },
  'purchase.enforce_vendor_items': { group: 'purchase', kind: 'choice', choices: ['no', 'yes'], label: 'Order only items linked to the vendor' },
  'purchase.contract_alert_days': { group: 'purchase', kind: 'int', min: 0, max: 365, label: 'Warn this many days before a rate contract ends' },
  'purchase.document_alert_days': { group: 'purchase', kind: 'int', min: 0, max: 365, label: 'Warn this many days before a vendor document lapses' },
  'purchase.rate_tolerance_pct': { group: 'matching', kind: 'number', min: 0, max: 50, label: 'Bill rate tolerance (%)' },
  'purchase.rate_tolerance_amount': { group: 'matching', kind: 'amount', label: 'Bill rate tolerance (₹ per unit)' },
  'purchase.duplicate_window_days': { group: 'indenting', kind: 'int', min: 0, max: 90, label: 'Warn of a duplicate request within (days)' },
  'purchase.ack_hours': { group: 'indenting', kind: 'int', min: 1, max: 240, label: 'Purchase acknowledges a request within (hours)' },
  'cash.payment_limit': { group: 'payments', kind: 'amount', label: 'Cash payment limit to one party in a day (₹)' },
  'email.daily_cap': { group: 'general', kind: 'int', min: 0, max: 1500, label: 'Emails a day at most' },
  'ui.languages': { group: 'general', kind: 'text', label: 'Languages offered (en, hi, ml)' },
  'purchase.top_tier_recommend': { group: 'purchase', kind: 'choice', choices: ['no', 'yes'], label: 'Above the last approval tier, the General Manager recommends before the owner decides' },
  'purchase.inspection_by': { group: 'receiving', kind: 'choice', choices: ['inspector', 'receiver'], label: 'Who fills the receiving checklist' },
  'purchase.gate_entry_required': { group: 'receiving', kind: 'choice', choices: ['no', 'yes'], label: 'Log every delivery at the gate before receiving it' },
  'purchase.short_supply_pct': { group: 'receiving', kind: 'int', min: 50, max: 100, label: 'Short supply when accepted is below (% of challan)' },
  'purchase.payment_mode': { group: 'payments', kind: 'choice', choices: ['pay_here', 'queue'], label: 'Vendor payments: paid in DigiTrans, or a queue that Accounts confirms' },
  'sampling.enabled': { group: 'sampling', kind: 'choice', choices: ['no', 'yes'], label: 'Random lab sampling' },
  'sampling.base_rate_pct': { group: 'sampling', kind: 'number', min: 0, max: 100, label: 'Chance a delivery line is sampled (%)' },
  'sampling.new_vendor_n': { group: 'sampling', kind: 'int', min: 0, max: 50, label: 'First deliveries of a new vendor always sampled' },
  'sampling.watch_multiplier': { group: 'sampling', kind: 'number', min: 1, max: 10, label: 'Chance multiplied for vendors on watch' },
  'sampling.failure_multiplier': { group: 'sampling', kind: 'number', min: 1, max: 10, label: 'Chance multiplied after a lab failure' },
  'sampling.failure_deliveries': { group: 'sampling', kind: 'int', min: 0, max: 50, label: '…for this many deliveries' },
  'sampling.max_gap': { group: 'sampling', kind: 'int', min: 0, max: 100, label: 'Never more than this many deliveries of a vendor\'s item unsampled' },
  'sampling.value_above': { group: 'sampling', kind: 'amount', label: 'Higher chance for deliveries above (₹)' },
  'sampling.value_multiplier': { group: 'sampling', kind: 'number', min: 1, max: 10, label: '…multiplied by' },
  'sampling.capacity_week': { group: 'sampling', kind: 'int', min: 0, max: 500, label: 'Samples the lab can take a week (0 = no limit)' },
  'sampling.tat_days': { group: 'sampling', kind: 'int', min: 1, max: 90, label: 'Lab report expected within (days)' },
  'sampling.escalation_days': { group: 'sampling', kind: 'int', min: 1, max: 180, label: 'Overdue report escalated after (days)' },
  'sampling.escalate_to': { group: 'sampling', kind: 'choice', choices: ['STORE_MGR', 'GM', 'OWNER'], label: 'Overdue lab reports go to' },
  'sampling.blind': { group: 'sampling', kind: 'choice', choices: ['yes', 'no'], label: 'Hide the vendor from the lab' },
  'sampling.payment_hold': { group: 'sampling', kind: 'choice', choices: ['no', 'yes'], label: 'Hold payment while a sample is at the lab' },
  'sampling.retention_days': { group: 'sampling', kind: 'int', min: 0, max: 730, label: 'Keep the counter-sample for (days)' },
  'stock.mode': { group: 'stock', kind: 'choice', choices: ['ledger', 'daily_count'], label: 'Stock position: running ledger, or a day-end count' },
  'stock.count_open_time': { group: 'stock', kind: 'time', label: 'Day-end sheet opens at' },
  'stock.count_cutoff': { group: 'stock', kind: 'time', label: 'Day-end counts committed by' },
  'stock.escalate_to': { group: 'stock', kind: 'choice', choices: ['STORE_MGR', 'GM', 'OWNER'], label: 'A missed day-end count goes to' },
  'stock.usage_tolerance_pct': { group: 'stock', kind: 'int', min: 0, max: 500, label: 'Flag usage that differs from the 30-day average by (%)' },
  'stock.stale_days': { group: 'stock', kind: 'int', min: 1, max: 90, label: 'Flag a count unchanged for (days)' },
  'stock.second_level': { group: 'stock', kind: 'choice', choices: ['yes', 'no'], label: 'Flagged lines verified by the Purchase head before commit' },
  'stock.recount_day': { group: 'stock', kind: 'int', min: 0, max: 28, label: 'Full recount on this day of the month (0 = none)' },
  'score.weight_otd': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: on-time delivery' },
  'score.weight_rejection': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: rejection at receiving' },
  'score.weight_short': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: short supply' },
  'score.weight_invoice': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: bill accuracy' },
  'score.weight_coa': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: CoA with delivery' },
  'score.weight_checklist': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: receiving checks passed' },
  'score.weight_lab': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: lab results' },
  'score.watch_below': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Vendor goes on watch below this score' },
  'tds.enabled': { group: 'tds', kind: 'choice', choices: ['no', 'yes'], label: 'Deduct TDS from vendor bills (vendors with a TDS code)' },
  'landed.lookback_days': { group: 'purchase', kind: 'int', min: 7, max: 730, label: 'Receipts offered for freight and charges (days back)' },
  'jobwork.return_months': { group: 'jobwork', kind: 'int', min: 1, max: 12, label: 'Material sent for job work is due back within (months)' },
  'jobwork.return_alert_days': { group: 'jobwork', kind: 'int', min: 1, max: 120, label: 'Warn this many days before job work material is due back' },
  'backup.enabled': { group: 'general', kind: 'choice', choices: ['yes', 'no'], label: 'Copy every spreadsheet to the backup folder each night' },
  'backup.keep_days': { group: 'general', kind: 'int', min: 3, max: 120, label: 'Keep nightly backups for (days)' },
  'reminders.enabled': { group: 'general', kind: 'choice', choices: ['yes', 'no'], label: 'Send morning reminders (bills to pay, overdue customers)' },
  'reminders.payables_days': { group: 'payments', kind: 'int', min: 1, max: 15, label: 'Remind about bills due within (days)' },
  'approvals.remind_hours': { group: 'general', kind: 'int', min: 0, max: 240, label: 'Remind approvers after (hours; 0 = no reminders)' },
  'approvals.escalate_hours': { group: 'general', kind: 'int', min: 0, max: 720, label: 'Tell the next level up after (hours; 0 = never)' },
  'parties.require_documents': { group: 'general', kind: 'choice', choices: ['yes', 'no'], label: 'New parties need their documents (GST certificate or no-GST declaration, PAN card, and for vendors a cancelled cheque); Accounts verifies only with them' },
  'home.grouping': { group: 'general', kind: 'choice', choices: ['flat', 'grouped'], label: 'Home screen: all icons, or grouped by department (each person can change their own)' },
  'freight.cash_limit': { group: 'purchase', kind: 'amount', label: 'Cash to one transporter in a day, at most (₹; Income Tax s.40A(3A))' }
};
var SETTING_HIDDEN_ = /^(brand\.|ledger\.|stock\.auto_indent$)/;   // colours live on the Company page; ledgers are chosen by DigiTrans at set-up; Drop 7.2: no automatic requests

function apiSettings_(p, user) {
  var names = {}; Store.all('mdm.user', true).forEach(function (x) { names[x.id] = x.display_name; });
  var rows = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && !SETTING_HIDDEN_.test(x.key); }).map(function (x) {
    var sp = SETTING_SPEC[x.key] || { group: String(x.key).split('.')[0], kind: 'text', label: x.key };
    return { key: x.key, version: x.version, value: x.value, next: x.next_value || '', from: x.next_effective_from || '', group: sp.group, kind: sp.kind, choices: sp.choices || null, label: sp.label,
      locked: dtBool_(x.locked_by_digitrans) && !user.isDigiTrans };
  }).sort(function (a, b) { return a.group.localeCompare(b.group) || a.label.localeCompare(b.label); });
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
  if (r.key === 'purchase.default_track') {
    var allowed = String(Config.setting(user.companyId, 'purchase.allowed_tracks', 'direct')).split(',');
    if (allowed.indexOf(v) < 0) throw new DtError('invalid', 'invalid', [{ field: r.key, message: 'That track is not in use: add it to the tracks in use first' }]);
  }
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
  return { categories: cats, users: users, departments: Store.all('mdm.department').sort(function (a, b) { return a.code.localeCompare(b.code); }).map(function (d) {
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
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('department_rules', user, function (tx) {
    tx.update('mdm.department', d.id, { name: String(p.name || d.name).trim() || d.name, head_user_id: p.head || '', head_approval: p.approval, head_approval_above: p.approval === 'above_amount' && p.above !== '' && p.above != null ? Number(p.above) : '',
      head_approval_stock_items: !!p.stockItems, allowed_category_ids: cats.length ? JSON.stringify(cats) : '', non_catalogue_allowed: p.nonCatalogue !== false }, p.version);
  });
  return apiDepartments_({}, user);
}

// ---------------------------------------------------------------- approval limits
function apiLimits_(p, user) {
  var tts = Store.find('mdm.transaction_type', function (t) { return t.kind === 'limit'; });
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
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === p.code && t.kind === 'limit'; })[0]; if (!tt) throw new DtError('not_found', 'Not found');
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
