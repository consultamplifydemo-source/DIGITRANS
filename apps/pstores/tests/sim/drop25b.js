// Drop 25 in the Purchase & Stores app: the real widgets, Purchase, Stores and Accounts. Each summarises the answer of its own screen's
// action as the person; the widgets whose screen is not in this app (Sales, HR, Production and operations, Management, and Accounts'
// cash, receivables, tax due, profit and bank matching) are left out of the registry.
// Figures by hand: purchase orders written straight to the books: PO/25B/1 approved and 6 days late, PO/25B/2 waiting for approval,
// PO/25B/3 approved and due today. Batches of milk powder at ₹200 a kg: A 10 kg expiring in 20 days (₹2,000), B 5 kg in 90 days,
// C 4 kg on hold, D 3 kg expired 2 days ago (₹600). Payables: Kerala Bolts (micro) ₹5,000 due in 3 days, Delta Steel ₹2,000 due 4 days
// ago and ₹3,000 in 20 days: To pay this week ₹7,000 (₹2,000 late + ₹5,000), Kerala Bolts first; ₹10,000 in all. One supplier bill
// on hold, ₹1,180.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const tok = {
  STORE_MGR: addUser(dt, 'Suresh Stores', 'suresh25b@demo.in', ['STORE_MGR']), STOREKEEPER: addUser(dt, 'Ravi Keeper', 'ravi25b@demo.in', ['STOREKEEPER']),
  PURCHASE_EXEC: addUser(dt, 'Priya Purchase', 'priya25b@demo.in', ['PURCHASE_EXEC']), ACC_MGR: addUser(dt, 'Meera Accounts', 'meera25b@demo.in', ['ACC_MGR']),
  ACCOUNTANT: addUser(dt, 'Biju Accountant', 'biju25b@demo.in', ['ACCOUNTANT']), GM: addUser(dt, 'Gita', 'gita25b@demo.in', ['GM']),
  OWNER: addUser(dt, 'Omar Owner', 'omar25b@demo.in', ['OWNER']), HR_EXEC: addUser(dt, 'Hema', 'hema25b@demo.in', ['HR_EXEC'])
};
const asU = t => Auth.user(t), sys = () => asU(dt);
const day = n => dtAddDays_(dtDay_(), n), ymd = n => dtYmd_(day(n));
const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id;
const raw = (table, rows) => { Tx._raw(table, rows.map(r => Object.assign({ id: Utilities.getUuid(), company_id: co, branch_id: br }, r))); Store.forget(table); };

// ---------------- data
const vend = (name, phone, msme) => { const p = ok(api('parties.save', party({ name, phone }), dt), 'v').party; if (msme) Tx.run('test', sys(), tx => tx.update('mdm.party', p.id, { msme_category: msme })); return p.id; };
const kb = vend('Kerala Bolts', '9847100011', 'micro'), ds = vend('Delta Steel', '9847100022');
const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'KGS', hsn_sac: '0402', kind: 'goods', tax_code_id: g5 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.ACCOUNTANT), 'v'); return Store.get('mdm.item', i.id); };
const mp = mk({ name: 'Milk powder', rate: 300, tracking: 'batch_expiry', shelf_life_days: 365 });
ok(api('items.opening', { id: mp.id, qty: 22, unit_cost: 200, batches: [{ batch_no: 'A', expiry_date: ymd(20), qty: 10 }, { batch_no: 'B', expiry_date: ymd(90), qty: 5 }, { batch_no: 'C', expiry_date: ymd(200), qty: 4 }, { batch_no: 'D', expiry_date: ymd(100), qty: 3 }] }, dt), 'opening');
const lot = no => Store.find('purchase.stock_lot', l => l.item_id === mp.id && l.lot_no === no)[0];
ok(api('batches.status', { id: lot('C').id, to: 'on_hold', reason: 'Seal broken', version: lot('C').version }, tok.STORE_MGR), 'hold C');
Tx.run('test', sys(), tx => { tx.update('purchase.stock_lot', lot('D').id, { expiry_date: day(-2) }); });
const pos = [], lines = [];
const po = (no, status, expected, qty, due) => { const id = Utilities.getUuid(); pos.push({ id, po_no: no, po_date: day(-20), vendor_party_id: ds, status, expected_date: day(expected), total_value: 1000, taxable_value: 952.38, tax_total: 47.62 }); lines.push({ purchase_order_id: id, item_id: mp.id, qty, received_qty: 0, delivery_date: day(due), uom: 'KGS', rate: 100 }); };
po('PO/25B/1', 'approved', -6, 10, -6); po('PO/25B/2', 'awaiting_approval', 5, 10, 5); po('PO/25B/3', 'approved', 0, 4, 0);
raw('purchase.purchase_order', pos); raw('purchase.po_line', lines);
const oi = (pty, amt, due, no) => ({ side: 'payable', kind: 'bill', party_id: pty, document_no: no, document_date: day(-30), due_date: day(due), amount: amt, balance: amt, status: 'open' });
raw('fin.open_item', [oi(kb, 5000, 3, 'KB/1'), oi(ds, 2000, -4, 'DS/1'), oi(ds, 3000, 20, 'DS/2')]);
raw('purchase.supplier_bill', [{ bill_no: 'PB/25B/1', vendor_party_id: kb, vendor_bill_no: 'KB-77', vendor_bill_date: day(-2), taxable_value: 1000, tax_total: 180, total_value: 1180, status: 'on_hold', match_status: 'on_hold' }]);

