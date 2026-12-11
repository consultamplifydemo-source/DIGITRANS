// Shared set-up of the selling tests: users, an item and a customer with credit; sell() bills it. Require lib.js first.
// Finance app: the full system's sales19.js keeps the rope in stock and sells by an order, a delivery and a bill; here there are
// no orders, deliveries or stock, so sell() makes a bill without an order (by the Accountant) at the rope's price, ₹100 a piece:
// the same bill, the same amounts. order() is not offered.
const { signInAs, party, editParty } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
module.exports = function sales19(tag, o) {
  o = o || {};
  const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {}, pin = {};
  const user = (k, name, roles, p) => { const login = k + tag + '@demo.in', u = ok(api('users.save', { name, login, roles }, dt), 'u'); pin[k] = p; tok[k] = signInAs(login, u.tempPin, p); };
  user('acc', 'Meera', ['ACC_MGR'], '471' + tag.slice(-3)); user('acct', 'Biju', ['ACCOUNTANT'], '582' + tag.slice(-3)); user('store', 'Kumar', ['STORE_MGR'], '815' + tag.slice(-3)); user('exec', 'Asha', ['SALES_MGR'], '693' + tag.slice(-3));
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
  ok(api('items.verifyTax', { id: rope.id, version: rope.version }, tok.acct), 'v');
  const customer = (name, phone, limit) => { const c = ok(api('parties.save', party({ name, phone }), tok.exec), 'c').party; ok(editParty(tok.acc, c.id, x => Object.assign(x.customer, { credit_limit: limit == null ? 900000 : limit, credit_status: 'open' })), 'cr'); return { partyId: c.id, id: Store.find('mdm.customer', x => x.party_id === c.id)[0].id }; };
  const cust = customer(o.name || 'Sharma', o.phone || '98470' + tag.padStart(4, '0').slice(-4) + '1', o.limit);
  const sell = (qty, c, extra) => { const r = ok(api('invoices.direct', Object.assign({ customerId: (c || cust).id, lines: [{ itemId: rope.id, qty, uom: 'NOS', rate: 100, discount: 0 }] }, extra || {}), tok.acct), 'bill'); return Object.assign({}, r, { invoice: Store.get('sales.invoice', r.id) }); };
  return { dt, tok, pin, login: k => k + tag + '@demo.in', rope, cust, customer, sell, ok };
};
