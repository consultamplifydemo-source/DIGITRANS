// Drop 8.5: exit and statutory. A resignation in the app (notice from today; the line manager accepts; HR approves the last day,
// the notice short by 14 days to be recovered); the exit clearance from every schema (assets, the loan, sign-in), cleared by the
// departments or marked to recover; the full and final settlement as a payroll run of its own (salary to the last day, leave balance
// encashed, gratuity after 6 years 8 months = 7 years, notice recovered, the rest of the loan and the phone recovered), refused for
// approval while clearance is open, then approved, released, posted (gratuity to its own ledger) and paid (separation settled, letters);
// the regular payroll of the month leaves the person out; a dismissal for misconduct approved only by the Owner, access cut at once,
// bonus forfeited; a resignation withdrawn; statutory bonus for the year; the PF ECR file, ESI file, professional tax register, salary
// TDS for Form 138, the annual tax statement and a filing recorded. Figures by hand in the comments.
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
const setS = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, dt), 'set ' + key); };
const ctxU = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
const cid = Store.all('mdm.company')[0].id;
clock('2026-10-01');

// ================= 0. seeded set-up
check('gratuity, bonus, separation pay and notice recovered have ledgers', ['ledger.gratuity', 'ledger.bonus', 'ledger.separation_pay', 'ledger.notice_recovery'].every(k => Config.setting(cid, k, '')));
check('settings: notice 30 days, settlement in 2 working days, gratuity after 5 years (fixed-term 1), ceiling ₹20 lakh; bonus off until the company says it applies',
  Config.setting(cid, 'exit.notice_days', '') === '30' && Config.setting(cid, 'exit.settle_working_days', '') === '2' && Config.setting(cid, 'pay.gratuity_years', '') === '5' &&
  Config.setting(cid, 'pay.gratuity_fixed_term_years', '') === '1' && Config.setting(cid, 'pay.gratuity_ceiling', '') === '2000000' && Config.setting(cid, 'pay.bonus_applies', '') === 'no');
check('reasons for leaving and the two letter templates are seeded', Store.find('mdm.reason_code', r => r.kind === 'separation').length >= 10 && ['RELIEVING_LETTER', 'EXPERIENCE_LETTER'].every(c => Store.find('mdm.message_template', t => t.code === c).length === 1));
let svc = dtExitService_('2020-03-10', '2026-11-20');
check('service 10 Mar 2020 to 20 Nov 2026: 6 years 8 months → 7 years for gratuity (a part-year over six months counts)', svc.years === 6 && svc.months === 8 && svc.counted === 7);
svc = dtExitService_('2022-01-01', '2026-06-30');
check('4 years 6 months exactly is not over six months: 4 years', svc.years === 4 && svc.months === 6 && svc.counted === 4);

// ================= 1. people
const site = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'site').rows.find(s => s.name === 'Head office').id;
const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
pos('md', { designationId: D.md, headcount: 1, siteId: site }); pos('gm', { designationId: D.gm, headcount: 1, siteId: site }); pos('oa', { designationId: D.oa, headcount: 4, siteId: site });
const T = {}, E = {};
const hire = (k, b) => {
  const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true, positionId: P.oa, att: { mode: 'not_tracked' } }, b), hr), 'emp ' + k);
  E[k] = res.employee; if (res.secrets) T[k] = signInAs(res.secrets.login, res.secrets.pin, String(600000 + Object.keys(T).length * 1111 + 7));
};
hire('gm', { first: 'George', positionId: P.gm, phone: '9847300002', joined: '2024-06-01' });
hire('ravi', { first: 'Ravi', phone: '9847300003', joined: '2020-03-10', uan: '100900800701', bank: '50100200301', ifsc: 'HDFC0001234' });
hire('anu', { first: 'Anu', phone: '9847300004', uan: '100900800702', esic: '3100200301', bank: '50100200302', ifsc: 'HDFC0001234' });
hire('biju', { first: 'Biju', phone: '9847300005', uan: '100900800703', esic: '3100200302', bank: '50100200303', ifsc: 'SBIN0001234' });
const sal = (k, components, extra) => { const s = ok(api('pay.salarySave', Object.assign({ employeeId: E[k].id, from: '2026-04-01', components, reason: 'joining', regime: 'new' }, extra || {}), hr), 'salary ' + k).salaries[0]; ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, owner), 'approve ' + k); };
sal('gm', { BASIC: 100000, HRA: 40000, SPECIAL: 110000 }, { pfMember: false });
sal('ravi', { BASIC: 20000, DA: 5000, HRA: 8000, CONV: 1600, SPECIAL: 3000 });   // gross 37,600; wages (basic, DA, special) 28,000
sal('anu', { BASIC: 10000, DA: 2000, HRA: 4000, CONV: 1600 });                  // wages 12,000
sal('biju', { BASIC: 15000, DA: 3000, HRA: 3000 });                             // wages 18,000
const tiles = tok => ok(api('me', {}, tok), 'me').tiles.map(x => x.a);
check('every employee has Resign; HR and Accounts have Exits; HR and Accounts have Statutory returns; a sales executive has none of them',
  tiles(T.anu).includes('my_exit') && tiles(hr).includes('exits') && tiles(acc).includes('exits') && tiles(hr).includes('statutory') && tiles(acc).includes('statutory') && !tiles(sales).includes('exits') && !tiles(sales).includes('statutory') && !tiles(T.anu).includes('exits'));

