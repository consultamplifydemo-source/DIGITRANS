/**
 * DigiTrans — starter data loaded by setupAll(). Each table is seeded only while it is empty.
 * Demo values in [BRACKETS] are placeholders to be replaced on the Company page.
 */
function dtSeed_(fileMap, colsBy, fy, cfg) {
  var log = [];
  var ss = {};
  fileMap.forEach(function (m) { ss[m.schema + (m.fy ? '|fy' : '')] = SpreadsheetApp.openById(m.id); });
  function book(schema) { return schema === 'cfg' ? cfg : ss[schema]; }
  function empty(schema, tab) { return book(schema).getSheetByName(tab).getLastRow() <= 1; }
  var ctx = {};
  function ins(schema, tab, rows) {
    if (!empty(schema, tab)) { return dtReadTab_(book(schema).getSheetByName(tab)).rows; }
    dtSetupInsert_(book(schema), tab, colsBy[schema + '.' + tab], rows, ctx);
    log.push('Seeded ' + schema + '.' + tab + ' (' + rows.length + ')');
    return rows;
  }
  function src(tab) { return dtReadTab_(cfg.getSheetByName('dd_' + tab)).rows; }

  // ---- platform catalogue (config file) ----
  var modules = src('module');
  ins('cfg', 'module', modules.map(function (m) {
    return { code: m.code, name: m.name, kind: m.kind, owner_dept: m.owner_dept, mandatory: dtBool_(m.mandatory), depends_on: m.depends_on ? JSON.stringify(String(m.depends_on).split(',')) : '[]' };
  }));
  var pm = [];
  src('profile_module').forEach(function (p) {
    String(p.default_modules).split(',').forEach(function (m) { pm.push({ profile_code: p.profile_code, module_code: m }); });
  });
  ins('cfg', 'profile_module', pm);
  ins('cfg', 'ui_action', src('ui_action').map(function (a) {
    return { action: a.action, icon: a.icon, module: a.module, caption_en: a.caption_en, caption_hi: a.caption_hi, caption_ml: a.caption_ml };
  }));
  ins('cfg', 'ui_text', src('ui_text').map(function (t) { return { key: t.key, en: t.en, hi: t.hi, ml: t.ml }; }));
  // captions and icons added by later drops: top up the keys that are missing, never overwrite edited ones
  [['ui_text', 'key', function (t) { return { key: t.key, en: t.en, hi: t.hi, ml: t.ml }; }],
   ['ui_action', 'action', function (a) { return { action: a.action, icon: a.icon, module: a.module, caption_en: a.caption_en, caption_hi: a.caption_hi, caption_ml: a.caption_ml }; }]].forEach(function (x) {
    var have = {}; dtReadTab_(cfg.getSheetByName(x[0])).rows.forEach(function (r) { have[r[x[1]]] = true; });
    var add = src(x[0]).filter(function (r) { return !have[r[x[1]]]; }).map(x[2]);
    if (add.length) { dtSetupInsert_(cfg, x[0], colsBy['cfg.' + x[0]], add, ctx); log.push('Added ' + add.length + ' to cfg.' + x[0]); }
  });

  // ---- organisation ----
  ins('mdm', 'department', [
    ['D1', 'Management', 'rpt'], ['D2', 'Finance & Accounts', 'fin'], ['D3', 'Sales & Marketing', 'sales'],
    ['D4', 'Purchase & Stores', 'purchase'], ['D5', 'Operations', 'ops'], ['D6', 'HR & Administration', 'hr']
  ].map(function (d) { return { code: d[0], name: d[1], transaction_schema: d[2] }; }));

  ins('mdm', 'gst_state', GST_STATES_.map(function (s) { return { code: s[0], name: s[1], is_union_territory: s[2] }; }));
  ins('mdm', 'uom', UOMS_.map(function (u) { return { code: u[0], name: u[1], decimals: u[2] }; }));

  // Security catalogue
  var perms = ins('mdm', 'permission', src('permission').map(function (p) {
    return { code: p.code, module: p.module, action: p.action, description: p.description };
  }));
  var roleSrc = src('role');
  var roles = ins('mdm', 'role', roleSrc.map(function (r) {
    return { code: r.code, name: r.name, department_code: r.department, authority_level: r.authority_level, is_system: true };
  }));
  if (empty('mdm', 'role_permission')) {
    var permId = {}; perms.forEach(function (p) { permId[p.code] = p.id; });
    var roleId = {}; roles.forEach(function (r) { roleId[r.code] = r.id; });
    var rp = [];
    src('role_permission').forEach(function (row) {
      Object.keys(roleId).forEach(function (rc) { if (row[rc] === 'Y') rp.push({ role_id: roleId[rc], permission_id: permId[row.permission] }); });
    });
    ins('mdm', 'role_permission', rp);
  }

  // Company, branch, year
  var company = ins('mdm', 'company', [{
    legal_name: '[DEMO COMPANY PVT LTD]', trade_name: '[DEMO COMPANY]', constitution: 'private_ltd', pan: '', pan_last4: '',
    address_line1: '[ADDRESS LINE 1]', city: '[CITY]', state_code: '32', pin_code: '682001', country_code: 'IN',
    fy_start_month: 4, base_currency: 'INR', inventory_method: 'perpetual', lock_frequency: 'monthly', valuation_scope: 'company',
    e_invoicing_applicable: false, credit_grace_days: 7, sign_in_secret: 'pin', default_session_timeout_minutes: 30
  }])[0];
  ctx.companyId = company.id;
  var branch = ins('mdm', 'branch', [{
    name: 'Head office', branch_type: 'head_office', gstin: '', address_line1: '[ADDRESS LINE 1]', city: '[CITY]', state_code: '32',
    pin_code: '682001', country_code: 'IN', opened_on: new Date()
  }])[0];
  ctx.branchId = branch.id;
  ins('mdm', 'company_profile', [{ profile_code: 'T1', is_primary: true, active_from: new Date() }]);
  var r = dtFyRange_(fy);
  var year = ins('mdm', 'fiscal_year', [{ name: fy, start_date: r.start, end_date: r.end, status: 'open' }])[0];

  // DigiTrans Super admin (protected). Temporary PIN 246810, must be changed at first sign-in.
  var salt = dtRandomToken_();
  var dtUser = ins('mdm', 'user', [{
    login: 'digitrans.admin', display_name: 'DigiTrans Super admin', user_kind: 'digitrans', auth_method: 'pin',
    secret_hash: dtHashSecret_('246810', salt), secret_salt: salt, must_change_secret: true, mfa_enabled: false,
    ui_language: 'en', default_branch_id: branch.id, failed_attempts: 0, is_protected: true, status: 'active'
  }])[0];
  ctx.userId = dtUser.id;
  var roleByCode = {}; dtReadTab_(book('mdm').getSheetByName('role')).rows.forEach(function (x) { roleByCode[x.code] = x.id; });
  ins('mdm', 'user_role', [{ user_id: dtUser.id, role_id: roleByCode['DT_SUPER'], company_id: '', branch_id: '', valid_from: new Date() }]);

  // Number series
  ins('mdm', 'number_series', [
    ['sales_order', 'SO/' + fy + '/'], ['delivery', 'DL/' + fy + '/'], ['sales_invoice', 'INV/' + fy + '/'],
    ['receipt', 'RCT/' + fy + '/'], ['journal', 'JV/' + fy + '/'], ['approval', 'APR/' + fy + '/']
  ].map(function (n) { return { document_type: n[0], fiscal_year_id: year.id, prefix: n[1], next_number: 1, padding: 4 }; }));

  // Approvals: the discount rule from the authority matrix
  var tt = ins('mdm', 'transaction_type', [
    { code: 'sales_discount', name: 'Sales discount', kind: 'limit', category: 'commercial', department_code: 'D3', source_table: 'sales.sales_order', limit_unit: 'percent', self_authorise: true, response_hours: 24, budget_check: 'off', approval_fields: '["lines.manual_discount_pct","total_value"]', module: 'C3' },
    { code: 'credit_hold_release', name: 'Release an order from credit hold', kind: 'decision', category: 'financial', department_code: 'D2', source_table: 'sales.sales_order', limit_unit: '', self_authorise: false, response_hours: 4, budget_check: 'off', approval_fields: '["total_value"]', module: 'X10' }
  ]);
  ins('mdm', 'authority_rule', [['L4', 2], ['L3', 5], ['L2', 10]].map(function (a) {
    return { transaction_type_id: tt[0].id, authority_level: a[0], limit_value: a[1], valid_from: r.start, approved_by: dtUser.id };
  }));
  ins('mdm', 'decision_right', [
    { transaction_type_id: tt[1].id, role_code: 'DH', participation: 'P', valid_from: r.start, approved_by: dtUser.id },
    { transaction_type_id: tt[1].id, role_code: 'FN', participation: 'A', valid_from: r.start, approved_by: dtUser.id }
  ]);
  ins('mdm', 'reason_code', [
    ['discount', 'competition', 'Matching a competitor price'], ['discount', 'volume', 'Large order'], ['discount', 'old_stock', 'Old or slow-moving stock'],
    ['cancellation', 'customer_request', 'Customer asked to cancel'], ['cancellation', 'entry_error', 'Entered by mistake'],
    ['lost_sale', 'price', 'Price'], ['lost_sale', 'availability', 'Not in stock'], ['credit_note', 'rate_difference', 'Rate difference']
  ].map(function (x) { return { kind: x[0], code: x[1], label: x[2], active: true }; }));
  ins('mdm', 'payment_term', [['Immediate', 0], ['15 days', 15], ['30 days', 30], ['45 days', 45]].map(function (p) {
    return { name: p[0], days: p[1], basis: 'invoice_date', msme_capped: p[1] > 0 };
  }));

  // Chart of accounts for the slice
  if (empty('mdm', 'ledger_group')) {
    var G = {};
    var ins_force = function (schema, tab, rows) { dtSetupInsert_(book(schema), tab, colsBy[schema + '.' + tab], rows, ctx); };
    function grp(name, parent, nature, order) {
      var row = { name: name, parent_id: parent ? G[parent].id : '', nature: nature, sort_order: order };
      ins_force('mdm', 'ledger_group', [row]); G[name] = row;
    }
    grp('Assets', null, 'asset', 1); grp('Liabilities', null, 'liability', 2); grp('Equity', null, 'equity', 3);
    grp('Income', null, 'income', 4); grp('Expenses', null, 'expense', 5);
    grp('Current assets', 'Assets', 'asset', 11); grp('Sundry debtors', 'Current assets', 'asset', 12);
    grp('Cash and bank', 'Current assets', 'asset', 13); grp('Stock in hand', 'Current assets', 'asset', 14);
    grp('Current liabilities', 'Liabilities', 'liability', 21); grp('Duties and taxes', 'Current liabilities', 'liability', 22);
    grp('Capital and opening balances', 'Equity', 'equity', 31);
    grp('Sales accounts', 'Income', 'income', 41); grp('Direct expenses', 'Expenses', 'expense', 51); grp('Indirect expenses', 'Expenses', 'expense', 52);
    log.push('Seeded mdm.ledger_group (15)');
    var L = [
      ['1100', 'Customers (control)', 'Sundry debtors', 'receivable_control', false], ['1200', 'Cash in hand', 'Cash and bank', 'cash', true],
      ['1210', 'Bank account', 'Cash and bank', 'bank', true], ['1300', 'Stock in hand', 'Stock in hand', 'stock', false],
      ['2100', 'CGST payable', 'Duties and taxes', 'tax', false], ['2110', 'SGST payable', 'Duties and taxes', 'tax', false],
      ['2120', 'IGST payable', 'Duties and taxes', 'tax', false], ['2130', 'Cess payable', 'Duties and taxes', 'tax', false],
      ['2200', 'Customer advances', 'Current liabilities', 'customer_advance', false],
      ['3100', 'Opening balances', 'Capital and opening balances', 'general', true],
      ['4100', 'Sales', 'Sales accounts', 'general', false], ['5100', 'Cost of goods sold', 'Direct expenses', 'general', false],
      ['5900', 'Round off', 'Indirect expenses', 'round_off', false], ['5910', 'Discount allowed', 'Indirect expenses', 'general', false]
    ].map(function (l) { return { code: l[0], name: l[1], ledger_group_id: G[l[2]].id, ledger_type: l[3], cost_centre_required: false, allow_manual_posting: l[4] }; });
    ins('mdm', 'ledger', L);
    var led = {}; L.forEach(function (l) { led[l.code] = l.id; });
    ins('mdm', 'tax_code', [0, 5, 12, 18, 28].map(function (g) {
      return { name: 'GST ' + g + '%', kind: g === 0 ? 'gst_nil' : 'gst', gst_rate: g, cess_rate: 0, valid_from: r.start };
    }));
    ins('mdm', 'bank_account', [
      { ledger_id: led['1200'], account_kind: 'cash', bank_name: '', is_default_receipt: false },
      { ledger_id: led['1210'], account_kind: 'current', bank_name: '[BANK NAME]', is_default_receipt: true }
    ]);
    ins('cfg', 'settings', [
      ['ledger.receivable_control', led['1100'], 'C1'], ['ledger.sales', led['4100'], 'C1'], ['ledger.cogs', led['5100'], 'C1'],
      ['ledger.stock', led['1300'], 'C1'], ['ledger.cgst_output', led['2100'], 'C2'], ['ledger.sgst_output', led['2110'], 'C2'],
      ['ledger.igst_output', led['2120'], 'C2'], ['ledger.cess_output', led['2130'], 'C2'], ['ledger.round_off', led['5900'], 'C1'],
      ['ledger.opening', led['3100'], 'C1'],
      ['credit.check', 'enforce', 'X10'], ['stock.reservation', 'on_confirm', 'X1'], ['cash.receipt_limit', '199999', 'C5'],
      ['email.daily_cap', '80', 'CORE'], ['ui.languages', 'en,hi,ml', 'CORE']
    ].map(function (s) { return { key: s[0], value: String(s[1]), module: s[2], locked_by_digitrans: false }; }));
  }
  ins('mdm', 'item_category', [{ name: 'General goods', parent_id: '' }, { name: 'Services', parent_id: '' }]);
  ins('mdm', 'location', [{ name: 'Main store', location_type: 'store', holds_stock: true, allow_negative: false }]);
  ins('mdm', 'price_list', [{ name: 'Standard', segment: '', tax_inclusive: false, valid_from: r.start }]);

  // Alerts used in the slice
  ins('wf', 'alert_rule', [
    ['pending_approval', 'Approval waiting', 'wf.approval_step.due_at', 0, 'assignee', 'CORE'],
    ['credit_hold', 'Order on credit hold', 'sales.sales_order.status', 0, 'FN', 'X10'],
    ['edit_log_health', 'Edit-log check failed', 'wf.audit_heartbeat.chain_valid', 0, 'OW', 'CORE']
  ].map(function (a) { return { code: a[0], name: a[1], watches: a[2], lead_days: a[3], assignee_role_code: a[4], module: a[5], active: true }; }));

  // Module switches from the primary profile's defaults
  if (empty('cfg', 'module_switch')) {
    var on = {}; pm.filter(function (x) { return x.profile_code === 'T1'; }).forEach(function (x) { on[x.module_code] = true; });
    ins('cfg', 'module_switch', modules.map(function (m) {
      return { module_code: m.code, is_on: dtBool_(m.mandatory) || !!on[m.code], locked_by_digitrans: false, changed_by: dtUser.id, changed_at: dtNow_(), reason: 'Default for profile T1' };
    }));
  }
  return log;
}

