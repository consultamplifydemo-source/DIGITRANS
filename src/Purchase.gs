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
  'requests.act': { p: 'purchase.purchase_request.acknowledge', fn: apiRequestAct_ },
  'requests.mapLine': { p: 'purchase.purchase_order.create', fn: apiRequestMapLine_ },
  'issues.pending': { p: 'purchase.purchase_request.issue', fn: apiIssuesPending_ },
  'issues.create': { p: 'purchase.purchase_request.issue', fn: apiIssueCreate_ },
  'buy.pending': { p: 'purchase.purchase_order.create', fn: apiToBuy_ },
  'quotes.save': { p: 'purchase.supplier_quote.create', fn: apiQuoteSave_ },
  'po.list': { p: 'purchase.purchase_order.view', fn: apiPos_ },
  'po.dashboard': { p: 'purchase.purchase_order.view', fn: function (p, u) { return apiPoDashboard_(p, u); } },   // Drop 19.87
  'po.get': { p: 'purchase.purchase_order.view', fn: apiPoGet_ },
  'po.lastRates': { p: 'purchase.purchase_order.view', fn: function (p, u) { return apiPoLastRates_(p, u); } },
  'po.save': { p: 'purchase.purchase_order.create', fn: apiPoSave_ },
  'po.submit': { p: 'purchase.purchase_order.create', fn: apiPoSubmit_ },
  'po.cancel': { p: 'purchase.purchase_order.cancel', fn: apiPoCancel_ },
  'po.shortClose': { p: 'purchase.purchase_order.short_close', fn: apiPoShortClose_ },
  'grn.pending': { p: 'purchase.goods_receipt.create', fn: apiGrnPending_ },
  'grn.create': { fn: apiGrnCreate_ },   // the store, or the requester confirming a service was done: checked inside
  'inspect.pending': { any: ['purchase.goods_receipt.inspect', 'purchase.goods_receipt.deviation'], fn: apiInspectPending_ },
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
function dtNames_() { var m = {}; Store.all('mdm.user', true).forEach(function (u) { m[u.id] = dtBool_(u.is_protected) && !DT_SEES_DT_ ? 'System' : u.display_name; }); return m; }   // Drop 22.2
function dtMainStore_(user) { return dtDefaultLoc_(user); }
/** Drop 9.1: a filter for stock balances in a place or the usable places inside it (bins). */
function dtInTreeFn_(loc, all) { var s = {}, day = dtDay_(); s[loc] = true; Stock._inside(loc).forEach(function (id) { s[id] = true; }); return function (b) { return !!s[b.location_id] && (all || Stock.lotUsable(b.lot_id, day)); }; }   // Drop 9.2: batches that may not be used do not count (all: they do)
function dtPSetting_(user, key, dflt) { return dtNum_(Config.setting(user.companyId, key, String(dflt))); }
/** The department a user works in: the department of their first role that has one (the owner counts as D1). */
function dtUserDept_(user) {
  var depOf = {}; Store.all('mdm.role').forEach(function (r) { depOf[r.code] = r.department_code; });
  for (var i = 0; i < user.roles.length; i++) if (depOf[user.roles[i]]) return depOf[user.roles[i]];
  return 'D1';
}
/**
 * Rules of a limit-type transaction (amount), lowest limit first. Each rule is a tier: a level (L3, L2…) or a role ('R:GM', a role with its
 * own limit between the department head and the owner). Above every limit the owner (L1) decides.
 * need(v) = the tier that must decide v; above(t) = the next tier up (spot purchases go one tier above their value); atLeast(t, u) = the higher of the two.
 */
function dtAmountRule_(user, code) {
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === code; })[0], today = dtDay_();
  var rules = tt ? Store.find('mdm.authority_rule', function (r) {
    return r.transaction_type_id === tt.id && r.company_id === user.companyId && (!r.valid_from || dtDay_(r.valid_from) <= today) && (!r.valid_to || dtDay_(r.valid_to) >= today);
  }).sort(function (a, b) { return dtNum_(a.limit_value) - dtNum_(b.limit_value); }) : [];
  var tiers = rules.map(function (r) { return r.role_code ? 'R:' + r.role_code : r.authority_level; });
  if (tiers[tiers.length - 1] !== 'L1') tiers.push('L1');
  var rank = function (t) { var i = tiers.indexOf(t); return i < 0 ? (t === 'L1' ? tiers.length - 1 : 0) : i; };
  return { tt: tt, rules: rules, tiers: tiers,
    need: function (v) { for (var i = 0; i < rules.length; i++) if (v <= dtNum_(rules[i].limit_value) + 1e-9) return tiers[i]; return 'L1'; },
    above: function (t) { return tiers[Math.min(rank(t) + 1, tiers.length - 1)]; },
    atLeast: function (t, u) { return rank(t) >= rank(u) ? t : u; },
    manager: function () { for (var i = 0; i < tiers.length; i++) if (tiers[i] === 'L2' || tiers[i].indexOf('R:') === 0 || tiers[i] === 'L1') return tiers[i]; return 'L1'; } };
}
/** Can this user decide at tier `need` themselves? Levels compare by seniority; 'R:<role>' needs that role; 'U:<id>' is a named person. The owner (L1) always can. */
function dtMayDecide_(user, need) {
  if (user.level === 'L1') return true;
  if (String(need).indexOf('R:') === 0) return user.roles.indexOf(need.slice(2)) >= 0;
  if (String(need).indexOf('U:') === 0) return user.id === need.slice(2);
  return LEVELS_.indexOf(user.level) <= LEVELS_.indexOf(need);
}
/**
 * Drop 24: does this person's purchase order go through as they send it (and do they cancel a sent one at once)? Only a level on the
 * setting purchase.self_approve_levels (default L1, the owner; none = nobody). The DigiTrans account never does: its orders go to the client.
 */
function dtSelfApproves_(user) {
  if (!user || user.isDigiTrans) return false;
  var lv = String(Config.setting(user.companyId, 'purchase.self_approve_levels', 'L1') || '').split(',').map(function (x) { return x.trim().toUpperCase(); }).filter(String);
  return lv.indexOf('NONE') < 0 && lv.indexOf(String(user.level || '').toUpperCase()) >= 0;
}
/** Drop 24: the level one above (L4 → L3 … L2 → L1; L1 stays L1: another person at L1). */
function dtLevelAbove_(level) { var i = LEVELS_.indexOf(level); return i > 0 ? LEVELS_[i - 1] : 'L1'; }
function dtVendorState_(partyId) { var a = dtBillAddr_(partyId) || {}; return String(a.state_code || ''); }

/** Consumption, stock and receipt postings share one shape. */
function dtStockLedger_(user, item) { return item.inventory_ledger_id || Ledger.setting(user, 'ledger.stock'); }
function dtExpenseLedger_(user, item) { return item.expense_ledger_id || (typeof dtCategoryField_ === 'function' && dtCategoryField_(item.item_category_id, 'default_ledger_id')) || Ledger.setting(user, 'ledger.purchase_expense'); }

// ---------------------------------------------------------------- requests
function dtReqLines_(id) { return Store.find('purchase.purchase_request_line', function (l) { return l.purchase_request_id === id; }).sort(function (a, b) { return a.line_no - b.line_no; }); }
/** Requests Purchase and the store work on: approved or acknowledged, part done, or deferred until a date that has come. */
function dtReqOpen_(r) {
  return ['approved', 'acknowledged', 'part_done'].indexOf(r.status) >= 0 || (r.status === 'deferred' && (!r.deferred_until || dtDay_(r.deferred_until) <= dtDay_()));
}
/** An in-app notice for one person (the Notices page lists them). */
function dtNotify_(tx, userId, body, link) {
  if (!userId) return;
  tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: userId, channel: 'in_app', template: 'notice', body: dtHideDtText_(body), link: link || '', delivery_status: 'sent', sent_at: new Date() });
}
/**
 * Drop 19.20: what each item was last ordered at from this vendor (po.lastRates {vendorPartyId}): the net rate before GST in the
 * order's unit, from approved orders (approved, part received, received, closed), with the order's number and date. The latest wins.
 */
function apiPoLastRates_(p, user) {
  var out = {}, pos = {}; if (!p.vendorPartyId) return { items: out };
  Store.find('purchase.purchase_order', function (x) { return x.vendor_party_id === p.vendorPartyId && x.company_id === user.companyId && ['approved', 'part_received', 'received', 'closed'].indexOf(x.status) >= 0; }).forEach(function (x) { pos[x.id] = x; });
  var lines = Store.find('purchase.po_line', function (l) { return pos[l.purchase_order_id] && !l.deleted_at && dtNum_(l.qty) > 0; });
  lines.sort(function (a, b) { var x = pos[a.purchase_order_id], y = pos[b.purchase_order_id]; return dtYmd_(y.po_date).localeCompare(dtYmd_(x.po_date)) || String(y.po_no).localeCompare(String(x.po_no)); });
  lines.forEach(function (l) { if (out[l.item_id]) return; var x = pos[l.purchase_order_id]; out[l.item_id] = { rate: dtR4_(dtNum_(l.net_rate)), uom: l.uom_code, qty: dtNum_(l.qty), date: dtYmd_(x.po_date), no: x.po_no }; });
  return { items: out };
}
function dtToBuy_(l) { return Math.max(0, dtNum_(l.qty) - dtNum_(l.issued_qty) - dtNum_(l.ordered_qty) - dtNum_(l.closed_qty)); }
function dtReqDone_(l) { return dtToBuy_(l) <= 1e-9; }
function dtSeesAllRequests_(user) { return user.can('purchase.purchase_order.create') || user.can('purchase.purchase_request.issue') || user.can('wf.approval_request.approve') || user.level === 'L1'; }

function apiRequests_(p, user) {
  var names = dtNames_(), all = dtSeesAllRequests_(user);
  var rows = Store.find('purchase.purchase_request', function (r) { return r.company_id === user.companyId && (all || r.requested_by === user.id || r.created_by === user.id); });
  if (p.status) rows = rows.filter(function (r) { return p.status === 'open' ? ['draft', 'awaiting_approval', 'approved', 'acknowledged', 'deferred', 'part_done'].indexOf(r.status) >= 0 : r.status === p.status; });
  var q = String(p.q || '').toLowerCase();
  return rows.map(function (r) {
    return { id: r.id, no: r.pr_no, date: r.request_date, by: names[r.requested_by], dept: r.department_code, source: r.source, value: dtNum_(r.estimated_value), status: r.status, archived: !!r._archived };
  }).filter(function (r) { return !q || (r.no + ' ' + r.by).toLowerCase().indexOf(q) >= 0; })
    .sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

function dtRequestLookups_(user) {
  var loc = dtMainStore_(user);
  var bal = {}; Store.find('purchase.stock_balance', dtInTreeFn_(loc)).forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + dtNum_(b.on_hand) - dtNum_(b.reserved); });
  return {
    items: Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status !== 'inactive' && !i._archived; }).map(function (i) {
      var tf = Tax.forItem(i, dtDay_());   // the item master's rate (its HSN code's, or its own exception): the only source of a line's GST
      return { id: i.id, name: i.name, code: i.code, bc: dtItemBarcodes_(i).join(' '), uom: i.base_uom, buyIn: i.purchase_uom || '', units: dtItemUnits_(i), kind: i.kind, stocked: dtBool_(i.is_stocked), available: dtBool_(i.is_stocked) ? Ledger.r2(bal[i.id] || 0) : null, rate: dtNum_(i.last_purchase_rate) || dtNum_(i.purchase_rate),
        lastRate: dtNum_(i.last_purchase_rate) || null, stdRate: i.purchase_rate === '' || i.purchase_rate == null ? null : dtNum_(i.purchase_rate), gst: tf.tc ? dtNum_(tf.tc.gst_rate) : null, taxOk: !tf.error };
    }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }),
    myDept: dtUserDept_(user)
  };
}

/** 12 Dec 2026: the request behind an RFQ being opened (rfq.get), which anyone who may see RFQs may read through it; set only on the server. */
var DT_REQ_VIA_RFQ_ = null;
function apiRequestGet_(p, user) {
  var out = dtRequestLookups_(user);
  out.canIssue = user.can('purchase.purchase_request.issue'); out.canBuy = user.can('purchase.purchase_order.create'); out.canQuote = user.can('purchase.supplier_quote.create');
  out.canAck = user.can('purchase.purchase_request.acknowledge'); out.canRfq = user.can('purchase.rfq.create'); out.canReceive = user.can('purchase.goods_receipt.create');
  var myDept = Store.find('mdm.department', function (d) { return d.code === (out.myDept); })[0] || {};
  out.nonCatalogue = myDept.non_catalogue_allowed === '' || myDept.non_catalogue_allowed == null ? true : dtBool_(myDept.non_catalogue_allowed);
  out.minQuotes = dtPSetting_(user, 'purchase.min_quotes', 3); out.quotesAbove = dtPSetting_(user, 'purchase.quotes_above', 50000);
  if (!p.id) return out;
  var r = Store.get('purchase.purchase_request', p.id); if (!r) throw new DtError('not_found', 'Not found');
  if (!dtSeesAllRequests_(user) && r.requested_by !== user.id && r.created_by !== user.id && DT_REQ_VIA_RFQ_ !== r.id) throw new DtError('no_access', 'msg.no_access');
  var items = dtItemsById_(), names = dtNames_(), avail = {}; out.items.forEach(function (i) { avail[i.id] = i.available; });
  var lines = dtReqLines_(r.id);
  var quotes = Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === r.id && q.status !== 'withdrawn'; });
  var sealed = {}; quotes.forEach(function (q) { if (typeof dtQuoteSealed_ === 'function' && dtQuoteSealed_(user, q)) sealed[q.id] = true; });   // Drop 19.78
  var open = quotes.filter(function (q) { return !sealed[q.id]; });
  var low = open.reduce(function (m, q) { return m === null || dtNum_(q.landed_value) < m ? dtNum_(q.landed_value) : m; }, null);
  var sc = typeof dtQuoteScores_ === 'function' && open.length ? dtQuoteScores_(user, open) : null;   // Drop 19.11: the secondary score (sealed quotes left out, 19.78)
  var appr = r.approval_id ? Store.get('wf.approval_request', r.approval_id) : null;
  out.request = {
    id: r.id, version: r.version, no: r.pr_no, date: r.request_date, by: names[r.requested_by], byMe: r.requested_by === user.id, dept: r.department_code, source: r.source,
    neededBy: r.needed_by, reason: r.reason, value: dtNum_(r.estimated_value), status: r.status, archived: !!r._archived, urgency: r.urgency || 'routine',
    acknowledged: !!r.acknowledged_at, deferredUntil: r.deferred_until || '', note: r.purchase_note || '', open: dtReqOpen_(r),
    rfqs: Store.find('purchase.rfq', function (x) { return x.purchase_request_id === r.id && x.status !== 'cancelled'; }).map(function (x) { return { id: x.id, no: x.rfq_no, status: x.status }; }),
    waitingFor: appr && appr.status === 'submitted' ? Store.find('wf.approval_step', function (s) { return s.approval_request_id === appr.id && !s.decision; }).map(function (s) { return names[s.assignee_user_id]; }) : [],
    lines: lines.map(function (l) {
      var it = items[l.item_id] || {};
      var af = l.entered_uom ? dtUomFactor_(it, l.entered_uom) : null;
      return { id: l.id, item_id: l.item_id, item: it.name || l.description, kind: l.line_kind || 'catalogue', description: l.description || '', uom: l.uom_code, qty: dtNum_(l.qty), rate: dtNum_(l.estimated_rate), purpose: l.purpose, stocked: dtBool_(it.is_stocked),
        asUom: af ? l.entered_uom : '', asQty: af ? dtNum_(l.entered_qty) : null, asRate: af ? dtR4_(dtNum_(l.estimated_rate) * af) : null,
        service: it.kind === 'service' || l.line_kind === 'service', toConfirm: dtServiceToConfirm_(l), confirmOn: dtUserPartOn_(user, 'receiving') ? dtServiceConfirmLine_(l) : null,   // Drop 22: confirming a service makes a goods receipt (Receiving)
        available: avail[l.item_id], issued: dtNum_(l.issued_qty), ordered: dtNum_(l.ordered_qty), closed: dtNum_(l.closed_qty), toBuy: dtToBuy_(l) };
    }),
    quotes: quotes.map(function (q) {
      if (sealed[q.id]) return dtQuoteSealedOut_(q);
      var ql = Store.find('purchase.supplier_quote_line', function (x) { return x.supplier_quote_id === q.id; });
      return { id: q.id, vendor: dtParty_(q.vendor_party_id).name, vendorId: q.vendor_party_id, ref: q.quote_ref, date: q.quote_date, validUntil: q.valid_until, days: q.delivery_days,
        freight: dtNum_(q.freight), value: dtNum_(q.taxable_value), landed: dtNum_(q.landed_value), lowest: dtNum_(q.landed_value) === low, status: q.status, source: q.source || 'staff', revision: dtNum_(q.revision), submittedAt: q.submitted_at || '', file: !!q.attachment_ref, reason: q.choice_reason, score: sc ? sc[q.id] : null, currency: q.currency_code && q.currency_code !== 'INR' ? q.currency_code : '', fxRate: dtNum_(q.fx_rate),
        orderable: !q.rfq_id || (function (rf) { return !!rf && rf.status === 'awarded' && rf.awarded_quote_id === q.id; })(Store.get('purchase.rfq', q.rfq_id)),   // 12 Dec 2026: an RFQ's quote is ordered from its award (po.save), so the request shows no order button on another
        lines: ql.map(function (x) { return { request_line_id: x.request_line_id, item_id: x.item_id, item: (items[x.item_id] || {}).name, qty: dtNum_(x.qty), rate: dtNum_(x.rate), discount_pct: dtNum_(x.discount_pct), fxPrice: x.fx_price === '' || x.fx_price == null ? null : dtNum_(x.fx_price) }; }) };
    }).sort(function (a, b) { return a.landed - b.landed; }),
    orders: Store.find('purchase.purchase_order', function (o) { return o.purchase_request_id === r.id; }).map(function (o) { return { id: o.id, no: o.po_no, vendor: dtParty_(o.vendor_party_id).name, total: dtNum_(o.total_value), status: o.status }; })
  };
  return out;
}

