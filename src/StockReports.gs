/**
 * Drop 9.6 (design work/drop9/wms-design.md, stage 9.6): the Stores dashboard, the daily stores report by e-mail and the stock
 * reports of §2.12, kept as registers 13.01–13.10 (Registers.gs lists them; their filters are as on, item, place, category, days).
 * Stock value is worked from the stock ledger: Σ (in − out) × the unit cost each movement carried, so it agrees with the books.
 * The ledger files read are those kept in this DigiTrans (the current and earlier years' files that Store reads).
 */
var STOCKREP_ACTIONS = {
  'stores.dashboard': { p: 'purchase.stock_balance.report', fn: function (p, u) { return apiStoresDashboard_(p, u); } },
  'stores.report': { p: 'purchase.stock_balance.report', fn: function (p, u) { return dtStoresReport_(u, p.date ? dtYmd_(p.date) : dtYmd_(dtAddDays_(dtDay_(), -1))); } }
};
var SR_USE_TYPES_ = ['issue_production', 'issue_internal', 'issue_service', 'dispatch', 'job_work_out', 'scrap'];
var SR_AGE_ = [[30, '0–30 days'], [60, '31–60 days'], [90, '61–90 days'], [180, '91–180 days'], [1e9, 'Over 180 days']];

/* ---------------------------------------------------------------- helpers */
function dtSrEnd_(ymd) { return new Date(ymd + 'T23:59:59+05:30'); }
function dtSrDays_(a, b) { return Math.floor((new Date(dtYmd_(b) + 'T00:00:00+05:30') - new Date(dtYmd_(a) + 'T00:00:00+05:30')) / 86400000); }
function dtSrLocs_() { var o = {}; Store.all('mdm.location').forEach(function (l) { o[l.id] = l; }); return o; }
/** A place's name with the places it sits in: Main store › Rack A › Bin 3. */
function dtSrPath_(locs, id) {
  var out = [], l = locs[id], n = 0;
  while (l && n++ < 6) { out.unshift(l.name || l.code || ''); l = l.parent_id ? locs[l.parent_id] : null; }
  return out.join(' › ');
}
/** The filter on items: one item, a category (and its sub-categories), or all stocked items. */
function dtSrItemOk_(f) {
  var cats = null;
  if (f.cat) { cats = {}; cats[f.cat] = true; var all = Store.all('mdm.item_category'), grew = true; while (grew) { grew = false; all.forEach(function (c) { if (c.parent_id && cats[c.parent_id] && !cats[c.id]) { cats[c.id] = true; grew = true; } }); } }
  return function (it) { return !!it && (!f.item || it.id === f.item) && (!cats || cats[it.item_category_id]); };
}
function dtSrLocOk_(f) { if (!f.loc) return function () { return true; }; var s = {}; s[f.loc] = true; Stock._inside(f.loc).forEach(function (id) { s[id] = true; }); return function (id) { return !!s[id]; }; }
/** Ledger rows up to the end of a day, for the items and places asked. */
function dtSrLedger_(f, toYmd) {
  var items = dtItemsById_(), itemOk = dtSrItemOk_(f), locOk = dtSrLocOk_(f), end = dtSrEnd_(toYmd);
  return Store.find('purchase.stock_ledger', function (r) { return !r.deleted_at && new Date(r.movement_date) <= end && itemOk(items[r.item_id]) && locOk(r.location_id); });
}
/** Reports 8 (from the Purchase & Stores app's pass 8): the value a ledger row moved: its own value (a revaluation by landed cost, freight or
 * a rate difference moves value with no quantity and unit cost 0), else quantity × unit cost for rows written without one. */
