/**
 * Drop 9.5: picking, packing, labels and scanning (module X1; design work/drop9/drop95-design.md).
 *
 * A pick list (purchase.pick_list, PCK series) is made from a purchase request the store gives material against (kind issue)
 * or a confirmed sales order (kind delivery). The quantities asked are planned over the store and the usable places inside
 * it with Stock.plan: batches earliest due first (the customer's least shelf life left for a delivery), then the places in
 * code order; stock already on other open lists is left for them. One line per place and batch, in walking order.
 *  - Picking: each line gets the quantity picked (0 = nothing there); another place of the same batch needs nothing, another
 *    batch a reason (refused under batch.fefo_strict without purchase.stock_lot.override); Take from another place adds a line.
 *    pick.scan (none / place / place_batch) says which labels must have been scanned on a picked line.
 *  - Done picking → picked; short lines are told to the store manager and to the person who asked.
 *  - Posting: Give from store (issues.create) or Deliver (deliveries.create) with pickListId; the goods go out exactly from
 *    the places and batches picked (Stock.move picks). The list becomes posted. pick.required makes the direct screens refuse
 *    goods out of a store with places inside it.
 *  - Packing (deliveries): sales.package(_line) after picking; pack.required makes a delivery need everything packed.
 * Scanning: scan.resolve turns a code into a place, batch, item or package (our QR codes DT:L:/B:/I:/P:<id>, a place code,
 * a batch number, an item code or barcode). Labels: labels.list / labels.data (right mdm.location.label).
 */
var PICK_ACTIONS = {
  'picks.list': { any: ['purchase.pick_list.view', 'purchase.pick_list.create', 'purchase.pick_list.edit'], fn: function (p, u) { return apiPickList_(p, u); } },
  'picks.start': { p: 'purchase.pick_list.create', fn: function (p, u) { return apiPickStart_(p, u); } },
  'picks.get': { any: ['purchase.pick_list.view', 'purchase.pick_list.create', 'purchase.pick_list.edit', 'purchase.purchase_request.issue', 'sales.delivery.create'], fn: function (p, u) { return apiPickGet_(p, u); } },
  'picks.places': { any: ['purchase.pick_list.create', 'purchase.pick_list.edit'], fn: function (p, u) { return apiPickPlaces_(p, u); } },
  'picks.save': { p: 'purchase.pick_list.edit', fn: function (p, u) { return apiPickSave_(p, u); } },
  'picks.done': { p: 'purchase.pick_list.edit', fn: function (p, u) { return apiPickDone_(p, u); } },
  'picks.pack': { any: ['sales.package.create', 'sales.package.edit'], fn: function (p, u) { return apiPickPack_(p, u); } },
  'picks.cancel': { any: ['purchase.pick_list.create', 'purchase.pick_list.edit'], fn: function (p, u) { return apiPickCancel_(p, u); } },
  'scan.resolve': { any: ['purchase.stock_balance.view', 'purchase.pick_list.edit', 'purchase.physical_count.edit', 'purchase.stock_transfer.create', 'purchase.goods_receipt.create', 'purchase.gate_entry.create', 'mdm.location.label', 'mdm.asset.view'], fn: function (p, u) { return apiScanResolve_(p, u); } },
  'labels.list': { any: ['mdm.location.label', 'mdm.asset.edit'], fn: function (p, u) { return apiLabelsList_(p, u); } },
  'labels.data': { any: ['mdm.location.label', 'mdm.asset.edit'], fn: function (p, u) { return apiLabelsData_(p, u); } }
};
var PICK_OPEN_ = ['open', 'picked'];
var PACK_KINDS_ = ['box', 'carton', 'bag', 'drum', 'pallet', 'crate', 'other'];

function dtPickLines_(id) { return Store.find('purchase.pick_list_line', function (l) { return l.pick_list_id === id; }).sort(function (a, b) { return dtNum_(a.line_no) - dtNum_(b.line_no); }); }
function dtPickSrc_(l) { return l.request_line_id || l.so_line_id; }
/** What a line takes (or holds while open): the quantity picked once decided, else the quantity to pick. */
function dtPickTakes_(l) { return l.status === 'pending' ? dtNum_(l.qty) : dtNum_(l.picked_qty); }
/** Base quantity of each source line already on open or picked pick lists: {lineId: qty}. */
function dtPickOnLists_(field, ids, exceptId) {
  var lists = {}, out = {};
  Store.find('purchase.pick_list', function (k) { return PICK_OPEN_.indexOf(k.status) >= 0 && k.id !== exceptId; }).forEach(function (k) { lists[k.id] = true; });
  Store.find('purchase.pick_list_line', function (l) { return lists[l.pick_list_id] && ids[l[field]]; }).forEach(function (l) { out[l[field]] = (out[l[field]] || 0) + dtPickTakes_(l); });
  return out;
}
/** Stock of an item that other open lists will take, per place and batch: {loc|lot: qty}. */
function dtPickHeld_(itemId, exceptId) {
  var lists = {}, out = {};
  Store.find('purchase.pick_list', function (k) { return PICK_OPEN_.indexOf(k.status) >= 0 && k.id !== exceptId; }).forEach(function (k) { lists[k.id] = true; });
  Store.find('purchase.pick_list_line', function (l) { return lists[l.pick_list_id] && l.item_id === itemId; }).forEach(function (l) { var k = l.location_id + '|' + (l.lot_id || ''); out[k] = (out[k] || 0) + dtPickTakes_(l); });
  return out;
}
/** The direct screens refuse goods out of a store with places inside it when pick.required covers them. which: issues | deliveries. */
function dtPickRequired_(user, which, locId) {
  var s = dtSetting_(user, 'pick.required', 'no');
  if (!(s === 'all' || s === which) || user.modules.X1 === false) return;
  if (!Stock._inside(locId).length) return;
  throw new DtError('invalid', 'Goods go out of this store through a pick list: make one on Pick lists');
}
/** The place's name below the store (the store itself when it is the store). */
function dtPickPlace_(storeId, locId) {
  var a = dtLocPath_(storeId).split(' › '), b = dtLocPath_(locId).split(' › ');
  return locId === storeId ? b[b.length - 1] : b.slice(a.length).join(' › ');
}

