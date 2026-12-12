// Drop 10.2.1 in the real page, on a phone: Anu claims a client visit (bus ₹350 with the ticket, scooter 42 km × ₹5 = ₹210);
// George, her line manager, approves; Arun in Accounts allows ₹300 for the bus with a reason and repays it with the salary;
// Anu's list in Malayalam.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const owner = user('Omana Owner', 'omana@demo.in', ['OWNER'], '371820');
  const hr = user('Hema HR', 'hema@demo.in', ['HR_MGR'], '482931');
  user('Arun Accounts', 'arun@demo.in', ['ACC_MGR'], '593042');
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
  des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
  des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
  des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
  const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'ho').rows.find(s => s.name === 'Head office').id;
  const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
  pos('md', { designationId: D.md, headcount: 1, siteId: ho }); pos('gm', { designationId: D.gm, headcount: 1, siteId: ho }); pos('oa', { designationId: D.oa, headcount: 2, siteId: ho });
  const L = {}, PIN = { gm: '604417', anu: '715528' };
  const hire = (k, b) => { const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true }, b), hr), 'emp ' + k); L[k] = res.secrets.login; signInAs(res.secrets.login, res.secrets.pin, PIN[k]); return res.employee; };
  hire('gm', { first: 'George', positionId: P.gm, phone: '9847300002', joined: '2024-06-01' });
  const anu = hire('anu', { first: 'Anu', positionId: P.oa, phone: '9847300004', att: { mode: 'not_tracked' } });
  const day = n => dtYmd_(dtAddDays_(dtDay_(), n));

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1021.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   /* HR app: messages stay until tapped (Drop 17.8) and can cover a button: tapped away first */ p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Not needed'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a1021-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.textContent('main');

  // ---------- 1. Anu claims
  await signIn(L.anu, PIN.anu);
  const tl = ok(api('me', {}, signInAs(L.anu, PIN.anu)), 'me').tiles.map(x => x.a);
  expect('Anu has Expense claims and not Quality claims', tl.includes('exp_claims') && !tl.includes('claims'));
  await p.evaluate(() => go('expClaims')); await wait(900);
  await p.click('button:has-text("New claim")'); await wait(700);
  await p.fill('#ecf_purpose', 'Client visit, Thrissur');
  await p.fill('#ecl_d0', day(-3)); await p.fill('#ecl_t0', 'Bus Kochi–Thrissur and back'); await p.fill('#ecl_a0', '350');
  await p.setInputFiles('#app input[type=file] >> nth=0', { name: 'bus ticket.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 bus') }); await wait(600);
  await p.click('button:has-text("Add an expense")'); await wait(500);
  await p.selectOption('#ecl_k1', 'own_vehicle'); await wait(500);
  await p.fill('#ecl_t1', 'Scooter to the bus stand and the client'); await p.fill('#ecl_km1', '42'); await p.dispatchEvent('#ecl_km1', 'input'); await wait(300);
  expect('42 km shows ₹210 and the total ₹560 as it is typed', (await p.textContent('#ecl_own1')).includes('210') && (await p.textContent('#ecl_tot')).includes('560'));
  expect('fits a phone', await fits());
  await shot('1-form');
  await p.click('button:has-text("Send the claim")'); await wait(1200);
  const c = Store.find('fin.expense_claim', x => x.employee_id === anu.id)[0];
  expect('sent: ₹560 waiting for the line manager, the ticket filed', !!c && Number(c.total_claimed) === 560 && c.status === 'pending' && (await main()).includes('line manager') &&
    JSON.parse(Store.find('fin.expense_claim_line', l => l.expense_claim_id === c.id && l.kind === 'travel')[0].attachments).length === 1);
  await shot('2-sent');

  // ---------- 2. George approves
  await signIn(L.gm, PIN.gm);
  await p.evaluate(() => go('expClaims')); await wait(900);
  expect('George sees it to decide', (await main()).includes(c.claim_no));
  await p.click('button:has-text("' + c.claim_no + '")'); await wait(900);
  await p.click('main button:has-text("Approve")'); await wait(1000);
  expect('now with Accounts', Store.get('fin.expense_claim', c.id).route.split(',')[Number(Store.get('fin.expense_claim', c.id).stage)] === 'accounts');

  // ---------- 3. Accounts allows ₹300 for the bus and repays with the salary
  await signIn('arun@demo.in', '593042');
  await p.evaluate(id => eclOpen(id), c.id); await wait(900);
  await p.fill('#ecl_ok0', '300'); await p.fill('#ecl_rs0', 'The ticket shows ₹300');
  expect('fits a phone', await fits());
  await shot('3-accounts');
  await p.click('main button:has-text("Approve")'); await wait(1200);
  let row = Store.get('fin.expense_claim', c.id);
  expect('approved ₹510 and posted', row.status === 'approved' && Number(row.total_approved) === 510 && !!row.journal_entry_id);
  await p.click('button:has-text("Repay with salary")'); await wait(1000);
  expect('to be repaid with the salary', Store.get('fin.expense_claim', c.id).status === 'with_salary' && (await main()).includes('With the next salary'));
  await shot('4-salary');

  // ---------- 4. in Malayalam
  ok(api('user.language', { lang: 'ml' }, signInAs(L.anu, PIN.anu)), 'ml');
  await signIn(L.anu, PIN.anu);
  await p.evaluate(() => go('expClaims')); await wait(900);
  const t = await p.textContent('body');
  expect('Malayalam: Expense claims, New claim, My claims', t.includes('ചെലവ് ക്ലെയിമുകൾ') && t.includes('പുതിയ ക്ലെയിം') && t.includes(c.claim_no));
  expect('fits a phone in Malayalam', await fits());
  await shot('5-ml');
  await b.close();
  finish();
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1; console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
