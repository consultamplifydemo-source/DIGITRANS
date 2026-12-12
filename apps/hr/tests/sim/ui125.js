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
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   /* HR app: messages stay until tapped (Drop 17.8) and can cover a button: tapped away first */ p.on('pageerror', e => errors.push(e.message)); await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 900) => p.waitForTimeout(ms), fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), main = () => p.innerText('main'), shot = n => p.screenshot({ path: path.join(OUT, path.basename(__filename, '.js') + '-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const end = async () => { await b.close(); finish(); if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1; console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED'); };
  // Drop 12.5: salary of earlier years in the tax declaration, on a phone.
  const t0 = user('Ravi Kumar', 'ravi@demo.in', ['STAFF'], '693041'), co = Store.all('mdm.company')[0].id, sys = Jobs.sysUser(co);
  Store.scope(co); Tx._raw('mdm.employee', [{ company_id: co, employee_code: 'E1', first_name: 'Ravi', last_name: 'K', display_name: 'Ravi K', employment_type: 'permanent', join_date: new Date(2024, 3, 1), gender: 'male', phone: '+919847000001', country_code: 'IN', status: 'active', attendance_mode: 'not_tracked' }]); Store._memo = {}; Tx.run('t', sys, tx => { tx.update('mdm.user', Store.find('mdm.user', u => u.display_name === 'Ravi Kumar')[0].id, { employee_id: Store.all('mdm.employee')[0].id }); }); Store.scope(null);
  await signIn('ravi@demo.in', '693041'); await p.evaluate(() => go('myPay')); await wait(); expect('the card', (await main()).includes('Form 39')); await p.fill('#mt_ded', '1000'); await p.click('button[onclick="mtRelAdd()"]'); await wait(300); expect('what was typed stays', (await p.inputValue('#mt_ded')) === '1000');
  await p.fill('#mr_t0', '1000000'); await p.fill('#mr_a0', '200000'); await p.click('button[onclick="saveTaxDeclaration()"]'); await wait(); const d = Store.all('hr.tax_declaration')[0]; expect('sent', !!d && JSON.parse(d.detail).relief[0].amount === 200000); expect('fits a phone', await fits()); await shot('1');
  ok(api('user.language', { lang: 'ml' }, t0), 'ml'); await signIn('ravi@demo.in', '693041'); await p.evaluate(() => go('myPay')); await wait(); expect('Malayalam', (await main()).includes('കുടിശ്ശിക')); expect('fits in Malayalam', await fits());
  await end();
})();
