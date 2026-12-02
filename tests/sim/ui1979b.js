// Drop 19.79 on screen. A customer abroad (Hindi) books with a UAE mobile, sees a missing name said in Hindi, changes the time from
// the status link and then cancels. On a room, a leaving day across a taken night cannot be tapped. Staff decline two requests together.
const fs = require('fs'), path = require('path');
require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
const OUT = process.env.SHOTS || __dirname;
(async () => {
  const s = sales19('1979'), { ok, tok, dt } = s;
  ok(api('modules.apply', { changes: [{ code: 'APT', on: true }, { code: 'RES', on: true }] }, dt), 'mods');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const svc = (name, sac) => { const i = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name, hsn_sac: sac, rate: 1 }, dt), 'svc').item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, tok.acct), 'v'); return i; };
  const consult = svc('Consultation', '999312'), stay = svc('Room stay', '996311');
  ok(api('apt.providerSave', { name: 'Dr Anita', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], start: '06:00', end: '22:00' }, tok.exec), 'p');
  const sv = ok(api('apt.serviceSave', { itemId: consult.id, minutes: 30, price: 500 }, tok.exec), 's').services[0];
  const room = ok(api('res.unitSave', { name: 'Room 101', kind: 'room', basis: 'night', rate: 2500, capacity: 2, serviceItemId: stay.id }, tok.exec), 'u').units[0];
  const token = /[?&]book=([A-Za-z0-9_\-]+)/.exec(ok(api('book.link', {}, tok.exec), 'link').url)[1];
  ok(api('book.customerSave', { customerId: s.customer('Walk-in online', '9847197999').id }, tok.exec), 'walk');
  const st = ok(api('settings.list', {}, dt), 'sl').settings.find(x => x.key === 'book.online');
  ok(api('settings.save', { key: 'book.online', version: st.version, value: 'yes' }, dt), 'on');

  const k = await uikit('1979b');
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const page = (kind, tk) => { const f = path.join(OUT, 'page1979' + kind + '.html'); fs.writeFileSync(f, fs.readFileSync(path.join(__dirname, '../../src/Booking.html'), 'utf8').replace("'<?= kind ?>'", "'" + kind + "'").replace("'<?= token ?>'", "'" + tk + "'").replace('<script>', shim)); return f; };
  const p = k.p;
  p.on('dialog', d => d.accept());
  await p.goto('file://' + page('book', token)); await p.evaluate(() => { try { localStorage.setItem('dt_lang', 'hi'); } catch (e) {} }); await p.goto('file://' + page('book', token)); await k.wait(900);
  await p.evaluate(() => { S = { kind: 'appt' }; draw(); }); await k.wait(200);
  await p.click('text=Consultation'); await k.wait(900);
  await p.evaluate(() => { S.on = addD(D.today, 1); slots(); }); await k.wait(900);
  await p.evaluate(() => { S.at = S.slots[0]; draw(); }); await k.wait(300);
  k.expect('customer: the mobile has a country picker, India first', await p.$eval('#b_cc', x => x.value === 'IN' && x.options.length > 200 && x.options[0].text.startsWith('+91')));
  await p.selectOption('#b_cc', 'AE'); await p.fill('#b_phone', '50 765 4321');
  await p.click('#b_send'); await k.wait(900);
  let txt = await p.textContent('#app');
  k.expect('customer: a missing name is said in Hindi', txt.includes('कृपया अपना नाम दें'), txt.slice(0, 400));
  k.expect('customer: the form fits the phone', await k.fits()); await k.shot('1-hindi-error');
  await p.fill('#b_name', 'Sara Khan'); await p.click('#b_send'); await k.wait(1000);
  const a = Store.find('ops.appointment', x => x.requested_phone === '+971507654321')[0];
  k.expect('customer: booked with the UAE mobile, from this device', a && a.status === 'provisional' && !!a.request_device_hash, a && [a.requested_phone, a.request_device_hash]);
  const stTok = /[?&]bs=([A-Za-z0-9_\-]+)/.exec(await p.textContent('#b_link'))[1];

  await p.goto('file://' + page('bs', stTok)); await k.wait(900);
  k.expect('status: Change the time and Cancel this are offered', !!(await p.$('#b_change')) && !!(await p.$('#b_cancel')));
  await p.click('#b_change'); await k.wait(1200);
  txt = await p.textContent('#app');
  k.expect('change: pick the new time (Hindi), the old time is offered too', txt.includes('नया समय चुनें') && txt.includes(a.start_time), txt.slice(0, 300));
  const newAt = await p.evaluate(at => { S.on = addD(D.today, 2); slots(); return at; }, a.start_time); await k.wait(900);
  await p.evaluate(() => { S.at = S.slots[2]; draw(); }); await k.wait(300);
  k.expect('change: fits the phone', await k.fits()); await k.shot('2-change');
  await p.click('#b_move'); await k.wait(1000);
  const a2 = Store.get('ops.appointment', a.id);
  k.expect('change: the appointment moved two days on, still waiting', a2.status === 'provisional' && dtYmd_(a2.appt_on) !== dtYmd_(a.appt_on) && !!a2.changed_online_at, [dtYmd_(a.appt_on), dtYmd_(a2.appt_on), newAt]);
  await p.click('#b_cancel'); await k.wait(1000);
  txt = await p.textContent('#app');
  k.expect('cancel: cancelled, said in Hindi, nothing more offered', Store.get('ops.appointment', a.id).status === 'cancelled' && txt.includes('रद्द') && !(await p.$('#b_cancel')), txt.slice(0, 300));
  await k.shot('3-cancelled');

  // a room: night 3 days from now is taken; picking from 2 days on, 4 days on cannot be the leaving day
  const today = await p.evaluate(() => D.change ? D.change.today : null) || dtYmd_(dtDay_());
  const plus = n => dtYmd_(new Date(dtDateIn_(today).getTime() + n * 864e5 + 3 * 36e5));
  ok(api('portal.b.request', { token, kind: 'stay', unitId: room.id, from: plus(3), to: plus(4), name: 'Taken', phone: '9847197901', device: 'x1' }), 'taken');
  await p.goto('file://' + page('book', token)); await k.wait(900);
  await p.evaluate(id => { S = { kind: 'stay' }; pickUnit(id); }, room.id); await k.wait(1200);
  if (plus(2).slice(0, 7) !== plus(4).slice(0, 7)) { await p.evaluate(() => month(1)); await k.wait(1000); }
  await p.evaluate(d => pickDay(d), plus(2)); await k.wait(300);
  const dis = await p.evaluate(d => { var b = Array.from(document.querySelectorAll('.cal .chip')).filter(function (x) { return x.textContent === String(Number(d.slice(8))); })[0]; return b ? b.disabled : null; }, plus(4));
  k.expect('room: a leaving day across a taken night cannot be tapped', dis === true, dis);

  // staff: two requests declined together
  ok(api('portal.b.request', { token, kind: 'appt', serviceId: sv.id, providerId: Store.find('ops.provider', () => true)[0].id, on: plus(5), at: '10:00', name: 'Spam One', phone: '9847197902', device: 'x2' }), 'r1');
  ok(api('portal.b.request', { token, kind: 'appt', serviceId: sv.id, providerId: Store.find('ops.provider', () => true)[0].id, on: plus(5), at: '11:00', name: 'Spam Two', phone: '9847197903', device: 'x3' }), 'r2');
  await k.signIn(s.login('exec'), s.pin.exec); await k.go('appointments', 1500);
  await p.evaluate(() => { S.aptTab = 'day'; PAGES.appointments(); }); await k.wait(1500);
  const n = await p.$$eval('#olb_wait input[type=checkbox]', x => x.length);
  k.expect('staff: each waiting request has a tick box', n === 2, n);
  await p.$$eval('#olb_wait input[type=checkbox]', xs => xs.forEach(x => { x.checked = true; x.dispatchEvent(new Event('change')); }));
  await p.click('#olb_many'); await k.wait(500);
  await p.fill('#olb_reason', 'Not taking new patients this week'); await p.click('#olb_go'); await k.wait(1500);
  const sp = Store.find('ops.appointment', x => /^Spam/.test(x.requested_name || ''));
  k.expect('staff: both declined with the reason', sp.length === 2 && sp.every(x => x.status === 'cancelled' && x.decline_reason === 'Not taking new patients this week'), sp.map(x => x.status));
  k.expect('staff: fits the phone', await k.fits()); await k.shot('4-declined');
  await k.done();
})();
