/**
 * Drop 9.2: batches and expiry (module X1; expiry dates with EXP). Design: work/drop9/drop92-design.md.
 *
 * An item kept by batch (mdm.item.tracking batch or batch_expiry) has its stock per batch (purchase.stock_lot) in every
 * place. Batches are made on receipt (GRN line batch, made on, expiry), on opening stock and on goods found; goods out take
 * the batches that may be used, earliest expiry first (or oldest first, item pick_rule) — Stock.plan in Ledger.gs.
 * A person may take other batches with a reason (kept on the stock movement); with batch.fefo_strict = yes only holders of
 * purchase.stock_lot.override may. A customer's least shelf life left (mdm.customer.min_shelf_life_pct) is kept on deliveries.
 *
 *  - Status: available, quarantine (batch.quarantine_on_receipt), on_hold, rejected, expired, recalled. Only an available batch
 *    within its expiry and retest dates is used (Stock.lotUsable). Release needs purchase.stock_lot.release and is never done by
 *    the person who held it; retest passed sets a new retest date, failed rejects.
 *  - Trace: the batch view lists where it came from (receipts, opening, goods found) and where it went (issues, deliveries
 *    with the customer, transfers, job work, returns), straight from the stock ledger.
 *  - Recall (purchase.batch_recall): the batch's stock stops at once (status recalled); one line per customer who got it
 *    (delivered less returned), each marked told; closed when all are told.
 *  - Nightly (`dtBatchNightly_`): expired batches with stock become expired; retest dates passed put batches on hold; one notice
 *    per batch batch.expiry_warn_days before it expires.
 */
var BATCH_ACTIONS = {
  'batches.list': { any: ['purchase.stock_lot.view', 'purchase.stock_balance.view'], fn: function (p, u) { return apiBatches_(p, u); } },
  'batches.get': { any: ['purchase.stock_lot.view', 'purchase.stock_balance.view'], fn: function (p, u) { return apiBatchGet_(p, u); } },
  'batches.status': { any: ['purchase.stock_lot.edit', 'purchase.stock_lot.release'], fn: function (p, u) { return apiBatchStatus_(p, u); } },
  'batches.retest': { p: 'purchase.stock_lot.release', fn: function (p, u) { return apiBatchRetest_(p, u); } },
  'batches.dates': { p: 'purchase.stock_lot.edit', fn: function (p, u) { return apiBatchDates_(p, u); } },
  'batches.pick': { any: ['purchase.purchase_request.issue', 'sales.delivery.create', 'purchase.stock_transfer.create', 'purchase.inventory_adjustment.create', 'purchase.debit_note.create'], fn: function (p, u) { return apiBatchPick_(p, u); } },
  'recall.raise': { p: 'purchase.stock_lot.recall', fn: function (p, u) { return apiRecallRaise_(p, u); } },
  'recall.contact': { any: ['purchase.stock_lot.recall', 'purchase.batch_recall.edit'], fn: function (p, u) { return apiRecallContact_(p, u); } },
  'recall.close': { p: 'purchase.stock_lot.recall', fn: function (p, u) { return apiRecallClose_(p, u); } }
};

/** Does the item keep expiry dates (batch with expiry, and the EXP module on)? */
function dtLotExpiry_(user, it) { return String((it || {}).tracking) === 'batch_expiry' && (!user || !user.modules || user.modules.EXP !== false); }
function dtLotNo_(s) { return String(s || '').trim().toUpperCase().replace(/\s+/g, ' '); }
/** The batch row of an item with this number (made earlier in this save, or stored). */
function dtLotFind_(tx, itemId, no) {
  var key = itemId + '|' + dtLotNo_(no);
  if (tx && tx._lots && tx._lots[key]) return tx._lots[key];
  return Store.find('purchase.stock_lot', function (l) { return l.item_id === itemId && dtLotNo_(l.lot_no) === dtLotNo_(no) && !l.deleted_at; })[0] || null;
}
/** Worked-out dates of a new batch: expiry from the made-on date and the shelf life; retest from made-on (or receipt) and the interval. */
function dtLotDates_(user, it, o) {
  var mfg = o.mfg_date ? dtDay_(o.mfg_date) : null, exp = o.expiry_date ? dtDay_(o.expiry_date) : null;
  if (!exp && mfg && dtLotExpiry_(user, it) && dtNum_(it.shelf_life_days) > 0) exp = dtAddDays_(mfg, dtNum_(it.shelf_life_days));
  var ret = o.retest_date ? dtDay_(o.retest_date) : null;
  if (!ret && dtNum_(it.retest_interval_days) > 0 && user.modules.EXP !== false) ret = dtAddDays_(mfg || dtDay_(o.date), dtNum_(it.retest_interval_days));
  return { mfg: mfg, exp: exp, ret: ret };
}
/**
 * Check the batch details for goods coming in. o: {batch_no, mfg_date, expiry_date}. Adds errors to errs (field: the given field).
 * A batch item needs a batch number; one with expiry needs an expiry date or a made-on date with the item's shelf life.
 */
