/**
 * DigiTrans — Drop 4: order to cash.
 * Sales order (price list, discount within the authority limit, GST by place of supply)
 *   → approval when the discount is above the user's limit
 *   → credit check (hold + release approval) → stock reservation
 *   → delivery (stock out + cost of goods sold) → bill (GST posting + open item) → receipt (allocation to bills, oldest first).
 */
var SALES_ACTIONS = {
  'orders.list': { p: 'sales.sales_order.view', fn: apiOrders_ },
  'orders.get': { p: 'sales.sales_order.view', fn: apiOrderGet_ },
  'targets.get': { p: 'sales.sales_order.view', fn: function (p, u) { return apiTgGet_(p, u); } },
  'targets.save': { any: ['sales.sales_target.create', 'sales.sales_target.edit'], fn: function (p, u) { return apiTgSave_(p, u); } },
  'orders.lastPrices': { p: 'sales.sales_order.view', fn: function (p, u) { return apiOrderLastPrices_(p, u); } },
  'orders.credit': { p: 'sales.sales_order.view', fn: function (p, u) { return apiOrderCredit_(p, u); } },   // Drop 19.55
  'orders.save': { p: 'sales.sales_order.create', fn: apiOrderSave_ },
  'orders.confirm': { p: 'sales.sales_order.confirm', fn: apiOrderConfirm_ },
  'orders.cancel': { p: 'sales.sales_order.cancel', fn: apiOrderCancel_ },
  'approvals.list': { any: ['wf.approval_request.view', 'purchase.quick_purchase.create'], fn: apiApprovals_ },   // Drop 23: a senior named on a spot or emergency purchase
  'approvals.decide': { any: ['wf.approval_request.approve', 'mdm.party.expiry_exception', 'purchase.quick_purchase.create'], fn: apiApprovalDecide_ },   // the step's assignee is checked
  'deliveries.pending': { p: 'sales.delivery.create', fn: apiDeliveriesPending_ },
  'deliveries.create': { p: 'sales.delivery.create', fn: apiDeliveryCreate_ },
  'deliveries.sent': { p: 'sales.delivery.create', fn: function (p, u) { return apiDeliveriesSent_(p, u); } },
  'deliveries.confirm': { p: 'sales.delivery.create', fn: function (p, u) { return apiDeliveryConfirm_(p, u); } },
  'deliveries.podFile': { any: ['sales.delivery.create', 'sales.sales_order.view'], fn: function (p, u) { var d = Store.get('sales.delivery', p.id); if (!d || d.company_id !== u.companyId) throw new DtError('not_found', 'Not found'); return dtWkFileOut_(dtWkJson_(d.pod_files), p.fileId); } },
  'invoices.pending': { p: 'sales.invoice.create', fn: apiInvoicesPending_ },
  'invoices.create': { p: 'sales.invoice.issue', fn: apiInvoiceCreate_ },
  'invoices.list': { p: 'sales.invoice.view', fn: apiInvoices_ },
  'invoices.get': { p: 'sales.invoice.view', fn: apiInvoiceGet_ },
  'invoices.direct': { any: ['sales.invoice.create', 'sales.invoice.direct'], fn: function (p, u) { return apiInvoiceDirect_(p, u); } },   // Drop 22: a bill without an order (Accounts)
  'invoices.directLookups': { any: ['sales.invoice.create', 'sales.invoice.direct'], fn: function (p, u) { return apiInvoiceDirectLookups_(p, u); } },
  'receipts.open': { p: 'fin.receipt.create', fn: apiReceiptsOpen_ },
  'receipts.create': { p: 'fin.receipt.create', fn: apiReceiptCreate_ },
  'receipts.list': { p: 'fin.receipt.view', fn: apiReceipts_ }
};

var LEVELS_ = ['L1', 'L2', 'L3', 'L4'];   // L1 is the highest authority

// ---------------------------------------------------------------- shared lookups
function dtParty_(partyId) { return Store.get('mdm.party', partyId) || {}; }
function dtCustomerByParty_(partyId) { return Store.find('mdm.customer', function (c) { return c.party_id === partyId; })[0] || null; }
function dtBillAddr_(partyId) {
  return Store.find('mdm.party_address', function (a) { return a.party_id === partyId && (a.address_kind === 'billing' || a.address_kind === 'registered'); })[0] || null;
}
function dtBranchState_(user) { var b = Store.get('mdm.branch', user.branchId) || Store.all('mdm.branch')[0]; return String(b.state_code || (Store.get('mdm.company', user.companyId) || {}).state_code); }
/** The main store: the first stand-alone place that holds usable stock (Drop 9.1: not a bin inside a store, not an inactive one). */
function dtDefaultLoc_(user) {
  var ls = Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtBool_(l.holds_stock); });
  return ((ls.filter(function (l) { return !l.parent_id && l.status !== 'inactive' && Stock.usable(l); })[0] || ls[0]) || {}).id || '';
}
/** GST place of supply: 96 for a foreign address; else the address's state, the GSTIN's state, or the branch's. */
function dtPos_(user, addr, party) {
  addr = addr || {}; party = party || {};
  if (addr.country_code && addr.country_code !== 'IN') return '96';
  return String(addr.state_code || (party.gstin ? String(party.gstin).substr(0, 2) : '') || dtBranchState_(user));
}
/** Exports under a Letter of Undertaking go out without IGST (setting export.under_lut = yes). */
function dtExportLut_(user) { return String(Config.setting(user.companyId, 'export.under_lut', 'no')).toLowerCase() === 'yes'; }
function dtTaxCode_(id) { return Store.get('mdm.tax_code', id) || { gst_rate: 0, cess_rate: 0 }; }
function dtNum_(n) { return Number(n || 0); }
function dtIsFx_(x) { return !!x.currency_code && x.currency_code !== 'INR'; }   // Drop 11.4: an open item in another currency
function dtAddDays_(d, n) { var x = new Date(d); x.setDate(x.getDate() + Number(n || 0)); return x; }

/** Price-list row for an item: {rate (before GST), mrp, inclusive} from the customer's list, else the Standard list. */
function dtPriceRow_(user, customer, item, qty, gstPct, uom, factor) {
  var lists = [];
  if (customer && customer.price_list_id) lists.push(customer.price_list_id);
  var std = Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId && dtNameIs_(x.name, 'Standard'); })[0] || Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId; })[0];
  if (std && lists.indexOf(std.id) < 0) lists.push(std.id);
  // Drop 9.2.1: a rate for the line's own unit wins; otherwise the base-unit rate × factor (a row in a unit the item does not have counts as base)
  var f = factor || 1, other = uom && uom !== item.base_uom && f !== 1 ? uom : '';
  var unitOf = function (x) { return x.uom_code && x.uom_code !== item.base_uom && dtUomFactor_(item, x.uom_code) != null ? x.uom_code : ''; };
  for (var i = 0; i < lists.length; i++) {
    var all = Store.find('mdm.price_list_item', function (x) { return x.price_list_id === lists[i] && x.item_id === item.id; });
    var pick = function (u, q) { return all.filter(function (x) { return unitOf(x) === u && dtNum_(x.min_qty) <= Math.max(1, q); }).sort(function (a, b) { return dtNum_(b.min_qty) - dtNum_(a.min_qty); }); };
    var rows = other ? pick(other, qty) : [], mul = 1;
    if (!rows.length) { rows = pick('', qty * f); mul = f; }
    if (rows.length) {
      var pl = Store.get('mdm.price_list', lists[i]) || {}, inc = dtBool_(pl.tax_inclusive), r = dtNum_(rows[0].rate) * mul;
      return { rate: inc ? r / (1 + gstPct / 100) : r, mrp: rows[0].mrp === '' || rows[0].mrp == null ? null : dtNum_(rows[0].mrp) * mul };
    }
  }
  return null;
}
/**
 * Tax on an agreed line amount. Exclusive: the amount is the taxable value. Inclusive ("Include taxes in the final amount"):
 * the amount already holds the tax, which is taken out backwards so the line total stays exactly as agreed.
 */
function dtLineTax_(amount, inclusive, tc, intra, zero) {
  var gstR = zero ? 0 : dtNum_(tc.gst_rate), cessR = zero ? 0 : dtNum_(tc.cess_rate), amt = Ledger.r2(amount);
  if (!inclusive) { var g = dtGst_(amt, tc, intra, zero); g.taxable = amt; return g; }
  var taxable = Ledger.r2(amt / (1 + (gstR + cessR) / 100)), total = Ledger.r2(amt - taxable);
  var cess = Ledger.r2(taxable * cessR / 100), gst = Ledger.r2(total - cess);
  var t = { rate: gstR, taxable: taxable, cess: cess, cgst: 0, sgst: 0, igst: 0, total: total };
  if (intra) { t.cgst = Ledger.r2(gst / 2); t.sgst = Ledger.r2(gst - t.cgst); } else t.igst = gst;
  return t;
}
function dtR4_(n) { return Math.round(Number(n) * 10000) / 10000; }
/** Rate for an item from the customer's price list, else the Standard list (highest min_qty not above the order qty). */
function dtPriceFor_(user, customer, itemId, qty) {
  var lists = [];
  if (customer && customer.price_list_id) lists.push(customer.price_list_id);
  var std = Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId && dtNameIs_(x.name, 'Standard'); })[0] || Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId; })[0];
  if (std && lists.indexOf(std.id) < 0) lists.push(std.id);
  for (var i = 0; i < lists.length; i++) {
    var rows = Store.find('mdm.price_list_item', function (x) { return x.price_list_id === lists[i] && x.item_id === itemId && dtNum_(x.min_qty) <= Math.max(1, qty); })
      .sort(function (a, b) { return dtNum_(b.min_qty) - dtNum_(a.min_qty); });
    if (rows.length) return dtNum_(rows[0].rate);
  }
  return null;
}

/** GST on a taxable value: CGST+SGST inside the branch's state, IGST across states. */
function dtGst_(taxable, taxCode, intra, zeroRated) {
  var rate = zeroRated ? 0 : dtNum_(taxCode.gst_rate), cessRate = zeroRated ? 0 : dtNum_(taxCode.cess_rate);
  var t = { rate: rate, cgst: 0, sgst: 0, igst: 0, cess: Ledger.r2(taxable * cessRate / 100) };
  if (intra) { t.cgst = Ledger.r2(taxable * rate / 200); t.sgst = Ledger.r2(taxable * rate / 200); } else t.igst = Ledger.r2(taxable * rate / 100);
  t.total = Ledger.r2(t.cgst + t.sgst + t.igst + t.cess);
  return t;
}

/** The discount (%) a user may give on their own, from mdm.authority_rule for sales_discount. */
function dtDiscountRule_(user) {
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'sales_discount'; })[0];
  var today = new Date();
  var rules = tt ? Store.find('mdm.authority_rule', function (r) {
    return r.transaction_type_id === tt.id && r.company_id === user.companyId && (!r.valid_from || new Date(r.valid_from) <= today) && (!r.valid_to || new Date(r.valid_to) >= today);
  }).sort(function (a, b) { return dtNum_(a.limit_value) - dtNum_(b.limit_value); }) : [];
  var mine = rules.filter(function (r) { return r.authority_level === user.level; })[0];
  return { tt: tt, rules: rules, limit: user.level === 'L1' ? Infinity : (mine ? dtNum_(mine.limit_value) : 0) };
}
/** The authority level a discount needs: the first rule whose limit covers it, else L1. */
function dtLevelFor_(rules, pct) {
  for (var i = 0; i < rules.length; i++) if (pct <= dtNum_(rules[i].limit_value) + 1e-9) return rules[i].authority_level;
  return 'L1';
}

