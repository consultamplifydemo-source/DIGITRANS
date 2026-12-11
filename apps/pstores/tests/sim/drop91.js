// Drop 9.1: warehouse locations (warehouse › area › rack › bin), put away, goods drawn from a store and its bins, moving stock
// within a branch and to another branch (in transit, counted in, shortage written off), stock adjustments with approval,
// the most to keep and the early warning. Figures worked by hand.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const store2 = addUser(dt, 'Lata Store', 'lata@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const prod = addUser(dt, 'Prakash Production', 'prakash@demo.in', ['PROD_SUP']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const waiting = t => ok(api('approvals.list', {}, t), 'appr');
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), Store.all('mdm.company')[0], ''); };
const bal = (item, loc) => Store.find('purchase.stock_balance', b => b.item_id === item.id && b.location_id === loc).reduce((s, b) => s + Number(b.on_hand), 0);
const val = (item, loc) => Store.find('purchase.stock_balance', b => b.item_id === item.id && b.location_id === loc).reduce((s, b) => s + Number(b.value), 0);
const jsum = (code, side) => { const led = Store.find('mdm.ledger', l => l.code === code)[0]; return Store.find('fin.journal_line', l => l.ledger_id === led.id).reduce((s, l) => s + Number(l[side] || 0), 0); };

// ================= 0. set-up: dictionary, seed, rights, tiles
check('dictionary dd-1.21: transfers and adjustments with their lines', ['purchase.stock_transfer', 'purchase.stock_transfer_line', 'purchase.inventory_adjustment', 'purchase.inventory_adjustment_line'].every(t => !!Config.table(t)));
check('locations carry code, what they are built for, temperature, humidity, capacity and status; items the most to keep',
  ['code', 'storage_class', 'temp_min_c', 'temp_max_c', 'rh_min_pct', 'rh_max_pct', 'capacity', 'capacity_uom', 'status'].every(c => Config.table('mdm.location').cols.some(x => x.n === c)) && Config.table('mdm.item').cols.some(x => x.n === 'max_stock'));
check('number series TRF and ADJ, ledger 4930 Stock found and gains, approval type stock_adjustment',
  ['stock_transfer', 'inventory_adjustment'].every(t => Store.find('mdm.number_series', n => n.document_type === t).length === 1) && Store.find('mdm.ledger', l => l.code === '4930').length === 1 &&
  Store.find('mdm.transaction_type', t => t.code === 'stock_adjustment' && t.kind === 'decision').length === 1);
check('settings start at the old behaviour: no early warning; every adjustment approved; e-way limit ₹50,000; another GSTIN refused',
  Config.setting(Store.all('mdm.company')[0].id, 'stock.early_warning_pct') === '0' && Config.setting(Store.all('mdm.company')[0].id, 'stock.adjust_approval_above') === '0' &&
  Config.setting(Store.all('mdm.company')[0].id, 'transfer.eway_limit') === '50000' && Config.setting(Store.all('mdm.company')[0].id, 'transfer.cross_gstin') === 'refuse');
check('tiles: the store manager sets up locations and adjusts; the storekeeper moves stock and adjusts, not locations',
  ['locations', 'transfers', 'adjustments'].every(a => tiles(smgr).includes(a)) && tiles(store).includes('transfers') && tiles(store).includes('adjustments') && !tiles(store).includes('locations'), [tiles(smgr), tiles(store)]);
check('no Put away tile while no store has bins', !tiles(store).includes('putaway'));
check('approving adjustments: the store manager, owner and GM; not the storekeeper or accountant',
  userOf(smgr).can('purchase.inventory_adjustment.approve') && userOf(owner).can('purchase.inventory_adjustment.approve') && !userOf(store).can('purchase.inventory_adjustment.approve') && !userOf(acct).can('purchase.inventory_adjustment.approve'));

