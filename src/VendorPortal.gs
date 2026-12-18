/**
 * Drop 19.78: the vendor portal (design work/drop19/drop1978-design.md).
 * Vendors reply to RFQs, acknowledge purchase orders, promise delivery dates, upload invoices and register, from a link,
 * without a DigiTrans sign-in. As the candidate portal (PortalApi.gs): the link's token decides whose records; only its hash
 * is kept; a new link replaces the old one; every link has an end date; no id sent from the page decides anything until it
 * is checked against the token's vendor. Nothing from the portal posts to the books.
 */
var VENDOR_PORTAL_ACTIONS = {
  'vendors.portalLink': { p: 'mdm.vendor.portal', fn: function (p, u) { return apiVendorPortalLink_(p, u); } },
  'vendors.registerLink': { p: 'mdm.vendor.create', fn: function (p, u) { return apiVendorRegisterLink_(p, u); } }
};
var VP_LINK_OK_ = ['approved', 'active', 'watch', 'temporary'];
var VP_LINK_MSG_ = 'This link has expired or been replaced. Please ask the company for a new one.';

/** vendors.portalLink {partyId} → {url, expires}: a new link for the vendor, replacing any earlier one. */
function apiVendorPortalLink_(p, user) {
  var v = dtVendorByParty_(p.partyId); if (!v || v.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (VP_LINK_OK_.indexOf(v.status) < 0) throw new DtError('invalid', 'A portal link is given to approved, active, watch or temporary vendors; this one is ' + String(v.status || '').replace(/_/g, ' '));
  var token = dtRandomToken_(), days = Number(dtSetting_(user, 'vendor.portal_days', '365')) || 365, exp = dtAddDays_(dtDay_(), days);
  Tx.run('vendor_portal_link', user, function (tx) { tx.update('mdm.vendor', v.id, { portal_token_hash: dtRecHash_(token), portal_expires_on: exp, portal_sent_at: new Date() }); });
  return { url: dtAppUrl_(user) + '?v=' + token, expires: dtYmd_(exp) };
}
/** vendors.registerLink {} → {url}: the company's registration link, replacing any earlier one. */
function apiVendorRegisterLink_(p, user) {
  if (!user.can('cfg.settings.edit') && !user.can('mdm.vendor.portal')) throw new DtError('no_access', 'msg.no_access');
  var token = dtRandomToken_();
  dtSettingPut_(user, 'vendor.register_link_hash', dtRecHash_(token));
  return { url: dtAppUrl_(user) + '?vr=' + token, on: dtSetting_(user, 'vendor.register_on', 'no') === 'yes' };
}
/** A hidden setting of the company, written as the app's own value (not on the Settings page). */
function dtSettingPut_(user, key, value) {
  var s = Store.find('cfg.settings', function (x) { return x.company_id === user.companyId && x.key === key; })[0];
  Tx.run('setting_' + key, user, function (tx) { if (s) tx.update('cfg.settings', s.id, { value: value }); else tx.insert('cfg.settings', { key: key, value: value, module: 'C4', locked_by_digitrans: false }); });
}
/** The vendor of a portal token, or the link message. Marks the visit at most once an hour. */
function dtPortalVendorOf_(token) {
  var h = token ? dtRecHash_(String(token)) : '', v = h ? Store.find('mdm.vendor', function (x) { return x.portal_token_hash === h; })[0] : null;
  if (!v || !v.portal_expires_on || dtYmd_(v.portal_expires_on) < dtIstYmd_(dtAttNow_()) || ['blacklisted', 'blocked', 'inactive', 'suspended'].indexOf(v.status) >= 0) throw new DtError('link', VP_LINK_MSG_);
  return v;
}
function dtPortalSeen_(v, sys) {
  if (v.portal_last_seen_at && dtAttNow_() - new Date(v.portal_last_seen_at) < 36e5) return;
  Tx.run('vendor_portal_seen', sys, function (tx) { tx.update('mdm.vendor', v.id, { portal_last_seen_at: dtAttNow_() }); });
}
/** RFQs open to a vendor: issued, they are invited, the reply-by date not passed. */
function dtVpRfqs_(v) {
  var today = dtIstYmd_(dtAttNow_());
  return Store.find('purchase.rfq', function (r) { return r.company_id === v.company_id && ['issued', 'evaluation'].indexOf(r.status) >= 0 && dtYmd_(r.reply_by) >= today && dtJsonList_(r.vendor_party_ids).indexOf(v.party_id) >= 0; });
}
function dtJsonList_(s) { try { var a = typeof s === 'string' ? JSON.parse(s || '[]') : s; return Array.isArray(a) ? a : []; } catch (e) { return []; } }
/** Orders of a vendor still to acknowledge or deliver. */
function dtVpOrders_(v) {
  return Store.find('purchase.purchase_order', function (o) { return o.company_id === v.company_id && o.vendor_party_id === v.party_id && ['approved', 'part_received'].indexOf(o.status) >= 0; });
}
/** An order of this vendor, or not found. */
function dtVpOrder_(v, poId) { var o = Store.get('purchase.purchase_order', poId); if (!o || o.vendor_party_id !== v.party_id || o.company_id !== v.company_id) throw new DtError('not_found', 'Not found'); return o; }
/** An RFQ this vendor is invited to, or not found. */
function dtVpRfq_(v, rfqId) { var r = Store.get('purchase.rfq', rfqId); if (!r || r.company_id !== v.company_id || dtJsonList_(r.vendor_party_ids).indexOf(v.party_id) < 0) throw new DtError('not_found', 'Not found'); return r; }

/** portal.v.* — what is not a portal action of the vendor's is not found. */
function dtPortalVendor_(what, p, sys) {
  var v = dtPortalVendorOf_(p.token);
  dtPortalSeen_(v, sys);
  if (what === 'home') return dtVpHome_(v);
  if (what === 'po') return dtVpPoOut_(v, dtVpOrder_(v, p.poId));
  if (what === 'rfq') return dtVpRfqOut_(v, dtVpRfq_(v, p.rfqId));
  if (what === 'ack') return dtVpAck_(v, dtVpOrder_(v, p.poId), p, sys);
  if (what === 'invoice') return dtVpInvoice_(v, p, sys);
  if (what === 'promise') return dtVpPromise_(v, dtVpOrder_(v, p.poId), p, sys);
  if (what === 'pdf') { var po0 = dtVpOrder_(v, p.poId); return apiPdfGet_({ kind: 'purchase_order', id: po0.id }, sys); }
  if (what === 'quote') return dtVpQuote_(v, dtVpRfq_(v, p.rfqId), p, sys);
  if (what === 'dispatch') return dtVpDispatch_(v, dtVpOrder_(v, p.poId), p, sys);   // Drop 19.88
  if (what === 'statement') return dtVpStatement_(v, p, sys);
  throw new DtError('not_found', 'Not found');
}
function dtVpHome_(v) {
  var co = Store.get('mdm.company', v.company_id) || {}, pt = dtParty_(v.party_id);
  return { company: co.legal_name || co.name || '', vendor: pt.name || '',
    rfqs: dtVpRfqs_(v).map(function (r) {
      var mine = Store.find('purchase.supplier_quote', function (q) { return q.rfq_id === r.id && q.vendor_party_id === v.party_id && q.status !== 'withdrawn'; })[0];
      return { id: r.id, no: r.rfq_no, replyBy: dtYmd_(r.reply_by), items: Store.find('purchase.purchase_request_line', function (l) { return l.purchase_request_id === r.purchase_request_id; }).length, quoted: !!mine };
    }),
    orders: dtVpOrders_(v).map(function (o) { return { id: o.id, no: o.po_no, date: dtYmd_(o.po_date), toAck: !o.vendor_ack_on, lines: Store.find('purchase.po_line', function (l) { return l.purchase_order_id === o.id; }).length }; }),
    invoices: Config.has('purchase.vendor_invoice') ? Store.find('purchase.vendor_invoice', function (x) { return x.vendor_party_id === v.party_id && x.company_id === v.company_id; }).map(function (x) {
      return { no: x.invoice_no, date: dtYmd_(x.invoice_date), total: dtNum_(x.total_value), status: x.status, reason: x.decline_reason || '' }; }) : [] };
}

/* ---------------------------------------------------------------- sealed quotes (one rule, every view) */
/** The RFQ is open for reading: its reply-by day has passed (the day itself still takes replies). */
function dtRfqOpen_(rfq) { return !rfq || !rfq.reply_by || ['awarded', 'closed', 'cancelled'].indexOf(rfq.status) >= 0 || dtIstYmd_(dtAttNow_()) > dtYmd_(rfq.reply_by); }   // an award ends the sealing
/** A quote's figures are hidden from this person: on an RFQ not yet open, unless they entered it, or quotes are not sealed and they may see early. */
function dtQuoteSealed_(user, q) {
  if (!q || !q.rfq_id) return false;
  if (dtRfqOpen_(Store.get('purchase.rfq', q.rfq_id))) return false;
  if (user && q.created_by === user.id && q.source !== 'vendor') return false;   // a quote the vendor sent or revised belongs to nobody
  if (dtSetting_(user, 'rfq.sealed', 'yes') === 'yes') return true;
  return !(user && user.can && user.can('purchase.rfq.see_sealed'));
}
/**
 * Amplify (12 Dec 2026): with rfq.sealed = yes, an RFQ is awarded (or an order made from one of its quotes) before the day after its
 * reply-by date only by someone at L1 or L2; below L2 (L3, L4 or no level) it waits for the date, even when that person typed every
 * quote in. Returns the refusal, or '' when the award may go ahead on this count.
 */
function dtEarlyAwardWhy_(user, rfq) {
  if (!rfq || dtRfqOpen_(rfq)) return '';
  if (dtSetting_(user, 'rfq.sealed', 'yes') !== 'yes') return '';
  if (user && (user.level === 'L1' || user.level === 'L2')) return '';
  return 'Quotes are sealed until ' + dtYmd_(rfq.reply_by) + ': award after that day, or ask someone at L1 or L2 to award it now';
}
/** Why this person may not award the RFQ now ('' = may): a quote still sealed for them, or the early-award rule above. */
function dtAwardWhy_(user, rfq, quotes) {
  if (!rfq || ['issued', 'evaluation'].indexOf(rfq.status) < 0) return '';
  quotes = quotes || Store.find('purchase.supplier_quote', function (q) { return q.rfq_id === rfq.id && q.status !== 'withdrawn'; });
  if (quotes.some(function (y) { return dtQuoteSealed_(user, y); })) return 'Quotes are sealed until ' + dtYmd_(rfq.reply_by) + ': award after that day';
  return dtEarlyAwardWhy_(user, rfq);
}
/** What a sealed quote shows: who, that it is in, and when; no figures. */
function dtQuoteSealedOut_(q) {
  return { id: q.id, vendor: dtParty_(q.vendor_party_id).name, vendorId: q.vendor_party_id, status: q.status, sealed: true, submittedAt: q.submitted_at || q.created_at || '', source: q.source || 'staff',
    lines: [], landed: 0, value: 0, freight: 0, score: null, lowest: false };
}
/** Final review I1 (Amplify answer 1): an edit-log row of an R&D table is left out for whoever does not see R&D at all (no rnd.project.view:
 *  the Super admin, Accounts, auditors); R&D staff, the owner, the GM and the DigiTrans account keep it (dtLogMask_ still hides a formulation
 *  and its cost from those without rnd.trial_line.view). Used by every reader of the edit log: editlog.list, the audit trail (and the
 *  audit pack's count), register 10.13. A notice that opens an R&D record (its link names an rnd table) counts as R&D too. */
function dtLogHidden_(user, a) {
  if (!a) return false;
  var t = String(a.schema_table || ''), rnd = /^rnd\./.test(t) || (t === 'wf.notification' && /\|rnd\./.test(String(a.after || '') + ' ' + String(a.before || '')));
  return rnd && !(user && (user.isDigiTrans || user.can('rnd.project.view')));
}
var SEALED_LOG_KEYS_ = ['rate', 'discount_pct', 'fx_price', 'freight', 'taxable_value', 'landed_value', 'fx_rate', 'net_rate'];
/** An edit-log row with the figures of a sealed quote replaced by ***; any other row as it is. */
function dtLogMask_(user, a) {
  if (a && a.schema_table === 'fin.provision_run' && !user.can('hr.payroll_run.view')) return dtProvLogMask_(a);   // per-person figures only for who sees payroll, as on the screen
  if (a && PO_MONEY_LOG_[a.schema_table] && !user.can('purchase.po_line.view')) return dtKeysLogMask_(a, PO_MONEY_LOG_[a.schema_table]);   // 12 Dec 2026: gate security sees an order's history without its rates and totals, as on the order
  if (a && RND_LOG_MASK_[a.schema_table] && !user.can('rnd.trial_line.view')) return dtKeysLogMask_(a, RND_LOG_MASK_[a.schema_table]);   // Drop 26.6: a formulation and its cost only for who sees them on the trial
  if (!a || !/^purchase\.supplier_quote(_line)?$/.test(a.schema_table)) return a;
  var q = a.schema_table === 'purchase.supplier_quote' ? Store.get('purchase.supplier_quote', a.record_id) : (function () { var l = Store.get('purchase.supplier_quote_line', a.record_id); return l ? Store.get('purchase.supplier_quote', l.supplier_quote_id) : null; })();
  if (!q || !dtQuoteSealed_(user, q)) return a;
  var m = function (v) {
    if (v == null || v === '') return v;
    var o; try { o = typeof v === 'string' ? JSON.parse(v) : v; } catch (e) { return '***'; }
    if (!o || typeof o !== 'object') return v;
    var c = {}; Object.keys(o).forEach(function (k) { c[k] = SEALED_LOG_KEYS_.indexOf(k) >= 0 ? '***' : o[k]; });
    return typeof v === 'string' ? JSON.stringify(c) : c;
  };
  return Object.assign({}, a, { before: m(a.before), after: m(a.after) });
}
/** 12 Dec 2026: the money of a purchase order and its lines and amendments, kept from people without purchase.po_line.view in the edit log and History. */
var PO_MONEY_LOG_ = {
  'purchase.purchase_order': ['taxable_value', 'tax_total', 'total_value', 'freight_estimate', 'advance_pct', 'fx_rate', 'fx_total'],
  'purchase.po_line': ['rate', 'discount_pct', 'net_rate', 'fx_price', 'fx_net'],
  'purchase.po_amendment': ['value_before', 'value_after', 'changes']
};
/** Drop 26.6: the ingredients of a trial, its cost and the project's target cost, kept from people without rnd.trial_line.view in the edit log, History and the audit trail. */
var RND_LOG_MASK_ = {'rnd.trial_line': ['item_id','qty','uom','pct','rate','amount','note'], 'rnd.trial': ['cost_total','cost_per_unit','files'], 'rnd.project': ['target_cost']};
/** An edit-log row with the named keys of its before and after replaced by ***. */
function dtKeysLogMask_(a, keys) {
  var m = function (v) {
    if (v == null || v === '') return v;
    var o; try { o = typeof v === 'string' ? JSON.parse(v) : v; } catch (e) { return '***'; }
    if (!o || typeof o !== 'object') return v;
    var c = {}; Object.keys(o).forEach(function (k) { c[k] = keys.indexOf(k) >= 0 && o[k] != null && o[k] !== '' ? '***' : o[k]; });
    return typeof v === 'string' ? JSON.stringify(c) : c;
  };
  var r = a.reason == null ? a.reason : String(a.reason).replace(/₹\s?[\d,]+(\.\d+)?/g, '₹***');   // a note that names amounts (the bill of entry's duty)
  return Object.assign({}, a, { before: m(a.before), after: m(a.after), reason: r });
}
/** A staff-provision row of the edit log with its per-person list (names, wages, days, amounts) replaced by ***; the totals kept. */
function dtProvLogMask_(a) {
  var m = function (v) {
    if (v == null || v === '') return v;
    var o; try { o = typeof v === 'string' ? JSON.parse(v) : v; } catch (e) { return '***'; }
    if (!o || typeof o !== 'object' || !('lines' in o)) return v;
    var c = Object.assign({}, o, { lines: '***' });
    return typeof v === 'string' ? JSON.stringify(c) : c;
  };
  return Object.assign({}, a, { before: m(a.before), after: m(a.after) });
}

/* ---------------------------------------------------------------- replies to RFQs */
/** A file from the portal (PDF, JPEG, PNG; at most 5 MB), filed in the party's Drive folder: {fileId, name}. */
function dtVpFile_(v, file, what) {
  var errs = [], d = dtDocsIn_([{ kind: 'other', dataUrl: file && file.dataUrl, fileName: file && file.fileName }], errs);
  if (errs.length) throw new DtError('invalid', 'invalid', errs.map(function (e) { return { field: 'file', message: e.message }; }));
  if (!/^(application\/pdf|image\/jpeg|image\/png)$/.test(d[0].mime)) throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'A PDF, JPEG or PNG file' }]);
  var name = dtParty_(v.party_id).name, f = dtPartyFolder_(name).createFile(Utilities.newBlob(d[0].bytes, d[0].mime, name + ' - ' + what + ' - ' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HHmm') + '.' + d[0].ext));
  return { fileId: f.getId(), name: f.getName() };
}
function dtVpMine_(v, rfq) { return Store.find('purchase.supplier_quote', function (q) { return q.rfq_id === rfq.id && q.vendor_party_id === v.party_id && q.status !== 'withdrawn'; })[0] || null; }
/** portal.v.rfq: the RFQ's items and the vendor's own quote. */
function dtVpRfqOut_(v, rfq) {
  var its = dtItemsById_(), mine = dtVpMine_(v, rfq), term = mine && mine.payment_term_id ? Store.get('mdm.payment_term', mine.payment_term_id) : null;
  var ml = mine ? Store.find('purchase.supplier_quote_line', function (l) { return l.supplier_quote_id === mine.id && !l.deleted_at; }) : [];
  return { id: rfq.id, no: rfq.rfq_no, replyBy: dtYmd_(rfq.reply_by), terms: rfq.terms || '', open: !dtRfqOpen_(rfq) && ['issued', 'evaluation'].indexOf(rfq.status) >= 0,
    items: dtReqLines_(rfq.purchase_request_id).map(function (l) { var it = its[l.item_id] || {}; return { requestLineId: l.id, item: it.name || l.description || '', qty: dtNum_(l.qty), uom: it.base_uom || l.uom_code || '', spec: l.description || l.purpose || '' }; }),
    mine: mine ? { lines: ml.map(function (l) { return { requestLineId: l.request_line_id, rate: dtNum_(l.fx_price !== '' && l.fx_price != null ? l.fx_price : l.rate), discountPct: dtNum_(l.discount_pct) }; }), deliveryDays: mine.delivery_days === '' ? '' : dtNum_(mine.delivery_days),
      freight: dtNum_(mine.freight), paymentTermDays: term ? dtNum_(term.days) : '', validUntil: mine.valid_until ? dtYmd_(mine.valid_until) : '', quoteRef: mine.quote_ref || '', currency: mine.currency_code || '', revision: dtNum_(mine.revision), file: !!mine.attachment_ref } : null };
}
/** portal.v.quote: the vendor's reply, saved as a quote of the RFQ through the usual save. */
function dtVpQuote_(v, rfq, p, sys) {
  if (dtRfqOpen_(rfq) || ['issued', 'evaluation'].indexOf(rfq.status) < 0) throw new DtError('invalid', 'The reply-by date has passed: quotes are no longer taken for ' + rfq.rfq_no);
  var known = {}; dtReqLines_(rfq.purchase_request_id).forEach(function (l) { known[l.id] = l; });
  var bad = dtList_(p.lines, 'lines').filter(function (l) { return !known[l.requestLineId]; });
  if (bad.length || !(p.lines || []).length) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: 'Give rates for the items of this RFQ' }]);
  var fe = [], num = function (x) { return x === '' || x == null ? 0 : Number(x); };   // review 1: nothing that lowers the landed cost by itself
  p.lines.forEach(function (l, i) { if (!(num(l.rate) > 0)) fe.push({ field: 'lines', message: 'Give a rate above 0 for each item' }); var d = num(l.discountPct); if (isNaN(d) || d < 0 || d >= 100) fe.push({ field: 'lines', message: 'A discount from 0 to below 100 %' }); });
  if (isNaN(num(p.freight)) || num(p.freight) < 0) fe.push({ field: 'freight', message: 'Freight: 0 or more' });
  if (p.deliveryDays !== '' && p.deliveryDays != null && !(/^\d+$/.test(String(p.deliveryDays)))) fe.push({ field: 'deliveryDays', message: 'Delivery days: a whole number, 0 or more' });
  if (fe.length) throw new DtError('invalid', 'invalid', fe);
  var term = p.paymentTermDays === '' || p.paymentTermDays == null ? null : Store.find('mdm.payment_term', function (t) { return t.company_id === v.company_id && dtNum_(t.days) === dtNum_(p.paymentTermDays) && String(t.name).toLowerCase().indexOf('month') < 0; })[0];
  var mine = dtVpMine_(v, rfq), att = p.file && p.file.dataUrl ? dtVpFile_(v, p.file, 'quotation ' + rfq.rfq_no) : null;
  try {
    apiQuoteSave_({ id: mine ? mine.id : null, requestId: rfq.purchase_request_id, rfqId: rfq.id, vendorPartyId: v.party_id, source: 'vendor', attachment_ref: att ? att.fileId : '', quote_ref: String(p.quoteRef || '').slice(0, 60),
      valid_until: p.validUntil || '', delivery_days: p.deliveryDays || '', freight: dtNum_(p.freight), payment_term_id: term ? term.id : '', currency: p.currency || '', fx_rate: '',   // the rate kept for the day, never the vendor's
      lines: p.lines.map(function (l) { return { request_line_id: l.requestLineId, item_id: known[l.requestLineId].item_id, rate: dtNum_(l.rate), discount_pct: dtNum_(l.discountPct) }; }) }, sys);
  } catch (e) { if (att) dtDocsTrash_([att]); throw e; }
  if (dtSetting_(sys, 'rfq.sealed', 'yes') === 'no') {   // quotes not sealed: those allowed to see early are told at once
    var early = dtUsersWith_(sys, 'purchase.rfq.see_sealed').filter(function (u) { return !dtBool_(u.is_protected); });
    if (early.length) Tx.run('vendor_quote_notice', sys, function (tx) { early.forEach(function (u) { dtNotify_(tx, u.id, rfq.rfq_no + ': ' + dtParty_(v.party_id).name + (mine ? ' changed its quote' : ' sent a quote') + ' through the vendor portal', 'rfq'); }); });
  }
  return dtVpRfqOut_(v, rfq);
}
/** jobDispatcher: an RFQ whose reply-by date has passed tells its raiser how many quotes are in, once. */
function dtVendorPortalJob_(user) {
  if (!dtPartOn_(user.companyId, 'desk')) return 'parts off';   // Drop 22: the Purchase desk is off
  var told = 0, today = dtIstYmd_(dtAttNow_());
  var week = Utilities.formatDate(new Date(dtAttNow_().getTime() - 7 * 864e5), 'Asia/Kolkata', 'yyyy-MM-dd');
  var due = Store.find('purchase.rfq', function (r) { return r.company_id === user.companyId && ['issued', 'evaluation'].indexOf(r.status) >= 0 && r.reply_by && dtYmd_(r.reply_by) < today && dtYmd_(r.reply_by) >= week && !r.opened_told_at; });   // review 7
  if (!due.length) return 'none';
  Tx.run('vendor_portal_open', user, function (tx) {
    due.forEach(function (r) {
      var who = r.created_by, key = ' in on ' + r.rfq_no;
      tx.update('purchase.rfq', r.id, { opened_told_at: new Date() });
      if (!who) return;
      var n = Store.find('purchase.supplier_quote', function (q) { return q.rfq_id === r.id && q.status !== 'withdrawn'; }).length;
      dtNotify_(tx, who, n + (n === 1 ? ' quote' : ' quotes') + key + ' (reply-by ' + dtYmd_(r.reply_by) + '): open it to compare', 'rfq');
      told++;
    });
  });
  return told + ' told';
}

