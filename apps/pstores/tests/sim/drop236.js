// Drop 23.6: DigiTrans changes the company's business profile on Modules. The profile only names the business and suggests modules:
// profile.set changes the primary mdm.company_profile row (a reason is needed, logged), switches no module, and is refused to the client.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sa = addUser(dt, 'Ravi', 'ravi236@demo.in', ['CLIENT_SUPER']);

let m = ok(api('modules.list', {}, dt), 'list');
check('the seeded profile is Wholesale trading (T1)', m.profile === 'T1', m.profile);
check('DigiTrans gets the 50 profiles, production first', m.profileList.length === 50 && m.profileList[0].code === 'M1' && m.profileList[49].code === 'P4' && m.profileList.findIndex(x => x.code === 'S10') === m.profileList.findIndex(x => x.code === 'S9') + 1);
const t1 = m.profileList.find(x => x.code === 'T1');
check('… each with its default modules, only those this app has (pstores: no C3 or C9 here)', t1.modules.includes('C4') && t1.modules.every(c => m.modules.some(x => x.code === c)) && !t1.modules.includes('PRD'), t1.modules);
const cm = ok(api('modules.list', {}, sa), 'sa list');
check('the client sees the profile, not the list', cm.profile === 'T1' && cm.profileList === null);
check('the client may not change it', !api('profile.set', { code: 'M2', reason: 'x' }, sa).ok);

const before = JSON.stringify(m.modules.map(x => [x.code, x.on]));
const blank = api('profile.set', { code: 'M2', reason: ' ' }, dt);
check('a reason is needed', !blank.ok && JSON.stringify(blank).includes('pf_reason'));
const bad = api('profile.set', { code: 'Z9', reason: 'Test' }, dt);
check('an unknown profile is refused', !bad.ok && JSON.stringify(bad).includes('pf_code'));
m = ok(api('profile.set', { code: 'm2', reason: 'Makes organic manure by a process' }, dt), 'set');
check('the profile is changed (code in any case)', m.profile === 'M2' && ok(api('modules.list', {}, sa), 'sa2').profile === 'M2');
const rows = Store.all('mdm.company_profile');
check('… still one row, now M2 and primary', rows.length === 1 && rows[0].profile_code === 'M2' && String(rows[0].is_primary) === 'true', rows);
check('… no module was switched', JSON.stringify(m.modules.map(x => [x.code, x.on])) === before);
const log = Store.all('wf.audit_log').filter(a => a.table_name === 'mdm.company_profile' || a.table === 'mdm.company_profile' || String(a.reason || '').startsWith('Profile T1'));
check('… and the edit log says from what to what, and why', log.some(a => /Profile T1 → M2: Makes organic manure/.test(a.reason || '')), log.map(a => a.reason));
check('the same profile again is nothing to change', !api('profile.set', { code: 'M2', reason: 'Again' }, dt).ok);

// a company holding a second, non-primary profile: picking it makes it primary
ok(api('profile.set', { code: 'T1', reason: 'Back to trading' }, dt), 'back');
check('changing back works', ok(api('modules.list', {}, dt), 'l3').profile === 'T1');
done();
