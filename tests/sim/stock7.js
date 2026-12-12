// Stock 7 (ported from the Purchase & Stores app's pass 7, Dec 2026): the store side with figures by hand (Periyar Foods, made up).
// Three faults were found there; all three applied here and are checked:
//  - goods received in a counted unit (boxes, bags, pieces) must be whole: 2.5 boxes were taken into stock as 25 kg;
//  - landed cost and freight on arrival share by the stock unit when the order line is in another unit: with an order in bags,
//    25 kg held of 4 bags read as all held and the whole charge went onto the goods left;
//  - the day-end count (module X1) reads the main store and the places inside it (on hand, the day's receipts and issues, average
//    cost): goods put away into bins were missed and committing a correct count posted them again as a gain; the reorder and
//    shortage register (10.11) read the main store alone too.
// After every step: stock balance = stock ledger per item, place and batch (quantity and value), books = stock, journals balance.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ') || r.message || r.error || '';
const r2 = n => Math.round(n * 100) / 100;
const B36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const gstin = (st, pan) => { const g = st + pan + '1Z'; let s = 0; for (let i = 0; i < 14; i++) { const p = B36.indexOf(g.charAt(i)) * (i % 2 ? 2 : 1); s += Math.floor(p / 36) + p % 36; } return g + B36.charAt((36 - s % 36) % 36); };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = () => Store.all('mdm.company')[0];
const sysU = () => Jobs.sysUser();
const day = n => dtYmd_(dtAddDays_(dtDay_(), n)), today = day(0);
DT_RANDOM_ = () => 0.99;


