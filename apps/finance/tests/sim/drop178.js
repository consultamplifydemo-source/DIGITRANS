// Drop 17.8: the item master is the only source of a line's GST; an item's missing fields are named (and blanks of its own
// settings mended) when Accounts checks its tax; shared credit limits for several customers together.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, what) => { if (!r.ok) throw new Error(what + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const fields = r => (r.errors || []).map(e => e.field);
const dt = signInAs('digitrans.admin', '246810', '730519');
const exec = addUser(dt, 'Asha Sales', 'asha178@demo.in', ['SALES_EXEC']);
const accMgr = addUser(dt, 'Meera Accounts', 'meera178@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju178@demo.in', ['ACCOUNTANT']);
const store = addUser(dt, 'Kumar Store', 'kumar178@demo.in', ['STOREKEEPER']);
const today = dtYmd_(dtDay_());
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id, g5 = taxes.find(t => t.rate === 5).id;

// ================= 1. the GST rate comes from the item master
let it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, store), 'item').item;
it = ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'verify').item;
// Finance app: no purchase orders or supplier bills (an expense bill takes its GST code per line from Accounts); the item master's
// rate is checked where items are sold here: the bill without an order.
let lk = ok(api('invoices.directLookups', {}, acct), 'lk').items.find(x => x.id === it.id);
check('the bill screen shows the item master\'s GST rate (18 %), checked', lk.gst === 18 && lk.taxOk === true, lk);
// Accounts notifies a new rate for the HSN code from today: the bill screen follows it
const h = Store.find('mdm.hsn_sac', x => x.code === '7326')[0];
Tx.run('t', Auth.user(acct), tx => tx.update('mdm.hsn_sac', h.id, { next_tax_code_id: g5, next_effective_from: dtDay_() }));
lk = ok(api('invoices.directLookups', {}, acct), 'lk').items.find(x => x.id === it.id);
check('…a rate notified for the item\'s HSN code from today shows at once (5 %)', lk.gst === 5, lk);
Tx.run('t', Auth.user(acct), tx => tx.update('mdm.hsn_sac', h.id, { next_tax_code_id: '', next_effective_from: '' }));
const C0 = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847000188' }), acct), 'c').party;
const bill = ok(api('invoices.direct', { customerId: Store.find('mdm.customer', c => c.party_id === C0.id)[0].id, lines: [{ itemId: it.id, qty: 10, uom: 'NOS', rate: 300, discount: 0, tax_code_id: g5 }] }, acct), 'bill');
const bl = Store.find('sales.invoice_line', l => l.invoice_id === bill.id)[0];
check('the bill takes 18 % from the item master; a rate sent with the line is not used', bl.tax_code_id === g18 && Number(Store.get('sales.invoice', bill.id).grand_total) === 3540, [bl.tax_code_id === g5, Store.get('sales.invoice', bill.id).grand_total]);

// ================= 2. an item's missing fields
let it2 = ok(api('items.save', { name: 'Old cable', hsn_sac: '8544', rate: 50, base_uom: 'MTR', tax_code_id: g18 }, store), 'it2').item;
// as left by an older version: some of the item's own settings blank
const it2r = Store.get('mdm.item', it2.id);
Store.apply('mdm.item', [], [{ id: it2r.id, row: Object.assign({}, it2r, { supply_nature: '', packaging_form: '' }) }]);   // Finance app: no tracking column on the item (batches and serials are the stores') Store._memo = {};
let r = api('items.verifyTax', { id: it2.id, version: Store.get('mdm.item', it2.id).version }, acct);
check('Accounts checks the tax of an item with blank settings of its own: they are filled in, not "This is needed"', r.ok && !Config.table('mdm.item').cols.some(c => c.n === 'tracking') && Store.get('mdm.item', it2.id).packaging_form === 'loose' && Store.get('mdm.item', it2.id).supply_nature === 'single', r.errors);
let it3 = ok(api('items.save', { name: 'Loose wire', hsn_sac: '8544', rate: 20, base_uom: 'MTR', tax_code_id: g18 }, store), 'it3').item;
const it3r = Store.get('mdm.item', it3.id);
Store.apply('mdm.item', [], [{ id: it3r.id, row: Object.assign({}, it3r, { item_category_id: '', hsn_sac: '', tax_status: 'proposed' }) }]); Store._memo = {};
r = api('items.verifyTax', { id: it3.id, version: Store.get('mdm.item', it3.id).version }, acct);
check('…an item with no category or HSN/SAC: refused, naming those fields', !r.ok && fields(r).indexOf('item_category_id') >= 0 && fields(r).indexOf('hsn_sac') >= 0 && Store.get('mdm.item', it3.id).tax_status !== 'verified', r.errors);
r = api('items.save', { name: 'No HSN', hsn_sac: '', base_uom: '', tax_code_id: '' }, store);
check('saving a new item without HSN/SAC, stock unit and GST: refused, each field named', !r.ok && ['hsn_sac', 'tax_code_id', 'base_uom'].every(f => fields(r).indexOf(f) >= 0), r.errors);

