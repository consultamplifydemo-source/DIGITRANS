/**
 * Drop 19.69: money that comes back from a vendor.
 * - A payment returned: our cheque or transfer to a vendor came back unpaid. The bank gets the money back (Dr bank / Cr vendor),
 *   the bills it paid are open again and the payment is marked returned; the bank's charges go to bank charges.
 * - A refund from a vendor: the vendor pays back an advance of ours not yet set against bills (Dr bank / Cr vendor), kept in
 *   fin.vendor_refund and set against that payment.
 * Between group companies (Intercompany.gs): a refund voucher to a customer that is a group company lands in its books as a refund
 * waiting for its Accounts (recorded here); a payment returned on either side tells the other side, which marks its own payment or
 * receipt returned. Each side posts in its own books only.
 */
function dtVmBanks_(user) {
  return Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && !b.deleted_at; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, kind: b.account_kind, name: l.name || b.bank_name }; });
}
function dtVmDebit_(pay) {   // the payment's own open item (an advance while its balance is below nil)
  return Store.find('fin.open_item', function (x) { return x.side === 'payable' && x.kind === 'payment' && x.document_no === pay.payment_no && x.party_id === pay.party_id; })[0] || null;
}
function dtVmIsFx_(pay) { return !!pay.currency_code && pay.currency_code !== 'INR'; }

/** payments.made: payments of the last 180 days that can be marked returned, advances a vendor can pay back, and what group companies sent. */
function apiPaymentsMade_(p, user) {
  var since = dtAddDays_(dtDay_(), -180), icNotes = typeof dtIcPayNoteOf_ === 'function';
  var pays = Store.find('fin.payment', function (x) { return x.company_id === user.companyId && x.status === 'posted' && x.mode !== 'cash' && !dtVmIsFx_(x) && dtDay_(x.payment_date) >= since; })
    .map(function (x) {
      var n = icNotes ? dtIcPayNoteOf_(user, x) : null;
      return { id: x.id, version: x.version, no: x.payment_no, date: x.payment_date, vendor: dtParty_(x.party_id).name, amount: dtNum_(x.amount), mode: x.mode, reference: x.instrument_no || '',
        groupReturned: n && n.status === 'returned' ? { company: n.company, reason: n.reason } : null };
    }).sort(function (a, b) { return (b.groupReturned ? 1 : 0) - (a.groupReturned ? 1 : 0) || new Date(b.date) - new Date(a.date); }).slice(0, 100);
  var returned = Store.find('fin.payment', function (x) { return x.company_id === user.companyId && x.status === 'returned'; })
    .map(function (x) { return { id: x.id, no: x.payment_no, vendor: dtParty_(x.party_id).name, amount: dtNum_(x.amount), on: x.returned_on, reason: x.return_reason, reference: x.instrument_no || '' }; })
    .sort(function (a, b) { return new Date(b.on) - new Date(a.on); }).slice(0, 50);
  var advances = Store.find('fin.open_item', function (x) { return x.company_id === user.companyId && x.side === 'payable' && x.kind === 'payment' && dtNum_(x.balance) < -0.005 && !dtIsFx_(x); })
    .map(function (x) {
      var pay = Store.find('fin.payment', function (y) { return y.payment_no === x.document_no && y.party_id === x.party_id && y.status === 'posted'; })[0];
      return pay ? { paymentId: pay.id, no: pay.payment_no, date: pay.payment_date, vendor: dtParty_(x.party_id).name, partyId: x.party_id, left: Ledger.r2(-dtNum_(x.balance)) } : null;
    }).filter(Boolean).sort(function (a, b) { return a.vendor.localeCompare(b.vendor) || new Date(a.date) - new Date(b.date); });
  var refunds = Store.find('fin.vendor_refund', function (x) { return x.company_id === user.companyId; })
    .map(function (x) { return { id: x.id, no: x.refund_no, date: x.refund_date, vendor: dtParty_(x.party_id).name, amount: dtNum_(x.amount), payment: (Store.get('fin.payment', x.payment_id) || {}).payment_no || '', group: !!x.ic_note_id }; })
    .sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).slice(0, 50);
  return { payments: pays, returned: returned, advances: advances, refunds: refunds, banks: dtVmBanks_(user), canAct: user.can('fin.payment.create'),
    groupRefunds: typeof apiIcRefunds_ === 'function' ? apiIcRefunds_(user) : [] };
}