/** Value that needs approval: what has to be bought for things not kept in stock (stock items follow the stock plan unless the department counts them). */
function dtReqApprovalValue_(lines, items, withStock) {
  return Ledger.r2(lines.reduce(function (s, l) { var it = items[l.item_id] || {}; return s + (dtBool_(it.is_stocked) && !withStock ? 0 : dtNum_(l.qty) * dtNum_(l.estimated_rate)); }, 0));
}
/** Open requests (other than this one) and open orders that already cover these items, within the duplicate window. */
function dtDuplicateRequests_(user, itemIds, selfId, items) {
  if (!itemIds.length) return [];
  var since = dtAddDays_(dtDay_(), -dtPSetting_(user, 'purchase.duplicate_window_days', 7)), out = [], names = dtNames_();
  Store.find('purchase.purchase_request', function (r) { return r.id !== selfId && ['awaiting_approval', 'approved', 'acknowledged', 'deferred', 'part_done'].indexOf(r.status) >= 0 && dtDay_(r.request_date) >= since; }).forEach(function (r) {
    dtReqLines_(r.id).forEach(function (l) { if (itemIds.indexOf(l.item_id) >= 0 && dtToBuy_(l) > 0) out.push({ item: items[l.item_id].name, doc: r.pr_no, by: names[r.requested_by], qty: dtToBuy_(l) }); });
  });
  Store.find('purchase.purchase_order', function (o) { return ['draft', 'awaiting_approval', 'approved', 'part_received'].indexOf(o.status) >= 0; }).forEach(function (o) {
    dtPoLines_(o.id).forEach(function (l) { var left = (dtNum_(l.qty) - dtNum_(l.accepted_qty)) * dtLineF_(l); if (itemIds.indexOf(l.item_id) >= 0 && left > 0) out.push({ item: items[l.item_id].name, doc: o.po_no, by: dtParty_(o.vendor_party_id).name, qty: left }); });
  });
  return out;
}
/** A service line that was ordered and still needs the requester to confirm it was done. */
/** The open service-order line for a request line, for the requester to confirm the work: {poId, poLineId, qty} or null. */
function dtServiceConfirmLine_(l) {
  if (!dtNum_(l.ordered_qty)) return null;
  var out = null;
  Store.find('purchase.po_line', function (x) { return x.request_line_id === l.id; }).forEach(function (x) {
    var o = Store.get('purchase.purchase_order', x.purchase_order_id), left = Math.max(0, dtNum_(x.qty) - dtNum_(x.accepted_qty));
    if (!out && o && o.po_type === 'service' && ['approved', 'part_received'].indexOf(o.status) >= 0 && left > 0) out = { poId: o.id, poLineId: x.id, qty: left };
  });
  return out;
}
function dtServiceToConfirm_(l) {
  if (!dtNum_(l.ordered_qty)) return 0;
  var left = 0;
  Store.find('purchase.po_line', function (x) { return x.request_line_id === l.id; }).forEach(function (x) {
    var o = Store.get('purchase.purchase_order', x.purchase_order_id);
    if (o && o.po_type === 'service' && ['approved', 'part_received'].indexOf(o.status) >= 0) left += Math.max(0, dtNum_(x.qty) - dtNum_(x.accepted_qty));
  });
  return left;
}

function apiRequestSave_(p, user) {
  var r = p.id ? Store.get('purchase.purchase_request', p.id) : null;
  if (p.id && !r) throw new DtError('not_found', 'Not found');
  if (r && r.status !== 'draft') throw new DtError('invalid', 'This request is already ' + r.status.replace('_', ' '));
  if (r && r.requested_by !== user.id && r.created_by !== user.id) throw new DtError('no_access', 'msg.no_access');
  var items = dtItemsById_(), errs = [];
  var source = ['department', 'production_store', 'reorder_level'].indexOf(p.source) >= 0 ? p.source : 'department';
  var dept = p.department_code || (r && r.department_code) || dtUserDept_(user);
  var drow = Store.find('mdm.department', function (d) { return d.code === dept; })[0] || {};
  var allowedCats = []; try { allowedCats = drow.allowed_category_ids ? JSON.parse(drow.allowed_category_ids) : []; } catch (e) { allowedCats = []; }
  var nonCat = drow.non_catalogue_allowed === '' || drow.non_catalogue_allowed == null ? true : dtBool_(drow.non_catalogue_allowed);
  var lines = dtList_(p.lines, 'lines').filter(function (l) { return (l.item_id || String(l.description || '').trim()) && dtNum_(l.qty) > 0; });
  if (!lines.length) errs.push({ field: 'lines', message: 'Add at least one item' });
  lines.forEach(function (l) {
    if (l.item_id) {
      var it = items[l.item_id];
      if (!it) errs.push({ field: 'lines', message: 'Unknown item' });
      else if (allowedCats.length && it.kind !== 'service' && allowedCats.indexOf(it.item_category_id) < 0 && source !== 'reorder_level') errs.push({ field: 'lines', message: it.name + ' is not in a category your department may ask for' });
      if (it) {   // Drop 9.2.2: asked in another unit of the item (2 BAG): kept as asked, worked in the stock unit
        var qi = dtQtyIn_(it, { qty: l.qty, uom: l.uom }, 'lines', errs);
        if (qi && qi.base != null) { l._eu = qi.as ? qi.uom : ''; l._eq = qi.as ? qi.qty : ''; var f22 = qi.as ? dtUomFactor_(it, qi.uom) : 1; l.qty = qi.base; if (l.rate !== undefined && l.rate !== '') l.rate = dtR4_(dtNum_(l.rate) / f22); }
      }
    } else {
      if (!nonCat && source !== 'reorder_level') errs.push({ field: 'lines', message: 'Your department asks only for catalogue items' });
      if (!(dtNum_(l.rate) > 0)) errs.push({ field: 'lines', message: String(l.description).trim() + ': give an estimated rate' });
      if (!l.uom) l.uom = l.kind === 'service' ? 'NOS' : 'NOS';
    }
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  // the same item already asked for, or on order: warn once, then go ahead if the person confirms
  if (p.submit && !p.confirmDuplicate) {
    var dups = dtDuplicateRequests_(user, lines.filter(function (l) { return l.item_id; }).map(function (l) { return l.item_id; }), r ? r.id : null, items);
    if (dups.length) return { duplicates: dups };
  }
  // Drop 11.1: over the budget: told, or it must be allowed first (asking keeps the request as a draft)
  var bg = null;
  if (p.submit && typeof dtBudRun_ === 'function') {
    var bcc = dtCcOfDept_(user, dept);
    bg = dtBudRun_(user, p, { table: 'purchase.purchase_request', id: r ? r.id : '', no: r ? r.pr_no : '', date: dtDay_() }, lines.map(function (l) {
      var it = l.item_id ? items[l.item_id] : null;
      return { led: dtBudBought_(user, it), cc: bcc, amount: Ledger.r2(dtNum_(l.qty) * (l.rate !== undefined && l.rate !== '' ? dtNum_(l.rate) : dtNum_(it && it.last_purchase_rate))) };
    }));
    if (bg && bg.answer && !(p.budget_ask && (bg.ask || bg.answer.budgetCheck.asked))) return bg.answer;
    if (bg && bg.answer && bg.ask && !String(p.budget_reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'budget_reason', message: 'Say why it is needed' }]);
  }
  var asking = !!(bg && bg.answer), res = {};
  Tx.run('request_save', user, function (tx) {
    var date = dtDay_(p.request_date);
    var head = { request_date: date, requested_by: r ? r.requested_by : user.id, department_code: dept, source: source, needed_by: p.needed_by || '', reason: p.reason || '', status: 'draft',
      urgency: ['routine', 'urgent', 'critical'].indexOf(p.urgency) >= 0 ? p.urgency : 'routine' };
    if (!r) { head.pr_no = Numbers.next(tx, user, 'purchase_request', date); head.estimated_value = 0; r = tx.insert('purchase.purchase_request', head); }
    else { tx.update('purchase.purchase_request', r.id, head, p.version); dtReqLines_(r.id).forEach(function (l) { tx.update('purchase.purchase_request_line', l.id, { deleted_at: new Date() }); }); }
    var rows = lines.map(function (l, i) {
      var it = l.item_id ? items[l.item_id] : null;
      return tx.insert('purchase.purchase_request_line', { purchase_request_id: r.id, line_no: i + 1, line_kind: it ? (it.kind === 'service' ? 'service' : 'catalogue') : (l.kind === 'service' ? 'service' : 'non_catalogue'),
        item_id: it ? it.id : '', description: it ? '' : String(l.description).trim(), qty: dtNum_(l.qty), uom_code: it ? it.base_uom : (l.uom || 'NOS'),
        estimated_rate: l.rate !== undefined && l.rate !== '' ? dtNum_(l.rate) : dtNum_(it && it.last_purchase_rate), purpose: l.purpose || '', issued_qty: 0, ordered_qty: 0, closed_qty: 0,
        entered_qty: it && l._eu ? l._eq : '', entered_uom: it && l._eu ? l._eu : '' });
    });
    var value = Ledger.r2(rows.reduce(function (s, l) { return s + dtNum_(l.qty) * dtNum_(l.estimated_rate); }, 0));
    tx.update('purchase.purchase_request', r.id, { estimated_value: value });
    res.id = r.id;
    if (bg && bg.record) bg.record(tx, r.id, r.pr_no || head.pr_no);
    if (p.submit && !asking) res.result = dtRequestSubmit_(tx, user, Object.assign({}, r, { estimated_value: value, department_code: dept, pr_no: r.pr_no || head.pr_no }), rows, items, drow);
  });
  var ba = asking ? (bg.ask ? bg.ask(res.id, Store.get('purchase.purchase_request', res.id).pr_no) : bg.answer.budgetCheck) : null;
  var out = apiRequestGet_({ id: res.id }, user);
  if (ba) out.budgetCheck = ba;
  out.result = res.result;
  return out;
}

function dtReqHash_(r, lines) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([r.id, lines.map(function (l) { return [l.item_id, dtNum_(l.qty), dtNum_(l.estimated_rate)]; })]))); }

/**
 * Who approves a request is set per department (Departments page): always the head, the head above an amount, or never.
 * Without a department amount the purchase request limits decide (approval by amount). The head is the named head, else the department's L2.
 */
function dtRequestSubmit_(tx, user, r, lines, items, drow) {
  drow = drow || {};
  var mode = drow.head_approval || 'above_amount', rule = dtAmountRule_(user, 'purchase_request');
  var value = dtReqApprovalValue_(lines, items, dtBool_(drow.head_approval_stock_items)), need = null;
  if (mode === 'always') need = drow.head_user_id ? 'U:' + drow.head_user_id : 'L2';
  else if (mode === 'above_amount' && drow.head_approval_above !== '' && drow.head_approval_above != null) { if (value > dtNum_(drow.head_approval_above)) need = drow.head_user_id ? 'U:' + drow.head_user_id : 'L2'; }
  else if (mode === 'above_amount' && value > 0) need = rule.need(value);
  var self = need && dtMayDecide_(user, need) && (need.indexOf('L') !== 0 || user.level === 'L1' || dtUserDept_(user) === r.department_code);
  if (need && !self) {
    var req = dtRaiseApprovalFor_(tx, user, rule.tt, { table: 'purchase.purchase_request', id: r.id, no: r.pr_no, total: value, hash: dtReqHash_(r, lines), link: 'request', makers: [r.requested_by, r.created_by].filter(Boolean) }, value, need, r.department_code);   // roles pass 5
    tx.update('purchase.purchase_request', r.id, { status: 'awaiting_approval', approval_id: req.id });
    return { status: 'awaiting_approval', approvers: req._names };
  }
  tx.update('purchase.purchase_request', r.id, { status: 'approved' });
  return { status: 'approved' };
}

/** Purchase acknowledges a request, defers it to a date, or rejects it, with a note to the requester. */
function apiRequestAct_(p, user) {
  var r = Store.get('purchase.purchase_request', p.id); if (!r) throw new DtError('not_found', 'Not found');
  var lines = dtReqLines_(r.id), touched = lines.some(function (l) { return dtNum_(l.issued_qty) + dtNum_(l.ordered_qty) > 0; });
  var note = String(p.note || '').trim(), names = dtNames_();
  if (p.act === 'acknowledge') { if (['approved', 'deferred', 'part_done'].indexOf(r.status) < 0) throw new DtError('invalid', 'This request is ' + r.status.replace('_', ' ')); }
  else if (p.act === 'defer' || p.act === 'reject') {
    if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Tell the requester why' }]);
    if (touched && p.act === 'reject') throw new DtError('invalid', 'Material was already given or ordered: close the remaining lines instead');
    if (['approved', 'acknowledged', 'deferred', 'part_done'].indexOf(r.status) < 0) throw new DtError('invalid', 'This request is ' + r.status.replace('_', ' '));
    if (p.act === 'defer' && !(dtRealDay_(p.until) && dtDay_(p.until) > dtDay_())) throw new DtError('invalid', 'invalid', [{ field: 'until', message: 'Give the date it will be taken up' }]);
  } else throw new DtError('invalid', 'Unknown action');
  Tx.run('request_' + p.act, user, function (tx) {
    var ch = p.act === 'acknowledge' ? { status: r.status === 'deferred' || r.status === 'approved' ? 'acknowledged' : r.status, acknowledged_by: user.id, acknowledged_at: new Date() }
      : p.act === 'defer' ? { status: 'deferred', deferred_until: dtDay_(p.until), purchase_note: note } : { status: 'rejected', purchase_note: note };
    tx.update('purchase.purchase_request', r.id, ch, p.version);
    if (p.act !== 'acknowledge') tx.log('purchase.purchase_request', r.id, p.act, note);
    dtNotify_(tx, r.requested_by, r.pr_no + ': ' + (p.act === 'acknowledge' ? 'Purchase has your request (' + user.name + ')' : p.act === 'defer' ? 'deferred to ' + Utilities.formatDate(dtDay_(p.until), 'Asia/Kolkata', 'dd-MM-yyyy') + ' · ' + note : 'not approved by Purchase · ' + note), 'request');
  });
  return apiRequestGet_({ id: r.id }, user);
}

/** Purchase turns a non-catalogue line into an item (an existing one, or a temporary item it has just created). */
function apiRequestMapLine_(p, user) {
  var l = Store.get('purchase.purchase_request_line', p.lineId); if (!l) throw new DtError('not_found', 'Not found');
  var it = Store.get('mdm.item', p.item_id); if (!it) throw new DtError('invalid', 'invalid', [{ field: 'item_id', message: 'Pick the item' }]);
  if (dtNum_(l.ordered_qty) > 0) throw new DtError('invalid', 'Already ordered');
  Tx.run('request_map', user, function (tx) { tx.update('purchase.purchase_request_line', l.id, { item_id: it.id, uom_code: it.base_uom, line_kind: it.kind === 'service' ? 'service' : 'catalogue' }); });
  return apiRequestGet_({ id: l.purchase_request_id }, user);
}

function apiRequestCancel_(p, user) {
  var r = Store.get('purchase.purchase_request', p.id); if (!r) throw new DtError('not_found', 'Not found');
  if (['draft', 'awaiting_approval', 'approved', 'acknowledged', 'deferred'].indexOf(r.status) < 0 || dtReqLines_(r.id).some(function (l) { return dtNum_(l.issued_qty) + dtNum_(l.ordered_qty) > 0; }))
    throw new DtError('invalid', 'Material was already given or ordered: close the lines that are no longer needed instead');
  var byRequester = r.requested_by === user.id || r.created_by === user.id;
  if (r.requested_by !== user.id && !user.can('purchase.purchase_order.create')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('request_cancel', user, function (tx) {
    Store.find('wf.approval_request', function (a) { return a.source_id === r.id && a.status === 'submitted'; }).forEach(function (a) { tx.update('wf.approval_request', a.id, { status: 'withdrawn', closed_at: new Date() }); });
    tx.update('purchase.purchase_request', r.id, { status: byRequester ? 'withdrawn' : 'cancelled' }, p.version);
    tx.log('purchase.purchase_request', r.id, byRequester ? 'withdraw' : 'cancel', p.reason || '');
    if (!byRequester) dtNotify_(tx, r.requested_by, r.pr_no + ': cancelled by ' + user.name + (p.reason ? ' · ' + p.reason : ''), 'request');
  });
  return apiRequestGet_({ id: r.id }, user);
}

/** Recompute a request's status from its lines (inside a save; pass the lines as they will be). */
function dtRequestStatus_(tx, r, lines) {
  if (['approved', 'acknowledged', 'deferred', 'part_done', 'done'].indexOf(r.status) < 0) return;
  var anyDone = lines.some(function (l) { return dtNum_(l.issued_qty) + dtNum_(l.ordered_qty) + dtNum_(l.closed_qty) > 0; });
  var all = lines.every(dtReqDone_);
  var st = all ? 'done' : anyDone ? 'part_done' : (r.status === 'done' || r.status === 'part_done' ? (r.acknowledged_at ? 'acknowledged' : 'approved') : r.status);
  if (st !== r.status) tx.update('purchase.purchase_request', r.id, { status: st });
}

/** Store: a draft request of everything at or below its reorder level (counting what is already on order). Drop 7.2: only a draft — the store checks it and sends it. */
function apiRequestReorder_(p, user) {
  var loc = dtMainStore_(user), items = Store.find('mdm.item', function (i) { return dtBool_(i.is_stocked) && i.status !== 'inactive' && dtNum_(i.reorder_level) > 0; });
  var onOrder = {};
  Store.find('purchase.purchase_order', function (o) { return ['draft', 'awaiting_approval', 'approved', 'part_received'].indexOf(o.status) >= 0; }).forEach(function (o) {
    Store.find('purchase.po_line', function (l) { return l.purchase_order_id === o.id; }).forEach(function (l) { onOrder[l.item_id] = (onOrder[l.item_id] || 0) + Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty)) * dtLineF_(l); });
  });
  Store.find('purchase.purchase_request', function (r) { return ['draft', 'awaiting_approval', 'approved', 'acknowledged', 'deferred', 'part_done'].indexOf(r.status) >= 0; }).forEach(function (r) {
    dtReqLines_(r.id).forEach(function (l) { onOrder[l.item_id] = (onOrder[l.item_id] || 0) + dtToBuy_(l); });
  });
  var bal = {}; Store.find('purchase.stock_balance', dtInTreeFn_(loc)).forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + dtNum_(b.on_hand) - dtNum_(b.reserved); });
  var lines = items.filter(function (i) { return (bal[i.id] || 0) + (onOrder[i.id] || 0) <= dtNum_(i.reorder_level) + 1e-9; }).map(function (i) {
    var q = dtCapToMax_(i, dtNum_(i.reorder_qty) || Math.max(1, dtNum_(i.reorder_level) * 2 - (bal[i.id] || 0) - (onOrder[i.id] || 0)), bal[i.id] || 0, onOrder[i.id] || 0);   // Drop 9.1: never above the most to keep
    return { item_id: i.id, qty: q, purpose: 'Below reorder level (' + Ledger.r2(bal[i.id] || 0) + ' left)' };
   }).filter(function (l) { return l.qty > 0; });
  if (!lines.length) return { none: true };
  return apiRequestSave_({ source: 'reorder_level', department_code: 'D4', reason: 'Reorder level', lines: lines, submit: false, confirmDuplicate: true }, user);   // open requests and orders are already netted
}

