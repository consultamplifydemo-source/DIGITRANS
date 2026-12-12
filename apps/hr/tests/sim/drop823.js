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
// HR app: the people are an HR executive and an HR executive moved to Accountant (the live case was Sales to Purchase, departments not here)
const sales = addUser(dt, 'Asha Sales', 'asha@demo.in', ['HR_EXEC']);
const rb = addUser(dt, 'Reuben John', 'reuben@demo.in', ['HR_EXEC']);
const uid = login => Store.find('mdm.user', u => u.login === login)[0].id;
const can = (t, code) => Auth.user(t).can(code);
const users = () => ok(api('users.list', {}, boss), 'users');
const saveRoles = (t, login, roles) => { const u = users().users.find(x => x.login === login); return api('users.save', { id: u.id, version: u.version, name: u.name, login: u.login, lang: 'en', status: 'active', roles }, t); };

// ---------- 1. a role taken away stops at once
check('Reuben starts as an HR Executive and may add employees', can(rb, 'mdm.employee.create'));
ok(saveRoles(boss, 'reuben@demo.in', ['ACCOUNTANT']), 'move');
const acc = ok(api('access.get', { userId: uid('reuben@demo.in') }, boss), 'acc');
const feat = c => { let f = null; acc.modules.forEach(m => m.features.forEach(x => { if (x.code === c) f = x; })); return f; };
check('moved to Accountant: no right to add employees, at once', !can(rb, 'mdm.employee.create') && can(rb, 'fin.expense_claim.approve'));
check('the Access screen agrees: adding an employee is not from his role any more', acc.user.roles.join() === 'Accountant' && feat('mdm.employee.create') && feat('mdm.employee.create').role === false);
check('Users shows the one role', users().users.find(x => x.login === 'reuben@demo.in').roles.join() === 'ACCOUNTANT');
check('notices to HR Executives no longer reach him', !dtUsersInRole_('HR_EXEC').some(u => u.login === 'reuben@demo.in'));
// an override until a date holds through that whole day
const ymd = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');   // today in India (the UTC date lags until 05:30)
ok(api('access.save', { userId: uid('reuben@demo.in'), changes: [{ code: 'hr.payroll_run.view', state: 'deny' }], reason: 'Audit week', until: ymd }, boss), 'deny until');
check('a denial until today holds for the rest of today, on the screen and in the check alike', !can(rb, 'hr.payroll_run.view'));

