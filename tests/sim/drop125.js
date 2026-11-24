// Drop 12.5: surcharge with marginal relief, and relief for salary of earlier years. Figures by hand (cess 4 %):
// new, 60 lakh: slabs 13,80,000; 10 % 1,38,000; cess 60,720: 15,78,720. 51 lakh: 11,10,000 + surcharge held to 70,000 (11,80,000 = tax at 50 lakh 10,80,000 + 1 lakh); cess 47,200: 12,27,200.
// new, 1.02 crore: 26,40,000 + 15 % 3,96,000 = 30,36,000; 1.005 crore: 25,95,000 + 2,93,000 = 28,88,000. 6 crore: old 1,78,12,500 + 37 % 65,90,625; new 25 %.
// relief: 20 lakh this year with 2 lakh of 2024-25, when taxable income was 10 lakh: 41,600 now less 31,200 then = 10,400.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519'), owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']), hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const co = Store.all('mdm.company')[0].id, sys = Jobs.sysUser(co), T = (n, reg, d) => dtIncomeTax_(sys, n, reg || 'new', d || '2026-11-30');
Store.scope(co);
check('slabs of 2023-24 and 2024-25 seeded once', Store.find('mdm.statutory_rate', r => /^tax_/.test(r.scheme) && r.valid_to).length === 16, Store.find('mdm.statutory_rate', r => /^tax_/.test(r.scheme) && r.valid_to).length);
let t = T(5000000); check('no surcharge at 50 lakh', t.surcharge === 0 && t.slabTax === 1080000);
t = T(6000000); check('60 lakh: 10 %', t.slabTax === 1380000 && t.surcharge === 138000 && t.total === 1578720, t);
t = T(5100000); check('51 lakh: held by marginal relief', t.surcharge === 70000 && t.total === 1227200, t);
t = T(10200000); check('1.02 crore: 15 %', t.surcharge === 396000, t); t = T(10050000); check('1.005 crore: held', t.surcharge === 293000, t);
t = T(60000000, 'old'); check('6 crore old: 37 %', t.slabTax === 17812500 && t.surcharge === 6590625 && t.total === 25379250, t); t = T(60000000); check('6 crore new: 25 %', t.surcharge === Math.round(t.slabTax * 0.25), t);
check('the ordinary pay packet is as it was', T(1200000).total === 0 && T(1500000).total === 109200 && T(1500000).surcharge === 0, [T(1200000), T(1500000)]);
check('2024-25: rebate up to 7 lakh', T(700000, 'new', '2025-03-31').total === 0 && T(1000000, 'new', '2025-03-31').total === 52000, T(1000000, 'new', '2025-03-31'));
const decl = (relief, status) => ({ status: status || 'verified', tax_year: 2026, detail: JSON.stringify({ relief }) });
let r = dtTaxRelief_(sys, decl([{ year: 2024, taxable: 1000000, regime: 'new', amount: 200000 }]), 2000000, 'new', '2026-11-30'); check('relief 10,400', r.amount === 10400, r);
check('not before HR has verified it; not for a year whose slabs are not kept; never below 0', dtTaxRelief_(sys, decl([{ year: 2024, taxable: 1000000, regime: 'new', amount: 200000 }], 'submitted'), 2000000, 'new', '2026-11-30').amount === 0 && dtTaxRelief_(sys, decl([{ year: 2021, taxable: 1000000, regime: 'new', amount: 200000 }]), 2000000, 'new', '2026-11-30').missing[0] === '2021-22' && dtTaxRelief_(sys, decl([{ year: 2024, taxable: 5000000, regime: 'old', amount: 200000 }]), 1300000, 'new', '2026-11-30').amount === 0);
Store.scope(null);
// through the declaration and a payslip
DT_NOW_ = () => new Date('2026-11-25T10:00:00+05:30');
// payroll itself, on a person written straight in (the joining screens are tested in drop8)
Store.scope(co); let emp; Tx._raw('mdm.employee', [{ company_id: co, employee_code: 'E1', first_name: 'Ravi', last_name: 'K', display_name: 'Ravi K', employment_type: 'permanent', join_date: new Date(2024, 3, 1), gender: 'male', phone: '+919847000001', country_code: 'IN', status: 'active', attendance_mode: 'not_tracked' }]); Store._memo = {}; emp = Store.all('mdm.employee')[0];
const st = { BASIC: 1500000 }; Tx._raw('hr.salary_structure', [{ company_id: co, employee_id: emp.id, effective_from: new Date(2026, 3, 1), components: Crypto.enc(JSON.stringify(st)), monthly_gross: Crypto.enc('1500000'), tax_regime: 'new', status: 'approved', reason: 'joining' }]); Tx._raw('hr.tax_declaration', [{ company_id: co, employee_id: emp.id, tax_year: 2026, regime: 'new', detail: JSON.stringify({ relief: [{ year: 2024, taxable: 1000000, regime: 'new', amount: 200000 }] }), status: 'verified' }]);
Store._memo = {}; const e2 = Store.get('mdm.employee', emp.id); let slip = null, why = ''; try { const range = dtPeriodRange_('2026-11'), ctx = { user: sys, period: '2026-11', range, runId: '', attByEmp: dtPayAttByEmp_(range), today: '2026-11-25', ownSlips: {} }; slip = dtPayCalc_(e2, ctx); } catch (x) { why = x.message; }
check('a payslip has the surcharge and the relief', slip && slip.tax.surcharge > 0 && slip.tax.relief > 0 && slip.tax.annual < slip.tax.slabTax - slip.tax.rebate + slip.tax.surcharge + slip.tax.cess, slip ? slip.tax : why); Store.scope(null);
done();
