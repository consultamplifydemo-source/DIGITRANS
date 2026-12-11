// Drop 19.81: reverse charge on supplier bills. Raw cashew nuts (HSN 0801) bought from a farmer: the buyer pays the GST (notified
// for reverse charge). Accounts marks the code in the GST rate book; a bill for its items is then reverse charge by itself.
// Figures by hand: 100 kg at ₹100 = ₹10,000, GST 5 % = ₹500 (CGST 250 + SGST 250). The vendor is owed ₹10,000 (no GST to them);
// input GST 500 is taken and 500 is owed to the government as reverse charge. A ₹10 a kg rate-difference debit note: ₹1,000 back from
// the vendor, no GST from them; input 50 and the reverse-charge 50 both come back.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1981@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1981@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1981@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1981@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar1981@demo.in', ['STOREKEEPER']);
const today = dtYmd_(dtDay_()), r2 = n => Math.round(n * 100) / 100;
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
const nut = ok(api('items.save', { name: 'Raw cashew nuts', hsn_sac: '0801', rate: 150, base_uom: 'KGS', tax_code_id: g5 }, dt), 'item').item;
ok(api('items.verifyTax', { id: nut.id, version: Store.get('mdm.item', nut.id).version }, acct), 'v');
const bolt = ok(api('items.save', { name: 'Steel bolt', hsn_sac: '7318', rate: 10, base_uom: 'NOS', tax_code_id: ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id }, dt), 'item2').item;
ok(api('items.verifyTax', { id: bolt.id, version: Store.get('mdm.item', bolt.id).version }, acct), 'v2');

// the rate book: Accounts marks 0801 as reverse charge
let hl = ok(api('hsn.list', { q: '0801' }, acct), 'hl'); let h = hl.rows.find(r => r.code === '0801');
check('the rate book shows a code is not reverse charge to begin with', h && h.rcm === false, h);
hl = ok(api('hsn.save', { id: h.id, version: h.version, code: h.code, description: h.description || 'Cashew nuts', tax_code_id: g5, reverse_charge: true }, acct), 'rcm');
h = hl.rows.find(r => r.code === '0801');
check('Accounts marks 0801 reverse charge', h.rcm === true, h);
check('someone without the tax right cannot', !api('hsn.save', { id: h.id, version: h.version, code: h.code, description: 'x', tax_code_id: g5, reverse_charge: false }, pexec).ok);

const V = ok(api('parties.save', party({ name: 'Anil Farms', phone: '9847001981', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
const order = lines => approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
const po = order([{ item_id: nut.id, qty: 100, rate: 100 }]);
ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
const pend = ok(api('pbills.pending', {}, acct), 'pending').find(o => o.id === po.id);
check('the bill form knows the order is reverse charge', pend && pend.reverseCharge === true, pend);
const bill = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'AF-1', vendor_bill_date: today, lines: [{ poLineId: po.lines[0].id, qty: 100, rate: 100 }] }, acct), 'bill');
check('the bill is reverse charge by itself: ₹10,000 owed to the vendor, GST ₹500 shown apart', bill.status === 'posted' && bill.reverseCharge === true && bill.total === 10000 && bill.tax === 500, [bill.status, bill.reverseCharge, bill.total, bill.tax]);
const oi = Store.find('fin.open_item', o => o.side === 'payable' && /AF-1/.test(o.document_no))[0];
check('the vendor is owed ₹10,000, not ₹10,500', Number(oi.amount) === 10000, oi.amount);
const lines = je => Store.find('fin.journal_line', l => l.journal_entry_id === je);
const tax = (je, dir) => Store.find('fin.journal_tax_line', t => t.direction === dir && lines(je).some(l => l.id === t.journal_line_id));
const sum = (je, dir) => r2(tax(je, dir).reduce((s, t) => { const l = Store.get('fin.journal_line', t.journal_line_id); return s + Number(l.debit) - Number(l.credit); }, 0));
const bje = Store.get('purchase.supplier_bill', bill.id).journal_entry_id;
check('input GST ₹500 taken (CGST 250 + SGST 250), marked reverse charge', sum(bje, 'input') === 500 && tax(bje, 'input').every(t => t.reverse_charge === true || t.reverse_charge === 'TRUE' || t.reverse_charge === 'true'), sum(bje, 'input'));
check('₹500 owed to the government as reverse charge', sum(bje, 'reverse_charge') === -500, sum(bje, 'reverse_charge'));
check('the journal balances', r2(lines(bje).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) === 0);

// a bill of an ordinary item stays as before; reverse charge may be ticked by hand (e.g. a service bought from an unregistered person)
const po2 = order([{ item_id: bolt.id, qty: 100, rate: 10 }]);
ok(api('grn.create', { poId: po2.id, lines: po2.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn2');
const b2 = ok(api('pbills.create', { poId: po2.id, vendor_bill_no: 'AF-2', vendor_bill_date: today, lines: [{ poLineId: po2.lines[0].id, qty: 100, rate: 10 }] }, acct), 'bill2');
check('an ordinary bill: ₹1,180 with GST, not reverse charge', b2.reverseCharge === false && b2.total === 1180, [b2.reverseCharge, b2.total]);
const po3 = order([{ item_id: bolt.id, qty: 50, rate: 10 }]);
ok(api('grn.create', { poId: po3.id, lines: po3.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn3');
const b3 = ok(api('pbills.create', { poId: po3.id, vendor_bill_no: 'AF-3', vendor_bill_date: today, reverse_charge: true, lines: [{ poLineId: po3.lines[0].id, qty: 50, rate: 10 }] }, acct), 'bill3');
check('ticked by hand: ₹500 owed to the vendor, ₹90 as reverse charge', b3.reverseCharge === true && b3.total === 500 && sum(Store.get('purchase.supplier_bill', b3.id).journal_entry_id, 'reverse_charge') === -90, [b3.reverseCharge, b3.total]);

// a debit note on the reverse-charge bill
let dn = ok(api('debit.save', { supplier_bill_id: bill.id, reason_kind: 'rate_difference', note: 'Agreed ₹10 less a kg', lines: [{ poLineId: po.lines[0].id, qty: 100, rate: 10 }] }, pexec), 'dn');
check('the debit note asks the vendor for ₹1,000 only (no GST from them)', Number(dn.total) === 1000, dn.total);
dn = ok(api('debit.post', { id: dn.id, version: dn.version }, acct), 'post');
const dje = Store.find('fin.journal_entry', e => e.source_table === 'purchase.debit_note' && e.source_id === dn.id)[0].id;
check('the note takes back input ₹50 and the reverse charge owed ₹50', sum(dje, 'input') === -50 && sum(dje, 'reverse_charge') === 50, [sum(dje, 'input'), sum(dje, 'reverse_charge')]);
check('₹9,000 left owing on the bill', Number(Store.get('fin.open_item', oi.id).balance) === 9000, Store.get('fin.open_item', oi.id).balance);
check('the books still agree', ok(api('me', {}, acc), 'me') && dtIntegrityCheck_(Auth.user(acc)).issues === 0);
done();
