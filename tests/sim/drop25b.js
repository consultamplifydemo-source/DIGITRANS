// Drop 25 task 3: the Sales, Purchase and Stores widgets. Each widget summarises the answer its own screen's action gives the person.
// Figures by hand: Asha (sales manager) bills 10 ropes at ₹100 (₹1,000) and 5 (₹500) this month, and 12 (₹1,200) dated last month:
// a credit note of ₹100 (before tax) this month on the ₹500 bill: Sales this month ₹1,400 against ₹1,200, and the chart's bars the same.
// Targets: Asha ₹2,000 (₹1,400 = 70 %), Sara ₹1,000 (nothing billed, 0 %); the team would be 47 %, so My target is the person's own row. The ₹1,000 bill falls due 10 days ago: Bills overdue = invoices.list overdue.
// Purchase orders written straight to the books (as drop1951): one approved and 6 days late, one waiting for approval.
require('./lib.js');
const { check, signInAs, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const S = sales19('2532');
const { dt, tok, ok } = S;
const user = (k, name, roles, pin) => { const login = k + '25b@demo.in', u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); return Store.find('mdm.user', x => x.login === login)[0].id; };
const sara = user('sexec', 'Sara', ['SALES_EXEC'], '604125'), ravi = user('kpr', 'Ravi', ['STOREKEEPER'], '615225'), priya = user('pexec', 'Priya', ['PURCHASE_EXEC'], '626325');
const asha = Store.find('mdm.user', x => x.login === S.login('exec'))[0].id;
const day = n => dtAddDays_(dtDay_(), n);
const asU = t => Auth.user(t);
const sys = () => asU(dt);

// ---------------- sales data
const b1 = S.sell(10), b2 = S.sell(5), b3 = S.sell(12);
const lastMonth = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 15);
Tx.run('test', sys(), tx => { tx.update('sales.invoice', b3.id || b3.invoice.id, { invoice_date: lastMonth }); });
const inv1 = Store.get('sales.invoice', b1.id || b1.invoice.id);
const oi1 = Store.find('fin.open_item', x => x.kind === 'invoice' && x.document_no === inv1.invoice_no)[0];
Tx.run('test', sys(), tx => { tx.update('fin.open_item', oi1.id, { due_date: day(-10) }); });
const inv2 = Store.get('sales.invoice', b2.id || b2.invoice.id);
Tx._raw('sales.credit_note', [{ id: Utilities.getUuid(), company_id: inv2.company_id, branch_id: inv2.branch_id, credit_no: 'CN/25B/1', invoice_id: inv2.id, customer_party_id: inv2.customer_party_id, credit_date: dtDay_(), status: 'posted', taxable_value: 100, tax_total: 18, total_value: 118 }]); Store.forget('sales.credit_note');
const month = dtYmd_(dtDay_()).slice(0, 7);
ok(api('targets.save', { period: month, rows: [{ userId: asha, amount: 2000 }, { userId: sara, amount: 1000 }] }, tok.exec), 'targets');

// ---------------- purchase data (straight to the books)
const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id, vendor = S.cust.partyId;
const pos = [], lines = [];
const po = (no, status, expected, qty, rec, due) => { const id = Utilities.getUuid(); pos.push({ id, company_id: co, branch_id: br, po_no: no, po_date: day(-20), vendor_party_id: vendor, status, expected_date: day(expected), total_value: 1000 }); lines.push({ company_id: co, branch_id: br, purchase_order_id: id, item_id: S.rope.id, qty, received_qty: rec, delivery_date: day(due), uom: 'NOS', rate: 10 }); };
po('PO/25B/1', 'approved', -6, 10, 0, -6); po('PO/25B/2', 'awaiting_approval', 5, 10, 0, 5); po('PO/25B/3', 'approved', 0, 4, 0, 0);
Tx._raw('purchase.purchase_order', pos); Tx._raw('purchase.po_line', lines); ['purchase.purchase_order', 'purchase.po_line'].forEach(t => Store.forget(t));

// ---------------- batches (module EXP on, as DigiTrans switches it): A expires in 20 days (10 kg at ₹200 = ₹2,000: expiring),
// B in 90 days (5 kg), C in 200 days and put on hold, D made to have expired 2 days ago (3 kg = ₹600)
ok(api('modules.apply', { changes: [{ code: 'EXP', on: true }], reason: 'Batches for the stores widgets' }, dt), 'EXP on');
const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id;
const mp = ok(api('items.save', { base_uom: 'KGS', hsn_sac: '0402', kind: 'goods', tax_code_id: g5, name: 'Milk powder', rate: 300, tracking: 'batch_expiry', shelf_life_days: 365 }, dt), 'mp').item;
ok(api('items.verifyTax', { id: mp.id, version: mp.version }, tok.acct), 'v mp');
ok(api('items.opening', { id: mp.id, qty: 22, unit_cost: 200, batches: [{ batch_no: 'A', expiry_date: day(20), qty: 10 }, { batch_no: 'B', expiry_date: day(90), qty: 5 }, { batch_no: 'C', expiry_date: day(200), qty: 4 }, { batch_no: 'D', expiry_date: day(100), qty: 3 }] }, tok.store), 'opening mp');
const lot = no => Store.find('purchase.stock_lot', l => l.item_id === mp.id && l.lot_no === no)[0];
ok(api('batches.status', { id: lot('C').id, to: 'on_hold', reason: 'Seal broken', version: lot('C').version }, tok.store), 'hold C');
Tx.run('test', sys(), tx => { tx.update('purchase.stock_lot', lot('D').id, { expiry_date: day(-2) }); });

