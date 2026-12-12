// pstores port: the vendor and item templates (no customers or employees here).
// Drop 17.8: the Excel templates carry the newer fields: contact people, bank account, payment terms, credit limit, shared credit limit
// and TDS on parties; code, barcode, purchase rate, most to keep, batches, other units, warranty and storage on items; middle name,
// other names, probation and attendance on employees.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, what) => { if (!r.ok) throw new Error(what + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts', 'meera178b@demo.in', ['ACC_MGR']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh178b@demo.in', ['STORE_MGR']);
const sup = addUser(dt, 'Ravi Admin', 'ravi178b@demo.in', ['CLIENT_SUPER']);
const imp = (tok, kind, rows) => ok(api('imports.run', { kind, rows, firstRow: 3, fileName: kind + '.xlsx' }, tok), 'import ' + kind);
const bcat = Store.find('mdm.business_category', b => true)[0].name;
const keys = k => ok(api('imports.spec', {}, dt), 'spec').kinds[k].cols.map(c => c.key);

// ================= the templates
check('vendor template: the same people and bank, payment terms and TDS', ['contact1_name', 'bank_account', 'payment_terms', 'tds_code'].every(k => keys('vendors').includes(k)) && !keys('vendors').includes('credit_limit'));
// pstores: no selling here, so no Sell in or warranty columns
check('item template: code, barcode, purchase rate, most to keep, batches, other units, storage', ['code', 'barcode', 'purchase_rate', 'max_stock', 'tracking', 'shelf_life_days', 'unit2', 'unit2_factor', 'buy_in', 'store_temp_max_c', 'allergens'].every(k => keys('items').includes(k)));
const sp = ok(api('imports.spec', {}, acc), 'sp').kinds;
check('the choices are filled: payment terms, TDS codes, deals with', sp.vendors.cols.find(c => c.key === 'payment_terms').choices.includes('30 days') && sp.vendors.cols.find(c => c.key === 'tds_code').choices.length > 3 && sp.vendors.cols.find(c => c.key === 'contact1_deals_with').choices.includes('accounts'));

// ================= customers and vendors
// pstores: vendors only (no customer template, credit limits or shared limits here).
const tds = Store.find('mdm.tax_code', t => t.kind === 'tds')[0];
let r = imp(smgr, 'vendors', [{ name: 'Kochi Stores Vendor', party_type: 'company', business_category: bcat, mobile: '9847300004', address_line1: 'Edayar', city: 'Kochi', state: '32', pin_code: '683502', vendor_category: 'goods_supplier', tds_code: Store.find('mdm.tax_code', t => t.kind === 'tds')[0].name }]);
check('the Store manager importing a vendor with an Accounts column filled: refused, naming it', r.ok === 0 && /Only Accounts sets this/.test(JSON.stringify(r.errors)), r.errors);
run = imp(sup, 'vendors', [{ name: 'Kochi Steels', party_type: 'company', business_category: bcat, mobile: '9847300003', address_line1: 'Edayar', city: 'Kochi', state: 'Kerala', pin_code: '683502', vendor_category: 'goods_supplier',
  contact1_name: 'Ravi', contact1_deals_with: 'purchase', contact1_mobile: '9847300013', payment_terms: '30 days', tds_code: tds.name }]);
const vp = Store.find('mdm.party', p => p.name === 'Kochi Steels')[0], vv = vp && Store.find('mdm.vendor', v => v.party_id === vp.id)[0];
check('a vendor with its contact, payment terms and TDS code', run.ok === 1 && vv && vv.tds_tax_code_id === tds.id && (Store.get('mdm.payment_term', vv.payment_term_id) || {}).name === '30 days', run.errors);

// ================= items
const g18 = Store.find('mdm.tax_code', t => t.kind === 'gst' && Number(t.gst_rate) === 18)[0];
const cat = Store.find('mdm.item_category', c => c.name === 'General goods')[0].name;
run = imp(dt, 'items', [{ name: 'Cement OPC 53', kind: 'goods', category: cat, hsn_sac: '2523', gst_rate: '18', base_uom: 'KGS', rate: '8', code: 'CEM-53', barcode: '8901234567890', purchase_rate: '6.5',
  reorder_level: '1000', max_stock: '5000', tracking: 'batch', pick_rule: 'fifo', unit2: 'BAG', unit2_factor: '50', buy_in: 'BAG', store_rh_max_pct: '60', storage_note: 'Off the floor, on pallets' }]);
const it = Store.find('mdm.item', i => i.name === 'Cement OPC 53')[0];
check('an item with code, barcode, purchase rate and most to keep', run.ok === 1 && it && it.code === 'CEM-53' && String(it.barcode) === '8901234567890' && Number(it.purchase_rate) === 6.5 && Number(it.max_stock) === 5000, run.errors);
check('…kept by batch, oldest first', it.tracking === 'batch' && it.pick_rule === 'fifo');
check('…bought in bags of 50 kg', it.purchase_uom === 'BAG' && Store.find('mdm.item_uom_conversion', c => c.item_id === it.id && c.uom_code === 'BAG' && Number(c.factor) === 50).length === 1);
check('…with its storage conditions', Number(it.store_rh_max_pct) === 60 && it.storage_note === 'Off the floor, on pallets');
run = imp(dt, 'items', [{ name: 'Sand', kind: 'goods', category: cat, hsn_sac: '2505', gst_rate: '5', base_uom: 'KGS', unit2: 'BAG' }]);
check('another unit without how many it holds is reported', run.ok === 0 && /Give both the other unit/.test(JSON.stringify(run.errors)), run.errors);

// pstores: no employee template here.
done();
