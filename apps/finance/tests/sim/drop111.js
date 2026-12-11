// Drop 11.1: budgets (X7), on 24 Nov 2026. Figures worked by hand:
// Company budget 5530 General expenses 1,000 a month (12,000), 4900 income 5,000 a month (60,000), capital 1500 50,000 in November.
// Production's cost centre: servicing (5300) 2,000 a month (24,000). Posted: 5530 3,000 (June) + 4,000 (October) = 7,000; income 30,000 (June).
// To November: budget 8,000, actual 7,000, left in the year 5,000, expected 7,000 + (12,000 − 8,000) = 11,000; income budget 40,000, −10,000.
// Servicing: request 2 × 5,000 = 10,000 on order; ordered at 4,800 = 9,600; received 1 → 4,800 actual + 4,800 on order.
// Another request of 5 × 5,000 = 25,000: 9,600 + 25,000 − 24,000 = 10,600 over.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
shift = new Real('2026-11-24T10:00:00+05:30').getTime() - Real.now();
const { check, signInAs, addUser, party, editParty, done, approvePending } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']), owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']), gm = addUser(dt, 'Gita GM', 'gita@demo.in', ['GM']);
const prod = addUser(dt, 'Paul Production', 'paul@demo.in', ['PROD_SUP']), exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']), smgr = addUser(dt, 'Suma Stores', 'suma@demo.in', ['STORE_MGR']);
const co = Store.all('mdm.company')[0].id, led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], r2 = n => Math.round(n * 100) / 100, uid = l => Store.find('mdm.user', u => u.login === l)[0].id;
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const set = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, dt), 'set ' + key); };
let r;
check('dictionary dd-1.48 and seed step 48', DT.DD_VERSION === 'finance-1.0' && ['fin.budget', 'fin.budget_line', 'fin.budget_exception'].every(t => !!Config.table(t)) && Config.setting(co, 'budget.check', '') === 'warn');
ok(api('modules.apply', { changes: [{ code: 'X7', on: false }] }, dt), 'X7 off');
check('X7 off: no tile, refused', !tiles(acct).includes('budgets') && !api('bud.home', {}, acct).ok);
ok(api('modules.apply', { changes: [{ code: 'X7', on: true }] }, dt), 'X7 on');
check('on: Accounts, owner, GM; not sales or production', ['acct', 'owner', 'gm'].every((k, i) => tiles([acct, owner, gm][i]).includes('budgets')) && !tiles(exec).includes('budgets') && !tiles(prod).includes('budgets'));
check('sales may not see budgets', !api('bud.home', {}, exec).ok && !api('bud.report', {}, exec).ok);

// ================= cost centres
r = ok(api('cc.save', { name: 'Factory' }, acc), 'cc1'); const fac = r.rows[0].id;
check('a default needs its department', !api('cc.save', { name: 'Press', isDefault: true }, acc).ok);
r = ok(api('cc.save', { name: 'Press shop', parentId: fac, dept: 'D5', isDefault: true }, acc), 'cc2'); const press = r.rows.find(x => x.name === 'Press shop').id;
check('a name is used once', !api('cc.save', { name: 'factory' }, acc).ok);
check('never under itself', !api('cc.save', { id: fac, name: 'Factory', parentId: press }, acc).ok);
r = ok(api('cc.save', { name: 'Moulding', parentId: fac, dept: 'D5', isDefault: true }, acc), 'cc3');
check('one default per department', r.rows.filter(x => x.isDefault).map(x => x.name).join() === 'Moulding');
const pr = r.rows.find(x => x.id === press); ok(api('cc.save', { id: press, version: pr.version, name: 'Press shop', parentId: fac, dept: 'D5', isDefault: true }, acc), 'cc4');
check('sales cannot change them', !api('cc.save', { name: 'X' }, exec).ok);

