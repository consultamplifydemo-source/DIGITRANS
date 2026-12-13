// Drop 25 in the HR app (full system's drop25.js, cut to the app): the engine — allowed, defaults, visible, choices, locks, seeding.
// Test widgets are pushed into the registry, all on the HR dashboard (the app's only one): t_hr (Employees), t_boom (throws),
// t_pay (Payroll, which the HR executive may not open) and t_slow.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.code || '') + ':' + e.message).join(' | ');
DASH_WIDGETS_.length = 0;   // the engine on its own: the real widgets (drop25b.js) left out
DASH_WIDGETS_.push(
  { id: 't_hr', dept: 'hr', kind: 'figure', src: 'employees.list', params: {}, mod: 'C7', roles: ['HR_MGR'], open: { page: 'employees', args: {} }, fn: function (a) { return { value: (a.rows || []).length }; } },
  { id: 't_boom', dept: 'hr', kind: 'figure', src: 'employees.list', params: {}, roles: ['HR_MGR'], fn: function () { throw new Error('boom'); } },
  { id: 't_pay', dept: 'hr', kind: 'figure', src: 'pay.home', params: {}, roles: ['HR_MGR'], fn: function () { return { value: 1 }; } },
  { id: 't_slow', dept: 'hr', kind: 'list', src: 'employees.list', params: {}, slow: true, roles: ['HR_MGR'], fn: function (a) { return { value: (a.rows || []).length }; } });
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Sunil Super', 'sunil25@demo.in', ['CLIENT_SUPER']);
const gm = addUser(dt, 'Gita', 'gita25@demo.in', ['GM']);
const own = addUser(dt, 'Omar Owner', 'omar25@demo.in', ['OWNER']);
const sm = addUser(dt, 'Hema Manager', 'hema25@demo.in', ['HR_MGR']);   // L2, in the test widgets' lists
const se = addUser(dt, 'Sara Exec', 'sara25@demo.in', ['HR_EXEC']);   // L3, in no list: takes her department's (D6) widgets
const sk = addUser(dt, 'Kiran Staff', 'kiran25@demo.in', ['STAFF']);   // L4, no HR screen
const me = t => ok(api('me', {}, t), 'me');
const uid = t => me(t).id;
const get = (t, dept, slow) => ok(api('dash.get', { dept, slow: !!slow }, t), 'get ' + dept);
const lay = (d, id) => d.layout.find(x => x.id === id);

// ================= 1. allowed and on by default
let g = get(sm, 'hr');
check('HR manager: t_hr shown with data', lay(g, 't_hr') && lay(g, 't_hr').shown && g.data.t_hr && typeof g.data.t_hr.value === 'number', g);
check('a widget that throws gives failed, the rest still show', lay(g, 't_boom') && g.data.t_boom && g.data.t_boom.failed === true);
check('the quick call leaves the slow widget out; the slow call gives only it', lay(g, 't_slow') && !g.data.t_slow && (() => { const s = get(sm, 'hr', true); return s.data.t_slow && !s.data.t_hr; })());
check('the layout carries what the page needs (kind, open, sort)', lay(g, 't_hr').kind === 'figure' && lay(g, 't_hr').open.page === 'employees' && typeof lay(g, 't_hr').sort === 'number');
check('the payroll widget is in the HR manager\'s layout (she may open Payroll)', !!lay(g, 't_pay'));
check('canLock: not for the HR manager, yes for the GM', g.canLock === false && get(gm, 'hr').canLock === true);
g = get(se, 'hr');
check('HR executive (role in no widget list): her department\'s (D6) widgets are on', lay(g, 't_hr') && lay(g, 't_hr').shown === true);
check('HR executive: the payroll widget is not allowed (no Payroll right)', !lay(g, 't_pay'));
const skU = Auth.user(sk);
g = get(sk, 'hr');
check('staff: t_hr not allowed, not in the layout', !lay(g, 't_hr'));
check('staff: no HR dashboard', dtDashTile_('hr')(skU) === false && !me(sk).dashDepts.includes('hr'));
check('HR manager: People & HR opens on its dashboard (Drop 25.1: dashDepts, no dashboard tile)', me(sm).dashDepts.includes('hr') && !me(sm).tiles.some(t => t.a === 'dash_hr' || t.page === 'dash'));
const smU = Auth.user(sm);
let thrown = ''; try { dtDashCall_(Auth.user(se), 'pay.home', {}, {}); } catch (e) { thrown = e.code; }
check('dtDashCall_ refuses an action whose guard the person fails', thrown === 'no_access', thrown);
check('the payroll widget is not allowed for the HR executive', !dtDashAllowed_(Auth.user(se), DASH_WIDGETS_.find(w => w.id === 't_pay')));
const ctx = {}; dtDashCall_(smU, 'employees.list', {}, ctx);
check('dtDashCall_ keeps the answer in the call memo', Object.keys(ctx).some(k => /employees\.list/.test(k)));
check('a Super admin: every allowed widget on other dashboards', lay(get(sup, 'hr'), 't_hr').shown && lay(get(sup, 'hr'), 't_boom').shown);

