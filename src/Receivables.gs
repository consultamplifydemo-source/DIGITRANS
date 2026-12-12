/**
 * Drop 6: receivables.
 *  - Customer credits (credit notes, receipts on account, advances) are set against bills: the named bill, then the oldest;
 *    what is left waits and is taken up by the customer's next bill (`receipts.auto_adjust`).
 *  - Advances for services: GST is due when the advance is received (CGST Act s.13). Ticked as an advance with the service's GST rate,
 *    the receipt pays GST on the advance (a receipt voucher, rule 50) and the GST is taken back as the advance is set against the bill.
 *  - Cheques returned unpaid: the receipt is reversed, the bills it settled are open again, the bank's charges and any charges
 *    recovered from the customer are posted, the demand-notice date under s.138 of the Negotiable Instruments Act is set (30 days),
 *    and a customer whose cheques come back too often is put on credit hold.
 */
var RECEIVABLE_ACTIONS = {
  'receipts.bounce': { fn: function (p, u) { return apiReceiptBounce_(p, u); }, p: 'fin.receipt.bounce' },
  'receipts.bounced': { fn: function (p, u) { return apiReceiptsBounced_(p, u); }, any: ['fin.receipt.bounce', 'fin.receipt.view'] },
  'receipts.voucher': { fn: function (p, u) { return apiReceiptVoucher_(p, u); }, p: 'fin.receipt.view' }
};

/** Set a customer credit against open bills: the named bill first, then the oldest due. The credit keeps any balance left. */
function dtSetOffReceivable_(tx, user, partyId, credit, amount, firstDocNo, date) {
  var left = Ledger.r2(amount), out = [];
  Store.find('fin.open_item', function (x) { return x.party_id === partyId && x.side === 'receivable' && (x.kind === 'invoice' || x.kind === 'charge' || x.kind === 'opening') && dtNum_(x.balance) > 0.005 && (!dtIsFx_(x) || x.document_no === firstDocNo); })
    .sort(function (a, b) { return (a.document_no === firstDocNo ? 0 : 1) - (b.document_no === firstDocNo ? 0 : 1) || new Date(a.due_date) - new Date(b.due_date); })
    .forEach(function (x) {
      if (left <= 0.005) return;
      var take = Ledger.r2(Math.min(left, dtNum_(x.balance))), nb = Ledger.r2(dtNum_(x.balance) - take);
      tx.insert('fin.allocation', { from_open_item_id: credit.id, to_open_item_id: x.id, amount: take, allocated_on: date, discount_amount: 0, fx_amount: dtIsFx_(x) ? Ledger.r2(dtNum_(x.fx_balance) - dtFxScaled_(x, nb).fx_balance) : '' });
      tx.update('fin.open_item', x.id, Object.assign({ balance: nb, status: nb <= 0.005 ? 'settled' : 'part_settled' }, dtIsFx_(x) ? dtFxScaled_(x, nb) : {}));
      left = Ledger.r2(left - take); out.push({ no: x.document_no, amount: take });
    });
  tx.update('fin.open_item', credit.id, { balance: -left, status: left <= 0.005 ? 'settled' : left < amount ? 'part_settled' : 'open' });
  return out;
}

