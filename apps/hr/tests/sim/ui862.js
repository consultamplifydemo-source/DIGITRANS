// Drop 8.6.2 in the real page, on a phone: HR of A starts a transfer (the group company and what moves), the separation shows it
// and offers the transfer letter; HR of B sees "Joining from a group company" on Employees, completes the joining on the form
// filled from A, and the person signs in to B with the same PIN. Malayalam for the joining card.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments; open the department holding a task's tile first
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles) => { const r = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, r.tempPin, '583920'); };
  const sup = mk('Ravi Admin', 'admin@demo.in', ['CLIENT_SUPER']), hr = mk('Hema HR', 'hema@demo.in', ['HR_MGR']), owner = mk('Omana Owner', 'omana@demo.in', ['OWNER']);
  const A = Store.all('mdm.company')[0];
  const B = ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, sup), 'add').id;
  ok(api('company.switch', { id: B }, dt), 'dt to B');
  const hrB = mk('Bina HR', 'bina@spices.in', ['HR_MGR']), ownerB = mk('Bose Owner', 'bose@spices.in', ['OWNER']);
  ok(api('company.switch', { id: A.id }, dt), 'dt to A');
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const desA = ok(api('designations.save', { title: 'Office Assistant', dept: 'D1', level: 'L4' }, hr), 'des').rows.find(x => x.title === 'Office Assistant').id;
  const posA = ok(api('positions.save', { designationId: desA, headcount: 3 }, owner), 'pos').saved.id;
  const ravi = ok(api('employees.save', { first: 'Ravi', type: 'permanent', joined: '2020-03-10', giveAccess: true, positionId: posA, phone: '9847300003', att: { mode: 'not_tracked' } }, hr), 'ravi');
  signInAs(ravi.secrets.login, ravi.secrets.pin, '611001');
  const desB = ok(api('designations.save', { title: 'Spice Grader', dept: 'D5', level: 'L4' }, hrB), 'desB').rows.find(x => x.title === 'Spice Grader').id;
  ok(api('positions.save', { designationId: desB, headcount: 2 }, ownerB), 'posB');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page862.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   /* HR app: messages stay until tapped (Drop 17.8) and can cover a button: tapped away first */ p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin || '583920'); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = () => p.textContent('main');
  const tile = async name => { await p.evaluate(() => go('home', true)); await wait(600); await toTile(p, name); await toTile(p, '' + name + ''); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(900); };
  const shot = n => p.screenshot({ path: path.join(OUT, 'a862-' + n + '.png'), fullPage: true });

  // ---------- 1. HR of A starts the transfer
  await as('hema@demo.in');
  await tile('Exits');
  await p.click('main button:has-text("Start a separation")'); await wait(900);
  await p.selectOption('#xr_emp', ravi.employee.id); await p.selectOption('#xr_kind', 'transfer'); await p.dispatchEvent('#xr_kind', 'change'); await wait(200);
  expect('choosing Transfer shows the group company and what moves, all ticked', await p.isVisible('#xr_to') && await p.$eval('#xr_cs', x => x.checked) && await p.$eval('#xr_cl', x => x.checked) && await p.$eval('#xr_cn', x => x.checked) && !(await p.isVisible('#xr_hint')));
  await p.selectOption('#xr_to', B); await p.fill('#xr_last', '2026-12-31'); await p.selectOption('#xr_reason', 'growth');
  await p.uncheck('#xr_cl');
  expect('the form fits a phone', await fits());
  await shot('1-raise');
  await p.click('#modal button:has-text("Send")'); await wait(1200);
  const sep = Store.find('hr.separation', s => s.kind === 'transfer')[0];
  expect('sent: a transfer to Kerala Spices, leave not moving', !!sep && sep.to_company_id === B && sep.carry_leave !== true && String(sep.carry_leave) !== 'true' && String(sep.carry_service) === 'true');
  ok(api('exit.decide', { id: sep.id, version: Store.get('hr.separation', sep.id).version, decision: 'approve', lastDay: '2026-12-31' }, owner), 'approve');
  await p.evaluate(id => exOpen(id), sep.id); await wait(1000);
  expect('the separation shows where he goes and what moves, and the transfer letter', (await text()).includes('Kerala Spices') && (await text()).includes('Moves with the person') && (await text()).includes('Transfer letter'));
  await shot('2-detail');

  // ---------- 2. HR of B completes the joining
  await as('bina@spices.in');
  await tile('Employees'); await wait(600);
  expect('Employees shows Ravi joining from the group company', (await text()).includes('Joining from a group company') && (await text()).includes('Ravi') && (await text()).includes('Complete the joining'));
  await shot('3-incoming');
  await p.click('main button:has-text("Complete the joining")'); await wait(1500);
  expect('the form is filled from his record in A, joining the day after his last day, no new sign-in to give',
    await p.$eval('#ef_first', x => x.value) === 'Ravi' && await p.$eval('#ef_join', x => x.value) === '2027-01-01' && !(await p.$('#ef_access')) && (await text()).includes('Same sign-in'));
  await p.selectOption('#ef_pos', { index: 1 });
  await shot('4-join');
  await p.click('main button:has-text("Save")'); await wait(1500);
  const rb = Store.acrossCompanies(() => Store.find('mdm.employee', e => e.company_id === B && e.first_name === 'Ravi'))[0];
  expect('Ravi\'s record in B is made, linked to A', !!rb && rb.previous_employee_id === ravi.employee.id);
  expect('the joining form fits a phone', await fits());

  // ---------- 3. Malayalam
  ok(api('user.language', { lang: 'ml' }, hrB), 'ml');
  const s2 = Store.get('hr.separation', sep.id);
  await as('bina@spices.in');
  await tile('ജീവനക്കാർ').catch(async () => { await p.evaluate(() => go('employees')); await wait(900); });
  if (process.env.DBG) console.log('WIDE', await p.evaluate(() => [...document.querySelectorAll('main *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 6).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right) + ' ' + (e.textContent || '').slice(0, 30))));
  expect('the employees page in Malayalam fits a phone', await fits());
  await shot('5-ml');
  await b.close();
  finish();
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1; console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
