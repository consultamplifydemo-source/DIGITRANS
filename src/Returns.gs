/**
 * Drop 7: returned goods held in quarantine, and the decision on them.
 * Setting returns.disposition: restock (goods go straight back to a store, as before), quarantine (always held),
 * choose (someone with "Decide returned goods" may send them straight to a store when counting them in).
 * Procedure: count in → quarantine (at the cost they left at) → return inspection checklist → decision per line, the
 * quantity split into restock, rework, return to the supplier (a draft debit note), sell as seconds (at a lower value)
 * or scrap (a second person approves above returns.scrap_approval_above) → anything held longer than
 * returns.quarantine_days is reminded to the Stores head. The customer's credit does not depend on the decision.
 */
var RETURN_ACTIONS = {
  'dispose.pending': { fn: function (p, u) { return apiDisposePending_(p, u); }, any: ['sales.credit_note.dispose', 'sales.return_disposition.view'] },
  'dispose.decide': { fn: function (p, u) { return apiDisposeDecide_(p, u); }, p: 'sales.credit_note.dispose' },
  'dispose.approve': { fn: function (p, u) { return apiDisposeApprove_(p, u); }, p: 'wf.approval_request.approve' }
};

/** The quarantine, rework or seconds store of the user's branch, made the first time it is needed. */
function dtSpecialLoc_(tx, user, kind) {
  var spec = { quarantine: ['quarantine', 'Quarantine'], rework: ['wip', 'Rework'], seconds: ['store', 'Seconds'] }[kind];
  var loc = Store.find('mdm.location', function (l) { return l.company_id === user.companyId && l.location_type === spec[0] && dtNameIs_(l.name, spec[1]) && (!user.branchId || !l.branch_id || l.branch_id === user.branchId); })[0];
  if (loc) return loc;
  tx._specialLoc = tx._specialLoc || {};
  if (tx._specialLoc[kind]) return tx._specialLoc[kind];
  return (tx._specialLoc[kind] = tx.insert('mdm.location', { name: spec[1], location_type: spec[0], holds_stock: true, allow_negative: false }));
}

function dtQuarantineLeft_(l) {
  var waiting = Store.find('sales.return_disposition', function (d) { return d.credit_note_line_id === l.id && d.status !== 'rejected'; }).reduce(function (s, d) { return s + dtNum_(d.qty); }, 0);
  return Math.max(0, Ledger.r2(dtNum_(l.qty_received) - waiting));
}

