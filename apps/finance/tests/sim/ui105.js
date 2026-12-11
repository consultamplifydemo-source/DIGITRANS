// Drop 10.5 in the real page, on a phone: the accountant reads GSTR-1 and makes its file, brings in GSTR-2B; records the challan; the
// Accounts Manager posts the set-off and marks it filed; an e-invoice number on the printed bill; Malayalam.
const { fullLedgers, signInAs, addUser, party, editParty } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
  const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); return signInAs(login, u.tempPin, pin); };
  const acc = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '481920'), acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930');
  const exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']), store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STORE_MGR']), pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
  const accU = Auth.user(acc), co = Store.all('mdm.company')[0].id, today = dtYmd_(dtDay_()), P = today.slice(0, 7), G = '32AAACD1234E1Z5', led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0];
  const head = Store.find('mdm.branch', b => b.company_id === co)[0]; Tx.run('t', accU, tx => tx.update('mdm.branch', head.id, { gstin: G, branch_type: 'head_office', address_line1: 'KINFRA Park', city: 'Kochi', state_code: '32', pin_code: '682030' }));
  const st = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === 'gst.einvoice'); ok(api('settings.save', { key: 'gst.einvoice', version: st.version, value: 'yes' }, dt), 'on');
  const reg = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), exec), 'c').party; ok(editParty(acc, reg.id, b => Object.assign(b.customer, { credit_limit: 900000, credit_status: 'open' })), 'credit');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id, A = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 1000, base_uom: 'NOS', tax_code_id: g18 }, dt), 'i').item; ok(api('items.verifyTax', { id: A.id, version: A.version }, acct), 'v');
  const b1 = ok(api('invoices.direct', { customerId: Store.find('mdm.customer', x => x.party_id === reg.id)[0].id, lines: [{ itemId: A.id, qty: 10, uom: 'NOS', rate: 1000, discount: 0 }] }, acct), 'inv');   // Finance app: a bill without an order, the same 10 racks at ₹1,000
  const V1 = ok(api('parties.save', party({ name: 'Varghese and Co', gstin: '32AAAFV1234K1Z5', phone: '9847000301', customer: false, vendor: true }), pexec), 'v1').party;
  const eb = ok(api('vouchers.save', { kind: 'expense_bill', narration: 'x', party_id: V1.id, vendor_bill_no: 'A-001', vendor_bill_date: today, lines: [{ ledger_id: led('5530').id, amount: 5000, tax_code_id: g18 }] }, acct), 'eb'); ok(api('vouchers.post', { id: eb.id, version: eb.version }, acc), 'post');
  const twoB = JSON.stringify({ data: { gstin: G, rtnprd: P.slice(5) + P.slice(0, 4), docdata: { b2b: [{ ctin: V1.gstin, trdnm: 'VARGHESE', inv: [{ inum: 'A-001', dt: today.split('-').reverse().join('-'), val: 5900, txval: 5000, igst: 0, cgst: 450, sgst: 450, cess: 0, itcavl: 'Y', rev: 'N' }, { inum: 'Z9', dt: '01-11-2026', val: 590, txval: 500, igst: 0, cgst: 45, sgst: 45, cess: 0, itcavl: 'Y', rev: 'N' }] }] } } });

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.qrcode=function(){return{addData:function(){},make:function(){},getModuleCount:function(){return 1},isDark:function(){return true}}};
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page105.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('Not needed'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = n => p.screenshot({ path: path.join(OUT, 'a105-' + n + '.png'), fullPage: true });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  const main = () => p.innerText('main'), open = async tab => { await p.evaluate(([m, t]) => { S.gs = { tab: t, period: m }; go('gstReturns'); }, [P, tab]); await wait(1200); };

  await signIn('biju@demo.in', '582930');
  await open('r1');
  let t = await main();
  expect('GSTR-1: the bill to a registered buyer, HSN and documents', t.includes(b1.no) && t.includes('To registered buyers') && t.includes('7326') && t.includes('Documents issued') && t.includes('10,000'));
  expect('fits a phone', await fits()); await shot('1-r1');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 4000 }).catch(() => null), p.click('button:has-text("File for the portal")')]); await wait(300);
  expect('the file downloads', !!dl && /^GSTR1_32AAACD1234E1Z5_/.test(dl.suggestedFilename()));
  await p.click('.chips button:has-text("Input credit")'); await wait(400);
  await p.setInputFiles('#gs_2b', { name: '2b.json', mimeType: 'application/json', buffer: Buffer.from(twoB) }); await wait(1500);
  t = await main();
  expect('GSTR-2B: A-001 matched, Z9 not in our books', t.includes('Matched · 1') && t.includes('In GSTR-2B, not in our books · 1') && t.includes('Z9'));
  expect('fits a phone', await fits()); await shot('2-2b');
  await p.click('.chips button:has-text("GSTR-3B")'); await wait(400);
  t = await main();
  expect('GSTR-3B: 900 + 900 less credit 450 + 450: cash 900 by challan', t.includes('To pay by challan') && t.includes('₹900') && t.includes('₹450'));
  expect('fits a phone', await fits()); await shot('3-3b');
  await p.click('.chips button:has-text("Challans")'); await wait(400);
  expect('the challan is filled with what is short', await p.inputValue('#gc_cgst') === '450');
  await p.fill('#gc_no', 'CPIN9'); await p.click('main button:has-text("Record a challan")'); await wait(1200);
  expect('recorded', Store.find('fin.gst_challan', x => Number(x.total) === 900).length === 1);
  DT_NOW_ = () => dtAddDays_(new Date(), 45);
  await signIn('meera@demo.in', '481920');
  await open('r3b');
  await p.click('button:has-text("Post the set-off")'); await wait(1200);
  expect('set off', Store.find('fin.gst_return', x => x.status === 'set_off').length === 1 && (await main()).includes('Undo the set-off'));
  await p.click('button:has-text("Mark filed")'); await wait(400); await p.fill('#gs_arn', 'AA32X'); await p.click('button:has-text("Mark filed") >> nth=-1'); await wait(1000);
  expect('filed', Store.find('fin.gst_return', x => x.status === 'filed').length === 1);
  await p.click('.chips button:has-text("E-invoice")'); await wait(900);
  expect('the bill needs an e-invoice number', (await main()).includes('Need an e-invoice number · 1'));
  expect('fits a phone', await fits());
  await p.click('button:has-text("E-invoice number (IRN)")'); await wait(400);
  await p.fill('#gi_irn', 'a'.repeat(64)); await p.fill('#gi_ack', '1126'); await p.fill('#gi_qr', 'QR'); await p.click('button:has-text("Save")'); await wait(1000);
  expect('saved', (await main()).includes('Have an e-invoice number · 1')); await shot('4-einv');
  await p.evaluate(id => openBill(id), b1.id); await wait(900);
  t = await main();
  expect('printed on the bill', t.includes('IRN') && t.includes('1126') && !!(await p.$('#bill_qr svg')));
  expect('fits a phone', await fits());
  ok(api('user.language', { lang: 'ml' }, acc), 'ml');
  await signIn('meera@demo.in', '481920'); await open('r3b');
  t = await main();
  expect('Malayalam', t.includes('വിൽപ്പന, നികുതി വിധേയം') && t.includes('ചലാനുകൾ'));
  expect('fits a phone in Malayalam', await fits()); await shot('5-ml');
  await b.close(); finish();
  console.log(results.some(r => r.startsWith('FAIL')) || errors.length ? 'UI FAILED' : 'UI PASSED');
})();
