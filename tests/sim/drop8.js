// Drop 8: HR core (org chart, work sites, employees, documents, assets, nominees, moves, exit, self-service profile)
// and the two-way sign-in (mobile, email or employee ID; PIN or password; one failure count; sessions that end at once).
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 800)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const hrx = addUser(dt, 'Hari HR Exec', 'hari@demo.in', ['HR_EXEC']);
const acc = addUser(dt, 'Meera Accounts', 'meera@demo.in', ['ACC_MGR']);
const sales = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const pdf = n => 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 ' + n).toString('base64');

// ================= 1. designations, the org chart and work sites
let r = api('designations.save', { title: 'Managing Director', dept: 'D1', level: 'L1', grade: 1, head: true }, sales);
check('only HR (and the Super admin) set up designations', !r.ok);
const D = {};
const des = (k, b) => { const rows = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des ' + k).rows; D[k] = rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', grade: 1, head: true, role: roleId('OWNER') });
des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', grade: 2, reportsTo: D.md, head: false, role: roleId('GM') });
des('pm', { title: 'Production Manager', dept: 'D5', level: 'L2', grade: 3, reportsTo: D.gm, head: true, role: roleId('PROD_SUP') });
des('sup', { title: 'Production Supervisor', dept: 'D5', level: 'L3', grade: 4, reportsTo: D.pm, role: roleId('PROD_SUP') });
des('op', { title: 'Machine Operator', dept: 'D5', level: 'L4', grade: 5, reportsTo: D.sup });
r = api('designations.save', { title: 'Machine Operator', dept: 'D5', level: 'L4' }, hr);
check('a designation is not entered twice in a department', !r.ok && /already exists/.test(err(r)));
r = ok(api('designations.list', {}, hr), 'dl');
r = api('designations.save', { id: D.md, version: r.rows.find(x => x.id === D.md).version, title: 'Managing Director', dept: 'D1', level: 'L1', reportsTo: D.op }, hr);
check('the usual line cannot loop', !r.ok && /loop/.test(err(r)));
ok(api('designations.save', { id: D.pm, version: ok(api('designations.list', {}, hr), 'dl').rows.find(x => x.id === D.pm).version, title: 'Production Manager', dept: 'D5', level: 'L2', grade: 3, reportsTo: D.gm, head: true, role: roleId('PROD_SUP'), bandMin: 600000, bandMax: 900000 }, hr), 'band');
const pmRow = Store.get('mdm.designation', D.pm);
check('salary bands are sealed in the sheet and shown to HR', /^enc1:/.test(pmRow.salary_band_min) && ok(api('designations.list', {}, hr), 'dl').rows.find(x => x.id === D.pm).bandMin === 600000);
check('…and not to the HR executive', ok(api('designations.list', {}, hrx), 'dl').rows.find(x => x.id === D.pm).bandMin === null);

const sites = ok(api('worksites.save', { name: 'Factory – Kakkanad', kind: 'factory', line1: 'KINFRA Park', city: 'Kochi', state: '32', pin: '682030', lat: 10.0159, lng: 76.3419, radius: 200 }, hr), 'site').rows;
const fac = sites[0].id;
r = api('worksites.save', { name: 'Head office', kind: 'office', city: 'Kochi', state: '32', lat: 9.98 }, hr);
check('a geotag needs both latitude and longitude', !r.ok && /both/.test(err(r)));
const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hrx), 'ho').rows.find(s => s.name === 'Head office').id;
check('work sites keep their geotag and radius (default 150 m)', ok(api('worksites.list', {}, hr), 'wl').rows.find(s => s.id === ho).radius === 150 && ok(api('worksites.list', {}, hr), 'wl').rows.find(s => s.id === fac).lat === 10.0159);

