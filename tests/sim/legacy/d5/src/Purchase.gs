/**
 * DigiTrans — Drop 5: request to pay.
 * Anyone asks (department or production store) → approval by amount for things not kept in stock
 *   → the store gives what it has (stock out + consumption) → Purchase gets quotes (three above the limit, lowest landed cost unless a reason)
 *   → purchase order (approval by amount: executive, manager, owner) → goods received (by someone other than the buyer)
 *   → inspection for items that need it (by someone other than the receiver) → only accepted goods enter stock
 *   → supplier bill matched three ways (order, receipt, bill): quantity, rate, tax, GSTIN; a mismatch holds it
 *   → vendor payment (cash limit s.40A(3)) settling bills, ticked first then oldest.
 * Journals: receipt Dr stock or expense / Cr goods received, bill pending; bill Dr goods received + input GST (+/- price variance) / Cr vendor;
 * issue Dr stores consumed / Cr stock; payment Dr vendor / Cr cash or bank.
 */
var PURCHASE_ACTIONS = {
  'requests.list': { p: 'purchase.purchase_request.view', fn: apiRequests_ },
  'requests.get': { p: 'purchase.purchase_request.view', fn: apiRequestGet_ },
  'requests.save': { p: 'purchase.purchase_request.create', fn: apiRequestSave_ },
  'requests.cancel': { p: 'purchase.purchase_request.cancel', fn: apiRequestCancel_ },
  'requests.reorder': { p: 'purchase.purchase_request.issue', fn: apiRequestReorder_ },
  'issues.pending': { p: 'purchase.purchase_request.issue', fn: apiIssuesPending_ },
  'issues.create': { p: 'purchase.purchase_request.issue', fn: apiIssueCreate_ },
  'buy.pending': { p: 'purchase.purchase_order.create', fn: apiToBuy_ },
  'quotes.save': { p: 'purchase.supplier_quote.create', fn: apiQuoteSave_ },
  'po.list': { p: 'purchase.purchase_order.view', fn: apiPos_ },
  'po.get': { p: 'purchase.purchase_order.view', fn: apiPoGet_ },
  'po.save': { p: 'purchase.purchase_order.create', fn: apiPoSave_ },
  'po.submit': { p: 'purchase.purchase_order.create', fn: apiPoSubmit_ },
  'po.cancel': { p: 'purchase.purchase_order.cancel', fn: apiPoCancel_ },
  'po.shortClose': { p: 'purchase.purchase_order.short_close', fn: apiPoShortClose_ },
  'grn.pending': { p: 'purchase.goods_receipt.create', fn: apiGrnPending_ },
  'grn.create': { p: 'purchase.goods_receipt.create', fn: apiGrnCreate_ },
  'inspect.pending': { p: 'purchase.goods_receipt.inspect', fn: apiInspectPending_ },
  'inspect.save': { p: 'purchase.goods_receipt.inspect', fn: apiInspectSave_ },
  'pbills.pending': { p: 'purchase.supplier_bill.create', fn: apiPBillsPending_ },
  'pbills.create': { p: 'purchase.supplier_bill.create', fn: apiPBillCreate_ },
  'pbills.list': { p: 'purchase.supplier_bill.view', fn: apiPBills_ },
  'pbills.get': { p: 'purchase.supplier_bill.view', fn: apiPBillGet_ },
  'pbills.release': { p: 'purchase.supplier_bill.release', fn: apiPBillRelease_ },
  'pbills.cancel': { p: 'purchase.supplier_bill.cancel', fn: apiPBillCancel_ },
  'payments.open': { p: 'fin.payment.create', fn: apiPaymentsOpen_ },
  'payments.create': { p: 'fin.payment.create', fn: apiPaymentCreate_ },
  'payments.list': { p: 'fin.payment.view', fn: apiPayments_ }
};

// ---------------------------------------------------------------- shared
function dtVendorByParty_(partyId) { return Store.find('mdm.vendor', function (v) { return v.party_id === partyId; })[0] || null; }
function dtItemsById_() { var m = {}; Store.all('mdm.item').forEach(function (i) { m[i.id] = i; }); return m; }
function dtNames_() { var m = {}; Store.all('mdm.user', true).forEach(function (u) { m[u.id] = u.display_name; }); return m; }
function dtMainStore_(user) { return dtDefaultLoc_(user); }
function dtPSetting_(user, key, dflt) { return dtNum_(Config.setting(user.companyId, key, String(dflt))); }
/** The department a user works in: the department of their first role that has one (the owner counts as D1). */
function dtUserDept_(user) {
  var depOf = {}; Store.all('mdm.role').forEach(function (r) { depOf[r.code] = r.department_code; });
  for (var i = 0; i < user.roles.length; i++) if (depOf[user.roles[i]]) return depOf[user.roles[i]];
  return 'D1';
}
/** Rules of a limit-type transaction (amount), lowest limit first, and the level a value needs (L1 above every limit). */
function dtAmountRule_(user, code) {
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === code; })[0], today = new Date();
  var rules = tt ? Store.find('mdm.authority_rule', function (r) {
    return r.transaction_type_id === tt.id && r.company_id === user.companyId && (!r.valid_from || new Date(r.valid_from) <= today) && (!r.valid_to || new Date(r.valid_to) >= today);
  }).sort(function (a, b) { return dtNum_(a.limit_value) - dtNum_(b.limit_value); }) : [];
  return { tt: tt, rules: rules, need: function (v) { return dtLevelFor_(rules, v); } };
}
function dtHigher_(a, b) { return LEVELS_.indexOf(a) <= LEVELS_.indexOf(b) ? a : b; }   // the more senior of two levels
function dtMayDecide_(user, need) { return LEVELS_.indexOf(user.level) <= LEVELS_.indexOf(need); }
function dtVendorState_(partyId) { var a = dtBillAddr_(partyId) || {}; return String(a.state_code || ''); }

/** Consumption, stock and receipt postings share one shape. */
function dtStockLedger_(user, item) { return item.inventory_ledger_id || Ledger.setting(user, 'ledger.stock'); }
function dtExpenseLedger_(user, item) { return item.expense_ledger_id || Ledger.setting(user, 'ledger.purchase_expense'); }

// ---------------------------------------------------------------- requests
function dtReqLines_(id) { return Store.find('purchase.purchase_request_line', function (l) { return l.purchase_request_id === id; }).sort(function (a, b) { return a.line_no - b.line_no; }); }
function dtToBuy_(l) { return Math.max(0, dtNum_(l.qty) - dtNum_(l.issued_qty) - dtNum_(l.ordered_qty) - dtNum_(l.closed_qty)); }
function dtReqDone_(l) { return dtToBuy_(l) <= 1e-9; }
function dtSeesAllRequests_(user) { return user.can('purchase.purchase_order.create') || user.can('purchase.purchase_request.issue') || user.can('wf.approval_request.approve') || user.level === 'L1'; }

function apiRequests_(p, user) {
  var names = dtNames_(), all = dtSeesAllRequests_(user);
  var rows = Store.find('purchase.purchase_request', function (r) { return r.company_id === user.companyId && (all || r.requested_by === user.id || r.created_by === user.id); });
  if (p.status) rows = rows.filter(function (r) { return p.status === 'open' ? ['draft', 'awaiting_approval', 'approved', 'part_done'].indexOf(r.status) >= 0 : r.status === p.status; });
  var q = String(p.q || '').toLowerCase();
  return rows.map(function (r) {
    return { id: r.id, no: r.pr_no, date: r.request_date, by: names[r.requested_by], dept: r.department_code, source: r.source, value: dtNum_(r.estimated_value), status: r.status, archived: !!r._archived };
  }).filter(function (r) { return !q || (r.no + ' ' + r.by).toLowerCase().indexOf(q) >= 0; })
    .sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

function dtRequestLookups_(user) {
  var loc = dtMainStore_(user);
  var bal = {}; Store.find('purchase.stock_balance', function (b) { return b.location_id === loc; }).forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + dtNum_(b.on_hand) - dtNum_(b.reserved); });
  return {
    items: Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status !== 'inactive'; }).map(function (i) {
      return { id: i.id, name: i.name, code: i.code, uom: i.base_uom, stocked: dtBool_(i.is_stocked), available: dtBool_(i.is_stocked) ? Ledger.r2(bal[i.id] || 0) : null, rate: dtNum_(i.last_purchase_rate) };
    }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }),
    myDept: dtUserDept_(user)
  };
}

function apiRequestGet_(p, user) {
  var out = dtRequestLookups_(user);
  out.canIssue = user.can('purchase.purchase_request.issue'); out.canBuy = user.can('purchase.purchase_order.create'); out.canQuote = user.can('purchase.supplier_quote.create');
  out.minQuotes = dtPSetting_(user, 'purchase.min_quotes', 3); out.quotesAbove = dtPSetting_(user, 'purchase.quotes_above', 50000);
  if (!p.id) return out;
  var r = Store.get('purchase.purchase_request', p.id); if (!r) throw new DtError('not_found', 'Not found');
  if (!dtSeesAllRequests_(user) && r.requested_by !== user.id && r.created_by !== user.id) throw new DtError('no_access', 'msg.no_access');
  var items = dtItemsById_(), names = dtNames_(), avail = {}; out.items.forEach(function (i) { avail[i.id] = i.available; });
  var lines = dtReqLines_(r.id);
  var quotes = Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === r.id && q.status !== 'withdrawn'; });
  var low = quotes.reduce(function (m, q) { return m === null || dtNum_(q.landed_value) < m ? dtNum_(q.landed_value) : m; }, null);
  var appr = r.approval_id ? Store.get('wf.approval_request', r.approval_id) : null;
  out.request = {
    id: r.id, version: r.version, no: r.pr_no, date: r.request_date, by: names[r.requested_by], byMe: r.requested_by === user.id, dept: r.department_code, source: r.source,
    neededBy: r.needed_by, reason: r.reason, value: dtNum_(r.estimated_value), status: r.status, archived: !!r._archived,
    waitingFor: appr && appr.status === 'submitted' ? Store.find('wf.approval_step', function (s) { return s.approval_request_id === appr.id && !s.decision; }).map(function (s) { return names[s.assignee_user_id]; }) : [],
    lines: lines.map(function (l) {
      var it = items[l.item_id] || {};
      return { id: l.id, item_id: l.item_id, item: it.name, uom: l.uom_code, qty: dtNum_(l.qty), rate: dtNum_(l.estimated_rate), purpose: l.purpose, stocked: dtBool_(it.is_stocked),
        available: avail[l.item_id], issued: dtNum_(l.issued_qty), ordered: dtNum_(l.ordered_qty), closed: dtNum_(l.closed_qty), toBuy: dtToBuy_(l) };
    }),
    quotes: quotes.map(function (q) {
      var ql = Store.find('purchase.supplier_quote_line', function (x) { return x.supplier_quote_id === q.id; });
      return { id: q.id, vendor: dtParty_(q.vendor_party_id).name, vendorId: q.vendor_party_id, ref: q.quote_ref, date: q.quote_date, validUntil: q.valid_until, days: q.delivery_days,
        freight: dtNum_(q.freight), value: dtNum_(q.taxable_value), landed: dtNum_(q.landed_value), lowest: dtNum_(q.landed_value) === low, status: q.status, reason: q.choice_reason,
        lines: ql.map(function (x) { return { request_line_id: x.request_line_id, item_id: x.item_id, item: (items[x.item_id] || {}).name, qty: dtNum_(x.qty), rate: dtNum_(x.rate), discount_pct: dtNum_(x.discount_pct) }; }) };
    }).sort(function (a, b) { return a.landed - b.landed; }),
    orders: Store.find('purchase.purchase_order', function (o) { return o.purchase_request_id === r.id; }).map(function (o) { return { id: o.id, no: o.po_no, vendor: dtParty_(o.vendor_party_id).name, total: dtNum_(o.total_value), status: o.status }; })
  };
  return out;
}

