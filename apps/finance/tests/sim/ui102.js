// Drop 10.2 in the real page, on a phone: the Accounts Manager reads the customers ledger and the day book, a customer's statement
// (₹10,000 + ₹5,000 − ₹2,000 = ₹13,000) sent by e-mail, and the payables ageing with an MSME bill past 45 days; sets up petty cash
// (₹5,000 kept by the storekeeper); the accountant tops it up; the storekeeper pays ₹300 from it, then sees it in Malayalam.
const { signInAs, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const sup = user('Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER'], '371820');
  const acc = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '481920');
  user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930');
  const cashier = user('Cathy Cash', 'cathy@demo.in', ['CASHIER'], '692041');
  const sales = user('Asha Sales', 'asha@demo.in', ['SALES_EXEC'], '702152');
  user('Kumar Store', 'kumar@demo.in', ['STOREKEEPER'], '813263');
  const pexec = user('Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC'], '683940');
  const day = n => dtAddDays_(dtDay_(), n), dmy = d => Utilities.formatDate(d, 'Asia/Kolkata', 'dd-MM-yyyy');
  const shar = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345', points: [{ channel: 'mobile', country_code: 'IN', value: '9847012345', label: 'office', is_primary: true, has_whatsapp: true },
    { channel: 'email', value: 'accounts@sharma.in', label: 'accounts', is_primary: true }] }), sales), 'customer').party;
  ok(api('parties.save', Object.assign(party({ name: 'Micro Fab', phone: '9847000401', customer: false, vendor: true }), { msme_category: 'micro', udyam_no: 'UDYAM-KL-07-0001234' }), pexec), 'micro');
  ok(api('imports.run', { kind: 'opening_dues', rows: [
    { party: 'Sharma Traders', side: 'receivable', document_no: 'OLD/1', document_date: dmy(day(-60)), due_date: dmy(day(-50)), amount: '10000' },
    { party: 'Sharma Traders', side: 'receivable', document_no: 'OLD/2', document_date: dmy(day(-10)), due_date: dmy(day(20)), amount: '5000' },
    { party: 'Micro Fab', side: 'payable', document_no: 'MF/1', document_date: dmy(day(-70)), due_date: dmy(day(-60)), amount: '8000' }] }, sup), 'dues');
  ok(api('receipts.create', { partyId: shar.id, amount: 2000, mode: 'neft_rtgs', instrument_no: 'UTR-1' }, cashier), 'receipt');
  const led = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];
  const storeUser = Store.find('mdm.user', u => u.login === 'kumar@demo.in')[0];

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page102.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Not needed'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a102-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.textContent('main');

  // ---------- 1. books
  await signIn('meera@demo.in', '481920');
  await p.evaluate(() => go('group', false, 'accounts')); await wait(900);   // Drop 25.1: Home shows departments; the tasks are on the Accounts page
  const home = await p.textContent('#app');
  expect('the Accounts department shows Books of account, Statements and ageing, Petty cash', ['Books of account', 'Statements and ageing', 'Petty cash'].every(x => home.includes(x)));
  await p.evaluate(() => go('books')); await wait(900);
  await p.selectOption('#bk_led', led('1100').id);
  await p.click('main button:has-text("Show")'); await wait(900);
  let t = await main();
  expect('the customers ledger: opening, ₹15,000 Dr, ₹2,000 Cr, closing ₹13,000 Dr', t.includes('Opening balance') && t.includes('15,000') && t.includes('13,000 Dr'));
  expect('fits a phone', await fits());
  await shot('1-ledger');
  await p.click('button:has-text("Day book")'); await wait(400);
  await p.click('main button:has-text("Show")'); await wait(900);
  t = await main();
  expect('the day book lists today\'s receipt with its lines', t.includes('UTR-1') || /Receipt/i.test(t));
  await shot('2-day');

  // ---------- 2. statement and ageing
  await p.evaluate(() => go('statements')); await wait(1000);
  await p.selectOption('#pst_party', shar.id + '|receivable');
  await p.click('main button:has-text("Show")'); await wait(1000);
  t = await main();
  expect('the statement: OLD/1, OLD/2, the receipt, closing ₹13,000, unpaid bills', t.includes('OLD/1') && t.includes('OLD/2') && t.includes('13,000') && t.includes('Unpaid bills'));
  expect('WhatsApp opens with the balance', (await p.getAttribute('a:has-text("WhatsApp")', 'href') || '').includes('wa.me/919847012345'));
  expect('fits a phone', await fits());
  await shot('3-statement');
  await p.click('button:has-text("Send by e-mail")'); await wait(900);
  expect('e-mailed to accounts@sharma.in', MailApp.sent.length === 1 && MailApp.sent[0].to === 'accounts@sharma.in');
  await p.click('button:has-text("Ageing")'); await wait(400);
  await p.click('button:has-text("To pay")'); await wait(400);
  await p.click('main button:has-text("Show")'); await wait(900);
  t = await main();
  expect('payables ageing: Micro Fab ₹8,000 in 31–60 days, marked MSME past 45 days', t.includes('Micro Fab') && t.includes('31-60') && t.includes('MSME bill past 45 days') && t.includes('8,000'));
  expect('fits a phone', await fits());
  await shot('4-ageing');

  // ---------- 3. petty cash: set up
  await p.evaluate(() => go('pettyCash')); await wait(900);
  await p.click('button:has-text("Set up")'); await wait(500);
  await p.selectOption('#ptc_who', storeUser.id); await p.fill('#ptc_float', '5000');
  await p.click('button:has-text("Save")'); await wait(900);
  t = await main();
  expect('float ₹5,000 kept by Kumar Store', t.includes('Kumar Store') && t.includes('5,000'));
  await shot('5-petty');

  // ---------- 4. the accountant tops it up, the manager posts
  await signIn('biju@demo.in', '582930');
  await p.evaluate(() => go('pettyCash')); await wait(900);
  await p.click('main button:has-text("Top up")'); await wait(900);
  if (await p.$('#ptc_bank')) { await p.click('button:has-text("Top up ")  >> nth=-1'); await wait(900); }
  const top = Store.find('fin.voucher', v => v.kind === 'contra')[0];
  expect('top up: a draft contra of ₹5,000, opened', !!top && Number(top.total_value) === 5000 && top.status === 'draft' && (await p.textContent('body')).includes(top.voucher_no));
  ok(api('vouchers.post', { id: top.id, version: top.version }, acc), 'post');

  // ---------- 5. the storekeeper pays from it
  await signIn('kumar@demo.in', '813263');
  await p.evaluate(() => go('pettyCash')); await wait(900);
  await p.click('main button:has-text("Pay from petty cash")'); await wait(500);
  await p.selectOption('#ptc_led', led('5910') ? led('5910').id : await p.$eval('#ptc_led option:nth-child(2)', o => o.value));
  await p.fill('#ptc_amt', '300'); await p.fill('#ptc_narr', 'Tea for the loading crew');
  await shot('6-pay');
  await p.click('button:has-text("Save")'); await wait(1200);
  const pv = Store.find('fin.voucher', v => v.kind === 'payment' && v.narration === 'Tea for the loading crew')[0];
  expect('a draft payment of ₹300 from petty cash', !!pv && Number(pv.total_value) === 300 && pv.status === 'draft');
  expect('…listed under the account', (await main()).includes(pv.voucher_no));
  expect('fits a phone', await fits());

  // ---------- 6. in Malayalam
  ok(api('user.language', { lang: 'ml' }, signInAs('kumar@demo.in', '813263')), 'ml');
  await signIn('kumar@demo.in', '813263');
  await p.evaluate(() => go('pettyCash')); await wait(900);
  t = await p.textContent('body');
  expect('Malayalam: Petty cash and Pay from petty cash', t.includes('ചില്ലറ പണം') && t.includes('ചില്ലറ പണത്തിൽ നിന്ന് നൽകുക'));
  expect('fits a phone in Malayalam', await fits());
  await shot('7-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
})();
