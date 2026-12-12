// Drop 19.24: serial numbers named on a debit note. 3 phones bought at ₹1,000 (serials A1, A2, A3 registered); two go back to the
// vendor: A1 and A3 named on the debit note leave stock, A2 stays. Figures by hand: stock out 2 × ₹1,000 = ₹2,000; the note ₹2,000 +
// GST 18 % = ₹2,360. Refused: two numbers for one piece, a number not in that store, the same number twice.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519'); ok(api('modules.apply', { changes: [{ code: 'SER', on: true }] }, dt), 'SER');
const acc = addUser(dt, 'Meera', 'meera1924@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju', 'biju1924@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya', 'priya1924@demo.in', ['PURCHASE_EXEC']), store = addUser(dt, 'Kumar', 'kumar1924@demo.in', ['STORE_MGR']);
const today = dtYmd_(dtDay_());
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const ph = ok(api('items.save', { name: 'Phone', hsn_sac: '8517', rate: 1500, base_uom: 'NOS', tax_code_id: g18, tracking: 'serial' }, dt), 'item').item;
ok(api('items.verifyTax', { id: ph.id, version: ph.version }, acct), 'v');
const V = ok(api('parties.save', party({ name: 'Kochi Mobiles', gstin: '32AAACK1924F1Z1', phone: '9847001924', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines: [{ item_id: ph.id, qty: 3, rate: 1000 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 3 }] }, store), 'grn');
const bill = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-1924', vendor_bill_date: today, vendor_gstin: '32AAACK1924F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 3, rate: 1000 }] }, acct), 'bill');
const loc = ok(api('serials.home', {}, store), 'h').rows[0].locationId;
ok(api('serials.save', { itemId: ph.id, locationId: loc, serials: 'a1\na2\na3' }, store), 'reg');
const src = ok(api('debit.sources', { partyId: V.id }, pexec), 'src');
const srcLine = ((src.bills || [])[0] || { lines: [] }).lines.find(l => l.itemId === ph.id) || {};
check('the debit form knows the phone is kept by serial number', srcLine.serial === true, srcLine);
const save = serials => api('debit.save', { supplier_bill_id: bill.id, reason_kind: 'goods_return', note: 'Two dead on arrival', lines: [{ poLineId: po.lines[0].id, qty: 2, rate: 1000, return_stock: true, location_id: loc, serials }] }, pexec);
let r = save('A1');
check('two pieces need two serial numbers', !r.ok && /name 2 serial numbers \(1 given\)/.test(err(r)), err(r));
r = save('A1, A9');
check('a number not in that store is refused', !r.ok && /A9 is not in that store/.test(err(r)), err(r));
r = save('A1 A1');
check('the same number twice is refused', !r.ok && /twice/.test(err(r)), err(r));
let dn = ok(save('a1, a3'), 'dn');
check('the note keeps A1 and A3', dtWkJson_(Store.find('purchase.debit_note_line', l => l.debit_note_id === dn.id && !l.deleted_at)[0].lot_ids).length === 2);
dn = ok(api('debit.post', { id: dn.id, version: dn.version }, acct), 'post');
const held = no => { const lot = Store.find('purchase.stock_lot', l => l.lot_no === no)[0]; return Store.find('purchase.stock_balance', b => b.lot_id === lot.id).reduce((s, b) => s + Number(b.on_hand), 0); };
check('posted: A1 and A3 have left stock, A2 is still there', held('A1') === 0 && held('A3') === 0 && held('A2') === 1, [held('A1'), held('A2'), held('A3')]);
const outs = Store.find('purchase.stock_ledger', m => m.source_table === 'purchase.debit_note' && m.source_id === dn.id);
check('stock out 2 pieces at ₹1,000 = ₹2,000', outs.reduce((s, m) => s + Number(m.qty_out || 0), 0) === 2 && Math.round(outs.reduce((s, m) => s + Math.abs(Number(m.value || 0)), 0)) === 2000, outs.map(m => [m.qty_out, m.value]));
check('the note: ₹2,000 + GST = ₹2,360', Number(Store.get('purchase.debit_note', dn.id).total_value) === 2360);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, stock and edit log agree', ic.issues === 0, ic); }
done();
