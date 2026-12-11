// HR app: every module kept is switched through modules.apply (the Update bar on Modules) as DigiTrans does it: the optional ones
// off and back on, the mandatory ones (CORE, C1, C2, C12) refused. A module named in depends_on that is not in this app must not count
// as missing (dtDependsOn_ in Api.gs), or an Update would be refused for a module the client can never have here.
const { check, signInAs, done } = require('./lib.js');
const dt = signInAs('digitrans.admin', '246810', '135790');
const raw = global.apiRaw;
const list = () => raw('modules.list', {}, dt).data.modules;
const isOn = (code) => { const m = list().find(x => x.code === code); return !!(m && m.on); };
const KEPT = ['CORE', 'C1', 'C2', 'C5', 'C7', 'C8', 'C12', 'PRF', 'TRN', 'WFP', 'FBK'];
const MANDATORY = ['CORE', 'C1', 'C2', 'C12'];

const codes = Store.all('cfg.module').map(m => m.code).sort();
check('the modules of this app are the 11 kept', JSON.stringify(codes) === JSON.stringify(KEPT.slice().sort()), codes);
check('modules.list names them all', KEPT.every(c => list().some(m => m.code === c)));
// switch on whatever starts off (PRF, TRN, WFP, FBK start off until DigiTrans switches them)
const off0 = KEPT.filter(c => !isOn(c));
if (off0.length) { const r = raw('modules.apply', { changes: off0.map(code => ({ code, on: true })), reason: 'Switched on for the test', confirm: true }, dt); check('switched on together: ' + off0.join(', '), r.ok && off0.every(isOn), r); }
check('every module is on', KEPT.every(isOn), list().filter(m => !m.on).map(m => m.code));
const C7_NEEDED = ['PRF', 'TRN', 'WFP', 'FBK'];   // they need C7 (HR)
const c7 = raw('modules.apply', { changes: [{ code: 'C7', on: false }], reason: 'Try', confirm: true }, dt);
check('C7 alone is refused while PRF, TRN, WFP and FBK need it', !c7.ok && /PRF needs C7/.test(JSON.stringify(c7)) && isOn('C7'), c7);
const all7 = ['C7'].concat(C7_NEEDED);
const o7 = raw('modules.apply', { changes: all7.map(code => ({ code, on: false })), reason: 'No HR', confirm: true }, dt);
check('C7 switched off with the four that need it', o7.ok && all7.every(c => !isOn(c)), o7);
const n7 = raw('modules.apply', { changes: all7.map(code => ({ code, on: true })), reason: 'HR again', confirm: true }, dt);
check('C7 and the four switched back on together', n7.ok && all7.every(isOn), n7);
KEPT.filter(c => MANDATORY.indexOf(c) < 0 && c !== 'C7').forEach(code => {
  const a = raw('modules.apply', { changes: [{ code, on: false }], reason: 'Not needed', confirm: true }, dt);
  check(code + ' switched off', a.ok && !isOn(code), a);
  const b = raw('modules.apply', { changes: [{ code, on: true }], reason: 'Needed again', confirm: true }, dt);
  check(code + ' switched back on', b.ok && isOn(code), b);
});
MANDATORY.forEach(code => {
  const a = raw('modules.apply', { changes: [{ code, on: false }], reason: 'Try', confirm: true }, dt);
  check(code + ' (mandatory) stays on', isOn(code), a);
});
const deps = list().map(m => ({ code: m.code, needs: m.dependsOn || m.depends_on || [] }));
check('modules.list names no module outside this app among what a module needs', deps.every(d => [].concat(d.needs).every(x => !x || KEPT.indexOf(x) >= 0)), deps);
check('the switches are in the edit log', Store.find('wf.audit_log', r => r.schema_table === 'cfg.module_switch' && r.action === 'switch').length >= 14);
done();
