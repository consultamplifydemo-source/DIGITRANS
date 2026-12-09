// Drop 9.2: batches and expiry. Items kept by batch (with expiry), batches made on opening stock, receipts and goods found;
// earliest expiry first (or a chosen batch with a reason; strict mode); hold, release, quarantine on receipt, retest; a customer's
// least shelf life left; batches kept through transfers and put-away; write-off of an expired batch; the nightly job; recall
// with the customers who got the batch; the trace. Figures worked by hand.
const { check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const prod = addUser(dt, 'Prakash Production', 'prakash@demo.in', ['PROD_SUP']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const co = () => Store.all('mdm.company')[0];
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), co(), ''); };
const sysU = () => Jobs.sysUser();   // fresh: it carries the modules switched on now
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
const lotOf = (item, no) => Store.find('purchase.stock_lot', l => l.item_id === item.id && l.lot_no === no)[0];
const lq = (lot, loc) => Store.find('purchase.stock_balance', b => b.lot_id === lot.id && (!loc || b.location_id === loc)).reduce((s, b) => s + Number(b.on_hand), 0);
const lv = (lot, loc) => Math.round(Store.find('purchase.stock_balance', b => b.lot_id === lot.id && (!loc || b.location_id === loc)).reduce((s, b) => s + Number(b.value), 0) * 100) / 100;
const jsum = (code, side) => { const led = Store.find('mdm.ledger', l => l.code === code)[0]; return Math.round(Store.find('fin.journal_line', l => l.ledger_id === led.id).reduce((s, l) => s + Number(l[side] || 0), 0) * 100) / 100; };
const avail = (item, loc) => Tx.run('t', userOf(smgr), tx => Stock.available(tx, item.id, loc));
let r;

// ================= 0. set-up
check('dictionary dd-1.22: recall tables; batch columns on lots, items, customers, receipts, adjustments, returns and movements',
  !!Config.table('purchase.batch_recall') && !!Config.table('purchase.batch_recall_line') &&
  ['received_on', 'retest_date', 'coa_ref', 'status_reason', 'status_by', 'expiry_warned_on'].every(c => Config.table('purchase.stock_lot').cols.some(x => x.n === c)) &&
  ['retest_interval_days', 'pick_rule'].every(c => Config.table('mdm.item').cols.some(x => x.n === c)) && Config.table('mdm.customer').cols.some(x => x.n === 'min_shelf_life_pct') &&
  ['mfg_date', 'lot_id'].every(c => Config.table('purchase.grn_line').cols.some(x => x.n === c)) && Config.table('purchase.stock_ledger').cols.some(x => x.n === 'pick_reason') &&
  ['lot_id', 'batch_no'].every(c => Config.table('purchase.inventory_adjustment_line').cols.some(x => x.n === c)) && Config.table('sales.credit_note_line').cols.some(x => x.n === 'lot_id'));
check('number series RCL and the batch settings, starting at the old behaviour (not strict, no quarantine, warn 30 days ahead)',
  Store.find('mdm.number_series', n => n.document_type === 'batch_recall').length === 1 && Config.setting(co().id, 'batch.fefo_strict') === 'no' &&
  Config.setting(co().id, 'batch.quarantine_on_receipt') === 'no' && Config.setting(co().id, 'batch.expiry_warn_days') === '30');
check('rights: the store manager releases, recalls and overrides; production releases; the storekeeper holds but does not release',
  ['purchase.stock_lot.release', 'purchase.stock_lot.recall', 'purchase.stock_lot.override'].every(x => userOf(smgr).can(x)) && userOf(prod).can('purchase.stock_lot.release') &&
  userOf(store).can('purchase.stock_lot.edit') && !userOf(store).can('purchase.stock_lot.release') && !userOf(store).can('purchase.stock_lot.recall') && userOf(owner).can('purchase.stock_lot.recall'));
check('no Batches tile while no item is kept by batch', !tiles(store).includes('batches'));

