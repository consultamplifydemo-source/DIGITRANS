// Drop 21.6: bookings. Room 101 at ₹2,500 a night. Sharma books it from two days ago to today with a ₹2,000 UPI advance (a receipt
// on account). Another booking over one of those nights is refused; one from today (the check-out day) is not. They check in and
// check out today: 2 nights × ₹2,500 = ₹5,000, a draft order. A booking that never came is marked with a reason.
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('216'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ');
  check('off until DigiTrans switches the module on', !api('res.home', {}, tok.exec).ok);
  ok(api('modules.apply', { changes: [{ code: 'RES', on: true }] }, dt), 'mods');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const svc = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Room stay', hsn_sac: '996311', rate: 1 }, dt), 'svc').item;
  ok(api('items.verifyTax', { id: svc.id, version: Store.get('mdm.item', svc.id).version }, tok.acct), 'v');
  let h = ok(api('res.unitSave', { name: 'Room 101', kind: 'room', basis: 'night', rate: 2500, capacity: 2, serviceItemId: svc.id }, tok.exec), 'u');
  const room = h.units[0], day = n => dtYmd_(new Date(dtDay_().getTime() + n * 864e5));
  check('more guests than it takes are refused', !api('res.save', { unitId: room.id, partyId: s.cust.partyId, from: day(-2), to: day(0), guests: 3 }, tok.exec).ok);
  let b = ok(api('res.save', { unitId: room.id, partyId: s.cust.partyId, guest: 'Mr Sharma', phone: '9847216001', guests: 2, from: day(-2), to: day(0), advance: 2000, mode: 'upi', ref: 'UPI216' }, tok.exec), 'b1');
  check('booked: 2 nights × ₹2,500, ₹2,000 advance', /^BKG\//.test(b.no) && b.count === 2 && b.amount === 5000 && b.advance === 2000 && b.status === 'booked', b);
  const rc = Store.find('fin.receipt', r => r.party_id === s.cust.partyId)[0];
  check('the advance is a receipt on account', rc && Number(rc.amount) === 2000 && rc.mode === 'upi');
  let r = api('res.save', { unitId: room.id, partyId: s.cust.partyId, from: day(-1), to: day(1) }, tok.exec);
  check('a booking over one of those nights is refused', !r.ok && /is booked then/.test(err(r)), err(r));
  const b2 = ok(api('res.save', { unitId: room.id, partyId: s.cust.partyId, guest: 'Mr Nair', from: day(0), to: day(1) }, tok.exec), 'b2');
  check('a booking from the check-out day is fine', b2.status === 'booked');
  h = ok(api('res.home', {}, tok.exec), 'h');
  const g = h.grid[0].days, dd = n => new Date(dtDay_().getTime() + n * 864e5);
  check('the calendar holds the nights, not the check-out day for the first booking', (dd(-1).getMonth() !== dtDay_().getMonth() || g[dd(-1).getDate()].id === b.id) && g[dtDay_().getDate()].id === b2.id);
  b = ok(api('res.move', { id: b.id, version: Store.get('ops.booking', b.id).version, to: 'checked_in' }, tok.exec), 'in');
  check('checked in', b.status === 'checked_in');
  b = ok(api('res.move', { id: b.id, version: Store.get('ops.booking', b.id).version, to: 'checked_out', date: day(0) }, tok.exec), 'out');
  const so = Store.get('sales.sales_order', b.order.id);
  check('checked out: a draft order of ₹5,000 for 2 nights', b.status === 'checked_out' && so.status === 'draft' && Number(so.taxable_value) === 5000, so.taxable_value);
  r = api('res.move', { id: b2.id, version: Store.get('ops.booking', b2.id).version, to: 'no_show' }, tok.exec);
  check('did not come needs a reason', !r.ok);
  ok(api('res.move', { id: b2.id, version: Store.get('ops.booking', b2.id).version, to: 'no_show', reason: 'Not reachable' }, tok.exec), 'ns');
  check('a storekeeper cannot see bookings', !api('res.home', {}, tok.store).ok);
  ok(api('res.save', { unitId: room.id, partyId: s.cust.partyId, guest: 'Ms Rao', from: day(1), to: day(3) }, tok.exec), 'b3');
  const k = await uikit('216');
  ok(api('user.language', { lang: 'hi' }, tok.exec), 'hi');
  await k.signIn(s.login('exec'), s.pin.exec); await k.p.evaluate(() => { S.resTab = 'list'; }); await k.go('bookings', 1500);
  const txt = await k.text();
  check('Bookings (Hindi): Room 101 for Ms Rao', txt.includes('नई बुकिंग') && txt.includes('Room 101') && txt.includes('Ms Rao'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-list');
  await k.p.evaluate(() => { S.resTab = 'calendar'; drawBookings(); });
  check('the calendar fits a phone (it scrolls in its card)', await k.fits()); await k.shot('2-calendar');
  done(); process.exit(process.exitCode || 0);
})();
