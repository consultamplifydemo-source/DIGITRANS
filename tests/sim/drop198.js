// Drop 19.8: an item kept by batch given from store in another unit. Sugar is kept in kg by batch; a bag holds 50 kg. Batches A (60 kg)
// and B (80 kg). A request for 100 kg; the store gives 2 bags, choosing 60 kg from A and 40 kg from B: A empty, B 40 kg left. Batches
// that do not add up to the 2 bags (100 kg) are refused.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const store = addUser(dt, 'Kumar Store', 'kumar198@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju198@demo.in', ['ACCOUNTANT']);
const prod = addUser(dt, 'Prakash Production', 'prakash198@demo.in', ['PROD_SUP']);
const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
const ig = ok(api('items.save', { name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, tracking: 'batch', conversions: [{ uom: 'BAG', factor: 50 }] }, dt), 'item').item;
ok(api('items.verifyTax', { id: ig.id, version: ig.version }, acct), 'tax');
ok(api('items.opening', { id: ig.id, qty: 140, unit_cost: 40, batches: [{ batch_no: 'A', qty: 60 }, { batch_no: 'B', qty: 80 }] }, dt), 'opening');
const lot = n => Store.find('purchase.stock_lot', l => l.item_id === ig.id && l.lot_no === n)[0];
const held = n => Math.round(Store.find('purchase.stock_balance', b => b.lot_id === lot(n).id).reduce((s, b) => s + Number(b.on_hand), 0) * 1e4) / 1e4;
check('two batches: A 60 kg, B 80 kg', held('A') === 60 && held('B') === 80);
const q = ok(api('requests.save', { source: 'production_store', reason: 'Batch 9', lines: [{ item_id: ig.id, qty: 100 }], submit: true }, prod), 'req').request;
const pend = ok(api('issues.pending', {}, store), 'pending').find(x => x.id === q.id), line = pend.lines[0];
check('the store sees the batch item with its units (kg and bags)', line.batch && line.units.some(u => u.uom === 'BAG' && u.factor === 50), line);
let r = api('issues.create', { requestId: q.id, lines: [{ lineId: line.lineId, qty: 2, uom: 'BAG', lots: [{ lot_id: lot('A').id, qty: 60 }] }] }, store);
check('2 bags with batches of only 60 kg: refused (the batches must add up to 100 kg)', !r.ok, err(r));
ok(api('issues.create', { requestId: q.id, lines: [{ lineId: line.lineId, qty: 2, uom: 'BAG', lots: [{ lot_id: lot('A').id, qty: 60 }, { lot_id: lot('B').id, qty: 40 }] }] }, store), 'give 2 bags');
check('given 2 bags = 100 kg: A empty, B 40 kg left', held('A') === 0 && held('B') === 40, [held('A'), held('B')]);
check('the request is fully given', Number(Store.find('purchase.purchase_request_line', l => l.purchase_request_id === q.id)[0].issued_qty) === 100);
done();
