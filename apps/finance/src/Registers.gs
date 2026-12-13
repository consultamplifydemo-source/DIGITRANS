/**
 * Drop 5.2 — registers, each a filtered table that can be printed or exported. Finance app: the tile is Reports (Task 7), in groups:
 * Books (15.01 Day book, 15.02 Voucher register, 15.03 Receipts and payments), Tax (15.04 Output GST by bill, 15.05 Input GST by
 * bill, 10.24 TDS), Money and dues (11.01–11.04), Assets and budgets, Banking, Bills (Task 8: 15.06–15.10) and Checks (10.13 the
 * audit trail, 12.02 related parties). The purchase, stock and checklist registers belong to the other apps.
 * Filters: from, to (dates), vendor or customer (party id), status, kind, bank. Columns carry a kind (text, date, money, num, pct,
 * status) for display.
 */
/** Task 7: the rights of the registers listed; a person with any of them opens Reports (each register still checks its own). */
var REG_RIGHTS_ = ['fin.journal_entry.view', 'fin.voucher.view', 'fin.receipt.view', 'fin.payment.view', 'sales.invoice.view', 'fin.gst_return.view', 'wf.audit_log.view', 'fin.tds_challan.view', 'sales.credit_note.view', 'fin.refund_voucher.view', 'mdm.group_entity.edit', 'fin.depreciation_run.view', 'fin.budget.view', 'fin.bank_recon.view'];
var REGISTER_ACTIONS = {
  'registers.list': { fn: function (p, u) { return apiRegisters_(p, u); }, any: REG_RIGHTS_ },
  'registers.run': { fn: function (p, u) { return apiRegisterRun_(p, u); }, any: REG_RIGHTS_ },
  'registers.pdf': { fn: function (p, u) { return apiRegisterPdf_(p, u); }, any: REG_RIGHTS_ }
};
/** [number, id, title, about, right (or a list of rights, any of which opens it), filters the screen shows]; listed in the order of the groups. */
var REGISTERS_ = [
  ['15.01', 'day_book', 'Day book', 'Every journal of the period with its type, the document behind it, the narration, debits and credits', 'fin.journal_entry.view', ['from', 'to', 'kind']],
  ['15.02', 'vouchers', 'Voucher register', 'Vouchers and expense bills with their party, amount and status, who raised and who posted them, totals by status', 'fin.voucher.view', ['from', 'to', 'kind', 'status']],
  ['15.03', 'money', 'Receipts and payments', 'Every entry on a cash or bank account from the books (receipts, payments, refunds, vouchers, loans, challans and the rest), by account, with the net; contras between our own accounts left out', ['fin.receipt.view', 'fin.payment.view'], ['from', 'to', 'bank']],
  ['15.04', 'output_gst', 'Output GST by bill', 'Output GST on each issued bill and credit note (as minus), with the GSTR-1 table it goes in', 'sales.invoice.view', ['from', 'to', 'customer']],
  ['15.05', 'input_gst', 'Input GST by bill', 'Input GST on each posted expense bill: eligible, reverse charge, blocked, held back under rule 37, and GSTR-2B', ['fin.voucher.view', 'fin.gst_return.view'], ['from', 'to', 'vendor']],
  ['15.06', 'dues_age', 'Receivables and payables by age', 'What customers owe and what is owed to vendors as on a date, by how late it is, with MSME bills marked', ['fin.receipt.view', 'fin.payment.view'], ['to', 'side', 'party']],
  ['15.07', 'assets', 'Fixed asset register', 'Each asset with its class and place, cost, depreciation to date and written-down value as on a date', 'fin.depreciation_run.view', ['to', 'class', 'loc']],
  ['15.08', 'budget', 'Budget and actual', 'The approved budget to date against what was spent or earned, by ledger, for the company or a cost centre', 'fin.budget.view', ['year', 'cc', 'to']],
  ['15.09', 'bank_recon', 'Bank reconciliation status', 'Each bank account as on a date: the books, the statement, entries not yet matched on each side, and the last reconciliation finished', 'fin.bank_recon.view', ['to', 'bank']],
  ['15.10', 'expense_bills', 'Expense bills by vendor and ledger', 'Posted expense bills with taxable value, GST, TDS, total, paid and due, added up per vendor and per ledger', 'fin.voucher.view', ['from', 'to', 'vendor', 'ledger']],
  ['10.24', 'tds', 'TDS deducted', 'TDS on expense bills by section and vendor, with PAN, for the monthly deposit and the quarterly return', 'fin.tds_challan.view'],
  ['11.01', 'credit_notes', 'Credit note register', 'Credit notes with the GST reduced, for GSTR-1', 'sales.credit_note.view'],
  ['11.02', 'bounced', 'Cheques returned', 'Returned cheques with the reason and the demand-notice date', 'fin.receipt.view'],
  ['11.03', 'advances', 'Advances and GST on advances', 'Advances received, GST paid on them and what is still to be set against bills', 'fin.receipt.view'],
  ['11.04', 'refunds', 'Refund vouchers', 'Advances and receipts paid back, with the GST taken back (rule 51)', 'fin.refund_voucher.view'],
  ['10.13', 'audit', 'Audit trail', 'Everything changed in the period'],
  ['12.02', 'related', 'Related-party transactions', 'Bills, expense bills and money with group companies and sister concerns (AS 18 / Ind AS 24, Companies Act s.188)', 'mdm.group_entity.edit']
];
/** Task 7: Reports lists the registers in groups, by their number (Task 8 adds 15.06–15.10 to theirs). */
var REG_GROUP_ = { '15.01': 'books', '15.02': 'books', '15.03': 'books', '15.04': 'tax', '15.05': 'tax', '10.24': 'tax', '15.06': 'money', '11.01': 'money', '11.02': 'money', '11.03': 'money', '11.04': 'money',
  '15.07': 'assets', '15.08': 'assets', '15.09': 'banking', '15.10': 'bills', '10.13': 'checks', '12.02': 'checks' };
/** The choices of a register's own filters, as stored: the voucher types of journals (15.01), the kinds and statuses of vouchers (15.02). */
var REG_CHOICES_ = { day_book: { kind: ['journal', 'contra', 'payment', 'receipt', 'sales', 'purchase', 'credit_note', 'depreciation', 'opening', 'closing'] },
  vouchers: { kind: ['journal', 'contra', 'payment', 'receipt', 'expense_bill', 'opening'], status: ['draft', 'awaiting_approval', 'posted', 'cancelled'] } };