/** Value that needs approval: what has to be bought for things not kept in stock (stock items follow the stock plan). */
function dtReqApprovalValue_(lines, items) {
  return Ledger.r2(lines.reduce(function (s, l) { var it = items[l.item_id] || {}; return s + (dtBool_(it.is_stocked) ? 0 : dtNum_(l.qty) * dtNum_(l.estimated_rate)); }, 0));
}

function apiRequestSave_(p, user) {
  var r = p.id ? Store.get('purchase.purchase_request', p.id) : null;
  if (p.id && !r) throw new DtError('not_found', 'Not found');
  if (r && r.status !== 'draft') throw new DtError('invalid', 'This request is already ' + r.status.replace('_', ' '));
  if (r && r.requested_by !== user.id && r.created_by !== user.id) throw new DtError('no_access', 'msg.no_access');
  var items = dtItemsById_(), errs = [];
  var lines = (p.lines || []).filter(function (l) { return l.item_id && dtNum_(l.qty) > 0; });
  if (!lines.length) errs.push({ field: 'lines', message: 'Add at least one item' });
  lines.forEach(function (l) { if (!items[l.item_id]) errs.push({ field: 'lines', message: 'Unknown item' }); });
  var source = ['department', 'production_store', 'reorder_level'].indexOf(p.source) >= 0 ? p.source : 'department';
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var dept = p.department_code || dtUserDept_(user);
  var res = {};
  Tx.run('request_save', user, function (tx) {
    var date = dtDay_(p.request_date);
    var head = { request_date: date, requested_by: r ? r.requested_by : user.id, department_code: dept, source: source, needed_by: p.needed_by || '', reason: p.reason || '', status: 'draft' };
    if (!r) { head.pr_no = Numbers.next(tx, user, 'purchase_request', date); head.estimated_value = 0; r = tx.insert('purchase.purchase_request', head); }
    else { tx.update('purchase.purchase_request', r.id, head, p.version); dtReqLines_(r.id).forEach(function (l) { tx.update('purchase.purchase_request_line', l.id, { deleted_at: new Date() }); }); }
    var rows = lines.map(function (l, i) {
      var it = items[l.item_id];
      return tx.insert('purchase.purchase_request_line', { purchase_request_id: r.id, line_no: i + 1, item_id: it.id, qty: dtNum_(l.qty), uom_code: it.base_uom,
        estimated_rate: l.rate !== undefined && l.rate !== '' ? dtNum_(l.rate) : dtNum_(it.last_purchase_rate), purpose: l.purpose || '', issued_qty: 0, ordered_qty: 0, closed_qty: 0 });
    });
    var value = Ledger.r2(rows.reduce(function (s, l) { return s + dtNum_(l.qty) * dtNum_(l.estimated_rate); }, 0));
    tx.update('purchase.purchase_request', r.id, { estimated_value: value });
    res.id = r.id;
    if (p.submit) res.result = dtRequestSubmit_(tx, user, Object.assign({}, r, { estimated_value: value, department_code: dept }), rows, items);
  });
  var out = apiRequestGet_({ id: res.id }, user);
  out.result = res.result;
  return out;
}

function dtReqHash_(r, lines) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([r.id, lines.map(function (l) { return [l.item_id, dtNum_(l.qty), dtNum_(l.estimated_rate)]; })]))); }

function dtRequestSubmit_(tx, user, r, lines, items) {
  var value = dtReqApprovalValue_(lines, items), rule = dtAmountRule_(user, 'purchase_request'), need = rule.need(value);
  if (value > 0 && !dtMayDecide_(user, need)) {
    var req = dtRaiseApprovalFor_(tx, user, rule.tt, { table: 'purchase.purchase_request', id: r.id, no: r.pr_no, total: value, hash: dtReqHash_(r, lines), link: 'request' }, value, need, r.department_code);
    tx.update('purchase.purchase_request', r.id, { status: 'awaiting_approval', approval_id: req.id });
    return { status: 'awaiting_approval', approvers: req._names };
  }
  tx.update('purchase.purchase_request', r.id, { status: 'approved' });
  return { status: 'approved' };
}

function apiRequestCancel_(p, user) {
  var r = Store.get('purchase.purchase_request', p.id); if (!r) throw new DtError('not_found', 'Not found');
  if (['draft', 'awaiting_approval', 'approved'].indexOf(r.status) < 0) throw new DtError('invalid', 'Material was already given or ordered: close the lines that are no longer needed instead');
  if (r.requested_by !== user.id && !user.can('purchase.purchase_order.create')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('request_cancel', user, function (tx) {
    Store.find('wf.approval_request', function (a) { return a.source_id === r.id && a.status === 'submitted'; }).forEach(function (a) { tx.update('wf.approval_request', a.id, { status: 'withdrawn', closed_at: new Date() }); });
    tx.update('purchase.purchase_request', r.id, { status: 'cancelled' }, p.version);
    tx.log('purchase.purchase_request', r.id, 'cancel', p.reason || '');
  });
  return apiRequestGet_({ id: r.id }, user);
}

/** Recompute a request's status from its lines (inside a save; pass the lines as they will be). */
function dtRequestStatus_(tx, r, lines) {
  if (['approved', 'part_done', 'done'].indexOf(r.status) < 0) return;
  var anyDone = lines.some(function (l) { return dtNum_(l.issued_qty) + dtNum_(l.ordered_qty) + dtNum_(l.closed_qty) > 0; });
  var all = lines.every(dtReqDone_);
  var st = all ? 'done' : anyDone ? 'part_done' : 'approved';
  if (st !== r.status) tx.update('purchase.purchase_request', r.id, { status: st });
}

/** Store: one request of everything at or below its reorder level (counting what is already on order). */
function apiRequestReorder_(p, user) {
  var loc = dtMainStore_(user), items = Store.find('mdm.item', function (i) { return dtBool_(i.is_stocked) && i.status !== 'inactive' && dtNum_(i.reorder_level) > 0; });
  var onOrder = {};
  Store.find('purchase.purchase_order', function (o) { return ['draft', 'awaiting_approval', 'approved', 'part_received'].indexOf(o.status) >= 0; }).forEach(function (o) {
    Store.find('purchase.po_line', function (l) { return l.purchase_order_id === o.id; }).forEach(function (l) { onOrder[l.item_id] = (onOrder[l.item_id] || 0) + Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty)); });
  });
  Store.find('purchase.purchase_request', function (r) { return ['draft', 'awaiting_approval', 'approved', 'part_done'].indexOf(r.status) >= 0; }).forEach(function (r) {
    dtReqLines_(r.id).forEach(function (l) { onOrder[l.item_id] = (onOrder[l.item_id] || 0) + dtToBuy_(l); });
  });
  var bal = {}; Store.find('purchase.stock_balance', function (b) { return b.location_id === loc; }).forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + dtNum_(b.on_hand) - dtNum_(b.reserved); });
  var lines = items.filter(function (i) { return (bal[i.id] || 0) + (onOrder[i.id] || 0) <= dtNum_(i.reorder_level) + 1e-9; }).map(function (i) {
    var q = dtNum_(i.reorder_qty) || Math.max(1, dtNum_(i.reorder_level) * 2 - (bal[i.id] || 0) - (onOrder[i.id] || 0));
    return { item_id: i.id, qty: q, purpose: 'Below reorder level (' + Ledger.r2(bal[i.id] || 0) + ' left)' };
  });
  if (!lines.length) return { none: true };
  return apiRequestSave_({ source: 'reorder_level', department_code: 'D4', reason: 'Reorder level', lines: lines, submit: true }, user);
}

// ---------------------------------------------------------------- store issues
function apiIssuesPending_(p, user) {
  var loc = dtMainStore_(user), items = dtItemsById_(), names = dtNames_();
  var bal = {}; Store.find('purchase.stock_balance', function (b) { return b.location_id === loc; }).forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + dtNum_(b.on_hand) - dtNum_(b.reserved); });
  return Store.find('purchase.purchase_request', function (r) { return ['approved', 'part_done'].indexOf(r.status) >= 0; }).map(function (r) {
    var lines = dtReqLines_(r.id).filter(function (l) { return dtBool_((items[l.item_id] || {}).is_stocked) && dtToBuy_(l) > 0 && (bal[l.item_id] || 0) > 1e-9; }).map(function (l) {   // only what the store can give now
      var left = dtToBuy_(l), have = Math.max(0, Ledger.r2(bal[l.item_id] || 0));
      return { lineId: l.id, item: items[l.item_id].name, uom: l.uom_code, asked: dtNum_(l.qty), issued: dtNum_(l.issued_qty), left: left, available: have, canGive: Math.min(left, have) };
    });
    return { id: r.id, no: r.pr_no, date: r.request_date, by: names[r.requested_by], source: r.source, neededBy: r.needed_by, lines: lines };
  }).filter(function (r) { return r.lines.length; });
}

