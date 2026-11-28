// Drop 19.22 on screen, phone width, Hindi: Asha sees My sales this month ₹1,500 of ₹2,000 (75 %) on Orders; Ravi sets the targets
// in the pop-up.
const { signInAs, party, editParty } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {};
  const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); return u; };
  user('acc', 'Meera', 'meera1922u@demo.in', ['ACC_MGR'], '471920'); user('acct', 'Biju', 'biju1922u@demo.in', ['ACCOUNTANT'], '582930'); user('store', 'Kumar', 'kumar1922u@demo.in', ['STORE_MGR'], '815263');
  user('mgr', 'Ravi', 'ravi1922u@demo.in', ['SALES_MGR'], '693142'); user('asha', 'Asha', 'asha1922u@demo.in', ['SALES_EXEC'], '704152'); user('vinod', 'Vinod', 'vinod1922u@demo.in', ['SALES_EXEC'], '715263');
  const id = l => Store.find('mdm.user', u => u.login === l)[0].id, asha = id('asha1922u@demo.in'), vinod = id('vinod1922u@demo.in');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
  ok(api('items.verifyTax', { id: rope.id, version: rope.version }, tok.acct), 'v'); ok(api('items.opening', { id: rope.id, qty: 100, unit_cost: 40 }, tok.store), 'o');
  const c = ok(api('parties.save', party({ name: 'Sharma', phone: '9847019231' }), tok.asha), 'c').party; ok(editParty(tok.acc, c.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr');
  const cid = Store.find('mdm.customer', x => x.party_id === c.id)[0].id;
  const sell = qty => { const so = ok(api('orders.save', { customerId: cid, lines: [{ item_id: rope.id, qty }], confirm: true }, tok.asha), 'so').order; ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty }] }, tok.store), 'd'); ok(api('invoices.create', { orderId: so.id }, dt), 'inv'); };
  sell(10); sell(5);
  const month = dtYmd_(new Date()).slice(0, 7);
  
  ok(api('targets.save', { period: month, rows: [{ userId: asha, amount: 2000 }, { userId: vinod, amount: 1000 }] }, tok.mgr), 'save');
  ok(api('user.language', { lang: 'hi' }, tok.asha), 'hi'); ok(api('user.language', { lang: 'hi' }, tok.mgr), 'hi2');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1922.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const login = async (who, pin) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700); await p.fill('#login', who); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  await login('asha1922u@demo.in', '704152'); await p.evaluate(() => go('orders')); await wait(1800);
  let t = await p.textContent('#otarget');
  expect('Asha: My sales this month ₹1,500 of ₹2,000, 75 %, in Hindi, and no Set the targets', t.includes('इस महीने मेरी बिक्री') && t.includes('1,500') && t.includes('2,000') && t.includes('75%') && !t.includes('लक्ष्य तय करें'), t);
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1922-1-mine.png'), fullPage: true });
  await login('ravi1922u@demo.in', '693142'); await p.evaluate(() => go('orders')); await wait(1800);
  await p.evaluate(() => tgOpen()); await wait(800);
  t = await p.textContent('#modal');
  expect('Ravi sets the targets: Asha and Vinod with what they billed', t.includes('Asha') && t.includes('Vinod') && t.includes('75%'), t.slice(0, 300));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1922-2-set.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
