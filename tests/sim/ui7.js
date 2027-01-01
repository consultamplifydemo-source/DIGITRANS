// Drop 7 in the real page, at phone width and at desktop width: the grouped home screen, the side menu on a wide screen,
// returned goods decided out of quarantine, freight paid on arrival, a refund voucher, a checklist written on screen, and
// customers imported from an Excel file built from the downloaded template.
const { signInAs, party, editParty, approvedPo } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const XLSX_LIB = process.env.XLSX_LIB || path.join(__dirname, '../../../../xlsxlib/node_modules/xlsx');
const XL = fs.existsSync(XLSX_LIB) ? require(XLSX_LIB) : null;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], exec: ['Asha Sales', 'asha@demo.in', ['SALES_EXEC']], store: ['Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']],
    smgr: ['Mohan Stores Head', 'mohan@demo.in', ['STORE_MGR']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']], accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']], pexec: ['Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const setS = (key, value) => { const s = ok(api('settings.list', {}, tok.sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, tok.sup), 'set ' + key); };
  setS('returns.disposition', 'quarantine'); setS('receipts.refund_voucher', 'yes');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  let bolt = ok(api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100, floor_price: 50 }, dt), 'i').item;
  ok(api('items.verifyTax', { id: bolt.id, version: bolt.version }, tok.acct), 'v');
  ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 60 }, tok.store), 'open');
  const cust = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5' }), tok.exec), 'c').party;
  ok(editParty(tok.accMgr, cust.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'credit');
  const custId = Store.find('mdm.customer', c => c.party_id === cust.id)[0].id;
  const o = ok(api('orders.save', { customerId: custId, lines: [{ item_id: bolt.id, qty: 10 }] }, tok.exec), 'o').order;
  ok(api('orders.confirm', { id: o.id }, tok.exec), 'conf');
  const pend = ok(api('deliveries.pending', {}, tok.store), 'dp').find(x => x.id === o.id);
  ok(api('deliveries.create', { orderId: o.id, lines: pend.lines.map(l => ({ soLineId: l.soLineId, qty: l.left })) }, tok.store), 'd');
  const inv = ok(api('invoices.create', { orderId: o.id }, tok.exec), 'inv');
  const il = Store.find('sales.invoice_line', l => l.invoice_id === inv.id)[0];
  let cn = ok(api('credit.save', { invoice_id: inv.id, reason_kind: 'goods_return', note: 'Wrong grade', lines: [{ invoiceLineId: il.id, qty: 4 }] }, tok.exec), 'cn');
  const aw = ok(api('credit.awaited', {}, tok.store), 'aw').find(x => x.id === cn.id);
  ok(api('credit.receive', { id: cn.id, version: aw.version, lines: [{ lineId: aw.lines[0].id, qty: 4, condition: 'damaged' }] }, tok.store), 'recv');
  const vend = ok(api('parties.save', party({ name: 'Kochi Fasteners', phone: '9847100001', gstin: '32AAACK1111F1Z1', pan: 'AAACK1111F', party_type: 'company', customer: false, vendor: true }), tok.pexec), 'v').party;
  ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, tok.accMgr), 'ver');
  const po = (() => { const x = ok(api('po.save', { vendorPartyId: vend.id, freight_terms: 'we_pay_transporter', freight_estimate: 900, lines: [{ item_id: bolt.id, qty: 20, rate: 58 }] }, tok.pexec), 'po').order; return approvedPo(ok(api('po.submit', { id: x.id }, tok.pexec), 's').order, tok.pexec); })();
  ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, tok.store), 'grn');
  ok(api('receipts.create', { partyId: cust.id, amount: 11800, mode: 'neft_rtgs', instrument_no: 'UTR90', advance: true, advance_tax_code_id: g18 }, tok.acct), 'adv');

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  if (XL) await p.route('**/xlsx.full.min.js', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(XLSX_LIB, 'dist/xlsx.full.min.js'), 'utf8') }));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page7.html'); fs.writeFileSync(file, html);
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

  // ---------- phone: grouped home, then returned goods
  await as('mohan@demo.in');
  expect('phone: grouped home shows department groups', (await p.$$('.tile.grp')).length >= 2 && !!(await p.$('.tile:has(span:text-is("Stores"))')));
  expect('phone: no side menu', !(await p.isVisible('#side')));
  await shot('d7-1-grouped-phone');
  await tile('Stores');
  expect('the Stores group opens its tasks', !!(await p.$('.tile:has(span:text-is("Returned goods"))')) && !!(await p.$('.tile:has(span:text-is("Freight paid"))')));
  await tile('Returned goods');
  expect('returned goods wait in quarantine', (await main()).includes('Wrong grade') === false && (await main()).includes('Steel bolt M8') && (await main()).includes('4 waiting'));
  await p.click('main .btn:has-text("Decide")'); await wait(400);
  await p.fill('#dq0', '3');
  await p.click('main .btn:has-text("Split the quantity")'); await wait(300);
  await p.fill('#dq1', '1'); await p.fill('#dn1', 'Bent');
  await p.selectOption('#da1', 'scrap'); await wait(300);
  await p.fill('#dq0', '3'); await p.fill('#dq1', '1'); await p.fill('#dn1', 'Bent');
  await shot('d7-2-decide');
  expect('decide form fits a phone', await fits());
  await p.click('main .btn:has-text("Save")'); await wait(900);
  const disp = Store.all('sales.return_disposition');
  expect('3 back to the store, 1 scrapped', disp.length === 2 && disp.some(d => d.action === 'restock' && Number(d.qty) === 3) && disp.some(d => d.action === 'scrap' && Number(d.qty) === 1));

  // ---------- phone: freight paid on arrival by the storekeeper
  await as('chandran@demo.in');
  await tile('Stores'); await tile('Freight paid');
  await p.click('main .btn:has-text("Pay freight")'); await wait(800);
  const grnOpt = await p.$eval('#fr_grn', s => s.options[1].value); await p.selectOption('#fr_grn', grnOpt); await wait(800);
  expect('the receipt shows its order\'s freight terms', (await main()).includes('We pay the transporter'));
  await p.fill('#fr_name', 'Ramesh Transport'); await p.fill('#fr_pan', 'ABCPR1234K'); await p.fill('#fr_lr', 'LR-551'); await p.fill('#fr_amt', '900');
  await shot('d7-3-freight');
  expect('freight form fits a phone', await fits());
  await p.click('main .btn:has-text("Pay freight")'); await wait(900);
  expect('freight paid: GST under reverse charge, added to stock', (await main()).includes('LR-551') && (await main()).includes('GST under reverse charge') && Store.all('purchase.freight_payment').length === 1);

  // ---------- desktop: side menu, refunds, checklist, import
  await p.setViewportSize({ width: 1280, height: 860 });
  await as('biju@demo.in');
  expect('desktop: the side menu lists the person\'s tasks by department', await p.isVisible('#side') && (await p.textContent('#side')).includes('Accounts') && (await p.textContent('#side')).includes('Refunds'));
  expect('desktop: home tiles in many columns', await p.evaluate(() => getComputedStyle(document.querySelector('.grid')).gridTemplateColumns.split(' ').length >= 4));
  await shot('d7-4-desktop-home');
  await p.click('#side .sl:has-text("Refunds")'); await wait(900);
  await p.click('main .mini:has-text("Refund")'); await wait(300);
  await p.fill('#rf_amt0', '5900'); await p.fill('#rf_ref0', 'UTR91'); await p.fill('#rf_why0', 'Half the job cancelled');
  await p.click('main .line .btn:has-text("Refund")'); await wait(900);
  expect('refund voucher with half the GST taken back', (await main()).includes('REFUND VOUCHER') && (await main()).includes('CGST 9%') && Store.all('fin.refund_voucher').length === 1);
  await shot('d7-5-refund-desktop');

  await as('mohan@demo.in');
  await p.click('#side .sl:has-text("Checklists")'); await wait(900);
  await p.click('main .btn:has-text("New")'); await wait(500);
  expect('desktop: the form sits in two columns', await p.evaluate(() => getComputedStyle(document.querySelector('main .card')).gridTemplateColumns.split(' ').length === 2));
  await p.fill('#ce_name', 'Dispatch: cartons'); await p.selectOption('#ce_kind', 'dispatch');
  await p.fill('#cp0', 'Cartons sealed'); await p.selectOption('#cc0', 'yes');
  await shot('d7-6-checklist-desktop');
  await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('checklist saved for dispatch, for everything', Store.find('mdm.item_checklist', c => c.name === 'Dispatch: cartons' && c.kind === 'dispatch' && c.scope === 'all').length === 1 && (await main()).includes('Dispatch: cartons'));
  expect('desktop pages do not scroll sideways', await fits());

  if (XL) {
    await as('ravi@demo.in');
    await p.click('#side .sl:has-text("Import from Excel")'); await wait(900);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('main .btn:has-text("Download the Excel format")')]);
    const tpl = path.join(OUT, 'tpl7.xlsx'); await dl.saveAs(tpl);
    const wb = XL.readFile(tpl), ws = wb.Sheets.Data, keys = XL.utils.sheet_to_json(ws, { header: 1 })[1];
    expect('the template has the Data, Choices, Example and How to fill sheets, keys in row 2', ['Data', 'Choices', 'Example', 'How to fill'].every(n => wb.SheetNames.includes(n)) && keys.includes('gstin') && keys.includes('segment'));
    const bcat = Store.all('mdm.business_category')[0].name;
    const row = (o) => keys.map(k => o[k] || '');
    XL.utils.sheet_add_aoa(ws, [row({ name: 'Menon Stores', party_type: 'proprietorship', business_category: bcat, mobile: '9847200001', address_line1: 'Market Road', city: 'Thrissur', state: 'Kerala', pin_code: '680001', segment: 'retailer' }),
      row({ name: 'Bad Row', party_type: 'proprietorship', business_category: bcat, mobile: '12', address_line1: 'x', city: 'y', state: 'Narnia', pin_code: '1', segment: 'retailer' })], { origin: 'A3' });
    const filled = path.join(OUT, 'filled7.xlsx'); XL.writeFile(wb, filled);
    await p.setInputFiles('#im_file', filled); await wait(1500);
    expect('the file is checked first: 1 good, row 4 to correct', (await main()).includes('Checked: 1 / 2') && (await main()).includes('Narnia'));
    await shot('d7-7-import-check');
    await p.click('main .btn:has-text("Import the correct rows")'); await wait(1500);
    expect('the good row is imported and logged', (await main()).includes('Imported: 1 / 1') && Store.find('mdm.party', x => x.name === 'Menon Stores').length === 1 && !Store.find('mdm.party', x => x.name === 'Bad Row').length);
    await shot('d7-8-import-done');
  } else results.push('PASS (import skipped: no xlsx library at ' + XLSX_LIB + ')');

  await p.setViewportSize({ width: 390, height: 844 });
  await as('biju@demo.in');
  expect('Home always shows departments: no Home screen switch (Drop 25.1)', (await p.$$('.tile.grp')).length >= 1 && !(await p.$('.card .chips button:has-text("All icons")')));
  expect('phone home fits', await fits());
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
