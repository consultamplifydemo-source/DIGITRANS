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
  if (!dtMayManageUser_(user, u)) throw new DtError('no_access', 'This person holds a role at your level or above: the Super admin changes their access');   // roles pass 5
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
  // Drop 25: the person's dashboard widgets, for an admin who may set and lock them (same rules as dash.setFor)
  var widgets = null;
  if (typeof dtDashWidgetsFor_ === 'function' && (user.isDigiTrans || user.can('mdm.user_widget.lock'))) { try { widgets = dtDashWidgetsFor_(dtDashSetTarget_({ userId: u.id }, user)); } catch (e) { widgets = null; } }
  return { user: { id: u.id, name: u.display_name, login: u.login, roles: roles }, widgets: widgets,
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
  dtList_(p.changes, 'changes').forEach(function (c) { if (feat[c.code]) want[c.code] = c.state; });
  // hiding a module is one record for the whole module, so features added to it later (by an upgrade) stay hidden too
  dtList_(p.hide, 'hide').forEach(function (mc) { cur.modules.filter(function (m) { return m.code === mc && m.visible; }).forEach(function (m) { hideMods.push(m.code); }); });
  dtList_(p.show, 'show').forEach(function (mc) { cur.modules.filter(function (m) { return m.code === mc && !m.visible && !m.empty; }).forEach(function (m) {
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
  'purchase.allowed_tracks': { group: 'purchase', kind: 'list', choices: ['direct', 'standard', 'rfq'], label: 'Purchase tracks in use' },   // Drop 23: spot and emergency are Spot or emergency buy (QuickBuy.gs)
  'purchase.default_track': { group: 'purchase', kind: 'choice', choices: ['direct', 'standard', 'rfq'], label: 'Track a new order starts with' },
  'purchase.quotes_above': { group: 'purchase', kind: 'amount', label: 'Quotes needed above (₹, before GST)' },
  'purchase.min_quotes': { group: 'purchase', kind: 'int', min: 0, max: 10, label: 'Quotes needed (direct and RFQ)' },
  'purchase.rfq_min_vendors': { group: 'purchase', kind: 'int', min: 1, max: 20, label: 'Vendors to invite on an RFQ' },
  'purchase.vendor_approval': { group: 'purchase', kind: 'choice', choices: ['simple', 'two_level'], label: 'Vendor approval: simple (Accounts verifies) or two levels (Purchase head, then GM)' },
  'purchase.enforce_vendor_items': { group: 'purchase', kind: 'choice', choices: ['no', 'yes'], label: 'Order only items linked to the vendor' },
  'quick.spot_cap': { group: 'purchase', kind: 'amount', label: 'Spot purchase: most it may cost, with GST (₹)' },   // Drop 23
  'quick.emergency_cap': { group: 'purchase', kind: 'amount', label: 'Emergency purchase: most it may cost, with GST (₹)' },
  'quick.company_pays_above': { group: 'purchase', kind: 'amount', label: 'Spot and emergency purchases: Accounts pays the shop directly above (₹)' },
  'quick.per_person_limit': { group: 'purchase', kind: 'int', min: 0, max: 50, label: 'Spot and emergency purchases one person may raise in the period' },
  'quick.period_days': { group: 'purchase', kind: 'int', min: 1, max: 365, label: 'Spot and emergency purchases: the period for the limit and for the same item (days)' },
  'quick.bill_hours': { group: 'purchase', kind: 'int', min: 1, max: 168, label: 'Emergency purchase: hours to enter the bill after raising it' },
  'quick.review_days': { group: 'purchase', kind: 'int', min: 1, max: 90, label: 'Emergency purchase: days until it is reviewed' },
  'quick.vendor_after': { group: 'purchase', kind: 'int', min: 1, max: 50, label: 'A shop used more than this many times in the period is flagged to become a vendor' },
  'quick.vendor_days': { group: 'purchase', kind: 'int', min: 1, max: 365, label: 'Days counted for flagging a shop as a vendor' },
  'quick.kinds': { group: 'purchase', kind: 'text', label: 'Spot and emergency purchases: what they may be for (codes, comma-separated)' },
  'quick.no_approver_levels': { group: 'purchase', kind: 'text', label: 'Spot and emergency purchases: levels that need no approver (comma-separated, e.g. L1,L2; none = everyone needs one)' },   // Drop 23.2
  'purchase.self_approve_levels': { group: 'purchase', kind: 'text', levels: true, label: 'Purchase orders: levels approved as they send (and cancelling at once); everyone else goes to Approvals, never to themselves (comma-separated, e.g. L1; none = nobody)' },   // Drop 24
  'quick.refused_kinds': { group: 'purchase', kind: 'text', label: 'Spot and emergency purchases: what is refused, use an expense claim (codes, comma-separated)' },
  'purchase.contract_alert_days': { group: 'purchase', kind: 'int', min: 0, max: 365, label: 'Warn this many days before a rate contract ends' },
  'purchase.document_alert_days': { group: 'purchase', kind: 'int', min: 0, max: 365, label: 'Warn this many days before a vendor document lapses' },
  'purchase.rate_tolerance_pct': { group: 'matching', kind: 'number', min: 0, max: 50, label: 'Bill rate tolerance (%)' },
  'purchase.rate_tolerance_amount': { group: 'matching', kind: 'amount', label: 'Bill rate tolerance (₹ per unit)' },
  'purchase.duplicate_window_days': { group: 'indenting', kind: 'int', min: 0, max: 90, label: 'Warn of a duplicate request within (days)' },
  'purchase.ack_hours': { group: 'indenting', kind: 'int', min: 1, max: 240, label: 'Purchase acknowledges a request within (hours)' },
  'cash.payment_limit': { group: 'payments', kind: 'amount', label: 'Cash payment limit to one party in a day (₹)' },
  'prod.over_pct': { group: 'stock', kind: 'int', min: 0, max: 100, label: 'Production: output may be more than planned by (%)' },
  'mrp.buy_days': { group: 'stock', kind: 'int', min: 0, max: 180, label: 'Material planning: days to buy an item whose vendor has no days set' },
  'pos.receipt_width': { group: 'sales', kind: 'choice', choices: ['58', '80'], label: 'Counter: receipt paper width (mm) for thermal printers' },   // Drop 19.2
  'bank.overdraw': { group: 'payments', kind: 'choice', choices: ['off', 'warn', 'block'], label: 'Bank and cash: a payment that takes an account beyond its overdraft or cash credit limit (or below nil when it has none)' },   // Drop 19.13
  'rfq.sealed': { group: 'purchase', kind: 'choice', choices: ['yes', 'no'], label: 'Vendor portal: quotes stay sealed until the reply-by date of the RFQ (no = people allowed to see them early can)' },   // Drop 19.78
  'vendor.portal_days': { group: 'purchase', kind: 'int', min: 7, max: 1095, label: 'Vendor portal: the link of a vendor works this many days' },
  'vendor.register_on': { group: 'purchase', kind: 'choice', choices: ['no', 'yes'], label: 'Vendor portal: new vendors may register through the registration link' },
  'vendor.register_per_hour': { group: 'purchase', kind: 'int', min: 1, max: 100, label: 'Vendor portal: at most this many registrations an hour' },
  'rfq.weight_delivery': { group: 'purchase', kind: 'number', min: 0, max: 100, label: 'Quotes, secondary score: weight of delivery time (landed cost still decides)' },   // Drop 19.11
  'rfq.weight_payment': { group: 'purchase', kind: 'number', min: 0, max: 100, label: 'Quotes, secondary score: weight of payment terms' },
  'rfq.weight_vendor': { group: 'purchase', kind: 'number', min: 0, max: 100, label: 'Quotes, secondary score: weight of the monthly vendor score (all three 0 = not shown)' },
  'book.online': { group: 'sales', kind: 'choice', choices: ['no', 'yes'], label: 'Online booking: customers may ask for appointments and stays from the booking link' },   // Drop 19.77
  'book.days_ahead': { group: 'sales', kind: 'int', min: 1, max: 365, label: 'Online booking: how many days ahead a customer may book' },
  'book.open_per_phone': { group: 'sales', kind: 'int', min: 1, max: 20, label: 'Online booking: requests waiting from one mobile at a time' },
  'book.per_hour': { group: 'sales', kind: 'int', min: 1, max: 500, label: 'Online booking: at most this many requests an hour' },
  'book.escalate_minutes': { group: 'sales', kind: 'int', min: 0, max: 1440, label: 'Online booking: minutes before a request waiting for confirmation goes to the next level (0 = never)' },
  'book.lead_minutes': { group: 'sales', kind: 'int', min: 0, max: 2880, label: 'Online booking: the soonest an appointment may start, in minutes from now' },
  'book.terms': { group: 'sales', kind: 'text', label: 'Online booking: a note shown on the booking page (none = no note)' },
  'pos.credit_sales': { group: 'sales', kind: 'choice', choices: ['yes', 'no'], label: 'Counter: a named customer with a credit limit may pay later (on credit)' },   // Drop 19.9
  'sla.urgent': { group: 'sales', kind: 'text', label: 'Tickets: answer / solve in working hours, urgent (1/4)' },
  'sla.high': { group: 'sales', kind: 'text', label: 'Tickets: answer / solve, high' },
  'sla.normal': { group: 'sales', kind: 'text', label: 'Tickets: answer / solve, normal' },
  'sla.low': { group: 'sales', kind: 'text', label: 'Tickets: answer / solve, low' },
  'sla.days': { group: 'sales', kind: 'text', label: 'Tickets: working days (0 Sunday to 6 Saturday)' },
  'sla.from': { group: 'sales', kind: 'text', label: 'Tickets: work starts at' },
  'sla.to': { group: 'sales', kind: 'text', label: 'Tickets: work ends at' },
  'ticket.close_days': { group: 'sales', kind: 'int', min: 0, max: 90, label: 'Tickets: close a solved one after (days), 0 = never by itself' },
  'commission.who': { group: 'sales', kind: 'choice', choices: ['maker', 'salesperson'], label: 'Commission: a sale belongs to who made the order, or to the salesperson of the customer' },
  'text.capitals': { group: 'general', kind: 'choice', choices: ['first', 'all'], words: { first: 'capital_first_letter', all: 'all_capitals' }, label: 'Typed text is saved with. With all capitals, the records already here are put in capitals within a few hours; changing back does not undo them' },   // 21 Dec 2026
  'pdf.footer': { group: 'documents', kind: 'text', label: 'A line at the foot of every PDF document; none = no line' },
  'pdf.show_bank': { group: 'documents', kind: 'choice', choices: ['yes', 'no'], label: 'Print the bank for receipts on orders, proforma and tax invoices' },
  'pdf.invoice_copies': { group: 'documents', kind: 'choice', choices: ['original', 'three'], label: 'Tax invoice PDF: original only, or original, duplicate and triplicate' },
  'pdf.terms_sales': { group: 'documents', kind: 'text', label: 'Terms printed on order confirmations, proforma and tax invoices; none = no terms' },
  'pdf.terms_purchase': { group: 'documents', kind: 'text', label: 'Terms printed on purchase orders; none = no terms' },
  'quote.valid_days': { group: 'sales', kind: 'int', min: 1, max: 365, label: 'Quotations are valid for (days)' },
  'quote.terms': { group: 'sales', kind: 'text', label: 'Terms printed on quotations; none = no terms' },
  'crm.idle_days': { group: 'sales', kind: 'int', min: 1, max: 90, label: 'Leads: not touched for (days)' },
  'sales.prices_include_tax': { group: 'sales', kind: 'choice', choices: ['no', 'yes'], label: 'Order prices include GST by default' },
  'export.under_lut': { group: 'sales', kind: 'choice', choices: ['no', 'yes'], label: 'Exports under a Letter of Undertaking (no IGST)' },
  'email.daily_cap': { group: 'general', kind: 'int', min: 0, max: 1500, label: 'Emails a day at most' },
  'ui.languages': { group: 'general', kind: 'text', label: 'Languages offered (en, hi, ml)' },
  'purchase.top_tier_recommend': { group: 'purchase', kind: 'choice', choices: ['no', 'yes'], label: 'Above the last approval tier, the General Manager recommends before the owner decides' },
  'purchase.receive_own_order': { group: 'receiving', kind: 'choice', choices: ['no', 'yes'], label: 'The person who raised a purchase order may receive its goods (for a small firm with one person buying and receiving; logged on the receipt)' },   // Drop 19.31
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
  'stock.early_warning_pct': { group: 'stock', kind: 'int', min: 0, max: 300, label: 'Early warning at this % of the reorder level (e.g. 120; 0 = off)' },
  'stock.adjust_approval_above': { group: 'stock', kind: 'amount', label: 'Stock adjustments worth more than this (₹) wait for approval (0 = every one)' },
  'transfer.eway_limit': { group: 'stock', kind: 'amount', label: 'Goods sent to another branch worth more than this (₹) need an e-way bill number (0 = never asked)' },
  'transfer.cross_gstin': { group: 'stock', kind: 'choice', choices: ['refuse', 'allow'], label: 'Moving goods to a branch with another GSTIN (a taxable supply): refuse, or allow and flag' },
  'batch.fefo_strict': { group: 'stock', kind: 'choice', choices: ['no', 'yes'], label: 'Batches must go out earliest due first (only the store manager may take another)' },
  'batch.expiry_warn_days': { group: 'stock', kind: 'int', min: 0, max: 365, label: 'Warn about a batch this many days before it expires (0 = off)' },
  'batch.quarantine_on_receipt': { group: 'stock', kind: 'choice', choices: ['no', 'yes'], label: 'A new batch waits in quarantine until it is released' },
  'storage.params': { group: 'stock', kind: 'list', choices: ['temperature', 'humidity', 'class', 'hazard', 'odour', 'allergens', 'keep_away', 'light', 'cold_chain', 'pests', 'stacking'], label: 'Storage conditions in use on items' },
  'storage.check': { group: 'stock', kind: 'choice', choices: ['off', 'advise', 'block'], label: 'When goods are put where their storage conditions are not met: warn and ask, or refuse (the store manager may still place them)' },
  'storage.hold_on_breach': { group: 'stock', kind: 'choice', choices: ['no', 'yes'], label: 'Put batches on hold when a storage reading is out of range'},
  'count.blind': { group: 'stock', kind: 'choice', choices: ['yes', 'no'], label: 'Stock counts are blind: the people counting do not see the book quantity' },
  'count.freeze_full': { group: 'stock', kind: 'choice', choices: ['yes', 'no'], label: 'A full count stops goods moving in the places being counted until it is sent' },
  'count.recount_other': { group: 'stock', kind: 'choice', choices: ['no', 'yes'], label: 'Stock counts: a line sent back for a recount must be counted by someone other than the first counter' },   // Drop 19.23
  'count.recount_above_pct': { group: 'stock', kind: 'int', min: 0, max: 100, label: 'Mark a counted line to check when it differs from the book by more than this %' },
  'count.abc_a_pct': { group: 'stock', kind: 'int', min: 1, max: 99, label: 'Class A: the items making up this % of the usage value' },
  'count.abc_b_pct': { group: 'stock', kind: 'int', min: 1, max: 100, label: 'Class B: up to this % of the usage value (the rest are C)' },
  'count.days_a': { group: 'stock', kind: 'int', min: 1, max: 366, label: 'Count class A items every this many days' },
  'count.days_b': { group: 'stock', kind: 'int', min: 1, max: 366, label: 'Count class B items every this many days' },
  'count.days_c': { group: 'stock', kind: 'int', min: 1, max: 730, label: 'Count class C items every this many days' },
  'count.cycle_per_day': { group: 'stock', kind: 'int', min: 1, max: 500, label: 'Items in one cycle count from the plan' },
  'pick.required': { group: 'stock', kind: 'choice', choices: ['no', 'issues', 'deliveries', 'all'], label: 'Goods out of a store with places inside it go only through a pick list' },
  'pick.scan': { group: 'stock', kind: 'choice', choices: ['none', 'place', 'place_batch'], label: 'What the picker scans to confirm a line' },
  'pack.required': { group: 'stock', kind: 'choice', choices: ['yes', 'no'], label: 'A delivery from a pick list needs everything picked packed' },
  'capacity.check': { group: 'stock', kind: 'choice', choices: ['off', 'advise', 'block'], label: 'Placing goods beyond what a place holds' },
  'stores.daily_report': { group: 'stock', kind: 'choice', choices: ['yes', 'no'], label: 'E-mail the stores report each morning' },
  'stores.report_roles': { group: 'stock', kind: 'list', choices: ['STORE_MGR', 'STOREKEEPER', 'PURCHASE_EXEC', 'PROD_SUP', 'OWNER', 'GM', 'ACC_MGR'], label: 'Who gets the stores report (their sign-in or work e-mail)' },
  'stock.slow_days': { group: 'stock', kind: 'int', min: 7, max: 730, label: 'Stock not used for this many days is slow-moving' },
  'stock.non_moving_days': { group: 'stock', kind: 'int', min: 30, max: 1825, label: 'Stock not used for this many days is non-moving' },
  'score.weight_otd': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: on-time delivery' },
  'score.weight_rejection': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: rejection at receiving' },
  'score.weight_short': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: short supply' },
  'score.weight_invoice': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: bill accuracy' },
  'score.weight_coa': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: CoA with delivery' },
  'score.weight_checklist': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: receiving checks passed' },
  'score.weight_lab': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Weight: lab results' },
  'score.watch_below': { group: 'scoring', kind: 'int', min: 0, max: 100, label: 'Vendor goes on watch below this score' },
  'loan.remind_days': { group: 'payments', kind: 'int', min: 0, max: 60, label: 'Remind about a loan instalment this many days before' },
  'loan.cash_limit': { group: 'payments', kind: 'amount', label: 'Loans: no cash from this amount (Income-tax Act 2025, sections 185 and 188)' },
  'invest.remind_days': { group: 'payments', kind: 'int', min: 0, max: 90, label: 'Remind about an investment this many days before it matures' },
  'fx.realise_months': { group: 'payments', kind: 'int', min: 1, max: 36, label: 'Export money must come in within this many months of the bill (FEMA)' },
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
  'landed.lookback_days': { group: 'purchase', kind: 'int', min: 7, max: 730, label: 'Receipts offered for freight and charges (days back)' },
  'jobwork.return_months': { group: 'jobwork', kind: 'int', min: 1, max: 12, label: 'Material sent for job work is due back within (months)' },
  'jobwork.return_alert_days': { group: 'jobwork', kind: 'int', min: 1, max: 120, label: 'Warn this many days before job work material is due back' },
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
  'gst.reverse_on_loss': { group: 'payments', kind: 'choice', choices: ['yes', 'no'], label: 'GST: take back the input credit on goods lost, stolen, destroyed or written off (section 17(5)(h))' },
  'gst.loss_reasons': { group: 'payments', kind: 'text', label: 'GST: stock adjustment reasons that take back input credit (codes, comma-separated)' },
  'bank.match_days': { group: 'payments', kind: 'int', min: 0, max: 30, label: 'Bank matching: same amount within this many days' },
  'bank.match_ref_days': { group: 'payments', kind: 'int', min: 1, max: 365, label: 'Bank matching: same amount and cheque or reference number within this many days' },
  'cheque.stale_days': { group: 'payments', kind: 'int', min: 30, max: 365, label: 'A cheque is out of date after (days)' },
  'claim.route': { group: 'payments', kind: 'choice', choices: ['line_accounts', 'accounts'], label: 'Expense claims are checked by: the line manager, then Accounts; or Accounts only' },
  'claim.km_rate': { group: 'payments', kind: 'amount', label: 'Expense claims: own vehicle, paid per km (₹)' },
  'claim.bill_above': { group: 'payments', kind: 'amount', label: 'Expense claims: a bill is needed for an expense above (₹; 0 = always)' },
  'claim.days_limit': { group: 'payments', kind: 'int', min: 0, max: 365, label: 'Expense claims: claim within this many days of spending (0 = no limit)' },
  'reminders.payables_days': { group: 'payments', kind: 'int', min: 1, max: 15, label: 'Remind about bills due within (days)' },
  'reminders.weekday': { group: 'receivables', kind: 'int', min: 0, max: 6, label: 'Day for the overdue-customers reminder (0 Sunday … 6 Saturday)' },
  'returns.disposition': { group: 'returns', kind: 'choice', choices: ['restock', 'quarantine', 'choose'], label: 'Goods customers send back: straight to the store, always to quarantine, or the authorised person chooses' },
  'returns.quarantine_days': { group: 'returns', kind: 'int', min: 1, max: 90, label: 'Remind the Stores head when returned goods wait in quarantine longer than (days)' },
  'returns.scrap_approval_above': { group: 'returns', kind: 'amount', label: 'Scrapping returned goods above this value needs a second person (₹)' },
  'receipts.refund_voucher': { group: 'receivables', kind: 'choice', choices: ['yes', 'no'], label: 'Use refund vouchers (pay back advances and extra receipts)' },
  'approvals.remind_hours': { group: 'general', kind: 'int', min: 0, max: 240, label: 'Remind approvers after (hours; 0 = no reminders)' },
  'approvals.escalate_hours': { group: 'general', kind: 'int', min: 0, max: 720, label: 'Tell the next level up after (hours; 0 = never)' },
  'parties.require_documents': { group: 'general', kind: 'choice', choices: ['yes', 'no'], label: 'New parties need their documents (GST certificate or no-GST declaration, PAN card, and for vendors a cancelled cheque); Accounts verifies only with them' },
  'parties.expired_docs': { group: 'general', kind: 'choice', choices: ['block', 'warn', 'off'], label: 'When a party\'s document has expired: block = no new orders, quotations, purchase orders or RFQs with them until it is renewed (business already agreed carries on); warn = a warning only; off = nothing' },
  'parties.expiry_remind_days': { group: 'general', kind: 'int', min: 0, max: 180, label: 'Days before a document expires to remind the party and the staff (0 = only on the day)' },
  'parties.expiry_exception_levels': { group: 'general', kind: 'list', choices: ['L1', 'L2', 'L3'], label: 'Levels that may let business with a party carry on although a document has expired (people with the right to decide it)' },
  'parties.read_documents': { group: 'general', kind: 'choice', choices: ['yes', 'no'], label: 'Read the text of uploaded party documents (GST, PAN, cheque) to check them against what was entered: Google Drive reads photos and PDFs inside this account' },
  'freight.cash_limit': { group: 'purchase', kind: 'amount', label: 'Cash to one transporter in a day, at most (₹; Income Tax s.40A(3A))' },
  'att.route_regularisation': { group: 'attendance', kind: 'choice', choices: ['line', 'line_hr', 'hr'], label: 'Attendance corrections are decided by: the line manager; the line manager, then HR; or HR' },
  'att.route_short_permission': { group: 'attendance', kind: 'choice', choices: ['line', 'line_hr', 'hr'], label: 'Short permissions are decided by: the line manager; the line manager, then HR; or HR' },
  'att.route_wfh': { group: 'attendance', kind: 'choice', choices: ['line', 'line_hr', 'line_hr_top'], label: 'Work from home is decided by: the line manager; then HR; then the General Manager or owner' },
  'att.mark_absent': { group: 'attendance', kind: 'choice', choices: ['yes', 'no'], label: 'Each night, mark the day for everyone with no record: absent, weekly off or holiday' },
  'att.missed_out_hours': { group: 'attendance', kind: 'int', min: 1, max: 12, label: 'Hours after the shift end with no check-out before it is marked "No check-out"' },
  'att.photo_keep_days': { group: 'attendance', kind: 'int', min: 7, max: 400, label: 'Keep check-in photographs for (days)' },
  'rec.requisition_route': { group: 'recruitment', kind: 'choice', choices: ['top', 'head_top', 'head_hr_top'], label: 'Hiring requests are decided by: management; the department head, then management; or the department head, HR, then management' },   // Drop 20.3
  'fund.reg_80g': { group: 'payments', kind: 'text', label: 'Donations: our 80G registration number, printed on receipts (none = not printed)' },   // Drop 21.18
  'loan.renew_days': { group: 'payments', kind: 'number', min: 1, max: 120, label: 'Insurance policies: days before renewal to remind' },   // Drop 21.16
  'fleet.remind_days': { group: 'stock', kind: 'number', min: 1, max: 90, label: 'Fleet: days before a vehicle insurance, permit, fitness, pollution certificate or road tax runs out to remind' },   // Drop 21.3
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
var SETTING_HIDDEN_ = /^(brand\.|ledger\.|product\.|stock\.auto_indent$|home\.grouping$|purchase\.(spot_min_quotes|spot_repeat_limit|emergency_record_hours)$)/;   // colours live on the Company page; ledgers are chosen by DigiTrans at set-up; Drop 7.2: no automatic requests; Drop 23: the old spot and emergency tracks' settings (kept for orders from before); Drop 25.1: home.grouping (Home always shows departments)

function apiSettings_(p, user) {
  var names = {}, people = {}; Store.all('mdm.user', true).forEach(function (x) { names[x.id] = x.display_name; if (!dtBool_(x.is_protected)) people[x.id] = true; });
  var rows = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && !SETTING_HIDDEN_.test(x.key); }).map(function (x) {
    var by = Number(x.version) > 1 && people[x.updated_by] ? x.updated_by : '';   // Drop 19.54: last changed by a person here (not an upgrade or the DigiTrans account)
    var sp = SETTING_SPEC[x.key] || { group: String(x.key).split('.')[0], kind: 'text', label: x.key };
    if (dtSettingHidden_(user.partsOff, x.key, sp.group)) return null;   // Drop 22: settings of parts that are off are left out
    return { key: x.key, version: x.version, value: x.value, next: x.next_value || '', from: x.next_effective_from || '', group: sp.group, kind: sp.kind, choices: sp.choices || null, words: sp.words || null, label: sp.label,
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
  if (!r || SETTING_HIDDEN_.test(r.key) || dtSettingHidden_(user.partsOff, r.key, (SETTING_SPEC[r.key] || { group: String(r.key).split('.')[0] }).group)) throw new DtError('not_found', 'Not found');
  if (dtBool_(r.locked_by_digitrans) && !user.isDigiTrans) throw new DtError('no_access', 'This setting is locked by DigiTrans');
  var v = dtCheckSetting_(r.key, p.value), from = p.from ? dtDay_(p.from) : null, today = dtDay_();
  if (typeof dtCapsSetting_ === 'function') v = dtCapsSetting_(r.key, v, dtCapsMode_(user.companyId));   // 21 Dec 2026: wording in capitals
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
  var cats = dtList_(p.categories, 'categories').filter(function (id) { return Store.get('mdm.item_category', id); });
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

/** Drop 22: department rules are the rules of requests to buy (purchase.purchase_request, the purchase desk). */
function dtDeptRulesHidden_(user) { return !!(user && user.tableHidden && user.tableHidden('purchase.purchase_request')); }

// ---------------------------------------------------------------- approval limits
/** Drop 22: an approval type is hidden with the parts of its document (source_table): sales_discount sales, purchase_request and purchase_order desk, voucher accounts. */
function dtLimitHidden_(user, t) { return !!(user && user.tableHidden && t.source_table && user.tableHidden(t.source_table)); }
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
  var rules = dtList_(p.rules, 'rules').map(function (r, i) {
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
