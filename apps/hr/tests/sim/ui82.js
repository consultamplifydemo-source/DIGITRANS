// Drop 8.2: leave in the real page. Phone: balances, the leave form with its live count (sandwich rule), Send grey until
// something is filled, the request listed. Line manager on a phone: the Leave tab of Team attendance, approve. HR on a
// desktop: approve, everyone's balances, a person's ledger with an opening balance, leave types, the employee form button,
// attendance showing the leave, Help.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments; open the department holding a task's tile first
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const HO = { latitude: 9.9816, longitude: 76.2999 };
(async () => {
  DT_NOW_ = () => new Date('2026-11-16T09:00:00+05:30');
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const owner = signInAs('omana@demo.in', ok(api('users.save', { name: 'Omana Owner', login: 'omana@demo.in', roles: ['OWNER'] }, dt), 'o').tempPin, '583921');
  const hr = signInAs('hema@demo.in', ok(api('users.save', { name: 'Hema HR', login: 'hema@demo.in', roles: ['HR_MGR'] }, dt), 'h').tempPin, '583922');
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: HO.latitude, lng: HO.longitude }, hr), 'ho').rows[0].id;
  const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
  des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
  des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
  des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
  const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
  pos('md', { designationId: D.md, headcount: 1, siteId: ho }); pos('gm', { designationId: D.gm, headcount: 1, siteId: ho }); pos('oa', { designationId: D.oa, headcount: 2, siteId: ho });
  const pins = {};
  const hire = (k, b, pin) => { const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true }, b), hr), 'emp'); signInAs(res.secrets.login, res.secrets.pin, pin); pins[k] = { login: res.secrets.login, pin }; return res.employee; };
  hire('md', { first: 'Mathew', positionId: P.md, phone: '9847300001', att: { mode: 'not_tracked' } }, '612345');
  hire('gm', { first: 'George', positionId: P.gm, phone: '9847300002' }, '612346');
  const anu = hire('anu', { first: 'Anu', positionId: P.oa, phone: '9847300003', att: { mode: 'fixed_site' } }, '612347');
  for (const k of ['gm', 'anu']) {
    const t = api('auth.signIn', { login: pins[k].login, secret: pins[k].pin }).data.token;
    api('profile.submit', { dob: '1990-01-01', gender: 'female', blood: 'o_pos', marital: 'single', personalEmail: k + '@x.in', address: { country_code: 'IN', address_line1: 'A', city: 'Kochi', state_code: '32', pin_code: '682016' }, emergency: { name: 'X', relation: 'mother', phone: '9847999999' }, pan: 'ABCPE1234K', aadhaar: '234567890123', bank: '0011223344', ifsc: 'SBIN0001234' }, t);
  }
  const cron = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
  dtLeaveNightly_(cron);   // the yearly credits

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page82.html'); fs.writeFileSync(file, html);
  const mk = async (w, h) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, geolocation: HO, permissions: ['geolocation'] });
    const p = await ctx.newPage(); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   /* HR app: messages stay until tapped (Drop 17.8) and can cover a button: tapped away first */ p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Plans changed'));
    await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t)))); return p;
  };
  const wait = (p, ms = 500) => p.waitForTimeout(ms);
  const signIn = async (p, login, pin) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(p, 600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(p, 900); };
  const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = p => p.textContent('main');
  const tile = async (p, name) => { await toTile(p, name); await toTile(p, '' + name + ''); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(p, 800); };

  // ---------- 1. the employee on a phone
  const p = await mk(390, 844);
  await signIn(p, pins.anu.login, pins.anu.pin);
  await tile(p, 'Leave');
  expect('the leave page: balances for casual, sick, earned and comp-off', (await p.$$('.lvbal .b')).length === 4 && (await text(p)).includes('Casual leave') && (await p.textContent('.lvbal')).includes('9'));
  expect('nothing sideways at phone width', await fits(p));
  await p.screenshot({ path: path.join(OUT, 'a82-1-balances.png'), fullPage: true });
  await p.click('main .btn:has-text("Ask for leave")'); await wait(p, 400);
  expect('Send is grey until something is filled', await p.$eval('.sheet button.btn[onclick^="sendLeave"]', x => x.disabled));
  const clId = Store.find('mdm.leave_type', t => t.code === 'CL')[0].id;
  await p.selectOption('#lf_type', clId); await wait(p, 150);
  expect('casual leave can be a half day: the half-day choice turns on', !(await p.$eval('#lf_half', x => x.disabled)));
  await p.fill('#lf_from', '2026-11-20'); await p.dispatchEvent('#lf_from', 'change');
  await p.fill('#lf_to', '2026-11-23'); await p.dispatchEvent('#lf_to', 'change'); await wait(p, 900);
  const pv = await p.textContent('#lf_pv');
  expect('the form counts the days before sending: 4, with the Sunday by the sandwich rule', /4 days from your balance/.test(pv) && /sandwich/.test(pv));
  await p.fill('#lf_reason', 'Family function');
  await p.screenshot({ path: path.join(OUT, 'a82-2-form.png'), fullPage: true });
  await p.click('.sheet button.btn[onclick^="sendLeave"]'); await wait(p, 900);
  expect('sent: listed as waiting for the line manager, the days held', (await text(p)).includes('waiting for') && (await p.textContent('.lvbal')).includes('Waiting 4'));
  await p.click('main .btn:has-text("Ask for leave")'); await wait(p, 300);
  await p.selectOption('#lf_type', clId); await p.fill('#lf_from', '2026-11-17'); await p.dispatchEvent('#lf_from', 'change');
  await p.fill('#lf_to', '2026-11-30'); await p.dispatchEvent('#lf_to', 'change'); await wait(p, 900);
  expect('asking for more than is left: the form says so at once', /available/.test(await p.textContent('#lf_pv')) && (await p.$eval('#lf_pv', x => x.className)).includes('bad'));
  await p.click('.sheet .iconbtn[aria-label]'); await wait(p, 200);

  // ---------- 2. the line manager on a phone
  const g = await mk(390, 844);
  await signIn(g, pins.gm.login, pins.gm.pin);
  await tile(g, 'Team attendance');
  expect('the Leave tab shows one waiting', (await g.textContent('main button:has-text("Leave")')).includes('1'));
  await g.click('main button:has-text("Leave")'); await wait(g, 700);
  expect('the request waits for him with the days counted and the reason', (await text(g)).includes('Family function') && (await text(g)).includes('4 days'));
  await g.screenshot({ path: path.join(OUT, 'a82-3-decide.png'), fullPage: true });
  await g.click('.reqcard .btn:has-text("Approve")'); await wait(g, 800);
  const rq = Store.find('hr.leave_request', r => r.employee_id === anu.id)[0];
  expect('approved by the line manager, it moves on to HR', rq.status === 'pending' && Number(rq.stage) === 1);
  expect('phone: nothing sideways on the leave tab', await fits(g));

  // ---------- 3. HR on a desktop
  const d = await mk(1366, 900);
  await signIn(d, 'hema@demo.in', '583922');
  await tile(d, 'Team attendance');
  await d.click('main button:has-text("Leave")'); await wait(d, 700);
  await d.click('.reqcard .btn:has-text("Approve")'); await wait(d, 900);
  expect('HR approves: the leave is approved and listed for the month', Store.get('hr.leave_request', rq.id).status === 'approved' && (await text(d)).includes('On leave'));
  expect('everyone\'s balances: Anu has 5 casual days left', (await d.textContent('table.reg')).includes('Anu') && (await d.textContent('table.reg tr:has-text("Anu")')).includes('5'));
  await d.screenshot({ path: path.join(OUT, 'a82-4-team.png'), fullPage: true });
  await d.click('table.reg tr:has-text("Anu") .iconbtn'); await wait(d, 700);
  expect('her ledger: the yearly credit and the leave taken', (await d.textContent('.sheet')).includes('Yearly credit') && (await d.textContent('.sheet')).includes('Taken'));
  expect('Save of an adjustment is grey until something is filled', await d.$eval('.sheet button.btn[onclick^="saveLeaveAdjust"]', x => x.disabled));
  const elId = Store.find('mdm.leave_type', t => t.code === 'EL')[0].id;
  await d.selectOption('#la_type', elId); await d.selectOption('#la_kind', 'opening'); await d.fill('#la_days', '6'); await d.fill('#la_note', 'From the old register');
  await d.click('.sheet button.btn[onclick^="saveLeaveAdjust"]'); await wait(d, 800);
  expect('an opening balance of earned leave is entered', Store.find('hr.leave_ledger', l => l.employee_id === anu.id && l.kind === 'opening' && Number(l.days) === 6).length === 1 && (await d.textContent('.sheet')).includes('From the old register'));
  await d.screenshot({ path: path.join(OUT, 'a82-5-ledger.png') });
  await d.click('.sheet .mhead .iconbtn'); await wait(d, 200);
  await d.click('main button:has-text("Today")'); await wait(d, 600);
  await d.fill('main input[type=date]', '2026-11-20'); await d.dispatchEvent('main input[type=date]', 'change'); await wait(d, 700);
  expect('the team board shows Anu on leave that day', (await d.textContent('main .item:has-text("Anu")')).includes('On leave') && (await d.textContent('main .item:has-text("Anu")')).includes('Casual leave'));
  await d.click('header .iconbtn[onclick^="go(\'home\'"]'); await wait(d, 500);
  await tile(d, 'Shifts, holidays and leave');
  await d.click('main button:has-text("Leave types")'); await wait(d, 700);
  expect('the seven leave types are listed', (await d.$$('main .card.list .item')).length === 7 && (await text(d)).includes('Earned leave') && (await text(d)).includes('Notice-period leave'));
  await d.click('main .item:has-text("Casual leave") .iconbtn'); await wait(d, 400);
  expect('a leave type opens with its rules; Save is grey until something changes', (await d.$eval('#lt_days_per_year', x => x.value)) === '12' && await d.$eval('.sheet button.btn[onclick^="saveLeaveType"]', x => x.disabled));
  await d.fill('#lt_days_per_year', '10'); await d.click('.sheet button.btn[onclick^="saveLeaveType"]'); await wait(d, 700);
  expect('the change is saved', Number(Store.find('mdm.leave_type', t => t.code === 'CL')[0].days_per_year) === 10);
  await d.screenshot({ path: path.join(OUT, 'a82-6-types.png') });
  await d.click('header .iconbtn[onclick^="go(\'home\'"]'); await wait(d, 500);
  await tile(d, 'Employees');
  await d.click('main .item:has-text("Anu")'); await wait(d, 900);
  await d.click('main .btn:has-text("Balances")'); await wait(d, 700);
  expect('the employee form opens her leave balances', (await d.textContent('.sheet')).includes('Earned leave') && (await d.textContent('.sheet')).includes('6'));
  await d.click('.sheet .mhead .iconbtn'); await wait(d, 200);

  // ---------- 4. back on the phone: attendance and help
  DT_NOW_ = () => new Date('2026-11-20T09:30:00+05:30');
  await p.click('header .iconbtn[onclick^="go(\'home\'"]'); await wait(p, 500);
  await tile(p, 'Attendance');
  expect('on the leave day attendance shows the leave, with no Check in button', (await text(p)).includes('Casual leave') && !(await p.$('.btn.punch')));
  expect('the calendar marks the leave days', (await p.$$('.cal .st-leave')).length >= 4);
  await p.screenshot({ path: path.join(OUT, 'a82-7-attendance.png'), fullPage: true });
  await p.click('header .iconbtn[onclick^="go(\'home\'"]'); await wait(p, 500);
  await tile(p, 'Leave');
  await p.click('header .iconbtn[onclick="helpOpen()"]'); await wait(p, 600);
  expect('Help opens at the leave topic', (await p.textContent('#help')).includes('Leave: ask for days off'));
  DT_NOW_ = null;
  finish();
  const failed = results.filter(r => r.startsWith('FAIL')).length || errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED');
  await b.close(); process.exit(failed ? 1 : 0);
})();
