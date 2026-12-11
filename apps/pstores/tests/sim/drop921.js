// Drop 9.2.1: buying and selling in other units. Stock is kept in the item's base unit (kg); orders, receipts, bills, deliveries
// and returns can be in a bigger unit (a bag of 50 kg). Each line keeps its unit and factor; stock moves at qty × factor and
// rate ÷ factor, so the value never changes. Figures worked by hand.
// Purchase & Stores app: no selling, so no Sell in unit, prices, sales orders, deliveries, bills or returns (sections 5–7, Sales,
// left out); one bag is given to production instead of selling two and taking one back, which leaves the same 50 kg for
// section 8. Section 9 (an old Sell in unit) has nothing to upgrade here.
const { check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const prod = addUser(dt, 'Prakash Production', 'prakash@demo.in', ['PROD_SUP']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const co = () => Store.all('mdm.company')[0];
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), co(), ''); };
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
const onHand = item => Math.round(Store.find('purchase.stock_balance', b => b.item_id === item.id).reduce((s, b) => s + Number(b.on_hand), 0) * 1e4) / 1e4;
const value = item => Math.round(Store.find('purchase.stock_balance', b => b.item_id === item.id).reduce((s, b) => s + Number(b.value), 0) * 100) / 100;
const jsum = (code, side) => { const led = Store.find('mdm.ledger', l => l.code === code)[0]; return Math.round(Store.find('fin.journal_line', l => l.ledger_id === led.id).reduce((s, l) => s + Number(l[side] || 0), 0) * 100) / 100; };
let r;

// ================= 0. set-up
check('dictionary dd-1.23: a factor on purchase order lines (sales order and bill lines are Sales)', /^pstores-/.test(DT.DD_VERSION) &&
  ['purchase.po_line'].every(t => Config.table(t).cols.some(c => c.n === 'factor')) && !Config.has('sales.so_line'));

// ================= 1. the item's units
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g5 = taxes.find(t => t.rate === 5).id;
const base = { name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5 };   // no selling rate or lowest price: Sales
r = api('items.save', Object.assign({}, base, { conversions: [{ uom: 'KGS', factor: 1 }] }), dt);
check('the stock unit cannot be on the list of other units', !r.ok && /base unit already/.test(err(r)), err(r));
r = api('items.save', Object.assign({}, base, { conversions: [{ uom: 'BAG', factor: 50 }, { uom: 'BAG', factor: 25 }] }), dt);
check('a unit cannot be on the list twice', !r.ok && /twice/.test(err(r)), err(r));
r = api('items.save', Object.assign({}, base, { conversions: [{ uom: 'BAG', factor: 0 }] }), dt);
check('a unit needs how many kg it holds', !r.ok && /How many KGS in one BAG/.test(err(r)), err(r));
r = api('items.save', Object.assign({}, base, { conversions: [], purchase_uom: 'BAG' }), dt);
check('Buy in must be the stock unit or one on the list', !r.ok && /BAG is not on the list/.test(err(r)), err(r));
let ig = ok(api('items.save', Object.assign({}, base, { conversions: [{ uom: 'BAG', factor: 50 }, { uom: 'PAC', factor: 0.5 }], purchase_uom: 'BAG' }), dt), 'item');
ok(api('items.verifyTax', { id: ig.item.id, version: ig.item.version }, acct), 'v');
const sugar = Store.get('mdm.item', ig.item.id);
check('saved: stock in kg, bought in bags of 50 (no Sell in unit: Sales)', sugar.base_uom === 'KGS' && sugar.purchase_uom === 'BAG' && !('sales_uom' in sugar) &&
  ig.item.conversions.length === 2 && ig.item.conversions[0].uom === 'PAC' && ig.item.conversions[1].factor === 50, [sugar.purchase_uom, sugar.sales_uom, ig.item.conversions]);
check('the unit list is two rows of the unit conversion table', Store.find('mdm.item_uom_conversion', c => c.item_id === sugar.id).length === 2);
// (the full system checks the selling rate per kg in the price list: Sales)
ig = ok(api('items.get', { id: sugar.id }, dt), 'ig');
check('the item form gets the units with their decimals (BAG counted in whole numbers)', ig.item.purchase_uom === 'BAG' && ig.uoms.find(u => u.code === 'BAG').decimals === 0);
r = ok(api('items.save', { id: sugar.id, version: Store.get('mdm.item', sugar.id).version, name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5 }, dt), 'resave');
check('a save without units keeps them (and Buy in)', Store.find('mdm.item_uom_conversion', c => c.item_id === sugar.id).length === 2 && Store.get('mdm.item', sugar.id).purchase_uom === 'BAG');
r = api('items.save', { id: sugar.id, version: Store.get('mdm.item', sugar.id).version, name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, conversions: [{ uom: 'PAC', factor: 0.5 }] }, dt);
check('the bag cannot be taken off while it is the Buy in unit', !r.ok && /BAG is not on the list/.test(err(r)), err(r));