function dtLotCheck_(user, it, o, field, errs, label) {
  if (!Stock.tracked(it)) return;
  var name = label || it.name, no = dtLotNo_(o.batch_no);
  if (!no) { errs.push({ field: field, message: name + ': enter the batch number' }); return; }
  if (no.length > 40) errs.push({ field: field, message: name + ': a batch number is at most 40 characters' });
  var d = dtLotDates_(user, it, o), today = dtDay_(), old = dtLotFind_(null, it.id, no);
  if (d.mfg && d.mfg > today) errs.push({ field: field, message: name + ': the made-on date is in the future' });
  // a batch kept already has its dates: more of it needs none
  if (dtLotExpiry_(user, it) && !d.exp && !(old && old.expiry_date)) errs.push({ field: field, message: name + ': enter the expiry date' + (dtNum_(it.shelf_life_days) ? '' : ' (or set the shelf life on the item)') });
  if (d.exp && d.mfg && d.exp <= d.mfg) errs.push({ field: field, message: name + ': the expiry is not after the made-on date' });
  var exp = d.exp || (old && old.expiry_date ? dtDay_(old.expiry_date) : null);
  if (exp && exp < today) errs.push({ field: field, message: name + ': batch ' + no + ' has already expired' });
  if (old && d.exp && old.expiry_date && dtYmd_(old.expiry_date) !== dtYmd_(d.exp)) errs.push({ field: field, message: name + ': batch ' + no + ' is already kept with expiry ' + dtYmd_(old.expiry_date) });
  if (old && ['rejected', 'recalled'].indexOf(old.status) >= 0) errs.push({ field: field, message: name + ': batch ' + no + ' was ' + old.status + '; it cannot take more goods' });
}
/** Find or make the batch for goods coming in (after dtLotCheck_). o: {batch_no, mfg_date, expiry_date, coa_ref, vendor, grnId, date}. Returns its id, '' for items not kept by batch. */
function dtLotFor_(tx, user, it, o) {
  if (!Stock.tracked(it)) return '';
  var no = dtLotNo_(o.batch_no); if (!no) return '';   // goods from before batches were kept: no batch
  var lot = dtLotFind_(tx, it.id, no);
  if (lot) {
    var ch = {};
    if (o.coa_ref && !lot.coa_ref) ch.coa_ref = o.coa_ref;
    if (o.mfg_date && !lot.mfg_date) ch.mfg_date = dtDay_(o.mfg_date);
    if (Object.keys(ch).length) { if (tx._lots && tx._lots[it.id + '|' + no] === lot) Object.assign(lot, ch); else tx.update('purchase.stock_lot', lot.id, ch); }
    return lot.id;
  }
  var d = dtLotDates_(user, it, o), q = dtSetting_(user, 'batch.quarantine_on_receipt', 'no') === 'yes';
  lot = tx.insert('purchase.stock_lot', { item_id: it.id, lot_no: no, mfg_date: d.mfg || '', expiry_date: d.exp || '', retest_date: d.ret || '', mrp: '', vendor_party_id: o.vendor || '',
    goods_receipt_id: o.grnId || '', received_on: dtDay_(o.date), coa_ref: o.coa_ref || '', status: q ? 'quarantine' : 'available', status_reason: q ? 'New batch waits to be released' : '', status_by: '', status_at: q ? new Date() : '' });
  tx._lots = tx._lots || {}; tx._lots[it.id + '|' + no] = lot;
  if (q) dtUsersWith_(user, 'purchase.stock_lot.release').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Batch ' + no + ' of ' + it.name + ' is in quarantine until released', 'batches|purchase.stock_lot|' + lot.id); });
  return lot.id;
}

/** One batch for lists: dates, days and life left, status and whether it may be used. */
function dtLotOut_(lot, it, day) {
  day = day || dtDay_();
  var exp = lot.expiry_date ? dtDay_(lot.expiry_date) : null;
  return { id: lot.id, no: lot.lot_no, itemId: lot.item_id, item: (it || {}).name || '', code: (it || {}).code || '', uom: (it || {}).base_uom || '',
    mfg: lot.mfg_date ? dtYmd_(lot.mfg_date) : '', expiry: exp ? dtYmd_(exp) : '', retest: lot.retest_date ? dtYmd_(lot.retest_date) : '', received: lot.received_on ? dtYmd_(lot.received_on) : '',
    daysLeft: exp ? Math.round((exp - day) / 864e5) : null, life: Stock.lotLife(lot, it, day), status: lot.status || 'available', usable: Stock.lotUsable(lot.id, day),
    retestDue: !!lot.retest_date && dtDay_(lot.retest_date) < day, expired: !!exp && exp < day, coa: lot.coa_ref || '' };
}
/** Stock of each batch (all places), and per place. */
function dtLotStock_() {
  var by = {};
  Store.all('purchase.stock_balance').forEach(function (b) { if (!b.lot_id) return; var x = by[b.lot_id] = by[b.lot_id] || { qty: 0, value: 0, places: {} }; x.qty += dtNum_(b.on_hand); x.value += dtNum_(b.value); if (dtNum_(b.on_hand)) x.places[b.location_id] = (x.places[b.location_id] || 0) + dtNum_(b.on_hand); });
  return by;
}

