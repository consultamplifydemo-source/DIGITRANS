// Drop 4.2 in the real page: keyboard PIN, Home from any screen, company colours, GST rate book, document numbers,
// an order at an agreed final amount with tax included, and the archive.
const { signInAs, party, editParty } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], exec: ['Asha Sales', '9876543210', ['SALES_EXEC']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']],
    accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']], owner: ['Thomas Owner', 'thomas@demo.in', ['OWNER']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const cust = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5' }), tok.exec), 'c').party;
  ok(editParty(tok.accMgr, cust.id, b => Object.assign(b.customer, { credit_limit: 100000, credit_status: 'open' })), 'credit');
  const g18 = ok(api('items.get', {}, dt), 't').taxes.find(t => t.rate === 18).id;
  let paint = ok(api('items.save', { name: 'Paint 1L', hsn_sac: '3209', tax_code_id: g18, base_uom: 'NOS', rate: 100, mrp: 130, floor_price: 90 }, dt), 'i').item;
  ok(api('items.verifyTax', { id: paint.id, version: paint.version }, tok.acct), 'v');
  ok(api('items.opening', { id: paint.id, qty: 100, unit_cost: 60 }, dt), 'o');

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page42.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fresh = async () => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700); };
  const results = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  process.on('unhandledRejection', e => { results.forEach(r => console.log(r)); console.log('page errors:', errors); console.log(e.message.split('\n')[0]); console.log('UI FAILED'); process.exit(1); });
  const noSideScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= 390);
  const as = async who => { await fresh(); await p.fill('#login', people[who][1]); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900); };

  // 1. PIN from the PC keyboard: type the login, Enter, type the 6 digits, Backspace works, Enter signs in
  await fresh();
  expect('sign-in tells you the keyboard works', (await p.textContent('main')).includes('keyboard'));
  await p.fill('#login', people.exec[1]); await p.press('#login', 'Enter');
  await p.keyboard.type('5839'); await p.keyboard.press('Backspace'); await p.keyboard.type('920');
  expect('typed digits fill the dots (Backspace removed one)', await p.$$eval('#dots span.f', s => s.length) === 6);
  await shot('d42-1-keyboard-pin');
  await p.keyboard.type('0'); await p.keyboard.press('Enter'); await wait(900);
  expect('Enter signs in', await p.isVisible('.grid'));

  // 2. Home from any screen
  await toTile(p, 'Order', false); await p.click('.tile:has-text("Order")'); await wait(); await p.click('button:has-text("New")'); await wait(600);
  expect('a Home button on inner screens', await p.isVisible('header .iconbtn[aria-label="Home"]'));
  await p.click('header .iconbtn[aria-label="Home"]'); await wait(600);
  expect('Home goes straight to the menu', await p.isVisible('.grid') && !(await p.isVisible('header .iconbtn[aria-label="Home"]')));

  // 3. order at an agreed final amount, tax included
  await toTile(p, 'Order', false); await p.click('.tile:has-text("Order")'); await wait(); await p.click('button:has-text("New")'); await wait(700);
  await p.selectOption('#o_cust', { label: 'Sharma Traders · Kochi' });
  await p.selectOption('#o_add', await p.$eval('#o_add', s => [...s.options].find(o => o.text.startsWith('Paint')).value)); await wait(200);
  for (let i = 0; i < 9; i++) await p.click('.qty button[aria-label="More"]');
  expect('without tax: 10 × 100 + 18% = 1,180', (await p.textContent('#osum')).includes('1,180'));
  await p.check('#o_inc'); await wait(200);
  expect('ticking "Include taxes" shows the hint and prices with GST (118)', await p.isVisible('#o_inc_hint') && await p.inputValue('#lp0') === '118');
  await p.fill('#la0', '1150'); await p.dispatchEvent('#la0', 'input'); await wait(200);
  const sum = await p.textContent('#osum');
  expect('agreed 1,150: total 1,150 = 974.58 + 175.42', sum.includes('1,150') && sum.includes('974.58') && sum.includes('175.42'));
  expect('price and discount follow the amount (115, 2.54%)', await p.inputValue('#lp0') === '115' && await p.inputValue('#ld0') === '2.54');
  expect('order form still fits a phone', await noSideScroll());
  await shot('d42-2-order-inclusive');
  await p.click('main .btn:has-text("Send")'); await wait(900);
  const main = await p.textContent('main');
  expect('saved and confirmed at exactly 1,150 with the tax-included mark', main.includes('1,150') && main.includes('Include taxes'));
  await shot('d42-3-order-saved');

  // 4. colours: Super admin picks corporate colours; everyone sees them
  await as('sup'); await toTile(p, 'Company', false); await p.click('.tile:has-text("Company")'); await wait(800);
  await p.fill('#c_primary', '#1d4e89'); await p.dispatchEvent('#c_primary', 'input'); await wait(200);
  expect('preview recolours the screen at once', await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand').trim().toUpperCase() === '#1D4E89'));
  await p.evaluate(() => saveColours()); await wait(700); await shot('d42-4-colours');
  await as('exec');
  expect('sales executive sees the corporate colour after signing in', await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand').trim().toUpperCase() === '#1D4E89'));
  await shot('d42-5-home-corporate');

  // 5. document numbers
  await as('sup'); await toTile(p, 'Document numbers', false); await p.click('.tile:has-text("Document numbers")'); await wait(800);
  await p.fill('#np0', 'ORD/{FY2}/#####'); await p.dispatchEvent('#np0', 'input'); await wait(150);
  expect('preview updates while typing', /^ORD\/26-27\/\d{5}$/.test((await p.textContent('#nv0')).trim()));
  await p.click('[data-f="num0"] .btn'); await wait(700);
  expect('saved: the server preview agrees', /^ORD\/26-27\/\d{5}$/.test((await p.textContent('#nv0')).trim()));
  expect('numbers page fits a phone', await noSideScroll());
  await shot('d42-6-numbers');

  // 6. GST rate book
  await as('acct'); await toTile(p, 'GST rates', false); await p.click('.tile:has-text("GST rates")'); await wait(800);
  expect('rate book shows 3209 at 18%, checked', (await p.textContent('#hlist')).includes('3209') && (await p.textContent('#hlist')).includes('Checked'));
  const fd = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);
  await p.selectOption('#hn0', { label: 'GST 5%' }); await p.fill('#hf0', fd); await p.fill('#hm0', 'Notification 9/2026');
  await p.click('[data-f="hsn0"] .btn'); await wait(700);
  expect('new rate and date saved', (await p.inputValue('#hf0')) === fd);
  expect('rate book fits a phone', await noSideScroll());
  await shot('d42-7-hsn');

  // 7. archive: policy, and an order brought back
  await as('owner'); await toTile(p, 'Archive', false); await p.click('.tile:has-text("Archive")'); await wait(800);
  expect('archive page lists the modules', (await p.textContent('main')).includes('Sales') && (await p.$$('[data-f^="arch"]')).length >= 3);
  await shot('d42-8-archive');
  const o = ok(api('orders.list', {}, tok.exec), 'ol')[0];
  Tx.run('t', Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], ''), tx => tx.update('sales.sales_order', o.id, { status: 'cancelled' }));
  ok(api('archive.record', { table: 'sales.sales_order', id: o.id }, dt), 'arch');
  await as('exec'); await toTile(p, 'Order', false); await p.click('.tile:has-text("Order")'); await wait(700); await p.click('.chips button:has-text("All")'); await wait(500);   // the All chip by its name (Drop 19.52's Late chip moved it from the 4th place)
  expect('archived order hidden from the everyday list', !(await p.textContent('#olist')).includes('Sharma'));
  await p.check('.archtoggle input'); await wait(700);
  expect('"Include archived" shows it, marked', (await p.textContent('#olist')).includes('Sharma') && (await p.textContent('#olist')).includes('Archive'));
  await p.click('#olist .item'); await wait(700);
  expect('archived order opens read-only with Bring back', await p.isVisible('button:has-text("Bring back")'));
  await shot('d42-9-archived-order');
  await p.click('button:has-text("Bring back")'); await wait(800);
  expect('brought back: no archive banner', !(await p.isVisible('button:has-text("Bring back")')));

  results.forEach(r => console.log(r));
  console.log('page errors:', errors.length ? errors : 'none');
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
  await b.close();
})();