// ================= 2. buying in bags: a request in kg, an order in bags
const vendor = ok(api('parties.save', party({ name: 'Kerala Sugars', gstin: '32AAACK1234F1Z1', phone: '9847000001', customer: false, vendor: true }), pexec), 'vendor').party;
ok(api('parties.verify', { id: vendor.id, version: Store.get('mdm.party', vendor.id).version }, accMgr), 'verify');
const q = ok(api('requests.save', { source: 'production_store', reason: 'Syrup', needed_by: day(5), lines: [{ item_id: sugar.id, qty: 120 }], submit: true }, prod), 'req').request;
const rl = q.lines[0].id;
const pl = (o) => o.lines[0];
const lk = ok(api('po.get', {}, pexec), 'lk').items.find(i => i.id === sugar.id);
check('the order screen gets the item\'s units and Buy in', lk.buyIn === 'BAG' && lk.units.map(u => u.uom + ':' + u.factor).join() === 'KGS:1,PAC:0.5,BAG:50', lk.units);
r = api('po.save', { vendorPartyId: vendor.id, requestId: q.id, lines: [{ item_id: sugar.id, qty: 3, uom: 'BAG', rate: 2000, request_line_id: rl }] }, pexec);
check('3 bags = 150 kg is more than the 120 kg still to buy', !r.ok && /only 120 KGS still to buy/.test(err(r)), err(r));
r = api('po.save', { vendorPartyId: vendor.id, requestId: q.id, lines: [{ item_id: sugar.id, qty: 1.5, uom: 'BAG', rate: 2000, request_line_id: rl }] }, pexec);
check('bags are counted in whole numbers', !r.ok && /whole numbers/.test(err(r)), err(r));
r = api('po.save', { vendorPartyId: vendor.id, lines: [{ item_id: sugar.id, qty: 2, uom: 'BOX', rate: 2000 }] }, pexec);
check('a unit the item does not have is refused', !r.ok && /BOX is not one of its units/.test(err(r)), err(r));
let po = ok(api('po.save', { vendorPartyId: vendor.id, requestId: q.id, lines: [{ item_id: sugar.id, qty: 2, uom: 'BAG', rate: 2000, request_line_id: rl }] }, pexec), 'po').order;
check('order line: 2 BAG at ₹2,000 a bag, factor 50, ₹4,000 before GST', pl(po).uom === 'BAG' && pl(po).factor === 50 && pl(po).base === 'KGS' && po.taxable === 4000, [pl(po), po.taxable]);
let rq = Store.get('purchase.purchase_request_line', rl);
check('the request counts 100 kg ordered; 20 kg still to buy', Number(rq.ordered_qty) === 100 && dtToBuy_(rq) === 20, rq.ordered_qty);
po = ok(api('po.save', { id: po.id, version: Store.get('purchase.purchase_order', po.id).version, vendorPartyId: vendor.id, requestId: q.id, lines: [{ item_id: sugar.id, qty: 2, uom: 'BAG', rate: 2000, request_line_id: rl }] }, pexec), 'resave');
check('saving the draft again does not count the 100 kg twice', Number(Store.get('purchase.purchase_request_line', rl).ordered_qty) === 100);
const po2 = approvedPo(ok(api('po.save', { vendorPartyId: vendor.id, lines: [{ item_id: sugar.id, qty: 4, rate: 2000 }], submit: true }, pexec), 'po2').order, pexec);
check('a line sent without a unit takes Buy in (BAG)', pl(po2).uom === 'BAG' && pl(po2).factor === 50, pl(po2));
const po3 = ok(api('po.save', { vendorPartyId: vendor.id, lines: [{ item_id: sugar.id, qty: 10, uom: 'KGS', rate: 42 }] }, pexec), 'po3').order;
check('a line can still be in kg (factor 1)', pl(po3).uom === 'KGS' && pl(po3).factor === 1);
check('approved: the item remembers ₹40 a kg (₹2,000 ÷ 50), not ₹2,000', po2.status === 'approved' && Number(Store.get('mdm.item', sugar.id).last_purchase_rate) === 40, [po2.status, Store.get('mdm.item', sugar.id).last_purchase_rate]);