// ---------------------------------------------------------------- list and start
function apiPickList_(p, user) {
  dtX1_(user);
  var names = dtNames_(), out = { lists: [], issues: [], deliveries: [] }, cut = new Date(Date.now() - 30 * 864e5);
  Store.find('purchase.pick_list', function (k) { return k.company_id === user.companyId && (PICK_OPEN_.indexOf(k.status) >= 0 || new Date(k.updated_at || k.created_at) >= cut); }).forEach(function (k) {
    var src = k.kind === 'issue' ? Store.get('purchase.purchase_request', k.purchase_request_id) || {} : Store.get('sales.sales_order', k.sales_order_id) || {};
    var lines = dtPickLines_(k.id);
    out.lists.push({ id: k.id, no: k.pick_no, kind: k.kind, status: k.status, source: k.kind === 'issue' ? src.pr_no : src.so_no, who: k.kind === 'issue' ? names[src.requested_by] || '' : dtParty_(src.customer_party_id).name || '',
      lines: lines.length, done: lines.filter(function (l) { return l.status !== 'pending'; }).length, short: dtNum_(k.short_lines), at: k.created_at, by: names[k.created_by] || '' });
  });
  out.lists.sort(function (a, b) { return (PICK_OPEN_.indexOf(a.status) < 0) - (PICK_OPEN_.indexOf(b.status) < 0) || new Date(b.at) - new Date(a.at); });
  if (user.can('purchase.pick_list.create')) {
    var issues = apiIssuesPending_({}, user), ids = {};
    issues.forEach(function (r) { r.lines.forEach(function (l) { ids[l.lineId] = true; }); });
    var on = dtPickOnLists_('request_line_id', ids);
    out.issues = issues.map(function (r) {
      r.lines = r.lines.map(function (l) { l.onList = Ledger.r2(on[l.lineId] || 0); l.canPick = Ledger.r2(Math.max(0, Math.min(l.left - l.onList, l.available - l.onList))); return l; }).filter(function (l) { return l.canPick > 1e-9; });
      return r;
    }).filter(function (r) { return r.lines.length; });
    var dels = apiDeliveriesPending_({}, user), sids = {};
    dels.forEach(function (o) { o.lines.forEach(function (l) { sids[l.soLineId] = true; }); });
    var son = dtPickOnLists_('so_line_id', sids);
    out.deliveries = dels.map(function (o) {
      o.lines = o.lines.map(function (l) { l.onList = Ledger.r2((son[l.soLineId] || 0) / (l.factor || 1)); l.canPick = Ledger.r2(Math.max(0, Math.min(l.left, l.canSend) - l.onList)); return l; }).filter(function (l) { return l.canPick > 1e-9; });
      return o;
    }).filter(function (o) { return o.lines.length; });
  }
  out.settings = { scan: dtSetting_(user, 'pick.scan', 'none'), required: dtSetting_(user, 'pick.required', 'no'), packRequired: dtSetting_(user, 'pack.required', 'no') === 'yes' };
  return out;
}

/** p: {kind: issue, requestId | kind: delivery, orderId; lines: [{lineId, qty}] in the source's unit (all that can be picked when left out)} */
function apiPickStart_(p, user) {
  dtX1_(user);
  var kind = p.kind === 'delivery' ? 'delivery' : 'issue', avail = apiPickList_({}, user), src, store, minLife = 0, items = dtItemsById_(), want = [];
  if (kind === 'issue') {
    src = Store.get('purchase.purchase_request', p.requestId); if (!src) throw new DtError('not_found', 'Not found');
    var r = avail.issues.filter(function (x) { return x.id === src.id; })[0];
    if (!r) throw new DtError('invalid', 'Nothing of ' + src.pr_no + ' can be picked now');
    store = dtMainStore_(user);
    r.lines.forEach(function (l) { want.push({ lineId: l.lineId, itemId: l.itemId, can: l.canPick, f: 1 }); });
  } else {
    src = Store.get('sales.sales_order', p.orderId); if (!src) throw new DtError('not_found', 'Not found');
    var o = avail.deliveries.filter(function (x) { return x.id === src.id; })[0];
    if (!o) throw new DtError('invalid', 'Nothing of ' + src.so_no + ' can be picked now');
    store = o.loc; minLife = o.minLife || 0;
    o.lines.forEach(function (l) { want.push({ lineId: l.soLineId, itemId: l.itemId, can: l.canPick, f: l.factor || 1 }); });
  }
  var given = {}; dtList_(p.lines, 'lines').forEach(function (x) { if (x.lineId) given[x.lineId] = dtNum_(x.qty); });
  var errs = [];
  want = want.map(function (w) {
    var q = p.lines ? (given[w.lineId] || 0) : w.can;
    if (q > w.can + 1e-9) errs.push({ field: 'line_' + w.lineId, message: (items[w.itemId] || {}).name + ': at most ' + w.can + ' can be picked now' });
    w.base = q * w.f; return w;
  }).filter(function (w) { return w.base > 1e-9; });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (!want.length) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: 'Enter what to pick' }]);
  // plan per item over the store and its insides, leaving what other open lists take
  var order = {}; Stock.tree(store).forEach(function (id, i) { order[id] = i; });
  var rows = [], short = [], tx0 = {}, byItem = {};
  want.forEach(function (w) { (byItem[w.itemId] = byItem[w.itemId] || []).push(w); });
  Object.keys(byItem).forEach(function (itemId) {
    var ws = byItem[itemId], need = ws.reduce(function (s, w) { return s + w.base; }, 0), held = dtPickHeld_(itemId), heldTot = 0;
    Object.keys(held).forEach(function (k) { heldTot += held[k]; });
    var pl = Stock.plan(tx0, itemId, store, need + heldTot, { minLifePct: minLife }), parts = [];
    pl.parts.forEach(function (x) { var k = x.loc + '|' + (x.lot || ''), h = Math.min(held[k] || 0, x.q); held[k] = (held[k] || 0) - h; if (x.q - h > 1e-9) parts.push({ loc: x.loc, lot: x.lot || '', q: x.q - h }); });
    ws.forEach(function (w) {
      var left = w.base;
      while (left > 1e-9 && parts.length) {
        var x = parts[0], t = Math.min(x.q, left);
        rows.push({ w: w, loc: x.loc, lot: x.lot, q: t }); x.q -= t; left -= t;
        if (x.q <= 1e-9) parts.shift();
      }
      if (left > 1e-9) short.push({ item: (items[itemId] || {}).name, qty: Ledger.r2(left / w.f) });
    });
  });
  if (!rows.length) throw new DtError('invalid', 'None of these goods can be picked now: other pick lists take them or they may not be used');
  rows.sort(function (a, b) { return (order[a.loc] || 0) - (order[b.loc] || 0) || String((items[a.w.itemId] || {}).name).localeCompare(String((items[b.w.itemId] || {}).name)); });
  var res = {};
  Tx.run('pick_start', user, function (tx) {
    var date = dtDay_(), sl = Store.get('mdm.location', store) || {};
    var k = tx.insert('purchase.pick_list', { pick_no: Numbers.next(tx, user, 'pick_list', date), kind: kind, purchase_request_id: kind === 'issue' ? src.id : '', sales_order_id: kind === 'delivery' ? src.id : '',
      location_id: store, status: 'open', short_lines: 0, branch_id: sl.branch_id || user.branchId });
    rows.forEach(function (x, i) {
      tx.insert('purchase.pick_list_line', { pick_list_id: k.id, line_no: i + 1, request_line_id: kind === 'issue' ? x.w.lineId : '', so_line_id: kind === 'delivery' ? x.w.lineId : '', item_id: x.w.itemId,
        plan_location_id: x.loc, plan_lot_id: x.lot, location_id: x.loc, lot_id: x.lot, qty: dtR4_(x.q), status: 'pending', added: false, branch_id: k.branch_id });
    });
    tx.log('purchase.pick_list', k.id, 'pick', 'Pick list ' + k.pick_no + ' for ' + (kind === 'issue' ? src.pr_no : src.so_no) + ': ' + rows.length + ' line' + (rows.length > 1 ? 's' : ''));
    res.id = k.id; res.no = k.pick_no;
  });
  return { id: res.id, no: res.no, short: short };
}