const P = {};
let chart = ok(api('positions.save', { designationId: D.md, headcount: 1 }, owner), 'top');
P.md = chart.saved.id;
check('the Owner opens a position at once', chart.nodes.find(n => n.id === P.md).status === 'open');
chart = ok(api('positions.save', { designationId: D.gm, headcount: 1, siteId: ho }, hr), 'gm');
P.gm = chart.saved.id;
const gmNode = chart.nodes.find(n => n.id === P.gm);
check('HR\'s new position waits for the Owner or GM; its manager position comes from the usual line', gmNode.status === 'draft' && gmNode.reportsTo === P.md && chart.saved.waiting);
check('the Owner is told', ok(api('notices.list', {}, owner), 'n').some(n => /Position to open: General Manager/.test(n.body)));
ok(api('positions.approve', { id: P.gm }, owner), 'approve');
const open = (k, b) => { const c = ok(api('positions.save', b, owner), 'pos ' + k); P[k] = c.saved.id; return c; };
open('pm', { designationId: D.pm, headcount: 1, siteId: fac });
open('sup', { designationId: D.sup, headcount: 2, siteId: fac });
chart = open('op', { designationId: D.op, headcount: 3, siteId: fac });
des('drv', { title: 'Driver', dept: 'D5', level: 'L4', grade: 5 });
r = api('positions.save', { designationId: D.drv, headcount: 1 }, owner);
check('only the top of the chart reports to nobody', !r.ok && /reports to/.test(err(r)));
check('the chart: five boxes, headcounts and vacancies', chart.nodes.length === 5 && chart.nodes.find(n => n.id === P.op).vacant === 3 && chart.nodes.find(n => n.id === P.op).reportsTo === P.sup);

// ================= 2. employees
const lk = ok(api('hr.lookups', {}, hr), 'lk');
check('the first employee ID comes from the pattern', lk.nextCode === 'E0001');
r = api('employees.save', { first: 'Mohan', type: 'permanent', joined: '2026-04-01', positionId: P.md, code: '9847012345' }, hr);
check('an employee ID must contain a letter (never looks like a mobile number)', !r.ok && /letter/.test(err(r)));
const emp = (b) => ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01' }, b), hr), 'emp ' + b.first).employee;
const md = emp({ first: 'Mathew', last: 'Kurian', positionId: P.md, phone: '9847000001', giveAccess: false });
const gm = emp({ first: 'George', last: 'Varghese', positionId: P.gm, phone: '9847000002' });
const pm = emp({ first: 'Prakash', last: 'Nair', positionId: P.pm, phone: '9847000003' });
check('IDs run on: E0001, E0002, E0003', [md.code, gm.code, pm.code].join() === 'E0001,E0002,E0003');
check('the line manager and department head come from the chart', pm.lineManagers.map(m => m.name).join() === 'George Varghese' && gm.lineManagers.map(m => m.name).join() === 'Mathew Kurian');
let res = ok(api('employees.save', { type: 'permanent', joined: '2026-05-02', first: 'Sunil', last: 'Das', positionId: P.op, phone: '9847000004', giveAccess: true,
  pan: 'ABCPD1234K', aadhaar: '234567890123', bank: '001122334455', ifsc: 'SBIN0001234', dob: '1994-08-15', gender: 'male' }, hr), 'sunil');
const sunil = res.employee, sec = res.secrets;
check('giving access returns a one-time PIN and password, and the sign-in names', sec && /^\d{6}$/.test(sec.pin) && sec.password.length === 10 && sec.employeeCode === 'E0004' && sec.login === '+919847000004');
check('nobody above him on the chart yet: the operator\'s manager is found further up', sunil.lineManagers.map(m => m.name).join() === 'Prakash Nair');
check('his department head is the Production Manager (department-head designation)', sunil.deptHeads.map(m => m.name).join() === 'Prakash Nair');
const row = Store.get('mdm.employee', sunil.id);
check('Aadhaar, PAN, bank account and date of birth are sealed in the sheet; last four kept', [row.aadhaar, row.pan, row.bank_account_no, row.date_of_birth].every(v => /^enc1:/.test(v)) && row.aadhaar_last4 === '0123' && row.bank_last4 === '4455');
check('HR manager sees them; the HR executive sees them masked', sunil.aadhaar === '234567890123' && ok(api('employees.get', { id: sunil.id }, hrx), 'g').employee.aadhaar === 'XXXX XXXX 0123');
check('sales cannot open the employee list', !api('employees.list', {}, sales).ok);
check('the bank details wait for a second person\'s check', sunil.bankSet && !sunil.bankChecked && ok(api('notices.list', {}, acc), 'n').some(n => /Check the bank details of Sunil Das/.test(n.body)));
r = api('employees.verifyBank', { id: sunil.id, version: Store.get('mdm.employee', sunil.id).version }, hr);
check('the person who entered them cannot check them', !r.ok && /other than/.test(err(r)));
ok(api('employees.verifyBank', { id: sunil.id, version: Store.get('mdm.employee', sunil.id).version }, acc), 'bank ok');
check('Accounts checks them', !!ok(api('employees.get', { id: sunil.id }, hr), 'g').employee.bankChecked);
r = api('employees.save', { type: 'permanent', joined: '2026-05-02', first: 'Ravi', positionId: P.op, phone: '9847000004' }, hr);
check('two employees cannot share a mobile number', !r.ok && /mobile/.test(err(r)));
emp({ first: 'Anil', positionId: P.op, phone: '9847000005' }); emp({ first: 'Biju', positionId: P.op, phone: '9847000006' });
r = api('employees.save', { type: 'permanent', joined: '2026-05-02', first: 'Charlie', positionId: P.op, phone: '9847000007' }, hr);
check('a full position takes nobody else', !r.ok && /full/.test(err(r)));
r = api('employees.save', { type: 'fixed_term', joined: '2026-05-02', first: 'Charlie', positionId: P.sup }, hr);
check('a fixed-term employee needs the end date', !r.ok && /end date/.test(err(r)));
check('the list: current employees with designation and site', ok(api('employees.list', {}, hr), 'l').rows.length === 6 && ok(api('employees.list', { q: 'sunil' }, hr), 'l').rows[0].site === 'Factory – Kakkanad');

