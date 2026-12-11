// Drop 9.5 in the real page, on a phone: the storekeeper makes a pick list for a request, scans a bin label (typed into the
// scanner box, as a hand-held scanner does), picks the lines, takes the rest from another place and finishes; Give from
// store gives what was picked. A delivery's list is packed, its package labels drawn with QR codes, and sent from Deliver.
// Place labels, scanning a bin on Put away and on a stock count, and the pick list in Malayalam.
const { signInAs, party, editParty } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
// The QR maker is loaded from cdnjs in the app; here a stand-in with the same calls draws a fixed pattern.
const QR_STUB = 'window.qrcode=function(){var d="";return{addData:function(x){d=x},make:function(){},getModuleCount:function(){return 21},isDark:function(r,c){return (r*7+c*3+d.length)%5===0}}};';
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { smgr: ['Suresh Stores', 'suresh@demo.in', ['STORE_MGR']], store: ['Kumar Store', 'kumar@demo.in', ['STOREKEEPER']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']],
    accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']], prod: ['Prakash Production', 'prakash@demo.in', ['PROD_SUP']], sales: ['Asha Sales', '9876543210', ['SALES_EXEC']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const mk = (name, rate) => { const i = ok(api('items.save', { name, base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: g18, rate }, dt), name).item; ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'); return i; };
  const bolt = mk('Bolt', 15), nut = mk('Nut', 3);
  const user = Auth.context(Store.get('mdm.user', ok(api('me', {}, tok.smgr), 'me').id), Store.all('mdm.company')[0], '');
  const main = dtMainStore_(user);
  const loc = b => ok(api('locations.save', b, tok.smgr), b.name).saved;
  const area = loc({ name: 'Area A', code: 'A', kind: 'area', parent_id: main });
  const b1 = loc({ name: 'Bin 1', code: 'A-01', kind: 'bin', parent_id: area }), b2 = loc({ name: 'Bin 2', code: 'A-02', kind: 'bin', parent_id: area });
  ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 10 }, dt), 'ob');
  ok(api('items.opening', { id: nut.id, qty: 50, unit_cost: 2 }, dt), 'on');
  ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: bolt.id, to_location_id: b1, qty: 30 }, { item_id: bolt.id, to_location_id: b2, qty: 70 }] }, tok.store), 'put');
  const onHand = (item, l) => Store.find('purchase.stock_balance', b => b.item_id === item.id && b.location_id === l).reduce((s, b) => s + Number(b.on_hand), 0);
  const req = ok(api('requests.save', { source: 'production_store', reason: 'Line 2', lines: [{ item_id: bolt.id, qty: 40 }, { item_id: nut.id, qty: 10 }], submit: true }, tok.prod), 'req').request;

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 4).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', shim);
  const file = path.join(OUT, 'page95.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route('**/qrcode.min.js', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: QR_STUB }));
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  // messages stay until tapped (Drop 17.8) and can sit over the tabs: tap them away before each click, as a person would
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  const as = async login => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(600);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const text = () => p.textContent('main');
  const tile = async name => { await p.evaluate(() => { if (typeof closeModal === 'function') closeModal(); go('home', true); }); await wait(600); await toTile(p, name); await p.click('#side .sl:has(span:text-is("' + name + '")), .tile:has(span:text-is("' + name + '"))'); await wait(900); };
  const shot = n => p.screenshot({ path: path.join(OUT, 'a95-' + n + '.png'), fullPage: true });
  const scanType = async code => { await wait(300); await p.fill('#sc_code', code); await p.press('#sc_code', 'Enter'); await wait(800); };
  const li = async (item, place) => p.evaluate(([i, pl]) => S.pkv.lines.findIndex(l => l.item === i && l.place.endsWith(pl)), [item, place]);

  // ---------- 1. A pick list for the request
  await as('kumar@demo.in');
  await tile('Pick lists');
  expect('the Pick lists page opens with no lists yet', (await text()).includes('No pick lists yet'));
  await p.click('main [role=tab]:has-text("Make a pick list")'); await wait(400);
  expect('the request waits: bolts 40 and nuts 10 to pick', (await text()).includes('Prakash Production') && await p.$eval('#pkqi0_0', x => x.value) === '40');
  await shot('1-start');
  expect('the start screen fits a phone', await fits());
  await p.click('main button[onclick="startPick(\'issue\',0)"]'); await wait(1200);
  expect('the list opens in walking order: nuts in the store, bolts 30 in Bin 1, bolts 10 in Bin 2',
    await p.evaluate(() => S.pkv && S.pkv.lines.map(l => l.item + ' ' + l.qty).join() === 'Nut 10,Bolt 30,Bolt 10') && (await text()).includes('Area A › Bin 1') && (await text()).includes('A-01'));
  const pick1 = await p.evaluate(() => S.pkv.id);
  const iB1 = await li('Bolt', 'Bin 1'), iB2 = await li('Bolt', 'Bin 2'), iN = await li('Nut', 'Main store');
  await p.fill('#pk_q' + iN, '10');
  await p.click('main button[onclick="pkScanLine(' + iB1 + ')"]');
  await scanType('a-01');
  expect('scanning the Bin 1 label (typed, any case) marks the place scanned on that line', await p.evaluate(j => !!S.pkv.lines[j]._sp, iB1) && await p.$eval('#pk_q' + iN, x => x.value) === '10');
  await p.click('main button[onclick="pkScanLine(' + iB1 + ')"]');
  await scanType('NO-SUCH');
  expect('an unknown code says so in the scanner and keeps it open', (await p.textContent('#modal')).includes('Nothing has this code'));
  await p.click('#modal button[aria-label]'); await wait(300);
  await p.fill('#pk_q' + iB1, '25');
  await p.fill('#pk_q' + iB2, '10');
  await shot('2-picking');
  expect('the picking screen fits a phone', await fits());
  await p.click('main button[onclick="savePicks()"]'); await wait(1000);
  expect('Save the picks: Bin 1 bolts 25 of 30 short, the rest picked, Bin 1 scanned', await p.evaluate(j => S.pkv.lines[j].status === 'short' && S.pkv.lines[j].scannedPlace, iB1) && Store.find('purchase.pick_list_line', l => l.pick_list_id === pick1 && l.status === 'pending').length === 0);
  await p.click('main button[onclick="pkOther(' + iB1 + ')"]'); await wait(800);
  expect('Take from another place lists Bin 2 with 60 free, ticked (not Bin 1, just found short), and suggests the 5 still short', (await p.textContent('#modal')).includes('Bin 2') && (await p.textContent('#modal')).includes('60') && await p.$eval('#pko_q', x => x.value) === '5' && await p.evaluate(() => S.pkOth.rows[S.pkOth.rows.findIndex((r, i) => document.getElementById('pko' + i).checked)].code === 'A-02'));
  await p.click('#modal button[onclick="pkOtherGo()"]'); await wait(1200);
  expect('a line is added: 5 bolts from Bin 2, taken from another place', await p.evaluate(() => S.pkv.lines.length === 4 && S.pkv.lines[3].added && S.pkv.lines[3].qty === 5) && (await text()).includes('Taken from another place'));
  await p.click('main button[onclick="pickDone()"]'); await wait(1200);
  expect('Done picking: picked, nothing short (40 bolts and 10 nuts taken)', await p.evaluate(() => S.pkv.status === 'picked' && S.pkv.short === 0));
  await tile('Give from store');
  expect('Give from store shows the picked list', (await text()).includes('Picked on') && (await text()).includes('PCK/'));
  await p.click('main button[onclick="givePicked(\'' + pick1 + '\')"]'); await wait(1200);
  expect('Give what was picked: bolts out of Bin 1 25 and Bin 2 15, nuts 10 out of the store', onHand(bolt, b1) === 5 && onHand(bolt, b2) === 55 && onHand(nut, main) === 40 && Store.get('purchase.pick_list', pick1).status === 'posted');

  // ---------- 2. A delivery: packing, package labels, sending
  const t30 = ok(api('parties.get', {}, tok.accMgr), 'lk').terms.find(t => t.name === '30 days').id;
  const cust = ok(api('parties.save', party({ name: 'Fresh Foods', phone: '9847011111', gstin: '32ABCDE1234F1Z5' }), tok.sales), 'cust').party;
  ok(editParty(tok.accMgr, cust.id, x => Object.assign(x.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
  const so = ok(api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === cust.id)[0].id, lines: [{ item_id: bolt.id, qty: 20 }] }, tok.sales), 'so').order;
  ok(api('orders.confirm', { id: so.id }, tok.sales), 'confirm');
  const sd = ok(api('picks.start', { kind: 'delivery', orderId: so.id }, tok.store), 'start2');
  let k2 = ok(api('picks.get', { id: sd.id }, tok.store), 'g2');
  ok(api('picks.save', { id: sd.id, lines: k2.lines.map(l => ({ id: l.id, picked: l.qty })) }, tok.store), 'pick2');
  ok(api('picks.done', { id: sd.id }, tok.store), 'done2');
  await p.evaluate(id => openPick(id), sd.id); await wait(1000);
  expect('the picked order shows the packing list with one carton holding everything picked', (await text()).includes('Packing list') && await p.$('#pp_k0') !== null);
  await p.fill('#pp_g0', '6.5'); await p.fill('#pp_n0', '6');
  await p.click('main button[onclick="savePacking()"]'); await wait(1000);
  expect('Save the packing: one package, 6.5 kg gross', await p.evaluate(() => S.pkv.packages.length === 1 && S.pkv.packages[0].gross === 6.5));
  await shot('3-packing');
  expect('the packing screen fits a phone', await fits());
  await p.click('main button:has-text("Labels for the packages")'); await wait(1000);
  expect('the Labels page opens on Packages with this package ticked', await p.evaluate(() => S.lb.kind === 'package') && await p.$eval('#lb_c0', x => x.checked));
  await p.click('main button[onclick="lbShow()"]'); await wait(1200);
  expect('the package label: a QR code, Fresh Foods, package 1 of 1', await p.$$eval('#lbsheet .lbl', x => x.length) === 1 && await p.$('#lbsheet svg.qr') !== null && (await text()).includes('Package 1 of 1 · Carton · 6.5 kg') && (await text()).includes('Fresh Foods'));
  await shot('4-label');
  await tile('Deliver');
  expect('Deliver shows the picked list against the order', (await text()).includes('Send what was picked'));
  await p.fill('#dv0', 'KL07AB1234');
  await p.click('main button[onclick="deliverPicked(\'' + sd.id + '\')"]'); await wait(1200);
  expect('Send what was picked: the last 5 bolts out of Bin 1 and 15 out of Bin 2 (40 left), the order delivered, the list posted',
    onHand(bolt, b1) === 0 && onHand(bolt, b2) === 40 && Store.get('sales.sales_order', so.id).status === 'delivered' && Store.get('purchase.pick_list', sd.id).status === 'posted');

  // ---------- 3. Place labels; scanning on Put away and on a count
  await tile('Labels');
  expect('the Labels page lists places with their codes', (await text()).includes('A-01') && (await text()).includes('A-02'));
  const ix = await p.evaluate(() => S.lb.rows.findIndex(r => r.code === 'A-01'));
  await p.check('#lb_c' + ix);
  await p.selectOption('#lb_size', '100x50');
  await p.click('main button[onclick="lbShow()"]'); await wait(1200);
  expect('the Bin 1 label, 100 × 50 mm: QR and A-01 in letters', await p.$('#lbsheet.s100x50 svg.qr') !== null && (await p.textContent('#lbsheet')).includes('A-01') && (await p.textContent('#lbsheet')).includes('Main store › Area A › Bin 1'));
  await tile('Put away');
  await p.click('main button[onclick="paScan(0,0)"]');
  await scanType('A-02');
  expect('scanning Bin 2 on Put away picks it for the line', await p.$eval('#pab0_0', x => x.value) === b2);
  const cnt = ok(api('counts.start', { kind: 'full_count', location_id: area }, tok.store), 'count');
  await p.evaluate(id => openCount(id), cnt.id); await wait(1000);
  await p.click('main button[onclick="pcScan()"]');
  await scanType('A-02');
  expect('scanning Bin 2 on a count goes to its lines', await p.evaluate(id => { const g = document.getElementById('pcg_' + id); return !!g && g.style.outline !== '' && g.contains(document.activeElement); }, b2));
  ok(api('counts.cancel', { id: cnt.id, version: cnt.version, reason: 'Test' }, tok.smgr), 'cancel count');

  // ---------- 4. Malayalam
  ok(api('user.language', { lang: 'ml' }, tok.store), 'ml');
  await as('kumar@demo.in');
  await p.evaluate(id => openPick(id), pick1); await wait(1000);
  expect('the pick list in Malayalam fits a phone', (await p.textContent('body')).includes('എടുത്തു') && await fits());
  await shot('5-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