function apiIssueCreate_(p, user) {
  if (user.modules.X1 === false) throw new DtError('module_off', 'msg.module_off');
  var r = Store.get('purchase.purchase_request', p.requestId); if (!r) throw new DtError('not_found', 'Not found');
  if (['approved', 'part_done'].indexOf(r.status) < 0) throw new DtError('invalid', 'This request is ' + r.status.replace('_', ' '));
  var lines = dtReqLines_(r.id), items = dtItemsById_(), loc = dtMainStore_(user), want = [];
  (p.lines || []).forEach(function (x) {
    var l = lines.filter(function (y) { return y.id === x.lineId; })[0], q = dtNum_(x.qty);
    if (!l || q <= 0) return;
    if (q > dtToBuy_(l) + 1e-9) throw new DtError('invalid', 'invalid', [{ field: 'qty', message: items[l.item_id].name + ': only ' + dtToBuy_(l) + ' still asked for' }]);
    want.push({ l: l, q: q, it: items[l.item_id] });
  });
  if (!want.length) throw new DtError('invalid', 'Enter how much you are giving');
  var res = {};
  Tx.run('store_issue', user, function (tx) {
    var date = dtDay_(p.date), value = 0, byLedger = {};
    var moves = Stock.move(tx, user, want.map(function (w) {
      return { movement_type: r.source === 'production_store' ? 'issue_production' : 'issue_internal', date: date, item_id: w.it.id, location_id: loc, qty_out: w.q, source_table: 'purchase.purchase_request', source_id: r.id };
    }));
    want.forEach(function (w, i) {
      var v = -dtNum_(moves[i].value); value += v;
      var led = dtStockLedger_(user, w.it); byLedger[led] = Ledger.r2((byLedger[led] || 0) + v);
      w.l.issued_qty = dtNum_(w.l.issued_qty) + w.q;
      tx.update('purchase.purchase_request_line', w.l.id, { issued_qty: w.l.issued_qty });
    });
    value = Ledger.r2(value);
    if (value > 0) {
      var jl = [{ ledger_id: Ledger.setting(user, 'ledger.consumption'), debit: value, line_narration: 'Department ' + r.department_code }];
      Object.keys(byLedger).forEach(function (k) { jl.push({ ledger_id: k, credit: byLedger[k] }); });
      Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.stock_ledger', sourceId: moves[0].id, module: 'X1', narration: 'Material given against ' + r.pr_no, lines: jl });
    }
    dtRequestStatus_(tx, r, lines);
    res.value = value; res.given = want.map(function (w) { return { item: w.it.name, qty: w.q }; });
  });
  return { result: res, pending: apiIssuesPending_({}, user) };
}

// ---------------------------------------------------------------- quotes and buying
/** What Purchase still has to buy: approved request lines not issued, ordered or closed. */
function apiToBuy_(p, user) {
  var items = dtItemsById_(), names = dtNames_(), loc = dtMainStore_(user);
  var bal = {}; Store.find('purchase.stock_balance', function (b) { return b.location_id === loc; }).forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + dtNum_(b.on_hand) - dtNum_(b.reserved); });
  return Store.find('purchase.purchase_request', function (r) { return ['approved', 'part_done'].indexOf(r.status) >= 0; }).map(function (r) {
    var lines = dtReqLines_(r.id).filter(function (l) { return dtToBuy_(l) > 0; });
    return { id: r.id, no: r.pr_no, by: names[r.requested_by], dept: r.department_code, source: r.source, neededBy: r.needed_by,
      quotes: Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === r.id && q.status !== 'withdrawn'; }).length,
      lines: lines.map(function (l) { var it = items[l.item_id] || {}; return { id: l.id, item: it.name, qty: dtToBuy_(l), uom: l.uom_code, rate: dtNum_(l.estimated_rate), inStock: dtBool_(it.is_stocked) ? Ledger.r2(bal[l.item_id] || 0) : null }; }),
      value: Ledger.r2(lines.reduce(function (s, l) { return s + dtToBuy_(l) * dtNum_(l.estimated_rate); }, 0)) };
  }).filter(function (r) { return r.lines.length; });
}

function apiVendorList_(user) {
  return Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; }).map(function (v) {
    var pt = dtParty_(v.party_id);
    return { id: pt.id, name: pt.name, city: (dtBillAddr_(pt.id) || {}).city || '', status: v.status, verified: pt.verification === 'verified', gstin: pt.gstin || '' };
  }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
}

function apiQuoteSave_(p, user) {
  var r = Store.get('purchase.purchase_request', p.requestId); if (!r) throw new DtError('not_found', 'Not found');
  if (['approved', 'part_done'].indexOf(r.status) < 0) throw new DtError('invalid', 'Quotes are taken for approved requests');
  var v = dtVendorByParty_(p.vendorPartyId); if (!v) throw new DtError('invalid', 'invalid', [{ field: 'vendor', message: 'Pick a vendor' }]);
  if (Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === r.id && q.vendor_party_id === p.vendorPartyId && q.status !== 'withdrawn'; }).length && !p.id)
    throw new DtError('invalid', 'invalid', [{ field: 'vendor', message: 'This vendor already quoted on this request: change that quote instead' }]);
  var rl = {}; dtReqLines_(r.id).forEach(function (l) { rl[l.id] = l; });
  var lines = (p.lines || []).filter(function (l) { return rl[l.request_line_id] && dtNum_(l.rate) > 0; });
  if (!lines.length) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: 'Enter the rate for at least one item' }]);
  var res = {};
  Tx.run('quote_save', user, function (tx) {
    var taxable = Ledger.r2(lines.reduce(function (s, l) { var q = dtNum_(l.qty) || dtToBuy_(rl[l.request_line_id]); return s + Ledger.r2(q * dtNum_(l.rate) * (1 - dtNum_(l.discount_pct) / 100)); }, 0));
    var head = { purchase_request_id: r.id, vendor_party_id: p.vendorPartyId, quote_ref: p.quote_ref || '', quote_date: dtDay_(p.quote_date), valid_until: p.valid_until || '',
      delivery_days: p.delivery_days || '', freight: dtNum_(p.freight), payment_term_id: p.payment_term_id || v.payment_term_id || '', taxable_value: taxable,
      landed_value: Ledger.r2(taxable + dtNum_(p.freight)), status: 'received', choice_reason: '' };
    var q;
    if (p.id) { q = Store.get('purchase.supplier_quote', p.id); tx.update('purchase.supplier_quote', q.id, head); Store.find('purchase.supplier_quote_line', function (x) { return x.supplier_quote_id === q.id; }).forEach(function (x) { tx.update('purchase.supplier_quote_line', x.id, { deleted_at: new Date() }); }); }
    else q = tx.insert('purchase.supplier_quote', head);
    lines.forEach(function (l) {
      var x = rl[l.request_line_id];
      tx.insert('purchase.supplier_quote_line', { supplier_quote_id: q.id, request_line_id: x.id, item_id: x.item_id, qty: dtNum_(l.qty) || dtToBuy_(x), rate: dtNum_(l.rate), discount_pct: dtNum_(l.discount_pct) });
    });
    res.id = q.id;
  });
  return apiRequestGet_({ id: r.id }, user);
}

// ---------------------------------------------------------------- purchase orders
function dtPoLines_(id) { return Store.find('purchase.po_line', function (l) { return l.purchase_order_id === id; }).sort(function (a, b) { return a.line_no - b.line_no; }); }
function dtPoHash_(o, lines) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([o.id, o.vendor_party_id, dtNum_(o.total_value), lines.map(function (l) { return [l.item_id, dtNum_(l.qty), dtNum_(l.rate), dtNum_(l.discount_pct)]; })])));
}

