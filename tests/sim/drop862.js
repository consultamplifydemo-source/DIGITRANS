// Drop 8.6.2: a person moves between group companies kept in this DigiTrans. Ravi (joined A on 10 Mar 2020, wages ₹28,000) is
// transferred to B with his service, 12 days of earned leave, a salary advance and a recovery. A approves his last day (20 Nov);
// B completes the joining from his record in A (same sign-in, identity and bank numbers, service from 2020); A's settlement pays
// the salary to the last day only and books what moves (gratuity ₹1,13,077 = 15 × 28,000 ÷ 26 × 7 owed to B; the advance still
// owed due from B); B takes over the leave, the loans with their instalments and its half of the books. Figures by hand.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'admin@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const acc = addUser(dt, 'Arun Accounts', 'arun@demo.in', ['ACC_MGR']);
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const at = (ymd, hm) => new Date(ymd + 'T' + hm + ':00+05:30');
const clock = (ymd, hm) => { DT_NOW_ = () => at(ymd, hm || '10:00'); };
const A = Store.all('mdm.company')[0];
const across = fn => Store.acrossCompanies(fn);
const me = t => ok(api('me', {}, t), 'me');
clock('2026-10-01');

// ================= 0. the group: company B added; its own HR, Accounts and owner
const B = Store.get('mdm.company', ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, sup), 'add').id);
ok(api('company.switch', { id: B.id }, dt), 'dt to B');
const mk = (name, login, roles) => { const r = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, r.tempPin, '583920'); };
const hrB = mk('Bina HR', 'bina@spices.in', ['HR_MGR']), accB = mk('Babu Accounts', 'babu@spices.in', ['ACC_MGR']), ownerB = mk('Bose Owner', 'bose@spices.in', ['OWNER']);
ok(api('company.switch', { id: A.id }, dt), 'dt to A');
check('dictionary dd-1.28: a transfer kind with what moves, the employee\'s record before and service from',
  Number(DT.DD_VERSION) >= 1.28 && ['to_company_id', 'carry_service', 'carry_leave', 'carry_loans', 'carried', 'joined_employee_id', 'taken_over_at'].every(c => Config.table('hr.separation').cols.some(x => x.n === c)) &&
  ['previous_employee_id', 'service_from'].every(c => Config.table('mdm.employee').cols.some(x => x.n === c)));
check('ledgers for amounts due from and to group companies and for gratuity taken over, in both companies (the top-up)', ['ledger.group_receivable', 'ledger.group_payable', 'ledger.gratuity_provision'].every(k => Config.setting(A.id, k, '') && Config.setting(B.id, k, '') && Config.setting(A.id, k) !== Config.setting(B.id, k)));
check('the transfer letter template is there', across(() => Store.find('mdm.message_template', t => t.code === 'TRANSFER_LETTER')).length >= 1);