// ================= 2. the person arranges
let r = api('dash.arrange', { dept: 'hr', items: [{ id: 't_hr', shown: false, sort: 5 }], userId: uid(se) }, sm);
check('arrange: hiding t_hr', r.ok, err(r));
check('arrange writes only the caller\'s own row (a userId sent is ignored)', Store.find('mdm.user_widget', x => x.widget_id === 't_hr').every(x => x.user_id === uid(sm)));
g = get(sm, 'hr');
check('after hiding: shown false and no data', lay(g, 't_hr').shown === false && !g.data.t_hr && lay(g, 't_hr').sort === 5);
r = api('dash.arrange', { dept: 'hr', items: [{ id: 't_pay', shown: true }] }, se);
check('arrange refuses a widget not allowed for the person', !r.ok, err(r));
ok(api('dash.arrange', { dept: 'hr', reset: true }, sm), 'reset');
g = get(sm, 'hr');
check('Back to my defaults: shown again', lay(g, 't_hr').shown === true && !!g.data.t_hr);

// ================= 3. an admin sets and locks
r = api('dash.setFor', { userId: uid(se), items: [{ id: 't_hr', shown: true, locked: true }], reason: 'Needs to see the people' }, gm);
check('GM locks t_hr shown for the HR executive', r.ok, err(r));
check('setFor answers the target\'s widgets', r.ok && (r.data.widgets || []).some(w => w.id === 't_hr' && w.locked && w.shown));
r = api('dash.arrange', { dept: 'hr', items: [{ id: 't_hr', shown: false }] }, se);
check('the HR executive cannot hide a locked widget', !r.ok && /locked/.test(err(r)), err(r));
g = get(se, 'hr');
check('locked shows in the layout with who locked it', lay(g, 't_hr').locked === true && lay(g, 't_hr').lockedBy === 'Gita');
check('the HR executive was told', Store.find('wf.notification', n => n.recipient_id === uid(se) && /Gita/.test(n.body)).length === 1);
r = api('dash.setFor', { userId: uid(own), items: [{ id: 't_hr', shown: true, locked: true }], reason: 'x' }, gm);
check('a GM may not set someone at L1', !r.ok, err(r));
r = api('dash.setFor', { userId: uid(gm), items: [{ id: 't_hr', shown: true, locked: true }], reason: 'x' }, gm);
check('nobody sets their own', !r.ok, err(r));
r = api('dash.setFor', { userId: uid(se), items: [{ id: 't_hr', shown: true, locked: true }], reason: '  ' }, gm);
check('a reason is needed', !r.ok && /reason/.test(err(r)), err(r));
r = api('dash.setFor', { userId: uid(dt), items: [{ id: 't_hr', shown: true, locked: true }], reason: 'x' }, sup);
check('the DigiTrans account is never set', !r.ok, err(r));
r = api('dash.setFor', { userId: uid(se), items: [{ id: 't_pay', shown: true, locked: true }], reason: 'x' }, gm);
check('a widget not allowed for the target is refused', !r.ok, err(r));
r = api('dash.setFor', { userId: uid(sm), items: [{ id: 't_hr', shown: false, locked: true }], reason: 'x' }, se);
check('without the lock right: refused', !r.ok && /no_access/.test(err(r)), err(r));
// the GM has no Users screen: dash.people and dash.widgetsFor (fix 1)
r = api('dash.widgetsFor', { userId: uid(se) }, gm);
check('GM reads an L3 person\'s widgets (dash.widgetsFor)', r.ok && r.data.userId === uid(se) && r.data.widgets.some(w => w.id === 't_hr' && w.locked), err(r));
check('dash.widgetsFor refused for an L1 person', !api('dash.widgetsFor', { userId: uid(own) }, gm).ok);
check('… for an L2 person', !api('dash.widgetsFor', { userId: uid(sm) }, gm).ok);
check('… for oneself', !api('dash.widgetsFor', { userId: uid(gm) }, gm).ok);
check('… without the lock right', !api('dash.widgetsFor', { userId: uid(sk) }, se).ok);
check('GM locks for an L3/L4 person through setFor after reading', api('dash.setFor', { userId: uid(se), items: [{ id: 't_hr', shown: true, locked: true }], reason: 'Still needed' }, gm).ok);
const ppl = ok(api('dash.people', {}, gm), 'people').people.map(x => x.id);
check('dash.people lists L3/L4 people for the GM, not L1/L2, not self, not DigiTrans', ppl.includes(uid(se)) && ppl.includes(uid(sk)) && !ppl.includes(uid(own)) && !ppl.includes(uid(sm)) && !ppl.includes(uid(gm)) && !ppl.includes(uid(dt)), ppl);
const ppS = ok(api('dash.people', {}, sup), 'people sup').people.map(x => x.id);
check('… the Super admin sees L1 and L2 people too', ppS.includes(uid(own)) && ppS.includes(uid(sm)) && !ppS.includes(uid(dt)));
check('dash.people refused without the lock right', !api('dash.people', {}, se).ok);
check('owner (D1, in no list): the HR widgets are on by default (D1 takes the HR dashboard in this app)', lay(get(own, 'hr'), 't_hr').shown === true && lay(get(own, 'hr'), 't_hr').fromRole === true);
r = api('dash.setFor', { userId: uid(own), items: [{ id: 't_hr', shown: false, locked: false }], reason: 'Not needed' }, sup);
check('the Super admin may set the owner', r.ok, err(r));
check('owner: set hidden (not locked) by the Super admin', lay(get(own, 'hr'), 't_hr').shown === false && lay(get(own, 'hr'), 't_hr').locked === false);
ok(api('dash.setFor', { userId: uid(own), items: [{ id: 't_hr', shown: null, locked: false }], reason: 'Back' }, sup), 'back to role');
check('shown null and not locked: back to From role (row removed)', !Store.find('mdm.user_widget', x => x.user_id === uid(own) && x.widget_id === 't_hr').length && lay(get(own, 'hr'), 't_hr').shown === true && lay(get(own, 'hr'), 't_hr').fromRole === true);

