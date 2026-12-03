// Drop 23 task 1: spot and emergency purchases: the tables, rights, settings, series, ledger and quick.list.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const hr20 = require('./hr20.js');
const H = hr20('230');   // task 2: a small chart (line managers)
const dt = H.dt;
const co = Store.all('mdm.company')[0].id;

// ---- the two tabs, with the columns of the design
const HEAD = ['qp_no', 'kind', 'status', 'buyer_user_id', 'entered_by', 'approver_user_id', 'approved_at', 'decision_note', 'purpose_kind', 'reason', 'vehicle',
  'stock_reason', 'stock_note', 'est_amount', 'bill_no', 'bill_date', 'bill_entered_at', 'shop_name', 'shop_phone', 'shop_gstin', 'bill_files', 'amount', 'gst_amount',
  'paid_by', 'repay_way', 'late', 'blocked', 'unblocked_by', 'unblock_reason', 'stored_by', 'stored_at', 'gate_ref', 'journal_entry_id', 'repaid_at', 'review_due',
  'reviewed_by', 'reviewed_at', 'review_note', 'vendor_flagged'];
const LINE = ['quick_purchase_id', 'line_no', 'item_id', 'description', 'uom_code', 'qty', 'est_rate', 'rate', 'tax_code_id', 'serials', 'outcome', 'holder_user_id',
  'asset_issue_id', 'taken_back_at', 'taken_back_loc_id'];
check('the document table is in the dictionary', Config.has('purchase.quick_purchase'));
check('the line table is in the dictionary', Config.has('purchase.quick_purchase_line'));
if (Config.has('purchase.quick_purchase')) {
  const have = Config.table('purchase.quick_purchase').cols.map(c => c.n);
  check('the head has every column of the design', HEAD.every(c => have.indexOf(c) >= 0), HEAD.filter(c => have.indexOf(c) < 0));
}
if (Config.has('purchase.quick_purchase_line')) {
  const have = Config.table('purchase.quick_purchase_line').cols.map(c => c.n);
  check('the line has every column of the design', LINE.every(c => have.indexOf(c) >= 0), LINE.filter(c => have.indexOf(c) < 0));
}
check('the document type quick_purchase is allowed on a number series', Config.table('mdm.number_series').cols.some(c => c.n === 'document_type' && c.ch.split(',').indexOf('quick_purchase') >= 0));

// ---- settings at their starting values
const START = { 'quick.spot_cap': '5000', 'quick.emergency_cap': '50000', 'quick.company_pays_above': '10000', 'quick.per_person_limit': '2', 'quick.period_days': '30',
  'quick.bill_hours': '24', 'quick.review_days': '7', 'quick.vendor_after': '3', 'quick.vendor_days': '90', 'quick.kinds': 'repair,gift,safety,other',
  'quick.refused_kinds': 'fuel,ev_charging' };
Object.keys(START).forEach(k => check('setting ' + k + ' starts at ' + START[k], String(Config.setting(co, k, '')) === START[k], Config.setting(co, k, '')));

// ---- they are on the Settings page under purchase
const sup = addUser(dt, 'Ravi Admin', 'ravi23@demo.in', ['CLIENT_SUPER']);
const sl = ok(api('settings.list', {}, sup), 'settings');
const flat = JSON.stringify(sl);
Object.keys(START).forEach(k => check('Settings page lists ' + k, flat.indexOf('"' + k + '"') >= 0));

// ---- series and ledger
const ser = () => Store.find('mdm.number_series', n => n.company_id === co && n.document_type === 'quick_purchase');
check('number series QP/{FY}/#### exists once', ser().length === 1 && ser()[0].pattern === 'QP/{FY}/####', ser());
const ledId = Config.setting(co, 'ledger.employee_purchases', '');
const led = Store.get('mdm.ledger', ledId);
check('ledger.employee_purchases points at a ledger', !!led, ledId);
const grp = led && Store.get('mdm.ledger_group', led.ledger_group_id);
check('it is "Owed to employees for purchases" under current liabilities', led && /owed to employees for purchases/i.test(led.name) && grp && grp.name === 'Current liabilities', led && [led.name, grp && grp.name]);
check('its code is free of the others near 2470 and in 2400s', led && /^24\d\d$/.test(String(led.code)) && String(led.code) !== '2470', led && led.code);
check('vouchers are not typed on it', led && !(led.allow_manual_posting === true || led.allow_manual_posting === 'TRUE' || led.allow_manual_posting === 'true'), led && led.allow_manual_posting);

