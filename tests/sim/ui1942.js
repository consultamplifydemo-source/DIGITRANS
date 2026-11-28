// Drop 19.42 on screen, phone width: Scan on the Stock list reads the rope's bar code from a photo and lists the rope.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const store = signInAs('kumar1942u@demo.in', ok(api('users.save', { name: 'Kumar', login: 'kumar1942u@demo.in', roles: ['STORE_MGR'] }, dt), 'u').tempPin, '583920');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100, barcode: '8901234519270' }, dt), 'i').item; ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Hook', hsn_sac: '7326', rate: 50 }, dt), 'i2'); ok(api('items.opening', { id: rope.id, qty: 20, unit_cost: 40 }, store), 'o');
  const png = path.join(OUT, 'code1942.png'); fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1942.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'kumar1942u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  // as in the web app: inside a frame, and the phone's reader finds the bar code on the photo
  await p.evaluate(() => { window.scanFramed = function () { return true; }; window.BarcodeDetector = function () {}; window.BarcodeDetector.prototype.detect = function () { return Promise.resolve(window.__code ? [{ rawValue: window.__code }] : []); }; window.__code = '8901234519270'; });
  await p.evaluate(() => go('stock')); await wait(1500);
  const chooser = p.waitForEvent('filechooser'); await p.evaluate(() => { stockScan(); scanCamera(); }); await (await chooser).setFiles(path.join(OUT, 'code1942.png')); await wait(2000);
  const t = await p.textContent('#slist');
  expect('the search holds Rope and the list shows the rope, not the hook', (await p.$eval('#sq', e => e.value)) === 'Rope' && t.includes('Rope') && !t.includes('Hook'), t.slice(0, 200));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1942-1-stock.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