// ================= 1. locations
const main = dtMainStore_(userOf(smgr));
let L = ok(api('locations.list', {}, smgr), 'list');
check('the seeded store is listed as the main store', L.places.some(p => p.id === main && p.main && p.depth === 0), L.places);
let r = api('locations.save', { name: 'Area A', kind: 'area', parent_id: main, storage_class: 'dry_ambient', temp_min_c: 30, temp_max_c: 20 }, smgr);
check('the highest temperature cannot be below the lowest', !r.ok && /temp_max_c/.test(err(r)), err(r));
r = api('locations.save', { name: 'Area A', kind: 'area', parent_id: main, capacity: 500 }, smgr);
check('a capacity needs its unit', !r.ok && /capacity_uom/.test(err(r)), err(r));
r = api('locations.save', { name: 'Area A', kind: 'area', parent_id: main }, store);
check('the storekeeper cannot add places', !r.ok, r);
const area = ok(api('locations.save', { name: 'Area A', code: 'A', kind: 'area', parent_id: main, storage_class: 'dry_ambient', temp_min_c: 15, temp_max_c: 30, rh_min_pct: 30, rh_max_pct: 65 }, smgr), 'area').saved;
const rack = ok(api('locations.save', { name: 'Rack 1', code: 'A-R1', kind: 'rack', parent_id: area }, smgr), 'rack').saved;
const b1 = ok(api('locations.save', { name: 'Bin 1', code: 'A-R1-B1', kind: 'bin', parent_id: rack, capacity: 100, capacity_uom: 'NOS' }, smgr), 'b1').saved;
const b2 = ok(api('locations.save', { name: 'Bin 2', code: 'A-R1-B2', kind: 'bin', parent_id: rack, capacity: 50, capacity_uom: 'NOS' }, smgr), 'b2').saved;
r = api('locations.save', { name: 'Bin 2', code: 'a-r1-b1', kind: 'bin', parent_id: rack }, smgr);
check('codes are unique in the company (any case)', !r.ok && /code/.test(err(r)), err(r));
r = api('locations.save', { name: 'Box', kind: 'bin', parent_id: b1 }, smgr);
check('nothing goes inside a bin', !r.ok && /smallest place/.test(err(r)), err(r));
r = api('locations.save', { id: area, version: Store.get('mdm.location', area).version, name: 'Area A', kind: 'area', parent_id: b1 }, smgr);
check('a place cannot go inside a place inside it', !r.ok && /itself/.test(err(r)), err(r));
const quar = ok(api('locations.save', { name: 'Quarantine bay', code: 'Q', kind: 'area', parent_id: main, storage_class: 'quarantine_hold' }, smgr), 'q').saved;
L = ok(api('locations.list', {}, smgr), 'list2');
const row = id => L.places.find(p => p.id === id);
check('the list is a tree: area under the store, rack under the area, bins under the rack (in code order)',
  row(area).depth === 1 && row(rack).depth === 2 && row(b1).depth === 3 && L.places.indexOf(row(b1)) < L.places.indexOf(row(b2)) && L.places.indexOf(row(area)) < L.places.indexOf(row(rack)));
check('the area keeps what it is built for and its range', row(area).storageClass === 'dry_ambient' && row(area).tempMin === 15 && row(area).rhMax === 65);
check('a quarantine bay is not usable stock', row(quar).usable === false && row(b1).usable === true);
check('the Put away tile shows once a store has places inside it', tiles(store).includes('putaway'));

// ================= 2. put away
const gst18 = ok(api('items.get', {}, dt), 'ig').taxes.find(t => t.rate === 18).id;
const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: gst18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
const bolt = mk({ name: 'Steel bolt M8', rate: 12 });
const nut = mk({ name: 'Nut M8', rate: 3 });
ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 10 }, dt), 'open bolt');
ok(api('items.opening', { id: nut.id, qty: 400, unit_cost: 2 }, dt), 'open nut');
check('opening stock goes into the main store', bal(bolt, main) === 100 && bal(nut, main) === 400);
let pa = ok(api('putaway.list', {}, store), 'pa');
const pMain = pa.places.find(p => p.id === main);
check('the main store lists its goods as waiting to be put away, with its bins (not the quarantine bay)', pMain && pMain.rows.length === 2 && pMain.bins.some(b => b.id === b1) && !pMain.bins.some(b => b.id === quar), pMain);
const sBolt = pMain.rows.find(x => x.itemId === bolt.id).suggest;
check('suggested bins: an empty bin with room first (100 bolts fit Bin 1, not Bin 2 of 50)', sBolt[0].id === b1 && !sBolt.some(s => s.id === b2), sBolt);
r = api('putaway.save', { from_location_id: main, lines: [{ item_id: bolt.id, to_location_id: quar, qty: 10 }] }, store);
check('put away only into the store\'s own usable bins', !r.ok, err(r));
r = api('putaway.save', { from_location_id: main, lines: [{ item_id: bolt.id, to_location_id: b1, qty: 101 }] }, store);
check('no more than is waiting', !r.ok && /only 100/.test(err(r)), err(r));
pa = ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: bolt.id, to_location_id: b1, qty: 60 }, { item_id: bolt.id, to_location_id: b2, qty: 40 }] }, store), 'put');
check('put away 60 into Bin 1 and 40 into Bin 2: the store keeps none, values follow at ₹10', bal(bolt, main) === 0 && bal(bolt, b1) === 60 && bal(bolt, b2) === 40 && val(bolt, b1) === 600 && val(bolt, b2) === 400);
const t1 = Store.find('purchase.stock_transfer', t => t.transfer_no === pa.result.no)[0];
check('a put-away is a posted transfer with its lines and stock movements out and in', t1.kind === 'putaway' && t1.status === 'posted' && Number(t1.total_value) === 1000 &&
  Store.find('purchase.stock_transfer_line', l => l.stock_transfer_id === t1.id).length === 2 && Store.find('purchase.stock_ledger', m => m.source_id === t1.id).length === 4);