/** A new bill takes up credits waiting for the customer (oldest first); GST paid on an advance is taken back as it is used. */
function dtUseWaitingCreditsR_(tx, user, partyId, billItem, date) {
  if (Config.setting(user.companyId, 'receipts.auto_adjust', 'yes') !== 'yes') return;
  var bal = dtNum_(billItem.balance);
  Store.find('fin.open_item', function (x) { return x.party_id === partyId && x.side === 'receivable' && ['credit_note', 'receipt', 'advance'].indexOf(x.kind) >= 0 && dtNum_(x.balance) < -0.005 && !dtIsFx_(x); })
    .sort(function (a, b) { return new Date(a.document_date) - new Date(b.document_date); }).forEach(function (c) {
      if (bal <= 0.005) return;
      var take = Ledger.r2(Math.min(bal, -dtNum_(c.balance))), cb = Ledger.r2(dtNum_(c.balance) + take);
      var al = tx.insert('fin.allocation', { from_open_item_id: c.id, to_open_item_id: billItem.id, amount: take, allocated_on: date, discount_amount: 0 });
      tx.update('fin.open_item', c.id, { balance: cb, status: cb >= -0.005 ? 'settled' : 'part_settled' });
      bal = Ledger.r2(bal - take);
      if (c.kind === 'receipt' || c.kind === 'advance') dtAdvanceTaxBack_(tx, user, c, take, date, billItem.document_no, false, al.id);
    });
  if (bal !== dtNum_(billItem.balance)) tx.update('fin.open_item', billItem.id, { balance: bal, status: bal <= 0.005 ? 'settled' : 'part_settled' });
}

/** GST paid on an advance comes back in proportion to the part of the advance set against a bill (or all of it when the cheque bounces). */
function dtAdvanceTaxBack_(tx, user, creditItem, used, date, billNo, all, sourceId, exact) {
  var rc = Store.find('fin.receipt', function (r) { return r.receipt_no === creditItem.document_no; })[0];
  if (!rc || !dtBool_(rc.is_advance) || !(dtNum_(rc.advance_tax_left) > 0.005)) return 0;
  var left = dtNum_(rc.advance_tax_left), back = exact != null ? Math.min(left, Ledger.r2(exact)) : all ? left : Math.min(left, Ledger.r2(dtNum_(rc.advance_tax) * used / dtNum_(rc.amount)));
  if (back <= 0.005) return 0;
  var tc = dtTaxCode_(rc.advance_tax_code_id), pt = dtParty_(rc.party_id), share = back / dtNum_(rc.advance_tax), taxable = Ledger.r2(dtNum_(rc.advance_taxable) * share);
  var intra = dtPos_(user, dtBillAddr_(pt.id) || {}, pt) === dtBranchState_(user), jl = [];
  var parts = intra ? [['cgst', 'ledger.cgst_output', Ledger.r2(back / 2)], ['sgst', 'ledger.sgst_output', Ledger.r2(back - Ledger.r2(back / 2))]] : [['igst', 'ledger.igst_output', Ledger.r2(back)]];
  parts.forEach(function (x) { jl.push({ ledger_id: Ledger.setting(user, x[1]), debit: x[2], tax: { tax_code_id: tc.id, component: x[0], direction: 'output', taxable_value: -taxable, rate: intra ? dtNum_(tc.gst_rate) / 2 : dtNum_(tc.gst_rate), place_of_supply: dtPos_(user, dtBillAddr_(pt.id) || {}, pt), party_gstin: pt.gstin || '', hsn_sac: '' } }); });
  jl.push({ ledger_id: Ledger.setting(user, 'ledger.gst_on_advance'), credit: Ledger.r2(back) });
  Ledger.post(tx, user, { voucherType: 'journal', date: date, sourceTable: 'fin.allocation', sourceId: sourceId || Utilities.getUuid(), module: 'C2', narration: 'GST on advance ' + rc.receipt_no + (billNo ? ' adjusted against ' + billNo : ' reversed'), lines: jl });
  tx.update('fin.receipt', rc.id, { advance_tax_left: Ledger.r2(left - back) });
  return back;
}

