/**
 * DigiTrans — Drop 5.1: sourcing.
 *  - Rate contracts: agreed rates per vendor and item for a period; they fill order lines on the contract-rate track. Entered by Purchase,
 *    activated by someone else (the Purchase head); expiry alerts; quantity used against the ceiling.
 *  - RFQs: invite at least N vendors for a request, record their quotes, compare by landed cost, award (a reason when not the lowest),
 *    then turn the award into a purchase order or a rate contract.
 *  - Vendor lifecycle (setting purchase.vendor_approval = two_level): Applied → Under review → Approved (Purchase head) → Active (GM or owner),
 *    Watch, Suspended, Blacklisted, Temporary (one emergency order; none made since Drop 23). Documents with expiry dates; items each vendor may supply.
 *  - Purchase orders after approval: dispatch, vendor acknowledgement, follow-ups, amendments (re-approved when value, rate or items change).
 *  - Notices: the in-app messages people get (approvals, request progress, arrivals, alerts).
 */
var SOURCING_ACTIONS = {
  'contracts.list': { p: 'purchase.vendor_contract.view', fn: apiContracts_ },
  'contracts.get': { p: 'purchase.vendor_contract.view', fn: apiContractGet_ },
  'contracts.save': { p: 'purchase.vendor_contract.create', fn: apiContractSave_ },
  'contracts.activate': { p: 'purchase.vendor_contract.activate', fn: apiContractActivate_ },
  'contracts.cancel': { p: 'purchase.vendor_contract.cancel', fn: apiContractCancel_ },
  'rfq.list': { p: 'purchase.rfq.view', fn: apiRfqs_ },
  'rfq.get': { p: 'purchase.rfq.view', fn: apiRfqGet_ },
  'rfq.save': { p: 'purchase.rfq.create', fn: apiRfqSave_ },
  'rfq.issue': { p: 'purchase.rfq.create', fn: apiRfqIssue_ },
  'rfq.award': { p: 'purchase.rfq.create', fn: apiRfqAward_ },
  'rfq.evaluate': { p: 'purchase.rfq.view', fn: function (p, u) { return apiRfqEvaluate_(p, u); } },
  'rfq.weights': { p: 'purchase.rfq.create', fn: function (p, u) { return apiRfqWeights_(p, u); } },
  'rfq.cancel': { p: 'purchase.rfq.cancel', fn: apiRfqCancel_ },
  'vendors.list': { p: 'mdm.vendor.view', fn: apiVendors_ },
  'vendors.get': { p: 'mdm.vendor.view', fn: apiVendorGet_ },
  'vendors.status': { fn: apiVendorStatus_ },   // review or activate rights: checked per step
  'vendors.document': { p: 'mdm.vendor.edit', fn: apiVendorDocument_ },
  'vendors.items': { p: 'mdm.vendor.edit', fn: apiVendorItems_ },
  'items.vendors': { p: 'mdm.vendor.edit', fn: apiItemVendors_ },   // Drop 19.68: Supplied by, from the item
  'po.dispatch': { p: 'purchase.purchase_order.create', fn: apiPoDispatch_ },
  'po.ack': { p: 'purchase.purchase_order.create', fn: apiPoAck_ },
  'po.followup': { p: 'purchase.purchase_order.create', fn: apiPoFollowup_ },
  'po.amend': { p: 'purchase.purchase_order.create', fn: apiPoAmend_ },
  'notices.list': { fn: apiNotices_ },
  'notices.read': { fn: apiNoticesRead_ },
  'notices.ref': { fn: function (p, u) { var ref = dtNoticeRef_(String(p.no || '')); return { ref: ref && u.tableHidden && u.tableHidden(ref.table) ? null : ref }; } }   // Drop 22: never a document of a part that is off
};

function dtFmt_(d) { return d ? Utilities.formatDate(dtDay_(d), 'Asia/Kolkata', 'dd-MM-yyyy') : ''; }