check('the bolts no longer wait; the nuts still do', !pa.list.places.find(p => p.id === main).rows.some(x => x.itemId === bolt.id) && pa.list.places.find(p => p.id === main).rows.some(x => x.itemId === nut.id));
L = ok(api('locations.list', {}, smgr), 'list3');
check('occupancy: Bin 1 60 of 100 = 60 %, Bin 2 40 of 50 = 80 %', row(b1) && L.places.find(p => p.id === b1).occupancy === 60 && L.places.find(p => p.id === b2).occupancy === 80, L.places.find(p => p.id === b2));
r = api('locations.save', { id: b2, version: Store.get('mdm.location', b2).version, name: 'Bin 2', code: 'A-R1-B2', kind: 'bin', parent_id: rack, capacity: 50, capacity_uom: 'NOS', status: 'inactive' }, smgr);
check('a bin with stock cannot be stopped', !r.ok && /move it first/.test(err(r)), err(r));
const ls = ok(api('locations.stock', { id: main }, smgr), 'ls');
check('the store shows what is in it and in the places inside it', ls.rows.some(x => x.itemId === bolt.id && x.qty === 60 && /Bin 1/.test(x.place)) && ls.rows.some(x => x.itemId === nut.id && x.qty === 400 && x.place === Store.get('mdm.location', main).name), ls.rows);

// ================= 3. goods out of a store come from its bins too
const q = ok(api('requests.save', { source: 'production_store', reason: 'Batch 7', needed_by: '2026-12-01', lines: [{ item_id: bolt.id, qty: 70 }], submit: true }, prod), 'req').request;
const ip = ok(api('issues.pending', {}, store), 'ip').find(x => x.id === q.id);
check('the store gives what is in its bins: 100 free', ip && ip.lines[0].available === 100, ip);
ok(api('issues.create', { requestId: q.id, lines: [{ lineId: ip.lines[0].lineId, qty: 70 }] }, store), 'issue');
check('70 given: all 60 from Bin 1 (first by code), then 10 from Bin 2', bal(bolt, b1) === 0 && bal(bolt, b2) === 30 && bal(bolt, main) === 0);
check('consumption ₹700 posted from the stock in the bins', jsum('5300', 'debit') === 700, jsum('5300', 'debit'));
// goods in the quarantine bay are never given
Tx.run('t', userOf(smgr), tx => Stock.move(tx, userOf(smgr), [{ movement_type: 'adjustment', date: new Date(), item_id: bolt.id, location_id: quar, qty_in: 25, unit_cost: 10, source_table: 'test', source_id: 'q' }]));
check('stock in the quarantine bay does not count as free in the store', Tx.run('t', userOf(smgr), tx => Stock.available(tx, bolt.id, main)) === 30);
r = Tx.run.bind(null, 't', userOf(smgr), tx => Stock.move(tx, userOf(smgr), [{ movement_type: 'issue_internal', date: new Date(), item_id: bolt.id, location_id: main, qty_out: 40, source_table: 'test', source_id: 'x' }]));
let refused = ''; try { r(); } catch (e) { refused = String(e.errors && e.errors[0] && e.errors[0].message || e.message); }
check('…and taking 40 when 30 are usable is refused, naming what is there', /30 left here and in the places inside/.test(refused), refused);
// reservations and landed cost spread over the bins
const reserved = Tx.run('t', userOf(smgr), tx => Stock.reserve(tx, bolt.id, main, 50));
check('a reservation in the store takes what is free in its bins: 30 of 50', reserved === 30, reserved);
Tx.run('t', userOf(smgr), tx => Stock.reserve(tx, bolt.id, main, -30));
ok(api('items.opening', { id: mk({ name: 'Washer', rate: 1 }).id, qty: 10, unit_cost: 1 }, dt), 'w');
Tx.run('t', userOf(smgr), tx => Stock.revalue(tx, userOf(smgr), { item_id: bolt.id, location_id: main, value: 60, date: new Date(), source_table: 'test', source_id: 'lc' }));
check('freight added to goods put away goes to the bins that hold them (Bin 2 holds all 30: ₹300 + ₹60)', val(bolt, b2) === 360 && val(bolt, main) === 0, [val(bolt, b2), val(bolt, main)]);

