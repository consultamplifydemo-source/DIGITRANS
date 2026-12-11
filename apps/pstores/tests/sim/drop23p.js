// Drop 23 task 9: the passes over spot and emergency purchases.
// Pass 3, the books (figures by hand): P1 ₹1,180 with the shop's GSTIN and a tax invoice (₹1,000 + CGST ₹90 + SGST ₹90), paid by the
// employee; P2 ₹590 with no GSTIN, paid by the employee, repaid by bank; P3 ₹1,180 with a GSTIN but not a tax invoice (no credit),
// paid by the employee; P4 ₹2,360 with the GSTIN and a tax invoice (₹2,000 + ₹180 + ₹180), paid by the company from the bank.
// Owed to employees = P1 + P3 = ₹2,360; input CGST = SGST = ₹270; GSTR-3B holds ₹270 + ₹270 until GSTR-2B shows both bills.
// Pass 4, the products: quick purchases belong to the Purchase desk; in the Accounts product only Accounts' step stays.
// The button crawl: Repay with salary is offered only when the buyer has an employee record.
// Purchase & Stores app: no GST returns (the input-GST list and GSTR-3B / 2B checks), no products (Pass 4) and no salary (Repay
// with salary) here: those checks are left out, each marked; orders.list (Sales) is not among the busiest calls. Figures unchanged.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const said = r => JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const boss = addUser(dt, 'Sunil Sales Manager', 'sunil23p@demo.in', ['SALES_MGR']);
const sA = addUser(dt, 'Appu Staff', 'appu23p@demo.in', ['STAFF']), sB = addUser(dt, 'Bindu Staff', 'bindu23p@demo.in', ['STAFF']), sC = addUser(dt, 'Chinnu Staff', 'chinnu23p@demo.in', ['STAFF']);
const store = addUser(dt, 'Kumar Store', 'kumar23p@demo.in', ['STOREKEEPER']), acct = addUser(dt, 'Biju Accountant', 'biju23p@demo.in', ['ACCOUNTANT']);
const id = t => Auth.user(t).id;
const ymd = d => Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd'), today = ymd(new Date()), P = today.slice(0, 7);
const accU = Auth.user(acct);
const head = Store.find('mdm.branch', b => b.company_id === co)[0], G = '32AAACD1234E1Z5';
Tx.run('t', accU, tx => tx.update('mdm.branch', head.id, { gstin: G, branch_type: 'head_office', address_line1: 'KINFRA Park', city: 'Kochi', state_code: '32', pin_code: '682030' }));
const ours = dtBranchState_(accU);
const shopG = (() => { const b = ours + 'SHOPS1234F1Z'; return b + dtGstinCheck_(b + '0'); })();
const lineOf = q => Store.find('purchase.quick_purchase_line', l => l.quick_purchase_id === q && !l.deleted_at).sort((a, b) => a.line_no - b.line_no);
const qrow = q => Store.get('purchase.quick_purchase', q);
const bank = Store.find('mdm.bank_account', b => b.company_id === co && b.account_kind !== 'cash')[0];
const decide = (q, decision) => { const it = ok(api('approvals.list', {}, boss), 'al').find(x => x.order && x.order.id === q); return ok(api('approvals.decide', { stepId: it.stepId, version: it.version, decision, comment: '' }, boss), 'decide'); };
const raise = (t, desc, rate) => ok(api('quick.save', { kind: 'spot', approverId: id(boss), purposeKind: 'repair', assetNote: 'Site generator', reason: 'Needed on site', lines: [{ description: desc, uom: 'NOS', qty: 1, estRate: rate }] }, t), 'raise ' + desc).id;
const bill = (t, q, o) => ok(api('quick.bill', Object.assign({ id: q, billNo: 'B' + q.slice(0, 5).toUpperCase(), billDate: today, shopName: 'Sree Hardware', shopPhone: '9847011111', paidBy: 'employee',
  lines: lineOf(q).map(l => ({ id: l.id, rate: o.rate, gst_rate: o.gstRate })) }, o.extra), t), 'bill');
const storeIt = q => ok(api('quick.store', { id: q, lines: lineOf(q).map(l => ({ id: l.id, outcome: 'used' })) }, store), 'store');
const bal = key => Ledger.r2(Store.find('fin.journal_line', l => l.ledger_id === Config.setting(co, key, '')).reduce((s, l) => s + dtNum_(l.debit) - dtNum_(l.credit), 0));