// ---------------------------------------------------------------- store issues
function apiIssuesPending_(p, user) {
  var loc = dtMainStore_(user), items = dtItemsById_(), names = dtNames_();
  var bal = {}; Store.find('purchase.stock_balance', dtInTreeFn_(loc)).forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + dtNum_(b.on_hand) - dtNum_(b.reserved); });
  return Store.find('purchase.purchase_request', dtReqOpen_).map(function (r) {
    var lines = dtReqLines_(r.id).filter(function (l) { return dtBool_((items[l.item_id] || {}).is_stocked) && dtToBuy_(l) > 0 && (bal[l.item_id] || 0) > 1e-9; }).map(function (l) {   // only what the store can give now
      var left = dtToBuy_(l), have = Math.max(0, Ledger.r2(bal[l.item_id] || 0));
      return { lineId: l.id, itemId: l.item_id, item: items[l.item_id].name, uom: l.uom_code, asked: dtNum_(l.qty), issued: dtNum_(l.issued_qty), left: left, available: have, canGive: Math.min(left, have), batch: Stock.lotted(items[l.item_id]),
        units: dtItemUnits_(items[l.item_id]), askedAs: l.entered_uom ? dtNum_(l.entered_qty) + ' ' + l.entered_uom : '' };
    });
    return { id: r.id, no: r.pr_no, date: r.request_date, by: names[r.requested_by], source: r.source, neededBy: r.needed_by, lines: lines, picked: typeof dtPickReady_ === 'function' ? dtPickReady_('issue', r.id) : [] };
  }).filter(function (r) { return r.lines.length; });
}

function apiIssueCreate_(p, user) {
  if (user.modules.X1 === false) throw new DtError('module_off', 'msg.module_off');
  var r = Store.get('purchase.purchase_request', p.requestId); if (!r) throw new DtError('not_found', 'Not found');
  if (!dtReqOpen_(r)) throw new DtError('invalid', 'This request is ' + r.status.replace('_', ' '));
  var lines = dtReqLines_(r.id), items = dtItemsById_(), loc = dtMainStore_(user), want = [];
  // Drop 9.5: from a picked pick list the goods go out exactly as picked; else pick.required may send the store to one
  var pk = p.pickListId && typeof dtPickForPost_ === 'function' ? dtPickForPost_(user, p.pickListId, 'issue', r.id) : null;
  if (pk) p.lines = Object.keys(pk.qty).map(function (id) { return { lineId: id, qty: pk.qty[id] }; });
  else if (typeof dtPickRequired_ === 'function') dtPickRequired_(user, 'issues', loc);
  dtList_(p.lines, 'lines').forEach(function (x) {
    var l = lines.filter(function (y) { return y.id === x.lineId; })[0], q = dtNum_(x.qty);
    if (l && x.uom && items[l.item_id]) { var e22 = [], qi = dtQtyIn_(items[l.item_id], { qty: x.qty, uom: x.uom }, 'qty', e22); if (e22.length) throw new DtError('invalid', 'invalid', e22); q = qi.base || 0; }   // Drop 9.2.2
    if (!l || q <= 0) return;
    if (q > dtToBuy_(l) + 1e-9) throw new DtError('invalid', 'invalid', [{ field: 'qty', message: items[l.item_id].name + ': only ' + dtToBuy_(l) + ' still asked for' }]);
    var ch = pk ? null : dtLotChosen_(user, items[l.item_id], loc, q, x.lots, x.pick_reason, { field: 'lots' });   // Drop 9.2: batches chosen by the store (else earliest due first)
    want.push({ l: l, q: q, it: items[l.item_id], lots: ch ? ch.lots : null, why: ch ? ch.reason : '', picks: pk ? pk.picks[l.id] : null });
  });
  if (!want.length) throw new DtError('invalid', 'Enter how much you are giving');
  var res = {};
  Tx.run('store_issue', user, function (tx) {
    var date = dtDay_(p.date), value = 0, byLedger = {};
    var moves = Stock.move(tx, user, want.map(function (w) {
      return { movement_type: r.source === 'production_store' ? 'issue_production' : 'issue_internal', date: date, item_id: w.it.id, location_id: loc, qty_out: w.q, lots: w.lots, picks: w.picks, pick_reason: w.why, source_table: 'purchase.purchase_request', source_id: r.id };
    }));
    want.forEach(function (w, i) {
      var v = -dtNum_(moves[i].value); value += v;
      var led = dtStockLedger_(user, w.it); byLedger[led] = Ledger.r2((byLedger[led] || 0) + v);
      w.l.issued_qty = dtNum_(w.l.issued_qty) + w.q;
      tx.update('purchase.purchase_request_line', w.l.id, { issued_qty: w.l.issued_qty });
    });
    value = Ledger.r2(value);
    if (value > 0) {
      var jl = [{ ledger_id: Ledger.setting(user, 'ledger.consumption'), debit: value, cost_centre_id: typeof dtCcOfDept_ === 'function' ? dtCcOfDept_(user, r.department_code) : '', line_narration: 'Department ' + r.department_code }];
      Object.keys(byLedger).forEach(function (k) { jl.push({ ledger_id: k, credit: byLedger[k] }); });
      Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.stock_ledger', sourceId: moves[0].id, module: 'X1', narration: 'Material given against ' + r.pr_no, lines: jl });
    }
    dtRequestStatus_(tx, r, lines);
    if (pk) dtPickPosted_(tx, user, pk, '');
    res.value = value; res.given = want.map(function (w) { return { item: w.it.name, qty: w.q }; });
  });
  return { result: res, pending: apiIssuesPending_({}, user) };
}

// ---------------------------------------------------------------- quotes and buying
/** What Purchase still has to buy: approved request lines not issued, ordered or closed. */
function apiToBuy_(p, user) {
  var items = dtItemsById_(), names = dtNames_(), loc = dtMainStore_(user);
  var bal = {}; Store.find('purchase.stock_balance', dtInTreeFn_(loc)).forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + dtNum_(b.on_hand) - dtNum_(b.reserved); });
  return Store.find('purchase.purchase_request', dtReqOpen_).map(function (r) {
    var lines = dtReqLines_(r.id).filter(function (l) { return dtToBuy_(l) > 0; });
    return { id: r.id, no: r.pr_no, by: names[r.requested_by], dept: r.department_code, source: r.source, neededBy: r.needed_by,
      quotes: Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === r.id && q.status !== 'withdrawn'; }).length,
      urgency: r.urgency || 'routine', status: r.status,
      lines: lines.map(function (l) { var it = items[l.item_id] || {}; return { id: l.id, item_id: l.item_id || '', item: it.name || l.description, mapped: !!l.item_id, qty: dtToBuy_(l), uom: l.uom_code, rate: dtNum_(l.estimated_rate), inStock: dtBool_(it.is_stocked) ? Ledger.r2(bal[l.item_id] || 0) : null }; }),
      value: Ledger.r2(lines.reduce(function (s, l) { return s + dtToBuy_(l) * dtNum_(l.estimated_rate); }, 0)) };
  }).filter(function (r) { return r.lines.length; });
}

function apiVendorList_(user) {
  var rating = {};   // Drop 19.43: each vendor's latest monthly rating, read once
  Store.find('purchase.vendor_score', function (s) { return s.composite !== '' && s.composite != null; }).forEach(function (s) { var r = rating[s.vendor_party_id]; if (!r || String(s.period) > r.p) rating[s.vendor_party_id] = { p: String(s.period), v: Math.round(dtNum_(s.composite)) }; });
  return Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; }).map(function (v) {
    var pt = dtParty_(v.party_id);
    return { id: pt.id, name: pt.name, city: (dtBillAddr_(pt.id) || {}).city || '', status: v.status, verified: pt.verification === 'verified', gstin: pt.gstin || '', rating: rating[v.party_id] ? rating[v.party_id].v : null };
  }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
}