// ---------------------------------------------------------------- orders
function apiOrders_(p, user) {
  var q = String(p.q || '').toLowerCase().trim();
  var parties = {}; Store.all('mdm.party').forEach(function (x) { parties[x.id] = x; });
  var rows = Store.find('sales.sales_order', function (o) { return o.company_id === user.companyId && (!p.status || String(p.status).split(',').indexOf(o.status) >= 0); }), late = dtSoLate_(rows);
  return rows.map(function (o) {
      return { id: o.id, no: o.so_no, date: o.order_date, customer: (parties[o.customer_party_id] || {}).name, total: dtNum_(o.total_value), status: o.status, credit: o.credit_check, archived: !!o._archived, lateDays: late[o.id] || 0 };
    }).filter(function (r) { return (!q || [r.no, r.customer].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; })) && (!p.late || r.lateDays > 0); })
    .sort(function (a, b) { return p.late ? b.lateDays - a.lateDays : String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}
/** Drop 19.52: confirmed or part-delivered orders with goods still to send after the day promised: days since the earliest such line's date. */
function dtSoLate_(orders) {
  var today = dtDay_(), want = {}, out = {};
  orders.forEach(function (o) { if (o.status === 'confirmed' || o.status === 'part_delivered') want[o.id] = o; });
  if (!Object.keys(want).length) return out;
  Store.find('sales.so_line', function (l) { return want[l.sales_order_id] && !l.deleted_at && l.promised_date && dtNum_(l.delivered_qty) < dtNum_(l.qty) - 1e-9; }).forEach(function (l) {
    var d = Math.round((today - dtDay_(l.promised_date)) / 864e5); if (d > 0 && d > (out[l.sales_order_id] || 0)) out[l.sales_order_id] = d;
  });
  return out;
}

function dtOrderLookups_(user) {
  var bal = {}; Store.all('purchase.stock_balance').forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + dtNum_(b.available); });
  var tax = {}; Store.all('mdm.tax_code').forEach(function (t) { tax[t.id] = t; });
  var rule = dtDiscountRule_(user);
  var parties = {}; Store.all('mdm.party').forEach(function (x) { parties[x.id] = x; });
  return {
    branchState: dtBranchState_(user),
    myLimit: rule.limit === Infinity ? null : rule.limit,
    customers: Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status === 'active'; }).map(function (c) {
      var pt = parties[c.party_id] || {}, a = dtBillAddr_(c.party_id) || {};
      var ship = Store.find('mdm.party_address', function (x) { return x.party_id === c.party_id && x.address_kind === 'shipping'; });
      return { id: c.id, partyId: c.party_id, name: pt.name, city: a.city, state: a.country_code && a.country_code !== 'IN' ? '96' : a.state_code, credit: c.credit_status, verified: pt.verification === 'verified',
        ships: ship.map(function (s) { return { id: s.id, label: s.label || s.city, state: s.state_code }; }) };
    }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }),
    items: Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && !i._archived && dtBool_(i.is_sold); }).map(function (i) {
      var tx0 = Tax.forItem(i, new Date()), tc = tx0.tc || {}, gst = dtNum_(tc.gst_rate), pr = dtPriceRow_(user, null, i, 1, gst + dtNum_(tc.cess_rate)) || {};
      var units = dtItemUnits_(i).map(function (u) { if (u.factor === 1) { u.rate = pr.rate == null ? null : dtR4_(pr.rate); u.mrp = pr.mrp == null ? null : pr.mrp; return u; }
        var pu = dtPriceRow_(user, null, i, 1, gst + dtNum_(tc.cess_rate), u.uom, u.factor) || {}; u.rate = pu.rate == null ? null : dtR4_(pu.rate); u.mrp = pu.mrp == null ? null : pu.mrp; return u; });
      return { id: i.id, code: i.code, name: i.name, bc: dtItemBarcodes_(i).join(' '), uom: i.sales_uom || i.base_uom, base: i.base_uom, units: units, gst: gst, cess: dtNum_(tc.cess_rate),
        taxOk: !tx0.error, taxError: tx0.error || '', stocked: dtBool_(i.is_stocked), available: dtBool_(i.is_stocked) ? (bal[i.id] || 0) : null,
        rate: pr.rate == null ? null : dtR4_(pr.rate), mrp: pr.mrp == null ? null : pr.mrp, floor: i.floor_price === '' ? null : dtNum_(i.floor_price) };
    }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }),
    fx: typeof dtFxLookup_ === 'function' ? dtFxLookup_(user) : null, lut: dtExportLut_(user), inclusiveDefault: String(Config.setting(user.companyId, 'sales.prices_include_tax', 'no')) === 'yes',
    canCreate: user.can('sales.sales_order.create'), canConfirm: user.can('sales.sales_order.confirm'), canCancel: user.can('sales.sales_order.cancel'),
    canNewItem: user.can('mdm.item.create'), canNewCustomer: user.can('mdm.party.create') && user.can('mdm.customer.create')
  };
}

/**
 * Drop 19.19: what each item was last billed at to this customer (orders.lastPrices {customerId}): the rate before tax and after
 * discount (taxable ÷ quantity) in the bill's unit, with the bill's number and date. Bills not cancelled; the latest bill wins.
 */
/**
 * Drop 19.55: the customer's credit while an order is made: its limit, what it owes and has on order (as the credit check counts it,
 * leaving out the order being edited), what is left, bills overdue beyond the grace days, and the shared limit when it has one.
 * Null when credit is not checked; cash = no limit and no credit days.
 */
function apiOrderCredit_(p, user) {
  if (user.modules.X10 === false || Config.setting(user.companyId, 'credit.check', 'enforce') === 'off') return { credit: null };
  var cu = p.customerId ? Store.get('mdm.customer', p.customerId) : null; if (!cu || cu.company_id !== user.companyId) return { credit: null };
  var term = Store.get('mdm.payment_term', cu.payment_term_id) || { days: 0 }, limit = dtNum_(cu.credit_limit), ex = dtCustExposure_(cu.party_id, p.orderId || null), used = Ledger.r2(ex.due + ex.unbilled);
  var co = Store.get('mdm.company', user.companyId) || {}, grace = dtNum_(co.credit_grace_days), today = dtDay_();
  var late = ex.open.filter(function (x) { return dtNum_(x.balance) > 0.005 && x.due_date && dtAddDays_(x.due_date, grace) < today; }).length;
  var grp = dtCreditGroupOf_(cu), g = null;
  if (grp) { var gu = dtCreditGroupUsed_(grp.id, p.orderId || null).used, gl = dtNum_(grp.credit_limit); g = { name: grp.name, limit: gl, used: gu, left: Ledger.r2(gl - gu) }; }
  return { credit: { status: cu.credit_status || 'open', limit: limit, used: used, left: limit ? Ledger.r2(limit - used) : null, overdue: late, cash: !limit && !g && dtNum_(term.days) === 0, group: g } };
}
function apiOrderLastPrices_(p, user) {
  var cu = p.customerId ? Store.get('mdm.customer', p.customerId) : null, out = {}; if (!cu || cu.company_id !== user.companyId) return { items: out };
  var bills = {}; Store.find('sales.invoice', function (x) { return x.customer_party_id === cu.party_id && x.company_id === user.companyId && x.status !== 'cancelled' && x.status !== 'draft'; }).forEach(function (x) { bills[x.id] = x; });
  var lines = Store.find('sales.invoice_line', function (l) { return bills[l.invoice_id] && !l.deleted_at && dtNum_(l.qty) > 0; });
  lines.sort(function (a, b) { var x = bills[a.invoice_id], y = bills[b.invoice_id]; return dtYmd_(y.invoice_date).localeCompare(dtYmd_(x.invoice_date)) || String(y.invoice_no).localeCompare(String(x.invoice_no)); });
  lines.forEach(function (l) { if (out[l.item_id]) return; var x = bills[l.invoice_id]; out[l.item_id] = { rate: Ledger.r2(dtNum_(l.taxable_value) / dtNum_(l.qty)), uom: l.uom_code, qty: dtNum_(l.qty), date: dtYmd_(x.invoice_date), no: x.invoice_no }; });
  return { items: out };
}
function apiOrderGet_(p, user) {
  var out = p.noLookups ? {} : dtOrderLookups_(user);
  if (!p.id) { out.order = null; return out; }
  var o = Store.get('sales.sales_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  var items = {}; Store.all('mdm.item').forEach(function (i) { items[i.id] = i; });
  var pt = dtParty_(o.customer_party_id), cust = dtCustomerByParty_(o.customer_party_id) || {};
  var req = o.discount_approval_id ? Store.get('wf.approval_request', o.discount_approval_id) : null;
  var holds = Store.find('wf.approval_request', function (r) { return r.source_id === o.id && ['submitted', 'in_review'].indexOf(r.status) >= 0; });
  out.order = {
    id: o.id, version: o.version, no: o.so_no, date: o.order_date, customerId: cust.id, customer: pt.name, status: o.status, credit: o.credit_check,
    taxable: dtNum_(o.taxable_value), tax: dtNum_(o.tax_total), total: dtNum_(o.total_value), po: o.customer_po_no, shippingId: o.shipping_address_id, taxInclusive: dtBool_(o.tax_inclusive), currency: o.currency_code || '', fxRate: dtNum_(o.fx_rate), fxTotal: dtNum_(o.fx_total),
    archived: !!o._archived, canArchive: user.can('sales.sales_order.edit') || user.can('cfg.archive_policy.edit'),
    quote: o.quotation_id && Config.has('sales.quotation') ? (function (q) { return q ? { id: q.id, no: dtQuoteNo_(q) } : null; })(Store.get('sales.quotation', o.quotation_id)) : null,
    ic: typeof dtIcOrderInfo_ === 'function' ? dtIcOrderInfo_(o) : null,
    createdByMe: o.created_by === user.id, approval: req ? req.status : null, waitingFor: holds.map(function (r) {
      var tt = Store.get('mdm.transaction_type', r.transaction_type_id) || {};
      var names = Store.find('wf.approval_step', function (s) { return s.approval_request_id === r.id && !s.decision; }).map(function (s) { return (Store.get('mdm.user', s.assignee_user_id) || {}).display_name; });
      return { kind: tt.code, who: names };
    }),
    lines: Store.find('sales.so_line', function (l) { return l.sales_order_id === o.id; }).sort(function (a, b) { return a.line_no - b.line_no; }).map(function (l) {
      var it = items[l.item_id] || {};
      return { id: l.id, item_id: l.item_id, item: it.name, code: it.code, uom: l.uom_code, factor: dtLineF_(l), base: it.base_uom, qty: dtNum_(l.qty), list_rate: dtNum_(l.list_rate), manual_discount_pct: dtNum_(l.manual_discount_pct),
        net_rate: dtNum_(l.net_rate), entered_price: dtNum_(l.entered_price), line_amount: dtNum_(l.line_amount), schemeId: l.scheme_id || '', schemeOff: dtNum_(l.scheme_discount), fxAmount: l.fx_amount === '' || l.fx_amount == null ? null : dtNum_(l.fx_amount), gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate),
        reserved: dtNum_(l.reserved_qty), delivered: dtNum_(l.delivered_qty), invoiced: dtNum_(l.invoiced_qty), promised_date: l.promised_date };
    })
  };
  return out;
}

/**
 * Price, discount and tax for order lines. A line comes as {item_id, qty} plus one of: amount (the agreed line total),
 * price (the agreed price per unit) or manual_discount_pct, in the order's terms: with GST when inclusive, else before GST.
 * The discount that counts for limits is always measured on the price before GST against the price list.
 */
