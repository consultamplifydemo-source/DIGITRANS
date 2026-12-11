// Drop 10.1 in the real page, on a phone: the Accounts Manager adds a ledger on the Chart of accounts and posts opening balances; the
// accountant raises an expense bill (₹10,000 + GST 18 % = ₹11,800) and the Accounts Manager posts it; the voucher list in Malayalam.
const { fullLedgers, signInAs, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const acc = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '481920');
  const acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930');
  const pexec = user('Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC'], '683940');
  const vend = ok(api('parties.save', party({ name: 'Varghese and Co', gstin: '32AAAFV1234K1Z5', phone: '9847000301', customer: false, vendor: true }), pexec), 'vendor').party;
  const led = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page101.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Not needed'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a101-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.textContent('main');

  // ---------- 1. the Chart of accounts
  await signIn('meera@demo.in', '481920');
  await p.evaluate(() => go('coa')); await wait(1000);
  let t = await main();
  expect('the chart shows the groups and seeded ledgers with their Schedule III lines', t.includes('Sundry debtors') && t.includes('Trade receivables') && t.includes('Cash and cash equivalents'));
  expect('fits a phone', await fits());
  await shot('1-coa');
  await p.click('button:has-text("Add a ledger")'); await wait(500);
  await p.fill('#cl_code', '3000'); await p.fill('#cl_name', 'Share capital');
  await p.selectOption('#cl_group', Store.find('mdm.ledger_group', g => g.name === 'Capital and opening balances')[0].id); await wait(300);
  await p.selectOption('#cl_line', 'share_capital');
  await shot('2-ledger');
  await p.click('button:has-text("Save")'); await wait(900);
  expect('the new ledger is saved on its own line', !!led('3000') && led('3000').sch3_line === 'share_capital' && (await main()).includes('3000 · Share capital'));

  // ---------- 2. opening balances
  await p.evaluate(() => go('opening')); await wait(900);
  const fy = Store.find('mdm.fiscal_year', y => y.status === 'open')[0];
  await p.fill('#ob_cut', dtYmd_(dtDay_(fy.start_date)));
  await p.fill('#ob_d' + led('1210').id, '100000'); await p.dispatchEvent('#ob_d' + led('1210').id, 'input');
  expect('the difference shows while it does not balance', (await p.textContent('#ob_tot')).includes('1,00,000 Dr'));
  await p.fill('#ob_c' + led('3000').id, '100000'); await p.dispatchEvent('#ob_c' + led('3000').id, 'input');
  expect('…and comes to nil when it does', (await p.textContent('#ob_tot')).includes('₹0'));
  expect('fits a phone', await fits());
  await shot('3-opening');
  await p.click('button:has-text("Post the opening balances")'); await wait(1200);
  expect('posted: bank ₹1,00,000 Dr, share capital Cr, the cut-over date set', Store.find('fin.voucher', v => v.kind === 'opening').length === 1 && Config.setting(Store.all('mdm.company')[0].id, 'accounts.cutover_date', '') !== '');

  // ---------- 3. the accountant raises an expense bill
  await signIn('biju@demo.in', '582930');
  await p.evaluate(() => go('expenseBills')); await wait(900);
  await p.click('button:has-text("New expense bill")'); await wait(900);
  await p.selectOption('#vf_party', vend.id);
  await p.fill('#vf_billno', 'VC/118'); await p.fill('#vf_billdate', dtYmd_(dtDay_()));
  await p.fill('#vf_narr', 'Statutory audit');
  const fee = Store.find('mdm.ledger', l => /Discount allowed/.test(l.name))[0] || led('5910') || led('5530');   // Finance app: no Discount allowed ledger (order discounts are the Sales app's); the audit fee goes to 5530 General expenses
  await p.selectOption('#vl_led0', fee.id); await wait(500);
  await p.fill('#vl_amt0', '10000'); await p.dispatchEvent('#vl_amt0', 'input');
  await p.selectOption('#vl_gst0', ok(api('vouchers.lookups', {}, acct), 'lk').gst.find(g => g.rate === 18).id); await wait(300);
  expect('the bill shows ₹10,000 + GST ₹1,800 = ₹11,800 as it is typed', (await p.textContent('#vf_tot')).includes('11,800'));
  expect('fits a phone', await fits());
  await shot('4-bill');
  await p.click('main button:has-text("Save")'); await wait(1200);
  t = await p.textContent('body');
  const eb = Store.find('fin.voucher', v => v.kind === 'expense_bill')[0];
  expect('saved as a draft EB/… with "someone else posts it"', !!eb && eb.status === 'draft' && t.includes(eb.voucher_no.split('/')[0]) && t.includes('Someone else in Accounts posts it'));

  // ---------- 4. the Accounts Manager posts it
  await signIn('meera@demo.in', '481920');
  await p.evaluate(id => vOpen(id), eb.id); await wait(900);
  await p.click('button:has-text("Post")'); await wait(1200);
  expect('posted: the vendor is owed ₹11,800', Store.get('fin.voucher', eb.id).status === 'posted' && Number(Store.find('fin.open_item', x => x.party_id === vend.id)[0].amount) === 11800);
  await shot('5-posted');

  // ---------- 5. in Malayalam
  ok(api('user.language', { lang: 'ml' }, acct), 'ml');
  await signIn('biju@demo.in', '582930');
  await p.evaluate(() => go('expenseBills')); await wait(900);
  t = await p.textContent('body');
  expect('Malayalam: Expense bills and New expense bill', t.includes('ചെലവ് ബില്ലുകൾ') && t.includes('പുതിയ ചെലവ് ബിൽ'));
  expect('fits a phone in Malayalam', await fits());
  await shot('6-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
