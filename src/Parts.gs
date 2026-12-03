// Drop 22 (design work/drop22/editions-design.md). The parts map: which tables belong to which part of the system, and which parts a
// company has switched off. A part is a set of tables, by module (the module column of dd_table) with a short list of overrides;
// a table may be in several parts and is hidden only when every one of them is off. CORE and C12 tables belong to no part.
// Constants and functions only: Apps Script loads the files in name order (tests/sim/loadorder.js).
var PARTS_ = [
  { code: 'desk', modules: ['C4', 'X9'], tables: ['purchase.registers', 'mdm.vendor'], cols: {} },
  { code: 'receiving', modules: ['QC'], tables: ['purchase.goods_receipt', 'purchase.grn_line', 'purchase.gate_entry', 'purchase.return_note', 'purchase.return_note_line',
      'purchase.quality_claim', 'purchase.bill_dispute', 'purchase.dispute_note', 'purchase.registers'], cols: {} },
  { code: 'bills', modules: ['JOB'], tables: ['purchase.supplier_bill', 'purchase.ic_bill', 'purchase.vendor_invoice', 'purchase.bill_line', 'purchase.debit_note',
      'purchase.debit_note_line', 'purchase.landed_cost', 'purchase.landed_cost_allocation', 'purchase.freight_payment', 'fin.payment', 'fin.vendor_refund',
      'fin.allocation', 'purchase.registers'], cols: {} },
  { code: 'stores', modules: ['X1', 'WMS', 'EXP', 'SER', 'BAT'], tables: ['sales.delivery', 'sales.delivery_line', 'purchase.stock_balance', 'purchase.stock_ledger',
      'purchase.inventory_adjustment', 'purchase.inventory_adjustment_line', 'sales.return_disposition', 'purchase.registers'], cols: {} },
  { code: 'onhand', modules: [], tables: ['purchase.stock_balance', 'purchase.stock_ledger', 'purchase.inventory_adjustment', 'purchase.inventory_adjustment_line'], cols: {} },
  { code: 'sales', modules: ['C3', 'C9', 'X10', 'X4', 'POS', 'COM', 'DMS', 'LOY', 'ECM', 'MKP', 'SUB', 'X6'], tables: ['sales.invoice', 'sales.invoice_line',
      'sales.credit_note', 'sales.credit_note_line', 'fin.receipt', 'fin.allocation', 'fin.refund_voucher', 'sales.delivery', 'sales.delivery_line',
      'sales.return_disposition', 'mdm.customer', 'mdm.credit_group'], cols: {} },
  { code: 'accounts', modules: ['C1', 'C2', 'C5', 'C6', 'C10', 'X2', 'X7', 'EXIM', 'LOAN', 'FUND'], tables: ['sales.invoice', 'sales.invoice_line', 'sales.credit_note',
      'sales.credit_note_line', 'fin.receipt', 'fin.allocation', 'fin.refund_voucher', 'fin.payment', 'fin.vendor_refund', 'fin.statement',
      'mdm.customer', 'mdm.credit_group', 'mdm.vendor'], cols: {} },   // the Accounts product bills customers (credit limits) and pays vendors
  { code: 'people', modules: ['C7', 'C8', 'PRF', 'TRN', 'WFP', 'FBK'], tables: ['hr.statutory'], cols: {} },
  { code: 'work', modules: ['X5', 'X8', 'C11', 'LIC', 'TKT'], tables: [], cols: {} },
  { code: 'ops', modules: ['PRD', 'MRP', 'SVC', 'FLD', 'PRJ', 'TMS', 'RNT', 'CTR', 'FLT', 'KOT', 'RES', 'APT', 'PAT', 'ENR', 'EVT', 'FRN', 'PRP', 'CRP', 'WST'],
    tables: ['ops.mrp'], cols: {} }
];
var PRODUCTS_ = { desk: ['desk'], sales: ['sales', 'onhand'], accounts: ['accounts'],
  full: ['desk', 'receiving', 'bills', 'stores', 'onhand', 'sales', 'accounts', 'people', 'work', 'ops'] };

// Rule: a table with overrides takes only its overrides, never also its module's part.
/** The parts a table belongs to ([] = CORE, always visible). A table named in any part's `tables` takes only those parts. */
function dtPartsOfTable_(full) {
  var out = [], over = false, i;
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
/** True when the table has parts and every one of them is off. */
function dtTableHidden_(off, full) {
  var ps = dtPartsOfTable_(full);
  if (!ps.length) return false;
  for (var i = 0; i < ps.length; i++) if (!off[ps[i]]) return false;
  return true;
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
