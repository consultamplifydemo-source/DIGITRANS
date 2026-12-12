/**
 * Drop 9.1: warehouse locations and moving stock (module X1). From the CKS Ingredients WMS: areas and zones with their
 * storage conditions and capacity, put-away into bins, transfers between zones, and stock adjustments with an approval limit.
 *
 * Places (mdm.location) form a tree: warehouse › area › rack › bin (a store is a stand-alone store). Stock is kept per
 * place in the stock ledger; goods taken out of a place come from the place itself, then from the usable places inside it
 * (Stock.tree / Stock._inside in Ledger.gs), so a store whose stock was put away into bins still gives material, delivers
 * and reserves as one store. Quarantine and rejection areas are never drawn from.
 *
 *  - Locations: `locations.list/save/stock`. Occupancy = stock in the place and its insides in the capacity unit (items in
 *    another unit count through mdm.item_uom_conversion; the rest are listed as not counted).
 *  - Put away: stock sitting in a place that has bins inside it waits to be put away (`putaway.list`); `putaway.save` moves
 *    it into the bins at once (purchase.stock_transfer kind putaway, posted). Suggested bins: those already holding the item,
 *    then empty ones with room.
 *  - Move stock: `transfers.save` kind in_branch (between places of one branch, posted at once) or to_branch (out of the
 *    sending store into goods in transit for the receiving branch, status in_transit; the transfer number is the delivery
 *    challan). Different GSTINs make it a taxable supply: refused unless transfer.cross_gstin = allow (flagged). An e-way
 *    bill number is needed above transfer.eway_limit. `transfers.receive` by someone other than the sender counts the goods
 *    in; a shortage is written off (Dr stock written off / Cr stock) with a reason. `transfers.cancel` brings goods in
 *    transit back.
 *  - Adjustments: `adjust.save` (goods out: damaged, expired, lost…; goods in: found…). Worth more than
 *    stock.adjust_approval_above (0 = every one) it waits for approval in Approvals (type stock_adjustment, right
 *    purchase.inventory_adjustment.approve, never the person who asked); otherwise it posts at once. Posting: losses
 *    Dr stock written off (5220) / Cr stock; gains Dr stock / Cr stock found and gains (4930).
 * Every movement goes through Stock.move inside Tx.run; transfers within the company post no journal (the value stays in stock).
 */
var STORES_ACTIONS = {
  'locations.list': { p: 'mdm.location.view', fn: function (p, u) { return apiLocations_(p, u); } },
  'locations.save': { any: ['mdm.location.create', 'mdm.location.edit'], fn: function (p, u) { return apiLocationSave_(p, u); } },
  'locations.stock': { p: 'purchase.stock_balance.view', fn: function (p, u) { return apiLocationStock_(p, u); } },
  'putaway.list': { p: 'purchase.stock_transfer.create', fn: function (p, u) { return apiPutawayList_(p, u); } },
  'putaway.save': { p: 'purchase.stock_transfer.create', fn: function (p, u) { return apiPutawaySave_(p, u); } },
  'transfers.list': { any: ['purchase.stock_transfer.view', 'purchase.stock_transfer.create', 'purchase.stock_transfer.receive'], fn: function (p, u) { return apiTransfers_(p, u); } },
  'transfers.stockAt': { any: ['purchase.stock_transfer.create', 'purchase.inventory_adjustment.create'], fn: function (p, u) { return apiStockAt_(p, u); } },
  'transfers.save': { p: 'purchase.stock_transfer.create', fn: function (p, u) { return apiTransferSave_(p, u); } },
  'transfers.get': { any: ['purchase.stock_transfer.view', 'purchase.stock_transfer.create', 'purchase.stock_transfer.receive'], fn: function (p, u) { return apiTransferGet_(p, u); } },
  'transfers.receive': { p: 'purchase.stock_transfer.receive', fn: function (p, u) { return apiTransferReceive_(p, u); } },
  'transfers.cancel': { p: 'purchase.stock_transfer.create', fn: function (p, u) { return apiTransferCancel_(p, u); } },
  'adjust.list': { any: ['purchase.inventory_adjustment.view', 'purchase.inventory_adjustment.create', 'purchase.inventory_adjustment.approve'], fn: function (p, u) { return apiAdjustments_(p, u); } },
  'adjust.save': { p: 'purchase.inventory_adjustment.create', fn: function (p, u) { return apiAdjustSave_(p, u); } },
  'adjust.get': { any: ['purchase.inventory_adjustment.view', 'purchase.inventory_adjustment.create', 'purchase.inventory_adjustment.approve'], fn: function (p, u) { return apiAdjustGet_(p, u); } },
  'adjust.cancel': { any: ['purchase.inventory_adjustment.create', 'purchase.inventory_adjustment.approve'], fn: function (p, u) { return apiAdjustCancel_(p, u); } }
};
/** The kinds of place a person can make; the others (transit, job worker, customer site…) are made by the system. */
var LOC_KINDS_ = ['warehouse', 'store', 'area', 'rack', 'bin', 'shop_floor', 'showroom', 'quarantine', 'wip', 'van', 'project_site'];

function dtX1_(user) { if (user.modules && user.modules.X1 === false) throw new DtError('module_off', 'msg.module_off'); }
function dtLocActive_(l) { return !!l && !l.deleted_at && l.status !== 'inactive'; }
/** "Main store › Area A › Rack 3 › Bin 2" */
function dtLocPath_(id) {
  var names = [], seen = {}, l = Store.get('mdm.location', id);
  while (l && !seen[l.id]) { seen[l.id] = true; names.unshift(l.name); l = l.parent_id ? Store.get('mdm.location', l.parent_id) : null; }
  return names.join(' › ');
}
function dtBranchName_(id) { return (Store.get('mdm.branch', id) || {}).name || ''; }
/** Base-unit quantity of an item in a capacity unit, or null when the item has no way to it. */
function dtInCapUnit_(it, qty, capUom, convs) {
  if (!capUom) return null;
  if (it.base_uom === capUom) return qty;
  var f = convs[it.id + '|' + capUom];
  return f ? qty / f : null;
}
function dtConvs_() { var m = {}; Store.all('mdm.item_uom_conversion').forEach(function (c) { if (dtNum_(c.factor) > 0) m[c.item_id + '|' + c.uom_code] = dtNum_(c.factor); }); return m; }

// ---------------------------------------------------------------- locations
function apiLocations_(p, user) {
  dtX1_(user);
  var all = Store.find('mdm.location', function (l) { return l.company_id === user.companyId; });
  var items = dtItemsById_(), convs = dtConvs_(), bal = Store.find('purchase.stock_balance', function (b) { return dtNum_(b.on_hand) !== 0; });
  var byLoc = {}; bal.forEach(function (b) { (byLoc[b.location_id] = byLoc[b.location_id] || []).push(b); });
  var kids = {}; all.forEach(function (l) { if (l.parent_id) (kids[l.parent_id] = kids[l.parent_id] || []).push(l); });
  var order = function (a, b) { return String(a.code || a.name).localeCompare(String(b.code || b.name), undefined, { numeric: true }); };
  var out = [], seen = {};
  function row(l, depth) {
    if (seen[l.id]) return; seen[l.id] = true;
    var tree = Stock.tree(l.id), cap = dtNum_(l.capacity), used = 0, notCounted = {}, value = 0, here = {};
    tree.forEach(function (id) {
      (byLoc[id] || []).forEach(function (b) {
        var it = items[b.item_id] || {}, q = dtNum_(b.on_hand), c = dtInCapUnit_(it, q, l.capacity_uom, convs);
        value += dtNum_(b.value);
        if (id === l.id) here[b.item_id] = true;
        if (c === null) notCounted[b.item_id] = true; else used += c;
      });
    });
    out.push({ id: l.id, version: l.version, name: l.name, code: l.code || '', kind: l.location_type, parentId: l.parent_id || '', branchId: l.branch_id || '', branch: dtBranchName_(l.branch_id),
      holdsStock: Stock.holds(l), usable: Stock.usable(l), system: LOC_KINDS_.indexOf(l.location_type) < 0, storageClass: l.storage_class || '',
      tempMin: l.temp_min_c === '' || l.temp_min_c == null ? '' : dtNum_(l.temp_min_c), tempMax: l.temp_max_c === '' || l.temp_max_c == null ? '' : dtNum_(l.temp_max_c),
      rhMin: l.rh_min_pct === '' || l.rh_min_pct == null ? '' : dtNum_(l.rh_min_pct), rhMax: l.rh_max_pct === '' || l.rh_max_pct == null ? '' : dtNum_(l.rh_max_pct),
      capacity: cap || '', capacityUom: l.capacity_uom || '', status: l.status === 'inactive' ? 'inactive' : 'active', note: l.note || '', depth: depth,
      items: Object.keys(here).length, used: Ledger.r2(used), occupancy: cap > 0 ? Math.round(used / cap * 1000) / 10 : null, notCounted: Object.keys(notCounted).length, value: Ledger.r2(value),
      main: false });
    (kids[l.id] || []).slice().sort(order).forEach(function (k) { row(k, depth + 1); });
  }
  all.filter(function (l) { return !l.parent_id || !all.some(function (x) { return x.id === l.parent_id; }); }).sort(order).forEach(function (l) { row(l, 0); });
  var main = dtDefaultLoc_(user); out.forEach(function (x) { x.main = x.id === main; });
  return { places: out, canCreate: user.can('mdm.location.create'), canEdit: user.can('mdm.location.edit'), kinds: LOC_KINDS_, classes: dtChoices_('mdm.location', 'storage_class'),
    uoms: Store.all('mdm.uom').map(function (u) { return { code: u.code, name: u.name }; }),
    branches: Store.find('mdm.branch', function (b) { return b.company_id === user.companyId && !b.closed_on; }).map(function (b) { return { id: b.id, name: b.name }; }) };
}

