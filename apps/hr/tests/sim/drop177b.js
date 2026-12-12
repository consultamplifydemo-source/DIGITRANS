// Drop 17.7: the gratuity provision at month and year end. Figures by hand, as on 30 Sep 2026 (15/26 of a month's wages a year of service,
// service counted in days ÷ 365, no five-year minimum while it is being earned):
//   Ravi, joined 10 Mar 2020, 2,396 days, wages 28,000: 15 × 28,000 / 26 × 2,396 / 365 = ₹1,06,040
//   George, joined 1 Jun 2024, 852 days, wages 2,10,000 (HRA out): ₹2,82,803
//   Anu, joined 1 Apr 2026, 183 days, wages 12,000: ₹3,471; Biju, 183 days, wages 18,000: ₹5,207. Total ₹3,97,521.
// Posted by someone other than who raised it: Dr Gratuity 3,97,521 / Cr 2465 Provision for gratuity. George leaves the list (exited):
// as on 31 Oct (Ravi 2,427 days ₹1,07,412; Anu, Biju 214 days ₹4,059, ₹6,089) the provision comes down by 3,97,521 − 1,17,560 = ₹2,79,961.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Omana Owner', 'omana177@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema177@demo.in', ['HR_MGR']);
const acc = addUser(dt, 'Arun Accounts', 'arun177@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'bijua177@demo.in', ['ACCOUNTANT']);
const sales = addUser(dt, 'Asha Sales', 'asha177@demo.in', ['SALES_EXEC']);   // a role with no provision right (system roles are all kept)
const cash = addUser(dt, 'Cyril Cashier', 'cyril177@demo.in', ['CASHIER']);
if (!api('jobroles.apply', { changes: [{ code: 'INT_AUDITOR', on: true }], reason: 'RH4 check' }, dt).ok) throw new Error('INT_AUDITOR on');
const aud = addUser(dt, 'Indu Auditor', 'indu177@demo.in', ['INT_AUDITOR']);   // RH4: the edit-log right, no pay right
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const clock = ymd => { DT_NOW_ = () => new Date(ymd + 'T10:00:00+05:30'); };
const cid = Store.all('mdm.company')[0].id, r2 = n => Math.round(n * 100) / 100;
const bal = key => r2(Store.find('fin.journal_line', l => l.ledger_id === Config.setting(cid, key, '')).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
clock('2026-10-01');

// people (as in drop85)
const site = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'site').rows.find(s => s.name === 'Head office').id;
const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
pos('gm', { designationId: D.gm, headcount: 1, siteId: site }); pos('oa', { designationId: D.oa, headcount: 4, siteId: site });
const E = {}, hire = (k, b) => { E[k] = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: false, positionId: P.oa, att: { mode: 'not_tracked' } }, b), hr), 'emp ' + k).employee; };
hire('gm', { first: 'George', positionId: P.gm, phone: '9847301002', joined: '2024-06-01' });
hire('ravi', { first: 'Ravi', phone: '9847301003', joined: '2020-03-10' });
hire('anu', { first: 'Anu', phone: '9847301004' });
hire('biju', { first: 'Biju', phone: '9847301005' });
const sal = (k, components) => { const s = ok(api('pay.salarySave', { employeeId: E[k].id, from: '2026-04-01', components, reason: 'joining', regime: 'new' }, hr), 'salary ' + k).salaries[0]; ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, owner), 'approve ' + k); };
sal('gm', { BASIC: 100000, HRA: 40000, SPECIAL: 110000 });
sal('ravi', { BASIC: 20000, DA: 5000, HRA: 8000, CONV: 1600, SPECIAL: 3000 });
sal('anu', { BASIC: 10000, DA: 2000, HRA: 4000, CONV: 1600 });
sal('biju', { BASIC: 15000, DA: 3000, HRA: 3000 });

