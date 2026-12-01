// Drop 19.67: a position put at the top of the chart. The chart of hr20 has the Managing Director on top. A Director is added later:
// without the tick it is refused (only the top reports to nobody); HR cannot tick it; the owner ticks it: the Director has no manager,
// the Managing Director reports to it, and so does the Managing Director's usual line. An existing position (the GM) can be put on
// top too, and the chart keeps one top only.
const { check, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const s = hr20('1967'), { D, P, owner, hr, dt } = s;
  const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
  const err = r => (r.errors || []).map(e => e.message).join(' | ') + (r.error ? ' ' + (r.error.message || r.error) : '');
  const dir = ok(api('designations.save', { title: 'Director', dept: 'D1', level: 'L1', grade: 1 }, dt), 'des').rows.find(x => x.title === 'Director').id;
  let r = api('positions.save', { designationId: dir, headcount: 1 }, owner);
  check('a second top without the tick is refused', !r.ok && /Put it at the top/.test(err(r)), err(r));
  r = api('positions.save', { designationId: dir, headcount: 1, top: true }, hr);
  check('HR cannot put a position on top', !r.ok, err(r));
  const out = ok(api('positions.save', { designationId: dir, headcount: 1, top: true }, owner), 'top');
  const dirPos = out.saved.id, tops = Store.find('mdm.position', x => !x.reports_to_position_id && x.status !== 'abolished');
  check('the Director is the only top; the Managing Director reports to it', tops.length === 1 && tops[0].id === dirPos && Store.get('mdm.position', P.md).reports_to_position_id === dirPos, tops.map(x => x.id));
  check('the GM still reports to the Managing Director', Store.get('mdm.position', P.gm).reports_to_position_id === P.md);
  check('the usual line follows: Managing Director reports to Director', Store.get('mdm.designation', D.md).reports_to_designation_id === dir && !Store.get('mdm.designation', dir).reports_to_designation_id);
  check('the move is in the edit log', Store.find('wf.audit_log', a => a.record_id === P.md && /put at the top/.test(a.reason || a.after || '')).length > 0);
  check('the chart draws the Director as the root', out.nodes.filter(n => !n.reportsTo).map(n => n.id).join() === dirPos);
  // an existing position on top: the GM
  const gm = Store.get('mdm.position', P.gm);
  ok(api('positions.save', { id: P.gm, version: gm.version, designationId: D.gm, headcount: 1, top: true }, owner), 'gm top');
  const tops2 = Store.find('mdm.position', x => !x.reports_to_position_id && x.status !== 'abolished');
  check('the GM put on top: one top, the Director under it, no loop', tops2.length === 1 && tops2[0].id === P.gm && Store.get('mdm.position', dirPos).reports_to_position_id === P.gm && Store.get('mdm.position', P.md).reports_to_position_id === dirPos);
  // the screen: the owner sees the tick box on New position, in Malayalam
  const k = await uikit('1967');
  ok(api('user.language', { lang: 'ml' }, owner), 'ml');
  await k.signIn('omana1967@demo.in', '371967'); await k.go('orgChart'); const wChart = await k.p.evaluate(() => document.documentElement.scrollWidth); await k.p.evaluate(() => editPosition()); await k.p.waitForTimeout(600);
  const txt = await k.p.textContent('body');
  check('New position shows Put it at the top (Malayalam)', txt.includes('ഇത് ചാർട്ടിൽ ഏറ്റവും മുകളിൽ വെക്കുക'), txt.slice(0, 300));
  check('the pop-up adds no width', await k.p.evaluate(() => document.documentElement.scrollWidth) <= Math.max(wChart, 390), wChart); await k.shot('1-top');
  // Drop 19.69: the tab buttons wrap, so no tab of the org chart is wider than the phone in Malayalam, and the tabs are in Malayalam
  await k.p.evaluate(() => closeModal());
  for (const t of ['chart', 'struct', 'des']) { await k.p.evaluate(x => ocTab(x), t); await k.p.waitForTimeout(700); check('the ' + t + ' tab fits a phone (Malayalam)', await k.fits(), await k.p.evaluate(() => document.documentElement.scrollWidth)); }
  const tabs = await k.p.textContent('main');
  check('Structure and Designations in Malayalam', tabs.includes('ഘടന') && tabs.includes('പദവികൾ') && !/Structure|Designations/.test(tabs), tabs.slice(0, 200));
  done(); process.exit(process.exitCode || 0);
})();
