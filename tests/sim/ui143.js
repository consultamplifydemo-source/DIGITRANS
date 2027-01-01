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
  const end = async () => { await b.close(); finish(); console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED'); };
  // Drop 14.3: register and deliver serial numbers on a phone.
  ok(api('modules.apply', { changes: [{ code: 'SER', on: true }] }, dt), 'on');
  const { party, editParty } = require('./lib.js'); const acc = user('Meera', 'meera@demo.in', ['ACC_MGR'], '471920'), acct = user('Biju', 'biju@demo.in', ['ACCOUNTANT'], '582930'), kumar = user('Kumar', 'kumar@demo.in', ['STORE_MGR'], '815263'), asha = user('Asha', 'asha@demo.in', ['SALES_EXEC'], '704152');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id, ph = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Phone', hsn_sac: '8517', rate: 1000, tracking: 'serial' }, dt), 'i').item; ok(api('items.verifyTax', { id: ph.id, version: ph.version }, acct), 'v'); ok(api('items.opening', { id: ph.id, qty: 3, unit_cost: 100 }, kumar), 'o');
  const cu = ok(api('parties.save', party({ name: 'Sharma', phone: '9847012345' }), asha), 'c').party; ok(editParty(acc, cu.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr'); ok(api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === cu.id)[0].id, lines: [{ item_id: ph.id, qty: 2 }], confirm: true }, asha), 'so');
  await signIn('kumar@demo.in', '815263'); await p.evaluate(() => go('serials')); await wait(); expect('3 to register', (await main()).includes('Phone')); await p.click('button:has-text("Enter numbers")'); await wait(400); expect('Save is grey', await p.isDisabled('button[onclick="saveSerials()"]')); await p.fill('#sr_s', 'imei1\nimei2\nimei3'); expect('counted', (await p.innerText('#sr_n')) === '3 / 3'); await shot('1'); await p.click('button[onclick="saveSerials()"]'); await wait(); expect('all have numbers', (await main()).includes('Every piece has its number')); expect('fits', await fits());
  await p.evaluate(() => go('deliver', true)); await wait(); await p.click('button:has-text("Choose batches")'); await wait(700); await p.fill('#sp_q', 'imei2'); await p.press('#sp_q', 'Enter'); await p.check('#sp0'); expect('two of two', (await p.innerText('#sp_n')) === '2 / 2'); await shot('2'); await p.click('button[onclick="spUse()"]'); await wait(300); expect('shown on the line', (await main()).includes('IMEI2')); await p.click('button[onclick^="sendDelivery"]'); await wait(); expect('sent', Store.all('sales.delivery').length === 1);
  await p.evaluate(() => { S.sr = { tab: 'find', q: '' }; go('serials', true); }); await wait(); await p.fill('#sr_q', 'imei2'); await wait(1300); expect('found, sold', (await main()).includes('Sharma')); await p.evaluate(() => { document.getElementById('toasts').innerHTML = ''; closeModal(); }); await p.click('#sr_l button.item'); await wait(); expect('history', (await main()).includes('History')); expect('fits too', await fits()); await shot('3');
  ok(api('user.language', { lang: 'ml' }, kumar), 'ml'); await signIn('kumar@demo.in', '815263'); await p.evaluate(() => { S.sr = null; go('serials'); }); await wait(); expect('Malayalam', (await main()).includes('രേഖപ്പെടുത്താൻ')); expect('fits ml', await fits());
  await end();
})();
