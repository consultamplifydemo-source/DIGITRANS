// Drop 8.3: payroll. Salaries entered and approved by two people; the statutory rates in force (PF ceiling ₹25,000 from
// 17 Sep 2026, ESI, Kerala professional tax half-yearly, income tax 2026-27); the 50% wage rule; unpaid days and late marks
// from attendance; overtime with countersignature and the quarterly cap; loans and advances (route, payout, instalments,
// trimming to the deductions limit, carry-forward); canteen per day on the premises; suspension (subsistence); arrears of a
// salary revised into a month already paid; the run (calculate, approve by someone else, release payslips, post one journal,
// bank file, salary paid, statutory dues) and who may see what. Every figure is worked out by hand in the comments.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const acc = addUser(dt, 'Arun Accounts', 'arun@demo.in', ['ACC_MGR']);
const sales = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const at = (ymd, hm) => new Date(ymd + 'T' + hm + ':00+05:30');
const clock = (ymd, hm) => { DT_NOW_ = () => at(ymd, hm || '10:00'); };
const HO = { lat: 9.9816, lng: 76.2999 }, FAC = { lat: 10.0159, lng: 76.3419 };
const setS = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, dt), 'set ' + key); };
const ctxU = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
clock('2026-09-01');

// ================= 0. the seeded set-up
let setup = ok(api('pay.setup', {}, hr), 'setup'), comp = c => setup.components.find(x => x.code === c);
check('salary components are seeded; basic, DA and special allowance count as wages under the Labour Codes, house rent and conveyance do not',
  comp('BASIC').inWages && comp('DA').inWages && comp('SPECIAL').inWages && !comp('HRA').inWages && !comp('CONV').inWages && comp('BASIC').inOtRate && !comp('HRA').inOtRate);
const rate = (s, d) => setup.rates.filter(r => r.scheme === s && r.validFrom <= d && (!r.validTo || r.validTo >= d));
check('PF wage ceiling ₹15,000 until 16 Sep 2026 and ₹25,000 from 17 Sep 2026 (S.O. 5109(E))', rate('pf_employee', '2026-09-16')[0].ceiling === 15000 && rate('pf_employee', '2026-09-17')[0].ceiling === 25000);
check('ESI 0.75 % and 3.25 %, coverage up to ₹21,000', rate('esi_employee', '2026-11-01')[0].rate === 0.75 && rate('esi_employer', '2026-11-01')[0].rate === 3.25 && rate('esi_employee', '2026-11-01')[0].ceiling === 21000);
check('Kerala professional tax: seven half-yearly slabs (from 1 Oct 2024), ₹320 from ₹12,000, at most ₹1,250', rate('pt', '2026-11-01').length === 7 && rate('pt', '2026-11-01').find(r => r.from === 12000).fixed === 320 && rate('pt', '2026-11-01').find(r => r.from === 125000).fixed === 1250);
check('new-regime income tax slabs: nil to ₹4 lakh, then 5 % steps to 30 % above ₹24 lakh', rate('tax_new', '2026-11-01').length === 7 && rate('tax_new', '2026-11-01').find(r => r.from === 2400000).rate === 30);
check('a sales executive cannot see salary components or rates', !api('pay.setup', {}, sales).ok);
check('payroll ledgers are seeded and set', ['ledger.salaries', 'ledger.pf_payable', 'ledger.esi_payable', 'ledger.pt_payable', 'ledger.salary_tds_payable', 'ledger.salaries_payable', 'ledger.employee_advances'].every(k => Config.setting(Store.all('mdm.company')[0].id, k, '')));
check('the September 2026 PF ceiling is worked out on the days each was in force: (16 × 15,000 + 14 × 25,000) / 30 = 19,666.67', dtRateCeiling_('pf_employee', dtPeriodRange_('2026-09')) === 19666.67);
let t = dtIncomeTax_(ctxU, 1200000, 'new', '2026-11-30');
check('new regime: ₹12 lakh taxable pays nothing (rebate ₹60,000)', t.slabTax === 60000 && t.rebate === 60000 && t.total === 0);
t = dtIncomeTax_(ctxU, 1210000, 'new', '2026-11-30');
check('new regime, ₹12.1 lakh: marginal relief keeps the tax to the ₹10,000 above the limit, plus 4 % cess = 10,400', t.slabTax === 61500 && t.rebate === 51500 && t.total === 10400);
t = dtIncomeTax_(ctxU, 600000, 'old', '2026-11-30');
check('old regime, ₹6 lakh: 12,500 + 20,000, no rebate, cess 1,300 = 33,800', t.total === 33800);