function apiLocationSave_(p, user) {
  dtX1_(user);
  var old = p.id ? Store.get('mdm.location', p.id) : null, errs = [];
  if (p.id && !old) throw new DtError('not_found', 'Not found');
  if (old ? !user.can('mdm.location.edit') : !user.can('mdm.location.create')) throw new DtError('no_access', 'msg.no_access');
  var name = String(p.name || '').trim(), code = String(p.code || '').trim().toUpperCase(), kind = old && LOC_KINDS_.indexOf(old.location_type) < 0 ? old.location_type : p.kind;
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (LOC_KINDS_.indexOf(kind) < 0 && !(old && kind === old.location_type)) errs.push({ field: 'kind', message: 'msg.required' });
  var parent = p.parent_id ? Store.get('mdm.location', p.parent_id) : null;
  if (p.parent_id && !parent) errs.push({ field: 'parent_id', message: 'Not found' });
  if (parent && old && Stock.tree(old.id).indexOf(parent.id) >= 0) errs.push({ field: 'parent_id', message: 'A place cannot go inside itself or a place inside it' });
  if (parent && parent.location_type === 'bin') errs.push({ field: 'parent_id', message: 'A bin is the smallest place: nothing goes inside it' });
  if (parent && !dtLocActive_(parent)) errs.push({ field: 'parent_id', message: parent.name + ' is not in use' });
  if (kind === 'bin' && old && Store.find('mdm.location', function (l) { return l.parent_id === old.id && !l.deleted_at; }).length) errs.push({ field: 'kind', message: 'Places are inside it, so it cannot be a bin' });
  if (code && Store.find('mdm.location', function (l) { return l.company_id === user.companyId && !l.deleted_at && String(l.code || '').toUpperCase() === code && (!old || l.id !== old.id); }).length)
    errs.push({ field: 'code', message: 'Another place has the code ' + code });
  var num = function (k, lo, hi) {
    if (p[k] === '' || p[k] == null) return '';
    var x = Number(p[k]); if (isNaN(x) || (lo != null && x < lo) || (hi != null && x > hi)) { errs.push({ field: k, message: lo != null && hi != null ? 'Between ' + lo + ' and ' + hi : 'Enter a number' }); return ''; }
    return x;
  };
  var tmin = num('temp_min_c', -80, 80), tmax = num('temp_max_c', -80, 80), rmin = num('rh_min_pct', 0, 100), rmax = num('rh_max_pct', 0, 100), cap = num('capacity', 0, null);
  if (tmin !== '' && tmax !== '' && tmin > tmax) errs.push({ field: 'temp_max_c', message: 'The highest temperature is below the lowest' });
  if (rmin !== '' && rmax !== '' && rmin > rmax) errs.push({ field: 'rh_max_pct', message: 'The highest humidity is below the lowest' });
  if (cap !== '' && cap > 0 && !p.capacity_uom) errs.push({ field: 'capacity_uom', message: 'Pick the unit of the capacity' });
  if (p.capacity_uom && !Store.find('mdm.uom', function (u) { return u.code === p.capacity_uom; }).length) errs.push({ field: 'capacity_uom', message: 'Not found' });
  if (p.storage_class && dtChoices_('mdm.location', 'storage_class').indexOf(p.storage_class) < 0) errs.push({ field: 'storage_class', message: 'msg.required' });
  var branch = parent ? parent.branch_id : (p.branch_id || (old && old.branch_id) || user.branchId);
  if (!Store.get('mdm.branch', branch)) errs.push({ field: 'branch_id', message: 'msg.required' });
  var holds = p.holds_stock === undefined ? (old ? Stock.holds(old) : true) : !!p.holds_stock;
  var inactive = p.status === 'inactive';
  if (old) {
    var tree = Stock.tree(old.id), hereQty = 0, treeQty = 0;
    Store.find('purchase.stock_balance', function (b) { return tree.indexOf(b.location_id) >= 0 && dtNum_(b.on_hand) !== 0; }).forEach(function (b) { treeQty += Math.abs(dtNum_(b.on_hand)); if (b.location_id === old.id) hereQty += Math.abs(dtNum_(b.on_hand)); });
    if (inactive && old.status !== 'inactive' && treeQty) errs.push({ field: 'status', message: 'Stock is still in it or in the places inside it: move it first' });
    if (inactive && old.status !== 'inactive' && Store.find('mdm.location', function (l) { return l.parent_id === old.id && dtLocActive_(l); }).length) errs.push({ field: 'status', message: 'Places inside it are still in use: stop using them first' });
    if (!holds && Stock.holds(old) && hereQty) errs.push({ field: 'holds_stock', message: 'Stock is in it: move it first' });
    if (branch !== old.branch_id && treeQty) errs.push({ field: 'branch_id', message: 'Stock is in it: it cannot move to another branch' });
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: name, code: code, location_type: kind, parent_id: parent ? parent.id : '', branch_id: branch, holds_stock: holds, storage_class: p.storage_class || '',
    temp_min_c: tmin, temp_max_c: tmax, rh_min_pct: rmin, rh_max_pct: rmax, capacity: cap === '' ? '' : cap, capacity_uom: p.capacity_uom || '', status: inactive ? 'inactive' : 'active', note: String(p.note || '').trim() };
  var res = {};
  Tx.run(old ? 'location_edit' : 'location_create', user, function (tx) {
    if (old) { tx.update('mdm.location', old.id, row, p.version); res.id = old.id; }
    else res.id = tx.insert('mdm.location', Object.assign({ allow_negative: false }, row)).id;
    tx.log('mdm.location', res.id, old ? 'update' : 'insert', dtLocPath_(parent ? parent.id : '') + (parent ? ' › ' : '') + name);
  });
  var out = apiLocations_({}, user); out.saved = res.id; return out;
}

/** What is in a place and the places inside it. */
function apiLocationStock_(p, user) {
  dtX1_(user);
  var l = Store.get('mdm.location', p.id); if (!l) throw new DtError('not_found', 'Not found');
  var tree = Stock.tree(l.id), items = dtItemsById_();
  var rows = Store.find('purchase.stock_balance', function (b) { return tree.indexOf(b.location_id) >= 0 && dtNum_(b.on_hand) !== 0; }).map(function (b) {
    var it = items[b.item_id] || {};
    return { itemId: b.item_id, item: it.name || '', code: it.code || '', uom: it.base_uom || '', placeId: b.location_id, place: b.location_id === l.id ? l.name : dtLocPath_(b.location_id).split(' › ').slice(dtLocPath_(l.id).split(' › ').length).join(' › '),
      qty: dtNum_(b.on_hand), reserved: dtNum_(b.reserved), value: user.can('fin.journal_entry.view') || user.can('purchase.stock_ledger.view') ? Ledger.r2(dtNum_(b.value)) : null };
  }).sort(function (a, b) { return a.item.localeCompare(b.item) || a.place.localeCompare(b.place); });
  return { id: l.id, name: l.name, path: dtLocPath_(l.id), rows: rows };
}

