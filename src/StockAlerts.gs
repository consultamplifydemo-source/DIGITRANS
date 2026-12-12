/**
 * Drop 7.2: stock alerts. Two levels per item:
 *  - the reorder level (mdm.item.reorder_level): a warning that it is time to ask for more;
 *  - the critical reorder level (mdm.item.safety_stock, used only when mdm.item.is_critical is on): the purchase cannot wait;
 *    its notice and the home-screen banner blink until read / until the stock is back above it.
 * Nothing is bought automatically: an alert only tells the store, Purchase (and, when critical, production and the GM).
 * A person in the department that needs the item raises the request (Ask to buy), and Purchase orders against it.
 *
 * Stock.move calls dtStockWatch_ for the items it moved; a notice goes out only when the usable stock crosses a level
 * (from above to at-or-below), once per level per save. Usable stock = stock in the company's own stores, not in
 * quarantine, transit, with a job worker or at a customer's site.
 */
var STOCK_ALERT_ACTIONS = {
  'stock.alerts': { fn: function (p, u) { return apiStockAlerts_(p, u); }, any: ['purchase.purchase_request.issue', 'purchase.purchase_order.create'] }
};
var UNUSABLE_LOC_ = ['quarantine', 'transit', 'job_worker', 'customer_site', 'customer_owned', 'warranty_returns', 'wip'];

function dtUsableLoc_(locId) { var l = Store.get('mdm.location', locId); return !!l && Stock.usable(l); }   // Drop 9.1: also not a quarantine or rejection area

/** Usable stock of an item before this save and now (inside the save). */
function dtUsableQty_(tx, itemId) {
  var before = 0, after = 0, seen = {};
  Store.find('purchase.stock_balance', function (b) { return b.item_id === itemId; }).forEach(function (b) {
    if (!dtUsableLoc_(b.location_id) || !Stock.lotUsable(b.lot_id)) return;
    var key = itemId + '|' + b.location_id + '|' + (b.lot_id || ''), t = tx && tx._bal && tx._bal[key];
    seen[key] = true;
    before += t ? t.orig : dtNum_(b.on_hand); after += t ? t.on_hand : dtNum_(b.on_hand);
  });
  Object.keys((tx && tx._bal) || {}).forEach(function (key) {
    var t = tx._bal[key];
    if (seen[key] || t.item_id !== itemId || !dtUsableLoc_(t.location_id) || !Stock.lotUsable(t.lot_id)) return;
    before += t.orig || 0; after += t.on_hand;
  });
  return { before: before, after: after };
}

function dtStockLevels_(it, pct) {
  var reorder = dtNum_(it.reorder_level);
  // Drop 9.1: an early warning at stock.early_warning_pct of the reorder level (e.g. 110 %), and the most to keep
  return { reorder: reorder, critical: dtBool_(it.is_critical) && dtNum_(it.safety_stock) > 0 ? dtNum_(it.safety_stock) : 0,
    warn: reorder > 0 && dtNum_(pct) > 100 ? Ledger.r2(reorder * dtNum_(pct) / 100) : 0, max: dtNum_(it.max_stock) };
}
function dtWarnPct_(user) { return dtNum_(Config.setting(user ? user.companyId : '', 'stock.early_warning_pct', '0')); }
/** Drop 9.1: a suggested quantity never takes the stock above the most to keep (0 when it already would). */
function dtCapToMax_(it, suggest, qty, open) {
  var mx = dtNum_(it.max_stock);
  return mx > 0 ? Math.max(0, Math.min(suggest, Ledger.r2(mx - qty - (open || 0)))) : suggest;
}

