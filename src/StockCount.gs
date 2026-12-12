/**
 * Drop 5.2 — day-end stock position (setting stock.mode = daily_count).
 * Each evening the receiver counts every stocked item; the sheet shows yesterday's committed closing, today's accepted receipts
 * and issues, and the usage this implies. Unusual lines need a remark and, if set, the Purchase head's verification.
 * Committed counts lock, the difference to the books is posted as consumption (or a gain), and each position is compared
 * with its reorder level after netting open orders and requests: shortage notices, draft requests, urgent alerts for critical items.
 */
var STOCKCOUNT_ACTIONS = {
  'count.today': { fn: function (p, u) { return apiCountToday_(p, u); }, any: ['purchase.stock_count.create', 'purchase.stock_count.verify', 'purchase.stock_count.view'] },
  'count.get': { fn: function (p, u) { return apiCountGet_(p, u); }, p: 'purchase.stock_count.view' },
  'count.open': { fn: function (p, u) { return apiCountOpen_(p, u); }, p: 'purchase.stock_count.create' },
  'count.save': { fn: function (p, u) { return apiCountSave_(p, u); }, p: 'purchase.stock_count.create' },
  'count.submit': { fn: function (p, u) { return apiCountSubmit_(p, u); }, p: 'purchase.stock_count.create' },
  'count.verify': { fn: function (p, u) { return apiCountVerify_(p, u); }, p: 'purchase.stock_count.verify' },
  'count.adjust': { fn: function (p, u) { return apiCountAdjust_(p, u); }, p: 'purchase.stock_adjustment.create' },
  'count.adjustDecide': { fn: function (p, u) { return apiCountAdjustDecide_(p, u); }, p: 'purchase.stock_count.verify' }
};

