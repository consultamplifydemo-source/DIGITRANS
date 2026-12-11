// Drop 10.3 in the real page, on a phone: the Accounts Manager reads the balance sheet (1,98,000 both sides), profit and loss
// (profit 29,000), cash flow (net 38,000), trial balance and notes; enters last year's figures and sees them beside this year's;
// Excel from the screen; the balance sheet in Malayalam.
const { fullLedgers, signInAs, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const sup = user('Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER'], '371820');
  const acc = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '481920');
  const sales = user('Asha Sales', 'asha@demo.in', ['SALES_EXEC'], '702152');
  const pexec = user('Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC'], '683940');
  const led = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];
  const grp = n => Store.find('mdm.ledger_group', g => g.name === n)[0];
  const L = (code, name, g, line) => ok(api('coa.ledgerSave', Object.assign({ code, name, ledger_group_id: grp(g).id }, line ? { sch3_line: line } : {}), acc), code);
  L('3000', 'Share capital', 'Capital and opening balances', 'share_capital'); L('1600', 'Furniture', 'Fixed assets'); L('5800', 'Depreciation', 'Indirect expenses', 'depreciation');
  L('5810', 'Interest on loan', 'Indirect expenses', 'finance_costs'); L('5820', 'Income tax', 'Indirect expenses', 'tax_expense'); L('2600', 'Bank loan', 'Current liabilities', 'lt_borrowings');
  L('2610', 'Provision for tax', 'Duties and taxes', 'st_provisions');
  L('1310', 'Stock in hand (as counted)', 'Stock in hand');   // Finance app: no stock ledger 1300 (stock is the stores'); last year's stock goes on a general ledger, as in drop103
  const shar = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), sales), 'customer').party;
  ok(api('parties.save', Object.assign(party({ name: 'Micro Fab', phone: '9847000401', customer: false, vendor: true }), { msme_category: 'micro', udyam_no: 'UDYAM-KL-07-0001234' }), pexec), 'micro');
  ok(api('imports.run', { kind: 'opening_dues', rows: [
    { party: 'Sharma Traders', side: 'receivable', document_no: 'OLD/1', document_date: '10-01-2026', due_date: '09-02-2026', amount: '20000' },
    { party: 'Micro Fab', side: 'payable', document_no: 'MF/1', document_date: '01-09-2026', due_date: '01-10-2026', amount: '8000' }] }, sup), 'dues');
  const fy = Store.find('mdm.fiscal_year', y => y.status === 'open')[0];
  ok(api('opening.save', { cutover: dtYmd_(dtDay_(fy.start_date)), lines: [{ ledger_id: led('1210').id, debit: 100000 }, { ledger_id: led('3000').id, credit: 112000 }] }, acc), 'opening');
  const accU = Auth.user(acc);
  const jv = (date, dr, cr, amt) => Tx.run('t', accU, tx => Ledger.post(tx, accU, { voucherType: 'journal', date: dtDay_(date), sourceTable: 'test', sourceId: Utilities.getUuid(), module: 'C1', narration: 'Test',
    lines: [{ ledger_id: led(dr).id, debit: amt }, { ledger_id: led(cr).id, credit: amt }] }));
  jv('2026-04-10', '1600', '1210', 50000); jv('2026-05-01', '1210', '2600', 40000); jv('2026-06-01', '1210', '4100', 60000); jv('2026-07-01', '5530', '1210', 15000);
  jv('2026-08-01', '5800', '1600', 5000); jv('2026-09-01', '5810', '1210', 2000); jv('2026-10-01', '5820', '2610', 9000);
  ok(api('receipts.create', { partyId: shar.id, amount: 5000, mode: 'neft_rtgs', instrument_no: 'UTR-9' }, acc), 'receipt');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page103.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Not needed'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a103-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main');
  const tab = async name => { await p.click('.chips button:has-text("' + name + '")'); await wait(500); };

  await signIn('meera@demo.in', '481920');
  await p.evaluate(() => go('finals')); await wait(1200);
  let t = await main();
  expect('balance sheet: both sides 1,98,000; share capital, other equity, borrowings, payables, provisions, PPE, receivables, cash', (t.match(/1,98,000/g) || []).length >= 2 &&
    ['Share capital', 'Other equity', 'Trade payables', 'Cash and cash equivalents', 'Trade receivables'].every(x => t.includes(x)));
  expect('no last year yet, and the button to enter it', t.includes('No figures for last year yet') && t.includes('Last year\'s figures'));
  expect('fits a phone', await fits());
  await shot('1-bs');
  await tab('Profit and loss'); t = await main();
  expect('P&L: total income 60,000, expenses 22,000, PBT 38,000, profit 29,000', t.includes('60,000') && t.includes('22,000') && t.includes('38,000') && t.includes('29,000'));
  await shot('2-pl');
  await tab('Cash flow'); t = await main();
  expect('cash flow: operating 50,000, investing (50,000), financing 38,000, cash 1,00,000 to 1,38,000', t.includes('50,000') && t.includes('(₹50,000)') && t.includes('38,000') && t.includes('1,38,000'));
  expect('fits a phone', await fits());
  await shot('3-cf');
  await tab('Trial balance'); t = await main();
  expect('trial balance: 2,29,000 Dr and 2,29,000 Cr', (t.match(/2,29,000/g) || []).length >= 2);
  await tab('Notes'); t = await main();
  expect('notes: each line with its ledgers; receivables and payables ageing with micro and small enterprises', t.includes('1210 · Bank account') && t.includes('Trade receivables ageing') && t.includes('Micro and small enterprises') && t.includes('Profit for the year so far'));
  expect('fits a phone', await fits());
  await shot('4-notes');

  // Excel (the library stood in for)
  await tab('Balance sheet');
  await p.evaluate(() => { window.XLSX = { utils: { book_new: () => ({}), aoa_to_sheet: a => a, book_append_sheet: (wb, ws, n) => { wb.ws = ws; wb.n = n; } }, writeFile: (wb, name) => { window.__xl = { wb, name }; } }; });
  await p.click('button:has-text("Excel")'); await wait(400);
  const xl = await p.evaluate(() => window.__xl);
  expect('Excel: the balance sheet as rows with numbers', !!xl && /DigiTrans-bs-/.test(xl.name) && xl.wb.ws.some(r => r.includes(198000)));

  // last year's figures
  await p.click('button:has-text("Last year\'s figures")'); await wait(900);
  const rows = (await p.evaluate(() => S.fpr.rows.map(r => r.code)));
  const box = async (code, side, amt) => { const i = rows.indexOf(code); await p.fill('#fp' + (side === 'd' ? 'd' : 'c') + i, String(amt)); };
  await box('1210', 'd', 70000); await box('1310', 'd', 90000); await box('5530', 'd', 30000); await box('4100', 'c', 90000); await box('3000', 'c', 90000);
  await p.dispatchEvent('#fpc' + rows.indexOf('3000'), 'input');
  expect('the difference shows while it does not balance', (await p.textContent('#fpr_tot')).includes('Does not balance by ₹10,000'));
  await box('3000', 'c', 100000); await p.dispatchEvent('#fpc' + rows.indexOf('3000'), 'input');
  expect('…and goes when it does', !(await p.textContent('#fpr_tot')).includes('Does not balance'));
  expect('fits a phone', await fits());
  await shot('5-prior');
  await p.click('button:has-text("Save last year\'s figures")'); await wait(1000);
  expect('saved', Store.find('fin.prior_balance', x => !x.deleted_at).length === 5);
  await p.evaluate(() => go('finals')); await wait(1200);
  t = await main();
  expect('the balance sheet now shows last year 2025-26 beside 2026-27: 1,60,000 both sides', t.includes('2025-26') && t.includes('2026-27') && (t.match(/1,60,000/g) || []).length >= 2);
  await shot('6-bs-prior');

  ok(api('user.language', { lang: 'ml' }, acc), 'ml');
  await signIn('meera@demo.in', '481920');
  await p.evaluate(() => { S.fs = null; go('finals'); }); await wait(1200);
  t = await main();
  expect('Malayalam: balance sheet, equity and liabilities, assets', t.includes('ബാലൻസ് ഷീറ്റ്') && t.includes('ഇക്വിറ്റിയും ബാധ്യതകളും') && t.includes('ആസ്തികൾ'));
  expect('fits a phone in Malayalam', await fits());
  await shot('7-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
