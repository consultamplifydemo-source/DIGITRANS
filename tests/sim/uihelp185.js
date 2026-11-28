// Drop 18.5 on screen, phone width, Hindi: an HR executive finds the people questions in How do I…; the team-requests question
// opens Team attendance at its step, marked; the employee form's missing buttons are explained; nothing overflows.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = ok(api('users.save', { name: 'Hema HR', login: 'hema185u@demo.in', roles: ['HR_EXEC'] }, dt), 'u').tempPin;
  const st = signInAs('hema185u@demo.in', pin, '583920'); ok(api('user.language', { lang: 'hi' }, st), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page185.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'hema185u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  await p.evaluate(() => helpOpen()); await wait(900);
  await p.evaluate(() => helpGo('topics')); await wait(500);
  let t = await p.textContent('#hbody');
  expect('How do I… lists the people questions in Hindi', t.indexOf('नया कर्मचारी कैसे जोड़ूँ?') >= 0 && t.indexOf('अपनी टीम के अनुरोध कहाँ मंज़ूर करूँ?') >= 0, t.slice(0, 300));
  await p.evaluate(() => helpSearchIn('भर्ती')); await wait(700);
  t = await p.textContent('#hbody');
  expect('search finds the hiring question', t.indexOf('मुझे अपनी टीम में नया व्यक्ति चाहिए') >= 0, t.slice(0, 300));
  await p.evaluate(() => helpHow('h_team_requests')); await wait(1200);
  const at = await p.evaluate(() => { const e = document.querySelector('.hat'); return e ? e.id : null; });
  expect('it opens Team attendance at the Requests step, marked', at === 'hs2', at);
  await p.screenshot({ path: path.join(OUT, 'a185-1-team.png') });
  await p.evaluate(() => helpGo('topic', { topic: 'employees' })); await wait(1200);
  t = await p.textContent('#hbody');
  expect('Employees says why form buttons are missing, in Hindi', t.indexOf('कर्मचारी फ़ॉर्म पर कोई बटन नहीं दिख रहा') >= 0, t.slice(-300));
  await p.screenshot({ path: path.join(OUT, 'a185-2-employees.png') });
  expect('fits a phone throughout', await fits());
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