// ================= 1. items kept by batch; opening stock by batch
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g5 = taxes.find(t => t.rate === 5).id;
const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'KGS', hsn_sac: '0402', kind: 'goods', tax_code_id: g5 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
const early = mk({ name: 'Skimmed milk powder', rate: 280, tracking: 'batch_expiry', shelf_life_days: 365 });
check('with Batch & expiry (EXP) off, an item asked to keep expiry is kept by batch only', early.tracking === 'batch', early.tracking);
ok(api('modules.apply', { changes: [{ code: 'EXP', on: true }] }, dt), 'EXP on');
const mp = mk({ name: 'Milk powder', rate: 300, tracking: 'batch_expiry', shelf_life_days: 365 });
const ig = ok(api('items.get', { id: mp.id }, dt), 'ig').item;
check('the item keeps how it is tracked and its shelf life', mp.tracking === 'batch_expiry' && Number(mp.shelf_life_days) === 365 && ig.tracking === 'batch_expiry' && Number(ig.shelf_life_days) === 365);
check('the Batches tile shows once an item is kept by batch', tiles(store).includes('batches') && tiles(smgr).includes('batches'));
r = api('items.opening', { id: mp.id, qty: 100, unit_cost: 200 }, dt);
check('opening stock of a batch item needs its batch', !r.ok && /enter the batch number/.test(err(r)), err(r));
r = api('items.opening', { id: mp.id, qty: 100, unit_cost: 200, batches: [{ batch_no: 'X', expiry_date: day(-1), qty: 100 }] }, dt);
check('a batch already past its expiry is refused', !r.ok && /already expired/.test(err(r)), err(r));
r = api('items.opening', { id: mp.id, qty: 100, unit_cost: 200, batches: [{ batch_no: 'A-1', mfg_date: day(-295), expiry_date: day(70), qty: 40 }, { batch_no: 'B-2', expiry_date: day(40), qty: 50 }] }, dt);
check('the batches must add up to the quantity', !r.ok && /add up to 90/.test(err(r)), err(r));
ok(api('items.opening', { id: mp.id, qty: 100, unit_cost: 200, batches: [{ batch_no: 'a-1', mfg_date: day(-295), expiry_date: day(70), qty: 40 }, { batch_no: 'B-2', expiry_date: day(40), qty: 60 }] }, dt), 'opening');
const main = dtMainStore_(userOf(smgr)), A = lotOf(mp, 'A-1'), B = lotOf(mp, 'B-2');
check('opening made batch A-1 (40, numbers kept in capitals) and B-2 (60) at ₹200', A && B && lq(A) === 40 && lq(B) === 60 && lv(A) === 8000 && lv(B) === 12000);
check('shelf life left: A-1 70 of 365 days = 19.2 %; B-2 (no made-on date) 40 of the item\'s 365 = 11 %',
  Stock.lotLife(A, mp, dtDay_()) === 19.2 && Stock.lotLife(B, mp, dtDay_()) === 11, [Stock.lotLife(A, mp, dtDay_()), Stock.lotLife(B, mp, dtDay_())]);

// ================= 2. receiving with batches
const vendor = ok(api('parties.save', party({ name: 'Amul Distributors', gstin: '32AAACA1234F1Z1', phone: '9847000001', customer: false, vendor: true }), pexec), 'vendor').party;
ok(api('parties.verify', { id: vendor.id, version: Store.get('mdm.party', vendor.id).version }, accMgr), 'verify');
const buy = (item, qty, rate) => { const o = approvedPo(ok(api('po.save', { vendorPartyId: vendor.id, lines: [{ item_id: item.id, qty, rate }], submit: true }, pexec), 'po').order, pexec); if (o.status !== 'approved') throw new Error('po ' + o.status); return o; };
const po = buy(mp, 50, 210);
r = api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 30 }] }, store);
check('receiving a batch item needs the batch number', !r.ok && /enter the batch number/.test(err(r)), err(r));
r = api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 30, batch_no: 'C-77' }] }, store);
check('…and its expiry (or the made-on date)', !r.ok && /expiry/.test(err(r)), err(r));
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 30, batch_no: 'c-77', mfg_date: day(-10), coa_ref: 'COA-551' }] }, store), 'grn1');
const C = lotOf(mp, 'C-77');
check('the receipt made batch C-77: expiry worked out from the made-on date + 365 days, the vendor, the receipt and the CoA kept',
  C && dtYmd_(C.expiry_date) === day(355) && dtYmd_(C.mfg_date) === day(-10) && C.vendor_party_id === vendor.id && !!C.goods_receipt_id && C.coa_ref === 'COA-551' && C.status === 'available' && dtYmd_(C.received_on) === day(0), C);