function apiDisposePending_(p, user) {
  var names = dtNames_(), items = dtItemsById_(), today = dtDay_();
  var lines = Store.find('sales.credit_note_line', function (l) { return l.company_id === user.companyId && ['pending', 'partly_decided'].indexOf(l.disposition_status) >= 0 && !l.deleted_at; });
  var waiting = Store.find('sales.return_disposition', function (d) { return d.company_id === user.companyId && d.status === 'awaiting_approval'; });
  return { canDecide: user.can('sales.credit_note.dispose'), canApprove: user.can('wf.approval_request.approve'),
    actions: dtChoices_('sales.return_disposition', 'action'),
    stores: Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtBool_(l.holds_stock) && ['store', 'showroom'].indexOf(l.location_type) >= 0 && !dtNameIs_(l.name, 'Seconds'); }).map(function (l) { return { id: l.id, name: l.name }; }),
    vendors: Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId && v.status === 'active'; }).map(function (v) { return { id: v.party_id, name: dtParty_(v.party_id).name }; }),
    lines: lines.map(function (l) {
      var c = Store.get('sales.credit_note', l.credit_note_id) || {}, it = items[l.item_id] || {};
      var bal = Store.find('purchase.stock_balance', function (b) { return b.item_id === l.item_id && b.location_id === l.location_id; })[0];
      var unit = bal && dtNum_(bal.on_hand) > 0 ? dtNum_(bal.value) / dtNum_(bal.on_hand) : 0;
      var since = l.created_at ? dtDay_(c.received_at || l.updated_at) : today, days = Math.round((today - since) / 864e5);
      var insp = Store.find('wf.check_record', function (r) { return r.kind === 'return_inspection' && r.ref_id === c.id && (!r.item_id || r.item_id === l.item_id); }).slice(-1)[0];
      var spec = dtChecklistFor_(l.item_id, 'return_inspection', new Date(), c.customer_party_id);
      return { id: l.id, version: l.version, creditId: c.id, creditNo: c.credit_no, customer: dtParty_(c.customer_party_id).name, item: it.name, itemId: l.item_id, condition: l.condition,
        received: dtNum_(l.qty_received), left: dtQuarantineLeft_(l), unitCost: Math.round(unit * 100) / 100, days: days, late: days > dtNum_(Config.setting(user.companyId, 'returns.quarantine_days', '7')),
        note: c.note, inspection: insp ? { id: insp.id, result: insp.result, by: names[insp.done_by] } : null,
        checklist: spec ? Object.assign(dtChecklistOut_(spec.cl), { mustFill: dtBool_(spec.cl.required) && !insp }) : null };
    }),
    awaiting: waiting.map(function (d) {
      return { id: d.id, version: d.version, item: (items[d.item_id] || {}).name, qty: dtNum_(d.qty), value: dtNum_(d.value), by: names[d.decided_by], mine: d.decided_by === user.id, note: d.note,
        creditNo: (Store.get('sales.credit_note', d.credit_note_id) || {}).credit_no };
    }) };
}

/**
 * p: {lineId, version, check?: {checklist_id, answers, note}, decisions: [{action, qty, to_location_id, vendor_party_id, new_unit_cost, note}]}.
 */
