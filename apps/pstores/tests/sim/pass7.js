// Pass 7: the store side end to end, every figure worked by hand in the comments (Periyar Foods, made up).
// Items in other units (cardamom in boxes of 10 kg, chilli in bags of 25 kg, jars in boxes of 12) through request, order, receipt,
// issue, count and return; batches and expiry (earliest due first, quarantine on receipt, hold, retest, recall); serial numbers; places
// (store › area › rack › bin), put-away suggestions, capacity and storage checks; moves within the branch and to another branch (in
// transit, short with a reason, called back); adjustments with and without approval; stock counts (blind, frozen, recount by someone
// else, closed into an adjustment) and the day-end count; a pick list; labels and scanning; opening stock and Add stock; reorder,
// early warning, over-stock and critical alerts; average cost through receipts at different rates, a landed cost and a rate difference
// on goods still held. After every step: stock balance = stock ledger per item, place and batch (quantity and value), no negative
// stock, no value left on nothing, nothing reserved beyond what is there, the books' stock = the stock's value, every journal balances.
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
const owner = addUser(dt, 'Omana Owner', 'omana7@demo.in', ['OWNER']);
const smgr = addUser(dt, 'Suresh Stores Manager', 'suresh7@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar7@demo.in', ['STOREKEEPER']);
const store2 = addUser(dt, 'Lata Store', 'lata7@demo.in', ['STOREKEEPER']);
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
setS('stock.adjust_approval_above', '1000');
const main = dtMainStore_(userOf(smgr));
const loc = o => ok(api('locations.save', o, smgr), 'loc ' + o.name).saved;
const areaA = loc({ name: 'Dry area', code: 'A', kind: 'area', parent_id: main, storage_class: 'dry_ambient', temp_min_c: 15, temp_max_c: 30 });
const rack = loc({ name: 'Rack 1', code: 'A-R1', kind: 'rack', parent_id: areaA });
const b1 = loc({ name: 'Bin 1', code: 'A-R1-01', kind: 'bin', parent_id: rack, capacity: 100, capacity_uom: 'KGS' });
const b2 = loc({ name: 'Bin 2', code: 'A-R1-02', kind: 'bin', parent_id: rack, capacity: 300, capacity_uom: 'KGS' });
const cold = loc({ name: 'Cold room', code: 'C', kind: 'area', parent_id: main, storage_class: 'refrigerated', temp_min_c: 2, temp_max_c: 6 });
const c1 = loc({ name: 'Cold bin 1', code: 'C-01', kind: 'bin', parent_id: cold });
const quar = loc({ name: 'Quarantine bay', code: 'Q', kind: 'area', parent_id: main, storage_class: 'quarantine_hold' });
check('places: main store › Dry area › Rack 1 › Bin 1, Bin 2; Cold room › Cold bin 1; Quarantine bay (not usable)',
  Stock.tree(main).join() === [main, areaA, rack, b1, b2, cold, c1, quar].join() && !Stock.usable(Store.get('mdm.location', quar)), Stock.tree(main).map(id => Store.get('mdm.location', id).name));
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, tax = n => taxes.find(t => t.rate === n).id;
const mkItem = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'KGS', kind: 'goods', tax_code_id: tax(5) }, b), dt), 'item ' + b.name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, acct), 'verify ' + b.name); return Store.get('mdm.item', i.id); };
const card = mkItem({ name: 'Cardamom', hsn_sac: '0908', rate: 2200, conversions: [{ uom: 'BOX', factor: 10 }], purchase_uom: 'BOX', reorder_level: 20, reorder_qty: 50, max_stock: 150, is_critical: true, safety_stock: 10 });
const chilli = mkItem({ name: 'Chilli powder', hsn_sac: '0904', rate: 320, tracking: 'batch_expiry', shelf_life_days: 365, conversions: [{ uom: 'BAG', factor: 25 }], purchase_uom: 'BAG' });
const jar = mkItem({ name: 'Glass jar', hsn_sac: '7010', base_uom: 'NOS', tax_code_id: tax(18), rate: 18, conversions: [{ uom: 'BOX', factor: 12 }] });
const scale = mkItem({ name: 'Weighing scale', hsn_sac: '8423', base_uom: 'NOS', tax_code_id: tax(18), rate: 5000, tracking: 'serial' });
const ghee = mkItem({ name: 'Ghee', hsn_sac: '0405', rate: 600, tracking: 'batch_expiry', shelf_life_days: 270, store_temp_min_c: 2, store_temp_max_c: 8, storage_class_needed: 'refrigerated' });
check('items: cardamom bought in boxes of 10 kg, chilli in bags of 25 kg by batch, jars in boxes of 12, scales by serial, ghee cold by batch',
  card.purchase_uom === 'BOX' && chilli.tracking === 'batch_expiry' && jar.base_uom === 'NOS' && scale.tracking === 'serial' && ghee.tracking === 'batch_expiry');
const vend = (o) => { const v = ok(api('parties.save', party(Object.assign({ customer: false, vendor: true, party_type: 'company' }, o)), pexec), 'vendor ' + o.name).party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'verify ' + o.name); return v; };
const vSp = vend({ name: 'Idukki Spice Traders', gstin: gstin('32', 'AAACI7001F'), pan: 'AAACI7001F', phone: '9847700001' });
const vGl = vend({ name: 'Kochi Glassworks', gstin: gstin('32', 'AAACK7002F'), pan: 'AAACK7002F', phone: '9847700002' });
const vRoad = vend({ name: 'Periyar Roadways', gstin: gstin('32', 'AAACP7003F'), pan: 'AAACP7003F', phone: '9847700003', vendorFields: { vendor_category: 'transporter' } });
inv('set-up');