check('the receipt line points at the batch', Store.find('purchase.grn_line', g => g.lot_id === C.id).length === 1);
r = api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 20, batch_no: 'C-77', expiry_date: day(300) }] }, store);
check('the same batch with another expiry is refused', !r.ok && /already kept with expiry/.test(err(r)), err(r));
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 20, batch_no: 'C-77' }] }, store), 'grn2');
check('a second receipt of C-77 adds to the same batch: 50 at ₹210 = ₹10,500', lq(C) === 50 && lv(C) === 10500 && Store.find('purchase.stock_lot', l => l.item_id === mp.id).length === 3);

// ================= 3. earliest expiry first; another batch with a reason; strict
const ask = qty => ok(api('requests.save', { source: 'production_store', reason: 'Mix ' + qty, needed_by: day(5), lines: [{ item_id: mp.id, qty }], submit: true }, prod), 'req').request;
let q1 = ask(70), ip = ok(api('issues.pending', {}, store), 'ip').find(x => x.id === q1.id);
check('the store sees the line as a batch item with 150 free', ip && ip.lines[0].batch === true && ip.lines[0].available === 150, ip && ip.lines[0]);
const pick = ok(api('batches.pick', { itemId: mp.id, locationId: main, qty: 70 }, store), 'pick');
check('the suggested split: B-2 60 (expires first), then A-1 10; earliest expiry first', pick.rule === 'fefo' && pick.lots.map(l => l.no).join() === 'B-2,A-1,C-77' &&
  pick.plan.length === 2 && pick.plan[0].lot_id === B.id && pick.plan[0].qty === 60 && pick.plan[1].lot_id === A.id && pick.plan[1].qty === 10, pick);
ok(api('issues.create', { requestId: q1.id, lines: [{ lineId: ip.lines[0].lineId, qty: 70 }] }, store), 'issue1');
check('70 given: all 60 of B-2 and 10 of A-1; C-77 untouched', lq(B) === 0 && lq(A) === 30 && lq(C) === 50);
check('consumption ₹14,000 at the batches\' own cost', jsum('5300', 'debit') === 14000, jsum('5300', 'debit'));
check('each batch has its own movement', Store.find('purchase.stock_ledger', m => m.source_id === q1.id && m.lot_id === B.id && Number(m.qty_out) === 60).length === 1 &&
  Store.find('purchase.stock_ledger', m => m.source_id === q1.id && m.lot_id === A.id && Number(m.qty_out) === 10).length === 1);
