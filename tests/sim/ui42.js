// Drop 4.2 in the real page, purchase system: keyboard PIN, Home from any screen, company colours, GST rate book, document numbers,
// and the archive (a vendor archived and brought back). The full system's tax-included sales order is not here.
const { signInAs, party, editParty } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], exec: ['Asha Purchase', '9876543210', ['PURCHASE_EXEC']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']],
    accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']], owner: ['Thomas Owner', 'thomas@demo.in', ['OWNER']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const cust = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5' }), tok.exec), 'c').party;   // a vendor

  const g18 = ok(api('items.get', {}, dt), 't').taxes.find(t => t.rate === 18).id;
  let paint = ok(api('items.save', { name: 'Paint 1L', hsn_sac: '3209', tax_code_id: g18, base_uom: 'NOS' }, dt), 'i').item;
  ok(api('items.verifyTax', { id: paint.id, version: paint.version }, tok.acct), 'v');
  ok(api('items.opening', { id: paint.id, qty: 100, unit_cost: 60 }, dt), 'o');

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page42.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fresh = async () => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700); };
  const results = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  process.on('unhandledRejection', e => { results.forEach(r => console.log(r)); console.log('page errors:', errors); console.log(e.message.split('\n')[0]); console.log('UI FAILED'); process.exit(1); });
  const noSideScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= 390);
  const as = async who => { await fresh(); await p.fill('#login', people[who][1]); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900); };

  // 1. PIN from the PC keyboard: type the login, Enter, type the 6 digits, Backspace works, Enter signs in
  await fresh();
  expect('sign-in tells you the keyboard works', (await p.textContent('main')).includes('keyboard'));
  await p.fill('#login', people.exec[1]); await p.press('#login', 'Enter');
  await p.keyboard.type('5839'); await p.keyboard.press('Backspace'); await p.keyboard.type('920');
  expect('typed digits fill the dots (Backspace removed one)', await p.$$eval('#dots span.f', s => s.length) === 6);
  await shot('d42-1-keyboard-pin');
  await p.keyboard.type('0'); await p.keyboard.press('Enter'); await wait(900);
  expect('Enter signs in', await p.isVisible('.grid'));

  // 2. Home from any screen
  await p.click('.tile:has-text("Ask to buy")'); await wait(); await p.click('button:has-text("New")'); await wait(600);
  expect('a Home button on inner screens', await p.isVisible('header .iconbtn[aria-label="Home"]'));
  await p.click('header .iconbtn[aria-label="Home"]'); await wait(600);
  expect('Home goes straight to the menu', await p.isVisible('.grid') && !(await p.isVisible('header .iconbtn[aria-label="Home"]')));


  // 4. colours: Super admin picks corporate colours; everyone sees them
  await as('sup'); await p.click('.tile:has-text("Company")'); await wait(800);
  await p.fill('#c_primary', '#1d4e89'); await p.dispatchEvent('#c_primary', 'input'); await wait(200);
  expect('preview recolours the screen at once', await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand').trim().toUpperCase() === '#1D4E89'));
  await p.evaluate(() => saveColours()); await wait(700); await shot('d42-4-colours');
  await as('exec');
  expect('the purchase executive sees the corporate colour after signing in', await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand').trim().toUpperCase() === '#1D4E89'));
  await shot('d42-5-home-corporate');

  // 5. document numbers
  await as('sup'); await p.click('.tile:has-text("Document numbers")'); await wait(800);
  await p.fill('#np0', 'ORD/{FY2}/#####'); await p.dispatchEvent('#np0', 'input'); await wait(150);
  expect('preview updates while typing', /^ORD\/26-27\/\d{5}$/.test((await p.textContent('#nv0')).trim()));
  await p.click('[data-f="num0"] .btn'); await wait(700);
  expect('saved: the server preview agrees', /^ORD\/26-27\/\d{5}$/.test((await p.textContent('#nv0')).trim()));
  expect('numbers page fits a phone', await noSideScroll());
  await shot('d42-6-numbers');

  // 6. GST rate book
  await as('acct'); await p.click('.tile:has-text("GST rates")'); await wait(800);
  expect('rate book shows 3209 at 18%, checked', (await p.textContent('#hlist')).includes('3209') && (await p.textContent('#hlist')).includes('Checked'));
  const fd = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);
  await p.selectOption('#hn0', { label: 'GST 5%' }); await p.fill('#hf0', fd); await p.fill('#hm0', 'Notification 9/2026');
  await p.click('[data-f="hsn0"] .btn'); await wait(700);
  expect('new rate and date saved', (await p.inputValue('#hf0')) === fd);
  expect('rate book fits a phone', await noSideScroll());
  await shot('d42-7-hsn');

  // 7. archive: policy, and a vendor archived and brought back
  await as('owner'); await p.click('.tile:has-text("Archive")'); await wait(800);
  expect('archive page lists the modules', (await p.textContent('main')).includes('Dues') && (await p.$$('[data-f^="arch"]')).length >= 3);
  await shot('d42-8-archive');
  const vrow = Store.find('mdm.vendor', v => v.party_id === cust.id)[0];
  Tx.run('t', Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], ''), tx => tx.update('mdm.vendor', vrow.id, { status: 'inactive' }));
  ok(api('archive.record', { table: 'mdm.party', id: cust.id }, dt), 'arch');
  await as('acct'); await p.click('.tile:has-text("Parties")'); await wait(700);   // Accounts may bring a party back (mdm.party.edit)
  expect('archived vendor hidden from the everyday list', !(await p.textContent('#plist')).includes('Sharma'));
  await p.check('.archtoggle input'); await wait(700);
  expect('"Include archived" shows it', (await p.textContent('#plist')).includes('Sharma'));
  await p.click('#plist .item'); await wait(700);
  expect('archived vendor opens read-only with Bring back', await p.isVisible('button:has-text("Bring back")'));
  await shot('d42-9-archived-vendor');
  await p.click('button:has-text("Bring back")'); await wait(800);
  expect('brought back: no archive banner', !(await p.isVisible('button:has-text("Bring back")')) && !Store.get('mdm.party', cust.id)._archived);

  results.forEach(r => console.log(r));
  console.log('page errors:', errors.length ? errors : 'none');
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
  await b.close();
})();
