/**
 * Drop 5.2 — after the three-way match.
 * A bill held by the match opens a dispute (variance type and value); Purchase logs what the vendor says;
 * it is resolved by a credit note (the bill is posted net of it), a revised bill (this one is cancelled) or by accepting the difference.
 * Payment queue: matched bills in due-date order for Accounts, who confirm each payment with its reference; a sample at the lab can hold payment if set.
 */
var PAYABLES_ACTIONS = {
  'disputes.list': { fn: function (p, u) { return apiDisputes_(p, u); }, p: 'purchase.bill_dispute.view' },
  'disputes.get': { fn: function (p, u) { return apiDisputeGet_(p, u); }, p: 'purchase.bill_dispute.view' },
  'disputes.note': { fn: function (p, u) { return apiDisputeNote_(p, u); }, any: ['purchase.bill_dispute.edit', 'purchase.bill_dispute.resolve'] },
  'disputes.resolve': { fn: function (p, u) { return apiDisputeResolve_(p, u); }, p: 'purchase.bill_dispute.resolve' },
  'payments.queue': { fn: function (p, u) { return apiPaymentQueue_(p, u); }, any: ['fin.payment.create', 'fin.payment.view'] },
  'payments.confirm': { fn: function (p, u) { return apiPaymentConfirm_(p, u); }, p: 'fin.payment.create' },
  'payments.bankFile': { fn: function (p, u) { return apiPaymentBankFile_(p, u); }, p: 'fin.payment.create' },   // Drop 19.4
  'banks.layout': { fn: function (p, u) { return apiBankLayout_(p, u); }, p: 'mdm.bank_account.edit' },   // Drop 19.70
  'payments.made': { fn: function (p, u) { return apiPaymentsMade_(p, u); }, any: ['fin.payment.create', 'fin.payment.view'] },   // Drop 19.69 (VendorMoney.gs)
  'payments.return': { fn: function (p, u) { return apiPaymentReturn_(p, u); }, p: 'fin.payment.create' },
  'payments.refund': { fn: function (p, u) { return apiVendorRefundCreate_(p, u); }, p: 'fin.payment.create' }
};

