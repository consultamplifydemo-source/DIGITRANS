// Drop 19.35 on screen, phone width, Hindi: the bill with ₹1,180 due offers Remind on WhatsApp: a link to the customer's number with
// the bill, what is due and the UPI link.
const { signInAs, party, editParty } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {};
  const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); };
  user('acc', 'Meera', 'meera1935u@demo.in', ['ACC_MGR'], '471920'); user('acct', 'Biju', 'biju1935u@demo.in', ['ACCOUNTANT'], '582930'); user('store', 'Kumar', 'kumar1935u@demo.in', ['STORE_MGR'], '815263'); user('exec', 'Asha', 'asha1935u@demo.in', ['SALES_MGR'], '693142');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
  ok(api('items.verifyTax', { id: rope.id, version: rope.version }, tok.acct), 'v'); ok(api('items.opening', { id: rope.id, qty: 100, unit_cost: 40 }, tok.store), 'o');
  const c = ok(api('parties.save', party({ name: 'Sharma', phone: '9847019352' }), tok.exec), 'c').party; ok(editParty(tok.acc, c.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr');
  const cid = Store.find('mdm.customer', x => x.party_id === c.id)[0].id;
  const so = ok(api('orders.save', { customerId: cid, lines: [{ item_id: rope.id, qty: 10 }], confirm: true }, tok.exec), 'so').order;
  ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty: 10 }] }, tok.store), 'd');
  const bill = ok(api('invoices.create', { orderId: so.id }, dt), 'inv');
  const co = Store.all('mdm.company')[0], name = co.trade_name || co.legal_name;
  
  const ba = Store.find('mdm.bank_account', x => x.account_kind !== 'cash')[0];
  Tx.run('t', Jobs.sysUser(co.id), tx => { Store.find('mdm.bank_account', x => x.id !== ba.id && String(x.is_default_receipt) === 'true').forEach(x => tx.update('mdm.bank_account', x.id, { is_default_receipt: false })); tx.update('mdm.bank_account', ba.id, { is_default_receipt: true, upi_id: 'demo@okaxis' }); });
  ok(api('user.language', { lang: 'hi' }, tok.exec), 'hi');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1935.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.evaluate(() => { window.qrcode = function () { return { addData: function () {}, make: function () {}, getModuleCount: function () { return 21; }, isDark: function (r, c) { return (r * 7 + c * 3) % 5 === 0; } }; }; });   // stand-in for the QR library
  await p.fill('#login', 'asha1935u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('693142'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(id => call('invoices.get', { id: id }, function (x) { S.billDoc = x; go('billView'); }), bill.id); await wait(1500);
  const t = await p.textContent('#app');
  expect('the bill shows Scan to pay by UPI, in Hindi, with ₹1,180 and the UPI id', t.includes('UPI से भुगतान के लिए स्कैन करें') && t.includes('1,180') && t.includes('demo@okaxis'), t.slice(-500));
  const href = await p.$eval('a[href^="https://wa.me/"]', a => a.href).catch(() => '');
  expect('Remind on WhatsApp goes to 91 9847019352 with the bill, ₹1,180 and the UPI link', href.startsWith('https://wa.me/919847019352?text=') && decodeURIComponent(href).includes('1,180') && decodeURIComponent(href).includes('upi://pay?pa=demo%40okaxis'), href.slice(0, 300));
  expect('the QR is drawn', !!(await p.$('#bill_qr svg.qr')));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1935-1-bill.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
