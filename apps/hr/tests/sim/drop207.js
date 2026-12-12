// HR app (call 5): cash awards are paid with salary only; the bank way (a draft payment voucher for Accounts) is refused, so Babu's
// ₹1,500 spot award is paid on his November payslip instead, and winners are told by notices (announcements are Workflow's).
// Drop 20.7: awards, campaigns and spot bonuses. HR runs Employee of the Month, November 2026 for Stores (₹2,000 cash, 1 winner);
// Suma puts Anu and Babu forward; the owner picks Anu (Babu not chosen). Suma puts Babu forward for a ₹1,500 spot award paid by bank:
// George approves and a draft payment voucher Dr Staff awards and incentives / Cr bank waits for Accounts. HR gives Anu a gift award,
// George approves. November's payroll pays Anu's ₹2,000 on her payslip (taxable, outside PF wages) and marks it paid; Babu's ₹1,500
// is counted in his year's taxable salary. Anu's wins show on her page; HR leaves the gift off the letter; the experience letter's
// recognition line names Employee of the Month. The seeded letter gains {{RECOGNITION}}; a changed one is left alone.
const { check, signInAs, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const t = hr20('207'), { ok } = t, err = r => (r.errors || []).map(e => e.message).join(' | ');
  t.mods(['PRF']);
  const au = ok(api('users.save', { name: 'Arun Accounts', login: 'arun207@demo.in', roles: ['ACC_MGR'] }, t.dt), 'acc'), acc = signInAs('arun207@demo.in', au.tempPin, '593207');
  let h = ok(api('aw.campaignSave', { name: 'Employee of the Month, November 2026', kind: 'employee_of_month', prize: 'cash', amount: 2000, winners: 1, from: '2026-11-01', to: '2026-11-30', departments: ['D4'], announce: true }, t.hr), 'camp');
  let c = h.campaigns[0];
  check('a draft campaign for Stores, ₹2,000, one winner', c.status === 'draft' && c.amount === 2000 && c.winners === 1);
  check('a storekeeper cannot make campaigns', !api('aw.campaignSave', { name: 'x', kind: 'other', prize: 'gift', from: '2026-11-01', to: '2026-11-02' }, t.T.anu).ok);
  h = ok(api('aw.campaignStatus', { id: c.id, version: c.version, to: 'open' }, t.hr), 'open'); c = h.campaigns[0];
  check('opened: Suma (a manager) is asked to put people forward', Store.find('wf.notification', n => /Nominate for Employee of the Month/.test(n.body || '')).length >= 1);
  ok(api('aw.nominate', { campaignId: c.id, employeeId: t.E.anu.id, citation: 'No count differences all month' }, t.T.sm), 'n1');
  ok(api('aw.nominate', { campaignId: c.id, employeeId: t.E.babu.id, citation: 'Cleared the backlog of receipts' }, t.T.sm), 'n2');
  let r = api('aw.nominate', { campaignId: c.id, employeeId: t.E.babu.id, citation: 'Again please' }, t.T.sm);
  check('nobody is put forward twice for one campaign', !r.ok && /already put forward/.test(err(r)), err(r));
  check('Anu cannot put Babu forward (not her team)', !api('aw.nominate', { employeeId: t.E.babu.id, title: 'Spot', prize: 'gift', citation: 'Helped me a lot' }, t.T.anu).ok);
  h = ok(api('aw.home', {}, t.owner), 'oh'); c = h.campaigns[0];
  const anuNom = c.nominations.find(a => a.employee === 'Anu');
  r = api('aw.pick', { campaignId: c.id, version: c.version, winners: c.nominations.map(a => a.id) }, t.owner);
  check('no more winners than the campaign allows', !r.ok && /At most 1/.test(err(r)), err(r));
  h = ok(api('aw.pick', { campaignId: c.id, version: c.version, winners: [anuNom.id] }, t.owner), 'pick');
  const aw = Store.find('hr.award', a => a.award_campaign_id === c.id);
  check('Anu wins, Babu not chosen; the campaign is decided', aw.find(a => a.employee_id === t.E.anu.id).status === 'approved' && aw.find(a => a.employee_id === t.E.babu.id).status === 'not_chosen' && h.campaigns[0].status === 'decided');
  check('everyone is told who won (notices: announcements are Workflow\'s, call 5)', Store.find('wf.notification', n => /Congratulations/.test(n.body || '')).length >= 1);
  // a spot award: by bank is refused here (call 5), with salary it is taken
  r = api('aw.nominate', { employeeId: t.E.babu.id, title: 'Spot award', prize: 'cash', amount: 1500, payHow: 'bank', citation: 'Stayed late for the audit count' }, t.T.sm);
  check('a cash award paid by bank is refused: in this app it is paid with the salary', !r.ok && /paid with the salary/.test(err(r)) && !Store.find('hr.award', a => a.title === 'Spot award').length, err(r));
  ok(api('aw.nominate', { employeeId: t.E.babu.id, title: 'Spot award', prize: 'cash', amount: 1500, payHow: 'salary', date: '2026-11-20', citation: 'Stayed late for the audit count' }, t.T.sm), 'spot');   // dated in November, so November's pay takes it
  let spot = Store.find('hr.award', a => a.title === 'Spot award')[0];
  check('Suma cannot approve her own nomination', !api('aw.decide', { id: spot.id, version: spot.version, decision: 'approve' }, t.T.sm).ok);
  ok(api('aw.decide', { id: spot.id, version: spot.version, decision: 'approve' }, t.T.gm), 'gm');
  spot = Store.get('hr.award', spot.id);
  const led = Store.find('mdm.ledger', l => l.name === 'Staff awards and incentives')[0];
  check('approved, to be paid with the salary: no voucher', spot.status === 'approved' && !spot.voucher_id && spot.pay_how === 'salary', [spot.status, spot.voucher_id, spot.pay_how]);
  ok(api('aw.nominate', { employeeId: t.E.anu.id, title: 'Safety champion', prize: 'gift', citation: 'Ran the fire drill' }, t.hr), 'gift');
  const gift = Store.find('hr.award', a => a.title === 'Safety champion')[0];
  ok(api('aw.decide', { id: gift.id, version: gift.version, decision: 'approve' }, t.T.gm), 'gift ok');
  // payroll pays Anu's award with November's salary
  const sal = (k, comp) => { const s = ok(api('pay.salarySave', { employeeId: t.E[k].id, from: '2026-04-01', components: comp, reason: 'joining', regime: 'new' }, t.hr), 'sal').salaries[0]; ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, t.owner), 'appr'); };
  sal('anu', { BASIC: 10000, DA: 2000, HRA: 4000 }); sal('babu', { BASIC: 10000, DA: 2000, HRA: 4000 });
  let run = ok(api('pay.calc', { period: '2026-11' }, t.hr), 'calc');
  const slips = Store.find('hr.payslip', s => s.payroll_run_id === run.run.id), data = id => dtPaySealed_(slips.find(s => s.employee_id === id).data, {});
  const da = data(t.E.anu.id), db = data(t.E.babu.id);
  check('Anu\'s payslip: Awards and incentives ₹2,000 in gross and taxable, outside PF wages', da.earnings.some(e => e.code === 'AWARD' && e.amount === 2000) && da.awards.amount === 2000 && da.gross === 18000 && da.wages.outside >= 2000, [da.gross, da.wages, da.awards]);
  check('Babu\'s spot award is on his payslip: ₹1,500 in gross and taxable (call 5: it was paid by bank and counted in his year\'s taxable salary)', db.earnings.some(e => e.code === 'AWARD' && e.amount === 1500) && db.awards.amount === 1500 && !db.awards.bank && db.gross === 17500, [db.gross, db.awards]);
  run = ok(api('pay.approve', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, acc), 'approve');
  run = ok(api('pay.authorise', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, t.hr), 'authorise');
  run = ok(api('pay.post', { id: run.run.id, version: Store.get('hr.payroll_run', run.run.id).version }, acc), 'post');
  const won = Store.find('hr.award', a => a.award_campaign_id === c.id && a.employee_id === t.E.anu.id)[0], je = Store.get('hr.payroll_run', run.run.id).journal_entry_id;
  const spotPaid = Store.get('hr.award', spot.id), awDr = Store.find('fin.journal_line', l => l.journal_entry_id === je && l.ledger_id === led.id).reduce((x, l) => x + Number(l.debit || 0), 0);
  check('posting marks both awards paid, with their payslips; the journal debits Staff awards ₹3,500 (₹2,000 + Babu\'s ₹1,500, call 5)', won.status === 'paid' && !!won.payslip_id && spotPaid.status === 'paid' && !!spotPaid.payslip_id && awDr === 3500, [spotPaid.status, awDr]);
  // records and the letter
  let hist = ok(api('aw.history', { employeeId: t.E.anu.id }, t.T.sm), 'hist');
  check('Suma sees Anu\'s two wins; Babu sees none of hers', hist.rows.length === 2 && ok(api('aw.history', { employeeId: t.E.anu.id }, t.T.babu), 'hb').rows === null);
  hist = ok(api('aw.history', { employeeId: t.E.anu.id }, t.hr), 'hh');
  const g2 = hist.rows.find(a => a.title === 'Safety champion');
  ok(api('aw.letter', { id: g2.id, version: g2.version, on: false }, t.hr), 'off');
  const rec = dtAwRecognition_(Store.get('mdm.employee', t.E.anu.id));
  check('the letter line names Employee of the Month, not the gift HR left off', /Employee of the Month, November 2026 \(November 2026\)/.test(rec) && !/Safety champion/.test(rec), rec);
  const tpl = () => Store.find('mdm.message_template', x => x.code === 'EXPERIENCE_LETTER')[0];
  check('the seeded experience letter has {{RECOGNITION}}', /\{\{RECOGNITION\}\}/.test(tpl().body));
  // HR app: the app starts at hr-1.0 with the new letter, so no install holds the old seeded one (the full system's step 60 is not here)
  Store.apply('mdm.message_template', [], [{ id: tpl().id, row: Object.assign({}, tpl(), { body: 'Our own letter for {{EMPLOYEE_NAME}}' }) }]); Store.forget('mdm.message_template');
  setupAll(); Store.forget('mdm.message_template');
  check('a letter the company changed is left alone', tpl().body === 'Our own letter for {{EMPLOYEE_NAME}}');
  const k = await uikit('207');
  ok(api('user.language', { lang: 'hi' }, t.T.anu), 'hi');
  await k.signIn(t.L.anu, t.PIN.anu); await k.p.evaluate(() => { S.rvTab = 'awards'; }); await k.go('reviews', 2000);
  let txt = await k.text();
  check('Reviews › Awards (Hindi): My awards with Employee of the Month', txt.includes('मेरे पुरस्कार') && txt.includes('Employee of the Month, November 2026'), txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-awards');
  await k.p.evaluate(id => awCert(id), won.id); await k.wait(500); txt = await k.text();
  check('the certificate names Anu, the award and why', txt.includes('Anu') && txt.includes('No count differences all month'), txt.slice(0, 300));
  check('fits a phone (certificate)', await k.fits()); await k.shot('2-certificate');
  done(); process.exit(process.exitCode || 0);
})();