function dtSrValue_(r) { return r.value !== '' && r.value != null ? dtNum_(r.value) : (dtNum_(r.qty_in) - dtNum_(r.qty_out)) * dtNum_(r.unit_cost); }
/** Quantity and value per item from ledger rows. */
function dtSrHoldings_(rows) {
  var h = {};
  rows.forEach(function (r) {
    var x = h[r.item_id] = h[r.item_id] || { qty: 0, value: 0 }, q = dtNum_(r.qty_in) - dtNum_(r.qty_out);
    x.qty += q; x.value += dtSrValue_(r);
  });
  Object.keys(h).forEach(function (k) { h[k].qty = Math.round(h[k].qty * 1e4) / 1e4; h[k].value = Ledger.r2(h[k].value); });
  return h;
}
function dtSrCatNames_() { var o = {}; Store.all('mdm.item_category').forEach(function (c) { o[c.id] = c.name; }); return o; }
/** Stock held now per batch: {lot_id: {qty, value}} from the running balances. */
function dtSrLotHeld_(f) {
  var items = dtItemsById_(), itemOk = dtSrItemOk_(f || {}), locOk = dtSrLocOk_(f || {}), out = {};
  // Reports 8: as on an earlier day, from the stock ledger up to that day (before, today's batches were shown for any day asked)
  if (f && f.to && dtYmd_(f.to) < dtYmd_(dtDay_())) {
    dtSrLedger_(f, dtYmd_(f.to)).forEach(function (r) {
      if (!r.lot_id) return;
      var x = out[r.lot_id] = out[r.lot_id] || { qty: 0, value: 0, locs: {}, at: {} }, q = dtNum_(r.qty_in) - dtNum_(r.qty_out);
      x.qty += q; x.value += dtSrValue_(r); x.at[r.location_id] = (x.at[r.location_id] || 0) + q;
    });
    Object.keys(out).forEach(function (k) {
      var x = out[k]; x.qty = Math.round(x.qty * 1e4) / 1e4; x.value = Ledger.r2(x.value);
      Object.keys(x.at).forEach(function (l) { if (x.at[l] > 1e-9) x.locs[l] = true; }); delete x.at;
      if (x.qty <= 1e-9) delete out[k];
    });
    return out;
  }
  Store.find('purchase.stock_balance', function (b) { return b.lot_id && dtNum_(b.on_hand) > 1e-9 && itemOk(items[b.item_id]) && locOk(b.location_id); }).forEach(function (b) {
    var x = out[b.lot_id] = out[b.lot_id] || { qty: 0, value: 0, locs: {} }; x.qty += dtNum_(b.on_hand); x.value += dtNum_(b.value); x.locs[b.location_id] = true;
  });
  return out;
}
function dtSrDocNo_(table, id) {
  if (!table || !id) return '';
  var r = null; try { r = Store.get(table, id); } catch (e) { r = null; }
  if (!r) return '';
  var k = Object.keys(r).filter(function (x) { return /_no$/.test(x) && r[x] && x !== 'batch_no' && x !== 'lot_no' && x !== 'vendor_bill_no'; })[0];
  return k ? String(r[k]) : '';
}

