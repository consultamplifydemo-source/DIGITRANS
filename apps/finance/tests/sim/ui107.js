// Drop 10.7 in the real page, on a phone: the accountant makes an asset from a bill, the Accounts Manager posts it; a depreciation run;
// an old asset; writing off; the schedule, income tax, a check, tags, classes; Malayalam.
const { signInAs, addUser } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const acc = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '471920'), acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930');
  ok(api('modules.apply', { changes: [{ code: 'X2', on: true }] }, dt), 'X2');
  const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
  const x = ok(api('vouchers.save', { kind: 'journal', voucher_date: '2026-06-01', narration: 'Lathe from Kerala Machines', lines: [{ ledger_id: led('1500').id, debit: 115000 }, { ledger_id: bank.ledger_id, credit: 115000 }] }, acct), 'jv');
  const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']); ok(api('vouchers.post', { id: x.id, version: x.version }, owner), 'post');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page107.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Not needed'));
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   // messages stay until tapped (Drop 17.8) and can cover a button: tapped away first, as ui95 and ui114 do
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a107-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main'), tab = async n => { await p.click('.chips button:has-text("' + n + '")'); await wait(700); };
  const cls = n => Store.find('mdm.asset_class', c => c.name === n)[0].id;

  await signIn('biju@demo.in', '582930');
  await p.evaluate(() => go('group', false, 'accounts')); await wait(900);   // Drop 25.1: Home shows departments
  expect('the tile is on the Accounts department page', (await main()).includes('Fixed assets'));
  await p.evaluate(() => go('fixedAssets')); await wait(900);
  await tab('To capitalise');
  expect('the bill waits', (await main()).includes('Lathe from Kerala Machines') && (await main()).includes('1,15,000'));
  expect('fits a phone', await fits());
  await p.click('[data-fa]'); await wait(200);
  expect('ticked: the sum', (await p.textContent('#fa_sum')).includes('1,15,000'));
  await p.click('button:has-text("Make an asset")'); await wait(500);
  expect('Save is grey until something is typed', await p.isDisabled('button:has-text("Save") >> nth=-1'));
  await p.fill('#fa_name', 'Lathe'); await p.selectOption('#fa_cls', cls('Plant and machinery')); await p.fill('#fa_put', '2026-07-01'); await p.fill('#fa_plc', 'Workshop');
  expect('the class fills the life', await p.inputValue('#fa_life') === '180'); await shot('1-make');
  await p.click('button[onclick="saveFaCap()"]'); await wait(1200);
  expect('saved as a draft someone else posts', (await main()).includes('Someone else in Accounts posts it') && Store.find('fin.asset_txn', t => t.status === 'draft').length === 1);
  await tab('Register'); await p.click('button:has-text("Add an asset we already had")'); await wait(500);
  await p.fill('#fa_name', 'Old computers'); await p.selectOption('#fa_cls', cls('Computers')); await p.fill('#fa_put', '2025-04-01'); await p.fill('#fa_cost', '60000'); await p.fill('#fa_od', '20000'); await p.click('button[onclick="saveFaOpening()"]'); await wait(1200);
  expect('two drafts', Store.find('fin.asset_txn', t => t.status === 'draft').length === 2); await shot('2-drafts');

  await signIn('meera@demo.in', '471920'); await p.evaluate(() => go('fixedAssets')); await wait(900);
  await p.click('button:has-text("Post all")'); await wait(1500);
  expect('posted by the Accounts Manager', Store.find('mdm.asset', a => a.status === 'in_use').length === 2 && (await main()).includes('1,55,000'));
  expect('register fits a phone', await fits()); await shot('3-register');

  await signIn('biju@demo.in', '582930'); await p.evaluate(() => go('fixedAssets')); await wait(900); await tab('Depreciation');
  await p.fill('#fa_to_day', '2026-09-30'); await p.click('button:has-text("Work it out")'); await wait(900);
  expect('worked out: 1,834.46 and 9,262.65', (await main()).includes('1,834.46') && (await main()).includes('9,262.65')); expect('depreciation fits a phone', await fits()); await shot('4-dep');
  await p.click('button:has-text("Save the run")'); await wait(1000);
  await signIn('meera@demo.in', '471920'); await p.evaluate(() => go('fixedAssets')); await wait(900); await tab('Depreciation');
  await p.click('main button:has-text("Post")'); await wait(1200);
  expect('run posted', Store.find('fin.depreciation_run', r => r.status === 'posted' && Number(r.total) === 11097.11).length === 1);
  await tab('Asset schedule'); expect('schedule with a warning: not in Opening balances yet', (await main()).includes('11,097.11') && (await main()).includes('differ')); expect('schedule fits a phone', await fits()); await shot('5-schedule');
  await tab('Income-tax'); expect('income tax 17,250', (await main()).includes('17,250')); expect('income tax fits a phone', await fits());
  await p.click('summary:has-text("Opening value")'); await p.click('details button:has-text("Computers")'); await wait(400); await p.fill('#fa_top', '40000'); await p.click('button[onclick="saveFaTax()"]'); await wait(900);
  expect('opening of the block: 40% of 40,000 = 16,000', (await main()).includes('16,000')); await shot('6-tax');

  await signIn('biju@demo.in', '582930'); await p.evaluate(() => go('fixedAssets')); await wait(900);
  await p.click('main button:has-text("Old computers")'); await wait(900); expect('the asset fits a phone', await fits()); await shot('7-asset');
  await p.click('button:has-text("Sell, scrap or write off")'); await wait(500); await p.selectOption('#fa_kind', 'scrapped'); await p.fill('#fa_on', '2026-10-31'); await p.press('#fa_on', 'Tab'); await wait(900);
  expect('the loss is shown first', (await p.innerText('#fa_calc')).includes('29,168.26')); await p.fill('#fa_why', 'Dead'); await shot('8-dispose');
  await p.click('button[onclick="saveFaDispose()"]'); await wait(1200);
  expect('waiting to be posted', (await main()).includes('Scrapped') && (await main()).includes('Loss'));
  await tab('Asset checks'); await p.click('button:has-text("Start a check")'); await wait(400); await p.fill('#fa_ct', 'Year end'); await p.click('button[onclick="saveFaCheck()"]'); await wait(1000);
  await p.click('button:has-text("Scan a tag")'); await wait(400); await p.fill('#sc_code', Store.find('mdm.asset', a => a.name === 'Lathe')[0].asset_no); await p.press('#sc_code', 'Enter'); await wait(900);
  await p.selectOption('#fa_cond', 'needs_repair'); await p.click('button[onclick="faMarkGo()"]'); await wait(900);
  expect('found by its tag', (await main()).includes('Needs repair')); expect('check fits a phone', await fits()); await shot('9-check');
  await p.click('button:has-text("Close the check")'); await wait(1000); expect('closed', Store.find('fin.asset_check', c => c.status === 'closed').length === 1);
  await tab('Classes'); expect('classes and blocks', (await main()).includes('Plant and machinery') && (await main()).includes('Computers and software')); expect('classes fit a phone', await fits());
  ok(api('user.language', { lang: 'ml' }, acct), 'ml');
  await signIn('biju@demo.in', '582930'); await p.evaluate(() => go('fixedAssets')); await wait(1000);
  expect('Malayalam', (await main()).includes('രജിസ്റ്റർ') && (await main()).includes('ഉപയോഗത്തിൽ')); expect('fits a phone in Malayalam', await fits()); await shot('a-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
})();