// ================= 4. moving stock within the branch
const yard = ok(api('locations.save', { name: 'Yard store', code: 'Y', kind: 'store' }, smgr), 'yard').saved;
let tl = ok(api('transfers.list', {}, store), 'tl');
check('the places to move between list the stores, areas and bins', tl.places.some(p => p.id === yard) && tl.places.some(p => p.id === b2));
const at = ok(api('transfers.stockAt', { locId: main }, store), 'at').rows;
check('free stock in the main store, from its bins: bolts 30 at ₹12 average (360/30), nuts 400', at.find(x => x.itemId === bolt.id).qty === 30 && at.find(x => x.itemId === bolt.id).avg === 12 && at.find(x => x.itemId === nut.id).qty === 400, at);
r = api('transfers.save', { kind: 'in_branch', from_location_id: main, to_location_id: b1, lines: [{ item_id: nut.id, qty: 10 }] }, store);
check('moving into a bin inside the same store is a put-away, not a transfer', !r.ok && /Put away/.test(err(r)), err(r));
r = api('transfers.save', { kind: 'in_branch', from_location_id: main, to_location_id: yard, lines: [{ item_id: bolt.id, qty: 31 }] }, store);
check('no more than is free', !r.ok && /only 30/.test(err(r)), err(r));
let tv = ok(api('transfers.save', { kind: 'in_branch', from_location_id: main, to_location_id: yard, reason: 'Yard work', lines: [{ item_id: bolt.id, qty: 10 }, { item_id: nut.id, qty: 100 }] }, store), 'move');
check('within the branch the goods move at once at their cost: 10 bolts ₹120, 100 nuts ₹200', tv.status === 'posted' && tv.value === 320 && bal(bolt, yard) === 10 && bal(nut, yard) === 100 && bal(bolt, b2) === 20 && bal(nut, main) === 300, tv);
check('no journal for a move inside the company', !Store.find('fin.journal_entry', j => j.source_id === tv.id).length);

