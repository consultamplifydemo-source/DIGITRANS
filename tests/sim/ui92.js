// Drop 9.2 in the real page, on a phone: the store manager keeps an item by batch with expiry and enters its opening batches;
// the storekeeper receives a new batch, gives material choosing another batch with a reason, holds a batch from the Batches
// screen; the store manager releases it; a delivery keeps the customer's least shelf life left; a recall lists the customer,
// who is marked told, and the recall is closed. Malayalam captions.
const { signInAs, party, editParty, approvePending } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], smgr: ['Suresh Stores', 'suresh@demo.in', ['STORE_MGR']], store: ['Kumar Store', 'kumar@demo.in', ['STOREKEEPER']],
    acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']], accMgr: ['Meera Accounts', 'meera@demo.in', ['ACC_MGR']], pexec: ['Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']],
    prod: ['Prakash Production', 'prakash@demo.in', ['PROD_SUP']], sales: ['Asha Sales', 'asha@demo.in', ['SALES_EXEC']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  ok(api('modules.apply', { changes: [{ code: 'EXP', on: true }] }, dt), 'EXP');
  const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
  const it0 = ok(api('items.save', { name: 'Milk powder', base_uom: 'KGS', hsn_sac: '0402', kind: 'goods', tax_code_id: g5, rate: 300 }, dt), 'item').item;
  ok(api('items.verifyTax', { id: it0.id, version: it0.version }, tok.acct), 'v');
  const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
  const lotOf = no => Store.find('purchase.stock_lot', l => l.item_id === it0.id && l.lot_no === no)[0];
  const lq = no => { const l = lotOf(no); return l ? Store.find('purchase.stock_balance', b => b.lot_id === l.id).reduce((s, b) => s + Number(b.on_hand), 0) : 0; };

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page92.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async login => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = () => p.textContent('main');
  const tile = async name => { await p.evaluate(() => go('home', true)); await wait(600); await toTile(p, name); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(900); };
  const shot = n => p.screenshot({ path: path.join(OUT, 'a92-' + n + '.png'), fullPage: true });

  // ---------- 1. The store manager keeps the item by batch with expiry and enters two opening batches
  await as('suresh@demo.in');
  await p.evaluate(id => openItem(id), it0.id); await wait(900);
  expect('the item form offers how batches are kept; the batch fields stay hidden while it has none', await p.$('#t_track') !== null && await p.$eval('#t_trk', x => x.style.display) === 'none');
  await p.selectOption('#t_track', 'batch_expiry'); await wait(200);
  expect('choosing By batch, with expiry shows shelf life, retest and which goes out first', await p.$eval('#t_trk', x => x.style.display) === 'flex' && await p.$('#t_shelf') !== null && await p.$('#t_pick') !== null);
  await p.fill('#t_shelf', '365');
  await p.click('main .btn[onclick="saveItem()"]'); await wait(900);
  const item = Store.get('mdm.item', it0.id);
  expect('saved: kept by batch with expiry, shelf life 365 days', item.tracking === 'batch_expiry' && Number(item.shelf_life_days) === 365);
  expect('opening stock asks for the batch, made-on and expiry dates', await p.$('#ob_0') !== null && await p.$('#om_0') !== null && await p.$('#oe_0') !== null);
  await p.fill('#o_qty', '100'); await p.fill('#o_cost', '200');
  await p.fill('#ob_0', 'A-1'); await p.fill('#oq_0', '40'); await p.fill('#om_0', day(-295)); await p.fill('#oe_0', day(70));
  await p.click('main button[onclick="addOpenLot()"]'); await wait(400);
  expect('a second batch row; what was typed stays', await p.$('#ob_1') !== null && await p.$eval('#ob_0', x => x.value) === 'A-1' && await p.$eval('#o_qty', x => x.value) === '100');
  await p.fill('#ob_1', 'B-2'); await p.fill('#oq_1', '60'); await p.fill('#oe_1', day(40));
  await shot('1-item');
  await p.click('main .btn[onclick="openingStock()"]'); await wait(900);
  expect('opening stock entered as two batches: A-1 40 and B-2 60', lq('A-1') === 40 && lq('B-2') === 60);
  expect('the item form fits a phone', await fits());

  // ---------- 2. The storekeeper receives a new batch
  const vendor = ok(api('parties.save', party({ name: 'Amul Distributors', gstin: '32AAACA1234F1Z1', phone: '9847000001', customer: false, vendor: true }), tok.pexec), 'vendor').party;
  ok(api('parties.verify', { id: vendor.id, version: Store.get('mdm.party', vendor.id).version }, tok.accMgr), 'verify');
  approvePending(ok(api('po.save', { vendorPartyId: vendor.id, lines: [{ item_id: it0.id, qty: 50, rate: 210 }], submit: true }, tok.pexec), 'po').order.id);   // Drop 24: someone else approves
  await as('kumar@demo.in');
  await tile('Receive goods');
  expect('the receiving line asks for the batch (needed) and the made-on date', await p.$('#gb0_0') !== null && await p.$('#gm0_0') !== null && (await text()).includes('*'));
  await p.fill('#gb0_0', 'c-77'); await p.fill('#gm0_0', day(-10));
  await shot('2-receive');
  await p.click('main .btn[onclick="receiveGoods(0)"]'); await wait(1000);
  const C = lotOf('C-77');
  expect('received into batch C-77, its expiry worked out (made-on + 365 days)', C && lq('C-77') === 50 && dtYmd_(C.expiry_date) === day(355));

  // ---------- 3. Giving material: another batch with a reason
  const rq = ok(api('requests.save', { source: 'production_store', reason: 'Trial mix', needed_by: day(3), lines: [{ item_id: it0.id, qty: 20 }], submit: true }, tok.prod), 'req').request;
  await tile('Give from store');
  expect('the line says the earliest due batch goes first', (await text()).includes('Earliest due first'));
  await p.click('main button:has-text("Choose batches")'); await wait(700);
  const sheet = await p.textContent('.sheet');
  expect('the batches in the order they go out (B-2, A-1, C-77) with expiry and life left; B-2 suggested for 20',
    sheet.indexOf('B-2') < sheet.indexOf('A-1') && sheet.indexOf('A-1') < sheet.indexOf('C-77') && sheet.includes('life left') && await p.$eval('#lp0', x => x.value) === '20');
  await p.fill('#lp0', ''); await p.fill('#lp2', '20'); await p.fill('#lp_reason', 'Lab wants the fresh batch');
  await shot('3-choose');
  await p.click('.sheet button[onclick="useLots()"]'); await wait(400);
  expect('the line now shows C-77 20 and the reason', (await text()).includes('C-77 20') && (await text()).includes('Lab wants the fresh batch'));
  await p.click('main .btn[onclick="giveIssue(0)"]'); await wait(1000);
  const mv = Store.find('purchase.stock_ledger', m => m.source_id === rq.id)[0];
  expect('given from C-77 with the reason kept', lq('C-77') === 30 && lq('B-2') === 60 && mv && mv.pick_reason === 'Lab wants the fresh batch');

  // ---------- 4. Batches: the storekeeper holds B-2
  await tile('Batches');
  const bl = await text();
  expect('the list shows each batch with its expiry and stock, earliest first', bl.indexOf('B-2') < bl.indexOf('A-1') && bl.includes('Milk powder') && bl.includes('60'));
  expect('the filters include Expiring soon, Held and Expired', (await p.textContent('#btf')).includes('Expiring soon'));
  expect('Batches fits a phone', await fits());
  await shot('4-batches');
  await p.click('#btlist button:has-text("B-2")'); await wait(900);
  expect('the batch shows its dates, life left and where it came from', (await text()).includes('Opening stock') && (await text()).includes('life left') && (await text()).includes('Expiry'));
  await p.click('main button:has-text("Hold")'); await wait(500);
  await p.fill('#bt_reason', 'Bags damp'); await p.click('.sheet .btn[onclick="doBatch()"]'); await wait(900);
  expect('held: the status says so with the reason', lotOf('B-2').status === 'on_hold' && (await text()).includes('Bags damp'));
  expect('the storekeeper cannot release it (no Release button)', !(await p.$('main button:has-text("Release")')));
  expect('the batch page fits a phone', await fits());
  await shot('5-held');

  // ---------- 5. The store manager releases it
  await as('suresh@demo.in');
  await p.evaluate(id => openBatch(id), lotOf('B-2').id); await wait(900);
  await p.click('main button:has-text("Release")'); await wait(500);
  await p.fill('#bt_reason', 'Dried and checked'); await p.click('.sheet .btn[onclick="doBatch()"]'); await wait(900);
  expect('released by someone else: available again', lotOf('B-2').status === 'available');

  // ---------- 6. A delivery keeps the customer's least shelf life left
  const cust = ok(api('parties.save', party({ name: 'Fresh Foods', phone: '9847011111', gstin: '32ABCDE1234F1Z5' }), tok.sales), 'cust').party;
  const t30 = ok(api('parties.get', {}, tok.accMgr), 'lk').terms.find(t => t.name === '30 days').id;
  ok(editParty(tok.accMgr, cust.id, x => Object.assign(x.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
  await p.evaluate(id => openParty(id), cust.id); await wait(900);
  expect('the customer card has Least shelf life left (%)', await p.$('#cu_min_shelf_life_pct') !== null);
  ok(editParty(tok.sales, cust.id, x => { x.customer.min_shelf_life_pct = 80; }), 'min');
  const custId = Store.find('mdm.customer', c => c.party_id === cust.id)[0].id;
  const o = ok(api('orders.save', { customerId: custId, lines: [{ item_id: it0.id, qty: 8 }] }, tok.sales), 'order').order; ok(api('orders.confirm', { id: o.id }, tok.sales), 'confirm');
  await as('kumar@demo.in');
  await tile('Deliver');
  expect('the delivery line shows the customer needs 80 % shelf life left', (await text()).includes('80 %') && (await text()).includes('Earliest due first'));
  await p.click('main .btn[onclick="sendDelivery(0)"]'); await wait(1000);
  const dl = Store.find('sales.delivery_line', l => l.item_id === it0.id)[0];
  expect('8 went from C-77 (the only batch with 80 % life left)', dl && dl.lot_id === C.id && lq('C-77') === 22);

  // ---------- 7. Recall: the customer is listed, told, and the recall closed
  await as('suresh@demo.in');
  await tile('Batches');
  await p.click('#btlist button:has-text("C-77")'); await wait(900);
  await p.click('main button:has-text("Recall")'); await wait(500);
  expect('the recall pop-up says the stock stops at once', (await p.textContent('.sheet')).includes('stops at once'));
  await p.fill('#bt_reason', 'Vendor reports contamination'); await p.click('.sheet .btn[onclick="doBatch()"]'); await wait(1000);
  expect('recalled: Fresh Foods is listed with 8', lotOf('C-77').status === 'recalled' && (await text()).includes('Fresh Foods') && (await text()).includes('RCL/'));
  await shot('6-recall');
  await p.click('main button[onclick="recallAsk(0)"]'); await wait(500);
  await p.fill('#rc_note', 'Phoned; 8 kg coming back'); await p.click('.sheet .btn[onclick="doRecallContact()"]'); await wait(900);
  expect('the customer is marked told', (await text()).includes('Phoned; 8 kg coming back'));
  await p.click('main .btn[onclick="recallCloseAsk()"]'); await wait(500);
  await p.fill('#rc_close', 'Goods back and returned to the vendor'); await p.click('.sheet .btn[onclick="doRecallClose()"]'); await wait(900);
  expect('the recall is closed', Store.find('purchase.batch_recall', r => r.lot_id === C.id)[0].status === 'closed');
  expect('where it went: the delivery to Fresh Foods and the material given', (await text()).includes('Delivered') && (await text()).includes('Fresh Foods') && (await text()).includes('Given to production'));
  await shot('7-closed');

  // ---------- 8. Malayalam
  ok(api('user.language', { lang: 'ml' }, tok.smgr), 'ml');
  await as('suresh@demo.in');
  expect('the Batches tile in Malayalam', (await p.textContent('body')).includes('ബാച്ചുകൾ'));
  await p.evaluate(() => go('batches')); await wait(900);
  expect('the batch list in Malayalam fits a phone', (await p.textContent('body')).includes('ഉടൻ കാലാവധി തീരുന്നവ') && await fits());
  await shot('8-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