// ================= people
const sup = addUser(dt, 'Ravi Admin', 'ravi7@demo.in', ['CLIENT_SUPER']);
const smgr = addUser(dt, 'Suresh Stores Manager', 'suresh7@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar7@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju7@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera7@demo.in', ['ACC_MGR']);
const prod = addUser(dt, 'Prakash Production', 'prakash7@demo.in', ['PROD_SUP']);
const pexec = addUser(dt, 'Priya Purchase', 'priya7@demo.in', ['PURCHASE_EXEC']);
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), co(), ''); };
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); if (!s) throw new Error('no setting ' + key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const live = t => Store.find(t, x => !x.deleted_at);
const bal = (item, loc, lot) => r2(live('purchase.stock_balance').filter(b => b.item_id === item.id && (!loc || b.location_id === loc) && (lot === undefined || (b.lot_id || '') === lot)).reduce((s, b) => s + Number(b.on_hand), 0) * 100) / 100;
const val = (item, loc, lot) => r2(live('purchase.stock_balance').filter(b => b.item_id === item.id && (!loc || b.location_id === loc) && (lot === undefined || (b.lot_id || '') === lot)).reduce((s, b) => s + Number(b.value), 0));
const balOf = id => r2(live('fin.journal_line').filter(l => l.ledger_id === id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
const ledCode = c => Store.find('mdm.ledger', l => l.code === c)[0].id;
const lotOf = (item, no) => Store.find('purchase.stock_lot', l => l.item_id === item.id && l.lot_no === no)[0];
let r, steps = 0;

/** The checks after every step. */
function inv(label) {
  steps++;
  const sb = {}, sl = {};
  live('purchase.stock_balance').forEach(b => { const k = b.item_id + '|' + b.location_id + '|' + (b.lot_id || ''); sb[k] = sb[k] || { q: 0, v: 0, res: 0, n: 0 }; sb[k].q += Number(b.on_hand); sb[k].v += Number(b.value); sb[k].res += Number(b.reserved || 0); sb[k].n++; });
  live('purchase.stock_ledger').forEach(l => { const k = l.item_id + '|' + l.location_id + '|' + (l.lot_id || ''); sl[k] = sl[k] || { q: 0, v: 0 }; sl[k].q += Number(l.qty_in || 0) - Number(l.qty_out || 0); sl[k].v += Number(l.value || 0); });
  const nm = k => { const [i, l, b] = k.split('|'); return (Store.get('mdm.item', i) || {}).name + '@' + (Store.get('mdm.location', l) || {}).name + (b ? '/' + (Store.get('purchase.stock_lot', b) || {}).lot_no : ''); };
  const bad = [];
  Object.keys(Object.assign({}, sb, sl)).forEach(k => {
    const a = sb[k] || { q: 0, v: 0, res: 0, n: 0 }, b = sl[k] || { q: 0, v: 0 };
    if (Math.abs(a.q - b.q) > 1e-6 || Math.abs(a.v - b.v) > 0.011) bad.push(nm(k) + ' balance ' + r2(a.q) + '/₹' + r2(a.v) + ' ledger ' + r2(b.q) + '/₹' + r2(b.v));
    if (a.n > 1) bad.push(nm(k) + ' has ' + a.n + ' balance rows');
    if (a.q < -1e-6) bad.push(nm(k) + ' negative ' + a.q);
    if (Math.abs(a.q) < 1e-6 && Math.abs(a.v) > 0.011) bad.push(nm(k) + ' value ₹' + r2(a.v) + ' on nothing');
    if (a.q > 1e-6 && a.v < -0.011) bad.push(nm(k) + ' negative value ₹' + r2(a.v));
    if (a.res < -1e-6 || a.res > Math.max(0, a.q) + 1e-6) bad.push(nm(k) + ' reserved ' + a.res + ' of ' + a.q);
  });
  const stockLeds = {}; live('mdm.item').forEach(it => { stockLeds[dtStockLedger_(sysU(), it)] = true; });
  const gl = r2(live('fin.journal_line').filter(l => stockLeds[l.ledger_id]).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
  const sv = r2(live('purchase.stock_balance').reduce((s, b) => s + Number(b.value), 0));
  if (Math.abs(gl - sv) > 0.011) bad.push('books\' stock ₹' + gl + ' but stock value ₹' + sv);
  const jl = {}; live('fin.journal_line').forEach(l => { jl[l.journal_entry_id] = r2((jl[l.journal_entry_id] || 0) + Number(l.debit) - Number(l.credit)); });
  live('fin.journal_entry').forEach(j => { if (Math.abs(jl[j.id] || 0) > 0.005) bad.push('journal ' + j.narration + ' off by ' + jl[j.id]); });
  check('[' + label + '] stock = ledger per item, place and batch; no negative stock or stray value; books = stock; journals balance', bad.length === 0, bad.slice(0, 8));
}


// ================= 0. the company, places, items
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Periyar Foods Pvt Ltd', pan: 'AAACP7070E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: gstin('32', 'AAACP7070E'), branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const main = dtMainStore_(userOf(smgr));
const loc = o => ok(api('locations.save', o, smgr), 'loc ' + o.name).saved;
const areaA = loc({ name: 'Dry area', code: 'A', kind: 'area', parent_id: main, storage_class: 'dry_ambient', temp_min_c: 15, temp_max_c: 30 });
const rack = loc({ name: 'Rack 1', code: 'A-R1', kind: 'rack', parent_id: areaA });
const b1 = loc({ name: 'Bin 1', code: 'A-R1-01', kind: 'bin', parent_id: rack, capacity: 100, capacity_uom: 'KGS' });
check('places: main store › Dry area › Rack 1 › Bin 1', Stock.tree(main).join() === [main, areaA, rack, b1].join(), Stock.tree(main).map(id => Store.get('mdm.location', id).name));
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, tax = n => taxes.find(t => t.rate === n).id;
const mkItem = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'KGS', kind: 'goods', tax_code_id: tax(5) }, b), dt), 'item ' + b.name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, acct), 'verify ' + b.name); return Store.get('mdm.item', i.id); };
const card = mkItem({ name: 'Cardamom', hsn_sac: '0908', rate: 2200, conversions: [{ uom: 'BOX', factor: 10 }], purchase_uom: 'BOX', reorder_level: 20, reorder_qty: 50 });
const chilli = mkItem({ name: 'Chilli powder', hsn_sac: '0904', rate: 320, tracking: 'batch_expiry', shelf_life_days: 365, conversions: [{ uom: 'BAG', factor: 25 }], purchase_uom: 'BAG' });
check('items: cardamom bought in boxes of 10 kg, chilli in bags of 25 kg by batch', card.purchase_uom === 'BOX' && /^batch/.test(chilli.tracking), [card.purchase_uom, chilli.tracking]);
const vend = (o) => { const v = ok(api('parties.save', party(Object.assign({ customer: false, vendor: true, party_type: 'company' }, o)), pexec), 'vendor ' + o.name).party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'verify ' + o.name); return v; };
const vSp = vend({ name: 'Idukki Spice Traders', gstin: gstin('32', 'AAACI7001F'), pan: 'AAACI7001F', phone: '9847700001' });
const vRoad = vend({ name: 'Periyar Roadways', gstin: gstin('32', 'AAACP7003F'), pan: 'AAACP7003F', phone: '9847700003', vendorFields: { vendor_category: 'transporter' } });
const buy = (v, lines) => { const o = approvedPo(ok(api('po.save', { vendorPartyId: v.id, lines, submit: true, quotes_note: 'Regular vendor at the agreed rate' }, pexec), 'po').order, pexec); if (o.status !== 'approved') throw new Error('po ' + o.status); return o; };
inv('set-up');

