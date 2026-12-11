// Drop 10.6 in the real page, on a phone: the accountant records a challan, reads the quarter's return, marks it filed; enters TDS a
// customer kept back on Collect and matches it with the tax statement; TCS set-up; Malayalam.
const { fullLedgers, signInAs, addUser, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']), acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930');
  const exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']), pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
  const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], today = dtYmd_(dtDay_());
  const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === 'tds.enabled'); ok(api('settings.save', { key: 'tds.enabled', version: s.version, value: 'yes' }, dt), 'on');
  const V1 = ok(api('parties.save', party({ name: 'Varghese and Co', gstin: '32AAAFV1234K1Z5', phone: '9847000301', customer: false, vendor: true }), pexec), 'v1').party;
  const code = Store.find('mdm.tax_code', t => t.kind === 'tds' && t.name.indexOf('professional') >= 0)[0];
  const x = ok(api('vouchers.save', { kind: 'expense_bill', narration: 'fees', party_id: V1.id, vendor_bill_no: 'F-1', vendor_bill_date: today, tds_tax_code_id: code.id, lines: [{ ledger_id: led('5530').id, amount: 60000 }] }, acct), 'eb'); ok(api('vouchers.post', { id: x.id, version: x.version }, acc), 'post');
  const shar = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), exec), 'c').party;
  ok(api('imports.run', { kind: 'opening_dues', rows: [{ party: 'Sharma Traders', side: 'receivable', document_no: 'OLD/1', document_date: '01-10-2026', due_date: '01-11-2026', amount: '10000' }] }, sup), 'dues');
  const csv = 'Name of Deductor,TAN of Deductor,Section,Transaction Date,Amount Paid,Tax Deducted\nSHARMA,CHNS12345A,393,' + today.split('-').reverse().join('/') + ',"10,000.00","1,000.00"\n';

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page106.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Not needed'));
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   // messages stay until tapped (Drop 17.8) and can cover a button: tapped away first, as ui95 and ui114 do (the full system's ui104 fails here too)
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a106-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main'), tab = async n => { await p.click('.chips button:has-text("' + n + '")'); await wait(500); };

  await signIn('biju@demo.in', '582930');
  await p.evaluate(() => go('tdsReturns')); await wait(1000);
  let t = await main();
  expect('6,000 of professional fees to deposit', t.includes('₹6,000') && t.includes('393(1) 6(iii)') && t.includes('Deposit by'));
  expect('fits a phone', await fits()); await shot('1-due');
  await p.click('button:has-text("Record a challan")'); await wait(500);
  expect('the challan shows its tax', (await p.textContent('#td_sum')).includes('6,000'));
  await p.fill('#td_bsr', '0510308'); await p.fill('#td_no', '123'); await shot('2-challan');
  await p.click('button:has-text("Record a challan") >> nth=-1'); await wait(1200);
  expect('recorded; nothing left to deposit', Store.find('fin.tds_challan', c => c.status === 'posted').length === 1 && (await main()).includes('Nothing to deposit'));
  await tab('Challans'); expect('listed', (await main()).includes('0510308 / 00123'));
  await tab('Quarterly returns'); t = await main();
  expect('Form 140 with the vendor and the missing payment code', t.includes('Form 140') && t.includes('Varghese and Co') && t.includes('No payment code'));
  expect('fits a phone', await fits()); await shot('3-returns');
  await p.evaluate(() => { window.XLSX = { utils: { book_new: () => ({ s: {} }), aoa_to_sheet: a => a, book_append_sheet: (wb, ws, n) => { wb.s[n] = ws; } }, writeFile: (wb, name) => { window.__xl = { wb, name }; } }; });
  await p.click('button:has-text("Return data")'); await wait(700);
  const xl = await p.evaluate(() => window.__xl);
  expect('the data: deductees and challans', xl && /^Form140_/.test(xl.name) && xl.wb.s.Deductees.some(r => r.includes('AAAFV1234K')) && xl.wb.s.Challans.length === 2);
  await p.click('button:has-text("Mark filed")'); await wait(400); await p.fill('#td_ack', 'ACK1'); await p.click('button:has-text("Mark filed") >> nth=-1'); await wait(1000);
  expect('filed', Store.find('fin.tds_return', r => r.ack_no === 'ACK1').length === 1);

  await p.evaluate(() => go('collect')); await wait(900);
  await p.selectOption('#r_party', shar.id); await wait(800);
  await p.click('.modes button >> nth=2'); await wait(400);
  await p.fill('#r_amt', '9000'); await p.fill('#r_tds', '1000'); await p.fill('#r_ref', 'U1'); await shot('4-collect');
  expect('Collect fits a phone', await fits());
  await p.click('main button:has-text("Save")'); await wait(1200);
  expect('9,000 and TDS 1,000 settle the bill', Number(Store.find('fin.open_item', o => o.document_no === 'OLD/1')[0].balance) === 0 && Number(Store.find('fin.receipt', r => Number(r.tds_deducted) === 1000)[0].amount) === 9000);
  await p.evaluate(() => { if (typeof closeModal === 'function') closeModal(); });   // the PDF pop-up opens after a receipt (Drop 17.1) and stays over the next screen
  await p.evaluate(() => { S.td = { tab: 'ours' }; go('tdsReturns'); }); await wait(900);
  await p.setInputFiles('#td_file', { name: 'st.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }); await wait(1200);
  expect('the statement line waits', (await main()).includes('In the tax statement, not in our books · 1'));
  await p.click('button:has-text("Match")'); await wait(400); await p.click('button:has-text("Match") >> nth=-1'); await wait(1000);
  t = await main(); expect('matched', t.includes('Matched · 1') && !t.includes('not in our books')); expect('fits a phone', await fits()); await shot('5-ours');
  await tab('TCS set-up'); expect('TCS set-up says it is off', (await main()).includes('TCS is off')); expect('fits a phone', await fits());
  ok(api('user.language', { lang: 'ml' }, acct), 'ml');
  await signIn('biju@demo.in', '582930');
  await p.evaluate(() => { S.td = { tab: 'returns' }; go('tdsReturns'); }); await wait(1000);
  expect('Malayalam', (await main()).includes('ത്രൈമാസ റിട്ടേണുകൾ') && (await main()).includes('ഫോം 140')); expect('fits a phone in Malayalam', await fits()); await shot('6-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