/** A request fully taken up by orders that are still drafts: quotes may still be added for those orders. */
function dtReqInDraft_(r) {
  if (r.status !== 'done') return false;
  var ids = {}; dtReqLines_(r.id).forEach(function (l) { ids[l.id] = 1; });
  return Store.find('purchase.po_line', function (l) { return ids[l.request_line_id]; }).some(function (l) { var o = Store.get('purchase.purchase_order', l.purchase_order_id); return o && o.status === 'draft'; });
}
function apiQuoteSave_(p, user) {
  var r = Store.get('purchase.purchase_request', p.requestId); if (!r) throw new DtError('not_found', 'Not found');
  if (!dtReqOpen_(r) && !dtReqInDraft_(r)) throw new DtError('invalid', 'Quotes are taken for approved requests');
  var v = dtVendorByParty_(p.vendorPartyId); if (!v) throw new DtError('invalid', 'invalid', [{ field: 'vendor', message: 'Pick a vendor' }]);
  if (Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === r.id && q.vendor_party_id === p.vendorPartyId && q.status !== 'withdrawn'; }).length && !p.id)
    throw new DtError('invalid', 'invalid', [{ field: 'vendor', message: 'This vendor already quoted on this request: change that quote instead' }]);
  if (p.id) {   // review 4: the quote changed is this request's and vendor's, and not one the vendor sent through the portal
    var was0 = Store.get('purchase.supplier_quote', p.id);
    if (!was0 || was0.purchase_request_id !== r.id || was0.vendor_party_id !== p.vendorPartyId) throw new DtError('not_found', 'Not found');
    if (was0.source === 'vendor' && p.source !== 'vendor') throw new DtError('invalid', 'This quote was sent by the vendor through the vendor portal: ask the vendor to change it there');
  }
  if (dtNum_(p.freight) < 0) throw new DtError('invalid', 'invalid', [{ field: 'freight', message: 'Freight: 0 or more' }]);
  if (dtList_(p.lines, 'lines').some(function (l) { var d = dtNum_(l.discount_pct); return d < 0 || d >= 100; })) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: 'A discount from 0 to below 100 %' }]);
  var rfq = p.rfqId ? Store.get('purchase.rfq', p.rfqId) : null;
  if (p.rfqId && (!rfq || rfq.purchase_request_id !== r.id)) throw new DtError('invalid', 'This RFQ is for another request');
  if (rfq && ['issued', 'evaluation'].indexOf(rfq.status) < 0) throw new DtError('invalid', 'invalid', [{ field: 'rfq', message: 'This RFQ is ' + rfq.status + ': quotes are entered once it is issued and until it is awarded' }]);
  if (rfq && JSON.parse(rfq.vendor_party_ids || '[]').indexOf(p.vendorPartyId) < 0) throw new DtError('invalid', 'invalid', [{ field: 'vendor', message: 'This vendor was not invited to the RFQ' }]);
  var rl = {}; dtReqLines_(r.id).forEach(function (l) { rl[l.id] = l; });
  var lines = dtList_(p.lines, 'lines').filter(function (l) { return rl[l.request_line_id] && dtNum_(l.rate) > 0; });
  if (!lines.length) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: 'Enter the rate for at least one item' }]);
  if (dtVendorItemsOn_(user)) {   // Drop 19.68: a vendor quotes only for the items it is linked to
    var vl = dtVendorLinks_(p.vendorPartyId), its = dtItemsById_();
    var off = lines.filter(function (l) { var it = rl[l.request_line_id].item_id; return it && !vl[it]; });
    if (off.length) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: dtParty_(p.vendorPartyId).name + ' is not approved to supply ' + off.map(function (l) { return (its[rl[l.request_line_id].item_id] || {}).name; }).join(', ') }]);
  }
  // Drop 19.12: a quote in a currency: its rates are kept in it and worked in rupees at the quote's rate; landed cost stays in rupees
  var fx = typeof dtFxIn_ === 'function' ? dtFxIn_(user, p, p.quote_date ? dtDay_(p.quote_date) : dtDay_()) : null;
  if (fx) lines = lines.map(function (l) { return Object.assign({}, l, { _fx: dtR4_(l.rate), rate: dtR4_(dtNum_(l.rate) * fx.rate) }); });
  var res = {};
  Tx.run('quote_save', user, function (tx) {
    var taxable = Ledger.r2(lines.reduce(function (s, l) { var q = dtNum_(l.qty) || dtToBuy_(rl[l.request_line_id]); return s + Ledger.r2(q * dtNum_(l.rate) * (1 - dtNum_(l.discount_pct) / 100)); }, 0));
    var head = { purchase_request_id: r.id, vendor_party_id: p.vendorPartyId, quote_ref: p.quote_ref || '', quote_date: dtDay_(p.quote_date), valid_until: p.valid_until || '',
      delivery_days: p.delivery_days || '', freight: dtNum_(p.freight), payment_term_id: p.payment_term_id || v.payment_term_id || '', taxable_value: taxable,
      landed_value: Ledger.r2(taxable + dtNum_(p.freight)), status: 'received', choice_reason: '', rfq_id: rfq ? rfq.id : '', currency_code: fx ? fx.cur : '', fx_rate: fx ? fx.rate : '' };
    if (p.source === 'vendor') {   // Drop 19.78: a reply through the vendor portal
      var was = p.id ? Store.get('purchase.supplier_quote', p.id) : null;
      Object.assign(head, { source: 'vendor', submitted_at: new Date(), revision: was ? (was.source === 'vendor' ? dtNum_(was.revision) + 1 : 0) : 0 }, p.attachment_ref ? { attachment_ref: p.attachment_ref } : {});
    }
    if (rfq && rfq.status === 'issued') tx.update('purchase.rfq', rfq.id, { status: 'evaluation' });
    var q;
    if (p.id) { q = Store.get('purchase.supplier_quote', p.id); tx.update('purchase.supplier_quote', q.id, head); Store.find('purchase.supplier_quote_line', function (x) { return x.supplier_quote_id === q.id; }).forEach(function (x) { tx.update('purchase.supplier_quote_line', x.id, { deleted_at: new Date() }); }); }
    else q = tx.insert('purchase.supplier_quote', head);
    lines.forEach(function (l) {
      var x = rl[l.request_line_id];
      tx.insert('purchase.supplier_quote_line', { supplier_quote_id: q.id, request_line_id: x.id, item_id: x.item_id, qty: dtNum_(l.qty) || dtToBuy_(x), rate: dtNum_(l.rate), discount_pct: dtNum_(l.discount_pct), fx_price: fx ? l._fx : '' });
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
  var q = String(p.q || '').toLowerCase(), late = dtUserPartOn_(user, 'receiving') ? dtPoLate_(rows) : {};   // Drop 22: no lateness without receiving
  var asked = dtPoCancelAskedIds_();   // Drop 24: Cancel asked chip
  return rows.map(function (o) { return { id: o.id, no: o.po_no, date: o.po_date, vendor: dtParty_(o.vendor_party_id).name, total: dtNum_(o.total_value), status: o.status, archived: !!o._archived, lateDays: late[o.id] || 0, cancelAsked: !!asked[o.id] }; })
    .filter(function (o) { return (!q || (o.no + ' ' + o.vendor).toLowerCase().indexOf(q) >= 0) && (!p.late || o.lateDays > 0); })
    .sort(function (a, b) { return p.late ? b.lateDays - a.lateDays : String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}
/**
 * Drop 19.51: approved or part-received orders with goods still to come after the day they were due: per order the days since the
 * earliest such line's delivery date (else the order's expected date). One pass over the order lines.
 */
function dtPoLate_(orders) {
  var today = dtDay_(), want = {}, out = {};
  orders.forEach(function (o) { if (o.status === 'approved' || o.status === 'part_received') want[o.id] = o; });
  if (!Object.keys(want).length) return out;
  Store.find('purchase.po_line', function (l) { return want[l.purchase_order_id] && !l.deleted_at && dtNum_(l.received_qty) < dtNum_(l.qty) - 1e-9; }).forEach(function (l) {
    var due = l.delivery_date || want[l.purchase_order_id].expected_date; if (!due) return;
    var d = Math.round((today - dtDay_(due)) / 864e5); if (d > 0 && d > (out[l.purchase_order_id] || 0)) out[l.purchase_order_id] = d;
  });
  return out;
}

var TRACK_NAMES_ = { direct: 'Direct', standard: 'Contract rate', rfq: 'RFQ', spot: 'Spot purchase', emergency: 'Emergency' };   // spot and emergency: orders from before Drop 23 only
/** Drop 23: tracks no new order may take; Spot or emergency buy (QuickBuy.gs) replaces them. Orders already on them stay readable. */
var RETIRED_TRACKS_ = ['spot', 'emergency'];
/** The tracks this company uses and the one a new order starts with (Settings). */
function dtTracks_(user) {
  var allowed = String(Config.setting(user.companyId, 'purchase.allowed_tracks', 'direct,standard,rfq')).split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x && RETIRED_TRACKS_.indexOf(x) < 0; });
  if (!allowed.length) allowed = ['direct', 'standard', 'rfq'];
  var dflt = String(Config.setting(user.companyId, 'purchase.default_track', 'direct'));
  return { allowed: allowed, dflt: allowed.indexOf(dflt) >= 0 ? dflt : allowed[0] };
}
/** The live rate-contract line for a vendor and item on a date: {line, contract} or null. */
function dtContractRate_(vendorPartyId, itemId, date) {
  var d = dtDay_(date), best = null;
  Store.find('purchase.vendor_contract', function (c) { return c.vendor_party_id === vendorPartyId && c.status === 'active' && dtDay_(c.valid_from) <= d && dtDay_(c.valid_to) >= d; }).forEach(function (c) {
    Store.find('purchase.rate_contract_line', function (l) { return l.vendor_contract_id === c.id && l.item_id === itemId; }).forEach(function (l) { if (!best) best = { line: l, contract: c }; });
  });
  return best;
}
function dtVendorUsable_(v, track, poId) {
  if (['active', 'watch'].indexOf(v.status) >= 0) return '';
  if (v.status === 'temporary') return 'This vendor is temporary (for one emergency order, from before): complete its registration first';   // Drop 23: no new emergency orders
  return 'This vendor is ' + String(v.status).replace('_', ' ');
}

/** Drop 19.11: an order made from a quote, against the lowest quote of the same request: landed cost and the secondary score of each. */
function dtPoQuoteCheck_(user, o) {
  var mine = o.supplier_quote_id ? Store.get('purchase.supplier_quote', o.supplier_quote_id) : null; if (!mine) return null;
  var all = Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === mine.purchase_request_id && (!mine.rfq_id || q.rfq_id === mine.rfq_id) && q.status !== 'withdrawn' && !(typeof dtQuoteSealed_ === 'function' && dtQuoteSealed_(user, q)); });   // Drop 19.78: sealed ones left out
  if (!all.length) return null;   // Drop 19.78: every quote still sealed for this person
  var low = all.slice().sort(function (a, b) { return dtNum_(a.landed_value) - dtNum_(b.landed_value); })[0], sc = typeof dtQuoteScores_ === 'function' ? dtQuoteScores_(user, all) : null;
  var one = function (q) { return { vendor: dtParty_(q.vendor_party_id).name, landed: dtNum_(q.landed_value), score: sc && sc[q.id] ? sc[q.id].score : null, days: q.delivery_days === '' || q.delivery_days == null ? null : dtNum_(q.delivery_days) }; };
  return { chosen: one(mine), lowest: one(low), isLowest: dtNum_(mine.landed_value) <= dtNum_(low.landed_value) + 0.005, quotes: all.length, scored: !!sc };
}
function apiPoGet_(p, user) {
  var tracks = dtTracks_(user);
  var out = { canCreate: user.can('purchase.purchase_order.create'), fx: typeof dtFxLookup_ === 'function' ? dtFxLookup_(user) : null, jobOn: user.modules.JOB !== false, vendors: apiVendorList_(user), items: dtRequestLookups_(user).items, canNewItem: user.can('mdm.item.create'), canNewVendor: user.can('mdm.party.create') && user.can('mdm.vendor.create'), canCreate: user.can('purchase.purchase_order.create'), canCancel: user.can('purchase.purchase_order.cancel'),
    canShortClose: user.can('purchase.purchase_order.short_close'), canEdit: user.can('purchase.purchase_order.edit') || user.can('purchase.purchase_order.create'),
    terms: Store.all('mdm.payment_term').map(function (t) { return { id: t.id, name: t.name, days: dtNum_(t.days) }; }),
    quotesAbove: dtPSetting_(user, 'purchase.quotes_above', 50000), minQuotes: dtPSetting_(user, 'purchase.min_quotes', 3),
    tracks: tracks.allowed, defaultTrack: tracks.dflt,
    contracts: (function () {   // Drop 19.40: the contract lines read once (each active contract scanned them before)
      var live = {}; Store.find('purchase.vendor_contract', function (c) { return c.status === 'active' && dtDay_(c.valid_to) >= dtDay_(); }).forEach(function (c) { live[c.id] = c; });
      return Store.find('purchase.rate_contract_line', function (l) { return !!live[l.vendor_contract_id]; }).map(function (l) { var c = live[l.vendor_contract_id]; return { vendorId: c.vendor_party_id, itemId: l.item_id, rate: dtNum_(l.rate), no: c.contract_no }; });
    })(),
    vendorItems: Store.all('mdm.vendor_item').map(function (x) { return { vendorId: x.vendor_party_id, itemId: x.item_id, preference: dtNum_(x.preference) }; }),
    enforceVendorItems: dtVendorItemsOn_(user), canLinkItems: user.can('mdm.vendor.edit') };   // Drop 19.68
  out.myLimit = null;   // Drop 24: nobody approves their own order, so the sender's own limit is no longer shown
  out.selfApproves = dtSelfApproves_(user);
  if (!p.id) return out;
  var o = Store.get('purchase.purchase_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  out.cancelNow = dtPoCancelNow_(o, user);   // Drop 24: else Cancel is Ask to cancel
  var items = dtItemsById_(), names = dtNames_(), pt = dtParty_(o.vendor_party_id);
  var appr = o.approval_id ? Store.get('wf.approval_request', o.approval_id) : null;
  var co = Store.get('mdm.company', user.companyId) || {}, br = Store.get('mdm.branch', o.branch_id) || Store.all('mdm.branch')[0] || {};
  var amend = Store.find('purchase.po_amendment', function (a) { return a.purchase_order_id === o.id; }).sort(function (a, b) { return a.amendment_no - b.amendment_no; });
  out.order = { id: o.id, version: o.version, no: o.po_no, date: o.po_date, type: o.po_type, vendor: pt.name, vendorId: pt.id, vendorGstin: pt.gstin || '', vendorAddr: dtBillAddr_(pt.id) || {},
    vendorPhone: String(pt.primary_phone || '').replace(/[^0-9]/g, ''), lateDays: dtUserPartOn_(user, 'receiving') ? dtPoLate_([o])[o.id] || 0 : 0,   // Drop 19.64: follow up a late order on WhatsApp
    requestId: o.purchase_request_id, quoteId: o.supplier_quote_id, expected: o.expected_date, taxable: dtNum_(o.taxable_value), tax: dtNum_(o.tax_total), total: dtNum_(o.total_value), currency: o.currency_code || '', fxRate: dtNum_(o.fx_rate), fxTotal: dtNum_(o.fx_total),
    quoteCheck: dtPoQuoteCheck_(user, o),   // Drop 19.11
    dispatches: typeof dtDispatchesOf_ === 'function' ? dtDispatchesOf_(o.id) : [],   // Drop 19.88
    boes: typeof dtBoesOf_ === 'function' ? dtBoesOf_(o.id) : [], canBoe: !!o.currency_code && user.modules.EXIM !== false && user.can('fin.payment.create') && ['part_received', 'received', 'closed'].indexOf(o.status) >= 0,   // Drop 19.89
    advancePct: dtNum_(o.advance_pct), advanceAllowed: dtPoAdvance_(o).allowed, advancePaid: dtPoAdvance_(o).paid,   // Drop 19.85
    canPayAdvance: user.can('fin.payment.create') && ['approved', 'part_received'].indexOf(o.status) >= 0 && dtPoAdvance_(o).allowed - dtPoAdvance_(o).paid > 0.005,
    note: o.quotes_note, freight_terms: o.freight_terms || '', freight_estimate: o.freight_estimate === '' ? '' : dtNum_(o.freight_estimate), status: o.status, archived: !!o._archived, createdByMe: o.created_by === user.id, by: names[o.created_by],
    track: o.track || 'direct', trackReason: o.track_reason || '', oralBy: names[o.oral_approved_by] || '', writtenDue: o.written_approval_due || '',
    sentAt: o.sent_at || '', sentMethod: o.sent_method || '', ackOn: o.vendor_ack_on || '', ackRef: o.vendor_ack_ref || '', ackBy: o.vendor_ack_by || (o.vendor_ack_on ? 'staff' : ''), ackNote: o.vendor_ack_note || '', amendmentNo: dtNum_(o.amendment_no),
    amendments: amend.map(function (a) { return { no: a.amendment_no, reason: a.reason, before: dtNum_(a.value_before), after: dtNum_(a.value_after), status: a.status, at: a.created_at }; }),
    followups: Store.find('purchase.po_followup', function (f) { return f.purchase_order_id === o.id; }).sort(function (a, b) { return new Date(b.followup_on) - new Date(a.followup_on); })
      .map(function (f) { return { on: f.followup_on, note: f.note, next: f.next_on, by: names[f.created_by] }; }),
    company: { name: co.trade_name || co.legal_name, gstin: br.gstin || '', addr: [br.address_line1, br.city, br.pin_code].filter(Boolean).join(', ') },
    term: (Store.get('mdm.payment_term', o.payment_term_id) || {}).name,
    waitingFor: appr && appr.status === 'submitted' ? Store.find('wf.approval_step', function (s) { return s.approval_request_id === appr.id && !s.decision; }).map(function (s) { return names[s.assignee_user_id]; }) : [],
    approval: appr ? appr.status : null,
    cancelAsked: (function () {   // Drop 24: a cancel asked and still waiting
      var cx = ['draft', 'awaiting_approval', 'approved'].indexOf(o.status) >= 0 ? dtPoCancelAsked_(o.id) : null; if (!cx) return null;   // a draft sent back may have one too
      return { by: names[cx.raised_by], at: cx.submitted_at, reason: dtPoCancelReason_(cx), mine: cx.raised_by === user.id,
        waitingFor: Store.find('wf.approval_step', function (s) { return s.approval_request_id === cx.id && !s.decision; }).map(function (s) { return names[s.assignee_user_id]; }) };
    })(),
    cancelTurnedDown: (function () {   // Drop 24: the last cancel asked was turned down (nothing asked since)
      if (['awaiting_approval', 'approved'].indexOf(o.status) < 0) return null;
      var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'po_cancel'; })[0]; if (!tt) return null;
      var last = Store.find('wf.approval_request', function (a) { return a.source_id === o.id && a.transaction_type_id === tt.id; }).sort(function (a, b) { return new Date(a.submitted_at || 0) - new Date(b.submitted_at || 0); }).pop();
      if (!last || ['rejected', 'returned'].indexOf(last.status) < 0) return null;
      var st = Store.find('wf.approval_step', function (s) { return s.approval_request_id === last.id && (s.decision === 'reject' || s.decision === 'return'); })[0] || {};
      return { by: names[st.assignee_user_id] || '', comment: st.comment || '', at: last.closed_at };
    })(),
    lines: dtPoLines_(o.id).map(function (l) {
      var it = items[l.item_id] || {}, tc = dtTaxCode_(l.tax_code_id);
      return { id: l.id, item_id: l.item_id, item: it.name, hsn: it.hsn_sac, uom: l.uom_code, factor: dtLineF_(l), base: it.base_uom, qty: dtNum_(l.qty), rate: dtNum_(l.rate), discount_pct: dtNum_(l.discount_pct), net: dtNum_(l.net_rate), fxPrice: dtNum_(l.fx_price), fxNet: dtNum_(l.fx_net),
        gst: dtNum_(tc.gst_rate), amount: Ledger.r2(dtNum_(l.qty) * dtNum_(l.net_rate)), received: dtNum_(l.received_qty), accepted: dtNum_(l.accepted_qty), rejected: dtNum_(l.rejected_qty), billed: dtNum_(l.billed_qty),
        request_line_id: l.request_line_id || '', contract: !!l.rate_contract_line_id, override: l.rate_override_reason || '', delivery: l.delivery_date || '', coa: dtBool_(l.coa_required), basis: l.service_basis || '', service: (items[l.item_id] || {}).kind === 'service',
        promised: typeof dtPoPromise_ === 'function' ? (dtPoPromise_(l.id) || {}).on || '' : '', promises: typeof dtPoPromises_ === 'function' ? dtPoPromises_(l.id) : [] };   // Drop 19.78
    }),
    receipts: user.tableHidden && user.tableHidden('purchase.goods_receipt') ? [] : Store.find('purchase.goods_receipt', function (g) { return g.purchase_order_id === o.id; }).map(function (g) { return { id: g.id, no: g.grn_no, date: g.received_on, status: g.status }; }),
    bills: user.tableHidden && user.tableHidden('purchase.supplier_bill') ? [] : Store.find('purchase.supplier_bill', function (b) { return b.purchase_order_id === o.id; }).map(function (b) { return { id: b.id, no: b.bill_no, vendorNo: b.vendor_bill_no, total: dtNum_(b.total_value), status: b.status }; }) };
  // roles pass 5: the rates and the order's value, its receipts and its bills only for those who may see them (gate security sees the order, not its prices)
  if (!user.can('purchase.po_line.view')) {
    out.order.lines = out.order.lines.map(function (l) { return { id: l.id, item_id: l.item_id, item: l.item, hsn: l.hsn, gst: l.gst, uom: l.uom, factor: l.factor, base: l.base, qty: l.qty, received: l.received, accepted: l.accepted, rejected: l.rejected, delivery: l.delivery, service: l.service, coa: l.coa, basis: l.basis, promised: l.promised, promises: l.promises }; });
    ['taxable', 'tax', 'total', 'fxTotal', 'quoteCheck', 'advancePct', 'advanceAllowed', 'advancePaid', 'amendments'].forEach(function (k) { out.order[k] = k === 'amendments' ? [] : null; });
    out.order.canPayAdvance = false; out.order.noRates = true;
  }
  if (!user.can('purchase.goods_receipt.view')) out.order.receipts = [];
  if (!user.can('purchase.supplier_bill.view')) out.order.bills = [];
  return out;
}

/**
 * Save a draft order: from a chosen quote (vendor and rates come from it), from the lines of one or several requests (consolidation), or typed directly.
 * p: {id?, version?, track, track_reason, requestId?, quoteId?, vendorPartyId, po_type, expected_date, payment_term_id, quotes_note,
 *     lines:[{item_id, qty, rate, discount_pct, request_line_id?, rate_override_reason?, delivery_date?}], submit?}
 * Tracks: standard = rates from a live rate contract (a different rate needs a reason); rfq = an awarded RFQ quote; direct = simple buying with the quotes limit.
 * Drop 23: spot and emergency are refused (Spot or emergency buy, QuickBuy.gs); orders already on them stay readable.
 */
