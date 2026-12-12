/**
 * Drop 9.4: stock counts (module X1), from the CKS Ingredients WMS (design work/drop9/drop94-design.md).
 *
 * A count (purchase.physical_count) covers one place and every place inside it that holds stock (not goods in transit, at a
 * job worker or at a customer's). Kinds: full_count (everything held there), cycle_count (items due by the plan, a category
 * or an ABC class), spot_check (a few items). Lines (purchase.physical_count_line) are made when it starts, one per item,
 * place and batch holding stock; an item asked for with no stock there gets one line at the place, book 0.
 *  - Blind: the people counting do not see the book quantity (the reviewer, purchase.physical_count.review, does).
 *  - Freeze: while the count is being counted, goods of the counted items do not move in the counted places (Stock._move
 *    calls dtPcFreezeCheck_). Only those places, never the whole company (decided 20 Nov 2026).
 *  - The book quantity is taken again when a line is counted, so the difference is counted − book at that moment and is
 *    posted as a change: a count without a freeze still compares like with like.
 *  - Flagged: a difference above count.recount_above_pct of the book, or stock where the book has none, or none where it has.
 *  - Status: counting → in_review (sent) → adjusting (the adjustment waits for approval) → closed; cancelled. A recount
 *    sends chosen lines back to counting (the first count is kept in first_qty and not shown to the counter).
 *  - Closing: the differences become one stock adjustment (reason count_correction, physical_count_id) through
 *    apiAdjustSave_, the reviewer asking; above stock.adjust_approval_above it waits in Approvals (someone else decides).
 *    Posted → the count closes and mdm.item.last_counted_on is set; rejected or withdrawn → back to in_review.
 * Cycle plan: ABC classes from the usage value of the year's ledger (issues, deliveries, job work, scrap): the first
 * count.abc_a_pct % of the value A, up to count.abc_b_pct % B, the rest C; due after count.days_a / _b / _c days.
 */
var COUNT_ACTIONS = {
  'counts.list': { any: ['purchase.physical_count.view', 'purchase.physical_count.create', 'purchase.physical_count.edit', 'purchase.physical_count.review'], fn: function (p, u) { return apiPcList_(p, u); } },
  'counts.plan': { any: ['purchase.physical_count.create', 'purchase.physical_count.review'], fn: function (p, u) { return apiPcPlan_(p, u); } },
  'counts.abc': { p: 'purchase.physical_count.review', fn: function (p, u) { return apiPcAbc_(p, u); } },
  'counts.start': { p: 'purchase.physical_count.create', fn: function (p, u) { return apiPcStart_(p, u); } },
  'counts.get': { any: ['purchase.physical_count.view', 'purchase.physical_count.create', 'purchase.physical_count.edit', 'purchase.physical_count.review'], fn: function (p, u) { return apiPcGet_(p, u); } },
  'counts.save': { p: 'purchase.physical_count.edit', fn: function (p, u) { return apiPcSave_(p, u); } },
  'counts.submit': { p: 'purchase.physical_count.edit', fn: function (p, u) { return apiPcSubmit_(p, u); } },
  'counts.recount': { p: 'purchase.physical_count.review', fn: function (p, u) { return apiPcRecount_(p, u); } },
  'counts.close': { p: 'purchase.physical_count.review', fn: function (p, u) { return apiPcClose_(p, u); } },
  'counts.cancel': { any: ['purchase.physical_count.create', 'purchase.physical_count.review'], fn: function (p, u) { return apiPcCancel_(p, u); } }
};
var PC_KINDS_ = ['full_count', 'cycle_count', 'spot_check'];
var PC_OPEN_ = ['counting', 'in_review', 'adjusting'];
/** Places whose goods are not physically there: never counted. */
var PC_SKIP_TYPES_ = ['transit', 'job_worker', 'customer_site', 'customer_owned'];
/** Movements that use goods up: the usage value behind the ABC classes. */
var PC_USAGE_TYPES_ = ['issue_production', 'issue_internal', 'issue_service', 'dispatch', 'job_work_out', 'scrap'];

