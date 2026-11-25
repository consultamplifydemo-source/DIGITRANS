/**
 * Drop 14.1 production (module PRD) and 14.2 material planning (module MRP). Design work/drop14/production-design.md.
 * - A bill of material (ops.bom, bom_line) says what one batch of an item needs; a draft is approved by someone else and replaces the one before.
 * - A work order (ops.work_order, wo_line, wo_output): material given (Dr work in progress / Cr stock) or taken by itself with the output
 *   (backflush), material back, output into stock at material + conversion cost (Dr stock / Cr work in progress, Cr production costs absorbed),
 *   closing: what is left in work in progress goes to production variance. Rejected output is a normal loss: its cost is in the good output.
 * - MRP (mrp.*): open orders, work orders and reorder levels against stock, open orders to vendors, work orders and requests, level by level
 *   through the bills of material: what to buy and what to make, and by when. Nothing is made until someone picks.
 */
var PRODUCTION_ACTIONS = {
  'prod.home': { p: 'ops.work_order.view', fn: function (p, u) { return apiPrHome_(p, u); } },
  'prod.bom': { p: 'ops.bom.view', fn: function (p, u) { return apiPrBom_(p, u); } },
  'prod.bomSave': { any: ['ops.bom.create', 'ops.bom.edit'], fn: function (p, u) { return apiPrBomSave_(p, u); } },
  'prod.bomApprove': { p: 'ops.bom.approve', fn: function (p, u) { return apiPrBomApprove_(p, u); } },
  'prod.bomDrop': { any: ['ops.bom.create', 'ops.bom.approve'], fn: function (p, u) { return apiPrBomDrop_(p, u); } },
  'prod.wo': { p: 'ops.work_order.view', fn: function (p, u) { return apiPrWo_(p, u); } },
  'prod.woSave': { p: 'ops.work_order.create', fn: function (p, u) { return apiPrWoSave_(p, u); } },
  'prod.woRelease': { p: 'ops.work_order.create', fn: function (p, u) { return apiPrWoRelease_(p, u); } },
  'prod.woCancel': { p: 'ops.work_order.create', fn: function (p, u) { return apiPrWoCancel_(p, u); } },
  'prod.issue': { p: 'ops.work_order.issue', fn: function (p, u) { return apiPrIssue_(p, u, 1); } },
  'prod.back': { p: 'ops.work_order.issue', fn: function (p, u) { return apiPrIssue_(p, u, -1); } },
  'prod.output': { p: 'ops.work_order.output', fn: function (p, u) { return apiPrOutput_(p, u); } },
  'prod.close': { p: 'ops.work_order.create', fn: function (p, u) { return apiPrClose_(p, u); } },
  'mrp.run': { p: 'ops.mrp.plan', fn: function (p, u) { return apiMrpRun_(p, u); } },
  'mrp.make': { p: 'ops.mrp.plan', fn: function (p, u) { return apiMrpMake_(p, u); } }
};
var WO_LIVE_ = ['released', 'in_progress'];
function dtPrCost_(user) { return user.can('purchase.stock_balance.report') || user.can('ops.bom.approve'); }
function dtPrNo_(v) { var n = Number(String(v === undefined || v === null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; }
function dtPrItems_(user, all) { return Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status !== 'inactive' && dtBool_(i.is_stocked); }).map(function (i) { return { id: i.id, name: i.name, code: i.code, uom: i.base_uom, batch: Stock.tracked(i), expiry: Stock.tracked(i) && dtLotExpiry_(user, i), hasBom: !!dtPrActive_(i.id) }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }); }
function dtPrPlaces_(user) { return Store.find('mdm.location', function (l) { return l.company_id === user.companyId && !l.parent_id && l.status !== 'inactive' && Stock.usable(l); }).map(function (l) { return { id: l.id, name: l.name }; }); }
function dtPrActive_(itemId) { return Store.find('ops.bom', function (b) { return b.item_id === itemId && b.status === 'active'; })[0] || null; }
function dtPrLines_(bomId) { return Store.find('ops.bom_line', function (l) { return l.bom_id === bomId; }).sort(function (a, b) { return a.line_no - b.line_no; }); }
/** What one unit of an item costs us now: average of the stock, else the last purchase rate. */
function dtPrUnit_(it) { var q = 0, v = 0; Store.find('purchase.stock_balance', function (b) { return b.item_id === it.id; }).forEach(function (b) { q += dtNum_(b.on_hand); v += dtNum_(b.value); }); return q > 0 ? v / q : dtNum_(it.last_purchase_rate || it.purchase_rate); }
/** Material one unit of the item needs of a line (with the waste allowed). */
function dtPrPer_(b, l) { return dtNum_(l.qty) / (dtNum_(b.output_qty) || 1) * (1 + dtNum_(l.waste_pct) / 100); }

