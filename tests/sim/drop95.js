// Drop 9.5: picking, packing, labels and scanning. A pick list for a store issue (planned over the bins, batches earliest due
// first, walking order; picked short, another place and another batch with a reason, the scan rule, posted exactly from the
// places picked); pick lists required; a pick list for a delivery (the customer's least shelf life left), packing, the packing
// rule and the delivery; cancelling; scanning codes; labels; the capacity check and the put-away suggestion. Figures by hand.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || r.message || r.error || '';
const code = r => ((r.errors || [])[0] || {}).code || r.error;
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const prod = addUser(dt, 'Prakash Production', 'prakash@demo.in', ['PROD_SUP']);
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const co = () => Store.all('mdm.company')[0];
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), co(), ''); };
const bal = (item, loc, lot) => Math.round(Store.find('purchase.stock_balance', b => b.item_id === item.id && b.location_id === loc && (lot === undefined || (b.lot_id || '') === lot)).reduce((s, b) => s + Number(b.on_hand), 0) * 1e4) / 1e4;
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
let r, k;

// ================= 0. set-up
check('dictionary dd-1.26: pick lists and their lines, packages and their lines',
  Number(DT.DD_VERSION) >= 1.26 && ['purchase.pick_list', 'purchase.pick_list_line', 'sales.package', 'sales.package_line'].every(t => !!Config.table(t)) &&
  ['request_line_id', 'so_line_id', 'plan_location_id', 'plan_lot_id', 'picked_qty', 'scanned_place', 'scanned_batch', 'pick_reason'].every(c => Config.table('purchase.pick_list_line').cols.some(x => x.n === c)));
check('number series PCK and the settings: pick lists optional, nothing to scan, packing optional, the capacity check warns',
  Store.find('mdm.number_series', n => n.document_type === 'pick_list' && /^PCK\//.test(n.pattern)).length === 1 &&
  ['pick.required=no', 'pick.scan=none', 'pack.required=no', 'capacity.check=advise'].every(kv => Config.setting(co().id, kv.split('=')[0]) === kv.split('=')[1]));
check('rights: the storekeeper makes and picks lists, packs and prints labels; the store manager too; Accounts none of it',
  ['purchase.pick_list.create', 'purchase.pick_list.edit', 'sales.package.create', 'mdm.location.label'].every(x => userOf(store).can(x) && userOf(smgr).can(x)) &&
  !userOf(acct).can('purchase.pick_list.create') && !userOf(acct).can('mdm.location.label'));
check('the Pick lists and Labels tiles for the store, not for Accounts', tiles(store).includes('picks') && tiles(store).includes('labels') && !tiles(acct).includes('picks') && !tiles(acct).includes('labels'));

ok(api('modules.apply', { changes: [{ code: 'EXP', on: true }] }, dt), 'EXP on');
const main = dtMainStore_(userOf(smgr));
const area = ok(api('locations.save', { name: 'Area A', code: 'A', kind: 'area', parent_id: main, capacity: 1000, capacity_uom: 'NOS' }, smgr), 'area').saved;
const b1 = ok(api('locations.save', { name: 'Bin 1', code: 'A-01', kind: 'bin', parent_id: area }, smgr), 'b1').saved;
const b2 = ok(api('locations.save', { name: 'Bin 2', code: 'A-02', kind: 'bin', parent_id: area }, smgr), 'b2').saved;
const b3 = ok(api('locations.save', { name: 'Bin 3', code: 'A-03', kind: 'bin', parent_id: area, capacity: 30, capacity_uom: 'NOS' }, smgr), 'b3').saved;
const taxes = ok(api('items.get', {}, dt), 'ig').taxes, gst18 = taxes.find(t => t.rate === 18).id;
const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: gst18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
const bolt = mk({ name: 'Bolt', rate: 15 }), nut = mk({ name: 'Nut', rate: 3 }), resin = mk({ name: 'Resin', rate: 80, base_uom: 'KGS', tracking: 'batch_expiry', shelf_life_days: 365 });
ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 10 }, dt), 'ob');
ok(api('items.opening', { id: nut.id, qty: 50, unit_cost: 2 }, dt), 'on');
ok(api('items.opening', { id: resin.id, qty: 70, unit_cost: 50, batches: [{ batch_no: 'R-1', expiry_date: day(60), qty: 30 }, { batch_no: 'R-2', expiry_date: day(200), qty: 40 }] }, dt), 'or');
const R1 = Store.find('purchase.stock_lot', l => l.lot_no === 'R-1')[0], R2 = Store.find('purchase.stock_lot', l => l.lot_no === 'R-2')[0];
ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: bolt.id, to_location_id: b1, qty: 60 }, { item_id: bolt.id, to_location_id: b2, qty: 40 }] }, store), 'put bolts');
ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: resin.id, to_location_id: b2, qty: 30 }] }, store), 'put R-1');
ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: resin.id, to_location_id: b1, qty: 40 }] }, store), 'put R-2');
check('set-up: bolts 60 in Bin 1 and 40 in Bin 2; resin R-1 30 in Bin 2 (earliest due went first), R-2 40 in Bin 1; nuts 50 left in the store itself',
  bal(bolt, b1) === 60 && bal(bolt, b2) === 40 && bal(resin, b2, R1.id) === 30 && bal(resin, b1, R2.id) === 40 && bal(nut, main) === 50);

