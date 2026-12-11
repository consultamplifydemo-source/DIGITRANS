// Drop 7.2 in the real page: buttons grey until something changes (and grey again after the action), a waiver asked for
// from the vendor pop-up and approved by the GM in Approvals, the critical reorder level on the item form, blinking
// critical stock alerts on home and in notices, and "Ask to buy" from the stock alerts page.
const { signInAs } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], pexec: ['Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']],
    gm: ['George GM', 'george@demo.in', ['GM']], smgr: ['Suresh Stores', 'suresh@demo.in', ['STORE_MGR']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const s0 = ok(api('settings.list', {}, tok.sup), 's').settings.find(x => x.key === 'parties.require_documents');
  ok(api('settings.save', { key: s0.key, version: s0.version, value: 'yes' }, tok.sup), 'docs on');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: g18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'); ok(api('items.opening', { id: i.id, qty: 150, unit_cost: 10 }, dt), 'o'); return Store.get('mdm.item', i.id); };
  const resin = mk({ name: 'Resin', rate: 200, reorder_level: 100, reorder_qty: 300, is_critical: true, safety_stock: 40 });
  const bolt = mk({ name: 'Steel bolt M8', rate: 12, reorder_level: 100, reorder_qty: 500 });
  const pdfPath = n => { const f = path.join(OUT, n + '.pdf'); fs.writeFileSync(f, '%PDF-1.4 ' + n); return f; };

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page72.html'); fs.writeFileSync(file, html);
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
  const dis = sel => p.$eval(sel, x => x.disabled);

  // ---------- 1. the item form: grey until changed; the critical reorder level
  await as('ravi@demo.in');
  await toTile(p, 'Item'); await p.click('.tile:has(span:text-is("Item"))'); await wait(900);
  await p.click('text=Steel bolt M8'); await wait(900);
  const save = 'main .btn[onclick="saveItem()"]';
  expect('an item opened as it is: Save is grey', await dis(save));
  expect('the critical reorder level sits with the reorder level, off for this item', await p.isVisible('#t_crit') && !(await p.isChecked('#t_crit')) && await dis('#t_safety') && (await main()).includes('Critical reorder level'));
  await p.check('#t_crit'); await wait(200);
  expect('ticking the alert opens the level, and Save wakes up', !(await dis('#t_safety')) && !(await dis(save)));
  await p.fill('#t_safety', '30'); await p.click(save); await wait(900);
  expect('saved: critical alert on at 30', Store.get('mdm.item', bolt.id).is_critical === true && Number(Store.get('mdm.item', bolt.id).safety_stock) === 30);
  expect('…and Save is grey again', await dis(save));
  await shot('d72-1-item-critical');

  // ---------- 2. a vendor without a cancelled cheque: the waiver is asked from the pop-up
  await as('priya@demo.in');
  await tile('Purchase orders'); await p.click('main .btn[onclick="newPo()"]'); await wait(800);
  await p.click('text=Vendor not in the list? Add it'); await wait(800);
  const qsave = '#modal .btn[onclick^="saveQuickParty"]';
  expect('the empty pop-up: Save is grey', await dis(qsave));
  await p.fill('#qp_name', 'Village Tools'); await p.fill('#qp_mobile', '9847100002'); await p.fill('#qp_a1', 'Market Road'); await p.fill('#qp_city', 'Kochi'); await p.fill('#qp_pin', '682016');
  expect('typing wakes Save up', !(await dis(qsave)));
  await p.selectOption('#qp_cat', { index: 1 }); await p.selectOption('#qp_vcat', 'goods_supplier');
  await p.fill('#qp_pan', 'AAAPV1111F'); await wait(300);
  await p.setInputFiles('[data-f="doc_no_gst_declaration"] input', pdfPath('decl')); await wait(400);
  await p.setInputFiles('[data-f="doc_pan_card"] input', pdfPath('pan')); await wait(400);
  await p.click('#modal .linkbtn:has-text("Ask for a waiver") >> nth=-1'); await wait(300);
  expect('the waiver box opens under the cheque', await p.isVisible('#wv_qp_cancelled_cheque'));
  await p.fill('#wv_qp_cancelled_cheque', 'Paid only by UPI to a verified handle; no cheque book'); await wait(200);
  await shot('d72-2-waiver-ask');
  await p.click(qsave); await wait(1200);
  const vt = Store.find('mdm.party', x => x.name === 'Village Tools')[0];
  expect('saved with the waiver asked for', !(await p.$('#modal')) && !!vt && Store.find('mdm.party_document', d => d.party_id === vt.id && d.status === 'waiver_requested' && d.doc_kind === 'cancelled_cheque').length === 1);

  // ---------- 3. the GM decides in Approvals
  await as('george@demo.in');
  await p.click('.banner:has-text("Waiting for you")'); await wait(900);
  expect('the waiver waits for the GM with the party and the reason', (await main()).includes('Village Tools') && (await main()).includes('UPI') && (await main()).includes('Cancelled cheque'));
  await shot('d72-3-waiver-approval');
  await p.click('main .btn:has-text("Approve")'); await wait(900);
  expect('approved: the cheque is waived', Store.find('mdm.party_document', d => d.party_id === vt.id && d.doc_kind === 'cancelled_cheque')[0].status === 'waived');

  // ---------- 4. stock falls: reorder, then critical; the alert blinks
  const u = Auth.context(Store.find('mdm.user', x => x.login === 'suresh@demo.in')[0], Store.all('mdm.company')[0], '');
  const use = (it, q) => Tx.run('use', u, tx => Stock.move(tx, u, [{ movement_type: 'issue_internal', date: new Date(), item_id: it.id, location_id: dtMainStore_(u), qty_out: q, source_table: 'test', source_id: 'x' }]));
  use(bolt, 60); use(resin, 120);
  await as('suresh@demo.in');
  const banner = '.banner:has-text("Stock alerts")';
  expect('home shows the stock alerts, blinking for the critical item', await p.isVisible(banner) && await p.$eval(banner, x => x.classList.contains('blink')) && (await p.textContent(banner)).includes('1 Critical: buy now') && (await p.textContent(banner)).includes('1 At reorder level'));
  expect('the notices banner blinks too', await p.$eval('.banner:has-text("Notices")', x => x.classList.contains('blink')));
  await shot('d72-4-home-alerts');
  await p.click('.banner:has-text("Notices")'); await wait(900);
  expect('the critical notice blinks in the list; the reorder one does not', await p.$eval('.notice-row:has-text("CRITICAL: Resin")', x => x.classList.contains('blink')) && !(await p.$eval('.notice-row:has-text("Reorder level: Steel bolt")', x => x.classList.contains('blink'))));
  await p.click('.notice-row:has-text("CRITICAL: Resin")'); await wait(800);
  expect('opening it shows the detail with a button to the item', (await p.textContent('#modal')).includes('critical reorder level of 40') && await p.isVisible('#modal .btn:has-text("Open")'));
  await p.click('#modal .btn:has-text("Stock alerts")'); await wait(900);
  expect('the stock alerts page: Resin critical (ticked), the bolt at reorder level', (await main()).includes('Resin') && await p.isChecked('#sa0') && !(await p.isChecked('#sa1')) && (await main()).includes('nothing is bought until someone asks'));
  await shot('d72-5-stock-alerts');
  expect('the page fits a phone', await fits());
  const before = Store.all('purchase.purchase_request').length;
  await p.click('main .btn:has-text("Ask to buy")'); await wait(1000);
  expect('Ask to buy opens a request filled with the item and quantity', S_rq_ok = (await p.$$eval('#rqlines input', els => els.map(e => e.value))).includes('300') && (await main()).includes('Resin'));
  expect('…nothing is saved until the person sends it', Store.all('purchase.purchase_request').length === before);
  const send = 'main .btn[onclick="saveRequest(true)"]';
  expect('a request filled for you can be sent as it is', !(await dis(send)));
  await p.click(send); await wait(1200);
  const rq = Store.all('purchase.purchase_request').slice(-1)[0];
  expect('sent by the store person', Store.all('purchase.purchase_request').length === before + 1 && rq && rq.status !== 'draft');
  expect('no page errors so far', !errors.length);
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
let S_rq_ok;
