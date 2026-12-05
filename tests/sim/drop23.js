// Drop 23 task 1: spot and emergency purchases: the tables, rights, settings, series, ledger and quick.list.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const hr20 = require('./hr20.js');
const H = hr20('230');   // task 2: a small chart (line managers)
const dt = H.dt;
const co = Store.all('mdm.company')[0].id;
{ const sr = Store.find('cfg.settings', x => x.company_id === co && x.key === 'quick.no_approver_levels')[0]; Store.apply('cfg.settings', [], [{ id: sr.id, row: Object.assign({}, sr, { value: 'none' }) }]); Store.forget('cfg.settings'); Store._memo = {}; }   // Drop 23.2: these checks are of the approver's path, so every level needs one here (drop232.js tests L1 and L2 without)

// ---- the two tabs, with the columns of the design
const HEAD = ['qp_no', 'kind', 'status', 'buyer_user_id', 'entered_by', 'approver_user_id', 'approved_at', 'decision_note', 'purpose_kind', 'reason', 'asset_id', 'asset_note',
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
check('the tables belong to the Purchase desk part, and (Task 5: the Accounts step) to bills and accounts', dtPartsOfTable_('purchase.quick_purchase').join() === 'desk,bills,accounts' && dtPartsOfTable_('purchase.quick_purchase_line').join() === 'desk,bills,accounts', dtPartsOfTable_('purchase.quick_purchase'));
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
const spot = (appr, lines, extra) => Object.assign({ kind: 'spot', approverId: id(appr), purposeKind: 'repair', assetNote: 'Site generator', reason: 'Tyre burst near Kollam', lines }, extra || {});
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
const emg = (appr, lines, extra) => Object.assign({ kind: 'emergency', approverId: appr, purposeKind: 'repair', assetNote: 'Site generator', reason: 'Lorry broke down near Kollam', lines }, extra || {});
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
// ================================================================ Task 3: the bill, lateness and the block
const staffC = addUser(dt, 'Chitti Staff', 'chitti23@demo.in', ['STAFF']);
const staffD = addUser(dt, 'Dinu Staff', 'dinu23@demo.in', ['STAFF']);
const staffE = addUser(dt, 'Elsa Staff', 'elsa23@demo.in', ['STAFF']);
const staffF = addUser(dt, 'Femi Staff', 'femi23@demo.in', ['STAFF']);
const decideAs = (appr, qid, decision, comment) => { const it = ok(api('approvals.list', {}, appr), 'al').find(x => x.order && x.order.id === qid); return ok(api('approvals.decide', { stepId: it.stepId, version: it.version, decision, comment: comment || '' }, appr), 'decide'); };
const bf = q => { try { return JSON.parse(q.bill_files || '[]'); } catch (e) { return []; } };
const qrow = i => Store.get('purchase.quick_purchase', i);
const ago = (i, h) => { Store.apply('purchase.quick_purchase', [], [{ id: i, row: Object.assign({}, Store.get('purchase.quick_purchase', i), { created_at: new Date(Date.now() - h * 3600e3) }) }]); Store.forget('purchase.quick_purchase'); Store._memo = {}; };
const ymd = d => Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd');
const dayAgo = n => ymd(new Date(Date.now() - n * 864e5));
const bill = (t, qid, extra) => { const lns = Store.find('purchase.quick_purchase_line', l => l.quick_purchase_id === qid && !l.deleted_at).sort((a, b) => a.line_no - b.line_no);
  return api('quick.bill', Object.assign({ id: qid, billNo: 'B-' + qid.slice(0, 4), billDate: ymd(new Date()), shopName: 'Sree Hardware', shopPhone: '9847011111', amount: dtNum_(lns.reduce((a, l) => a + l.qty * l.est_rate, 0)), gstAmount: 0, paidBy: 'employee',
    lines: lns.map(l => ({ id: l.id, rate: l.est_rate })) }, extra || {}), t); };
const notes = (uid, no) => Store.find('wf.notification', n => n.recipient_id === uid && n.body.indexOf(no) >= 0);
const pdf3 = nm => ({ dataUrl: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 ' + nm).toString('base64'), name: nm + '.pdf' });

// ---- a spot: only after the approval, never dated before it
const sp = ok(save(staffC, spot(exec3, [{ description: 'Gate hinge', uom: 'NOS', qty: 2, estRate: 400 }])), 'spot 3a');
check('a spot bill before the approval is refused', !bill(staffC, sp.id).ok);
decideAs(exec3, sp.id, 'approve');
check('a spot bill dated before the approval day is refused', !bill(staffC, sp.id, { billDate: dayAgo(1) }).ok);
check('a bill dated in the future is refused', !bill(staffC, sp.id, { billDate: ymd(new Date(Date.now() + 3 * 864e5)) }).ok);
check('a colleague who is neither buyer, approver nor the one who entered it is refused', !bill(staffD, sp.id).ok);
check('missing shop, number or an amount that does not add up are refused', !bill(staffC, sp.id, { shopName: '' }).ok && !bill(staffC, sp.id, { billNo: '' }).ok && !bill(staffC, sp.id, { amount: 900 }).ok);
check('paid_by must be employee or company', !bill(staffC, sp.id, { paidBy: 'cash' }).ok);
check('a GSTIN that fails its check is refused', !bill(staffC, sp.id, { shopGstin: '32AAAAA0000A1Z9' }).ok);
r = bill(staffC, sp.id, { billDate: ymd(new Date()), lines: Store.find('purchase.quick_purchase_line', l => l.quick_purchase_id === sp.id).map(l => ({ id: l.id, rate: 410, serials: 'S1, S2' })), amount: 820, files: [pdf3('hinge bill')] });
check('a spot bill on the approval day by its buyer is taken: bought', r.ok && qrow(sp.id).status === 'bought', said(r));
const sr = qrow(sp.id);
check('the bill is kept: number, shop, amount, entered time, one file, not late, not blocked', sr.bill_no === 'B-' + sp.id.slice(0, 4) && sr.shop_name === 'Sree Hardware' && dtNum_(sr.amount) === 820 && !!sr.bill_entered_at && !dtBool_(sr.late) && !dtBool_(sr.blocked) && sr.paid_by === 'employee' && bf(sr).length === 1, sr);
check('the line keeps its rate and serials', Store.find('purchase.quick_purchase_line', l => l.quick_purchase_id === sp.id).every(l => dtNum_(l.rate) === 410 && l.serials === 'S1, S2'));
check('the store is told the bill is in', Store.find('wf.notification', n => n.recipient_id === id(store) && n.body.indexOf(sp.no) >= 0).length === 1);
check('a second bill on the same purchase is refused', !bill(staffC, sp.id).ok);
const fo = ok(api('quick.file', { id: sp.id, fileId: (bf(sr)[0] || {}).fileId }, staffC), 'file');
check('the buyer opens the bill file; the approver and the store too', /^data:application\/pdf/.test(fo.dataUrl) && api('quick.file', { id: sp.id, fileId: (bf(sr)[0] || {}).fileId }, exec3).ok && api('quick.file', { id: sp.id, fileId: (bf(sr)[0] || {}).fileId }, store).ok);
check('a stranger may not open it', !api('quick.file', { id: sp.id, fileId: (bf(sr)[0] || {}).fileId }, staffD).ok);
const qf = Store.find('wf.audit_log', a => a.record_id === sp.id);
check('the edit log has the bill', qf.length > 0);

// ---- the approver enters the bill; GSTIN with a good check character
const sp2 = ok(save(staffD, spot(exec3, [{ description: 'Cable ties', uom: 'NOS', qty: 10, estRate: 20 }])), 'spot 3b');
decideAs(exec3, sp2.id, 'approve');
const g15 = (() => { const b = '32ABCDE1234F1Z'; return b + dtGstinCheck_(b + '0'); })();
r = bill(exec3, sp2.id, { shopGstin: g15, taxInvoice: true });
check('the approver may enter the bill, with a valid GSTIN', r.ok && qrow(sp2.id).shop_gstin === g15, said(r));

// ---- an emergency: the bill may be dated before the record; paid_by forced above ₹10,000
const em = ok(save(staffE, emg(id(exec3), [{ description: 'Hydraulic hose', uom: 'NOS', qty: 1, estRate: 12000 }])), 'emergency 3a');
r = bill(staffE, em.id, { paidBy: 'employee', billDate: dayAgo(1) });
check('above ₹10,000 the bill must say the company pays', !r.ok && /company/i.test(said(r)), said(r));
r = bill(staffE, em.id, { paidBy: 'company', billDate: dayAgo(1) });
check('an emergency bill dated the day before raising is accepted (from asked, not yet confirmed)', r.ok && qrow(em.id).status === 'bought' && ymd(new Date(qrow(em.id).bill_date)) === dayAgo(1), said(r));
check('within the hours: not late, not blocked; paid by the company', !dtBool_(qrow(em.id).late) && !dtBool_(qrow(em.id).blocked) && qrow(em.id).paid_by === 'company');

// ---- a late emergency bill: taken, marked, the block and who is told
const e3late = e3.id;
ago(e3late, 25);
const babuLine = Store.find('purchase.quick_purchase_line', l => l.quick_purchase_id === e3late)[0];
r = api('quick.bill', { id: e3late, billNo: 'LATE-1', billDate: ymd(new Date()), shopName: 'Joy Stores', amount: 500, gstAmount: 0, paidBy: 'employee', lines: [{ id: babuLine.id, rate: 50 }] }, H.T.anu);
check('a bill from a colleague is refused (Anu is not the buyer)', !r.ok);
r = api('quick.bill', { id: e3late, billNo: 'LATE-1', billDate: ymd(new Date()), shopName: 'Joy Stores', amount: 500, gstAmount: 0, paidBy: 'employee', lines: [{ id: babuLine.id, rate: 50 }] }, H.T.babu);
check('a bill 25 hours after raising is still taken', r.ok && qrow(e3late).status === 'bought', said(r));
check('it is marked late and blocked', dtBool_(qrow(e3late).late) && dtBool_(qrow(e3late).blocked), qrow(e3late));
check('the approver and the approver\'s line manager are told', notes(suma, qrow(e3late).qp_no).some(n => /late/i.test(n.body)) && notes(id(H.T.gm), qrow(e3late).qp_no).some(n => /late/i.test(n.body)));
check('dtQuickBlocked_ names the row', (dtQuickBlocked_(babu) || {}).id === e3late && dtQuickBlocked_(id(staffC)) === null);
r = save(H.T.babu, emg(suma, [{ description: 'Another belt', uom: 'NOS', qty: 1, estRate: 100 }]));
check('the buyer\'s next purchase is refused, naming the block', !r.ok && /until the late bill is reviewed/i.test(said(r)), said(r));
check('quick.list shows the block to the buyer', ok(api('quick.list', { mine: true }, H.T.babu), 'blk').rows.some(x => x.id === e3late && x.late && x.blocked));

// ---- lifting the block
r = api('quick.unblock', { id: e3late, reason: 'Store was shut' }, exec3);
check('an L3 may not lift the block', !r.ok);
r = api('quick.unblock', { id: e3late, reason: '' }, boss);
check('an L2 needs a reason', !r.ok);
r = api('quick.unblock', { id: e3late, reason: 'Phone was dead; bill came next morning' }, boss);
check('an L2 with a reason lifts it; who and why are kept', r.ok && !dtBool_(qrow(e3late).blocked) && qrow(e3late).unblocked_by === id(boss) && /Phone was dead/.test(qrow(e3late).unblock_reason), said(r));
check('the lifting is in the edit log', Store.find('wf.audit_log', a => a.record_id === e3late && a.action === 'release').length === 1);
check('the buyer is no longer blocked', dtQuickBlocked_(babu) === null && save(H.T.babu, emg(suma, [{ description: 'Another belt', uom: 'NOS', qty: 1, estRate: 100 }])).ok);
check('lifting a block that is not there is refused', !api('quick.unblock', { id: e3late, reason: 'again' }, boss).ok);

// ---- a bill photo that fails after the save: no half-saved bill (Review Focus 3)
const sp3 = ok(save(staffF, spot(exec3, [{ description: 'Door lock', uom: 'NOS', qty: 1, estRate: 900 }])), 'spot 3c');
decideAs(exec3, sp3.id, 'approve');
const quickFiles = () => { const root = dtDocsRoot_(), it = root.getFoldersByName('quick purchases'); if (!it.hasNext()) return 0; const f0 = it.next(), months = f0.getFolders(); let n = 0; while (months.hasNext()) { const fi = months.next().getFiles(); while (fi.hasNext()) { fi.next(); n++; } } return n; };
const before = quickFiles();
const oldNotify = dtNotify_; dtNotify_ = function () { throw new DtError('invalid', 'Drive went away'); };
r = bill(staffF, sp3.id, { files: [pdf3('lock bill')] });
dtNotify_ = oldNotify;
check('a save that fails after the files were filed: refused, status still approved, no bill kept', !r.ok && qrow(sp3.id).status === 'approved' && !qrow(sp3.id).bill_no && !qrow(sp3.id).bill_files, said(r));
check('and the filed photo was binned', quickFiles() === before, [before, quickFiles()]);
r = bill(staffF, sp3.id, { files: [pdf3('lock bill')] });
check('the bill then goes in once', r.ok && quickFiles() === before + 1, said(r));
const sp4 = ok(save(staffD, spot(exec3, [{ description: 'Chalk', uom: 'NOS', qty: 1, estRate: 50 }])), 'spot 3d'); decideAs(exec3, sp4.id, 'approve');
check('a file that is not a PDF or photo is refused', !bill(staffD, sp4.id, { files: [{ dataUrl: 'data:text/plain;base64,aGk=', name: 'x.txt' }] }).ok && qrow(sp4.id).status === 'approved');

// ---- the nightly reminder at 20 hours
const staffG = addUser(dt, 'Gopi Staff', 'gopi23@demo.in', ['STAFF']);
const rem = ok(save(staffG, emg(id(exec3), [{ description: 'Tow rope', uom: 'NOS', qty: 1, estRate: 700 }])), 'emergency 3r');
const fresh = ok(save(staffC, emg(id(exec3), [{ description: 'Wiper', uom: 'NOS', qty: 1, estRate: 300 }])), 'emergency 3f');
ago(rem.id, 21);
dtQuickNightly_(sys);
const hear = (uid, no) => Store.find('wf.notification', n => n.recipient_id === uid && n.body.indexOf(no) >= 0 && /bill/i.test(n.body) && n.body.indexOf('entered') < 0).length;
check('at 21 hours without a bill the buyer and the approver are told', hear(id(staffG), rem.no) === 1 && hear(id(exec3), rem.no) === 1, [hear(id(staffG), rem.no), hear(id(exec3), rem.no)]);
check('a purchase raised minutes ago is not reminded', hear(id(staffC), fresh.no) === 0);
check('a purchase with its bill is not reminded', hear(id(staffE), em.no) === 0);
dtQuickNightly_(sys);
check('a second run tells nobody again', hear(id(staffG), rem.no) === 1 && hear(id(exec3), rem.no) === 1);
check('the nightly and the dispatcher run the step', /dtQuickNightly_/.test(require('fs').readFileSync(require('path').join(__dirname, '../../src/Setup.gs'), 'utf8')));

// ---- approvals.decide: the quick right is only for quick purchases
check('plain staff do not hold the ordinary approve right', !Auth.user(staffA).can('wf.approval_request.approve') && Auth.user(staffA).can('purchase.quick_purchase.create'));
const staffH = addUser(dt, 'Hari Staff', 'hariq23@demo.in', ['STAFF']);
const spH = ok(save(staffH, spot(exec3, [{ description: 'Nails', uom: 'KGS', qty: 1, estRate: 80 }])), 'spot 3h');
const rqH = Store.find('wf.approval_request', x => x.source_id === spH.id)[0], stH = Store.find('wf.approval_step', x => x.approval_request_id === rqH.id)[0];
Store.apply('wf.approval_request', [], [{ id: rqH.id, row: Object.assign({}, rqH, { source_table: 'purchase.purchase_request' }) }]);
Store.apply('wf.approval_step', [], [{ id: stH.id, row: Object.assign({}, stH, { assignee_user_id: id(staffA) }) }]);
Store.forget('wf.approval_request'); Store.forget('wf.approval_step'); Store._memo = {};
const fake = Store.get('wf.approval_step', stH.id);
r = api('approvals.decide', { stepId: fake.id, version: fake.version, decision: 'approve', comment: '' }, staffA);
check('a holder of only the quick right cannot decide another document', !r.ok && /no_access|access/i.test(said(r)), said(r));
// ---- Task 4: the store entry and who holds what
const staffS = addUser(dt, 'Sini Staff', 'sini23@demo.in', ['STAFF']);
const spotBought = (buyerTok, lines, approver) => { const q = ok(save(buyerTok, spot(approver || exec3, lines)), 'spot t4'); decideAs(approver || exec3, q.id, 'approve'); ok(bill(buyerTok, q.id), 'bill t4'); return q.id; };
const lineOf = qid => Store.find('purchase.quick_purchase_line', l => l.quick_purchase_id === qid && !l.deleted_at).sort((a, b) => a.line_no - b.line_no);
const qS = spotBought(staffS, [{ description: 'Cordless drill', uom: 'NOS', qty: 1, estRate: 2500 }, { description: 'Work gloves', uom: 'NOS', qty: 4, estRate: 50 }, { description: 'Spanner', uom: 'NOS', qty: 2, estRate: 100 }]);
const nStore = Store.find('wf.notification', n => n.recipient_id === id(store) && n.body.indexOf(qrow(qS).qp_no) >= 0).length;
check('the store was told when the bill went in', nStore === 1, nStore);
let ts = ok(api('quick.toStore', {}, store), 'toStore').rows.map(x => x.id);
check('quick.toStore lists the bought purchase for the store', ts.indexOf(qS) >= 0);
check('the buyer may not use quick.toStore', !api('quick.toStore', {}, staffS).ok);
check('Accounts may not store', !api('quick.store', { id: qS, lines: [] }, acct).ok);
const L = lineOf(qS), stockBefore = Store.find('purchase.stock_ledger', () => true).length;
const sline = (l, o) => Object.assign({ id: l.id, outcome: 'used' }, o || {});
r = api('quick.store', { id: qS, lines: [sline(L[0], { outcome: 'asset', holderId: id(H.T.anu) }), sline(L[1], { itemId: gloves.id, outcome: 'issued', holderId: id(staffS) })] }, store);
check('every line needs an outcome: a missing line is refused', !r.ok, said(r));
r = api('quick.store', { id: qS, lines: [sline(L[0], { outcome: 'asset', holderId: id(staffS) }), sline(L[1], { outcome: 'issued' }), sline(L[2])] }, store);
check('an asset must be held by someone with an employee record', !r.ok && qrow(qS).status === 'bought', said(r));
r = api('quick.store', { id: qS, lines: [sline(L[0], { outcome: 'xx', holderId: id(H.T.anu) }), sline(L[1]), sline(L[2])] }, store);
check('an unknown outcome is refused', !r.ok && qrow(qS).status === 'bought', said(r));
r = api('quick.store', { id: qS, gateRef: 'GATE-7', lines: [sline(L[0], { outcome: 'asset', holderId: id(H.T.anu), serials: 'DR-1001' }), sline(L[1], { itemId: gloves.id, outcome: 'issued' }), sline(L[2])] }, store);
check('the store enters it', r.ok && qrow(qS).status === 'stored' && qrow(qS).stored_by === id(store) && !!qrow(qS).stored_at && qrow(qS).gate_ref === 'GATE-7', said(r));
const L2 = lineOf(qS);
check('the free-text line is mapped to the item picked', L2[1].item_id === gloves.id);
check('an issued line with no holder named is held by the buyer', L2[1].outcome === 'issued' && L2[1].holder_user_id === id(staffS), L2[1]);
check('a used line records only (no holder needed)', L2[2].outcome === 'used' && !L2[2].asset_issue_id);
const ai = Store.get('hr.asset_issue', L2[0].asset_issue_id);
check('an asset line made an HR asset row for the holder\'s employee record', !!ai && ai.employee_id === H.E.anu.id && ai.status === 'with_employee' && /Cordless drill/.test(ai.description) && ai.identifier === 'DR-1001', ai);
check('the serial numbers are kept on the line', L2[0].serials === 'DR-1001');
check('storing moved no stock', Store.find('purchase.stock_ledger', () => true).length === stockBefore);
check('a purchase already stored cannot be stored again', !api('quick.store', { id: qS, lines: L2.map(l => sline(l)) }, store).ok);
check('it no longer waits for the store', ok(api('quick.toStore', {}, store), 'toStore').rows.map(x => x.id).indexOf(qS) < 0);
check('Accounts now see it (stored)', ok(api('quick.list', {}, acct), 'l').rows.some(x => x.id === qS));
// the asset shows in the holder\'s exit clearance
const sepR = api('exit.raise', { employeeId: H.E.anu.id, kind: 'resignation', reason: 'personal' }, H.hr);
const sepId = sepR.ok && (Store.find('hr.separation', x => x.employee_id === H.E.anu.id)[0] || {}).id;
check('(set-up) a separation is raised for the holder', !!sepId, said(sepR).slice(0, 300));
if (sepId) {
  const sd = Store.get('hr.separation', sepId);
  const dec = api('exit.decide', { id: sepId, version: sd.version, decision: 'approve', lastDay: dtYmdAdd_(dtExitToday_(), 40), noticeSettlement: 'waive', note: 'ok' }, H.owner);
  const eg = ok(api('exit.get', { id: sepId }, H.hr), 'exit.get');
  check('the quick asset is in the holder\'s exit clearance', eg.clearance.some(c => /Cordless drill/.test(c.item)), [said(dec).slice(0, 200), eg.clearance.map(c => c.item)]);
}
// a not-yet-bought purchase cannot be stored
const qNot = ok(save(staffS, spot(exec3, [{ description: 'Tape', uom: 'NOS', qty: 1, estRate: 40 }])), 'q not');
check('an unbilled purchase cannot be stored', !api('quick.store', { id: qNot.id, lines: lineOf(qNot.id).map(l => sline(l)) }, store).ok);
// take back
r = api('quick.takeBack', { lineId: L2[1].id, locId: dtDefaultLoc_(sys) }, store);
check('take-back is refused until Accounts have recorded the purchase', !r.ok && /account/i.test(said(r)) && !qrow(qS).closed_at, said(r));
r = api('quick.takeBack', { lineId: L2[2].id, locId: dtDefaultLoc_(sys) }, store);
check('only an issued line can be taken back', !r.ok);
check('Accounts may not take goods back (store job)', !api('quick.takeBack', { lineId: L2[1].id, locId: dtDefaultLoc_(sys) }, acct).ok);
// Accounts record it (Task 5): the booked ledger is on each line
r = api('quick.account', { id: qS }, acct);
check('Accounts record the stored purchase: accounted', r.ok && qrow(qS).status === 'accounted', said(r));
const expLed = Store.get('purchase.quick_purchase_line', L2[1].id).ledger_id;
check('the issued gloves line is booked to an expense ledger, its cost ₹200 kept', !!expLed && dtNum_(Store.get('purchase.quick_purchase_line', L2[1].id).cost) === 200 && expLed === dtExpenseLedger_(sys, Store.get('mdm.item', gloves.id)));
const loc4 = dtDefaultLoc_(sys);
r = api('quick.takeBack', { lineId: L2[1].id, locId: loc4 }, store);
const bal4 = Store.find('purchase.stock_balance', b => b.item_id === gloves.id && b.location_id === loc4).reduce((a, b) => a + dtNum_(b.on_hand), 0);
check('take-back of an issued line moves the quantity into the store at the bill\'s rate', r.ok && bal4 === 4, [said(r).slice(0, 300), bal4]);
const lT = Store.get('purchase.quick_purchase_line', L2[1].id);
check('the line records when and where it came back', !!lT.taken_back_at && lT.taken_back_loc_id === loc4);
const jT = Store.find('fin.journal_entry', j => j.source_table === 'purchase.quick_purchase_line' && j.source_id === L2[1].id)[0];
check('Dr stock / Cr the expense ledger: ₹200', !!jT && Store.find('fin.journal_line', x => x.journal_entry_id === jT.id).some(x => x.ledger_id === expLed && dtNum_(x.credit) === 200), jT && Store.find('fin.journal_line', x => x.journal_entry_id === jT.id).map(x => [x.ledger_id, x.debit, x.credit]));
check('taking it back twice is refused', !api('quick.takeBack', { lineId: L2[1].id, locId: loc4 }, store).ok);
check('task 9: the take-back is in the edit log as goods returned, not as a store receipt', Store.find('wf.audit_log', a => a.record_id === qS && a.action === 'return_goods' && /Taken back/.test(a.reason || '')).length === 1 && !Store.find('wf.audit_log', a => a.record_id === qS && a.action === 'receive' && /Taken back/.test(a.reason || '')).length, Store.find('wf.audit_log', a => a.record_id === qS).map(a => a.action + ':' + a.reason));

// ================================================================ Task 5: Accounts record, pay and repay (figures by hand)
const accU = Auth.user(acct), S5 = k => Config.setting(co, k, '');
const ourSt = dtBranchState_(accU);
const gOurs = (() => { const b = ourSt + 'ABCDE1234F1Z'; return b + dtGstinCheck_(b + '0'); })();
const owedL = S5('ledger.employee_purchases'), purL = S5('ledger.purchase_expense'), cgL = S5('ledger.cgst_input'), sgL = S5('ledger.sgst_input'), capL = S5('ledger.capital_goods');
const bank5 = Store.find('mdm.bank_account', b => b.company_id === co && b.account_kind !== 'cash')[0];
const jOf = (src, i) => Store.find('fin.journal_entry', j => j.source_table === src && j.source_id === i)[0];
const jls = je => je ? Store.find('fin.journal_line', x => x.journal_entry_id === je.id) : [];
const amt5 = (je, led, side) => Ledger.r2(jls(je).filter(x => x.ledger_id === led).reduce((a, x) => a + dtNum_(x[side]), 0));
const storeAll = (qid, o) => ok(api('quick.store', { id: qid, lines: lineOf(qid).map(l => sline(l, o)) }, store), 'store t5');
const accMgr = addUser(dt, 'Mini Accounts Manager', 'mini23@demo.in', ['ACC_MGR']);
const free5 = (desc, rate) => [{ description: desc, uom: 'NOS', qty: 1, estRate: rate }];
const billOne = (t, qid, o) => ok(bill(t, qid, Object.assign({ amount: 1180, gstAmount: 180, taxInvoice: true, lines: lineOf(qid).map(l => ({ id: l.id, rate: 1000, gst_rate: 18 })) }, o || {})), 'bill t5');

// ---- a ₹1,180 bill with the shop's GSTIN, 18 %: Dr expense ₹1,000, input CGST ₹90, SGST ₹90 / Cr owed to the employee ₹1,180
const staffP = addUser(dt, 'Pinky Staff', 'pinky23@demo.in', ['STAFF']);
const q1 = ok(save(staffP, spot(exec3, free5('Pump bearing', 1180))), 'q1').id;
decideAs(exec3, q1, 'approve');
billOne(staffP, q1, { shopGstin: gOurs, billNo: 'SH-501' });
r = api('quick.account', { id: q1 }, acct);
check('Accounts cannot record before the store entry', !r.ok && /store/i.test(said(r)) && qrow(q1).status === 'bought', said(r));
storeAll(q1);
check('a person without the account right is refused', !api('quick.account', { id: q1 }, store).ok);
r = api('quick.account', { id: q1, note: 'checked with the bill photo' }, acct);
check('recorded: status accounted, who and when kept', r.ok && qrow(q1).status === 'accounted' && qrow(q1).accounted_by === id(acct) && !!qrow(q1).accounted_at && !!qrow(q1).journal_entry_id, said(r));
const j1 = jOf('purchase.quick_purchase', q1);
check('Dr expense ₹1,000', amt5(j1, purL, 'debit') === 1000, jls(j1).map(x => [x.ledger_id, x.debit, x.credit]));
check('Dr input CGST ₹90 and SGST ₹90', amt5(j1, cgL, 'debit') === 90 && amt5(j1, sgL, 'debit') === 90);
check('Cr owed to employees for purchases ₹1,180', amt5(j1, owedL, 'credit') === 1180);
const tl1 = Store.find('fin.journal_tax_line', t => jls(j1).some(x => x.id === t.journal_line_id));
check('the tax lines carry the shop\'s GSTIN, input, ₹1,000 taxable, 9 % each', tl1.length === 2 && tl1.every(t => t.party_gstin === gOurs && t.direction === 'input' && dtNum_(t.taxable_value) === 1000 && dtNum_(t.rate) === 9), tl1);
const inw = dtGstInward_(accU, dtGstCtx_(accU, {})).filter(x => x.id === j1.id)[0];
check('listed in the input GST of the month with the shop, its GSTIN and bill number', !!inw && inw.gstin === gOurs && inw.taxable === 1000 && inw.cgst === 90 && inw.sgst === 90 && inw.no === 'SH-501' && /Sree Hardware/.test(inw.party), inw);
check('the line keeps its ledger and cost', lineOf(q1)[0].ledger_id === purL && dtNum_(lineOf(q1)[0].cost) === 1000);
check('recording twice is refused', !api('quick.account', { id: q1 }, acct).ok);

// ---- without a GSTIN the GST is part of the cost: Dr expense ₹1,180
const staffQ = addUser(dt, 'Queen Staff', 'queen23@demo.in', ['STAFF']);
const q2 = ok(save(staffQ, spot(exec3, free5('Valve', 1180))), 'q2').id;
decideAs(exec3, q2, 'approve'); billOne(staffQ, q2); storeAll(q2);
ok(api('quick.account', { id: q2 }, acct), 'acc q2');
const j2 = jOf('purchase.quick_purchase', q2);
check('no GSTIN: Dr expense ₹1,180 / Cr owed ₹1,180, no input GST', amt5(j2, purL, 'debit') === 1180 && amt5(j2, owedL, 'credit') === 1180 && amt5(j2, cgL, 'debit') === 0 &&
  !Store.find('fin.journal_tax_line', t => jls(j2).some(x => x.id === t.journal_line_id)).length, jls(j2).map(x => [x.ledger_id, x.debit, x.credit]));

// ---- repay by bank: Dr owed / Cr bank
check('the buyer may not repay', !api('quick.repay', { ids: [q1], way: 'bank', bankAccountId: bank5.id }, staffP).ok);
check('Accounts see a recorded purchase waiting to be repaid', ok(api('quick.list', {}, acct), 'l5').rows.some(x => x.id === q1 && x.status === 'accounted' && !x.repay_way));
check('by bank needs the bank account', !api('quick.repay', { ids: [q1], way: 'bank' }, acct).ok);
r = api('quick.repay', { ids: [q1], way: 'bank', bankAccountId: bank5.id, ref: 'NEFT-23' }, acct);
const jr1 = jOf('purchase.quick_purchase.repaid', q1);
check('repaid by bank: Dr owed ₹1,180 / Cr bank ₹1,180', r.ok && amt5(jr1, owedL, 'debit') === 1180 && amt5(jr1, bank5.ledger_id, 'credit') === 1180, said(r));
check('a spot repaid is closed; when and how kept', qrow(q1).status === 'closed' && qrow(q1).repay_way === 'bank' && !!qrow(q1).repaid_at && qrow(q1).repay_journal_id === jr1.id && qrow(q1).bank_account_id === bank5.id);
check('the buyer is told', notes(id(staffP), qrow(q1).qp_no).some(n => /repaid/i.test(n.body)));
check('repaying twice is refused', !api('quick.repay', { ids: [q1], way: 'bank', bankAccountId: bank5.id }, acct).ok);

// ---- never on one's own purchase
const qa = ok(save(acct, spot(boss, free5('Calculator', 500))), 'qa').id;
decideAs(boss, qa, 'approve'); ok(bill(acct, qa), 'bill qa'); storeAll(qa);
r = api('quick.account', { id: qa }, acct);
check('the accountant cannot record their own purchase', !r.ok && qrow(qa).status === 'stored', said(r));
ok(api('quick.account', { id: qa }, accMgr), 'acc qa');
check('another Accounts person can', qrow(qa).status === 'accounted');
check('nor repay it', !api('quick.repay', { ids: [qa], way: 'bank', bankAccountId: bank5.id }, acct).ok && api('quick.repay', { ids: [qa], way: 'bank', bankAccountId: bank5.id }, accMgr).ok);

// ---- an emergency turned down after buying: the record stands; repaid only with a reason (Review Focus 4)
const staffT = addUser(dt, 'Tara Staff', 'tara23@demo.in', ['STAFF']);
const qt = ok(save(staffT, emg(id(exec3), free5('Battery', 3000))), 'qt').id;
ok(bill(staffT, qt), 'bill qt');
decideAs(exec3, qt, 'reject', 'Use the spare');
storeAll(qt);
ok(api('quick.account', { id: qt }, acct), 'acc qt');
check('turned down: the record is still accounted', qrow(qt).status === 'accounted' && qrow(qt).decision === 'turned_down');
r = api('quick.repay', { ids: [qt], way: 'bank', bankAccountId: bank5.id }, acct);
check('not repaid without a reason', !r.ok && /reason|turned down/i.test(said(r)) && !qrow(qt).repaid_at, said(r));
r = api('quick.repay', { ids: [qt], way: 'bank', bankAccountId: bank5.id, reason: 'The spare was dead' }, acct);
check('with a reason it is repaid; the reason kept and logged', r.ok && !!qrow(qt).repaid_at && /spare was dead/i.test(qrow(qt).repay_reason) && Store.find('wf.audit_log', a => a.record_id === qt && /spare was dead/i.test(a.reason || a.after || '')).length > 0, said(r));
check('an emergency repaid but not reviewed stays accounted', qrow(qt).status === 'accounted');

// ---- repay with salary: the payslip shows "Purchases repaid ₹1,180" outside gross; posting clears what is owed
const sm = id(H.T.sm);
const qs = ok(save(H.T.sm, spot(H.T.gm, free5('Gate motor fuse box', 1180))), 'qs').id;
decideAs(H.T.gm, qs, 'approve'); billOne(H.T.sm, qs); storeAll(qs);
ok(api('quick.account', { id: qs }, acct), 'acc qs');
r = api('quick.repay', { ids: [qs], way: 'salary' }, acct);
check('to be repaid with the salary', r.ok && qrow(qs).repay_way === 'salary' && !qrow(qs).repaid_at && qrow(qs).status === 'accounted', said(r));
check('dtQuickForPay_ finds it for Suma', dtQuickForPay_(H.E.sm).amount === 1180 && dtQuickForPay_(H.E.sm).ids.join() === qs);
const ssal = ok(api('pay.salarySave', { employeeId: H.E.sm.id, from: '2026-04-01', components: { BASIC: 20000, HRA: 8000 }, reason: 'joining', regime: 'new' }, H.hr), 'salary').salaries[0];
ok(api('pay.salaryDecide', { id: ssal.id, version: ssal.version, decision: 'approve' }, H.owner), 'sal approve');
let run5 = ok(api('pay.calc', { period: '2026-11' }, H.hr), 'calc');
const slip5 = Store.find('hr.payslip', x => x.payroll_run_id === run5.run.id && x.employee_id === H.E.sm.id)[0];
const d5 = dtPaySealed_(slip5.data, {});
check('the payslip: purchases ₹1,180 outside gross, added to net', d5.purchases && d5.purchases.amount === 1180 && d5.net === Ledger.r2(d5.gross - d5.totalDeductions + 1180), [d5.gross, d5.totalDeductions, d5.net, d5.purchases]);
const html5 = dtPayslipHtml_({ data: d5, company: 'Demo', name: 'November 2026' });
check('the printed payslip shows "Purchases repaid" apart from the pay', /Purchases repaid/.test(html5) && html5.includes(qrow(qs).qp_no));
run5 = ok(api('pay.approve', { id: run5.run.id, version: Store.get('hr.payroll_run', run5.run.id).version }, accMgr), 'approve run');
run5 = ok(api('pay.authorise', { id: run5.run.id, version: Store.get('hr.payroll_run', run5.run.id).version }, H.hr), 'authorise');
run5 = ok(api('pay.post', { id: run5.run.id, version: Store.get('hr.payroll_run', run5.run.id).version }, accMgr), 'post');
const jp = Store.get('fin.journal_entry', Store.get('hr.payroll_run', Store.find('hr.payroll_run', x => x.period === '2026-11')[0].id).journal_entry_id);
check('payroll posting: Dr owed to employees ₹1,180', amt5(jp, owedL, 'debit') === 1180, jls(jp).map(x => [x.ledger_id, x.debit, x.credit]));
check('the purchase is repaid with that payslip and closed', !!qrow(qs).repaid_at && qrow(qs).payslip_id === slip5.id && qrow(qs).repay_journal_id === jp.id && qrow(qs).status === 'closed');
const owedOf = qid => { const q = qrow(qid); return Ledger.r2(Store.find('fin.journal_line', x => x.ledger_id === owedL && [q.journal_entry_id, q.repay_journal_id].indexOf(x.journal_entry_id) >= 0 && (!x.employee_id || x.employee_id === H.E.sm.id)).reduce((a, x) => a + dtNum_(x.credit) - dtNum_(x.debit), 0)); };
check('nothing is owed to Suma for it any more', owedOf(qs) === 0, owedOf(qs));
check('dtQuickForPay_ is empty after the posting', dtQuickForPay_(H.E.sm).amount === 0);
check('the settlement carries purchases repaid like claims', /purchases/.test(require('fs').readFileSync(require('path').join(__dirname, '../../src/Exit.gs'), 'utf8')));

// ---- company paid, a capital laptop as an employee asset: Dr capital goods, Cr bank, nothing owed; in Fixed assets › To capitalise
H.mods(['X2']);
const capItem = ok(api('items.save', { name: 'Laptop 23', hsn_sac: '8471', base_uom: 'NOS', rate: 40000, tax_code_id: g18, item_category_id: capCatId }, dt), 'laptop').item;
const ql = ok(save(H.T.gm, emg(id(H.owner), [{ itemId: capItem.id, qty: 1, estRate: 47200 }], { stockReason: 'store_unreachable', stockNote: 'Not kept in the store' })), 'ql').id;
ok(bill(H.T.gm, ql, { amount: 47200, gstAmount: 7200, shopGstin: gOurs, taxInvoice: true, paidBy: 'company', lines: lineOf(ql).map(l => ({ id: l.id, rate: 40000 })) }), 'bill ql');
storeAll(ql, { outcome: 'asset', holderId: id(H.T.gm) });
r = api('quick.account', { id: ql }, acct);
check('paid by the company: the bank or cash account is needed', !r.ok && /bank/i.test(said(r)), said(r));
r = api('quick.account', { id: ql, bankAccountId: bank5.id }, acct);
const jl5 = jOf('purchase.quick_purchase', ql);
check('Dr capital goods ₹40,000, input CGST ₹3,600 and SGST ₹3,600 / Cr bank ₹47,200', r.ok && amt5(jl5, capL, 'debit') === 40000 && amt5(jl5, cgL, 'debit') === 3600 && amt5(jl5, sgL, 'debit') === 3600 && amt5(jl5, bank5.ledger_id, 'credit') === 47200, [said(r).slice(0, 300), jls(jl5).map(x => [x.ledger_id, x.debit, x.credit])]);
check('nothing owed to the employee', amt5(jl5, owedL, 'credit') === 0);
check('an emergency paid by the company stays accounted until reviewed', qrow(ql).status === 'accounted');
check('company paid: nothing to repay', !api('quick.repay', { ids: [ql], way: 'bank', bankAccountId: bank5.id }, acct).ok);
const fa = ok(api('fa.get', {}, acct), 'fa.get');
check('it waits in Fixed assets › To capitalise: ₹40,000', fa.waiting.some(w => w.ledgerId === capL && w.left === 40000 && w.entryId === jl5.id), fa.waiting.map(w => [w.ledger, w.left]));

// ---- taking back goods bought in another unit: the stock unit and value follow the item's conversion
const staffU = addUser(dt, 'Uma Staff', 'uma23@demo.in', ['STAFF']);
const qu = ok(save(staffU, spot(exec3, [{ description: 'Gloves box', uom: 'BOX', qty: 2, estRate: 600 }])), 'qu').id;
decideAs(exec3, qu, 'approve'); ok(bill(staffU, qu), 'bill qu');
storeAll(qu, { itemId: gloves.id, outcome: 'issued' });
ok(api('quick.account', { id: qu }, acct), 'acc qu');
const luId = lineOf(qu)[0].id, luLed = lineOf(qu)[0].ledger_id;
r = api('quick.takeBack', { lineId: luId, locId: loc4 }, store);
check('a unit the item does not have is refused', !r.ok && /unit/i.test(said(r)) && !Store.get('purchase.quick_purchase_line', luId).taken_back_at, said(r));
Tx.run('t23 box', sys, tx => tx.insert('mdm.item_uom_conversion', { item_id: gloves.id, uom_code: 'BOX', factor: 12 }));
const onHand = () => Store.find('purchase.stock_balance', b => b.item_id === gloves.id && b.location_id === loc4).reduce((a, b) => a + dtNum_(b.on_hand), 0);
const oh0 = onHand();
r = api('quick.takeBack', { lineId: luId, locId: loc4 }, store);
const ju = jOf('purchase.quick_purchase_line', luId);
check('2 boxes of 12 come back as 24 in the stock unit', r.ok && onHand() - oh0 === 24, [said(r).slice(0, 300), oh0, onHand()]);
check('at the bill\'s cost: Dr stock ₹1,200 / Cr the expense ledger it was booked to ₹1,200', amt5(ju, luLed, 'credit') === 1200 && Ledger.r2(jls(ju).reduce((a, x) => a + dtNum_(x.debit), 0)) === 1200);

// ================================================================ Task 5, fix round 1 (figures by hand)
const g5 = ok(api('items.get', {}, dt), 'tx5').taxes.find(t => t.rate === 5).id;
const rice = ok(api('items.save', { name: 'Rice 23', hsn_sac: '1006', base_uom: 'KGS', rate: 50, tax_code_id: g5, tax_follows_hsn: false }, dt), 'rice').item;
check('(set-up) the rice is at 5 % by Tax.forItem', dtNum_((Tax.forItem(Store.get('mdm.item', rice.id), new Date()).tc || {}).gst_rate) === 5, Tax.forItem(Store.get('mdm.item', rice.id), new Date()));
const staffV = addUser(dt, 'Vani Staff', 'vani23@demo.in', ['STAFF']), staffW = addUser(dt, 'Wilma Staff', 'wilma23@demo.in', ['STAFF']), staffX = addUser(dt, 'Xavi Staff', 'xavi23@demo.in', ['STAFF']);
const taxOf = je => Store.find('fin.journal_tax_line', t => jls(je).some(x => x.id === t.journal_line_id));
// a 5 % item and an 18 % free-text line: rice 2 kg × ₹500 = ₹1,000, GST 5 % = ₹50; fan 1 × ₹2,000, GST 18 % = ₹360; bill ₹3,410
const qm = ok(save(staffV, spot(exec3, [{ itemId: rice.id, qty: 2, estRate: 500 }, { description: 'Exhaust fan', uom: 'NOS', qty: 1, estRate: 2000 }])), 'qm').id;
decideAs(exec3, qm, 'approve');
const lm = lineOf(qm);
r = bill(staffV, qm, { amount: 3410, gstAmount: 410, shopGstin: gOurs, lines: [{ id: lm[0].id, rate: 500 }, { id: lm[1].id, rate: 2000 }] });
check('a GSTIN bill must say whether it is a tax invoice; a free-text line with GST needs its rate', !r.ok && /taxInvoice/.test(said(r)) && /gst_rate/.test(said(r)), said(r));
r = bill(staffV, qm, { amount: 3410, gstAmount: 410, shopGstin: gOurs, taxInvoice: true, lines: [{ id: lm[0].id, rate: 500 }, { id: lm[1].id, rate: 2000, gst_rate: 12 }] });
check('a rate that is not a GST rate in force (12 %) is refused', !r.ok && /gst_rate/.test(said(r)), said(r));
ok(bill(staffV, qm, { amount: 3410, gstAmount: 410, shopGstin: gOurs, taxInvoice: true, lines: [{ id: lm[0].id, rate: 500, gst_rate: 18 }, { id: lm[1].id, rate: 2000, gst_rate: 18 }] }), 'bill qm');
check('the item line takes its own 5 % (a rate sent is ignored); the free-text line keeps 18 %; tax invoice kept', dtNum_(lineOf(qm)[0].gst_rate) === 5 && dtNum_(lineOf(qm)[1].gst_rate) === 18 && dtBool_(qrow(qm).tax_invoice), lineOf(qm).map(l => l.gst_rate));
storeAll(qm); ok(api('quick.account', { id: qm }, acct), 'acc qm');
const jm = jOf('purchase.quick_purchase', qm), tm = taxOf(jm);
const tsum = (rate, comp) => Ledger.r2(tm.filter(t => dtNum_(t.rate) === rate && t.component === comp).reduce((a, t) => a + dtNum_(t.tax_amount), 0));
check('rice: CGST ₹25 and SGST ₹25 at 2.5 % on ₹1,000', tsum(2.5, 'cgst') === 25 && tsum(2.5, 'sgst') === 25 && tm.filter(t => dtNum_(t.rate) === 2.5).every(t => dtNum_(t.taxable_value) === 1000), tm.map(t => [t.component, t.rate, t.taxable_value, t.tax_amount]));
check('fan: CGST ₹180 and SGST ₹180 at 9 % on ₹2,000', tsum(9, 'cgst') === 180 && tsum(9, 'sgst') === 180 && tm.filter(t => dtNum_(t.rate) === 9).every(t => dtNum_(t.taxable_value) === 2000));
check('Dr input CGST ₹205, SGST ₹205; Cr owed ₹3,410', amt5(jm, cgL, 'debit') === 205 && amt5(jm, sgL, 'debit') === 205 && amt5(jm, owedL, 'credit') === 3410);
check('the lines cost ₹1,000 and ₹2,000', lineOf(qm).map(l => dtNum_(l.cost)).join() === '1000,2000');
// a GSTIN bill whose rates do not give its GST: ₹1,000 at 18 % = ₹180, but the bill says ₹50: no credit, the ₹50 in cost
const qn = ok(save(staffV, spot(exec3, free5('Door closer', 1050))), 'qn').id;
decideAs(exec3, qn, 'approve');
ok(bill(staffV, qn, { amount: 1050, gstAmount: 50, shopGstin: gOurs, taxInvoice: true, lines: lineOf(qn).map(l => ({ id: l.id, rate: 1000, gst_rate: 18 })) }), 'bill qn');
storeAll(qn); ok(api('quick.account', { id: qn }, acct), 'acc qn');
const jn = jOf('purchase.quick_purchase', qn);
check('rates that do not give the GST on the bill: no input credit, Dr expense ₹1,050 / Cr owed ₹1,050', !taxOf(jn).length && amt5(jn, purL, 'debit') === 1050 && amt5(jn, owedL, 'credit') === 1050, jls(jn).map(x => [x.ledger_id, x.debit, x.credit]));
check('the edit log says why no credit was taken', Store.find('wf.audit_log', a => a.record_id === qn && /no input GST/i.test(a.reason || '') && /180/.test(a.reason || '')).length === 1, Store.find('wf.audit_log', a => a.record_id === qn).map(a => a.reason));
// a GSTIN bill that is not a tax invoice: no credit
const qo = ok(save(staffW, spot(exec3, free5('Paint', 1180))), 'qo').id;
decideAs(exec3, qo, 'approve'); billOne(staffW, qo, { shopGstin: gOurs, taxInvoice: false }); storeAll(qo);
ok(api('quick.account', { id: qo }, acct), 'acc qo');
const jo = jOf('purchase.quick_purchase', qo);
check('not a tax invoice: no input credit, Dr expense ₹1,180', !dtBool_(qrow(qo).tax_invoice) && !taxOf(jo).length && amt5(jo, purL, 'debit') === 1180, jls(jo).map(x => [x.ledger_id, x.debit, x.credit]));
// dtQuickPaid_ twice repays once
Tx.run('t23 twice', sys, tx => dtQuickPaid_(tx, { purchases: { ids: [qs] } }, 'another-slip', new Date(), 'another-journal'));
check('dtQuickPaid_ again leaves a repaid purchase as it was', qrow(qs).payslip_id === slip5.id && qrow(qs).repay_journal_id === jp.id);
// a ₹5 round-off is refused by quick.account itself
const qr = ok(save(staffX, spot(exec3, free5('Hose clip', 100))), 'qr').id;
decideAs(exec3, qr, 'approve'); ok(bill(staffX, qr), 'bill qr'); storeAll(qr);
Store.apply('purchase.quick_purchase', [], [{ id: qr, row: Object.assign({}, qrow(qr), { amount: 105 }) }]); Store.forget('purchase.quick_purchase'); Store._memo = {};
r = api('quick.account', { id: qr }, acct);
check('a ₹5 difference between the bill total and its lines with GST is refused', !r.ok && qrow(qr).status === 'stored' && /add up|round/i.test(said(r)), said(r));
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity check: books, stock and edit log agree', ic.issues === 0, ic); }

// ================================================================ Task 6: the review, the register and shops to register
// ---- the GST fallback (carried from Task 5): ₹0.80 GST on the bill, every line nil: shared by value into cost, the journal balances
{
  const qF = { qp_no: 'QP-F', gst_amount: 0.8, amount: 1000.8, shop_gstin: gOurs, tax_invoice: true, paid_by: 'employee', buyer_user_id: id(staffP), shop_name: 'Tiny GST', bill_no: 'TG-1', bill_date: new Date() };
  const lF = [{ id: 'fa', qty: 1, rate: 500, gst_rate: 0, description: 'Nut' }, { id: 'fb', qty: 1, rate: 500, gst_rate: 0, description: 'Bolt' }];
  const errsF = [], pF = dtQuickAccountPlan_(accU, qF, lF, {}, null, errsF);
  const dr = Ledger.r2(pF.lines.reduce((a, x) => a + dtNum_(x.debit), 0)), cr = Ledger.r2(pF.lines.reduce((a, x) => a + dtNum_(x.credit), 0));
  check('GST of ₹1 or less with no taxed line: the journal balances (Dr ₹1,000.80 = Cr ₹1,000.80)', !errsF.length && dr === 1000.8 && cr === 1000.8, [dr, cr, errsF]);
  check('the ₹0.80 goes into the lines\' cost by value: ₹500.40 each, no input credit', pF.lineCh.map(x => x.ch.cost).join() === '500.4,500.4' && !pF.lines.some(x => x.tax), pF.lineCh.map(x => x.ch.cost));
}
// ---- the review is due 7 days after the bill; the approver's line manager reviews
const staffR = addUser(dt, 'Ramu Staff', 'ramu23@demo.in', ['STAFF']);
const e6 = ok(save(staffR, emg(suma, [{ description: 'Radiator hose', uom: 'NOS', qty: 1, estRate: 800 }], { assetNote: 'Lorry KL-07-CD-5678' })), 'e6').id;
ago(e6, 26);
ok(bill(staffR, e6, { shopName: 'Highway Spares', shopPhone: '9895033333' }), 'bill e6');
check('a late emergency blocks its buyer', dtBool_(qrow(e6).late) && dtBool_(qrow(e6).blocked));
check('the review is due 7 days after the bill', !!qrow(e6).review_due && ymd(new Date(qrow(e6).review_due)) === ymd(new Date(Date.now() + 7 * 864e5)), qrow(e6).review_due);
check('quick.list shows the review due', ok(api('quick.list', { mine: true }, staffR), 'l6').rows.some(x => x.id === e6 && x.review_due && !x.reviewed));
check('dtQuickReviewers_: the approver Suma\'s line manager George', dtQuickReviewers_(sys, qrow(e6)).join() === id(H.T.gm), dtQuickReviewers_(sys, qrow(e6)));
check('George sees it under reviews to do', ok(api('quick.list', { review: true }, H.T.gm), 'rv').rows.some(x => x.id === e6));
r = api('quick.review', { id: e6, note: 'Hose was old' }, staffR);
check('the buyer may not review their own purchase', !r.ok && !qrow(e6).reviewed_at, said(r));
r = api('quick.review', { id: e6, note: 'Hose was old' }, H.T.sm);
check('the approver may not review it while their line manager can', !r.ok, said(r));
r = api('quick.review', { id: e6, note: 'Hose was old' }, exec3);
check('someone else may not review it', !r.ok, said(r));
r = api('quick.review', { id: e6, note: '' }, H.T.gm);
check('a review needs what happened and what would prevent a repeat', !r.ok && !qrow(e6).reviewed_at, said(r));
// ---- the nightly job flags an overdue review and tells the reviewer once
Store.apply('purchase.quick_purchase', [], [{ id: e6, row: Object.assign({}, qrow(e6), { review_due: new Date(Date.now() - 2 * 864e5) }) }]); Store.forget('purchase.quick_purchase'); Store._memo = {};
const overdueTold = () => Store.find('wf.notification', n => n.recipient_id === id(H.T.gm) && n.body.indexOf(qrow(e6).qp_no) >= 0 && /review/i.test(n.body) && /overdue/i.test(n.body)).length;
dtQuickNightly_(sys);
check('the 15-minute dispatcher call does not tell of an overdue review', overdueTold() === 0 && !qrow(e6).review_told_at);
dtQuickNightly_(sys, true);
check('an overdue review: the reviewer is told, the row marked', overdueTold() === 1 && !!qrow(e6).review_told_at, overdueTold());
check('quick.list marks it overdue', ok(api('quick.list', { mine: true }, staffR), 'l6b').rows.some(x => x.id === e6 && x.review_overdue));
dtQuickNightly_(sys, true);
check('a second run tells nobody again', overdueTold() === 1);
// ---- stored, recorded and repaid: an emergency stays accounted until the review closes it
storeAll(e6); ok(api('quick.account', { id: e6 }, acct), 'acc e6');
ok(api('quick.repay', { ids: [e6], way: 'bank', bankAccountId: bank5.id }, acct), 'repay e6');
check('repaid but not reviewed: still accounted and blocked', qrow(e6).status === 'accounted' && dtBool_(qrow(e6).blocked));
H.mods(['X5']);
r = api('quick.review', { id: e6, note: 'Hose was ten years old; nobody checked it', action: { title: 'Check every lorry\'s hoses each month', assigneeId: suma } }, H.T.gm);
check('George reviews it: who, when and the note kept', r.ok && qrow(e6).reviewed_by === id(H.T.gm) && !!qrow(e6).reviewed_at && /ten years/.test(qrow(e6).review_note), said(r));
check('the review clears the block and closes the settled emergency', !dtBool_(qrow(e6).blocked) && qrow(e6).status === 'closed' && dtQuickBlocked_(id(staffR)) === null, qrow(e6).status);
const tk6 = Store.find('wf.task', t => t.source_table === 'purchase.quick_purchase' && t.source_id === e6);
check('the action is a task for Suma (X5 on)', tk6.length === 1 && tk6[0].assignee_user_id === suma && tk6[0].given_by === id(H.T.gm) && /hoses/.test(tk6[0].title), tk6);
check('the buyer is told of the review', notes(id(staffR), qrow(e6).qp_no).some(n => /review/i.test(n.body)));
check('the review is in the edit log', Store.find('wf.audit_log', a => a.record_id === e6 && /Reviewed/.test(a.reason || '')).length === 1);
check('reviewing twice is refused', !api('quick.review', { id: e6, note: 'again' }, H.T.gm).ok);
check('the buyer may raise again', save(staffR, emg(suma, [{ description: 'Coolant', uom: 'NOS', qty: 1, estRate: 300 }])).ok);
// ---- a spot is not reviewed; an unbilled emergency cannot be yet
check('a spot purchase is not reviewed', !api('quick.review', { id: q1, note: 'x' }, H.T.gm).ok);
const staffR2 = addUser(dt, 'Reena Staff', 'reena23@demo.in', ['STAFF']);
const e7 = ok(save(staffR2, emg(suma, [{ description: 'Fuse', uom: 'NOS', qty: 1, estRate: 50 }])), 'e7').id;
check('an emergency without its bill cannot be reviewed yet', !api('quick.review', { id: e7, note: 'x' }, H.T.gm).ok);
// ---- no line manager: the Purchase head job role reviews (the laptop the GM bought, approved by the owner)
check('(set-up) the company-paid laptop waits for its review', qrow(ql).status === 'accounted' && !qrow(ql).reviewed_at);
ok(api('jobroles.apply', { changes: [{ code: 'PURCHASE_MGR', on: true }], reason: 'Purchase head joins' }, dt), 'jr');
const phead = addUser(dt, 'Prakash Purchase Head', 'prakash23@demo.in', ['PURCHASE_MGR']);
check('no line manager above the owner: the Purchase head reviews', dtQuickReviewers_(sys, qrow(ql)).join() === id(phead), dtQuickReviewers_(sys, qrow(ql)).map(dtUserName_));
check('the Purchase exec may not', !api('quick.review', { id: ql, note: 'x' }, head).ok);
r = api('quick.review', { id: ql, note: 'Laptop died before the audit; keep a spare' }, phead);
check('the Purchase head reviews it: the company-paid emergency closes', r.ok && qrow(ql).status === 'closed', said(r));
// ---- the register 10.29 Quick purchases
const regs = ok(api('registers.list', {}, head), 'regs');
const qreg = regs.registers.find(x => x.id === 'quick');
check('register 10.29 Quick purchases with its filters', !!qreg && qreg.no === '10.29' && ['from', 'to', 'kind', 'person', 'asset'].every(k => (qreg.filters || []).indexOf(k) >= 0), qreg);
check('10.29 is the only register with that number', REGISTERS_.filter(x => x[0] === '10.29').length === 1);
check('the registers list names the buyers for the person filter', (regs.people || []).some(x => x.id === id(staffR)));
const from6 = ymd(new Date(Date.now() - 10 * 864e5)), to6 = ymd(new Date());
let rg = ok(api('registers.run', { id: 'quick', from: from6, to: to6, kind: 'emergency' }, head), 'reg');
const row6 = rg.rows.find(x => x.no === qrow(e6).qp_no);
check('the register lists kind, the asset repaired, purpose, amount and late', !!row6 && row6.kind === 'emergency' && row6.asset === 'Lorry KL-07-CD-5678' && row6.purpose === 'repair' && row6.amount === 800 && row6.late === 'yes', row6);
check('the kind filter keeps only emergencies', rg.rows.length > 0 && rg.rows.every(x => x.kind === 'emergency'));
check('columns carry the amount as money with a total', rg.columns.some(c => c.k === 'amount' && c.kind === 'money' && c.total >= 800));
rg = ok(api('registers.run', { id: 'quick', from: from6, to: to6, person: id(staffR) }, head), 'reg p');
check('the person filter keeps the buyer\'s own', rg.rows.length >= 1 && rg.rows.every(x => x.person === dtUserName_(id(staffR))), rg.rows.map(x => x.person));
rg = ok(api('registers.run', { id: 'quick', from: from6, to: to6, asset: 'cd 5678' }, head), 'reg v');
check('the asset filter finds KL-07-CD-5678 however typed', rg.rows.length >= 1 && rg.rows.every(x => /CD-5678/.test(x.asset)), rg.rows.map(x => x.asset));
check('the register as a PDF', api('registers.pdf', { id: 'quick', from: from6, to: to6, kind: 'emergency' }, head).ok);
check('a person without the registers right cannot run it', !api('registers.run', { id: 'quick' }, staffR).ok);
// ---- shops to register: four bills from one shop (two with its GSTIN and phone, two with only the phone) count as one shop
const gMani = (() => { const b = '29ABCDE9876F1Z'; return b + dtGstinCheck_(b + '0'); })();
const shopBuy = (name, desc, extra) => { const t = addUser(dt, name, name.split(' ')[0].toLowerCase() + '.shop23@demo.in', ['STAFF']); const q = ok(save(t, spot(exec3, [{ description: desc, uom: 'NOS', qty: 1, estRate: 400 }])), 'shop ' + desc).id; decideAs(exec3, q, 'approve'); ok(bill(t, q, Object.assign({ shopName: 'Mani Motors', shopPhone: '98950 44444' }, extra || {})), 'bill ' + desc); return q; };
check('dtQuickShopKey_: GSTIN, else the phone\'s last 10 digits, else the name', dtQuickShopKey_({ shop_gstin: gMani, shop_phone: '9895044444', shop_name: 'X' }) === 'g:' + gMani
  && dtQuickShopKey_({ shop_phone: '+91 98950-44444', shop_name: 'X' }) === 'p:9895044444' && dtQuickShopKey_({ shop_name: 'Mani  Motors.' }) === 'n:manimotors');
const m1 = shopBuy('Mohan Staff', 'Clutch plate', { shopGstin: gMani, taxInvoice: true });
const m2 = shopBuy('Meera Staff', 'Brake shoe', { shopGstin: gMani, taxInvoice: true });
const m3 = shopBuy('Manu Staff', 'Head lamp', { shopName: 'MANI MOTORS' });
const shopsNow = () => ok(api('quick.shops', {}, phead), 'shops').rows.filter(x => x.bills.some(b => [m1, m2, m3].indexOf(b) >= 0) || x.gstin === gMani);
check('three bills (not more than quick.vendor_after) are not listed yet', shopsNow().length === 0, shopsNow());
const reviewers = dtUsersWith_(sys, 'mdm.vendor.review').map(u => u.id);
const shopTold = () => reviewers.map(u => Store.find('wf.notification', n => n.recipient_id === u && /Shop to register: Mani Motors/i.test(n.body)).length);
dtQuickNightly_(sys, true);
check('nobody is told at three', shopTold().every(n => n === 0));
const m4 = shopBuy('Mini Staff', 'Fan belt 2');
const sh = shopsNow();
check('the fourth bill lists the shop once, all four bills in it', sh.length === 1 && [m1, m2, m3, m4].every(x => sh[0].bills.indexOf(x) >= 0) && sh[0].count === 4, sh);
check('with a prefill for the vendor form: name, GSTIN, phone', sh[0] && sh[0].prefill.name && sh[0].prefill.gstin === gMani && sh[0].prefill.isVendor === true && sh[0].prefill.points[0].value.replace(/\D/g, '').slice(-10) === '9895044444', sh[0] && sh[0].prefill);
check('(set-up) someone holds mdm.vendor.review', reviewers.length > 0 && reviewers.indexOf(id(phead)) >= 0);
dtQuickNightly_(sys, true);
check('the holders of mdm.vendor.review are told once each', shopTold().every(n => n === 1), shopTold());
check('the shop\'s bills are flagged', [m1, m2, m3, m4].every(x => dtBool_(qrow(x).vendor_flagged)));
dtQuickNightly_(sys, true);
const m5 = shopBuy('Muthu Staff', 'Wiper blade 2', { shopGstin: gMani, taxInvoice: true });
dtQuickNightly_(sys, true);
check('a later run and a fifth bill tell nobody again', shopTold().every(n => n === 1), shopTold());
check('the list says the shop was flagged', shopsNow()[0] && shopsNow()[0].flagged === true);
check('staff without the right may not see the list', !api('quick.shops', {}, staffR).ok);
// ---- fix round 1: the flag survives archiving. The shop's flagged bills leave the live tab for the archive; four new bills from it tell nobody
{
  const maniIds = [m1, m2, m3, m4, m5], full = 'purchase.quick_purchase';
  const gone = maniIds.map(x => Object.assign({}, qrow(x), { _archived: true }));
  const oldAll = Store.all, oldRows = Archive.rows;
  Store.all = function (t) { const rows = oldAll.apply(Store, arguments); return t === full ? rows.filter(r => maniIds.indexOf(r.id) < 0) : rows; };
  Archive.rows = function (t) { return t === full ? gone.concat(oldRows.call(Archive, t)) : oldRows.call(Archive, t); };
  try {
    check('(set-up) the flagged bills are out of the live tab', !Store.find(full, r => maniIds.indexOf(r.id) >= 0).length && Store.withArchive(() => Store.find(full, r => maniIds.indexOf(r.id) >= 0)).length === 5);
    const n1 = shopBuy('Nimmi Staff', 'Air filter 2'), n2 = shopBuy('Nalini Staff', 'Oil filter 2'), n3 = shopBuy('Neha Staff', 'Spark plug 2', { shopGstin: gMani, taxInvoice: true }), n4 = shopBuy('Noor Staff', 'Horn 2');
    dtQuickNightly_(sys, true);
    check('four new live bills of a shop whose flagged bills were archived: nobody is told again', shopTold().every(n => n === 1), shopTold());
    check('the live list still counts only the four live bills', (ok(api('quick.shops', {}, phead), 'shops a').rows.find(x => x.gstin === gMani) || {}).count === 4);
  } finally { Store.all = oldAll; Archive.rows = oldRows; }
}
// ---- parts: the register and the review are hidden in the Sales product, shown in the Purchase desk
ok(api('parts.apply', { product: 'sales', reason: 'test sales only' }, dt), 'sales product');
const tokP = phead;
check('Sales product: 10.29 is not listed', !api('registers.list', {}, tokP).ok || !ok(api('registers.list', {}, tokP), 'rl').registers.some(x => x.no === '10.29'));
check('Sales product: quick.shops and quick.review are refused', !api('quick.shops', {}, tokP).ok && !api('quick.review', { id: e7, note: 'x' }, H.T.gm).ok);
ok(api('parts.apply', { product: 'desk', reason: 'test desk' }, dt), 'desk product');
check('Purchase desk: 10.29 is listed and quick.shops answers', ok(api('registers.list', {}, tokP), 'rl2').registers.some(x => x.no === '10.29') && api('quick.shops', {}, tokP).ok);
ok(api('parts.apply', { product: 'full', reason: 'back to all' }, dt), 'full product');
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity check after the reviews', ic.issues === 0, ic); }

// ---- task 7: the old purchase-order tracks spot and emergency retired (moved here from drop51 §7)
{
  const { party } = require('./lib.js');
  const cap7 = k => { const x = Store.find('cfg.ui_text', y => y.key === k)[0]; return x ? x.en + ' / ' + x.hi + ' / ' + x.ml : k; };   // a message key shown in the person's language
  const errT = r => (r.errors || []).map(e => cap7(e.message)).join(' | ');
  const vp = ok(api('parties.save', party({ name: 'Old Track Supplies', gstin: '32AAACO7777F1Z7', phone: '9847100077', customer: false, vendor: true }), head), 'old vendor').party;
  Tx.run('t7', Auth.user(dt), tx => tx.update('mdm.party', vp.id, { verification: 'verified' }));
  const vRow = () => dtVendorByParty_(vp.id);
  if (vRow().status !== 'active') Tx.run('t7', Auth.user(dt), tx => tx.update('mdm.vendor', vRow().id, { status: 'active' }));
  const line = [{ item_id: gloves.id, qty: 10, rate: 50 }];
  Tx.run('t7', Auth.user(dt), tx => { tx.update('mdm.item', gloves.id, { tax_status: 'verified' }); Store.find('mdm.hsn_sac', h => h.code === '6116').forEach(h => tx.update('mdm.hsn_sac', h.id, { rate_status: 'verified' })); });   // Accounts checked the tax
  ['spot', 'emergency'].forEach(t => {
    const r7 = api('po.save', { track: t, track_reason: 'One-off', vendorPartyId: vp.id, lines: line }, head);
    check('po.save on the ' + t + ' track is refused, pointing to Spot or emergency buy', !r7.ok && /Spot or emergency buy/.test(errT(r7)), errT(r7));
  });
  const g7 = ok(api('po.get', {}, head), 'po.get');
  check('the order form no longer offers spot or emergency', g7.tracks.indexOf('spot') < 0 && g7.tracks.indexOf('emergency') < 0 && g7.tracks.indexOf('direct') >= 0, g7.tracks);
  const sl7 = ok(api('settings.list', {}, sup), 'settings 7'), flat7 = JSON.stringify(sl7);
  ['purchase.spot_min_quotes', 'purchase.spot_repeat_limit', 'purchase.emergency_record_hours'].forEach(k => check('Settings page no longer lists ' + k, flat7.indexOf('"' + k + '"') < 0));
  check('the three rows stay in cfg.settings', ['purchase.spot_min_quotes', 'purchase.spot_repeat_limit', 'purchase.emergency_record_hours'].every(k => Store.find('cfg.settings', x => x.company_id === co && x.key === k).length === 1));
  const at = (sl7.settings || []).find(x => x.key === 'purchase.allowed_tracks');
  check('Purchase tracks in use offers no spot or emergency', at && (at.choices || []).indexOf('spot') < 0 && (at.choices || []).indexOf('emergency') < 0 && (at.choices || []).indexOf('rfq') >= 0, at && at.choices);
  check('a fresh install stores the tracks without spot or emergency', !/spot|emergency/.test(String(Config.setting(co, 'purchase.allowed_tracks', ''))), Config.setting(co, 'purchase.allowed_tracks', ''));
  // the upgrade step takes spot and emergency out of a stored value, leaving the rest; nothing left = the default
  const setRow = k => Store.find('cfg.settings', x => x.company_id === co && x.key === k)[0];
  const putTracks = (val, dflt) => { Tx.run('t7', Auth.user(dt), tx => { tx.update('cfg.settings', setRow('purchase.allowed_tracks').id, { value: val }); if (dflt) tx.update('cfg.settings', setRow('purchase.default_track').id, { value: dflt }); }); };
  const rerun = () => { setupAll(); ['cfg.settings'].forEach(t => Store.forget(t)); Store._memo = {}; };
  putTracks('direct,spot,rfq,emergency', 'spot'); rerun();
  check('upgrade: direct,spot,rfq,emergency becomes direct,rfq', setRow('purchase.allowed_tracks').value === 'direct,rfq', setRow('purchase.allowed_tracks').value);
  check('upgrade: a default track of spot goes back to direct', setRow('purchase.default_track').value === 'direct', setRow('purchase.default_track').value);
  putTracks('spot,emergency'); rerun();
  check('upgrade: only spot and emergency leaves the default tracks', setRow('purchase.allowed_tracks').value === 'direct,standard,rfq', setRow('purchase.allowed_tracks').value);
  const v1 = setRow('purchase.allowed_tracks').version; rerun();
  check('upgrade: a second run changes nothing', setRow('purchase.allowed_tracks').version === v1 && setRow('purchase.allowed_tracks').value === 'direct,standard,rfq');
  // orders already on the old tracks, made the way the version before Drop 23 made them
  const draftOn = (track, reason) => { const o = ok(api('po.save', { track: 'direct', vendorPartyId: vp.id, lines: line }, head), 'draft').order; Tx.run('t7', Auth.user(dt), tx => tx.update('purchase.purchase_order', o.id, { track, track_reason: reason })); return o.id; };
  const spotId = draftOn('spot', 'No contract for gloves');
  let r7 = api('po.submit', { id: spotId }, head);
  check('an old spot draft cannot be sent: it points to Spot or emergency buy', !r7.ok && /Spot or emergency buy/.test(errT(r7)), errT(r7));
  check('task 9: ...and tells the person to open it and pick another track, in three languages', /open it, pick another track/i.test(errT(r7)) && cap7('msg.retired_track').split(' / ').length === 3 && cap7('msg.retired_track').split(' / ').every(Boolean), errT(r7));
  r7 = api('po.save', { id: spotId, version: Store.get('purchase.purchase_order', spotId).version, track: 'direct', vendorPartyId: vp.id, lines: line }, head);
  check('the caption is in three languages', /Spot or emergency buy/.test(cap7('msg.use_quick_buy')) && cap7('msg.use_quick_buy').split(' / ').length === 3 && cap7('msg.use_quick_buy').split(' / ').every(Boolean), cap7('msg.use_quick_buy'));
  check('...but it can be moved to another track', r7.ok && Store.get('purchase.purchase_order', spotId).track === 'direct', errT(r7));
  const emId = draftOn('emergency', 'Line stopped without gloves'), gmU = Auth.user(H.T.gm), headU = Auth.user(head);
  Tx.run('po_emergency', headU, tx => {
    const o = Store.get('purchase.purchase_order', emId), lines = dtPoLines_(emId), rule = dtAmountRule_(headU, 'purchase_order');
    tx.update('purchase.purchase_order', o.id, { oral_approved_by: gmU.id, oral_approved_at: new Date(), written_approval_due: new Date(Date.now() + 24 * 3600000) });
    const req = dtRaiseApprovalFor_(tx, headU, rule.tt, { table: 'purchase.purchase_order', id: o.id, no: o.po_no, total: dtNum_(o.total_value), hash: dtPoHash_(o, lines), link: 'buy' }, dtNum_(o.total_value), 'U:' + gmU.id, 'D4', 'Emergency, approved orally: record it within 24 hours · ' + o.track_reason);
    tx.update('purchase.purchase_order', o.id, { approval_id: req.id });
    dtPoApproved_(tx, o, lines);
  });
  const epo = ok(api('po.get', { id: emId }, head), 'old emergency').order;
  check('an old emergency order still reads: approved, approved orally by the GM, written record due', epo.status === 'approved' && epo.track === 'emergency' && !!epo.oralBy && !!epo.writtenDue, [epo.status, epo.oralBy, epo.writtenDue]);
  const apE = ok(api('approvals.list', {}, H.T.gm), 'gm list').find(a => a.order && a.order.id === emId);
  check('the GM still has it to record in writing', !!apE && /record it within 24 hours/.test(apE.reason || ''), apE);
  ok(api('approvals.decide', { stepId: apE.stepId, version: apE.version, decision: 'approve' }, H.T.gm), 'record');
  check('recorded: nothing overdue, the order stays approved', !Store.get('purchase.purchase_order', emId).written_approval_due && Store.get('purchase.purchase_order', emId).status === 'approved');
  // temporary vendors: no new ones; an existing one keeps its state
  const vp2 = ok(api('parties.save', party({ name: 'Unknown Local Shop', gstin: '32AAACU8888F1Z8', phone: '9847100088', customer: false, vendor: true }), head), 'new vendor').party;
  Tx.run('t7', Auth.user(dt), tx => tx.update('mdm.vendor', dtVendorByParty_(vp2.id).id, { status: 'applied' }));
  r7 = api('vendors.status', { partyId: vp2.id, to: 'temporary', reason: 'Only local source' }, H.T.gm);
  check('no vendor is made temporary any more', !r7.ok, errT(r7));
  check('the vendor page offers no Temporary step', ok(api('vendors.get', { partyId: vp2.id }, H.T.gm), 'vg').steps.indexOf('temporary') < 0);
  Tx.run('t7', Auth.user(dt), tx => tx.update('mdm.vendor', dtVendorByParty_(vp2.id).id, { status: 'temporary' }));
  check('an existing temporary vendor stays temporary and can still be made active or suspended', ok(api('vendors.get', { partyId: vp2.id }, H.T.gm), 'vg2').steps.indexOf('suspended') >= 0 && dtVendorByParty_(vp2.id).status === 'temporary');
  { const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity check after the old tracks', ic.issues === 0, ic); }
}

// ---- task 8: the tile shows for everyone who can raise, and goes with the Purchase desk part
{
  const tilesOf = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
  check('task 8: the Spot or emergency buy tile shows for an employee who can raise', tilesOf(H.T.babu).indexOf('quick_buy') >= 0, tilesOf(H.T.babu));
  ok(api('parts.apply', { product: 'sales', reason: 'test' }, dt), 'sales only');
  check('task 8: the tile goes with the Purchase desk part off', tilesOf(H.T.babu).indexOf('quick_buy') < 0, tilesOf(H.T.babu));
  ok(api('parts.apply', { product: 'full', reason: 'test' }, dt), 'full again');
  check('task 8: and comes back with it', tilesOf(H.T.babu).indexOf('quick_buy') >= 0);
}

// ---- task 8 fix 1: a reviewer who holds no approve, store or account right opens and reviews the emergency.
// Ravi (helper) reports to the storekeepers' position (Anu, Babu); Mini (assistant) reports to Ravi. Mini buys, Ravi approves,
// so the reviewers are Ravi's line managers: Anu and Babu, who hold none of those rights.
{
  const roleOf = c => Store.find('mdm.role', x => x.code === c)[0];
  const ho = Store.find('mdm.work_site', w => w.name === 'Head office')[0].id;
  const desId = (title, reportsTo) => ok(api('designations.save', { title, dept: 'D4', level: 'L4', grade: 5, reportsTo }, H.hr), 'des').rows.find(x => x.title === title && !/^JR-/.test(x.code)).id;
  const dH = desId('Store Helper', H.D.sk), dA = desId('Store Assistant Trainee', dH);
  const pH = ok(api('positions.save', { designationId: dH, headcount: 1, siteId: ho, reportsTo: H.P.sk }, H.owner), 'pos h').saved.id;
  const pA = ok(api('positions.save', { designationId: dA, headcount: 1, siteId: ho, reportsTo: pH }, H.owner), 'pos a').saved.id;
  const hire = (first, positionId, phone, pin) => { const res = ok(api('employees.save', { type: 'permanent', joined: '2025-04-01', giveAccess: true, att: { mode: 'not_tracked' }, first, positionId, phone }, H.hr), 'hire ' + first); return signInAs(res.secrets.login, res.secrets.pin, pin); };
  const ravi = hire('Ravi', pH, '9847323881', '418230'), mini = hire('Mini', pA, '9847323882', '429230');
  const anuT = H.T.anu, anuU = Auth.user(anuT);
  check('fix 1: Anu holds no approve, store or account right', !anuU.can('purchase.quick_purchase.approve') && !anuU.can('purchase.quick_purchase.store') && !anuU.can('purchase.quick_purchase.account'));
  const em = ok(api('quick.save', { kind: 'emergency', approverId: id(ravi), purposeKind: 'repair', assetNote: 'Site generator', reason: 'Shutter jammed', lines: [{ description: 'Shutter spring', uom: 'NOS', qty: 1, estRate: 400 }] }, mini), 'mini emergency');
  ok(bill(mini, em.id), 'mini bill');
  const qe = Store.get('purchase.quick_purchase', em.id);
  check('fix 1: Anu is a reviewer of the emergency of Mini', dtQuickReviewers_(anuU, qe).indexOf(anuU.id) >= 0, dtQuickReviewers_(anuU, qe));
  check('fix 1: it is in Reviews for me of Anu', ok(api('quick.list', { review: true }, anuT), 'rv').rows.some(x => x.id === em.id));
  check('fix 1: the tile page counts it for Anu', ok(api('quick.list', { mine: true }, anuT), 'mine').can.review >= 1);
  const g = api('quick.get', { id: em.id }, anuT);
  check('fix 1: Anu can open it, with the review card', g.ok && g.data.can.review === true, g.ok ? g.data.can : g.errors);
  const rv = api('quick.review', { id: em.id, version: g.ok ? g.data.q.version : 0, note: 'Keep a spare spring' }, anuT);
  check('fix 1: Anu reviews it', rv.ok && !!Store.get('purchase.quick_purchase', em.id).reviewed_at, rv);
  check('fix 1: someone unrelated still cannot open it', !api('quick.get', { id: em.id }, addUser(dt, 'Leela Other', 'leela23x@demo.in', ['SALES_EXEC'])).ok);
  const step = Store.find('wf.approval_step', s => { const q = Store.get('wf.approval_request', s.approval_request_id); return q && q.source_id === em.id; })[0];
  check('fix 1: the approval step holder (Ravi) can open it', !!step && api('quick.get', { id: em.id }, ravi).ok);
  const v = ok(api('approvals.list', {}, ravi), 'ravi list').find(x => x.order && x.order.id === em.id);
  check('fix 1: the approval card sends codes, not English words', !!v && v.reason === null && v.qinfo && v.qinfo.kind === 'emergency' && v.qinfo.purpose === 'repair', v);
  check('fix 4: other quick.list calls skip the counts', ok(api('quick.list', {}, anuT), 'plain').can.review === 0);
}

done();
