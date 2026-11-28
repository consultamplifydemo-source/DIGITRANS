// Drop 18.2 on screen, phone width, Malayalam: a storekeeper finds the stores questions in How do I…; the damaged-goods question
// opens Stock adjustments at its first step, marked; Stock counts explains its missing buttons; Batches (no batch items) is not offered.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = ok(api('users.save', { name: 'Sunil Store', login: 'sunil182u@demo.in', roles: ['STOREKEEPER'] }, dt), 'u').tempPin;
  const st = signInAs('sunil182u@demo.in', pin, '583920'); ok(api('user.language', { lang: 'ml' }, st), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page182.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'sunil182u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  await p.evaluate(() => helpOpen()); await wait(900);
  await p.evaluate(() => helpGo('topics')); await wait(500);
  let t = await p.textContent('#hbody');
  expect('How do I… lists the stores questions in Malayalam, not the batch one', t.indexOf('സ്റ്റോറിൽ സാധനം കേടായി അല്ലെങ്കിൽ കാണാനില്ല') >= 0 && t.indexOf('ചില സാധനങ്ങളുടെ കാലാവധി കഴിഞ്ഞു') < 0 && t.indexOf('എത്തിയ സാധനങ്ങൾ എങ്ങനെ സ്വീകരിക്കാം?') >= 0, t.slice(0, 300));
  await p.evaluate(() => helpSearchIn('കേടായി')); await wait(700);
  t = await p.textContent('#hbody');
  expect('search finds the damaged-goods question', t.indexOf('സ്റ്റോറിൽ സാധനം കേടായി അല്ലെങ്കിൽ കാണാനില്ല') >= 0, t.slice(0, 300));
  await p.evaluate(() => helpHow('h_damaged')); await wait(1200);
  const at = await p.evaluate(() => { const e = document.querySelector('.hat'); return e ? e.id : null; });
  expect('it opens Stock adjustments at its first step, marked', at === 'hs0', at);
  await p.screenshot({ path: path.join(OUT, 'a182-1-adjust.png') });
  await p.evaluate(() => helpHow('h_count')); await wait(1200);
  const at2 = await p.evaluate(() => { const e = document.querySelector('.hat'); return e ? e.id : null; });
  expect('the count question opens Stock counts at its first step', at2 === 'hs0', at2);
  t = await p.textContent('#hbody');
  expect('Stock counts says why its buttons are missing, in Malayalam', t.indexOf('ഇന്നത്തെ ഇനങ്ങൾ എണ്ണുക') >= 0, t.slice(-300));
  await p.screenshot({ path: path.join(OUT, 'a182-2-counts.png') });
  expect('fits a phone throughout', await fits());
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