// ---------------------------------------------------------------- one list
function apiPickGet_(p, user) {
  dtX1_(user);
  var k = Store.get('purchase.pick_list', p.id); if (!k) throw new DtError('not_found', 'Not found');
  var names = dtNames_(), items = dtItemsById_(), day = dtDay_();
  var src = k.kind === 'issue' ? Store.get('purchase.purchase_request', k.purchase_request_id) || {} : Store.get('sales.sales_order', k.sales_order_id) || {};
  var lots = function (id) { return id ? Store.get('purchase.stock_lot', id) : null; };
  var lines = dtPickLines_(k.id).map(function (l) {
    var it = items[l.item_id] || {}, lot = lots(l.lot_id), loc = Store.get('mdm.location', l.location_id) || {}, plot = lots(l.plan_lot_id);
    return { id: l.id, n: dtNum_(l.line_no), src: dtPickSrc_(l), itemId: it.id, item: it.name || '', code: it.code || '', barcode: it.barcode || '', uom: it.base_uom || '', batch: Stock.lotted(it),
      placeId: loc.id, place: dtPickPlace_(k.location_id, loc.id), placeCode: loc.code || '', lotId: l.lot_id || '', lot: lot ? lot.lot_no : '', expiry: lot && lot.expiry_date ? dtYmd_(lot.expiry_date) : '',
      planPlace: l.plan_location_id && l.plan_location_id !== l.location_id ? dtPickPlace_(k.location_id, l.plan_location_id) : '', planLot: l.plan_lot_id !== (l.lot_id || '') && plot ? plot.lot_no : '', planLotId: l.plan_lot_id || '',
      qty: dtNum_(l.qty), picked: l.picked_qty === '' || l.picked_qty == null ? null : dtNum_(l.picked_qty), status: l.status, scannedPlace: dtBool_(l.scanned_place), scannedBatch: dtBool_(l.scanned_batch),
      reason: l.pick_reason || '', added: dtBool_(l.added), note: l.note || '', by: names[l.picked_by] || '' };
  });
  var pk = Store.find('sales.package', function (x) { return x.pick_list_id === k.id; }).sort(function (a, b) { return dtNum_(a.package_no) - dtNum_(b.package_no); });
  var packages = pk.map(function (x) {
    return { id: x.id, no: dtNum_(x.package_no), kind: x.kind, gross: x.gross_kg === '' ? '' : dtNum_(x.gross_kg), net: x.net_kg === '' ? '' : dtNum_(x.net_kg), l: x.length_cm === '' ? '' : dtNum_(x.length_cm), w: x.width_cm === '' ? '' : dtNum_(x.width_cm), h: x.height_cm === '' ? '' : dtNum_(x.height_cm), note: x.note || '',
      lines: Store.find('sales.package_line', function (y) { return y.package_id === x.id; }).map(function (y) { var it = items[y.item_id] || {}, lot = lots(y.lot_id); return { pickLineId: y.pick_list_line_id, item: it.name || '', uom: it.base_uom || '', lot: lot ? lot.lot_no : '', expiry: lot && lot.expiry_date ? dtYmd_(lot.expiry_date) : '', qty: dtNum_(y.qty) }; }) };
  });
  var d = k.delivery_id ? Store.get('sales.delivery', k.delivery_id) : null, posting = k.kind === 'issue' ? 'purchase.purchase_request.issue' : 'sales.delivery.create';
  var cust = k.kind === 'delivery' ? dtParty_(src.customer_party_id) : null;
  return { id: k.id, no: k.pick_no, kind: k.kind, status: k.status, sourceId: src.id || '', source: k.kind === 'issue' ? src.pr_no : src.so_no, who: k.kind === 'issue' ? names[src.requested_by] || '' : (cust || {}).name || '',
    store: dtLocPath_(k.location_id), storeId: k.location_id, by: names[k.created_by] || '', at: k.created_at, pickedBy: names[k.picked_by] || '', pickedAt: k.picked_at || '', postedAt: k.posted_at || '',
    delivery: d ? d.delivery_no : '', short: dtNum_(k.short_lines), cancelReason: k.cancel_reason || '', note: k.note || '', lines: lines, packages: packages, day: dtYmd_(day),
    settings: { scan: dtSetting_(user, 'pick.scan', 'none'), packRequired: dtSetting_(user, 'pack.required', 'no') === 'yes' },
    can: { pick: k.status === 'open' && user.can('purchase.pick_list.edit'), pack: k.kind === 'delivery' && k.status === 'picked' && (user.can('sales.package.create') || user.can('sales.package.edit')),
      post: k.status === 'picked' && user.can(posting), cancel: PICK_OPEN_.indexOf(k.status) >= 0 && (user.can('purchase.pick_list.create') || user.can('purchase.pick_list.edit')), label: user.can('mdm.location.label') } };
}

