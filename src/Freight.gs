/**
 * Drop 7: freight paid on arrival.
 * The purchase order says who pays the transport (freight_terms). When we pay the transporter as the goods arrive,
 * the payment is recorded with the goods received note: transporter, LR, vehicle, amount, GST (reverse charge for a
 * goods transport agency, or on the transporter's bill), TDS (deducted, or not because the transporter declared 10 or
 * fewer goods carriages; was s.194C(6)), how it was paid and the receipt photo. The freight is added to the cost of the
 * goods received (landed cost): goods still in stock carry it, the rest goes to freight inward or the item's ledger.
 * Cash to one transporter above freight.cash_limit (₹35,000) in a day is refused (Income Tax s.40A(3A)).
 */
var FREIGHT_ACTIONS = {
  'freight.open': { fn: function (p, u) { return apiFreightOpen_(p, u); }, p: 'purchase.freight_payment.create' },
  'freight.pay': { fn: function (p, u) { return apiFreightPay_(p, u); }, p: 'purchase.freight_payment.create' },
  'freight.list': { fn: function (p, u) { return apiFreightList_(p, u); }, p: 'purchase.freight_payment.view' },
  'freight.get': { fn: function (p, u) { return apiFreightGet_(p, u); }, p: 'purchase.freight_payment.view' }
};

/** Recent goods received notes, with the order's freight terms; and the cash and bank accounts. */
function apiFreightOpen_(p, user) {
  var since = dtAddDays_(dtDay_(), -60);
  return { banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && !b.deleted_at; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, name: l.name || b.bank_name, kind: b.account_kind }; }),
    transporters: Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId && v.status === 'active'; }).map(function (v) { var pt = dtParty_(v.party_id); return { id: pt.id, name: pt.name, pan: pt.pan_last4 ? '******' + pt.pan_last4 : '' }; }),
    tdsOn: Config.setting(user.companyId, 'tds.enabled', 'no') === 'yes', cashLimit: dtNum_(Config.setting(user.companyId, 'freight.cash_limit', '35000')),
    receipts: Store.find('purchase.goods_receipt', function (g) { return g.company_id === user.companyId && new Date(g.received_on) >= since && g.receipt_kind !== 'service_confirmation'; })
      .sort(function (a, b) { return new Date(b.received_on) - new Date(a.received_on); }).map(function (g) {
        var o = Store.get('purchase.purchase_order', g.purchase_order_id) || {}, paid = Store.find('purchase.freight_payment', function (f) { return f.goods_receipt_id === g.id && f.status === 'posted'; });
        return { id: g.id, no: g.grn_no, date: g.received_on, vendor: dtParty_(g.vendor_party_id).name, po: o.po_no, terms: o.freight_terms || 'included', estimate: o.freight_estimate === '' ? null : dtNum_(o.freight_estimate),
          vehicle: g.vehicle_no || '', paid: paid.map(function (f) { return f.freight_no + ' ₹' + dtNum_(f.paid_amount); }) };
      }) };
}

function dtGstCodeAt_(rate) {
  return Store.find('mdm.tax_code', function (t) { return (rate ? t.kind === 'gst' && dtNum_(t.gst_rate) === rate : t.kind === 'gst_nil' || (t.kind === 'gst' && dtNum_(t.gst_rate) === 0)) && !t.deleted_at; })[0] || null;
}

/**
 * p: {grnId, transporter_party_id | transporter_name, transporter_pan, lr_no, lr_date, vehicle_no, from_place, amount, gst_mode, gst_rate,
 *     tds_mode, mode, bank_account_id, reference, receipt_document_ref, note}
 */