/** Variance of a held bill: by type and value. lines: the bill lines being written (with issues). */
function dtBillVariance_(want) {
  var kinds = {}, amt = 0;
  want.forEach(function (w) {
    w.issues.forEach(function (i) {
      if (i[0] === 'qty_over') { kinds.qty = 1; amt += (w.q - dtBillable_P_(w.l)) * w.rate; }
      if (i[0] === 'rate_over') { kinds.rate = 1; amt += (w.rate - dtNum_(w.l.net_rate)) * w.q; }
      if (i[0] === 'tax_differs') { kinds.gst = 1; amt += w.q * w.rate * (dtNum_(w.tc.gst_rate) - dtNum_(dtTaxCode_(w.l.tax_code_id).gst_rate)) / 100; }
    });
  });
  var k = Object.keys(kinds);
  return { type: k.length > 1 ? 'combined' : k[0] || '', amount: Ledger.r2(amt) };
}
function dtDisputeOut_(d) {
  var b = Store.get('purchase.supplier_bill', d.supplier_bill_id) || {}, o = Store.get('purchase.purchase_order', b.purchase_order_id) || {};
  return { id: d.id, version: d.version, billId: b.id, bill: b.bill_no, vendorNo: b.vendor_bill_no, vendor: dtParty_(b.vendor_party_id).name, po: o.po_no, total: dtNum_(b.total_value), hold: b.hold_reason || '',
    type: d.variance_type, amount: dtNum_(d.variance_amount), status: d.status, resolution: d.resolution || '', creditNote: d.credit_note_no || '', creditAmount: d.credit_note_amount === '' ? null : dtNum_(d.credit_note_amount),
    resolvedBy: dtUserName_(d.resolved_by), resolvedOn: d.resolved_on || '', opened: d.created_at, age: Math.floor((dtDay_() - dtDay_(d.created_at)) / 864e5),
    qtyIssue: Store.find('purchase.bill_line', function (l) { return l.supplier_bill_id === b.id && l.match_result === 'qty_over'; }).length > 0,
    notes: Store.find('purchase.dispute_note', function (n) { return n.bill_dispute_id === d.id; }).sort(function (a, c) { return new Date(a.created_at) - new Date(c.created_at); })
      .map(function (n) { return { on: n.noted_on, channel: n.channel, note: n.note, by: dtUserName_(n.created_by) }; }) };
}
function apiDisputes_(p, user) {
  return Store.find('purchase.bill_dispute', function (d) { return d.company_id === user.companyId && (p.all || d.status !== 'resolved'); }).map(dtDisputeOut_)
    .sort(function (a, b) { return new Date(a.opened) - new Date(b.opened); });
}
function apiDisputeGet_(p, user) {
  var d = p.id ? Store.get('purchase.bill_dispute', p.id) : Store.find('purchase.bill_dispute', function (x) { return x.supplier_bill_id === p.billId; })[0];
  if (!d) throw new DtError('not_found', 'Not found');
  var out = dtDisputeOut_(d); out.canResolve = user.can('purchase.bill_dispute.resolve') && d.status !== 'resolved'; out.canNote = user.can('purchase.bill_dispute.edit') || user.can('purchase.bill_dispute.resolve'); return out;
}
/** What the vendor said. p: {id, channel, note}. */
function apiDisputeNote_(p, user) {
  var d = Store.get('purchase.bill_dispute', p.id); if (!d) throw new DtError('not_found', 'Not found');
  if (d.status === 'resolved') throw new DtError('invalid', 'This dispute is resolved');
  if (!String(p.note || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'msg.required' }]);
  var ch = ['phone', 'email', 'whatsapp', 'letter', 'meeting'].indexOf(p.channel) >= 0 ? p.channel : 'phone';
  Tx.run('dispute_note', user, function (tx) {
    tx.insert('purchase.dispute_note', { bill_dispute_id: d.id, noted_on: dtDay_(), channel: ch, note: p.note });
    if (d.status === 'open') tx.update('purchase.bill_dispute', d.id, { status: 'awaiting_vendor' });
  });
  return apiDisputeGet_({ id: d.id }, user);
}
/**
 * p: {id, version, resolution: 'credit_note'|'revised_bill'|'accepted', credit_note_no, reason}.
 * credit_note: the bill is posted as corrected (quantity no more than accepted, rate no more than ordered, GST as ordered); the vendor's credit note covers the rest.
 * revised_bill: this bill is cancelled; enter the revised one. accepted: the difference is accepted (not for quantity billed beyond what was received).
 */