// ================= 1. people and salaries
const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: HO.lat, lng: HO.lng }, hr), 'ho').rows.find(s => s.name === 'Head office').id;
const fac = ok(api('worksites.save', { name: 'Factory', kind: 'factory', line1: 'KINFRA', city: 'Kochi', state: '32', pin: '682030', lat: FAC.lat, lng: FAC.lng, radius: 200 }, hr), 'fac').rows.find(s => s.name === 'Factory').id;
const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
des('hrx', { title: 'HR Executive', dept: 'D6', level: 'L3', reportsTo: D.gm, role: roleId('HR_EXEC') });
des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
des('op', { title: 'Machine Operator', dept: 'D5', level: 'L4', reportsTo: D.gm });
const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
pos('md', { designationId: D.md, headcount: 1, siteId: ho }); pos('gm', { designationId: D.gm, headcount: 1, siteId: ho }); pos('hrx', { designationId: D.hrx, headcount: 1, siteId: ho });
pos('oa', { designationId: D.oa, headcount: 3, siteId: ho }); pos('op', { designationId: D.op, headcount: 2, siteId: fac });
const facRule = ok(api('att.setup', {}, hr), 'att').rules.find(r => r.code === 'FAC');
check('the work rules carry overtime and pay-day settings (factory: 2×, 75 h a quarter, countersign above 4 h, calendar days)', Number(facRule.ot_rate_multiplier) === 2 && Number(facRule.ot_quarterly_cap_hours) === 75 && Number(facRule.ot_countersign_above_hours) === 4 && facRule.pay_days_basis === 'calendar');
let r = api('att.ruleSave', Object.assign({}, facRule, { ot_rate_multiplier: 1.5 }), hr);
check('overtime below twice the ordinary rate is refused (Labour Codes)', !r.ok && /twice/.test(err(r)));
ok(api('att.ruleSave', Object.assign({}, facRule, { late_penalty_days: 0.5 }), hr), 'late penalty');
const T = {}, E = {};
const hire = (k, b) => {
  const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true }, b), hr), 'emp ' + k);
  E[k] = res.employee; if (res.secrets) T[k] = signInAs(res.secrets.login, res.secrets.pin, String(600000 + Object.keys(T).length * 1111 + 7));
};
hire('gm', { first: 'George', positionId: P.gm, phone: '9847300002', joined: '2024-06-01', bank: '50100200300', ifsc: 'HDFC0001234' });
hire('hari', { first: 'Hari', positionId: P.hrx, phone: '9847300003', uan: '100900800700', esic: '3100200300', bank: '50100200301', ifsc: 'HDFC0001234' });
hire('anu', { first: 'Anu', positionId: P.oa, phone: '9847300004', uan: '100900800701', esic: '3100200301', att: { mode: 'not_tracked' } });
hire('biju', { first: 'Biju', positionId: P.op, phone: '9847300006', joined: '2025-01-01', uan: '100900800702', bank: '50100200302', ifsc: 'SBIN0001234', att: { mode: 'fixed_site', ruleId: facRule.id } });
const tiles = tok => ok(api('me', {}, tok), 'me').tiles.map(x => x.a);
check('every employee has My pay; HR and Accounts have Payroll; a sales executive has neither', tiles(T.anu).includes('my_pay') && tiles(hr).includes('payroll') && tiles(acc).includes('payroll') && !tiles(sales).includes('payroll') && !tiles(sales).includes('my_pay'));
const sal = (k, components, extra) => ok(api('pay.salarySave', Object.assign({ employeeId: E[k].id, from: '2026-04-01', components, reason: 'joining', regime: 'new' }, extra || {}), hr), 'salary ' + k).salaries[0];
r = api('pay.salarySave', { employeeId: E.anu.id, from: '2026-04-01', components: { BASIC: 10000 }, reason: 'joining' }, sales);
check('only payroll people enter salaries', !r.ok);
let s = sal('anu', { BASIC: 10000, DA: 2000, HRA: 4000, CONV: 1600 });
check('a salary waits for approval (gross ₹17,600, sealed in the sheet)', s.status === 'pending' && s.gross === 17600 && String(Store.get('hr.salary_structure', s.id).components).startsWith('enc1:'));
r = api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, hr);
check('the person who entered a salary cannot approve it', !r.ok && /other than the person who entered/.test(err(r)));
ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, owner), 'approve anu');
const approve = x => ok(api('pay.salaryDecide', { id: x.id, version: x.version, decision: 'approve' }, owner), 'approve');
approve(sal('biju', { BASIC: 20000, DA: 5000, HRA: 10000, SPECIAL: 5000 }));
approve(sal('gm', { BASIC: 100000, HRA: 40000, SPECIAL: 110000 }, { pfMember: false }));
approve(sal('hari', { BASIC: 8000, HRA: 12000 }));
r = api('pay.salaries', { employeeId: E.anu.id }, T.biju);
check('one employee cannot open another\'s salary', !r.ok);
r = api('pay.salaries', { employeeId: E.gm.id }, T.gm);
check('George (GM) cannot approve or enter his own salary', !api('pay.salarySave', { employeeId: E.gm.id, from: '2026-05-01', components: { BASIC: 999999 }, reason: 'annual' }, T.gm).ok);

