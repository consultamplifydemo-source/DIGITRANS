// Drop 8.1: attendance in the real page. Phone: check in with the camera and location, ask for a correction, the month
// calendar. Line manager: the team board and deciding the request. HR on a desktop: register, roster, shifts and holidays,
// and the attendance card on the employee form.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments; open the department holding a task's tile first
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const HO = { latitude: 9.9816, longitude: 76.2999 };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const owner = signInAs('omana@demo.in', ok(api('users.save', { name: 'Omana Owner', login: 'omana@demo.in', roles: ['OWNER'] }, dt), 'o').tempPin, '583921');
  const hrPin = ok(api('users.save', { name: 'Hema HR', login: 'hema@demo.in', roles: ['HR_MGR'] }, dt), 'h').tempPin;
  const hr = signInAs('hema@demo.in', hrPin, '583922');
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
  hire('md', { first: 'Mathew', positionId: P.md, phone: '9847200001', att: { mode: 'not_tracked' } }, '612345');
  hire('gm', { first: 'George', positionId: P.gm, phone: '9847200002' }, '612346');
  const anu = hire('anu', { first: 'Anu', positionId: P.oa, phone: '9847200003', att: { mode: 'fixed_site', wfh: true } }, '612347');
  for (const k of ['gm', 'anu']) {   // complete the profile so the first screen is Home
    const t = api('auth.signIn', { login: pins[k].login, secret: pins[k].pin }).data.token;
    api('profile.submit', { dob: '1990-01-01', gender: 'female', blood: 'o_pos', marital: 'single', personalEmail: k + '@x.in', address: { country_code: 'IN', address_line1: 'A', city: 'Kochi', state_code: '32', pin_code: '682016' }, emergency: { name: 'X', relation: 'mother', phone: '9847999999' }, pan: 'ABCPE1234K', aadhaar: '234567890123', bank: '0011223344', ifsc: 'SBIN0001234' }, t);
  }

  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page81.html'); fs.writeFileSync(file, html);
  const mk = async (w, h, geo) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, geolocation: geo || HO, permissions: ['geolocation', 'camera'] });
    const p = await ctx.newPage(); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   /* HR app: messages stay until tapped (Drop 17.8) and can cover a button: tapped away first */ p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Typed the wrong time'));
    await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t)))); return p;
  };
  const wait = (p, ms = 500) => p.waitForTimeout(ms);
  const signIn = async (p, login, pin) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(p, 600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(p, 900); };
  const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = p => p.textContent('main');

  // ---------- 1. the employee on a phone
  DT_NOW_ = () => new Date('2026-11-16T09:33:00+05:30');
  const p = await mk(390, 844);
  await signIn(p, pins.anu.login, pins.anu.pin);
  await toTile(p, 'Attendance'); await p.click('.tile:has(span:text-is("Attendance"))'); await wait(p, 700);
  expect('the attendance page: today\'s shift and a big Check in button', (await text(p)).includes('09:30–18:00') && !!(await p.$('.btn.punch')));
  expect('the month calendar is shown, Sunday as weekly off', (await p.$$('.cal button')).length === 30 && !!(await p.$('.cal .st-weekly_off')));
  expect('nothing sideways at phone width', await fits(p));
  await p.click('.btn.punch'); await wait(p, 1500);
  expect('check-in opens the camera and finds the location', !!(await p.$('#camv')) && /±/.test(await p.textContent('#geo')));
  expect('Check in waits for the photograph', await p.$eval('#punchgo', x => x.disabled));
  await p.click('#camshot'); await wait(p, 400);
  expect('the photograph is taken from the camera', !!(await p.$('#cam img')) && (await p.$eval('#cam img', x => x.src.startsWith('data:image/jpeg'))));
  await p.screenshot({ path: path.join(OUT, 'a81-1-camera.png') });
  await p.click('#punchgo'); await wait(p, 900);
  expect('checked in: the page shows the time in, and Check out', (await text(p)).includes('09:33') && !!(await p.$('.btn.punch.out')));
  expect('the record has a photograph and the site', Store.find('hr.attendance', r => r.employee_id === anu.id)[0].in_photo_ref !== '' && Store.find('hr.attendance', r => r.employee_id === anu.id)[0].work_site_id === ho);
  await p.screenshot({ path: path.join(OUT, 'a81-2-in.png'), fullPage: true });
  // ask for a correction (the old record says she checked in late on a past day — any day works)
  await p.click('button:has-text("Ask for a correction")'); await wait(p, 300);
  await p.fill('#aq_from', '2026-11-13'); await p.fill('#aq_in', '09:25'); await p.fill('#aq_out', '18:00');
  await p.selectOption('#aq_reason', { index: 1 }); await p.fill('#aq_note', 'Forgot to check in on Friday');
  await p.click('.sheet .btn:has-text("Send")'); await wait(p, 900);
  expect('the correction is sent and listed as waiting for the line manager', (await text(p)).includes('waiting for') && (await text(p)).includes('line manager'));
  await p.click('.cal button.today'); await wait(p, 600);
  expect('tapping today shows the day\'s record with the photograph button', (await p.textContent('.sheet')).includes('Photo'));
  await p.click('.sheet button:has-text("Photo")'); await wait(p, 600);
  expect('her own photograph opens', !!(await p.$('.sheet .cam img')));
  await p.click('.sheet .iconbtn[aria-label]');

  // ---------- 2. the line manager
  const g = await mk(390, 844);
  await signIn(g, pins.gm.login, pins.gm.pin);
  await toTile(g, 'Team attendance'); await g.click('.tile:has(span:text-is("Team attendance"))'); await wait(g, 800);
  expect('the line manager\'s board: Anu is in', (await text(g)).includes('Anu') && !!(await g.$('.st-chip.st-in')));
  expect('the Requests tab shows one waiting', (await g.textContent('main .row')).includes('1'));
  await g.click('main button:has-text("Requests")'); await wait(g, 700);
  expect('the correction waits for him, with what was recorded', (await text(g)).includes('Forgot to check in on Friday'));
  await g.screenshot({ path: path.join(OUT, 'a81-3-request.png'), fullPage: true });
  await g.click('.reqcard .btn:has-text("Approve")'); await wait(g, 800);
  const rq = Store.find('hr.attendance_request', r => r.employee_id === anu.id)[0];
  expect('approved by the line manager, it moves on to HR', rq.status === 'pending' && rq.stage === 1);
  expect('phone: nothing sideways on the team pages', await fits(g));

  // ---------- 3. HR on a desktop
  const d = await mk(1366, 900);
  await signIn(d, 'hema@demo.in', '583922');
  await toTile(d, 'Team attendance'); await d.click('#side .sl:has(span:text-is("Team attendance")), .tile:has(span:text-is("Team attendance"))'); await wait(d, 800);
  expect('HR sees everyone whose attendance is kept (not the owner)', (await text(d)).includes('George') && !(await text(d)).includes('Mathew'));
  await d.click('main button:has-text("Requests")'); await wait(d, 600);
  await d.fill('.reqcard input[type=time] >> nth=0', '09:20');
  await d.click('.reqcard .btn:has-text("Approve")'); await wait(d, 800);
  const fri = Store.find('hr.attendance', r => r.employee_id === anu.id && dtYmd_(r.attendance_date) === '2026-11-13')[0];
  expect('HR approves with the time corrected: the day is written', fri && fri.source === 'regularised' && hm2(fri.first_in) === '09:20');
  await d.click('main button:has-text("Register")'); await wait(d, 700);
  expect('the register: the month with one letter a day', (await d.$$('table.reg tbody tr')).length === 2 && (await d.textContent('table.reg')).includes('P'));
  await d.screenshot({ path: path.join(OUT, 'a81-4-register.png') });
  await d.click('main button:has-text("Roster")'); await wait(d, 700);
  const cell = d.locator('table.reg input').nth(20);
  await cell.fill('wo'); await wait(d, 100);
  await d.click('main .btn:has-text("Save")'); await wait(d, 800);
  const rosMonth = await d.evaluate(() => S.tmRos.month);   // HR app: the page opens the roster at the browser's month (the server's clock is pinned to 16 Nov; the full system checked 2026-11, the month the test was written in)
  expect('the roster saves the day typed (upper case)', Store.find('hr.roster', r => r.month === rosMonth).some(r => r.days.split(',').includes('WO')));
  await d.screenshot({ path: path.join(OUT, 'a81-5-roster.png') });
  await d.click('header .iconbtn[onclick^="go(\'home\'"]'); await wait(d, 500);
  await toTile(d, 'Shifts, holidays and leave'); await d.click('#side .sl:has(span:text-is("Shifts, holidays and leave")), .tile:has(span:text-is("Shifts, holidays and leave"))'); await wait(d, 700);
  expect('Shifts, holidays and leave: the two seeded rules', (await text(d)).includes('Office and general staff') && (await text(d)).includes('Factory workers'));
  await d.click('main button:has-text("Holidays")'); await wait(d, 300);
  await d.click('main .btn:has-text("New")'); await wait(d, 300);
  await d.fill('#hd_date', '2026-12-25'); await d.fill('#hd_name', 'Christmas'); await d.selectOption('#hd_kind', 'festival');
  await d.click('.sheet .btn:has-text("Save")'); await wait(d, 700);
  expect('a holiday is added to the calendar', (await text(d)).includes('Christmas'));
  await d.click('header .iconbtn[onclick^="go(\'home\'"]'); await wait(d, 500);
  await toTile(d, 'Employees'); await d.click('#side .sl:has(span:text-is("Employees")), .tile:has(span:text-is("Employees"))'); await wait(d, 700);
  await d.click('main .item:has-text("Anu")'); await wait(d, 900);
  expect('the employee form has the attendance card', !!(await d.$('#ef_mode')) && (await d.$eval('#ef_mode', x => x.value)) === 'fixed_site' && (await d.$eval('#ef_wfh', x => x.checked)));
  await d.click('header .iconbtn[onclick="helpOpen()"]'); await wait(d, 500);
  expect('Help opens at the employee topic and lists the attendance topics', (await d.textContent('#help')).includes('Employees'));
  DT_NOW_ = null;
  finish();
  const failed = results.filter(r => r.startsWith('FAIL')).length || errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED');
  await b.close(); process.exit(failed ? 1 : 0);
})();
function hm2(v) { return Utilities.formatDate(new Date(v), 'Asia/Kolkata', 'HH:mm'); }