/** GST lines for an advance received for services (the amount includes GST). Returns {lines, taxable, tax}. */
function dtAdvanceTax_(user, party, amount, taxCodeId) {
  var tc = Store.get('mdm.tax_code', taxCodeId);
  if (!tc || tc.kind !== 'gst' || !(dtNum_(tc.gst_rate) > 0)) throw new DtError('invalid', 'invalid', [{ field: 'advance_tax_code_id', message: 'Pick the GST rate of the service' }]);
  var r = dtNum_(tc.gst_rate), taxable = Ledger.r2(amount * 100 / (100 + r)), tax = Ledger.r2(amount - taxable), pos = dtPos_(user, dtBillAddr_(party.id) || {}, party), intra = pos === dtBranchState_(user);
  var jl = [{ ledger_id: Ledger.setting(user, 'ledger.gst_on_advance'), debit: tax, line_narration: 'GST on advance' }];
  var parts = intra ? [['cgst', 'ledger.cgst_output', Ledger.r2(tax / 2)], ['sgst', 'ledger.sgst_output', Ledger.r2(tax - Ledger.r2(tax / 2))]] : [['igst', 'ledger.igst_output', tax]];
  parts.forEach(function (x) { jl.push({ ledger_id: Ledger.setting(user, x[1]), credit: x[2], tax: { tax_code_id: tc.id, component: x[0], direction: 'output', taxable_value: taxable, rate: intra ? r / 2 : r, place_of_supply: pos, party_gstin: party.gstin || '', hsn_sac: '' } }); });
  return { lines: jl, taxable: taxable, tax: tax, tc: tc };
}

/** Receipt voucher for an advance (CGST rule 50). */
function apiReceiptVoucher_(p, user) {
  var rc = Store.get('fin.receipt', p.id); if (!rc) throw new DtError('not_found', 'Not found');
  var pt = dtParty_(rc.party_id), addr = dtBillAddr_(pt.id) || {}, co = Store.get('mdm.company', rc.company_id) || {}, br = Store.get('mdm.branch', rc.branch_id) || {};
  var states = {}; Store.all('mdm.gst_state').forEach(function (s) { states[s.code] = s.name; });
  var pos = dtPos_(user, addr, pt), tc = dtTaxCode_(rc.advance_tax_code_id), intra = pos === dtBranchState_(user), tax = dtNum_(rc.advance_tax);
  return { id: rc.id, no: rc.receipt_no, date: rc.receipt_date, advance: dtBool_(rc.is_advance), status: rc.status, mode: rc.mode, instrument: rc.instrument_no, amount: dtNum_(rc.amount),
    taxable: dtNum_(rc.advance_taxable), rate: dtNum_(tc.gst_rate), cgst: intra ? Ledger.r2(tax / 2) : 0, sgst: intra ? Ledger.r2(tax - Ledger.r2(tax / 2)) : 0, igst: intra ? 0 : tax,
    pos: pos, posName: states[pos], words: dtRupeesInWords_(dtNum_(rc.amount)),
    seller: { name: co.legal_name || co.name, gstin: br.gstin || '', addr: [br.address_line1 || co.address_line1, br.city || co.city, br.pin_code || co.pin_code].filter(Boolean).join(', ') },
    buyer: { name: pt.legal_name || pt.name, gstin: pt.gstin || '', addr: [addr.address_line1, addr.city, addr.pin_code].filter(Boolean).join(', ') } };
}

