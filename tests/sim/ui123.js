// Drop 12.3 in the real page, on a phone: hidden while off; backup, then Clear now with the words and the PIN.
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
  const { G } = require('./lib.js'); user('Sara Admin', 'sara@demo.in', ['CLIENT_SUPER'], '693041');
  await signIn('digitrans.admin', '730519'); await p.evaluate(() => go('resetSystem')); await wait(); expect('off', (await main()).includes('Resetting is off'));
  G.props.ALLOW_RESET = 'yes'; await p.evaluate(() => go('resetSystem')); await wait(); expect('warns', (await main()).includes('every company')); await shot('1'); await p.click('button[onclick="rsBegin()"]'); await wait(5000);
  expect('the backup is made; the words are asked', (await main()).includes('RESET ')); expect('Clear now is grey at first', await p.isDisabled('button[onclick="sendReset()"]')); expect('fits a phone', await fits()); await shot('2');
  await p.fill('#rs_w', 'RESET x'); await p.fill('#rs_s', '730519'); await p.click('button[onclick="sendReset()"]'); await wait(); expect('not within ten minutes', Store.all('mdm.user').length === 2 && /Wait until/.test(await p.innerText('body')));
  const t = JSON.parse(G.props.RESET_TICKET); t.done -= 11 * 60000; G.props.RESET_TICKET = JSON.stringify(t); await p.fill('#rs_w', dtResetWords_()); await p.click('button[onclick="sendReset()"]'); await wait(4000); expect('cleared', G.props.ALLOW_RESET !== 'yes');
  ok(api('user.language', { lang: 'ml' }, dt), 'ml'); G.props.ALLOW_RESET = 'yes'; await signIn('digitrans.admin', '730519'); await p.evaluate(() => go('resetSystem')); await wait(); expect('Malayalam', (await main()).includes('എന്ത് മായ്ക്കണം')); expect('fits in Malayalam', await fits());
  await end();
})();