function apiPoSave_(p, user) {
  var o = p.id ? Store.get('purchase.purchase_order', p.id) : null;
  if (p.id && !o) throw new DtError('not_found', 'Not found');
  if (o && o.status !== 'draft') throw new DtError('invalid', 'This order is already ' + o.status.replace('_', ' '));
  if (!o && typeof dtDocGate_ === 'function') dtDocGate_(user, p.quoteId ? (Store.get('purchase.supplier_quote', p.quoteId) || {}).vendor_party_id : p.vendorPartyId, 'a new purchase order');   // Drop 17.2
  var items = dtItemsById_(), errs = [], date = dtDay_(p.po_date), quote = null, req = null;
  if (p.quoteId && typeof dtQuoteSealed_ === 'function' && dtQuoteSealed_(user, Store.get('purchase.supplier_quote', p.quoteId))) throw new DtError('invalid', 'This quote is sealed until the reply-by date of its RFQ');   // Drop 19.78
  if (p.quoteId) {
    quote = Store.get('purchase.supplier_quote', p.quoteId); if (!quote) throw new DtError('not_found', 'Quote not found');
    if (quote.rfq_id && typeof dtEarlyAwardWhy_ === 'function') { var ew = dtEarlyAwardWhy_(user, Store.get('purchase.rfq', quote.rfq_id)); if (ew) throw new DtError('invalid', ew); }   // Amplify 12 Dec 2026: no order from a sealed RFQ's quote before its date below L2
    p.vendorPartyId = quote.vendor_party_id; p.requestId = quote.purchase_request_id;
    if (!p.lines || !p.lines.length) p.lines = Store.find('purchase.supplier_quote_line', function (x) { return x.supplier_quote_id === quote.id; })
      .map(function (x) { return { item_id: x.item_id, qty: dtNum_(x.qty), uom: (items[x.item_id] || {}).base_uom, rate: quote.currency_code && x.fx_price !== '' && x.fx_price != null ? dtNum_(x.fx_price) : dtNum_(x.rate), discount_pct: dtNum_(x.discount_pct), request_line_id: x.request_line_id }; });   // a quote is in base units
    if (quote.currency_code && quote.currency_code !== 'INR') { p.currency = quote.currency_code; p.fx_rate = dtNum_(quote.fx_rate); }   // Drop 19.12
  }
  var tracks = dtTracks_(user), track = p.track || (quote && quote.rfq_id ? 'rfq' : o && o.track ? o.track : tracks.dflt);
  if (RETIRED_TRACKS_.indexOf(track) >= 0) throw new DtError('invalid', 'invalid', [{ field: 'track', message: 'msg.use_quick_buy' }]);   // Drop 23
  if (tracks.allowed.indexOf(track) < 0) errs.push({ field: 'track', message: 'The ' + track + ' track is not used here' });
  // Drop 11.4: rates entered in a currency; everything else works in rupees at the order's rate
  var fx = typeof dtFxIn_ === 'function' ? dtFxIn_(user, p, date) : null;
  if (fx && ((quote && quote.currency_code !== fx.cur) || track === 'standard' || (track === 'rfq' && !quote))) errs.push({ field: 'currency', message: 'Rate contracts and rupee quotes are in rupees: use another track for an order in ' + fx.cur });   // Drop 19.12: a quote in a currency makes an order in it
  else if (fx) p = Object.assign({}, p, { lines: (p.lines || []).map(function (l) { return Object.assign({}, l, { _fx: dtR4_(l.rate), rate: dtR4_(dtNum_(l.rate) * fx.rate) }); }) });
  var rfq = null;
  if (track === 'rfq') {
    rfq = quote && quote.rfq_id ? Store.get('purchase.rfq', quote.rfq_id) : (p.rfqId ? Store.get('purchase.rfq', p.rfqId) : null);
    if (!rfq || rfq.status !== 'awarded' || (quote && rfq.awarded_quote_id !== quote.id)) errs.push({ field: 'track', message: 'An RFQ order comes from the awarded quote of an RFQ' });
  }
  var pt = dtParty_(p.vendorPartyId), v = dtVendorByParty_(p.vendorPartyId);
  if (!v) errs.push({ field: 'vendor', message: 'Pick a vendor' });
  else {
    var why = dtVendorUsable_(v, track, o && o.id);
    if (why) errs.push({ field: 'vendor', message: why });
    if (pt.verification !== 'verified' && v.status !== 'temporary') errs.push({ field: 'vendor', message: pt.name + ' is not verified yet: Accounts must verify the party first' });
  }
  // request lines: from one request or several (consolidation)
  var rl = {}, reqs = {};
  if (p.requestId) { req = Store.get('purchase.purchase_request', p.requestId); if (req) reqs[req.id] = req; }
  dtList_(p.lines, 'lines').forEach(function (l) {
    if (!l.request_line_id || rl[l.request_line_id]) return;
    var x = Store.get('purchase.purchase_request_line', l.request_line_id); if (!x) return;
    var r = reqs[x.purchase_request_id] || Store.get('purchase.purchase_request', x.purchase_request_id); reqs[r.id] = r;
    dtReqLines_(r.id).forEach(function (y) { rl[y.id] = y; });
  });
  if (o) dtPoLines_(o.id).forEach(function (l) { if (l.request_line_id && !rl[l.request_line_id]) { var x = Store.get('purchase.purchase_request_line', l.request_line_id); if (x) { var r = Store.get('purchase.purchase_request', x.purchase_request_id); reqs[r.id] = r; dtReqLines_(r.id).forEach(function (y) { rl[y.id] = y; }); } } });
  var heldBy = {}; if (o) dtPoLines_(o.id).forEach(function (l) { if (l.request_line_id) heldBy[l.request_line_id] = (heldBy[l.request_line_id] || 0) + dtNum_(l.qty) * dtLineF_(l); });   // base units
  Object.keys(reqs).forEach(function (k) {
    var r = reqs[k];
    if (!(dtReqOpen_(r) || (r.status === 'done' && Object.keys(heldBy).some(function (id) { return rl[id] && rl[id].purchase_request_id === r.id; })))) errs.push({ field: 'lines', message: r.pr_no + ' is not approved' });
  });
  if (!req && Object.keys(reqs).length) req = reqs[Object.keys(reqs)[0]];
  var enforce = dtVendorItemsOn_(user);   // Drop 19.68
  var linked = {}; if (enforce && v) Store.find('mdm.vendor_item', function (x) { return x.vendor_party_id === pt.id; }).forEach(function (x) { linked[x.item_id] = true; });
  var lines = dtList_(p.lines, 'lines').filter(function (l) { return l.item_id && dtNum_(l.qty) > 0; });
  if (!lines.length) errs.push({ field: 'lines', message: 'Add at least one item' });
  var calc = lines.map(function (l) {
    var it = items[l.item_id];
    if (!it) { errs.push({ field: 'lines', message: 'Unknown item' }); return null; }
    var t = Tax.forItem(it, date);
    if (t.error) { errs.push({ field: 'lines', message: t.error }); return null; }
    if (enforce && !linked[it.id]) errs.push({ field: 'lines', message: pt.name + ' is not approved to supply ' + it.name });
    // Drop 9.2.1: the line's unit (Buy in by default; a request line's is the base unit) and its factor; requests, contracts and quotes are in base units
    var un; try { un = dtLineUnit_(it, l.uom, l.request_line_id ? it.base_uom : it.purchase_uom); } catch (e) { errs.push(e.errors && e.errors[0] ? e.errors[0] : { field: 'lines', message: String(e.message) }); return null; }
    var bq = dtNum_(l.qty) * un.factor;
    if (!dtWholeOk_(un.uom, dtNum_(l.qty))) errs.push({ field: 'lines', message: it.name + ': ' + un.uom + ' is counted in whole numbers' });
    if (l.request_line_id) {
      var x = rl[l.request_line_id];
      if (!x) errs.push({ field: 'lines', message: it.name + ' is not on the request' });
      else if (bq > dtToBuy_(x) + (heldBy[x.id] || 0) + 1e-9) errs.push({ field: 'lines', message: it.name + ': only ' + (dtToBuy_(x) + (heldBy[x.id] || 0)) + ' ' + it.base_uom + ' still to buy' });
    }
    var cr = v ? dtContractRate_(pt.id, it.id, date) : null;
    if (track === 'standard') {
      if (!cr) errs.push({ field: 'lines', message: it.name + ': no live rate contract with ' + pt.name + ' (use RFQ or spot)' });
      else {
        var crRate = dtR4_(dtNum_(cr.line.rate) * un.factor);
        if (l.rate === '' || l.rate == null) l.rate = crRate;
        if (Math.abs(dtNum_(l.rate) - crRate) > 1e-9 && !String(l.rate_override_reason || '').trim()) errs.push({ field: 'lines', message: it.name + ': the contract rate is ' + crRate + (un.factor !== 1 ? ' a ' + un.uom : '') + '; say why this rate differs' });
        var max = dtNum_(cr.line.max_qty);
        if (max > 0 && dtNum_(cr.line.ordered_qty) + bq > max + 1e-9) errs.push({ field: 'lines', message: it.name + ': the contract ceiling (' + max + ' ' + it.base_uom + ') would be passed' });
      }
    }
    if (!(dtNum_(l.rate) > 0)) errs.push({ field: 'lines', message: it.name + ': enter the rate' });
    var net = dtR4_(dtNum_(l.rate) * (1 - dtNum_(l.discount_pct) / 100));
    return { l: l, it: it, tc: t.tc, net: net, taxable: Ledger.r2(dtNum_(l.qty) * net), cr: track === 'standard' ? cr : null, un: un, bq: bq };
  });
  var adv = p.advance_pct === '' || p.advance_pct == null ? 0 : Number(p.advance_pct);   // Drop 19.85
  if (!(adv >= 0 && adv <= 100)) errs.push({ field: 'advance_pct', message: 'An advance is 0 to 100 % of the order' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var intra = dtVendorState_(pt.id) === dtBranchState_(user) || !dtVendorState_(pt.id);
  var res = {};
  Tx.run('po_save', user, function (tx) {
    var taxable = 0, tax = 0;
    calc.forEach(function (c) { c.g = dtGst_(c.taxable, c.tc, intra, !!fx); taxable += c.taxable; tax += c.g.total; });   // from abroad: IGST is paid at customs
    taxable = Ledger.r2(taxable); tax = Ledger.r2(tax);
    var fxNet = function (c) { return dtR4_(c.l._fx * (1 - dtNum_(c.l.discount_pct) / 100)); };
    var allService = calc.every(function (c) { return !dtBool_(c.it.is_stocked) && c.it.kind === 'service'; });
    var head = { po_date: date, po_type: p.po_type === 'job_work' && user.modules.JOB !== false ? 'job_work' : (allService ? 'service' : 'standard'), vendor_party_id: pt.id, purchase_request_id: req ? req.id : '', supplier_quote_id: quote ? quote.id : '',
      deliver_to_location_id: p.location_id || dtMainStore_(user), expected_date: p.expected_date || '', payment_term_id: p.payment_term_id || (quote && quote.payment_term_id) || v.payment_term_id,
      vendor_state_code: dtVendorState_(pt.id), taxable_value: taxable, tax_total: tax, total_value: Ledger.r2(taxable + tax), quotes_note: p.quotes_note || '', advance_pct: dtNum_(p.advance_pct) || '', freight_terms: ['included', 'extra_on_bill', 'we_pay_transporter', 'vendor_pays'].indexOf(p.freight_terms) >= 0 ? p.freight_terms : '', freight_estimate: ['extra_on_bill', 'we_pay_transporter'].indexOf(p.freight_terms) < 0 || p.freight_estimate === '' || p.freight_estimate == null ? '' : Ledger.r2(p.freight_estimate), status: 'draft',
      track: track, track_reason: String(p.track_reason || '').trim(), rfq_id: rfq ? rfq.id : '', currency_code: fx ? fx.cur : '', fx_rate: fx ? fx.rate : '', fx_total: fx ? Ledger.r2(calc.reduce(function (s, c) { return s + Ledger.r2(dtNum_(c.l.qty) * fxNet(c)); }, 0)) : '' };
    if (!o) { head.po_no = Numbers.next(tx, user, 'purchase_order', date); head.amendment_no = 0; o = tx.insert('purchase.purchase_order', head); }
    else {
      tx.update('purchase.purchase_order', o.id, head, p.version);
      dtPoLines_(o.id).forEach(function (l) {
        if (l.request_line_id && rl[l.request_line_id]) { rl[l.request_line_id].ordered_qty = dtNum_(rl[l.request_line_id].ordered_qty) - dtNum_(l.qty) * dtLineF_(l); }
        tx.update('purchase.po_line', l.id, { deleted_at: new Date() });
      });
    }
    calc.forEach(function (c, i) {
      tx.insert('purchase.po_line', { purchase_order_id: o.id, line_no: i + 1, item_id: c.it.id, description: c.it.name, qty: dtNum_(c.l.qty), uom_code: c.un.uom, factor: c.un.factor,
        rate: dtNum_(c.l.rate), discount_pct: dtNum_(c.l.discount_pct), net_rate: c.net, tax_code_id: c.tc.id, request_line_id: c.l.request_line_id || '',
        rate_contract_line_id: c.cr ? c.cr.line.id : '', rate_override_reason: String(c.l.rate_override_reason || '').trim(), delivery_date: c.l.delivery_date || '', coa_required: dtBool_(c.it.coa_required),
        service_basis: c.it.kind === 'service' ? (['lump_sum', 'per_day', 'per_unit'].indexOf(c.l.service_basis) >= 0 ? c.l.service_basis : 'lump_sum') : '',
        fx_price: fx ? c.l._fx : '', fx_net: fx ? fxNet(c) : '', received_qty: 0, accepted_qty: 0, rejected_qty: 0, billed_qty: 0 });
      if (c.l.request_line_id) { var x = rl[c.l.request_line_id]; x.ordered_qty = dtNum_(x.ordered_qty) + c.bq; }
    });
    Object.keys(reqs).forEach(function (k) {
      var mineL = Object.keys(rl).map(function (id) { return rl[id]; }).filter(function (x) { return x.purchase_request_id === k; });
      mineL.forEach(function (x) { tx.update('purchase.purchase_request_line', x.id, { ordered_qty: Math.max(0, dtNum_(x.ordered_qty)) }); });
      dtRequestStatus_(tx, reqs[k], mineL);
    });
    if (quote) {
      Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === quote.purchase_request_id && q.status !== 'withdrawn' && (!quote.rfq_id || q.rfq_id === quote.rfq_id); }).forEach(function (q) {
        tx.update('purchase.supplier_quote', q.id, { status: q.id === quote.id ? 'chosen' : 'not_chosen', choice_reason: q.id === quote.id ? (p.quotes_note || '') : '' });
      });
    }
    res.id = o.id;
  });
  if (p.submit) return apiPoSubmit_({ id: res.id, budget_ok: p.budget_ok, budget_reason: p.budget_reason, budget_ask: p.budget_ask }, user);
  return apiPoGet_({ id: res.id }, user);
}

/**
 * Send the order for approval (Drop 24: never to the sender), or approve it at once when the sender's level is on purchase.self_approve_levels.
 * Direct: above the quotes limit, fewer quotes than required or a quote other than the lowest needs a reason and at least the manager.
 * Drop 23: a draft still on the spot or emergency track is refused; an emergency order approved orally before is recorded in writing through Approvals.
 */
function apiPoSubmit_(p, user) {
  var o = Store.get('purchase.purchase_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  if (o.status !== 'draft') throw new DtError('invalid', 'This order is already ' + o.status.replace('_', ' '));
  if (typeof dtDocGate_ === 'function') dtDocGate_(user, o.vendor_party_id, 'a purchase order');   // Drop 17.2
  var lines = dtPoLines_(o.id), total = dtNum_(o.total_value), exception = [], track = o.track || 'direct', notes = [];
  if (RETIRED_TRACKS_.indexOf(track) >= 0) throw new DtError('invalid', 'invalid', [{ field: 'track', message: 'msg.retired_track' }]);   // Drop 23: an old spot or emergency draft goes to another track first
  // quotes on the request(s) this order serves; an order combining several requests counts each vendor once
  var reqIds = {}; if (o.purchase_request_id) reqIds[o.purchase_request_id] = 1;
  lines.forEach(function (l) { var rl = l.request_line_id ? Store.get('purchase.purchase_request_line', l.request_line_id) : null; if (rl) reqIds[rl.purchase_request_id] = 1; });
  var quotes = Store.find('purchase.supplier_quote', function (q) { return reqIds[q.purchase_request_id] && q.status !== 'withdrawn'; });
  if (Object.keys(reqIds).length > 1) { var byV = {}; quotes.forEach(function (q) { if (!byV[q.vendor_party_id]) byV[q.vendor_party_id] = q; }); quotes = Object.keys(byV).map(function (k) { return byV[k]; }); }
  if (track === 'direct') {
    var above = dtPSetting_(user, 'purchase.quotes_above', 50000), minQ = dtPSetting_(user, 'purchase.min_quotes', 3);
    if (dtNum_(o.taxable_value) > above && minQ > 0) {
      if (quotes.length < minQ) exception.push('Only ' + quotes.length + ' quote(s); ' + minQ + ' are needed above ₹' + above.toLocaleString('en-IN'));
      if (o.supplier_quote_id && quotes.length) {
        var seenQ = quotes.filter(function (q) { return !(typeof dtQuoteSealed_ === 'function' && dtQuoteSealed_(user, q)); });   // review 2: sealed quotes are not compared
        var low = seenQ.length ? Math.min.apply(null, seenQ.map(function (q) { return dtNum_(q.landed_value); })) : Infinity, mine = Store.get('purchase.supplier_quote', o.supplier_quote_id);
        if (mine && seenQ.length && dtNum_(mine.landed_value) > low + 0.005) exception.push('Not the lowest quote (₹' + low.toFixed(2) + ' was lower)');
      }
    }
    if (exception.length && !String(o.quotes_note || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'quotes_note', message: exception.join('. ') + '. Say why.' }]);
  }
  // Drop 11.1: over the budget
  var bg = typeof dtBudRun_ === 'function' ? dtBudRun_(user, p, { table: 'purchase.purchase_order', id: o.id, no: o.po_no, date: o.po_date }, dtBudPoParts_(user, lines, false), false) : null;
  if (bg && bg.answer) { var bo = apiPoGet_({ id: o.id }, user); bo.budgetCheck = bg.answer.budgetCheck; return bo; }
  var rule = dtAmountRule_(user, 'purchase_order'), need = rule.need(total);
  if (exception.length) need = rule.atLeast(need, rule.manager());
  var out = {};
  // above the last tier the General Manager can be asked to recommend first; the owner then decides
  var recommend = need === 'L1' && user.level !== 'L1' && user.roles.indexOf('GM') < 0 && Config.setting(user.companyId, 'purchase.top_tier_recommend', 'no') === 'yes' && rule.tiers.indexOf('R:GM') >= 0;
  // Drop 24: nobody approves their own order. Only a level on purchase.self_approve_levels is approved as sent; an owner who is not
  // goes to another person at L1 (the raiser is never asked: dtApprovers_ leaves them out).
  var selfOk = dtSelfApproves_(user);
  if (!selfOk && user.level === 'L1') need = 'L1';
  Tx.run('po_submit', user, function (tx) {
    if (bg && bg.record) bg.record(tx);
    if (!selfOk) {
      var req = dtRaiseApprovalFor_(tx, user, rule.tt, { table: 'purchase.purchase_order', id: o.id, no: o.po_no, total: total, hash: dtPoHash_(o, lines), link: 'buy', part: recommend ? 'R' : 'A', makers: [o.created_by] }, total, recommend ? 'R:GM' : need, 'D4',   // roles pass 5: nor the order's maker
        (recommend ? ['Recommend to the owner'] : []).concat(exception).join('. '));
      tx.update('purchase.purchase_order', o.id, { status: 'awaiting_approval', approval_id: req.id });
      out.result = { status: 'awaiting_approval', approvers: req._names, notes: notes };
    } else {
      dtPoApproved_(tx, o, lines);
      tx.log('purchase.purchase_order', o.id, 'approve', 'No approver needed: ' + user.name + ' is at level ' + user.level);
      out.result = { status: 'approved', notes: notes, selfApproved: true };
    }
  });
  var r = apiPoGet_({ id: o.id }, user); r.result = out.result; return r;
}
/** An approved order: the item remembers the rate, contracts count the quantity, requesters hear which vendor and when. */
function dtPoApproved_(tx, o, lines) {
  tx.update('purchase.purchase_order', o.id, { status: 'approved' });
  var told = {}, vendor = dtParty_(o.vendor_party_id).name;
  lines.forEach(function (l) {
    tx.update('mdm.item', l.item_id, { last_purchase_rate: dtR4_(dtNum_(l.net_rate) / dtLineF_(l)) });   // per base unit
    if (l.rate_contract_line_id) { var c = Store.get('purchase.rate_contract_line', l.rate_contract_line_id); if (c) tx.update('purchase.rate_contract_line', c.id, { ordered_qty: dtNum_(c.ordered_qty) + dtNum_(l.qty) * dtLineF_(l) }); }
    if (l.request_line_id) {
      var x = Store.get('purchase.purchase_request_line', l.request_line_id), r = x && Store.get('purchase.purchase_request', x.purchase_request_id);
      if (r && !told[r.id]) { told[r.id] = true; dtNotify_(tx, r.requested_by, r.pr_no + ': ordered from ' + vendor + ' (' + o.po_no + ')' + (o.expected_date ? ', expected ' + Utilities.formatDate(dtDay_(o.expected_date), 'Asia/Kolkata', 'dd-MM-yyyy') : ''), 'request'); }
    }
  });
}

/**
 * Cancel an order. A draft never sent is cancelled at once by its maker. Drop 24: once sent (a draft sent back too) (waiting or approved), only a level on
 * purchase.self_approve_levels cancels at once; anyone else asks: an approval of type po_cancel to someone one level up, never the asker,
 * and the order stays as it is until it is decided (dtPoCancelDecide_). A reason always; goods received stop it as before.
 */
function apiPoCancel_(p, user) {
  var o = Store.get('purchase.purchase_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  var lines = dtPoLines_(o.id);
  if (['draft', 'awaiting_approval', 'approved'].indexOf(o.status) < 0 || lines.some(function (l) { return dtNum_(l.received_qty) > 0; })) throw new DtError('invalid', 'Goods were received against this order: close it short instead');
  var reason = String(p.reason || '').trim();
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  if (dtPoCancelNow_(o, user)) {
    Tx.run('po_cancel', user, function (tx) { dtPoCancelIn_(tx, o, lines, reason, p.version); });
    return apiPoGet_({ id: o.id }, user);
  }
  if (dtPoCancelAsked_(o.id)) throw new DtError('invalid', 'msg.po_cancel_waiting');
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'po_cancel'; })[0];
  var total = dtNum_(o.total_value), out = {};
  Tx.run('po_cancel_ask', user, function (tx) {
    var req = dtRaiseApprovalFor_(tx, user, tt, { table: 'purchase.purchase_order', id: o.id, no: o.po_no, total: total, hash: dtPoHash_(o, lines), link: 'buy', kind: 'cancel' }, total, dtLevelAbove_(user.level), 'D4', reason);
    tx.log('purchase.purchase_order', o.id, 'status', 'Asked to cancel: ' + reason);
    out.approvers = req._names;
  });
  var r = apiPoGet_({ id: o.id }, user); r.result = { status: 'cancel_asked', approvers: out.approvers }; return r;
}
/** Drop 24: who cancels at once: a level on purchase.self_approve_levels, or the maker of a draft never sent (no approval ever raised
 *  for it). A draft sent before and sent back follows the ask rule as a sent order does. */
function dtPoCancelNow_(o, user) { return dtSelfApproves_(user) || (o.status === 'draft' && !o.approval_id && o.created_by === user.id); }
/** Drop 24: a cancel asked on an order now in draft still stands when it was asked while the order was a draft: never sent, or sent
 *  back (its approval closed) before the ask. Else the order went back to draft after the ask and the ask no longer stands. */