function apiDisputeResolve_(p, user) {
  var d = Store.get('purchase.bill_dispute', p.id); if (!d) throw new DtError('not_found', 'Not found');
  if (d.status === 'resolved') throw new DtError('invalid', 'Already resolved');
  var b = Store.get('purchase.supplier_bill', d.supplier_bill_id);
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say what was agreed' }]);
  if (p.resolution === 'accepted') apiPBillRelease_({ id: b.id, version: b.version, reason: p.reason }, user);
  else if (p.resolution === 'revised_bill') apiPBillCancel_({ id: b.id, version: b.version, reason: 'Vendor sends a revised bill: ' + p.reason }, user);
  else if (p.resolution === 'credit_note') dtBillPostCorrected_(user, b, d, p);
  else throw new DtError('invalid', 'Pick credit note, revised bill or accept the difference');
  return apiDisputeGet_({ id: d.id }, user);
}
function dtDisputeClose_(tx, user, billId, resolution, extra) {
  var d = Store.find('purchase.bill_dispute', function (x) { return x.supplier_bill_id === billId && x.status !== 'resolved'; })[0]; if (!d) return;
  tx.update('purchase.bill_dispute', d.id, Object.assign({ status: 'resolved', resolution: resolution, resolved_by: user.id, resolved_on: dtDay_() }, extra || {}));
  tx.log('purchase.bill_dispute', d.id, 'resolve', resolution.replace('_', ' '));
}
function dtBillPostCorrected_(user, b, d, p) {
  if (b.status !== 'on_hold') throw new DtError('invalid', 'This bill is ' + dtWordOf_(b.status));
  if (b.created_by === user.id) throw new DtError('sod', 'You entered this bill, so someone else resolves it');
  if (!String(p.credit_note_no || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'credit_note_no', message: 'The vendor\'s credit note number' }]);
  var pt = dtParty_(b.vendor_party_id), items = dtItemsById_(), o = Store.get('purchase.purchase_order', b.purchase_order_id), lines = dtPoLines_(o.id), pl = {}; lines.forEach(function (l) { pl[l.id] = l; });
  var intra = dtVendorState_(pt.id) === dtBranchState_(user) || !dtVendorState_(pt.id);
  var bl = Store.find('purchase.bill_line', function (l) { return l.supplier_bill_id === b.id; });
  Tx.run('bill_credit_note', user, function (tx) {
    var taxable = 0, tax = 0, post = [];
    bl.forEach(function (l) {
      var x = pl[l.po_line_id], billedOthers = dtNum_(x.billed_qty) - dtNum_(l.qty), q = Math.min(dtNum_(l.qty), Math.max(0, dtNum_(x.accepted_qty) - billedOthers));
      var rate = Math.min(dtNum_(l.rate), dtNum_(x.net_rate)), tc = dtTaxCode_(x.tax_code_id), tv = Ledger.r2(q * rate), g = dtGst_(tv, tc, intra, false);
      x.billed_qty = billedOthers + q;
      tx.update('purchase.po_line', x.id, { billed_qty: x.billed_qty });
      tx.update('purchase.bill_line', l.id, { qty: q, rate: rate, taxable_value: tv, tax_code_id: tc.id, cgst: g.cgst, sgst: g.sgst, igst: g.igst, match_note: (l.match_note ? l.match_note + '; ' : '') + 'corrected by credit note ' + p.credit_note_no });
      taxable = Ledger.r2(taxable + tv); tax = Ledger.r2(tax + g.cgst + g.sgst + g.igst + g.cess);
      if (q > 0) post.push({ pl: x, it: items[l.item_id], q: q, taxable: tv, tc: tc, g: g });
    });
    var gross = Ledger.r2(taxable + tax), grand = Math.round(gross), cn = Ledger.r2(dtNum_(b.total_value) - grand);
    tx.update('purchase.supplier_bill', b.id, { taxable_value: taxable, tax_total: tax, round_off: Ledger.r2(grand - gross), total_value: grand, match_status: 'released', released_by: user.id }, b.version);
    var fresh = Object.assign({}, b, { taxable_value: taxable, tax_total: tax, round_off: Ledger.r2(grand - gross), total_value: grand });
    if (post.length) dtPostBill_(tx, user, fresh, post, pt, intra); else tx.update('purchase.supplier_bill', b.id, { status: 'cancelled' });
    dtDisputeClose_(tx, user, b.id, 'credit_note', { credit_note_no: p.credit_note_no, credit_note_amount: cn });
    tx.log('purchase.supplier_bill', b.id, 'resolve', 'Credit note ' + p.credit_note_no + ' for ₹' + cn.toFixed(2) + ' · ' + p.reason);
    dtPoReceiptStatus_(tx, o, lines);
  });
}

