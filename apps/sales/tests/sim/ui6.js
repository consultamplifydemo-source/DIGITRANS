// Drop 6 in the real page: Sales raises a return, the store counts it in, Accounts posts the credit note;
// Accounts takes an advance for a service (receipt voucher) and records a returned cheque.
const { signInAs, party, editParty } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { exec: ['Asha Sales', 'asha@demo.in', ['SALES_EXEC']], store: ['Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']], accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const cust = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5' }), tok.exec), 'c').party;
  const t30 = ok(api('parties.get', {}, tok.accMgr), 'lk').terms.find(t => t.name === '30 days').id;
  ok(editParty(tok.accMgr, cust.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  let bolt = ok(api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100, floor_price: 50 }, dt), 'i').item;
  ok(api('items.verifyTax', { id: bolt.id, version: bolt.version }, tok.acct), 'v');
  ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 60 }, tok.store), 'open');
  const o = ok(api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === cust.id)[0].id, lines: [{ item_id: bolt.id, qty: 10 }] }, tok.exec), 'o').order;
  ok(api('orders.confirm', { id: o.id }, tok.exec), 'conf');
  const pend = ok(api('deliveries.pending', {}, tok.store), 'dp').find(x => x.id === o.id);
  ok(api('deliveries.create', { orderId: o.id, lines: pend.lines.map(l => ({ soLineId: l.soLineId, qty: l.left })) }, tok.store), 'd');
  const inv = ok(api('invoices.create', { orderId: o.id }, tok.exec), 'inv');

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page6.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const results = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= 390);
  const as = async (login) => {
    await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900);
  };
  const tile = async name => { await toTile(p, name); await p.click(`.tile:has(span:text-is("${name}"))`); await wait(800); };
  const main = () => p.textContent('main');

  // 1. Sales raises a return
  await as('asha@demo.in'); await tile('Credit notes and returns');
  await p.click('main .btn:has-text("New")'); await wait(700);
  await p.selectOption('#cn_party', cust.id); await wait(800);
  await p.selectOption('#cn_bill', inv.id); await wait(500);
  await p.fill('#cq0', '3'); await p.fill('#cn_note', 'Wrong size sent');
  expect('return form says the store counts the goods in', (await main()).includes('The store counts the goods in'));
  await shot('d6-1-credit');
  expect('credit note form fits a phone', await fits());
  await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('draft credit note, goods awaited', (await main()).includes('CREDIT NOTE') && (await main()).includes('Goods awaited'));

  // 2. the store counts in 2 good
  await as('chandran@demo.in'); await tile('Credit notes and returns');
  expect('the store sees goods coming back', (await main()).includes('Goods coming back'));
  await p.click('#app button.item'); await wait(800);
  await p.fill('#kq0', '2'); await p.click('main .btn:has-text("Count in")'); await wait(900);
  expect('counted in: 2 received', Store.all('sales.credit_note')[0].goods_status === 'received' && Number(Store.all('sales.credit_note_line')[0].qty) === 2);
  await shot('d6-2-countin');

  // 3. Accounts posts
  await as('biju@demo.in'); await tile('Credit notes and returns');
  await p.click('#app button.item'); await wait(800);
  await p.click('main .btn:has-text("Post")'); await wait(900);
  expect('Accounts posts the credit note', Store.all('sales.credit_note')[0].status === 'posted');

  // 4. an advance for a service
  await as('biju@demo.in'); await tile('Collect payment').catch(async () => { (await toTile(p, 'Collect', false)) || await toTile(p, 'Receive', false); await p.click('.tile:has(span:text-matches("Collect|Receive", "i"))'); await wait(800); });
  await p.check('#r_adv'); await wait(500);
  await p.selectOption('#r_party', cust.id); await wait(800);
  await p.selectOption('#r_gst', g18);
  await p.click('.modes button:nth-child(3)'); await wait(300);
  await p.fill('#r_amt', '11800'); if (await p.$('#r_ref')) await p.fill('#r_ref', 'UTR77');
  await shot('d6-3-advance');
  await p.click('main .btn:has-text("Save")'); await wait(1200);
  expect('receipt voucher for the advance shows CGST and SGST', (await main()).includes('RECEIPT VOUCHER') && (await main()).includes('CGST 9%'));
  await shot('d6-4-voucher');

  // 5. a returned cheque
  ok(api('receipts.create', { partyId: cust.id, amount: 500, mode: 'cheque', instrument_no: '004512' }, tok.acct), 'chq');
  await as('biju@demo.in'); await tile('Cheques returned');
  await p.click('main .btn:has-text("Returned unpaid")'); await wait(400);
  await p.fill('#bo_why0', 'Funds insufficient'); await p.fill('#bo_ch0', '250');
  await p.click('#bf0 .btn'); await wait(900);
  expect('cheque marked returned with the notice date shown', Store.find('fin.receipt', r => r.instrument_no === '004512')[0].status === 'bounced' && (await main()).includes('Demand notice by'));
  await shot('d6-5-bounce');
  expect('cheques screen fits a phone', await fits());

  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
})();
