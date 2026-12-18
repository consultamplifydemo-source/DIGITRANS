// Drop 22 (design work/drop22/editions-design.md). The parts map: which tables belong to which part of the system, and which parts a
// company has switched off. A part is a set of tables, by module (the module column of dd_table) with a short list of overrides;
// a table may be in several parts and is hidden only when every one of them is off. CORE and C12 tables belong to no part.
// Constants and functions only: Apps Script loads the files in name order (tests/sim/loadorder.js).
var PARTS_ = [
  { code: 'desk', modules: ['C4', 'X9'], tables: ['purchase.registers', 'mdm.vendor', 'purchase.quick_purchase', 'purchase.quick_purchase_line'], cols: {} },   // Drop 23: spot and emergency purchases
  { code: 'receiving', modules: ['QC'], tables: ['purchase.goods_receipt', 'purchase.grn_line', 'purchase.gate_entry', 'purchase.return_note', 'purchase.return_note_line',
      'purchase.quality_claim', 'purchase.bill_dispute', 'purchase.dispute_note', 'purchase.registers'],
    cols: { 'mdm.item': ['inspection_required', 'coa_required', 'lab_testable', 'sampling_rate_pct', 'lab_sample_qty', 'qty_tolerance_pct'] } },
  { code: 'bills', modules: ['JOB'], tables: ['purchase.quick_purchase', 'purchase.quick_purchase_line', 'purchase.supplier_bill', 'purchase.ic_bill', 'purchase.vendor_invoice', 'purchase.bill_line', 'purchase.debit_note',
      'purchase.debit_note_line', 'purchase.landed_cost', 'purchase.landed_cost_allocation', 'purchase.freight_payment', 'fin.payment', 'fin.vendor_refund',
      'fin.allocation', 'purchase.registers', 'mdm.bank_account', 'fin.open_item'],   // ABTEC 12 Dec 2026: paying vendors needs our bank accounts, statements, ageing and MSME
    cols: { 'mdm.vendor': ['payable_ledger_id', 'tds_section', 'tds_tax_code_id', 'tds_lower_rate', 'tds_lower_cert_no', 'tds_lower_valid_to'] } },
  { code: 'stores', modules: ['X1', 'WMS', 'EXP', 'SER', 'BAT'], tables: ['sales.delivery', 'sales.delivery_line', 'purchase.stock_balance', 'purchase.stock_ledger',
      'purchase.inventory_adjustment', 'purchase.inventory_adjustment_line', 'sales.return_disposition', 'purchase.registers'],
    cols: { 'mdm.item': ['reorder_level', 'reorder_qty', 'safety_stock', 'is_critical', 'max_stock', 'store_temp_min_c', 'store_temp_max_c', 'store_rh_min_pct',
      'store_rh_max_pct', 'storage_class_needed', 'hazard_class', 'odour', 'allergens', 'keep_away_from', 'light_sensitive', 'cold_chain', 'pest_sensitive', 'stack_limit',
      'storage_note', 'tracking', 'shelf_life_days', 'retest_interval_days', 'pick_rule', 'abc_class', 'stock_count_method'] } },
  { code: 'onhand', modules: [], tables: ['purchase.stock_balance', 'purchase.stock_ledger', 'purchase.inventory_adjustment', 'purchase.inventory_adjustment_line'], cols: {} },
  { code: 'sales', modules: ['C3', 'C9', 'X10', 'X4', 'POS', 'COM', 'DMS', 'LOY', 'ECM', 'MKP', 'SUB', 'X6'], tables: ['sales.invoice', 'sales.invoice_line',
      'sales.credit_note', 'sales.credit_note_line', 'fin.receipt', 'fin.allocation', 'fin.refund_voucher', 'sales.delivery', 'sales.delivery_line',
      'sales.return_disposition', 'mdm.customer', 'mdm.credit_group', 'mdm.bank_account', 'fin.open_item'],
    cols: { 'mdm.customer': ['credit_limit', 'credit_group_id', 'credit_status'] } },
  { code: 'accounts', modules: ['C1', 'C2', 'C5', 'C6', 'C10', 'X2', 'X7', 'EXIM', 'LOAN', 'FUND'], tables: ['sales.invoice', 'sales.invoice_line', 'sales.credit_note',
      'sales.credit_note_line', 'fin.receipt', 'fin.allocation', 'fin.refund_voucher', 'fin.payment', 'fin.vendor_refund', 'fin.statement',
      'mdm.customer', 'mdm.credit_group', 'mdm.vendor', 'purchase.quick_purchase', 'purchase.quick_purchase_line', 'mdm.bank_account', 'fin.open_item'],   // Drop 23: Accounts record and repay quick purchases
    cols: { 'mdm.customer': ['credit_limit', 'credit_group_id', 'credit_status', 'receivable_ledger_id'],
      'mdm.vendor': ['payable_ledger_id', 'tds_section', 'tds_tax_code_id', 'tds_lower_rate', 'tds_lower_cert_no', 'tds_lower_valid_to'] } },   // the Accounts product bills customers (credit limits) and pays vendors
  { code: 'people', modules: ['C7', 'C8', 'PRF', 'TRN', 'WFP', 'FBK'], tables: ['hr.statutory'], cols: {} },
  { code: 'work', modules: ['X5', 'X8', 'C11', 'LIC', 'TKT'], tables: [], cols: {} },
  { code: 'ops', modules: ['PRD', 'MRP', 'SVC', 'FLD', 'PRJ', 'TMS', 'RNT', 'CTR', 'FLT', 'KOT', 'RES', 'APT', 'PAT', 'ENR', 'EVT', 'FRN', 'PRP', 'CRP', 'WST'],
    tables: ['ops.mrp'], cols: {} }
];
var PRODUCTS_ = { desk: ['desk', 'receiving', 'onhand'],   // Drop 23.7: the Purchase desk receives goods and gives them from store
  sales: ['sales', 'onhand'], accounts: ['accounts'],
  full: ['desk', 'receiving', 'bills', 'stores', 'onhand', 'sales', 'accounts', 'people', 'work', 'ops'] };