// ================= 3. sign-in: two ways, one failure count, first sign-in sets both
const si = (login, secret) => api('auth.signIn', { login, secret });
r = si('E0004', sec.pin);
check('he signs in with his employee ID and the one-time PIN; he must set his own', r.ok && r.data.mustChange);
let tok = r.data.token;
check('until he does, nothing else works', !api('profile.get', {}, tok).ok);
r = api('auth.changeSecret', { secret: '581379', confirm: '581379', password: 'sunil1994', passwordConfirm: 'sunil1994' }, tok);
check('a password with his name in it is refused', !r.ok && /name/.test(err(r)));
r = api('auth.changeSecret', { secret: '581379', confirm: '581379', password: 'Kochi2026x', passwordConfirm: 'Kochi2026' }, tok);
check('the two password entries must match', !r.ok && /differ/.test(err(r)));
ok(api('auth.changeSecret', { secret: '581379', confirm: '581379', password: 'Kochi2026x', passwordConfirm: 'Kochi2026x' }, tok), 'set both');
check('the one-time secrets no longer work', !si('E0004', sec.pin).ok && !si('E0004', sec.password).ok);
const ways = [['E0004', '581379'], ['e0004', 'Kochi2026x'], ['9847000004', '581379'], ['+91 98470 00004', 'Kochi2026x']].map(([l, s]) => si(l, s));
check('four ways in: employee ID or mobile (any format), with the PIN or the password', ways.every(x => x.ok));
const sess = Store.find('cfg.session', s => s.user_id === Store.find('mdm.user', u => u.employee_id === sunil.id)[0].id);
check('the session log records how each sign-in was made', sess.some(s => s.signed_in_as === 'employee_code' && s.method === 'password') && sess.some(s => s.signed_in_as === 'mobile' && s.method === 'pin'));
[0, 1, 2, 3].forEach(i => si(i % 2 ? 'E0004' : '9847000004', i % 2 ? 'wrongpass1' : '000000'));
r = si('E0004', 'Kochi2026x');
check('wrong tries count together across PIN and password', r.ok);
[0, 1, 2, 3, 4].forEach(i => si(i % 2 ? 'E0004' : '9847000004', i % 2 ? 'wrongpass1' : '000000'));
r = si('E0004', 'Kochi2026x');
check('five wrong tries in all lock the person, whichever way they typed', !r.ok && /locked/.test(err(r)));
const su = Store.find('mdm.user', u => u.employee_id === sunil.id)[0];
Store.apply('mdm.user', [], [{ id: su.id, row: Object.assign({}, su, { locked_until: '', failed_attempts: 0 }) }]);
check('people set up the old way keep their PIN (in its own pair now)', !!Store.find('mdm.user', u => u.login === 'hema@demo.in')[0].pin_hash && !Store.find('mdm.user', u => u.login === 'hema@demo.in')[0].secret_hash);
tok = si('E0004', '581379').data.token;
const tok2 = si('9847000004', 'Kochi2026x').data.token;

