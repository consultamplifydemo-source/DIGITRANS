// Drop 22.1: the Accounts roles (Accounts Manager, Accountant) make a bill without an order only when purchase is not available to the
// client: the Purchase desk part is off, or the purchase module (C4) is switched off. Those who hold the full billing right
// (sales.invoice.create) keep the direct bill wherever stock is not kept, as in Drop 22. Figures: 1 × ₹1,000 at 18 % = ₹1,180.
// Sales app: purchase is never available here (no Purchase desk part, no C4) and there are no products or parts, so the Accounts
// roles' right counts wherever stock is not kept: inventory (X1) switched off. Auth.user().canRole is the full system's (parts): can().
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const msg = r => (r.errors || []).map(e => (e.code || '') + ':' + (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera221@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju221@demo.in', ['ACCOUNTANT']);
const biller = addUser(dt, 'Asha Billing', 'asha221@demo.in', ['SALES_MGR']);
const head = Store.find('mdm.branch', b => b.company_id === co)[0], today = dtYmd_(dtDay_());
Tx.run('t', Auth.user(accMgr), tx => tx.update('mdm.branch', head.id, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', address_line1: 'KINFRA Park', city: 'Kochi', state_code: '32', pin_code: '682030' }));
const x = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847022191' }), biller), 'party').party;
ok(editParty(accMgr, x.id, b => Object.assign(b.customer, { credit_limit: 100000, credit_status: 'open' })), 'credit');
const cust = Store.find('mdm.customer', c => c.party_id === x.id)[0].id;
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const rack = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Steel rack', hsn_sac: '7326', rate: 1000, mrp: 1500 }, dt), 'item').item;
ok(api('items.verifyTax', { id: rack.id, version: rack.version }, acct), 'verify');
const bill = tok => api('invoices.direct', { customerId: cust, date: today, lines: [{ itemId: rack.id, qty: 1, uom: 'NOS', rate: 1000, discount: 0 }] }, tok);
const offered = tok => ok(api('me', {}, tok), 'me').directBill === true;
const refused = r => !r.ok && r.errors[0].code === 'no_access';

// ---- the right itself
check('the dictionary has sales.invoice.direct', !!Store.find('mdm.permission', p => p.code === 'sales.invoice.direct')[0]);
check('the Accounts Manager and the Accountant hold it', Auth.user(accMgr).can('sales.invoice.direct') && Auth.user(acct).can('sales.invoice.direct'));
check('neither holds the full billing right', !Auth.user(accMgr).can('sales.invoice.create') && !Auth.user(acct).can('sales.invoice.create'));

// ---- stock kept (X1 on, as installed): no direct bill for anyone
check('stock kept: not offered to the Accountant', !offered(acct));
let r = bill(acct);
check('stock kept: refused for the Accountant', !r.ok, msg(r));
check('stock kept: not offered to the biller nor the DigiTrans account', !offered(biller) && !offered(dt));

// ---- stock not kept: X1 switched off by DigiTrans
ok(apiRaw('modules.apply', { changes: [{ code: 'X1', on: false }], reason: 'no stock kept' }, dt), 'X1 off');
check('no stock: offered to the Accounts Manager and the Accountant', offered(accMgr) && offered(acct));
check('no stock: the form opens for the Accountant', api('invoices.directLookups', {}, acct).ok);
r = bill(acct);
check('no stock: the Accountant makes the bill: ₹1,180', r.ok && Number((Store.get('sales.invoice', r.data.id) || {}).grand_total) === 1180, msg(r));
r = bill(accMgr);
check('no stock: the Accounts Manager makes the bill', r.ok, msg(r));
check('no stock: the biller keeps it too', offered(biller) && bill(biller).ok);
check('no stock: the DigiTrans account bills', offered(dt) && bill(dt).ok);
// Sales app: removed, the full system's: the Accounts product with the Purchase desk part on (the Accounts roles lose it) and the
// purchase module C4 switched off (they bill again): there are no parts, and no purchase, in the Sales app.
done();
