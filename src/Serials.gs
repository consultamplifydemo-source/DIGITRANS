/**
 * Drop 14.3: serial numbers (module SER). An item kept by serial number (mdm.item.tracking serial) has one purchase.stock_lot per piece, so the
 * batch engine knows where each piece is and where it went. Goods come in without serials (receipt, opening, output, returns) and are
 * registered afterwards: serials.save moves pieces from "no serial" into their serials, in the same place, at the same cost. A delivery names
 * the serials that go (dtLotChosen_); goods not registered are not sold. A piece that came back is registered again under its own number.
 */
var SERIAL_ACTIONS = {
  'serials.home': { p: 'purchase.stock_lot.view', fn: function (p, u) { return apiSrHome_(p, u); } },
  'serials.save': { p: 'purchase.stock_lot.serial', fn: function (p, u) { return apiSrSave_(p, u); } },
  'serials.find': { any: ['purchase.stock_lot.view', 'sales.delivery.view', 'sales.sales_order.view'], fn: function (p, u) { return apiSrFind_(p, u); } },
  'serials.get': { any: ['purchase.stock_lot.view', 'sales.delivery.view', 'sales.sales_order.view'], fn: function (p, u) { return apiSrGet_(p, u); } },
  'serials.rename': { p: 'purchase.stock_lot.serial', fn: function (p, u) { return apiSrRename_(p, u); } }
};
function dtSerialTile_(user) { return Store.find('mdm.item', function (i) { return i.company_id === user.companyId && Stock.serial(i); }).length > 0; }
/** Pieces without a serial, per item and place. */
function apiSrHome_(p, user) {
  var items = {}, locs = {}; Store.find('mdm.item', function (i) { return i.company_id === user.companyId && Stock.serial(i); }).forEach(function (i) { items[i.id] = i; }); Store.all('mdm.location').forEach(function (l) { locs[l.id] = l; });
  return { canSave: user.can('purchase.stock_lot.serial'), rows: Store.find('purchase.stock_balance', function (b) { return !!items[b.item_id] && !b.lot_id && dtNum_(b.on_hand) > 1e-9 && locs[b.location_id]; }).map(function (b) { return { itemId: b.item_id, item: items[b.item_id].name, code: items[b.item_id].code, locationId: b.location_id, place: locs[b.location_id].name, qty: Math.floor(dtNum_(b.on_hand) + 1e-9) }; }).sort(function (a, b) { return a.item.localeCompare(b.item) || a.place.localeCompare(b.place); }),
    stock: Object.keys(items).map(function (k) { var n = 0, all = 0; Store.find('purchase.stock_balance', function (b) { return b.item_id === k; }).forEach(function (b) { all += dtNum_(b.on_hand); if (b.lot_id) n += dtNum_(b.on_hand); }); return { item: items[k].name, all: all, known: n }; }) };
}
function dtSerialList_(v) { return (Array.isArray(v) ? v : String(v || '').split(/[\n,;\t]+/)).map(dtLotNo_).filter(String); }
/** serials.save {itemId, locationId, serials: text or list}. */
function apiSrSave_(p, user) {
  var it = Store.get('mdm.item', p.itemId), loc = Store.get('mdm.location', p.locationId), list = dtSerialList_(p.serials), errs = [], seen = {};
  if (!it || it.company_id !== user.companyId || !Stock.serial(it)) throw new DtError('not_found', 'Not found'); if (!loc) throw new DtError('not_found', 'Not found');
  if (!list.length) errs.push({ field: 'serials', message: 'msg.required' }); else if (list.length > 200) errs.push({ field: 'serials', message: 'At most 200 at a time' });
  var bal = Store.find('purchase.stock_balance', function (b) { return b.item_id === it.id && b.location_id === loc.id && !b.lot_id; })[0], have = bal ? Math.floor(dtNum_(bal.on_hand) + 1e-9) : 0;
  if (list.length > have) errs.push({ field: 'serials', message: list.length + ' numbers, but only ' + have + ' here without a serial' });
  list.forEach(function (no) { if (seen[no]) errs.push({ field: 'serials', message: no + ' is there twice' }); seen[no] = true; if (no.length > 40) errs.push({ field: 'serials', message: no + ': at most 40 characters' }); });
  var lots = {}; Store.find('purchase.stock_lot', function (l) { return l.item_id === it.id; }).forEach(function (l) { lots[l.lot_no] = l; });
  list.forEach(function (no) { var l = lots[no]; if (!l) return; if (Store.find('purchase.stock_balance', function (b) { return b.lot_id === l.id && dtNum_(b.on_hand) > 1e-9; }).length) errs.push({ field: 'serials', message: no + ' is already in stock' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs.slice(0, 5));
  Tx.run('serials_save', user, function (tx) {
    var date = dtDay_(), out = Stock.move(tx, user, [{ movement_type: 'transfer_out', date: date, item_id: it.id, location_id: loc.id, qty_out: list.length, exact: true, noLots: true, source_table: 'mdm.item', source_id: it.id }])[0], total = -dtNum_(out.value), given = 0;
    list.forEach(function (no, i) {
      var l = lots[no], id, v = i === list.length - 1 ? Ledger.r2(total - given) : Ledger.r2(total / list.length); given = Ledger.r2(given + v);
      if (l) { id = l.id; tx.update('purchase.stock_lot', id, { received_on: date, status: l.status === 'recalled' ? 'recalled' : 'available' }); }
      else id = tx.insert('purchase.stock_lot', { item_id: it.id, lot_no: no, received_on: date, status: 'available', mfg_date: '', expiry_date: '', retest_date: '', mrp: '', vendor_party_id: '', goods_receipt_id: '', coa_ref: '', status_reason: '', status_by: '', status_at: '' }).id;
      Stock.move(tx, user, [{ movement_type: 'transfer_in', date: date, item_id: it.id, location_id: loc.id, lot_id: id, qty_in: 1, unit_cost: v, source_table: 'mdm.item', source_id: it.id }]);
    });
    tx.log('mdm.item', it.id, 'status', list.length + ' serial numbers: ' + list.slice(0, 10).join(', ') + (list.length > 10 ? '…' : ''));
  });
  return apiSrHome_({}, user);
}
/** Where a piece is now, from whom and to whom. */
function dtSerialWhere_(lot) {
  var b = Store.find('purchase.stock_balance', function (x) { return x.lot_id === lot.id && dtNum_(x.on_hand) > 1e-9; })[0]; if (b) return { state: lot.status === 'available' || !lot.status ? 'in_stock' : lot.status, place: (Store.get('mdm.location', b.location_id) || {}).name || '' };
  var s = dtSerialSale_(lot); return s ? { state: 'sold', place: s.customer } : { state: 'gone', place: '' };
}
/**
 * Drop 19.3: the serial numbers a bill covers, by order line: {so_line_id: ['SN1', …]}. A bill stores every delivery of its order made
 * so far, so the deliveries an earlier bill of the same order already covered are left out (an order billed in parts).
 */
function dtInvoiceSerials_(inv) {
  var ids = dtWkJson_(inv.delivery_ids), before = {}, out = {}, items = {};
  Store.find('sales.invoice', function (x) { return x.sales_order_id === inv.sales_order_id && x.id !== inv.id && x.status !== 'cancelled' && new Date(x.created_at) < new Date(inv.created_at); })
    .forEach(function (x) { dtWkJson_(x.delivery_ids).forEach(function (d) { before[d] = true; }); });
  ids = ids.filter(function (d) { return !before[d]; }); if (!ids.length) return out;
  var mine = {}; ids.forEach(function (d) { mine[d] = true; });
  Store.find('sales.delivery_line', function (l) { return mine[l.delivery_id] && l.lot_id; }).forEach(function (l) {
    if (items[l.item_id] === undefined) items[l.item_id] = Stock.serial(Store.get('mdm.item', l.item_id) || {});
    if (!items[l.item_id]) return; var lot = Store.get('purchase.stock_lot', l.lot_id); if (!lot) return;
    (out[l.so_line_id] = out[l.so_line_id] || []).push(lot.lot_no);
  });
  Object.keys(out).forEach(function (k) { out[k].sort(); });
  return out;
}
/** The last delivery of a piece: {date, customer, partyId, deliveryNo, orderId}. */
function dtSerialSale_(lot) {
  var m = Store.find('purchase.stock_ledger', function (r) { return r.lot_id === lot.id && r.movement_type === 'dispatch' && r.source_table === 'sales.delivery'; }).sort(function (a, b) { return new Date(b.posted_at) - new Date(a.posted_at); })[0]; if (!m) return null;
  var d = Store.get('sales.delivery', m.source_id) || {}, o = Store.get('sales.sales_order', d.sales_order_id) || {}; return { date: dtYmd_(dtDay_(m.movement_date)), customer: dtParty_(o.customer_party_id).name || '', partyId: o.customer_party_id || '', deliveryNo: d.delivery_no || '', orderId: o.id || '', orderNo: o.so_no || '' };
}
function apiSrFind_(p, user) {
  var q = dtLotNo_(p.q), items = {}; Store.find('mdm.item', function (i) { return i.company_id === user.companyId && Stock.serial(i); }).forEach(function (i) { items[i.id] = i; });
  if (q.length < 2) return { rows: [] };
  return { rows: Store.find('purchase.stock_lot', function (l) { return !!items[l.item_id] && String(l.lot_no).indexOf(q) >= 0; }).slice(0, 50).map(function (l) { var w = dtSerialWhere_(l); return { id: l.id, no: l.lot_no, item: items[l.item_id].name, state: w.state, place: w.place }; }) };
}
function apiSrGet_(p, user) {
  var l = Store.get('purchase.stock_lot', p.id), it = l ? Store.get('mdm.item', l.item_id) : null; if (!it || it.company_id !== user.companyId || !Stock.serial(it)) throw new DtError('not_found', 'Not found');
  var w = dtSerialWhere_(l), s = dtSerialSale_(l), names = dtNames_(), label = { 'purchase.purchase_request': 'pr_no', 'sales.delivery': 'delivery_no', 'sales.credit_note': 'credit_no', 'purchase.stock_transfer': 'transfer_no', 'purchase.inventory_adjustment': 'adj_no', 'ops.work_order': 'wo_no', 'purchase.debit_note': 'debit_no' };
  return { id: l.id, version: l.version, no: l.lot_no, itemId: it.id, item: it.name, state: w.state, place: w.place, sale: s, canRename: user.can('purchase.stock_lot.serial'), warranty: typeof dtWarranty_ === 'function' ? dtWarranty_(l, it, s) : null,
    history: Store.find('purchase.stock_ledger', function (r) { return r.lot_id === l.id; }).sort(function (a, b) { return new Date(b.posted_at) - new Date(a.posted_at); }).slice(0, 60).map(function (r) { var src = label[r.source_table] ? Store.get(r.source_table, r.source_id) : null; return { date: dtYmd_(dtDay_(r.movement_date)), kind: r.movement_type, 'in': dtNum_(r.qty_in) > 0, place: (Store.get('mdm.location', r.location_id) || {}).name || '', doc: src ? src[label[r.source_table]] : '', by: names[r.posted_by] || '' }; }) };
}
/** A number typed wrong. */
function apiSrRename_(p, user) {
  var l = Store.get('purchase.stock_lot', p.id), it = l ? Store.get('mdm.item', l.item_id) : null, no = dtLotNo_(p.no), errs = []; if (!it || it.company_id !== user.companyId || !Stock.serial(it)) throw new DtError('not_found', 'Not found');
  if (!no) errs.push({ field: 'no', message: 'msg.required' }); else if (no.length > 40) errs.push({ field: 'no', message: 'At most 40 characters' }); else if (no !== l.lot_no && Store.find('purchase.stock_lot', function (x) { return x.item_id === it.id && x.lot_no === no; }).length) errs.push({ field: 'no', message: no + ' is already used' });
  if (!String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'Say why' }); if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('serial_rename', user, function (tx) { tx.update('purchase.stock_lot', l.id, { lot_no: no }, p.version); tx.log('purchase.stock_lot', l.id, 'status', l.lot_no + ' → ' + no + ': ' + String(p.reason).trim()); });
  return apiSrGet_({ id: l.id }, user);
}