// ---------------------------------------------------------------- rate contracts
function dtContractLines_(id) { return Store.find('purchase.rate_contract_line', function (l) { return l.vendor_contract_id === id; }); }
function apiContracts_(p, user) {
  var items = dtItemsById_(), today = dtDay_(), warn = dtPSetting_(user, 'purchase.contract_alert_days', 30);
  return Store.find('purchase.vendor_contract', function (c) { return c.company_id === user.companyId && (!p.status || c.status === p.status); }).map(function (c) {
    var lines = dtContractLines_(c.id);
    return { id: c.id, no: c.contract_no, vendor: dtParty_(c.vendor_party_id).name, from: c.valid_from, to: c.valid_to, status: c.status,
      ending: c.status === 'active' && dtDay_(c.valid_to) <= dtAddDays_(today, warn), items: lines.map(function (l) { return (items[l.item_id] || {}).name; }).join(', ') };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); });
}
function apiContractGet_(p, user) {
  var out = { vendors: apiVendorList_(user), items: dtRequestLookups_(user).items, canEdit: user.can('purchase.vendor_contract.create'), canActivate: user.can('purchase.vendor_contract.activate') };
  if (!p.id) return out;
  var c = Store.get('purchase.vendor_contract', p.id); if (!c) throw new DtError('not_found', 'Not found');
  var items = dtItemsById_(), names = dtNames_();
  out.contract = { id: c.id, version: c.version, no: c.contract_no, vendorId: c.vendor_party_id, vendor: dtParty_(c.vendor_party_id).name, from: c.valid_from, to: c.valid_to, terms: c.terms, escalation: c.escalation_note,
    status: c.status, by: names[c.created_by], byMe: c.created_by === user.id, activatedBy: names[c.activated_by] || '', rfqId: c.rfq_id || '',
    lines: dtContractLines_(c.id).map(function (l) { return { id: l.id, item_id: l.item_id, item: (items[l.item_id] || {}).name, rate: dtNum_(l.rate), min: l.min_qty === '' ? '' : dtNum_(l.min_qty), max: l.max_qty === '' ? '' : dtNum_(l.max_qty), ordered: dtNum_(l.ordered_qty) }; }) };
  return out;
}
/** Save a draft contract (or change an active one's end date and terms). p: {id?, version?, vendorPartyId, valid_from, valid_to, terms, escalation_note, rfqId?, lines:[{item_id, rate, min_qty, max_qty}]} */
function apiContractSave_(p, user) {
  var c = p.id ? Store.get('purchase.vendor_contract', p.id) : null;
  if (p.id && !c) throw new DtError('not_found', 'Not found');
  if (c && c.status !== 'draft') throw new DtError('invalid', 'Only a draft contract can be changed; enter a new contract for new rates');
  var errs = [], v = dtVendorByParty_(p.vendorPartyId), items = dtItemsById_();
  if (!v) errs.push({ field: 'vendor', message: 'Pick a vendor' });
  if (v && !c && typeof dtDocGate_ === 'function') dtDocGate_(user, v.party_id, 'a new rate contract');   // Drop 17.2
  if (!p.valid_from || !p.valid_to || dtDay_(p.valid_to) < dtDay_(p.valid_from)) errs.push({ field: 'valid_to', message: 'Give the period: from and to' });
  var lines = dtList_(p.lines, 'lines').filter(function (l) { return l.item_id; });
  if (!lines.length) errs.push({ field: 'lines', message: 'Add at least one item' });
  var seen = {};
  lines.forEach(function (l) {
    var it = items[l.item_id];
    if (!it) errs.push({ field: 'lines', message: 'Unknown item' });
    else {
      if (seen[it.id]) errs.push({ field: 'lines', message: it.name + ' is listed twice' }); seen[it.id] = true;
      if (!(dtNum_(l.rate) > 0)) errs.push({ field: 'lines', message: it.name + ': enter the rate' });
      if (l.max_qty !== '' && l.max_qty != null && l.min_qty !== '' && l.min_qty != null && dtNum_(l.max_qty) < dtNum_(l.min_qty)) errs.push({ field: 'lines', message: it.name + ': the ceiling is below the commitment' });
    }
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var res = {};
  Tx.run('contract_save', user, function (tx) {
    var head = { vendor_party_id: p.vendorPartyId, valid_from: dtDay_(p.valid_from), valid_to: dtDay_(p.valid_to), terms: p.terms || '', escalation_note: p.escalation_note || '', rfq_id: p.rfqId || (c && c.rfq_id) || '', status: 'draft' };
    if (!c) { head.contract_no = Numbers.next(tx, user, 'vendor_contract', dtDay_()); c = tx.insert('purchase.vendor_contract', head); }
    else { tx.update('purchase.vendor_contract', c.id, head, p.version); dtContractLines_(c.id).forEach(function (l) { tx.update('purchase.rate_contract_line', l.id, { deleted_at: new Date() }); }); }
    lines.forEach(function (l) { tx.insert('purchase.rate_contract_line', { vendor_contract_id: c.id, item_id: l.item_id, rate: dtNum_(l.rate), min_qty: l.min_qty === '' || l.min_qty == null ? '' : dtNum_(l.min_qty), max_qty: l.max_qty === '' || l.max_qty == null ? '' : dtNum_(l.max_qty), ordered_qty: 0 }); });
    res.id = c.id;
  });
  return apiContractGet_({ id: res.id }, user);
}
/** Someone other than the person who entered it activates the contract; an earlier active contract for the same vendor and item ends the day before. */
function apiContractActivate_(p, user) {
  var c = Store.get('purchase.vendor_contract', p.id); if (!c) throw new DtError('not_found', 'Not found');
  if (c.status !== 'draft') throw new DtError('invalid', 'This contract is ' + dtWordOf_(c.status));
  if (c.created_by === user.id) throw new DtError('sod', 'You entered this contract, so someone else must activate it');
  var v = dtVendorByParty_(c.vendor_party_id); if (!v || ['active', 'watch'].indexOf(v.status) < 0) throw new DtError('invalid', 'The vendor is not active');
  var mine = dtContractLines_(c.id).map(function (l) { return l.item_id; });
  Tx.run('contract_activate', user, function (tx) {
    Store.find('purchase.vendor_contract', function (x) { return x.id !== c.id && x.vendor_party_id === c.vendor_party_id && x.status === 'active'; }).forEach(function (x) {
      if (dtContractLines_(x.id).some(function (l) { return mine.indexOf(l.item_id) >= 0; }) && dtDay_(x.valid_to) >= dtDay_(c.valid_from))
        tx.update('purchase.vendor_contract', x.id, { valid_to: dtAddDays_(dtDay_(c.valid_from), -1) });
    });
    tx.update('purchase.vendor_contract', c.id, { status: dtDay_(c.valid_to) < dtDay_() ? 'expired' : 'active', activated_by: user.id }, p.version);
  });
  return apiContractGet_({ id: c.id }, user);
}
function apiContractCancel_(p, user) {
  var c = Store.get('purchase.vendor_contract', p.id); if (!c) throw new DtError('not_found', 'Not found');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  Tx.run('contract_cancel', user, function (tx) { tx.update('purchase.vendor_contract', c.id, { status: 'cancelled' }, p.version); tx.log('purchase.vendor_contract', c.id, 'cancel', p.reason); });
  return apiContractGet_({ id: c.id }, user);
}

// ---------------------------------------------------------------- Drop 19.11: the secondary score of quotes
/**
 * A secondary score, 0–100, for quotes compared together (supplier_quote rows of one request or RFQ). Landed cost stays the deciding
 * rank; this is only shown beside it. Parts, each 0–100 within these quotes: delivery (fewest days 100, most 0), payment terms (most days
 * of credit 100, fewest 0; the quote's term, else the vendor's), the vendor's latest monthly composite score as it is. The score is the
 * weighted average of the parts a quote has (weights rfq.weight_delivery / _payment / _vendor); a quote with none of them weighted has
 * none. Returns {quoteId: {score, delivery, payment, vendor, newVendor}}, or null when every weight is 0.
 */
/** Drop 19.28: the weights an RFQ uses: its own when set, else the settings. */
function dtRfqWeights_(user, x) { var o = null; if (x && x.weights) { if (typeof x.weights === 'string') { try { o = JSON.parse(x.weights); } catch (e) { o = null; } } else o = x.weights; } if (o && typeof o === 'object' && !Array.isArray(o) && ['delivery', 'payment', 'vendor'].every(function (k) { return o[k] !== undefined; })) return { delivery: dtNum_(o.delivery), payment: dtNum_(o.payment), vendor: dtNum_(o.vendor), own: true }; return { delivery: dtNum_(dtSetting_(user, 'rfq.weight_delivery', '40')), payment: dtNum_(dtSetting_(user, 'rfq.weight_payment', '20')), vendor: dtNum_(dtSetting_(user, 'rfq.weight_vendor', '40')), own: false }; }
function dtQuoteScores_(user, rows, wIn) {
  var w = wIn || dtRfqWeights_(user, null);
  if (!(w.delivery > 0) && !(w.payment > 0) && !(w.vendor > 0)) return null;
  var days = {}, terms = {}, rec = {}, out = {};
  rows.forEach(function (q) {
    var d = String(q.delivery_days == null ? '' : q.delivery_days).trim(); days[q.id] = d === '' ? null : dtNum_(d);
    var v = dtVendorByParty_(q.vendor_party_id) || {}, t = Store.get('mdm.payment_term', q.payment_term_id || v.payment_term_id); terms[q.id] = t ? dtNum_(t.days) : 0;
    if (rec[q.vendor_party_id] === undefined) {
      var last = Store.find('purchase.vendor_score', function (s) { return s.vendor_party_id === q.vendor_party_id && s.composite !== '' && s.composite != null; }).sort(function (a, b) { return String(b.period).localeCompare(String(a.period)); })[0];
      rec[q.vendor_party_id] = last ? dtNum_(last.composite) : null;
    }
  });
  var scale = function (vals, id, high) {
    var xs = Object.keys(vals).map(function (k) { return vals[k]; }).filter(function (x) { return x !== null; }); if (vals[id] === null) return null;
    var lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs); if (hi === lo) return 100;
    return Math.round((high ? (vals[id] - lo) : (hi - vals[id])) / (hi - lo) * 100);
  };
  rows.forEach(function (q) {
    var parts = { delivery: scale(days, q.id, false), payment: scale(terms, q.id, true), vendor: rec[q.vendor_party_id] === null ? null : Math.round(rec[q.vendor_party_id]) }, sum = 0, wt = 0;
    Object.keys(parts).forEach(function (k) { if (parts[k] !== null && w[k] > 0) { sum += parts[k] * w[k]; wt += w[k]; } });
    out[q.id] = { score: wt ? Math.round(sum / wt) : null, delivery: parts.delivery, payment: parts.payment, vendor: parts.vendor, newVendor: rec[q.vendor_party_id] === null,
      raw: { days: days[q.id], termDays: terms[q.id], vendor: rec[q.vendor_party_id] }, weightUsed: wt };   // Drop 19.28: the values behind the scores
  });
  return out;
}

// ---------------------------------------------------------------- RFQs
function apiRfqs_(p, user) {
  var nq = {}; Store.find('purchase.supplier_quote', function (q) { return q.rfq_id && q.status !== 'withdrawn'; }).forEach(function (q) { nq[q.rfq_id] = (nq[q.rfq_id] || 0) + 1; });   // Drop 19.40: counted once, not per RFQ
  return Store.find('purchase.rfq', function (x) { return x.company_id === user.companyId && (!p.status || x.status === p.status); }).map(function (x) {
    var r = x.purchase_request_id ? Store.get('purchase.purchase_request', x.purchase_request_id) : null;
    return { id: x.id, no: x.rfq_no, request: r ? r.pr_no : '', replyBy: x.reply_by, vendors: JSON.parse(x.vendor_party_ids || '[]').length,
      quotes: nq[x.id] || 0, status: x.status };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); });
}
function apiRfqGet_(p, user) {
  var x = Store.get('purchase.rfq', p.id); if (!x) throw new DtError('not_found', 'Not found');
  var r = null;
  if (x.purchase_request_id) { DT_REQ_VIA_RFQ_ = x.purchase_request_id; try { r = apiRequestGet_({ id: x.purchase_request_id }, user).request; } finally { DT_REQ_VIA_RFQ_ = null; } }   // an RFQ viewer (Accounts) reads its request through it
  var invited = JSON.parse(x.vendor_party_ids || '[]'), co = Store.get('mdm.company', user.companyId) || {}, br = Store.all('mdm.branch')[0] || {};
  var quotes = r ? r.quotes.filter(function (q) { return Store.get('purchase.supplier_quote', q.id).rfq_id === x.id; }) : [];
  var low = quotes.filter(function (q) { return !q.sealed; }).reduce(function (m, q) { return m === null || q.landed < m ? q.landed : m; }, null);
  quotes.forEach(function (q) { q.lowest = q.landed === low; });
  var w19 = dtRfqWeights_(user, x), sc19 = quotes.some(function (q) { return !q.sealed; }) ? dtQuoteScores_(user, quotes.filter(function (q) { return !q.sealed; }).map(function (q) { return Store.get('purchase.supplier_quote', q.id); }), w19) : null; quotes.forEach(function (q) { q.score = sc19 ? sc19[q.id] : null; });   // Drop 19.28
  return { sealedUntil: quotes.some(function (q) { return q.sealed; }) ? dtYmd_(x.reply_by) : '', weights: w19, id: x.id, version: x.version, no: x.rfq_no, status: x.status, issuedOn: x.issued_on, replyBy: x.reply_by, terms: x.terms, awardReason: x.award_reason, awardedAs: x.awarded_as,
    awardedQuoteId: x.awarded_quote_id, awardWhy: dtAwardWhy_(user, x), request: r, quotes: quotes, minVendors: dtPSetting_(user, 'purchase.rfq_min_vendors', 3),
    company: { name: co.trade_name || co.legal_name, addr: [br.address_line1, br.city, br.pin_code].filter(Boolean).join(', '), gstin: br.gstin || '' },
    vendors: invited.map(function (id) { var pt = dtParty_(id), a = dtBillAddr_(id) || {}; return { id: id, name: pt.name, city: a.city || '', email: pt.primary_email || '', phone: pt.primary_phone || '', quoted: quotes.some(function (q) { return q.vendorId === id; }) }; }),
    allVendors: apiVendorList_(user).filter(function (v) { return ['active', 'watch'].indexOf(v.status) >= 0; }),
    enforceVendorItems: dtVendorItemsOn_(user), vendorItems: Store.all('mdm.vendor_item').map(function (v) { return { vendorId: v.vendor_party_id, itemId: v.item_id }; }),   // Drop 19.68
    fx: typeof dtFxLookup_ === 'function' ? dtFxLookup_(user) : null };   // Drop 19.12
}
/**
 * Drop 19.28: rfq.evaluate {id, itemLineId?, weights?}: the evaluation sheet. For each quote: landed cost and its rank (deciding), and
 * each parameter's raw value (delivery days, days of credit, vendor rating), its 0–100 score, its share of the weights and the points it
 * gives; the secondary score is the points added up. With itemLineId: that item's rate, discount, net rate and value per vendor, the
 * lowest marked. weights (not saved) try other weights.
 */
