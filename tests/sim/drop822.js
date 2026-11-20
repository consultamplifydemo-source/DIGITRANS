// Drop 8.2.2: a module hidden for a person stays hidden when an upgrade adds features to it.
// (Live, 15 Nov 2026: HR was hidden for a Super admin at 10:50 by denying its 35 features; Drop 8.2 added 14 leave features at
// 18:56 that the role gives, and the module showed as on again.) Old-style hides are converted by setupAll; new hides are one
// mdm.user_module row; rights, tiles and the Access screen follow it; showing again, an end date, and re-hiding.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const boss = addUser(dt, 'Client Super', 'super@demo.in', ['CLIENT_SUPER']);
const lee = addUser(dt, 'Leejoe Super', 'lee@demo.in', ['CLIENT_SUPER']);
const leeId = Store.find('mdm.user', u => u.login === 'lee@demo.in')[0].id;
const acc = () => ok(api('access.get', { userId: leeId }, boss), 'get');
const mod = c => acc().modules.find(m => m.code === c);
const can = code => Auth.user(lee).can(code);
const reset = () => { ['mdm.permission', 'mdm.user_module', 'mdm.user_permission', 'mdm.role_permission'].forEach(f => Store.forget(f)); Store._memo = {}; };
const setCell = (full, id, col, value) => {
  const sh = Store._sheet(full), vals = sh.getDataRange().getValues(), c = vals[0].indexOf(col), r = vals.findIndex(x => x[0] === id);
  sh.getRange(r + 1, c + 1).setValues([[value]]); reset();
};

// ---------- 1. the live case: HR hidden the old way, then new HR features arrive
const leaveCodes = ['hr.leave_request.decide_hr', 'hr.leave_request.decide_top', 'hr.leave_ledger.adjust', 'hr.leave_request.view', 'mdm.leave_type.edit'];
const c7 = mod('C7');
check('setting up: the Super admin has HR, including leave rights', c7.visible && c7.has > 10 && can('hr.leave_request.decide_hr'));
// what the old Access screen did: one deny row per feature the role gave (here: all HR features except the leave ones, as before Drop 8.2)
const perm = {}; Store.all('mdm.permission').forEach(p => { perm[p.code] = p; });
const old = c7.features.filter(f => f.role && leaveCodes.indexOf(f.code) < 0);
const bossU = Auth.user(boss);
Tx.run('access_save', bossU, tx => old.forEach(f => tx.insert('mdm.user_permission', { user_id: leeId, permission_id: perm[f.code].id, effect: 'deny', reason: 'Testing access restrictions feature', granted_by: bossU.id, valid_to: '' })));
// the leave features came later (as Drop 8.2 did at 18:56)
const later = new Date(Date.now() + 2 * 3600 * 1000);
leaveCodes.forEach(code => { if (perm[code]) setCell('mdm.permission', perm[code].id, 'created_at', later); });
check('the fault: with only the old denials, the new leave features make HR show as on again', mod('C7').visible === true && can('hr.leave_request.decide_hr'));
// the upgrade converts it
setupAll(); reset();
const row = Store.find('mdm.user_module', r => r.user_id === leeId && r.module_code === 'C7')[0];
check('setupAll converts the old hide into one record for the whole module, with its reason', row && row.effect === 'hide' && row.reason === 'Testing access restrictions feature');
const m1 = mod('C7');
check('the Access screen shows HR off, with the reason', m1.visible === false && m1.hiddenWhole && m1.has === 0 && /Testing/.test(m1.hideReason));
check('the new leave rights are off too', !can('hr.leave_request.decide_hr') && !can('mdm.leave_type.edit') && !can('hr.attendance.view'));
const tiles = () => ok(api('me', {}, lee), 'me').tiles.map(t => t.a);
check('no HR-module tiles on the person\'s home (Employees and Org chart belong to the core module and stay)', !tiles().some(a => ['team_attendance', 'att_setup', 'profile_changes'].indexOf(a) >= 0) && tiles().includes('employees'));
check('other modules are untouched', mod('C3').visible && can('sales.sales_order.view'));
check('a second setupAll changes nothing', (() => { setupAll(); reset(); return Store.find('mdm.user_module', r => r.user_id === leeId).length === 1; })());
// a module only partly denied is not taken for hidden
Tx.run('access_save', bossU, tx => tx.insert('mdm.user_permission', { user_id: leeId, permission_id: perm['sales.sales_order.edit'].id, effect: 'deny', reason: 'One feature only', granted_by: bossU.id, valid_to: '' }));
setupAll(); reset();
check('a module with only some features denied stays shown after the upgrade', mod('C3').visible && !Store.find('mdm.user_module', r => r.user_id === leeId && r.module_code === 'C3').length);