function dtPriceOrder_(user, customer, shipStateOrNull, reqLines, inclusive, date) {
  var errs = [], pt = dtParty_(customer.party_id), bill = dtBillAddr_(customer.party_id) || {};
  var pos = shipStateOrNull || dtPos_(user, bill, pt);
  var intra = pos === dtBranchState_(user), zero = pos === '96' && dtExportLut_(user);
  var out = { lines: [], taxable: 0, tax: 0, total: 0, maxPct: 0, belowFloor: false, intra: intra, pos: pos, inclusive: !!inclusive };
  if (!reqLines || !reqLines.length) errs.push({ field: 'lines', message: 'Add at least one item' });
  (reqLines || []).forEach(function (l, i) {
    var it = Store.get('mdm.item', l.item_id), f = 'line' + i;
    var qty = dtNum_(l.qty), pct = dtNum_(l.manual_discount_pct);
    if (!it || it.status !== 'active' || !dtBool_(it.is_sold)) { errs.push({ field: f, message: 'This item is not for sale' }); return; }
    var t = Tax.forItem(it, date);
    if (t.error) { errs.push({ field: f, message: t.error }); return; }
    if (!(qty > 0)) { errs.push({ field: f, message: it.name + ': enter a quantity above 0' }); return; }
    // Drop 9.2.1: the line's unit (Sell in by default) and its factor
    var un; try { un = dtLineUnit_(it, l.uom, it.sales_uom); } catch (e) { errs.push({ field: f, message: e.errors && e.errors[0] ? e.errors[0].message : String(e.message) }); return; }
    if (!dtWholeOk_(un.uom, qty)) { errs.push({ field: f, message: it.name + ': ' + un.uom + ' is counted in whole numbers' }); return; }
    var tc = t.tc, fullPct = dtNum_(tc.gst_rate) + dtNum_(tc.cess_rate), appliedPct = zero ? 0 : fullPct;
    var pr = dtPriceRow_(user, customer, it, qty, fullPct, un.uom, un.factor);
    if (!pr) { errs.push({ field: f, message: it.name + ': no price in the price list' }); return; }
    var listExcl = pr.rate, listInMode = inclusive ? listExcl * (1 + appliedPct / 100) : listExcl, amt, entered;
    var hasAmt = l.amount !== undefined && l.amount !== null && l.amount !== '', hasPrice = l.price !== undefined && l.price !== null && l.price !== '';
    if (hasAmt) { amt = Ledger.r2(l.amount); entered = dtR4_(amt / qty); }
    else if (hasPrice) { entered = dtR4_(l.price); amt = Ledger.r2(entered * qty); }
    else {
      if (pct < 0 || pct >= 100 || isNaN(pct)) { errs.push({ field: f, message: it.name + ': discount must be 0 to 99%' }); return; }
      entered = dtR4_(listInMode * (1 - pct / 100)); amt = Ledger.r2(entered * qty);
    }
    if (!(amt > 0)) { errs.push({ field: f, message: it.name + ': enter a price above 0' }); return; }
    var g = dtLineTax_(amt, inclusive, tc, intra, zero);
    var net = dtR4_(g.taxable / qty);
    pct = listExcl > 0 ? Math.max(0, dtR4_((1 - net / listExcl) * 100)) : 0;
    if (pr.mrp != null && (g.taxable + g.total) / qty > pr.mrp + 0.005)
      { errs.push({ field: f, message: it.name + ': ₹' + ((g.taxable + g.total) / qty).toFixed(2) + ' with GST is above the MRP of ₹' + pr.mrp.toFixed(2) }); return; }
    if (it.floor_price !== '' && it.floor_price != null && net / un.factor < dtNum_(it.floor_price) - 1e-9) out.belowFloor = true;   // the lowest price is per base unit
    out.maxPct = Math.max(out.maxPct, pct);
    out.taxable += g.taxable; out.tax += g.total;
    out.lines.push({ item: it, qty: qty, uom: un.uom, factor: un.factor, list_rate: Ledger.r2(listExcl), pct: pct, net: net, entered: entered, amount: amt, taxable: g.taxable,
      tax_code_id: tc.id, gst: g, promised_date: l.promised_date || '' });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  out.taxable = Ledger.r2(out.taxable); out.tax = Ledger.r2(out.tax); out.total = Ledger.r2(out.taxable + out.tax);
  return out;
}

function apiOrderSave_(p, user) {
  var cust = Store.get('mdm.customer', p.customerId);
  if (!cust || cust.status !== 'active') throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: 'Pick a customer' }]);
  if (cust.credit_status === 'blocked') throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: 'This customer is blocked by Accounts' }]);
  if (!p.id && !p._agreed && typeof dtDocGate_ === 'function') dtDocGate_(user, cust.party_id, 'a new order');   // Drop 17.2: expired documents
  var before = p.id ? Store.get('sales.sales_order', p.id) : null;
  if (before && !user.can('sales.sales_order.edit')) throw new DtError('no_access', 'msg.no_access');
  if (before && before.status !== 'draft') throw new DtError('invalid', 'Only a draft order can be changed');
  var ship = p.shipping_address_id ? Store.get('mdm.party_address', p.shipping_address_id) : null;
  if (ship && ship.party_id !== cust.party_id) ship = null;
  var date = p.order_date ? dtDay_(p.order_date) : dtDay_();
  // Drop 11.4: prices entered in a currency are worked in rupees at the order's rate; the agreed amounts in the currency are kept
  var fx = typeof dtFxIn_ === 'function' ? dtFxIn_(user, p, date) : null, fxAmt = [];
  if (fx) {
    if (p.tax_inclusive) throw new DtError('invalid', 'invalid', [{ field: 'currency', message: 'Prices in a currency are before tax' }]);
    p = Object.assign({}, p, { lines: (p.lines || []).map(function (l, i) {
      var has = function (v) { return v !== undefined && v !== null && v !== ''; }, o = Object.assign({}, l);
      if (has(l.amount)) { fxAmt[i] = Ledger.r2(l.amount); o.amount = Ledger.r2(fxAmt[i] * fx.rate); }
      else if (has(l.price)) { fxAmt[i] = Ledger.r2(dtR4_(l.price) * dtNum_(l.qty)); o.amount = Ledger.r2(fxAmt[i] * fx.rate); }
      return o;
    }) });
  }
  var priced = dtPriceOrder_(user, cust, ship ? dtPos_(user, ship, dtParty_(cust.party_id)) : null, p.lines, !!p.tax_inclusive, date);
  if (fx) priced.lines.forEach(function (l, i) { if (fxAmt[i] === undefined) fxAmt[i] = Ledger.r2(l.amount / fx.rate); });
  var bill = dtBillAddr_(cust.party_id);
  if (!bill) throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: 'This customer has no address' }]);
  // Drop 8.6.3: an order made from a group company's purchase order keeps it (checked once, when first saved)
  var icPo = !before && p.icPoId && typeof dtIcPoCheck_ === 'function' ? dtIcPoCheck_(p.icPoId, user, cust) : '';
  // Drop 13.1: an order made from a quotation
  var quote = !before && p.quotationId && typeof dtQuoteForOrder_ === 'function' ? dtQuoteForOrder_(p.quotationId, user, cust) : null;
  var res = {};
  Tx.run(before ? 'order_edit' : 'order_create', user, function (tx) {
    var ch = { order_date: date, order_type: 'standard', customer_party_id: cust.party_id, customer_po_no: p.customer_po_no || '', ship_from_location_id: dtDefaultLoc_(user),
      shipping_address_id: (ship || bill).id, payment_term_id: cust.payment_term_id, salesperson_employee_id: cust.salesperson_employee_id || '', agent_party_id: cust.agent_party_id || '',
      taxable_value: priced.taxable, tax_total: priced.tax, total_value: priced.total, credit_check: 'not_required', status: 'draft', tax_inclusive: !!p.tax_inclusive,
      currency_code: fx ? fx.cur : '', fx_rate: fx ? fx.rate : '', fx_total: fx ? Ledger.r2(fxAmt.reduce(function (s, x) { return s + x; }, 0) + priced.tax / fx.rate) : '',
      quotation_id: before ? (before.quotation_id || '') : quote ? quote.id : '', ic_po_id: before ? (before.ic_po_id || '') : icPo };
    var o;
    if (before) {
      o = tx.update('sales.sales_order', before.id, ch, p.version);
      Store.find('sales.so_line', function (l) { return l.sales_order_id === before.id; }).forEach(function (l) { tx.update('sales.so_line', l.id, { deleted_at: new Date() }); });
    } else {
      ch.so_no = Numbers.next(tx, user, 'sales_order', date);
      o = tx.insert('sales.sales_order', ch);
    }
    priced.lines.forEach(function (l, i) {
      tx.insert('sales.so_line', { sales_order_id: o.id, line_no: i + 1, item_id: l.item.id, qty: l.qty, uom_code: l.uom, factor: l.factor, list_rate: l.list_rate, scheme_discount: 0,
        manual_discount_pct: l.pct, entered_price: l.entered, line_amount: l.amount, net_rate: l.net, tax_code_id: l.tax_code_id, promised_date: l.promised_date, reserved_qty: 0, delivered_qty: 0, invoiced_qty: 0, fx_amount: fx ? fxAmt[i] : '',
        fulfilment: dtBool_(l.item.is_stocked) ? 'from_stock' : 'service' });
    });
    if (quote) dtQuoteOrdered_(tx, user, quote, o, priced.total);
    res.id = o.id;
  });
  if (p.confirm) return apiOrderConfirm_({ id: res.id }, user);
  return apiOrderGet_({ id: res.id }, user);
}

/** Hash of the fields an approver signs off: if any change after the request, the approval no longer applies. */
function dtOrderHash_(order, lines) {
  var s = JSON.stringify([order.customer_party_id, dtNum_(order.total_value).toFixed(2), dtBool_(order.tax_inclusive), lines.map(function (l) { return [l.item_id, dtNum_(l.qty), dtNum_(l.manual_discount_pct), dtNum_(l.net_rate), dtNum_(l.line_amount)]; })]);
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}
function dtOrderLines_(orderId) { return Store.find('sales.so_line', function (l) { return l.sales_order_id === orderId; }).sort(function (a, b) { return a.line_no - b.line_no; }); }

function apiOrderConfirm_(p, user) {
  var o = Store.get('sales.sales_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  if (o.status !== 'draft') throw new DtError('invalid', 'This order is already ' + dtWordOf_(o.status));
  if (typeof dtDocGate_ === 'function') dtDocGate_(user, o.customer_party_id, 'confirming an order', function () { return dtOrderFromAgreement_(o); });
  var out = {};
  Tx.run('order_confirm', user, function (tx) { out.result = dtConfirmStep_(tx, user, o, 'discount'); });
  var r = apiOrderGet_({ id: o.id }, user);
  r.result = out.result;
  return r;
}

/**
 * Confirmation runs in stages; an approval pauses it and the approver's decision resumes it.
 * stage 'discount' → 'credit' → 'reserve'. Returns {status, message, n?}.
 */
function dtConfirmStep_(tx, user, o, stage) {
  var lines = dtOrderLines_(o.id);
  if (stage === 'discount') {
    var maxPct = Math.max.apply(null, [0].concat(lines.map(function (l) { return dtNum_(l.manual_discount_pct); })));
    var belowFloor = lines.some(function (l) { var it = Store.get('mdm.item', l.item_id) || {}; return it.floor_price !== '' && it.floor_price != null && dtNum_(l.net_rate) / dtLineF_(l) < dtNum_(it.floor_price) - 1e-9; });   // per base unit
    var rule = dtDiscountRule_(user);
    var need = dtLevelFor_(rule.rules, maxPct);
    if (belowFloor && LEVELS_.indexOf(need) > LEVELS_.indexOf('L2')) need = 'L2';
    var selfOk = rule.tt && dtBool_(rule.tt.self_authorise) && LEVELS_.indexOf(user.level) <= LEVELS_.indexOf(need);
    if (maxPct > 0 || belowFloor) {
      if (!selfOk && !(typeof dtQuoteCovers_ === 'function' && dtQuoteCovers_(o, lines))) {   // Drop 13.1: approved on the quotation
        var req = dtRaiseApproval_(tx, user, rule.tt, o, lines, maxPct, need, 'D3');
        tx.update('sales.sales_order', o.id, { status: 'awaiting_approval', discount_approval_id: req.id });
        return { status: 'awaiting_approval', message: 'msg.discount_approval', n: rule.limit === Infinity ? '' : rule.limit, approvers: req._names };
      }
    }
    stage = 'credit';
  }
  if (stage === 'credit') {
    var hold = dtCreditCheck_(user, o);
    if (hold) {
      var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'credit_hold_release'; })[0];
      var req2 = dtRaiseApproval_(tx, user, tt, o, lines, dtNum_(o.total_value), null, 'D2', hold);
      tx.update('sales.sales_order', o.id, { status: 'credit_hold', credit_check: 'held' });
      return { status: 'credit_hold', message: 'msg.over_credit', reason: hold, approvers: req2._names };
    }
    tx.update('sales.sales_order', o.id, { credit_check: user.modules.X10 === false || Config.setting(user.companyId, 'credit.check', 'enforce') === 'off' ? 'not_required' : (o.credit_check === 'overridden' ? 'overridden' : 'passed') });
    stage = 'reserve';
  }
  var short = [];
  if (user.modules.X1 !== false && Config.setting(user.companyId, 'stock.reservation', 'on_confirm') === 'on_confirm') {
    lines.forEach(function (l) {
      var it = Store.get('mdm.item', l.item_id) || {};
      if (!dtBool_(it.is_stocked)) return;
      var want = dtNum_(l.qty) - dtNum_(l.delivered_qty) - dtNum_(l.reserved_qty);
      if (want <= 0) return;
      var f = dtLineF_(l);   // reserved_qty is in the line's unit; stock is reserved in base units
      var got = Stock.reserve(tx, l.item_id, o.ship_from_location_id || dtDefaultLoc_(user), want * f) / f;
      if (got) tx.update('sales.so_line', l.id, { reserved_qty: dtNum_(l.reserved_qty) + got });
      if (got < want - 1e-9) short.push({ item: it.name, short: Ledger.r2(want - got) });
    });
  }
  tx.update('sales.sales_order', o.id, { status: 'confirmed' });
  return { status: 'confirmed', short: short };
}

/** Returns a reason string when the order must wait for Accounts, else null. */
function dtCreditCheck_(user, o) {
  if (user.modules.X10 === false || Config.setting(user.companyId, 'credit.check', 'enforce') === 'off') return null;
  if (o.credit_check === 'overridden') return null;
  var cust = dtCustomerByParty_(o.customer_party_id) || {};
  if (cust.credit_status === 'on_hold' || cust.credit_status === 'blocked') return 'Customer is ' + cust.credit_status.replace('_', ' ') + ' by Accounts';
  var term = Store.get('mdm.payment_term', cust.payment_term_id) || { days: 0 };
  var limit = dtNum_(cust.credit_limit);
  // orders confirmed but not yet billed also use up the limit
  var ex = dtCustExposure_(o.customer_party_id, o.id), open = ex.open, due = ex.due, unbilled = ex.unbilled;
  var exposure = Ledger.r2(due + unbilled + dtNum_(o.total_value));
  // Drop 17.8: a shared credit limit covers all its customers together; the customer's own limit counts too when it has one
  var grp = dtCreditGroupOf_(cust);
  if (grp) {
    var gl = dtNum_(grp.credit_limit), gx = Ledger.r2(dtCreditGroupUsed_(grp.id, o.id).used + dtNum_(o.total_value));
    if (gx > gl + 0.005) return 'Over the shared credit limit of ' + grp.name + ': ₹' + gx.toFixed(2) + ' against ₹' + gl.toFixed(2);
    if (limit && exposure > limit + 0.005) return 'Over the credit limit: ₹' + exposure.toFixed(2) + ' against ₹' + limit.toFixed(2);
  } else {
    if (!limit && dtNum_(term.days) === 0 && due <= 0.005) return null;   // cash customer with nothing outstanding
    if (exposure > limit + 0.005) return 'Over the credit limit: ₹' + exposure.toFixed(2) + ' against ₹' + limit.toFixed(2);
  }
  var company = Store.get('mdm.company', user.companyId) || {};
  var grace = dtNum_(company.credit_grace_days), today = dtDay_();
  var late = open.filter(function (x) { return dtNum_(x.balance) > 0.005 && dtAddDays_(x.due_date, grace) < today; });
  if (late.length) return late.length + ' bill(s) overdue beyond ' + grace + ' days';
  return null;
}

/**
 * Users who may decide: for a limit type, people of the required level or higher in the department with the approve right;
 * for a decision type, people holding the decision permission. Never the person who raised it. Falls back to L1.
 */
