/**
 * Drop 7: refund vouchers (optional: setting receipts.refund_voucher = yes).
 * Money paid back to a customer from an advance or a receipt not yet set against bills. When the advance carried GST
 * (a service), the GST on the part refunded is taken back and the voucher is the refund voucher of CGST rule 51.
 */
var REFUND_ACTIONS = {
  'refunds.open': { fn: function (p, u) { return apiRefundsOpen_(p, u); }, p: 'fin.refund_voucher.create' },
  'refunds.create': { fn: function (p, u) { return apiRefundCreate_(p, u); }, p: 'fin.refund_voucher.create' },
  'refunds.list': { fn: function (p, u) { return apiRefundsList_(p, u); }, p: 'fin.refund_voucher.view' },
  'refunds.get': { fn: function (p, u) { return apiRefundGet_(p, u); }, p: 'fin.refund_voucher.view' }
};

function dtRefundOn_(user) { return String(Config.setting(user.companyId, 'receipts.refund_voucher', 'no')) === 'yes'; }

/** Receipts with money not yet set against bills (advances first). */
function apiRefundsOpen_(p, user) {
  if (!dtRefundOn_(user)) throw new DtError('module_off', 'Refund vouchers are switched off in Settings');
  var rows = Store.find('fin.open_item', function (x) { return x.company_id === user.companyId && x.side === 'receivable' && ['receipt', 'advance'].indexOf(x.kind) >= 0 && dtNum_(x.balance) < -0.005 && !dtIsFx_(x); });
  return { banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && !b.deleted_at; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, name: l.name || b.bank_name, kind: b.account_kind }; }),
    open: rows.map(function (x) {
      var rc = Store.find('fin.receipt', function (r) { return r.receipt_no === x.document_no; })[0] || {};
      return { receiptId: rc.id, no: x.document_no, date: x.document_date, party: dtParty_(x.party_id).name, partyId: x.party_id, left: Ledger.r2(-dtNum_(x.balance)), advance: dtBool_(rc.is_advance), taxLeft: dtNum_(rc.advance_tax_left) };
    }).filter(function (x) { return x.receiptId; }) };
}