// ================= 1. opening stock put away into a bin
// cardamom 40 kg × ₹2,000 = ₹80,000, put away into Bin 1
ok(api('items.opening', { id: card.id, qty: 40, unit_cost: 2000 }, dt), 'open card');
ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: card.id, to_location_id: b1, qty: 40 }] }, store), 'put card');
check('cardamom 40 kg in Bin 1 at ₹80,000; none left in the store itself', bal(card, b1) === 40 && val(card, b1) === 80000 && bal(card, main) === 0);
inv('opening and put-away');

// ================= 2. fault 1: boxes come in whole; average cost through two receipts, given from the store first, then its bin
// order 1: 3 BOX × ₹21,000 = 30 kg at ₹2,100 = ₹63,000; order 2: 2 BOX × ₹22,000 = 20 kg at ₹2,200 = ₹44,000
const poC1 = buy(vSp, [{ item_id: card.id, qty: 3, uom: 'BOX', rate: 21000 }]);
r = api('grn.create', { poId: poC1.id, lines: [{ poLineId: poC1.lines[0].id, qty: 2.5 }] }, store);
check('boxes are received in whole numbers: 2.5 boxes refused, nothing taken in', !r.ok && /whole/.test(err(r)) && bal(card, main) === 0, err(r));
r = api('grn.create', { poId: poC1.id, lines: [{ poLineId: poC1.lines[0].id, qty: 3, rejected: 0.5, reason: 'Torn box' }] }, store);
check('half a box rejected is refused too', !r.ok && /whole/.test(err(r)), err(r));
ok(api('grn.create', { poId: poC1.id, lines: [{ poLineId: poC1.lines[0].id, qty: 3 }] }, store), 'grn c1');
check('3 boxes: 30 kg into the store at ₹2,100 a kg = ₹63,000', bal(card, main) === 30 && val(card, main) === 63000);
const poC2 = buy(vSp, [{ item_id: card.id, qty: 2, uom: 'BOX', rate: 22000 }]);
ok(api('grn.create', { poId: poC2.id, lines: [{ poLineId: poC2.lines[0].id, qty: 2 }] }, store), 'grn c2');
check('2 more boxes: the store holds 50 kg, ₹1,07,000 (average ₹2,140); Bin 1 still 40 kg at ₹2,000', bal(card, main) === 50 && val(card, main) === 107000 && val(card, b1) === 80000);
inv('cardamom bought at two rates');
const reqC = ok(api('requests.save', { source: 'production_store', reason: 'Masala batch 12', needed_by: day(3), lines: [{ item_id: card.id, qty: 55 }], submit: true }, prod), 'req card').request;
let ip = ok(api('issues.pending', {}, store), 'ip').find(x => x.id === reqC.id);
ok(api('issues.create', { requestId: reqC.id, lines: [{ lineId: ip.lines[0].lineId, qty: 4, uom: 'BOX' }] }, store), 'give 4 box');
// 40 kg from the store at ₹2,140 = ₹85,600; then 15 kg: the store's 10 kg (₹21,400), then 5 kg from Bin 1 at ₹2,000 (₹10,000)
ok(api('issues.create', { requestId: reqC.id, lines: [{ lineId: ip.lines[0].lineId, qty: 15 }] }, store), 'give 15');
check('55 kg given: the store has nothing left; Bin 1 35 kg ₹70,000', bal(card, main) === 0 && val(card, main) === 0 && bal(card, b1) === 35 && val(card, b1) === 70000);
inv('cardamom given');