// ================= 2. a loan before the month: Biju asks for an advance in September
clock('2026-09-15');
let L = ok(api('loan.list', {}, T.biju), 'loans');
check('an advance may be up to two months of gross pay (₹80,000)', L.limits.gross === 40000 && L.limits.maxAdvance === 80000);
r = api('loan.ask', { kind: 'salary_advance', purpose: 'Festival', amount: 90000, instalments: 3 }, T.biju);
check('more than the limit is refused', !r.ok && /80000/.test(err(r)));
ok(api('loan.ask', { kind: 'salary_advance', purpose: 'Onam festival', amount: 6000, instalments: 3 }, T.biju), 'ask');
let acct = Store.find('hr.employee_account', a => a.employee_id === E.biju.id)[0];
check('the request goes first to Biju\'s line manager (George)', acct.status === 'pending' && acct.approver_ids === Store.find('mdm.user', u => u.employee_id === E.gm.id)[0].id);
ok(api('loan.decide', { id: acct.id, version: acct.version, decision: 'approve' }, T.gm), 'line');
acct = Store.get('hr.employee_account', acct.id);
ok(api('loan.decide', { id: acct.id, version: acct.version, decision: 'approve' }, hr), 'hr');
acct = Store.get('hr.employee_account', acct.id);
check('then HR, then the top (the owner; George already decided)', String(acct.approver_ids).split(',').includes(Store.find('mdm.user', u => u.login === 'omana@demo.in')[0].id) && !String(acct.approver_ids).includes(Store.find('mdm.user', u => u.employee_id === E.gm.id)[0].id));
ok(api('loan.decide', { id: acct.id, version: acct.version, decision: 'approve' }, owner), 'top');
acct = Store.get('hr.employee_account', acct.id);
check('sanctioned: ₹6,000 in 3 instalments of ₹2,000, waiting to be paid out', acct.status === 'sanctioned' && Number(acct.sanctioned) === 6000 && Number(acct.instalment_amount) === 2000);
const bank = ok(api('pay.banks', {}, acc), 'banks')[0];
clock('2026-09-21');
ok(api('loan.pay', { id: acct.id, version: acct.version, bankId: bank.id, date: '2026-09-21', ref: 'NEFT-778' }, acc), 'pay out');
acct = Store.get('hr.employee_account', acct.id);
const sched = Store.find('hr.recovery_instalment', i => i.employee_account_id === acct.id);
check('paid out: running, three instalments from October', acct.status === 'running' && sched.length === 3 && sched.map(i => i.period).sort().join() === '2026-10,2026-11,2026-12');
const je = Store.find('fin.journal_entry', j => j.source_id === acct.id)[0], jl = Store.find('fin.journal_line', l => l.journal_entry_id === je.id);
check('the payout posts Dr loans and advances to employees (with the employee) / Cr bank', jl.some(l => Number(l.debit) === 6000 && l.employee_id === E.biju.id) && jl.some(l => Number(l.credit) === 6000));

