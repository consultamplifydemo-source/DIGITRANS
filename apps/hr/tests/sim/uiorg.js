// The org chart before any position is open (live 15 Nov 2026: two designations, the job-role designations off, no positions:
// the chart was blank). Now the chart shows the structure from the designations; job-role designations that are off sit behind a
// toggle, each on its reporting line; switching a job role on puts its designation on the structure.
// HR app: the 11 job roles of this app (call 13); the Training Coordinator stands for the full system's Quality Inspector
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pin = ok(api('users.save', { name: 'Client Super', login: 'super@demo.in', roles: ['CLIENT_SUPER'] }, dt), 's').tempPin; const sup = signInAs('super@demo.in', pin, '583920');
  const owner = Store.find('mdm.role', r => r.code === 'OWNER')[0].id;
  // as live: CEO and GM, both carrying the Owner role
  const ceo = ok(api('designations.save', { code: 'CEO', title: 'Chief Executive Officer', dept: 'D1', level: 'L1', grade: 1, head: true, role: owner }, sup), 'ceo').rows.find(x => x.title === 'Chief Executive Officer').id;
  ok(api('designations.save', { code: 'GM', title: 'General Manager', dept: 'D1', level: 'L2', grade: 2, head: true, reportsTo: ceo, role: owner }, sup), 'gm');
  setupAll(); ['mdm.designation', 'mdm.role'].forEach(f => Store.forget(f)); Store._memo = {};   // the upgrade fills the job designations' lines
  const des = Store.find('mdm.designation', d => /^JR-/.test(d.code));
  const gmId = Store.find('mdm.designation', d => d.code === 'GM')[0].id, byCode = c => des.find(d => d.code === 'JR-' + c);
  const b = await chromium.launch(), results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  expect('every job-role designation now has a reporting line', des.every(d => d.reports_to_designation_id));
  expect('Branch Manager reports to the General Manager designation (found by its name), Director to the CEO', byCode('BRANCH_MGR').reports_to_designation_id === gmId && byCode('DIRECTOR').reports_to_designation_id === ceo);
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(__dirname, 'pageorg.html'); fs.writeFileSync(file, html);
  const c = await b.newContext({ viewport: { width: 1366, height: 900 } }); const p = await c.newPage(); const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   /* HR app: messages stay until tapped (Drop 17.8) and can cover a button: tapped away first */ p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  await p.goto('file://' + file); await p.waitForTimeout(500);
  await p.fill('#login', 'super@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
  await p.click('#side .sl:has(span:text-is("Org chart"))'); await p.waitForTimeout(900);
  let m = await p.textContent('main');
  expect('with no positions the chart is not blank: it explains and shows the structure (CEO above GM)', /No positions are open yet/.test(m) && (await p.$$('main .ocn')).length === 2 && m.indexOf('Chief Executive Officer') < m.indexOf('General Manager'));
  await p.click('main button:has-text("Show job-role designations that are off")'); await p.waitForTimeout(500);
  expect('the 11 job-role designations show on request, greyed, on their lines', (await p.$$('main .ocn')).length === 13);
  await p.screenshot({ path: path.join(__dirname, 'aorg-1.png'), fullPage: false });
  ok(api('jobroles.apply', { changes: [{ code: 'TRAINING_COORD', on: true }], reason: 'We run training' }, sup), 'on');
  await p.click('main button:has-text("Structure")'); await p.waitForTimeout(800);
  await p.evaluate(() => { S.ocOff = false; drawOrgChart(); }); await p.waitForTimeout(300);
  m = await p.textContent('main');
  expect('a job role switched on shows on the structure (under its line)', (await p.$$('main .ocn')).length === 3 && m.includes('Training Coordinator'));
  results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none');
  const failed = results.filter(r => r.startsWith('FAIL')).length || errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); await b.close(); process.exit(failed ? 1 : 0);
})();