// ================= what was posted
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
const V = (o, tok) => ok(api('vouchers.save', Object.assign({ narration: 'x', bank_account_id: bank.id }, o), tok || acct), 'save'), post = (v, o, tok) => api('vouchers.post', Object.assign({ id: v.id, version: v.version }, o || {}), tok || owner);
ok(post(V({ kind: 'receipt', voucher_date: '2026-06-10', lines: [{ ledger_id: led('4900').id, amount: 30000 }] })), 'inc');
ok(post(V({ kind: 'payment', voucher_date: '2026-06-15', lines: [{ ledger_id: led('5530').id, amount: 3000, cost_centre_id: press }] })), 'e1');
ok(post(V({ kind: 'payment', voucher_date: '2026-10-15', lines: [{ ledger_id: led('5530').id, amount: 4000 }] })), 'e2');

// ================= preparing
const flat = n => Array(12).fill(n), nov = n => { const a = flat(0); a[7] = n; return a; };
const L = (c, m) => ({ ledgerId: led(c).id, months: m });
let h = ok(api('bud.home', {}, acct), 'home');
check('this year and the next can be budgeted', h.years.join() === '2026-27,2027-28' && h.year === '2026-27' && h.can.edit && !h.can.approve, h.years);
check('ledgers: income, expense and fixed assets, not bank or customers', ['4900', '5530', '1500'].every(c => h.ledgers.some(l => l.code === c)) && !h.ledgers.some(l => l.id === bank.ledger_id) && h.ledgers.find(l => l.code === '1500').kind === 'capital');
check('an empty budget is refused', !api('bud.save', { year: '2026-27', lines: [] }, acct).ok);
check('no minus amounts, no ledger twice', /minus/.test(err(api('bud.save', { year: '2026-27', lines: [L('5530', flat(-1))] }, acct))) && /twice/.test(err(api('bud.save', { year: '2026-27', lines: [L('5530', flat(1)), L('5530', flat(1))] }, acct))));
check('a bank ledger is refused', !api('bud.save', { year: '2026-27', lines: [{ ledgerId: bank.ledger_id, months: flat(1) }] }, acct).ok);
let b = ok(api('bud.save', { year: '2026-27', name: 'Company plan', lines: [L('5530', flat(1000)), L('4900', flat(5000)), L('1500', nov(50000))] }, acct), 'b');
check('a draft with its totals', b.status === 'draft' && b.totals.expense === 12000 && b.totals.income === 60000 && b.totals.capital === 50000 && b.name === 'Company plan');
check('one per year and cost centre', !api('bud.save', { year: '2026-27', lines: [L('5530', flat(1))] }, acct).ok);
b = ok(api('bud.submit', { id: b.id, version: b.version }, acct), 'submit');
check('sent: the owner and the GM are told', b.status === 'awaiting_approval' && ['thomas@demo.in', 'gita@demo.in'].every(l => Store.find('wf.notification', n => n.recipient_id === uid(l) && /Company plan/.test(n.body)).length === 1));
check('Accounts cannot approve', !api('bud.decide', { id: b.id, decision: 'approve' }, acc).ok);
check('sending back needs a reason', !api('bud.decide', { id: b.id, version: b.version, decision: 'return' }, gm).ok);
b = ok(api('bud.decide', { id: b.id, version: b.version, decision: 'return', note: 'check income' }, gm), 'ret');
check('sent back to draft', b.status === 'draft' && b.decisionNote === 'Check income');
check('not used before approval', !ok(api('bud.report', {}, acct), 'rep0').any);
b = ok(api('bud.submit', { id: b.id, version: b.version }, acct), 'submit2'); b = ok(api('bud.decide', { id: b.id, version: b.version, decision: 'approve' }, gm), 'ok');
check('approved', b.status === 'approved' && b.decidedBy === 'Gita GM');

