/**
 * Drop 21.20: collection routes and weighing (module WST). Collection points on routes, each bought from (we pay for the material)
 * or served (we bill for collecting it); rounds of a route with the vehicle and driver; weighing tickets (gross, tare, net) of a
 * material and grade (an item each): a bought ticket becomes a draft purchase order at the rate (the goods then come in on the
 * usual receipt), a served ticket a draft order for the collection and the material taken into stock at no cost. Stock by grade is
 * the stock of the material items.
 */
var WASTE_ACTIONS = {
  'wst.home': { p: 'ops.weighing.view', fn: function (p, u) { return apiWstHome_(p, u); } },
  'wst.pointSave': { any: ['ops.collection_point.create', 'ops.collection_point.edit'], fn: function (p, u) { return apiWstPointSave_(p, u); } },
  'wst.round': { p: 'ops.collection_round.create', fn: function (p, u) { return apiWstRound_(p, u); } },
  'wst.weigh': { p: 'ops.weighing.create', fn: function (p, u) { return apiWstWeigh_(p, u); } }
};
dtIndRegister_(WASTE_ACTIONS);
function dtWstOn_(user) { dtIndOn_(user, 'WST', 'ops.weighing'); }
function apiWstHome_(p, user) {
  dtWstOn_(user); var co = user.companyId;
  var points = Store.find('ops.collection_point', function (x) { return x.company_id === co; }).map(function (x) { return { id: x.id, version: x.version, name: x.name, partyId: x.party_id, party: dtParty_(x.party_id).name || '', route: x.route, mode: x.mode, serviceItemId: x.service_item_id || '', rate: dtNum_(x.service_rate), address: x.address || '', status: x.status }; }).sort(function (a, b) { return (a.route + a.name).localeCompare(b.route + b.name); }), byP = {};
  points.forEach(function (x) { byP[x.id] = x; });
  var materials = Store.find('mdm.item', function (i) { return i.company_id === co && i.status === 'active' && dtBool_(i.is_stocked) && i.base_uom === 'KGS'; });
  var stock = materials.map(function (i) { var bs = Store.find('purchase.stock_balance', function (b) { return b.item_id === i.id; }); return { id: i.id, name: i.name, kg: Math.round(bs.reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0) * 1000) / 1000, value: Ledger.r2(bs.reduce(function (s, b) { return s + dtNum_(b.value); }, 0)), rate: dtNum_(i.purchase_rate) || 0 }; }).filter(function (x) { return x.kg; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var rounds = Store.find('ops.collection_round', function (r) { return r.company_id === co && r.status === 'open'; }).map(function (r) { return { id: r.id, version: r.version, route: r.route, on: dtYmd_(r.round_on), vehicle: r.vehicle_no || '', driver: r.driver || '' }; });
  var tickets = Store.find('ops.weighing', function (t) { return t.company_id === co; }).sort(function (a, b) { return dtDay_(b.weighed_on) - dtDay_(a.weighed_on) || String(b.ticket_no).localeCompare(String(a.ticket_no)); }).slice(0, 60).map(function (t) { var pt = byP[t.point_id] || {}; return { id: t.id, no: t.ticket_no, on: dtYmd_(t.weighed_on), point: pt.name || '', party: pt.party || '', mode: pt.mode, item: (Store.get('mdm.item', t.item_id) || {}).name || '', gross: dtNum_(t.gross_kg), tare: dtNum_(t.tare_kg), net: dtNum_(t.net_kg), rate: dtNum_(t.rate), amount: Ledger.r2(dtNum_(t.net_kg) * dtNum_(t.rate)), poNo: t.purchase_order_id ? (Store.get('purchase.purchase_order', t.purchase_order_id) || {}).po_no || '' : '', soNo: t.sales_order_id ? (Store.get('sales.sales_order', t.sales_order_id) || {}).so_no || '' : '' }; });
  return { points: points, rounds: rounds, tickets: tickets, stock: stock, materials: materials.map(function (i) { return { id: i.id, name: i.name, rate: dtNum_(i.purchase_rate) || 0 }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }), parties: Store.find('mdm.party', function (x) { return x.company_id === co && x.status !== 'inactive'; }).map(function (x) { return { id: x.id, name: x.name }; }), services: dtIndItems_(user, 'service'), stores: dtIndStores_(user), routes: points.map(function (x) { return x.route; }).filter(function (r, i, a) { return a.indexOf(r) === i; }),
    can: { points: user.can('ops.collection_point.create'), round: user.can('ops.collection_round.create'), weigh: user.can('ops.weighing.create') } };
}
/** wst.pointSave {id, version, name, partyId, route, mode, serviceItemId, rate, address, status}. */
function apiWstPointSave_(p, user) {
  dtWstOn_(user); var x = p.id ? Store.get('ops.collection_point', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' }); if (!String(p.route || '').trim()) errs.push({ field: 'route', message: 'Name the route' });
  if (['buy', 'service'].indexOf(p.mode) < 0) errs.push({ field: 'mode', message: 'Pick one' });
  if (p.mode === 'buy' && !Store.find('mdm.vendor', function (v) { return v.party_id === p.partyId; }).length) errs.push({ field: 'partyId', message: 'Pick a vendor: we buy from this point' });
  if (p.mode === 'service' && !dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick a customer: we bill this point' });
  var sv = p.mode === 'service' ? Store.get('mdm.item', p.serviceItemId) : null; if (p.mode === 'service' && (!sv || sv.kind !== 'service')) errs.push({ field: 'serviceItemId', message: 'Pick the service billed' });
  if (p.mode === 'service' && !(dtPrNo_(p.rate) > 0)) errs.push({ field: 'rate', message: 'Enter ₹ a kg' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim(), party_id: p.partyId, route: String(p.route).trim(), mode: p.mode, service_item_id: sv ? sv.id : '', service_rate: p.mode === 'service' ? Ledger.r2(dtPrNo_(p.rate)) : '', address: String(p.address || '').trim(), status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'point_edit' : 'point_create', user, function (tx) { if (x) tx.update('ops.collection_point', x.id, row, p.version); else tx.insert('ops.collection_point', row); });
  return apiWstHome_({}, user);
}
/** wst.round {route, vehicle, driver} opens a round; {id, version, close: true} closes it. */
function apiWstRound_(p, user) {
  dtWstOn_(user);
  if (p.close) { var r = Store.get('ops.collection_round', p.id); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); Tx.run('round_close', user, function (tx) { tx.update('ops.collection_round', r.id, { status: 'closed' }, p.version); }); return apiWstHome_({}, user); }
  if (!String(p.route || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'route', message: 'Pick the route' }]);
  Tx.run('round_open', user, function (tx) { tx.insert('ops.collection_round', { route: String(p.route).trim(), round_on: dtDay_(), vehicle_no: String(p.vehicle || '').toUpperCase().replace(/\s+/g, ''), driver: String(p.driver || '').trim(), status: 'open' }); });
  return apiWstHome_({}, user);
}
/** wst.weigh {pointId, roundId, itemId, gross, tare, rate, locationId}: a ticket; bought → draft purchase order, served → draft order + stock at no cost. */
function apiWstWeigh_(p, user) {
  dtWstOn_(user); var pt = Store.get('ops.collection_point', p.pointId), it = Store.get('mdm.item', p.itemId), loc = Store.get('mdm.location', p.locationId), errs = [];
  if (!pt || pt.company_id !== user.companyId || pt.status !== 'active') errs.push({ field: 'pointId', message: 'Pick the collection point' });
  if (!it || !dtBool_(it.is_stocked)) errs.push({ field: 'itemId', message: 'Pick the material and grade' });
  if (!loc || loc.company_id !== user.companyId) errs.push({ field: 'locationId', message: 'Pick the store' });
  var g = dtPrNo_(p.gross), t = dtPrNo_(p.tare); if (!(g > 0)) errs.push({ field: 'gross', message: 'Enter the gross weight' }); if (!(t >= 0) || t >= g) errs.push({ field: 'tare', message: 'Below the gross weight' });
  var rate = pt && pt.mode === 'service' ? dtNum_(pt.service_rate) : dtPrNo_(p.rate); if (pt && pt.mode === 'buy' && !(rate > 0)) errs.push({ field: 'rate', message: 'Enter ₹ a kg' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var net = Math.round((g - t) * 1000) / 1000, po = null, so = null, mvId = '';
  if (pt.mode === 'buy') { var r = apiPoSave_({ vendorPartyId: pt.party_id, track: 'direct', lines: [{ item_id: it.id, qty: net, uom: it.base_uom, rate: rate }], remarks: 'Weighing ' + pt.name }, user); po = (r && (r.order || r)) || {}; }
  else so = dtIndOrder_(user, pt.party_id, [{ item_id: pt.service_item_id, qty: 1, amount: Ledger.r2(net * rate) }], 'Collection ' + pt.name + ' ' + net + ' kg');
  var id;
  Tx.run('weighing', user, function (tx) {
    if (pt.mode === 'service' && user.modules.X1 !== false) mvId = Stock.move(tx, user, [{ movement_type: 'receipt', date: dtDay_(), item_id: it.id, location_id: loc.id, qty_in: net, unit_cost: 0, source_table: 'ops.collection_point', source_id: pt.id }])[0].id;
    id = tx.insert('ops.weighing', { ticket_no: Numbers.next(tx, user, 'weighing'), round_id: p.roundId || '', point_id: pt.id, item_id: it.id, gross_kg: g, tare_kg: t, net_kg: net, rate: rate, location_id: loc.id, purchase_order_id: po ? po.id : '', sales_order_id: so ? so.id : '', stock_ledger_id: mvId, weighed_on: dtDay_(), status: 'weighed' }).id;
  });
  var out = apiWstHome_({}, user); out.ticket = out.tickets.filter(function (x) { return x.id === id; })[0]; return out;
}
