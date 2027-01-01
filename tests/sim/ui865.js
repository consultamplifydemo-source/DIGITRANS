// Drop 8.6.5 in the real page, on a phone: A's credit note to B shows on B's Debit notes under From group companies; B's accountant takes
// it in (draft debit note with Their note); A's credit note shows it sent and taken; A's Group balances in Malayalam lists it.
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
  ok(api('company.switch', { id: A.id }, dt), 'dt to A');
  const itA = ok(api('items.save', { name: 'Brown sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 62 }, dt), 'item A').item;
  ok(api('items.verifyTax', { id: itA.id, version: Store.get('mdm.item', itA.id).version }, acc), 'tax A');
  ok(api('items.opening', { id: itA.id, qty: 200, unit_cost: 40 }, dt), 'opening');
  const custB = ok(api('parties.save', party({ name: 'Kerala Spices LLP', gstin: '32AAKFK1234L1Z5', phone: '9847000222' }), sales), 'customer').party;
  const t30 = ok(api('parties.get', {}, acc), 'lk').terms.find(t => t.name === '30 days').id;
  ok(editParty(acc, custB.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
  ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: B }, owner), 'link A');
  ok(api('company.switch', { id: B }, dt), 'dt to B again');
  const po = approvedPo(ok(api('po.save', { vendorPartyId: vendA.id, lines: [{ item_id: itB.id, qty: 2, uom: 'BAG', rate: 1500 }], submit: true }, pexB), 'po').order, pexB);
  ok(api('company.switch', { id: A.id }, dt), 'dt to A again');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page865.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin || '583920'); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = () => p.textContent('main');
  const tile = async name => { await p.evaluate(() => go('home', true)); await wait(600); await toTile(p, name); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(900); };
  const shot = n => p.screenshot({ path: path.join(OUT, 'a865-' + n + '.png'), fullPage: true });


  // A sells B 2 bags (50 kg), B posts the bill, A gives ₹2 a kg off with a credit note
  const so = ok(api('ic.makeOrder', { poId: po.id }, sales), 'make').order;
  ok(api('orders.confirm', { id: so.id }, sales), 'confirm');
  const sol = Store.find('sales.so_line', l => l.sales_order_id === so.id)[0];
  ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: sol.id, qty: 50 }] }, store), 'deliver');
  const inv = ok(api('invoices.create', { orderId: so.id }, sales), 'invoice');
  const ib = Store.acrossCompanies(() => Store.find('purchase.ic_bill', x => x.invoice_id === inv.id)[0]);
  const pol = Store.acrossCompanies(() => Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0]);
  ok(api('grn.create', { poId: po.id, lines: [{ poLineId: pol.id, qty: 2 }] }, storeB), 'grn');
  ok(api('ic.post', { id: ib.id, version: ib.version }, acctB), 'post bill');
  const il = Store.find('sales.invoice_line', l => l.invoice_id === inv.id)[0];
  const cn = ok(api('credit.save', { invoice_id: inv.id, reason_kind: 'rate_difference', note: 'Agreed 58 a kg', lines: [{ invoiceLineId: il.id, qty: 50, rate: 2 }] }, sales), 'cn');
  ok(api('credit.post', { id: cn.id, version: cn.version }, acc), 'post cn');

  // ---------- 1. B's accountant: Debit notes › From group companies
  await as('bindu@spices.in');
  await p.evaluate(() => go('debitNotes')); await wait(1200);
  let t = await text();
  expect('Debit notes shows the credit note from the demo company under From group companies', t.includes('From group companies') && t.includes(cn.no) && t.includes('105'));
  expect('fits a phone', await fits());
  await shot('1-from-group');
  await p.click('#icnotes .item, #icnotes button'); await wait(700);
  const m = await p.textContent('#modal, .modal, dialog');
  expect('the pop-up shows the bill it reduces, Brown Sugar 50 at ₹2, and Take it in', m.includes(inv.no) && m.includes('Brown Sugar') && m.includes('Take it in'));
  await shot('2-note');
  await p.click('button:has-text("Take it in")'); await wait(1200);
  t = await text();
  expect('taken in: our draft debit note, with Their note and the demo company named', t.includes('DEBIT NOTE') && t.includes('Their note') && t.includes(cn.no));
  expect('fits a phone', await fits());
  await shot('3-debit-draft');

  // ---------- 2. A's credit note says where it stands
  await as('asha@demo.in');
  await p.evaluate(id => call('credit.get', { id: id }, function (d) { S.cn = d; go('creditView'); }), cn.id); await wait(900);
  t = await text();
  expect('A\'s credit note: Sent to Kerala Spices, taken in', t.includes('Sent to Kerala Spices') && /Taken/i.test(t));
  await shot('4-credit-sent');

  // ---------- 3. A's Group balances in Malayalam: the note not yet posted there explains the difference
  ok(api('user.language', { lang: 'ml' }, acc), 'ml');
  await as('arun@demo.in');
  await p.evaluate(() => go('groupBalances')); await wait(1200);
  t = await text();
  expect('Group balances (Malayalam): our credit note not yet posted by them, ₹105', t.includes('നമ്മുടെ ക്രെഡിറ്റ് നോട്ട് അവർ ഇതുവരെ പോസ്റ്റ് ചെയ്തിട്ടില്ല') && t.includes('105'));
  expect('fits a phone in Malayalam', await fits());
  await shot('5-balances-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