/** What is already on order (not yet accepted) and asked for (not yet ordered), per item. */
function dtOpenSupply_() {
  var onOrder = {}, onReq = {};
  Store.find('purchase.purchase_order', function (o) { return ['draft', 'awaiting_approval', 'approved', 'part_received'].indexOf(o.status) >= 0; }).forEach(function (o) {
    dtPoLines_(o.id).forEach(function (l) { onOrder[l.item_id] = (onOrder[l.item_id] || 0) + Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty)) * dtLineF_(l); });
  });
  Store.find('purchase.purchase_request', function (r) { return ['draft', 'awaiting_approval', 'approved', 'acknowledged', 'deferred', 'part_done'].indexOf(r.status) >= 0; }).forEach(function (r) {
    dtReqLines_(r.id).forEach(function (l) { if (l.item_id) onReq[l.item_id] = (onReq[l.item_id] || 0) + dtToBuy_(l); });
  });
  return { onOrder: onOrder, onReq: onReq };
}

/** Who hears about it: the store and Purchase; when critical, also production supervisors and the General Manager. */
function dtStockAlertPeople_(user, critical) {
  var by = {};
  dtUsersWith_(user, 'purchase.purchase_request.issue').concat(dtUsersWith_(user, 'purchase.purchase_order.create'))
    .concat(critical ? dtUsersInRole_('PROD_SUP').concat(dtUsersInRole_('GM')) : []).forEach(function (u) { by[u.id] = u; });
  return Object.keys(by).map(function (k) { return by[k]; });
}

/** Called by Stock.move: tell people when an item's usable stock crosses its reorder or critical level. */
function dtStockWatch_(tx, user, itemIds) {
  if (!itemIds || !itemIds.length) return;
  if (dtPartsAllOff_(dtPartsOff_(user.companyId), ['stores', 'onhand'])) return;   // Drop 22: a company with neither stores nor on-hand stock is not told
  tx._alerted = tx._alerted || {};
  itemIds.forEach(function (id) {
    var it = Store.get('mdm.item', id); if (!it) return;
    var lv = dtStockLevels_(it, dtWarnPct_(user)); if (!lv.reorder && !lv.critical) return;
    var q = dtUsableQty_(tx, id), eps = 1e-9;
    var level = lv.critical && q.before > lv.critical + eps && q.after <= lv.critical + eps ? 'critical'
      : lv.reorder && q.before > lv.reorder + eps && q.after <= lv.reorder + eps && !(lv.critical && q.after <= lv.critical + eps) ? 'reorder'
      : lv.warn && q.before > lv.warn + eps && q.after <= lv.warn + eps && q.after > lv.reorder + eps ? 'warning' : '';
    if (!level || tx._alerted[id + '|' + level]) return;
    tx._alerted[id + '|' + level] = true;
    var sup = tx._supply || (tx._supply = dtOpenSupply_()), open = (sup.onOrder[id] || 0) + (sup.onReq[id] || 0), uom = it.base_uom || '', now = Ledger.r2(q.after);
    var body = level === 'critical'
      ? 'CRITICAL: ' + it.name + ' is down to ' + now + ' ' + uom + ', at or below its critical reorder level of ' + lv.critical + '. The purchase cannot wait: the department that needs it should ask to buy now.'
      : level === 'warning' ? 'Nearing the reorder level: ' + it.name + ' is down to ' + now + ' ' + uom + ' (reorder level ' + lv.reorder + '). Plan the next purchase.'
      : 'Reorder level: ' + it.name + ' is down to ' + now + ' ' + uom + ' (reorder level ' + lv.reorder + '). Ask to buy if it is needed.';
    body += open ? ' Already on order or asked for: ' + Ledger.r2(open) + ' ' + uom + '.' : ' Nothing is on order or asked for.';
    dtStockAlertPeople_(user, level === 'critical').forEach(function (u) {
      tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: u.id, channel: 'in_app', template: 'stock_' + level, body: body, link: 'stock_alerts|mdm.item|' + id, delivery_status: 'sent', sent_at: new Date() });
    });
    tx.log('mdm.item', id, 'update', (level === 'critical' ? 'Critical reorder level reached: ' : level === 'warning' ? 'Nearing the reorder level: ' : 'Reorder level reached: ') + now + ' ' + uom);
  });
}