// ---------------- the registry: only widgets whose screen action is in this app
const ids = ['pur_requests', 'pur_waiting', 'pur_late', 'pur_held_bills', 'pur_spend', 'pur_watch', 'pur_trend', 'st_value', 'st_short', 'st_expiry', 'st_on_hold', 'st_gate_today', 'st_issue_waiting', 'st_trend', 'acc_payable', 'acc_held_bills'];
check('the registry holds the 16 widgets of this app, and no other', DASH_WIDGETS_.map(w => w.id).sort().join() === ids.slice().sort().join(), DASH_WIDGETS_.map(w => w.id));
check('every widget opens a screen this page has and has default roles', ids.every(id => { const w = dtDashWidget_(id); return w && w.open && w.open.page && (w.roles || []).length; }));

// ---------------- every widget, every role: allowed exactly when its screen's action lets the person in
const gets = {};
const get = (role, dept, slow) => { const k = role + dept + !!slow; return gets[k] = gets[k] || ok(api('dash.get', { dept, slow: !!slow }, tok[role]), 'get ' + role + dept); };
const bad = [];
Object.keys(tok).forEach(role => {
  const u = asU(tok[role]);
  ids.forEach(id => {
    const w = dtDashWidget_(id);
    let guard = true; try { dtDashCall_(u, w.src, dtDashParams_(w, u), {}); } catch (e) { if (e.code === 'no_access') guard = false; else bad.push(role + ' ' + id + ' threw ' + e.message); }
    const extra = (!w.mod || (u.modules[w.mod] !== false && !(u.hiddenModules || {})[w.mod])) && (typeof w.may !== 'function' || w.may(u));
    const g = get(role, w.dept, w.slow), l = g.layout.find(x => x.id === id);
    if (!!l !== (guard && extra)) bad.push(role + ' ' + id + ': in layout ' + !!l + ', guard ' + guard + ', extra ' + extra);
    if (l && l.shown && (!g.data[id] || g.data[id].failed)) bad.push(role + ' ' + id + ': shown but ' + JSON.stringify(g.data[id]));
  });
});
check('allowed ⇔ the screen\'s action lets the person in; shown widgets work out (8 roles × 16 widgets)', !bad.length, bad);

