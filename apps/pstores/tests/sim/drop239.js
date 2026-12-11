// Drop 23.9: no designation twice. A new designation named like a switched-off one in the same department (a job role's JR- designation
// seeded off, or the company's own switched off) reuses that row: switched on, the company's own, with what was typed. Upgrade step 65
// merges pairs made before (the switched-off JR- twin of an active designation is retired when nothing holds it), and the Excel import
// finds the designation that is on first.
// Purchase & Stores app: designations are kept only by the Job roles screen (no Designations screen, positions, KRAs or reviews:
// HR), so sections 1–3 (the screen's reuse and upgrade step 65, written for HR's tables) are left out; the seeded job designation
// and the look-up by name stay.
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const named = (t, dept) => Store.find('mdm.designation', d => d.company_id === co && String(d.title).toLowerCase() === t.toLowerCase() && d.department_code === dept);

// (1. and 2. the Designations screen reusing a switched-off designation; 3. upgrade step 65: HR, not in this app)
const jr = Store.find('mdm.designation', d => d.code === 'JR-PURCHASE_MGR')[0];
check('the job designation Purchase Manager is seeded switched off in D4', jr && jr.status === 'inactive' && jr.department_code === 'D4', jr && [jr.status, jr.department_code]);

// 4. look-ups by name take the designation that is on
const off = Store.find('mdm.designation', d => /^JR-/.test(d.code) && d.status === 'inactive' && d.department_code !== 'D6')[0];   // JR-MIS_EXEC in the full system: not a job role here
Tx.run('probe3', Auth.user(dt), tx => { tx.insert('mdm.designation', { title: off.title, department_code: 'D6', authority_level: 'L3', is_department_head: false, status: 'active' }); });
const rows = Store.find('mdm.designation', d => d.company_id === co);
check('dtByName_ prefers the designation that is on', dtByName_(rows.sort((a, b) => (a.status === 'inactive' ? -1 : 1)), off.title, 'title').status === 'active');
done();