// ---------------- every widget, every role: allowed exactly when its screen's action lets the person in
const people = { SALES_MGR: tok.exec, SALES_EXEC: tok.sexec, STORE_MGR: tok.store, STOREKEEPER: tok.kpr, PURCHASE_EXEC: tok.pexec, ACC_MGR: tok.acc };
const ids = ['sales_month', 'sales_target', 'sales_waiting', 'sales_late', 'sales_overdue', 'sales_quotes_ending', 'sales_trend', 'pur_requests', 'pur_waiting', 'pur_late', 'pur_held_bills', 'pur_spend', 'pur_watch', 'pur_trend',
  'st_value', 'st_short', 'st_expiry', 'st_on_hold', 'st_gate_today', 'st_issue_waiting', 'st_trend'];
check('every widget of the brief is in the registry', ids.every(id => dtDashWidget_(id)), ids.filter(id => !dtDashWidget_(id)));
check('every widget opens a screen and has default roles', ids.every(id => { const w = dtDashWidget_(id); return w && w.open && w.open.page && (w.roles || []).length; }));
const gets = {};
const get = (role, dept, slow) => { const k = role + dept + !!slow; return gets[k] = gets[k] || ok(api('dash.get', { dept, slow: !!slow }, people[role]), 'get ' + role + dept); };
let bad = [];
Object.keys(people).forEach(role => {
  const u = asU(people[role]);
  ids.forEach(id => {
    const w = dtDashWidget_(id); if (!w) return;
    let guard = true; try { dtDashCall_(u, w.src, w.params || {}, {}); } catch (e) { if (e.code === 'no_access') guard = false; else bad.push(role + ' ' + id + ' threw ' + e.message); }
    const extra = (!w.mod || (u.modules[w.mod] !== false && !(u.hiddenModules || {})[w.mod])) && (!w.part || !u.partsOff || !dtPartsAllOff_(u.partsOff, [w.part])) && (typeof w.may !== 'function' || w.may(u));
    const g = get(role, w.dept, w.slow), l = g.layout.find(x => x.id === id);
    if (!!l !== (guard && extra)) bad.push(role + ' ' + id + ': in layout ' + !!l + ', guard ' + guard + ', extra ' + extra);
    if (!guard && l) bad.push(role + ' ' + id + ': a figure without the right');
    if (l && l.shown && (!g.data[id] || g.data[id].failed)) bad.push(role + ' ' + id + ': shown but ' + JSON.stringify(g.data[id]));
  });
});
if (process.env.MATRIX) Object.keys(people).forEach(role => console.log('MATRIX ' + role + ': ' + ['sales', 'purchase', 'stores'].map(d => d + '[' + get(role, d).layout.map(l => l.id + (l.shown ? '*' : '')).join(' ') + ']').join(' ')));
check('allowed ⇔ the screen\'s action lets the person in; shown widgets work out (6 roles × 21 widgets)', !bad.length, bad);

