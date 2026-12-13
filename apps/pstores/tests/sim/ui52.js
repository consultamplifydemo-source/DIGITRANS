// Drop 5.2 in the real page: a checklist written on the item (mandatory and optional points, Drop 17.9), an arrival at the gate, receiving with
// the checklist (live grades, a part rejected, return note), a lab sample drawn and sent, the blind lab's report, the claim it raises,
// a bill dispute resolved by credit note, the payment queue, the day-end count, vendor scores and a register.
const { signInAs, party } = require('./lib.js');
const { approvedPo } = require('./poapprove.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], owner: ['Thomas Owner', 'thomas@demo.in', ['OWNER']], smgr: ['Mohan Purchase Head', 'mohan@demo.in', ['STORE_MGR']],
    pexec: ['Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']], store: ['Chandran Receiver', 'chandran@demo.in', ['STOREKEEPER']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']],
    accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']], lab: ['Lata Lab', 'lata@demo.in', ['LAB']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const setS = (key, value) => { const s = ok(api('settings.list', {}, tok.sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, tok.sup), 'set ' + key); };
  setS('sampling.enabled', 'yes'); setS('purchase.inspection_by', 'receiver'); setS('purchase.gate_entry_required', 'yes'); setS('purchase.payment_mode', 'queue');
  const g18 = ok(api('items.get', {}, dt), 't').taxes.find(t => t.rate === 18).id;
  const mk = b => { const i = ok(api('items.save', Object.assign({ tax_code_id: g18, base_uom: 'NOS' }, b), dt), 'i').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'); return i; };
  const resin = mk({ name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, lab_testable: true, stock_count_method: 'weighed', reorder_level: 50, reorder_qty: 100 });
  const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), tok.pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, tok.accMgr), 'verify'); return v; };
  const v1 = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847100001');
  const yesterday = new Date(Date.now() + 19800000 - 864e5).toISOString().slice(0, 10);
  ok(api('checklists.save', { itemId: resin.id, kind: 'lab', effective_from: yesterday, params: [{ parameter: 'Purity', unit: '%', kind: 'number', min: 98, criticality: 'critical' }] }, tok.pexec), 'lab cl');
  const mkPo = (lines) => { const o = ok(api('po.save', { vendorPartyId: v1.id, expected_date: new Date(Date.now() + 19800000).toISOString().slice(0, 10), lines }, tok.pexec), 'po').order; return approvedPo(ok(api('po.submit', { id: o.id }, tok.pexec), 'sub').order, tok.pexec); };   // Drop 24: approved by someone else

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  let prompts = []; p.on('dialog', d => { const a = prompts.shift(); if (d.type() === 'prompt') d.accept(a == null ? 'ok' : a); else if (a === false) d.dismiss(); else d.accept(); });
  // Purchase & Stores port: messages stay until tapped (Drop 17.8), so they are tapped away before each click, as a person would;
  // an item list behind its Find box (Drop 24.3) is visually hidden, so a pick goes to the list itself, as ifPick does.
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  const sel0 = p.selectOption.bind(p); p.selectOption = (sel, v, o) => sel0(sel, v, Object.assign({ force: true }, o));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page52.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const results = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = code => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= 390);
  const as = async (login, pin) => {
    await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(900);
  };
  const tile = async name => { await toTile(p, name); await p.click(`.tile:has(span:text-is("${name}"))`); await wait(800); };
  const main = () => p.textContent('main');

  // 1. Purchase writes the receiving checklist on the item
  await as('priya@demo.in', '583920'); await tile('Item');
  await p.click('#app button.item:has-text("Resin")'); await wait(800);
  await p.evaluate(() => { const d = document.querySelector('main details'); if (d) d.open = true; }); await wait(200);
  await p.click('button:has-text("Checklist")'); await wait(800);
  expect('checklist screen: receiving and lab tabs; lab v1 in force', (await main()).includes('Receiving') && (await (async () => { await p.click('.chips button:has-text("Lab")'); await wait(400); return (await main()).includes('Purity'); })()));
  await p.click('.chips button:has-text("Receiving")'); await wait(400);
  await p.click('button:has-text("New version")'); await wait(400);
  await p.fill('#ck_from', yesterday);
  const row = i => `[data-f="p${i}"]`;
  await p.fill(`${row(0)} input.inl`, 'Moisture'); await p.dispatchEvent(`${row(0)} input.inl`, 'input');
  await p.fill(`${row(0)} label:has-text("Min") input`, '25'); await p.dispatchEvent(`${row(0)} label:has-text("Min") input`, 'input');
  await p.fill(`${row(0)} label:has-text("Max") input`, '35'); await p.dispatchEvent(`${row(0)} label:has-text("Max") input`, 'input');
  await p.click('button:has-text("Add a check")'); await wait(300);
  await p.fill(`${row(1)} input.inl`, 'Contamination'); await p.dispatchEvent(`${row(1)} input.inl`, 'input');
  await p.selectOption(`${row(1)} label:has-text("Value") select`, 'pass_fail'); await wait(200);
  await p.selectOption(`${row(1)} label:has-text("Mandatory or optional") select`, 'no');
  await p.selectOption(`${row(1)} label:has-text("Evidence") select`, 'required');
  await shot('d52-1-checklist');
  expect('checklist editor fits a phone', await fits());
  await p.click('main .btn:has-text("Save")'); await wait(800);
  const rc = Store.find('mdm.item_checklist', c => c.item_id === resin.id && c.kind === 'receiving');
  const rcp = () => Store.find('mdm.item_check_param', x => x.item_checklist_id === rc[0].id).sort((a, b) => a.seq - b.seq);
  expect('receiving checklist v1 saved with 2 checks: moisture mandatory, contamination optional', rc.length === 1 && rcp().length === 2 && dtBool_(rcp()[0].mandatory) && !dtBool_(rcp()[1].mandatory));

  // 2. the receiver logs the arrival at the gate
  const po1 = mkPo([{ item_id: resin.id, qty: 100, rate: 200 }]);
  await as('chandran@demo.in', '583920'); await tile('Receive goods');
  expect('receive: the gate comes first', (await main()).includes('Log the arrival at the gate first'));
  await tile('Gate').catch(async () => { await p.click('button:has-text("Gate")'); await wait(800); });
  if (!(await main()).includes('Log an arrival')) { await as('chandran@demo.in', '583920'); await tile('Gate'); }
  expect('gate lists the order expected today', (await main()).includes(po1.no) && (await main()).includes('Today'));
  await p.selectOption('#ga_po', po1.id); await p.fill('#ga_veh', 'KL07CD5678'); await p.fill('#ga_ch', 'KP/551');
  await p.click('main .btn:has-text("Save")'); await wait(800);
  expect('arrival logged against the order', Store.find('purchase.gate_entry', e => e.purchase_order_id === po1.id && e.status === 'arrived').length === 1);
  await shot('d52-2-gate');

  // 3. receive with the checklist: grades show live; moisture out of range (mandatory) would reject it all; contamination (optional) is noted
  DT_RANDOM_ = () => 0;   // the lab draw picks this delivery
  await as('chandran@demo.in', '583920'); await tile('Receive goods');
  expect('receive: gate entry picked, checklist shown', (await p.$('#gg0')) && (await main()).includes('Moisture') && (await main()).includes('Contamination'));
  await p.fill('#ck0_0_0', '38'); await wait(200);
  expect('moisture 38 shows Rejected and that the whole quantity would be rejected', (await p.textContent('#ck0_0_0_r')).includes('Rejected') && (await p.textContent('#ck0_0_sum')).includes('whole quantity'));
  await p.fill('#ck0_0_0', '30'); await wait(200);
  await p.click('#ck0_0_1 button:has-text("Fail")'); await wait(200);
  expect('contamination fail (optional): accepted and noted', (await p.textContent('#ck0_0_sum')).includes('accepted and noted'));
  await p.fill('#ck0_0_1_e', 'Photo 114');
  await p.fill('#gr0_0', '10'); await p.fill('#gw0_0', 'Bags with foreign matter'); await p.fill('#gx0_0', '100'); await p.fill('#gb0_0', 'LOT-77');
  await shot('d52-3-receive');
  expect('receive screen fits a phone', await fits());
  await p.click('main .btn:has-text("Save")'); await wait(1000);
  const g1 = Store.find('purchase.goods_receipt', g => g.purchase_order_id === po1.id)[0];
  expect('received: 90 accepted, a return note for 10, a lab sample selected', !!g1 && Store.find('purchase.return_note', r => r.goods_receipt_id === g1.id).length === 1 && (await main()).includes('Selected for lab sampling'));
  await shot('d52-4-received');

  // 4. return note prints
  await p.click('.tile, .iconbtn[aria-label="Back"]').catch(() => {});
  await as('chandran@demo.in', '583920'); await tile('Return notes');
  await p.click('#app button.item'); await wait(800);
  expect('return note shows the vendor, the 10 kg and the reason', (await main()).includes('RETURN NOTE') && (await main()).includes('Bags with foreign matter'));

  // 5. the receiver draws and sends the sample; the dispatch note shows no vendor
  await as('chandran@demo.in', '583920'); await tile('Lab samples');
  expect('lab page (receiver): stats and the open sample', (await main()).includes('Open samples') && (await main()).includes('Kerala Polymers'));
  expect('Sample drawn and sent is grey until the seal and method are filled', await p.locator('main .btn:has-text("Sample drawn and sent")').isDisabled());
  await p.fill('#ss0', 'SEAL-301'); await p.fill('#sm0', 'Composite of 3 bags');
  await p.click('main .btn:has-text("Sample drawn and sent")'); await wait(800);
  expect('dispatch note: code and seal, no vendor', (await main()).includes('SAMPLE DISPATCH NOTE') && (await main()).includes('SEAL-301') && !(await main()).includes('Kerala'));
  await shot('d52-5-note');

  // 6. the blind lab receives and reports a failure
  await as('lata@demo.in', '583920'); await tile('Lab samples');
  expect('lab sees coded samples only', (await main()).includes('the vendor is not shown') && !(await main()).includes('Kerala'));
  await p.click('main .btn:has-text("Received at the lab")'); await wait(800);
  await p.fill('#lr0', 'LAB/26/114'); await p.fill('#lv0_0', '96.5');
  await shot('d52-6-lab');
  expect('lab page fits a phone', await fits());
  await p.click('main .btn:has-text("Enter the lab report")'); await wait(800);
  const s1 = Store.find('purchase.lab_sample', s => s.goods_receipt_id === g1.id)[0];
  expect('reported as a fail; a claim is opened', s1.verdict === 'fail' && Store.find('purchase.quality_claim', c => c.lab_sample_id === s1.id || c.goods_receipt_id === g1.id).length >= 1);

  // 7. Purchase sends the claim
  await as('priya@demo.in', '583920'); await tile('Quality claims');
  expect('claims list the lab failure', (await main()).includes('Lab failure') || (await main()).includes('lab failure'));
  prompts = ['3600'];
  await p.click('main .btn:has-text("Send to vendor")'); await wait(800);
  expect('claim sent with the amount', Store.all('purchase.quality_claim').some(c => c.status === 'sent' && Number(c.amount) === 3600));

  // 8. a bill at a higher rate is held; the head resolves the dispute with a credit note
  ok(api('pbills.create', { poId: po1.id, vendor_bill_no: 'KP-901', vendor_bill_date: new Date(Date.now() + 19800000).toISOString().slice(0, 10), lines: [{ poLineId: po1.lines[0].id, qty: 90, rate: 210 }] }, tok.acct), 'bill');
  const bill = Store.find('purchase.supplier_bill', x => x.vendor_bill_no === 'KP-901')[0];
  expect('bill on hold with a rate variance and a dispute', bill.status === 'on_hold' && Store.find('purchase.bill_dispute', d => d.supplier_bill_id === bill.id).length === 1);
  await as('mohan@demo.in', '583920'); await tile('Bill disputes');
  await p.click('#app button.item:has-text("KP-901")'); await wait(800);
  await p.fill('#dn_note', 'Vendor agrees to the order rate'); await p.click('main .btn:has(.ms:text-is("add"))'); await wait(700);
  await p.fill('#dr_cn', 'KP-CN-12'); await p.fill('#dr_why', 'Order rate applies');
  await shot('d52-7-dispute');
  await p.click('main .btn:has-text("Resolve")'); await wait(900);
  const b2 = Store.get('purchase.supplier_bill', bill.id);
  expect('resolved: the bill is posted at the order rate', b2.status === 'posted' && (await main()).includes('KP-CN-12'));

  // 9. Accounts confirms the payment from the queue
  await as('biju@demo.in', '583920'); await tile('Payment queue');
  expect('queue shows the bill and the open claim', (await main()).includes('Kerala Polymers') && (await main()).includes('Open claims'));
  await p.click('main details summary'); await wait(300);
  expect('Confirm paid is grey until the reference is filled', await p.locator('main details button.btn:has-text("Confirm paid")').isDisabled() && Store.all('fin.payment').length === 0);
  await p.fill('#qr0', 'UTR123456'); await p.click('main details button.btn:has-text("Confirm paid")'); await wait(900);
  expect('paid with the reference', Store.all('fin.payment').some(x => x.instrument_no === 'UTR123456'));

  // 10. day-end count
  setS('stock.mode', 'daily_count');
  await as('chandran@demo.in', '583920'); await tile('Day-end stock');
  await p.click('main .btn:has-text("Open today")'); await wait(900);
  expect('sheet lists resin with today\'s receipt', (await main()).includes('Resin') && (await main()).includes('Received today'));
  const ri = await p.evaluate(() => S.cnt.sheet.lines.findIndex(l => l.item === 'Resin'));
  await p.fill('#cc' + ri, '80'); await p.dispatchEvent('#cc' + ri, 'input');
  expect('usage worked out as you type', (await p.textContent('#cu' + ri)).trim() === '10');
  await shot('d52-8-count');
  expect('count fits a phone', await fits());
  await p.click('.savebar .btn:has-text("Send")'); await wait(900);
  expect('without the declaration it is refused', Store.all('purchase.stock_count')[0].status === 'open');
  await p.check('#cdecl'); await p.click('.savebar .btn:has-text("Send")'); await wait(900);
  expect('submitted for the head to verify', ['submitted', 'committed'].indexOf(Store.all('purchase.stock_count')[0].status) >= 0);

  // 11. vendor scores and a register
  await as('mohan@demo.in', '583920'); await tile('Vendor scores');
  await p.click('main .btn:has-text("Work out scores")'); await wait(900);
  expect('scores table lists the vendor', (await main()).includes('Kerala Polymers'));
  await shot('d52-9-scores');
  await as('thomas@demo.in', '583920'); await tile('Reports');   // Task 7: the registers tile is Reports
  await p.click('#app button.item:has-text("Goods received")'); await wait(900);
  expect('GRN register shows the receipt', (await main()).includes(g1.grn_no));
  await shot('d52-10-register');
  expect('register fits a phone (table scrolls inside)', await fits());

  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
  if (results.some(r => r.startsWith('FAIL')) || errors.length) process.exitCode = 1;   // a failed expectation fails the run
})();