/** The batch list. p: {filter: all|expiring|held|expired|recalled, q, itemId, empty (also batches with no stock left), days}. */
function apiBatches_(p, user) {
  dtX1_(user);
  var items = dtItemsById_(), st = dtLotStock_(), day = dtDay_(), q = String(p.q || '').trim().toLowerCase();
  var warn = dtNum_(p.days) || dtNum_(dtSetting_(user, 'batch.expiry_warn_days', '30')) || 30, f = p.filter || 'all';
  var rows = Store.find('purchase.stock_lot', function (l) { var it = items[l.item_id]; return !!it && it.company_id === user.companyId && !l.deleted_at; }).map(function (l) {
    var o = dtLotOut_(l, items[l.item_id], day), s = st[l.id] || { qty: 0, value: 0 };
    o.qty = Ledger.r2(s.qty); o.value = Ledger.r2(s.value);
    return o;
  }).filter(function (o) {
    if (p.itemId && o.itemId !== p.itemId) return false;
    if (q && (o.no + ' ' + o.item + ' ' + o.code).toLowerCase().indexOf(q) < 0) return false;
    if (f === 'expiring') return o.qty > 0 && o.daysLeft !== null && o.daysLeft >= 0 && o.daysLeft <= warn;
    if (f === 'held') return o.qty > 0 && (['quarantine', 'on_hold'].indexOf(o.status) >= 0 || (o.retestDue && o.status === 'available'));
    if (f === 'expired') return o.qty > 0 && (o.status === 'expired' || o.expired);
    if (f === 'recalled') return o.status === 'recalled';
    return o.qty > 0 || !!p.empty || !!q;
  }).sort(function (a, b) { return (a.expiry || '9999') < (b.expiry || '9999') ? -1 : (a.expiry || '9999') > (b.expiry || '9999') ? 1 : a.item.localeCompare(b.item) || a.no.localeCompare(b.no); });
  var all = Store.find('purchase.stock_lot', function (l) { return !!items[l.item_id] && items[l.item_id].company_id === user.companyId && !l.deleted_at && (st[l.id] || {}).qty > 0; }).map(function (l) { return dtLotOut_(l, items[l.item_id], day); });
  return { rows: rows.slice(0, 400), more: rows.length > 400, warnDays: warn,
    counts: { expiring: all.filter(function (o) { return o.daysLeft !== null && o.daysLeft >= 0 && o.daysLeft <= warn; }).length,
      held: all.filter(function (o) { return ['quarantine', 'on_hold'].indexOf(o.status) >= 0 || (o.retestDue && o.status === 'available'); }).length,
      expired: all.filter(function (o) { return o.status === 'expired' || o.expired; }).length },
    tracked: Object.keys(items).some(function (k) { return items[k].company_id === user.companyId && Stock.tracked(items[k]); }) };
}

/** Number field of each document table that moves stock. */
var LOT_DOC_NO_ = { 'purchase.goods_receipt': 'grn_no', 'sales.delivery': 'delivery_no', 'purchase.purchase_request': 'pr_no', 'purchase.stock_transfer': 'transfer_no',
  'purchase.inventory_adjustment': 'adj_no', 'purchase.debit_note': 'debit_no', 'sales.credit_note': 'credit_no', 'sales.credit_note_line': '', 'purchase.job_work_challan': 'challan_no',
  'purchase.stock_count': 'count_date', 'purchase.stock_adjustment': '', 'mdm.item': '', 'purchase.landed_cost': 'lc_no' };
/** Who a movement went to or came from: customer, vendor or department. */
function dtLotParty_(r) {
  var src = r.source_id ? Store.get(r.source_table, r.source_id) : null;
  if (!src) return { no: '', party: '' };
  var f = LOT_DOC_NO_[r.source_table], no = f ? String(src[f] || '') : '';
  if (f === 'count_date') no = dtYmd_(src.count_date);
  var party = '';
  if (r.source_table === 'sales.delivery') { var o = Store.get('sales.sales_order', src.sales_order_id) || {}; party = dtParty_((Store.get('mdm.customer', o.customer_party_id) || {}).party_id || o.customer_party_id).name || ''; }
  else if (r.source_table === 'purchase.goods_receipt' || r.source_table === 'purchase.debit_note') party = dtParty_((Store.get('mdm.vendor', src.vendor_party_id) || {}).party_id || src.vendor_party_id).name || '';
  else if (r.source_table === 'sales.credit_note') party = dtParty_((Store.get('mdm.customer', src.customer_party_id) || {}).party_id || src.customer_party_id).name || '';
  else if (r.source_table === 'purchase.purchase_request') party = (Store.find('mdm.department', function (d) { return d.code === src.department_code; })[0] || {}).name || src.department_code || '';
  return { no: no, party: party, src: src };
}

