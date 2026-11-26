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
  // Drop 17.5: one Verify page with headings by right; employee names and probation in days; a payment term Accounts adds; PDF or JPEG label; phone; Malayalam.
  const acc = user('Bindu', 'bindu@demo.in', ['ACC_MGR'], '704154'), store = user('Sabu', 'sabu@demo.in', ['STORE_MGR'], '704155'), hr = user('Hema', 'hema@demo.in', ['HR_MGR'], '704156');
  const { party } = require('./lib.js');
  const g18 = Store.find('mdm.tax_code', t => t.kind === 'gst' && Number(t.gst_rate) === 18 && !t.valid_to)[0].id;
  ok(api('items.save', { name: 'Cotton waste', hsn_sac: '5202', tax_code_id: g18, base_uom: 'KGS', rate: 40 }, store), 'item');
  ok(api('parties.save', party({ name: 'Kochi Mills', phone: '9847077701' }), user('Ravi', 'ravi@demo.in', ['SALES_MGR'], '704157')), 'party');
  await signIn('bindu@demo.in', '704154'); await wait(); let t = await main();
  expect('Home shows the tile as Verify', (await p.innerText('body')).includes('Verify'));
  await p.evaluate(() => go('verifyParties')); await wait(1500); t = await main();
  expect('the page has a heading for parties and for item tax', t.includes('Parties') && t.includes('Item tax rates') && t.includes('GST rates of HSN/SAC codes'));
  expect('…listing the party and the item waiting', t.includes('Kochi Mills') && t.includes('Cotton waste'));
  expect('…and no HR headings for Accounts', !t.includes('Tax declarations'));
  expect('fits the phone', await fits()); await shot('1');
  await p.click('button:has-text("Tax checked")'); await wait(1500);
  expect('Tax checked records the check against Bindu', Store.find('mdm.item', i => i.name === 'Cotton waste')[0].tax_verified_by === Auth.user(acc).id);
  t = await main(); expect('…and the item leaves the list', !t.includes('Cotton waste'));
  // payment term on the party form
  const pid = Store.find('mdm.party', x => x.name === 'Kochi Mills')[0].id;
  await p.evaluate(id => openParty(id), pid); await wait(1500);
  await p.click('button:has-text("Add a payment term")'); await wait(400);
  await p.fill('#pt_days', '90'); await p.click('#modal button:has-text("Add a payment term")'); await wait(1200);
  expect('adding 90 days picks it on the form', await p.$eval('#cu_payment_term_id', s => s.options[s.selectedIndex].text) === '90 days');
  expect('the documents say PDF or JPEG only', (await p.innerText('#pdocs')).includes('PDF or JPEG only'));
  expect('the file picker takes PDF and JPEG only', await p.$eval('#pdocs input[type=file]', i => i.accept) === 'application/pdf,image/jpeg'); await shot('2');
  // HR: the new employee form
  await signIn('hema@demo.in', '704156'); await p.evaluate(() => newEmployee()); await wait(1500);
  expect('the employee form has first, middle, last and other names', await p.isVisible('#ef_first') && await p.isVisible('#ef_middle') && await p.isVisible('#ef_last') && await p.isVisible('#ef_other'));
  expect('probation is asked in days, with no date to type', await p.isVisible('#ef_probdays') && !(await p.isVisible('#ef_prob')));
  await p.fill('#ef_join', '2026-12-01'); await p.fill('#ef_probdays', '90'); await wait(300);
  expect('the end of probation is worked out and shown', /28\/0?2\/2027/.test(await p.innerText('#ef_probend')), await p.innerText('#ef_probend'));
  expect('form fits', await fits()); await shot('3');
  const vh = await p.evaluate(() => new Promise(res => call('verify.list', {}, res)));
  expect('HR\'s Verify has bank details and declarations, not parties', !!vh && Array.isArray(vh.banks) && !vh.parties);
  ok(api('user.language', { lang: 'ml' }, acc), 'ml'); await signIn('bindu@demo.in', '704154'); await p.evaluate(() => go('verifyParties')); await wait(1500); t = await main();
  expect('Malayalam', t.includes('പാർട്ടികൾ') && t.includes('ഇനങ്ങളുടെ നികുതി നിരക്ക്')); expect('fits ml', await fits()); await shot('4');
  await end();
})();
