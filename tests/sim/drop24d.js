// Drop 24 (items 3 and 7): nobody approves their own purchase order, and cancelling a sent order goes through someone senior.
// A sender at a level on purchase.self_approve_levels (default L1, the owner; none = nobody) is approved as sent, the edit log saying
// No approver needed, and cancels at once with a reason. Others' orders always go to Approvals (never the raiser); once an order is
// sent, Cancel becomes Ask to cancel: a reason, an approval of type po_cancel to someone one level up, decided in Approvals.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const said = r => JSON.stringify(r).slice(0, 400);
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const id = t => Auth.user(t).id;
const setLevels = v => { const sr = Store.find('cfg.settings', x => x.company_id === co && x.key === 'purchase.self_approve_levels')[0]; Store.apply('cfg.settings', [], [{ id: sr.id, row: Object.assign({}, sr, { value: v }) }]); Store.forget('cfg.settings'); Store._memo = {}; };
const owner = addUser(dt, 'Thomas Owner', 'thomas24d@demo.in', ['OWNER', 'STORE_MGR'])   // the owner also buys;
const owner2 = addUser(dt, 'Mary Director', 'mary24d@demo.in', ['OWNER']);
const pm = addUser(dt, 'Mohan Purchase Manager', 'mohan24d@demo.in', ['STORE_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya24d@demo.in', ['PURCHASE_EXEC']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera24d@demo.in', ['ACC_MGR']);
const ordr = o => Store.get('purchase.purchase_order', o);
const reqs = (o, code) => Store.find('wf.approval_request', r => r.source_id === o && (!code || (Store.get('mdm.transaction_type', r.transaction_type_id) || {}).code === code));
const stepFor = (t, o, code) => ok(api('approvals.list', {}, t), 'al').find(a => a.order.id === o && (!code || a.kind === code));
let r;

// ---- set-up: the setting, the approval type, a verified vendor and an item
check('the setting is seeded at L1', (Store.find('cfg.settings', x => x.company_id === co && x.key === 'purchase.self_approve_levels')[0] || {}).value === 'L1');
check('it is on the Settings page under purchase', !!SETTING_SPEC['purchase.self_approve_levels'] && SETTING_SPEC['purchase.self_approve_levels'].group === 'purchase');
check('the approval type po_cancel is seeded', Store.find('mdm.transaction_type', t => t.code === 'po_cancel').length === 1);
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Hex bolt M10', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: it.version }, acc), 'vt');
const vend = ok(api('parties.save', party({ name: 'Kochi Fasteners', gstin: '', phone: '9847024001', customer: false, vendor: true }), pexec), 'vendor').party;
ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, acc), 'verify');
const send = (t, qty) => ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: it.id, qty: qty || 100, rate: 100 }], submit: true }, t), 'po');

// (a) the Purchase manager (L2) sends a ₹11,800 order: it waits, never for him
const a = send(pm);
check('(a) the manager\'s own order waits for approval', a.order.status === 'awaiting_approval' && a.result.status === 'awaiting_approval', [a.order.status]);
check('(a) he is not among the approvers', (a.result.approvers || []).length > 0 && a.result.approvers.indexOf('Mohan Purchase Manager') < 0, a.result.approvers);
check('(a) one approval request of type purchase_order', reqs(a.order.id, 'purchase_order').length === 1);

// (b) the owner (L1) sends one: approved as sent, the edit log says no approver was needed
const b = send(owner);
check('(b) the owner\'s order is approved as sent', b.order.status === 'approved' && reqs(b.order.id).length === 0, b.order.status);
check('(b) the edit log says No approver needed', Store.find('wf.audit_log', x => x.record_id === b.order.id && x.action === 'approve' && /No approver needed/.test(x.reason || '')).length === 1);

// (c) with the setting at none, the owner's order waits too (for the other owner)
setLevels('none');
const c = send(owner);
check('(c) setting none: the owner\'s order waits', c.order.status === 'awaiting_approval' && (c.result.approvers || []).indexOf('Thomas Owner') < 0 && (c.result.approvers || []).indexOf('Mary Director') >= 0, [c.order.status, c.result.approvers]);
setLevels('L1');

