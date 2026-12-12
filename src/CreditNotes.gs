/**
 * Drop 6: credit notes and sales returns.
 * Sales raises a credit note against an issued bill: goods coming back, a rate difference or discount after the bill, short supply,
 * a quality complaint. Goods coming back are counted in by the store first (quantity and condition); only what came back is credited.
 * Someone in Accounts other than the person who raised it posts it: sales returns and output GST are debited, the customer is credited,
 * good returned goods go back to stock at the cost they left at, and the credit is set against the bill (then other open bills,
 * then the customer's next bill). Output GST is reduced only within the GST time limit (30 November after the bill's year, s.34).
 */
var CREDIT_ACTIONS = {
  'credit.list': { fn: function (p, u) { return apiCreditList_(p, u); }, any: ['sales.credit_note.view', 'sales.credit_note.receive'] },
  'credit.sources': { fn: function (p, u) { return apiCreditSources_(p, u); }, p: 'sales.credit_note.create' },
  'credit.save': { fn: function (p, u) { return apiCreditSave_(p, u); }, p: 'sales.credit_note.create' },
  'credit.get': { fn: function (p, u) { return apiCreditGet_(p, u); }, any: ['sales.credit_note.view', 'sales.credit_note.receive'] },
  'credit.receive': { fn: function (p, u) { return apiCreditReceive_(p, u); }, p: 'sales.credit_note.receive' },
  'credit.awaited': { fn: function (p, u) { return apiCreditAwaited_(p, u); }, p: 'sales.credit_note.receive' },
  'credit.post': { fn: function (p, u) { return apiCreditPost_(p, u); }, p: 'sales.credit_note.post' },
  'credit.cancel': { fn: function (p, u) { return apiCreditCancel_(p, u); }, any: ['sales.credit_note.edit', 'sales.credit_note.post'] }
};

function dtCreditLines_(id) { return Store.find('sales.credit_note_line', function (l) { return l.credit_note_id === id; }).map(function (l) { return Object.assign({}, l); }).sort(function (a, b) { return a.line_no - b.line_no; }); }

/** The last day output GST can be reduced for a bill of this date: 30 November after its financial year (GST s.34(2)). */
function dtCreditGstDeadline_(invoiceDate) {
  var d = new Date(invoiceDate), fyEnd = d.getMonth() >= 3 ? d.getFullYear() + 1 : d.getFullYear();
  return new Date(fyEnd, 10, 30);
}

/** Quantity of a bill line already credited by other notes (not cancelled); price-only notes reduce no quantity. */
function dtCreditedQty_(invoiceLineId, exceptId) {
  var live = {}; Store.find('sales.credit_note', function (c) { return c.status !== 'cancelled' && c.id !== exceptId && ['rate_difference', 'discount'].indexOf(c.reason_kind) < 0; }).forEach(function (c) { live[c.id] = true; });
  return Store.find('sales.credit_note_line', function (l) { return l.invoice_line_id === invoiceLineId && live[l.credit_note_id]; }).reduce(function (s, l) { return s + dtNum_(l.qty); }, 0);
}

