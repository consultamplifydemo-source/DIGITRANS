// Drop 19.77: the online booking page. Monday 30 November 2026, 8 am. Dr Anita sees people Monday to Saturday, 09:00 to 13:00;
// a consultation is 30 minutes at ₹500. Room 101 is ₹2,500 a night. A customer asks for 11:00 from the link: a Provisional
// appointment holds 11:00 until staff decide; nobody else gets it, not staff, not a second request. The cashier (level 1) is told;
// after 30 minutes the sales executive (level 2), then the manager and GM (level 3), then the owner. Whoever acts first decides.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = (ymd, hm) => { shift = new Real(ymd + 'T' + hm + ':00+05:30').getTime() - Real.now(); if (typeof Store !== 'undefined') Store._memo = {}; };
at('2026-11-30', '08:00');
const { check, done, signInAs } = require('./lib.js');
const sales19 = require('./sales19.js');
const s = sales19('977'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ') || (r.error || '') + ' ' + (r.message || '');
const pins = {};
const user = (k, name, roles, p) => { const login = k + '977b@demo.in', u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, p); pins[k] = [login, p]; return Store.find('mdm.user', x => x.login === login)[0]; };
const resign = () => { Object.keys(pins).forEach(k => { tok[k] = ok(api('auth.signIn', { login: pins[k][0], secret: pins[k][1] }), 'si ' + k).token; }); ['exec', 'acct', 'acc'].forEach(k => { tok[k] = ok(api('auth.signIn', { login: s.login(k), secret: s.pin[k] }), 'si ' + k).token; }); };
const uCash = user('cash', 'Ravi', ['CASHIER'], '310977'), uSx = user('sx', 'Lekha', ['SALES_EXEC'], '320977'), uOwn = user('own', 'Thomas', ['OWNER'], '330977'), uGm = user('gm', 'Anil', ['GM'], '340977');
const uMgr = Store.find('mdm.user', x => x.login === s.login('exec'))[0];
const setS = (key, value) => { const x = ok(api('settings.list', {}, tok.own), 's').settings.find(y => y.key === key); return ok(api('settings.save', { key, version: x.version, value }, tok.own), 'set ' + key); };
const notes = u => Store.find('wf.notification', n => n.recipient_id === u.id).map(n => n.body);

// ---------- Task 1: dictionary, settings, rights, link
ok(api('modules.apply', { changes: [{ code: 'APT', on: true }, { code: 'RES', on: true }] }, dt), 'mods');
check('the confirm rights: the people who book and the owner', [tok.cash, tok.sx, tok.exec, tok.gm, tok.own].every(t => Auth.user(t).can('ops.appointment.confirm') && Auth.user(t).can('ops.booking.confirm')) && !Auth.user(tok.acct).can('ops.appointment.confirm'));
const prov = Config.table('ops.appointment').cols.find(c => c.n === 'status');
check('the registers have a Provisional status', JSON.stringify(Config.table('ops.appointment').cols.find(c => c.n === 'status')).includes('provisional') && JSON.stringify(Config.table('ops.booking').cols.find(c => c.n === 'status')).includes('provisional'), prov);
const st = ok(api('settings.list', {}, dt), 'sl').settings.map(x => x.key);
check('the settings are on the Settings page', ['book.online', 'book.days_ahead', 'book.open_per_phone', 'book.per_hour', 'book.escalate_minutes', 'book.lead_minutes', 'book.terms'].every(k => st.includes(k)) && !st.includes('book.link_hash') && !st.includes('book.customer'), st.filter(k => /^book/.test(k)));
let su = ok(api('book.setup', {}, tok.exec), 'setup');
check('set-up: off, no link yet, no walk-in customer', su.online === false && su.link === false && su.customer === null && su.can === true, su);
check('the accountant may not make the link', !api('book.link', {}, tok.acct).ok);
const link = ok(api('book.link', {}, tok.exec), 'link').url, token = /[?&]book=([A-Za-z0-9_\-]+)/.exec(link)[1];
check('a link ?book=', !!token && ok(api('book.setup', {}, tok.exec), 'su').link === true);
const walk = s.customer('Walk-in online', '9847977999');
check('the walk-in customer must be a customer of ours', !api('book.customerSave', { customerId: 'nope' }, tok.exec).ok);
ok(api('book.customerSave', { customerId: walk.id }, tok.exec), 'walk');
su = ok(api('book.setup', {}, tok.exec), 'su2');
check('the online walk-in customer is kept', su.customer && su.customer.id === walk.id && su.customer.name === 'Walk-in online', su.customer);
check('while Online booking is off, the page says so', !api('portal.b.home', { token }).ok && /not taking bookings/i.test(err(api('portal.b.home', { token }))), err(api('portal.b.home', { token })));
setS('book.online', 'yes');
check('a wrong link shows nothing', !api('portal.b.home', { token: 'abc' }).ok);