/** The right that decides each kind of approval (others: wf.approval_request.approve). */
var APPROVAL_RIGHT_ = { credit_hold_release: 'sales.sales_order.credit_release', document_waiver: 'mdm.party.waive', document_expiry: 'mdm.party.expiry_exception', stock_adjustment: 'purchase.inventory_adjustment.approve' };
function dtApprovers_(user, tt, need, dept, makers) {
  var company = Store.get('mdm.company', user.companyId);
  // roles pass 5: never the raiser, nor whoever made the document (an order drafted by one person and sent by another)
  var people = Store.find('mdm.user', function (u) { return u.status === 'active' && u.id !== user.id && (makers || []).indexOf(u.id) < 0; }).map(function (u) { return { u: u, c: Auth.context(u, company, '') }; });
  var depOf = {}; Store.all('mdm.role').forEach(function (r) { depOf[r.code] = r.department_code; });
  var perm = APPROVAL_RIGHT_[tt.code] || 'wf.approval_request.approve';
  var ok = people.filter(function (x) {
    if (!x.c.can(perm)) return false;
    if (tt.kind === 'decision') return true;
    if (String(need).indexOf('R:') === 0) return x.c.roles.indexOf(need.slice(2)) >= 0;   // a role tier, such as the General Manager
    if (String(need).indexOf('U:') === 0) return x.u.id === need.slice(2);                  // a named person, such as a department head
    return LEVELS_.indexOf(x.c.level) <= LEVELS_.indexOf(need) && x.c.roles.some(function (r) { return depOf[r] === dept; });
  });
  if (tt.code === 'document_expiry') { var lv = dtDxLevels_(user); ok = ok.filter(function (x) { return lv.indexOf(x.c.level) >= 0; }); }   // Drop 17.2: levels named in the setting
  if (!ok.length) ok = people.filter(function (x) { return x.c.level === 'L1' && x.c.can(tt.code === 'credit_hold_release' ? 'wf.approval_request.approve' : perm); });
  // the DigiTrans account only steps in when nobody at the client can
  var client = ok.filter(function (x) { return !x.c.isDigiTrans; });
  return (client.length ? client : ok);
}

function dtRaiseApproval_(tx, user, tt, o, lines, value, need, dept, reason) {
  return dtRaiseApprovalFor_(tx, user, tt, { table: 'sales.sales_order', id: o.id, no: o.so_no, total: o.total_value, hash: dtOrderHash_(o, lines), link: 'orders' }, value, need, dept, reason);
}

/**
 * Raise an approval for any document. doc: {table, id, no, total, hash, link, to?}. need = the authority level required (limit types).
 * Drop 23: doc.to = [user ids] names the approvers outright (a spot or emergency purchase goes to the one senior the buyer named),
 * skipping the search by right and level.
 */
function dtRaiseApprovalFor_(tx, user, tt, doc, value, need, dept, reason) {
  if (!tt) throw new DtError('setup', 'Approval type missing');
  var company = doc.to ? Store.get('mdm.company', user.companyId) : null;
  var who = doc.to ? doc.to.map(function (id) { var u = Store.get('mdm.user', id); return u ? { u: u, c: Auth.context(u, company, '') } : null; }).filter(Boolean) : dtApprovers_(user, tt, need, tt.department_code || dept, doc.makers);
  if (!who.length) throw new DtError('setup', 'Nobody can approve this yet. Ask your administrator to give someone the approve right.');
  var rule = need ? Store.find('mdm.authority_rule', function (r) { return r.transaction_type_id === tt.id && (String(need).indexOf('R:') === 0 ? r.role_code === need.slice(2) : r.authority_level === need && !r.role_code); })[0] : null;
  var req = tx.insert('wf.approval_request', { transaction_type_id: tt.id, source_table: doc.table, source_id: doc.id, document_hash: doc.hash,
    value: value, unit: tt.limit_unit || 'amount', department_code: tt.department_code || dept, raised_by: user.id, authority_rule_id: rule ? rule.id : '',
    decision_right_ids: [], status: 'submitted', owner_self_action: false, submitted_at: new Date(), reason: reason || '' });
  var due = new Date(Date.now() + dtNum_(tt.response_hours || 24) * 3600000);
  who.forEach(function (x, i) {
    tx.insert('wf.approval_step', { approval_request_id: req.id, sequence: 1, part: doc.part || 'A', role_code: x.c.roles[0] || '', assignee_user_id: x.u.id, due_at: due });
    tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: x.u.id, channel: 'in_app', template: 'approval_waiting',
      body: tt.name + ': ' + doc.no + ' · ₹' + dtNum_(doc.total).toFixed(2) + (reason ? ' · ' + reason : ''), link: 'approvals', delivery_status: 'sent', sent_at: new Date() });
  });
  req._names = who.map(function (x) { return x.u.display_name; });
  return req;
}

function apiOrderCancel_(p, user) {
  var o = Store.get('sales.sales_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  if (['draft', 'awaiting_approval', 'confirmed', 'credit_hold'].indexOf(o.status) < 0) throw new DtError('invalid', 'This order has deliveries or bills and can\'t be cancelled');
  if (!p.reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  Tx.run('order_cancel', user, function (tx) {
    dtOrderLines_(o.id).forEach(function (l) {
      if (dtNum_(l.reserved_qty) > 0) { Stock.reserve(tx, l.item_id, o.ship_from_location_id, -dtNum_(l.reserved_qty) * dtLineF_(l)); tx.update('sales.so_line', l.id, { reserved_qty: 0 }); }
    });
    Store.find('wf.approval_request', function (r) { return r.source_id === o.id && ['submitted', 'in_review'].indexOf(r.status) >= 0; }).forEach(function (r) {
      tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: new Date() });
    });
    tx.update('sales.sales_order', o.id, { status: 'cancelled' }, p.version);
    if (typeof dtQuoteReopen_ === 'function') dtQuoteReopen_(tx, user, o);   // Drop 13.1
    tx.log('sales.sales_order', o.id, 'cancel', p.reason);
  });
  return apiOrderGet_({ id: o.id }, user);
}

// ---------------------------------------------------------------- approvals
function apiApprovals_(p, user) {
  var names = {}; Store.all('mdm.user', true).forEach(function (u) { names[u.id] = u.display_name; });
  var mine = Store.find('wf.approval_step', function (s) { return s.assignee_user_id === user.id && !s.decision; });
  return mine.map(function (s) {
    var r = Store.get('wf.approval_request', s.approval_request_id) || {}, tt = Store.get('mdm.transaction_type', r.transaction_type_id) || {};
    if (r.source_table && r.source_table !== 'sales.sales_order') {
      var view = dtApprovalSource_(r.source_table).view(r, user);
      return Object.assign({ stepId: s.id, version: s.version, kind: tt.code, title: tt.name, value: dtNum_(r.value), unit: r.unit, raisedBy: names[r.raised_by], at: r.submitted_at, due: s.due_at, recommend: s.part === 'R' }, view);
    }
    var o = Store.get('sales.sales_order', r.source_id) || {};
    var lines = dtOrderLines_(o.id), items = {}; Store.all('mdm.item').forEach(function (i) { items[i.id] = i; });
    return { stepId: s.id, version: s.version, kind: tt.code, title: tt.name, value: dtNum_(r.value), unit: r.unit, raisedBy: names[r.raised_by], at: r.submitted_at, due: s.due_at,
      order: { id: o.id, no: o.so_no, customer: dtParty_(o.customer_party_id).name, total: dtNum_(o.total_value), status: o.status },
      reason: tt.code === 'credit_hold_release' ? dtCreditCheck_(user, Object.assign({}, o, { credit_check: '' })) : null,
      lines: lines.map(function (l) { return { item: (items[l.item_id] || {}).name, qty: dtNum_(l.qty), list: dtNum_(l.list_rate), pct: dtNum_(l.manual_discount_pct), net: dtNum_(l.net_rate) }; }) };
  }).filter(function (x) { return ['submitted', 'in_review'].indexOf((Store.get('wf.approval_request', Store.get('wf.approval_step', x.stepId).approval_request_id) || {}).status) >= 0; })
    .map(function (x) { var now = new Date(); x.waitDays = x.at ? Math.max(0, Math.floor((now - new Date(x.at)) / 864e5)) : 0; x.pastDue = !!(x.due && new Date(x.due) < now); return x; })   // Drop 19.53: how long it has waited
    .sort(function (a, b) { return new Date(a.at || 0) - new Date(b.at || 0); });   // the oldest first
}

/** Roles pass 5: who made the document an approval is about (beside its raiser): never asked to decide it. A purchase order and its
 *  amendments: the order's maker; a purchase request: the person it is for and who entered it. A cancel asked and the other kinds: the raiser alone. */
function dtApprovalMakers_(r) {
  var tt = Store.get('mdm.transaction_type', r.transaction_type_id) || {};
  if (r.source_table === 'purchase.purchase_order' && tt.code !== 'po_cancel') { var o = Store.get('purchase.purchase_order', r.source_id); return o && o.created_by ? [o.created_by] : []; }
  if (r.source_table === 'purchase.po_amendment') { var a = Store.get('purchase.po_amendment', r.source_id), o2 = a && Store.get('purchase.purchase_order', a.purchase_order_id); return o2 && o2.created_by ? [o2.created_by] : []; }
  if (r.source_table === 'purchase.purchase_request') { var q = Store.get('purchase.purchase_request', r.source_id); return q ? [q.requested_by, q.created_by].filter(Boolean) : []; }
  return [];
}
function apiApprovalDecide_(p, user) {
  var s = Store.get('wf.approval_step', p.stepId);
  if (!s || s.assignee_user_id !== user.id) throw new DtError('no_access', 'msg.no_access');
  if (s.decision) throw new DtError('invalid', 'Already decided');
  var r = Store.get('wf.approval_request', s.approval_request_id);
  if (['submitted', 'in_review'].indexOf(r.status) < 0) throw new DtError('invalid', 'This request is already ' + dtWordOf_(r.status));
  if (r.raised_by === user.id || dtApprovalMakers_(r).indexOf(user.id) >= 0) throw new DtError('sod', 'msg.own_approval');
  // Drop 23: the quick-purchase right alone only decides quick purchases; every other document keeps its old rights
  if (r.source_table !== 'purchase.quick_purchase' && !user.can('wf.approval_request.approve') && !user.can('mdm.party.expiry_exception')) throw new DtError('no_access', 'msg.no_access');
  if (['approve', 'reject', 'return'].indexOf(p.decision) < 0) throw new DtError('invalid', 'Pick approve, reject or return');
  if (p.decision !== 'approve' && !String(p.comment || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'comment', message: 'Say why, so the sender can fix it' }]);
  var tt = Store.get('mdm.transaction_type', r.transaction_type_id);
  var out = {};
  var closeSteps = function (tx, now) {
    tx.update('wf.approval_step', s.id, { decision: p.decision, comment: p.comment || '', decided_at: now }, p.version);
    Store.find('wf.approval_step', function (x) { return x.approval_request_id === r.id && x.id !== s.id && !x.decision; }).forEach(function (x) {
      tx.update('wf.approval_step', x.id, { decision: 'noted', comment: 'Decided by ' + user.name, decided_at: now });
    });
  };
  if (r.source_table && r.source_table !== 'sales.sales_order') {
    // purchase requests and orders: their own module decides what approval means
    var src = dtApprovalSource_(r.source_table);
    Tx.run('approval_decide', user, function (tx) {
      var now = new Date();
      closeSteps(tx, now);
      out.result = src.decide(tx, user, r, p.decision, p.comment || '', now);
      tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: r.raised_by, channel: 'in_app', template: 'approval_' + p.decision,
        body: tt.name + ' ' + (out.result.no || '') + ': ' + p.decision + (p.comment ? ' · ' + p.comment : ''), link: src.link, delivery_status: 'sent', sent_at: now });
    });
    return { result: out.result, waiting: apiApprovals_({}, user) };
  }
  var o = Store.get('sales.sales_order', r.source_id);
  Tx.run('approval_decide', user, function (tx) {
    var now = new Date();
    closeSteps(tx, now);
    var changed = dtOrderHash_(o, dtOrderLines_(o.id)) !== r.document_hash;
    if (p.decision === 'approve' && changed) {
      tx.update('wf.approval_request', r.id, { status: 'voided', closed_at: now });
      tx.update('sales.sales_order', o.id, { status: 'draft' });
      out.result = { status: 'draft', message: 'The order changed after it was sent, so it went back to draft' };
    } else if (p.decision === 'approve') {
      tx.update('wf.approval_request', r.id, { status: 'approved', closed_at: now });
      if (tt.code === 'credit_hold_release') {
        tx.update('sales.sales_order', o.id, { credit_check: 'overridden' });
        out.result = dtConfirmStep_(tx, user, Object.assign({}, o, { credit_check: 'overridden' }), 'reserve');
      } else {
        out.result = dtConfirmStep_(tx, user, o, 'credit');
      }
    } else {
      tx.update('wf.approval_request', r.id, { status: p.decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
      tx.update('sales.sales_order', o.id, { status: 'draft', credit_check: 'not_required' });
      out.result = { status: 'draft' };
    }
    tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: r.raised_by, channel: 'in_app', template: 'approval_' + p.decision,
      body: tt.name + ' ' + o.so_no + ': ' + p.decision + (p.comment ? ' · ' + p.comment : ''), link: 'orders', delivery_status: 'sent', sent_at: now });
  });
  return { result: out.result, waiting: apiApprovals_({}, user) };
}

