/**
 * Drop 5.3: job work (module JOB).
 * Material goes to a job worker on a delivery challan (GST rule 55): it leaves our store but stays our stock, at the job worker's location.
 * The processing charge is a purchase order of type job work: its line is the processed item and its rate is the charge per unit.
 * When the processed goods are received against that order (the normal receipt and three-way match), the material they used is taken
 * out of the job worker's location and its cost is added to the processed goods. Unused material comes back; process loss is written off.
 * Inputs must be back within a year (capital goods three): the nightly job warns before the date and flags overdue challans for Accounts.
 */
var JOBWORK_ACTIONS = {
  'jobwork.list': { fn: function (p, u) { return apiJobList_(p, u); }, p: 'purchase.job_work_challan.view' },
  'jobwork.sources': { fn: function (p, u) { return apiJobSources_(p, u); }, p: 'purchase.job_work_challan.create' },
  'jobwork.send': { fn: function (p, u) { return apiJobSend_(p, u); }, p: 'purchase.job_work_challan.create' },
  'jobwork.get': { fn: function (p, u) { return apiJobGet_(p, u); }, p: 'purchase.job_work_challan.view' },
  'jobwork.takeBack': { fn: function (p, u) { return apiJobTakeBack_(p, u); }, p: 'purchase.job_work_challan.edit' }
};

/** The challan's lines, as copies (callers change them while saving; the stored rows must stay as read so the save sees the change). */
function dtJobLines_(id) { return Store.find('purchase.job_work_line', function (l) { return l.job_work_challan_id === id; }).map(function (l) { return Object.assign({}, l); }).sort(function (a, b) { return a.line_no - b.line_no; }); }
function dtJobLeft_(l) { return Math.max(0, dtNum_(l.qty_sent) - dtNum_(l.qty_consumed) - dtNum_(l.qty_returned) - dtNum_(l.qty_scrap)); }

/** The job worker's location in our books, made on first use. */
function dtJobLocation_(tx, user, party) {
  var loc = Store.find('mdm.location', function (l) { return l.location_type === 'job_worker' && l.job_worker_party_id === party.id; })[0];
  if (loc) return loc;
  return tx.insert('mdm.location', { name: 'Job worker · ' + party.name, location_type: 'job_worker', holds_stock: true, allow_negative: false, job_worker_party_id: party.id });
}

