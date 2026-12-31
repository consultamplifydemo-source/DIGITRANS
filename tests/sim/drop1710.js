// Drop 17.10: the leave encashment provision at month and year end. Leave year from January; the work rules pay on calendar days (÷ 30).
// Counted: earned leave (EL, earned by work) and paid leave types marked encashable; not casual leave. Figures by hand:
//   as on 30 Sep 2026: Ravi EL 20 days × 28,000 ÷ 30 = 18,666.67 → ₹18,667; Biju EL 8 days × 18,000 ÷ 30 = ₹4,800; total ₹23,467
//   (Ravi's 6 days of casual leave and the 5 days of EL given on 10 Oct are not counted; Neo joined on 5 Oct).
//   Posted by someone other than who raised it: Dr 5425 Leave encashment / Cr 2475 Provision for leave encashment ₹23,467.
//   as on 31 Oct 2026: Ravi 20 + 5 − 4 encashed = 21 days = ₹19,600; Biju ₹4,800; Neo 3 days, no salary yet = ₹0: ₹24,400, change ₹933.
require('./pindate.js')('2026-12-30T10:00');   // its dates are fixed: the year 2026 and the financial year 2026-27
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Omana Owner', 'omana1710@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema1710@demo.in', ['HR_MGR']);
const acc = addUser(dt, 'Arun Accounts', 'arun1710@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'bijua1710@demo.in', ['ACCOUNTANT']);
const sales = addUser(dt, 'Asha Sales', 'asha1710@demo.in', ['SALES_EXEC']);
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
hire('gm', { first: 'George', positionId: P.gm, phone: '9847311002', joined: '2024-06-01' });
hire('ravi', { first: 'Ravi', phone: '9847311003', joined: '2020-03-10' });
hire('anu', { first: 'Anu', phone: '9847311004' });
hire('biju', { first: 'Biju', phone: '9847311005' });
const sal = (k, components) => { const s = ok(api('pay.salarySave', { employeeId: E[k].id, from: '2026-04-01', components, reason: 'joining', regime: 'new' }, hr), 'salary ' + k).salaries[0]; ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, owner), 'approve ' + k); };
sal('gm', { BASIC: 100000, HRA: 40000, SPECIAL: 110000 });
sal('ravi', { BASIC: 20000, DA: 5000, HRA: 8000, CONV: 1600, SPECIAL: 3000 });
sal('anu', { BASIC: 10000, DA: 2000, HRA: 4000, CONV: 1600 });
sal('biju', { BASIC: 15000, DA: 3000, HRA: 3000 });

// ================= the working
const ty = c => Store.find('mdm.leave_type', t => t.code === c)[0];
const adj = (k, code, days, note, kind) => ok(api('leave.adjust', { employeeId: E[k].id, typeId: ty(code).id, kind: kind || 'opening', days, note }, hr), 'adjust ' + k);
clock('2026-09-15'); adj('ravi', 'EL', 20, 'Carried from the old register'); adj('ravi', 'CL', 6, 'Carried'); adj('biju', 'EL', 8, 'Carried');
clock('2026-10-10'); adj('ravi', 'EL', 5, 'Correction', 'adjust'); hire('neo', { first: 'Neo', phone: '9847311009', joined: '2026-10-05' }); adj('neo', 'EL', 3, 'Transferred in');
clock('2026-10-20'); ok(api('leave.encash', { employeeId: E.ravi.id, typeId: ty('EL').id, days: 4, note: 'Asked for encashment' }, hr), 'encash');
clock('2026-11-01');

// ================= the working as on 30 Sep
let g = ok(api('pe.leave', { asOn: '2026-09-30' }, acc), 'leave');
const row = n => g.rows.find(r => r.name.indexOf(n) === 0) || {};
check('as on 30 Sep: Ravi 20 days EL at 933.33 a day = ₹18,667; Biju 8 days = ₹4,800', row('Ravi').amount === 18667 && row('Ravi').days === 20 && row('Ravi').rate === 933.33 && row('Biju').amount === 4800, g.rows);
check('…casual leave not counted, the later entries not counted, Neo not yet joined, Anu has no earned leave', row('Ravi').leave === 'EL 20' && !row('Neo').name && !row('Anu').name && g.people === 3 - 1, g.rows.map(r => r.name + ' ' + r.leave));
check('…₹23,467 owed, nothing in the books yet', g.total === 23467 && g.standing === 0 && g.change === 23467, [g.total, g.standing, g.change]);
check('…the working uses the calendar-day basis of the work rule', row('Ravi').basis === 30, row('Ravi'));
let r = api('pe.leave', {}, sales);
check('sales has no access', !r.ok);
check('gratuity is worked separately, unchanged', ok(api('pe.gratuity', { asOn: '2026-09-30' }, acc), 'g').total === 397521);
g = ok(api('pe.leaveSave', { asOn: '2026-09-30' }, acct), 'save');
check('raised as a draft', g.draft && g.draft.total === 23467 && g.draft.mine && g.kind === 'leave_encash');
r = api('pe.leavePost', { id: g.draft.id, version: g.draft.version }, acct);
check('the one who raised it cannot post it', !r.ok, err(r));
r = api('pe.gratuityPost', { id: g.draft.id, version: g.draft.version }, acc);
check('a leave draft cannot be posted as gratuity', !r.ok, err(r));
g = ok(api('pe.leavePost', { id: g.draft.id, version: g.draft.version }, acc), 'post');
const run = Store.find('fin.provision_run', x => x.kind === 'leave_encash' && x.status === 'posted')[0];
check('posted: Dr 5425 Leave encashment / Cr 2475 Provision for leave encashment ₹23,467', run && Number(run.change_amount) === 23467 && bal('ledger.leave_liability') === -23467 && bal('ledger.leave_encash') === 23467, [bal('ledger.leave_liability'), bal('ledger.leave_encash')]);
const led = k => Store.get('mdm.ledger', Config.setting(cid, k, ''));
check('…the ledgers: 2475 a short-term provision, 5425 an employee cost', led('ledger.leave_liability').code === '2475' && led('ledger.leave_liability').sch3_line === 'st_provisions' && led('ledger.leave_encash').code === '5425' && led('ledger.leave_encash').sch3_line === 'employee_benefits');
check('…dated 30 Sep 2026', dtYmd_(Store.get('fin.journal_entry', run.journal_entry_id).posting_date) === '2026-09-30');
check('the gratuity provision is not touched', bal('ledger.gratuity_liability') === 0);