// (d) the manager amends an approved order to a higher value: it waits, not applied
ok(api('approvals.decide', { stepId: stepFor(owner, a.order.id).stepId, version: 1, decision: 'approve' }, owner), 'appr a');
check('(d) set-up: the owner approved the manager\'s order', ordr(a.order.id).status === 'approved');
const am = ok(api('po.amend', { id: a.order.id, version: ordr(a.order.id).version, reason: 'More bolts', lines: [{ id: a.order.lines[0].id, qty: 150 }] }, pm), 'amend');
check('(d) a higher value waits for approval', am.result.status === 'awaiting_approval' && Number(ordr(a.order.id).total_value) === 11800, [am.result, ordr(a.order.id).total_value]);
// the owner's own amendment applies at once
const amo = ok(api('po.amend', { id: b.order.id, version: ordr(b.order.id).version, reason: 'More bolts', lines: [{ id: b.order.lines[0].id, qty: 120 }] }, owner), 'amend o');
check('(d) the owner\'s amendment applies at once', amo.result.status === 'applied' && Number(ordr(b.order.id).total_value) === 14160, [amo.result, ordr(b.order.id).total_value]);
setLevels('none');
const amn = ok(api('po.amend', { id: b.order.id, version: ordr(b.order.id).version, reason: 'Even more', lines: [{ id: b.order.lines[0].id, qty: 130 }] }, owner), 'amend n');
check('(d) with none, the owner\'s amendment waits too', amn.result.status === 'awaiting_approval', amn.result);
setLevels('L1');

// (e) the manager asks to cancel an approved order of his own
const e = send(pm);
ok(api('approvals.decide', { stepId: stepFor(owner, e.order.id).stepId, version: 1, decision: 'approve' }, owner), 'appr e');
r = api('po.cancel', { id: e.order.id, version: ordr(e.order.id).version, reason: '' }, pm);
check('(e) without a reason: refused on reason', !r.ok && (r.errors || []).some(x => x.field === 'reason'), said(r));
const ec = ok(api('po.cancel', { id: e.order.id, version: ordr(e.order.id).version, reason: 'Vendor cannot supply' }, pm), 'ask');
check('(e) the order stays approved', ordr(e.order.id).status === 'approved', ordr(e.order.id).status);
const cx = reqs(e.order.id, 'po_cancel');
check('(e) one pending po_cancel request', cx.length === 1 && cx[0].status === 'submitted', cx.map(x => x.status));
const cxSteps = cx.length ? Store.find('wf.approval_step', s => s.approval_request_id === cx[0].id) : [];
check('(e) it goes to an L1, never the asker', cxSteps.length > 0 && cxSteps.every(s => s.assignee_user_id !== id(pm) && Auth.context(Store.get('mdm.user', s.assignee_user_id), Store.get('mdm.company', co), '').level === 'L1'), cxSteps.map(s => s.assignee_user_id));
check('(e) the order shows the cancel asked', ec.order.cancelAsked && ec.order.cancelAsked.reason === 'Vendor cannot supply' && ec.order.cancelAsked.waitingFor.length > 0, ec.order.cancelAsked);
check('(e) the manager is offered Ask to cancel, not Cancel', ec.cancelNow === false);
r = api('po.cancel', { id: e.order.id, version: ordr(e.order.id).version, reason: 'Again' }, pm);
check('(e) a second ask is refused', !r.ok && reqs(e.order.id, 'po_cancel').length === 1, said(r));

// (f) the owner approves the cancel: the order is cancelled and the asker told
const sf = stepFor(owner, e.order.id, 'po_cancel');
check('(f) the owner sees the cancel request with its reason', !!sf && /Vendor cannot supply/.test(sf.reason || ''), sf);
const before = Store.find('wf.notification', n => n.recipient_id === id(pm)).length;
ok(api('approvals.decide', { stepId: sf.stepId, version: sf.version, decision: 'approve' }, owner), 'cx ok');
check('(f) the order is cancelled', ordr(e.order.id).status === 'cancelled');
check('(f) the cancel request is approved, nothing left open', reqs(e.order.id, 'po_cancel')[0].status === 'approved' && reqs(e.order.id).every(x => x.status !== 'submitted'));
check('(f) the asker is told', Store.find('wf.notification', n => n.recipient_id === id(pm)).length > before);
check('(f) the edit log keeps the reason', Store.find('wf.audit_log', x => x.record_id === e.order.id && x.action === 'cancel' && /Vendor cannot supply/.test(x.reason || '')).length === 1);

