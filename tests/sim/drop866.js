// Drop 8.6.6: payments between group companies. The set-up of drop863 (A bills B Rs 3,150; B posts it); B pays Rs 1,000, which lands in A's
// books and A records it as a receipt against its bill; a receipt A had recorded first is matched to B's payment; a payment A turns down.
// Group balances explain a payment recorded on one side only. Figures by hand.
const { check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || (r.errors && r.errors[0] && r.errors[0].message) || '';
const msg = r => JSON.stringify(r.errors || r);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'admin@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const acc = addUser(dt, 'Arun Accounts', 'arun@demo.in', ['ACC_MGR']);
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const cashier = addUser(dt, 'Cathy Cash', 'cathy@demo.in', ['CASHIER']);
const A = Store.all('mdm.company')[0];
const across = fn => Store.acrossCompanies(fn);
const jsum = (co, code, side) => across(() => { const led = Store.find('mdm.ledger', l => l.company_id === co && l.code === code)[0]; return Math.round(Store.find('fin.journal_line', l => l.ledger_id === led.id).reduce((s, l) => s + Number(l[side] || 0), 0) * 100) / 100; });
let r;

// ================= 0. the group: B added with its own people
const B = Store.get('mdm.company', ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, sup), 'add').id);
ok(api('company.switch', { id: B.id }, dt), 'dt to B');
const mk = (name, login, roles) => { const x = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, x.tempPin, '583920'); };
const supB = mk('Bala Admin', 'bala@spices.in', ['CLIENT_SUPER']), accB = mk('Babu Accounts', 'babu@spices.in', ['ACC_MGR']), acctB = mk('Bindu Accountant', 'bindu@spices.in', ['ACCOUNTANT']);
const pexB = mk('Biju Purchase', 'biju@spices.in', ['PURCHASE_EXEC']), storeB = mk('Benny Store', 'benny@spices.in', ['STOREKEEPER']);
const tB = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 5)[0].id;
const sugarB = ok(api('items.save', { name: 'Brown Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: tB, rate: 70, conversions: [{ uom: 'BAG', factor: 25 }], purchase_uom: 'BAG' }, dt), 'item B').item;
ok(api('items.verifyTax', { id: sugarB.id, version: Store.get('mdm.item', sugarB.id).version }, accB), 'tax B');
const vendA = ok(api('parties.save', party({ name: 'Demo Traders', phone: '9847000111', customer: false, vendor: true }), pexB), 'vendor A in B').party;
ok(api('parties.verify', { id: vendA.id, version: Store.get('mdm.party', vendA.id).version }, accB), 'verify');
ok(api('company.switch', { id: A.id }, dt), 'dt to A');

// ================= 1. A's item, stock and the customer that stands for B
const sugarA = ok(api('items.save', { name: 'Brown sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: tB, rate: 62 }, dt), 'item A').item;
ok(api('items.verifyTax', { id: sugarA.id, version: Store.get('mdm.item', sugarA.id).version }, acc), 'tax A');
ok(api('items.opening', { id: sugarA.id, qty: 200, unit_cost: 40 }, dt), 'opening');
const custB = ok(api('parties.save', party({ name: 'Kerala Spices LLP', gstin: '32AAKFK1234L1Z5', phone: '9847000222' }), sales), 'customer B in A').party;
const terms = ok(api('parties.get', {}, acc), 'lk').terms, t30 = terms.find(t => t.name === '30 days').id;
ok(editParty(acc, custB.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');

// ================= 2. linking on Group companies
r = api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: A.id }, owner);
const gA = ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: B.id }, owner), 'link in A');
r = api('groups.save', { name: 'Kerala Spices again', relation: 'sister_concern', legal_form: 'llp', common_control: 'Same partners', company_ref_id: B.id }, owner);
ok(api('groups.save', { name: 'Demo Traders', relation: 'holding', legal_form: 'company', holding_pct: 60, party_id: vendA.id, company_ref_id: A.id }, supB), 'link in B');

// ================= 3. B orders from A
const po = approvedPo(ok(api('po.save', { vendorPartyId: vendA.id, lines: [{ item_id: sugarB.id, qty: 2, uom: 'BAG', rate: 1500 }], submit: true }, pexB), 'po').order, pexB);
let io = ok(api('ic.orders', {}, sales), 'orders').rows;
r = api('ic.makeOrder', { poId: po.id }, sales);
const so = ok(r, 'make order').order;
r = api('ic.makeOrder', { poId: po.id }, sales);
r = api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === custB.id)[0].id, icPoId: po.id, lines: [{ item_id: sugarA.id, qty: 5 }] }, sales);

// ================= 4. A confirms, delivers and bills
ok(api('orders.confirm', { id: so.id }, sales), 'confirm');
const sol = Store.find('sales.so_line', l => l.sales_order_id === so.id)[0];
ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: sol.id, qty: 50 }] }, store), 'deliver');
const inv = ok(api('invoices.create', { orderId: so.id }, sales), 'invoice');
const ib = across(() => Store.find('purchase.ic_bill', x => x.invoice_id === inv.id)[0]);
const ibl = JSON.parse(ib.lines)[0];