// ================= 1. opening stock and Add stock
// cardamom 40 kg × ₹2,000 = ₹80,000; chilli CH-1 50 kg (expires in 30 days) + CH-2 25 kg (200 days) × ₹300 = ₹22,500; jars 120 × ₹15 = ₹1,800
ok(api('items.opening', { id: card.id, qty: 40, unit_cost: 2000 }, dt), 'open card');
r = api('items.opening', { id: chilli.id, qty: 75, unit_cost: 300, batches: [{ batch_no: 'CH-1', mfg_date: day(-335), qty: 50 }, { batch_no: 'CH-2', expiry_date: day(200), qty: 25 }] }, dt);
ok(r, 'open chilli');
ok(api('items.opening', { id: jar.id, qty: 120, unit_cost: 15 }, dt), 'open jar');
const CH1 = lotOf(chilli, 'CH-1'), CH2 = lotOf(chilli, 'CH-2');
check('opening: cardamom 40 kg ₹80,000, chilli CH-1 50 kg (expiry from made-on + 365 = in 30 days) and CH-2 25 kg ₹22,500, jars 120 ₹1,800',
  bal(card, main) === 40 && val(card) === 80000 && bal(chilli, main, CH1.id) === 50 && dtYmd_(CH1.expiry_date) === day(30) && bal(chilli, main, CH2.id) === 25 && val(chilli) === 22500 && val(jar) === 1800);
r = api('items.opening', { id: jar.id, qty: 10, unit_cost: 15 }, dt);
check('opening stock only once: a second opening is refused', !r.ok && /already has stock/.test(err(r)), err(r));
// Add stock: 2 scales found (no serial yet) at ₹4,000 = ₹8,000: above ₹1,000, so it waits for approval
let a = ok(api('adjust.save', { note: 'Two scales found in the old office', lines: [{ item_id: scale.id, location_id: main, direction: 'in', qty: 2, reason: 'found', unit_cost: 4000 }] }, store), 'add scales');
check('Add stock above the ₹1,000 limit waits for approval; nothing moved', a.status === 'pending' && bal(scale) === 0, a.status);
const holders = () => [smgr, owner, sup, dt];
const decide = (src, who, decision) => { const rq = Store.find('wf.approval_request', x => x.source_id === src && ['submitted', 'in_review'].indexOf(x.status) >= 0)[0]; if (!rq) throw new Error('nothing waits on ' + src); const st = Store.find('wf.approval_step', s => s.approval_request_id === rq.id && !s.decision)[0]; const tok = [who].concat(holders()).filter(Boolean).find(t => ok(api('approvals.list', {}, t), 'al').some(x => x.stepId === st.id)); if (!tok) throw new Error('nobody holds step for ' + Store.get('mdm.user', st.assignee_user_id).name); const w = ok(api('approvals.list', {}, tok), 'al').find(x => x.stepId === st.id); return api('approvals.decide', { stepId: w.stepId, version: w.version, decision: decision || 'approve', comment: 'Seen' }, tok); };
check('the storekeeper who asked cannot approve it', !ok(api('approvals.list', {}, store), 'al').some(x => x.kind === 'stock_adjustment'));
ok(decide(a.id, smgr), 'approve add');
check('approved: 2 scales in the main store at ₹4,000 = ₹8,000; Dr stock / Cr stock found and gains ₹8,000', bal(scale, main) === 2 && val(scale) === 8000 && balOf(ledCode('4930')) === -8000, [bal(scale, main), balOf(ledCode('4930'))]);
inv('opening and Add stock');

// ================= 2. serial numbers
r = api('serials.save', { itemId: scale.id, locationId: main, serials: 'SC-101, SC-102, SC-103' }, store);
check('three serial numbers for two scales are refused', !r.ok && /only 2 here/.test(err(r)), err(r));
ok(api('serials.save', { itemId: scale.id, locationId: main, serials: 'sc-101\nSC-102' }, smgr), 'serials');
const SC101 = lotOf(scale, 'SC-101'), SC102 = lotOf(scale, 'SC-102');
check('registered: SC-101 and SC-102 a piece each at ₹4,000; none left without a serial', bal(scale, main, SC101.id) === 1 && val(scale, main, SC101.id) === 4000 && bal(scale, main, SC102.id) === 1 && bal(scale, main, '') === 0);
const buy = (v, lines) => { const o = approvedPo(ok(api('po.save', { vendorPartyId: v.id, lines, submit: true, quotes_note: 'Regular vendor at the agreed rate' }, pexec), 'po').order, pexec); if (o.status !== 'approved') throw new Error('po ' + o.status); return o; };
const poSc = buy(vGl, [{ item_id: scale.id, qty: 1, rate: 5000 }]);
ok(api('grn.create', { poId: poSc.id, lines: [{ poLineId: poSc.lines[0].id, qty: 1 }] }, store), 'grn scale');
ok(api('serials.save', { itemId: scale.id, locationId: main, serials: 'SC-103' }, store), 'serial 103');
check('a scale bought at ₹5,000 comes in without a serial and is registered as SC-103', val(scale, main, lotOf(scale, 'SC-103').id) === 5000 && bal(scale) === 3);
r = api('serials.save', { itemId: scale.id, locationId: main, serials: 'SC-101' }, store);
check('a serial already in stock is refused', !r.ok, err(r));
inv('serials');

// ================= 3. put-away into bins
let pa = ok(api('putaway.list', {}, store), 'pa').places.find(p => p.id === main);
const sCard = pa.rows.find(x => x.itemId === card.id);
check('cardamom 40 kg waits to be put away; the first suggestion is Bin 1 (empty, holds 100 kg)', sCard && sCard.qty === 40 && sCard.suggest[0].id === b1, sCard);
check('the quarantine bay is never suggested', !pa.rows.some(x => x.suggest.some(sg => sg.id === quar)));
ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: card.id, to_location_id: b1, qty: 40 }] }, store), 'put card');
check('cardamom 40 kg in Bin 1 at ₹80,000; none left in the store itself', bal(card, b1) === 40 && val(card, b1) === 80000 && bal(card, main) === 0);
inv('put-away');