function apiFreightPay_(p, user) {
  var g = Store.get('purchase.goods_receipt', p.grnId), errs = [];
  if (!g) throw new DtError('invalid', 'invalid', [{ field: 'grnId', message: 'Pick the goods received note' }]);
  var o = Store.get('purchase.purchase_order', g.purchase_order_id) || {};
  var tp = p.transporter_party_id ? Store.get('mdm.party', p.transporter_party_id) : null, name = tp ? tp.name : String(p.transporter_name || '').trim();
  var amt = Ledger.r2(p.amount), date = dtDay_(p.paid_on || new Date()), bank = Store.get('mdm.bank_account', p.bank_account_id);
  if (!name) errs.push({ field: 'transporter_name', message: 'Who was paid?' });
  if (p.transporter_party_id && !tp) errs.push({ field: 'transporter_party_id', message: 'Not found' });
  if (!String(p.lr_no || '').trim()) errs.push({ field: 'lr_no', message: 'Enter the LR or consignment number' });
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the freight before GST' });
  if (['none', 'rcm', 'forward'].indexOf(p.gst_mode) < 0) errs.push({ field: 'gst_mode', message: 'msg.required' });
  var rate = p.gst_mode === 'none' ? 0 : dtNum_(p.gst_rate || 5), tc = dtGstCodeAt_(rate);
  if (p.gst_mode !== 'none' && !tc) errs.push({ field: 'gst_rate', message: 'There is no GST ' + rate + '% code' });
  if (['not_applicable', 'deducted', 'declaration'].indexOf(p.tds_mode) < 0) errs.push({ field: 'tds_mode', message: 'msg.required' });
  var pan = tp ? '' : String(p.transporter_pan || '').trim().toUpperCase();
  if (pan && !PAN_RE.test(pan)) errs.push({ field: 'transporter_pan', message: 'That PAN is not in the right form' });
  if (p.tds_mode === 'declaration' && !tp && !pan) errs.push({ field: 'transporter_pan', message: 'The 10-vehicle declaration needs the transporter\'s PAN' });
  if (p.tds_mode === 'deducted' && !tp) errs.push({ field: 'transporter_party_id', message: 'To deduct TDS, pick the transporter from the vendor list' });
  if (['cash', 'upi', 'neft_rtgs', 'cheque'].indexOf(p.mode) < 0) errs.push({ field: 'mode', message: 'Pick how it was paid' });
  if (!bank) errs.push({ field: 'bank_account_id', message: 'Pick the cash or bank account it was paid from' });
  if (p.mode !== 'cash' && !String(p.reference || '').trim()) errs.push({ field: 'reference', message: 'Enter the payment reference' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var intra = !tp || !dtVendorState_(tp.id) || dtVendorState_(tp.id) === dtBranchState_(user);
  var gst = p.gst_mode === 'none' ? { cgst: 0, sgst: 0, igst: 0, cess: 0 } : dtGst_(amt, tc, intra, false), tax = Ledger.r2(gst.cgst + gst.sgst + gst.igst);
  var tds = p.tds_mode === 'deducted' ? dtTdsFor_(user, tp.id, amt, date, (dtVendorByParty_(tp.id) || {}).tds_tax_code_id || (Store.find('mdm.tax_code', function (t) { return t.kind === 'tds' && (t.section === '393(1) 6(i)' || t.section === '194C') && t.payee_kind !== 'others'; })[0] || {}).id) : null;
  var tdsAmt = tds && tds.amount ? tds.amount : 0, paid = Ledger.r2(amt + (p.gst_mode === 'forward' ? tax : 0) - tdsAmt);
  if (p.mode === 'cash') {
    var limit = dtNum_(Config.setting(user.companyId, 'freight.cash_limit', '35000'));
    var key = tp ? tp.id : (pan || name.toLowerCase());
    var sameDay = Store.find('purchase.freight_payment', function (f) { return f.mode === 'cash' && f.status === 'posted' && dtDay_(f.paid_at).getTime() === date.getTime() && (f.transporter_party_id || f.transporter_pan || String(f.transporter_name).toLowerCase()) === key; })
      .reduce(function (s, f) { return s + dtNum_(f.paid_amount); }, 0);
    if (sameDay + paid > limit) throw new DtError('invalid', 'invalid', [{ field: 'mode', message: 'Cash to one transporter above ₹' + limit.toLocaleString('en-IN') + ' in a day is not allowed as an expense (Income Tax s.40A(3A)): pay by UPI or bank' }]);
  }
  // share over the receipt's lines by value: goods still in stock carry it
  var items = dtItemsById_(), pl = {}; dtPoLines_(g.purchase_order_id).forEach(function (l) { pl[l.id] = l; });
  var rows = Store.find('purchase.grn_line', function (l) { return l.goods_receipt_id === g.id; }).map(function (l) {
    var held = dtChargeHeld_(l), q = held ? dtNum_(l.received_qty) - dtNum_(l.rejected_qty) : dtNum_(l.accepted_qty) || dtNum_(l.received_qty);
    return { l: l, it: items[l.item_id] || {}, q: q, base: q * dtLineF_(pl[l.po_line_id]), held: held, bv: Ledger.r2(q * dtNum_((pl[l.po_line_id] || {}).net_rate)) };
  }).filter(function (r) { return r.q > 0; });
  var tot = rows.reduce(function (s, r) { return s + r.bv; }, 0);
  if (!(tot > 0)) throw new DtError('invalid', 'invalid', [{ field: 'grnId', message: 'That receipt has nothing to carry the freight' }]);
  var given = 0, stockOn = user.modules.X1 !== false;
  rows.forEach(function (r, i) {
    r.amount = i === rows.length - 1 ? Ledger.r2(amt - given) : Ledger.r2(amt * r.bv / tot); given = Ledger.r2(given + r.amount);
    if (r.held) { r.pending = r.amount; r.toStock = 0; r.toExpense = 0; return; }   // Drop 7.3: held until inspection decides
    r.pending = 0;
    var inStock = 0;
    if (stockOn && dtBool_(r.it.is_stocked) && dtNum_(r.l.accepted_qty) > 0) {
      var bal = dtHeldOf_(r.it.id, g.location_id, r.l.lot_id);   // Drop 19.84: the batch received
      inStock = Math.max(0, Math.min(1, bal / r.base));   // held stock is in the stock unit, the line may be in bags (ported from the Purchase & Stores app's pass 7)
    }
    r.toStock = Ledger.r2(r.amount * inStock); r.toExpense = Ledger.r2(r.amount - r.toStock);
  });
  var res = {};
  Tx.run('freight_pay', user, function (tx) {
    var lc = tx.insert('purchase.landed_cost', { lc_no: Numbers.next(tx, user, 'landed_cost', date), lc_date: date, charge_kind: 'freight', charge_party_id: tp ? tp.id : '', vendor_bill_no: String(p.lr_no).trim(),
      vendor_bill_date: p.lr_date ? dtDay_(p.lr_date) : date, basis: 'value', amount: amt, tax_code_id: (tc || dtGstCodeAt_(0) || {}).id || '', tax_amount: tax,
      tds_tax_code_id: tds ? tds.tc.id : '', tds_base: tds ? tds.base : 0, tds_rate: tds ? tds.rate : 0, tds_amount: tdsAmt, total_value: Ledger.r2(amt + tax),
      to_stock: Ledger.r2(rows.reduce(function (s, r) { return s + r.toStock; }, 0)), to_expense: Ledger.r2(rows.reduce(function (s, r) { return s + r.toExpense; }, 0)),
      pending: Ledger.r2(rows.reduce(function (s, r) { return s + r.pending; }, 0)), status: 'posted' });
    var f = tx.insert('purchase.freight_payment', { freight_no: Numbers.next(tx, user, 'freight_payment', date), goods_receipt_id: g.id, purchase_order_id: o.id || g.purchase_order_id, transporter_party_id: tp ? tp.id : '',
      transporter_name: name, transporter_pan: pan, lr_no: String(p.lr_no).trim(), lr_date: p.lr_date ? dtDay_(p.lr_date) : '', vehicle_no: String(p.vehicle_no || g.vehicle_no || '').toUpperCase(),
      from_place: p.from_place || '', amount: amt, gst_mode: p.gst_mode, gst_rate: rate, gst_amount: tax, tds_mode: p.tds_mode, tds_amount: tdsAmt, paid_amount: paid, mode: p.mode, bank_account_id: bank.id,
      reference: String(p.reference || '').trim(), receipt_document_ref: p.receipt_document_ref || '', paid_by: user.id, paid_at: date, landed_cost_id: lc.id, note: p.note || '', status: 'posted' });
    var dr = {}, add = function (k, a) { if (a) dr[k] = Ledger.r2((dr[k] || 0) + a); };
    rows.forEach(function (r) {
      var mv = r.toStock ? Stock.revalue(tx, user, { item_id: r.it.id, location_id: g.location_id, lot_id: r.l.lot_id || '', value: r.toStock, date: date, source_table: 'purchase.landed_cost', source_id: lc.id }) : null;
      add(dtStockLedger_(user, r.it), r.toStock);
      add(dtBool_(r.it.is_stocked) ? Ledger.setting(user, 'ledger.freight_inward') : dtExpenseLedger_(user, r.it), r.toExpense);
      if (r.pending) add(dtFreightPendingLedger_(user), r.pending);
      tx.insert('purchase.landed_cost_allocation', { landed_cost_id: lc.id, goods_receipt_id: g.id, grn_line_id: r.l.id, item_id: r.it.id, basis_value: r.bv, amount: r.amount, to_stock: r.toStock, to_expense: r.toExpense, pending: r.pending, held_qty: r.held ? r.q : '', stock_ledger_id: mv ? mv.id : '' });
    });
    var jl = Object.keys(dr).map(function (k) { return { ledger_id: k, debit: dr[k] }; });
    var comps = [['cgst', 'ledger.cgst_input', rate / 2], ['sgst', 'ledger.sgst_input', rate / 2], ['igst', 'ledger.igst_input', rate]];
    comps.forEach(function (c) {
      if (!gst[c[0]]) return;
      jl.push({ ledger_id: Ledger.setting(user, c[1]), debit: gst[c[0]], tax: { tax_code_id: tc.id, component: c[0], direction: 'input', taxable_value: amt, rate: c[2], place_of_supply: dtBranchState_(user), party_gstin: tp ? tp.gstin || '' : '', hsn_sac: '9965' } });
      if (p.gst_mode === 'rcm') jl.push({ ledger_id: Ledger.setting(user, 'ledger.gst_rcm_payable'), credit: gst[c[0]], tax: { tax_code_id: tc.id, component: c[0], direction: 'reverse_charge', taxable_value: amt, rate: c[2], place_of_supply: dtBranchState_(user), party_gstin: tp ? tp.gstin || '' : '', hsn_sac: '9965' } });
    });
    var tl = tds ? dtTdsLine_(user, tds, tp) : null; if (tl) jl.push(tl);
    jl.push({ ledger_id: bank.ledger_id, credit: paid });
    var je = Ledger.post(tx, user, { voucherType: 'payment', date: date, documentDate: date, sourceTable: 'purchase.freight_payment', sourceId: f.id, module: 'C4',
      narration: 'Freight ' + f.freight_no + ' · ' + name + ' · LR ' + f.lr_no + ' · GRN ' + g.grn_no, lines: jl });
    tx.update('purchase.freight_payment', f.id, { journal_entry_id: je.id });
    tx.update('purchase.landed_cost', lc.id, { journal_entry_id: je.id });
    tx.log('purchase.goods_receipt', g.id, 'update', 'Freight paid ' + f.freight_no + ' ₹' + paid + ' to ' + name);
    res.id = f.id;
  });
  return apiFreightGet_({ id: res.id }, user);
}

function apiFreightList_(p, user) {
  return Store.find('purchase.freight_payment', function (f) { return f.company_id === user.companyId && (!p.grnId || f.goods_receipt_id === p.grnId); }).sort(function (a, b) { return new Date(b.paid_at) - new Date(a.paid_at); }).map(function (f) {
    return { id: f.id, no: f.freight_no, date: f.paid_at, transporter: f.transporter_name, lr: f.lr_no, grn: (Store.get('purchase.goods_receipt', f.goods_receipt_id) || {}).grn_no, amount: dtNum_(f.amount), paid: dtNum_(f.paid_amount), mode: f.mode, status: f.status };
  });
}

function apiFreightGet_(p, user) {
  var f = Store.get('purchase.freight_payment', p.id); if (!f) throw new DtError('not_found', 'Not found');
  var g = Store.get('purchase.goods_receipt', f.goods_receipt_id) || {}, o = Store.get('purchase.purchase_order', f.purchase_order_id) || {}, names = dtNames_();
  var lc = Store.get('purchase.landed_cost', f.landed_cost_id) || {};
  return { id: f.id, no: f.freight_no, date: f.paid_at, grn: g.grn_no, po: o.po_no, terms: o.freight_terms || 'included', vendor: dtParty_(g.vendor_party_id).name, transporter: f.transporter_name,
    lr: f.lr_no, lrDate: f.lr_date, vehicle: f.vehicle_no, from: f.from_place, amount: dtNum_(f.amount), gstMode: f.gst_mode, gstRate: dtNum_(f.gst_rate), gst: dtNum_(f.gst_amount), tdsMode: f.tds_mode, tds: dtNum_(f.tds_amount),
    paid: dtNum_(f.paid_amount), mode: f.mode, reference: f.reference, by: names[f.paid_by], note: f.note, toStock: dtNum_(lc.to_stock), toExpense: dtNum_(lc.to_expense), held: dtNum_(lc.pending), status: f.status };
}

// ---------------------------------------------------------------- Drop 7.3: charges on goods still waiting for inspection
/** A received line not yet decided (inspection pending, or a deviation waiting for the Purchase head) cannot carry a charge into stock yet. */
function dtChargeHeld_(l) { return l.inspection === 'pending' || l.inspection === 'deviation'; }
function dtFreightPendingLedger_(user) { return Ledger.setting(user, 'ledger.freight_pending'); }

/**
 * Called in the same save as the inspection decision on a received line (after the accepted goods went into stock).
 * Each held share of freight or charges moves: the accepted part onto the goods (stock value for stocked goods still on hand,
 * else expense), the rejected part to freight inward (claim it from the vendor in a debit note if agreed). Dr those / Cr 1480.
 */
function dtChargeSettle_(tx, user, g, gl, acc, date) {
  var al = Store.find('purchase.landed_cost_allocation', function (a) { return a.grn_line_id === gl.id && dtNum_(a.pending) > 0 && !a.settled_at; });
  if (!al.length) return null;
  var it = Store.get('mdm.item', gl.item_id) || {}, stocked = dtBool_(it.is_stocked) && user.modules.X1 !== false;
  var dr = {}, add = function (k, a) { if (a) dr[k] = Ledger.r2((dr[k] || 0) + a); }, total = 0, byLc = {}, moved = {};
  al.forEach(function (a) {
    var held = dtNum_(a.pending), hq = dtNum_(a.held_qty) || dtNum_(gl.received_qty), accPart = hq > 0 ? Ledger.r2(held * Math.min(1, acc / hq)) : 0, rejPart = Ledger.r2(held - accPart), toStock = 0;
    if (accPart && stocked) toStock = accPart;   // the accepted goods went into stock in this same save
    var toExp = Ledger.r2(accPart - toStock);
    if (toStock) { Stock.revalue(tx, user, { item_id: it.id, location_id: g.location_id, lot_id: gl.lot_id || '', value: toStock, date: date, source_table: 'purchase.landed_cost', source_id: a.landed_cost_id }); add(dtStockLedger_(user, it), toStock); }
    add(stocked ? Ledger.setting(user, 'ledger.freight_inward') : dtExpenseLedger_(user, it), toExp);
    add(Ledger.setting(user, 'ledger.freight_inward'), rejPart);
    moved[a.id] = { to_stock: Ledger.r2(dtNum_(a.to_stock) + toStock), to_expense: Ledger.r2(dtNum_(a.to_expense) + toExp + rejPart) };
    var b = byLc[a.landed_cost_id] = byLc[a.landed_cost_id] || { s: 0, e: 0, h: 0 }; b.s += toStock; b.e += toExp + rejPart; b.h += held;
    total = Ledger.r2(total + held);
  });
  var jl = Object.keys(dr).map(function (k) { return { ledger_id: k, debit: dr[k] }; });
  jl.push({ ledger_id: dtFreightPendingLedger_(user), credit: total, line_narration: g.grn_no });
  var je = Ledger.post(tx, user, { voucherType: 'journal', date: date, sourceTable: 'purchase.grn_line', sourceId: gl.id, module: 'C4',
    narration: 'Freight held for inspection moved · ' + g.grn_no + ' · ' + it.name + ' · accepted ' + acc, lines: jl });
  al.forEach(function (a) { tx.update('purchase.landed_cost_allocation', a.id, { pending: 0, to_stock: moved[a.id].to_stock, to_expense: moved[a.id].to_expense, settled_at: new Date(), settle_journal_id: je.id }); });
  Object.keys(byLc).forEach(function (id) {
    var lc = Store.get('purchase.landed_cost', id), b = byLc[id];
    tx.update('purchase.landed_cost', id, { to_stock: Ledger.r2(dtNum_(lc.to_stock) + b.s), to_expense: Ledger.r2(dtNum_(lc.to_expense) + b.e), pending: Ledger.r2(Math.max(0, dtNum_(lc.pending) - b.h)) });
  });
  return je;
}
