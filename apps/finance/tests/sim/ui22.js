// Drop 22's direct bill on screen, on a phone in Hindi (Finance app). The full system's ui22 is about products and parts (the
// Product card on Modules, Purchase desk, Add stock); Finance has no parts and no stock, so only its last part is kept: the
// Accounts Manager makes a bill without an order from Bills (Drop 22.1: the Accounts roles bill directly where there is no
// purchase), the figures as in the full system (2 × ₹100 + 5 % = ₹210, no order), and the DigiTrans account sees the button too.
const { signInAs, party, editParty } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, newPin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u ' + login).tempPin, newPin);
  const lata = mk('Lata Bills', 'lata22u@demo.in', ['ACC_MGR'], '583943');
  const g5 = ok(api('items.get', {}, dt), 'taxes').taxes.find(t => t.rate === 5).id;
  const item = ok(api('items.save', { name: 'Ghee Desk Test', base_uom: 'KGS', hsn_sac: '0405', kind: 'goods', tax_code_id: g5, rate: 100, item_category_id: Store.all('mdm.item_category')[0].id }, dt), 'item').item;
  ok(api('user.language', { lang: 'hi' }, lata), 'hi lata');
  const it2 = Store.get('mdm.item', item.id); ok(api('items.verifyTax', { id: it2.id, version: it2.version }, lata), 'verify ghee');   // Finance app: the DigiTrans account makes the item (no purchase person), so Accounts check its tax
  const buyer = ok(api('parties.save', party({ name: 'Kochi Bakers', phone: '9847022301' }), dt), 'customer').party;
  ok(editParty(dt, buyer.id, b => Object.assign(b.customer, { credit_limit: 50000, credit_status: 'open' })), 'credit');
  const buyerId = Store.find('mdm.customer', c => c.party_id === buyer.id)[0].id;

  const k = await uikit('22'), p = k.p;
  await k.signIn('lata22u@demo.in', '583943');
  await k.go('bills', 1500);
  k.expect('accounts: Bills offers New bill without an order, in Hindi', !!(await p.$('#dbNew')) && (await p.textContent('#dbNew')).includes('बिना ऑर्डर नया बिल'), await p.textContent('#app'));
  await p.click('#dbNew'); await k.wait(1500);
  k.expect('the direct bill form opens', await p.evaluate(() => S.page === 'directBill') && !!(await p.$('#db_cust')) && !!(await p.$('#db_date')));
  await p.selectOption('#db_cust', buyerId); await k.wait(300);
  await p.selectOption('#o_add', item.id); await k.wait(500);
  await p.fill('#lp0', '100'); await p.dispatchEvent('#lp0', 'input');
  await p.evaluate(() => setQty(0, 2)); await k.wait(300);
  await p.fill('#ldn0', 'Ghee for the bakery'); await p.dispatchEvent('#ldn0', 'input');
  k.expect('the line has a description box', !!(await p.$('#ldn0')));
  k.expect('the total shows ₹210 (2 × 100 + 5 %)', (await p.textContent('#osum')).replace(/[,\s]/g, '').includes('210'), await p.textContent('#osum'));
  k.expect('the direct bill form fits the phone', await k.fits()); await k.shot('8-direct-bill');
  p.once('dialog', d => d.accept());
  await p.click('#dbSave'); await k.wait(2000);
  const dinv = Store.find('sales.invoice', x => x.customer_party_id === buyer.id)[0] || {};
  k.expect('the bill is made: ₹210, no order', Number(dinv.grand_total) === 210 && !dinv.sales_order_id, dinv);
  k.expect('its line carries the description', (Store.find('sales.invoice_line', l => l.invoice_id === dinv.id)[0] || {}).description === 'Ghee for the bakery');
  k.expect('the bill opens after saving', await p.evaluate(() => S.page === 'billView'));
  k.expect('the bill fits the phone', await k.fits()); await k.shot('9-direct-bill-made');
  await k.signIn('digitrans.admin', '730519'); await k.go('bills', 1500);
  k.expect('the DigiTrans account sees New bill without an order', !!(await p.$('#dbNew')));
  await k.done();
})();