// ================= 2. October payroll, posted
clock('2026-11-02');
let run = ok(api('pay.calc', { period: '2026-10' }, hr), 'calc oct');
run = ok(api('pay.approve', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, acc), 'approve oct');
run = ok(api('pay.authorise', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, hr), 'authorise oct');
run = ok(api('pay.post', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, acc), 'post oct');
check('October is posted for all four', run.run.status === 'posted' && run.slips.length === 4);
const octRun = run.run.id;

// ================= 3. Ravi resigns in the app
clock('2026-11-05');
ok(api('leave.adjust', { employeeId: E.ravi.id, typeId: Store.find('mdm.leave_type', t => t.code === 'EL')[0].id, kind: 'opening', days: 12, year: 2026, note: 'From the old register' }, hr), 'el opening');
const mob = Store.find('hr.asset_issue', () => true).length;
ok(api('assets.issue', { employeeId: E.ravi.id, kind: 'mobile_phone', description: 'Company phone', identifier: 'IMEI-1', cost: 8000, charge: 'company_cost' }, hr), 'phone');
ok(api('assets.issue', { employeeId: E.ravi.id, kind: 'laptop', description: 'Laptop', identifier: 'LT-7' }, hr), 'laptop');
ok(api('loan.recover', { employeeId: E.ravi.id, purpose: 'Uniform', amount: 6000, instalments: 6, firstPeriod: '2026-11' }, hr), 'recovery');
let me = ok(api('exit.mine', {}, T.ravi), 'mine');
check('Ravi may resign; notice 30 days from today proposes 4 December', me.can.resign && me.notice === 30 && me.proposed === '2026-12-04');
let r = api('exit.resign', { requestedLastDay: '2026-11-20', reason: '' }, T.ravi);
check('a reason is needed', !r.ok && /reason/.test(err(r)));
me = ok(api('exit.resign', { requestedLastDay: '2026-11-20', reason: 'better_job', note: 'Offer from a bigger firm' }, T.ravi), 'resign');
const sepId = me.sep.sep.id;
check('the resignation is raised, last day proposed 20 November (asked), and he cannot resign twice', me.sep.sep.status === 'raised' && me.sep.sep.proposed === '2026-11-20' && !me.can.resign && !api('exit.resign', { reason: 'pay' }, T.ravi).ok);
const gmUser = Store.find('mdm.user', u => u.employee_id === E.gm.id)[0];
check('George (his line manager) and HR are told', Store.find('wf.notification', n => n.recipient_id === gmUser.id && /Ravi has resigned/.test(n.body)).length === 1 &&
  Store.find('wf.notification', n => n.recipient_id === Store.find('mdm.user', u => u.login === 'hema@demo.in')[0].id && /Ravi has resigned/.test(n.body)).length === 1);