// ---------- 2. showing it again
let v = Store.find('mdm.user', u => u.id === leeId)[0];
ok(api('access.save', { userId: leeId, show: ['C7'], changes: [], hide: [], reason: 'Needs HR again' }, boss), 'show');
check('shown again: HR is on with all its features, the old denials gone', mod('C7').visible && can('hr.leave_request.decide_hr') && can('hr.attendance.view') &&
  !Store.find('mdm.user_permission', r => r.user_id === leeId && r.effect === 'deny' && perm['hr.attendance.view'] && r.permission_id === perm['hr.attendance.view'].id).length);
check('and the single feature denied elsewhere is kept', !can('sales.sales_order.edit'));

// ---------- 3. hiding the new way, then an upgrade adds a feature
ok(api('access.save', { userId: leeId, hide: ['C7'], changes: [], show: [], reason: 'HR is done by Hema' }, boss), 'hide');
const rows = Store.all('mdm.user_module', true).filter(r => r.user_id === leeId && r.module_code === 'C7');
check('hiding again reuses the one record (no second row) and writes no feature denials', rows.length === 1 && !rows[0].deleted_at &&
  !Store.find('mdm.user_permission', r => r.user_id === leeId && r.effect === 'deny' && perm['hr.leave_request.decide_hr'] && r.permission_id === perm['hr.leave_request.decide_hr'].id).length);
// a feature added to HR by a later upgrade, given to the Super admin role
const sup = Store.find('mdm.role', r => r.code === 'CLIENT_SUPER')[0];
Tx.run('test_upgrade', Auth.user(dt), tx => { const p = tx.insert('mdm.permission', { code: 'hr.future_feature.view', module: 'C7', action: 'view', description: 'A feature a later upgrade adds' }); tx.insert('mdm.role_permission', { role_id: sup.id, permission_id: p.id }); });
reset();
check('a feature added to HR later is hidden as well', !can('hr.future_feature.view') && mod('C7').visible === false);
check('the edit log says the module was hidden', Store.find('wf.audit_log', a => /module C7 hidden: HR is done by Hema/.test(a.summary || a.note || a.detail || JSON.stringify(a))).length >= 1);

// ---------- 4. an end date
ok(api('access.save', { userId: leeId, show: ['C7'], changes: [], hide: [], reason: 'Back' }, boss), 'show 2');
const tomorrow = new Date(Date.now() + 86400000), ymd = d => d.toISOString().slice(0, 10);
ok(api('access.save', { userId: leeId, hide: ['C7'], changes: [], show: [], reason: 'On leave this week', until: ymd(tomorrow) }, boss), 'hide until');
check('hidden until tomorrow: hidden today, with the end date shown', mod('C7').visible === false && !!mod('C7').hideUntil);
setCell('mdm.user_module', Store.find('mdm.user_module', r => r.user_id === leeId && r.module_code === 'C7')[0].id, 'valid_to', new Date(Date.now() - 2 * 86400000));
check('after the end date the module is back by itself', mod('C7').visible === true && can('hr.attendance.view'));
check('nothing to change is still refused', !api('access.save', { userId: leeId, show: ['C7'], changes: [], hide: [], reason: 'x' }, boss).ok);
done();