// ---------------------------------------------------------------- put away
/** Places with bins inside them, and the stock sitting in the place itself (not yet in a bin). */
function apiPutawayList_(p, user) {
  dtX1_(user);
  var items = dtItemsById_(), convs = dtConvs_();
  var places = Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtLocActive_(l) && Stock.holds(l); }).filter(function (l) { return Stock._inside(l.id).length; });
  var bal = Store.find('purchase.stock_balance', function (b) { return dtNum_(b.on_hand) > 0; });
  var used = {}; bal.forEach(function (b) { used[b.location_id] = used[b.location_id] || { qty: {}, any: false }; used[b.location_id].any = true; used[b.location_id].qty[b.item_id] = (used[b.location_id].qty[b.item_id] || 0) + dtNum_(b.on_hand); });
  var out = [], smode = dtSetting_(user, 'storage.check', 'advise'), son = smode !== 'off' && typeof dtStorageOn_ === 'function' ? dtStorageOn_(user) : null, sbal = son ? dtBalByLoc_() : null;
  places.forEach(function (l) {
    // Drop 9.2: an item's batches waiting in the place count as one line (they go into the bins earliest due first)
    var wq = {}; bal.forEach(function (b) { if (b.location_id === l.id) wq[b.item_id] = (wq[b.item_id] || 0) + dtNum_(b.on_hand); });
    var waiting = Object.keys(wq).map(function (k) { return { item_id: k, on_hand: Ledger.r2(wq[k]) }; });
    if (!waiting.length) return;
    // the places goods are put into: the innermost ones (bins, or a rack or area with nothing inside it)
    var bins = Stock._inside(l.id).map(function (id) { return Store.get('mdm.location', id); }).filter(function (x) { return dtLocActive_(x) && Stock.holds(x) && !Store.find('mdm.location', function (k) { return k.parent_id === x.id && dtLocActive_(k) && Stock.holds(k); }).length; });
    out.push({ id: l.id, name: l.name, path: dtLocPath_(l.id), branch: dtBranchName_(l.branch_id),
      bins: bins.map(function (x) { return { id: x.id, name: dtLocPath_(x.id).split(' › ').slice(dtLocPath_(l.id).split(' › ').length).join(' › '), code: x.code || '', storageClass: x.storage_class || '' }; }),
      rows: waiting.map(function (b) {
        var it = items[b.item_id] || {};
        // Drop 9.5: suggested bins: those holding a batch of it that is waiting here, then those holding the item, then empty bins
        // that pass the storage check and have room, then the rest with room; bins the storage check finds wrong are left out
        var lotsHere = {}; bal.forEach(function (bb) { if (bb.location_id === l.id && bb.item_id === it.id && bb.lot_id) lotsHere[bb.lot_id] = true; });
        var sug = bins.map(function (x) {
          var has = (used[x.id] && used[x.id].qty[it.id]) || 0, cap = dtNum_(x.capacity), fill = 0;
          var same = Object.keys(lotsHere).length && bal.some(function (bb) { return bb.location_id === x.id && bb.item_id === it.id && lotsHere[bb.lot_id] && dtNum_(bb.on_hand) > 0; });
          var bad = son ? dtStorageProblems_(user, it, x, { on: son, items: items, bal: sbal }).length > 0 : false;
          if (cap > 0) Stock.tree(x.id).forEach(function (id) { bal.forEach(function (bb) { if (bb.location_id === id) { var c = dtInCapUnit_(items[bb.item_id] || {}, dtNum_(bb.on_hand), x.capacity_uom, convs); fill += c || 0; } }); });
          var room = cap > 0 ? Ledger.r2(cap - fill) : null, need = dtInCapUnit_(it, dtNum_(b.on_hand), x.capacity_uom, convs);
          var fits = room === null || need === null || room >= need - 1e-9;
          return { id: x.id, has: has, same: !!same, empty: !(used[x.id] && used[x.id].any), room: room, fits: fits, rank: !fits || bad ? 9 : same ? 0 : has ? 1 : !(used[x.id] && used[x.id].any) ? 2 : 3 };
        }).filter(function (x) { return x.rank < 9; }).sort(function (a, c) { return a.rank - c.rank; }).slice(0, 4);
        return { itemId: it.id, item: it.name || '', code: it.code || '', uom: it.base_uom || '', qty: dtNum_(b.on_hand), suggest: sug };
      }).sort(function (a, b) { return a.item.localeCompare(b.item); }) });
  });
  return { places: out };
}

/** p: {from_location_id, lines: [{item_id, to_location_id, qty}]} */
function apiPutawaySave_(p, user) {
  dtX1_(user);
  var from = Store.get('mdm.location', p.from_location_id); if (!from) throw new DtError('not_found', 'Not found');
  var inside = Stock._inside(from.id), items = dtItemsById_(), errs = [], want = {}, lines = [];
  dtList_(p.lines, 'lines').forEach(function (x, i) {
    var q = Number(x.qty); if (!x.item_id || !(q > 0)) return;
    var to = Store.get('mdm.location', x.to_location_id);
    if (!to || inside.indexOf(to.id) < 0 || !dtLocActive_(to) || !Stock.holds(to)) { errs.push({ field: 'line' + i, message: 'Pick a bin inside ' + from.name }); return; }
    want[x.item_id] = (want[x.item_id] || 0) + q;
    lines.push({ it: items[x.item_id], to: to, q: q });
  });
  if (!lines.length && !errs.length) errs.push({ field: 'lines', message: 'Enter how much goes into which bin' });
  Object.keys(want).forEach(function (id) {
    var have = Ledger.r2(Store.find('purchase.stock_balance', function (b) { return b.item_id === id && b.location_id === from.id; }).reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0));
    if (want[id] > have + 1e-9) errs.push({ field: 'lines', message: (items[id] || {}).name + ': only ' + have + ' waiting in ' + from.name });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var gate = typeof dtStorageGate_ === 'function' ? dtStorageGate_(user, lines.map(function (x) { return { it: x.it, loc: x.to, qty: x.q, from: from }; }), p) : { ok: true, rows: [] };   // Drop 9.3
  if (!gate.ok) return { storageCheck: gate.ask };
  var res = {};
  Tx.run('putaway', user, function (tx) {
    var date = dtDay_(), t = tx.insert('purchase.stock_transfer', { transfer_no: Numbers.next(tx, user, 'stock_transfer', date), transfer_date: date, kind: 'putaway', from_location_id: from.id, to_location_id: '',
      status: 'posted', total_value: 0, dispatched_by: user.id, dispatched_at: new Date(), branch_id: from.branch_id });
    var total = 0;
    lines.forEach(function (x, i) {
      var mv = dtMovePair_(tx, user, x.it.id, from.id, x.to.id, x.q, date, t.id, true);
      total += mv.value;
      tx.insert('purchase.stock_transfer_line', { stock_transfer_id: t.id, line_no: i + 1, item_id: x.it.id, from_location_id: from.id, to_location_id: x.to.id, qty: x.q, received_qty: x.q, short_qty: 0,
        unit_cost: mv.unit, value: mv.value, out_ledger_id: mv.out.id, in_ledger_id: mv.inn.id, branch_id: from.branch_id });
    });
    tx.update('purchase.stock_transfer', t.id, { total_value: Ledger.r2(total) });
    tx.log('purchase.stock_transfer', t.id, 'transfer', 'Put away from ' + from.name + ': ' + lines.length + ' line' + (lines.length > 1 ? 's' : ''));
    if (gate.rows.length) dtStorageRecord_(tx, user, gate, 'purchase.stock_transfer', t.id, t.transfer_no);
    res.no = t.transfer_no;
  });
  return { result: res, list: apiPutawayList_({}, user) };
}

/**
 * Goods out of one place and into another at the same cost. exact: only from the place itself (put-away), else also from its insides.
 * Drop 9.2: the goods keep their batches (Stock.follow). lots: [{lot_id, qty}] the batches to move; with exact and none named,
 * every batch held in the place counts (a held batch is put away too), earliest due first.
 */
function dtMovePair_(tx, user, itemId, fromId, toId, qty, date, transferId, exact, lots) {
  var it = Store.get('mdm.item', itemId);
  if (!lots && exact && Stock.lotted(it)) {
    var cmp = Stock._cmp(it), left = qty;
    lots = Stock._bals(tx, itemId, [fromId]).filter(function (b) { return b.on_hand > 1e-9; }).map(function (b) { return { lot_id: b.lot_id || '', lot: b.lot_id ? Store.get('purchase.stock_lot', b.lot_id) : null, on: b.on_hand }; })
      .sort(cmp).map(function (x) { var q = Math.min(x.on, Math.max(0, left)); left -= q; return { lot_id: x.lot_id, qty: q }; }).filter(function (x) { return x.qty > 1e-9; });
    if (left > 1e-6) lots = null;   // not enough: the stock check below says so
  }
  var out = Stock.move(tx, user, [{ movement_type: 'transfer_out', date: date, item_id: itemId, location_id: fromId, qty_out: qty, lots: lots || null, source_table: 'purchase.stock_transfer', source_id: transferId, exact: !!exact }])[0];
  var value = Ledger.r2(-Number(out.value)), unit = qty ? value / qty : 0;
  var inn = Stock.follow(tx, user, out, { movement_type: 'transfer_in', date: date, item_id: itemId, location_id: toId, source_table: 'purchase.stock_transfer', source_id: transferId });
  return { out: out, inn: inn, value: value, unit: Math.round(unit * 1e6) / 1e6 };
}
/** Drop 9.2: the batches a transfer put into goods in transit, per item: {itemId: [{lot_id, qty}]}. */
function dtTransitLots_(t) {
  var by = {};
  Store.find('purchase.stock_ledger', function (r) { return r.source_id === t.id && r.location_id === t.transit_location_id && r.movement_type === 'transfer_in'; }).forEach(function (r) {
    var x = by[r.item_id] = by[r.item_id] || {}; x[r.lot_id || ''] = (x[r.lot_id || ''] || 0) + dtNum_(r.qty_in);
  });
  var out = {}; Object.keys(by).forEach(function (k) { out[k] = Object.keys(by[k]).map(function (l) { return { lot_id: l, qty: by[k][l] }; }); });
  return out;
}
/** Drop 9.2: take `qty` of an item's transit batches (in order), using them up as lines are matched. */
function dtTakeLots_(pool, qty) {
  var out = [], left = qty;
  (pool || []).forEach(function (x) { if (left <= 1e-9 || x.qty <= 1e-9) return; var q = Math.min(x.qty, left); x.qty -= q; left -= q; out.push({ lot_id: x.lot_id, qty: q }); });
  return left > 1e-6 ? null : out;
}

// ---------------------------------------------------------------- moving stock
function dtStockPlaces_(user) {
  return Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtLocActive_(l) && Stock.holds(l) && LOC_KINDS_.indexOf(l.location_type) >= 0; })
    .map(function (l) { return { id: l.id, name: dtLocPath_(l.id), code: l.code || '', kind: l.location_type, branchId: l.branch_id || '', branch: dtBranchName_(l.branch_id), usable: Stock.usable(l) }; })
    .sort(function (a, b) { return a.branch.localeCompare(b.branch) || a.name.localeCompare(b.name); });
}
function dtTransferRow_(t, names) {
  return { id: t.id, no: t.transfer_no, date: t.transfer_date, kind: t.kind, status: t.status, from: dtLocPath_(t.from_location_id), to: t.to_location_id ? dtLocPath_(t.to_location_id) : '',
    toBranch: dtBranchName_(t.to_branch_id), value: dtNum_(t.total_value), short: dtNum_(t.short_value), by: names[t.dispatched_by] || '', crossGstin: dtBool_(t.cross_gstin) };
}
function apiTransfers_(p, user) {
  dtX1_(user);
  var names = dtNames_(), all = Store.find('purchase.stock_transfer', function (t) { return t.company_id === user.companyId; })
    .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
  return { incoming: all.filter(function (t) { return t.status === 'in_transit'; }).map(function (t) { return dtTransferRow_(t, names); }),
    recent: all.filter(function (t) { return t.kind !== 'putaway' || p.all; }).slice(0, 60).map(function (t) { return dtTransferRow_(t, names); }),
    places: dtStockPlaces_(user), branches: Store.find('mdm.branch', function (b) { return b.company_id === user.companyId && !b.closed_on; }).map(function (b) { return { id: b.id, name: b.name, gstin: b.gstin || '' }; }),
    canCreate: user.can('purchase.stock_transfer.create'), canReceive: user.can('purchase.stock_transfer.receive'), me: user.id,
    ewayLimit: dtNum_(Config.setting(user.companyId, 'transfer.eway_limit', '50000')), crossGstin: Config.setting(user.companyId, 'transfer.cross_gstin', 'refuse') };
}

