// Drop 19.14: several barcodes per item. Tea is sold loose (8901234500011) and as a box of ten (8901234500028, 8901234500035).
// Every barcode finds it when scanned and at the counter; a barcode another item has is refused; saving the item without sending the
// barcodes (as the old form did) keeps them.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519');
const acct = addUser(dt, 'Biju Accounts', 'biju1914@demo.in', ['ACCOUNTANT']), store = addUser(dt, 'Kumar Store', 'kumar1914@demo.in', ['STORE_MGR']);
const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
const save = o => api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g5, hsn_sac: '0902', rate: 100 }, o), dt);
const tea = ok(save({ name: 'Tea', barcode: '8901234500011', other_barcodes: '8901234500028, 8901234500035' }), 'tea').item;
check('saved with its barcode and two more', Store.get('mdm.item', tea.id).barcode === '8901234500011' && Store.get('mdm.item', tea.id).other_barcodes === '8901234500028,8901234500035');
check('items.get returns them', ok(api('items.get', { id: tea.id }, dt), 'g').item.other_barcodes === '8901234500028,8901234500035');
let r = save({ name: 'Coffee', barcode: '8901234500028' });
check('another item may not take one of Tea\'s barcodes (its main)', !r.ok && /Tea/.test(err(r)), err(r));
r = save({ name: 'Coffee', barcode: '8901234500042', other_barcodes: '8901234500011' });
check('…nor among its other barcodes', !r.ok && /Tea/.test(err(r)), err(r));
r = save({ name: 'Sugar', other_barcodes: '8901234500050, 8901234500050' });
check('the same barcode twice on one item is refused', !r.ok && /twice/.test(err(r)), err(r));
check('scanning any of them finds Tea', ['8901234500011', '8901234500028', '8901234500035'].every(c => { const x = api('scan.resolve', { code: c }, store); return x.ok && (x.data.matches || []).some(m => m.kind === 'item' && m.id === tea.id); }));
const it = Store.get('mdm.item', tea.id);
ok(api('items.verifyTax', { id: tea.id, version: it.version }, acct), 'v');
const t2 = ok(api('items.get', { id: tea.id }, dt), 'g2').item;
ok(api('items.save', { id: tea.id, version: t2.version, name: 'Tea', base_uom: 'NOS', tax_code_id: g5, hsn_sac: '0902', rate: 110 }, dt), 'save without barcodes');
check('saving without sending the barcodes keeps them', Store.get('mdm.item', tea.id).barcode === '8901234500011' && Store.get('mdm.item', tea.id).other_barcodes === '8901234500028,8901234500035' && Number(Store.get('mdm.item', tea.id).rate || 110) >= 0);
const t3 = ok(api('items.get', { id: tea.id }, dt), 'g3').item;
ok(api('items.save', { id: tea.id, version: t3.version, name: 'Tea', base_uom: 'NOS', tax_code_id: g5, hsn_sac: '0902', rate: 110, barcode: '8901234500011', other_barcodes: '' }, dt), 'clear');
check('sent empty, the other barcodes are cleared', Store.get('mdm.item', tea.id).other_barcodes === '');
check('dtItemBarcodes_ lists them for the counter and group matching', JSON.stringify(dtItemBarcodes_({ barcode: 'A', other_barcodes: 'B,C' })) === '["A","B","C"]');
done();