// ---------------- figures by hand
const sm = get('SALES_MGR', 'sales'), ex = get('SALES_EXEC', 'sales');
check('Sales this month: ₹1,500 less the ₹100 credit note = ₹1,400, against ₹1,200 last month', sm.data.sales_month && sm.data.sales_month.value === 1400 && sm.data.sales_month.compare === 1200, sm.data.sales_month);
const myT = ok(api('targets.get', { mine: true }, tok.exec), 'tg').rows.find(r => r.userId === asha);
check('My target: Asha\'s own row (70 %), not the team\'s (47 %)', sm.data.sales_target && sm.data.sales_target.value === myT.pct && myT.pct === 70, [sm.data.sales_target, myT]);
check('My target: Sara 0 %', ex.data.sales_target && ex.data.sales_target.value === 0, ex.data.sales_target);
const od = ok(api('invoices.list', { overdue: true }, tok.exec), 'od'), odTot = od.reduce((t, b) => t + (b.balance || 0), 0);
check('Bills overdue: the total of invoices.list overdue (₹1,180), one customer', sm.data.sales_overdue && sm.data.sales_overdue.value === odTot && odTot === 1180 && sm.data.sales_overdue.rows.length === 1 && sm.data.sales_overdue.rows[0].label === 'Sharma', [sm.data.sales_overdue, odTot]);
const smSlow = get('SALES_MGR', 'sales', true), tr = smSlow.data.sales_trend;
check('Sales, 12 months: 12 bars; this month is Sales this month (₹1,400, credit note off), last month ₹1,200', tr && tr.series.length === 12 && tr.series[11].value === sm.data.sales_month.value && tr.series[11].value === 1400 && tr.series[10].value === 1200 && tr.series[9].value === 0, tr && tr.series.slice(9));
const exSlow = get('SALES_EXEC', 'sales', true);
check('Sara (sets no targets) would see only her own sales in the chart: nothing', !exSlow.data.sales_trend || exSlow.data.sales_trend.series.every(x => x.value === 0));
const ps = get('PURCHASE_EXEC', 'purchase'), late = ok(api('po.list', { late: true }, tok.pexec), 'late');
check('Late purchase orders: as many as po.list late (1)', ps.data.pur_late && ps.data.pur_late.value === late.length && late.length === 1 && ps.data.pur_late.rows[0].sub.indexOf('PO/25B/1') >= 0, [ps.data.pur_late, late.length]);
check('Purchase orders waiting for approval: PO/25B/2', ps.data.pur_waiting && ps.data.pur_waiting.value === 1 && ps.data.pur_waiting.rows[0].statusKey === 'status.awaiting_approval', ps.data.pur_waiting);
const stg = get('STORE_MGR', 'stores'), sd = ok(api('stores.dashboard', {}, tok.store), 'sd');
check('Stock value: the stores dashboard\'s', stg.data.st_value && stg.data.st_value.value === sd.kpi.stockValue && sd.kpi.stockValue > 0, [stg.data.st_value, sd.kpi.stockValue]);
const ex1 = stg.data.st_expiry, oh = stg.data.st_on_hold;
check('Batches expiring and expired: 1 expiring (₹2,000), 1 expired (₹600), as the stores dashboard', ex1 && ex1.value === 1 && ex1.amount === 2000 && ex1.value2 === 1 && ex1.amount2 === 600 && ex1.value === sd.kpi.expiring && ex1.value2 === sd.kpi.expired, ex1);
check('Batches on hold: 1 (C)', oh && oh.value === 1 && oh.value === sd.kpi.onHold, oh);
const kp = get('STOREKEEPER', 'stores');
if (kp.layout.find(x => x.id === 'st_gate_today')) check('Expected at the gate today: the order due today and the late one', kp.data.st_gate_today.value === 2, kp.data.st_gate_today);
else check('gate widget left out where the gate tile is not given', true);
check('list widgets carry at most 5 rows', Object.keys(gets).every(k => Object.keys(gets[k].data).every(id => !(gets[k].data[id].rows || []).length || gets[k].data[id].rows.length <= 5)));

const dd = JSON.stringify(require('./dictionary.json')), keys = [];
Object.keys(gets).forEach(k => Object.keys(gets[k].data).forEach(id => (gets[k].data[id].rows || []).forEach(r => { if (r.statusKey !== undefined) keys.push(r.statusKey); })));
check('every status shown carries its code and a caption key the dictionary has (e.g. status.awaiting_approval)', keys.length > 0 && keys.every(k => k && dd.includes('"' + k + '"')), keys);

// ---------------- defaults
const kpU = asU(tok.kpr), want = DASH_WIDGETS_.filter(w => w.dept === 'stores' && (w.roles || []).indexOf('STOREKEEPER') >= 0 && dtDashAllowed_(kpU, w)).map(w => w.id).sort();
const shown = kp.layout.filter(l => l.shown).map(l => l.id).concat(get('STOREKEEPER', 'stores', true).layout.filter(l => l.shown).map(l => l.id)).filter((x, i, a) => a.indexOf(x) === i).sort();
check('STOREKEEPER\'s stores dashboard shows exactly its default, allowed widgets', want.join() === shown.join() && want.length > 0, [want, shown]);

// ---------------- the engine: one answer per action, never shared between widgets
const ctx = {}, a1 = dtDashCall_(asU(tok.store), 'stores.dashboard', {}, ctx); a1.kpi.stockValue = -1;
check('an answer handed to one widget cannot change another\'s', dtDashCall_(asU(tok.store), 'stores.dashboard', {}, ctx).kpi.stockValue === sd.kpi.stockValue);
if (process.env.PERF) {   // cold calls, as Apps Script starts each one: wall time and spreadsheet opens on the simulator
  const { calls } = require('./gas.js'), cold = () => { Config._ss = {}; Config._dd = null; Config._files = null; Store._memo = {}; Store._known = {}; Store._meta = {}; Auth._idx = null; };
  [['SALES_MGR', 'sales'], ['STORE_MGR', 'purchase'], ['STORE_MGR', 'stores']].forEach(([r, d]) => [false, true].forEach(slow => { cold(); const o0 = calls.opens, t0 = Date.now(); ok(api('dash.get', { dept: d, slow }, people[r]), 'perf'); console.log('PERF ' + r + ' ' + d + (slow ? ' slow' : ' quick') + ': ' + (Date.now() - t0) + ' ms, ' + (calls.opens - o0) + ' opens'); }));
}
setupAll(); Store._memo = {}; Store._known = {};
const n1 = Store.all('cfg.dashboard_widget').length; setupAll(); Store._memo = {}; Store._known = {};
check('setupAll seeds a row per widget; a second run adds nothing', n1 >= ids.length && Store.all('cfg.dashboard_widget').length === n1);
done();
