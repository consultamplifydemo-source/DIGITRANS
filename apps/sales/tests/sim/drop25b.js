// Sales app: from the full system's tests/sim/drop25b.js (Drop 25), cut to the widgets this app holds: the seven of Sales,
// Items running short (stock.alerts) and To receive (statements.ageing). No purchase orders, batches or stores dashboard here.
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
const sara = user('sexec', 'Sara', ['SALES_EXEC'], '604125'), ravi = user('kpr', 'Ravi', ['STOREKEEPER'], '615225');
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

// ---------------- every widget, every role: allowed exactly when its screen's action lets the person in
const people = { SALES_MGR: tok.exec, SALES_EXEC: tok.sexec, STORE_MGR: tok.store, STOREKEEPER: tok.kpr, ACC_MGR: tok.acc };
const ids = ['sales_month', 'sales_target', 'sales_waiting', 'sales_late', 'sales_overdue', 'sales_quotes_ending', 'sales_trend', 'st_short', 'acc_receivable'];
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
    const extra = (!w.mod || (u.modules[w.mod] !== false && !(u.hiddenModules || {})[w.mod])) && (typeof w.may !== 'function' || w.may(u));
    const g = get(role, w.dept, w.slow), l = g.layout.find(x => x.id === id);
    if (!!l !== (guard && extra)) bad.push(role + ' ' + id + ': in layout ' + !!l + ', guard ' + guard + ', extra ' + extra);
    if (!guard && l) bad.push(role + ' ' + id + ': a figure without the right');
    if (l && l.shown && (!g.data[id] || g.data[id].failed)) bad.push(role + ' ' + id + ': shown but ' + JSON.stringify(g.data[id]));
  });
});
if (process.env.MATRIX) Object.keys(people).forEach(role => console.log('MATRIX ' + role + ': ' + ['sales', 'stores', 'accounts'].map(d => d + '[' + get(role, d).layout.map(l => l.id + (l.shown ? '*' : '')).join(' ') + ']').join(' ')));
check('allowed ⇔ the screen\'s action lets the person in; shown widgets work out (5 roles × 9 widgets)', !bad.length, bad);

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
const stg = get('STORE_MGR', 'stores'), al = ok(api('stock.alerts', {}, tok.store), 'al'), short = (al.rows || []).filter(x => x.level === 'critical' || x.level === 'reorder');
check('Items running short: as many as Stock alerts lists below the reorder or critical level', stg.data.st_short && stg.data.st_short.value === short.length, [stg.data.st_short, short.length]);
const acg = get('ACC_MGR', 'accounts'), ag = ok(api('statements.ageing', { side: 'receivable' }, tok.acc), 'ag');
check('To receive: the total of Ageing › To receive, and more than nothing (the bills sold above)', acg.data.acc_receivable && acg.data.acc_receivable.value === ag.totals.total && ag.totals.total > 0, [acg.data.acc_receivable, ag.totals]);
check('list widgets carry at most 5 rows', Object.keys(gets).every(k => Object.keys(gets[k].data).every(id => !(gets[k].data[id].rows || []).length || gets[k].data[id].rows.length <= 5)));

const dd = JSON.stringify(require('./dictionary.json')), keys = [];
Object.keys(gets).forEach(k => Object.keys(gets[k].data).forEach(id => (gets[k].data[id].rows || []).forEach(r => { if (r.statusKey !== undefined) keys.push(r.statusKey); })));
check('every status shown carries its code and a caption key the dictionary has (e.g. status.awaiting_approval)', keys.every(k => k && dd.includes('"' + k + '"')), keys);

// ---------------- defaults
const kp = get('STOREKEEPER', 'stores');
const kpU = asU(tok.kpr), want = DASH_WIDGETS_.filter(w => w.dept === 'stores' && (w.roles || []).indexOf('STOREKEEPER') >= 0 && dtDashAllowed_(kpU, w)).map(w => w.id).sort();
const shown = kp.layout.filter(l => l.shown).map(l => l.id).concat(get('STOREKEEPER', 'stores', true).layout.filter(l => l.shown).map(l => l.id)).filter((x, i, a) => a.indexOf(x) === i).sort();
check('STOREKEEPER\'s stores dashboard shows exactly its default, allowed widgets', want.join() === shown.join() && want.length > 0, [want, shown]);

// ---------------- the engine: one answer per action, never shared between widgets
const ctx = {}, a1 = dtDashCall_(asU(tok.exec), 'invoices.list', { overdue: true }, ctx); a1.length = 0;
check('an answer handed to one widget cannot change another\'s', dtDashCall_(asU(tok.exec), 'invoices.list', { overdue: true }, ctx).length === od.length && od.length > 0);
if (process.env.PERF) {   // cold calls, as Apps Script starts each one: wall time and spreadsheet opens on the simulator
  const { calls } = require('./gas.js'), cold = () => { Config._ss = {}; Config._dd = null; Config._files = null; Store._memo = {}; Store._known = {}; Store._meta = {}; Auth._idx = null; };
  [['SALES_MGR', 'sales'], ['STORE_MGR', 'stores'], ['ACC_MGR', 'accounts']].forEach(([r, d]) => [false, true].forEach(slow => { cold(); const o0 = calls.opens, t0 = Date.now(); ok(api('dash.get', { dept: d, slow }, people[r]), 'perf'); console.log('PERF ' + r + ' ' + d + (slow ? ' slow' : ' quick') + ': ' + (Date.now() - t0) + ' ms, ' + (calls.opens - o0) + ' opens'); }));
}
setupAll(); Store._memo = {}; Store._known = {};
const n1 = Store.all('cfg.dashboard_widget').length; setupAll(); Store._memo = {}; Store._known = {};
check('setupAll seeds a row per widget; a second run adds nothing', n1 >= ids.length && Store.all('cfg.dashboard_widget').length === n1);
done();
