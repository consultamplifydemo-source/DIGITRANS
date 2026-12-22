// 19 Dec 2026: a column of a module switched off keeps its old value on a save (Rules.check). Found on ABTEC (HR module C7 off):
// the employee form offered Gender, said Saved, and the edit log showed gender changed, while the sheet kept it blank.
// Now the edit log leaves such columns out (nothing that was not written is logged) and the form gets offCols to leave them out.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 800)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const md = ok(api('designations.save', { title: 'Managing Director X', dept: 'D1', level: 'L1', grade: 1, head: true, role: roleId('OWNER') }, dt), 'des').rows.find(x => x.title === 'Managing Director X').id;
const pos = ok(api('positions.save', { designationId: md, headcount: 1, top: true }, owner), 'pos').saved.id;
const e = ok(api('employees.save', { first: 'Mohan', type: 'permanent', joined: '2026-04-01', positionId: pos, gender: 'male', phone: '9847011111' }, hr), 'new').employee;
check('with HR on, gender is kept', Store.get('mdm.employee', e.id).gender === 'male');
check('with HR on, the form hides nothing', ok(api('employees.get', { id: e.id }, hr), 'g').lookups.offCols.length === 0);

// switch C7 off as ABTEC has it (straight in the switches: the Modules page would refuse while modules need it)
const sw = Store.find('cfg.module_switch', r => r.module_code === 'C7')[0];
Tx.run('test', null, tx => tx.update('cfg.module_switch', sw.id, { is_on: false }));
const lastLog = () => { const rows = Store.all('wf.audit_log').filter(r => r.schema_table === 'mdm.employee' && r.record_id === e.id); return rows[rows.length - 1]; };
for (const [who, u] of [['HR', hr], ['DigiTrans', dt]]) {
  const g = ok(api('employees.get', { id: e.id }, u), 'get ' + who);
  check(who + ': the form is told gender, date of birth and attendance are off', ['gender', 'date_of_birth', 'attendance_mode', 'wfh_eligible'].every(c => g.lookups.offCols.includes(c)) && !g.lookups.offCols.includes('phone'));
  const n0 = Store.all('wf.audit_log').length;
  ok(api('employees.save', { id: e.id, version: g.employee.version, first: 'Mohan', type: 'permanent', joined: '2026-04-01', phone: '9847011111', gender: 'female', att: { mode: 'unbound', sites: [] } }, u), 'save ' + who);
  check(who + ': gender stays as it was', Store.get('mdm.employee', e.id).gender === 'male');
  check(who + ': gender is not in the edit log', Store.all('wf.audit_log').slice(n0).every(r => !/gender/.test(r.after || '')), Store.all('wf.audit_log').slice(n0).map(r => r.after).join(' | '));
  const g2 = ok(api('employees.get', { id: e.id }, u), 'get2 ' + who);
  ok(api('employees.save', { id: e.id, version: g2.employee.version, first: 'Mohana', type: 'permanent', joined: '2026-04-01', phone: '9847011111', gender: 'female' }, u), 'save2 ' + who);
  const l = lastLog(), after = JSON.parse(l.after || '{}');
  check(who + ': a real change is logged without the switched-off gender', after.first_name === 'Mohana' && !('gender' in after));
  ok(api('employees.save', { id: e.id, version: Store.get('mdm.employee', e.id).version, first: 'Mohan', type: 'permanent', joined: '2026-04-01', phone: '9847011111' }, u), 'back ' + who);
}
// 21 Dec 2026: a computed column is filled in by the system, module on or off, as Rules.check has it. Left out, the nightly run forgot
// which batches it had warned about (purchase.stock_lot.expiry_warned_on, module EXP) and sent the same notice every night.
// The same holds for an employee's exit_date (computed, module C7).
Tx.run('leave', Object.assign({}, Jobs.sysUser(), { modules: { CORE: true, C7: false } }), tx => tx.update('mdm.employee', e.id, { exit_date: '2026-12-31', gender: 'female' }));
const left = Store.get('mdm.employee', e.id);
check('HR off: a computed column the system fills in is still written, a typed one is not', !!left.exit_date && left.gender === 'male', [left.exit_date, left.gender]);
done();