// ---------------------------------------------------------------- deliveries
/* ---------------------------------------------------------------- Drop 19.21: confirming that goods reached the customer */
/** Deliveries sent and not yet confirmed (counter sales are handed over at once, so they are left out), and those confirmed in the last 7 days. */
function apiDeliveriesSent_(p, user) {
  if (user.modules.X1 === false) throw new DtError('module_off', 'msg.module_off');
  var pos = {}; if (Config.has('sales.pos_bill')) Store.find('sales.pos_bill', function (b) { return b.company_id === user.companyId; }).forEach(function (b) { var iv = Store.get('sales.invoice', b.invoice_id); if (iv && iv.sales_order_id) pos[iv.sales_order_id] = true; });
  var since = dtAddDays_(dtDay_(), -7), names = dtNames_(), row = function (d) { var o = Store.get('sales.sales_order', d.sales_order_id) || {}; return { id: d.id, version: d.version, no: d.delivery_no, date: d.dispatched_at, orderNo: o.so_no || '', customer: o.customer_party_id ? dtParty_(o.customer_party_id).name : '', phone: o.customer_party_id ? String(dtParty_(o.customer_party_id).primary_phone || '').replace(/\D/g, '') : '', vehicle: d.vehicle_no || '',   /* Drop 19.45: phone for Tell the customer */ status: d.status, deliveredOn: d.delivered_on ? dtYmd_(d.delivered_on) : '', receivedBy: d.received_by || '', by: names[d.delivered_confirmed_by] || '', files: dtWkFilesShow_(d.pod_files) }; };
  var mine = Store.find('sales.delivery', function (d) { return d.company_id === user.companyId && d.delivery_kind === 'goods' && !pos[d.sales_order_id]; });
  return { sent: mine.filter(function (d) { return d.status === 'dispatched'; }).sort(function (a, b) { return new Date(b.dispatched_at) - new Date(a.dispatched_at); }).slice(0, 100).map(row),
    done: mine.filter(function (d) { return d.status === 'delivered' && d.delivered_on && dtDay_(d.delivered_on) >= since; }).sort(function (a, b) { return new Date(b.delivered_on) - new Date(a.delivered_on); }).slice(0, 30).map(row), today: dtYmd_(dtDay_()) };
}
/** deliveries.confirm {id, version, receivedBy, date, files}: the goods reached the customer; the signed challan's photo is kept. */
function apiDeliveryConfirm_(p, user) {
  var d = Store.get('sales.delivery', p.id), errs = []; if (!d || d.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (d.status !== 'dispatched') throw new DtError('invalid', 'This delivery is already ' + dtOptLabel_(d.status).toLowerCase());
  var on = p.date ? dtDateIn_(p.date) : dtDay_(), who = String(p.receivedBy || '').trim();
  if (!on || on === 'bad' || on > dtDay_()) errs.push({ field: 'date', message: 'A day up to today' }); else if (d.dispatched_at && on < dtDay_(d.dispatched_at)) errs.push({ field: 'date', message: 'Not before it was sent' });
  if (!who) errs.push({ field: 'receivedBy', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var made = dtWkFiles_(p.files);
  dtWkSave_(made, function () { Tx.run('delivery_confirm', user, function (tx) { tx.update('sales.delivery', d.id, { status: 'delivered', delivered_on: on, received_by: who.slice(0, 120), pod_files: made, delivered_confirmed_by: user.id }, p.version); }); });
  return apiDeliveriesSent_({}, user);
}
function apiDeliveriesPending_(p, user) {
  if (user.modules.X1 === false) throw new DtError('module_off', 'msg.module_off');
  var items = {}; Store.all('mdm.item').forEach(function (i) { items[i.id] = i; });
  var tx0 = {};
  return Store.find('sales.sales_order', function (o) { return o.company_id === user.companyId && ['confirmed', 'part_delivered'].indexOf(o.status) >= 0; }).map(function (o) {
    var lines = dtOrderLines_(o.id).filter(function (l) { return dtBool_((items[l.item_id] || {}).is_stocked) && dtNum_(l.qty) > dtNum_(l.delivered_qty); });
    return { id: o.id, no: o.so_no, date: o.order_date, customer: dtParty_(o.customer_party_id).name, partyId: (Store.get('mdm.customer', o.customer_party_id) || {}).party_id || o.customer_party_id,
      customerId: o.customer_party_id, loc: o.ship_from_location_id || dtDefaultLoc_(user), minLife: dtMinLife_(o.customer_party_id), picked: typeof dtPickReady_ === 'function' ? dtPickReady_('delivery', o.id) : [], lines: lines.map(function (l) {
      var it = items[l.item_id] || {};
      var f = dtLineF_(l), free = Stock.available(tx0, l.item_id, o.ship_from_location_id) / f + dtNum_(l.reserved_qty);   // in the line's unit
      var can = Math.max(0, Math.min(dtNum_(l.qty) - dtNum_(l.delivered_qty), free));
      if (f !== 1 && !dtWholeOk_(l.uom_code, 0.5)) can = Math.floor(can + 1e-9);
      return { soLineId: l.id, itemId: l.item_id, item: it.name, code: it.code, uom: l.uom_code, factor: f, base: it.base_uom, ordered: dtNum_(l.qty), delivered: dtNum_(l.delivered_qty), left: dtNum_(l.qty) - dtNum_(l.delivered_qty),
        reserved: dtNum_(l.reserved_qty), canSend: Ledger.r2(can), batch: Stock.lotted(it) };
    }) };
  }).filter(function (o) { return o.lines.length; });
}

function apiDeliveryCreate_(p, user) {
  if (user.modules.X1 === false) throw new DtError('module_off', 'msg.module_off');
  var o = Store.get('sales.sales_order', p.orderId); if (!o) throw new DtError('not_found', 'Not found');
  if (['confirmed', 'part_delivered'].indexOf(o.status) < 0) throw new DtError('invalid', 'This order is ' + dtWordOf_(o.status));
  // Drop 9.5: from a picked pick list the goods go out exactly as picked (in the order's unit: base ÷ factor); else pick.required may refuse
  var pk = p.pickListId && typeof dtPickForPost_ === 'function' ? dtPickForPost_(user, p.pickListId, 'delivery', o.id) : null;
  if (pk) {
    p.lines = Object.keys(pk.qty).map(function (id) {
      var sl = Store.get('sales.so_line', id) || {}, f = dtLineF_(sl), q = pk.qty[id] / f, it = Store.get('mdm.item', sl.item_id) || {};
      if (f !== 1 && !dtWholeOk_(sl.uom_code, q)) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: it.name + ': ' + Ledger.r2(pk.qty[id]) + ' ' + (it.base_uom || '') + ' picked is not a whole number of ' + sl.uom_code + ' (' + f + ' ' + (it.base_uom || '') + ' each)' }]);
      return { soLineId: id, qty: dtR4_(q) };
    });
  } else if (typeof dtPickRequired_ === 'function') dtPickRequired_(user, 'deliveries', o.ship_from_location_id || dtDefaultLoc_(user));
  var want = (p.lines || []).filter(function (l) { return dtNum_(l.qty) > 0; });
  if (!want.length) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: 'Enter the quantity sent' }]);
  var lines = {}; dtOrderLines_(o.id).forEach(function (l) { lines[l.id] = l; });
  var errs = [];
  want.forEach(function (w, i) {
    var l = lines[w.soLineId];
    if (!l) errs.push({ field: 'line' + i, message: 'Not a line of this order' });
    else if (dtNum_(w.qty) > dtNum_(l.qty) - dtNum_(l.delivered_qty) + 1e-9) errs.push({ field: 'line' + i, message: 'More than ordered: ' + (dtNum_(l.qty) - dtNum_(l.delivered_qty)) + ' left' });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  // Drop 9.2: batches chosen by the store (else earliest due first), never below the customer's least shelf life left
  var minLife = dtMinLife_(o.customer_party_id), shipLoc = o.ship_from_location_id || dtDefaultLoc_(user);
  want.forEach(function (w, i) {
    var it = Store.get('mdm.item', lines[w.soLineId].item_id);
    if (pk && Stock.serial(it) && (pk.picks[w.soLineId] || []).some(function (x) { return !x.lot_id; })) throw new DtError('invalid', 'invalid', [{ field: 'line' + i, message: it.name + ': register the serial numbers of the pieces picked first' }]);
    if (pk) { w._lots = null; w._why = ''; w._picks = pk.picks[w.soLineId]; return; }
    var ch = dtLotChosen_(user, it, shipLoc, dtNum_(w.qty) * dtLineF_(lines[w.soLineId]), w.lots, w.pick_reason, { minLife: minLife, field: 'line' + i, sale: true });   // batches are in base units
    w._lots = ch ? ch.lots : null; w._why = ch ? ch.reason : '';
  });
  // Drop 7: dispatch checklists (a required one must be answered and must not fail)
  var custParty = (Store.get('mdm.customer', o.customer_party_id) || {}).party_id || o.customer_party_id || '', checks = p.checks || [], given = {};
  checks.forEach(function (c) { given[c.checklist_id] = c; });
  var needed = {};
  if (typeof dtRequiredCheck_ === 'function') want.forEach(function (w) { var spec = dtRequiredCheck_('dispatch', lines[w.soLineId].item_id, custParty); if (spec) needed[spec.cl.id] = spec; });
  Object.keys(needed).forEach(function (k) { if (!given[k]) errs.push({ field: 'checks', message: 'Fill the dispatch check "' + (needed[k].cl.name || '') + '" first' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var res = {};
  Tx.run('delivery_create', user, function (tx) {
    var date = new Date(), loc = o.ship_from_location_id || dtDefaultLoc_(user);
    var d = tx.insert('sales.delivery', { delivery_no: Numbers.next(tx, user, 'delivery', date), sales_order_id: o.id, ship_from_location_id: loc, dispatched_at: date, dispatched_by: user.id,
      vehicle_no: String(p.vehicle_no || '').toUpperCase(), lr_no: p.lr_no || '', eway_bill_no: p.eway_bill_no || '', delivery_kind: 'goods', status: 'dispatched' });
    var cost = 0, sent = {};
    want.forEach(function (w) {
      var l = lines[w.soLineId], q = dtNum_(w.qty), f = dtLineF_(l);   // Drop 9.2.1: the order's unit; stock leaves in base units (q × f)
      var rel = Math.min(q, dtNum_(l.reserved_qty));
      if (rel > 0) Stock.reserve(tx, l.item_id, loc, -rel * f);
      var mv = Stock.move(tx, user, [{ movement_type: 'dispatch', date: date, item_id: l.item_id, location_id: loc, qty_in: 0, qty_out: q * f, lots: w._lots, picks: w._picks || null, pick_reason: w._why, min_life_pct: minLife, source_table: 'sales.delivery', source_id: d.id }])[0];
      cost += -dtNum_(mv.value);
      // one line per batch, so the delivery note and a recall show which batch went (in the order's unit)
      var byLot = {}; Stock.parts(mv).forEach(function (x) { var k = x.lot_id || ''; (byLot[k] = byLot[k] || { q: 0, id: x.id }).q += dtNum_(x.qty_out); });
      Object.keys(byLot).forEach(function (k) { tx.insert('sales.delivery_line', { delivery_id: d.id, so_line_id: l.id, item_id: l.item_id, lot_id: k, qty: dtR4_(byLot[k].q / f), stock_ledger_id: byLot[k].id }); });
      tx.update('sales.so_line', l.id, { delivered_qty: dtNum_(l.delivered_qty) + q, reserved_qty: dtNum_(l.reserved_qty) - rel });
      sent[l.id] = (sent[l.id] || 0) + q;
    });
    cost = Ledger.r2(cost);
    if (cost > 0) Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'sales.delivery', sourceId: d.id, module: 'C1', narration: 'Cost of goods sent: ' + d.delivery_no + ' / ' + o.so_no,
      lines: [{ ledger_id: Ledger.setting(user, 'ledger.cogs'), debit: cost }, { ledger_id: Ledger.setting(user, 'ledger.stock'), credit: cost }] });
    var all = Object.keys(lines).map(function (k) { return lines[k]; }).filter(function (l) { return dtBool_((Store.get('mdm.item', l.item_id) || {}).is_stocked); });
    var done = all.every(function (l) { return dtNum_(l.delivered_qty) + (sent[l.id] || 0) >= dtNum_(l.qty) - 1e-9; });
    tx.update('sales.sales_order', o.id, { status: done ? 'delivered' : 'part_delivered' });
    checks.forEach(function (c) {
      var w = dtWriteCheck_(tx, user, { checklist_id: c.checklist_id, kind: 'dispatch', ref_table: 'sales.delivery', ref_id: d.id, ref_no: d.delivery_no, party_id: custParty, item_id: c.item_id || '', answers: c.answers, note: c.note });
      if (w.result === 'fail') throw new DtError('invalid', 'invalid', [{ field: 'checks', message: 'The dispatch check failed on a mandatory point: the goods cannot go' }]);
    });
    if (pk) dtPickPosted_(tx, user, pk, d.id);
    res.id = d.id; res.no = d.delivery_no;
  });
  return { id: res.id, no: res.no, pending: apiDeliveriesPending_({}, user) };
}

// ---------------------------------------------------------------- bills
/** Quantity that can be billed on a line: delivered for stocked goods (when deliveries are on), ordered otherwise. */
function dtBillable_(user, l) {
  var it = Store.get('mdm.item', l.item_id) || {};
  var upto = dtBool_(it.is_stocked) && user.modules.X1 !== false ? dtNum_(l.delivered_qty) : dtNum_(l.qty);
  return Math.max(0, upto - dtNum_(l.invoiced_qty));
}
function apiInvoicesPending_(p, user) {
  return Store.find('sales.sales_order', function (o) { return o.company_id === user.companyId && ['confirmed', 'part_delivered', 'delivered'].indexOf(o.status) >= 0; }).map(function (o) {
    var lines = dtOrderLines_(o.id), amt = 0;
    lines.forEach(function (l) { amt += dtBillable_(user, l) * dtNum_(l.net_rate); });
    return { id: o.id, no: o.so_no, customer: dtParty_(o.customer_party_id).name, status: o.status, taxable: Ledger.r2(amt), currency: o.currency_code || '', fxRate: o.currency_code && typeof dtFxRate_ === 'function' ? dtFxRate_(user, o.currency_code, dtDay_()) || dtNum_(o.fx_rate) : 0 };
  }).filter(function (o) { return o.taxable > 0; });
}

function apiInvoiceCreate_(p, user) {
  if (!user.can('sales.invoice.create')) throw new DtError('no_access', 'msg.no_access');
  var o = Store.get('sales.sales_order', p.orderId); if (!o) throw new DtError('not_found', 'Not found');
  if (['confirmed', 'part_delivered', 'delivered'].indexOf(o.status) < 0) throw new DtError('invalid', 'This order is ' + dtWordOf_(o.status));
  var pt = dtParty_(o.customer_party_id), cust = dtCustomerByParty_(o.customer_party_id) || {};
  var ship = Store.get('mdm.party_address', o.shipping_address_id) || dtBillAddr_(o.customer_party_id) || {};
  var pos = dtPos_(user, ship, pt);
  var intra = pos === dtBranchState_(user), zero = pos === '96' && dtExportLut_(user);
  var lines = dtOrderLines_(o.id).map(function (l) { return { l: l, q: dtBillable_(user, l) }; }).filter(function (x) { return x.q > 0; });
  if (!lines.length) throw new DtError('invalid', 'Nothing to bill yet: send the goods first');
  var term = Store.get('mdm.payment_term', o.payment_term_id || cust.payment_term_id) || { days: 0 };
  var inclusive = dtBool_(o.tax_inclusive), date = dtDay_(p.invoice_date);
  var fx = o.currency_code && typeof dtFxIn_ === 'function' ? dtFxIn_(user, { currency: o.currency_code, fx_rate: p.fx_rate }, date) : null;   // Drop 11.4: the rate of the bill's day
  // the GST rate is the one in force on the bill's date; an ended rate stops the bill
  var errs = [];
  var calc = lines.map(function (x) {
    var l = x.l, it = Store.get('mdm.item', l.item_id), t = Tax.forItem(it, date);
    if (t.error) { errs.push({ field: 'lines', message: t.error }); return null; }
    // the agreed line amount is shared out by quantity; the last bill takes what is left, so the total stays exact
    var lineAmt = dtNum_(l.line_amount) || Ledger.r2(dtNum_(l.net_rate) * dtNum_(l.qty));
    var already = Store.find('sales.invoice_line', function (z) { return z.so_line_id === l.id; })
      .reduce(function (s, z) { return s + (inclusive ? dtNum_(z.taxable_value) + dtNum_(z.cgst) + dtNum_(z.sgst) + dtNum_(z.igst) + dtNum_(z.cess) : dtNum_(z.taxable_value)); }, 0);
    var last = dtNum_(l.invoiced_qty) + x.q >= dtNum_(l.qty) - 1e-9;
    var amt = last ? Ledger.r2(lineAmt - already) : Ledger.r2(lineAmt * x.q / dtNum_(l.qty)), fxa = '';
    if (fx) {
      var fxBefore = Store.find('sales.invoice_line', function (z) { return z.so_line_id === l.id; }).reduce(function (s, z) { return s + dtNum_(z.fx_amount); }, 0);
      fxa = last ? Ledger.r2(dtNum_(l.fx_amount) - fxBefore) : Ledger.r2(dtNum_(l.fx_amount) * x.q / dtNum_(l.qty)); amt = Ledger.r2(fxa * fx.rate);
    }
    var g = dtLineTax_(amt, inclusive, t.tc, intra, zero), listQ = Ledger.r2(dtNum_(l.list_rate) * x.q);
    var above = g.taxable > listQ;
    if (fx) above = true;   // no list price in a currency
    return { l: l, it: it, tc: t.tc, q: x.q, fx: fxa, taxable: g.taxable, g: g, rate: above ? dtR4_(g.taxable / x.q) : dtNum_(l.list_rate), discount: above ? 0 : Ledger.r2(listQ - g.taxable) };
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var res = {};
  Tx.run('invoice_create', user, function (tx) {
    var billed = {};
    var inv = dtInvoicePost_(tx, user, { pt: pt, cust: cust, pos: pos, zero: zero, date: date, fx: fx, term: term, orderId: o.id,
      deliveryIds: Store.find('sales.delivery', function (d) { return d.sales_order_id === o.id; }).map(function (d) { return d.id; }),
      eachLine: function (c) { tx.update('sales.so_line', c.l.id, { invoiced_qty: dtNum_(c.l.invoiced_qty) + c.q }); billed[c.l.id] = c.q; } }, calc);
    var fullyBilled = dtOrderLines_(o.id).every(function (l) { return dtNum_(l.invoiced_qty) + (billed[l.id] || 0) >= dtNum_(l.qty) - 1e-9; });
    if (fullyBilled) tx.update('sales.sales_order', o.id, { status: 'invoiced' });
    res.id = inv.id; res.no = inv.invoice_no;
  });
  return apiInvoiceGet_({ id: res.id }, user);
}
/**
 * Drop 22: the posting an order bill and a direct bill share, inside their Tx.run. h: {pt, cust, pos, zero, date, fx, term, orderId,
 * deliveryIds, eachLine(c)}; calc: [{l: {id, uom_code, factor} (the order line, or a bare unit for a direct bill), it, tc, q, fx, taxable,
 * g, rate, discount, desc}]. Inserts the bill and its lines, posts the journal (Dr customer / Cr sales, GST per component, TCS,
 * round-off), opens the open item due by the payment term, uses waiting credits and sends a group company its copy. Returns the bill.
 */
function dtInvoicePost_(tx, user, h, calc) {
  var pt = h.pt, cust = h.cust, pos = h.pos, zero = h.zero, date = h.date, fx = h.fx, term = h.term;
  var taxable = Ledger.r2(calc.reduce(function (s, c) { return s + c.taxable; }, 0));
  var sum = { cgst: 0, sgst: 0, igst: 0, cess: 0 };
  calc.forEach(function (c) { ['cgst', 'sgst', 'igst', 'cess'].forEach(function (k) { sum[k] = Ledger.r2(sum[k] + c.g[k]); }); });
  var tax = Ledger.r2(sum.cgst + sum.sgst + sum.igst + sum.cess), gross = Ledger.r2(taxable + tax);
  var tcs = typeof dtTcsFor_ === 'function' ? dtTcsFor_(user, pt, cust, calc) : { base: 0, amount: 0, codes: [] };   // Drop 10.6: on the value with GST
  gross = Ledger.r2(gross + tcs.amount);
  var grand = fx ? gross : Math.round(gross), round = Ledger.r2(grand - gross), fxTotal = fx ? Ledger.r2(calc.reduce(function (s, c) { return s + c.fx; }, 0) + (tax + tcs.amount) / fx.rate) : '';
  var allZero = calc.every(function (c) { return !dtNum_(c.tc.gst_rate); });
  var inv = tx.insert('sales.invoice', { invoice_no: Numbers.next(tx, user, 'sales_invoice', date), invoice_type: pos === '96' ? 'export' : allZero ? 'bill_of_supply' : 'tax_invoice', invoice_date: date,
    customer_party_id: pt.id, billing_gstin: pt.gstin || '', place_of_supply: pos, reverse_charge: false, export_under_lut: zero, sales_order_id: h.orderId || '',
    delivery_ids: h.deliveryIds || [],
    currency_code: fx ? fx.cur : 'INR', fx_rate: fx ? fx.rate : 1, fx_total: fxTotal, taxable_value: taxable, tax_total: tax, round_off: round, grand_total: grand, tcs_base: tcs.base || '', tcs_amount: tcs.amount || '', status: 'issued' });
  calc.forEach(function (c, i) {
    tx.insert('sales.invoice_line', { invoice_id: inv.id, line_no: i + 1, so_line_id: c.l.id || '', delivery_line_id: '', item_id: c.it.id, description: c.desc || c.it.name, hsn_sac: c.it.hsn_sac,
      qty: c.q, uom_code: c.l.uom_code, factor: dtLineF_(c.l), rate: c.rate, discount: c.discount, taxable_value: c.taxable, tax_code_id: c.tc.id,
      cgst: c.g.cgst, sgst: c.g.sgst, igst: c.g.igst, cess: c.g.cess, fx_amount: fx ? c.fx : '' });
    if (h.eachLine) h.eachLine(c);
  });
  // journal: Dr customer / Cr sales, GST output (one line per component and rate, each with its tax line) and round-off
  var jl = [{ ledger_id: cust.receivable_ledger_id || Ledger.setting(user, 'ledger.receivable_control'), debit: grand, party_id: pt.id, _recv: true },
    { ledger_id: Ledger.setting(user, 'ledger.sales'), credit: taxable }];
  var byRate = {};
  calc.forEach(function (c) {
    var k = c.tc.id; byRate[k] = byRate[k] || { tc: c.tc, taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, hsn: c.it.hsn_sac };
    var b = byRate[k]; b.taxable = Ledger.r2(b.taxable + c.taxable); ['cgst', 'sgst', 'igst', 'cess'].forEach(function (x) { b[x] = Ledger.r2(b[x] + c.g[x]); });
  });
  Object.keys(byRate).forEach(function (k) {
    var b = byRate[k];
    [['cgst', 'ledger.cgst_output', dtNum_(b.tc.gst_rate) / 2], ['sgst', 'ledger.sgst_output', dtNum_(b.tc.gst_rate) / 2], ['igst', 'ledger.igst_output', dtNum_(b.tc.gst_rate)], ['cess', 'ledger.cess_output', dtNum_(b.tc.cess_rate)]].forEach(function (x) {
      if (!b[x[0]]) return;
      jl.push({ ledger_id: Ledger.setting(user, x[1]), credit: b[x[0]], tax: { tax_code_id: k, component: x[0], direction: 'output', taxable_value: b.taxable, rate: x[2], place_of_supply: pos, party_gstin: pt.gstin || '', hsn_sac: b.hsn } });
    });
  });
  tcs.codes.forEach(function (x) { jl.push({ ledger_id: Ledger.setting(user, 'ledger.tcs_payable'), credit: x.amount, line_narration: 'TCS ' + (x.tc.section || '') + ' @ ' + x.rate + '%', tax: { tax_code_id: x.tc.id, component: 'tcs', direction: 'collected', taxable_value: x.base, rate: x.rate, party_gstin: pt.gstin || '' } }); });
  if (round > 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), credit: round });
  if (round < 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), debit: -round });
  var je = Ledger.post(tx, user, { voucherType: 'sales', date: date, sourceTable: 'sales.invoice', sourceId: inv.id, module: 'C3', narration: 'Bill ' + inv.invoice_no + ' · ' + pt.name, lines: jl });
  tx.update('sales.invoice', inv.id, { journal_entry_id: je.id });
  var recvLine = je._lines.filter(function (l) { return l._recv; })[0]._line;
  var invOi = tx.insert('fin.open_item', { party_id: pt.id, side: 'receivable', kind: 'invoice', journal_line_id: recvLine.id, document_no: inv.invoice_no, document_date: date,
    due_date: dtAddDays_(date, dtNum_(term.days)), amount: grand, balance: grand, status: 'open', currency_code: fx ? fx.cur : '', fx_rate: fx ? fx.rate : '', fx_amount: fxTotal, fx_balance: fxTotal });
  if (fx) dtFxUseWaiting_(tx, user, 'receivable', pt.id, cust.receivable_ledger_id || Ledger.setting(user, 'ledger.receivable_control'), invOi, date); else
  if (typeof dtUseWaitingCreditsR_ === 'function') dtUseWaitingCreditsR_(tx, user, pt.id, invOi, date);   // advances, credit notes and receipts on account
  if (typeof dtIcBillOut_ === 'function') dtIcBillOut_(tx, user, Object.assign({}, inv, { journal_entry_id: je.id }), calc);   // Drop 8.6.3: a group company here gets the bill in its books
  return inv;
}

// ---------------------------------------------------------------- Drop 22: the direct sales bill
/**
 * A bill typed with its customer, lines and GST, with no order and no delivery: offered only while the company has Stores and Stock on
 * hand both off (the Accounts product). It follows the company, not the person, so the DigiTrans account (never limited by parts) can bill
 * in such a company and cannot in one that keeps stock. It never moves stock, and a credit note on it takes no goods back into stock.
 */
function dtDirectBillOn_(user) { return !dtPartOn_(user.companyId, 'stores') && !dtPartOn_(user.companyId, 'onhand'); }
// Drop 22.1: the Accounts roles hold sales.invoice.direct, which counts only while purchase is not available to the client (the Purchase desk part off,
// or the purchase module C4 switched off); the full billing right (sales.invoice.create) counts wherever stock is not kept.
function dtPurchaseOff_(companyId) { return !dtPartOn_(companyId, 'desk') || !Modules.on(companyId).C4; }
function dtDirectBillMay_(user) { return user.can('sales.invoice.create') || (user.can('sales.invoice.direct') && dtPurchaseOff_(user.companyId)); }
function dtDirectBillGate_(user) { if (!dtDirectBillOn_(user)) throw new DtError('invalid', 'bl.direct_stock'); if (!dtDirectBillMay_(user)) throw new DtError('no_access', 'msg.no_access'); }
/** invoices.directLookups {probe}: customers and items for the form; probe only says it is offered (no reads). */
function apiInvoiceDirectLookups_(p, user) {
  dtDirectBillGate_(user);
  if (p.probe) return { on: true };
  var tax = {}, parties = {}; Store.all('mdm.party').forEach(function (x) { parties[x.id] = x; });
  return {
    branchState: dtBranchState_(user), myLimit: null, lut: dtExportLut_(user), inclusiveDefault: String(Config.setting(user.companyId, 'sales.prices_include_tax', 'no')) === 'yes',
    customers: Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status === 'active'; }).map(function (c) {
      var pt = parties[c.party_id] || {}, a = dtBillAddr_(c.party_id) || {};
      return { id: c.id, partyId: c.party_id, name: pt.name, city: a.city, state: a.country_code && a.country_code !== 'IN' ? '96' : a.state_code, credit: c.credit_status };
    }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }),
    items: Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && !i._archived && dtBool_(i.is_sold); }).map(function (i) {
      var t0 = Tax.forItem(i, new Date()), tc = t0.tc || {}, gst = dtNum_(tc.gst_rate), pct = gst + dtNum_(tc.cess_rate), pr = dtPriceRow_(user, null, i, 1, pct) || {};
      var units = dtItemUnits_(i).map(function (u) { var pu = u.factor === 1 ? pr : dtPriceRow_(user, null, i, 1, pct, u.uom, u.factor) || {}; u.rate = pu.rate == null ? null : dtR4_(pu.rate); u.mrp = pu.mrp == null ? null : pu.mrp; return u; });
      return { id: i.id, code: i.code, name: i.name, bc: dtItemBarcodes_(i).join(' '), uom: i.sales_uom || i.base_uom, base: i.base_uom, units: units, gst: gst, cess: dtNum_(tc.cess_rate), taxOk: !t0.error, taxError: t0.error || '',
        available: null, rate: pr.rate == null ? null : dtR4_(pr.rate), mrp: pr.mrp == null ? null : pr.mrp, floor: null };
    }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); })
  };
}
/**
 * invoices.direct {customerId, date, lines: [{itemId, description, qty, uom, rate, discount, amount?}], taxInclusive, lut} → {id, no}.
 * rate is per unit in the bill's terms (with GST when taxInclusive), discount a % off it; amount, when sent, is the agreed line total.
 * GST from Tax.forItem on the bill's date, by place of supply; the MRP is checked; over the credit limit (own or shared), on hold or
 * overdue is refused with the reason. Posted through dtInvoicePost_, as an order bill.
 */
