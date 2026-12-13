// Drop 25: department dashboards. Part 1 (task 2): the engine — allowed, defaults, visible, choices, locks, seeding.
// Three test widgets are pushed into the registry: they stand for the real ones Tasks 3 and 4 add.
// Finance app: the bills widgets are of module C1 (no C3 here: hiding C1 for a person is what takes the Sales dashboard away) and the widget the sales manager may not have reads GST returns (no payroll here).
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.code || '') + ':' + e.message).join(' | ');
DASH_WIDGETS_.length = 0;   // the engine on its own: the real widgets (drop25b.js) left out
DASH_WIDGETS_.push(
  { id: 't_sales', dept: 'sales', kind: 'figure', src: 'invoices.list', params: {}, mod: 'C1', roles: ['SALES_MGR'], open: { page: 'bills', args: {} }, fn: function (a) { return { value: a.length }; } },
  { id: 't_boom', dept: 'sales', kind: 'figure', src: 'invoices.list', params: {}, mod: 'C1', roles: ['SALES_MGR'], fn: function () { throw new Error('boom'); } },
  { id: 't_pay', dept: 'accounts', kind: 'figure', src: 'gst.get', params: {}, roles: ['ACC_MGR'], fn: function () { return { value: 1 }; } },
  { id: 't_slow', dept: 'sales', kind: 'chart', src: 'invoices.list', params: {}, mod: 'C1', slow: true, roles: ['SALES_MGR'], fn: function (a) { return { series: [{ label: 'x', value: a.length }] }; } });
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Sunil Super', 'sunil25@demo.in', ['CLIENT_SUPER']);
const gm = addUser(dt, 'Gita', 'gita25@demo.in', ['GM']);
const own = addUser(dt, 'Omar Owner', 'omar25@demo.in', ['OWNER']);
const sm = addUser(dt, 'Sam Manager', 'sam25@demo.in', ['SALES_MGR']);
const se = addUser(dt, 'Sara Exec', 'sara25@demo.in', ['SALES_EXEC']);
const sk = addUser(dt, 'Kiran Store', 'kiran25@demo.in', ['STOREKEEPER']);
const me = t => ok(api('me', {}, t), 'me');
const uid = t => me(t).id;
const get = (t, dept, slow) => ok(api('dash.get', { dept, slow: !!slow }, t), 'get ' + dept);
const lay = (d, id) => d.layout.find(x => x.id === id);

// ================= 1. allowed and on by default
let g = get(sm, 'sales');
check('sales manager: t_sales shown with data', lay(g, 't_sales') && lay(g, 't_sales').shown && g.data.t_sales && typeof g.data.t_sales.value === 'number', g);
check('a widget that throws gives failed, the rest still show', lay(g, 't_boom') && g.data.t_boom && g.data.t_boom.failed === true);
check('the quick call leaves the slow widget out; the slow call gives only it', lay(g, 't_slow') && !g.data.t_slow && (() => { const s = get(sm, 'sales', true); return s.data.t_slow && !s.data.t_sales; })());
check('the layout carries what the page needs (kind, open, sort)', lay(g, 't_sales').kind === 'figure' && lay(g, 't_sales').open.page === 'bills' && typeof lay(g, 't_sales').sort === 'number');
check('a widget of another department is not in the sales layout', !lay(g, 't_pay'));
check('canLock: not for the sales manager, yes for the GM', g.canLock === false && get(gm, 'sales').canLock === true);
g = get(se, 'sales');
check('sales executive (role in no widget list): the sales department\'s widgets are on', lay(g, 't_sales') && lay(g, 't_sales').shown === true);
const skU = Auth.user(sk);
g = get(sk, 'sales');
check('storekeeper: t_sales not allowed, not in the layout', !lay(g, 't_sales'));
check('storekeeper: no sales dashboard', dtDashTile_('sales')(skU) === false && !me(sk).dashDepts.includes('sales'));
check('sales manager: the Sales department opens on its dashboard (Drop 25.1: dashDepts, no dashboard tile)', me(sm).dashDepts.includes('sales') && !me(sm).tiles.some(t => t.a === 'dash_sales' || t.page === 'dash'));
const smU = Auth.user(sm);
let thrown = ''; try { dtDashCall_(smU, 'gst.get', {}, {}); } catch (e) { thrown = e.code; }
check('dtDashCall_ refuses an action whose guard the person fails', thrown === 'no_access', thrown);
check('the GST returns widget is not allowed for the sales manager', !dtDashAllowed_(smU, DASH_WIDGETS_.find(w => w.id === 't_pay')));
const ctx = {}; dtDashCall_(smU, 'invoices.list', {}, ctx);
check('dtDashCall_ keeps the answer in the call memo', Object.keys(ctx).some(k => /invoices\.list/.test(k)));
check('a Super admin: every allowed widget on other dashboards', lay(get(sup, 'sales'), 't_sales').shown && lay(get(sup, 'sales'), 't_boom').shown);

