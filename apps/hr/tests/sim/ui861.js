// Drop 8.6.1 in the real page, on a phone: the Super admin adds a group company from Group companies, the header gets a
// Switch company button, switching shows the new company's name and an empty party list, Users offers the people of the
// other company, and the switch pop-up in Malayalam. One company: no switch button.
// HR app (call 9): no parties here; the first company's own designation stands for its party list, and Sita works in HR
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments; open the department holding a task's tile first
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], sales: ['Sita HR', 'sita@demo.in', ['HR_EXEC']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  ok(api('designations.save', { title: 'Spice Grader', dept: 'D5', level: 'L4' }, dt), 'des');
  ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'sister_concern', legal_form: 'llp', pan: 'AAKFK1234L', gstin: '32AAKFK1234L1Z5', common_control: 'Omana', status: 'active' }, tok.sup), 'ge');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page861.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   /* HR app: messages stay until tapped (Drop 17.8) and can cover a button: tapped away first */ p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async login => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = () => p.textContent('main');
  const tile = async name => { await p.evaluate(() => go('home', true)); await wait(600); await toTile(p, name); await toTile(p, '' + name + ''); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(900); };
  const shot = n => p.screenshot({ path: path.join(OUT, 'a861-' + n + '.png'), fullPage: true });

  // ---------- 1. one company: no switch; Group companies offers to add one
  await as('ravi@demo.in');
  expect('one company: no Switch company button in the header', !(await p.$('#coSwitch')));
  await tile('Group companies');
  expect('Group companies lists the companies here with Add a group company here', (await text()).includes('Companies in this DigiTrans') && (await text()).includes('Add a group company here') && (await text()).includes('Add as a company here'));
  await p.click('main button:has-text("Add as a company here")'); await wait(600);
  expect('the form is filled from the group entity: name, PAN, GSTIN and its state', await p.$eval('#ca_legal', x => x.value) === 'Kerala Spices LLP' && await p.$eval('#ca_pan', x => x.value) === 'AAKFK1234L' && await p.$eval('#ca_state', x => x.value) === '32' && await p.$eval('#ca_cons', x => x.value) === 'llp');
  expect('the form says what is copied and fits a phone', (await p.textContent('#modal')).includes('numbers starting from 1') && await fits());
  await shot('1-add');
  await p.fill('#ca_trade', 'Kerala Spices'); await p.fill('#ca_city', 'Kochi');
  await p.click('#modal button:has-text("Save")'); await wait(1500);
  expect('the company is added and listed; Home now offers the switch', (await text()).includes('Kerala Spices') && (await text()).includes('Kept here as a company') && await p.evaluate(() => S.me.companies.length === 2));
  await shot('2-listed');

  // ---------- 2. switching
  await p.evaluate(() => go('home', true)); await wait(600);
  await p.click('#coSwitch'); await wait(500);
  expect('the switch pop-up shows both companies, this one marked', (await p.textContent('#modal')).includes('Kerala Spices') && (await p.textContent('#modal')).includes('You are working here'));
  await shot('3-switch');
  await p.click('#modal button:has-text("Kerala Spices")'); await wait(1200);
  expect('the header shows the new company', (await p.textContent('header h1')) === 'Kerala Spices');
  await tile('Org chart'); await p.evaluate(() => { S.ocTab = 'des'; go('orgChart', true); }); await wait(900);
  expect('its designations are its own (the first company\'s Spice Grader stays there)', !(await text()).includes('Spice Grader'));
  await tile('Users');
  expect('Users offers the people of the other company with Give roles here', (await text()).includes('People in other group companies') && (await text()).includes('Sita HR') && (await text()).includes('Give roles here'));
  await p.click('main button:has-text("Give roles here")'); await wait(700);
  await p.click('#rolegrid button:has-text("HR & Admin Manager")'); await wait(200);
  await p.click('main button:has-text("Save")'); await wait(1200);
  expect('she is now a user here too', !!Store.acrossCompanies(() => Store.find('mdm.user_role', r => r.user_id === ok(api('me', {}, tok.sales), 'me').id && r.company_id !== Store.all('mdm.company')[0].id)).length);
  await shot('4-users');
  expect('the pages fit a phone', await fits());

  // ---------- 3. Malayalam
  ok(api('user.language', { lang: 'ml' }, tok.sales), 'ml');
  await as('sita@demo.in');
  await p.click('#coSwitch'); await wait(500);
  expect('the switch pop-up in Malayalam', (await p.textContent('#modal')).includes('കമ്പനി മാറ്റുക') && await fits());
  await shot('5-ml');
  await b.close();
  finish();
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1; console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
