// Drop 19.69: money that comes back from a vendor, and between group companies. On the set-up of drop863/866 (A bills B ₹3,150; B posts it):
// an outside vendor's advance paid back in part and a cheque to it returned by the bank; B's payment to A returned on B's side first and
// on A's side first; a payment returned before A recorded it (withdrawn); A's refund of B's advance recorded in B's books, linked by
// reference when B had entered it first, turned down; Group balances explain each step. Figures by hand.
const { check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
const setS = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); ok(api('settings.save', { key, version: s.version, value }, dt), key); };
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
// ================= Drop 19.69
check('dictionary dd-2.62: payments returned, refunds from vendors, refunds and returns between group companies',
  Number(DT.DD_VERSION) >= 2.62 && /returned/.test(Config.table('fin.payment').cols.find(c => c.n === 'status').ch) && Config.has('fin.vendor_refund') && /refund/.test(Config.table('fin.ic_note').cols.find(c => c.n === 'kind').ch) && /withdrawn/.test(Config.table('fin.ic_note').cols.find(c => c.n === 'status').ch));
const notesTo = (co, re) => across(() => Store.find('wf.notification', n => n.company_id === co && re.test(n.body)));
const icOf = (kind, srcId) => across(() => Store.find('fin.ic_note', n => n.kind === kind && n.source_id === srcId)[0]);
const balOf = (tok, other) => ok(api('ic.balances', {}, tok), 'bal').rows.find(x => x.id === other).trade;
const oiOf = (co, no) => across(() => Store.find('fin.open_item', x => x.company_id === co && x.document_no === no)[0]);
const billB = () => across(() => Store.find('fin.open_item', x => x.company_id === B.id && x.side === 'payable' && x.kind === 'bill')[0]);
const billA = () => across(() => Store.find('fin.open_item', x => x.company_id === A.id && x.side === 'receivable' && x.kind === 'invoice' && x.document_no === inv.no)[0]);
const bankOf = co => across(() => Store.find('mdm.bank_account', b => b.company_id === co && b.account_kind !== 'cash')[0]);
const ledBal = (co, ledgerId) => across(() => Math.round(Store.find('fin.journal_line', l => l.company_id === co && l.ledger_id === ledgerId).reduce((s, l) => s + Number(l.debit || 0) - Number(l.credit || 0), 0) * 100) / 100);
const bankA = bankOf(A.id), bankB = bankOf(B.id);
check('B owes A ₹3,150 on the bill, posted on both sides', Number(billB().balance) === 3150 && Number(billA().balance) === 3150, [billB().balance, billA().balance]);

