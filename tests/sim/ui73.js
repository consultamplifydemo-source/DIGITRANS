// Drop 7.3 in the real page, on a phone: freight paid and a transporter's bill on goods still waiting for inspection show
// the share held until inspection, with a note; after inspection the freight payment shows it moved; Malayalam too.
const { signInAs, party, approvedPo } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
  const co = () => Store.all('mdm.company')[0];
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const pexec = user('Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC'], '481920');
  const store = user('Chandran Stores', 'chandran@demo.in', ['STOREKEEPER'], '582930');
  const prod = user('Suresh Production', 'suresh@demo.in', ['PROD_SUP'], '683940');
  const acct = user('Biju Accounts', 'biju@demo.in', ['ACCOUNTANT'], '784950');
  const accMgr = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '885960');
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18 }, b), dt), 'i').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return i; };
  const sheet = mk({ name: 'MS sheet 2mm', hsn_sac: '7208', rate: 400 }), gloves = mk({ name: 'Safety gloves', hsn_sac: '6116', rate: 150 });
  Tx.run('t', Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], co(), ''), tx => tx.update('mdm.item', sheet.id, { inspection_required: true }));
  const vend = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847000003', customer: false, vendor: true }), pexec), 'v').party;
  const carrier = ok(api('parties.save', party({ name: 'Malabar Roadways', gstin: '32AAACM4321F1Z9', phone: '9847000004', customer: false, vendor: true }), pexec), 'c').party;
  [vend, carrier].forEach(v => ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'));
  const o = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: vend.id, expected_date: today, freight_terms: 'we_pay_transporter', lines: [{ item_id: sheet.id, qty: 100, rate: 300 }, { item_id: gloves.id, qty: 100, rate: 100 }] }, pexec), 'po').order.id }, pexec), 's').order, pexec);
  ok(api('grn.create', { poId: o.id, lines: o.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
  const g = Store.find('purchase.goods_receipt', x => x.purchase_order_id === o.id)[0];
  const bank = ok(api('freight.open', {}, store), 'fo').banks.find(x => x.kind !== 'cash');
  const fp = ok(api('freight.pay', { grnId: g.id, transporter_name: 'Ravi Lorry Service', transporter_pan: 'ABCPR1234K', lr_no: 'LR-901', amount: 2000, gst_mode: 'none', tds_mode: 'declaration', mode: 'upi', reference: 'UPI-77881', bank_account_id: bank.id }, store), 'fp');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page73.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a73-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.textContent('main');

  // ---------- 1. the storekeeper sees the freight with ₹1,500 held
  await signIn('chandran@demo.in', '582930');
  await p.evaluate(id => call('freight.get', { id: id }, function (x) { S.fr = x; go('freightView'); }), fp.id); await wait(700);
  let t = await main();
  expect('freight payment: ₹500 to stock and ₹1,500 held until inspection, with the note', /Held until inspection/.test(t) && t.includes('1,500') && t.includes('500') && /waiting for inspection/.test(t));
  expect('fits a phone', await fits());
  await shot('1-freight-held');

  // ---------- 2. the accountant works out a transporter's bill on the same receipt
  await signIn('biju@demo.in', '784950');
  await p.evaluate(gid => { S.lcs = null; go('landed'); }, g.id); await wait(800);
  const pv = ok(api('landed.preview', { charge_kind: 'freight', charge_party_id: carrier.id, vendor_bill_no: 'MR-55', vendor_bill_date: today, basis: 'value', amount: 1000, tax_code_id: g18, grnIds: [g.id] }, acct), 'pv');
  await p.evaluate(a => call('landed.sources', {}, function (d) { S.lcs = d; S.lcd = { kind: 'freight', party: a.party, no: 'MR-55', date: a.today, amount: 1000, tax: a.tax, basis: 'value', grns: { [a.gid]: true } }; S.lcPrev = a.pv; go('landedForm'); }),
    { party: carrier.id, today, tax: g18, gid: g.id, pv }); await wait(800);
  t = await main();
  expect('the charges screen offers the receipt waiting for inspection', t.includes(g.grn_no));
  expect('Work it out shows a Held until inspection column: ₹750 for the sheets, with the note', /Held until inspection/.test(t) && t.includes('750') && /waiting for inspection/.test(t));
  expect('fits a phone', await fits());
  await shot('2-landed-held');

  // ---------- 3. after inspection the freight shows the share moved
  const sl = Store.find('purchase.grn_line', l => l.goods_receipt_id === g.id && l.item_id === sheet.id)[0];
  ok(api('inspect.save', { id: sl.id, version: Store.get('purchase.grn_line', sl.id).version, accepted: 80, rejected: 20, reason: 'Edges rusted' }, prod), 'inspect');
  await signIn('chandran@demo.in', '582930');
  await p.evaluate(id => call('freight.get', { id: id }, function (x) { S.fr = x; go('freightView'); }), fp.id); await wait(700);
  t = await main();
  expect('after inspection: ₹1,700 to stock, ₹300 to freight inward, nothing held', t.includes('1,700') && t.includes('300') && !/Held until inspection/.test(t));
  await shot('3-freight-moved');

  // ---------- 4. in Malayalam
  const fp2 = (() => { const o2 = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: vend.id, expected_date: today, lines: [{ item_id: sheet.id, qty: 10, rate: 300 }] }, pexec), 'po2').order.id }, pexec), 's2').order, pexec);
    ok(api('grn.create', { poId: o2.id, lines: o2.lines.map(l => ({ poLineId: l.id, qty: 10 })) }, store), 'grn2');
    const g2 = Store.find('purchase.goods_receipt', x => x.purchase_order_id === o2.id)[0];
    return ok(api('freight.pay', { grnId: g2.id, transporter_name: 'Ravi Lorry Service', transporter_pan: 'ABCPR1234K', lr_no: 'LR-902', amount: 400, gst_mode: 'none', tds_mode: 'declaration', mode: 'upi', reference: 'UPI-77882', bank_account_id: bank.id }, store), 'fp2'); })();
  ok(api('user.language', { lang: 'ml' }, store), 'ml');
  await signIn('chandran@demo.in', '582930');
  await p.evaluate(id => call('freight.get', { id: id }, function (x) { S.fr = x; go('freightView'); }), fp2.id); await wait(700);
  t = await main();
  expect('Malayalam: held until inspection and the note', t.includes('പരിശോധന വരെ മാറ്റിവച്ചത്') && t.includes('പരിശോധനയ്ക്ക് കാത്തിരിക്കുന്ന സാധനങ്ങൾ'));
  expect('fits a phone in Malayalam', await fits());
  await shot('4-ml');
  await b.close();
  finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
