// Drop 19.73: a sign-in that exists linked to an employee record. In the hr20 company, Hema (HR) and Ravi sign in but have no employee
// record. Ravi is hired as a store keeper with the same mobile: Give sign-in access links his sign-in (no second one, his PIN works).
// Hema's record is made from Users › Make an employee record. Meena's record exists without a sign-in and is linked from Users;
// a wrong link is undone. Refusals: a sign-in linked elsewhere, a record that already signs in, the DigiTrans account, no right.
const { check, signInAs, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
const s = hr20('1973'), { dt, hr, owner, P, T, ok } = s;
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') + (r.error ? ' ' + (r.error.message || r.error) : '');
const ravi = ok(api('users.save', { name: 'Ravi Kumar', login: '9847019731', roles: ['STOREKEEPER'] }, dt), 'ravi'); const raviT = signInAs('9847019731', ravi.tempPin, '519731');
const meenaU = ok(api('users.save', { name: 'Meena Nair', login: 'meena1973@demo.in', roles: ['SALES_EXEC'] }, dt), 'meena'); const meenaT = signInAs('meena1973@demo.in', meenaU.tempPin, '529731');
const uid = login => Store.find('mdm.user', u => u.login === login)[0].id;
{ const ps = Store.get('mdm.position', P.sk); ok(api('positions.save', { id: P.sk, version: ps.version, designationId: s.D.sk, headcount: 8, reportsTo: P.sm }, owner), 'headcount'); }
const supU = ok(api('users.save', { name: 'Sara Admin', login: 'sara1973@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'sup'); const sup = signInAs('sara1973@demo.in', supU.tempPin, '539731');
const users0 = Store.all('mdm.user').length;
check('dictionary hr-1.1 holds dd-2.65\'s captions (lk.*)', DT.DD_VERSION === 'hr-1.1' && Store.all('cfg.ui_text').filter(t => /^lk\./.test(t.key)).length === 16);
check('before: Ravi has no employee record, so My profile does not open', !api('profile.get', {}, raviT).ok || !(api('profile.get', {}, raviT).data || {}).employee);

// ---- 1. Ravi is hired with the same mobile: his sign-in is linked, not doubled
const hired = ok(api('employees.save', { type: 'permanent', joined: '2025-06-01', giveAccess: true, att: { mode: 'not_tracked' }, first: 'Ravi', last: 'Kumar', positionId: P.sk, phone: '9847019731' }, hr), 'hire ravi');
check('Give sign-in access linked Ravi\'s sign-in: no new user, no new PIN', hired.secrets && hired.secrets.linked && hired.secrets.login === '9847019731' && !hired.secrets.pin && Store.all('mdm.user').length === users0, hired.secrets);
check('his user points to the record; Employee role added, Store keeper role kept', Store.get('mdm.user', uid('9847019731')).employee_id === hired.employee.id && hired.secrets.rolesAdded.indexOf('STAFF') >= 0 &&
  Store.find('mdm.user_role', x => x.user_id === uid('9847019731') && dtRoleCurrent_(x)).length === 2);
check('his own PIN still works, and My profile opens now', ok(api('auth.signIn', { login: '9847019731', secret: '519731' }), 'pin') && api('profile.get', {}, raviT).ok);
check('the link is in the edit log on both', Store.find('wf.audit_log', a => a.record_id === hired.employee.id && /Sign-in linked: 9847019731/.test(a.reason || '')).length === 1 && Store.find('wf.audit_log', a => a.record_id === uid('9847019731') && /Linked to employee/.test(a.reason || '')).length === 1);

// ---- 2. Users: Hema has no record; Make an employee record links her on save
let ul = ok(api('users.list', {}, sup), 'users');
const hemaRow = ul.users.find(u => u.login === s.loginHr);
check('Users shows Hema with no employee record, and who has one', hemaRow && hemaRow.employee === null && ul.users.find(u => u.login === '9847019731').employee.name === 'Ravi Kumar', [hemaRow && hemaRow.employee, ul.users.find(u => u.login === '9847019731').employee, ul.canMakeEmployee]);
const hemaE = ok(api('employees.save', { type: 'permanent', joined: '2024-04-01', att: { mode: 'not_tracked' }, first: 'Hema', positionId: P.sk, workEmail: s.loginHr, linkUserId: hemaRow.id }, hr), 'hema record');
check('Make an employee record: saved and linked to Hema\'s sign-in', hemaE.secrets && hemaE.secrets.linked && Store.get('mdm.user', hemaRow.id).employee_id === hemaE.employee.id && Store.all('mdm.user').length === users0);
let r = api('employees.unlink', { id: hemaE.employee.id, reason: 'test' }, hr);
check('nobody unlinks their own sign-in', !r.ok && /Someone else/.test(err(r)), err(r));

// ---- 3. Meena's record exists without a sign-in; linked from Users, then the wrong link undone
const mE = ok(api('employees.save', { type: 'permanent', joined: '2025-01-01', att: { mode: 'not_tracked' }, first: 'Meena', last: 'Nair', positionId: P.sk, phone: '9847019739' }, hr), 'meena record').employee;
let g = ok(api('employees.get', { id: mE.id }, hr), 'get');
check('her record offers the sign-ins that could be linked', (g.employee.linkable || []).some(u => u.login === 'meena1973@demo.in') && !g.employee.linkable.some(u => u.login === s.loginOwner && false));
ul = ok(api('users.list', {}, sup), 'users');
check('Users lists her among employees with no sign-in', ul.noSignIn.some(e => e.id === mE.id) && !ul.noSignIn.some(e => e.id === hired.employee.id));
r = api('employees.link', { id: mE.id, userId: uid('9847019731') }, sup);
check('a sign-in linked to another record is refused', !r.ok && /already linked/.test(err(r)), err(r));
r = api('employees.link', { id: hired.employee.id, userId: uid('meena1973@demo.in') }, sup);
check('a record that already signs in is refused', !r.ok && /already signs in/.test(err(r)), err(r));
r = api('employees.link', { id: mE.id, userId: Store.find('mdm.user', u => dtBool_(u.is_protected))[0].id }, sup);
check('the DigiTrans account is never linked', !r.ok);
r = api('employees.link', { id: mE.id, userId: uid('meena1973@demo.in') }, T.anu);
check('a store keeper may not link', !r.ok);
const lk = ok(api('employees.link', { id: mE.id, userId: uid('meena1973@demo.in') }, sup), 'link');
check('linked from Users by the Super admin (who keeps users)', lk.linked.linked && Store.get('mdm.user', uid('meena1973@demo.in')).employee_id === mE.id && lk.employee.access.login === 'meena1973@demo.in');
r = api('employees.unlink', { id: mE.id, reason: '' }, hr);
check('unlinking needs a reason', !r.ok);
ok(api('employees.unlink', { id: mE.id, reason: 'Wrong Meena' }, hr), 'unlink');
check('unlinked: her sign-in stays, without the record', !Store.get('mdm.user', uid('meena1973@demo.in')).employee_id && Store.get('mdm.user', uid('meena1973@demo.in')).status === 'active' && Store.find('wf.audit_log', a => a.record_id === mE.id && /unlinked.*Wrong Meena/.test(a.reason || '')).length === 1);

// ---- the screens: Users in Malayalam (the Super admin) and the employee form (HR)
(async () => {
  ok(api('user.language', { lang: 'ml' }, sup), 'ml');
  const k = await uikit('1973');
  await k.signIn('sara1973@demo.in', '539731'); await k.go('users', 2000);
  await k.p.evaluate(id => editUser(id), uid('meena1973@demo.in')); await k.wait(500);
  let t = await k.text();
  k.expect('Users › Meena: Employee record, not linked, with Link to this employee and Make an employee record (Malayalam)', t.includes('ജീവനക്കാരന്റെ രേഖ') && t.includes('ഈ ജീവനക്കാരനുമായി ബന്ധിപ്പിക്കുക') && t.includes('ജീവനക്കാരന്റെ രേഖ ഉണ്ടാക്കുക'), t.slice(0, 300));
  k.expect('the user page fits a phone', await k.fits()); await k.shot('1-user');
  await k.p.selectOption('#lk_emp', mE.id); await k.p.evaluate(id => lkUserLink(id), uid('meena1973@demo.in')); await k.wait(1500);
  k.expect('Link to this employee from the screen', Store.get('mdm.user', uid('meena1973@demo.in')).employee_id === mE.id);
  await k.p.evaluate(id => editUser(id), uid('9847019731')); await k.wait(500);
  k.expect('a linked user shows the record with Open the employee record', (await k.text()).includes('Ravi Kumar') && (await k.text()).includes('ജീവനക്കാരന്റെ രേഖ തുറക്കുക'));
  const nu = ok(api('users.save', { name: 'Kiran Das', login: 'kiran1973@demo.in', roles: ['SALES_EXEC'] }, dt), 'kiran');
  await k.go('users', 1500); await k.p.evaluate(id => editUser(id), uid('kiran1973@demo.in')); await k.wait(400);
  await k.p.evaluate(id => lkMakeEmp(id), uid('kiran1973@demo.in')); await k.wait(1500);
  t = await k.text();
  k.expect('Make an employee record opens the form with the name and e-mail, saying it will be linked', t.includes('kiran1973@demo.in') && await k.p.inputValue('#ef_first') === 'Kiran' && await k.p.inputValue('#ef_last') === 'Das' && !(await k.p.$('#ef_access')));
  await k.shot('2-make');
  done(); await k.done();
})();