/** Places and batches holding an item in the list's store, for picking from another place. p: {id, itemId} */
function apiPickPlaces_(p, user) {
  var k = Store.get('purchase.pick_list', p.id); if (!k) throw new DtError('not_found', 'Not found');
  var it = Store.get('mdm.item', p.itemId); if (!it) throw new DtError('not_found', 'Not found');
  var day = dtDay_(), minLife = k.kind === 'delivery' ? dtMinLife_((Store.get('sales.sales_order', k.sales_order_id) || {}).customer_party_id) : 0;
  var places = [k.location_id].concat(Stock._inside(k.location_id)), rank = {}, cmp = Stock._cmp(it), held = dtPickHeld_(it.id, k.id), mine = {};
  places.forEach(function (id, i) { rank[id] = i; });
  dtPickLines_(k.id).forEach(function (l) { if (l.item_id === it.id) { var key = l.location_id + '|' + (l.lot_id || ''); mine[key] = (mine[key] || 0) + dtPickTakes_(l); } });
  var rows = Stock._bals({}, it.id, places).filter(function (b) { return b.on_hand > 1e-9 && Stock.lotUsable(b.lot_id, day); }).map(function (b) {
    var lot = b.lot_id ? Store.get('purchase.stock_lot', b.lot_id) : null, loc = Store.get('mdm.location', b.location_id) || {}, key = b.location_id + '|' + (b.lot_id || '');
    return { loc: b.location_id, place: dtPickPlace_(k.location_id, b.location_id), code: loc.code || '', lot_id: b.lot_id || '', lot: lot, no: lot ? lot.lot_no : '', expiry: lot && lot.expiry_date ? dtYmd_(lot.expiry_date) : '',
      qty: Ledger.r2(b.on_hand), free: Ledger.r2(Math.max(0, b.on_hand - (held[key] || 0) - (mine[key] || 0))), short: !!(minLife && lot && Stock.lotLife(lot, it, day) < minLife) };
  }).sort(function (a, b) { return cmp(a, b) || rank[a.loc] - rank[b.loc]; }).map(function (r) { delete r.lot; return r; });
  return { item: it.name, uom: it.base_uom || '', batch: Stock.lotted(it), minLife: minLife, rows: rows };
}

/** Check a place and batch a picker took goods from. Returns the location row. */
function dtPickCheckFrom_(user, k, it, locId, lotId, planLot, reason, label) {
  var loc = Store.get('mdm.location', locId), day = dtDay_();
  if (!loc || [k.location_id].concat(Stock._inside(k.location_id)).indexOf(loc.id) < 0) throw new DtError('invalid', 'invalid', [{ field: 'place', message: label + ': pick a place inside ' + dtLocPath_(k.location_id) }]);
  if (lotId) {
    var lot = Store.get('purchase.stock_lot', lotId);
    if (!lot || lot.item_id !== it.id) throw new DtError('invalid', 'invalid', [{ field: 'lot', message: label + ': not a batch of this item' }]);
    if (!Stock.lotUsable(lotId, day)) throw new DtError('invalid', 'invalid', [{ field: 'lot', message: label + ': batch ' + lot.lot_no + ' may not be used' }]);
    if (k.kind === 'delivery') {
      var ml = dtMinLife_((Store.get('sales.sales_order', k.sales_order_id) || {}).customer_party_id);
      if (ml && Stock.lotLife(lot, it, day) < ml) throw new DtError('invalid', 'invalid', [{ field: 'lot', message: label + ': batch ' + lot.lot_no + ' has less than ' + ml + ' % of its shelf life left for this customer' }]);
    }
  } else if (Stock.lotted(it) && planLot) throw new DtError('invalid', 'invalid', [{ field: 'lot', message: label + ': name the batch taken' }]);
  if ((lotId || '') !== (planLot || '')) {
    if (dtSetting_(user, 'batch.fefo_strict', 'no') === 'yes' && !user.can('purchase.stock_lot.override')) throw new DtError('invalid', 'invalid', [{ field: 'lot', message: label + ': batches go out earliest due first; only the store manager may take another' }]);
    if (!String(reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'pick_reason', message: label + ': say why you are taking another batch' }]);
  }
  return loc;
}

/**
 * Save picking. p: {id, lines: [{id, picked (null = not yet), location_id, lot_id, scanned_place, scanned_batch, reason, note}],
 * add: [{from: lineId, location_id, lot_id, qty, scanned_place, scanned_batch, reason}]}
 */
