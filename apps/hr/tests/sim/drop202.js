// Drop 20.2: performance reviews and rewards. Store Keeper has two KRAs (stock accuracy 70 %, issues on time 30 %); the method is the
// scorecard. HR opens a cycle for Stores: reviews for Suma (reviewer George), Anu and Babu (reviewer Suma, second George).
// Anu rates herself 4 and 5; Suma rates 4 and 3: 0.7×4 + 0.3×3 = 3.7, Exceeds (3.5 up), 9 % suggested; George raises stock accuracy to 5:
// 0.7×5 + 0.3×3 = 4.4, still Exceeds; HR makes it Outstanding (a reason needed) with 12 %; Anu sees it and acknowledges. Anu does not
// see Suma's ratings before it is done. Closing the cycle with Babu's unfinished needs a reason and cancels his.
const { check, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const t = hr20('202'), { ok } = t, err = r => (r.errors || []).map(e => e.message).join(' | ');
  // HR app: setupAll switches every module of the app on, so it is switched off first to show the refusal
  ok(api('modules.apply', { changes: [{ code: 'PRF', on: false }] }, t.dt), 'PRF off');
  check('off until DigiTrans switches the module on', !api('rv.home', {}, t.hr).ok);
  t.mods(['PRF']);
  const sd = ok(api('settings.list', {}, t.owner), 'sl').settings.find(s => s.key === 'review.method');
  ok(api('settings.save', { key: 'review.method', version: sd.version, value: 'scorecard' }, t.owner), 'method');
  const jd = ok(api('jd.get', { designationId: t.D.sk }, t.hr), 'jd');
  ok(api('jd.save', { designationId: t.D.sk, version: jd.version, kras: [{ title: 'Stock accuracy', weight: 70, kpis: [{ name: 'Count differences', target: 1, unit: '%', better: 'lower' }] }, { title: 'Issues on time', weight: 30 }] }, t.hr), 'kras');
  let h = ok(api('rv.cycleSave', { name: 'Annual review 2026-27', kind: 'annual', from: '2026-04-01', to: '2027-03-31', departments: ['D4'], selfDue: '2027-04-10', managerDue: '2027-04-20' }, t.hr), 'cycle');
  const cy = h.cycles[0];
  check('a draft cycle for Stores, scorecard', cy.status === 'draft' && cy.method === 'scorecard' && cy.departments.join() === 'D4', cy);
  check('a storekeeper cannot open it', !api('rv.cycleOpen', { id: cy.id, version: cy.version }, t.T.anu).ok);
  h = ok(api('rv.cycleOpen', { id: cy.id, version: cy.version }, t.hr), 'open');
  const revs = Store.find('hr.review', r => r.review_cycle_id === cy.id), of = e => revs.find(r => r.employee_id === t.E[e].id);
  check('three reviews: Suma (George reviews, no second), Anu and Babu (Suma, then George)', h.made === 3 && of('sm').reviewer_employee_id === t.E.gm.id && !of('sm').second_employee_id && of('anu').reviewer_employee_id === t.E.sm.id && of('anu').second_employee_id === t.E.gm.id, revs.map(r => [r.reviewer_employee_id, r.second_employee_id]));
  let a = ok(api('rv.get', { id: of('anu').id }, t.T.anu), 'a');
  check('Anu\'s review has the two KRAs with weights and the KPI target, at the self stage', a.lines.map(l => l.kra + ':' + l.weight).join() === 'Stock accuracy:70,Issues on time:30' && a.lines[0].kpis[0].target === 1 && a.as === 'self', a.lines);
  check('Babu cannot open Anu\'s review', !api('rv.get', { id: of('anu').id }, t.T.babu).ok);
  let r = api('rv.save', { id: a.id, version: a.version, submit: true, lines: [{ id: a.lines[0].id, rating: 4 }, { id: a.lines[1].id, rating: '' }] }, t.T.anu);
  check('sending on needs every line rated', !r.ok && /Rate this/.test(err(r)), err(r));
  a = ok(api('rv.save', { id: a.id, version: a.version, submit: true, lines: [{ id: a.lines[0].id, rating: 4, comment: 'Counts every week', actuals: [0.8] }, { id: a.lines[1].id, rating: 5 }] }, t.T.anu), 'self');
  check('sent on to Suma', a.stage === 'manager' && !a.acts, a.stage);
  let s = ok(api('rv.get', { id: a.id }, t.T.sm), 'sm');
  check('Suma sees Anu\'s own ratings, her comment and the actual she entered', s.acts && s.as === 'manager' && s.lines[0].self === 4 && s.lines[0].selfComment === 'Counts every week' && s.lines[0].kpis[0].actual === 0.8, s.lines[0]);
  s = ok(api('rv.save', { id: s.id, version: s.version, submit: true, strengths: 'Careful', toImprove: 'Speed', comment: 'Good year', lines: [{ id: s.lines[0].id, rating: 4 }, { id: s.lines[1].id, rating: 3 }] }, t.T.sm), 'mgr');
  const after = Store.get('hr.review', s.id);
  check('Suma\'s ratings: 3.7, Exceeds, 9 % suggested; on to George', Number(after.score) === 3.7 && after.band === 'exceeds' && Number(after.suggested_pct) === 9 && after.stage === 'second', [after.score, after.band, after.suggested_pct, after.stage]);
  a = ok(api('rv.get', { id: a.id }, t.T.anu), 'a2');
  check('Anu does not see Suma\'s ratings or the score before it is done', a.lines[0].manager === null && a.score === null && a.strengths === '', a);
  let g = ok(api('rv.get', { id: a.id }, t.T.gm), 'g');
  g = ok(api('rv.save', { id: g.id, version: g.version, submit: true, comment: 'Agree, stock is excellent', lines: [{ id: g.lines[0].id, rating: 5 }, { id: g.lines[1].id, rating: '' }] }, t.T.gm), 'second');
  const af2 = Store.get('hr.review', g.id);
  check('George raises stock accuracy to 5: 4.4, still Exceeds; waits for HR', Number(af2.score) === 4.4 && af2.band === 'exceeds' && af2.stage === 'hr', [af2.score, af2.band, af2.stage]);
  let f = ok(api('rv.get', { id: g.id }, t.hr), 'f');
  r = api('rv.save', { id: f.id, version: f.version, submit: true, final: { band: 'outstanding', increment: 12, kind: 'increment', note: '' } }, t.hr);
  check('HR changing the band needs a reason', !r.ok && /Say why/.test(err(r)), err(r));
  f = ok(api('rv.save', { id: f.id, version: f.version, submit: true, final: { band: 'outstanding', increment: 12, kind: 'increment', note: 'Best count record in the group' } }, t.hr), 'final');
  const fin = Store.get('hr.review', f.id);
  check('finalised: Outstanding, 12 %, increment', fin.status === 'done' && fin.final_band === 'outstanding' && Number(fin.increment_pct) === 12 && fin.reward_kind === 'increment', fin);
  const told = Store.find('wf.notification', n => /increment 12%/.test(n.body || n.message || ''));
  check('the people who approve salaries are told of the increment', told.length >= 1, told.length);
  a = ok(api('rv.get', { id: f.id }, t.T.anu), 'a3');
  check('Anu now sees her result: 4.4, Outstanding, 12 %, and may acknowledge', a.score === 4.4 && a.finalBand === 'outstanding' && a.increment === 12 && a.canAck && a.lines[0].manager === 4 && a.lines[0].second === 5, a);
  a = ok(api('rv.ack', { id: a.id, version: a.version, comment: 'Thank you' }, t.T.anu), 'ack');
  check('acknowledged with her comment', !!a.acked && a.employeeComment === 'Thank you');
  check('Suma (above Anu) sees Anu\'s history; Babu does not', ok(api('rv.history', { employeeId: t.E.anu.id }, t.T.sm), 'h1').rows.length === 1 && ok(api('rv.history', { employeeId: t.E.anu.id }, t.T.babu), 'h2').rows === null);
  h = ok(api('rv.home', {}, t.hr), 'home'); const c2 = h.cycles[0];
  r = api('rv.cycleClose', { id: c2.id, version: c2.version, note: '' }, t.hr);
  check('closing with two unfinished needs a reason', !r.ok && /not finished/.test(err(r)), err(r));
  ok(api('rv.cycleClose', { id: c2.id, version: c2.version, note: 'Year closed' }, t.hr), 'close');
  check('closed: Babu\'s and Suma\'s reviews cancelled, Anu\'s stays done', Store.get('hr.review', of('babu').id).status === 'cancelled' && Store.get('hr.review', of('anu').id).status === 'done');
  const k = await uikit('202');
  ok(api('user.language', { lang: 'hi' }, t.T.anu), 'hi');
  await k.signIn(t.L.anu, t.PIN.anu); await k.go('reviews', 1500);
  let txt = await k.text();
  check('Reviews (Hindi): My reviews with Outstanding', txt.includes('मेरी समीक्षाएँ') && txt.includes('उत्कृष्ट'), txt.slice(0, 500));
  await k.p.evaluate(id => rvOpen(id), of('anu').id); await k.wait(1200); txt = await k.text();
  check('the review shows the score 4.4, the final band and 12 %', txt.includes('4.4 / 5') && txt.includes('12%'), txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-result');
  done(); process.exit(process.exitCode || 0);
})();