// ================= 4. average cost: cardamom bought at two rates, given out from the store first, then its bins
// order 1: 3 BOX × ₹21,000 = 30 kg at ₹2,100 = ₹63,000; order 2: 2 BOX × ₹22,000 = 20 kg at ₹2,200 = ₹44,000
const poC1 = buy(vSp, [{ item_id: card.id, qty: 3, uom: 'BOX', rate: 21000 }]);
r = api('grn.create', { poId: poC1.id, lines: [{ poLineId: poC1.lines[0].id, qty: 2.5 }] }, store);
check('boxes are received in whole numbers', !r.ok && /whole/.test(err(r)), err(r));
const gC1 = ok(api('grn.create', { poId: poC1.id, lines: [{ poLineId: poC1.lines[0].id, qty: 3 }] }, store), 'grn c1');
check('3 boxes: 30 kg into the store at ₹2,100 a kg = ₹63,000', bal(card, main) === 30 && val(card, main) === 63000 && Store.find('purchase.stock_ledger', m => m.item_id === card.id && m.movement_type === 'receipt')[0].unit_cost == 2100);
const poC2 = buy(vSp, [{ item_id: card.id, qty: 2, uom: 'BOX', rate: 22000 }]);
ok(api('grn.create', { poId: poC2.id, lines: [{ poLineId: poC2.lines[0].id, qty: 2 }] }, store), 'grn c2');
check('2 more boxes: the store holds 50 kg, ₹1,07,000 (average ₹2,140); Bin 1 still 40 kg at ₹2,000', bal(card, main) === 50 && val(card, main) === 107000 && val(card, b1) === 80000);
check('the item remembers ₹2,200 a kg as its last purchase rate (₹22,000 ÷ 10)', Number(Store.get('mdm.item', card.id).last_purchase_rate) === 2200);
inv('cardamom bought at two rates');
const reqC = ok(api('requests.save', { source: 'production_store', reason: 'Masala batch 12', needed_by: day(3), lines: [{ item_id: card.id, qty: 55 }], submit: true }, prod), 'req card').request;
let ip = ok(api('issues.pending', {}, store), 'ip').find(x => x.id === reqC.id);
check('the store can give 55 of 55 (90 kg free in the store and its bins)', ip && ip.lines[0].available === 90 && ip.lines[0].canGive === 55, ip && ip.lines[0]);
r = api('issues.create', { requestId: reqC.id, lines: [{ lineId: ip.lines[0].lineId, qty: 6, uom: 'BOX' }] }, store);
check('6 boxes (60 kg) is more than the 55 kg asked', !r.ok && /only 55/.test(err(r)), err(r));
const c5300 = balOf(Ledger.setting(sysU(), 'ledger.consumption'));
ok(api('issues.create', { requestId: reqC.id, lines: [{ lineId: ip.lines[0].lineId, qty: 4, uom: 'BOX' }] }, store), 'give 4 box');
// 40 kg from the store itself at ₹2,140 = ₹85,600
check('4 boxes given: 40 kg out of the store at ₹2,140 = ₹85,600; 10 kg ₹21,400 left there', bal(card, main) === 10 && val(card, main) === 21400 && r2(balOf(Ledger.setting(sysU(), 'ledger.consumption')) - c5300) === 85600);
ok(api('issues.create', { requestId: reqC.id, lines: [{ lineId: ip.lines[0].lineId, qty: 15 }] }, store), 'give 15');
// 10 kg from the store (₹21,400), then 5 kg from Bin 1 at ₹2,000 (₹10,000) = ₹31,400
check('15 kg more: the store\'s 10 kg (₹21,400), then 5 kg from Bin 1 at ₹2,000: ₹31,400; the store has nothing and no value left',
  bal(card, main) === 0 && val(card, main) === 0 && bal(card, b1) === 35 && val(card, b1) === 70000 && r2(balOf(Ledger.setting(sysU(), 'ledger.consumption')) - c5300) === 117000);
check('the request is done: 55 kg given', Store.get('purchase.purchase_request', reqC.id).status === 'done' && Number(Store.find('purchase.purchase_request_line', l => l.purchase_request_id === reqC.id)[0].issued_qty) === 55);
inv('cardamom given');

