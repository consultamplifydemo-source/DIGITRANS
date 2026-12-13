// Drop 4 in the real page: order → approval → delivery → bill → receipt, each by the right person.
const { signInAs, party, editParty } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { exec: ['Asha Sales', '9876543210', ['SALES_EXEC']], smgr: ['Ravi Sales Manager', 'ravi@demo.in', ['SALES_MGR']],
    store: ['Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']], cashier: ['Lali Cashier', 'lali@demo.in', ['CASHIER']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']], accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const cust = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5' }), tok.exec), 'c').party;
  ok(editParty(tok.accMgr, cust.id, b => Object.assign(b.customer, { credit_limit: 100000, credit_status: 'open' })), 'credit');
  const g18 = ok(api('items.get', {}, dt), 't').taxes.find(t => t.rate === 18).id;
  for (const [name, hsn, rate, qty, cost] of [['Steel bolt M8', '7318', 100, 50, 60], ['Hex nut M8', '7318', 10, 500, 6]]) {
    let it = ok(api('items.save', { name, hsn_sac: hsn, tax_code_id: g18, base_uom: 'NOS', rate }, dt), 'i').item;
    ok(api('items.verifyTax', { id: it.id, version: it.version }, tok.acct), 'v');
    ok(api('items.opening', { id: it.id, qty, unit_cost: cost }, dt), 'o');
  }

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '../../src'), 'Index.html'), 'utf8')   /* Drop 24.4: DT_SRC, the built page */.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page4.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async who => {
    await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', people[who][1]); for (const d of '583920') await p.click(`.pinpad button:text-is("${d}")`);
    await p.click('button.btn:has-text("Sign in")'); await wait(800);
  };
  const results = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };

  // 1. sales executive books an order at 7% (her limit is 5%)
  await as('exec'); await shot('d4-1-home-sales');
  await toTile(p, 'Order', false); await p.click('.tile:has-text("Order")'); await wait();
  await p.click('button:has-text("New")'); await wait(700);
  await p.selectOption('#o_cust', { label: 'Sharma Traders · Kochi' });
  await p.selectOption('#o_add', await p.$eval('#o_add', s => [...s.options].find(o => o.text.startsWith('Steel bolt')).value)); await wait(200);
  for (let i = 0; i < 9; i++) await p.click('.qty button[aria-label="More"]');
  await p.fill('.line input[aria-label="Discount %"]', '7'); await p.dispatchEvent('.line input[aria-label="Discount %"]', 'input'); await wait(200);
  expect('form warns that 7% needs the manager', (await p.textContent('#osum')).includes('5%'));
  expect('totals on screen: 10 × 93 + 18% = 1,097.40', (await p.textContent('#osum')).includes('1,097.4'));
  expect('order form fits a phone (no sideways scroll)', await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  await shot('d4-2-order-form');
  await p.click('main .btn:has-text("Send")'); await wait(900);
  expect('order waits for approval', (await p.textContent('main')).includes('Waiting for approval') && (await p.textContent('main')).includes('Ravi Sales Manager'));
  await shot('d4-3-order-waiting');

  // 2. sales manager approves from the home banner
  await as('smgr');
  expect('home shows the waiting banner', await p.isVisible('.banner:has-text("Waiting for you")'));
  await p.click('.banner'); await wait(700); await shot('d4-4-approvals');
  await p.click('main .btn:has-text("Approve")'); await wait(800);
  expect('inbox empty after approving', (await p.textContent('main')).includes('Nothing waiting'));

  // 3. storekeeper sends it
  await as('store'); await toTile(p, 'Deliver', false); await p.click('.tile:has-text("Deliver")'); await wait(700);
  expect('delivery screen lists the order with 10 to send', await p.inputValue('input[id^="dq0_0"]') === '10');
  await p.fill('#dv0', 'KL07AB1234'); await shot('d4-5-deliver');
  await p.click('main .btn:has-text("Send")'); await wait(800);
  expect('nothing left to send', (await p.textContent('main')).includes('Nothing to send'));

  // 4. sales executive makes the bill
  await as('exec'); await toTile(p, 'Bill', false); await p.click('.tile:has-text("Bill")'); await wait(800); await shot('d4-6-bills');
  await p.click('#bpend .btn:has-text("Bill")'); await wait(1000);
  const bill = await p.textContent('.bill');
  expect('printable bill: TAX INVOICE, number, CGST, total 1,097', bill.includes('TAX INVOICE') && bill.includes('INV/2026-27/0001') && bill.includes('CGST') && bill.includes('1097.00'));
  expect('amount in words', bill.includes('One Thousand Ninety-Seven Rupees Only'));
  expect('bill fits a phone (no sideways scroll)', await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  await shot('d4-7-bill');
  await p.emulateMedia({ media: 'print' }); await p.screenshot({ path: path.join(OUT, 'd4-8-bill-print.png'), fullPage: true }); await p.emulateMedia({ media: 'screen' });

  // 5. cashier collects by UPI
  await as('cashier'); await toTile(p, 'Collect', false); await p.click('.tile:has-text("Collect")'); await wait(700);
  await p.selectOption('#r_party', { index: 1 }); await wait(700);
  await p.check('.list input[type=checkbox]'); await wait(300);
  expect('ticking the bill fills the amount', await p.inputValue('#r_amt') === '1097');
  await p.click('.modes button:has-text("UPI")'); await wait(200);
  await p.fill('#r_ref', 'UPI4471'); await shot('d4-9-collect');
  await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('customer no longer owes anything', !(await p.textContent('main')).includes('Sharma Traders'));

  // 6. Malayalam order list
  await as('exec'); await p.click('.lang:has-text("മലയാളം")'); await wait(700);
  await p.click('.tile.grp[data-g="sales"]'); await wait(900); await p.click('#deptWork + .grid .tile >> nth=0'); await wait(700); await p.click('.chips button >> nth=3'); await wait(600); await shot('d4-10-orders-ml');   // Done (Drop 19.52 put Late before it)
  expect('order shows as billed in Malayalam', (await p.textContent('main')).includes('ബിൽ ചെയ്തു'));

  results.forEach(r => console.log(r));
  console.log('page errors:', errors.length ? errors : 'none');
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
  await b.close();
})();
