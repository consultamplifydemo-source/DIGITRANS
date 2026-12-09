// Drop 19.1 (a question from Drop 17.7 answered): a debit note set off against a bill counts as paid for the 180 days, and that is
// right. Figures by hand: 100 racks at ₹300 + 18 % = ₹35,400 (CGST 2,700 + SGST 2,700). A rate-difference debit note of ₹30 a rack:
// ₹3,000 + GST 540 = ₹3,540, set off against the bill: ₹31,860 left unpaid = 90 %. After 200 days the credit held back is 90 % of 5,400
// = ₹4,860, which is exactly the GST still standing after the note took back its 540. Holding back all 5,400 would take the 540 twice.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi191@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera191@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju191@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya191@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar191@demo.in', ['STOREKEEPER']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), Store.all('mdm.company')[0], ''); };
const today = dtYmd_(dtDay_()), accU = userOf(acc), r2 = n => Math.round(n * 100) / 100;
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const V1 = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847001910', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V1.id, version: Store.get('mdm.party', V1.id).version }, acc), 'verify');
const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V1.id, expected_date: today, lines: [{ item_id: it.id, qty: 100, rate: 300 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
const bill = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-191', vendor_bill_date: today, vendor_gstin: '32AAACK1234F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 100, rate: 300 }] }, acct), 'bill');
const oi = () => Store.find('fin.open_item', o => o.side === 'payable' && o.kind === 'bill' && /KM-191/.test(o.document_no))[0];
check('the bill: ₹35,400 payable', Number(oi().amount) === 35400);

let dn = ok(api('debit.save', { supplier_bill_id: bill.id, reason_kind: 'rate_difference', note: 'Agreed ₹30 less a rack', lines: [{ poLineId: po.lines[0].id, qty: 100, rate: 30 }] }, pexec), 'dn');
dn = ok(api('debit.post', { id: dn.id, version: dn.version }, acct), 'post');
check('the debit note ₹3,540 is set off: ₹31,860 left on the bill', Number(oi().balance) === 31860, oi().balance);
const dje = new Set(Store.find('fin.journal_entry', e => e.source_table === 'purchase.debit_note' && e.source_id === dn.id).map(e => e.id));
const tl = Store.find('fin.journal_tax_line', t => { const l = Store.get('fin.journal_line', t.journal_line_id); return l && dje.has(l.journal_entry_id); });
check('the note took back input GST of 540 (CGST 270 + SGST 270)', r2(tl.reduce((s, t) => { const l = Store.get('fin.journal_line', t.journal_line_id); return s + Number(l.credit) - Number(l.debit); }, 0)) === 540, tl.length);

Tx.run('t', accU, tx => tx.update('fin.open_item', oi().id, { document_date: new Date(dtDay_().getTime() - 200 * 864e5) }));
setS('gst.itc_2b_only', 'no');
check('200 days on: held back once', dtItcHoldNightly_(accU) === 1);
const rv = Store.find('fin.itc_reversal', x => x.kind === 'rule37_reverse')[0];
check('held back ₹4,860 (CGST 2,430 + SGST 2,430): 90 % of 5,400', Number(rv.cgst) === 2430 && Number(rv.sgst) === 2430 && Number(rv.amount) === 4860, [rv.cgst, rv.sgst, rv.amount]);
check('…which is all the GST still standing after the note (5,400 − 540): nothing taken back twice', 4860 + 540 === 5400);
done();