// ================= 4. losing the right, the module, wins over a lock
ok(api('access.save', { userId: uid(se), changes: [{ code: 'mdm.employee.view', state: 'deny' }], reason: 'No employees' }, sup), 'deny');
check('right taken away: t_hr gone although locked shown', !lay(get(se, 'hr'), 't_hr'));
ok(api('access.save', { userId: uid(se), changes: [{ code: 'mdm.employee.view', state: 'role' }], reason: 'Employees again' }, sup), 'undeny');
check('right back: t_hr back', !!lay(get(se, 'hr'), 't_hr'));
ok(api('access.save', { userId: uid(se), hide: ['C7'], reason: 'No HR core module' }, sup), 'hide C7');
check('module hidden for the person: t_hr gone, and the tile (nothing else allowed there)', !lay(get(se, 'hr'), 't_hr') && !me(se).dashDepts.includes('hr'));
ok(api('access.save', { userId: uid(se), show: ['C7'], reason: 'HR core again' }, sup), 'show C7');
check('module shown again: t_hr back', !!lay(get(se, 'hr'), 't_hr'));
r = api('modules.apply', { changes: [{ code: 'C7', on: false }], reason: 'Test' }, dt);
if (r.ok) {
  check('module switched off for the company: t_hr gone', !lay(get(sm, 'hr'), 't_hr'));
  ok(api('modules.apply', { changes: [{ code: 'C7', on: true }], reason: 'Test' }, dt), 'C7 on');
  check('module on again: t_hr back', !!lay(get(sm, 'hr'), 't_hr'));
} else check('module C7 could not be switched off in this data: ' + err(r), true);

