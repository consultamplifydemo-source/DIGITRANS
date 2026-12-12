// Drop 19.64: following up a late purchase order on WhatsApp. Written straight to the books: PO/1 to Tata (mobile 9847019641),
// approved, 10 bolts due 6 days ago, 4 received: po.get says 6 days late with the vendor's mobile; the order screen offers Ask the
// vendor on WhatsApp with the order, the days and the 6 bolts still to come. PO/2, not due yet, has no such button.
const { check, signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pu = ok(api('users.save', { name: 'Priya', login: 'priya1964@demo.in', roles: ['PURCHASE_EXEC'] }, dt), 'u'), pexec = signInAs('priya1964@demo.in', pu.tempPin, '951964');
  const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id, day = n => dtAddDays_(dtDay_(), n), tata = Utilities.getUuid();
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const bolt = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Bolt', hsn_sac: '7318', rate: 10 }, dt), 'i').item;
  Tx._raw('mdm.party', [{ id: tata, company_id: co, name: 'Tata Steel', party_type: 'company', status: 'active', primary_phone: '+91 98470 19641' }]); Store.forget('mdm.party');
  const p1 = Utilities.getUuid(), p2 = Utilities.getUuid();
  Tx._raw('purchase.purchase_order', [{ id: p1, company_id: co, branch_id: br, po_no: 'PO/1', po_date: day(-20), vendor_party_id: tata, status: 'part_received', expected_date: day(-6), total_value: 100 },
    { id: p2, company_id: co, branch_id: br, po_no: 'PO/2', po_date: day(-2), vendor_party_id: tata, status: 'approved', expected_date: day(5), total_value: 100 }]);
  Tx._raw('purchase.po_line', [{ company_id: co, branch_id: br, purchase_order_id: p1, item_id: bolt.id, qty: 10, received_qty: 4, uom_code: 'NOS', rate: 10, net_rate: 10 },
    { company_id: co, branch_id: br, purchase_order_id: p2, item_id: bolt.id, qty: 10, received_qty: 0, uom_code: 'NOS', rate: 10, net_rate: 10 }]);
  ['purchase.purchase_order', 'purchase.po_line'].forEach(t => Store.forget(t));
  const o = ok(api('po.get', { id: p1 }, pexec), 'g').order;
  check('PO/1: 6 days late, the vendor\'s mobile as digits', o.lateDays === 6 && o.vendorPhone === '919847019641', [o.lateDays, o.vendorPhone]);
  const k = await uikit('1964');
  ok(api('user.language', { lang: 'hi' }, pexec), 'hi');
  await k.signIn('priya1964@demo.in', '951964');
  await k.p.evaluate(id => openPo(id), p1); await k.wait(1500);
  const href = await k.p.$eval('a[href^="https://wa.me/"]', a => decodeURIComponent(a.href)).catch(() => '');
  check('Ask the vendor on WhatsApp (Hindi): to 919847019641 with PO/1, 6 days and 6 bolts to come', href.startsWith('https://wa.me/919847019641?text=') && href.includes('PO/1') && href.includes('6 दिन') && href.includes('Bolt 6 NOS'), href);
  check('fits a phone', await k.fits()); await k.shot('1-chase');
  await k.p.evaluate(id => openPo(id), p2); await k.wait(1500);
  check('PO/2, not due, has no such button', !(await k.p.$('a[href^="https://wa.me/"]')));
  done(); process.exit(process.exitCode || 0);
})();
