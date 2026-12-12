// pstores port: parts 1 and 2 (no customers here).
// Drop 17.8: the item master is the only source of a line's GST; an item's missing fields are named (and blanks of its own
// settings mended) when Accounts checks its tax; shared credit limits for several customers together.
const { check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
const ok = (r, what) => { if (!r.ok) throw new Error(what + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const fields = r => (r.errors || []).map(e => e.field);
const dt = signInAs('digitrans.admin', '246810', '730519');
const accMgr = addUser(dt, 'Meera Accounts', 'meera178@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju178@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya178@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar178@demo.in', ['STOREKEEPER']);
const today = dtYmd_(dtDay_());
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id, g5 = taxes.find(t => t.rate === 5).id;

// ================= 1. the GST rate comes from the item master
let it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, store), 'item').item;
it = ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'verify').item;
let lk = ok(api('po.get', {}, pexec), 'po lk').items.find(x => x.id === it.id);
check('the order screen shows the item master\'s GST rate (18 %), checked', lk.gst === 18 && lk.taxOk === true, lk);
// Accounts notifies a new rate for the HSN code from today: the order screen and the order follow it
const h = Store.find('mdm.hsn_sac', x => x.code === '7326')[0];
Tx.run('t', Auth.user(acct), tx => tx.update('mdm.hsn_sac', h.id, { next_tax_code_id: g5, next_effective_from: dtDay_() }));
lk = ok(api('po.get', {}, pexec), 'po lk').items.find(x => x.id === it.id);
check('…a rate notified for the item\'s HSN code from today shows at once (5 %)', lk.gst === 5, lk);
Tx.run('t', Auth.user(acct), tx => tx.update('mdm.hsn_sac', h.id, { next_tax_code_id: '', next_effective_from: '' }));
const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847000188', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, accMgr), 'verify v');
const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines: [{ item_id: it.id, qty: 10, rate: 300, tax_code_id: g5 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
check('the order took 18 % from the item, not the 5 % sent with the line', Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0].tax_code_id === g18);
ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
const bill = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-188', vendor_bill_date: today, vendor_gstin: '32AAACK1234F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 10, rate: 300, tax_code_id: g5 }] }, acct), 'bill');
const bl = Store.find('purchase.bill_line', l => l.supplier_bill_id === bill.id)[0];
check('the supplier bill takes 18 % from the item master; a rate sent with the line is not used', bl.tax_code_id === g18 && bill.status === 'posted', [bill.status, bl.tax_code_id === g5]);
check('…and the bill is not held for a GST difference', !Store.find('purchase.supplier_bill', b => b.id === bill.id && b.status === 'on_hold').length);

// ================= 2. an item's missing fields
let it2 = ok(api('items.save', { name: 'Old cable', hsn_sac: '8544', rate: 50, base_uom: 'MTR', tax_code_id: g18 }, store), 'it2').item;
// as left by an older version: some of the item's own settings blank
const it2r = Store.get('mdm.item', it2.id);
Store.apply('mdm.item', [], [{ id: it2r.id, row: Object.assign({}, it2r, { tracking: '', supply_nature: '', packaging_form: '' }) }]); Store._memo = {};
let r = api('items.verifyTax', { id: it2.id, version: Store.get('mdm.item', it2.id).version }, acct);
check('Accounts checks the tax of an item with blank settings of its own: they are filled in, not "This is needed"', r.ok && Store.get('mdm.item', it2.id).tracking === 'none' && Store.get('mdm.item', it2.id).supply_nature === 'single', r.errors);
let it3 = ok(api('items.save', { name: 'Loose wire', hsn_sac: '8544', rate: 20, base_uom: 'MTR', tax_code_id: g18 }, store), 'it3').item;
const it3r = Store.get('mdm.item', it3.id);
Store.apply('mdm.item', [], [{ id: it3r.id, row: Object.assign({}, it3r, { item_category_id: '', hsn_sac: '', tax_status: 'proposed' }) }]); Store._memo = {};
r = api('items.verifyTax', { id: it3.id, version: Store.get('mdm.item', it3.id).version }, acct);
check('…an item with no category or HSN/SAC: refused, naming those fields', !r.ok && fields(r).indexOf('item_category_id') >= 0 && fields(r).indexOf('hsn_sac') >= 0 && Store.get('mdm.item', it3.id).tax_status !== 'verified', r.errors);
r = api('items.save', { name: 'No HSN', hsn_sac: '', base_uom: '', tax_code_id: '' }, store);
check('saving a new item without HSN/SAC, stock unit and GST: refused, each field named', !r.ok && ['hsn_sac', 'tax_code_id', 'base_uom'].every(f => fields(r).indexOf(f) >= 0), r.errors);

// pstores: no customers, so no shared credit limits (the full system's part 3).
done();
