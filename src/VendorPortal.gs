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
function dtVpPoOut_(v, o) { return { id: o.id, no: o.po_no }; }

/* ---------------------------------------------------------------- sealed quotes (one rule, every view) */
/** The RFQ is open for reading: its reply-by day has passed (the day itself still takes replies). */
function dtRfqOpen_(rfq) { return !rfq || !rfq.reply_by || dtIstYmd_(dtAttNow_()) > dtYmd_(rfq.reply_by); }
/** A quote's figures are hidden from this person: on an RFQ not yet open, unless they entered it, or quotes are not sealed and they may see early. */
function dtQuoteSealed_(user, q) {
  if (!q || !q.rfq_id) return false;
  if (dtRfqOpen_(Store.get('purchase.rfq', q.rfq_id))) return false;
  if (user && q.created_by === user.id) return false;
  if (dtSetting_(user, 'rfq.sealed', 'yes') === 'yes') return true;
  return !(user && user.can && user.can('purchase.rfq.see_sealed'));
}
/** What a sealed quote shows: who, that it is in, and when; no figures. */
function dtSealedOut_(q) {
  return { id: q.id, vendor: dtParty_(q.vendor_party_id).name, vendorId: q.vendor_party_id, status: q.status, sealed: true, submittedAt: q.submitted_at || q.created_at || '', source: q.source || 'staff',
    lines: [], landed: 0, value: 0, freight: 0, score: null, lowest: false };
}
var SEALED_LOG_KEYS_ = ['rate', 'discount_pct', 'fx_price', 'freight', 'taxable_value', 'landed_value', 'fx_rate', 'net_rate'];
/** An edit-log row with the figures of a sealed quote replaced by ***; any other row as it is. */
function dtLogMask_(user, a) {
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