check('a sales executive cannot see it', !api('exit.get', { id: sepId }, sales).ok);
check('Ravi sees his own without HR\'s notes; he cannot approve it', ok(api('exit.get', { id: sepId }, T.ravi), 'own').sep.interview === undefined && !api('exit.decide', { id: sepId, decision: 'approve' }, T.ravi).ok);
let g = ok(api('exit.get', { id: sepId }, T.gm), 'gm get');
check('George may accept', g.can.accept && !g.can.decide);
g = ok(api('exit.accept', { id: sepId, version: Store.get('hr.separation', sepId).version, note: 'Tried to keep him' }, T.gm), 'accept');
check('accepted by the line manager', g.sep.status === 'accepted' && g.sep.acceptedBy === 'George');
g = ok(api('exit.get', { id: sepId }, hr), 'hr get');
check('the preview: gratuity ₹1,13,077 (15 × 28,000 ÷ 26 × 7), 12 days of earned leave, ₹6,000 owed', g.preview.gratuity.eligible && g.preview.gratuity.amount === 113077 && g.preview.leave.some(l => l.code === 'EL' && l.days === 12) && g.preview.owed === 6000);
r = api('exit.decide', { id: sepId, version: Store.get('hr.separation', sepId).version, decision: 'approve', noticeSettlement: 'none' }, hr);
check('16 of 30 days served: the 14 short must be recovered, waived or paid', !r.ok && /14 day/.test(err(r)));
g = ok(api('exit.decide', { id: sepId, version: Store.get('hr.separation', sepId).version, decision: 'approve', lastDay: '2026-11-20', noticeSettlement: 'recover', note: 'Agreed' }, hr), 'approve');
const ravi = () => Store.get('mdm.employee', E.ravi.id);
check('approved: last day 20 Nov, 14 days short to recover, settlement due 23 Nov (two working days, Sunday skipped); Ravi on notice', g.sep.status === 'approved' && g.sep.lastDay === '2026-11-20' && g.sep.shortfall === 14 && g.sep.noticeSettlement === 'recover' && g.sep.due === '2026-11-23' && ravi().status === 'on_notice' && dtYmd_(ravi().exit_date) === '2026-11-20');
const C = () => ok(api('exit.get', { id: sepId }, hr), 'clear').clearance;
let cl = C();
check('clearance from every schema: phone and laptop (HR, phone ₹8,000), the recovery still owed (Accounts, ₹6,000), sign-in (HR)',
  cl.length === 4 && cl.some(c => c.source === 'asset' && /phone/i.test(c.item) && c.amount === 8000) && cl.some(c => c.source === 'asset' && /Laptop/.test(c.item)) && cl.some(c => c.source === 'loan' && c.status === 'recover' && c.amount === 6000 && c.department === 'D2') && cl.some(c => c.source === 'access'));
check('the clearance is not shown to Ravi', ok(api('exit.get', { id: sepId }, T.ravi), 'own').clearance.length === 0);
check('the loan and the sign-in rows clear themselves', !api('exit.clear', { rowId: cl.find(c => c.source === 'loan').id, version: 1, action: 'cleared' }, hr).ok);
r = api('exit.clear', { rowId: cl.find(c => /phone/i.test(c.item)).id, version: Store.get('hr.exit_clearance', cl.find(c => /phone/i.test(c.item)).id).version, action: 'waive', note: 'x' }, acc);
check('Accounts cannot waive an HR item', !r.ok);