// ================= the working
let g = ok(api('pe.gratuity', { asOn: '2026-09-30' }, acct), 'grat');
const amt = n => (g.rows.find(r => r.name.indexOf(n) === 0) || {}).amount;
check('owed as on 30 Sep: Ravi ₹1,06,040, George ₹2,82,803, Anu ₹3,471, Biju ₹5,207', amt('Ravi') === 106040 && amt('George') === 282803 && amt('Anu') === 3471 && amt('Biju') === 5207, g.rows);
check('…₹3,97,521 for 4 people; nothing in the books yet', g.total === 397521 && g.people === 4 && g.standing === 0 && g.change === 397521);
check('the ceiling is the gratuity ceiling (₹20 lakh)', g.ceiling === 2000000);
const seeAcct = Auth.user(acct).can('hr.payroll_run.view'), seeAcc = Auth.user(acc).can('hr.payroll_run.view');
check('the list per person only with payroll rights; the totals for Accounts either way', ok(api('pe.gratuity', { asOn: '2026-09-30' }, acct), 'g').rows.length === (seeAcct ? 4 : 0) && ok(api('pe.gratuity', { asOn: '2026-09-30' }, acc), 'g').rows.length === (seeAcc ? 4 : 0), [seeAcct, seeAcc]);
let r = api('pe.gratuity', {}, sales);
check('sales has no access', !r.ok);
// HR app (call 4): no Month and year end screen; the tab is Payroll › Staff provisions
check('the Payroll screen offers the Staff provisions tab', ok(api('pay.home', {}, acct), 'pay').can.provisions === true);
check('a cashier (provisions, no payroll right) opens the Payroll tile for the provisions alone, seeing no runs', (h => h.can.provisions && h.can.runs === false && h.runs.length === 0)(ok(api('pay.home', {}, cash), 'pay cash')) && ok(api('pe.gratuity', { asOn: '2026-09-30' }, cash), 'g cash').rows.length === 0);
const lvCash = ok(api('pe.leave', { asOn: '2026-09-30' }, cash), 'leave cash');
check('the cashier\'s leave encashment card: the total, no row per person (as gratuity)', lvCash.rows.length === 0 && typeof lvCash.total === 'number', lvCash);
check('the cashier\'s Payroll tile is there (the provision rights pay.home accepts)', ok(api('me', {}, cash), 'me cash').tiles.some(x => x.a === 'payroll'));
g = ok(api('pe.gratuitySave', { asOn: '2026-09-30' }, acct), 'save');
// RH4: the run's lines (per-person wages and amounts) are *** in the edit log, so the edit log, History and 10.13 never show them
const pAud = Store.all('wf.audit_log').filter(x => x.schema_table === 'fin.provision_run');
check('RH4: the provision run in the edit log has its lines masked, its totals kept', pAud.length >= 1 && pAud.every(x => { const a = JSON.parse(x.after || '{}'); return !('lines' in a) || a.lines === '***'; }) && pAud.some(x => JSON.parse(x.after || '{}').lines === '***') && !pAud.some(x => /Ravi|106040/.test(String(x.after) + String(x.before))), pAud.map(x => x.after));
const elAud = ok(api('editlog.list', { q: 'provision_run' }, aud), 'edit log auditor');
check('RH4: an internal auditor (edit log, no pay right) finds the run in the edit log without anyone\'s gratuity', elAud.length >= 1 && !elAud.some(x => /Ravi|George|106040|282803/.test(String(x.after) + String(x.before))) && !Auth.user(aud).can('hr.payroll_run.view'), elAud);
check('raised as a draft', g.draft && g.draft.total === 397521 && g.draft.mine);
r = api('pe.gratuitySave', { asOn: '2026-09-30' }, acct);
check('only one draft at a time', !r.ok);
r = api('pe.gratuityPost', { id: g.draft.id, version: g.draft.version }, acct);
check('the Accountant cannot post it (as the closing stock check)', !r.ok, err(r));
g = ok(api('pe.gratuityPost', { id: g.draft.id, version: g.draft.version }, acc), 'post');
const run = Store.find('fin.provision_run', x => x.kind === 'gratuity' && x.status === 'posted')[0];
check('posted: Dr Gratuity / Cr 2465 Provision for gratuity ₹3,97,521', run && Number(run.change_amount) === 397521 && bal('ledger.gratuity_liability') === -397521 && bal('ledger.gratuity') === 397521);
check('…dated 30 Sep 2026', dtYmd_(Store.get('fin.journal_entry', run.journal_entry_id).posting_date) === '2026-09-30');
r = api('pe.gratuitySave', { asOn: '2026-09-15' }, acct);
check('an earlier date than the last one is refused', !r.ok && /already/.test(err(r)), err(r));

// George leaves; a month later the provision comes down
Tx.run('t', Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], ''), tx => tx.update('mdm.employee', E.gm.id, { status: 'exited', exit_date: new Date(2026, 9, 15) }));
clock('2026-11-01');
g = ok(api('pe.gratuity', { asOn: '2026-10-31' }, acct), 'grat 2');
check('as on 31 Oct, George left: ₹1,17,560 owed, ₹3,97,521 standing, ₹2,79,961 to take back', g.total === 117560 && g.standing === 397521 && g.change === -279961 && g.people === 3, [g.total, g.standing, g.change]);
g = ok(api('pe.gratuitySave', { asOn: '2026-10-31' }, acct), 'save 2');
ok(api('pe.gratuityPost', { id: g.draft.id, version: g.draft.version }, acc), 'post 2');
check('…posted back: Dr Provision / Cr Gratuity; the provision is ₹1,17,560', bal('ledger.gratuity_liability') === -117560 && bal('ledger.gratuity') === 117560);
g = ok(api('pe.gratuitySave', { asOn: '2026-10-31' }, acc), 'save 3');
r = api('pe.gratuityPost', { id: g.draft.id, version: g.draft.version }, acc);
check('the one who raised it cannot post it', !r.ok && /someone else/.test(err(r)), err(r));
ok(api('pe.gratuityDrop', { id: g.draft.id, version: g.draft.version }, acc), 'drop');
check('a draft can be dropped by who raised it', !ok(api('pe.gratuity', {}, acc), 'g').draft);

// HR app (call 4): the year-end check list (c_gratuity) goes with Month and year end, which is Finance's; not here
done();