function apiInvoiceDirect_(p, user) {
  dtDirectBillGate_(user);
  var cust = p.customerId ? Store.get('mdm.customer', p.customerId) : null;
  if (!cust || cust.company_id !== user.companyId || cust.status !== 'active') throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: 'Pick a customer' }]);
  if (cust.credit_status === 'blocked') throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: 'This customer is blocked by Accounts' }]);
  var pt = dtParty_(cust.party_id), pos = dtPos_(user, dtBillAddr_(cust.party_id) || {}, pt);
  var intra = pos === dtBranchState_(user), zero = pos === '96' && dtExportLut_(user) && p.lut !== false, inclusive = !!p.taxInclusive;
  var date = dtDay_(p.date || undefined), today = dtDay_();
  if (isNaN(date.getTime()) || date > today) throw new DtError('invalid', 'invalid', [{ field: 'date', message: 'Enter a date up to today' }]);
  var term = Store.get('mdm.payment_term', cust.payment_term_id) || { days: 0 }, errs = [], calc = [];
  if (!p.lines || !p.lines.length) errs.push({ field: 'lines', message: 'Add at least one item' });
  (p.lines || []).forEach(function (l, i) {
    var it = Store.get('mdm.item', l.itemId), f = 'line' + i, qty = dtNum_(l.qty), rate = dtNum_(l.rate), disc = dtNum_(l.discount);
    if (!it || it.company_id !== user.companyId || it.status !== 'active' || !dtBool_(it.is_sold)) { errs.push({ field: f, message: 'This item is not for sale' }); return; }
    var t = Tax.forItem(it, date); if (t.error) { errs.push({ field: f, message: t.error }); return; }
    if (!(qty > 0)) { errs.push({ field: f, message: it.name + ': enter a quantity above 0' }); return; }
    var un; try { un = dtLineUnit_(it, l.uom, it.sales_uom); } catch (e) { errs.push({ field: f, message: e.errors && e.errors[0] ? e.errors[0].message : String(e.message) }); return; }
    if (!dtWholeOk_(un.uom, qty)) { errs.push({ field: f, message: it.name + ': ' + un.uom + ' is counted in whole numbers' }); return; }
    if (isNaN(disc) || disc < 0 || disc >= 100) { errs.push({ field: f, message: it.name + ': discount must be 0 to 99%' }); return; }
    var hasAmt = l.amount !== undefined && l.amount !== null && l.amount !== '';
    var amt = hasAmt ? Ledger.r2(l.amount) : Ledger.r2(qty * rate * (1 - disc / 100));
    if (!(amt > 0)) { errs.push({ field: f, message: it.name + ': enter a price above 0' }); return; }
    var g = dtLineTax_(amt, inclusive, t.tc, intra, zero), full = rate > 0 ? Math.max(g.taxable, dtLineTax_(Ledger.r2(qty * rate), inclusive, t.tc, intra, zero).taxable) : g.taxable;   // the rate before discount, for the printed bill
    var pr = dtPriceRow_(user, cust, it, qty, dtNum_(t.tc.gst_rate) + dtNum_(t.tc.cess_rate), un.uom, un.factor);
    if (pr && pr.mrp != null && (g.taxable + g.total) / qty > pr.mrp + 0.005)
      { errs.push({ field: f, message: it.name + ': ₹' + ((g.taxable + g.total) / qty).toFixed(2) + ' with GST is above the MRP of ₹' + pr.mrp.toFixed(2) }); return; }
    calc.push({ l: { id: '', uom_code: un.uom, factor: un.factor }, it: it, tc: t.tc, q: qty, fx: '', taxable: g.taxable, g: g, rate: dtR4_(full / qty), discount: Ledger.r2(full - g.taxable), desc: String(l.description || '').trim() });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  dtDocGate_(user, cust.party_id, 'a new bill');   // Drop 17.2: expired documents, as a new order
  var res = {};
  Tx.run('invoice_direct', user, function (tx) {
    var taxable = calc.reduce(function (s, c) { return s + c.taxable; }, 0), tax = calc.reduce(function (s, c) { return s + c.g.total; }, 0);
    var tcs = typeof dtTcsFor_ === 'function' ? dtTcsFor_(user, pt, cust, calc) : { amount: 0 };
    var why = dtCreditCheck_(user, { id: '', customer_party_id: pt.id, total_value: Math.round(Ledger.r2(taxable + tax + tcs.amount)), credit_check: '' });   // checked under the lock
    if (why) throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: why }]);
    var inv = dtInvoicePost_(tx, user, { pt: pt, cust: cust, pos: pos, zero: zero, date: date, fx: null, term: term }, calc);
    res.id = inv.id; res.no = inv.invoice_no;
  });
  return res;
}

