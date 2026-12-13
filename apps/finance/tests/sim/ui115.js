// Drop 11.5 in the real page, on a phone: a group company set up and approved, the consolidated statements, the worksheet, an
// adjustment, Excel, Malayalam.
const { signInAs, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const sup = user('Ravi Admin', 'admin@demo.in', ['CLIENT_SUPER'], '926374'), acc = user('Arun Accounts', 'arun@demo.in', ['ACC_MGR'], '471920'), owner = user('Omana Owner', 'omana@demo.in', ['OWNER'], '693041'), sales = user('Asha Sales', 'asha@demo.in', ['SALES_EXEC'], '704152');
  const A = Store.all('mdm.company')[0], B = Store.get('mdm.company', ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, sup), 'add').id);
  const custB = ok(api('parties.save', party({ name: 'Kerala Spices LLP', gstin: '32AAKFK1234L1Z5', phone: '9847000222' }), sales), 'c').party;
  ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: B.id }, owner), 'link');
  const y = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1, day = y + '-04-01';
  const J = (co, lines) => { Store.scope(co); const u = Jobs.sysUser(co), led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0].id, bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0].ledger_id; Tx.run('t', u, tx => Ledger.post(tx, u, { voucherType: 'journal', date: new Date(day + 'T00:00:00+05:30'), sourceTable: 'fin.voucher', sourceId: Utilities.getUuid(), narration: 'x', lines: lines.map(l => ({ ledger_id: l[0] === 'bank' ? bank : l[0].indexOf('.') > 0 ? Ledger.setting(u, l[0]) : led(l[0]), debit: l[1] > 0 ? l[1] : 0, credit: l[1] < 0 ? -l[1] : 0 })) })); Store.scope(null); };
  J(A.id, [['bank', 1000000], ['ledger.opening', -1000000]]); J(A.id, [['ledger.inv_shares', 300000], ['bank', -300000]]); J(B.id, [['bank', 450000], ['ledger.opening', -450000]]); J(B.id, [['bank', 100000], ['4900', -100000]]);
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page115.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Seen'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 900) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a115-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait();
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main'), tab = async n => { await p.click('.chips button:has-text("' + n + '")'); await wait(); };
  await signIn('arun@demo.in', '471920'); await p.evaluate(n => { const t = S.me.tiles.find(x => I(x.a).caption.indexOf(n) >= 0); if (t && t.g && t.g !== 'top') go('group', false, t.g); }, 'Consolidated accounts'); await p.waitForTimeout(800); expect('the tile', (await main()).includes('Consolidated accounts')); await p.evaluate(() => go('consol')); await wait(); expect('nothing before the set-up', (await main()).includes('Add the companies under Set-up first'));   // Drop 25.1: Home shows departments; the tile is on its department page
  await tab('Set-up'); await p.click('button:has-text("Add a company")'); await wait(400); expect('its share is offered; Save is grey', await p.inputValue('#ce_p') === '60' && await p.isDisabled('button[onclick="saveCsEnt()"]'));
  await p.fill('#ce_d', day); await p.fill('#ce_k', '300000'); await p.fill('#ce_n', '450000'); await shot('1-add'); await p.click('button[onclick="saveCsEnt()"]'); await wait(); expect('a draft its maker cannot approve', (await main()).includes('Kerala Spices') && (await p.locator('button[onclick^="csApprove("]').count()) === 0); expect('set-up fits a phone', await fits());
  await signIn('omana@demo.in', '693041'); await p.evaluate(() => go('consol')); await wait(); await tab('Set-up'); await p.click('button[onclick^="csApprove("]'); await wait(); await tab('Balance sheet');
  expect('balance sheet: goodwill 30,000, minority 2,20,000', (await main()).includes('Goodwill on consolidation') && (await main()).includes('₹30,000') && (await main()).includes('₹2,20,000')); expect('it fits a phone', await fits()); await shot('2-bs');
  await tab('Profit and loss'); expect('profit: owners 60,000, minority 40,000', (await main()).includes('₹60,000') && (await main()).includes('₹40,000')); expect('it fits a phone too', await fits()); await shot('3-pl');
  await tab('Cash flow'); expect('cash at the end', (await main()).includes('₹12,50,000')); await tab('Worksheet'); expect('worksheet by company', (await main()).includes('Kerala Spices') && (await main()).includes('Group')); expect('worksheet fits a phone', await fits()); await shot('4-work');
  await p.evaluate(() => { window.XLSX = { utils: { book_new: () => ({ s: {} }), aoa_to_sheet: a => a, book_append_sheet: (wb, ws, n) => { wb.s[n] = ws; } }, writeFile: (wb, name) => { window.__xl = { wb, name }; } }; }); await p.click('button[onclick="csExcel()"]'); await wait(); expect('Excel', await p.evaluate(() => !!window.__xl && /Consolidated/.test(window.__xl.name)));
  await tab('Taken out and adjusted'); expect('every entry', (await main()).includes('Shares in the company against its equity')); expect('entries fit a phone', await fits());
  await signIn('arun@demo.in', '471920'); await p.evaluate(() => { S.cs = { tab: 'set' }; go('consol'); }); await wait(); await p.click('button:has-text("Add an adjustment")'); await wait(400); await p.fill('#ca_t', 'Goodwill impaired'); await p.selectOption('#ca_l0', 'other_expenses'); await p.fill('#ca_d0', '5000'); await p.selectOption('#ca_l1', 'goodwill'); await p.fill('#ca_c1', '5000'); await p.click('button[onclick="saveCsAdj()"]'); await wait(); expect('an adjustment waits for approval', (await main()).includes('Goodwill impaired'));
  ok(api('user.language', { lang: 'ml' }, acc), 'ml'); await signIn('arun@demo.in', '471920'); await p.evaluate(() => { S.cs = null; go('consol'); }); await wait(); expect('Malayalam', (await main()).includes('ബാലൻസ് ഷീറ്റ്') && (await main()).includes('ന്യൂനപക്ഷ പങ്ക്')); expect('fits a phone in Malayalam', await fits()); await shot('5-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
})();