// ================= 5. Access card: widgets for the admin
const ag = ok(api('access.get', { userId: uid(se) }, sup), 'ag');
check('access.get lists the person\'s widgets for an admin who may lock', Array.isArray(ag.widgets) && ag.widgets.some(w => w.id === 't_hr' && w.dept === 'hr' && w.locked === true && w.fromRole === false));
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
check('dash.defaults is DigiTrans only', !api('dash.defaults', {}, sup).ok && ok(api('dash.defaults', {}, dt), 'dd').widgets.some(w => w.id === 't_hr' && w.roles.join() === 'HR_MGR'));
r = api('dash.defaultsSave', { widgetId: 't_hr', roles: ['HR_EXEC'], reason: '' }, dt);
check('defaultsSave needs a reason', !r.ok && /reason/.test(err(r)), err(r));
r = api('dash.defaultsSave', { widgetId: 't_hr', roles: ['NOPE'], reason: 'x' }, dt);
check('defaultsSave refuses an unknown role', !r.ok, err(r));
ok(api('dash.defaultsSave', { widgetId: 't_hr', roles: ['HR_EXEC'], reason: 'Executives watch the people' }, dt), 'tune');
check('defaultsSave is refused for the Super admin', !api('dash.defaultsSave', { widgetId: 't_hr', roles: ['OWNER'], reason: 'x' }, sup).ok);
check('the tuning is logged as a switch', Store.find('wf.audit_log', a => a.action === 'switch' && /Executives watch the people/.test(a.reason || '')).length >= 1);
DASH_WIDGETS_.find(w => w.id === 't_boom').roles = ['HR_MGR', 'OWNER'];
setupAll(); Store._memo = {}; Store._known = {};
const rowA = id => rowsOf(A.id).find(x => x.widget_id === id);
check('setupAll keeps the tuned roles', rowA('t_hr').default_roles === 'HR_EXEC' && !!rowA('t_hr').tuned_by);
check('setupAll brings an untuned row in step with the registry', rowA('t_boom').default_roles === 'HR_MGR,OWNER');
check('defaults now come from the company\'s rows', dtDashDefaults_(A.id).t_hr.roles.join() === 'HR_EXEC');

// ================= 7. a second company: the registry's defaults, not the tuning
const add = ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', gstin: '32AAKFK1234L1Z5', state_code: '32', city: 'Kochi' }, sup), 'add');
const B = add.id;
setupAll(); Store._memo = {}; Store._known = {};
check('the second company has a row per widget', rowsOf(B).map(x => x.widget_id).sort().join(',') === ids, rowsOf(B).map(x => x.widget_id));
check('its rows come from the registry, not the first company\'s tuning', rowsOf(B).find(x => x.widget_id === 't_hr').default_roles === 'HR_MGR' && !rowsOf(B).find(x => x.widget_id === 't_hr').tuned_by);
check('choices are kept per company: the HR executive\'s lock is not in the second company', !Store.acrossCompanies(() => Store.all('mdm.user_widget')).some(x => x.company_id === B));

// ================= 8. final review: the time budget, capped lists, a Super admin's lock
global.DT_DASH_BUDGET_MS_ = -1;
g = get(se, 'hr');
check('budget spent: widgets not reached say failed and late, the page still answers', g.data.t_hr && g.data.t_hr.failed === true && g.data.t_hr.late === true && Array.isArray(g.layout));
delete global.DT_DASH_BUDGET_MS_;
g = get(se, 'hr');
check('within the budget the widget is worked out again', g.data.t_hr && !g.data.t_hr.failed && typeof g.data.t_hr.value === 'number');
const capWas = DASH_CAP_['employees.list']; DASH_CAP_['employees.list'] = 0;
check('a list as long as its screen\'s cap says capped', get(se, 'hr').data.t_hr.capped === true);
DASH_CAP_['employees.list'] = capWas;
check('…and not otherwise', !get(se, 'hr').data.t_hr.capped);
ok(api('dash.setFor', { userId: uid(se), items: [{ id: 't_slow', shown: false, locked: true }], reason: 'Super admin keeps it off' }, sup), 'sup lock');
r = api('dash.setFor', { userId: uid(se), items: [{ id: 't_slow', shown: true, locked: false }], reason: 'GM wants it' }, gm);
check('a GM may not change a lock a Super admin set', !r.ok && /dash.locked_super/.test(err(r)), err(r));
check('…the Super admin may', api('dash.setFor', { userId: uid(se), items: [{ id: 't_slow', shown: null, locked: false }], reason: 'Back to role' }, sup).ok);
check('canArrange for a person who may arrange', get(se, 'hr').canArrange === true);
done();