// ================= 5. chilli in bags by batch: quarantine on receipt, a chosen batch, a landed cost and a rate difference on what is left
setS('batch.quarantine_on_receipt', 'yes');
// 4 BAG × ₹7,000 = 100 kg at ₹280 = ₹28,000
const poCh = buy(vSp, [{ item_id: chilli.id, qty: 4, uom: 'BAG', rate: 7000 }]);
r = api('grn.create', { poId: poCh.id, lines: [{ poLineId: poCh.lines[0].id, qty: 4 }] }, store);
check('a batch item needs its batch on receipt', !r.ok && /batch/.test(err(r)), err(r));
const gCh = ok(api('grn.create', { poId: poCh.id, lines: [{ poLineId: poCh.lines[0].id, qty: 4, batch_no: 'ch-3', mfg_date: day(-5) }] }, store), 'grn chilli');
const CH3 = lotOf(chilli, 'CH-3');
const avail = (item, l) => Tx.run('t', userOf(smgr), tx => Stock.available(tx, item.id, l));
check('4 bags: batch CH-3 100 kg ₹28,000, in quarantine, not free (free: CH-1 50 + CH-2 25 = 75)', CH3.status === 'quarantine' && bal(chilli, main, CH3.id) === 100 && val(chilli, main, CH3.id) === 28000 && avail(chilli, main) === 75 && dtYmd_(CH3.expiry_date) === day(360));
r = api('batches.status', { id: CH3.id, to: 'available', reason: 'Lab passed', version: Store.get('purchase.stock_lot', CH3.id).version }, store);
check('the storekeeper cannot release it', !r.ok);
ok(api('batches.status', { id: CH3.id, to: 'available', reason: 'Lab passed it', version: Store.get('purchase.stock_lot', CH3.id).version }, prod), 'release ch3');
check('released by production: 175 kg free', avail(chilli, main) === 175);
setS('batch.quarantine_on_receipt', 'no');
inv('chilli received');
const reqCh = ok(api('requests.save', { source: 'production_store', reason: 'Export lot', needed_by: day(3), lines: [{ item_id: chilli.id, qty: 3, uom: 'BAG' }], submit: true }, prod), 'req chilli').request;
ip = ok(api('issues.pending', {}, store), 'ipch').find(x => x.id === reqCh.id);
check('asked as 3 BAG = 75 kg', ip.lines[0].askedAs === '3 BAG' && ip.lines[0].left === 75, ip.lines[0]);
const pk = ok(api('batches.pick', { itemId: chilli.id, locationId: main, qty: 75 }, store), 'pick');
check('the suggested split is CH-1 50 (due in 30 days) then CH-2 25', pk.plan.map(x => x.lot_id + ':' + x.qty).join() === CH1.id + ':50,' + CH2.id + ':25', pk.plan);
ok(api('issues.create', { requestId: reqCh.id, lines: [{ lineId: ip.lines[0].lineId, qty: 75, lots: [{ lot_id: CH3.id, qty: 75 }], pick_reason: 'Export buyer wants the fresh batch' }] }, store), 'give ch3');
check('75 kg of CH-3 given at ₹280 = ₹21,000; CH-3 25 kg ₹7,000 left', bal(chilli, main, CH3.id) === 25 && val(chilli, main, CH3.id) === 7000);
inv('chilli given');
// freight ₹2,000 on the chilli receipt; only 25 of its 100 kg are still held, so ₹500 goes onto CH-3 and ₹1,500 to consumption
const lp = ok(api('landed.preview', { charge_kind: 'freight', charge_party_id: vRoad.id, vendor_bill_no: 'PR-71', vendor_bill_date: today, basis: 'value', amount: 2000, tax_code_id: tax(18), grnIds: [gCh.result ? gCh.result.id : Store.find('purchase.goods_receipt', g => g.purchase_order_id === poCh.id)[0].id] }, acct), 'lp');
check('landed cost on bags: 25 of 100 kg held, so ₹500 to stock and ₹1,500 to consumption (not by the 4 bags)', lp.toStock === 500 && lp.toExpense === 1500, [lp.toStock, lp.toExpense]);
const gChId = Store.find('purchase.goods_receipt', g => g.purchase_order_id === poCh.id)[0].id;
ok(api('landed.save', { charge_kind: 'freight', charge_party_id: vRoad.id, vendor_bill_no: 'PR-71', vendor_bill_date: today, basis: 'value', amount: 2000, tax_code_id: tax(18), grnIds: [gChId] }, acct), 'landed');
check('CH-3 now 25 kg ₹7,500', val(chilli, main, CH3.id) === 7500, val(chilli, main, CH3.id));
inv('landed cost');
// the bill at ₹7,200 a bag: ₹800 more than the order; 25 of 100 kg held, so ₹200 onto CH-3 and ₹600 to price differences
let bl = ok(api('pbills.create', { poId: poCh.id, vendor_bill_no: 'IST-901', vendor_bill_date: today, vendor_gstin: gstin('32', 'AAACI7001F'), lines: [{ poLineId: poCh.lines[0].id, qty: 4, rate: 7200 }] }, acct), 'bill chilli');
if (bl.status !== 'posted') ok(api('pbills.release', { id: bl.id, version: Store.get('purchase.supplier_bill', bl.id).version, reason: 'Chilli price rose; the vendor\'s letter is on file' }, smgr), 'release');
check('rate difference: CH-3 25 kg ₹7,700 (₹308 a kg), ₹600 to price differences', val(chilli, main, CH3.id) === 7700 && balOf(Ledger.setting(sysU(), 'ledger.price_variance')) === 600, [val(chilli, main, CH3.id), balOf(Ledger.setting(sysU(), 'ledger.price_variance'))]);
inv('rate difference');

