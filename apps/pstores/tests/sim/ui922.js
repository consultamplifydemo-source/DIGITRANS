// Drop 9.2.2 in the real page, on a phone: Ask to buy in bags (the rate follows the unit), Give from store in bags, and a stock
// count with a box per unit (8 BAG + 3 KGS + 3 PAC = 404.5 KGS); Malayalam too.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const store = user('Kumar Store', 'kumar@demo.in', ['STOREKEEPER'], '582930');
  const prod = user('Prakash Production', 'prakash@demo.in', ['PROD_SUP'], '683940');
  const acct = user('Biju Accounts', 'biju@demo.in', ['ACCOUNTANT'], '784950');
  const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
  const ig = ok(api('items.save', { name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, conversions: [{ uom: 'BAG', factor: 50 }, { uom: 'PAC', factor: 0.5 }] }, dt), 'item').item;
  ok(api('items.verifyTax', { id: ig.id, version: ig.version }, acct), 'tax');
  ok(api('items.opening', { id: ig.id, qty: 500, unit_cost: 40 }, dt), 'opening');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page922.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  // Purchase & Stores port: messages stay until tapped (Drop 17.8), so they are tapped away before each click, as a person would;
  // an item list behind its Find box (Drop 24.3) is visually hidden, so a pick goes to the list itself, as ifPick does.
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  const sel0 = p.selectOption.bind(p); p.selectOption = (sel, v, o) => sel0(sel, v, Object.assign({ force: true }, o));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a922-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.textContent('main');

  // ---------- 1. production asks for 2 bags
  await signIn('prakash@demo.in', '683940');
  await p.evaluate(() => openRequest()); await wait(900);
  await p.selectOption('#rq_add', ig.id); await wait(400);
  await p.fill('#rl_r0', '45'); await p.dispatchEvent('#rl_r0', 'input');
  await p.selectOption('#rqlines select', 'BAG'); await wait(400);
  expect('changing the unit to BAG turns 1 KGS at ₹45 into 0.02 BAG at ₹2,250', await p.inputValue('#rl_q0') === '0.02' && await p.inputValue('#rl_r0') === '2250');
  await p.fill('#rl_q0', '2'); await p.dispatchEvent('#rl_q0', 'input');
  await p.fill('#rq_reason', 'Batch 7');
  expect('fits a phone', await fits());
  await shot('1-request');
  await p.click('button:has-text("Send")'); await wait(1200);
  const rq = Store.find('purchase.purchase_request', r => r.reason === 'Batch 7')[0];
  const rl = Store.find('purchase.purchase_request_line', l => l.purchase_request_id === rq.id && !l.deleted_at)[0];
  expect('sent: 100 KGS at ₹45, asked as 2 BAG', Number(rl.qty) === 100 && Number(rl.estimated_rate) === 45 && rl.entered_uom === 'BAG' && Number(rl.entered_qty) === 2);
  await p.evaluate(id => openRequest(id), rq.id); await wait(900);
  expect('the request shows 2 BAG = 100 KGS', (await main()).includes('2 BAG = 100 KGS'));

  // ---------- 2. the store gives 1 bag
  await signIn('kumar@demo.in', '582930');
  await p.evaluate(() => go('issue')); await wait(1000);
  expect('Give from store shows it asked as 2 BAG', (await main()).includes('2 BAG'));
  await p.selectOption('select[id^="iu"]', 'BAG'); await wait(300);
  const box = await p.$eval('input[id^="iq"]', e => e.value);
  expect('switching to BAG shows what can be given in bags (100 KGS = 2)', box === '2');
  await p.fill('input[id^="iq"]', '1');
  await shot('2-give');
  await p.click('button:has-text("Give")'); await wait(1200);
  expect('1 bag given: 50 KGS on the request', Number(Store.get('purchase.purchase_request_line', rl.id).issued_qty) === 50);

  // ---------- 3. counting in bags, kg and packs (Malayalam)
  const loc = Store.find('purchase.stock_balance', x => x.item_id === ig.id && Number(x.on_hand) > 0)[0].location_id;
  const c = ok(api('counts.start', { kind: 'full_count', location_id: loc }, store), 'start');
  ok(api('user.language', { lang: 'ml' }, store), 'ml');
  await signIn('kumar@demo.in', '582930');
  await p.evaluate(id => call('counts.get', { id: id }, function (d) { S.pcv = d; S.pcFound = []; go('countView'); }), c.id); await wait(900);
  const j = c.lines.findIndex(l => l.itemId === ig.id);
  expect('a box per unit, biggest first: BAG, KGS, PAC', await p.$$eval('[data-f="l_' + c.lines[j].id + '"] label', ls => ls.map(l => l.textContent.trim()).join()) === 'BAG,KGS,PAC');
  await p.fill('#pc_q' + j + '_BAG', '8'); await p.dispatchEvent('#pc_q' + j + '_BAG', 'input');
  await p.fill('#pc_q' + j, '3'); await p.dispatchEvent('#pc_q' + j, 'input');
  await p.fill('#pc_q' + j + '_PAC', '3'); await p.dispatchEvent('#pc_q' + j + '_PAC', 'input');
  expect('the total shows beside them: = 404.5 KGS', (await p.textContent('#pc_sum' + j)).includes('404.5 KGS'));
  expect('fits a phone in Malayalam', await fits());
  await shot('3-count-ml');
  await p.evaluate(() => saveCounts()); await wait(1200);
  const cl = Store.find('purchase.physical_count_line', l => l.id === c.lines[j].id)[0];
  expect('saved: 404.5 KGS, counted as 8 BAG + 3 KGS + 3 PAC', Number(cl.counted_qty) === 404.5 && cl.counted_as === '8 BAG + 3 KGS + 3 PAC');
  expect('the boxes keep what was counted after saving', await p.inputValue('#pc_q' + j + '_BAG') === '8' && await p.inputValue('#pc_q' + j + '_PAC') === '3');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1;   // a failed expectation fails the run
})();