function apiJobList_(p, user) {
  var items = dtItemsById_();
  return Store.find('purchase.job_work_challan', function (c) { return c.company_id === user.companyId && (!p.status || c.status === p.status); }).map(function (c) {
    var lines = dtJobLines_(c.id);
    return { id: c.id, no: c.challan_no, date: c.challan_date, vendor: dtParty_(c.job_worker_party_id).name, process: c.process, due: c.return_due, status: c.status,
      late: ['sent', 'part_returned', 'overdue'].indexOf(c.status) >= 0 && dtDay_(c.return_due) < dtDay_(),
      lines: lines.map(function (l) { return (items[l.item_id] || {}).name + ' ' + dtNum_(l.qty_sent) + (dtJobLeft_(l) < dtNum_(l.qty_sent) ? ' (' + dtJobLeft_(l) + ' still out)' : ''); }).join(', ') };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}

function apiJobSources_(p, user) {
  var items = Store.find('mdm.item', function (i) { return dtBool_(i.is_stocked) && i.status !== 'inactive'; }).map(function (i) { return { id: i.id, name: i.name, uom: i.base_uom }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var workers = Store.find('mdm.vendor', function (v) { return ['active', 'watch', 'approved'].indexOf(v.status) >= 0; }).map(function (v) { var pt = dtParty_(v.party_id); return { id: pt.id, name: pt.name, jobWorker: v.vendor_category === 'job_worker' }; })
    .sort(function (a, b) { return (b.jobWorker - a.jobWorker) || a.name.localeCompare(b.name); });
  var orders = Store.find('purchase.purchase_order', function (o) { return o.po_type === 'job_work' && ['approved', 'part_received'].indexOf(o.status) >= 0; }).map(function (o) {
    return { id: o.id, no: o.po_no, partyId: o.vendor_party_id, outputs: dtPoLines_(o.id).map(function (l) { return { id: l.item_id, name: (Store.get('mdm.item', l.item_id) || {}).name, qty: dtNum_(l.qty) }; }) };
  });
  return { items: items, workers: workers, orders: orders, months: dtNum_(Config.setting(user.companyId, 'jobwork.return_months', '12')),
    stores: Store.find('mdm.location', function (l) { return dtBool_(l.holds_stock) && l.location_type !== 'job_worker'; }).map(function (l) { return { id: l.id, name: l.name }; }) };
}

/** Send material out on a challan. It stays our stock, moved to the job worker's location at its cost. */
function apiJobSend_(p, user) {
  var errs = [], pt = dtParty_(p.partyId), v = dtVendorByParty_(pt.id);
  if (!v) errs.push({ field: 'partyId', message: 'Pick the job worker (a vendor)' });
  if (!String(p.process || '').trim()) errs.push({ field: 'process', message: 'Say what is to be done' });
  var from = Store.get('mdm.location', p.fromLocationId);
  if (!from) errs.push({ field: 'fromLocationId', message: 'Pick the store' });
  var o = p.poId ? Store.get('purchase.purchase_order', p.poId) : null;
  if (p.poId && (!o || o.po_type !== 'job_work' || o.vendor_party_id !== pt.id)) errs.push({ field: 'poId', message: 'Pick a job work order to this job worker' });
  var outs = {}; if (o) dtPoLines_(o.id).forEach(function (l) { outs[l.item_id] = true; });
  var lines = dtList_(p.lines, 'lines').filter(function (x) { return x.item_id && dtNum_(x.qty) > 0; });
  if (!lines.length) errs.push({ field: 'lines', message: 'Enter the material sent' });
  lines.forEach(function (x, i) {
    if (o && x.output_item_id && !outs[x.output_item_id]) errs.push({ field: 'output_' + i, message: 'That processed item is not on the job work order' });
    if (x.output_item_id && !(dtNum_(x.qty_per_output) > 0)) errs.push({ field: 'per_' + i, message: 'Enter how much material one processed unit uses' });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var date = dtDay_(p.challan_date), months = dtNum_(Config.setting(user.companyId, 'jobwork.return_months', '12')), due = new Date(date); due.setMonth(due.getMonth() + (p.capital ? 36 : months));
  var res = {};
  Tx.run('jobwork_send', user, function (tx) {
    var jl = dtJobLocation_(tx, user, pt);
    var c = tx.insert('purchase.job_work_challan', { challan_no: Numbers.next(tx, user, 'job_work_challan', date), challan_date: date, job_worker_party_id: pt.id, purchase_order_id: o ? o.id : '',
      from_location_id: from.id, job_location_id: jl.id, process: String(p.process).trim(), vehicle_no: p.vehicle_no || '', eway_bill_no: p.eway_bill_no || '', return_due: due, status: 'sent' });
    lines.forEach(function (x, i) {
      var out = Stock.move(tx, user, [{ movement_type: 'job_work_out', date: date, item_id: x.item_id, location_id: from.id, qty_out: dtNum_(x.qty), source_table: 'purchase.job_work_challan', source_id: c.id }])[0];
      var val = -dtNum_(out.value);
      Stock.follow(tx, user, out, { movement_type: 'transfer_in', date: date, item_id: x.item_id, location_id: jl.id, source_table: 'purchase.job_work_challan', source_id: c.id });   // Drop 9.2: with its batches
      tx.insert('purchase.job_work_line', { job_work_challan_id: c.id, line_no: i + 1, item_id: x.item_id, qty_sent: dtNum_(x.qty), value: val, output_item_id: x.output_item_id || '',
        qty_per_output: x.output_item_id ? dtNum_(x.qty_per_output) : '', qty_consumed: 0, qty_returned: 0, qty_scrap: 0 });
    });
    res.id = c.id;
  });
  return apiJobGet_({ id: res.id }, user);
}

function apiJobGet_(p, user) {
  var c = Store.get('purchase.job_work_challan', p.id); if (!c) throw new DtError('not_found', 'Not found');
  var items = dtItemsById_(), pt = dtParty_(c.job_worker_party_id), addr = dtBillAddr_(pt.id) || {}, co = Store.get('mdm.company', user.companyId) || {}, br = Store.get('mdm.branch', user.branchId) || {};
  var o = c.purchase_order_id ? Store.get('purchase.purchase_order', c.purchase_order_id) : null;
  return { id: c.id, version: c.version, no: c.challan_no, date: c.challan_date, due: c.return_due, status: c.status, process: c.process, vehicle: c.vehicle_no, eway: c.eway_bill_no, po: o ? o.po_no : '',
    from: (Store.get('mdm.location', c.from_location_id) || {}).name,
    company: { name: co.legal_name || co.name, gstin: br.gstin || co.gstin || '', addr: [br.address_line1 || co.address_line1, br.city || co.city].filter(Boolean).join(', '), state: dtBranchState_(user) },
    worker: { name: pt.legal_name || pt.name, gstin: pt.gstin || '', addr: [addr.address_line1, addr.city, addr.pin_code].filter(Boolean).join(', ') },
    canTakeBack: user.can('purchase.job_work_challan.edit') && ['sent', 'part_returned', 'overdue'].indexOf(c.status) >= 0,
    lines: dtJobLines_(c.id).map(function (l) {
      var it = items[l.item_id] || {};
      return { id: l.id, item: it.name, hsn: it.hsn_sac, uom: it.base_uom, sent: dtNum_(l.qty_sent), value: dtNum_(l.value), output: l.output_item_id ? (items[l.output_item_id] || {}).name : '', per: dtNum_(l.qty_per_output),
        used: dtNum_(l.qty_consumed), back: dtNum_(l.qty_returned), scrap: dtNum_(l.qty_scrap), left: dtJobLeft_(l) };
    }) };
}

/** Unused material back to our store, and process loss written off at cost. */
function apiJobTakeBack_(p, user) {
  var c = Store.get('purchase.job_work_challan', p.id); if (!c) throw new DtError('not_found', 'Not found');
  if (['sent', 'part_returned', 'overdue'].indexOf(c.status) < 0) throw new DtError('invalid', 'This challan is ' + dtWordOf_(c.status));
  var lines = {}; dtJobLines_(c.id).forEach(function (l) { lines[l.id] = l; });
  var errs = [], want = dtList_(p.lines, 'lines').map(function (x, i) {
    var l = lines[x.lineId], back = dtNum_(x.returned), scrap = dtNum_(x.scrap);
    if (!l || (back <= 0 && scrap <= 0)) return null;
    if (back < 0 || scrap < 0 || back + scrap > dtJobLeft_(l) + 1e-9) errs.push({ field: 'back_' + i, message: 'Only ' + dtJobLeft_(l) + ' is still with the job worker' });
    return { l: l, back: back, scrap: scrap };
  }).filter(Boolean);
  if (!want.length) errs.push({ field: 'lines', message: 'Enter what came back or was lost' });
  if (want.some(function (w) { return w.scrap > 0; }) && !String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'Say why material was lost' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var date = dtDay_(p.date), items = dtItemsById_();
  Tx.run('jobwork_back', user, function (tx) {
    var loss = {}, lossTotal = 0, firstScrap = null;
    want.forEach(function (w) {
      var it = items[w.l.item_id] || {};
      if (w.back > 0) {
        var out = Stock.move(tx, user, [{ movement_type: 'transfer_out', date: date, item_id: it.id, location_id: c.job_location_id, qty_out: w.back, source_table: 'purchase.job_work_challan', source_id: c.id }])[0];
        Stock.follow(tx, user, out, { movement_type: 'job_work_in', date: date, item_id: it.id, location_id: c.from_location_id, source_table: 'purchase.job_work_challan', source_id: c.id });
      }
      if (w.scrap > 0) {
        var sc = Stock.move(tx, user, [{ movement_type: 'scrap', date: date, item_id: it.id, location_id: c.job_location_id, qty_out: w.scrap, source_table: 'purchase.job_work_challan', source_id: c.id }])[0];
        firstScrap = firstScrap || sc;
        var led = dtStockLedger_(user, it); loss[led] = Ledger.r2((loss[led] || 0) - dtNum_(sc.value)); lossTotal = Ledger.r2(lossTotal - dtNum_(sc.value));
      }
      w.l.qty_returned = dtNum_(w.l.qty_returned) + w.back; w.l.qty_scrap = dtNum_(w.l.qty_scrap) + w.scrap;
      tx.update('purchase.job_work_line', w.l.id, { qty_returned: w.l.qty_returned, qty_scrap: w.l.qty_scrap });
    });
    if (lossTotal > 0) {
      var jl = [{ ledger_id: Ledger.setting(user, 'ledger.consumption'), debit: lossTotal, line_narration: 'Job work process loss' }];
      Object.keys(loss).forEach(function (k) { jl.push({ ledger_id: k, credit: loss[k] }); });
      Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'purchase.stock_ledger', sourceId: firstScrap.id, module: 'X1', narration: 'Process loss ' + c.challan_no + (p.reason ? ' · ' + p.reason : ''), lines: jl });
    }
    tx.log('purchase.job_work_challan', c.id, 'return_goods', want.map(function (w) { return (items[w.l.item_id] || {}).name + ' back ' + w.back + (w.scrap ? ', lost ' + w.scrap : ''); }).join('; '));
    dtJobStatus_(tx, c, Object.keys(lines).map(function (k) { return lines[k]; }), p.version);
  });
  return apiJobGet_({ id: c.id }, user);
}

function dtJobStatus_(tx, c, lines, version) {
  var left = lines.reduce(function (s, l) { return s + dtJobLeft_(l); }, 0), any = lines.some(function (l) { return dtJobLeft_(l) < dtNum_(l.qty_sent) - 1e-9; });
  var st = left <= 1e-9 ? 'returned' : c.status === 'overdue' ? 'overdue' : any ? 'part_returned' : 'sent';
  if (st !== c.status || version !== undefined) tx.update('purchase.job_work_challan', c.id, { status: st }, version);
}

/**
 * Receipt of processed goods against a job work order: use up the material sent for them (qty × material per unit, oldest challan first)
 * and add its cost to the processed goods. Returns journal lines {debit:{ledger:amt}, credit:{ledger:amt}} for the receipt's journal.
 */
function dtJobConsume_(tx, user, grn, x) {
  var o = Store.get('purchase.purchase_order', grn.purchase_order_id);
  if (!o || o.po_type !== 'job_work' || user.modules.JOB === false) return null;
  var out = { debit: {}, credit: {} }, value = 0, items = dtItemsById_();
  var challans = Store.find('purchase.job_work_challan', function (c) { return c.purchase_order_id === o.id && ['sent', 'part_returned', 'overdue'].indexOf(c.status) >= 0; }).sort(function (a, b) { return new Date(a.challan_date) - new Date(b.challan_date); });
  var need = {};   // material item -> qty still to use for this receipt
  challans.forEach(function (c) {
    var lines = dtJobLines_(c.id), touched = false;
    lines.forEach(function (l) {
      if (l.output_item_id !== x.it.id) return;
      var key = l.item_id; if (need[key] === undefined) need[key] = x.q * dtLineF_(x.pl) * dtNum_(l.qty_per_output);   // per stock unit of the processed item (9.2.1)
      var take = Math.min(need[key], dtJobLeft_(l)); if (take <= 1e-9) return;
      var mv = Stock.move(tx, user, [{ movement_type: 'issue_production', date: grn.received_on, item_id: l.item_id, location_id: c.job_location_id, qty_out: take, source_table: 'purchase.goods_receipt', source_id: grn.id }])[0];
      var v = -dtNum_(mv.value); value = Ledger.r2(value + v);
      var led = dtStockLedger_(user, items[l.item_id] || {}); out.credit[led] = Ledger.r2((out.credit[led] || 0) + v);
      l.qty_consumed = dtNum_(l.qty_consumed) + take; need[key] = need[key] - take; touched = true;
      tx.update('purchase.job_work_line', l.id, { qty_consumed: l.qty_consumed });
    });
    if (touched) dtJobStatus_(tx, c, lines);
  });
  if (value > 0) {
    Stock.revalue(tx, user, { item_id: x.it.id, location_id: grn.location_id, lot_id: x.lotId || '', value: value, date: grn.received_on, source_table: 'purchase.goods_receipt', source_id: grn.id });
    var ol = dtStockLedger_(user, x.it); out.debit[ol] = Ledger.r2((out.debit[ol] || 0) + value);
  }
  out.value = value;
  return out;
}

/** Nightly: warn before inputs fall due back, and flag overdue challans (the material becomes a deemed supply under GST). */
function dtJobNightly_(user) {
  var today = dtDay_(), days = dtPSetting_(user, 'jobwork.return_alert_days', 30), out = 0;
  if (!Store.find('purchase.job_work_challan', function (c) { return ['sent', 'part_returned'].indexOf(c.status) >= 0; }).length) return 0;
  Tx.run('jobwork_nightly', user, function (tx) {
    Store.find('purchase.job_work_challan', function (c) { return ['sent', 'part_returned'].indexOf(c.status) >= 0; }).forEach(function (c) {
      var due = dtDay_(c.return_due), left = Math.round((due - today) / 86400000), pt = dtParty_(c.job_worker_party_id);
      if (left < 0) {
        tx.update('purchase.job_work_challan', c.id, { status: 'overdue' });
        dtUsersInRole_('ACC_MGR').concat(dtUsersInRole_('STORE_MGR')).forEach(function (u) { dtNotify_(tx, u.id, 'Job work ' + c.challan_no + ' (' + pt.name + ') was due back on ' + Utilities.formatDate(due, 'Asia/Kolkata', 'dd-MM-yyyy') + ': material not back is a supply under GST', 'jobwork'); });
        out++;
      } else if (left === days || left === 7) {
        dtUsersInRole_('STORE_MGR').forEach(function (u) { dtNotify_(tx, u.id, 'Job work ' + c.challan_no + ' (' + pt.name + '): material due back in ' + left + ' days', 'jobwork'); });
      }
    });
  });
  return out;
}
