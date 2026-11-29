/**
 * Drop 21.12: distribution (module DMS). Beats: the customers a salesperson visits on a weekday, in order; today's beat with
 * check-in (place from the phone when it allows) and what came of the visit, linked to the order taken there. Schemes on an item
 * (`mdm.scheme`, kinds percent_off and free_qty) applied to a draft order: % off once the line reaches the quantity, or so many free
 * for each so many bought (the free pieces are on the line at no charge); the line keeps `scheme_id` and `scheme_discount`.
 */
var DMS_ACTIONS = {
  'dms.home': { p: 'ops.beat_visit.view', fn: function (p, u) { return apiDmsHome_(p, u); } },
  'dms.beatSave': { any: ['ops.beat.create', 'ops.beat.edit'], fn: function (p, u) { return apiDmsBeatSave_(p, u); } },
  'dms.visit': { p: 'ops.beat_visit.create', fn: function (p, u) { return apiDmsVisit_(p, u); } },
  'dms.schemeSave': { any: ['mdm.scheme.create', 'mdm.scheme.edit'], fn: function (p, u) { return apiDmsSchemeSave_(p, u); } },
  'dms.apply': { p: 'sales.sales_order.edit', fn: function (p, u) { return apiDmsApply_(p, u); } }
};
dtIndRegister_(DMS_ACTIONS);
var DMS_DAYS_ = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
function dtDmsOn_(user) { dtIndOn_(user, 'DMS', 'ops.beat'); }
function dtDmsIds_(v) { return Array.isArray(v) ? v : String(v || '').replace(/[{}\[\]"]/g, '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
function dtDmsSchemes_(user, on) { var d = on || dtDay_(); return Store.find('mdm.scheme', function (s) { return s.company_id === user.companyId && s.status !== 'inactive' && ['percent_off', 'free_qty'].indexOf(s.scheme_kind) >= 0 && dtDay_(s.valid_from) <= d && dtDay_(s.valid_to) >= d; }); }
/** dms.home {day}: my beat for the day with each customer visited or not, my visits, every beat and scheme for managers. */
function apiDmsHome_(p, user) {
  dtDmsOn_(user); var day = p.day ? dtDateIn_(p.day) : dtDay_(); if (day === 'bad') day = dtDay_(); var wd = DMS_DAYS_[day.getDay()], ymd = dtYmd_(day);
  var beats = Store.find('ops.beat', function (b) { return b.company_id === user.companyId; }), visits = Store.find('ops.beat_visit', function (v) { return v.company_id === user.companyId && dtYmd_(v.visit_on) === ymd; });
  var mine = beats.filter(function (b) { return b.user_id === user.id && b.weekday === wd && b.status === 'active'; }), plan = [];
  mine.forEach(function (b) { dtDmsIds_(b.party_ids).forEach(function (pid) { var v = visits.filter(function (x) { return x.customer_party_id === pid && x.user_id === user.id; })[0]; plan.push({ beatId: b.id, beat: b.name, partyId: pid, name: dtParty_(pid).name || '', visited: v ? { outcome: v.outcome, at: new Date(v.checked_in_at).toISOString(), orderNo: v.sales_order_id ? (Store.get('sales.sales_order', v.sales_order_id) || {}).so_no || '' : '' } : null }); }); });
  var all = user.can('ops.beat.create');
  return { day: ymd, weekday: wd, plan: plan, done: plan.filter(function (x) { return x.visited; }).length,
    beats: all ? beats.map(function (b) { return { id: b.id, version: b.version, name: b.name, userId: b.user_id, user: (Store.get('mdm.user', b.user_id) || {}).display_name || '', weekday: b.weekday, partyIds: dtDmsIds_(b.party_ids), status: b.status }; }) : [],
    schemes: Store.find('mdm.scheme', function (s) { return s.company_id === user.companyId && ['percent_off', 'free_qty'].indexOf(s.scheme_kind) >= 0; }).map(function (s) { var ids = dtDmsIds_(s.item_ids); return { id: s.id, version: s.version, name: s.name, kind: s.scheme_kind, itemId: ids[0] || '', item: ids[0] ? (Store.get('mdm.item', ids[0]) || {}).name || '' : '', min: dtNum_(s.min_qty), value: dtNum_(s.value), from: dtYmd_(s.valid_from), to: dtYmd_(s.valid_to), status: s.status || 'active' }; }),
    customers: dtIndCustomers_(user), items: dtIndItems_(user), people: all ? dtUsersWith_(user, 'ops.beat_visit.create').map(function (u) { return { id: u.id, name: u.display_name }; }) : [],
    can: { beats: all, visit: user.can('ops.beat_visit.create'), schemes: user.can('mdm.scheme.create') } };
}
/** dms.beatSave {id, version, name, userId, weekday, partyIds: [...], status}. */
function apiDmsBeatSave_(p, user) {
  dtDmsOn_(user); var x = p.id ? Store.get('ops.beat', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  var u = Store.get('mdm.user', p.userId); if (!u || u.status !== 'active') errs.push({ field: 'userId', message: 'Pick the salesperson' });
  if (DMS_DAYS_.indexOf(p.weekday) < 0) errs.push({ field: 'weekday', message: 'Pick the day' });
  var ids = (p.partyIds || []).filter(function (id, i, a) { return id && a.indexOf(id) === i; }); if (!ids.length) errs.push({ field: 'partyIds', message: 'Add the customers' });
  ids.forEach(function (id) { if (!dtCustomerByParty_(id)) errs.push({ field: 'partyIds', message: 'Pick customers only' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim(), user_id: u.id, weekday: p.weekday, party_ids: ids.join(','), status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'beat_edit' : 'beat_create', user, function (tx) { if (x) tx.update('ops.beat', x.id, row, p.version); else tx.insert('ops.beat', row); });
  return apiDmsHome_({}, user);
}
/** dms.visit {beatId, partyId, outcome, note, lat, lng}: checked in at a customer; an order I made for them today is linked. */
function apiDmsVisit_(p, user) {
  dtDmsOn_(user); if (!dtCustomerByParty_(p.partyId)) throw new DtError('invalid', 'invalid', [{ field: 'partyId', message: 'Pick the customer' }]);
  if (['ordered', 'no_order', 'shop_closed'].indexOf(p.outcome) < 0) throw new DtError('invalid', 'invalid', [{ field: 'outcome', message: 'Pick what came of it' }]);
  var ymd = dtYmd_(dtDay_());
  if (Store.find('ops.beat_visit', function (v) { return v.user_id === user.id && v.customer_party_id === p.partyId && dtYmd_(v.visit_on) === ymd; }).length) throw new DtError('invalid', 'Visited already today');
  var so = p.outcome === 'ordered' ? Store.find('sales.sales_order', function (o) { return o.company_id === user.companyId && o.customer_party_id === p.partyId && o.created_by === user.id && dtYmd_(o.order_date) === ymd && o.status !== 'cancelled'; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); })[0] : null;
  if (p.outcome === 'ordered' && !so) throw new DtError('invalid', 'invalid', [{ field: 'outcome', message: 'Take the order first (Orders), then check in as ordered' }]);
  var lat = p.lat === '' || p.lat == null ? '' : Number(p.lat), lng = p.lng === '' || p.lng == null ? '' : Number(p.lng);
  Tx.run('beat_visit', user, function (tx) { tx.insert('ops.beat_visit', { beat_id: p.beatId || '', user_id: user.id, customer_party_id: p.partyId, visit_on: dtDay_(), checked_in_at: new Date(), lat: isFinite(lat) ? lat : '', lng: isFinite(lng) ? lng : '', outcome: p.outcome, sales_order_id: so ? so.id : '', note: String(p.note || '').trim() }); });
  return apiDmsHome_({}, user);
}
/** dms.schemeSave {id, version, name, kind: percent_off | free_qty, itemId, min, value, from, to, status}. */
function apiDmsSchemeSave_(p, user) {
  dtDmsOn_(user); var x = p.id ? Store.get('mdm.scheme', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (['percent_off', 'free_qty'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
  var it = Store.get('mdm.item', p.itemId); if (!it || it.company_id !== user.companyId) errs.push({ field: 'itemId', message: 'Pick the item' });
  var min = dtPrNo_(p.min), val = dtPrNo_(p.value); if (!(min > 0)) errs.push({ field: 'min', message: 'Enter the quantity' });
  if (!(val > 0) || (p.kind === 'percent_off' && val >= 100)) errs.push({ field: 'value', message: p.kind === 'percent_off' ? 'Under 100 %' : 'Enter how many free' });
  var a = dtDateIn_(p.from), b = dtDateIn_(p.to); if (!a || a === 'bad') errs.push({ field: 'from', message: 'Pick a date' }); if (!b || b === 'bad' || (a && a !== 'bad' && b < a)) errs.push({ field: 'to', message: 'On or after the start' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim(), scheme_kind: p.kind, item_ids: [it.id], value: val, min_qty: min, valid_from: a, valid_to: b, status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'scheme_edit' : 'scheme_create', user, function (tx) { if (x) tx.update('mdm.scheme', x.id, row, p.version); else tx.insert('mdm.scheme', row); });
  return apiDmsHome_({}, user);
}
/** dms.apply {orderId}: the schemes in force today put on a draft order (prices before tax); each line takes the best scheme of its item. */
function apiDmsApply_(p, user) {
  dtDmsOn_(user); var o = Store.get('sales.sales_order', p.orderId); if (!o || o.company_id !== user.companyId || o.status !== 'draft') throw new DtError('invalid', 'Pick a draft order');
  if (dtBool_(o.tax_inclusive)) throw new DtError('invalid', 'This order has prices with tax included: enter it before tax');
  var lines = Store.find('sales.so_line', function (l) { return l.sales_order_id === o.id; }).sort(function (a, b) { return dtNum_(a.line_no) - dtNum_(b.line_no); });
  if (lines.some(function (l) { return l.scheme_id; })) throw new DtError('invalid', 'Schemes are on this order already');
  var sch = dtDmsSchemes_(user), hits = [], any = false;
  var out = lines.map(function (l) {
    var qty = dtNum_(l.qty), rate = dtNum_(l.net_rate), amt = Ledger.r2(rate * qty), best = null;
    sch.filter(function (s) { return dtDmsIds_(s.item_ids).indexOf(l.item_id) >= 0 && qty >= dtNum_(s.min_qty); }).forEach(function (s) {
      var r = s.scheme_kind === 'percent_off' ? { qty: qty, amount: Ledger.r2(amt * (1 - dtNum_(s.value) / 100)), free: 0 } : (function () { var free = Math.floor(qty / dtNum_(s.min_qty)) * dtNum_(s.value); return { qty: qty + free, amount: amt, free: free }; })();
      var off = Ledger.r2(rate * r.qty - r.amount); if (!best || off > best.off) best = { s: s, r: r, off: off };
    });
    if (best) { any = true; hits.push({ item: (Store.get('mdm.item', l.item_id) || {}).name || '', scheme: best.s.name, free: best.r.free, off: best.off }); }
    return { line: { item_id: l.item_id, qty: best ? best.r.qty : qty, uom: l.uom_code, amount: best ? best.r.amount : amt }, scheme: best };
  });
  if (!any) throw new DtError('invalid', 'No scheme applies to this order');
  apiOrderSave_({ id: o.id, version: o.version, customerId: (dtCustomerByParty_(o.customer_party_id) || {}).id, customer_po_no: o.customer_po_no || '', lines: out.map(function (x) { return x.line; }) }, user);
  var fresh = Store.find('sales.so_line', function (l) { return l.sales_order_id === o.id; }).sort(function (a, b) { return dtNum_(a.line_no) - dtNum_(b.line_no); });
  Tx.run('scheme_apply', user, function (tx) { fresh.forEach(function (l, i) { var b = out[i] && out[i].scheme; if (b) tx.update('sales.so_line', l.id, { scheme_id: b.s.id, scheme_discount: b.off }); }); });
  var so = Store.get('sales.sales_order', o.id); return { orderNo: so.so_no, taxable: dtNum_(so.taxable_value), applied: hits };
}