let q2 = ask(20); ip = ok(api('issues.pending', {}, store), 'ip2').find(x => x.id === q2.id);
r = api('issues.create', { requestId: q2.id, lines: [{ lineId: ip.lines[0].lineId, qty: 20, lots: [{ lot_id: C.id, qty: 20 }] }] }, store);
check('taking C-77 when A-1 is due first needs a reason', !r.ok && /say why/.test(err(r)), err(r));
r = api('issues.create', { requestId: q2.id, lines: [{ lineId: ip.lines[0].lineId, qty: 20, lots: [{ lot_id: C.id, qty: 15 }] }] }, store);
check('the batches chosen must add up to what is given', !r.ok && /add up to 15, not 20/.test(err(r)), err(r));
ok(api('issues.create', { requestId: q2.id, lines: [{ lineId: ip.lines[0].lineId, qty: 20, lots: [{ lot_id: C.id, qty: 20 }], pick_reason: 'Lab asked for the fresh batch' }] }, store), 'issue2');
const mv2 = Store.find('purchase.stock_ledger', m => m.source_id === q2.id)[0];
check('C-77 given with the reason kept on the movement; ₹4,200 more consumption', lq(C) === 30 && lq(A) === 30 && mv2.lot_id === C.id && mv2.pick_reason === 'Lab asked for the fresh batch' && jsum('5300', 'debit') === 18200);
setS('batch.fefo_strict', 'yes');
let q3 = ask(5); ip = ok(api('issues.pending', {}, store), 'ip3').find(x => x.id === q3.id);
r = api('issues.create', { requestId: q3.id, lines: [{ lineId: ip.lines[0].lineId, qty: 5, lots: [{ lot_id: C.id, qty: 5 }], pick_reason: 'Fresh' }] }, store);
check('strict: the storekeeper may not take another batch', !r.ok && /only the store manager/.test(err(r)), err(r));
ok(api('issues.create', { requestId: q3.id, lines: [{ lineId: ip.lines[0].lineId, qty: 5, lots: [{ lot_id: C.id, qty: 5 }], pick_reason: 'Fresh for the sample' }] }, smgr), 'issue3');
check('…the store manager may (C-77 25 left)', lq(C) === 25);
setS('batch.fefo_strict', 'no');

// ================= 4. hold, release, quarantine on receipt
let bv = ok(api('batches.status', { id: A.id, to: 'on_hold', reason: 'Lumps found in two bags', version: Store.get('purchase.stock_lot', A.id).version }, store), 'hold');
check('the storekeeper holds A-1; held stock is not free (25 of C-77 left free)', bv.status === 'on_hold' && avail(mp, main) === 25, [bv.status, avail(mp, main)]);
r = api('batches.status', { id: A.id, to: 'available', reason: 'ok', version: Store.get('purchase.stock_lot', A.id).version }, store);
check('the storekeeper cannot release', !r.ok);
r = api('batches.status', { id: A.id, to: 'available', version: Store.get('purchase.stock_lot', A.id).version }, smgr);
check('a release needs a reason', !r.ok && /reason/.test(err(r)), err(r));
bv = ok(api('batches.status', { id: A.id, to: 'available', reason: 'Sieved; lab passed it', version: Store.get('purchase.stock_lot', A.id).version }, smgr), 'release');
check('the store manager releases it (someone other than the person who held it)', bv.status === 'available' && avail(mp, main) === 55);
ok(api('batches.status', { id: C.id, to: 'on_hold', reason: 'Check the seal', version: Store.get('purchase.stock_lot', C.id).version }, smgr), 'hold C');
r = api('batches.status', { id: C.id, to: 'available', reason: 'Seal fine', version: Store.get('purchase.stock_lot', C.id).version }, smgr);
check('whoever held a batch does not release it', !r.ok && /someone else/.test(err(r)), err(r));
ok(api('batches.status', { id: C.id, to: 'available', reason: 'Seal fine', version: Store.get('purchase.stock_lot', C.id).version }, prod), 'prod releases');
setS('batch.quarantine_on_receipt', 'yes');
const po2 = buy(mp, 10, 220);
ok(api('grn.create', { poId: po2.id, lines: [{ poLineId: po2.lines[0].id, qty: 10, batch_no: 'D-1', mfg_date: day(-5) }] }, store), 'grn3');
const D = lotOf(mp, 'D-1');
check('with quarantine on receipt, the new batch D-1 waits; it is not free', D.status === 'quarantine' && avail(mp, main) === 55 && lq(D) === 10);
check('the people who release are told', notes(prod, /D-1 of Milk powder is in quarantine/).length === 1 && notes(smgr, /D-1/).length === 1);
ok(api('batches.status', { id: D.id, to: 'available', reason: 'CoA checked', version: Store.get('purchase.stock_lot', D.id).version }, prod), 'release D');
check('released, D-1 is free: 65', avail(mp, main) === 65);
setS('batch.quarantine_on_receipt', 'no');

