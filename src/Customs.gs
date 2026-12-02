/**
 * Drop 19.89. Goods imported: the bill of entry (module EXIM).
 * Customs assesses the goods (assessable value) and takes basic customs duty, the social welfare surcharge and any other duty (a cost
 * of the goods: it goes onto the stock still held from the order's receipts, shared by value, the rest to consumption), and IGST and
 * cess on the whole (input credit, GSTR-3B table 4(A)(1), never matched with GSTR-2B's B2B lines). Paid from our bank, or by the
 * customs broker who then bills us. One save posts it; the order shows its bills of entry.
 */
var CUSTOMS_ACTIONS = {
  'boe.save': { p: 'fin.payment.create', fn: function (p, u) { return apiBoeSave_(p, u); } },
  'boe.list': { p: 'purchase.purchase_order.view', fn: function (p, u) { return { rows: dtBoesOf_(p.poId) }; } }
};
function dtBoesOf_(poId) {
  if (!Config.has('purchase.bill_of_entry')) return [];
  return Store.find('purchase.bill_of_entry', function (b) { return b.purchase_order_id === poId && b.status !== 'cancelled'; }).map(function (b) {
    var duty = Ledger.r2(dtNum_(b.basic_duty) + dtNum_(b.sws) + dtNum_(b.other_duty));
    return { id: b.id, no: b.boe_no, date: dtYmd_(b.boe_date), port: b.port_code, assessable: dtNum_(b.assessable_value), duty: duty, igst: dtNum_(b.igst), cess: dtNum_(b.cess), paidBy: b.paid_by, reference: b.reference || '' };
  });
}
/** boe.save {poId, grnIds, boe_no, boe_date, port_code, assessable, basic_duty, sws, other_duty, igst, cess, paid_by: bank | broker, bank_account_id, broker_party_id, reference} */
function apiBoeSave_(p, user) {
  if (user.modules.EXIM === false) throw new DtError('module_off', 'msg.module_off');
  var o = Store.get('purchase.purchase_order', p.poId); if (!o || o.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var errs = [], no = String(p.boe_no || '').trim().toUpperCase(), date = dtDateIn_(p.boe_date), port = String(p.port_code || '').trim().toUpperCase();
  var n = function (k) { var x = p[k] === '' || p[k] == null ? 0 : Number(p[k]); if (!(x >= 0)) errs.push({ field: k, message: 'A number, 0 or more' }); return Ledger.r2(x || 0); };
  var ass = n('assessable'), bcd = n('basic_duty'), sws = n('sws'), oth = n('other_duty'), igst = n('igst'), cess = n('cess'), duty = Ledger.r2(bcd + sws + oth);
  if (!o.currency_code) errs.push({ field: 'poId', message: 'A bill of entry is for an import order (in a foreign currency)' });
  if (!/^[A-Z0-9]{3,20}$/.test(no)) errs.push({ field: 'boe_no', message: 'The bill of entry number, letters and digits' });
  else if (Store.find('purchase.bill_of_entry', function (b) { return b.company_id === user.companyId && b.boe_no === no && b.status !== 'cancelled'; }).length) errs.push({ field: 'boe_no', message: 'Bill of entry ' + no + ' is entered already' });
  if (!date || date === 'bad') errs.push({ field: 'boe_date', message: 'Pick the date' });
  if (!/^[A-Z0-9]{6}$/.test(port)) errs.push({ field: 'port_code', message: 'The port code has 6 letters and digits, e.g. INCOK1' });
  if (!(ass > 0)) errs.push({ field: 'assessable', message: 'The assessable value, in rupees' });
  if (!(duty + igst + cess > 0)) errs.push({ field: 'basic_duty', message: 'Enter the duty or the IGST paid' });
  var bank = null, broker = null;
  if (p.paid_by === 'broker') { broker = p.broker_party_id ? dtVendorByParty_(p.broker_party_id) : null; if (!broker) errs.push({ field: 'broker_party_id', message: 'Pick the customs broker (a vendor)' }); }
  else { bank = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash' && (!p.bank_account_id || b.id === p.bank_account_id); })[0]; if (!bank) errs.push({ field: 'bank_account_id', message: 'Pick the bank account it was paid from' }); }
  var grns = Store.find('purchase.goods_receipt', function (g) { return g.purchase_order_id === o.id && g.status !== 'cancelled' && (!(p.grnIds || []).length || p.grnIds.indexOf(g.id) >= 0); });
  if (!grns.length) errs.push({ field: 'grnIds', message: 'Receive the goods first: the duty goes onto them' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  // the duty shared over the receipts' lines by value; the part for goods still held goes onto them
  var pl = {}; dtPoLines_(o.id).forEach(function (l) { pl[l.id] = l; });
  var items = dtItemsById_(), rows = [];
  grns.forEach(function (g) { Store.find('purchase.grn_line', function (l) { return l.goods_receipt_id === g.id && dtNum_(l.accepted_qty) > 0; }).forEach(function (l) { var x = pl[l.po_line_id] || {}; rows.push({ g: g, l: l, it: items[l.item_id] || {}, q: dtNum_(l.accepted_qty) * dtLineF_(x), v: Ledger.r2(dtNum_(l.accepted_qty) * dtNum_(x.net_rate)) }); }); });
  var tot = rows.reduce(function (s, r) { return s + r.v; }, 0) || 1, given = 0, stockOn = user.modules.X1 !== false;
  rows.forEach(function (r, i) {
    r.amount = i === rows.length - 1 ? Ledger.r2(duty - given) : Ledger.r2(duty * r.v / tot); given = Ledger.r2(given + r.amount);
    var share = stockOn && dtBool_(r.it.is_stocked) && r.q > 0 ? Math.max(0, Math.min(1, dtHeldOf_(r.it.id, r.g.location_id, r.l.lot_id) / r.q)) : 0;
    r.toStock = Ledger.r2(r.amount * share); r.toExp = Ledger.r2(r.amount - r.toStock);
  });
  var pt = dtParty_(o.vendor_party_id), res = {}, place = dtBranchState_(user), tc = (rows[0] && rows[0].it.tax_code_id) || '';
  Tx.run('bill_of_entry', user, function (tx) {
    var b = tx.insert('purchase.bill_of_entry', { boe_no: no, boe_date: date, port_code: port, purchase_order_id: o.id, goods_receipt_ids: grns.map(function (g) { return g.id; }), assessable_value: ass, basic_duty: bcd, sws: sws, other_duty: oth, igst: igst, cess: cess,
      paid_by: broker ? 'broker' : 'bank', bank_account_id: bank ? bank.id : '', broker_party_id: broker ? broker.party_id : '', reference: String(p.reference || '').trim().slice(0, 60), status: 'posted' });
    var jl = [], dr = {}, add = function (k, a) { if (a) dr[k] = Ledger.r2((dr[k] || 0) + a); };
    rows.forEach(function (r) {
      if (r.toStock) { Stock.revalue(tx, user, { item_id: r.it.id, location_id: r.g.location_id, lot_id: r.l.lot_id || '', value: r.toStock, date: date, source_table: 'purchase.bill_of_entry', source_id: b.id }); add(dtStockLedger_(user, r.it), r.toStock); }
      add(dtBool_(r.it.is_stocked) && stockOn ? Ledger.setting(user, 'ledger.consumption') : dtExpenseLedger_(user, r.it), r.toExp);
    });
    Object.keys(dr).forEach(function (k) { jl.push({ ledger_id: k, debit: dr[k], line_narration: 'Customs duty, bill of entry ' + no }); });
    var base = Ledger.r2(ass + duty), t = { tax_code_id: tc, taxable_value: base, place_of_supply: place, party_gstin: '', hsn_sac: '', imported: true, direction: 'input' };
    if (igst) jl.push({ ledger_id: Ledger.setting(user, 'ledger.igst_input'), debit: igst, tax: Object.assign({ component: 'igst', rate: Ledger.r2(igst * 100 / base) }, t) });
    if (cess) jl.push({ ledger_id: Ledger.setting(user, 'ledger.cess_input'), debit: cess, tax: Object.assign({ component: 'cess', rate: Ledger.r2(cess * 100 / base) }, t) });
    var total = Ledger.r2(duty + igst + cess);
    if (bank) jl.push({ ledger_id: bank.ledger_id, credit: total });
    else jl.push({ ledger_id: broker.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), credit: total, party_id: broker.party_id, _pay: true });
    var je = Ledger.post(tx, user, { voucherType: 'purchase', date: date, documentDate: date, sourceTable: 'purchase.bill_of_entry', sourceId: b.id, module: 'EXIM', narration: 'Bill of entry ' + no + ' · ' + port + ' · ' + o.po_no + ' · ' + pt.name, lines: jl });
    if (broker) tx.insert('fin.open_item', { party_id: broker.party_id, side: 'payable', kind: 'bill', journal_line_id: je._lines.filter(function (l) { return l._pay; })[0]._line.id, document_no: 'BOE ' + no,
      document_date: date, due_date: date, amount: total, balance: total, status: 'open' });
    tx.update('purchase.bill_of_entry', b.id, { journal_entry_id: je.id });
    tx.log('purchase.purchase_order', o.id, 'status', 'Bill of entry ' + no + ' (' + port + '): duty ₹' + duty + ', IGST ₹' + igst);
    res.id = b.id;
  });
  return { rows: dtBoesOf_(o.id), id: res.id };
}
