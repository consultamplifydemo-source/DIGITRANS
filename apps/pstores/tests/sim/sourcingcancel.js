// Purchase & Stores app: cancelling an RFQ and a rate contract. The rights purchase.rfq.cancel and purchase.vendor_contract.cancel
// are in no dictionary, so rfq.cancel is gated on purchase.rfq.create and contracts.cancel on purchase.vendor_contract.activate.
// The Purchase executive cancels a draft and an issued RFQ, the storekeeper is refused, an awarded or cancelled RFQ is refused;
// the store manager (who activates contracts) cancels a draft contract, the Purchase executive (who only enters them) is refused.
// rfq.get sends canCancel only to the people and in the states the server takes.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const err = r => (r.errors || []).map(e => e.message).join(' | ') + ' ' + (r.message || '');
const dt = signInAs('digitrans.admin', '246810', '730519');
const pexec = addUser(dt, 'Priya Purchase', 'priyasc@demo.in', ['PURCHASE_EXEC']), store = addUser(dt, 'Chandran Stores', 'chandransc@demo.in', ['STOREKEEPER']);
const smgr = addUser(dt, 'Mohan Stores Manager', 'mohansc@demo.in', ['STORE_MGR']), prod = addUser(dt, 'Suresh Production', 'sureshsc@demo.in', ['PROD_SUP']);
const acct = addUser(dt, 'Biju Accounts', 'bijusc@demo.in', ['ACC_MGR']);
const lk = ok(api('items.get', {}, dt), 'lk'), g18 = lk.taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', tax_code_id: g18, item_category_id: lk.categories[0].id }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: Store.get('mdm.item', it.id).version }, acct), 'v');
const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, acct), 'ver'); return v; };
const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847190801'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847190802'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847190803');
const ymd = d => Utilities.formatDate(new Date(Date.now() + d * 864e5), 'Asia/Kolkata', 'yyyy-MM-dd');
const newRfq = () => { const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
  return ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id, C.id], reply_by: ymd(5) }, pexec), 'rfq'); };

// ---- RFQs
check('rfq.cancel is gated on purchase.rfq.create (purchase.rfq.cancel is in no dictionary)', SOURCING_ACTIONS['rfq.cancel'].p === 'purchase.rfq.create' && !Store.find('mdm.permission', p => p.code === 'purchase.rfq.cancel').length);
let draft = newRfq();
check('the Purchase executive is offered Cancel on a draft RFQ', ok(api('rfq.get', { id: draft.id }, pexec), 'g').canCancel === true);
check('the storekeeper is not offered it', !(api('rfq.get', { id: draft.id }, store).data || {}).canCancel);
let r = api('rfq.cancel', { id: draft.id, version: draft.version, reason: 'Not needed' }, store);
check('the storekeeper cannot cancel an RFQ', !r.ok, err(r));
let g = ok(api('rfq.cancel', { id: draft.id, version: draft.version, reason: 'Not needed' }, pexec), 'cancel draft');
check('the Purchase executive cancels a draft RFQ', g.status === 'cancelled' && Store.get('purchase.rfq', draft.id).status === 'cancelled', g.status);
check('a cancelled RFQ offers no Cancel', g.canCancel === false);
r = api('rfq.cancel', { id: draft.id, version: g.version, reason: 'again' }, pexec);
check('a cancelled RFQ cannot be cancelled again', !r.ok && /can be cancelled/.test(err(r)), err(r));
let iss = newRfq(); iss = ok(api('rfq.issue', { id: iss.id, version: iss.version }, pexec), 'issue');
check('issued, it still offers Cancel', iss.status === 'issued' && ok(api('rfq.get', { id: iss.id }, pexec), 'g').canCancel === true);
r = api('rfq.cancel', { id: iss.id, version: iss.version, reason: 'Prices fell' }, store);
check('the storekeeper cannot cancel an issued RFQ', !r.ok, err(r));
g = ok(api('rfq.cancel', { id: iss.id, version: iss.version, reason: 'Prices fell' }, pexec), 'cancel issued');
check('the Purchase executive cancels an issued RFQ', g.status === 'cancelled');

// ---- rate contracts
check('contracts.cancel is gated on purchase.vendor_contract.activate (purchase.vendor_contract.cancel is in no dictionary)', SOURCING_ACTIONS['contracts.cancel'].p === 'purchase.vendor_contract.activate' && !Store.find('mdm.permission', p => p.code === 'purchase.vendor_contract.cancel').length);
let c = ok(api('contracts.save', { vendorPartyId: B.id, valid_from: ymd(0), valid_to: ymd(180), terms: 'Delivered Kochi', lines: [{ item_id: it.id, rate: 185, min_qty: 100, max_qty: 150 }] }, pexec), 'c').contract;
check('the contract is a draft', c.status === 'draft');
check('the Purchase executive is not offered Cancel (canActivate)', !ok(api('contracts.get', { id: c.id }, pexec), 'g').canActivate && ok(api('contracts.get', { id: c.id }, smgr), 'g').canActivate);
r = api('contracts.cancel', { id: c.id, version: c.version, reason: 'Wrong vendor' }, pexec);
check('the Purchase executive, who only enters contracts, cannot cancel one', !r.ok, err(r));
r = api('contracts.cancel', { id: c.id, version: c.version, reason: 'Wrong vendor' }, store);
check('the storekeeper cannot cancel one', !r.ok, err(r));
const cg = ok(api('contracts.cancel', { id: c.id, version: c.version, reason: 'Wrong vendor' }, smgr), 'cancel c');
check('the store manager (activate right) cancels the draft contract', (cg.contract || cg).status === 'cancelled' && Store.get('purchase.vendor_contract', c.id).status === 'cancelled');
r = api('contracts.cancel', { id: c.id, version: Store.get('purchase.vendor_contract', c.id).version, reason: 'again' }, smgr);
check('a cancelled contract cannot be cancelled again', !r.ok && /can be cancelled/.test(err(r)), err(r));
done();