function apiPos_(p, user) {
  var rows = Store.find('purchase.purchase_order', function (o) { return o.company_id === user.companyId; });
  if (p.status === 'open') rows = rows.filter(function (o) { return ['draft', 'awaiting_approval', 'approved', 'part_received'].indexOf(o.status) >= 0; });
  else if (p.status) rows = rows.filter(function (o) { return o.status === p.status; });
  var q = String(p.q || '').toLowerCase();
  return rows.map(function (o) { return { id: o.id, no: o.po_no, date: o.po_date, vendor: dtParty_(o.vendor_party_id).name, total: dtNum_(o.total_value), status: o.status, archived: !!o._archived }; })
    .filter(function (o) { return !q || (o.no + ' ' + o.vendor).toLowerCase().indexOf(q) >= 0; })
    .sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

function apiPoGet_(p, user) {
  var out = { vendors: apiVendorList_(user), items: dtRequestLookups_(user).items, canCreate: user.can('purchase.purchase_order.create'), canCancel: user.can('purchase.purchase_order.cancel'),
    canShortClose: user.can('purchase.purchase_order.short_close'), terms: Store.all('mdm.payment_term').map(function (t) { return { id: t.id, name: t.name, days: dtNum_(t.days) }; }),
    quotesAbove: dtPSetting_(user, 'purchase.quotes_above', 50000), minQuotes: dtPSetting_(user, 'purchase.min_quotes', 3) };
  var rule = dtAmountRule_(user, 'purchase_order'), mine = rule.rules.filter(function (r) { return r.authority_level === user.level; })[0];
  out.myLimit = user.level === 'L1' ? null : mine ? dtNum_(mine.limit_value) : 0;
  if (!p.id) return out;
  var o = Store.get('purchase.purchase_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  var items = dtItemsById_(), names = dtNames_(), pt = dtParty_(o.vendor_party_id);
  var appr = o.approval_id ? Store.get('wf.approval_request', o.approval_id) : null;
  var co = Store.get('mdm.company', user.companyId) || {}, br = Store.get('mdm.branch', o.branch_id) || Store.all('mdm.branch')[0] || {};
  out.order = { id: o.id, version: o.version, no: o.po_no, date: o.po_date, type: o.po_type, vendor: pt.name, vendorId: pt.id, vendorGstin: pt.gstin || '', vendorAddr: dtBillAddr_(pt.id) || {},
    requestId: o.purchase_request_id, quoteId: o.supplier_quote_id, expected: o.expected_date, taxable: dtNum_(o.taxable_value), tax: dtNum_(o.tax_total), total: dtNum_(o.total_value),
    note: o.quotes_note, status: o.status, archived: !!o._archived, createdByMe: o.created_by === user.id, by: names[o.created_by],
    company: { name: co.trade_name || co.legal_name, gstin: br.gstin || '', addr: [br.address_line1, br.city, br.pin_code].filter(Boolean).join(', ') },
    term: (Store.get('mdm.payment_term', o.payment_term_id) || {}).name,
    waitingFor: appr && appr.status === 'submitted' ? Store.find('wf.approval_step', function (s) { return s.approval_request_id === appr.id && !s.decision; }).map(function (s) { return names[s.assignee_user_id]; }) : [],
    approval: appr ? appr.status : null,
    lines: dtPoLines_(o.id).map(function (l) {
      var it = items[l.item_id] || {}, tc = dtTaxCode_(l.tax_code_id);
      return { id: l.id, item_id: l.item_id, item: it.name, hsn: it.hsn_sac, uom: l.uom_code, qty: dtNum_(l.qty), rate: dtNum_(l.rate), discount_pct: dtNum_(l.discount_pct), net: dtNum_(l.net_rate),
        gst: dtNum_(tc.gst_rate), amount: Ledger.r2(dtNum_(l.qty) * dtNum_(l.net_rate)), received: dtNum_(l.received_qty), accepted: dtNum_(l.accepted_qty), rejected: dtNum_(l.rejected_qty), billed: dtNum_(l.billed_qty) };
    }),
    receipts: Store.find('purchase.goods_receipt', function (g) { return g.purchase_order_id === o.id; }).map(function (g) { return { id: g.id, no: g.grn_no, date: g.received_on, status: g.status }; }),
    bills: Store.find('purchase.supplier_bill', function (b) { return b.purchase_order_id === o.id; }).map(function (b) { return { id: b.id, no: b.bill_no, vendorNo: b.vendor_bill_no, total: dtNum_(b.total_value), status: b.status }; }) };
  return out;
}

/**
 * Save a draft order: from a chosen quote (vendor and rates come from it), from request lines, or typed directly.
 * p: {id?, version?, requestId?, quoteId?, vendorPartyId, po_type, expected_date, payment_term_id, quotes_note, lines:[{item_id, qty, rate, discount_pct, request_line_id?}], submit?}
 */
function apiPoSave_(p, user) {
  var o = p.id ? Store.get('purchase.purchase_order', p.id) : null;
  if (p.id && !o) throw new DtError('not_found', 'Not found');
  if (o && o.status !== 'draft') throw new DtError('invalid', 'This order is already ' + o.status.replace('_', ' '));
  var items = dtItemsById_(), errs = [], date = dtDay_(p.po_date), quote = null, req = null;
  if (p.quoteId) {
    quote = Store.get('purchase.supplier_quote', p.quoteId); if (!quote) throw new DtError('not_found', 'Quote not found');
    p.vendorPartyId = quote.vendor_party_id; p.requestId = quote.purchase_request_id;
    if (!p.lines || !p.lines.length) p.lines = Store.find('purchase.supplier_quote_line', function (x) { return x.supplier_quote_id === quote.id; })
      .map(function (x) { return { item_id: x.item_id, qty: dtNum_(x.qty), rate: dtNum_(x.rate), discount_pct: dtNum_(x.discount_pct), request_line_id: x.request_line_id }; });
  }
  if (p.requestId) {
    req = Store.get('purchase.purchase_request', p.requestId);
    var okSt = ['approved', 'part_done'].concat(o && o.purchase_request_id === p.requestId ? ['done'] : []);   // re-saving a draft that already holds the request
    if (!req || okSt.indexOf(req.status) < 0) throw new DtError('invalid', 'The request is not approved');
  }
  var pt = dtParty_(p.vendorPartyId), v = dtVendorByParty_(p.vendorPartyId);
  if (!v) errs.push({ field: 'vendor', message: 'Pick a vendor' });
  else {
    if (v.status !== 'active') errs.push({ field: 'vendor', message: 'This vendor is ' + v.status });
    if (pt.verification !== 'verified') errs.push({ field: 'vendor', message: pt.name + ' is not verified yet: Accounts must verify the party first' });
  }
  var rl = {}; if (req) dtReqLines_(req.id).forEach(function (l) { rl[l.id] = l; });
  // what this draft already holds against the request, so a re-save does not count it twice
  var held = {}; if (o) dtPoLines_(o.id).forEach(function (l) { if (l.request_line_id) held[l.request_line_id] = (held[l.request_line_id] || 0) + dtNum_(l.qty); });
  var lines = (p.lines || []).filter(function (l) { return l.item_id && dtNum_(l.qty) > 0; });
  if (!lines.length) errs.push({ field: 'lines', message: 'Add at least one item' });
  var calc = lines.map(function (l) {
    var it = items[l.item_id];
    if (!it) { errs.push({ field: 'lines', message: 'Unknown item' }); return null; }
    var t = Tax.forItem(it, date);
    if (t.error) { errs.push({ field: 'lines', message: t.error }); return null; }
    if (l.request_line_id) {
      var x = rl[l.request_line_id];
      if (!x) errs.push({ field: 'lines', message: it.name + ' is not on this request' });
      else if (dtNum_(l.qty) > dtToBuy_(x) + (held[x.id] || 0) + 1e-9) errs.push({ field: 'lines', message: it.name + ': only ' + (dtToBuy_(x) + (held[x.id] || 0)) + ' still to buy' });
    }
    if (!(dtNum_(l.rate) > 0)) errs.push({ field: 'lines', message: it.name + ': enter the rate' });
    var net = dtR4_(dtNum_(l.rate) * (1 - dtNum_(l.discount_pct) / 100));
    return { l: l, it: it, tc: t.tc, net: net, taxable: Ledger.r2(dtNum_(l.qty) * net) };
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var intra = dtVendorState_(pt.id) === dtBranchState_(user) || !dtVendorState_(pt.id);
  var res = {};
  Tx.run('po_save', user, function (tx) {
    var taxable = 0, tax = 0;
    calc.forEach(function (c) { c.g = dtGst_(c.taxable, c.tc, intra, false); taxable += c.taxable; tax += c.g.total; });
    taxable = Ledger.r2(taxable); tax = Ledger.r2(tax);
    var allService = calc.every(function (c) { return !dtBool_(c.it.is_stocked) && c.it.kind === 'service'; });
    var head = { po_date: date, po_type: p.po_type || (allService ? 'service' : 'standard'), vendor_party_id: pt.id, purchase_request_id: req ? req.id : '', supplier_quote_id: quote ? quote.id : '',
      deliver_to_location_id: p.location_id || dtMainStore_(user), expected_date: p.expected_date || '', payment_term_id: p.payment_term_id || (quote && quote.payment_term_id) || v.payment_term_id,
      vendor_state_code: dtVendorState_(pt.id), taxable_value: taxable, tax_total: tax, total_value: Ledger.r2(taxable + tax), quotes_note: p.quotes_note || '', status: 'draft' };
    if (!o) { head.po_no = Numbers.next(tx, user, 'purchase_order', date); o = tx.insert('purchase.purchase_order', head); }
    else {
      tx.update('purchase.purchase_order', o.id, head, p.version);
      dtPoLines_(o.id).forEach(function (l) {
        if (l.request_line_id && rl[l.request_line_id]) { rl[l.request_line_id].ordered_qty = dtNum_(rl[l.request_line_id].ordered_qty) - dtNum_(l.qty); }
        tx.update('purchase.po_line', l.id, { deleted_at: new Date() });
      });
    }
    calc.forEach(function (c, i) {
      tx.insert('purchase.po_line', { purchase_order_id: o.id, line_no: i + 1, item_id: c.it.id, description: c.it.name, qty: dtNum_(c.l.qty), uom_code: c.it.purchase_uom || c.it.base_uom,
        rate: dtNum_(c.l.rate), discount_pct: dtNum_(c.l.discount_pct), net_rate: c.net, tax_code_id: c.tc.id, request_line_id: c.l.request_line_id || '',
        received_qty: 0, accepted_qty: 0, rejected_qty: 0, billed_qty: 0 });
      if (c.l.request_line_id) { var x = rl[c.l.request_line_id]; x.ordered_qty = dtNum_(x.ordered_qty) + dtNum_(c.l.qty); }
    });
    if (req) {
      var rlines = Object.keys(rl).map(function (k) { return rl[k]; });
      rlines.forEach(function (x) { tx.update('purchase.purchase_request_line', x.id, { ordered_qty: Math.max(0, dtNum_(x.ordered_qty)) }); });
      dtRequestStatus_(tx, req, rlines);
    }
    if (quote) {
      Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === quote.purchase_request_id && q.status !== 'withdrawn'; }).forEach(function (q) {
        tx.update('purchase.supplier_quote', q.id, { status: q.id === quote.id ? 'chosen' : 'not_chosen', choice_reason: q.id === quote.id ? (p.quotes_note || '') : '' });
      });
    }
    res.id = o.id;
  });
  if (p.submit) return apiPoSubmit_({ id: res.id }, user);
  return apiPoGet_({ id: res.id }, user);
}

/**
 * Send the order for approval, or approve it at once when it is within the sender's own limit.
 * Above the quotes limit fewer quotes than required, or a quote other than the lowest landed cost, needs a reason and at least the manager (L2).
 */
function apiPoSubmit_(p, user) {
  var o = Store.get('purchase.purchase_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  if (o.status !== 'draft') throw new DtError('invalid', 'This order is already ' + o.status.replace('_', ' '));
  var lines = dtPoLines_(o.id), total = dtNum_(o.total_value), exception = [];
  var above = dtPSetting_(user, 'purchase.quotes_above', 50000), minQ = dtPSetting_(user, 'purchase.min_quotes', 3);
  if (dtNum_(o.taxable_value) > above && minQ > 0) {
    var quotes = o.purchase_request_id ? Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === o.purchase_request_id && q.status !== 'withdrawn'; }) : [];
    if (quotes.length < minQ) exception.push('Only ' + quotes.length + ' quote(s); ' + minQ + ' are needed above ₹' + above.toLocaleString('en-IN'));
    if (o.supplier_quote_id && quotes.length) {
      var low = Math.min.apply(null, quotes.map(function (q) { return dtNum_(q.landed_value); })), mine = Store.get('purchase.supplier_quote', o.supplier_quote_id);
      if (mine && dtNum_(mine.landed_value) > low + 0.005) exception.push('Not the lowest quote (₹' + low.toFixed(2) + ' was lower)');
    }
  }
  if (exception.length && !String(o.quotes_note || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'quotes_note', message: exception.join('. ') + '. Say why.' }]);
  var rule = dtAmountRule_(user, 'purchase_order'), need = rule.need(total);
  if (exception.length) need = dtHigher_(need, 'L2');
  var out = {};
  Tx.run('po_submit', user, function (tx) {
    if (!dtMayDecide_(user, need)) {
      var req = dtRaiseApprovalFor_(tx, user, rule.tt, { table: 'purchase.purchase_order', id: o.id, no: o.po_no, total: total, hash: dtPoHash_(o, lines), link: 'buy' }, total, need, 'D4', exception.join('. '));
      tx.update('purchase.purchase_order', o.id, { status: 'awaiting_approval', approval_id: req.id });
      out.result = { status: 'awaiting_approval', approvers: req._names };
    } else {
      dtPoApproved_(tx, o, lines);
      out.result = { status: 'approved' };
    }
  });
  var r = apiPoGet_({ id: o.id }, user); r.result = out.result; return r;
}
function dtPoApproved_(tx, o, lines) {
  tx.update('purchase.purchase_order', o.id, { status: 'approved' });
  lines.forEach(function (l) { tx.update('mdm.item', l.item_id, { last_purchase_rate: dtNum_(l.net_rate) }); });
}