// ================= 3. October: attendance, overtime, canteen
clock('2026-10-31', '20:00');
const mark = (d, st, inT, outT) => ok(api('att.mark', { employeeId: E.biju.id, date: d, status: st, in: inT, out: outT, reason: 'Register' }, hr), 'mark ' + d);
mark('2026-10-05', 'absent'); mark('2026-10-06', 'absent');
['07', '08', '09', '12'].forEach(d => mark('2026-10-' + d, 'present', '06:25', '14:00'));   // 15 minutes late (grace 10)
['13', '14', '15'].forEach(d => mark('2026-10-' + d, 'present', '06:00', '15:00'));
ok(api('fac.save', { employeeId: E.biju.id, facility: 'canteen', plan: 'Full', rate: 30, basis: 'per_day_present', from: '2026-10-01' }, hr), 'canteen');
let O = ok(api('ot.list', { month: '2026-10' }, T.gm), 'ot list');
check('George records overtime for his team (Biju), not for himself', O.people.some(p => p.id === E.biju.id) && !O.people.some(p => p.id === E.gm.id));
ok(api('ot.save', { employeeId: E.biju.id, date: '2026-10-13', hours: 3, note: 'Urgent order' }, T.gm), 'ot 3h');
O = ok(api('ot.save', { employeeId: E.biju.id, date: '2026-10-14', hours: 5, note: 'Breakdown' }, T.gm), 'ot 5h');
check('3 h is approved at once; 5 h (above the rule\'s 4 h) waits for HR\'s countersignature', O.records.find(x => x.date === '2026-10-13').status === 'approved' && O.records.find(x => x.date === '2026-10-14').status === 'pending');
r = api('ot.save', { employeeId: E.biju.id, date: '2026-10-16', hours: 13 }, T.gm);
check('more than 12 hours in a day is refused', !r.ok);
const pend = Store.find('hr.overtime_record', o => o.status === 'pending')[0];
r = api('ot.decide', { id: pend.id, version: pend.version, decision: 'reject' }, hr);
check('turning overtime down needs a reason', !r.ok && /why/i.test(err(r)));
ok(api('ot.decide', { id: pend.id, version: pend.version, decision: 'reject', note: 'Breakdown time is not overtime' }, hr), 'reject ot');