// ================= 1. a pick list for a store issue
const req = ok(api('requests.save', { source: 'production_store', reason: 'Line 2', needed_by: day(3), lines: [{ item_id: bolt.id, qty: 70 }, { item_id: resin.id, qty: 40 }, { item_id: nut.id, qty: 10 }], submit: true }, prod), 'req').request;
let L = ok(api('picks.list', {}, store), 'list');
const src = L.issues.find(x => x.id === req.id);
check('the request waits to be picked: bolts 70, resin 40, nuts 10', src && src.lines.length === 3 && src.lines.map(l => l.item + ' ' + l.canPick).sort().join() === 'Bolt 70,Nut 10,Resin 40', src);
r = api('picks.start', { kind: 'issue', requestId: req.id }, acct);
check('Accounts cannot make a pick list', !r.ok && code(r) === 'no_access', code(r));
r = api('picks.start', { kind: 'issue', requestId: req.id, lines: [{ lineId: src.lines.find(l => l.item === 'Nut').lineId, qty: 11 }] }, store);
check('no more than can be picked now', !r.ok && /at most 10/.test(err(r)), err(r));
const st = ok(api('picks.start', { kind: 'issue', requestId: req.id }, store), 'start');
k = ok(api('picks.get', { id: st.id }, store), 'get');
const ln = k.lines.map(l => l.item + '@' + l.place + (l.lot ? '/' + l.lot : '') + '=' + l.qty);
check('PCK number; planned in walking order: nuts in the store itself, Bin 1 bolts 60 and resin R-2 10, Bin 2 bolts 10 and resin R-1 30 (R-1 due first)',
  /^PCK\//.test(st.no) && st.short.length === 0 && ln.join() === ['Nut@Main store=10', 'Bolt@Area A › Bin 1=60', 'Resin@Area A › Bin 1/R-2=10', 'Bolt@Area A › Bin 2=10', 'Resin@Area A › Bin 2/R-1=30'].join(), ln);
check('the list is open, made by the storekeeper; the store can pick, not post before picking', k.status === 'open' && k.can.pick && !k.can.post && k.source === Store.get('purchase.purchase_request', req.id).pr_no && k.by === 'Kumar Store', [k.status, k.can, k.source, k.by]);
check('what is on an open list is not offered again', !ok(api('picks.list', {}, store), 'l2').issues.some(x => x.id === req.id));
r = api('picks.start', { kind: 'issue', requestId: req.id }, store);
check('…and a second list for it is refused', !r.ok && /can be picked now/.test(err(r)), err(r));
const LN = n => k.lines.find(l => l.n === n);
// picking
r = api('picks.save', { id: k.id, lines: [{ id: LN(4).id, picked: 10, location_id: b1 }] }, store);
check('bolts taken from Bin 1 instead: Bin 1 holds 60 and the list already takes 60 there', !r.ok && /Bolt: only 60 in Area A › Bin 1/.test(err(r)), err(r));
r = api('picks.save', { id: k.id, lines: [{ id: LN(2).id, picked: 61 }] }, store);
check('no more picked on a line than it asks', !r.ok && /between 0 and 60/.test(err(r)), err(r));
k = ok(api('picks.save', { id: k.id, lines: [{ id: LN(1).id, picked: 10 }, { id: LN(2).id, picked: 60 }, { id: LN(3).id, picked: 10 }, { id: LN(4).id, picked: 6, note: 'Only 6 on the shelf' }, { id: LN(5).id, picked: 25 }] }, store), 'pick');
check('saved: bolts in Bin 2 6 of 10 and resin R-1 25 of 30 are short; the rest picked', LN(4).status === 'short' && LN(5).status === 'short' && LN(2).status === 'picked' && LN(4).note === 'Only 6 on the shelf' && LN(1).by === 'Kumar Store');
r = api('picks.save', { id: k.id, add: [{ from: LN(5).id, location_id: b1, lot_id: R2.id, qty: 5 }] }, store);
check('the rest of the resin from Bin 1 is batch R-2, not the one due first: a reason is needed', !r.ok && /say why you are taking another batch/.test(err(r)), err(r));
r = api('picks.save', { id: k.id, add: [{ from: LN(5).id, location_id: b1, lot_id: R2.id, qty: 6, reason: 'R-1 bag torn' }] }, store);
check('no more picked than asked: 10 + 25 + 6 = 41 of resin for 40', !r.ok && /More picked than asked: 41 for 40/.test(err(r)), err(r));
k = ok(api('picks.save', { id: k.id, add: [{ from: LN(5).id, location_id: b1, lot_id: R2.id, qty: 5, reason: 'R-1 bag torn' }] }, store), 'add');
check('Take from another place: a sixth line, Bin 1 R-2 5, picked, added, with its reason', k.lines.length === 6 && LN(6).added && LN(6).status === 'picked' && LN(6).lot === 'R-2' && LN(6).place === 'Area A › Bin 1' && LN(6).reason === 'R-1 bag torn' && LN(6).planLot === '');
setS('pick.scan', 'place');
r = api('picks.done', { id: k.id }, store);
check('with pick.scan = place, every picked line needs its place scanned', !r.ok && /scan the label of/.test(err(r)), err(r));
k = ok(api('picks.save', { id: k.id, lines: k.lines.map(l => ({ id: l.id, picked: l.picked, scanned_place: true })) }, store), 'scanned');
setS('pick.scan', 'place_batch');
r = api('picks.done', { id: k.id }, store);
check('with place_batch, the resin lines need their batch scanned too', !r.ok && /Resin: scan the label of the batch/.test(err(r)), err(r));
setS('pick.scan', 'none');
k = ok(api('picks.done', { id: k.id }, store), 'done');
check('done: picked, 1 line short (bolts 70 asked, 66 taken); resin made up from R-2', k.status === 'picked' && k.short === 1 && k.can.post && !k.can.pick);
check('the store manager and the person who asked are told the bolts were short by 4', notes(smgr, /was picked short: Bolt 4 NOS/).length === 1 && notes(prod, /was picked short: Bolt 4 NOS/).length === 1);
const ip = ok(api('issues.pending', {}, store), 'ip').find(x => x.id === req.id);
check('Give from store shows the picked list against the request', ip && ip.picked.length === 1 && ip.picked[0].id === k.id, ip && ip.picked);
r = api('issues.create', { requestId: req.id, pickListId: k.id }, acct);
check('posting needs the right to give material', !r.ok && code(r) === 'no_access', code(r));
ok(api('issues.create', { requestId: req.id, pickListId: k.id }, store), 'issue');
check('given exactly as picked: nuts 40 left in the store; bolts Bin 1 0, Bin 2 34; resin R-2 in Bin 1 25, R-1 in Bin 2 5',
  bal(nut, main) === 40 && bal(bolt, b1) === 0 && bal(bolt, b2) === 34 && bal(resin, b1, R2.id) === 25 && bal(resin, b2, R1.id) === 5);
const rl = Store.find('purchase.purchase_request_line', l => l.purchase_request_id === req.id);
check('the request shows bolts 66, resin 40, nuts 10 given', rl.map(l => Store.get('mdm.item', l.item_id).name + ' ' + Number(l.issued_qty)).sort().join() === 'Bolt 66,Nut 10,Resin 40');
const mv = Store.find('purchase.stock_ledger', m => m.source_id === req.id && Number(m.qty_out) > 0);
check('the stock ledger: value out ₹660 + ₹2,000 + ₹20 = ₹2,680; the R-2 movement keeps the pick reason',
  Math.round(mv.reduce((s, m) => s - Number(m.value), 0) * 100) / 100 === 2680 && mv.some(m => m.lot_id === R2.id && Number(m.qty_out) === 5 && m.pick_reason === 'R-1 bag torn'), mv.map(m => m.qty_out + ':' + m.value));
k = ok(api('picks.get', { id: k.id }, store), 'get2');
check('the list is posted', k.status === 'posted' && !k.can.post && !k.can.cancel);
r = api('issues.create', { requestId: req.id, pickListId: k.id }, store);
check('a posted list is not posted again', !r.ok && /posted/.test(err(r)), err(r));

// ================= 2. pick lists required
setS('pick.required', 'issues');
const req2 = ok(api('requests.save', { source: 'production_store', reason: 'Line 3', needed_by: day(3), lines: [{ item_id: nut.id, qty: 5 }], submit: true }, prod), 'req2').request;
const ip2 = ok(api('issues.pending', {}, store), 'ip2').find(x => x.id === req2.id);
r = api('issues.create', { requestId: req2.id, lines: [{ lineId: ip2.lines[0].lineId, qty: 5 }] }, store);
check('with pick.required = issues, giving straight from a store with bins is refused', !r.ok && /through a pick list/.test(err(r)), err(r));
setS('pick.required', 'no');

// ================= 3. cancelling
const st2 = ok(api('picks.start', { kind: 'issue', requestId: req2.id }, store), 'start2');
r = api('picks.cancel', { id: st2.id }, store);
check('cancelling needs a reason', !r.ok && /Say why/.test(err(r)), err(r));
k = ok(api('picks.cancel', { id: st2.id, reason: 'Line 3 stopped' }, store), 'cancel');
check('cancelled; the request is offered for picking again', k.status === 'cancelled' && k.cancelReason === 'Line 3 stopped' && ok(api('picks.list', {}, store), 'l3').issues.some(x => x.id === req2.id));

// ================= 4. a pick list for a delivery: shelf life, packing, delivering
const t30 = ok(api('parties.get', {}, accMgr), 'lk').terms.find(t => t.name === '30 days').id;
const cust = ok(api('parties.save', party({ name: 'Fresh Foods', phone: '9847011111', gstin: '32ABCDE1234F1Z5' }), sales), 'cust').party;
ok(editParty(accMgr, cust.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
ok(editParty(sales, cust.id, b => { b.customer.min_shelf_life_pct = 50; }), 'min life');
const custId = Store.find('mdm.customer', c => c.party_id === cust.id)[0].id;
const so = ok(api('orders.save', { customerId: custId, lines: [{ item_id: resin.id, qty: 10 }, { item_id: bolt.id, qty: 20 }] }, sales), 'order').order;
ok(api('orders.confirm', { id: so.id }, sales), 'confirm');
L = ok(api('picks.list', {}, store), 'l4');
check('the order waits to be picked: resin 10, bolts 20', L.deliveries.some(x => x.id === so.id && x.lines.length === 2));
const sd = ok(api('picks.start', { kind: 'delivery', orderId: so.id }, store), 'start3');
k = ok(api('picks.get', { id: sd.id }, store), 'get3');
check('for a customer who needs 50 % shelf life left, R-1 (60 of 365 days, 16.4 %) is skipped: resin R-2 10 from Bin 1, bolts 20 from Bin 2',
  k.kind === 'delivery' && k.who === 'Fresh Foods' && k.lines.map(l => l.item + '@' + l.place + (l.lot ? '/' + l.lot : '') + '=' + l.qty).join() === 'Resin@Area A › Bin 1/R-2=10,Bolt@Area A › Bin 2=20', k.lines);
r = api('picks.save', { id: k.id, lines: [{ id: k.lines[0].id, picked: 5, location_id: b2, lot_id: R1.id, reason: 'Nearer' }] }, store);
check('batch R-1 cannot go to this customer', !r.ok && /less than 50 %/.test(err(r)), err(r));
r = api('picks.pack', { id: k.id, packages: [{ kind: 'carton', lines: [] }] }, store);
check('packing waits for picking to finish', !r.ok && /Finish picking first/.test(err(r)), err(r));
k = ok(api('picks.save', { id: k.id, lines: k.lines.map(l => ({ id: l.id, picked: l.qty })) }, store), 'pick3');
k = ok(api('picks.done', { id: k.id }, store), 'done3');
check('done: nothing short, so nobody is told', k.status === 'picked' && k.short === 0 && k.can.pack);
const rl1 = k.lines[0].id, bl1 = k.lines[1].id;
r = api('picks.pack', { id: k.id, packages: [{ kind: 'carton', gross_kg: 12, net_kg: 10, lines: [{ pickLineId: rl1, qty: 10 }] }, { kind: 'box', lines: [{ pickLineId: bl1, qty: 15 }] }, { kind: 'box', lines: [{ pickLineId: bl1, qty: 6 }] }] }, store);
check('no more packed than picked: bolts 21 packed, 20 picked', !r.ok && /Bolt: 21 packed, 20 picked/.test(err(r)), err(r));
r = api('picks.pack', { id: k.id, packages: [{ kind: 'carton', gross_kg: 9, net_kg: 10, lines: [{ pickLineId: rl1, qty: 10 }] }] }, store);
check('the net weight cannot be more than the gross', !r.ok && /net weight is more than the gross/.test(err(r)), err(r));
r = api('picks.pack', { id: k.id, packages: [{ kind: 'sack', lines: [] }] }, store);
check('a package needs a known kind', !r.ok && /pick its kind/.test(err(r)), err(r));
k = ok(api('picks.pack', { id: k.id, packages: [{ kind: 'carton', gross_kg: 12, net_kg: 10, length_cm: 40, width_cm: 30, height_cm: 30, lines: [{ pickLineId: rl1, qty: 10 }] }] }, store), 'pack1');
check('one carton packed: 12 kg gross, 10 net, resin R-2 10', k.packages.length === 1 && k.packages[0].no === 1 && k.packages[0].gross === 12 && k.packages[0].lines[0].lot === 'R-2' && k.packages[0].lines[0].qty === 10);
setS('pack.required', 'yes');
const dp = ok(api('deliveries.pending', {}, store), 'dp').find(x => x.id === so.id);
check('Deliver shows the picked list against the order', dp && dp.picked.length === 1 && dp.picked[0].id === k.id);
r = api('deliveries.create', { orderId: so.id, pickListId: k.id }, store);
check('with pack.required, everything picked must be packed first (the bolts are not)', !r.ok && /Pack everything picked first: Bolt/.test(err(r)), err(r));
const keepId = k.packages[0].id;
k = ok(api('picks.pack', { id: k.id, packages: [{ id: keepId, kind: 'carton', gross_kg: 12, net_kg: 10, lines: [{ pickLineId: rl1, qty: 10 }] }, { kind: 'box', gross_kg: 4.5, lines: [{ pickLineId: bl1, qty: 20 }] }] }, store), 'pack2');
check('two packages; the carton kept its id (its label stays good)', k.packages.length === 2 && k.packages[0].id === keepId && k.packages[1].kind === 'box' && k.packages[1].no === 2);
const pl = ok(api('labels.data', { kind: 'package', ids: k.packages.map(x => x.id) }, store), 'plabels').labels;
check('package labels: customer, the order, Package 1 of 2 · Carton · 12 kg; codes DT:P:', pl.length === 2 && pl[0].title === 'Fresh Foods' && pl[0].lines.includes(Store.get('sales.sales_order', so.id).so_no) && pl[0].lines.includes('Package 1 of 2 · Carton · 12 kg') && pl[1].code === 'DT:P:' + k.packages[1].id, pl);
const dv = ok(api('deliveries.create', { orderId: so.id, pickListId: k.id, vehicle_no: 'kl07ab1234' }, store), 'deliver');
const dl = Store.find('sales.delivery_line', l => l.delivery_id === dv.id);
check('delivered as picked: resin R-2 10 out of Bin 1 (15 left), bolts 20 out of Bin 2 (14 left)',
  bal(resin, b1, R2.id) === 15 && bal(bolt, b2) === 14 && dl.length === 2 && dl.some(l => l.lot_id === R2.id && Number(l.qty) === 10) && dl.some(l => l.item_id === bolt.id && Number(l.qty) === 20));
const sol = Store.find('sales.so_line', l => l.sales_order_id === so.id);
check('the order is delivered and nothing stays reserved', Store.get('sales.sales_order', so.id).status === 'delivered' && sol.every(l => Number(l.reserved_qty) === 0 && Number(l.delivered_qty) === Number(l.qty)));
k = ok(api('picks.get', { id: k.id }, store), 'get4');
check('the list is posted with the delivery; the packages carry it', k.status === 'posted' && k.delivery === dv.no && Store.find('sales.package', x => x.pick_list_id === k.id).every(x => x.delivery_id === dv.id));
setS('pack.required', 'no');

// ================= 5. scanning
const sc = c => ok(api('scan.resolve', { code: c }, store), 'scan ' + c).matches;
check('our place code DT:L: and a typed place code (any case) find Bin 1', sc('DT:L:' + b1)[0].kind === 'place' && sc('DT:L:' + b1)[0].name === 'Main store › Area A › Bin 1' && sc('a-01')[0].id === b1);
check('a batch number finds the batch and its item', sc('r-2')[0].kind === 'batch' && sc('r-2')[0].itemId === resin.id && sc('DT:B:' + R2.id)[0].no === 'R-2');
check('an item code DT:I: finds the item; a package code its pick list; nothing for an unknown code',
  sc('DT:I:' + bolt.id)[0].name === 'Bolt' && sc('DT:P:' + keepId)[0].pickListId === k.id && sc('XYZ-99').length === 0);

// ================= 6. labels
const lp = ok(api('labels.list', { kind: 'place' }, store), 'lp').rows;
check('place labels list the places in tree order with their codes', lp.map(x => x.code).filter(Boolean).join() === 'A,A-01,A-02,A-03', lp.map(x => x.code));
const lb = ok(api('labels.data', { kind: 'place', ids: [b1] }, store), 'lb').labels[0];
check('a place label: QR DT:L:<id>, the code as title and to type, the path', lb.code === 'DT:L:' + b1 && lb.title === 'A-01' && lb.text === 'A-01' && lb.lines[0] === 'Main store › Area A › Bin 1');
const lots = ok(api('labels.list', { kind: 'batch', q: 'resin' }, store), 'lots').rows;
check('batch labels list batches with stock: R-1 5, R-2 15', lots.map(x => x.no + ' ' + x.qty).join() === 'R-1 5,R-2 15', lots);
const bl = ok(api('labels.data', { kind: 'batch', ids: [R2.id], withQty: true }, store), 'bl').labels[0];
check('a batch label: item, batch, expiry, quantity', bl.title === 'Resin' && bl.text === 'R-2' && bl.lines.includes('Batch R-2') && bl.lines.includes('Expiry ' + day(200)) && bl.lines.includes('15 KGS'), bl);
r = api('labels.list', { kind: 'place' }, acct);
check('Accounts cannot print labels', !r.ok && code(r) === 'no_access', code(r));

// ================= 7. the capacity check; the put-away suggestion
let pa = ok(api('putaway.list', {}, store), 'pa').places.find(x => x.id === main);
const nutRow = pa.rows.find(x => x.itemId === nut.id);
check('suggested bins for 40 nuts: Bin 3 (empty, holds 30) does not fit, so Bin 1 and Bin 2', nutRow.suggest.map(x => x.id).join() === [b1, b2].join(), nutRow.suggest);
r = ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: nut.id, to_location_id: b3, qty: 40 }] }, store), 'cap ask');
check('40 nuts into Bin 3: the capacity check asks (Bin 3 holds at most 30; Area A, 1000, has room)',
  r.storageCheck && r.storageCheck.mode === 'advise' && r.storageCheck.problems.length === 1 && r.storageCheck.problems[0] === 'Bin 3 holds at most 30 NOS: it has 0 NOS and 40 NOS more would make 40 NOS', r.storageCheck);
ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: nut.id, to_location_id: b3, qty: 40 }], storage_ok: true }, store), 'cap place');
const ex = Store.find('purchase.storage_exception', e => e.item_id === nut.id && e.location_id === b3);
check('placed anyway: 40 in Bin 3; the exception is kept; the store manager is told', bal(nut, b3) === 40 && ex.length === 1 && ex[0].check_mode === 'advise' && /holds at most 30/.test(ex[0].problems) &&
  notes(smgr, /Nut in Bin 3 placed despite the storage or capacity check: Bin 3 holds at most 30/).length === 1);
