// Drop 9.2.1: buying and selling in other units. Stock is kept in the item's base unit (kg); orders, receipts, bills, deliveries
// and returns can be in a bigger unit (a bag of 50 kg). Each line keeps its unit and factor; stock moves at qty × factor and
// rate ÷ factor, so the value never changes. Figures worked by hand.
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
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const co = () => Store.all('mdm.company')[0];
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), co(), ''); };
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
const onHand = item => Math.round(Store.find('purchase.stock_balance', b => b.item_id === item.id).reduce((s, b) => s + Number(b.on_hand), 0) * 1e4) / 1e4;
const value = item => Math.round(Store.find('purchase.stock_balance', b => b.item_id === item.id).reduce((s, b) => s + Number(b.value), 0) * 100) / 100;
const jsum = (code, side) => { const led = Store.find('mdm.ledger', l => l.code === code)[0]; return Math.round(Store.find('fin.journal_line', l => l.ledger_id === led.id).reduce((s, l) => s + Number(l[side] || 0), 0) * 100) / 100; };
let r;

// ================= 0. set-up
check('dictionary dd-1.23: a factor on order, sales order and bill lines', Number(DT.DD_VERSION) >= 1.23 &&
  ['purchase.po_line', 'sales.so_line', 'sales.invoice_line'].every(t => Config.table(t).cols.some(c => c.n === 'factor')));

// ================= 1. the item's units
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g5 = taxes.find(t => t.rate === 5).id;
const base = { name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, floor_price: 45 };
r = api('items.save', Object.assign({}, base, { conversions: [{ uom: 'KGS', factor: 1 }] }), dt);
check('the stock unit cannot be on the list of other units', !r.ok && /base unit already/.test(err(r)), err(r));
r = api('items.save', Object.assign({}, base, { conversions: [{ uom: 'BAG', factor: 50 }, { uom: 'BAG', factor: 25 }] }), dt);
check('a unit cannot be on the list twice', !r.ok && /twice/.test(err(r)), err(r));
r = api('items.save', Object.assign({}, base, { conversions: [{ uom: 'BAG', factor: 0 }] }), dt);
check('a unit needs how many kg it holds', !r.ok && /How many KGS in one BAG/.test(err(r)), err(r));
r = api('items.save', Object.assign({}, base, { conversions: [], purchase_uom: 'BAG' }), dt);
check('Buy in must be the stock unit or one on the list', !r.ok && /BAG is not on the list/.test(err(r)), err(r));
let ig = ok(api('items.save', Object.assign({}, base, { conversions: [{ uom: 'BAG', factor: 50 }, { uom: 'PAC', factor: 0.5 }], purchase_uom: 'BAG', sales_uom: 'KGS' }), dt), 'item');
ok(api('items.verifyTax', { id: ig.item.id, version: ig.item.version }, acct), 'v');
const sugar = Store.get('mdm.item', ig.item.id);
check('saved: stock in kg, bought in bags of 50, sold in kg (the base unit is stored as blank)', sugar.base_uom === 'KGS' && sugar.purchase_uom === 'BAG' && sugar.sales_uom === '' &&
  ig.item.conversions.length === 2 && ig.item.conversions[0].uom === 'PAC' && ig.item.conversions[1].factor === 50, [sugar.purchase_uom, sugar.sales_uom, ig.item.conversions]);
check('the unit list is two rows of the unit conversion table', Store.find('mdm.item_uom_conversion', c => c.item_id === sugar.id).length === 2);
check('the selling rate stays per kg in the price list', Store.find('mdm.price_list_item', p => p.item_id === sugar.id)[0].uom_code === 'KGS');
ig = ok(api('items.get', { id: sugar.id }, dt), 'ig');
check('the item form gets the units with their decimals (BAG counted in whole numbers)', ig.item.purchase_uom === 'BAG' && ig.uoms.find(u => u.code === 'BAG').decimals === 0);
r = ok(api('items.save', { id: sugar.id, version: Store.get('mdm.item', sugar.id).version, name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, floor_price: 45 }, dt), 'resave');
check('a save without units keeps them (and Buy in)', Store.find('mdm.item_uom_conversion', c => c.item_id === sugar.id).length === 2 && Store.get('mdm.item', sugar.id).purchase_uom === 'BAG');
r = api('items.save', { id: sugar.id, version: Store.get('mdm.item', sugar.id).version, name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, floor_price: 45, conversions: [{ uom: 'PAC', factor: 0.5 }] }, dt);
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