// ================= 3. the reorder and shortage register reads the store and its bins
// cardamom 35 kg in Bin 1, reorder level 20: not short (the store itself holds 0, which read as short before)
let sh = ok(api('registers.run', { id: 'shortage' }, smgr), 'shortage');
check('reorder register: cardamom (35 kg in the store\'s bin, reorder level 20) is not short', !sh.rows.some(x => x.item === 'Cardamom'), sh.rows);

// ================= 4. fault 3: the day-end count with bins: what is in the store and its bins is what is counted
setS('stock.mode', 'daily_count');
let ct = ok(api('count.open', {}, store), 'open day');
const dl = n => ct.sheet.lines.find(l => l.item === n);
// cardamom in the main store and its bins: 35 kg. Today: received 50 kg, given 55 kg (40 + 10 from the store, 5 from Bin 1;
// opening stock and the put-away are neither). The sheet's opening is the books less today's receipts plus today's issues: 35 − 50 + 55 = 40
check('the day-end sheet takes the store and its bins: cardamom opening 40, received 50, given 55, expected 35', dl('Cardamom') && dl('Cardamom').opening === 40 && dl('Cardamom').receipts === 50 && dl('Cardamom').issues === 55 && dl('Cardamom').expected === 35, dl('Cardamom'));
ct.sheet = ok(api('count.save', { id: ct.sheet.id, lines: ct.sheet.lines.map(l => ({ id: l.id, closing: l.item === 'Cardamom' ? 35 : l.expected, remark: 'Checked' })) }, store), 'day save');
ct = ok(api('count.submit', { id: ct.sheet.id, version: Store.get('purchase.stock_count', ct.sheet.id).version, declaration: true }, store), 'day submit');
if (ct.sheet && ct.sheet.status === 'submitted') ct = ok(api('count.verify', { id: ct.sheet.id, version: Store.get('purchase.stock_count', ct.sheet.id).version, approve: true }, smgr), 'day verify');
check('committed: counting 35 kg cardamom, which is in the books, posts nothing (no doubling to 70 kg)', ct.sheet.status === 'committed' && bal(card) === 35 && val(card) === 70000, [ct.sheet.status, bal(card), val(card)]);
sh = ok(api('registers.run', { id: 'shortage' }, smgr), 'shortage daily');
check('reorder register from the committed count: cardamom 35 kg is not short', !sh.rows.some(x => x.item === 'Cardamom'), sh.rows);
setS('stock.mode', 'ledger');
inv('day-end count');