setS('capacity.check', 'block');
r = api('transfers.save', { kind: 'in_branch', from_location_id: b2, to_location_id: b3, lines: [{ item_id: bolt.id, qty: 4 }] }, store);
check('blocking: 4 bolts more into Bin 3 (44 of 30) needs a reason; moving inside Area A does not fill Area A',
  r.ok && r.data.storageCheck && r.data.storageCheck.mode === 'block' && r.data.storageCheck.needReason && !r.data.storageCheck.canPlace && r.data.storageCheck.problems.length === 1 && /would make 44 NOS/.test(r.data.storageCheck.problems[0]), r.data);
r = api('transfers.save', { kind: 'in_branch', from_location_id: b2, to_location_id: b3, lines: [{ item_id: bolt.id, qty: 4 }], storage_ok: true }, store);
check('the storekeeper cannot place them anyway', !r.ok && code(r) === 'storage_blocked', code(r));
r = api('transfers.save', { kind: 'in_branch', from_location_id: b2, to_location_id: b3, lines: [{ item_id: bolt.id, qty: 4 }], storage_ok: true }, smgr);
check('the store manager must say why', !r.ok && /Say why/.test(err(r)), err(r));
ok(api('transfers.save', { kind: 'in_branch', from_location_id: b2, to_location_id: b3, lines: [{ item_id: bolt.id, qty: 4 }], storage_ok: true, storage_reason: 'Bin 2 being repaired' }, smgr), 'blocked place');
check('…and with a reason they go: Bin 3 has 4 bolts', bal(bolt, b3) === 4 && Store.find('purchase.storage_exception', e => e.item_id === bolt.id && e.check_mode === 'block' && e.reason === 'Bin 2 being repaired').length === 1);
setS('capacity.check', 'off');
r = ok(api('transfers.save', { kind: 'in_branch', from_location_id: b2, to_location_id: b3, lines: [{ item_id: bolt.id, qty: 1 }] }, store), 'off');
check('with the check off, nothing is asked', !r.storageCheck && bal(bolt, b3) === 5);
setS('stock.adjust_approval_above', '100000');
ok(api('adjust.save', { note: 'Found', lines: [{ item_id: resin.id, location_id: main, direction: 'in', qty: 3, reason: 'found', unit_cost: 50, batch_no: 'R-2' }] }, store), 'found R-2');
pa = ok(api('putaway.list', {}, store), 'pa2').places.find(x => x.id === main);
const rr = pa.rows.find(x => x.itemId === resin.id);
check('suggested bins for 3 kg of R-2 waiting: Bin 1 (holds R-2), then Bin 2 (holds another batch of it), then Bin 3', rr.suggest.map(x => x.id).join() === [b1, b2, b3].join() && rr.suggest[0].same && !rr.suggest[1].same, rr.suggest);

// ================= 8. set-up again; books
setupAll();
check('setupAll again adds no second setting or series', Store.find('cfg.settings', s => s.key === 'pick.scan').length === 1 && Store.find('mdm.number_series', n => n.document_type === 'pick_list').length === 1);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, stock and edit log agree', ic.issues === 0, ic); }
done();