let bal = ok(api('ic.balances', {}, acc), 'bal').rows.find(x => x.id === B.id);

// ================= 5. B receives and posts
let bl = ok(api('ic.bills', {}, acctB), 'B bills');
r = api('ic.post', { id: ib.id, version: ib.version }, acctB);
const pol = Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0];
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: pol.id, qty: 2 }] }, storeB), 'grn');
r = api('ic.post', { id: ib.id, version: ib.version }, acctB);
const posted = ok(r, 'post');
r = api('ic.post', { id: ib.id }, acctB);
bal = ok(api('ic.balances', {}, acc), 'bal').rows.find(x => x.id === B.id);
// ================= Drop 8.6.6
check('dictionary dd-1.37: payments from group companies; a receipt keeps the payment it records',
  Number(DT.DD_VERSION) >= 1.37 && /payment/.test(Config.table('fin.ic_note').cols.find(c => c.n === 'kind').ch) && Config.table('fin.receipt').cols.some(c => c.n === 'ic_note_id'));
const payNotes = () => across(() => Store.find('fin.ic_note', n => n.company_id === A.id && n.kind === 'payment'));
const icNote = id => across(() => Store.get('fin.ic_note', id));
const balOf = (tok, other) => ok(api('ic.balances', {}, tok), 'bal').rows.find(x => x.id === other).trade;
const notesTo = (co, re) => across(() => Store.find('wf.notification', n => n.company_id === co && re.test(n.body)));

// ================= 1. B pays ₹1,000 against A's bill
ok(api('company.switch', { id: B.id }, dt), 'dt to B');
const pay1 = ok(api('payments.create', { partyId: vendA.id, amount: 1000, mode: 'neft_rtgs', instrument_no: 'UTR-55' }, accB), 'B pays');
ok(api('company.switch', { id: A.id }, dt), 'dt to A');
let pn = payNotes();
check('the payment lands in A\'s books, waiting, against A\'s bill', pn.length === 1 && pn[0].status === 'waiting' && Number(pn[0].total_value) === 1000 && pn[0].pay_mode === 'neft_rtgs' && pn[0].reference === 'UTR-55' && pn[0].party_id === custB.id && JSON.parse(pn[0].lines)[0].invoice_no === inv.no, pn[0]);
check('A\'s cashier is told to record the receipt', notesTo(A.id, /paid you ₹1,000 .*record the receipt/).some(n => n.link === 'collect'));
let t = balOf(acc, B.id);
check('A\'s balances: A says ₹3,150, B ₹2,150; their payment not yet recorded here explains the ₹1,000', t.ourNet === 3150 && t.theirNet === 2150 && t.diff === 1000 && t.items.length === 1 && t.items[0].kind === 'note_theirs_open' && t.items[0].note === 'payment' && t.items[0].effect === 1000 && t.unexplained === 0, t);
t = balOf(accB, A.id);
check('…and B\'s view agrees (₹1,000, explained)', t.diff === 1000 && t.items.length === 1 && t.items[0].kind === 'note_ours_open' && t.unexplained === 0, t);
let lp = ok(api('ic.payments', {}, cashier), 'list');
check('A\'s cashier sees it under Collect › Payments from group companies, with the bill it paid and A\'s bank accounts', lp.rows.length === 1 && lp.rows[0].canTake && lp.rows[0].bills[0].no === inv.no && lp.rows[0].bills[0].amount === 1000 && lp.banks.length >= 1, lp.rows[0]);
const bank = lp.banks.find(b => b.kind !== 'cash');
const tk = ok(api('ic.payTake', { id: pn[0].id, version: pn[0].version, bank_account_id: bank.id }, cashier), 'take');
check('recorded as A\'s receipt: ₹1,000 set against A\'s bill', tk.row.status === 'posted' && tk.row.receipt && tk.receipt.allocated.length === 1 && tk.receipt.allocated[0].no === inv.no && tk.receipt.allocated[0].amount === 1000, tk);
const rc1 = Store.get('fin.receipt', tk.receipt.id);
check('the receipt keeps their payment, way and reference', rc1.ic_note_id === pn[0].id && rc1.mode === 'neft_rtgs' && rc1.instrument_no === 'UTR-55' && Number(rc1.amount) === 1000);
check('B is told', notesTo(B.id, /recorded your payment/).length >= 1);
r = api('ic.payTake', { id: pn[0].id }, cashier);
check('it cannot be recorded twice', !r.ok && /is posted/.test(msg(r)), msg(r));
t = balOf(acc, B.id);
check('both books agree: ₹2,150', t.ourNet === 2150 && t.theirNet === 2150 && t.diff === 0 && !t.items.length, t);