function apiInvoices_(p, user) {
  var q = String(p.q || '').toLowerCase().trim();
  var open = {}, today = dtDay_(); Store.find('fin.open_item', function (x) { return x.kind === 'invoice'; }).forEach(function (x) { open[x.document_no] = x; });
  return Store.find('sales.invoice', function (i) { return i.company_id === user.companyId; }).map(function (i) {
    var oi = open[i.invoice_no] || {};
    var late = oi.due_date && dtNum_(oi.balance) > 0 && i.status !== 'cancelled' ? Math.round((today - dtDay_(oi.due_date)) / 864e5) : 0;   // Drop 19.50: days past the due date
    return { id: i.id, no: i.invoice_no, date: i.invoice_date, customer: dtParty_(i.customer_party_id).name, total: dtNum_(i.grand_total), balance: oi.balance === undefined ? null : dtNum_(oi.balance), status: i.status, paid: oi.status, archived: !!i._archived, dueDate: oi.due_date || '', overdueDays: late > 0 ? late : 0 };
  }).filter(function (r) { return (!q || [r.no, r.customer].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; })) && (!p.overdue || r.overdueDays > 0); })
    .sort(function (a, b) { return p.overdue ? b.overdueDays - a.overdueDays : String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

/** Everything the printable bill needs. */
/**
 * Drop 19.26: the UPI payment link printed as a QR on a bill: the UPI id of the bank account printed on bills (is_default_receipt), the
 * company's name, what is still due on the bill and the bill number. Only for a bill in rupees with something due and not cancelled.
 */
function dtBillUpi_(user, i, oi) {
  if (i.status === 'cancelled' || (i.currency_code && i.currency_code !== 'INR') || !(dtNum_(oi.balance) > 0)) return null;
  var ba = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && dtBool_(b.is_default_receipt) && String(b.upi_id || '').trim() && b.status !== 'stopped' && !b.deleted_at; })[0]; if (!ba) return null;
  var co = Store.get('mdm.company', user.companyId) || {}, name = String(co.trade_name || co.legal_name || '').slice(0, 40), amt = Ledger.r2(dtNum_(oi.balance)).toFixed(2), id = String(ba.upi_id).trim();
  return { id: id, amount: Number(amt), link: 'upi://pay?pa=' + encodeURIComponent(id) + '&pn=' + encodeURIComponent(name) + '&am=' + amt + '&cu=INR&tn=' + encodeURIComponent('Bill ' + i.invoice_no) };
}
function apiInvoiceGet_(p, user) {
  var i = Store.get('sales.invoice', p.id); if (!i) throw new DtError('not_found', 'Not found');
  var co = Store.get('mdm.company', i.company_id) || {}, br = Store.get('mdm.branch', i.branch_id) || {}, pt = dtParty_(i.customer_party_id);
  var o = Store.get('sales.sales_order', i.sales_order_id) || {}, sers = typeof dtInvoiceSerials_ === 'function' ? dtInvoiceSerials_(i) : {};   // Drop 19.3
  var bill = dtBillAddr_(pt.id) || {}, ship = Store.get('mdm.party_address', o.shipping_address_id) || bill;
  var states = {}; Store.all('mdm.gst_state').forEach(function (s) { states[s.code] = s.name; });
  var countries = {}; Store.all('mdm.country').forEach(function (x) { countries[x.code] = x.name; });
  function place(a) { return a.country_code && a.country_code !== 'IN' ? [a.region, countries[a.country_code]].filter(Boolean).join(', ') : states[a.state_code]; }
  var oi = Store.find('fin.open_item', function (x) { return x.kind === 'invoice' && x.document_no === i.invoice_no; })[0] || {};
  var lines = Store.find('sales.invoice_line', function (l) { return l.invoice_id === i.id; }).sort(function (a, b) { return a.line_no - b.line_no; });
  var taxSum = {};
  lines.forEach(function (l) {
    var k = l.hsn_sac + '|' + dtNum_(dtTaxCode_(l.tax_code_id).gst_rate);
    var t = taxSum[k] = taxSum[k] || { hsn: l.hsn_sac, rate: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate), taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0 };
    ['taxable_value', 'cgst', 'sgst', 'igst', 'cess'].forEach(function (f) { var key = f === 'taxable_value' ? 'taxable' : f; t[key] = Ledger.r2(t[key] + dtNum_(l[f])); });
  });
  return { archived: !!i._archived, fx: i.currency_code && i.currency_code !== 'INR' ? { cur: i.currency_code, rate: dtNum_(i.fx_rate), total: dtNum_(i.fx_total), balance: dtNum_(oi.fx_balance) } : null,
    id: i.id, no: i.invoice_no, type: i.invoice_type, date: i.invoice_date, status: i.status, orderNo: o.so_no, pos: i.place_of_supply, posName: states[i.place_of_supply],
    seller: { name: co.legal_name, trade: co.trade_name, gstin: br.gstin || '', address: [br.address_line1 || co.address_line1, br.address_line2, br.city || co.city, br.pin_code || co.pin_code].filter(Boolean).join(', '), state: states[br.state_code || co.state_code] },
    buyer: { name: dtPartyLegal_(pt), trade: dtPartyTrade_(pt), gstin: i.billing_gstin, address: [bill.address_line1, bill.address_line2, bill.city, bill.pin_code].filter(Boolean).join(', '), state: place(bill),
      shipTo: [ship.address_line1, ship.city, ship.pin_code, ship.country_code && ship.country_code !== 'IN' ? countries[ship.country_code] : ''].filter(Boolean).join(', ') },
    lut: dtBool_(i.export_under_lut), irn: i.irn || '', ackNo: i.ack_no || '', ackDate: i.ack_date ? dtYmd_(i.ack_date) : '', qr: i.signed_qr || '', ewayNo: i.eway_bill_no || '',
    lines: lines.map(function (l) { return { n: l.line_no, serials: sers[l.so_line_id] || [], item: l.description, hsn: l.hsn_sac, qty: dtNum_(l.qty), uom: l.uom_code, rate: dtNum_(l.rate), discount: dtNum_(l.discount), taxable: dtNum_(l.taxable_value), fx: l.fx_amount === '' || l.fx_amount == null ? null : dtNum_(l.fx_amount), cgst: dtNum_(l.cgst), sgst: dtNum_(l.sgst), igst: dtNum_(l.igst), cess: dtNum_(l.cess), gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate) }; }),
    taxSummary: Object.keys(taxSum).map(function (k) { return taxSum[k]; }),
    tcs: dtNum_(i.tcs_amount), taxable: dtNum_(i.taxable_value), tax: dtNum_(i.tax_total), roundOff: dtNum_(i.round_off), total: dtNum_(i.grand_total), words: dtRupeesInWords_(dtNum_(i.grand_total)),
    balance: oi.balance === undefined ? null : dtNum_(oi.balance), dueDate: oi.due_date,
    ic: typeof dtIcInvoiceInfo_ === 'function' ? dtIcInvoiceInfo_(i) : null,
    upi: dtBillUpi_(user, i, oi),   // Drop 19.26
    phone: String(pt.primary_phone || '').replace(/\D/g, '')   // Drop 19.35: for the WhatsApp reminder
  };
}

