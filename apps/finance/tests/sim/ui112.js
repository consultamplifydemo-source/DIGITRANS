// Drop 11.2 in the real page, on a phone: a loan entered with its instalments shown, approved, received, an instalment paid, interest
// booked and posted, undone, a loan already had, Malayalam.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const ymd = d => d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930'), acc = user('Meera Accounts', 'meera@demo.in', ['ACC_MGR'], '471920'), owner = user('Thomas Owner', 'thomas@demo.in', ['OWNER'], '693041');
  const now = new Date(), drawn = new Date(now.getFullYear(), now.getMonth() - 2, 1), due = new Date(now.getFullYear(), now.getMonth() - 1, 1), monthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
  const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page112.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Seen'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 700) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a112-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait();
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main'), home = async () => { await p.evaluate(() => { S.bor = null; go('borrowings'); }); await wait(900); }, open = async () => { await home(); await p.click('main button:has-text("Machine loan") >> nth=-1'); await wait(900); };
  const loan = () => Store.find('fin.borrowing', x => x.name === 'Machine loan')[0];

  await signIn('biju@demo.in', '582930'); await p.evaluate(n => { const t = S.me.tiles.find(x => I(x.a).caption.indexOf(n) >= 0); if (t && t.g && t.g !== 'top') go('group', false, t.g); }, 'Loans'); await p.waitForTimeout(800); expect('the tile', (await main()).includes('Loans')); await home(); expect('no loans yet', (await main()).includes('Nothing yet'));   // Drop 25.1: Home shows departments; the tile is on its department page
  await p.click('main button:has-text("Add a loan")'); await wait();
  expect('Save is grey before anything', await p.isDisabled('button[onclick="saveBor()"]'));
  await p.fill('#bf2_name', 'Machine loan'); await p.fill('#bf2_lender', 'State Bank'); await p.fill('#bf2_amount', '600000'); await p.fill('#bf2_rate', '12'); await p.selectOption('#bf2_bankAccountId', bank.id); await p.fill('#bf2_instalments', '12'); await p.fill('#bf2_firstDue', ymd(due));
  await p.click('button:has-text("Show the instalments")'); await wait();
  expect('the instalments are shown', (await main()).includes('₹53,310')); expect('the form fits a phone', await fits()); await shot('1-form');
  await p.click('button[onclick="saveBor()"]'); await wait(900); expect('a draft', !!loan() && loan().status === 'draft' && (await main()).includes('State Bank')); expect('the loan fits a phone', await fits());
  expect('its maker cannot approve', (await p.locator('button[onclick="borApprove()"]').count()) === 0);
  await signIn('thomas@demo.in', '693041'); await open(); await p.click('button[onclick="borApprove()"]'); await wait(900); expect('approved by the owner', loan().status === 'approved');
  await signIn('biju@demo.in', '582930'); await open(); await p.click('button:has-text("Loan received")'); await wait(400); await p.fill('#be_d', ymd(drawn)); await p.fill('#be_c', '6000'); await p.fill('#be_r', 'UTR77'); await shot('2-received'); await p.click('button[onclick="borSend()"]'); await wait(900);
  expect('waits to be posted by someone else', (await main()).includes('Draft') && (await p.locator('button[onclick^="borPost("]').count()) === 0);
  await signIn('meera@demo.in', '471920'); await open(); await p.click('button[onclick^="borPost("]'); await wait(900); expect('posted: owed and instalments', (await main()).includes('₹6,00,000') && Store.find('fin.borrowing_due', d => d.status === 'due').length === 12); await shot('3-loan'); expect('it fits a phone', await fits());
  await signIn('biju@demo.in', '582930'); await open(); await p.click('button:has-text("Pay an instalment")'); await wait(400);
  expect('the instalment is filled in', await p.inputValue('#be_p') === '47310' && await p.inputValue('#be_i') === '6000'); await p.fill('#be_r', 'UTR78'); await p.click('button[onclick="borSend()"]'); await wait(900);
  await signIn('meera@demo.in', '471920'); await home(); expect('listed as waiting', (await main()).includes('Waiting to be posted')); await open(); await p.click('button[onclick^="borPost("]'); await wait(900); expect('paid: owed 5,52,690', (await main()).includes('₹5,52,690'));
  await home(); await p.click('.chips button:has-text("Instalments due")'); await wait(); expect('instalments due', (await main()).includes('Machine loan')); expect('they fit a phone', await fits());
  await p.click('.chips button:has-text("Interest")'); await wait(); await p.fill('#bi_to', ymd(monthEnd)); await p.dispatchEvent('#bi_to', 'change'); await wait(); expect('interest not booked', (await p.locator('button[onclick="borBook()"]').count()) === 1); await shot('4-interest');
  await signIn('biju@demo.in', '582930'); await home(); await p.click('.chips button:has-text("Interest")'); await wait(); await p.fill('#bi_to', ymd(monthEnd)); await p.dispatchEvent('#bi_to', 'change'); await wait(); await p.click('button[onclick="borBook()"]'); await wait(900);
  await signIn('meera@demo.in', '471920'); await home(); await p.click('button[onclick="borPostAll()"]'); await wait(900); expect('interest posted', Store.find('fin.borrowing_txn', t => t.kind === 'interest' && t.status === 'posted').length === 1);
  await open(); await p.click('button[onclick="borUndo()"]'); await wait(900); expect('undone with a reason', Store.find('fin.borrowing_txn', t => t.kind === 'interest' && t.status === 'cancelled' && t.cancel_reason === 'Seen').length === 1);
  await signIn('biju@demo.in', '582930'); await home(); await p.click('main button:has-text("Add a loan")'); await wait(); await p.check('#bf2_op'); await wait(400); expect('a loan already had', (await main()).includes('Owed on that day')); await p.selectOption('#bf2_method', 'on_demand'); await wait(400); expect('on demand: no instalments', !(await main()).includes('Number of instalments') && !(await main()).includes('Instalments left')); expect('that fits a phone', await fits()); await shot('5-opening');
  ok(api('user.language', { lang: 'ml' }, acct), 'ml'); await signIn('biju@demo.in', '582930'); await open(); expect('Malayalam', (await main()).includes('തവണ അടയ്ക്കുക') && (await main()).includes('ഇപ്പോൾ ബാക്കി')); expect('fits a phone in Malayalam', await fits()); await shot('6-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
})();