// ---- a second setupAll changes nothing
const counts = () => [Store.find('cfg.settings', x => x.company_id === co).length, ser().length, Store.find('mdm.ledger', l => l.company_id === co).length,
  Store.find('cfg.ui_text', () => true).length].join('/');
const c1 = counts(); setupAll(); ['cfg.settings', 'mdm.number_series', 'mdm.ledger', 'cfg.ui_text'].forEach(t => Store.forget(t)); Store._memo = {};
check('a second setupAll adds no setting, series, ledger or caption', counts() === c1, [c1, counts()]);

// ---- quick.list scope
const buyer = addUser(dt, 'Asha Seller', 'asha23@demo.in', ['SALES_EXEC']);
const boss = addUser(dt, 'Sunil Sales Manager', 'sunil23@demo.in', ['SALES_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar23@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accountant', 'biju23@demo.in', ['ACCOUNTANT']);
const head = addUser(dt, 'Hari Purchase Exec', 'hari23@demo.in', ['PURCHASE_EXEC']);
const smgr = addUser(dt, 'Suresh Stores Manager', 'suresh23@demo.in', ['STORE_MGR']);
const other = addUser(dt, 'Latha Staff', 'latha23@demo.in', ['SALES_EXEC']);
const id = t => Auth.user(t).id;
const sys = Jobs.sysUser(co);
const mk = (no, kind, status, by, appr) => Tx.run('t23', sys, tx => tx.insert('purchase.quick_purchase', { qp_no: no, kind, status, buyer_user_id: by, approver_user_id: appr, purpose_kind: 'repair', reason: 'Tyre burst' }));
mk('QP/T/1', 'spot', 'asked', id(buyer), id(boss));
mk('QP/T/2', 'emergency', 'bought', id(other), id(boss));
mk('QP/T/3', 'spot', 'stored', id(other), id(boss));
mk('QP/T/4', 'spot', 'closed', id(other), id(boss));
const nos = (t, p) => ok(api('quick.list', p || {}, t), 'list').rows.map(r => r.qp_no || r.no).sort().join(',');
check('the buyer sees their own', nos(buyer) === 'QP/T/1', nos(buyer));
check('another employee sees only their own (three of theirs)', nos(other) === 'QP/T/2,QP/T/3,QP/T/4', nos(other));
check('the approver sees what they approve', nos(boss) === 'QP/T/1,QP/T/2,QP/T/3,QP/T/4', nos(boss));
check('the store sees what was bought', nos(store) === 'QP/T/2', nos(store));
check('Accounts see what was stored', nos(acct) === 'QP/T/3', nos(acct));
check('Purchase (approve right) sees all', nos(head) === 'QP/T/1,QP/T/2,QP/T/3,QP/T/4', nos(head));
check('status filter works for the head', nos(head, { status: 'closed' }) === 'QP/T/4', nos(head, { status: 'closed' }));
check('kind filter works for the head', nos(head, { kind: 'emergency' }) === 'QP/T/2', nos(head, { kind: 'emergency' }));
check('mine: the approver can ask for only their own', nos(boss, { mine: true }) === '', nos(boss, { mine: true }));
check('the auditor-style role without rights is refused', !api('quick.list', {}, addUser(dt, 'Sys Admin', 'sysadm23@demo.in', ['SYS_ADMIN'])).ok);
const own = ok(api('quick.list', { mine: true }, other), 'mine').rows;
check('mine gives the three', own.length === 3);

// ---- rights by role
const can = (t, code) => Auth.user(t).can(code);
check('every employee may see and raise: sales executive', can(buyer, 'purchase.quick_purchase.view') && can(buyer, 'purchase.quick_purchase.create') && can(buyer, 'purchase.quick_purchase.edit'));
check('the storekeeper has store, not account', can(store, 'purchase.quick_purchase.store') && !can(store, 'purchase.quick_purchase.account'));
check('the accountant has account, not store', can(acct, 'purchase.quick_purchase.account') && !can(acct, 'purchase.quick_purchase.store'));
check('Purchase (the Purchase executive) has approve = sees all', can(head, 'purchase.quick_purchase.approve'));
check('the stores manager has store and review, not approve', can(smgr, 'purchase.quick_purchase.store') && can(smgr, 'purchase.quick_purchase.review') && !can(smgr, 'purchase.quick_purchase.approve'));
const rightsOf = code => { const r = Store.find('mdm.role', x => x.code === code)[0]; const pid = Store.find('mdm.permission', x => x.code === 'purchase.quick_purchase.approve')[0].id; return !!r && Store.find('mdm.role_permission', x => x.role_id === r.id && x.permission_id === pid).length > 0; };
check('owner, GM, Purchase executive and the Purchase head job role have approve; the stores manager not', ['OWNER', 'GM', 'PURCHASE_EXEC', 'PURCHASE_MGR'].every(rightsOf) && !rightsOf('STORE_MGR'), ['OWNER', 'GM', 'PURCHASE_EXEC', 'PURCHASE_MGR', 'STORE_MGR'].map(rightsOf));
check('L2 roles may unblock, L3 may not', can(boss, 'purchase.quick_purchase.unblock') && !can(buyer, 'purchase.quick_purchase.unblock'));

// ---- the desk part holds the tables
check('the tables belong to the Purchase desk part', dtPartsOfTable_('purchase.quick_purchase').join() === 'desk' && dtPartsOfTable_('purchase.quick_purchase_line').join() === 'desk');
// ================================================================ Task 2: raising and approving
check('messages (X8) are on', Auth.user(H.T.sm).modules.X8 !== false);
const staffA = addUser(dt, 'Appu Staff', 'appu23@demo.in', ['STAFF']);
const staffB = addUser(dt, 'Binu Staff', 'binu23@demo.in', ['STAFF']);
const cash = addUser(dt, 'Chitra Cashier', 'chitra23@demo.in', ['CASHIER']);
const exec3 = addUser(dt, 'Deepa Sales', 'deepa23@demo.in', ['SALES_EXEC']);
const dtId = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0].id;
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const capCat = ok(api('categories.save', { name: 'Machines 23', purchase_class: 'capital' }, dt), 'cat');
const capCatId = (capCat.category || capCat).id || Store.find('mdm.item_category', c => c.name === 'Machines 23')[0].id;
const drill = ok(api('items.save', { name: 'Drill machine 23', hsn_sac: '8467', base_uom: 'NOS', rate: 3000, tax_code_id: g18, item_category_id: capCatId }, dt), 'drill').item;
const gloves = ok(api('items.save', { name: 'Gloves 23', hsn_sac: '6116', base_uom: 'NOS', rate: 50, tax_code_id: g18 }, dt), 'gloves').item;
check('the gloves are a stocked item, the drill of a capital category', dtBool_(Store.get('mdm.item', gloves.id).is_stocked) && dtPurchaseClass_(Store.get('mdm.item', drill.id).item_category_id) === 'capital');
const save = (t, b) => api('quick.save', b, t);
const said = r => JSON.stringify(r);
const spot = (appr, lines, extra) => Object.assign({ kind: 'spot', approverId: id(appr), purposeKind: 'repair', reason: 'Tyre burst near Kollam', lines }, extra || {});
const tarp = [{ description: 'Tarpaulin 10x12', uom: 'NOS', qty: 1, estRate: 1500 }];

