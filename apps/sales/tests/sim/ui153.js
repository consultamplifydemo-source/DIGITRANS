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
  // Drop 16.1: an agreement and its recurring bill on a phone. (Sales app: the full system's hours and project billing, X5/PRJ/TMS, are Operations: left out.)
  ok(api('modules.apply', { changes: ['X6', 'SUB'].map(c => ({ code: c, on: true })) }, dt), 'on');
  const { party, editParty } = require('./lib.js'); const acct = user('Biju', 'biju@demo.in', ['ACCOUNTANT'], '582930'), asha = user('Asha', 'asha@demo.in', ['SALES_EXEC'], '704152'), ravi = user('Ravi', 'ravi@demo.in', ['SALES_MGR'], '693142');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id, wk = ok(api('items.save', { kind: 'service', base_uom: 'HRS', tax_code_id: g18, name: 'Consulting', hsn_sac: '998314', rate: 500 }, dt), 'i').item; ok(api('items.verifyTax', { id: wk.id, version: wk.version }, acct), 'v'); const cu = ok(api('parties.save', party({ name: 'Sharma', phone: '9847012345' }), asha), 'c').party;
  await signIn('ravi@demo.in', '693142');
  await p.evaluate(() => go('contracts2', true)); await wait(); await p.click('button:has-text("New agreement")'); await wait(); await p.fill('#cf_title', 'Care plan'); await p.selectOption('#cf_partyId', cu.id); await p.selectOption('#cf_every', 'monthly_bill'); await wait(300); await p.click('button:has-text("Add an item")'); await wait(300); await p.selectOption('#cl_i0', wk.id); expect('price filled', (await p.inputValue('#cl_p0')) === '500'); expect('agreement form fits', await fits()); await shot('3'); await p.click('button[onclick="saveCt()"]'); await wait(); expect('the agreement view', (await main()).includes('CT/') || (await p.innerText('header')).includes('CT/')); const c = Store.all('sales.contract')[0]; ok(api('contract.approve', { id: c.id, version: c.version }, user('Gita', 'gita@demo.in', ['GM'], '693041')), 'ap'); await p.evaluate(id => ctOpen(id), c.id); await wait(); await p.click('button:has-text("Make the order now")'); await wait(); expect('billed', (await main()).includes('SO/')); await shot('4');
  ok(api('user.language', { lang: 'ml' }, asha), 'ml'); await signIn('asha@demo.in', '704152'); await p.evaluate(() => { S.ct = null; go('contracts2'); }); await wait(); expect('Malayalam: the agreements list says Running (നടപ്പിലുള്ളവ)', (await main()).includes('നടപ്പിലുള്ളവ')); expect('fits ml', await fits()); await p.evaluate(id => ctOpen(id), c.id); await wait(); expect('agreement fits ml', await fits()); expect('no raw codes', !/(opt|bg)\.[a-z_]+/.test(await main()));
  await end();
})();
