// Drop 20.5: workforce plan and the department page. Stores (D4): Stores Head 1 (Suma), Store Keeper 2 (Anu, Babu) in 3 places, so
// 1 vacant; Babu's fixed term ends in 2 months (leaving this year); a storekeeper who left 3 months ago makes attrition 1 ÷ 3.5 = 28.6 %.
// Suma plans 4 Store Keepers from October (month 7) at ₹15,000 a month: hires needed = 4 − 2 + 1 leaving + round(28.6 % × 1) 0 = 3;
// the year's cost 4 × 15,000 × 6 = ₹3,60,000. A change without a reason is refused. Suma sends it; Anu cannot see it; George sends it
// back, Suma sends it again, George approves.
const { check, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const t = hr20('205'), { ok } = t, err = r => (r.errors || []).map(e => e.message).join(' | ');
  t.mods(['WFP']);
  const babu = Store.get('mdm.employee', t.E.babu.id), today = dtDay_();
  Store.apply('mdm.employee', [], [{ id: babu.id, row: Object.assign({}, babu, { fixed_term_end_date: dtAddDays_(today, 60) }) }]);
  Tx._raw('mdm.employee', [{ id: Utilities.getUuid(), company_id: Store.all('mdm.company')[0].id, first_name: 'Left', display_name: 'Left', employee_code: 'E-LEFT', status: 'exited', exit_date: dtAddDays_(today, -90), position_id: t.P.sk }]); Store.forget('mdm.employee');
  check('Anu (no department to head) cannot open it', !api('wf.home', {}, t.T.anu).ok);
  let h = ok(api('wf.home', {}, t.T.sm), 'h');
  const sk = h.rows.find(r => r.title === 'Store Keeper');
  check('Suma sees Stores: 3 people, 1 vacant, 1 leaving, 1 left in 12 months (28.6 %)', h.dept === 'D4' && h.page.people === 3 && h.page.vacant === 1 && h.page.leaving === 1 && h.page.leftYear === 1 && h.page.attrition === 28.6, h.page);
  check('Store Keeper: now 2, vacant 1, leaving 1, planned by default 3', sk.now === 2 && sk.vacant === 1 && sk.leaving === 1 && sk.planned === 3, sk);
  const lines = h.rows.map(r => ({ designationId: r.designationId, planned: r.title === 'Store Keeper' ? 4 : r.now, fromMonth: r.title === 'Store Keeper' ? 7 : 1, monthlyCost: r.title === 'Store Keeper' ? 15000 : '', reason: '' }));
  let r = api('wf.save', { dept: h.dept, fy: h.fy, lines }, t.T.sm);
  check('a change without a reason is refused', !r.ok && /Say why/.test(err(r)), err(r));
  lines.find(l => l.planned === 4).reason = 'Second shift from October';
  h = ok(api('wf.save', { dept: h.dept, fy: h.fy, lines }, t.T.sm), 'save');
  const s2 = h.rows.find(r => r.title === 'Store Keeper');
  check('saved: 4 planned, 3 hires needed, ₹3,60,000 for the year', s2.planned === 4 && s2.hires === 3 && s2.yearCost === 360000 && h.plan.status === 'draft', s2);
  h = ok(api('wf.save', { dept: h.dept, fy: h.fy, version: h.plan.version, lines, submit: true }, t.T.sm), 'submit');
  check('sent for approval; Suma may no longer change it', h.plan.status === 'submitted' && !h.can.edit);
  check('Suma cannot approve her own plan', !api('wf.decide', { id: h.plan.id, version: h.plan.version, decision: 'approve' }, t.T.sm).ok);
  let g = ok(api('wf.home', { dept: 'D4', fy: h.fy }, t.T.gm), 'g');
  check('George sees it waiting for him', g.can.decide);
  g = ok(api('wf.decide', { id: g.plan.id, version: g.plan.version, decision: 'return', note: 'Start in November' }, t.T.gm), 'back');
  check('sent back: Suma may change it again', g.plan.status === 'returned' && ok(api('wf.home', { dept: 'D4', fy: h.fy }, t.T.sm), 's').can.edit);
  lines.find(l => l.planned === 4).fromMonth = 8;
  h = ok(api('wf.save', { dept: 'D4', fy: h.fy, version: g.plan.version, lines, submit: true }, t.T.sm), 'again');
  g = ok(api('wf.decide', { id: h.plan.id, version: h.plan.version, decision: 'approve' }, t.T.gm), 'approve');
  check('approved; the year now costs 4 × 15,000 × 5 = ₹3,00,000', g.plan.status === 'approved' && g.rows.find(r => r.title === 'Store Keeper').yearCost === 300000);
  const k = await uikit('205');
  ok(api('user.language', { lang: 'ml' }, t.T.sm), 'ml');
  await k.signIn(t.L.sm, t.PIN.sm); await k.go('workforce', 1500);
  let txt = await k.text();
  check('My department (Malayalam): people, vacancies, leaving, attrition 28.6 %', txt.includes('എന്റെ വകുപ്പ്') && txt.includes('28.6%'), txt.slice(0, 500));
  check('fits a phone', await k.fits()); await k.shot('1-dept');
  await k.p.evaluate(() => { S.wpTab = 'plan'; drawWorkforce(); }); await k.wait(500); txt = await k.text();
  check('the plan shows it approved with 3 hires needed', txt.includes('വേണ്ട നിയമനങ്ങൾ 3'), txt.slice(0, 800));
  check('fits a phone (plan)', await k.fits()); await k.shot('2-plan');
  done(); process.exit(process.exitCode || 0);
})();
