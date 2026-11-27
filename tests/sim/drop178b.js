// Drop 17.8: the Excel templates carry the newer fields: contact people, bank account, payment terms, credit limit, shared credit limit
// and TDS on parties; code, barcode, purchase rate, most to keep, batches, other units, warranty and storage on items; middle name,
// other names, probation and attendance on employees.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, what) => { if (!r.ok) throw new Error(what + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts', 'meera178b@demo.in', ['ACC_MGR']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh178b@demo.in', ['STORE_MGR']);
const sup = addUser(dt, 'Ravi Admin', 'ravi178b@demo.in', ['CLIENT_SUPER']);
const hr = addUser(dt, 'Hema HR', 'hema178b@demo.in', ['HR_MGR']);
const owner = addUser(dt, 'Omana Owner', 'omana178b@demo.in', ['OWNER']);
const imp = (tok, kind, rows) => ok(api('imports.run', { kind, rows, firstRow: 3, fileName: kind + '.xlsx' }, tok), 'import ' + kind);
const bcat = Store.find('mdm.business_category', b => true)[0].name;
const keys = k => ok(api('imports.spec', {}, dt), 'spec').kinds[k].cols.map(c => c.key);

// ================= the templates
check('customer template: contact people, bank account, payment terms, credit limit, shared credit limit', ['contact1_name', 'contact1_deals_with', 'contact2_email', 'bank_account', 'bank_ifsc', 'payment_terms', 'credit_limit', 'shared_credit_limit'].every(k => keys('customers').includes(k)));
check('vendor template: the same people and bank, payment terms and TDS', ['contact1_name', 'bank_account', 'payment_terms', 'tds_code'].every(k => keys('vendors').includes(k)) && !keys('vendors').includes('credit_limit'));
check('item template: code, barcode, purchase rate, most to keep, batches, other units, warranty, storage', ['code', 'barcode', 'purchase_rate', 'max_stock', 'tracking', 'shelf_life_days', 'unit2', 'unit2_factor', 'buy_in', 'sell_in', 'warranty_months', 'store_temp_max_c', 'allergens'].every(k => keys('items').includes(k)));
check('employee template: middle name, other names, probation, attendance', ['middle_name', 'other_names', 'probation_days', 'attendance_mode', 'work_rule', 'shift', 'weekly_off'].every(k => keys('employees').includes(k)));
const sp = ok(api('imports.spec', {}, acc), 'sp').kinds;
check('the choices are filled: payment terms, TDS codes, deals with', sp.customers.cols.find(c => c.key === 'payment_terms').choices.includes('30 days') && sp.vendors.cols.find(c => c.key === 'tds_code').choices.length > 3 && sp.customers.cols.find(c => c.key === 'contact1_deals_with').choices.includes('accounts'));

// ================= customers and vendors
ok(api('creditgroups.save', { name: 'Varkey Group', credit_limit: 500000, members: [] }, acc), 'group');
const cust = { name: 'Varkey Aluva', party_type: 'proprietorship', business_category: bcat, mobile: '9847300001', address_line1: 'Market Road', city: 'Aluva', state: '32', pin_code: '683101', segment: 'wholesaler',
  contact1_name: 'Joseph Varkey', contact1_designation: 'Owner', contact1_deals_with: 'sales', contact1_mobile: '9847300011', contact2_name: 'Mini', contact2_deals_with: 'accounts', contact2_email: 'accounts@varkey.in',
  bank_account: '123456789012', bank_ifsc: 'SBIN0001234', bank_name: 'SBI', payment_terms: '30', credit_limit: '2,00,000'.replace(/,/g, ''), shared_credit_limit: 'Varkey Group' };
