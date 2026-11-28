// Drop 19.45 on screen, phone width, Malayalam: under Deliver, a delivery sent shows Tell the customer: WhatsApp to the customer with
// the challan, the order and the vehicle.
const { signInAs, party, editParty } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {};
  const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); };
  user('acc', 'Meera', 'meera1945u@demo.in', ['ACC_MGR'], '471920'); user('acct', 'Biju', 'biju1945u@demo.in', ['ACCOUNTANT'], '582930'); user('store', 'Kumar', 'kumar1945u@demo.in', ['STORE_MGR'], '815263'); user('exec', 'Asha', 'asha1945u@demo.in', ['SALES_MGR'], '693142');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
  ok(api('items.verifyTax', { id: rope.id, version: rope.version }, tok.acct), 'v'); ok(api('items.opening', { id: rope.id, qty: 100, unit_cost: 40 }, tok.store), 'o');
  const c = ok(api('parties.save', party({ name: 'Sharma', phone: '9847019451' }), tok.exec), 'c').party; ok(editParty(tok.acc, c.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr');
  const cid = Store.find('mdm.customer', x => x.party_id === c.id)[0].id;
  const so = ok(api('orders.save', { customerId: cid, lines: [{ item_id: rope.id, qty: 10 }], confirm: true }, tok.exec), 'so').order;
  ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty: 6 }], vehicle_no: 'kl07ab1234' }, tok.store), 'd1');
  ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty: 4 }] }, tok.store), 'd2');
  
  ok(api('user.language', { lang: 'ml' }, tok.store), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1945.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'kumar1945u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('815263'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(() => go('deliver')); await wait(2000);
  let t = await p.textContent('#app');
  expect('Deliver lists the two sent, to confirm, in Malayalam', t.includes('അയച്ചു, എത്തിയെന്ന് ഉറപ്പാക്കുക') && t.includes('KL07AB1234'), t.slice(0, 400));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1945-1-sent.png'), fullPage: true });
  const hrefs = await p.$$eval('a[href^="https://wa.me/"]', a => a.map(x => decodeURIComponent(x.href)));
  expect('each sent delivery has Tell the customer: WhatsApp to 91 9847019451 with the challan, order and vehicle (in Malayalam)', hrefs.length === 2 && hrefs.every(h => h.startsWith('https://wa.me/919847019451?text=')) && hrefs.some(h => h.includes('KL07AB1234')), hrefs);
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