// Rule: a table with overrides takes only its overrides, never also its module's part.
/** The parts a table belongs to ([] = CORE, always visible). A table named in any part's `tables` takes only those parts. */
var CORE_TABLES_ = ['mdm.hsn_sac', 'mdm.tax_code', 'mdm.gst_state'];   // GST rates are CORE (design), though module C2 is in Accounts
function dtPartsOfTable_(full) {
  var out = [], over = false, i;
  if (CORE_TABLES_.indexOf(full) >= 0) return out;
  for (i = 0; i < PARTS_.length; i++) if (PARTS_[i].tables.indexOf(full) >= 0) { over = true; out.push(PARTS_[i].code); }
  if (over) return out;
  var mod = '';
  try { if (Config.has(full)) mod = String(Config.table(full).module || ''); } catch (e) { mod = ''; }
  if (!mod) return out;
  for (i = 0; i < PARTS_.length; i++) if (PARTS_[i].modules.indexOf(mod) >= 0) out.push(PARTS_[i].code);
  return out;
}
/** { partCode: true } for the parts a company has switched off (setting product.parts_off, comma list; blank or 'none' = none). */
function dtPartsOff_(companyId) {
  var off = {}, v = String(Config.setting(companyId, 'product.parts_off', '') || '');
  v.split(',').forEach(function (c) { c = c.replace(/^\s+|\s+$/g, ''); if (c && c !== 'none') off[c] = true; });
  return off;
}
/** True when the company has the part on (Drop 22 Task 5: used by jobs and notices, which run with no signed-in person). */
function dtPartOn_(companyId, code) { return !dtPartsOff_(companyId)[code]; }
/** The same for the signed-in person: their own parts (the DigiTrans account has none off), else the company's. */
function dtUserPartOn_(user, code) { return user && user.partsOff ? !user.partsOff[code] : dtPartOn_(user && user.companyId, code); }
/** True when the table has parts and every one of them is off. */
function dtTableHidden_(off, full) {
  var ps = dtPartsOfTable_(full);
  if (!ps.length) return false;
  for (var i = 0; i < ps.length; i++) if (!off[ps[i]]) return false;
  return true;
}
// ---------------------------------------------------------------- columns and settings of a part (Drop 22 task 4)
// A part's `cols` names columns of CORE tables (the item, the customer, the vendor) that belong to it; a column listed by several parts
// is hidden only when every one of them is off. A save from a page (api() sets DT_PAGE_SAVE_) never changes a hidden column: Rules.check
// keeps its old value, as for a switched-off module. Imports, jobs, the scenario runner and the DigiTrans account are never limited.
var DT_PAGE_SAVE_ = false;
var DT_PART_COLS_ = null;   // {table: {column: [parts]}}, built once
/** {column: true} for the columns of a table whose parts are all off. */
function dtPartCols_(off, full) {
  var out = {};
  if (!off || !Object.keys(off).length) return out;
  if (!DT_PART_COLS_) {
    DT_PART_COLS_ = {};
    PARTS_.forEach(function (p) { Object.keys(p.cols || {}).forEach(function (t) { var m = DT_PART_COLS_[t] = DT_PART_COLS_[t] || {}; p.cols[t].forEach(function (c) { (m[c] = m[c] || []).push(p.code); }); }); });
  }
  var m = DT_PART_COLS_[full]; if (!m) return out;
  Object.keys(m).forEach(function (c) { if (dtPartsAllOff_(off, m[c])) out[c] = true; });
  return out;
}
/** Settings groups (SETTING_SPEC group, else the key's first word) by part; a group not listed is CORE. A key may name its own parts. */
var SETTING_GROUP_PARTS_ = {
  purchase: ['desk'], indenting: ['desk'], scoring: ['desk'], receiving: ['receiving'], sampling: ['receiving'], matching: ['bills'], jobwork: ['bills'],
  payments: ['bills', 'accounts'], tds: ['bills', 'accounts'], stock: ['stores', 'onhand'], returns: ['sales', 'stores'],
  sales: ['sales'], pos: ['sales'], receivables: ['sales', 'accounts'], cash: ['sales', 'accounts'], credit: ['sales', 'accounts'],
  accounts: ['accounts'], audit: ['accounts'], budget: ['accounts'], fa: ['accounts'],
  attendance: ['people'], leave: ['people'], payroll: ['people'], recruitment: ['people'], reviews: ['people'], hr: ['people']
};
var SETTING_KEY_PARTS_ = { 'export.under_lut': ['sales', 'accounts'],   // LUT: both Sales and Accounts bill exports
  // ABTEC 12 Dec 2026: settings in the payments and tds groups whose screens are Accounts' own (returns, bank matching, cheques, loans,
  // investments, claims, donations) stay hidden with Supplier bills on; e-invoices, large B2C bills, TCS and export money are Sales' too
  'gst.quarterly_from': ['accounts'], 'gst.quarterly_to': ['accounts'], 'gst.itc_2b_only': ['accounts'], 'gst.match_tolerance': ['accounts'],
  'gst.rule37_interest_pct': ['accounts'], 'tds.interest_pct': ['accounts'], 'tcs.interest_pct': ['accounts'], 'bank.match_days': ['accounts'],
  'bank.match_ref_days': ['accounts'], 'cheque.stale_days': ['accounts'], 'loan.remind_days': ['accounts'], 'loan.cash_limit': ['accounts'],
  'loan.renew_days': ['accounts'], 'invest.remind_days': ['accounts'], 'claim.route': ['accounts'], 'claim.km_rate': ['accounts'],
  'claim.bill_above': ['accounts'], 'claim.days_limit': ['accounts'], 'fund.reg_80g': ['accounts'],
  'gst.b2cl_limit': ['sales', 'accounts'], 'gst.einvoice': ['sales', 'accounts'], 'tcs.enabled': ['sales', 'accounts'], 'fx.realise_months': ['sales', 'accounts'] };