// ================= budget and actual
let rep = ok(api('bud.report', {}, acct), 'rep'), row = c => rep.rows.find(x => x.code === c);
check('up to November by itself', rep.upto === '2026-11');
check('general expenses', row('5530').budget === 8000 && row('5530').actual === 7000 && row('5530').diff === 1000 && row('5530').left === 5000 && row('5530').expected === 11000 && row('5530').pct === 58.3, row('5530'));
check('income short of the budget', row('4900').budget === 40000 && row('4900').actual === 30000 && row('4900').diff === -10000);
check('capital', row('1500').budget === 50000 && row('1500').actual === 0 && row('1500').left === 50000);
check('totals', rep.totals.expense.budget === 8000 && rep.totals.expense.actual === 7000 && rep.totals.income.actual === 30000);
rep = ok(api('bud.report', { upto: '2026-06' }, acct), 'rep6'); check('up to June', row('5530').budget === 3000 && row('5530').actual === 3000 && row('5530').expected === 12000);
rep = ok(api('bud.report', { ccId: fac }, acct), 'repf'); check('the factory: what is under it, not budgeted', row('5530').actual === 3000 && !row('5530').budgeted && !row('4900'));

// ================= a cost centre's budget
// Finance app: no purchase requests or orders, so nothing is "on order" from them (dtBudCommitted_ counts vouchers waiting for
// approval only). The servicing the full system asked for, ordered at 4,800 and received is entered here as expense bills from the
// vendor to the press shop: 2 × 4,800 = 9,600 spent (where the full system had 4,800 spent and 4,800 on order: the same 9,600 used).
// Its ledger is 5320 Repairs and maintenance (the full system's purchase expense ledger 5300 is not here). The check runs when an
// expense bill is posted: a bill of 5 × 5,000 = 25,000 is 9,600 + 25,000 − 24,000 = 10,600 over (as the request was).
let bc = ok(api('bud.save', { year: '2026-27', ccId: fac, lines: [L('5320', flat(2000))] }, acct), 'bc'); bc = ok(api('bud.submit', { id: bc.id, version: bc.version }, acct), 's'); ok(api('bud.decide', { id: bc.id, version: bc.version, decision: 'approve' }, owner), 'd');
const g18 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id, exp = led('5320').id, expCode = '5320';
const vend = ok(api('parties.save', party({ name: 'Fixit Services', gstin: '32ABCDE1234F1Z5', phone: '9847012345', customer: false, vendor: true }), acct), 'vend');
const EB = (no, amt, o) => ok(api('vouchers.save', Object.assign({ kind: 'expense_bill', voucher_date: '2026-11-20', narration: 'Servicing', party_id: vend.party.id, vendor_bill_no: no, vendor_bill_date: '2026-11-20', lines: [{ ledger_id: exp, amount: amt, tax_code_id: g18, cost_centre_id: press }] }, o || {}), acct), 'eb ' + no);
let e1 = EB('FX/1', 4800); ok(post(e1), 'e1 posted');
const jl = Store.find('fin.journal_line', l => l.ledger_id === exp && Number(l.debit) === 4800);
check('received: posted to the press shop', jl.length === 1 && jl[0].cost_centre_id === press, jl);
rep = ok(api('bud.report', { ccId: fac }, acct), 'r'); check('4,800 spent, nothing on order (no orders here)', row(expCode).actual === 4800 && row(expCode).committed === 0 && row(expCode).left === 19200, row(expCode));
ok(post(EB('FX/2', 4800)), 'e2 posted');
rep = ok(api('bud.report', { ccId: fac }, acct), 'r'); check('9,600 used of 24,000: 14,400 left', row(expCode).actual === 9600 && row(expCode).left === 14400, row(expCode));
// another department's cost centre (the full system: a request from D3 instead of D5): its bill is not stopped and not counted in the factory's
{ const so = ok(api('cc.save', { name: 'Sales office', dept: 'D3' }, acc), 'cc so').rows.find(x => x.name === 'Sales office').id;
  const ex = ok(api('vouchers.save', { kind: 'expense_bill', voucher_date: '2026-11-20', narration: 'Servicing', party_id: vend.party.id, vendor_bill_no: 'FX/3', vendor_bill_date: '2026-11-20', lines: [{ ledger_id: exp, amount: 15000, tax_code_id: g18, cost_centre_id: so }] }, acct), 'eb FX/3');
  r = post(ex); check('another department is not counted there', r.ok && !r.data.budgetCheck && r.data.status === 'posted' && ok(api('bud.report', { ccId: fac }, acct), 'r').rows.find(x => x.code === expCode).actual === 9600, r); }