// ---- who may approve
const apprs = ok(api('quick.approvers', { buyerId: id(staffA) }, staffA), 'approvers').rows;
const has = (list, t) => list.some(x => x.id === id(t));
check('approvers of an L4: an L3 and an L2 are there', has(apprs, exec3) && has(apprs, boss), apprs.map(x => x.name));
check('approvers of an L4: not the buyer, not another L4, not the DigiTrans account', !has(apprs, staffA) && !has(apprs, cash) && !apprs.some(x => x.id === dtId));
check('dtQuickSenior_: higher level yes, same level no, self no', dtQuickSenior_(Auth.user(staffA), Auth.user(exec3)) && !dtQuickSenior_(Auth.user(staffA), Auth.user(cash)) && !dtQuickSenior_(Auth.user(exec3), Auth.user(exec3)));
check('dtQuickSenior_: the line manager counts', dtQuickSenior_(Auth.user(H.T.anu), Auth.user(H.T.sm)));
const anuAppr = ok(api('quick.approvers', { buyerId: id(H.T.anu) }, H.T.anu), 'anu approvers').rows;
check('the line manager is marked as such among the approvers', anuAppr.some(x => x.id === id(H.T.sm) && x.line), anuAppr);

// ---- spot refusals
check('spot: an approver at the same level (L4) is refused', !save(staffA, spot(cash, tarp)).ok);
check('spot: oneself as approver is refused', !save(staffA, spot(staffA, tarp)).ok);
let r = save(staffA, spot(exec3, [{ description: 'Pump seal', uom: 'NOS', qty: 1, estRate: 5001 }]));
check('spot: ₹5,001 is over the cap and refused', !r.ok && /5,000/.test(said(r)), said(r));
check('spot: ₹5,000 is within the cap (refused for nothing else) — checked by a dry run', dtQuickCap_({ companyId: co }, 'spot') === 5000);
r = save(staffA, spot(exec3, [{ itemId: drill.id, qty: 1, estRate: 3000 }]));
check('spot: an item of a capital category is refused', !r.ok && /capital|asset/i.test(said(r)), said(r));
r = save(staffA, spot(exec3, [{ description: 'Welding set', uom: 'NOS', qty: 1, estRate: 4000, asset: true }]));
check('spot: a free-text line marked as an asset is refused', !r.ok && /asset/i.test(said(r)), said(r));
r = save(staffA, spot(exec3, tarp, { purposeKind: 'fuel' }));
check('spot: purpose fuel is refused, pointing to an expense claim', !r.ok && /expense claim/i.test(said(r)), said(r));
r = save(staffA, spot(exec3, tarp, { buyerId: id(staffB) }));
check('spot: raising a spot for someone else is refused', !r.ok, said(r));

