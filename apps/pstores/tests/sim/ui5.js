// Drop 5 in the real page: modules switched in one Update, then request → store issue → purchase order → receive → inspect → bill → pay, each by the right person.
// Purchase & Stores app: every module starts on and PRD, MRP are not here, so QC, JOB and SER are switched off first and the
// page switches those three on in one Update.
const { signInAs, party } = require('./lib.js');
const { approvePending } = require('./poapprove.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { prod: ['Suresh Production', 'suresh@demo.in', ['PROD_SUP']], store: ['Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']], pexec: ['Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']],
    acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']], accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const g18 = ok(api('items.get', {}, dt), 't').taxes.find(t => t.rate === 18).id;
  let steel = ok(api('items.save', { name: 'MS sheet 2mm', hsn_sac: '7208', tax_code_id: g18, base_uom: 'KGS', rate: 90 }, dt), 'i').item;
  ok(api('items.verifyTax', { id: steel.id, version: steel.version }, tok.acct), 'v');
  ok(api('items.opening', { id: steel.id, qty: 40, unit_cost: 60 }, dt), 'o');
  Tx.run('t', Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], ''), tx => tx.update('mdm.item', steel.id, { last_purchase_rate: 295 }));
  const vend = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z3', phone: '9847000003', customer: false, vendor: true }), tok.pexec), 'v').party;
  ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, tok.accMgr), 'verify');

  ok(apiRaw('modules.apply', { changes: ['QC', 'JOB', 'SER'].map(code => ({ code, on: false })) }, dt), 'three off');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  // Purchase & Stores port: messages stay until tapped (Drop 17.8), so they are tapped away before each click, as a person would;
  // an item list behind its Find box (Drop 24.3) is visually hidden, so a pick goes to the list itself, as ifPick does.
  const sel0 = p.selectOption.bind(p); p.selectOption = (sel, v, o) => sel0(sel, v, Object.assign({ force: true }, o));
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page5.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const results = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  process.on('unhandledRejection', e => { results.forEach(r => console.log(r)); console.log('page errors:', errors); console.log(e.message.split('\n')[0]); console.log('UI FAILED'); process.exit(1); });
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= 390);
  const as = async (login, pin) => {
    await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(900);
  };
  const tile = async name => { await toTile(p, name, false); await p.click(`.tile:has-text("${name}")`); await wait(800); };
  const main = () => p.textContent('main');

  // 1. DigiTrans ticks several modules and updates once
  await as('digitrans.admin', '730519'); await tile('Modules');
  await p.click('[data-mod="QC"] button.switch'); await p.click('[data-mod="JOB"] button.switch'); await p.click('[data-mod="SER"] button.switch'); await wait(200);
  expect('ticking only marks the changes (nothing saved yet)', !Store.find('cfg.module_switch', s => s.module_code === 'QC').some(s => s.is_on === true || s.is_on === 'TRUE'));
  expect('a sticky bar counts them: Turn on 3', (await p.textContent('#modbar')).includes('Turn on 3'));
  await shot('d5-1-modules-pending');
  await p.click('#modApply'); await wait(900);
  Tx.run('t', Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], ''), tx => tx.update('mdm.item', steel.id, { inspection_required: true }));   // a QC field: only once QC is on
  expect('one Update switches all three on', ['QC', 'JOB', 'SER'].every(c => Modules.on(Store.all('mdm.company')[0].id)[c]) && !(await p.isVisible('#modbar')));

  // 2. production supervisor asks for 60 kg of steel
  await as('suresh@demo.in', '583920'); await tile('Ask to buy');
  await p.click('button:has-text("New")'); await wait(600);
  expect('production supervisor: "for the production floor" ticked', await p.isChecked('#rq_prod'));
  await p.selectOption('#rq_add', { index: 1 }); await wait(200);
  await p.fill('#rl_q0', '60'); await p.dispatchEvent('#rl_q0', 'input');
  await p.fill('#rq_reason', 'Order for brackets'); await shot('d5-2-request');
  expect('request form fits a phone', await fits());
  await p.click('main .btn:has-text("Send")'); await wait(900);
  expect('approved at once (stock item) and shows 60 to buy', (await main()).includes('Approved') && (await main()).includes('To buy 60'));

  // 3. store gives the 40 kg it has
  await as('chandran@demo.in', '583920'); await tile('Give from store');
  expect('store sees 40 it can give, 20 to buy', (await p.inputValue('#iq0_0')) === '40' && (await main()).includes('To buy 20'));
  await shot('d5-3-issue');
  await p.click('main .btn:has-text("Give")'); await wait(900);
  expect('given: nothing left to give', (await main()).includes('Nothing waiting'));

  // 4. purchase executive orders the rest
  await as('priya@demo.in', '583920'); await tile('Purchase orders');
  expect('"To buy" shows the request with 20 kg', (await p.textContent('#tobuy')).includes('20'));
  await p.click('#tobuy .item'); await wait(800);
  await p.click('main .btn:has-text("Make purchase order")'); await wait(800);
  await p.selectOption('#po_vendor', { label: 'Kochi Metals' });
  expect('order form brings the 20 kg at the last rate 295', (await p.textContent('#posum')).includes('5,900'));
  expect('order form fits a phone', await fits());
  await shot('d5-4-po-form');
  await p.click('main .btn:has-text("Send")'); await wait(900);
  // Drop 24: nobody approves their own order: it waits in Approvals and is approved there, then opened again
  const po5 = Store.all('purchase.purchase_order').filter(o => !o.deleted_at).pop();
  expect('sent: it waits for someone else to approve it', po5.status === 'awaiting_approval');
  approvePending(po5.id); await p.evaluate(id => openPo(id), po5.id); await wait(900);
  expect('approved: printable order with GST total 6,962', (await main()).includes('Approved') && (await main()).includes('6,962') && (await main()).includes('PURCHASE ORDER'));
  expect('purchase order fits a phone', await fits());
  await shot('d5-5-po');

  // 5. store receives; steel waits for inspection
  await as('chandran@demo.in', '583920'); await tile('Receive goods');
  expect('receive screen expects 20 and flags inspection', (await p.inputValue('#gq0_0')) === '20' && (await main()).includes('Inspect'));
  await p.fill('#gc0', 'DC-501'); await shot('d5-6-receive');
  await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('received: nothing more due', (await main()).includes('Nothing due'));

  // 6. production supervisor inspects: 18 good, 2 rejected
  await as('suresh@demo.in', '583920'); await tile('Inspect');
  await p.fill('#ir0', '2'); await p.dispatchEvent('#ir0', 'input'); await wait(100);
  expect('typing rejected fills accepted (18)', (await p.inputValue('#ia0')) === '18');
  await p.fill('#iw0', 'Bent sheets'); await shot('d5-7-inspect');
  await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('inspected: nothing waiting; 18 kg in stock', (await main()).includes('Nothing waiting') && Number(Store.find('purchase.stock_balance', x => x.item_id === steel.id)[0].on_hand) === 18);

  // 7. accountant enters the bill
  await as('biju@demo.in', '583920'); await tile('Supplier bills');
  await p.click('#pbpend .item'); await wait(700);
  expect('bill form offers the 18 kg accepted at 295', (await p.inputValue('#bq0')) === '18' && (await p.inputValue('#br0')) === '295');
  await p.fill('#pb_no', 'KM-777'); await shot('d5-8-bill-form');
  await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('matches the order and the receipt: posted, ₹6,266', (await main()).includes('Posted') && (await main()).includes('6,266') && (await main()).includes('Matches'));
  await shot('d5-9-bill');

  // 8. accountant pays it
  await p.click('header .iconbtn[aria-label="Home"]'); await wait(600); await tile('Pay vendors');
  await p.selectOption('#p_party', { label: 'Kochi Metals · Due ₹6,266' }); await wait(300);
  await p.check('.list input[type=checkbox]'); await wait(300);
  expect('ticking the bill fills the amount', (await p.inputValue('#p_amt')) === '6266');
  await p.fill('#p_ref', 'UTR9981'); await shot('d5-10-pay');
  expect('pay screen fits a phone', await fits());
  await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('paid: nothing due', (await main()).includes('Nothing due'));

  results.forEach(r => console.log(r));
  console.log('page errors:', errors.length ? errors : 'none');
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1;   // a failed expectation fails the run
  await b.close();
})();
