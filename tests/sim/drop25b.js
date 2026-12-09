// Drop 25 task 3: the Sales, Purchase and Stores widgets. Each widget summarises the answer its own screen's action gives the person.
// Figures by hand: Asha (sales manager) bills 10 ropes at ₹100 (₹1,000) and 5 (₹500) this month, and 12 (₹1,200) dated last month:
// Sales this month ₹1,500 against ₹1,200. Targets: Asha ₹2,000 (₹1,500 = 75 %), Sara ₹1,000 (nothing billed, 0 %); the team would
// be 50 %, so My target must be the person's own row. The ₹1,000 bill falls due 10 days ago: Bills overdue = invoices.list overdue.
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
const month = dtYmd_(dtDay_()).slice(0, 7);
ok(api('targets.save', { period: month, rows: [{ userId: asha, amount: 2000 }, { userId: sara, amount: 1000 }] }, tok.exec), 'targets');

// ---------------- purchase data (straight to the books)
const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id, vendor = S.cust.partyId;
const pos = [], lines = [];
const po = (no, status, expected, qty, rec, due) => { const id = Utilities.getUuid(); pos.push({ id, company_id: co, branch_id: br, po_no: no, po_date: day(-20), vendor_party_id: vendor, status, expected_date: day(expected), total_value: 1000 }); lines.push({ company_id: co, branch_id: br, purchase_order_id: id, item_id: S.rope.id, qty, received_qty: rec, delivery_date: day(due), uom: 'NOS', rate: 10 }); };
po('PO/25B/1', 'approved', -6, 10, 0, -6); po('PO/25B/2', 'awaiting_approval', 5, 10, 0, 5); po('PO/25B/3', 'approved', 0, 4, 0, 0);
Tx._raw('purchase.purchase_order', pos); Tx._raw('purchase.po_line', lines); ['purchase.purchase_order', 'purchase.po_line'].forEach(t => Store.forget(t));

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
check('Sales this month: ₹1,500 against ₹1,200 last month', sm.data.sales_month && sm.data.sales_month.value === 1500 && sm.data.sales_month.compare === 1200, sm.data.sales_month);
const myT = ok(api('targets.get', { mine: true }, tok.exec), 'tg').rows.find(r => r.userId === asha);
check('My target: Asha\'s own row (75 %), not the team\'s (50 %)', sm.data.sales_target && sm.data.sales_target.value === myT.pct && myT.pct === 75, [sm.data.sales_target, myT]);
check('My target: Sara 0 %', ex.data.sales_target && ex.data.sales_target.value === 0, ex.data.sales_target);
const od = ok(api('invoices.list', { overdue: true }, tok.exec), 'od'), odTot = od.reduce((t, b) => t + (b.balance || 0), 0);
check('Bills overdue: the total of invoices.list overdue (₹1,180), one customer', sm.data.sales_overdue && sm.data.sales_overdue.value === odTot && odTot === 1180 && sm.data.sales_overdue.rows.length === 1 && sm.data.sales_overdue.rows[0].label === 'Sharma', [sm.data.sales_overdue, odTot]);
const smSlow = get('SALES_MGR', 'sales', true);
check('Sales, 12 months: 12 points, this month ₹1,500 and last ₹1,200', smSlow.data.sales_trend && smSlow.data.sales_trend.series.length === 12 && smSlow.data.sales_trend.series[11].value === 1500 && smSlow.data.sales_trend.series[10].value === 1200, smSlow.data.sales_trend);
const lm = dtYmd_(lastMonth).slice(0, 7);
[lm, month].forEach(per => dtMisBuild_(Jobs.sysUser(co), per));
const misT = ok(api('dash.get', { dept: 'sales', slow: true }, tok.exec), 'mis').data.sales_trend;
check('with the reporting tables built, the chart reads them: the same ₹1,500 and ₹1,200', misT.series[11].value === 1500 && misT.series[10].value === 1200 && Store.find('rpt.monthly_fact', f => f.measure === 'sales' && !f.split).length >= 2, misT.series.slice(10));
const fLm = Store.find('rpt.monthly_fact', f => f.measure === 'sales' && !f.split && String(f.period) === lm)[0];
Tx.run('test', sys(), tx => { tx.update('rpt.monthly_fact', fLm.id, { value: 999 }); });
const misT2 = ok(api('dash.get', { dept: 'sales', slow: true }, tok.exec), 'mis2').data.sales_trend;
check('a month the reporting tables hold is read there (C10 on), not from the bills', misT2.series[10].value === 999 && misT2.series[11].value === 1500, misT2.series.slice(10));
const ps = get('PURCHASE_EXEC', 'purchase'), late = ok(api('po.list', { late: true }, tok.pexec), 'late');
check('Late purchase orders: as many as po.list late (1)', ps.data.pur_late && ps.data.pur_late.value === late.length && late.length === 1 && ps.data.pur_late.rows[0].sub.indexOf('PO/25B/1') >= 0, [ps.data.pur_late, late.length]);
check('Purchase orders waiting for approval: PO/25B/2', ps.data.pur_waiting && ps.data.pur_waiting.value === 1 && ps.data.pur_waiting.rows[0].statusKey === 'status.awaiting_approval', ps.data.pur_waiting);
const stg = get('STORE_MGR', 'stores'), sd = ok(api('stores.dashboard', {}, tok.store), 'sd');
check('Stock value: the stores dashboard\'s', stg.data.st_value && stg.data.st_value.value === sd.kpi.stockValue && sd.kpi.stockValue > 0, [stg.data.st_value, sd.kpi.stockValue]);
const kp = get('STOREKEEPER', 'stores');
if (kp.layout.find(x => x.id === 'st_gate_today')) check('Expected at the gate today: the order due today and the late one', kp.data.st_gate_today.value === 2, kp.data.st_gate_today);
else check('gate widget left out where the gate tile is not given', true);
check('list widgets carry at most 5 rows', Object.keys(gets).every(k => Object.keys(gets[k].data).every(id => !(gets[k].data[id].rows || []).length || gets[k].data[id].rows.length <= 5)));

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
