/**
 * Drop 21.10: events (module EVT). An event for a client (date, venue, guests) with its checklist; what is bought from vendors
 * for it, each line made into a draft purchase order when asked; billing stages to the client (advance, balance…), each made into a
 * draft order when asked; and the event's profit: billed less bought (before GST), planned and made.
 */
var EVENT_ACTIONS = {
  'evt.home': { p: 'ops.event.view', fn: function (p, u) { return apiEvtHome_(p, u); } },
  'evt.save': { any: ['ops.event.create', 'ops.event.edit'], fn: function (p, u) { return apiEvtSave_(p, u); } },
  'evt.get': { p: 'ops.event.view', fn: function (p, u) { return apiEvtGet_(p, u); } },
  'evt.cost': { p: 'ops.event_cost.create', fn: function (p, u) { return apiEvtCost_(p, u); } },
  'evt.costOrder': { p: 'purchase.purchase_order.create', fn: function (p, u) { return apiEvtCostOrder_(p, u); } },
  'evt.stage': { p: 'ops.event_bill.create', fn: function (p, u) { return apiEvtStage_(p, u); } },
  'evt.stageBill': { p: 'ops.event_bill.create', fn: function (p, u) { return apiEvtStageBill_(p, u); } },
  'evt.check': { p: 'ops.event.edit', fn: function (p, u) { return apiEvtCheck_(p, u); } }
};
dtIndRegister_(EVENT_ACTIONS);
function dtEvtOn_(user) { dtIndOn_(user, 'EVT', 'ops.event'); }
function dtEvtList_(v) { if (typeof v === 'string') { try { v = JSON.parse(v || '[]'); } catch (e) { v = []; } } return v || []; }
function dtEvtSums_(id) {
  var costs = Store.find('ops.event_cost', function (c) { return c.event_id === id; }), bills = Store.find('ops.event_bill', function (b) { return b.event_id === id; });
  var cost = Ledger.r2(costs.reduce(function (s, c) { return s + dtNum_(c.qty) * dtNum_(c.rate); }, 0)), billed = Ledger.r2(bills.reduce(function (s, b) { return s + dtNum_(b.amount); }, 0));
  var ordered = Ledger.r2(costs.filter(function (c) { return c.purchase_order_id; }).reduce(function (s, c) { return s + dtNum_(c.qty) * dtNum_(c.rate); }, 0)), made = Ledger.r2(bills.filter(function (b) { return b.sales_order_id; }).reduce(function (s, b) { return s + dtNum_(b.amount); }, 0));
  return { cost: cost, billed: billed, profit: Ledger.r2(billed - cost), ordered: ordered, made: made };
}
function dtEvtRow_(e) { var c = dtEvtList_(e.checklist); return Object.assign({ id: e.id, version: e.version, no: e.event_no, partyId: e.customer_party_id, customer: dtParty_(e.customer_party_id).name || '', title: e.title, on: dtYmd_(e.event_on), venue: e.venue || '', guests: dtNum_(e.guests) || '', note: e.note || '', status: e.status, checks: c.length, checked: c.filter(function (x) { return x.done; }).length }, dtEvtSums_(e.id)); }
/** evt.home {all}: events coming up (or all), and the pickers. */
function apiEvtHome_(p, user) {
  dtEvtOn_(user);
  var rows = Store.find('ops.event', function (e) { return e.company_id === user.companyId && (p.all || e.status === 'planned'); }).map(dtEvtRow_).sort(function (a, b) { return a.on.localeCompare(b.on); });
  var vendors = Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId && v.status !== 'inactive'; }).map(function (v) { return { id: v.party_id, name: dtParty_(v.party_id).name || '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  return { events: rows, customers: dtIndCustomers_(user), vendors: vendors, items: dtIndItems_(user), services: dtIndItems_(user, 'service'),
    can: { create: user.can('ops.event.create'), cost: user.can('ops.event_cost.create'), po: user.can('purchase.purchase_order.create'), bill: user.can('ops.event_bill.create'), check: user.can('ops.event.edit') } };
}
/** evt.save {id, version, partyId, title, on, venue, guests, note, checklist: [text], status, reason}. */
function apiEvtSave_(p, user) {
  dtEvtOn_(user); var x = p.id ? Store.get('ops.event', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (x && x.status !== 'planned') throw new DtError('invalid', 'This event is ' + dtWordOf_(x.status));
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the client' });
  if (!String(p.title || '').trim()) errs.push({ field: 'title', message: 'msg.required' });
  var d = dtDateIn_(p.on); if (!d || d === 'bad') errs.push({ field: 'on', message: 'Pick a date' });
  if (p.status === 'cancelled' && !String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'Say why' });
  if (p.status === 'done' && d && d !== 'bad' && d > dtDay_()) errs.push({ field: 'status', message: 'Mark it done once the day has come' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var old = x ? dtEvtList_(x.checklist) : [], list = p.checklist ? p.checklist.map(function (t) { t = String(t || '').trim(); var had = old.filter(function (o) { return o.text === t; })[0]; return had || { text: t, done: false }; }).filter(function (o) { return o.text; }) : old;
  var row = { customer_party_id: p.partyId, title: String(p.title).trim(), event_on: d, venue: String(p.venue || '').trim(), guests: p.guests ? Math.round(dtPrNo_(p.guests)) : '', note: String(p.note || '').trim(), checklist: list, status: ['done', 'cancelled'].indexOf(p.status) >= 0 ? p.status : 'planned', cancel_reason: p.status === 'cancelled' ? String(p.reason).trim() : '' }, id = x ? x.id : null;
  Tx.run(x ? 'event_edit' : 'event_create', user, function (tx) { if (x) tx.update('ops.event', x.id, row, p.version); else id = tx.insert('ops.event', Object.assign(row, { event_no: Numbers.next(tx, user, 'event') })).id; });
  return apiEvtGet_({ id: id }, user);
}
/** evt.get {id}: the event with its checklist, what is bought, the billing stages and the profit. */
function apiEvtGet_(p, user) {
  dtEvtOn_(user); var e = Store.get('ops.event', p.id); if (!e || e.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var r = dtEvtRow_(e); r.checklist = dtEvtList_(e.checklist);
  r.costs = Store.find('ops.event_cost', function (c) { return c.event_id === e.id; }).map(function (c) { var it = Store.get('mdm.item', c.item_id) || {}; return { id: c.id, vendorId: c.vendor_party_id, vendor: dtParty_(c.vendor_party_id).name || '', item: it.name || '', uom: it.base_uom || '', qty: dtNum_(c.qty), rate: dtNum_(c.rate), amount: Ledger.r2(dtNum_(c.qty) * dtNum_(c.rate)), poNo: c.purchase_order_id ? (Store.get('purchase.purchase_order', c.purchase_order_id) || {}).po_no || '' : '', note: c.note || '' }; });
  r.stages = Store.find('ops.event_bill', function (b) { return b.event_id === e.id; }).sort(function (a, b) { return String(a.due_on || '').localeCompare(String(b.due_on || '')); }).map(function (b) { return { id: b.id, label: b.label, item: (Store.get('mdm.item', b.item_id) || {}).name || '', amount: dtNum_(b.amount), due: b.due_on ? dtYmd_(b.due_on) : '', orderNo: b.sales_order_id ? (Store.get('sales.sales_order', b.sales_order_id) || {}).so_no || '' : '' }; });
  return r;
}
function dtEvtOpen_(user, id) { var e = Store.get('ops.event', id); if (!e || e.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); if (e.status === 'cancelled') throw new DtError('invalid', 'This event is cancelled'); return e; }
/** evt.cost {eventId, vendorPartyId, itemId, qty, rate, note}: something to buy for the event. */
function apiEvtCost_(p, user) {
  dtEvtOn_(user); var e = dtEvtOpen_(user, p.eventId), errs = [];
  if (!Store.find('mdm.vendor', function (v) { return v.party_id === p.vendorPartyId; }).length) errs.push({ field: 'vendorPartyId', message: 'Pick the vendor' });
  var it = Store.get('mdm.item', p.itemId); if (!it || it.company_id !== user.companyId) errs.push({ field: 'itemId', message: 'Pick what is bought' });
  if (!(dtPrNo_(p.qty) > 0)) errs.push({ field: 'qty', message: 'Enter the quantity' }); if (!(dtPrNo_(p.rate) >= 0)) errs.push({ field: 'rate', message: 'Enter the rate' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('event_cost', user, function (tx) { tx.insert('ops.event_cost', { event_id: e.id, vendor_party_id: p.vendorPartyId, item_id: it.id, qty: dtPrNo_(p.qty), rate: Ledger.r2(dtPrNo_(p.rate)), note: String(p.note || '').trim() }); });
  return apiEvtGet_({ id: e.id }, user);
}
/** evt.costOrder {eventId, vendorPartyId}: every line of that vendor not yet ordered, on one draft purchase order. */
function apiEvtCostOrder_(p, user) {
  dtEvtOn_(user); var e = dtEvtOpen_(user, p.eventId), lines = Store.find('ops.event_cost', function (c) { return c.event_id === e.id && c.vendor_party_id === p.vendorPartyId && !c.purchase_order_id; });
  if (!lines.length) throw new DtError('invalid', 'Nothing to order from this vendor');
  var r = apiPoSave_({ vendorPartyId: p.vendorPartyId, track: 'direct', lines: lines.map(function (c) { var it = Store.get('mdm.item', c.item_id); return { item_id: c.item_id, qty: dtNum_(c.qty), uom: it.base_uom, rate: dtNum_(c.rate) }; }), remarks: e.event_no + ' ' + e.title + ' ' + dtYmd_(e.event_on) }, user);
  var po = (r && (r.order || r)) || {};
  Tx.run('event_po', user, function (tx) { lines.forEach(function (c) { tx.update('ops.event_cost', c.id, { purchase_order_id: po.id }); }); });
  var out = apiEvtGet_({ id: e.id }, user); out.po = { id: po.id, no: (Store.get('purchase.purchase_order', po.id) || {}).po_no || '' }; return out;
}
/** evt.stage {eventId, label, itemId, amount, due}: a billing stage to the client. */
function apiEvtStage_(p, user) {
  dtEvtOn_(user); var e = dtEvtOpen_(user, p.eventId), errs = [];
  if (!String(p.label || '').trim()) errs.push({ field: 'label', message: 'msg.required' });
  var sv = Store.get('mdm.item', p.itemId); if (!sv || sv.kind !== 'service') errs.push({ field: 'itemId', message: 'Pick the service billed' });
  if (!(dtPrNo_(p.amount) > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
  var due = p.due ? dtDateIn_(p.due) : ''; if (due === 'bad') errs.push({ field: 'due', message: 'Pick a date' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('event_stage', user, function (tx) { tx.insert('ops.event_bill', { event_id: e.id, label: String(p.label).trim(), item_id: sv.id, amount: Ledger.r2(dtPrNo_(p.amount)), due_on: due || '' }); });
  return apiEvtGet_({ id: e.id }, user);
}
/** evt.stageBill {id}: the stage as a draft order to the client, once. */
function apiEvtStageBill_(p, user) {
  dtEvtOn_(user); var b = Store.get('ops.event_bill', p.id); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (b.sales_order_id) throw new DtError('invalid', 'This stage is billed already'); var e = dtEvtOpen_(user, b.event_id);
  var o = dtIndOrder_(user, e.customer_party_id, [{ item_id: b.item_id, qty: 1, amount: dtNum_(b.amount) }], e.event_no + ' ' + b.label);
  Tx.run('event_bill', user, function (tx) { tx.update('ops.event_bill', b.id, { sales_order_id: o.id }); });
  var out = apiEvtGet_({ id: e.id }, user); out.order = o; return out;
}
/** evt.check {id, index, done}: a checklist line ticked or unticked, with who and when. */
function apiEvtCheck_(p, user) {
  dtEvtOn_(user); var e = dtEvtOpen_(user, p.id), list = dtEvtList_(e.checklist), x = list[p.index]; if (!x) throw new DtError('not_found', 'Not found');
  x.done = !!p.done; x.by = p.done ? user.name || '' : ''; x.at = p.done ? dtYmd_(dtDay_()) : '';
  Tx.run('event_check', user, function (tx) { tx.update('ops.event', e.id, { checklist: list }); });
  return apiEvtGet_({ id: e.id }, user);
}
