// Drop 19.7: optional items on quotations. Figures by hand at 18 %: 10 racks at ₹1,000 and 1 desk at ₹2,000 are firm = ₹12,000 +
// ₹2,160 = ₹14,160; 2 lamps at ₹500 are optional (₹1,000 + ₹180), not in the total. The order takes the lamps only when chosen:
// ₹15,340 with them, ₹14,160 without.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts Manager', 'meera197@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju197@demo.in', ['ACCOUNTANT']), mgr = addUser(dt, 'Anil Sales Manager', 'anil197@demo.in', ['SALES_MGR']);
const g18 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id;
const item = (name, rate) => { const i = ok(api('items.save', { name, hsn_sac: '9403', tax_code_id: g18, base_uom: 'NOS', rate }, dt), name).item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return i; };
const rack = item('Steel rack', 1000), lamp = item('Desk lamp', 500), desk = item('Office desk', 2000);
const cp = ok(api('parties.save', party({ name: 'Kochi Offices', phone: '9847019701' }), mgr), 'cust').party, cust = Store.find('mdm.customer', c => c.party_id === cp.id)[0];
ok(editParty(acc, cp.id, b => { b.customer.credit_limit = 1000000; b.customer.credit_status = 'open'; }), 'limit');
const lines = [{ item_id: rack.id, qty: 10 }, { item_id: lamp.id, qty: 2, optional: true }, { item_id: desk.id, qty: 1 }];
const save = (ls, o) => api('cq.save', Object.assign({ customerId: cust.id, lines: ls }, o || {}), mgr);

check('not every line can be optional', /At least one item must be firm/.test(err(save(lines.map(l => Object.assign({}, l, { optional: true }))))));
let q = ok(save(lines, { ready: true }), 'q').quote;
check('the total leaves the lamps out: ₹12,000 + ₹2,160 = ₹14,160', q.taxable === 12000 && q.tax === 2160 && q.total === 14160, [q.taxable, q.tax, q.total]);
check('the lamps are on it, marked optional, priced ₹1,000', q.lines.length === 3 && q.lines[1].optional === true && q.lines[1].taxable === 1000 && !q.lines[0].optional, q.lines.map(l => [l.item, l.optional, l.taxable]));
const m = PDF_BUILD_.quotation({ kind: 'quotation', id: q.id }, Auth.user(mgr), dtPdfKind_('quotation', Auth.user(mgr)));
check('the PDF marks the lamps "Optional: not in the total" and totals ₹14,160', m.rows.some(r => /^Desk lamp\nOptional: not in the total$/.test(r[1])) && m.totals.some(t => t[0] === 'Total' && t[1] === 14160), [m.rows.map(r => r[1]), m.totals]);
let o = ok(api('cq.order', { id: q.id, optional: [q.lines[1].id] }, mgr), 'order with lamps'), so = ok(api('orders.get', { id: o.orderId }, mgr), 'so').order;
check('the customer took the lamps: the order has all three, ₹15,340', so.lines.length === 3 && so.total === 15340, [so.lines.length, so.total]);
const q2 = ok(save(lines, { ready: true }), 'q2').quote;
o = ok(api('cq.order', { id: q2.id }, mgr), 'order without'); so = ok(api('orders.get', { id: o.orderId }, mgr), 'so2').order;
check('no optional item chosen: the order has the firm two, ₹14,160', so.lines.length === 2 && so.total === 14160 && !so.lines.some(l => l.item_id === lamp.id), [so.lines.length, so.total]);
const q3 = ok(save([{ item_id: rack.id, qty: 1 }]), 'plain').quote;
check('a quotation with no optional line is as before', q3.total === 1180 && q3.lines[0].optional === false);
done();