// ---------- 2. the job-role catalogue
const list = () => ok(api('jobroles.list', {}, boss), 'jr');
let L = list();
const jobs = L.roles.filter(r => r.kind === 'job');
// HR app: the job roles of the modules kept (CORE, C1, C2, C5, C7, C8, C12, TRN): 11 of the full system's 75, in management, Accounts and HR
check('11 job roles of this app\'s modules, all off to start with', jobs.length === 11 && jobs.every(r => !r.on) && L.onCount === 0 && ['D1', 'D2', 'D6'].every(d => jobs.some(r => r.dept === d)));
check('the system roles are listed as always on', L.roles.filter(r => r.kind === 'system').every(r => r.on) && L.roles.some(r => r.code === 'HR_EXEC' && r.kind === 'system'));
// HR app: the industry modules' job roles (kitchen, patients, fleet, service, enrolment) are other departments': not here
check('job roles cover the people modules (payroll, recruitment, attendance, training)', ['PAYROLL_EXEC', 'RECRUITER', 'TIME_OFFICE', 'TRAINING_COORD'].every(c => jobs.some(r => r.code === c)));
const des = () => ok(api('designations.list', {}, boss), 'dl').rows;
const jrDes = code => des().find(d => d.code === 'JR-' + code);
// HR app: the line part (QC Inspector reporting to QC Manager, both job roles) has no pair here: every job role of this app reports to a
// system role, which has no designation of its own until the company makes one, so the line is filled when the role is switched on
check('each job role has its designation on the org chart, off as well', jobs.every(r => jrDes(r.code) && jrDes(r.code).status === 'inactive'));
// HR app: the HR executive reads roles (mdm.role.view, as in the full system), so the person without it is a cashier, as the sales executive was
const clerk = addUser(dt, 'Cyril Cashier', 'cyril@demo.in', ['CASHIER']);
check('only an admin may switch job roles', !api('jobroles.apply', { changes: [{ code: 'RECRUITER', on: true }], reason: 'x' }, sales).ok && !api('jobroles.apply', { changes: [{ code: 'RECRUITER', on: true }], reason: 'x' }, clerk).ok && !api('jobroles.list', {}, clerk).ok);
check('a system role cannot be switched off', !api('jobroles.apply', { changes: [{ code: 'HR_EXEC', on: false }], reason: 'x' }, boss).ok);
check('a reason is needed', !api('jobroles.apply', { changes: [{ code: 'RECRUITER', on: true }] }, boss).ok);
check('a role that is off cannot be given', /switched off/.test(JSON.stringify(saveRoles(boss, 'asha@demo.in', ['HR_EXEC', 'TIME_OFFICE']))));
check('Users lists it as off', users().roles.find(r => r.code === 'TIME_OFFICE').on === false);
// switch two on
L = ok(api('jobroles.apply', { changes: [{ code: 'RECRUITER', on: true }, { code: 'PAYROLL_EXEC', on: true }], reason: 'We hire and run payroll in house' }, boss), 'on');
check('switched on: the roles and their designations', L.roles.find(r => r.code === 'RECRUITER').on && jrDes('RECRUITER').status === 'active' && L.onCount === 2);
const qc = addUser(dt, 'Quinn Recruiter', 'quinn@demo.in', ['RECRUITER']);
const desk = addUser(dt, 'Dina Desk', 'dina@demo.in', ['PAYROLL_EXEC']);
check('a Recruitment Executive adds candidates but cannot approve offers or see salaries', can(qc, 'hr.candidate.create') && !can(qc, 'hr.offer.approve') && !can(qc, 'mdm.employee.view_sensitive'));
check('a Payroll Executive prepares payroll but cannot approve, release or post it', can(desk, 'hr.payroll_run.create') && !can(desk, 'hr.payroll_run.approve') && !can(desk, 'hr.payroll_run.authorise') && !can(desk, 'hr.payroll_run.post'));
const rights = ok(api('jobroles.rights', { code: 'RECRUITER' }, boss), 'rights');
check('the rights of a role can be read in plain words by module', rights.modules.some(m => m.code === 'C7' && m.rights.some(x => /candidate/i.test(x.label))));
// switch one off with someone holding it
let r = ok(api('jobroles.apply', { changes: [{ code: 'RECRUITER', on: false }], reason: 'Hiring outsourced' }, boss), 'off?');
check('switching off a role people hold asks first, naming them', r.needConfirm && /Quinn Recruiter/.test(r.affected.join()));
check('nothing is switched before that', can(qc, 'hr.candidate.create'));
ok(api('jobroles.apply', { changes: [{ code: 'RECRUITER', on: false }], reason: 'Hiring outsourced', confirm: true }, boss), 'off');
check('switched off: the person keeps nothing from it, at once', !can(qc, 'hr.candidate.create') && !ok(api('me', {}, qc), 'me').tiles.some(t => t.a === 'recruitment'));
check('its designation is off with it, and the person is told', jrDes('RECRUITER').status === 'inactive' && Store.find('wf.notification', n => /Recruitment Executive was switched off/.test(n.body)).length === 1);
check('the assignment is kept: switched on again, the rights come back', (() => { ok(api('jobroles.apply', { changes: [{ code: 'RECRUITER', on: true }], reason: 'Back in house' }, boss), 'on2'); return can(qc, 'hr.candidate.create'); })());
check('a job role whose module is off is shown so', (() => { ok(api('modules.apply', { changes: [{ code: 'TRN', on: false }], confirm: true }, dt), 'TRN off'); const off = list().roles.find(r => r.code === 'TRAINING_COORD').moduleOn === false; ok(api('modules.apply', { changes: [{ code: 'TRN', on: true }], confirm: true }, dt), 'TRN on'); return off && list().roles.find(r => r.code === 'TRAINING_COORD').moduleOn !== false; })()   /* HR app: the training module switched off and on (the kitchen module is not here) */);
check('the edit log records the switching', Store.find('wf.audit_log', a => /Job role Recruitment Executive switched off: Hiring outsourced/.test(JSON.stringify(a))).length >= 1);
check('a second setupAll keeps the choices (two on, the rest off)', (() => { setupAll(); ['mdm.role', 'mdm.designation', 'mdm.role_permission'].forEach(f => Store.forget(f)); Store._memo = {}; return list().onCount === 2 && jrDes('RECRUITER').status === 'active'; })());

// ---------- 3. giving roles
r = saveRoles(hr, 'asha@demo.in', ['HR_EXEC', 'OWNER']);
check('the HR manager cannot make someone an owner', !r.ok && /your level or above/.test(JSON.stringify(r)));
r = saveRoles(hr, 'asha@demo.in', ['HR_EXEC', 'GM']);
check('nor a General Manager (the same level as HR)', !r.ok);
check('HR can give roles below their level', saveRoles(hr, 'asha@demo.in', ['HR_EXEC', 'STOREKEEPER']).ok);
r = saveRoles(hr, 'hema@demo.in', ['HR_MGR', 'ACCOUNTANT']);
check('nobody changes their own roles', !r.ok && /Someone else/.test(JSON.stringify(r)));
check('the Super admin can give a General Manager role', saveRoles(boss, 'asha@demo.in', ['HR_EXEC', 'GM']).ok);
const gmRole = Store.find('mdm.role', x => x.code === 'GM')[0];
r = api('designations.save', { title: 'Deputy GM', dept: 'D1', level: 'L2', role: gmRole.id }, hr);
check('HR cannot set a senior role on a designation (it would be given to whoever fills it)', !r.ok && /your level or above/.test(JSON.stringify(r)));
done();