/** p: {receiptId, amount, mode, bank_account_id, instrument_no, reason, date}. */
function apiRefundCreate_(p, user) {
  if (!dtRefundOn_(user)) throw new DtError('module_off', 'Refund vouchers are switched off in Settings');
  var rc = Store.get('fin.receipt', p.receiptId); if (!rc) throw new DtError('not_found', 'Not found');
  if (rc.status !== 'posted') throw new DtError('invalid', 'This receipt is ' + dtWordOf_(rc.status));
  var credit = Store.find('fin.open_item', function (x) { return x.side === 'receivable' && ['receipt', 'advance'].indexOf(x.kind) >= 0 && x.document_no === rc.receipt_no && !dtIsFx_(x); })[0];
  var left = credit ? Ledger.r2(-dtNum_(credit.balance)) : 0, amt = Ledger.r2(p.amount), errs = [], date = dtDay_(p.date || new Date());
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount paid back' });
  else if (amt > left + 0.005) errs.push({ field: 'amount', message: 'Only ₹' + left + ' of this receipt is not yet set against bills' });
  if (['cash', 'cheque', 'neft_rtgs', 'upi'].indexOf(p.mode) < 0) errs.push({ field: 'mode', message: 'msg.required' });
  var bank = Store.get('mdm.bank_account', p.bank_account_id);
  if (!bank) errs.push({ field: 'bank_account_id', message: 'Pick the cash or bank account it is paid from' });
  if (!String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'Say why' });
  if (p.mode === 'cash' && amt > dtNum_(Config.setting(user.companyId, 'cash.payment_limit', '10000'))) errs.push({ field: 'mode', message: 'Pay this much by bank' });
  if (date < dtDay_(rc.receipt_date)) errs.push({ field: 'date', message: 'Before the money was received' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var pt = dtParty_(rc.party_id), cust = dtCustomerByParty_(pt.id) || {}, recv = cust.receivable_ledger_id || Ledger.setting(user, 'ledger.receivable_control'), res = {};
  Tx.run('refund_create', user, function (tx) {
    var rv = tx.insert('fin.refund_voucher', { refund_no: Numbers.next(tx, user, 'refund_voucher', date), refund_date: date, party_id: pt.id, receipt_id: rc.id, amount: amt, refund_taxable: 0, refund_tax: 0,
      mode: p.mode, bank_account_id: bank.id, instrument_no: String(p.instrument_no || '').trim(), reason: String(p.reason).trim(), paid_by: user.id, status: 'posted' });
    var je = Ledger.post(tx, user, { voucherType: 'payment', date: date, sourceTable: 'fin.refund_voucher', sourceId: rv.id, module: 'C5', narration: 'Refund ' + rv.refund_no + ' to ' + pt.name + ' from ' + rc.receipt_no + ': ' + p.reason,
      lines: [{ ledger_id: recv, debit: amt, party_id: pt.id, _r: true }, { ledger_id: bank.ledger_id, credit: amt }] });
    var oi = tx.insert('fin.open_item', { party_id: pt.id, side: 'receivable', kind: 'refund', journal_line_id: je._lines.filter(function (l) { return l._r; })[0]._line.id, document_no: rv.refund_no,
      document_date: date, due_date: date, amount: amt, balance: 0, status: 'settled' });
    tx.insert('fin.allocation', { from_open_item_id: credit.id, to_open_item_id: oi.id, amount: amt, allocated_on: date, discount_amount: 0 });
    var nb = Ledger.r2(dtNum_(credit.balance) + amt);
    tx.update('fin.open_item', credit.id, { balance: nb, status: nb >= -0.005 ? 'settled' : 'part_settled' });
    var ch = { journal_entry_id: je.id };
    if (dtBool_(rc.is_advance) && dtNum_(rc.advance_tax_left) > 0.005) {   // GST on the part refunded comes back (rule 51)
      var share = Math.min(1, amt / left), back = dtAdvanceTaxBack_(tx, user, credit, 0, date, rv.refund_no, false, rv.id, Ledger.r2(dtNum_(rc.advance_tax_left) * share));
      ch.refund_tax = back; ch.refund_taxable = Ledger.r2(amt - back);
    }
    tx.update('fin.refund_voucher', rv.id, ch);
    tx.log('fin.refund_voucher', rv.id, 'insert', rv.refund_no + ' ₹' + amt + ' · ' + pt.name);
    if (typeof dtIcRefundOut_ === 'function') dtIcRefundOut_(tx, user, rv, rc);   // Drop 19.69
    res.id = rv.id;
  });
  return apiRefundGet_({ id: res.id }, user);
}

function apiRefundsList_(p, user) {
  return Store.find('fin.refund_voucher', function (r) { return r.company_id === user.companyId; }).sort(function (a, b) { return new Date(b.refund_date) - new Date(a.refund_date); }).map(function (r) {
    return { id: r.id, no: r.refund_no, date: r.refund_date, party: dtParty_(r.party_id).name, amount: dtNum_(r.amount), tax: dtNum_(r.refund_tax), receipt: (Store.get('fin.receipt', r.receipt_id) || {}).receipt_no, status: r.status };
  });
}

/** The printable refund voucher. */
function apiRefundGet_(p, user) {
  var r = Store.get('fin.refund_voucher', p.id); if (!r) throw new DtError('not_found', 'Not found');
  var rc = Store.get('fin.receipt', r.receipt_id) || {}, pt = dtParty_(r.party_id), addr = dtBillAddr_(pt.id) || {}, co = Store.get('mdm.company', r.company_id) || {}, br = Store.get('mdm.branch', r.branch_id) || {};
  var tc = rc.advance_tax_code_id ? dtTaxCode_(rc.advance_tax_code_id) : {}, pos = dtPos_(user, addr, pt), intra = pos === dtBranchState_(user), tax = dtNum_(r.refund_tax), names = dtNames_();
  return { id: r.id, no: r.refund_no, date: r.refund_date, amount: dtNum_(r.amount), taxable: dtNum_(r.refund_taxable), tax: tax, rate: dtNum_(tc.gst_rate),
    cgst: intra ? Ledger.r2(tax / 2) : 0, sgst: intra ? Ledger.r2(tax - Ledger.r2(tax / 2)) : 0, igst: intra ? 0 : tax, receiptNo: rc.receipt_no, receiptDate: rc.receipt_date, advance: dtBool_(rc.is_advance),
    mode: r.mode, instrument: r.instrument_no, reason: r.reason, paidBy: names[r.paid_by], words: dtRupeesInWords_(dtNum_(r.amount)), status: r.status,
    seller: { name: co.legal_name || co.name, gstin: br.gstin || '', addr: [br.address_line1 || co.address_line1, br.city || co.city, br.pin_code || co.pin_code].filter(Boolean).join(', ') },
    buyer: { name: pt.legal_name || pt.name, gstin: pt.gstin || '', addr: [addr.address_line1, addr.city, addr.pin_code].filter(Boolean).join(', ') } };
}
