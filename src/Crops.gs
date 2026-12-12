/**
 * Drop 21.19: crops and livestock (module CRP). Plots (fields, sheds, ponds); cycles: a crop (season, area, sowing) or a batch of
 * animals (head count) on a plot; inputs taken from stock (seed, fertiliser, feed: Dr work in progress / Cr stock at average cost),
 * labour and other costs noted against it, deaths and yields recorded; the harvest goes into stock at the cycle's cost (Dr stock /
 * Cr work in progress for the inputs, Cr production costs absorbed for labour and other costs); cost per acre and per unit harvested.
 */
var CROP_ACTIONS = {
  'crp.home': { p: 'ops.crop_cycle.view', fn: function (p, u) { return apiCrpHome_(p, u); } },
  'crp.plotSave': { any: ['ops.plot.create', 'ops.plot.edit'], fn: function (p, u) { return apiCrpPlotSave_(p, u); } },
  'crp.start': { p: 'ops.crop_cycle.create', fn: function (p, u) { return apiCrpStart_(p, u); } },
  'crp.get': { p: 'ops.crop_cycle.view', fn: function (p, u) { return apiCrpGet_(p, u); } },
  'crp.entry': { p: 'ops.cycle_entry.create', fn: function (p, u) { return apiCrpEntry_(p, u); } },
  'crp.close': { p: 'ops.crop_cycle.edit', fn: function (p, u) { return apiCrpClose_(p, u); } }
};
dtIndRegister_(CROP_ACTIONS);
function dtCrpOn_(user) { dtIndOn_(user, 'CRP', 'ops.crop_cycle'); }
function dtCrpSums_(c) {
  var es = Store.find('ops.cycle_entry', function (e) { return e.cycle_id === c.id; }), sum = function (k) { return Ledger.r2(es.filter(function (e) { return e.kind === k; }).reduce(function (s, e) { return s + dtNum_(e.amount); }, 0)); }, qty = function (k) { return es.filter(function (e) { return e.kind === k; }).reduce(function (s, e) { return s + dtNum_(e.qty); }, 0); };
  var inputs = sum('input'), labour = sum('labour'), other = sum('other_cost'), total = Ledger.r2(inputs + labour + other), harvested = qty('harvest'), deaths = qty('death');
  return { inputs: inputs, labour: labour, other: other, total: total, harvested: harvested, deaths: deaths, alive: c.kind === 'livestock' ? dtNum_(c.head_count) - deaths : null, yield: qty('yield'), perAcre: dtNum_(c.area_acres) > 0 ? Ledger.r2(total / dtNum_(c.area_acres)) : null, perUnit: harvested > 0 ? Ledger.r2(total / harvested) : null };
}
function dtCrpRow_(c) { var pl = Store.get('ops.plot', c.plot_id) || {}, it = c.output_item_id ? Store.get('mdm.item', c.output_item_id) : null; return Object.assign({ id: c.id, version: c.version, no: c.cycle_no, kind: c.kind, plotId: c.plot_id, plot: pl.name || '', name: c.name, season: c.season || '', area: dtNum_(c.area_acres) || '', heads: dtNum_(c.head_count) || '', started: dtYmd_(c.started_on), ended: c.ended_on ? dtYmd_(c.ended_on) : '', outputId: c.output_item_id || '', output: it ? it.name : '', uom: it ? it.base_uom : '', status: c.status }, dtCrpSums_(c)); }
function apiCrpHome_(p, user) {
  dtCrpOn_(user); var co = user.companyId;
  return { plots: Store.find('ops.plot', function (x) { return x.company_id === co; }).map(function (x) { return { id: x.id, version: x.version, name: x.name, kind: x.kind, area: dtNum_(x.area_acres) || '', location: x.location || '', status: x.status }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    cycles: Store.find('ops.crop_cycle', function (c) { return c.company_id === co && (p.all || c.status === 'running'); }).map(dtCrpRow_).sort(function (a, b) { return b.started.localeCompare(a.started); }),
    items: dtIndItems_(user).filter(function (i) { return i.kind !== 'service'; }), stores: dtIndStores_(user),
    can: { plots: user.can('ops.plot.create'), start: user.can('ops.crop_cycle.create'), entry: user.can('ops.cycle_entry.create'), close: user.can('ops.crop_cycle.edit') } };
}
/** crp.plotSave {id, version, name, kind, area, location, status}. */
function apiCrpPlotSave_(p, user) {
  dtCrpOn_(user); var x = p.id ? Store.get('ops.plot', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' }); if (['field', 'shed', 'pond', 'greenhouse', 'other'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim(), kind: p.kind, area_acres: p.area ? dtPrNo_(p.area) : '', location: String(p.location || '').trim(), status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'plot_edit' : 'plot_create', user, function (tx) { if (x) tx.update('ops.plot', x.id, row, p.version); else tx.insert('ops.plot', row); });
  return apiCrpHome_({}, user);
}
/** crp.start {kind, plotId, name, season, area, heads, started, outputItemId, locationId}: one running cycle a plot. */
function apiCrpStart_(p, user) {
  dtCrpOn_(user); var pl = Store.get('ops.plot', p.plotId), errs = [];
  if (['crop', 'livestock'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
  if (!pl || pl.company_id !== user.companyId || pl.status !== 'active') errs.push({ field: 'plotId', message: 'Pick the plot' });
  else if (Store.find('ops.crop_cycle', function (c) { return c.plot_id === pl.id && c.status === 'running'; }).length) errs.push({ field: 'plotId', message: pl.name + ' has a cycle running' });
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (p.kind === 'livestock' && !(Math.round(dtPrNo_(p.heads)) > 0)) errs.push({ field: 'heads', message: 'How many animals' });
  var d = p.started ? dtDateIn_(p.started) : dtDay_(); if (d === 'bad' || d > dtDay_()) errs.push({ field: 'started', message: 'Up to today' });
  var it = p.outputItemId ? Store.get('mdm.item', p.outputItemId) : null; if (p.outputItemId && (!it || !dtBool_(it.is_stocked))) errs.push({ field: 'outputItemId', message: 'Pick an item kept in stock' });
  var loc = Store.get('mdm.location', p.locationId); if (!loc || loc.company_id !== user.companyId) errs.push({ field: 'locationId', message: 'Pick the store' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var id; Tx.run('cycle_start', user, function (tx) { id = tx.insert('ops.crop_cycle', { cycle_no: Numbers.next(tx, user, 'crop_cycle'), kind: p.kind, plot_id: pl.id, name: String(p.name).trim(), season: String(p.season || '').trim(), area_acres: p.area ? dtPrNo_(p.area) : (pl.area_acres || ''), head_count: p.kind === 'livestock' ? Math.round(dtPrNo_(p.heads)) : '', started_on: d, output_item_id: it ? it.id : '', location_id: loc.id, status: 'running' }).id; });
  return apiCrpGet_({ id: id }, user);
}
function apiCrpGet_(p, user) {
  dtCrpOn_(user); var c = Store.get('ops.crop_cycle', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var r = dtCrpRow_(c); r.entries = Store.find('ops.cycle_entry', function (e) { return e.cycle_id === c.id; }).sort(function (a, b) { return dtDay_(b.entry_on) - dtDay_(a.entry_on); }).map(function (e) { var it = e.item_id ? Store.get('mdm.item', e.item_id) : null; return { kind: e.kind, on: dtYmd_(e.entry_on), item: it ? it.name : '', uom: it ? it.base_uom : '', qty: e.qty === '' || e.qty == null ? '' : dtNum_(e.qty), amount: dtNum_(e.amount), note: e.note || '' }; });
  return r;
}
/**
 * crp.entry {id, kind, on, itemId, qty, amount, note}: input (from stock), labour or other cost, death, yield, or the harvest into
 * stock at the cycle's cost so far (a cycle is harvested once; it then closes).
 */
function apiCrpEntry_(p, user) {
  dtCrpOn_(user); var c = Store.get('ops.crop_cycle', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); if (c.status !== 'running') throw new DtError('invalid', 'This cycle is ' + dtWordOf_(c.status));
  var kind = p.kind, d = p.on ? dtDateIn_(p.on) : dtDay_(), q = p.qty === '' || p.qty == null ? 0 : dtPrNo_(p.qty), amt = p.amount === '' || p.amount == null ? 0 : dtPrNo_(p.amount);
  if (['input', 'labour', 'other_cost', 'death', 'yield', 'harvest'].indexOf(kind) < 0) throw new DtError('invalid', 'invalid', [{ field: 'kind', message: 'Pick what happened' }]);
  if (d === 'bad' || d > dtDay_() || d < dtDay_(c.started_on)) throw new DtError('invalid', 'invalid', [{ field: 'on', message: 'From the start of the cycle to today' }]);
  if (['input', 'death', 'yield', 'harvest'].indexOf(kind) >= 0 && !(q > 0)) throw new DtError('invalid', 'invalid', [{ field: 'qty', message: 'Enter the quantity' }]);
  if (['labour', 'other_cost'].indexOf(kind) >= 0 && !(amt > 0)) throw new DtError('invalid', 'invalid', [{ field: 'amount', message: 'Enter the cost' }]);
  if (kind === 'death' && c.kind === 'livestock' && q > dtCrpSums_(c).alive) throw new DtError('invalid', 'invalid', [{ field: 'qty', message: 'Only ' + dtCrpSums_(c).alive + ' alive' }]);
  var it = kind === 'input' ? Store.get('mdm.item', p.itemId) : kind === 'harvest' ? Store.get('mdm.item', c.output_item_id) : null;
  if (kind === 'input' && (!it || !dtBool_(it.is_stocked))) throw new DtError('invalid', 'invalid', [{ field: 'itemId', message: 'Pick an input kept in stock' }]);
  if (kind === 'harvest' && !it) throw new DtError('invalid', 'invalid', [{ field: 'kind', message: 'Set what is harvested on the cycle first' }]);
  var wip = Ledger.setting(user, 'ledger.wip');
  Tx.run('cycle_' + kind, user, function (tx) {
    var row = { cycle_id: c.id, kind: kind, entry_on: d, item_id: it ? it.id : '', qty: q || '', amount: Ledger.r2(amt), note: String(p.note || '').trim() };
    if (kind === 'input' && user.modules.X1 !== false) {
      var mv = Stock.move(tx, user, [{ movement_type: 'issue_production', date: d, item_id: it.id, location_id: c.location_id, qty_out: q, source_table: 'ops.crop_cycle', source_id: c.id }])[0], v = -dtNum_(mv.value);
      row.amount = Ledger.r2(v); row.stock_ledger_id = mv.id;
      Ledger.post(tx, user, { voucherType: 'stock', date: d, sourceTable: 'purchase.stock_ledger', sourceId: mv.id, module: 'X1', narration: c.cycle_no + ' ' + c.name + ': ' + it.name, lines: [{ ledger_id: wip, debit: row.amount }, { ledger_id: dtStockLedger_(user, it), credit: row.amount }] });
    }
    if (kind === 'harvest') {
      var s = dtCrpSums_(c), total = s.total, unit = total > 0 ? total / q : 0;
      var mv2 = Stock.move(tx, user, [{ movement_type: 'production_output', date: d, item_id: it.id, location_id: c.location_id, qty_in: q, unit_cost: unit, source_table: 'ops.crop_cycle', source_id: c.id }])[0];
      row.amount = Ledger.r2(total); row.stock_ledger_id = mv2.id;
      if (total > 0) Ledger.post(tx, user, { voucherType: 'stock', date: d, sourceTable: 'purchase.stock_ledger', sourceId: mv2.id, module: 'X1', narration: c.cycle_no + ' ' + c.name + ' harvest', lines: [{ ledger_id: dtStockLedger_(user, it), debit: Ledger.r2(total) }, { ledger_id: wip, credit: s.inputs }, { ledger_id: Ledger.setting(user, 'ledger.production_absorbed'), credit: Ledger.r2(total - s.inputs) }] });
      tx.update('ops.crop_cycle', c.id, { ended_on: d, status: 'harvested' });
    }
    tx.insert('ops.cycle_entry', row);
  });
  return apiCrpGet_({ id: c.id }, user);
}
/** crp.close {id, version, reason}: a cycle ended without a harvest (livestock sold off, a crop lost); inputs stay in work in progress for Accounts to write off. */
function apiCrpClose_(p, user) {
  dtCrpOn_(user); var c = Store.get('ops.crop_cycle', p.id); if (!c || c.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); if (c.status !== 'running') throw new DtError('invalid', 'This cycle is ' + dtWordOf_(c.status));
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('cycle_close', user, function (tx) { tx.update('ops.crop_cycle', c.id, { ended_on: dtDay_(), status: 'closed' }, p.version); tx.insert('ops.cycle_entry', { cycle_id: c.id, kind: 'other_cost', entry_on: dtDay_(), amount: 0, note: 'Closed: ' + String(p.reason).trim() }); });
  dtUsersWith_(user, 'fin.voucher.post').forEach(function (u) { Tx.run('cycle_told', user, function (tx) { dtNotify_(tx, u.id, c.cycle_no + ' ' + c.name + ' closed without a harvest: write off what is left in work in progress', 'farm'); }); });
  return apiCrpGet_({ id: c.id }, user);
}
