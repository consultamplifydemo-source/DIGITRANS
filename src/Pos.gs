/**
 * Drops 16.2 point of sale (module POS) and 16.3 commission (module COM).
 * - POS: a cashier opens the counter with a float, sells and closes it with the cash counted. One sale is one save: order, delivery (stock and cost),
 *   bill (number, GST, journal) and receipts, written just as the usual screens write them, so returns, GST returns, registers and dues work
 *   unchanged. Prices with tax from the price list; a discount above the cashier's limit or below the lowest price is refused. Paid in full, in up
 *   to three ways. Over the counter the place of supply is the branch's own state. Goods come from the counter's store, batches earliest due
 *   first, serial numbers named. Cash short or over at closing is booked (ledger.pos_difference).
 * - Commission: a plan (sales.commission_plan) says for whom, on what was billed or collected before tax, and the rates by amount. A month's run
 *   (commission_run, commission_line) is worked out, approved by someone else (Dr ledger.commission / Cr ledger.commission_payable) and paid.
 */
var POS_ACTIONS = {
  'pos.home': { any: ['sales.pos_bill.create', 'sales.pos_session.approve'], fn: function (p, u) { return apiPosHome_(p, u); } },
  'pos.setup': { p: 'sales.pos_session.approve', fn: function (p, u) { return apiPosSetup_(p, u); } },
  'pos.open': { p: 'sales.pos_bill.create', fn: function (p, u) { return apiPosOpen_(p, u); } },
  'pos.sell': { p: 'sales.pos_bill.create', fn: function (p, u) { return apiPosSell_(p, u); } },
  'pos.close': { p: 'sales.pos_bill.create', fn: function (p, u) { return apiPosClose_(p, u); } },
  'pos.sessions': { any: ['sales.pos_bill.create', 'sales.pos_session.approve'], fn: function (p, u) { return apiPosSessions_(p, u); } },
  'comm.home': { any: ['sales.commission_run.view', 'sales.commission_plan.view'], fn: function (p, u) { return apiComHome_(p, u); } },
  'comm.plan': { any: ['sales.commission_plan.create', 'sales.commission_plan.edit'], fn: function (p, u) { return apiComPlan_(p, u); } },
  'comm.calc': { p: 'sales.commission_run.create', fn: function (p, u) { return apiComCalc_(p, u); } },
  'comm.run': { p: 'sales.commission_run.view', fn: function (p, u) { return apiComRun_(p, u); } },
  'comm.adjust': { p: 'sales.commission_run.create', fn: function (p, u) { return apiComAdjust_(p, u); } },
  'comm.approve': { p: 'sales.commission_run.approve', fn: function (p, u) { return apiComApprove_(p, u); } },
  'comm.drop': { p: 'sales.commission_run.create', fn: function (p, u) { return apiComDrop_(p, u); } },
  'comm.pay': { p: 'fin.payment.create', fn: function (p, u) { return apiComPay_(p, u); } },
  'comm.agentBills': { p: 'fin.voucher.create', fn: function (p, u) { return apiComAgentBillsMake_(p, u); } },   // Drop 19.71
  'comm.mine': { fn: function (p, u) { return apiComMine_(p, u); } }
};
var POS_MODES_ = ['cash', 'upi', 'card'];
function dtPosSession_(user) { return Store.find('sales.pos_session', function (s) { return s.company_id === user.companyId && s.user_id === user.id && s.status === 'open'; })[0] || null; }
function dtPosLoc_(user) { var id = dtSetting_(user, 'pos.location', 'none'), l = id && id !== 'none' ? Store.get('mdm.location', id) : null; return l && l.company_id === user.companyId && l.status !== 'inactive' ? l.id : dtDefaultLoc_(user); }
function dtPosWalkIn_(user) { var id = dtSetting_(user, 'pos.customer', 'none'), c = id && id !== 'none' ? Store.get('mdm.customer', id) : null; return c && c.company_id === user.companyId && c.status === 'active' ? c : null; }
function dtPosCash_(user) { return Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind === 'cash'; })[0] || null; }
/** What the session took, by way of payment. */
function dtPosTaken_(s) { var by = { cash: 0, upi: 0, card: 0 }, n = 0; Store.find('sales.pos_bill', function (b) { return b.pos_session_id === s.id; }).forEach(function (b) { n++; dtWkJson_(b.payments).forEach(function (x) { by[x.mode] = Ledger.r2((by[x.mode] || 0) + dtNum_(x.amount)); }); }); return { n: n, by: by, total: Ledger.r2(by.cash + by.upi + by.card), expected: Ledger.r2(dtNum_(s.opening_float) + by.cash) }; }
function apiPosHome_(p, user) {
  var s = dtPosSession_(user), w = dtPosWalkIn_(user), out = { session: s ? Object.assign({ id: s.id, version: s.version, at: new Date(s.opened_at).toISOString(), float: dtNum_(s.opening_float) }, dtPosTaken_(s)) : null, walkIn: w ? { id: w.id, name: dtParty_(w.party_id).name } : null, canSell: user.can('sales.pos_bill.create'), canSetup: user.can('sales.pos_session.approve'), place: (Store.get('mdm.location', dtPosLoc_(user)) || {}).name || '', limit: dtDiscountRule_(user).limit, receipt: dtSetting_(user, 'pos.receipt_width', '80'), credit: dtSetting_(user, 'pos.credit_sales', 'no') === 'yes' };   // Drops 19.2, 19.9
  if (out.limit === Infinity) out.limit = null;
  if (s || p.setup) {
    var loc = dtPosLoc_(user), tree = {}; [loc].concat(Stock._inside(loc)).forEach(function (x) { tree[x] = true; }); var free = {}; Store.all('purchase.stock_balance').forEach(function (b) { if (tree[b.location_id] && Stock.lotUsable(b.lot_id, dtDay_())) free[b.item_id] = (free[b.item_id] || 0) + dtNum_(b.on_hand); });
    out.items = Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && dtBool_(i.is_sold); }).map(function (i) { var t = Tax.forItem(i, dtDay_()); if (t.error) return null; var pct = dtNum_(t.tc.gst_rate) + dtNum_(t.tc.cess_rate), un = dtLineUnit_(i, '', i.sales_uom), pr = dtPriceRow_(user, null, i, 1, pct, un.uom, un.factor); if (!pr) return null; return { id: i.id, name: i.name, code: i.code || '', barcode: i.barcode || '', barcodes: dtItemBarcodes_(i), uom: un.uom, price: Ledger.r2(pr.rate * (1 + pct / 100)), mrp: pr.mrp, gst: dtNum_(t.tc.gst_rate), free: dtBool_(i.is_stocked) ? dtR4_((free[i.id] || 0) / un.factor) : null, serial: Stock.serial(i) }; }).filter(Boolean).sort(function (a, b) { return a.name.localeCompare(b.name); });
    out.customers = Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status === 'active' && c.credit_status !== 'blocked'; }).map(function (c) { var x = dtParty_(c.party_id); return { id: c.id, name: x.name, phone: x.primary_phone || '' }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    if (p.setup) { out.places = dtPrPlaces_(user); out.placeId = loc; }
  }
  return out;
}
/** pos.setup {customerId, locationId}: who the walk-in customer is and where the goods come from. */
function apiPosSetup_(p, user) {
  var c = Store.get('mdm.customer', p.customerId), l = Store.get('mdm.location', p.locationId), errs = []; if (!c || c.company_id !== user.companyId || c.status !== 'active') errs.push({ field: 'customerId', message: 'Pick a customer' }); else if (!dtBillAddr_(c.party_id)) errs.push({ field: 'customerId', message: 'This customer has no address' }); else if (dtParty_(c.party_id).gstin) errs.push({ field: 'customerId', message: 'The walk-in customer has no GST number' }); if (!l || l.company_id !== user.companyId || !Stock.usable(l)) errs.push({ field: 'locationId', message: 'Pick the store' }); if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('pos_setup', user, function (tx) { [['pos.customer', c.id], ['pos.location', l.id]].forEach(function (x) { var s = Store.find('cfg.settings', function (z) { return z.company_id === user.companyId && z.key === x[0]; })[0]; if (s) tx.update('cfg.settings', s.id, { value: x[1] }); else tx.insert('cfg.settings', { key: x[0], value: x[1], module: 'POS', locked_by_digitrans: false }); }); });
  return apiPosHome_({ setup: true }, user);
}
function apiPosOpen_(p, user) {
  var f = Ledger.r2(dtPrNo_(p.float)); if (dtPosSession_(user)) throw new DtError('invalid', 'Your counter is already open'); if (!dtPosWalkIn_(user)) throw new DtError('setup', 'The walk-in customer is not set up yet: ask the manager'); if (f < 0) throw new DtError('invalid', 'invalid', [{ field: 'float', message: 'Enter an amount' }]);
  Tx.run('pos_open', user, function (tx) { tx.insert('sales.pos_session', { user_id: user.id, opened_at: dtAttNow_(), opening_float: f, status: 'open' }); }); return apiPosHome_({}, user);
}
/** pos.sell {customerId, buyer, phone, lines: [{item_id, qty, disc, serials}], payments: [{mode, amount, ref}], token}. One save. token: the same sale sent twice is made once. */
function apiPosSell_(p, user) {
  var s = dtPosSession_(user), errs = []; if (!s) throw new DtError('invalid', 'Open the counter first');
  if (p.token) { var done = Store.find('sales.pos_bill', function (b) { return b.pos_session_id === s.id && b.sale_token === String(p.token); })[0]; if (done) return dtPosOut_(done, user); }
  if (user.modules.C5 === false) throw new DtError('module_off', 'msg.module_off');
  var cust = p.customerId ? Store.get('mdm.customer', p.customerId) : dtPosWalkIn_(user), walk = dtPosWalkIn_(user); if (!cust || cust.company_id !== user.companyId || cust.status !== 'active' || cust.credit_status === 'blocked') throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: 'Pick a customer' }]);
  if (p.customerId && typeof dtDocGate_ === 'function') dtDocGate_(user, cust.party_id, 'a sale');   // Drop 17.2
  var pt = dtParty_(cust.party_id), bill = dtBillAddr_(cust.party_id), state = dtBranchState_(user), date = dtDay_(), loc = dtPosLoc_(user), raw = (p.lines || []).filter(function (l) { return l.item_id && dtPrNo_(l.qty) > 0; }); if (!bill) throw new DtError('invalid', 'This customer has no address');
  var priced = dtPriceOrder_(user, cust, state, raw.map(function (l) { return { item_id: l.item_id, qty: dtPrNo_(l.qty), manual_discount_pct: dtPrNo_(l.disc) }; }), true, date), rule = dtDiscountRule_(user);
  if (priced.maxPct > 0 && priced.maxPct > rule.limit + 1e-9) errs.push({ field: 'lines', message: 'Your discount limit is ' + rule.limit + ' %' }); if (priced.belowFloor && LEVELS_.indexOf(user.level) > LEVELS_.indexOf('L2')) errs.push({ field: 'lines', message: 'A price is below the lowest price' });
  priced.lines.forEach(function (l, i) { if (!dtBool_(l.item.is_stocked) || user.modules.X1 === false) return; var need = dtR4_(l.qty * l.factor), lots = null; if (Stock.serial(l.item)) { var list = dtSerialList_(raw[i].serials); lots = list.map(function (no) { var z = Store.find('purchase.stock_lot', function (k) { return k.item_id === l.item.id && k.lot_no === no; })[0]; if (!z) errs.push({ field: 'lines', message: l.item.name + ': ' + no + ' is not known' }); return { lot_id: z ? z.id : 'x', qty: 1 }; }); } if (!errs.length) { try { var ch = dtLotChosen_(user, l.item, loc, need, lots, '', { field: 'lines', sale: true }); l.lots = ch ? ch.lots : null; } catch (e) { errs = errs.concat(e.errors && e.errors.length ? e.errors : [{ field: 'lines', message: e.message }]); } } });
  var gross = priced.total, grand = Math.round(gross), round = Ledger.r2(grand - gross), pays = (p.payments || []).filter(function (x) { return dtPrNo_(x.amount) > 0; }).map(function (x) { return { mode: x.mode, amount: Ledger.r2(dtPrNo_(x.amount)), ref: String(x.ref || '').trim() }; }), paid = Ledger.r2(pays.reduce(function (a, x) { return a + x.amount; }, 0));
  if (pays.length > 3 || pays.some(function (x) { return POS_MODES_.indexOf(x.mode) < 0; })) errs.push({ field: 'payments', message: 'Pick how it was paid' }); pays.forEach(function (x) { if (x.mode !== 'cash' && !x.ref) errs.push({ field: 'payments', message: 'Enter the reference of the payment' }); });
  // Drop 19.9: with pos.credit_sales = yes a named customer may pay part or none now; the rest stays due on the bill like any credit bill
  var unpaid = 0;
  if (p.onCredit) {
    if (dtSetting_(user, 'pos.credit_sales', 'no') !== 'yes') errs.push({ field: 'payments', message: 'Selling on credit at the counter is not switched on' });
    else if (!p.customerId || (walk && walk.id === cust.id)) errs.push({ field: 'customerId', message: 'Pick the customer who will pay later: not the walk-in customer' });
    else if (paid > grand + 0.004) errs.push({ field: 'payments', message: 'To pay: ' + grand.toFixed(2) + ', entered: ' + paid.toFixed(2) });
    else {
      unpaid = Ledger.r2(grand - paid);
      var grp = typeof dtCreditGroupOf_ === 'function' ? dtCreditGroupOf_(cust) : null;
      if (!(dtNum_(cust.credit_limit) > 0) && !grp) errs.push({ field: 'customerId', message: pt.name + ' has no credit limit: Accounts sets one before selling on credit' });
      else if (unpaid > 0.004) { var why = dtCreditCheck_(user, { customer_party_id: cust.party_id, id: '', total_value: unpaid }); if (why) errs.push({ field: 'customerId', message: why }); }
    }
  } else if (Math.abs(paid - grand) > 0.004) errs.push({ field: 'payments', message: 'To pay: ' + grand.toFixed(2) + ', entered: ' + paid.toFixed(2) });
  var cash = pays.filter(function (x) { return x.mode === 'cash'; }).reduce(function (a, x) { return a + x.amount; }, 0), lim = dtNum_(dtSetting_(user, 'cash.receipt_limit', '199999')), same = walk && walk.id === cust.id ? 0 : Store.find('fin.receipt', function (r) { return r.party_id === pt.id && r.mode === 'cash' && r.status === 'posted' && dtDay_(r.receipt_date).getTime() === date.getTime(); }).reduce(function (a, r) { return a + dtNum_(r.amount); }, 0); if (cash && cash + same > lim) errs.push({ field: 'payments', message: 'Cash above ₹' + lim.toLocaleString('en-IN') + ' can\'t be taken from one person in a day' });
  var b2 = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }), cashAc = b2.filter(function (b) { return b.account_kind === 'cash'; })[0], bankAc = b2.filter(function (b) { return b.account_kind !== 'cash' && dtBool_(b.is_default_receipt); })[0] || b2.filter(function (b) { return b.account_kind !== 'cash'; })[0]; if (pays.some(function (x) { return x.mode === 'cash' ? !cashAc : !bankAc; })) errs.push({ field: 'payments', message: 'No cash or bank account set up' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var tcs = typeof dtTcsFor_ === 'function' ? dtTcsFor_(user, pt, cust, priced.lines.map(function (l) { return { it: l.item, taxable: l.taxable, g: l.gst }; })) : { amount: 0 }; if (tcs.amount) throw new DtError('invalid', 'TCS is due on this sale: make it under Orders');
  var res = {}, recvLed = cust.receivable_ledger_id || Ledger.setting(user, 'ledger.receivable_control');
  Tx.run('pos_sale', user, function (tx) {
    var now = new Date(), o = tx.insert('sales.sales_order', { so_no: Numbers.next(tx, user, 'sales_order', date), order_date: date, order_type: 'standard', customer_party_id: cust.party_id, customer_po_no: '', ship_from_location_id: loc, shipping_address_id: bill.id, payment_term_id: cust.payment_term_id, salesperson_employee_id: '', taxable_value: priced.taxable, tax_total: priced.tax, total_value: priced.total, credit_check: 'not_required', status: 'invoiced', tax_inclusive: true, currency_code: '', fx_rate: '', fx_total: '', quotation_id: '', ic_po_id: '' });
    var goods = priced.lines.filter(function (l) { return dtBool_(l.item.is_stocked) && user.modules.X1 !== false; }), d = goods.length ? tx.insert('sales.delivery', { delivery_no: Numbers.next(tx, user, 'delivery', date), sales_order_id: o.id, ship_from_location_id: loc, dispatched_at: now, dispatched_by: user.id, vehicle_no: '', lr_no: '', eway_bill_no: '', delivery_kind: 'goods', status: 'dispatched' }) : null, cost = 0;
    priced.lines.forEach(function (l, i) {
      var st = goods.indexOf(l) >= 0, sl = tx.insert('sales.so_line', { sales_order_id: o.id, line_no: i + 1, item_id: l.item.id, qty: l.qty, uom_code: l.uom, factor: l.factor, list_rate: l.list_rate, scheme_discount: 0, manual_discount_pct: l.pct, entered_price: l.entered, line_amount: l.amount, net_rate: l.net, tax_code_id: l.tax_code_id, promised_date: '', reserved_qty: 0, delivered_qty: st ? l.qty : 0, invoiced_qty: l.qty, fx_amount: '', fulfilment: st ? 'from_stock' : 'service' }); l.sl = sl;
      if (st) { var mv = Stock.move(tx, user, [{ movement_type: 'dispatch', date: now, item_id: l.item.id, location_id: loc, qty_in: 0, qty_out: dtR4_(l.qty * l.factor), lots: l.lots, source_table: 'sales.delivery', source_id: d.id }])[0], by = {}; cost = Ledger.r2(cost - dtNum_(mv.value)); Stock.parts(mv).forEach(function (x) { var k = x.lot_id || ''; (by[k] = by[k] || { q: 0, id: x.id }).q += dtNum_(x.qty_out); }); Object.keys(by).forEach(function (k) { tx.insert('sales.delivery_line', { delivery_id: d.id, so_line_id: sl.id, item_id: l.item.id, lot_id: k, qty: dtR4_(by[k].q / l.factor), stock_ledger_id: by[k].id }); }); }
    });
    if (cost > 0) Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'sales.delivery', sourceId: d.id, module: 'C1', narration: 'Cost of goods sent: ' + d.delivery_no + ' / ' + o.so_no, lines: [{ ledger_id: Ledger.setting(user, 'ledger.cogs'), debit: cost }, { ledger_id: Ledger.setting(user, 'ledger.stock'), credit: cost }] });
    var allZero = priced.lines.every(function (l) { return !dtNum_(dtTaxCode_(l.tax_code_id).gst_rate); }), inv = tx.insert('sales.invoice', { invoice_no: Numbers.next(tx, user, 'sales_invoice', date), invoice_type: allZero ? 'bill_of_supply' : 'tax_invoice', invoice_date: date, customer_party_id: pt.id, billing_gstin: pt.gstin || '', place_of_supply: state, reverse_charge: false, export_under_lut: false, sales_order_id: o.id, delivery_ids: d ? [d.id] : [], currency_code: 'INR', fx_rate: 1, fx_total: '', taxable_value: priced.taxable, tax_total: priced.tax, round_off: round, grand_total: grand, tcs_base: '', tcs_amount: '', status: 'issued' });
    var byRate = {}; priced.lines.forEach(function (l, i) {
      var listQ = Ledger.r2(dtNum_(l.list_rate) * l.qty), above = l.taxable > listQ; tx.insert('sales.invoice_line', { invoice_id: inv.id, line_no: i + 1, so_line_id: l.sl.id, delivery_line_id: '', item_id: l.item.id, description: l.item.name, hsn_sac: l.item.hsn_sac, qty: l.qty, uom_code: l.uom, factor: l.factor, rate: above ? dtR4_(l.taxable / l.qty) : dtNum_(l.list_rate), discount: above ? 0 : Ledger.r2(listQ - l.taxable), taxable_value: l.taxable, tax_code_id: l.tax_code_id, cgst: l.gst.cgst, sgst: l.gst.sgst, igst: l.gst.igst, cess: l.gst.cess, fx_amount: '' });
      var k = l.tax_code_id, b = byRate[k] = byRate[k] || { taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, hsn: l.item.hsn_sac }; b.taxable = Ledger.r2(b.taxable + l.taxable); ['cgst', 'sgst', 'igst', 'cess'].forEach(function (x) { b[x] = Ledger.r2(b[x] + l.gst[x]); });
    });
    var jl = [{ ledger_id: recvLed, debit: grand, party_id: pt.id, _recv: true }, { ledger_id: Ledger.setting(user, 'ledger.sales'), credit: priced.taxable }];
    Object.keys(byRate).forEach(function (k) { var b = byRate[k], tc = dtTaxCode_(k); [['cgst', 'ledger.cgst_output', dtNum_(tc.gst_rate) / 2], ['sgst', 'ledger.sgst_output', dtNum_(tc.gst_rate) / 2], ['igst', 'ledger.igst_output', dtNum_(tc.gst_rate)], ['cess', 'ledger.cess_output', dtNum_(tc.cess_rate)]].forEach(function (x) { if (b[x[0]]) jl.push({ ledger_id: Ledger.setting(user, x[1]), credit: b[x[0]], tax: { tax_code_id: k, component: x[0], direction: 'output', taxable_value: b.taxable, rate: x[2], place_of_supply: state, party_gstin: pt.gstin || '', hsn_sac: b.hsn } }); }); });
    if (round > 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), credit: round }); if (round < 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), debit: -round });
    var je = Ledger.post(tx, user, { voucherType: 'sales', date: date, sourceTable: 'sales.invoice', sourceId: inv.id, module: 'C3', narration: 'Bill ' + inv.invoice_no + ' · ' + pt.name, lines: jl }); tx.update('sales.invoice', inv.id, { journal_entry_id: je.id });
    var oi = tx.insert('fin.open_item', { party_id: pt.id, side: 'receivable', kind: 'invoice', journal_line_id: je._lines.filter(function (x) { return x._recv; })[0]._line.id, document_no: inv.invoice_no, document_date: date, due_date: unpaid ? dtAddDays_(date, dtNum_((Store.get('mdm.payment_term', cust.payment_term_id) || {}).days)) : date, amount: grand, balance: unpaid, status: !unpaid ? 'settled' : paid ? 'part_settled' : 'open', currency_code: '', fx_rate: '', fx_amount: '', fx_balance: '' });   // Drop 19.9
    pays.forEach(function (x) {
      var ac = x.mode === 'cash' ? cashAc : bankAc, rc = tx.insert('fin.receipt', { receipt_no: Numbers.next(tx, user, 'receipt', date), receipt_date: date, party_id: pt.id, bank_account_id: ac.id, mode: x.mode, instrument_no: x.ref, instrument_date: '', amount: x.amount, tds_deducted: 0, received_by: user.id, status: 'posted', is_advance: false, advance_tax_code_id: '', advance_taxable: '', advance_tax: '', advance_tax_left: '' });
      var rj = Ledger.post(tx, user, { voucherType: 'receipt', date: date, sourceTable: 'fin.receipt', sourceId: rc.id, module: 'C5', narration: 'Received from ' + pt.name + ' · ' + inv.invoice_no, lines: [{ ledger_id: ac.ledger_id, debit: x.amount }, { ledger_id: recvLed, credit: x.amount, party_id: pt.id, _recv: true }] }); tx.update('fin.receipt', rc.id, { journal_entry_id: rj.id });
      var ci = tx.insert('fin.open_item', { party_id: pt.id, side: 'receivable', kind: 'receipt', journal_line_id: rj._lines.filter(function (z) { return z._recv; })[0]._line.id, document_no: rc.receipt_no, document_date: date, due_date: date, amount: -x.amount, balance: 0, status: 'settled' }); tx.insert('fin.allocation', { from_open_item_id: ci.id, to_open_item_id: oi.id, amount: x.amount, allocated_on: date, discount_amount: 0 });
    });
    res = tx.insert('sales.pos_bill', { pos_session_id: s.id, invoice_id: inv.id, buyer_name: String(p.buyer || '').trim(), buyer_phone: String(p.phone || '').trim(), payments: unpaid ? pays.concat([{ mode: 'credit', amount: unpaid, ref: '' }]) : pays, sale_token: String(p.token || '') });
  });
  return dtPosOut_(res, user);
}
function dtPosOut_(b, user) { var i = Store.get('sales.invoice', b.invoice_id), s = Store.get('sales.pos_session', b.pos_session_id); return { invoiceId: i.id, no: i.invoice_no, total: dtNum_(i.grand_total), payments: dtWkJson_(b.payments), buyer: b.buyer_name || '', phone: b.buyer_phone || '', session: Object.assign({ id: s.id, version: s.version, at: new Date(s.opened_at).toISOString(), float: dtNum_(s.opening_float) }, dtPosTaken_(s)) }; }
/** pos.close {version, counted, note}: the cash counted; a difference is booked. */
function apiPosClose_(p, user) {
  var s = dtPosSession_(user), errs = [], t = s ? dtPosTaken_(s) : null, c = p.counted === '' || p.counted == null ? NaN : Ledger.r2(dtPrNo_(p.counted)), note = String(p.note || '').trim(); if (!s) throw new DtError('invalid', 'Your counter is not open'); if (!(c >= 0)) errs.push({ field: 'counted', message: 'Enter the cash counted' }); var diff = Ledger.r2(c - t.expected); if (diff && !note) errs.push({ field: 'note', message: 'The cash is ' + (diff > 0 ? 'over' : 'short') + ' by ' + Math.abs(diff).toFixed(2) + ': say why' }); if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var ac = dtPosCash_(user);
  Tx.run('pos_close', user, function (tx) {
    if (diff && ac) Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(), sourceTable: 'sales.pos_session', sourceId: s.id, module: 'C5', narration: 'Counter cash ' + (diff > 0 ? 'over' : 'short') + ' · ' + user.name + ' · ' + note, lines: diff > 0 ? [{ ledger_id: ac.ledger_id, debit: diff }, { ledger_id: Ledger.setting(user, 'ledger.pos_difference'), credit: diff }] : [{ ledger_id: Ledger.setting(user, 'ledger.pos_difference'), debit: -diff }, { ledger_id: ac.ledger_id, credit: -diff }] });
    tx.update('sales.pos_session', s.id, { closed_at: dtAttNow_(), expected_cash: t.expected, counted_cash: c, difference: diff, note: note, status: 'closed' }, p.version);
    if (diff) dtUsersWith_(user, 'sales.pos_session.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Counter of ' + user.name + ': cash ' + (diff > 0 ? 'over' : 'short') + ' by ₹' + Math.abs(diff).toFixed(2) + ' · ' + note, 'pos'); });
  });
  return apiPosHome_({}, user);
}
function apiPosSessions_(p, user) {
  var names = dtNames_(), all = user.can('sales.pos_session.approve'); return { rows: Store.find('sales.pos_session', function (s) { return s.company_id === user.companyId && (all || s.user_id === user.id); }).sort(function (a, b) { return new Date(b.opened_at) - new Date(a.opened_at); }).slice(0, 60).map(function (s) { return Object.assign({ who: names[s.user_id] || '', at: new Date(s.opened_at).toISOString(), closed: s.closed_at ? new Date(s.closed_at).toISOString() : '', float: dtNum_(s.opening_float), counted: s.counted_cash === '' || s.counted_cash == null ? null : dtNum_(s.counted_cash), diff: dtNum_(s.difference), note: s.note || '', status: s.status, bills: Store.find('sales.pos_bill', function (b) { return b.pos_session_id === s.id; }).map(function (b) { var i = Store.get('sales.invoice', b.invoice_id) || {}; return { id: i.id, no: i.invoice_no, total: dtNum_(i.grand_total), buyer: b.buyer_name || '' }; }) }, dtPosTaken_(s)); }) };
}

