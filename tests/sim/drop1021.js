// Drop 10.2.1: employees' expense claims. Figures worked by hand:
// Anu (office assistant, reports to George the GM) claims a client visit: bus ₹350 (bill attached), own scooter 42 km × ₹5 = ₹210,
// lunch ₹180 (no bill needed up to ₹200) = ₹740. Accounts sends it back (lunch was ₹150); sent again = ₹710. George approves, Accounts
// allows ₹300 for the bus (the ticket shows ₹300): ₹660 = Dr Travelling 510 + Staff welfare 150 / Cr Expense claims payable 660.
// Repaid with October's salary: net pay ₹15,903 + ₹660 = ₹16,563, gross unchanged. A second claim (phone ₹199) is repaid by bank.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || (r.error && r.error.message) || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const hr = addUser(dt, 'Hema HR', 'hema@demo.in', ['HR_MGR']);
const acc = addUser(dt, 'Arun Accounts', 'arun@demo.in', ['ACC_MGR']);
const sales = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
const co = Store.all('mdm.company')[0].id;
const ledC = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];
const bal = code => Math.round(Store.find('fin.journal_line', l => l.ledger_id === ledC(code).id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0) * 100) / 100;
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
const pdf = name => ({ dataUrl: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 ' + name).toString('base64'), name: name + '.pdf' });
const tiles = tok => ok(api('me', {}, tok), 'me').tiles.map(x => x.a);
let r;

// ================= 0. set-up
check('dictionary dd-1.40: expense claims and their lines', Number(DT.DD_VERSION) >= 1.40 && !!Config.table('fin.expense_claim') && !!Config.table('fin.expense_claim_line'));
check('seeded: Expense claims payable 2470 and the ledgers claims go to; ECL series; the claim settings',
  !!ledC('2470') && Config.setting(co, 'ledger.claims_payable', '') === ledC('2470').id && ['5500', '5510', '5520', '5530'].every(c => !!ledC(c)) &&
  Store.find('mdm.number_series', n => n.document_type === 'expense_claim').length === 1 &&
  Config.setting(co, 'claim.route', '') === 'line_accounts' && Config.setting(co, 'claim.km_rate', '') === '5' && Config.setting(co, 'claim.bill_above', '') === '200');
const D = {}, des = (k, b) => { D[k] = ok(api('designations.save', b, b.role && (Store.get('mdm.role', b.role) || {}).authority_level <= 'L2' ? dt : hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id; };
des('md', { title: 'Managing Director', dept: 'D1', level: 'L1', role: roleId('OWNER') });
des('gm', { title: 'General Manager', dept: 'D1', level: 'L2', reportsTo: D.md, role: roleId('GM') });
des('oa', { title: 'Office Assistant', dept: 'D1', level: 'L4', reportsTo: D.gm });
const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'ho').rows.find(s => s.name === 'Head office').id;
const P = {}, pos = (k, b) => { P[k] = ok(api('positions.save', b, owner), 'pos').saved.id; };
pos('md', { designationId: D.md, headcount: 1, siteId: ho }); pos('gm', { designationId: D.gm, headcount: 1, siteId: ho }); pos('oa', { designationId: D.oa, headcount: 2, siteId: ho });
const T = {}, E = {};
const hire = (k, b) => { const res = ok(api('employees.save', Object.assign({ type: 'permanent', joined: '2026-04-01', giveAccess: true }, b), hr), 'emp ' + k); E[k] = res.employee; T[k] = signInAs(res.secrets.login, res.secrets.pin, String(600000 + Object.keys(T).length * 1111 + 7)); };
hire('gm', { first: 'George', positionId: P.gm, phone: '9847300002', joined: '2024-06-01', bank: '50100200300', ifsc: 'HDFC0001234' });
hire('anu', { first: 'Anu', positionId: P.oa, phone: '9847300004', uan: '100900800701', esic: '3100200301', att: { mode: 'not_tracked' } });
const anuU = Store.find('mdm.user', u => u.employee_id === E.anu.id)[0], gmU = Store.find('mdm.user', u => u.employee_id === E.gm.id)[0], accU = Store.find('mdm.user', u => u.login === 'arun@demo.in')[0];
const ownerU = Store.find('mdm.user', u => u.login === 'omana@demo.in')[0];
check('tiles: Anu and Accounts have Expense claims; a sales executive with no employee record has not', tiles(T.anu).includes('exp_claims') && tiles(acc).includes('exp_claims') && !tiles(sales).includes('exp_claims'), [tiles(T.anu), tiles(sales)]);

// ================= 1. Anu claims
const lines = () => [
  { expense_date: day(-3), kind: 'travel', description: 'Bus Kochi–Thrissur and back', amount: 350, files: [pdf('bus ticket')] },
  { expense_date: day(-3), kind: 'own_vehicle', description: 'Scooter to the bus stand and the client', km: 42 },
  { expense_date: day(-3), kind: 'food', description: 'Lunch', amount: 180 }];
r = api('expclaims.save', { purpose: 'Client visit, Thrissur', lines: lines() }, sales);
check('only employees can claim', !r.ok && /employees/.test(err(r)), err(r));
r = api('expclaims.save', { purpose: 'Client visit, Thrissur', lines: [Object.assign(lines()[2], { amount: 500 })] }, T.anu);
check('above ₹200 a bill is needed', !r.ok && /Attach the bill/.test(err(r)), err(r));
r = api('expclaims.save', { purpose: 'x', lines: [Object.assign(lines()[2], { expense_date: day(-70) })] }, T.anu);
check('spent more than 60 days ago: refused', !r.ok && /60 days/.test(err(r)), err(r));
r = api('expclaims.save', { purpose: 'x', lines: [Object.assign(lines()[2], { expense_date: day(2) })] }, T.anu);
check('a date to come: refused', !r.ok && /Not a date to come/.test(err(r)), err(r));
r = api('expclaims.save', { purpose: 'x', lines: [{ expense_date: day(-1), kind: 'own_vehicle', description: 'Scooter' }] }, T.anu);
check('own vehicle needs the km', !r.ok && /km/.test(err(r)), err(r));
let c = ok(api('expclaims.save', { purpose: 'Client visit, Thrissur', lines: lines() }, T.anu), 'claim');
check('sent: ECL/… ₹740 (350 + 42 km × ₹5 = 210 + 180), waiting for the line manager George', /^ECL\//.test(c.no) && c.claimed === 740 && c.lines[1].amount === 210 && c.status === 'pending' && c.stage === 'line' &&
  Store.get('fin.expense_claim', c.id).approver_ids === gmU.id, c);
check('the bill is filed in Drive and the lines go to their ledgers', c.lines[0].files.length === 1 && Store.get('fin.expense_claim_line', c.lines[0].id).ledger_id === ledC('5500').id && Store.get('fin.expense_claim_line', c.lines[2].id).ledger_id === ledC('5510').id);
check('George is told', Store.find('wf.notification', n => n.recipient_id === gmU.id && /claims ₹740/.test(n.body)).length === 1);
r = api('expclaims.decide', { id: c.id, version: c.version, decision: 'approve' }, T.anu);
check('Anu cannot decide her own claim', !r.ok);
r = api('expclaims.get', { id: c.id }, sales);
check('a sales executive cannot open it', !r.ok);

// ================= 2. George approves; Accounts sends it back
c = ok(api('expclaims.decide', { id: c.id, version: c.version, decision: 'approve' }, T.gm), 'gm approves');
const ap = String(Store.get('fin.expense_claim', c.id).approver_ids).split(',');
check('now with Accounts (the Accounts Manager; not the owner)', c.stage === 'accounts' && ap.includes(accU.id) && !ap.includes(ownerU.id) && !ap.includes(gmU.id), ap);
r = api('expclaims.decide', { id: c.id, version: c.version, decision: 'return' }, acc);
check('sending back needs a reason', !r.ok && /Say why/.test(err(r)));
c = ok(api('expclaims.decide', { id: c.id, version: c.version, decision: 'return', note: 'The lunch bill says ₹150' }, acc), 'return');
check('sent back to Anu, who is told', c.status === 'returned' && Store.find('wf.notification', n => n.recipient_id === anuU.id && /sent back/.test(n.body)).length === 1);
c = ok(api('expclaims.get', { id: c.id }, T.anu), 'get');
check('Anu can change it', c.canEdit && c.canWithdraw);
const again = lines(); again[0] = { expense_date: day(-3), kind: 'travel', description: 'Bus Kochi–Thrissur and back', amount: 350, keep: [c.lines[0].files[0].fileId] }; again[2].amount = 150;
c = ok(api('expclaims.save', { id: c.id, version: c.version, purpose: 'Client visit, Thrissur', lines: again }, T.anu), 'again');
check('sent again: ₹710, the same number, the bill kept, back with George', c.claimed === 710 && c.stage === 'line' && c.lines[0].files.length === 1 && c.history.some(h => h.decision === 'resubmitted'));
c = ok(api('expclaims.decide', { id: c.id, version: c.version, decision: 'approve' }, T.gm), 'gm again');

// ================= 3. Accounts allows ₹300 for the bus
const bus = c.lines[0], cl = x => c.lines.map(l => Object.assign({ id: l.id, approved: l.amount, ledger_id: l.ledgerId }, l.id === bus.id ? x : {}));
c = ok(api('expclaims.get', { id: c.id }, acc), 'acc get');
check('Accounts sees the lines with ledgers to pick from', c.accountsStage && c.ledgers.some(l => l.code === '5500'));
r = api('expclaims.decide', { id: c.id, version: c.version, decision: 'approve', lines: cl({ approved: 400 }) }, acc);
check('more than claimed is refused', !r.ok && /claimed/.test(err(r)), err(r));
r = api('expclaims.decide', { id: c.id, version: c.version, decision: 'approve', lines: cl({ approved: 300 }) }, acc);
check('less needs a reason', !r.ok && /why less/.test(err(r)), err(r));
r = api('expclaims.decide', { id: c.id, version: c.version, decision: 'approve', lines: cl({ approved: 300, reason: 'The ticket shows ₹300', ledger_id: ledC('2470').id }) }, acc);
check('a control ledger cannot take it', !r.ok && /ledger/.test(err(r)), err(r));
c = ok(api('expclaims.decide', { id: c.id, version: c.version, decision: 'approve', lines: cl({ approved: 300, reason: 'The ticket shows ₹300' }) }, acc), 'approve');
check('approved ₹660; Anu and the payers are told', c.status === 'approved' && c.approved === 660 && Store.find('wf.notification', n => n.recipient_id === anuU.id && /approved: ₹660 of ₹710/.test(n.body)).length === 1);
check('posted: Dr Travelling 510, Staff welfare 150 / Cr Expense claims payable 660 with Anu', bal('5500') === 510 && bal('5510') === 150 && bal('2470') === -660 &&
  Store.find('fin.journal_line', l => l.ledger_id === ledC('2470').id)[0].employee_id === E.anu.id);
const f = ok(api('expclaims.file', { id: c.id, fileId: bus.files[0].fileId }, acc), 'file');
check('the bill opens for Accounts (logged)', /^data:application\/pdf;base64,/.test(f.dataUrl) && Store.find('wf.audit_log', a => a.record_id === c.id && /Bill opened/.test(a.summary || a.note || JSON.stringify(a))).length >= 1);

// ================= 4. a second claim, repaid by bank; a third withdrawn
let c2 = ok(api('expclaims.save', { purpose: 'Calls to the client', lines: [{ expense_date: day(-1), kind: 'phone', description: 'Recharge', amount: 199 }] }, T.anu), 'c2');
c2 = ok(api('expclaims.decide', { id: c2.id, version: c2.version, decision: 'approve' }, T.gm), 'c2 gm');
c2 = ok(api('expclaims.decide', { id: c2.id, version: c2.version, decision: 'approve' }, acc), 'c2 acc');
check('the phone claim goes to Telephone and internet', bal('5520') === 199);
let c3 = ok(api('expclaims.save', { purpose: 'Mistake', lines: [{ expense_date: day(-1), kind: 'other', description: 'x', amount: 50 }] }, T.anu), 'c3');
ok(api('expclaims.withdraw', { id: c3.id, version: c3.version }, T.anu), 'withdraw');
check('withdrawn', Store.get('fin.expense_claim', c3.id).status === 'withdrawn' && !Store.get('fin.expense_claim', c3.id).approver_ids);
let L = ok(api('expclaims.list', {}, acc), 'list');
check('Accounts sees two to repay', L.toPay.length === 2 && L.can.pay && L.banks.length >= 1);
r = api('expclaims.pay', { ids: [c2.id], how: 'bank' }, T.anu);
check('Anu cannot repay claims', !r.ok);
r = api('expclaims.pay', { ids: [c2.id], how: 'bank', bankId: L.banks[0].id, date: day(0) }, acc);
check('by bank needs the reference', !r.ok && /reference/.test(err(r)));
ok(api('expclaims.pay', { ids: [c2.id], how: 'bank', bankId: L.banks[0].id, date: day(0), ref: 'NEFT-881' }, acc), 'bank');
check('paid by bank: Dr Expense claims payable 199 / Cr bank', Store.get('fin.expense_claim', c2.id).status === 'paid' && bal('2470') === -660 &&
  Store.find('fin.journal_line', l => l.journal_entry_id === Store.get('fin.expense_claim', c2.id).paid_journal_id && Number(l.credit) === 199).length === 1);
ok(api('expclaims.pay', { ids: [c.id], how: 'salary' }, acc), 'salary');
check('the first is to be repaid with the salary; Anu is told', Store.get('fin.expense_claim', c.id).status === 'with_salary' && Store.find('wf.notification', n => n.recipient_id === anuU.id && /next salary/.test(n.body)).length === 1);

// ================= 5. payroll repays it outside the pay
const sal = (k, components) => { const s = ok(api('pay.salarySave', { employeeId: E[k].id, from: '2026-04-01', components, reason: 'joining', regime: 'new' }, hr), 'salary').salaries[0]; ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, owner), 'approve'); };
sal('anu', { BASIC: 10000, DA: 2000, HRA: 4000, CONV: 1600 });
sal('gm', { BASIC: 100000, HRA: 40000, SPECIAL: 110000 });
let run = ok(api('pay.calc', { period: '2026-10' }, hr), 'calc');
const slipOf = k => Store.find('hr.payslip', s => s.payroll_run_id === run.run.id && s.employee_id === E[k].id)[0];
let d = dtPaySealed_(slipOf('anu').data, {});
check('Anu\'s slip: gross ₹17,600 as before, deductions as before, net ₹15,903 + ₹660 = ₹16,563', d.gross === 17600 && d.claims.amount === 660 && d.net === 16563 && d.net - d.claims.amount === d.gross - d.totalDeductions, [d.gross, d.totalDeductions, d.net]);
run = ok(api('pay.approve', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, acc), 'approve run');
run = ok(api('pay.authorise', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, hr), 'authorise');
run = ok(api('pay.post', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, acc), 'post');
check('posted: Expense claims payable cleared (nil), the claim paid with the payslip', bal('2470') === 0 && Store.get('fin.expense_claim', c.id).status === 'paid' && Store.get('fin.expense_claim', c.id).payslip_id === slipOf('anu').id);
const html = dtPayslipHtml_({ data: d, company: 'Demo', name: 'October 2026' });
check('the printed payslip shows the claim apart from the pay', /Expense claims repaid — not part of your pay/.test(html) && html.includes(c.no));
const mine = ok(api('expclaims.list', {}, T.anu), 'mine');
check('Anu\'s list: paid, paid, withdrawn', mine.mine.map(x => x.status).sort().join(',') === 'paid,paid,withdrawn');

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
