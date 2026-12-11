// Drop 19.9: selling on credit at the counter. Figures by hand: 2 racks at ₹1,000 + 18 % = ₹2,360; ₹360 paid now in cash, ₹2,000
// on credit: the bill stays due ₹2,000 by the customer's 30-day term; the counter's cash is ₹360 and ₹2,000 is shown as credit. Refused:
// with the setting off, for the walk-in customer, for a customer without a credit limit, and over the limit (₹10,000).
const { check, signInAs, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {}; ok(api('modules.apply', { changes: [{ code: 'POS', on: true }] }, dt), 'on');
const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); };
user('sup', 'Ravi Admin', 'ravi199@demo.in', ['CLIENT_SUPER'], '691142'); user('mgr', 'Sunil', 'sunil199@demo.in', ['SALES_MGR'], '693142'); user('a', 'Asha', 'asha199@demo.in', ['SALES_EXEC'], '704152'); user('acc', 'Meera', 'meera199@demo.in', ['ACC_MGR'], '471920'); user('acct', 'Biju', 'biju199@demo.in', ['ACCOUNTANT'], '582930'); user('store', 'Kumar', 'kumar199@demo.in', ['STORE_MGR'], '815263');
const setS = (key, value) => { const s = ok(api('settings.list', {}, tok.sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, tok.sup), 'set ' + key); };
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
const rack = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rack', hsn_sac: '7326', rate: 1000 }, dt), 'i').item; ok(api('items.verifyTax', { id: rack.id, version: rack.version }, tok.acct), 'v');
ok(api('items.opening', { id: rack.id, qty: 50, unit_cost: 600 }, tok.store), 'o');
const walk = ok(api('parties.save', party({ name: 'Counter sales', phone: '9847019900' }), tok.a), 'w').party;
const named = ok(api('parties.save', party({ name: 'Menon Builders', phone: '9847019901' }), tok.a), 'n').party;
const nolimit = ok(api('parties.save', party({ name: 'New Face Traders', phone: '9847019902' }), tok.a), 'nl').party;
const cid = p => Store.find('mdm.customer', c => c.party_id === p.id)[0].id;
const term30 = Store.find('mdm.payment_term', t => Number(t.days) === 30)[0];
ok(editParty(tok.acc, named.id, b => { b.customer.credit_limit = 10000; b.customer.credit_status = 'open'; b.customer.payment_term_id = term30.id; }), 'limit');
ok(api('pos.setup', { customerId: cid(walk), locationId: ok(api('pos.home', { setup: true }, tok.mgr), 'h').placeId }, tok.mgr), 'set');
ok(api('pos.open', { float: 500 }, tok.a), 'open');
let n = 0; const sell = (o) => api('pos.sell', Object.assign({ token: 't' + (++n), lines: [{ item_id: rack.id, qty: 2 }], payments: [{ mode: 'cash', amount: 360 }], onCredit: true, customerId: cid(named) }, o || {}), tok.a);

check('the setting is off to start: the counter does not offer credit, and a credit sale is refused', Config.setting(Store.all('mdm.company')[0].id, 'pos.credit_sales', '') === 'no' && ok(api('pos.home', {}, tok.a), 'h').credit === false && /not switched on/.test(err(sell())));
setS('pos.credit_sales', 'yes');
check('switched on: the counter offers credit', ok(api('pos.home', {}, tok.a), 'h').credit === true);
check('not for the walk-in customer', /not the walk-in customer/.test(err(sell({ customerId: cid(walk) }))));
check('not for a customer without a credit limit', /no credit limit/.test(err(sell({ customerId: cid(nolimit) }))));
const r = ok(sell(), 'credit sale');
const inv = Store.get('sales.invoice', r.invoiceId), oi = Store.find('fin.open_item', o => o.kind === 'invoice' && o.document_no === inv.invoice_no)[0];
check('the bill ₹2,360: ₹360 paid, ₹2,000 still due, part settled', Number(inv.grand_total) === 2360 && Number(oi.balance) === 2000 && oi.status === 'part_settled', [inv.grand_total, oi.balance, oi.status]);
check('…due by the customer\'s 30-day term', Math.round((dtDay_(oi.due_date) - dtDay_(oi.document_date)) / 864e5) === 30);
const s = ok(api('pos.home', {}, tok.a), 'h').session;
check('the counter: cash ₹360, ₹2,000 on credit apart, the drawer should have ₹860', s.by.cash === 360 && s.by.credit === 2000 && s.total === 360 && s.expected === 860, s);
check('the customer owes ₹2,000 in the books', Store.find('fin.open_item', o => o.party_id === named.id && o.side === 'receivable').reduce((t, o) => t + Number(o.balance), 0) === 2000);
check('over the credit limit (₹2,000 due + ₹9,440 > ₹10,000): refused', /Over the credit limit/.test(err(sell({ lines: [{ item_id: rack.id, qty: 8 }], payments: [] }))));
check('all on credit within the limit (₹1,180, nothing paid now): the bill is open', ok(sell({ lines: [{ item_id: rack.id, qty: 1 }], payments: [] }), 'all credit') && Store.find('fin.open_item', o => o.kind === 'invoice' && o.party_id === named.id && o.status === 'open' && Number(o.balance) === 1180).length === 1);
check('paid in full as before, with no credit', ok(sell({ onCredit: false, payments: [{ mode: 'cash', amount: 2360 }] }), 'full'));
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, open items, stock and edit log agree', ic.issues === 0, ic); }
done();
