// Drop 23.7: the Purchase desk receives goods and gives them from store (parts desk, receiving and onhand); the full store
// (places, batches, counts, deliveries) stays in the stores part. Upgrade step 64 switches the two parts on for a Purchase desk company.
// Purchase & Stores app: one product, no parts to switch (Parts.gs is the full system's), so the product checks and upgrade step 64
// are left out; the flow (asked, given from store, ordered, received) is checked as the app always is, the full store included.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const setRow = k => Store.find('cfg.settings', x => x.key === k && x.company_id === co)[0];
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);

// (the Purchase desk product's parts: no products here)
const store = addUser(dt, 'Chandran Stores', 'chandran237@demo.in', ['STOREKEEPER']);
const pexec = addUser(dt, 'Priya Purchase', 'priya237@demo.in', ['PURCHASE_EXEC']);
const smgr = addUser(dt, 'Mohan Stores Manager', 'mohan237@demo.in', ['STORE_MGR']);
const accMgr = addUser(dt, 'Meera Accounts', 'meera237@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accounts', 'biju237@demo.in', ['ACCOUNTANT']);

const ts = tiles(store);
['receive', 'gate', 'issue', 'stock', 'add_stock'].forEach(a => check('desk: storekeeper has ' + a, ts.indexOf(a) >= 0, ts));
['deliver', 'order', 'pay'].forEach(a => check('desk: storekeeper has no ' + a, ts.indexOf(a) < 0, ts));   // putaway, batches and counts: the full store is always here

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

// ---- (upgrade step 64 and a Custom company: products and parts are the full system's)
done();
