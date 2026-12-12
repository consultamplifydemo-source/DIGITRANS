// Drop 23.9: no designation twice. A new designation named like a switched-off one in the same department (a job role's JR- designation
// seeded off, or the company's own switched off) reuses that row: switched on, the company's own, with what was typed. Upgrade step 65
// merges pairs made before (the switched-off JR- twin of an active designation is retired when nothing holds it), and the Excel import
// finds the designation that is on first.
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
// HR app: the job designations here are HR's, management's and Accounts' (Purchase Manager is Purchase's): Recruitment Executive in HR (D6)
const named = (t, dept) => Store.find('mdm.designation', d => d.company_id === co && String(d.title).toLowerCase() === t.toLowerCase() && d.department_code === dept);

// 1. the screen: a new "Recruitment Executive" in HR takes the switched-off job designation
const jr = Store.find('mdm.designation', d => d.code === 'JR-RECRUITER')[0];
check('the job designation Recruitment Executive is seeded switched off in D6', jr && jr.status === 'inactive' && jr.department_code === 'D6', jr && [jr.status, jr.department_code]);
DT_NOTES_ = [];
const r1 = api('designations.save', { title: 'recruitment executive', dept: 'D6', level: 'L3', grade: 3 }, dt);
check('saving a new Recruitment Executive works', r1.ok, r1);
const pm = named('recruitment executive', 'D6');
check('… still one Recruitment Executive in HR', pm.length === 1, pm.map(d => [d.code, d.status]));
check('… it is the job designation\'s row, now on and the company\'s own (no JR- code)', pm[0].id === jr.id && pm[0].status === 'active' && !pm[0].code, pm[0]);
check('… with what was typed', pm[0].authority_level === 'L3' && Number(pm[0].grade_level) === 3);
check('… the person is told it was reused', /switched.off/.test(JSON.stringify(r1.notes || [])) && JSON.stringify(r1.notes).includes('Recruitment executive'), r1.notes);
check('… and the edit log says so', Store.all('wf.audit_log').some(a => a.record_id === jr.id && /switched-off designation/i.test(String(a.reason || ''))));
const r2 = api('designations.save', { title: 'Recruitment Executive', dept: 'D6', level: 'L3' }, dt);
check('a second one while it is on is refused', !r2.ok && JSON.stringify(r2).includes('already exists'), r2);
const r3 = api('designations.save', { title: 'Recruitment Executive', dept: 'D5', level: 'L3' }, dt);
check('the same name in another department is still allowed', r3.ok, r3);

// 2. the company's own switched-off designation is reused too
const own = ok(api('designations.save', { title: 'Despatch Clerk', dept: 'D5', level: 'L4', status: 'inactive' }, dt), 'own off');
const clerk = named('Despatch clerk', 'D5')[0];
ok(api('designations.save', { title: 'Despatch Clerk', dept: 'D5', level: 'L4' }, dt), 'clerk again');
check('a switched-off designation of the company is switched on, not doubled', named('Despatch clerk', 'D5').length === 1 && named('Despatch clerk', 'D5')[0].id === clerk.id && named('Despatch clerk', 'D5')[0].status === 'active');

// 3. HR app: the full system's upgrade step 65 merges pairs made before Drop 23.9 (as on ABTEC); the app starts at hr-1.0, where the
//    screen above never makes such a pair, so the step and its checks are not here

// 4. look-ups by name take the designation that is on
const off = Store.find('mdm.designation', d => d.code === 'JR-TIME_OFFICE')[0];   // HR app: the time office (MIS executive is the reporting module's)
Tx.run('probe3', Auth.user(dt), tx => { tx.insert('mdm.designation', { title: off.title, department_code: 'D6', authority_level: 'L3', is_department_head: false, status: 'active' }); });
const rows = Store.find('mdm.designation', d => d.company_id === co);
check('dtByName_ prefers the designation that is on', dtByName_(rows.sort((a, b) => (a.status === 'inactive' ? -1 : 1)), off.title, 'title').status === 'active');
done();
