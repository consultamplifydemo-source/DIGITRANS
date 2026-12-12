/**
 * Drop 17.1. Documents as PDF files (design work/drop17/pdf-design.md).
 * Every document that leaves the company is drawn by one renderer from one model, on the company's letterhead, and turned into
 * a PDF by Apps Script. Each kind reads its document through the answer its own screen uses, so the same right applies.
 * pdf.info (what can be done, who to send to, what went before), pdf.get (the file), pdf.send (e-mail, a copy in Drive, a row in
 * wf.outgoing_document), pdf.mark (given by WhatsApp, by hand, printed), pdf.list (the Send documents screen).
 */
var PDF_ACTIONS = {
  'pdf.info': { fn: function (p, u) { return apiPdfInfo_(p, u); } },
  'pdf.get': { fn: function (p, u) { return apiPdfGet_(p, u); } },
  'pdf.send': { p: 'wf.outgoing_document.create', fn: function (p, u) { return apiPdfSend_(p, u); } },
  'pdf.mark': { p: 'wf.outgoing_document.create', fn: function (p, u) { return apiPdfMark_(p, u); } },
  'pdf.list': { p: 'wf.outgoing_document.create', fn: function (p, u) { return apiPdfList_(p, u); } }
};
/** t: table; no, date, party, total: its columns (or functions of the row); right: to see it; sendable(row): '' or why it cannot go out yet. */
var PDF_KINDS_ = {
  quotation: { t: 'sales.quotation', title: 'Quotation', no: function (r) { return dtQuoteNo_(r); }, date: 'quote_date', party: 'customer_party_id', total: 'total_value', right: 'sales.quotation.view',
    sendable: function (r) { return QUOTE_LIVE_.indexOf(r.status) < 0 ? 'This quotation is not ready to send' : dtDay_(r.valid_until) < dtDay_() ? 'It was valid until ' + dtYmd_(r.valid_until) + '. Make a revision' : ''; } },
  sales_order: { t: 'sales.sales_order', title: 'Order confirmation', no: 'so_no', date: 'order_date', party: 'customer_party_id', total: 'total_value', right: 'sales.sales_order.view',
    sendable: function (r) { return ['draft', 'cancelled', 'awaiting_approval', 'credit_hold', 'rejected'].indexOf(r.status) >= 0 ? 'Only a confirmed order goes out' : ''; } },
  proforma: { t: 'sales.sales_order', title: 'Proforma invoice', no: 'so_no', date: 'order_date', party: 'customer_party_id', total: 'total_value', right: 'sales.sales_order.view', hide: true,
    sendable: function (r) { return r.status === 'cancelled' ? 'This order was cancelled' : ''; } },
  delivery_challan: { t: 'sales.delivery', title: 'Delivery challan', no: 'delivery_no', date: 'dispatched_at', party: function (r) { return (Store.get('sales.sales_order', r.sales_order_id) || {}).customer_party_id; }, right: 'sales.delivery.view',
    sendable: function (r) { return r.status === 'cancelled' ? 'This delivery was cancelled' : ''; } },
  tax_invoice: { t: 'sales.invoice', title: 'Tax invoice', no: 'invoice_no', date: 'invoice_date', party: 'customer_party_id', total: 'grand_total', right: 'sales.invoice.view',
    sendable: function (r) { return r.status === 'cancelled' ? 'This bill was cancelled' : ''; } },
  credit_note: { t: 'sales.credit_note', title: 'Credit note', no: 'credit_no', date: 'credit_date', party: 'customer_party_id', total: 'total_value', right: 'sales.credit_note.view',
    sendable: function (r) { return r.status !== 'posted' ? 'Only a posted credit note goes out' : ''; } },
  receipt: { t: 'fin.receipt', title: 'Receipt', no: 'receipt_no', date: 'receipt_date', party: 'party_id', total: 'amount', right: 'fin.receipt.view',
    sendable: function (r) { return r.status === 'cancelled' || r.status === 'bounced' ? 'This receipt was ' + r.status : ''; } },
  refund_voucher: { t: 'fin.refund_voucher', title: 'Refund voucher', no: 'refund_no', date: 'refund_date', party: 'party_id', total: 'amount', right: 'fin.refund_voucher.view',
    sendable: function (r) { return r.status === 'cancelled' ? 'This refund was cancelled' : ''; } },
  statement: { t: 'mdm.party', title: 'Statement of account', no: function () { return ''; }, right: 'fin.open_item.view', hide: true, sendable: function () { return ''; } },
  purchase_order: { t: 'purchase.purchase_order', title: 'Purchase order', no: 'po_no', date: 'po_date', party: 'vendor_party_id', total: 'total_value', right: 'purchase.purchase_order.view',
    sendable: function (r) { return ['approved', 'part_received', 'received', 'closed'].indexOf(r.status) < 0 ? 'Only an approved order goes to the vendor' : ''; } },
  rfq: { t: 'purchase.rfq', title: 'Request for quotation', no: 'rfq_no', date: 'issued_on', right: 'purchase.rfq.view',
    sendable: function (r) { return r.status === 'cancelled' ? 'This request was cancelled' : ''; } },
  return_note: { t: 'purchase.return_note', title: 'Return note', no: 'return_no', date: 'return_date', party: 'vendor_party_id', right: 'purchase.return_note.view',
    sendable: function (r) { return r.status === 'cancelled' ? 'This return note was cancelled' : ''; } },
  debit_note: { t: 'purchase.debit_note', title: 'Debit note', no: 'debit_no', date: 'debit_date', party: 'vendor_party_id', total: 'total_value', right: 'purchase.debit_note.view',
    sendable: function (r) { return r.status !== 'posted' ? 'Only a posted debit note goes out' : ''; } },
  payment_advice: { t: 'fin.payment', title: 'Payment advice', no: 'payment_no', date: 'payment_date', party: 'party_id', total: 'amount', right: 'fin.payment.view',
    sendable: function (r) { return r.status === 'cancelled' ? 'This payment was cancelled' : ''; } },
  job_work_challan: { t: 'purchase.job_work_challan', title: 'Job work challan', no: 'challan_no', date: 'challan_date', party: 'job_worker_party_id', right: 'purchase.job_work_challan.view',
    sendable: function (r) { return r.status === 'cancelled' ? 'This challan was cancelled' : ''; } },
  transfer_challan: { t: 'purchase.stock_transfer', title: 'Delivery challan', no: 'transfer_no', date: 'transfer_date', total: 'total_value', right: ['purchase.stock_transfer.view', 'purchase.stock_transfer.create', 'purchase.stock_transfer.receive'],
    sendable: function (r) { return r.status === 'cancelled' ? 'This transfer was cancelled' : ''; } },
  service_job: { t: 'ops.service_job', title: 'Job card', no: 'job_no', date: 'received_on', party: 'party_id', total: 'estimate', right: 'ops.service_job.view',
    sendable: function (r) { return r.status === 'cancelled' ? 'This job was cancelled' : ''; } }
};
var PDF_HOW_ = ['whatsapp', 'by_hand', 'printed'];

function dtPdfKind_(kind, user) {
  var k = PDF_KINDS_[kind];
  if (!k) throw new DtError('invalid', 'invalid', [{ field: 'kind', message: 'Which document?' }]);
  var rights = [].concat(k.right);
  if (!rights.some(function (r) { return user.can(r); })) throw new DtError('no_access', 'msg.no_access');
  if (k.t !== 'mdm.party' && !Config.has(k.t)) throw new DtError('not_found', 'Not found');
  return k;
}
function dtPdfCol_(k, key, r) { var c = k[key]; return !c ? '' : typeof c === 'function' ? c(r) : r[c]; }
/** The row the document is about; a statement is about a party. */
function dtPdfRow_(k, p, user) {
  var r = Store.get(k.t, p.id);
  if (!r || (r.company_id && r.company_id !== user.companyId) || r.deleted_at) throw new DtError('not_found', 'Not found');
  return r;
}