function dtPcNum_(user, key, dflt) { var n = Number(Config.setting(user.companyId, key, String(dflt))); return isNaN(n) ? dflt : n; }
function dtPcYes_(user, key, dflt) { return String(Config.setting(user.companyId, key, dflt)) === 'yes'; }
/** The places a count of this place covers: itself and every place inside it that holds stock and is there. */
function dtPcPlaces_(locId) {
  return Stock.tree(locId).filter(function (id) { var l = Store.get('mdm.location', id); return l && !l.deleted_at && Stock.holds(l) && PC_SKIP_TYPES_.indexOf(l.location_type) < 0; });
}
function dtPcLines_(c) {
  return Store.find('purchase.physical_count_line', function (l) { return l.physical_count_id === c.id && !l.deleted_at; }).sort(function (a, b) { return dtNum_(a.line_no) - dtNum_(b.line_no); });
}
/** On hand in exactly this place and batch. */
function dtPcBook_(itemId, locId, lotId) {
  return Store.find('purchase.stock_balance', function (b) { return b.item_id === itemId && b.location_id === locId && (b.lot_id || '') === (lotId || ''); }).reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0);
}
function dtPcVar_(l) { return l.counted_qty === '' || l.counted_qty == null ? null : Math.round((dtNum_(l.counted_qty) - dtNum_(l.book_qty)) * 1e4) / 1e4; }
function dtPcFlag_(user, l) {
  var d = dtPcVar_(l); if (d === null || Math.abs(d) < 1e-9) return false;
  var book = dtNum_(l.book_qty); if (Math.abs(book) < 1e-9 || dtNum_(l.counted_qty) === 0) return true;
  return Math.abs(d) / Math.abs(book) * 100 > dtPcNum_(user, 'count.recount_above_pct', 5) + 1e-9;
}

/**
 * Drop 9.4: the freeze. Called by Stock._move for every movement: goods of an item being counted with a freeze do not move
 * in or out of the counted places until the count is sent.
 */
function dtPcFreezeCheck_(user, m) {
  var open = Store.find('purchase.physical_count', function (c) { return c.status === 'counting' && dtBool_(c.freeze) && !c.deleted_at && (!user || !c.company_id || c.company_id === user.companyId); });
  open.forEach(function (c) {
    if (dtPcPlaces_(c.location_id).indexOf(m.location_id) < 0) return;
    if (c.kind !== 'full_count' && !Store.find('purchase.physical_count_line', function (l) { return l.physical_count_id === c.id && l.item_id === m.item_id; }).length) return;
    var it = Store.get('mdm.item', m.item_id) || {}, loc = Store.get('mdm.location', m.location_id) || {};
    throw new DtError('frozen', 'frozen', [{ code: 'frozen', field: 'qty', message: (it.name || '') + ' in ' + (loc.name || '') + ' is being counted (' + c.count_no + '): goods do not move there until the count is sent' }]);
  });
}