// ================= 5. deliveries: earliest expiry first, and the customer's least shelf life left
const terms = ok(api('parties.get', {}, accMgr), 'lk').terms, t30 = terms.find(t => t.name === '30 days').id;
const mkCust = (name, phone, gstin) => { const x = ok(api('parties.save', party({ name, phone, gstin }), sales), 'cust').party; ok(editParty(accMgr, x.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit'); return x; };
const fresh = mkCust('Fresh Foods', '9847011111', '32ABCDE1234F1Z5'), corner = mkCust('Corner Shop', '9847022222', '');
r = editParty(sales, fresh.id, b => { b.customer.min_shelf_life_pct = 120; });
check('the least shelf life left is a % up to 100', !r.ok && /0 to 100/.test(err(r)), err(r));
ok(editParty(sales, fresh.id, b => { b.customer.min_shelf_life_pct = 80; }), 'min life');
const custId = p => Store.find('mdm.customer', c => c.party_id === p.id)[0].id;
check('the customer keeps 80 %', Number(Store.get('mdm.customer', custId(fresh)).min_shelf_life_pct) === 80);
const order = (p, qty) => { const o = ok(api('orders.save', { customerId: custId(p), lines: [{ item_id: mp.id, qty }] }, sales), 'order').order; ok(api('orders.confirm', { id: o.id }, sales), 'confirm'); return ok(api('deliveries.pending', {}, store), 'dp').find(x => x.id === o.id); };
let dp = order(fresh, 8);
check('the delivery list carries the customer\'s 80 % and marks the line as a batch item', dp.minLife === 80 && dp.lines[0].batch === true, dp);
r = api('deliveries.create', { orderId: dp.id, lines: [{ soLineId: dp.lines[0].soLineId, qty: 8, lots: [{ lot_id: A.id, qty: 8 }], pick_reason: 'Oldest' }] }, store);
check('A-1 (19.2 % life left) cannot go to a customer who needs 80 %', !r.ok && /less than 80 %/.test(err(r)), err(r));
const pf = ok(api('batches.pick', { itemId: mp.id, locationId: main, qty: 8, customerId: custId(fresh) }, store), 'pf');
check('for this customer the split skips A-1: C-77 8', pf.minLife === 80 && pf.plan.length === 1 && pf.plan[0].lot_id === C.id, pf.plan);
let dv = ok(api('deliveries.create', { orderId: dp.id, lines: [{ soLineId: dp.lines[0].soLineId, qty: 8 }] }, store), 'deliver fresh');
const dl1 = Store.find('sales.delivery_line', l => l.delivery_id === dv.id);
check('delivered 8 of C-77 (expires before D-1): the delivery line names the batch; cost 8 × ₹210 = ₹1,680',
  dl1.length === 1 && dl1[0].lot_id === C.id && Number(dl1[0].qty) === 8 && lq(C) === 17 && Number(Store.get('purchase.stock_ledger', dl1[0].stock_ledger_id).value) === -1680, dl1);
dp = order(corner, 10);
dv = ok(api('deliveries.create', { orderId: dp.id, lines: [{ soLineId: dp.lines[0].soLineId, qty: 10 }] }, store), 'deliver corner');
check('a customer with no minimum gets the earliest expiry: 10 of A-1', Store.find('sales.delivery_line', l => l.delivery_id === dv.id)[0].lot_id === A.id && lq(A) === 20);

// ================= 6. moving stock keeps the batch
const cold = ok(api('locations.save', { name: 'Cold room', code: 'CR', kind: 'store' }, smgr), 'cold').saved;
let tr = ok(api('transfers.save', { kind: 'in_branch', from_location_id: main, to_location_id: cold, lines: [{ item_id: mp.id, qty: 5 }] }, store), 'tr1');
check('moving 5 without naming a batch takes the earliest expiry (A-1) and it arrives as A-1 at the same cost', lq(A, cold) === 5 && lv(A, cold) === 1000 && lq(A, main) === 15);
tr = ok(api('transfers.save', { kind: 'in_branch', from_location_id: main, to_location_id: cold, lines: [{ item_id: mp.id, qty: 3, lot_id: C.id }] }, store), 'tr2');
check('naming C-77 moves that batch (3 at ₹210)', lq(C, cold) === 3 && lv(C, cold) === 630 && lq(C, main) === 14);
r = api('transfers.save', { kind: 'in_branch', from_location_id: main, to_location_id: cold, lines: [{ item_id: mp.id, qty: 20, lot_id: C.id }] }, store);
check('no more of a batch than it holds there', !r.ok && /C-77: only 14/.test(err(r)), err(r));
const bin = ok(api('locations.save', { name: 'MP bin', code: 'MP-1', kind: 'bin', parent_id: main }, smgr), 'bin').saved;
const pa = ok(api('putaway.list', {}, store), 'pa').places.find(p => p.id === main);
check('put away: an item\'s batches wait as one line (A-1 15 + C-77 14 + D-1 10 = 39)', pa && pa.rows.find(x => x.itemId === mp.id).qty === 39, pa && pa.rows);
ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: mp.id, to_location_id: bin, qty: 39 }] }, store), 'put');
check('every batch went into the bin as itself', lq(A, bin) === 15 && lq(C, bin) === 14 && lq(D, bin) === 10 && lq(A, main) === 0 && lv(D, bin) === 2200);
check('the store still gives from its bin: 39 free', avail(mp, main) === 39);

