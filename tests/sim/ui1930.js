// Drop 19.30 on screen, phone width: the same message twice is one message marked ×2 at the top, not two; a different one is its own.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  signInAs('kumar1930u@demo.in', ok(api('users.save', { name: 'Kumar', login: 'kumar1930u@demo.in', roles: ['STORE_MGR'] }, dt), 'u').tempPin, '583920');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1930.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'kumar1930u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(() => { [].slice.call(document.querySelectorAll('#toasts .toast')).forEach(function (x) { x.remove(); }); toast('No camera here: type the code', 'error'); toast('Saved'); toast('No camera here: type the code', 'error'); });
  const n = await p.evaluate(() => [].map.call(document.querySelectorAll('#toasts .toast'), function (x) { return x.innerText.replace(/s+/g, ' '); }));
  expect('two messages, not three: the repeated one once, marked ×2, on top', n.length === 2 && /No camera here/.test(n[0]) && /×2/.test(n[0]) && /Saved/.test(n[1]), n);
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1930-1-toasts.png') });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