/* ---------------------------------------------------------------- acknowledgement and promised dates */
/** Promises of an order line, newest first: [{on, note, source, at}]. */
function dtPoPromises_(lineId) {
  if (!Config.has('purchase.po_promise')) return [];
  return Store.find('purchase.po_promise', function (x) { return x.po_line_id === lineId && !x.deleted_at; }).sort(function (a, b) { return new Date(b.entered_at) - new Date(a.entered_at); })
    .map(function (x) { return { on: dtYmd_(x.promised_on), note: x.note || '', source: x.source, at: x.entered_at }; });
}
function dtPoPromise_(lineId) { return dtPoPromises_(lineId)[0] || null; }
function dtPoLineDue_(o, l) { return dtYmd_(l.delivery_date || o.expected_date || ''); }
/** portal.v.po: the vendor's view of their order. */
/* ---------------------------------------------------------------- Drop 19.88: dispatch notices and the statement of account */
/** The dispatch notices of an order, newest first. */
function dtDispatchesOf_(poId) {
  if (!Config.has('purchase.dispatch_notice')) return [];
  var its = dtItemsById_(), pl = {}; dtPoLines_(poId).forEach(function (l) { pl[l.id] = l; });
  return Store.find('purchase.dispatch_notice', function (x) { return x.purchase_order_id === poId && x.status !== 'cancelled'; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }).map(function (x) {
    return { id: x.id, on: dtYmd_(x.dispatched_on), expected: x.expected_on ? dtYmd_(x.expected_on) : '', vehicle: x.vehicle_no || '', lr: x.lr_no || '', transporter: x.transporter || '', note: x.note || '', status: x.status, source: x.source || 'vendor',
      lines: dtWkJson_(x.lines).map(function (l) { var y = pl[l.po_line_id] || {}; return { item: (its[y.item_id] || {}).name || '', qty: dtNum_(l.qty), uom: y.uom_code || '' }; }) };
  });
}
/** portal.v.dispatch {poId, dispatched_on, expected_on, vehicle_no, lr_no, transporter, lines: [{poLineId, qty}], note}: no more than still due a line. */
function dtVpDispatch_(v, o, p, sys) { dtDispatchSave_(o, v.party_id, p, 'vendor', Jobs.sysUser(o.company_id)); return dtVpPoOut_(v, Store.get('purchase.purchase_order', o.id)); }
/** Drop 19.90: one save for a dispatch notice, whether the vendor sends it from the portal or staff record what the vendor told them. */
function dtDispatchSave_(o, vendorPartyId, p, source, runAs) {
  if (['approved', 'part_received'].indexOf(o.status) < 0) throw new DtError('invalid', 'This order is ' + String(o.status).replace(/_/g, ' '));
  var on = dtDateIn_(p.dispatched_on), exp = p.expected_on ? dtDateIn_(p.expected_on) : '', errs = [], lines = dtPoLines_(o.id), want = [];
  if (!on || on === 'bad') errs.push({ field: 'dispatched_on', message: 'Pick the day the goods left' });
  if (exp === 'bad') errs.push({ field: 'expected_on', message: 'Pick a day' });
  dtList_(p.lines, 'lines').forEach(function (x) { var l = lines.filter(function (y) { return y.id === x.poLineId; })[0], q = Number(x.qty); if (!l || !(q > 0)) return;
    var left = Ledger.r2(dtNum_(l.qty) - dtNum_(l.received_qty)); if (q > left + 1e-9) errs.push({ field: 'lines', message: 'Only ' + left + ' is still due on a line' }); else want.push({ po_line_id: l.id, qty: q }); });
  if (!want.length && !errs.length) errs.push({ field: 'lines', message: 'Enter what is sent' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var veh = String(p.vehicle_no || '').replace(/\s+/g, '').toUpperCase().slice(0, 20);
  Tx.run('vendor_dispatch', runAs, function (tx) {
    tx.insert('purchase.dispatch_notice', { source: source, branch_id: o.branch_id, purchase_order_id: o.id, vendor_party_id: vendorPartyId, dispatched_on: on, expected_on: exp || '', vehicle_no: veh, lr_no: String(p.lr_no || '').trim().slice(0, 40), transporter: String(p.transporter || '').trim().slice(0, 80), lines: want, note: String(p.note || '').trim().slice(0, 300), status: 'sent' });
    if (o.created_by && o.created_by !== runAs.id) dtNotify_(tx, o.created_by, o.po_no + ': goods dispatched by ' + dtParty_(vendorPartyId).name + ' on ' + dtYmd_(on) + (veh ? ', vehicle ' + veh : '') + (p.lr_no ? ', LR ' + String(p.lr_no).trim() : '') + (exp ? '; expected ' + dtYmd_(exp) : ''), 'buy');
  });
}
/** portal.v.statement {from, to}: the vendor's account in our books (this year unless asked): what we billed, paid and still owe them. */
function dtVpStatement_(v, p, sys) {
  var s = apiStatementParty_({ partyId: v.party_id, side: 'payable', from: p.from, to: p.to }, Jobs.sysUser(v.company_id));
  return { from: s.from, to: s.to, opening: s.opening, closing: s.closing, lines: s.lines.map(function (l) { return { date: dtYmd_(l.date), document: l.document, kind: l.kind, debit: l.debit, credit: l.credit, balance: l.balance }; }),
    unpaid: s.unpaid.map(function (x) { return { document: x.document, date: dtYmd_(x.date), due: x.due ? dtYmd_(x.due) : '', balance: x.balance }; }) };
}
function dtVpPoOut_(v, o) {
  var its = dtItemsById_(), term = Store.get('mdm.payment_term', o.payment_term_id) || {};
  return { id: o.id, no: o.po_no, date: dtYmd_(o.po_date), expected: o.expected_date ? dtYmd_(o.expected_date) : '', status: o.status, terms: term.name || '', freight: o.freight_terms || '',
    acknowledged: !!o.vendor_ack_on, ackOn: o.vendor_ack_on ? dtYmd_(o.vendor_ack_on) : '', ackRef: o.vendor_ack_ref || '', total: dtNum_(o.total_value), currency: o.currency_code || 'INR',
    lines: dtPoLines_(o.id).map(function (l) {
      var it = its[l.item_id] || {}, pr = dtPoPromise_(l.id), fx = l.fx_price !== '' && l.fx_price != null && dtNum_(l.fx_price);
      return { id: l.id, item: it.name || l.description || '', qty: dtNum_(l.qty), uom: l.uom_code || it.base_uom || '', rate: dtNum_(fx ? l.fx_price : l.rate), discountPct: dtNum_(l.discount_pct),
        due: dtPoLineDue_(o, l), promised: pr ? pr.on : '', received: dtNum_(l.received_qty), open: dtNum_(l.received_qty) < dtNum_(l.qty) };
    }), dispatches: dtDispatchesOf_(o.id) };
}
/** portal.v.ack {ref, note}: once, on an approved or part-received order; the raiser is told. */
function dtVpAck_(v, o, p, sys) {
  if (['approved', 'part_received'].indexOf(o.status) < 0) throw new DtError('invalid', 'This order is ' + String(o.status).replace(/_/g, ' '));
  if (o.vendor_ack_on) throw new DtError('invalid', 'This order was acknowledged on ' + dtYmd_(o.vendor_ack_on));
  var ref = String(p.ref || '').slice(0, 60);
  Tx.run('po_ack', sys, function (tx) {
    tx.update('purchase.purchase_order', o.id, { vendor_ack_on: dtDay_(), vendor_ack_ref: ref, vendor_ack_by: 'vendor', vendor_ack_note: String(p.note || '').slice(0, 500) });
    if (o.created_by) dtNotify_(tx, o.created_by, o.po_no + ': ' + dtParty_(v.party_id).name + ' acknowledged the order' + (ref ? ', their reference ' + ref : ''), 'buy');
  });
  return dtVpPoOut_(v, Store.get('purchase.purchase_order', o.id));
}
/** portal.v.promise {lines: [{lineId, date, note}]}: a promised date per line still to come; one later than the line's due date tells the raiser. */
function dtVpPromise_(v, o, p, sys) { dtPromiseSave_(o, p, 'vendor', Jobs.sysUser(o.company_id)); return dtVpPoOut_(v, Store.get('purchase.purchase_order', o.id)); }
/** Drop 19.90: one save for promised dates, from the vendor's portal or entered by staff from a call or an e-mail. */
function dtPromiseSave_(o, p, source, runAs) {
  if (['approved', 'part_received'].indexOf(o.status) < 0) throw new DtError('invalid', 'This order is ' + String(o.status).replace(/_/g, ' '));
  var mine = {}; dtPoLines_(o.id).forEach(function (l) { mine[l.id] = l; });
  var today = dtIstYmd_(dtAttNow_()), errs = [], rows = [], its = dtItemsById_();
  dtList_(p.lines, 'lines').forEach(function (x, i) {
    var l = mine[x.lineId], d = dtDateIn_(x.date);
    if (!l) { errs.push({ field: 'line' + i, message: 'Not a line of this order' }); return; }
    if (!(dtNum_(l.received_qty) < dtNum_(l.qty))) { errs.push({ field: 'line' + i, message: 'This line has been received in full' }); return; }
    if (!d || d === 'bad' || dtYmd_(d) < today) { errs.push({ field: 'date' + i, message: 'Today or later' }); return; }
    rows.push({ l: l, d: d, note: String(x.note || '').slice(0, 300) });
  });
  if (!rows.length && !errs.length) errs.push({ field: 'lines', message: 'Give a date for at least one line' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('po_promise', runAs, function (tx) {
    var late = [];
    rows.forEach(function (x) {
      tx.insert('purchase.po_promise', { purchase_order_id: o.id, po_line_id: x.l.id, promised_on: x.d, note: x.note, source: source, entered_at: new Date() });
      if (dtYmd_(x.d) > dtPoLineDue_(o, x.l)) late.push(((its[x.l.item_id] || {}).name || 'a line') + ' on ' + dtYmd_(x.d) + ' (due ' + dtPoLineDue_(o, x.l) + ')');
    });
    if (late.length && o.created_by && o.created_by !== runAs.id) dtNotify_(tx, o.created_by, o.po_no + ': ' + dtParty_(o.vendor_party_id).name + ' now promises ' + late.join(', '), 'buy');
  });
}
/** Drop 19.90: staff record what the vendor told them (po.promise, po.dispatchNote) on the order screen, as the vendor would from the portal. */
function dtPoStaffOrder_(p, user) { var o = Store.get('purchase.purchase_order', p.id); if (!o || o.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return o; }
function apiPoPromise_(p, user) { dtPromiseSave_(dtPoStaffOrder_(p, user), p, 'staff', user); return apiPoGet_({ id: p.id }, user); }
function apiPoDispatchNote_(p, user) { var o = dtPoStaffOrder_(p, user); dtDispatchSave_(o, o.vendor_party_id, p, 'staff', user); return apiPoGet_({ id: p.id }, user); }
VENDOR_PORTAL_ACTIONS['po.promise'] = { p: 'purchase.purchase_order.create', fn: function (p, u) { return apiPoPromise_(p, u); } };
VENDOR_PORTAL_ACTIONS['po.dispatchNote'] = { p: 'purchase.purchase_order.create', fn: function (p, u) { return apiPoDispatchNote_(p, u); } };

/* ---------------------------------------------------------------- the invoice inbox */
VENDOR_PORTAL_ACTIONS['vinv.list'] = { p: 'purchase.vendor_invoice.take', fn: function (p, u) { return apiVinvList_(p, u); } };
VENDOR_PORTAL_ACTIONS['vinv.file'] = { p: 'purchase.vendor_invoice.take', fn: function (p, u) { return apiVinvFile_(p, u); } };
VENDOR_PORTAL_ACTIONS['vinv.decline'] = { p: 'purchase.vendor_invoice.take', fn: function (p, u) { return apiVinvDecline_(p, u); } };
/** The financial year's start and end around a date. */
function dtVinvYear_(d) { var y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return { a: new Date(y, 3, 1), b: new Date(y + 1, 2, 31, 23, 59, 59) }; }
/** portal.v.invoice {poId, invoiceNo, invoiceDate, taxable, tax, total, file, note}: waits in the inbox for Accounts; nothing is posted. */
function dtVpInvoice_(v, p, sys) {
  var o = p.poId ? dtVpOrder_(v, p.poId) : null, errs = [], no = String(p.invoiceNo || '').trim(), d = dtDateIn_(p.invoiceDate), total = dtNum_(p.total);
  if (o && ['approved', 'part_received', 'received', 'closed'].indexOf(o.status) < 0) throw new DtError('invalid', 'This order is ' + String(o.status).replace(/_/g, ' '));
  if (!no) errs.push({ field: 'invoiceNo', message: 'Your bill number' });
  if (!d || d === 'bad' || dtYmd_(d) > dtIstYmd_(dtAttNow_())) errs.push({ field: 'invoiceDate', message: 'The date on your bill' });
  if (!(total > 0)) errs.push({ field: 'total', message: 'The bill total' });
  if (!p.file || !p.file.dataUrl) errs.push({ field: 'file', message: 'Attach the bill (PDF or photo)' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var yr = dtVinvYear_(d), same = function (x) { return String(x || '').trim().toLowerCase() === no.toLowerCase(); };
  if (Store.find('purchase.vendor_invoice', function (x) { return x.vendor_party_id === v.party_id && x.status !== 'declined' && same(x.invoice_no) && new Date(x.invoice_date) >= yr.a && new Date(x.invoice_date) <= yr.b; }).length ||
      Store.find('purchase.supplier_bill', function (x) { return x.vendor_party_id === v.party_id && x.status !== 'cancelled' && same(x.vendor_bill_no) && new Date(x.vendor_bill_date) >= yr.a && new Date(x.vendor_bill_date) <= yr.b; }).length)
    throw new DtError('invalid', 'invalid', [{ field: 'invoiceNo', message: 'Bill ' + no + ' is already with us for this year' }]);
  var f = dtVpFile_(v, p.file, 'bill ' + no.replace(/[\\\/:*?"<>|]/g, '-'));
  try {
    Tx.run('vendor_invoice', sys, function (tx) {
      tx.insert('purchase.vendor_invoice', { vendor_party_id: v.party_id, purchase_order_id: o ? o.id : '', invoice_no: no, invoice_date: d, taxable_value: p.taxable === '' || p.taxable == null ? '' : dtNum_(p.taxable), tax_total: p.tax === '' || p.tax == null ? '' : dtNum_(p.tax),
        total_value: Ledger.r2(total), file_ref: f.fileId, file_name: f.name, note: String(p.note || '').slice(0, 500), status: 'waiting', uploaded_at: new Date() });
      dtUsersWith_(sys, 'purchase.vendor_invoice.take').filter(function (u) { return !dtBool_(u.is_protected); }).forEach(function (u) {
        dtNotify_(tx, u.id, dtParty_(v.party_id).name + ' sent bill ' + no + (o ? ' for ' + o.po_no : '') + ' (₹' + Ledger.r2(total).toLocaleString('en-IN') + ') through the vendor portal', 'supplier_bills'); });
    });
  } catch (e) { dtDocsTrash_([f]); throw e; }
  return dtVpHome_(v);
}
/** vinv.list: bills from vendors waiting for Accounts. */
function apiVinvList_(p, user) {
  var rows = Store.find('purchase.vendor_invoice', function (x) { return x.company_id === user.companyId && x.status === 'waiting'; }).sort(function (a, b) { return new Date(a.uploaded_at) - new Date(b.uploaded_at); });
  return { rows: rows.map(function (x) { var o = x.purchase_order_id ? Store.get('purchase.purchase_order', x.purchase_order_id) : null;
    return { id: x.id, version: x.version, vendor: dtParty_(x.vendor_party_id).name, vendorId: x.vendor_party_id, orderId: o ? o.id : '', orderNo: o ? o.po_no : '', invoiceNo: x.invoice_no, date: dtYmd_(x.invoice_date),
      taxable: x.taxable_value === '' ? null : dtNum_(x.taxable_value), tax: x.tax_total === '' ? null : dtNum_(x.tax_total), total: dtNum_(x.total_value), fileName: x.file_name || '', note: x.note || '', uploadedAt: x.uploaded_at }; }) };
}
function dtVinvRow_(user, id) { var x = Store.get('purchase.vendor_invoice', id); if (!x || x.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return x; }
/** vinv.file {id}: the vendor's file. */
function apiVinvFile_(p, user) {
  var x = dtVinvRow_(user, p.id), f = DriveApp.getFileById(x.file_ref), b = f.getBlob();
  return { name: x.file_name || f.getName(), dataUrl: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
}
/** vinv.decline {id, version, reason}: turned down; the vendor sees the reason. */
function apiVinvDecline_(p, user) {
  var x = dtVinvRow_(user, p.id); if (x.status !== 'waiting') throw new DtError('invalid', 'This bill is ' + dtWordOf_(x.status));
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why, for the vendor' }]);
  Tx.run('vendor_invoice_decline', user, function (tx) { tx.update('purchase.vendor_invoice', x.id, { status: 'declined', decline_reason: String(p.reason).trim().slice(0, 500), decided_by: user.id, decided_at: new Date() }, p.version); });
  return apiVinvList_({}, user);
}
/** pbills.create with vendorInvoiceId: the inbox row of this order's vendor, still waiting. */
function dtVinvFor_(user, p, o) {
  var x = dtVinvRow_(user, p.vendorInvoiceId);
  if (x.status !== 'waiting') throw new DtError('invalid', 'This bill from the vendor is already ' + dtWordOf_(x.status));
  if (x.vendor_party_id !== o.vendor_party_id) throw new DtError('invalid', 'This bill from the vendor is for another vendor');
  return x;
}
/** In the supplier bill's own save: the inbox row is taken. */
function dtVinvTaken_(tx, user, x, billId) {
  tx.update('purchase.vendor_invoice', x.id, { status: 'taken', supplier_bill_id: billId, decided_by: user.id, decided_at: new Date() }, x.version);
}

/* ---------------------------------------------------------------- registration through the company link */
/** The company of a registration token: {company_id}, or the link message. */
function dtPortalRegCompany_(token) {
  var h = token ? dtRecHash_(String(token)) : '', s = h ? Store.find('cfg.settings', function (x) { return x.key === 'vendor.register_link_hash' && x.value === h; })[0] : null;
  if (!s) throw new DtError('link', VP_LINK_MSG_);
  return { company_id: s.company_id };
}
/** portal.vr.home / portal.vr.register. */
function dtPortalRegister_(what, p, sys) {
  dtPortalRegCompany_(p.token);
  if (dtSetting_(sys, 'vendor.register_on', 'no') !== 'yes') throw new DtError('link', 'Registration is closed at present. Please contact the company.');
  if (what === 'home') return dtVrHome_(sys);
  if (what === 'register') return dtVrRegister_(p, sys);
  throw new DtError('not_found', 'Not found');
}
function dtVrHome_(sys) {
  var co = Store.get('mdm.company', sys.companyId) || {};
  return { company: co.legal_name || co.name || '', partyTypes: dtChoices_('mdm.party', 'party_type'), categories: dtChoices_('mdm.vendor', 'vendor_category'), msme: dtChoices_('mdm.party', 'msme_category'),
    businessKinds: Store.find('mdm.business_category', function (b) { return dtBool_(b.is_active); }).map(function (b) { return { id: b.id, name: b.name, group: b.group_name || b.category_group || '' }; }),
    states: Store.all('mdm.gst_state').filter(function (s) { return Number(s.code) < 90; }).map(function (s) { return { code: s.code, name: s.name }; }),
    countries: Store.all('mdm.country').map(function (c) { return { code: c.code, name: c.name, dial: c.dial_code }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }),
    documents: dtSetting_(sys, 'parties.require_documents', 'no') === 'yes' ? ['gst_certificate', 'no_gst_declaration', 'pan_card', 'cancelled_cheque'] : [] };
}
/** A new vendor at Applied through the usual party save (duplicates, documents, bank account), limited per hour. */
function dtVrRegister_(p, sys) {
  var cap = Number(dtSetting_(sys, 'vendor.register_per_hour', '10')) || 10, ck = 'vreg|' + sys.companyId + '|' + Utilities.formatDate(dtAttNow_(), 'Asia/Kolkata', 'yyyyMMddHH'), cache = CacheService.getScriptCache(), n = Number(cache.get(ck) || 0) + 1;
  cache.put(ck, String(n), 3700);   // review 6: every try counts, a duplicate too, so the link cannot be used to look parties up
  if (n > cap) throw new DtError('invalid', 'Too many registrations in the last hour: please try again later');
  var a = p.address || {}, cc = String(a.country_code || 'IN').toUpperCase(), points = [];
  if (String(p.mobile || '').trim()) points.push({ channel: 'mobile', country_code: cc, value: String(p.mobile).trim(), label: 'office', is_primary: true });
  if (String(p.email || '').trim()) points.push({ channel: 'email', country_code: cc, value: String(p.email).trim(), label: 'office', is_primary: true });
  var k = p.contact || {}, body = { name: String(p.name || '').trim(), legal_name: String(p.legal_name || '').trim(), party_type: p.party_type, business_category_id: p.business_category, gstin: String(p.gstin || '').toUpperCase().trim(),
    pan: String(p.pan || '').toUpperCase().trim(), msme_category: p.msme_category || 'none', udyam_no: p.udyam_no || '', isVendor: true, isCustomer: false,
    address: { country_code: cc, address_line1: a.address_line1, address_line2: a.address_line2 || '', city: a.city, state_code: cc === 'IN' ? a.state_code : '', region: cc === 'IN' ? '' : a.region || '', pin_code: a.pin_code },
    points: points, vendor: { vendor_category: p.vendor_category || 'goods_supplier', status: 'applied' }, documents: p.documents || [] };   // review 5: never active, not even for a moment
  if (String(k.name || '').trim()) body.contacts = [{ name: String(k.name).trim(), designation: k.designation || '', purpose: 'general', is_primary: true, mobile: k.mobile ? { country_code: cc, value: String(k.mobile) } : null, email: k.email ? { value: String(k.email) } : null }];
  var bk = p.bank || {};
  if (String(bk.account || '').trim()) body.banks = [{ holder_name: bk.holder || body.legal_name || body.name, account_no: String(bk.account).replace(/[\s-]/g, ''), account_no_confirm: String(bk.account).replace(/[\s-]/g, ''), ifsc: String(bk.ifsc || '').toUpperCase(), bank_name: bk.bank || '', is_primary: true }];
  var x = apiPartySave_(body, sys);
  if (x && x.duplicates) return { already: true, message: 'You are already registered with us: please contact our Purchase team.' };
  var pid = x.party ? x.party.id : x.id, v = dtVendorByParty_(pid);
  Tx.run('vendor_registered', sys, function (tx) {
    tx.update('mdm.vendor', v.id, { status: 'applied', status_reason: 'Registered online', status_changed_on: dtDay_() });
    dtUsersWith_(sys, 'mdm.vendor.review').filter(function (u) { return !dtBool_(u.is_protected); }).forEach(function (u) { dtNotify_(tx, u.id, body.name + ' registered as a vendor through the vendor portal: review it', 'vendors'); });
  });
  return { registered: true, message: 'Thank you. Your registration is with our Purchase team for review.' };
}