// ================= the check: warn
let e3 = V({ kind: 'payment', voucher_date: '2026-11-20', narration: 'Servicing paid', lines: [{ ledger_id: exp, amount: 25000, cost_centre_id: press }] });   // a payment (an expense bill cannot be reversed)
r = post(e3); check('over: told before it is posted', r.ok && r.data.status === 'draft' && r.data.budgetCheck && r.data.budgetCheck.canGo && r.data.budgetCheck.problems[0].over === 10600 && r.data.budgetCheck.problems[0].used === 9600, r);
check('nothing was posted', !Store.find('fin.journal_line', l => l.ledger_id === exp && Number(l.debit) === 25000).length);
r = post(Store.get('fin.voucher', e3.id), { budget_ok: true }); check('goes ahead and is kept', r.ok && r.data.status === 'posted' && Store.find('fin.budget_exception', x => x.status === 'warned' && x.doc_no === r.data.no && Number(x.over_amount) === 10600).length === 1, r);
ok(api('vouchers.reverse', { id: e3.id, reason: 'Entered by mistake' }, acct), 'rev e3'); { const x = Store.find('fin.voucher', z => z.status === 'draft' && z.kind === 'journal')[0]; ok(post(x), 'post reversal'); }   // taken back, as the request was cancelled

let v = V({ kind: 'payment', voucher_date: '2026-11-20', lines: [{ ledger_id: led('5530').id, amount: 6000 }] });
r = post(v); check('voucher: 7,000 + 6,000 − 12,000 = 1,000 over', r.ok && r.data.status === 'draft' && r.data.budgetCheck.problems[0].over === 1000, r);
set('budget.basis', 'to_date'); r = post(v); check('up to November: 5,000 over', r.ok && r.data.budgetCheck.problems[0].over === 5000); set('budget.basis', 'whole_year');
set('budget.tolerance_pct', 10); r = post(v); check('10% tolerance lets 1,000 pass', r.ok && r.data.status === 'posted'); set('budget.tolerance_pct', 0);
ok(api('vouchers.reverse', { id: v.id, reason: 't' }, acct), 'rev'); const rv = Store.find('fin.voucher', x => x.status === 'draft')[0]; r = post({ id: rv.id, version: rv.version }); check('a reversal is not stopped', r.ok && r.data.status === 'posted', r);
set('budget.check', 'off'); { const v0 = V({ kind: 'payment', voucher_date: '2026-11-20', lines: [{ ledger_id: exp, amount: 25000, cost_centre_id: press }] }); r = post(v0); check('off: nothing is checked', r.ok && !r.data.budgetCheck && r.data.status === 'posted', r); ok(api('vouchers.reverse', { id: v0.id, reason: 'x' }, acct), 'rev'); ok(post(Store.find('fin.voucher', z => z.status === 'draft' && z.kind === 'journal')[0]), 'rev post'); }   // Finance app: a payment for the request