// ================= 5. selling in bags
const terms = ok(api('parties.get', {}, accMgr), 'lk').terms, t30 = terms.find(t => t.name === '30 days').id;
const cust = ok(api('parties.save', party({ name: 'Sweet Bakers', phone: '9847011111', gstin: '32ABCDE1234F1Z5' }), sales), 'cust').party;
ok(editParty(accMgr, cust.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
const custId = Store.find('mdm.customer', c => c.party_id === cust.id)[0].id;
const ol = ok(api('orders.get', {}, sales), 'ol').items.find(i => i.id === sugar.id);
check('the order screen gets the units with their prices: ₹50 a kg, ₹2,500 a bag, ₹25 a pack', ol.base === 'KGS' && ol.units.find(u => u.uom === 'BAG').rate === 2500 && ol.units.find(u => u.uom === 'PAC').rate === 25 && ol.units[0].rate === 50, ol.units);
r = api('orders.save', { customerId: custId, lines: [{ item_id: sugar.id, qty: 2, uom: 'BOX' }] }, sales);
check('a unit the item does not have is refused on a sales order', !r.ok && /BOX is not one of its units/.test(err(r)), err(r));
let so = ok(api('orders.save', { customerId: custId, lines: [{ item_id: sugar.id, qty: 2, uom: 'BAG' }] }, sales), 'so').order;
check('2 bags at the kg rate × 50 = ₹2,500 a bag: ₹5,000 before GST', so.lines[0].uom === 'BAG' && so.lines[0].factor === 50 && so.taxable === 5000, [so.lines[0], so.taxable]);
r = ok(api('orders.confirm', { id: so.id }, sales), 'confirm');
const sol = Store.find('sales.so_line', l => l.sales_order_id === so.id)[0];
check('confirmed: 2 bags reserved, which holds all 100 kg', Number(sol.reserved_qty) === 2 && Tx.run('t', userOf(smgr), tx => Stock.available(tx, sugar.id, main)) === 0, [sol.reserved_qty]);
const dp = ok(api('deliveries.pending', {}, store), 'dp').find(o => o.id === so.id);
check('the delivery list shows 2 BAG that can go, 50 KGS each', dp.lines[0].canSend === 2 && dp.lines[0].factor === 50 && dp.lines[0].uom === 'BAG', dp.lines[0]);
ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: sol.id, qty: 2 }] }, store), 'deliver');
check('2 bags delivered: 100 kg leave stock; cost of goods ₹4,000', onHand(sugar) === 0 && jsum('5100', 'debit') === 4000, [onHand(sugar), jsum('5100', 'debit')]);
const dl = Store.find('sales.delivery_line', l => l.so_line_id === sol.id)[0];
check('the delivery line is in bags (2) and the reservation is used up', Number(dl.qty) === 2 && Number(Store.get('sales.so_line', sol.id).reserved_qty) === 0 && Store.find('purchase.stock_balance', b => b.item_id === sugar.id).every(b => Number(b.reserved) === 0));
const inv = ok(api('invoices.create', { orderId: so.id }, sales), 'invoice');
const il = Store.find('sales.invoice_line', l => l.invoice_id === inv.id)[0];
check('the bill: 2 BAG at ₹2,500, factor 50 kept; ₹5,250 with GST', il.uom_code === 'BAG' && Number(il.factor) === 50 && Number(il.qty) === 2 && Number(il.rate) === 2500 && inv.total === 5250, [il.uom_code, il.factor, inv.total]);
const pr = ok(api('invoices.get', { id: inv.id }, sales), 'print');
check('the printed bill shows BAG', pr.lines[0].uom === 'BAG', pr.lines[0]);

// ================= 6. a sales return in bags
let cn = ok(api('credit.save', { invoice_id: inv.id, reason_kind: 'goods_return', note: 'Torn bag', lines: [{ invoiceLineId: il.id, qty: 1 }] }, sales), 'cn');
check('credit note: 1 bag × ₹2,500 + GST = ₹2,625', cn.total === 2625, cn.total);
const aw = ok(api('credit.awaited', {}, store), 'aw').find(c => c.id === cn.id);
cn = ok(api('credit.receive', { id: cn.id, version: aw.version, lines: [{ lineId: aw.lines[0].id, qty: 1, condition: 'good', location_id: main }] }, store), 'recv');
ok(api('credit.post', { id: cn.id, version: cn.version }, acct), 'cn post');
check('the bag comes back as 50 kg at the ₹40 it left at: ₹2,000 in stock', onHand(sugar) === 50 && value(sugar) === 2000, [onHand(sugar), value(sugar)]);