function dtPoAskedAsDraft_(o, r) {
  var a = o.approval_id ? Store.get('wf.approval_request', o.approval_id) : null; if (!a) return true;
  if (['returned', 'rejected', 'withdrawn'].indexOf(a.status) < 0) return false;
  return !a.closed_at || !r.submitted_at || new Date(a.closed_at) <= new Date(r.submitted_at);
}
/** Drop 24: cancel inside a save: requests given back, open approvals withdrawn (but `keep`, the cancel request being decided), logged. */
function dtPoCancelIn_(tx, o, lines, reason, version, keep) {
  dtPoReleaseRequest_(tx, o, lines, function (l) { return dtNum_(l.qty) * dtLineF_(l); });   // the request counts in the stock unit
  Store.find('wf.approval_request', function (a) { return a.source_id === o.id && ['submitted', 'in_review'].indexOf(a.status) >= 0 && a.id !== keep; }).forEach(function (a) { tx.update('wf.approval_request', a.id, { status: 'withdrawn', closed_at: new Date() }); });
  tx.update('purchase.purchase_order', o.id, { status: 'cancelled' }, version);
  tx.log('purchase.purchase_order', o.id, 'cancel', reason);
}
/** Drop 24: the cancel request still waiting on an order, or null. */
function dtPoCancelAsked_(poId) {
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'po_cancel'; })[0]; if (!tt) return null;
  return Store.find('wf.approval_request', function (a) { return a.source_id === poId && a.transaction_type_id === tt.id && ['submitted', 'in_review'].indexOf(a.status) >= 0; })[0] || null;
}
/** Drop 24: why a cancel was asked: kept on the approval request itself (wf.approval_request.reason), so no edit-log read. */
function dtPoCancelReason_(r) { return r ? String(r.reason || '') : ''; }
/** Drop 24: an order going back to draft takes its open cancel asks with it (a resent order is a new order to cancel). */
function dtPoCancelAsksOff_(tx, poId, now) {
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'po_cancel'; })[0]; if (!tt) return;
  Store.find('wf.approval_request', function (a) { return a.source_id === poId && a.transaction_type_id === tt.id && ['submitted', 'in_review'].indexOf(a.status) >= 0; })
    .forEach(function (a) { tx.update('wf.approval_request', a.id, { status: 'withdrawn', closed_at: now || new Date() }); });
}
/** Drop 24: ids of orders with a cancel asked and still waiting: one pass over the open requests (for the list). */
function dtPoCancelAskedIds_() {
  var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'po_cancel'; })[0], out = {}; if (!tt) return out;
  Store.find('wf.approval_request', function (a) { return a.transaction_type_id === tt.id && ['submitted', 'in_review'].indexOf(a.status) >= 0; }).forEach(function (a) { out[a.source_id] = true; });
  return out;
}
/** Give back to the request what an order will no longer bring (qtyOf(line) per order line). */
function dtPoReleaseRequest_(tx, o, lines, qtyOf) {
  var reqs = {};
  lines.forEach(function (l) {
    if (!l.request_line_id) return;
    var x = Store.get('purchase.purchase_request_line', l.request_line_id); if (!x) return;
    var r = reqs[x.purchase_request_id] || (reqs[x.purchase_request_id] = { r: Store.get('purchase.purchase_request', x.purchase_request_id), rl: {} });
    if (!Object.keys(r.rl).length) dtReqLines_(r.r.id).forEach(function (y) { r.rl[y.id] = y; });
    var y = r.rl[x.id]; y.ordered_qty = Math.max(0, dtNum_(y.ordered_qty) - qtyOf(l)); tx.update('purchase.purchase_request_line', y.id, { ordered_qty: y.ordered_qty });
  });
  Object.keys(reqs).forEach(function (k) {
    // Month 6 (ported from the Purchase & Stores app's pass 6): the request's own status is passed as it is: dressing a done request up as part
    // done made dtRequestStatus_ see no change, so a request with quantity given back (order cancelled, amended down or closed short) stayed done and left the to-buy list
    dtRequestStatus_(tx, reqs[k].r, Object.keys(reqs[k].rl).map(function (id) { return reqs[k].rl[id]; }));
  });
}

/** Accept less than ordered: the rest is no longer expected. */
function apiPoShortClose_(p, user) {
  var o = Store.get('purchase.purchase_order', p.id); if (!o) throw new DtError('not_found', 'Not found');
  if (['approved', 'part_received', 'received'].indexOf(o.status) < 0) throw new DtError('invalid', 'This order is ' + o.status.replace('_', ' '));
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  var lines = dtPoLines_(o.id);
  if (lines.some(function (l) { return dtNum_(l.received_qty) - dtNum_(l.accepted_qty) - dtNum_(l.rejected_qty) > 1e-9; })) throw new DtError('invalid', 'Goods are still being inspected');
  Tx.run('po_short_close', user, function (tx) {
    dtPoReleaseRequest_(tx, o, lines, function (l) { return Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty)) * dtLineF_(l); });
    lines.forEach(function (l) { if (dtNum_(l.accepted_qty) < dtNum_(l.qty)) tx.update('purchase.po_line', l.id, { qty: dtNum_(l.accepted_qty) }); });
    var billed = lines.every(function (l) { return dtNum_(l.billed_qty) >= dtNum_(l.accepted_qty) - 1e-9; });
    // Month 6 (ported from the Purchase & Stores app's pass 6): the order's value follows its lines as an amendment's does (it kept the value of
    // what was never delivered); an order from abroad carries no GST (IGST is paid at customs) and keeps its total in its currency too
    var fx = !!o.currency_code, intra = dtVendorState_(o.vendor_party_id) === dtBranchState_(user) || !dtVendorState_(o.vendor_party_id), taxable = 0, tax = 0, fxTotal = 0;
    lines.forEach(function (l) {
      var q = Math.min(dtNum_(l.qty), dtNum_(l.accepted_qty)), tv = Ledger.r2(q * dtNum_(l.net_rate));
      taxable += tv; tax += dtGst_(tv, dtTaxCode_(l.tax_code_id), intra, fx).total; if (fx) fxTotal += Ledger.r2(q * dtNum_(l.fx_net));
    });
    taxable = Ledger.r2(taxable); tax = Ledger.r2(tax);
    var upd = { status: billed ? 'closed' : 'received', taxable_value: taxable, tax_total: tax, total_value: Ledger.r2(taxable + tax) };
    if (fx) upd.fx_total = Ledger.r2(fxTotal);
    tx.update('purchase.purchase_order', o.id, upd, p.version);
    tx.log('purchase.purchase_order', o.id, 'short_close', p.reason);
  });
  return apiPoGet_({ id: o.id }, user);
}

