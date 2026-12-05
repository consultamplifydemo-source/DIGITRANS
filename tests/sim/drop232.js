// Drop 23.2: people at a level on quick.no_approver_levels (L1, L2 by default) buy spot and emergency purchases without an approver.
// A spot is approved as it is saved, an emergency is confirmed as it is saved; no approval request, no approver's notice. The bill,
// the store, Accounts and repaying stay the same. Each such emergency is reviewed after the bill by the Purchase head, else Accounts,
// never the buyer; a late bill is marked late but blocks nobody. Caps and the other limits still apply. `none` = everyone needs one.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const said = r => JSON.stringify(r).slice(0, 400);
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const id = t => Auth.user(t).id;
const qrow = i => Store.get('purchase.quick_purchase', i);
const ymd = d => Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd');
const lineOf = q => Store.find('purchase.quick_purchase_line', l => l.quick_purchase_id === q && !l.deleted_at);
const requests = q => Store.find('wf.approval_request', r => r.source_id === q);
const setLevels = v => { const sr = Store.find('cfg.settings', x => x.company_id === co && x.key === 'quick.no_approver_levels')[0]; Store.apply('cfg.settings', [], [{ id: sr.id, row: Object.assign({}, sr, { value: v }) }]); Store.forget('cfg.settings'); Store._memo = {}; };
const owner = addUser(dt, 'Thomas Owner', 'thomas232@demo.in', ['OWNER']);
const gm = addUser(dt, 'George GM', 'george232@demo.in', ['GM']);
const exec = addUser(dt, 'Asha Sales', 'asha232@demo.in', ['SALES_EXEC']);
const staff = addUser(dt, 'Kumar Staff', 'kumar232@demo.in', ['STAFF']);
const acct = addUser(dt, 'Biju Accountant', 'biju232@demo.in', ['ACCOUNTANT']);
const free = (desc, rate) => [{ description: desc, uom: 'NOS', qty: 1, estRate: rate }];
const bill = (t, qid) => { const l = lineOf(qid); return api('quick.bill', { id: qid, billNo: 'B-' + qid.slice(0, 4), billDate: ymd(new Date()), shopName: 'Sree Hardware', shopPhone: '9847011111',
  amount: l.reduce((a, x) => a + x.qty * x.est_rate, 0), gstAmount: 0, paidBy: 'employee', lines: l.map(x => ({ id: x.id, rate: x.est_rate })) }, t); };
let r;

// ---- the setting
check('the setting is seeded at L1,L2', Store.find('cfg.settings', x => x.company_id === co && x.key === 'quick.no_approver_levels')[0].value === 'L1,L2');
check('it is on the Settings page under purchase', !!SETTING_SPEC['quick.no_approver_levels'] && SETTING_SPEC['quick.no_approver_levels'].group === 'purchase');
check('the approver may be blank in the dictionary', !Config.table('purchase.quick_purchase').cols.find(c => c.n === 'approver_user_id').req);

// ---- who needs an approver
const ap = t => ok(api('quick.approvers', {}, t), 'approvers');
check('the owner (L1) needs none', ap(owner).none === true && ap(owner).rows.length === 0);
check('the GM (L2) needs none', ap(gm).none === true);
check('a sales executive (L3) still names one', ap(exec).none === false && ap(exec).rows.length > 0);

// ---- the owner's spot: approved as it is saved
const s1 = ok(api('quick.save', { kind: 'spot', purposeKind: 'other', reason: 'Visitors chairs cushion', lines: free('Seat cushion', 1200) }, owner), 'owner spot');
const q1 = qrow(s1.id);
check('the owner\'s spot is saved approved, with no approver', s1.selfApproved === true && q1.status === 'approved' && q1.decision === 'approved' && !!q1.approved_at && !q1.approver_user_id, [q1.status, q1.decision, q1.approver_user_id]);
check('no approval request is raised', requests(s1.id).length === 0);
check('the edit log says no approver was needed', Store.find('wf.audit_log', a => a.record_id === s1.id && a.action === 'approve' && /No approver needed/.test(a.reason || '')).length === 1);
const s2 = ok(api('quick.save', { kind: 'spot', approverId: id(gm), purposeKind: 'other', reason: 'Name board paint', lines: free('Enamel paint 1 l', 450) }, owner), 'with appr');
check('an approver sent along is ignored', !qrow(s2.id).approver_user_id && qrow(s2.id).status === 'approved' && requests(s2.id).length === 0);
const g1 = ok(api('quick.get', { id: s1.id }, owner), 'get').q;
check('the purchase shows no approver', g1.approver === '' || g1.approver == null || !g1.approver_user_id, g1.approver);
r = bill(owner, s1.id);
check('the owner enters the bill at once: bought', r.ok && qrow(s1.id).status === 'bought', said(r));

