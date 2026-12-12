// pstores port: part 1 only, an outside vendor (no selling here, so no bills between group companies).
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
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const A = Store.all('mdm.company')[0];
const across = fn => Store.acrossCompanies(fn);
const jsum = (co, code, side) => across(() => { const led = Store.find('mdm.ledger', l => l.company_id === co && l.code === code)[0]; return Math.round(Store.find('fin.journal_line', l => l.ledger_id === led.id).reduce((s, l) => s + Number(l[side] || 0), 0) * 100) / 100; });
let r;

const bankOf = co => across(() => Store.find('mdm.bank_account', b => b.company_id === co && b.account_kind !== 'cash')[0]);
const ledBal = (co, ledgerId) => across(() => Math.round(Store.find('fin.journal_line', l => l.company_id === co && l.ledger_id === ledgerId).reduce((s, l) => s + Number(l.debit || 0) - Number(l.credit || 0), 0) * 100) / 100);
const oiOf = (co, no) => across(() => Store.find('fin.open_item', x => x.company_id === co && x.document_no === no)[0]);
const bankA = bankOf(A.id);
check('payments returned and refunds from vendors are here', /returned/.test(Config.table('fin.payment').cols.find(c => c.n === 'status').ch) && Config.has('fin.vendor_refund'));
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

done();
