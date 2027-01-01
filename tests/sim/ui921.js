// Drop 9.2.1 in the real page, on a phone: the store manager gives sugar a 50 kg bag and buys it in bags; Purchase orders bags
// (the rate per bag comes from the kg rate, the screen shows the kg); the storekeeper receives bags (stock in kg); Sales sells
// bags (price per bag from the kg rate); the storekeeper delivers them. Malayalam captions on the item form.
const { signInAs, party, editParty, approvePending } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { smgr: ['Suresh Stores', 'suresh@demo.in', ['STORE_MGR']], store: ['Kumar Store', 'kumar@demo.in', ['STOREKEEPER']],
    acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']], accMgr: ['Meera Accounts', 'meera@demo.in', ['ACC_MGR']], pexec: ['Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']],
    sales: ['Asha Sales', 'asha@demo.in', ['SALES_EXEC']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
  const it0 = ok(api('items.save', { name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, purchase_rate: 40 }, dt), 'item').item;
  ok(api('items.verifyTax', { id: it0.id, version: it0.version }, tok.acct), 'v');
  const onHand = () => Store.find('purchase.stock_balance', b => b.item_id === it0.id).reduce((s, b) => s + Number(b.on_hand), 0);
  const vendor = ok(api('parties.save', party({ name: 'Kerala Sugars', gstin: '32AAACK1234F1Z1', phone: '9847000001', customer: false, vendor: true }), tok.pexec), 'vendor').party;
  ok(api('parties.verify', { id: vendor.id, version: Store.get('mdm.party', vendor.id).version }, tok.accMgr), 'verify');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page921.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async login => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = () => p.textContent('main');
  const tile = async name => { await p.evaluate(() => go('home', true)); await wait(600); await toTile(p, name); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(900); };
  const shot = n => p.screenshot({ path: path.join(OUT, 'a921-' + n + '.png'), fullPage: true });

  // ---------- 1. The store manager adds a 50 kg bag and buys in bags
  await as('suresh@demo.in');
  await p.evaluate(id => openItem(id), it0.id); await wait(900);
  expect('the item form names the stock unit and has Other units with no Buy in yet', (await text()).includes('Stock unit') && (await text()).includes('Other units') && await p.$('#t_buy[type="hidden"]') !== null);
  await p.click('main button[onclick="itemUnitAdd()"]'); await wait(400);
  await p.selectOption('#cu_0', 'BAG'); await wait(400);
  await p.fill('#cf_0', '50'); await p.dispatchEvent('#cf_0', 'change'); await wait(400);
  expect('with a unit on the list, Buy in and Sell in offer it as "BAG (50 KGS)"', await p.$eval('#t_buy', x => [...x.options].map(o => o.textContent).join('|')) === 'KGS|BAG (50 KGS)');
  await p.selectOption('#t_buy', 'BAG');
  await shot('1-units');
  expect('the item form fits a phone', await fits());
  await p.click('main .btn[onclick="saveItem()"]'); await wait(900);
  const item = Store.get('mdm.item', it0.id), cv = Store.find('mdm.item_uom_conversion', c => c.item_id === it0.id);
  expect('saved: 1 BAG = 50 KGS, bought in bags', item.purchase_uom === 'BAG' && cv.length === 1 && cv[0].uom_code === 'BAG' && Number(cv[0].factor) === 50);
  expect('after saving the form shows the unit and Buy in', await p.$eval('#cf_0', x => x.value) === '50' && await p.$eval('#t_buy', x => x.value) === 'BAG');

  // ---------- 2. Purchase orders bags
  await as('priya@demo.in');
  await p.evaluate(() => newPo()); await wait(900);
  await p.selectOption('#po_vendor', vendor.id); await wait(300);
  await p.selectOption('#po_add', it0.id); await wait(500);
  const line = '#polines .line';
  expect('the line takes Buy in (BAG) and the kg rate × 50 = ₹2,000 a bag', await p.$eval(line + ' select', x => x.value) === 'BAG' && await p.$eval(line + ' .prices label:nth-child(3) input', x => x.value) === '2000');
  expect('the line shows the kg: = 50 KGS', (await p.textContent(line)).includes('= 50 KGS'));
  await p.fill(line + ' .prices label:nth-child(1) input', '3'); await wait(300);
  expect('3 bags: = 150 KGS, ₹6,000', (await p.textContent(line)).includes('= 150 KGS') && (await p.textContent('#posum')).includes('6,000'));
  await p.selectOption(line + ' select', 'KGS'); await wait(400);
  expect('switching the line to kg turns it into 150 at ₹40 (same amount)', await p.$eval(line + ' .prices label:nth-child(1) input', x => x.value) === '150' && await p.$eval(line + ' .prices label:nth-child(3) input', x => x.value) === '40' && (await p.textContent('#posum')).includes('6,000'));
  await p.selectOption(line + ' select', 'BAG'); await wait(400);
  await shot('2-po');
  expect('the order form fits a phone', await fits());
  await p.click('main .btn[onclick="savePo(true)"]'); await wait(1200);
  const pol = Store.find('purchase.po_line', l => l.item_id === it0.id)[0];
  expect('sent: 3 BAG at ₹2,000, factor 50', pol && pol.uom_code === 'BAG' && Number(pol.factor) === 50 && Number(pol.qty) === 3 && Number(pol.rate) === 2000);
  expect('the order shows 3 BAG = 150 KGS', (await text()).includes('3 BAG') && (await text()).includes('= 150 KGS'));

  approvePending(pol.purchase_order_id);   // Drop 24: someone else approves
  // ---------- 3. The storekeeper receives bags
  await as('kumar@demo.in');
  await tile('Receive goods');
  expect('the receiving line is in bags, 50 KGS each', (await text()).includes('3 BAG') && (await text()).includes('50 KGS'));
  await p.fill('#gq0_0', '3'); await p.fill('#gx0_0', '3');
  await p.click('main .btn[onclick="receiveGoods(0)"]'); await wait(1000);
  expect('received: 150 kg in stock', onHand() === 150);

  // ---------- 4. Sales sells two bags
  const cust = ok(api('parties.save', party({ name: 'Sweet Bakers', phone: '9847011111', gstin: '32ABCDE1234F1Z5' }), tok.sales), 'cust').party;
  const t30 = ok(api('parties.get', {}, tok.accMgr), 'lk').terms.find(t => t.name === '30 days').id;
  ok(editParty(tok.accMgr, cust.id, x => Object.assign(x.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
  const custId = Store.find('mdm.customer', c => c.party_id === cust.id)[0].id;
  await as('asha@demo.in');
  await p.evaluate(() => openOrder(null)); await wait(900);
  await p.selectOption('#o_cust', custId); await wait(300);
  await p.selectOption('#o_add', it0.id); await wait(500);
  const ol = '#olines .line';
  expect('the order line is in kg (Sell in) with a unit picker', await p.$eval(ol + ' select', x => x.value) === 'KGS' && await p.$eval('#lp0', x => x.value) === '50');
  await p.selectOption(ol + ' select', 'BAG'); await wait(400);
  await p.fill(ol + ' .qty input', '2'); await p.press(ol + ' .qty input', 'Tab'); await wait(400);
  expect('in bags: ₹2,500 a bag, 2 bags = ₹5,000, = 100 KGS', await p.$eval('#lp0', x => x.value) === '2500' && await p.$eval('#la0', x => x.value) === '5000' && (await p.textContent(ol)).includes('= 100 KGS'));
  await shot('3-order');
  expect('the sales order fits a phone', await fits());
  await p.click('main .btn[onclick="saveOrder(true)"]'); await wait(1200);
  const sol = Store.find('sales.so_line', l => l.item_id === it0.id)[0];
  expect('saved and sent: 2 BAG, factor 50, ₹5,000', sol && sol.uom_code === 'BAG' && Number(sol.factor) === 50 && Number(sol.line_amount) === 5000);
  expect('the confirmed order shows 2 BAG (= 100 KGS)', (await text()).includes('2 BAG') && (await text()).includes('= 100 KGS'));

  // ---------- 5. The storekeeper delivers the bags
  await as('kumar@demo.in');
  await tile('Deliver');
  expect('the delivery line is in bags, 50 KGS each', (await text()).includes('BAG') && (await text()).includes('50 KGS each') && await p.$eval('#dq0_0', x => x.value) === '2');
  await p.click('main .btn[onclick="sendDelivery(0)"]'); await wait(1000);
  expect('delivered: 100 kg left stock (50 kg remain)', onHand() === 50);

  // ---------- 6. Malayalam
  ok(api('user.language', { lang: 'ml' }, tok.smgr), 'ml');
  await as('suresh@demo.in');
  await p.evaluate(id => openItem(id), it0.id); await wait(900);
  expect('the units card in Malayalam fits a phone', (await text()).includes('മറ്റ് യൂണിറ്റുകൾ') && (await text()).includes('വാങ്ങുന്ന യൂണിറ്റ്') && await fits());
  await shot('4-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
