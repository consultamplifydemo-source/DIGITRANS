// Drop 19.86: an amendment that raises an order's value is checked against the budget, as sending the order was.
// Printer servicing (a service, not kept in stock) is budgeted at ₹1,000 a month: ₹12,000 for the year. An order of 50 reams at ₹100 (₹5,000)
// passes. Amended to 150 reams (₹15,000) it would go over: with budget.check = warn the person is asked and may go ahead (it is
// kept as warned); with block it is stopped. Lowering an order is never stopped.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1986@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Thomas Owner', 'thomas1986@demo.in', ['OWNER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1986@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1986@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1986@demo.in', ['PURCHASE_EXEC']);
const today = dtYmd_(dtDay_());
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const paper = ok(api('items.save', { kind: 'service', name: 'Printer servicing', hsn_sac: '998719', rate: 120, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item;
ok(api('items.verifyTax', { id: paper.id, version: Store.get('mdm.item', paper.id).version }, acct), 'v');
const led = dtBudBought_(Auth.user(acct), Store.get('mdm.item', paper.id));
check('servicing is bought as an expense', !!led, led);
const fy = ok(api('bud.home', {}, acct), 'home').year;
let b = ok(api('bud.save', { year: fy, name: 'Office', lines: [{ ledgerId: led, months: Array(12).fill(1000) }] }, acct), 'b');
b = ok(api('bud.submit', { id: b.id, version: b.version }, acct), 'submit');
ok(api('bud.decide', { id: b.id, version: b.version, decision: 'approve' }, owner), 'approve');
const V = ok(api('parties.save', party({ name: 'Kochi Stationers', gstin: '32AAACK1234F1Z1', phone: '9847001986', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
let po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines: [{ item_id: paper.id, qty: 50, rate: 100 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
check('50 reams (₹5,000) pass the budget and the order is approved', po.status === 'approved' && !po.budgetCheck, po.status);
const amend = (qty, extra) => api('po.amend', Object.assign({ id: po.id, version: Store.get('purchase.purchase_order', po.id).version, reason: 'More needed', lines: [{ id: po.lines[0].id, qty }] }, extra || {}), pexec);
let r = amend(150);
check('raised to 150 reams (₹15,000 against ₹12,000): the budget is checked and the person asked', r.ok && r.data.budgetCheck && r.data.budgetCheck.canGo === true && !Store.find('purchase.po_amendment', a => a.purchase_order_id === po.id).length, r.ok ? r.data.budgetCheck : r);
r = amend(150, { budget_ok: true, budget_reason: 'Year-end printing' });
check('going ahead (warn): the amendment is made and the overspend kept as warned', r.ok && !!Store.find('purchase.po_amendment', a => a.purchase_order_id === po.id)[0] && Store.find('fin.budget_exception', x => x.source_id === po.id && x.status === 'warned').length === 1, r.ok ? r.data.result : r);
const am = Store.find('purchase.po_amendment', a => a.purchase_order_id === po.id)[0];
if (am.status === 'awaiting_approval') { const step = Store.find('wf.approval_step', x => x.approval_request_id === am.approval_id && !x.decision)[0], by = [sup, owner, acc, acct, dt].find(t => Auth.user(t).id === step.assignee_user_id); ok(api('approvals.decide', { stepId: step.id, decision: 'approve', comment: 'ok' }, by), 'amend ok'); }
setS('budget.check', 'block');
r = amend(200, { budget_ok: true, budget_reason: 'More again' });
check('block: raising it further is stopped (no going ahead)', r.ok && r.data.budgetCheck && r.data.budgetCheck.canGo === false && Store.find('purchase.po_amendment', a => a.purchase_order_id === po.id).length === 1, r.ok ? r.data.budgetCheck : r);
r = amend(100);
check('lowering the order is never stopped', r.ok && !r.data.budgetCheck && Store.find('purchase.po_amendment', a => a.purchase_order_id === po.id).length === 2, r.ok ? r.data.result : r);
done();