/** True when a setting (key, group) belongs to parts that are all off. */
function dtSettingHidden_(off, key, group) {
  if (!off || !Object.keys(off).length) return false;
  return dtPartsAllOff_(off, SETTING_KEY_PARTS_[key] || SETTING_GROUP_PARTS_[group]);
}
// ---------------------------------------------------------------- hiding for the signed-in person (Drop 22 task 2)
// Parts apply only to the person signed in (Auth.user, Auth.switchTo): Auth.context alone, used to find approvers and notice
// recipients, is left as it was, so routing never changes with the product. The DigiTrans account is never limited.
/** The signed-in person's context with the parts that are off: ctx.partsOff, and ctx.can false for a right whose table is hidden. */
function dtPartsApply_(ctx) {
  if (!ctx) return ctx;
  var off = ctx.isDigiTrans ? {} : dtPartsOff_(ctx.companyId), base = ctx.can, hid = {};
  ctx.partsOff = off;
  ctx.canRole = base;   // the role rights alone, as before parts: save rules (Rules.check) use it, so a save never depends on the product
  ctx.tableHidden = function (t) { if (!(t in hid)) hid[t] = dtTableHidden_(off, t); return hid[t]; };   // memo for the call
  if (!Object.keys(off).length) { ctx.tableHidden = function () { return false; }; return ctx; }
  ctx.can = function (code) { return base(code) && !ctx.tableHidden(String(code).split('.').slice(0, 2).join('.')); };
  return ctx;
}
/** True when a list of parts is not empty and every one of them is off (a tile, a register). */
function dtPartsAllOff_(off, parts) {
  if (!off || !parts || !parts.length) return false;
  for (var i = 0; i < parts.length; i++) if (!off[parts[i]]) return false;
  return true;
}
/** True when a notice's link (page|table|id) names a table hidden for the person. */
function dtNoticeHidden_(user, n) {
  if (!user || !user.tableHidden) return false;
  var bits = String(n.link || '').split('|');
  return bits.length === 3 && !!bits[1] && user.tableHidden(bits[1]);
}
// ---------------------------------------------------------------- actions that check their rights inside (Drop 22 task 10, pass 2)
// An action with no p or any in its map decides who may call it in its own code, so the parts never reached it: an employee in a
// Purchase desk company could still call att.punch or pay.mine directly. api() refuses such an action when every part it belongs
// to is off. An action matching neither list belongs to no part (CORE: sign-in, notices, Help, My profile, the item save, PDFs).
var ACTION_PARTS_ = [
  [/^(att|leave|pay|loan|ot|rec|exit|rv|tr|wf|fb|sv|aw|jd)\./, ['people']],
  [/^(petty|expclaims|bud)\./, ['accounts']], [/^comm\./, ['sales']], [/^talk\./, ['work']],
  [/^grn\./, ['receiving']], [/^vendors\.status$/, ['desk']]
];
var ACTION_CORE_ = /^(me|auth\.\w+|user\.language|notices\.\w+|home\.layout|help\.\w+|profile\.\w+|employees\.doc(Add|Get)|nominees\.save|companies\.list|items\.save|pdf\.(info|get)|history\.get|dash\.get|rnd\.(home|approve|reject))$/;   // Drop 24: history.get checks the record's own get right, which a hidden part has already taken away; Drop 25: dash.get shows only widgets whose own screen, module and part are allowed (dtDashAllowed_); Drop 26: the R&D lab is in no part (RND alone switches it), these check their rights after the module
/** The parts of an action that checks its rights inside ([] = CORE). */
function dtActionParts_(action) { for (var i = 0; i < ACTION_PARTS_.length; i++) if (ACTION_PARTS_[i][0].test(action)) return ACTION_PARTS_[i][1]; return []; }
