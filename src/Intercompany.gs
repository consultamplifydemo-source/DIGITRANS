/**
 * Drop 8.6.3: trading between group companies kept in this DigiTrans (design work/drop86/design.md).
 * A group company is linked on Group companies: the company in this DigiTrans (company_ref_id) and the party it trades as here.
 * - Its approved purchase order to us shows here under Orders from group companies; the sales order made from it keeps ic_po_id.
 * - Our bill to it makes a bill from a group company (purchase.ic_bill) in its books. It always waits for its Accounts (decision 3):
 *   posting runs the usual three-way match against its order and the goods its store accepted, so each side approves and posts
 *   in its own books.
 * - Group balances set our books against theirs (bills between us, with what explains a difference) and record settling what
 *   staff transfers left owed (Due to / Due from group companies).
 */
var IC_ACTIONS = {
  'ic.orders': { p: 'sales.sales_order.create', fn: function (p, u) { return apiIcOrders_(p, u); } },
  'ic.makeOrder': { p: 'sales.sales_order.create', fn: function (p, u) { return apiIcMakeOrder_(p, u); } },
  'ic.bills': { p: 'purchase.ic_bill.view', fn: function (p, u) { return apiIcBills_(p, u); } },
  'ic.post': { p: 'purchase.ic_bill.edit', fn: function (p, u) { return apiIcPost_(p, u); } },
  'ic.decline': { p: 'purchase.ic_bill.edit', fn: function (p, u) { return apiIcDecline_(p, u); } },
  'ic.balances': { p: 'fin.ic_settlement.view', fn: function (p, u) { return apiIcBalances_(p, u); } },
  'ic.settle': { p: 'fin.ic_settlement.create', fn: function (p, u) { return apiIcSettle_(p, u); } },
  'ic.notes': { any: ['purchase.debit_note.create', 'sales.credit_note.create', 'purchase.debit_note.view', 'sales.credit_note.view'], fn: function (p, u) { return apiIcNotes_(p, u); } },
  'ic.noteTake': { any: ['purchase.debit_note.create', 'sales.credit_note.create'], fn: function (p, u) { return apiIcNoteTake_(p, u); } },
  'ic.noteDecline': { any: ['purchase.debit_note.create', 'sales.credit_note.create', 'fin.receipt.create', 'fin.payment.create'], fn: function (p, u) { return apiIcNoteDecline_(p, u); } },
  'ic.payments': { any: ['fin.receipt.create', 'fin.receipt.view'], fn: function (p, u) { return apiIcPayments_(p, u); } },
  'ic.payTake': { p: 'fin.receipt.create', fn: function (p, u) { return apiIcPayTake_(p, u); } },
  'ic.payMatch': { p: 'fin.receipt.create', fn: function (p, u) { return apiIcPayMatch_(p, u); } },
  'ic.refundTake': { p: 'fin.payment.create', fn: function (p, u) { return apiIcRefundTake_(p, u); } }   // Drop 19.69
};
/** Set while a bill from a group company is being posted, so the supplier bill save marks it posted in the same save. */
var DT_IC_POSTING_ = null;

/* ---------------------------------------------------------------- links */
function dtIcAcross_(fn) { return Store.acrossCompanies(fn); }
function dtIcCo_(id) { return dtIcAcross_(function () { return Store.get('mdm.company', id); }) || {}; }
/** The group companies a company has linked: other company id → {entityId, name, partyId}. */
function dtIcLinks_(companyId) {
  var out = {};
  dtIcAcross_(function () { return Store.find('mdm.group_entity', function (g) { return g.company_id === companyId && g.company_ref_id && g.status === 'active'; }); })
    .forEach(function (g) { if (g.company_ref_id !== companyId && !out[g.company_ref_id]) out[g.company_ref_id] = { entityId: g.id, name: g.name, partyId: g.party_id || '' }; });
  return out;
}
/** The party that stands for another group company in a company's books ('' when not linked). */
function dtIcPartyFor_(companyId, otherId) { var l = dtIcLinks_(companyId)[otherId]; return l ? l.partyId : ''; }
/** The group company a party of a company stands for ('' when it is an outside party). */
function dtIcCompanyOfParty_(companyId, partyId) {
  if (!partyId) return '';
  var l = dtIcLinks_(companyId), k;
  for (k in l) if (l[k].partyId === partyId) return k;
  return '';
}
function dtIcItemsOf_(companyId) { return dtIcAcross_(function () { return Store.find('mdm.item', function (i) { return i.company_id === companyId && !i.deleted_at; }); }); }
/** Our item for one of theirs: the same barcode, else the same name, else the same code (each company keeps its own item list). */
function dtIcItemMatch_(their, ours) {
  var norm = function (s) { return String(s || '').trim().toLowerCase(); };
  var act = ours.filter(function (i) { return i.status !== 'inactive'; });
  var by = function (k) { var v = norm(their[k]); return v ? act.filter(function (i) { return norm(i[k]) === v; })[0] : null; };
  var bc = dtItemBarcodes_(their).map(norm), byBc = bc.length ? act.filter(function (i) { return dtItemBarcodes_(i).some(function (c) { return bc.indexOf(norm(c)) >= 0; }); })[0] : null;   // Drop 19.14
  return byBc || by('name') || by('code') || null;
}
function dtIcNotLinked_(otherName) { return (otherName ? otherName + ': n' : 'N') + 'ot linked. On Group companies, pick it as the company in this DigiTrans and the party it trades as.'; }

