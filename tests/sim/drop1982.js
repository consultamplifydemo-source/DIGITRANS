// Drop 19.82: an e-way bill when goods go back to a vendor. Above the e-way limit (₹50,000 with GST, setting gst.eway_limit) the
// e-way bill number is needed: on a debit note that sends goods back, when it is posted; on a return note, when the vendor collects.
// Figures by hand: The limit is set to ₹20,000 here. 200 racks at ₹200 = ₹40,000 + GST 18 % = ₹47,200 (above); a return note for 10 racks = ₹2,360 (below).
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => e.field + ': ' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1982@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1982@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1982@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1982@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar1982@demo.in', ['STOREKEEPER']);
const today = dtYmd_(dtDay_());
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: Store.get('mdm.item', it.id).version }, acct), 'v');
const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847001982', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, quotes_note: 'Our usual vendor for racks', lines: [{ item_id: it.id, qty: 210, rate: 200 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
const grn = ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
const bill = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-1982', vendor_bill_date: today, vendor_gstin: '32AAACK1234F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 210, rate: 200 }] }, acct), 'bill');
const loc = dtDefaultLoc_(Auth.user(store));
const sx = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === 'gst.eway_limit'); ok(api('settings.save', { key: 'gst.eway_limit', version: sx.version, value: '20000' }, sup), 'limit');

// a debit note sending 200 racks back: ₹70,800, above the limit
let dn = ok(api('debit.save', { supplier_bill_id: bill.id, reason_kind: 'goods_return', note: 'Wrong size', lines: [{ poLineId: po.lines[0].id, qty: 200, rate: 200, return_stock: true, location_id: loc }] }, pexec), 'dn');
check('the draft says an e-way bill is needed (₹47,200 above ₹20,000)', dn.ewayNeeded === true && Number(dn.total) === 47200, [dn.ewayNeeded, dn.total]);
let r = api('debit.post', { id: dn.id, version: dn.version }, acct);
check('posting without the e-way bill number is refused', !r.ok && /e-way bill/.test(err(r)), err(r));
r = api('debit.post', { id: dn.id, version: dn.version, eway_bill_no: '12345', vehicle_no: 'KL07AB1234' }, acct);
check('a number that is not 12 digits is refused', !r.ok && /12 digits/.test(err(r)), err(r));
dn = ok(api('debit.post', { id: dn.id, version: dn.version, eway_bill_no: '3310 0234 5678', vehicle_no: 'kl07ab1234' }, acct), 'post');
const d = Store.get('purchase.debit_note', dn.id);
check('posted with the e-way bill and the vehicle (kept in capitals)', dn.status === 'posted' && d.eway_bill_no === '331002345678' && d.vehicle_no === 'KL07AB1234' && dn.eway === '331002345678', [dn.status, d.eway_bill_no, d.vehicle_no]);

// a rate-difference note: no goods move, no e-way bill asked
const dn2 = ok(api('debit.save', { supplier_bill_id: bill.id, reason_kind: 'rate_difference', note: 'Agreed less', lines: [{ poLineId: po.lines[0].id, qty: 10, rate: 100 }] }, pexec), 'dn2');
check('a rate difference asks no e-way bill', dn2.ewayNeeded === false && ok(api('debit.post', { id: dn2.id, version: dn2.version }, acct), 'p2').status === 'posted');

// return notes: collected by the vendor
const gl = Store.find('purchase.grn_line', l => l.goods_receipt_id === (grn.id || grn.receipt && grn.receipt.id || Store.find('purchase.goods_receipt', g => g.purchase_order_id === po.id)[0].id))[0];
const note = qty => { let id; Tx.run('t', Auth.user(store), tx => { const n = tx.insert('purchase.return_note', { return_no: 'RN/T/' + qty, goods_receipt_id: gl.goods_receipt_id, vendor_party_id: V.id, return_date: dtDay_(), status: 'issued' }); tx.insert('purchase.return_note_line', { return_note_id: n.id, grn_line_id: gl.id, item_id: it.id, qty, reason: 'Bent' }); id = n.id; }); return id; };
const small = note(10), big = note(200);
let g = ok(api('returns.get', { id: small }, store), 'g');
check('a return note of 10 racks is worth ₹2,360: no e-way bill needed', g.value === 2360 && g.ewayNeeded === false, [g.value, g.ewayNeeded]);
check('collected without an e-way bill', ok(api('returns.collected', { id: small, version: g.version }, store), 'c').status === 'collected');
g = ok(api('returns.get', { id: big }, store), 'g2');
check('200 racks are worth ₹47,200: an e-way bill is needed', g.value === 47200 && g.ewayNeeded === true, [g.value, g.ewayNeeded]);
r = api('returns.collected', { id: big, version: g.version }, store);
check('collected without it is refused', !r.ok && /e-way bill/.test(err(r)), err(r));
g = ok(api('returns.collected', { id: big, version: g.version, eway_bill_no: '331002345679', vehicle_no: 'KL07CD5678' }, store), 'c2');
check('collected with it; the note shows both', g.status === 'collected' && g.eway === '331002345679' && g.vehicle === 'KL07CD5678', g);
done();