// ================= 3. receiving bags into stock in kg
const gp = ok(api('grn.pending', {}, store), 'gp').find(o => o.id === po2.id);
check('the store sees 4 BAG due, 50 KGS each', gp.lines[0].uom === 'BAG' && gp.lines[0].left === 4 && gp.lines[0].factor === 50 && gp.lines[0].base === 'KGS', gp.lines[0]);
ok(api('grn.create', { poId: po2.id, lines: [{ poLineId: pl(po2).id, qty: 3 }] }, store), 'grn');
check('3 bags received: 150 kg in stock at ₹40 = ₹6,000', onHand(sugar) === 150 && value(sugar) === 6000, [onHand(sugar), value(sugar)]);
const rec = Store.find('purchase.stock_ledger', m => m.item_id === sugar.id && m.movement_type === 'receipt')[0];
check('the movement is 150 kg at ₹40 a kg', Number(rec.qty_in) === 150 && Number(rec.unit_cost) === 40, [rec.qty_in, rec.unit_cost]);
check('journal: stock Dr ₹6,000 / goods received, bill pending Cr ₹6,000', jsum('2310', 'credit') === 6000, jsum('2310', 'credit'));
const pol = Store.get('purchase.po_line', pl(po2).id);
check('the order line counts 3 bags accepted, 1 still due', Number(pol.accepted_qty) === 3 && dtToReceive_(pol) === 1);

// ================= 4. the supplier bill in bags; a debit note sending one bag back
const pb = ok(api('pbills.create', { poId: po2.id, vendor_bill_no: 'KS-101', vendor_bill_date: day(0), lines: [{ poLineId: pol.id, qty: 3 }] }, acct), 'bill');
check('the bill matches in bags: 3 × ₹2,000 = ₹6,000 + GST 5 % = ₹6,300, posted', pb.status === 'posted' && pb.taxable === 6000 && pb.total === 6300, [pb.status, pb.taxable, pb.total]);
const main = dtMainStore_(userOf(smgr));
let dn = ok(api('debit.save', { supplier_bill_id: pb.id, reason_kind: 'goods_return', note: 'One bag wet', lines: [{ poLineId: pol.id, qty: 1, return_stock: true, location_id: main }] }, pexec), 'dn');
check('debit note: 1 bag × ₹2,000 + GST = ₹2,100', dn.taxable === 2000 && dn.total === 2100, [dn.taxable, dn.total]);
ok(api('debit.post', { id: dn.id, version: dn.version }, acct), 'dn post');
check('posting it takes 50 kg (one bag) out of stock: 100 kg, ₹4,000', onHand(sugar) === 100 && value(sugar) === 4000, [onHand(sugar), value(sugar)]);

// ================= 5.–7. (selling in bags, a sales return and prices for the bag are Sales: left out) one bag given to production
const q2 = ok(api('requests.save', { source: 'production_store', reason: 'Syrup', needed_by: day(5), lines: [{ item_id: sugar.id, qty: 50 }], submit: true, confirmDuplicate: true }, prod), 'req2').request;
const ip = ok(api('issues.pending', {}, store), 'ip').find(x => x.id === q2.id);
ok(api('issues.create', { requestId: q2.id, lines: [{ lineId: ip.lines[0].lineId, qty: 1, uom: 'BAG' }] }, store), 'issue');
check('1 bag given: 50 kg leave stock at the ₹40 they came in at: 50 kg, ₹2,000; consumption ₹2,000', onHand(sugar) === 50 && value(sugar) === 2000 && jsum('5300', 'debit') === 2000, [onHand(sugar), value(sugar), jsum('5300', 'debit')]);

// ================= 8. a later change of factor leaves open lines alone
ok(api('items.save', { id: sugar.id, version: Store.get('mdm.item', sugar.id).version, name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, conversions: [{ uom: 'BAG', factor: 25 }, { uom: 'PAC', factor: 0.5 }], purchase_uom: 'BAG' }, dt), 'factor 25');
check('the bag is now 25 kg on the item', ok(api('items.get', { id: sugar.id }, dt), 'g').item.conversions.find(c => c.uom === 'BAG').factor === 25);
ok(api('grn.create', { poId: po2.id, lines: [{ poLineId: pol.id, qty: 1 }] }, store), 'grn last bag');
check('the last bag of the old order still comes in as 50 kg (the line kept its factor): 100 kg', onHand(sugar) === 100 && value(sugar) === 4000, [onHand(sugar), value(sugar)]);
ok(api('items.save', { id: sugar.id, version: Store.get('mdm.item', sugar.id).version, name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, conversions: [{ uom: 'BAG', factor: 25 }], purchase_uom: 'BAG' }, dt), 'drop PAC');
check('a unit taken off the list is soft-deleted', Store.find('mdm.item_uom_conversion', c => c.item_id === sugar.id).length === 1 && Store.all('mdm.item_uom_conversion', true).filter(c => c.item_id === sugar.id).length === 2);

// ================= 9. (an old Sell in unit without a conversion: the app has no Sell in unit and no install from before 9.2.1)
check('lines made before 9.2.1 have no factor and count as 1', dtLineF_({ factor: '' }) === 1 && dtLineF_(null) === 1 && dtLineF_({ factor: 50 }) === 50);

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, stock and edit log agree', ic.issues === 0, ic); }
done();