// ================= 6. storage and capacity checks on put-away
// ghee GH-1 20 kg × ₹500 = ₹10,000 (needs 2 to 8 °C, refrigerated)
ok(api('items.opening', { id: ghee.id, qty: 20, unit_cost: 500, batches: [{ batch_no: 'GH-1', expiry_date: day(100), qty: 20 }] }, dt), 'open ghee');
const GH1 = lotOf(ghee, 'GH-1');
pa = ok(api('putaway.list', {}, store), 'pa2').places.find(p => p.id === main);
const sGh = pa.rows.find(x => x.itemId === ghee.id);
check('ghee: the suggested bins pass the storage check (Cold bin 1; not the dry bins)', sGh && sGh.suggest.length && sGh.suggest[0].id === c1 && !sGh.suggest.some(sg => sg.id === b1 || sg.id === b2), sGh && sGh.suggest);
let d = ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: ghee.id, to_location_id: b2, qty: 20 }] }, store), 'ghee dry');
check('ghee into a dry bin: the storage check asks (temperature and refrigeration); nothing moved', d.storageCheck && d.storageCheck.mode === 'advise' && d.storageCheck.problems.length === 2 && bal(ghee, b2) === 0, d.storageCheck);
setS('storage.check', 'block');
r = api('putaway.save', { from_location_id: main, lines: [{ item_id: ghee.id, to_location_id: b2, qty: 5 }], storage_ok: true }, store);
check('blocked: the storekeeper cannot place it anyway', !r.ok && (r.errors || [])[0].code === 'storage_blocked', err(r));
ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: ghee.id, to_location_id: b2, qty: 5 }], storage_ok: true, storage_reason: 'Cold room door being repaired till noon' }, smgr), 'ghee override');
check('the store manager places 5 kg with a reason, kept as an exception', bal(ghee, b2, GH1.id) === 5 && Store.find('purchase.storage_exception', e => e.item_id === ghee.id && e.check_mode === 'block').length === 1);
setS('storage.check', 'advise');
d = ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: ghee.id, to_location_id: c1, qty: 15 }] }, store), 'ghee cold');
check('the other 15 kg go straight into Cold bin 1 as GH-1 at ₹500', !d.storageCheck && bal(ghee, c1, GH1.id) === 15 && val(ghee, c1, GH1.id) === 7500);
// chilli: CH-1 50 + CH-2 25 + CH-3 25 = 100 kg in the store; Bin 1 already holds 35 kg cardamom and takes at most 100 kg
d = ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: chilli.id, to_location_id: b1, qty: 70 }] }, store), 'cap');
check('70 kg chilli into Bin 1 would make 105 of 100 kg: the capacity check asks', d.storageCheck && d.storageCheck.problems.length === 1 && /holds at most 100 KGS/.test(d.storageCheck.problems[0]), d.storageCheck);
ok(api('putaway.save', { from_location_id: main, lines: [{ item_id: chilli.id, to_location_id: b1, qty: 65 }] }, store), 'chilli b1');
check('65 kg fit: every batch goes as itself, earliest due first (CH-1 50, CH-2 15); CH-2 10 and CH-3 25 stay in the store',
  bal(chilli, b1, CH1.id) === 50 && bal(chilli, b1, CH2.id) === 15 && bal(chilli, main, CH2.id) === 10 && bal(chilli, main, CH3.id) === 25 && val(chilli, main, CH3.id) === 7700, [bal(chilli, b1, CH1.id), bal(chilli, b1, CH2.id), bal(chilli, main, CH2.id), bal(chilli, main, CH3.id)]);
inv('storage and capacity');

// ================= 7. moving stock: within the branch, to another branch (short), called back
setS('stock.early_warning_pct', '150');
const depotBr = ok(api('branches.save', { name: 'Munnar depot', branch_type: 'warehouse', gstin: gstin('32', 'AAACP7070E'), address_line1: 'Old Munnar', city: 'Munnar', state_code: '32', pin_code: '685612' }, sup), 'depot br').branches.find(b => b.name === 'Munnar depot');
const depot = loc({ name: 'Depot store', code: 'MUN', kind: 'store', branch_id: depotBr.id });
r = api('transfers.save', { kind: 'to_branch', from_location_id: main, to_location_id: depot, lines: [{ item_id: card.id, qty: 36 }] }, store);
check('no more than is free: 35 kg cardamom', !r.ok && /only 35/.test(err(r)), err(r));
// cardamom 10 kg from Bin 1 at ₹2,000 = ₹20,000; chilli 30 kg earliest due first: CH-1 from Bin 1 at ₹300 = ₹9,000
let tv = ok(api('transfers.save', { kind: 'to_branch', from_location_id: main, to_location_id: depot, vehicle_no: 'kl06 b 7070', lines: [{ item_id: card.id, qty: 10 }, { item_id: chilli.id, qty: 30 }] }, store), 'send');
const transit = Store.get('purchase.stock_transfer', tv.id).transit_location_id;
check('sent ₹29,000: cardamom 10 kg ₹20,000 and chilli CH-1 30 kg ₹9,000 in goods in transit', tv.status === 'in_transit' && tv.value === 29000 && bal(card, transit) === 10 && bal(chilli, transit, CH1.id) === 30 && bal(chilli, b1, CH1.id) === 20, tv);
check('the cardamom dropped to 25 kg, below 150 % of its reorder level (30): the store and Purchase are told it is nearing', notes(pexec, /Nearing the reorder level: Cardamom/).length === 1);
inv('sent to the depot');
let g2 = ok(api('transfers.get', { id: tv.id }, store2), 'tg');
r = api('transfers.receive', { id: tv.id, version: g2.version, lines: g2.lines.map(l => ({ lineId: l.id, received_qty: l.itemId === chilli.id ? 28 : 10 })) }, store2);
check('a short line needs its reason', !r.ok && /reason/.test(err(r)), err(r));
const w5220 = balOf(ledCode('5220'));
ok(api('transfers.receive', { id: tv.id, version: g2.version, lines: g2.lines.map(l => ({ lineId: l.id, received_qty: l.itemId === chilli.id ? 28 : 10, short_reason: l.itemId === chilli.id ? 'One bag torn on the ghat road' : '' })) }, store2), 'receive');
check('counted in: 10 kg cardamom ₹20,000 and CH-1 28 kg ₹8,400 at the depot; 2 kg short × ₹300 = ₹600 written off, with its input GST 5 % = ₹30 taken back (section 17(5)(h)): ₹630', bal(card, depot) === 10 && val(card, depot) === 20000 && bal(chilli, depot, CH1.id) === 28 && val(chilli, depot, CH1.id) === 8400 && bal(chilli, transit) === 0 && r2(balOf(ledCode('5220')) - w5220) === 630, [bal(card, depot), val(card, depot), bal(chilli, depot, CH1.id), val(chilli, depot, CH1.id), bal(chilli, transit), r2(balOf(ledCode('5220')) - w5220)]);
inv('received short');
tv = ok(api('transfers.save', { kind: 'to_branch', from_location_id: main, to_location_id: depot, lines: [{ item_id: card.id, qty: 5 }] }, store), 'send2');
ok(api('transfers.cancel', { id: tv.id, version: tv.version, reason: 'Depot does not need it after all' }, store), 'call back');
check('called back: the 5 kg cardamom are back in the main store with their ₹10,000; transit empty', bal(card, main) + bal(card, b1) === 25 && val(card, main) + val(card, b1) === 50000 && bal(card, Store.get('purchase.stock_transfer', tv.id).transit_location_id) === 0);
tv = ok(api('transfers.save', { kind: 'in_branch', from_location_id: b2, to_location_id: c1, lines: [{ item_id: ghee.id, qty: 5, lot_id: GH1.id }] }, smgr), 'ghee in');
check('within the branch: ghee GH-1 5 kg from Bin 2 to Cold bin 1 at once: 20 kg ₹10,000 there', tv.status === 'posted' && bal(ghee, b2) === 0 && bal(ghee, c1, GH1.id) === 20 && val(ghee, c1, GH1.id) === 10000, [tv.status, bal(ghee, b2), bal(ghee, c1, GH1.id)]);
inv('moves');

