// Drop 8.4: recruitment in the real pages. HR on a desktop adds a candidate (a repeat phone is flagged) and moves them on; the
// supervisor on a phone scores an interview; HR works out an offer above the range; the Owner approves it; the candidate's link page on
// a phone (consent, read, accept with a joining date, in Malayalam too); an outside interviewer's link page (confidentiality first, a
// scorecard); HR makes the joining and sees the one-time sign-in and the onboarding checklist.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments; open the department holding a task's tile first
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  DT_NOW_ = () => new Date('2026-11-16T10:00:00+05:30');
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mkUser = (name, login, role, pin) => signInAs(login, ok(api('users.save', { name, login, roles: [role] }, dt), name).tempPin, pin);
  const owner = mkUser('Omana Owner', 'omana@demo.in', 'OWNER', '583921');
  const hr = mkUser('Hema HR', 'hema@demo.in', 'HR_MGR', '583922');
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const fac = ok(api('worksites.save', { name: 'Factory', kind: 'factory', line1: 'KINFRA', city: 'Kochi', state: '32', pin: '682030', lat: 10.0159, lng: 76.3419, radius: 200 }, hr), 'fac').rows[0].id;
  const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
  des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
  des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
  des('sup', { title: 'Production Supervisor', dept: 'D5', level: 'L3', reportsTo: D.gm });
  des('op', { title: 'Machine Operator', dept: 'D5', level: 'L4', reportsTo: D.sup });
  const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
  pos('gm', { designationId: D.gm, headcount: 1, siteId: fac }); pos('sup', { designationId: D.sup, headcount: 1, siteId: fac }); pos('op', { designationId: D.op, headcount: 2, siteId: fac });
  const res = ok(api('employees.save', { first: 'Sunil', type: 'permanent', joined: '2024-06-01', positionId: P.sup, phone: '9847300002', giveAccess: true, att: { mode: 'not_tracked' } }, hr), 'sup');
  const supTok = signInAs(res.secrets.login, res.secrets.pin, '612347'), supEmp = res.employee;
  api('profile.submit', { dob: '1990-01-01', gender: 'male', blood: 'o_pos', marital: 'single', personalEmail: 'sunil@x.in', address: { country_code: 'IN', address_line1: 'A', city: 'Kochi', state_code: '32', pin_code: '682016' }, emergency: { name: 'X', relation: 'mother', phone: '9847999999' }, pan: 'ABCPE1234K', aadhaar: '234567890123' }, supTok);
  const req = ok(api('rec.reqSave', { positionId: P.op, headcount: 2, reason: 'new', justification: 'Second shift', type: 'permanent', ctcMin: 240000, ctcMax: 330000, target: '2026-12-01' }, supTok), 'req').requisitions[0];
  ok(api('rec.reqDecide', { id: req.id, version: req.version, decision: 'approve' }, owner), 'approve');
  let ravi = ok(api('rec.candSave', { requisitionId: req.id, name: 'Ravi Kumar', phone: '9846011111', source: 'walk_in', expectedCtc: 300000, notes: 'Strong on CNC' }, hr), 'ravi');
  const mv = () => { ravi = ok(api('rec.move', { id: ravi.id, version: Store.get('hr.candidate', ravi.id).version, direction: 'forward', outcome: 'passed' }, hr), 'mv'); };
  mv(); mv(); mv();
  ok(api('rec.schedule', { id: ravi.id, at: '2026-11-18T11:00:00+05:30', mode: 'in_person', venue: 'Factory office', interviewerId: supEmp.id }, hr), 'sched');
  const meera = ok(api('rec.candSave', { requisitionId: req.id, name: 'Meera Nair', phone: '9846022222', source: 'job_portal' }, hr), 'meera');
  ok(api('rec.close', { id: meera.id, version: meera.version, action: 'reject', reason: 'experience', note: '' }, hr), 'rej');
  const ext = ok(api('rec.extSave', { name: 'Dr Mathew', organisation: 'CNC Institute', phone: '9847055555', expires: '2026-11-30' }, hr), 'ext').rows[0];
  ok(api('rec.schedule', { id: ravi.id, at: '2026-11-19T15:00:00+05:30', mode: 'video', externalId: ext.id }, hr), 'sched2');
  const xtok = ok(api('rec.extLink', { id: ext.id }, hr), 'xl').url.split('?x=')[1];

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '../../src'), 'Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page84.html'); fs.writeFileSync(file, html);
  const portal = (kind, token) => { const f = path.join(OUT, 'page84' + kind + '.html'); fs.writeFileSync(f, fs.readFileSync(path.join(process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '../../src'), 'Portal.html'), 'utf8').replace("'<?= kind ?>'", "'" + kind + "'").replace("'<?= token ?>'", "'" + token + "'").replace('<script>', shim)); return f; };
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
  const shot = (p, n) => p.screenshot({ path: path.join(OUT, 'a84-' + n + '.png'), fullPage: false });

  // ---------- 1. HR on a desktop
  const h = await mk(1366, 900);
  await signIn(h, 'hema@demo.in', '583922');
  await tile(h, 'Recruitment');
  let m = await text(h);
  expect('HR sees candidates by stage: Ravi under Interview 1', m.includes('Interview 1') && m.includes('Ravi Kumar'));
  await shot(h, '1-candidates');
  await h.click('main button:has-text("Add candidate")'); await wait(h, 600);
  await h.fill('#rc_name', 'Meera N'); await h.fill('#rc_phone', '9846022222'); await h.press('#rc_phone', 'Tab'); await wait(h, 900);
  const chkTxt = await h.textContent('#rc_check');
  expect('a phone that applied before is flagged with the waiting period', chkTxt.includes('Applied before') && chkTxt.includes('waiting period runs until ' + (() => { const d = new Date(Date.now() + 5.5 * 3600e3); d.setUTCMonth(d.getUTCMonth() + 6); return d.toISOString().slice(0, 10); })()));
  await shot(h, '2-repeat');
  await h.fill('#rc_name', 'Anil Varghese'); await h.fill('#rc_phone', '9846055555'); await h.selectOption('#rc_src', 'referral'); await wait(h, 200);
  await h.click('#modal button:has-text("Save")'); await wait(h, 1000);
  m = await text(h);
  expect('saved: the candidate page opens at Application received', m.includes('Anil Varghese') && m.includes('Application received'));
  await h.click('main button:has-text("Next stage")'); await wait(h, 500); await h.click('#modal button:has-text("OK")'); await wait(h, 900);
  expect('Next stage moves Anil to Screening and the history says so', (await h.textContent('main .card')).includes('✓ Application received') && (await text(h)).includes('Passed'));
  expect('the candidate page fits the desktop', await fits(h));

  // ---------- 2. the supervisor on a phone scores the interview
  const s = await mk(390, 844);
  await signIn(s, res.secrets.login, '612347');
  await tile(s, 'Recruitment');
  m = await text(s);
  expect('the supervisor sees Ravi under My interviews, with no candidate list of HR\'s', m.includes('Ravi Kumar') && m.includes('My interviews') && !m.includes('Meera'));
  await s.click('main button.item:has-text("Ravi Kumar")'); await wait(s, 900);
  m = await text(s);
  expect('the supervisor\'s view of Ravi: no HR notes or salary', !m.includes('Strong on CNC') && !m.includes('3,00,000'));
  await s.click('main button:has-text("Scorecard")'); await wait(s, 600);
  const n = await s.$$eval('#modal select', x => x.length);
  for (let i = 0; i < n - 1; i++) await s.selectOption('#sc_' + i, '4');
  await s.selectOption('#sc_rec', 'proceed'); await s.fill('#sc_com', 'Knows CNC'); await wait(s, 200);
  await s.click('#modal button:has-text("Send")'); await wait(s, 900);
  m = await text(s);
  expect('the scorecard is in: Line manager, average 4, Go ahead', m.includes('Sunil') && m.includes('Line manager') && /\b4\b/.test(m));
  expect('the candidate page fits the phone', await fits(s));
  await shot(s, '3-scorecard');

  // ---------- 3. the outside interviewer's link page
  const x = await mk(390, 844);
  await x.goto('file://' + portal('x', xtok)); await wait(x, 900);
  expect('the outside interviewer sees confidentiality first and nothing else', (await x.textContent('#app')).includes('Confidentiality') && !(await x.textContent('#app')).includes('Ravi'));
  await x.click('button:has-text("I accept")'); await wait(x, 900);
  m = await x.textContent('#app');
  expect('then only Ravi, with the interview time, and no salary or phone', m.includes('Ravi Kumar') && m.includes('Machine Operator') && !m.includes('9846011111') && !m.includes('300000'));
  const xn = await x.$$eval('details select', e => e.length);
  for (let i = 0; i < xn - 1; i++) await x.selectOption('#x0_' + i, '3');
  await x.selectOption('#x0_rec', 'proceed'); await x.click('details button:has-text("Send")'); await wait(x, 900);
  expect('the outside scorecard is kept', Store.find('hr.interview', i => i.external_interviewer_id === ext.id).length === 1);
  expect('the link page fits the phone', await fits(x));
  await shot(x, '4-outside');

  // ---------- 4. HR makes an offer above the range
  mv(); mv(); mv();
  await h.evaluate(id => recOpen(id), ravi.id); await wait(h, 900);
  await h.click('main button:has-text("Make an offer")'); await wait(h, 600);
  const offerBtn = '#modal button:has-text("Make an offer")';
  expect('Make an offer is grey until the salary is entered', await h.$eval(offerBtn, x => x.disabled));
  await h.fill('#of_c_BASIC', '15000'); await h.fill('#of_c_HRA', '6000'); await h.fill('#of_c_SPECIAL', '4000');
  await h.click('#modal button:has-text("Work out")'); await wait(h, 900);
  m = await h.textContent('#of_est');
  expect('worked out: take-home ₹22,369, cost to company ₹3,48,012 a year, above the range', m.includes('22,369') && m.includes('3,48,012') && m.includes('Above the requisition'));
  await shot(h, '5-offer');
  await h.click(offerBtn); await wait(h, 1200);
  m = await text(h);
  expect('the offer waits for approval', m.includes('Waiting for approval'));

  // ---------- 5. the Owner approves
  const o = await mk(1366, 900);
  await signIn(o, 'omana@demo.in', '583921');
  await tile(o, 'Recruitment');
  expect('the Owner has the offer waiting', (await text(o)).includes('Waiting for you') && (await text(o)).includes('Ravi Kumar'));
  await o.click('main button:has-text("Open")'); await wait(o, 900);
  await o.click('main button.mini:has-text("Approve")'); await wait(o, 1200);
  m = await text(o);
  expect('approved: the offer is issued with its letter; Ravi is at Offer sent', m.includes('Issued') && (await o.$$('main button[aria-label="PDF"]')).length === 1);

  // ---------- 6. the candidate's link page on a phone
  const ctok = ok(api('rec.portalLink', { id: ravi.id }, hr), 'cl').url.split('?c=')[1];
  const c = await mk(390, 844);
  await c.goto('file://' + portal('c', ctok)); await wait(c, 900);
  m = await c.textContent('#app');
  expect('the candidate sees their status and the consent request first', m.includes('Hello, Ravi Kumar') && m.includes('I agree') && !m.includes('Accept the offer'));
  await c.selectOption('#lang', 'ml'); await wait(c, 300);
  expect('the link page switches to Malayalam', (await c.textContent('#app')).includes('ഞാൻ സമ്മതിക്കുന്നു'));
  await c.selectOption('#lang', 'en'); await wait(c, 300);
  await c.click('button:has-text("I agree")'); await wait(c, 900);
  m = await c.textContent('#app');
  expect('after consent: the offer letter, Accept and Decline', m.includes('Read the offer letter') && m.includes('Accept the offer') && m.includes('Decline'));
  await shot(c, '6-candidate');
  await c.fill('#c_join', '2026-12-01'); await c.click('button:has-text("Accept the offer")'); await wait(c, 900);
  expect('accepted on the phone with the joining date', (await c.textContent('#app')).includes('You accepted'));
  expect('the candidate page fits the phone', await fits(c));

  // ---------- 7. HR makes the joining
  await h.evaluate(id => recOpen(id), ravi.id); await wait(h, 900);
  m = await text(h);
  expect('HR sees the checklist made on acceptance', m.includes('Onboarding') && m.includes('required still open'));
  await h.click('main button:has-text("Joined: make the employee")'); await wait(h, 600);
  await h.click('#modal button:has-text("Joined: make the employee")'); await wait(h, 1500);
  m = await h.textContent('#modal');
  expect('the employee is made: code, sign-in name and a first PIN shown once', m.includes('Ravi') && m.includes('First PIN') && m.includes('Give these to the person yourself'));
  await shot(h, '7-joined');
  await h.evaluate(() => closeModal());
  const emp = Store.find('mdm.employee', e => e.first_name === 'Ravi')[0];
  expect('the employee exists on the operator position with an approved salary', emp && emp.position_id === P.op && Store.find('hr.salary_structure', x => x.employee_id === emp.id && x.status === 'approved').length === 1);
  await h.selectOption('main .item:has-text("Joining kit") select, main .item select >> nth=0', 'done').catch(() => {}); await wait(h, 800);

  // ---------- 8. Help
  await h.click('header button[aria-label="Help"], header .iconbtn:has(span:text-is("help"))').catch(() => {}); await wait(h, 800);
  const helpTxt = await h.evaluate(() => document.body.innerText);
  expect('Help opens at the recruitment topic', /Recruitment: from a vacancy to the first day/.test(helpTxt));

  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length || errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
