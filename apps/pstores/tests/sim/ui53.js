// Drop 5.3 in the real page: Accounts gives a vendor a TDS code, the bill shows TDS, Purchase raises a debit note that Accounts posts,
// freight is shared over receipts, and the store sends material for job work and takes the unused part back.
const { signInAs, party } = require('./lib.js');
const { approvedPo } = require('./poapprove.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  ok(api('modules.apply', { changes: [{ code: 'JOB', on: true }] }, dt), 'job');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], pexec: ['Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']], store: ['Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']],
    acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']], accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const setS = (key, value) => { const s = ok(api('settings.list', {}, tok.sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, tok.sup), 'set ' + key); };
  setS('tds.enabled', 'yes');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const mk = b => { const i = ok(api('items.save', Object.assign({ tax_code_id: g18, base_uom: 'NOS' }, b), dt), 'i').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'); return i; };
  const steel = mk({ name: 'Steel plate', hsn_sac: '7208', base_uom: 'KGS', rate: 2000 }), flange = mk({ name: 'Machined flange', hsn_sac: '7307', rate: 150 });
  const vend = (o) => { const v = ok(api('parties.save', party(Object.assign({ customer: false, vendor: true }, o)), tok.pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, tok.accMgr), 'verify'); return v; };
  const v1 = vend({ name: 'Kochi Steel Works', gstin: '32AAACK1111F1Z1', pan: 'AAACK1111F', party_type: 'company', phone: '9847100001' });
  const v2 = vend({ name: 'Ramesh Transport', phone: '9847100002', party_type: 'individual', vendorFields: { vendor_category: 'transporter' } });
  const v3 = vend({ name: 'Precision Machining', gstin: '32AAACP3333F1Z3', pan: 'AAACP3333F', party_type: 'company', phone: '9847100003', vendorFields: { vendor_category: 'job_worker' } });
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  let prompts = []; p.on('dialog', d => { const a = prompts.shift(); if (d.type() === 'prompt') d.accept(a == null ? 'ok' : a); else d.accept(); });
  // Purchase & Stores port: messages stay until tapped (Drop 17.8), so they are tapped away before each click, as a person would;
  // an item list behind its Find box (Drop 24.3) is visually hidden, so a pick goes to the list itself, as ifPick does.
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  const sel0 = p.selectOption.bind(p); p.selectOption = (sel, v, o) => sel0(sel, v, Object.assign({ force: true }, o));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page53.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const results = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= 390);
  const as = async (login) => {
    await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(900);
  };
  const tile = async name => { await toTile(p, name); await p.click(`.tile:has(span:text-is("${name}"))`); await wait(800); };
  const main = () => p.textContent('main');

  // 1. Accounts gives the vendor TDS 194C
  await as('biju@demo.in');
  await p.evaluate(id => openParty(id), v1.id).catch(async () => { await tile('Vendors'); await p.click('#app button.item:has-text("Kochi Steel")'); });
  await wait(900);
  const c194 = Store.find('mdm.tax_code', t => t.name.indexOf('6(i) contractor (others)') >= 0)[0];
  await p.selectOption('#ve_tds_tax_code_id', c194.id);
  await shot('d53-1-tds');
  await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('vendor TDS code saved from the party screen', Store.find('mdm.vendor', v => v.party_id === v1.id)[0].tds_tax_code_id === c194.id);

  // a bill above the single limit
  const mkPo = (vendorId, lines, extra) => { const o = ok(api('po.save', Object.assign({ vendorPartyId: vendorId, expected_date: today, lines }, extra || {}), tok.pexec), 'po').order; return approvedPo(ok(api('po.submit', { id: o.id }, tok.pexec), 'sub').order, tok.pexec); };   // Drop 24: approved by someone else
  const po = mkPo(v1.id, [{ item_id: steel.id, qty: 20, rate: 2000 }]);
  ok(api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 20 }] }, tok.store), 'grn');
  const bill = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KSW-9', vendor_bill_date: today, lines: [{ poLineId: po.lines[0].id, qty: 20 }] }, tok.acct), 'bill');
  await p.evaluate(id => openPBill(id), bill.id); await wait(900);
  expect('bill view shows TDS and the net payable', (await main()).includes('TDS deducted') && (await main()).includes('Payable after TDS'));
  await shot('d53-2-bill');

  // 2. Purchase raises a debit note; Accounts posts it
  await as('priya@demo.in'); await tile('Debit notes');
  await p.click('main .btn:has-text("New")'); await wait(700);
  await p.selectOption('#dn_party', v1.id); await wait(800);
  await p.selectOption('#dn_bill', bill.id); await wait(500);
  await p.selectOption('#dn_kind', 'goods_return'); await wait(500);
  await p.fill('#dq0', '2'); await p.fill('#dn_note', 'Edges cracked');
  expect('goods sent back: the stock tick is on and a store is picked', await p.isChecked('#dk0') && !!(await p.inputValue('#dl0')));
  await shot('d53-3-debit');
  expect('debit note form fits a phone', await fits());
  await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('draft saved, printable', (await main()).includes('DEBIT NOTE') && (await main()).includes('Someone else in Accounts posts it'));
  await as('biju@demo.in'); await tile('Debit notes');
  await p.click('#app button.item'); await wait(800);
  await p.click('main .btn:has-text("Post")'); await wait(900);
  expect('Accounts posts it', Store.all('purchase.debit_note')[0].status === 'posted');

  // 3. freight
  editV2: { const pg = ok(api('parties.get', { id: v2.id, noLookups: true }, tok.acct), 'pg').party; ok(api('parties.save', { id: pg.id, version: pg.version, name: pg.name, legal_name: pg.legal_name, party_type: pg.party_type, business_category_id: pg.business_category_id, gstin: pg.gstin, pan: pg.pan, msme_category: pg.msme_category, address: pg.address, points: pg.points, contact: pg.contact, customer: {}, vendor: Object.assign({}, pg.vendor, { tds_tax_code_id: Store.find('mdm.tax_code', t => t.name.indexOf('6(i) contractor (individual') >= 0)[0].id }), isCustomer: false, isVendor: true }, tok.acct), 'v2'); }
  await as('biju@demo.in'); await tile('Freight and charges');
  await p.click('main .btn:has-text("New")'); await wait(700);
  await p.selectOption('#lc_party', v2.id); await p.fill('#lc_no', 'RT-5'); await p.fill('#lc_amount', '35000'); await p.selectOption('#lc_tax', g18);
  await p.check('#lg0');
  await p.click('main button[onclick*="landed.preview"]'); await wait(900);
  expect('preview shows the share, GST and TDS at 20% (no PAN)', (await main()).includes('To stock') && (await main()).includes('TDS 393(1) 6(i) @ 20%'));
  await shot('d53-4-freight');
  expect('freight form fits a phone', await fits());
  await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('saved and posted', Store.all('purchase.landed_cost').length === 1 && (await main()).includes('RT-5'));

  // 4. job work
  const jwPo = mkPo(v3.id, [{ item_id: flange.id, qty: 10, rate: 150 }], { po_type: 'job_work' });
  await as('chandran@demo.in'); await tile('Job work');
  await p.click('main .btn:has-text("Send material")'); await wait(800);
  await p.selectOption('#jw_party', v3.id); await wait(500);
  await p.selectOption('#jw_po', jwPo.id); await wait(500);
  await p.fill('#jw_process', 'Machine to drawing F-12');
  await p.selectOption('#ji0', steel.id); await p.fill('#jq0', '12'); await p.selectOption('#jo0', flange.id); await p.fill('#jp0', '1');
  await shot('d53-5-jobwork');
  expect('job work form fits a phone', await fits());
  await p.click('main .btn:has-text("Send material")'); await wait(900);
  expect('challan printed: rule 55 wording, the worker\'s GSTIN', (await main()).includes('DELIVERY CHALLAN FOR JOB WORK') && (await main()).includes('32AAACP3333F1Z3'));
  await p.fill('#jb0', '2'); await p.click('main .card .btn:has-text("Save")'); await wait(900);
  const ln = Store.all('purchase.job_work_line')[0];
  expect('2 kg taken back unused', Number(ln.qty_returned) === 2);
  await shot('d53-6-challan');

  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1;   // a failed expectation fails the run
})();