// ================= 5. fault 2: a landed cost on an order in bags shares by the stock unit
// 4 BAG × ₹7,000 = 100 kg CH-3 at ₹280 = ₹28,000; 75 kg given (₹21,000), 25 kg ₹7,000 left
const poCh = buy(vSp, [{ item_id: chilli.id, qty: 4, uom: 'BAG', rate: 7000 }]);
ok(api('grn.create', { poId: poCh.id, lines: [{ poLineId: poCh.lines[0].id, qty: 4, batch_no: 'CH-3', mfg_date: day(-5) }] }, store), 'grn chilli');
const CH3 = lotOf(chilli, 'CH-3');
check('4 bags: batch CH-3 100 kg ₹28,000', bal(chilli, main, CH3.id) === 100 && val(chilli, main, CH3.id) === 28000);
const reqCh = ok(api('requests.save', { source: 'production_store', reason: 'Export lot', needed_by: day(3), lines: [{ item_id: chilli.id, qty: 3, uom: 'BAG' }], submit: true }, prod), 'req chilli').request;
ip = ok(api('issues.pending', {}, store), 'ipch').find(x => x.id === reqCh.id);
ok(api('issues.create', { requestId: reqCh.id, lines: [{ lineId: ip.lines[0].lineId, qty: 75, lots: [{ lot_id: CH3.id, qty: 75 }] }] }, store), 'give ch3');
check('75 kg of CH-3 given at ₹280 = ₹21,000; CH-3 25 kg ₹7,000 left', bal(chilli, main, CH3.id) === 25 && val(chilli, main, CH3.id) === 7000);
inv('chilli given');
// freight ₹2,000 on the chilli receipt; only 25 of its 100 kg are still held, so ₹500 goes onto CH-3 and ₹1,500 to consumption
const gChId = Store.find('purchase.goods_receipt', g => g.purchase_order_id === poCh.id)[0].id;
const lc = { charge_kind: 'freight', charge_party_id: vRoad.id, vendor_bill_no: 'PR-71', vendor_bill_date: today, basis: 'value', amount: 2000, tax_code_id: tax(18), grnIds: [gChId] };
const lp = ok(api('landed.preview', lc, acct), 'lp');
check('landed cost on bags: 25 of 100 kg held, so ₹500 to stock and ₹1,500 to consumption (not by the 4 bags)', lp.toStock === 500 && lp.toExpense === 1500, [lp.toStock, lp.toExpense]);
ok(api('landed.save', lc, acct), 'landed');
check('CH-3 now 25 kg ₹7,500', val(chilli, main, CH3.id) === 7500, val(chilli, main, CH3.id));
inv('landed cost');

// ================= 6. fault 2: freight on arrival for an order in bags shares by the stock unit
// 2 BAG × ₹7,000 = 50 kg CH-5 at ₹280; 1 bag (25 kg) given; freight ₹1,000 by value: ₹500 onto the 25 kg held, ₹500 to freight inward
const poF = approvedPo(ok(api('po.save', { vendorPartyId: vSp.id, freight_terms: 'we_pay_transporter', freight_estimate: 1000, lines: [{ item_id: chilli.id, qty: 2, uom: 'BAG', rate: 7000 }], submit: true, quotes_note: 'Regular vendor' }, pexec), 'pof').order, pexec);
const gF = ok(api('grn.create', { poId: poF.id, lines: [{ poLineId: poF.lines[0].id, qty: 2, batch_no: 'CH-5', mfg_date: day(-2) }] }, store), 'grn f');
const CH5 = lotOf(chilli, 'CH-5');
const reqF = ok(api('requests.save', { source: 'production_store', reason: 'Sauce run', needed_by: day(2), lines: [{ item_id: chilli.id, qty: 25 }], submit: true }, prod), 'req f').request;
ip = ok(api('issues.pending', {}, store), 'ipf').find(x => x.id === reqF.id);
ok(api('issues.create', { requestId: reqF.id, lines: [{ lineId: ip.lines[0].lineId, qty: 25, lots: [{ lot_id: CH5.id, qty: 25 }], pick_reason: 'Sauce needs the new crop' }] }, store), 'give f');
const fo = ok(api('freight.open', {}, store), 'fo');
const fg = fo.receipts.find(x => x.po === poF.no || x.po === Store.get('purchase.purchase_order', poF.id).po_no);
const cashAcc = fo.banks.find(b => b.kind === 'cash');
const fp = ok(api('freight.pay', { grnId: fg.id, transporter_party_id: vRoad.id, lr_no: 'LR-7', amount: 1000, gst_mode: 'none', tds_mode: 'not_applicable', mode: 'cash', bank_account_id: cashAcc.id }, store), 'freight pay');
check('freight on 2 bags with 1 bag left: ₹500 onto CH-5 (25 kg now ₹7,500), ₹500 to freight inward', fp.toStock === 500 && val(chilli, main, CH5.id) === 7500, [fp.toStock, val(chilli, main, CH5.id)]);
inv('freight on arrival');

// ================= the end
const ic = dtIntegrityCheck_(sysU(), true);
check('the integrity check is clean (journals, open items, stock = stock ledger, the edit-log chain)', ic.issues === 0, ic);
check('the edit-log chain is whole', dtAuditChain_(true).valid);
done();
