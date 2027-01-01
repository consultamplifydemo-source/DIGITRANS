// Drop 17.8 on screen, phone width: messages stay until tapped; missing item fields in red with their names; the supplier bill has no
// GST box; Move to archive grey while the item is active; a reason button grey until the reason is typed; Shared credit limits; Malayalam.
const { signInAs, addUser, party, editParty, approvedPo } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mkU = (name, login, roles) => { const pin = ok(api('users.save', { name, login, roles }, dt), 'u').tempPin; return { tok: signInAs(login, pin, '583920'), login }; };
  const acc = mkU('Meera Accounts', 'meera178u@demo.in', ['ACC_MGR']), store = mkU('Kumar Store', 'kumar178u@demo.in', ['STOREKEEPER']);
  const acct = addUser(dt, 'Biju Accountant', 'biju178u@demo.in', ['ACCOUNTANT']), pexec = addUser(dt, 'Priya Purchase', 'priya178u@demo.in', ['PURCHASE_EXEC']);
  const exec = addUser(dt, 'Asha Sales', 'asha178u@demo.in', ['SALES_EXEC']);
  const today = dtYmd_(dtDay_());
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, store.tok), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const bare = ok(api('items.save', { name: 'Old cable', hsn_sac: '8544', rate: 50, base_uom: 'MTR', tax_code_id: g18 }, store.tok), 'bare').item;
  const br = Store.get('mdm.item', bare.id); Store.apply('mdm.item', [], [{ id: br.id, row: Object.assign({}, br, { item_category_id: '', tax_status: 'proposed' }) }]); Store._memo = {};
  const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847000198', customer: false, vendor: true }), pexec), 'v').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc.tok), 'verify');
  const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines: [{ item_id: it.id, qty: 10, rate: 300 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
  ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store.tok), 'grn');
  const c1 = ok(api('parties.save', party({ name: 'Varkey Group Head Office', phone: '9847100011', segment: 'wholesaler' }), exec), 'c1').party;
  const c2 = ok(api('parties.save', party({ name: 'Varkey Group Aluva', phone: '9847100012', segment: 'wholesaler' }), exec), 'c2').party;

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page178.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  let promptAnswer = ''; p.on('dialog', d => d.type() === 'prompt' ? d.accept(promptAnswer) : d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const signIn = async (login, pn) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pn); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const toasts = () => p.$$eval('#toasts .toast', x => x.map(t => t.textContent));

  // ---------- the storekeeper: a new item with fields missing
  await signIn(store.login, '583920');
  await p.evaluate(() => openItem()); await wait(900);
  await p.fill('#t_name', 'Copper wire'); await p.fill('#t_hsn', ''); await p.selectOption('#t_tax', ''); await wait(200);
  await p.evaluate(() => saveItem()); await wait(500);
  let red = await p.$$eval('.bad', x => x.map(e => e.id));
  expect('saving an item without HSN/SAC and GST: those fields are red', red.indexOf('t_hsn') >= 0 && red.indexOf('t_tax') >= 0, red);
  let ts = await toasts();
  expect('…and the message names them', ts.some(t => /HSN/.test(t) && /Tax|GST/.test(t)), ts);
  await wait(4000);
  expect('the message is still there after 4 seconds', (await toasts()).length >= 1);
  await p.screenshot({ path: path.join(OUT, 'a178-1-item-red.png'), fullPage: true });
  await p.click('#toasts .toast'); await wait(200);
  expect('…and goes when tapped', (await toasts()).length === 0);
  await p.fill('#t_hsn', '7408'); await wait(100);
  expect('a red field turns normal once it is typed in', !(await p.$eval('#t_hsn', e => e.classList.contains('bad'))));
  await p.evaluate(id => openItem(id), it.id); await wait(800);
  const arch = await p.$('main button[onclick^="archMove"]');
  expect('Move to archive is grey while the item is active, with the reason under it', arch && await arch.isDisabled() && (await p.textContent('main')).includes('Set the item to inactive first'));

  // ---------- Accounts: checking the tax of an item with no category
  await signIn(acc.login, '583920');
  await p.evaluate(id => openItem(id), bare.id); await wait(900);
  await p.evaluate(() => verifyTax()); await wait(600);
  red = await p.$$eval('.bad', x => x.map(e => e.id));
  if (process.env.DBG) console.log(await p.$$eval('[data-f="item_category_id"]', x => x.map(e => e.outerHTML.slice(0, 200) + ' IN ' + (e.closest('label') || {}).outerHTML.slice(0, 200))));
  ts = await toasts();
  expect('checking the tax: the missing category is red and named, not just "This is needed"', red.indexOf('t_cat') >= 0 && ts.some(t => /Kind|Category/.test(t) && /keeps the items/.test(t)), [red, ts]);
  await p.screenshot({ path: path.join(OUT, 'a178-2-verify-red.png'), fullPage: true });
  await p.evaluate(() => document.querySelectorAll('#toasts .toast').forEach(t => t.remove()));
  // the supplier bill: no GST box
  await p.evaluate(id => new Promise(res => call('pbills.pending', {}, rows => { S.pbp = rows; const i = rows.findIndex(r => r.id === id); if (i >= 0) newPBill(i); res(); }, () => res())), po.id).catch(() => {});
  await wait(700);
  if (await p.$('#pb_no')) {
    expect('the supplier bill shows the GST rate from the item and has no box to type another', !(await p.$('#bg0')) && (await p.textContent('main')).includes('GST 18%'));
    await p.screenshot({ path: path.join(OUT, 'a178-3-bill.png'), fullPage: true });
  } else expect('the supplier bill form opened', false, await p.textContent('main'));
  // Shared credit limits
  await p.evaluate(() => go('parties', true)); await wait(800);
  expect('Parties has Shared credit limits for Accounts', (await p.textContent('main')).includes('Shared credit limits'));
  await p.evaluate(() => openCreditGroups()); await wait(700);
  await p.evaluate(() => cgForm()); await wait(400);
  await p.fill('#cg_name', 'Varkey Group'); await p.fill('#cg_limit', '100000');
  const opts = await p.$$eval('#cg_add option', x => x.map(o => o.textContent));
  await p.selectOption('#cg_add', { label: 'Varkey Group Head Office' }); await wait(200); await p.selectOption('#cg_add', { label: 'Varkey Group Aluva' }); await wait(200);
  await p.evaluate(() => saveCreditGroup()); await wait(800);
  const t = await p.textContent('main');
  expect('a shared limit of ₹1,00,000 for two customers, shown with what is left', opts.length >= 3 && t.includes('Varkey Group') && t.includes('Varkey Group Aluva') && t.includes('₹1,00,000'), [opts, t.slice(0, 300)]);
  expect('fits the phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a178-4-shared.png'), fullPage: true });
  expect('the customer now belongs to it', !!Store.find('mdm.customer', c => c.party_id === c2.id)[0].credit_group_id);

  // ---------- a reason button: grey until the reason is typed (batch hold)
  const lot = Store.find('purchase.stock_lot', () => true)[0];
  if (lot) {
    await p.evaluate(id => openBatch(id), lot.id); await wait(700); await p.evaluate(() => batchAsk('hold')); await wait(300);
    const hb = p.locator('.sheet button[data-needs]');
    const before = await hb.isDisabled(); await p.fill('#bt_reason', 'Smell'); await wait(150);
    expect('Hold is grey until the reason is typed', before && !(await hb.isDisabled()));
    await p.evaluate(() => closeModal());
  }
  // a question box left empty sends nothing
  promptAnswer = '';
  const sent = await p.evaluate(() => { var n = 0, c = window.call; window.call = function () { n++; }; var r = ask('Why'); window.call = c; return { r, n }; });
  expect('a reason box left empty sends nothing and says what was needed', sent.r === null && (await toasts()).some(x => /Why/.test(x)), sent);

  // ---------- Malayalam
  await p.evaluate(() => new Promise(res => call('user.language', { lang: 'ml' }, res)));
  await signIn(acc.login, '583920');
  await p.evaluate(() => openCreditGroups()); await wait(700);
  expect('Malayalam: Shared credit limits in Malayalam', (await p.textContent('#app')).includes('പങ്കിട്ട ക്രെഡിറ്റ് പരിധികൾ'));
  expect('fits ml', await fits()); await p.screenshot({ path: path.join(OUT, 'a178-5-ml.png'), fullPage: true });

  await b.close(); finish();
  const failed = results.filter(r => r.startsWith('FAIL')).length;
  if (failed || errors.length) { console.log('UI FAILED'); process.exit(1); } else console.log('UI OK');
})();
