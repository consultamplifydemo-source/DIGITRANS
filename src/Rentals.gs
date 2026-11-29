/**
 * Drop 21.1: rentals (module RNT). Rental items with rates a day, a week or a month; a rental takes goods to the customer's site,
 * is billed for the period so far (a draft order of the item's rent service), and comes back with any damage charged.
 */
var RENTAL_ACTIONS = {
  'rnt.home': { p: 'ops.rental.view', fn: function (p, u) { return apiRntHome_(p, u); } },
  'rnt.itemSave': { any: ['ops.rental_item.create', 'ops.rental_item.edit'], fn: function (p, u) { return apiRntItemSave_(p, u); } },
  'rnt.save': { any: ['ops.rental.create', 'ops.rental.edit'], fn: function (p, u) { return apiRntSave_(p, u); } },
  'rnt.get': { p: 'ops.rental.view', fn: function (p, u) { return apiRntGet_(p, u); } },
  'rnt.out': { p: 'ops.rental.handover', fn: function (p, u) { return apiRntOut_(p, u); } },
  'rnt.bill': { any: ['ops.rental.create', 'ops.rental.edit'], fn: function (p, u) { return apiRntBill_(p, u); } },
  'rnt.back': { p: 'ops.rental.handover', fn: function (p, u) { return apiRntBack_(p, u); } },
  'rnt.cancel': { any: ['ops.rental.create', 'ops.rental.edit'], fn: function (p, u) { return apiRntCancel_(p, u); } }
};
var INDUSTRY_ACTIONS = (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS) || {};   // files load in name order on Apps Script
Object.keys(RENTAL_ACTIONS).forEach(function (k) { INDUSTRY_ACTIONS[k] = RENTAL_ACTIONS[k]; });
function dtRntOn_(user) { dtIndOn_(user, 'RNT', 'ops.rental'); }
function dtRntItems_(user) { return Store.find('ops.rental_item', function (x) { return x.company_id === user.companyId; }).map(function (x) { var i = Store.get('mdm.item', x.item_id) || {}, s = Store.get('mdm.item', x.rent_item_id) || {}; return { id: x.id, version: x.version, itemId: i.id, item: i.name, uom: i.base_uom, rentItemId: s.id, rentItem: s.name, day: x.rate_day === '' ? null : dtNum_(x.rate_day), week: x.rate_week === '' ? null : dtNum_(x.rate_week), month: x.rate_month === '' ? null : dtNum_(x.rate_month), deposit: x.deposit === '' ? null : dtNum_(x.deposit), status: x.status }; }).sort(function (a, b) { return String(a.item).localeCompare(String(b.item)); }); }
function dtRntRow_(r) { var lines = Store.find('ops.rental_line', function (l) { return l.rental_id === r.id; }); return { id: r.id, no: r.rental_no, customer: dtParty_(r.customer_party_id).name || '', from: dtYmd_(r.from_on), to: r.to_on ? dtYmd_(r.to_on) : '', status: r.status, billedTo: r.billed_to ? dtYmd_(r.billed_to) : '', late: r.status === 'out' && r.to_on && dtDay_(r.to_on) < dtDay_(), pieces: lines.reduce(function (s, l) { return s + dtNum_(l.qty); }, 0) }; }
function apiRntHome_(p, user) {
  dtRntOn_(user);
  var rows = Store.find('ops.rental', function (r) { return r.company_id === user.companyId && (p.all || ['draft', 'out', 'returned'].indexOf(r.status) >= 0); }).map(dtRntRow_).sort(function (a, b) { return b.from.localeCompare(a.from); });
  return { rentals: rows, items: dtRntItems_(user), goods: dtIndItems_(user, 'goods'), services: dtIndItems_(user, 'service'), customers: dtIndCustomers_(user), stores: dtIndStores_(user),
    can: { items: user.can('ops.rental_item.create'), create: user.can('ops.rental.create'), handover: user.can('ops.rental.handover') } };
}
/** rnt.itemSave {id, version, itemId, rentItemId, day, week, month, deposit, status}. */
function apiRntItemSave_(p, user) {
  dtRntOn_(user); var x = p.id ? Store.get('ops.rental_item', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  var it = Store.get('mdm.item', p.itemId), sv = Store.get('mdm.item', p.rentItemId);
  if (!it || it.kind === 'service') errs.push({ field: 'itemId', message: 'Pick the goods rented out' }); if (!sv || sv.kind !== 'service') errs.push({ field: 'rentItemId', message: 'Pick the service the rent is billed as' });
  var n = function (v) { return v === '' || v == null ? '' : Ledger.r2(dtPrNo_(v)); }, day = n(p.day), week = n(p.week), month = n(p.month);
  if (day === '' && week === '' && month === '') errs.push({ field: 'day', message: 'Give at least one rate' });
  if (!x && it && Store.find('ops.rental_item', function (y) { return y.item_id === it.id && y.company_id === user.companyId; }).length) errs.push({ field: 'itemId', message: 'This item is already set up for rent' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { item_id: it.id, rent_item_id: sv.id, rate_day: day, rate_week: week, rate_month: month, deposit: n(p.deposit), status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'rental_item_edit' : 'rental_item_create', user, function (tx) { if (x) tx.update('ops.rental_item', x.id, row, p.version); else tx.insert('ops.rental_item', row); });
  return apiRntHome_({}, user);
}
function dtRntOf_(id, user) { var r = Store.get('ops.rental', id); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return r; }
/** rnt.save {id, version, customerPartyId, from, to, locationId, deposit, note, lines: [{rentalItemId, qty, basis}]}: a draft. */
function apiRntSave_(p, user) {
  dtRntOn_(user); var r = p.id ? dtRntOf_(p.id, user) : null, errs = []; if (r && r.status !== 'draft') throw new DtError('invalid', 'Only a draft rental can be changed');
  var pt = Store.get('mdm.party', p.customerPartyId); if (!pt || !dtCustomerByParty_(pt.id)) errs.push({ field: 'customerPartyId', message: 'Pick the customer' });
  var a = dtDateIn_(p.from), b = p.to ? dtDateIn_(p.to) : ''; if (!a || a === 'bad') errs.push({ field: 'from', message: 'Pick a date' }); if (b === 'bad' || (b && a && a !== 'bad' && b < a)) errs.push({ field: 'to', message: 'On or after the first day' });
  var loc = Store.get('mdm.location', p.locationId); if (!loc || loc.company_id !== user.companyId) errs.push({ field: 'locationId', message: 'Pick the store' });
  var items = {}; dtRntItems_(user).forEach(function (x) { items[x.id] = x; });
  var lines = (p.lines || []).filter(function (l) { return l.rentalItemId; }).map(function (l, i) { var x = items[l.rentalItemId], q = dtPrNo_(l.qty), rate = x ? x[l.basis] : null; if (!x || x.status !== 'active') errs.push({ field: 'line' + i, message: 'Pick an item set up for rent' }); else if (rate == null) errs.push({ field: 'line' + i, message: 'No ' + l.basis + ' rate for ' + x.item }); if (!(q > 0)) errs.push({ field: 'line' + i, message: 'How many' }); return { rental_item_id: l.rentalItemId, qty: q, basis: l.basis, rate: rate || 0, out_qty: 0, returned_qty: 0 }; });
  if (!lines.length) errs.push({ field: 'lines', message: 'Add what is rented' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var id, dep = p.deposit === '' || p.deposit == null ? lines.reduce(function (s, l) { var x = items[l.rental_item_id]; return s + (x && x.deposit ? x.deposit * l.qty : 0); }, 0) : Ledger.r2(dtPrNo_(p.deposit));
  Tx.run(r ? 'rental_edit' : 'rental_create', user, function (tx) {
    var head = { customer_party_id: pt.id, from_on: a, to_on: b || '', location_id: loc.id, deposit: dep, note: String(p.note || '').trim() };
    if (r) { tx.update('ops.rental', r.id, head, p.version); id = r.id; Store.find('ops.rental_line', function (l) { return l.rental_id === r.id; }).forEach(function (l) { tx.update('ops.rental_line', l.id, { deleted_at: new Date() }); }); }
    else id = tx.insert('ops.rental', Object.assign(head, { rental_no: Numbers.next(tx, user, 'rental'), status: 'draft' })).id;
    lines.forEach(function (l) { tx.insert('ops.rental_line', Object.assign({ rental_id: id }, l)); });
  });
  return apiRntGet_({ id: id }, user);
}
function dtRntLines_(id) { return Store.find('ops.rental_line', function (l) { return l.rental_id === id && !l.deleted_at; }); }
function apiRntGet_(p, user) {
  dtRntOn_(user); var r = dtRntOf_(p.id, user), items = {}; dtRntItems_(user).forEach(function (x) { items[x.id] = x; });
  var bills = Store.find('ops.rental_bill', function (b) { return b.rental_id === r.id; }).map(function (b) { var o = b.sales_order_id ? Store.get('sales.sales_order', b.sales_order_id) : null; return { from: dtYmd_(b.period_from), to: dtYmd_(b.period_to), amount: dtNum_(b.amount), orderId: o ? o.id : '', orderNo: o ? o.so_no : '' }; }).sort(function (a, b) { return a.from.localeCompare(b.from); });
  return Object.assign(dtRntRow_(r), { version: r.version, customerPartyId: r.customer_party_id, locationId: r.location_id, location: (Store.get('mdm.location', r.location_id) || {}).name || '', deposit: dtNum_(r.deposit), note: r.note || '',
    lines: dtRntLines_(r.id).map(function (l) { var x = items[l.rental_item_id] || {}; return { id: l.id, rentalItemId: l.rental_item_id, item: x.item, uom: x.uom, qty: dtNum_(l.qty), basis: l.basis, rate: dtNum_(l.rate), out: dtNum_(l.out_qty), back: dtNum_(l.returned_qty), damage: l.damage_amount === '' ? 0 : dtNum_(l.damage_amount), damageNote: l.damage_note || '' }; }),
    bills: bills, today: dtYmd_(dtDay_()), can: { edit: r.status === 'draft' && user.can('ops.rental.create'), out: r.status === 'draft' && user.can('ops.rental.handover'), bill: r.status === 'out' && user.can('ops.rental.create'), back: r.status === 'out' && user.can('ops.rental.handover'), cancel: r.status === 'draft' } });
}
/** rnt.out {id, version}: the goods leave the store for the customer's site. */
function apiRntOut_(p, user) {
  dtRntOn_(user); var r = dtRntOf_(p.id, user); if (r.status !== 'draft') throw new DtError('invalid', 'Only a draft rental is handed over');
  var items = {}, pt = Store.get('mdm.party', r.customer_party_id), date = dtDay_(); dtRntItems_(user).forEach(function (x) { items[x.id] = x; });
  Tx.run('rental_out', user, function (tx) {
    var site = dtIndSiteLoc_(tx, user, pt);
    dtRntLines_(r.id).forEach(function (l) { var it = items[l.rental_item_id]; var out = Stock.move(tx, user, [{ movement_type: 'transfer_out', date: date, item_id: it.itemId, location_id: r.location_id, qty_out: dtNum_(l.qty), source_table: 'ops.rental', source_id: r.id }])[0]; Stock.follow(tx, user, out, { movement_type: 'transfer_in', date: date, item_id: it.itemId, location_id: site.id, source_table: 'ops.rental', source_id: r.id }); tx.update('ops.rental_line', l.id, { out_qty: dtNum_(l.qty) }); });
    tx.update('ops.rental', r.id, { status: 'out', site_location_id: site.id }, p.version);
  });
  return apiRntGet_({ id: r.id }, user);
}
/** How many periods of a basis a stretch of days makes: days; whole weeks begun; months of 30 days begun. */
function dtRntPeriods_(basis, days) { return basis === 'week' ? Math.ceil(days / 7) : basis === 'month' ? Math.ceil(days / 30) : days; }
/** The bill for the days after the last bill up to a day: per line, pieces still out × rate × periods; plus damage charges given. */
function dtRntBillPlan_(user, r, upto, extra) {
  var start = r.billed_to ? dtAddDays_(dtDay_(r.billed_to), 1) : dtDay_(r.from_on), items = {}; dtRntItems_(user).forEach(function (x) { items[x.id] = x; });
  if (upto < start) return { lines: [], from: start, to: upto, amount: 0 };
  var days = dtIndDays_(start, upto), by = {}, total = 0;
  dtRntLines_(r.id).forEach(function (l) { var it = items[l.rental_item_id], pieces = dtNum_(l.out_qty) - dtNum_(l.returned_qty) + (extra && extra[l.id] ? extra[l.id] : 0); if (!(pieces > 0)) return; var per = dtRntPeriods_(l.basis, days), amt = Ledger.r2(pieces * dtNum_(l.rate) * per); var k = it.rentItemId; by[k] = by[k] || { item_id: k, qty: 0, amount: 0 }; by[k].qty += pieces * per; by[k].amount = Ledger.r2(by[k].amount + amt); total += amt; });
  return { lines: Object.keys(by).map(function (k) { return by[k]; }), from: start, to: upto, amount: Ledger.r2(total), days: days };
}
function dtRntBillNow_(user, r, upto, extraLines, extraPieces) {
  var plan = dtRntBillPlan_(user, r, upto, extraPieces), lines = plan.lines.concat(extraLines || []); if (!lines.some(function (l) { return dtNum_(l.amount) > 0; })) return null;
  var o = dtIndOrder_(user, r.customer_party_id, lines, r.rental_no + ' ' + dtYmd_(plan.from) + '/' + dtYmd_(plan.to));
  Tx.run('rental_bill', user, function (tx) { tx.insert('ops.rental_bill', { rental_id: r.id, period_from: plan.from, period_to: plan.to, amount: Ledger.r2(lines.reduce(function (s, l) { return s + dtNum_(l.amount); }, 0)), sales_order_id: o.id }); tx.update('ops.rental', r.id, { billed_to: plan.to }); });
  return o;
}
/** rnt.bill {id, upto}: a draft order for the days since the last bill. */
function apiRntBill_(p, user) {
  dtRntOn_(user); var r = dtRntOf_(p.id, user); if (r.status !== 'out') throw new DtError('invalid', 'Only goods that are out are billed');
  var upto = p.upto ? dtDateIn_(p.upto) : dtDay_(); if (upto === 'bad' || upto > dtDay_()) throw new DtError('invalid', 'invalid', [{ field: 'upto', message: 'Up to today at most' }]);
  var o = dtRntBillNow_(user, r, upto); if (!o) throw new DtError('invalid', 'Nothing to bill: it is billed up to ' + dtYmd_(r.billed_to));
  var out = apiRntGet_({ id: r.id }, user); out.made = o; return out;
}
/** rnt.back {id, version, lines: [{id, qty, damage, note}], date}: goods come back; what was out until that day is billed with any damage. */
function apiRntBack_(p, user) {
  dtRntOn_(user); var r = dtRntOf_(p.id, user); if (r.status !== 'out') throw new DtError('invalid', 'Nothing is out on this rental');
  var date = p.date ? dtDateIn_(p.date) : dtDay_(); if (date === 'bad' || date > dtDay_() || date < dtDay_(r.from_on)) throw new DtError('invalid', 'invalid', [{ field: 'date', message: 'Pick the day it came back' }]);
  var lines = dtRntLines_(r.id), items = {}, errs = [], got = {}; dtRntItems_(user).forEach(function (x) { items[x.id] = x; });
  (p.lines || []).forEach(function (x) { var l = lines.filter(function (y) { return y.id === x.id; })[0], q = dtPrNo_(x.qty); if (!l) return; var left = dtNum_(l.out_qty) - dtNum_(l.returned_qty); if (q < 0 || q > left + 1e-9) errs.push({ field: 'b_' + l.id, message: 'At most ' + left }); got[l.id] = { q: q, dmg: x.damage === '' || x.damage == null ? 0 : Ledger.r2(dtPrNo_(x.damage)), note: String(x.note || '').trim() }; if (got[l.id].dmg > 0 && !got[l.id].note) errs.push({ field: 'n_' + l.id, message: 'Say what was damaged' }); });
  if (!Object.keys(got).some(function (k) { return got[k].q > 0; })) errs.push({ field: 'lines', message: 'How many came back' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  // the days up to the return are billed on what was out, then the pieces come back
  var dmgLines = [], o = null; Object.keys(got).forEach(function (id) { var l = lines.filter(function (y) { return y.id === id; })[0], it = items[l.rental_item_id]; if (got[id].dmg > 0) dmgLines.push({ item_id: it.rentItemId, qty: 1, amount: got[id].dmg }); });
  if (!r.billed_to || dtDay_(r.billed_to) < date) o = dtRntBillNow_(user, Store.get('ops.rental', r.id), date, dmgLines);
  else if (dmgLines.length) o = dtIndOrder_(user, r.customer_party_id, dmgLines, r.rental_no + ' damage');
  r = Store.get('ops.rental', r.id);
  Tx.run('rental_back', user, function (tx) {
    var all = true;
    lines.forEach(function (l) { var g = got[l.id], it = items[l.rental_item_id]; if (g && g.q > 0) { var mv = Stock.move(tx, user, [{ movement_type: 'transfer_out', date: date, item_id: it.itemId, location_id: r.site_location_id, qty_out: g.q, source_table: 'ops.rental', source_id: r.id }])[0]; Stock.follow(tx, user, mv, { movement_type: 'transfer_in', date: date, item_id: it.itemId, location_id: r.location_id, source_table: 'ops.rental', source_id: r.id }); }
      var back = dtNum_(l.returned_qty) + (g ? g.q : 0); if (g) tx.update('ops.rental_line', l.id, { returned_qty: back, damage_amount: Ledger.r2(dtNum_(l.damage_amount) + g.dmg), damage_note: [l.damage_note, g.note].filter(Boolean).join('; ') }); if (back < dtNum_(l.out_qty) - 1e-9) all = false; });
    if (all) tx.update('ops.rental', r.id, { status: 'returned', to_on: date });
  });
  var out = apiRntGet_({ id: r.id }, user); out.made = o; return out;
}
function apiRntCancel_(p, user) { dtRntOn_(user); var r = dtRntOf_(p.id, user); if (r.status !== 'draft') throw new DtError('invalid', 'Only a draft rental can be cancelled'); Tx.run('rental_cancel', user, function (tx) { tx.update('ops.rental', r.id, { status: 'cancelled' }, p.version); }); return apiRntHome_({}, user); }
