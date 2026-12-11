// Drop 19.2 on screen, phone width, Hindi: a counter sale paid in cash, then Print the receipt: an 80 mm receipt with the shop, GSTIN,
// TAX INVOICE, the line, CGST and SGST, the total, the cash given and the change; at 58 mm it is narrower. Figures by hand: 2 racks at
// ₹1,000 + 18 % = ₹2,360; cash given ₹2,500, change ₹140.
const { signInAs, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519'); ok(api('modules.apply', { changes: [{ code: 'POS', on: true }] }, dt), 'on');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const mgr = mk('Ravi', 'ravi192@demo.in', ['SALES_MGR'], '693142'), a = mk('Asha', 'asha192@demo.in', ['SALES_EXEC'], '704152'), acct = mk('Biju', 'biju192@demo.in', ['ACCOUNTANT'], '582930'), store = mk('Kumar', 'kumar192@demo.in', ['STORE_MGR'], '815263');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const rack = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Steel rack', hsn_sac: '7326', rate: 1000, barcode: '890192' }, dt), 'i').item; ok(api('items.verifyTax', { id: rack.id, version: rack.version }, acct), 'v');
  ok(api('items.opening', { id: rack.id, qty: 20, unit_cost: 600 }, store), 'o');
  const walk = ok(api('parties.save', party({ name: 'Counter sales', phone: '9847000192' }), a), 'w').party, cid = Store.find('mdm.customer', c => c.party_id === walk.id)[0].id;
  ok(api('pos.setup', { customerId: cid, locationId: ok(api('pos.home', { setup: true }, mgr), 'h').placeId }, mgr), 'set');
  ok(api('pos.open', { float: 500 }, a), 'open'); ok(api('user.language', { lang: 'hi' }, a), 'hi');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page192.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (x, pl, t) => JSON.parse(JSON.stringify(api(x, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'asha192@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('704152'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(() => go('pos')); await wait(1200);
  await p.evaluate(id => { psAdd(id); psAdd(id); }, rack.id); await wait(400);
  await p.evaluate(() => psPay()); await wait(500);
  await p.fill('#ps_got', '2500'); await p.evaluate(() => psChange()); await wait(200);
  await p.evaluate(() => psSell()); await wait(1500);
  const btn = await p.$('#modal button:has-text("रसीद छापें")');
  expect('after the sale the pop-up offers Print the receipt, in Hindi', !!btn);
  await btn.click(); await wait(1500);
  let t = await p.textContent('.thermal');
  expect('the receipt: TAX INVOICE, the rack 2 × 1000.00 at 18 %, taxable 2,000', t.includes('TAX INVOICE') && t.includes('Steel rack') && t.includes('2 NOS × 1000.00 · 18%') && t.includes('2000.00'), t.slice(0, 400));
  expect('…CGST 180, SGST 180, total ₹ 2360.00', t.includes('CGST') && t.includes('SGST') && t.includes('180.00') && t.includes('₹ 2360.00'), t.slice(0, 600));
  expect('…cash 2360.00, given 2500.00, change 140.00, and the thanks line in Hindi', t.includes('2500.00') && t.includes('140.00') && t.includes('धन्यवाद'), t.slice(-300));
  const w80 = await p.evaluate(() => document.querySelector('.thermal').getBoundingClientRect().width);
  const css = await p.evaluate(() => [...document.querySelectorAll('main style')].map(s => s.textContent).join(''));
  expect('80 mm paper: the page is set to 80 mm for printing', /size:80mm/.test(css), css);
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a192-1-receipt80.png'), fullPage: true });
  await p.evaluate(() => { S.prc.w = '58'; PAGES.posReceipt(); }); await wait(300);
  const w58 = await p.evaluate(() => document.querySelector('.thermal').getBoundingClientRect().width);
  const css58 = await p.evaluate(() => [...document.querySelectorAll('main style')].map(s => s.textContent).join(''));
  expect('58 mm paper: narrower, and the page is set to 58 mm', w58 < w80 && /size:58mm/.test(css58), [w58, w80, css58]);
  await p.screenshot({ path: path.join(OUT, 'a192-2-receipt58.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
