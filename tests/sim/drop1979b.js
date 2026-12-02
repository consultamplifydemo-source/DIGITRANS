// Drop 19.79: the booking page finished. Monday 30 November 2026, 8 am; Dr Anita 09:00–13:00 Monday to Saturday; Room 101 by the night.
// A customer abroad gives a UAE mobile; a device may hold as many waiting requests as a phone; from the status link the customer
// changes the time (it waits for confirmation again, the old time freed) or cancels (the people who decide are told).
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = (ymd, hm) => { shift = new Real(ymd + 'T' + hm + ':00+05:30').getTime() - Real.now(); if (typeof Store !== 'undefined') Store._memo = {}; };
at('2026-11-30', '08:00');
const { check, done, signInAs } = require('./lib.js');
const sales19 = require('./sales19.js');
const s = sales19('979'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ') || (r.error || '') + ' ' + (r.message || '');
const login = 'cash979b@demo.in', cu = ok(api('users.save', { name: 'Ravi', login, roles: ['CASHIER'] }, dt), 'u'); tok.cash = signInAs(login, cu.tempPin, '310979');
const uCash = Store.find('mdm.user', x => x.login === login)[0];
const resign = () => { tok.cash = ok(api('auth.signIn', { login, secret: '310979' }), 'si').token; tok.exec = ok(api('auth.signIn', { login: s.login('exec'), secret: s.pin.exec }), 'si').token; };
const dtNow = () => ok(api('auth.signIn', { login: 'digitrans.admin', secret: '730519' }), 'si dt').token;
const setS = (key, value) => { const d = dtNow(), x = ok(api('settings.list', {}, d), 's').settings.find(y => y.key === key); return ok(api('settings.save', { key, version: x.version, value }, d), 'set ' + key); };
const notes = u => Store.find('wf.notification', n => n.recipient_id === u.id).map(n => n.body);
ok(api('modules.apply', { changes: [{ code: 'APT', on: true }, { code: 'RES', on: true }] }, dt), 'mods');
const token = /[?&]book=([A-Za-z0-9_\-]+)/.exec(ok(api('book.link', {}, tok.exec), 'link').url)[1];
ok(api('book.customerSave', { customerId: s.customer('Walk-in online', '9847979999').id }, tok.exec), 'walk');
setS('book.online', 'yes');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
const svcItem = (name, sac) => { const i = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name, hsn_sac: sac, rate: 1 }, dt), 'svc').item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, tok.acct), 'v'); return i; };
const consult = svcItem('Consultation', '999312'), stay = svcItem('Room stay', '996311');
ok(api('apt.providerSave', { name: 'Dr Anita', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'], start: '09:00', end: '13:00' }, tok.exec), 'p');
let h = ok(api('apt.serviceSave', { itemId: consult.id, minutes: 30, price: 500 }, tok.exec), 's');
const pv = h.providers[0], sv = h.services[0];
const room = ok(api('res.unitSave', { name: 'Room 101', kind: 'room', basis: 'night', rate: 2500, capacity: 2, serviceItemId: stay.id }, tok.exec), 'u').units[0];
const ask = (x) => api('portal.b.request', Object.assign({ token, kind: 'appt', serviceId: sv.id, providerId: pv.id, on: '2026-12-01', name: 'Asha' }, x));
const stTok = r => /[?&]bs=([A-Za-z0-9_\-]+)/.exec(r.data.statusUrl)[1];

// ---------- mobiles of other countries
const home = ok(api('portal.b.home', { token }), 'home');
check('the page gets the countries with their dialling codes, India first', home.countries[0].code === 'IN' && home.countries[0].dial === '91' && home.countries.some(c => c.code === 'AE' && c.dial === '971'), home.countries.slice(0, 2));
let r = ask({ at: '09:00', country: 'AE', phone: '50 123 4567', device: 'dev-A' });
check('a UAE mobile is taken in international form', r.ok && Store.find('ops.appointment', x => x.requested_phone === '+971501234567').length === 1, err(r));
const a1 = Store.find('ops.appointment', x => x.requested_phone === '+971501234567')[0], t1 = stTok(r);
check('the device is kept only as a hash', a1.request_device_hash && a1.request_device_hash !== 'dev-A' && !JSON.stringify(a1).includes('dev-A'), a1.request_device_hash);

// ---------- a limit per device (as per phone: 2 waiting)
check('a second request from the same device, another mobile: taken', ask({ at: '09:30', phone: '9847979002', device: 'dev-A' }).ok);
r = ask({ at: '10:00', phone: '9847979003', device: 'dev-A' });
check('a third waiting request from the same device is refused', !r.ok && /waiting for confirmation already/.test(err(r)), err(r));
check('another device is not held back', ask({ at: '10:00', phone: '9847979003', device: 'dev-B' }).ok);

// ---------- change the time from the status link
const sl = ok(api('portal.b.slots', { token: t1, serviceId: sv.id, providerId: pv.id, on: '2026-12-01' }), 'slots from the status link').slots;
check('from the status link, the free times are offered, its own time among them', sl.includes('09:00') && sl.includes('11:00') && !sl.includes('09:30'), sl);
const before = notes(uCash).length;
r = api('portal.b.move', { token: t1, on: '2026-12-01', at: '09:30' });
check('a move onto another request\'s time is refused', !r.ok && /not free|just taken/.test(err(r)), err(r));
at('2026-11-30', '08:40'); resign();
r = api('portal.b.move', { token: t1, on: '2026-12-01', at: '11:00' });
let a = Store.get('ops.appointment', a1.id);
check('moved to 11:00, still waiting, asked of level 1 again', r.ok && a.start_time === '11:00' && a.status === 'provisional' && Number(a.esc_level) === 1 && !!a.changed_online_at, err(r) || a);
check('the people who decide are told it was changed', notes(uCash).length === before + 1 && /changed online/.test(notes(uCash).slice(-1)[0]), notes(uCash).slice(-1));
check('09:00 is free again', ok(api('apt.slots', { providerId: pv.id, serviceId: sv.id, on: '2026-12-01' }, tok.exec), 's').slots.includes('09:00'));
let stt = ok(api('portal.b.status', { token: t1 }), 'st');
check('the status page shows the new time, waiting', stt.when === '2026-12-01 11:00' && stt.status === 'provisional' && stt.canChange === true && stt.canCancel === true, stt);

// ---------- a confirmed one changed goes back to waiting
resign();
ok(api('book.decide', { table: 'ops.appointment', id: a1.id, decision: 'confirm' }, tok.cash), 'confirm');
check('confirmed', Store.get('ops.appointment', a1.id).status === 'booked');
r = api('portal.b.move', { token: t1, on: '2026-12-02', at: '12:00' });
a = Store.get('ops.appointment', a1.id);
check('a confirmed appointment changed waits for confirmation again, the customer kept', r.ok && a.status === 'provisional' && a.start_time === '12:00' && dtYmd_(a.appt_on) === '2026-12-02' && !!a.customer_party_id && !a.decided_by, err(r) || a);
check('the person who confirmed it is told', notes(uCash).slice(-1)[0] && /changed online/.test(notes(uCash).slice(-1)[0]));

// ---------- cancel
r = api('portal.b.cancel', { token: t1 });
a = Store.get('ops.appointment', a1.id);
check('cancelled by the customer', r.ok && a.status === 'cancelled' && !!a.cancelled_online_at && !a.decline_reason, err(r) || a);
stt = ok(api('portal.b.status', { token: t1 }), 'st2');
check('the status page says Cancelled, nothing more to do', stt.status === 'cancelled' && !stt.canChange && !stt.canCancel, stt);
check('the people who decide are told it was cancelled', /cancelled online/.test(notes(uCash).slice(-1)[0] || ''), notes(uCash).slice(-1));
check('cancelling twice is refused', !api('portal.b.cancel', { token: t1 }).ok);
check('12:00 on 2 December is free again', ok(api('apt.slots', { providerId: pv.id, serviceId: sv.id, on: '2026-12-02' }, tok.exec), 's').slots.includes('12:00'));

// ---------- a stay: change days, clash refused; after it starts nothing changes
r = api('portal.b.request', { token, kind: 'stay', unitId: room.id, from: '2026-12-05', to: '2026-12-07', name: 'Ben', phone: '9847979010', device: 'dev-C' });
const b1 = Store.find('ops.booking', x => x.requested_phone === '+919847979010')[0], t2 = stTok(r);
api('portal.b.request', { token, kind: 'stay', unitId: room.id, from: '2026-12-09', to: '2026-12-10', name: 'Cara', phone: '9847979011', device: 'dev-D' });
check('days from the status link', ok(api('portal.b.days', { token: t2, unitId: room.id, month: '2026-12' }), 'd').free.includes('2026-12-05'));
r = api('portal.b.move', { token: t2, from: '2026-12-08', to: '2026-12-10' });
check('a stay moved onto another request\'s night is refused', !r.ok && /not free|just taken/.test(err(r)), err(r));
r = api('portal.b.move', { token: t2, from: '2026-12-06', to: '2026-12-08' });
check('the stay moved to 6 to 8 December', r.ok && dtYmd_(Store.get('ops.booking', b1.id).from_on) === '2026-12-06', err(r));
at('2026-12-06', '09:00');
r = api('portal.b.cancel', { token: t2 });
check('once it has started it cannot be cancelled from the page', !r.ok && /call/i.test(err(r)), err(r));
stt = ok(api('portal.b.status', { token: t2 }), 'st3');
check('and the page offers neither', !stt.canChange && !stt.canCancel, stt);
setS('book.online', 'no');
at('2026-11-30', '09:00');
check('with online booking off, the status still shows but nothing changes', api('portal.b.status', { token: t2 }).ok && !api('portal.b.move', { token: t2, from: '2026-12-11', to: '2026-12-12' }).ok);
done();