// ================= 4. October payroll
clock('2026-11-05');
r = api('pay.calc', { period: '2026-12' }, hr);
check('a month that has not started cannot be calculated', !r.ok);
check('a sales executive cannot run payroll', !api('pay.calc', { period: '2026-10' }, sales).ok);
let run = ok(api('pay.calc', { period: '2026-10' }, hr), 'calc oct');
const slip = k => run.slips.find(x => x.employeeId === E[k].id), full = k => ok(api('pay.slip', { id: slip(k).id }, hr), 'slip ' + k).data;
check('four people with approved salaries are in the run', run.slips.length === 4 && run.run.status === 'calculated');
let a = full('anu');
// Anu: wages 12,000 (basic + DA); allowances 5,600 < half of 17,600, so no deemed wages.
// PF on 12,000: 1,440 + 1,440 (pension 8.33 % = 1,000; PF account 440); EDLI 60; admin 60. ESI on 12,000: 90 + 390.
// Kerala PT: half-year Oct–Mar projected 6 × 17,600 = 1,05,600 → ₹1,000, spread over 6 months = 167. Tax nil. Net 17,600 − 1,697 = 15,903.
check('Anu: gross 17,600; wages under the Code 12,000', a.gross === 17600 && a.wages.codeWages === 12000 && a.wages.deemed === 0);
check('Anu: PF 1,440 (employer: PF 440, pension 1,000, EDLI 60, admin 60)', a.pf.employee === 1440 && a.pf.employer === 440 && a.pf.eps === 1000 && a.pf.edli === 60 && a.pf.admin === 60);
check('Anu: ESI 90 (employer 390), covered for October–March', a.esi.covered && a.esi.employee === 90 && a.esi.employer === 390);
check('Anu: Kerala professional tax 167 (₹1,000 for the half-year in six parts), no TDS, net 15,903', a.pt.amount === 167 && a.pt.due === 1000 && a.tax.amount === 0 && a.net === 15903);
let b = full('biju');
// Biju: 2 days absent + 4 late marks (3 free, then half a day) → 31 − 2 − 0.5 = 28.5 days paid.
// Basic 20,000 × 28.5/31 = 18,387; DA 4,597; HRA 9,194; special 4,597 → 36,775. Overtime 3 h × (25,000 / (26 × 9) = 106.84) × 2 = 641 → gross 37,416.
// Wages 27,581 (basic + DA + special) above the ₹25,000 ceiling: PF 3,000; pension 8.33 % × 25,000 = 2,083; PF account 917; EDLI 125; admin 125.
// No ESI (27,581 > 21,000). PT: 6 × 37,416 > 1,25,000 → 1,250 / 6 = 208. Advance 2,000; canteen 7 days × 30 = 210. Net 37,416 − 5,418 = 31,998.
check('Biju: 2 unpaid days and half a day for the fourth late mark: 28.5 days paid', b.lopDays === 2 && b.lateMarks === 4 && b.lateDays === 0.5 && b.paidDays === 28.5);
check('Biju: earnings prorated (basic 18,387, HRA 9,194) and overtime 3 h × 106.84 × 2 = 641; the turned-down 5 h is not paid', b.earnings.find(e => e.code === 'BASIC').amount === 18387 && b.earnings.find(e => e.code === 'HRA').amount === 9194 && b.ot.hours === 3 && b.ot.amount === 641 && b.gross === 37416);
check('Biju: PF on the ₹25,000 ceiling: 3,000 (pension 2,083, PF account 917, EDLI 125)', b.wages.codeWages === 27581 && b.pf.base === 25000 && b.pf.employee === 3000 && b.pf.eps === 2083 && b.pf.employer === 917 && b.pf.edli === 125);
check('Biju: above the ESI limit, so no ESI', !b.esi.covered && b.esi.employee === 0);
check('Biju: PT 208, advance instalment 2,000, canteen 7 days on the premises × ₹30 = 210, net 31,998', b.pt.amount === 208 && b.loans[0].amount === 2000 && b.facilities[0].days === 7 && b.facilities[0].amount === 210 && b.net === 31998);
let g = full('gm');
// George: ₹2,50,000 a month, not a PF member, new regime. Projected 6 × 2,50,000 = 15,00,000 − 75,000 = 14,25,000.
// Tax 20,000 + 40,000 + 15 % × 2,25,000 = 93,750; cess 3,750 → 97,500 for the year; Oct is month 7: 97,500 / 6 = 16,250.
check('George: projected taxable 14,25,000, tax for the year 97,500, TDS 16,250 this month', g.tax.taxable === 1425000 && g.tax.annual === 97500 && g.tax.amount === 16250 && g.pf.employee === 0 && g.net === 250000 - 208 - 16250);
let h = full('hari');
// Hari: basic 8,000 + HRA 12,000. HRA is more than half of 20,000 by 2,000, so wages = 10,000 (the 50% rule).
// PF 1,200 (pension 833, PF account 367); ESI 75 / 325; PT 167; net 20,000 − 1,442 = 18,558.
check('Hari: the 50% rule makes ₹2,000 of HRA count as wages (10,000), so PF is 1,200', h.wages.deemed === 2000 && h.wages.codeWages === 10000 && h.pf.employee === 1200 && h.pf.eps === 833 && h.pf.employer === 367);
check('Hari: ESI 75 (employer 325), net 18,558', h.esi.employee === 75 && h.esi.employer === 325 && h.net === 18558);
check('run totals: gross 3,25,016; deductions 25,015; net 3,00,001; employer 6,825', run.run.gross === 325016 && run.run.deductions === 25015 && run.run.net === 300001 && run.run.employer === 6825);
check('points to check: Anu has no bank account; working days without attendance are listed', run.run.checks.some(c => c.name === 'Anu' && /bank/.test(c.message)) && run.run.checks.some(c => /without attendance/.test(c.message)));
r = api('pay.slip', { id: slip('anu').id }, T.anu);
check('Anu cannot see her payslip before it is released', !r.ok);
check('Anu does not see it on My pay either', ok(api('pay.mine', {}, T.anu), 'mine').slips.length === 0);
r = api('pay.approve', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, T.gm);
check('George (GM) may approve payrolls but not one with his own pay in it', !r.ok && /own pay/.test(err(r)));
r = api('pay.approve', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, hr);
check('HR prepared it and cannot approve it', !r.ok);
run = ok(api('pay.approve', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, acc), 'approve');
check('the Accounts Manager approves', run.run.status === 'approved' && run.run.approvedBy === 'Arun Accounts');
r = api('pay.post', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, acc);
check('it cannot be posted before the payslips are released', !r.ok);
run = ok(api('pay.authorise', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, hr), 'authorise');
let mine = ok(api('pay.mine', {}, T.anu), 'mine');
check('released: Anu sees October on My pay (net 15,903) and opens it', mine.slips.length === 1 && mine.slips[0].net === 15903 && ok(api('pay.slip', { id: mine.slips[0].id }, T.anu), 'own').data.net === 15903);
check('Anu cannot open Biju\'s payslip', !api('pay.slip', { id: slip('biju').id }, T.anu).ok);
check('Anu was told her payslip is ready', Store.find('wf.notification', n => n.recipient_id === Store.find('mdm.user', u => u.employee_id === E.anu.id)[0].id && /payslip/.test(n.body)).length === 1);
run = ok(api('pay.post', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, acc), 'post');
const pj = Store.get('fin.journal_entry', Store.get('hr.payroll_run', run.run.id).journal_entry_id), pl = Store.find('fin.journal_line', l => l.journal_entry_id === pj.id);
const led = k => Config.setting(Store.all('mdm.company')[0].id, 'ledger.' + k, ''), sumL = (k, side) => pl.filter(l => l.ledger_id === led(k)).reduce((x, l) => x + Number(l[side] || 0), 0);
check('one journal: Dr salaries 3,25,016, employer PF 6,110, employer ESI 715', sumL('salaries', 'debit') === 325016 && sumL('employer_pf', 'debit') === 6110 && sumL('employer_esi', 'debit') === 715);
check('Cr PF 11,750, ESI 880, PT 750, TDS 16,250, advances 2,000, canteen 210, net pay 3,00,001 per employee', sumL('pf_payable', 'credit') === 11750 && sumL('esi_payable', 'credit') === 880 && sumL('pt_payable', 'credit') === 750 &&
  sumL('salary_tds_payable', 'credit') === 16250 && sumL('employee_advances', 'credit') === 2000 && sumL('employee_recoveries', 'credit') === 210 && sumL('salaries_payable', 'credit') === 300001 && pl.filter(l => l.ledger_id === led('salaries_payable')).every(l => l.employee_id));