/* ---------------------------------------------------------------- orders from group companies (the seller) */
/** ic.orders: approved purchase orders of group companies to us, with the sales order made from each. */
function apiIcOrders_(p, user) {
  var me = user.companyId, mine = dtIcLinks_(me), taken = {}, out = [];
  Store.find('sales.sales_order', function (o) { return o.company_id === me && o.ic_po_id && o.status !== 'cancelled'; }).forEach(function (o) { taken[o.ic_po_id] = o; });
  Store.all('mdm.company').forEach(function (c) {
    if (c.id === me || c.deleted_at) return;
    var vp = dtIcPartyFor_(c.id, me); if (!vp) return;
    var items = {}; dtIcItemsOf_(c.id).forEach(function (i) { items[i.id] = i; });
    dtIcAcross_(function () { return Store.find('purchase.purchase_order', function (o) { return o.company_id === c.id && o.vendor_party_id === vp && ['approved', 'part_received'].indexOf(o.status) >= 0; }); }).forEach(function (o) {
      var so = taken[o.id];
      out.push({ id: o.id, no: o.po_no, date: o.po_date, company: dtCoName_(c), companyId: c.id, total: dtNum_(o.total_value), linked: !!(mine[c.id] && mine[c.id].partyId),
        order: so ? { id: so.id, no: so.so_no, status: so.status } : null,
        lines: dtIcAcross_(function () { return dtPoLines_(o.id); }).map(function (l) { return { item: (items[l.item_id] || {}).name || '', qty: dtNum_(l.qty), uom: l.uom_code }; }) });
    });
  });
  return { rows: out.sort(function (a, b) { return (a.order ? 1 : 0) - (b.order ? 1 : 0) || String(b.date).localeCompare(String(a.date)); }) };
}
/** The customer that stands for another group company here. */
function dtIcCustomerFor_(user, otherId) {
  var party = dtIcPartyFor_(user.companyId, otherId), name = dtCoName_(dtIcCo_(otherId));
  if (!party) throw new DtError('invalid', dtIcNotLinked_(name));
  var cust = dtCustomerByParty_(party);
  if (!cust || cust.status !== 'active') throw new DtError('invalid', dtParty_(party).name + ' is not an active customer here: give the party the customer role under Parties');
  return cust;
}
/** Checked when a sales order is first saved with icPoId: an order to us from that group company, not already met by another sales order. */
function dtIcPoCheck_(poId, user, cust) {
  var o = dtIcAcross_(function () { return Store.get('purchase.purchase_order', poId); });
  if (!o || o.company_id === user.companyId || dtIcPartyFor_(o.company_id, user.companyId) !== o.vendor_party_id) throw new DtError('invalid', 'invalid', [{ field: 'icPoId', message: 'Not an order to us from a group company' }]);
  if (dtIcPartyFor_(user.companyId, o.company_id) !== cust.party_id) throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: 'The customer must be the group company that placed the order' }]);
  if (Store.find('sales.sales_order', function (s) { return s.ic_po_id === poId && s.status !== 'cancelled'; }).length) throw new DtError('invalid', 'invalid', [{ field: 'icPoId', message: 'A sales order is already made from that order' }]);
  return o.id;
}
/** ic.makeOrder: a draft sales order from a group company's purchase order: our items (same barcode, name or code), its quantities in our stock unit, its rates before tax. */
function apiIcMakeOrder_(p, user) {
  var o = dtIcAcross_(function () { return Store.get('purchase.purchase_order', p.poId); });
  if (!o) throw new DtError('not_found', 'Not found');
  if (o.company_id === user.companyId || dtIcPartyFor_(o.company_id, user.companyId) !== o.vendor_party_id) throw new DtError('invalid', 'This order is not to us');
  if (['approved', 'part_received'].indexOf(o.status) < 0) throw new DtError('invalid', 'That order is ' + String(o.status).replace(/_/g, ' '));
  var cust = dtIcCustomerFor_(user, o.company_id), ours = dtIcItemsOf_(user.companyId), theirs = {}, errs = [];
  dtIcItemsOf_(o.company_id).forEach(function (i) { theirs[i.id] = i; });
  var lines = dtIcAcross_(function () { return dtPoLines_(o.id); }).map(function (l, i) {
    var their = theirs[l.item_id] || {}, it = dtIcItemMatch_(their, ours);
    if (!it) { errs.push({ field: 'line' + i, message: (their.name || 'An item') + ': we have no item with the same name, code or barcode' }); return null; }
    var f = dtLineF_(l);
    return { item_id: it.id, qty: dtR4_(dtNum_(l.qty) * f), uom: it.base_uom, price: dtR4_(dtNum_(l.net_rate) / f) };
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  return apiOrderSave_({ customerId: cust.id, customer_po_no: o.po_no, icPoId: o.id, lines: lines }, user);
}
/** For the order screen: the group company's order a sales order meets. */
function dtIcOrderInfo_(so) {
  if (!so || !so.ic_po_id) return null;
  var o = dtIcAcross_(function () { return Store.get('purchase.purchase_order', so.ic_po_id); }) || {};
  return { poNo: o.po_no || '', company: dtCoName_(dtIcCo_(o.company_id)) };
}

/* ---------------------------------------------------------------- our bill becomes a bill in their books */
/** Called in the save that posts our bill: when the customer is a group company here, its books get a bill waiting for its Accounts. */
function dtIcBillOut_(tx, user, inv, calc) {
  var other = dtIcCompanyOfParty_(user.companyId, inv.customer_party_id); if (!other) return null;
  var o = Store.get('sales.sales_order', inv.sales_order_id) || {}, br = Store.get('mdm.branch', inv.branch_id) || {};
  var vp = dtIcPartyFor_(other, user.companyId), theirs = dtIcItemsOf_(other), probs = [];
  if (!vp) probs.push('No party stands for ' + user.companyName + ' here: link it on Group companies');
  var lines = calc.map(function (c) {
    var f = dtLineF_(c.l), q = dtR4_(c.q * f), it = dtIcItemMatch_(c.it, theirs);
    if (!it) probs.push(c.it.name + ': no item here with the same name, code or barcode');
    return { item_id: it ? it.id : '', name: c.it.name, qty: q, uom: c.it.base_uom, rate: dtR4_(c.taxable / q), taxable: c.taxable, tax_code_id: c.tc.id, gst: dtNum_(c.tc.gst_rate),
      cgst: c.g.cgst, sgst: c.g.sgst, igst: c.g.igst, cess: c.g.cess };
  });
  var head = dtIcAcross_(function () { return Store.find('mdm.branch', function (b) { return b.company_id === other && !b.deleted_at; }); })
    .sort(function (a, b) { return (a.branch_type === 'head_office' ? 0 : 1) - (b.branch_type === 'head_office' ? 0 : 1); })[0] || {};
  var row, was = Store._co;
  Store.scope(other);   // its order and its party are checked in its own books
  try {
    row = tx.insert('purchase.ic_bill', { company_id: other, branch_id: head.id || '', from_company_id: user.companyId, invoice_id: inv.id, invoice_no: inv.invoice_no, invoice_date: inv.invoice_date,
      vendor_party_id: vp, purchase_order_id: o.ic_po_id || '', seller_gstin: br.gstin || '', lines: JSON.stringify(lines),
      taxable_value: dtNum_(inv.taxable_value), tax_total: dtNum_(inv.tax_total), total_value: dtNum_(inv.grand_total), problem: probs.join('; '), status: 'waiting' });
  } finally { Store.scope(was); }
  dtTrNotifyIn_(tx, other, 'purchase.ic_bill.edit', 'Bill ' + inv.invoice_no + ' from ' + user.companyName + ' for ₹' + dtNum_(inv.grand_total).toLocaleString('en-IN') + ': check and post it under Supplier bills › Bills from group companies', 'pbills');
  return row;
}
/** For our bill's screen: what became of it in the group company's books. */
function dtIcInvoiceInfo_(inv) {
  var b = dtIcAcross_(function () { return Store.find('purchase.ic_bill', function (x) { return x.invoice_id === inv.id; })[0]; });
  if (!b) return null;
  var sb = b.supplier_bill_id ? dtIcAcross_(function () { return Store.get('purchase.supplier_bill', b.supplier_bill_id); }) : null;
  return { company: dtCoName_(dtIcCo_(b.company_id)), status: b.status, billNo: sb ? sb.bill_no : '', billStatus: sb ? sb.status : '', reason: b.decline_reason || '', problem: b.problem || '' };
}

/* ---------------------------------------------------------------- bills from group companies (the buyer) */
function dtIcBillView_(b, user) {
  var items = dtItemsById_(), names = dtNames_(), lines = dtPayJson_(b.lines, []);
  var po = b.purchase_order_id ? Store.get('purchase.purchase_order', b.purchase_order_id) : null, sb = b.supplier_bill_id ? Store.get('purchase.supplier_bill', b.supplier_bill_id) : null;
  return { id: b.id, version: b.version, from: dtCoName_(dtIcCo_(b.from_company_id)), no: b.invoice_no, date: b.invoice_date, vendor: b.vendor_party_id ? dtParty_(b.vendor_party_id).name : '',
    taxable: dtNum_(b.taxable_value), tax: dtNum_(b.tax_total), total: dtNum_(b.total_value), status: b.status, problem: b.problem || '', reason: b.decline_reason || '',
    decidedBy: names[b.decided_by] || '', po: po ? { id: po.id, no: po.po_no } : null,
    orders: b.status === 'waiting' && b.vendor_party_id ? Store.find('purchase.purchase_order', function (o) { return o.vendor_party_id === b.vendor_party_id && ['approved', 'part_received', 'received'].indexOf(o.status) >= 0; }).map(function (o) { return { id: o.id, no: o.po_no }; }) : [],
    bill: sb ? { id: sb.id, no: sb.bill_no, status: sb.status } : null,
    lines: lines.map(function (l) { return { item: l.item_id ? (items[l.item_id] || {}).name || l.name : '', theirItem: l.name, qty: dtNum_(l.qty), uom: l.uom, rate: dtNum_(l.rate), taxable: dtNum_(l.taxable), gst: dtNum_(l.gst) }; }) };
}
/** ic.bills: bills group companies sent us, waiting first. */
function apiIcBills_(p, user) {
  var rows = Store.find('purchase.ic_bill', function (b) { return b.company_id === user.companyId && (!p.status || b.status === p.status); })
    .sort(function (a, b) { return (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1) || new Date(b.invoice_date) - new Date(a.invoice_date); }).slice(0, 100);
  return { rows: rows.map(function (b) { return dtIcBillView_(b, user); }), canPost: user.can('purchase.ic_bill.edit') };
}
/**
 * ic.post: our Accounts posts a bill from a group company as a supplier bill against our order (the one their sales order was
 * made from, or one picked here). Each line goes to the order line of the same item, in that line's unit. The goods must be
 * received and accepted first; then the usual match posts it or holds it on a rate or GST difference.
 */
function apiIcPost_(p, user) {
  var b = Store.get('purchase.ic_bill', p.id); if (!b) throw new DtError('not_found', 'Not found');
  if (b.status !== 'waiting') throw new DtError('invalid', 'This bill is ' + dtWordOf_(b.status));
  if (p.version !== undefined && p.version !== null && p.version !== '' && Number(p.version) !== Number(b.version)) throw new DtError('changed', 'msg.record_changed');
  if (!b.vendor_party_id) throw new DtError('invalid', dtIcNotLinked_(dtCoName_(dtIcCo_(b.from_company_id))));
  var poId = p.poId || b.purchase_order_id;
  if (!poId) throw new DtError('invalid', 'invalid', [{ field: 'poId', message: 'Pick our order they billed against' }]);
  var o = Store.get('purchase.purchase_order', poId);
  if (!o || o.vendor_party_id !== b.vendor_party_id) throw new DtError('invalid', 'invalid', [{ field: 'poId', message: 'That order is not to them' }]);
  var pls = dtPoLines_(o.id), items = dtItemsById_(), errs = [], used = {};
  var want = dtPayJson_(b.lines, []).map(function (l, i) {
    if (!l.item_id) { errs.push({ field: 'line' + i, message: l.name + ': we have no item with that name, code or barcode. Add it, or ask them to correct the bill.' }); return null; }
    var pl = pls.filter(function (x) { return x.item_id === l.item_id && !used[x.id] && dtBillable_P_(x) > 0; })[0] || pls.filter(function (x) { return x.item_id === l.item_id && !used[x.id]; })[0];
    if (!pl) { errs.push({ field: 'line' + i, message: l.name + ': not on order ' + o.po_no }); return null; }
    used[pl.id] = true;
    var f = dtLineF_(pl), q = dtR4_(dtNum_(l.qty) / f), it = items[l.item_id] || {}, can = dtBillable_P_(pl), tol = can * dtNum_(it.qty_tolerance_pct) / 100;
    if (q > can + tol + 1e-9) errs.push({ field: 'line' + i, message: it.name + ': billed ' + q + ' ' + pl.uom_code + ', our store has accepted ' + can + ' not yet billed. Post it once the goods are received.' });
    return { poLineId: pl.id, qty: q, rate: dtR4_(dtNum_(l.rate) * f), tax_code_id: l.tax_code_id };
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  DT_IC_POSTING_ = { id: b.id, version: b.version };
  var bill;
  try { bill = apiPBillCreate_({ poId: o.id, vendor_bill_no: b.invoice_no, vendor_bill_date: b.invoice_date, vendor_gstin: b.seller_gstin || '', lines: want }, user); }
  finally { DT_IC_POSTING_ = null; }
  return { bill: bill, row: dtIcBillView_(Store.get('purchase.ic_bill', b.id), user) };
}
/** Inside the supplier bill save (Purchase.gs): the bill from a group company it came from is posted. */
function dtIcMarkPosted_(tx, user, billId) {
  if (!DT_IC_POSTING_) return;
  tx.update('purchase.ic_bill', DT_IC_POSTING_.id, { status: 'posted', supplier_bill_id: billId, decided_by: user.id, decided_at: new Date() }, DT_IC_POSTING_.version);
  tx.log('purchase.ic_bill', DT_IC_POSTING_.id, 'post', 'Posted as our supplier bill');
}
/** ic.decline: turned down with a reason; the company that billed is told (it corrects it with a credit note). */
function apiIcDecline_(p, user) {
  var b = Store.get('purchase.ic_bill', p.id); if (!b) throw new DtError('not_found', 'Not found');
  if (b.status !== 'waiting') throw new DtError('invalid', 'This bill is ' + dtWordOf_(b.status));
  var why = String(p.reason || '').trim();
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why, so they can correct it' }]);
  Tx.run('ic_decline', user, function (tx) {
    tx.update('purchase.ic_bill', b.id, { status: 'declined', decline_reason: why, decided_by: user.id, decided_at: new Date() }, p.version);
    tx.log('purchase.ic_bill', b.id, 'reject', why);
    dtTrNotifyIn_(tx, b.from_company_id, 'sales.invoice.issue', user.companyName + ' turned down bill ' + b.invoice_no + ': ' + why + '. Correct it with a credit note.', 'invoices');
  });
  return dtIcBillView_(Store.get('purchase.ic_bill', b.id), user);
}

/* ---------------------------------------------------------------- group balances */
/** What staff transfers left owed between two companies, as each recorded its settlements. */
function dtIcGroup_(me, other) {
  var seps = dtIcAcross_(function () { return Store.find('hr.separation', function (s) { return s.kind === 'transfer' && s.carried && ((s.company_id === me && s.to_company_id === other) || (s.company_id === other && s.to_company_id === me)); }); });
  var weOwe = 0, theyOwe = 0, transfers = [];
  seps.forEach(function (s) {
    var c = dtPayJson_(s.carried, {}), g = c.gratuity ? dtNum_(c.gratuity.amount) : 0, fromMe = s.company_id === me;
    var l = (c.loans || []).filter(function (x) { return x.kind !== 'recovery'; }).reduce(function (a, x) { return a + dtNum_(x.amount); }, 0);
    // the company the person left owes the gratuity earned there to the one they joined; the one they joined owes the loans it now recovers
    if (fromMe) { weOwe += g; theyOwe += l; } else { theyOwe += g; weOwe += l; }
    var e = dtTrEmp_(s.employee_id) || {};
    transfers.push({ employee: dtEmpName_(e), out: fromMe, gratuity: g, loans: Ledger.r2(l), lastDay: dtYmd_(s.approved_last_day || s.proposed_last_day), takenOver: !!s.taken_over_at });
  });
  var st = dtIcAcross_(function () { return Store.find('fin.ic_settlement', function (x) { return x.status === 'posted' && ((x.company_id === me && x.other_company_id === other) || (x.company_id === other && x.other_company_id === me)); }); });
  var paid = 0, received = 0, theirPaid = 0, theirReceived = 0;
  st.forEach(function (x) { var a = dtNum_(x.amount); if (x.company_id === me) { if (x.direction === 'paid') paid += a; else received += a; } else if (x.direction === 'paid') theirPaid += a; else theirReceived += a; });
  var r = Ledger.r2;
  return { any: seps.length + st.length > 0, weOwe: r(weOwe - paid), theyOwe: r(theyOwe - received), net: r((theyOwe - received) - (weOwe - paid)),
    theirNet: r((theyOwe - theirPaid) - (weOwe - theirReceived)), paid: r(paid), received: r(received), theirPaid: r(theirPaid), theirReceived: r(theirReceived), transfers: transfers,
    settlements: st.sort(function (a, b) { return new Date(b.settle_date) - new Date(a.settle_date); }).map(function (x) {
      return { id: x.id, ours: x.company_id === me, direction: x.direction, date: x.settle_date, amount: dtNum_(x.amount), reference: x.reference || '' }; }) };
}
/** Open items of a party in a company's books: receivable and payable balances. */
function dtIcOpen_(co, party) {
  var out = { recv: 0, pay: 0 }; if (!party) return out;
  dtIcAcross_(function () { return Store.find('fin.open_item', function (x) { return x.company_id === co && x.party_id === party && x.status !== 'cancelled'; }); }).forEach(function (x) {
    if (x.side === 'receivable') out.recv += dtNum_(x.balance); else if (x.side === 'payable') out.pay += dtNum_(x.balance);
  });
  out.recv = Ledger.r2(out.recv); out.pay = Ledger.r2(out.pay);
  return out;
}
/** ic.balances: per group company, our books against theirs. */
function apiIcBalances_(p, user) {
  var me = user.companyId, mine = dtIcLinks_(me), rows = [];
  Store.all('mdm.company').forEach(function (c) {
    if (c.id === me || c.deleted_at) return;
    var theirs = dtIcLinks_(c.id), myParty = (mine[c.id] || {}).partyId || '', theirParty = (theirs[me] || {}).partyId || '', grp = dtIcGroup_(me, c.id);
    if (!mine[c.id] && !theirs[me] && !grp.any) return;
    var a = dtIcOpen_(me, myParty), b = dtIcOpen_(c.id, theirParty);
    var ourNet = Ledger.r2(a.recv - a.pay), theirNet = Ledger.r2(b.pay - b.recv), diff = Ledger.r2(ourNet - theirNet), items = [];
    dtIcAcross_(function () { return Store.find('purchase.ic_bill', function (x) { return (x.company_id === c.id && x.from_company_id === me) || (x.company_id === me && x.from_company_id === c.id); }); }).forEach(function (x) {
      var ours = x.from_company_id === me, sb = x.supplier_bill_id ? dtIcAcross_(function () { return Store.get('purchase.supplier_bill', x.supplier_bill_id); }) : null, amt = dtNum_(x.total_value);
      // Drop 8.6.5: a bill (or TDS) on one side only moves the difference the same way seen from either company
      if (!sb || sb.status !== 'posted') items.push({ kind: ours ? 'ours_open' : 'theirs_open', no: x.invoice_no, date: x.invoice_date, status: sb ? sb.status : x.status, amount: amt, effect: amt, icId: ours ? '' : x.id });
      else if (dtNum_(sb.tds_amount)) items.push({ kind: ours ? 'tds_theirs' : 'tds_ours', no: x.invoice_no, date: x.invoice_date, status: 'posted', amount: dtNum_(sb.tds_amount), effect: dtNum_(sb.tds_amount) });
    });
    // Drop 8.6.5: a credit note posted by the seller and not yet by the buyer lowers the difference; a debit note posted by the buyer only raises it
    dtIcAcross_(function () { return Store.find('fin.ic_note', function (x) { return (x.company_id === c.id && x.from_company_id === me) || (x.company_id === me && x.from_company_id === c.id); }); }).forEach(function (x) {
      if (x.status === 'posted' || x.status === 'withdrawn') return;
      var amt = dtNum_(x.total_value);
      if (x.status === 'returned') {   // Drop 19.69: returned on one side only
        var eff = dtIcReturnedEffect_(x); if (eff === null) return;
        items.push({ kind: x.from_company_id === me ? 'note_ours_open' : 'note_theirs_open', note: 'payment_returned', no: x.source_no, date: x.source_date, status: 'returned', amount: amt, effect: eff, noteId: '' });
        return;
      }
      if (x.kind === 'payment' && x.status === 'waiting' && dtIcAcross_(function () { return Store.find('fin.receipt', function (r) { return r.company_id === x.company_id && r.party_id === x.party_id && r.status === 'posted' && !r.ic_note_id && Math.abs(dtNum_(r.amount) - amt) < 0.005; }).length; })) {
        items.push({ kind: x.from_company_id === me ? 'note_ours_open' : 'note_theirs_open', note: 'payment_match', no: x.source_no, date: x.source_date, status: 'to_match', amount: amt, effect: 0, noteId: x.from_company_id === me ? '' : x.id });
        return;
      }
      items.push({ kind: (x.from_company_id === me ? 'note_ours_open' : 'note_theirs_open'), note: x.kind, no: x.source_no, date: x.source_date, status: x.status, amount: amt, effect: x.kind === 'credit_note' ? -amt : amt, noteId: x.from_company_id === me ? '' : x.id });
    });
    var explained = Ledger.r2(items.reduce(function (s, x) { return s + x.effect; }, 0));
    rows.push({ id: c.id, name: dtCoName_(c), linked: { ours: !!myParty, theirs: !!theirParty },
      trade: { ours: a, theirs: b, ourNet: ourNet, theirNet: theirNet, diff: diff, items: items, unexplained: Ledger.r2(diff - explained) }, group: grp });
  });
  return { rows: rows, canSettle: user.can('fin.ic_settlement.create'),
    banks: Store.find('mdm.bank_account', function (x) { return x.company_id === me && x.account_kind !== 'cash'; }).map(function (x) { var l = Store.get('mdm.ledger', x.ledger_id) || {}; return { id: x.id, name: l.name || x.bank_name }; }) };
}
/** ic.settle: we paid what staff transfers left us owing a group company, or it paid us; posted in our books only (it records its own side). */
function apiIcSettle_(p, user) {
  var co = p.companyId && p.companyId !== user.companyId ? Store.get('mdm.company', p.companyId) : null, errs = [];
  if (!co) errs.push({ field: 'companyId', message: 'Pick a group company' });
  if (['paid', 'received'].indexOf(p.direction) < 0) errs.push({ field: 'direction', message: 'msg.required' });
  var amt = Ledger.r2(p.amount);
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
  var g = co ? dtIcGroup_(user.companyId, co.id) : null;
  if (g && amt > 0 && p.direction === 'paid' && amt > g.weOwe + 0.005) errs.push({ field: 'amount', message: 'We owe them ₹' + g.weOwe.toLocaleString('en-IN') + ' for staff transfers' });
  if (g && amt > 0 && p.direction === 'received' && amt > g.theyOwe + 0.005) errs.push({ field: 'amount', message: 'They owe us ₹' + g.theyOwe.toLocaleString('en-IN') + ' for staff transfers' });
  var bank = Store.find('mdm.bank_account', function (x) { return x.company_id === user.companyId && x.id === p.bankAccountId; })[0];
  if (!bank) errs.push({ field: 'bankAccountId', message: 'Pick a bank account' });
  else if (bank.account_kind === 'cash') errs.push({ field: 'bankAccountId', message: 'Settle between group companies through the bank' });
  var ref = String(p.reference || '').trim();
  if (!ref) errs.push({ field: 'reference', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var date = dtDay_(p.date), name = dtCoName_(co), paid = p.direction === 'paid';
  Tx.run('ic_settle', user, function (tx) {
    var row = tx.insert('fin.ic_settlement', { other_company_id: co.id, direction: p.direction, settle_date: date, amount: amt, bank_account_id: bank.id, reference: ref, note: p.note || '', status: 'posted' });
    var je = Ledger.post(tx, user, { voucherType: paid ? 'payment' : 'receipt', date: date, sourceTable: 'fin.ic_settlement', sourceId: row.id, module: 'C1', narration: (paid ? 'Paid to ' : 'Received from ') + name + ' · ' + ref,
      lines: paid ? [{ ledger_id: Ledger.setting(user, 'ledger.group_payable'), debit: amt, line_narration: 'Owed to ' + name }, { ledger_id: bank.ledger_id, credit: amt }]
        : [{ ledger_id: bank.ledger_id, debit: amt }, { ledger_id: Ledger.setting(user, 'ledger.group_receivable'), credit: amt, line_narration: 'Owed by ' + name }] });
    tx.update('fin.ic_settlement', row.id, { journal_entry_id: je.id });
    tx.log('fin.ic_settlement', row.id, 'post', (paid ? 'Paid to ' : 'Received from ') + name + ' ₹' + amt + ' · ' + ref);
    dtTrNotifyIn_(tx, co.id, 'fin.ic_settlement.create', user.companyName + (paid ? ' paid you ₹' : ' received ₹') + amt.toLocaleString('en-IN') + (paid ? '' : ' from you') + ' for staff transfers (' + ref + '): record it under Group balances', 'groupBalances');
  });
  return apiIcBalances_({}, user);
}

/* ---------------------------------------------------------------- Drop 8.6.5: credit and debit notes between group companies */
/** Their reason, in the words of the note we make from it. */
var IC_CN_TO_DN_ = { goods_return: 'goods_return', rate_difference: 'rate_difference', discount: 'rate_difference', short_supply: 'short_supply', quality: 'quality_claim', other: 'other' };
var IC_DN_TO_CN_ = { goods_return: 'goods_return', rate_difference: 'rate_difference', short_supply: 'short_supply', quality_claim: 'quality', other: 'other' };
/** Set while our note is made from theirs, so the note save links it in the same save. */
var DT_IC_NOTE_ = null;

/**
 * Called in the save that posts our credit note (we sold) or debit note (we bought).
 * Made from their note: theirs is now posted on both sides and they are told. Otherwise, when the bill it reduces crossed between
 * group companies, the other company gets a note waiting for its Accounts (like a bill).
 */
function dtIcNoteOut_(tx, user, kind, n, lines) {
  if (n.ic_note_id) {
    var src = Store.get('fin.ic_note', n.ic_note_id); if (!src) return null;
    tx.update('fin.ic_note', src.id, { status: 'posted' });
    tx.log('fin.ic_note', src.id, 'post', 'Posted as our ' + (kind === 'credit_note' ? 'credit note ' + n.credit_no : 'debit note ' + n.debit_no));
    dtTrNotifyIn_(tx, src.from_company_id, src.kind === 'credit_note' ? 'sales.credit_note.view' : 'purchase.debit_note.view', user.companyName + ' posted ' + (src.kind === 'credit_note' ? 'your credit note ' : 'your debit note ') + src.source_no + ' in its books', src.kind === 'credit_note' ? 'credit_notes' : 'debit_notes');
    return null;
  }
  var ib, other, docId = '', docNo = '', invId = '';
  if (kind === 'credit_note') {
    ib = dtIcAcross_(function () { return Store.find('purchase.ic_bill', function (x) { return x.invoice_id === n.invoice_id; })[0]; });
    if (!ib) return null;
    other = ib.company_id;
    var sb = ib.supplier_bill_id ? dtIcAcross_(function () { return Store.get('purchase.supplier_bill', ib.supplier_bill_id); }) : null;
    if (sb) { docId = sb.id; docNo = sb.vendor_bill_no + ' (' + sb.bill_no + ')'; }
  } else {
    ib = Store.find('purchase.ic_bill', function (x) { return x.supplier_bill_id && x.supplier_bill_id === n.supplier_bill_id; })[0];
    if (!ib) return null;
    other = ib.from_company_id; invId = ib.invoice_id; docId = invId; docNo = ib.invoice_no;
  }
  var party = dtIcPartyFor_(other, user.companyId), theirs = dtIcItemsOf_(other), probs = [];
  if (!party) probs.push('No party stands for ' + user.companyName + ' here: link it on Group companies');
  var ls = lines.map(function (l) {
    var it = Store.get('mdm.item', l.item_id) || {}, f = kind === 'credit_note' ? dtLineF_(Store.get('sales.invoice_line', l.invoice_line_id) || {}) : dtLineF_(Store.get('purchase.po_line', l.po_line_id) || {});
    var m = dtIcItemMatch_(it, theirs);
    if (!m) probs.push(it.name + ': no item here with the same name, code or barcode');
    return { item_id: m ? m.id : '', name: it.name, qty: dtR4_(dtNum_(l.qty) * f), rate: dtR4_(dtNum_(l.rate) / f), gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate), taxable: dtNum_(l.taxable_value), back: dtBool_(l.return_stock) };
  });
  var head = dtIcAcross_(function () { return Store.find('mdm.branch', function (b) { return b.company_id === other && !b.deleted_at; }); })
    .sort(function (a, b) { return (a.branch_type === 'head_office' ? 0 : 1) - (b.branch_type === 'head_office' ? 0 : 1); })[0] || {};
  var notNeeded = kind === 'credit_note' && ib.status === 'declined';
  var row, was = Store._co, no = kind === 'credit_note' ? n.credit_no : n.debit_no, date = kind === 'credit_note' ? n.credit_date : n.debit_date;
  Store.scope(other);
  try {
    row = tx.insert('fin.ic_note', { company_id: other, branch_id: head.id || '', from_company_id: user.companyId, kind: kind, source_id: n.id, source_no: no, source_date: date, party_id: party,
      reason_kind: n.reason_kind, goods_back: ls.some(function (l) { return l.back; }), reduce_gst: kind === 'credit_note' ? dtBool_(n.reduce_gst) : dtBool_(n.reverse_gst), doc_id: docId, doc_no: docNo,
      lines: JSON.stringify(ls), taxable_value: dtNum_(n.taxable_value), tax_total: dtNum_(n.tax_total), total_value: dtNum_(n.total_value), note: n.note || '', problem: probs.join('; '),
      status: notNeeded ? 'not_needed' : 'waiting', decline_reason: notNeeded ? 'Bill ' + ib.invoice_no + ' was turned down here' : '' });
  } finally { Store.scope(was); }
  if (!notNeeded) dtTrNotifyIn_(tx, other, kind === 'credit_note' ? 'purchase.debit_note.create' : 'sales.credit_note.create',
    (kind === 'credit_note' ? 'Credit note ' : 'Debit note ') + no + ' from ' + user.companyName + ' for ₹' + dtNum_(n.total_value).toLocaleString('en-IN') + ': take it in under ' + (kind === 'credit_note' ? 'Debit notes' : 'Credit notes') + ' › From group companies',
    kind === 'credit_note' ? 'debit_notes' : 'credit_notes');
  return row;
}

/** The supplier bill a group company's credit note reduces here: the one posted from their bill. */
function dtIcNoteBill_(n) {
  var src = dtIcAcross_(function () { return Store.get('sales.credit_note', n.source_id); }) || {};
  var ib = Store.find('purchase.ic_bill', function (x) { return x.invoice_id === src.invoice_id; })[0];
  var sb = ib && ib.supplier_bill_id ? Store.get('purchase.supplier_bill', ib.supplier_bill_id) : null;
  return { ib: ib, sb: sb && sb.status === 'posted' ? sb : null };
}
function dtIcNoteView_(n, user) {
  var items = dtItemsById_(), names = dtNames_(), lines = dtPayJson_(n.lines, []), problem = n.problem || '', doc = n.doc_no || '';
  if (n.kind === 'credit_note' && n.status === 'waiting') {
    var b = dtIcNoteBill_(n);
    if (b.sb) doc = b.sb.vendor_bill_no + ' (' + b.sb.bill_no + ')';
    else problem = (problem ? problem + '; ' : '') + 'Post their bill ' + (b.ib ? b.ib.invoice_no : '') + ' first (Supplier bills › Bills from group companies)';
  }
  var our = n.our_note_id ? Store.get(n.kind === 'credit_note' ? 'purchase.debit_note' : 'sales.credit_note', n.our_note_id) : null;
  return { id: n.id, version: n.version, kind: n.kind, from: dtCoName_(dtIcCo_(n.from_company_id)), no: n.source_no, date: n.source_date, reason: n.reason_kind, goodsBack: dtBool_(n.goods_back), reduceGst: dtBool_(n.reduce_gst),
    doc: doc, taxable: dtNum_(n.taxable_value), tax: dtNum_(n.tax_total), total: dtNum_(n.total_value), note: n.note || '', problem: problem, status: n.status, declineReason: n.decline_reason || '',
    decidedBy: names[n.decided_by] || '', ours: our ? { id: our.id, no: n.kind === 'credit_note' ? our.debit_no : our.credit_no, status: our.status } : null,
    canTake: n.status === 'waiting' && !problem && user.can(n.kind === 'credit_note' ? 'purchase.debit_note.create' : 'sales.credit_note.create'),
    canDecline: n.status === 'waiting' && user.can(n.kind === 'credit_note' ? 'purchase.debit_note.create' : 'sales.credit_note.create'),
    lines: lines.map(function (l) { return { item: l.item_id ? (items[l.item_id] || {}).name || l.name : '', theirItem: l.name, qty: dtNum_(l.qty), rate: dtNum_(l.rate), taxable: dtNum_(l.taxable), gst: dtNum_(l.gst), back: !!l.back }; }) };
}
/** ic.notes: notes group companies posted to us, waiting first. kind: credit_note (for Debit notes) or debit_note (for Credit notes). */
function apiIcNotes_(p, user) {
  var rows = Store.find('fin.ic_note', function (n) { return n.company_id === user.companyId && (!p.kind || n.kind === p.kind) && (!p.status || n.status === p.status); })
    .sort(function (a, b) { return (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1) || new Date(b.source_date) - new Date(a.source_date); }).slice(0, 100);
  var out = { rows: rows.map(function (n) { return dtIcNoteView_(n, user); }) };
  if (rows.some(function (n) { return n.status === 'waiting' && n.kind === 'credit_note' && dtBool_(n.goods_back); }))
    out.locations = Store.find('mdm.location', function (l) { return dtBool_(l.holds_stock) && l.location_type !== 'job_worker'; }).map(function (l) { return { id: l.id, name: l.name }; });
  return out;
}
/**
 * ic.noteTake: our Accounts takes a group company's note in as a draft note of ours against the bill it reduces: a debit note against
 * our supplier bill posted from their bill (their credit note), or a credit note against our bill (their debit note). Each line goes to
 * the bill line of the same item, in that line's unit. Someone else posts it, as for any note; goods coming back are counted in first.
 */
function apiIcNoteTake_(p, user) {
  var n = Store.get('fin.ic_note', p.id); if (!n) throw new DtError('not_found', 'Not found');
  if (n.status !== 'waiting') throw new DtError('invalid', 'This note is ' + String(n.status).replace(/_/g, ' '));
  if (p.version !== undefined && p.version !== null && p.version !== '' && Number(p.version) !== Number(n.version)) throw new DtError('changed', 'msg.record_changed');
  if (!user.can(n.kind === 'credit_note' ? 'purchase.debit_note.create' : 'sales.credit_note.create')) throw new DtError('no_access', 'msg.no_access');
  if (!n.party_id) throw new DtError('invalid', dtIcNotLinked_(dtCoName_(dtIcCo_(n.from_company_id))));
  var lines = dtPayJson_(n.lines, []), errs = [], used = {}, from = dtCoName_(dtIcCo_(n.from_company_id)), res;
  var why = 'From ' + from + ', ' + (n.kind === 'credit_note' ? 'credit note ' : 'debit note ') + n.source_no + (n.note ? ': ' + n.note : '');
  lines.forEach(function (l, i) { if (!l.item_id) errs.push({ field: 'line' + i, message: l.name + ': we have no item with that name, code or barcode. Add it, or ask them to correct the note.' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  DT_IC_NOTE_ = { id: n.id, version: n.version };
  try {
    if (n.kind === 'credit_note') {
      var b = dtIcNoteBill_(n);
      if (!b.sb) throw new DtError('invalid', 'Post their bill ' + (b.ib ? b.ib.invoice_no : '') + ' first (Supplier bills › Bills from group companies)');
      var bls = Store.find('purchase.bill_line', function (l) { return l.supplier_bill_id === b.sb.id; }), items = dtItemsById_();
      var needLoc = false;
      var want = lines.map(function (l, i) {
        var bl = bls.filter(function (x) { return x.item_id === l.item_id && !used[x.id]; })[0];
        if (!bl) { errs.push({ field: 'line' + i, message: l.name + ': not on bill ' + b.sb.vendor_bill_no }); return null; }
        used[bl.id] = true;
        var f = dtLineF_(Store.get('purchase.po_line', bl.po_line_id) || {}), back = !!l.back && dtBool_((items[l.item_id] || {}).is_stocked);
        if (back) needLoc = true;
        return { poLineId: bl.po_line_id, qty: dtR4_(dtNum_(l.qty) / f), rate: dtR4_(dtNum_(l.rate) * f), return_stock: back, location_id: back ? p.location_id || '' : '' };
      }).filter(Boolean);
      if (needLoc && !p.location_id) errs.push({ field: 'location_id', message: 'The goods went back to them: pick the store they left from' });
      if (errs.length) throw new DtError('invalid', 'invalid', errs);
      res = apiDebitSave_({ supplier_bill_id: b.sb.id, reason_kind: IC_CN_TO_DN_[n.reason_kind] || 'other', note: why, debit_date: n.source_date, vendor_credit_note_no: n.source_no, vendor_credit_note_date: n.source_date,
        reverse_gst: dtBool_(n.reduce_gst), lines: want }, user);
    } else {
      var inv = Store.get('sales.invoice', n.doc_id);
      if (!inv || inv.status !== 'issued') throw new DtError('invalid', 'Our bill ' + (n.doc_no || '') + ' is not issued');
      var ils = Store.find('sales.invoice_line', function (l) { return l.invoice_id === inv.id; });
      var want2 = lines.map(function (l, i) {
        var il = ils.filter(function (x) { return x.item_id === l.item_id && !used[x.id]; })[0];
        if (!il) { errs.push({ field: 'line' + i, message: l.name + ': not on our bill ' + inv.invoice_no }); return null; }
        used[il.id] = true;
        var f = dtLineF_(il);
        return { invoiceLineId: il.id, qty: dtR4_(dtNum_(l.qty) / f), rate: dtR4_(dtNum_(l.rate) * f) };
      }).filter(Boolean);
      if (errs.length) throw new DtError('invalid', 'invalid', errs);
      res = apiCreditSave_({ invoice_id: inv.id, reason_kind: IC_DN_TO_CN_[n.reason_kind] || 'other', note: why, credit_date: n.source_date, reduce_gst: dtBool_(n.reduce_gst), lines: want2 }, user);
    }
  } finally { DT_IC_NOTE_ = null; }
  return { note: res, row: dtIcNoteView_(Store.get('fin.ic_note', n.id), user) };
}
/** Inside the note save (DebitNotes.gs, CreditNotes.gs): the group company's note it came from is taken in. */
function dtIcNoteTaken_(tx, user, noteId) {
  if (!DT_IC_NOTE_) return '';
  var posted = !!DT_IC_NOTE_.posted;   // Drop 8.6.6: a receipt posts at once
  tx.update('fin.ic_note', DT_IC_NOTE_.id, { status: posted ? 'posted' : 'taken', our_note_id: noteId, decided_by: user.id, decided_at: new Date() }, DT_IC_NOTE_.version);
  tx.log('fin.ic_note', DT_IC_NOTE_.id, posted ? 'post' : 'update', posted ? 'Recorded as our receipt' : 'Taken in as our draft note');
  if (posted) { var n = Store.get('fin.ic_note', DT_IC_NOTE_.id) || {}; dtTrNotifyIn_(tx, n.from_company_id, 'fin.payment.create', user.companyName + ' recorded your payment ' + n.source_no, 'groupBalances'); }
  return DT_IC_NOTE_.id;
}
/** Our draft note made from theirs is cancelled: theirs waits again. */
function dtIcNoteBack_(tx, noteRow) {
  if (!noteRow.ic_note_id) return;
  tx.update('fin.ic_note', noteRow.ic_note_id, { status: 'waiting', our_note_id: '', decided_by: '', decided_at: '' });
  tx.log('fin.ic_note', noteRow.ic_note_id, 'update', 'Our draft note was cancelled: waiting again');
}
/** ic.noteDecline: turned down with a reason; the company that posted it is told. */
function apiIcNoteDecline_(p, user) {
  var n = Store.get('fin.ic_note', p.id); if (!n) throw new DtError('not_found', 'Not found');
  if (n.status !== 'waiting') throw new DtError('invalid', 'This note is ' + String(n.status).replace(/_/g, ' '));
  if (!user.can(dtIcNoteRight_(n.kind))) throw new DtError('no_access', 'msg.no_access');
  var why = String(p.reason || '').trim();
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why, so they can correct it' }]);
  Tx.run('ic_note_decline', user, function (tx) {
    tx.update('fin.ic_note', n.id, { status: 'declined', decline_reason: why, decided_by: user.id, decided_at: new Date() }, p.version);
    tx.log('fin.ic_note', n.id, 'reject', why);
    dtTrNotifyIn_(tx, n.from_company_id, n.kind === 'credit_note' ? 'sales.credit_note.view' : n.kind === 'payment' ? 'fin.payment.create' : n.kind === 'refund' ? 'fin.refund_voucher.view' : 'purchase.debit_note.view',
      user.companyName + ' turned down ' + (n.kind === 'credit_note' ? 'credit note ' : n.kind === 'payment' ? 'payment ' : n.kind === 'refund' ? 'refund ' : 'debit note ') + n.source_no + ': ' + why, n.kind === 'credit_note' ? 'credit_notes' : n.kind === 'payment' || n.kind === 'refund' ? 'groupBalances' : 'debit_notes');
  });
  if (n.kind === 'refund') return { id: n.id, status: 'declined' };
  return n.kind === 'payment' ? dtIcPayView_(Store.get('fin.ic_note', n.id), user) : dtIcNoteView_(Store.get('fin.ic_note', n.id), user);
}
/** For our note's screen: made from a group company's note, or what became of ours in its books. */
function dtIcNoteInfo_(kind, row) {
  if (row.ic_note_id) {
    var src = Store.get('fin.ic_note', row.ic_note_id) || {};
    return { from: dtCoName_(dtIcCo_(src.from_company_id)), no: src.source_no || '' };
  }
  var x = dtIcAcross_(function () { return Store.find('fin.ic_note', function (n) { return n.source_id === row.id && n.kind === kind; })[0]; });
  if (!x) return null;
  var our = x.our_note_id ? dtIcAcross_(function () { return Store.get(kind === 'credit_note' ? 'purchase.debit_note' : 'sales.credit_note', x.our_note_id); }) : null;
  return { to: dtCoName_(dtIcCo_(x.company_id)), status: x.status, reason: x.decline_reason || '', theirNo: our ? (kind === 'credit_note' ? our.debit_no : our.credit_no) : '' };
}

/* ---------------------------------------------------------------- Drop 8.6.6: payments between group companies */
function dtIcNoteRight_(kind) { return kind === 'credit_note' ? 'purchase.debit_note.create' : kind === 'payment' ? 'fin.receipt.create' : kind === 'refund' ? 'fin.payment.create' : 'sales.credit_note.create'; }
/**
 * Called in the save that records our payment to a vendor. When the vendor is a group company here, its books get a payment from a
 * group company waiting for its Accounts, with the bills it paid (their bill numbers: our supplier bills posted from their bills).
 * Only the payer's side sends: a receipt the other company recorded first is matched to it there, so nothing is counted twice.
 */
function dtIcPayOut_(tx, user, pay, settled) {
  var other = dtIcCompanyOfParty_(user.companyId, pay.party_id); if (!other) return null;
  var party = dtIcPartyFor_(other, user.companyId), probs = [];
  if (!party) probs.push('No party stands for ' + user.companyName + ' here: link it on Group companies');
  var lines = (settled || []).map(function (x) {
    var bn = String(x.no || '').replace(/ \(.*\)$/, '');   // their bill number, as on our supplier bill
    var ib = Store.find('purchase.ic_bill', function (b) { return b.invoice_no === bn && b.from_company_id === other && b.supplier_bill_id; })[0];
    return { invoice_no: ib ? ib.invoice_no : '', our_no: x.no, amount: dtNum_(x.amount) };
  });
  var head = dtIcAcross_(function () { return Store.find('mdm.branch', function (b) { return b.company_id === other && !b.deleted_at; }); })
    .sort(function (a, b) { return (a.branch_type === 'head_office' ? 0 : 1) - (b.branch_type === 'head_office' ? 0 : 1); })[0] || {};
  var row, was = Store._co, ref = String(pay.instrument_no || '').trim().toUpperCase(), seen = null;
  Store.scope(other);
  try {
    // they recorded the receipt already, with the same amount and reference: linked at once
    seen = party && ref ? Store.find('fin.receipt', function (r) { return r.party_id === party && r.status === 'posted' && !r.ic_note_id && Math.abs(dtNum_(r.amount) - dtNum_(pay.amount)) < 0.005 && String(r.instrument_no || '').trim().toUpperCase() === ref; })[0] : null;
    row = tx.insert('fin.ic_note', { company_id: other, branch_id: head.id || '', from_company_id: user.companyId, kind: 'payment', source_id: pay.id, source_no: pay.payment_no, source_date: pay.payment_date,
      party_id: party, reason_kind: 'payment', goods_back: false, reduce_gst: false, doc_id: '', doc_no: lines.filter(function (l) { return l.invoice_no; }).map(function (l) { return l.invoice_no; }).join(', '),
      lines: JSON.stringify(lines), taxable_value: dtNum_(pay.amount), tax_total: 0, total_value: dtNum_(pay.amount), note: '', problem: probs.join('; '),
      pay_mode: pay.mode, reference: pay.instrument_no || '', status: seen ? 'posted' : 'waiting', our_note_id: seen ? seen.id : '', decided_at: seen ? new Date() : '' });
    if (seen) { tx.update('fin.receipt', seen.id, { ic_note_id: row.id }); tx.log('fin.ic_note', row.id, 'post', 'Matched to receipt ' + seen.receipt_no + ' (same amount and reference)'); }
  } finally { Store.scope(was); }
  if (seen) return row;
  dtTrNotifyIn_(tx, other, 'fin.receipt.create', user.companyName + ' paid you ₹' + dtNum_(pay.amount).toLocaleString('en-IN') + ' (' + pay.payment_no + (pay.instrument_no ? ', ' + pay.instrument_no : '') + '): record the receipt under Collect › Payments from group companies', 'collect');
  return row;
}
function dtIcPayView_(n, user) {
  var lines = dtPayJson_(n.lines, []), names = dtNames_();
  var rc = n.our_note_id ? Store.get('fin.receipt', n.our_note_id) : null;
  var open = n.status === 'waiting' && n.party_id ? Store.find('fin.receipt', function (r) { return r.party_id === n.party_id && r.status === 'posted' && !r.ic_note_id && Math.abs(dtNum_(r.amount) - dtNum_(n.total_value)) < 0.005; })
    .map(function (r) { return { id: r.id, no: r.receipt_no, date: r.receipt_date, reference: r.instrument_no || '' }; }) : [];
  return { id: n.id, version: n.version, kind: 'payment', from: dtCoName_(dtIcCo_(n.from_company_id)), no: n.source_no, date: n.source_date, amount: dtNum_(n.total_value), mode: n.pay_mode || '', reference: n.reference || '',
    bills: lines.map(function (l) { return { no: l.invoice_no || '', amount: dtNum_(l.amount) }; }), status: n.status, problem: n.problem || '', declineReason: n.decline_reason || '', decidedBy: names[n.decided_by] || '',
    receipt: rc ? { id: rc.id, no: rc.receipt_no } : null, matches: open,
    canTake: n.status === 'waiting' && !n.problem && user.can('fin.receipt.create'), canDecline: n.status === 'waiting' && user.can('fin.receipt.create') };
}
/** ic.payments: payments group companies made to us, waiting first, with the bank accounts to record them in. */
function apiIcPayments_(p, user) {
  var rows = Store.find('fin.ic_note', function (n) { return n.company_id === user.companyId && n.kind === 'payment' && (!p.status || n.status === p.status); })
    .sort(function (a, b) { return (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1) || new Date(b.source_date) - new Date(a.source_date); }).slice(0, 100);
  return { rows: rows.map(function (n) { return dtIcPayView_(n, user); }),
    banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, name: l.name || b.bank_name, kind: b.account_kind }; }) };
}
/**
 * ic.payTake: record their payment as our receipt: the same amount, date, way and reference, into the bank account picked here, set
 * against our bills they paid (then the oldest, as any receipt). The receipt keeps the payment it records.
 */
function apiIcPayTake_(p, user) {
  var n = Store.get('fin.ic_note', p.id); if (!n || n.kind !== 'payment') throw new DtError('not_found', 'Not found');
  if (n.status !== 'waiting') throw new DtError('invalid', 'This payment is ' + String(n.status).replace(/_/g, ' '));
  if (p.version !== undefined && p.version !== null && p.version !== '' && Number(p.version) !== Number(n.version)) throw new DtError('changed', 'msg.record_changed');
  if (!n.party_id) throw new DtError('invalid', dtIcNotLinked_(dtCoName_(dtIcCo_(n.from_company_id))));
  var nos = dtPayJson_(n.lines, []).map(function (l) { return l.invoice_no; }).filter(String);
  var billIds = Store.find('fin.open_item', function (x) { return x.party_id === n.party_id && x.side === 'receivable' && x.kind === 'invoice' && nos.indexOf(x.document_no) >= 0 && dtNum_(x.balance) > 0.005; }).map(function (x) { return x.id; });
  DT_IC_NOTE_ = { id: n.id, version: n.version, posted: true };
  var res;
  try {
    res = apiReceiptCreate_({ partyId: n.party_id, amount: dtNum_(n.total_value), mode: n.pay_mode || 'neft_rtgs', instrument_no: n.reference || n.source_no, receipt_date: n.source_date, bank_account_id: p.bank_account_id || '', billIds: billIds }, user);
  } finally { DT_IC_NOTE_ = null; }
  return { receipt: res, row: dtIcPayView_(Store.get('fin.ic_note', n.id), user) };
}
/** A receipt entered by hand for a group company: when a payment of theirs waits here with the same amount and reference, they are linked (no second count). */
function dtIcPayAutoLink_(tx, user, rc) {
  var ref = String(rc.instrument_no || '').trim().toUpperCase(); if (!ref) return '';
  var n = Store.find('fin.ic_note', function (x) { return x.company_id === user.companyId && x.kind === 'payment' && x.status === 'waiting' && x.party_id === rc.party_id &&
    Math.abs(dtNum_(x.total_value) - dtNum_(rc.amount)) < 0.005 && String(x.reference || '').trim().toUpperCase() === ref; })[0];
  if (!n) return '';
  tx.update('fin.ic_note', n.id, { status: 'posted', our_note_id: rc.id, decided_by: user.id, decided_at: new Date() });
  tx.log('fin.ic_note', n.id, 'post', 'Matched to our receipt ' + rc.receipt_no + ' (same amount and reference)');
  dtTrNotifyIn_(tx, n.from_company_id, 'fin.payment.create', user.companyName + ' recorded your payment ' + n.source_no + ' (receipt ' + rc.receipt_no + ')', 'groupBalances');
  return n.id;
}
/** ic.payMatch: we had recorded the receipt already: link it to their payment (same customer, same amount, not linked to another). */
function apiIcPayMatch_(p, user) {
  var n = Store.get('fin.ic_note', p.id); if (!n || n.kind !== 'payment') throw new DtError('not_found', 'Not found');
  if (n.status !== 'waiting') throw new DtError('invalid', 'This payment is ' + String(n.status).replace(/_/g, ' '));
  var r = Store.get('fin.receipt', p.receiptId);
  if (!r || r.party_id !== n.party_id || r.status !== 'posted' || r.ic_note_id || Math.abs(dtNum_(r.amount) - dtNum_(n.total_value)) >= 0.005)
    throw new DtError('invalid', 'invalid', [{ field: 'receiptId', message: 'Pick our receipt from them for the same amount, not linked to another payment' }]);
  Tx.run('ic_pay_match', user, function (tx) {
    tx.update('fin.receipt', r.id, { ic_note_id: n.id });
    tx.update('fin.ic_note', n.id, { status: 'posted', our_note_id: r.id, decided_by: user.id, decided_at: new Date() }, p.version);
    tx.log('fin.ic_note', n.id, 'post', 'Matched to our receipt ' + r.receipt_no);
    dtTrNotifyIn_(tx, n.from_company_id, 'fin.payment.create', user.companyName + ' recorded your payment ' + n.source_no + ' (receipt ' + r.receipt_no + ')', 'groupBalances');
  });
  return dtIcPayView_(Store.get('fin.ic_note', n.id), user);
}

/* ---------------------------------------------------------------- Drop 19.69: refunds and returned payments between group companies */
/** Runs fn with the store scoped to another company (writes through tx are that company's). */
function dtIcIn_(coId, fn) { var was = Store._co; Store.scope(coId); try { return fn(); } finally { Store.scope(was); } }
/** Our payment's note in the receiving company's books: {status, company, reason} or null. */
function dtIcPayNoteOf_(user, pay) {
  var n = dtIcAcross_(function () { return Store.find('fin.ic_note', function (x) { return x.kind === 'payment' && x.from_company_id === user.companyId && x.source_id === pay.id; })[0]; });
  return n ? { status: n.status, company: dtCoName_(dtIcCo_(n.company_id)), reason: n.decline_reason || '' } : null;
}
/**
 * Called in the save that marks our payment to a vendor returned. When the vendor is a group company and our payment reached its books:
 * still waiting there → withdrawn (nothing for them to record); already recorded as their receipt → returned, and their Accounts is told
 * to mark that receipt returned too (Cheques returned). When they had marked it returned first, nothing more is needed.
 */
function dtIcPayReturned_(tx, user, pay, reason) {
  var n = dtIcAcross_(function () { return Store.find('fin.ic_note', function (x) { return x.kind === 'payment' && x.from_company_id === user.companyId && x.source_id === pay.id; })[0]; });
  if (!n) return null;
  var was = n.status, body = user.companyName + '’s payment ' + pay.payment_no + ' (₹' + dtNum_(pay.amount).toLocaleString('en-IN') + ') came back unpaid: ' + reason;
  if (was === 'returned') return 'returned';
  dtIcIn_(n.company_id, function () {
    if (was === 'posted') {
      tx.update('fin.ic_note', n.id, { status: 'returned', decline_reason: reason });
      tx.log('fin.ic_note', n.id, 'bounce', 'Their payment came back: ' + reason);
    } else {
      tx.update('fin.ic_note', n.id, { status: 'withdrawn', decline_reason: reason });
      tx.log('fin.ic_note', n.id, 'withdraw', 'Their payment came back before it was recorded: ' + reason);
    }
  });
  dtTrNotifyIn_(tx, n.company_id, 'fin.receipt.create', body + (was === 'posted' ? '. Mark your receipt returned under Cheques returned.' : '. Nothing to record.'), was === 'posted' ? 'bounces' : 'collect');
  return was === 'posted' ? 'returned' : 'withdrawn';
}
/** Called in the save that marks our receipt returned: when it recorded a group company's payment, that company is told to mark its payment returned. */
function dtIcReceiptReturned_(tx, user, rc, reason) {
  var n = rc.ic_note_id ? Store.get('fin.ic_note', rc.ic_note_id) : null; if (!n || n.kind !== 'payment') return null;
  if (n.status === 'returned') { tx.log('fin.ic_note', n.id, 'bounce', 'Our receipt ' + rc.receipt_no + ' marked returned too'); return 'both'; }
  tx.update('fin.ic_note', n.id, { status: 'returned', decline_reason: reason });
  tx.log('fin.ic_note', n.id, 'bounce', 'Our receipt ' + rc.receipt_no + ' came back unpaid: ' + reason);
  dtTrNotifyIn_(tx, n.from_company_id, 'fin.payment.create', user.companyName + ' says your payment ' + n.source_no + ' (₹' + dtNum_(n.total_value).toLocaleString('en-IN') + ') came back unpaid: ' + reason + '. Mark it returned under Pay vendors › Payments made.', 'pay');
  return 'told';
}
/** A receipt from a group company whose payment came back on their side: it may be marked returned whatever way it was paid. */
function dtIcReceiptCanReturn_(rc) {
  var n = rc.ic_note_id ? Store.get('fin.ic_note', rc.ic_note_id) : null;
  return n && n.kind === 'payment' && n.status === 'returned' ? { company: dtCoName_(dtIcCo_(n.from_company_id)), reason: n.decline_reason || '' } : null;
}
/**
 * Called in the save of our refund voucher. When the customer is a group company, its books get a refund from a group company waiting
 * for its Accounts, pointing at its payment our receipt recorded (when it did). A refund they recorded first with the same amount and
 * reference is linked at once.
 */
function dtIcRefundOut_(tx, user, rv, rc) {
  var other = dtIcCompanyOfParty_(user.companyId, rv.party_id); if (!other) return null;
  var party = dtIcPartyFor_(other, user.companyId), probs = [], mine = rc && rc.ic_note_id ? Store.get('fin.ic_note', rc.ic_note_id) : null, payId = mine && mine.kind === 'payment' ? mine.source_id : '';
  if (!party) probs.push('No party stands for ' + user.companyName + ' here: link it on Group companies');
  var head = dtIcAcross_(function () { return Store.find('mdm.branch', function (b) { return b.company_id === other && !b.deleted_at; }); })
    .sort(function (a, b) { return (a.branch_type === 'head_office' ? 0 : 1) - (b.branch_type === 'head_office' ? 0 : 1); })[0] || {};
  var ref = String(rv.instrument_no || '').trim().toUpperCase(), row, seen = null;
  dtIcIn_(other, function () {
    var pay = payId ? Store.get('fin.payment', payId) : null;
    seen = party && ref ? Store.find('fin.vendor_refund', function (r) { return r.party_id === party && r.status === 'posted' && !r.ic_note_id && Math.abs(dtNum_(r.amount) - dtNum_(rv.amount)) < 0.005 && String(r.instrument_no || '').trim().toUpperCase() === ref; })[0] : null;
    row = tx.insert('fin.ic_note', { company_id: other, branch_id: head.id || '', from_company_id: user.companyId, kind: 'refund', source_id: rv.id, source_no: rv.refund_no, source_date: rv.refund_date,
      party_id: party, reason_kind: 'refund', goods_back: false, reduce_gst: false, doc_id: pay ? pay.id : '', doc_no: pay ? pay.payment_no : '', lines: '[]', taxable_value: dtNum_(rv.amount), tax_total: 0,
      total_value: dtNum_(rv.amount), note: rv.reason || '', problem: probs.join('; '), pay_mode: rv.mode, reference: rv.instrument_no || '', status: seen ? 'posted' : 'waiting', our_note_id: seen ? seen.id : '', decided_at: seen ? new Date() : '' });
    if (seen) { tx.update('fin.vendor_refund', seen.id, { ic_note_id: row.id }); tx.log('fin.ic_note', row.id, 'post', 'Matched to refund ' + seen.refund_no + ' (same amount and reference)'); }
  });
  if (!seen) dtTrNotifyIn_(tx, other, 'fin.payment.create', user.companyName + ' refunded you ₹' + dtNum_(rv.amount).toLocaleString('en-IN') + ' (' + rv.refund_no + (rv.instrument_no ? ', ' + rv.instrument_no : '') + '): record it under Pay vendors › Money back from vendors', 'pay');
  return row;
}
/** Refunds group companies made to us, waiting to be recorded. */
function apiIcRefunds_(user) {
  return Store.find('fin.ic_note', function (n) { return n.company_id === user.companyId && n.kind === 'refund' && n.status === 'waiting'; }).map(function (n) {
    return { id: n.id, version: n.version, from: dtCoName_(dtIcCo_(n.from_company_id)), no: n.source_no, date: n.source_date, amount: dtNum_(n.total_value), mode: n.pay_mode || '', reference: n.reference || '',
      payment: n.doc_no || '', reason: n.note || '', problem: n.problem || '', canTake: !n.problem && user.can('fin.payment.create') };
  });
}
/** The payment of ours a group company's refund pays back: the one it named while it has enough left, else our oldest with enough left. */
function dtIcRefundPayment_(n) {
  var amt = dtNum_(n.total_value), ok = function (pay) { if (!pay || pay.status !== 'posted' || pay.party_id !== n.party_id) return false; var d = dtVmDebit_(pay); return !!d && -dtNum_(d.balance) >= amt - 0.005; };
  var named = n.doc_id ? Store.get('fin.payment', n.doc_id) : null;
  if (ok(named)) return named;
  return Store.find('fin.payment', function (x) { return ok(x); }).sort(function (a, b) { return new Date(a.payment_date) - new Date(b.payment_date); })[0] || null;
}
/** ic.refundTake {id, version, bank_account_id}: record a group company's refund as a refund from a vendor, same amount, day, way and reference. */
function apiIcRefundTake_(p, user) {
  var n = Store.get('fin.ic_note', p.id); if (!n || n.kind !== 'refund') throw new DtError('not_found', 'Not found');
  if (n.status !== 'waiting') throw new DtError('invalid', 'This refund is ' + String(n.status).replace(/_/g, ' '));
  if (p.version !== undefined && p.version !== null && p.version !== '' && Number(p.version) !== Number(n.version)) throw new DtError('changed', 'msg.record_changed');
  if (!n.party_id) throw new DtError('invalid', dtIcNotLinked_(dtCoName_(dtIcCo_(n.from_company_id))));
  var pay = dtIcRefundPayment_(n);
  if (!pay) throw new DtError('invalid', 'No payment of ours to ' + dtParty_(n.party_id).name + ' has ₹' + dtNum_(n.total_value).toLocaleString('en-IN') + ' not yet set against bills. Turn it down with the reason.');
  var res = apiVendorRefundCreate_({ paymentId: pay.id, amount: dtNum_(n.total_value), mode: n.pay_mode || 'neft_rtgs', instrument_no: n.reference || n.source_no, bank_account_id: p.bank_account_id || '',
    reason: 'Refund ' + n.source_no + ' from ' + dtCoName_(dtIcCo_(n.from_company_id)) + (n.note ? ': ' + n.note : ''), date: n.source_date }, user, n);
  return { refund: res };
}
/** In the save of our refund from a vendor made from a group company's refund: the note is recorded, and they are told. */
function dtIcRefundTaken_(tx, user, n, vr) {
  tx.update('fin.ic_note', n.id, { status: 'posted', our_note_id: vr.id, decided_by: user.id, decided_at: new Date() }, n.version);
  tx.log('fin.ic_note', n.id, 'post', 'Recorded as refund ' + vr.refund_no);
  dtTrNotifyIn_(tx, n.from_company_id, 'fin.refund_voucher.view', user.companyName + ' recorded your refund ' + n.source_no + ' (' + vr.refund_no + ')', 'groupBalances');
}
/** A refund from a vendor entered by hand: a group company's refund waiting here with the same amount and reference is linked to it. */
function dtIcRefundAutoLink_(tx, user, vr) {
  var ref = String(vr.instrument_no || '').trim().toUpperCase(); if (!ref) return '';
  var n = Store.find('fin.ic_note', function (x) { return x.company_id === user.companyId && x.kind === 'refund' && x.status === 'waiting' && x.party_id === vr.party_id &&
    Math.abs(dtNum_(x.total_value) - dtNum_(vr.amount)) < 0.005 && String(x.reference || '').trim().toUpperCase() === ref; })[0];
  if (!n) return '';
  dtIcRefundTaken_(tx, user, n, vr);
  return n.id;
}
/**
 * Group balances: what a returned payment explains. Seen from either company the payer's side alone lowers the difference by the amount
 * (its payment is back, the receipt still stands) and the receiver's side alone raises it. Both returned: nothing left to explain.
 */
function dtIcReturnedEffect_(n) {
  var payBack = dtIcAcross_(function () { var p = Store.get('fin.payment', n.source_id); return !!p && p.status === 'returned'; });
  var rcBack = dtIcAcross_(function () { var r = n.our_note_id ? Store.get('fin.receipt', n.our_note_id) : null; return !!r && r.status === 'bounced'; });
  var amt = dtNum_(n.total_value);
  return payBack && rcBack ? null : payBack ? -amt : rcBack ? amt : null;
}