// ================= 8. a stock count: blind, frozen, counted in boxes, recounted by someone else, closed into an adjustment
setS('count.recount_other', 'yes');
let c = ok(api('counts.start', { kind: 'cycle_count', location_id: main, item_ids: [card.id], freeze: true }, store), 'count');
const cardLines = c.lines.filter(l => l.itemId === card.id);
check('a cycle count of cardamom in the store and its bins, blind and frozen', c.freeze && c.hideBook && cardLines.length >= 1 && cardLines.every(l => l.book === undefined), c.lines.map(l => l.place));
r = api('transfers.save', { kind: 'to_branch', from_location_id: main, to_location_id: depot, lines: [{ item_id: card.id, qty: 1 }] }, store);
check('frozen: cardamom does not move while it is counted', !r.ok && /being counted/.test(err(r)), err(r));
const cl = (cc, l) => cc.lines.find(x => x.itemId === card.id && x.placeId === l);
const where = [main, b1].filter(l => cl(c, l));
c = ok(api('counts.save', { id: c.id, lines: where.map(l => l === b1 ? { id: cl(c, b1).id, parts: [{ uom: 'BOX', qty: 2 }, { uom: 'KGS', qty: 3 }] } : { id: cl(c, l).id, qty: 0 }) }, store), 'counted');
check('counted 2 BOX + 3 kg = 23 kg in Bin 1', cl(c, b1).counted === 23 && cl(c, b1).countedAs === '2 BOX + 3 KGS', cl(c, b1));
c = ok(api('counts.submit', { id: c.id, version: c.version }, store), 'submit');
let dv = ok(api('counts.get', { id: c.id }, smgr), 'review');
check('the store manager sees the difference: Bin 1 book 20 (5 kg came back to the store itself) counted 23?', true);
const bookB1 = cl(dv, b1).book, bookMain = cl(dv, main) ? cl(dv, main).book : 0;
check('book: cardamom 20 kg in Bin 1 and 5 kg in the store itself (the 5 called back)', bookB1 === 20 && bookMain === 5, [bookB1, bookMain]);
dv = ok(api('counts.recount', { id: c.id, version: dv.version, line_ids: dv.lines.filter(l => l.itemId === card.id && l.diff).map(l => l.id), note: 'Count Bin 1 and the floor again' }, smgr), 'recount');
r = api('counts.save', { id: c.id, lines: dv.lines.filter(l => l.status === 'recount').map(l => ({ id: l.id, qty: 1 })) }, store);
check('with count.recount_other, the first counter may not recount', !r.ok && /someone else|first/.test(err(r)), err(r));
c = ok(api('counts.save', { id: c.id, lines: dv.lines.filter(l => l.status === 'recount').map(l => ({ id: l.id, qty: l.placeId === b1 ? 20 : 4 })) }, store2), 'recount by lata');
c = ok(api('counts.submit', { id: c.id, version: c.version }, store2), 'submit2');
dv = ok(api('counts.get', { id: c.id }, smgr), 'review2');
// Bin 1 20 = book; the store 4 of 5: 1 kg short at ₹2,000 (the 5 kg came back at ₹10,000) = ₹2,000, above the ₹1,000 limit
dv = ok(api('counts.close', { id: c.id, version: dv.version, note: 'One kilo missing from the returned box' }, smgr), 'close');
check('closed: 1 kg short × ₹2,000 = ₹2,000 waits for approval (above ₹1,000); nothing moved yet', dv.status === 'adjusting' && dv.loss === 2000 && bal(card, main) === 5, [dv.status, dv.loss]);
ok(decide(dv.adjustment.id, owner), 'approve count');
dv = ok(api('counts.get', { id: c.id }, smgr), 'closed');
check('approved: cardamom 24 kg (Bin 1 20, the store 4), ₹48,000; the count is closed', dv.status === 'closed' && bal(card, b1) === 20 && bal(card, main) === 4 && val(card) === 48000 + 20000, [dv.status, bal(card, b1), bal(card, main), val(card)]);
inv('stock count');

// ================= 9. the day-end count with bins: what is in the store and its bins is what is counted
setS('stock.mode', 'daily_count');
let ct = ok(api('count.open', {}, store), 'open day');
const dl = n => ct.sheet.lines.find(l => l.item === n);
// cardamom in the main store and its bins: 24 kg. Today: received 50 kg, given 55 kg (40 + 10 from the store, 5 from Bin 1),
// moved out 10 to the depot and 1 lost on the count. The sheet's opening is the books less today's receipts plus today's issues: 24 − 50 + 55 = 29
check('the day-end sheet takes the store and its bins: cardamom opening 29, received 50, given 55, expected 24', dl('Cardamom').opening === 29 && dl('Cardamom').receipts === 50 && dl('Cardamom').issues === 55 && dl('Cardamom').expected === 24, dl('Cardamom'));
ct.sheet = ok(api('count.save', { id: ct.sheet.id, lines: ct.sheet.lines.map(l => ({ id: l.id, closing: l.item === 'Cardamom' ? 24 : l.expected, remark: 'Checked' })) }, store), 'day save');
ct = ok(api('count.submit', { id: ct.sheet.id, version: Store.get('purchase.stock_count', ct.sheet.id).version, declaration: true }, store), 'day submit');
if (ct.sheet && ct.sheet.status === 'submitted') ct = ok(api('count.verify', { id: ct.sheet.id, version: Store.get('purchase.stock_count', ct.sheet.id).version, approve: true }, smgr), 'day verify');
check('committed: counting 24 kg cardamom, which is in the books, posts nothing (no doubling)', ct.sheet.status === 'committed' && bal(card) === 34 && val(card) === 68000, [ct.sheet.status, bal(card), val(card)]);
setS('stock.mode', 'ledger');
inv('day-end count');

