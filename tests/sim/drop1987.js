// Drop 19.87: purchase orders still open at go-live, from Excel; and purchase at a glance.
// OLD/101 (two rows: 1,000 racks at ₹62, 400 already received; 50 bolts at ₹10) and OLD/102 (100 racks at ₹60, none received) are
// opened as approved orders: only what is still to come is due. Then a bill of ₹5,900 (₹5,000 before GST) is posted this month.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1987@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1987@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1987@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1987@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar1987@demo.in', ['STOREKEEPER']);
const today = dtYmd_(dtDay_()), dmy = ymd => ymd.slice(8) + '-' + ymd.slice(5, 7) + '-' + ymd.slice(0, 4);
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const item = b => { const i = ok(api('items.save', b, dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, acct), 'v'); return i; };
const rack = item({ name: 'Steel rack', code: 'RK-1', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }), bolt = item({ name: 'Steel bolt', hsn_sac: '7318', rate: 20, base_uom: 'NOS', tax_code_id: g18 });
const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847001987', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');

const rows = [{ order: 'OLD/101', vendor: 'Kochi Metals', order_date: '15-11-2026', expected: '20-12-2026', item: 'RK-1', qty: '1000', received: '400', rate: '62' },
  { order: 'OLD/101', vendor: '', order_date: '', item: 'Steel bolt', qty: '50', rate: '10' },
  { order: 'OLD/102', vendor: 'Kochi Metals', order_date: '20-11-2026', item: 'Steel rack', qty: '100', rate: '60', discount_pct: '5' }];
const spec = ok(api('imports.spec', {}, sup), 'spec').kinds.open_orders;
check('the template is offered to the Super admin', !!spec && spec.cols.length === 9, spec && spec.cols.length);
check('the purchase executive has no import right', !api('imports.check', { kind: 'open_orders', rows }, pexec).ok);
let r = ok(api('imports.check', { kind: 'open_orders', rows }, sup), 'check');
check('checking saves nothing', r.failed === 0 && !Store.find('purchase.purchase_order', o => /OLD\/10/.test(o.quotes_note || '')).length, r.errors);
const bad = ok(api('imports.check', { kind: 'open_orders', rows: [{ order: 'X1', vendor: 'Nobody', order_date: '1-1-2026', item: 'RK-1', qty: '10', received: '10', rate: '5' }] }, sup), 'bad');
check('an unknown vendor, and an order already received in full, are refused', bad.failed === 1 && /not a vendor/.test(JSON.stringify(bad.errors)) && /less than ordered/.test(JSON.stringify(bad.errors)), bad.errors);
r = ok(api('imports.run', { kind: 'open_orders', rows, firstRow: 3, fileName: 'open-orders.xlsx' }, sup), 'run');
check('three rows imported as two orders', r.ok === 3 && r.failed === 0, r.errors);
const po1 = Store.find('purchase.purchase_order', o => o.quotes_note === 'Opened from the old books: OLD/101')[0], po2 = Store.find('purchase.purchase_order', o => o.quotes_note === 'Opened from the old books: OLD/102')[0];
const l1 = dtPoLines_(po1.id);
check('OLD/101: part received, dated as in the old books, 600 racks and 50 bolts still to come', po1.status === 'part_received' && dtYmd_(po1.po_date) === '2026-11-15' && l1.length === 2 && Number(l1[0].accepted_qty) === 400 && Number(l1[0].billed_qty) === 400 && Number(l1[1].accepted_qty) === 0, [po1.status, dtYmd_(po1.po_date), l1.map(l => [l.qty, l.accepted_qty])]);
check('OLD/102: approved, nothing received, the discount kept (₹57 net)', po2.status === 'approved' && Number(dtPoLines_(po2.id)[0].net_rate) === 57, [po2.status, dtPoLines_(po2.id)[0].net_rate]);
check('importing the same orders again is refused', ok(api('imports.check', { kind: 'open_orders', rows }, sup), 'again').failed === 3);
check('the opened order can be received as usual', ok(api('grn.create', { poId: po1.id, lines: [{ poLineId: l1[0].id, qty: 600 }] }, store), 'grn') && Number(dtPoLines_(po1.id)[0].accepted_qty) === 1000);

// purchase at a glance
const po3 = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines: [{ item_id: bolt.id, qty: 500, rate: 10 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);   // Drop 24
ok(api('grn.create', { poId: po3.id, lines: po3.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn3');
ok(api('pbills.create', { poId: po3.id, vendor_bill_no: 'KM-87', vendor_bill_date: today, vendor_gstin: '32AAACK1234F1Z1', lines: [{ poLineId: po3.lines[0].id, qty: 500, rate: 10 }] }, acct), 'bill');
const d = ok(api('po.dashboard', {}, pexec), 'dash');
check('this month: ₹5,000 spent (before GST); the year the same', d.month === 5000 && d.year === 5000, [d.month, d.year]);
check('top vendor Kochi Metals ₹5,000; 12 months of spend, this month ₹5,000', d.topVendors[0].name === 'Kochi Metals' && d.topVendors[0].amount === 5000 && d.trend.length === 12 && d.trend[11].amount === 5000, [d.topVendors, d.trend.slice(-1)]);
check('open orders: OLD/101 (50 bolts at ₹10 = ₹500) and OLD/102 (100 racks at ₹57 = ₹5,700)', d.openOrders === 2 && d.openValue === 6200, [d.openOrders, d.openValue]);
check('the bill to pay is not due yet: nothing overdue', d.overdue === 0, d.overdue);
check('Accounts see what is due to pay', ok(api('po.dashboard', {}, acct), 'dash2').canPay === true || !api('po.dashboard', {}, acct).ok);
done();
