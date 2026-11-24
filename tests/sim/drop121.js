// Drop 12.1: reporting tables, on 24 Nov 2026. Figures worked by hand: receipt 100,000 income in June; expenses 40,000 in June and 5,000 in November.
// Stock 100 at 60 = 6,000; 10 sold at 100 = 1,000 in November (cost 600): margin 400, stock 5,400; GST 18 %: to receive 1,180.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
shift = new Real('2026-11-24T10:00:00+05:30').getTime() - Real.now();
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']), acc = addUser(dt, 'Meera Accounts', 'meera@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']), mgr = addUser(dt, 'Anil Sales', 'anil@demo.in', ['SALES_MGR']), exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']), store = addUser(dt, 'Sibi Store', 'sibi@demo.in', ['STOREKEEPER']), hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const co = Store.all('mdm.company')[0].id, led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a), bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
check('dictionary dd-1.53 with its own file', Number(DT.DD_VERSION) >= 1.53 && Config.has('rpt.monthly_fact') && !Config.has('rpt.nothing') && !!Config.files()['rpt|']);
check('tile for managers, not for the storekeeper', tiles(owner).includes('mis') && tiles(mgr).includes('mis') && !tiles(store).includes('mis') && !api('mis.home', {}, store).ok);
const V = (kind, d, l, n) => { const v = ok(api('vouchers.save', { kind, voucher_date: d, narration: 'x', bank_account_id: bank.id, lines: [{ ledger_id: led(l).id, amount: n }] }, acct), 'v'); ok(api('vouchers.post', { id: v.id, version: v.version }, owner), 'p'); };
V('receipt', '2026-06-10', '4900', 100000); V('payment', '2026-06-15', '5530', 40000); V('payment', '2026-11-10', '5530', 5000);
const g18 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id, it = ok(api('items.save', { name: 'Valve', hsn_sac: '848180', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'i').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v'); ok(api('items.opening', { id: it.id, qty: 100, unit_cost: 60 }, dt), 'op');
const c = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), exec), 'c').party; ok(editParty(acc, c.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'l');
const so = ok(api('orders.save', { customerId: Store.find('mdm.customer', x => x.party_id === c.id)[0].id, lines: [{ item_id: it.id, qty: 10, price: 100 }], confirm: true }, exec), 'so').order; ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty: 10 }] }, store), 'd'); ok(api('invoices.create', { orderId: so.id }, exec), 'inv');
let h = ok(api('mis.home', {}, owner), 'h'); check('nothing worked out yet: twelve months missing', h.missing.length === 12 && h.period === '2026-11');
Store._memo = {}; Store.scope(co); const n1 = dtMisNightly_(Jobs.sysUser(co)), n2 = dtMisNightly_(Jobs.sysUser(co)); Store.scope(null); check('at night this month and the last; a second run writes nothing', n1 > 10 && n2 === 0, [n1, n2]);
ok(api('mis.rebuild', { period: '2026-06' }, owner), 'june'); check('a month not yet come is refused', !api('mis.rebuild', { period: '2026-12' }, owner).ok && !api('mis.rebuild', { period: '2010-01' }, owner).ok);
h = ok(api('mis.home', {}, owner), 'h'); const C = k => h.cards.find(x => x.measure === k);
check('sales 1,000, margin 400, stock 5,400, to receive 1,180', C('sales').value === 1000 && C('margin').value === 400 && C('stock').value === 5400 && C('receivable').value === 1180, h.cards.map(x => [x.measure, x.value]));
check('expenses and profit of November', C('expense').value === 5600 && C('income').value === 1000 && C('profit').value === -4600, [C('expense').value, C('income').value, C('profit').value]);
check('June in the trend', C('income').trend[6] === 100000 && C('expense').trend[6] === 40000 && h.missing.length === 9, C('income').trend);
let x = ok(api('mis.get', { measure: 'sales', split: 'customer' }, owner), 'x'); check('by customer', x.rows.length === 1 && x.rows[0].name === 'Sharma Traders' && x.rows[0].total === 1000 && x.rows[0].pct === 100 && x.months.length === 12);
x = ok(api('mis.get', { measure: 'sales', split: 'item' }, owner), 'x'); check('by item with the quantity', x.rows[0].totalQty === 10); x = ok(api('mis.get', { measure: 'expense', split: 'ledger', from: '2026-06', to: '2026-11' }, owner), 'x'); check('expenses by ledger over six months: 45,600', x.sum === 45600 && x.rows[0].total === 45000);
x = ok(api('mis.get', { measure: 'stock', from: '2026-10', to: '2026-11' }, owner), 'x'); check('a closing figure is the last month’s, not a sum', x.sum === 5400);
check('each figure needs its right', ok(api('mis.home', {}, mgr), 'm').cards.every(k => ['sales', 'orders', 'received', 'receivable', 'overdue', 'stock', 'headcount'].includes(k.measure)) && !api('mis.get', { measure: 'profit' }, mgr).ok && !api('mis.get', { measure: 'sales' }, hr).ok && !api('mis.get', { measure: 'sales', split: 'ledger' }, owner).ok);
h = ok(api('mis.viewSave', { name: 'Sales by customer', measure: 'sales', split: 'customer', months: 6, shared: true }, owner), 's'); check('a shared view reaches who may see it', ok(api('mis.home', {}, mgr), 'm').views.length === 1 && !ok(api('mis.home', {}, hr), 'm').views.length && !api('mis.viewDrop', { id: h.views[0].id }, mgr).ok);
ok(api('mis.viewDrop', { id: h.views[0].id, version: h.views[0].version }, owner), 'd'); check('and is dropped by its owner', !ok(api('mis.home', {}, owner), 'm').views.length);
// before setupAll has run the new code must not stop the old screens
const dd = Config.dd(), cut = {}; Object.keys(dd.tables).filter(k => /^rpt\./.test(k)).forEach(k => { cut[k] = dd.tables[k]; delete dd.tables[k]; });
Store._memo = {}; let r = api('pe.month', { period: '2026-11' }, acct); check('without the new tables: home, TDS on bills, the statements and the night’s job still work', api('me', {}, owner).ok && api('fs.get', {}, acc).ok && r.ok === true && (() => { Store.scope(co); try { dtTdKeptAll_(); return dtMisNightly_(Jobs.sysUser(co)) === 0 && dtInvNightly_(Jobs.sysUser(co)) === 0 && dtBorNightly_(Jobs.sysUser(co)) === 0; } finally { Store.scope(null); } })(), r); Object.assign(dd.tables, cut); Store._memo = {};
done();