// ================= 2. the person arranges
let r = api('dash.arrange', { dept: 'sales', items: [{ id: 't_sales', shown: false, sort: 5 }], userId: uid(se) }, sm);
check('arrange: hiding t_sales', r.ok, err(r));
check('arrange writes only the caller\'s own row (a userId sent is ignored)', Store.find('mdm.user_widget', x => x.widget_id === 't_sales').every(x => x.user_id === uid(sm)));
g = get(sm, 'sales');
check('after hiding: shown false and no data', lay(g, 't_sales').shown === false && !g.data.t_sales && lay(g, 't_sales').sort === 5);
r = api('dash.arrange', { dept: 'sales', items: [{ id: 't_pay', shown: true }] }, sm);
check('arrange refuses a widget not allowed for the person', !r.ok, err(r));
ok(api('dash.arrange', { dept: 'sales', reset: true }, sm), 'reset');
g = get(sm, 'sales');
check('Back to my defaults: shown again', lay(g, 't_sales').shown === true && !!g.data.t_sales);

// ================= 3. an admin sets and locks
r = api('dash.setFor', { userId: uid(se), items: [{ id: 't_sales', shown: true, locked: true }], reason: 'Needs to see bills' }, gm);
check('GM locks t_sales shown for the sales executive', r.ok, err(r));
check('setFor answers the target\'s widgets', r.ok && (r.data.widgets || []).some(w => w.id === 't_sales' && w.locked && w.shown));
r = api('dash.arrange', { dept: 'sales', items: [{ id: 't_sales', shown: false }] }, se);
check('the executive cannot hide a locked widget', !r.ok && /locked/.test(err(r)), err(r));
g = get(se, 'sales');
check('locked shows in the layout with who locked it', lay(g, 't_sales').locked === true && lay(g, 't_sales').lockedBy === 'Gita');
check('the executive was told', Store.find('wf.notification', n => n.recipient_id === uid(se) && /Gita/.test(n.body)).length === 1);
r = api('dash.setFor', { userId: uid(own), items: [{ id: 't_sales', shown: true, locked: true }], reason: 'x' }, gm);
check('a GM may not set someone at L1', !r.ok, err(r));
r = api('dash.setFor', { userId: uid(gm), items: [{ id: 't_sales', shown: true, locked: true }], reason: 'x' }, gm);
check('nobody sets their own', !r.ok, err(r));
r = api('dash.setFor', { userId: uid(se), items: [{ id: 't_sales', shown: true, locked: true }], reason: '  ' }, gm);
check('a reason is needed', !r.ok && /reason/.test(err(r)), err(r));
r = api('dash.setFor', { userId: uid(dt), items: [{ id: 't_sales', shown: true, locked: true }], reason: 'x' }, sup);
check('the DigiTrans account is never set', !r.ok, err(r));
r = api('dash.setFor', { userId: uid(se), items: [{ id: 't_pay', shown: true, locked: true }], reason: 'x' }, gm);
check('a widget not allowed for the target is refused', !r.ok, err(r));
r = api('dash.setFor', { userId: uid(sm), items: [{ id: 't_sales', shown: false, locked: true }], reason: 'x' }, se);
check('without the lock right: refused', !r.ok && /no_access/.test(err(r)), err(r));
// the GM has no Users screen: dash.people and dash.widgetsFor (fix 1)
r = api('dash.widgetsFor', { userId: uid(se) }, gm);
check('GM reads an L3 person\'s widgets (dash.widgetsFor)', r.ok && r.data.userId === uid(se) && r.data.widgets.some(w => w.id === 't_sales' && w.locked), err(r));
check('dash.widgetsFor refused for an L1 person', !api('dash.widgetsFor', { userId: uid(own) }, gm).ok);
check('… for an L2 person', !api('dash.widgetsFor', { userId: uid(sm) }, gm).ok);
check('… for oneself', !api('dash.widgetsFor', { userId: uid(gm) }, gm).ok);
check('… without the lock right', !api('dash.widgetsFor', { userId: uid(sk) }, se).ok);
check('GM locks for an L3/L4 person through setFor after reading', api('dash.setFor', { userId: uid(se), items: [{ id: 't_sales', shown: true, locked: true }], reason: 'Still needed' }, gm).ok);
const ppl = ok(api('dash.people', {}, gm), 'people').people.map(x => x.id);
check('dash.people lists L3/L4 people for the GM, not L1/L2, not self, not DigiTrans', ppl.includes(uid(se)) && ppl.includes(uid(sk)) && !ppl.includes(uid(own)) && !ppl.includes(uid(sm)) && !ppl.includes(uid(gm)) && !ppl.includes(uid(dt)), ppl);
const ppS = ok(api('dash.people', {}, sup), 'people sup').people.map(x => x.id);
check('… the Super admin sees L1 and L2 people too', ppS.includes(uid(own)) && ppS.includes(uid(sm)) && !ppS.includes(uid(dt)));
check('dash.people refused without the lock right', !api('dash.people', {}, se).ok);
check('owner (D1, in no list): the sales widgets are off by default', lay(get(own, 'sales'), 't_sales').shown === false && lay(get(own, 'sales'), 't_sales').fromRole === true);
r = api('dash.setFor', { userId: uid(own), items: [{ id: 't_sales', shown: true, locked: false }], reason: 'Watch the bills' }, sup);
check('the Super admin may set the owner', r.ok, err(r));
check('owner: set shown (not locked) by the Super admin', lay(get(own, 'sales'), 't_sales').shown === true && lay(get(own, 'sales'), 't_sales').locked === false);
ok(api('dash.setFor', { userId: uid(own), items: [{ id: 't_sales', shown: null, locked: false }], reason: 'Back' }, sup), 'back to role');
check('shown null and not locked: back to From role (row removed)', !Store.find('mdm.user_widget', x => x.user_id === uid(own) && x.widget_id === 't_sales').length && lay(get(own, 'sales'), 't_sales').shown === false && lay(get(own, 'sales'), 't_sales').fromRole === true);