// ================= 7. goods found as a new batch; the nightly job; writing off an expired batch
setS('stock.adjust_approval_above', '1000000');
r = api('adjust.save', { note: 'Found behind the rack', lines: [{ item_id: mp.id, location_id: main, direction: 'in', qty: 4, reason: 'found', unit_cost: 200 }] }, store);
check('goods found of a batch item need their batch', !r.ok && /batch number/.test(err(r)), err(r));
ok(api('adjust.save', { note: 'Found behind the rack', lines: [{ item_id: mp.id, location_id: main, direction: 'in', qty: 4, reason: 'found', unit_cost: 200, batch_no: 'E-9', expiry_date: day(5) }] }, store), 'found');
const E = lotOf(mp, 'E-9');
check('goods found made batch E-9: 4 at ₹200, gain ₹800', E && lq(E, main) === 4 && lv(E) === 800 && jsum('4930', 'credit') === 800);
Tx.run('t', sysU(), tx => tx.update('purchase.stock_lot', E.id, { expiry_date: dtAddDays_(dtDay_(), -1) }));   // time passes
check('an expired batch is not usable even before the night', !Stock.lotUsable(E.id) && avail(mp, main) === 39);
let nr = dtBatchNightly_(sysU());
check('the night marks E-9 expired and tells the store', Store.get('purchase.stock_lot', E.id).status === 'expired' && /1 expired/.test(nr) && notes(store, /batch\(es\) expired: Milk powder E-9/).length === 1, nr);
r = api('adjust.save', { note: 'Expired', lines: [{ item_id: mp.id, location_id: main, direction: 'out', qty: 4, reason: 'expired' }] }, store);
check('writing off expired goods names the batch', !r.ok && /pick the batch that expired/.test(err(r)), err(r));
ok(api('adjust.save', { note: 'Expired', lines: [{ item_id: mp.id, location_id: main, direction: 'out', qty: 4, reason: 'expired', lot_id: E.id }] }, store), 'write off');
check('E-9 written off: ₹800 to stock written off', lq(E) === 0 && jsum('5220', 'debit') === 800, jsum('5220', 'debit'));
r = api('batches.status', { id: E.id, to: 'available', reason: 'x', version: Store.get('purchase.stock_lot', E.id).version }, smgr);
check('an expired batch is never released', !r.ok && /no longer changes/.test(err(r)), err(r));