/** Free stock in a place and the usable places inside it: [{itemId, item, code, uom, qty, avg}] */
function apiStockAt_(p, user) {
  dtX1_(user);
  var l = Store.get('mdm.location', p.locId); if (!l) throw new DtError('not_found', 'Not found');
  var tree = [l.id].concat(Stock._inside(l.id)), items = dtItemsById_(), by = {};
  var day = dtDay_(), lots = {};
  Store.find('purchase.stock_balance', function (b) { return tree.indexOf(b.location_id) >= 0; }).forEach(function (b) {
    var x = by[b.item_id] = by[b.item_id] || { qty: 0, value: 0, onHand: 0 };
    // Drop 9.2: only batches that may be used count as free; every batch is listed to be named
    if (Stock.lotUsable(b.lot_id, day)) x.qty += dtNum_(b.on_hand); x.qty -= dtNum_(b.reserved); x.onHand += dtNum_(b.on_hand); x.value += dtNum_(b.value);
    if (b.lot_id && dtNum_(b.on_hand) > 1e-9) { var m = lots[b.item_id] = lots[b.item_id] || {}; m[b.lot_id] = (m[b.lot_id] || 0) + dtNum_(b.on_hand); }
  });
  return { rows: Object.keys(by).filter(function (id) { return (by[id].qty > 1e-9 || lots[id]) && items[id]; }).map(function (id) {
    var it = items[id], x = by[id];
    return { itemId: id, item: it.name, code: it.code || '', uom: it.base_uom || '', qty: Ledger.r2(Math.max(0, x.qty)), avg: x.onHand > 0 ? Math.round(x.value / x.onHand * 100) / 100 : 0,
      batch: Stock.lotted(it), lots: Object.keys(lots[id] || {}).map(function (k) { var o = dtLotOut_(Store.get('purchase.stock_lot', k), it, day); o.qty = Ledger.r2(lots[id][k]); return o; })
        .sort(function (a, b) { return (a.expiry || '9999').localeCompare(b.expiry || '9999') || a.no.localeCompare(b.no); }) };
  }).sort(function (a, b) { return a.item.localeCompare(b.item); }) };
}

