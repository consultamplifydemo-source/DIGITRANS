// Drop 19.17 on screen, phone width, Malayalam: the Accountant moves ₹3,000 from General expenses to Staff welfare from December on an
// approved budget; the GM approves it on the budget; the lines show ₹9,000 and ₹3,000.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const acct = mk('Biju', 'biju1917u@demo.in', ['ACCOUNTANT']), gm = mk('Gita', 'gita1917u@demo.in', ['GM']);
  ok(api('user.language', { lang: 'ml' }, acct), 'ml'); ok(api('user.language', { lang: 'ml' }, gm), 'ml2');
  const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], year = ok(api('bud.home', {}, acct), 'h').now;
  let bud = ok(api('bud.save', { year, name: 'Office', lines: [{ ledgerId: led('5530').id, months: Array(12).fill(1000) }] }, acct), 's');
  bud = ok(api('bud.submit', { id: bud.id, version: bud.version }, acct), 'sub'); bud = ok(api('bud.decide', { id: bud.id, version: bud.version, decision: 'approve' }, gm), 'ok');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1917.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const login = async who => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700); await p.fill('#login', who); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000); };
  const open = async () => { await p.evaluate(() => go('budgets')); await wait(1200); await p.evaluate(id => call('bud.get', { id: id }, function (b) { S.bv = b; go('budgetView'); }), bud.id); await wait(1200); };
  await login('biju1917u@demo.in'); await open();
  expect('the approved budget offers Move between ledgers, in Malayalam', (await p.textContent('#app')).includes('തുക മറ്റൊരു ലെഡ്ജറിലേക്ക്'));
  await p.evaluate(() => budMove()); await wait(500);
  await p.selectOption('#bm_f', led('5530').id); await p.evaluate(() => budMoveTo()); await wait(200);
  await p.selectOption('#bm_t', led('5510').id); await p.selectOption('#bm_m', '9'); await p.fill('#bm_a', '3000'); await p.fill('#bm_r', 'Staff tea from December');
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1917-1-move.png'), fullPage: true });
  await p.evaluate(() => saveBudMove()); await wait(1500);
  expect('the move waits for approval on the budget', (await p.textContent('#app')).includes('ലെഡ്ജറുകൾക്കിടയിൽ മാറ്റിയത്') && (await p.textContent('#app')).includes('3,000'));
  await login('gita1917u@demo.in'); await open();
  await p.evaluate(() => budMoveDecide(S.bv.moves[0].id, 'approve')); await wait(1500);
  const t = await p.textContent('#app');
  expect('approved: General expenses ₹9,000 and Staff welfare ₹3,000', t.includes('9,000') && t.includes('Staff welfare'), t.slice(0, 500));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1917-2-approved.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
