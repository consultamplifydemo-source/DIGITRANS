// Drop 19.27 on screen, phone width: inside Google's frame the live camera is not allowed, so Use the camera opens the phone's own
// camera for a photo, the page reads the code from it and finds the item; no "No camera here" message. A photo it cannot read says so
// inside the scanner, not as a message left over the next screens. The GST rate book takes a new rate from today as the current rate.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const store = signInAs('kumar1927u@demo.in', ok(api('users.save', { name: 'Kumar', login: 'kumar1927u@demo.in', roles: ['STORE_MGR'] }, dt), 'u').tempPin, '583920');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100, barcode: '8901234519270' }, dt), 'i').item;
  const png = path.join(OUT, 'code1927.png'); fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1927.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'kumar1927u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  // as in the web app: inside a frame, and the phone's reader finds the bar code on the photo
  await p.evaluate(() => { window.scanFramed = function () { return true; }; window.BarcodeDetector = function () {}; window.BarcodeDetector.prototype.detect = function () { return Promise.resolve(window.__code ? [{ rawValue: window.__code }] : []); }; window.__code = '8901234519270'; });
  await p.evaluate(() => scanOpen('', function (m) { window.__got = m; }));
  const chooser = p.waitForEvent('filechooser'); await p.evaluate(() => scanCamera()); const fc = await chooser;
  expect('Use the camera opens the phone camera for a photo (no live camera inside the frame)', !!fc);
  await fc.setFiles(path.join(OUT, 'code1927.png')); await wait(1500);
  expect('the code on the photo finds the rope', await p.evaluate(id => !!(window.__got && window.__got.some(function (m) { return m.id === id; })), rope.id));
  expect('no No camera here message anywhere', !(await p.evaluate(() => document.body.innerText)).includes('No camera here'));
  await p.evaluate(() => { window.__code = ''; window.__got = null; scanOpen('', function (m) { window.__got = m; }); });
  const ch2 = p.waitForEvent('filechooser'); await p.evaluate(() => scanCamera()); await (await ch2).setFiles(path.join(OUT, 'code1927.png')); await wait(1500);
  expect('a photo with no readable code says so inside the scanner', (await p.textContent('#scmsg')).includes('could not be read') && !(await p.$('#toasts .toast')), await p.textContent('#scmsg'));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1927-1-scan.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
