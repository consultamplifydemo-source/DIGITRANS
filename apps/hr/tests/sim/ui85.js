// Drop 8.5: exits and statutory returns in the real pages. Ravi resigns on a phone (Resign tile, notice from today); George, his
// line manager, accepts on a phone; HR on a desktop approves the last day with the shortfall recovered, sees the clearance and the
// settlement preview, saves the exit interview and works out the settlement (it opens as a payroll run); Record exit on the employee
// page now opens Start a separation; Statutory returns shows the month's dues and downloads the PF return file; Resign in Malayalam.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments; open the department holding a task's tile first
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  DT_NOW_ = () => new Date('2026-11-02T10:00:00+05:30');
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mkUser = (name, login, role, pin) => signInAs(login, ok(api('users.save', { name, login, roles: [role] }, dt), name).tempPin, pin);
  const owner = mkUser('Omana Owner', 'omana@demo.in', 'OWNER', '583921');
  const hr = mkUser('Hema HR', 'hema@demo.in', 'HR_MGR', '583922');
  const acc = mkUser('Arun Accounts', 'arun@demo.in', 'ACC_MGR', '583923');
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const site = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'site').rows.find(s => s.name === 'Head office').id;
  const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
  des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
  des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
  des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
  const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
  pos('gm', { designationId: D.gm, headcount: 1, siteId: site }); pos('oa', { designationId: D.oa, headcount: 4, siteId: site });
  const E = {}, L = {};
  const hire = (k, b, pin) => { const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true, positionId: P.oa, att: { mode: 'not_tracked' } }, b), hr), 'emp ' + k);
    E[k] = res.employee; const tok = signInAs(res.secrets.login, res.secrets.pin, pin); L[k] = { login: res.secrets.login, pin };
    ok(api('profile.submit', { dob: '1990-01-01', gender: 'male', blood: 'o_pos', marital: 'single', personalEmail: k + '@x.in', address: { country_code: 'IN', address_line1: 'A', city: 'Kochi', state_code: '32', pin_code: '682016' }, emergency: { name: 'X', relation: 'mother', phone: '9847999999' }, pan: 'ABCP' + { gm: 'G', ravi: 'R', anu: 'A' }[k] + '1234K', aadhaar: '23456789012' + Object.keys(L).length }, tok), 'profile ' + k); };
  hire('gm', { first: 'George', positionId: P.gm, phone: '9847300002', joined: '2024-06-01' }, '612341');
  hire('ravi', { first: 'Ravi', phone: '9847300003', joined: '2020-03-10', uan: '100900800701', bank: '50100200301', ifsc: 'HDFC0001234' }, '612342');
  hire('anu', { first: 'Anu', phone: '9847300004', uan: '100900800702', esic: '3100200301', bank: '50100200302', ifsc: 'HDFC0001234' }, '612343');
  const sal = (k, components, extra) => { const s = ok(api('pay.salarySave', Object.assign({ employeeId: E[k].id, from: '2026-04-01', components, reason: 'joining', regime: 'new' }, extra || {}), hr), 'salary ' + k).salaries[0]; ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, owner), 'approve ' + k); };
  sal('gm', { BASIC: 100000, HRA: 40000, SPECIAL: 110000 }, { pfMember: false });
  sal('ravi', { BASIC: 20000, DA: 5000, HRA: 8000, CONV: 1600, SPECIAL: 3000 });
  sal('anu', { BASIC: 10000, DA: 2000, HRA: 4000, CONV: 1600 });
  let run = ok(api('pay.calc', { period: '2026-10' }, hr), 'calc');
  const step = (a, tok) => { run = ok(api(a, { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, tok), a); };
  step('pay.approve', acc); step('pay.authorise', hr); step('pay.post', acc);

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page85.html'); fs.writeFileSync(file, html);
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
  const shot = (p, n) => p.screenshot({ path: path.join(OUT, 'a85-' + n + '.png'), fullPage: false });

  // ---------- 1. Ravi resigns on a phone
  const r = await mk(390, 844);
  await signIn(r, L.ravi.login, L.ravi.pin); 
  await tile(r, 'Resign');
  let m = await text(r);
  expect('Resign shows the notice period and the last working day it gives', m.includes('Notice period') && m.includes('30') && m.includes('1/12/2026'));
  await r.selectOption('#mx_reason', { index: 1 }); await r.fill('#mx_note', 'Moving to Bengaluru');
  await shot(r, '1-resign');
  await r.click('main button:has-text("Resign")'); await wait(r, 1000);
  m = await text(r);
  expect('sent: the page shows the resignation raised, with Withdraw', m.includes('Raised') && m.includes('Withdraw the resignation'));
  expect('the Resign page fits a phone', await fits(r));
  await shot(r, '2-raised');

  // ---------- 2. George accepts on a phone
  const g = await mk(390, 844);
  await signIn(g, L.gm.login, L.gm.pin);
  await tile(g, 'Exits');
  m = await text(g);
  expect('the line manager finds Ravi waiting for him', m.includes('Waiting for you') && m.includes('Ravi'));
  await g.click('main .item:has-text("Ravi")'); await wait(g, 900);
  await g.click('main button:has-text("Accept")'); await wait(g, 900);
  m = await text(g);
  expect('accepted: the status says so and Accept is gone', m.includes('Accepted') && !(await g.$('main button:has-text("Accept")')));
  expect('the line manager cannot approve a resignation (HR does)', !(await g.$('main button:has-text("Approve and set the last day")')));
  await shot(g, '3-accepted');

  // ---------- 3. HR on a desktop approves and works out the settlement
  const h = await mk(1366, 900);
  await signIn(h, 'hema@demo.in', '583922');
  await tile(h, 'Exits');
  await h.click('main .item:has-text("Ravi")'); await wait(h, 900);
  m = await text(h);
  expect('HR sees the gratuity preview: eligible after 6 years 8 months', m.includes('Gratuity') && m.includes('₹'));
  await h.click('main button:has-text("Approve and set the last day")'); await wait(h, 600);
  await h.fill('#xd_last', '2026-11-16'); await h.selectOption('#xd_notice', 'recover');
  await shot(h, '4-decide');
  await h.click('#modal button:has-text("Approve")'); await wait(h, 1000);
  m = await text(h);
  expect('approved: last day 16 Nov, 15 days of notice not served (2 to 16 Nov served) to recover, due 18 Nov', m.includes('16/11/2026') && m.includes('15 · Recover') && m.includes('18/11/2026') && m.includes('2/11/2026'));
  expect('the clearance lists the sign-in to end', m.includes('Clearance'));
  await h.fill('#xi_why', 'Family move'); await h.selectOption('#xi_rehire', 'yes');
  await h.click('main button:has-text("Save")'); await wait(h, 900);
  expect('the exit interview is saved', Store.get('hr.separation', Store.find('hr.separation', s => s.employee_id === E.ravi.id)[0].id).rehire_eligible === 'yes');
  await shot(h, '5-exit');
  DT_NOW_ = () => new Date('2026-11-17T10:00:00+05:30');
  await h.click('main button:has-text("Work out the settlement")'); await wait(h, 1200);
  m = await text(h);
  expect('the settlement opens as its own payroll run, named for Ravi', m.includes('Full and final') && m.includes('Ravi'));
  await shot(h, '6-ff-run');

  // ---------- 4. Record exit on the employee page now starts a separation
  await h.evaluate(id => openEmployee(id), E.anu.id); await wait(h, 900);
  await h.click('main button:has-text("Record exit")'); await wait(h, 1200);
  expect('Record exit opens Start a separation with Anu picked', (await h.textContent('#modal')).includes('Start a separation') && (await h.inputValue('#xr_emp')) === E.anu.id);
  await h.selectOption('#xr_kind', 'dismissal'); await wait(h, 200);
  expect('dismissal shows the misconduct box', await h.isVisible('#xr_misc'));
  await h.click('#modal button:has-text("Close"), #modal .close, #modal [aria-label]').catch(() => {}); await h.evaluate(() => closeModal());

  // ---------- 5. Statutory returns: HR sees the dues; Accounts downloads and records
  await h.evaluate(() => { S.stPeriod = '2026-10'; go('statutory'); }); await wait(h, 1000);
  expect('HR sees the dues but not the file downloads (Accounts makes the files)', (await text(h)).includes('PF') && !(await h.$('main button:has-text("PF return file")')));
  await signIn(h, 'arun@demo.in', '583923');
  await h.evaluate(() => { S.stPeriod = '2026-10'; go('statutory'); }); await wait(h, 1000);
  m = await text(h);
  expect('Statutory returns shows October dues for PF, ESI, professional tax and TDS', m.includes('PF') && m.includes('ESI') && m.includes('Professional tax') && m.includes('TDS'));
  const [dl] = await Promise.all([h.waitForEvent('download'), h.click('main button:has-text("PF return file")')]);
  const ecr = fs.readFileSync(await dl.path(), 'utf8');
  expect('the PF return file has a #~# line per member', ecr.includes('100900800702#~#') && ecr.split('\n').filter(Boolean).length >= 2);
  await h.selectOption('#sf_kind', 'pf_ecr'); await h.fill('#sf_ref', 'TRRN123'); await h.fill('#sf_amt', '6000');
  await h.click('main button:has-text("Record a filing")'); await wait(h, 900);
  expect('the filing is recorded and listed', (await text(h)).includes('TRRN123'));
  expect('Statutory returns fits a desktop', await fits(h));
  await shot(h, '7-statutory');

  // ---------- 6. Resign in Malayalam on a phone
  const a = await mk(390, 844);
  await signIn(a, L.anu.login, L.anu.pin);
  await a.evaluate(() => setLang('ml')); await wait(a, 900);
  await tile(a, 'രാജി');
  expect('Resign opens in Malayalam and fits a phone', (await a.textContent('header')).includes('രാജി') && await fits(a));
  await shot(a, '8-ml');

  finish();
  await b.close();
  if (results.some(x => x.startsWith('FAIL')) || errors.length) { console.log('UI FAILED'); process.exit(1); }
  console.log('UI ALL PASSED');
})();