function apiPickSave_(p, user) {
  dtX1_(user);
  var k = Store.get('purchase.pick_list', p.id); if (!k) throw new DtError('not_found', 'Not found');
  if (k.status !== 'open') throw new DtError('invalid', 'This pick list is ' + dtWordOf_(k.status));
  var lines = dtPickLines_(k.id), byId = {}, items = dtItemsById_(), errs = [], upd = [], ins = [];
  lines.forEach(function (l) { byId[l.id] = l; });
  // the target per source line: what the planned lines asked
  var target = {}, after = {};
  lines.forEach(function (l) { var s = dtPickSrc_(l); if (!dtBool_(l.added)) target[s] = (target[s] || 0) + dtNum_(l.qty); after[l.id] = { src: s, takes: dtPickTakes_(l), item: l.item_id, loc: l.location_id, lot: l.lot_id || '' }; });
  var touched = {};
  dtList_(p.lines, 'lines').forEach(function (x) {
    var l = byId[x.id]; if (!l) return;
    var it = items[l.item_id] || {}, label = it.name + ' (' + dtPickPlace_(k.location_id, x.location_id || l.location_id) + ')';
    var loc = x.location_id || l.location_id, lot = x.lot_id != null ? String(x.lot_id || '') : (l.lot_id || '');
    if (loc !== l.location_id || lot !== (l.lot_id || '')) dtPickCheckFrom_(user, k, it, loc, lot, l.plan_lot_id || '', x.reason, label);
    var picked = x.picked === '' || x.picked == null ? null : Number(x.picked);
    if (picked != null && (!(picked >= 0) || picked > dtNum_(l.qty) + 1e-9)) { errs.push({ field: 'line_' + l.id, message: label + ': picked must be between 0 and ' + dtNum_(l.qty) }); return; }
    var ch = { location_id: loc, lot_id: lot, picked_qty: picked == null ? '' : picked, status: picked == null ? 'pending' : picked >= dtNum_(l.qty) - 1e-9 ? 'picked' : 'short',
      scanned_place: !!x.scanned_place, scanned_batch: !!x.scanned_batch, pick_reason: lot !== (l.plan_lot_id || '') ? String(x.reason || l.pick_reason || '').trim() : '', note: x.note != null ? String(x.note) : l.note || '' };
    if (picked != null) { ch.picked_by = user.id; ch.picked_at = new Date(); } else { ch.picked_by = ''; ch.picked_at = ''; }
    after[l.id] = { src: dtPickSrc_(l), takes: picked == null ? dtNum_(l.qty) : picked, item: l.item_id, loc: loc, lot: lot };
    if (picked != null || loc !== l.location_id || lot !== (l.lot_id || '')) touched[l.item_id + '|' + loc + '|' + lot] = true;
    upd.push({ l: l, ch: ch });
  });
  dtList_(p.add, 'add').forEach(function (x, i) {
    var f = byId[x.from]; if (!f) return;
    var it = items[f.item_id] || {}, q = Number(x.qty), label = it.name;
    if (!(q > 0)) { errs.push({ field: 'add' + i, message: label + ': enter how much you took' }); return; }
    var loc = dtPickCheckFrom_(user, k, it, x.location_id, x.lot_id || '', f.plan_lot_id || '', x.reason, label);
    ins.push({ f: f, it: it, loc: loc, lot: x.lot_id || '', q: q, x: x });
    after['new' + i] = { src: dtPickSrc_(f), takes: q, item: f.item_id, loc: loc.id, lot: x.lot_id || '' };
    touched[f.item_id + '|' + loc.id + '|' + (x.lot_id || '')] = true;
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  // no source line takes more than was asked; no place and batch gives more than it holds
  var took = {}, at = {};
  Object.keys(after).forEach(function (id) { var a = after[id], key = a.item + '|' + a.loc + '|' + a.lot; took[a.src] = (took[a.src] || 0) + a.takes; if (touched[key]) at[key] = (at[key] || 0) + a.takes; });
  Object.keys(took).forEach(function (s) { if (took[s] > (target[s] || 0) + 1e-6) errs.push({ field: 'lines', message: 'More picked than asked: ' + Ledger.r2(took[s]) + ' for ' + Ledger.r2(target[s] || 0) }); });
  Object.keys(at).forEach(function (key) {
    var a = key.split('|'), held = dtPickHeld_(a[0], k.id)[a[1] + '|' + a[2]] || 0;
    var have = Store.find('purchase.stock_balance', function (b) { return b.item_id === a[0] && b.location_id === a[1] && (b.lot_id || '') === a[2]; }).reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0);
    if (at[key] > have - held + 1e-6) { var lt = a[2] ? Store.get('purchase.stock_lot', a[2]) : null; errs.push({ field: 'lines', message: (items[a[0]] || {}).name + (lt ? ' batch ' + lt.lot_no : '') + ': only ' + Ledger.r2(Math.max(0, have - held)) + ' in ' + dtPickPlace_(k.location_id, a[1]) }); }
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('pick_save', user, function (tx) {
    upd.forEach(function (u) { tx.update('purchase.pick_list_line', u.l.id, u.ch); });
    var n = lines.length;
    ins.forEach(function (a) {
      n += 1;
      tx.insert('purchase.pick_list_line', { pick_list_id: k.id, line_no: n, request_line_id: a.f.request_line_id || '', so_line_id: a.f.so_line_id || '', item_id: a.it.id, plan_location_id: '', plan_lot_id: '',
        location_id: a.loc.id, lot_id: a.lot, qty: a.q, picked_qty: a.q, status: 'picked', scanned_place: !!a.x.scanned_place, scanned_batch: !!a.x.scanned_batch, picked_by: user.id, picked_at: new Date(),
        pick_reason: a.lot !== (a.f.plan_lot_id || '') ? String(a.x.reason || '').trim() : '', added: true, branch_id: k.branch_id });
    });
  });
  return apiPickGet_({ id: k.id }, user);
}

/** Done picking: every line decided; short lines are told. */
function apiPickDone_(p, user) {
  dtX1_(user);
  var k = Store.get('purchase.pick_list', p.id); if (!k) throw new DtError('not_found', 'Not found');
  if (k.status !== 'open') throw new DtError('invalid', 'This pick list is ' + dtWordOf_(k.status));
  var lines = dtPickLines_(k.id), items = dtItemsById_(), scan = dtSetting_(user, 'pick.scan', 'none');
  var left = lines.filter(function (l) { return l.status === 'pending'; }).length;
  if (left) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: left + ' line' + (left > 1 ? 's are' : ' is') + ' not picked yet: enter what you took (0 for nothing)' }]);
  var errs = [];
  lines.forEach(function (l) {
    if (!(dtNum_(l.picked_qty) > 0) || scan === 'none') return;
    var it = items[l.item_id] || {};
    if (!dtBool_(l.scanned_place)) errs.push({ field: 'line_' + l.id, message: it.name + ': scan the label of ' + dtPickPlace_(k.location_id, l.location_id) });
    else if (scan === 'place_batch' && l.lot_id && !dtBool_(l.scanned_batch)) errs.push({ field: 'line_' + l.id, message: it.name + ': scan the label of the batch' });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (!lines.some(function (l) { return dtNum_(l.picked_qty) > 0; })) throw new DtError('invalid', 'Nothing was picked: cancel the pick list instead');
  // short per source line: asked less taken
  var target = {}, took = {}, item = {};
  lines.forEach(function (l) { var s = dtPickSrc_(l); item[s] = l.item_id; if (!dtBool_(l.added)) target[s] = (target[s] || 0) + dtNum_(l.qty); took[s] = (took[s] || 0) + dtNum_(l.picked_qty); });
  var shortTxt = Object.keys(target).filter(function (s) { return target[s] - (took[s] || 0) > 1e-6; }).map(function (s) { var it = items[item[s]] || {}; return it.name + ' ' + Ledger.r2(target[s] - (took[s] || 0)) + ' ' + (it.base_uom || ''); });
  Tx.run('pick_done', user, function (tx) {
    tx.update('purchase.pick_list', k.id, { status: 'picked', picked_by: user.id, picked_at: new Date(), short_lines: shortTxt.length });
    tx.log('purchase.pick_list', k.id, 'pick', 'Picked ' + k.pick_no + (shortTxt.length ? '; short: ' + shortTxt.join(', ') : ''));
    if (shortTxt.length) {
      var src = k.kind === 'issue' ? Store.get('purchase.purchase_request', k.purchase_request_id) || {} : Store.get('sales.sales_order', k.sales_order_id) || {};
      var msg = k.pick_no + ' (' + (k.kind === 'issue' ? src.pr_no : src.so_no) + ') was picked short: ' + shortTxt.join(', '), sent = {};
      dtUsersInRole_('STORE_MGR').concat([{ id: k.kind === 'issue' ? src.requested_by : src.created_by }]).forEach(function (u) { if (u.id && u.id !== user.id && !sent[u.id]) { sent[u.id] = true; dtNotify_(tx, u.id, msg, 'picks|purchase.pick_list|' + k.id); } });
    }
  });
  return apiPickGet_({ id: k.id }, user);
}

/** Packages of a picked delivery list. p: {id, packages: [{id?, kind, gross_kg, net_kg, length_cm, width_cm, height_cm, note, lines: [{pickLineId, qty}]}]} */
function apiPickPack_(p, user) {
  dtX1_(user);
  var k = Store.get('purchase.pick_list', p.id); if (!k) throw new DtError('not_found', 'Not found');
  if (k.kind !== 'delivery') throw new DtError('invalid', 'Only goods for a delivery are packed');
  if (k.status !== 'picked') throw new DtError('invalid', k.status === 'open' ? 'Finish picking first' : 'This pick list is ' + dtWordOf_(k.status));
  var lines = {}; dtPickLines_(k.id).forEach(function (l) { lines[l.id] = l; });
  var old = Store.find('sales.package', function (x) { return x.pick_list_id === k.id; }), oldById = {};
  old.forEach(function (x) { oldById[x.id] = x; });
  var errs = [], put = {}, pks = [];
  (p.packages || []).forEach(function (x, i) {
    var kind = PACK_KINDS_.indexOf(x.kind) >= 0 ? x.kind : '';
    if (!kind) { errs.push({ field: 'pk_kind' + i, message: 'Package ' + (i + 1) + ': pick its kind' }); return; }
    var num = {}; ['gross_kg', 'net_kg', 'length_cm', 'width_cm', 'height_cm'].forEach(function (f) { var v = x[f]; if (v === '' || v == null) num[f] = ''; else if (!(Number(v) >= 0)) errs.push({ field: 'pk_' + f + i, message: 'Package ' + (i + 1) + ': enter a number' }); else num[f] = Number(v); });
    if (num.net_kg !== '' && num.gross_kg !== '' && num.net_kg > num.gross_kg + 1e-9) errs.push({ field: 'pk_net_kg' + i, message: 'Package ' + (i + 1) + ': the net weight is more than the gross' });
    var ls = (x.lines || []).filter(function (y) { return Number(y.qty) > 0; }).map(function (y) {
      var l = lines[y.pickLineId]; if (!l) { errs.push({ field: 'pk' + i, message: 'Package ' + (i + 1) + ': not a line of this pick list' }); return null; }
      put[l.id] = (put[l.id] || 0) + Number(y.qty); return { l: l, q: Number(y.qty) };
    }).filter(Boolean);
    pks.push({ id: x.id && oldById[x.id] ? x.id : '', kind: kind, num: num, note: String(x.note || ''), lines: ls });
  });
  Object.keys(put).forEach(function (id) { var l = lines[id], it = Store.get('mdm.item', l.item_id) || {}; if (put[id] > dtNum_(l.picked_qty) + 1e-6) errs.push({ field: 'packages', message: it.name + ': ' + Ledger.r2(put[id]) + ' packed, ' + dtNum_(l.picked_qty) + ' picked' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('pick_pack', user, function (tx) {
    var keep = {};
    pks.forEach(function (x, i) {
      var row = Object.assign({ pick_list_id: k.id, package_no: i + 1, kind: x.kind, note: x.note, branch_id: k.branch_id }, x.num), id = x.id;
      if (id) { keep[id] = true; tx.update('sales.package', id, row); Store.find('sales.package_line', function (y) { return y.package_id === id; }).forEach(function (y) { tx.update('sales.package_line', y.id, { deleted_at: new Date() }); }); }
      else id = tx.insert('sales.package', row).id;
      x.lines.forEach(function (y) { tx.insert('sales.package_line', { package_id: id, pick_list_line_id: y.l.id, item_id: y.l.item_id, lot_id: y.l.lot_id || '', qty: y.q, branch_id: k.branch_id }); });
    });
    old.forEach(function (x) {
      if (keep[x.id]) return;
      tx.update('sales.package', x.id, { deleted_at: new Date() });
      Store.find('sales.package_line', function (y) { return y.package_id === x.id; }).forEach(function (y) { tx.update('sales.package_line', y.id, { deleted_at: new Date() }); });
    });
    tx.log('purchase.pick_list', k.id, 'pack', k.pick_no + ': ' + pks.length + ' package' + (pks.length === 1 ? '' : 's'));
  });
  return apiPickGet_({ id: k.id }, user);
}

function apiPickCancel_(p, user) {
  dtX1_(user);
  var k = Store.get('purchase.pick_list', p.id); if (!k) throw new DtError('not_found', 'Not found');
  if (PICK_OPEN_.indexOf(k.status) < 0) throw new DtError('invalid', 'This pick list is ' + dtWordOf_(k.status));
  var why = String(p.reason || '').trim(); if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why the pick list is cancelled' }]);
  Tx.run('pick_cancel', user, function (tx) {
    tx.update('purchase.pick_list', k.id, { status: 'cancelled', cancel_reason: why });
    Store.find('sales.package', function (x) { return x.pick_list_id === k.id; }).forEach(function (x) {
      tx.update('sales.package', x.id, { deleted_at: new Date() });
      Store.find('sales.package_line', function (y) { return y.package_id === x.id; }).forEach(function (y) { tx.update('sales.package_line', y.id, { deleted_at: new Date() }); });
    });
    tx.log('purchase.pick_list', k.id, 'cancel', 'Cancelled ' + k.pick_no + ': ' + why);
  });
  return apiPickGet_({ id: k.id }, user);
}

// ---------------------------------------------------------------- posting from a pick list
/**
 * What a picked list gives out, for issues.create / deliveries.create. kind: issue | delivery; sourceId: the request or order.
 * Returns {list, qty: {sourceLineId: base qty}, picks: {sourceLineId: [{loc, lot_id, qty, reason}]}}.
 */
function dtPickForPost_(user, id, kind, sourceId) {
  var k = Store.get('purchase.pick_list', id); if (!k) throw new DtError('not_found', 'Not found');
  if (k.kind !== kind || (kind === 'issue' ? k.purchase_request_id : k.sales_order_id) !== sourceId) throw new DtError('invalid', 'This pick list is for another ' + (kind === 'issue' ? 'request' : 'order'));
  if (k.status !== 'picked') throw new DtError('invalid', k.status === 'open' ? 'This pick list is still being picked' : 'This pick list is ' + dtWordOf_(k.status));
  var qty = {}, picks = {}, lines = dtPickLines_(k.id);
  lines.forEach(function (l) {
    var q = dtNum_(l.picked_qty); if (!(q > 0)) return;
    var s = dtPickSrc_(l); qty[s] = (qty[s] || 0) + q;
    (picks[s] = picks[s] || []).push({ loc: l.location_id, lot_id: l.lot_id || '', qty: q, reason: l.pick_reason || '' });
  });
  if (kind === 'delivery' && dtSetting_(user, 'pack.required', 'no') === 'yes') {
    var packed = {};
    Store.find('sales.package', function (x) { return x.pick_list_id === k.id; }).forEach(function (x) { Store.find('sales.package_line', function (y) { return y.package_id === x.id; }).forEach(function (y) { packed[y.pick_list_line_id] = (packed[y.pick_list_line_id] || 0) + dtNum_(y.qty); }); });
    var not = lines.filter(function (l) { return dtNum_(l.picked_qty) - (packed[l.id] || 0) > 1e-6; });
    if (not.length) throw new DtError('invalid', 'invalid', [{ field: 'packages', message: 'Pack everything picked first: ' + not.map(function (l) { return (Store.get('mdm.item', l.item_id) || {}).name; }).join(', ') }]);
  }
  return { list: k, qty: qty, picks: picks };
}
/** The list is posted: it keeps the delivery, and its packages too. */
function dtPickPosted_(tx, user, pk, deliveryId) {
  var k = pk.list;
  tx.update('purchase.pick_list', k.id, { status: 'posted', posted_by: user.id, posted_at: new Date(), delivery_id: deliveryId || '' });
  if (deliveryId) Store.find('sales.package', function (x) { return x.pick_list_id === k.id; }).forEach(function (x) { tx.update('sales.package', x.id, { delivery_id: deliveryId }); });
  tx.log('purchase.pick_list', k.id, 'post', 'Posted ' + k.pick_no);
}
/** Picked lists waiting to be posted for a request or order: [{id, no}]. */
function dtPickReady_(kind, sourceId) {
  return Store.find('purchase.pick_list', function (k) { return k.kind === kind && k.status === 'picked' && (kind === 'issue' ? k.purchase_request_id : k.sales_order_id) === sourceId; }).map(function (k) { return { id: k.id, no: k.pick_no }; });
}

// ---------------------------------------------------------------- scanning
/** What a scanned or typed code is. p: {code} → {matches: [{kind: place | batch | item | package, id, …}]} */
function apiScanResolve_(p, user) {
  var code = String(p.code || '').trim(), out = [];
  if (!code) return { matches: [] };
  var place = function (l) { return { kind: 'place', id: l.id, name: dtLocPath_(l.id), code: l.code || '' }; };
  var batch = function (b) { var it = Store.get('mdm.item', b.item_id) || {}; return { kind: 'batch', id: b.id, no: b.lot_no, itemId: it.id || '', item: it.name || '', expiry: b.expiry_date ? dtYmd_(b.expiry_date) : '' }; };
  var item = function (i) { return { kind: 'item', id: i.id, name: i.name, code: i.code || '', uom: i.base_uom || '' }; };
  var asset = function (a) { return { kind: 'asset', id: a.id, no: a.asset_no, name: a.name }; };
  // Drop 19.79: a purchase order still to be received, by its number (the vendor's challan) or DT:O:<id>, for the gate and receiving
  var seesPo = user.can('purchase.gate_entry.create') || user.can('purchase.goods_receipt.create') || user.can('purchase.purchase_order.view');
  var order = function (o) { return { kind: 'order', id: o.id, no: o.po_no, vendor: o.vendor_party_id ? dtParty_(o.vendor_party_id).name : '' }; };
  var poOpen = function (o) { return !!o && o.company_id === user.companyId && ['approved', 'part_received'].indexOf(o.status) >= 0; };
  var mo = /^DT:O:([0-9a-fA-F-]{8,})$/.exec(code);
  if (mo) { var po = seesPo ? Store.get('purchase.purchase_order', mo[1]) : null; return { matches: poOpen(po) ? [order(po)] : [] }; }
  var m = /^DT:([LBIPA]):([0-9a-fA-F-]{8,})$/.exec(code);
  if (m) {
    var row = Store.get({ L: 'mdm.location', B: 'purchase.stock_lot', I: 'mdm.item', P: 'sales.package', A: 'mdm.asset' }[m[1]], m[2]);
    if (row && m[1] === 'A' && !user.can('mdm.asset.view')) row = null;
    if (row && (m[1] !== 'L' && m[1] !== 'A' || row.company_id === user.companyId)) {
      if (m[1] === 'L') out.push(place(row)); else if (m[1] === 'A') out.push(asset(row)); else if (m[1] === 'B') out.push(batch(row)); else if (m[1] === 'I') out.push(item(row));
      else { var k = Store.get('purchase.pick_list', row.pick_list_id) || {}; out.push({ kind: 'package', id: row.id, no: dtNum_(row.package_no), pickListId: k.id || '', pickNo: k.pick_no || '' }); }
    }
    return { matches: out };
  }
  var up = code.toUpperCase();
  Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtLocActive_(l) && l.code && String(l.code).toUpperCase() === up; }).forEach(function (l) { out.push(place(l)); });
  Store.find('purchase.stock_lot', function (b) { return String(b.lot_no || '').toUpperCase() === up; }).forEach(function (b) { out.push(batch(b)); });
  Store.find('mdm.item', function (i) { return i.company_id === user.companyId && ((i.code && String(i.code).toUpperCase() === up) || dtItemBarcodes_(i).indexOf(code) >= 0); }).forEach(function (i) { out.push(item(i)); });   // Drop 19.14: any barcode of the item
  if (seesPo) Store.find('purchase.purchase_order', function (o) { return poOpen(o) && String(o.po_no || '').toUpperCase() === up; }).forEach(function (o) { out.push(order(o)); });
  if (user.can('mdm.asset.view')) Store.find('mdm.asset', function (a) { return a.company_id === user.companyId && a.status === 'in_use' && String(a.asset_no).toUpperCase() === up; }).forEach(function (a) { out.push(asset(a)); });
  return { matches: out };
}

// ---------------------------------------------------------------- labels
/** What labels can be printed of a kind. p: {kind: place | batch | item | package, q, pickListId} */
/** Asset tags need only the right to change assets (module X2); the rest need the label right (module X1). */
function dtLabelGate_(p, user) { if (p.kind === 'asset') { if (!user.can('mdm.asset.edit')) throw new DtError('no_access', 'msg.no_access'); return; } if (!user.can('mdm.location.label')) throw new DtError('no_access', 'msg.no_access'); dtX1_(user); }
function apiLabelsList_(p, user) {
  dtLabelGate_(p, user);
  var kind = p.kind || 'place', q = String(p.q || '').trim().toLowerCase(), hit = function (s) { return !q || String(s || '').toLowerCase().indexOf(q) >= 0; }, rows = [];
  if (kind === 'place') {
    var order = {}, n = 0;
    Store.find('mdm.location', function (l) { return l.company_id === user.companyId && !l.parent_id; }).forEach(function (r) { Stock.tree(r.id).forEach(function (id) { if (order[id] == null) order[id] = n++; }); });
    rows = Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtLocActive_(l) && LOC_KINDS_.indexOf(l.location_type) >= 0; })
      .map(function (l) { return { id: l.id, name: dtLocPath_(l.id), code: l.code || '', type: l.location_type, o: order[l.id] || 0 }; }).filter(function (r) { return hit(r.name) || hit(r.code); }).sort(function (a, b) { return a.o - b.o; });
  } else if (kind === 'batch') {
    var st = dtLotStock_(), items = dtItemsById_(), day = dtDay_();
    rows = Store.find('purchase.stock_lot', function (b) { return (st[b.id] && st[b.id].qty > 1e-9) || (q && String(b.lot_no || '').toLowerCase() === q); }).map(function (b) {
      var it = items[b.item_id] || {}, o = dtLotOut_(b, it, day); return { id: b.id, no: o.no, item: o.item, code: o.code, expiry: o.expiry, qty: Ledger.r2((st[b.id] || {}).qty || 0), uom: o.uom };
    }).filter(function (r) { return hit(r.no) || hit(r.item) || hit(r.code); }).sort(function (a, b) { return a.item.localeCompare(b.item) || String(a.no).localeCompare(String(b.no)); });
  } else if (kind === 'item') {
    rows = Store.find('mdm.item', function (i) { return i.company_id === user.companyId && dtBool_(i.is_stocked) && i.status !== 'inactive'; }).map(function (i) { return { id: i.id, name: i.name, code: i.code || '', barcode: i.barcode || '', uom: i.base_uom || '' }; })
      .filter(function (r) { return hit(r.name) || hit(r.code) || hit(r.barcode); }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  } else if (kind === 'asset') {
    rows = Store.find('mdm.asset', function (a) { return a.company_id === user.companyId && a.status === 'in_use'; }).map(function (a) { return { id: a.id, name: a.name, code: a.asset_no, place: a.place || '' }; }).filter(function (r) { return hit(r.name) || hit(r.code) || hit(r.place); }).sort(function (a, b) { return a.code < b.code ? -1 : 1; });
  } else if (kind === 'package') {
    var lists = {};
    Store.find('purchase.pick_list', function (k) { return k.company_id === user.companyId && k.kind === 'delivery' && k.status !== 'cancelled' && (!p.pickListId || k.id === p.pickListId); }).forEach(function (k) { lists[k.id] = k; });
    rows = Store.find('sales.package', function (x) { return lists[x.pick_list_id]; }).map(function (x) { var k = lists[x.pick_list_id]; return { id: x.id, name: k.pick_no + ' · ' + dtNum_(x.package_no), kind: x.kind, k: k.pick_no, n: dtNum_(x.package_no) }; })
      .filter(function (r) { return hit(r.name); }).sort(function (a, b) { return a.k.localeCompare(b.k) || a.n - b.n; });
  }
  return { kind: kind, rows: rows.slice(0, 500) };
}
/** The labels to print. p: {kind, ids, withQty} → {labels: [{code, title, lines: [], text}]} */
function apiLabelsData_(p, user) {
  dtLabelGate_(p, user);
  var kind = p.kind || 'place', out = [], day = dtDay_(), lotSt = kind === 'batch' ? dtLotStock_() : {};
  dtList_(p.ids, 'ids').slice(0, 500).forEach(function (id) {
    if (kind === 'place') {
      var l = Store.get('mdm.location', id); if (!l || l.company_id !== user.companyId) return;
      out.push({ code: 'DT:L:' + l.id, title: l.code || l.name, text: l.code || '', lines: [dtLocPath_(l.id), l.storage_class ? dtCap_(dtWords_(l.storage_class)) : ''].filter(Boolean) });
    } else if (kind === 'batch') {
      var b = Store.get('purchase.stock_lot', id); if (!b) return;
      var it = Store.get('mdm.item', b.item_id) || {}, st = lotSt[b.id] || {};
      out.push({ code: 'DT:B:' + b.id, title: it.name || '', text: b.lot_no, lines: ['Batch ' + b.lot_no, b.mfg_date ? 'Made ' + dtYmd_(b.mfg_date) : '', b.expiry_date ? 'Expiry ' + dtYmd_(b.expiry_date) : '', p.withQty ? Ledger.r2(st.qty || 0) + ' ' + (it.base_uom || '') : ''].filter(Boolean) });
    } else if (kind === 'item') {
      var i = Store.get('mdm.item', id); if (!i || i.company_id !== user.companyId) return;
      out.push({ code: 'DT:I:' + i.id, title: i.name, text: i.code || '', lines: [i.code || '', i.barcode || '', i.base_uom || ''].filter(Boolean) });
    } else if (kind === 'asset') {
      var fa = Store.get('mdm.asset', id); if (!fa || fa.company_id !== user.companyId) return;
      out.push({ code: 'DT:A:' + fa.id, title: fa.name, text: fa.asset_no, lines: [dtCoName_(dtCompanyNow_()), fa.serial_no || ''].filter(Boolean) });
    } else if (kind === 'package') {
      var x = Store.get('sales.package', id); if (!x) return;
      var k = Store.get('purchase.pick_list', x.pick_list_id) || {}, o = Store.get('sales.sales_order', k.sales_order_id) || {}, d = k.delivery_id ? Store.get('sales.delivery', k.delivery_id) : null;
      var all = Store.find('sales.package', function (y) { return y.pick_list_id === k.id; }).length;
      out.push({ code: 'DT:P:' + x.id, title: dtParty_(o.customer_party_id).name || '', text: (d ? d.delivery_no : k.pick_no) + ' · ' + dtNum_(x.package_no), lines: [o.so_no || '', 'Package ' + dtNum_(x.package_no) + ' of ' + all + ' · ' + dtCap_(dtWords_(x.kind)) + (x.gross_kg !== '' && x.gross_kg != null ? ' · ' + dtNum_(x.gross_kg) + ' kg' : '')].filter(Boolean) });
    }
  });
  return { kind: kind, labels: out, day: dtYmd_(day) };
}
/** Words with a capital first letter, for a printed label. */
function dtCap_(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