/* ---------------------------------------------------------------- the model, by kind */
/** The letterhead: the company and the branch the document belongs to. */
function dtPdfCo_(companyId, branchId) {
  var co = Store.get('mdm.company', companyId) || dtCompanyNow_() || {}, br = (branchId && Store.get('mdm.branch', branchId)) || Store.find('mdm.branch', function (b) { return b.company_id === co.id; })[0] || {};
  var states = dtPdfStates_(), a = br.address_line1 ? br : co;
  return { name: co.trade_name || co.legal_name || '', legal: co.legal_name || co.trade_name || '', gstin: br.gstin || '', phone: br.phone || '', email: br.email || '', state: states[a.state_code] || '', stateCode: a.state_code || '',
    address: [a.address_line1, a.address_line2, a.city, a.pin_code].filter(Boolean).join(', '), logo: dtLogo_(co.id), colour: (dtColours_(co.id).primary || '#0B5C6B'), companyId: co.id };
}
function dtPdfStates_() { var m = {}; Store.all('mdm.gst_state').forEach(function (s) { m[s.code] = s.name; }); return m; }
function dtPdfAddrText_(a) {
  if (!a) return '';
  var states = dtPdfStates_(), place = a.country_code && a.country_code !== 'IN' ? [a.region, a.country_code].filter(Boolean).join(', ') : states[a.state_code];
  return [a.address_line1, a.address_line2, a.city, a.pin_code, place].filter(Boolean).join(', ');
}
function dtPdfParty_(partyId) {
  var pt = Store.get('mdm.party', partyId) || {}, a = dtBillAddr_(partyId) || Store.find('mdm.party_address', function (x) { return x.party_id === partyId; })[0];
  return { id: pt.id || '', name: pt.legal_name || pt.name || '', gstin: pt.gstin || '', address: dtPdfAddrText_(a), stateCode: a ? a.state_code : '' };
}
var PDF_MON_ = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dtPdfDate_(d) { if (!d) return ''; var x = dtDay_(d); return ('0' + x.getDate()).slice(-2) + ' ' + PDF_MON_[x.getMonth()] + ' ' + x.getFullYear(); }
function dtPdfN_(n) { return dtMoney_(n).replace('₹', ''); }
function dtPdfQty_(n, uom) { var v = Math.round(dtNum_(n) * 1000) / 1000; return String(v) + (uom ? ' ' + uom : ''); }
function dtPdfSet_(user, key) { var v = String(dtSetting_(user, key, 'none') || ''); return v === 'none' ? '' : v; }
/** The company's bank for receipts, printed on orders, proforma and bills when pdf.show_bank is yes. */
function dtPdfBank_(user) {
  if (dtSetting_(user, 'pdf.show_bank', 'yes') !== 'yes') return null;
  var b = Store.find('mdm.bank_account', function (x) { return x.company_id === user.companyId && x.account_kind !== 'cash' && dtBool_(x.is_default_receipt); })[0];
  if (!b) return null;
  var no = ''; try { no = b.account_no ? String(Crypto.dec(b.account_no)) : ''; } catch (e) { no = ''; }
  return { bank: b.bank_name || '', branch: b.branch_name || '', no: no || (b.account_no_last4 ? '******' + b.account_no_last4 : ''), ifsc: b.ifsc || '', upi: b.upi_id || '' };
}
function dtPdfItem_(id) { return Store.get('mdm.item', id) || {}; }
/** CGST and SGST when the buyer is in our state, else IGST. */
function dtPdfTaxRows_(tax, intra) { return intra ? [['CGST', dtR2_(tax / 2)], ['SGST', dtR2_(tax - dtR2_(tax / 2))]] : [['IGST', tax]]; }

