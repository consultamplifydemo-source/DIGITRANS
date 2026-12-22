// 21 Dec 2026: a company on all capitals (text.capitals = all): text and typed numbers show in capitals while one types, on a desktop and a
// phone, also in the middle of a word (the cursor stays); e-mails, bar codes, search boxes and Settings stay as typed; what is saved is
// what the field showed; the booking page the same.
const fs = require('fs'), path = require('path');
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const s0 = ok(api('settings.list', {}, dt), 'sl').settings.find(x => x.key === 'text.capitals'); ok(api('settings.save', { key: s0.key, version: s0.version, value: 'all' }, dt), 'on');
  const u = ok(api('users.save', { name: 'Kumar', login: 'kumarcaps@demo.in', roles: ['STORE_MGR'] }, dt), 'u'); signInAs('kumarcaps@demo.in', u.tempPin, '815991');
  const lk = ok(api('items.get', {}, dt), 'lk'), g5 = lk.taxes.find(t => t.rate === 5).id, catId = lk.categories[0].id;
  const sugar = ok(api('items.save', { name: 'Sugar 1 kg', code: 'sug-1', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, item_category_id: catId }, dt), 'i').item;
  const k = await uikit('allcaps', { width: 1280, height: 860 }), p = k.p;
  const typeIn = async (sel, text) => { await p.fill(sel, ''); await p.focus(sel); await p.keyboard.type(text, { delay: 15 }); return p.$eval(sel, x => x.value); };
  for (const [tag, vp] of [['desktop', { width: 1280, height: 860 }], ['phone', { width: 390, height: 844 }]]) {
    await p.setViewportSize(vp); await k.signIn('kumarcaps@demo.in', '815991');
    await p.evaluate(id => openItem(id), sugar.id); await k.wait(1500);
    k.expect(tag + ': "brown sugar" shows as BROWN SUGAR while typing', await typeIn('#t_name', 'brown sugar') === 'BROWN SUGAR');
    await p.evaluate(() => document.querySelector('#t_name').setSelectionRange(5, 5)); await p.keyboard.type('ish');
    k.expect(tag + ': typing in the middle keeps the cursor', await p.$eval('#t_name', x => x.value) === 'BROWNISH SUGAR');
    k.expect(tag + ': from the @ on, an e-mail inside a text stays as typed', await typeIn('#t_name', 'ask raj@demo.in now') === 'ASK RAJ@demo.in NOW');
    k.expect(tag + ': Malayalam is left as typed', await typeIn('#t_name', 'പഞ്ചസാര') === 'പഞ്ചസാര');
    k.expect(tag + ': a bar code stays as typed', await typeIn('#t_bar2', 'aBc123') === 'aBc123'); await p.fill('#t_bar2', '');
    await typeIn('#t_name', 'cane sugar ' + tag); await k.shot(tag + '-item'); await p.evaluate(() => saveItem()); await k.wait(1500);
    k.expect(tag + ': saved as the field showed', Store.get('mdm.item', sugar.id).name === 'CANE SUGAR ' + tag.toUpperCase(), Store.get('mdm.item', sugar.id).name);
    await k.go('items', 1500);
    k.expect(tag + ': the search box keeps what is typed and finds it', await typeIn('#iq', 'cane') === 'cane' && /CANE SUGAR/.test(await k.text()));
    k.expect(tag + ': fits the screen', await k.fits());
  }
  await k.signIn('digitrans.admin', '730519'); await k.go('settings', 1800);
  const st = await p.evaluate(() => { const x = [...document.querySelectorAll('input')].find(i => /repair,gift/.test(i.value)); if (!x) return null; x.focus(); x.value = 'repair,gift'; x.dispatchEvent(new Event('input', { bubbles: true })); return x.value; });
  k.expect('Settings: codes stay as typed', st === 'repair,gift', st);
  ok(api('modules.apply', { changes: [{ code: 'APT', on: true }] }, dt), 'apt');
  const token = /[?&]book=([A-Za-z0-9_\-]+)/.exec(ok(api('book.link', {}, dt), 'link').url)[1];
  const bo = ok(api('settings.list', {}, dt), 'sl').settings.find(x => x.key === 'book.online'); ok(api('settings.save', { key: bo.key, version: bo.version, value: 'yes' }, dt), 'bo');
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const f = path.join(OUT, 'pageallcaps-book.html'); fs.writeFileSync(f, fs.readFileSync(path.join(__dirname, '../../src/Booking.html'), 'utf8').replace("'<?= kind ?>'", "'book'").replace("'<?= token ?>'", "'" + token + "'").replace('<script>', shim));
  await p.goto('file://' + f); await k.wait(900);
  await p.evaluate(() => { S = { kind: 'appt', serviceId: 'x', providerId: 'y', on: D.today, at: '10:00' }; document.getElementById('app').innerHTML = drawYou(); });
  k.expect('booking page: the name shows in capitals', await typeIn('#b_name', 'sara khan') === 'SARA KHAN');
  k.expect('booking page: the e-mail stays', await typeIn('#b_email', 'sara@mail.in') === 'sara@mail.in');
  fs.unlinkSync(f);
  // 22 Dec 2026: the setting's choices in their own words, not First half and Everything
  await k.p.setViewportSize({ width: 390, height: 844 }); await k.signIn('digitrans.admin', '730519'); await k.go('settings', 1500);
  const words = () => k.p.$$eval('.line[data-f="text.capitals"] select option', o => o.map(x => x.textContent));
  k.expect('Settings: Capital first letter, ALL CAPITALS', (await words()).join('|') === 'Capital first letter|ALL CAPITALS', (await words()).join('|'));
  k.expect('Settings: the pick list elsewhere still says Everything', (await k.p.$$eval('.line[data-f="pick.required"] select option', o => o.map(x => x.textContent))).indexOf('Everything') >= 0);
  await k.done();
})();
