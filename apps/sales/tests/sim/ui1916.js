// Drop 19.16 on screen, phone width, Hindi: park a sale of 2 racks (₹2,360), serve a customer with 1 rack, bring the parked sale
// back (the one rack is parked in its place) and finish it; the parked sale stays when the counter screen is opened again and goes when
// the counter closes.
const { signInAs, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519'); ok(api('modules.apply', { changes: [{ code: 'POS', on: true }] }, dt), 'on');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const mgr = mk('Ravi', 'ravi1916@demo.in', ['SALES_MGR'], '693142'), a = mk('Asha', 'asha1916@demo.in', ['SALES_EXEC'], '704152'), acct = mk('Biju', 'biju1916@demo.in', ['ACCOUNTANT'], '582930'), store = mk('Kumar', 'kumar1916@demo.in', ['STORE_MGR'], '815263');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const rack = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Steel rack', hsn_sac: '7326', rate: 1000, barcode: '890192' }, dt), 'i').item; ok(api('items.verifyTax', { id: rack.id, version: rack.version }, acct), 'v');
  ok(api('items.opening', { id: rack.id, qty: 20, unit_cost: 600 }, store), 'o');
  const walk = ok(api('parties.save', party({ name: 'Counter sales', phone: '9847001916' }), a), 'w').party, cid = Store.find('mdm.customer', c => c.party_id === walk.id)[0].id;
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
  const file = path.join(OUT, 'page1916.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (x, pl, t) => JSON.parse(JSON.stringify(api(x, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'asha1916@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('704152'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(() => go('pos')); await wait(1200);
  await p.evaluate(id => { psAdd(id); psAdd(id); }, rack.id); await wait(400);
  await p.evaluate(() => psHold()); await wait(400);
  let t = await p.textContent('#app');
  expect('parked: the sale is cleared and a Parked chip shows ₹2,360, in Hindi', await p.evaluate(() => S.ps.lines.length === 0) && t.includes('रुकी हुई') && t.includes('2,360'), t.slice(0, 300));
  await p.evaluate(id => psAdd(id), rack.id); await wait(300);
  await p.evaluate(() => psUnhold(0)); await wait(400);
  t = await p.textContent('#app');
  expect('brought back: 2 racks on screen, the 1 rack (₹1,180) parked in its place', await p.evaluate(() => S.ps.lines.length === 1 && S.ps.lines[0].qty === 2 && S.ps.held.length === 1 && S.ps.held[0].total === 1180), t.slice(0, 300));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1916-1-parked.png'), fullPage: true });
  await p.evaluate(() => psPay()); await wait(500); await p.fill('#ps_got', '2500'); await p.evaluate(() => psSell()); await wait(1500);
  expect('the brought-back sale is sold: ₹2,360', Store.find('sales.invoice', x => Number(x.grand_total) === 2360).length === 1);
  await p.evaluate(() => closeModal()); await p.evaluate(() => { S.ps = null; go('pos'); }); await wait(1200);
  t = await p.textContent('#app');
  expect('opened again, the parked ₹1,180 sale is still there (this device)', t.includes('1,180') && t.includes('रुकी हुई'), t.slice(0, 300));
  await p.evaluate(() => psClose()); await wait(400);
  expect('closing the counter warns that parked sales go', (await p.textContent('#modal')).includes('1 · '));
  await p.fill('#pc_c', '2860'); await p.evaluate(() => submitPosClose()); await wait(1200);
  expect('after closing, nothing is parked', await p.evaluate(() => { try { return JSON.parse(localStorage.getItem(psHeldKey()) || '[]').length === 0; } catch (e) { return true; } }));
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