check('the journal balances', Math.round(pl.reduce((x, l) => x + Number(l.debit || 0) - Number(l.credit || 0), 0) * 100) === 0);
acct = Store.get('hr.employee_account', acct.id);
check('the instalment is marked deducted and the advance has ₹4,000 left', Number(acct.recovered) === 2000 && Store.find('hr.recovery_instalment', i => i.employee_account_id === acct.id && i.status === 'deducted').length === 1);
check('the overtime record is marked paid', !!Store.find('hr.overtime_record', o => o.employee_id === E.biju.id && o.status === 'approved')[0].payslip_id);
check('October attendance is locked', Store.find('hr.attendance', x => x.employee_id === E.biju.id && String(dtYmd_(x.attendance_date)).startsWith('2026-10')).every(x => dtBool_(x.locked)));
r = api('pay.calc', { period: '2026-10' }, hr);
check('a posted payroll cannot be calculated again', !r.ok && /posted/.test(err(r)));
const bf = ok(api('pay.bankFile', { id: run.run.id }, acc), 'bank');
check('bank file: three people with accounts (₹2,84,098); Anu listed as missing', bf.count === 3 && bf.total === 300001 - 15903 && bf.missing.length === 1 && bf.missing[0].name === 'Anu' && /50100200302/.test(bf.csv));
r = api('pay.markPaid', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version, bankId: bank.id, date: '2026-11-06' }, acc);
check('the salary payment needs the bank reference', !r.ok && /reference/.test(err(r)));
run = ok(api('pay.markPaid', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version, bankId: bank.id, date: '2026-11-06', ref: 'BULK-1106' }, acc), 'paid');
check('paid on 6 Nov, before the due date of 7 Nov', run.run.status === 'paid' && run.run.paidOn === '2026-11-06' && run.run.dueOn === '2026-11-07');
check('statutory dues: PF 11,750, ESI 880, PT 750, TDS 16,250', run.dues.pf.amount === 11750 && run.dues.esi.amount === 880 && run.dues.pt.amount === 750 && run.dues.tds.amount === 16250);
run = ok(api('pay.payDues', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version, kind: 'pf', bankId: bank.id, date: '2026-11-14', ref: 'ECR-OCT' }, acc), 'pf dues');
check('PF paid with its challan; paying it twice is refused', run.dues.pf.paid && run.dues.pf.paid.ref === 'ECR-OCT' && !api('pay.payDues', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version, kind: 'pf', bankId: bank.id, date: '2026-11-14', ref: 'x' }, acc).ok);