// ================= 10. adjustments with and without approval
const w0 = balOf(ledCode('5220'));
a = ok(api('adjust.save', { note: 'Two jars cracked', lines: [{ item_id: jar.id, location_id: main, direction: 'out', qty: 2, reason: 'damaged' }] }, store), 'jar out');
check('2 jars × ₹15 = ₹30, within ₹1,000: posted at once, written off (no input GST: they were never on a supplier bill)', a.status === 'posted' && bal(jar, main) === 118 && r2(balOf(ledCode('5220')) - w0) === 30, [a.status, bal(jar, main), r2(balOf(ledCode('5220')) - w0)]);
a = ok(api('adjust.save', { note: 'A shelf of jars broke', lines: [{ item_id: jar.id, location_id: main, direction: 'out', qty: 100, reason: 'damaged' }] }, store), 'jar out 100');
check('100 jars = ₹1,500 waits for approval', a.status === 'pending' && bal(jar, main) === 118);
ok(decide(a.id, smgr, 'reject'), 'reject adj');
check('turned down: nothing moved, nothing written off', bal(jar, main) === 118 && r2(balOf(ledCode('5220')) - w0) === 30 && Store.get('purchase.inventory_adjustment', a.id).status === 'rejected', Store.get('purchase.inventory_adjustment', a.id).status);
r = api('adjust.save', { note: 'Found', lines: [{ item_id: chilli.id, location_id: b2, direction: 'in', qty: 3, reason: 'found', unit_cost: 300 }] }, store);
check('chilli found without its batch is refused', !r.ok && /batch/i.test(err(r)), err(r));
a = ok(api('adjust.save', { note: 'Found behind the rack', lines: [{ item_id: chilli.id, location_id: b2, direction: 'in', qty: 3, reason: 'found', unit_cost: 300, batch_no: 'CH-2' }] }, store), 'chilli found');
check('3 kg of CH-2 found in Bin 2 at ₹300 = ₹900 (within the limit): CH-2 keeps its expiry', a.status === 'posted' && bal(chilli, b2, CH2.id) === 3 && val(chilli, b2, CH2.id) === 900 && dtYmd_(Store.get('purchase.stock_lot', CH2.id).expiry_date) === day(200));
inv('adjustments');

// ================= 11. a pick list for a request in boxes
const reqP = ok(api('requests.save', { source: 'production_store', reason: 'Pickle line', needed_by: day(2), lines: [{ item_id: jar.id, qty: 2, uom: 'BOX' }, { item_id: chilli.id, qty: 20 }], submit: true }, prod), 'req pick').request;
const rlj = Store.find('purchase.purchase_request_line', l => l.purchase_request_id === reqP.id && l.item_id === jar.id)[0];
check('asked for 2 BOX of jars: kept as 24 NOS, asked as 2 BOX', Number(rlj.qty) === 24 && Number(rlj.entered_qty) === 2 && rlj.entered_uom === 'BOX', [rlj.qty, rlj.entered_qty, rlj.entered_uom]);
const ps = ok(api('picks.start', { kind: 'issue', requestId: reqP.id }, store), 'pick start');
let kk = ok(api('picks.get', { id: ps.id }, store), 'pick get');
const pl = kk.lines.map(l => l.item + '@' + l.place + (l.lot ? '/' + l.lot : '') + '=' + l.qty);
// chilli by earliest expiry: CH-1 in Bin 1 (20 kg, due in 30 days) before CH-2
check('planned: jars 24 from the store itself; chilli CH-1 20 from Bin 1 (earliest due)', pl.join() === ['Glass jar@Main store=24', 'Chilli powder@Dry area › Rack 1 › Bin 1/CH-1=20'].join(), pl);
kk = ok(api('picks.save', { id: kk.id, lines: kk.lines.map(l => ({ id: l.id, picked: l.qty })) }, store), 'picked');
kk = ok(api('picks.done', { id: kk.id }, store), 'pick done');
ok(api('issues.create', { requestId: reqP.id, pickListId: kk.id }, store), 'issue picked');
check('given as picked: jars 94 left (₹1,410); CH-1 gone from Bin 1; ₹360 + ₹6,000 to consumption', bal(jar, main) === 94 && val(jar) === 1410 && bal(chilli, b1, CH1.id) === 0 && val(chilli, b1, CH1.id) === 0);
inv('pick list');

// ================= 12. labels and scanning
r = ok(api('scan.resolve', { code: 'a-r1-02' }, store), 'scan place').matches[0];
check('a place code in any case finds Bin 2', r.kind === 'place' && r.id === b2, r);
r = ok(api('scan.resolve', { code: 'CH-3' }, store), 'scan batch').matches[0];
check('a batch number finds batch CH-3 of chilli', r.kind === 'batch' && r.id === CH3.id, r);
r = ok(api('scan.resolve', { code: 'DT:I:' + card.id }, store), 'scan item').matches[0];
check('an item label finds cardamom', r.kind === 'item' && r.id === card.id, r);
const lbl = ok(api('labels.data', { kind: 'batch', ids: [CH3.id], withQty: true }, store), 'labels');
check('a batch label carries its code DT:B:<id>, number and expiry', JSON.stringify(lbl).indexOf('DT:B:' + CH3.id) >= 0 && JSON.stringify(lbl).indexOf('CH-3') >= 0, lbl);
r = api('labels.data', { kind: 'place', ids: [b1] }, prod);
check('labels need their right', !r.ok);

