// pstores port: parties are vendors here (no customers or credit limits); the person who may not make items is the lab.
const { check, signInAs, addUser, party, editParty, done, G } = require('./lib.js');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sales = addUser(dt, 'Asha Purchase', '9876543210', ['PURCHASE_EXEC']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const store = addUser(dt, 'Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const lab = addUser(dt, 'Lata Lab', 'lata3@demo.in', ['LAB']), prod = addUser(dt, 'Suresh Production', 'suresh3@demo.in', ['PROD_SUP']);
const tiles = api('me', {}, sales).data.tiles.map(t => t.a + ':' + t.page);
check('purchase tiles open parties and item pages', tiles.includes('party:parties') && tiles.includes('item:items'), tiles);

// ---- vendors (parties with the vendor role)
const base = party({ name: 'Sharma Traders', phone: '98470 12345', gstin: '32ABCDE1234F1Z5', segment: 'wholesaler', state: '29',
  contact: { name: 'Mr Sharma', mobile: { country_code: 'IN', value: '9847012345' } } });
let r = api('parties.save', base, sales);
check('state must match GSTIN', !r.ok && r.errors.some(e => e.field === 'state_code'), r);
base.address.state_code = '32';
r = api('parties.save', { ...base, gstin: '32ABCDE1234' }, sales);
check('bad GSTIN refused', !r.ok && r.errors.some(e => e.field === 'gstin'), r);
r = api('parties.save', base, sales);
check('purchase creates the vendor', r.ok && r.data.party.name === 'Sharma Traders' && r.data.party.vendor && !r.data.party.customer, r);
let cust = r.data.party;
check('PAN derived from GSTIN and masked', cust.pan === '******234F', cust.pan);
check('new vendor unverified', cust.verification === 'unverified');
check('phone stored in international form', cust.phone === '+919847012345' && cust.points[0].value === '9847012345', cust.points);
r = api('parties.save', party({ name: 'Sharma Trading Co', phone: '+91 98470 12345' }), sales);
check('duplicate phone caught', r.ok && r.data.duplicates && r.data.duplicates[0].why === 'phone', r);
r = api('parties.save', party({ name: 'Walk-in Ravi', party_type: 'individual', phone: '9000000001', segment: 'end_consumer', pin: '682001' }), sales);
check('an individual vendor without GSTIN is saved', r.ok && !r.data.party.gstin, r);
r = api('parties.verify', { id: cust.id, version: cust.version }, sales);
check('the purchase executive (its creator) cannot verify', !r.ok, r);
r = api('parties.save', { ...base, name: 'Sharma Traders Kochi', id: cust.id, version: cust.version, address: cust.address, points: cust.points, contact: cust.contact }, sales);
check('the purchase executive may not change the vendor\'s name (pass 1: it was dropped without a word)', !r.ok && r.errors.some(e => e.field === 'name'), r);
r = editParty(accMgr, cust.id, b => { b.name = 'Sharma Traders Kochi'; });
check('the accounts manager changes it', r.ok && r.data.party.name === 'Sharma Traders Kochi', r);
r = api('parties.save', { ...base, name: 'Sharma Traders Kochi', id: cust.id, version: cust.version, address: cust.address, points: cust.points, contact: cust.contact }, sales);
check('a stale edit is refused', !r.ok && r.errors[0].code === 'changed', r);
r = api('parties.get', { id: cust.id }, acct);
r = api('parties.verify', { id: cust.id, version: r.data.party.version }, acct);
check('accountant verifies (not creator)', r.ok && r.data.party.verification === 'verified', r);
r = api('parties.list', { q: 'kochi', role: 'vendor' }, sales);
check('vendor search by city', r.ok && r.data.length === 2, r);

// ---- items
const taxes = api('items.get', {}, dt).data.taxes; const gst18 = taxes.find(t => t.rate === 18).id;
r = api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: gst18, base_uom: 'NOS', rate: 12 }, lab);
check('the lab cannot create items', !r.ok && r.errors[0].code === 'no_access', r);
r = api('items.save', { name: 'Steel bolt M8', hsn_sac: '73181', tax_code_id: gst18, base_uom: 'NOS' }, store);
check('bad HSN refused', !r.ok && r.errors.some(e => e.field === 'hsn_sac'), r);
r = api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: gst18, base_uom: 'NOS', rate: 12, reorder_level: 20 }, store);
check('storekeeper creates item', r.ok && r.data.item.code === 'ITM-0001' && r.data.item.tax_status === 'proposed', r);
const item = r.data.item;
check('no selling price on the item here (pstores)', item.rate === undefined, item.rate);
r = api('items.verifyTax', { id: item.id, version: item.version }, store);
check('creator cannot verify own tax', !r.ok, r);
r = api('items.verifyTax', { id: item.id, version: item.version }, acct);
check('accountant verifies tax', r.ok && r.data.item.tax_status === 'verified', r);
r = api('items.save', { ...r.data.item, hsn_sac: '7317', rate: '' }, store);
check('storekeeper cannot change tax of existing item', !r.ok && r.errors.some(e => e.field === 'hsn_sac'), r);
r = api('items.get', { id: item.id }, dt);
r = api('items.save', { ...r.data.item, purchase_rate: 12 }, dt);
check('admin sets the purchase rate 12', r.ok && Number(r.data.item.purchase_rate) === 12, r);
r = api('items.save', { name: 'Installation visit', kind: 'service', hsn_sac: '998719', tax_code_id: gst18, base_uom: 'OTH', rate: 500 }, dt);
check('service item not stocked', r.ok && r.data.item.is_stocked === false && r.data.item.kind === 'service', r);

// ---- opening stock
r = api('items.opening', { id: item.id, qty: 50, unit_cost: 6.5 }, store);
check('opening stock posted', r.ok && r.data.item.onHand === 50, r);
r = api('items.opening', { id: item.id, qty: 5, unit_cost: 6.5 }, store);
check('second opening refused', !r.ok, r);
r = api('stock.list', {}, prod);
check('production sees stock 50, no value', r.ok && r.data[0].onHand === 50 && r.data[0].value === null, r);
r = api('stock.list', {}, acct);
check('accounts sees value 325', r.ok && r.data[0].value === 325, r);
// journal balance
const fin = Object.values(G.files).find(f => f.name.startsWith('pstores_fin_')).ss;
const jl = fin.getSheetByName('journal_line'), h = jl.data[0];
const dr = jl.data.slice(1).reduce((s, x) => s + Number(x[h.indexOf('debit')] || 0), 0), cr = jl.data.slice(1).reduce((s, x) => s + Number(x[h.indexOf('credit')] || 0), 0);
check('journal balances 325 = 325', dr === 325 && cr === 325, { dr, cr });
const je = fin.getSheetByName('journal_entry'); const vh = je.data[0];
check('voucher numbered JV/2026-27/0001', je.data[1][vh.indexOf('voucher_no')] === 'JV/2026-27/0001', je.data[1][vh.indexOf('voucher_no')]);
r = api('editlog.list', {}, dt);
check('edit log records stock and journal', r.ok && r.data.some(x => x.table === 'purchase.stock_ledger') && r.data.some(x => x.table === 'fin.journal_entry'), r.data && r.data.slice(0, 5));
done();