function apiDisposeDecide_(p, user) {
  var l = Store.get('sales.credit_note_line', p.lineId); if (!l) throw new DtError('not_found', 'Not found');
  if (['pending', 'partly_decided'].indexOf(l.disposition_status) < 0) throw new DtError('invalid', 'Nothing of this line is waiting in quarantine');
  var c = Store.get('sales.credit_note', l.credit_note_id), it = Store.get('mdm.item', l.item_id) || {}, left = dtQuarantineLeft_(l), errs = [];
  var acts = dtChoices_('sales.return_disposition', 'action'), limit = dtNum_(Config.setting(user.companyId, 'returns.scrap_approval_above', '5000'));
  var bal = Store.find('purchase.stock_balance', function (b) { return b.item_id === l.item_id && b.location_id === l.location_id; })[0];
  var f = dtCnF_(l), unit = bal && dtNum_(bal.on_hand) > 0 ? dtNum_(bal.value) / dtNum_(bal.on_hand) * f : 0;   // per the bill's unit (9.2.1: stock is in base units)
  var ds = (p.decisions || []).filter(function (d) { return dtNum_(d.qty) > 0; }), total = 0;
  if (!ds.length) errs.push({ field: 'decisions', message: 'Enter what happens to at least some of the goods' });
  ds.forEach(function (d, i) {
    var q = dtNum_(d.qty); total += q;
    if (acts.indexOf(d.action) < 0) errs.push({ field: 'action_' + i, message: 'Pick what happens' });
    if (d.action === 'restock' && !(d.to_location_id && Store.get('mdm.location', d.to_location_id))) errs.push({ field: 'to_' + i, message: 'Pick the store they go back to' });
    if (d.action === 'seconds') { var nu = d.new_unit_cost === '' || d.new_unit_cost == null ? NaN : Number(d.new_unit_cost); if (isNaN(nu) || nu < 0 || nu >= unit) errs.push({ field: 'cost_' + i, message: 'Enter the lower value per unit (now ' + (Math.round(unit * 100) / 100) + ')' }); d.nu = nu; }
    if (d.action === 'return_to_vendor') {
      if (!d.vendor_party_id) errs.push({ field: 'vendor_' + i, message: 'Pick the supplier' });
      else { d.bill = dtBillWithItem_(d.vendor_party_id, l.item_id, q * f); if (!d.bill) errs.push({ field: 'vendor_' + i, message: 'No posted bill from that supplier has ' + q + ' of ' + it.name + ' left to debit' }); }
    }
    if ((d.action === 'scrap' || d.action === 'seconds') && !String(d.note || '').trim()) errs.push({ field: 'note_' + i, message: 'Say why' });
  });
  if (total > left + 1e-9) errs.push({ field: 'decisions', message: 'Only ' + left + ' is waiting in quarantine' });
  var spec = dtChecklistFor_(l.item_id, 'return_inspection', new Date(), c.customer_party_id);
  var inspected = Store.find('wf.check_record', function (r) { return r.kind === 'return_inspection' && r.ref_id === c.id && (!r.item_id || r.item_id === l.item_id); }).length > 0;
  if (spec && dtBool_(spec.cl.required) && !inspected && !(p.check && p.check.checklist_id)) errs.push({ field: 'check', message: 'Fill the return inspection "' + (spec.cl.name || '') + '" first' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var date = dtDay_(), res = { debit: [] };
  Tx.run('return_dispose', user, function (tx) {
    var rec = null;
    if (p.check && p.check.checklist_id) rec = dtWriteCheck_(tx, user, { checklist_id: p.check.checklist_id, kind: 'return_inspection', ref_table: 'sales.credit_note', ref_id: c.id, ref_no: c.credit_no, party_id: c.customer_party_id, item_id: l.item_id, answers: p.check.answers, note: p.check.note }).record;
    var loss = 0, decided = 0;
    ds.forEach(function (d) {
      var q = dtNum_(d.qty), value = Ledger.r2(q * unit), row = { credit_note_id: c.id, credit_note_line_id: l.id, item_id: l.item_id, action: d.action, qty: q, from_location_id: l.location_id,
        to_location_id: '', unit_cost: Math.round(unit * 1e6) / 1e6, value: value, new_unit_cost: '', loss_value: 0, vendor_party_id: '', debit_note_id: '', check_record_id: rec ? rec.id : '', approval_id: '',
        journal_entry_id: '', decided_by: user.id, decided_at: new Date(), note: String(d.note || '').trim(), status: 'done' };
      if (d.action === 'restock' || d.action === 'rework' || d.action === 'seconds') {
        var to = d.action === 'restock' ? Store.get('mdm.location', d.to_location_id) : dtSpecialLoc_(tx, user, d.action);
        row.to_location_id = to.id;
        Stock.move(tx, user, [{ movement_type: 'transfer_out', date: date, item_id: l.item_id, location_id: l.location_id, lot_id: l.lot_id || '', exact: !!l.lot_id, qty_out: q * f, source_table: 'sales.credit_note_line', source_id: l.id },
          { movement_type: 'transfer_in', date: date, item_id: l.item_id, location_id: to.id, lot_id: l.lot_id || '', qty_in: q * f, unit_cost: unit / f, source_table: 'sales.credit_note_line', source_id: l.id }]);
        if (d.action === 'seconds') {
          row.new_unit_cost = d.nu; row.loss_value = Ledger.r2(value - q * d.nu);
          Stock.revalue(tx, user, { item_id: l.item_id, location_id: to.id, lot_id: l.lot_id || '', value: -row.loss_value, date: date, source_table: 'sales.credit_note_line', source_id: l.id });
          loss = Ledger.r2(loss + row.loss_value);
        }
      } else if (d.action === 'scrap') {
        if (value > limit) { row.status = 'awaiting_approval'; res.awaiting = true; }
        else { dtScrap_(tx, user, l, q, date); row.loss_value = value; loss = Ledger.r2(loss + value); }
      } else if (d.action === 'return_to_vendor') {
        row.vendor_party_id = d.vendor_party_id; res.debit.push({ d: d, q: q });
      }
      var ins = tx.insert('sales.return_disposition', row);
      if (d.action === 'return_to_vendor') res.debit[res.debit.length - 1].id = ins.id;
      if (row.status === 'awaiting_approval') dtUsersWith_(user, 'wf.approval_request.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, user.name + ' wants to scrap ' + q + ' ' + (it.name || '') + ' returned on ' + c.credit_no + ' (₹' + value.toLocaleString('en-IN') + '): approve or reject', 'dispose'); });
      decided += q;
    });
    if (loss > 0) {
      var je = Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'sales.return_disposition', sourceId: Utilities.getUuid(), module: 'X1', narration: 'Returned goods written down or scrapped: ' + c.credit_no + ' · ' + it.name,
        lines: [{ ledger_id: Ledger.setting(user, 'ledger.stock_writeoff'), debit: loss }, { ledger_id: dtStockLedger_(user, it), credit: loss }] });
      res.je = je.id;
    }
    var nowDecided = Ledger.r2(dtNum_(l.qty_decided) + decided);
    tx.update('sales.credit_note_line', l.id, { qty_decided: nowDecided, disposition_status: nowDecided >= dtNum_(l.qty_received) - 1e-9 ? 'decided' : 'partly_decided' });
    tx.log('sales.credit_note', c.id, 'update', 'Returned goods decided: ' + ds.map(function (d) { return d.action.replace(/_/g, ' ') + ' ' + d.qty; }).join(', '));
  });
  // return to the supplier: a draft debit note on the latest bill that has the item (stock leaves quarantine when it is posted)
  res.debit.forEach(function (x) {
    var bl = x.d.bill;
    var dn = apiDebitSave_({ supplier_bill_id: bl.bill.id, reason_kind: 'goods_return', note: 'Goods returned by ' + dtParty_(c.customer_party_id).name + ' on ' + c.credit_no + (x.d.note ? ': ' + x.d.note : ''),
      debit_date: new Date(), lines: [{ poLineId: bl.line.po_line_id, qty: Ledger.r2(x.q * dtCnF_(l) / dtLineF_(Store.get('purchase.po_line', bl.line.po_line_id))), return_stock: true, location_id: l.location_id, lot_id: l.lot_id || '' }] }, user);
    Tx.run('return_dispose_debit', user, function (tx) { tx.update('sales.return_disposition', x.id, { debit_note_id: dn.id }); });
    x.no = dn.no;
  });
  return { done: true, awaiting: !!res.awaiting, debitNotes: res.debit.map(function (x) { return x.no; }), pending: apiDisposePending_({}, user) };
}

/** Scrap goods out of quarantine (the journal is posted by the caller). */
function dtScrap_(tx, user, l, q, date) {
  return Stock.move(tx, user, [{ movement_type: 'scrap', date: date, item_id: l.item_id, location_id: l.location_id, lot_id: l.lot_id || '', qty_out: q * dtCnF_(l), source_table: 'sales.credit_note_line', source_id: l.id }])[0];
}
/** Drop 9.2.1: base units in one of a credit-note line's unit (the bill line's factor). */
function dtCnF_(l) { return dtLineF_(l && l.invoice_line_id ? Store.get('sales.invoice_line', l.invoice_line_id) : null); }

/** The latest posted bill from a vendor that still has qty (base units) of the item not yet debited: {bill, line}. */
function dtBillWithItem_(vendorPartyId, itemId, qty) {
  var bills = Store.find('purchase.supplier_bill', function (b) { return b.vendor_party_id === vendorPartyId && b.status === 'posted'; }).sort(function (a, b) { return new Date(b.vendor_bill_date) - new Date(a.vendor_bill_date); });
  for (var i = 0; i < bills.length; i++) {
    var line = Store.find('purchase.bill_line', function (x) { return x.supplier_bill_id === bills[i].id && x.item_id === itemId; })[0];
    if (line && (dtNum_(line.qty) - dtDebitedQty_(bills[i].id, line.po_line_id)) * dtLineF_(Store.get('purchase.po_line', line.po_line_id)) >= qty - 1e-9) return { bill: bills[i], line: line };   // qty in base units
  }
  return null;
}

/** A second person approves (or rejects) scrapping returned goods above the limit. */
function apiDisposeApprove_(p, user) {
  var d = Store.get('sales.return_disposition', p.id); if (!d) throw new DtError('not_found', 'Not found');
  if (d.status !== 'awaiting_approval') throw new DtError('invalid', 'This is already decided');
  if (d.decided_by === user.id) throw new DtError('sod', 'You asked for this, so someone else must approve it');
  var l = Store.get('sales.credit_note_line', d.credit_note_line_id), c = Store.get('sales.credit_note', d.credit_note_id), it = Store.get('mdm.item', d.item_id) || {};
  if (!p.approve && !String(p.comment || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'comment', message: 'Say why' }]);
  Tx.run('return_dispose_approve', user, function (tx) {
    var ch = { status: p.approve ? 'done' : 'rejected', note: (d.note || '') + (p.comment ? ' · ' + (p.approve ? 'Approved' : 'Rejected') + ': ' + p.comment : '') };
    if (p.approve) {
      var date = dtDay_(), mv = dtScrap_(tx, user, l, dtNum_(d.qty), date), value = Ledger.r2(-dtNum_(mv.value));
      var je = Ledger.post(tx, user, { voucherType: 'stock', date: date, sourceTable: 'sales.return_disposition', sourceId: d.id, module: 'X1', narration: 'Returned goods scrapped: ' + c.credit_no + ' · ' + it.name,
        lines: [{ ledger_id: Ledger.setting(user, 'ledger.stock_writeoff'), debit: value }, { ledger_id: dtStockLedger_(user, it), credit: value }] });
      ch.journal_entry_id = je.id; ch.loss_value = value;
    } else {
      var nd = Ledger.r2(dtNum_(l.qty_decided) - dtNum_(d.qty));
      tx.update('sales.credit_note_line', l.id, { qty_decided: nd, disposition_status: nd > 0 ? 'partly_decided' : 'pending' });
    }
    tx.update('sales.return_disposition', d.id, ch, p.version);
    tx.log('sales.credit_note', c.id, p.approve ? 'approve' : 'reject', 'Scrap ' + dtNum_(d.qty) + ' ' + it.name + (p.comment ? ': ' + p.comment : ''));
    dtNotify_(tx, d.decided_by, 'Scrap of ' + dtNum_(d.qty) + ' ' + it.name + ' (' + c.credit_no + ') ' + (p.approve ? 'approved' : 'rejected') + ' by ' + user.name, 'dispose');
  });
  return apiDisposePending_({}, user);
}

/** Nightly: goods held in quarantine too long are reminded to the Stores head. */
function dtReturnsNightly_(user) {
  var days = dtNum_(Config.setting(user.companyId, 'returns.quarantine_days', '7')), today = dtDay_(), late = [];
  Store.find('sales.credit_note_line', function (l) { return ['pending', 'partly_decided'].indexOf(l.disposition_status) >= 0 && !l.deleted_at; }).forEach(function (l) {
    var c = Store.get('sales.credit_note', l.credit_note_id) || {}, since = dtDay_(c.received_at || l.updated_at);
    if ((today - since) / 864e5 > days) late.push(c.credit_no + ' · ' + (Store.get('mdm.item', l.item_id) || {}).name + ' ' + dtQuarantineLeft_(l));
  });
  if (!late.length) return 'none late';
  Tx.run('returns_nightly', user, function (tx) {
    dtUsersWith_(user, 'sales.credit_note.dispose').forEach(function (u) { dtNotify_(tx, u.id, late.length + ' returned item(s) held in quarantine over ' + days + ' days: ' + late.slice(0, 5).join('; '), 'dispose'); });
  });
  return late.length + ' late';
}