/** One batch: dates, status, stock by place, where it came from and where it went, its history and recall. */
function apiBatchGet_(p, user) {
  dtX1_(user);
  var lot = Store.get('purchase.stock_lot', p.id); if (!lot) throw new DtError('not_found', 'Not found');
  var it = Store.get('mdm.item', lot.item_id) || {}, names = dtNames_(), day = dtDay_(), out = dtLotOut_(lot, it, day);
  out.version = lot.version; out.statusReason = lot.status_reason || ''; out.statusBy = lot.status_by ? names[lot.status_by] || '' : ''; out.statusAt = lot.status_at || '';
  out.tracking = it.tracking; out.retestEvery = dtNum_(it.retest_interval_days);
  out.vendor = lot.vendor_party_id ? dtParty_((Store.get('mdm.vendor', lot.vendor_party_id) || {}).party_id || lot.vendor_party_id).name || '' : '';
  out.grn = lot.goods_receipt_id ? (Store.get('purchase.goods_receipt', lot.goods_receipt_id) || {}).grn_no || '' : '';
  var places = {};
  Store.find('purchase.stock_balance', function (b) { return b.lot_id === lot.id && Math.abs(dtNum_(b.on_hand)) > 1e-9; }).forEach(function (b) { places[b.location_id] = (places[b.location_id] || 0) + dtNum_(b.on_hand); });
  out.places = Object.keys(places).map(function (k) { return { id: k, name: dtLocPath_(k), qty: Ledger.r2(places[k]) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  out.qty = Ledger.r2(out.places.reduce(function (s, x) { return s + x.qty; }, 0));
  var IN_ = ['receipt', 'opening', 'production_output', 'sales_return', 'job_work_in'];
  var moves = Store.find('purchase.stock_ledger', function (r) { return r.lot_id === lot.id && (dtNum_(r.qty_in) || dtNum_(r.qty_out)); })
    .sort(function (a, b) { return new Date(a.posted_at || a.movement_date) - new Date(b.posted_at || b.movement_date); });
  var row = function (r) { var x = dtLotParty_(r); return { date: dtYmd_(r.movement_date), kind: r.movement_type, no: x.no, party: x.party, place: dtLocPath_(r.location_id), qtyIn: dtNum_(r.qty_in), qtyOut: dtNum_(r.qty_out), why: r.pick_reason || '' }; };
  out.cameFrom = moves.filter(function (r) { return dtNum_(r.qty_in) > 0 && (IN_.indexOf(r.movement_type) >= 0 || (r.movement_type === 'adjustment' && r.source_table !== 'purchase.stock_transfer')); }).map(row);
  out.wentTo = moves.filter(function (r) { return dtNum_(r.qty_out) > 0 && ['transfer_out'].indexOf(r.movement_type) < 0; }).map(row);
  out.moved = moves.filter(function (r) { return r.movement_type === 'transfer_in'; }).map(row);
  out.history = Store.find('wf.audit_log', function (a) { return a.record_id === lot.id; }).map(function (a) { return { at: a.logged_at, by: a.user_id ? names[a.user_id] || '' : 'System', action: a.action, note: a.reason || '' }; });
  var rc = Store.find('purchase.batch_recall', function (r) { return r.lot_id === lot.id; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); })[0];
  if (rc) out.recall = { id: rc.id, no: rc.recall_no, date: dtYmd_(rc.recall_date), reason: rc.reason, status: rc.status, by: names[rc.raised_by] || '', held: dtNum_(rc.stock_held), delivered: dtNum_(rc.delivered_qty), closeNote: rc.close_note || '', version: rc.version,
    lines: Store.find('purchase.batch_recall_line', function (l) { return l.batch_recall_id === rc.id; }).map(function (l) { return { id: l.id, customer: dtParty_(l.customer_party_id).name || '', qty: dtNum_(l.qty), deliveries: l.delivery_nos || '', told: dtBool_(l.contacted), by: l.contacted_by ? names[l.contacted_by] || '' : '', at: l.contacted_at || '', note: l.note || '', version: l.version }; }) };
  out.can = { hold: user.can('purchase.stock_lot.edit') && out.status === 'available', release: user.can('purchase.stock_lot.release') && ['quarantine', 'on_hold'].indexOf(out.status) >= 0 && !out.expired && lot.status_by !== user.id,
    reject: user.can('purchase.stock_lot.release') && ['available', 'quarantine', 'on_hold'].indexOf(out.status) >= 0, retest: user.can('purchase.stock_lot.release') && !!lot.retest_date && ['available', 'on_hold'].indexOf(out.status) >= 0 && !out.expired,
    dates: user.can('purchase.stock_lot.edit') && out.status !== 'recalled', recall: user.can('purchase.stock_lot.recall') && out.status !== 'recalled', recallEdit: !!rc && rc.status === 'open' && (user.can('purchase.stock_lot.recall') || user.can('purchase.batch_recall.edit')) };
  out.heldByMe = lot.status_by === user.id && ['quarantine', 'on_hold'].indexOf(out.status) >= 0;
  return out;
}

/** Hold, release or reject a batch. p: {id, to: on_hold|quarantine|available|rejected, reason, version}. */
function apiBatchStatus_(p, user) {
  var lot = Store.get('purchase.stock_lot', p.id); if (!lot) throw new DtError('not_found', 'Not found');
  var from = lot.status || 'available', to = p.to, reason = String(p.reason || '').trim(), it = Store.get('mdm.item', lot.item_id) || {};
  if (['on_hold', 'quarantine', 'available', 'rejected'].indexOf(to) < 0) throw new DtError('invalid', 'Not a status a person sets');
  if (from === to) throw new DtError('invalid', 'The batch is already ' + to.replace('_', ' '));
  if (from === 'recalled' || from === 'rejected' || from === 'expired') throw new DtError('invalid', 'This batch is ' + from + '; its status no longer changes');
  if (to === 'available') {
    if (!user.can('purchase.stock_lot.release')) throw new DtError('no_access', 'msg.no_access');
    if (lot.status_by === user.id) throw new DtError('sod', 'You held this batch, so someone else releases it');
    if (lot.expiry_date && dtDay_(lot.expiry_date) < dtDay_()) throw new DtError('invalid', 'This batch has expired; it cannot be released');
    if (lot.retest_date && dtDay_(lot.retest_date) < dtDay_()) throw new DtError('invalid', 'The retest date has passed: record the retest instead');
  } else if (to === 'rejected') { if (!user.can('purchase.stock_lot.release')) throw new DtError('no_access', 'msg.no_access'); }
  else if (!user.can('purchase.stock_lot.edit')) throw new DtError('no_access', 'msg.no_access');
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: to === 'available' ? 'Say why it may be used (e.g. the test passed)' : 'Say why' }]);
  Tx.run('batch_status', user, function (tx) {
    tx.update('purchase.stock_lot', lot.id, { status: to, status_reason: reason, status_by: to === 'available' ? '' : user.id, status_at: new Date() }, p.version);
    tx.log('purchase.stock_lot', lot.id, to === 'available' ? 'release' : to === 'rejected' ? 'reject' : 'hold', it.name + ' batch ' + lot.lot_no + ': ' + reason);
    if (to === 'rejected') dtUsersWith_(user, 'purchase.inventory_adjustment.create').concat(dtUsersInRole_('STORE_MGR')).forEach(function (u) {
      if (u.id !== user.id) dtNotify_(tx, u.id, it.name + ' batch ' + lot.lot_no + ' was rejected: ' + reason + '. Write it off or send it back.', 'batches|purchase.stock_lot|' + lot.id);
    });
  });
  return apiBatchGet_({ id: lot.id }, user);
}