// ---------------------------------------------------------------- payment queue
/** Matched, posted bills in due-date order; held while a dispute is open, or while a sample is at the lab if that is set. */
function apiPaymentQueue_(p, user) {
  var holdLab = dtSetting_(user, 'sampling.payment_hold', 'no') === 'yes', today = dtDay_();
  var bills = {}; Store.find('purchase.supplier_bill', function (b) { return b.status === 'posted'; }).forEach(function (b) { bills[b.vendor_bill_no + ' (' + b.bill_no + ')'] = b; });
  var claims = {}; Store.find('purchase.quality_claim', function (c) { return ['open', 'sent'].indexOf(c.status) >= 0; }).forEach(function (c) { claims[c.vendor_party_id] = (claims[c.vendor_party_id] || 0) + dtNum_(c.amount); });
  var creditOf = {};   // 13 Dec 2026 (Finance M4): each vendor's credits (payable items below nil: advances, notes) added up once, not once per bill
  Store.find('fin.open_item', function (y) { return y.side === 'payable' && dtNum_(y.balance) < -0.005; }).forEach(function (y) { creditOf[y.party_id] = (creditOf[y.party_id] || 0) - dtNum_(y.balance); });
  var rows = Store.find('fin.open_item', function (x) { return x.side === 'payable' && (x.kind === 'bill' || x.kind === 'opening') && dtNum_(x.balance) > 0.005 && !dtIsFx_(x); }).map(function (x) {
    var b = bills[x.document_no] || {}, o = b.purchase_order_id ? Store.get('purchase.purchase_order', b.purchase_order_id) : null, v = dtVendorByParty_(x.party_id) || {};
    var lab = holdLab && o ? Store.find('purchase.goods_receipt', function (g) { return g.purchase_order_id === o.id && g.delivery_status === 'lab_pending'; }).length > 0 : false;
    var credit = creditOf[x.party_id] || 0;
    return { id: x.id, version: x.version, vendorId: x.party_id, vendor: dtParty_(x.party_id).name, bill: x.document_no, billId: b.id || '', po: o ? o.po_no : '', date: x.document_date, due: x.due_date,
      late: dtDay_(x.due_date) < today, amount: dtNum_(x.amount), balance: dtNum_(x.balance), held: lab ? 'A sample from this delivery is at the lab' : '', claim: claims[x.party_id] || 0, advance: Ledger.r2(credit),
      term: (Store.get('mdm.payment_term', v.payment_term_id) || {}).name || '', tds: v.tds_section || '' };
  }).sort(function (a, b) { return new Date(a.due) - new Date(b.due); });
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, kind: b.account_kind, name: l.name || b.bank_name }; });
  return { mode: dtSetting_(user, 'purchase.payment_mode', 'pay_here'), rows: rows, banks: banks, total: Ledger.r2(rows.reduce(function (s, r) { return s + r.balance; }, 0)),
    dueNow: Ledger.r2(rows.filter(function (r) { return dtDay_(r.due) <= today && !r.held; }).reduce(function (s, r) { return s + r.balance; }, 0)), canPay: user.can('fin.payment.create') };
}
/** Accounts confirms a payment made (in DigiTrans or outside it): the reference closes the purchase cycle. p: {id, amount?, mode, reference, paid_on, bank_account_id}. */
/**
 * Drop 19.4: payments.bankFile {ids}: the ticked bills of the queue as one row per vendor for the bank's bulk upload (CSV): the main
 * active bank account of a verified party (a changed account sends the party back for verification, Drop 17.3), the bills' balances
 * added up, the bill numbers as narration. Vendors without one are listed apart. Logged as an export; payments are confirmed as before.
 */