// ================= 5. November: a revision back into October (arrears), suspension, a recovery cut to the limit
clock('2026-11-20');
s = sal('anu', { BASIC: 11000, DA: 2000, HRA: 4000, CONV: 1600 }, { from: '2026-10-01', reason: 'annual' });
approve(s);
ok(api('emp.suspend', { id: E.hari.id, version: Store.get('mdm.employee', E.hari.id).version, from: '2026-11-11', reason: 'Pending inquiry' }, owner), 'suspend');
check('only the owner or GM suspends', !api('emp.suspend', { id: E.anu.id, from: '2026-11-11', reason: 'x' }, hr).ok);
ok(api('loan.recover', { employeeId: E.hari.id, purpose: 'Damaged laptop (sanctioned after show-cause)', amount: 20000, instalments: 1, firstPeriod: '2026-11' }, hr), 'recovery');
clock('2026-12-02');
run = ok(api('pay.calc', { period: '2026-11' }, hr), 'calc nov');
a = full('anu');
// Anu: October paid at basic 10,000; the revision from 1 Oct makes it 11,000 → arrears 1,000. November at 18,600. Gross 19,600.
check('Anu: arrears of ₹1,000 for October (basic) and November at the new salary', a.arrears.length === 1 && a.arrears[0].amount === 1000 && a.arrears[0].period === '2026-10' && a.earnings.find(e => e.code === 'BASIC').amount === 11000 && a.gross === 19600);
check('Anu: PF on wages 14,000 (with the arrears): 1,680; ESI stays (covered for the period): 105', a.wages.codeWages === 14000 && a.pf.employee === 1680 && a.esi.covered && a.esi.employee === 105);
check('Anu: PT keeps the half-year to ₹1,000: 167 again', a.pt.amount === 167);
run = ok(api('pay.calc', { period: '2026-11', version: Store.get('hr.payroll_run', run.run.id).version }, hr), 'calc nov again');
check('calculating again does not pay the arrears twice', full('anu').arrears.length === 1 && full('anu').gross === 19600);
h = full('hari');
// Hari suspended from 11 Nov: 10 days worked, 20 days at 50 % subsistence = 20,000 × 10 / 30 = 6,667. Basic 2,667 + HRA 4,000 + 6,667 = 13,334.
// Wages: basic 2,667; HRA 4,000 is more than half of 6,667 by 666.5 → wages 3,334 → PF 400; ESI 26 / 109; PT 167.
// The recovery of 20,000 is cut so deductions stay within half of 13,334 (6,667): 6,667 − 593 = 6,074. Net 6,667.
check('Hari: 20 days suspended at 50 %: subsistence 6,667; gross 13,334', h.suspendedDays === 20 && h.subsistence === 6667 && h.gross === 13334);
check('Hari: subsistence kept outside PF wages: PF 400 on 3,334', h.wages.codeWages === 3334 && h.pf.employee === 400);
check('Hari: the recovery is cut to 6,074 to keep deductions within half of pay; net 6,667', h.loans[0].amount === 6074 && h.loans[0].trimmed && h.totalDeductions === 6667 && h.net === 6667);
g = full('gm');
check('George: TDS stays 16,250 with October\'s tax counted', g.tax.deductedBefore === 16250 && g.tax.annual === 97500 && g.tax.amount === 16250);
check('the variance check flags Hari\'s net pay', run.run.checks.some(c => c.name === 'Hari' && /moved more than/.test(c.message)));
b = full('biju');
check('Biju: the second advance instalment and the canteen (no days on the premises recorded: nothing charged)', b.loans[0].amount === 2000 && b.facilities.length === 0);
ok(api('pay.approve', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, owner), 'approve nov');
ok(api('pay.authorise', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, hr), 'auth nov');
ok(api('pay.post', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, acc), 'post nov');
const rec = Store.find('hr.employee_account', x => x.employee_id === E.hari.id && x.kind === 'recovery')[0], recI = Store.find('hr.recovery_instalment', i => i.employee_account_id === rec.id);
check('the rest of the recovery (13,926) moves to December', Number(rec.recovered) === 6074 && recI.some(i => i.period === '2026-12' && Number(i.amount) === 13926 && i.status === 'scheduled'));
clock('2027-01-02');
approve(sal('anu', { BASIC: 30000, DA: 2000, HRA: 4000, CONV: 1600 }, { from: '2026-12-01', reason: 'promotion' }));
ok(api('emp.reinstate', { id: E.hari.id, version: Store.get('mdm.employee', E.hari.id).version, date: '2026-12-16', note: 'Inquiry closed: no misconduct' }, owner), 'reinstate');
run = ok(api('pay.calc', { period: '2026-12' }, hr), 'calc dec');
a = full('anu'); h = full('hari');
check('December: no more arrears for Anu; promoted to 37,600', a.arrears.length === 0 && a.gross === 37600);
// wages 32,000 are now above ₹21,000, but Anu was covered at the start of the October–March period: ESI continues, 0.75 % × 32,000 = 240
check('ESI continues to the end of the contribution period after a rise above ₹21,000: 240 (employer 1,040)', a.esi.covered && a.esi.employee === 240 && a.esi.employer === 1040);
check('December: Hari suspended 1–15 Dec (15 days at 50 %), back from the 16th', h.suspendedDays === 15 && h.subsistence === Math.round(20000 * 15 * 0.5 / 31));