// ================= 2. A recorded the receipt first
// 2a. same amount and reference: linked at once
ok(api('receipts.create', { partyId: custB.id, amount: 500, mode: 'neft_rtgs', instrument_no: 'UTR-77' }, cashier), 'A receives first');
ok(api('company.switch', { id: B.id }, dt), 'dt to B');
ok(api('payments.create', { partyId: vendA.id, amount: 500, mode: 'neft_rtgs', instrument_no: 'utr-77' }, accB), 'B pays 500');
ok(api('company.switch', { id: A.id }, dt), 'dt to A');
const n2 = payNotes().find(n => /UTR-77/i.test(n.reference));
const rc2 = Store.find('fin.receipt', x => x.instrument_no === 'UTR-77')[0];
check('the same amount and reference: B\'s payment is linked to A\'s receipt at once, no notice to record it', n2.status === 'posted' && n2.our_note_id === rc2.id && rc2.ic_note_id === n2.id && !notesTo(A.id, /paid you ₹500/).length, n2);
t = balOf(acc, B.id);
check('books agree: ₹1,650', t.ourNet === 1650 && t.theirNet === 1650 && t.diff === 0 && !t.items.length, t);
// 2b. same amount, another reference: shown to match, matched by hand
ok(api('receipts.create', { partyId: custB.id, amount: 300, mode: 'neft_rtgs', instrument_no: 'NEFT 80' }, cashier), 'A receives 300');
ok(api('company.switch', { id: B.id }, dt), 'dt to B');
ok(api('payments.create', { partyId: vendA.id, amount: 300, mode: 'neft_rtgs', instrument_no: 'UTR-80' }, accB), 'B pays 300');
ok(api('company.switch', { id: A.id }, dt), 'dt to A');
const n2b = payNotes().find(n => n.reference === 'UTR-80');
t = balOf(acc, B.id);
check('another reference: books agree, and the payment is listed to match (counts as recorded)', n2b.status === 'waiting' && t.diff === 0 && t.items.length === 1 && t.items[0].note === 'payment_match' && t.items[0].effect === 0 && t.unexplained === 0, t);
const v2 = ok(api('ic.payments', { status: 'waiting' }, cashier), 'l2').rows.find(x => x.id === n2b.id);
check('A\'s own receipt of the same amount is offered to match', v2.matches.length === 1 && v2.matches[0].reference === 'NEFT 80', v2.matches);
r = api('ic.payMatch', { id: n2b.id, receiptId: rc1.id }, cashier);
check('a receipt already linked to another payment cannot be matched', !r.ok && /not linked to another payment/.test(err(r)), err(r));
const rcCount = Store.find('fin.receipt', x => x.party_id === custB.id).length;
const m2 = ok(api('ic.payMatch', { id: n2b.id, version: n2b.version, receiptId: v2.matches[0].id }, cashier), 'match');
check('matched: posted, no second receipt made', m2.status === 'posted' && m2.receipt.id === v2.matches[0].id && Store.find('fin.receipt', x => x.party_id === custB.id).length === rcCount);
t = balOf(acc, B.id);
check('books agree: ₹1,350, nothing listed', t.ourNet === 1350 && t.theirNet === 1350 && t.diff === 0 && !t.items.length, t);

// 2c. A records by hand after B paid, with the same reference: linked when the receipt is saved
ok(api('company.switch', { id: B.id }, dt), 'dt to B');
ok(api('payments.create', { partyId: vendA.id, amount: 200, mode: 'upi', instrument_no: 'UPI-42' }, accB), 'B pays 200');
ok(api('company.switch', { id: A.id }, dt), 'dt to A');
ok(api('receipts.create', { partyId: custB.id, amount: 200, mode: 'upi', instrument_no: 'UPI-42' }, cashier), 'A receives 200');
const n2c = payNotes().find(n => n.reference === 'UPI-42');
check('a receipt typed in later with the same amount and reference links itself to B\'s payment', n2c.status === 'posted' && Store.get('fin.receipt', n2c.our_note_id).instrument_no === 'UPI-42');

// ================= 3. a payment turned down
ok(api('company.switch', { id: B.id }, dt), 'dt to B');
ok(api('payments.create', { partyId: vendA.id, amount: 100, mode: 'upi', instrument_no: 'UPI-9' }, accB), 'B pays 100');
ok(api('company.switch', { id: A.id }, dt), 'dt to A');
const n3 = payNotes().find(n => n.reference === 'UPI-9');
const d3 = ok(api('ic.noteDecline', { id: n3.id, version: n3.version, reason: 'Nothing came into our bank' }, cashier), 'decline');
check('turned down with the reason; B is told', d3.status === 'declined' && notesTo(B.id, /turned down payment .*Nothing came into our bank/).length >= 1);
t = balOf(acc, B.id);
check('the turned-down ₹100 explains the difference', t.diff === 100 && t.items.length === 1 && t.items[0].status === 'declined' && t.items[0].effect === 100 && t.unexplained === 0, t);
check('only the payer sends: receipts made in A put nothing in B\'s books', across(() => Store.find('fin.ic_note', n => n.company_id === B.id && n.kind === 'payment')).length === 0);

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