// ================= 5. to another branch: in transit, counted in, short
const brs = ok(api('branches.list', {}, sup), 'brs').branches;
const home = brs[0];
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const br2 = ok(api('branches.save', { name: 'Coimbatore depot', branch_type: 'warehouse', gstin: '33AAACD1234E1Z5', address_line1: 'SIDCO', city: 'Coimbatore', state_code: '33', pin_code: '641021' }, sup), 'br').branches.find(b => b.name === 'Coimbatore depot');
const depot = ok(api('locations.save', { name: 'Depot store', code: 'CBE', kind: 'store', branch_id: br2.id }, smgr), 'depot').saved;
check('a place can be set up in another branch', Store.get('mdm.location', depot).branch_id === br2.id);
r = api('transfers.save', { kind: 'in_branch', from_location_id: yard, to_location_id: depot, lines: [{ item_id: nut.id, qty: 10 }] }, store);
check('a place in another branch needs To another branch', !r.ok && /another branch/.test(err(r)), err(r));
setS('transfer.eway_limit', '100');
r = api('transfers.save', { kind: 'to_branch', from_location_id: yard, to_location_id: depot, lines: [{ item_id: nut.id, qty: 60 }] }, store);
check('goods worth ₹120 above an e-way limit of ₹100 need the e-way bill number', !r.ok && /e-way bill/.test(err(r)), err(r));
check('…and nothing moved', bal(nut, yard) === 100 && !Store.find('purchase.stock_transfer', t => t.kind === 'to_branch').length);
tv = ok(api('transfers.save', { kind: 'to_branch', from_location_id: yard, to_location_id: depot, vehicle_no: 'kl07ab1234', eway_bill_no: 'EWB 1234 5678 9012', lines: [{ item_id: nut.id, qty: 60 }, { item_id: bolt.id, qty: 5 }] }, store), 'send');
const tr = Store.get('purchase.stock_transfer', tv.id), transit = tr.transit_location_id;
check('sent: on the way, ₹180 (60 nuts ₹120 + 5 bolts ₹60), in goods in transit for the depot', tv.status === 'in_transit' && tv.value === 180 && bal(nut, transit) === 60 && bal(bolt, transit) === 5 && bal(nut, yard) === 40, tv);
check('goods in transit are a place of the receiving branch and are not usable stock', Store.get('mdm.location', transit).branch_id === br2.id && Store.get('mdm.location', transit).location_type === 'transit' && !dtUsableLoc_(transit));
check('the challan carries the vehicle (in capitals), the e-way bill, HSN and both branches', tv.vehicle === 'KL07AB1234' && tv.eway === 'EWB 1234 5678 9012' && tv.lines[0].hsn === '7318' && tv.toBranch2.name === 'Coimbatore depot', tv);
check('receivers are told', notes(store2, /goods on the way from/).length === 1 && !notes(store, /goods on the way from/).length);
r = api('transfers.receive', { id: tv.id, lines: tv.lines.map(l => ({ lineId: l.id, received_qty: l.qty })) }, store);
check('the sender cannot count the goods in', !r.ok && /other than the sender/.test(err(r)), err(r));
const inc = ok(api('transfers.list', {}, store2), 'inc').incoming;
check('the other storekeeper sees them on the way', inc.some(x => x.id === tv.id));
const g2 = ok(api('transfers.get', { id: tv.id }, store2), 'g');
r = api('transfers.receive', { id: tv.id, lines: g2.lines.map(l => ({ lineId: l.id, received_qty: l.itemId === nut.id ? 57 : 5 })) }, store2);
check('a short line needs a reason', !r.ok && /reason/.test(err(r)), err(r));
r = api('transfers.receive', { id: tv.id, lines: g2.lines.map(l => ({ lineId: l.id, received_qty: l.itemId === nut.id ? 61 : 5 })) }, store2);
check('no more than was sent', !r.ok && /More than was sent/.test(err(r)), err(r));
const rec = ok(api('transfers.receive', { id: tv.id, version: g2.version, lines: g2.lines.map(l => ({ lineId: l.id, received_qty: l.itemId === nut.id ? 57 : 5, short_reason: l.itemId === nut.id ? 'Bag torn' : '' })) }, store2), 'rec');
check('counted in short: 57 nuts and 5 bolts in the depot, transit empty', rec.status === 'received_short' && bal(nut, depot) === 57 && bal(bolt, depot) === 5 && bal(nut, transit) === 0 && bal(bolt, transit) === 0);
check('3 nuts short at ₹2 = ₹6 written off: Dr Stock written off, Cr Stock', rec.short === 6 && jsum('5220', 'debit') === 6, [rec.short, jsum('5220', 'debit')]);
check('the sender is told it arrived short', notes(store, /arrived short: Nut M8 3/).length === 1);
// another GSTIN
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
r = api('transfers.save', { kind: 'to_branch', from_location_id: yard, to_location_id: depot, eway_bill_no: 'E1', lines: [{ item_id: nut.id, qty: 10 }] }, store);
check('to a branch with another GSTIN is refused (a taxable supply)', !r.ok && /msg.cross_gstin/.test(err(r)), err(r));
setS('transfer.cross_gstin', 'allow');
tv = ok(api('transfers.save', { kind: 'to_branch', from_location_id: yard, to_location_id: depot, eway_bill_no: 'E1', lines: [{ item_id: nut.id, qty: 10 }] }, store), 'cross');
check('…or allowed and flagged', tv.crossGstin === true && tv.status === 'in_transit');
r = api('transfers.cancel', { id: tv.id, version: tv.version }, store);
check('calling goods back needs a reason', !r.ok, err(r));
tv = ok(api('transfers.cancel', { id: tv.id, version: tv.version, reason: 'Wrong depot' }, store), 'cancel');
check('called back: the goods are back in the yard', tv.status === 'cancelled' && bal(nut, yard) === 40 && bal(nut, transit) === 0);