function apiPoCancel_(p, user) {
  var o = Store.get('purchase.purchase_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  var lines = dtPoLines_(o.id);
  if (['draft', 'awaiting_approval', 'approved'].indexOf(o.status) < 0 || lines.some(function (l) { return dtNum_(l.received_qty) > 0; })) throw new DtError('invalid', 'Goods were received against this order: close it short instead');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  Tx.run('po_cancel', user, function (tx) {
    dtPoReleaseRequest_(tx, o, lines, function (l) { return dtNum_(l.qty); });
    Store.find('wf.approval_request', function (a) { return a.source_id === o.id && a.status === 'submitted'; }).forEach(function (a) { tx.update('wf.approval_request', a.id, { status: 'withdrawn', closed_at: new Date() }); });
    tx.update('purchase.purchase_order', o.id, { status: 'cancelled' }, p.version);
    tx.log('purchase.purchase_order', o.id, 'cancel', p.reason);
  });
  return apiPoGet_({ id: o.id }, user);
}
/** Give back to the request what an order will no longer bring (qtyOf(line) per order line). */
function dtPoReleaseRequest_(tx, o, lines, qtyOf) {
  if (!o.purchase_request_id) return;
  var req = Store.get('purchase.purchase_request', o.purchase_request_id), rl = {}; dtReqLines_(req.id).forEach(function (l) { rl[l.id] = l; });
  lines.forEach(function (l) { var x = rl[l.request_line_id]; if (x) { x.ordered_qty = Math.max(0, dtNum_(x.ordered_qty) - qtyOf(l)); tx.update('purchase.purchase_request_line', x.id, { ordered_qty: x.ordered_qty }); } });
  if (req.status === 'done') req = Object.assign({}, req, { status: 'part_done' });
  dtRequestStatus_(tx, req, Object.keys(rl).map(function (k) { return rl[k]; }));
}

/** Accept less than ordered: the rest is no longer expected. */
function apiPoShortClose_(p, user) {
  var o = Store.get('purchase.purchase_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  if (['approved', 'part_received', 'received'].indexOf(o.status) < 0) throw new DtError('invalid', 'This order is ' + o.status.replace('_', ' '));
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  var lines = dtPoLines_(o.id);
  if (lines.some(function (l) { return dtNum_(l.received_qty) - dtNum_(l.accepted_qty) - dtNum_(l.rejected_qty) > 1e-9; })) throw new DtError('invalid', 'Goods are still being inspected');
  Tx.run('po_short_close', user, function (tx) {
    dtPoReleaseRequest_(tx, o, lines, function (l) { return Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty)); });
    lines.forEach(function (l) { if (dtNum_(l.accepted_qty) < dtNum_(l.qty)) tx.update('purchase.po_line', l.id, { qty: dtNum_(l.accepted_qty) }); });
    var billed = lines.every(function (l) { return dtNum_(l.billed_qty) >= dtNum_(l.accepted_qty) - 1e-9; });
    tx.update('purchase.purchase_order', o.id, { status: billed ? 'closed' : 'received' }, p.version);
    tx.log('purchase.purchase_order', o.id, 'short_close', p.reason);
  });
  return apiPoGet_({ id: o.id }, user);
}

/** Approval hooks used by approvals.decide for purchase documents. */
function dtApprovalSource_(table) {
  if (table === 'purchase.purchase_order') return {
    link: 'buy',
    view: function (r, user) {
      var o = Store.get('purchase.purchase_order', r.source_id) || {}, items = dtItemsById_();
      return { icon: 'shopping_bag', order: { id: o.id, no: o.po_no, customer: dtParty_(o.vendor_party_id).name, total: dtNum_(o.total_value), status: o.status },
        reason: o.quotes_note || null,
        lines: dtPoLines_(o.id).map(function (l) { return { item: (items[l.item_id] || {}).name, qty: dtNum_(l.qty), list: dtNum_(l.rate), pct: dtNum_(l.discount_pct), net: Ledger.r2(dtNum_(l.qty) * dtNum_(l.net_rate)) }; }) };
    },
    decide: function (tx, user, r, decision, comment, now) {
      var o = Store.get('purchase.purchase_order', r.source_id), lines = dtPoLines_(o.id);
      if (decision === 'approve' && dtPoHash_(o, lines) !== r.document_hash) {
        tx.update('wf.approval_request', r.id, { status: 'voided', closed_at: now }); tx.update('purchase.purchase_order', o.id, { status: 'draft' });
        return { status: 'draft', no: o.po_no, message: 'The order changed after it was sent, so it went back to draft' };
      }
      if (decision === 'approve') { tx.update('wf.approval_request', r.id, { status: 'approved', closed_at: now }); dtPoApproved_(tx, o, lines); return { status: 'approved', no: o.po_no }; }
      tx.update('wf.approval_request', r.id, { status: decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
      tx.update('purchase.purchase_order', o.id, { status: 'draft' });
      return { status: 'draft', no: o.po_no };
    }
  };
  if (table === 'purchase.purchase_request') return {
    link: 'request',
    view: function (r, user) {
      var q = Store.get('purchase.purchase_request', r.source_id) || {}, items = dtItemsById_(), names = dtNames_();
      return { icon: 'add_task', order: { id: q.id, no: q.pr_no, customer: names[q.requested_by] + ' · ' + q.department_code, total: dtNum_(r.value), status: q.status }, reason: q.reason || null,
        lines: dtReqLines_(q.id).map(function (l) { return { item: (items[l.item_id] || {}).name, qty: dtNum_(l.qty), list: dtNum_(l.estimated_rate), pct: 0, net: Ledger.r2(dtNum_(l.qty) * dtNum_(l.estimated_rate)) }; }) };
    },
    decide: function (tx, user, r, decision, comment, now) {
      var q = Store.get('purchase.purchase_request', r.source_id), lines = dtReqLines_(q.id);
      if (decision === 'approve' && dtReqHash_(q, lines) !== r.document_hash) {
        tx.update('wf.approval_request', r.id, { status: 'voided', closed_at: now }); tx.update('purchase.purchase_request', q.id, { status: 'draft' });
        return { status: 'draft', no: q.pr_no };
      }
      if (decision === 'approve') { tx.update('wf.approval_request', r.id, { status: 'approved', closed_at: now }); tx.update('purchase.purchase_request', q.id, { status: 'approved' }); return { status: 'approved', no: q.pr_no }; }
      tx.update('wf.approval_request', r.id, { status: decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
      tx.update('purchase.purchase_request', q.id, { status: decision === 'reject' ? 'rejected' : 'draft' });
      return { status: decision === 'reject' ? 'rejected' : 'draft', no: q.pr_no };
    }
  };
  throw new DtError('setup', 'No approval handler for ' + table);
}

// ---------------------------------------------------------------- goods received and inspection
function dtNeedsInspection_(user, item) { return user.modules.QC !== false && dtBool_(item.inspection_required); }
function dtPending_(l) { return dtNum_(l.received_qty) - dtNum_(l.accepted_qty) - dtNum_(l.rejected_qty); }
function dtToReceive_(l) { return Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty) - dtPending_(l)); }

function apiGrnPending_(p, user) {
  var items = dtItemsById_(), names = dtNames_();
  return Store.find('purchase.purchase_order', function (o) { return ['approved', 'part_received'].indexOf(o.status) >= 0; }).map(function (o) {
    var lines = dtPoLines_(o.id).filter(function (l) { return dtToReceive_(l) > 0; });
    return { id: o.id, no: o.po_no, date: o.po_date, expected: o.expected_date, vendor: dtParty_(o.vendor_party_id).name, type: o.po_type, mine: o.created_by === user.id, by: names[o.created_by],
      lines: lines.map(function (l) { var it = items[l.item_id] || {}; return { poLineId: l.id, item: it.name, uom: l.uom_code, ordered: dtNum_(l.qty), received: dtNum_(l.accepted_qty), left: dtToReceive_(l), inspect: dtNeedsInspection_(user, it) }; }) };
  }).filter(function (o) { return o.lines.length; });
}

/** Post accepted quantities: stock (stocked items) or expense, against goods received, bill pending. One journal per source. */
function dtPostAccepted_(tx, user, grn, parts, sourceTable, sourceId, date) {
  var byLedger = {}, total = 0, moves = [];
  parts.forEach(function (x) {
    if (x.q <= 0) return;
    var v = Ledger.r2(x.q * dtNum_(x.pl.net_rate));
    if (dtBool_(x.it.is_stocked) && user.modules.X1 !== false) {
      var mv = Stock.move(tx, user, [{ movement_type: 'receipt', date: date, item_id: x.it.id, location_id: grn.location_id, qty_in: x.q, unit_cost: dtNum_(x.pl.net_rate), source_table: 'purchase.goods_receipt', source_id: grn.id }])[0];
      if (x.gl) tx.update('purchase.grn_line', x.gl.id, { stock_ledger_id: mv.id });
      var led = dtStockLedger_(user, x.it); byLedger[led] = Ledger.r2((byLedger[led] || 0) + v);
      moves.push(mv);
    } else { var e = dtExpenseLedger_(user, x.it); byLedger[e] = Ledger.r2((byLedger[e] || 0) + v); }
    total = Ledger.r2(total + v);
  });
  if (total <= 0) return null;
  var jl = Object.keys(byLedger).map(function (k) { return { ledger_id: k, debit: byLedger[k] }; });
  jl.push({ ledger_id: Ledger.setting(user, 'ledger.grn_clearing'), credit: total, line_narration: grn.grn_no });
  return Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: sourceTable, sourceId: sourceId, module: 'C4', narration: 'Goods received ' + grn.grn_no + ' · ' + dtParty_(grn.vendor_party_id).name, lines: jl });
}

