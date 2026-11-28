// Drop 18.6 on screen, phone width, Malayalam: an accountant finds the masters and everyday questions in How do I…; the GST rate
// question opens GST rates at its step, marked; the item form's missing boxes are explained; nothing overflows.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = ok(api('users.save', { name: 'Anu Accounts', login: 'anu186u@demo.in', roles: ['ACCOUNTANT'] }, dt), 'u').tempPin;
  const st = signInAs('anu186u@demo.in', pin, '583920'); ok(api('user.language', { lang: 'ml' }, st), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page186.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'anu186u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  await p.evaluate(() => helpOpen()); await wait(900);
  await p.evaluate(() => helpGo('topics')); await wait(500);
  let t = await p.textContent('#hbody');
  expect('How do I… lists the masters and everyday questions in Malayalam', t.indexOf('പുതിയ ഉപഭോക്താവിനെയോ വെണ്ടറെയോ എങ്ങനെ ചേർക്കാം?') >= 0 && t.indexOf('എന്റെ PIN മറന്നുപോയി') >= 0, t.slice(0, 300));
  await p.evaluate(() => helpSearchIn('PDF')); await wait(700);
  t = await p.textContent('#hbody');
  expect('search finds the PDF question', t.indexOf('ബില്ലോ ഓർഡറോ PDF ആയി എങ്ങനെ അയയ്ക്കാം?') >= 0, t.slice(0, 300));
  await p.evaluate(() => helpHow('h_gst_rate')); await wait(1200);
  const at = await p.evaluate(() => { const e = document.querySelector('.hat'); return e ? e.id : null; });
  expect('it opens GST rates at its step, marked', at === 'hs1', at);
  await p.screenshot({ path: path.join(OUT, 'a186-1-hsn.png') });
  await p.evaluate(() => helpGo('topic', { topic: 'item' })); await wait(1200);
  t = await p.textContent('#hbody');
  expect('Items says why boxes are missing, in Malayalam', t.indexOf('ചില ബോക്സുകൾ കാണുന്നില്ല അല്ലെങ്കിൽ മങ്ങിയിരിക്കുന്നു') >= 0, t.slice(-300));
  await p.screenshot({ path: path.join(OUT, 'a186-2-item.png') });
  expect('fits a phone throughout', await fits());
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