// ================= 6. stock adjustments
let A = ok(api('adjust.list', {}, store), 'al');
check('adjustment reasons: goods out (damaged, expired…) and goods in (found…)', A.outReasons.includes('damaged') && A.inReasons.includes('found') && !A.outReasons.includes('found'));
r = api('adjust.save', { note: '', lines: [{ item_id: nut.id, location_id: main, direction: 'out', qty: 5, reason: 'damaged' }] }, store);
check('say what happened', !r.ok && /note/.test(err(r)), err(r));
r = api('adjust.save', { note: 'Rats', lines: [{ item_id: nut.id, location_id: main, direction: 'out', qty: 5, reason: 'found' }] }, store);
check('the reason must fit the direction', !r.ok, err(r));
r = api('adjust.save', { note: 'Rats', lines: [{ item_id: nut.id, location_id: main, direction: 'out', qty: 301, reason: 'damaged' }] }, store);
check('no more than is free', !r.ok && /only 300/.test(err(r)), err(r));
let a1 = ok(api('adjust.save', { note: 'Rats got into the nuts', evidence_ref: 'Photo 12', lines: [{ item_id: nut.id, location_id: main, direction: 'out', qty: 20, reason: 'damaged' }] }, store), 'a1');
check('with the limit at 0, every adjustment waits for approval; nothing moved yet', a1.status === 'pending' && bal(nut, main) === 300 && a1.waitingFor.length > 0, a1);
const wS = waiting(smgr).filter(x => x.kind === 'stock_adjustment');
check('it waits in Approvals for the store manager (not the storekeeper who asked)', wS.length === 1 && wS[0].order.no === a1.no && /Rats/.test(wS[0].order.customer) && wS[0].order.total === 40 && !waiting(store).some(x => x.kind === 'stock_adjustment'), wS);
ok(api('approvals.decide', { stepId: wS[0].stepId, version: wS[0].version, decision: 'approve', comment: 'Seen' }, smgr), 'approve');
a1 = ok(api('adjust.get', { id: a1.id }, store), 'a1g');
check('approved: 20 nuts out at ₹2 = ₹40 lost; Dr Stock written off ₹40', a1.status === 'posted' && a1.loss === 40 && bal(nut, main) === 280 && jsum('5220', 'debit') === 46 && a1.decidedBy === 'Suresh Stores', a1);
check('the storekeeper is told', notes(store, /Stock adjustment .*approve/).length === 1);
setS('stock.adjust_approval_above', '1000');
const a2 = ok(api('adjust.save', { note: 'Found behind the rack', lines: [{ item_id: bolt.id, location_id: b2, direction: 'in', qty: 4, reason: 'found', unit_cost: '' }, { item_id: nut.id, location_id: yard, direction: 'out', qty: 5, reason: 'spillage' }] }, store), 'a2');
check('within the limit it posts at once: 4 bolts found in Bin 2 at its average ₹12 = ₹48 gained; 5 nuts out ₹10 lost', a2.status === 'posted' && a2.gain === 48 && a2.loss === 10 && bal(bolt, b2) === 24 && bal(nut, yard) === 35, a2);
check('gains: Dr Stock / Cr Stock found and gains ₹48', jsum('4930', 'credit') === 48);
const a3 = ok(api('adjust.save', { note: 'Big write-off', lines: [{ item_id: nut.id, location_id: main, direction: 'out', qty: 280, reason: 'write_off' }, { item_id: bolt.id, location_id: yard, direction: 'out', qty: 5, reason: 'write_off' }] }, store), 'a3');
check('₹560 + ₹60 = ₹620 is within the ₹1,000 limit: posted at once', a3.status === 'posted' && a3.loss === 620 && bal(nut, main) === 0 && bal(bolt, yard) === 0, a3);
setS('stock.adjust_approval_above', '10');
const a4 = ok(api('adjust.save', { note: 'Expired glue', lines: [{ item_id: bolt.id, location_id: b2, direction: 'out', qty: 2, reason: 'expired' }] }, store), 'a4');
r = api('adjust.cancel', { id: a4.id, version: a4.version, reason: 'Counted again' }, store2);
check('only the person who asked (or an approver) withdraws it', !r.ok, err(r));
ok(api('adjust.cancel', { id: a4.id, version: a4.version, reason: 'Counted again' }, store), 'withdraw');
check('withdrawn: cancelled and no longer waiting', Store.get('purchase.inventory_adjustment', a4.id).status === 'cancelled' && !waiting(smgr).some(x => x.order && x.order.no === a4.no));
const a5 = ok(api('adjust.save', { note: 'Broken', lines: [{ item_id: bolt.id, location_id: b2, direction: 'out', qty: 2, reason: 'damaged' }] }, store), 'a5');
const w5 = waiting(owner).find(x => x.order && x.order.no === a5.no);
ok(api('approvals.decide', { stepId: w5.stepId, version: w5.version, decision: 'reject', comment: 'Show me the bolts' }, owner), 'reject');
check('turned down: nothing moves', Store.get('purchase.inventory_adjustment', a5.id).status === 'rejected' && bal(bolt, b2) === 24);

