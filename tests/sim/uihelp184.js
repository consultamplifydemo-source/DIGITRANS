// Drop 18.4 on screen, phone width, Malayalam: an accountant finds the accounts questions in How do I…; the on-hold question
// opens Supplier bills at its what-if, marked; Vouchers says why its buttons are missing; nothing overflows.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = ok(api('users.save', { name: 'Anu Accounts', login: 'anu184u@demo.in', roles: ['ACCOUNTANT'] }, dt), 'u').tempPin;
  const st = signInAs('anu184u@demo.in', pin, '583920'); ok(api('user.language', { lang: 'ml' }, st), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page184.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'anu184u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  await p.evaluate(() => helpOpen()); await wait(900);
  await p.evaluate(() => helpGo('topics')); await wait(500);
  let t = await p.textContent('#hbody');
  expect('How do I… lists the accounts questions in Malayalam', t.indexOf('ഉപഭോക്താവ് പണം നൽകി: എങ്ങനെ രേഖപ്പെടുത്താം?') >= 0 && t.indexOf('GST റിട്ടേണുകൾ എങ്ങനെ തയ്യാറാക്കാം?') >= 0, t.slice(0, 300));
  await p.evaluate(() => helpSearchIn('ബാങ്ക്')); await wait(700);
  t = await p.textContent('#hbody');
  expect('search finds the bank statement question', t.indexOf('ബാങ്ക് സ്റ്റേറ്റ്മെന്റ് നമ്മുടെ കണക്കുകളുമായി എങ്ങനെ ഒത്തുനോക്കാം?') >= 0, t.slice(0, 300));
  await p.evaluate(() => helpHow('h_bill_hold')); await wait(1200);
  const at = await p.evaluate(() => { const e = document.querySelector('.hat'); return e ? { id: e.id, open: e.open } : null; });
  expect('it opens Supplier bills at the on-hold entry, open and marked', !!at && at.id === 'hi0' && at.open, at);
  await p.screenshot({ path: path.join(OUT, 'a184-1-bill.png') });
  await p.evaluate(() => helpGo('topic', { topic: 'vouchers' })); await wait(1200);
  t = await p.textContent('#hbody');
  expect('Vouchers says why its buttons are missing, in Malayalam', t.indexOf('പോസ്റ്റ് ചെയ്യാൻ അനുമതിയുള്ള മറ്റൊരാൾക്ക്') >= 0, t.slice(-300));
  await p.screenshot({ path: path.join(OUT, 'a184-2-vouchers.png') });
  expect('fits a phone throughout', await fits());
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
