// Drop 19.19 on screen, phone width, Hindi: a new order for Sharma with rope shows Last to this customer ₹90 under the line.
const { signInAs, party, editParty } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {};
  const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); };
  user('acc', 'Meera', 'meera1919u@demo.in', ['ACC_MGR'], '471920'); user('acct', 'Biju', 'biju1919u@demo.in', ['ACCOUNTANT'], '582930'); user('store', 'Kumar', 'kumar1919u@demo.in', ['STORE_MGR'], '815263'); user('exec', 'Asha', 'asha1919u@demo.in', ['SALES_MGR'], '693142');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
  const hook = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Hook', hsn_sac: '7326', rate: 50 }, dt), 'i2').item;
  [rope, hook].forEach(i => ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'));
  ok(api('items.opening', { id: rope.id, qty: 100, unit_cost: 40 }, tok.store), 'o'); ok(api('items.opening', { id: hook.id, qty: 100, unit_cost: 20 }, tok.store), 'o2');
  const cust = (name, phone) => { const c = ok(api('parties.save', party({ name, phone }), tok.exec), 'c').party; ok(editParty(tok.acc, c.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr'); return Store.find('mdm.customer', x => x.party_id === c.id)[0].id; };
  const sharma = cust('Sharma', '9847019291'), verma = cust('Verma', '9847019292');
  const sell = (cid, item, qty, disc) => { const so = ok(api('orders.save', { customerId: cid, lines: [{ item_id: item.id, qty, manual_discount_pct: disc }], confirm: true }, tok.exec), 'so').order; ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty }] }, tok.store), 'd'); return ok(api('invoices.create', { orderId: so.id }, dt), 'inv'); };
  sell(sharma, rope, 10, 5);
  const b2 = sell(sharma, rope, 4, 10);
  sell(verma, rope, 2, 0);
  
  ok(api('user.language', { lang: 'hi' }, tok.exec), 'hi');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1919.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'asha1919u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('693142'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(() => openOrder()); await wait(1500);
  await p.selectOption('#o_cust', sharma); await p.evaluate(() => { S.ordCust = v('o_cust'); drawOrderLines(); }); await wait(300);
  await p.evaluate(id => addLine(id), rope.id); await wait(1200);
  const t = await p.textContent('#olines');
  expect('the rope line shows Last to this customer ₹90 / NOS, in Hindi', t.includes('इस ग्राहक को पिछली बार') && t.includes('90') && t.includes('NOS'), t.slice(0, 300));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1919-1-order.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