// ================= 4. losing the right, the module, wins over a lock
// Finance app: the Access screen does not offer sales.invoice.view (its module C3 is not here), so losing the right is shown with the
// widget's module hidden for the person below; a right denied in the role itself wins over a lock the same way (dtDashAllowed_ runs the guard).
ok(api('access.save', { userId: uid(se), hide: ['C1'], reason: 'No sales module' }, sup), 'hide C3');
check('module hidden for the person: t_sales gone, and the tile (nothing else allowed there)', !lay(get(se, 'sales'), 't_sales') && !me(se).dashDepts.includes('sales'));
ok(api('access.save', { userId: uid(se), show: ['C1'], reason: 'Sales again' }, sup), 'show C3');
check('module shown again: t_sales back', !!lay(get(se, 'sales'), 't_sales'));
r = api('modules.apply', { changes: [{ code: 'C1', on: false }], reason: 'Test' }, dt);
if (r.ok && Auth.user(dt).modules.C1 === false) {   // Finance app: C1 is mandatory, so it stays on
  check('module switched off for the company: t_sales gone', !lay(get(sm, 'sales'), 't_sales'));
  ok(api('modules.apply', { changes: [{ code: 'C1', on: true }], reason: 'Test' }, dt), 'C3 on');
  check('module on again: t_sales back', !!lay(get(sm, 'sales'), 't_sales'));
} else check('module C1 could not be switched off (mandatory): ' + err(r), true);

// ================= 5. Access card: widgets for the admin
const ag = ok(api('access.get', { userId: uid(se) }, sup), 'ag');
check('access.get lists the person\'s widgets for an admin who may lock', Array.isArray(ag.widgets) && ag.widgets.some(w => w.id === 't_sales' && w.dept === 'sales' && w.locked === true && w.fromRole === false));
check('access.get: a widget without a row is From role', ag.widgets.some(w => w.id === 't_boom' && w.fromRole === true));

