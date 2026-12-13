// Drop 8.2.3 in the real page: Job roles (switch on, Update with a reason, switch off one a person holds: asked first), the rights
// of a role, the Users editor offering only roles that are on, the Designations tab keeping switched-off job designations aside.
// HR app: the 11 job roles of this app (call 13); the Training Coordinator stands for the full system's Quality Inspector
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments; open the department holding a task's tile first
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = ok(api('users.save', { name: 'Client Super', login: 'super@demo.in', roles: ['CLIENT_SUPER'] }, dt), 's').tempPin; signInAs('super@demo.in', pin, '583920');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page823.html'); fs.writeFileSync(file, html);
  const dialogs = [];
  const mk = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h } }); const p = await c.newPage(); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   /* HR app: messages stay until tapped (Drop 17.8) and can cover a button: tapped away first */ p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
    await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t)))); return p; };
  const wait = (p, ms = 500) => p.waitForTimeout(ms);
  const signIn = async (p, login, pn) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(p, 600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pn); await p.keyboard.press('Enter'); await wait(p, 900); };
  const tile = async (p, name) => { await toTile(p, name); await toTile(p, '' + name + ''); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(p, 900); };
  const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const st = (p, sel) => p.evaluate(s => { const x = document.querySelector(s); return !x || x.offsetParent === null ? 'gone' : x.disabled ? 'grey' : 'on'; }, sel);

  const d = await mk(1366, 900);
  await signIn(d, 'super@demo.in', '583920');
  await tile(d, 'Job roles');
  expect('the page lists job roles by department, with system roles always on', (await d.$$('main .item[data-role]')).length === 27 &&   /* HR app: 16 system roles and 11 job roles; the two Super admins and Employee are not listed, as in the full system */  (await d.textContent('main')).includes('Always on') && (await d.textContent('main')).includes('Training Coordinator'));
  expect('all job roles start off: 0 / 11', (await d.textContent('.banner')).includes('0 / 11'));
  expect('no Update until something is switched', (await st(d, '#jrApply')) === 'gone');
  await d.fill('#jr_q', 'training'); await wait(d, 600);
  expect('search narrows the list', (await d.$$('main .item[data-role]')).length <= 3);
  await d.click('main .item[data-role="TRAINING_COORD"] .switch'); await wait(d, 300);
  expect('switching shows the Update bar with what will change', (await st(d, '#jrApply')) === 'on' && (await d.textContent('#jrbar')).includes('Turn on 1'));
  await d.screenshot({ path: path.join(OUT, 'a823-1-jobroles.png') });
  await d.click('#jrApply'); await wait(d, 700);
  expect('Update without a reason is refused and the bar stays', (await st(d, '#jrApply')) === 'on');
  await d.fill('#jr_why', 'We run training'); await d.click('#jrApply'); await wait(d, 900);
  expect('Updated: the bar goes and the role is on', (await st(d, '#jrApply')) === 'gone' && await d.$eval('main .item[data-role="TRAINING_COORD"] .switch', x => x.classList.contains('on')));
  await d.click('main .item[data-role="TRAINING_COORD"] .iconbtn'); await wait(d, 700);
  expect('the rights of the role in plain words', (await d.textContent('.sheet')).includes('Training'));
  await d.click('.sheet .mhead .iconbtn'); await wait(d, 200);
  // give it to someone, then switch it off
  ok(api('users.save', { name: 'Quinn Trainer', login: 'quinn@demo.in', roles: ['TRAINING_COORD'] }, dt), 'q');
  await d.evaluate(() => PAGES.jobRoles()); await wait(d, 800);
  await d.fill('#jr_q', 'training'); await wait(d, 600);
  expect('the role shows who holds it', (await d.textContent('main .item[data-role="TRAINING_COORD"]')).includes('1 people hold it'));
  await d.click('main .item[data-role="TRAINING_COORD"] .switch'); await d.fill('#jr_why', 'Outsourced'); await d.click('#jrApply'); await wait(d, 1000);
  expect('switching off a role someone holds asks first, naming them; then it is off', dialogs.some(m => /Quinn Trainer/.test(m)) && !(await d.$eval('main .item[data-role="TRAINING_COORD"] .switch', x => x.classList.contains('on'))));
  // users: only roles that are on
  await d.evaluate(() => go('users', true)); await wait(d, 700);
  await d.click('main .item:has-text("Client Super") .iconbtn[onclick^="editUser"]').catch(() => {}); await wait(d, 300);
  await d.evaluate(() => go('users', true)); await wait(d, 700);
  await d.click('main button.btn:has-text("New")'); await wait(d, 600);
  const grid = await d.textContent('#rolegrid');
  expect('a new user can be given only roles that are on (no Training Coordinator, no Payroll Executive)', grid.includes('HR Executive') && !grid.includes('Training Coordinator') && !grid.includes('Payroll Executive'));
  // designations
  await d.evaluate(() => { if (document.querySelector('.sheet')) closeModal(); S.ocTab = 'des'; go('orgChart', true); }); await wait(d, 900);
  const before = (await d.$$('main .card.list .item')).length;
  expect('the Designations tab keeps switched-off job designations aside, with a button to show them', (await d.textContent('main')).includes('Show job-role designations that are off'));
  await d.click('main button:has-text("Show job-role designations that are off")'); await wait(d, 500);
  expect('shown on request, marked as job roles', (await d.$$('main .card.list .item')).length >= before + 10 &&   // HR app: 11 job designations, not 75
    (await d.textContent('main')).includes('Job role'));
  // phone
  const p = await mk(390, 844);
  await signIn(p, 'super@demo.in', '583920');
  await tile(p, 'Job roles');
  expect('phone: nothing sideways', await fits(p));
  await p.screenshot({ path: path.join(OUT, 'a823-2-phone.png') });
  results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none');
  const failed = results.filter(r => r.startsWith('FAIL')).length || errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED');
  await b.close(); process.exit(failed ? 1 : 0);
})();
