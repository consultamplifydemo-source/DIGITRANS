/**
 * DigiTrans — document numbering and journal posting, shared by every department.
 * Both run inside Tx.run, so they hold the script lock.
 */
var Numbers = {
  /** Next number for a document type, e.g. INV/2026-27/0001. */
  next: function (tx, user, docType, date) {
    var fy = Ledger.year(user, date);
    tx._nums = tx._nums || {};
    var key = docType + '|' + user.branchId + '|' + fy.id;
    var s = tx._nums[key];
    if (!s) {
      var row = Store.find('mdm.number_series', function (r) {
        return r.document_type === docType && r.fiscal_year_id === fy.id && r.company_id === user.companyId && (r.branch_id === user.branchId || !r.branch_id);
      })[0];
      if (!row) throw new DtError('setup', 'No number series for ' + docType + ' in ' + fy.name);
      s = tx._nums[key] = { id: row.id, prefix: row.prefix, next: Number(row.next_number), pad: Number(row.padding || 4) };
    }
    var no = s.prefix + String(s.next).padStart(s.pad, '0');
    s.next += 1;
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
  checkOpen: function (user, date, module) {
    var fy = Ledger.year(user, date);
    if (fy.status !== 'open') throw new DtError('period', 'The year ' + fy.name + ' is ' + fy.status);
    var d = new Date(date), m = d.getMonth() + 1;
    var locked = Store.find('fin.period_lock', function (l) {
      return l.company_id === user.companyId && l.fiscal_year_id === fy.id && Number(l.period) === m && (l.module === 'all' || l.module === module);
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
    var fy = Ledger.checkOpen(user, date, j.module || 'all');
    var dr = 0, cr = 0;
    j.lines = j.lines.filter(function (l) { return Math.round((Number(l.debit || 0) + Number(l.credit || 0)) * 100) !== 0; });
    j.lines.forEach(function (l) {
      l.debit = Ledger.r2(l.debit || 0); l.credit = Ledger.r2(l.credit || 0);
      if (l.debit && l.credit) throw new DtError('posting', 'A journal line has both debit and credit');
      dr += l.debit; cr += l.credit;
    });
    if (!j.lines.length) throw new DtError('posting', 'Nothing to post');
    if (Math.round(dr * 100) !== Math.round(cr * 100)) throw new DtError('posting', 'Journal does not balance: ' + dr.toFixed(2) + ' / ' + cr.toFixed(2));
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
        employee_id: l.employee_id || '', cost_centre_id: l.cost_centre_id || '', line_narration: l.line_narration || ''
      });
      if (l.tax) {
        var t = l.tax;
        tx.insert('fin.journal_tax_line', { journal_line_id: jl.id, tax_code_id: t.tax_code_id, component: t.component, direction: t.direction,
          taxable_value: Ledger.r2(t.taxable_value), rate: t.rate, tax_amount: Ledger.r2(l.debit || l.credit), place_of_supply: t.place_of_supply || '',
          party_gstin: t.party_gstin || '', hsn_sac: t.hsn_sac || '', reverse_charge: !!t.reverse_charge });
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
      b.item_id = itemId; b.location_id = locId; b.lot_id = lotId || '';
    }
    return b;
  },
  _save: function (tx, b) {
    var bal = { item_id: b.item_id, location_id: b.location_id, lot_id: b.lot_id, on_hand: b.on_hand, reserved: b.reserved, available: b.on_hand - b.reserved, value: b.value };
    if (b.obj) Object.assign(b.obj, bal);
    else if (b.id) tx.update('purchase.stock_balance', b.id, bal);
    else { b.obj = tx.insert('purchase.stock_balance', bal); b.id = b.obj.id; }
  },
  /** Reserve (qty > 0) or release (qty < 0) stock for an order. Reserves only what is free; returns the quantity actually reserved or released. */
  reserve: function (tx, itemId, locId, qty) {
    var b = Stock._b(tx, itemId, locId, '');
    var q = qty > 0 ? Math.max(0, Math.min(qty, b.on_hand - b.reserved)) : -Math.min(-qty, b.reserved);
    if (!q) return 0;
    b.reserved += q; Stock._save(tx, b);
    return q;
  },
  available: function (tx, itemId, locId) { var b = Stock._b(tx, itemId, locId, ''); return b.on_hand - b.reserved; },
  /** Write stock movements and keep stock_balance in step. m: {movement_type, date, item_id, location_id, lot_id?, qty_in, qty_out, unit_cost, source_table, source_id} */
  move: function (tx, user, moves) {
    return moves.map(function (m) {
      var item = Store.get('mdm.item', m.item_id);
      if (!item || !dtBool_(item.is_stocked)) throw new DtError('stock', 'Not a stocked item');
      var b = Stock._b(tx, m.item_id, m.location_id, m.lot_id);
      var qin = Number(m.qty_in || 0), qout = Number(m.qty_out || 0);
      var avg = b.on_hand > 0 ? b.value / b.on_hand : Number(m.unit_cost || 0);
      var unit = qin ? Number(m.unit_cost || 0) : avg;
      var loc = Store.get('mdm.location', m.location_id);
      if (qout && b.on_hand - qout < -0.00001 && !(loc && dtBool_(loc.allow_negative))) throw new DtError('stock', 'msg.not_enough_stock', [{ field: 'qty', code: 'stock', message: 'Stock is not enough: ' + b.on_hand + ' left', n: b.on_hand }]);
      var value = Ledger.r2(qin * unit - qout * unit);
      var led = tx.insert('purchase.stock_ledger', {
        movement_date: m.date || new Date(), movement_type: m.movement_type, item_id: m.item_id, location_id: m.location_id, lot_id: m.lot_id || '',
        qty_in: qin, qty_out: qout, unit_cost: Math.round(unit * 1e6) / 1e6, value: value, source_table: m.source_table, source_id: m.source_id,
        posted_by: user.id, posted_at: new Date()
      });
      b.on_hand += qin - qout; b.value = Ledger.r2(b.value + value);
      Stock._save(tx, b);
      return led;
    });
  }
};