// ================= 4. November regular payroll before the last day leaves him in; the settlement takes him out
clock('2026-11-21');
dtHrNightly_(ctxU);
check('the nightly job ends him on the day after: exited, sign-in disabled', ravi().status === 'exited' && Store.find('mdm.user', u => u.employee_id === E.ravi.id)[0].status === 'disabled' && !api('me', {}, T.ravi).ok);
cl = C();
check('the sign-in row cleared itself', cl.find(c => c.source === 'access').status === 'cleared');
let st = ok(api('exit.settle', { id: sepId }, hr), 'settle 1');
const ffId = st.run.id;
check('the settlement is a payroll run of its own for Ravi, November, due 23 Nov', st.run.kind === 'full_and_final' && st.run.period === '2026-11' && st.run.employee === 'Ravi' && st.run.dueOn === '2026-11-23' && st.slips.length === 1);
r = api('pay.approve', { id: ffId, version: Store.get('hr.payroll_run', ffId).version }, acc);
check('it cannot be approved while clearance is open (phone, laptop)', !r.ok && /clearance still open/i.test(err(r)));
const phone = cl.find(c => /phone/i.test(c.item));
ok(api('exit.clear', { rowId: phone.id, version: Store.get('hr.exit_clearance', phone.id).version, action: 'recover', amount: 8000, note: 'Not returned' }, hr), 'recover phone');
const lap = Store.find('hr.asset_issue', a => a.employee_id === E.ravi.id && a.asset_kind === 'laptop')[0];
ok(api('assets.return', { id: lap.id, version: lap.version, status: 'returned' }, hr), 'laptop back');
cl = C();
check('the laptop cleared itself on return; the phone is to be recovered', cl.find(c => /Laptop/.test(c.item)).status === 'cleared' && cl.find(c => /phone/i.test(c.item)).status === 'recover');
st = ok(api('exit.settle', { id: sepId }, hr), 'settle 2');
const d = ok(api('pay.slip', { id: st.slips[0].id }, hr), 'slip').data, ded = c => (d.deductions.filter(x => x.code === c).reduce((a, x) => a + x.amount, 0)), earn = c => (d.earnings.find(x => x.code === c) || {}).amount || 0;
// salary 1–20 Nov (20 of 30 days): basic 13,333 + DA 3,333 + HRA 5,333 + conveyance 1,067 + special 2,000 = 25,066
check('salary to the last day: 20 of 30 days, ₹25,066', d.paidDays === 20 && earn('BASIC') === 13333 && earn('SPECIAL') === 2000 && d.earnings.filter(x => !x.extra).reduce((a, x) => a + x.amount, 0) === 25066);
check('leave encashed: 12 days × 28,000 ÷ 30 = ₹11,200', earn('LEAVE_ENC') === 11200 && d.ff.leave.days === 12);
check('gratuity ₹1,13,077 for 7 years, tax-free', earn('GRATUITY') === 113077 && d.ff.gratuity.years === 7 && d.tax.extrasTaxable === 0);
check('gross = 25,066 + 11,200 + 1,13,077 = ₹1,49,343', d.gross === 149343);
check('notice not served: 14 × 37,600 ÷ 30 = ₹17,547 recovered', ded('NOTICE_REC') === 17547);
check('the phone ₹8,000; November\'s instalment ₹1,000 and the rest of the recovery ₹5,000', ded('CLEAR') === 8000 && ded('LOAN') === 1000 && ded('PAYOFF') === 5000);
check('net = gross − deductions', d.net === d.gross - d.deductions.reduce((a, x) => a + x.amount, 0) && st.run.net === d.net);
check('no bonus: the company is not covered by the bonus law', d.ff.bonus === null);
ok(api('pay.approve', { id: ffId, version: Store.get('hr.payroll_run', ffId).version }, acc), 'approve ff');
check('once approved the clearance is closed', !api('exit.clear', { rowId: phone.id, version: Store.get('hr.exit_clearance', phone.id).version, action: 'waive', note: 'x' }, hr).ok);
ok(api('pay.authorise', { id: ffId, version: Store.get('hr.payroll_run', ffId).version }, hr), 'authorise ff');
ok(api('pay.post', { id: ffId, version: Store.get('hr.payroll_run', ffId).version }, acc), 'post ff');
const je = Store.get('fin.journal_entry', Store.get('hr.payroll_run', ffId).journal_entry_id), jl = Store.find('fin.journal_line', l => l.journal_entry_id === je.id);
const ledgerOf = k => Config.setting(cid, k, ''), sumOn = (k, side) => jl.filter(l => l.ledger_id === ledgerOf(k)).reduce((a, l) => a + Number(l[side] || 0), 0);
check('posted in one balanced journal: Dr gratuity ₹1,13,077, Cr notice pay recovered ₹17,547', sumOn('ledger.gratuity', 'debit') === 113077 && sumOn('ledger.notice_recovery', 'credit') === 17547 &&
  Math.abs(jl.reduce((a, l) => a + Number(l.debit || 0) - Number(l.credit || 0), 0)) < 0.01);
