// Drop 18.3 on screen, phone width, Hindi: a sales executive finds the sales questions in How do I…; the credit-hold question
// opens Customer orders at its what-if, marked; Credit notes says why its buttons are missing; questions of modules that are off (tickets) are not offered.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = ok(api('users.save', { name: 'Sana Sales', login: 'sana183u@demo.in', roles: ['SALES_EXEC'] }, dt), 'u').tempPin;
  const st = signInAs('sana183u@demo.in', pin, '583920'); ok(api('user.language', { lang: 'hi' }, st), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page183.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'sana183u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  await p.evaluate(() => helpOpen()); await wait(900);
  await p.evaluate(() => helpGo('topics')); await wait(500);
  let t = await p.textContent('#hbody');
  expect('How do I… lists the sales questions in Hindi', t.indexOf('ग्राहक का ऑर्डर कैसे लूँ?') >= 0 && t.indexOf('मेरा ऑर्डर क्रेडिट होल्ड पर क्यों है?') >= 0, t.slice(0, 300));
  await p.evaluate(() => helpSearchIn('कोटेशन')); await wait(700);
  t = await p.textContent('#hbody');
  expect('search finds the quotation question', t.indexOf('कोटेशन कैसे भेजूँ?') >= 0 && t.indexOf('ग्राहक की शिकायत है') < 0, t.slice(0, 300));
  await p.evaluate(() => helpHow('h_credit_hold')); await wait(1200);
  const at = await p.evaluate(() => { const e = document.querySelector('.hat'); return e ? { id: e.id, open: e.open, text: e.textContent.slice(0, 120) } : null; });
  expect('it opens Customer orders at the credit-hold entry, open and marked', !!at && at.id === 'hi1' && at.open, at);
  await p.screenshot({ path: path.join(OUT, 'a183-1-order.png') });
  await p.evaluate(() => helpGo('topic', { topic: 'credit_notes' })); await wait(1200);
  t = await p.textContent('#hbody');
  expect('Credit notes says why its buttons are missing, in Hindi', t.indexOf('पोस्ट करें ड्राफ़्ट पर') >= 0, t.slice(-300));
  await p.screenshot({ path: path.join(OUT, 'a183-2-credit.png') });
  expect('fits a phone throughout', await fits());
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
