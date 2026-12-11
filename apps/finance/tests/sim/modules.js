// Finance app: switching modules through modules.apply (the Update bar on Modules). X10 (shared credit limits) names C3
// (quotations) in depends_on in the full dictionary, and C3 is not in this app: a module this app does not have must not
// count as missing, or every Update with X10 on is refused ("X10 needs C3").
const { check, signInAs, done } = require('./lib.js');
const dt = signInAs('digitrans.admin', '246810', '135790');
const raw = global.apiRaw;
const list = () => raw('modules.list', {}, dt);
const isOn = (code) => { const m = list().data.modules.find(x => x.code === code); return !!(m && m.on); };

check('X10 is in this app and C3 is not', !!Store.all('cfg.module').find(m => m.code === 'X10') && !Store.all('cfg.module').find(m => m.code === 'C3'));
const x10 = Store.all('cfg.module').find(m => m.code === 'X10');
check('X10 still names C3 in depends_on (the module row is as in dd-3.04)', String(x10.depends_on || '').indexOf('C3') >= 0, x10.depends_on);
if (!isOn('X10')) { const r = raw('modules.apply', { changes: [{ code: 'X10', on: true }], reason: 'Shared credit limits' }, dt); check('X10 switched on', r.ok && isOn('X10'), r); }
check('X10 is on', isOn('X10'));
const m10 = list().data.modules.find(x => x.code === 'X10');
check('modules.list does not name C3 among what X10 needs', !(m10.dependsOn || m10.depends_on || []).toString().includes('C3'), m10);

const lic0 = isOn('LIC');
const t1 = raw('modules.apply', { changes: [{ code: 'LIC', on: !lic0 }], reason: 'Licences', confirm: true }, dt);
check('LIC switched ' + (lic0 ? 'off' : 'on') + ' with X10 on', t1.ok && !t1.data.needConfirm && isOn('LIC') === !lic0, t1);
const t2 = raw('modules.apply', { changes: [{ code: 'LIC', on: lic0 }], reason: 'Licences', confirm: true }, dt);
check('LIC switched back with X10 on', t2.ok && isOn('LIC') === lic0, t2);
const x = raw('modules.apply', { changes: [{ code: 'X10', on: false }], reason: 'Not needed', confirm: true }, dt);
check('X10 itself switched off and on', x.ok && !isOn('X10') && raw('modules.apply', { changes: [{ code: 'X10', on: true }], reason: 'Needed' }, dt).ok && isOn('X10'), x);
check('the switches are in the edit log', Store.find('wf.audit_log', r => r.schema_table === 'cfg.module_switch' && r.action === 'switch').length >= 4);
done();
