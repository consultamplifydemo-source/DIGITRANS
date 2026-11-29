/**
 * Drop 21.4: client stock warehousing (module WMS). Goods clients store with us, kept apart from our own stock (no stock ledger,
 * no value in our books): their items with a storage rate a unit a day and handling rates in and out; goods in and out on the
 * client's instruction; balances by client, item and place; a month's bill = Σ each day's closing balance × the storage rate, plus
 * units in × the in rate and units out × the out rate, as a draft order, once a client and month.
 */
var CLIENT_STOCK_ACTIONS = {
  'cs.home': { p: 'ops.warehouse_move.view', fn: function (p, u) { return apiCsHome_(p, u); } },
  'cs.itemSave': { any: ['ops.client_stock_item.create', 'ops.client_stock_item.edit'], fn: function (p, u) { return apiCsItemSave_(p, u); } },
  'cs.move': { p: 'ops.warehouse_move.create', fn: function (p, u) { return apiCsMove_(p, u); } },
  'cs.cancel': { p: 'ops.warehouse_move.edit', fn: function (p, u) { return apiCsCancel_(p, u); } },
  'cs.preview': { p: 'ops.warehouse_bill.view', fn: function (p, u) { return apiCsPreview_(p, u); } },
  'cs.bill': { p: 'ops.warehouse_bill.create', fn: function (p, u) { return apiCsBill_(p, u); } }
};
var INDUSTRY_ACTIONS = (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS) || {};   // files load in name order on Apps Script
Object.keys(CLIENT_STOCK_ACTIONS).forEach(function (k) { INDUSTRY_ACTIONS[k] = CLIENT_STOCK_ACTIONS[k]; });
function dtCsOn_(user) { dtIndOn_(user, 'WMS', 'ops.warehouse_move'); }
function dtCsMoves_(user, f) { return Store.find('ops.warehouse_move', function (m) { return m.company_id === user.companyId && m.status === 'posted' && (!f || f(m)); }); }
/** Balance of a client item (optionally at a place) at the end of a day (or now). */
function dtCsBal_(user, itemId, place, upto) { return dtCsMoves_(user, function (m) { return m.client_item_id === itemId && (place == null || (m.place || '') === place) && (!upto || dtDay_(m.move_on) <= upto); }).reduce(function (s, m) { return s + (m.kind === 'in' ? 1 : -1) * dtNum_(m.qty); }, 0); }
function apiCsHome_(p, user) {
  dtCsOn_(user);
  var items = Store.find('ops.client_stock_item', function (x) { return x.company_id === user.companyId; }).map(function (x) { return { id: x.id, version: x.version, partyId: x.customer_party_id, client: dtParty_(x.customer_party_id).name || '', name: x.name, code: x.code || '', uom: x.uom, storage: dtNum_(x.storage_rate), inRate: dtNum_(x.in_rate), outRate: dtNum_(x.out_rate), serviceItemId: x.service_item_id, status: x.status }; }).sort(function (a, b) { return (a.client + a.name).localeCompare(b.client + b.name); });
  var byItem = {}; items.forEach(function (i) { byItem[i.id] = i; });
  var bal = {}; dtCsMoves_(user).forEach(function (m) { var k = m.client_item_id + '|' + (m.place || ''); bal[k] = (bal[k] || 0) + (m.kind === 'in' ? 1 : -1) * dtNum_(m.qty); });
  var balances = Object.keys(bal).filter(function (k) { return Math.abs(bal[k]) > 1e-9; }).map(function (k) { var a = k.split('|'), i = byItem[a[0]] || {}; return { itemId: a[0], client: i.client, partyId: i.partyId, item: i.name, uom: i.uom, place: a[1], qty: Math.round(bal[k] * 1000) / 1000 }; }).sort(function (a, b) { return (a.client + a.item + a.place).localeCompare(b.client + b.item + b.place); });
  var moves = Store.find('ops.warehouse_move', function (m) { return m.company_id === user.companyId; }).sort(function (a, b) { return dtDay_(b.move_on) - dtDay_(a.move_on) || String(b.move_no).localeCompare(String(a.move_no)); }).slice(0, 100).map(function (m) { var i = byItem[m.client_item_id] || {}; return { id: m.id, version: m.version, no: m.move_no, kind: m.kind, client: i.client, item: i.name, uom: i.uom, qty: dtNum_(m.qty), on: dtYmd_(m.move_on), place: m.place || '', ref: m.client_ref || '', status: m.status }; });
  return { items: items, balances: balances, moves: moves, customers: dtIndCustomers_(user), services: dtIndItems_(user, 'service'), period: dtYmd_(dtDay_()).slice(0, 7),
    can: { items: user.can('ops.client_stock_item.create'), move: user.can('ops.warehouse_move.create'), cancel: user.can('ops.warehouse_move.edit'), bill: user.can('ops.warehouse_bill.create') } };
}
/** cs.itemSave {id, version, partyId, name, code, uom, storage, inRate, outRate, serviceItemId, status}. */
function apiCsItemSave_(p, user) {
  dtCsOn_(user); var x = p.id ? Store.get('ops.client_stock_item', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the client' });
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' }); if (!String(p.uom || '').trim()) errs.push({ field: 'uom', message: 'msg.required' });
  var r = {}; [['storage', 'storage_rate'], ['inRate', 'in_rate'], ['outRate', 'out_rate']].forEach(function (k) { var n = p[k[0]] === '' || p[k[0]] == null ? 0 : dtPrNo_(p[k[0]]); if (!(n >= 0)) errs.push({ field: k[0], message: 'Enter a rate, or 0' }); r[k[1]] = n || 0; });
  var sv = Store.get('mdm.item', p.serviceItemId); if (!sv || sv.kind !== 'service') errs.push({ field: 'serviceItemId', message: 'Pick the service billed' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = Object.assign(r, { customer_party_id: p.partyId, name: String(p.name).trim(), code: String(p.code || '').trim(), uom: String(p.uom).trim(), service_item_id: sv.id, status: p.status === 'inactive' ? 'inactive' : 'active' });
  Tx.run(x ? 'client_item_edit' : 'client_item_create', user, function (tx) { if (x) tx.update('ops.client_stock_item', x.id, row, p.version); else tx.insert('ops.client_stock_item', row); });
  return apiCsHome_({}, user);
}
/** cs.move {kind, itemId, qty, on, place, ref, vehicle, note}: goods in or out; out never more than held at that place. */
function apiCsMove_(p, user) {
  dtCsOn_(user); var it = Store.get('ops.client_stock_item', p.itemId), errs = [], q = dtPrNo_(p.qty), on = p.on ? dtDateIn_(p.on) : dtDay_(), place = String(p.place || '').trim();
  if (['in', 'out'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
  if (!it || it.company_id !== user.companyId || it.status !== 'active') errs.push({ field: 'itemId', message: 'Pick the goods' });
  if (!(q > 0)) errs.push({ field: 'qty', message: 'Enter the quantity' });
  if (on === 'bad' || on > dtDay_()) errs.push({ field: 'on', message: 'Up to today' });
  if (p.kind === 'out' && !String(p.ref || '').trim()) errs.push({ field: 'ref', message: 'Enter the client\'s instruction' });
  if (!errs.length && p.kind === 'out') { var held = dtCsBal_(user, it.id, place), later = dtCsBal_(user, it.id, place, on); if (q > Math.min(held, later) + 1e-9) errs.push({ field: 'qty', message: 'Only ' + Math.min(held, later) + ' ' + it.uom + ' held' + (place ? ' at ' + place : '') }); }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var id;
  Tx.run(p.kind === 'in' ? 'warehouse_in' : 'warehouse_out', user, function (tx) { id = tx.insert('ops.warehouse_move', { move_no: Numbers.next(tx, user, p.kind === 'in' ? 'warehouse_inward' : 'warehouse_outward'), kind: p.kind, customer_party_id: it.customer_party_id, client_item_id: it.id, qty: q, move_on: on, place: place, client_ref: String(p.ref || '').trim(), vehicle_no: String(p.vehicle || '').trim().toUpperCase(), note: String(p.note || '').trim(), status: 'posted' }).id; });
  var out = apiCsHome_({}, user); out.saved = id; return out;
}
/** cs.cancel {id, version, reason}: a movement taken back, while the month is not billed and the balance stays above nil. */
function apiCsCancel_(p, user) {
  dtCsOn_(user); var m = Store.get('ops.warehouse_move', p.id); if (!m || m.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); if (m.status !== 'posted') throw new DtError('invalid', 'Already cancelled');
  if (Store.find('ops.warehouse_bill', function (b) { return b.customer_party_id === m.customer_party_id && b.period === dtYmd_(m.move_on).slice(0, 7); }).length) throw new DtError('invalid', 'That month is billed already');
  if (m.kind === 'in' && dtCsBal_(user, m.client_item_id, m.place || '') - dtNum_(m.qty) < -1e-9) throw new DtError('invalid', 'Some of these goods have gone out already');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('warehouse_cancel', user, function (tx) { tx.update('ops.warehouse_move', m.id, { cancel_reason: String(p.reason).trim(), status: 'cancelled' }, p.version); });
  return apiCsHome_({}, user);
}
/** The month's charges for a client: per item, unit days (each day's closing balance), storage, units in and out, handling. */
function dtCsPlan_(user, partyId, period) {
  var y = Number(period.slice(0, 4)), mo = Number(period.slice(5, 7)), from = new Date(y, mo - 1, 1), to = new Date(y, mo, 0), last = to < dtDay_() ? to : dtDay_();
  var lines = Store.find('ops.client_stock_item', function (x) { return x.company_id === user.companyId && x.customer_party_id === partyId; }).map(function (it) {
    var mv = dtCsMoves_(user, function (m) { return m.client_item_id === it.id; }), bal = 0, days = 0, inQ = 0, outQ = 0;
    mv.forEach(function (m) { var d = dtDay_(m.move_on), q = dtNum_(m.qty) * (m.kind === 'in' ? 1 : -1); if (d < from) bal += q; else if (d <= to) { if (m.kind === 'in') inQ += dtNum_(m.qty); else outQ += dtNum_(m.qty); } });
    for (var d = new Date(from); d <= last; d = new Date(d.getTime() + 864e5)) { var ymd = dtYmd_(d); mv.forEach(function (m) { if (dtYmd_(m.move_on) === ymd) bal += dtNum_(m.qty) * (m.kind === 'in' ? 1 : -1); }); days += bal; }
    var storage = Ledger.r2(days * dtNum_(it.storage_rate)), handling = Ledger.r2(inQ * dtNum_(it.in_rate) + outQ * dtNum_(it.out_rate));
    return { itemId: it.id, item: it.name, uom: it.uom, serviceItemId: it.service_item_id, unitDays: Math.round(days * 1000) / 1000, rate: dtNum_(it.storage_rate), storage: storage, inQty: inQ, outQty: outQ, handling: handling, amount: Ledger.r2(storage + handling) };
  }).filter(function (l) { return l.amount > 0 || l.unitDays > 0; });
  return { lines: lines, amount: Ledger.r2(lines.reduce(function (s, l) { return s + l.amount; }, 0)), complete: to < dtDay_() };
}
/** cs.preview {partyId, period}. */
function apiCsPreview_(p, user) {
  dtCsOn_(user); if (!dtCustomerByParty_(p.partyId)) throw new DtError('invalid', 'invalid', [{ field: 'partyId', message: 'Pick the client' }]);
  if (!/^\d{4}-\d{2}$/.test(String(p.period || ''))) throw new DtError('invalid', 'invalid', [{ field: 'period', message: 'Pick the month' }]);
  var made = Store.find('ops.warehouse_bill', function (b) { return b.company_id === user.companyId && b.customer_party_id === p.partyId && b.period === p.period; })[0];
  return Object.assign(dtCsPlan_(user, p.partyId, p.period), { partyId: p.partyId, period: p.period, made: made ? { amount: dtNum_(made.amount), orderNo: (Store.get('sales.sales_order', made.sales_order_id) || {}).so_no || '' } : null });
}
/** cs.bill {partyId, period}: the month's draft order, one line per service item; once a client and month, after the month is over. */
function apiCsBill_(p, user) {
  var pv = apiCsPreview_(p, user); if (pv.made) throw new DtError('invalid', 'This month is billed already: ' + pv.made.orderNo);
  if (!pv.complete) throw new DtError('invalid', 'Bill a month once it is over'); if (!(pv.amount > 0)) throw new DtError('invalid', 'Nothing to bill for this month');
  var by = {}; pv.lines.forEach(function (l) { by[l.serviceItemId] = Ledger.r2((by[l.serviceItemId] || 0) + l.amount); });
  var o = dtIndOrder_(user, p.partyId, Object.keys(by).map(function (k) { return { item_id: k, qty: 1, amount: by[k] }; }), 'Storage and handling ' + p.period);
  Tx.run('warehouse_bill', user, function (tx) { tx.insert('ops.warehouse_bill', { customer_party_id: p.partyId, period: p.period, amount: pv.amount, lines: pv.lines, sales_order_id: o.id }); });
  var out = apiCsPreview_(p, user); out.order = o; return out;
}
