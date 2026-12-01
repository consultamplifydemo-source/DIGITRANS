/**
 * Drop 21.6: reservations and bookings (module RES). Bookable units (rooms, tables, halls, vehicles) with a rate a night or a day;
 * bookings with dates, guests and an advance (a receipt on account, set off against the bill); a month's availability by unit;
 * check-in, and check-out, which bills the stay (nights or days at the agreed rate) as a draft order.
 */
var BOOKING_ACTIONS = {
  'res.home': { p: 'ops.booking.view', fn: function (p, u) { return apiResHome_(p, u); } },
  'res.unitSave': { any: ['ops.bookable_unit.create', 'ops.bookable_unit.edit'], fn: function (p, u) { return apiResUnitSave_(p, u); } },
  'res.save': { any: ['ops.booking.create', 'ops.booking.edit'], fn: function (p, u) { return apiResSave_(p, u); } },
  'res.get': { p: 'ops.booking.view', fn: function (p, u) { return apiResGet_(p, u); } },
  'res.move': { p: 'ops.booking.edit', fn: function (p, u) { return apiResMove_(p, u); } }
};
dtIndRegister_(BOOKING_ACTIONS);
function dtResOn_(user) { dtIndOn_(user, 'RES', 'ops.booking'); }
/** The days a booking holds its unit: [first, last] (a night basis frees the check-out day). */
function dtResSpan_(unit, from, to) { return { a: dtDay_(from), b: unit.basis === 'night' ? new Date(dtDay_(to).getTime() - 864e5) : dtDay_(to) }; }
/** Nights or days to bill between two days. */
function dtResCount_(unit, from, to) { var d = Math.round((dtDay_(to) - dtDay_(from)) / 864e5); return unit.basis === 'night' ? Math.max(1, d) : d + 1; }
function dtResClash_(user, unit, from, to, notId) { return dtResHeld_(unit, from, to, notId); }
/** The first booking (provisional too) holding any of those days, or undefined. */
function dtResHeld_(unit, from, to, notId) {
  var s = dtResSpan_(unit, from, to);
  return Store.find('ops.booking', function (b) { if (b.unit_id !== unit.id || b.id === notId || ['cancelled', 'no_show'].indexOf(b.status) >= 0) return false; var t = dtResSpan_(unit, b.from_on, b.to_on); return t.a <= s.b && s.a <= t.b; })[0];
}
function dtResRow_(b) { var u = Store.get('ops.bookable_unit', b.unit_id) || {}; return { id: b.id, version: b.version, no: b.booking_no, unitId: b.unit_id, unit: u.name || '', basis: u.basis, partyId: b.customer_party_id, customer: dtParty_(b.customer_party_id).name || '', guest: b.guest_name || '', phone: b.phone || '', guests: dtNum_(b.guests) || '', from: dtYmd_(b.from_on), to: dtYmd_(b.to_on), rate: dtNum_(b.rate), count: dtResCount_(u, b.from_on, b.to_on), advance: b.advance_receipt_id ? dtNum_((Store.get('fin.receipt', b.advance_receipt_id) || {}).amount) : 0, orderNo: b.sales_order_id ? (Store.get('sales.sales_order', b.sales_order_id) || {}).so_no || '' : '', note: b.note || '', status: b.status }; }
/** res.home {month}: units, the month's bookings by unit (days held), and today's arrivals and departures. */
function apiResHome_(p, user) {
  dtResOn_(user); var month = /^\d{4}-\d{2}$/.test(String(p.month || '')) ? p.month : dtYmd_(dtDay_()).slice(0, 7), y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7)), first = new Date(y, m - 1, 1), last = new Date(y, m, 0), today = dtDay_();
  var units = Store.find('ops.bookable_unit', function (u) { return u.company_id === user.companyId; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), undefined, { numeric: true }); });
  var live = Store.find('ops.booking', function (b) { return b.company_id === user.companyId && ['cancelled', 'no_show'].indexOf(b.status) < 0; });
  var grid = units.filter(function (u) { return u.status === 'active'; }).map(function (u) { var days = {}; live.filter(function (b) { return b.unit_id === u.id; }).forEach(function (b) { var s = dtResSpan_(u, b.from_on, b.to_on); for (var d = new Date(Math.max(s.a, first)); d <= s.b && d <= last; d = new Date(d.getTime() + 864e5)) days[d.getDate()] = { id: b.id, no: b.booking_no, status: b.status }; }); return { id: u.id, name: u.name, days: days }; });
  var rows = Store.find('ops.booking', function (b) { return b.company_id === user.companyId && (p.all || ['booked', 'checked_in'].indexOf(b.status) >= 0); }).map(dtResRow_).sort(function (a, b) { return a.from.localeCompare(b.from); });
  return { month: month, daysIn: last.getDate(), today: dtYmd_(today), units: units.map(function (u) { return { id: u.id, version: u.version, name: u.name, kind: u.kind, basis: u.basis, rate: dtNum_(u.rate), capacity: dtNum_(u.capacity) || '', serviceItemId: u.service_item_id, status: u.status }; }), grid: grid, bookings: rows,
    arriving: rows.filter(function (r) { return r.status === 'booked' && r.from <= dtYmd_(today); }).length, leaving: rows.filter(function (r) { return r.status === 'checked_in' && r.to <= dtYmd_(today); }).length,
    customers: dtIndCustomers_(user), services: dtIndItems_(user, 'service'),
    can: { units: user.can('ops.bookable_unit.create'), book: user.can('ops.booking.create'), move: user.can('ops.booking.edit') } };
}
/** res.unitSave {id, version, name, kind, basis, rate, capacity, serviceItemId, status}. */
function apiResUnitSave_(p, user) {
  dtResOn_(user); var x = p.id ? Store.get('ops.bookable_unit', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  var name = String(p.name || '').trim(); if (!name) errs.push({ field: 'name', message: 'msg.required' });
  else if (Store.find('ops.bookable_unit', function (u) { return u.company_id === user.companyId && u.name.toLowerCase() === name.toLowerCase() && u.id !== (x && x.id); }).length) errs.push({ field: 'name', message: name + ' is there already' });
  if (['room', 'table', 'hall', 'vehicle', 'other'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
  if (['night', 'day'].indexOf(p.basis) < 0) errs.push({ field: 'basis', message: 'Pick one' });
  else if (x && x.basis !== p.basis && Store.find('ops.booking', function (b) { return b.unit_id === x.id && ['provisional', 'booked', 'checked_in'].indexOf(b.status) >= 0; }).length) errs.push({ field: 'basis', message: 'It has bookings: how it is charged changes once they are over' });   // review: night to day would make back-to-back stays share a day
  if (!(dtPrNo_(p.rate) > 0)) errs.push({ field: 'rate', message: 'Enter the rate' });
  var sv = Store.get('mdm.item', p.serviceItemId); if (!sv || sv.kind !== 'service') errs.push({ field: 'serviceItemId', message: 'Pick the service billed' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: name, kind: p.kind, basis: p.basis, rate: Ledger.r2(dtPrNo_(p.rate)), capacity: p.capacity ? Math.round(dtPrNo_(p.capacity)) : '', service_item_id: sv.id, status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'unit_edit' : 'unit_create', user, function (tx) { if (x) tx.update('ops.bookable_unit', x.id, row, p.version); else tx.insert('ops.bookable_unit', row); });
  return apiResHome_({}, user);
}
/** res.save {id, version, unitId, partyId, guest, phone, guests, from, to, rate, advance, mode, ref, note}: a booking; an advance becomes a receipt on account. */
function apiResSave_(p, user) {
  dtResOn_(user); var x = p.id ? Store.get('ops.booking', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (x && x.status !== 'booked') throw new DtError('invalid', 'Only a booking not yet checked in can be changed');
  var u = Store.get('ops.bookable_unit', p.unitId), a = dtDateIn_(p.from), b = dtDateIn_(p.to);
  if (!u || u.company_id !== user.companyId || u.status !== 'active') errs.push({ field: 'unitId', message: 'Pick what is booked' });
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick who pays' });
  if (!a || a === 'bad') errs.push({ field: 'from', message: 'Pick a date' });
  if (!b || b === 'bad' || (a && a !== 'bad' && (u && u.basis === 'night' ? b <= a : b < a))) errs.push({ field: 'to', message: u && u.basis === 'night' ? 'Check-out comes after check-in' : 'On or after the first day' });
  if (u && u.capacity && p.guests && dtPrNo_(p.guests) > dtNum_(u.capacity)) errs.push({ field: 'guests', message: u.name + ' takes ' + u.capacity });
  var rate = p.rate === '' || p.rate == null ? (u ? dtNum_(u.rate) : 0) : dtPrNo_(p.rate); if (!(rate > 0)) errs.push({ field: 'rate', message: 'Enter the rate' });
  if (!errs.length) { var c = dtResClash_(user, u, a, b, x && x.id); if (c) errs.push({ field: 'from', message: u.name + ' is booked then: ' + c.booking_no + ' (' + dtYmd_(c.from_on) + ' to ' + dtYmd_(c.to_on) + ')' }); }
  var adv = p.advance === '' || p.advance == null ? 0 : dtPrNo_(p.advance); if (!(adv >= 0)) errs.push({ field: 'advance', message: 'Enter the advance, or leave it blank' });
  if (adv > 0 && (p.mode || 'cash') !== 'cash' && !String(p.ref || '').trim()) errs.push({ field: 'ref', message: 'Enter the reference of the payment' });
  if (x && x.advance_receipt_id && adv) errs.push({ field: 'advance', message: 'An advance is taken already' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var recId = x ? x.advance_receipt_id || '' : '';
  if (adv > 0) recId = apiReceiptCreate_({ partyId: p.partyId, amount: adv, mode: p.mode || 'cash', instrument_no: String(p.ref || '').trim() }, user).id;
  var row = { unit_id: u.id, customer_party_id: p.partyId, guest_name: String(p.guest || '').trim(), phone: String(p.phone || '').replace(/[^0-9+]/g, ''), guests: p.guests ? Math.round(dtPrNo_(p.guests)) : '', from_on: a, to_on: b, rate: Ledger.r2(rate), advance_receipt_id: recId, note: String(p.note || '').trim() }, id = x ? x.id : null;
  Tx.run(x ? 'booking_edit' : 'booking_create', user, function (tx) { dtResGuard_(u, a, b, x && x.id); if (x) tx.update('ops.booking', x.id, row, p.version); else id = tx.insert('ops.booking', Object.assign(row, { booking_no: Numbers.next(tx, user, 'booking'), status: 'booked' })).id; });
  return apiResGet_({ id: id }, user);
}
function apiResGet_(p, user) { dtResOn_(user); var b = Store.get('ops.booking', p.id); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); var r = dtResRow_(b); r.amount = Ledger.r2(r.count * r.rate); return r; }
/** res.move {id, version, to: checked_in | checked_out | cancelled | no_show, date, reason}: check-out bills the stay as a draft order. */
function apiResMove_(p, user) {
  dtResOn_(user); var b = Store.get('ops.booking', p.id); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var u = Store.get('ops.bookable_unit', b.unit_id), from = { checked_in: ['booked'], checked_out: ['checked_in'], cancelled: ['booked'], no_show: ['booked'] }[p.to];
  if (!from) throw new DtError('invalid', 'Pick what to do'); if (from.indexOf(b.status) < 0) throw new DtError('invalid', 'This booking is ' + b.status.replace('_', ' '));
  var ch = { status: p.to }, out = null;
  if (p.to === 'checked_in') { if (dtDay_() < dtDay_(b.from_on)) throw new DtError('invalid', 'Check-in is on ' + dtYmd_(b.from_on)); ch.checked_in_at = new Date(); }
  if (['cancelled', 'no_show'].indexOf(p.to) >= 0) { if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]); ch.cancel_reason = String(p.reason).trim(); }
  if (p.to === 'checked_out') {
    var d = p.date ? dtDateIn_(p.date) : dtDay_(); if (d === 'bad' || d > dtDay_() || d < dtDay_(b.from_on)) throw new DtError('invalid', 'invalid', [{ field: 'date', message: 'Pick the day they left' }]);
    var to = u.basis === 'night' ? (d <= dtDay_(b.from_on) ? new Date(dtDay_(b.from_on).getTime() + 864e5) : d) : d, n = dtResCount_(u, b.from_on, to);
    out = dtIndOrder_(user, b.customer_party_id, [{ item_id: u.service_item_id, qty: n, amount: Ledger.r2(n * dtNum_(b.rate)) }], b.booking_no + ' ' + u.name + ' ' + dtYmd_(b.from_on) + ' to ' + dtYmd_(to));
    ch.to_on = to; ch.checked_out_at = new Date(); ch.sales_order_id = out.id;
  }
  Tx.run('booking_' + p.to, user, function (tx) { if (ch.to_on) dtResGuard_(u, b.from_on, ch.to_on, b.id); tx.update('ops.booking', b.id, ch, p.version); });   // review: a later check-out may not run into the next stay
  var r = apiResGet_({ id: b.id }, user); if (out) r.order = out; return r;
}