// ================= 7. a price for the bag itself; the lowest price per kg
const std = Store.find('mdm.price_list', p => p.company_id === co().id && p.name === 'Standard')[0];
Tx.run('t', Jobs.sysUser(), tx => tx.insert('mdm.price_list_item', { price_list_id: std.id, item_id: sugar.id, uom_code: 'BAG', min_qty: 1, rate: 2400, default_discount_pct: 0, mrp: '' }));
so = ok(api('orders.save', { customerId: custId, lines: [{ item_id: sugar.id, qty: 1, uom: 'BAG' }] }, sales), 'so2').order;
check('a price-list rate for BAG wins over 50 × the kg rate: ₹2,400', so.taxable === 2400 && so.lines[0].list_rate === 2400, [so.taxable, so.lines[0].list_rate]);
check('the kg rate is unchanged by it: 10 kg = ₹500', ok(api('orders.save', { customerId: custId, lines: [{ item_id: sugar.id, qty: 10, uom: 'KGS' }] }, sales), 'so3').order.taxable === 500);
// the lowest price without approval is per kg: ₹47 a kg = ₹2,350 a bag. The sales executive may give up to 5 % discount.
ok(api('items.save', { id: sugar.id, version: Store.get('mdm.item', sugar.id).version, name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, floor_price: 47 }, dt), 'floor 47');
so = ok(api('orders.save', { customerId: custId, lines: [{ item_id: sugar.id, qty: 1, uom: 'BAG', price: 2300 }] }, sales), 'so4').order;
ok(api('orders.confirm', { id: so.id }, sales), 'confirm4');
check('₹2,300 a bag is ₹46 a kg, below the lowest ₹47 (the 4.2 % discount alone is within 5 %): it waits for approval', Store.get('sales.sales_order', so.id).status === 'awaiting_approval', Store.get('sales.sales_order', so.id).status);
so = ok(api('orders.save', { customerId: custId, lines: [{ item_id: sugar.id, qty: 1, uom: 'BAG', price: 2380 }] }, sales), 'so5').order;
ok(api('orders.confirm', { id: so.id }, sales), 'confirm5');
check('₹2,380 a bag (₹47.60 a kg, 0.8 % off) is confirmed at once', Store.get('sales.sales_order', so.id).status === 'confirmed', Store.get('sales.sales_order', so.id).status);

// ================= 8. a later change of factor leaves open lines alone
ok(api('items.save', { id: sugar.id, version: Store.get('mdm.item', sugar.id).version, name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, floor_price: 45, conversions: [{ uom: 'BAG', factor: 25 }, { uom: 'PAC', factor: 0.5 }], purchase_uom: 'BAG' }, dt), 'factor 25');
check('the bag is now 25 kg on the item', ok(api('items.get', { id: sugar.id }, dt), 'g').item.conversions.find(c => c.uom === 'BAG').factor === 25);
ok(api('grn.create', { poId: po2.id, lines: [{ poLineId: pol.id, qty: 1 }] }, store), 'grn last bag');
check('the last bag of the old order still comes in as 50 kg (the line kept its factor): 100 kg', onHand(sugar) === 100 && value(sugar) === 4000, [onHand(sugar), value(sugar)]);
ok(api('items.save', { id: sugar.id, version: Store.get('mdm.item', sugar.id).version, name: 'Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, floor_price: 45, conversions: [{ uom: 'BAG', factor: 25 }], purchase_uom: 'BAG' }, dt), 'drop PAC');
check('a unit taken off the list is soft-deleted', Store.find('mdm.item_uom_conversion', c => c.item_id === sugar.id).length === 1 && Store.all('mdm.item_uom_conversion', true).filter(c => c.item_id === sugar.id).length === 2);

// ================= 9. the upgrade: an old Sell in unit without a conversion keeps factor 1
const tea = ok(api('items.save', { name: 'Tea', base_uom: 'KGS', hsn_sac: '0902', kind: 'goods', tax_code_id: g5, rate: 400 }, dt), 'tea').item;
Tx.run('t', Jobs.sysUser(), tx => tx.update('mdm.item', tea.id, { sales_uom: 'BOX' }));
check('before the upgrade an item could carry a Sell in unit with no conversion', Store.get('mdm.item', tea.id).sales_uom === 'BOX' && dtUomFactor_(Store.get('mdm.item', tea.id), 'BOX') === null);
setupAll(); Store._memo = {};
const tc = Store.find('mdm.item_uom_conversion', c => c.item_id === tea.id);
check('setupAll gives it a BOX conversion with factor 1, so it works as before', tc.length === 1 && tc[0].uom_code === 'BOX' && Number(tc[0].factor) === 1);
setupAll(); Store._memo = {};
check('a second setupAll changes nothing', Store.find('mdm.item_uom_conversion', c => c.item_id === tea.id).length === 1);
check('lines made before 9.2.1 have no factor and count as 1', dtLineF_({ factor: '' }) === 1 && dtLineF_(null) === 1 && dtLineF_({ factor: 50 }) === 50);

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, stock and edit log agree', ic.issues === 0, ic); }
done();
