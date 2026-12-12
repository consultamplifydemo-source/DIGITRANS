// Drop 19.90 on screen, on a phone in Malayalam. Purchase: Vendors has New vendor beside the registration link, and New vendor opens
// the party form with Vendor ticked; on an order, Date promised by the vendor and Vendor says it is dispatched record what the vendor
// phoned in. A storekeeper sees neither Vendors button.
const { signInAs, addUser, party, approvedPo } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const sup = addUser(dt, 'Ravi Admin', 'ravi1990u@demo.in', ['CLIENT_SUPER']), acc = addUser(dt, 'Meera Accounts', 'meera1990u@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accounts', 'biju1990u@demo.in', ['ACCOUNTANT']);
  const pin = ok(api('users.save', { name: 'Anu Purchase', login: 'anu1990u@demo.in', roles: ['PURCHASE_EXEC'] }, dt), 'u').tempPin, anu = signInAs('anu1990u@demo.in', pin, '583931');
  const spin = ok(api('users.save', { name: 'Kumar Store', login: 'kumar1990u@demo.in', roles: ['STOREKEEPER'] }, dt), 's').tempPin; signInAs('kumar1990u@demo.in', spin, '583932');
  ok(api('user.language', { lang: 'ml' }, anu), 'ml');
  ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item;
  ok(api('items.verifyTax', { id: it.id, version: Store.get('mdm.item', it.id).version }, acct), 'vt');
  const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847001991', customer: false, vendor: true }), anu), 'v').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
  const vend = dtVendorByParty_(V.id); Tx.run('t', Auth.user(sup), tx => tx.update('mdm.vendor', vend.id, { status: 'active' }));
  const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: dtYmd_(dtDay_()), lines: [{ item_id: it.id, qty: 100, rate: 100 }] }, anu), 'po').order.id }, anu), 'submit').order, anu);

  const k = await uikit('1990'), p = k.p;
  p.on('dialog', d => d.accept());
  await k.signIn('anu1990u@demo.in', '583931');
  await k.go('vendors', 1500);
  k.expect('Vendors: New vendor and the registration link, both', !!(await p.$('#v_new')) && !!(await p.$('#vr_link')));
  k.expect('Vendors: the caption is in Malayalam', (await p.textContent('#v_new')).includes('പുതിയ വെണ്ടർ'));
  k.expect('Vendors: fits the phone', await k.fits()); await k.shot('1-vendors');
  await p.click('#v_new'); await k.wait(1500);
  k.expect('New vendor opens the party form with Vendor ticked and Customer not', await p.evaluate(() => S.pf && S.pf.isVendor === true && S.pf.isCustomer !== true && !S.pf.id   /* pstores: no customer role on the form */));
  k.expect('the party form fits the phone', await k.fits()); await k.shot('2-party');

  await p.evaluate(id => openPo(id), po.id); await k.wait(1500);
  k.expect('order: both staff buttons are offered', !!(await p.$('#po_promise')) && !!(await p.$('#po_dnote')));
  await p.click('#po_promise'); await k.wait(500);
  const later = dtYmd_(dtAddDays_(dtDay_(), 15));
  await p.fill('#pp_d0', later); await p.fill('#pp_note', 'Phoned at 11'); await k.shot('3-promise');
  await p.evaluate(() => poPromiseSave()); await k.wait(1200);
  const pr = Store.find('purchase.po_promise', x => x.purchase_order_id === po.id);
  k.expect('the promise is saved as entered by staff', pr.length === 1 && pr[0].source === 'staff' && dtYmd_(pr[0].promised_on) === later, pr);
  await p.click('#po_dnote'); await k.wait(500);
  await p.fill('#dn_veh', 'KL07AB1234'); await p.fill('#dn_q0', '60');
  k.expect('the dispatch form fits the phone', await k.fits()); await k.shot('4-dispatch');
  await p.evaluate(() => poDispNoteSave()); await k.wait(1200);
  const dn = Store.find('purchase.dispatch_notice', x => x.purchase_order_id === po.id);
  k.expect('the dispatch is saved as entered by staff', dn.length === 1 && dn[0].source === 'staff' && dn[0].vehicle_no === 'KL07AB1234', dn);
  k.expect('the order shows it marked as entered by staff', (await k.text()).includes('ജീവനക്കാർ രേഖപ്പെടുത്തിയത്'));
  k.expect('the order fits the phone', await k.fits()); await k.shot('5-order');

  await k.signIn('kumar1990u@demo.in', '583932');
  await k.go('vendors', 1500);
  k.expect('storekeeper: neither Vendors button', !(await p.$('#v_new')) && !(await p.$('#vr_link')));
  await k.done();
})();