/* ---------------------------------------------------------------- the stock reports (registers 13.01–13.10) */
var STOCK_REG_FN_ = {
  /** 13.01 Stock valuation on a date. */
  valuation: function (f) {
    var as = dtYmd_(f.to), h = dtSrHoldings_(dtSrLedger_(f, as)), items = dtItemsById_(), cats = dtSrCatNames_();
    var rows = Object.keys(h).filter(function (k) { return Math.abs(h[k].qty) > 1e-9 || Math.abs(h[k].value) > 0.005; }).map(function (k) {
      var it = items[k] || {}, x = h[k];
      return { code: it.code, item: it.name, category: cats[it.item_category_id] || '', uom: it.base_uom, qty: x.qty, rate: x.qty ? Math.round(x.value / x.qty * 100) / 100 : 0, value: x.value };
    }).sort(function (a, b) { return b.value - a.value; });
    return { columns: [C_('code', 'Code'), C_('item', 'Item'), C_('category', 'Category'), C_('uom', 'Unit'), C_('qty', 'Quantity', 'num'), C_('rate', 'Average cost', 'num'), C_('value', 'Value', 'money')], rows: rows, note: 'As on ' + as };
  },
  /** 13.02 Stock ageing by receipt: what is held, split by how long ago it came in (the latest receipts are taken to be what is left). */
  ageing: function (f) {
    var as = dtYmd_(f.to), led = dtSrLedger_(f, as), h = dtSrHoldings_(led), items = dtItemsById_(), ins = {};
    led.forEach(function (r) { if (dtNum_(r.qty_in) > 0 && ['transfer_in'].indexOf(r.movement_type) < 0) (ins[r.item_id] = ins[r.item_id] || []).push(r); });
    var rows = Object.keys(h).filter(function (k) { return h[k].qty > 1e-9; }).map(function (k) {
      var it = items[k] || {}, x = h[k], left = x.qty, avg = x.value / x.qty, row = { item: it.name, uom: it.base_uom, qty: x.qty, value: x.value, b0: 0, b1: 0, b2: 0, b3: 0, b4: 0 };
      (ins[k] || []).sort(function (a, b) { return new Date(b.movement_date) - new Date(a.movement_date); }).forEach(function (r) {
        if (left <= 1e-9) return;
        var q = Math.min(left, dtNum_(r.qty_in)), age = dtSrDays_(r.movement_date, as), i = 0;
        while (age > SR_AGE_[i][0]) i++;
        row['b' + i] += q * avg; left -= q;
      });
      if (left > 1e-9) row.b4 += left * avg;   // no receipt found for it in the files kept: counted as oldest
      for (var i = 0; i < 5; i++) row['b' + i] = Ledger.r2(row['b' + i]);
      return row;
    }).sort(function (a, b) { return b.b4 + b.b3 - (a.b4 + a.b3); });
    return { columns: [C_('item', 'Item'), C_('uom', 'Unit'), C_('qty', 'Quantity', 'num'), C_('value', 'Value', 'money')].concat(SR_AGE_.map(function (a, i) { return C_('b' + i, a[1], 'money'); })), rows: rows, note: 'As on ' + as };
  },
  /** 13.03 Stock ageing by expiry: batches held, by how long they have left. */
  expiry_ageing: function (f) {
    var as = dtYmd_(f.to), held = dtSrLotHeld_(f), items = dtItemsById_();
    var rows = Object.keys(held).map(function (id) {
      var l = Store.get('purchase.stock_lot', id) || {}, it = items[l.item_id] || {}, x = held[id], days = l.expiry_date ? dtSrDays_(as, l.expiry_date) : null;
      var band = days === null ? 'No expiry' : days < 0 ? 'Expired' : days <= 30 ? '0–30 days' : days <= 90 ? '31–90 days' : days <= 180 ? '91–180 days' : 'Over 180 days';
      return { item: it.name, batch: l.lot_no, expiry: l.expiry_date || '', days: days === null ? '' : days, band: band, status: l.status, qty: Math.round(x.qty * 1e4) / 1e4, value: Ledger.r2(x.value) };
    }).sort(function (a, b) { return (a.days === '' ? 1e9 : a.days) - (b.days === '' ? 1e9 : b.days); });
    return { columns: [C_('item', 'Item'), C_('batch', 'Batch'), C_('expiry', 'Expiry', 'date'), C_('days', 'Days left', 'num'), C_('band', 'Band'), C_('status', 'Status', 'status'), C_('qty', 'Quantity', 'num'), C_('value', 'Value', 'money')], rows: rows };
  },
  /** 13.04 Slow- and non-moving stock: held, and not used for the days set (stock.slow_days, stock.non_moving_days). */
  slow: function (f, user) {
    var as = dtYmd_(f.to), slow = dtPSetting_(user, 'stock.slow_days', 90), dead = dtPSetting_(user, 'stock.non_moving_days', 180);
    var led = dtSrLedger_(f, as), h = dtSrHoldings_(led), items = dtItemsById_(), last = {}, first = {};
    led.forEach(function (r) {
      var d = dtYmd_(r.movement_date);
      if (SR_USE_TYPES_.indexOf(r.movement_type) >= 0 && dtNum_(r.qty_out) > 0 && (!last[r.item_id] || d > last[r.item_id])) last[r.item_id] = d;
      if (dtNum_(r.qty_in) > 0 && (!first[r.item_id] || d < first[r.item_id])) first[r.item_id] = d;
    });
    var rows = [];
    Object.keys(h).forEach(function (k) {
      if (h[k].qty <= 1e-9) return;
      var since = last[k] || first[k], days = since ? dtSrDays_(since, as) : 0;
      if (days < slow) return;
      var it = items[k] || {};
      rows.push({ item: it.name, uom: it.base_uom, qty: h[k].qty, value: h[k].value, last: last[k] || '', days: days, kind: days >= dead ? 'non_moving' : 'slow' });
    });
    return { columns: [C_('item', 'Item'), C_('uom', 'Unit'), C_('qty', 'Quantity', 'num'), C_('value', 'Value', 'money'), C_('last', 'Last used', 'date'), C_('days', 'Days since', 'num'), C_('kind', 'Class', 'status')],
      rows: rows.sort(function (a, b) { return b.days - a.days; }), note: 'Slow after ' + slow + ' days, non-moving after ' + dead + ' (Settings)' };
  },
  /** 13.05 ABC by usage value and XYZ by how steady the monthly usage is, over the 12 months to the date. */
  abc_xyz: function (f, user) {
    var as = dtYmd_(f.to), end = dtSrEnd_(as), start = new Date(end.getTime() - 365 * 86400000), items = dtItemsById_(), itemOk = dtSrItemOk_(f);
    var use = {}, months = {}, keys = [];
    for (var m = 0; m < 12; m++) { var d = new Date(end.getFullYear(), end.getMonth() - m, 1); keys.push(Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM')); }
    Store.find('purchase.stock_ledger', function (r) { var t = new Date(r.movement_date); return SR_USE_TYPES_.indexOf(r.movement_type) >= 0 && dtNum_(r.qty_out) > 0 && t > start && t <= end && itemOk(items[r.item_id]); }).forEach(function (r) {
      use[r.item_id] = (use[r.item_id] || 0) + dtNum_(r.qty_out) * dtNum_(r.unit_cost);
      var mk = dtYmd_(r.movement_date).slice(0, 7), x = months[r.item_id] = months[r.item_id] || {}; x[mk] = (x[mk] || 0) + dtNum_(r.qty_out);
    });
    var held = dtSrHoldings_(dtSrLedger_(f, as)), ids = Object.keys(use).concat(Object.keys(held).filter(function (k) { return !use[k] && held[k].qty > 1e-9; }));
    var total = Object.keys(use).reduce(function (s, k) { return s + use[k]; }, 0), aPct = dtPSetting_(user, 'count.abc_a_pct', 80), bPct = dtPSetting_(user, 'count.abc_b_pct', 95), cum = 0;
    var rows = ids.sort(function (a, b) { return (use[b] || 0) - (use[a] || 0); }).map(function (k) {
      var v = use[k] || 0, before = cum; cum += v;
      var abc = !v ? 'C' : total && before / total * 100 < aPct ? 'A' : total && before / total * 100 < bPct ? 'B' : 'C';
      var q = keys.map(function (mk) { return (months[k] || {})[mk] || 0; }), mean = q.reduce(function (s, x) { return s + x; }, 0) / 12;
      var sd = Math.sqrt(q.reduce(function (s, x) { return s + (x - mean) * (x - mean); }, 0) / 12), cv = mean ? sd / mean : null;
      var xyz = cv === null ? 'Z' : cv <= 0.5 ? 'X' : cv <= 1 ? 'Y' : 'Z', it = items[k] || {};
      return { item: it.name, usage: Ledger.r2(v), share: total ? Math.round(v / total * 1000) / 10 : 0, abc: abc, monthsUsed: q.filter(function (x) { return x > 0; }).length, cv: cv === null ? '' : Math.round(cv * 100) / 100, xyz: xyz, cls: abc + xyz };
    });
    return { columns: [C_('item', 'Item'), C_('usage', 'Usage value', 'money'), C_('share', 'Share %', 'pct'), C_('abc', 'ABC'), C_('monthsUsed', 'Months used', 'num'), C_('cv', 'Variation', 'num'), C_('xyz', 'XYZ'), C_('cls', 'Class')], rows: rows,
      note: 'A: the items making the first ' + aPct + ' % of usage value, B: up to ' + bPct + ' %. X: steady month to month (variation up to 0.5), Y: up to 1, Z: irregular or none' };
  },
  /** 13.06 Item movement history: every movement of one item in the period, with the running balance. */
  movements: function (f) {
    if (!f.item) return { columns: [C_('date', 'Date', 'date')], rows: [], note: 'Pick an item' };
    var locs = dtSrLocs_(), locOk = dtSrLocOk_(f), from = f.from, to = dtSrEnd_(dtYmd_(f.to));
    var all = Store.find('purchase.stock_ledger', function (r) { return r.item_id === f.item && !r.deleted_at && locOk(r.location_id) && new Date(r.movement_date) <= to; })
      .sort(function (a, b) { return new Date(a.movement_date) - new Date(b.movement_date) || String(a.created_at).localeCompare(String(b.created_at)); });
    var bal = 0, rows = [], open = 0;
    all.forEach(function (r) {
      var q = dtNum_(r.qty_in) - dtNum_(r.qty_out); bal += q;
      if (new Date(r.movement_date) < from) { open = bal; return; }
      var lot = r.lot_id ? Store.get('purchase.stock_lot', r.lot_id) : null;
      rows.push({ date: r.movement_date, type: r.movement_type, place: dtSrPath_(locs, r.location_id), batch: lot ? lot.lot_no : '', qin: dtNum_(r.qty_in) || '', qout: dtNum_(r.qty_out) || '',
        balance: Math.round(bal * 1e4) / 1e4, cost: dtNum_(r.unit_cost), value: Ledger.r2(dtSrValue_(r)), doc: dtSrDocNo_(r.source_table, r.source_id) });
    });
    var it = Store.get('mdm.item', f.item) || {};
    return { columns: [C_('date', 'Date', 'date'), C_('type', 'Movement', 'status'), C_('place', 'Place'), C_('batch', 'Batch'), C_('qin', 'In', 'num'), C_('qout', 'Out', 'num'), C_('balance', 'Balance', 'num'), C_('cost', 'Unit cost', 'num'), C_('value', 'Value', 'money'), C_('doc', 'Document')],
      rows: rows, note: (it.name || '') + ' · opening ' + (Math.round(open * 1e4) / 1e4) + ' ' + (it.base_uom || '') };
  },
  /** 13.07 Batch-wise stock: each batch held, by place. */
  batches: function (f) {
    var items = dtItemsById_(), itemOk = dtSrItemOk_(f), locOk = dtSrLocOk_(f), locs = dtSrLocs_(), lots = {};
    var rows = Store.find('purchase.stock_balance', function (b) { return b.lot_id && Math.abs(dtNum_(b.on_hand)) > 1e-9 && itemOk(items[b.item_id]) && locOk(b.location_id); }).map(function (b) {
      var l = lots[b.lot_id] = lots[b.lot_id] || Store.get('purchase.stock_lot', b.lot_id) || {}, it = items[b.item_id] || {};
      return { item: it.name, batch: l.lot_no, place: dtSrPath_(locs, b.location_id), mfg: l.mfg_date || '', expiry: l.expiry_date || '', status: l.status, qty: dtNum_(b.on_hand), reserved: dtNum_(b.reserved), value: dtNum_(b.value) };
    }).sort(function (a, b) { return String(a.item).localeCompare(String(b.item)) || String(a.expiry || '9').localeCompare(String(b.expiry || '9')); });
    return { columns: [C_('item', 'Item'), C_('batch', 'Batch'), C_('place', 'Place'), C_('mfg', 'Made on', 'date'), C_('expiry', 'Expiry', 'date'), C_('status', 'Status', 'status'), C_('qty', 'Quantity', 'num'), C_('reserved', 'Reserved', 'num'), C_('value', 'Value', 'money')], rows: rows };
  },
  /** 13.08 Place-wise stock: what each place holds. */
  places: function (f) {
    var items = dtItemsById_(), itemOk = dtSrItemOk_(f), locOk = dtSrLocOk_(f), locs = dtSrLocs_();
    var rows = Store.find('purchase.stock_balance', function (b) { return Math.abs(dtNum_(b.on_hand)) > 1e-9 && itemOk(items[b.item_id]) && locOk(b.location_id); }).map(function (b) {
      var it = items[b.item_id] || {}, l = b.lot_id ? Store.get('purchase.stock_lot', b.lot_id) : null;
      return { place: dtSrPath_(locs, b.location_id), item: it.name, batch: l ? l.lot_no : '', uom: it.base_uom, qty: dtNum_(b.on_hand), reserved: dtNum_(b.reserved), value: dtNum_(b.value) };
    }).sort(function (a, b) { return a.place.localeCompare(b.place) || String(a.item).localeCompare(String(b.item)); });
    return { columns: [C_('place', 'Place'), C_('item', 'Item'), C_('batch', 'Batch'), C_('uom', 'Unit'), C_('qty', 'Quantity', 'num'), C_('reserved', 'Reserved', 'num'), C_('value', 'Value', 'money')], rows: rows };
  },
  /** 13.09 Near expiry: batches held that expire within the days asked (Settings: batch.expiry_warn_days), and those already expired. */
  near_expiry: function (f, user) {
    var as = dtYmd_(f.to), within = f.days ? dtNum_(f.days) : dtPSetting_(user, 'batch.expiry_warn_days', 30), held = dtSrLotHeld_(f), items = dtItemsById_(), locs = dtSrLocs_();
    var rows = Object.keys(held).map(function (id) {
      var l = Store.get('purchase.stock_lot', id) || {}; if (!l.expiry_date) return null;
      var days = dtSrDays_(as, l.expiry_date); if (days > within) return null;
      var x = held[id];
      return { item: (items[l.item_id] || {}).name, batch: l.lot_no, expiry: l.expiry_date, days: days, places: Object.keys(x.locs).map(function (k) { return dtSrPath_(locs, k); }).join(', '), status: l.status, qty: Math.round(x.qty * 1e4) / 1e4, value: Ledger.r2(x.value) };
    }).filter(Boolean).sort(function (a, b) { return a.days - b.days; });
    return { columns: [C_('item', 'Item'), C_('batch', 'Batch'), C_('expiry', 'Expiry', 'date'), C_('days', 'Days left', 'num'), C_('places', 'Where'), C_('status', 'Status', 'status'), C_('qty', 'Quantity', 'num'), C_('value', 'Value', 'money')], rows: rows, note: 'Within ' + within + ' days of ' + as };
  },
  /** 13.10 Over-stock: usable stock above the most to keep. */
  over_stock: function (f) {
    var items = dtItemsById_(), itemOk = dtSrItemOk_(f), q = {}, v = {};
    Store.find('purchase.stock_balance', function (b) { return dtUsableLoc_(b.location_id); }).forEach(function (b) { q[b.item_id] = (q[b.item_id] || 0) + dtNum_(b.on_hand); v[b.item_id] = (v[b.item_id] || 0) + dtNum_(b.value); });
    var rows = Object.keys(items).map(function (k) {
      var it = items[k], max = dtNum_(it.max_stock), have = q[k] || 0;
      if (!itemOk(it) || !(max > 0) || have <= max + 1e-9) return null;
      var avg = have ? (v[k] || 0) / have : 0;
      return { item: it.name, uom: it.base_uom, qty: Math.round(have * 1e4) / 1e4, max: max, excess: Math.round((have - max) * 1e4) / 1e4, value: Ledger.r2((have - max) * avg) };
    }).filter(Boolean).sort(function (a, b) { return b.value - a.value; });
    return { columns: [C_('item', 'Item'), C_('uom', 'Unit'), C_('qty', 'In stock', 'num'), C_('max', 'Most to keep', 'num'), C_('excess', 'Above it', 'num'), C_('value', 'Value above it', 'money')], rows: rows };
  }
};

/* ---------------------------------------------------------------- the Stores dashboard */
function apiStoresDashboard_(p, user) {
  var today = dtYmd_(new Date()), items = dtItemsById_(), cats = dtSrCatNames_(), warn = dtPSetting_(user, 'batch.expiry_warn_days', 30);
  var val = {}, qty = {};
  Store.find('purchase.stock_balance', function (b) { return Math.abs(dtNum_(b.on_hand)) > 1e-9; }).forEach(function (b) { val[b.item_id] = (val[b.item_id] || 0) + dtNum_(b.value); qty[b.item_id] = (qty[b.item_id] || 0) + dtNum_(b.on_hand); });
  var stockValue = Ledger.r2(Object.keys(val).reduce(function (s, k) { return s + val[k]; }, 0));
  var alerts = typeof dtStockAlertList_ === 'function' ? dtStockAlertList_(user) : [];
  var held = dtSrLotHeld_({}), expiring = { n: 0, value: 0 }, expired = { n: 0, value: 0 }, onHold = 0, weeks = [];
  for (var w = 0; w < 12; w++) weeks.push({ from: dtYmd_(dtAddDays_(dtDay_(), w * 7)), value: 0 });
  Object.keys(held).forEach(function (id) {
    var l = Store.get('purchase.stock_lot', id) || {}, x = held[id];
    if (['quarantine', 'on_hold'].indexOf(l.status) >= 0) onHold++;
    if (!l.expiry_date) return;
    var days = dtSrDays_(today, l.expiry_date);
    if (days < 0) { expired.n++; expired.value += x.value; }
    else { if (days <= warn) { expiring.n++; expiring.value += x.value; } var wi = Math.floor(days / 7); if (wi < 12) weeks[wi].value += x.value; }
  });
  // movements of the last 30 days: value in and out per day
  var since = dtAddDays_(dtDay_(), -29), trend = [], byDay = {};
  for (var d = 0; d < 30; d++) { var k = dtYmd_(dtAddDays_(since, d)); byDay[k] = { day: k, in: 0, out: 0 }; trend.push(byDay[k]); }
  Store.find('purchase.stock_ledger', function (r) { return new Date(r.movement_date) >= since && ['transfer_in', 'transfer_out'].indexOf(r.movement_type) < 0; }).forEach(function (r) {
    var x = byDay[dtYmd_(r.movement_date)]; if (!x) return;
    x.in += dtNum_(r.qty_in) * dtNum_(r.unit_cost); x.out += dtNum_(r.qty_out) * dtNum_(r.unit_cost);
  });
  trend.forEach(function (x) { x.in = Ledger.r2(x.in); x.out = Ledger.r2(x.out); });
  var byCat = {}; Object.keys(val).forEach(function (k) { var c = cats[(items[k] || {}).item_category_id] || '—'; byCat[c] = (byCat[c] || 0) + val[k]; });
  var count = function (t, st) { return Store.find(t, function (x) { return st.indexOf(x.status) >= 0; }).length; };
  return {
    kpi: { stockValue: stockValue, items: Object.keys(qty).filter(function (k) { return qty[k] > 1e-9; }).length,
      critical: alerts.filter(function (a) { return a.level === 'critical'; }).length, reorder: alerts.filter(function (a) { return a.level === 'reorder'; }).length,
      over: alerts.filter(function (a) { return a.level === 'over'; }).length, expiring: expiring.n, expiringValue: Ledger.r2(expiring.value), expired: expired.n, expiredValue: Ledger.r2(expired.value), onHold: onHold,
      picks: count('purchase.pick_list', ['open', 'picked']), counts: count('purchase.physical_count', ['counting', 'in_review', 'adjusting']),
      storage: Store.find('purchase.storage_exception', function (x) { return dtYmd_(x.created_at) === today; }).length, expiryWarnDays: warn },
    trend: trend,
    byCategory: Object.keys(byCat).map(function (c) { return { name: c, value: Ledger.r2(byCat[c]) }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 8),
    top: Object.keys(val).map(function (k) { return { name: (items[k] || {}).name, qty: Math.round(qty[k] * 1e4) / 1e4, uom: (items[k] || {}).base_uom, value: Ledger.r2(val[k]) }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 10),
    expiryWeeks: weeks.map(function (x) { return { from: x.from, value: Ledger.r2(x.value) }; }),
    alerts: alerts.filter(function (a) { return a.level === 'critical' || a.level === 'reorder'; }).slice(0, 10)
  };
}

/* ---------------------------------------------------------------- the daily stores report by e-mail */
/** The report for one day: the dashboard figures now, that day's movements, what is short and what expires soon. */
function dtStoresReport_(user, ymd) {
  var d = apiStoresDashboard_({}, user), k = d.kpi, co = dtCompanyNow_(), items = dtItemsById_(), end = dtSrEnd_(ymd), start = new Date(ymd + 'T00:00:00+05:30');
  var mv = {};
  Store.find('purchase.stock_ledger', function (r) { var t = new Date(r.movement_date); return t >= start && t <= end; }).forEach(function (r) {
    var x = mv[r.movement_type] = mv[r.movement_type] || { n: 0, in: 0, out: 0 }; x.n++; x.in += dtNum_(r.qty_in) * dtNum_(r.unit_cost); x.out += dtNum_(r.qty_out) * dtNum_(r.unit_cost);
  });
  var soon = STOCK_REG_FN_.near_expiry({ to: dtDay_(), from: dtDay_() }, user).rows.slice(0, 15);
  var rs = function (n) { return '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 }); };
  var e = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var tbl = function (head, rows) { return '<table style="border-collapse:collapse;font-size:13px;margin:6px 0 14px">' + '<tr>' + head.map(function (h) { return '<th style="text-align:left;border-bottom:1px solid #ccc;padding:4px 8px">' + e(h) + '</th>'; }).join('') + '</tr>' +
    (rows.length ? rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td style="padding:3px 8px;border-bottom:1px solid #eee">' + e(c) + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td style="padding:3px 8px;color:#777">None</td></tr>') + '</table>'; };
  var html = '<div style="font-family:Arial,sans-serif;color:#222"><h2 style="margin:0 0 4px">' + e(dtCoName_(co)) + ' · Stores report</h2><div style="color:#666">' + e(ymd) + '</div>' +
    tbl(['Stock value', 'Items in stock', 'Critical', 'At reorder', 'Expiring in ' + k.expiryWarnDays + ' days', 'Expired', 'On hold'],
      [[rs(k.stockValue), k.items, k.critical, k.reorder, k.expiring + ' (' + rs(k.expiringValue) + ')', k.expired + ' (' + rs(k.expiredValue) + ')', k.onHold]]) +
    '<b>Movements on ' + e(ymd) + '</b>' + tbl(['Movement', 'Count', 'In', 'Out'], Object.keys(mv).sort().map(function (t) { return [t.replace(/_/g, ' '), mv[t].n, rs(mv[t].in), rs(mv[t].out)]; })) +
    '<b>Short</b>' + tbl(['Item', 'Level', 'In stock'], d.alerts.map(function (a) { return [a.item || a.name || (items[a.itemId] || {}).name || '', a.level, a.qty == null ? '' : a.qty]; })) +
    '<b>Expiring soon</b>' + tbl(['Item', 'Batch', 'Expiry', 'Days left', 'Quantity'], soon.map(function (r) { return [r.item, r.batch, dtYmd_(r.expiry), r.days, r.qty]; })) +
    '<div style="color:#888;font-size:12px">Sent by DigiTrans each morning. Change it under Settings › Stock.</div></div>';
  return { subject: dtCoName_(co) + ' · Stores report · ' + ymd, html: html };
}
/** Who gets it: active people holding one of the roles in stores.report_roles here, with an e-mail address (their login or work e-mail). */
function dtStoresRecipients_(user) {
  var roles = String(Config.setting(user.companyId, 'stores.report_roles', 'STORE_MGR,OWNER')).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  var roleIds = {}; Store.all('mdm.role').forEach(function (r) { if (roles.indexOf(r.code) >= 0 && dtRoleOn_(r)) roleIds[r.id] = true; });
  var today = new Date(), seen = {}, out = [];
  Store.find('mdm.user_role', function (r) { return roleIds[r.role_id] && (!r.company_id || r.company_id === user.companyId) && dtRoleCurrent_(r, today); }).forEach(function (r) {
    var u = Store.get('mdm.user', r.user_id); if (!u || seen[u.id] || u.status !== 'active' || dtBool_(u.is_protected)) return;
    seen[u.id] = true;
    var e = /@/.test(String(u.login || '')) ? u.login : (u.employee_id ? (Store.get('mdm.employee', u.employee_id) || {}).work_email : '');
    if (e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) out.push(String(e).toLowerCase());
  });
  return out;
}
/** Nightly (job stores_report): when stores.daily_report is yes, yesterday's report to each recipient, keeping 20 of the day's e-mails in hand. */
function dtStoresMail_(user) {
  if (!dtPartOn_(user.companyId, 'stores')) return 'parts off';   // Drop 22
  if (String(Config.setting(user.companyId, 'stores.daily_report', 'no')).toLowerCase() !== 'yes') return 'off';
  if (typeof MailApp === 'undefined') return 'no mail service';
  if (dtSentToday_('stores_report', user.companyId)) return 'sent today already';   // Jobs 10: a nightly run started again sends it once
  var to = dtStoresRecipients_(user); if (!to.length) return 'nobody to send to';
  var rep = dtStoresReport_(user, dtYmd_(dtAddDays_(dtDay_(), -1))), sent = 0;
  to.forEach(function (addr) {
    if (MailApp.getRemainingDailyQuota() <= 20) return;   // the free account's 100 a day, capped at 80
    MailApp.sendEmail({ to: addr, subject: rep.subject, htmlBody: rep.html, name: 'DigiTrans' }); sent++;
  });
  if (sent) dtMarkSent_('stores_report', user.companyId);
  return 'sent ' + sent + ' of ' + to.length;
}
