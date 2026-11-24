const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const b = await chromium.launch(), results = [], errors = [], expect = (n, c) => results.push((c ? 'PASS ' : 'FAIL ') + n), finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page' + path.basename(__filename, '.js') + '.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 900) => p.waitForTimeout(ms), fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), main = () => p.innerText('main'), shot = n => p.screenshot({ path: path.join(OUT, path.basename(__filename, '.js') + '-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const end = async () => { await b.close(); finish(); console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED'); };
  // Drop 12.4: a closed year can be set aside, one set aside brought back. The answer is stood in for (the clock would have to be 2028).
  const owner = user('Thomas Owner', 'thomas@demo.in', ['OWNER'], '693041');
  const years = aside => ({ today: '2028-05-10', aside, asideMax: '2026-27', canNew: false, can: { lock: true, close: true }, years: [{ id: 'a', version: 1, name: '2027-28', fy: '2027-28', start: '2027-04-01', end: '2028-03-31', status: 'closed', profit: 5 }, { id: 'b', version: 1, name: '2026-27', fy: '2026-27', start: '2026-04-01', end: '2027-03-31', status: 'closed', profit: 9 }] });
  const show = async (y) => { await p.evaluate(() => go('periodEnd')); await wait(); await p.evaluate(x => { S.pe.tab = 'years'; peYearsSet(x); }, y); await wait(300); };
  await signIn('thomas@demo.in', '693041'); await show(years('')); expect('only the older year can be set aside', (await p.$$('button[onclick^="peAside(1"]')).length === 1); expect('fits a phone', await fits()); await shot('1');
  await show(years('2026-27')); expect('set aside, with bring back', (await main()).includes('Set aside') && (await p.$$('button[onclick="peAside(0)"]')).length === 1);
  ok(api('user.language', { lang: 'ml' }, owner), 'ml'); await signIn('thomas@demo.in', '693041'); await show(years('')); expect('Malayalam', (await main()).includes('മാറ്റിവയ്ക്കുക')); expect('fits in Malayalam', await fits());
  await end();
})();