// ================= 6. tax declarations and the old regime
clock('2027-01-05');
ok(api('pay.taxSave', { year: 2026, regime: 'old', deductions: 150000, hra: 0 }, T.gm), 'declare');
run = ok(api('pay.calc', { period: '2026-12', version: Store.get('hr.payroll_run', run.run.id).version }, hr), 'calc dec with declaration');
check('the regime chosen applies at once; the amounts declared wait for HR to verify them', full('gm').tax.regime === 'old' && full('gm').tax.verified === false);
check('George cannot verify his own declaration', !api('pay.taxVerify', { id: Store.find('hr.tax_declaration', x => x.employee_id === E.gm.id)[0].id }, T.gm).ok);
const dl = Store.find('hr.tax_declaration', x => x.employee_id === E.gm.id)[0];
ok(api('pay.taxVerify', { id: dl.id, version: dl.version }, hr), 'verify');
run = ok(api('pay.calc', { period: '2026-12', version: Store.get('hr.payroll_run', run.run.id).version }, hr), 'calc dec again');
g = full('gm');
check('verified: the old regime with ₹1,50,000 of deductions and the standard ₹50,000 is used', g.tax.regime === 'old' && g.tax.verified && g.tax.deductions >= 200000);

// ================= 7. overtime cap and what others may not do
clock('2027-01-20');
for (const d of ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-11']) ok(api('ot.save', { employeeId: E.biju.id, date: d, hours: 4, note: 'Season' }, T.gm), 'ot ' + d);
for (const d of ['2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-18']) ok(api('ot.save', { employeeId: E.biju.id, date: d, hours: 4, note: 'Season' }, T.gm), 'ot ' + d);
// 12 × 4 h = 48 h; HR records three long days of 9 h (no countersignature needed from HR itself) = 75 h, the quarter's limit
for (const d of ['2027-01-02', '2027-01-19', '2027-01-20']) ok(api('ot.save', { employeeId: E.biju.id, date: d, hours: 9, note: 'Season' }, hr), 'ot ' + d);
check('HR\'s own long-day record needs no countersignature', Store.find('hr.overtime_record', o => dtYmd_(o.ot_date) === '2027-01-19')[0].status === 'approved');
r = api('ot.save', { employeeId: E.biju.id, date: '2027-01-03', hours: 0, note: 'x' }, T.gm);
check('zero hours is refused', !r.ok);
r = api('ot.save', { employeeId: E.biju.id, date: '2027-01-03', hours: 1, note: 'x' }, T.gm);
check('the quarterly cap (75 h) refuses a record that would pass it', !r.ok && /76 hours this quarter; the limit is 75/.test(err(r)));
check('Biju cannot record his own overtime', !api('ot.save', { employeeId: E.biju.id, date: '2027-01-20', hours: 1 }, T.biju).ok);
check('a sales executive cannot post or approve payroll', !api('pay.post', { id: run.run.id }, sales).ok && !api('pay.approve', { id: run.run.id }, sales).ok);
done();
