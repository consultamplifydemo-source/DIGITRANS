/**
 * DigiTrans — document numbering and journal posting, shared by every department.
 * Both run inside Tx.run, so they hold the script lock.
 */
/**
 * Document numbers in the company's own format (mdm.number_series.pattern), e.g. INV/{FY}/#### → INV/2026-27/0001.
 * Tokens: {FY} 2026-27, {FY2} 26-27, {YYYY} 2026, {YY} 26, {MM} 11; a run of # is the running number
 * with that many digits. Numbers restart with each financial year's series. Runs inside the lock (Tx.run).
 */
var NUMBER_TARGETS = { contract: ['sales.contract', 'contract_no'], ticket: ['ops.ticket', 'ticket_no'], service_job: ['ops.service_job', 'job_no'], work_order: ['ops.work_order', 'wo_no'], lead: ['sales.lead', 'lead_no'], quotation: ['sales.quotation', 'quote_no'], sales_order: ['sales.sales_order', 'so_no'], delivery: ['sales.delivery', 'delivery_no'], sales_invoice: ['sales.invoice', 'invoice_no'],
  receipt: ['fin.receipt', 'receipt_no'], journal: ['fin.journal_entry', 'voucher_no'],
  purchase_request: ['purchase.purchase_request', 'pr_no'], purchase_order: ['purchase.purchase_order', 'po_no'], goods_receipt: ['purchase.goods_receipt', 'grn_no'],
  supplier_bill: ['purchase.supplier_bill', 'bill_no'], payment: ['fin.payment', 'payment_no'],
  gate_entry: ['purchase.gate_entry', 'entry_no'], return_note: ['purchase.return_note', 'return_no'], quality_claim: ['purchase.quality_claim', 'claim_no'],
  debit_note: ['purchase.debit_note', 'debit_no'], credit_note: ['sales.credit_note', 'credit_no'], landed_cost: ['purchase.landed_cost', 'lc_no'], job_work_challan: ['purchase.job_work_challan', 'challan_no'],
  rfq: ['purchase.rfq', 'rfq_no'], vendor_contract: ['purchase.vendor_contract', 'contract_no'],
  refund_voucher: ['fin.refund_voucher', 'refund_no'], freight_payment: ['purchase.freight_payment', 'freight_no'],
  stock_transfer: ['purchase.stock_transfer', 'transfer_no'], inventory_adjustment: ['purchase.inventory_adjustment', 'adj_no'], batch_recall: ['purchase.batch_recall', 'recall_no'],
  rnd_project: ['rnd.project', 'code'], rnd_trial: ['rnd.trial', 'trial_no'] };   // Drop 26
