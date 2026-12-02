// Drop 19.80 pass 5, on screen (phone): free-text fields ask the phone's keyboard for a capital first letter, code, number, e-mail and
// phone fields do not; text typed in small letters on the item form is saved and shown with a capital; the booking page the same.
const fs = require('fs'), path = require('path');
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Kumar', login: 'kumar1980@demo.in', roles: ['STORE_MGR'] }, dt), 'u'); signInAs('kumar1980@demo.in', u.tempPin, '815980');
  const lk = ok(api('items.get', {}, dt), 'lk'), g5 = lk.taxes.find(t => t.rate === 5).id, catId = lk.categories[0].id;
  const sugar = ok(api('items.save', { name: 'Sugar 1 kg', code: 'sug-1', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, item_category_id: catId }, dt), 'i').item;
  const k = await uikit('caps');
  const p = k.p;
  await k.signIn('kumar1980@demo.in', '815980');
  await p.evaluate(id => openItem(id), sugar.id); await k.wait(1500);
  const cap = sel => p.evaluate(s => { const x = document.querySelector(s); if (!x) return 'missing'; x.focus(); return x.getAttribute('autocapitalize') || ''; }, sel);
  k.expect('item form: the name asks for a capital first letter', await cap('#t_name') === 'sentences');
  k.expect('item form: the code keeps its own keyboard', (await cap('#t_code')) !== 'sentences', await cap('#t_code'));
  k.expect('item form: the HSN code keeps its own keyboard', (await cap('#t_hsn')) !== 'sentences', await cap('#t_hsn'));
  await p.fill('#t_name', 'brown sugar 1 kg'); await p.evaluate(() => saveItem()); await k.wait(1500);
  const it = Store.get('mdm.item', sugar.id);
  k.expect('item form: typed in small letters, saved with a capital', it.name === 'Brown sugar 1 kg' && it.code === 'sug-1', [it.name, it.code]);
  await p.evaluate(id => openItem(id), sugar.id); await k.wait(1500);
  k.expect('item form: shown with the capital when opened again', await p.$eval('#t_name', x => x.value) === 'Brown sugar 1 kg');
  k.expect('fits a phone', await k.fits()); await k.shot('1-item');

  // the booking page (no sign-in)
  ok(api('modules.apply', { changes: [{ code: 'APT', on: true }] }, dt), 'apt');
  const token = /[?&]book=([A-Za-z0-9_\-]+)/.exec(ok(api('book.link', {}, dt), 'link').url)[1];
  const sx = ok(api('settings.list', {}, dt), 'sl').settings.find(x => x.key === 'book.online');
  ok(api('settings.save', { key: 'book.online', version: sx.version, value: 'yes' }, dt), 'on');
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const page = (file, kind, tk) => { const f = path.join(OUT, 'pagecaps-' + kind + '.html'); fs.writeFileSync(f, fs.readFileSync(path.join(__dirname, '../../src/' + file), 'utf8').replace("'<?= kind ?>'", "'" + kind + "'").replace("'<?= token ?>'", "'" + tk + "'").replace('<script>', shim)); return f; };
  await p.goto('file://' + page('Booking.html', 'book', token)); await k.wait(900);
  await p.evaluate(() => { S = { kind: 'appt', serviceId: 'x', providerId: 'y', on: D.today, at: '10:00' }; document.getElementById('app').innerHTML = drawYou(); });
  k.expect('booking page: the name and note ask for a capital', await cap('#b_name') === 'sentences' && await cap('#b_note') === 'sentences');
  k.expect('booking page: the mobile and e-mail keep their own keyboard', (await cap('#b_phone')) !== 'sentences' && (await cap('#b_email')) !== 'sentences');
  // the vendor and candidate page has the same listener
  const portal = fs.readFileSync(path.join(__dirname, '../../src/Portal.html'), 'utf8');
  k.expect('vendor and candidate page: the same keyboard rule', /addEventListener\('focusin', capsField, true\)/.test(portal));
  await k.done();
})();
