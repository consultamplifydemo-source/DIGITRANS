// Drop 17.7 on screen: the tax invoice printed with a challan to a branch with another GSTIN, the input GST taken back on goods
// lost (adjustment and transfer), the new GSTR-3B lines, and Month and year end › Gratuity; phone width and Malayalam.
const { signInAs, addUser, party, approvedPo } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = {};
  const mkU = (k, name, login, roles) => { pin[k] = ok(api('users.save', { name, login, roles }, dt), 'u').tempPin; return signInAs(login, pin[k], '583920'); };
  const sup = mkU('sup', 'Ravi Admin', 'ravi177u@demo.in', ['CLIENT_SUPER']), acc = mkU('acc', 'Meera Accounts', 'meera177u@demo.in', ['ACC_MGR']);
  const acct = addUser(dt, 'Biju Accountant', 'biju177u@demo.in', ['ACCOUNTANT']), pexec = addUser(dt, 'Priya Purchase', 'priya177u@demo.in', ['PURCHASE_EXEC']);
  const smgr = addUser(dt, 'Suresh Stores', 'suresh177u@demo.in', ['STORE_MGR']), store = mkU('store', 'Kumar Store', 'kumar177u@demo.in', ['STOREKEEPER']);
  const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
  const today = dtYmd_(dtDay_());
  ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
  const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
  ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home');
  setS('stock.adjust_approval_above', '1000000'); setS('transfer.cross_gstin', 'allow');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847000178', customer: false, vendor: true }), pexec), 'v').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
  const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines: [{ item_id: it.id, qty: 100, rate: 300 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
  ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
  ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-178', vendor_bill_date: today, vendor_gstin: '32AAACK1234F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 100, rate: 300 }] }, acct), 'bill');
  const main = dtMainStore_(Auth.user(store));
  const adj = ok(api('adjust.save', { note: 'Crushed by the forklift', lines: [{ item_id: it.id, location_id: main, direction: 'out', qty: 10, reason: 'damaged' }] }, store), 'adj');
  const br2 = ok(api('branches.save', { name: 'Coimbatore depot', branch_type: 'warehouse', gstin: '33AAACD1234E1Z5', address_line1: 'SIDCO', city: 'Coimbatore', state_code: '33', pin_code: '641021' }, sup), 'br').branches.find(b => b.name === 'Coimbatore depot');
  const depot = ok(api('locations.save', { name: 'Depot store', code: 'CBE', kind: 'store', branch_id: br2.id }, smgr), 'depot').saved;
  const tv = ok(api('transfers.save', { kind: 'to_branch', from_location_id: main, to_location_id: depot, lines: [{ item_id: it.id, qty: 20 }] }, store), 'send');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page177.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const signIn = async (login, pn) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pn); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const txt = () => p.textContent('#app');

  // ---------- the storekeeper: the challan and its tax invoice; the adjustment
  await signIn('kumar177u@demo.in', '583920');
  await p.evaluate(id => openTransfer(id), tv.id); await wait(900);
  let t = await txt();
  expect('the transfer says a tax invoice was made, with its number and the GST', t.includes('a tax invoice was made with the challan') && t.includes(tv.taxInvoice.no) && t.includes('1,080'));
  expect('the tax invoice is printed below the challan: both GSTINs, place of supply 33, IGST, total with GST', t.includes('TAX INVOICE') && t.includes('33AAACD1234E1Z5') && t.includes('Place of supply 33') && t.includes('7,080'));
  expect('no warning that a tax invoice is missing', !t.includes('needs a tax invoice'));
  expect('fits the phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a177-1-transfer.png'), fullPage: true });
  await p.evaluate(id => { go('adjustments'); }); await wait(800);
  await p.evaluate(id => openAdjust(id), adj.id); await wait(700);
  t = await p.textContent('body');
  expect('the adjustment shows the input GST taken back', t.includes('Input GST taken back on the goods lost') && t.includes('540'));
  await p.screenshot({ path: path.join(OUT, 'a177-2-adjust.png') });

  // ---------- Accounts: GSTR-3B and Gratuity
  await signIn('meera177u@demo.in', '583920');
  await p.evaluate(m => { S.gs = { tab: 'r3b', period: m }; go('gstReturns'); }, today.slice(0, 7)); await wait(1000);
  t = await txt();
  expect('GSTR-3B shows the credit taken back on goods lost', t.includes('Less: goods lost or written off'));
  expect('…and no line for bills unpaid 180 days while there are none', !t.includes('bills unpaid after 180 days'));
  expect('fits on GSTR-3B', await fits()); await p.screenshot({ path: path.join(OUT, 'a177-3-gstr3b.png'), fullPage: true });
  await p.evaluate(() => { S.pe = { tab: 'provisions' }; go('periodEnd'); }); await wait(900);
  t = await txt();
  expect('Month and year end has a Staff provisions tab with the working', (await p.$$eval('main .chips button', x => x.map(b => b.textContent))).includes('Staff provisions') && t.includes('Owed to everyone still working') && t.includes('Provision in the books'));
  expect('fits on Gratuity', await fits()); await p.screenshot({ path: path.join(OUT, 'a177-4-gratuity.png') });

  // ---------- Malayalam
  await p.evaluate(() => new Promise(res => call('user.language', { lang: 'ml' }, res)));
  await signIn('meera177u@demo.in', '583920');
  await p.evaluate(() => { S.pe = { tab: 'provisions' }; go('periodEnd'); }); await wait(900);
  t = await txt();
  expect('Malayalam: Staff provisions in Malayalam', t.includes('ഗ്രാറ്റുവിറ്റി') && t.includes('ജീവനക്കാരുടെ കരുതലുകൾ') && t.includes('അവധി പണമാക്കൽ') && t.includes('ഇപ്പോൾ ജോലി ചെയ്യുന്ന എല്ലാവർക്കും നൽകേണ്ടത്'));
  expect('fits ml', await fits()); await p.screenshot({ path: path.join(OUT, 'a177-5-ml.png') });

  await b.close(); finish();
  const failed = results.filter(r => r.startsWith('FAIL')).length;
  if (failed || errors.length) { console.log('UI FAILED'); process.exit(1); } else console.log('UI OK');
})();
