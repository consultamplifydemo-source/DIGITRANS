// Drop 23 task 1: spot and emergency purchases: the tables, rights, settings, series, ledger and quick.list.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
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
const head = addUser(dt, 'Hari Purchase Head', 'hari23@demo.in', ['STORE_MGR']);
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
check('the Purchase head (approve right) sees all', nos(head) === 'QP/T/1,QP/T/2,QP/T/3,QP/T/4', nos(head));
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
check('the Purchase head has approve, store and review', can(head, 'purchase.quick_purchase.approve') && can(head, 'purchase.quick_purchase.store') && can(head, 'purchase.quick_purchase.review'));
check('L2 roles may unblock, L3 may not', can(boss, 'purchase.quick_purchase.unblock') && !can(buyer, 'purchase.quick_purchase.unblock'));

// ---- the desk part holds the tables
check('the tables belong to the Purchase desk part', dtPartsOfTable_('purchase.quick_purchase').join() === 'desk' && dtPartsOfTable_('purchase.quick_purchase_line').join() === 'desk');
done();
