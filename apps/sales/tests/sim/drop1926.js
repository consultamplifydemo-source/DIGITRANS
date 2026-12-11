// Drop 19.26: a UPI QR on the bill for what is still due. Figures by hand: 10 ropes at ₹100 + GST 18 % = ₹1,180 due. With the bank
// account printed on bills given the UPI id demo@okaxis, the bill carries upi://pay?pa=demo@okaxis&pn=<company>&am=1180.00&cu=INR&tn=Bill
// <number>. Without a UPI id, or once nothing is due, there is no QR.
const { check, signInAs, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {};
const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); };
user('acc', 'Meera', 'meera1926@demo.in', ['ACC_MGR'], '471920'); user('acct', 'Biju', 'biju1926@demo.in', ['ACCOUNTANT'], '582930'); user('store', 'Kumar', 'kumar1926@demo.in', ['STORE_MGR'], '815263'); user('exec', 'Asha', 'asha1926@demo.in', ['SALES_MGR'], '693142');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
ok(api('items.verifyTax', { id: rope.id, version: rope.version }, tok.acct), 'v'); ok(api('items.opening', { id: rope.id, qty: 100, unit_cost: 40 }, tok.store), 'o');
const c = ok(api('parties.save', party({ name: 'Sharma', phone: '9847019261' }), tok.exec), 'c').party; ok(editParty(tok.acc, c.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr');
const cid = Store.find('mdm.customer', x => x.party_id === c.id)[0].id;
const so = ok(api('orders.save', { customerId: cid, lines: [{ item_id: rope.id, qty: 10 }], confirm: true }, tok.exec), 'so').order;
ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty: 10 }] }, tok.store), 'd');
const bill = ok(api('invoices.create', { orderId: so.id }, dt), 'inv');
const co = Store.all('mdm.company')[0], name = co.trade_name || co.legal_name;
let b = ok(api('invoices.get', { id: bill.id }, tok.exec), 'g');
check('no UPI id on the bank account printed on bills: no QR', b.upi === null);
const ba = Store.find('mdm.bank_account', x => x.account_kind !== 'cash')[0];
Tx.run('t', Jobs.sysUser(co.id), tx => { Store.find('mdm.bank_account', x => x.id !== ba.id && String(x.is_default_receipt) === 'true').forEach(x => tx.update('mdm.bank_account', x.id, { is_default_receipt: false })); tx.update('mdm.bank_account', ba.id, { is_default_receipt: true, upi_id: 'demo@okaxis' }); });
b = ok(api('invoices.get', { id: bill.id }, tok.exec), 'g2');
check('₹1,180 due: the QR asks for 1180.00 to demo@okaxis for this bill', b.upi && b.upi.amount === 1180 && b.upi.id === 'demo@okaxis' && b.upi.link === 'upi://pay?pa=demo%40okaxis&pn=' + encodeURIComponent(String(name).slice(0, 40)) + '&am=1180.00&cu=INR&tn=' + encodeURIComponent('Bill ' + b.no), b.upi);
const oi = Store.find('fin.open_item', x => x.side === 'receivable' && x.kind === 'invoice' && x.document_no === b.no)[0];
Tx.run('t', Jobs.sysUser(co.id), tx => tx.update('fin.open_item', oi.id, { balance: 0 }));
check('nothing due: no QR', ok(api('invoices.get', { id: bill.id }, tok.exec), 'g3').upi === null);
done();