// ================= 8. retest
const cocoa = mk({ name: 'Cocoa powder', hsn_sac: '1805', rate: 900, tracking: 'batch_expiry', shelf_life_days: 730, retest_interval_days: 30 });
ok(api('items.opening', { id: cocoa.id, qty: 10, unit_cost: 500, batches: [{ batch_no: 'R-5', mfg_date: day(-40), qty: 10 }] }, dt), 'cocoa');
const R = lotOf(cocoa, 'R-5');
check('the retest date is the made-on date + 30 days (10 days ago): the batch is not usable', dtYmd_(R.retest_date) === day(-10) && dtYmd_(R.expiry_date) === day(690) && avail(cocoa, main) === 0);
nr = dtBatchNightly_(sysU());
check('the night puts R-5 on hold for its retest', Store.get('purchase.stock_lot', R.id).status === 'on_hold' && /1 on hold/.test(nr), nr);
r = api('batches.status', { id: R.id, to: 'available', reason: 'x', version: Store.get('purchase.stock_lot', R.id).version }, prod);
check('a batch past its retest is not simply released: record the retest', !r.ok && /record the retest/.test(err(r)), err(r));
r = api('batches.retest', { id: R.id, result: 'pass', version: Store.get('purchase.stock_lot', R.id).version }, prod);
check('a retest needs the report or finding', !r.ok && /report/.test(err(r)), err(r));
bv = ok(api('batches.retest', { id: R.id, result: 'pass', note: 'Lab report LR-12', version: Store.get('purchase.stock_lot', R.id).version }, prod), 'retest');
check('passed: next retest in 30 days, usable again', bv.status === 'available' && bv.retest === day(30) && avail(cocoa, main) === 10, [bv.status, bv.retest]);
bv = ok(api('batches.retest', { id: R.id, result: 'fail', note: 'Mould: LR-19', version: Store.get('purchase.stock_lot', R.id).version }, prod), 'retest fail');
check('failed: rejected, not usable, the store is told to write it off or send it back', bv.status === 'rejected' && avail(cocoa, main) === 0);

// ================= 9. warning before expiry (once)
setS('batch.expiry_warn_days', '90');
nr = dtBatchNightly_(sysU());
check('90 days ahead: A-1 (70 days left) is warned about once', /1 warned/.test(nr) && !!Store.get('purchase.stock_lot', A.id).expiry_warned_on && notes(smgr, /expire within 90 days: Milk powder A-1/).length === 1, nr);
check('the next night says nothing again', dtBatchNightly_(sysU()) === 'nothing due');
const lst = ok(api('batches.list', { filter: 'expiring' }, store), 'list');
check('the list of batches expiring within 90 days: A-1 with its days left and stock 20', lst.rows.length === 1 && lst.rows[0].no === 'A-1' && lst.rows[0].daysLeft === 70 && lst.rows[0].qty === 20 && lst.counts.expiring === 1, lst.rows);
check('held batches with stock: R-5 is rejected, not held; none held', ok(api('batches.list', { filter: 'held' }, store), 'h').rows.length === 0);

