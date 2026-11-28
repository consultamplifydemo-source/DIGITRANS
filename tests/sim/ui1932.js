// Drop 19.32 on screen, phone width, Hindi: three orders at 7 % discount (above the seller's 5 %) wait for the sales manager, who
// ticks two and approves them together; the third stays waiting.
const { signInAs, party, editParty } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const exec = mk('Asha', 'asha1932u@demo.in', ['SALES_EXEC'], '704152'), mgr = mk('Ravi', 'ravi1932u@demo.in', ['SALES_MGR'], '693142'), acc = mk('Meera', 'meera1932u@demo.in', ['ACC_MGR'], '471920'), acct = mk('Biju', 'biju1932u@demo.in', ['ACCOUNTANT'], '582930');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item; ok(api('items.verifyTax', { id: rope.id, version: rope.version }, acct), 'v');
  const c = ok(api('parties.save', party({ name: 'Sharma', phone: '9847019321' }), exec), 'c').party; ok(editParty(acc, c.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr');
  const cid = Store.find('mdm.customer', x => x.party_id === c.id)[0].id;
  [1, 2, 3].forEach(q => { const o = ok(api('orders.save', { customerId: cid, lines: [{ item_id: rope.id, qty: q, manual_discount_pct: 7 }] }, exec), 'o').order; ok(api('orders.confirm', { id: o.id }, exec), 'c'); });
  ok(api('user.language', { lang: 'hi' }, mgr), 'hi');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1932.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (x, pl, t) => JSON.parse(JSON.stringify(api(x, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'ravi1932u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('693142'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(() => go('approvals')); await wait(1500);
  expect('three waiting, each with a tick box, and Approve the ticked greyed', (await p.$$('input[id^=ab]')).length === 3 && await p.$eval('#ap_bulk', x => x.disabled));
  await p.check('#ab0'); await p.check('#ab1'); await p.check('#ab2'); await p.uncheck('#ab2'); await wait(200);
  expect('two ticked: the button says (2), in Hindi', (await p.textContent('#ap_bulk')).includes('(2)') && (await p.textContent('#ap_bulk')).includes('टिक किए गए स्वीकृत करें'));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1932-1-ticked.png'), fullPage: true });
  await p.evaluate(() => apBulk()); await wait(2500);
  expect('two approved together; one still waiting', await p.evaluate(() => S.appr.length) === 1);
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
