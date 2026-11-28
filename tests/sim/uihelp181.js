// Drop 18.1 on screen, phone width, Malayalam: Help opens with How do I…; search finds the not-in-the-list question; it opens Ask to
// buy at the entry that says why the button is missing, translated and marked; a topic opened cold shows its steps; nothing overflows.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = ok(api('users.save', { name: 'Sunil Store', login: 'sunil181u@demo.in', roles: ['STOREKEEPER'] }, dt), 'u').tempPin;
  const st = signInAs('sunil181u@demo.in', pin, '583920'); ok(api('user.language', { lang: 'ml' }, st), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page181.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'sunil181u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  await p.evaluate(() => helpOpen()); await wait(900);
  await p.evaluate(() => helpGo('topics')); await wait(500);
  let t = await p.textContent('#hbody');
  expect('Help opens with How do I… in Malayalam', t.indexOf('എങ്ങനെ…') >= 0 && t.indexOf('എനിക്ക് ഇനം പട്ടികയിൽ ഇല്ലാത്ത ഒന്ന് വേണം') >= 0, t.slice(0, 200));
  expect('…and fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a181-1-howto.png') });
  await p.fill('#hq', 'പട്ടികയിൽ'); await p.evaluate(() => helpSearchIn('പട്ടികയിൽ')); await wait(700);
  t = await p.textContent('#hbody');
  expect('search finds the not-in-the-list question first', /എങ്ങനെ…[\s\S]*എനിക്ക് ഇനം പട്ടികയിൽ ഇല്ലാത്ത ഒന്ന് വേണം/.test(t), t.slice(0, 200));
  await p.evaluate(() => helpHow('h_not_in_list')); await wait(1200);
  const at = await p.evaluate(() => { const e = document.querySelector('.hat'); return e ? { open: e.open, text: e.textContent } : null; });
  expect('it opens Ask to buy at the entry saying why "Not in the list" is missing, open and marked, in Malayalam', at && at.open && at.text.indexOf('"പട്ടികയിൽ ഇല്ല" കാണുന്നില്ല') >= 0 && at.text.indexOf('വകുപ്പ് മേധാവി') >= 0, at);
  await p.screenshot({ path: path.join(OUT, 'a181-2-missing.png') });
  await p.evaluate(() => { HELP.body = {}; helpGo('topic', { topic: 'issue' }); }); await wait(1200);
  const steps = await p.evaluate(() => document.querySelectorAll('#hbody .hsteps li').length);
  expect('a topic opened cold loads and shows its steps', steps >= 4, steps);
  expect('fits a phone throughout', await fits());
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