/** p: {kind: in_branch | to_branch, from_location_id, to_location_id, date, reason, vehicle_no, eway_bill_no, lines: [{item_id, qty}]} */
function apiTransferSave_(p, user) {
  dtX1_(user);
  var errs = [], items = dtItemsById_(), kind = p.kind === 'to_branch' ? 'to_branch' : 'in_branch';
  var from = Store.get('mdm.location', p.from_location_id), to = Store.get('mdm.location', p.to_location_id);
  if (!from || !dtLocActive_(from) || !Stock.holds(from)) errs.push({ field: 'from_location_id', message: 'Pick where the goods leave from' });
  if (!to || !dtLocActive_(to) || !Stock.holds(to)) errs.push({ field: 'to_location_id', message: 'Pick where the goods go' });
  if (from && to) {
    if (from.id === to.id) errs.push({ field: 'to_location_id', message: 'The goods are already there' });
    else if (Stock.tree(from.id).indexOf(to.id) >= 0) errs.push({ field: 'to_location_id', message: to.name + ' is inside ' + from.name + ': use Put away' });
    if (kind === 'in_branch' && from.branch_id !== to.branch_id) errs.push({ field: 'to_location_id', message: 'That place is in another branch: pick To another branch' });
    if (kind === 'to_branch' && from.branch_id === to.branch_id) errs.push({ field: 'to_location_id', message: 'That place is in the same branch: pick Within the branch' });
  }
  var want = {}, wantLot = {}, lines = [];
  dtList_(p.lines, 'lines').forEach(function (x, i) {
    var q = Number(x.qty), it = items[x.item_id];
    if (!x.item_id && !x.qty) return;
    if (!it || !dtBool_(it.is_stocked)) { errs.push({ field: 'line' + i, message: 'Pick a stocked item' }); return; }
    if (!(q > 0)) { errs.push({ field: 'line' + i, message: it.name + ': enter the quantity' }); return; }
    // Drop 9.2: a named batch moves as it is (also one on hold or in quarantine); else the usable batches go earliest due first
    var lotId = Stock.lotted(it) && x.lot_id ? String(x.lot_id) : '';
    if (lotId) { var lt = Store.get('purchase.stock_lot', lotId); if (!lt || lt.item_id !== it.id) { errs.push({ field: 'line' + i, message: it.name + ': not a batch of this item' }); return; } }
    if (lotId) wantLot[it.id + '|' + lotId] = (wantLot[it.id + '|' + lotId] || 0) + q; else want[it.id] = (want[it.id] || 0) + q;
    lines.push({ it: it, q: q, lotId: lotId });
  });
  if (!lines.length && !errs.length) errs.push({ field: 'lines', message: 'Add the goods to move' });
  if (from && !errs.length) {
    var free = {}; apiStockAt_({ locId: from.id }, user).rows.forEach(function (r) { free[r.itemId] = r.qty; });
    Object.keys(want).forEach(function (id) { if (want[id] > (free[id] || 0) + 1e-9) errs.push({ field: 'lines', message: items[id].name + ': only ' + (free[id] || 0) + ' ' + (items[id].base_uom || '') + ' free in ' + from.name }); });
    Object.keys(wantLot).forEach(function (k) {
      var a = k.split('|'), lt = Store.get('purchase.stock_lot', a[1]), tree = [from.id].concat(Stock._inside(from.id));
      var have = Ledger.r2(Store.find('purchase.stock_balance', function (b) { return b.item_id === a[0] && b.lot_id === a[1] && tree.indexOf(b.location_id) >= 0; }).reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0));
      if (wantLot[k] > have + 1e-9) errs.push({ field: 'lines', message: items[a[0]].name + ' batch ' + lt.lot_no + ': only ' + have + ' in ' + from.name });
    });
  }
  var fb = from ? Store.get('mdm.branch', from.branch_id) || {} : {}, tb = to ? Store.get('mdm.branch', to.branch_id) || {} : {};
  var cross = kind === 'to_branch' && !!fb.gstin && !!tb.gstin && fb.gstin !== tb.gstin;
  if (cross && Config.setting(user.companyId, 'transfer.cross_gstin', 'refuse') !== 'allow') errs.push({ field: 'to_location_id', message: 'msg.cross_gstin' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var gate = typeof dtStorageGate_ === 'function' ? dtStorageGate_(user, lines.map(function (x) { return { it: x.it, loc: to, qty: x.q, lotId: x.lotId, from: from }; }), p) : { ok: true, rows: [] };   // Drop 9.3: where the goods are going
  if (!gate.ok) return { storageCheck: gate.ask };
  var res = {}, date = dtDay_(p.date || new Date()), limit = dtNum_(Config.setting(user.companyId, 'transfer.eway_limit', '50000'));
  Tx.run('stock_transfer', user, function (tx) {
    var t = tx.insert('purchase.stock_transfer', { transfer_no: Numbers.next(tx, user, 'stock_transfer', date), transfer_date: date, kind: kind, from_location_id: from.id, to_location_id: to.id,
      to_branch_id: to.branch_id, status: kind === 'in_branch' ? 'posted' : 'in_transit', reason: String(p.reason || '').trim(), vehicle_no: String(p.vehicle_no || '').trim().toUpperCase(),
      eway_bill_no: String(p.eway_bill_no || '').trim(), cross_gstin: cross, total_value: 0, dispatched_by: user.id, dispatched_at: new Date(), branch_id: from.branch_id });
    var dest = to.id;
    if (kind === 'to_branch') { dest = dtTransitLoc_(tx, user, to.branch_id); tx.update('purchase.stock_transfer', t.id, { transit_location_id: dest }); }
    var total = 0;
    lines.forEach(function (x, i) {
      var mv = dtMovePair_(tx, user, x.it.id, from.id, dest, x.q, date, t.id, false, x.lotId ? [{ lot_id: x.lotId, qty: x.q }] : null);
      total += mv.value; x.value = mv.value;
      tx.insert('purchase.stock_transfer_line', { stock_transfer_id: t.id, line_no: i + 1, item_id: x.it.id, from_location_id: from.id, to_location_id: to.id, qty: x.q, lot_id: x.lotId || '',
        received_qty: kind === 'in_branch' ? x.q : '', short_qty: kind === 'in_branch' ? 0 : '', unit_cost: mv.unit, value: mv.value, out_ledger_id: mv.out.id, in_ledger_id: kind === 'in_branch' ? mv.inn.id : '', branch_id: from.branch_id });
    });
    total = Ledger.r2(total);
    if (kind === 'to_branch' && limit > 0 && total > limit && !String(p.eway_bill_no || '').trim())
      throw new DtError('invalid', 'invalid', [{ field: 'eway_bill_no', message: 'The goods are worth ₹' + total.toFixed(2) + ', above ₹' + limit + ': enter the e-way bill number' }]);
    tx.update('purchase.stock_transfer', t.id, { total_value: total });
    if (cross && typeof dtTransferInvoice_ === 'function') dtTransferInvoice_(tx, user, t, fb, tb, lines, date);   // Drop 17.7: a supply between two GSTINs
    if (gate.rows.length) dtStorageRecord_(tx, user, gate, 'purchase.stock_transfer', t.id, t.transfer_no);
    tx.log('purchase.stock_transfer', t.id, kind === 'in_branch' ? 'transfer' : 'dispatch', dtLocPath_(from.id) + ' → ' + dtLocPath_(to.id) + ' · ₹' + total.toFixed(2));
    if (kind === 'to_branch') dtUsersWith_(user, 'purchase.stock_transfer.receive').forEach(function (u) {
      if (u.id !== user.id) dtNotify_(tx, u.id, t.transfer_no + ': goods on the way from ' + dtBranchName_(from.branch_id) + ' to ' + dtLocPath_(to.id) + ' (₹' + total.toFixed(2) + '). Count them in when they arrive.', 'transfers|purchase.stock_transfer|' + t.id);
    });
    res.id = t.id; res.no = t.transfer_no;
  });
  return apiTransferGet_({ id: res.id }, user);
}

/** The goods-in-transit place for a receiving branch (made the first time). */
function dtTransitLoc_(tx, user, branchId) {
  var l = Store.find('mdm.location', function (x) { return x.company_id === user.companyId && x.location_type === 'transit' && x.branch_id === branchId && !x.parent_id && x.status !== 'inactive'; })[0];
  if (l) return l.id;
  return tx.insert('mdm.location', { name: 'Goods in transit to ' + (dtBranchName_(branchId) || 'branch'), location_type: 'transit', parent_id: '', holds_stock: true, allow_negative: false, branch_id: branchId, status: 'active' }).id;
}

function apiTransferGet_(p, user) {
  var t = Store.get('purchase.stock_transfer', p.id); if (!t) throw new DtError('not_found', 'Not found');
  var items = dtItemsById_(), names = dtNames_(), co = Store.get('mdm.company', user.companyId) || {};
  var from = Store.get('mdm.location', t.from_location_id) || {}, fb = Store.get('mdm.branch', from.branch_id) || {}, tb = Store.get('mdm.branch', t.to_branch_id || from.branch_id) || {};
  var addr = function (b) { return [b.address_line1, b.address_line2, b.city, b.pin_code].filter(String).join(', '); };
  var lines = Store.find('purchase.stock_transfer_line', function (l) { return l.stock_transfer_id === t.id; }).sort(function (a, b) { return dtNum_(a.line_no) - dtNum_(b.line_no); }).map(function (l) {
    var it = items[l.item_id] || {};
    // Drop 9.2: the batches that went (named on the line, or picked earliest due first)
    var lots = {}; if (Stock.lotted(it)) Store.find('purchase.stock_ledger', function (r) { return r.source_id === t.id && r.item_id === l.item_id && r.movement_type === 'transfer_out' && r.location_id !== t.transit_location_id && r.lot_id; })
      .forEach(function (r) { lots[r.lot_id] = (lots[r.lot_id] || 0) + dtNum_(r.qty_out); });
    var batches = Object.keys(lots).map(function (k) { var lt = Store.get('purchase.stock_lot', k) || {}; return { no: lt.lot_no || '', expiry: lt.expiry_date ? dtYmd_(lt.expiry_date) : '', qty: Ledger.r2(lots[k]) }; });
    return { id: l.id, itemId: l.item_id, item: it.name || '', code: it.code || '', hsn: it.hsn_sac || '', uom: it.base_uom || '', to: dtLocPath_(l.to_location_id), qty: dtNum_(l.qty), batches: batches,
      received: l.received_qty === '' || l.received_qty == null ? null : dtNum_(l.received_qty), short: dtNum_(l.short_qty), shortReason: l.short_reason || '', unit: dtNum_(l.unit_cost), value: dtNum_(l.value) };
  });
  return Object.assign(dtTransferRow_(t, names), { version: t.version, reason: t.reason || '', vehicle: t.vehicle_no || '', eway: t.eway_bill_no || '', fromId: t.from_location_id, toId: t.to_location_id,
    dispatchedBy: names[t.dispatched_by] || '', dispatchedAt: t.dispatched_at || '', receivedBy: names[t.received_by] || '', receivedAt: t.received_at || '', mine: t.dispatched_by === user.id,
    canReceive: t.status === 'in_transit' && user.can('purchase.stock_transfer.receive') && t.dispatched_by !== user.id, canCancel: t.status === 'in_transit' && user.can('purchase.stock_transfer.create'),
    company: co.trade_name || co.legal_name || '', fromBranch: { name: fb.name || '', gstin: fb.gstin || '', address: addr(fb), state: fb.state_code || '' },
    toBranch2: { name: tb.name || '', gstin: tb.gstin || '', address: addr(tb), state: tb.state_code || '' }, lines: lines,
    taxInvoice: typeof dtTransferInvoiceOf_ === 'function' ? dtTransferInvoiceOf_(t) : null, itcReversed: dtNum_(t.itc_reversed) });
}

/** p: {id, lines: [{lineId, received_qty, short_reason}]} */
function apiTransferReceive_(p, user) {
  dtX1_(user);
  var t = Store.get('purchase.stock_transfer', p.id); if (!t) throw new DtError('not_found', 'Not found');
  if (t.status !== 'in_transit') throw new DtError('invalid', 'These goods are not on the way: ' + t.status.replace(/_/g, ' '));
  if (t.dispatched_by === user.id) throw new DtError('sod', 'Someone other than the sender counts the goods in');
  var lines = Store.find('purchase.stock_transfer_line', function (l) { return l.stock_transfer_id === t.id; }), errs = [], got = {};
  dtList_(p.lines, 'lines').forEach(function (x) { got[x.lineId] = x; });
  lines.forEach(function (l, i) {
    var x = got[l.id], rq = x && x.received_qty !== '' && x.received_qty != null ? Number(x.received_qty) : NaN;
    if (isNaN(rq) || rq < 0) { errs.push({ field: 'line' + i, message: 'Enter what arrived' }); return; }
    if (rq > dtNum_(l.qty) + 1e-9) { errs.push({ field: 'line' + i, message: 'More than was sent (' + dtNum_(l.qty) + '): count again' }); return; }
    if (rq < dtNum_(l.qty) - 1e-9 && !String(x.short_reason || '').trim()) errs.push({ field: 'reason' + i, message: 'Say why it is short' });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var items = dtItemsById_(), res = {};
  Tx.run('stock_transfer_receive', user, function (tx) {
    var date = dtDay_(), shortV = 0, byLedger = {}, shortNames = [], pool = dtTransitLots_(t), losses = [];
    var tinv = typeof dtTransferInvoiceOf_ === 'function' ? dtTransferInvoiceOf_(t) : null, tIgst = tinv && tinv.status === 'issued' ? tinv.igst > 0 : undefined;
    lines.forEach(function (l) {
      var x = got[l.id], rq = Number(x.received_qty), sent = dtNum_(l.qty), it = items[l.item_id];
      // Drop 9.2: out of transit batch by batch as sent; what arrived goes in with its batches (the last batches are the ones short)
      var out = Stock.move(tx, user, [{ movement_type: 'transfer_out', date: date, item_id: l.item_id, location_id: t.transit_location_id, qty_out: sent, lots: dtTakeLots_(pool[l.item_id], sent), source_table: 'purchase.stock_transfer', source_id: t.id, exact: true }])[0];
      var value = Ledger.r2(-Number(out.value)), inn = null, inV = 0;
      if (rq > 0) { inn = Stock.follow(tx, user, out, { movement_type: 'transfer_in', date: date, item_id: l.item_id, location_id: t.to_location_id, source_table: 'purchase.stock_transfer', source_id: t.id }, rq); inV = Ledger.r2(Number(inn.value)); }
      var sv = Ledger.r2(value - inV);
      if (sv > 0) { shortV += sv; var led = dtStockLedger_(user, it); byLedger[led] = Ledger.r2((byLedger[led] || 0) + sv); shortNames.push(it.name + ' ' + Ledger.r2(sent - rq)); losses.push({ it: it, value: sv, reason: 'lost', branchId: t.to_branch_id, igst: tIgst, inv: tIgst === undefined ? null : (tinv.lines.filter(function (z) { return z.item_id === it.id; })[0] || null) }); }
      tx.update('purchase.stock_transfer_line', l.id, { received_qty: rq, short_qty: Ledger.r2(sent - rq), short_reason: String(x.short_reason || '').trim(), in_ledger_id: inn ? inn.id : '' });
    });
    shortV = Ledger.r2(shortV);
    var ch = { status: shortV > 0 || shortNames.length ? 'received_short' : 'received', received_by: user.id, received_at: new Date(), short_value: shortV };
    if (shortV > 0) {
      var jl = [{ ledger_id: Ledger.setting(user, 'ledger.stock_writeoff'), debit: shortV, line_narration: 'Short on arrival' }];
      Object.keys(byLedger).forEach(function (k) { jl.push({ ledger_id: k, credit: byLedger[k] }); });
      if (typeof dtLossItcLines_ === 'function') { var itc = dtLossItcLines_(user, losses, date); jl = jl.concat(itc.lines); ch.itc_reversed = itc.total; }   // Drop 17.7
      ch.journal_entry_id = Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.stock_transfer', sourceId: t.id, module: 'X1', narration: 'Goods short on transfer ' + t.transfer_no + ': ' + shortNames.join(', '), lines: jl }).id;
    }
    tx.update('purchase.stock_transfer', t.id, ch, p.version);
    tx.log('purchase.stock_transfer', t.id, 'receive', shortNames.length ? 'Received short: ' + shortNames.join(', ') : 'Received in full');
    if (shortNames.length) dtNotify_(tx, t.dispatched_by, t.transfer_no + ' arrived short: ' + shortNames.join(', ') + ' (₹' + shortV.toFixed(2) + ' written off).', 'transfers|purchase.stock_transfer|' + t.id);
    res.status = ch.status;
  });
  return apiTransferGet_({ id: t.id }, user);
}

/** Goods in transit come back to where they left from. */
function apiTransferCancel_(p, user) {
  dtX1_(user);
  var t = Store.get('purchase.stock_transfer', p.id); if (!t) throw new DtError('not_found', 'Not found');
  if (t.status !== 'in_transit') throw new DtError('invalid', 'Only goods still on the way can be called back');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'msg.required' }]);
  var lines = Store.find('purchase.stock_transfer_line', function (l) { return l.stock_transfer_id === t.id; });
  Tx.run('stock_transfer_cancel', user, function (tx) {
    var date = dtDay_();
    var pool = dtTransitLots_(t);
    lines.forEach(function (l) { dtMovePair_(tx, user, l.item_id, t.transit_location_id, t.from_location_id, dtNum_(l.qty), date, t.id, true, dtTakeLots_(pool[l.item_id], dtNum_(l.qty))); });
    tx.update('purchase.stock_transfer', t.id, { status: 'cancelled' }, p.version);
    if (typeof dtTransferInvoiceCancel_ === 'function') dtTransferInvoiceCancel_(tx, user, t);   // Drop 17.7
    tx.log('purchase.stock_transfer', t.id, 'cancel', p.reason);
  });
  return apiTransferGet_({ id: t.id }, user);
}

