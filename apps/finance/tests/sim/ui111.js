// Drop 11.1 in the real page, on a phone: a cost centre, a budget filled and approved, budget and actual, a voucher and an expense bill
// over the budget (warned; refused, asked, allowed), Malayalam.
const { signInAs, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930'), owner = user('Thomas Owner', 'thomas@demo.in', ['OWNER'], '693041'), acc = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '815263');   // Finance app: the Accounts Manager in place of production's requester
  if (!api('bud.home', {}, acct).ok) ok(api('modules.apply', { changes: [{ code: 'X7', on: true }] }, dt), 'X7');
  const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], cash = Store.find('mdm.bank_account', b => b.account_kind === 'cash')[0], today = new Date().toISOString().slice(0, 10);
  const pay = n => ok(api('vouchers.save', { kind: 'payment', voucher_date: today, narration: 'Repairs', bank_account_id: cash.id, lines: [{ ledger_id: led('5530').id, amount: n }] }, acct), 'v');
  const p0 = pay(400); ok(api('vouchers.post', { id: p0.id, version: p0.version }, owner), 'post');
  const g18 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id;

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page111.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Seen'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a111-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main'), tab = async n => { await p.click('.chips button:has-text("' + n + '")'); await wait(700); };

  await signIn('biju@demo.in', '582930'); await p.evaluate(n => { const t = S.me.tiles.find(x => I(x.a).caption.indexOf(n) >= 0); if (t && t.g && t.g !== 'top') go('group', false, t.g); }, 'Budgets'); await p.waitForTimeout(800); expect('the tile', (await main()).includes('Budgets'));   // Drop 25.1: Home shows departments; the tile is on its department page
  await p.evaluate(() => go('budgets')); await wait(900);
  expect('no budget yet', (await main()).includes('No approved budget')); expect('budget and actual fits a phone', await fits());
  await tab('Cost centres'); await p.click('button:has-text("Add a cost centre")'); await wait(400); await p.fill('#cc_n', 'Press shop'); await p.selectOption('#cc_d', 'D5'); await p.check('#cc_def'); await p.click('button[onclick="saveCc()"]'); await wait(900);
  expect('a cost centre added', Store.find('mdm.cost_centre', c => c.name === 'Press shop' && c.department_code === 'D5').length === 1 && (await main()).includes('Press shop'));
  await tab('Budgets'); await p.click('main button:has-text("New budget")'); await wait(400); await p.click('.sheet button:has-text("New budget") >> nth=-1'); await wait(900);
  expect('Save is grey before anything', await p.isDisabled('button[onclick="saveBud()"]'));
  await p.selectOption('#bf_add', led('5530').id); await wait(300); await p.fill('#bl_y0', '1000'); await p.press('#bl_y0', 'Tab'); await wait(300);
  await p.click('button:has-text("Month by month")'); await wait(300);
  expect('spread over twelve months, the rest in the last', await p.inputValue('#bl_0_0') === '83' && await p.inputValue('#bl_0_11') === '87');
  await p.evaluate(() => budFill([['Code', 'Ledger'], [S.bud.d.ledgers.filter(l => l.code === '5300' || l.name.match(/Purchase|consum/i))[0].code, '', '1000', '1,000', '', '', '', '', '', '', '', '', '', '']])); await wait(300);
  expect('filled from Excel rows', await p.evaluate(() => S.bf.lines.length === 2 && budSum(S.bf.lines[1]) === 2000)); expect('the form fits a phone', await fits()); await shot('1-form');
  await p.evaluate(() => { S.bf.lines.splice(1, 1); drawBudLines(); }); await p.fill('#bf_n', 'Company plan'); await p.click('button[onclick="saveBud()"]'); await wait(900);
  expect('saved as a draft', (await main()).includes('₹1,000') && Store.find('fin.budget', x => x.status === 'draft').length === 1); expect('the budget fits a phone', await fits());
  await p.click('button:has-text("Send for approval")'); await wait(900); expect('waiting', (await main()).includes('Waiting for approval') && !(await main()).includes('Send for approval'));
  await signIn('thomas@demo.in', '693041'); await p.evaluate(id => { S.bud = null; go('budgets'); }); await wait(900); await tab('Budgets'); await p.click('main button:has-text("Company plan")'); await wait(700);
  await p.click('button[onclick="budDecide(\'approve\')"]'); await wait(900); expect('approved by the owner', Store.find('fin.budget', x => x.status === 'approved').length === 1); await shot('2-approved');
  await p.evaluate(() => { S.bud.tab = 'actual'; go('budgets'); }); await wait(900);
  expect('budget and actual', (await main()).includes('₹400') && (await main()).includes('General expenses')); expect('it fits a phone', await fits()); await shot('3-actual');
  await p.click('tr:has-text("General expenses")'); await wait(400); expect('the months of a ledger', (await p.innerText('.sheet')).includes('₹83')); await p.evaluate(() => closeModal());
  // a voucher over: warned
  const v1 = pay(700); await p.evaluate(id => vOpen(id), v1.id); await wait(800); await p.click('main button[onclick^="vPost("]'); await wait(800);
  expect('the voucher is over by 100', (await p.innerText('.sheet')).includes('Over by') && (await p.innerText('.sheet')).includes('₹100')); await shot('4-over');
  await p.click('.sheet button:has-text("Go ahead")'); await wait(900); expect('posted after the warning', Store.get('fin.voucher', v1.id).status === 'posted');
  // an expense bill over: refused, asked, allowed (Finance app: the full system asks through a purchase request for the servicing;
  // here the same ₹5,000 is an expense bill to the cost centre, and the Accounts Manager posting it is refused and asks)
  const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === 'budget.check'); ok(api('settings.save', { key: 'budget.check', version: s.version, value: 'block' }, dt), 'block');
  const exp = led('5320').id, cc = Store.find('mdm.cost_centre', c => true)[0].id;
  let x = ok(api('bud.save', { year: ok(api('bud.home', {}, acct), 'h').year, ccId: cc, lines: [{ ledgerId: exp, months: Array(12).fill(100) }] }, acct), 'b2'); x = ok(api('bud.submit', { id: x.id, version: x.version }, acct), 's'); ok(api('bud.decide', { id: x.id, version: x.version, decision: 'approve' }, owner), 'd');
  const vend = ok(api('parties.save', party({ name: 'Fixit Services', gstin: '32ABCDE1234F1Z5', phone: '9847012345', customer: false, vendor: true }), acct), 'vend').party;
  const eb = ok(api('vouchers.save', { kind: 'expense_bill', voucher_date: today, narration: 'Servicing', party_id: vend.id, vendor_bill_no: 'FX/1', vendor_bill_date: today, lines: [{ ledger_id: exp, amount: 5000, tax_code_id: g18, cost_centre_id: cc }] }, acct), 'eb');
  await signIn('meera@demo.in', '815263'); await p.evaluate(id => vOpen(id), eb.id); await wait(800); await p.click('main button[onclick^="vPost("]'); await wait(800);
  expect('the bill is refused and may be asked', (await p.innerText('.sheet')).includes('Ask for it to be allowed') && !(await p.innerText('.sheet')).includes('Go ahead'));
  await p.fill('#bud_why', 'Press is down'); await p.click('.sheet button:has-text("Ask for it")'); await wait(1000);
  expect('asked, kept as a draft', Store.find('fin.budget_exception', e => e.status === 'asked').length === 1 && Store.get('fin.voucher', eb.id).status === 'draft');
  await signIn('thomas@demo.in', '693041'); await p.evaluate(() => { S.bud = null; go('budgets'); }); await wait(900); await tab('Over budget'); expect('the owner sees why', (await main()).includes('Press is down')); expect('over budget fits a phone', await fits()); await shot('5-allow');
  await p.click('main button:has-text("Allow")'); await wait(900); expect('allowed', Store.find('fin.budget_exception', e => e.status === 'allowed').length === 1);
  ok(api('user.language', { lang: 'ml' }, acct), 'ml'); await signIn('biju@demo.in', '582930'); await p.evaluate(() => { S.bud = null; go('budgets'); }); await wait(900);
  expect('Malayalam', (await main()).includes('ബജറ്റും യഥാർത്ഥവും')); expect('fits a phone in Malayalam', await fits()); await shot('6-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
})();