function apiCreditList_(p, user) {
  return Store.find('sales.credit_note', function (c) { return c.company_id === user.companyId && (!p.status || c.status === p.status); }).map(function (c) {
    var inv = Store.get('sales.invoice', c.invoice_id) || {};
    return { id: c.id, no: c.credit_no, date: c.credit_date, customer: dtParty_(c.customer_party_id).name, kind: c.reason_kind, bill: inv.invoice_no || '', total: dtNum_(c.total_value), status: c.status, goods: c.goods_status };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

/** Customers with bills, and for one customer the bills with what can still be credited. */
function apiCreditSources_(p, user) {
  var cust = {}; Store.find('sales.invoice', function (i) { return i.status === 'issued'; }).forEach(function (i) { cust[i.customer_party_id] = dtParty_(i.customer_party_id).name; });
  var out = { customers: Object.keys(cust).map(function (k) { return { id: k, name: cust[k] }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    kinds: dtChoices_('sales.credit_note', 'reason_kind'), stockOn: user.modules.X1 !== false };
  if (!p.partyId) return out;
  out.bills = Store.find('sales.invoice', function (i) { return i.customer_party_id === p.partyId && i.status === 'issued'; }).sort(function (a, b) { return new Date(b.invoice_date) - new Date(a.invoice_date); }).slice(0, 60).map(function (i) {
    var dl = dtCreditGstDeadline_(i.invoice_date);
    return { id: i.id, no: i.invoice_no, date: i.invoice_date, total: dtNum_(i.grand_total), gstOk: dtDay_() <= dl, gstBy: dl,
      lines: Store.find('sales.invoice_line', function (l) { return l.invoice_id === i.id; }).sort(function (a, b) { return a.line_no - b.line_no; }).map(function (l) {
        var it = Store.get('mdm.item', l.item_id) || {}, left = dtNum_(l.qty) - dtCreditedQty_(l.id);
        return { id: l.id, item: l.description || it.name, qty: Math.max(0, left), rate: dtR4_(dtNum_(l.taxable_value) / (dtNum_(l.qty) || 1)), gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate), stocked: dtBool_(it.is_stocked) };
      }).filter(function (l) { return l.qty > 0; }) };
  }).filter(function (b) { return b.lines.length; });
  return out;
}

/** Work out a note's lines and totals from the bill. */
function dtCreditCalc_(inv, lines, reduce) {
  var intra = inv.place_of_supply === (Store.get('mdm.branch', inv.branch_id) || {}).state_code, zero = dtBool_(inv.export_under_lut);
  var sum = { taxable: 0, tax: 0 };
  lines.forEach(function (x) {
    x.taxable = Ledger.r2(x.q * x.r);
    x.g = reduce && !zero ? dtGst_(x.taxable, dtTaxCode_(x.il.tax_code_id), intra, false) : { cgst: 0, sgst: 0, igst: 0, cess: 0 };
    sum.taxable += x.taxable; sum.tax += x.g.cgst + x.g.sgst + x.g.igst + (x.g.cess || 0);
  });
  sum.taxable = Ledger.r2(sum.taxable); sum.tax = Ledger.r2(sum.tax); sum.total = Ledger.r2(sum.taxable + sum.tax);
  return sum;
}

function apiCreditSave_(p, user) {
  var errs = [], old = p.id ? Store.get('sales.credit_note', p.id) : null;
  if (old && old.status !== 'draft') throw new DtError('invalid', 'Only a draft can be changed');
  var inv = Store.get('sales.invoice', p.invoice_id);
  if (!inv || inv.status !== 'issued') errs.push({ field: 'invoice_id', message: 'Pick the bill this reduces' });
  var kinds = dtChoices_('sales.credit_note', 'reason_kind');
  if (kinds.indexOf(p.reason_kind) < 0) errs.push({ field: 'reason_kind', message: 'msg.required' });
  if (!String(p.note || '').trim()) errs.push({ field: 'note', message: 'Say why' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var ils = {}; Store.find('sales.invoice_line', function (l) { return l.invoice_id === inv.id; }).forEach(function (l) { ils[l.id] = l; });
  var priceOnly = ['rate_difference', 'discount'].indexOf(p.reason_kind) >= 0, stockOn = user.modules.X1 !== false;
  var lines = (p.lines || []).map(function (x, i) {
    var il = ils[x.invoiceLineId], q = dtNum_(x.qty); if (!il || q <= 0) return null;
    var it = Store.get('mdm.item', il.item_id) || {}, left = dtNum_(il.qty) - dtCreditedQty_(il.id, old && old.id), billRate = dtR4_(dtNum_(il.taxable_value) / (dtNum_(il.qty) || 1));
    var r = x.rate === '' || x.rate == null ? (priceOnly ? 0 : billRate) : dtNum_(x.rate);
    if (!priceOnly && q > left + 1e-9) errs.push({ field: 'qty_' + i, message: (il.description || it.name) + ': only ' + left + ' billed and not yet credited' });
    if (priceOnly && q > dtNum_(il.qty) + 1e-9) errs.push({ field: 'qty_' + i, message: (il.description || it.name) + ': only ' + dtNum_(il.qty) + ' on the bill' });
    if (!(r > 0)) errs.push({ field: 'rate_' + i, message: (il.description || it.name) + ': enter ' + (priceOnly ? 'the reduction per unit' : 'the rate') });
    if (r > billRate + 0.005) errs.push({ field: 'rate_' + i, message: (il.description || it.name) + ': more than the billed rate ₹' + billRate });
    var back = p.reason_kind === 'goods_return' && stockOn && dtBool_(it.is_stocked) && !!inv.sales_order_id;   // Drop 22: a direct bill moved no stock, so nothing comes back into it
    return { il: il, it: it, q: q, r: r, back: back };
  }).filter(Boolean);
  if (!lines.length) errs.push({ field: 'lines', message: 'Enter at least one line' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var deadline = dtCreditGstDeadline_(inv.invoice_date), late = dtDay_(p.credit_date) > deadline, reduce = !late && p.reduce_gst !== false;
  var sum = dtCreditCalc_(inv, lines, reduce), date = dtDay_(p.credit_date), res = {};
  Tx.run('credit_save', user, function (tx) {
    var head = { credit_date: date, customer_party_id: inv.customer_party_id, invoice_id: inv.id, reason_kind: p.reason_kind, place_of_supply: inv.place_of_supply, reduce_gst: reduce,
      taxable_value: sum.taxable, tax_total: sum.tax, total_value: sum.total, note: String(p.note).trim(), goods_status: lines.some(function (x) { return x.back; }) ? 'awaited' : 'not_needed', status: 'draft' };
    var c;
    if (old) { tx.update('sales.credit_note', old.id, head, p.version); c = Object.assign({}, old, head); dtCreditLines_(old.id).forEach(function (l) { tx.update('sales.credit_note_line', l.id, { deleted_at: new Date() }); }); }
    else { head.credit_no = Numbers.next(tx, user, 'credit_note', date); c = tx.insert('sales.credit_note', head); if (typeof dtIcNoteTaken_ === 'function') { var icn = dtIcNoteTaken_(tx, user, c.id); if (icn) { tx.update('sales.credit_note', c.id, { ic_note_id: icn }); c.ic_note_id = icn; } } }
    lines.forEach(function (x, i) {
      tx.insert('sales.credit_note_line', { credit_note_id: c.id, line_no: i + 1, invoice_line_id: x.il.id, item_id: x.it.id, qty: x.q, rate: x.r, taxable_value: x.taxable, tax_code_id: x.il.tax_code_id,
        cgst: x.g.cgst, sgst: x.g.sgst, igst: x.g.igst, cess: x.g.cess || 0, return_stock: x.back, qty_received: '', condition: '', location_id: '' });
    });
    if (head.goods_status === 'awaited') dtUsersWith_(user, 'sales.credit_note.receive').forEach(function (u) { dtNotify_(tx, u.id, 'Goods coming back from ' + dtParty_(inv.customer_party_id).name + ' (' + c.credit_no + '): count them in', 'credit_notes'); });
    res.id = c.id; res.late = late;
  });
  var out = apiCreditGet_({ id: res.id }, user);
  if (res.late) out.warning = 'The GST time limit for this bill passed on ' + Utilities.formatDate(deadline, 'Asia/Kolkata', 'dd-MM-yyyy') + ': the note reduces the value only, not output GST';
  return out;
}

/** Goods expected back, for the store. */
function apiCreditAwaited_(p, user) {
  return Store.find('sales.credit_note', function (c) { return c.status === 'draft' && c.goods_status === 'awaited'; }).map(function (c) { return apiCreditGet_({ id: c.id }, user); });
}

/** The store counts the goods in: what came back and in what condition. Only that quantity is credited. */
function apiCreditReceive_(p, user) {
  var c = Store.get('sales.credit_note', p.id); if (!c) throw new DtError('not_found', 'Not found');
  if (c.status !== 'draft' || c.goods_status !== 'awaited') throw new DtError('invalid', 'Nothing is awaited on this note');
  var inv = Store.get('sales.invoice', c.invoice_id), lines = dtCreditLines_(c.id).filter(function (l) { return !l.deleted_at; }), errs = [];
  var got = {}; (p.lines || []).forEach(function (x) { got[x.lineId] = x; });
  // Drop 7: returned goods may be held in quarantine until someone decides what happens to them
  var mode = String(Config.setting(user.companyId, 'returns.disposition', 'restock'));
  var holdOf = function (x) { return mode === 'quarantine' || (mode === 'choose' && !(x.hold === 'store' && user.can('sales.credit_note.dispose'))); };
  var calc = lines.map(function (l, i) {
    var x = got[l.id] || {}, q = l.return_stock && dtBool_(l.return_stock) ? dtNum_(x.qty) : dtNum_(l.qty);
    if (dtBool_(l.return_stock)) {
      if (q < 0 || q > dtNum_(l.qty) + 1e-9) errs.push({ field: 'qty_' + i, message: 'Up to ' + dtNum_(l.qty) });
      x.quarantine = q > 0 && holdOf(x);
      if (q > 0 && !x.location_id && !x.quarantine) errs.push({ field: 'location_' + i, message: 'Pick the store' });
      if (q > 0 && ['good', 'damaged'].indexOf(x.condition) < 0) errs.push({ field: 'condition_' + i, message: 'Good or damaged?' });
    }
    return { l: l, x: x, q: q, il: Store.get('sales.invoice_line', l.invoice_line_id), r: dtNum_(l.rate) };
  });
  if (!calc.some(function (z) { return z.q > 0; })) errs.push({ field: 'lines', message: 'Nothing came back: cancel the note instead' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var sum = dtCreditCalc_(inv, calc, dtBool_(c.reduce_gst));
  Tx.run('credit_receive', user, function (tx) {
    var qv = 0, qloc = null, date = dtDay_();
    calc.forEach(function (z) {
      var ch = { qty: z.q, taxable_value: z.taxable, cgst: z.g.cgst, sgst: z.g.sgst, igst: z.g.igst, cess: z.g.cess || 0 };
      if (dtBool_(z.l.return_stock)) Object.assign(ch, { qty_received: z.q, condition: z.q > 0 ? z.x.condition : '', location_id: z.q > 0 ? z.x.location_id : '', disposition_status: 'not_needed', qty_decided: 0, lot_id: z.q > 0 ? dtReturnLot_(z.il, z.x.lot_id) : '' });
      if (z.x.quarantine) {   // into quarantine now, at the cost the goods left at: they count in stock value but cannot be sold or issued
        qloc = qloc || dtSpecialLoc_(tx, user, 'quarantine');
        var unit = dtReturnCost_(z.il, ''), qlot = dtReturnLot_(z.il, z.x.lot_id);   // Drop 9.2: back into the batch that went out
        var mv = Stock.move(tx, user, [{ movement_type: 'sales_return', date: date, item_id: z.l.item_id, location_id: qloc.id, lot_id: qlot, qty_in: z.q * dtLineF_(z.il), unit_cost: unit, source_table: 'sales.credit_note', source_id: c.id }])[0];
        Object.assign(ch, { location_id: qloc.id, stock_ledger_id: mv.id, disposition_status: 'pending', lot_id: qlot });
        qv = Ledger.r2(qv + dtNum_(mv.value));
      }
      tx.update('sales.credit_note_line', z.l.id, ch);
    });
    if (qv > 0) Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'sales.credit_note_line', sourceId: c.id, module: 'X1', narration: 'Goods returned on ' + c.credit_no + ' held in quarantine',
      lines: [{ ledger_id: Ledger.setting(user, 'ledger.stock'), debit: qv }, { ledger_id: Ledger.setting(user, 'ledger.cogs'), credit: qv }] });
    if (qloc) dtUsersWith_(user, 'sales.credit_note.dispose').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Goods returned on ' + c.credit_no + ' are in quarantine: decide what happens to them', 'dispose'); });
    tx.update('sales.credit_note', c.id, { goods_status: 'received', received_by: user.id, received_at: new Date(), taxable_value: sum.taxable, tax_total: sum.tax, total_value: sum.total }, p.version);
    tx.log('sales.credit_note', c.id, 'return_goods', calc.map(function (z) { return (z.il.description || '') + ' ' + z.q + (z.x.condition ? ' ' + z.x.condition : ''); }).join('; '));
    if (c.created_by !== user.id) dtNotify_(tx, c.created_by, 'Goods for ' + c.credit_no + ' counted in: Accounts can post it', 'credit_notes');
  });
  return apiCreditGet_({ id: c.id }, user);
}

function apiCreditGet_(p, user) {
  var c = Store.get('sales.credit_note', p.id); if (!c) throw new DtError('not_found', 'Not found');
  var inv = Store.get('sales.invoice', c.invoice_id) || {}, pt = dtParty_(c.customer_party_id), names = dtNames_(), addr = dtBillAddr_(pt.id) || {};
  var co = Store.get('mdm.company', c.company_id) || {}, br = Store.get('mdm.branch', c.branch_id) || {};
  return { id: c.id, version: c.version, no: c.credit_no, date: c.credit_date, status: c.status, kind: c.reason_kind, note: c.note, reduceGst: dtBool_(c.reduce_gst), goods: c.goods_status, holdMode: String(Config.setting(user.companyId, 'returns.disposition', 'restock')), canChoose: user.can('sales.credit_note.dispose'),
    bill: inv.invoice_no, billDate: inv.invoice_date, billId: inv.id, taxable: dtNum_(c.taxable_value), tax: dtNum_(c.tax_total), total: dtNum_(c.total_value),
    ic: typeof dtIcNoteInfo_ === 'function' ? dtIcNoteInfo_('credit_note', c) : null,
    raisedBy: names[c.created_by], receivedBy: names[c.received_by], postedBy: names[c.posted_by], mine: c.created_by === user.id,
    canReceive: c.status === 'draft' && c.goods_status === 'awaited' && user.can('sales.credit_note.receive'),
    canPost: c.status === 'draft' && c.goods_status !== 'awaited' && user.can('sales.credit_note.post') && c.created_by !== user.id,
    canCancel: c.status === 'draft' && (user.can('sales.credit_note.edit') || user.can('sales.credit_note.post')) && !dtCreditLines_(c.id).some(function (l) { return !l.deleted_at && l.stock_ledger_id; }),   // Drop 17.8: not once the goods are in quarantine
    seller: { name: co.legal_name || co.name, gstin: br.gstin || '', addr: [br.address_line1 || co.address_line1, br.city || co.city].filter(Boolean).join(', ') },
    buyer: { name: pt.legal_name || pt.name, gstin: inv.billing_gstin || pt.gstin || '', addr: [addr.address_line1, addr.city, addr.pin_code].filter(Boolean).join(', ') },
    locations: c.goods_status === 'awaited' ? Store.find('mdm.location', function (l) { return dtBool_(l.holds_stock) && l.location_type !== 'job_worker'; }).map(function (l) { return { id: l.id, name: l.name }; }) : [],
    lines: dtCreditLines_(c.id).filter(function (l) { return !l.deleted_at; }).map(function (l) {
      var il = Store.get('sales.invoice_line', l.invoice_line_id) || {};
      return { id: l.id, item: il.description, hsn: il.hsn_sac, qty: dtNum_(l.qty), rate: dtNum_(l.rate), taxable: dtNum_(l.taxable_value), tax: Ledger.r2(dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.igst) + dtNum_(l.cess)),
        gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate), back: dtBool_(l.return_stock), received: l.qty_received === '' ? null : dtNum_(l.qty_received), condition: l.condition, disposition: l.disposition_status || '', decided: dtNum_(l.qty_decided), location: l.location_id ? (Store.get('mdm.location', l.location_id) || {}).name : '' };
    }) };
}

/** The unit cost the goods left at: from the dispatch of this bill's order line, else today's average. */
function dtReturnCost_(il, locId) {
  var dl = il.so_line_id ? Store.find('sales.delivery_line', function (d) { return d.so_line_id === il.so_line_id && d.stock_ledger_id; })[0] : null;
  var mv = dl ? Store.get('purchase.stock_ledger', dl.stock_ledger_id) : null;
  if (mv && dtNum_(mv.qty_out)) return Math.abs(dtNum_(mv.value)) / dtNum_(mv.qty_out);
  var bal = Store.find('purchase.stock_balance', function (b) { return b.item_id === il.item_id && (!locId || b.location_id === locId); });
  var q = bal.reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0), v = bal.reduce(function (s, b) { return s + dtNum_(b.value); }, 0);
  return q > 0 ? v / q : dtNum_((Store.get('mdm.item', il.item_id) || {}).standard_cost);
}

function apiCreditPost_(p, user) {
  var c = Store.get('sales.credit_note', p.id); if (!c) throw new DtError('not_found', 'Not found');
  if (c.status !== 'draft') throw new DtError('invalid', 'This credit note is ' + dtWordOf_(c.status));
  if (c.goods_status === 'awaited') throw new DtError('invalid', 'The goods are not counted in yet');
  if (c.created_by === user.id) throw new DtError('sod', 'You raised this credit note, so someone else in Accounts must post it');
  var inv = Store.get('sales.invoice', c.invoice_id), pt = dtParty_(c.customer_party_id), cust = dtCustomerByParty_(pt.id) || {};
  var lines = dtCreditLines_(c.id).filter(function (l) { return !l.deleted_at && dtNum_(l.qty) > 0; }), date = dtDay_(c.credit_date), res = {};
  Tx.run('credit_post', user, function (tx) {
    var total = dtNum_(c.total_value), taxable = dtNum_(c.taxable_value);
    var jl = [{ ledger_id: Ledger.setting(user, 'ledger.sales_returns'), debit: taxable }];
    var byRate = {};
    lines.forEach(function (l) {
      var k = l.tax_code_id, b = byRate[k] = byRate[k] || { taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, hsn: (Store.get('sales.invoice_line', l.invoice_line_id) || {}).hsn_sac };
      b.taxable = Ledger.r2(b.taxable + dtNum_(l.taxable_value)); ['cgst', 'sgst', 'igst', 'cess'].forEach(function (x) { b[x] = Ledger.r2(b[x] + dtNum_(l[x])); });
    });
    Object.keys(byRate).forEach(function (k) {
      var b = byRate[k], tc = dtTaxCode_(k);
      [['cgst', 'ledger.cgst_output', dtNum_(tc.gst_rate) / 2], ['sgst', 'ledger.sgst_output', dtNum_(tc.gst_rate) / 2], ['igst', 'ledger.igst_output', dtNum_(tc.gst_rate)], ['cess', 'ledger.cess_output', dtNum_(tc.cess_rate)]].forEach(function (x) {
        if (!b[x[0]]) return;
        jl.push({ ledger_id: Ledger.setting(user, x[1]), debit: b[x[0]], tax: { tax_code_id: k, component: x[0], direction: 'output', taxable_value: b.taxable, rate: x[2], place_of_supply: c.place_of_supply, party_gstin: pt.gstin || '', hsn_sac: b.hsn } });
      });
    });
    jl.push({ ledger_id: cust.receivable_ledger_id || Ledger.setting(user, 'ledger.receivable_control'), credit: total, party_id: pt.id, _recv: true });
    // good goods back to stock at the cost they left at
    var back = 0;
    lines.filter(function (l) { return dtBool_(l.return_stock) && l.condition === 'good' && dtNum_(l.qty_received) > 0 && !l.stock_ledger_id; }).forEach(function (l) {
      var il = Store.get('sales.invoice_line', l.invoice_line_id), unit = dtReturnCost_(il, l.location_id);
      var mv = Stock.move(tx, user, [{ movement_type: 'sales_return', date: date, item_id: l.item_id, location_id: l.location_id, lot_id: l.lot_id || dtReturnLot_(il, ''), qty_in: dtNum_(l.qty_received) * dtLineF_(il), unit_cost: unit, source_table: 'sales.credit_note', source_id: c.id }])[0];
      tx.update('sales.credit_note_line', l.id, { stock_ledger_id: mv.id });
      back = Ledger.r2(back + dtNum_(mv.value));
    });
    if (back > 0) { jl.push({ ledger_id: Ledger.setting(user, 'ledger.stock'), debit: back, line_narration: 'Goods back in stock' }); jl.push({ ledger_id: Ledger.setting(user, 'ledger.cogs'), credit: back }); }
    var je = Ledger.post(tx, user, { voucherType: 'credit_note', date: date, documentDate: date, sourceTable: 'sales.credit_note', sourceId: c.id, module: 'C3', narration: 'Credit note ' + c.credit_no + ' · ' + pt.name + ' · bill ' + inv.invoice_no, lines: jl });
    var oi = tx.insert('fin.open_item', { party_id: pt.id, side: 'receivable', kind: 'credit_note', journal_line_id: je._lines.filter(function (l) { return l._recv; })[0]._line.id, document_no: c.credit_no,
      document_date: date, due_date: date, amount: -total, balance: -total, status: 'open' });
    res.setOff = dtSetOffReceivable_(tx, user, pt.id, oi, total, inv.invoice_no, date);
    tx.update('sales.credit_note', c.id, { status: 'posted', journal_entry_id: je.id, posted_by: user.id, posted_at: new Date() }, p.version);
    if (typeof dtIcNoteOut_ === 'function') dtIcNoteOut_(tx, user, 'credit_note', c, lines);   // Drop 8.6.5
    tx.log('sales.credit_note', c.id, 'post', c.credit_no + ' ₹' + total);
    if (c.created_by !== user.id) dtNotify_(tx, c.created_by, 'Credit note ' + c.credit_no + ' posted for ' + pt.name, 'credit_notes');
  });
  return apiCreditGet_({ id: c.id }, user);
}

function apiCreditCancel_(p, user) {
  var c = Store.get('sales.credit_note', p.id); if (!c) throw new DtError('not_found', 'Not found');
  if (c.status !== 'draft') throw new DtError('invalid', 'A posted credit note is reversed by a journal, not cancelled');
  if (dtCreditLines_(c.id).some(function (l) { return !l.deleted_at && l.stock_ledger_id; })) throw new DtError('invalid', 'The goods are already in quarantine: post the note instead');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  Tx.run('credit_cancel', user, function (tx) { tx.update('sales.credit_note', c.id, { status: 'cancelled' }, p.version); tx.log('sales.credit_note', c.id, 'cancel', p.reason); if (typeof dtIcNoteBack_ === 'function') dtIcNoteBack_(tx, c); });
  return apiCreditGet_({ id: c.id }, user);
}
