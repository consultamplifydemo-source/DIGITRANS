const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const b = await chromium.launch(), results = [], errors = [], expect = (n, c) => results.push((c ? 'PASS ' : 'FAIL ') + n), finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page' + path.basename(__filename, '.js') + '.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 900) => p.waitForTimeout(ms), fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), main = () => p.innerText('main'), shot = n => p.screenshot({ path: path.join(OUT, path.basename(__filename, '.js') + '-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(); await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const end = async () => { await b.close(); finish(); console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED'); };
  // Drop 12.6: due dates, the quarter and Corrections, on a phone.
  const acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930'), co = Store.all('mdm.company')[0].id, head = Store.find('mdm.branch', x => x.company_id === co)[0];
  Store.apply('mdm.branch', [], [{ id: head.id, row: Object.assign({}, head, { gstin: '32AAACD1234E1Z5', state_code: '32' }) }]); const s = Store.find('cfg.settings', x => x.key === 'gst.quarterly_from')[0]; Store.apply('cfg.settings', [], [{ id: s.id, row: Object.assign({}, s, { value: '2026-04' }) }]);
  await signIn('biju@demo.in', '582930'); await p.evaluate(() => { S.gs = { tab: 'r1', period: '2026-11' }; go('gstReturns'); }); await wait(); expect('a middle month: IFF and PMT-06', (await main()).includes('PMT-06') && (await main()).includes('IFF')); expect('fits a phone', await fits()); await shot('1');
  await p.click('.chips button:has-text("Corrections")'); await wait(400); expect('corrections', (await main()).includes('Correct a document')); await p.click('button[onclick="gsAmOpen()"]'); await wait(300); expect('nothing to correct yet', (await p.innerText('.sheet')).includes('Nothing yet') || (await p.innerText('body')).includes('What was wrong')); await p.evaluate(() => closeModal());
  await p.evaluate(() => { S.gs.d.amend.docs = [{ kind: 'buyer_gstin', id: 'x', no: 'INV/1', date: '2026-10-01', party: 'Sharma', gstin: '32ABCDE1234F1Z5' }]; gsAmOpen(); }); await wait(300); expect('Save is grey at first', await p.isDisabled('button[onclick="saveGstAm()"]')); await p.fill('#gm_g', 'bad'); await p.fill('#gm_r', 'x'); await p.click('button[onclick="saveGstAm()"]'); await wait(); expect('refused', /right GSTIN|Pick a document/.test(await p.innerText('body'))); await shot('2'); await p.evaluate(() => closeModal());
  ok(api('user.language', { lang: 'ml' }, acct), 'ml'); await signIn('biju@demo.in', '582930'); await p.evaluate(() => { S.gs = { tab: 'amend', period: '2026-11' }; go('gstReturns'); }); await wait(); expect('Malayalam', (await main()).includes('തിരുത്തലുകൾ')); expect('fits in Malayalam', await fits());
  await end();
})();