// ================= 7. most to keep and early warning
r = api('items.save', { name: 'Ink', base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: gst18, rate: 50, reorder_level: 50, max_stock: 40 }, dt);
check('the most to keep must be above the reorder level', !r.ok && /max_stock/.test(err(r)), err(r));
const glue = mk({ name: 'Glue', rate: 50, reorder_level: 50, reorder_qty: 100, max_stock: 120 });
ok(api('items.opening', { id: glue.id, qty: 70, unit_cost: 5 }, dt), 'g');
setS('stock.early_warning_pct', '120');
const use = (item, qty) => Tx.run('use', userOf(smgr), tx => Stock.move(tx, userOf(smgr), [{ movement_type: 'issue_internal', date: new Date(), item_id: item.id, location_id: main, qty_out: qty, source_table: 'test', source_id: 'x' }]));
use(glue, 5);
check('65 left: above the early warning (120 % of 50 = 60), no notice', !notes(pexec, /Nearing the reorder level: Glue/).length);
use(glue, 6);
check('59 left: below 60, the store and Purchase are told it is nearing the reorder level', notes(pexec, /Nearing the reorder level: Glue is down to 59/).length === 1 && notes(store, /Nearing the reorder level: Glue/).length === 1);
let sa = ok(api('stock.alerts', {}, pexec), 'sa').rows.find(x => x.id === glue.id);
check('stock alerts list it as nearing, suggesting 100 but no more than 120 − 59 = 61', sa && sa.level === 'warning' && sa.suggest === 61, sa);
use(glue, 10);
check('49 left: the reorder level notice as before', notes(pexec, /Reorder level: Glue is down to 49/).length === 1);
Tx.run('in', userOf(smgr), tx => Stock.move(tx, userOf(smgr), [{ movement_type: 'receipt', date: new Date(), item_id: glue.id, location_id: main, qty_in: 80, unit_cost: 5, source_table: 'test', source_id: 'y' }]));
check('129 after a receipt: over the most to keep (120), the store and Purchase are told', notes(pexec, /Over-stock: Glue is now 129/).length === 1);
sa = ok(api('stock.alerts', {}, pexec), 'sa2').rows.find(x => x.id === glue.id);
check('stock alerts show it as over, suggesting nothing', sa && sa.level === 'over' && sa.suggest === 0, sa);
check('the item form keeps the most to keep', ok(api('items.get', { id: glue.id }, dt), 'ig').item.max_stock == 120);

// ================= 8. the books still agree
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, stock and edit log agree', ic.issues === 0, ic); }
check('stock ledger = stock balance for every item and place', Store.all('purchase.stock_balance').every(b => Math.abs(Store.find('purchase.stock_ledger', m => m.item_id === b.item_id && m.location_id === b.location_id && (m.lot_id || '') === (b.lot_id || '')).reduce((s, m) => s + Number(m.qty_in) - Number(m.qty_out), 0) - Number(b.on_hand)) < 1e-6));
done();