function dtPoReceiptStatus_(tx, o, lines) {
  var full = lines.every(function (l) { return dtNum_(l.accepted_qty) >= dtNum_(l.qty) - 1e-9; });
  var any = lines.some(function (l) { return dtNum_(l.received_qty) > 0; });
  var billed = full && lines.every(function (l) { return dtNum_(l.billed_qty) >= dtNum_(l.accepted_qty) - 1e-9; });
  var st = billed ? 'closed' : full ? 'received' : any ? 'part_received' : o.status;
  if (st !== o.status) tx.update('purchase.purchase_order', o.id, { status: st });
}

function apiGrnCreate_(p, user) {
  var o = Store.get('purchase.purchase_order', p.poId); if (!o) throw new DtError('not_found', 'Not found');
  if (['approved', 'part_received'].indexOf(o.status) < 0) throw new DtError('invalid', o.status === 'awaiting_approval' || o.status === 'draft' ? 'No approved order, no receipt: this order is not approved yet' : 'This order is ' + o.status.replace('_', ' '));
  if (o.created_by === user.id) throw new DtError('sod', 'You raised this order, so someone else must receive the goods');
  var items = dtItemsById_(), lines = dtPoLines_(o.id), errs = [];
  var want = (p.lines || []).map(function (x) {
    var l = lines.filter(function (y) { return y.id === x.poLineId; })[0], q = dtNum_(x.qty);
    if (!l || q <= 0) return null;
    var it = items[l.item_id], tol = dtToReceive_(l) * dtNum_(it.qty_tolerance_pct) / 100;
    if (q > dtToReceive_(l) + tol + 1e-9) errs.push({ field: 'qty', message: it.name + ': only ' + dtToReceive_(l) + ' still due on the order' });
    return { l: l, q: q, it: it };
  }).filter(Boolean);
  if (!want.length) errs.push({ field: 'qty', message: 'Enter what arrived' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var res = {};
  Tx.run('grn_create', user, function (tx) {
    var date = dtDay_(p.received_on);
    var g = tx.insert('purchase.goods_receipt', { grn_no: Numbers.next(tx, user, 'goods_receipt', date), purchase_order_id: o.id, vendor_party_id: o.vendor_party_id, received_on: date, received_by: user.id,
      location_id: o.deliver_to_location_id || dtMainStore_(user), receipt_kind: o.po_type === 'service' ? 'service_confirmation' : 'goods',
      vendor_invoice_no: p.vendor_invoice_no || '', vendor_challan_no: p.vendor_challan_no || '', vehicle_no: p.vehicle_no || '', status: 'accepted' });
    var post = [], pending = 0;
    want.forEach(function (w) {
      var insp = dtNeedsInspection_(user, w.it);
      var gl = tx.insert('purchase.grn_line', { goods_receipt_id: g.id, po_line_id: w.l.id, item_id: w.it.id, received_qty: w.q, accepted_qty: insp ? 0 : w.q, rejected_qty: 0,
        inspection: insp ? 'pending' : 'not_needed', unit_cost: dtNum_(w.l.net_rate) });
      w.l.received_qty = dtNum_(w.l.received_qty) + w.q;
      if (!insp) { w.l.accepted_qty = dtNum_(w.l.accepted_qty) + w.q; post.push({ q: w.q, pl: w.l, it: w.it, gl: gl }); } else pending++;
      tx.update('purchase.po_line', w.l.id, { received_qty: w.l.received_qty, accepted_qty: w.l.accepted_qty });
    });
    var je = dtPostAccepted_(tx, user, g, post, 'purchase.goods_receipt', g.id, date);
    tx.update('purchase.goods_receipt', g.id, { status: pending ? 'in_inspection' : 'accepted', journal_entry_id: je ? je.id : '' });
    dtPoReceiptStatus_(tx, o, lines);
    res.no = g.grn_no; res.inspection = pending;
  });
  return { result: res, pending: apiGrnPending_({}, user) };
}

function apiInspectPending_(p, user) {
  var items = dtItemsById_(), names = dtNames_();
  return Store.find('purchase.grn_line', function (l) { return l.inspection === 'pending'; }).map(function (l) {
    var g = Store.get('purchase.goods_receipt', l.goods_receipt_id) || {}, it = items[l.item_id] || {};
    var plan = []; try { plan = it.inspection_plan ? JSON.parse(it.inspection_plan) : []; } catch (e) { plan = []; }
    return { id: l.id, version: l.version, grn: g.grn_no, date: g.received_on, vendor: dtParty_(g.vendor_party_id).name, item: it.name, qty: dtNum_(l.received_qty),
      receivedBy: names[g.received_by], mine: g.received_by === user.id, plan: plan };
  });
}

function apiInspectSave_(p, user) {
  var gl = Store.get('purchase.grn_line', p.id); if (!gl) throw new DtError('not_found', 'Not found');
  if (gl.inspection !== 'pending') throw new DtError('invalid', 'Already inspected');
  var g = Store.get('purchase.goods_receipt', gl.goods_receipt_id);
  if (g.received_by === user.id) throw new DtError('sod', 'You received these goods, so someone else must inspect them');
  var acc = dtNum_(p.accepted), rej = dtNum_(p.rejected), got = dtNum_(gl.received_qty);
  if (acc < 0 || rej < 0 || Math.abs(acc + rej - got) > 1e-9) throw new DtError('invalid', 'invalid', [{ field: 'accepted', message: 'Accepted and rejected must add up to ' + got }]);
  if (rej > 0 && !String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why it was rejected' }]);
  var o = Store.get('purchase.purchase_order', g.purchase_order_id), lines = dtPoLines_(o.id), pl = lines.filter(function (l) { return l.id === gl.po_line_id; })[0];
  var it = Store.get('mdm.item', gl.item_id);
  Tx.run('inspect', user, function (tx) {
    var now = new Date();
    tx.update('purchase.grn_line', gl.id, { accepted_qty: acc, rejected_qty: rej, inspection: 'done', inspected_by: user.id, inspected_at: now, reject_reason: p.reason || '' }, p.version);
    // rejected goods go back to the vendor; the order still expects them (to receive = ordered − accepted − still in inspection)
    pl.accepted_qty = dtNum_(pl.accepted_qty) + acc; pl.rejected_qty = dtNum_(pl.rejected_qty) + rej;
    tx.update('purchase.po_line', pl.id, { accepted_qty: pl.accepted_qty, rejected_qty: pl.rejected_qty });
    dtPostAccepted_(tx, user, g, [{ q: acc, pl: pl, it: it, gl: gl }], 'purchase.grn_line', gl.id, dtDay_());
    var mine = Store.find('purchase.grn_line', function (x) { return x.goods_receipt_id === g.id; }).map(function (x) { return x.id === gl.id ? Object.assign({}, x, { inspection: 'done', accepted_qty: acc, rejected_qty: rej }) : x; });
    if (mine.every(function (x) { return x.inspection !== 'pending'; })) {
      var anyRej = mine.some(function (x) { return dtNum_(x.rejected_qty) > 0; }), allRej = mine.every(function (x) { return dtNum_(x.accepted_qty) === 0; });
      tx.update('purchase.goods_receipt', g.id, { status: allRej ? 'rejected' : anyRej ? 'part_rejected' : 'accepted' });
    }
    dtPoReceiptStatus_(tx, o, lines);
    if (rej > 0) tx.log('purchase.grn_line', gl.id, 'reject', rej + ' rejected: ' + p.reason);
  });
  return apiInspectPending_({}, user);
}

// ---------------------------------------------------------------- supplier bills: three-way match
function dtBillable_P_(l) { return Math.max(0, dtNum_(l.accepted_qty) - dtNum_(l.billed_qty)); }

function apiPBillsPending_(p, user) {
  var items = dtItemsById_();
  return Store.find('purchase.purchase_order', function (o) { return ['approved', 'part_received', 'received'].indexOf(o.status) >= 0; }).map(function (o) {
    var lines = dtPoLines_(o.id).filter(function (l) { return dtBillable_P_(l) > 0; });
    return { id: o.id, no: o.po_no, vendor: dtParty_(o.vendor_party_id).name, vendorGstin: dtParty_(o.vendor_party_id).gstin || '', mine: o.created_by === user.id,
      lines: lines.map(function (l) { var it = items[l.item_id] || {}; return { poLineId: l.id, item: it.name, uom: l.uom_code, qty: dtBillable_P_(l), rate: dtNum_(l.net_rate), tax_code_id: l.tax_code_id, gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate) }; }) };
  }).filter(function (o) { return o.lines.length; });
}

/**
 * Enter a supplier's bill against an order. Each line is matched to what was ordered and accepted:
 * quantity (no more than accepted and not yet billed, plus the item's tolerance), rate (within the company tolerance), GST rate (as ordered), and the GSTIN.
 * A clean match posts at once; anything else holds the bill until the Purchase or Accounts manager accepts the difference.
 */
function apiPBillCreate_(p, user) {
  var o = Store.get('purchase.purchase_order', p.poId); if (!o) throw new DtError('not_found', 'Not found');
  if (o.created_by === user.id) throw new DtError('sod', 'You raised this order, so someone else must enter its bill');
  var pt = dtParty_(o.vendor_party_id), errs = [], date = dtDay_(p.vendor_bill_date), items = dtItemsById_();
  var no = String(p.vendor_bill_no || '').trim();
  if (!no) errs.push({ field: 'vendor_bill_no', message: 'msg.required' });
  var fy = Ledger.year(user, date);
  if (no && Store.find('purchase.supplier_bill', function (b) { return b.vendor_party_id === pt.id && String(b.vendor_bill_no).toUpperCase() === no.toUpperCase() && b.status !== 'cancelled' && new Date(b.vendor_bill_date) >= new Date(fy.start_date) && new Date(b.vendor_bill_date) <= new Date(fy.end_date); }).length)
    errs.push({ field: 'vendor_bill_no', message: 'Bill ' + no + ' from ' + pt.name + ' is already entered this year' });
  var lines = dtPoLines_(o.id), pct = dtPSetting_(user, 'purchase.rate_tolerance_pct', 0.5), amtTol = dtPSetting_(user, 'purchase.rate_tolerance_amount', 1);
  var want = (p.lines || []).map(function (x) {
    var l = lines.filter(function (y) { return y.id === x.poLineId; })[0], q = dtNum_(x.qty);
    if (!l || q <= 0) return null;
    var it = items[l.item_id], issues = [];
    var can = dtBillable_P_(l), tol = can * dtNum_(it.qty_tolerance_pct) / 100;
    if (q > can + tol + 1e-9) issues.push(['qty_over', 'Billed ' + q + ', received and accepted ' + can]);
    var rate = x.rate === '' || x.rate === undefined ? dtNum_(l.net_rate) : dtNum_(x.rate);
    if (rate - dtNum_(l.net_rate) > Math.max(dtNum_(l.net_rate) * pct / 100, amtTol) + 1e-9) issues.push(['rate_over', 'Rate ' + rate + ' against ' + dtNum_(l.net_rate) + ' on the order']);
    var tc = x.tax_code_id || l.tax_code_id;
    if (tc !== l.tax_code_id) issues.push(['tax_differs', 'GST ' + dtNum_(dtTaxCode_(tc).gst_rate) + '% against ' + dtNum_(dtTaxCode_(l.tax_code_id).gst_rate) + '% on the order']);
    return { l: l, it: it, q: q, rate: rate, tc: dtTaxCode_(tc), issues: issues };
  }).filter(Boolean);
  if (!want.length) errs.push({ field: 'lines', message: 'Enter at least one line of the bill' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var gst = String(p.vendor_gstin || '').trim().toUpperCase(), head = [];
  if (gst && pt.gstin && gst !== String(pt.gstin).toUpperCase()) head.push('GSTIN on the bill ' + gst + ' is not the vendor\'s ' + pt.gstin);
  var intra = dtVendorState_(pt.id) === dtBranchState_(user) || !dtVendorState_(pt.id);
  var res = {};
  Tx.run('pbill_create', user, function (tx) {
    var term = Store.get('mdm.payment_term', o.payment_term_id) || { days: 0 };
    var taxable = 0, sum = { cgst: 0, sgst: 0, igst: 0, cess: 0 };
    want.forEach(function (w) { w.taxable = Ledger.r2(w.q * w.rate); w.g = dtGst_(w.taxable, w.tc, intra, false); taxable += w.taxable; ['cgst', 'sgst', 'igst', 'cess'].forEach(function (k) { sum[k] = Ledger.r2(sum[k] + w.g[k]); }); });
    taxable = Ledger.r2(taxable);
    var tax = Ledger.r2(sum.cgst + sum.sgst + sum.igst + sum.cess), gross = Ledger.r2(taxable + tax), grand = Math.round(gross);
    var reasons = head.concat(want.reduce(function (a, w) { return a.concat(w.issues.map(function (i) { return w.it.name + ': ' + i[1]; })); }, []));
    var b = tx.insert('purchase.supplier_bill', { bill_no: Numbers.next(tx, user, 'supplier_bill', date), vendor_bill_no: no, vendor_bill_date: date, vendor_party_id: pt.id, purchase_order_id: o.id,
      vendor_gstin: gst || pt.gstin || '', place_of_supply: dtBranchState_(user), taxable_value: taxable, tax_total: tax, round_off: Ledger.r2(grand - gross), total_value: grand,
      due_date: dtAddDays_(date, dtNum_(term.days)), match_status: reasons.length ? 'on_hold' : 'matched', hold_reason: reasons.join('; '), status: 'on_hold' });
    want.forEach(function (w, i) {
      w.row = tx.insert('purchase.bill_line', { supplier_bill_id: b.id, line_no: i + 1, po_line_id: w.l.id, item_id: w.it.id, qty: w.q, rate: w.rate, taxable_value: w.taxable, tax_code_id: w.tc.id,
        cgst: w.g.cgst, sgst: w.g.sgst, igst: w.g.igst, match_result: w.issues.length ? w.issues[0][0] : 'ok', match_note: w.issues.map(function (x) { return x[1]; }).join('; ') });
      w.l.billed_qty = dtNum_(w.l.billed_qty) + w.q;
      tx.update('purchase.po_line', w.l.id, { billed_qty: w.l.billed_qty });   // held bills keep their quantity so it is not billed twice
    });
    if (!reasons.length) dtPostBill_(tx, user, b, want.map(function (w) { return { pl: w.l, it: w.it, q: w.q, taxable: w.taxable, tc: w.tc, g: w.g }; }), pt, intra);
    dtPoReceiptStatus_(tx, o, lines);
    res.id = b.id;
  });
  return apiPBillGet_({ id: res.id }, user);
}

/** Journal for a matched or released bill, and the payable open item. */
function dtPostBill_(tx, user, b, lines, pt, intra) {
  var v = dtVendorByParty_(pt.id) || {}, date = dtDay_(b.vendor_bill_date);
  var atOrder = Ledger.r2(lines.reduce(function (s, x) { return s + Ledger.r2(x.q * dtNum_(x.pl.net_rate)); }, 0));
  var taxable = dtNum_(b.taxable_value), variance = Ledger.r2(taxable - atOrder), grand = dtNum_(b.total_value), round = dtNum_(b.round_off);
  var jl = [{ ledger_id: Ledger.setting(user, 'ledger.grn_clearing'), debit: atOrder, line_narration: 'Goods at order rates' }];
  if (variance > 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.price_variance'), debit: variance });
  if (variance < 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.price_variance'), credit: -variance });
  var byRate = {};
  lines.forEach(function (x) {
    var k = x.tc.id; byRate[k] = byRate[k] || { tc: x.tc, taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, hsn: x.it.hsn_sac };
    var r = byRate[k]; r.taxable = Ledger.r2(r.taxable + x.taxable); ['cgst', 'sgst', 'igst', 'cess'].forEach(function (c) { r[c] = Ledger.r2(r[c] + x.g[c]); });
  });
  Object.keys(byRate).forEach(function (k) {
    var r = byRate[k];
    [['cgst', 'ledger.cgst_input', dtNum_(r.tc.gst_rate) / 2], ['sgst', 'ledger.sgst_input', dtNum_(r.tc.gst_rate) / 2], ['igst', 'ledger.igst_input', dtNum_(r.tc.gst_rate)], ['cess', 'ledger.cess_input', dtNum_(r.tc.cess_rate)]].forEach(function (c) {
      if (!r[c[0]]) return;
      jl.push({ ledger_id: Ledger.setting(user, c[1]), debit: r[c[0]], tax: { tax_code_id: k, component: c[0], direction: 'input', taxable_value: r.taxable, rate: c[2], place_of_supply: b.place_of_supply, party_gstin: b.vendor_gstin || '', hsn_sac: r.hsn } });
    });
  });
  if (round > 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), debit: round });
  if (round < 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), credit: -round });
  jl.push({ ledger_id: v.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), credit: grand, party_id: pt.id, _pay: true });
  var je = Ledger.post(tx, user, { voucherType: 'purchase', date: date, documentDate: date, sourceTable: 'purchase.supplier_bill', sourceId: b.id, module: 'C4', narration: 'Bill ' + b.vendor_bill_no + ' · ' + pt.name + ' · ' + b.bill_no, lines: jl });
  tx.insert('fin.open_item', { party_id: pt.id, side: 'payable', kind: 'bill', journal_line_id: je._lines.filter(function (l) { return l._pay; })[0]._line.id, document_no: b.vendor_bill_no + ' (' + b.bill_no + ')',
    document_date: date, due_date: b.due_date, amount: grand, balance: grand, status: 'open' });
  tx.update('purchase.supplier_bill', b.id, { status: 'posted', journal_entry_id: je.id });
  return je;
}

function apiPBills_(p, user) {
  var rows = Store.find('purchase.supplier_bill', function (b) { return b.company_id === user.companyId; });
  if (p.status) rows = rows.filter(function (b) { return b.status === p.status; });
  var open = {}; Store.find('fin.open_item', function (x) { return x.side === 'payable' && x.kind === 'bill'; }).forEach(function (x) { open[x.document_no] = x; });
  var q = String(p.q || '').toLowerCase();
  return rows.map(function (b) {
    var oi = open[b.vendor_bill_no + ' (' + b.bill_no + ')'] || {};
    return { id: b.id, no: b.bill_no, vendorNo: b.vendor_bill_no, date: b.vendor_bill_date, vendor: dtParty_(b.vendor_party_id).name, total: dtNum_(b.total_value), status: b.status, match: b.match_status,
      due: b.due_date, balance: oi.balance === undefined ? null : dtNum_(oi.balance), archived: !!b._archived };
  }).filter(function (b) { return !q || (b.no + ' ' + b.vendorNo + ' ' + b.vendor).toLowerCase().indexOf(q) >= 0; })
    .sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

function apiPBillGet_(p, user) {
  var b = Store.get('purchase.supplier_bill', p.id); if (!b) throw new DtError('not_found', 'Not found');
  var items = dtItemsById_(), o = Store.get('purchase.purchase_order', b.purchase_order_id) || {}, names = dtNames_();
  var pl = {}; dtPoLines_(o.id).forEach(function (l) { pl[l.id] = l; });
  return { id: b.id, version: b.version, no: b.bill_no, vendorNo: b.vendor_bill_no, date: b.vendor_bill_date, vendor: dtParty_(b.vendor_party_id).name, gstin: b.vendor_gstin, po: o.po_no, poId: o.id,
    taxable: dtNum_(b.taxable_value), tax: dtNum_(b.tax_total), round: dtNum_(b.round_off), total: dtNum_(b.total_value), due: b.due_date, status: b.status, match: b.match_status, hold: b.hold_reason,
    releasedBy: names[b.released_by], archived: !!b._archived, enteredByMe: b.created_by === user.id,
    canRelease: user.can('purchase.supplier_bill.release') && b.status === 'on_hold' && b.created_by !== user.id, canCancel: user.can('purchase.supplier_bill.cancel') && b.status === 'on_hold',
    lines: Store.find('purchase.bill_line', function (l) { return l.supplier_bill_id === b.id; }).sort(function (a, c) { return a.line_no - c.line_no; }).map(function (l) {
      var x = pl[l.po_line_id] || {};
      return { item: (items[l.item_id] || {}).name, qty: dtNum_(l.qty), rate: dtNum_(l.rate), orderRate: dtNum_(x.net_rate), taxable: dtNum_(l.taxable_value), gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate),
        tax: Ledger.r2(dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.igst)), result: l.match_result, note: l.match_note };
    }) };
}