/** payments.return {id, version, reason, returned_on, bank_charges}: our payment came back unpaid. */
function apiPaymentReturn_(p, user) {
  var pay = Store.get('fin.payment', p.id); if (!pay) throw new DtError('not_found', 'Not found');
  if (pay.status !== 'posted') throw new DtError('invalid', 'This payment is ' + dtWordOf_(pay.status));
  if (pay.mode === 'cash') throw new DtError('invalid', 'Cash paid cannot come back from the bank');
  if (dtVmIsFx_(pay)) throw new DtError('invalid', 'A payment in another currency is handled under Foreign currency');
  var errs = [], on = dtDay_(p.returned_on || new Date()), charges = Ledger.r2(p.bank_charges || 0);
  if (!String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'Enter the reason the bank gave' });
  if (charges < 0) errs.push({ field: 'bank_charges', message: 'Enter an amount of zero or more' });
  if (on < dtDay_(pay.payment_date)) errs.push({ field: 'returned_on', message: 'Before the payment was made' });
  if (on > dtDay_()) errs.push({ field: 'returned_on', message: 'Not after today' });
  if (Store.find('fin.vendor_refund', function (r) { return r.payment_id === pay.id && r.status === 'posted'; }).length) errs.push({ field: 'reason', message: 'The vendor already paid part of it back as a refund: that refund stands' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var v = dtVendorByParty_(pay.party_id) || {}, pt = dtParty_(pay.party_id), bank = Store.get('mdm.bank_account', pay.bank_account_id) || {}, amt = dtNum_(pay.amount);
  var payable = v.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), debit = dtVmDebit_(pay), res = { reopened: [] };
  Tx.run('payment_return', user, function (tx) {
    var jl = [{ ledger_id: bank.ledger_id, debit: amt }, { ledger_id: payable, credit: amt, party_id: pt.id, line_narration: 'Payment ' + pay.payment_no + ' returned' }];
    if (charges > 0) { jl.push({ ledger_id: Ledger.setting(user, 'ledger.bank_charges'), debit: charges, line_narration: 'Bank\'s charges on the returned payment' }); jl.push({ ledger_id: bank.ledger_id, credit: charges }); }
    var je = Ledger.post(tx, user, { voucherType: 'journal', date: on, sourceTable: 'fin.open_item', sourceId: debit ? debit.id : Utilities.getUuid(), module: 'C5', narration: 'Payment ' + pay.payment_no + (pay.instrument_no ? ' (' + pay.instrument_no + ')' : '') + ' to ' + pt.name + ' returned: ' + String(p.reason).trim(), lines: jl });
    if (debit) {   // the bills it paid are open again
      Store.find('fin.allocation', function (a) { return a.from_open_item_id === debit.id && !a.deleted_at; }).forEach(function (a) {
        var b = Store.get('fin.open_item', a.to_open_item_id); if (!b) return;
        var nb = Ledger.r2(dtNum_(b.balance) + dtNum_(a.amount));
        tx.update('fin.open_item', b.id, { balance: nb, status: nb >= dtNum_(b.amount) - 0.005 ? 'open' : 'part_settled' });
        tx.update('fin.allocation', a.id, { deleted_at: new Date() });
        res.reopened.push(b.document_no);
      });
      tx.update('fin.open_item', debit.id, { balance: 0, status: 'settled' });
    }
    tx.update('fin.payment', pay.id, { status: 'returned', returned_on: on, return_reason: String(p.reason).trim(), return_charges: charges, return_journal_id: je.id }, p.version);
    tx.log('fin.payment', pay.id, 'bounce', String(p.reason).trim());
    if (typeof dtIcPayReturned_ === 'function') res.group = dtIcPayReturned_(tx, user, pay, String(p.reason).trim());
  });
  return res;
}