/** Indian numbering in words: 1,23,456 → One Lakh Twenty-Three Thousand Four Hundred Fifty-Six Rupees Only. */
function dtRupeesInWords_(n) {
  var a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var t = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function two(x) { return x < 20 ? a[x] : t[Math.floor(x / 10)] + (x % 10 ? '-' + a[x % 10] : ''); }
  function three(x) { return (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : ''); }
  var r = Math.floor(n), p = Math.round((n - r) * 100), parts = [];
  var cr = Math.floor(r / 10000000), lk = Math.floor(r / 100000) % 100, th = Math.floor(r / 1000) % 100, rest = r % 1000;
  if (cr) parts.push(three(cr) + ' Crore'); if (lk) parts.push(two(lk) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand'); if (rest) parts.push(three(rest));
  return (parts.length ? parts.join(' ') : 'Zero') + ' Rupees' + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only';
}

// ---------------------------------------------------------------- receipts
/** Drop 19.61: money received today (receipts dated today, not bounced or cancelled): the total, by way paid, and what this person took. */
function dtReceivedToday_(user) {
  var today = dtYmd_(dtDay_()), by = {}, total = 0, mine = 0, n = 0;
  Store.find('fin.receipt', function (r) { return r.company_id === user.companyId && r.receipt_date && dtYmd_(r.receipt_date) === today && r.status !== 'bounced' && r.status !== 'cancelled' && !r.deleted_at; }).forEach(function (r) {
    var a = dtNum_(r.amount); n++; total += a; by[r.mode || 'other'] = (by[r.mode || 'other'] || 0) + a; if (r.received_by === user.id) mine += a;
  });
  return { n: n, total: Ledger.r2(total), mine: Ledger.r2(mine), byMode: Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).map(function (k) { return { mode: k, amount: Ledger.r2(by[k]) }; }) };
}
function apiReceiptsOpen_(p, user) {
  var parties = {}; Store.all('mdm.party').forEach(function (x) { parties[x.id] = x; });
  var open = Store.find('fin.open_item', function (x) { return x.side === 'receivable' && x.status !== 'settled' && x.status !== 'written_off' && !dtIsFx_(x); });   // Drop 11.4: bills in a currency are settled under Foreign currency
  var due = {}; open.forEach(function (x) { due[x.party_id] = Ledger.r2((due[x.party_id] || 0) + dtNum_(x.balance)); });
  var out = {
    cashLimit: dtNum_(Config.setting(user.companyId, 'cash.receipt_limit', '199999')),
    banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { return { id: b.id, kind: b.account_kind, name: b.account_kind === 'cash' ? 'Cash' : (b.bank_name + (b.account_no_last4 ? ' ••' + b.account_no_last4 : '')), isDefault: dtBool_(b.is_default_receipt) }; }),
    customers: Object.keys(due).filter(function (k) { return due[k] > 0.005; }).map(function (k) { return { partyId: k, name: (parties[k] || {}).name, due: due[k] }; }).sort(function (a, b) { return b.due - a.due; }),
    allCustomers: Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status !== 'inactive'; }).map(function (c) { return { partyId: c.party_id, name: (parties[c.party_id] || {}).name, due: due[c.party_id] || 0 }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }),
    gstRates: Store.find('mdm.tax_code', function (t) { return t.kind === 'gst' && dtNum_(t.gst_rate) > 0 && (!t.valid_to || dtDay_(t.valid_to) >= dtDay_()); }).map(function (t) { return { id: t.id, name: t.name, rate: dtNum_(t.gst_rate) }; }).sort(function (a, b) { return a.rate - b.rate; })
  };
  out.today = dtReceivedToday_(user);   // Drop 19.61
  if (p.partyId) out.bills = open.filter(function (x) { return x.party_id === p.partyId && (x.kind === 'invoice' || x.kind === 'charge' || x.kind === 'opening'); }).sort(function (a, b) { return new Date(a.document_date) - new Date(b.document_date); })
    .map(function (x) { return { id: x.id, no: x.document_no, date: x.document_date, due: x.due_date, amount: dtNum_(x.amount), balance: dtNum_(x.balance), late: new Date(x.due_date) < dtDay_() }; });
  return out;
}

function apiReceiptCreate_(p, user) {
  if (user.modules.C5 === false) throw new DtError('module_off', 'msg.module_off');
  var amt = Ledger.r2(p.amount), mode = p.mode || 'cash';
  var errs = [];
  if (!p.partyId || !dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick a customer' });
  var kept = Ledger.r2(dtNum_(p.tds)); if (kept < 0) errs.push({ field: 'tds', message: 'Enter zero or more' });   // Drop 10.6: TDS the customer kept back
  if (kept > 0 && p.advance) errs.push({ field: 'tds', message: 'Enter the TDS when the bill is settled, not on an advance' });
  if (!(amt > 0) && !(amt === 0 && kept > 0)) errs.push({ field: 'amount', message: 'Enter the amount received' });
  if (['cash', 'cheque', 'neft_rtgs', 'upi', 'card'].indexOf(mode) < 0) errs.push({ field: 'mode', message: 'Pick how it was paid' });
  var limit = dtNum_(Config.setting(user.companyId, 'cash.receipt_limit', '199999'));
  if (mode === 'cash' && amt > limit) errs.push({ field: 'amount', message: 'Cash above ₹' + limit.toLocaleString('en-IN') + ' can\'t be taken from one person in a day (Income Tax s.269ST). Take it by bank or UPI.' });
  if (mode === 'cash') {
    var today = dtDay_(), sameDay = Store.find('fin.receipt', function (r) { return r.party_id === p.partyId && r.mode === 'cash' && r.status === 'posted' && dtDay_(r.receipt_date).getTime() === today.getTime(); })
      .reduce(function (s, r) { return s + dtNum_(r.amount); }, 0);
    if (sameDay + amt > limit) errs.push({ field: 'amount', message: 'Cash from this customer today would be ₹' + (sameDay + amt).toFixed(2) + ', above ₹' + limit.toLocaleString('en-IN') });
  }
  if (['cheque', 'neft_rtgs', 'upi', 'card'].indexOf(mode) >= 0 && !String(p.instrument_no || '').trim()) errs.push({ field: 'instrument_no', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; });
  var bank = p.bank_account_id ? banks.filter(function (b) { return b.id === p.bank_account_id; })[0] : null;
  if (!bank) bank = mode === 'cash' ? banks.filter(function (b) { return b.account_kind === 'cash'; })[0] : (banks.filter(function (b) { return dtBool_(b.is_default_receipt); })[0] || banks.filter(function (b) { return b.account_kind !== 'cash'; })[0]);
  if (!bank) throw new DtError('setup', 'No cash or bank account set up');
  if ((mode === 'cash') !== (bank.account_kind === 'cash')) throw new DtError('invalid', 'invalid', [{ field: 'bank_account_id', message: mode === 'cash' ? 'Cash goes to the cash account' : 'Pick a bank account' }]);
  var pt = dtParty_(p.partyId), cust = dtCustomerByParty_(p.partyId);
  var adv = p.advance && p.advance_tax_code_id && typeof dtAdvanceTax_ === 'function' ? dtAdvanceTax_(user, pt, amt, p.advance_tax_code_id) : null;
  var res = {};
  Tx.run('receipt_create', user, function (tx) {
    var date = dtDay_(p.receipt_date);
    var rc = tx.insert('fin.receipt', { receipt_no: Numbers.next(tx, user, 'receipt', date), receipt_date: date, party_id: pt.id, bank_account_id: bank.id, mode: mode,
      instrument_no: p.instrument_no || '', instrument_date: p.instrument_date || '', amount: amt, tds_deducted: kept, received_by: user.id, status: 'posted',
      is_advance: !!p.advance, advance_tax_code_id: adv ? adv.tc.id : '', advance_taxable: adv ? adv.taxable : '', advance_tax: adv ? adv.tax : '', advance_tax_left: adv ? adv.tax : '' });
    var je = Ledger.post(tx, user, { voucherType: 'receipt', date: date, sourceTable: 'fin.receipt', sourceId: rc.id, module: 'C5', narration: (p.advance ? 'Advance from ' : 'Received from ') + pt.name + ' · ' + rc.receipt_no,
      lines: [{ ledger_id: bank.ledger_id, debit: amt }, { ledger_id: kept ? Ledger.setting(user, 'ledger.tds_receivable') : '', debit: kept, party_id: pt.id, line_narration: 'TDS kept back' }, { ledger_id: cust.receivable_ledger_id || Ledger.setting(user, 'ledger.receivable_control'), credit: Ledger.r2(amt + kept), party_id: pt.id, _recv: true }].concat(adv ? adv.lines : []) });
    tx.update('fin.receipt', rc.id, { journal_entry_id: je.id });
    if (typeof dtBrcTaken_ === 'function') { dtBrcTaken_(tx, je, bank.ledger_id); dtPdcTaken_(tx, 'receipt', rc.id); }   // Drop 10.4
    if (typeof dtIcNoteTaken_ === 'function') { var icn = dtIcNoteTaken_(tx, user, rc.id) || dtIcPayAutoLink_(tx, user, rc); if (icn) tx.update('fin.receipt', rc.id, { ic_note_id: icn }); }   // Drop 8.6.6
    amt = Ledger.r2(amt + kept);   // the bills are settled by the money and the TDS together
    var credit = tx.insert('fin.open_item', { party_id: pt.id, side: 'receivable', kind: 'receipt', journal_line_id: je._lines.filter(function (l) { return l._recv; })[0]._line.id,
      document_no: rc.receipt_no, document_date: date, due_date: date, amount: -amt, balance: -amt, status: 'open' });
    // settle bills: the ones the user ticked first, then the oldest
    var left = amt, chosen = p.billIds || [];
    var bills = Store.find('fin.open_item', function (x) { return x.party_id === pt.id && x.side === 'receivable' && (x.kind === 'invoice' || x.kind === 'charge' || x.kind === 'opening') && dtNum_(x.balance) > 0.005 && !dtIsFx_(x); })
      .sort(function (a, b) { var ca = chosen.indexOf(a.id) >= 0 ? 0 : 1, cb = chosen.indexOf(b.id) >= 0 ? 0 : 1; return ca - cb || new Date(a.due_date) - new Date(b.due_date) || new Date(a.document_date) - new Date(b.document_date); });
    res.allocated = [];
    if (user.can('fin.receipt.allocate') && !p.advance) bills.forEach(function (b) {
      if (left <= 0.005) return;
      var take = Ledger.r2(Math.min(left, dtNum_(b.balance)));
      tx.insert('fin.allocation', { from_open_item_id: credit.id, to_open_item_id: b.id, amount: take, allocated_on: date, discount_amount: 0 });
      var nb = Ledger.r2(dtNum_(b.balance) - take);
      tx.update('fin.open_item', b.id, { balance: nb, status: nb <= 0.005 ? 'settled' : 'part_settled' });
      left = Ledger.r2(left - take);
      res.allocated.push({ no: b.document_no, amount: take, settled: nb <= 0.005 });
    });
    tx.update('fin.open_item', credit.id, { balance: -left, status: left <= 0.005 ? 'settled' : (left < amt ? 'part_settled' : 'open') });
    res.id = rc.id; res.no = rc.receipt_no; res.onAccount = left; res.advanceTax = adv ? adv.tax : 0;
  });
  return res;
}

function apiReceipts_(p, user) {
  var banks = {}; Store.all('mdm.bank_account').forEach(function (b) { banks[b.id] = b; });
  return Store.find('fin.receipt', function (r) { return r.company_id === user.companyId; }).map(function (r) {
    return { id: r.id, no: r.receipt_no, date: r.receipt_date, customer: dtParty_(r.party_id).name, amount: dtNum_(r.amount), mode: r.mode, status: r.status };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}
