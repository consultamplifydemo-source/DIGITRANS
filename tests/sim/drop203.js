// Drop 20.3: a hiring request in three steps. With the route head_hr_top: Hema (HR) asks for 1 Store Keeper → Suma (head of stores)
// sends it back (wants 2) → Hema changes it to 2 and sends it again → Suma agrees → HR is skipped (HR raised it) → George (GM)
// approves. Suma herself asks for 1 more → her own head stage is skipped → HR (Hema) agrees → George approves. Anu (a storekeeper) can
// neither raise nor decide. With the route top, a request goes straight to management, as before.
const { check, done } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const t = hr20('203'), { ok } = t, err = r => (r.errors || []).map(e => e.message).join(' | ');
  const route = v => { const s = ok(api('settings.list', {}, t.owner), 'sl').settings.find(x => x.key === 'rec.requisition_route'); ok(api('settings.save', { key: s.key, version: s.version, value: v }, t.owner), 'route'); };
  const ask = (tok, n, extra) => ok(api('rec.reqSave', Object.assign({ positionId: t.P.sk, headcount: n, reason: 'new', type: 'permanent', justification: 'More receipts' }, extra || {}), tok), 'raise');
  const req = no => Store.find('hr.requisition', r => r.requisition_no === no)[0];
  const latest = () => Store.all('hr.requisition').sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || String(b.requisition_no).localeCompare(a.requisition_no))[0];
  const decide = (tok, r, decision, note) => api('rec.reqDecide', { id: r.id, version: r.version, decision, note: note || '' }, tok);
  check('the route starts as top (as before)', ok(api('rec.home', {}, t.hr), 'h').route === 'top');
  ask(t.hr, 1); let r = latest();
  check('route top: straight to management', r.stage === 'top' && !decide(t.T.sm, r, 'approve').ok);
  ok(decide(t.T.gm, r, 'approve'), 'gm1'); check('approved by George', req(r.requisition_no).status === 'approved');
  const pos = Store.get('mdm.position', t.P.sk); Store.apply('mdm.position', [], [{ id: pos.id, row: Object.assign({}, pos, { headcount: 8 }) }]);   // room for the requests below
  route('head_hr_top');
  ask(t.hr, 1); r = latest();
  check('HR raises: it waits for the department head, Suma', r.stage === 'head' && ok(api('rec.home', {}, t.T.sm), 'hs').waitingRequisitions.some(x => x.id === r.id));
  check('George cannot decide it yet; Anu cannot see it', !decide(t.T.gm, r, 'approve').ok && !ok(api('rec.home', {}, t.T.anu), 'ha').waitingRequisitions.length);
  let x = decide(t.T.sm, r, 'return', '');
  check('sending back needs a reason', !x.ok && /Say why/.test(err(x)), err(x));
  ok(decide(t.T.sm, r, 'return', 'We need two'), 'back'); r = req(r.requisition_no);
  check('sent back to Hema', r.status === 'returned' && r.stage === '');
  ok(api('rec.reqSave', { id: r.id, version: r.version, positionId: t.P.sk, headcount: 2, reason: 'new', type: 'permanent', justification: 'More receipts, two people' }, t.hr), 'resend'); r = req(r.requisition_no);
  check('changed to 2 and sent again: the same request, back with Suma', r.status === 'pending' && Number(r.headcount) === 2 && r.stage === 'head');
  ok(decide(t.T.sm, r, 'approve'), 'head'); r = req(r.requisition_no);
  check('Suma agrees: HR is skipped (HR raised it), now with management', r.stage === 'top' && r.status === 'pending', r.stage);
  ok(decide(t.T.gm, r, 'approve'), 'gm2'); r = req(r.requisition_no);
  check('George approves: approved, with the steps logged', r.status === 'approved' && JSON.parse(JSON.stringify(r.stage_log)).length >= 4, r.stage_log);
  check('Anu cannot ask to hire for the position', !api('rec.reqSave', { positionId: t.P.sk, headcount: 1, reason: 'new', type: 'permanent', justification: 'x' }, t.T.anu).ok);
  ask(t.T.sm, 1); r = latest();
  check('Suma (the head) raises: her own stage is skipped, it waits for HR', r.stage === 'hr' && ok(api('rec.home', {}, t.hr), 'hh').waitingRequisitions.some(y => y.id === r.id));
  ok(decide(t.hr, r, 'approve'), 'hr'); r = req(r.requisition_no);
  check('HR agrees: now with management', r.stage === 'top');
  const k = await uikit('203');
  ok(api('user.language', { lang: 'ml' }, t.T.gm), 'ml');
  await k.signIn(t.L.gm, t.PIN.gm); await k.go('recruitment', 1500);
  const txt = await k.text();
  check('George (Malayalam) sees it waiting with the steps so far and Send back', txt.includes('തിരിച്ചയയ്ക്കുക') && txt.includes('HR'), txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-waiting');
  done(); process.exit(process.exitCode || 0);
})();