// ---------------------------------------------------------------- adjustments
var ADJ_IN_REASONS_ = ['found', 'count_correction', 'other'];
var ADJ_OUT_REASONS_ = ['damaged', 'expired', 'lost', 'theft', 'spillage', 'evaporation', 'sample', 'quality_downgrade', 'count_correction', 'write_off', 'other'];

function dtAdjRow_(a, names) {
  return { id: a.id, no: a.adj_no, date: a.adj_date, note: a.note || '', status: a.status, loss: dtNum_(a.loss_value), gain: dtNum_(a.gain_value), by: names[a.requested_by] || '', decidedBy: names[a.decided_by] || '' };
}
function apiAdjustments_(p, user) {
  dtX1_(user);
  var names = dtNames_();
  var all = Store.find('purchase.inventory_adjustment', function (a) { return a.company_id === user.companyId; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
  return { rows: all.slice(0, 80).map(function (a) { return dtAdjRow_(a, names); }), places: dtStockPlaces_(user), inReasons: ADJ_IN_REASONS_, outReasons: p.inOnly ? [] : ADJ_OUT_REASONS_,   // Drop 22: inOnly = the Add stock page
    limit: dtNum_(Config.setting(user.companyId, 'stock.adjust_approval_above', '0')), canCreate: user.can('purchase.inventory_adjustment.create'), canApprove: user.can('purchase.inventory_adjustment.approve'),
    items: Store.find('mdm.item', function (i) { return dtBool_(i.is_stocked) && i.status !== 'inactive'; }).map(function (i) { return { id: i.id, name: i.name, code: i.code || '', uom: i.base_uom || '', batch: Stock.tracked(i), expiry: String(i.tracking) === 'batch_expiry' && user.modules.EXP !== false }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) };
}
/** The cost an adjustment line is valued at, before it posts. */
function dtAdjUnit_(user, it, locId, given) {
  if (given !== '' && given != null && Number(given) > 0) return Number(given);
  var tree = [locId].concat(Stock._inside(locId)), q = 0, v = 0;
  Store.find('purchase.stock_balance', function (b) { return b.item_id === it.id && tree.indexOf(b.location_id) >= 0; }).forEach(function (b) { q += dtNum_(b.on_hand); v += dtNum_(b.value); });
  if (q > 0) return v / q;
  q = 0; v = 0; Store.find('purchase.stock_balance', function (b) { return b.item_id === it.id; }).forEach(function (b) { q += dtNum_(b.on_hand); v += dtNum_(b.value); });
  if (q > 0) return v / q;
  return dtNum_(it.last_purchase_rate) || dtNum_(it.purchase_rate) || 0;
}
function dtAdjHash_(lines) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(lines.map(function (l) { return [l.item_id, l.location_id, l.direction, dtNum_(l.qty), l.reason, dtNum_(l.unit_cost)]; })))); }