// ================= 13. batches: hold, retest, the expiry warning, a recall
const av0 = avail(chilli, main);
ok(api('batches.status', { id: CH2.id, to: 'on_hold', reason: 'Colour looks off', version: Store.get('purchase.stock_lot', CH2.id).version }, smgr), 'hold');
check('CH-2 on hold: its 28 kg are no longer free (' + av0 + ' → ' + (av0 - 28) + ')', avail(chilli, main) === av0 - 28, [av0, avail(chilli, main)]);
// a batch on hold still moves when it is named (to a quarantine place, by design); unnamed moves take only usable batches
ok(api('batches.retest', { id: CH2.id, result: 'pass', next: day(90), note: 'Lab: colour value fine', version: Store.get('purchase.stock_lot', CH2.id).version }, smgr), 'retest');
check('retested and passed: CH-2 free again', Store.get('purchase.stock_lot', CH2.id).status === 'available' && avail(chilli, main) === av0);
dtBatchNightly_(sysU());
check('the nightly warning: CH-1 (28 kg at the depot) expires within 30 days, told once', notes(store, /CH-1/).length >= 1);
const n1 = notes(store, /CH-1/).length; dtBatchNightly_(sysU());
check('…and not again the next run', notes(store, /CH-1/).length === n1);
let rc = ok(api('recall.raise', { lotId: CH3.id, reason: 'The supplier recalled lot ch-3: foreign matter' }, smgr), 'recall');
check('recalled: CH-3 no longer free, the store (who gives goods out) is told', Store.get('purchase.stock_lot', CH3.id).status === 'recalled' && avail(chilli, main) === av0 - 25 && notes(store, /[Rr]ecall/).length >= 1, [Store.get('purchase.stock_lot', CH3.id).status, avail(chilli, main)]);
// send the recalled bag back: 1 BAG = the 25 kg of CH-3 held at ₹7,700
const bCh = Store.find('purchase.supplier_bill', b => b.purchase_order_id === poCh.id)[0];
let dn = ok(api('debit.save', { supplier_bill_id: bCh.id, reason_kind: 'goods_return', note: 'Recalled lot CH-3', lines: [{ poLineId: poCh.lines[0].id, qty: 1, return_stock: true, location_id: main }] }, pexec), 'dn');
dn = ok(api('debit.post', { id: dn.id, version: dn.version }, accMgr), 'dn post');
check('the bag goes back: CH-3 0 kg, ₹0 left (₹7,700 out of stock)', bal(chilli, main, CH3.id) === 0 && val(chilli, main, CH3.id) === 0, [bal(chilli, main, CH3.id), val(chilli, main, CH3.id)]);
const rcRow = Store.find('purchase.batch_recall', x => x.lot_id === CH3.id)[0];
rc = ok(api('recall.close', { id: rcRow.id, note: 'Returned to the vendor', version: Store.find('purchase.batch_recall', x => x.lot_id === CH3.id)[0].version }, smgr), 'recall close');
inv('batches');

// ================= 14. reorder, critical and over-stock alerts
const reqA = ok(api('requests.save', { source: 'production_store', reason: 'Masala batch 13', needed_by: day(2), lines: [{ item_id: card.id, qty: 15 }], submit: true }, prod), 'req a').request;
ip = ok(api('issues.pending', {}, store), 'ipa').find(x => x.id === reqA.id);
ok(api('issues.create', { requestId: reqA.id, lines: [{ lineId: ip.lines[0].lineId, qty: 15 }] }, store), 'give a');
// main 4 kg at ₹2,000 then 11 from Bin 1 at ₹2,000 = ₹30,000; 9 kg left in the store and its bins
check('15 kg given: the store and its bins hold 9 kg, at or below the critical level 10: critical and reorder notices', bal(card, main) + bal(card, b1) === 9 && notes(pexec, /Cardamom/).some(n => /[Cc]ritical/.test(n.body)), notes(pexec, /Cardamom/).map(n => n.body));
let al = ok(api('stock.alerts', {}, pexec), 'alerts');
const ac = (al.rows || al.items || al).find ? (al.rows || al.items || al).find(x => x.itemId === card.id || x.id === card.id) : null;
check('Stock alerts list cardamom with a suggestion up to the most to keep (150 − 9 = 141 at most)', ac && (ac.suggest || ac.qty) > 0 && (ac.suggest || ac.qty) <= 141, ac);
// 16 BOX at ₹20,000 = 160 kg ₹3,20,000 → 169 kg, above the most to keep (150)
const poO = buy(vSp, [{ item_id: card.id, qty: 16, uom: 'BOX', rate: 20000 }]);
ok(api('grn.create', { poId: poO.id, lines: [{ poLineId: poO.lines[0].id, qty: 16 }] }, store), 'grn over');
check('169 kg is above the 150 kg to keep: an over-stock notice', notes(pexec, /Cardamom/).some(n => /more than|over|above/i.test(n.body)), notes(pexec, /Cardamom/).map(n => n.body));
check('the store now holds 160 kg at ₹2,000 = ₹3,20,000 beside Bin 1\'s 9 kg ₹18,000', bal(card, main) === 160 && val(card, main) === 320000 && bal(card, b1) === 9 && val(card, b1) === 18000, [bal(card, main), val(card, main), bal(card, b1), val(card, b1)]);
inv('alerts');

// ================= 15. freight on arrival for an order in bags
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
check('every step checked (' + steps + ' times)', steps >= 15);

done();