/* ---------------------------------------------------------------- commission */
function dtComUsers_(user) { return dtUsersWith_(user, 'sales.sales_order.create').map(function (u) { return { id: u.id, name: u.display_name }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }); }
function dtComPlanOut_(x, names) {
  return { id: x.id, version: x.version, name: x.name, basis: x.basis, way: x.slab_way, from: dtYmd_(x.valid_from), to: x.valid_to ? dtYmd_(x.valid_to) : '',
    people: dtWkJson_(x.user_ids).map(function (u) { return { id: u, name: names[u] || '' }; }), slabs: dtComSlabs_(x),
    agents: dtWkJson_(x.agent_party_ids).map(function (a) { return { id: a, name: dtParty_(a).name || '' }; }),   // Drop 19.71
    itemRates: dtComRates_(x).map(function (r) { return { kind: r.kind, id: r.id, pct: r.pct, name: ((r.kind === 'item' ? Store.get('mdm.item', r.id) : Store.get('mdm.item_category', r.id)) || {}).name || '' }; }) };
}
function dtComSlabs_(x) { var v = x.slabs; if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = []; } } return (v || []).map(function (s) { return { from: dtNum_(s.from), pct: dtNum_(s.pct) }; }).sort(function (a, b) { return a.from - b.from; }); }
function apiComHome_(p, user) {
  var names = dtNames_(); return { plans: Store.find('sales.commission_plan', function (x) { return x.company_id === user.companyId; }).map(function (x) { return dtComPlanOut_(x, names); }), runs: Store.find('sales.commission_run', function (r) { return r.company_id === user.companyId && r.status !== 'cancelled'; }).sort(function (a, b) { return a.period < b.period ? 1 : -1; }).map(function (r) { return { id: r.id, period: r.period, total: dtNum_(r.total), status: r.status, by: names[r.created_by] || '' }; }), people: dtComUsers_(user), agents: dtComAgents_(user), items: Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active'; }).map(function (i) { return { id: i.id, name: i.name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }).slice(0, 2000), categories: Store.find('mdm.item_category', function (k) { return k.company_id === user.companyId; }).map(function (k) { return { id: k.id, name: k.name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }), today: dtYmd_(dtDay_()), can: { plan: user.can('sales.commission_plan.create'), run: user.can('sales.commission_run.create') } };
}
/**
 * comm.plan {id, version, name, people, agents, basis: billed | collected, way: whole | parts, from, to, slabs: [{from, pct}], itemRates: [{kind: item | category, id, pct}]}.
 * A person or an agent is in one plan at a time. Drop 19.71: agents (vendors) earn on the orders of their customers; an item or category
 * with its own rate earns that rate, the rest goes through the slabs (a plan of item rates alone needs no slabs).
 */
function apiComPlan_(p, user) {
  var x = p.id ? Store.get('sales.commission_plan', p.id) : null, errs = [], a = dtDateIn_(p.from), b = p.to ? dtDateIn_(p.to) : '', ok = {}, okA = {}, seen = {};
  if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  var sl = (p.slabs || []).filter(function (s) { return String(s.pct === undefined || s.pct === null ? '' : s.pct) !== ''; }).map(function (s) { return { from: Ledger.r2(dtPrNo_(s.from)), pct: dtPrNo_(s.pct) }; }).sort(function (m, n) { return m.from - n.from; });
  dtComUsers_(user).forEach(function (u) { ok[u.id] = u.name; }); dtComAgents_(user).forEach(function (u) { okA[u.id] = u.name; });
  var ids = (p.people || []).filter(function (u) { return ok[u]; }), ags = (p.agents || []).filter(function (u) { return okA[u]; }), rs = [], rseen = {};
  (p.itemRates || []).forEach(function (r, i) {
    var kind = r.kind === 'category' ? 'category' : 'item', pct = dtPrNo_(r.pct), row = r.id ? Store.get(kind === 'item' ? 'mdm.item' : 'mdm.item_category', r.id) : null;
    if (!r.id && String(r.pct === undefined ? '' : r.pct) === '') return;
    if (!row || row.company_id !== user.companyId) errs.push({ field: 'rate' + i, message: 'Pick the item or category' });
    else if (rseen[kind + r.id]) errs.push({ field: 'rate' + i, message: row.name + ' is there twice' });
    else if (!(pct >= 0 && pct <= 50) || String(r.pct) === '') errs.push({ field: 'rate' + i, message: row.name + ': a rate of 0 to 50 %' });
    else { rseen[kind + r.id] = 1; rs.push({ kind: kind, id: r.id, pct: pct }); }
  });
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (!ids.length && !ags.length) errs.push({ field: 'people', message: 'Pick a person or an agent' });
  if (['billed', 'collected'].indexOf(p.basis) < 0) errs.push({ field: 'basis', message: 'msg.required' });
  if (['whole', 'parts'].indexOf(p.way) < 0) errs.push({ field: 'way', message: 'msg.required' });
  if (!a || a === 'bad') errs.push({ field: 'from', message: 'Pick a date' });
  if (b === 'bad' || (b && a && a !== 'bad' && b < a)) errs.push({ field: 'to', message: 'On or after the start' });
  if (!sl.length && !rs.length) errs.push({ field: 'slabs', message: 'Enter a rate' });
  sl.forEach(function (s) { if (s.pct < 0 || s.pct > 50 || s.from < 0 || seen[s.from]) errs.push({ field: 'slabs', message: 'Each amount once, rates 0 to 50 %' }); seen[s.from] = true; });
  if (!errs.length) Store.find('sales.commission_plan', function (z) { return z.company_id === user.companyId && z.id !== (x && x.id); }).forEach(function (z) {
    if ((z.valid_to && dtDay_(z.valid_to) < a) || (b && dtDay_(z.valid_from) > b)) return;
    dtWkJson_(z.user_ids).forEach(function (u) { if (ids.indexOf(u) >= 0) errs.push({ field: 'people', message: ok[u] + ' is already in ' + z.name }); });
    dtWkJson_(z.agent_party_ids).forEach(function (u) { if (ags.indexOf(u) >= 0) errs.push({ field: 'agents', message: okA[u] + ' is already in ' + z.name }); });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs.slice(0, 5));
  Tx.run('commission_plan', user, function (tx) { var ch = { name: String(p.name).trim(), user_ids: ids, agent_party_ids: ags, item_rates: rs, basis: p.basis, slab_way: p.way, valid_from: a, valid_to: b || '', slabs: sl }; if (x) tx.update('sales.commission_plan', x.id, ch, p.version); else tx.insert('sales.commission_plan', ch); });
  return apiComHome_({}, user);
}
function dtComAmount_(base, slabs, way) { if (base <= 0) return 0; if (way === 'whole') { var s = slabs.filter(function (z) { return base >= z.from; }).pop(); return s ? Ledger.r2(base * s.pct / 100) : 0; } var t = 0; slabs.forEach(function (z, i) { var hi = i + 1 < slabs.length ? slabs[i + 1].from : Infinity, part = Math.min(base, hi) - z.from; if (part > 0) t += part * z.pct / 100; }); return Ledger.r2(t); }
/** Whose sale an order is: setting commission.who = maker (who made the order) or salesperson (of the customer, else the maker). */
function dtComWho_(user) { var sp = dtSetting_(user, 'commission.who', 'maker') === 'salesperson', emp = {}; if (sp) Store.find('mdm.user', function (u) { return u.employee_id; }).forEach(function (u) { emp[u.employee_id] = u.id; }); return function (o) { return (sp && o.salesperson_employee_id && emp[o.salesperson_employee_id]) || o.created_by; }; }
/* ---------------------------------------------------------------- Drop 19.22: sales targets */
function dtTgSetter_(user) { return user.can('sales.sales_target.create') || user.can('sales.sales_target.edit'); }
/** targets.get {period}: each seller's target and what they billed that month (before tax, less credit notes, by the commission rule of who sold). */
function apiTgGet_(p, user) {
  var now = dtYmd_(dtDay_()).slice(0, 7), per = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(p.period || '')) ? String(p.period) : now, set = dtTgSetter_(user), names = dtNames_();
  var tg = {}; Store.find('sales.sales_target', function (x) { return x.company_id === user.companyId && x.period === per; }).forEach(function (x) { tg[x.user_id] = x; });
  if (p.mine && !tg[user.id]) return { period: per, now: now, canSet: set, me: user.id, rows: [] };   // Drop 19.29: the Orders card asks for my target only; no sums when I have none
  var got = dtComBase_(user, per, 'billed');
  var people = dtUsersWith_(user, 'sales.sales_order.create').map(function (u) { return u.id; }); Object.keys(tg).concat(Object.keys(got)).forEach(function (k) { if (people.indexOf(k) < 0 && names[k]) people.push(k); });
  var rows = people.filter(function (k) { return (set && !p.mine) || k === user.id; }).map(function (k) { var t = tg[k] ? dtNum_(tg[k].amount) : 0, a = got[k] || 0; return { userId: k, name: names[k] || '', target: t, achieved: Ledger.r2(a), pct: t ? Math.round(a * 100 / t) : null, version: tg[k] ? tg[k].version : null, note: tg[k] ? tg[k].note || '' : '' }; })
    .sort(function (a, b) { return a.name.localeCompare(b.name); });
  return { period: per, now: now, canSet: set, me: user.id, rows: rows };
}
/** targets.save {period, rows: [{userId, amount, note}]}: this month or one to come; 0 clears a target. */
function apiTgSave_(p, user) {
  if (!dtTgSetter_(user)) throw new DtError('no_access', 'msg.no_access');
  var per = String(p.period || ''), now = dtYmd_(dtDay_()).slice(0, 7), errs = [], names = dtNames_();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(per)) errs.push({ field: 'period', message: 'msg.required' }); else if (per < now) errs.push({ field: 'period', message: 'A month that is over keeps its targets' });
  (p.rows || []).forEach(function (r, i) { var a = dtNum_(r.amount); if (!names[r.userId]) errs.push({ field: 't' + i, message: 'Pick a person' }); else if (isNaN(a) || a < 0) errs.push({ field: 't' + i, message: 'No minus amounts' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var old = {}; Store.find('sales.sales_target', function (x) { return x.company_id === user.companyId && x.period === per; }).forEach(function (x) { old[x.user_id] = x; });
  Tx.run('sales_target', user, function (tx) {
    (p.rows || []).forEach(function (r) { var a = Ledger.r2(dtNum_(r.amount)), o = old[r.userId], note = String(r.note || '').trim();
      if (o) { if (dtNum_(o.amount) !== a || (o.note || '') !== note) tx.update('sales.sales_target', o.id, a ? { amount: a, note: note } : { deleted_at: new Date() }); }
      else if (a) tx.insert('sales.sales_target', { user_id: r.userId, period: per, amount: a, note: note }); });
  });
  return apiTgGet_({ period: per }, user);
}
/** {userId: base before tax} of a month: billed less credit notes, or collected (what was set against the bills, without its tax). */
function dtComBase_(user, period, basis) {
  var who = dtComWho_(user), inv = {}, out = {}, inM = function (d) { return d && dtYmd_(dtDay_(d)).slice(0, 7) === period; }, add = function (i, v) { var o = Store.get('sales.sales_order', i.sales_order_id), w = o ? who(o) : ''; if (w) out[w] = Ledger.r2((out[w] || 0) + v); };
  Store.withArchive(function () { Store.find('sales.invoice', function (i) { return i.company_id === user.companyId && i.status === 'issued'; }).forEach(function (i) { inv[i.id] = i; }); });
  if (basis === 'billed') { Object.keys(inv).forEach(function (k) { if (inM(inv[k].invoice_date)) add(inv[k], dtNum_(inv[k].taxable_value)); }); Store.find('sales.credit_note', function (c) { return c.company_id === user.companyId && c.status === 'posted' && inM(c.credit_date) && inv[c.invoice_id]; }).forEach(function (c) { add(inv[c.invoice_id], -dtNum_(c.taxable_value)); }); return out; }
  var byNo = {}, oi = {}; Object.keys(inv).forEach(function (k) { byNo[inv[k].invoice_no] = inv[k]; }); Store.find('fin.open_item', function (x) { return x.company_id === user.companyId && x.kind === 'invoice' && x.side === 'receivable' && byNo[x.document_no]; }).forEach(function (x) { oi[x.id] = byNo[x.document_no]; });
  var from = {}; Store.find('fin.open_item', function (x) { return x.kind === 'receipt'; }).forEach(function (x) { from[x.id] = true; });
  Store.find('fin.allocation', function (a) { return oi[a.to_open_item_id] && from[a.from_open_item_id] && inM(a.allocated_on); }).forEach(function (a) { var i = oi[a.to_open_item_id]; add(i, dtNum_(i.grand_total) ? dtNum_(a.amount) * dtNum_(i.taxable_value) / dtNum_(i.grand_total) : 0); }); return out;
}
/** comm.calc {period}: the month's run, worked out again while it is a draft. Adjustments by hand stay. Drop 19.71: agents and item rates. */
function apiComCalc_(p, user) {
  var per = String(p.period || ''), now = dtYmd_(dtDay_()).slice(0, 7); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(per) || per >= now) throw new DtError('invalid', 'invalid', [{ field: 'period', message: 'Pick a month that is over' }]);
  var r = Store.find('sales.commission_run', function (x) { return x.company_id === user.companyId && x.period === per && x.status !== 'cancelled'; })[0]; if (r && r.status !== 'draft') throw new DtError('invalid', 'This month is already ' + dtWordOf_(r.status));
  var y = Number(per.slice(0, 4)), m = Number(per.slice(5)), a = new Date(y, m - 1, 1), z = new Date(y, m, 0), rows = [], who = dtComWho_(user), byAgent = function (o) { return o.agent_party_id || ''; };
  Store.find('sales.commission_plan', function (x) { return x.company_id === user.companyId && dtDay_(x.valid_from) <= z && (!x.valid_to || dtDay_(x.valid_to) >= a); }).forEach(function (x) {
    var rateOf = dtComRateOf_(dtComRates_(x)), users = dtWkJson_(x.user_ids), ags = dtWkJson_(x.agent_party_ids);
    if (users.length) { var bu = dtComBase2_(user, per, x.basis, who, rateOf); users.forEach(function (u) { var c = dtComOf_(bu[u], x); rows.push({ key: u, user_id: u, agent: '', plan_id: x.id, c: c }); }); }
    if (ags.length) { var ba = dtComBase2_(user, per, x.basis, byAgent, rateOf); ags.forEach(function (g) { var c = dtComOf_(ba[g], x); rows.push({ key: 'a:' + g, user_id: '', agent: g, plan_id: x.id, c: c }); }); }
  });
  if (!rows.length) throw new DtError('invalid', 'No plan for this month'); var id;
  Tx.run('commission_calc', user, function (tx) {
    var old = {}; if (r) Store.find('sales.commission_line', function (l) { return l.commission_run_id === r.id; }).forEach(function (l) { old[l.agent_party_id ? 'a:' + l.agent_party_id : l.user_id] = l; tx.update('sales.commission_line', l.id, { deleted_at: new Date() }); });
    var tot = 0, ag = 0; id = r ? r.id : tx.insert('sales.commission_run', { period: per, status: 'draft', total: 0, agent_total: 0 }).id;
    rows.forEach(function (x) {
      var o = old[x.key], adj = o ? dtNum_(o.adjust) : 0, t = Ledger.r2(x.c.amount + adj); tot = Ledger.r2(tot + t); if (x.agent) ag = Ledger.r2(ag + t);
      tx.insert('sales.commission_line', { commission_run_id: id, user_id: x.user_id, agent_party_id: x.agent, commission_plan_id: x.plan_id, base: x.c.base, item_base: x.c.itemBase, item_amount: x.c.itemAmt, amount: x.c.amount, adjust: adj, adjust_note: o ? o.adjust_note || '' : '' });
    });
    tx.update('sales.commission_run', id, { total: tot, agent_total: ag, worked_by: user.id });
  });
  return apiComRun_({ id: id }, user);
}
function dtComRunOf_(id, user) { var r = Store.get('sales.commission_run', id); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return r; }
function apiComRun_(p, user) {
  var r = dtComRunOf_(p.id, user), names = dtNames_(), banks = user.can('fin.payment.create') ? Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { return { id: b.id, name: (Store.get('mdm.ledger', b.ledger_id) || {}).name || b.bank_name }; }) : [];
  var lines = Store.find('sales.commission_line', function (l) { return l.commission_run_id === r.id; }).map(function (l) {
    var vo = l.voucher_id ? Store.get('fin.voucher', l.voucher_id) : null;
    return { id: l.id, who: l.agent_party_id ? dtParty_(l.agent_party_id).name || '' : names[l.user_id] || '', agent: !!l.agent_party_id, plan: (Store.get('sales.commission_plan', l.commission_plan_id) || {}).name || '',
      base: dtNum_(l.base), itemBase: dtNum_(l.item_base), itemAmount: dtNum_(l.item_amount), amount: dtNum_(l.amount), adjust: dtNum_(l.adjust), note: l.adjust_note || '', total: Ledger.r2(dtNum_(l.amount) + dtNum_(l.adjust)),
      voucher: vo ? { id: vo.id, no: vo.voucher_no, status: vo.status } : null };
  }).sort(function (a, b) { return (a.agent ? 1 : 0) - (b.agent ? 1 : 0) || a.who.localeCompare(b.who); });
  var agentTotal = dtNum_(r.agent_total);
  return { id: r.id, version: r.version, period: r.period, status: r.status, total: dtNum_(r.total), agentTotal: agentTotal, staffTotal: Ledger.r2(dtNum_(r.total) - agentTotal), by: names[r.worked_by] || '', approvedBy: names[r.approved_by] || '', paidOn: r.paid_on ? dtYmd_(r.paid_on) : '', banks: banks, today: dtYmd_(dtDay_()), lines: lines,
    can: { edit: r.status === 'draft' && user.can('sales.commission_run.create'), approve: r.status === 'draft' && user.can('sales.commission_run.approve') && r.worked_by !== user.id, pay: r.status === 'approved' && user.can('fin.payment.create') && Ledger.r2(dtNum_(r.total) - agentTotal) > 0,
      bills: r.status !== 'draft' && r.status !== 'cancelled' && lines.some(function (l) { return l.agent && !l.voucher && l.total > 0; }) && user.can('fin.voucher.create') } };
}
function apiComAdjust_(p, user) { var l = Store.get('sales.commission_line', p.lineId), r = l ? dtComRunOf_(l.commission_run_id, user) : null, v = Ledger.r2(dtPrNo_(p.adjust)), note = String(p.note || '').trim(); if (!r || r.status !== 'draft') throw new DtError('invalid', 'This month is not a draft'); if (v && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why' }]); if (dtNum_(l.amount) + v < 0) throw new DtError('invalid', 'invalid', [{ field: 'adjust', message: 'It can\'t go below 0' }]); Tx.run('commission_adjust', user, function (tx) { tx.update('sales.commission_line', l.id, { adjust: v, adjust_note: v ? note : '' }); var ch = { total: Ledger.r2(dtNum_(r.total) - dtNum_(l.adjust) + v), worked_by: user.id }; if (l.agent_party_id) ch.agent_total = Ledger.r2(dtNum_(r.agent_total) - dtNum_(l.adjust) + v); tx.update('sales.commission_run', r.id, ch, p.version); }); return apiComRun_({ id: r.id }, user); }
function apiComApprove_(p, user) {
  var r = dtComRunOf_(p.id, user), t = Ledger.r2(dtNum_(r.total) - dtNum_(r.agent_total)); if (r.status !== 'draft') throw new DtError('invalid', 'This month is already ' + dtWordOf_(r.status)); if (r.worked_by === user.id) throw new DtError('sod', 'Someone else approves it');
  Tx.run('commission_approve', user, function (tx) {
    var ch = { status: 'approved', approved_by: user.id, approved_at: new Date() };
    if (t > 0) ch.journal_entry_id = Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(), sourceTable: 'sales.commission_run', sourceId: r.id, module: 'C1', narration: 'Commission ' + r.period, lines: [{ ledger_id: Ledger.setting(user, 'ledger.commission'), debit: t }, { ledger_id: Ledger.setting(user, 'ledger.commission_payable'), credit: t }] }).id;
    tx.update('sales.commission_run', r.id, ch, p.version); tx.log('sales.commission_run', r.id, 'approve', '');
    Store.find('sales.commission_line', function (l) { return l.commission_run_id === r.id && l.user_id; }).forEach(function (l) { dtNotify_(tx, l.user_id, 'Your commission for ' + r.period + ' is approved: ₹' + Ledger.r2(dtNum_(l.amount) + dtNum_(l.adjust)).toFixed(2), 'commission'); });
  });
  var out = apiComRun_({ id: r.id }, user);
  if (dtNum_(r.agent_total) > 0 && user.can('fin.voucher.create')) { out.agentBills = dtComAgentBills_(Store.get('sales.commission_run', r.id), user); out = Object.assign(apiComRun_({ id: r.id }, user), { agentBills: out.agentBills }); }
  return out;
}
/** comm.agentBills {id}: the agents' draft expense bills of an approved month (when the approver could not make them). */
function apiComAgentBillsMake_(p, user) { var r = dtComRunOf_(p.id, user); if (['approved', 'paid'].indexOf(r.status) < 0) throw new DtError('invalid', 'This month is ' + dtWordOf_(r.status)); var b = dtComAgentBills_(r, user); return Object.assign(apiComRun_({ id: r.id }, user), { agentBills: b }); }
function apiComDrop_(p, user) { var r = dtComRunOf_(p.id, user); if (r.status !== 'draft') throw new DtError('invalid', 'This month is already ' + dtWordOf_(r.status)); Tx.run('commission_drop', user, function (tx) { tx.update('sales.commission_run', r.id, { status: 'cancelled' }, p.version); }); return apiComHome_({}, user); }
function apiComPay_(p, user) {
  var r = dtComRunOf_(p.id, user), b = Store.get('mdm.bank_account', p.bankId), d = p.date ? dtDateIn_(p.date) : dtDay_(), errs = [], t = Ledger.r2(dtNum_(r.total) - dtNum_(r.agent_total));   /* agents are paid through their expense bills */ if (r.status !== 'approved') throw new DtError('invalid', 'This month is ' + dtWordOf_(r.status)); if (!b || b.company_id !== user.companyId) errs.push({ field: 'bankId', message: 'Pick a bank account' }); if (d === 'bad' || d > dtDay_()) errs.push({ field: 'date', message: 'A day up to today' }); if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('commission_pay', user, function (tx) { var ch = { status: 'paid', paid_on: d, pay_reference: String(p.ref || '').trim() }; if (t > 0) ch.pay_journal_id = Ledger.post(tx, user, { voucherType: 'payment', date: d, sourceTable: 'sales.commission_run.paid', sourceId: r.id, module: 'C5', narration: 'Commission paid ' + r.period + (p.ref ? ' · ' + p.ref : ''), lines: [{ ledger_id: Ledger.setting(user, 'ledger.commission_payable'), debit: t }, { ledger_id: b.ledger_id, credit: t }] }).id; tx.update('sales.commission_run', r.id, ch, p.version); });
  return apiComRun_({ id: r.id }, user);
}
/** A salesperson's own: each month, and this month so far. */
function apiComMine_(p, user) {
  var per = dtYmd_(dtDay_()).slice(0, 7), out = { rows: [], now: null }; if (!Config.has('sales.commission_plan') || (user.modules && user.modules.COM === false)) return out;
  Store.find('sales.commission_line', function (l) { return l.user_id === user.id; }).forEach(function (l) { var r = Store.get('sales.commission_run', l.commission_run_id) || {}; if (['approved', 'paid'].indexOf(r.status) >= 0) out.rows.push({ period: r.period, base: dtNum_(l.base), total: Ledger.r2(dtNum_(l.amount) + dtNum_(l.adjust)), status: r.status, note: l.adjust_note || '' }); }); out.rows.sort(function (a, b) { return a.period < b.period ? 1 : -1; });
  var x = Store.find('sales.commission_plan', function (z) { return z.company_id === user.companyId && dtWkJson_(z.user_ids).indexOf(user.id) >= 0 && dtDay_(z.valid_from) <= dtDay_() && (!z.valid_to || dtDay_(z.valid_to) >= dtDay_()); })[0]; if (x) { var cm = dtComOf_(dtComBase2_(user, per, x.basis, dtComWho_(user), dtComRateOf_(dtComRates_(x)))[user.id], x); out.now = { period: per, basis: x.basis, way: x.slab_way, slabs: dtComSlabs_(x), base: cm.base, amount: cm.amount, itemRates: dtComOf_ && dtComRates_(x).length > 0 }; }
  return out;
}
function dtComTile_(user) { if (user.can('sales.commission_run.view')) return true; return Config.has('sales.commission_plan') && Store.find('sales.commission_plan', function (z) { return z.company_id === user.companyId && dtWkJson_(z.user_ids).indexOf(user.id) >= 0; }).length > 0; }
/* ---------------------------------------------------------------- Drop 19.71: outside agents and rates by item */
/** Agents a plan may pay: parties that are vendors and not stopped. */
function dtComAgents_(user) {
  return Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId && ['blacklisted', 'suspended', 'inactive', 'blocked'].indexOf(v.status) < 0; })
    .map(function (v) { return { id: v.party_id, name: dtParty_(v.party_id).name }; }).filter(function (x) { return x.name; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
}
function dtComRates_(x) { return dtWkJson_(x.item_rates).map(function (r) { return { kind: r.kind === 'category' ? 'category' : 'item', id: r.id, pct: dtNum_(r.pct) }; }); }
/** itemId → its rate in the plan (the item's own, else its category's or a category above it), or null for the slabs. */
function dtComRateOf_(rates) {
  if (!rates.length) return function () { return null; };
  var it = {}, ca = {}, memo = {}; rates.forEach(function (r) { (r.kind === 'item' ? it : ca)[r.id] = r.pct; });
  return function (itemId) {
    if (itemId in memo) return memo[itemId];
    var out = null; if (it[itemId] !== undefined) out = it[itemId];
    else { var i = Store.get('mdm.item', itemId), c = i ? i.item_category_id : '', n = 0; while (c && n++ < 12) { if (ca[c] !== undefined) { out = ca[c]; break; } c = (Store.get('mdm.item_category', c) || {}).parent_id; } }
    return (memo[itemId] = out);
  };
}
/**
 * {key: {rest, itemBase, itemAmt}} of a month, line by line: keyOf(order) says whose sale an order is (a person, or the order's agent);
 * a line whose item has a rate in the plan earns that rate (itemAmt); the rest goes through the slabs. Billed: bill lines less credit
 * note lines; collected: what was set against the bills, shared over their lines before tax.
 */
function dtComBase2_(user, period, basis, keyOf, rateOf) {
  var inv = {}, out = {}, inM = function (d) { return d && dtYmd_(dtDay_(d)).slice(0, 7) === period; }, lines = {}, okey = {};
  Store.withArchive(function () {
    Store.find('sales.invoice', function (i) { return i.company_id === user.companyId && i.status === 'issued'; }).forEach(function (i) { inv[i.id] = i; });
    Store.find('sales.invoice_line', function (l) { return inv[l.invoice_id]; }).forEach(function (l) { (lines[l.invoice_id] = lines[l.invoice_id] || []).push(l); });
  });
  var keyOfInv = function (i) { if (!(i.id in okey)) { var o = Store.get('sales.sales_order', i.sales_order_id); okey[i.id] = o ? keyOf(o) || '' : ''; } return okey[i.id]; };
  var add = function (k, t, itemId) {
    if (!k || !t) return; var o = out[k] = out[k] || { rest: 0, itemBase: 0, itemAmt: 0 }, r = rateOf(itemId);
    if (r === null || r === undefined) o.rest += t; else { o.itemBase += t; o.itemAmt += t * r / 100; }
  };
  var spread = function (i, amt) {   // amt before tax over the bill's lines by their share
    var ls = lines[i.id] || [], tot = dtNum_(i.taxable_value); if (!ls.length || !tot) { add(keyOfInv(i), amt, ''); return; }
    ls.forEach(function (l) { add(keyOfInv(i), amt * dtNum_(l.taxable_value) / tot, l.item_id); });
  };
  if (basis === 'billed') {
    Object.keys(inv).forEach(function (k) { var i = inv[k]; if (inM(i.invoice_date)) (lines[k] || []).forEach(function (l) { add(keyOfInv(i), dtNum_(l.taxable_value), l.item_id); }); });
    var cns = {}; Store.find('sales.credit_note', function (c) { return c.company_id === user.companyId && c.status === 'posted' && inM(c.credit_date) && inv[c.invoice_id]; }).forEach(function (c) { cns[c.id] = c; });
    var cl = {}; Store.find('sales.credit_note_line', function (l) { return cns[l.credit_note_id]; }).forEach(function (l) { (cl[l.credit_note_id] = cl[l.credit_note_id] || []).push(l); });
    Object.keys(cns).forEach(function (k) { var c = cns[k], i = inv[c.invoice_id]; if (cl[k] && cl[k].length) cl[k].forEach(function (l) { add(keyOfInv(i), -dtNum_(l.taxable_value), l.item_id); }); else spread(i, -dtNum_(c.taxable_value)); });
  } else {
    var byNo = {}, oi = {}, from = {}; Object.keys(inv).forEach(function (k) { byNo[inv[k].invoice_no] = inv[k]; });
    Store.find('fin.open_item', function (x) { return x.company_id === user.companyId && x.kind === 'invoice' && x.side === 'receivable' && byNo[x.document_no]; }).forEach(function (x) { oi[x.id] = byNo[x.document_no]; });
    Store.find('fin.open_item', function (x) { return x.kind === 'receipt'; }).forEach(function (x) { from[x.id] = true; });
    Store.find('fin.allocation', function (a) { return oi[a.to_open_item_id] && from[a.from_open_item_id] && inM(a.allocated_on) && !a.deleted_at; }).forEach(function (a) { var i = oi[a.to_open_item_id]; if (dtNum_(i.grand_total)) spread(i, dtNum_(a.amount) * dtNum_(i.taxable_value) / dtNum_(i.grand_total)); });
  }
  Object.keys(out).forEach(function (k) { var o = out[k]; o.rest = Ledger.r2(o.rest); o.itemBase = Ledger.r2(o.itemBase); o.itemAmt = Ledger.r2(o.itemAmt); });
  return out;
}
/** The amount of one person or agent on a plan: the slabs on the rest, plus the item rates. */
function dtComOf_(b, x) { b = b || { rest: 0, itemBase: 0, itemAmt: 0 }; return { base: Ledger.r2(b.rest + b.itemBase), itemBase: b.itemBase, itemAmt: b.itemAmt, amount: Ledger.r2(dtComAmount_(b.rest, dtComSlabs_(x), x.slab_way) + b.itemAmt) }; }
/**
 * After a month with agents is approved: each agent's commission becomes a draft expense bill to the agent (ledger Sales commission,
 * SAC 996111, GST 18 % when the agent has a GSTIN, the agent's TDS code), for Accounts to check and post as any expense bill.
 */
function dtComAgentBills_(r, user) {
  var made = [], errs = [], gst = typeof dtGstCodeAt_ === 'function' ? dtGstCodeAt_(18) : null;
  Store.find('sales.commission_line', function (l) { return l.commission_run_id === r.id && l.agent_party_id && !l.voucher_id; }).forEach(function (l) {
    var t = Ledger.r2(dtNum_(l.amount) + dtNum_(l.adjust)); if (t <= 0) return;
    var pt = dtParty_(l.agent_party_id), v = dtVendorByParty_(l.agent_party_id) || {};
    try {
      var vo = apiVoucherSave_({ kind: 'expense_bill', voucher_date: dtYmd_(dtDay_()), narration: 'Commission ' + r.period + ' to ' + pt.name + ' on sales to its customers', party_id: l.agent_party_id,
        vendor_bill_no: 'COM/' + r.period, vendor_bill_date: dtYmd_(dtDay_()), tds_tax_code_id: v.tds_tax_code_id || '',
        lines: [{ ledger_id: Ledger.setting(user, 'ledger.commission'), amount: t, tax_code_id: pt.gstin && gst ? gst.id : '', hsn_sac: '996111', narration: 'Commission ' + r.period }] }, user);
      var id = (vo && (vo.voucher || vo).id) || '';
      if (id) Tx.run('commission_agent_bill', user, function (tx) { tx.update('sales.commission_line', l.id, { voucher_id: id }); });
      made.push(pt.name);
    } catch (e) { errs.push(pt.name + ': ' + (e.errors && e.errors[0] ? e.errors[0].message : e.message)); }
  });
  return { made: made, errors: errs };
}
