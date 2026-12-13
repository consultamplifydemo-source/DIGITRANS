// Drop 12.1 in the real page, on a phone: missing months worked out, the cards, a closer look by ledger, a kept view, Malayalam.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const owner = user('Thomas Owner', 'thomas@demo.in', ['OWNER'], '693041'), acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930'), bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
  const v = ok(api('vouchers.save', { kind: 'payment', voucher_date: new Date().toISOString().slice(0, 10), narration: 'Rent', bank_account_id: bank.id, lines: [{ ledger_id: Store.find('mdm.ledger', l => String(l.code) === '5530')[0].id, amount: 5000 }] }, acct), 'v'); ok(api('vouchers.post', { id: v.id, version: v.version }, owner), 'p');
  const b = await chromium.launch(), results = [], errors = [], expect = (n, c) => results.push((c ? 'PASS ' : 'FAIL ') + n), finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page121.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 900) => p.waitForTimeout(ms), fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), main = () => p.innerText('main'), shot = n => p.screenshot({ path: path.join(OUT, 'a121-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  await signIn('thomas@demo.in', '693041'); await p.evaluate(n => { const t = S.me.tiles.find(x => I(x.a).caption.indexOf(n) >= 0); if (t && t.g && t.g !== 'top') go('group', false, t.g); }, 'Management reports'); await p.waitForTimeout(800); expect('the tile', (await main()).includes('Management reports')); await p.evaluate(() => go('mis')); await wait(); expect('months are missing', (await main()).includes('Months not worked out yet: 12')); await p.click('button[onclick="miBuild()"]'); await wait(6000);   // Drop 25.1: Home shows departments; the tile is on its department page
  expect('worked out', !(await main()).includes('Months not worked out yet: 12') && (await main()).includes('₹5,000')); expect('the cards fit a phone', await fits()); await shot('1-home');
  await p.click('button.card:has-text("Expenses")'); await wait(); await p.selectOption('#ml_s', 'ledger'); await wait(); expect('by ledger', (await main()).includes('General expenses')); expect('a closer look fits a phone', await fits()); await shot('2-look');
  await p.click('button[onclick="miKeepOpen()"]'); await wait(400); expect('Save is grey before a name', await p.isDisabled('button[onclick="saveMiView()"]')); await p.fill('#mk_n', 'Costs'); await p.click('button[onclick="saveMiView()"]'); await wait(); await p.click('.chips button:has-text("Saved")'); await wait(); expect('kept', (await main()).includes('Costs')); await p.click('main button:has-text("Costs")'); await wait(); expect('opened again', (await main()).includes('General expenses'));
  ok(api('user.language', { lang: 'ml' }, owner), 'ml'); await signIn('thomas@demo.in', '693041'); await p.evaluate(() => { S.mi = null; go('mis'); }); await wait(); expect('Malayalam', (await main()).includes('ചെലവുകൾ')); expect('fits a phone in Malayalam', await fits());
  await b.close(); finish(); console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
})();