function apiPaymentBankFile_(p, user) {
  var ids = dtList_(p.ids, 'ids').filter(function (x) { return typeof x === 'string'; }), by = {}, order = [];
  if (!ids.length) throw new DtError('invalid', 'Tick the bills to pay', [{ field: 'ids', message: 'Tick the bills to pay' }]);
  ids.forEach(function (id) {
    var x = Store.get('fin.open_item', id); if (!x || x.company_id !== user.companyId || x.side !== 'payable' || dtNum_(x.balance) <= 0.005 || dtIsFx_(x)) return;
    if (!by[x.party_id]) { by[x.party_id] = { amount: 0, bills: [] }; order.push(x.party_id); }
    by[x.party_id].amount = Ledger.r2(by[x.party_id].amount + dtNum_(x.balance)); by[x.party_id].bills.push(String(x.document_no || '').split(' (')[0]);
  });
  // Drop 19.70: the file is in the layout of the bank account it is paid from (the one picked, else the one printed on bills, else the first)
  var ourBanks = Store.find('mdm.bank_account', function (x) { return x.company_id === user.companyId && x.account_kind !== 'cash' && !x.deleted_at; });
  var from = (p.bank_account_id && ourBanks.filter(function (x) { return x.id === p.bank_account_id; })[0]) || ourBanks.filter(function (x) { return dtBool_(x.is_default_receipt); })[0] || ourBanks[0] || null;
  var lay = dtBankLayout_(from), ours = { account: from && from.account_no ? Crypto.dec(from.account_no) : '', ifsc: from ? from.ifsc || '' : '' };
  var needs = function (f) { return lay.cols.some(function (c) { return c.f === f; }); };
  if (needs('debit_account') && !ours.account) throw new DtError('invalid', 'invalid', [{ field: 'bank_account_id', message: 'The bank file needs our account number: enter it on ' + ((Store.get('mdm.ledger', from ? from.ledger_id : '') || {}).name || 'the bank account') + ' (Chart of accounts › Bank and cash accounts)' }]);
  var lines = [], missing = [], total = 0, today = dtDay_();
  order.forEach(function (pid) {
    var g = by[pid], pt = Store.get('mdm.party', pid) || {}, name = dtPartyLegal_(pt);
    var acc = dtBanks_(pid).sort(function (a, b) { return (dtBool_(b.is_primary) ? 1 : 0) - (dtBool_(a.is_primary) ? 1 : 0); })[0];
    var why = pt.verification !== 'verified' ? 'The party is not verified' : !acc ? 'No bank account on the party' : !acc.ifsc ? 'No IFSC' : '';
    if (why) { missing.push({ vendor: name, amount: g.amount, why: why }); return; }
    var ct = (needs('email') || needs('mobile')) ? dtPartyContacts_(pid) : {};
    lines.push({ name: acc.holder_name || name, account: Crypto.dec(acc.account_no), ifsc: acc.ifsc, amount: g.amount, bills: g.bills, email: ct.email || '', mobile: String(ct.whatsapp || '').replace(/^91(?=\d{10}$)/, ''), gstin: pt.gstin || '' });
    total = Ledger.r2(total + g.amount);
  });
  var rows = (lay.header ? [lay.cols.map(function (c) { return c.h || c.f; })] : []).concat(lines.map(function (ln) { return lay.cols.map(function (c) { return dtBankCell_(c, ln, lay, ours, today); }); }));
  var quote = function (v) { v = String(v); return lay.sep === ',' && /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  Tx.run('payment_bank_file', user, function (tx) { tx.log('fin.payment', user.companyId, 'export', 'Vendor bank file made (' + lines.length + ' vendors, ' + total.toFixed(2) + ')' + (from ? ' from ' + ((Store.get('mdm.ledger', from.ledger_id) || {}).name || from.bank_name) : '')); });
  var csv = rows.map(function (x) { return x.map(quote).join(lay.sep); }).join('\n');
  return { fileName: 'vendor-payments-' + dtYmd_(today) + '.' + (lay.ext || 'csv'), csv: csv, mime: lay.ext === 'txt' ? 'text/plain' : 'text/csv', count: lines.length, total: total, missing: missing,
    from: from ? from.id : '', custom: !!(from && from.payment_file_layout) };
}
function apiPaymentConfirm_(p, user) {
  var x = Store.get('fin.open_item', p.id); if (!x || x.side !== 'payable' || x.kind !== 'bill' || dtIsFx_(x)) throw new DtError('not_found', 'Not found');
  if (dtNum_(x.balance) <= 0.005) throw new DtError('invalid', 'Already paid');
  var q = apiPaymentQueue_({}, user).rows.filter(function (r) { return r.id === x.id; })[0];
  if (q && q.held && !p.override) throw new DtError('invalid', 'invalid', [{ field: 'held', message: q.held + ': payment is held until the lab reports' }]);
  if (!String(p.reference || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reference', message: 'The payment reference (UTR, cheque or UPI number)' }]);
  var r = apiPaymentCreate_({ partyId: x.party_id, amount: p.amount || dtNum_(x.balance), mode: p.mode || 'neft_rtgs', instrument_no: p.reference, payment_date: p.paid_on, bank_account_id: p.bank_account_id, billIds: [x.id] }, user);
  var out = apiPaymentQueue_({}, user); out.result = r; return out;
}
/**
 * Drop 19.70: the bank file in the layout of each of our bank accounts (mdm.bank_account.payment_file_layout). Banks change their
 * bulk-upload layouts and differ by product, so the layout is set once from the bank's sample file: the columns in order, their
 * headings, separator, heading row, date format, fixed text. Without one the file stays the Drop 19.4 layout.
 */
var BANK_FILE_FIELDS_ = ['name', 'account', 'ifsc', 'amount', 'narration', 'bills', 'type', 'debit_account', 'debit_ifsc', 'date', 'email', 'mobile', 'gstin', 'text'];
var BANK_FILE_SEPS_ = { ',': 'comma', '|': 'pipe', '\t': 'tab', ';': 'semicolon' };
var BANK_FILE_DATES_ = ['dd-MM-yyyy', 'dd/MM/yyyy', 'yyyy-MM-dd', 'ddMMyyyy', 'dd-MMM-yyyy'];
var BANK_FILE_DEFAULT_ = { sep: ',', header: true, excelText: true, date: 'dd-MM-yyyy', ext: 'csv',
  cols: [{ f: 'name', h: 'Beneficiary name' }, { f: 'account', h: 'Account number' }, { f: 'ifsc', h: 'IFSC' }, { f: 'amount', h: 'Amount' }, { f: 'narration', h: 'Narration', max: 60 }] };
/** The layout of one of our bank accounts, or the standard one. */
function dtBankLayout_(acc) {
  var x = acc && acc.payment_file_layout; if (typeof x === 'string') { try { x = x ? JSON.parse(x) : null; } catch (e) { x = null; } }
  return x && x.cols && x.cols.length ? x : JSON.parse(JSON.stringify(BANK_FILE_DEFAULT_));
}
/** Checks a layout sent from the screen; null clears it (the standard layout). */
function dtBankLayoutIn_(x) {
  if (x === null || x === '' || x === undefined) return null;
  var errs = [], cols = Array.isArray(x.cols) ? x.cols : [];
  if (!BANK_FILE_SEPS_[x.sep]) errs.push({ field: 'sep', message: 'Pick the separator' });
  if (BANK_FILE_DATES_.indexOf(x.date || 'dd-MM-yyyy') < 0) errs.push({ field: 'date', message: 'Pick the date format' });
  if (!cols.length || cols.length > 30) errs.push({ field: 'cols', message: 'Add the columns of the bank\'s file (1 to 30)' });
  var out = cols.map(function (c, i) {
    var f = String(c.f || ''), h = String(c.h || '').trim().slice(0, 60), v = String(c.v || '').trim().slice(0, 60), max = Math.floor(dtNum_(c.max));
    if (BANK_FILE_FIELDS_.indexOf(f) < 0) errs.push({ field: 'col' + i, message: 'Pick what goes in column ' + (i + 1) });
    if (f === 'text' && !v) errs.push({ field: 'colv' + i, message: 'Enter the text for column ' + (i + 1) });
    if (max < 0 || max > 250) errs.push({ field: 'colm' + i, message: 'Most characters: 0 to 250' });
    var o = { f: f, h: h }; if (f === 'text') o.v = v; if (max) o.max = max; return o;
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  return { sep: x.sep, header: !!x.header, excelText: !!x.excelText, date: x.date || 'dd-MM-yyyy', ext: x.ext === 'txt' ? 'txt' : 'csv', cols: out };
}
/** banks.layout {id, version, layout}: the bank file layout of one of our bank accounts (layout null = the standard one). */
function apiBankLayout_(p, user) {
  var b = Store.get('mdm.bank_account', p.id); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (b.account_kind === 'cash') throw new DtError('invalid', 'A cash account has no bank file');
  var lay = dtBankLayoutIn_(p.layout);
  Tx.run('bank_layout', user, function (tx) {
    tx.update('mdm.bank_account', b.id, { payment_file_layout: lay ? JSON.stringify(lay) : '' }, p.version);
    tx.log('mdm.bank_account', b.id, 'update', lay ? 'Bank file layout: ' + lay.cols.map(function (c) { return c.h || c.f; }).join(BANK_FILE_SEPS_[lay.sep] === 'tab' ? ' / ' : lay.sep) : 'Bank file layout: standard');
  });
  var nb = Store.get('mdm.bank_account', b.id);
  return { id: nb.id, version: nb.version, layout: dtBankLayout_(nb), custom: !!lay };
}
/** One cell of the bank file for a vendor's line. */
function dtBankCell_(c, ln, lay, ours, today) {
  var v = '';
  switch (c.f) {
    case 'name': v = ln.name; break;
    case 'account': v = (lay.excelText ? "'" : '') + ln.account; break;
    case 'ifsc': v = ln.ifsc; break;
    case 'amount': v = ln.amount.toFixed(2); break;
    case 'narration': v = 'Bills ' + ln.bills.join(', '); break;
    case 'bills': v = ln.bills.join(' '); break;
    case 'type': v = ln.amount >= 200000 ? 'RTGS' : 'NEFT'; break;   // RTGS from ₹2,00,000
    case 'debit_account': v = (lay.excelText ? "'" : '') + ours.account; break;
    case 'debit_ifsc': v = ours.ifsc; break;
    case 'date': v = Utilities.formatDate(today, 'Asia/Kolkata', lay.date); break;
    case 'email': v = ln.email; break;
    case 'mobile': v = ln.mobile; break;
    case 'gstin': v = ln.gstin; break;
    case 'text': v = c.v || ''; break;
  }
  v = String(v == null ? '' : v).replace(/[\r\n]+/g, ' ');
  if (lay.sep !== ',') v = v.split(lay.sep).join(' ');   // the separator never inside a value
  return c.max ? v.slice(0, c.max) : v;
}