// ================= 6. defaults per company, seeded by setupAll; DigiTrans tunes
const A = Store.all('mdm.company')[0];
const rowsOf = coId => Store.acrossCompanies(() => Store.all('cfg.dashboard_widget').filter(x => x.company_id === coId));
setupAll(); Store._memo = {}; Store._known = {};
const ids = DASH_WIDGETS_.map(w => w.id).sort().join(',');
const wids = rowsOf(A.id).map(x => x.widget_id);   // the real registry was seeded by the first setupAll too (run.js loads Dashboards.gs), so the test widgets are checked among them
check('setupAll: one row per widget for the company', ids.split(',').every(i => wids.filter(x => x === i).length === 1), wids);
const n1 = rowsOf(A.id).length; setupAll(); Store._memo = {}; Store._known = {};
check('a second setupAll adds nothing', rowsOf(A.id).length === n1);
check('dash.defaults is DigiTrans only', !api('dash.defaults', {}, sup).ok && ok(api('dash.defaults', {}, dt), 'dd').widgets.some(w => w.id === 't_sales' && w.roles.join() === 'SALES_MGR'));
r = api('dash.defaultsSave', { widgetId: 't_sales', roles: ['SALES_EXEC'], reason: '' }, dt);
check('defaultsSave needs a reason', !r.ok && /reason/.test(err(r)), err(r));
r = api('dash.defaultsSave', { widgetId: 't_sales', roles: ['NOPE'], reason: 'x' }, dt);
check('defaultsSave refuses an unknown role', !r.ok, err(r));
ok(api('dash.defaultsSave', { widgetId: 't_sales', roles: ['SALES_EXEC'], reason: 'Execs watch bills' }, dt), 'tune');
check('defaultsSave is refused for the Super admin', !api('dash.defaultsSave', { widgetId: 't_sales', roles: ['OWNER'], reason: 'x' }, sup).ok);
check('the tuning is logged as a switch', Store.find('wf.audit_log', a => a.action === 'switch' && /Execs watch bills/.test(a.reason || '')).length >= 1);
DASH_WIDGETS_.find(w => w.id === 't_boom').roles = ['SALES_MGR', 'OWNER'];
setupAll(); Store._memo = {}; Store._known = {};
const rowA = id => rowsOf(A.id).find(x => x.widget_id === id);
check('setupAll keeps the tuned roles', rowA('t_sales').default_roles === 'SALES_EXEC' && !!rowA('t_sales').tuned_by);
check('setupAll brings an untuned row in step with the registry', rowA('t_boom').default_roles === 'SALES_MGR,OWNER');
check('defaults now come from the company\'s rows', dtDashDefaults_(A.id).t_sales.roles.join() === 'SALES_EXEC');

// ================= 7. a second company: the registry's defaults, not the tuning
const add = ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', gstin: '32AAKFK1234L1Z5', state_code: '32', city: 'Kochi' }, sup), 'add');
const B = add.id;
setupAll(); Store._memo = {}; Store._known = {};
check('the second company has a row per widget', rowsOf(B).map(x => x.widget_id).sort().join(',') === ids, rowsOf(B).map(x => x.widget_id));
check('its rows come from the registry, not the first company\'s tuning', rowsOf(B).find(x => x.widget_id === 't_sales').default_roles === 'SALES_MGR' && !rowsOf(B).find(x => x.widget_id === 't_sales').tuned_by);
check('choices are kept per company: the executive\'s lock is not in the second company', !Store.acrossCompanies(() => Store.all('mdm.user_widget')).some(x => x.company_id === B));

// ================= 8. final review: the time budget, capped lists, a Super admin's lock
global.DT_DASH_BUDGET_MS_ = -1;
g = get(se, 'sales');
check('budget spent: widgets not reached say failed and late, the page still answers', g.data.t_sales && g.data.t_sales.failed === true && g.data.t_sales.late === true && Array.isArray(g.layout));
delete global.DT_DASH_BUDGET_MS_;
g = get(se, 'sales');
check('within the budget the widget is worked out again', g.data.t_sales && !g.data.t_sales.failed && typeof g.data.t_sales.value === 'number');
const capWas = DASH_CAP_['invoices.list']; DASH_CAP_['invoices.list'] = 0;
check('a list as long as its screen\'s cap says capped', get(se, 'sales').data.t_sales.capped === true);
DASH_CAP_['invoices.list'] = capWas;
check('…and not otherwise', !get(se, 'sales').data.t_sales.capped);
ok(api('dash.setFor', { userId: uid(se), items: [{ id: 't_slow', shown: false, locked: true }], reason: 'Super admin keeps it off' }, sup), 'sup lock');
r = api('dash.setFor', { userId: uid(se), items: [{ id: 't_slow', shown: true, locked: false }], reason: 'GM wants it' }, gm);
check('a GM may not change a lock a Super admin set', !r.ok && /dash.locked_super/.test(err(r)), err(r));
check('…the Super admin may', api('dash.setFor', { userId: uid(se), items: [{ id: 't_slow', shown: null, locked: false }], reason: 'Back to role' }, sup).ok);
check('canArrange for a person who may arrange', get(se, 'sales').canArrange === true);
done();