/* ---------------------------------------------------------------- bills of material */
function apiPrHome_(p, user) {
  var items = {}; Store.all('mdm.item').forEach(function (i) { items[i.id] = i; });
  var nm = function (id) { return (items[id] || {}).name || ''; }, today = dtDay_();
  return { items: dtPrItems_(user), places: dtPrPlaces_(user), today: dtYmd_(today), can: { bom: user.can('ops.bom.create'), wo: user.can('ops.work_order.create'), approve: user.can('ops.bom.approve') },
    boms: Store.find('ops.bom', function (b) { return b.company_id === user.companyId && b.status !== 'replaced' && b.status !== 'cancelled'; }).map(function (b) { return { id: b.id, item: nm(b.item_id), itemId: b.item_id, ver: b.version_no, status: b.status, out: dtNum_(b.output_qty), uom: (items[b.item_id] || {}).base_uom, n: dtPrLines_(b.id).length }; }).sort(function (a, b) { return a.item.localeCompare(b.item) || b.ver - a.ver; }),
    orders: Store.find('ops.work_order', function (w) { return w.company_id === user.companyId && (p.all || ['planned', 'released', 'in_progress'].indexOf(w.status) >= 0); }).map(function (w) { return { id: w.id, no: w.wo_no, item: nm(w.item_id), qty: dtNum_(w.qty), done: dtNum_(w.done_qty), uom: (items[w.item_id] || {}).base_uom, due: w.due_on ? dtYmd_(w.due_on) : '', late: !!w.due_on && dtDay_(w.due_on) < today && ['planned', 'released', 'in_progress'].indexOf(w.status) >= 0, status: w.status }; }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200) };
}
function apiPrBom_(p, user) {
  var out = { items: dtPrItems_(user), bom: null }; if (!p.id) return out;
  var b = Store.get('ops.bom', p.id); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var cost = dtPrCost_(user), it = Store.get('mdm.item', b.item_id) || {}, names = dtNames_(), mat = 0, lines = dtPrLines_(b.id).map(function (l) { var x = Store.get('mdm.item', l.item_id) || {}, u = dtPrUnit_(x), need = dtNum_(l.qty) * (1 + dtNum_(l.waste_pct) / 100); mat += u * need; return { item_id: l.item_id, item: x.name, uom: x.base_uom, qty: dtNum_(l.qty), waste: dtNum_(l.waste_pct), made: !!dtPrActive_(l.item_id), cost: cost ? Ledger.r2(u * need) : null }; });
  out.bom = { id: b.id, version: b.version, itemId: b.item_id, item: it.name, uom: it.base_uom, ver: b.version_no, out: dtNum_(b.output_qty), conv: dtNum_(b.conversion_cost), days: dtNum_(b.lead_days), note: b.note || '', status: b.status, lines: lines, by: names[b.prepared_by] || '', approvedBy: names[b.approved_by] || '',
    unit: cost ? Ledger.r2(mat / (dtNum_(b.output_qty) || 1) + dtNum_(b.conversion_cost)) : null, canEdit: b.status === 'draft' && user.can('ops.bom.create'), canApprove: b.status === 'draft' && user.can('ops.bom.approve') && b.prepared_by !== user.id, canNew: b.status === 'active' && user.can('ops.bom.create'), canDrop: b.status === 'draft' && (b.prepared_by === user.id || user.can('ops.bom.approve')) || (b.status === 'active' && user.can('ops.bom.approve')) };
  return out;
}
/** Does making `itemId` with these materials ever need itself? (through the active bills) */
function dtPrLoops_(itemId, ids) { var seen = {}, q = ids.slice(); while (q.length) { var x = q.pop(); if (x === itemId) return true; if (seen[x]) continue; seen[x] = true; var b = dtPrActive_(x); if (b) dtPrLines_(b.id).forEach(function (l) { q.push(l.item_id); }); } return false; }
function apiPrBomSave_(p, user) {
  var b = p.id ? Store.get('ops.bom', p.id) : null, errs = [], it = Store.get('mdm.item', b ? b.item_id : p.itemId), out = dtPrNo_(p.out), lines = (p.lines || []).filter(function (l) { return l.item_id; }), seen = {}, id;
  if (b && (b.company_id !== user.companyId || b.status !== 'draft')) throw new DtError('invalid', 'Only a draft can be changed. Make a new version');
  if (!it || it.company_id !== user.companyId || !dtBool_(it.is_stocked)) errs.push({ field: 'itemId', message: 'Pick an item kept in stock' });
  if (!(out > 0)) errs.push({ field: 'out', message: 'Enter a quantity above 0' });
  if (dtPrNo_(p.conv) < 0) errs.push({ field: 'conv', message: 'Enter an amount' });
  if (!lines.length) errs.push({ field: 'lines', message: 'Add at least one item' });
  lines.forEach(function (l, i) { var x = Store.get('mdm.item', l.item_id); if (!x || x.company_id !== user.companyId || !dtBool_(x.is_stocked)) errs.push({ field: 'l' + i, message: 'Pick an item kept in stock' }); else if (seen[x.id]) errs.push({ field: 'l' + i, message: x.name + ' is there twice' }); else if (!(dtPrNo_(l.qty) > 0)) errs.push({ field: 'l' + i, message: x.name + ': enter a quantity above 0' }); else if (dtPrNo_(l.waste) < 0 || dtPrNo_(l.waste) >= 100) errs.push({ field: 'l' + i, message: x.name + ': waste is 0 to 99 %' }); seen[l.item_id] = true; });
  if (!errs.length && dtPrLoops_(it.id, lines.map(function (l) { return l.item_id; }))) errs.push({ field: 'lines', message: 'An item cannot be made out of itself' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('bom_save', user, function (tx) {
    var ch = { output_qty: out, conversion_cost: Ledger.r2(dtPrNo_(p.conv)), lead_days: Math.max(0, Math.round(dtPrNo_(p.days))), note: String(p.note || '').trim(), prepared_by: user.id };
    if (b) { tx.update('ops.bom', b.id, ch, p.version); id = b.id; dtPrLines_(b.id).forEach(function (l) { tx.update('ops.bom_line', l.id, { deleted_at: new Date() }); }); }
    else id = tx.insert('ops.bom', Object.assign(ch, { item_id: it.id, version_no: Store.find('ops.bom', function (x) { return x.item_id === it.id; }).reduce(function (m, x) { return Math.max(m, dtNum_(x.version_no)); }, 0) + 1, status: 'draft' })).id;
    lines.forEach(function (l, i) { tx.insert('ops.bom_line', { bom_id: id, line_no: i + 1, item_id: l.item_id, qty: dtPrNo_(l.qty), waste_pct: dtPrNo_(l.waste) }); });
  });
  return apiPrBom_({ id: id }, user);
}
function apiPrBomApprove_(p, user) {
  var b = Store.get('ops.bom', p.id); if (!b || b.company_id !== user.companyId || b.status !== 'draft') throw new DtError('not_found', 'Not found');
  if (b.prepared_by === user.id) throw new DtError('sod', 'Someone else approves it');
  if (dtPrLoops_(b.item_id, dtPrLines_(b.id).map(function (l) { return l.item_id; }))) throw new DtError('invalid', 'An item cannot be made out of itself');
  Tx.run('bom_approve', user, function (tx) { var old = dtPrActive_(b.item_id); if (old) tx.update('ops.bom', old.id, { status: 'replaced' }); tx.update('ops.bom', b.id, { status: 'active', approved_by: user.id, approved_at: new Date() }, p.version); tx.log('ops.bom', b.id, 'approve', ''); });
  return apiPrBom_({ id: b.id }, user);
}
function apiPrBomDrop_(p, user) {
  var b = Store.get('ops.bom', p.id); if (!b || b.company_id !== user.companyId || !(b.status === 'draft' ? b.prepared_by === user.id || user.can('ops.bom.approve') : b.status === 'active' && user.can('ops.bom.approve'))) throw new DtError('no_access', 'msg.no_access');
  Tx.run('bom_drop', user, function (tx) { tx.update('ops.bom', b.id, { status: 'cancelled' }, p.version); tx.log('ops.bom', b.id, 'cancel', ''); }); return apiPrHome_({}, user);
}

/* ---------------------------------------------------------------- work orders */
function dtWoLines_(id) { return Store.find('ops.wo_line', function (l) { return l.work_order_id === id; }).sort(function (a, b) { return a.line_no - b.line_no; }); }
function dtWoNet_(l) { return dtNum_(l.issued_qty) - dtNum_(l.returned_qty); }
function dtWoOf_(id, user) { var w = Store.get('ops.work_order', id); if (!w || w.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return w; }
function apiPrWo_(p, user) {
  var w = dtWoOf_(p.id, user), it = Store.get('mdm.item', w.item_id) || {}, cost = dtPrCost_(user), names = dtNames_(), live = WO_LIVE_.indexOf(w.status) >= 0, left = Math.max(0, dtNum_(w.qty) - dtNum_(w.done_qty) - dtNum_(w.rejected_qty)), tx0 = { _bal: {} };
  return { id: w.id, version: w.version, no: w.wo_no, itemId: w.item_id, item: it.name, uom: it.base_uom, batch: Stock.tracked(it), expiry: Stock.tracked(it) && dtLotExpiry_(user, it) && !dtNum_(it.shelf_life_days), qty: dtNum_(w.qty), done: dtNum_(w.done_qty), rejected: dtNum_(w.rejected_qty), left: left, start: w.start_on ? dtYmd_(w.start_on) : '', due: w.due_on ? dtYmd_(w.due_on) : '', status: w.status, note: w.note || '', from: (Store.get('mdm.location', w.from_location_id) || {}).name, to: (Store.get('mdm.location', w.to_location_id) || {}).name, fromId: w.from_location_id, toId: w.to_location_id, order: w.sales_order_id ? (Store.get('sales.sales_order', w.sales_order_id) || {}).so_no : '', today: dtYmd_(dtDay_()), wip: cost ? dtNum_(w.wip_value) : null, by: names[w.created_by] || '', items: live && user.can('ops.work_order.issue') ? dtPrItems_(user) : [],
    lines: dtWoLines_(w.id).map(function (l) { var x = Store.get('mdm.item', l.item_id) || {}; return { id: l.id, item_id: l.item_id, item: x.name, uom: x.base_uom, plan: dtR4_(l.plan_qty), got: dtR4_(dtWoNet_(l)), left: dtR4_(Math.max(0, dtNum_(l.plan_qty) - dtWoNet_(l))), free: live ? dtR4_(Stock.available(tx0, l.item_id, w.from_location_id)) : null, cost: cost ? Ledger.r2(dtNum_(l.issued_value) - dtNum_(l.returned_value)) : null }; }),
    outputs: Store.find('ops.wo_output', function (o) { return o.work_order_id === w.id; }).map(function (o) { return { date: dtYmd_(o.output_date), good: dtNum_(o.good_qty), rejected: dtNum_(o.rejected_qty), batch: o.batch_no || '', cost: cost ? dtNum_(o.value) : null, unit: cost && dtNum_(o.good_qty) ? Ledger.r2(dtNum_(o.value) / dtNum_(o.good_qty)) : null, by: names[o.created_by] || '', why: o.reason || '' }; }),
    can: { edit: w.status === 'planned' && user.can('ops.work_order.create'), release: w.status === 'planned' && user.can('ops.work_order.create'), issue: live && user.can('ops.work_order.issue'), output: live && user.can('ops.work_order.output'), close: live && user.can('ops.work_order.create'), cancel: user.can('ops.work_order.create') && (w.status === 'planned' || (w.status === 'released' && !dtWoLines_(w.id).some(function (l) { return dtNum_(l.issued_qty) > 0; }))) } };
}
/** prod.woSave {id, version, itemId, qty, start, due, fromId, toId, orderId, note}: planned, with the material the active bill asks for. */
function apiPrWoSave_(p, user) {
  var w = p.id ? dtWoOf_(p.id, user) : null, errs = [], it = Store.get('mdm.item', w ? w.item_id : p.itemId), b = it ? dtPrActive_(it.id) : null, qty = dtPrNo_(p.qty), s = p.start ? dtDateIn_(p.start) : dtDay_(), d = p.due ? dtDateIn_(p.due) : '', places = dtPrPlaces_(user).map(function (x) { return x.id; }), from = p.fromId || dtDefaultLoc_(user), to = p.toId || from, id;
  if (w && w.status !== 'planned') throw new DtError('invalid', 'This work order is already ' + w.status.replace('_', ' '));
  if (!it || it.company_id !== user.companyId) errs.push({ field: 'itemId', message: 'Pick an item' }); else if (!b) errs.push({ field: 'itemId', message: 'This item has no approved bill of material' });
  if (!(qty > 0)) errs.push({ field: 'qty', message: 'Enter a quantity above 0' }); else if (it && !dtWholeOk_(it.base_uom, qty)) errs.push({ field: 'qty', message: it.base_uom + ' is counted in whole numbers' });
  if (s === 'bad') errs.push({ field: 'start', message: 'Pick a date' }); if (d === 'bad' || (d && s !== 'bad' && d < s)) errs.push({ field: 'due', message: 'Pick a date' });
  if (places.indexOf(from) < 0) errs.push({ field: 'fromId', message: 'Pick the store' }); if (places.indexOf(to) < 0) errs.push({ field: 'toId', message: 'Pick the store' });
  var so = p.orderId ? Store.get('sales.sales_order', p.orderId) : null; if (p.orderId && (!so || so.company_id !== user.companyId)) errs.push({ field: 'orderId', message: 'Not found' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('wo_save', user, function (tx) {
    var ch = { qty: qty, bom_id: b.id, conversion_cost: dtNum_(b.conversion_cost), start_on: s, due_on: d || dtAddDays_(s, dtNum_(b.lead_days)), from_location_id: from, to_location_id: to, sales_order_id: so ? so.id : (w ? w.sales_order_id || '' : ''), note: String(p.note || '').trim() };
    if (w) { tx.update('ops.work_order', w.id, ch, p.version); id = w.id; dtWoLines_(w.id).forEach(function (l) { tx.update('ops.wo_line', l.id, { deleted_at: new Date() }); }); }
    else id = tx.insert('ops.work_order', Object.assign(ch, { wo_no: Numbers.next(tx, user, 'work_order', dtDay_()), item_id: it.id, done_qty: 0, rejected_qty: 0, wip_value: 0, status: 'planned' })).id;
    dtPrLines_(b.id).forEach(function (l, i) { tx.insert('ops.wo_line', { work_order_id: id, line_no: i + 1, item_id: l.item_id, plan_qty: dtR4_(dtPrPer_(b, l) * qty), issued_qty: 0, issued_value: 0, returned_qty: 0, returned_value: 0 }); });
  });
  return apiPrWo_({ id: id }, user);
}
function apiPrWoRelease_(p, user) { var w = dtWoOf_(p.id, user); if (w.status !== 'planned') throw new DtError('invalid', 'This work order is already ' + w.status.replace('_', ' ')); Tx.run('wo_release', user, function (tx) { tx.update('ops.work_order', w.id, { status: 'released' }, p.version); dtUsersWith_(user, 'ops.work_order.issue').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Work order ' + w.wo_no + ': material to give', 'production|ops.work_order|' + w.id); }); }); return apiPrWo_({ id: w.id }, user); }
function apiPrWoCancel_(p, user) {
  var w = dtWoOf_(p.id, user); if (!apiPrWo_({ id: w.id }, user).can.cancel) throw new DtError('invalid', 'Material was given: take it back, or close the work order');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('wo_cancel', user, function (tx) { tx.update('ops.work_order', w.id, { status: 'cancelled' }, p.version); tx.log('ops.work_order', w.id, 'cancel', String(p.reason).trim()); }); return apiPrWo_({ id: w.id }, user);
}
function dtPrDate_(p, errs) { var d = p.date ? dtDateIn_(p.date) : dtDay_(); if (d === 'bad' || d > dtDay_()) errs.push({ field: 'date', message: 'A day up to today' }); return d; }
/** Give one line's material (inside a save): stock out, value into work in progress. Adds to jl {ledger: credit}. */
function dtPrGive_(tx, user, w, l, qty, date, j, reason) {
  var x = Store.get('mdm.item', l.item_id), mv = Stock.move(tx, user, [{ movement_type: 'issue_production', date: date, item_id: l.item_id, location_id: w.from_location_id, qty_out: qty, source_table: 'ops.work_order', source_id: w.id }])[0], v = -dtNum_(mv.value), led = dtStockLedger_(user, x);
  j.first = j.first || mv.id; j.cr[led] = Ledger.r2((j.cr[led] || 0) + v); j.total = Ledger.r2(j.total + v);
  l.issued_qty = dtNum_(l.issued_qty) + qty; l.issued_value = Ledger.r2(dtNum_(l.issued_value) + v);
  if (l._new) { delete l._new; tx.insert('ops.wo_line', l); } else tx.update('ops.wo_line', l.id, { issued_qty: l.issued_qty, issued_value: l.issued_value, note: reason || l.note || '' });
  return v;
}
/** prod.issue / prod.back {id, version, date, lines: [{lineId, qty}], extra: {item_id, qty, reason}}. */
function apiPrIssue_(p, user, dir) {
  var w = dtWoOf_(p.id, user), errs = [], date = dtPrDate_(p, errs), by = {}, want = [];
  if (WO_LIVE_.indexOf(w.status) < 0) throw new DtError('invalid', 'This work order is ' + w.status.replace('_', ' '));
  dtWoLines_(w.id).forEach(function (l) { by[l.id] = Object.assign({}, l); });
  (p.lines || []).forEach(function (z) { var l = by[z.lineId], q = dtPrNo_(z.qty); if (!l || q === 0) return; var it = Store.get('mdm.item', l.item_id) || {}; if (q < 0) errs.push({ field: 'q_' + l.id, message: 'Enter a quantity above 0' }); else if (!dtWholeOk_(it.base_uom, q)) errs.push({ field: 'q_' + l.id, message: it.base_uom + ' is counted in whole numbers' }); else if (dir < 0 && q > dtWoNet_(l) + 1e-6) errs.push({ field: 'q_' + l.id, message: 'Only ' + dtR4_(dtWoNet_(l)) + ' was given' }); want.push({ l: l, q: q }); });
  var ex = dir > 0 && p.extra && p.extra.item_id ? p.extra : null;
  if (ex) { var xi = Store.get('mdm.item', ex.item_id), xq = dtPrNo_(ex.qty); if (!xi || xi.company_id !== user.companyId || !dtBool_(xi.is_stocked) || xi.id === w.item_id) errs.push({ field: 'extra', message: 'Pick an item kept in stock' }); else if (!(xq > 0)) errs.push({ field: 'extra', message: 'Enter a quantity above 0' }); else if (!String(ex.reason || '').trim()) errs.push({ field: 'extraWhy', message: 'Say why' }); else { var had = Object.keys(by).map(function (k) { return by[k]; }).filter(function (l) { return l.item_id === xi.id; })[0]; want.push({ l: had || { _new: true, work_order_id: w.id, line_no: Object.keys(by).length + 1, item_id: xi.id, plan_qty: 0, issued_qty: 0, issued_value: 0, returned_qty: 0, returned_value: 0, note: String(ex.reason).trim() }, q: xq, why: String(ex.reason).trim() }); } }
  if (!want.length && !errs.length) errs.push({ field: 'lines', message: 'Enter a quantity above 0' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run(dir > 0 ? 'wo_issue' : 'wo_back', user, function (tx) {
    var j = { cr: {}, total: 0, first: '' }, dr = {};
    if (dir > 0) want.forEach(function (z) { dtPrGive_(tx, user, w, z.l, z.q, date, j, z.why); });
    else want.forEach(function (z) {
      var l = z.l, it = Store.get('mdm.item', l.item_id), net = dtWoNet_(l), val = Ledger.r2(dtNum_(l.issued_value) - dtNum_(l.returned_value)), unit = net > 0 ? val / net : 0;
      var lots = {}; Store.find('purchase.stock_ledger', function (m) { return m.source_table === 'ops.work_order' && m.source_id === w.id && m.item_id === l.item_id && m.lot_id; }).forEach(function (m) { lots[m.lot_id] = (lots[m.lot_id] || 0) + dtNum_(m.qty_out) - dtNum_(m.qty_in); });
      var left = z.q, parts = Object.keys(lots).filter(function (k) { return lots[k] > 1e-6; }).map(function (k) { var q = Math.min(left, lots[k]); left -= q; return { lot: k, q: q }; }).filter(function (x) { return x.q > 1e-9; }); if (left > 1e-9) parts.push({ lot: '', q: left });
      var mv = Stock._join(Stock.move(tx, user, parts.map(function (x) { return { movement_type: 'issue_production', date: date, item_id: l.item_id, location_id: w.from_location_id, lot_id: x.lot, qty_in: x.q, unit_cost: unit, source_table: 'ops.work_order', source_id: w.id }; })), { location_id: w.from_location_id }), v = dtNum_(mv.value), led = dtStockLedger_(user, it);
      j.first = j.first || mv.id; dr[led] = Ledger.r2((dr[led] || 0) + v); j.total = Ledger.r2(j.total + v);
      tx.update('ops.wo_line', l.id, { returned_qty: dtNum_(l.returned_qty) + z.q, returned_value: Ledger.r2(dtNum_(l.returned_value) + v) });
    });
    if (j.total) Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.stock_ledger', sourceId: j.first, module: 'X1', narration: (dir > 0 ? 'Material to ' : 'Material back from ') + w.wo_no, lines: dir > 0 ? [{ ledger_id: Ledger.setting(user, 'ledger.wip'), debit: j.total }].concat(Object.keys(j.cr).map(function (k) { return { ledger_id: k, credit: j.cr[k] }; })) : Object.keys(dr).map(function (k) { return { ledger_id: k, debit: dr[k] }; }).concat([{ ledger_id: Ledger.setting(user, 'ledger.wip'), credit: j.total }]) });
    tx.update('ops.work_order', w.id, { wip_value: Ledger.r2(dtNum_(w.wip_value) + dir * j.total), status: 'in_progress' }, p.version);
  });
  return apiPrWo_({ id: w.id }, user);
}
/** prod.output {id, version, date, good, rejected, reason, backflush, finish, batch_no, mfg_date, expiry_date}. */
function apiPrOutput_(p, user) {
  var w = dtWoOf_(p.id, user), it = Store.get('mdm.item', w.item_id), errs = [], date = dtPrDate_(p, errs), good = dtPrNo_(p.good), bad = dtPrNo_(p.rejected), plan = dtNum_(w.qty), before = dtNum_(w.done_qty) + dtNum_(w.rejected_qty), over = plan * (1 + dtNum_(dtSetting_(user, 'prod.over_pct', '10')) / 100);
  if (WO_LIVE_.indexOf(w.status) < 0) throw new DtError('invalid', 'This work order is ' + w.status.replace('_', ' '));
  if (good < 0 || bad < 0 || good + bad <= 0) errs.push({ field: 'good', message: 'Enter a quantity above 0' }); else if (!dtWholeOk_(it.base_uom, good)) errs.push({ field: 'good', message: it.base_uom + ' is counted in whole numbers' }); else if (dtNum_(w.done_qty) + good > over + 1e-6) errs.push({ field: 'good', message: 'At most ' + dtR4_(over - dtNum_(w.done_qty)) + ' more for this work order' });
  if (bad > 0 && !String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'Say why' });
  var lot = { batch_no: p.batch_no, mfg_date: p.mfg_date || date, expiry_date: p.expiry_date, date: date }; if (good > 0) dtLotCheck_(user, it, lot, 'batch_no', errs);
  var lines = dtWoLines_(w.id).map(function (l) { return Object.assign({}, l); }), need = [];
  if (p.backflush) lines.forEach(function (l) { var x = Store.get('mdm.item', l.item_id) || {}, q = dtNum_(l.plan_qty) * Math.min(1e9, (before + good + bad) / plan) - dtWoNet_(l); if (dtWholeOk_(x.base_uom, 0.5) === false) q = Math.ceil(q - 1e-6); q = dtR4_(q); if (q > 0) need.push({ l: l, q: q }); });
  else if (good > 0 && !lines.some(function (l) { return dtWoNet_(l) > 0; })) errs.push({ field: 'good', message: 'No material was given yet' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('wo_output', user, function (tx) {
    var j = { cr: {}, total: 0, first: '' }, wipLed = Ledger.setting(user, 'ledger.wip');
    need.forEach(function (z) { dtPrGive_(tx, user, w, z.l, z.q, date, j); });
    if (j.total) Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.stock_ledger', sourceId: j.first, module: 'X1', narration: 'Material to ' + w.wo_no, lines: [{ ledger_id: wipLed, debit: j.total }].concat(Object.keys(j.cr).map(function (k) { return { ledger_id: k, credit: j.cr[k] }; })) });
    var wip = Ledger.r2(dtNum_(w.wip_value) + j.total), left = plan - before, all = p.finish || good + bad >= left - 1e-6, mat = good <= 0 ? 0 : all ? wip : Ledger.r2(dtNum_(w.wip_value) * (good + bad) / left + j.total), conv = Ledger.r2(dtNum_(w.conversion_cost) * good), total = Ledger.r2(mat + conv), lotId = '';
    if (good > 0) {
      lotId = dtLotFor_(tx, user, it, lot);
      var mv = Stock.move(tx, user, [{ movement_type: 'production_output', date: date, item_id: it.id, location_id: w.to_location_id, lot_id: lotId, qty_in: good, unit_cost: total / good, source_table: 'ops.work_order', source_id: w.id }])[0];
      total = dtNum_(mv.value); conv = Ledger.r2(total - mat);
      if (total) Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.stock_ledger', sourceId: mv.id, module: 'X1', narration: 'Output of ' + w.wo_no, lines: [{ ledger_id: dtStockLedger_(user, it), debit: total }, { ledger_id: wipLed, credit: mat }, conv >= 0 ? { ledger_id: Ledger.setting(user, 'ledger.production_absorbed'), credit: conv } : { ledger_id: Ledger.setting(user, 'ledger.production_variance'), debit: -conv }] });
    }
    tx.insert('ops.wo_output', { work_order_id: w.id, output_date: date, good_qty: good, rejected_qty: bad, reason: String(p.reason || '').trim(), batch_no: lotId ? dtLotNo_(p.batch_no) : '', lot_id: lotId, material_value: mat, value: total });
    tx.update('ops.work_order', w.id, { done_qty: dtR4_(dtNum_(w.done_qty) + good), rejected_qty: dtR4_(dtNum_(w.rejected_qty) + bad), wip_value: Ledger.r2(wip - mat), status: all && good > 0 ? 'completed' : 'in_progress', closed_on: all && good > 0 ? dtDay_() : '' }, p.version);
  });
  return apiPrWo_({ id: w.id }, user);
}
/** Close early: what is left in work in progress is a loss (production variance). */
function apiPrClose_(p, user) {
  var w = dtWoOf_(p.id, user), why = String(p.reason || '').trim(), v = dtNum_(w.wip_value), errs = [], date = dtPrDate_(p, errs);
  if (WO_LIVE_.indexOf(w.status) < 0) throw new DtError('invalid', 'This work order is ' + w.status.replace('_', ' '));
  if (!why) errs.push({ field: 'reason', message: 'Say why' }); if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('wo_close', user, function (tx) {
    if (v) Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'ops.work_order', sourceId: w.id, module: 'X1', narration: 'Closed ' + w.wo_no + ' · ' + why, lines: [{ ledger_id: Ledger.setting(user, 'ledger.production_variance'), debit: v }, { ledger_id: Ledger.setting(user, 'ledger.wip'), credit: v }] });
    tx.update('ops.work_order', w.id, { status: 'closed', wip_value: 0, closed_on: dtDay_() }, p.version); tx.log('ops.work_order', w.id, 'status', 'closed: ' + why);
  });
  return apiPrWo_({ id: w.id }, user);
}

/* ---------------------------------------------------------------- MRP */
/** What is needed, level by level. */
function dtMrp_(user) {
  var today = dtDay_(), items = {}, stock = {}, supply = {}, why = {}, need = {}, buyDays = dtNum_(dtSetting_(user, 'mrp.buy_days', '7')), lead = {};
  Store.find('mdm.item', function (i) { return i.company_id === user.companyId && dtBool_(i.is_stocked) && i.status !== 'inactive'; }).forEach(function (i) { items[i.id] = i; });
  var locs = {}; Store.all('mdm.location').forEach(function (l) { locs[l.id] = Stock.usable(l); });
  Store.all('purchase.stock_balance').forEach(function (b) { if (items[b.item_id] && locs[b.location_id] && Stock.lotUsable(b.lot_id, today)) stock[b.item_id] = (stock[b.item_id] || 0) + dtNum_(b.on_hand); });
  var add = function (id, q, date, text) { if (!items[id] || !(q > 1e-6)) return; (need[id] = need[id] || []).push({ q: q, date: date && dtDay_(date) > today ? dtDay_(date) : today, why: text }); };
  var put = function (id, q) { if (q > 1e-6) supply[id] = (supply[id] || 0) + q; };
  var so = {}; Store.find('sales.sales_order', function (o) { return o.company_id === user.companyId && ['confirmed', 'part_delivered', 'credit_hold'].indexOf(o.status) >= 0; }).forEach(function (o) { so[o.id] = o; });
  Store.find('sales.so_line', function (l) { return !!so[l.sales_order_id]; }).forEach(function (l) { add(l.item_id, (dtNum_(l.qty) - dtNum_(l.delivered_qty)) * dtLineF_(l), l.promised_date, so[l.sales_order_id].so_no); });
  Store.find('ops.work_order', function (w) { return w.company_id === user.companyId && ['planned', 'released', 'in_progress'].indexOf(w.status) >= 0; }).forEach(function (w) { put(w.item_id, dtNum_(w.qty) - dtNum_(w.done_qty) - dtNum_(w.rejected_qty)); dtWoLines_(w.id).forEach(function (l) { add(l.item_id, dtNum_(l.plan_qty) - dtWoNet_(l), w.start_on, w.wo_no); }); });
  var po = {}; Store.find('purchase.purchase_order', function (o) { return o.company_id === user.companyId && ['draft', 'awaiting_approval', 'approved', 'part_received'].indexOf(o.status) >= 0; }).forEach(function (o) { po[o.id] = true; });
  Store.find('purchase.po_line', function (l) { return !!po[l.purchase_order_id] && l.item_id; }).forEach(function (l) { put(l.item_id, (dtNum_(l.qty) - dtNum_(l.accepted_qty)) * dtLineF_(l)); });
  var rq = {}; Store.find('purchase.purchase_request', function (r) { return r.company_id === user.companyId && ['rejected', 'cancelled', 'closed', 'withdrawn'].indexOf(r.status) < 0; }).forEach(function (r) { rq[r.id] = true; });
  Store.find('purchase.purchase_request_line', function (l) { return !!rq[l.purchase_request_id] && l.item_id; }).forEach(function (l) { put(l.item_id, dtToBuy_(l)); });
  // level of each item: materials come after everything made of them
  var boms = {}, level = {}; Store.find('ops.bom', function (b) { return b.company_id === user.companyId && b.status === 'active'; }).forEach(function (b) { boms[b.item_id] = { b: b, lines: dtPrLines_(b.id) }; });
  var mark = function (id, n) { if (n > 20 || (level[id] !== undefined && level[id] >= n)) return; level[id] = n; if (boms[id]) boms[id].lines.forEach(function (l) { mark(l.item_id, n + 1); }); };
  Object.keys(items).forEach(function (id) { mark(id, 0); });
  var out = []; Object.keys(items).sort(function (a, b) { return level[a] - level[b]; }).forEach(function (id) {
    var it = items[id], list = (need[id] || []).slice().sort(function (a, b) { return a.date - b.date; }), have = (stock[id] || 0) + (supply[id] || 0), total = list.reduce(function (s, x) { return s + x.q; }, 0), rol = dtNum_(it.reorder_level), after = have - total, short = total > 0 || rol > 0 ? Math.max(0, (rol > 0 ? rol : 0) - after) : 0;
    if (!(short > 1e-6)) return;
    var run = have, first = list.filter(function (x) { run -= x.q; return run < -1e-6; })[0], by = first ? first.date : today, q = short, b = boms[id];
    if (dtNum_(it.reorder_qty) > q && rol > 0) q = dtNum_(it.reorder_qty); if (dtWholeOk_(it.base_uom, 0.5) === false) q = Math.ceil(q - 1e-6); q = dtR4_(q);
    var days = b ? dtNum_(b.b.lead_days) : Store.find('mdm.vendor_item', function (v) { return v.item_id === id && dtNum_(v.lead_time_days) > 0; }).reduce(function (m, v) { return m === null ? dtNum_(v.lead_time_days) : Math.min(m, dtNum_(v.lead_time_days)); }, null); if (days === null) days = buyDays;
    var start = dtAddDays_(by, -days), seen = {}, says = list.map(function (x) { return x.why; }).filter(function (x) { if (seen[x]) return false; seen[x] = true; return true; });
    out.push({ itemId: id, item: it.name, uom: it.base_uom, act: b ? 'make' : 'buy', qty: q, need: dtR4_(total), stock: dtR4_(stock[id] || 0), coming: dtR4_(supply[id] || 0), keep: rol, by: dtYmd_(by), start: dtYmd_(start), late: start < today, days: days, why: says.slice(0, 6).join(', ') || (rol ? 'Reorder level' : ''), level: level[id] });
    if (b) b.lines.forEach(function (l) { add(l.item_id, dtPrPer_(b.b, l) * q, start, it.name); });
  });
  return out;
}
function apiMrpRun_(p, user) { var rows = dtMrp_(user); return { rows: rows, can: { make: user.can('ops.work_order.create'), buy: user.can('purchase.purchase_request.create') }, places: dtPrPlaces_(user) }; }
/** mrp.make {buy: [{itemId, qty}], make: [{itemId, qty}], fromId}: one draft request, and planned work orders. The quantities may be changed by the person. */
function apiMrpMake_(p, user) {
  var rows = {}; dtMrp_(user).forEach(function (r) { rows[r.itemId] = r; });
  var buy = (p.buy || []).filter(function (x) { return rows[x.itemId] && dtPrNo_(x.qty) > 0; }), make = (p.make || []).filter(function (x) { return rows[x.itemId] && rows[x.itemId].act === 'make' && dtPrNo_(x.qty) > 0; }), out = { orders: [], request: '' };
  if (!buy.length && !make.length) throw new DtError('invalid', 'Pick at least one');
  if (make.length && !user.can('ops.work_order.create') || buy.length && !user.can('purchase.purchase_request.create')) throw new DtError('no_access', 'msg.no_access');
  // check all before making any
  make.forEach(function (x) { var it = Store.get('mdm.item', x.itemId); if (!dtWholeOk_(it.base_uom, dtPrNo_(x.qty))) throw new DtError('invalid', it.name + ': ' + it.base_uom + ' is counted in whole numbers'); });
  if (buy.length) { var r = apiRequestSave_({ source: 'reorder_level', reason: 'Material planning', needed_by: buy.map(function (x) { return rows[x.itemId].by; }).sort()[0], lines: buy.map(function (x) { return { item_id: x.itemId, qty: dtPrNo_(x.qty), purpose: rows[x.itemId].why }; }) }, user); out.request = r.request ? r.request.no : ''; out.requestId = r.request ? r.request.id : ''; }
  make.forEach(function (x) { var y = rows[x.itemId], w = apiPrWoSave_({ itemId: x.itemId, qty: x.qty, start: y.start < dtYmd_(dtDay_()) ? dtYmd_(dtDay_()) : y.start, due: y.by < dtYmd_(dtDay_()) ? '' : y.start < dtYmd_(dtDay_()) && y.by < dtYmd_(dtDay_()) ? '' : y.by, fromId: p.fromId || '', note: 'Material planning: ' + y.why }, user); out.orders.push(w.no); });
  return out;
}