function apiRfqEvaluate_(p, user) {
  var x = Store.get('purchase.rfq', p.id); if (!x || x.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var rows = Store.find('purchase.supplier_quote', function (q) { return q.rfq_id === x.id && q.status !== 'withdrawn'; }), w = dtRfqWeights_(user, x);
  var sealedRows = rows.filter(function (q) { return dtQuoteSealed_(user, q); }); rows = rows.filter(function (q) { return sealedRows.indexOf(q) < 0; });   // Drop 19.78
  if (p.weights) w = { delivery: Math.max(0, dtNum_(p.weights.delivery)), payment: Math.max(0, dtNum_(p.weights.payment)), vendor: Math.max(0, dtNum_(p.weights.vendor)), own: true, trial: true };
  var tot = w.delivery + w.payment + w.vendor, sc = rows.length && tot > 0 ? dtQuoteScores_(user, rows, w) : null, items = {}, reqLines = {};
  if (x.purchase_request_id) Store.find('purchase.purchase_request_line', function (l) { return l.purchase_request_id === x.purchase_request_id; }).forEach(function (l) { reqLines[l.id] = l; });
  var byLanded = rows.slice().sort(function (a, b) { return dtNum_(a.landed_value) - dtNum_(b.landed_value); }), low = byLanded.length ? dtNum_(byLanded[0].landed_value) : 0;
  var bySec = rows.filter(function (q) { return sc && sc[q.id] && sc[q.id].score !== null; }).sort(function (a, b) { return sc[b.id].score - sc[a.id].score; });
  var share = function (k) { return tot > 0 ? Math.round(w[k] * 1000 / tot) / 10 : 0; };
  var quotes = rows.map(function (q) {
    var s = sc ? sc[q.id] : null, v = dtVendorByParty_(q.vendor_party_id) || {}, t = Store.get('mdm.payment_term', q.payment_term_id || v.payment_term_id), lines = {};
    Store.find('purchase.supplier_quote_line', function (l) { return l.supplier_quote_id === q.id; }).forEach(function (l) {
      var key = l.request_line_id || l.item_id, net = dtR4_(dtNum_(l.rate) * (1 - dtNum_(l.discount_pct) / 100));
      lines[key] = { qty: dtNum_(l.qty), rate: dtNum_(l.rate), disc: dtNum_(l.discount_pct), net: net, value: Ledger.r2(net * dtNum_(l.qty)), fxPrice: l.fx_price === '' || l.fx_price == null ? null : dtNum_(l.fx_price) };
      if (!items[key]) { var it = Store.get('mdm.item', l.item_id) || {}, rl = reqLines[l.request_line_id] || {}; items[key] = { key: key, item: it.name || rl.description || '', uom: it.base_uom || rl.uom_code || '', qty: dtNum_(rl.qty || l.qty) }; }
    });
    var part = function (k) { var sv = s ? s[k] : null; return { score: sv, weight: share(k), points: sv === null || !(w[k] > 0) || !s || !s.weightUsed ? null : Math.round(sv * w[k] / s.weightUsed * 10) / 10 }; };
    return { id: q.id, vendor: dtParty_(q.vendor_party_id).name, vendorId: q.vendor_party_id, ref: q.quote_ref || '', status: q.status, currency: q.currency_code && q.currency_code !== 'INR' ? q.currency_code : '',
      landed: dtNum_(q.landed_value), freight: dtNum_(q.freight), value: dtNum_(q.taxable_value), lowest: dtNum_(q.landed_value) <= low + 0.005, rank: byLanded.indexOf(q) + 1, aboveLowest: Ledger.r2(dtNum_(q.landed_value) - low),
      days: s ? s.raw.days : (q.delivery_days === '' || q.delivery_days == null ? null : dtNum_(q.delivery_days)), termDays: s ? s.raw.termDays : (t ? dtNum_(t.days) : 0), term: t ? t.name || (dtNum_(t.days) + ' days') : '', vendorRating: s ? s.raw.vendor : null, newVendor: s ? s.newVendor : false,
      delivery: part('delivery'), payment: part('payment'), vendorPart: part('vendor'), score: s ? s.score : null, secRank: bySec.indexOf(q) >= 0 ? bySec.indexOf(q) + 1 : null, lines: lines };
  }).sort(function (a, b) { return a.rank - b.rank; });
  var list = Object.keys(items).map(function (k) { var it = items[k], nets = quotes.filter(function (q) { return q.lines[k]; }).map(function (q) { return q.lines[k].net; }); it.lowest = nets.length ? Math.min.apply(null, nets) : null; it.quotes = nets.length; return it; });
  return { id: x.id, version: x.version, no: x.rfq_no, status: x.status, weights: { delivery: w.delivery, payment: w.payment, vendor: w.vendor, own: !!w.own, trial: !!w.trial, total: tot, share: { delivery: share('delivery'), payment: share('payment'), vendor: share('vendor') } },
    items: list, quotes: quotes.concat(sealedRows.map(dtQuoteSealedOut_)), sealedUntil: sealedRows.length ? dtYmd_(x.reply_by) : '', open: ['issued', 'evaluation'].indexOf(x.status) >= 0, canWeights: user.can('purchase.rfq.create') && ['issued', 'evaluation', 'draft'].indexOf(x.status) >= 0, awardedQuoteId: x.awarded_quote_id || '', awardReason: x.award_reason || '', awardWhy: dtAwardWhy_(user, x) };
}
/** rfq.weights {id, version, weights: {delivery, payment, vendor}}: this RFQ's weights (whole numbers 0–100, not all 0); logged. */
function apiRfqWeights_(p, user) {
  var x = Store.get('purchase.rfq', p.id); if (!x || x.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (['draft', 'issued', 'evaluation'].indexOf(x.status) < 0) throw new DtError('invalid', 'This RFQ is ' + dtWordOf_(x.status));
  var w = p.weights || {}, out = {}, errs = [];
  ['delivery', 'payment', 'vendor'].forEach(function (k) { var n = Number(w[k]); if (isNaN(n) || n < 0 || n > 100 || Math.round(n) !== n) errs.push({ field: 'w_' + k, message: 'A whole number from 0 to 100' }); else out[k] = n; });
  if (!errs.length && !(out.delivery + out.payment + out.vendor > 0)) errs.push({ field: 'w_delivery', message: 'Give at least one parameter a weight' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('rfq_weights', user, function (tx) { tx.update('purchase.rfq', x.id, { weights: out }, p.version); tx.log('purchase.rfq', x.id, 'update', 'Weights: delivery ' + out.delivery + ', credit ' + out.payment + ', vendor ' + out.vendor); });
  return apiRfqEvaluate_({ id: x.id }, user);
}
/** p: {id?, requestId, vendorPartyIds, reply_by, terms} */
function apiRfqSave_(p, user) {
  var x = p.id ? Store.get('purchase.rfq', p.id) : null;
  if (x && x.status !== 'draft') throw new DtError('invalid', 'This RFQ is already ' + dtWordOf_(x.status));
  var r = Store.get('purchase.purchase_request', p.requestId || (x && x.purchase_request_id));
  if (!r || !dtReqOpen_(r)) throw new DtError('invalid', 'An RFQ is made for an approved request');
  var ids = dtList_(p.vendorPartyIds, 'vendorPartyIds').filter(function (id, i, a) { return a.indexOf(id) === i && dtVendorByParty_(id); });
  if (dtVendorItemsOn_(user)) {   // Drop 19.68: only vendors linked to at least one item of the request are invited
    var its = dtReqLines_(r.id).map(function (l) { return l.item_id; }).filter(Boolean);
    var none = its.length ? ids.filter(function (id) { var m = dtVendorLinks_(id); return !its.some(function (i) { return m[i]; }); }) : [];
    if (none.length) throw new DtError('invalid', 'invalid', [{ field: 'vendors', message: none.map(function (id) { return dtParty_(id).name; }).join(', ') + (none.length > 1 ? ' supply' : ' supplies') + ' none of the items on this request' }]);
  }
  var res = {};
  Tx.run('rfq_save', user, function (tx) {
    var head = { purchase_request_id: r.id, vendor_party_ids: JSON.stringify(ids), reply_by: p.reply_by ? dtDay_(p.reply_by) : '', terms: p.terms || '', status: 'draft' };
    if (!x) { head.rfq_no = Numbers.next(tx, user, 'rfq', dtDay_()); x = tx.insert('purchase.rfq', head); } else tx.update('purchase.rfq', x.id, head, p.version);
    res.id = x.id;
  });
  return apiRfqGet_({ id: res.id }, user);
}
function apiRfqIssue_(p, user) {
  var x = Store.get('purchase.rfq', p.id); if (!x) throw new DtError('not_found', 'Not found');
  if (x.status !== 'draft') throw new DtError('invalid', 'Already ' + dtWordOf_(x.status));
  var ids = JSON.parse(x.vendor_party_ids || '[]'), min = dtPSetting_(user, 'purchase.rfq_min_vendors', 3);
  if (ids.length < min) throw new DtError('invalid', 'invalid', [{ field: 'vendors', message: 'Invite at least ' + min + ' vendors' }]);
  if (!x.reply_by || dtDay_(x.reply_by) < dtDay_()) throw new DtError('invalid', 'invalid', [{ field: 'reply_by', message: 'Give the date quotes are due' }]);
  if (typeof dtDocGate_ === 'function') ids.forEach(function (id) { dtDocGate_(user, id, 'an invitation to quote'); });   // Drop 17.2
  Tx.run('rfq_issue', user, function (tx) { tx.update('purchase.rfq', x.id, { status: 'issued', issued_on: dtDay_() }, p.version); tx.log('purchase.rfq', x.id, 'dispatch', ids.length + ' vendors'); });
  return apiRfqGet_({ id: x.id }, user);
}
/** Award an RFQ to one quote and turn it into a draft purchase order or rate contract. Not the lowest landed cost: a reason is required. */
function apiRfqAward_(p, user) {
  var x = Store.get('purchase.rfq', p.id); if (!x) throw new DtError('not_found', 'Not found');
  if (['issued', 'evaluation'].indexOf(x.status) < 0) throw new DtError('invalid', 'This RFQ is ' + dtWordOf_(x.status));
  var quotes = Store.find('purchase.supplier_quote', function (q) { return q.rfq_id === x.id && q.status !== 'withdrawn'; });
  var q = quotes.filter(function (y) { return y.id === p.quoteId; })[0]; if (!q) throw new DtError('invalid', 'Pick the quote to award');
  var why = dtAwardWhy_(user, x, quotes); if (why) throw new DtError('invalid', why);   // Drop 19.78 sealed quotes; Amplify 12 Dec 2026: no early award below L2
  var low = Math.min.apply(null, quotes.map(function (y) { return dtNum_(y.landed_value); }));
  if (dtNum_(q.landed_value) > low + 0.005 && !String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'This is not the lowest landed cost (₹' + low.toFixed(2) + '): say why' }]);
  var as = p.as === 'rate_contract' ? 'rate_contract' : 'purchase_order';
  if (as === 'rate_contract' && q.currency_code && q.currency_code !== 'INR') throw new DtError('invalid', 'A quote in ' + q.currency_code + ' becomes a purchase order: rate contracts are in rupees');   // Drop 19.12
  Tx.run('rfq_award', user, function (tx) {
    tx.update('purchase.rfq', x.id, { status: 'awarded', awarded_quote_id: q.id, award_reason: p.reason || '', awarded_as: as }, p.version);
    quotes.forEach(function (y) { tx.update('purchase.supplier_quote', y.id, { status: y.id === q.id ? 'chosen' : 'not_chosen', choice_reason: y.id === q.id ? (p.reason || '') : '' }); });
    var wA = dtRfqWeights_(user, x), sc = dtQuoteScores_(user, quotes, wA), lowQ = quotes.filter(function (y) { return dtNum_(y.landed_value) <= low + 0.005; })[0], sx = function (y) { return sc && sc[y.id] && sc[y.id].score !== null ? String(sc[y.id].score) : 'none'; };   // Drop 19.11
    tx.log('purchase.rfq', x.id, 'award', dtParty_(q.vendor_party_id).name + (p.reason ? ': ' + p.reason : '') + (sc ? ' · secondary ' + sx(q) + (lowQ && lowQ.id !== q.id ? ' against ' + sx(lowQ) + ' for the lowest' : '') + ' (weights delivery ' + wA.delivery + ', credit ' + wA.payment + ', vendor ' + wA.vendor + ')' : ''));
  });
  var ql = Store.find('purchase.supplier_quote_line', function (l) { return l.supplier_quote_id === q.id; });
  if (as === 'rate_contract') {
    var from = p.valid_from || dtDay_(), to = p.valid_to || dtAddDays_(dtDay_(), 365);
    var c = apiContractSave_({ vendorPartyId: q.vendor_party_id, valid_from: from, valid_to: to, rfqId: x.id, terms: x.terms,
      lines: ql.map(function (l) { return { item_id: l.item_id, rate: dtR4_(dtNum_(l.rate) * (1 - dtNum_(l.discount_pct) / 100)) }; }) }, user);
    return { awarded: true, contractId: c.contract.id, rfq: apiRfqGet_({ id: x.id }, user) };
  }
  var po = apiPoSave_({ quoteId: q.id, track: 'rfq', quotes_note: p.reason || '' }, user);
  return { awarded: true, poId: po.order.id, rfq: apiRfqGet_({ id: x.id }, user) };
}
function apiRfqCancel_(p, user) {
  var x = Store.get('purchase.rfq', p.id); if (!x) throw new DtError('not_found', 'Not found');
  if (x.status === 'awarded') throw new DtError('invalid', 'Already awarded');
  Tx.run('rfq_cancel', user, function (tx) { tx.update('purchase.rfq', x.id, { status: 'cancelled' }, p.version); tx.log('purchase.rfq', x.id, 'cancel', p.reason || ''); });
  return apiRfqGet_({ id: x.id }, user);
}

// ---------------------------------------------------------------- vendor lifecycle
var VENDOR_STEPS_ = {
  // to: [from statuses, right needed]
  under_review: [['applied'], 'mdm.vendor.review'],
  approved: [['under_review'], 'mdm.vendor.review'],
  active: [['approved', 'suspended', 'temporary', 'watch'], 'mdm.vendor.activate'],
  watch: [['active'], 'mdm.vendor.review'],
  suspended: [['active', 'watch', 'temporary'], 'mdm.vendor.activate'],
  blacklisted: [['applied', 'under_review', 'approved', 'active', 'watch', 'suspended', 'temporary'], 'mdm.vendor.activate']
  // Drop 23: no vendor is made temporary any more (Spot or emergency buy replaces the emergency order); a temporary one from before keeps its state
};
function apiVendors_(p, user) {
  var today = dtDay_(), warn = dtPSetting_(user, 'purchase.document_alert_days', 30), due = {}, rating = {};
  // Drop 19.38: documents and ratings read once for the list (each vendor scanned the documents table before), and the latest rating shown
  Store.find('mdm.party_document', function (d) { return d.status === 'active' && dtBool_(d.expires) && d.expires_on && dtDay_(d.expires_on) <= dtAddDays_(today, warn); }).forEach(function (d) { due[d.party_id] = (due[d.party_id] || 0) + 1; });
  Store.find('purchase.vendor_score', function (s) { return s.composite !== '' && s.composite != null; }).forEach(function (s) { var r = rating[s.vendor_party_id]; if (!r || String(s.period) > r.period) rating[s.vendor_party_id] = { period: String(s.period), score: Math.round(dtNum_(s.composite)) }; });
  var rows = Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId && (!p.status || v.status === p.status); }).map(function (v) {
    var pt = dtParty_(v.party_id);
    return { partyId: v.party_id, name: pt.name, category: v.vendor_category, status: v.status, verified: pt.verification === 'verified',
      docsDue: due[v.party_id] || 0, rating: rating[v.party_id] ? rating[v.party_id].score : null, ratedFor: rating[v.party_id] ? rating[v.party_id].period : '' };
  }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  // Drop 19.90: staff add vendors here as well as sending the self-registration link
  if (!p.withCan) return rows;
  return { rows: rows, canNew: user.can('mdm.party.create') && user.can('mdm.vendor.create') && user.modules.C4 !== false, canLink: user.can('mdm.vendor.create') && (user.can('cfg.settings.edit') || user.can('mdm.vendor.portal')) };
}
function apiVendorGet_(p, user) {
  var v = dtVendorByParty_(p.partyId); if (!v) throw new DtError('not_found', 'Not found');
  var pt = dtParty_(v.party_id), names = dtNames_(), items = dtItemsById_(), today = dtDay_(), warn = dtPSetting_(user, 'purchase.document_alert_days', 30);
  // Drop 24: only the steps the save would take (apiVendorStatus_'s own checks): Active needs the party verified, and never the reviewer
  var steps = Object.keys(VENDOR_STEPS_).filter(function (to) { var s = VENDOR_STEPS_[to]; return s[0].indexOf(v.status) >= 0 && user.can(s[1]) &&
    !(to === 'active' && (pt.verification !== 'verified' || (v.status === 'approved' && v.reviewed_by === user.id))); });
  return { portal: { expires: v.portal_expires_on ? dtYmd_(v.portal_expires_on) : '', lastSeen: v.portal_last_seen_at || '', can: user.can('mdm.vendor.portal') && ['approved', 'active', 'watch', 'temporary'].indexOf(v.status) >= 0 }, phone: pt.primary_phone || '',   // Drop 19.78
    partyId: pt.id, version: v.version, name: pt.name, gstin: pt.gstin || '', verified: pt.verification === 'verified', category: v.vendor_category, status: v.status, reason: v.status_reason || '',
    changedBy: names[v.status_changed_by] || '', changedOn: v.status_changed_on || '', reviewedBy: names[v.reviewed_by] || '', activatedBy: names[v.activated_by] || '',
    twoLevel: String(Config.setting(user.companyId, 'purchase.vendor_approval', 'simple')) === 'two_level', steps: steps, canEdit: user.can('mdm.vendor.edit'),
    // Drop 17.2: the vendor's documents are the party's documents (one list); files are added on the party
    documents: Store.find('mdm.party_document', function (d) { return d.party_id === pt.id && d.status === 'active'; }).map(function (d) {
      var to = d.expires_on && dtBool_(d.expires) ? dtDay_(d.expires_on) : null;
      return { id: d.id, kind: d.doc_kind, title: dtDocName_(d), no: d.doc_no || '', to: to ? dtYmd_(to) : '', lapsing: !!(to && to <= dtAddDays_(today, warn)), lapsed: !!(to && to < today), noFile: !d.file_ref, by: names[d.uploaded_by] || '' };
    }),
    items: Store.find('mdm.vendor_item', function (x) { return x.vendor_party_id === pt.id; }).sort(function (a, b) { return dtNum_(a.preference) - dtNum_(b.preference); })
      .map(function (x) { return { item_id: x.item_id, item: (items[x.item_id] || {}).name, preference: dtNum_(x.preference), lead: x.lead_time_days, moq: x.min_order_qty }; }),
    allItems: dtRequestLookups_(user).items.map(function (i) { return { id: i.id, name: i.name }; }),
    docKinds: Object.keys(DOC_KIND_LABEL_) };
}
/** Move a vendor along its lifecycle. The final approval (active) is by someone other than the reviewer. */
function apiVendorStatus_(p, user) {
  var v = dtVendorByParty_(p.partyId); if (!v) throw new DtError('not_found', 'Not found');
  var step = VENDOR_STEPS_[p.to]; if (!step) throw new DtError('invalid', 'Unknown status');
  if (step[0].indexOf(v.status) < 0) throw new DtError('invalid', 'A vendor cannot go from ' + dtWordOf_(v.status) + ' to ' + dtWordOf_(p.to));
  if (!user.can(step[1])) throw new DtError('no_access', 'msg.no_access');
  var reason = String(p.reason || '').trim();
  if (['suspended', 'blacklisted', 'watch', 'temporary'].indexOf(p.to) >= 0 && !reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  if (p.to === 'active' && v.status === 'approved' && v.reviewed_by === user.id) throw new DtError('sod', 'You reviewed this vendor, so someone else gives the final approval');
  if (p.to === 'active' && v.status === 'suspended' && !reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why the vendor is reinstated' }]);
  if (p.to === 'active' && dtParty_(v.party_id).verification !== 'verified') throw new DtError('invalid', 'Accounts must verify the party (GST, PAN) first');
  Tx.run('vendor_status', user, function (tx) {
    var ch = { status: p.to, status_reason: reason, status_changed_by: user.id, status_changed_on: dtDay_() };
    if (p.to === 'approved') ch.reviewed_by = user.id;
    if (p.to === 'active' && v.status === 'approved') ch.activated_by = user.id;
    if (p.to === 'temporary') ch.temporary_po_id = '';
    tx.update('mdm.vendor', v.id, ch, p.version);
    tx.log('mdm.vendor', v.id, 'status', v.status + ' → ' + p.to + (reason ? ': ' + reason : ''));
    if (p.to === 'blacklisted' || p.to === 'suspended') {
      // open orders are not cancelled automatically, but Purchase is told
      Store.find('purchase.purchase_order', function (o) { return o.vendor_party_id === v.party_id && ['draft', 'awaiting_approval', 'approved', 'part_received'].indexOf(o.status) >= 0; }).forEach(function (o) {
        dtNotify_(tx, o.created_by, o.po_no + ': vendor ' + dtParty_(v.party_id).name + ' is now ' + p.to + ' · ' + reason, 'buy');
      });
    }
  });
  return apiVendorGet_({ partyId: v.party_id }, user);
}
/**
 * Record a vendor document (licences, certificates) with its validity, without a file. p: {partyId, id?, doc_kind, label?, doc_no, valid_to, remove?}
 * Drop 17.2: kept in the party's documents (mdm.party_document); the scan is added on the party, which replaces this record.
 */
function apiVendorDocument_(p, user) {
  var v = dtVendorByParty_(p.partyId); if (!v) throw new DtError('not_found', 'Not found');
  var d = p.id ? Store.get('mdm.party_document', p.id) : null;
  if (d && d.party_id !== v.party_id) throw new DtError('not_found', 'Not found');
  if (!p.remove && !DOC_KIND_LABEL_[p.doc_kind]) throw new DtError('invalid', 'invalid', [{ field: 'doc_kind', message: 'Pick the document' }]);
  var errs = [], dx = p.remove ? {} : dtDocExpiryIn_({ label: p.label, expires: !!p.valid_to, expires_on: p.valid_to }, errs, p.doc_kind, true);
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('vendor_document', user, function (tx) {
    dtDetailsChanged_(tx, user, v.party_id);
    if (p.remove && d) { tx.update('mdm.party_document', d.id, { status: 'replaced' }); tx.log('mdm.party', v.party_id, 'update', 'Document removed: ' + dtDocName_(d)); return; }
    var row = Object.assign({ doc_kind: p.doc_kind, doc_no: String(p.doc_no || '').trim().toUpperCase() }, dx);
    if (d) { tx.update('mdm.party_document', d.id, row); return; }
    var same = function (x) { return x.doc_kind === row.doc_kind && (row.doc_kind !== 'other' || String(x.label || '').toLowerCase() === String(row.label || '').toLowerCase()); };
    Store.find('mdm.party_document', function (x) { return x.party_id === v.party_id && x.status === 'active' && same(x); }).forEach(function (x) { tx.update('mdm.party_document', x.id, { status: 'replaced' }); });
    tx.insert('mdm.party_document', Object.assign({ party_id: v.party_id, file_ref: '', file_name: '', mime_type: '', size_kb: '', uploaded_by: user.id, uploaded_at: new Date(), status: 'active' }, row));
    tx.log('mdm.party', v.party_id, 'update', 'Document recorded without a file: ' + dtDocName_(row) + (row.expires ? ', valid until ' + dtYmd_(row.expires_on) : ''));
  });
  return apiVendorGet_({ partyId: v.party_id }, user);
}
/** The items a vendor is approved to supply, in order of preference. p: {partyId, items:[{item_id, preference, lead_time_days, min_order_qty}]} */
function apiVendorItems_(p, user) {
  var v = dtVendorByParty_(p.partyId); if (!v) throw new DtError('not_found', 'Not found');
  var want = dtList_(p.items, 'items').filter(function (x) { return Store.get('mdm.item', x.item_id); }), cur = {};
  Store.find('mdm.vendor_item', function (x) { return x.vendor_party_id === v.party_id; }).forEach(function (x) { cur[x.item_id] = x; });
  Tx.run('vendor_items', user, function (tx) {
    var keep = {};
    want.forEach(function (x, i) {
      var row = { vendor_party_id: v.party_id, item_id: x.item_id, preference: dtNum_(x.preference) || i + 1, lead_time_days: x.lead_time_days || '', min_order_qty: x.min_order_qty || '' };
      if (cur[x.item_id]) tx.update('mdm.vendor_item', cur[x.item_id].id, row); else tx.insert('mdm.vendor_item', row);
      keep[x.item_id] = true;
    });
    Object.keys(cur).forEach(function (k) { if (!keep[k]) tx.update('mdm.vendor_item', cur[k].id, { deleted_at: new Date() }); });
  });
  return apiVendorGet_({ partyId: v.party_id }, user);
}

/* Drop 19.68: items linked to vendors. With purchase.enforce_vendor_items = yes, orders, quotes and RFQ invitations are only for items the vendor
   is linked to (a temporary vendor on an emergency order excepted); the screens offer only those vendors and items. */
function dtVendorItemsOn_(user) { return String(Config.setting(user.companyId, 'purchase.enforce_vendor_items', 'no')) === 'yes'; }
/** {itemId: true} of the items linked to a vendor. */
function dtVendorLinks_(vendorPartyId) { var m = {}; Store.find('mdm.vendor_item', function (x) { return x.vendor_party_id === vendorPartyId; }).forEach(function (x) { m[x.item_id] = true; }); return m; }
/** The vendors who supply an item, in order of preference. */
function dtItemSuppliers_(itemId) {
  return Store.find('mdm.vendor_item', function (x) { return x.item_id === itemId; }).sort(function (a, b) { return dtNum_(a.preference) - dtNum_(b.preference); })
    .map(function (x) { var pt = dtParty_(x.vendor_party_id) || {}, v = dtVendorByParty_(x.vendor_party_id) || {}; return { vendorId: x.vendor_party_id, name: pt.name || '', status: v.status || '', preference: dtNum_(x.preference), lead: x.lead_time_days, moq: x.min_order_qty }; });
}
/** The vendors who supply an item, kept from the item's side. p: {itemId, vendors: [{vendor_party_id, preference, lead_time_days, min_order_qty}]} (the whole list) */
function apiItemVendors_(p, user) {
  var it = Store.get('mdm.item', p.itemId); if (!it) throw new DtError('not_found', 'Not found');
  var errs = [], seen = {};
  var want = dtList_(p.vendors, 'vendors').filter(function (x) { return x && x.vendor_party_id; });
  want.forEach(function (x) {
    if (!dtVendorByParty_(x.vendor_party_id)) errs.push({ field: 'vendors', message: 'Not a vendor' });
    if (seen[x.vendor_party_id]) errs.push({ field: 'vendors', message: (dtParty_(x.vendor_party_id) || {}).name + ' is on the list twice' }); seen[x.vendor_party_id] = true;
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var cur = {}; Store.find('mdm.vendor_item', function (x) { return x.item_id === it.id; }).forEach(function (x) { cur[x.vendor_party_id] = x; });
  Tx.run('vendor_items', user, function (tx) {
    want.forEach(function (x, i) {
      var row = { vendor_party_id: x.vendor_party_id, item_id: it.id, preference: dtNum_(x.preference) || i + 1, lead_time_days: x.lead_time_days || '', min_order_qty: x.min_order_qty || '' };
      if (cur[x.vendor_party_id]) { var c = cur[x.vendor_party_id]; if (String(c.preference) !== String(row.preference) || String(c.lead_time_days || '') !== String(row.lead_time_days) || String(c.min_order_qty || '') !== String(row.min_order_qty)) tx.update('mdm.vendor_item', c.id, row); }
      else tx.insert('mdm.vendor_item', row);
    });
    Object.keys(cur).forEach(function (k) { if (!seen[k]) tx.update('mdm.vendor_item', cur[k].id, { deleted_at: new Date() }); });
  });
  return { suppliers: dtItemSuppliers_(it.id) };
}

// ---------------------------------------------------------------- after approval: dispatch, acknowledgement, follow-up, amendment
function dtOpenPo_(id, statuses) {
  var o = Store.get('purchase.purchase_order', id); if (!o) throw new DtError('not_found', 'Not found');
  if ((statuses || ['approved', 'part_received']).indexOf(o.status) < 0) throw new DtError('invalid', 'This order is ' + dtWordOf_(o.status));
  return o;
}
function apiPoDispatch_(p, user) {
  var o = dtOpenPo_(p.id);
  if (['email', 'whatsapp', 'courier', 'hand', 'portal'].indexOf(p.method) < 0) throw new DtError('invalid', 'invalid', [{ field: 'method', message: 'How was it sent?' }]);
  Tx.run('po_dispatch', user, function (tx) { tx.update('purchase.purchase_order', o.id, { sent_at: p.date ? dtDay_(p.date) : new Date(), sent_method: p.method }, p.version); tx.log('purchase.purchase_order', o.id, 'dispatch', p.method); });
  return apiPoGet_({ id: o.id }, user);
}
function apiPoAck_(p, user) {
  var o = dtOpenPo_(p.id, ['approved', 'part_received', 'received']);
  Tx.run('po_ack', user, function (tx) { tx.update('purchase.purchase_order', o.id, { vendor_ack_on: p.date ? dtDay_(p.date) : dtDay_(), vendor_ack_ref: p.ref || '', vendor_ack_by: 'staff' }, p.version); });
  return apiPoGet_({ id: o.id }, user);
}
function apiPoFollowup_(p, user) {
  var o = dtOpenPo_(p.id);
  if (!String(p.note || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'What did the vendor say?' }]);
  if (p.next_on && !dtRealDay_(p.next_on)) throw new DtError('invalid', 'invalid', [{ field: 'next_on', message: 'Pick a date' }]);
  Tx.run('po_followup', user, function (tx) { tx.insert('purchase.po_followup', { purchase_order_id: o.id, followup_on: dtDay_(), note: String(p.note).trim(), next_on: p.next_on ? dtDay_(p.next_on) : '' }); });
  return apiPoGet_({ id: o.id }, user);
}
/**
 * Amend an approved order. p: {id, version, reason, expected_date?, lines:[{id, qty, rate, delivery_date}]}.
 * A change of date alone applies at once; a higher value or any rate change goes back for approval at the new value's tier,
 * and the order keeps its old lines until then. Quantities cannot go below what was already received.
 */
function apiPoAmend_(p, user) {
  var o = dtOpenPo_(p.id), reason = String(p.reason || '').trim();
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why the order changes' }]);
  if (Store.find('purchase.po_amendment', function (a) { return a.purchase_order_id === o.id && a.status === 'awaiting_approval'; }).length) throw new DtError('invalid', 'An earlier amendment is still waiting for approval');
  if (o.currency_code) throw new DtError('invalid', 'An order in ' + o.currency_code + ' is not amended: close it short and make a new one');
  var lines = dtPoLines_(o.id), items = dtItemsById_(), errs = [], intra = dtVendorState_(o.vendor_party_id) === dtBranchState_(user) || !dtVendorState_(o.vendor_party_id);
  var byId = {}; dtList_(p.lines, 'lines').forEach(function (x) { byId[x.id] = x; });
  var rateChanged = false, out = [], taxable = 0, tax = 0;
  lines.forEach(function (l) {
    var x = byId[l.id] || {}, qty = x.qty === undefined || x.qty === '' ? dtNum_(l.qty) : dtNum_(x.qty), rate = x.rate === undefined || x.rate === '' ? dtNum_(l.rate) : dtNum_(x.rate);
    if (qty < dtNum_(l.accepted_qty) + dtPending_(l) - 1e-9) errs.push({ field: 'lines', message: (items[l.item_id] || {}).name + ': ' + (dtNum_(l.accepted_qty) + dtPending_(l)) + ' already received' });
    if (Math.abs(rate - dtNum_(l.rate)) > 1e-9) rateChanged = true;
    var net = dtR4_(rate * (1 - dtNum_(l.discount_pct) / 100)), tv = Ledger.r2(qty * net), g = dtGst_(tv, dtTaxCode_(l.tax_code_id), intra, false);
    taxable += tv; tax += g.total;
    out.push({ id: l.id, item: (items[l.item_id] || {}).name, qtyBefore: dtNum_(l.qty), qty: qty, rateBefore: dtNum_(l.rate), rate: rate, net: net, delivery: x.delivery_date || l.delivery_date || '' });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var after = Ledger.r2(Ledger.r2(taxable) + Ledger.r2(tax)), before = dtNum_(o.total_value);
  var needsApproval = rateChanged || after > before + 0.005;
  // Drop 19.86: a higher value is checked against the budget, as sending the order was (the order's own commitment is left out and the new lines counted)
  var bg = null;
  if (after > before + 0.005 && typeof dtBudRun_ === 'function') {
    var nl = lines.map(function (l) { var x = out.filter(function (y) { return y.id === l.id; })[0]; return Object.assign({}, l, { qty: x ? x.qty : l.qty, net_rate: x ? x.net : l.net_rate }); });
    bg = dtBudRun_(user, p, { table: 'purchase.purchase_order', id: o.id, no: o.po_no, date: dtDay_() }, dtBudPoParts_(user, nl, false), o.track === 'emergency');
    if (bg && bg.answer) { var bo = apiPoGet_({ id: o.id }, user); bo.budgetCheck = bg.answer.budgetCheck; return bo; }
  }
  var res = {};
  Tx.run('po_amend', user, function (tx) {
    if (bg && bg.record) bg.record(tx, o.id, o.po_no);
    var no = dtNum_(o.amendment_no) + 1;
    var a = tx.insert('purchase.po_amendment', { purchase_order_id: o.id, amendment_no: no, changes: JSON.stringify({ lines: out, expectedBefore: o.expected_date || '', expected: p.expected_date || o.expected_date || '' }),
      reason: reason, value_before: before, value_after: after, status: needsApproval ? 'awaiting_approval' : 'applied' });
    if (needsApproval) {
      // a rate change or a higher value is never approved by the person who makes it (Drop 24: a level on purchase.self_approve_levels excepted)
      var rule = dtAmountRule_(user, 'purchase_order'), need = rule.atLeast(rule.need(after), rule.above(user.level));
      if (dtSelfApproves_(user)) { dtApplyAmendment_(tx, user, o, a); res.status = 'applied'; tx.log('purchase.purchase_order', o.id, 'approve', 'No approver needed: ' + user.name + ' is at level ' + user.level); }
      else {
        var hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, a.id + a.changes));
        var req = dtRaiseApprovalFor_(tx, user, rule.tt, { table: 'purchase.po_amendment', id: a.id, no: o.po_no + ' amendment ' + no, total: after, hash: hash, link: 'buy', makers: [o.created_by] }, after, need, 'D4', reason);
        tx.update('purchase.po_amendment', a.id, { approval_id: req.id });
        res.status = 'awaiting_approval'; res.approvers = req._names;
      }
    } else { dtApplyAmendment_(tx, user, o, a); res.status = 'applied'; }
    tx.log('purchase.purchase_order', o.id, 'amend', 'Amendment ' + no + ': ' + reason);
  });
  var r = apiPoGet_({ id: o.id }, user); r.result = res; return r;
}
/** Apply an amendment's lines and date to the order and to its requests and contracts. */
function dtApplyAmendment_(tx, user, o, a) {
  var ch = JSON.parse(a.changes), lines = dtPoLines_(o.id), byId = {}, intra = dtVendorState_(o.vendor_party_id) === dtBranchState_(user) || !dtVendorState_(o.vendor_party_id);
  ch.lines.forEach(function (x) { byId[x.id] = x; });
  var taxable = 0, tax = 0;
  lines.forEach(function (l) {
    var x = byId[l.id]; if (!x) return;
    var dq = x.qty - dtNum_(l.qty);
    tx.update('purchase.po_line', l.id, { qty: x.qty, rate: x.rate, net_rate: x.net, delivery_date: x.delivery ? dtDay_(x.delivery) : '' });
    if (dq && l.request_line_id) { var rl = Store.get('purchase.purchase_request_line', l.request_line_id); if (rl) tx.update('purchase.purchase_request_line', rl.id, { ordered_qty: Math.max(0, dtNum_(rl.ordered_qty) + dq * dtLineF_(l)) }); }
    if (dq && l.rate_contract_line_id && ['approved', 'part_received'].indexOf(o.status) >= 0) { var cl = Store.get('purchase.rate_contract_line', l.rate_contract_line_id); if (cl) tx.update('purchase.rate_contract_line', cl.id, { ordered_qty: dtNum_(cl.ordered_qty) + dq * dtLineF_(l) }); }
    var tv = Ledger.r2(x.qty * x.net), g = dtGst_(tv, dtTaxCode_(l.tax_code_id), intra, false); taxable += tv; tax += g.total;
    if (Math.abs(x.rate - dtNum_(l.rate)) > 1e-9) tx.update('mdm.item', l.item_id, { last_purchase_rate: dtR4_(x.net / dtLineF_(l)) });
  });
  tx.update('purchase.purchase_order', o.id, { taxable_value: Ledger.r2(taxable), tax_total: Ledger.r2(tax), total_value: Ledger.r2(Ledger.r2(taxable) + Ledger.r2(tax)), amendment_no: a.amendment_no,
    expected_date: ch.expected ? dtDay_(ch.expected) : '', sent_at: '', sent_method: '' });   // an amended order is sent again
  tx.update('purchase.po_amendment', a.id, { status: 'applied' });
}

// ---------------------------------------------------------------- notices
/**
 * Drop 19.29: a person's notices from the latest rows of the notices tab only (it only grows: every page open read the whole year to
 * count the unread). The latest NOTICE_TAIL_ rows of the company hold weeks of notices; older ones are kept, just not listed.
 */
var NOTICE_TAIL_ = 3000;
function dtMyNotices_(user) {
  // Drop 19.44: read once a call (me counts the unread and the critical ones); a save starts a new memo, so nothing stale is kept
  var m = dtMyNotices_._m; if (m && m.memo === Store._memo && m.known && m.known === Store._known['wf.notification'] && m.user === user.id && m.off === user.partsOff) { Store._read('wf.notification'); return m.rows.slice(); }   // a write to the notices drops their _known, so they are read again
  var mine = function (n) { return n.recipient_kind === 'user' && n.recipient_id === user.id && n.channel === 'in_app'; }, rows;
  try { rows = Store.tail('wf.notification', NOTICE_TAIL_).filter(mine); } catch (e) { rows = Store.find('wf.notification', mine); }
  if (user.tableHidden) rows = rows.filter(function (n) { return !dtNoticeHidden_(user, n); });   // Drop 22: notices about a part that is off
  dtMyNotices_._m = { memo: Store._memo, known: Store._known['wf.notification'], user: user.id, off: user.partsOff, rows: rows };
  return rows.slice();
}
function apiNotices_(p, user) {
  return dtMyNotices_(user)
    .sort(function (a, b) { return new Date(b.sent_at || b.created_at) - new Date(a.sent_at || a.created_at); }).slice(0, 100)
    .map(function (n) {
      // Drop 19.29: a document number in the text is looked up when the notice is opened (notices.ref), not for every notice listed (it read ~30 tabs a list)
      var parts = String(n.link || '').split('|'), ref = parts.length === 3 ? { table: parts[1], id: parts[2] } : null, no = ref ? '' : (String(n.body || '').match(/[A-Z]{1,6}\/[0-9A-Z-]+\/[0-9]{1,6}/) || [''])[0];
      return { id: n.id, body: n.body, link: parts[0], ref: ref, refNo: no, at: n.sent_at || n.created_at, unread: !n.read_at, read: n.read_at || '', kind: n.template || '' };
    });
}
/** Drop 7.1: a notice that names a document number ("PO/26-27/0007") opens that document. */
function dtNoticeRef_(body) {
  var toks = String(body || '').match(/[A-Z]{1,6}\/[0-9A-Z-]+\/[0-9]{1,6}/g);
  if (!toks || typeof NUMBER_TARGETS === 'undefined') return null;
  for (var i = 0; i < toks.length; i++) {
    var keys = Object.keys(NUMBER_TARGETS);
    for (var k = 0; k < keys.length; k++) {
      var t = NUMBER_TARGETS[keys[k]], hit;
      try { hit = Store.find(t[0], function (r) { return r[t[1]] === toks[i]; })[0]; } catch (e) { hit = null; }
      if (hit) return { table: t[0], id: hit.id, no: toks[i] };
    }
  }
  return null;
}
/** Marks the person's notices read; dtMyNotices_ leaves out those of a part that is off (Drop 22), so they stay as they were. */
function apiNoticesRead_(p, user) {
  var mine = dtMyNotices_(user).filter(function (n) { return !n.read_at && (!p.ids || p.ids.indexOf(n.id) >= 0); });
  if (mine.length) Tx.run('notices_read', user, function (tx) { var now = new Date(); mine.forEach(function (n) { tx.update('wf.notification', n.id, { read_at: now }); }); });
  return apiNotices_({}, user);
}
function dtUnread_(user) { return dtMyNotices_(user).filter(function (n) { return !n.read_at; }).length; }

// ---------------------------------------------------------------- nightly checks
/** Contracts that ended, documents and contracts about to lapse, written emergency approvals that are late. */
function dtSourcingNightly_(user) {
  var today = dtDay_(), cWarn = dtPSetting_(user, 'purchase.contract_alert_days', 30), dWarn = dtPSetting_(user, 'purchase.document_alert_days', 30);
  var managers = Store.find('mdm.user', function (u) { return u.status === 'active' && !dtBool_(u.is_protected); }).filter(function (u) {
    var c = Auth.context(u, Store.get('mdm.company', user.companyId), ''); return c.can('purchase.vendor_contract.activate') || c.level === 'L1';
  });
  var ended = Store.find('purchase.vendor_contract', function (c) { return c.status === 'active' && dtDay_(c.valid_to) < today; });
  var lapsing = Store.find('purchase.vendor_contract', function (c) { return c.status === 'active' && dtDay_(c.valid_to) >= today && dtDay_(c.valid_to).getTime() === dtAddDays_(today, cWarn).getTime(); });
  var docs = [];   // Drop 17.2: document expiry is the nightly job documents (DocExpiry.gs)
  var late = Store.find('purchase.purchase_order', function (o) { return o.written_approval_due && new Date(o.written_approval_due) < new Date(); });
  if (!ended.length && !lapsing.length && !docs.length && !late.length) return 0;
  Tx.run('sourcing_nightly', user, function (tx) {
    ended.forEach(function (c) { tx.update('purchase.vendor_contract', c.id, { status: 'expired' }); });
    managers.forEach(function (m) {
      ended.forEach(function (c) { dtNotify_(tx, m.id, 'Rate contract ' + c.contract_no + ' with ' + dtParty_(c.vendor_party_id).name + ' has ended: items now need RFQ or spot purchase', 'contracts'); });
      lapsing.forEach(function (c) { dtNotify_(tx, m.id, 'Rate contract ' + c.contract_no + ' with ' + dtParty_(c.vendor_party_id).name + ' ends on ' + dtFmt_(c.valid_to), 'contracts'); });
      docs.forEach(function (d) { dtNotify_(tx, m.id, dtParty_(d.vendor_party_id).name + ': ' + String(d.doc_kind).replace(/_/g, ' ') + ' lapses on ' + dtFmt_(d.valid_to), 'vendors'); });
      late.forEach(function (o) { if (dtBool_(Auth.context(Store.get('mdm.user', m.id), Store.get('mdm.company', user.companyId), '').level === 'L1')) dtNotify_(tx, m.id, o.po_no + ': the written record of the emergency approval is overdue', 'buy'); });
    });
  });
  return ended.length + lapsing.length + docs.length + late.length;
}
