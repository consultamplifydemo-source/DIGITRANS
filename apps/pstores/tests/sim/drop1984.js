// Drop 19.84: what a bill or a charge adds to goods still held goes into their value.
// (1) 100 racks ordered and received at ₹300 (stock ₹30,000); 40 used; the bill comes at ₹310 and Accounts accepts the ₹1,000
//     difference. 60 racks are still held: ₹600 goes onto them (₹18,600, ₹310 a rack), ₹400 to price differences.
// (2) Rice kept by batch: batch A (50 kg at ₹40, ₹2,000) and batch B (50 kg at ₹40, ₹2,000) both held. Freight of ₹500 for the
//     receipt of batch B goes onto batch B only (₹2,500); batch A stays ₹2,000. Before, it was shared over both (₹250 each).
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1984@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1984@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1984@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1984@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar1984@demo.in', ['STOREKEEPER']);
const today = dtYmd_(dtDay_()), r2 = n => Math.round(n * 100) / 100;
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id, g5 = taxes.find(t => t.rate === 5).id;
const item = b => { const i = ok(api('items.save', b, dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, acct), 'v'); return i; };
const rack = item({ name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 });
const rice = item({ name: 'Rice', hsn_sac: '1006', rate: 60, base_uom: 'KGS', tax_code_id: g5, tracking: 'batch' });
const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847001984', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
const T = ok(api('parties.save', party({ name: 'Fast Lorry', gstin: '32AAACF1234F1Z3', phone: '9847001985', customer: false, vendor: true }), pexec), 't').party;
ok(api('parties.verify', { id: T.id, version: Store.get('mdm.party', T.id).version }, acc), 'verify t');
const order = (it, qty, rate) => approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines: [{ item_id: it.id, qty, rate }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
const held = (it, lot) => Store.find('purchase.stock_balance', b => b.item_id === it.id && (!lot || b.lot_id === lot)).reduce((s, b) => [s[0] + Number(b.on_hand), r2(s[1] + Number(b.value))], [0, 0]);

// (1) the rate difference
const po = order(rack, 100, 300);
ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
const loc = dtDefaultLoc_(Auth.user(store));
Tx.run('t', Auth.user(store), tx => Stock.move(tx, Auth.user(store), [{ movement_type: 'issue_internal', date: dtDay_(), item_id: rack.id, location_id: loc, qty_out: 40, source_table: 'test', source_id: 'x' }]));
check('60 racks held at ₹18,000 before the bill', held(rack)[0] === 60 && held(rack)[1] === 18000, held(rack));
const bill = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-84', vendor_bill_date: today, vendor_gstin: '32AAACK1234F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 100, rate: 310 }] }, acct), 'bill');
check('the bill at ₹310 waits on hold', bill.status === 'on_hold');
const rel = ok(api('pbills.release', { id: bill.id, version: bill.version, reason: 'Steel price went up; agreed' }, acc), 'release');
check('released and posted', rel.status === 'posted', rel.status);
check('₹600 went onto the 60 racks held: ₹18,600 (₹310 a rack)', held(rack)[1] === 18600, held(rack));
const je = Store.get('purchase.supplier_bill', bill.id).journal_entry_id, jl = Store.find('fin.journal_line', l => l.journal_entry_id === je);
const on = k => r2(jl.filter(l => l.ledger_id === Ledger.setting(Auth.user(acc), k)).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
check('₹400 for the racks already used to price differences; ₹600 to stock', on('ledger.price_variance') === 400 && on('ledger.stock') === 600, [on('ledger.price_variance'), on('ledger.stock')]);
check('the journal balances', r2(jl.reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) === 0);

// (2) freight on one batch
const ra = order(rice, 50, 40), rb = order(rice, 50, 40);
ok(api('grn.create', { poId: ra.id, lines: ra.lines.map(l => ({ poLineId: l.id, qty: 50, batch_no: 'A' })) }, store), 'grn a');
ok(api('grn.create', { poId: rb.id, lines: rb.lines.map(l => ({ poLineId: l.id, qty: 50, batch_no: 'B' })) }, store), 'grn b');
const lotA = Store.find('purchase.stock_lot', l => l.item_id === rice.id && l.lot_no === 'A')[0].id, lotB = Store.find('purchase.stock_lot', l => l.item_id === rice.id && l.lot_no === 'B')[0].id;
const gB = Store.find('purchase.goods_receipt', g => g.purchase_order_id === rb.id)[0];
ok(api('landed.save', { charge_kind: 'freight', charge_party_id: T.id, vendor_bill_no: 'FL-1', vendor_bill_date: today, basis: 'value', amount: 500, tax_code_id: g18, grnIds: [gB.id] }, acct), 'landed');
check('freight for batch B went onto batch B: ₹2,500', held(rice, lotB)[1] === 2500, held(rice, lotB));
check('batch A is untouched: ₹2,000', held(rice, lotA)[1] === 2000, held(rice, lotA));
check('the books agree', dtIntegrityCheck_(Auth.user(acc)).issues === 0, dtIntegrityCheck_(Auth.user(acc)));
done();