// ================= 4. self-service: My profile
let me = ok(api('me', {}, tok), 'me');
check('an employee who signs in has My profile, and is asked to complete it', me.tiles.some(t => t.a === 'my_profile') && me.employee.needsProfile && me.employee.code === 'E0004');
check('…and no HR tiles', !me.tiles.some(t => ['employees', 'org_chart'].indexOf(t.a) >= 0));
let mp = ok(api('profile.get', {}, tok), 'mp').employee;
check('he sees his own sealed values in full', mp.aadhaar === '234567890123' && mp.bank === '001122334455' && mp.dob === '1994-08-15');
r = api('profile.submit', { dob: '1994-08-15', gender: 'male' }, tok);
check('the profile needs an address and an emergency contact', !r.ok && /address_line1/.test(err(r)) && /emergency_name/.test(err(r)));
ok(api('profile.submit', { dob: '1994-08-15', gender: 'male', blood: 'o_pos', marital: 'married', personalEmail: 'sunil.das@gmail.com',
  address: { country_code: 'IN', address_line1: 'Thrikkakara 4', city: 'Kochi', state_code: '32', pin_code: '682021' }, emergency: { name: 'Leela Das', relation: 'Wife', phone: '9847111222' } }, tok), 'submit');
mp = ok(api('profile.get', {}, tok), 'mp').employee;
check('submitted: locked, and no longer asked', !!mp.profileSubmitted && !ok(api('me', {}, tok), 'me').employee.needsProfile && mp.emergency.phone === '+919847111222');
r = api('profile.submit', { dob: '1994-08-15', gender: 'male' }, tok);
check('a second submission is refused: changes go to HR', !r.ok);
ok(api('nominees.save', { employeeId: sunil.id, scheme: 'pf', rows: [{ name: 'Leela Das', relationship: 'Wife', share: 60 }, { name: 'Anu Das', relationship: 'Daughter', share: 40, dob: '2019-02-01', guardian: 'Leela Das' }] }, hr), 'nom');
r = api('nominees.save', { employeeId: sunil.id, scheme: 'gratuity', rows: [{ name: 'Leela Das', relationship: 'Wife', share: 70 }] }, hr);
check('nominee shares must make 100', !r.ok && /100/.test(err(r)));
r = api('nominees.save', { employeeId: sunil.id, scheme: 'gratuity', rows: [{ name: 'Anu Das', relationship: 'Daughter', share: 100, dob: '2019-02-01' }] }, hr);
check('a minor nominee needs a guardian', !r.ok && /guardian/.test(err(r)));
ok(api('profile.ask', { bank: '009988776655', ifsc: 'HDFC0000123', note: 'New salary account' }, tok), 'ask');
check('a change request goes to HR', ok(api('profile.changes', {}, hr), 'pc').rows.length === 1 && ok(api('notices.list', {}, hrx), 'n').some(n => /asks to change their profile/.test(n.body)));
check('…sealed in the request, visible to the HR manager', /^enc1:/.test(JSON.parse(Store.all('hr.profile_change')[0].changes).bank) && ok(api('profile.changes', {}, hr), 'pc').rows[0].changes.bank === '009988776655' && ok(api('profile.changes', {}, hrx), 'pc').rows[0].changes.bank === 'hidden');
const pcv = ok(api('profile.changes', {}, hrx), 'pc').rows[0];
ok(api('profile.decide', { id: pcv.id, version: pcv.version, apply: true }, hrx), 'apply');
const after = ok(api('employees.get', { id: sunil.id }, hr), 'g').employee;
check('applied: the new bank account, waiting for a second check again', after.bank === '009988776655' && after.ifsc === 'HDFC0000123' && !after.bankChecked);
check('he is told', ok(api('notices.list', {}, tok), 'n').some(n => /profile change was applied/.test(n.body)));

// ================= 5. documents and assets
ok(api('employees.docAdd', { employeeId: sunil.id, kind: 'aadhaar', dataUrl: pdf('aadhaar'), fileName: 'aadhaar.pdf', no: 'XXXX0123' }, tok), 'own doc');
ok(api('employees.docAdd', { employeeId: sunil.id, kind: 'offer_letter', dataUrl: pdf('offer'), fileName: 'offer.pdf', access: 'internal' }, hr), 'hr doc');
const docs = ok(api('employees.get', { id: sunil.id }, hr), 'g').employee.documents;
check('documents filed in Drive under employees › E0004 Sunil Das', docs.length === 2 && /^E0004 Sunil Das - aadhaar - /.test(docs.find(d => d.kind === 'aadhaar').name));
check('he can open his own; sales cannot', ok(api('employees.docGet', { id: docs[0].id }, tok), 'own get').dataUrl.indexOf('data:application/pdf') === 0 && !api('employees.docGet', { id: docs[0].id }, sales).ok);
const ast = ok(api('assets.issue', { employeeId: sunil.id, kind: 'mobile_phone', description: 'Samsung A15', identifier: '356789012345678', charge: 'company_cost', condition: 'new' }, hrx), 'asset').assets;
check('an asset is issued and shown on his profile', ast.length === 1 && ok(api('profile.get', {}, tok), 'mp').employee.assets[0].identifier === '356789012345678');
r = api('assets.issue', { employeeId: pm.id, kind: 'mobile_phone', description: 'Samsung A15', identifier: '356789012345678' }, hrx);
check('the same phone cannot be with two people', !r.ok);

