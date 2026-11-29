// Drop 21.7: appointments. Monday 30 November 2026, 8 am. Dr Anita sees people Monday to Saturday, 09:00 to 13:00; a consultation
// takes 30 minutes at ₹500. Free slots: 09:00 to 12:30 (8). Sharma takes 09:00; 09:15 is then refused and the first free is 09:30.
// Sunday has none. At 09:40 the consultation is done: a draft order of ₹500. Nair, booked at 10:00, did not come (a reason).
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = (ymd, hm) => { shift = new Real(ymd + 'T' + hm + ':00+05:30').getTime() - Real.now(); };
at('2026-11-30', '08:00');
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('217'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ');
  check('off until DigiTrans switches the module on', !api('apt.home', {}, tok.exec).ok);
  ok(api('modules.apply', { changes: [{ code: 'APT', on: true }] }, dt), 'mods');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const svc = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Consultation', hsn_sac: '999312', rate: 1 }, dt), 'svc').item;
  ok(api('items.verifyTax', { id: svc.id, version: Store.get('mdm.item', svc.id).version }, tok.acct), 'v');
  let h = ok(api('apt.providerSave', { name: 'Dr Anita', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'], start: '09:00', end: '13:00' }, tok.exec), 'p');
  h = ok(api('apt.serviceSave', { itemId: svc.id, minutes: 30, price: 500 }, tok.exec), 's');
  const pv = h.providers[0], sv = h.services[0];
  let sl = ok(api('apt.slots', { providerId: pv.id, serviceId: sv.id, on: '2026-11-30' }, tok.exec), 'sl').slots;
  check('Monday: 09:00 to 12:30, 15 minutes apart', sl[0] === '09:00' && sl[sl.length - 1] === '12:30' && sl.length === 15, sl);
  check('Sunday has none', ok(api('apt.slots', { providerId: pv.id, serviceId: sv.id, on: '2026-12-06' }, tok.exec), 'su').slots.length === 0);
  const a = ok(api('apt.book', { providerId: pv.id, serviceId: sv.id, partyId: s.cust.partyId, phone: '9847217001', on: '2026-11-30', at: '09:00' }, tok.exec), 'a1');
  check('booked at 09:00 with a number', /^APT\//.test(a.no) && a.status === 'booked' && a.price === 500);
  let r = api('apt.book', { providerId: pv.id, serviceId: sv.id, partyId: s.cust.partyId, on: '2026-11-30', at: '09:15' }, tok.exec);
  check('09:15 is refused: it runs into 09:00', !r.ok && /not free/.test(err(r)), err(r));
  sl = ok(api('apt.slots', { providerId: pv.id, serviceId: sv.id, on: '2026-11-30' }, tok.exec), 'sl2').slots;
  check('the first free is 09:30', sl[0] === '09:30', sl);
  const nair = s.customer('Nair', '9847217002');
  const b = ok(api('apt.book', { providerId: pv.id, serviceId: sv.id, partyId: nair.partyId, on: '2026-11-30', at: '10:00' }, tok.exec), 'a2');
  at('2026-11-30', '09:40'); Store._memo = {}; tok.exec = ok(api('auth.signIn', { login: s.login('exec'), secret: s.pin.exec }), 'si').token;
  let x = ok(api('apt.move', { id: a.id, version: Store.get('ops.appointment', a.id).version, to: 'arrived' }, tok.exec), 'arr');
  x = ok(api('apt.move', { id: a.id, version: Store.get('ops.appointment', a.id).version, to: 'done' }, tok.exec), 'done');
  const so = Store.get('sales.sales_order', x.order.id);
  check('done: a draft order of ₹500 to Sharma', x.status === 'done' && so.status === 'draft' && Number(so.taxable_value) === 500 && so.customer_party_id === s.cust.partyId, so.taxable_value);
  check('did not come needs a reason', !api('apt.move', { id: b.id, version: b.version, to: 'no_show' }, tok.exec).ok);
  ok(api('apt.move', { id: b.id, version: Store.get('ops.appointment', b.id).version, to: 'no_show', reason: 'No answer' }, tok.exec), 'ns');
  check('slots before now are left out today', ok(api('apt.slots', { providerId: pv.id, serviceId: sv.id, on: '2026-11-30' }, tok.exec), 'sl3').slots[0] === '09:45');
  ok(api('apt.book', { providerId: pv.id, serviceId: sv.id, partyId: s.cust.partyId, phone: '9847217001', on: '2026-11-30', at: '11:00' }, tok.exec), 'a3');
  const k = await uikit('217');
  ok(api('user.language', { lang: 'ml' }, tok.exec), 'ml');
  await k.signIn(s.login('exec'), s.pin.exec); await k.go('appointments', 1500);
  const txt = await k.text();
  check('The day (Malayalam): 09:00, 10:00 and 11:00 with Dr Anita', txt.includes('പുതിയ അപ്പോയിന്റ്മെന്റ്') && txt.includes('11:00') && txt.includes('Dr Anita'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-day');
  done(); process.exit(process.exitCode || 0);
})();