let run = imp(sup, 'customers', [cust]);
const pt = Store.find('mdm.party', p => p.name === 'Varkey Aluva')[0], cu = pt && Store.find('mdm.customer', c => c.party_id === pt.id)[0];
check('the Super admin imports the customer', run.ok === 1 && !!cu, run.errors);
const people = Store.find('mdm.party_contact', k => k.party_id === pt.id);
check('…with two contact people, the main one first, each dealing with their documents', people.length === 2 && people.some(k => k.name === 'Joseph Varkey' && dtBool_(k.is_primary) && k.purpose === 'sales') && people.some(k => k.name === 'Mini' && k.purpose === 'accounts'));
check('…their mobile and e-mail kept', Store.find('mdm.party_contact_point', x => x.party_id === pt.id && x.party_contact_id).length === 2);
const bk = Store.find('mdm.party_bank_account', b => b.party_id === pt.id)[0];
check('…a bank account, sealed, last four kept, the holder its name', bk && bk.account_no_last4 === '9012' && bk.holder_name === 'Varkey Aluva' && bk.ifsc === 'SBIN0001234', bk);
check('…30 days, ₹2,00,000 and the shared credit limit', (Store.get('mdm.payment_term', cu.payment_term_id) || {}).name === '30 days' && Number(cu.credit_limit) === 200000 && cu.credit_group_id === Store.find('mdm.credit_group', g => g.name === 'Varkey Group')[0].id);
run = imp(sup, 'customers', [Object.assign({}, cust, { name: 'Varkey Kalamassery', mobile: '9847300002', contact1_mobile: '', contact2_name: '', contact2_email: '', bank_account: '', bank_ifsc: '', payment_terms: '75 days', shared_credit_limit: 'Nobody' })]);
check('a payment term or shared limit not set up is reported', run.ok === 0 && /75 days.{1,2} is not set up/.test(JSON.stringify(run.errors)) && /Nobody.{1,2} is not set up/.test(JSON.stringify(run.errors)), run.errors);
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
  reorder_level: '1000', max_stock: '5000', tracking: 'batch', pick_rule: 'fifo', unit2: 'BAG', unit2_factor: '50', buy_in: 'BAG', sell_in: 'BAG', warranty_months: '', store_rh_max_pct: '60', storage_note: 'Off the floor, on pallets' }]);
const it = Store.find('mdm.item', i => i.name === 'Cement OPC 53')[0];
check('an item with code, barcode, purchase rate and most to keep', run.ok === 1 && it && it.code === 'CEM-53' && String(it.barcode) === '8901234567890' && Number(it.purchase_rate) === 6.5 && Number(it.max_stock) === 5000, run.errors);
check('…kept by batch, oldest first', it.tracking === 'batch' && it.pick_rule === 'fifo');
check('…bought and sold in bags of 50 kg', it.purchase_uom === 'BAG' && it.sales_uom === 'BAG' && Store.find('mdm.item_uom_conversion', c => c.item_id === it.id && c.uom_code === 'BAG' && Number(c.factor) === 50).length === 1);
check('…with its storage conditions', Number(it.store_rh_max_pct) === 60 && it.storage_note === 'Off the floor, on pallets');
run = imp(dt, 'items', [{ name: 'Sand', kind: 'goods', category: cat, hsn_sac: '2505', gst_rate: '5', base_uom: 'KGS', unit2: 'BAG' }]);
check('another unit without how many it holds is reported', run.ok === 0 && /Give both the other unit/.test(JSON.stringify(run.errors)), run.errors);

// ================= employees
imp(hr, 'designations', [{ title: 'Site Engineer', department: 'D5', level: 'L3' }]);
imp(hr, 'positions', [{ designation: 'Site Engineer', title: 'Site Engineer – Aluva', headcount: '2' }]);
ok(api('orgchart.get', {}, owner), 'c').nodes.filter(n => n.status === 'draft').forEach(n => ok(api('positions.approve', { id: n.id }, owner), 'open ' + n.title));
const shift = Store.find('mdm.shift', s => s.code === 'GEN')[0], rule = Store.find('mdm.work_rule', w => w.code === 'GEN' || /office/i.test(w.name))[0];
run = imp(hr, 'employees', [{ first_name: 'Anil', middle_name: 'Kumar', last_name: 'Menon', other_names: 'Anilettan', position: 'Site Engineer – Aluva', employment_type: 'permanent', join_date: '01-11-2026', mobile: '9847300021',
  probation_days: '90', attendance_mode: 'unbound', work_rule: rule.name, shift: 'GEN', weekly_off: 'sun' }]);
const em = Store.find('mdm.employee', e => e.first_name === 'Anil')[0];
check('an employee with middle name and other names', run.ok === 1 && em && em.middle_name === 'Kumar' && em.other_names === 'Anilettan', run.errors);
check('…probation of 90 days ends on 29 Jan 2027', em && Number(em.probation_days) === 90 && dtYmd_(em.probation_end_date) === '2027-01-29', em && [em.probation_days, em.probation_end_date]);
check('…attendance anywhere, the office rule, the general shift, Sundays off', em && em.attendance_mode === 'unbound' && em.work_rule_id === rule.id && em.shift_id === shift.id && em.weekly_off === 'sun');
run = imp(hr, 'employees', [{ first_name: 'Bad', position: 'Site Engineer – Aluva', employment_type: 'permanent', join_date: '01-11-2026', probation_days: '1000', shift: 'NIGHT' }]);
check('a probation over 730 days or a shift not set up is reported', run.ok === 0 && /Probation/.test(JSON.stringify(run.errors)) && /NIGHT.{1,2} is not set up/.test(JSON.stringify(run.errors)), run.errors);
done();