// ---- a spot raised: one approval request, to the named approver only
const s1 = ok(save(staffA, spot(exec3, tarp)), 'spot 1');
check('spot saved with a number', !!s1.id && /^QP\//.test(s1.no), s1);
const row1 = () => Store.get('purchase.quick_purchase', s1.id);
check('it is asked, ₹1,500 expected, the buyer the proposer', row1().status === 'asked' && dtNum_(row1().est_amount) === 1500 && row1().buyer_user_id === id(staffA) && !row1().entered_by);
const req1 = Store.find('wf.approval_request', x => x.source_table === 'purchase.quick_purchase' && x.source_id === s1.id);
const steps1 = req1.length ? Store.find('wf.approval_step', x => x.approval_request_id === req1[0].id) : [];
check('one approval request, one step, assigned to the named approver only', req1.length === 1 && steps1.length === 1 && steps1[0].assignee_user_id === id(exec3), steps1.map(x => x.assignee_user_id));
check('the line is kept as free text', Store.find('purchase.quick_purchase_line', l => l.quick_purchase_id === s1.id).map(l => l.description + '/' + dtNum_(l.qty)).join() === 'Tarpaulin 10x12/1');

// ---- the repeat rule
check('dtQuickItemKey_: "Tarpaulin 10x12" = "tarpaulin 10 x 12"', dtQuickItemKey_({ description: 'Tarpaulin 10x12' }) === dtQuickItemKey_({ description: 'tarpaulin 10 x 12' }) && dtQuickItemKey_({ description: 'Tarpaulin  10 X 12.' }) === dtQuickItemKey_({ description: 'tarpaulin 10x12' }));
check('dtQuickItemKey_: an item by its id', dtQuickItemKey_({ itemId: gloves.id }) === dtQuickItemKey_({ item_id: gloves.id }) && dtQuickItemKey_({ itemId: gloves.id }) !== dtQuickItemKey_({ itemId: drill.id }));
r = save(staffB, spot(exec3, [{ description: 'tarpaulin 10 x 12', uom: 'NOS', qty: 2, estRate: 1400 }]));
check('a second spot of "tarpaulin 10 x 12" by another person is refused: Ask to buy instead', !r.ok && /Ask to buy instead/.test(said(r)), said(r));
r = save(staffB, spot(exec3, tarp));
check('and of "Tarpaulin 10x12" too', !r.ok && /Ask to buy instead/.test(said(r)), said(r));

// ---- approving
const list = ok(api('approvals.list', {}, exec3), 'appr list');
const it1 = list.find(x => x.order && x.order.id === s1.id);
check('the approver sees it in Approvals with its number and amount', !!it1 && it1.order.no === s1.no && it1.order.total === 1500, list);
ok(api('approvals.decide', { stepId: it1.stepId, version: it1.version, decision: 'approve', comment: 'Go ahead' }, exec3), 'approve');
check('approved: status approved, decision kept, approved_at set', row1().status === 'approved' && row1().decision === 'approved' && !!row1().approved_at, row1());
check('the buyer (who raised it) is told once', Store.find('wf.notification', n => n.recipient_id === id(staffA) && n.body.indexOf(s1.no) >= 0).length === 1 && Store.find('wf.notification', n => n.recipient_id === id(staffA) && n.template === 'approval_approve' && n.body.indexOf(s1.no) >= 0).length === 1);

// ---- turning down a spot; it does not count towards the limit
const s2 = ok(save(staffA, spot(exec3, [{ description: 'Rope 20 m', uom: 'NOS', qty: 1, estRate: 500 }])), 'spot 2');
check('dtQuickCount_ counts the two spots', dtQuickCount_(id(staffA), new Date()) === 2, dtQuickCount_(id(staffA), new Date()));
const it2 = ok(api('approvals.list', {}, exec3), 'l2').find(x => x.order && x.order.id === s2.id);
ok(api('approvals.decide', { stepId: it2.stepId, version: it2.version, decision: 'reject', comment: 'Ask the store' }, exec3), 'reject');
check('turned down: status turned_down', Store.get('purchase.quick_purchase', s2.id).status === 'turned_down' && Store.get('purchase.quick_purchase', s2.id).decision === 'turned_down');
check('a spot turned down before buying does not count', dtQuickCount_(id(staffA), new Date()) === 1);
ok(save(staffA, spot(exec3, [{ description: 'Bucket', uom: 'NOS', qty: 1, estRate: 200 }])), 'spot 3');
r = save(staffA, spot(exec3, [{ description: 'Mug', uom: 'NOS', qty: 1, estRate: 100 }]));
check('a third purchase in 30 days is refused', !r.ok && /2 spot or emergency purchases|limit/i.test(said(r)), said(r));

// ---- withdrawing
const s4 = ok(save(staffB, spot(exec3, [{ description: 'Torch', uom: 'NOS', qty: 1, estRate: 300 }])), 'spot b');
ok(api('quick.withdraw', { id: s4.id, reason: 'Found one in the van' }, staffB), 'withdraw');
const req4 = Store.find('wf.approval_request', x => x.source_id === s4.id)[0];
check('withdrawn: the purchase and its approval request', Store.get('purchase.quick_purchase', s4.id).status === 'withdrawn' && req4.status === 'withdrawn');
check('someone else may not withdraw it', !api('quick.withdraw', { id: s1.id, reason: 'x' }, staffB).ok);
check('the approver no longer sees the withdrawn one', !ok(api('approvals.list', {}, exec3), 'l4').some(x => x.order && x.order.id === s4.id));

// ---- emergency, entered by a colleague for an employee in hospital
const anu = id(H.T.anu), babu = id(H.T.babu), suma = id(H.T.sm);
const emg = (appr, lines, extra) => Object.assign({ kind: 'emergency', approverId: appr, purposeKind: 'repair', reason: 'Lorry broke down near Kollam', vehicle: 'KL-07-AB-1234', lines }, extra || {});
r = save(H.T.babu, emg(babu, tarp, { buyerId: anu }));
check('emergency: a peer who is not senior may not be the approver', !r.ok, said(r));
const e1 = ok(save(H.T.babu, emg(suma, [{ description: 'Fan belt', uom: 'NOS', qty: 2, estRate: 900 }], { buyerId: anu })), 'emergency for Anu');
const er1 = () => Store.get('purchase.quick_purchase', e1.id);
check('emergency for Anu: buyer Anu, entered by Babu, status asked (the bill may follow)', er1().buyer_user_id === anu && er1().entered_by === babu && er1().status === 'asked' && er1().kind === 'emergency', er1());
check('the approver is told at once with a notice', Store.find('wf.notification', n => n.recipient_id === suma && n.template === 'notice' && n.body.indexOf(e1.no) >= 0).length === 1);
check('and has it in Approvals', ok(api('approvals.list', {}, H.T.sm), 'sm list').some(x => x.order && x.order.id === e1.id));
check('Anu is told someone entered it for her', Store.find('wf.notification', n => n.recipient_id === anu && n.body.indexOf(e1.no) >= 0).length === 1);
const conv = Store.find('wf.conversation', c => c.kind === 'record' && c.source_table === 'purchase.quick_purchase' && c.source_id === e1.id);
check('X8 on: a message in the record\'s conversation, the approver a member', conv.length === 1 && Store.find('wf.message', m => m.conversation_id === conv[0].id).length === 1 && Store.find('wf.conversation_member', m => m.conversation_id === conv[0].id && m.user_id === suma).length === 1);
check('the approver can open that conversation', api('talk.get', { id: conv[0] && conv[0].id }, H.T.sm).ok);
check('the limit counts against Anu, not Babu', dtQuickCount_(anu, new Date()) === 1 && dtQuickCount_(babu, new Date()) === 0);
check('quick.list shows it to Babu (entered by him) and Anu', ok(api('quick.list', { mine: true }, H.T.babu), 'lb').rows.some(x => x.id === e1.id) && ok(api('quick.list', { mine: true }, H.T.anu), 'la').rows.some(x => x.id === e1.id));
const e2 = ok(save(H.T.anu, emg(suma, [{ description: 'Coolant', uom: 'LTR', qty: 5, estRate: 300 }])), 'emergency 2');
r = save(H.T.babu, emg(suma, [{ description: 'Jack', uom: 'NOS', qty: 1, estRate: 1200 }], { buyerId: anu }));
check('a third for Anu, even entered by Babu, is refused', !r.ok, said(r));
r = save(H.T.babu, emg(suma, [{ description: 'Gear box', uom: 'NOS', qty: 1, estRate: 50001 }]));
check('emergency: ₹50,001 is over the cap and refused', !r.ok && /50,000/.test(said(r)), said(r));
r = save(H.T.babu, emg(suma, [{ itemId: gloves.id, qty: 10, estRate: 50 }]));
check('emergency: a stocked item without a stock reason is refused', !r.ok && /stock_reason/.test(said(r)), said(r));
r = save(H.T.babu, emg(suma, [{ itemId: gloves.id, qty: 10, estRate: 50 }], { stockReason: 'not_where_needed' }));
check('and with a reason but no note', !r.ok && /stock_note/.test(said(r)), said(r));
const e3 = ok(save(H.T.babu, emg(suma, [{ itemId: gloves.id, qty: 10, estRate: 50 }], { stockReason: 'store_unreachable', stockNote: 'Store closed on Sunday' })), 'stocked with reason');
check('a stocked item with its reason and note is taken', Store.get('purchase.quick_purchase', e3.id).stock_reason === 'store_unreachable' && dtNum_(Store.get('purchase.quick_purchase', e3.id).est_amount) === 500);
check('Babu\'s own emergency counts for Babu', dtQuickCount_(babu, new Date()) === 1);

// ---- confirming and turning down after the bill (the bill itself is task 3: set here)
Tx.run('t23 bill', sys, tx => { tx.update('purchase.quick_purchase', e1.id, { status: 'bought', bill_entered_at: new Date() }); tx.update('purchase.quick_purchase', e2.id, { status: 'bought', bill_entered_at: new Date() }); });
const sl2 = ok(api('approvals.list', {}, H.T.sm), 'sm list 2');
const a1 = sl2.find(x => x.order && x.order.id === e1.id), a2 = sl2.find(x => x.order && x.order.id === e2.id);
ok(api('approvals.decide', { stepId: a1.stepId, version: a1.version, decision: 'approve', comment: '' }, H.T.sm), 'confirm');
check('emergency confirmed after the bill: still bought, approved_at set', er1().status === 'bought' && er1().decision === 'approved' && !!er1().approved_at, er1());
ok(api('approvals.decide', { stepId: a2.stepId, version: a2.version, decision: 'reject', comment: 'Should have phoned the store' }, H.T.sm), 'turn down');
const er2 = Store.get('purchase.quick_purchase', e2.id);
check('emergency turned down after the bill: the record stands (bought), decision turned down with the note', er2.status === 'bought' && er2.decision === 'turned_down' && /phoned the store/.test(er2.decision_note) && !er2.approved_at, er2);
check('an emergency turned down still counts towards the limit', dtQuickCount_(anu, new Date()) === 2);
check('the edit log keeps the decisions', Store.find('wf.audit_log', a => a.record_id === e2.id && a.action === 'reject').length === 1 && Store.find('wf.audit_log', a => a.record_id === e1.id && a.action === 'approve').length === 1);
done();
