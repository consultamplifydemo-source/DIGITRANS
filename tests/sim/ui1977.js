// Drop 19.77: the online booking page on screen. A customer (a phone, Malayalam) asks for an appointment from the link and sees it
// waiting; staff (Hindi) see it under Waiting for confirmation, confirm it to the walk-in customer and get a WhatsApp message to send.
const fs = require('fs'), path = require('path');
require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
const OUT = process.env.SHOTS || __dirname;
(async () => {
  const s = sales19('1977'), { ok, tok, dt } = s;
  ok(api('modules.apply', { changes: [{ code: 'APT', on: true }, { code: 'RES', on: true }] }, dt), 'mods');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const svc = (name, sac) => { const i = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name, hsn_sac: sac, rate: 1 }, dt), 'svc').item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, tok.acct), 'v'); return i; };
  const consult = svc('Consultation', '999312'), stay = svc('Room stay', '996311');
  ok(api('apt.providerSave', { name: 'Dr Anita', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], start: '06:00', end: '22:00' }, tok.exec), 'p');
  ok(api('apt.serviceSave', { itemId: consult.id, minutes: 30, price: 500 }, tok.exec), 's');
  ok(api('res.unitSave', { name: 'Room 101', kind: 'room', basis: 'night', rate: 2500, capacity: 2, serviceItemId: stay.id }, tok.exec), 'u');
  const token = /[?&]book=([A-Za-z0-9_\-]+)/.exec(ok(api('book.link', {}, tok.exec), 'link').url)[1];
  const walk = s.customer('Walk-in online', '9847197799');
  ok(api('book.customerSave', { customerId: walk.id }, tok.exec), 'walk');
  const st = ok(api('settings.list', {}, dt), 'sl').settings.find(x => x.key === 'book.online');
  ok(api('settings.save', { key: 'book.online', version: st.version, value: 'yes' }, dt), 'on');

  const k = await uikit('1977');
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const page = (kind, tk) => { const f = path.join(OUT, 'page1977' + kind + '.html'); fs.writeFileSync(f, fs.readFileSync(path.join(__dirname, '../../src/Booking.html'), 'utf8').replace("'<?= kind ?>'", "'" + kind + "'").replace("'<?= token ?>'", "'" + tk + "'").replace('<script>', shim)); return f; };
  const p = k.p;
  p.on('dialog', d => d.accept());
  await p.goto('file://' + page('book', token)); await p.evaluate(() => { try { localStorage.setItem('dt_lang', 'ml'); } catch (e) {} }); await p.goto('file://' + page('book', token)); await k.wait(900);
  let txt = await p.textContent('#app');
  k.expect('customer: the page in Malayalam offers an appointment or a room', txt.includes('ഒരു അപ്പോയിന്റ്മെന്റ്') && txt.includes('മുറി'), txt.slice(0, 300));
  k.expect('customer: the page fits the phone', await k.fits());
  await k.shot('1-home');
  await p.evaluate(() => { S = { kind: 'appt' }; draw(); }); await k.wait(300);
  await p.click('text=Consultation'); await k.wait(900);
  await p.evaluate(() => { S.on = addD(D.today, 1); slots(); }); await k.wait(900);
  txt = await p.textContent('#app');
  k.expect('customer: Dr Anita\'s free times tomorrow', txt.includes('Dr Anita') && /06:00|06:15/.test(txt), txt.slice(0, 400));
  await p.evaluate(() => { S.at = S.slots[0]; draw(); }); await k.wait(300);
  await p.fill('#b_name', 'Priya Menon'); await p.fill('#b_phone', '9847197701'); await p.fill('#b_note', 'First visit');
  k.expect('customer: the times and the form fit the phone', await k.fits());
  await k.shot('2-pick');
  await p.click('#b_send'); await k.wait(1000);
  const a = Store.find('ops.appointment', x => x.requested_phone === '+919847197701')[0];
  txt = await p.textContent('#app');
  k.expect('customer: the request is held as Provisional and the reference is shown', a && a.status === 'provisional' && txt.includes(a.appt_no) && txt.includes('?bs='), txt.slice(0, 300));
  await k.shot('3-sent');
  const stTok = /[?&]bs=([A-Za-z0-9_\-]+)/.exec(await p.textContent('#b_link'))[1];
  await p.goto('file://' + page('bs', stTok)); await k.wait(900);
  txt = await p.textContent('#app');
  k.expect('customer: the status link says it waits for confirmation', txt.includes('സ്ഥിരീകരണത്തിനായി കാത്തിരിക്കുന്നു') && txt.includes(a.appt_no), txt.slice(0, 300));
  await k.shot('4-status');

  // staff, in Hindi
  ok(api('user.language', { lang: 'hi' }, tok.exec), 'hi');
  await k.signIn(s.login('exec'), s.pin.exec); await k.go('appointments', 1500);
  await p.evaluate(() => { S.aptTab = 'day'; PAGES.appointments(); }); await k.wait(1500);
  txt = await k.text();
  k.expect('staff: Waiting for confirmation shows Priya\'s request', txt.includes('पुष्टि की प्रतीक्षा में') && txt.includes('Priya Menon') && txt.includes('Walk-in online'), txt.slice(0, 500));
  k.expect('staff: the page fits the phone', await k.fits());
  await k.shot('5-waiting');
  await p.click('#olb_wait .btn'); await k.wait(700);
  await p.click('#olb_go'); await k.wait(1000);
  const a2 = Store.get('ops.appointment', a.id);
  k.expect('staff: confirmed to the walk-in customer, the name kept', a2.status === 'booked' && a2.customer_party_id === walk.partyId && a2.requested_name === 'Priya Menon', a2);
  k.expect('staff: a WhatsApp message to tell the customer', /wa\.me\/919847197701/.test(await p.innerHTML('#modal')));
  await k.shot('6-told');
  await p.evaluate(() => { S.aptTab = 'setup'; S.olbSetup = null; drawAppointments(); }); await k.wait(1200);
  txt = await k.text();
  k.expect('staff: the set-up tab has the Online booking card with the walk-in customer', txt.includes('ऑनलाइन बुकिंग') && txt.includes('Walk-in online'), txt.slice(0, 400));
  k.expect('staff: the set-up tab fits the phone', await k.fits());
  await k.shot('7-setup');
  await k.done();
})();
