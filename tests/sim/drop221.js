// Drop 22.1: the Accounts roles (Accounts Manager, Accountant) make a bill without an order only when purchase is not available to the
// client: the Purchase desk part is off, or the purchase module (C4) is switched off. Those who hold the full billing right
// (sales.invoice.create) keep the direct bill wherever stock is not kept, as in Drop 22. Figures: 1 × ₹1,000 at 18 % = ₹1,180.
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
check('the Accounts Manager and the Accountant hold it', Auth.user(accMgr).canRole('sales.invoice.direct') && Auth.user(acct).canRole('sales.invoice.direct'));
check('neither holds the full billing right', !Auth.user(accMgr).canRole('sales.invoice.create') && !Auth.user(acct).canRole('sales.invoice.create'));

// ---- full system: no direct bill for anyone (stock is kept)
check('full system: not offered to the Accountant', !offered(acct));
let r = bill(acct);
check('full system: refused for the Accountant', !r.ok, msg(r));

// ---- Accounts product: purchase is off
ok(api('parts.apply', { product: 'accounts', reason: 'Accounts only' }, dt), 'accounts');
check('accounts: offered to the Accounts Manager and the Accountant', offered(accMgr) && offered(acct));
check('accounts: the form opens for the Accountant', api('invoices.directLookups', {}, acct).ok);
r = bill(acct);
check('accounts: the Accountant makes the bill: ₹1,180', r.ok && Number((Store.get('sales.invoice', r.data.id) || {}).grand_total) === 1180, msg(r));
r = bill(accMgr);
check('accounts: the Accounts Manager makes the bill', r.ok, msg(r));
check('accounts: the biller keeps it too', offered(biller) && bill(biller).ok);

// ---- Accounts with the Purchase desk on: purchase is available, so the Accounts roles lose it
ok(api('parts.apply', { parts: { desk: true }, reason: 'buying too' }, dt), 'desk on');
check('accounts + desk: not offered to the Accountant or the Accounts Manager', !offered(acct) && !offered(accMgr));
r = bill(acct);
check('accounts + desk: refused for the Accountant (no_access)', refused(r), msg(r));
check('accounts + desk: the form is refused too', refused(api('invoices.directLookups', {}, acct)));
check('accounts + desk: the biller still bills (full billing right)', offered(biller) && bill(biller).ok);
check('accounts + desk: the DigiTrans account still bills', offered(dt) && bill(dt).ok);

// ---- desk on but the purchase module C4 switched off: not available to the client, so the Accounts roles bill again
const sw = Store.find('cfg.module_switch', m => m.company_id === co && m.module_code === 'C4')[0];
Tx.run('t', Auth.user(dt), tx => tx.update('cfg.module_switch', sw.id, { is_on: false }));
check('accounts + desk, C4 switched off: offered to the Accountant', offered(acct));
r = bill(acct);
check('accounts + desk, C4 switched off: the Accountant makes the bill', r.ok, msg(r));
done();