// ================= 6. moves and exit
r = api('employees.move', { id: sunil.id, kind: 'promotion', toPositionId: P.sup, date: '2026-06-01', reason: 'Promoted to supervisor' }, hr);
let s2 = ok(r, 'move').employee;
check('a promotion moves him to the supervisor position, with history', s2.positionId === P.sup && s2.history[0].kind === 'promotion' && s2.history[0].status === 'applied');
const sur = Store.find('mdm.user', u => u.employee_id === sunil.id)[0];
check('…and gives him the new designation\'s role', Store.find('mdm.user_role', x => x.user_id === sur.id && !x.valid_to).map(x => Store.get('mdm.role', x.role_id).code).sort().join() === 'PROD_SUP,STAFF');
const future = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
ok(api('employees.move', { id: sunil.id, kind: 'site_change', toSiteId: ho, date: future, reason: 'Office duty' }, hr), 'site move');
check('a move dated later waits for its day', Store.get('mdm.employee', sunil.id).work_site_id === fac && Store.find('hr.position_history', h => h.employee_id === sunil.id && h.status === 'scheduled').length === 1);
r = api('employees.exit', { id: sunil.id, date: new Date().toISOString().slice(0, 10), kind: 'resigned', reason: 'Moving abroad', version: Store.get('mdm.employee', sunil.id).version }, hr);
check('an exit is refused while the company phone is with him', !r.ok && /Samsung A15/.test(err(r)));
ok(api('assets.return', { id: ast[0].id, version: ast[0].version, status: 'returned', condition: 'Good' }, hrx), 'return');
check('his sessions still work before the exit', ok(api('me', {}, tok2), 'me').employee.code === 'E0004');
ok(api('employees.exit', { id: sunil.id, date: new Date().toISOString().slice(0, 10), kind: 'resigned', reason: 'Moving abroad', version: Store.get('mdm.employee', sunil.id).version }, hr), 'exit');
check('exit: every open session of his ends at once', !api('me', {}, tok).ok && !api('me', {}, tok2).ok && Store.find('cfg.session', s => s.user_id === sur.id && !s.ended_at).length === 0
  && Store.find('cfg.session', s => s.user_id === sur.id && s.ended_reason === 'employee_exit').length >= 2);
check('…he cannot sign in again, and his roles are ended', !si('E0004', '581379').ok && !Store.find('mdm.user_role', x => x.user_id === sur.id && !x.valid_to).length);
check('…the scheduled move is cancelled; the record is read-only', Store.find('hr.position_history', h => h.employee_id === sunil.id && h.status === 'cancelled').length === 1 && !api('employees.save', { id: sunil.id, first: 'Sunil', type: 'permanent', joined: '2026-05-02' }, hr).ok);
// notice period: exit dated later
const anil = Store.find('mdm.employee', e => e.first_name === 'Anil')[0];
ok(api('employees.exit', { id: anil.id, date: future, kind: 'resigned', reason: 'Higher studies', version: anil.version }, hr), 'notice');
check('an exit dated later puts the person on notice', Store.get('mdm.employee', anil.id).status === 'on_notice');
// absconded with an asset
const biju = Store.find('mdm.employee', e => e.first_name === 'Biju')[0];
ok(api('assets.issue', { employeeId: biju.id, kind: 'tool', description: 'Torque wrench', identifier: 'TW-07' }, hrx), 'tool');
ok(api('employees.exit', { id: biju.id, date: new Date().toISOString().slice(0, 10), kind: 'absconded', reason: 'Absent 10 days, no reply', version: Store.get('mdm.employee', biju.id).version }, hr), 'abscond');
check('absconded: the exit goes through and the tool is marked lost', Store.find('hr.asset_issue', a => a.employee_id === biju.id)[0].status === 'lost');
// nightly: apply what falls due
const cronUser = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
const realDay = dtDay_; dtDay_ = d => { const x = d ? new Date(d) : new Date(Date.now() + 6 * 864e5); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); };
const night = dtHrNightly_(cronUser); dtDay_ = realDay;
check('the night job ends notice periods that are over', night.exits === 1 && Store.get('mdm.employee', anil.id).status === 'exited');