check('the leave ledger shows 12 days encashed; the recovery is closed and its instalments settled', Store.find('hr.leave_ledger', l => l.employee_id === E.ravi.id && l.kind === 'encash' && Number(l.days) === -12).length === 1 &&
  Store.find('hr.employee_account', a => a.employee_id === E.ravi.id)[0].status === 'closed' && Store.find('hr.recovery_instalment', i => i.employee_id === E.ravi.id && i.status === 'scheduled').length === 0);
check('the phone and the recovery rows are marked recovered', C().filter(c => c.status === 'recovered').length === 2);
r = api('exit.letter', { id: sepId, kind: 'relieving' }, hr);
check('no relieving letter before the settlement is paid', !r.ok);
const bank = ok(api('pay.banks', {}, acc), 'banks')[0];
const bf = ok(api('pay.bankFile', { id: ffId }, acc), 'bank file');
check('the bank file pays Ravi his net', bf.count === 1 && bf.total === d.net);
ok(api('pay.markPaid', { id: ffId, version: Store.get('hr.payroll_run', ffId).version, bankId: bank.id, date: '2026-11-23', ref: 'NEFT-FF1' }, acc), 'paid');
g = ok(api('exit.get', { id: sepId }, hr), 'after paid');
check('paid on time: the separation is settled', g.sep.status === 'settled' && g.sep.settledOn === '2026-11-23' && g.can.letters);
const lt = ok(api('exit.letter', { id: sepId, kind: 'relieving' }, hr), 'relieving');
check('the relieving letter is a PDF kept in his folder, made once', /relieving letter\.pdf$/.test(lt.name) && /^data:application\/pdf/.test(lt.dataUrl) && Object.keys(JSON.parse(Store.get('hr.separation', sepId).letters)).length === 1);
ok(api('exit.letter', { id: sepId, kind: 'experience' }, hr), 'experience');
clock('2026-12-02');
run = ok(api('pay.calc', { period: '2026-11' }, hr), 'calc nov');
check('the November payroll leaves Ravi out: his settlement paid the month', !run.slips.some(s => s.employeeId === E.ravi.id) && run.slips.length === 3);

// ================= 5. a dismissal, approved only by the Owner; a resignation withdrawn
r = api('exit.raise', { employeeId: E.biju.id, kind: 'dismissal', reason: 'misconduct', note: 'Theft from stores, proved at the inquiry', misconduct: true }, hr);
const bSep = Store.find('hr.separation', s => s.employee_id === E.biju.id)[0];
check('HR raises a dismissal; it goes to the top', r.ok && bSep.route === 'immediate' && bSep.status === 'raised' && dtBool_(bSep.misconduct));
r = api('exit.decide', { id: bSep.id, version: bSep.version, decision: 'approve' }, hr);
check('HR cannot approve a dismissal', !r.ok);
check('the Owner may approve it', ok(api('exit.get', { id: bSep.id }, owner), 'o').can.decide);
ok(api('exit.decide', { id: bSep.id, version: Store.get('hr.separation', bSep.id).version, decision: 'approve' }, owner), 'dismiss');
check('dismissed at once: exited and signed out everywhere', Store.get('mdm.employee', E.biju.id).status === 'exited' && Store.get('mdm.employee', E.biju.id).exit_kind === 'dismissed' && !api('me', {}, T.biju).ok);
ok(api('exit.resign', { reason: 'family' }, T.anu), 'anu resigns');
const aSep = Store.find('hr.separation', s => s.employee_id === E.anu.id)[0];
ok(api('exit.withdraw', { id: aSep.id, version: aSep.version }, T.anu), 'withdraw');
check('Anu withdraws before approval and stays active', Store.get('hr.separation', aSep.id).status === 'withdrawn' && Store.get('mdm.employee', E.anu.id).status === 'active' && ok(api('exit.mine', {}, T.anu), 'm').can.resign);

