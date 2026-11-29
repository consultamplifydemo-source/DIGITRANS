/**
 * Drop 21.5: kitchen orders (module KOT). Recipes (a dish → its ingredients for a yield), dining tables, kitchen orders from the
 * floor (each line new → cooking → ready → served), the kitchen screen, and billing a table at the counter (Pos.gs `apiPosSell_`,
 * one counter bill for every open order of the table). When the bill is made the ingredients of the dishes with a recipe leave the
 * counter's store at average cost (Dr stores consumed / Cr stock); what the store does not hold is told to the store manager.
 */
var KITCHEN_ACTIONS = {
  'kot.home': { p: 'ops.kitchen_order.view', fn: function (p, u) { return apiKotHome_(p, u); } },
  'kot.tableSave': { any: ['ops.dining_table.create', 'ops.dining_table.edit'], fn: function (p, u) { return apiKotTableSave_(p, u); } },
  'kot.recipeSave': { any: ['ops.recipe.create', 'ops.recipe.edit'], fn: function (p, u) { return apiKotRecipeSave_(p, u); } },
  'kot.order': { p: 'ops.kitchen_order.create', fn: function (p, u) { return apiKotOrder_(p, u); } },
  'kot.step': { p: 'ops.kitchen_order_line.edit', fn: function (p, u) { return apiKotStep_(p, u); } },
  'kot.table': { p: 'ops.kitchen_order.view', fn: function (p, u) { return apiKotTable_(p, u); } },
  'kot.bill': { p: 'sales.pos_bill.create', fn: function (p, u) { return apiKotBill_(p, u); } }
};
var INDUSTRY_ACTIONS = (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS) || {};   // files load in name order on Apps Script
Object.keys(KITCHEN_ACTIONS).forEach(function (k) { INDUSTRY_ACTIONS[k] = KITCHEN_ACTIONS[k]; });
var KOT_STEPS_ = { new: 'cooking', cooking: 'ready', ready: 'served' };
function dtKotOn_(user) { dtIndOn_(user, 'KOT', 'ops.kitchen_order'); }
function dtKotOpen_(user, tableId) { return Store.find('ops.kitchen_order', function (k) { return k.company_id === user.companyId && k.status === 'open' && (!tableId || k.table_id === tableId); }); }
function dtKotLines_(orders) { var ids = {}; orders.forEach(function (k) { ids[k.id] = k; }); return Store.find('ops.kitchen_order_line', function (l) { return ids[l.kitchen_order_id]; }); }
function dtKotLineOut_(l, k, t) { var it = Store.get('mdm.item', l.item_id) || {}; return { id: l.id, version: l.version, kotNo: k.kot_no, table: t ? t.name : '', itemId: l.item_id, dish: it.name || '', qty: dtNum_(l.qty), note: l.note || '', status: l.status, at: k.created_at ? new Date(k.created_at).toISOString() : '' }; }
/** kot.home: tables with what is open on each, the kitchen queue (not yet served, oldest first), dishes, recipes. */
function apiKotHome_(p, user) {
  dtKotOn_(user); var tables = Store.find('ops.dining_table', function (t) { return t.company_id === user.companyId; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), undefined, { numeric: true }); }), byT = {}; tables.forEach(function (t) { byT[t.id] = t; });
  var open = dtKotOpen_(user), byK = {}; open.forEach(function (k) { byK[k.id] = k; }); var lines = dtKotLines_(open);
  var queue = lines.filter(function (l) { return ['new', 'cooking', 'ready'].indexOf(l.status) >= 0; }).map(function (l) { var k = byK[l.kitchen_order_id]; return dtKotLineOut_(l, k, byT[k.table_id]); }).sort(function (a, b) { return a.at.localeCompare(b.at); });
  var dishes = Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && dtBool_(i.is_sold) !== false; }).map(function (i) { return { id: i.id, name: i.name, stocked: dtBool_(i.is_stocked) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var recipes = Store.find('ops.recipe', function (r) { return r.company_id === user.companyId; }).map(function (r) { return { id: r.id, version: r.version, dishId: r.dish_item_id, dish: (Store.get('mdm.item', r.dish_item_id) || {}).name || '', yield: dtNum_(r.yield_qty), status: r.status, lines: Store.find('ops.recipe_line', function (x) { return x.recipe_id === r.id; }).map(function (x) { var it = Store.get('mdm.item', x.item_id) || {}; return { itemId: x.item_id, item: it.name || '', uom: it.base_uom || '', qty: dtNum_(x.qty) }; }) }; }).sort(function (a, b) { return a.dish.localeCompare(b.dish); });
  return { tables: tables.map(function (t) { var mine = open.filter(function (k) { return k.table_id === t.id; }), ls = lines.filter(function (l) { return mine.some(function (k) { return k.id === l.kitchen_order_id; }) && l.status !== 'cancelled'; }); return { id: t.id, version: t.version, name: t.name, area: t.area || '', seats: dtNum_(t.seats) || '', status: t.status, orders: mine.length, dishes: ls.reduce(function (s, l) { return s + dtNum_(l.qty); }, 0), waiting: ls.filter(function (l) { return l.status !== 'served'; }).length }; }),
    queue: queue, dishes: dishes, recipes: recipes, ingredients: Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && dtBool_(i.is_stocked); }).map(function (i) { return { id: i.id, name: i.name, uom: i.base_uom }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    counterOpen: typeof dtPosSession_ === 'function' && !!dtPosSession_(user),
    can: { tables: user.can('ops.dining_table.create'), recipes: user.can('ops.recipe.create'), order: user.can('ops.kitchen_order.create'), cook: user.can('ops.kitchen_order_line.edit'), bill: user.can('sales.pos_bill.create') } };
}
/** kot.tableSave {id, version, name, area, seats, status}. */
function apiKotTableSave_(p, user) {
  dtKotOn_(user); var x = p.id ? Store.get('ops.dining_table', p.id) : null; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  var name = String(p.name || '').trim(); if (!name) throw new DtError('invalid', 'invalid', [{ field: 'name', message: 'msg.required' }]);
  if (Store.find('ops.dining_table', function (t) { return t.company_id === user.companyId && t.name.toLowerCase() === name.toLowerCase() && t.id !== (x && x.id); }).length) throw new DtError('invalid', 'invalid', [{ field: 'name', message: name + ' is there already' }]);
  if (x && p.status === 'inactive' && dtKotOpen_(user, x.id).length) throw new DtError('invalid', 'This table has an open order');
  var row = { name: name, area: String(p.area || '').trim(), seats: p.seats ? Math.round(dtPrNo_(p.seats)) : '', status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'table_edit' : 'table_create', user, function (tx) { if (x) tx.update('ops.dining_table', x.id, row, p.version); else tx.insert('ops.dining_table', row); });
  return apiKotHome_({}, user);
}
/** kot.recipeSave {dishId, yield, lines: [{itemId, qty}], status}: one recipe a dish, replaced whole. */
function apiKotRecipeSave_(p, user) {
  dtKotOn_(user); var dish = Store.get('mdm.item', p.dishId), errs = [], y = dtPrNo_(p.yield || 1);
  if (!dish || dish.company_id !== user.companyId) errs.push({ field: 'dishId', message: 'Pick the dish' });
  if (!(y > 0)) errs.push({ field: 'yield', message: 'How many dishes it makes' });
  var lines = (p.lines || []).filter(function (l) { return l.itemId; }), seen = {};
  if (!lines.length) errs.push({ field: 'lines', message: 'Add the ingredients' });
  lines.forEach(function (l, i) { var it = Store.get('mdm.item', l.itemId); if (!it || !dtBool_(it.is_stocked)) errs.push({ field: 'lines', message: 'Line ' + (i + 1) + ': pick an ingredient kept in stock' }); else if (dish && it.id === dish.id) errs.push({ field: 'lines', message: 'A dish is not its own ingredient' }); else if (seen[it.id]) errs.push({ field: 'lines', message: it.name + ' is there twice' }); seen[l.itemId] = 1; if (!(dtPrNo_(l.qty) > 0)) errs.push({ field: 'lines', message: 'Line ' + (i + 1) + ': enter the quantity' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var r = Store.find('ops.recipe', function (x) { return x.company_id === user.companyId && x.dish_item_id === dish.id; })[0];
  Tx.run(r ? 'recipe_edit' : 'recipe_create', user, function (tx) {
    var id = r ? r.id : tx.insert('ops.recipe', { dish_item_id: dish.id, yield_qty: y, status: 'active' }).id;
    if (r) { tx.update('ops.recipe', r.id, { yield_qty: y, status: p.status === 'inactive' ? 'inactive' : 'active' }); Store.find('ops.recipe_line', function (x) { return x.recipe_id === r.id; }).forEach(function (x) { tx.update('ops.recipe_line', x.id, { deleted_at: new Date() }); }); }
    lines.forEach(function (l) { tx.insert('ops.recipe_line', { recipe_id: id, item_id: l.itemId, qty: dtPrNo_(l.qty) }); });
  });
  return apiKotHome_({}, user);
}
/** kot.order {tableId, guests, note, lines: [{itemId, qty, note}]}: a kitchen order for a table; it goes to the kitchen screen. */
function apiKotOrder_(p, user) {
  dtKotOn_(user); var t = Store.get('ops.dining_table', p.tableId), errs = []; if (!t || t.company_id !== user.companyId || t.status !== 'active') errs.push({ field: 'tableId', message: 'Pick the table' });
  var lines = (p.lines || []).filter(function (l) { return l.itemId && dtPrNo_(l.qty) > 0; }); if (!lines.length) errs.push({ field: 'lines', message: 'Add a dish' });
  lines.forEach(function (l) { var it = Store.get('mdm.item', l.itemId); if (!it || it.company_id !== user.companyId || it.status !== 'active') errs.push({ field: 'lines', message: 'Pick the dishes from the list' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var id;
  Tx.run('kot_create', user, function (tx) {
    id = tx.insert('ops.kitchen_order', { kot_no: Numbers.next(tx, user, 'kitchen_order'), table_id: t.id, guests: p.guests ? Math.round(dtPrNo_(p.guests)) : '', note: String(p.note || '').trim(), status: 'open' }).id;
    lines.forEach(function (l) { tx.insert('ops.kitchen_order_line', { kitchen_order_id: id, item_id: l.itemId, qty: dtPrNo_(l.qty), note: String(l.note || '').trim(), status: 'new' }); });
  });
  var out = apiKotTable_({ tableId: t.id }, user); out.kotNo = Store.get('ops.kitchen_order', id).kot_no; return out;
}
/** kot.step {id, version, to, reason}: the kitchen moves a line on (new → cooking → ready → served); a new line can be cancelled. */
function apiKotStep_(p, user) {
  dtKotOn_(user); var l = Store.get('ops.kitchen_order_line', p.id); if (!l || l.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var k = Store.get('ops.kitchen_order', l.kitchen_order_id); if (k.status !== 'open') throw new DtError('invalid', 'This order is closed');
  if (p.to === 'cancelled') { if (l.status !== 'new') throw new DtError('invalid', 'Only a dish not yet started can be cancelled'); if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]); }
  else if (KOT_STEPS_[l.status] !== p.to) throw new DtError('invalid', 'This dish is ' + l.status + ' already');
  Tx.run('kot_step', user, function (tx) { tx.update('ops.kitchen_order_line', l.id, p.to === 'cancelled' ? { status: 'cancelled', cancel_reason: String(p.reason).trim() } : { status: p.to }, p.version);
    if (!Store.find('ops.kitchen_order_line', function (x) { return x.kitchen_order_id === k.id && x.id !== l.id && x.status !== 'cancelled'; }).length && p.to === 'cancelled') tx.update('ops.kitchen_order', k.id, { status: 'cancelled' }); });
  return p.table ? apiKotTable_({ tableId: k.table_id }, user) : apiKotHome_({}, user);
}
/** kot.table {tableId}: the table's open orders, its dishes added up, and the total the counter will bill. */
function apiKotTable_(p, user) {
  dtKotOn_(user); var t = Store.get('ops.dining_table', p.tableId); if (!t || t.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var open = dtKotOpen_(user, t.id), byK = {}; open.forEach(function (k) { byK[k.id] = k; });
  var lines = dtKotLines_(open).map(function (l) { return dtKotLineOut_(l, byK[l.kitchen_order_id], t); }), sum = {};
  lines.filter(function (l) { return l.status !== 'cancelled'; }).forEach(function (l) { sum[l.itemId] = sum[l.itemId] || { itemId: l.itemId, dish: l.dish, qty: 0 }; sum[l.itemId].qty += l.qty; });
  return { table: { id: t.id, name: t.name }, orders: open.map(function (k) { return { id: k.id, no: k.kot_no, guests: dtNum_(k.guests) || '', note: k.note || '' }; }), lines: lines, bill: Object.keys(sum).map(function (k) { return sum[k]; }), allServed: lines.length > 0 && lines.every(function (l) { return ['served', 'cancelled'].indexOf(l.status) >= 0; }) && lines.some(function (l) { return l.status === 'served'; }) };
}
/** kot.bill {tableId, customerId, payments, token}: every open order of the table on one counter bill; ingredients taken out by recipe. */
function apiKotBill_(p, user) {
  var tb = apiKotTable_(p, user); if (!tb.bill.length) throw new DtError('invalid', 'Nothing to bill on this table');
  if (!tb.allServed) throw new DtError('invalid', 'Serve every dish first, or cancel what was not made');
  var sale = apiPosSell_({ customerId: p.customerId || '', lines: tb.bill.map(function (b) { return { item_id: b.itemId, qty: b.qty }; }), payments: p.payments || [], token: p.token }, user);
  var pb = Store.find('sales.pos_bill', function (b) { return b.invoice_id === sale.invoiceId; })[0], loc = dtPosLoc_(user), date = dtDay_(), short = [];
  Tx.run('kot_bill', user, function (tx) {
    dtKotOpen_(user, p.tableId).forEach(function (k) { tx.update('ops.kitchen_order', k.id, { pos_bill_id: pb ? pb.id : '', status: 'billed' }); });
    if (user.modules.X1 === false) return;
    var need = {}; tb.bill.forEach(function (b) { var r = Store.find('ops.recipe', function (x) { return x.company_id === user.companyId && x.dish_item_id === b.itemId && x.status === 'active'; })[0]; if (!r) return;
      Store.find('ops.recipe_line', function (x) { return x.recipe_id === r.id; }).forEach(function (x) { need[x.item_id] = (need[x.item_id] || 0) + dtNum_(x.qty) * b.qty / (dtNum_(r.yield_qty) || 1); }); });
    var cr = {}, total = 0, first = '';
    Object.keys(need).forEach(function (id) { var it = Store.get('mdm.item', id), q = dtR4_(need[id]), have = Math.max(0, Stock.available(tx, id, loc)), take = dtR4_(Math.min(q, have)); if (take < q - 1e-9) short.push(it.name + ' ' + dtR4_(q - take) + ' ' + it.base_uom);
      if (take <= 0) return; var mv = Stock.move(tx, user, [{ movement_type: 'issue_internal', date: date, item_id: id, location_id: loc, qty_out: take, source_table: 'sales.pos_bill', source_id: pb ? pb.id : '' }])[0], v = -dtNum_(mv.value), led = dtStockLedger_(user, it); first = first || mv.id; cr[led] = Ledger.r2((cr[led] || 0) + v); total = Ledger.r2(total + v); });
    if (total) Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.stock_ledger', sourceId: first, module: 'X1', narration: 'Ingredients for ' + sale.no + ' (' + tb.table.name + ')', lines: [{ ledger_id: Ledger.setting(user, 'ledger.consumption'), debit: total }].concat(Object.keys(cr).map(function (k) { return { ledger_id: k, credit: cr[k] }; })) });
    if (short.length) dtUsersWith_(user, 'purchase.stock_balance.view').forEach(function (u) { dtNotify_(tx, u.id, 'Kitchen used more than the store holds (' + sale.no + '): ' + short.join(', '), 'stock'); });
  });
  return Object.assign(sale, { short: short });
}