/** The model of a document. p: {kind, id, vendorId (rfq), partyId, side, from, to (statement)}. */
function dtPdfModel_(p, user) {
  var k = dtPdfKind_(p.kind, user), fn = PDF_BUILD_[p.kind];
  var m = fn(p, user, k);
  m.kind = p.kind; m.title = m.title || k.title;
  if (m.partyId && m.to) { var tp = Store.get('mdm.party', m.partyId); if (tp) { m.to.name = dtPartyLegal_(tp); m.to.trade = dtPartyTrade_(tp); } }   // legal name, and the trade name when it differs
  m.file = (m.title + ' ' + (m.no || '')).trim().replace(/[\/\\:*?"<>|]+/g, '-') + (m.fileExtra ? ' ' + m.fileExtra : '') + '.pdf';
  m.footer = m.footer === undefined ? dtPdfSet_(user, 'pdf.footer') : m.footer;
  return m;
}
var PDF_BUILD_ = {
  quotation: function (p, user, k) {
    var q = dtPdfRow_(k, p, user), d = apiQuoteGet_({ id: q.id, noLookups: true }, user).quote, intra = d.intra;
    return { row: q, no: d.no, date: d.date, seller: dtPdfCo_(q.company_id, q.branch_id), partyId: q.customer_party_id || '', to: { label: 'To', name: d.to.name, address: d.to.address, gstin: d.to.gstin, extra: d.to.contact || '' },
      meta: [['Valid until', dtPdfDate_(d.valid)], ['Prices', d.taxInclusive ? 'Tax included' : 'Before tax']].concat(d.currency ? [['Currency', d.currency + ' at ' + d.fxRate + ' a ' + d.currency]] : []),   // Drop 19.6
      cols: [['#', 'c'], ['Item', 'l'], ['HSN/SAC', 'l'], ['Quantity', 'r'], ['List', 'r'], ['Discount %', 'r'], ['Rate', 'r'], ['Taxable', 'r'], ['GST %', 'r'], ['Amount', 'r']].concat(d.currency ? [['Amount ' + d.currency, 'r']] : []),
      rows: d.lines.map(function (l, i) { return [i + 1, l.item + (l.note ? '\n' + l.note : '') + (l.optional ? '\nOptional: not in the total' : ''), l.hsn, dtPdfQty_(l.qty, l.uom), dtPdfN_(l.list_rate), l.manual_discount_pct ? String(l.manual_discount_pct) : '', dtPdfN_(l.net_rate), dtPdfN_(l.taxable), l.gst, dtPdfN_(dtR2_(l.taxable + l.tax))].concat(d.currency ? [l.fx_amount == null ? '' : dtPdfN_(l.fx_amount)] : []); }),
      totals: [['Taxable value', d.taxable]].concat(dtPdfTaxRows_(d.tax, intra)).concat([['Total', d.total, true]]).concat(d.currency ? [['Total in ' + d.currency + ' (with tax at the rate)', d.fxTotal, true]] : []), words: d.words,
      notes: d.terms ? [['Terms', d.terms]] : [], sign: true, sendTo: d.to };
  },
  sales_order: function (p, user, k) { return dtPdfOrder_(p, user, k, false); },
  proforma: function (p, user, k) { return dtPdfOrder_(p, user, k, true); },
  delivery_challan: function (p, user, k) {
    var dl = dtPdfRow_(k, p, user), o = Store.get('sales.sales_order', dl.sales_order_id) || {}, cust = dtPdfParty_(o.customer_party_id), seller = dtPdfCo_(dl.company_id, dl.branch_id);
    var ship = o.shipping_address_id ? Store.get('mdm.party_address', o.shipping_address_id) : null, rows = [], total = 0;
    Store.find('sales.delivery_line', function (x) { return x.delivery_id === dl.id; }).forEach(function (x, i) {
      var sl = Store.get('sales.so_line', x.so_line_id) || {}, it = dtPdfItem_(x.item_id), lot = x.lot_id ? Store.get('purchase.stock_lot', x.lot_id) : null, val = dtR2_(dtNum_(x.qty) * dtNum_(sl.net_rate));
      total += val; rows.push([i + 1, (it.name || '') + (lot ? (Stock.serial(Store.get('mdm.item', x.item_id) || {}) ? '\nS/N ' : '\nBatch ') + lot.lot_no + (lot.expiry_date ? ', expiry ' + dtPdfDate_(lot.expiry_date) : '') : ''), it.hsn_sac || '', dtPdfQty_(x.qty, sl.uom_code || it.base_uom), dtPdfN_(sl.net_rate), dtPdfN_(val)]);
    });
    var tr = dl.transporter_party_id ? dtPdfParty_(dl.transporter_party_id).name : '';
    return { row: dl, no: dl.delivery_no, date: dl.dispatched_at, seller: seller, partyId: o.customer_party_id, to: { label: 'Customer', name: cust.name, address: cust.address, gstin: cust.gstin }, ship: ship ? { label: 'Deliver to', address: dtPdfAddrText_(ship) } : null,
      meta: [['Order', o.so_no || ''], ['Customer order', o.customer_po_no || ''], ['Vehicle', dl.vehicle_no || ''], ['Transporter', tr], ['LR no.', dl.lr_no || ''], ['E-way bill', dl.eway_bill_no || '']],
      cols: [['#', 'c'], ['Item', 'l'], ['HSN/SAC', 'l'], ['Quantity', 'r'], ['Rate', 'r'], ['Value', 'r']], rows: rows, totals: [['Value before tax', dtR2_(total), true]],
      notes: [['', 'Goods sent against the order above. The tax invoice follows.']], sign: true, receivedBy: true };
  },
  tax_invoice: function (p, user, k) {
    var inv = dtPdfRow_(k, p, user), b = apiInvoiceGet_({ id: inv.id }, user), intra = !b.lines.some(function (l) { return l.igst; });
    var title = b.type === 'export' ? 'Export invoice' : b.type === 'bill_of_supply' ? 'Bill of supply' : 'Tax invoice', seller = dtPdfCo_(inv.company_id, inv.branch_id);
    var tcols = intra ? [['CGST', 'cgst'], ['SGST', 'sgst']] : [['IGST', 'igst']], notes = [];
    if (b.type === 'export') notes.push(['', b.lut ? 'Supply meant for export under LUT without payment of IGST' : 'Supply meant for export with payment of IGST']);
    if (b.irn) notes.push(['E-invoice', 'IRN ' + b.irn + (b.ackNo ? '\nAck. no. ' + b.ackNo + (b.ackDate ? ' of ' + dtPdfDate_(b.ackDate) : '') : '')]);
    if (b.fx) notes.push(['Currency', b.fx.cur + ' ' + dtPdfN_(b.fx.total) + ' at ' + b.fx.rate + ' a ' + b.fx.cur]);
    var terms = dtPdfSet_(user, 'pdf.terms_sales'); if (terms) notes.push(['Terms', terms]);
    var copies = dtSetting_(user, 'pdf.invoice_copies', 'original') === 'three' && b.type !== 'bill_of_supply' ? ['Original for recipient', 'Duplicate for transporter', 'Triplicate for supplier'] : ['Original for recipient'];
    return { row: inv, title: title, no: b.no, date: b.date, seller: seller, partyId: inv.customer_party_id, copies: copies,
      to: { label: 'Bill to', name: b.buyer.name, address: b.buyer.address + (b.buyer.state ? ', ' + b.buyer.state : ''), gstin: b.buyer.gstin }, ship: b.buyer.shipTo && b.buyer.shipTo !== b.buyer.address ? { label: 'Ship to', address: b.buyer.shipTo } : null,
      meta: [['Order', b.orderNo || ''], ['Place of supply', b.pos + (b.posName ? ' · ' + b.posName : '')], ['Due by', b.dueDate ? dtPdfDate_(b.dueDate) : ''], ['E-way bill', b.ewayNo || ''], ['Reverse charge', 'No']],
      cols: [['#', 'c'], ['Item', 'l'], ['HSN/SAC', 'l'], ['Quantity', 'r'], ['Rate', 'r'], ['Discount', 'r'], ['Taxable', 'r'], ['GST %', 'r']],
      rows: b.lines.map(function (l) { return [l.n, l.item + (l.serials && l.serials.length ? '\nS/N ' + l.serials.join(', ') : ''), l.hsn, dtPdfQty_(l.qty, l.uom), dtPdfN_(l.rate), l.discount ? dtPdfN_(l.discount) : '', dtPdfN_(l.taxable), l.gst]; }),
      tax: { cols: [['HSN/SAC', 'l'], ['Taxable', 'r']].concat(tcols.map(function (c) { return [c[0], 'r']; })), rows: b.taxSummary.map(function (t) { return [t.hsn + ' @ ' + t.rate + '%', dtPdfN_(t.taxable)].concat(tcols.map(function (c) { return dtPdfN_(t[c[1]]); })); }) },
      totals: [['Taxable value', b.taxable]].concat(dtPdfTaxRows_(b.tax, intra)).concat(b.tcs ? [['TCS', b.tcs]] : []).concat(b.roundOff ? [['Round off', b.roundOff]] : []).concat([['Total', b.total, true]]),
      words: b.words, notes: notes, bank: dtPdfBank_(user), sign: true };
  },
  credit_note: function (p, user, k) {
    var cn = dtPdfRow_(k, p, user), c = apiCreditGet_({ id: cn.id }, user), intra = dtPdfCo_(cn.company_id, cn.branch_id).stateCode === String(cn.place_of_supply || '');
    return { row: cn, no: c.no, date: c.date, seller: dtPdfCo_(cn.company_id, cn.branch_id), partyId: cn.customer_party_id, to: { label: 'To', name: c.buyer.name, address: c.buyer.addr, gstin: c.buyer.gstin },
      meta: [['Against bill', c.bill + (c.billDate ? ' of ' + dtPdfDate_(c.billDate) : '')], ['Reason', dtWords_(c.kind)], ['GST reduced', c.reduceGst ? 'Yes' : 'No']],
      cols: [['#', 'c'], ['Item', 'l'], ['HSN/SAC', 'l'], ['Quantity', 'r'], ['Rate', 'r'], ['Taxable', 'r'], ['GST %', 'r'], ['GST', 'r']],
      rows: c.lines.map(function (l, i) { return [i + 1, l.item, l.hsn, dtPdfQty_(l.qty), dtPdfN_(l.rate), dtPdfN_(l.taxable), l.gst, dtPdfN_(l.tax)]; }),
      totals: [['Taxable value', c.taxable]].concat(c.tax ? dtPdfTaxRows_(c.tax, intra) : []).concat([['Total', c.total, true]]), words: dtRupeesInWords_(c.total),
      notes: c.note ? [['Note', c.note]] : [], sign: true };
  },
  receipt: function (p, user, k) {
    var r = dtPdfRow_(k, p, user), seller = dtPdfCo_(r.company_id, r.branch_id), pt = dtPdfParty_(r.party_id), meta = [['Paid by', dtWords_(r.mode)], ['Reference', r.instrument_no || '']];
    if (dtBool_(r.is_advance) && dtNum_(r.advance_tax)) {
      var v = apiReceiptVoucher_({ id: r.id }, user), intra = !v.igst;
      return { row: r, title: 'Receipt voucher', no: v.no, date: v.date, seller: seller, partyId: r.party_id, to: { label: 'Received from', name: v.buyer.name, address: v.buyer.addr, gstin: v.buyer.gstin },
        meta: meta.concat([['Place of supply', v.pos + (v.posName ? ' · ' + v.posName : '')]]), cols: [['', 'l'], ['Amount', 'r']],
        rows: [['Advance for services, before tax', dtPdfN_(v.taxable)]].concat(intra ? [['CGST', dtPdfN_(v.cgst)], ['SGST', dtPdfN_(v.sgst)]] : [['IGST', dtPdfN_(v.igst)]]),
        totals: [['Received', v.amount, true]], words: v.words, notes: [['', 'Receipt voucher for an advance, under section 31(3)(d) of the CGST Act.']], sign: true };
    }
    var oi = Store.find('fin.open_item', function (x) { return x.party_id === r.party_id && x.kind === 'receipt' && x.document_no === r.receipt_no; })[0], rows = [];
    if (oi) Store.find('fin.allocation', function (a) { return a.from_open_item_id === oi.id; }).forEach(function (a) { var b = Store.get('fin.open_item', a.to_open_item_id) || {}; rows.push([b.document_no || '', dtPdfDate_(b.document_date), dtPdfN_(a.amount)]); });
    var tds = dtNum_(r.tds_deducted), total = dtR2_(dtNum_(r.amount) + tds), left = oi ? Math.max(0, -dtNum_(oi.balance)) : 0;
    return { row: r, no: r.receipt_no, date: r.receipt_date, seller: seller, partyId: r.party_id, to: { label: 'Received from', name: pt.name, address: pt.address, gstin: pt.gstin }, meta: meta,
      cols: [['Against', 'l'], ['Dated', 'l'], ['Amount', 'r']], rows: rows.length ? rows : [[dtBool_(r.is_advance) ? 'Advance' : 'On account', '', dtPdfN_(r.amount)]],
      totals: [['Received', r.amount, true]].concat(tds ? [['TDS kept back by you', tds], ['Settled', total]] : []).concat(left > 0.005 && rows.length ? [['Kept on account', left]] : []),
      words: dtRupeesInWords_(dtNum_(r.amount)), notes: [['', 'Thank you. A cheque is counted when the bank pays it.']], sign: true };
  },
  refund_voucher: function (p, user, k) {
    var rv = dtPdfRow_(k, p, user), v = apiRefundGet_({ id: rv.id }, user), rows = [['Refund of ' + (v.advance ? 'the advance ' : 'receipt ') + v.receiptNo + (v.receiptDate ? ' of ' + dtPdfDate_(v.receiptDate) : ''), dtPdfN_(v.taxable || v.amount)]];
    if (v.tax) rows = rows.concat(v.igst ? [['IGST', dtPdfN_(v.igst)]] : [['CGST', dtPdfN_(v.cgst)], ['SGST', dtPdfN_(v.sgst)]]);
    return { row: rv, no: v.no, date: v.date, seller: dtPdfCo_(rv.company_id, rv.branch_id), partyId: rv.party_id, to: { label: 'Paid to', name: v.buyer.name, address: v.buyer.addr, gstin: v.buyer.gstin },
      meta: [['Paid by', dtWords_(v.mode)], ['Reference', v.instrument || ''], ['Reason', v.reason || '']], cols: [['', 'l'], ['Amount', 'r']], rows: rows,
      totals: [['Refunded', v.amount, true]], words: v.words, sign: true };
  },
  statement: function (p, user) {
    var s = apiStatementParty_({ partyId: p.partyId || p.id, side: p.side, from: p.from, to: p.to }, user), pt = dtPdfParty_(s.party.id), rec = s.side === 'receivable';
    var rows = [['', 'Opening balance', '', '', '', dtPdfN_(s.opening)]].concat(s.lines.map(function (l) { return [dtPdfDate_(l.date), l.document + (l.narration ? '\n' + l.narration : ''), dtWords_(l.kind), l.debit ? dtPdfN_(l.debit) : '', l.credit ? dtPdfN_(l.credit) : '', dtPdfN_(l.balance)]; }));
    var notes = [['', rec ? 'A positive balance is what you owe us.' : 'A positive balance is what we owe you.'], ['', 'Please let us know of any difference within 15 days.']];
    return { row: Store.get('mdm.party', s.party.id), no: '', fileExtra: s.party.name + ' ' + s.to, date: s.to, seller: dtPdfCo_(user.companyId, user.branchId), partyId: s.party.id, to: { label: 'Account of', name: pt.name, address: pt.address, gstin: pt.gstin },
      meta: [['Period', dtPdfDate_(s.from) + ' to ' + dtPdfDate_(s.to)]], cols: [['Date', 'l'], ['Document', 'l'], ['Kind', 'l'], ['Debit', 'r'], ['Credit', 'r'], ['Balance', 'r']], rows: rows,
      totals: [['Closing balance', s.closing, true]], unpaid: s.unpaid.length ? { cols: [['Unpaid', 'l'], ['Dated', 'l'], ['Due', 'l'], ['Amount', 'r'], ['Balance', 'r'], ['Days late', 'r']], rows: s.unpaid.map(function (u) { return [u.document, dtPdfDate_(u.date), dtPdfDate_(u.due), dtPdfN_(u.amount), dtPdfN_(u.balance), u.late || '']; }) } : null,
      notes: notes, sign: false };
  },
  purchase_order: function (p, user, k) {
    if (!user.can('purchase.po_line.view')) throw new DtError('no_access', 'msg.no_access');   // roles pass 5: an order's rates only for those who see them
    var po = dtPdfRow_(k, p, user), o = apiPoGet_({ id: po.id }, user).order, seller = dtPdfCo_(po.company_id, po.branch_id), v = dtPdfParty_(po.vendor_party_id), intra = !o.vendorAddr || !o.vendorAddr.state_code || String(o.vendorAddr.state_code) === seller.stateCode;
    var loc = po.deliver_to_location_id ? Store.get('mdm.location', po.deliver_to_location_id) : null, notes = [];
    if (o.freight_terms) notes.push(['Freight', dtWords_(o.freight_terms)]);
    if (o.fx) notes.push(['Currency', o.currency + ' ' + dtPdfN_(o.fxTotal)]);
    var terms = dtPdfSet_(user, 'pdf.terms_purchase'); if (terms) notes.push(['Terms', terms]);
    notes.push(['', 'Please quote our order number on your bill and delivery challan.']);
    return { row: po, no: o.no + (o.amendmentNo ? ' (amendment ' + o.amendmentNo + ')' : ''), date: o.date, seller: seller, partyId: po.vendor_party_id, to: { label: 'To', name: o.vendor, address: o.vendorAddr ? dtPdfAddrText_(o.vendorAddr) : v.address, gstin: o.vendorGstin || v.gstin },
      ship: { label: 'Deliver to', address: (loc ? loc.name + ', ' : '') + seller.address },
      meta: [['Payment', o.term || ''], ['Delivery by', o.expected ? dtPdfDate_(o.expected) : ''], ['Vendor acknowledged', o.ackRef || '']],
      cols: [['#', 'c'], ['Item', 'l'], ['HSN/SAC', 'l'], ['Quantity', 'r'], ['Rate', 'r'], ['Discount %', 'r'], ['GST %', 'r'], ['Amount', 'r']],
      rows: o.lines.map(function (l, i) { return [i + 1, l.item + (l.delivery ? '\nDeliver by ' + dtPdfDate_(l.delivery) : '') + (l.basis ? '\n' + dtWords_(l.basis) : '') + (l.coa ? '\nCertificate of analysis needed' : ''), l.hsn || '', dtPdfQty_(l.qty, l.uom), dtPdfN_(l.rate), l.discount_pct ? String(l.discount_pct) : '', l.gst, dtPdfN_(l.amount)]; }),
      totals: [['Value before tax', o.taxable]].concat(dtPdfTaxRows_(o.tax, intra)).concat([['Total', o.total, true]]), words: dtRupeesInWords_(o.total), notes: notes, sign: true };
  },
  rfq: function (p, user, k) {
    var rq = dtPdfRow_(k, p, user), d = apiRfqGet_({ id: rq.id }, user), ven = (d.vendors || []).filter(function (x) { return x.id === p.vendorId; })[0] || (d.vendors || [])[0];
    if (!ven) throw new DtError('invalid', 'invalid', [{ field: 'vendorId', message: 'Pick a vendor' }]);
    var v = dtPdfParty_(ven.id), lines = (d.request && d.request.lines) || [];
    return { row: rq, no: d.no, fileExtra: ven.name, date: d.issuedOn, seller: dtPdfCo_(rq.company_id, rq.branch_id), partyId: ven.id, to: { label: 'To', name: v.name, address: v.address, gstin: v.gstin },
      meta: [['Reply by', dtPdfDate_(d.replyBy)]],
      intro: 'Please send us your best price for the items below by ' + dtPdfDate_(d.replyBy) + ', with the rate before tax, GST, freight, delivery time, payment terms and how long the price holds. Quote our reference ' + d.no + '.',
      cols: [['#', 'c'], ['Item', 'l'], ['Quantity', 'r'], ['Needed by', 'l'], ['Your rate', 'r'], ['GST %', 'r'], ['Delivery days', 'r']],
      rows: lines.filter(function (l) { return dtNum_(l.qty) > 0; }).map(function (l, i) { var it = dtPdfItem_(l.item_id); return [i + 1, (l.item || l.description || '') + (l.description && l.item ? '\n' + l.description : '') + (it.hsn_sac ? '\nHSN/SAC ' + it.hsn_sac : '') + (l.purpose ? '\n' + l.purpose : ''), dtPdfQty_(l.qty, l.uom), d.request.neededBy ? dtPdfDate_(d.request.neededBy) : '', '', '', '']; }),
      notes: d.terms ? [['Terms', d.terms]] : [], sign: true, vendors: (d.vendors || []).map(function (x) { return { id: x.id, name: x.name }; }), vendorId: ven.id };
  },
  return_note: function (p, user, k) {
    var rn = dtPdfRow_(k, p, user), d = apiReturnGet_({ id: rn.id }, user);
    return { row: rn, no: d.no, date: d.date, seller: dtPdfCo_(rn.company_id, rn.branch_id), partyId: rn.vendor_party_id, to: { label: 'To', name: d.vendor.name, address: d.vendor.addr, gstin: d.vendor.gstin },
      meta: [['Our receipt', d.grn + (d.grnDate ? ' of ' + dtPdfDate_(d.grnDate) : '')], ['Our order', d.po || ''], ['Your challan', d.challan || ''], ['Vehicle', d.vehicle || '']],
      cols: [['#', 'c'], ['Item', 'l'], ['Quantity', 'r'], ['Why', 'l']], rows: d.lines.map(function (l, i) { return [i + 1, l.item, dtPdfQty_(l.qty, l.uom), l.reason || '']; }),
      notes: [['', 'These goods did not pass our checks and are returned. Please send a credit note or replace them.']], sign: true, receivedBy: true };
  },
  debit_note: function (p, user, k) {
    var dn = dtPdfRow_(k, p, user), d = apiDebitGet_({ id: dn.id }, user), seller = dtPdfCo_(dn.company_id, dn.branch_id), intra = !d.vendor.gstin || d.vendor.gstin.slice(0, 2) === seller.stateCode;
    return { row: dn, no: d.no, date: d.date, seller: seller, partyId: dn.vendor_party_id, to: { label: 'To', name: d.vendor.name, address: d.vendor.addr, gstin: d.vendor.gstin },
      meta: [['Against your bill', d.bill + (d.billDate ? ' of ' + dtPdfDate_(d.billDate) : '')], ['Reason', dtWords_(d.kind)], ['Your credit note', d.vendorCn || '']],
      cols: [['#', 'c'], ['Item', 'l'], ['HSN/SAC', 'l'], ['Quantity', 'r'], ['Rate', 'r'], ['Taxable', 'r'], ['GST %', 'r'], ['GST', 'r']],
      rows: d.lines.map(function (l, i) { return [i + 1, l.item + (l.back ? '\nGoods returned' : ''), l.hsn, dtPdfQty_(l.qty), dtPdfN_(l.rate), dtPdfN_(l.taxable), l.gst, dtPdfN_(l.tax)]; }),
      totals: [['Taxable value', d.taxable]].concat(d.tax ? dtPdfTaxRows_(d.tax, intra) : []).concat([['Total', d.total, true]]), words: dtRupeesInWords_(d.total), notes: d.note ? [['Note', d.note]] : [], sign: true };
  },
  payment_advice: function (p, user, k) {
    var pay = dtPdfRow_(k, p, user), pt = dtPdfParty_(pay.party_id), bank = pay.bank_account_id ? Store.get('mdm.bank_account', pay.bank_account_id) : null, rows = [];
    var oi = Store.find('fin.open_item', function (x) { return x.party_id === pay.party_id && x.kind === 'payment' && x.document_no === pay.payment_no; })[0];
    if (oi) Store.find('fin.allocation', function (a) { return a.from_open_item_id === oi.id; }).forEach(function (a) {
      var b = Store.get('fin.open_item', a.to_open_item_id) || {}, sb = Store.find('purchase.supplier_bill', function (x) { return x.bill_no === b.document_no || x.vendor_bill_no === b.document_no; })[0];
      rows.push([sb && sb.vendor_bill_no ? sb.vendor_bill_no + ' (' + sb.bill_no + ')' : b.document_no || '', dtPdfDate_(sb ? sb.vendor_bill_date || b.document_date : b.document_date), dtPdfN_(b.amount), sb && dtNum_(sb.tds_amount) ? dtPdfN_(sb.tds_amount) : '', dtPdfN_(a.amount)]);
    });
    var left = oi ? Math.max(0, -dtNum_(oi.balance)) : 0;
    return { row: pay, no: pay.payment_no, date: pay.payment_date, seller: dtPdfCo_(pay.company_id, pay.branch_id), partyId: pay.party_id, to: { label: 'Paid to', name: pt.name, address: pt.address, gstin: pt.gstin },
      meta: [['Paid by', dtWords_(pay.mode)], ['Reference', pay.instrument_no || ''], ['From', bank ? bank.bank_name || '' : '']],
      cols: [['Your bill', 'l'], ['Dated', 'l'], ['Bill amount', 'r'], ['TDS', 'r'], ['Paid now', 'r']], rows: rows.length ? rows : [['On account', '', '', '', dtPdfN_(pay.amount)]],
      totals: [['Paid', pay.amount, true]].concat(left > 0.005 && rows.length ? [['Kept as an advance', left]] : []), words: dtRupeesInWords_(dtNum_(pay.amount)),
      notes: [['', 'TDS kept back is paid to the government in your PAN and shows in your Form 26AS.']], sign: false };
  },
  job_work_challan: function (p, user, k) {
    var jc = dtPdfRow_(k, p, user), d = apiJobGet_({ id: jc.id }, user), total = 0;
    var rows = d.lines.map(function (l, i) { total += dtNum_(l.value); return [i + 1, l.item + (l.output ? '\nTo come back as ' + l.output : ''), l.hsn || '', dtPdfQty_(l.sent, l.uom), dtPdfN_(l.value)]; });
    return { row: jc, title: 'Delivery challan for job work', no: d.no, date: d.date, seller: dtPdfCo_(jc.company_id, jc.branch_id), partyId: jc.job_worker_party_id, to: { label: 'Job worker', name: d.worker.name, address: d.worker.addr, gstin: d.worker.gstin },
      meta: [['Process', d.process || ''], ['Our order', d.po || ''], ['Return by', dtPdfDate_(d.due)], ['Vehicle', d.vehicle || ''], ['E-way bill', d.eway || '']],
      cols: [['#', 'c'], ['Item', 'l'], ['HSN/SAC', 'l'], ['Quantity', 'r'], ['Value', 'r']], rows: rows, totals: [['Value', dtR2_(total), true]],
      notes: [['', 'Goods sent for job work under rule 55 of the CGST Rules and section 143 of the CGST Act, not for sale. To be returned within one year (capital goods three years).']], sign: true, receivedBy: true };
  },
  transfer_challan: function (p, user, k) {
    var tr = dtPdfRow_(k, p, user), d = apiTransferGet_({ id: tr.id }, user), out = d.kind === 'to_branch', from = d.fromBranch || {}, to = d.toBranch2 || {};
    var rows = d.lines.map(function (l, i) { return [i + 1, l.item + (l.batches && l.batches.length ? '\n' + l.batches.map(function (b) { return 'Batch ' + (b.lot || b.lot_no || b.no || '') + (b.qty ? ' × ' + b.qty : ''); }).join(', ') : '') + (out ? '' : '\nTo ' + (l.to || '')), l.hsn || '', dtPdfQty_(l.qty, l.uom), dtPdfN_(l.unit), dtPdfN_(l.value)]; });
    return { row: tr, title: out ? 'Delivery challan' : 'Stock transfer note', no: d.no, date: d.date, seller: dtPdfCo_(tr.company_id, tr.branch_id),
      to: { label: out ? 'To our branch' : 'Within', name: out ? to.name || d.toBranch || '' : from.name || '', address: out ? to.address || '' : d.from + (d.to ? ' to ' + d.to : ''), gstin: out ? to.gstin || '' : '' },
      meta: [['From', d.from || ''], ['Vehicle', d.vehicle || ''], ['E-way bill', d.eway || ''], ['Reason', d.reason || '']],
      cols: [['#', 'c'], ['Item', 'l'], ['HSN/SAC', 'l'], ['Quantity', 'r'], ['Rate', 'r'], ['Value', 'r']], rows: rows, totals: [['Value', d.value, true]],
      notes: out ? [['', 'Goods moved between branches of the same company, not a sale.' + (d.crossGstin ? ' Another GSTIN: a tax invoice is needed.' : '')]] : [], sign: true, receivedBy: out };
  },
  service_job: function (p, user, k) {
    var sj = dtPdfRow_(k, p, user), j = apiJobCard_({ id: sj.id }, user).job, rows = (j.parts || []).map(function (x, i) { return [i + 1, x.item + (x.free ? '\nFree under warranty' : ''), dtPdfQty_(x.qty, x.uom), x.free ? '' : dtPdfN_(x.rate), x.free ? '' : dtPdfN_(x.amount)]; });
    var notes = [['What it is', j.thing + (j.serial ? ', serial ' + j.serial : '')], ['The fault', j.fault || '']];
    if (j.came_with) notes.push(['Came with', j.came_with]); if (j.finding) notes.push(['What we found', j.finding]); if (j.done_text) notes.push(['Work done', j.done_text]);
    notes.push(['Warranty', dtWords_(j.warranty) + (j.warrantyNote ? ': ' + j.warrantyNote : '')]);
    if (j.okBy) notes.push(['Estimate agreed by', j.okBy + (j.okOn ? ' on ' + dtPdfDate_(j.okOn) : '')]);
    if (j.gotBy) notes.push(['Handed over to', j.gotBy]);
    return { row: sj, no: j.no, date: j.receivedOn, seller: dtPdfCo_(sj.company_id, sj.branch_id), partyId: j.partyId, to: { label: 'Customer', name: j.party, address: j.address || '', extra: j.phone || '' },
      meta: [['Kind', dtWords_(j.kind)], ['Promised by', j.promised ? dtPdfDate_(j.promised) : ''], ['Visit', j.visit ? dtPdfDate_(j.visit) + (j.visitTime ? ' ' + j.visitTime : '') : ''], ['Status', dtWords_(j.status)]],
      notes: notes, cols: rows.length ? [['#', 'c'], ['Part or work', 'l'], ['Quantity', 'r'], ['Rate', 'r'], ['Amount', 'r']] : null, rows: rows,
      totals: (j.estimate ? [['Estimate', j.estimate]] : []).concat(rows.length ? [['Charged parts and work, before tax', j.total, true]] : []), notesFirst: true, sign: true, receivedBy: true };
  }
};
function dtPdfOrder_(p, user, k, proforma) {
  var so = dtPdfRow_(k, p, user), o = apiOrderGet_({ id: so.id }, user).order, seller = dtPdfCo_(so.company_id, so.branch_id), cust = dtPdfParty_(so.customer_party_id);
  var ship = so.shipping_address_id ? Store.get('mdm.party_address', so.shipping_address_id) : null, pos = ship && ship.state_code ? String(ship.state_code) : String(cust.stateCode || ''), intra = !pos || pos === seller.stateCode;
  var term = so.payment_term_id ? (Store.get('mdm.payment_term', so.payment_term_id) || {}).name : '', notes = [];
  if (o.currency) notes.push(['Currency', o.currency + ' ' + dtPdfN_(o.fxTotal) + ' at ' + o.fxRate + ' a ' + o.currency]);
  var terms = dtPdfSet_(user, 'pdf.terms_sales'); if (terms) notes.push(['Terms', terms]);
  if (proforma) notes.push(['', 'This is a proforma invoice, not a tax invoice. The tax invoice is made when the goods are sent.']);
  return { row: so, title: proforma ? 'Proforma invoice' : 'Order confirmation', no: o.no, date: o.date, seller: seller, partyId: so.customer_party_id,
    to: { label: proforma ? 'Bill to' : 'Customer', name: cust.name, address: cust.address, gstin: cust.gstin }, ship: ship ? { label: 'Ship to', address: dtPdfAddrText_(ship) } : null,
    meta: [['Your order', o.po ? o.po + (so.customer_po_date ? ' of ' + dtPdfDate_(so.customer_po_date) : '') : ''], ['Payment', term || ''], ['Prices', o.taxInclusive ? 'Tax included' : 'Before tax']],
    cols: [['#', 'c'], ['Item', 'l'], ['HSN/SAC', 'l'], ['Quantity', 'r'], ['List', 'r'], ['Discount %', 'r'], ['Rate', 'r'], ['GST %', 'r'], ['Amount', 'r']],
    rows: o.lines.map(function (l, i) { var it = dtPdfItem_(l.item_id); return [i + 1, l.item + (l.promised_date ? '\nBy ' + dtPdfDate_(l.promised_date) : ''), it.hsn_sac || '', dtPdfQty_(l.qty, l.uom), dtPdfN_(l.list_rate), l.manual_discount_pct ? String(l.manual_discount_pct) : '', dtPdfN_(l.net_rate), l.gst, dtPdfN_(l.line_amount)]; }),
    totals: [['Taxable value', o.taxable]].concat(dtPdfTaxRows_(o.tax, intra)).concat([['Total', o.total, true]]), words: dtRupeesInWords_(o.total), notes: notes, bank: dtPdfBank_(user), sign: true };
}

/* ---------------------------------------------------------------- drawing */
function dtPdfHtml_(m) {
  var e = dtHtmlEsc_, c = /^#[0-9A-Fa-f]{6}$/.test(m.seller.colour) ? m.seller.colour : '#0B5C6B', br = function (s) { return e(s).replace(/\n/g, '<br>'); };
  var table = function (cols, rows, cls) {
    return '<table class="' + (cls || 'l') + '"><thead><tr>' + cols.map(function (x) { return '<th class="' + (x[1] || 'l') + '">' + e(x[0]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (v, i) { return '<td class="' + ((cols[i] || [])[1] || 'l') + '">' + br(v === undefined || v === null ? '' : v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  };
  var s = m.seller, meta = (m.meta || []).filter(function (x) { return x[1] !== '' && x[1] !== undefined && x[1] !== null; });
  var page = function (copy) {
    var h = '<div class="page">' +
      '<table class="hd"><tr>' + (s.logo ? '<td class="lg"><img src="' + s.logo + '" style="max-height:60px;max-width:150px"></td>' : '') + '<td class="co"><div class="cn">' + e(s.name) + '</div>' +
      (s.legal && s.legal !== s.name ? '<div>' + e(s.legal) + '</div>' : '') + '<div>' + e(s.address) + (s.state ? ', ' + e(s.state) : '') + '</div>' +
      '<div>' + [s.gstin ? 'GSTIN ' + e(s.gstin) : '', s.phone ? 'Phone ' + e(s.phone) : '', s.email ? e(s.email) : ''].filter(Boolean).join(' · ') + '</div></td>' +
      '<td class="tt"><div class="ti">' + e(m.title.toUpperCase()) + '</div>' + (copy ? '<div class="cp">' + e(copy) + '</div>' : '') +
      (m.no ? '<div><b>No.</b> ' + e(m.no) + '</div>' : '') + (m.date ? '<div><b>Date</b> ' + e(dtPdfDate_(m.date)) + '</div>' : '') + '</td></tr></table>' +
      (m.mark ? '<div class="mk">' + e(m.mark) + '</div>' : '');
    h += '<table class="pt"><tr><td><div class="lb">' + e(m.to.label || 'To') + '</div><b>' + e(m.to.name) + '</b>' + (m.to.trade ? '<br>Trading as ' + e(m.to.trade) : '') + '<br>' + br(m.to.address || '') + (m.to.gstin ? '<br>GSTIN ' + e(m.to.gstin) : '') + (m.to.extra ? '<br>' + e(m.to.extra) : '') + '</td>' +
      (m.ship ? '<td><div class="lb">' + e(m.ship.label) + '</div>' + br(m.ship.address || '') + '</td>' : '') +
      (meta.length ? '<td><table class="mt">' + meta.map(function (x) { return '<tr><td class="ml">' + e(x[0]) + '</td><td>' + br(x[1]) + '</td></tr>'; }).join('') + '</table></td>' : '') + '</tr></table>';
    if (m.intro) h += '<p>' + br(m.intro) + '</p>';
    var notes = (m.notes || []).length ? '<table class="nt">' + m.notes.map(function (n) { return '<tr>' + (n[0] ? '<td class="ml">' + e(n[0]) + '</td><td>' : '<td colspan="2">') + br(n[1]) + '</td></tr>'; }).join('') + '</table>' : '';
    if (m.notesFirst) h += notes;
    if (m.cols && m.rows && m.rows.length) h += table(m.cols, m.rows);
    if (m.tax && m.tax.rows.length) h += '<div class="sp"></div>' + table(m.tax.cols, m.tax.rows, 'l tx');
    if ((m.totals || []).length) h += '<table class="tot">' + m.totals.map(function (t) { return '<tr' + (t[2] ? ' class="big"' : '') + '><td>' + e(t[0]) + '</td><td class="r">' + dtPdfN_(t[1]) + '</td></tr>'; }).join('') + '</table>';
    if (m.words) h += '<div class="wd">' + e(m.words) + '</div>';
    if (m.unpaid) h += '<div class="sp"></div>' + table(m.unpaid.cols, m.unpaid.rows);
    if (!m.notesFirst) h += notes;
    if (m.bank) h += '<div class="bk"><b>Pay to</b> ' + e(m.bank.bank) + (m.bank.branch ? ', ' + e(m.bank.branch) : '') + (m.bank.no ? ' · Account ' + e(m.bank.no) : '') + (m.bank.ifsc ? ' · IFSC ' + e(m.bank.ifsc) : '') + (m.bank.upi ? ' · UPI ' + e(m.bank.upi) : '') + '</div>';
    h += '<table class="sg"><tr><td>' + (m.receivedBy ? 'Received by (name, signature and date)' : '') + '</td><td class="r">' + (m.sign ? 'For ' + e(s.legal || s.name) + '<br><br><br>Authorised signatory' : '') + '</td></tr></table>';
    h += '<div class="ft">' + (m.footer ? e(m.footer) + ' · ' : '') + 'This document was made by computer.</div></div>';
    return h;
  };
  var css = '@page{size:A4;margin:12mm 11mm}body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#1d2733;margin:0}' +
    '.page{page-break-after:always}.page:last-child{page-break-after:auto}table{border-collapse:collapse;width:100%;font-size:11px}' +
    '.hd td{vertical-align:top;padding:0 0 8px}.hd{border-bottom:3px solid ' + c + ';margin-bottom:8px}.lg{width:155px}.cn{font-size:18px;font-weight:bold;color:' + c + '}.tt{text-align:right;width:260px}.ti{font-size:16px;white-space:nowrap;font-weight:bold;color:' + c + ';letter-spacing:.5px}.cp{font-size:9px;color:#555;margin-bottom:4px}' +
    '.mk{border:2px solid #b42318;color:#b42318;font-weight:bold;text-align:center;padding:4px;margin:6px 0;font-size:12px}' +
    '.pt td{vertical-align:top;border:1px solid #c9d1d9;padding:6px;width:33%}.lb{font-size:8.5px;text-transform:uppercase;color:#56606b;margin-bottom:2px;letter-spacing:.4px}' +
    '.mt td{border:0;padding:1px 4px 1px 0;width:auto}.ml{color:#56606b;white-space:nowrap;padding-right:8px;vertical-align:top}' +
    '.l{margin-top:8px}.l th{background:' + c + ';color:#fff;font-weight:bold;padding:4px 5px;border:1px solid ' + c + '}.l td{border:1px solid #c9d1d9;padding:4px 5px;vertical-align:top}.tx th{background:#eef2f5;color:#1d2733;border-color:#c9d1d9}' +
    '.r{text-align:right}.c{text-align:center}th.l,td.l{text-align:left}.sp{height:4px}' +
    '.tot{width:45%;margin:6px 0 0 55%}.tot td{padding:3px 5px;border-bottom:1px solid #e3e8ec}.tot .big td{font-weight:bold;font-size:12px;border-top:2px solid ' + c + ';border-bottom:2px solid ' + c + '}' +
    '.wd{margin-top:6px;font-weight:bold}.nt{margin-top:10px}.nt td{padding:3px 0;vertical-align:top}.nt .ml{width:130px}.bk{margin-top:8px;padding:6px;background:#f3f6f8;border-left:3px solid ' + c + '}' +
    '.sg{margin-top:26px}.sg td{vertical-align:bottom;width:50%}.ft{margin-top:14px;border-top:1px solid #c9d1d9;padding-top:4px;font-size:8.5px;color:#6a737d;text-align:center}';
  return '<!doctype html><html><head><meta charset="utf-8"><style>' + css + '</style></head><body>' + (m.copies || ['']).map(page).join('') + '</body></html>';
}
function dtPdfBlob_(m) { var b = Utilities.newBlob(dtPdfHtml_(m), 'text/html', m.file.replace(/\.pdf$/, '.html')).getAs('application/pdf'); b.setName(m.file); return b; }

/* ---------------------------------------------------------------- actions */
/** Drop 17.4: which contact people a document goes to first, by their purpose. */
var PDF_PURPOSE_ = { tax_invoice: 'accounts', credit_note: 'accounts', receipt: 'accounts', refund_voucher: 'accounts', statement: 'accounts', payment_advice: 'accounts', debit_note: 'accounts',
  purchase_order: 'purchase', rfq: 'purchase', return_note: 'purchase', job_work_challan: 'purchase',
  quotation: 'sales', sales_order: 'sales', proforma: 'sales', delivery_challan: 'dispatch', transfer_challan: 'dispatch' };
/**
 * The e-mail addresses of a party: main first, then the others, then its contact people's (with their purpose and designation).
 * pick: ticked in advance: the contact people whose purpose fits the document (kind), else the party's main address.
 */
function dtPdfEmails_(partyId, kind) {
  if (!partyId) return [];
  var contacts = {}; Store.find('mdm.party_contact', function (c) { return c.party_id === partyId; }).forEach(function (c) { contacts[c.id] = c; });
  var pts = Store.find('mdm.party_contact_point', function (x) { return x.party_id === partyId && x.channel === 'email' && x.value; });
  pts.sort(function (a, b) { return (a.party_contact_id ? 1 : 0) - (b.party_contact_id ? 1 : 0) || (dtBool_(b.is_primary) ? 1 : 0) - (dtBool_(a.is_primary) ? 1 : 0); });
  var seen = {}, out = [];
  pts.forEach(function (x) {
    var em = String(x.value).trim().toLowerCase(); if (seen[em]) return; seen[em] = 1;
    var c = x.party_contact_id ? contacts[x.party_contact_id] : null;
    if (x.party_contact_id && !c) return;   // a contact person removed
    out.push({ email: em, who: c ? [c.name, c.designation].filter(Boolean).join(', ') : '', purpose: c ? c.purpose || 'general' : '', main: !x.party_contact_id && dtBool_(x.is_primary) });
  });
  if (out.length && !out.some(function (x) { return x.main; })) out[0].main = true;
  var want = PDF_PURPOSE_[kind], fit = want ? out.filter(function (x) { return x.purpose === want; }) : [];
  out.forEach(function (x) { x.pick = fit.length ? fit.indexOf(x) >= 0 : x.main; });
  return out;
}
function dtPdfSent_(kind, id) {
  if (!Config.has('wf.outgoing_document')) return [];
  var users = {}; Store.all('mdm.user').forEach(function (u) { users[u.id] = u.display_name; });
  var src = PDF_KINDS_[kind] ? PDF_KINDS_[kind].t : '';
  return Store.find('wf.outgoing_document', function (x) { return x.source_id === id && x.source_table === src; })
    .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); })
    .map(function (x) { return { kind: x.kind, how: x.how, to: x.sent_to || '', at: x.created_at, by: users[x.created_by] || '', no: x.document_no || '', file: !!x.drive_file, id: x.id }; });
}
/** pdf.info {kind, id, …}: what the pop-up needs, without making the file. */
function apiPdfInfo_(p, user) {
  var k = dtPdfKind_(p.kind, user), row = p.kind === 'statement' ? Store.get('mdm.party', p.partyId || p.id) : dtPdfRow_(k, p, user);
  if (!row) throw new DtError('not_found', 'Not found');
  var partyId = p.kind === 'statement' ? row.id : p.kind === 'rfq' ? (p.vendorId || '') : dtPdfCol_(k, 'party', row) || '';
  var out = { kind: p.kind, title: k.title, no: dtPdfCol_(k, 'no', row) || '', party: partyId ? dtPdfParty_(partyId).name : '', emails: dtPdfEmails_(partyId, p.kind),
    whatsapp: partyId ? dtPartyContacts_(partyId).whatsapp : '', stop: k.sendable(row), canSend: user.can('wf.outgoing_document.create'), sent: dtPdfSent_(p.kind, p.kind === 'statement' ? row.id : row.id),
    mailLeft: typeof MailApp !== 'undefined' ? MailApp.getRemainingDailyQuota() : 0 };
  if (p.kind === 'rfq') { var d = apiRfqGet_({ id: row.id }, user); out.vendors = (d.vendors || []).map(function (x) { return { id: x.id, name: x.name, email: x.email || '' }; }); if (!p.vendorId && out.vendors[0]) { out.vendorId = out.vendors[0].id; out.emails = dtPdfEmails_(out.vendorId, 'rfq'); out.party = out.vendors[0].name; out.whatsapp = dtPartyContacts_(out.vendorId).whatsapp; } else out.vendorId = p.vendorId; }
  if (p.kind === 'sales_order' || p.kind === 'proforma') out.variants = ['sales_order', 'proforma'];
  return out;
}
/** pdf.get: the PDF file as a data URL. */
function apiPdfGet_(p, user) {
  var m = dtPdfModel_(p, user), stop = m.row && PDF_KINDS_[p.kind].sendable(m.row);
  if (stop && p.kind !== 'statement') { m.mark = 'NOT FINAL: ' + stop; }
  var b = dtPdfBlob_(m);
  return { name: m.file, dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(b.getBytes()) };
}
/** The Drive folder documents › sent › YYYY-MM for copies of what went out. */
function dtPdfFolder_() {
  var root = dtDocsRoot_(), it = root.getFoldersByName('sent'), f = it.hasNext() ? it.next() : root.createFolder('sent'), ym = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM'), it2 = f.getFoldersByName(ym);
  return it2.hasNext() ? it2.next() : f.createFolder(ym);
}
var PDF_EMAIL_RX_ = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
/** pdf.send {kind, id, vendorId, partyId, side, from, to, emails: [...], message}: e-mails the PDF, keeps a copy, records it. */
function apiPdfSend_(p, user) {
  var k = dtPdfKind_(p.kind, user), m = dtPdfModel_(p, user), stop = p.kind === 'statement' ? '' : k.sendable(m.row);
  if (stop) throw new DtError('invalid', stop);
  var emails = [].concat(p.emails || []).map(function (x) { return String(x || '').trim().toLowerCase(); }).filter(Boolean), errs = [];
  emails = emails.filter(function (x, i) { return emails.indexOf(x) === i; });
  if (!emails.length) errs.push({ field: 'emails', message: 'Tick or type an e-mail address' });
  else if (emails.some(function (x) { return !PDF_EMAIL_RX_.test(x); })) errs.push({ field: 'emails', message: 'Check the e-mail addresses' });
  else if (emails.length > 5) errs.push({ field: 'emails', message: 'At most 5 addresses' });
  var msg = String(p.message || '').trim(); if (msg.length > 2000) errs.push({ field: 'message', message: 'At most 2,000 letters' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (typeof MailApp === 'undefined') throw new DtError('setup', 'E-mail is not available here');
  if (MailApp.getRemainingDailyQuota() <= 20) throw new DtError('invalid', 'Today\'s e-mails are nearly used up: send it tomorrow or by WhatsApp');
  var blob = dtPdfBlob_(m), s = m.seller, subject = m.title + (m.no ? ' ' + m.no : '') + ' · ' + s.name, file = null, row = null;
  try { file = dtPdfFolder_().createFile(blob.copyBlob ? blob.copyBlob() : blob); file.setName(m.file); } catch (e) { file = null; }
  var body = '<p>Dear ' + dtHtmlEsc_(m.to.extra && p.kind === 'quotation' ? m.to.extra : m.to.name) + ',</p>' + (msg ? '<p>' + dtHtmlEsc_(msg).replace(/\n/g, '<br>') + '</p>' : '<p>Please find attached our ' + dtHtmlEsc_(m.title.toLowerCase()) + (m.no ? ' ' + dtHtmlEsc_(m.no) : '') + '.</p>') + '<p>Regards,<br>' + (user.isDigiTrans ? '' : dtHtmlEsc_(user.name || '') + '<br>') + dtHtmlEsc_(s.legal || s.name) + '</p>';
  try {
    Tx.run('pdf_send', user, function (tx) {
      row = tx.insert('wf.outgoing_document', { kind: p.kind, source_table: k.t, source_id: m.row.id, document_no: m.no || '', party_id: m.partyId || '', how: 'email', sent_to: emails.join(', '), subject: subject,
        drive_file: file ? file.getId() : '', file_name: m.file, source_version: dtNum_(m.row.version) });
      dtPdfAfter_(tx, user, p.kind, m.row, 'email');
      // the e-mail goes last, so a refused save sends nothing
      MailApp.sendEmail({ to: emails.join(','), subject: subject, htmlBody: body, name: s.name || 'DigiTrans', replyTo: s.email || undefined, attachments: [blob] });
    });
  } catch (e) { if (file) { try { file.setTrashed(true); } catch (e2) { /* gone */ } } throw e; }
  return { sent: emails, history: dtPdfSent_(p.kind, m.row.id), name: m.file };
}
/** pdf.mark {kind, id, how: whatsapp | by_hand | printed, vendorId}: records that it was given another way. */
function apiPdfMark_(p, user) {
  var k = dtPdfKind_(p.kind, user);
  if (PDF_HOW_.indexOf(p.how) < 0) throw new DtError('invalid', 'invalid', [{ field: 'how', message: 'How was it given?' }]);
  var r = p.kind === 'statement' ? Store.get('mdm.party', p.partyId || p.id) : dtPdfRow_(k, p, user); if (!r) throw new DtError('not_found', 'Not found');
  var stop = p.kind === 'statement' ? '' : k.sendable(r); if (stop) throw new DtError('invalid', stop);
  var party = p.kind === 'statement' ? r.id : p.kind === 'rfq' ? (p.vendorId || '') : dtPdfCol_(k, 'party', r) || '';
  Tx.run('pdf_mark', user, function (tx) {
    tx.insert('wf.outgoing_document', { kind: p.kind, source_table: k.t, source_id: r.id, document_no: dtPdfCol_(k, 'no', r) || '', party_id: party, how: p.how, sent_to: String(p.to || '').slice(0, 200), subject: '', drive_file: '', file_name: '', source_version: dtNum_(r.version) });
    dtPdfAfter_(tx, user, p.kind, r, p.how);
  });
  return { history: dtPdfSent_(p.kind, r.id) };
}
/** What going out means for the document itself: a quotation becomes sent, a purchase order dispatched. */
function dtPdfAfter_(tx, user, kind, r, how) {
  if (kind === 'quotation' && r.status === 'approved') {
    tx.update('sales.quotation', r.id, { status: 'quote_sent', sent_on: dtDay_(), sent_how: how === 'email' ? 'email' : how === 'whatsapp' ? 'whatsapp' : 'print' });
    tx.log('sales.quotation', r.id, 'dispatch', dtQuoteNo_(r) + ' · ' + how);
    var l = r.lead_id ? Store.get('sales.lead', r.lead_id) : null;
    if (l && ['new', 'contacted', 'qualified'].indexOf(l.stage) >= 0) dtCrmSetStage_(tx, user, l, 'quoted');
  }
  if (kind === 'purchase_order' && !r.sent_at) {
    tx.update('purchase.purchase_order', r.id, { sent_at: new Date(), sent_method: how === 'email' ? 'email' : how === 'whatsapp' ? 'whatsapp' : 'hand' });
    tx.log('purchase.purchase_order', r.id, 'dispatch', how);
  }
}
/** pdf.list {kind, q}: recent documents the person may send (the Send documents screen). */
function apiPdfList_(p, user) {
  var q = String(p.q || '').trim().toLowerCase(), rows = [], kinds = [];
  Object.keys(PDF_KINDS_).forEach(function (kind) {
    var k = PDF_KINDS_[kind]; if (k.hide || !Config.has(k.t) || ![].concat(k.right).some(function (r) { return user.can(r); })) return;
    kinds.push(kind); if (p.kind && p.kind !== kind) return;
    var names = {};
    Store.find(k.t, function (r) { return !r.deleted_at && r.status !== 'draft'; }).forEach(function (r) {
      var party = dtPdfCol_(k, 'party', r), no = dtPdfCol_(k, 'no', r) || '', name = party ? (names[party] = names[party] || dtPdfParty_(party).name) : '';
      if (kind === 'rfq') name = String((r.vendor_party_ids || '')).split(/[,\[\]"]+/).filter(Boolean).length + ' vendors';
      if (kind === 'transfer_challan' && r.kind !== 'to_branch') return;
      if (q && (no + ' ' + name).toLowerCase().indexOf(q) < 0) return;
      rows.push({ kind: kind, id: r.id, no: no, date: dtPdfCol_(k, 'date', r) || r.created_at, _at: r.created_at, party: name, total: k.total ? dtNum_(dtPdfCol_(k, 'total', r)) : null, status: r.status || '', stop: k.sendable(r) });
    });
  });
  rows.sort(function (a, b) { return (dtDay_(b.date) - dtDay_(a.date)) || (new Date(b._at) - new Date(a._at)); });
  var sent = {}; if (Config.has('wf.outgoing_document')) Store.all('wf.outgoing_document').forEach(function (x) { sent[x.source_id] = (sent[x.source_id] || 0) + 1; });
  return { kinds: kinds, rows: rows.slice(0, 80).map(function (r) { r.sent = sent[r.id] || 0; delete r._at; return r; }) };
}
function dtPdfTile_(user) {
  if (!user.can('wf.outgoing_document.create')) return false;
  return Object.keys(PDF_KINDS_).some(function (kind) { var k = PDF_KINDS_[kind]; return !k.hide && [].concat(k.right).some(function (r) { return user.can(r); }); });
}