/** The Purchase or Accounts manager accepts a rate or tax difference; a quantity billed beyond what was accepted can't be released. */
function apiPBillRelease_(p, user) {
  var b = Store.get('purchase.supplier_bill', p.id); if (!b) throw new DtError('not_found', 'Not found');
  if (b.status !== 'on_hold') throw new DtError('invalid', 'This bill is ' + b.status);
  if (b.created_by === user.id) throw new DtError('sod', 'You entered this bill, so someone else must accept the difference');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why the difference is accepted' }]);
  var bl = Store.find('purchase.bill_line', function (l) { return l.supplier_bill_id === b.id; });
  if (bl.some(function (l) { return l.match_result === 'qty_over'; })) throw new DtError('invalid', 'More is billed than was received and accepted: ask the vendor for a corrected bill and cancel this one');
  var pt = dtParty_(b.vendor_party_id), items = dtItemsById_(), pl = {}; dtPoLines_(b.purchase_order_id).forEach(function (l) { pl[l.id] = l; });
  var intra = dtVendorState_(pt.id) === dtBranchState_(user) || !dtVendorState_(pt.id);
  Tx.run('pbill_release', user, function (tx) {
    tx.update('purchase.supplier_bill', b.id, { match_status: 'released', released_by: user.id }, p.version);
    var fresh = Object.assign({}, b, { match_status: 'released' });
    dtPostBill_(tx, user, fresh, bl.map(function (l) {
      return { pl: pl[l.po_line_id], it: items[l.item_id], q: dtNum_(l.qty), taxable: dtNum_(l.taxable_value), tc: dtTaxCode_(l.tax_code_id), g: { cgst: dtNum_(l.cgst), sgst: dtNum_(l.sgst), igst: dtNum_(l.igst), cess: 0 } };
    }), pt, intra);
    tx.log('purchase.supplier_bill', b.id, 'release', p.reason);
  });
  return apiPBillGet_({ id: b.id }, user);
}

