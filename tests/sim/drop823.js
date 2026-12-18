// Drop 8.2.3: roles. (1) A role taken away today stops at once everywhere (live 15 Nov 2026: a Sales Executive moved to Purchase
// Executive still showed sales rights on the Access screen until midnight). (2) The job-role catalogue: 75 roles across every
// module, all off; switched on and off by an admin; off gives nobody anything; designations follow. (3) Giving roles: nobody
// changes their own, and roles at or above your level are given by the Super admin or an owner only.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const boss = addUser(dt, 'Client Super', 'super@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const sales = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const rb = addUser(dt, 'Reuben John', 'reuben@demo.in', ['SALES_EXEC']);
const uid = login => Store.find('mdm.user', u => u.login === login)[0].id;
const can = (t, code) => Auth.user(t).can(code);
const users = () => ok(api('users.list', {}, boss), 'users');
const saveRoles = (t, login, roles) => { const u = users().users.find(x => x.login === login); return api('users.save', { id: u.id, version: u.version, name: u.name, login: u.login, lang: 'en', status: 'active', roles }, t); };

// ---------- 1. a role taken away stops at once
check('Reuben starts as a Sales Executive and may place sales orders', can(rb, 'sales.sales_order.create'));
ok(saveRoles(boss, 'reuben@demo.in', ['PURCHASE_EXEC']), 'move');
const acc = ok(api('access.get', { userId: uid('reuben@demo.in') }, boss), 'acc');
const feat = c => { let f = null; acc.modules.forEach(m => m.features.forEach(x => { if (x.code === c) f = x; })); return f; };
check('moved to Purchase Executive: no sales order rights, at once', !can(rb, 'sales.sales_order.create') && can(rb, 'purchase.purchase_order.create'));
check('the Access screen agrees: placing a sales order is not from his role any more', acc.user.roles.join() === 'Purchase Executive' && feat('sales.sales_order.create') && feat('sales.sales_order.create').role === false);
check('Users shows the one role', users().users.find(x => x.login === 'reuben@demo.in').roles.join() === 'PURCHASE_EXEC');
check('notices to Sales Executives no longer reach him', !dtUsersInRole_('SALES_EXEC').some(u => u.login === 'reuben@demo.in'));
// an override until a date holds through that whole day
const ymd = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');   // today in India (the UTC date lags until 05:30)
ok(api('access.save', { userId: uid('reuben@demo.in'), changes: [{ code: 'purchase.registers.view', state: 'deny' }], reason: 'Audit week', until: ymd }, boss), 'deny until');
check('a denial until today holds for the rest of today, on the screen and in the check alike', !can(rb, 'purchase.registers.view'));

