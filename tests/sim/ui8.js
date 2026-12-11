// Drop 8 in the real page (phone width): HR sets up a work site, the org chart and an employee with sign-in access; the
// employee signs in with the employee ID, sets a PIN and a password, completes the profile, then signs in again by mobile
// number with the password; HR applies a requested change; the desktop shows the People & HR group.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const tok = {};
  for (const [k, name, login, roles] of [['owner', 'Omana Owner', 'omana@demo.in', ['OWNER']], ['hr', 'Hema HR', 'hema@demo.in', ['HR_MGR']]])
    tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  // a small chart made through the server, so the page test can focus on the screens
  const role = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const desId = t => Store.find('mdm.designation', d => d.title === t && !/^JR-/.test(d.code))[0].id;
  ok(api('designations.save', { title: 'Managing Director', dept: 'D1', level: 'L1', grade: 1, role: role('OWNER') }, dt), 'd1');
  ok(api('designations.save', { title: 'Production Manager', dept: 'D5', level: 'L2', grade: 3, reportsTo: desId('Managing Director'), head: true, role: role('PROD_SUP') }, tok.hr), 'd2');
  ok(api('designations.save', { title: 'Machine Operator', dept: 'D5', level: 'L4', grade: 5, reportsTo: desId('Production Manager') }, tok.hr), 'd3');
  const top = ok(api('positions.save', { designationId: desId('Managing Director'), headcount: 1 }, tok.owner), 'p1').saved.id;
  ok(api('positions.save', { designationId: desId('Production Manager'), headcount: 1 }, tok.owner), 'p2');
  ok(api('employees.save', { first: 'Mathew', last: 'Kurian', type: 'permanent', joined: '2026-04-01', positionId: top, phone: '9847000001' }, tok.hr), 'md');
  ok(api('employees.save', { first: 'Prakash', last: 'Nair', type: 'permanent', joined: '2026-04-01', positionId: Store.find('mdm.position', p => p.designation_id === desId('Production Manager'))[0].id, phone: '9847000003' }, tok.hr), 'pm');

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page8.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const results = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const fresh = async () => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700); };
  const pinSignIn = async (login, pin) => { await fresh(); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(900); };
  const main = () => p.textContent('main');
  const dis = sel => p.$eval(sel, x => x.disabled);

  // ---------- 1. HR: a work site with its geotag
  await pinSignIn('hema@demo.in', '583920');
  expect('Home shows the People & HR department', !!(await p.$('.tile.grp[data-g="hr"]')));   // Drop 25.1: Home shows departments
  await p.click('.tile.grp[data-g="hr"]'); await wait(900);
  expect('HR sees the People & HR tiles on the department page', (await main()).includes('Employees') && (await main()).includes('Org chart') && (await main()).includes('Work sites'));
  await toTile(p, 'Work sites'); await p.click('.tile:has(span:text-is("Work sites"))'); await wait(800);
  await p.click('main .btn[onclick="editSite()"]'); await wait(500);
  await p.fill('#ws_name', 'Factory – Kakkanad'); await p.selectOption('#ws_kind', 'factory'); await p.fill('#ws_a1', 'KINFRA Park'); await p.fill('#ws_city', 'Kochi');
  await p.fill('#ws_lat', '10.0159'); await p.fill('#ws_lng', '76.3419'); await p.fill('#ws_r', '200');
  await shot('d8-1-work-site');
  await p.click('#modal .btn[onclick^="saveSite"]'); await wait(800);
  const site = Store.find('mdm.work_site', s => s.name === 'Factory – Kakkanad')[0];
  expect('the work site is saved with its geotag and radius', site && Number(site.latitude) === 10.0159 && Number(site.radius_m) === 200 && (await main()).includes('200 m'));

  // ---------- 2. HR: a position on the chart (it waits for the Owner)
  await p.click('header .iconbtn[onclick^="go(\'home\'"]'); await wait(600);
  await toTile(p, 'Org chart'); await p.click('.tile:has(span:text-is("Org chart"))'); await wait(800);
  expect('the chart shows the two people in their boxes', (await main()).includes('Mathew Kurian') && (await main()).includes('Prakash Nair'));
  await p.click('main .btn[onclick="editPosition()"]'); await wait(500);
  await p.selectOption('#op_des', desId('Machine Operator')); await p.fill('#op_hc', '3'); await p.selectOption('#op_site', site.id);
  await p.click('#modal .btn[onclick^="savePosition"]'); await wait(900);
  const opPos = Store.find('mdm.position', x => x.designation_id === desId('Machine Operator'))[0];
  expect('HR\'s new position reports along the usual line and waits for the Owner', opPos && opPos.status === 'draft' && (await main()).includes('Draft'));
  await shot('d8-2-org-chart');
  ok(api('positions.approve', { id: opPos.id }, tok.owner), 'open');

  // ---------- 3. HR: a new employee with sign-in access
  await p.click('header .iconbtn[onclick^="go(\'home\'"]'); await wait(600);
  await toTile(p, 'Employees'); await p.click('.tile:has(span:text-is("Employees"))'); await wait(800);
  await p.click('main .btn[onclick="newEmployee()"]'); await wait(900);
  expect('a new employee: the ID is proposed, Save waits for a change', (await p.inputValue('#ef_code')) === 'E0003' && await dis('main .btn[onclick="saveEmployee()"]'));
  await p.fill('#ef_first', 'Sunil'); await p.fill('#ef_last', 'Das'); await p.selectOption('#ef_pos', opPos.id); await wait(200);
  expect('picking the position fills its work site', (await p.inputValue('#ef_site')) === site.id);
  await p.fill('#ef_phone', '9847000004'); await p.fill('#ef_aadhaar', '234567890123'); await p.fill('#ef_bank', '001122334455'); await p.fill('#ef_ifsc', 'sbin0001234');
  await shot('d8-3-new-employee');
  await p.click('main .btn[onclick="saveEmployee()"]'); await wait(1200);
  const pin = await p.textContent('#sx_pin'), pw = await p.textContent('#sx_pw');
  expect('saved: the one-time PIN and password are shown once, privately', /^\d{6}$/.test(pin) && pw.length === 10 && (await p.textContent('#modal')).includes('E0003'));
  await shot('d8-4-secrets');
  await p.click('#modal .btn:has-text("Done")'); await wait(400);
  expect('the employee page: line manager from the chart; bank details wait for a second check', (await main()).includes('Prakash Nair') && (await main()).includes('not yet checked'));
  expect('the page fits a phone', await fits());

  // ---------- 4. the employee: first sign-in with the employee ID; PIN, then a password
  await pinSignIn('E0003', pin);
  expect('first sign-in: set a new PIN', (await p.textContent('header')).includes('PIN'));
  await p.keyboard.type('581379'); await wait(300); await p.keyboard.type('581379'); await wait(700);
  expect('then a password too (employees have both ways in)', await p.isVisible('#np1'));
  await p.fill('#np1', 'Kochi2026x'); await p.fill('#np2', 'Kochi2026x');
  await shot('d8-5-password-step');
  await p.click('main .btn[onclick="savePinAndPw()"]'); await wait(1200);
  expect('he lands on My profile, asked to complete it', (await p.textContent('header')).includes('My profile') && (await main()).includes('Complete your profile'));
  await p.fill('#mp_dob', '1994-08-15'); await p.selectOption('#mp_gender', 'male'); await p.fill('#mp_a1', 'Thrikkakara 4'); await p.fill('#mp_city', 'Kochi'); await p.fill('#mp_pin', '682021');
  await p.fill('#mp_en', 'Leela Das'); await p.fill('#mp_er', 'Wife'); await p.fill('#mp_ep', '9847111222');
  await shot('d8-6-complete-profile');
  await p.click('main .btn[onclick="submitProfile()"]'); await wait(1000);
  expect('submitted: shown read-only, with "Ask HR to change"', (await main()).includes('Ask HR to change') && !!Store.find('mdm.employee', e => e.first_name === 'Sunil')[0].profile_submitted_at);
  await p.click('main .btn[onclick="askProfileChange()"]'); await wait(500);
  await p.fill('#pc_ep', '9847333444'); await p.fill('#pc_note', 'New number for my wife');
  await p.click('#modal .btn[onclick="sendProfileChange()"]'); await wait(900);
  expect('the change goes to HR and the page says it is waiting', (await main()).includes('waiting for HR') && Store.find('hr.profile_change', c => c.status === 'pending').length === 1);
  expect('My profile fits a phone', await fits());

  // ---------- 5. signing in the other way: mobile number and password
  await fresh();
  await p.fill('#login', '98470 00004'); await p.click('#pwtoggle'); await wait(300);
  expect('"Use password instead" swaps the PIN pad for a password box', await p.isVisible('#pw') && !(await p.isVisible('.pinpad')));
  await p.fill('#pw', 'Kochi2026x'); await shot('d8-7-password-sign-in'); await p.press('#pw', 'Enter'); await wait(1000);
  expect('he is in by mobile number and password; home has no People & HR department', !(await p.$('.tile.grp[data-g="hr"]')));
  await toTile(p, 'My profile');   // Drop 25.1: My profile is in My work
  expect('…and My profile is among his tasks', (await main()).includes('My profile') && !(await main()).includes('Employees'));

  // ---------- 6. HR applies the change
  await pinSignIn('hema@demo.in', '583920');
  await toTile(p, 'Profile changes'); await p.click('.tile:has(span:text-is("Profile changes"))'); await wait(800);
  expect('HR sees the request with the new value', (await main()).includes('+919847333444') || (await main()).includes('9847333444'));
  await p.click('main .btn[onclick="decideChange(0,true)"]'); await wait(900);
  expect('applied', Store.find('mdm.employee', e => e.first_name === 'Sunil')[0].emergency_phone === '+919847333444');

  // ---------- 7. desktop: the side menu has People & HR
  await p.setViewportSize({ width: 1280, height: 900 }); await wait(400);
  await p.click('header .iconbtn[onclick^="go(\'home\'"]').catch(() => {}); await wait(600);
  expect('desktop side menu: a People & HR group', (await p.textContent('#side')).includes('People & HR'));
  await shot('d8-8-desktop');
  expect('no page errors', !errors.length);
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
