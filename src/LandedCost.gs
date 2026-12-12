/**
 * Drop 5.3: freight and other charges added to the cost of goods (landed cost).
 * Accounts or Purchase enters the transporter's, insurer's or agent's bill and picks the receipts it was for.
 * The charge is shared over the received lines by value or quantity. The share of goods still in stock raises their stock value;
 * the share of goods already used (or not stocked) goes to consumption or the purchase expense. GST on the charge is input tax,
 * TDS is deducted when the charge vendor has a TDS code, and the vendor is owed the rest like any bill.
 */
var LANDED_ACTIONS = {
  'landed.list': { fn: function (p, u) { return apiLandedList_(p, u); }, p: 'purchase.landed_cost.view' },
  'landed.sources': { fn: function (p, u) { return apiLandedSources_(p, u); }, p: 'purchase.landed_cost.create' },
  'landed.preview': { fn: function (p, u) { return dtLandedPlan_(p, u).preview; }, p: 'purchase.landed_cost.create' },
  'landed.save': { fn: function (p, u) { return apiLandedSave_(p, u); }, p: 'purchase.landed_cost.create' },
  'landed.get': { fn: function (p, u) { return apiLandedGet_(p, u); }, p: 'purchase.landed_cost.view' }
};

function apiLandedList_(p, user) {
  return Store.find('purchase.landed_cost', function (x) { return x.company_id === user.companyId; }).map(function (x) {
    return { id: x.id, no: x.lc_no, date: x.lc_date, kind: x.charge_kind, vendor: dtParty_(x.charge_party_id).name, billNo: x.vendor_bill_no, amount: dtNum_(x.amount), total: dtNum_(x.total_value), status: x.status };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

/** Charge vendors, recent receipts and the tax codes to pick from. */
function apiLandedSources_(p, user) {
  var since = dtAddDays_(dtDay_(), -dtNum_(Config.setting(user.companyId, 'landed.lookback_days', '120')));
  var vendors = Store.find('mdm.vendor', function (v) { return ['active', 'watch', 'approved'].indexOf(v.status) >= 0; }).map(function (v) { var pt = dtParty_(v.party_id); return { id: pt.id, name: pt.name, category: v.vendor_category, tds: !!v.tds_tax_code_id }; })
    .sort(function (a, b) { return a.name.localeCompare(b.name); });
  var grns = Store.find('purchase.goods_receipt', function (g) { return new Date(g.received_on) >= since; }).map(function (g) {
    var lines = Store.find('purchase.grn_line', function (l) { return l.goods_receipt_id === g.id && (dtNum_(l.accepted_qty) > 0 || dtChargeHeld_(l)); });
    return { id: g.id, no: g.grn_no, date: g.received_on, vendor: dtParty_(g.vendor_party_id).name, lines: lines.length };
  }).filter(function (g) { return g.lines; }).sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
  var taxes = Store.find('mdm.tax_code', function (t) { return t.kind !== 'tds' && t.kind !== 'tcs' && (!t.valid_to || dtDay_(t.valid_to) >= dtDay_()); })
    .map(function (t) { return { id: t.id, name: t.name, rate: dtNum_(t.gst_rate) }; }).sort(function (a, b) { return a.rate - b.rate; });
  return { vendors: vendors, grns: grns, taxes: taxes, kinds: dtChoices_('purchase.landed_cost', 'charge_kind') };
}

/** Work out the shares and postings without writing (used for the preview and inside the save). */
function dtLandedPlan_(p, user) {
  var errs = [], amt = Ledger.r2(p.amount), date = dtDay_(p.vendor_bill_date || new Date());
  var pt = dtParty_(p.charge_party_id), v = dtVendorByParty_(pt.id);
  if (!v) errs.push({ field: 'charge_party_id', message: 'Pick the vendor who billed the charge' });
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the charge before GST' });
  if (dtChoices_('purchase.landed_cost', 'charge_kind').indexOf(p.charge_kind) < 0) errs.push({ field: 'charge_kind', message: 'msg.required' });
  var basis = p.basis === 'qty' ? 'qty' : 'value';
  var tc = Store.get('mdm.tax_code', p.tax_code_id);
  if (!tc || tc.kind === 'tds' || tc.kind === 'tcs') errs.push({ field: 'tax_code_id', message: 'Pick the GST on the charge (no GST for customs duty)' });
  var ids = p.grnIds || [];
  if (!ids.length) errs.push({ field: 'grnIds', message: 'Pick the receipts the charge was for' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var items = dtItemsById_(), pl = {}, rows = [];
  ids.forEach(function (gid) {
    var g = Store.get('purchase.goods_receipt', gid); if (!g) return;
    dtPoLines_(g.purchase_order_id).forEach(function (l) { pl[l.id] = l; });
    Store.find('purchase.grn_line', function (l) { return l.goods_receipt_id === gid && (dtNum_(l.accepted_qty) > 0 || dtChargeHeld_(l)); }).forEach(function (l) {
      var x = pl[l.po_line_id] || {}, held = dtChargeHeld_(l), q = held ? dtNum_(l.received_qty) - dtNum_(l.rejected_qty) : dtNum_(l.accepted_qty);   // Drop 7.3: a line waiting for inspection carries its share, held
      if (q > 0) rows.push({ g: g, l: l, it: items[l.item_id] || {}, q: q, base: q * dtLineF_(x), held: held, bv: basis === 'qty' ? q * dtLineF_(x) : Ledger.r2(q * dtNum_(x.net_rate)) });   // by quantity: base units (9.2.1)
    });
  });
  var tot = rows.reduce(function (s, r) { return s + r.bv; }, 0);
  if (!(tot > 0)) throw new DtError('invalid', 'invalid', [{ field: 'grnIds', message: 'Those receipts have nothing accepted to carry the charge' }]);
  var given = 0, stockOn = user.modules.X1 !== false;
  rows.forEach(function (r, i) {
    r.amount = i === rows.length - 1 ? Ledger.r2(amt - given) : Ledger.r2(amt * r.bv / tot); given = Ledger.r2(given + r.amount);
    if (r.held) { r.pending = r.amount; r.toStock = 0; r.toExpense = 0; return; }
    r.pending = 0;
    var inStock = 0;
    if (stockOn && dtBool_(r.it.is_stocked)) {
      var bal = dtHeldOf_(r.it.id, r.g.location_id, r.l.lot_id);   // Drop 19.84: the batch received, when there is one
      inStock = Math.max(0, Math.min(1, bal / r.base));   // held stock is in the stock unit, the line may be in bags (ported from the Purchase & Stores app's pass 7)
    }
    r.toStock = Ledger.r2(r.amount * inStock); r.toExpense = Ledger.r2(r.amount - r.toStock);
  });
  var intra = dtVendorState_(pt.id) === dtBranchState_(user) || !dtVendorState_(pt.id);
  var g = tc && (tc.kind === 'gst') ? dtGst_(amt, tc, intra, false) : { cgst: 0, sgst: 0, igst: 0, cess: 0 };
  var tax = Ledger.r2(g.cgst + g.sgst + g.igst + g.cess), tds = dtTdsFor_(user, pt.id, amt, date);
  var total = Ledger.r2(amt + tax);
  return { pt: pt, v: v, tc: tc, g: g, tax: tax, tds: tds, total: total, rows: rows, date: date, basis: basis, intra: intra,
    preview: { tax: tax, total: total, tds: tds && tds.amount ? { amount: tds.amount, rate: tds.rate, section: tds.tc.section, note: tds.note } : null, payable: Ledger.r2(total - (tds ? tds.amount : 0)),
      toStock: Ledger.r2(rows.reduce(function (s, r) { return s + r.toStock; }, 0)), toExpense: Ledger.r2(rows.reduce(function (s, r) { return s + r.toExpense; }, 0)),
      held: Ledger.r2(rows.reduce(function (s, r) { return s + r.pending; }, 0)),
      lines: rows.map(function (r) { return { grn: r.g.grn_no, item: r.it.name, qty: r.q, basis: r.bv, amount: r.amount, toStock: r.toStock, toExpense: r.toExpense, held: r.pending }; }) } };
}

/** Drop 19.84: what is held of an item in a place and the places inside it; only the batch named, when one is. */
function dtHeldOf_(itemId, locId, lotId) { var inT = dtInTreeFn_(locId, true); return Store.find('purchase.stock_balance', function (b) { return b.item_id === itemId && inT(b) && (!lotId || b.lot_id === lotId); }).reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0); }
function apiLandedSave_(p, user) {
  var plan = dtLandedPlan_(p, user), no = String(p.vendor_bill_no || '').trim(), pt = plan.pt, date = plan.date;
  if (!no) throw new DtError('invalid', 'invalid', [{ field: 'vendor_bill_no', message: 'msg.required' }]);
  var fy = Ledger.year(user, date);
  var seen = Store.find('purchase.landed_cost', function (x) { return x.charge_party_id === pt.id && String(x.vendor_bill_no).toUpperCase() === no.toUpperCase() && x.status !== 'cancelled' && new Date(x.vendor_bill_date) >= new Date(fy.start_date); }).length
    || Store.find('purchase.supplier_bill', function (x) { return x.vendor_party_id === pt.id && String(x.vendor_bill_no).toUpperCase() === no.toUpperCase() && x.status !== 'cancelled' && new Date(x.vendor_bill_date) >= new Date(fy.start_date); }).length;
  if (seen) throw new DtError('invalid', 'invalid', [{ field: 'vendor_bill_no', message: 'Bill ' + no + ' from ' + pt.name + ' is already entered this year' }]);
  var res = {};
  Tx.run('landed_save', user, function (tx) {
    var amt = Ledger.r2(p.amount), tds = plan.tds && plan.tds.amount ? plan.tds : null;
    var lc = tx.insert('purchase.landed_cost', { lc_no: Numbers.next(tx, user, 'landed_cost', date), lc_date: dtDay_(), charge_kind: p.charge_kind, charge_party_id: pt.id, vendor_bill_no: no, vendor_bill_date: date,
      basis: plan.basis, amount: amt, tax_code_id: plan.tc.id, tax_amount: plan.tax, tds_tax_code_id: plan.tds ? plan.tds.tc.id : '', tds_base: tds ? tds.base : 0, tds_rate: tds ? tds.rate : 0, tds_amount: tds ? tds.amount : 0,
      total_value: plan.total, to_stock: plan.preview.toStock, to_expense: plan.preview.toExpense, pending: plan.preview.held, status: 'posted' });
    var dr = {}, add = function (k, a) { if (a) dr[k] = Ledger.r2((dr[k] || 0) + a); };
    plan.rows.forEach(function (r) {
      var mv = r.toStock ? Stock.revalue(tx, user, { item_id: r.it.id, location_id: r.g.location_id, lot_id: r.l.lot_id || '', value: r.toStock, date: date, source_table: 'purchase.landed_cost', source_id: lc.id }) : null;
      add(dtStockLedger_(user, r.it), r.toStock);
      add(dtBool_(r.it.is_stocked) ? Ledger.setting(user, 'ledger.consumption') : dtExpenseLedger_(user, r.it), r.toExpense);
      if (r.pending) add(dtFreightPendingLedger_(user), r.pending);
      tx.insert('purchase.landed_cost_allocation', { landed_cost_id: lc.id, goods_receipt_id: r.g.id, grn_line_id: r.l.id, item_id: r.it.id, basis_value: r.bv, amount: r.amount, to_stock: r.toStock, to_expense: r.toExpense, pending: r.pending, held_qty: r.held ? r.q : '', stock_ledger_id: mv ? mv.id : '' });
    });
    var jl = Object.keys(dr).map(function (k) { return { ledger_id: k, debit: dr[k] }; });
    [['cgst', 'ledger.cgst_input', dtNum_(plan.tc.gst_rate) / 2], ['sgst', 'ledger.sgst_input', dtNum_(plan.tc.gst_rate) / 2], ['igst', 'ledger.igst_input', dtNum_(plan.tc.gst_rate)]].forEach(function (c) {
      if (!plan.g[c[0]]) return;
      jl.push({ ledger_id: Ledger.setting(user, c[1]), debit: plan.g[c[0]], tax: { tax_code_id: plan.tc.id, component: c[0], direction: 'input', taxable_value: amt, rate: c[2], place_of_supply: dtBranchState_(user), party_gstin: pt.gstin || '', hsn_sac: '' } });
    });
    var net = Ledger.r2(plan.total - (tds ? tds.amount : 0));
    jl.push({ ledger_id: plan.v.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), credit: net, party_id: pt.id, _pay: true });
    var tl = dtTdsLine_(user, tds, pt); if (tl) jl.push(tl);
    var je = Ledger.post(tx, user, { voucherType: 'purchase', date: date, documentDate: date, sourceTable: 'purchase.landed_cost', sourceId: lc.id, module: 'C4', narration: dtOptLabel_(p.charge_kind) + ' ' + no + ' · ' + pt.name + ' · ' + lc.lc_no, lines: jl });
    var term = Store.get('mdm.payment_term', plan.v.payment_term_id) || { days: 0 };
    var oi = tx.insert('fin.open_item', { party_id: pt.id, side: 'payable', kind: 'bill', journal_line_id: je._lines.filter(function (l) { return l._pay; })[0]._line.id, document_no: no + ' (' + lc.lc_no + ')',
      document_date: date, due_date: dtAddDays_(date, dtNum_(term.days)), amount: net, balance: net, status: 'open' });
    dtUseWaitingCredits_(tx, pt.id, oi, date);
    tx.update('purchase.landed_cost', lc.id, { journal_entry_id: je.id });
    res.id = lc.id;
  });
  return apiLandedGet_({ id: res.id }, user);
}

function dtOptLabel_(code) { return String(code || '').replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }); }

function apiLandedGet_(p, user) {
  var x = Store.get('purchase.landed_cost', p.id); if (!x) throw new DtError('not_found', 'Not found');
  var items = dtItemsById_();
  return { id: x.id, no: x.lc_no, date: x.lc_date, kind: x.charge_kind, vendor: dtParty_(x.charge_party_id).name, billNo: x.vendor_bill_no, billDate: x.vendor_bill_date, basis: x.basis,
    amount: dtNum_(x.amount), tax: dtNum_(x.tax_amount), total: dtNum_(x.total_value), tds: dtNum_(x.tds_amount) ? { amount: dtNum_(x.tds_amount), rate: dtNum_(x.tds_rate), section: dtTaxCode_(x.tds_tax_code_id).section } : null,
    toStock: dtNum_(x.to_stock), toExpense: dtNum_(x.to_expense), held: dtNum_(x.pending), status: x.status,
    lines: Store.find('purchase.landed_cost_allocation', function (a) { return a.landed_cost_id === x.id; }).map(function (a) {
      var g = Store.get('purchase.goods_receipt', a.goods_receipt_id) || {};
      return { grn: g.grn_no, item: (items[a.item_id] || {}).name, basis: dtNum_(a.basis_value), amount: dtNum_(a.amount), toStock: dtNum_(a.to_stock), toExpense: dtNum_(a.to_expense), held: dtNum_(a.pending) };
    }) };
}