// ---------- 2. the job-role catalogue
const list = () => ok(api('jobroles.list', {}, boss), 'jr');
let L = list();
const jobs = L.roles.filter(r => r.kind === 'job');
check('78 job roles across the departments (Drop 26: three in R&D), all off to start with', jobs.length === 78 && jobs.every(r => !r.on) && L.onCount === 0 && ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'].every(d => jobs.some(r => r.dept === d)));
check('the system roles are listed as always on', L.roles.filter(r => r.kind === 'system').every(r => r.on) && L.roles.some(r => r.code === 'SALES_EXEC' && r.kind === 'system'));
check('job roles cover the industry modules too (kitchen, patients, fleet, service, enrolment)', ['HEAD_CHEF', 'DOCTOR', 'FLEET_MGR', 'SERVICE_MGR', 'TEACHER'].every(c => jobs.some(r => r.code === c)));
const des = () => ok(api('designations.list', {}, boss), 'dl').rows;
const jrDes = code => des().find(d => d.code === 'JR-' + code);
check('each job role has its designation on the org chart, off as well, reporting along the usual line', jobs.every(r => jrDes(r.code) && jrDes(r.code).status === 'inactive') &&
  jrDes('QC_INSPECTOR').reportsTo === jrDes('QC_MGR').id);
check('only an admin may switch job roles', !api('jobroles.apply', { changes: [{ code: 'QC_INSPECTOR', on: true }], reason: 'x' }, sales).ok && !api('jobroles.list', {}, sales).ok);
check('a system role cannot be switched off', !api('jobroles.apply', { changes: [{ code: 'SALES_EXEC', on: false }], reason: 'x' }, boss).ok);
check('a reason is needed', !api('jobroles.apply', { changes: [{ code: 'QC_INSPECTOR', on: true }] }, boss).ok);
check('a role that is off cannot be given', /switched off/.test(JSON.stringify(saveRoles(boss, 'asha@demo.in', ['SALES_EXEC', 'QC_INSPECTOR']))));
check('Users lists it as off', users().roles.find(r => r.code === 'QC_INSPECTOR').on === false);
// switch two on
L = ok(api('jobroles.apply', { changes: [{ code: 'QC_INSPECTOR', on: true }, { code: 'SALES_COORD', on: true }], reason: 'We inspect goods and have an order desk' }, boss), 'on');
check('switched on: the roles and their designations', L.roles.find(r => r.code === 'QC_INSPECTOR').on && jrDes('QC_INSPECTOR').status === 'active' && L.onCount === 2);
if (Modules.on(Store.all('mdm.company')[0].id).QC === false) ok(api('modules.apply', { changes: [{ code: 'QC', on: true }], confirm: true }, dt), 'QC on');
const qc = addUser(dt, 'Quinn Inspector', 'quinn@demo.in', ['QC_INSPECTOR']);
const desk = addUser(dt, 'Dina Desk', 'dina@demo.in', ['SALES_COORD']);
check('a Quality Inspector inspects goods but cannot override lab samples or see salaries', can(qc, 'purchase.goods_receipt.inspect') && !can(qc, 'purchase.lab_sample.override') && !can(qc, 'mdm.employee.view_sensitive'));
check('a Sales Coordinator takes orders but cannot confirm, bill or change prices', can(desk, 'sales.sales_order.create') && !can(desk, 'sales.sales_order.confirm') && !can(desk, 'sales.invoice.issue') && !can(desk, 'mdm.item.floor_price.edit'));
const rights = ok(api('jobroles.rights', { code: 'QC_INSPECTOR' }, boss), 'rights');
check('the rights of a role can be read in plain words by module', rights.modules.some(m => m.code === 'QC' && m.rights.some(x => /Inspect received goods/.test(x.label))));
// switch one off with someone holding it
let r = ok(api('jobroles.apply', { changes: [{ code: 'QC_INSPECTOR', on: false }], reason: 'Lab outsourced' }, boss), 'off?');
check('switching off a role people hold asks first, naming them', r.needConfirm && /Quinn Inspector/.test(r.affected.join()));
check('nothing is switched before that', can(qc, 'purchase.goods_receipt.inspect'));
ok(api('jobroles.apply', { changes: [{ code: 'QC_INSPECTOR', on: false }], reason: 'Lab outsourced', confirm: true }, boss), 'off');
check('switched off: the person keeps nothing from it, at once', !can(qc, 'purchase.goods_receipt.inspect') && !ok(api('me', {}, qc), 'me').tiles.some(t => t.a === 'inspect'));
check('its designation is off with it, and the person is told', jrDes('QC_INSPECTOR').status === 'inactive' && Store.find('wf.notification', n => /Quality Inspector was switched off/.test(n.body)).length === 1);
check('the assignment is kept: switched on again, the rights come back', (() => { ok(api('jobroles.apply', { changes: [{ code: 'QC_INSPECTOR', on: true }], reason: 'Back in house' }, boss), 'on2'); return can(qc, 'purchase.goods_receipt.inspect'); })());
check('a job role whose module is off is shown so', list().roles.find(r => r.code === 'HEAD_CHEF').moduleOn === Modules.on(Store.all('mdm.company')[0].id).KOT !== false);
check('the edit log records the switching', Store.find('wf.audit_log', a => /Job role Quality Inspector switched off: Lab outsourced/.test(JSON.stringify(a))).length >= 1);
check('a second setupAll keeps the choices (two on, the rest off)', (() => { setupAll(); ['mdm.role', 'mdm.designation', 'mdm.role_permission'].forEach(f => Store.forget(f)); Store._memo = {}; return list().onCount === 2 && jrDes('QC_INSPECTOR').status === 'active'; })());

// ---------- 3. giving roles
r = saveRoles(hr, 'asha@demo.in', ['SALES_EXEC', 'OWNER']);
check('the HR manager cannot make someone an owner', !r.ok && /your level or above/.test(JSON.stringify(r)));
r = saveRoles(hr, 'asha@demo.in', ['SALES_EXEC', 'GM']);
check('nor a General Manager (the same level as HR)', !r.ok);
check('HR can give roles below their level', saveRoles(hr, 'asha@demo.in', ['SALES_EXEC', 'STOREKEEPER']).ok);
r = saveRoles(hr, 'hema@demo.in', ['HR_MGR', 'ACCOUNTANT']);
check('nobody changes their own roles', !r.ok && /Someone else/.test(JSON.stringify(r)));
check('the Super admin can give a General Manager role', saveRoles(boss, 'asha@demo.in', ['SALES_EXEC', 'GM']).ok);
const gmRole = Store.find('mdm.role', x => x.code === 'GM')[0];
r = api('designations.save', { title: 'Deputy GM', dept: 'D1', level: 'L2', role: gmRole.id }, hr);
check('HR cannot set a senior role on a designation (it would be given to whoever fills it)', !r.ok && /your level or above/.test(JSON.stringify(r)));
done();