// ---------------- figures by hand
const pe = get('PURCHASE_EXEC', 'purchase'), late = ok(api('po.list', { late: true }, tok.PURCHASE_EXEC), 'late');
check('Late purchase orders: as many as po.list late (1, PO/25B/1)', pe.data.pur_late && pe.data.pur_late.value === late.length && late.length === 1 && pe.data.pur_late.rows[0].sub.indexOf('PO/25B/1') >= 0, [pe.data.pur_late, late.length]);
check('Purchase orders waiting for approval: PO/25B/2', pe.data.pur_waiting && pe.data.pur_waiting.value === 1 && pe.data.pur_waiting.rows[0].statusKey === 'status.awaiting_approval', pe.data.pur_waiting);
const sm = get('STORE_MGR', 'purchase');
check('Supplier bills on hold (Purchase): 1, ₹1,180', sm.data.pur_held_bills && sm.data.pur_held_bills.value === 1 && sm.data.pur_held_bills.total === 1180, sm.data.pur_held_bills);
const stg = get('STORE_MGR', 'stores'), sd = ok(api('stores.dashboard', {}, tok.STORE_MGR), 'sd');
check('Stock value: the stores dashboard\'s (22 kg at ₹200 = ₹4,400)', stg.data.st_value && stg.data.st_value.value === sd.kpi.stockValue && sd.kpi.stockValue === 4400, [stg.data.st_value, sd.kpi.stockValue]);
const ex1 = stg.data.st_expiry, oh = stg.data.st_on_hold;
check('Batches expiring and expired: 1 expiring (₹2,000), 1 expired (₹600), as the stores dashboard', ex1 && ex1.value === 1 && ex1.amount === 2000 && ex1.value2 === 1 && ex1.amount2 === 600 && ex1.value === sd.kpi.expiring && ex1.value2 === sd.kpi.expired, ex1);
check('Batches on hold: 1 (C)', oh && oh.value === 1 && oh.value === sd.kpi.onHold, oh);
const kp = get('STOREKEEPER', 'stores');
if (kp.layout.find(x => x.id === 'st_gate_today')) check('Expected at the gate today: the order due today and the late one', kp.data.st_gate_today.value === 2, kp.data.st_gate_today);
else check('gate widget left out where the gate tile is not given', true);
const acc = get('ACC_MGR', 'accounts'), pay = acc.data.acc_payable;
check('To pay this week: ₹7,000 (₹2,000 late + ₹5,000 this week), Kerala Bolts (MSME) first; To pay in all ₹10,000', pay && pay.value === 7000 && pay.late === 2000 && pay.week === 5000 && pay.rows[0].label === 'Kerala Bolts' && pay.rows[0].msme && pay.total === 10000, pay);
check('Supplier bills on hold (Accounts): the same bill', acc.data.acc_held_bills && acc.data.acc_held_bills.value === 1 && acc.data.acc_held_bills.total === 1180, acc.data.acc_held_bills);
check('list widgets carry at most 5 rows', Object.keys(gets).every(k => Object.keys(gets[k].data).every(id => !(gets[k].data[id].rows || []).length || gets[k].data[id].rows.length <= 5)));
const dd = JSON.stringify(require('./dictionary.json')), keys = [];
Object.keys(gets).forEach(k => Object.keys(gets[k].data).forEach(id => (gets[k].data[id].rows || []).forEach(r => { if (r.statusKey !== undefined) keys.push(r.statusKey); })));
check('every status shown carries a caption key the dictionary has', keys.length > 0 && keys.every(k => k && dd.includes('"' + k + '"')), keys);
const slowP = get('STORE_MGR', 'purchase', true), slowS = get('STORE_MGR', 'stores', true);
check('the slow widgets answer on the slow call: spend, 12 months of purchases, 30 days in and out', slowP.data.pur_spend && !slowP.data.pur_spend.failed && slowP.data.pur_trend && Array.isArray(slowP.data.pur_trend.series) && slowS.data.st_trend && Array.isArray(slowS.data.st_trend.series), [slowP.data, slowS.data.st_trend]);

// ---------------- defaults
const kpU = asU(tok.STOREKEEPER), want = DASH_WIDGETS_.filter(w => w.dept === 'stores' && (w.roles || []).indexOf('STOREKEEPER') >= 0 && dtDashAllowed_(kpU, w)).map(w => w.id).sort();
const shown = kp.layout.filter(l => l.shown).map(l => l.id).concat(get('STOREKEEPER', 'stores', true).layout.filter(l => l.shown).map(l => l.id)).filter((x, i, a) => a.indexOf(x) === i).sort();
check('STOREKEEPER\'s stores dashboard shows exactly its default, allowed widgets', want.join() === shown.join() && want.length > 0, [want, shown]);
const own = get('OWNER', 'purchase');
check('the owner (D1, in no list) starts on the Purchase widgets (pstores: no Management dashboard)', own.layout.length > 0 && own.layout.every(l => l.shown), own.layout);
check('the GM sees no purchase orders, so no Purchase widgets on them', !get('GM', 'purchase').layout.some(l => l.id === 'pur_late'));

// ---------------- the engine: one answer per action, never shared between widgets
const ctx = {}, a1 = dtDashCall_(asU(tok.STORE_MGR), 'stores.dashboard', {}, ctx); a1.kpi.stockValue = -1;
check('an answer handed to one widget cannot change another\'s', dtDashCall_(asU(tok.STORE_MGR), 'stores.dashboard', {}, ctx).kpi.stockValue === sd.kpi.stockValue);
setupAll(); Store._memo = {}; Store._known = {};
const n1 = Store.all('cfg.dashboard_widget').length; setupAll(); Store._memo = {}; Store._known = {};
check('setupAll seeds a row per widget; a second run adds nothing', n1 === ids.length && Store.all('cfg.dashboard_widget').length === n1, n1);
done();
