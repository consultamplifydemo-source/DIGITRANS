// Drop 19.3: serial numbers on the bill (screen and PDF) and S/N on the delivery challan. An order of 3 phones sent in two deliveries
// (A3, A4, then A1) and billed after each: the first bill lists A3, A4; the second only A1 (A3 and A4 were on the first bill).
const { check, signInAs, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {}; ok(api('modules.apply', { changes: [{ code: 'SER', on: true }] }, dt), 'on');
const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); };
user('acc', 'Meera', 'meera193@demo.in', ['ACC_MGR'], '471920'); user('acct', 'Biju', 'biju193@demo.in', ['ACCOUNTANT'], '582930'); user('store', 'Kumar', 'kumar193@demo.in', ['STORE_MGR'], '815263'); user('exec', 'Asha', 'asha193@demo.in', ['SALES_EXEC'], '704152');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const ph = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Phone', hsn_sac: '8517', rate: 1000, tracking: 'serial' }, dt), 'i').item;
const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Charger', hsn_sac: '8504', rate: 100 }, dt), 'i2').item;
[ph, rope].forEach(i => ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'));
ok(api('items.opening', { id: ph.id, qty: 4, unit_cost: 100 }, tok.store), 'o'); ok(api('items.opening', { id: rope.id, qty: 10, unit_cost: 20 }, tok.store), 'o2');
const loc = ok(api('serials.home', {}, tok.store), 'h').rows[0].locationId;
ok(api('serials.save', { itemId: ph.id, locationId: loc, serials: 'a1\na2\na3\na4' }, tok.store), 's');
const cu = ok(api('parties.save', party({ name: 'Sharma', phone: '9847019301' }), tok.exec), 'c').party; ok(editParty(tok.acc, cu.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr');
const cid = Store.find('mdm.customer', c => c.party_id === cu.id)[0].id;
const so = ok(api('orders.save', { customerId: cid, lines: [{ item_id: ph.id, qty: 3 }, { item_id: rope.id, qty: 2 }], confirm: true }, tok.exec), 'so').order, ln = so.lines[0].id, ln2 = so.lines[1].id;
const lot = n => Store.find('purchase.stock_lot', l => l.lot_no === n)[0].id;
const d1 = ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: ln, qty: 2, lots: [{ lot_id: lot('A3'), qty: 1 }, { lot_id: lot('A4'), qty: 1 }] }, { soLineId: ln2, qty: 2 }] }, tok.store), 'd1');
const i1 = ok(api('invoices.create', { orderId: so.id }, dt), 'inv1');
let b = ok(api('invoices.get', { id: i1.id || i1.invoice.id }, tok.acc), 'g1');
check('the first bill lists the phones\' serial numbers A3, A4', JSON.stringify(b.lines.find(l => l.item === 'Phone').serials) === '["A3","A4"]', b.lines.map(l => [l.item, l.serials]));
check('…and none for the charger (not kept by serial)', b.lines.find(l => l.item === 'Charger').serials.length === 0);
let m = PDF_BUILD_.tax_invoice({ kind: 'tax_invoice', id: b.id }, Auth.user(tok.acc), dtPdfKind_('tax_invoice', Auth.user(tok.acc)));
check('the bill\'s PDF prints S/N A3, A4 under the phone', m.rows.some(r => /^Phone\nS\/N A3, A4$/.test(r[1])), m.rows.map(r => r[1]));
const dm = PDF_BUILD_.delivery_challan({ kind: 'delivery_challan', id: d1.id || d1.delivery.id }, Auth.user(tok.store), dtPdfKind_('delivery_challan', Auth.user(tok.store)));
check('the delivery challan says S/N for a serial (not Batch)', dm.rows.some(r => /S\/N A3/.test(r[1])) && !dm.rows.some(r => /Batch A3/.test(r[1])), dm.rows.map(r => r[1]));

ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: ln, qty: 1, lots: [{ lot_id: lot('A1'), qty: 1 }] }] }, tok.store), 'd2');
const i2 = ok(api('invoices.create', { orderId: so.id }, dt), 'inv2');
b = ok(api('invoices.get', { id: i2.id || i2.invoice.id }, tok.acc), 'g2');
check('the second bill lists only A1 (A3 and A4 were on the first)', JSON.stringify(b.lines.find(l => l.item === 'Phone').serials) === '["A1"]', b.lines.map(l => [l.item, l.serials]));
done();