// ================= 6. statutory bonus for 2026-27 (only October is posted)
check('bonus is refused while the company is not covered', !api('stat.bonusCalc', { year: 2026, pct: 8.33 }, hr).ok);
setS('pay.bonus_applies', 'yes');
let bp = ok(api('stat.bonusPreview', { year: 2026, pct: 8.33 }, hr), 'bonus preview');
const row = k => bp.rows.find(x => x.employeeId === E[k].id);
check('Anu: wages ₹12,000 counted at ₹7,000 → 8.33 % = ₹583; Biju forfeited (misconduct); Ravi and George above ₹21,000', row('anu').amount === 583 && row('anu').base === 7000 && /misconduct/.test(row('biju').skip) && row('ravi').amount === 0 && row('gm').amount === 0);
check('a bonus rate outside 8.33–20 % is refused', !api('stat.bonusCalc', { year: 2026, pct: 25 }, hr).ok);
let br = ok(api('stat.bonusCalc', { year: 2026, pct: 10 }, hr), 'bonus calc');
check('the bonus run: one person, ₹700 at 10 %', br.run.kind === 'bonus' && br.run.bonusYear === 2026 && br.slips.length === 1 && br.run.net === 700);
ok(api('pay.approve', { id: br.run.id, version: Store.get('hr.payroll_run', br.run.id).version }, acc), 'approve bonus');
ok(api('pay.authorise', { id: br.run.id, version: Store.get('hr.payroll_run', br.run.id).version }, hr), 'authorise bonus');
ok(api('pay.post', { id: br.run.id, version: Store.get('hr.payroll_run', br.run.id).version }, acc), 'post bonus');
const bje = Store.find('fin.journal_line', l => l.journal_entry_id === Store.get('hr.payroll_run', br.run.id).journal_entry_id);
check('posted Dr bonus to employees ₹700', bje.filter(l => l.ledger_id === ledgerOf('ledger.bonus')).reduce((a, l) => a + Number(l.debit || 0), 0) === 700);

// ================= 7. statutory returns for October
let sh = ok(api('stat.home', { period: '2026-10' }, acc), 'stat home');
check('October: PF, ESI, PT and TDS dues with their due dates (PF and ESI by 15 Nov, TDS by 7 Nov)', sh.dues.find(x => x.kind === 'pf').amount > 0 && sh.dues.find(x => x.kind === 'pf').due === '2026-11-15' && sh.dues.find(x => x.kind === 'tds').due === '2026-11-07');
const ecr = ok(api('stat.ecr', { period: '2026-10' }, acc), 'ecr'), anuLine = ecr.text.split('\n').find(l => l.startsWith('100900800702'));
// Anu: gross 17,600; EPF wages 12,000; EE 12 % = 1,440; EPS 8.33 % = 1,000; ER 1,440 − 1,000 = 440; NCP 0
check('ECR: one line per member with a UAN, 11 fields #~#; Anu 17,600 / 12,000 / 1,440 / 1,000 / 440', ecr.count === 3 && anuLine.split('#~#').length === 11 && anuLine === '100900800702#~#ANU#~#17600#~#12000#~#12000#~#12000#~#1440#~#1000#~#440#~#0#~#0');
const esi = ok(api('stat.esi', { period: '2026-10' }, acc), 'esi');
check('ESI file: Anu and Biju (wages within ₹21,000), 31 days', esi.count === 2 && /3100200301,Anu,31,12000,0,/.test(esi.csv));
check('PT register and Form 138 quarter file are made', ok(api('stat.pt', { period: '2026-10' }, acc), 'pt').csv.split('\n')[0].startsWith('State') && /^Month,Employee ID/.test(ok(api('stat.tds', { year: 2026, quarter: 3 }, acc), 'tds').csv));
const stmt = ok(api('stat.statement', { employeeId: E.anu.id, year: 2026 }, acc), 'statement');
check('Anu\'s annual salary and tax statement (for Form 130) is a PDF, with October and the bonus', /^data:application\/pdf/.test(stmt.dataUrl) && stmt.totals.gross === 18300);   // October 17,600 + the bonus 700 paid in November
sh = ok(api('stat.fileSave', { period: '2026-10', kind: 'pf_ecr', filedOn: '2026-11-12', reference: 'TRRN-2611001', amount: 9999 }, acc), 'file');
check('the filing is recorded with its reference', sh.filings.some(f => f.kind === 'pf_ecr' && f.reference === 'TRRN-2611001'));
check('a sales executive cannot make return files', !api('stat.ecr', { period: '2026-10' }, sales).ok && !api('stat.home', { period: '2026-10' }, sales).ok);

// ================= 8. the books still agree
const ic = dtIntegrityCheck_(ctxU);
check('integrity check after the drop: journals balance', ic && (ic.ok !== false), ic);
done();
