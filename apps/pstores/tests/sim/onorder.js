// What is on order is counted in the stock unit. Sugar is kept in kg and bought in bags of 50 kg; 60 kg in stock,
// reorder level 100 kg. An open order for 2 bags is 100 kg on order, not 2: stock plus on order = 160 kg, above the level.
// Figures by hand. Found 12 Dec 2026: the four "on order" sums added the order line's quantity in bags to kg.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);

const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
const ig = ok(api('items.save', { name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, floor_price: 45,
  conversions: [{ uom: 'BAG', factor: 50 }], purchase_uom: 'BAG', reorder_level: 100, reorder_qty: 0 }, dt), 'item').item;
ok(api('items.verifyTax', { id: ig.id, version: ig.version }, acct), 'v');
const sugar = Store.get('mdm.item', ig.id);
ok(api('items.opening', { id: sugar.id, qty: 60, unit_cost: 40 }, dt), 'opening');
const vendor = ok(api('parties.save', party({ name: 'Kerala Sugars', gstin: '32AAACK1234F1Z1', phone: '9847000001', customer: false, vendor: true }), pexec), 'vendor').party;
ok(api('parties.verify', { id: vendor.id, version: Store.get('mdm.party', vendor.id).version }, accMgr), 'verify');
const po = ok(api('po.save', { vendorPartyId: vendor.id, lines: [{ item_id: sugar.id, qty: 2, uom: 'BAG', rate: 2000 }] }, pexec), 'po');
check('set-up: 60 kg in stock, an order for 2 bags of 50 kg', Store.find('purchase.po_line', l => l.item_id === sugar.id && Number(l.factor) === 50 && Number(l.qty) === 2).length === 1);

check('open supply counts the order as 100 kg', dtOpenSupply_().onOrder[sugar.id] === 100, dtOpenSupply_().onOrder[sugar.id]);
const rows = ok(api('stock.alerts', {}, smgr), 'alerts').rows, row = rows.find(x => x.id === sugar.id) || {};
check('Stock alerts: on order 100 kg', row.onOrder === 100, row);
check('Stock alerts: suggests 40 kg (twice the level 200 less 60 in stock less 100 on order)', row.suggest === 40, row.suggest);
const sc = dtReorderCheck_({ insert() {}, _alerted: {} }, Auth.user(smgr), {}, [{ item_id: sugar.id, closing_qty: 60 }], { [sugar.id]: sugar });
check('the day-end count sees 100 kg open and asks for nothing', sc.length === 0, sc);
const re = ok(api('requests.reorder', {}, smgr), 'reorder');
check('Check reorder levels does not ask for sugar again: 60 + 100 kg is above the level', !(re.lines || re.request && re.request.lines || []).some(l => l.item_id === sugar.id) && (re.none || !JSON.stringify(re).includes(sugar.id)), JSON.stringify(re).slice(0, 300));
const dup = dtDuplicateRequests_(Auth.user(pexec), [sugar.id], null, { [sugar.id]: sugar });
check('the duplicate warning names the order with 100 kg still to come', dup.length === 1 && dup[0].qty === 100, dup);
// ================= an order from a request, cancelled or closed short, gives the request back in kg
const { approvedPo } = require('./lib.js');
const prod = addUser(dt, 'Prakash Production', 'prakash@demo.in', ['PROD_SUP']);
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
const q = ok(api('requests.save', { source: 'production_store', reason: 'Syrup', needed_by: day(5), lines: [{ item_id: sugar.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
const rl = q.lines[0].id, toBuy = () => dtToBuy_(Store.get('purchase.purchase_request_line', rl));
const a = ok(api('po.save', { vendorPartyId: vendor.id, requestId: q.id, lines: [{ item_id: sugar.id, qty: 2, uom: 'BAG', rate: 2000, request_line_id: rl }] }, pexec), 'po a').order;
check('an order for 2 bags covers the 100 kg asked', toBuy() === 0, toBuy());
ok(api('po.cancel', { id: a.id, version: Store.get('purchase.purchase_order', a.id).version, reason: 'Wrong vendor' }, pexec), 'cancel');
check('cancelling it gives back 100 kg to buy (not 2)', toBuy() === 100, toBuy());
const b = approvedPo(ok(api('po.save', { vendorPartyId: vendor.id, requestId: q.id, lines: [{ item_id: sugar.id, qty: 2, uom: 'BAG', rate: 2000, request_line_id: rl }], submit: true }, pexec), 'po b').order, pexec);
check('a second order for 2 bags covers it again', toBuy() === 0 && b.status === 'approved', [toBuy(), b.status]);
ok(api('po.shortClose', { id: b.id, reason: 'Vendor out of stock' }, dt), 'short');
check('closing it short with nothing received gives back 100 kg (not 2)', toBuy() === 100, toBuy());
done();