var Numbers = {
  format: function (pattern, n, ctx) {
    var fy = String(ctx.fy || ''), y = ctx.date ? new Date(ctx.date) : new Date();
    var out = String(pattern)
      .replace(/\{FY2\}/g, fy.length === 7 ? fy.slice(2, 4) + '-' + fy.slice(5) : fy)
      .replace(/\{FY\}/g, fy)
      .replace(/\{YYYY\}/g, String(y.getFullYear())).replace(/\{YY\}/g, String(y.getFullYear()).slice(2))
      .replace(/\{MM\}/g, ('0' + (y.getMonth() + 1)).slice(-2));
    var m = /#+/.exec(out);
    return m ? out.replace(/#+/, String(n).padStart(m[0].length, '0')) : out + String(n);
  },
  /** Problems with a pattern (empty list when fine). GST invoices: at most 16 characters, letters, digits, / and - only. */
  check: function (docType, pattern, ctx) {
    var errs = [], p = String(pattern || '').trim();
    if (!p) return ['Enter a format'];
    if (!/#/.test(p)) errs.push('Put # where the running number goes (#### for 0001)');
    if ((p.match(/#+/g) || []).length > 1) errs.push('Use one run of # only');
    var unknown = (p.match(/\{[^}]*\}/g) || []).filter(function (t) { return ['{FY}', '{FY2}', '{YYYY}', '{YY}', '{MM}'].indexOf(t) < 0; });
    if (unknown.length) errs.push('Unknown part ' + unknown.join(', '));
    var sample = Numbers.format(p, 9999, ctx);
    if (docType === 'sales_invoice') {
      if (sample.length > 16) errs.push('GST allows at most 16 characters in an invoice number (this gives ' + sample.length + ')');
      if (!/^[A-Za-z0-9\/-]+$/.test(sample)) errs.push('GST allows only letters, digits, / and - in an invoice number');
    } else if (sample.length > 30) errs.push('At most 30 characters');
    return errs;
  },
  series: function (tx, user, docType, fy) {
    var row = Store.find('mdm.number_series', function (r) {
      return r.document_type === docType && r.fiscal_year_id === fy.id && r.company_id === user.companyId && (r.branch_id === user.branchId || !r.branch_id);
    })[0];
    if (row) return row;
    // a new year: carry the latest format forward and start again at 1
    var last = Store.find('mdm.number_series', function (r) { return r.document_type === docType && r.company_id === user.companyId; })
      .sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); })[0];
    if (!last) throw new DtError('setup', 'No number series for ' + docType);
    return tx.insert('mdm.number_series', { document_type: docType, fiscal_year_id: fy.id, pattern: last.pattern, next_number: 1 });
  },
  next: function (tx, user, docType, date) {
    var fy = Ledger.year(user, date);
    tx._nums = tx._nums || {};
    var key = docType + '|' + user.branchId + '|' + fy.id;
    var s = tx._nums[key];
    if (!s) {
      var row = Numbers.series(tx, user, docType, fy);
      s = tx._nums[key] = { id: row.id, pattern: row.pattern, next: Number(row.next_number || 1), ctx: { fy: fy.name } };
    }
    var target = NUMBER_TARGETS[docType], taken = {};
    if (target) Store.all(target[0], true).forEach(function (r) { taken[r[target[1]]] = true; });
    var no, guard = 0;
    do { no = Numbers.format(s.pattern, s.next, { fy: s.ctx.fy, date: date }); s.next += 1; } while (taken[no] && ++guard < 1000);
    tx.update('mdm.number_series', s.id, { next_number: s.next });
    return no;
  }
};

var Ledger = {
  /** The open financial year containing a date. */
  year: function (user, date) {
    date = date ? new Date(date) : new Date();
    var fy = Store.find('mdm.fiscal_year', function (y) {
      return y.company_id === user.companyId && new Date(y.start_date) <= date && new Date(y.end_date) >= date;
    })[0];
    if (!fy) throw new DtError('period', 'No financial year for ' + Utilities.formatDate(date, 'Asia/Kolkata', 'dd-MM-yyyy'));
    return fy;
  },
  /** Refuse postings into a closed year or a locked month. */
  checkOpen: function (user, date, module, closing) {
    var fy = Ledger.year(user, date);
    if (closing) return fy;   // Drop 10.8: the closing entry of a locked year, and its reversal
    if (fy.status !== 'open') throw new DtError('period', 'The year ' + fy.name + ' is ' + dtWordOf_(fy.status));
    var d = new Date(date), m = d.getMonth() + 1, area = typeof PE_AREA_ !== 'undefined' ? PE_AREA_[module] || '-' : '-';
    var locked = Store.find('fin.period_lock', function (l) {
      return l.company_id === user.companyId && l.fiscal_year_id === fy.id && Number(l.period) === m && (l.module === 'all' || l.module === module || l.module === area);
    });
    if (locked.length) throw new DtError('period', 'This month is locked for ' + (module || 'all'));
    return fy;
  },
  setting: function (user, key) {
    var v = Config.setting(user.companyId, key, '');
    if (!v) throw new DtError('setup', 'Setting missing: ' + key);
    return v;
  },
  /**
   * Post a balanced journal. lines: [{ledger_id, debit, credit, party_id?, cost_centre_id?, line_narration?, tax?:{tax_code_id, component, direction, taxable_value, rate, place_of_supply, party_gstin, hsn_sac}}]
   * Returns the journal entry row.
   */
  post: function (tx, user, j) {
    var date = j.date || new Date();
    var fy = Ledger.checkOpen(user, date, j.module || 'all', j.closing);
    var dr = 0, cr = 0;
    j.lines = j.lines.filter(function (l) { return Math.round((Number(l.debit || 0) + Number(l.credit || 0)) * 100) !== 0; });
    j.lines.forEach(function (l) {
      l.debit = Ledger.r2(l.debit || 0); l.credit = Ledger.r2(l.credit || 0);
      if (l.debit && l.credit) throw new DtError('posting', 'A journal line has both debit and credit');
      dr += l.debit; cr += l.credit;
    });
    if (!j.lines.length) throw new DtError('posting', 'Nothing to post');
    if (Math.round(dr * 100) !== Math.round(cr * 100)) throw new DtError('posting', 'Journal does not balance: ' + dr.toFixed(2) + ' / ' + cr.toFixed(2));
    if (typeof dtBankLimitCheck_ === 'function' && ['opening', 'closing'].indexOf(j.voucherType) < 0 && !j.closing) dtBankLimitCheck_(user, j.lines);   // Drop 19.13
    var dup = Store.find('fin.journal_entry', function (e) { return e.source_table === j.sourceTable && e.source_id === j.sourceId && !e.reverses_entry_id && !dtBool_(e.is_reversed); });
    if (dup.length) throw new DtError('posting', 'Already posted');
    var je = tx.insert('fin.journal_entry', {
      voucher_type: j.voucherType, voucher_no: Numbers.next(tx, user, 'journal', date), posting_date: date, document_date: j.documentDate || date,
      fiscal_year_id: fy.id, source_table: j.sourceTable, source_id: j.sourceId, narration: j.narration || '', is_reversed: false,
      posted_by: user.id, posted_at: new Date()
    });
    j.lines.forEach(function (l, i) {
      var led = Store.get('mdm.ledger', l.ledger_id);
      if (!led) throw new DtError('posting', 'Unknown ledger');
      if (/receivable_control|payable_control|customer_advance|vendor_advance/.test(led.ledger_type) && !l.party_id) throw new DtError('posting', led.name + ' needs a party');
      var jl = tx.insert('fin.journal_line', {
        journal_entry_id: je.id, line_no: i + 1, ledger_id: l.ledger_id, debit: l.debit, credit: l.credit, party_id: l.party_id || '',
        employee_id: l.employee_id || '', cost_centre_id: l.cost_centre_id || '', asset_id: l.asset_id || '', line_narration: l.line_narration || ''
      });
      if (l.tax) {
        var t = l.tax;
        tx.insert('fin.journal_tax_line', { journal_line_id: jl.id, tax_code_id: t.tax_code_id, component: t.component, direction: t.direction,
          taxable_value: Ledger.r2(t.taxable_value), rate: t.rate, tax_amount: Ledger.r2(l.debit || l.credit), place_of_supply: t.place_of_supply || '',
          party_gstin: t.party_gstin || '', hsn_sac: t.hsn_sac || '', reverse_charge: !!t.reverse_charge, imported: !!t.imported });
      }
      l._line = jl;
    });
    je._lines = j.lines;
    return je;
  },
  r2: function (n) { return Math.round(Number(n) * 100) / 100; }
};

var Stock = {
  /** The running balance for one item, store and batch inside this save (read once, then kept in tx._bal). */
  _b: function (tx, itemId, locId, lotId) {
    tx._bal = tx._bal || {};
    var key = itemId + '|' + locId + '|' + (lotId || ''), b = tx._bal[key];
    if (!b) {
      var row = Store.find('purchase.stock_balance', function (x) { return x.item_id === itemId && x.location_id === locId && (x.lot_id || '') === (lotId || ''); })[0];
      b = tx._bal[key] = row ? { id: row.id, on_hand: Number(row.on_hand), reserved: Number(row.reserved || 0), value: Number(row.value) } : { id: null, on_hand: 0, reserved: 0, value: 0 };
      b.item_id = itemId; b.location_id = locId; b.lot_id = lotId || ''; b.orig = b.on_hand;   // orig: before this save (stock alerts)
    }
    return b;
  },
  _save: function (tx, b) {
    var bal = { item_id: b.item_id, location_id: b.location_id, lot_id: b.lot_id, on_hand: b.on_hand, reserved: b.reserved, available: b.on_hand - b.reserved, value: b.value };
    if (b.obj) Object.assign(b.obj, bal);
    else if (b.id) tx.update('purchase.stock_balance', b.id, bal);
    else { b.obj = tx.insert('purchase.stock_balance', bal); b.id = b.obj.id; }
  },
  /** Drop 9.1: places that hold stock but whose goods may not be used (quarantine, rejection, goods in transit…). */
  HOLD_TYPES: ['quarantine', 'transit', 'job_worker', 'customer_site', 'customer_owned', 'warranty_returns', 'wip'],
  HOLD_CLASSES: ['quarantine_hold', 'rejection'],
  holds: function (l) { return !!l && l.holds_stock !== false && String(l.holds_stock) !== 'false'; },
  usable: function (l) { return Stock.holds(l) && Stock.HOLD_TYPES.indexOf(l.location_type) < 0 && Stock.HOLD_CLASSES.indexOf(l.storage_class) < 0; },
  /**
   * Drop 9.1: a place and every place inside it (rack, bin…), the place first, then its insides in code / name order, depth first.
   * Goods taken out of a place come from the place itself, then from its insides that may be used: a store whose stock was put away
   * into bins still gives material, delivers and reserves as one store.
   */
  tree: function (locId) {
    var kids = {}, out = [], seen = {};
    Store.all('mdm.location').forEach(function (l) { if (l.parent_id) (kids[l.parent_id] = kids[l.parent_id] || []).push(l); });
    var order = function (a, b) { return String(a.code || a.name || '').localeCompare(String(b.code || b.name || ''), undefined, { numeric: true }); };
    (function walk(id) { if (!id || seen[id]) return; seen[id] = true; out.push(id); (kids[id] || []).slice().sort(order).forEach(function (k) { walk(k.id); }); })(locId);
    return out;
  },
  /** The usable places inside a place (not the place itself). */
  _inside: function (locId) { return Stock.tree(locId).slice(1).filter(function (id) { return Stock.usable(Store.get('mdm.location', id)); }); },
  /** Reserve (qty > 0) or release (qty < 0) stock for an order. Reserves only what is free in the place and its insides; returns the quantity actually reserved or released. */
  reserve: function (tx, itemId, locId, qty) {
    var b = Stock._b(tx, itemId, locId, '');
    var q = qty > 0 ? Math.max(0, Math.min(qty, Stock.available(tx, itemId, locId))) : -Math.min(-qty, b.reserved);
    if (!q) return 0;
    b.reserved += q; Stock._save(tx, b);
    return q;
  },
  /**
   * Add value to goods in stock without moving quantity (freight, duty, job work). m: {item_id, location_id, lot_id?, value, date, source_table, source_id}
   * Drop 9.1: when the goods were put away inside the place, the value is shared over the places that hold them, by quantity.
   * Drop 9.2: and over the batches that hold them (only the named batch when lot_id is given).
   */
  revalue: function (tx, user, m) {
    var value = Ledger.r2(m.value);
    if (!value) return null;
    var places = [m.location_id].concat(Stock._inside(m.location_id)), rank = {}, item = Store.get('mdm.item', m.item_id), cmp = Stock._cmp(item);
    places.forEach(function (id, i) { rank[id] = i; });
    var held = Stock._bals(tx, m.item_id, places).filter(function (b) { return b.on_hand > 0 && (!m.lot_id || (b.lot_id || '') === m.lot_id); })
      .map(function (b) { return { loc: b.location_id, b: b, lot_id: b.lot_id || '', lot: b.lot_id ? Store.get('purchase.stock_lot', b.lot_id) : null }; })
      .sort(function (x, y) { return rank[x.loc] - rank[y.loc] || cmp(x, y); });
    var parts = held.length ? held : [{ loc: m.location_id, b: Stock._b(tx, m.item_id, m.location_id, m.lot_id), lot_id: m.lot_id || '' }];
    var tot = parts.reduce(function (s, x) { return s + Math.max(0, x.b.on_hand); }, 0), given = 0, first = null;
    parts.forEach(function (x, i) {
      var v = i === parts.length - 1 ? Ledger.r2(value - given) : Ledger.r2(value * x.b.on_hand / tot); given = Ledger.r2(given + v);
      if (!v) return;
      var led = tx.insert('purchase.stock_ledger', { movement_date: m.date || new Date(), movement_type: 'adjustment', item_id: m.item_id, location_id: x.loc, lot_id: x.lot_id,
        qty_in: 0, qty_out: 0, unit_cost: 0, value: v, source_table: m.source_table, source_id: m.source_id, posted_by: user.id, posted_at: new Date() });
      x.b.value = Ledger.r2(x.b.value + v); Stock._save(tx, x.b);
      first = first || led;
    });
    return first;
  },
  /** Free stock in a place and the usable places inside it (on hand less reserved). Drop 9.2: batches that may not be used today do not count. */
  available: function (tx, itemId, locId) {
    var day = dtDay_(), free = 0;
    Stock._bals(tx, itemId, [locId].concat(Stock._inside(locId))).forEach(function (b) { if (Stock.lotUsable(b.lot_id, day)) free += b.on_hand; free -= b.reserved; });
    return free;
  },
  /** Drop 9.2: is the item kept by batch? */
  tracked: function (item) { return !!item && /batch/.test(String(item.tracking || '')); },
  /** Drop 14.3: kept by serial number (one lot a piece); lotted = kept by batch or serial: goods go out lot by lot. */
  serial: function (item) { return !!item && item.tracking === 'serial'; },
  lotted: function (item) { return Stock.tracked(item) || Stock.serial(item); },
  /** Drop 9.2: may goods of this batch be used on this day? No batch always may; a batch must be available and within its expiry and retest dates. */
  lotUsable: function (lotId, day) {
    if (!lotId) return true;
    var l = Store.get('purchase.stock_lot', lotId); if (!l) return true;
    if (l.status && l.status !== 'available') return false;
    var d = dtDay_(day);
    if (l.expiry_date && dtDay_(l.expiry_date) < d) return false;
    if (l.retest_date && dtDay_(l.retest_date) < d) return false;
    return true;
  },
  /** Drop 9.2: the share of a batch's shelf life still left on a day, in % (100 when it does not expire). */
  lotLife: function (lot, item, day) {
    if (!lot || !lot.expiry_date) return 100;
    var D = 86400000, exp = dtDay_(lot.expiry_date).getTime(), d = dtDay_(day).getTime();
    var total = lot.mfg_date ? (exp - dtDay_(lot.mfg_date).getTime()) / D : dtNum_((item || {}).shelf_life_days) || (lot.received_on ? (exp - dtDay_(lot.received_on).getTime()) / D : 0);
    if (!(total > 0)) return exp >= d ? 100 : 0;
    return Math.max(0, Math.min(100, Math.round((exp - d) / D / total * 1000) / 10));
  },
  /** Drop 9.2: the order batches go out in: no batch (stock from before batches were kept) first, then earliest expiry (or oldest received), then the batch number. */
  _cmp: function (item) {
    var fifo = item && item.pick_rule === 'fifo';
    var t = function (x) { return x ? dtDay_(x).getTime() : 8.64e15; };
    var c = function (x, y) { return x === y ? 0 : x < y ? -1 : 1; };
    return function (a, b) {
      if (!a.lot_id !== !b.lot_id) return a.lot_id ? 1 : -1;
      var la = a.lot || {}, lb = b.lot || {};
      return (fifo ? 0 : c(t(la.expiry_date), t(lb.expiry_date))) || c(t(la.received_on || la.mfg_date), t(lb.received_on || lb.mfg_date))
        || String(la.lot_no || '').localeCompare(String(lb.lot_no || ''), undefined, { numeric: true });
    };
  },
  /** Drop 9.2: every batch balance of an item in these places (as kept in this save). */
  _bals: function (tx, itemId, locIds) {
    var set = {}, out = [], seen = {};
    locIds.forEach(function (id) { set[id] = true; });
    var add = function (locId, lotId) { var k = locId + '|' + (lotId || ''); if (seen[k]) return; seen[k] = true; out.push(Stock._b(tx, itemId, locId, lotId || '')); };
    Store.find('purchase.stock_balance', function (x) { return x.item_id === itemId && set[x.location_id]; }).forEach(function (r) { add(r.location_id, r.lot_id); });
    Object.keys(tx._bal || {}).forEach(function (k) { var b = tx._bal[k]; if (b.item_id === itemId && set[b.location_id]) add(b.location_id, b.lot_id); });
    return out;
  },
  /**
   * Drop 9.2: which batches (and places) goods would come out of, in pick order: {parts: [{loc, lot, q}], short, have, skipped}.
   * Only batches that may be used; o.minLifePct skips batches with less shelf life left (a customer's minimum). o.exact: the place itself only.
   */
  plan: function (tx, itemId, locId, qty, o) {
    o = o || {};
    var item = Store.get('mdm.item', itemId), day = dtDay_(o.day), places = o.exact ? [locId] : [locId].concat(Stock._inside(locId)), rank = {}, skipped = 0;
    places.forEach(function (id, i) { rank[id] = i; });
    var cmp = Stock._cmp(item);
    var rows = Stock._bals(tx, itemId, places).filter(function (b) { return b.on_hand > 0.00001; })
      .map(function (b) { return { b: b, lot_id: b.lot_id || '', lot: b.lot_id ? Store.get('purchase.stock_lot', b.lot_id) : null }; })
      .filter(function (r) {
        if (!Stock.lotUsable(r.lot_id, day)) return false;
        if (o.minLifePct && r.lot && Stock.lotLife(r.lot, item, day) < o.minLifePct) { skipped += r.b.on_hand; return false; }
        return true;
      }).sort(function (a, b) { return cmp(a, b) || rank[a.b.location_id] - rank[b.b.location_id]; });
    var left = qty, parts = [];
    rows.forEach(function (r) { if (left <= 0.00001) return; var t = Math.min(r.b.on_hand, left); parts.push({ loc: r.b.location_id, lot: r.lot_id, q: t }); left -= t; });
    return { parts: parts, short: left > 0.00001 ? left : 0, have: qty - (left > 0.00001 ? left : 0), skipped: skipped };
  },
  /** Drop 9.2: the movements a goods-out row stands for (one per batch and place). */
  parts: function (row) { return row ? row._parts || [row] : []; },
  /** Several movements shown as one row (its id is the first's). */
  _join: function (rows, m) {
    if (rows.length === 1) return rows[0];
    var parts = []; rows.forEach(function (r) { Stock.parts(r).forEach(function (x) { parts.push(x); }); });
    if (!parts.length) return { id: '', value: 0, unit_cost: 0, qty_out: 0, qty_in: 0, location_id: m.location_id, lot_id: '', _parts: [] };
    var val = Ledger.r2(parts.reduce(function (s, r) { return s + Number(r.value); }, 0));
    var qo = parts.reduce(function (s, r) { return s + Number(r.qty_out || 0); }, 0), qi = parts.reduce(function (s, r) { return s + Number(r.qty_in || 0); }, 0);
    return { id: parts[0].id, value: val, unit_cost: Math.round(Math.abs(val) / ((qo || qi) || 1) * 1e6) / 1e6, qty_out: qo, qty_in: qi, location_id: m.location_id, lot_id: parts.length === 1 ? parts[0].lot_id : '', _parts: parts };
  },
  /**
   * Drop 9.2: goods that left (outRow) go into another place batch by batch at the cost they left at. tpl: the movement without
   * quantity or batch. qty: only this much (goods short on arrival: the last batches are the ones short).
   */
  follow: function (tx, user, outRow, tpl, qty) {
    var left = qty == null ? Infinity : Number(qty), ins = [];
    Stock.parts(outRow).forEach(function (p) {
      var q = Math.min(Number(p.qty_out), left); if (q <= 0.00001) return; left -= q;
      ins.push(Object.assign({}, tpl, { lot_id: p.lot_id || '', qty_in: q, qty_out: 0, unit_cost: Number(p.qty_out) ? -Number(p.value) / Number(p.qty_out) : 0 }));
    });
    if (!ins.length) return null;
    return Stock._join(Stock.move(tx, user, ins), tpl);
  },
  /** Write stock movements and keep stock_balance in step. m: {movement_type, date, item_id, location_id, lot_id?, qty_in, qty_out, unit_cost, source_table, source_id} */
  move: function (tx, user, moves) {
    var out = Stock._move(tx, user, moves);
    if (typeof dtStockWatch_ === 'function') {   // Drop 7.2: reorder and critical alerts when stock goes down past a level; Drop 9.1: over-stock when it goes up
      var ids = {}, up = {}; moves.forEach(function (m) { if (Number(m.qty_out || 0) > 0) ids[m.item_id] = true; if (Number(m.qty_in || 0) > 0) up[m.item_id] = true; });
      dtStockWatch_(tx, user, Object.keys(ids));
      if (typeof dtStockOverWatch_ === 'function') dtStockOverWatch_(tx, user, Object.keys(up));
    }
    return out;
  },
  _move: function (tx, user, moves) {
    return moves.map(function (m) {
      var item = Store.get('mdm.item', m.item_id);
      if (!item || !dtBool_(item.is_stocked)) throw new DtError('stock', 'Not a stocked item');
      var loc = Store.get('mdm.location', m.location_id);
      // Drop 9.5: goods picked from a pick list: out exactly from each place and batch picked
      if (m.picks && m.picks.length) {
        return Stock._join(Stock._move(tx, user, m.picks.filter(function (x) { return Number(x.qty) > 0; }).map(function (x) {
          var c = Object.assign({}, m, { location_id: x.loc, lot_id: x.lot_id || '', qty_out: Number(x.qty), qty_in: 0, exact: true, noLots: true, pick_reason: x.reason || m.pick_reason || '' });
          delete c.picks; delete c.lots; return c;
        })), m);
      }
      // Drop 9.2: batches chosen by the person: one movement per batch
      if (m.lots && m.lots.length) {
        return Stock._join(Stock._move(tx, user, m.lots.filter(function (x) { return Number(x.qty) > 0; }).map(function (x) {
          var c = Object.assign({}, m, { lot_id: x.lot_id || '', qty_out: Number(x.qty), qty_in: 0, noLots: true }); delete c.lots; return c;
        })), m);
      }
      var qin = Number(m.qty_in || 0), qout = Number(m.qty_out || 0);
      // Drop 9.2: a batch item going out with no batch named: the batches that may be used, earliest due first
      if (qout && !qin && !m.lot_id && !m.noLots && Stock.lotted(item)) {
        var pl = Stock.plan(tx, m.item_id, m.location_id, qout, { exact: m.exact, minLifePct: m.min_life_pct, day: m.date });
        if (pl.short) {
          var hv = Ledger.r2(pl.have);
          if (!(loc && dtBool_(loc.allow_negative))) throw new DtError('stock', 'msg.not_enough_stock', [{ field: 'qty', code: 'stock', n: hv,
            message: 'Stock is not enough: ' + hv + ' can be used here' + (pl.skipped ? ' (' + Ledger.r2(pl.skipped) + ' more has less than ' + m.min_life_pct + ' % of its shelf life left)' : '') }]);
          pl.parts.push({ loc: m.location_id, lot: '', q: pl.short });
        }
        return Stock._join(Stock._move(tx, user, pl.parts.map(function (x) { return Object.assign({}, m, { location_id: x.loc, lot_id: x.lot, qty_out: x.q, exact: true, noLots: true }); })), m);
      }
      var b = Stock._b(tx, m.item_id, m.location_id, m.lot_id);
      // Drop 9.1: not enough in the place itself, so the rest comes from the usable places inside it (bins), in order (Drop 9.2: of the same batch)
      if (qout && !qin && !m.exact && b.on_hand - qout < -0.00001) {
        var inside = Stock._inside(m.location_id);
        if (inside.length) {
          var left = qout, parts = [], take = Math.min(Math.max(0, b.on_hand), left);
          if (take > 0) { parts.push({ loc: m.location_id, q: take }); left -= take; }
          inside.forEach(function (id) { if (left <= 0.00001) return; var x = Stock._b(tx, m.item_id, id, m.lot_id); var t = Math.min(Math.max(0, x.on_hand), left); if (t > 0) { parts.push({ loc: id, q: t }); left -= t; } });
          if (left > 0.00001) {
            var have = Ledger.r2(qout - left);
            if (!(loc && dtBool_(loc.allow_negative))) throw new DtError('stock', 'msg.not_enough_stock', [{ field: 'qty', code: 'stock', message: 'Stock is not enough: ' + have + ' left here and in the places inside', n: have }]);
            parts.push({ loc: m.location_id, q: left });
          }
          return Stock._join(Stock._move(tx, user, parts.map(function (x) { return Object.assign({}, m, { location_id: x.loc, qty_out: x.q, exact: true, noLots: true }); })), m);
        }
      }
      if (typeof dtPcFreezeCheck_ === 'function') dtPcFreezeCheck_(user, m);   // Drop 9.4: places being counted with a freeze
      var avg = b.on_hand > 0 ? b.value / b.on_hand : Number(m.unit_cost || 0);
      var unit = qin ? Number(m.unit_cost || 0) : avg;
      if (qout && b.on_hand - qout < -0.00001 && !(loc && dtBool_(loc.allow_negative))) throw new DtError('stock', 'msg.not_enough_stock', [{ field: 'qty', code: 'stock', message: 'Stock is not enough: ' + Ledger.r2(b.on_hand) + ' left', n: b.on_hand }]);
      var value = Ledger.r2(qin * unit - qout * unit);
      var led = tx.insert('purchase.stock_ledger', {
        movement_date: m.date || new Date(), movement_type: m.movement_type, item_id: m.item_id, location_id: m.location_id, lot_id: m.lot_id || '',
        qty_in: qin, qty_out: qout, unit_cost: Math.round(unit * 1e6) / 1e6, value: value, source_table: m.source_table, source_id: m.source_id,
        posted_by: user.id, posted_at: new Date(), pick_reason: m.pick_reason || ''
      });
      b.on_hand += qin - qout; b.value = Ledger.r2(b.value + value);
      Stock._save(tx, b);
      return led;
    });
  }
};

/**
 * GST rate of an item on a date. Items follow their HSN/SAC code's rate (mdm.hsn_sac, set once by Accounts),
 * unless Accounts marked the item as an exception (tax_follows_hsn = false). A notified change applies to documents
 * dated on or after next_effective_from. An ended rate (tax_code.valid_to passed) is refused, so nobody bills at an old rate.
 * Returns { tc, hsn, error }.
 */
var Tax = {
  forItem: function (item, date) {
    var d = dtDay_(date), hsn = Store.find('mdm.hsn_sac', function (h) { return h.code === String(item.hsn_sac); })[0] || null;
    var follows = item.tax_follows_hsn === '' || item.tax_follows_hsn === undefined || dtBool_(item.tax_follows_hsn);
    var id = item.tax_code_id, verified = item.tax_status === 'verified';
    if (follows && hsn && hsn.tax_code_id) {
      var next = hsn.next_tax_code_id && hsn.next_effective_from && dtDay_(hsn.next_effective_from) <= d;
      id = next ? hsn.next_tax_code_id : hsn.tax_code_id;
      verified = hsn.rate_status === 'verified';
    }
    var tc = Store.get('mdm.tax_code', id);
    if (!tc) return { error: item.name + ': no GST rate' };
    if (!verified) return { tc: tc, hsn: hsn, error: item.name + ': tax not yet checked by Accounts' };
    if (tc.valid_to && dtDay_(tc.valid_to) < d) return { tc: tc, hsn: hsn, error: item.name + ': its GST rate (' + tc.name + ') ended on ' + Utilities.formatDate(new Date(tc.valid_to), 'Asia/Kolkata', 'dd-MM-yyyy') + '. Accounts must set the new rate for HSN ' + item.hsn_sac };
    return { tc: tc, hsn: hsn };
  }
};
/** True for a real calendar day written YYYY-MM-DD (2026-02-31 and 2026-13-45 are not). */
function dtRealDay_(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s == null ? '' : s).trim()); if (!m) return false; var y = +m[1], mo = +m[2], d = +m[3], x = new Date(y, mo - 1, d); return x.getFullYear() === y && x.getMonth() === mo - 1 && x.getDate() === d; }
function dtDay_(d) { if (d && dtDateBad_(d)) throw new DtError('invalid', 'invalid', [{ field: '', code: 'date', message: 'Enter a real date' }]); var x = d ? new Date(d) : new Date(); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); }