/** A cheque came back unpaid. */
function apiReceiptBounce_(p, user) {
  var rc = Store.get('fin.receipt', p.id); if (!rc) throw new DtError('not_found', 'Not found');
  if (rc.status !== 'posted') throw new DtError('invalid', 'This receipt is ' + dtWordOf_(rc.status));
  var icBack = typeof dtIcReceiptCanReturn_ === 'function' ? dtIcReceiptCanReturn_(rc) : null, icRc = !!rc.ic_note_id;   // Drop 19.69
  if (rc.mode !== 'cheque' && !icBack) throw new DtError('invalid', 'Only a cheque can come back unpaid');
  var errs = [];
  if (!String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'Enter the reason on the bank\'s return memo' });
  var charges = Ledger.r2(p.charges || 0), bankCharges = Ledger.r2(p.bank_charges || 0), on = dtDay_(p.bounced_on);
  if (charges < 0 || bankCharges < 0) errs.push({ field: 'charges', message: 'Enter amounts of zero or more' });
  if (on < dtDay_(rc.receipt_date)) errs.push({ field: 'bounced_on', message: 'Before the cheque was received' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var pt = dtParty_(rc.party_id), cust = dtCustomerByParty_(pt.id) || {}, bank = Store.get('mdm.bank_account', rc.bank_account_id) || {};
  var recv = cust.receivable_ledger_id || Ledger.setting(user, 'ledger.receivable_control'), kept = dtNum_(rc.tds_deducted), amt = Ledger.r2(dtNum_(rc.amount) + kept), res = {};
  var credit = Store.find('fin.open_item', function (x) { return x.side === 'receivable' && x.kind === 'receipt' && x.document_no === rc.receipt_no; })[0];
  Tx.run('receipt_bounce', user, function (tx) {
    var jl = [{ ledger_id: recv, debit: amt, party_id: pt.id, line_narration: 'Cheque ' + rc.instrument_no + ' returned' }, { ledger_id: bank.ledger_id, credit: dtNum_(rc.amount) }];
    if (kept) jl.push({ ledger_id: Ledger.setting(user, 'ledger.tds_receivable'), credit: kept, party_id: pt.id, line_narration: 'TDS kept back, taken off' });   // Drop 10.6
    if (bankCharges > 0) { jl.push({ ledger_id: Ledger.setting(user, 'ledger.bank_charges'), debit: bankCharges, line_narration: 'Bank\'s charges on the returned cheque' }); jl.push({ ledger_id: bank.ledger_id, credit: bankCharges }); }
    if (charges > 0) { jl.push({ ledger_id: recv, debit: charges, party_id: pt.id, _charge: true, line_narration: 'Cheque return charges' }); jl.push({ ledger_id: Ledger.setting(user, 'ledger.charges_recovered'), credit: charges }); }
    var je = Ledger.post(tx, user, { voucherType: 'journal', date: on, sourceTable: 'fin.open_item', sourceId: credit ? credit.id : Utilities.getUuid(), module: 'C5', narration: 'Cheque ' + rc.instrument_no + ' from ' + pt.name + ' returned unpaid: ' + p.reason, lines: jl });
    // bills it settled are open again
    if (credit) {
      Store.find('fin.allocation', function (a) { return a.from_open_item_id === credit.id; }).forEach(function (a) {
        var b = Store.get('fin.open_item', a.to_open_item_id), nb = Ledger.r2(dtNum_(b.balance) + dtNum_(a.amount));
        tx.update('fin.open_item', b.id, { balance: nb, status: nb >= dtNum_(b.amount) - 0.005 ? 'open' : 'part_settled' });
        tx.update('fin.allocation', a.id, { deleted_at: new Date() });
      });
      tx.update('fin.open_item', credit.id, { balance: 0, status: 'settled' });
      if (dtBool_(rc.is_advance)) dtAdvanceTaxBack_(tx, user, credit, amt, on, '', true);
    }
    if (charges > 0) {
      var cl = je._lines.filter(function (l) { return l._charge; })[0]._line;
      tx.insert('fin.open_item', { party_id: pt.id, side: 'receivable', kind: 'charge', journal_line_id: cl.id, document_no: 'Cheque ' + rc.instrument_no + ' charges', document_date: on, due_date: on, amount: charges, balance: charges, status: 'open' });
    }
    var notice = icRc ? '' : dtAddDays_(on, dtNum_(Config.setting(user.companyId, 'cheque.notice_days', '30')));   // no demand notice within the group
    tx.update('fin.receipt', rc.id, { status: 'bounced', bounced_on: on, bounce_reason: String(p.reason).trim(), bounce_charges: charges, bounce_journal_id: je.id, notice_due: notice }, p.version);
    tx.log('fin.receipt', rc.id, 'bounce', p.reason);
    if (icRc && typeof dtIcReceiptReturned_ === 'function') { res.group = dtIcReceiptReturned_(tx, user, rc, String(p.reason).trim()); res.notice = ''; res.hold = false; return; }
    // too many returns in a year: credit hold
    var since = dtAddDays_(on, -365), n = Store.find('fin.receipt', function (r) { return r.party_id === pt.id && r.status === 'bounced' && !r.ic_note_id && dtDay_(r.bounced_on) >= since; }).length + 1;
    var holdAfter = dtNum_(Config.setting(user.companyId, 'cheque.hold_after', '2'));
    res.hold = false;
    res.hold = !!(cust.id && holdAfter > 0 && n >= holdAfter && cust.credit_status === 'open');
    var who = dtUsersInRole_('ACC_MGR').concat(dtUsersInRole_('SALES_MGR'));
    who.forEach(function (u) { dtNotify_(tx, u.id, 'Cheque ' + rc.instrument_no + ' from ' + pt.name + ' (₹' + amt.toLocaleString('en-IN') + ') returned: ' + p.reason + '. Send the demand notice by ' + Utilities.formatDate(notice, 'Asia/Kolkata', 'dd-MM-yyyy') + (res.hold ? '. Customer put on credit hold.' : ''), 'bounces'); });
    res.notice = notice; res.count = n;
  });
  if (res.hold) {   // a rule of the company, not the clerk's decision: written by the system account
    var sys = Store.find('mdm.user', function (u) { return dtBool_(u.is_protected); })[0];
    Tx.run('credit_hold', Auth.context(sys, Store.get('mdm.company', user.companyId) || Store.all('mdm.company')[0], ''), function (tx) {
      tx.update('mdm.customer', cust.id, { credit_status: 'on_hold' }); tx.log('mdm.customer', cust.id, 'hold', res.count + ' cheques returned in a year (by ' + user.name + ')');
    });
  }
  return res;
}

function apiReceiptsBounced_(p, user) {
  var today = dtDay_();
  var back = function (r) { return typeof dtIcReceiptCanReturn_ === 'function' ? dtIcReceiptCanReturn_(r) : null; };   // Drop 19.69: a group company's payment that came back, any way paid
  var recent = Store.find('fin.receipt', function (r) { return r.status === 'posted' && ((r.mode === 'cheque' && dtDay_(r.receipt_date) >= dtAddDays_(today, -120)) || (r.ic_note_id && back(r))); }).map(function (r) {
    var g = r.ic_note_id ? back(r) : null;
    return { id: r.id, version: r.version, no: r.receipt_no, date: r.receipt_date, customer: dtParty_(r.party_id).name, cheque: r.instrument_no, amount: dtNum_(r.amount), group: g };
  }).sort(function (a, b) { return (b.group ? 1 : 0) - (a.group ? 1 : 0) || new Date(b.date) - new Date(a.date); });
  var bounced = Store.find('fin.receipt', function (r) { return r.status === 'bounced'; }).map(function (r) {
    return { id: r.id, no: r.receipt_no, customer: dtParty_(r.party_id).name, cheque: r.instrument_no, amount: dtNum_(r.amount), on: r.bounced_on, reason: r.bounce_reason, charges: dtNum_(r.bounce_charges), notice: r.notice_due, late: r.notice_due && dtDay_(r.notice_due) < today };
  }).sort(function (a, b) { return new Date(b.on) - new Date(a.on); });
  return { cheques: recent, bounced: bounced, canBounce: user.can('fin.receipt.bounce') };
}

/** Nightly: remind Accounts before a s.138 demand-notice date passes. */
function dtReceivablesNightly_(user) {
  var today = dtDay_(), due = Store.find('fin.receipt', function (r) { return r.status === 'bounced' && r.notice_due && Math.round((dtDay_(r.notice_due) - today) / 86400000) === 5; });
  if (!due.length) return 0;
  Tx.run('receivables_nightly', user, function (tx) {
    due.forEach(function (r) { dtUsersInRole_('ACC_MGR').forEach(function (u) { dtNotify_(tx, u.id, 'Demand notice for cheque ' + r.instrument_no + ' (' + dtParty_(r.party_id).name + ') must go by ' + Utilities.formatDate(dtDay_(r.notice_due), 'Asia/Kolkata', 'dd-MM-yyyy'), 'bounces'); }); });
  });
  return due.length;
}
