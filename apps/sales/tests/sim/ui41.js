// Drop 4.1 in the real page: logo, Super admin, read-only modules, the party form (international, several phones and emails), option labels.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], exec: ['Asha Sales', '9876543210', ['SALES_EXEC']], store: ['Mini Purchase', 'mini@demo.in', ['STORE_MGR']] };
  for (const [k, [name, login, roles]] of Object.entries(people)) signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const co = ok(api('company.get', {}, dt), 'co'); ok(api('company.save', { version: co.version, pan: 'ABCDE1234F', trade_name: 'Amplify Spices' }, dt), 'pan');

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page41.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const as = async who => {
    await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', people[who][1]); for (const d of '583920') await p.click(`.pinpad button:text-is("${d}")`);
    await p.click('button.btn:has-text("Sign in")'); await wait(800);
  };
  const results = [], expect = (name, cond, info) => results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || info === undefined ? '' : '  ' + JSON.stringify(info)));
  const noSideways = () => p.evaluate(() => document.documentElement.scrollWidth <= 390);
  const optionTexts = () => p.$$eval('main select option', os => os.map(o => o.textContent.trim()).filter(t => t && t !== '—'));

  // 1. Super admin: logo, modules, users
  await as('sup');
  await toTile(p, 'Company', false); await p.click('.tile:has-text("Company")'); await wait(700);
  const legal = await p.$$eval('#c_constitution option', os => os.map(o => o.textContent));
  expect('legal form options in sentence case', legal.includes('Private limited company') && legal.includes('LLP') && !legal.some(t => /_|^[a-z]/.test(t)), legal);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAAAgCAIAAAAt/+nTAAAAOklEQVR42u3OMQ0AAAgDIN8/tB0OADKSMqTnWbvbTQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB2QIBZ8kLAAAAAElFTkSuQmCC', 'base64');
  await p.setInputFiles('#c_logo', { name: 'logo.png', mimeType: 'image/png', buffer: png }); await wait(1200);
  expect('logo appears in the title bar after upload', await p.isVisible('header.bar img.logo'));
  await shot('d41-1-company-logo');
  await p.click('header .iconbtn[aria-label="Back"]'); await wait(500);
  expect('logo in the home title bar', await p.isVisible('header.bar img.logo'));
  await toTile(p, 'Modules', false); await p.click('.tile:has-text("Modules")'); await wait(700);
  expect('client sees an explanation and no switches', (await p.textContent('main')).includes('switched on by DigiTrans') && (await p.$$('button.switch')).length === 0);
  await shot('d41-2-modules-client');
  await p.click('header .iconbtn[aria-label="Back"]'); await wait(400);
  await toTile(p, 'Users', false); await p.click('.tile:has-text("Users")'); await wait(700);
  const usersText = await p.textContent('main');
  expect('users page: "Super admin", no DigiTrans account', usersText.includes('Super admin') && !/DigiTrans|digitrans/.test(usersText));
  await shot('d41-3-users');

  // 2. sign-in screen carries the company name and logo
  await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(1200);
  expect('sign-in screen shows the company name and logo', (await p.textContent('.hello')).includes('Amplify Spices') && await p.isVisible('.hello img.logo'));
  await shot('d41-4-signin');

  // 3. sales executive registers an overseas customer
  await as('exec');
  await toTile(p, 'Parties', false); await p.click('.tile:has-text("Parties")'); await wait(700);
  await p.click('button:has-text("New")'); await wait(800);
  // Sales app: a vendor is kept only as a commission agent, so the role button reads Agent
  expect('new party: Customer ticked, Agent not allowed for sales', (await p.getAttribute('button[aria-pressed]:has-text("Customer")', 'aria-pressed')) === 'true' && await p.isDisabled('.rolegrid button:has-text("Agent")'));
  const opts1 = await optionTexts();
  expect('no option shows a code (no underscores, sentence case)', !opts1.some(t => /_/.test(t) || /^[a-z]/.test(t)), opts1.filter(t => /_|^[a-z]/.test(t)).slice(0, 5));
  await p.fill('#p_name', 'Gulf Spice Trading LLC');
  await p.selectOption('#p_business_category_id', { label: 'Importer' });
  await p.selectOption('#p_party_type', { label: 'Company' });
  await p.selectOption('#a_country_code', 'AE'); await wait(400);
  expect('foreign address: State or province and Postal code instead of GST state and PIN', await p.isVisible('#a_region') && !(await p.$('#a_state_code')) && !(await p.$('#p_gstin')));
  expect('the empty phone took the country\'s dialling code (+971)', await p.inputValue('#pc0') === 'AE');
  await p.fill('#a_address_line1', 'Al Ras, Deira'); await p.fill('#a_city', 'Dubai'); await p.fill('#a_region', 'Dubai');
  await p.fill('#pv0', '050 123 4567');
  await p.click('button.mini:has-text("WhatsApp")'); await wait(200);
  await p.click('button:has-text("Add phone")'); await wait(300);
  await p.fill('#pv1', '04 234 5678'); await p.selectOption('#pl1', 'accounts'); await p.click('.line[data-f="point1"] button.mini:has-text("Landline")'); await wait(200);
  await p.click('button:has-text("Add email")'); await wait(300);
  await p.fill('#pv2', 'Orders@GulfSpice.ae');
  // the contact person through the Contact people card (Drop 17.4; the single contact form of Drop 4.1 is gone)
  await p.click('button:has-text("Add a contact person")'); await wait(300);
  await p.fill('#cp_name0', 'Ahmed Rahman'); await p.fill('#cp_des0', 'Purchase manager');
  expect('contact mobile defaults to the country too', await p.inputValue('#cp_mc0') === 'AE');
  await p.fill('#cp_mv0', '55 765 4321'); await p.fill('#cp_em0', 'ahmed@gulfspice.ae');
  expect('"Buys from us as" set to Overseas buyer', await p.inputValue('#cu_segment') === 'overseas_buyer');
  expect('party form fits a phone (no sideways scroll)', await noSideways());
  await shot('d41-5-party-new');
  await p.click('main .btn:has-text("Save")'); await wait(1200);
  const saved = Store.find('mdm.party', x => x.name === 'Gulf Spice Trading LLC')[0];
  const pts = saved ? Store.find('mdm.party_contact_point', x => x.party_id === saved.id) : [];
  expect('saved with international numbers and the email', saved && saved.primary_phone === '+971501234567' && pts.some(x => x.e164 === '+97142345678' && x.channel === 'landline') && pts.some(x => x.value === 'orders@gulfspice.ae') && pts.some(x => x.e164 === '+971557654321'), pts.map(x => x.e164 || x.value));
  expect('form shows the saved party with three numbers or emails', (await p.$$('.line[data-f^="point"]')).length === 3);
  await shot('d41-6-party-saved');

  // 4. the same form in Hindi
  await p.click('header .iconbtn[aria-label="Back"]'); await wait(400); await p.click('header .iconbtn[aria-label="Back"]'); await wait(500);
  await p.evaluate(() => go('home', true)); await wait(500);   // Drop 25.1: Back from the form returns to the department page; the language buttons are on Home
  await p.click('.lang:has-text("हिंदी")'); await wait(700);
  await toTile(p, 'पार्टियाँ', false); await p.click('.tile:has-text("पार्टियाँ")'); await wait(700);
  await p.click('#plist .item'); await wait(800);
  const hi = await optionTexts();
  expect('options in Hindi (कंपनी, विदेशी खरीदार, ऑफ़िस)', hi.includes('कंपनी') && hi.includes('विदेशी खरीदार') && hi.includes('ऑफ़िस'), hi.slice(0, 12));
  await shot('d41-7-party-hi');
  await p.click('header .iconbtn >> nth=0'); await wait(300); await p.click('header .iconbtn >> nth=0'); await wait(500);
  await p.evaluate(() => go('home', true)); await wait(500);   // Drop 25.1: as above
  await p.click('.lang:has-text("English")'); await wait(500);

  // 5. the Super admin registers an agent in India (Sales app: agents are vendors kept for commission, saved by the Super admin;
  //    the full system's purchase manager registering a supplier is Purchase & Stores)
  await as('sup');
  await toTile(p, 'Parties', false); await p.click('.tile:has-text("Parties")'); await wait(700);
  await p.click('button:has-text("New")'); await wait(800);
  await p.click('.rolegrid button:has-text("Agent")'); await wait(300);
  if ((await p.getAttribute('.rolegrid button:has-text("Customer")', 'aria-pressed')) === 'true') { await p.click('.rolegrid button:has-text("Customer")'); await wait(300); }
  expect('Super admin: Agent ticked, Customer not', (await p.getAttribute('.rolegrid button:has-text("Agent")', 'aria-pressed')) === 'true' && (await p.getAttribute('.rolegrid button:has-text("Customer")', 'aria-pressed')) === 'false');
  await p.fill('#p_name', 'Malabar Packaging'); await p.selectOption('#p_business_category_id', { label: 'Paper, printing and packaging' });
  await p.fill('#a_address_line1', 'Industrial Estate, Kalamassery'); await p.fill('#a_city', 'Kochi'); await p.fill('#a_pin_code', '683104');
  await p.fill('#p_gstin', '32AAAFM1234K1Z9'); await p.dispatchEvent('#p_gstin', 'input');
  await p.fill('#pv0', '0484 255 5555'); await p.click('button.mini:has-text("Landline")'); await wait(200);
  if (await p.$('#ve_vendor_category')) await p.selectOption('#ve_vendor_category', 'service_provider');   // an agent is a service provider
  await shot('d41-8-vendor');
  await p.click('main .btn:has-text("Save")'); await wait(1200);
  const v = Store.find('mdm.party', x => x.name === 'Malabar Packaging')[0];
  expect('agent saved with the Indian landline in international form', v && dtBool_(v.is_vendor) && v.primary_phone === '+914842555555', v && v.primary_phone);

  results.forEach(r => console.log(r));
  console.log('page errors:', errors.length ? errors : 'none');
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? (process.exitCode = 1, 'UI FAILED') : 'UI PASSED');
  await b.close();
})();