// ================= 7. resets and disabling end sessions too
const gmTokRes = ok(api('employees.access', { id: gm.id }, hr), 'gm access').secrets;
const gmTok = si(gmTokRes.employeeCode, gmTokRes.password);
check('a one-time password signs in too; HR\'s access for an existing person issues new secrets', gmTok.ok && gmTok.data.mustChange);
ok(api('auth.changeSecret', { secret: '274915', confirm: '274915' }, gmTok.data.token), 'gm pin only');
check('setting only a PIN at first sign-in clears the one-time password', !si(gmTokRes.employeeCode, gmTokRes.password).ok && si('9847000002', '274915').ok);
const gmT = si('E0002', '274915').data.token;
const gmUser = Store.find('mdm.user', u => u.employee_id === gm.id)[0];
ok(api('users.resetPin', { id: gmUser.id }, sup), 'reset');
check('a reset ends the person\'s sessions', !api('me', {}, gmT).ok);

// ================= 8. masters from Excel: designations → work sites → positions → employees
const imp = (kind, rows, check) => ok(api(check ? 'imports.check' : 'imports.run', { kind, rows, firstRow: 3, fileName: kind + '.xlsx' }, hr), 'import ' + kind);
let ir = imp('designations', [{ title: 'Packing Supervisor', department: 'D5', level: 'L3', grade: '4', reports_to: 'Production Manager' }, { title: 'Packer', department: 'Operations', level: 'L4', reports_to: 'Packing Supervisor' }], true);
check('import check: designations pass, the second reporting to one earlier in the file', ir.ok === 2 && !ir.failed, ir);
imp('designations', [{ title: 'Packing Supervisor', department: 'D5', level: 'L3', grade: '4', reports_to: 'Production Manager' }, { title: 'Packer', department: 'Operations', level: 'L4', reports_to: 'Packing Supervisor' }]);
imp('work_sites', [{ name: 'Warehouse – Aluva', kind: 'warehouse', city: 'Aluva', state: 'Kerala', latitude: '10.1076', longitude: '76.3516' }]);
imp('positions', [{ designation: 'Packing Supervisor', headcount: '1', work_site: 'Warehouse – Aluva' }, { designation: 'Packer', title: 'Packer – Aluva', reports_to: 'Packing Supervisor', headcount: '4', work_site: 'Warehouse – Aluva' }]);
ok(api('orgchart.get', {}, owner), 'c').nodes.filter(n => n.status === 'draft').forEach(n => ok(api('positions.approve', { id: n.id }, owner), 'open ' + n.title));
check('positions imported by HR wait for the Owner, who opens them', Store.find('mdm.position', x => /Pack/.test(dtPosTitle_(x)) && x.status === 'open').length === 2);
ir = imp('employees', [{ first_name: 'Ramesh', position: 'Packer – Aluva', employment_type: 'permanent', join_date: '01-06-2026', mobile: '9847200001', aadhaar: '345678901234' },
  { first_name: 'Latha', position: 'Packer – Aluva', employment_type: 'permanent', join_date: '01-06-2026', mobile: '98472 00002' },
  { first_name: 'Bad', position: 'Nowhere', employment_type: 'permanent', join_date: 'next monday' }]);
const imported = Store.find('mdm.employee', e => ['Ramesh', 'Latha'].indexOf(e.first_name) >= 0);
check('employees imported onto the chart; bad rows reported with their reasons', imported.length === 2 && imported.every(e => (Store.get('mdm.work_site', e.work_site_id) || {}).name === 'Warehouse – Aluva') && /^enc1:/.test(imported.find(e => e.first_name === 'Ramesh').aadhaar)
  && JSON.stringify(ir).indexOf('not on the chart') >= 0 && JSON.stringify(ir).indexOf('dd-mm-yyyy') >= 0, ir);
check('the packing supervisor post is vacant, so their line manager is the next person up', ok(api('employees.get', { id: imported[0].id }, hr), 'g').employee.lineManagers.map(m => m.name).join() === 'Prakash Nair' && ok(api('employees.get', { id: imported[0].id }, hr), 'g').employee.deptHeads.map(m => m.name).join() === 'Prakash Nair');
done();
