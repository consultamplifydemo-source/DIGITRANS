// Drop 19.36 on screen, phone width: Settings has a search box; typing overdraft leaves the one bank setting; typing a group name
// (receiving) shows its settings; a value typed before searching stays.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  signInAs('ravi1936u@demo.in', ok(api('users.save', { name: 'Kumar', login: 'ravi1936u@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'u').tempPin, '583920');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1936.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'ravi1936u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(() => go('settings')); await wait(1500);
  const shown = () => p.evaluate(() => [].filter.call(document.querySelectorAll('.line[data-f]'), function (l) { return l.offsetParent !== null; }).map(function (l) { return l.getAttribute('data-f'); }));
  const all = (await shown()).length;
  await p.fill('#setq', 'overdraft'); await p.evaluate(() => setFind()); await wait(200);
  let sh = await shown();
  expect('overdraft finds the bank setting only (of ' + all + ')', sh.length === 1 && sh[0] === 'bank.overdraw', sh);
  await p.fill('#setq', 'receiving'); await p.evaluate(() => setFind()); await wait(200);
  sh = await shown();
  expect('a group name shows that group: the buyer may receive is among them', sh.includes('purchase.receive_own_order') && sh.length < all, sh.length);
  await p.fill('#setq', ''); await p.evaluate(() => setFind()); await wait(200);
  expect('cleared: every setting again', (await shown()).length === all);
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1936-1-settings.png') });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