/** payments.refund {paymentId, amount, mode, bank_account_id, instrument_no, reason, date}: the vendor paid back an advance of ours. */
function apiVendorRefundCreate_(p, user, ic) {
  var pay = Store.get('fin.payment', p.paymentId); if (!pay) throw new DtError('not_found', 'Not found');
  if (pay.status !== 'posted') throw new DtError('invalid', 'This payment is ' + dtWordOf_(pay.status));
  var debit = dtVmDebit_(pay), left = debit ? Ledger.r2(-dtNum_(debit.balance)) : 0, amt = Ledger.r2(p.amount), errs = [], date = dtDay_(p.date || new Date());
  if (dtVmIsFx_(pay) || (debit && dtIsFx_(debit))) throw new DtError('invalid', 'A payment in another currency is handled under Foreign currency');
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount paid back' });
  else if (amt > left + 0.005) errs.push({ field: 'amount', message: 'Only ₹' + left.toLocaleString('en-IN') + ' of this payment is not yet set against bills' });
  if (['cash', 'cheque', 'neft_rtgs', 'upi'].indexOf(p.mode) < 0) errs.push({ field: 'mode', message: 'Pick how it came' });
  if (p.mode !== 'cash' && !String(p.instrument_no || '').trim()) errs.push({ field: 'instrument_no', message: 'msg.required' });
  var bank = Store.get('mdm.bank_account', p.bank_account_id);
  if (!bank || bank.company_id !== user.companyId) bank = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && !b.deleted_at && (p.mode === 'cash') === (b.account_kind === 'cash'); })[0];
  if (!bank) errs.push({ field: 'bank_account_id', message: 'Pick the cash or bank account it came into' });
  else if ((p.mode === 'cash') !== (bank.account_kind === 'cash')) errs.push({ field: 'bank_account_id', message: p.mode === 'cash' ? 'Cash goes into the cash account' : 'Pick a bank account' });
  if (!String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'Say why' });
  if (date < dtDay_(pay.payment_date)) errs.push({ field: 'date', message: 'Before the payment was made' });
  if (date > dtDay_()) errs.push({ field: 'date', message: 'Not after today' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var v = dtVendorByParty_(pay.party_id) || {}, pt = dtParty_(pay.party_id), payable = v.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), res = {};
  Tx.run('vendor_refund', user, function (tx) {
    var vr = tx.insert('fin.vendor_refund', { refund_no: Numbers.next(tx, user, 'vendor_refund', date), refund_date: date, party_id: pt.id, payment_id: pay.id, amount: amt, mode: p.mode, bank_account_id: bank.id,
      instrument_no: String(p.instrument_no || '').trim(), reason: String(p.reason).trim(), received_by: user.id, status: 'posted', ic_note_id: ic ? ic.id : '' });
    var je = Ledger.post(tx, user, { voucherType: 'receipt', date: date, sourceTable: 'fin.vendor_refund', sourceId: vr.id, module: 'C5', narration: 'Refund ' + vr.refund_no + ' from ' + pt.name + ' of ' + pay.payment_no + ': ' + String(p.reason).trim(),
      lines: [{ ledger_id: bank.ledger_id, debit: amt }, { ledger_id: payable, credit: amt, party_id: pt.id, _r: true }] });
    var oi = tx.insert('fin.open_item', { party_id: pt.id, side: 'payable', kind: 'refund', journal_line_id: je._lines.filter(function (l) { return l._r; })[0]._line.id, document_no: vr.refund_no,
      document_date: date, due_date: date, amount: amt, balance: 0, status: 'settled' });
    tx.insert('fin.allocation', { from_open_item_id: debit.id, to_open_item_id: oi.id, amount: amt, allocated_on: date, discount_amount: 0 });
    var nb = Ledger.r2(dtNum_(debit.balance) + amt);
    tx.update('fin.open_item', debit.id, { balance: nb, status: nb >= -0.005 ? 'settled' : 'part_settled' });
    tx.update('fin.vendor_refund', vr.id, { journal_entry_id: je.id });
    tx.log('fin.vendor_refund', vr.id, 'insert', vr.refund_no + ' ₹' + amt + ' · ' + pt.name + ' · ' + pay.payment_no);
    var link = ic || (typeof dtIcRefundAutoLink_ === 'function' ? dtIcRefundAutoLink_(tx, user, vr) : null);
    if (ic) dtIcRefundTaken_(tx, user, ic, vr);
    else if (link) tx.update('fin.vendor_refund', vr.id, { ic_note_id: link });
    res = { id: vr.id, no: vr.refund_no, left: Ledger.r2(left - amt) };
  });
  return res;
}
