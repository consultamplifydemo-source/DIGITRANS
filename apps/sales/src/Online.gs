/**
 * Drop 21.14: online store and fulfilment (module ECM). Orders from an online store brought in from its CSV (any store: the page
 * reads the file and sends rows of order number, date, buyer, phone, address, item code or name, quantity, price with GST, paid or
 * cash on delivery) or typed in; each becomes a draft sales order (prices with GST included) to the customer picked for the channel;
 * an order number already brought in is skipped. The shipping queue: courier and waybill, shipped, delivered, returned. Cash on
 * delivery: the courier's remittance for chosen waybills is recorded as one receipt from that customer.
 */
var ONLINE_ACTIONS = {
  'ecm.home': { p: 'ops.online_order.view', fn: function (p, u) { return apiEcmHome_(p, u); } },
  'ecm.import': { p: 'ops.online_order.create', fn: function (p, u) { return apiEcmImport_(p, u); } },
  'ecm.ship': { p: 'ops.online_order.edit', fn: function (p, u) { return apiEcmShip_(p, u); } },
  'ecm.remit': { p: 'fin.receipt.create', fn: function (p, u) { return apiEcmRemit_(p, u); } }
};
dtIndRegister_(ONLINE_ACTIONS);
function dtEcmOn_(user) { dtIndOn_(user, 'ECM', 'ops.online_order'); }
function dtEcmRow_(o) { return { id: o.id, version: o.version, no: o.online_no, channel: o.channel, ext: o.ext_order_no, on: dtYmd_(o.order_on), customer: dtParty_(o.customer_party_id).name || '', buyer: o.buyer_name || '', phone: o.buyer_phone || '', shipTo: o.ship_to || '', pay: o.pay_mode, amount: dtNum_(o.amount), orderNo: o.sales_order_id ? (Store.get('sales.sales_order', o.sales_order_id) || {}).so_no || '' : '', courier: o.courier || '', awb: o.awb || '', shipped: o.shipped_on ? dtYmd_(o.shipped_on) : '', delivered: o.delivered_on ? dtYmd_(o.delivered_on) : '', remitted: !!o.cod_receipt_id, status: o.status }; }
/** ecm.home {tab}: orders to ship, shipped, delivered cash-on-delivery waiting for the courier's money, and the pickers. */
function apiEcmHome_(p, user) {
  dtEcmOn_(user); var all = Store.find('ops.online_order', function (o) { return o.company_id === user.companyId; }).map(dtEcmRow_).sort(function (a, b) { return b.on.localeCompare(a.on) || b.no.localeCompare(a.no); });
  return { toShip: all.filter(function (o) { return o.status === 'ordered'; }), shipped: all.filter(function (o) { return o.status === 'shipped'; }), codDue: all.filter(function (o) { return o.status === 'delivered' && o.pay === 'cod' && !o.remitted; }), recent: all.filter(function (o) { return ['delivered', 'returned', 'cancelled'].indexOf(o.status) >= 0; }).slice(0, 50),
    channels: all.map(function (o) { return o.channel; }).filter(function (c, i, a) { return a.indexOf(c) === i; }), customers: dtIndCustomers_(user), banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash'; }).map(function (b) { return { id: b.id, name: (Store.get('mdm.ledger', b.ledger_id) || {}).name || b.bank_name || '' }; }),
    can: { add: user.can('ops.online_order.create'), ship: user.can('ops.online_order.edit'), remit: user.can('fin.receipt.create') } };
}
function dtEcmItem_(user, key) { var k = String(key || '').trim().toLowerCase(); if (!k) return null; var items = Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active'; }); return items.filter(function (i) { return String(i.code || '').toLowerCase() === k || (typeof dtItemBarcodes_ === 'function' ? dtItemBarcodes_(i) : [i.barcode]).some(function (b) { return String(b || '').toLowerCase() === k; }); })[0] || items.filter(function (i) { return String(i.name || '').toLowerCase() === k; })[0] || null; }
/**
 * ecm.import {channel, partyId, rows: [{order, date, buyer, phone, address, item, qty, price, pay}]}: rows of one order number make
 * one online order and its draft sales order; an order brought in before, or with an item not found, is listed and skipped.
 */
function apiEcmImport_(p, user) {
  dtEcmOn_(user); var ch = String(p.channel || '').trim(), cust = dtCustomerByParty_(p.partyId);
  if (!ch) throw new DtError('invalid', 'invalid', [{ field: 'channel', message: 'Name the store' }]); if (!cust) throw new DtError('invalid', 'invalid', [{ field: 'partyId', message: 'Pick the customer the orders are billed to' }]);
  var groups = {}, order = [], out = { made: [], skipped: [] };
  (p.rows || []).forEach(function (r) { var k = String(r.order || '').trim(); if (!k) return; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(r); });
  if (!order.length) throw new DtError('invalid', 'No orders in the file');
  order.forEach(function (k) {
    var rows = groups[k], head = rows[0];
    if (Store.find('ops.online_order', function (o) { return o.company_id === user.companyId && dtNameIs_(o.channel, ch) && dtNameIs_(o.ext_order_no, k); }).length) { out.skipped.push({ order: k, why: 'brought in before' }); return; }
    var lines = [], bad = '';
    rows.forEach(function (r) { var it = dtEcmItem_(user, r.item), q = dtPrNo_(r.qty), pr = dtPrNo_(r.price); if (!it) bad = bad || 'item not found: ' + r.item; else if (!(q > 0) || !(pr > 0)) bad = bad || 'quantity or price missing'; else lines.push({ item_id: it.id, qty: q, amount: Ledger.r2(q * pr) }); });
    if (bad) { out.skipped.push({ order: k, why: bad }); return; }
    var d = head.date ? dtDateIn_(head.date) : dtDay_(); if (!d || d === 'bad') d = dtDay_();
    var pay = /cod|cash/i.test(String(head.pay || '')) ? 'cod' : 'prepaid';
    try {
      var so = apiOrderSave_({ _agreed: true, customerId: cust.id, customer_po_no: (ch + ' ' + k).slice(0, 60), tax_inclusive: true, lines: lines }, user).order;
      Tx.run('online_order', user, function (tx) { tx.insert('ops.online_order', { online_no: Numbers.next(tx, user, 'online_order'), channel: ch, ext_order_no: k, order_on: d, customer_party_id: p.partyId, buyer_name: String(head.buyer || '').trim(), buyer_phone: String(head.phone || '').replace(/[^0-9+]/g, ''), ship_to: String(head.address || '').trim(), pay_mode: pay, amount: Ledger.r2(lines.reduce(function (s, l) { return s + l.amount; }, 0)), sales_order_id: so.id, status: 'ordered' }); });
      out.made.push({ order: k, so: so.no });
    } catch (e) { out.skipped.push({ order: k, why: (e.errors && e.errors[0] && e.errors[0].message) || e.message }); }
  });
  return Object.assign(apiEcmHome_({}, user), { result: out });
}
/** ecm.ship {id, version, to: shipped | delivered | returned | cancelled, courier, awb, date, reason}. */
function apiEcmShip_(p, user) {
  dtEcmOn_(user); var o = Store.get('ops.online_order', p.id); if (!o || o.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var from = { shipped: ['ordered'], delivered: ['shipped'], returned: ['shipped', 'delivered'], cancelled: ['ordered'] }[p.to]; if (!from) throw new DtError('invalid', 'Pick what happened');
  if (from.indexOf(o.status) < 0) throw new DtError('invalid', 'This order is ' + dtWordOf_(o.status));
  var d = p.date ? dtDateIn_(p.date) : dtDay_(); if (d === 'bad' || d > dtDay_()) throw new DtError('invalid', 'invalid', [{ field: 'date', message: 'Up to today' }]);
  var ch = { status: p.to };
  if (p.to === 'shipped') { if (!String(p.courier || '').trim() || !String(p.awb || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'awb', message: 'Enter the courier and the waybill number' }]); ch.courier = String(p.courier).trim(); ch.awb = String(p.awb).trim().toUpperCase(); ch.shipped_on = d; }
  if (p.to === 'delivered') ch.delivered_on = d;
  if (p.to === 'returned' || p.to === 'cancelled') { if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]); ch.note = String(p.reason).trim(); if (p.to === 'returned') ch.returned_on = d; }
  Tx.run('online_' + p.to, user, function (tx) { tx.update('ops.online_order', o.id, ch, p.version); });
  return apiEcmHome_({}, user);
}
/** ecm.remit {ids, amount, ref, date, bankAccountId}: the courier paid the cash it collected on these orders: one receipt from their customer. */
function apiEcmRemit_(p, user) {
  dtEcmOn_(user); var list = (p.ids || []).map(function (id) { return Store.get('ops.online_order', id); }).filter(function (o) { return o && o.company_id === user.companyId; });
  if (!list.length) throw new DtError('invalid', 'Tick the orders the money is for');
  if (list.some(function (o) { return o.status !== 'delivered' || o.pay_mode !== 'cod' || o.cod_receipt_id; })) throw new DtError('invalid', 'Only delivered cash-on-delivery orders not paid yet');
  if (list.some(function (o) { return o.customer_party_id !== list[0].customer_party_id; })) throw new DtError('invalid', 'Pick orders of one customer at a time');
  var due = Ledger.r2(list.reduce(function (s, o) { return s + dtNum_(o.amount); }, 0)), amt = p.amount === '' || p.amount == null ? due : dtPrNo_(p.amount);
  if (!(amt > 0)) throw new DtError('invalid', 'invalid', [{ field: 'amount', message: 'Enter the amount received' }]);
  if (!String(p.ref || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'ref', message: 'Enter the remittance reference' }]);
  var rc = apiReceiptCreate_({ partyId: list[0].customer_party_id, amount: amt, mode: 'neft_rtgs', instrument_no: String(p.ref).trim(), bank_account_id: p.bankAccountId || '', receipt_date: p.date || undefined }, user);
  Tx.run('online_remit', user, function (tx) { list.forEach(function (o) { tx.update('ops.online_order', o.id, { cod_receipt_id: rc.id }); }); });
  return Object.assign(apiEcmHome_({}, user), { receipt: { no: rc.no, amount: amt, due: due, short: Ledger.r2(due - amt) } });
}