// ================= block
set('budget.check', 'block');
// Finance app: the full system asked through a purchase request; here the same 25,000 is an expense bill to the press shop
let e4 = EB('FX/4', 25000);
r = post(e4, {}, acc); check('refused, may ask', r.ok && r.data.budgetCheck && !r.data.budgetCheck.canGo && r.data.budgetCheck.canAsk, r);
e4 = Store.get('fin.voucher', e4.id);
r = post(e4, { budget_ok: true }, acc); check('going ahead is not enough', r.ok && r.data.budgetCheck && r.data.status === 'draft');
check('asking needs a reason', !post(Store.get('fin.voucher', e4.id), { budget_ask: true }, acc).ok);   // (the Accounts Manager posts and asks; the owner, who may allow, would only need a reason)
r = post(Store.get('fin.voucher', e4.id), { budget_ask: true, budget_reason: 'Breakdown' }, acc); check('asked: kept as a draft', r.ok && r.data.budgetCheck.asked && Store.get('fin.voucher', e4.id).status === 'draft' && Store.find('fin.budget_exception', x => x.status === 'asked' && x.source_id === e4.id).length === 1, r);
let ov = ok(api('bud.overList', {}, owner), 'ov');
check('the owner sees it first', ov.canDecide && ov.rows[0].status === 'asked' && ov.rows[0].over === 10600 && ov.rows[0].reason === 'Breakdown', ov.rows[0]);
check('still waiting', post(Store.get('fin.voucher', e4.id), {}, acc).data.budgetCheck.waiting === true);
check('Accounts cannot allow it', !api('bud.overDecide', { id: ov.rows[0].id, decision: 'allow' }, acc).ok);
check('refusing needs a reason', !api('bud.overDecide', { id: ov.rows[0].id, decision: 'refuse' }, owner).ok);
ok(api('bud.overDecide', { id: ov.rows[0].id, version: ov.rows[0].version, decision: 'allow' }, owner), 'allow');
check('who asked is told', Store.find('wf.notification', n => n.recipient_id === uid('meera@demo.in') && /is allowed/.test(n.body)).length === 1);
{ const v4 = Store.get('fin.voucher', e4.id); ok(api('vouchers.save', { id: v4.id, version: v4.version, kind: 'expense_bill', voucher_date: '2026-11-20', narration: 'Servicing', party_id: vend.party.id, vendor_bill_no: 'FX/4', vendor_bill_date: '2026-11-20', lines: [{ ledger_id: exp, amount: 30000, tax_code_id: g18, cost_centre_id: press }] }, acct), 'larger'); }
r = post(Store.get('fin.voucher', e4.id), {}, acc); check('a larger one is not covered', r.ok && r.data.budgetCheck && r.data.budgetCheck.canAsk, r);
{ const v4 = Store.get('fin.voucher', e4.id); ok(api('vouchers.save', { id: v4.id, version: v4.version, kind: 'expense_bill', voucher_date: '2026-11-20', narration: 'Servicing', party_id: vend.party.id, vendor_bill_no: 'FX/4', vendor_bill_date: '2026-11-20', lines: [{ ledger_id: exp, amount: 25000, tax_code_id: g18, cost_centre_id: press }] }, acct), 'back'); }
r = post(Store.get('fin.voucher', e4.id), {}, acc); check('posted', r.ok && r.data.status === 'posted' && Store.find('fin.budget_exception', x => x.status === 'used' && x.source_id === e4.id).length === 1, r);
v = V({ kind: 'payment', voucher_date: '2026-11-20', lines: [{ ledger_id: led('5530').id, amount: 6000 }] });
r = post(v, { budget_ok: true }); check('the owner needs a reason', r.ok && r.data.budgetCheck.needReason && r.data.status === 'draft');
r = post(v, { budget_ok: true, budget_reason: 'Repairs' }); check('posted with it', r.ok && r.data.status === 'posted' && Store.find('fin.budget_exception', x => x.doc_no === r.data.no && x.status === 'used').length === 1, r);
v = V({ kind: 'payment', voucher_date: '2026-11-20', lines: [{ ledger_id: led('5530').id, amount: 10 }] });
r = post(v, { budget_ask: true, budget_reason: 'Tea' }, acc); check('the Accounts Manager asks', r.ok && r.data.budgetCheck.asked, r);
ov = ok(api('bud.overList', {}, gm), 'ov'); ok(api('bud.overDecide', { id: ov.rows[0].id, version: ov.rows[0].version, decision: 'refuse', note: 'No' }, gm), 'ref');
r = post(v, {}, acc); check('refused: may ask again', r.ok && r.data.budgetCheck.canAsk && r.data.status === 'draft');
// Finance app: material given from the store to a cost centre (issues.create) is the stores' own: no stock here

