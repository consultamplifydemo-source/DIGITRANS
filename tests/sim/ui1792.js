// Drop 17.9.2 on screen, phone width: the Checklists page has a start date, Target and Sample size; they are saved and come back
// when the checklist is opened again; the page fits a phone in Malayalam.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
  const pin = ok(api('users.save', { name: 'Ravi Admin', login: 'ravi1792u@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'u').tempPin; signInAs('ravi1792u@demo.in', pin, '583920');
  const inTwo = new Date(Date.now() + 19800000 + 2 * 864e5).toISOString().slice(0, 10);
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1792.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'ravi1792u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  // ---------- a new dispatch checklist with a number point
  await p.evaluate(() => go('checklistsAll')); await wait(700);
  await p.evaluate(() => { S.clEd = { kind: 'dispatch', scope: 'all', params: [{ mandatory: true, kind: 'number' }] }; go('checklistEdit'); }); await wait(700);
  expect('the start date box is there, today by default', await p.$('#ce_from') !== null && (await p.inputValue('#ce_from')).length === 10);
  expect('Target and Sample size boxes are there', await p.$('#ctg0') !== null && await p.$('#csm0') !== null);
  await p.fill('#ce_name', 'Dispatch weight'); await p.fill('#ce_from', inTwo);
  await p.fill('#cp0', 'Carton weight'); await p.fill('#cmn0', '10'); await p.fill('#cmx0', '20'); await p.fill('#ctg0', '15'); await p.fill('#csm0', '3');
  await p.evaluate(() => saveChecklistAny()); await wait(900);
  const cl = Store.find('mdm.item_checklist', c => c.name === 'Dispatch weight')[0], pm = cl && Store.find('mdm.item_check_param', x => x.item_checklist_id === cl.id)[0];
  expect('saved with the start date, target and sample size', cl && dtYmd_(cl.effective_from) === inTwo && Number(pm.target) === 15 && Number(pm.sample_size) === 3, [cl && cl.effective_from, pm]);
  // ---------- opened again: the values come back, and a new version keeps them
  await p.evaluate(() => go('checklistsAll')); await wait(700);
  const idx = await p.evaluate(() => S.cla.checklists.findIndex(c => c.name === 'Dispatch weight'));
  await p.evaluate(i => { S.clEd = JSON.parse(JSON.stringify(S.cla.checklists[i])); go('checklistEdit'); }, idx); await wait(700);
  expect('target and sample size come back on screen', await p.inputValue('#ctg0') === '15' && await p.inputValue('#csm0') === '3', [await p.inputValue('#ctg0'), await p.inputValue('#csm0')]);
  await p.evaluate(() => saveChecklistAny()); await wait(900);
  const v2 = Store.find('mdm.item_checklist', c => c.name === 'Dispatch weight').sort((a, c) => c.version_no - a.version_no)[0], pm2 = Store.find('mdm.item_check_param', x => x.item_checklist_id === v2.id)[0];
  expect('a new version saved from the screen keeps them', v2.version_no == 2 && Number(pm2.target) === 15 && Number(pm2.sample_size) === 3, pm2);
  // ---------- Malayalam on a phone
  await p.evaluate(() => new Promise(res => call('user.language', { lang: 'ml' }, res))); await p.goto('file://' + file); await wait(900);
  await p.evaluate(() => go('checklistsAll')); await wait(700);
  await p.evaluate(() => { S.clEd = { kind: 'dispatch', scope: 'all', params: [{ mandatory: true, kind: 'number' }] }; go('checklistEdit'); }); await wait(700);
  expect('fits a phone in Malayalam', await fits()); await p.screenshot({ path: path.join(OUT, 'a1792-1-ml.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
