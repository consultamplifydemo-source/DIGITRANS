// Drop 11.3 in the real page, on a phone: a deposit entered, approved, bought, its interest booked; a fund with units, price and sale;
// gains; a loan given with TDS and a write-off; Malayalam.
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
  const now = new Date(), early = new Date(now.getFullYear(), now.getMonth() - 2, 1), monthEnd = new Date(now.getFullYear(), now.getMonth(), 0), mat = new Date(now.getFullYear() + 1, now.getMonth(), 15);
  const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0], R = n => Store.find('fin.investment', x => x.name === n)[0];
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page113.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Seen'));
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   // messages stay until tapped (Drop 17.8) and can cover a button: tapped away first, as ui95 and ui114 do
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 700) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a113-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait();
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main'), home = async pg => { await p.evaluate(x => { S.iv = null; S.bor = null; go(x); }, pg || 'investments'); await wait(900); }, open = async n => { await home(); await p.click('main button:has-text("' + n + '") >> nth=-1'); await wait(900); };
  const asBiju = () => signIn('biju@demo.in', '582930'), asMeera = () => signIn('meera@demo.in', '471920');

  await asBiju(); await p.evaluate(n => { const t = S.me.tiles.find(x => I(x.a).caption.indexOf(n) >= 0); if (t && t.g && t.g !== 'top') go('group', false, t.g); }, 'Investments'); await p.waitForTimeout(800); expect('the tile', (await main()).includes('Investments')); await home(); expect('nothing yet', (await main()).includes('Nothing yet'));   // Drop 25.1: Home shows departments; the tile is on its department page
  await p.click('main button:has-text("Add an investment")'); await wait(); expect('Save is grey before anything', await p.isDisabled('button[onclick="saveIv()"]'));
  await p.fill('#ix_name', 'SBI deposit'); await p.fill('#ix_issuer', 'SBI'); await p.fill('#ix_rate', '8'); await p.selectOption('#ix_payout', 'quarterly'); await wait(300); expect('what was typed stays', await p.inputValue('#ix_name') === 'SBI deposit'); await p.fill('#ix_maturity', ymd(mat)); await p.selectOption('#ix_bankAccountId', bank.id);
  expect('the form fits a phone', await fits()); await shot('1-form'); await p.click('button[onclick="saveIv()"]'); await wait(900); expect('a draft its maker cannot approve', R('SBI deposit').status === 'draft' && (await p.locator('button[onclick="ivApprove()"]').count()) === 0);
  await signIn('thomas@demo.in', '693041'); await open('SBI deposit'); await p.click('button[onclick="ivApprove()"]'); await wait(900); expect('approved', R('SBI deposit').status === 'approved');
  await asBiju(); await open('SBI deposit'); await p.click('main button:has-text("Buy")'); await wait(400); await p.fill('#ie_d', ymd(early)); await p.fill('#ie_a', '100000'); await p.fill('#ie_r', 'R1'); await shot('2-buy'); await p.click('button[onclick="sendIv()"]'); await wait(900); expect('waits for someone else', (await main()).includes('Draft') && (await p.locator('button[onclick^="ivPost("]').count()) === 0);
  await asMeera(); await open('SBI deposit'); await p.click('button[onclick^="ivPost("]'); await wait(900); expect('bought', R('SBI deposit').status === 'active' && (await main()).includes('₹1,00,000')); expect('it fits a phone', await fits()); await shot('3-deposit');
  await home(); await p.click('.chips button:has-text("Interest")'); await wait(); await p.fill('#ii_to', ymd(monthEnd)); await p.dispatchEvent('#ii_to', 'change'); await wait(); expect('interest to book', (await p.locator('button[onclick="ivBook()"]').count()) === 1); await p.click('button[onclick="ivBook()"]'); await wait(900);
  await signIn('thomas@demo.in', '693041'); await home(); await p.click('button[onclick="ivPostAll()"]'); await wait(900); expect('interest posted by someone else', Store.find('fin.investment_txn', t => t.kind === 'interest' && t.status === 'posted').length === 1);
  // a fund through the api, its price and sale on the page
  let f = ok(api('inv.save', { name: 'Bluechip', kind: 'mutual_fund', issuer: 'AMC', isCurrent: true, bankAccountId: bank.id }, acct), 'f'); f = ok(api('inv.approve', { id: f.id, version: f.version }, owner), 'a'); f = ok(api('inv.txnSave', { invId: f.id, kind: 'buy', date: ymd(early), units: 1000, amount: 100000, reference: 'R' }, acct), 'b'); ok(api('inv.txnPost', { id: f.txns[0].id, version: f.txns[0].version }, acc), 'p');
  await asBiju(); await open('Bluechip'); await p.click('main button:has-text("Market price")'); await wait(400); await p.fill('#ie_p', '90'); await p.click('button[onclick="sendIv()"]'); await wait(900);
  await asMeera(); await open('Bluechip'); await p.click('button[onclick^="ivPost("]'); await wait(900); expect('the fall is booked', (await main()).includes('₹10,000')); await shot('4-fund');
  await asBiju(); await open('Bluechip'); await p.click('main button:has-text("Sell or redeem")'); await wait(400); expect('all units offered', await p.inputValue('#ie_u') === '1000'); await p.fill('#ie_u', '400'); await p.fill('#ie_a', '52000'); await p.fill('#ie_r', 'R2'); await p.click('button[onclick="sendIv()"]'); await wait(900);
  await asMeera(); await open('Bluechip'); await p.click('button[onclick^="ivPost("]'); await wait(900); expect('sold with a gain of 12,000', (await main()).includes('₹12,000')); expect('the fund fits a phone', await fits());
  await home(); await p.click('.chips button:has-text("Gains")'); await wait(); expect('gains', (await main()).includes('Bluechip') && (await main()).includes('Short-term')); expect('gains fit a phone', await fits()); await shot('5-gains');
  // a loan given
  await asBiju(); await home('borrowings'); await p.click('.chips button:has-text("Given")'); await wait(); expect('loans given', (await main()).includes('Owed to us')); await p.click('main button:has-text("Add a loan")'); await wait(); expect('the borrower', (await main()).includes('Borrower'));
  await p.fill('#bf2_name', 'Sister loan'); await p.fill('#bf2_lender', 'Sister Traders'); await p.fill('#bf2_amount', '200000'); await p.fill('#bf2_rate', '12'); await p.selectOption('#bf2_method', 'on_demand'); await wait(400); await p.selectOption('#bf2_bankAccountId', bank.id); await p.click('button[onclick="saveBor()"]'); await wait(900);
  const l = Store.find('fin.borrowing', x => x.name === 'Sister loan')[0]; expect('kept as given', !!l && l.side === 'given');
  await signIn('thomas@demo.in', '693041'); await p.evaluate(id => borOpen(id), l.id); await wait(900); await p.click('button[onclick="borApprove()"]'); await wait(900);
  await asBiju(); await p.evaluate(id => borOpen(id), l.id); await wait(900); await p.click('main button:has-text("Loan given out")'); await wait(900); await p.fill('#be_d', ymd(early)); await p.fill('#be_r', 'G1'); await p.click('button[onclick="borSend()"]'); await wait(900);
  await asMeera(); await p.evaluate(id => borOpen(id), l.id); await wait(900); await p.click('button[onclick^="borPost("]'); await wait(900); expect('given: owed to us', (await main()).includes('₹2,00,000') && (await main()).includes('Owed to us')); expect('it fits a phone', await fits()); await shot('6-given');
  await asBiju(); await p.evaluate(id => borOpen(id), l.id); await wait(900); await p.click('main button:has-text("Instalment received")'); await wait(900); expect('TDS kept back is asked', await p.isVisible('#be_k2')); await p.evaluate(() => closeModal());
  await p.click('main button:has-text("Write off")'); await wait(500); await p.fill('#be_p', '50000'); await p.fill('#be_o', 'Settled'); await p.click('button[onclick="borSend()"]'); await wait(900); expect('a write-off waits to be posted', Store.find('fin.borrowing_txn', t => t.kind === 'write_off' && t.status === 'draft').length === 1);
  ok(api('user.language', { lang: 'ml' }, acct), 'ml'); await asBiju(); await open('Bluechip'); expect('Malayalam', (await main()).includes('യൂണിറ്റുകൾ') && (await main()).includes('വിൽക്കുക')); expect('fits a phone in Malayalam', await fits()); await shot('7-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
})();