// ---------- Task 2: no overlaps, inside the lock
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
const svcItem = (name, sac) => { const i = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name, hsn_sac: sac, rate: 1 }, dt), 'svc').item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, tok.acct), 'v'); return i; };
const consult = svcItem('Consultation', '999312'), stay = svcItem('Room stay', '996311');
ok(api('apt.providerSave', { name: 'Dr Anita', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'], start: '09:00', end: '13:00' }, tok.exec), 'p');
let h = ok(api('apt.serviceSave', { itemId: consult.id, minutes: 30, price: 500 }, tok.exec), 's');
const pv = h.providers[0], sv = h.services[0];
h = ok(api('res.unitSave', { name: 'Room 101', kind: 'room', basis: 'night', rate: 2500, capacity: 2, serviceItemId: stay.id }, tok.exec), 'u');
const room = h.units[0];
const sys = Jobs.sysUser(uMgr.company_id || Store.get('mdm.user', uMgr.id).company_id || Store.all('mdm.company')[0].id);
const putProv = (row) => { let id; Tx.run('test_prov', sys, tx => { id = tx.insert(row.unit_id ? 'ops.booking' : 'ops.appointment', Object.assign(row.unit_id ? { booking_no: 'BKG/T/' + Math.random().toString().slice(2, 6) } : { appt_no: 'APT/T/' + Math.random().toString().slice(2, 6) }, row, { status: 'provisional', request_source: 'online', requested_at: new Date() })).id; }); return id; };
putProv({ provider_id: pv.id, service_id: sv.id, appt_on: dtDateIn_('2026-12-01'), start_time: '10:00', minutes: 30, price: 500, requested_name: 'Test', requested_phone: '+919847977001' });
let sl = ok(api('apt.slots', { providerId: pv.id, serviceId: sv.id, on: '2026-12-01' }, tok.exec), 'sl').slots;
check('a provisional appointment holds its time: 10:00 is not offered', !sl.includes('10:00') && sl.includes('10:30') && !sl.includes('09:45'), sl);
let r = api('apt.book', { providerId: pv.id, serviceId: sv.id, partyId: s.cust.partyId, on: '2026-12-01', at: '10:00' }, tok.exec);
check('staff cannot book over a provisional appointment', !r.ok && /not free|just taken/.test(err(r)), err(r));
putProv({ unit_id: room.id, from_on: dtDateIn_('2026-12-05'), to_on: dtDateIn_('2026-12-07'), rate: 2500, requested_name: 'Test', requested_phone: '+919847977001' });
r = api('res.save', { unitId: room.id, partyId: s.cust.partyId, from: '2026-12-06', to: '2026-12-08' }, tok.exec);
check('staff cannot book a room over a provisional stay', !r.ok && /booked then|just taken/.test(err(r)), err(r));
check('the calendar shows the provisional stay', ok(api('res.home', { month: '2026-12' }, tok.exec), 'rh').grid[0].days[5].status === 'provisional');
// the same second: the list said free, but by the time the save holds the lock another booking has the time
const realFree = dtAptFree_; global.dtAptFree_ = (pv2, sv2, on, notId) => ['10:00'];
r = api('apt.book', { providerId: pv.id, serviceId: sv.id, partyId: s.cust.partyId, on: '2026-12-01', at: '10:00' }, tok.exec);
global.dtAptFree_ = realFree;
check('inside the lock: an appointment over one taken a moment ago is refused', !r.ok && /just taken/.test(err(r)), err(r));
const realClash = dtResClash_; global.dtResClash_ = () => null;
r = api('res.save', { unitId: room.id, partyId: s.cust.partyId, from: '2026-12-06', to: '2026-12-08' }, tok.exec);
global.dtResClash_ = realClash;
check('inside the lock: a stay over one taken a moment ago is refused', !r.ok && /just taken/.test(err(r)), err(r));
const okA = ok(api('apt.book', { providerId: pv.id, serviceId: sv.id, partyId: s.cust.partyId, on: '2026-12-01', at: '10:30' }, tok.exec), 'free slot');
check('a free time still books', okA.status === 'booked');
check('changing an appointment to its own time is not a clash with itself', ok(api('apt.book', { id: okA.id, version: Store.get('ops.appointment', okA.id).version, providerId: pv.id, serviceId: sv.id, partyId: s.cust.partyId, on: '2026-12-01', at: '10:30', note: 'x' }, tok.exec), 'edit').status === 'booked');

// ---------- Task 3: the public page
setS('book.online', 'yes');
at('2026-11-30', '08:30');
let home = ok(api('portal.b.home', { token }), 'home');
check('the page: the consultation with Dr Anita, Room 101, 30 days ahead', home.appointments.services[0].name === 'Consultation' && home.appointments.services[0].minutes === 30 && home.appointments.services[0].price === 500 && home.appointments.providers[0].name === 'Dr Anita' && home.stays.units[0].name === 'Room 101' && home.daysAhead === 30 && !!home.company, home);
check('the page shows no customer, booking or other private data', !/Sharma|Walk-in|9847|APT\/|BKG\//.test(JSON.stringify(home)), JSON.stringify(home).slice(0, 300));
const pslots = (on) => ok(api('portal.b.slots', { token, providerId: pv.id, serviceId: sv.id, on }), 'ps ' + on).slots;
check('at 08:30, the soonest online is an hour away: 09:30', pslots('2026-11-30')[0] === '09:30', pslots('2026-11-30'));
check('Sunday has none', pslots('2026-12-06').length === 0);
check('more than 30 days ahead is refused', !api('portal.b.slots', { token, providerId: pv.id, serviceId: sv.id, on: '2027-01-05' }).ok);
const ask = (x) => api('portal.b.request', Object.assign({ token, kind: 'appt', providerId: pv.id, serviceId: sv.id, on: '2026-11-30', name: 'Priya Menon', phone: '9847977101', email: 'priya@example.in', note: 'First visit' }, x));
r = ask({ at: '09:00' });
check('an hour ahead at least: 09:00 is refused at 08:30', !r.ok, err(r));
r = ask({ at: '11:00', phone: '12345' });
check('a wrong mobile is refused', !r.ok && /digits|number/i.test(err(r)), err(r));
r = ask({ at: '11:00', name: ' ' });
check('a name is needed', !r.ok, err(r));
const q1 = ok(ask({ at: '11:00' }), 'q1');
const a1 = Store.find('ops.appointment', x => x.appt_no === q1.no)[0];
check('the request is in the register as Provisional, holding 11:00', a1 && a1.status === 'provisional' && a1.start_time === '11:00' && !a1.customer_party_id && a1.requested_name === 'Priya Menon' && a1.requested_phone === '+919847977101' && a1.request_source === 'online' && Number(a1.esc_level) === 1, a1);
check('the customer gets a status link', /[?&]bs=[A-Za-z0-9_\-]+/.test(q1.statusUrl) && q1.status === 'provisional');
check('the cashier (level 1) is told; the executive is not yet', notes(uCash).some(n => n.includes(q1.no)) && !notes(uSx).some(n => n.includes(q1.no)), notes(uCash));
check('11:00 is no longer offered, online or to staff', !pslots('2026-11-30').includes('11:00') && !ok(api('apt.slots', { providerId: pv.id, serviceId: sv.id, on: '2026-11-30' }, tok.exec), 'sl').slots.includes('11:00'));
r = ask({ at: '11:00', phone: '9847977102', name: 'Someone else' });
check('a second request for 11:00 is refused', !r.ok && /not free|just taken/.test(err(r)), err(r));
global.dtAptFree_ = () => ['11:00'];
r = ask({ at: '11:00', phone: '9847977103', name: 'At the same second' });
global.dtAptFree_ = realFree;
check('two requests at the same second: the second is refused inside the lock', !r.ok && /just taken/.test(err(r)), err(r));
const q2 = ok(ask({ at: '12:00' }), 'q2');
r = ask({ at: '12:30' });
check('two requests waiting from one mobile: a third is refused', !r.ok && /waiting/i.test(err(r)), err(r));
setS('book.per_hour', '5');   // two set by hand above, two appointments asked for: the stay is the fifth
const sstay = (x) => api('portal.b.request', Object.assign({ token, kind: 'stay', unitId: room.id, from: '2026-12-10', to: '2026-12-12', guests: 2, name: 'Joseph K', phone: '9847977201' }, x));
r = sstay({ guests: 3 });
check('more guests than the room takes are refused', !r.ok && /takes/.test(err(r)), err(r));
const q3 = ok(sstay({}), 'q3');
check('a stay request is Provisional too', Store.find('ops.booking', x => x.booking_no === q3.no)[0].status === 'provisional');
r = sstay({ from: '2026-12-20', to: '2026-12-21', phone: '9847977202' });
check('at most 5 requests an hour', !r.ok && /hour/i.test(err(r)), err(r));
setS('book.per_hour', '30');
const days = ok(api('portal.b.days', { token, unitId: room.id, month: '2026-12' }), 'days').free;
check('free days: not 5, 6 (held), 10, 11 (asked for); 12 is free (check-out)', !days.includes('2026-12-05') && !days.includes('2026-12-06') && !days.includes('2026-12-10') && !days.includes('2026-12-11') && days.includes('2026-12-12') && days.includes('2026-12-07'), days);
r = sstay({ from: '2026-12-11', to: '2026-12-13', phone: '9847977203' });
check('a stay over a provisional one is refused', !r.ok && /not free|just taken|booked/i.test(err(r)), err(r));
const stTok = /[?&]bs=([A-Za-z0-9_\-]+)/.exec(q1.statusUrl)[1];
let stat = ok(api('portal.b.status', { token: stTok }), 'status');
check('the status link: its own request, waiting', stat.no === q1.no && stat.status === 'provisional' && stat.when.includes('11:00') && /Consultation/.test(stat.what), stat);
check('the status link shows no one else', !/Joseph|Sharma/.test(JSON.stringify(stat)));
check('a wrong status link shows nothing', !api('portal.b.status', { token: 'zzz' }).ok && !api('portal.b.status', { token }).ok);

// ---------- Task 4: confirm and decline
const priya = s.customer('Priya Menon', '9847977101');
let wl = ok(api('book.list', {}, tok.cash), 'list');
const item = no => wl.items.find(x => x.no === no);
check('waiting for confirmation: the three online requests and the two set by hand', wl.items.length === 5 && item(q1.no).kind === 'appt' && item(q3.no).kind === 'stay', wl.items.map(x => x.no));
check('each shows what the customer typed, the level and the customer found', item(q1.no).name === 'Priya Menon' && item(q1.no).phone === '+919847977101' && item(q1.no).note === 'First visit' && item(q1.no).level === 1 && item(q1.no).match && item(q1.no).match.name === 'Priya Menon' && item(q3.no).match === null && item(q3.no).walkIn.name === 'Walk-in online', item(q1.no));
check('the accountant may not decide', !api('book.decide', { table: 'ops.appointment', id: item(q1.no).id, version: item(q1.no).version, decision: 'confirm' }, tok.acct).ok);
const v1 = item(q1.no).version;
let dcs = ok(api('book.decide', { table: 'ops.appointment', id: item(q1.no).id, version: v1, decision: 'confirm' }, tok.cash), 'confirm q1');
let row1 = Store.get('ops.appointment', item(q1.no).id);
check('confirmed: booked to Priya (found by her mobile), decided by the cashier', row1.status === 'booked' && row1.customer_party_id === priya.partyId && row1.decided_by === uCash.id && !!row1.decided_at, row1);
r = api('book.decide', { table: 'ops.appointment', id: row1.id, version: v1, decision: 'decline', reason: 'Full' }, tok.exec);
check('whoever acts first decides: the second is told it was decided', !r.ok && /already decided/i.test(err(r)) && Store.get('ops.appointment', row1.id).status === 'booked', err(r));
check('the customer sees Confirmed', ok(api('portal.b.status', { token: stTok }), 's').status === 'confirmed');
ok(api('book.decide', { table: 'ops.booking', id: item(q3.no).id, version: item(q3.no).version, decision: 'confirm' }, tok.exec), 'confirm q3');
const row3 = Store.get('ops.booking', item(q3.no).id);
check('no customer with that mobile: booked to the online walk-in customer; the name stays on the booking', row3.status === 'booked' && row3.customer_party_id === walk.partyId && row3.requested_name === 'Joseph K' && row3.guest_name === 'Joseph K', row3);
r = api('book.decide', { table: 'ops.appointment', id: item(q2.no).id, version: item(q2.no).version, decision: 'confirm', partyId: 'not-a-customer' }, tok.exec);
check('a party that is not our customer is refused', !r.ok, err(r));
ok(api('book.decide', { table: 'ops.appointment', id: item(q2.no).id, version: item(q2.no).version, decision: 'confirm', partyId: s.cust.partyId }, tok.exec), 'confirm q2 to Sharma');
check('staff may pick another customer', Store.get('ops.appointment', item(q2.no).id).customer_party_id === s.cust.partyId);
ok(api('book.customerSave', { customerId: '' }, tok.exec), 'no walk-in');
wl = ok(api('book.list', {}, tok.exec), 'list2');
const t1 = wl.items.find(x => x.kind === 'appt');
r = api('book.decide', { table: 'ops.appointment', id: t1.id, version: t1.version, decision: 'confirm' }, tok.exec);
check('no customer found and no walk-in customer: pick or make one', !r.ok && /pick or make/i.test(err(r)), err(r));
r = api('book.decide', { table: 'ops.appointment', id: t1.id, version: t1.version, decision: 'decline' }, tok.exec);
check('declining needs a reason', !r.ok, err(r));
ok(api('book.decide', { table: 'ops.appointment', id: t1.id, version: t1.version, decision: 'decline', reason: 'Doctor on leave' }, tok.exec), 'decline');
const rt = Store.get('ops.appointment', t1.id);
check('declined: cancelled with the reason; the time is free again', rt.status === 'cancelled' && rt.decline_reason === 'Doctor on leave' && rt.decided_by === uMgr.id && ok(api('apt.slots', { providerId: pv.id, serviceId: sv.id, on: '2026-12-01' }, tok.exec), 's').slots.includes('10:00'), rt);
check('only one is still waiting', ok(api('book.list', {}, tok.exec), 'l3').items.length === 1);
ok(api('book.customerSave', { customerId: walk.id }, tok.exec), 'walk again');

// ---------- Task 5: escalation (every 15 minutes in jobDispatcher)
const ask5 = (x) => ok(api('portal.b.request', Object.assign({ token, kind: 'appt', providerId: pv.id, serviceId: sv.id, name: 'Maya Das', phone: '9847977301' }, x)), 'ask5');
const q5 = ask5({ on: '2026-12-02', at: '11:00' });
const r5 = () => Store.find('ops.appointment', x => x.appt_no === q5.no)[0];
const esc = () => { Store._memo = {}; jobDispatcher(); resign(); };
const dtUser = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0];
at('2026-11-30', '08:50'); esc();
check('20 minutes: still with level 1', Number(r5().esc_level) === 1);
at('2026-11-30', '09:01'); esc();
check('30 minutes: moved up to level 2, the executive is told', Number(r5().esc_level) === 2 && notes(uSx).some(n => n.includes(q5.no) && /now with you/.test(n)), notes(uSx));
at('2026-11-30', '09:16'); esc();
check('15 minutes later it stays at level 2', Number(r5().esc_level) === 2);
at('2026-11-30', '09:32'); esc();
check('level 3: the manager and the GM', Number(r5().esc_level) === 3 && notes(uMgr).some(n => n.includes(q5.no) && /now with you/.test(n)) && notes(uGm).some(n => n.includes(q5.no)));
at('2026-11-30', '10:03'); esc();
check('level 4: the owner', Number(r5().esc_level) === 4 && notes(uOwn).some(n => n.includes(q5.no)));
const ownBefore = notes(uOwn).filter(n => n.includes(q5.no)).length;
at('2026-11-30', '10:34'); esc();
check('at the top it stays, and the owner is reminded', Number(r5().esc_level) === 4 && notes(uOwn).filter(n => n.includes(q5.no)).length === ownBefore + 1);
check('the DigiTrans account is never told', !notes(dtUser).some(n => n.includes(q5.no)));
check('level 1 keeps the right: the cashier still sees it and may decide', ok(api('book.list', {}, tok.cash), 'l').items.some(x => x.no === q5.no && x.level === 4));
check('the edit log says it moved up', Store.find('wf.audit_log', a => a.record_id === r5().id && /esc_level/.test(JSON.stringify(a.after || ''))).length >= 3);
// near the start it moves faster: half the time left
setS('book.lead_minutes', '30');
at('2026-11-30', '11:45'); resign();
const q6 = ask5({ on: '2026-11-30', at: '12:30', phone: '9847977302', name: 'Rahul' });
const r6 = () => Store.find('ops.appointment', x => x.appt_no === q6.no)[0];
at('2026-11-30', '12:00'); esc();
check('45 minutes before the start: after 15 minutes it is still level 1', Number(r6().esc_level) === 1);
at('2026-11-30', '12:09'); esc();
check('after half the time left (23 minutes) it moved up, before 30', Number(r6().esc_level) === 2);
at('2026-11-30', '12:45'); resign();
const it6 = ok(api('book.list', {}, tok.cash), 'l6').items.find(x => x.no === q6.no);
check('its time has passed: it still holds and says so', it6 && it6.passed === true && r6().status === 'provisional');
ok(api('book.decide', { table: 'ops.appointment', id: it6.id, version: it6.version, decision: 'decline', reason: 'Too late' }, tok.cash), 'late decline');
ok(api('book.decide', { table: 'ops.appointment', id: r5().id, decision: 'confirm' }, tok.cash), 'q5 confirm at level 4 by the cashier');
check('escalation does not stop the first decision', r5().status === 'booked' && r5().decided_by === uCash.id);
setS('book.escalate_minutes', '0');
const q7 = ask5({ on: '2026-12-03', at: '11:00', phone: '9847977303' });
at('2026-11-30', '14:00'); esc();
check('escalation off (0): it stays with level 1', Number(Store.find('ops.appointment', x => x.appt_no === q7.no)[0].esc_level) === 1);
setS('book.escalate_minutes', '30'); setS('book.lead_minutes', '60');

// ---------- Final review fixes
// R1: the open requests of a business are capped (twice the hourly limit), so a link cannot hold every slot
at('2026-11-30', '16:00'); resign();
setS('book.per_hour', '1');
const open0 = Store.find('ops.appointment', x => x.status === 'provisional').length + Store.find('ops.booking', x => x.status === 'provisional').length;
r = api('portal.b.request', { token, kind: 'appt', providerId: pv.id, serviceId: sv.id, on: '2026-12-04', at: '11:00', name: 'Flood', phone: '9847977401' });
check('R1: with ' + open0 + ' requests waiting and an hourly limit of 1, a new one is refused', open0 >= 2 && !r.ok && /many requests are waiting/i.test(err(r)), err(r));
setS('book.per_hour', '30');
// R1b: the e-mail is kept to a sane length
const qe = api('portal.b.request', { token, kind: 'appt', providerId: pv.id, serviceId: sv.id, on: '2026-12-04', at: '11:30', name: 'Long mail', phone: '9847977402', email: 'a'.repeat(400) + '@x.in' });
check('R1b: a very long e-mail is refused or cut, never stored whole', !qe.ok || String(Store.find('ops.appointment', x => x.appt_no === qe.data.no)[0].requested_email || '').length <= 254, err(qe));
// R3: the levels are worked out once a call, not once a row
const realCtx = Auth.context; let nCtx = 0; Auth.context = function () { nCtx++; return realCtx.apply(this, arguments); };
ok(api('book.list', {}, tok.cash), 'l');
Auth.context = realCtx;
const nUsers = Store.find('mdm.user', u => u.status === 'active').length;
check('R3: book.list builds each person\'s rights a bounded number of times (' + nCtx + ' for ' + nUsers + ' people)', nCtx <= 2 * nUsers + 4, nCtx);
// R2: no reminders once a request's time has passed
const nq = () => Store.find('wf.notification', n => String(n.body || '').includes(q7.no)).length;
at('2026-12-03', '12:00'); esc(); const n7 = nq(); at('2026-12-03', '13:00'); esc();
check('R2: a request whose time has passed is not reminded again and again', nq() === n7, nq() - n7);
// R4a: checking out later than booked may not run into the next stay
at('2026-12-14', '10:00'); resign();
const bA = ok(api('res.save', { unitId: room.id, partyId: s.cust.partyId, from: '2026-12-14', to: '2026-12-16' }, tok.exec), 'bA');
ok(api('res.save', { unitId: room.id, partyId: s.cust.partyId, from: '2026-12-16', to: '2026-12-18' }, tok.exec), 'bB');
ok(api('res.move', { id: bA.id, version: Store.get('ops.booking', bA.id).version, to: 'checked_in' }, tok.exec), 'in');
at('2026-12-17', '10:00'); resign();
r = api('res.move', { id: bA.id, version: Store.get('ops.booking', bA.id).version, to: 'checked_out', date: '2026-12-17' }, tok.exec);
check('R4a: a check-out that runs into the next stay is refused', !r.ok && /taken|booked/i.test(err(r)) && Store.get('ops.booking', bA.id).status === 'checked_in', err(r));
// R4b: a unit with bookings keeps its basis
const u0 = ok(api('res.home', {}, tok.exec), 'h').units.find(x => x.id === room.id);
r = api('res.unitSave', Object.assign({}, u0, { basis: 'day' }), tok.exec);
check('R4b: night to day is refused while the room has bookings', !r.ok && /basis|charged|bookings/i.test(err(r)), err(r));
// rule 6: the DigiTrans account is shown as System
check('the DigiTrans account is named System when it decided', dtBookDecider_(dtUser.id) === 'System' && dtBookDecider_(uCash.id) === 'Ravi');
// rule 8: never a raw code: with both modules off the page says it is closed
const dt2 = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '730519' }), 'dt again').token;
ok(api('modules.apply', { changes: [{ code: 'APT', on: false }, { code: 'RES', on: false }] }, dt2), 'off');
r = api('portal.b.home', { token });
check('rule 8: with both modules off the page says it is not taking bookings, not a code', !r.ok && /not taking bookings/.test(err(r)), err(r));

done(); process.exit(process.exitCode || 0);