// ---- 1. an outside vendor: an advance paid back in part, and a payment returned by the bank
const vOut = ok(api('parties.save', party({ name: 'Cochin Packaging', phone: '9847000333', customer: false, vendor: true }), dt), 'outside vendor').party;
ok(api('parties.verify', { id: vOut.id, version: Store.get('mdm.party', vOut.id).version }, acc), 'verify out');
const adv = ok(api('payments.create', { partyId: vOut.id, amount: 5000, mode: 'neft_rtgs', instrument_no: 'UTR-ADV1' }, acc), 'advance');
check('a payment with no bills is an advance of ₹5,000', adv.advance === 5000);
let made = ok(api('payments.made', {}, acc), 'made');
check('Pay vendors › Money back lists the advance', made.advances.some(x => x.paymentId === adv.id && x.left === 5000) && made.canAct, made.advances);
r = api('payments.refund', { paymentId: adv.id, amount: 6000, mode: 'neft_rtgs', instrument_no: 'R-1', reason: 'Order cancelled', bank_account_id: bankA.id }, acc);
check('more than the advance left is refused', !r.ok && /5,000/.test(err(r)), err(r));
r = api('payments.refund', { paymentId: adv.id, amount: 2000, mode: 'neft_rtgs', reason: 'Order cancelled', bank_account_id: bankA.id }, acc);
check('a bank refund needs its reference', !r.ok && /instrument_no/.test(err(r)), err(r));
const bankA0 = ledBal(A.id, bankA.ledger_id);
const vr1 = ok(api('payments.refund', { paymentId: adv.id, amount: 2000, mode: 'neft_rtgs', instrument_no: 'R-1', reason: 'Order cancelled', bank_account_id: bankA.id }, acc), 'refund');
const vrRow = Store.get('fin.vendor_refund', vr1.id);
check('refund VRF recorded: ₹2,000 into the bank, ₹3,000 of the advance left', /^VRF\//.test(vr1.no) && vr1.left === 3000 && ledBal(A.id, bankA.ledger_id) === bankA0 + 2000 && Number(oiOf(A.id, adv.no).balance) === -3000, [vr1, oiOf(A.id, adv.no).balance]);
check('the refund is in the edit log', Store.find('wf.audit_log', a => a.record_id === vr1.id).length > 0 && !!vrRow.journal_entry_id);
r = api('payments.return', { id: adv.id, reason: 'Account closed' }, acc);
check('a payment the vendor paid part of back cannot be marked returned', !r.ok && /refund/.test(err(r)), err(r));
const p2 = ok(api('payments.create', { partyId: vOut.id, amount: 1500, mode: 'cheque', instrument_no: '000451' }, acc), 'cheque');
r = api('payments.return', { id: p2.id, reason: '' }, acc);
check('the bank\'s reason is needed', !r.ok && /reason/.test(err(r)), err(r));
const bankA1 = ledBal(A.id, bankA.ledger_id);
const ret = ok(api('payments.return', { id: p2.id, reason: 'Signature differs', bank_charges: 118 }, acc), 'return');
const p2r = Store.get('fin.payment', p2.id);
check('cheque 000451 returned: ₹1,500 back in the bank less ₹118 charges, the payment marked returned', p2r.status === 'returned' && p2r.return_reason === 'Signature differs' && Number(p2r.return_charges) === 118 && ledBal(A.id, bankA.ledger_id) === bankA1 + 1500 - 118 && Number(oiOf(A.id, p2.no).balance) === 0, [p2r.status, ledBal(A.id, bankA.ledger_id) - bankA1]);
check('no group company: nothing sent across', !ret.group);
r = api('payments.return', { id: p2.id, reason: 'again' }, acc);
check('a returned payment cannot be returned again', !r.ok, err(r));
made = ok(api('payments.made', {}, acc), 'made');
check('it is listed under Returned, not among payments made', made.returned.some(x => x.id === p2.id) && !made.payments.some(x => x.id === p2.id));
r = api('payments.return', { id: adv.id, reason: 'x' }, store);
check('the storekeeper cannot mark a payment returned', !r.ok);

// ---- 2. B's payment comes back after A recorded it: B first, then A
const payB1 = ok(api('payments.create', { partyId: vendA.id, amount: 3150, mode: 'neft_rtgs', instrument_no: 'UTR-901', billIds: [billB().id] }, accB), 'B pays the bill');
check('B\'s bill is paid', Number(billB().balance) === 0);
let n1 = icOf('payment', payB1.id);
const lp1 = ok(api('ic.payments', {}, cashier), 'list');
const tk1 = ok(api('ic.payTake', { id: n1.id, version: n1.version, bank_account_id: bankA.id }, cashier), 'A records it');
check('A recorded it and its bill is paid', tk1.row.status === 'posted' && Number(billA().balance) === 0);
const retB = ok(api('payments.return', { id: payB1.id, reason: 'Beneficiary account mismatch' }, accB), 'B: returned');
n1 = icOf('payment', payB1.id);
check('B marks it returned: its bill is open again (₹3,150)', retB.reopened.length === 1 && Number(billB().balance) === 3150 && retB.group === 'returned', retB);
check('A\'s note is marked returned and A is told to mark its receipt returned', n1.status === 'returned' && notesTo(A.id, /came back unpaid: Beneficiary account mismatch\. Mark your receipt returned/).length >= 1, n1.status);
let tA = balOf(acc, B.id), tBal = balOf(accB, A.id);
check('Group balances explain it from both sides (returned on one side only)', tA.unexplained === 0 && tBal.unexplained === 0 && tA.items.some(x => x.note === 'payment_returned' && x.effect === -3150) && tBal.items.some(x => x.note === 'payment_returned'), [tA.items, tBal.items, tA.unexplained, tBal.unexplained]);
let bo = ok(api('receipts.bounced', {}, acc), 'bounced');
const gRow = bo.cheques.find(c => c.id === tk1.receipt.id);
check('A\'s Cheques returned lists the transfer (not a cheque) marked as from a group company, first', !!gRow && gRow.group && gRow.group.company === 'Kerala Spices' && bo.cheques[0].id === tk1.receipt.id, bo.cheques.slice(0, 2));
r = api('receipts.bounce', { id: tk1.receipt.id, version: gRow.version, reason: 'Returned by Kerala Spices\' bank', bounced_on: dtYmd_(new Date()) }, acc);
const rcA = Store.get('fin.receipt', tk1.receipt.id);
check('A marks its receipt returned: its bill is open again, no demand notice, no credit hold', r.ok && rcA.status === 'bounced' && !rcA.notice_due && Number(billA().balance) === 3150 && !r.data.hold, [r.ok && r.data, rcA.notice_due, err(r)]);
check('B is not asked again (it had marked its side first)', notesTo(B.id, /says your payment PAY/).length === 0);
tA = balOf(acc, B.id); tBal = balOf(accB, A.id);
check('both sides returned: nothing left to explain', tA.unexplained === 0 && tBal.unexplained === 0 && !tA.items.some(x => x.note === 'payment_returned'), tA.items);

// ---- 3. A's bank returns B's cheque first: B is told and marks its payment returned
const payB2 = ok(api('payments.create', { partyId: vendA.id, amount: 1000, mode: 'cheque', instrument_no: '771122' }, accB), 'B cheque');
let n2 = icOf('payment', payB2.id);
const tk2 = ok(api('ic.payTake', { id: n2.id, version: n2.version, bank_account_id: bankA.id }, cashier), 'A records the cheque');
bo = ok(api('receipts.bounced', {}, acc), 'bounced');
const c2 = bo.cheques.find(c => c.id === tk2.receipt.id);
ok(api('receipts.bounce', { id: c2.id, version: c2.version, reason: 'Funds insufficient', bounced_on: dtYmd_(new Date()), bank_charges: 59 }, acc), 'A bounces');
n2 = icOf('payment', payB2.id);
check('A marks the cheque returned: the note is returned and B is told to mark its payment returned', n2.status === 'returned' && notesTo(B.id, /says your payment .* came back unpaid: Funds insufficient\. Mark it returned under Pay vendors/).length >= 1, n2.status);
let madeB = ok(api('payments.made', {}, accB), 'B made');
const gb = madeB.payments.find(x => x.id === payB2.id);
check('B\'s Payments made shows it first, returned by Demo Traders', gb && gb.groupReturned && gb.groupReturned.reason === 'Funds insufficient' && madeB.payments[0].id === payB2.id, madeB.payments.slice(0, 2));
const retB2 = ok(api('payments.return', { id: payB2.id, reason: 'Funds insufficient' }, accB), 'B returns');
check('B marks it returned: nothing more sent to A', retB2.group === 'returned' && notesTo(A.id, /’s payment .* came back unpaid: Funds insufficient/).length === 0, retB2);
tA = balOf(acc, B.id);
check('Group balances: nothing left to explain after both sides', tA.unexplained === 0, tA);

// ---- 4. B's payment comes back before A recorded it: withdrawn
const payB3 = ok(api('payments.create', { partyId: vendA.id, amount: 500, mode: 'upi', instrument_no: 'UPI-77' }, accB), 'B pays 500');
ok(api('payments.return', { id: payB3.id, reason: 'UPI reversed' }, accB), 'B returns before A');
const n3 = icOf('payment', payB3.id);
check('not yet recorded by A: the note is withdrawn, A is told there is nothing to record', n3.status === 'withdrawn' && notesTo(A.id, /UPI reversed\. Nothing to record/).length >= 1, n3.status);
check('it is not waiting under Collect any more', !ok(api('ic.payments', { status: 'waiting' }, cashier), 'w').rows.some(x => x.id === n3.id));
check('Group balances leave it out', !balOf(acc, B.id).items.some(x => x.no === payB3.no) && balOf(acc, B.id).unexplained === 0);

// ---- 5. A refunds part of an advance B paid: lands in B's books, B records it against that payment
setS('receipts.refund_voucher', 'yes');
const payB4 = ok(api('payments.create', { partyId: vendA.id, amount: 3150, mode: 'neft_rtgs', instrument_no: 'UTR-905', billIds: [billB().id] }, accB), 'B pays the bill again');
const payB5 = ok(api('payments.create', { partyId: vendA.id, amount: 2000, mode: 'neft_rtgs', instrument_no: 'UTR-906' }, accB), 'B pays an advance');
check('B\'s second payment is an advance of ₹2,000', payB5.advance === 2000);
[payB4, payB5].forEach(p => { const n = icOf('payment', p.id); ok(api('ic.payTake', { id: n.id, version: n.version, bank_account_id: bankA.id }, cashier), 'A takes ' + p.no); });
const rc5 = Store.get('fin.receipt', icOf('payment', payB5.id).our_note_id);
const ro = ok(api('refunds.open', {}, acc), 'open');
check('A\'s Refunds lists B\'s ₹2,000 on account', ro.open.some(x => x.receiptId === rc5.id && x.left === 2000), ro.open);
const rf1 = ok(api('refunds.create', { receiptId: rc5.id, amount: 1200, mode: 'neft_rtgs', bank_account_id: bankA.id, instrument_no: 'RF-1', reason: 'Order reduced' }, acc), 'A refunds');
let n5 = icOf('refund', rf1.id);
check('the refund lands in B\'s books waiting, naming B\'s payment', n5 && n5.company_id === B.id && n5.status === 'waiting' && n5.doc_id === payB5.id && Number(n5.total_value) === 1200 && n5.reference === 'RF-1', n5);
check('B\'s Accounts is told', notesTo(B.id, /refunded you ₹1,200 .*Money back from vendors/).length >= 1);
madeB = ok(api('payments.made', {}, accB), 'B made');
check('B sees it under Money back from vendors', madeB.groupRefunds.length === 1 && madeB.groupRefunds[0].payment === payB5.no && madeB.groupRefunds[0].canTake, madeB.groupRefunds);
tA = balOf(acc, B.id);
check('until B records it, Group balances explain the ₹1,200', tA.unexplained === 0 && tA.items.some(x => x.note === 'refund' && x.amount === 1200), tA.items);
r = api('ic.refundTake', { id: n5.id, version: n5.version, bank_account_id: bankB.id }, storeB);
check('B\'s storekeeper cannot record it', !r.ok);
const bankB0 = ledBal(B.id, bankB.ledger_id);
const tk5 = ok(api('ic.refundTake', { id: n5.id, version: n5.version, bank_account_id: bankB.id }, accB), 'B records the refund');
n5 = icOf('refund', rf1.id);
const vrB = across(() => Store.get('fin.vendor_refund', tk5.refund.id));
check('B records it: ₹1,200 into its bank, ₹800 of its advance left, same reference', n5.status === 'posted' && vrB.payment_id === payB5.id && vrB.instrument_no === 'RF-1' && vrB.ic_note_id === n5.id && ledBal(B.id, bankB.ledger_id) === bankB0 + 1200 && Number(oiOf(B.id, payB5.no).balance) === -800, [n5.status, oiOf(B.id, payB5.no).balance]);
check('A is told', notesTo(A.id, /recorded your refund/).length >= 1);
r = api('ic.refundTake', { id: n5.id }, accB);
check('it cannot be recorded twice', !r.ok);
tA = balOf(acc, B.id); tBal = balOf(accB, A.id);
check('Group balances agree once recorded', tA.unexplained === 0 && tBal.unexplained === 0 && !tA.items.some(x => x.note === 'refund'), [tA, tBal]);

// ---- 6. B records a refund by hand first; A's refund with the same amount and reference is linked at once. A refund turned down.
const vrHand = ok(api('payments.refund', { paymentId: payB5.id, amount: 200, mode: 'neft_rtgs', instrument_no: 'rf-3', reason: 'Excess', bank_account_id: bankB.id }, accB), 'B by hand');
const rf3 = ok(api('refunds.create', { receiptId: rc5.id, amount: 200, mode: 'neft_rtgs', bank_account_id: bankA.id, instrument_no: 'RF-3', reason: 'Excess' }, acc), 'A refunds 200');
const n6 = icOf('refund', rf3.id);
check('same amount and reference: linked at once, nothing waits', n6.status === 'posted' && n6.our_note_id === vrHand.id && across(() => Store.get('fin.vendor_refund', vrHand.id)).ic_note_id === n6.id, n6.status);
const rf4 = ok(api('refunds.create', { receiptId: rc5.id, amount: 300, mode: 'neft_rtgs', bank_account_id: bankA.id, instrument_no: 'RF-4', reason: 'Wrong' }, acc), 'A refunds 300');
const n7 = icOf('refund', rf4.id);
r = api('ic.noteDecline', { id: n7.id, version: n7.version, reason: 'We did not receive it' }, accB);
check('B turns down a refund it did not get; A is told', r.ok && icOf('refund', rf4.id).status === 'declined' && notesTo(A.id, /turned down refund .*We did not receive it/).length >= 1, err(r));
check('B\'s advance: ₹600 left (2,000 − 1,200 − 200)', Number(oiOf(B.id, payB5.no).balance) === -600);

// ---- 7. B spent its advance on bills before A's refund: the refund cannot be recorded against any payment, and says how to go on
ok(api('payments.return', { id: payB4.id, reason: 'Recalled by our bank' }, accB), 'B returns the bill payment: the bill is open again');
const n4 = icOf('payment', payB4.id);
const bo4 = ok(api('receipts.bounced', {}, acc), 'b4').cheques.find(c => c.id === n4.our_note_id);
ok(api('receipts.bounce', { id: bo4.id, version: bo4.version, reason: 'Recalled', bounced_on: dtYmd_(new Date()) }, acc), 'A marks it returned too');
const payB6 = ok(api('payments.create', { partyId: vendA.id, amount: 3150, mode: 'neft_rtgs', instrument_no: 'UTR-907', billIds: [billB().id] }, accB), 'B pays the bill once more');
check('B\'s auto set-off leaves its ₹600 advance alone (bills are paid by payments)', Number(oiOf(B.id, payB5.no).balance) === -600);
const rf6 = ok(api('refunds.create', { receiptId: rc5.id, amount: 300, mode: 'neft_rtgs', bank_account_id: bankA.id, instrument_no: 'RF-6', reason: 'Last part' }, acc), 'A refunds 300');
const n8 = icOf('refund', rf6.id);
const big = across(() => Store.get('fin.ic_note', n8.id));
ok(api('ic.refundTake', { id: big.id, version: big.version, bank_account_id: bankB.id }, accB), 'B records 300');
check('₹300 of the advance left in B', Number(oiOf(B.id, payB5.no).balance) === -300);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
// ---- 8. the screens, on a phone: B in Malayalam (a refund waiting, a payment A marked returned), A's Cheques returned
const uikit = require('./uikit.js');
(async () => {
  { const n6p = icOf('payment', payB6.id); ok(api('ic.payTake', { id: n6p.id, version: n6p.version, bank_account_id: bankA.id }, cashier), 'A takes UTR-907: its bill is paid'); }
  const payB8 = ok(api('payments.create', { partyId: vendA.id, amount: 400, mode: 'neft_rtgs', instrument_no: 'UTR-908' }, accB), 'B advance 400');
  const n8b = icOf('payment', payB8.id); const tk8 = ok(api('ic.payTake', { id: n8b.id, version: n8b.version, bank_account_id: bankA.id }, cashier), 'A takes 400');
  ok(api('refunds.create', { receiptId: tk8.receipt.id, amount: 150, mode: 'neft_rtgs', bank_account_id: bankA.id, instrument_no: 'RF-7', reason: 'Price lowered' }, acc), 'A refunds 150');
  const payB9 = ok(api('payments.create', { partyId: vendA.id, amount: 250, mode: 'cheque', instrument_no: '771200' }, accB), 'B cheque 250');
  const n9 = icOf('payment', payB9.id); const tk9 = ok(api('ic.payTake', { id: n9.id, version: n9.version, bank_account_id: bankA.id }, cashier), 'A takes 250');
  const c9 = ok(api('receipts.bounced', {}, acc), 'b9').cheques.find(c => c.id === tk9.receipt.id);
  ok(api('receipts.bounce', { id: c9.id, version: c9.version, reason: 'Stale cheque', bounced_on: dtYmd_(new Date()) }, acc), 'A bounces 250');
  const payB10 = ok(api('payments.create', { partyId: vendA.id, amount: 260, mode: 'neft_rtgs', instrument_no: 'UTR-910' }, accB), 'B 260');
  const n10 = icOf('payment', payB10.id); ok(api('ic.payTake', { id: n10.id, version: n10.version, bank_account_id: bankA.id }, cashier), 'A takes 260');
  ok(api('payments.return', { id: payB10.id, reason: 'Wrong account' }, accB), 'B returns 260');
  ok(api('user.language', { lang: 'ml' }, accB), 'ml');
  const accA2 = ok(api('users.save', { name: 'Anil Accounts', login: 'anil@demo.in', roles: ['ACC_MGR'] }, dt), 'anil'); signInAs('anil@demo.in', accA2.tempPin, '583921');

  const k = await uikit('1969');
  await k.signIn('babu@spices.in', '583920'); await k.go('pay', 2500);
  let t = await k.text();
  k.expect('Pay vendors shows Money back from vendors with Demo Traders’ refund (Malayalam)', t.includes('വെണ്ടർമാരിൽ നിന്ന് തിരികെ കിട്ടിയ പണം') && t.includes('RF-7') && t.includes(payB8.no), t.slice(0, 300));
  k.expect('Payments made is open: a payment came back, marked', t.includes('നടത്തിയ പേയ്‌മെന്റുകൾ') && t.includes('Stale cheque') && t.includes('തിരികെ വന്നു'));
  k.expect('the page fits a phone', await k.fits(), await k.p.evaluate(() => document.documentElement.scrollWidth)); await k.shot('1-pay');
  await k.p.evaluate(() => vmGroupRefund(0)); await k.wait(500); await k.shot('2-refund');
  await k.p.click('#modal button:has-text("റീഫണ്ട് രേഖപ്പെടുത്തുക")'); await k.wait(1200);
  k.expect('Record the refund: saved in B against UTR-908', across(() => Store.find('fin.vendor_refund', r => r.company_id === B.id && r.payment_id === payB8.id && Number(r.amount) === 150)).length === 1);
  const i9 = await k.p.evaluate(no => S.pym.payments.findIndex(x => x.no === no), payB9.no);
  await k.p.evaluate(i => vmReturnForm(i), i9); await k.wait(300);
  k.expect('the return form takes the reason A gave', await k.p.inputValue('#pr_why' + i9) === 'Stale cheque');
  await k.p.evaluate(i => vmReturn(i), i9); await k.wait(1500);
  k.expect('Returned unpaid: B’s payment marked returned', across(() => Store.get('fin.payment', payB9.id)).status === 'returned');
  await k.shot('3-made');
  await k.signIn('anil@demo.in', '583921'); await k.go('bounces', 2000);
  t = await k.text();
  k.expect('A’s Cheques returned lists B’s transfer that came back, first, with B’s reason', /Came back, says Kerala Spices: Wrong account/.test(t) && await k.p.evaluate(() => S.bo.cheques[0].cheque) === 'UTR-910', t.slice(0, 400));
  await k.p.evaluate(() => bounceForm(0)); await k.wait(300);
  k.expect('no charge to the customer within the group; the reason is filled in', !(await k.p.$('#bo_ch0')) && await k.p.inputValue('#bo_why0') === 'Wrong account');
  k.expect('Cheques returned fits a phone', await k.fits()); await k.shot('4-bounces');
  await k.p.evaluate(() => doBounce(0)); await k.wait(1500);
  k.expect('marked returned in A too', Store.find('fin.receipt', r => r.instrument_no === 'UTR-910')[0].status === 'bounced');
  { const ic = dtIntegrityCheck_(Jobs.sysUser(), true); k.expect('integrity after the screens', ic.issues === 0, ic); }
  done(); await k.done();
})();