// ================= 3. shared credit limits
const mkCust = (o, limit) => { const x = ok(api('parties.save', party(o), exec), 'customer').party; ok(editParty(accMgr, x.id, b => Object.assign(b.customer, { credit_limit: limit, credit_status: 'open' })), 'credit'); return Store.find('mdm.customer', c => c.party_id === x.id)[0]; };
const head = mkCust({ name: 'Varkey Group Head Office', phone: '9847100001', gstin: '32AABCV1234F1Z5', segment: 'wholesaler' }, 0);
const br1 = mkCust({ name: 'Varkey Group Aluva', phone: '9847100002', segment: 'wholesaler' }, 0);
const other = mkCust({ name: 'Other Traders', phone: '9847100003', segment: 'wholesaler' }, 0);
r = api('creditgroups.save', { name: 'Varkey Group', credit_limit: 100000, members: [head.id, br1.id] }, exec);
check('Sales cannot set a shared limit', !r.ok);
let cg = ok(api('creditgroups.save', { name: 'Varkey Group', credit_limit: 100000, members: [head.id, br1.id] }, accMgr), 'cg');
const grp = cg.groups.find(g => g.name === 'Varkey Group');
check('Accounts sets one limit of ₹1,00,000 for the head office and the Aluva branch', grp && grp.limit === 100000 && grp.members.length === 2 && Store.get('mdm.customer', br1.id).credit_group_id === grp.id);
r = api('creditgroups.save', { name: 'Another', credit_limit: 5000, members: [br1.id] }, accMgr);
check('a customer belongs to one shared limit at most', !r.ok && /already in Varkey Group/.test(JSON.stringify(r.errors)), r.errors);
r = api('creditgroups.save', { name: 'varkey group', credit_limit: 5000, members: [] }, accMgr);
check('two shared limits cannot have the same name', !r.ok && fields(r).indexOf('name') >= 0);
check('the party form offers the shared limits', ok(api('parties.get', {}, accMgr), 'lk').creditGroups.some(g => g.id === grp.id));
const item = ok(api('items.save', { name: 'Steel shelf', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'sale item').item;   // 18 %, priced
// Finance app: no orders; the same amounts are bills without an order, which are refused (not held) over the limit, with the
// reason Approvals shows in the full system
const order = (cust, qty) => api('invoices.direct', { customerId: cust.id, lines: [{ itemId: item.id, qty, uom: 'NOS', rate: 500, discount: 0 }] }, acct);
let c1 = order(head, 100);   // 100 × 500 = 50,000 + GST = 59,000
check('the head office is billed ₹59,000: within the shared limit', c1.ok, c1);
let c2 = order(br1, 80);     // 47,200: together 1,06,200 > 1,00,000
check('the Aluva branch\'s ₹47,200: together ₹1,06,200 is over the shared ₹1,00,000, so it is refused', !c2.ok && !Store.find('sales.invoice', i => i.customer_party_id === br1.party_id).length, c2);
const why = (c2.errors || []).map(e => e.message).join();
check('…the reason names the shared limit', why === 'Over the shared credit limit of Varkey Group: ₹106200.00 against ₹100000.00', why);
let c3 = order(other, 80);
check('a customer outside it with no limit and nothing owed is not stopped (as before)', c3.ok, c3);
// the branch's own limit counts too
ok(editParty(accMgr, br1.party_id, b => Object.assign(b.customer, { credit_limit: 10000 })), 'own');
const own = dtCreditCheck_(Auth.user(exec), { customer_party_id: br1.party_id, id: 'x', total_value: 20000 });
check('a member with its own limit (₹10,000) is held on that too, though the group has room (₹79,000 of ₹1,00,000)', own === 'Over the credit limit: ₹20000.00 against ₹10000.00', own);
cg = ok(api('creditgroups.list', {}, accMgr), 'list');
const g2 = cg.groups.find(g => g.id === grp.id);
check('the list shows what the group owes and has on order and what is left', g2.used === 59000 && g2.left === 41000, [g2.used, g2.left]);
// taken out of the group: its own rules again
cg = ok(api('creditgroups.save', { id: grp.id, version: g2.version, name: 'Varkey Group', credit_limit: 100000, members: [head.id] }, accMgr), 'out');
check('a customer taken out of the shared limit', !Store.get('mdm.customer', br1.id).credit_group_id && cg.groups.find(g => g.id === grp.id).members.length === 1);
done();
