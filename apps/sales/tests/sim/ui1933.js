// Drop 19.33 on screen, phone width, Hindi: an order of 2 ropes at 7 % discount, approved; Order again opens a new draft for the
// same customer with 2 ropes at today's price and no discount.
const { signInAs, party, editParty } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const exec = mk('Asha', 'asha1933u@demo.in', ['SALES_EXEC'], '704152'), mgr = mk('Ravi', 'ravi1933u@demo.in', ['SALES_MGR'], '693142'), acc = mk('Meera', 'meera1933u@demo.in', ['ACC_MGR'], '471920'), acct = mk('Biju', 'biju1933u@demo.in', ['ACCOUNTANT'], '582930');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item; ok(api('items.verifyTax', { id: rope.id, version: rope.version }, acct), 'v');
  const c = ok(api('parties.save', party({ name: 'Sharma', phone: '9847019331' }), exec), 'c').party; ok(editParty(acc, c.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr');
  const cid = Store.find('mdm.customer', x => x.party_id === c.id)[0].id;
  const o1 = ok(api('orders.save', { customerId: cid, lines: [{ item_id: rope.id, qty: 2, manual_discount_pct: 3 }], confirm: true }, exec), 'o').order;
  ok(api('user.language', { lang: 'hi' }, exec), 'hi');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1933.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (x, pl, t) => JSON.parse(JSON.stringify(api(x, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'asha1933u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('704152'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(id => openOrder(id), o1.id); await wait(1500);
  expect('a confirmed order offers Order again, in Hindi', (await p.textContent('#app')).includes('फिर से ऑर्डर करें'));
  await p.evaluate(() => soAgain()); await wait(1500);
  const st = await p.evaluate(() => ({ page: S.page, cust: S.ordCust, lines: S.ordLines.map(function (l) { return [l.qty, l.manual_discount_pct]; }), id: S.ord.order ? S.ord.order.id : null }));
  expect('a new draft: same customer, 2 ropes, no discount, not the old order', st.page === 'orderForm' && st.cust === cid && JSON.stringify(st.lines) === '[[2,0]]' && st.id === null, st);
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1933-1-again.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