/** Record a retest. p: {id, result: pass|fail, next (date), note, version}. */
function apiBatchRetest_(p, user) {
  var lot = Store.get('purchase.stock_lot', p.id); if (!lot) throw new DtError('not_found', 'Not found');
  var it = Store.get('mdm.item', lot.item_id) || {}, note = String(p.note || '').trim();
  if (['available', 'on_hold'].indexOf(lot.status) < 0) throw new DtError('invalid', 'This batch is ' + String(lot.status).replace('_', ' '));
  if (lot.expiry_date && dtDay_(lot.expiry_date) < dtDay_()) throw new DtError('invalid', 'This batch has expired');
  if (p.result !== 'pass' && p.result !== 'fail') throw new DtError('invalid', 'invalid', [{ field: 'result', message: 'Passed or failed?' }]);
  if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Enter the test report reference or what was found' }]);
  var next = p.next ? dtDay_(p.next) : dtNum_(it.retest_interval_days) > 0 ? dtAddDays_(dtDay_(), dtNum_(it.retest_interval_days)) : null;
  if (p.result === 'pass') {
    if (!next) throw new DtError('invalid', 'invalid', [{ field: 'next', message: 'Enter the next retest date' }]);
    if (next <= dtDay_()) throw new DtError('invalid', 'invalid', [{ field: 'next', message: 'The next retest date must be after today' }]);
    if (lot.expiry_date && next > dtDay_(lot.expiry_date)) next = dtDay_(lot.expiry_date);
  }
  Tx.run('batch_retest', user, function (tx) {
    tx.update('purchase.stock_lot', lot.id, p.result === 'pass' ? { retest_date: next, status: 'available', status_reason: 'Retest passed: ' + note, status_by: '', status_at: new Date() }
      : { status: 'rejected', status_reason: 'Retest failed: ' + note, status_by: user.id, status_at: new Date() }, p.version);
    tx.log('purchase.stock_lot', lot.id, 'retest', it.name + ' batch ' + lot.lot_no + ': ' + (p.result === 'pass' ? 'passed, next retest ' + dtYmd_(next) : 'failed') + ' · ' + note);
  });
  return apiBatchGet_({ id: lot.id }, user);
}