/** Drop 9.1, called by Stock.move for goods coming in: tell the store and Purchase once the usable stock goes above the most to keep. */
function dtStockOverWatch_(tx, user, itemIds) {
  if (!itemIds || !itemIds.length) return;
  if (dtPartsAllOff_(dtPartsOff_(user.companyId), ['stores', 'onhand'])) return;   // Drop 22
  tx._alerted = tx._alerted || {};
  itemIds.forEach(function (id) {
    var it = Store.get('mdm.item', id); if (!it || !(dtNum_(it.max_stock) > 0)) return;
    var mx = dtNum_(it.max_stock), q = dtUsableQty_(tx, id), eps = 1e-9;
    if (!(q.before <= mx + eps && q.after > mx + eps) || tx._alerted[id + '|over']) return;
    tx._alerted[id + '|over'] = true;
    var body = 'Over-stock: ' + it.name + ' is now ' + Ledger.r2(q.after) + ' ' + (it.base_uom || '') + ', above the most to keep (' + mx + '). Hold back further orders.';
    dtStockAlertPeople_(user, false).forEach(function (u) {
      tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: u.id, channel: 'in_app', template: 'stock_over', body: body, link: 'stock_alerts|mdm.item|' + id, delivery_status: 'sent', sent_at: new Date() });
    });
    tx.log('mdm.item', id, 'update', 'Above the most to keep: ' + Ledger.r2(q.after) + ' ' + (it.base_uom || ''));
  });
}

/** Everything at or below a level now: [{id, name, uom, qty, reorder, critical, level, onOrder, onReq, suggest}]. */
function dtStockAlertList_(user) {
  var items = Store.find('mdm.item', function (i) { return dtBool_(i.is_stocked) && i.status !== 'inactive' && (dtNum_(i.reorder_level) > 0 || dtNum_(i.max_stock) > 0 || (dtBool_(i.is_critical) && dtNum_(i.safety_stock) > 0)); });
  if (!items.length) return [];
  var pct = dtWarnPct_(user);
  var qty = {};
  Store.find('purchase.stock_balance', function (b) { return dtUsableLoc_(b.location_id); }).forEach(function (b) { qty[b.item_id] = (qty[b.item_id] || 0) + dtNum_(b.on_hand); });
  var sup = null, out = [];
  items.forEach(function (it) {
    var lv = dtStockLevels_(it, pct), q = Ledger.r2(qty[it.id] || 0);
    var level = lv.critical && q <= lv.critical + 1e-9 ? 'critical' : lv.reorder && q <= lv.reorder + 1e-9 ? 'reorder'
      : lv.warn && q <= lv.warn + 1e-9 ? 'warning' : lv.max && q > lv.max + 1e-9 ? 'over' : '';
    if (!level) return;
    sup = sup || dtOpenSupply_();
    var onOrder = Ledger.r2(sup.onOrder[it.id] || 0), onReq = Ledger.r2(sup.onReq[it.id] || 0);
    var suggest = level === 'over' ? 0 : dtCapToMax_(it, dtNum_(it.reorder_qty) || Math.max(1, Ledger.r2((lv.reorder || lv.critical) * 2 - q - onOrder - onReq)), q, onOrder + onReq);
    out.push({ id: it.id, name: it.name, code: it.code || '', uom: it.base_uom || '', qty: q, reorder: lv.reorder, critical: lv.critical, warn: lv.warn, max: lv.max, level: level, onOrder: onOrder, onReq: onReq, suggest: suggest });
  });
  var rank = { critical: 0, reorder: 1, warning: 2, over: 3 };
  return out.sort(function (a, b) { return (rank[a.level] - rank[b.level]) || a.name.localeCompare(b.name); });
}
function dtStockAlertCounts_(user) {
  if (!(user.can('purchase.purchase_request.issue') || user.can('purchase.purchase_order.create'))) return null;   // the people who get the notices
  var l = dtStockAlertList_(user);
  return { critical: l.filter(function (x) { return x.level === 'critical'; }).length, reorder: l.filter(function (x) { return x.level === 'reorder'; }).length };
}
function apiStockAlerts_(p, user) {
  return { rows: dtStockAlertList_(user), canAsk: user.can('purchase.purchase_request.create') };
}