// (g) turned down: the order stays as it was, the asker told
const g = send(pm);
ok(api('approvals.decide', { stepId: stepFor(owner, g.order.id).stepId, version: 1, decision: 'approve' }, owner), 'appr g');
ok(api('po.cancel', { id: g.order.id, version: ordr(g.order.id).version, reason: 'Changed my mind' }, pm), 'ask g');
const sg = stepFor(owner, g.order.id, 'po_cancel'), before2 = Store.find('wf.notification', n => n.recipient_id === id(pm)).length;
ok(api('approvals.decide', { stepId: sg.stepId, version: sg.version, decision: 'reject', comment: 'We still need them' }, owner), 'cx no');
check('(g) turned down: the order stays approved', ordr(g.order.id).status === 'approved' && reqs(g.order.id, 'po_cancel')[0].status === 'rejected');
check('(g) the asker is told', Store.find('wf.notification', n => n.recipient_id === id(pm)).length > before2);
const gg = ok(api('po.get', { id: g.order.id }, pm), 'gg');
check('(g) no cancel shown as asked any more', !gg.order.cancelAsked, gg.order.cancelAsked);
check('(g) the order shows the cancel turned down, with why', !!gg.order.cancelTurnedDown && gg.order.cancelTurnedDown.by === 'Thomas Owner' && gg.order.cancelTurnedDown.comment === 'We still need them', gg.order.cancelTurnedDown);
check('(g) he may ask again', api('po.cancel', { id: g.order.id, version: ordr(g.order.id).version, reason: 'Asked again' }, pm).ok);

// (h) a draft never sent: its maker cancels at once
const h = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: it.id, qty: 10, rate: 100 }] }, pm), 'draft');
ok(api('po.cancel', { id: h.order.id, version: ordr(h.order.id).version, reason: 'Typed by mistake' }, pm), 'cx draft');
check('(h) the draft is cancelled at once', ordr(h.order.id).status === 'cancelled' && reqs(h.order.id).length === 0);

// (i) asked to cancel while still waiting for approval: approving the cancel withdraws the order's own request
const i = send(pm);
ok(api('po.cancel', { id: i.order.id, version: ordr(i.order.id).version, reason: 'Duplicate order' }, pm), 'ask i');
check('(i) the order still waits', ordr(i.order.id).status === 'awaiting_approval');
const si = stepFor(owner, i.order.id, 'po_cancel');
ok(api('approvals.decide', { stepId: si.stepId, version: si.version, decision: 'approve' }, owner), 'cx i');
check('(i) cancelled, its own approval request withdrawn', ordr(i.order.id).status === 'cancelled' && reqs(i.order.id, 'purchase_order')[0].status === 'withdrawn' && reqs(i.order.id, 'po_cancel')[0].status === 'approved');
check('(i) the approver no longer sees the order to approve', !stepFor(owner2, i.order.id, 'purchase_order') && !stepFor(owner, i.order.id, 'purchase_order'));

// (j) the owner cancels an approved order at once, with a reason
const j = send(owner);
const jg = ok(api('po.get', { id: j.order.id }, owner), 'jg');
check('(j) the owner is offered Cancel', jg.cancelNow === true);
r = api('po.cancel', { id: j.order.id, version: ordr(j.order.id).version, reason: '' }, owner);
check('(j) the owner too needs a reason', !r.ok && (r.errors || []).some(x => x.field === 'reason'));
ok(api('po.cancel', { id: j.order.id, version: ordr(j.order.id).version, reason: 'Bought elsewhere' }, owner), 'cx j');
check('(j) the owner\'s order is cancelled at once', ordr(j.order.id).status === 'cancelled' && reqs(j.order.id, 'po_cancel').length === 0);

// an executive (L3) asks: it goes one level up, to the manager
const k = send(pexec);
check('the executive\'s ₹11,800 order waits too', k.order.status === 'awaiting_approval' && (k.result.approvers || []).indexOf('Priya Purchase') < 0);
ok(api('approvals.decide', { stepId: stepFor(pm, k.order.id).stepId, version: 1, decision: 'approve' }, pm), 'appr k');
ok(api('po.cancel', { id: k.order.id, version: ordr(k.order.id).version, reason: 'Wrong vendor' }, pexec), 'ask k');
const ks = reqs(k.order.id, 'po_cancel')[0], kSteps = Store.find('wf.approval_step', s => s.approval_request_id === ks.id).map(s => s.assignee_user_id);
check('the executive\'s ask goes to the L2 manager', kSteps.indexOf(id(pm)) >= 0 && kSteps.indexOf(id(pexec)) < 0, kSteps);
done();
