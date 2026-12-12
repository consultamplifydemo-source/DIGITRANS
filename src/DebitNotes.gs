/**
 * Drop 5.3: debit notes to vendors.
 * Purchase or Accounts raises a debit note against a posted bill: for a quality claim, goods sent back from stock, a rate difference
 * or short supply. Someone else in Accounts posts it: the vendor's account is debited, the goods leave stock at their cost (when sent back),
 * input GST is reduced when the vendor's GST credit note is expected, and the note is set against the bill (then other open bills).
 * A claim settled by a debit note closes with it.
 */
var DEBIT_ACTIONS = {
  'debit.list': { fn: function (p, u) { return apiDebitList_(p, u); }, p: 'purchase.debit_note.view' },
  'debit.sources': { fn: function (p, u) { return apiDebitSources_(p, u); }, p: 'purchase.debit_note.create' },
  'debit.save': { fn: function (p, u) { return apiDebitSave_(p, u); }, p: 'purchase.debit_note.create' },
  'debit.fromClaim': { fn: function (p, u) { return apiDebitFromClaim_(p, u); }, p: 'purchase.debit_note.create' },
  'debit.get': { fn: function (p, u) { return apiDebitGet_(p, u); }, p: 'purchase.debit_note.view' },
  'debit.post': { fn: function (p, u) { return apiDebitPost_(p, u); }, p: 'purchase.debit_note.post' },
  'debit.cancel': { fn: function (p, u) { return apiDebitCancel_(p, u); }, any: ['purchase.debit_note.edit', 'purchase.debit_note.post'] }
};

function dtDebitLines_(id) { return Store.find('purchase.debit_note_line', function (l) { return l.debit_note_id === id; }).sort(function (a, b) { return a.line_no - b.line_no; }); }

/** Quantity of a bill line already taken back by other debit notes (not cancelled); a rate difference takes back no quantity (Drop 8.6.5, as credit notes). */
function dtDebitedQty_(billId, poLineId, exceptId) {
  var notes = {}; Store.find('purchase.debit_note', function (d) { return d.supplier_bill_id === billId && d.status !== 'cancelled' && d.id !== exceptId && d.reason_kind !== 'rate_difference'; }).forEach(function (d) { notes[d.id] = true; });
  return Store.find('purchase.debit_note_line', function (l) { return notes[l.debit_note_id] && l.po_line_id === poLineId; }).reduce(function (s, l) { return s + dtNum_(l.qty); }, 0);
}

