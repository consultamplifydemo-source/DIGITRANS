// Finance app (Task 7): the books behind the reports 15.01–15.05, shared by reports.js and uireports.js. Figures by hand.
// 15.01 Day book, today: a journal of ₹5,000 (audit fees Dr / expenses payable Cr) and a contra of ₹2,000 (bank to cash), posted
//   before anything else of the day: debits ₹7,000 = credits ₹7,000.
// 15.02 Voucher register, on day D2 (the day before today, or the day after when today opens the year): three journals, a draft of
//   ₹1,000, one posted of ₹2,000 and one cancelled of ₹500: totals by status draft ₹1,000, posted ₹2,000, cancelled ₹500.
// 15.04 Output GST by bill, the Sales app's 14.11 books as bills without an order: bill A ₹10,000 at 18 % within Kerala to a
//   registered customer (CGST ₹900 + SGST ₹900, GSTR-1 4A); bill B ₹5,000 at 18 % to a registered customer in Karnataka (IGST ₹900,
//   4A); bill C ₹2,000 at 5 % within Kerala to an unregistered customer (CGST ₹50 + SGST ₹50, table 7); a credit note of ₹1,000 at
//   18 % on bill A (CGST −₹90, SGST −₹90, 9B). Taxable ₹16,000, IGST ₹900, CGST ₹860, SGST ₹860; 4A ₹15,000, 7 ₹2,000, 9B −₹1,000.
// 15.05 Input GST by bill: expense bill P ₹10,000 at 18 % within Kerala from a registered vendor (CGST ₹900, SGST ₹900, eligible);
//   Q ₹5,000 at 18 % from a registered vendor in Tamil Nadu (IGST ₹900, eligible); R ₹2,000 at 18 % within Kerala marked blocked
//   (CGST ₹180, SGST ₹180, blocked ₹360). Eligible IGST ₹900, CGST ₹900, SGST ₹900; blocked ₹360; taxable ₹17,000.
// 15.03 Receipts and payments: ₹11,600 received for bill A (₹200 TDS kept back of ₹11,800) into the bank, and ₹5,900 paid from the
//   bank for bill Q: in ₹11,600, out ₹5,900, net ₹5,700.
const { addUser, party, editParty, signInAs } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error('reportbooks: ' + w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
module.exports = function reportBooks() {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const co = Store.all('mdm.company')[0].id;
  const sup = addUser(dt, 'Ravi Admin', 'ravi@fin.in', ['CLIENT_SUPER']);
  const acc = addUser(dt, 'Meera Accounts Manager', 'meera@fin.in', ['ACC_MGR']);
  const acct = addUser(dt, 'Biju Accountant', 'biju@fin.in', ['ACCOUNTANT']);
  const exec = addUser(dt, 'Asha Sales', 'asha@fin.in', ['SALES_EXEC']);
  const led = c => Store.find('mdm.ledger', l => String(l.code) === String(c))[0];
  const today = dtYmd_(dtDay_());
  const fy = Ledger.year(Auth.user(acc), dtDay_()), fyStart = dtYmd_(dtDay_(fy.start_date));
  const shift = n => dtYmd_(new Date(dtDay_().getTime() + n * 864e5));
  const d2 = today === fyStart ? shift(1) : shift(-1);
  const head = Store.find('mdm.branch', b => b.company_id === co)[0];
  Tx.run('reportbooks', Auth.user(acc), tx => tx.update('mdm.branch', head.id, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', address_line1: 'KINFRA Park', city: 'Kochi', state_code: '32', pin_code: '682030' }));
  const lk = ok(api('vouchers.lookups', {}, acct), 'lookups'), bank = lk.banks.find(b => b.kind !== 'cash'), cash = lk.banks.find(b => b.kind === 'cash');
  const grp = n => Store.find('mdm.ledger_group', g => g.name === n)[0];
  ok(api('coa.ledgerSave', { code: '5600', name: 'Audit fees', ledger_group_id: grp('Indirect expenses').id }, acc), 'audit fees');
  ok(api('coa.ledgerSave', { code: '2500', name: 'Expenses payable', ledger_group_id: grp('Current liabilities').id }, acc), 'payable');
  const post = (x, w) => { x = Store.get('fin.voucher', x.id); return ok(api('vouchers.post', { id: x.id, version: x.version }, acc), 'post ' + w); };

  // ---- 15.01: the day's journal and contra, before anything else of the day
  const jv = post(ok(api('vouchers.save', { kind: 'journal', narration: 'Audit fees for the year', lines: [{ ledger_id: led('5600').id, debit: 5000 }, { ledger_id: led('2500').id, credit: 5000 }] }, acct), 'journal'), 'journal');
  const ct = post(ok(api('vouchers.save', { kind: 'contra', narration: 'Cash drawn', bank_account_id: bank.id, to_bank_account_id: cash.id, amount: 2000 }, acct), 'contra'), 'contra');
  const dayBook = api('registers.run', { id: 'day_book', from: today, to: today }, acc);   // read now: later documents post on the same day

  // ---- 15.02: three journals on D2
  const j = (amt, w) => ok(api('vouchers.save', { kind: 'journal', voucher_date: d2, narration: w, lines: [{ ledger_id: led('5600').id, debit: amt }, { ledger_id: led('2500').id, credit: amt }] }, acct), w);
  const vDraft = j(1000, 'Draft fees'), vPosted = post(j(2000, 'Posted fees'), 'posted'), vCancel = j(500, 'Fees not due');
  ok(api('vouchers.cancel', { id: vCancel.id, version: Store.get('fin.voucher', vCancel.id).version, reason: 'Not due' }, acct), 'cancel');

  // ---- 15.04: three bills without an order and a credit note
  const taxes = ok(api('items.get', {}, dt), 'taxes').taxes, g18 = taxes.find(t => t.rate === 18).id, g5 = taxes.find(t => t.rate === 5).id;
  const mkItem = b => { const i = ok(api('items.save', Object.assign({ kind: 'service', base_uom: 'NOS' }, b), dt), 'item ' + b.name).item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'tax'); return Store.get('mdm.item', i.id); };
  const consult = mkItem({ name: 'Consulting', hsn_sac: '998311', tax_code_id: g18, rate: 10000 });
  const design = mkItem({ name: 'Design work', hsn_sac: '998391', tax_code_id: g18, rate: 5000 });
  const manual = mkItem({ name: 'Printed manual', hsn_sac: '998912', tax_code_id: g5, rate: 2000 });
  const mkCust = o => { const x = ok(api('parties.save', party(o), acct), 'customer ' + o.name).party; ok(editParty(acc, x.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'credit'); return { partyId: x.id, id: Store.find('mdm.customer', c => c.party_id === x.id)[0].id, name: o.name }; };
  const reg = mkCust({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5' });
  const blr = mkCust({ name: 'Bengaluru Traders', phone: '9847012346', gstin: '29ABCDE1234F1Z5', state: '29', city: 'Bengaluru', pin: '560002' });
  const walk = mkCust({ name: 'Anil Kumar', phone: '9847055555', party_type: 'individual', segment: 'retailer' });
  const bill = (c, item, amt) => ok(api('invoices.direct', { customerId: c.id, date: today, lines: [{ itemId: item.id, qty: 1, uom: 'NOS', rate: amt, discount: 0 }] }, acct), 'bill');
  const billA = bill(reg, consult, 10000), billB = bill(blr, design, 5000), billC = bill(walk, manual, 2000);
  const ilA = Store.find('sales.invoice_line', l => l.invoice_id === billA.id)[0];
  let cn = ok(api('credit.save', { invoice_id: billA.id, reason_kind: 'rate_difference', note: 'Agreed ₹1,000 less', lines: [{ invoiceLineId: ilA.id, qty: 1, rate: 1000 }] }, acct), 'credit note');
  cn = Store.get('sales.credit_note', cn.id); ok(api('credit.post', { id: cn.id, version: cn.version }, acc), 'credit post');

  // ---- 15.05: three expense bills
  const V1 = ok(api('parties.save', party({ name: 'Varghese and Co', gstin: '32AAAFV1234K1Z5', phone: '9847000301', customer: false, vendor: true }), acct), 'v1').party;
  const V2 = ok(api('parties.save', party({ name: 'Madras Supplies', gstin: '33AAAFM1234K1Z9', phone: '9847000302', state: '33', city: 'Chennai', pin: '600001', customer: false, vendor: true }), acct), 'v2').party;
  const eb = (v, no, amt, itc) => post(ok(api('vouchers.save', { kind: 'expense_bill', narration: no, party_id: v.id, vendor_bill_no: no, vendor_bill_date: today, lines: [{ ledger_id: led('5530').id, amount: amt, tax_code_id: g18, itc: itc || 'eligible' }] }, acct), no), no);
  const P = eb(V1, 'P-001', 10000), Q = eb(V2, 'Q-002', 5000), R = eb(V1, 'R-003', 2000, 'blocked');

  // ---- 15.03: money in and out of the bank
  const oiA = Store.find('fin.open_item', x => x.side === 'receivable' && x.document_no === billA.no)[0];
  const rc = ok(api('receipts.create', { partyId: reg.partyId, amount: 11600, tds: 200, mode: 'neft_rtgs', instrument_no: 'UTR778899', bank_account_id: bank.id, billIds: [oiA.id] }, acc), 'receipt');
  const pay = ok(api('payments.create', { partyId: V2.id, amount: 5900, mode: 'neft_rtgs', instrument_no: 'UTR-Q2', bank_account_id: bank.id }, acc), 'payment');
  return { dt, sup, acc, acct, exec, co, today, d2, bank, cash, jv, ct, dayBook, vDraft, vPosted, vCancel, billA, billB, billC, cn, reg, blr, walk, V1, V2, P, Q, R, rc, pay };
};
