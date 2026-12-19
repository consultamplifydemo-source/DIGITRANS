// 19 Dec 2026 on screen, phone width: with the HR module (C7) switched off, the employee form leaves out the fields a save would not keep
// (gender, date of birth, attendance, probation), keeps name, mobile and address, and still fits a phone.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles) => ok(api('users.save', { name, login, roles }, dt), name);
  const o = mk('Omana', 'omana.mo@demo.in', ['OWNER']); const owner = signInAs('omana.mo@demo.in', o.tempPin, '471990');
  const h = mk('Hema', 'hema.mo@demo.in', ['HR_MGR']); const hr = signInAs('hema.mo@demo.in', h.tempPin, '581990');
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const md = ok(api('designations.save', { title: 'Managing Director X', dept: 'D1', level: 'L1', grade: 1, head: true, role: roleId('OWNER') }, dt), 'des').rows.find(x => x.title === 'Managing Director X').id;
  const pos = ok(api('positions.save', { designationId: md, headcount: 1, top: true }, owner), 'pos').saved.id;
  const e = ok(api('employees.save', { first: 'Mohan', type: 'permanent', joined: '2026-04-01', positionId: pos, phone: '9847011112' }, hr), 'new').employee;
  const k = await uikit('modoff');
  const open = async () => { await k.signIn('hema.mo@demo.in', '581990'); await k.p.evaluate(id => openEmployee(id), e.id); await k.wait(1500); };
  const vis = sel => k.p.$eval(sel, el => !!el.closest('label.f') && el.closest('label.f').offsetParent !== null).catch(() => false);
  await open();
  k.expect('HR on: gender is offered', await vis('#ef_gender'));
  const sw = Store.find('cfg.module_switch', r => r.module_code === 'C7')[0];
  Tx.run('test', null, tx => tx.update('cfg.module_switch', sw.id, { is_on: false }));
  await open();
  k.expect('HR off: gender, date of birth, attendance and probation are left out', !(await vis('#ef_gender')) && !(await vis('#ef_dob')) && !(await vis('#ef_mode')) && !(await vis('#ef_probdays')));
  k.expect('HR off: name, mobile and address stay', (await vis('#ef_first')) && (await vis('#ef_phone')) && (await vis('#ef_a1')));
  k.expect('fits a phone', await k.fits()); await k.shot('1-form');
  await k.p.fill('#ef_first', 'Mohana'); await k.p.dispatchEvent('#ef_first', 'input'); await k.p.click('button:has-text("Save")'); await k.wait(1500);
  k.expect('saving still works', Store.get('mdm.employee', e.id).first_name === 'Mohana');
  await k.done();
})();
