// Drop 7.1 in the real page: pop-ups that add a missing item or vendor without leaving the purchase order (with the vendor's
// documents), GST and the item master's rate on the order lines, a save button that goes grey once saved, notices that open,
// Accounts' Verify parties list with documents retrieved, and dates shown with their time.
const { signInAs, party } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], pexec: ['Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']], accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const s0 = ok(api('settings.list', {}, tok.sup), 's').settings.find(x => x.key === 'parties.require_documents');
  ok(api('settings.save', { key: s0.key, version: s0.version, value: 'yes' }, tok.sup), 'docs on');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const pdfPath = n => { const f = path.join(OUT, n + '.pdf'); fs.writeFileSync(f, '%PDF-1.4 ' + n); return f; };

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page71.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const results = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const as = async (login) => {
    await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900);
  };
  const tile = async name => { await toTile(p, name); await p.click(`.tile:has(span:text-is("${name}"))`); await wait(800); };
  const main = () => p.textContent('main');

  // ---------- 1. a purchase order: the vendor and the item are not in the lists yet
  await as('priya@demo.in');
  await tile('Purchase orders'); await p.click('main .btn[onclick="newPo()"]'); await wait(800);
  await p.click('text=Vendor not in the list? Add it'); await wait(800);
  expect('the vendor pop-up opens over the order', await p.isVisible('#modal') && (await p.textContent('#modal')).includes('Cancelled cheque'));
  await p.fill('#qp_name', 'Kochi Fasteners'); await p.fill('#qp_mobile', '9847100001'); await p.fill('#qp_a1', 'MG Road 12'); await p.fill('#qp_city', 'Kochi'); await p.fill('#qp_pin', '682016');
  await p.selectOption('#qp_cat', { index: 1 }); await p.selectOption('#qp_type', 'company'); await p.selectOption('#qp_vcat', 'goods_supplier');
  await p.fill('#qp_gst', '32AAACK1111F1Z1'); await p.fill('#qp_pan', 'AAACK1111F'); await wait(300);
  await p.click('#modal button:has-text("Save")'); await wait(900);
  expect('without the documents the pop-up says what to attach', await p.isVisible('#modal') && (await p.textContent('#modal')).includes('Attach the GST registration certificate'));
  await p.setInputFiles('[data-f="doc_gst_certificate"] input', pdfPath('gst')); await wait(400);
  await p.setInputFiles('[data-f="doc_pan_card"] input', pdfPath('pan')); await wait(400);
  await p.setInputFiles('[data-f="doc_cancelled_cheque"] input', pdfPath('cheque')); await wait(400);
  await shot('d71-1-quick-vendor');
  expect('the pop-up fits a phone', await fits());
  await p.click('#modal button:has-text("Save")'); await wait(1200);
  const kf = Store.find('mdm.party', x => x.name === 'Kochi Fasteners')[0];
  expect('vendor saved with its three documents, the order still open and the vendor chosen', !(await p.$('#modal')) && !!kf && Store.find('mdm.party_document', d => d.party_id === kf.id).length === 3 && (await p.$eval('#po_vendor', s => s.value)) === kf.id);
  await p.click('text=Item not in the list? Add it'); await wait(800);
  await p.fill('#qi_name', 'Steel bolt M8'); await p.fill('#qi_hsn', '7318'); await p.selectOption('#qi_tax', g18); await p.fill('#qi_prate', '58');
  await p.click('#modal button:has-text("Save")'); await wait(1200);
  expect('item added from the order: on the order with the item master rate and GST 18%', !(await p.$('#modal')) && (await main()).includes('Steel bolt M8') && (await main()).includes('GST 18%') && (await p.$eval('#polines input[inputmode="decimal"]:nth-of-type(1)', () => true)));
  const rateVal = await p.$$eval('#polines .prices input', els => els[1].value);
  expect('the rate comes from the item master (₹58)', rateVal === '58');
  expect('the total shows GST and the amount with GST', (await p.textContent('#posum')).includes('GST') && (await p.textContent('#posum')).includes('68.44'));
  await shot('d71-2-po-lines');

  // ---------- 2. the item form: the save button goes grey once saved
  await as('ravi@demo.in');
  await tile('Masters').catch(() => {}); await toTile(p, 'Item'); await p.click('.tile:has(span:text-is("Item"))'); await wait(900);
  await p.click('#app button.item:has-text("Steel bolt M8")').catch(async () => { await p.click('text=Steel bolt M8'); }); await wait(900);
  await p.fill('#t_prate', '60');
  await p.click('main .btn:has-text("Save")'); await wait(900);
  const btnState = await p.$eval('main .btn[onclick="saveItem()"]', b => ({ dis: b.disabled, text: b.textContent }));
  expect('after saving, the save button is grey and says Saved', btnState.dis && /Saved/.test(btnState.text));
  await p.fill('#t_prate', '61'); await wait(200);
  expect('changing a field wakes it up again', !(await p.$eval('main .btn[onclick="saveItem()"]', b => b.disabled)));

  // ---------- 3. desktop: Accounts verifies, opening the documents
  await p.setViewportSize({ width: 1280, height: 860 });
  await as('meera@demo.in');
  await p.click('.notice-row, main .btn:has-text("Notices")').catch(() => {});
  await p.click('#side .sl:has-text("Notices")'); await wait(900);
  await p.click('.notice-row:has-text("New party to verify")'); await wait(700);
  expect('a notice opens to its detail, with the time, and a button to its party', await p.isVisible('#modal') && /\d{1,2}:\d{2}/.test(await p.textContent('#modal')) && (await p.textContent('#modal')).includes('Open'));
  await shot('d71-3-notice');
  await p.click('#modal .btn:has-text("Open")'); await wait(1000);
  await wait(800); const pm = await main(); expect('…which opens the party, with its documents', (await p.inputValue('#p_name')) === 'Kochi Fasteners' && pm.includes('Cancelled cheque')); if (!pm.includes('Cancelled cheque')) console.log(pm.slice(-600));
  await p.click('#side .sl:has-text("Verify")'); await wait(900);
  expect('Verify lists the new vendor with its three documents', (await main()).includes('Kochi Fasteners') && (await p.$$('main .mini:has-text("Retrieve")')).length === 3);
  await p.click('main .mini:has-text("Retrieve")'); await wait(900);
  expect('a document is retrieved and shown', await p.isVisible('#modal iframe, #modal img'));
  await shot('d71-4-retrieve');
  await p.click('#modal button[aria-label]'); await wait(300);
  await p.click('main .btn:has-text("Verify")'); await wait(900);
  expect('verified: it leaves the list', Store.get('mdm.party', kf.id).verification === 'verified' && !(await main()).includes('Kochi Fasteners'));
  await p.click('#side .sl:has-text("Notices")'); await wait(900);
  expect('dates on screen carry the time', /\d{1,2}\/\d{1,2}\/\d{4}, \d{1,2}:\d{2}/.test(await main()));
  expect('desktop pages do not scroll sideways', await fits());
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
