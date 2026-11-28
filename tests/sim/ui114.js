// Drop 11.4 in the real page, on a phone: a rate, a customer order in dollars, its bill, the money received; a purchase order in euros
// and its bill; month end; Malayalam.
const { signInAs, party, editParty } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const ymd = d => d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930'), acc = user('Meera Accounts', 'meera@demo.in', ['ACC_MGR'], '471920'), mgr = user('Anil Sales', 'anil@demo.in', ['SALES_MGR'], '693041'), smgr = user('Suma Stores', 'suma@demo.in', ['STORE_MGR'], '704152'), pexec = user('Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC'], '815263'), store = user('Sibi Store', 'sibi@demo.in', ['STOREKEEPER'], '926374');
  if (!api('fx.home', {}, acct).ok) ok(api('modules.apply', { changes: [{ code: 'EXIM', on: true }] }, dt), 'EXIM');
  const g18 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id, mk = (n, o) => { const i = ok(api('items.save', Object.assign({ name: n, hsn_sac: '848180', tax_code_id: g18, base_uom: 'NOS', rate: 800 }, o || {}), dt), 'i').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return i; };
  const valve = mk('Steel valve'), body = mk('Forged body', { is_purchased: true }); ok(api('items.opening', { id: valve.id, qty: 500, unit_cost: 300 }, dt), 'op');
  Tx._raw('cfg.settings', [{ company_id: Store.all('mdm.company')[0].id, key: 'export.under_lut', value: 'yes', module: 'EXIM', locked_by_digitrans: false }].filter(() => !Store.find('cfg.settings', s => s.key === 'export.under_lut').length)); Store.find('cfg.settings', s => s.key === 'export.under_lut' && s.value !== 'yes').forEach(s => Store.apply('cfg.settings', [], [{ id: s.id, row: Object.assign({}, s, { value: 'yes' }) }])); Store.forget('cfg.settings');
  ok(api('parties.save', party({ name: 'Texas Valves', country: 'US', state: '96', pin: '73301', city: 'Austin', region: 'Texas', phone: '5125550123' }), mgr), 'c'); const cp = Store.find('mdm.party', p => p.name === 'Texas Valves')[0]; ok(editParty(acc, cp.id, b => { b.customer.credit_limit = 1000000; }), 'l'); ok(api('parties.verify', { id: cp.id, version: Store.get('mdm.party', cp.id).version }, acct), 'pv');
  const ven = ok(api('parties.save', party({ name: 'Bremen Stahl', country: 'DE', state: '96', pin: '28195', city: 'Bremen', region: 'Bremen', phone: '421555012', customer: false, vendor: true }), smgr), 'v').party; ok(editParty(acct, ven.id, () => {}), 'e'); ok(api('parties.verify', { id: ven.id, version: Store.get('mdm.party', ven.id).version }, acct), 'pv');
  const cust = Store.find('mdm.customer', c => c.party_id === cp.id)[0], bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page114.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.type() === 'prompt' ? d.accept(d.defaultValue()) : d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 700) => p.waitForTimeout(ms);
  // messages stay until tapped (Drop 17.8) and can sit over the tabs: tap them away before each click, as a person would
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a114-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait();
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main'), fxTab = async n => { await p.click('.chips button:has-text("' + n + '")'); await wait(); };

  await signIn('biju@demo.in', '582930'); expect('the tile', (await main()).includes('Foreign currency')); await p.evaluate(() => go('forex')); await wait(900); await fxTab('Rates');
  expect('Save is grey before anything', await p.isDisabled('button[onclick="saveFxRate()"]')); await p.fill('#fr_r', '80'); await p.click('button[onclick="saveFxRate()"]'); await wait(900); await p.selectOption('#fr_c', 'EUR'); await p.fill('#fr_r', '90'); await p.click('button[onclick="saveFxRate()"]'); await wait(900);
  expect('rates entered', Store.find('mdm.exchange_rate', () => true).length === 2 && (await main()).includes('EUR')); expect('rates fit a phone', await fits());
  // order in dollars
  await signIn('anil@demo.in', '693041'); await p.evaluate(() => openOrder(null)); await wait(900); await p.selectOption('#o_cust', cust.id); await p.fill('#o_po', 'TX-9'); await p.selectOption('#o_cur', 'USD'); await wait(500);
  expect('today’s rate is offered, the number stays, tax included is gone', await p.inputValue('#o_rate') === '80' && await p.inputValue('#o_po') === 'TX-9' && !(await p.isVisible('#o_inc')));
  await p.selectOption('#o_add', valve.id); await wait(400); expect('the list price in dollars', await p.inputValue('#lp0') === '10'); await p.fill('#lp0', '10.5'); await p.evaluate(() => setQty(0, 100)); await wait(300);
  expect('the total in dollars and rupees', (await main()).includes('USD 1,050.00') && (await main()).includes('₹84,000')); expect('the order fits a phone', await fits()); await shot('1-order');
  await p.click('button[onclick="saveOrder(true)"]'); await wait(1200); let so = Store.find('sales.sales_order', o => o.currency_code === 'USD')[0]; expect('kept in both', !!so && Number(so.fx_total) === 1050 && Number(so.total_value) === 84000 && so.status === 'confirmed');
  const sl = Store.find('sales.so_line', l => l.sales_order_id === so.id)[0]; ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: sl.id, qty: 100 }] }, smgr), 'dl');
  await p.evaluate(() => go('bills')); await wait(900); await p.click('button[onclick^="makeBill("]'); await wait(1200); expect('the bill shows dollars and rupees', (await main()).includes('Total USD') && (await main()).includes('1050.00') && (await main()).includes('84000.00')); expect('the bill fits a phone', await fits()); await shot('2-bill');
  // money received
  await signIn('biju@demo.in', '582930'); await p.evaluate(() => go('forex')); await wait(900); expect('the open bill', (await main()).includes('USD 1,050.00') && (await main()).includes('Texas Valves')); expect('open bills fit a phone', await fits());
  await p.click('button:has-text("Money received")'); await wait(500); expect('the customer and the bill are there', await p.inputValue('#fm_p') === cp.id && (await p.innerText('.sheet')).includes('USD 1,050.00')); await p.fill('#fm_f', '500'); await p.fill('#fm_a', '41250'); await p.fill('#fm_h', '250'); await p.fill('#fm_r', 'TT1'); await shot('3-money'); await p.click('button[onclick="saveFxMoney(false)"]'); await wait(1000);
  expect('settled with a gain of 1,500', Store.find('fin.open_item', x => x.kind === 'exchange').length === 1 && (await main()).includes('₹1,500') && (await main()).includes('USD 550.00')); await shot('4-open');
  // purchase order in euros
  await signIn('priya@demo.in', '815263'); await p.evaluate(() => newPo()); await wait(900); await p.selectOption('#po_vendor', ven.id); await wait(400); await p.selectOption('#po_cur', 'EUR'); await wait(500); expect('the vendor stays; the rate is offered', await p.inputValue('#po_vendor') === ven.id && await p.inputValue('#po_rate') === '90');
  await p.selectOption('#po_add', body.id); await wait(400); await p.evaluate(() => { S.poDraft.lines[0].qty = 100; S.poDraft.lines[0].rate = '5'; drawPoLines(); }); await wait(300); expect('500 euros, 45,000 rupees', (await main()).includes('EUR 500.00') && (await main()).includes('₹45,000')); expect('the purchase order fits a phone', await fits()); await shot('5-po');
  await p.click('button[onclick="savePo(false)"]'); await wait(1000); const po = Store.find('purchase.purchase_order', o => o.currency_code === 'EUR')[0]; expect('kept in both', !!po && Number(po.fx_total) === 500 && Number(po.total_value) === 45000);
  ok(api('po.submit', { id: po.id }, pexec), 'sub'); const st = Store.find('wf.approval_step', s => !s.decision)[0]; if (st) ok(api('approvals.decide', { stepId: st.id, decision: 'approve', comment: 'ok' }, smgr), 'ap'); ok(api('grn.create', { poId: po.id, lines: [{ poLineId: Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0].id, qty: 100 }], vendor_challan_no: 'D1' }, store), 'grn');
  await signIn('biju@demo.in', '582930'); await p.evaluate(() => call('pbills.pending', {}, d => { S.pbp = d; newPBill(0); })); await wait(1000); expect('the bill in euros with its rate', await p.isVisible('#pb_fx') && (await main()).includes('EUR 5.00') && !(await p.isVisible('#pb_gst'))); await p.fill('#pb_no', 'R-1'); await p.fill('#pb_fx', '92'); await p.click('button[onclick="savePBill()"]'); await wait(1200); expect('posted at 92', Store.find('purchase.supplier_bill', x => x.status === 'posted' && Number(x.total_value) === 46000).length === 1);
  await p.evaluate(() => { S.fx = null; go('forex'); }); await wait(900); await fxTab('Month end'); await p.fill('#fv_d', ymd(new Date())); await p.dispatchEvent('#fv_d', 'change'); await wait(); expect('month end lists both sides', (await main()).includes('To receive') && (await main()).includes('To pay')); expect('month end fits a phone', await fits()); await p.click('button[onclick="fxRevalGo()"]'); await wait(900); expect('a draft journal', Store.find('fin.voucher', x => x.status === 'draft' && /not yet realised/.test(x.narration)).length === 1); await shot('6-reval');
  ok(api('user.language', { lang: 'ml' }, acct), 'ml'); await signIn('biju@demo.in', '582930'); await p.evaluate(() => { S.fx = null; go('forex'); }); await wait(900); expect('Malayalam', (await main()).includes('പണം ലഭിച്ചു')); expect('fits a phone in Malayalam', await fits()); await shot('7-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
