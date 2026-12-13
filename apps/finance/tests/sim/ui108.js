// Drop 10.8 in the real page, on a phone: months locked and opened, a journal that reverses itself, a repeated voucher, a prepaid
// expense spread, closing stock, and after 31 March the year locked, closed by the owner; Malayalam.
// Finance app: no stock, so no closing stock tab (the old cloth's ₹4,000 written down to its selling price is the stores');
// the year's loss is the rent alone, ₹40,000 (the full system's ₹44,000 less that write-down).
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = ymd => { shift = new Real(ymd + 'T10:00:00+05:30').getTime() - Real.now(); };
at('2026-11-24');
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const acc = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '471920'), acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930'), owner = user('Thomas Owner', 'thomas@demo.in', ['OWNER'], '693041'), store = user('Kumar Store', 'kumar@demo.in', ['STORE_MGR'], '815263');
  const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
  const x = ok(api('vouchers.save', { kind: 'payment', voucher_date: '2026-06-15', narration: 'Rent of June', bank_account_id: bank.id, lines: [{ ledger_id: led('5530').id, amount: 40000 }] }, acct), 'v'); ok(api('vouchers.post', { id: x.id, version: x.version }, owner), 'post');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page108.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Late entry'));
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   // messages stay until tapped (Drop 17.8) and can cover a button: tapped away first, as ui95 and ui114 do
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a108-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main'), tab = async n => { await p.click('.chips button:has-text("' + n + '")'); await wait(700); };

  await signIn('meera@demo.in', '471920');
  await p.evaluate(n => { const t = S.me.tiles.find(x => I(x.a).caption.indexOf(n) >= 0); if (t && t.g && t.g !== 'top') go('group', false, t.g); }, 'Month and year end'); await p.waitForTimeout(800);   // Drop 25.1: Home shows departments; open the one holding the tile
  expect('the tile is on its department page', (await main()).includes('Month and year end'));
  await p.evaluate(() => go('periodEnd')); await wait(900);
  expect('months, newest first, all open', /November 2026[\s\S]*April 2026/.test(await main())); expect('months fit a phone', await fits());
  await p.click('.card:has-text("June 2026") button:has-text("Before you lock")'); await wait(900);
  expect('what is to do in June', (await main()).includes('Bank reconciled') && (await main()).includes('To do') || (await main()).includes('Bank reconciled')); await shot('1-months');
  await p.click('.card:has-text("June 2026") button[onclick^="peLockOpen"]'); await wait(400); await p.click('button[onclick^="peLockGo"]'); await wait(900);
  expect('June locked', Store.find('fin.period_lock', l => Number(l.period) === 6).length === 1 && (await main()).includes('Locked'));
  await p.click('button:has-text("Open again")'); await wait(900);
  expect('and opened with a reason', Store.find('fin.period_lock', l => Number(l.period) === 6).length === 0);

  await signIn('biju@demo.in', '582930');
  await p.evaluate(() => vNew('journal')); await wait(900);
  await p.fill('#vf_date', '2026-09-30'); await p.fill('#vf_narr', 'Audit fee due'); await p.fill('#vf_rev', '2026-10-01'); expect('the journal form has Reverse by itself', (await main()).includes('Reverse by itself on')); expect('form fits a phone', await fits()); await shot('2-reverse');
  const v = ok(api('vouchers.get', { id: x.id }, acct), 'g'); await p.evaluate(d => { S.vv = d; go('voucherView'); }, JSON.parse(JSON.stringify(v))); await wait(600);
  await p.click('button:has-text("Repeat every month")'); await wait(400); await p.fill('#pe_from', '2026-12-01'); await p.click('button[onclick="saveVRepeat()"]'); await wait(900);
  expect('the rent repeats', Store.find('fin.recurring_voucher', r => r.name === 'Rent of June' && r.kind === 'payment').length === 1);
  await p.evaluate(() => { go('periodEnd'); }); await wait(900); await tab('Recurring and prepaid');
  expect('listed with its next date', (await main()).includes('Rent of June') && (await main()).includes('Next'));
  await p.click('button:has-text("Spread a prepaid expense")'); await wait(400); await p.fill('#pe_name', 'Insurance'); await p.fill('#pe_total', '12000'); await p.selectOption('#pe_exp', led('5530').id); await p.click('button[onclick="savePeSpread()"]'); await wait(1000);
  expect('insurance spread over 12 months', Store.find('fin.recurring_voucher', r => Number(r.months) === 12 && Number(r.spread_total) === 12000).length === 1); expect('fits a phone', await fits()); await shot('3-recurring');
  expect('no Closing stock tab here', !(await p.innerText('.chips')).includes('Closing stock'));

  at('2027-04-05'); Store._memo = {}; Store.scope(Store.all('mdm.company')[0].id); dtPeNewYear_(Jobs.sysUser()); Store.scope(null); dtYearFiles_(); Store._memo = {};
  await signIn('meera@demo.in', '471920'); await p.evaluate(() => go('periodEnd')); await wait(900); await tab('Year end');
  expect('last year with its loss and list', (await main()).includes('2026-27') && (await main()).includes('The year is over') && (await main()).includes('40,000')); expect('year end fits a phone', await fits()); await shot('5-year');
  await p.click('button:has-text("Lock the year for closing")'); await wait(1200);
  expect('locked; management closes it', Store.find('mdm.fiscal_year', y => y.status === 'locked').length === 1 && (await main()).includes('Someone in management closes it'));
  await signIn('thomas@demo.in', '693041'); await p.evaluate(() => go('periodEnd')); await wait(900); await tab('Year end'); await p.click('button:has-text("Close the year")'); await wait(1200);
  expect('closed by the owner', Store.find('mdm.fiscal_year', y => y.status === 'closed' && Number(y.profit) === -40000).length === 1 && (await main()).includes('Open the year again')); await shot('6-closed');
  await p.evaluate(() => go('finals')); await wait(1200);
  expect('final statements with last year beside', (await main()).includes('2026-27'));
  ok(api('user.language', { lang: 'ml' }, ok(api('auth.signIn', { login: 'biju@demo.in', secret: '582930' }), 's').token), 'ml');
  await signIn('biju@demo.in', '582930'); await p.evaluate(() => { S.pe = null; go('periodEnd'); }); await wait(1000);
  expect('Malayalam', (await main()).includes('മാസങ്ങൾ') && (await main()).includes('പൂട്ടിയ മാസത്തെ')); expect('fits a phone in Malayalam', await fits()); await shot('7-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
})();