/** Drop 24: is this approval a request to cancel a purchase order? */
function dtIsPoCancel_(r) { var tt = Store.get('mdm.transaction_type', r.transaction_type_id); return !!tt && tt.code === 'po_cancel'; }
function dtPoCancelView_(r, user) {
  var o = Store.get('purchase.purchase_order', r.source_id) || {}, items = dtItemsById_();
  return { icon: 'cancel', cancel: true, order: { id: o.id, no: o.po_no, customer: dtParty_(o.vendor_party_id).name, total: dtNum_(o.total_value), status: o.status },
    reason: dtPoCancelReason_(r) || null,
    lines: dtPoLines_(o.id).map(function (l) { return { item: (items[l.item_id] || {}).name, qty: dtNum_(l.qty), list: dtNum_(l.rate), pct: dtNum_(l.discount_pct), net: Ledger.r2(dtNum_(l.qty) * dtNum_(l.net_rate)) }; }) };
}
/** Drop 24: approved = the order is cancelled as Cancel does; turned down or sent back = it stays as it was (the asker is told by approvals.decide). */
function dtPoCancelDecide_(tx, user, r, decision, comment, now) {
  var o = Store.get('purchase.purchase_order', r.source_id), lines = dtPoLines_(o.id), why = dtPoCancelReason_(r);
  if (o.status === 'draft' && !dtPoAskedAsDraft_(o, r)) {   // went back to draft since it was asked: this ask no longer stands
    tx.update('wf.approval_request', r.id, { status: 'voided', closed_at: now });
    return { status: o.status, no: o.po_no, message: 'The order went back to draft after the cancel was asked, so the ask no longer stands' };
  }
  if (decision === 'approve') {
    if (['draft', 'awaiting_approval', 'approved'].indexOf(o.status) < 0 || lines.some(function (l) { return dtNum_(l.received_qty) > 0; })) {
      tx.update('wf.approval_request', r.id, { status: 'voided', closed_at: now });
      return { status: o.status, no: o.po_no, message: 'Goods were received against this order: close it short instead' };
    }
    tx.update('wf.approval_request', r.id, { status: 'approved', closed_at: now });
    dtPoCancelIn_(tx, o, lines, (why || 'Cancelled') + ' (cancel approved by ' + user.name + (comment ? ': ' + comment : '') + ')', undefined, r.id);
    return { status: 'cancelled', no: o.po_no };
  }
  tx.update('wf.approval_request', r.id, { status: decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
  tx.log('purchase.purchase_order', o.id, 'reject', 'Cancel turned down by ' + user.name + (comment ? ': ' + comment : ''));
  return { status: o.status, no: o.po_no };
}
/** Approval hooks used by approvals.decide for purchase documents. */
function dtUserName_(id) { var u = id ? Store.get('mdm.user', id) : null; return u ? u.display_name : ''; }
function dtApprovalSource_(table) {
  if (table === 'sales.quotation') return QUOTE_SOURCE_;   // Drop 13.1
  if (table === 'purchase.quick_purchase') return QUICK_SOURCE_;   // Drop 23: spot and emergency purchases
  if (table === 'purchase.purchase_order') return {
    link: 'buy',
    view: function (r, user) {
      if (dtIsPoCancel_(r)) return dtPoCancelView_(r, user);   // Drop 24: asked to cancel
      var o = Store.get('purchase.purchase_order', r.source_id) || {}, items = dtItemsById_();
      return { icon: 'shopping_bag', order: { id: o.id, no: o.po_no, customer: dtParty_(o.vendor_party_id).name, total: dtNum_(o.total_value), status: o.status },
        reason: [o.track === 'emergency' && o.written_approval_due ? 'Emergency, approved orally by ' + dtUserName_(o.oral_approved_by) + ': record it within ' + dtPSetting_(user, 'purchase.emergency_record_hours', 24) + ' hours' : '',
          o.track && o.track !== 'direct' ? (TRACK_NAMES_[o.track] || o.track) + (o.track_reason ? ': ' + o.track_reason : '') : '', o.quotes_note || ''].filter(String).join(' · ') || null,
        lines: dtPoLines_(o.id).map(function (l) { return { item: (items[l.item_id] || {}).name, qty: dtNum_(l.qty), list: dtNum_(l.rate), pct: dtNum_(l.discount_pct), net: Ledger.r2(dtNum_(l.qty) * dtNum_(l.net_rate)) }; }) };
    },
    decide: function (tx, user, r, decision, comment, now) {
      if (dtIsPoCancel_(r)) return dtPoCancelDecide_(tx, user, r, decision, comment, now);   // Drop 24: asked to cancel
      var o = Store.get('purchase.purchase_order', r.source_id), lines = dtPoLines_(o.id);
      if (o.track === 'emergency' && o.status !== 'awaiting_approval') {
        // the written record of an oral emergency approval: the order already went ahead
        tx.update('wf.approval_request', r.id, { status: decision === 'approve' ? 'approved' : 'rejected', closed_at: now });
        tx.update('purchase.purchase_order', o.id, { written_approval_due: '' });
        tx.log('purchase.purchase_order', o.id, decision === 'approve' ? 'approve' : 'reject', 'Emergency approval recorded in writing' + (comment ? ': ' + comment : ''));
        if (decision !== 'approve') Store.find('mdm.user', function (u) { return u.status === 'active' && !dtBool_(u.is_protected); }).forEach(function (u) {
          var c = Auth.context(u, Store.get('mdm.company', user.companyId), ''); if (c.level === 'L1') dtNotify_(tx, u.id, o.po_no + ': the oral emergency approval was not confirmed by ' + user.name + (comment ? ' · ' + comment : ''), 'buy');
        });
        return { status: o.status, no: o.po_no };
      }
      if (decision === 'approve' && dtPoHash_(o, lines) !== r.document_hash) {
        tx.update('wf.approval_request', r.id, { status: 'voided', closed_at: now }); tx.update('purchase.purchase_order', o.id, { status: 'draft' }); dtPoCancelAsksOff_(tx, o.id, now);
        return { status: 'draft', no: o.po_no, message: 'The order changed after it was sent, so it went back to draft' };
      }
      var isRec = Store.find('wf.approval_step', function (st) { return st.approval_request_id === r.id && st.part === 'R'; }).length > 0;
      if (decision === 'approve' && isRec) {
        // the General Manager recommended: the owner now decides
        tx.update('wf.approval_request', r.id, { status: 'approved', closed_at: now });
        var req2 = dtRaiseApprovalFor_(tx, Auth.context(Store.get('mdm.user', r.raised_by), Store.get('mdm.company', user.companyId), ''), Store.get('mdm.transaction_type', r.transaction_type_id),
          { table: 'purchase.purchase_order', id: o.id, no: o.po_no, total: dtNum_(o.total_value), hash: r.document_hash, link: 'buy', makers: [o.created_by] }, dtNum_(r.value), 'L1', 'D4', 'Recommended by ' + user.name + (comment ? ': ' + comment : ''));
        tx.update('purchase.purchase_order', o.id, { approval_id: req2.id });
        tx.log('purchase.purchase_order', o.id, 'recommend', 'Recommended to the owner' + (comment ? ': ' + comment : ''));
        return { status: 'awaiting_approval', no: o.po_no, message: 'Recommended: the owner decides now' };
      }
      if (decision === 'approve') { tx.update('wf.approval_request', r.id, { status: 'approved', closed_at: now }); dtPoApproved_(tx, o, lines); return { status: 'approved', no: o.po_no }; }
      tx.update('wf.approval_request', r.id, { status: decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
      tx.update('purchase.purchase_order', o.id, { status: 'draft' }); dtPoCancelAsksOff_(tx, o.id, now);   // Drop 24: a cancel asked goes with it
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
  if (table === 'purchase.po_amendment') return {
    link: 'buy',
    view: function (r, user) {
      var a = Store.get('purchase.po_amendment', r.source_id) || {}, o = Store.get('purchase.purchase_order', a.purchase_order_id) || {}, ch = [];
      try { ch = JSON.parse(a.changes || '{}').lines || []; } catch (e) { ch = []; }
      return { icon: 'edit_note', order: { id: o.id, no: o.po_no + ' · amendment ' + a.amendment_no, customer: dtParty_(o.vendor_party_id).name, total: dtNum_(a.value_after), status: o.status }, reason: a.reason,
        lines: ch.map(function (c) { return { item: c.item, qty: c.qty, list: c.rate, pct: 0, net: Ledger.r2(c.qty * c.net) }; }) };
    },
    decide: function (tx, user, r, decision, comment, now) {
      var a = Store.get('purchase.po_amendment', r.source_id), o = Store.get('purchase.purchase_order', a.purchase_order_id);
      tx.update('wf.approval_request', r.id, { status: decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
      if (decision === 'approve') { dtApplyAmendment_(tx, user, o, a); return { status: 'applied', no: o.po_no }; }
      tx.update('purchase.po_amendment', a.id, { status: 'rejected' });
      return { status: 'rejected', no: o.po_no };
    }
  };
  if (table === 'mdm.party_document') return WAIVER_SOURCE_;
  if (table === 'mdm.party_doc_exception') return EXPIRY_SOURCE_;   // Drop 17.2
  if (table === 'purchase.inventory_adjustment') return ADJUST_SOURCE_;   // Drop 9.1
  if (table === 'fin.voucher' && typeof VOUCHER_SOURCE_ !== 'undefined') return VOUCHER_SOURCE_;   // Drop 10.1
  throw new DtError('setup', 'No approval handler for ' + table);
}

// ---------------------------------------------------------------- goods received and inspection
function dtNeedsInspection_(user, item) { return user.modules.QC !== false && dtBool_(item.inspection_required); }
function dtPending_(l) { return dtNum_(l.received_qty) - dtNum_(l.accepted_qty) - dtNum_(l.rejected_qty); }
function dtToReceive_(l) { return Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty) - dtPending_(l)); }

function apiGrnPending_(p, user) {
  var items = dtItemsById_(), names = dtNames_(), today = dtDay_(), qc = user.modules.QC !== false, byReceiver = Config.setting(user.companyId, 'purchase.inspection_by', 'inspector') === 'receiver';
  var gateReq = Config.setting(user.companyId, 'purchase.gate_entry_required', 'no') === 'yes';
  return Store.find('purchase.purchase_order', function (o) { return ['approved', 'part_received'].indexOf(o.status) >= 0; }).map(function (o) {
    var lines = dtPoLines_(o.id).filter(function (l) { return dtToReceive_(l) > 0; });
    var gates = Store.find('purchase.gate_entry', function (e) { return e.purchase_order_id === o.id && e.status === 'arrived'; }).map(function (e) { return { id: e.id, no: e.entry_no, vehicle: e.vehicle_no || '', challan: e.challan_no || '', at: e.arrived_at }; });
    return { id: o.id, no: o.po_no, date: o.po_date, expected: o.expected_date, overdue: !!o.expected_date && dtDay_(o.expected_date) < today, vendor: dtParty_(o.vendor_party_id).name, type: o.po_type, mine: o.created_by === user.id && dtSetting_(user, 'purchase.receive_own_order', 'no') !== 'yes', by: names[o.created_by],
      gates: gates, gateRequired: gateReq && o.po_type !== 'service',
      lines: lines.map(function (l) {
        var it = items[l.item_id] || {}, cl = qc && it.kind !== 'service' ? dtChecklistFor_(it.id, 'receiving', today) : null;
        return { poLineId: l.id, itemId: l.item_id || "", item: it.name, uom: l.uom_code, factor: dtLineF_(l), base: it.base_uom, ordered: dtNum_(l.qty), received: dtNum_(l.accepted_qty), left: dtToReceive_(l), due: l.delivery_date || o.expected_date || '',
          inspect: qc && it.kind !== 'service' && (!!cl || dtBool_(it.inspection_required)) && !(cl && byReceiver), checklist: cl && byReceiver ? { version: dtNum_(cl.cl.version_no), params: cl.params.map(dtParamOut_) } : null,
          coa: dtBool_(l.coa_required) || dtBool_(it.coa_required), expiry: dtBool_(it.has_expiry) || /expiry/.test(String(it.tracking || '')), batch: Stock.tracked(it), shelfLife: dtNum_(it.shelf_life_days) };
      }) };
  }).filter(function (o) { return o.lines.length; });
}

/** Post accepted quantities: stock (stocked items) or expense, against goods received, bill pending. One journal per source. */
/** Tell each requester their material arrived (accepted quantity). */
function dtArrivalNotice_(tx, grn, parts) {
  var told = {};
  parts.forEach(function (x) {
    if (x.q <= 0 || !x.pl.request_line_id) return;
    var rl = Store.get('purchase.purchase_request_line', x.pl.request_line_id), r = rl && Store.get('purchase.purchase_request', rl.purchase_request_id);
    if (!r) return;
    var k = r.id + x.it.id; if (told[k]) return; told[k] = true;
    dtNotify_(tx, r.requested_by, r.pr_no + ': ' + x.it.name + ' ' + x.q + ' ' + (x.pl.uom_code || '') + (x.it.kind === 'service' ? ' confirmed done' : ' arrived and accepted') + ' (' + grn.grn_no + ')', 'request');
  });
}
function dtPostAccepted_(tx, user, grn, parts, sourceTable, sourceId, date) {
  dtArrivalNotice_(tx, grn, parts);
  var byLedger = {}, total = 0, moves = [], jwDr = {}, jwCr = {};
  parts.forEach(function (x) {
    if (x.q <= 0) return;
    var v = Ledger.r2(x.q * dtNum_(x.pl.net_rate));
    if (dtBool_(x.it.is_stocked) && user.modules.X1 !== false) {
      // Drop 9.2: the goods go into their batch (made on the first receipt)
      var lotId = x.gl && Stock.tracked(x.it) ? dtLotFor_(tx, user, x.it, { batch_no: x.gl.batch_no, mfg_date: x.gl.mfg_date, expiry_date: x.gl.expiry_date, coa_ref: x.gl.coa_ref, vendor: grn.vendor_party_id, grnId: grn.id, date: date }) : '';
      // Drop 9.2.1: stock is in base units: qty × the order line's factor, at its rate ÷ factor (the value is the same)
      var f = dtLineF_(x.pl);
      var mv = Stock.move(tx, user, [{ movement_type: 'receipt', date: date, item_id: x.it.id, location_id: grn.location_id, lot_id: lotId, qty_in: x.q * f, unit_cost: f === 1 ? dtNum_(x.pl.net_rate) : v / (x.q * f), source_table: 'purchase.goods_receipt', source_id: grn.id }])[0];
      if (x.gl) tx.update('purchase.grn_line', x.gl.id, { stock_ledger_id: mv.id, lot_id: lotId });
      x.lotId = lotId;
      var led = dtStockLedger_(user, x.it); byLedger[led] = Ledger.r2((byLedger[led] || 0) + v);
      moves.push(mv);
      var jw = typeof dtJobConsume_ === 'function' ? dtJobConsume_(tx, user, grn, x) : null;   // job work: the material used moves into the processed goods
      if (jw && jw.value) { Object.keys(jw.debit).forEach(function (k) { jwDr[k] = Ledger.r2((jwDr[k] || 0) + jw.debit[k]); }); Object.keys(jw.credit).forEach(function (k) { jwCr[k] = Ledger.r2((jwCr[k] || 0) + jw.credit[k]); }); }
    } else { var e = dtExpenseLedger_(user, x.it), cc = typeof dtCcOfReqLine_ === 'function' ? dtCcOfReqLine_(user, x.pl.request_line_id) : '', ek = e + (cc ? '|' + cc : ''); byLedger[ek] = Ledger.r2((byLedger[ek] || 0) + v); }   // Drop 11.1: the asking department's cost centre
    total = Ledger.r2(total + v);
  });
  if (total <= 0) return null;
  var jl = Object.keys(byLedger).map(function (k) { var y = k.split('|'); return { ledger_id: y[0], debit: byLedger[k], cost_centre_id: y[1] || '' }; });
  jl.push({ ledger_id: Ledger.setting(user, 'ledger.grn_clearing'), credit: total, line_narration: grn.grn_no });
  Object.keys(jwDr).forEach(function (k) { var n = Ledger.r2(jwDr[k] - (jwCr[k] || 0)); if (n > 0) jl.push({ ledger_id: k, debit: n, line_narration: 'Material used by the job worker' }); else if (n < 0) jl.push({ ledger_id: k, credit: -n }); });
  Object.keys(jwCr).forEach(function (k) { if (!jwDr[k]) jl.push({ ledger_id: k, credit: jwCr[k], line_narration: 'Material used by the job worker' }); });
  return Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: sourceTable, sourceId: sourceId, module: 'C4', narration: 'Goods received ' + grn.grn_no + ' · ' + dtParty_(grn.vendor_party_id).name, lines: jl });
}

function dtPoReceiptStatus_(tx, o, lines) {
  var full = lines.every(function (l) { return dtNum_(l.accepted_qty) >= dtNum_(l.qty) - 1e-9; });
  var any = lines.some(function (l) { return dtNum_(l.received_qty) > 0; });
  var billed = full && lines.every(function (l) { return dtNum_(l.billed_qty) >= dtNum_(l.accepted_qty) - 1e-9; });
  var st = billed ? 'closed' : full ? 'received' : any ? 'part_received' : o.status;
  if (st !== o.status) tx.update('purchase.purchase_order', o.id, { status: st });
}

// ---------------------------------------------------------------- supplier bills: three-way match
function dtBillable_P_(l) { return Math.max(0, dtNum_(l.accepted_qty) - dtNum_(l.billed_qty)); }

function apiPBillsPending_(p, user) {
  var items = dtItemsById_();
  return Store.find('purchase.purchase_order', function (o) { return ['approved', 'part_received', 'received'].indexOf(o.status) >= 0; }).map(function (o) {
    var lines = dtPoLines_(o.id).filter(function (l) { return dtBillable_P_(l) > 0; });
    return { id: o.id, no: o.po_no, currency: o.currency_code || '', fxRate: o.currency_code && typeof dtFxRate_ === 'function' ? dtFxRate_(user, o.currency_code, dtDay_()) || dtNum_(o.fx_rate) : 0, vendor: dtParty_(o.vendor_party_id).name, vendorGstin: dtParty_(o.vendor_party_id).gstin || '', mine: o.created_by === user.id,
      reverseCharge: !o.currency_code && lines.some(function (l) { return dtHsnRcm_((items[l.item_id] || {}).hsn_sac); }),   // Drop 19.81
      lines: lines.map(function (l) { var it = items[l.item_id] || {}; return { poLineId: l.id, item: it.name, uom: l.uom_code, qty: dtBillable_P_(l), rate: o.currency_code ? dtNum_(l.fx_net) : dtNum_(l.net_rate), tax_code_id: l.tax_code_id, gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate) }; }) };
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
  var vinv = p.vendorInvoiceId && typeof dtVinvFor_ === 'function' ? dtVinvFor_(user, p, o) : null;   // Drop 19.78: from a bill the vendor uploaded
  var pt = dtParty_(o.vendor_party_id), errs = [], date = dtDay_(p.vendor_bill_date), items = dtItemsById_();
  var no = String(p.vendor_bill_no || '').trim();
  var fx = o.currency_code && typeof dtFxIn_ === 'function' ? dtFxIn_(user, { currency: o.currency_code, fx_rate: p.fx_rate }, date) : null;   // Drop 11.4: the rate of the bill's day
  if (!no) errs.push({ field: 'vendor_bill_no', message: 'msg.required' });
  var fy = Ledger.year(user, date);
  if (no && Store.find('purchase.supplier_bill', function (b) { return b.vendor_party_id === pt.id && String(b.vendor_bill_no).toUpperCase() === no.toUpperCase() && b.status !== 'cancelled' && new Date(b.vendor_bill_date) >= new Date(fy.start_date) && new Date(b.vendor_bill_date) <= new Date(fy.end_date); }).length)
    errs.push({ field: 'vendor_bill_no', message: 'Bill ' + no + ' from ' + pt.name + ' is already entered this year' });
  var lines = dtPoLines_(o.id), pct = dtPSetting_(user, 'purchase.rate_tolerance_pct', 0.5), amtTol = dtPSetting_(user, 'purchase.rate_tolerance_amount', 1);
  var want = dtList_(p.lines, 'lines').map(function (x, i) {
    var l = x && lines.filter(function (y) { return y.id === x.poLineId; })[0], q = dtNum_(x && x.qty);
    if (!l) return null;
    if (!isFinite(q) || q < 0 || q > 1e9) { errs.push({ field: 'bq' + i, message: 'Enter the quantity billed' }); return null; }   // pass 4: a word or a negative quantity
    if (q === 0) return null;   // a line left at 0 is not billed
    var it = items[l.item_id], issues = [];
    var can = dtBillable_P_(l), tol = can * dtNum_(it.qty_tolerance_pct) / 100;
    if (q > can + tol + 1e-9) issues.push(['qty_over', 'Billed ' + q + ', received and accepted ' + can]);
    var fxp = fx ? (x.rate === '' || x.rate === undefined ? dtNum_(l.fx_net) : Number(x.rate)) : null;
    var rate = fx ? dtR4_(fxp * fx.rate) : x.rate === '' || x.rate === undefined ? dtNum_(l.net_rate) : Number(x.rate);
    if (typeof x.rate === 'object' && x.rate !== null || !isFinite(fx ? fxp : rate) || !isFinite(rate) || rate <= 0 || (fx ? fxp : rate) > 1e9) { errs.push({ field: 'br' + i, message: 'Enter the rate on the bill' }); return null; }   // pass 4: a negative, nil or word rate posted a bill that cannot be paid
    if (fx) { if (fxp - dtNum_(l.fx_net) > Math.max(dtNum_(l.fx_net) * pct / 100, amtTol / fx.rate) + 1e-9) issues.push(['rate_over', 'Rate ' + fxp + ' ' + fx.cur + ' against ' + dtNum_(l.fx_net) + ' on the order']); }
    else if (rate - dtNum_(l.net_rate) > Math.max(dtNum_(l.net_rate) * pct / 100, amtTol) + 1e-9) issues.push(['rate_over', 'Rate ' + rate + ' against ' + dtNum_(l.net_rate) + ' on the order']);
    // the GST rate comes only from the item master on the bill's date (its HSN code's rate, or its own exception), never typed on the bill
    var tf = Tax.forItem(it, date); if (tf.error && !tf.tc) { errs.push({ field: 'lines', message: tf.error }); return null; }
    var tc = tf.tc ? tf.tc.id : l.tax_code_id;
    return { l: l, it: it, q: q, rate: rate, fxp: fxp, tc: dtTaxCode_(tc), issues: issues };
  }).filter(Boolean);
  if (!want.length) errs.push({ field: 'lines', message: 'Enter at least one line of the bill' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var gst = String(p.vendor_gstin || '').trim().toUpperCase(), head = [];
  if (gst && pt.gstin && gst !== String(pt.gstin).toUpperCase()) head.push('GSTIN on the bill ' + gst + ' is not the vendor\'s ' + pt.gstin);
  var intra = dtVendorState_(pt.id) === dtBranchState_(user) || !dtVendorState_(pt.id);
  // Drop 19.81: reverse charge (we pay the GST): as said on the form, else when an item's HSN/SAC code is notified for it; never on a bill in a currency
  var rcm = !fx && (p.reverse_charge === undefined || p.reverse_charge === '' || p.reverse_charge === null ? want.some(function (w) { return dtHsnRcm_(w.it.hsn_sac); }) : dtBool_(p.reverse_charge));
  var res = {};
  Tx.run('pbill_create', user, function (tx) {
    var term = Store.get('mdm.payment_term', o.payment_term_id) || { days: 0 };
    var taxable = 0, sum = { cgst: 0, sgst: 0, igst: 0, cess: 0 };
    want.forEach(function (w) { w.taxable = fx ? Ledger.r2(Ledger.r2(w.q * w.fxp) * fx.rate) : Ledger.r2(w.q * w.rate); w.g = dtGst_(w.taxable, w.tc, intra, !!fx); taxable += w.taxable; ['cgst', 'sgst', 'igst', 'cess'].forEach(function (k) { sum[k] = Ledger.r2(sum[k] + w.g[k]); }); });
    taxable = Ledger.r2(taxable);
    var tax = Ledger.r2(sum.cgst + sum.sgst + sum.igst + sum.cess), gross = Ledger.r2(taxable + (rcm ? 0 : tax)), grand = fx ? gross : Math.round(gross);
    var reasons = head.concat(want.reduce(function (a, w) { return a.concat(w.issues.map(function (i) { return w.it.name + ': ' + i[1]; })); }, []));
    var b = tx.insert('purchase.supplier_bill', { bill_no: Numbers.next(tx, user, 'supplier_bill', date), vendor_bill_no: no, vendor_bill_date: date, vendor_party_id: pt.id, purchase_order_id: o.id,
      vendor_gstin: gst || pt.gstin || '', place_of_supply: dtBranchState_(user), taxable_value: taxable, tax_total: tax, round_off: Ledger.r2(grand - gross), total_value: grand,
      due_date: dtAddDays_(date, dtNum_(term.days)), reverse_charge: rcm, match_status: reasons.length ? 'on_hold' : 'matched', hold_reason: reasons.join('; '), status: 'on_hold', currency_code: fx ? fx.cur : '', fx_rate: fx ? fx.rate : '', fx_total: fx ? Ledger.r2(want.reduce(function (s, w) { return s + Ledger.r2(w.q * w.fxp); }, 0)) : '' });
    if (reasons.length) {   // the difference becomes a dispute with the vendor
      var vr = dtBillVariance_(want), vt = vr.type || (head.length ? 'gst' : 'combined');
      tx.update('purchase.supplier_bill', b.id, { variance_type: vt, variance_amount: vr.amount });
      tx.insert('purchase.bill_dispute', { supplier_bill_id: b.id, variance_type: vt, variance_amount: vr.amount, status: 'open' });
      tx.log('purchase.supplier_bill', b.id, 'dispute', reasons.join('; '));
    }
    want.forEach(function (w, i) {
      w.row = tx.insert('purchase.bill_line', { supplier_bill_id: b.id, line_no: i + 1, po_line_id: w.l.id, item_id: w.it.id, qty: w.q, rate: w.rate, taxable_value: w.taxable, tax_code_id: w.tc.id,
        cgst: w.g.cgst, sgst: w.g.sgst, igst: w.g.igst, match_result: w.issues.length ? w.issues[0][0] : 'ok', match_note: w.issues.map(function (x) { return x[1]; }).join('; '), fx_price: fx ? w.fxp : '' });
      w.l.billed_qty = dtNum_(w.l.billed_qty) + w.q;
      tx.update('purchase.po_line', w.l.id, { billed_qty: w.l.billed_qty });   // held bills keep their quantity so it is not billed twice
    });
    if (!reasons.length) dtPostBill_(tx, user, b, want.map(function (w) { return { pl: w.l, it: w.it, q: w.q, taxable: w.taxable, tc: w.tc, g: w.g }; }), pt, intra);
    if (typeof dtIcMarkPosted_ === 'function') dtIcMarkPosted_(tx, user, b.id);   // Drop 8.6.3: from a bill a group company sent
    if (vinv) dtVinvTaken_(tx, user, vinv, b.id);   // Drop 19.78
    dtPoReceiptStatus_(tx, o, lines);
    res.id = b.id;
  });
  return apiPBillGet_({ id: res.id }, user);
}

/** Journal for a matched or released bill, and the payable open item. */
function dtPostBill_(tx, user, b, lines, pt, intra) {
  var v = dtVendorByParty_(pt.id) || {}, date = dtDay_(b.vendor_bill_date), rcm = dtBool_(b.reverse_charge);
  var atOrder = Ledger.r2(lines.reduce(function (s, x) { return s + Ledger.r2(x.q * dtNum_(x.pl.net_rate)); }, 0));
  var taxable = dtNum_(b.taxable_value), variance = Ledger.r2(taxable - atOrder), grand = dtNum_(b.total_value), round = dtNum_(b.round_off);
  var jl = [{ ledger_id: Ledger.setting(user, 'ledger.grn_clearing'), debit: atOrder, line_narration: 'Goods at order rates' }];
  if (dtIsFx_(b)) {   // Drop 11.4: the order's rate against the bill's day
    var po = Store.get('purchase.purchase_order', b.purchase_order_id) || {}, fxv = Ledger.r2(lines.reduce(function (s, x) { return s + Ledger.r2(x.q * dtNum_(x.pl.fx_net)) * (dtNum_(b.fx_rate) - dtNum_(po.fx_rate)); }, 0));
    if (Math.abs(variance - fxv) < 1) fxv = variance;   // rounding goes with the exchange difference
    if (fxv > 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.fx_loss'), debit: fxv, line_narration: 'Order at ' + dtNum_(po.fx_rate) + ', bill at ' + dtNum_(b.fx_rate) });
    if (fxv < 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.fx_gain'), credit: -fxv, line_narration: 'Order at ' + dtNum_(po.fx_rate) + ', bill at ' + dtNum_(b.fx_rate) });
    variance = Ledger.r2(variance - fxv);
  }
  // Drop 19.84: the difference on goods still held goes into their value (their receipt's place and batch); the rest to price differences
  if (!dtIsFx_(b) && user.modules.X1 !== false) lines.forEach(function (x) {
    if (!dtBool_(x.it.is_stocked)) return;
    var lv = Ledger.r2(x.taxable - x.q * dtNum_(x.pl.net_rate)); if (!lv) return;
    var gl = Store.find('purchase.grn_line', function (l) { return l.po_line_id === x.pl.id && dtNum_(l.accepted_qty) > 0; }).sort(function (a, c) { return new Date(c.created_at) - new Date(a.created_at); })[0]; if (!gl) return;
    var g = Store.get('purchase.goods_receipt', gl.goods_receipt_id) || {}, base = x.q * dtLineF_(x.pl), have = dtHeldOf_(x.it.id, g.location_id, gl.lot_id);
    var toStock = base > 0 ? Ledger.r2(lv * Math.max(0, Math.min(1, have / base))) : 0; if (!toStock || !g.location_id) return;
    Stock.revalue(tx, user, { item_id: x.it.id, location_id: g.location_id, lot_id: gl.lot_id || '', value: toStock, date: date, source_table: 'purchase.supplier_bill', source_id: b.id });
    jl.push(toStock > 0 ? { ledger_id: dtStockLedger_(user, x.it), debit: toStock, line_narration: x.it.name + ': rate difference on goods held' } : { ledger_id: dtStockLedger_(user, x.it), credit: -toStock, line_narration: x.it.name + ': rate difference on goods held' });
    variance = Ledger.r2(variance - toStock);
  });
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
      var tl = { tax_code_id: k, component: c[0], taxable_value: r.taxable, rate: c[2], place_of_supply: b.place_of_supply, party_gstin: b.vendor_gstin || '', hsn_sac: r.hsn, reverse_charge: rcm };
      jl.push({ ledger_id: Ledger.setting(user, c[1]), debit: r[c[0]], tax: Object.assign({ direction: 'input' }, tl) });
      if (rcm) jl.push({ ledger_id: Ledger.setting(user, 'ledger.gst_rcm_payable'), credit: r[c[0]], tax: Object.assign({ direction: 'reverse_charge' }, tl) });   // Drop 19.81: owed to the government, not the vendor
    });
  });
  if (round > 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), debit: round });
  if (round < 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), credit: -round });
  var tds = dtTdsFor_(user, pt.id, taxable, date), tdsLine = dtTdsLine_(user, tds, pt), net = Ledger.r2(grand - (tdsLine ? tds.amount : 0));
  jl.push({ ledger_id: v.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), credit: net, party_id: pt.id, _pay: true });
  if (tdsLine) jl.push(tdsLine);
  var je = Ledger.post(tx, user, { voucherType: 'purchase', date: date, documentDate: date, sourceTable: 'purchase.supplier_bill', sourceId: b.id, module: 'C4', narration: 'Bill ' + b.vendor_bill_no + ' · ' + pt.name + ' · ' + b.bill_no, lines: jl });
  var billOi = tx.insert('fin.open_item', { party_id: pt.id, side: 'payable', kind: 'bill', journal_line_id: je._lines.filter(function (l) { return l._pay; })[0]._line.id, document_no: b.vendor_bill_no + ' (' + b.bill_no + ')',
    document_date: date, due_date: b.due_date, amount: net, balance: net, status: 'open', msme_deadline: !dtIsFx_(b) && typeof dtMsmeDeadline_ === 'function' ? dtMsmeDeadline_(pt.id, date, b.due_date) : '', currency_code: dtIsFx_(b) ? b.currency_code : '', fx_rate: dtIsFx_(b) ? b.fx_rate : '', fx_amount: dtIsFx_(b) ? dtFxOfBill_(b, net) : '', fx_balance: dtIsFx_(b) ? dtFxOfBill_(b, net) : '' });
  if (!dtIsFx_(b)) dtUsePoAdvances_(tx, b.purchase_order_id, billOi, date);   // Drop 19.85: the order's advance first
  if (dtIsFx_(b)) dtFxUseWaiting_(tx, user, 'payable', pt.id, v.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), billOi, date); else dtUseWaitingCredits_(tx, pt.id, billOi, date);
  tx.update('purchase.supplier_bill', b.id, Object.assign({ status: 'posted', journal_entry_id: je.id }, tds ? { tds_tax_code_id: tds.tc.id, tds_base: tds.base, tds_rate: tds.rate, tds_amount: tds.amount } : {}));
  return je;
}