// ================================================================ Pass 5: what Drop 23 adds to the busiest calls, with no quick purchase yet
// Each call is run cold (as Apps Script starts every call) and its sheet reads and cache trips counted, then again with Drop 23's hooks
// taken out (the Approvals tile's count of quick purchases waiting, the payroll and job hooks): the two must cost the same.
{
  const cold = () => { Config._ss = {}; Config._dd = null; Config._files = null; Store._memo = {}; Store._known = {}; Store._meta = {}; Auth._idx = null; };
  const RP = Object.getPrototypeOf(Store._sheet('mdm.party').getRange(1, 1)), gv = RP.getValues;
  const meter = fn => {
    const g = CacheService.getScriptCache; let trips = 0; const reads = {};
    CacheService.getScriptCache = function () { const c = g(); const w = {}; Object.keys(c).forEach(k => { w[k] = function () { trips++; return c[k].apply(c, arguments); }; }); return w; };
    RP.getValues = function () { const n = this.sh.name; reads[n] = (reads[n] || 0) + 1; return gv.apply(this, arguments); };
    try { fn(); } finally { CacheService.getScriptCache = g; RP.getValues = gv; }
    return { trips, reads: Object.keys(reads).sort().map(k => k + ':' + reads[k]).join(',') };
  };
  const run = (a, t, p) => () => ok(api(a, p || {}, t), a);
  const cost = (a, t, p) => { cold(); run(a, t, p)(); cold(); return meter(run(a, t, p)); };
  const CALLS = [['me', sA], ['me', boss], ['me', acct], ['po.list', acct], ['approvals.list', boss]];
  const withHooks = CALLS.map(([a, t]) => cost(a, t));
  const sysU = Jobs.sysUser(co);
  const nightly = () => { cold(); const m = meter(() => dtQuickNightly_(sysU, true)); return m; };
  const nq = nightly();
  const saved = { w: global.dtQuickWaiting_, n: global.dtQuickNightly_, f: global.dtQuickForPay_ };
  global.dtQuickWaiting_ = undefined; global.dtQuickNightly_ = undefined; global.dtQuickForPay_ = undefined;
  const without = CALLS.map(([a, t]) => cost(a, t));
  Object.assign(global, { dtQuickWaiting_: saved.w, dtQuickNightly_: saved.n, dtQuickForPay_: saved.f });
  CALLS.forEach(([a], i) => check('Pass 5: ' + a + ' (' + i + ') costs no more with Drop 23 (sheet reads and cache trips)', withHooks[i].trips <= without[i].trips && withHooks[i].reads === without[i].reads, [withHooks[i], without[i]]));
  check('Pass 5: the quick-purchase job step with none to look at reads its own tab once and nothing else (as the other 15-minute steps do)', nq.reads === 'quick_purchase:1' && nq.trips <= 6, nq);
}

// ================================================================ Pass 3: the books
const p1 = raise(sA, 'Pump bearing', 1180); decide(p1, 'approve');
bill(sA, p1, { rate: 1000, gstRate: 18, extra: { billNo: 'SH-601', amount: 1180, gstAmount: 180, shopGstin: shopG, taxInvoice: true } });
const p2 = raise(sA, 'Tarpaulin rope', 590); decide(p2, 'approve');
bill(sA, p2, { rate: 590, extra: { billNo: 'R-77', amount: 590, gstAmount: 0 } });
const p3 = raise(sB, 'Door hinge', 1180); decide(p3, 'approve');
bill(sB, p3, { rate: 1000, gstRate: 18, extra: { billNo: 'SH-602', amount: 1180, gstAmount: 180, shopGstin: shopG, taxInvoice: false } });
const p4 = raise(sB, 'Safety harness', 2360); decide(p4, 'approve');
bill(sB, p4, { rate: 2000, gstRate: 18, extra: { billNo: 'SH-603', amount: 2360, gstAmount: 360, shopGstin: shopG, taxInvoice: true, paidBy: 'company' } });
[p1, p2, p3, p4].forEach(storeIt);
[p1, p2, p3].forEach(q => ok(api('quick.account', { id: q }, acct), 'account'));
ok(api('quick.account', { id: p4, bankAccountId: bank.id }, acct), 'account p4');
ok(api('quick.repay', { ids: [p2], way: 'bank', bankAccountId: bank.id, ref: 'NEFT-9' }, acct), 'repay p2');

const owedRows = Store.find('purchase.quick_purchase', q => q.paid_by === 'employee' && q.journal_entry_id && !q.repaid_at);
check('owed to employees for purchases = the employee-paid purchases recorded and not repaid (₹2,360)', bal('ledger.employee_purchases') === -2360 &&
  Ledger.r2(owedRows.reduce((s, q) => s + dtNum_(q.amount), 0)) === 2360, [bal('ledger.employee_purchases'), owedRows.map(q => q.qp_no)]);
check('input CGST and SGST ₹270 each: only the two tax invoices with a GSTIN', bal('ledger.cgst_input') === 270 && bal('ledger.sgst_input') === 270, [bal('ledger.cgst_input'), bal('ledger.sgst_input')]);
// (the input-GST listing and GSTR-3B held until GSTR-2B: GST returns are Accounts', not in this app)
const chk = dtIntegrityCheck_(accU) || {};
check('integrity clean; every journal balances', !(chk.first || []).length && Ledger.r2(Store.all('fin.journal_line').reduce((s, l) => s + dtNum_(l.debit) - dtNum_(l.credit), 0)) === 0, chk.first);

// ================================================================ the button crawl: (Repay with salary needs payroll: not here) Repay by bank only
const g = ok(api('quick.get', { id: p1 }, acct), 'get p1');
check('Repay by bank offered; nothing about salary', g.can.repay === true && !g.can.repaySalary, g.can);

// ================================================================ (Pass 4, the products: the app is the Purchase & Stores product alone)

done();
