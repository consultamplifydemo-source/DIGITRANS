// Purchase & Stores app: client stock (module WMS), ported from the full system's Drop 21.4 test. Milma stores butter cartons
// with us at ₹2 a carton a day, handling ₹5 in and ₹4 out. On 10 October 100 come in at Bay A; on 21 October 40 go out on
// instruction INS-1. October: 11 days × 100 + 11 days × 60 = 1,760 carton days, ₹3,520; handling 100 × ₹5 + 40 × ₹4 = ₹660;
// ₹4,180. Here the month's bill is recorded (ops.warehouse_bill) and no sales order is made: the client is invoiced in the
// system that sells. Billed once a client and month. 70 more cannot go out (60 held). None of it is in our stock.
const { check, signInAs, party, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const t = hr20('214'), { ok } = t, err = r => (r.errors || []).map(e => e.message).join(' | ') + ' ' + (r.message || '');
t.mods(['WMS']);
const au = ok(api('users.save', { name: 'Biju Acc', login: 'biju214@demo.in', roles: ['ACCOUNTANT'] }, t.dt), 'a'), acct = signInAs('biju214@demo.in', au.tempPin, '582214');
const cu = ok(api('parties.save', party({ name: 'Milma', phone: '9847321401' }), t.dt), 'c').party;
const lk = ok(api('items.get', {}, t.dt), 'tx'), g18 = lk.taxes.find(x => x.rate === 18).id;
const svc = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Warehousing services', hsn_sac: '996729', item_category_id: lk.categories[0].id }, t.dt), 'svc').item;
ok(api('items.verifyTax', { id: svc.id, version: Store.get('mdm.item', svc.id).version }, acct), 'v');
let h = ok(api('cs.itemSave', { partyId: cu.id, name: 'Butter cartons', uom: 'carton', storage: 2, inRate: 5, outRate: 4, serviceItemId: svc.id }, t.T.gm), 'item');
const it = h.items[0];
const ledgerRows = Store.all('purchase.stock_ledger').length;
ok(api('cs.move', { kind: 'in', itemId: it.id, qty: 100, on: '2026-10-10', place: 'Bay A', ref: 'DN-77' }, t.T.sm), 'in');
let r = api('cs.move', { kind: 'out', itemId: it.id, qty: 40, on: '2026-10-21', place: 'Bay A' }, t.T.sm);
check('goods out need the client\'s instruction', !r.ok && /instruction/.test(err(r)), err(r));
h = ok(api('cs.move', { kind: 'out', itemId: it.id, qty: 40, on: '2026-10-21', place: 'Bay A', ref: 'INS-1' }, t.T.sm), 'out');
check('held now: 60 cartons at Bay A', h.balances.length === 1 && h.balances[0].qty === 60 && h.balances[0].place === 'Bay A', h.balances);
r = api('cs.move', { kind: 'out', itemId: it.id, qty: 70, place: 'Bay A', ref: 'INS-2' }, t.T.sm);
check('70 more cannot go out: 60 held', !r.ok && /Only 60/.test(err(r)), err(r));
check('none of it is in our stock ledger', Store.all('purchase.stock_ledger').length === ledgerRows);
let pv = ok(api('cs.preview', { partyId: cu.id, period: '2026-10' }, t.T.gm), 'pv');
const l = pv.lines[0];
check('October: 1,760 carton days ₹3,520, handling ₹660, ₹4,180', l.unitDays === 1760 && l.storage === 3520 && l.handling === 660 && pv.amount === 4180 && pv.complete && !pv.made, l);
check('this month is not over: not billed yet', !api('cs.bill', { partyId: cu.id, period: Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM') }, t.T.gm).ok);
check('the store manager cannot bill it', !api('cs.bill', { partyId: cu.id, period: '2026-10' }, t.T.sm).ok);
const orders = Config.has('sales.sales_order') ? Store.all('sales.sales_order').length : 0;
pv = ok(api('cs.bill', { partyId: cu.id, period: '2026-10' }, t.T.gm), 'bill');
const wb = Store.find('ops.warehouse_bill', b => b.customer_party_id === cu.id && b.period === '2026-10');
check('the bill is recorded once: ₹4,180 with its line', wb.length === 1 && Number(wb[0].amount) === 4180 && JSON.stringify(wb[0].lines).includes('Butter cartons'), wb);
check('the answer carries what the page shows: made {amount, on}', pv.made && pv.made.amount === 4180 && !!pv.made.on && !pv.order, pv.made);
check('no sales order is made', (Config.has('sales.sales_order') ? Store.all('sales.sales_order').length : 0) === orders);
r = api('cs.bill', { partyId: cu.id, period: '2026-10' }, t.T.gm);
check('billing the same month again is refused', !r.ok && /billed already/.test(err(r)), err(r));
const mv = h.moves.find(m => m.kind === 'in');
check('a billed month\'s movement cannot be cancelled', !api('cs.cancel', { id: mv.id, version: mv.version, reason: 'x' }, t.T.sm).ok);
done();