function apiPBillCancel_(p, user) {
  var b = Store.get('purchase.supplier_bill', p.id); if (!b) throw new DtError('not_found', 'Not found');
  if (b.status !== 'on_hold') throw new DtError('invalid', 'Only a bill on hold can be cancelled; a posted bill needs a debit note');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  var o = Store.get('purchase.purchase_order', b.purchase_order_id), lines = dtPoLines_(o.id), pl = {}; lines.forEach(function (l) { pl[l.id] = l; });
  Tx.run('pbill_cancel', user, function (tx) {
    Store.find('purchase.bill_line', function (l) { return l.supplier_bill_id === b.id; }).forEach(function (l) {
      var x = pl[l.po_line_id]; x.billed_qty = Math.max(0, dtNum_(x.billed_qty) - dtNum_(l.qty)); tx.update('purchase.po_line', x.id, { billed_qty: x.billed_qty });
    });
    tx.update('purchase.supplier_bill', b.id, { status: 'cancelled' }, p.version);
    if (o.status === 'closed') tx.update('purchase.purchase_order', o.id, { status: 'received' });
    tx.log('purchase.supplier_bill', b.id, 'cancel', p.reason);
  });
  return apiPBillGet_({ id: b.id }, user);
}

// ---------------------------------------------------------------- vendor payments
function apiPaymentsOpen_(p, user) {
  var open = Store.find('fin.open_item', function (x) { return x.side === 'payable' && dtNum_(x.balance) > 0.005 && x.kind === 'bill'; });
  var by = {};
  open.forEach(function (x) { (by[x.party_id] = by[x.party_id] || []).push(x); });
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, kind: b.account_kind, name: l.name || b.bank_name }; });
  return { banks: banks, cashLimit: dtPSetting_(user, 'cash.payment_limit', 10000), vendors: Object.keys(by).map(function (pid) {
    var pt = dtParty_(pid), today = dtDay_();
    return { partyId: pid, name: pt.name, due: Ledger.r2(by[pid].reduce(function (s, x) { return s + dtNum_(x.balance); }, 0)),
      bills: by[pid].sort(function (a, b) { return new Date(a.due_date) - new Date(b.due_date); }).map(function (x) { return { id: x.id, no: x.document_no, date: x.document_date, due: x.due_date, balance: dtNum_(x.balance), late: dtDay_(x.due_date) < today }; }) };
  }).sort(function (a, b) { return a.name.localeCompare(b.name); }) };
}

function apiPaymentCreate_(p, user) {
  if (user.modules.C5 === false) throw new DtError('module_off', 'msg.module_off');
  var amt = Ledger.r2(p.amount), mode = p.mode || 'neft_rtgs', errs = [];
  var v = dtVendorByParty_(p.partyId);
  if (!v) errs.push({ field: 'partyId', message: 'Pick a vendor' });
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount paid' });
  if (['cash', 'cheque', 'neft_rtgs', 'upi'].indexOf(mode) < 0) errs.push({ field: 'mode', message: 'Pick how it was paid' });
  var limit = dtPSetting_(user, 'cash.payment_limit', 10000), date = dtDay_(p.payment_date);
  if (mode === 'cash') {
    var sameDay = Store.find('fin.payment', function (x) { return x.party_id === p.partyId && x.mode === 'cash' && x.status === 'posted' && dtDay_(x.payment_date).getTime() === date.getTime(); }).reduce(function (s, x) { return s + dtNum_(x.amount); }, 0);
    if (sameDay + amt > limit) errs.push({ field: 'amount', message: 'Cash payments to one party above ₹' + limit.toLocaleString('en-IN') + ' in a day are not allowed as an expense (Income Tax s.40A(3)). Pay by bank or UPI.' });
  }
  if (['cheque', 'neft_rtgs', 'upi'].indexOf(mode) >= 0 && !String(p.instrument_no || '').trim()) errs.push({ field: 'instrument_no', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; });
  var bank = p.bank_account_id ? banks.filter(function (b) { return b.id === p.bank_account_id; })[0] : (mode === 'cash' ? banks.filter(function (b) { return b.account_kind === 'cash'; })[0] : banks.filter(function (b) { return b.account_kind !== 'cash'; })[0]);
  if (!bank) throw new DtError('setup', 'No cash or bank account set up');
  if ((mode === 'cash') !== (bank.account_kind === 'cash')) throw new DtError('invalid', 'invalid', [{ field: 'bank_account_id', message: mode === 'cash' ? 'Cash comes from the cash account' : 'Pick a bank account' }]);
  var pt = dtParty_(p.partyId), res = {};
  Tx.run('payment_create', user, function (tx) {
    var pay = tx.insert('fin.payment', { payment_no: Numbers.next(tx, user, 'payment', date), payment_date: date, party_id: pt.id, bank_account_id: bank.id, mode: mode, instrument_no: p.instrument_no || '', amount: amt, paid_by: user.id, status: 'posted' });
    var je = Ledger.post(tx, user, { voucherType: 'payment', date: date, sourceTable: 'fin.payment', sourceId: pay.id, module: 'C5', narration: 'Paid to ' + pt.name + ' · ' + pay.payment_no,
      lines: [{ ledger_id: v.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), debit: amt, party_id: pt.id, _pay: true }, { ledger_id: bank.ledger_id, credit: amt }] });
    tx.update('fin.payment', pay.id, { journal_entry_id: je.id });
    var debit = tx.insert('fin.open_item', { party_id: pt.id, side: 'payable', kind: 'payment', journal_line_id: je._lines.filter(function (l) { return l._pay; })[0]._line.id,
      document_no: pay.payment_no, document_date: date, due_date: date, amount: -amt, balance: -amt, status: 'open' });
    var left = amt, chosen = p.billIds || [];
    var bills = Store.find('fin.open_item', function (x) { return x.party_id === pt.id && x.side === 'payable' && x.kind === 'bill' && dtNum_(x.balance) > 0.005; })
      .sort(function (a, b) { var ca = chosen.indexOf(a.id) >= 0 ? 0 : 1, cb = chosen.indexOf(b.id) >= 0 ? 0 : 1; return ca - cb || new Date(a.due_date) - new Date(b.due_date); });
    res.settled = [];
    bills.forEach(function (b) {
      if (left <= 0.005) return;
      var take = Ledger.r2(Math.min(left, dtNum_(b.balance)));
      tx.insert('fin.allocation', { from_open_item_id: debit.id, to_open_item_id: b.id, amount: take, allocated_on: date, discount_amount: 0 });
      var nb = Ledger.r2(dtNum_(b.balance) - take);
      tx.update('fin.open_item', b.id, { balance: nb, status: nb <= 0.005 ? 'settled' : 'part_settled' });
      left = Ledger.r2(left - take); res.settled.push({ no: b.document_no, amount: take });
    });
    tx.update('fin.open_item', debit.id, { balance: -left, status: left <= 0.005 ? 'settled' : left < amt ? 'part_settled' : 'open' });
    res.id = pay.id; res.no = pay.payment_no; res.advance = left;
  });
  return res;
}

function apiPayments_(p, user) {
  return Store.find('fin.payment', function (x) { return x.company_id === user.companyId; }).map(function (x) {
    return { id: x.id, no: x.payment_no, date: x.payment_date, vendor: dtParty_(x.party_id).name, amount: dtNum_(x.amount), mode: x.mode, status: x.status };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}