function apiRegisters_(p, user) {
  var named = function (rows) { var seen = {}; return rows.filter(function (v) { if (seen[v.party_id]) return false; seen[v.party_id] = true; return true; }).map(function (v) { return { id: v.party_id, name: dtParty_(v.party_id).name }; }).filter(function (x) { return x.name; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); };
  var vendors = named(Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; })), customers = named(Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; }));
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, name: l.name || b.bank_name }; });
  var regs = REGISTERS_.filter(function (r) { return dtRegAllowed_(r, user); });
  var has = {}; regs.forEach(function (r) { has[r[1]] = true; });
  // Task 8: 15.06 offers only the sides the person may see; the lists of 15.07, 15.08 and 15.10 only when the person may open them
  var choices = function (id) { return id === 'dues_age' ? { side: dtRegSides_(user) } : REG_CHOICES_[id] || null; };
  var places = {}; if (has.assets) dtFaAssets_(user).forEach(function (a) { if (a.place) places[a.place] = true; });
  var ledgers = {}; if (has.expense_bills) { var eb = {}; Store.find('fin.voucher', function (v) { return v.kind === 'expense_bill' && v.status === 'posted'; }).forEach(function (v) { eb[v.id] = true; });
    Store.find('fin.voucher_line', function (l) { return eb[l.voucher_id] && !l.deleted_at; }).forEach(function (l) { var x = Store.get('mdm.ledger', l.ledger_id); if (x) ledgers[x.id] = { id: x.id, name: x.code + ' ' + x.name, code: String(x.code) }; }); }
  return { registers: regs.map(function (r) { return { no: r[0], id: r[1], title: r[2], about: r[3], filters: r[5] || null, group: REG_GROUP_[r[0]], choices: choices(r[1]) }; }),
    items: [], places: Object.keys(places).sort().map(function (p) { return { id: p, name: p }; }), categories: [], people: [], banks: banks, customers: customers,
    classes: has.assets ? Store.find('mdm.asset_class', function (c) { return c.company_id === user.companyId; }).map(function (c) { return { id: c.id, name: c.name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) : [],
    years: has.budget ? dtBudYears_(user).map(function (y) { return { id: y, name: y }; }) : [],
    centres: has.budget ? dtCcAll_(user).filter(function (c) { return c.status !== 'stopped'; }).map(function (c) { return { id: c.id, name: (c.code ? c.code + ' ' : '') + c.name }; }) : [],
    ledgers: Object.keys(ledgers).map(function (k) { return ledgers[k]; }).sort(function (a, b) { return a.code.localeCompare(b.code); }),
    vendors: vendors, parties: named(Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; }).concat(Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; }))),
    departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }) };
}
/** Task 8: the sides of 15.06 a person may see: receivables with fin.receipt.view, payables with fin.payment.view. */
function dtRegSides_(user) { var out = []; if (user.can('fin.receipt.view')) out.push('app.receivable'); if (user.can('fin.payment.view')) out.push('app.payable'); return out; }
/** Task 8: registers that need a module on as well as their right: 15.07 fixed assets (X2), 15.08 budgets (X7). */
var REG_MODULE_ = { '15.07': 'X2', '15.08': 'X7' };
function dtRegAllowed_(r, user) {
  if (REG_MODULE_[r[0]] && !(user.modules && user.modules[REG_MODULE_[r[0]]])) return false;
  if (Array.isArray(r[4])) return r[4].some(function (x) { return user.can(x); });   // Task 7: any of these rights
  return r[4] ? user.can(r[4]) : r[1] === 'audit' ? user.can('wf.audit_log.view') : false;
}
function apiRegisterRun_(p, user) {
  var def = REGISTERS_.filter(function (r) { return r[1] === p.id; })[0]; if (!def) throw new DtError('not_found', 'Not found');
  if (!dtRegAllowed_(def, user)) throw new DtError('no_access', 'msg.no_access');
  var today = dtDay_(), from = p.from ? dtDay_(p.from) : new Date(today.getFullYear(), today.getMonth(), 1), to = p.to ? dtDay_(p.to) : today;
  var f = { user: user, from: from, to: to, vendor: p.vendor || p.customer || '', dept: p.dept || '', status: p.status || '', kind: p.kind || '', bank: p.bank || '', side: String(p.side || '').replace(/^app\./, ''), party: p.party || '', cls: p.cls || '', loc: p.loc || '', year: p.year || '', cc: p.cc || '', ledger: p.ledger || '', asOn: p.to ? dtDay_(p.to) : today, inP: function (d) { if (!d) return false; var x = dtDay_(d); return x >= from && x <= to; } };
  var fn = REGISTER_FN_[def[1]];
  var r = fn(f, user);
  r.filters = def[5] || null;
  r.no = def[0]; r.title = def[2]; r.about = def[3]; r.from = from; r.to = to; r.count = r.rows.length;
  var adds = function (c) { return c.kind === 'money' || c.sum; }, add = function (rs, c) { var n = rs.reduce(function (s, x) { return s + (Number(x[c.k]) || 0); }, 0); return c.kind === 'money' ? Ledger.r2(n) : Math.round(n * 1000) / 1000; };
  (r.columns || []).forEach(function (c) { if (adds(c)) c.total = add(r.rows, c); });
  // Task 7 (as the Sales app): a register with groupBy adds them up per value of that column too, in the order given (15.04: per GSTR-1
  // table; 15.02: per status; 15.03: per account, groupRaw showing the value itself as the group's name); noGrandTotal leaves out the
  // total of all rows where it means nothing (15.02: drafts and cancelled vouchers with the posted ones)
  if (r.groupBy) r.subtotals = (r.groupOrder || []).map(function (key) {
    var rs = r.rows.filter(function (x) { return x[r.groupBy] === key; }), t = {};
    r.columns.forEach(function (c) { if (adds(c)) t[c.k] = add(rs, c); });
    var g = { key: key, by: r.groupBy, count: rs.length, totals: t }; if (r.groupRaw) g.label = key;
    return g;
  }).filter(function (g) { return g.count; });
  // Task 8: further groupings after the first (15.10: per vendor, then per ledger), each with the value itself as its name
  (r.moreGroups || []).forEach(function (m) { (m.order || []).forEach(function (key) {
    var rs = r.rows.filter(function (x) { return x[m.by] === key; }), t = {}; if (!rs.length) return;
    r.columns.forEach(function (c) { if (adds(c)) t[c.k] = add(rs, c); });
    r.subtotals.push({ key: key, by: m.by, count: rs.length, totals: t, label: key });
  }); });
  if (r.noGrandTotal) (r.columns || []).forEach(function (c) { delete c.total; });
  delete r.groupRaw; delete r.noGrandTotal; delete r.moreGroups;
  return r;
}
/**
 * Drop 22 (task 8): a register as a PDF, asked for only when the person taps PDF. The same filters and the same checks as registers.run
 * (the right), made on the document letterhead. Money columns are added up as on the screen.
 */