var GST_STATES_ = [
  ['01', 'Jammu and Kashmir', true], ['02', 'Himachal Pradesh', false], ['03', 'Punjab', false], ['04', 'Chandigarh', true],
  ['05', 'Uttarakhand', false], ['06', 'Haryana', false], ['07', 'Delhi', true], ['08', 'Rajasthan', false], ['09', 'Uttar Pradesh', false],
  ['10', 'Bihar', false], ['11', 'Sikkim', false], ['12', 'Arunachal Pradesh', false], ['13', 'Nagaland', false], ['14', 'Manipur', false],
  ['15', 'Mizoram', false], ['16', 'Tripura', false], ['17', 'Meghalaya', false], ['18', 'Assam', false], ['19', 'West Bengal', false],
  ['20', 'Jharkhand', false], ['21', 'Odisha', false], ['22', 'Chhattisgarh', false], ['23', 'Madhya Pradesh', false], ['24', 'Gujarat', false],
  ['26', 'Dadra and Nagar Haveli and Daman and Diu', true], ['27', 'Maharashtra', false], ['29', 'Karnataka', false], ['30', 'Goa', false],
  ['31', 'Lakshadweep', true], ['32', 'Kerala', false], ['33', 'Tamil Nadu', false], ['34', 'Puducherry', true],
  ['35', 'Andaman and Nicobar Islands', true], ['36', 'Telangana', false], ['37', 'Andhra Pradesh', false], ['38', 'Ladakh', true],
  ['97', 'Other Territory', true]
];
var UOMS_ = [
  ['NOS', 'Numbers', 0], ['PCS', 'Pieces', 0], ['KGS', 'Kilograms', 3], ['GMS', 'Grams', 0], ['LTR', 'Litres', 3], ['MLT', 'Millilitres', 0],
  ['MTR', 'Metres', 2], ['BOX', 'Box', 0], ['PAC', 'Packs', 0], ['SET', 'Sets', 0], ['BTL', 'Bottles', 0], ['BAG', 'Bags', 0],
  ['DOZ', 'Dozens', 0], ['OTH', 'Others', 2]
];
