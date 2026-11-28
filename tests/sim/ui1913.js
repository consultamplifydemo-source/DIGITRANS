// Drop 19.13 on screen, phone width, Hindi: the Chart of accounts shows Bank and cash accounts; Add a bank account opens the form; a
// cash credit account with a ₹1,00,000 limit is saved and listed with its limit and what is available.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const acc = signInAs('meera1913u@demo.in', ok(api('users.save', { name: 'Meera', login: 'meera1913u@demo.in', roles: ['ACC_MGR'] }, dt), 'u').tempPin, '583920');
  ok(api('user.language', { lang: 'hi' }, acc), 'hi');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1913.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'meera1913u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(() => go('coa')); await wait(1500);
  let t = await p.textContent('#app');
  expect('the Chart of accounts shows Bank and cash accounts, in Hindi', t.indexOf('बैंक और नकद खाते') >= 0 && t.indexOf('बैंक खाता जोड़ें') >= 0, t.slice(0, 200));
  await p.evaluate(() => bankForm('')); await wait(500);
  await p.fill('#bk_name', 'SBI cash credit'); await p.selectOption('#bk_kind', 'cash_credit'); await p.evaluate(() => bankKind()); await wait(200);
  expect('picking cash credit shows the limit box', !(await p.$eval('#bk_limbox', e => e.hidden)));
  await p.fill('#bk_bank', 'State Bank of India'); await p.fill('#bk_acc', '30123456789'); await p.fill('#bk_acc2', '30123456789'); await p.fill('#bk_ifsc', 'SBIN0001234'); await p.fill('#bk_lim', '100000');
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1913-1-form.png'), fullPage: true });
  await p.evaluate(() => bankSave()); await wait(1500);
  t = await p.textContent('#app');
  expect('listed with its limit ₹1,00,000 and ₹1,00,000 available, ending 6789', t.indexOf('SBI cash credit') >= 0 && /1,00,000/.test(t) && t.indexOf('6789') >= 0, t.slice(0, 400));
  await p.screenshot({ path: path.join(OUT, 'a1913-2-list.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
