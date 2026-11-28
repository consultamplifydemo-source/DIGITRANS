// Drop 19.15 on screen, phone width, Malayalam: a project task waits for another; the form lists the project's tasks under Starts after,
// and the task shows Waits for with no Start or Done.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  ok(api('modules.apply', { changes: [{ code: 'X5', on: true }] }, dt), 'X5');
  const gm = signInAs('gita1915u@demo.in', ok(api('users.save', { name: 'Gita', login: 'gita1915u@demo.in', roles: ['GM'] }, dt), 'u').tempPin, '583920');
  ok(api('user.language', { lang: 'ml' }, gm), 'ml');
  const me = ok(api('me', {}, gm), 'me').id;
  const pj = ok(api('tasks.projectSave', { name: 'Shop fit-out', leadId: me, members: [] }, gm), 'pj').project;
  const floor = ok(api('tasks.save', { title: 'Lay the floor', assigneeId: me, projectId: pj.id }, gm), 'f').task;
  const racks = ok(api('tasks.save', { title: 'Fix the racks', assigneeId: me, projectId: pj.id, after: [floor.id] }, gm), 'r').task;
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1915.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'gita1915u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(id => taskOpen(id), racks.id); await wait(1200);
  let t = await p.textContent('#app');
  expect('the task shows Waits for, in Malayalam, with the floor task', t.indexOf('ഇവയ്ക്കായി കാത്തിരിക്കുന്നു') >= 0 && t.indexOf('Lay the floor') >= 0, t.slice(0, 300));
  expect('no Start or Done while it waits', await p.evaluate(() => ![].some.call(document.querySelectorAll('button'), b => /tkMove('(done|in_progress)')/.test(b.getAttribute('onclick') || ''))));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1915-1-waits.png'), fullPage: true });
  await p.evaluate(pid => taskNew({ projectId: pid }), pj.id); await wait(1200);
  t = await p.textContent('#app');
  expect('the new task form lists the project tasks under Starts after', t.indexOf('ഇവ കഴിഞ്ഞ ശേഷം തുടങ്ങും') >= 0 && t.indexOf('Fix the racks') >= 0, t.slice(0, 300));
  await p.selectOption('#tf_pj', ''); await p.evaluate(() => tkAfterDraw()); await wait(200);
  expect('without a project the list goes', !(await p.$('#tf_aft')));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1915-2-form.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