/** p: {date, note, evidence_ref, lines: [{item_id, location_id, direction: in|out, qty, reason, unit_cost?}]} */
function apiAdjustSave_(p, user) {
  dtX1_(user);
  var errs = [], items = dtItemsById_(), lines = [], outBy = {};
  var fromCount = typeof p._inTx === 'function';   // Drop 9.4: a stock count's differences (only ever from Counts.gs: a page cannot send a function)
  if (!String(p.note || '').trim()) errs.push({ field: 'note', message: 'Say what happened' });
  dtList_(p.lines, 'lines').forEach(function (x, i) {
    if (!x.item_id && !x.qty) return;
    var it = items[x.item_id], loc = Store.get('mdm.location', x.location_id), q = Number(x.qty), dir = x.direction === 'in' ? 'in' : 'out';
    if (!it || !dtBool_(it.is_stocked)) { errs.push({ field: 'line' + i, message: 'Pick a stocked item' }); return; }
    if (!loc || !dtLocActive_(loc) || !Stock.holds(loc)) { errs.push({ field: 'line' + i, message: it.name + ': pick the place' }); return; }
    if (dir === 'out' && !fromCount && !dtUserPartOn_(user, 'stores')) throw new DtError('no_access', 'msg.no_access');   // Drop 22: Stock on hand alone only adds goods found
    if (!(q > 0)) { errs.push({ field: 'line' + i, message: it.name + ': enter the quantity' }); return; }
    if ((dir === 'in' ? ADJ_IN_REASONS_ : ADJ_OUT_REASONS_).indexOf(x.reason) < 0) { errs.push({ field: 'line' + i, message: it.name + ': pick why' }); return; }
    if (x.unit_cost !== '' && x.unit_cost != null && !(Number(x.unit_cost) >= 0)) { errs.push({ field: 'line' + i, message: it.name + ': enter the cost as a number' }); return; }
    var unit = dtAdjUnit_(user, it, loc.id, dir === 'in' ? x.unit_cost : '');
    if (dir === 'in' && !(unit > 0)) { errs.push({ field: 'line' + i, message: it.name + ': enter its cost (nothing to take it from)' }); return; }
    // Drop 9.2: batches. Goods out may name a batch (any status: expired goods are written off by naming them); goods in go into
    // a batch kept already or a new one.
    var lotId = '', lt = null, nb = null;
    if (Stock.tracked(it)) {
      if (x.lot_id) { lt = Store.get('purchase.stock_lot', x.lot_id); if (!lt || lt.item_id !== it.id) { errs.push({ field: 'line' + i, message: it.name + ': not a batch of this item' }); return; } lotId = lt.id; }
      if (dir === 'out' && !lotId && x.reason === 'expired') { errs.push({ field: 'line' + i, message: it.name + ': pick the batch that expired' }); return; }
      if (dir === 'in' && lt && ['rejected', 'recalled'].indexOf(lt.status) >= 0) { errs.push({ field: 'line' + i, message: it.name + ': batch ' + lt.lot_no + ' is ' + lt.status + '; it takes no more goods' }); return; }
      if (dir === 'in' && !lotId && !(fromCount && !x.batch_no)) { var e0 = errs.length; dtLotCheck_(user, it, x, 'line' + i, errs); if (errs.length > e0) return; nb = { batch_no: dtLotNo_(x.batch_no), mfg_date: x.mfg_date || '', expiry_date: x.expiry_date || '' }; }
    }
    if (dir === 'out' && !fromCount) { var k = it.id + '|' + loc.id + '|' + lotId; outBy[k] = (outBy[k] || 0) + q; }
    lines.push({ item_id: it.id, location_id: loc.id, direction: dir, qty: q, reason: x.reason, unit_cost: dir === 'in' ? Math.round(unit * 1e6) / 1e6 : '', est: Ledger.r2(q * unit), it: it, loc: loc, lot_id: lotId, nb: nb });
  });
  if (!lines.length && !errs.length) errs.push({ field: 'lines', message: 'Add what changed' });
  Object.keys(outBy).forEach(function (k) {
    var a = k.split('|'), free;
    if (a[2]) {
      var tree = [a[1]].concat(Stock._inside(a[1]));
      free = Ledger.r2(Store.find('purchase.stock_balance', function (b) { return b.item_id === a[0] && b.lot_id === a[2] && tree.indexOf(b.location_id) >= 0; }).reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0));
      if (outBy[k] > free + 1e-9) errs.push({ field: 'lines', message: items[a[0]].name + ' batch ' + Store.get('purchase.stock_lot', a[2]).lot_no + ': only ' + free + ' in ' + Store.get('mdm.location', a[1]).name });
      return;
    }
    free = (apiStockAt_({ locId: a[1] }, user).rows.filter(function (r) { return r.itemId === a[0]; })[0] || { qty: 0 }).qty;
    if (outBy[k] > free + 1e-9) errs.push({ field: 'lines', message: items[a[0]].name + ': only ' + free + ' free in ' + Store.get('mdm.location', a[1]).name });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var total = Ledger.r2(lines.reduce(function (s, l) { return s + l.est; }, 0)), limit = dtNum_(Config.setting(user.companyId, 'stock.adjust_approval_above', '0'));
  var needs = total > limit, res = {};
  var gate = !fromCount && typeof dtStorageGate_ === 'function' ? dtStorageGate_(user, lines.filter(function (l) { return l.direction === 'in'; }).map(function (l) { return { it: l.it, loc: l.loc, qty: l.qty, lotId: l.lot_id }; }), p) : { ok: true, rows: [] };   // Drop 9.3: goods found
  if (!gate.ok) return { storageCheck: gate.ask };
  Tx.run('stock_adjust', user, function (tx) {
    var date = dtDay_(p.date || new Date());
    var a = tx.insert('purchase.inventory_adjustment', { adj_no: Numbers.next(tx, user, 'inventory_adjustment', date), adj_date: date, note: String(p.note).trim(), evidence_ref: String(p.evidence_ref || '').trim(),
      status: needs ? 'pending' : 'posted', loss_value: 0, gain_value: 0, requested_by: user.id, physical_count_id: fromCount ? p._countId : '' });
    var rows = lines.map(function (l, i) {
      return tx.insert('purchase.inventory_adjustment_line', { inventory_adjustment_id: a.id, line_no: i + 1, item_id: l.item_id, location_id: l.location_id, direction: l.direction, qty: l.qty, reason: l.reason,
        unit_cost: l.unit_cost, value: l.direction === 'in' ? l.est : -l.est, branch_id: l.loc.branch_id, lot_id: l.lot_id || '',
        batch_no: l.nb ? l.nb.batch_no : '', mfg_date: l.nb && l.nb.mfg_date ? dtDay_(l.nb.mfg_date) : '', expiry_date: l.nb && l.nb.expiry_date ? dtDay_(l.nb.expiry_date) : '' });
    });
    if (needs) {
      var tt = Store.find('mdm.transaction_type', function (t) { return t.code === 'stock_adjustment'; })[0];
      var req = dtRaiseApprovalFor_(tx, user, tt, { table: 'purchase.inventory_adjustment', id: a.id, no: a.adj_no, total: total, hash: dtAdjHash_(rows), link: 'adjustments' }, total, '', 'D4',
        String(p.note).trim());
      tx.update('purchase.inventory_adjustment', a.id, { approval_id: req.id });
      tx.log('purchase.inventory_adjustment', a.id, 'insert', 'Waiting for approval: ₹' + total.toFixed(2) + ' (above ₹' + limit + ')');
      res.waitingFor = req._names;
    } else {
      dtAdjPost_(tx, user, a, rows);
      tx.log('purchase.inventory_adjustment', a.id, 'adjust', String(p.note).trim());
    }
    if (gate.rows.length) dtStorageRecord_(tx, user, gate, 'purchase.inventory_adjustment', a.id, a.adj_no);
    if (fromCount) p._inTx(tx, a, needs, rows);
    res.id = a.id;
  });
  var out = apiAdjustGet_({ id: res.id }, user); out.waitingFor = res.waitingFor || null; return out;
}

/** Move the stock and post the journal of an adjustment. */
function dtAdjPost_(tx, user, a, rows) {
  var date = dtDay_(), loss = 0, gain = 0, cr = {}, dr = {}, items = dtItemsById_(), losses = [];
  rows.forEach(function (l) {
    var it = items[l.item_id], q = dtNum_(l.qty), led = dtStockLedger_(user, it), mv;
    if (l.direction === 'out') {
      mv = Stock.move(tx, user, [{ movement_type: 'adjustment', date: date, item_id: l.item_id, location_id: l.location_id, lot_id: l.lot_id || '', qty_out: q, exact: !!a.physical_count_id, noLots: !!a.physical_count_id, source_table: 'purchase.inventory_adjustment', source_id: a.id }])[0];
      var v = Ledger.r2(-Number(mv.value)); loss += v; cr[led] = Ledger.r2((cr[led] || 0) + v); losses.push({ it: it, value: v, reason: l.reason, branchId: l.branch_id });
      tx.update('purchase.inventory_adjustment_line', l.id, { unit_cost: q ? Math.round(v / q * 1e6) / 1e6 : 0, value: -v, stock_ledger_id: mv.id });
    } else {
      var unit = dtNum_(l.unit_cost) || dtAdjUnit_(user, it, l.location_id, '');
      var inLot = l.lot_id || (l.batch_no ? dtLotFor_(tx, user, it, { batch_no: l.batch_no, mfg_date: l.mfg_date, expiry_date: l.expiry_date, date: date }) : '');
      mv = Stock.move(tx, user, [{ movement_type: 'adjustment', date: date, item_id: l.item_id, location_id: l.location_id, lot_id: inLot, qty_in: q, unit_cost: unit, source_table: 'purchase.inventory_adjustment', source_id: a.id }])[0];
      var g = Ledger.r2(Number(mv.value)); gain += g; dr[led] = Ledger.r2((dr[led] || 0) + g);
      tx.update('purchase.inventory_adjustment_line', l.id, { unit_cost: Math.round(unit * 1e6) / 1e6, value: g, stock_ledger_id: mv.id });
    }
  });
  loss = Ledger.r2(loss); gain = Ledger.r2(gain);
  var jl = [];
  if (loss > 0) { jl.push({ ledger_id: Ledger.setting(user, 'ledger.stock_writeoff'), debit: loss, line_narration: 'Stock taken out' }); Object.keys(cr).forEach(function (k) { if (cr[k]) jl.push({ ledger_id: k, credit: cr[k] }); }); }
  if (gain > 0) { Object.keys(dr).forEach(function (k) { if (dr[k]) jl.push({ ledger_id: k, debit: dr[k] }); }); jl.push({ ledger_id: Ledger.setting(user, 'ledger.stock_gain'), credit: gain, line_narration: 'Stock found' }); }
  var ch = { status: 'posted', loss_value: loss, gain_value: gain };
  if (loss > 0 && typeof dtLossItcLines_ === 'function') { var itc = dtLossItcLines_(user, losses, date); jl = jl.concat(itc.lines); ch.itc_reversed = itc.total; }   // Drop 17.7: section 17(5)(h)
  if (jl.length) ch.journal_entry_id = Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.inventory_adjustment', sourceId: a.id, module: 'X1', narration: 'Stock adjustment ' + a.adj_no + ': ' + (a.note || ''), lines: jl }).id;
  tx.update('purchase.inventory_adjustment', a.id, ch);
  return ch;
}

function apiAdjustGet_(p, user) {
  var a = Store.get('purchase.inventory_adjustment', p.id); if (!a) throw new DtError('not_found', 'Not found');
  var names = dtNames_(), items = dtItemsById_();
  return Object.assign(dtAdjRow_(a, names), { version: a.version, itcReversed: dtNum_(a.itc_reversed), evidence: a.evidence_ref || '', decisionNote: a.decision_note || '', decidedAt: a.decided_at || '',
    canCancel: a.status === 'pending' && (a.requested_by === user.id || user.can('purchase.inventory_adjustment.approve')),
    lines: Store.find('purchase.inventory_adjustment_line', function (l) { return l.inventory_adjustment_id === a.id; }).sort(function (x, y) { return dtNum_(x.line_no) - dtNum_(y.line_no); }).map(function (l) {
      var it = items[l.item_id] || {};
      return { item: it.name || '', code: it.code || '', uom: it.base_uom || '', place: dtLocPath_(l.location_id), direction: l.direction, qty: dtNum_(l.qty), reason: l.reason, unit: dtNum_(l.unit_cost), value: dtNum_(l.value),
        batch: l.lot_id ? (Store.get('purchase.stock_lot', l.lot_id) || {}).lot_no || '' : l.batch_no || '' };
    }) });
}

function apiAdjustCancel_(p, user) {
  dtX1_(user);
  var a = Store.get('purchase.inventory_adjustment', p.id); if (!a) throw new DtError('not_found', 'Not found');
  if (a.status !== 'pending') throw new DtError('invalid', 'Only an adjustment waiting for approval can be withdrawn');
  if (a.requested_by !== user.id && !user.can('purchase.inventory_adjustment.approve')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('stock_adjust_cancel', user, function (tx) {
    tx.update('purchase.inventory_adjustment', a.id, { status: 'cancelled', decision_note: String(p.reason || '').trim() }, p.version);
    Store.find('wf.approval_request', function (r) { return r.source_id === a.id && ['submitted', 'in_review'].indexOf(r.status) >= 0; }).forEach(function (r) {
      tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: new Date() });
      Store.find('wf.approval_step', function (s) { return s.approval_request_id === r.id && !s.decision; }).forEach(function (s) { tx.update('wf.approval_step', s.id, { decision: 'noted', comment: 'Withdrawn', decided_at: new Date() }); });
    });
    tx.log('purchase.inventory_adjustment', a.id, 'withdraw', p.reason || '');
    if (a.physical_count_id && typeof dtPcAfterAdj_ === 'function') dtPcAfterAdj_(tx, user, a, 'withdrawn');
  });
  return apiAdjustGet_({ id: a.id }, user);
}

