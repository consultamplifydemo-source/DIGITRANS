// Drop 19.19: the last price billed to this customer, shown on order lines. Figures by hand: Sharma bought 10 ropes at ₹100 less 5 %
// (₹95), then 4 at ₹100 less 10 % (₹90 each, ₹360): the last price is ₹90 from the second bill. Another customer bought at ₹100; a
// cancelled bill does not count; an item never billed to Sharma has no last price.
const { check, signInAs, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {};
const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); };
user('acc', 'Meera', 'meera1919@demo.in', ['ACC_MGR'], '471920'); user('acct', 'Biju', 'biju1919@demo.in', ['ACCOUNTANT'], '582930'); user('store', 'Kumar', 'kumar1919@demo.in', ['STORE_MGR'], '815263'); user('exec', 'Asha', 'asha1919@demo.in', ['SALES_MGR'], '693142');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
const hook = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Hook', hsn_sac: '7326', rate: 50 }, dt), 'i2').item;
[rope, hook].forEach(i => ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'));
ok(api('items.opening', { id: rope.id, qty: 100, unit_cost: 40 }, tok.store), 'o'); ok(api('items.opening', { id: hook.id, qty: 100, unit_cost: 20 }, tok.store), 'o2');
const cust = (name, phone) => { const c = ok(api('parties.save', party({ name, phone }), tok.exec), 'c').party; ok(editParty(tok.acc, c.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr'); return Store.find('mdm.customer', x => x.party_id === c.id)[0].id; };
const sharma = cust('Sharma', '9847019191'), verma = cust('Verma', '9847019192');
const sell = (cid, item, qty, disc) => { const so = ok(api('orders.save', { customerId: cid, lines: [{ item_id: item.id, qty, manual_discount_pct: disc }], confirm: true }, tok.exec), 'so').order; ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty }] }, tok.store), 'd'); return ok(api('invoices.create', { orderId: so.id }, dt), 'inv'); };
sell(sharma, rope, 10, 5);
const b2 = sell(sharma, rope, 4, 10);
sell(verma, rope, 2, 0);
let r = ok(api('orders.lastPrices', { customerId: sharma }, tok.exec), 'lp').items;
check('Sharma\'s last price for rope is ₹90 a piece, from the second bill', r[rope.id] && r[rope.id].rate === 90 && r[rope.id].qty === 4 && r[rope.id].uom === 'NOS' && r[rope.id].no === b2.no, r[rope.id]);
check('no last price for hooks, never billed to Sharma', !r[hook.id]);
check('Verma\'s last price is his own (₹100)', ok(api('orders.lastPrices', { customerId: verma }, tok.exec), 'lv').items[rope.id].rate === 100);
// a cancelled bill does not count
const inv = Store.find('sales.invoice', x => x.invoice_no === b2.no)[0];
Tx.run('t', Jobs.sysUser(inv.company_id), tx => tx.update('sales.invoice', inv.id, { status: 'cancelled' }));
check('with the second bill cancelled, the last price is ₹95 from the first', ok(api('orders.lastPrices', { customerId: sharma }, tok.exec), 'lp2').items[rope.id].rate === 95);
check('an unknown customer gives nothing', Object.keys(ok(api('orders.lastPrices', { customerId: 'x' }, tok.exec), 'lx').items).length === 0);
done();