/** Drop 19.87: purchase at a glance: spend this month and this year (posted supplier bills before GST), the top vendors and categories,
 *  12 months of spend, open and late orders, orders waiting for approval, bills on hold, and what is overdue or due this week to pay. */
function apiPoDashboard_(p, user) {
  var today = dtDay_(), fy = Ledger.year(user, today), fyStart = dtDay_(fy.start_date), month = dtYmd_(today).slice(0, 7), items = dtItemsById_(), cats = {};
  Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }).forEach(function (c) { cats[c.id] = c.name; });
  var start12 = new Date(today.getFullYear(), today.getMonth() - 11, 1), trend = {}, byV = {}, byC = {}, mSpend = 0, ySpend = 0;
  for (var k = 0; k < 12; k++) { var d = new Date(start12.getFullYear(), start12.getMonth() + k, 1); trend[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')] = 0; }
  var bills = Store.find('purchase.supplier_bill', function (b) { return b.company_id === user.companyId && b.status === 'posted'; }), billIds = {};
  bills.forEach(function (b) {
    var d = dtDay_(b.vendor_bill_date), ym = dtYmd_(d).slice(0, 7), v = dtNum_(b.taxable_value) * (dtIsFx_(b) ? 1 : 1);
    if (ym in trend) trend[ym] = Ledger.r2(trend[ym] + v);
    if (ym === month) mSpend += v;
    if (d >= fyStart) { ySpend += v; byV[b.vendor_party_id] = (byV[b.vendor_party_id] || 0) + v; billIds[b.id] = true; }
  });
  Store.find('purchase.bill_line', function (l) { return billIds[l.supplier_bill_id]; }).forEach(function (l) { var c = cats[(items[l.item_id] || {}).item_category_id] || '—'; byC[c] = (byC[c] || 0) + dtNum_(l.taxable_value); });
  var top = function (o, name, n) { return Object.keys(o).map(function (k) { return { name: name(k), amount: Ledger.r2(o[k]) }; }).sort(function (a, b) { return b.amount - a.amount; }).slice(0, n); };
  var open = Store.find('purchase.purchase_order', function (o) { return o.company_id === user.companyId && ['approved', 'part_received'].indexOf(o.status) >= 0; });
  var openValue = open.reduce(function (s, o) { return s + dtPoLines_(o.id).reduce(function (t, l) { return t + Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty)) * dtNum_(l.net_rate); }, 0); }, 0);
  var late = dtUserPartOn_(user, 'receiving') ? dtPoLate_(open) : {}, wk = dtAddDays_(today, 7), overdue = 0, week = 0;
  Store.find('fin.open_item', function (x) { return x.side === 'payable' && (x.kind === 'bill' || x.kind === 'opening') && dtNum_(x.balance) > 0.005; }).forEach(function (x) {
    var due = x.due_date ? dtDay_(x.due_date) : today; if (due < today) overdue += dtNum_(x.balance); else if (due <= wk) week += dtNum_(x.balance);
  });
  var hold = Store.find('purchase.supplier_bill', function (b) { return b.company_id === user.companyId && b.status === 'on_hold'; });
  return { month: Ledger.r2(mSpend), year: Ledger.r2(ySpend), fy: fy.name || '', topVendors: top(byV, function (k) { return dtParty_(k).name; }, 5), topCategories: top(byC, function (k) { return k; }, 6),
    trend: Object.keys(trend).map(function (k) { return { month: k, amount: trend[k] }; }), openOrders: open.length, openValue: Ledger.r2(openValue), lateOrders: Object.keys(late).length,
    waiting: Store.find('purchase.purchase_order', function (o) { return o.company_id === user.companyId && o.status === 'awaiting_approval'; }).length,
    onHold: hold.length, onHoldValue: Ledger.r2(hold.reduce(function (s, b) { return s + dtNum_(b.total_value); }, 0)), overdue: Ledger.r2(overdue), dueWeek: Ledger.r2(week), canPay: user.can('fin.payment.view') || user.can('fin.payment.create') };
}
/** Drop 19.85: what an order allows in advance (its share of the total) and what was paid against it, less payments returned. */
function dtPoAdvance_(o) {
  var allowed = Ledger.r2(dtNum_(o.total_value) * dtNum_(o.advance_pct) / 100);
  var paid = Store.find('fin.payment', function (x) { return x.purchase_order_id === o.id && x.status === 'posted'; }).reduce(function (s, x) { return s + dtNum_(x.amount); }, 0);
  return { allowed: allowed, paid: Ledger.r2(paid) };
}
/** Drop 19.85: the advances paid against the order are set against its bill. */
function dtUsePoAdvances_(tx, poId, billItem, date) {
  if (!poId) return;
  var nos = {}; Store.find('fin.payment', function (x) { return x.purchase_order_id === poId && x.status === 'posted'; }).forEach(function (x) { nos[x.payment_no] = true; });
  var bal = dtNum_(billItem.balance);
  Store.find('fin.open_item', function (x) { return x.side === 'payable' && x.kind === 'payment' && nos[x.document_no] && dtNum_(x.balance) < -0.005; }).forEach(function (c) {
    if (bal <= 0.005) return;
    var take = Ledger.r2(Math.min(bal, -dtNum_(c.balance))), cb = Ledger.r2(dtNum_(c.balance) + take);
    tx.insert('fin.allocation', { from_open_item_id: c.id, to_open_item_id: billItem.id, amount: take, allocated_on: date, discount_amount: 0 });
    tx.update('fin.open_item', c.id, { balance: cb, status: cb >= -0.005 ? 'settled' : 'part_settled' });
    bal = Ledger.r2(bal - take);
  });
  if (bal !== dtNum_(billItem.balance)) { tx.update('fin.open_item', billItem.id, { balance: bal, status: bal <= 0.005 ? 'settled' : 'part_settled' }); billItem.balance = bal; }
}
function apiPBills_(p, user) {
  var rows = Store.find('purchase.supplier_bill', function (b) { return b.company_id === user.companyId; });
  if (p.status) rows = rows.filter(function (b) { return b.status === p.status; });
  var open = {}; Store.find('fin.open_item', function (x) { return x.side === 'payable' && x.kind === 'bill'; }).forEach(function (x) { open[x.document_no] = x; });
  var q = String(p.q || '').toLowerCase(), today = dtDay_();
  return rows.map(function (b) {
    var oi = open[b.vendor_bill_no + ' (' + b.bill_no + ')'] || {}, pt = dtParty_(b.vendor_party_id), dueOn = oi.due_date || b.due_date;
    var late = dueOn && dtNum_(oi.balance) > 0.005 ? Math.round((today - dtDay_(dueOn)) / 864e5) : 0;   // Drop 19.63: days past the due date
    return { id: b.id, no: b.bill_no, vendorNo: b.vendor_bill_no, date: b.vendor_bill_date, vendor: pt.name, total: dtNum_(b.total_value), taxable: dtNum_(b.taxable_value), status: b.status, match: b.match_status,
      due: b.due_date, balance: oi.balance === undefined ? null : dtNum_(oi.balance), archived: !!b._archived, overdueDays: late > 0 ? late : 0, msme: !!pt.msme_category && pt.msme_category !== 'none' };
  }).filter(function (b) { return (!q || (b.no + ' ' + b.vendorNo + ' ' + b.vendor).toLowerCase().indexOf(q) >= 0) && (!p.overdue || b.overdueDays > 0); })
    .sort(function (a, b) { return p.overdue ? (b.msme - a.msme) || (b.overdueDays - a.overdueDays) : String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

function apiPBillGet_(p, user) {
  var b = Store.get('purchase.supplier_bill', p.id); if (!b) throw new DtError('not_found', 'Not found');
  var items = dtItemsById_(), o = Store.get('purchase.purchase_order', b.purchase_order_id) || {}, names = dtNames_();
  var pl = {}; dtPoLines_(o.id).forEach(function (l) { pl[l.id] = l; });
  return { id: b.id, version: b.version, no: b.bill_no, vendorNo: b.vendor_bill_no, date: b.vendor_bill_date, vendor: dtParty_(b.vendor_party_id).name, gstin: b.vendor_gstin, po: o.po_no, poId: o.id,
    taxable: dtNum_(b.taxable_value), tax: dtNum_(b.tax_total), round: dtNum_(b.round_off), total: dtNum_(b.total_value), reverseCharge: dtBool_(b.reverse_charge), due: b.due_date, status: b.status, match: b.match_status, hold: b.hold_reason,
    releasedBy: names[b.released_by], archived: !!b._archived, enteredByMe: b.created_by === user.id, varianceType: b.variance_type || '', varianceAmount: b.variance_amount === '' || b.variance_amount == null ? null : dtNum_(b.variance_amount),
    tds: b.tds_amount ? { section: dtTaxCode_(b.tds_tax_code_id).section, base: dtNum_(b.tds_base), rate: dtNum_(b.tds_rate), amount: dtNum_(b.tds_amount), net: Ledger.r2(dtNum_(b.total_value) - dtNum_(b.tds_amount)) } : null,
    debitNotes: !user.can('purchase.debit_note.view') ? [] : Store.find('purchase.debit_note', function (d) { return d.supplier_bill_id === b.id && d.status !== 'cancelled'; }).map(function (d) { return { id: d.id, no: d.debit_no, total: dtNum_(d.total_value), status: d.status }; }),
    dispute: (function () { var d = Store.find('purchase.bill_dispute', function (x) { return x.supplier_bill_id === b.id; })[0]; return d ? { id: d.id, status: d.status, resolution: d.resolution || '' } : null; })(),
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
    dtDisputeClose_(tx, user, b.id, 'accepted');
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
    dtDisputeClose_(tx, user, b.id, 'revised_bill');
  });
  return apiPBillGet_({ id: b.id }, user);
}

/** What a bill in a currency leaves owed in it: its total, or in proportion when less rupees are owed. */
function dtFxOfBill_(b, net) { return Math.abs(net - dtNum_(b.total_value)) < 0.005 && dtNum_(b.fx_total) && Math.abs(Ledger.r2(dtNum_(b.fx_total) * dtNum_(b.fx_rate)) - dtNum_(b.total_value)) < 1 ? dtNum_(b.fx_total) : Ledger.r2(net / dtNum_(b.fx_rate)); }

// ---------------------------------------------------------------- vendor payments
function apiPaymentsOpen_(p, user) {
  var open = Store.find('fin.open_item', function (x) { return x.side === 'payable' && dtNum_(x.balance) > 0.005 && (x.kind === 'bill' || x.kind === 'opening') && !dtIsFx_(x); });
  var by = {};
  open.forEach(function (x) { (by[x.party_id] = by[x.party_id] || []).push(x); });
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, kind: b.account_kind, name: l.name || b.bank_name }; });
  // Drop 19.66: what is overdue, and what falls due in the next 7 days, by vendor (MSME vendors marked)
  var today0 = dtDay_(), wk = dtAddDays_(today0, 7), sum = { late: 0, week: 0, vendors: [] }, vs = {};
  open.forEach(function (x) { var d = x.due_date ? dtDay_(x.due_date) : today0, b = dtNum_(x.balance), k = d < today0 ? 'late' : d <= wk ? 'week' : ''; if (!k) return; sum[k] += b; var v = vs[x.party_id] = vs[x.party_id] || { partyId: x.party_id, late: 0, week: 0 }; v[k] += b; });
  sum.vendors = Object.keys(vs).map(function (k) { var v = vs[k], pt = dtParty_(k); return { partyId: k, name: pt.name, late: Ledger.r2(v.late), week: Ledger.r2(v.week), msme: !!pt.msme_category && pt.msme_category !== 'none' }; })
    .sort(function (a, b) { return (b.msme - a.msme) || (b.late - a.late) || (b.week - a.week); });
  sum.late = Ledger.r2(sum.late); sum.week = Ledger.r2(sum.week);
  return { banks: banks, cashLimit: dtPSetting_(user, 'cash.payment_limit', 10000), soon: sum, vendors: Object.keys(by).map(function (pid) {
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
  var advPo = p.poId ? Store.get('purchase.purchase_order', p.poId) : null;   // Drop 19.85: an advance against an order
  if (p.poId) {
    var aw = advPo ? dtPoAdvance_(advPo) : null;
    if (!advPo || advPo.vendor_party_id !== p.partyId || ['approved', 'part_received'].indexOf(advPo.status) < 0) errs.push({ field: 'poId', message: 'Pick an approved order of this vendor' });
    else if (!(aw.allowed > 0)) errs.push({ field: 'poId', message: 'This order allows no advance' });
    else if (amt > Ledger.r2(aw.allowed - aw.paid) + 0.005) errs.push({ field: 'amount', message: 'The order allows ₹' + Ledger.r2(aw.allowed - aw.paid).toLocaleString('en-IN') + ' more in advance' });
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; });
  var bank = p.bank_account_id ? banks.filter(function (b) { return b.id === p.bank_account_id; })[0] : (mode === 'cash' ? banks.filter(function (b) { return b.account_kind === 'cash'; })[0] : banks.filter(function (b) { return b.account_kind !== 'cash'; })[0]);
  if (!bank) throw new DtError('setup', 'No cash or bank account set up');
  if ((mode === 'cash') !== (bank.account_kind === 'cash')) throw new DtError('invalid', 'invalid', [{ field: 'bank_account_id', message: mode === 'cash' ? 'Cash comes from the cash account' : 'Pick a bank account' }]);
  var pt = dtParty_(p.partyId), res = {};
  Tx.run('payment_create', user, function (tx) {
    var pay = tx.insert('fin.payment', { payment_no: Numbers.next(tx, user, 'payment', date), payment_date: date, party_id: pt.id, bank_account_id: bank.id, mode: mode, instrument_no: p.instrument_no || '', amount: amt, paid_by: user.id, status: 'posted', purchase_order_id: advPo ? advPo.id : '' });
    var je = Ledger.post(tx, user, { voucherType: 'payment', date: date, sourceTable: 'fin.payment', sourceId: pay.id, module: 'C5', narration: 'Paid to ' + pt.name + ' · ' + pay.payment_no,
      lines: [{ ledger_id: v.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), debit: amt, party_id: pt.id, _pay: true }, { ledger_id: bank.ledger_id, credit: amt }] });
    tx.update('fin.payment', pay.id, { journal_entry_id: je.id });
    if (typeof dtBrcTaken_ === 'function') { dtBrcTaken_(tx, je, bank.ledger_id); dtPdcTaken_(tx, 'payment', pay.id); }   // Drop 10.4
    var debit = tx.insert('fin.open_item', { party_id: pt.id, side: 'payable', kind: 'payment', journal_line_id: je._lines.filter(function (l) { return l._pay; })[0]._line.id,
      document_no: pay.payment_no, document_date: date, due_date: date, amount: -amt, balance: -amt, status: 'open' });
    var left = amt, chosen = advPo ? [] : p.billIds || [];
    var bills = advPo ? [] : Store.find('fin.open_item', function (x) { return x.party_id === pt.id && x.side === 'payable' && (x.kind === 'bill' || x.kind === 'opening') && dtNum_(x.balance) > 0.005 && !dtIsFx_(x); })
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
    if (typeof dtIcPayOut_ === 'function') dtIcPayOut_(tx, user, pay, res.settled);   // Drop 8.6.6
  });
  return res;
}

function apiPayments_(p, user) {
  return Store.find('fin.payment', function (x) { return x.company_id === user.companyId; }).map(function (x) {
    return { id: x.id, no: x.payment_no, date: x.payment_date, vendor: dtParty_(x.party_id).name, amount: dtNum_(x.amount), mode: x.mode, status: x.status };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}