// ================= revise, next year
let rv2 = ok(api('bud.revise', { id: b.id }, acct), 'rev'); check('a revision starts from the same lines', rv2.status === 'draft' && rv2.revision === 1 && rv2.totals.expense === 12000);
check('only one at a time', !api('bud.revise', { id: b.id }, acct).ok);
rv2 = ok(api('bud.save', { id: rv2.id, version: rv2.version, name: 'Company plan', lines: [L('5530', flat(2000)), L('4900', flat(5000)), L('1500', nov(50000))] }, acct), 'rs');
rv2 = ok(api('bud.submit', { id: rv2.id, version: rv2.version }, acct), 's');
rv2 = ok(api('bud.decide', { id: rv2.id, version: rv2.version, decision: 'approve' }, gm), 'd');
check('it replaces the old one', rv2.status === 'approved' && Store.get('fin.budget', b.id).status === 'replaced' && ok(api('bud.report', {}, acct), 'r').rows.find(x => x.code === '5530').year === 24000);
let st = ok(api('bud.start', { year: '2027-28', from: 'budget', pct: 10 }, acct), 'st'); check('next year from this year’s budget, 10% more', st.lines.find(l => l.code === '5530').months[0] === 2200);
st = ok(api('bud.start', { year: '2027-28', from: 'actual', pct: 0 }, acct), 'st2'); check('or from the actual figures', st.lines.find(l => l.code === '5530').months[2] === 3000 && st.lines.find(l => l.code === '4900').months[2] === 30000);
let n = ok(api('bud.save', { year: '2027-28', lines: st.lines }, acct), 'n'); ok(api('bud.cancel', { id: n.id, version: n.version }, acct), 'cancel');
check('a draft is cancelled; an approved one is not', Store.get('fin.budget', n.id).status === 'cancelled' && !api('bud.cancel', { id: rv2.id }, acct).ok);

// ================= department head, nightly
const d5 = Store.find('mdm.department', x => x.code === 'D5')[0]; Store.apply('mdm.department', [], [{ id: d5.id, row: Object.assign({}, d5, { head_user_id: uid('paul@demo.in') }) }]); Store._memo = {};
check('a department head sees their cost centre', tiles(prod).includes('budgets') && ok(api('bud.report', { ccId: press }, prod), 'r').rows.length > 0);
check('but not the company, nor another', !api('bud.report', {}, prod).ok && !api('bud.report', { ccId: fac }, prod).ok);
Store._memo = {}; Store.scope(co); let hits = dtBudgetNightly_(Jobs.sysUser(co)); Store.scope(null);
check('servicing is over: told once', hits >= 1 && Store.find('wf.notification', x => x.recipient_id === uid('gita@demo.in') && /of the year's budget/.test(x.body)).length >= 1, hits);
Store._memo = {}; Store.scope(co); hits = dtBudgetNightly_(Jobs.sysUser(co)); Store.scope(null); check('not again', hits === 0);
check('auditor role may read budgets, not change them', (() => { const g = Store.find('mdm.role_permission', x => true); const ro = Store.find('mdm.role', x => x.code === 'STAT_AUDITOR')[0]; const codes = g.filter(x => x.role_id === ro.id).map(x => (Store.get('mdm.permission', x.permission_id) || {}).code); return codes.includes('fin.budget.view') && !codes.some(c => /^fin\.budget.*\.(create|edit|approve)/.test(c)); })());
done();