// ---- limits still apply
r = api('quick.save', { kind: 'spot', purposeKind: 'other', reason: 'Too dear', lines: free('Projector', 90000) }, owner);
check('the spot cap still applies to the owner', !r.ok && /the most a spot/.test(said(r)), said(r));
r = api('quick.save', { kind: 'spot', purposeKind: 'fuel', reason: 'Car', lines: free('Diesel', 2000) }, owner);
check('fuel is still refused to the owner', !r.ok && /expense claim/.test(said(r)), said(r));
r = api('quick.save', { kind: 'spot', purposeKind: 'other', reason: 'Third one', lines: free('Wall clock', 900) }, owner);
check('the per-person limit still applies (two in the period)', !r.ok && /the most allowed/.test(said(r)), said(r));

// ---- the GM's emergency, entered by staff: confirmed as it is saved, reviewed later by Accounts (no Purchase head yet)
const e1 = ok(api('quick.save', { kind: 'emergency', buyerId: id(gm), purposeKind: 'repair', assetNote: 'Generator', reason: 'Power cut during the audit', lines: free('Starter relay', 2400) }, staff), 'gm emergency');
const qe = qrow(e1.id);
check('the GM\'s emergency entered for them needs no approver: confirmed, still asked for the bill', qe.status === 'asked' && qe.decision === 'approved' && !!qe.approved_at && !qe.approver_user_id && qe.entered_by === id(staff), [qe.status, qe.decision]);
check('no approval request and no approver\'s notice', requests(e1.id).length === 0 && Store.find('wf.notification', n => n.body.indexOf(qe.qp_no) >= 0 && /confirm or turn it down/.test(n.body)).length === 0);
check('the GM is told it was entered for them', Store.find('wf.notification', n => n.recipient_id === id(gm) && n.body.indexOf(qe.qp_no) >= 0).length === 1);
// the bill comes 30 hours later: late, but nobody is blocked
Store.apply('purchase.quick_purchase', [], [{ id: qe.id, row: Object.assign({}, qrow(qe.id), { created_at: new Date(Date.now() - 30 * 3600e3) }) }]); Store.forget('purchase.quick_purchase'); Store._memo = {};
r = bill(gm, e1.id);
const qe2 = qrow(e1.id);
check('a late bill is marked late but blocks nobody', r.ok && qe2.status === 'bought' && String(qe2.late) === 'true' && String(qe2.blocked) !== 'true', [said(r), qe2.late, qe2.blocked]);
check('with no Purchase head, Accounts reviews it (never the buyer)', dtQuickReviewers_(Auth.user(gm), qe2).join() === id(acct), dtQuickReviewers_(Auth.user(gm), qe2));
check('Accounts are told of the late bill', Store.find('wf.notification', n => n.recipient_id === id(acct) && /Late bill/.test(n.body) && n.body.indexOf(qe.qp_no) >= 0).length === 1);
check('the GM may still raise another', ok(api('quick.approvers', { form: true }, gm), 'form').blocked === '');
r = api('quick.review', { id: e1.id, note: 'Relay failed in the heat' }, gm);
check('the GM cannot review their own', !r.ok, said(r));

// ---- with a Purchase head, the head reviews it
ok(api('jobroles.apply', { changes: [{ code: 'PURCHASE_MGR', on: true }], reason: 'Purchase head joins' }, dt), 'jr');
const head = addUser(dt, 'Prakash Purchase Head', 'prakash232@demo.in', ['PURCHASE_MGR']);
check('the Purchase head reviews it now', dtQuickReviewers_(Auth.user(gm), qrow(e1.id)).join() === id(head));
r = api('quick.review', { id: e1.id, note: 'Relay failed in the heat; keep a spare' }, head);
check('the Purchase head reviews it', r.ok && !!qrow(e1.id).reviewed_at, said(r));

// ---- an executive's purchase still needs an approver
r = api('quick.save', { kind: 'spot', purposeKind: 'other', reason: 'Desk lamp', lines: free('Desk lamp', 700) }, exec);
check('an executive without an approver is refused', !r.ok && /approverId/.test(said(r)), said(r));

// ---- none: everyone needs one again
setLevels('none');
check('with none, the GM names an approver again', ap(gm).none === false);
r = api('quick.save', { kind: 'spot', purposeKind: 'other', reason: 'Mat', lines: free('Door mat', 300) }, gm);
check('with none, the GM\'s spot without an approver is refused', !r.ok && /approverId/.test(said(r)), said(r));
setLevels('L1');
check('with L1 alone, the owner needs none and the GM names one', ap(owner).none === true && ap(gm).none === false);
done();
