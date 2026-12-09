// Drop 19.85: an advance against a purchase order. The order says how much may be paid before delivery (30 %), and is approved with it.
// Figures: 400 racks at ₹100 + 18 % = ₹47,200; 30 % = ₹14,160 may be paid in advance. ₹15,000 is refused; ₹14,160 is paid and
// kept against the order (an older unpaid bill of the vendor is left alone). The order's bill (₹47,200) is then set off by the
// advance at once: ₹33,040 left to pay.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => e.field + ': ' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1985@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1985@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1985@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1985@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar1985@demo.in', ['STOREKEEPER']);
const today = dtYmd_(dtDay_());
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: Store.get('mdm.item', it.id).version }, acct), 'v');
const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847001985', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
const order = (qty, extra) => approvedPo(ok(api('po.submit', { id: ok(api('po.save', Object.assign({ vendorPartyId: V.id, expected_date: today, lines: [{ item_id: it.id, qty, rate: 100 }] }, extra || {}), pexec), 'po').order.id }, pexec), 'submit').order, pexec);   // Drop 24
const pay = (amount, poId) => api('payments.create', { partyId: V.id, amount, mode: 'neft_rtgs', instrument_no: 'UTR' + amount, payment_date: today, bank_account_id: bank.id, poId }, acct);

// an older bill, unpaid
const old = order(10);
ok(api('grn.create', { poId: old.id, lines: old.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn old');
ok(api('pbills.create', { poId: old.id, vendor_bill_no: 'KM-OLD', vendor_bill_date: today, vendor_gstin: '32AAACK1234F1Z1', lines: [{ poLineId: old.lines[0].id, qty: 10, rate: 100 }] }, acct), 'old bill');
const oldOi = () => Store.find('fin.open_item', o => o.side === 'payable' && /^KM-OLD/.test(o.document_no))[0];

check('an advance over 100 % is refused on the order', !api('po.save', { vendorPartyId: V.id, expected_date: today, advance_pct: 120, lines: [{ item_id: it.id, qty: 1, rate: 100 }] }, pexec).ok);
const po = order(400, { advance_pct: 30 });
let g = ok(api('po.get', { id: po.id }, acct), 'get').order;
check('the order: 30 % may be paid in advance, ₹14,160', g.advancePct === 30 && g.advanceAllowed === 14160 && g.advancePaid === 0 && g.canPayAdvance === true, [g.advancePct, g.advanceAllowed, g.advancePaid, g.canPayAdvance]);
const none = order(5);
check('an order without an advance takes none', !pay(100, none.id).ok);
let r = pay(15000, po.id);
check('₹15,000 is more than the ₹14,160 allowed: refused', !r.ok && /14,160|14160/.test(err(r)), err(r));
r = pay(14160, po.id);
check('₹14,160 paid against the order', r.ok, err(r));
check('the older bill is left alone (the advance waits for this order)', Number(oldOi().balance) === 1180, oldOi().balance);
g = ok(api('po.get', { id: po.id }, acct), 'get2').order;
check('the order shows the advance paid; no more may be paid', g.advancePaid === 14160 && g.canPayAdvance === false, [g.advancePaid, g.canPayAdvance]);
check('a second advance is refused', !pay(1, po.id).ok);

ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-ADV', vendor_bill_date: today, vendor_gstin: '32AAACK1234F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 400, rate: 100 }] }, acct), 'bill');
const billOi = Store.find('fin.open_item', o => o.side === 'payable' && /^KM-ADV/.test(o.document_no))[0];
const payOi = Store.find('fin.open_item', o => o.side === 'payable' && o.kind === 'payment' && Number(o.amount) === -14160)[0];
check('the bill is set off by the advance at once: ₹33,040 left', Number(billOi.balance) === 33040, billOi.balance);
check('the advance is used up', Number(payOi.balance) === 0, payOi.balance);
check('the books agree', dtIntegrityCheck_(Auth.user(acc)).issues === 0);
done();