// ================= 10. recall and trace
r = api('recall.raise', { lotId: C.id, reason: 'x' }, store);
check('the storekeeper cannot recall', !r.ok);
r = api('recall.raise', { lotId: C.id }, smgr);
check('a recall needs its reason', !r.ok && /why/.test(err(r)), err(r));
bv = ok(api('recall.raise', { lotId: C.id, reason: 'Vendor reports contamination in C-77' }, smgr), 'recall');
const rc = Store.find('purchase.batch_recall', x => x.lot_id === C.id)[0];
check('recalled: RCL number, the stock still held (14 in the bin + 3 in the cold room), the customers who got it (Fresh Foods 8)',
  /^RCL\//.test(rc.recall_no) && Number(rc.stock_held) === 17 && Number(rc.delivered_qty) === 8 && bv.recall.lines.length === 1 && bv.recall.lines[0].customer === 'Fresh Foods' && bv.recall.lines[0].qty === 8 && /DN|DEL|\//.test(bv.recall.lines[0].deliveries), bv.recall);
check('C-77 stops at once: only A-1 15 + D-1 10 free in the store', Store.get('purchase.stock_lot', C.id).status === 'recalled' && avail(mp, main) === 25, avail(mp, main));
check('the owner and the store hear of it', notes(owner, /Recall RCL\/.*C-77 is stopped/).length === 1 && notes(store, /C-77 is stopped/).length === 1);
const pf2 = ok(api('batches.pick', { itemId: mp.id, locationId: main, qty: 12, customerId: custId(fresh) }, store), 'pf2');
check('for Fresh Foods now only D-1 (10) can go: 2 short', pf2.plan.length === 1 && pf2.plan[0].lot_id === D.id && pf2.short === 2, pf2);
const line = bv.recall.lines[0];
r = api('recall.close', { id: rc.id, note: 'done', version: rc.version }, smgr);
check('a recall closes only when every customer was told', !r.ok && /not told yet/.test(err(r)), err(r));
r = api('recall.contact', { lineId: line.id, contacted: true, version: line.version }, smgr);
check('telling a customer is noted', !r.ok && /Note what/.test(err(r)), err(r));
bv = ok(api('recall.contact', { lineId: line.id, contacted: true, note: 'Phoned Mr Nair; 8 kg coming back', version: line.version }, smgr), 'contact');
check('the customer is marked told', bv.recall.lines[0].told === true && /Phoned/.test(bv.recall.lines[0].note));
bv = ok(api('recall.close', { id: rc.id, note: 'Goods back; batch returned to the vendor', version: Store.get('purchase.batch_recall', rc.id).version }, smgr), 'close');
check('closed; the batch stays recalled', bv.recall.status === 'closed' && bv.status === 'recalled');
const tc = ok(api('batches.get', { id: C.id }, store), 'trace');
check('trace back: two receipts from Amul Distributors with their receipt numbers', tc.cameFrom.length === 2 && tc.cameFrom.every(x => x.party === 'Amul Distributors' && /GRN/.test(x.no) && x.kind === 'receipt') && tc.vendor === 'Amul Distributors' && tc.coa === 'COA-551', tc.cameFrom);
check('trace forward: given to production (20 and 5) and delivered to Fresh Foods (8)', tc.wentTo.some(x => x.kind === 'issue_production' && x.qtyOut === 20 && x.why === 'Lab asked for the fresh batch') &&
  tc.wentTo.some(x => x.kind === 'issue_production' && x.qtyOut === 5) && tc.wentTo.some(x => x.kind === 'dispatch' && x.party === 'Fresh Foods' && x.qtyOut === 8), tc.wentTo);
check('stock by place and the history of its status', tc.places.length === 2 && tc.qty === 17 && tc.history.some(h => h.action === 'recall') && tc.history.some(h => h.action === 'hold') && tc.history.some(h => h.action === 'release'), [tc.places, tc.history.map(h => h.action)]);

// ================= 11. item rules and the books
r = api('items.save', Object.assign({}, ok(api('items.get', { id: mp.id }, dt), 'g').item, { tracking: 'none' }), dt);
check('an item with batches in stock stays kept by batch', !r.ok && /stays kept by batch/.test(err(r)), err(r));
const st = ok(api('stock.list', {}, smgr), 'stock').filter(x => x.code === mp.code && x.batch);
check('the stock list shows each batch with its expiry', st.some(x => x.batch === 'A-1' && x.expiry === day(70)) && st.some(x => x.batch === 'C-77' && x.usable === false), st);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, stock and edit log agree', ic.issues === 0, ic); }
done();
