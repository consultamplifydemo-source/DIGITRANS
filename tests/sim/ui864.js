// Drop 8.6.4 in the real page, on a phone: the owner opens Group report; A has billed B and B has not posted it yet (red note);
// once B posts, the note goes and the group total shows only the sale outside the group. A sales executive has no tile.
// Desktop width as well; Malayalam.
const { signInAs, party, editParty, approvedPo } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles) => { const r = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, r.tempPin, '583920'); };
  const sup = mk('Ravi Admin', 'admin@demo.in', ['CLIENT_SUPER']), owner = mk('Omana Owner', 'omana@demo.in', ['OWNER']), acc = mk('Arun Accounts', 'arun@demo.in', ['ACC_MGR']);
  const sales = mk('Asha Sales', 'asha@demo.in', ['SALES_EXEC']), store = mk('Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
  const A = Store.all('mdm.company')[0];
  const B = ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, sup), 'add').id;
  ok(api('company.switch', { id: B }, dt), 'dt to B');
  const supB = mk('Bala Admin', 'bala@spices.in', ['CLIENT_SUPER']), accB = mk('Babu Accounts', 'babu@spices.in', ['ACC_MGR']), acctB = mk('Bindu Accountant', 'bindu@spices.in', ['ACCOUNTANT']);
  const pexB = mk('Biju Purchase', 'biju@spices.in', ['PURCHASE_EXEC']), storeB = mk('Benny Store', 'benny@spices.in', ['STOREKEEPER']);
  const g5 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 5)[0].id;
  const itB = ok(api('items.save', { name: 'Brown Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 70, conversions: [{ uom: 'BAG', factor: 25 }], purchase_uom: 'BAG' }, dt), 'item B').item;
  ok(api('items.verifyTax', { id: itB.id, version: Store.get('mdm.item', itB.id).version }, accB), 'tax B');
  const vendA = ok(api('parties.save', party({ name: 'Demo Traders', phone: '9847000111', customer: false, vendor: true }), pexB), 'vendor').party;
  ok(api('parties.verify', { id: vendA.id, version: Store.get('mdm.party', vendA.id).version }, accB), 'verify');
  ok(api('groups.save', { name: 'Demo Traders', relation: 'holding', legal_form: 'company', holding_pct: 60, party_id: vendA.id, company_ref_id: A.id }, supB), 'link B');
  const po = approvedPo(ok(api('po.save', { vendorPartyId: vendA.id, lines: [{ item_id: itB.id, qty: 2, uom: 'BAG', rate: 1500 }], submit: true }, pexB), 'po').order, pexB);
  ok(api('company.switch', { id: A.id }, dt), 'dt to A');
  const itA = ok(api('items.save', { name: 'Brown sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 62 }, dt), 'item A').item;
  ok(api('items.verifyTax', { id: itA.id, version: Store.get('mdm.item', itA.id).version }, acc), 'tax A');
  ok(api('items.opening', { id: itA.id, qty: 200, unit_cost: 40 }, dt), 'opening');
  const t30 = ok(api('parties.get', {}, acc), 'lk').terms.find(t => t.name === '30 days').id;
  const custB = ok(api('parties.save', party({ name: 'Kerala Spices LLP', gstin: '32AAKFK1234L1Z5', phone: '9847000222' }), sales), 'customer').party;
  const bakery = ok(api('parties.save', party({ name: 'Sweet Bakers', gstin: '32ABCDE1234F1Z5', phone: '9847011111' }), sales), 'bakery').party;
  for (const c of [custB, bakery]) ok(editParty(acc, c.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
  ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: B }, owner), 'link A');
  const sell = so => { ok(api('orders.confirm', { id: so.id }, sales), 'confirm'); const l = Store.find('sales.so_line', x => x.sales_order_id === so.id)[0];
    ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: l.id, qty: Number(l.qty) }] }, store), 'deliver'); return ok(api('invoices.create', { orderId: so.id }, sales), 'invoice'); };
  const inv = sell(ok(api('ic.makeOrder', { poId: po.id }, sales), 'make').order);
  sell(ok(api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === bakery.id)[0].id, lines: [{ item_id: itA.id, qty: 10, price: 100 }] }, sales), 'so').order);

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page864.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin || '583920'); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = () => p.textContent('main');
  const tile = async name => { await p.evaluate(() => go('home', true)); await wait(600); await toTile(p, name); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(900); };
  const shot = n => p.screenshot({ path: path.join(OUT, 'a864-' + n + '.png'), fullPage: true });

  // ---------- 1. the owner, before B posts
  await as('omana@demo.in');
  await tile('Group report');
  expect('the report shows the group total, both companies and the red note that the two sides do not match',
    (await text()).includes('Group total') && (await text()).includes('Kerala Spices') && (await text()).includes('do not match'));
  expect('A says ₹3,000 of its sales are with group companies', (await text()).includes('of which with group companies ₹3,000'));
  expect('the report fits a phone', await fits());
  await shot('1-before');

  // ---------- 2. B posts; the owner refreshes
  const pol = Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0];
  ok(api('grn.create', { poId: po.id, lines: [{ poLineId: pol.id, qty: 2 }] }, storeB), 'grn');
  const ib = Store.acrossCompanies(() => Store.find('purchase.ic_bill', x => x.invoice_id === inv.id)[0]);
  ok(api('ic.post', { id: ib.id, version: ib.version }, acctB), 'post');
  await p.click('main button:has-text("Show")'); await wait(1000);
  const total = await p.textContent('main .card:nth-of-type(2)');
  expect('after B posts: no red note; the group total sells ₹1,000 and takes out ₹3,000', !(await text()).includes('do not match') && total.includes('₹1,000') && total.includes('− ₹3,000 within the group'));
  expect('B cannot be opened by the owner (no role there); A is marked Working in', !(await p.$('main button:has-text("Open this company")')) && (await text()).includes('Working in'));
  await shot('2-after');
  await p.setViewportSize({ width: 1280, height: 900 }); await wait(400);
  expect('the report fits a desktop too', await fits());
  await shot('3-desktop');
  await p.setViewportSize({ width: 390, height: 844 });

  // ---------- 3. no tile for sales; Malayalam
  await as('asha@demo.in');
  expect('a sales executive has no Group report tile', !(await p.$('.tile:has(span:text-is("Group report"))')) && !(await p.evaluate(() => S.me.tiles.some(t => t.a === 'group_report'))));
  ok(api('user.language', { lang: 'ml' }, owner), 'ml');
  await as('omana@demo.in');
  await p.evaluate(() => go('groupReport')); await wait(1000);
  expect('the report in Malayalam fits a phone', await fits() && (await p.textContent('body')).includes('ഗ്രൂപ്പ് റിപ്പോർട്ട്'));
  await shot('4-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
