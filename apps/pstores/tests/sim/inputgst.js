// Purchase & Stores app (Task 7): the books behind register 10.30 Input GST by bill, shared by reports.js and uireports.js.
// Two supplier bills (₹10,000 at 18 % from a Kerala vendor: CGST ₹900 + SGST ₹900; ₹5,000 at 18 % from a Karnataka vendor:
// IGST ₹900), a debit note of ₹1,000 at 18 % on the first bill (CGST −₹90, SGST −₹90) and freight of ₹2,000 at 18 % from a
// Kerala transporter (CGST ₹180 + SGST ₹180). Totals by hand: taxable ₹16,000, IGST ₹900, CGST ₹990, SGST ₹990.
const { signInAs, addUser, party, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
module.exports = function inputGstBooks() {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
  const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
  const store = addUser(dt, 'Chandran Receiver', 'chandran@demo.in', ['STOREKEEPER']);
  const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
  const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const general = Store.find('mdm.item_category', c => c.name === 'General goods')[0];
  const bearings = ok(api('categories.save', { name: 'Bearings', parent_id: general.id, itc_blocked: false }, dt), 'cat');
  const bearCat = Store.find('mdm.item_category', c => c.name === 'Bearings')[0];
  const mkItem = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
  const bearing = mkItem({ name: 'Ball bearing', hsn_sac: '8482', rate: 1000, item_category_id: bearCat.id });
  const belt = mkItem({ name: 'V belt', hsn_sac: '4010', rate: 1000 });
  const vend = o => { const v = ok(api('parties.save', party(Object.assign({ customer: false, vendor: true, party_type: 'company' }, o)), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
  const kerala = vend({ name: 'Kochi Bearings', gstin: '32AAACK1111F1Z1', pan: 'AAACK1111F', phone: '9847100001' });
  const karnataka = vend({ name: 'Bengaluru Belts', gstin: '29AAACB2222F1Z2', pan: 'AAACB2222F', phone: '9847100002', state: '29', pin: '560001', city: 'Bengaluru' });
  const carrier = vend({ name: 'Malabar Carriers', gstin: '32AAACM3333F1Z3', pan: 'AAACM3333F', phone: '9847100003', vendorFields: { vendor_category: 'transporter' } });
  const mkPo = (vendorId, lines) => { const o = ok(api('po.save', { vendorPartyId: vendorId, expected_date: today, lines }, pexec), 'po').order; return approvedPo(ok(api('po.submit', { id: o.id }, pexec), 'sub').order, pexec); };
  const receive = o => ok(api('grn.create', { poId: o.id, lines: o.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
  const bill = (o, no) => ok(api('pbills.create', { poId: o.id, vendor_bill_no: no, vendor_bill_date: today, lines: o.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, acct), 'bill ' + no);
  const poA = mkPo(kerala.id, [{ item_id: bearing.id, qty: 10, rate: 1000 }]); receive(poA);
  const billA = bill(poA, 'KB-101');
  const poB = mkPo(karnataka.id, [{ item_id: belt.id, qty: 5, rate: 1000 }]); receive(poB);
  const billB = bill(poB, 'BB-202');
  let dn = ok(api('debit.save', { supplier_bill_id: billA.id, reason_kind: 'short_supply', note: 'One bearing short', lines: [{ poLineId: poA.lines[0].id, qty: 1 }] }, pexec), 'dn');
  dn = ok(api('debit.post', { id: dn.id, version: dn.version }, acct), 'dn post');
  const gA = Store.find('purchase.goods_receipt', g => g.purchase_order_id === poA.id)[0];
  const lc = ok(api('landed.save', { charge_kind: 'freight', charge_party_id: carrier.id, vendor_bill_no: 'MC-9', vendor_bill_date: today, basis: 'value', amount: 2000, tax_code_id: g18, grnIds: [gA.id] }, acct), 'lc');
  return { dt, sup, pexec, store, acct, accMgr, today, billA, billB, dn, lc, bearCat, kerala, karnataka, carrier };
};
