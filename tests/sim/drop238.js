// Drop 23.8: a company may have other business profiles beside its main one (a manufacturer with a trading unit and a shop).
// profile.set {op: 'add' | 'remove' | 'main'} by DigiTrans, with a reason, logged; no module is switched; the client sees them by name.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sa = addUser(dt, 'Ravi', 'ravi238@demo.in', ['CLIENT_SUPER']);
const live = () => Store.all('mdm.company_profile').filter(r => !r.deleted_at);
const logs = re => Store.all('wf.audit_log').filter(a => re.test(String(a.reason || '')));

let m = ok(api('modules.list', {}, dt), 'list');
const before = JSON.stringify(m.modules.map(x => [x.code, x.on]));
check('at first: main T1, no other profiles', m.profile === 'T1' && Array.isArray(m.others) && m.others.length === 0, [m.profile, m.others]);

check('the client may not add one', !api('profile.set', { op: 'add', code: 'M2', reason: 'x' }, sa).ok);
let r = api('profile.set', { op: 'add', code: 'M2', reason: ' ' }, dt);
check('adding needs a reason', !r.ok && JSON.stringify(r).includes('pf_reason'), r);
r = api('profile.set', { op: 'add', code: 'Z9', reason: 'Test' }, dt);
check('adding an unknown profile is refused', !r.ok && JSON.stringify(r).includes('pf_code'), r);
r = api('profile.set', { op: 'add', code: 'T1', reason: 'Again' }, dt);
check('adding the main profile again is nothing to change', !r.ok && /Nothing to change/.test(JSON.stringify(r)), r);
r = api('profile.set', { op: 'whatever', code: 'M2', reason: 'Test' }, dt);
check('an unknown op is refused', !r.ok, r);

m = ok(api('profile.set', { op: 'add', code: 'r1', reason: 'A shop at the factory gate' }, dt), 'add R1');
m = ok(api('profile.set', { op: 'add', code: 'M2', reason: 'Makes organic manure' }, dt), 'add M2');
check('two other profiles, production first; the main stays T1', m.profile === 'T1' && m.others.join() === 'M2,R1', [m.profile, m.others]);
check('… three live rows, one primary', live().length === 3 && live().filter(x => String(x.is_primary) === 'true').length === 1, live());
check('… no module was switched', JSON.stringify(m.modules.map(x => [x.code, x.on])) === before);
check('… each add is in the edit log with its reason', logs(/Other profile added: R1: A shop at the factory gate/).length === 1 && logs(/Other profile added: M2/).length === 1, logs(/Other profile/).map(a => a.reason));
r = api('profile.set', { op: 'add', code: 'M2', reason: 'Again' }, dt);
check('adding one already held is nothing to change', !r.ok && /Nothing to change/.test(JSON.stringify(r)), r);
const cm = ok(api('modules.list', {}, sa), 'client list');
check('the client sees the main and the others, without the list', cm.profile === 'T1' && cm.others.join() === 'M2,R1' && cm.profileList === null, cm.others);

r = api('profile.set', { op: 'remove', code: 'T1', reason: 'x' }, dt);
check('the main profile cannot be removed', !r.ok, r);
r = api('profile.set', { op: 'remove', code: 'S5', reason: 'x' }, dt);
check('a profile not held cannot be removed', !r.ok, r);
r = api('profile.set', { op: 'remove', code: 'R1', reason: '' }, dt);
check('removing needs a reason', !r.ok && JSON.stringify(r).includes('pf_reason'), r);
m = ok(api('profile.set', { op: 'remove', code: 'R1', reason: 'The shop closed' }, dt), 'remove R1');
check('removed: M2 left', m.others.join() === 'M2' && live().length === 2, m.others);
check('… soft deleted: the edit log has a delete of that row', Store.all('wf.audit_log').some(a => a.action === 'delete' && /company_profile/.test(JSON.stringify(a))), Store.all('wf.audit_log').filter(a => /company_profile/.test(JSON.stringify(a))).map(a => a.action));
check('… logged', logs(/Other profile removed: R1: The shop closed/).length === 1);
m = ok(api('profile.set', { op: 'add', code: 'R1', reason: 'The shop opened again' }, dt), 'add R1 again');
check('a removed profile can be added again', m.others.join() === 'M2,R1', m.others);

// making an other profile the main one swaps them: the old main becomes another profile
m = ok(api('profile.set', { op: 'main', code: 'M2', reason: 'Production is now the main business' }, dt), 'main M2');
check('M2 is main; T1 and R1 are the others', m.profile === 'M2' && m.others.join() === 'T1,R1', [m.profile, m.others]);
check('… still one primary, three live rows', live().filter(x => String(x.is_primary) === 'true').length === 1 && live().length === 3);
// a new main profile (23.6 way, no op) replaces the main and keeps the others
m = ok(api('profile.set', { code: 'M5', reason: 'Changed to assembly' }, dt), 'main M5');
check('a new main replaces the old main, the others stay', m.profile === 'M5' && m.others.join() === 'T1,R1', [m.profile, m.others]);
r = api('profile.set', { op: 'add', code: 'M5', reason: 'x' }, dt);
check('… and the main cannot be added as another', !r.ok);
check('nothing was switched through all this', JSON.stringify(ok(api('modules.list', {}, dt), 'last').modules.map(x => [x.code, x.on])) === before);
done();
