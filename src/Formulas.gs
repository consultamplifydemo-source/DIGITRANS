/**
 * Drop 21.21: formulas and batches (module BAT, with production PRD). A formula: a product's ingredients by percentage of a standard
 * batch, with the steps of its batch record; versions, each approved by someone other than who prepared it, which makes the product's
 * bill of material from it (quantities = % × the batch) and retires the version before. Making a batch of any size scales it into a
 * work order (Production.gs) and opens its batch record: each step ticked with who and when, a step with a check needs its reading.
 */
var FORMULA_ACTIONS = {
  'bat.home': { p: 'ops.formula.view', fn: function (p, u) { return apiBatHome_(p, u); } },
  'bat.save': { any: ['ops.formula.create', 'ops.formula.edit'], fn: function (p, u) { return apiBatSave_(p, u); } },
  'bat.get': { p: 'ops.formula.view', fn: function (p, u) { return apiBatGet_(p, u); } },
  'bat.approve': { p: 'ops.formula.edit', fn: function (p, u) { return apiBatApprove_(p, u); } },
  'bat.make': { p: 'ops.work_order.create', fn: function (p, u) { return apiBatMake_(p, u); } },
  'bat.record': { p: 'ops.batch_record.view', fn: function (p, u) { return apiBatRecord_(p, u); } },
  'bat.step': { p: 'ops.batch_record.edit', fn: function (p, u) { return apiBatStep_(p, u); } }
};
dtIndRegister_(FORMULA_ACTIONS);
function dtBatOn_(user) { dtIndOn_(user, 'BAT', 'ops.formula'); if (user.modules.PRD === false) throw new DtError('module_off', 'msg.module_off'); }
function dtBatList_(v) { if (typeof v === 'string') { try { v = JSON.parse(v || '[]'); } catch (e) { v = []; } } return v || []; }
function dtBatLines_(fid) { return Store.find('ops.formula_line', function (l) { return l.formula_id === fid; }).map(function (l) { var it = Store.get('mdm.item', l.item_id) || {}; return { itemId: l.item_id, item: it.name || '', uom: it.base_uom || '', pct: dtNum_(l.pct) }; }); }
function dtBatRow_(f) { var it = Store.get('mdm.item', f.product_item_id) || {}; return { id: f.id, version: f.version, productId: f.product_item_id, product: it.name || '', uom: it.base_uom || '', no: dtNum_(f.version_no), batch: dtNum_(f.batch_size), steps: dtBatList_(f.steps), note: f.note || '', preparedBy: (Store.get('mdm.user', f.prepared_by) || {}).display_name || '', approvedBy: f.approved_by ? (Store.get('mdm.user', f.approved_by) || {}).display_name || '' : '', status: f.status }; }
function apiBatHome_(p, user) {
  dtBatOn_(user); var co = user.companyId;
  var recs = Store.find('ops.batch_record', function (r) { return r.company_id === co && (p.all || r.status === 'open'); }).map(function (r) { var w = Store.get('ops.work_order', r.work_order_id) || {}, f = Store.get('ops.formula', r.formula_id) || {}, st = dtBatList_(r.steps); return { id: r.id, woNo: w.wo_no || '', product: (Store.get('mdm.item', f.product_item_id) || {}).name || '', size: dtNum_(r.batch_size), done: st.filter(function (x) { return x.done; }).length, steps: st.length, status: r.status }; });
  return { formulas: Store.find('ops.formula', function (f) { return f.company_id === co && f.status !== 'replaced'; }).map(dtBatRow_).sort(function (a, b) { return (a.product + a.no).localeCompare(b.product + b.no); }), records: recs,
    products: dtIndItems_(user).filter(function (i) { return i.kind !== 'service'; }), stores: typeof dtPrPlaces_ === 'function' ? dtPrPlaces_(user).map(function (x) { return { id: x.id, name: x.name }; }) : dtIndStores_(user),
    can: { edit: user.can('ops.formula.create'), make: user.can('ops.work_order.create'), record: user.can('ops.batch_record.edit') } };
}
/** bat.save {id, version, productId, batch, lines: [{itemId, pct}], steps: [{text, check}], note}: a draft; a new one is the next version. */
function apiBatSave_(p, user) {
  dtBatOn_(user); var x = p.id ? Store.get('ops.formula', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (x && x.status !== 'draft') throw new DtError('invalid', 'Only a draft can be changed: make a new version');
  var it = Store.get('mdm.item', x ? x.product_item_id : p.productId); if (!it || it.company_id !== user.companyId || !dtBool_(it.is_stocked)) errs.push({ field: 'productId', message: 'Pick the product (kept in stock)' });
  var b = dtPrNo_(p.batch); if (!(b > 0)) errs.push({ field: 'batch', message: 'Enter the standard batch' });
  var lines = (p.lines || []).filter(function (l) { return l.itemId; }), seen = {}, total = 0;
  if (!lines.length) errs.push({ field: 'lines', message: 'Add the ingredients' });
  lines.forEach(function (l, i) { var x2 = Store.get('mdm.item', l.itemId), pct = dtPrNo_(l.pct); if (!x2 || !dtBool_(x2.is_stocked)) errs.push({ field: 'lines', message: 'Line ' + (i + 1) + ': pick an ingredient kept in stock' }); else if (it && x2.id === it.id) errs.push({ field: 'lines', message: 'A product is not its own ingredient' }); else if (seen[x2.id]) errs.push({ field: 'lines', message: x2.name + ' is there twice' }); seen[l.itemId] = 1; if (!(pct > 0)) errs.push({ field: 'lines', message: 'Line ' + (i + 1) + ': enter its %' }); total += pct || 0; });
  if (lines.length && Math.abs(total - 100) > 0.01) errs.push({ field: 'lines', message: 'The ingredients add up to ' + Math.round(total * 100) / 100 + ' %: they must add up to 100 %' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var steps = (p.steps || []).map(function (s) { return { text: String(s.text || '').trim(), check: String(s.check || '').trim() }; }).filter(function (s) { return s.text; }), id = x ? x.id : null;
  Tx.run(x ? 'formula_edit' : 'formula_create', user, function (tx) {
    var row = { batch_size: b, steps: steps, note: String(p.note || '').trim(), prepared_by: user.id };
    if (x) { tx.update('ops.formula', x.id, row, p.version); Store.find('ops.formula_line', function (l) { return l.formula_id === x.id; }).forEach(function (l) { tx.update('ops.formula_line', l.id, { deleted_at: new Date() }); }); }
    else id = tx.insert('ops.formula', Object.assign(row, { product_item_id: it.id, version_no: Store.find('ops.formula', function (f) { return f.product_item_id === it.id; }).reduce(function (m, f) { return Math.max(m, dtNum_(f.version_no)); }, 0) + 1, status: 'draft' })).id;
    lines.forEach(function (l) { tx.insert('ops.formula_line', { formula_id: id, item_id: l.itemId, pct: dtPrNo_(l.pct) }); });
  });
  return apiBatGet_({ id: id }, user);
}
/** bat.get {id, size}: the formula, its lines and each ingredient's quantity for a batch of that size (the standard one when none). */
function apiBatGet_(p, user) {
  dtBatOn_(user); var f = Store.get('ops.formula', p.id); if (!f || f.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var r = dtBatRow_(f), size = p.size ? dtPrNo_(p.size) : r.batch; r.size = size > 0 ? size : r.batch;
  r.lines = dtBatLines_(f.id).map(function (l) { l.qty = Math.round(l.pct * r.size / 100 * 1000) / 1000; return l; });
  return r;
}
/** bat.approve {id}: by someone other than who prepared it; makes the product's bill of material and retires the version before. */
function apiBatApprove_(p, user) {
  dtBatOn_(user); var f = Store.get('ops.formula', p.id); if (!f || f.company_id !== user.companyId || f.status !== 'draft') throw new DtError('invalid', 'Pick a draft formula');
  if (f.prepared_by === user.id) throw new DtError('sod', 'Someone else approves it');
  var lines = dtBatLines_(f.id), b = dtNum_(f.batch_size);
  Tx.run('formula_approve', user, function (tx) {
    Store.find('ops.formula', function (x) { return x.product_item_id === f.product_item_id && x.status === 'active'; }).forEach(function (x) { tx.update('ops.formula', x.id, { status: 'replaced' }); });
    var old = typeof dtPrActive_ === 'function' ? dtPrActive_(f.product_item_id) : null; if (old) tx.update('ops.bom', old.id, { status: 'replaced' });
    var vno = Store.find('ops.bom', function (x) { return x.item_id === f.product_item_id; }).reduce(function (m, x) { return Math.max(m, dtNum_(x.version_no)); }, 0) + 1;
    var bom = tx.insert('ops.bom', { item_id: f.product_item_id, version_no: vno, output_qty: b, conversion_cost: 0, lead_days: 0, note: 'From formula version ' + dtNum_(f.version_no), prepared_by: f.prepared_by, approved_by: user.id, approved_at: new Date(), status: 'active' });
    lines.forEach(function (l, i) { tx.insert('ops.bom_line', { bom_id: bom.id, line_no: i + 1, item_id: l.itemId, qty: Math.round(l.pct * b / 100 * 10000) / 10000, waste_pct: 0 }); });
    tx.update('ops.formula', f.id, { status: 'active', approved_by: user.id, bom_id: bom.id });
  });
  return apiBatGet_({ id: f.id }, user);
}
/** bat.make {id, size, start, fromId, toId}: a batch of any size as a planned work order, with its batch record. */
function apiBatMake_(p, user) {
  dtBatOn_(user); var f = Store.get('ops.formula', p.id); if (!f || f.company_id !== user.companyId || f.status !== 'active') throw new DtError('invalid', 'Pick an approved formula');
  var size = dtPrNo_(p.size); if (!(size > 0)) throw new DtError('invalid', 'invalid', [{ field: 'size', message: 'Enter the batch size' }]);
  var wo = apiPrWoSave_({ itemId: f.product_item_id, qty: size, start: p.start, fromId: p.fromId, toId: p.toId, note: 'Formula version ' + dtNum_(f.version_no) }, user), wid = (wo && (wo.order || wo.wo || wo).id) || '';
  if (!wid) { var w2 = Store.find('ops.work_order', function (w) { return w.item_id === f.product_item_id && w.status === 'planned'; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); })[0]; wid = w2 ? w2.id : ''; }
  var id; Tx.run('batch_record', user, function (tx) { id = tx.insert('ops.batch_record', { work_order_id: wid, formula_id: f.id, batch_size: size, steps: dtBatList_(f.steps).map(function (s) { return { text: s.text, check: s.check || '', value: '', done: false, by: '', at: '' }; }), status: 'open' }).id; });
  var out = apiBatRecord_({ id: id }, user); out.scaled = apiBatGet_({ id: f.id, size: size }, user).lines; return out;
}
function apiBatRecord_(p, user) {
  dtBatOn_(user); var r = Store.get('ops.batch_record', p.id); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var w = Store.get('ops.work_order', r.work_order_id) || {}, f = Store.get('ops.formula', r.formula_id) || {};
  return { id: r.id, version: r.version, woId: w.id || '', woNo: w.wo_no || '', woStatus: w.status || '', product: (Store.get('mdm.item', f.product_item_id) || {}).name || '', formula: dtNum_(f.version_no), size: dtNum_(r.batch_size), steps: dtBatList_(r.steps), status: r.status };
}
/** bat.step {id, index, value}: a step done, with who and when; a step with a check needs its reading. The record closes when all are done. */
function apiBatStep_(p, user) {
  dtBatOn_(user); var r = Store.get('ops.batch_record', p.id); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); if (r.status !== 'open') throw new DtError('invalid', 'This batch record is closed');
  var st = dtBatList_(r.steps), s = st[p.index]; if (!s) throw new DtError('not_found', 'Not found'); if (s.done) throw new DtError('invalid', 'That step is done already');
  if (st.slice(0, p.index).some(function (x) { return !x.done; })) throw new DtError('invalid', 'Do the steps in order');
  if (s.check && !String(p.value || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'value', message: 'Enter the reading: ' + s.check }]);
  s.done = true; s.value = String(p.value || '').trim(); s.by = user.name || ''; s.at = new Date().toISOString();
  Tx.run('batch_step', user, function (tx) { tx.update('ops.batch_record', r.id, { steps: st, status: st.every(function (x) { return x.done; }) ? 'done' : 'open' }); tx.log('ops.batch_record', r.id, 'status', 'Step ' + (Number(p.index) + 1) + ': ' + s.text + (s.value ? ' = ' + s.value : '')); });
  return apiBatRecord_({ id: r.id }, user);
}