/** Approvals: how an adjustment shows and what deciding it means. */
var ADJUST_SOURCE_ = {
  link: 'adjustments',
  view: function (r, user) {
    var a = Store.get('purchase.inventory_adjustment', r.source_id) || {}, d = apiAdjustGet_({ id: a.id }, user);
    return { icon: 'edit_note', order: { id: a.id, no: a.adj_no, customer: d.note, total: dtNum_(r.value), status: a.status }, reason: (a.evidence_ref ? 'Proof: ' + a.evidence_ref : null),
      lines: d.lines.map(function (l) { return { item: l.item + ' · ' + l.place + ' · ' + dtOptLabel_(l.reason), qty: (l.direction === 'out' ? '−' : '+') + l.qty + ' ' + l.uom, list: l.unit || (l.qty ? Math.round(Math.abs(l.value) / l.qty * 100) / 100 : 0), pct: 0, net: Math.abs(l.value) }; }) };
  },
  decide: function (tx, user, r, decision, comment, now) {
    var a = Store.get('purchase.inventory_adjustment', r.source_id), rows = Store.find('purchase.inventory_adjustment_line', function (l) { return l.inventory_adjustment_id === a.id; });
    if (a.status !== 'pending') { tx.update('wf.approval_request', r.id, { status: 'withdrawn', closed_at: now }); return { status: a.status, no: a.adj_no, message: 'It was withdrawn meanwhile' }; }
    if (decision === 'approve') {
      tx.update('wf.approval_request', r.id, { status: 'approved', closed_at: now });
      var ch = dtAdjPost_(tx, user, a, rows);
      tx.update('purchase.inventory_adjustment', a.id, { decided_by: user.id, decided_at: now, decision_note: comment || '' });
      if (a.physical_count_id && typeof dtPcAfterAdj_ === 'function') dtPcAfterAdj_(tx, user, a, 'posted', ch);   // Drop 9.4
      tx.log('purchase.inventory_adjustment', a.id, 'approve', comment || '');
      return { status: 'posted', no: a.adj_no };
    }
    tx.update('wf.approval_request', r.id, { status: decision === 'reject' ? 'rejected' : 'returned', closed_at: now });
    tx.update('purchase.inventory_adjustment', a.id, { status: 'rejected', decided_by: user.id, decided_at: now, decision_note: comment || '' });
    tx.log('purchase.inventory_adjustment', a.id, 'reject', comment || '');
    if (a.physical_count_id && typeof dtPcAfterAdj_ === 'function') dtPcAfterAdj_(tx, user, a, decision === 'reject' ? 'rejected' : 'sent back');
    return { status: 'rejected', no: a.adj_no };
  }
};

/** The Put away tile: some place in use has bins inside it. */
function dtHasBins_(user) {
  return Store.find('mdm.location', function (l) { return l.company_id === user.companyId && l.parent_id && dtLocActive_(l) && Stock.holds(l); }).length > 0;
}