// ================= a month later: more leave given, some encashed, a new joiner without a salary
g = ok(api('pe.leave', { asOn: '2026-10-31' }, acc), 'leave 2');
check('as on 31 Oct: Ravi 21 days ₹19,600, Biju ₹4,800, Neo 3 days at nil: ₹24,400, ₹933 to post', g.total === 24400 && row('Ravi').days === 21 && row('Ravi').amount === 19600 && row('Neo').amount === 0 && g.change === 933 && g.noSalary === 1, [g.total, g.change, g.rows]);
g = ok(api('pe.leaveSave', { asOn: '2026-10-31' }, acct), 'save 2');
ok(api('pe.leavePost', { id: g.draft.id, version: g.draft.version }, acc), 'post 2');
check('…only the change is posted: the provision is ₹24,400', bal('ledger.leave_liability') === -24400 && bal('ledger.leave_encash') === 24400);
r = api('pe.leaveSave', { asOn: '2026-10-15' }, acct);
check('an earlier date than the last one is refused', !r.ok && /already/.test(err(r)), err(r));
g = ok(api('pe.leaveSave', { asOn: '2026-10-31' }, acc), 'save 3');
ok(api('pe.leaveDrop', { id: g.draft.id, version: g.draft.version }, acc), 'drop');
check('a draft can be dropped by who raised it', !ok(api('pe.leave', {}, acc), 'g').draft);

// ================= the edit log: per-person figures only for those who see payroll (as on the screen)
ok(api('jobroles.apply', { changes: [{ code: 'INT_AUDITOR', on: true }], reason: 'Internal audit starts' }, dt), 'jr');
const aud = addUser(dt, 'Ira Internal Auditor', 'ira1710@demo.in', ['INT_AUDITOR']);
const provRows = u => ok(api('editlog.list', {}, u), 'log').filter(x => x.table === 'fin.provision_run');
const named = rows => rows.some(x => /Ravi/.test(String(x.after || '') + String(x.before || '')));
check('the auditor sees the provision entries in the edit log but no person in them', provRows(aud).length > 0 && !named(provRows(aud)), provRows(aud).map(x => String(x.after).slice(0, 200)));
check('…nor when searching for a name', !ok(api('editlog.list', { q: 'Ravi' }, aud), 'q').some(x => x.table === 'fin.provision_run'));
const trail = ok(api('au.trail', { from: '2026-01-01', to: '2026-12-31', table: 'fin.provision_run' }, aud), 'trail').rows;
check('…nor in the audit trail', trail.length > 0 && !named(trail), trail.map(x => String(x.after || x.before).slice(0, 200)));
check('…the totals stay readable', provRows(aud).some(x => /24400|23467/.test(String(x.after))));
check('Accounts, who see payroll, still see each person', named(provRows(acc)));

// ================= year end
const fy = Store.find('mdm.fiscal_year', y => y.company_id === cid).sort((a, b) => new Date(b.start_date) - new Date(a.start_date))[0];
const checks = dtPeChecks_(Auth.user(acct), dtDay_(fy.start_date), dtDay_(fy.end_date), true);
check('the year-end list asks for the leave provision up to the year\'s last day', checks.some(c => c.key === 'c_leave' && !c.done) && checks.some(c => c.key === 'c_gratuity'), checks.map(c => c.key));
check('…and counts it done once brought up to that day', dtProvDoneBy_(Auth.user(acct), 'leave_encash', new Date(2026, 9, 31)) && !dtProvDoneBy_(Auth.user(acct), 'leave_encash', dtDay_(fy.end_date)));
const integ = dtIntegrityCheck_(Auth.user(acc)); check('integrity', !integ.issues, integ);
done();