/** Correct a batch's dates or CoA. p: {id, mfg_date, expiry_date, retest_date, coa_ref, reason, version}. */
function apiBatchDates_(p, user) {
  var lot = Store.get('purchase.stock_lot', p.id); if (!lot) throw new DtError('not_found', 'Not found');
  if (lot.status === 'recalled') throw new DtError('invalid', 'This batch is recalled');
  var reason = String(p.reason || '').trim(), errs = [], ch = {}, it = Store.get('mdm.item', lot.item_id) || {};
  ['mfg_date', 'expiry_date', 'retest_date'].forEach(function (k) { if (p[k] !== undefined) ch[k] = p[k] ? dtDay_(p[k]) : ''; });
  if (p.coa_ref !== undefined) ch.coa_ref = String(p.coa_ref || '').trim();
  var mfg = ch.mfg_date !== undefined ? ch.mfg_date : lot.mfg_date ? dtDay_(lot.mfg_date) : '', exp = ch.expiry_date !== undefined ? ch.expiry_date : lot.expiry_date ? dtDay_(lot.expiry_date) : '';
  if (dtLotExpiry_(user, it) && !exp) errs.push({ field: 'expiry_date', message: 'This item keeps expiry dates' });
  if (mfg && exp && exp <= mfg) errs.push({ field: 'expiry_date', message: 'The expiry is not after the made-on date' });
  if (mfg && mfg > dtDay_()) errs.push({ field: 'mfg_date', message: 'The made-on date is in the future' });
  if (!reason) errs.push({ field: 'reason', message: 'Say why the dates change' });
  var changed = Object.keys(ch).filter(function (k) { return dtYmd_(ch[k]) !== dtYmd_(lot[k]) && String(ch[k] || '') !== String(lot[k] || ''); });
  if (!changed.length) errs.push({ field: 'reason', message: 'Nothing changed' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('batch_dates', user, function (tx) {
    var upd = {}; changed.forEach(function (k) { upd[k] = ch[k]; });
    // an expired batch whose expiry is moved later comes back on hold, to be released
    if (lot.status === 'expired' && upd.expiry_date && dtDay_(upd.expiry_date) >= dtDay_()) { upd.status = 'on_hold'; upd.status_reason = 'Expiry corrected: ' + reason; upd.status_by = user.id; upd.status_at = new Date(); }
    tx.update('purchase.stock_lot', lot.id, upd, p.version);
    tx.log('purchase.stock_lot', lot.id, 'update', it.name + ' batch ' + lot.lot_no + ': ' + changed.map(function (k) { return k.replace('_date', '').replace('_', ' ') + ' ' + (dtYmd_(lot[k]) || lot[k] || '–') + ' → ' + (dtYmd_(upd[k]) || upd[k] || '–'); }).join(', ') + ' · ' + reason);
  });
  return apiBatchGet_({ id: lot.id }, user);
}

/**
 * The batches of an item that goods can come out of here, with the suggested split. p: {itemId, locationId, qty, customerId?, all?}
 * (all: also batches that may not be used, for write-offs and returns to the vendor).
 */
function apiBatchPick_(p, user) {
  var it = Store.get('mdm.item', p.itemId); if (!it) throw new DtError('not_found', 'Not found');
  var loc = p.locationId || dtDefaultLoc_(user), day = dtDay_(), tx0 = {};
  if (!Stock.lotted(it)) return { tracked: false };
  var minLife = dtMinLife_(p.customerId);
  var places = [loc].concat(p.exact ? [] : Stock._inside(loc)), by = {};
  Stock._bals(tx0, it.id, places).forEach(function (b) { if (b.on_hand > 1e-9) by[b.lot_id || ''] = (by[b.lot_id || ''] || 0) + b.on_hand; });
  var cmp = Stock._cmp(it);
  var lots = Object.keys(by).map(function (k) {
    var lot = k ? Store.get('purchase.stock_lot', k) : null, o = lot ? dtLotOut_(lot, it, day) : { id: '', no: '', usable: true, status: 'available', life: 100 };
    o.lot_id = k; o.lot = lot; o.qty = Ledger.r2(by[k]); o.short = !!(minLife && lot && o.life < minLife);
    return o;
  }).filter(function (o) { return p.all || (o.usable); }).sort(cmp).map(function (o) { delete o.lot; return o; });
  var pl = Stock.plan(tx0, it.id, loc, dtNum_(p.qty) || 0, { exact: p.exact, minLifePct: minLife });
  var plan = {}; pl.parts.forEach(function (x) { plan[x.lot] = Ledger.r2((plan[x.lot] || 0) + x.q); });
  return { tracked: true, serial: Stock.serial(it), rule: it.pick_rule || (dtLotExpiry_(user, it) ? 'fefo' : 'fifo'), lots: lots, plan: Object.keys(plan).map(function (k) { return { lot_id: k, qty: plan[k] }; }),
    short: Ledger.r2(pl.short), skipped: Ledger.r2(pl.skipped), minLife: minLife, strict: dtSetting_(user, 'batch.fefo_strict', 'no') === 'yes' && !user.can('purchase.stock_lot.override') };
}
/** A customer's least shelf life left (%), 0 when none. */
function dtMinLife_(customerPartyId) {
  if (!customerPartyId) return 0;
  var c = Store.get('mdm.customer', customerPartyId) || Store.find('mdm.customer', function (x) { return x.party_id === customerPartyId; })[0];
  return c ? dtNum_(c.min_shelf_life_pct) : 0;
}
/**
 * Check batches a person chose for goods out. lots: [{lot_id, qty}] summing to qty; reason needed when they differ from the
 * earliest-due split (refused when batch.fefo_strict = yes, unless purchase.stock_lot.override). o: {minLife, all, label, field}.
 * Returns null when nothing was chosen (the system picks), else {lots, reason}.
 */
function dtLotChosen_(user, it, locId, qty, lots, reason, o) {
  o = o || {};
  if (Stock.serial(it) && o.sale && (!lots || !lots.length)) throw new DtError('invalid', 'invalid', [{ field: o.field || 'lots', message: it.name + ': choose the serial numbers that go' }]);   // Drop 14.3
  if (!lots || !lots.length || !Stock.lotted(it)) return null;
  if (Stock.serial(it) && lots.some(function (x) { return dtNum_(x.qty) > 0 && (!x.lot_id || Math.abs(dtNum_(x.qty) - 1) > 1e-9); })) throw new DtError('invalid', 'invalid', [{ field: o.field || 'lots', message: it.name + ': one piece for each serial number' }]);
  var label = o.label || it.name, field = o.field || 'lots', tx0 = {}, day = dtDay_(), sum = 0, got = {};
  lots = lots.filter(function (x) { return dtNum_(x.qty) > 0; });
  lots.forEach(function (x) { sum += dtNum_(x.qty); got[x.lot_id || ''] = (got[x.lot_id || ''] || 0) + dtNum_(x.qty); });
  if (Math.abs(sum - qty) > 1e-6) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': the batches add up to ' + Ledger.r2(sum) + ', not ' + Ledger.r2(qty) }]);
  var places = [locId].concat(o.exact ? [] : Stock._inside(locId)), have = {};
  Stock._bals(tx0, it.id, places).forEach(function (b) { have[b.lot_id || ''] = (have[b.lot_id || ''] || 0) + b.on_hand; });
  Object.keys(got).forEach(function (k) {
    var lot = k ? Store.get('purchase.stock_lot', k) : null, no = lot ? lot.lot_no : 'no batch';
    if (k && (!lot || lot.item_id !== it.id)) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': not a batch of this item' }]);
    if (got[k] > (have[k] || 0) + 1e-6) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': batch ' + no + ' has only ' + Ledger.r2(have[k] || 0) + ' here' }]);
    if (!o.all && !Stock.lotUsable(k, day)) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': batch ' + no + ' may not be used (' + String(lot.status === 'available' ? 'out of date' : lot.status).replace('_', ' ') + ')' }]);
    if (o.minLife && lot && Stock.lotLife(lot, it, day) < o.minLife) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': batch ' + no + ' has less than ' + o.minLife + ' % of its shelf life left for this customer' }]);
  });
  var pl = Stock.plan(tx0, it.id, locId, qty, { exact: o.exact, minLifePct: o.minLife }), want = {};
  pl.parts.forEach(function (x) { want[x.lot] = (want[x.lot] || 0) + x.q; });
  var same = Object.keys(got).concat(Object.keys(want)).every(function (k) { return Math.abs((got[k] || 0) - (want[k] || 0)) < 1e-6; });
  reason = String(reason || '').trim();
  if (!same && !o.all && !Stock.serial(it)) {
    if (dtSetting_(user, 'batch.fefo_strict', 'no') === 'yes' && !user.can('purchase.stock_lot.override')) throw new DtError('invalid', 'invalid', [{ field: field, message: label + ': batches go out earliest due first; only the store manager may take another' }]);
    if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'pick_reason', message: label + ': say why you are taking another batch' }]);
  }
  return { lots: Object.keys(got).map(function (k) { return { lot_id: k, qty: got[k] }; }), reason: same ? '' : reason };
}

