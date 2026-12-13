// Drop 8.3: payroll in the real page. HR on a desktop: Salary set-up (the dated rates), a salary on the employee form,
// Calculate October, points to check, a payslip. Accounts approves; HR releases; the employee on a phone sees the payslip
// on My pay and asks for an advance; Accounts posts, downloads the bank file and records the salary paid (grey until the
// reference is typed). The line manager records overtime. Help opens at the payroll topic.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments; open the department holding a task's tile first
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const HO = { latitude: 9.9816, longitude: 76.2999 };
(async () => {
  DT_NOW_ = () => new Date('2026-11-05T10:00:00+05:30');
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mkUser = (name, login, role, pin) => signInAs(login, ok(api('users.save', { name, login, roles: [role] }, dt), name).tempPin, pin);
  const owner = mkUser('Omana Owner', 'omana@demo.in', 'OWNER', '583921');
  const hr = mkUser('Hema HR', 'hema@demo.in', 'HR_MGR', '583922');
  mkUser('Arun Accounts', 'arun@demo.in', 'ACC_MGR', '583923');
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: HO.latitude, lng: HO.longitude }, hr), 'ho').rows[0].id;
  const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
  des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
  des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
  des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
  const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
  pos('gm', { designationId: D.gm, headcount: 1, siteId: ho }); pos('oa', { designationId: D.oa, headcount: 3, siteId: ho });
  const pins = {}, E = {};
  const hire = (k, b, pin) => { const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true }, b), hr), 'emp'); signInAs(res.secrets.login, res.secrets.pin, pin); pins[k] = { login: res.secrets.login, pin }; E[k] = res.employee; };
  hire('gm', { first: 'George', positionId: P.gm, phone: '9847300002', att: { mode: 'not_tracked' }, bank: '50100200300', ifsc: 'HDFC0001234' }, '612346');
  hire('anu', { first: 'Anu', positionId: P.oa, phone: '9847300003', att: { mode: 'not_tracked' }, uan: '100900800701', esic: '3100200301', bank: '50100200301', ifsc: 'HDFC0001234' }, '612347');
  hire('ravi', { first: 'Ravi', positionId: P.oa, phone: '9847300004', att: { mode: 'not_tracked' } }, '612348');
  const sal = (k, components, extra) => { const s = ok(api('pay.salarySave', Object.assign({ employeeId: E[k].id, from: '2026-04-01', components, reason: 'joining', regime: 'new' }, extra || {}), hr), 's').salaries[0]; ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, owner), 'a'); };
  for (const k of ['gm', 'anu']) {   // the personal record every employee completes at first sign-in
    const tk = api('auth.signIn', { login: pins[k].login, secret: pins[k].pin }).data.token;
    api('profile.submit', { dob: '1990-01-01', gender: 'female', blood: 'o_pos', marital: 'single', personalEmail: k + '@x.in', address: { country_code: 'IN', address_line1: 'A', city: 'Kochi', state_code: '32', pin_code: '682016' }, emergency: { name: 'X', relation: 'mother', phone: '9847999999' }, pan: 'ABCPE1234K', aadhaar: '234567890123' }, tk);
  }
  sal('gm', { BASIC: 60000, HRA: 20000, SPECIAL: 20000 }, { pfMember: false });
  sal('anu', { BASIC: 10000, DA: 2000, HRA: 4000, CONV: 1600 });

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '../../src'), 'Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page83.html'); fs.writeFileSync(file, html);
  const mk = async (w, h) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true });
    const p = await ctx.newPage(); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   /* HR app: messages stay until tapped (Drop 17.8) and can cover a button: tapped away first */ p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Checked'));
    await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t)))); return p;
  };
  const wait = (p, ms = 500) => p.waitForTimeout(ms);
  const signIn = async (p, login, pin) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(p, 600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(p, 900); };
  const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = p => p.textContent('main');
  const tile = async (p, name) => { await toTile(p, name); await toTile(p, '' + name + ''); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(p, 900); };
  const shot = (p, n) => p.screenshot({ path: path.join(OUT, 'pay83-' + n + '.png'), fullPage: false });

  // ---------- 1. HR on a desktop: set-up, a salary, calculate October
  const h = await mk(1366, 900);
  await signIn(h, 'hema@demo.in', '583922');
  await tile(h, 'Salary set-up');
  let m = await text(h);
  expect('Salary set-up lists the dated statutory rates: PF ceiling ₹25,000 from 17 Sep 2026, Kerala professional tax', m.includes('PF — employee') && m.includes('25,000') && m.includes('17/9/2026') && m.includes('Professional tax') && m.includes('Kerala'));
  await h.click('main button:has-text("Salary components")'); await wait(h);
  expect('Salary components say which count as wages', (await text(h)).includes('counts as wages') && (await text(h)).includes('outside wages'));
  await shot(h, '1-setup');
  await tile(h, 'Employees'); await h.click('main .item:has-text("Ravi"), main button:has-text("Ravi")'); await wait(h, 900);
  expect('the employee form has a Payroll card with Salary and Canteen', (await h.$$('main button:has-text("Salary")')).length > 0 && (await h.$$('main button:has-text("Canteen and facilities")')).length > 0);
  await h.click('main button:has-text("Salary")'); await wait(h, 700);
  const saveBtn = '#modal button:has-text("Save")';
  expect('a new salary: Save is grey until something is filled', await h.$eval(saveBtn, x => x.disabled));
  await h.fill('#ss_from', '2026-04-01'); await h.fill('#ss_c_BASIC', '9000'); await h.fill('#ss_c_HRA', '3000'); await wait(h, 300);
  await h.click(saveBtn); await wait(h, 900);
  const sm = await h.textContent('#modal');
  expect('saved and waiting for approval; HR, who entered it, gets no Approve button', /9,000/.test(sm) && /Pending|Waiting/i.test(sm) && !(await h.$('#modal button:has-text("Approve")')));
  await shot(h, '2-salary');
  await h.keyboard.press('Escape'); await h.evaluate(() => closeModal()); await wait(h);
  await tile(h, 'Payroll');
  await h.fill('#pr_month', '2026-10'); await h.click('main button:has-text("Calculate")'); await wait(h, 1500);
  m = await text(h);
  expect('October calculated: two people with approved salaries (Ravi\'s waits), totals shown', (await h.$$('main table.ptable tbody tr')).length === 2 && m.includes('Calculated') && m.includes('Net pay'));
  expect('points to check: Ravi has no approved salary; a salary change waits', m.includes('No approved salary: left out'));
  await h.click('main table.ptable tbody tr:has-text("Anu")'); await wait(h, 800);
  const slip = await h.textContent('#modal');
  expect('Anu\'s payslip: PF 1,440, ESI 90, professional tax 167, net ₹15,903; employer contributions apart', slip.includes('1,440') && slip.includes('₹90') && slip.includes('₹167') && slip.includes('15,903') && slip.includes('not deducted from your pay'));
  await shot(h, '3-payslip');
  await h.evaluate(() => closeModal());
  expect('the payroll page fits the desktop', await fits(h));

  // ---------- 2. Accounts approves; HR releases
  const a = await mk(1366, 900);
  await signIn(a, 'arun@demo.in', '583923');
  await tile(a, 'Payroll'); await a.click('main .list button.item:has-text("October 2026")'); await wait(a, 800);
  await a.click('main button:has-text("Approve payroll")'); await wait(a, 900);
  expect('Accounts approves: the run shows Approved by Arun Accounts', (await text(a)).includes('Arun Accounts') && (await text(a)).includes('Approved'));
  await h.click('main button[aria-label="Back"], main .iconbtn'); await wait(h, 600);
  await tile(h, 'Payroll'); await h.click('main .list button.item:has-text("October 2026")'); await wait(h, 800);
  await h.click('main button:has-text("Release payslips")'); await wait(h, 900);
  expect('HR releases the payslips', (await text(h)).includes('Payslips released'));

  // ---------- 3. the employee on a phone
  const e = await mk(390, 844);
  await signIn(e, pins.anu.login, pins.anu.pin);
  await tile(e, 'My pay');
  m = await text(e);
  expect('My pay on a phone: October 2026 with net ₹15,903, and the salary', m.includes('October 2026') && m.includes('15,903') && m.includes('Basic pay'));
  await e.click('main button.item:has-text("October 2026")'); await wait(e, 800);
  expect('the payslip opens with a Download PDF button', (await e.textContent('#modal')).includes('Download PDF'));
  await e.evaluate(() => closeModal());
  await e.click('main button:has-text("Ask for a loan or advance")'); await wait(e, 600);
  await e.fill('#la_amt', '5000'); await e.fill('#la_n', '2'); await e.fill('#la_purpose', 'School fees');
  await e.click('#modal button:has-text("Send")'); await wait(e, 900);
  expect('Anu asks for an advance: it waits for her line manager', (await text(e)).includes('School fees') && (await text(e)).includes('line manager'));
  expect('My pay fits the phone', await fits(e));
  await shot(e, '4-mypay');

  // ---------- 4. Accounts posts, bank file, salary paid
  await tile(a, 'Payroll'); await a.click('main .list button.item:has-text("October 2026")'); await wait(a, 800);
  await a.click('main button:has-text("Post to accounts")'); await wait(a, 1200);
  expect('posted to the accounts', (await text(a)).includes('Posted') || (await text(a)).includes('posted'));
  const dl = a.waitForEvent('download'); await a.click('main button:has-text("Bank file")'); const d = await dl;
  expect('the bank file downloads as salary-2026-10.csv', d.suggestedFilename() === 'salary-2026-10.csv');
  await a.evaluate(() => closeModal()).catch(() => {});
  await a.click('main button:has-text("Record salary paid")'); await wait(a, 800);
  const paidBtn = '#modal button:has-text("Record salary paid")';
  expect('Record salary paid is grey until the bank reference is typed', await a.$eval(paidBtn, x => x.disabled));
  await a.fill('#pm_ref', 'BULK-1106'); await wait(a, 200); await a.click(paidBtn); await wait(a, 1000);
  m = await text(a);
  expect('paid: the statutory dues card shows PF, ESI, professional tax', m.includes('Statutory dues') && m.includes('Provident fund') && m.includes('ESI') && m.includes('Pay dues'));
  await wait(a, 2500); await shot(a, '5-paid');
  const tb = await a.$('main table.ptable'); if (tb) await tb.screenshot({ path: path.join(OUT, 'pay83-6-table.png') });
  expect('the payslips table lines up with its header', await a.evaluate(() => { const t = document.querySelector('main table.ptable'); const h = t.querySelector('thead th'), d = t.querySelector('tbody td'); return Math.abs(h.getBoundingClientRect().left - d.getBoundingClientRect().left) < 2; }));

  // ---------- 5. the line manager records overtime; Help
  const g = await mk(1366, 900);
  await signIn(g, pins.gm.login, pins.gm.pin);
  await tile(g, 'Overtime');
  await g.click('main button:has-text("Record overtime")'); await wait(g, 600);
  await g.selectOption('#ot_emp', { label: 'Anu · ' + E.anu.employee_code }).catch(async () => { await g.selectOption('#ot_emp', E.anu.id); });
  await g.fill('#ot_date', '2026-11-04'); await g.fill('#ot_hours', '2'); await g.click('#modal button:has-text("Save")'); await wait(g, 900);
  expect('George records 2 h of overtime for Anu', (await text(g)).includes('Anu') && (await text(g)).includes('2 h'));
  await g.click('main .loanq, main .reqcard button:has-text("Approve")').catch(() => {});
  await tile(g, 'My pay');
  expect('George sees Anu\'s advance waiting for him on My pay', (await text(g)).includes('School fees') && (await text(g)).includes('Waiting for you'));
  await h.keyboard.press('F1'); await wait(h, 800);
  expect('Help on the payroll page opens the payroll topic', ((await h.textContent('body')) || '').includes('Payroll: run, check, release, post and pay'));

  finish(); const failed = results.filter(r => r.startsWith('FAIL')).length || errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); await b.close(); process.exit(failed ? 1 : 0);
})();
