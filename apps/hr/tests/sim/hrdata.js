// HR app: a plain data set for the screen crawls (opencrawl, gatecrawl, buttoncrawl, capscrawl), made only with the app's own actions:
// hr20's chart (owner, GM, a stores head, two storekeepers, HR) with an Accounts Manager, salaries approved, a salary advance paid out,
// November's payroll calculated, approved, released, posted and paid with its PF, ESI and PT dues, a statutory filing, a leave request,
// an expense claim repaid and one waiting, a profile change asked, overtime recorded.
// node tests/sim/opencrawl.js hrdata.js · node tests/sim/gatecrawl.js pass2 hrdata.js · node tests/sim/buttoncrawl.js hrdata.js hrdata2.js
// hrdata2.js builds on it. Nothing is printed unless a step fails.
require('./lib.js');
const { signInAs, addUser } = require('./lib.js');
const t = require('./hr20.js')('101');
const ok = (r, w) => { if (!r.ok) throw new Error('hrdata: ' + w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const H = global.HRDATA = t;
H.co = Store.all('mdm.company')[0].id;
H.acc = addUser(t.dt, 'Arun Accounts', 'arun@hr.in', ['ACC_MGR']);
t.mods(['PRF', 'TRN', 'WFP', 'FBK']);
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
// salaries, approved by the owner
const comps = { gm: [30000, 5000, 12000, 1600], sm: [20000, 3000, 8000, 1600], anu: [10000, 2000, 4000, 1600], babu: [10000, 2000, 4000, 1600] };
Object.keys(comps).forEach(k => {
  const c = comps[k], s = ok(api('pay.salarySave', { employeeId: t.E[k].id, from: '2025-04-01', components: { BASIC: c[0], DA: c[1], HRA: c[2], CONV: c[3] }, reason: 'joining', regime: 'new' }, t.hr), 'salary ' + k).salaries[0];
  ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, t.owner), 'salary approved ' + k);
});
// a salary advance: Babu asks, his line manager, HR and the owner decide as the route asks, Accounts pays it out
ok(api('loan.ask', { kind: 'salary_advance', purpose: 'School fees', amount: 3000, instalments: 3 }, t.T.babu), 'loan ask');
const who = [t.T.sm, t.hr, t.owner, t.T.gm];
for (let i = 0; i < 4; i++) { const a = Store.find('hr.employee_account', x => x.employee_id === t.E.babu.id)[0]; if (a.status !== 'pending') break; for (const w of who) { if (api('loan.decide', { id: a.id, version: a.version, decision: 'approve' }, w).ok) break; } }
const bank = ok(api('pay.banks', {}, H.acc), 'banks')[0]; H.bank = bank;
let adv = Store.find('hr.employee_account', x => x.employee_id === t.E.babu.id)[0];
ok(api('loan.pay', { id: adv.id, version: adv.version, bankId: bank.id, date: day(-20), ref: 'NEFT-ADV1' }, H.acc), 'loan paid out');
// overtime her line manager records for Anu
ok(api('ot.save', { employeeId: t.E.anu.id, date: day(-25), hours: 2, note: 'Stock taking' }, t.T.sm), 'overtime');
// last month's payroll: HR calculates, Accounts approves, HR releases, Accounts posts, pays and pays the dues
const now = dtDay_(), last = new Date(now.getFullYear(), now.getMonth() - 1, 1), period = last.getFullYear() + '-' + String(last.getMonth() + 1).padStart(2, '0');
const run = ok(api('pay.calc', { period }, t.hr), 'calc');
const rid = run.run.id, v = () => Store.get('hr.payroll_run', rid).version;
ok(api('pay.approve', { id: rid, version: v() }, H.acc), 'approve'); ok(api('pay.authorise', { id: rid, version: v() }, t.hr), 'authorise'); ok(api('pay.post', { id: rid, version: v() }, H.acc), 'post');
ok(api('pay.markPaid', { id: rid, version: v(), bankId: bank.id, date: day(-5), ref: 'BULK-1' }, H.acc), 'paid');
['pf', 'esi', 'pt'].forEach(k => ok(api('pay.payDues', { id: rid, version: v(), kind: k, bankId: bank.id, date: day(-2), ref: k.toUpperCase() + '-1' }, H.acc), k + ' dues'));
ok(api('stat.fileSave', { period, kind: 'pf_ecr', filedOn: day(-2), reference: 'TRRN-1', amount: 1 }, H.acc), 'filing');
H.run = Store.get('hr.payroll_run', rid);
// a leave request by Anu (unpaid: no balance is credited until the nightly job), waiting for her line manager
const lt = Store.find('mdm.leave_type', x => x.company_id === H.co && x.code === 'LOP')[0];
let wd = 10; while ((new Date(day(wd) + 'T12:00:00').getDay() % 6 === 0 || !api('leave.preview', { typeId: lt.id, from: day(wd), to: day(wd) }, t.T.anu).ok) && wd < 20) wd++;   // never a weekend: the preview answers ok there too
ok(api('leave.ask', { typeId: lt.id, from: day(wd), to: day(wd), reason: 'Family function' }, t.T.anu), 'leave');
// expense claims: one approved and repaid by bank, one waiting
let c = ok(api('expclaims.save', { purpose: 'Client visit', lines: [{ expense_date: day(-2), kind: 'travel', description: 'Bus', amount: 150 }] }, t.T.anu), 'claim');
for (const w of [t.T.sm, H.acc]) { c = Store.get('fin.expense_claim', c.id); if (c.status === 'approved') break; api('expclaims.decide', { id: c.id, version: c.version, decision: 'approve' }, w); }
c = Store.get('fin.expense_claim', c.id);
if (c.status === 'approved') ok(api('expclaims.pay', { ids: [c.id], how: 'bank', bankId: bank.id, date: day(0), ref: 'NEFT-C1' }, H.acc), 'claim repaid');
ok(api('expclaims.save', { purpose: 'Office supplies', lines: [{ expense_date: day(-1), kind: 'local_purchase', description: 'Printer paper', amount: 120 }] }, t.T.babu), 'claim 2');
// Anu completes her profile, then asks HR to change her bank account
ok(api('profile.submit', { dob: '1996-03-02', gender: 'female', blood: 'b_pos', marital: 'single', address: { country_code: 'IN', address_line1: 'Edappally 12', city: 'Kochi', state_code: '32', pin_code: '682024' }, emergency: { name: 'Leela', relation: 'Mother', phone: '9847111223' } }, t.T.anu), 'profile');
ok(api('profile.ask', { bank: '009988776656', ifsc: 'HDFC0000123', note: 'New salary account' }, t.T.anu), 'profile change');
if (require.main === module) console.log('hrdata: run ' + H.run.status + ', advance ' + Store.find('hr.employee_account', x => x.employee_id === t.E.babu.id)[0].status + ', leave ' + Store.all('hr.leave_request').length + ', claims ' + Store.all('fin.expense_claim').map(x => x.status).join('/') + ', profile changes ' + Store.all('hr.profile_change').length + ', overtime ' + Store.all('hr.overtime_record').length);
