// Drop 9.2.2: requests, giving from store and stock counts in other units. Sugar is kept in kg; a bag holds 50 kg and a pack 0.5 kg.
// A request asks for 2 bags at ₹2,250 a bag (kept as asked, worked as 100 kg at ₹45); the store gives 1 bag, then 50 kg; a count
// enters 8 bags + 3 kg + 3 packs = 404.5 kg. Stock and everything after stays in kg. Figures by hand.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const prod = addUser(dt, 'Prakash Production', 'prakash@demo.in', ['PROD_SUP']);
const onHand = item => Math.round(Store.find('purchase.stock_balance', b => b.item_id === item.id).reduce((s, b) => s + Number(b.on_hand), 0) * 1e4) / 1e4;
let r;

check('dictionary dd-1.36: a request line keeps how it was asked; a count line how it was counted',
  Number(DT.DD_VERSION) >= 1.36 && ['entered_qty', 'entered_uom'].every(n => Config.table('purchase.purchase_request_line').cols.some(c => c.n === n)) && Config.table('purchase.physical_count_line').cols.some(c => c.n === 'counted_as'));

const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
const ig = ok(api('items.save', { name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, conversions: [{ uom: 'BAG', factor: 50 }, { uom: 'PAC', factor: 0.5 }] }, dt), 'item').item;
ok(api('items.verifyTax', { id: ig.id, version: ig.version }, acct), 'tax');
const sugar = Store.get('mdm.item', ig.id);
ok(api('items.opening', { id: sugar.id, qty: 500, unit_cost: 40 }, dt), 'opening');

// ================= 1. asking in bags
const lk = ok(api('requests.get', {}, prod), 'lk');
check('the request form knows the item\'s units: KGS, PAC, BAG', JSON.stringify(lk.items.find(i => i.id === sugar.id).units.map(u => u.uom)) === '["KGS","PAC","BAG"]');
r = api('requests.save', { source: 'production_store', reason: 'Batch 7', lines: [{ item_id: sugar.id, qty: 2.5, uom: 'BAG' }] }, prod);
check('bags take whole numbers', !r.ok && /BAG takes whole numbers/.test(err(r)), err(r));
r = api('requests.save', { source: 'production_store', reason: 'Batch 7', lines: [{ item_id: sugar.id, qty: 2, uom: 'BOX' }] }, prod);
check('a unit the item does not have is refused', !r.ok && /BOX is not one of its units/.test(err(r)), err(r));
let q = ok(api('requests.save', { source: 'production_store', reason: 'Batch 7', lines: [{ item_id: sugar.id, qty: 2, uom: 'BAG', rate: 2250 }], submit: true }, prod), 'req').request;
const ql = Store.find('purchase.purchase_request_line', l => l.purchase_request_id === q.id && !l.deleted_at)[0];
check('kept in the stock unit: 100 KGS at ₹45; and as asked: 2 BAG', Number(ql.qty) === 100 && ql.uom_code === 'KGS' && Number(ql.estimated_rate) === 45 && Number(ql.entered_qty) === 2 && ql.entered_uom === 'BAG', ql);
check('the estimated value is ₹4,500 either way', q.value === 4500, q.value);
check('the request shows it as asked: 2 BAG at ₹2,250', q.lines[0].asQty === 2 && q.lines[0].asUom === 'BAG' && q.lines[0].asRate === 2250 && q.lines[0].qty === 100, q.lines[0]);
const q2 = ok(api('requests.save', { reason: 'Tea room', lines: [{ item_id: sugar.id, qty: 5 }] }, prod), 'req2').request;
check('a line in the stock unit keeps nothing extra', !Store.find('purchase.purchase_request_line', l => l.purchase_request_id === q2.id && !l.deleted_at)[0].entered_uom && !q2.lines[0].asUom);

// ================= 2. the store gives in bags, then kg
let pend = ok(api('issues.pending', {}, store), 'pend').find(x => x.id === q.id);
check('Give from store shows it asked as 2 BAG, 100 KGS left, with the item\'s units', pend.lines[0].askedAs === '2 BAG' && pend.lines[0].left === 100 && pend.lines[0].units.length === 3, pend.lines[0]);
r = api('issues.create', { requestId: q.id, lines: [{ lineId: ql.id, qty: 3, uom: 'BAG' }] }, store);
check('3 bags is more than the 100 kg asked', !r.ok && /only 100 still asked for/.test(err(r) || JSON.stringify(r)), err(r) || r);
ok(api('issues.create', { requestId: q.id, lines: [{ lineId: ql.id, qty: 1, uom: 'BAG' }] }, store), 'give 1 bag');
check('1 bag given: 50 kg out of stock, 50 issued on the request', onHand(sugar) === 450 && Number(Store.get('purchase.purchase_request_line', ql.id).issued_qty) === 50);
ok(api('issues.create', { requestId: q.id, lines: [{ lineId: ql.id, qty: 50 }] }, store), 'give 50 kg');
check('then 50 kg in the stock unit: 100 given, 400 kg left', onHand(sugar) === 400 && Number(Store.get('purchase.purchase_request_line', ql.id).issued_qty) === 100);

// ================= 3. counting in bags, kg and packs
const main = Store.find('purchase.stock_balance', b => b.item_id === sugar.id && Number(b.on_hand) > 0)[0].location_id;
let c = ok(api('counts.start', { kind: 'full_count', location_id: main }, store), 'start');
const cl = c.lines.find(l => l.itemId === sugar.id);
check('the count line carries the item\'s units', cl.units.map(u => u.uom).join() === 'KGS,PAC,BAG', cl.units);
r = api('counts.save', { id: c.id, lines: [{ id: cl.id, parts: [{ uom: 'BAG', qty: 8 }, { uom: 'PAC', qty: 1.5 }] }] }, store);
check('packs take whole numbers', !r.ok && /PAC takes whole numbers/.test(err(r)), err(r));
c = ok(api('counts.save', { id: c.id, lines: [{ id: cl.id, parts: [{ uom: 'BAG', qty: 8 }, { uom: 'KGS', qty: 3 }, { uom: 'PAC', qty: 3 }] }] }, store), 'save');
let cl2 = c.lines.find(l => l.id === cl.id);
check('8 bags + 3 kg + 3 packs = 404.5 kg, kept as counted', cl2.counted === 404.5 && cl2.countedAs === '8 BAG + 3 KGS + 3 PAC', cl2);
c = ok(api('counts.save', { id: c.id, lines: [{ id: cl.id, qty: 400 }] }, store), 'save kg');
cl2 = c.lines.find(l => l.id === cl.id);
check('counted again in kg alone: 400, nothing extra kept', cl2.counted === 400 && cl2.countedAs === '', cl2);
r = api('counts.save', { id: c.id, add: [{ item_id: sugar.id, location_id: main, parts: [{ uom: 'BOX', qty: 1 }] }] }, store);
check('goods found are read in the item\'s units too (a unit it lacks is refused)', !r.ok && /BOX is not one of its units/.test(err(r)), err(r));

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
