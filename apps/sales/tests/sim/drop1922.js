// Drop 19.22: monthly sales targets. Figures by hand: Ravi (sales manager) sets this month's targets: Asha ₹2,000, Vinod ₹1,000.
// Asha's orders are billed: 10 ropes at ₹100 (₹1,000) and 5 at ₹100 (₹500) = ₹1,500 of ₹2,000 = 75 %; Vinod billed nothing (0 %).
// Asha sees only her own row; she may not set targets; a month that is over keeps its targets; 0 clears one.
const { check, signInAs, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {};
const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); return u; };
user('acc', 'Meera', 'meera1922@demo.in', ['ACC_MGR'], '471920'); user('acct', 'Biju', 'biju1922@demo.in', ['ACCOUNTANT'], '582930'); user('store', 'Kumar', 'kumar1922@demo.in', ['STORE_MGR'], '815263');
user('mgr', 'Ravi', 'ravi1922@demo.in', ['SALES_MGR'], '693142'); user('asha', 'Asha', 'asha1922@demo.in', ['SALES_EXEC'], '704152'); user('vinod', 'Vinod', 'vinod1922@demo.in', ['SALES_EXEC'], '715263');
const id = l => Store.find('mdm.user', u => u.login === l)[0].id, asha = id('asha1922@demo.in'), vinod = id('vinod1922@demo.in');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, dt), 'i').item;
ok(api('items.verifyTax', { id: rope.id, version: rope.version }, tok.acct), 'v'); ok(api('items.opening', { id: rope.id, qty: 100, unit_cost: 40 }, tok.store), 'o');
const c = ok(api('parties.save', party({ name: 'Sharma', phone: '9847019221' }), tok.asha), 'c').party; ok(editParty(tok.acc, c.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'cr');
const cid = Store.find('mdm.customer', x => x.party_id === c.id)[0].id;
const sell = qty => { const so = ok(api('orders.save', { customerId: cid, lines: [{ item_id: rope.id, qty }], confirm: true }, tok.asha), 'so').order; ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty }] }, tok.store), 'd'); ok(api('invoices.create', { orderId: so.id }, dt), 'inv'); };
sell(10); sell(5);
const month = dtYmd_(new Date()).slice(0, 7);
let d = ok(api('targets.save', { period: month, rows: [{ userId: asha, amount: 2000 }, { userId: vinod, amount: 1000 }] }, tok.mgr), 'save');
const a = d.rows.find(r => r.userId === asha), v = d.rows.find(r => r.userId === vinod);
check('Asha: ₹1,500 billed of ₹2,000 = 75 %', a.target === 2000 && a.achieved === 1500 && a.pct === 75, a);
check('Vinod: nothing billed of ₹1,000 = 0 %', v.target === 1000 && v.achieved === 0 && v.pct === 0, v);
const mine = ok(api('targets.get', {}, tok.asha), 'mine');
check('Asha sees only her own row, and may not set targets', mine.rows.length === 1 && mine.rows[0].userId === asha && mine.canSet === false && !api('targets.save', { period: month, rows: [{ userId: asha, amount: 1 }] }, tok.asha).ok);
const last = dtYmd_(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)).slice(0, 7);
let r = api('targets.save', { period: last, rows: [{ userId: asha, amount: 500 }] }, tok.mgr);
check('a month that is over keeps its targets', !r.ok && /over/.test(err(r)), err(r));
d = ok(api('targets.save', { period: month, rows: [{ userId: vinod, amount: 0 }] }, tok.mgr), 'clear');
check('0 clears Vinod\'s target; Asha\'s stays', d.rows.find(r => r.userId === vinod).target === 0 && d.rows.find(r => r.userId === asha).target === 2000 && Store.find('sales.sales_target', x => x.user_id === vinod && !x.deleted_at).length === 0);
done();