// ---------------------------------------------------------------- ABC and the cycle plan
/** {itemId: {cls, value}} for the stocked items, from this year's usage. */
function dtPcAbc_(user) {
  var since = new Date(dtDay_().getTime() - 365 * 86400000), use = {}, out = {};
  Store.find('purchase.stock_ledger', function (r) { return PC_USAGE_TYPES_.indexOf(r.movement_type) >= 0 && dtNum_(r.qty_out) > 0 && new Date(r.movement_date) >= since; })
    .forEach(function (r) { use[r.item_id] = (use[r.item_id] || 0) + Math.abs(dtNum_(r.value)); });
  var items = Store.find('mdm.item', function (i) { return dtBool_(i.is_stocked) && !i.deleted_at && (!i.company_id || i.company_id === user.companyId); });
  var total = items.reduce(function (s, i) { return s + (use[i.id] || 0); }, 0), a = dtPcNum_(user, 'count.abc_a_pct', 80), b = dtPcNum_(user, 'count.abc_b_pct', 95), run = 0;
  items.sort(function (x, y) { return (use[y.id] || 0) - (use[x.id] || 0) || String(x.name).localeCompare(String(y.name)); }).forEach(function (i) {
    var v = Ledger.r2(use[i.id] || 0), before = total ? run / total * 100 : 100;
    out[i.id] = { cls: v > 0 && before < a ? 'A' : v > 0 && before < b ? 'B' : 'C', value: v };
    run += v;
  });
  return out;
}
/** Write the classes on the items (only those that changed). */
function dtPcAbcWrite_(user) {
  var abc = dtPcAbc_(user), n = 0, ch = [];
  Object.keys(abc).forEach(function (id) { var i = Store.get('mdm.item', id); if (i && (i.abc_class !== abc[id].cls || dtNum_(i.abc_value) !== abc[id].value)) ch.push([id, abc[id]]); });
  if (!ch.length) return 0;
  Tx.run('count_abc', user, function (tx) { ch.forEach(function (x) { tx.update('mdm.item', x[0], { abc_class: x[1].cls, abc_value: x[1].value }); n++; }); tx.log('mdm.item', '', 'count', 'ABC classes worked out: ' + n + ' items changed'); });
  return n;
}
function apiPcAbc_(p, user) { dtX1_(user); var n = dtPcAbcWrite_(user); var out = apiPcPlan_(p, user); out.changed = n; return out; }
/** Nightly: the classes on the 1st of each month (not 1 April: the new year's ledger is still empty). */
function dtPcNightly_(user) {
  var d = dtDay_();
  if (d.getDate() !== 1 || d.getMonth() === 3) return 'not today';
  return 'ABC: ' + dtPcAbcWrite_(user) + ' items changed';
}
function dtPcDays_(user, cls) { return dtPcNum_(user, cls === 'A' ? 'count.days_a' : cls === 'B' ? 'count.days_b' : 'count.days_c', cls === 'A' ? 30 : cls === 'B' ? 90 : 180); }
/** p: {location_id}: the items held there with their class, last count and how overdue. */
function apiPcPlan_(p, user) {
  dtX1_(user);
  var places = dtPcStockPlaces_(user), loc = p.location_id ? Store.get('mdm.location', p.location_id) : null;
  if (!loc && places.length) loc = Store.get('mdm.location', places[0].id);
  var rows = [], today = dtDay_(), abc = dtPcAbc_(user);
  if (loc) {
    var set = {}; dtPcPlaces_(loc.id).forEach(function (id) { set[id] = true; });
    var held = {}; Store.find('purchase.stock_balance', function (b) { return set[b.location_id] && dtNum_(b.on_hand) > 1e-9; }).forEach(function (b) { held[b.item_id] = (held[b.item_id] || 0) + dtNum_(b.on_hand); });
    var open = {}; Store.find('purchase.physical_count', function (c) { return PC_OPEN_.indexOf(c.status) >= 0; }).forEach(function (c) { dtPcLines_(c).forEach(function (l) { open[l.item_id] = c.count_no; }); });
    Object.keys(held).forEach(function (id) {
      var it = Store.get('mdm.item', id); if (!it || !dtBool_(it.is_stocked)) return;
      var cls = it.abc_class || (abc[id] || {}).cls || 'C', days = dtPcDays_(user, cls), last = it.last_counted_on ? dtDay_(it.last_counted_on) : null;
      var over = last ? Math.round((today - last) / 86400000) - days : 9999;
      rows.push({ id: id, name: it.name, code: it.code || '', uom: it.base_uom || '', cls: cls, value: (abc[id] || {}).value || 0, last: last ? dtYmd_(last) : '', every: days, overdue: over, due: over >= 0, qty: Ledger.r2(held[id]), open: open[id] || '' });
    });
    rows.sort(function (a, b) { return (b.due - a.due) || a.cls.localeCompare(b.cls) || b.overdue - a.overdue || a.name.localeCompare(b.name); });
  }
  var per = dtPcNum_(user, 'count.cycle_per_day', 20);
  return { places: places, location_id: loc ? loc.id : '', rows: rows, perDay: per, today: rows.filter(function (r) { return r.due && !r.open; }).slice(0, per).map(function (r) { return r.id; }),
    canStart: user.can('purchase.physical_count.create'), canAbc: user.can('purchase.physical_count.review') };
}
/** The places a count can start from: active places that hold stock or have places inside that do (not transit…). */
function dtPcStockPlaces_(user) {
  return Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtLocActive_(l) && PC_SKIP_TYPES_.indexOf(l.location_type) < 0 && dtPcPlaces_(l.id).length; })
    .map(function (l) { return { id: l.id, name: dtLocPath_(l.id), kind: l.location_type || '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
}

// ---------------------------------------------------------------- list, start, get
function dtPcRow_(c, names) {
  return { id: c.id, no: c.count_no, kind: c.kind, status: c.status, place: dtLocPath_(c.location_id), scope: c.scope_note || '', blind: dtBool_(c.blind), freeze: dtBool_(c.freeze),
    by: names[c.started_by] || '', at: c.started_at, loss: dtNum_(c.loss_value), gain: dtNum_(c.gain_value) };
}
function apiPcList_(p, user) {
  dtX1_(user);
  var names = dtNames_();
  var all = Store.find('purchase.physical_count', function (c) { return c.company_id === user.companyId && !c.deleted_at; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
  var cats = Store.find('mdm.item_category', function (c) { return !c.deleted_at && c.status !== 'inactive'; }).map(function (c) { return { id: c.id, name: c.name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  return { rows: all.slice(0, 80).map(function (c) { return dtPcRow_(c, names); }), places: dtPcStockPlaces_(user), categories: cats,
    blind: dtPcYes_(user, 'count.blind', 'yes'), freezeFull: dtPcYes_(user, 'count.freeze_full', 'yes'),
    items: Store.find('mdm.item', function (i) { return dtBool_(i.is_stocked) && i.status !== 'inactive' && !i.deleted_at; }).map(function (i) { return { id: i.id, name: i.name, code: i.code || '', uom: i.base_uom || '', cls: i.abc_class || '', batch: Stock.tracked(i), expiry: String(i.tracking) === 'batch_expiry' && user.modules.EXP !== false }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    canStart: user.can('purchase.physical_count.create'), canReview: user.can('purchase.physical_count.review') };
}
function dtPcCatTree_(catId) {
  var kids = {}, out = [], seen = {};
  Store.all('mdm.item_category').forEach(function (c) { if (c.parent_id) (kids[c.parent_id] = kids[c.parent_id] || []).push(c.id); });
  (function walk(id) { if (seen[id]) return; seen[id] = true; out.push(id); (kids[id] || []).forEach(walk); })(catId);
  return out;
}

/** p: {kind, location_id, item_ids?, category_id?, abc_class?, blind?, freeze?, note?, from_plan?} */
function apiPcStart_(p, user) {
  dtX1_(user);
  var kind = p.kind, loc = Store.get('mdm.location', p.location_id), errs = [];
  if (PC_KINDS_.indexOf(kind) < 0) errs.push({ field: 'kind', message: 'Pick what to count' });
  if (!loc || !dtLocActive_(loc) || loc.company_id !== user.companyId) errs.push({ field: 'location_id', message: 'Pick the place to count' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var places = dtPcPlaces_(loc.id), rank = {};
  if (!places.length) throw new DtError('invalid', 'invalid', [{ field: 'location_id', message: loc.name + ' and the places inside it hold no stock' }]);
  places.forEach(function (id, i) { rank[id] = i; });
  var items = dtItemsById_(), want = null, scope = '';
  if (kind !== 'full_count') {
    want = {};
    if (p.item_ids && p.item_ids.length) { p.item_ids.forEach(function (id) { if (items[id] && dtBool_(items[id].is_stocked)) want[id] = true; }); scope = p.from_plan ? 'Cycle plan' : 'Items chosen'; }
    else if (p.category_id) { var cs = dtPcCatTree_(p.category_id); Object.keys(items).forEach(function (id) { if (dtBool_(items[id].is_stocked) && cs.indexOf(items[id].category_id) >= 0) want[id] = true; }); scope = 'Category ' + ((Store.get('mdm.item_category', p.category_id) || {}).name || ''); }
    else if (p.abc_class) {
      var abc = dtPcAbc_(user);
      Object.keys(items).forEach(function (id) { var cl = items[id].abc_class || (abc[id] || {}).cls; if (dtBool_(items[id].is_stocked) && cl === p.abc_class) want[id] = true; });
      scope = 'Class ' + p.abc_class;
    }
    if (!Object.keys(want).length) throw new DtError('invalid', 'invalid', [{ field: 'items', message: 'Pick the items to count' }]);
  }
  // one open count at a time for the same goods in the same places
  var mine = {}; places.forEach(function (id) { mine[id] = true; });
  Store.find('purchase.physical_count', function (c) { return c.company_id === user.companyId && PC_OPEN_.indexOf(c.status) >= 0; }).forEach(function (c) {
    var theirs = dtPcPlaces_(c.location_id); if (!theirs.some(function (id) { return mine[id]; })) return;
    var clash = c.kind === 'full_count' || !want || dtPcLines_(c).some(function (l) { return want[l.item_id]; });
    if (clash) throw new DtError('invalid', 'invalid', [{ field: 'location_id', message: c.count_no + ' is still open for the same goods here: close or cancel it first' }]);
  });
  var bals = Store.find('purchase.stock_balance', function (b) { return mine[b.location_id] && Math.abs(dtNum_(b.on_hand)) > 1e-9 && items[b.item_id] && dtBool_(items[b.item_id].is_stocked) && (!want || want[b.item_id]); });
  var lotNo = function (id) { return id ? (Store.get('purchase.stock_lot', id) || {}).lot_no || '' : ''; };
  bals.sort(function (a, b) { return rank[a.location_id] - rank[b.location_id] || String(items[a.item_id].name).localeCompare(String(items[b.item_id].name)) || lotNo(a.lot_id).localeCompare(lotNo(b.lot_id), undefined, { numeric: true }); });
  var lines = bals.map(function (b) { return { item_id: b.item_id, location_id: b.location_id, lot_id: b.lot_id || '', book: dtNum_(b.on_hand) }; });
  if (want) {
    var has = {}; lines.forEach(function (l) { has[l.item_id] = true; });
    var at = Stock.holds(loc) ? loc.id : places[0];
    Object.keys(want).filter(function (id) { return !has[id]; }).sort(function (a, b) { return String(items[a].name).localeCompare(String(items[b].name)); }).forEach(function (id) { lines.push({ item_id: id, location_id: at, lot_id: '', book: 0 }); });
  }
  if (lines.length > 1500) throw new DtError('invalid', 'invalid', [{ field: 'location_id', message: lines.length + ' lines: count a smaller place (an area or a rack) at a time' }]);
  var blind = p.blind === undefined || p.blind === '' ? dtPcYes_(user, 'count.blind', 'yes') : !!p.blind && String(p.blind) !== 'false';
  var freeze = p.freeze === undefined || p.freeze === '' ? (kind === 'full_count' && dtPcYes_(user, 'count.freeze_full', 'yes')) : !!p.freeze && String(p.freeze) !== 'false';
  var id;
  Tx.run('count_start', user, function (tx) {
    var c = tx.insert('purchase.physical_count', { count_no: Numbers.next(tx, user, 'physical_count', dtDay_()), kind: kind, location_id: loc.id, scope_note: scope, blind: blind, freeze: freeze, status: 'counting',
      started_by: user.id, started_at: new Date(), loss_value: 0, gain_value: 0, note: String(p.note || '').trim(), branch_id: loc.branch_id || user.branchId });
    lines.forEach(function (l, i) {
      var pl = Store.get('mdm.location', l.location_id) || {};
      tx.insert('purchase.physical_count_line', { physical_count_id: c.id, line_no: i + 1, item_id: l.item_id, location_id: l.location_id, lot_id: l.lot_id, book_qty: l.book, found: false, status: 'pending', branch_id: pl.branch_id || c.branch_id });
    });
    tx.log('purchase.physical_count', c.id, 'count', dtOptLabel_(kind) + ' of ' + loc.name + ': ' + lines.length + ' lines' + (freeze ? ', goods frozen' : '') + (blind ? ', blind' : ''));
    id = c.id;
  });
  return apiPcGet_({ id: id }, user);
}

function apiPcGet_(p, user) {
  var c = Store.get('purchase.physical_count', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var names = dtNames_(), items = dtItemsById_(), rev = user.can('purchase.physical_count.review'), hide = dtBool_(c.blind) && !rev;
  var lines = dtPcLines_(c).map(function (l) {
    var it = items[l.item_id] || {}, lot = l.lot_id ? Store.get('purchase.stock_lot', l.lot_id) || {} : null, d = dtPcVar_(l);
    var o = { id: l.id, item: it.name || '', itemId: l.item_id, code: it.code || '', uom: it.base_uom || '', place: dtLocPath_(l.location_id), placeId: l.location_id, lotId: l.lot_id || '',
      batch: lot ? lot.lot_no || '' : l.batch_no || '', expiry: lot && lot.expiry_date ? dtYmd_(lot.expiry_date) : l.expiry_date ? dtYmd_(l.expiry_date) : '', found: dtBool_(l.found),
      status: l.status, counted: l.counted_qty === '' || l.counted_qty == null ? '' : dtNum_(l.counted_qty), by: names[l.counted_by] || '', at: l.counted_at || '', note: l.note || '',
      countedAs: l.status === 'recount' && !rev ? '' : l.counted_as || '', units: dtItemUnits_(it) };   // Drop 9.2.2
    if (l.status === 'recount' && !rev) o.counted = '';
    if (!hide) {
      o.book = dtNum_(l.book_qty); o.diff = l.status === 'counted' ? d : null; o.flag = l.status === 'counted' && dtPcFlag_(user, l);
      if (l.first_qty !== '' && l.first_qty != null) { o.first = dtNum_(l.first_qty); o.firstBy = names[l.first_counted_by] || ''; }   // Drop 19.23
      if (rev && o.diff) { var unit = dtNum_(l.unit_cost) || dtAdjUnit_(user, it, l.location_id, ''); o.value = Ledger.r2(o.diff * unit); }
    }
    return o;
  });
  var left = lines.filter(function (l) { return l.status !== 'counted'; }).length, places = dtPcPlaces_(c.location_id);
  var adj = c.inventory_adjustment_id ? Store.get('purchase.inventory_adjustment', c.inventory_adjustment_id) : null;
  return Object.assign(dtPcRow_(c, names), { version: c.version, note: c.note || '', hideBook: hide, lines: lines, left: left,
    flagged: lines.filter(function (l) { return l.flag; }).length, submittedBy: names[c.submitted_by] || '', submittedAt: c.submitted_at || '', closedBy: names[c.closed_by] || '', closedAt: c.closed_at || '',
    adjustment: adj ? { id: adj.id, no: adj.adj_no, status: adj.status } : null,
    places: places.map(function (id) { return { id: id, name: dtLocPath_(id) }; }),
    items: c.status === 'counting' ? Object.keys(items).map(function (k) { return items[k]; }).filter(function (i) { return dtBool_(i.is_stocked) && i.status !== 'inactive' && !i.deleted_at; })
      .map(function (i) { return { id: i.id, name: i.name, code: i.code || '', batch: Stock.tracked(i), expiry: String(i.tracking) === 'batch_expiry' && user.modules.EXP !== false }; }).sort(function (x, y) { return x.name.localeCompare(y.name); }) : [],
    canCount: c.status === 'counting' && user.can('purchase.physical_count.edit'),
    canReview: c.status === 'in_review' && rev,
    canCancel: (c.status === 'counting' || c.status === 'in_review') && (c.started_by === user.id || rev) });
}

// ---------------------------------------------------------------- counting
/** p: {id, lines: [{id, qty, note}], add: [{item_id, location_id, qty, batch_no?, mfg_date?, expiry_date?, note?}]} */
function apiPcSave_(p, user) {
  dtX1_(user);
  var c = Store.get('purchase.physical_count', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (c.status !== 'counting') throw new DtError('invalid', 'invalid', [{ field: 'status', message: 'This count is ' + dtOptLabel_(c.status).toLowerCase() + ': it takes no more counts' }]);
  var have = {}, byId = {}, errs = [], ups = [], adds = [], items = dtItemsById_(), places = dtPcPlaces_(c.location_id);
  dtPcLines_(c).forEach(function (l) { byId[l.id] = l; have[l.item_id + '|' + l.location_id + '|' + (l.lot_id || '') + '|' + (l.lot_id ? '' : dtLotNo_(l.batch_no))] = true; });
  dtList_(p.lines, 'lines').forEach(function (x) {
    var l = byId[x.id]; if (!l) return;
    var as = '';
    if (x.parts || x.uom) {   // Drop 9.2.2: counted in other units of the item (3 BAG + 12 KGS)
      var n0 = errs.length, qi = dtQtyIn_(items[l.item_id] || {}, x, 'l_' + l.id, errs);
      if (errs.length > n0 || !qi || qi.base == null) return;
      x.qty = qi.base; as = qi.as;
    }
    if (x.qty === '' || x.qty == null) return;
    var q = Number(x.qty);
    if (isNaN(q) || q < 0) { errs.push({ field: 'l_' + l.id, message: (items[l.item_id] || {}).name + ': enter the quantity counted (0 when there is none)' }); return; }
    if (l.status === 'counted' && dtNum_(l.counted_qty) === q && String(x.note || '') === String(l.note || '') && String(l.counted_as || '') === as) return;
    if (l.status === 'recount' && l.first_counted_by === user.id && dtSetting_(user, 'count.recount_other', 'no') === 'yes') { errs.push({ field: 'l_' + l.id, message: (items[l.item_id] || {}).name + ': you counted this first, so someone else counts it again' }); return; }   // Drop 19.23
    ups.push({ l: l, q: q, note: String(x.note || '').trim(), as: as });
  });
  dtList_(p.add, 'add').forEach(function (x, i) {
    if (!x.item_id && (x.qty === '' || x.qty == null)) return;
    var it = items[x.item_id], q = Number(x.qty), f = 'add' + i, as = '';
    if (!it || !dtBool_(it.is_stocked)) { errs.push({ field: f, message: 'Pick a stocked item' }); return; }
    if (x.parts || x.uom) { var n1 = errs.length, qa = dtQtyIn_(it, x, f, errs); if (errs.length > n1) return; q = qa && qa.base != null ? qa.base : NaN; as = qa ? qa.as : ''; }   // Drop 9.2.2
    if (places.indexOf(x.location_id) < 0) { errs.push({ field: f, message: it.name + ': pick a place in this count' }); return; }
    if (isNaN(q) || !(q > 0)) { errs.push({ field: f, message: it.name + ': enter the quantity found' }); return; }
    if (c.kind !== 'full_count' && !Object.keys(byId).some(function (k) { return byId[k].item_id === it.id; })) { errs.push({ field: f, message: it.name + ' is not in this count' }); return; }
    var lotId = '', no = '';
    if (Stock.tracked(it) && x.batch_no) {
      no = dtLotNo_(x.batch_no); var lot = dtLotFind_(null, it.id, no);
      if (lot) lotId = lot.id; else { var e0 = errs.length; dtLotCheck_(user, it, x, f, errs); if (errs.length > e0) return; }
    }
    var k = it.id + '|' + x.location_id + '|' + lotId + '|' + (lotId ? '' : no);
    if (have[k]) { errs.push({ field: f, message: it.name + (no ? ' batch ' + no : '') + ' is on the list already for that place: enter it there' }); return; }
    have[k] = true;
    adds.push({ it: it, loc: x.location_id, q: q, lotId: lotId, no: lotId ? '' : no, mfg: x.mfg_date || '', exp: x.expiry_date || '', note: String(x.note || '').trim(), as: as });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (ups.length || adds.length) Tx.run('count_save', user, function (tx) {
    var now = new Date(), n = dtPcLines_(c).length;
    ups.forEach(function (u) { tx.update('purchase.physical_count_line', u.l.id, { counted_qty: u.q, counted_as: u.as, book_qty: dtPcBook_(u.l.item_id, u.l.location_id, u.l.lot_id), counted_by: user.id, counted_at: now, status: 'counted', note: u.note }); });
    adds.forEach(function (a) {
      var pl = Store.get('mdm.location', a.loc) || {};
      tx.insert('purchase.physical_count_line', { physical_count_id: c.id, line_no: ++n, item_id: a.it.id, location_id: a.loc, lot_id: a.lotId, batch_no: a.no, mfg_date: a.mfg ? dtDay_(a.mfg) : '', expiry_date: a.exp ? dtDay_(a.exp) : '',
        book_qty: dtPcBook_(a.it.id, a.loc, a.lotId), counted_qty: a.q, counted_as: a.as, counted_by: user.id, counted_at: now, found: true, status: 'counted', note: a.note, branch_id: pl.branch_id || c.branch_id });
    });
  });
  return apiPcGet_({ id: c.id }, user);
}
function apiPcSubmit_(p, user) {
  dtX1_(user);
  var c = Store.get('purchase.physical_count', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (c.status !== 'counting') throw new DtError('invalid', 'invalid', [{ field: 'status', message: 'This count was sent already' }]);
  var left = dtPcLines_(c).filter(function (l) { return l.status !== 'counted'; });
  if (left.length) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: left.length + ' lines are not counted yet: enter 0 where there is none' }]);
  Tx.run('count_submit', user, function (tx) {
    tx.update('purchase.physical_count', c.id, { status: 'in_review', submitted_by: user.id, submitted_at: new Date() }, p.version);
    tx.log('purchase.physical_count', c.id, 'count', 'Sent for checking');
    dtUsersWith_(user, 'purchase.physical_count.review').forEach(function (u) {
      if (u.id !== user.id) dtNotify_(tx, u.id, 'Stock count ' + c.count_no + ' (' + dtLocPath_(c.location_id) + ') is ready to check', 'counts|purchase.physical_count|' + c.id);
    });
  });
  return apiPcGet_({ id: c.id }, user);
}
// ---------------------------------------------------------------- review
function apiPcRecount_(p, user) {
  dtX1_(user);
  var c = Store.get('purchase.physical_count', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (c.status !== 'in_review') throw new DtError('invalid', 'invalid', [{ field: 'status', message: 'Only a count being checked can be counted again' }]);
  var ids = {}; dtList_(p.line_ids, 'line_ids').forEach(function (id) { ids[id] = true; });
  var lines = dtPcLines_(c).filter(function (l) { return ids[l.id]; });
  if (!lines.length) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: 'Tick the lines to count again' }]);
  Tx.run('count_recount', user, function (tx) {
    lines.forEach(function (l) { tx.update('purchase.physical_count_line', l.id, { first_qty: l.first_qty !== '' && l.first_qty != null ? l.first_qty : l.counted_qty, first_counted_by: l.first_counted_by || l.counted_by || '', counted_qty: '', counted_by: '', counted_at: '', status: 'recount' }); });
    tx.update('purchase.physical_count', c.id, { status: 'counting', submitted_by: '', submitted_at: '' }, p.version);
    tx.log('purchase.physical_count', c.id, 'count', 'Count again: ' + lines.length + ' lines' + (p.note ? ' · ' + p.note : ''));
    if (c.submitted_by && c.submitted_by !== user.id) dtNotify_(tx, c.submitted_by, 'Stock count ' + c.count_no + ': count ' + lines.length + ' lines again', 'counts|purchase.physical_count|' + c.id);
  });
  return apiPcGet_({ id: c.id }, user);
}

/** p: {id, version, note}. The differences go to one stock adjustment; none: the count simply closes. */
function apiPcClose_(p, user) {
  dtX1_(user);
  var c = Store.get('purchase.physical_count', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (c.status !== 'in_review') throw new DtError('invalid', 'invalid', [{ field: 'status', message: 'Only a count being checked can be closed' }]);
  if (p.version != null && p.version !== '' && Number(p.version) !== Number(c.version)) throw new DtError('changed', 'msg.record_changed');
  var lines = dtPcLines_(c), note = String(p.note || '').trim();
  if (lines.some(function (l) { return l.status !== 'counted'; })) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: 'Some lines are not counted yet' }]);
  var diffs = lines.filter(function (l) { return Math.abs(dtPcVar_(l)) > 1e-9; });
  if (!diffs.length) {
    Tx.run('count_close', user, function (tx) { dtPcClosed_(tx, user, c, lines, { loss: 0, gain: 0 }); tx.log('purchase.physical_count', c.id, 'count', 'Closed: no difference' + (note ? ' · ' + note : '')); });
    return apiPcGet_({ id: c.id }, user);
  }
  if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say what you found (the differences go to a stock adjustment)' }]);
  var adjLines = diffs.map(function (l) {
    var d = dtPcVar_(l);
    return d < 0 ? { item_id: l.item_id, location_id: l.location_id, direction: 'out', qty: -d, reason: 'count_correction', lot_id: l.lot_id || '' }
      : { item_id: l.item_id, location_id: l.location_id, direction: 'in', qty: d, reason: 'count_correction', lot_id: l.lot_id || '', batch_no: l.lot_id ? '' : l.batch_no || '', mfg_date: l.mfg_date || '', expiry_date: l.expiry_date || '', unit_cost: '' };
  });
  var out = apiAdjustSave_({ note: 'Stock count ' + c.count_no + ': ' + note, evidence_ref: c.count_no, lines: adjLines, _countId: c.id, _inTx: function (tx, a, needs, rows) {
    rows.forEach(function (r, i) { tx.update('purchase.physical_count_line', diffs[i].id, { variance_qty: dtPcVar_(diffs[i]), unit_cost: dtNum_(r.unit_cost) || (dtNum_(r.qty) ? Math.round(Math.abs(dtNum_(r.value)) / dtNum_(r.qty) * 1e6) / 1e6 : 0), variance_value: dtNum_(r.value) }); });
    if (needs) {
      var est = rows.reduce(function (s, r) { var v = dtNum_(r.value); return v < 0 ? { loss: s.loss - v, gain: s.gain } : { loss: s.loss, gain: s.gain + v }; }, { loss: 0, gain: 0 });
      tx.update('purchase.physical_count', c.id, { status: 'adjusting', inventory_adjustment_id: a.id, closed_by: user.id, loss_value: Ledger.r2(est.loss), gain_value: Ledger.r2(est.gain) }, p.version);
      tx.log('purchase.physical_count', c.id, 'count', 'Differences sent as ' + a.adj_no + ', waiting for approval · ' + note);
    } else {
      tx.update('purchase.physical_count', c.id, { inventory_adjustment_id: a.id }, p.version);
      dtPcClosed_(tx, user, c, lines, { loss: dtNum_(a.loss_value), gain: dtNum_(a.gain_value) });
      tx.log('purchase.physical_count', c.id, 'count', 'Closed; differences posted as ' + a.adj_no + ' · ' + note);
    }
  } }, user);
  var g = apiPcGet_({ id: c.id }, user); g.waitingFor = out.waitingFor || null; return g;
}
function dtPcClosed_(tx, user, c, lines, v) {
  tx.update('purchase.physical_count', c.id, { status: 'closed', closed_by: c.closed_by || user.id, closed_at: new Date(), loss_value: Ledger.r2(v.loss), gain_value: Ledger.r2(v.gain) });
  var today = dtDay_(), seen = {};
  (lines || dtPcLines_(c)).forEach(function (l) { if (seen[l.item_id]) return; seen[l.item_id] = true; tx.update('mdm.item', l.item_id, { last_counted_on: today }); });
}
/** Called when the count's adjustment is decided or withdrawn (Stores.gs). */
function dtPcAfterAdj_(tx, user, a, outcome, ch) {
  var c = Store.find('purchase.physical_count', function (x) { return x.inventory_adjustment_id === a.id; })[0]; if (!c || c.status !== 'adjusting') return;
  if (outcome === 'posted') {
    dtPcClosed_(tx, user, Object.assign({}, c), null, { loss: dtNum_((ch || {}).loss_value), gain: dtNum_((ch || {}).gain_value) });
    tx.log('purchase.physical_count', c.id, 'count', 'Closed: ' + a.adj_no + ' approved');
  } else {
    tx.update('purchase.physical_count', c.id, { status: 'in_review', inventory_adjustment_id: '', closed_by: '', loss_value: 0, gain_value: 0 });
    tx.log('purchase.physical_count', c.id, 'count', 'Back to checking: ' + a.adj_no + ' ' + outcome);
    if (c.closed_by && c.closed_by !== user.id) dtNotify_(tx, c.closed_by, 'Stock count ' + c.count_no + ': the adjustment was ' + outcome + '; the count is back with you', 'counts|purchase.physical_count|' + c.id);
  }
}
function apiPcCancel_(p, user) {
  dtX1_(user);
  var c = Store.get('purchase.physical_count', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (['counting', 'in_review'].indexOf(c.status) < 0) throw new DtError('invalid', 'invalid', [{ field: 'status', message: 'This count cannot be cancelled now' }]);
  if (c.started_by !== user.id && !user.can('purchase.physical_count.review')) throw new DtError('no_access', 'msg.no_access');
  var why = String(p.reason || '').trim();
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why it is cancelled' }]);
  Tx.run('count_cancel', user, function (tx) {
    tx.update('purchase.physical_count', c.id, { status: 'cancelled', note: (c.note ? c.note + ' · ' : '') + 'Cancelled: ' + why, closed_by: user.id, closed_at: new Date() }, p.version);
    tx.log('purchase.physical_count', c.id, 'cancel', why);
  });
  return apiPcGet_({ id: c.id }, user);
}