function apiDebitList_(p, user) {
  var rows = Store.find('purchase.debit_note', function (d) { return d.company_id === user.companyId && (!p.status || d.status === p.status); });
  return rows.map(function (d) {
    var b = d.supplier_bill_id ? Store.get('purchase.supplier_bill', d.supplier_bill_id) : null;
    return { id: d.id, no: d.debit_no, date: d.debit_date, vendor: dtParty_(d.vendor_party_id).name, kind: d.reason_kind, bill: b ? b.vendor_bill_no : '', total: dtNum_(d.total_value), status: d.status, mine: d.created_by === user.id };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

/** What a debit note can be raised against: the vendor's posted bills (line by line), open claims, and stores. */
function apiDebitSources_(p, user) {
  var items = dtItemsById_();
  var vendors = Store.find('purchase.supplier_bill', function (b) { return b.status === 'posted'; }).reduce(function (m, b) { m[b.vendor_party_id] = dtParty_(b.vendor_party_id).name; return m; }, {});
  var out = { vendors: Object.keys(vendors).map(function (id) { return { id: id, name: vendors[id] }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    kinds: dtChoices_('purchase.debit_note', 'reason_kind'), stockOn: user.modules.X1 !== false,
    locations: Store.find('mdm.location', function (l) { return dtBool_(l.holds_stock) && l.location_type !== 'job_worker'; }).map(function (l) { return { id: l.id, name: l.name }; }) };
  if (!p.partyId) return out;
  out.bills = Store.find('purchase.supplier_bill', function (b) { return b.vendor_party_id === p.partyId && b.status === 'posted'; }).sort(function (a, b) { return new Date(b.vendor_bill_date) - new Date(a.vendor_bill_date); }).slice(0, 50).map(function (b) {
    return { id: b.id, no: b.vendor_bill_no + ' (' + b.bill_no + ')', date: b.vendor_bill_date, total: dtNum_(b.total_value),
      lines: Store.find('purchase.bill_line', function (l) { return l.supplier_bill_id === b.id; }).map(function (l) {
        var it = items[l.item_id] || {}, left = Math.max(0, dtNum_(l.qty) - dtDebitedQty_(b.id, l.po_line_id));
        return { poLineId: l.po_line_id, itemId: l.item_id, item: it.name, qty: left, rate: dtNum_(l.rate), taxCodeId: l.tax_code_id, gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate), stocked: dtBool_(it.is_stocked), serial: Stock.serial(it) };
      }).filter(function (l) { return l.qty > 0; }) };
  }).filter(function (b) { return b.lines.length; });
  out.claims = Store.find('purchase.quality_claim', function (c) { return c.vendor_party_id === p.partyId && (c.status === 'open' || c.status === 'sent'); }).map(function (c) { return { id: c.id, no: c.claim_no, amount: dtNum_(c.amount), qty: dtNum_(c.qty), billId: c.supplier_bill_id || '' }; });
  return out;
}

function dtChoices_(table, col) { return (Config.table(table).cols.filter(function (x) { return x.n === col; })[0] || { ch: '' }).ch.split(',').filter(String); }

/** Save a draft debit note. Lines come from one bill; quantities can't exceed what was billed and not already debited. */
function apiDebitSave_(p, user) {
  var errs = [], old = p.id ? Store.get('purchase.debit_note', p.id) : null;
  if (old && old.status !== 'draft') throw new DtError('invalid', 'Only a draft can be changed');
  var b = Store.get('purchase.supplier_bill', p.supplier_bill_id);
  if (!b || b.status !== 'posted') errs.push({ field: 'supplier_bill_id', message: 'Pick the posted bill this reduces' });
  if (dtChoices_('purchase.debit_note', 'reason_kind').indexOf(p.reason_kind) < 0) errs.push({ field: 'reason_kind', message: 'msg.required' });
  if (!String(p.note || '').trim()) errs.push({ field: 'note', message: 'Say why' });
  var claim = p.quality_claim_id ? Store.get('purchase.quality_claim', p.quality_claim_id) : null;
  if (p.quality_claim_id && (!claim || ['open', 'sent'].indexOf(claim.status) < 0)) errs.push({ field: 'quality_claim_id', message: 'That claim is not open' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var bl = {}; Store.find('purchase.bill_line', function (l) { return l.supplier_bill_id === b.id; }).forEach(function (l) { bl[l.po_line_id] = l; });
  var items = dtItemsById_(), stockOn = user.modules.X1 !== false;
  var lines = dtList_(p.lines, 'lines').map(function (x, i) {
    var l = bl[x.poLineId], q = dtNum_(x.qty), r = x.rate === '' || x.rate == null ? (l ? dtNum_(l.rate) : 0) : dtNum_(x.rate);
    if (!l || q <= 0) return null;
    var it = items[l.item_id] || {}, left = dtNum_(l.qty) - dtDebitedQty_(b.id, l.po_line_id, old && old.id);
    if (q > left + 1e-9) errs.push({ field: 'qty_' + i, message: it.name + ': only ' + left + ' billed and not yet debited' });
    if (!(r > 0)) errs.push({ field: 'rate_' + i, message: it.name + ': enter the rate' });
    var ret = !!x.return_stock && stockOn && dtBool_(it.is_stocked);
    if (ret && !x.location_id) errs.push({ field: 'location_' + i, message: it.name + ': pick the store the goods leave from' });
    // Drop 9.2: the batch going back: the one named, else one received on this order line that is still held there
    var lotId = '';
    if (ret && Stock.tracked(it)) {
      if (x.lot_id) { var lt = Store.get('purchase.stock_lot', x.lot_id); if (!lt || lt.item_id !== it.id) errs.push({ field: 'lot_' + i, message: it.name + ': not a batch of this item' }); else lotId = lt.id; }
      else lotId = dtLotHolding_(it.id, x.location_id, q * dtLineF_(Store.get('purchase.po_line', l.po_line_id)), Store.find('purchase.grn_line', function (g) { return g.po_line_id === l.po_line_id && g.lot_id; }).map(function (g) { return g.lot_id; }).reverse());
    }
    var lotIds = [];   // Drop 19.24: an item kept by serial number: the pieces going back, when named
    if (ret && Stock.serial(it) && String(x.serials || '').trim()) {
      var nos = String(x.serials).toUpperCase().split(/[\s,;]+/).filter(Boolean), want = q * dtLineF_(Store.get('purchase.po_line', l.po_line_id)), here = dtInTreeFn_(x.location_id, true), seen = {};
      if (nos.length !== want) errs.push({ field: 'serials_' + i, message: it.name + ': name ' + want + ' serial number' + (want === 1 ? '' : 's') + ' (' + nos.length + ' given)' });
      nos.forEach(function (no) {
        if (seen[no]) { errs.push({ field: 'serials_' + i, message: no + ' is there twice' }); return; } seen[no] = true;
        var lt = Store.find('purchase.stock_lot', function (z) { return z.item_id === it.id && String(z.lot_no).toUpperCase() === no && !z.deleted_at; })[0];
        var held = lt && Store.find('purchase.stock_balance', function (b) { return b.lot_id === lt.id && dtNum_(b.on_hand) > 0 && here(b); }).length;
        if (!held) errs.push({ field: 'serials_' + i, message: it.name + ' ' + no + ' is not in that store' }); else lotIds.push(lt.id);
      });
    }
    return { l: l, it: it, q: q, r: r, ret: ret, loc: ret ? x.location_id : '', lot: lotId, lots: lotIds };
  }).filter(Boolean);
  if (!lines.length) errs.push({ field: 'lines', message: 'Enter at least one line' });
  if (p.reason_kind === 'goods_return' && !lines.some(function (x) { return x.ret; })) errs.push({ field: 'lines', message: 'Goods sent back: tick the lines that leave stock' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var pt = dtParty_(b.vendor_party_id), intra = dtVendorState_(pt.id) === dtBranchState_(user) || !dtVendorState_(pt.id), rev = p.reverse_gst !== false;
  var date = dtDay_(p.debit_date), res = {};
  Tx.run('debit_save', user, function (tx) {
    var taxable = 0, tax = 0;
    lines.forEach(function (x) { x.taxable = Ledger.r2(x.q * x.r); x.g = rev ? dtGst_(x.taxable, dtTaxCode_(x.l.tax_code_id), intra, false) : { cgst: 0, sgst: 0, igst: 0, cess: 0 }; taxable += x.taxable; tax += x.g.cgst + x.g.sgst + x.g.igst; });
    var head = { debit_date: date, vendor_party_id: pt.id, reason_kind: p.reason_kind, supplier_bill_id: b.id, quality_claim_id: claim ? claim.id : '', goods_receipt_id: '',
      vendor_credit_note_no: String(p.vendor_credit_note_no || '').trim(), vendor_credit_note_date: p.vendor_credit_note_date ? dtDay_(p.vendor_credit_note_date) : '', reverse_gst: rev,
      taxable_value: Ledger.r2(taxable), tax_total: Ledger.r2(tax), total_value: Ledger.r2(taxable + (dtBool_(b.reverse_charge) ? 0 : tax)), note: String(p.note).trim(), status: 'draft' };   // Drop 19.81: no GST from the vendor on a reverse-charge bill
    var d;
    if (old) { tx.update('purchase.debit_note', old.id, head, p.version); d = Object.assign({}, old, head); dtDebitLines_(old.id).forEach(function (l) { tx.update('purchase.debit_note_line', l.id, { deleted_at: new Date() }); }); }
    else { head.debit_no = Numbers.next(tx, user, 'debit_note', date); d = tx.insert('purchase.debit_note', head); if (typeof dtIcNoteTaken_ === 'function') { var icn = dtIcNoteTaken_(tx, user, d.id); if (icn) { tx.update('purchase.debit_note', d.id, { ic_note_id: icn }); d.ic_note_id = icn; } } }
    lines.forEach(function (x, i) {
      tx.insert('purchase.debit_note_line', { debit_note_id: d.id, line_no: i + 1, item_id: x.it.id, po_line_id: x.l.po_line_id, qty: x.q, rate: x.r, taxable_value: x.taxable, tax_code_id: x.l.tax_code_id,
        cgst: x.g.cgst, sgst: x.g.sgst, igst: x.g.igst, return_stock: x.ret, location_id: x.loc, lot_id: x.lot || '', lot_ids: x.lots || [] });
    });
    res.id = d.id;
  });
  return apiDebitGet_({ id: res.id }, user);
}

/** A draft debit note from a quality claim: the claimed quantity of the claimed line, at the claim's value. */
/** The posted supplier bill (and its line) that carries a claim's goods, or null while they are not billed yet. */
function dtClaimBill_(c) {
  var gl = c.grn_line_id ? Store.get('purchase.grn_line', c.grn_line_id) : null;
  var bills = Store.find('purchase.supplier_bill', function (b) { return b.vendor_party_id === c.vendor_party_id && b.status === 'posted' && (!c.supplier_bill_id || b.id === c.supplier_bill_id); });
  var hit = null;
  bills.some(function (b) {
    var l = Store.find('purchase.bill_line', function (x) { return x.supplier_bill_id === b.id && (!gl || x.po_line_id === gl.po_line_id); })[0];
    if (l) hit = { b: b, l: l };
    return !!l;
  });
  return hit;
}
function apiDebitFromClaim_(p, user) {
  var c = Store.get('purchase.quality_claim', p.claimId); if (!c) throw new DtError('not_found', 'Not found');
  var gl = c.grn_line_id ? Store.get('purchase.grn_line', c.grn_line_id) : null, hit = dtClaimBill_(c);
  if (!hit) throw new DtError('invalid', 'The goods of this claim are not billed yet: the claim can be set off when the bill is entered');
  var qty = dtNum_(c.qty) || dtNum_(hit.l.qty), rate = dtNum_(c.amount) && qty ? Ledger.r2(dtNum_(c.amount) / qty) : dtNum_(hit.l.rate);
  return apiDebitSave_({ supplier_bill_id: hit.b.id, reason_kind: 'quality_claim', quality_claim_id: c.id, note: c.claim_no + ': ' + c.description, debit_date: new Date(),
    lines: [{ poLineId: hit.l.po_line_id, qty: qty, rate: rate }] }, user);
}

/** Drop 19.82: goods going back above the e-way limit (with GST) need an e-way bill: the number as 12 digits, or an error. */
function dtEwayNeeded_(user, value) { var lim = Number(Config.setting(user.companyId, 'gst.eway_limit', '50000')) || 0; return lim > 0 && value > lim; }
function dtEwayIn_(raw, field) { var n = String(raw || '').replace(/\D/g, ''); if (!n) return ''; if (n.length !== 12) throw new DtError('invalid', 'invalid', [{ field: field || 'eway_bill_no', message: 'An e-way bill number has 12 digits' }]); return n; }
function dtDebitGoesBack_(d) { return dtDebitLines_(d.id).some(function (l) { return !l.deleted_at && dtBool_(l.return_stock); }); }
function apiDebitGet_(p, user) {
  var d = Store.get('purchase.debit_note', p.id); if (!d) throw new DtError('not_found', 'Not found');
  var b = Store.get('purchase.supplier_bill', d.supplier_bill_id) || {}, items = dtItemsById_(), names = dtNames_(), pt = dtParty_(d.vendor_party_id), addr = dtBillAddr_(pt.id) || {};
  var co = Store.get('mdm.company', user.companyId) || {}, br = Store.get('mdm.branch', user.branchId) || {};
  var claim = d.quality_claim_id ? Store.get('purchase.quality_claim', d.quality_claim_id) : null;
  return { id: d.id, version: d.version, no: d.debit_no, date: d.debit_date, status: d.status, kind: d.reason_kind, note: d.note, reverseGst: dtBool_(d.reverse_gst),
    vendorCn: d.vendor_credit_note_no, vendorCnDate: d.vendor_credit_note_date, bill: b.vendor_bill_no ? b.vendor_bill_no + ' (' + b.bill_no + ')' : '', billDate: b.vendor_bill_date, billId: b.id,
    claim: claim ? claim.claim_no : '', taxable: dtNum_(d.taxable_value), tax: dtNum_(d.tax_total), total: dtNum_(d.total_value),
    ewayNeeded: dtDebitGoesBack_(d) && dtEwayNeeded_(user, Ledger.r2(dtNum_(d.taxable_value) + dtNum_(d.tax_total))), eway: d.eway_bill_no || '', vehicle: d.vehicle_no || '',   // Drop 19.82
    ic: typeof dtIcNoteInfo_ === 'function' ? dtIcNoteInfo_('debit_note', d) : null,
    raisedBy: names[d.created_by], postedBy: names[d.posted_by], mine: d.created_by === user.id,
    canPost: d.status === 'draft' && user.can('purchase.debit_note.post') && d.created_by !== user.id, canCancel: d.status === 'draft' && (user.can('purchase.debit_note.edit') || user.can('purchase.debit_note.post')),
    company: { name: co.legal_name || co.name, gstin: br.gstin || co.gstin || '', addr: [br.address_line1 || co.address_line1, br.city || co.city].filter(Boolean).join(', ') },
    vendor: { name: pt.legal_name || pt.name, gstin: pt.gstin || '', addr: [addr.address_line1, addr.city, addr.pin_code].filter(Boolean).join(', ') },
    lines: dtDebitLines_(d.id).filter(function (l) { return !l.deleted_at; }).map(function (l) {
      var it = items[l.item_id] || {};
      return { item: it.name, hsn: it.hsn_sac, qty: dtNum_(l.qty), rate: dtNum_(l.rate), taxable: dtNum_(l.taxable_value), gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate),
        tax: Ledger.r2(dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.igst)), back: dtBool_(l.return_stock), location: l.location_id ? (Store.get('mdm.location', l.location_id) || {}).name : '' };
    }) };
}

/** Post: vendor debited; goods back out of stock at cost; input GST reduced; set against the bill, then other open bills. */
function apiDebitPost_(p, user) {
  var d = Store.get('purchase.debit_note', p.id); if (!d) throw new DtError('not_found', 'Not found');
  if (d.status !== 'draft') throw new DtError('invalid', 'This debit note is ' + dtWordOf_(d.status));
  if (d.created_by === user.id) throw new DtError('sod', 'You raised this debit note, so someone else in Accounts must post it');
  var ewNo = dtEwayIn_(p.eway_bill_no) || d.eway_bill_no || '', veh = String(p.vehicle_no || d.vehicle_no || '').replace(/\s+/g, '').toUpperCase();   // Drop 19.82
  if (!ewNo && dtDebitGoesBack_(d) && dtEwayNeeded_(user, Ledger.r2(dtNum_(d.taxable_value) + dtNum_(d.tax_total)))) throw new DtError('invalid', 'invalid', [{ field: 'eway_bill_no', message: 'The goods going back are worth ₹' + Ledger.r2(dtNum_(d.taxable_value) + dtNum_(d.tax_total)) + ', above ₹' + Config.setting(user.companyId, 'gst.eway_limit', '50000') + ': enter the e-way bill number' }]);
  var pt = dtParty_(d.vendor_party_id), v = dtVendorByParty_(pt.id) || {}, b = Store.get('purchase.supplier_bill', d.supplier_bill_id) || {};
  var items = dtItemsById_(), lines = dtDebitLines_(d.id).filter(function (l) { return !l.deleted_at; }), date = dtDay_(d.debit_date);
  var res = {};
  Tx.run('debit_post', user, function (tx) {
    if (ewNo !== (d.eway_bill_no || '') || veh !== (d.vehicle_no || '')) tx.update('purchase.debit_note', d.id, { eway_bill_no: ewNo, vehicle_no: veh });
    var total = dtNum_(d.total_value), jl = [{ ledger_id: v.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), debit: total, party_id: pt.id, _pay: true }];
    var cr = {}, add = function (led, amt) { cr[led] = Ledger.r2((cr[led] || 0) + amt); };
    lines.forEach(function (l) {
      var it = items[l.item_id] || {}, taxable = dtNum_(l.taxable_value);
      if (dtBool_(l.return_stock)) {
        var named = dtWkJson_(l.lot_ids), mvs = Stock.move(tx, user, [Object.assign({ movement_type: 'return_out', date: date, item_id: l.item_id, location_id: l.location_id, lot_id: named.length ? '' : l.lot_id || '', qty_out: dtNum_(l.qty) * dtLineF_(Store.get('purchase.po_line', l.po_line_id)), source_table: 'purchase.debit_note', source_id: d.id }, named.length ? { lots: named.map(function (z) { return { lot_id: z, qty: 1 }; }) } : {})]), mv = Object.assign({}, mvs[0], { value: mvs.reduce(function (s, m) { return s + dtNum_(m.value); }, 0) });   // Drop 19.24: serials named; every row counted   // in the order's unit: base = × factor
        tx.update('purchase.debit_note_line', l.id, { stock_ledger_id: mv.id });
        var sv = -dtNum_(mv.value);
        add(dtStockLedger_(user, it), sv);
        if (Math.abs(taxable - sv) >= 0.005) add(Ledger.setting(user, 'ledger.price_variance'), Ledger.r2(taxable - sv));
      } else add(Ledger.setting(user, 'ledger.purchase_returns'), taxable);
      var tc = dtTaxCode_(l.tax_code_id);
      [['cgst', 'ledger.cgst_input', dtNum_(tc.gst_rate) / 2], ['sgst', 'ledger.sgst_input', dtNum_(tc.gst_rate) / 2], ['igst', 'ledger.igst_input', dtNum_(tc.gst_rate)]].forEach(function (c) {
        var amt = dtNum_(l[c[0]]); if (!amt) return;
        if (dtBool_(b.reverse_charge)) jl.push({ ledger_id: Ledger.setting(user, 'ledger.gst_rcm_payable'), debit: amt, tax: { tax_code_id: tc.id, component: c[0], direction: 'reverse_charge', taxable_value: taxable, rate: c[2], place_of_supply: b.place_of_supply || '', party_gstin: pt.gstin || '', hsn_sac: it.hsn_sac, reverse_charge: true } });   // Drop 19.81: the reverse charge owed comes back too
        jl.push({ ledger_id: Ledger.setting(user, c[1]), credit: amt, tax: { tax_code_id: tc.id, component: c[0], direction: 'input', taxable_value: taxable, rate: c[2], place_of_supply: b.place_of_supply || '', party_gstin: pt.gstin || '', hsn_sac: it.hsn_sac } });
      });
    });
    Object.keys(cr).forEach(function (k) { if (cr[k] > 0) jl.push({ ledger_id: k, credit: cr[k] }); else if (cr[k] < 0) jl.push({ ledger_id: k, debit: -cr[k] }); });
    var je = Ledger.post(tx, user, { voucherType: 'debit_note', date: date, documentDate: date, sourceTable: 'purchase.debit_note', sourceId: d.id, module: 'C4', narration: 'Debit note ' + d.debit_no + ' · ' + pt.name + (b.vendor_bill_no ? ' · bill ' + b.vendor_bill_no : ''), lines: jl });
    var oi = tx.insert('fin.open_item', { party_id: pt.id, side: 'payable', kind: 'debit_note', journal_line_id: je._lines.filter(function (l) { return l._pay; })[0]._line.id, document_no: d.debit_no,
      document_date: date, due_date: date, amount: -total, balance: -total, status: 'open' });
    var billNo = b.vendor_bill_no ? b.vendor_bill_no + ' (' + b.bill_no + ')' : '';
    res.setOff = dtSetOffCredit_(tx, pt.id, oi, total, billNo, date);
    tx.update('purchase.debit_note', d.id, { status: 'posted', journal_entry_id: je.id, posted_by: user.id, posted_at: new Date() }, p.version);
    if (typeof dtIcNoteOut_ === 'function') dtIcNoteOut_(tx, user, 'debit_note', d, lines);   // Drop 8.6.5
    tx.log('purchase.debit_note', d.id, 'post', d.debit_no + ' ₹' + total);
    if (d.quality_claim_id) {
      var c = Store.get('purchase.quality_claim', d.quality_claim_id);
      if (c && ['open', 'sent'].indexOf(c.status) >= 0) { tx.update('purchase.quality_claim', c.id, { status: 'settled', resolution: 'credit_note', resolution_note: 'Debit note ' + d.debit_no, settled_on: date }); tx.log('purchase.quality_claim', c.id, 'resolve', 'Debit note ' + d.debit_no); }
    }
    if (d.created_by !== user.id) dtNotify_(tx, d.created_by, 'Debit note ' + d.debit_no + ' posted to ' + pt.name + ' (₹' + total.toLocaleString('en-IN') + ')', 'debit_notes');
  });
  return apiDebitGet_({ id: d.id }, user);
}

/**
 * Set a vendor credit (debit note or advance) against open bills: the named bill first, then the oldest due.
 * Returns what was set off. The credit's open item keeps any balance left for later bills.
 */
function dtSetOffCredit_(tx, partyId, credit, amount, firstDocNo, date) {
  var left = Ledger.r2(amount), out = [];
  Store.find('fin.open_item', function (x) { return x.party_id === partyId && x.side === 'payable' && x.kind === 'bill' && dtNum_(x.balance) > 0.005 && (!dtIsFx_(x) || x.document_no === firstDocNo); })
    .sort(function (a, b) { return (a.document_no === firstDocNo ? 0 : 1) - (b.document_no === firstDocNo ? 0 : 1) || new Date(a.due_date) - new Date(b.due_date); })
    .forEach(function (x) {
      if (left <= 0.005) return;
      var take = Ledger.r2(Math.min(left, dtNum_(x.balance))), nb = Ledger.r2(dtNum_(x.balance) - take);
      tx.insert('fin.allocation', { from_open_item_id: credit.id, to_open_item_id: x.id, amount: take, allocated_on: date, discount_amount: 0, fx_amount: dtIsFx_(x) ? Ledger.r2(dtNum_(x.fx_balance) - dtFxScaled_(x, nb).fx_balance) : '' });
      tx.update('fin.open_item', x.id, Object.assign({ balance: nb, status: nb <= 0.005 ? 'settled' : 'part_settled' }, dtIsFx_(x) ? dtFxScaled_(x, nb) : {}));
      left = Ledger.r2(left - take); out.push({ no: x.document_no, amount: take });
    });
  tx.update('fin.open_item', credit.id, { balance: -left, status: left <= 0.005 ? 'settled' : left < amount ? 'part_settled' : 'open' });
  return out;
}

/** A new bill takes up any credit already waiting for the vendor (posted debit notes not yet set off). */
function dtUseWaitingCredits_(tx, partyId, billItem, date) {
  var bal = dtNum_(billItem.balance);
  // Month 6 (ported from the Purchase & Stores app's pass 6): money paid on account (a posted payment in rupees with something left to
  // settle, not an advance against an order, which waits for that order's bill in dtUsePoAdvances_) is a credit like a debit note; before,
  // a later bill never used it and Pay vendors asked for the whole bill again. Returned payments (status returned) and foreign-currency ones are left alone.
  var onAccount = {}; Store.find('fin.payment', function (x) { return x.party_id === partyId && x.status === 'posted' && !x.purchase_order_id && !dtIsFx_(x); }).forEach(function (x) { onAccount[x.payment_no] = true; });
  Store.find('fin.open_item', function (x) { return x.party_id === partyId && x.side === 'payable' && (x.kind === 'debit_note' || x.kind === 'payment' && onAccount[x.document_no] && !dtIsFx_(x)) && dtNum_(x.balance) < -0.005; })
    .sort(function (a, b) { return new Date(a.document_date) - new Date(b.document_date); }).forEach(function (c) {
      if (bal <= 0.005) return;
      var take = Ledger.r2(Math.min(bal, -dtNum_(c.balance))), cb = Ledger.r2(dtNum_(c.balance) + take);
      tx.insert('fin.allocation', { from_open_item_id: c.id, to_open_item_id: billItem.id, amount: take, allocated_on: date, discount_amount: 0 });
      tx.update('fin.open_item', c.id, { balance: cb, status: cb >= -0.005 ? 'settled' : 'part_settled' });
      bal = Ledger.r2(bal - take);
    });
  if (bal !== dtNum_(billItem.balance)) tx.update('fin.open_item', billItem.id, { balance: bal, status: bal <= 0.005 ? 'settled' : 'part_settled' });
}

function apiDebitCancel_(p, user) {
  var d = Store.get('purchase.debit_note', p.id); if (!d) throw new DtError('not_found', 'Not found');
  if (d.status !== 'draft') throw new DtError('invalid', 'A posted debit note is reversed by a journal, not cancelled');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  Tx.run('debit_cancel', user, function (tx) { tx.update('purchase.debit_note', d.id, { status: 'cancelled' }, p.version); tx.log('purchase.debit_note', d.id, 'cancel', p.reason); if (typeof dtIcNoteBack_ === 'function') dtIcNoteBack_(tx, d); });
  return apiDebitGet_({ id: d.id }, user);
}