var REG_PDF_MAX_ = 2000;   // rows a register PDF holds; Excel on the page has them all
function apiRegisterPdf_(p, user) {
  var r = apiRegisterRun_(p, user), cs = r.columns || [], en = null;
  // Task 7 (as the Sales app): a code reads as the screen shows it: app.<x> is the app's own caption, else opt.<code>; only a code with
  // no caption falls back to the code in sentence case
  var caption = function (k) {
    if (!en) { en = {}; Store.all('cfg.ui_text').forEach(function (x) { if (x.key && x.en) en[x.key] = x.en; }); }
    return en[k];
  };
  var sentence = function (v) {
    v = String(v);
    if (/^app\./.test(v)) { var a = caption(v); if (a) return a; v = v.slice(4); }
    else { var t = caption('opt.' + v); if (t) return t; }
    return v.split('_').map(function (w, i) { return REG_ACRONYMS_[w] || (i ? w : w.charAt(0).toUpperCase() + w.slice(1)); }).join(' '); };   // Reports 8 (main 3244121): acronyms kept
  var cell = function (c, x) {
    var v = x[c.k]; if (v === null || v === undefined || v === '') return '';
    if (c.kind === 'money') return dtPdfN_(v);
    if (c.kind === 'date') return dtPdfDate_(v);
    if (c.kind === 'datetime') return dtPdfDate_(v) + ' ' + Utilities.formatDate(new Date(v), 'Asia/Kolkata', 'HH:mm');
    if (c.kind === 'status') return sentence(v);
    return v;
  };
  var filt = [], nameOf = {
    vendor: ['Party', function (id) { return dtParty_(id).name; }],
    dept: ['Department', function (c) { var d = Store.all('mdm.department').filter(function (x) { return x.code === c; })[0]; return d ? c + ' ' + d.name : c; }],
    kind: ['Kind', sentence], status: ['Status', sentence],
    bank: ['Cash or bank account', function (id) { var b = Store.get('mdm.bank_account', id) || {}; return (Store.get('mdm.ledger', b.ledger_id) || {}).name || b.bank_name; }],
    // Task 8: the filters of 15.06–15.10
    side: ['To receive or to pay', function (x) { return sentence(/^app\./.test(x) ? x : 'app.' + x); }], party: ['Party', function (id) { return dtParty_(id).name; }],
    cls: ['Class', function (id) { return (Store.get('mdm.asset_class', id) || {}).name; }], loc: ['Place', String], year: ['Year', String],
    cc: ['Cost centre', function (id) { return (Store.get('mdm.cost_centre', id) || {}).name; }], ledger: ['Ledger', function (id) { var l = Store.get('mdm.ledger', id) || {}; return l.code + ' ' + l.name; }] };
  if (p.customer && !p.vendor) p.vendor = p.customer;
  Object.keys(nameOf).forEach(function (k) { if (p[k]) filt.push([nameOf[k][0], nameOf[k][1](p[k]) || '']); });
  var shown = r.rows.slice(0, REG_PDF_MAX_), cut = r.rows.length > shown.length;
  var m = { kind: 'register', title: r.title, no: r.no, date: new Date(), seller: dtPdfCo_(user.companyId, ''), sign: false, footer: '',
    to: { label: 'Period', name: dtPdfDate_(r.from) + ' to ' + dtPdfDate_(r.to), address: r.about + (r.note ? ' - ' + r.note : '') },
    meta: [['Rows', r.count]].concat(filt),
    cols: cs.map(function (c) { return [c.label, c.kind === 'money' || c.kind === 'num' || c.kind === 'pct' ? 'r' : 'l']; }),
    rows: shown.map(function (x) { return cs.map(function (c) { return cell(c, x); }); }).concat((r.subtotals || []).map(function (g) {   // Task 7: the totals per group
      return cs.map(function (c, k) { var t = g.totals[c.k]; return t != null ? (c.kind === 'money' ? dtPdfN_(t) : String(t)) : k === 0 ? 'Total ' + (g.label || sentence(g.key)) : ''; }); })),
    notes: cut ? [['Note', 'First ' + shown.length + ' rows of ' + r.rows.length + '; use Excel for all. The totals cover all rows.']] : [],
    totals: cs.filter(function (c) { return c.total != null && c.kind === 'money'; }).map(function (c) { return [c.label, c.total]; }) };
  m.file = (r.no + ' ' + r.title).replace(/[\/\:*?"<>|]+/g, '-') + '.pdf';
  var b = dtPdfBlob_(m);
  return { name: m.file, dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(b.getBytes()) };
}

/** Reports 8 (main 3244121): a table by its label in the dictionary (Purchase order), not its name (purchase.purchase_order). */
var REG_ACRONYMS_ = { llp: 'LLP', nbfc: 'NBFC', sez: 'SEZ', opc: 'OPC', upi: 'UPI', gst: 'GST', msme: 'MSME', tds: 'TDS', neft: 'NEFT', rtgs: 'RTGS', huf: 'HUF', it: 'IT', hsn: 'HSN', sac: 'SAC' };   // as the page's ACRONYMS
function dtRegTable_(t) { if (!t) return ''; var d = Config.has(t) ? Config.table(t) : null; return d && d.label ? String(d.label) : String(t).split('.').pop().replace(/_/g, ' '); }
/** Reports 8: a code written as a detail (ok, accepted, email) in words: its caption, else in sentence case. */
function dtRegWord_(c) { var t = Store.find('cfg.ui_text', function (x) { return x.key === 'opt.' + c; })[0]; if (t && t.en) return t.en; var w = String(c).replace(/_/g, ' '); return w.charAt(0).toUpperCase() + w.slice(1); }
function C_(k, label, kind, more) { return Object.assign({ k: k, label: label, kind: kind || 'text' }, more || {}); }
var REGISTER_FN_ = {
  audit: function (f) {
    var names = dtNames_();
    var rows = Store.find('wf.audit_log', function (a) { return f.inP(a.logged_at); }).sort(function (a, b) { return dtNum_(b.seq) - dtNum_(a.seq); }).slice(0, 2000).map(function (a) {
      return { seq: dtNum_(a.seq), at: a.logged_at, by: names[a.user_id] || a.job_name || 'System', table: dtRegTable_(a.schema_table), action: a.action, reason: /^[a-z]+(_[a-z0-9]+)*$/.test(String(a.reason || '')) ? dtRegWord_(a.reason) : a.reason || '' };
    });
    return { columns: [C_('seq', '#', 'num'), C_('at', 'When', 'datetime'), C_('by', 'Who'), C_('table', 'Record'), C_('action', 'What', 'status'), C_('reason', 'Detail')], rows: rows };
  },  tds: function (f) {
    var rows = [];
    var src = Store.find('fin.voucher', function (b) { return b.kind === 'expense_bill' && b.status === 'posted' && dtNum_(b.tds_amount) > 0 && f.inP(b.vendor_bill_date) && (!f.vendor || b.party_id === f.vendor); })
      .map(function (b) { var bs = dtNum_(b.tds_base) || dtNum_(b.taxable_value); return { party: b.party_id, doc: b.vendor_bill_no + ' (' + b.voucher_no + ')', date: b.vendor_bill_date, tc: b.tds_tax_code_id, value: dtNum_(b.taxable_value), base: bs, rate: bs ? Math.round(dtNum_(b.tds_amount) / bs * 10000) / 100 : 0, amount: dtNum_(b.tds_amount) }; });
    src.forEach(function (x) {
      var pt = dtParty_(x.party), tc = dtTaxCode_(x.tc), d = new Date(x.date);
      rows.push({ section: dtTdsSectionOn_(tc, x.date), was: tc.old_section && dtTdsSectionOn_(tc, x.date) !== tc.old_section ? tc.old_section : '', vendor: pt.name, pan: pt.pan_last4 ? 'XXXXXX' + pt.pan_last4 : 'No PAN', doc: x.doc, date: x.date, month: Utilities.formatDate(d, 'Asia/Kolkata', 'MMM yyyy'),
        deposit: Utilities.formatDate(new Date(d.getFullYear(), d.getMonth() + 1, d.getMonth() === 2 ? 30 : 7), 'Asia/Kolkata', 'yyyy-MM-dd'), value: x.value, base: x.base, rate: x.rate, amount: x.amount });
    });
    rows.sort(function (a, b) { return String(a.section).localeCompare(String(b.section)) || new Date(a.date) - new Date(b.date); });
    return { columns: [C_('section', 'Section'), C_('was', 'Was'), C_('vendor', 'Vendor'), C_('pan', 'PAN'), C_('doc', 'Bill'), C_('date', 'Date', 'date'), C_('month', 'Month'), C_('deposit', 'Deposit by', 'date'), C_('value', 'Bill value', 'money'), C_('base', 'Taxed on', 'money'), C_('rate', 'Rate %', 'num'), C_('amount', 'TDS', 'money')], rows: rows,
      note: 'Deposit by the 7th of the next month (30 April for March). From 1 April 2026 the sections are rows of section 393 of the Income-tax Act 2025 and the quarterly statement is Form 140 (was 26Q); bills dated before then keep their 1961 section. Check against the return before filing.' };
  },  credit_notes: function (f) {
    var rows = Store.find('sales.credit_note', function (c) { return f.inP(c.credit_date) && (!f.vendor || c.customer_party_id === f.vendor) && (!f.status || c.status === f.status); }).map(function (c) {
      var inv = Store.get('sales.invoice', c.invoice_id) || {}, pt = dtParty_(c.customer_party_id);
      return { no: c.credit_no, date: c.credit_date, customer: pt.name, gstin: inv.billing_gstin || '', bill: inv.invoice_no, billDate: inv.invoice_date, kind: c.reason_kind, pos: c.place_of_supply, gstOn: dtBool_(c.reduce_gst) ? 'Yes' : 'No',
        taxable: dtNum_(c.taxable_value), tax: dtNum_(c.tax_total), total: dtNum_(c.total_value), status: c.status };
    });
    return { columns: [C_('no', 'Credit note'), C_('date', 'Date', 'date'), C_('customer', 'Customer'), C_('gstin', 'GSTIN'), C_('bill', 'Bill'), C_('billDate', 'Bill date', 'date'), C_('kind', 'Reason', 'status'), C_('pos', 'Place of supply'),
      C_('gstOn', 'GST reduced'), C_('taxable', 'Value', 'money'), C_('tax', 'GST', 'money'), C_('total', 'Total', 'money'), C_('status', 'Status', 'status')], rows: rows };
  },  bounced: function (f) {
    var rows = Store.find('fin.receipt', function (r) { return r.status === 'bounced' && f.inP(r.bounced_on) && (!f.vendor || r.party_id === f.vendor); }).map(function (r) {
      return { no: r.receipt_no, customer: dtParty_(r.party_id).name, cheque: r.instrument_no, date: r.instrument_date || r.receipt_date, on: r.bounced_on, reason: r.bounce_reason, amount: dtNum_(r.amount), charges: dtNum_(r.bounce_charges), notice: r.notice_due };
    });
    return { columns: [C_('no', 'Receipt'), C_('customer', 'Customer'), C_('cheque', 'Cheque'), C_('date', 'Cheque date', 'date'), C_('on', 'Returned on', 'date'), C_('reason', 'Reason'), C_('amount', 'Amount', 'money'), C_('charges', 'Charges', 'money'), C_('notice', 'Notice by', 'date')], rows: rows };
  },  advances: function (f) {
    var rows = Store.find('fin.receipt', function (r) { return dtBool_(r.is_advance) && f.inP(r.receipt_date) && (!f.vendor || r.party_id === f.vendor); }).map(function (r) {
      var oi = Store.find('fin.open_item', function (x) { return x.side === 'receivable' && x.document_no === r.receipt_no; })[0] || {};
      return { no: r.receipt_no, date: r.receipt_date, customer: dtParty_(r.party_id).name, amount: dtNum_(r.amount), taxable: dtNum_(r.advance_taxable), tax: dtNum_(r.advance_tax), taxLeft: dtNum_(r.advance_tax_left), left: -dtNum_(oi.balance), status: r.status };
    });
    return { columns: [C_('no', 'Receipt'), C_('date', 'Date', 'date'), C_('customer', 'Customer'), C_('amount', 'Advance', 'money'), C_('taxable', 'Value', 'money'), C_('tax', 'GST paid', 'money'), C_('taxLeft', 'GST still on advance', 'money'), C_('left', 'Advance not yet used', 'money'), C_('status', 'Status', 'status')], rows: rows };
  },  refunds: function (f) {
    var rows = Store.find('fin.refund_voucher', function (x) { return f.inP(x.refund_date) && (!f.vendor || x.party_id === f.vendor); }).map(function (x) {
      return { no: x.refund_no, date: x.refund_date, party: dtParty_(x.party_id).name, receipt: (Store.get('fin.receipt', x.receipt_id) || {}).receipt_no, amount: dtNum_(x.amount), taxable: dtNum_(x.refund_taxable), tax: dtNum_(x.refund_tax), reason: x.reason, status: x.status };
    });
    return { columns: [C_('no', 'Voucher'), C_('date', 'Date', 'date'), C_('party', 'Customer'), C_('receipt', 'Receipt'), C_('amount', 'Paid back', 'money'), C_('taxable', 'Value', 'money'), C_('tax', 'GST taken back', 'money'), C_('reason', 'Why'), C_('status', 'Status', 'status')], rows: rows };
  },  related: function (f, user) {
    var rel = dtRelatedParties_(user.companyId), rows = [];
    var add = function (date, kind, no, pid, amount) { if (rel[pid] && f.inP(date) && (!f.vendor || pid === f.vendor)) rows.push({ date: date, entity: rel[pid].name, relation: rel[pid].relation, kind: kind, no: no, amount: amount }); };
    Store.find('sales.invoice', function (x) { return x.status === 'issued'; }).forEach(function (x) { add(x.invoice_date, 'Sale', x.invoice_no, (Store.get('mdm.customer', x.customer_party_id) || {}).party_id || x.customer_party_id, dtNum_(x.grand_total)); });   // Task 7: a bill's total is grand_total (sales.invoice has no total_value)
    Store.find('fin.voucher', function (x) { return x.kind === 'expense_bill' && x.status === 'posted'; }).forEach(function (x) { add(x.vendor_bill_date || x.voucher_date, 'Purchase', x.vendor_bill_no || x.voucher_no, x.party_id, dtNum_(x.total_value)); });
    Store.find('fin.receipt', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.receipt_date, 'Money received', x.receipt_no, x.party_id, dtNum_(x.amount)); });
    Store.find('fin.payment', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.payment_date, 'Money paid', x.payment_no, x.party_id, dtNum_(x.amount)); });
    rows.sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
    return { columns: [C_('date', 'Date', 'date'), C_('entity', 'Group entity'), C_('relation', 'Relation', 'status'), C_('kind', 'Transaction'), C_('no', 'Number'), C_('amount', 'Amount', 'money')], rows: rows };
  },
  // ---------------- Finance app (Task 7): the books and the GST reports
  /** 15.01 Day book. Every journal of the period (each is posted when it is made), its type, the document behind it as the ledger book names it (dtJournalSource_), the narration and its debits and credits added up. */
  day_book: function (f) {
    var je = {}, rows = [];
    Store.find('fin.journal_entry', function (e) { return f.inP(e.posting_date) && (!f.kind || e.voucher_type === f.kind); }).forEach(function (e) { je[e.id] = { e: e, dr: 0, cr: 0 }; });
    Store.find('fin.journal_line', function (l) { return !!je[l.journal_entry_id]; }).forEach(function (l) { var x = je[l.journal_entry_id]; x.dr = Ledger.r2(x.dr + dtNum_(l.debit)); x.cr = Ledger.r2(x.cr + dtNum_(l.credit)); });
    Object.keys(je).forEach(function (id) {
      var x = je[id], src = dtJournalSource_(x.e), what = REG_SOURCE_[src.table] || '';
      rows.push({ date: x.e.posting_date, no: x.e.voucher_no, type: x.e.voucher_type, source: src.no ? (what ? what + ' ' : '') + src.no : what, narration: x.e.narration || '', debit: x.dr, credit: x.cr });
    });
    rows.sort(function (a, b) { return dtDay_(a.date) - dtDay_(b.date) || String(a.no).localeCompare(String(b.no)); });
    return { columns: [C_('date', 'Date', 'date'), C_('no', 'Number'), C_('type', 'Type', 'status'), C_('source', 'Source document'), C_('narration', 'Narration'), C_('debit', 'Debit', 'money'), C_('credit', 'Credit', 'money')], rows: rows,
      note: 'Each journal balances: its debits equal its credits, and so do the totals.' };
  },
  /** 15.02 Voucher register. Every voucher and expense bill of the period by its own date, with its party, amount, status, who raised it and who posted it; totals by status (none of all statuses together). */
  vouchers: function (f) {
    var names = dtNames_();
    var rows = Store.find('fin.voucher', function (v) { return f.inP(v.voucher_date) && (!f.kind || v.kind === f.kind) && (!f.status || v.status === f.status); }).map(function (v) {
      return { no: v.voucher_no, date: v.voucher_date, kind: v.kind, party: v.party_id ? dtParty_(v.party_id).name || '' : '', amount: dtNum_(v.total_value), status: v.status, by: names[v.created_by] || '', postedBy: v.posted_by ? names[v.posted_by] || '' : '' };
    });
    rows.sort(function (a, b) { return dtDay_(a.date) - dtDay_(b.date) || String(a.no).localeCompare(String(b.no)); });
    return { columns: [C_('no', 'Number'), C_('date', 'Date', 'date'), C_('kind', 'Kind', 'status'), C_('party', 'Party'), C_('amount', 'Amount', 'money'), C_('status', 'Status', 'status'), C_('by', 'Raised by'), C_('postedBy', 'Posted by')], rows: rows,
      groupBy: 'status', groupOrder: ['draft', 'awaiting_approval', 'posted', 'cancelled'], noGrandTotal: true };
  },
  /**
   * 15.03 Receipts and payments (final fix, ruling RF11). Built from the books: every journal line on the ledger of a cash or bank
   * account (mdm.bank_account), one row per journal and account with what came in and what went out, so the net of an account is
   * its ledger's movement in the period less contras. A journal whose lines are all on cash and bank ledgers (a contra between two
   * of our own accounts) is left out. Each row names its document (dtJournalSource_) and shows only to people who may see that
   * kind: receipts fin.receipt.view; vendor payments and vendor refunds fin.payment.view; refund vouchers fin.refund_voucher.view;
   * vouchers (receipt, payment, journal, a reversal) fin.voucher.view; every other kind (loans, investments, donations, GST and TDS
   * challans, cheques returned, payments that came back, ...) fin.journal_entry.view. A reversal is its own journal, so its own row.
   */
  money: function (f, user) {
    var acct = {}, bankOf = {}, rows = [];
    Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).forEach(function (b) { acct[b.id] = (Store.get('mdm.ledger', b.ledger_id) || {}).name || b.bank_name || ''; if (b.ledger_id) bankOf[b.ledger_id] = b.id; });
    var RIGHT = { 'fin.receipt': 'fin.receipt.view', 'fin.payment': 'fin.payment.view', 'fin.vendor_refund': 'fin.payment.view', 'fin.refund_voucher': 'fin.refund_voucher.view', 'fin.voucher': 'fin.voucher.view' };
    var je = {}, lines = {};
    Store.find('fin.journal_entry', function (e) { return f.inP(e.posting_date); }).forEach(function (e) { je[e.id] = e; });
    Store.find('fin.journal_line', function (l) { return !!je[l.journal_entry_id]; }).forEach(function (l) { (lines[l.journal_entry_id] = lines[l.journal_entry_id] || []).push(l); });
    Object.keys(lines).forEach(function (id) {
      var ls = lines[id], e = je[id], amt = {};
      if (!ls.some(function (l) { return bankOf[l.ledger_id]; }) || ls.every(function (l) { return bankOf[l.ledger_id]; })) return;   // no money moved, or a contra
      var src = dtJournalSource_(e), right = RIGHT[src.table] || 'fin.journal_entry.view';
      if (!user.can(right)) return;
      ls.forEach(function (l) { var b = bankOf[l.ledger_id]; if (b) amt[b] = Ledger.r2((amt[b] || 0) + dtNum_(l.debit) - dtNum_(l.credit)); });
      var row = null; try { row = src.table && src.id ? Store.get(src.table, src.id) : null; } catch (x) { row = null; }
      var partyId = (row && row.party_id) || (ls.filter(function (l) { return l.party_id; })[0] || {}).party_id || '';
      var what = REG_SOURCE_[src.table] || '', doc = src.no ? (what ? what + ' ' : '') + src.no : (e.narration || e.voucher_no || what);
      Object.keys(amt).forEach(function (b) {
        if (!amt[b] || (f.bank && b !== f.bank)) return;
        rows.push({ date: e.posting_date, doc: doc, party: partyId ? dtParty_(partyId).name || '' : '', account: acct[b] || '', way: (row && row.mode) || '', in: amt[b] > 0 ? amt[b] : 0, out: amt[b] < 0 ? -amt[b] : 0, net: amt[b] });
      });
    });
    rows.sort(function (a, b) { return dtDay_(a.date) - dtDay_(b.date) || String(a.doc).localeCompare(String(b.doc)); });
    var order = []; rows.forEach(function (x) { if (order.indexOf(x.account) < 0) order.push(x.account); }); order.sort();
    return { columns: [C_('date', 'Date', 'date'), C_('doc', 'Document'), C_('party', 'Party'), C_('account', 'Cash or bank account'), C_('way', 'Paid by', 'status'), C_('in', 'Money in', 'money'), C_('out', 'Money out', 'money'), C_('net', 'Net', 'money')], rows: rows,
      groupBy: 'account', groupOrder: order, groupRaw: true, note: 'From the books: every entry on a cash or bank account, each for people who may see its kind of document; a reversal shows as its own entry. Contras between our own accounts are left out, so an account\'s net is its ledger\'s movement less contras.' };
  },
  /**
   * 15.04 Output GST by bill: as the Sales app's 14.11 (the same code path). One row per issued bill and per posted credit note that
   * reduces GST (as minus), with the GSTR-1 table it goes in as the GST returns screen puts it (dtGstR1_): 4A B2B to registered
   * customers, 5 B2C large (inter-state above gst.b2cl_limit), 6A exports, 7 the other unregistered bills less their credit notes, 8 nil
   * rated and exempt lines, 9B credit notes on bills of 4A, 5 and 6A; totals per table.
   */
  output_gst: function (f, user) {
    var st = {}, rows = [], lineBy = {}, cLines = {};
    Store.all('mdm.gst_state').forEach(function (x) { st[x.code] = x.name; });
    var limit = dtNum_(dtSetting_(user, 'gst.b2cl_limit', '100000')), co = Store.get('mdm.company', user.companyId) || {};
    var home = function (branchId) { var b = Store.get('mdm.branch', branchId) || Store.all('mdm.branch')[0] || {}; return String(b.state_code || co.state_code || ''); };
    var kindOf = function (i) { return i.invoice_type === 'export' || String(i.place_of_supply) === '96' ? 'exp' : i.billing_gstin ? 'b2b' : String(i.place_of_supply) !== home(i.branch_id) && dtNum_(i.grand_total) > limit ? 'b2cl' : 'b2cs'; };
    var TABLE = { b2b: 'app.gstr1_4a', b2cl: 'app.gstr1_5', exp: 'app.gstr1_6a', b2cs: 'app.gstr1_7' }, NIL = 'app.gstr1_8';
    var isNil = function (l) { return !dtNum_(dtTaxCode_(l.tax_code_id).gst_rate); };
    var split = function (ls) { return { taxed: ls.filter(function (l) { return !isNil(l); }), nil: ls.filter(isNil) }; };
    var sum = function (ls, sign) { var g = { taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 }; ls.forEach(function (l) { Object.keys(g).forEach(function (k) { g[k] = Ledger.r2(g[k] + sign * dtNum_(l[k === 'taxable' ? 'taxable_value' : k])); }); }); return g; };
    var posOf = function (pos) { pos = String(pos || ''); return pos ? pos + ' ' + (st[pos] || '') : ''; };
    var add = function (date, doc, partyId, gstin, pos, table, g, tcs) { rows.push(Object.assign({ date: date, doc: doc, customer: dtParty_(partyId).name, gstin: gstin || '', pos: posOf(pos), table: table, tcs: Ledger.r2(tcs || 0) }, g)); };
    var invs = Store.find('sales.invoice', function (i) { return i.status === 'issued' && f.inP(i.invoice_date) && (!f.vendor || i.customer_party_id === f.vendor); }), invIds = {};
    invs.forEach(function (i) { invIds[i.id] = true; });
    Store.find('sales.invoice_line', function (l) { return invIds[l.invoice_id] && !l.deleted_at; }).forEach(function (l) { (lineBy[l.invoice_id] = lineBy[l.invoice_id] || []).push(l); });
    invs.forEach(function (i) {
      var k = kindOf(i), what = k === 'exp' ? (dtBool_(i.export_under_lut) ? ' (export under LUT)' : ' (export with IGST)') : '';
      var ls = lineBy[i.id] || [], sp = k === 'exp' ? { taxed: ls, nil: [] } : split(ls);
      if (sp.taxed.length || !sp.nil.length) add(i.invoice_date, 'Bill ' + i.invoice_no + what, i.customer_party_id, i.billing_gstin, i.place_of_supply, TABLE[k], sum(sp.taxed, 1), dtNum_(i.tcs_amount));
      if (sp.nil.length) add(i.invoice_date, 'Bill ' + i.invoice_no + ' (nil rated or exempt)', i.customer_party_id, i.billing_gstin, i.place_of_supply, NIL, sum(sp.nil, 1), sp.taxed.length ? 0 : dtNum_(i.tcs_amount));
    });
    var notes = Store.find('sales.credit_note', function (c) { return c.status === 'posted' && dtBool_(c.reduce_gst) && f.inP(c.credit_date) && (!f.vendor || c.customer_party_id === f.vendor); }), noteIds = {};
    notes.forEach(function (c) { noteIds[c.id] = true; });
    Store.find('sales.credit_note_line', function (l) { return noteIds[l.credit_note_id] && !l.deleted_at && dtNum_(l.qty) > 0; }).forEach(function (l) { (cLines[l.credit_note_id] = cLines[l.credit_note_id] || []).push(l); });
    notes.forEach(function (c) {
      var i = Store.get('sales.invoice', c.invoice_id) || {}, k = kindOf(i);
      var ls = cLines[c.id] || [], sp = k === 'exp' ? { taxed: ls, nil: [] } : split(ls), doc = 'Credit note ' + c.credit_no + (i.invoice_no ? ' on bill ' + i.invoice_no : '');
      if (sp.taxed.length || !sp.nil.length) add(c.credit_date, doc, c.customer_party_id, i.billing_gstin, c.place_of_supply || i.place_of_supply, k === 'b2cs' ? TABLE.b2cs : 'app.gstr1_9b', sum(sp.taxed, -1), 0);
      if (sp.nil.length) add(c.credit_date, doc + ' (nil rated or exempt)', c.customer_party_id, i.billing_gstin, c.place_of_supply || i.place_of_supply, NIL, sum(sp.nil, -1), 0);
    });
    rows.sort(function (a, b) { return dtDay_(a.date) - dtDay_(b.date) || String(a.doc).localeCompare(String(b.doc)); });
    var cols = [C_('date', 'Date', 'date'), C_('doc', 'Document'), C_('customer', 'Customer'), C_('gstin', 'Customer GSTIN'), C_('pos', 'Place of supply'), C_('table', 'GSTR-1 table', 'status'), C_('taxable', 'Taxable value', 'money'),
      C_('igst', 'IGST', 'money'), C_('cgst', 'CGST', 'money'), C_('sgst', 'SGST', 'money'), C_('cess', 'Cess', 'money')];
    if (dtSetting_(user, 'tcs.enabled', 'no') === 'yes' || rows.some(function (x) { return x.tcs; })) cols.push(C_('tcs', 'TCS', 'money'));
    else rows.forEach(function (x) { delete x.tcs; });
    return { columns: cols, rows: rows, groupBy: 'table', groupOrder: ['app.gstr1_4a', 'app.gstr1_5', 'app.gstr1_6a', 'app.gstr1_7', 'app.gstr1_8', 'app.gstr1_9b'],
      note: 'GSTR-1: 4A B2B takes bills to registered customers; 5 B2C large, inter-state bills above ₹' + limit.toLocaleString('en-IN') + ' to unregistered customers; 6A exports, under LUT or with IGST; 7 the other bills to unregistered customers, less their credit notes; 8 nil rated and exempt lines (taxable value only; exports keep theirs in 6A); 9B credit notes on bills of 4A, 5 and 6A. Credit notes that do not reduce GST are left out. The returns are made on GST returns; check against the portal before filing.' };
  },
  /**
   * 15.05 Input GST by bill: as the Purchase & Stores app's 10.30 does for supplier bills. One row per posted expense bill (the only
   * purchase-side document here: no expense bill is reversed or debited, so none shows as minus), dated by the vendor's bill. The tax of
   * each line as it was entered: eligible credit by head (4(A)(5) all other, or 4(A)(3) reverse charge for a bill under reverse charge),
   * blocked credit (lines marked blocked, s.17(5): the tax went into the expense), what the night's rule 37 step holds back for the bill
   * unpaid after 180 days as on the To date (4(B)(2)), and whether GSTR-2B of the bill's own month matched it (Not checked while that
   * month's GSTR-2B has not been brought in). No cess column: an expense bill's lines carry no cess.
   */
  input_gst: function (f) {
    var st = {}, linked = {}, months = {}, held = {}, rows = [], end = new Date(f.to.getTime() + 864e5);
    Store.all('mdm.gst_state').forEach(function (x) { st[x.code] = x.name; });
    Store.find('fin.gst2b_line', function (l) { return !l.deleted_at; }).forEach(function (l) { if (l.journal_entry_id) linked[l.journal_entry_id] = true; months[String(l.period)] = true; });
    Store.find('fin.itc_reversal', function (x) { return x.status === 'posted' && x.source_table === 'fin.voucher' && new Date(x.created_at) < end; }).forEach(function (x) {
      held[x.source_id] = Ledger.r2((held[x.source_id] || 0) + (x.kind === 'rule37_reclaim' ? -1 : 1) * GST_HEADS_.reduce(function (s, k) { return s + dtNum_(x[k]); }, 0)); });
    var bills = {}; Store.find('fin.voucher', function (v) { return v.kind === 'expense_bill' && v.status === 'posted' && f.inP(v.vendor_bill_date || v.voucher_date) && (!f.vendor || v.party_id === f.vendor); }).forEach(function (v) { bills[v.id] = v; });
    var lines = {}; Store.find('fin.voucher_line', function (l) { return !!bills[l.voucher_id] && !l.deleted_at; }).forEach(function (l) { (lines[l.voucher_id] = lines[l.voucher_id] || []).push(l); });
    var place = function (v) { var b = Store.get('mdm.branch', v.branch_id) || Store.all('mdm.branch')[0] || {}; return String(b.state_code || ''); };
    Object.keys(bills).forEach(function (id) {
      var v = bills[id], pt = dtParty_(v.party_id), rcm = dtBool_(v.reverse_charge), g = { igst: 0, cgst: 0, sgst: 0 }, bl = 0, all = 0;
      (lines[id] || []).forEach(function (l) {
        var t = { igst: dtNum_(l.igst), cgst: dtNum_(l.cgst), sgst: dtNum_(l.sgst) }, lt = Ledger.r2(t.igst + t.cgst + t.sgst); all = Ledger.r2(all + lt);
        if (l.itc === 'blocked') bl = Ledger.r2(bl + lt); else Object.keys(t).forEach(function (k) { g[k] = Ledger.r2(g[k] + t[k]); });
      });
      if (!all) return;
      var el = Ledger.r2(g.igst + g.cgst + g.sgst), pos = place(v), ym = Utilities.formatDate(dtDay_(v.vendor_bill_date || v.voucher_date), 'Asia/Kolkata', 'yyyy-MM');
      rows.push({ date: v.vendor_bill_date || v.voucher_date, doc: 'Expense bill ' + (v.vendor_bill_no || '') + ' (' + v.voucher_no + ')' + (rcm ? ' (reverse charge)' : ''), vendor: pt.name || '', gstin: pt.gstin || '', pos: pos ? pos + ' ' + (st[pos] || '') : '',
        taxable: dtNum_(v.taxable_value), igst: g.igst, cgst: g.cgst, sgst: g.sgst, other: rcm ? 0 : el, rcm: rcm ? el : 0, blocked: bl, held: held[id] || 0,
        itc: !bl ? 'eligible' : !el ? 'blocked' : 'app.itc_part', matched: !months[ym] ? 'app.not_checked' : linked[v.journal_entry_id] ? 'yes' : 'no' });
    });
    rows.sort(function (a, b) { return dtDay_(a.date) - dtDay_(b.date) || String(a.doc).localeCompare(String(b.doc)); });
    return { columns: [C_('date', 'Date', 'date'), C_('doc', 'Document'), C_('vendor', 'Vendor'), C_('gstin', 'Vendor GSTIN'), C_('pos', 'Place of supply'), C_('taxable', 'Taxable value', 'money'),
      C_('igst', 'Eligible IGST', 'money'), C_('cgst', 'Eligible CGST', 'money'), C_('sgst', 'Eligible SGST', 'money'), C_('other', 'ITC 4(A)(5) all other', 'money'), C_('rcm', 'ITC 4(A)(3) reverse charge', 'money'),
      C_('blocked', 'Blocked 17(5)', 'money'), C_('held', 'Held back (rule 37)', 'money'), C_('itc', 'Input credit', 'status'), C_('matched', 'Matched with GSTR-2B', 'status')], rows: rows,
      note: 'GSTR-3B: ITC 4(A)(5) all other and 4(A)(3) reverse charge are the credit as booked; blocked credit (lines marked blocked, s.17(5)) goes in 4(B)(1) and is part of the expense; held back is the credit the 180-day rule (rule 37) has taken back for bills still unpaid, as on the To date, in 4(B)(2). Matched with GSTR-2B shows Not checked while GSTR-2B for the bill\'s month has not been brought in on GST returns. Check against the portal before filing.' };
  },
  // ---------------- Finance app (Task 8): dues, assets, budgets, banking and expense bills
  /** 15.06 Receivables and payables by age: Statements and ageing's own ageing (dtAgeing_) as on the date, a row per party, each side only for people who may see it; totals per side. */
  dues_age: function (f, user) {
    var rows = [], B = { 'not_due': 'nd', '1-30': 'b30', '31-60': 'b60', '61-90': 'b90', '91-180': 'b180', '180+': 'bx' };
    dtRegSides_(user).forEach(function (code) {
      var side = code.slice(4); if (f.side && f.side !== side) return;
      dtAgeing_(user, side, f.asOn, f.party).rows.forEach(function (r) {
        var x = { side: code, party: r.name || '', msme: r.msme ? 'yes' : '', onAcc: r.onAccount, total: r.total, msmeLate: r.msmeLate, oldest: r.oldest };
        Object.keys(B).forEach(function (k) { x[B[k]] = Ledger.r2(r.buckets[k] || 0); });
        rows.push(x);
      });
    });
    return { columns: [C_('side', 'To receive or to pay', 'status'), C_('party', 'Party'), C_('msme', 'MSME', 'status'), C_('nd', 'Not yet due', 'money'), C_('b30', '1–30 days', 'money'), C_('b60', '31–60 days', 'money'), C_('b90', '61–90 days', 'money'),
      C_('b180', '91–180 days', 'money'), C_('bx', 'Over 180 days', 'money'), C_('onAcc', 'On account', 'money'), C_('total', 'Total', 'money'), C_('msmeLate', 'MSME past 45 days', 'money'), C_('oldest', 'Most days late', 'num')], rows: rows,
      groupBy: 'side', groupOrder: ['app.receivable', 'app.payable'], noGrandTotal: true,
      note: 'As on ' + dtYmd_(f.asOn) + ': each bill by the days past its due date; on a past date, from the receipts and payments set against it up to then. On account is money received or paid not yet set against a bill (as minus). MSME past 45 days: bills of micro and small suppliers more than 45 days old (MSMED Act s.15).' };
  },
  /** 15.07 Fixed asset register: each asset's cost, depreciation to date and written-down value as on the date, by the asset schedule's own rules (dtFaAsOn_); totals per class. */
  assets: function (f, user) {
    var rows = dtFaAsOn_(user, f.asOn).filter(function (x) { return (x.cost || x.dep) && (!f.cls || x.asset.asset_class_id === f.cls) && (!f.loc || x.asset.place === f.loc); }).map(function (x) {
      var a = x.asset; return { asset: dtFaName_(a), cls: dtFaClass_(a.asset_class_id).name || '', place: a.place || '', put: a.put_to_use_on || a.acquired_on || '', cost: x.cost, dep: x.dep, wdv: x.wdv };
    }).sort(function (a, b) { return a.cls.localeCompare(b.cls) || a.asset.localeCompare(b.asset); });
    var order = []; rows.forEach(function (x) { if (order.indexOf(x.cls) < 0) order.push(x.cls); });
    return { columns: [C_('asset', 'Asset'), C_('cls', 'Class'), C_('place', 'Place'), C_('put', 'Put to use', 'date'), C_('cost', 'Cost', 'money'), C_('dep', 'Depreciation to date', 'money'), C_('wdv', 'Written-down value', 'money')], rows: rows,
      groupBy: 'cls', groupOrder: order, groupRaw: true, note: 'As on ' + dtYmd_(f.asOn) + ', from posted entries and depreciation runs, as the asset schedule works them out; at the year end the class totals are the schedule\'s closing figures.' };
  },
  /** 15.08 Budget and actual: Budget and actual's own report (apiBudReport_) to the month of the date: budget to date, actual, left (budget less actual) and used; totals per kind. */
  budget: function (f, user) {
    var by = f.year || (dtBudYearOf_(user, f.asOn) || {}).name || dtBudNow_(user), y = dtBudYear_(user, by);
    var upto = Utilities.formatDate(f.asOn < y.start ? y.start : f.asOn > y.end ? y.end : f.asOn, 'Asia/Kolkata', 'yyyy-MM');
    var rep = apiBudReport_({ year: by, ccId: f.cc, upto: upto }, user);
    var rows = rep.rows.map(function (o) { return { ledger: o.code + ' ' + o.name, kind: 'app.' + o.kind, budget: o.budget, actual: o.actual, left: Ledger.r2(o.budget - o.actual), pct: o.budget ? Math.round(o.actual / o.budget * 1000) / 10 : null }; });
    return { columns: [C_('ledger', 'Ledger'), C_('kind', 'Kind', 'status'), C_('budget', 'Budget to date', 'money'), C_('actual', 'Actual', 'money'), C_('left', 'Left', 'money'), C_('pct', 'Used %', 'pct')], rows: rows,
      groupBy: 'kind', groupOrder: ['app.income', 'app.expense', 'app.capital'], noGrandTotal: true,
      note: 'Year ' + rep.year + ', April to the end of ' + rep.upto + (f.cc ? ', this cost centre and those under it' : '') + '. Left is the budget to date less the actual; for income, a minus means more earned than planned.' };
  },
  /** 15.09 Bank reconciliation status: each bank account as on the date, from the reconciliation statement's own working (dtBrcState_, dtBrcRecon_). */
  bank_recon: function (f, user) {
    var rows = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash' && (!f.bank || b.id === f.bank); }).map(function (b) {
      var st = dtBrcState_(b), r = dtBrcRecon_(st, f.asOn), has = !!(st.from && f.asOn >= st.from);
      var last = st.lines.filter(function (l) { return dtDay_(l.txn_date) <= f.asOn; }).pop(), fin = Store.find('fin.bank_recon', function (x) { return x.bank_account_id === b.id && x.status === 'finished' && dtDay_(x.as_on) <= f.asOn; })
        .sort(function (a, c) { return dtDay_(c.as_on) - dtDay_(a.as_on); })[0];
      return { id: b.id, account: dtBrcName_(b), book: r.book, bank: has ? r.bank : '', np: has ? r.npT : '', nc: has ? r.ncT : '', nb: has ? r.nbT : '', start: has ? r.start : '', diff: has ? r.difference : '',
        last: has && last ? last.txn_date : '', finished: fin ? fin.as_on : '' };
    });
    return { columns: [C_('account', 'Bank account'), C_('book', 'Book balance', 'money'), C_('bank', 'Statement balance', 'money'), C_('np', 'Not yet presented', 'money'), C_('nc', 'Not yet credited', 'money'), C_('nb', 'Not in the books', 'money'),
      C_('start', 'Left from before', 'money'), C_('diff', 'Difference', 'money'), C_('last', 'Last statement line', 'date'), C_('finished', 'Last finished', 'date')], rows: rows,
      note: 'As on ' + dtYmd_(f.asOn) + ': the statement balance should be the book balance plus cheques not yet presented, less money not yet credited, plus the statement lines not in the books and what is left from before the first statement; the difference is what does not fit. An account with no statement up to the date shows its book balance only.' };
  },
  /**
   * 15.10 Expense bills by vendor and ledger: each posted expense bill of the period, a row per ledger it charges, with taxable value,
   * GST, TDS, total (what is owed to the vendor: under reverse charge the GST is not), paid and due (from its open item now); a bill on
   * several ledgers shares its TDS, paid and due by the lines' values. Totals per vendor and per ledger.
   */
  expense_bills: function (f) {
    var bills = {}, lines = {}, rows = [];
    Store.find('fin.voucher', function (v) { return v.kind === 'expense_bill' && v.status === 'posted' && f.inP(v.vendor_bill_date || v.voucher_date) && (!f.vendor || v.party_id === f.vendor); }).forEach(function (v) { bills[v.id] = v; });
    Store.find('fin.voucher_line', function (l) { return !!bills[l.voucher_id] && !l.deleted_at; }).forEach(function (l) { (lines[l.voucher_id] = lines[l.voucher_id] || []).push(l); });
    // each bill's payable open item, read once: the open item made on a line of the bill's own journal (journal_line_id)
    var je = {}, oiOf = {}; Object.keys(bills).forEach(function (id) { if (bills[id].journal_entry_id) je[bills[id].journal_entry_id] = id; });
    var lineBill = {}; Store.find('fin.journal_line', function (l) { return !!je[l.journal_entry_id]; }).forEach(function (l) { lineBill[l.id] = je[l.journal_entry_id]; });
    Store.find('fin.open_item', function (x) { return x.side === 'payable' && x.kind === 'bill' && !!lineBill[x.journal_line_id]; }).forEach(function (x) { oiOf[lineBill[x.journal_line_id]] = x; });
    Object.keys(bills).forEach(function (id) {
      var v = bills[id], rcm = dtBool_(v.reverse_charge), tds = dtNum_(v.tds_amount), owed = Ledger.r2(dtNum_(v.taxable_value) + (rcm ? 0 : dtNum_(v.tax_total)) - tds);
      var oi = oiOf[id] || null;
      var due = oi ? Ledger.r2(Math.max(0, dtNum_(oi.balance))) : 0, paid = Ledger.r2(owed - due), ls = lines[id] || [];
      var parts = ls.map(function (l) { var g = Ledger.r2(dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.igst)); return { l: l, taxable: dtNum_(l.debit), gst: g, w: Ledger.r2(dtNum_(l.debit) + g) }; });
      var all = parts.reduce(function (s, x) { return s + x.w; }, 0), left = { tds: tds, paid: paid, due: due };
      parts.forEach(function (x, i) {
        var share = {}; Object.keys(left).forEach(function (k) { var whole = k === 'tds' ? tds : k === 'paid' ? paid : due; share[k] = i === parts.length - 1 ? left[k] : Ledger.r2(all ? whole * x.w / all : 0); left[k] = Ledger.r2(left[k] - share[k]); });
        if (f.ledger && x.l.ledger_id !== f.ledger) return;
        var led = Store.get('mdm.ledger', x.l.ledger_id) || {};
        rows.push({ date: v.vendor_bill_date || v.voucher_date, bill: (v.vendor_bill_no || '') + ' (' + v.voucher_no + ')' + (rcm ? ' (reverse charge)' : ''), vendor: dtParty_(v.party_id).name || '', ledger: led.code + ' ' + led.name,
          taxable: x.taxable, gst: x.gst, tds: share.tds, total: Ledger.r2(x.taxable + (rcm ? 0 : x.gst) - share.tds), paid: share.paid, due: share.due });
      });
    });
    rows.sort(function (a, b) { return a.vendor.localeCompare(b.vendor) || dtDay_(a.date) - dtDay_(b.date) || a.bill.localeCompare(b.bill); });
    var uniq = function (k) { var o = []; rows.forEach(function (x) { if (o.indexOf(x[k]) < 0) o.push(x[k]); }); return o.sort(); };
    return { columns: [C_('date', 'Date', 'date'), C_('bill', 'Bill'), C_('vendor', 'Vendor'), C_('ledger', 'Ledger'), C_('taxable', 'Taxable value', 'money'), C_('gst', 'GST', 'money'), C_('tds', 'TDS', 'money'),
      C_('total', 'Total', 'money'), C_('paid', 'Paid', 'money'), C_('due', 'Due', 'money')], rows: rows, groupBy: 'vendor', groupOrder: uniq('vendor'), groupRaw: true, moreGroups: [{ by: 'ledger', order: uniq('ledger') }],
      note: 'Total is what is owed to the vendor: taxable value and GST less TDS (under reverse charge the GST is paid by us to the government, not to the vendor). Paid and due are as the bill stands today; a bill on several ledgers shares its TDS, paid and due by the value of each line.' };
  }
};
/** Task 7: what the day book calls the document behind a journal, by its table. */
var REG_SOURCE_ = { 'fin.voucher': 'Voucher', 'sales.invoice': 'Bill', 'sales.credit_note': 'Credit note', 'fin.receipt': 'Receipt', 'fin.payment': 'Payment', 'fin.refund_voucher': 'Refund voucher', 'fin.vendor_refund': 'Vendor refund',
  'fin.asset_txn': 'Asset entry', 'fin.depreciation_run': 'Depreciation', 'fin.borrowing_txn': 'Loan entry', 'fin.investment_txn': 'Investment entry', 'fin.itc_reversal': 'Rule 37', 'fin.gst_return': 'GST set-off', 'fin.tds_challan': 'TDS challan' };
