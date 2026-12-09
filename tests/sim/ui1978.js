// Drop 19.78: the vendor portal on screen. The vendor (a phone, Malayalam) quotes an RFQ, acknowledges an order, promises a date
// and uploads a bill; staff (Hindi) see the quotes sealed, make the vendor's link, and turn the bill down from the inbox.
const fs = require('fs'), path = require('path');
const { signInAs, addUser, party, approvedPo } = require('./lib.js');
const uikit = require('./uikit.js');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pexec = addUser(dt, 'Priya Purchase', 'priya1978u@demo.in', ['PURCHASE_EXEC']), prod = addUser(dt, 'Suresh Production', 'suresh1978u@demo.in', ['PROD_SUP']);
  const acct = addUser(dt, 'Biju Accounts', 'biju1978u@demo.in', ['ACCOUNTANT']), accMgr = addUser(dt, 'Meera Accounts', 'meera1978u@demo.in', ['ACC_MGR']);
  const ymd = d => Utilities.formatDate(new Date(Date.now() + d * 864e5), 'Asia/Kolkata', 'yyyy-MM-dd');   // the India date, as the app counts days
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
  const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847297801'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847297802'), D = vend('Thrissur Plastics', '32AAACT4444F1Z4', '9847297804');
  const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
  let rfq = ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id, D.id], reply_by: ymd(4) }, pexec), 'rfq'); rfq = ok(api('rfq.issue', { id: rfq.id, version: rfq.version }, pexec), 'issue');
  const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: A.id, expected_date: ymd(10), lines: [{ item_id: it.id, qty: 50, rate: 190 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
  const tokA = /[?&]v=([A-Za-z0-9_\-]+)/.exec(ok(api('vendors.portalLink', { partyId: A.id }, pexec), 'link').url)[1];

  const k = await uikit('1978');
  const shim = `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`;
  const portal = (kind, token) => { const f = path.join(OUT, 'page1978' + kind + '.html'); fs.writeFileSync(f, fs.readFileSync(path.join(__dirname, '../../src/Portal.html'), 'utf8').replace("'<?= kind ?>'", "'" + kind + "'").replace("'<?= token ?>'", "'" + token + "'").replace('<script>', shim)); return f; };
  const p = k.p;
  p.on('dialog', d => d.accept());
  await p.goto('file://' + portal('v', tokA)); await p.evaluate(() => { try { localStorage.setItem('dt_lang', 'ml'); } catch (e) {} }); await p.goto('file://' + portal('v', tokA)); await k.wait(900);
  let txt = await p.textContent('#app');
  k.expect('vendor: the home in Malayalam lists the RFQ and the order', txt.includes(Store.get('purchase.rfq', rfq.id).rfq_no) && txt.includes(Store.get('purchase.purchase_order', po.id).po_no) && /ആർഎഫ്ക്യൂ|ക്വട്ടേഷ/.test(txt), txt.slice(0, 300));
  k.expect('vendor: the home fits the phone', await k.fits());
  await k.shot('1-home');
  // reply to the RFQ
  await p.click('[data-rfq="' + rfq.id + '"]'); await k.wait(700);
  await p.fill('#q_rate0', '187'); await p.fill('#q_days', '9'); await p.fill('#q_freight', '200');
  await p.click('#q_send'); await k.wait(900);
  const q = Store.find('purchase.supplier_quote', x => x.rfq_id === rfq.id && x.vendor_party_id === A.id)[0];
  k.expect('vendor: the reply is saved as a quote from the vendor', q && q.source === 'vendor' && Number(q.freight) === 200, q);
  await k.shot('2-quote');
  await p.click('#v_home'); await k.wait(700);
  // acknowledge and promise
  await p.click('[data-po="' + po.id + '"]'); await k.wait(700);
  await p.fill('#ack_ref', 'KP/SO/77'); await p.click('#ack_send'); await k.wait(800);
  k.expect('vendor: the order is acknowledged by the vendor', Store.get('purchase.purchase_order', po.id).vendor_ack_by === 'vendor');
  await p.fill('#pr0', ymd(12)); await p.fill('#prn0', 'Material late'); await p.click('#pr_send'); await k.wait(800);
  k.expect('vendor: the promised date is kept', Store.find('purchase.po_promise', x => x.purchase_order_id === po.id).length === 1);
  // upload a bill
  await p.fill('#bi_no', 'KP/26/990'); await p.fill('#bi_date', ymd(0)); await p.fill('#bi_total', '11210');
  await p.setInputFiles('#bi_file', { name: 'bill.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 bill') });
  await p.click('#bi_send'); await k.wait(900);
  const vi = Store.find('purchase.vendor_invoice', x => x.invoice_no === 'KP/26/990')[0];
  k.expect('vendor: the bill waits in the inbox', vi && vi.status === 'waiting', vi);
  k.expect('vendor: the order page fits the phone', await k.fits());
  await k.shot('3-order');

  // staff, in Hindi: the RFQ sealed, the vendor's link, the inbox
  const pin = ok(api('users.save', { name: 'Anu Purchase', login: 'anu1978u@demo.in', roles: ['PURCHASE_EXEC'] }, dt), 'u').tempPin; const anu = signInAs('anu1978u@demo.in', pin, '583921');
  ok(api('user.language', { lang: 'hi' }, anu), 'hi');
  await k.signIn('anu1978u@demo.in', '583921');
  await p.evaluate(id => openRfq(id), rfq.id); await k.wait(1200);
  k.expect('staff: the RFQ shows the vendor\'s quote sealed until the reply-by date', await p.$('.sealed') !== null && !(await k.text()).includes('187'), (await k.text()).slice(0, 300));
  await k.shot('4-sealed');
  await p.evaluate(id => openVendor(id), A.id); await k.wait(1200);
  await p.click('#vp_link'); await k.wait(900);
  k.expect('staff: the vendor\'s page makes a portal link to send', /\?v=/.test(await p.textContent('#modal') || await k.text()));
  await k.shot('5-link');
  const pinB = ok(api('users.save', { name: 'Rani Accounts', login: 'rani1978u@demo.in', roles: ['ACCOUNTANT'] }, dt), 'u2').tempPin; const rani = signInAs('rani1978u@demo.in', pinB, '583922');
  ok(api('user.language', { lang: 'hi' }, rani), 'hi');
  p.removeAllListeners('dialog'); p.on('dialog', d => d.accept('Total does not match the order'));
  await k.signIn('rani1978u@demo.in', '583922');
  await k.go('pbills', 1500);
  k.expect('staff: Accounts see the vendor\'s bill waiting in the inbox', (await k.text()).includes('KP/26/990') && (await k.text()).includes('Kerala Polymers'), (await k.text()).slice(0, 300));
  k.expect('staff: the supplier bills page fits the phone', await k.fits());
  await k.shot('6-inbox');
  await p.click('[data-vinv-decline="' + vi.id + '"]'); await k.wait(900);
  k.expect('staff: Accounts turn the bill down with a reason the vendor will see', Store.get('purchase.vendor_invoice', vi.id).status === 'declined' && /does not match/.test(Store.get('purchase.vendor_invoice', vi.id).decline_reason));
  await k.done();
})();
