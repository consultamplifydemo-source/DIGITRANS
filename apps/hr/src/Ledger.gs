/**
 * DigiTrans — document numbering and journal posting, shared by every department.
 * Both run inside Tx.run, so they hold the script lock.
 */
/**
 * Document numbers in the company's own format (mdm.number_series.pattern), e.g. INV/{FY}/#### → INV/2026-27/0001.
 * Tokens: {FY} 2026-27, {FY2} 26-27, {YYYY} 2026, {YY} 26, {MM} 11; a run of # is the running number
 * with that many digits. Numbers restart with each financial year's series. Runs inside the lock (Tx.run).
 */
/** Document types whose numbers are checked against those already used (HR app: the journals; the others are other apps' documents). */
var NUMBER_TARGETS = { journal: ['fin.journal_entry', 'voucher_no'] };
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

/** Drop 10.8: the area of the month locks a module's postings fall under (HR app: payroll and bank; the locks are set in the full system or Finance). */
var PE_AREA_ = { C5: 'bank', C8: 'payroll' };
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
    var d = new Date(date), m = d.getMonth() + 1, area = PE_AREA_[module] || '-';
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
   * Post a balanced journal. lines: [{ledger_id, debit, credit, employee_id?, line_narration?}] (HR app: no parties, cost centres, assets or tax lines)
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
      var jl = tx.insert('fin.journal_line', {
        journal_entry_id: je.id, line_no: i + 1, ledger_id: l.ledger_id, debit: l.debit, credit: l.credit,
        employee_id: l.employee_id || '', line_narration: l.line_narration || ''
      });
      l._line = jl;
    });
    je._lines = j.lines;
    return je;
  },
  r2: function (n) { return Math.round(Number(n) * 100) / 100; }
};
function dtRealDay_(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s == null ? '' : s).trim()); if (!m) return false; var y = +m[1], mo = +m[2], d = +m[3], x = new Date(y, mo - 1, d); return x.getFullYear() === y && x.getMonth() === mo - 1 && x.getDate() === d; }
function dtDay_(d) { if (d && dtDateBad_(d)) throw new DtError('invalid', 'invalid', [{ field: '', code: 'date', message: 'Enter a real date' }]); var x = d ? new Date(d) : new Date(); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); }