// ================= 1. people in A
const site = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'site').rows.find(s => s.name === 'Head office').id;
const D = {}, des = (k, b, who) => { D[k] = ok(api('designations.save', b, who), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', role: roleId('GM') }, dt);
des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm }, hr);
const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
pos('gm', { designationId: D.gm, headcount: 1, siteId: site }); pos('oa', { designationId: D.oa, headcount: 4, siteId: site });
const T = {}, E = {};
const hire = (k, b) => { const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true, positionId: P.oa, att: { mode: 'not_tracked' } }, b), hr), 'emp ' + k); E[k] = res.employee; T[k] = signInAs(res.secrets.login, res.secrets.pin, '61' + String(1000 + Object.keys(T).length)); };
hire('gm', { first: 'George', positionId: P.gm, phone: '9847300002', joined: '2024-06-01' });
hire('ravi', { first: 'Ravi', phone: '9847300003', joined: '2020-03-10', uan: '100900800701', pan: 'ABCPR1234K', bank: '50100200301', ifsc: 'HDFC0001234' });
const sal = (k, components) => { const s = ok(api('pay.salarySave', { employeeId: E[k].id, from: '2026-04-01', components, reason: 'joining', regime: 'new' }, hr), 'salary ' + k).salaries[0]; ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, owner), 'approve ' + k); };
sal('gm', { BASIC: 100000, HRA: 40000, SPECIAL: 110000 });
sal('ravi', { BASIC: 20000, DA: 5000, HRA: 8000, CONV: 1600, SPECIAL: 3000 });   // wages 28,000
ok(api('employees.verifyBank', { id: E.ravi.id, version: Store.get('mdm.employee', E.ravi.id).version }, owner), 'bank checked');
// an advance of ₹6,000 in 3 (Oct, Nov, Dec) and a recovery of ₹6,000 in 6 (Nov–Apr)
ok(api('loan.ask', { kind: 'salary_advance', purpose: 'Onam festival', amount: 6000, instalments: 3 }, T.ravi), 'ask');
let acct = Store.find('hr.employee_account', a => a.employee_id === E.ravi.id)[0];
for (const who of [T.gm, hr, owner]) { acct = Store.get('hr.employee_account', acct.id); ok(api('loan.decide', { id: acct.id, version: acct.version, decision: 'approve' }, who), 'decide'); }
acct = Store.get('hr.employee_account', acct.id);
clock('2026-09-21');
ok(api('loan.pay', { id: acct.id, version: acct.version, bankId: ok(api('pay.banks', {}, acc), 'banks')[0].id, date: '2026-09-21', ref: 'NEFT-778' }, acc), 'pay out');
ok(api('loan.recover', { employeeId: E.ravi.id, purpose: 'Uniform', amount: 6000, instalments: 6, firstPeriod: '2026-11' }, hr), 'recovery');
ok(api('leave.adjust', { employeeId: E.ravi.id, typeId: Store.find('mdm.leave_type', t => t.code === 'EL')[0].id, kind: 'opening', days: 12, year: 2026, note: 'From the old register' }, hr), 'el');
clock('2026-11-02');
let run = ok(api('pay.calc', { period: '2026-10' }, hr), 'calc oct');
for (const [a, who] of [['pay.approve', acc], ['pay.authorise', hr], ['pay.post', acc]]) run = ok(api(a, { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, who), a);
check('October posted in A: the advance\'s first ₹2,000 taken', run.run.status === 'posted' && Store.find('hr.recovery_instalment', i => i.employee_account_id === acct.id && i.status === 'deducted').length === 1);

// ================= 2. A raises and approves the transfer
clock('2026-11-05');
let H = ok(api('exit.home', {}, hr), 'home');
check('the separation form offers Transfer, with the other group companies', H.kinds.includes('transfer') && H.companies.length === 1 && H.companies[0].id === B.id);
let r = api('exit.raise', { employeeId: E.ravi.id, kind: 'transfer', lastDay: '2026-11-20', reason: 'growth' }, hr);
check('a transfer needs the group company', !r.ok && /toCompanyId/.test(err(r)), err(r));
r = api('exit.raise', { employeeId: E.ravi.id, kind: 'transfer', toCompanyId: A.id, lastDay: '2026-11-20', reason: 'growth' }, hr);
check('not to the company he is in', !r.ok && /toCompanyId/.test(err(r)));
r = api('exit.raise', { employeeId: E.ravi.id, kind: 'transfer', toCompanyId: B.id, reason: 'growth' }, hr);
check('a transfer needs the last working day here', !r.ok && /lastDay/.test(err(r)));
H = ok(api('exit.raise', { employeeId: E.ravi.id, kind: 'transfer', toCompanyId: B.id, lastDay: '2026-11-20', reason: 'growth', note: 'Moves to the spices unit' }, hr), 'raise');
const sep = H.rows.find(s => s.kind === 'transfer'), sepId = sep.id;
check('raised: to Kerala Spices, service, leave and loans move (all ticked by default), no notice', sep.transfer.to === 'Kerala Spices' && sep.transfer.carryService && sep.transfer.carryLeave && sep.transfer.carryLoans && sep.noticeDays === 0);
let g = ok(api('exit.decide', { id: sepId, version: Store.get('hr.separation', sepId).version, decision: 'approve', lastDay: '2026-11-20' }, owner), 'approve');
const raviA = () => Store.get('mdm.employee', E.ravi.id);
check('approved: no notice short; Ravi on notice in A with exit kind transferred; his earned leave kept (not given up)',
  g.sep.status === 'approved' && g.sep.shortfall === 0 && raviA().status === 'on_notice' && raviA().exit_kind === 'transferred' && dtLeaveBalance_(raviA(), Store.find('mdm.leave_type', t => t.code === 'EL')[0], 2026).balance >= 12);
check('clearance: the loans move (cleared), the sign-in carries on (cleared)', g.clearance.filter(c => c.source === 'loan').every(c => c.status === 'cleared' && /moves to Kerala Spices/.test(c.item)) && g.clearance.find(c => c.source === 'access').status === 'cleared');
const binaId = Store.find('mdm.user', u => u.login === 'bina@spices.in')[0].id;
check('B\'s HR is told, as a notice of B', across(() => Store.find('wf.notification', n => n.recipient_id === binaId && n.company_id === B.id && /Ravi joins from/.test(n.body))).length === 1);
const L = ok(api('exit.letter', { id: sepId, kind: 'transfer' }, hr), 'letter');
check('the transfer letter is made once approved', /transfer letter\.pdf$/.test(L.name) && /^data:application\/pdf/.test(L.dataUrl));

// ================= 3. B completes the joining before the day
clock('2026-11-18');
const desB = ok(api('designations.save', { title: 'Spice Grader', dept: 'D5', level: 'L4' }, hrB), 'desB').rows.find(x => x.title === 'Spice Grader').id;
const posB = ok(api('positions.save', { designationId: desB, headcount: 2 }, ownerB), 'posB').saved.id;
let inc = ok(api('transfers.incoming', {}, hrB), 'inc');
check('B lists Ravi joining from A on 21 Nov', inc.rows.length === 1 && inc.rows[0].employee === 'Ravi' && inc.rows[0].joinsOn === '2026-11-21' && inc.rows[0].from === A.trade_name);
check('A\'s HR has nothing incoming', ok(api('transfers.incoming', {}, hr), 'incA').rows.length === 0);
const pf = ok(api('transfers.prefill', { id: sepId }, hrB), 'prefill').prefill;
check('the form is filled from his record in A; identity numbers stay masked', pf.first === 'Ravi' && pf.joined === '2026-11-21' && pf.uan === '100900800701' && /234K$/.test(pf.pan) && !/ABCPR/.test(pf.pan));
r = api('employees.save', Object.assign({}, pf, { transferFrom: sepId, positionId: posB, joined: '2026-11-20', att: { mode: 'not_tracked' } }), hrB);
check('the joining day must be after his last day in A', !r.ok && /join_date/.test(err(r)), err(r));
const jn = ok(api('employees.save', Object.assign({}, pf, { transferFrom: sepId, positionId: posB, att: { mode: 'not_tracked' } }), hrB), 'join').employee;
const raviB = () => across(() => Store.get('mdm.employee', jn.id));
check('his record in B: its own employee ID, joined 21 Nov, linked to A\'s, service from 10 Mar 2020',
  raviB().company_id === B.id && raviB().employee_code !== raviA().employee_code && dtYmd_(raviB().join_date) === '2026-11-21' && raviB().previous_employee_id === E.ravi.id && dtYmd_(raviB().service_from) === '2020-03-10');
check('the same PAN, bank account (still checked) and UAN', raviB().pan === raviA().pan && raviB().bank_account_no === raviA().bank_account_no && raviB().bank_verified_by === raviA().bank_verified_by && raviB().uan === '100900800701');
const raviUser = () => Store.find('mdm.user', u => u.login === '+919847300003' || u.login === '9847300003' || u.employee_id === jn.id)[0];
check('the same sign-in now points to his record in B, with B\'s Employee role', raviUser().employee_id === jn.id && across(() => Store.find('mdm.user_role', x => x.user_id === raviUser().id && x.company_id === B.id)).length >= 1);
check('until his last day he works in both; in A he still sees his record there', me(T.ravi).companies.length === 2 && ok(api('exit.mine', {}, T.ravi), 'mine').sep && ok(api('exit.mine', {}, T.ravi), 'mine2').sep.sep.id === sepId);
r = api('transfers.takeOver', { id: sepId }, hrB);
check('B cannot take over before A posts the settlement', !r.ok && /not posted/.test(err(r)));
check('joining twice is refused', !api('employees.save', Object.assign({}, pf, { transferFrom: sepId, positionId: posB }), hrB).ok);

// ================= 4. the last day passes: roles in A end, the sign-in carries on in B
clock('2026-11-21');
dtHrNightly_(Jobs.sysUser(A.id));
check('Ravi\'s record in A exited; his sign-in is not disabled; he now works only in B', raviA().status === 'exited' && raviUser().status === 'active' && me(T.ravi).companies.length === 0 && me(T.ravi).companyId === B.id);
const t2 = ok(api('auth.signIn', { login: '9847300003', secret: '611001' }), 'sign in').token;
check('he signs in to B', me(t2).companyId === B.id && me(t2).company === 'Kerala Spices');

// ================= 5. A's settlement: salary to the last day; nothing paid or recovered for what moves
let st = ok(api('exit.settle', { id: sepId }, hr), 'settle');
const ffId = st.run.id, d = ok(api('pay.slip', { id: st.slips[0].id }, hr), 'slip').data;
const earn = c => (d.earnings.find(x => x.code === c) || {}).amount || 0, ded = c => d.deductions.filter(x => x.code === c).reduce((a, x) => a + x.amount, 0);
check('salary 1–20 Nov paid: ₹25,066 (20 of 30 days)', d.earnings.filter(x => !x.extra).reduce((a, x) => a + x.amount, 0) === 25066);
check('no leave encashed and no gratuity paid: they move', !earn('LEAVE_ENC') && !earn('GRATUITY') && d.ff.leaveCarried.some(l => l.code === 'EL' && l.days === 12));
check('gratuity earned in A to move: 15 × 28,000 ÷ 26 × 7 = ₹1,13,077', d.ff.gratuityCarried.amount === 113077 && d.ff.gratuityCarried.years === 7);
check('November\'s instalments taken (advance ₹2,000, recovery ₹1,000); nothing more recovered', ded('LOAN') === 3000 && !ded('PAYOFF'));
check('what moves: advance ₹2,000 still owed, recovery ₹5,000', d.ff.loansCarried.length === 2 && d.ff.loansCarried.some(l => l.kind === 'salary_advance' && l.amount === 2000) && d.ff.loansCarried.some(l => l.kind === 'recovery' && l.amount === 5000));
for (const [a, who] of [['pay.approve', acc], ['pay.authorise', hr], ['pay.post', acc]]) ok(api(a, { id: ffId, version: Store.get('hr.payroll_run', ffId).version }, who), a);
const jA = across(() => Store.find('fin.journal_entry', j => j.source_table === 'hr.separation.transfer_out' && j.source_id === sepId))[0];
const linesOf = j => across(() => Store.find('fin.journal_line', l => l.journal_entry_id === j.id));
const on = (lines, co, k, side) => lines.filter(l => l.ledger_id === Config.setting(co, k)).reduce((a, l) => a + Number(l[side] || 0), 0);
let jl = linesOf(jA);
check('A books its half: Dr gratuity ₹1,13,077 / Cr due to group companies; Dr due from group companies ₹2,000 / Cr loans to employees (the recovery has no money in the books)',
  jA.company_id === A.id && on(jl, A.id, 'ledger.gratuity', 'debit') === 113077 && on(jl, A.id, 'ledger.group_payable', 'credit') === 113077 && on(jl, A.id, 'ledger.group_receivable', 'debit') === 2000 && on(jl, A.id, 'ledger.employee_advances', 'credit') === 2000);
check('A\'s leave ledger: 12 days moved out; its accounts marked transferred, their later instalments skipped',
  Store.find('hr.leave_ledger', l => l.employee_id === E.ravi.id && l.kind === 'transfer_out' && Number(l.days) === -12).length === 1 &&
  Store.find('hr.employee_account', a => a.employee_id === E.ravi.id).every(a => a.status === 'transferred') && Store.find('hr.recovery_instalment', i => i.employee_id === E.ravi.id && i.status === 'scheduled').length === 0);
const carried = JSON.parse(Store.get('hr.separation', sepId).carried);
check('the separation keeps what moved', carried.gratuity.amount === 113077 && carried.leave[0].days === 12 && carried.loans.length === 2);
check('B\'s HR is told the settlement is posted', across(() => Store.find('wf.notification', n => n.recipient_id === binaId && n.company_id === B.id && /settlement there is posted/.test(n.body))).length === 1);

// ================= 6. B takes over
inc = ok(api('transfers.incoming', {}, hrB), 'inc2');
check('B sees it joined, settled, waiting to take over', inc.rows.length === 1 && inc.rows[0].joinedId === jn.id && inc.rows[0].settled && !inc.rows[0].takenOver);
ok(api('transfers.takeOver', { id: sepId }, hrB), 'take over');
const elB = across(() => Store.find('mdm.leave_type', t => t.code === 'EL' && t.company_id === B.id))[0];
check('12 days of earned leave arrive in B', across(() => Store.find('hr.leave_ledger', l => l.employee_id === jn.id && l.kind === 'transfer_in' && Number(l.days) === 12 && l.leave_type_id === elB.id)).length === 1);
const acctsB = across(() => Store.find('hr.employee_account', a => a.employee_id === jn.id));
const instB = id => across(() => Store.find('hr.recovery_instalment', i => i.employee_account_id === id)).sort((a, b) => a.period < b.period ? -1 : 1);
const advB = acctsB.find(a => a.kind === 'salary_advance'), recB = acctsB.find(a => a.kind === 'recovery');
check('B\'s accounts: the advance ₹2,000 (one instalment, November) and the recovery ₹5,000 (five of ₹1,000 from November)',
  Number(advB.sanctioned) === 2000 && instB(advB.id).map(i => i.period + ':' + i.amount).join() === '2026-11:2000' && Number(recB.sanctioned) === 5000 && instB(recB.id).length === 5 && instB(recB.id)[0].period === '2026-11' && advB.status === 'running');
const jB = across(() => Store.find('fin.journal_entry', j => j.source_table === 'hr.separation.transfer_in' && j.source_id === sepId))[0];
jl = linesOf(jB);
check('B books its half: Dr loans to employees ₹2,000 / Cr due to group companies; Dr due from group companies ₹1,13,077 / Cr gratuity payable',
  jB.company_id === B.id && on(jl, B.id, 'ledger.employee_advances', 'debit') === 2000 && on(jl, B.id, 'ledger.group_payable', 'credit') === 2000 && on(jl, B.id, 'ledger.group_receivable', 'debit') === 113077 && on(jl, B.id, 'ledger.gratuity_provision', 'credit') === 113077);
check('taking over twice is refused; nothing left incoming', !api('transfers.takeOver', { id: sepId }, hrB).ok && ok(api('transfers.incoming', {}, hrB), 'inc3').rows.length === 0);
check('when he leaves B, the gratuity taken over is paid from the provision first, and his service counts from 2020',
  across(() => { Store.scope(B.id); const v = dtTrGratuityProvision_(raviB()); Store.scope(null); return v; }) === 113077 && dtExitService_(dtYmd_(raviB().service_from), '2027-03-31').years === 7);
check('his leave balance in B is 12 days', (() => { Store.scope(B.id); try { return dtLeaveBalance_(raviB(), elB, 2026).balance === 12; } finally { Store.scope(null); } })());

// ================= 7. the books hold in both companies
clock('2026-11-22');
jobNightly();
const res = j => (Store.find('cfg.job_state', x => x.job === j)[0] || {}).last_result || '';
check('the integrity check passes in both companies', /^ok: \{"issues":0/.test(res('integrity')) && /^ok: \{"issues":0/.test(res('integrity@' + B.id.slice(0, 8))), [res('integrity'), res('integrity@' + B.id.slice(0, 8))]);
const gBal = (co, k) => across(() => Store.find('fin.journal_line', l => l.ledger_id === Config.setting(co, k))).reduce((a, l) => a + Number(l.debit || 0) - Number(l.credit || 0), 0);
check('A owes B ₹1,11,077 net (gratuity ₹1,13,077 less the advance ₹2,000); B is owed the same', gBal(A.id, 'ledger.group_payable') + gBal(A.id, 'ledger.group_receivable') === -111077 && gBal(B.id, 'ledger.group_payable') + gBal(B.id, 'ledger.group_receivable') === 111077);
done();