// ---------------------------------------------------------------- recall
/** Customers who got a batch: delivered less returned, per customer. */
function dtLotCustomers_(lotId) {
  var by = {};
  Store.find('purchase.stock_ledger', function (r) { return r.lot_id === lotId && (r.source_table === 'sales.delivery' || r.source_table === 'sales.credit_note'); }).forEach(function (r) {
    var src = Store.get(r.source_table, r.source_id); if (!src) return;
    var cust, no = '';
    if (r.source_table === 'sales.delivery') { var o = Store.get('sales.sales_order', src.sales_order_id) || {}; cust = o.customer_party_id; no = src.delivery_no; }
    else cust = src.customer_party_id;
    var party = (Store.get('mdm.customer', cust) || {}).party_id || cust; if (!party) return;
    var x = by[party] = by[party] || { qty: 0, nos: [] };
    x.qty += dtNum_(r.qty_out) - dtNum_(r.qty_in);
    if (no && x.nos.indexOf(no) < 0) x.nos.push(no);
  });
  return Object.keys(by).map(function (k) { return { party: k, qty: Ledger.r2(by[k].qty), nos: by[k].nos }; }).filter(function (x) { return x.qty > 1e-9; });
}
/** Recall a batch. p: {lotId, reason}. */
function apiRecallRaise_(p, user) {
  dtX1_(user);
  var lot = Store.get('purchase.stock_lot', p.lotId); if (!lot) throw new DtError('not_found', 'Not found');
  var reason = String(p.reason || '').trim(), it = Store.get('mdm.item', lot.item_id) || {};
  if (lot.status === 'recalled') throw new DtError('invalid', 'This batch is already recalled');
  if (!reason) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why the batch is recalled' }]);
  var custs = dtLotCustomers_(lot.id), held = Store.find('purchase.stock_balance', function (b) { return b.lot_id === lot.id; }).reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0);
  var res = {};
  Tx.run('batch_recall', user, function (tx) {
    var date = dtDay_();
    var rc = tx.insert('purchase.batch_recall', { recall_no: Numbers.next(tx, user, 'batch_recall', date), recall_date: date, item_id: it.id, lot_id: lot.id, reason: reason,
      stock_held: Ledger.r2(held), delivered_qty: Ledger.r2(custs.reduce(function (s, c) { return s + c.qty; }, 0)), status: 'open', raised_by: user.id });
    custs.forEach(function (c) { tx.insert('purchase.batch_recall_line', { batch_recall_id: rc.id, customer_party_id: c.party, qty: c.qty, delivery_nos: c.nos.join(', '), contacted: false }); });
    tx.update('purchase.stock_lot', lot.id, { status: 'recalled', status_reason: rc.recall_no + ': ' + reason, status_by: user.id, status_at: new Date() });
    tx.log('purchase.stock_lot', lot.id, 'recall', rc.recall_no + ' · ' + it.name + ' batch ' + lot.lot_no + ': ' + reason + ' (' + custs.length + ' customer' + (custs.length === 1 ? '' : 's') + ', ' + Ledger.r2(held) + ' in stock)');
    var told = {}; told[user.id] = true;
    dtUsersWith_(user, 'purchase.stock_lot.recall').concat(dtUsersWith_(user, 'sales.delivery.create')).forEach(function (u) {
      if (told[u.id]) return; told[u.id] = true;
      dtNotify_(tx, u.id, 'Recall ' + rc.recall_no + ': ' + it.name + ' batch ' + lot.lot_no + ' is stopped. ' + reason + (custs.length ? ' · ' + custs.length + ' customer(s) to tell' : ''), 'batches|purchase.stock_lot|' + lot.id);
    });
    res.no = rc.recall_no;
  });
  var out = apiBatchGet_({ id: lot.id }, user); out.raised = res.no;
  return out;
}
/** Mark a customer as told about a recall. p: {lineId, contacted, note, version}. */
function apiRecallContact_(p, user) {
  var l = Store.get('purchase.batch_recall_line', p.lineId); if (!l) throw new DtError('not_found', 'Not found');
  var rc = Store.get('purchase.batch_recall', l.batch_recall_id) || {};
  if (rc.status !== 'open') throw new DtError('invalid', 'This recall is closed');
  if (p.contacted && !String(p.note || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Note what the customer was told and what comes back' }]);
  Tx.run('recall_contact', user, function (tx) {
    tx.update('purchase.batch_recall_line', l.id, { contacted: !!p.contacted, contacted_by: p.contacted ? user.id : '', contacted_at: p.contacted ? new Date() : '', note: String(p.note || '').trim() }, p.version);
    tx.log('purchase.batch_recall', rc.id, 'update', dtParty_(l.customer_party_id).name + ': ' + (p.contacted ? 'told · ' + String(p.note || '').trim() : 'not told yet'));
  });
  return apiBatchGet_({ id: rc.lot_id }, user);
}
/** Close a recall once every customer was told. p: {id, note, version}. */
function apiRecallClose_(p, user) {
  var rc = Store.get('purchase.batch_recall', p.id); if (!rc) throw new DtError('not_found', 'Not found');
  if (rc.status !== 'open') throw new DtError('invalid', 'This recall is closed');
  var left = Store.find('purchase.batch_recall_line', function (l) { return l.batch_recall_id === rc.id && !dtBool_(l.contacted); });
  if (left.length) throw new DtError('invalid', 'invalid', [{ field: 'note', message: left.length + ' customer(s) not told yet' }]);
  var note = String(p.note || '').trim();
  if (!note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say how it ended (goods back, written off…)' }]);
  Tx.run('recall_close', user, function (tx) {
    tx.update('purchase.batch_recall', rc.id, { status: 'closed', closed_by: user.id, closed_at: new Date(), close_note: note }, p.version);
    tx.log('purchase.batch_recall', rc.id, 'update', rc.recall_no + ' closed: ' + note);
  });
  return apiBatchGet_({ id: rc.lot_id }, user);
}

// ---------------------------------------------------------------- nightly
/** Expired batches with stock become expired; retest dates passed put batches on hold; a notice before a batch expires. */
function dtBatchNightly_(user) {
  var day = dtDay_(), items = dtItemsById_(), st = dtLotStock_(), warn = dtNum_(dtSetting_(user, 'batch.expiry_warn_days', '30'));
  var expired = [], held = [], soon = [];
  Store.find('purchase.stock_lot', function (l) { return !l.deleted_at && (st[l.id] || {}).qty > 1e-9 && !!items[l.item_id]; }).forEach(function (l) {
    var exp = l.expiry_date ? dtDay_(l.expiry_date) : null;
    if (exp && exp < day && ['available', 'quarantine', 'on_hold'].indexOf(l.status) >= 0) expired.push(l);
    else if (l.retest_date && dtDay_(l.retest_date) < day && l.status === 'available') held.push(l);
    else if (warn > 0 && exp && l.status === 'available' && (exp - day) / 864e5 <= warn && !l.expiry_warned_on) soon.push(l);
  });
  if (!expired.length && !held.length && !soon.length) return 'nothing due';
  var name = function (l) { return (items[l.item_id] || {}).name + ' ' + l.lot_no + ' (' + Ledger.r2((st[l.id] || {}).qty) + ')'; };
  Tx.run('batch_nightly', user, function (tx) {
    expired.forEach(function (l) { tx.update('purchase.stock_lot', l.id, { status: 'expired', status_reason: 'Expired on ' + dtYmd_(l.expiry_date), status_by: '', status_at: new Date() }); tx.log('purchase.stock_lot', l.id, 'status', 'Expired: ' + name(l)); });
    held.forEach(function (l) { tx.update('purchase.stock_lot', l.id, { status: 'on_hold', status_reason: 'Retest due on ' + dtYmd_(l.retest_date), status_by: '', status_at: new Date() }); tx.log('purchase.stock_lot', l.id, 'hold', 'Retest due: ' + name(l)); });
    soon.forEach(function (l) { tx.update('purchase.stock_lot', l.id, { expiry_warned_on: day }); });
    var people = {}; dtUsersInRole_('STORE_MGR').concat(dtUsersInRole_('STOREKEEPER')).concat(dtUsersWith_(user, 'purchase.purchase_order.create')).forEach(function (u) { people[u.id] = u; });
    var msg = [];
    if (expired.length) msg.push(expired.length + ' batch(es) expired: ' + expired.slice(0, 5).map(name).join('; ') + '. Write them off or send them back.');
    if (held.length) msg.push(held.length + ' batch(es) on hold for retest: ' + held.slice(0, 5).map(name).join('; '));
    if (soon.length) msg.push(soon.length + ' batch(es) expire within ' + warn + ' days: ' + soon.slice(0, 5).map(function (l) { return name(l) + ' on ' + dtYmd_(l.expiry_date); }).join('; '));
    Object.keys(people).forEach(function (k) { dtNotify_(tx, k, msg.join(' '), 'batches'); });
  });
  return expired.length + ' expired, ' + held.length + ' on hold, ' + soon.length + ' warned';
}
/**
 * The batch goods came back into on a sales return: the one named (if it went out on this bill's order line), else the first batch
 * delivered on that line. '' for items not kept by batch.
 */
function dtReturnLot_(il, named) {
  var it = Store.get('mdm.item', il.item_id); if (!Stock.tracked(it)) return '';
  var lots = Store.find('sales.delivery_line', function (d) { return d.so_line_id === il.so_line_id && d.lot_id; }).map(function (d) { return d.lot_id; });
  if (named && lots.indexOf(named) >= 0) return named;
  return lots[0] || '';
}
/** A batch holding at least qty of an item in a place (and its insides), from the candidates first, else the latest received one. */
function dtLotHolding_(itemId, locId, qty, candidates) {
  var tree = [locId].concat(Stock._inside(locId)), have = {};
  Store.find('purchase.stock_balance', function (b) { return b.item_id === itemId && b.lot_id && tree.indexOf(b.location_id) >= 0; }).forEach(function (b) { have[b.lot_id] = (have[b.lot_id] || 0) + dtNum_(b.on_hand); });
  var c = (candidates || []).filter(function (k) { return (have[k] || 0) >= qty - 1e-9; })[0];
  return c || '';
}
/** Goods found on a count go into the latest batch that may be used in the place ('' when none). */
function dtGainLot_(itemId, locId) {
  var it = Store.get('mdm.item', itemId); if (!Stock.tracked(it)) return '';
  var day = dtDay_(), tree = [locId].concat(Stock._inside(locId)), best = null;
  Store.find('purchase.stock_balance', function (b) { return b.item_id === itemId && b.lot_id && tree.indexOf(b.location_id) >= 0 && dtNum_(b.on_hand) > 1e-9; }).forEach(function (b) {
    var lot = Store.get('purchase.stock_lot', b.lot_id); if (!lot || !Stock.lotUsable(lot.id, day)) return;
    if (!best || new Date(lot.received_on || 0) > new Date(best.received_on || 0)) best = lot;
  });
  return best ? best.id : '';
}
/** Tile test: some item is kept by batch. */
function dtBatchTile_(user) { return Store.find('mdm.item', function (i) { return i.company_id === user.companyId && Stock.tracked(i); }).length > 0; }
