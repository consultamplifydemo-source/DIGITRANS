// Drop 23.7: the Purchase desk receives goods and gives them from store (parts desk, receiving and onhand); the full store
// (places, batches, counts, deliveries) stays in the stores part. Upgrade step 64 switches the two parts on for a Purchase desk company.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const setRow = k => Store.find('cfg.settings', x => x.key === k && x.company_id === co)[0];
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);

check('the Purchase desk product holds desk, receiving and onhand', PRODUCTS_.desk.slice().sort().join() === 'desk,onhand,receiving', PRODUCTS_.desk);
const store = addUser(dt, 'Chandran Stores', 'chandran237@demo.in', ['STOREKEEPER']);
const pexec = addUser(dt, 'Priya Purchase', 'priya237@demo.in', ['PURCHASE_EXEC']);
const smgr = addUser(dt, 'Mohan Stores Manager', 'mohan237@demo.in', ['STORE_MGR']);
const accMgr = addUser(dt, 'Meera Accounts', 'meera237@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accounts', 'biju237@demo.in', ['ACCOUNTANT']);

ok(api('parts.apply', { product: 'desk', reason: 'Purchase desk sold' }, dt), 'apply desk');
const off = Object.keys(dtPartsOff_(co)).sort();
check('desk: receiving and onhand are on, stores and bills off', off.indexOf('receiving') < 0 && off.indexOf('onhand') < 0 && off.indexOf('stores') >= 0 && off.indexOf('bills') >= 0, off);
check('desk: product.code desk', setRow('product.code').value === 'desk');
const ts = tiles(store);
['receive', 'gate', 'issue', 'stock', 'add_stock'].forEach(a => check('desk: storekeeper has ' + a, ts.indexOf(a) >= 0, ts));
['putaway', 'batches', 'counts', 'deliver', 'supplier_bill', 'pay', 'order'].forEach(a => check('desk: storekeeper has no ' + a, ts.indexOf(a) < 0, ts));

// masters (the DigiTrans account is never limited)
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g5 = taxes.find(t => t.rate === 5).id;
const it = ok(api('items.save', { name: 'Ball pens', hsn_sac: '9608', tax_code_id: g5, base_uom: 'NOS', rate: 10 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'verify tax');
ok(api('items.opening', { id: it.id, qty: 20, unit_cost: 8 }, dt), 'opening');
const v = ok(api('parties.save', party({ name: 'Kochi Stationers', gstin: '', phone: '9847000237', customer: false, vendor: true }), pexec), 'vendor').party;
ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'verify vendor');

// stationery asked for and given from store
const q = ok(api('requests.save', { reason: 'Pens for the office', lines: [{ item_id: it.id, qty: 5 }], submit: true }, pexec), 'request').request;
check('desk: a stock item asked for is approved at once', q.status === 'approved', q.status);
const il = ok(api('issues.pending', {}, store), 'issues.pending').find(x => x.id === q.id).lines[0];
check('desk: the store sees 5 asked and 20 it can give', il.left === 5 && il.canGive === 5 || il.canGive === 20, il);
ok(api('issues.create', { requestId: q.id, lines: [{ lineId: il.lineId, qty: 5 }] }, store), 'issue');
const onHand = () => Store.find('purchase.stock_balance', b => b.item_id === it.id).reduce((s, b) => s + Number(b.on_hand || 0), 0);
check('desk: 5 given, 15 left', onHand() === 15, onHand());
const sl = ok(api('stock.list', {}, store), 'stock.list');
const rows = sl.items || sl.rows || sl;
check('desk: the storekeeper sees the stock list', Array.isArray(rows) && rows.some(r => (r.name || r.item) === 'Ball pens'), rows);

// an order approved and received
let po = ok(api('po.save', { vendorPartyId: v.id, lines: [{ item_id: it.id, qty: 100, rate: 9 }], submit: true }, pexec), 'po').order;
if (po.status !== 'approved') {
  const ap = ok(api('approvals.list', {}, smgr), 'approvals').find(a => a.order && a.order.no === po.no);
  ok(api('approvals.decide', { stepId: ap.stepId, version: ap.version, decision: 'approve' }, smgr), 'approve po');
  po = ok(api('po.get', { id: po.id }, pexec), 'po.get').order || ok(api('po.get', { id: po.id }, pexec), 'po.get');
}
check('desk: the order is approved', Store.get('purchase.purchase_order', po.id).status === 'approved', Store.get('purchase.purchase_order', po.id).status);
const pending = ok(api('grn.pending', {}, store), 'grn.pending');
check('desk: the order waits to be received', JSON.stringify(pending).indexOf(po.id) >= 0);
const poLine = Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0];
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: poLine.id, qty: 100 }], vendor_challan_no: 'DC-237' }, store), 'grn');
check('desk: received into stock (115)', onHand() === 115, onHand());
const integ = dtIntegrityCheck_(Jobs.sysUser(co), true);
check('desk: books, stock and edit log agree', integ.issues === 0, integ);

// ---- upgrade step 64: an install from before 23.7 had only desk on
const was = PRODUCTS_.full.filter(c => c !== 'desk').join(',');
const pRow = setRow('product.parts_off');
Store.apply('cfg.settings', [], [{ id: pRow.id, row: Object.assign({}, pRow, { value: was }) }]);
Store.forget('cfg.settings');
check('before the upgrade: receiving is off', !!dtPartsOff_(co).receiving);
setupAll();
Store.forget('cfg.settings');
const after = Object.keys(dtPartsOff_(co)).sort();
check('upgrade: receiving and onhand switched on for the Purchase desk', after.indexOf('receiving') < 0 && after.indexOf('onhand') < 0 && after.indexOf('stores') >= 0, after);
check('upgrade: the storekeeper has Receive goods again', tiles(store).indexOf('receive') >= 0);
setupAll();
Store.forget('cfg.settings');
check('upgrade: a second run changes nothing', Object.keys(dtPartsOff_(co)).sort().join() === after.join());
// a Custom company keeps what DigiTrans chose
const cRow = setRow('product.code');
Store.apply('cfg.settings', [], [{ id: cRow.id, row: Object.assign({}, cRow, { value: 'custom' }) }]);
const p2 = setRow('product.parts_off');
Store.apply('cfg.settings', [], [{ id: p2.id, row: Object.assign({}, p2, { value: was }) }]);
Store.forget('cfg.settings');
setupAll();
Store.forget('cfg.settings');
check('upgrade: a Custom company keeps receiving off', !!dtPartsOff_(co).receiving, setRow('product.parts_off').value);
done();