function dtCountMode_(user) { return Config.setting(user.companyId, 'stock.mode', 'ledger') === 'daily_count'; }
function dtHm_(s) { var m = /^(\d\d):(\d\d)$/.exec(String(s || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
function dtNowMinutes_() { return dtHm_(Utilities.formatDate(DT_NOW_ ? DT_NOW_() : new Date(), 'Asia/Kolkata', 'HH:mm')); }
var DT_NOW_ = null;   // tests may set the clock
function dtCountItems_(user) {
  return Store.find('mdm.item', function (i) { return i.company_id === user.companyId && dtBool_(i.is_stocked) && i.status !== 'inactive' && i.kind !== 'service'; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
}
function dtLastCommitted_(itemId, loc, before) {
  var counts = Store.find('purchase.stock_count', function (c) { return c.location_id === loc && c.status === 'committed' && (!before || dtDay_(c.count_date) < dtDay_(before)); })
    .sort(function (a, b) { return dtDay_(b.count_date) - dtDay_(a.count_date); });
  for (var i = 0; i < counts.length; i++) {
    var l = Store.find('purchase.stock_count_line', function (x) { return x.stock_count_id === counts[i].id && x.item_id === itemId && dtBool_(x.counted); })[0];
    if (l) return { count: counts[i], line: l };
  }
  return null;
}
/** The main store counted at day end is the store and the places inside it that may be used (bins it put goods away into), as Stock.move gives from them (ported from the Purchase & Stores app's pass 7). */
function dtCountTree_(loc) { var t = {}; [loc].concat(Stock._inside(loc)).forEach(function (id) { t[id] = true; }); return t; }
function dtDayMoves_(itemId, loc, date) {
  var d = dtDay_(date).getTime(), rec = 0, iss = 0, tree = dtCountTree_(loc);
  Store.find('purchase.stock_ledger', function (m) { return m.item_id === itemId && tree[m.location_id] && dtDay_(m.movement_date).getTime() === d; }).forEach(function (m) {
    if (m.source_table === 'purchase.stock_count') return;   // our own postings
    if (m.movement_type === 'receipt') rec += dtNum_(m.qty_in); else if (/^issue_/.test(m.movement_type)) iss += dtNum_(m.qty_out);
  });
  return { receipts: rec, issues: iss };
}
function dtOnHand_(itemId, loc) { var tree = dtCountTree_(loc); return Store.find('purchase.stock_balance', function (b) { return b.item_id === itemId && tree[b.location_id]; }).reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0); }

/** Today's sheet, or what the receiver needs to know when there is none yet. */
function apiCountToday_(p, user) {
  if (!dtCountMode_(user)) return { off: true };
  var loc = dtMainStore_(user), today = dtDay_();
  var c = Store.find('purchase.stock_count', function (x) { return x.location_id === loc && dtDay_(x.count_date).getTime() === today.getTime(); })[0];
  var last = Store.find('purchase.stock_count', function (x) { return x.location_id === loc && x.status === 'committed'; }).sort(function (a, b) { return dtDay_(b.count_date) - dtDay_(a.count_date); })[0];
  var info = { openAt: dtSetting_(user, 'stock.count_open_time', '17:00'), cutoff: dtSetting_(user, 'stock.count_cutoff', '18:30'), lastCommitted: last ? last.count_date : null,
    stale: !last || dtDay_(last.count_date) < dtAddDays_(today, -1), canCount: user.can('purchase.stock_count.create'), canVerify: user.can('purchase.stock_count.verify'),
    waiting: Store.find('purchase.stock_count', function (x) { return x.status === 'submitted'; }).map(function (x) { return { id: x.id, date: x.count_date }; }),
    adjustments: Store.find('purchase.stock_adjustment', function (a) { return a.status === 'pending'; }).map(dtAdjOut_) };
  if (!c) return Object.assign({ sheet: null }, info);
  return Object.assign({ sheet: dtCountOut_(c, user) }, info);
}
function dtAdjOut_(a) { return { id: a.id, version: a.version, item: (Store.get('mdm.item', a.item_id) || {}).name, from: dtNum_(a.from_qty), to: dtNum_(a.to_qty), reason: a.reason, by: dtUserName_(a.requested_by), status: a.status }; }
function dtCountOut_(c, user) {
  var items = dtItemsById_();
  return { id: c.id, version: c.version, date: c.count_date, status: c.status, recount: dtBool_(c.recount), late: dtBool_(c.late), submittedBy: dtUserName_(c.submitted_by), verifiedBy: dtUserName_(c.verified_by),
    committedAt: c.committed_at || '', mine: c.submitted_by === user.id,
    lines: Store.find('purchase.stock_count_line', function (l) { return l.stock_count_id === c.id; }).map(function (l) {
      var it = items[l.item_id] || {};
      return { id: l.id, version: l.version, itemId: l.item_id, item: it.name, uom: it.base_uom, method: it.stock_count_method || '', opening: dtNum_(l.opening_qty), receipts: dtNum_(l.receipts_qty), issues: dtNum_(l.issues_qty),
        expected: Ledger.r2(dtNum_(l.opening_qty) + dtNum_(l.receipts_qty) - dtNum_(l.issues_qty)), closing: l.closing_qty === '' || l.closing_qty == null ? null : dtNum_(l.closing_qty), counted: dtBool_(l.counted),
        usage: l.implied_usage === '' || l.implied_usage == null ? null : dtNum_(l.implied_usage), flags: String(l.flags || '').split(',').filter(String), remark: l.remark || '',
        reorder: dtNum_(it.reorder_level), safety: dtNum_(it.safety_stock), critical: dtBool_(it.is_critical), posted: l.posted_qty === '' ? null : dtNum_(l.posted_qty) };
    }).sort(function (a, b) { return String(a.item).localeCompare(String(b.item)); }) };
}
function apiCountGet_(p, user) { var c = Store.get('purchase.stock_count', p.id); if (!c) throw new DtError('not_found', 'Not found'); return dtCountOut_(c, user); }

/** Generate today's sheet: every stocked item with yesterday's committed closing (or the books, the first time), today's receipts and issues. */
function apiCountOpen_(p, user) {
  if (!dtCountMode_(user)) throw new DtError('invalid', 'Day-end counting is not switched on (Settings → Stock)');
  dtCountOpen_(user, dtDay_());
  return apiCountToday_({}, user);
}
function dtCountOpen_(user, date) {
  var loc = dtMainStore_(user);
  if (Store.find('purchase.stock_count', function (x) { return x.location_id === loc && dtDay_(x.count_date).getTime() === date.getTime(); }).length) return null;
  var rd = dtPSetting_(user, 'stock.recount_day', 1), res = null;
  Tx.run('count_open', user, function (tx) {
    var c = tx.insert('purchase.stock_count', { count_date: date, location_id: loc, status: 'open', recount: rd > 0 && date.getDate() === rd, late: false });
    dtCountItems_(user).forEach(function (it) {
      var last = dtLastCommitted_(it.id, loc, date), mv = dtDayMoves_(it.id, loc, date);
      tx.insert('purchase.stock_count_line', { stock_count_id: c.id, item_id: it.id, opening_qty: last ? dtNum_(last.line.closing_qty) : Ledger.r2(dtOnHand_(it.id, loc) - mv.receipts + mv.issues),
        receipts_qty: mv.receipts, issues_qty: mv.issues, closing_qty: '', counted: false, implied_usage: '', flags: '', remark: '', posted_qty: '' });
    });
    res = c;
  });
  return res;
}
/** Save counts and remarks as they are entered. p: {id, lines:[{id, closing (blank = not counted), remark}]}. */
function apiCountSave_(p, user) {
  var c = Store.get('purchase.stock_count', p.id); if (!c) throw new DtError('not_found', 'Not found');
  if (c.status !== 'open') throw new DtError('invalid', 'This count is ' + dtWordOf_(c.status) + ': changes need a correction');
  var lines = {}; Store.find('purchase.stock_count_line', function (l) { return l.stock_count_id === c.id; }).forEach(function (l) { lines[l.id] = l; });
  var errs = [];
  dtList_(p.lines, 'lines').forEach(function (x) { if (x.closing !== '' && x.closing != null && (isNaN(Number(x.closing)) || Number(x.closing) < 0)) errs.push({ field: 'closing_' + x.id, message: 'Enter the count as a number' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  // refresh today's receipts and issues, which may have changed since the sheet opened
  Tx.run('count_save', user, function (tx) {
    dtList_(p.lines, 'lines').forEach(function (x) {
      var l = lines[x.id]; if (!l) return;
      var mv = dtDayMoves_(l.item_id, c.location_id, c.count_date), counted = x.closing !== '' && x.closing != null;
      tx.update('purchase.stock_count_line', l.id, { closing_qty: counted ? Number(x.closing) : '', counted: counted, remark: x.remark !== undefined ? x.remark : l.remark, receipts_qty: mv.receipts, issues_qty: mv.issues,
        implied_usage: counted ? Ledger.r2(dtNum_(l.opening_qty) + mv.receipts - mv.issues - Number(x.closing)) : '' });
    });
  });
  return dtCountOut_(Store.get('purchase.stock_count', c.id), user);
}
/** Flags for one line: negative usage, usage outside the tolerance of its 30-day average, a count unchanged for too long, not counted. */
function dtCountFlags_(user, c, l) {
  var f = [];
  if (!dtBool_(l.counted)) return ['not_counted'];
  var usage = dtNum_(l.implied_usage);
  if (usage < -1e-9) f.push('negative_usage');
  var since = dtAddDays_(dtDay_(c.count_date), -30), tol = dtPSetting_(user, 'stock.usage_tolerance_pct', 40);
  var past = Store.find('purchase.stock_count', function (x) { return x.location_id === c.location_id && x.status === 'committed' && dtDay_(x.count_date) >= since && dtDay_(x.count_date) < dtDay_(c.count_date); });
  var ids = {}; past.forEach(function (x) { ids[x.id] = x; });
  var hist = Store.find('purchase.stock_count_line', function (x) { return ids[x.stock_count_id] && x.item_id === l.item_id && dtBool_(x.counted); });
  if (hist.length >= 3) {
    var avg = hist.reduce(function (s, x) { return s + dtNum_(x.implied_usage); }, 0) / hist.length;
    if (avg > 1e-9 && Math.abs(usage - avg) / avg * 100 > tol) f.push('usage_out_of_range');
  }
  var stale = dtPSetting_(user, 'stock.stale_days', 7);
  var recent = hist.sort(function (a, b) { return dtDay_(ids[b.stock_count_id].count_date) - dtDay_(ids[a.stock_count_id].count_date); }).slice(0, stale);
  if (recent.length >= stale && recent.every(function (x) { return Math.abs(dtNum_(x.closing_qty) - dtNum_(l.closing_qty)) < 1e-9; }) && dtNum_(l.receipts_qty) === 0) f.push('unchanged');
  return f;
}
/** The receiver confirms the sheet. Flagged lines need a remark; with second-level verification on, flagged sheets wait for the Purchase head. */
function apiCountSubmit_(p, user) {
  var c = Store.get('purchase.stock_count', p.id); if (!c) throw new DtError('not_found', 'Not found');
  if (c.status !== 'open') throw new DtError('invalid', 'This count is ' + dtWordOf_(c.status));
  if (!p.declaration) throw new DtError('invalid', 'invalid', [{ field: 'declaration', message: 'Tick the declaration to confirm the counts' }]);
  var lines = Store.find('purchase.stock_count_line', function (l) { return l.stock_count_id === c.id; }), errs = [], flagged = 0, items = dtItemsById_();
  var flags = {};
  lines.forEach(function (l) {
    var f = dtCountFlags_(user, c, l); flags[l.id] = f;
    if (dtBool_(c.recount) && f.indexOf('not_counted') >= 0) errs.push({ field: 'closing_' + l.id, message: (items[l.item_id] || {}).name + ': today is the full recount; count every item' });
    else if (f.length && !String(l.remark || '').trim()) errs.push({ field: 'remark_' + l.id, message: (items[l.item_id] || {}).name + ': ' + f.map(function (x) { return x.replace(/_/g, ' '); }).join(', ') + ': add a remark' });
    if (f.length) flagged++;
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var verify = flagged > 0 && dtSetting_(user, 'stock.second_level', 'yes') === 'yes';
  Tx.run('count_submit', user, function (tx) {
    lines.forEach(function (l) { tx.update('purchase.stock_count_line', l.id, { flags: flags[l.id].join(',') }); });
    tx.update('purchase.stock_count', c.id, { status: verify ? 'submitted' : 'open', submitted_by: user.id, submitted_at: new Date(), declaration: true }, p.version);
    if (verify) dtUsersWith_(user, 'purchase.stock_count.verify').filter(function (u) { return u.id !== user.id; }).forEach(function (u) {
      dtNotify_(tx, u.id, 'Day-end count of ' + dtFmt_(c.count_date) + ': ' + flagged + ' flagged line(s) to verify', 'count');
    });
  });
  if (!verify) dtCountCommit_(user, Store.get('purchase.stock_count', c.id), null);
  return apiCountToday_({}, user);
}
/** The Purchase head verifies the flagged lines (commit) or sends the sheet back. p: {id, version, approve, note}. */
function apiCountVerify_(p, user) {
  var c = Store.get('purchase.stock_count', p.id); if (!c) throw new DtError('not_found', 'Not found');
  if (c.status !== 'submitted') throw new DtError('invalid', 'Nothing to verify');
  if (c.submitted_by === user.id) throw new DtError('sod', 'You entered these counts, so someone else verifies them');
  if (!p.approve) {
    if (!String(p.note || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say what to recheck' }]);
    Tx.run('count_return', user, function (tx) { tx.update('purchase.stock_count', c.id, { status: 'open' }, p.version); dtNotify_(tx, c.submitted_by, 'Recheck the day-end count of ' + dtFmt_(c.count_date) + ': ' + p.note, 'count'); });
    return apiCountToday_({}, user);
  }
  dtCountCommit_(user, c, user.id);
  return apiCountToday_({}, user);
}
/**
 * Lock the positions; post the difference to the books as consumption (or a gain) at average cost;
 * compare each position with its reorder level after netting open orders and requests.
 */
function dtCountCommit_(user, c, verifier) {
  var lines = Store.find('purchase.stock_count_line', function (l) { return l.stock_count_id === c.id && dtBool_(l.counted); }), items = dtItemsById_();
  var cutoff = dtHm_(dtSetting_(user, 'stock.count_cutoff', '18:30')), now = dtNowMinutes_(), isToday = dtDay_(c.count_date).getTime() === dtDay_().getTime();
  var late = !isToday || (cutoff !== null && now > cutoff);
  var shortages = [];
  Tx.run('count_commit', user, function (tx) {
    var byLedger = {}, value = 0, firstMove = null;
    lines.forEach(function (l) {
      var it = items[l.item_id], book = dtOnHand_(l.item_id, c.location_id), diff = Ledger.r2(book - dtNum_(l.closing_qty));
      if (Math.abs(diff) > 1e-9) {
        var mv = Stock.move(tx, user, [diff > 0 ? { movement_type: 'issue_internal', date: c.count_date, item_id: l.item_id, location_id: c.location_id, qty_out: diff, source_table: 'purchase.stock_count', source_id: c.id }
          : { movement_type: 'adjustment', date: c.count_date, item_id: l.item_id, location_id: c.location_id, lot_id: dtGainLot_(l.item_id, c.location_id), qty_in: -diff, unit_cost: dtAvgCost_(l.item_id, c.location_id), source_table: 'purchase.stock_count', source_id: c.id }])[0];
        firstMove = firstMove || mv;
        var v = -dtNum_(mv.value), led = dtStockLedger_(user, it);   // consumption: positive value
        byLedger[led] = Ledger.r2((byLedger[led] || 0) + v); value = Ledger.r2(value + v);
      }
      tx.update('purchase.stock_count_line', l.id, { posted_qty: diff });
    });
    if (Math.abs(value) > 0.005) {
      // stock ledgers go down by what was used (up by a gain); consumption takes the net
      var jl = [value > 0 ? { ledger_id: Ledger.setting(user, 'ledger.consumption'), debit: value, line_narration: 'Used, from the day-end count' } : { ledger_id: Ledger.setting(user, 'ledger.consumption'), credit: -value, line_narration: 'More counted than the books' }];
      Object.keys(byLedger).forEach(function (k) { if (byLedger[k] > 0) jl.push({ ledger_id: k, credit: byLedger[k] }); else if (byLedger[k] < 0) jl.push({ ledger_id: k, debit: -byLedger[k] }); });
      Ledger.post(tx, user, { voucherType: 'stock', date: c.count_date, sourceTable: 'purchase.stock_count', sourceId: c.id, module: 'X1', narration: 'Day-end count ' + dtFmt_(c.count_date), lines: jl });
    }
    tx.update('purchase.stock_count', c.id, { status: 'committed', committed_at: new Date(), verified_by: verifier || '', late: late });
    tx.log('purchase.stock_count', c.id, 'commit', 'Day-end count ' + dtFmt_(c.count_date) + ' committed' + (late ? ' (late)' : '') + (verifier ? ', verified' : ''));
    shortages = dtReorderCheck_(tx, user, c, lines, items);
  });
  // Drop 7.2: nothing is bought automatically. Shortages are reported; a person asks to buy.
  return shortages;
}
function dtAvgCost_(itemId, loc) {
  var tree = dtCountTree_(loc), b = Store.find('purchase.stock_balance', function (x) { return x.item_id === itemId && tree[x.location_id]; });
  var q = b.reduce(function (s, x) { return s + dtNum_(x.on_hand); }, 0), v = b.reduce(function (s, x) { return s + dtNum_(x.value); }, 0);
  var it = Store.get('mdm.item', itemId) || {};
  return q > 0 ? v / q : dtNum_(it.last_purchase_rate) || dtNum_(it.standard_cost) || 0;
}
function dtBalanceLines_(jl) {
  var d = jl.reduce(function (s, l) { return s + (l.debit || 0); }, 0), c = jl.reduce(function (s, l) { return s + (l.credit || 0); }, 0), gap = Ledger.r2(d - c);
  if (Math.abs(gap) > 0 && Math.abs(gap) < 0.05) { var l = jl[0]; if (l.debit) l.debit = Ledger.r2(l.debit - gap); else l.credit = Ledger.r2(l.credit + gap); }
}
/** Positions at or below the reorder level, after open orders and open requests; notices to Purchase; critical alerts for items at or below their critical reorder level (unless the stock watch already sent them in this save). Nothing is ordered or requested automatically (Drop 7.2). */
function dtReorderCheck_(tx, user, c, lines, items) {
  var onOrder = {}, onReq = {};
  Store.find('purchase.purchase_order', function (o) { return ['draft', 'awaiting_approval', 'approved', 'part_received'].indexOf(o.status) >= 0; }).forEach(function (o) {
    dtPoLines_(o.id).forEach(function (l) { onOrder[l.item_id] = (onOrder[l.item_id] || 0) + Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty)) * dtLineF_(l); });
  });
  Store.find('purchase.purchase_request', function (r) { return ['draft', 'awaiting_approval', 'approved', 'acknowledged', 'deferred', 'part_done'].indexOf(r.status) >= 0; }).forEach(function (r) {
    dtReqLines_(r.id).forEach(function (l) { if (l.item_id) onReq[l.item_id] = (onReq[l.item_id] || 0) + dtToBuy_(l); });
  });
  var purchase = dtUsersWith_(user, 'purchase.purchase_order.create'), urgent = dtUsersInRole_('STORE_MGR').concat(dtUsersInRole_('PROD_SUP'));
  var out = [];
  lines.forEach(function (l) {
    var it = items[l.item_id], rol = dtNum_(it.reorder_level), closing = dtNum_(l.closing_qty), open = (onOrder[it.id] || 0) + (onReq[it.id] || 0);
    var watched = tx._alerted && (tx._alerted[it.id + '|critical'] || tx._alerted[it.id + '|reorder']);   // the stock watch already told them in this save
    if (!watched && dtBool_(it.is_critical) && dtNum_(it.safety_stock) > 0 && closing <= dtNum_(it.safety_stock) + 1e-9) {
      urgent.forEach(function (u) { tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: u.id, channel: 'in_app', template: 'stock_critical', body: 'CRITICAL: ' + it.name + ' is at ' + closing + ', at or below its critical reorder level of ' + dtNum_(it.safety_stock) + (open ? ' (' + open + ' on order or asked for)' : '') + '. The department that needs it should ask to buy now.', link: 'stock_alerts|mdm.item|' + it.id, delivery_status: 'sent', sent_at: new Date() }); });
    }
    if (rol <= 0 || closing + open > rol + 1e-9) return;
    var lead = Store.find('mdm.vendor_item', function (v) { return v.item_id === it.id && dtNum_(v.lead_time_days) > 0; }).map(function (v) { return dtNum_(v.lead_time_days); }).sort(function (a, b) { return a - b; })[0];
    var suggest = dtCapToMax_(it, dtNum_(it.reorder_qty) || Math.max(1, rol * 2 - closing - open), closing, open);
    out.push({ it: it, closing: closing, rol: rol, open: open, suggest: suggest, covered: (onReq[it.id] || 0) > 0 });   // an open request for it already: no second one
    if (!watched) purchase.forEach(function (u) { dtNotify_(tx, u.id, 'Shortage: ' + it.name + ' closing ' + closing + ' ' + (it.base_uom || '') + ', reorder level ' + rol + ', open orders/requests ' + open + ', suggested ' + suggest + (lead ? ', lead time ' + lead + ' days' : ''), 'buy'); });
  });
  return out;
}
/** A correction after commit. p: {lineId, to, reason}. */
function apiCountAdjust_(p, user) {
  var l = Store.get('purchase.stock_count_line', p.lineId); if (!l) throw new DtError('not_found', 'Not found');
  var c = Store.get('purchase.stock_count', l.stock_count_id);
  if (c.status !== 'committed') throw new DtError('invalid', 'Change the count on the sheet: it is not committed yet');
  var to = Number(p.to);
  if (isNaN(to) || to < 0) throw new DtError('invalid', 'invalid', [{ field: 'to', message: 'Enter the correct count' }]);
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('count_adjust', user, function (tx) {
    tx.insert('purchase.stock_adjustment', { stock_count_line_id: l.id, item_id: l.item_id, from_qty: dtNum_(l.closing_qty), to_qty: to, reason: p.reason, requested_by: user.id, status: 'pending' });
    dtUsersWith_(user, 'purchase.stock_count.verify').filter(function (u) { return u.id !== user.id; }).forEach(function (u) { dtNotify_(tx, u.id, 'Stock correction to approve: ' + (Store.get('mdm.item', l.item_id) || {}).name + ' ' + dtNum_(l.closing_qty) + ' → ' + to, 'count'); });
  });
  return apiCountToday_({}, user);
}
function apiCountAdjustDecide_(p, user) {
  var a = Store.get('purchase.stock_adjustment', p.id); if (!a) throw new DtError('not_found', 'Not found');
  if (a.status !== 'pending') throw new DtError('invalid', 'Already decided');
  if (a.requested_by === user.id) throw new DtError('sod', 'You asked for this correction, so someone else approves it');
  var l = Store.get('purchase.stock_count_line', a.stock_count_line_id), c = Store.get('purchase.stock_count', l.stock_count_id), it = Store.get('mdm.item', a.item_id);
  Tx.run('count_adjust_decide', user, function (tx) {
    tx.update('purchase.stock_adjustment', a.id, { status: p.approve ? 'approved' : 'rejected', decided_by: user.id, decided_at: new Date() }, p.version);
    if (p.approve) {
      var diff = Ledger.r2(dtNum_(a.to_qty) - dtNum_(a.from_qty));   // more counted = a gain
      if (Math.abs(diff) > 1e-9) {
        var mv = Stock.move(tx, user, [diff > 0 ? { movement_type: 'adjustment', date: dtDay_(), item_id: it.id, location_id: c.location_id, lot_id: dtGainLot_(it.id, c.location_id), qty_in: diff, unit_cost: dtAvgCost_(it.id, c.location_id), source_table: 'purchase.stock_adjustment', source_id: a.id }
          : { movement_type: 'adjustment', date: dtDay_(), item_id: it.id, location_id: c.location_id, qty_out: -diff, source_table: 'purchase.stock_adjustment', source_id: a.id }])[0];
        var v = Ledger.r2(dtNum_(mv.value)), led = dtStockLedger_(user, it);
        if (Math.abs(v) > 0.005) Ledger.post(tx, user, { voucherType: 'stock', date: dtDay_(), sourceTable: 'purchase.stock_adjustment', sourceId: a.id, module: 'X1', narration: 'Stock correction · ' + it.name + ' · ' + a.reason,
          lines: v > 0 ? [{ ledger_id: led, debit: v }, { ledger_id: Ledger.setting(user, 'ledger.consumption'), credit: v }] : [{ ledger_id: Ledger.setting(user, 'ledger.consumption'), debit: -v }, { ledger_id: led, credit: -v }] });
      }
      tx.update('purchase.stock_count_line', l.id, { closing_qty: dtNum_(a.to_qty), implied_usage: Ledger.r2(dtNum_(l.opening_qty) + dtNum_(l.receipts_qty) - dtNum_(l.issues_qty) - dtNum_(a.to_qty)) });
    }
    tx.log('purchase.stock_count_line', l.id, 'adjust', it.name + ': ' + dtNum_(a.from_qty) + ' → ' + dtNum_(a.to_qty) + ' ' + (p.approve ? 'approved' : 'rejected') + ' · ' + a.reason);
    dtNotify_(tx, a.requested_by, 'Stock correction ' + it.name + ' ' + (p.approve ? 'approved' : 'not approved') + ' by ' + user.name, 'count');
  });
  return apiCountToday_({}, user);
}

/** Hourly: open the day's sheet at the set time; after the cut-off, tell the configured role once if it is not committed. */
function dtCountHourly_(user) {
  if (!dtCountMode_(user)) return 0;
  var now = dtNowMinutes_(), open = dtHm_(dtSetting_(user, 'stock.count_open_time', '17:00')), cut = dtHm_(dtSetting_(user, 'stock.count_cutoff', '18:30')), today = dtDay_(), loc = dtMainStore_(user);
  var c = Store.find('purchase.stock_count', function (x) { return x.location_id === loc && dtDay_(x.count_date).getTime() === today.getTime(); })[0];
  if (!c && open !== null && now >= open) { dtCountOpen_(user, today); c = Store.find('purchase.stock_count', function (x) { return x.location_id === loc && dtDay_(x.count_date).getTime() === today.getTime(); })[0]; }
  if (c && c.status !== 'committed' && !c.escalated_at && cut !== null && now > cut) {
    Tx.run('count_escalate', user, function (tx) {
      tx.update('purchase.stock_count', c.id, { escalated_at: new Date() });
      dtUsersInRole_(dtSetting_(user, 'stock.escalate_to', 'STORE_MGR')).forEach(function (u) { dtNotify_(tx, u.id, 'Day-end stock count of ' + dtFmt_(today) + ' was not committed by ' + dtSetting_(user, 'stock.count_cutoff', '18:30') + ': stock positions shown are from ' + 'the last committed count', 'count'); });
    });
    return 1;
  }
  return 0;
}
