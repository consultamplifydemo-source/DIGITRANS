/**
 * Drop 5.2 — registers, each a filtered table that can be printed or exported.
 * finance: only the registers of this app's records (the edit log, TDS on expense bills, credit notes, cheques returned, advances,
 * refund vouchers, related parties); the purchase, stock and checklist registers belong to the other apps.
 * Filters: from, to (dates), vendor (party id), status. Columns carry a kind (text, date, money, num, pct) for display.
 */
var REG_RIGHTS_ = ['wf.audit_log.view', 'fin.tds_challan.view', 'sales.credit_note.view', 'fin.receipt.view', 'fin.refund_voucher.view', 'mdm.group_entity.edit'];
var REGISTER_ACTIONS = {
  'registers.list': { fn: function (p, u) { return apiRegisters_(p, u); }, any: REG_RIGHTS_ },
  'registers.run': { fn: function (p, u) { return apiRegisterRun_(p, u); }, any: REG_RIGHTS_ },
  'registers.pdf': { fn: function (p, u) { return apiRegisterPdf_(p, u); }, any: REG_RIGHTS_ }
};
var REGISTERS_ = [
  ['10.13', 'audit', 'Audit trail', 'Everything changed in the period'],
  ['10.24', 'tds', 'TDS deducted', 'TDS on expense bills by section and vendor, with PAN, for the monthly deposit and the quarterly return', 'fin.tds_challan.view'],
  ['11.01', 'credit_notes', 'Credit note register', 'Credit notes with the GST reduced, for GSTR-1', 'sales.credit_note.view'],
  ['11.02', 'bounced', 'Cheques returned', 'Returned cheques with the reason and the demand-notice date', 'fin.receipt.view'],
  ['11.03', 'advances', 'Advances and GST on advances', 'Advances received, GST paid on them and what is still to be set against bills', 'fin.receipt.view'],
  ['11.04', 'refunds', 'Refund vouchers', 'Advances and receipts paid back, with the GST taken back (rule 51)', 'fin.refund_voucher.view'],
  ['12.02', 'related', 'Related-party transactions', 'Bills, expense bills and money with group companies and sister concerns (AS 18 / Ind AS 24, Companies Act s.188)', 'mdm.group_entity.edit']
];

function apiRegisters_(p, user) {
  var seen = {}, vendors = Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; }).concat(Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; }))
    .filter(function (v) { if (seen[v.party_id]) return false; seen[v.party_id] = true; return true; }).map(function (v) { return { id: v.party_id, name: dtParty_(v.party_id).name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var regs = REGISTERS_.filter(function (r) { return dtRegAllowed_(r, user); });
  return { registers: regs.map(function (r) { return { no: r[0], id: r[1], title: r[2], about: r[3], filters: r[5] || null }; }),
    items: [], places: [], categories: [], people: [],
    vendors: vendors, departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }) };
}
function dtRegAllowed_(r, user) { return r[4] ? user.can(r[4]) : user.can('wf.audit_log.view'); }
function apiRegisterRun_(p, user) {
  var def = REGISTERS_.filter(function (r) { return r[1] === p.id; })[0]; if (!def) throw new DtError('not_found', 'Not found');
  if (!dtRegAllowed_(def, user)) throw new DtError('no_access', 'msg.no_access');
  var today = dtDay_(), from = p.from ? dtDay_(p.from) : new Date(today.getFullYear(), today.getMonth(), 1), to = p.to ? dtDay_(p.to) : today;
  var f = { user: user, from: from, to: to, vendor: p.vendor || '', dept: p.dept || '', status: p.status || '', inP: function (d) { if (!d) return false; var x = dtDay_(d); return x >= from && x <= to; } };
  var fn = REGISTER_FN_[def[1]];
  var r = fn(f, user);
  r.filters = def[5] || null;
  r.no = def[0]; r.title = def[2]; r.about = def[3]; r.from = from; r.to = to; r.count = r.rows.length;
  (r.columns || []).forEach(function (c) { if (c.kind === 'money') c.total = Ledger.r2(r.rows.reduce(function (s, x) { return s + (Number(x[c.k]) || 0); }, 0)); });
  return r;
}
/**
 * Drop 22 (task 8): a register as a PDF, asked for only when the person taps PDF. The same filters and the same checks as registers.run
 * (the right), made on the document letterhead. Money columns are added up as on the screen.
 */
var REG_PDF_MAX_ = 2000;   // rows a register PDF holds; Excel on the page has them all
function apiRegisterPdf_(p, user) {
  var r = apiRegisterRun_(p, user), cs = r.columns || [], sentence = function (v) { v = String(v).replace(/_/g, ' '); return v.charAt(0).toUpperCase() + v.slice(1); };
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
    status: ['Status', sentence] };
  Object.keys(nameOf).forEach(function (k) { if (p[k]) filt.push([nameOf[k][0], nameOf[k][1](p[k]) || '']); });
  var shown = r.rows.slice(0, REG_PDF_MAX_), cut = r.rows.length > shown.length;
  var m = { kind: 'register', title: r.title, no: r.no, date: new Date(), seller: dtPdfCo_(user.companyId, ''), sign: false, footer: '',
    to: { label: 'Period', name: dtPdfDate_(r.from) + ' to ' + dtPdfDate_(r.to), address: r.about + (r.note ? ' - ' + r.note : '') },
    meta: [['Rows', r.count]].concat(filt),
    cols: cs.map(function (c) { return [c.label, c.kind === 'money' || c.kind === 'num' || c.kind === 'pct' ? 'r' : 'l']; }),
    rows: shown.map(function (x) { return cs.map(function (c) { return cell(c, x); }); }),
    notes: cut ? [['Note', 'First ' + shown.length + ' rows of ' + r.rows.length + '; use Excel for all. The totals cover all rows.']] : [],
    totals: cs.filter(function (c) { return c.total != null; }).map(function (c) { return [c.label, c.total]; }) };
  m.file = (r.no + ' ' + r.title).replace(/[\/\:*?"<>|]+/g, '-') + '.pdf';
  var b = dtPdfBlob_(m);
  return { name: m.file, dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(b.getBytes()) };
}

function C_(k, label, kind) { return { k: k, label: label, kind: kind || 'text' }; }
var REGISTER_FN_ = {
  audit: function (f) {
    var names = dtNames_();
    var rows = Store.find('wf.audit_log', function (a) { return f.inP(a.logged_at); }).sort(function (a, b) { return dtNum_(b.seq) - dtNum_(a.seq); }).slice(0, 2000).map(function (a) {
      return { seq: dtNum_(a.seq), at: a.logged_at, by: names[a.user_id] || a.job_name || 'System', table: a.schema_table, action: a.action, reason: a.reason || '' };
    });
    return { columns: [C_('seq', '#', 'num'), C_('at', 'When', 'datetime'), C_('by', 'Who'), C_('table', 'Record'), C_('action', 'What', 'status'), C_('reason', 'Detail')], rows: rows };
  },  tds: function (f) {
    var rows = [];
    var src = Store.find('fin.voucher', function (b) { return b.kind === 'expense_bill' && b.status === 'posted' && dtNum_(b.tds_amount) > 0 && f.inP(b.vendor_bill_date) && (!f.vendor || b.party_id === f.vendor); })
      .map(function (b) { var bs = dtNum_(b.tds_base) || dtNum_(b.taxable_value); return { party: b.party_id, doc: b.vendor_bill_no + ' (' + b.voucher_no + ')', date: b.vendor_bill_date, tc: b.tds_tax_code_id, value: dtNum_(b.taxable_value), base: bs, rate: bs ? Math.round(dtNum_(b.tds_amount) / bs * 10000) / 100 : 0, amount: dtNum_(b.tds_amount) }; });
    src.forEach(function (x) {
      var pt = dtParty_(x.party), tc = dtTaxCode_(x.tc), d = new Date(x.date);
      rows.push({ section: dtTdsSectionOn_(tc, x.date), was: tc.old_section && dtTdsSectionOn_(tc, x.date) !== tc.old_section ? tc.old_section : '', vendor: pt.name, pan: pt.pan_last4 ? 'XXXXXX' + pt.pan_last4 : 'No PAN', doc: x.doc, date: x.date, month: Utilities.formatDate(d, 'Asia/Kolkata', 'MMM yyyy'),
        deposit: Utilities.formatDate(new Date(d.getFullYear(), d.getMonth() + 1, d.getMonth() === 2 ? 30 : 7), 'Asia/Kolkata', 'dd-MM-yyyy'), value: x.value, base: x.base, rate: x.rate, amount: x.amount });
    });
    rows.sort(function (a, b) { return String(a.section).localeCompare(String(b.section)) || new Date(a.date) - new Date(b.date); });
    return { columns: [C_('section', 'Section'), C_('was', 'Was'), C_('vendor', 'Vendor'), C_('pan', 'PAN'), C_('doc', 'Bill'), C_('date', 'Date', 'date'), C_('month', 'Month'), C_('deposit', 'Deposit by'), C_('value', 'Bill value', 'money'), C_('base', 'Taxed on', 'money'), C_('rate', 'Rate %', 'num'), C_('amount', 'TDS', 'money')], rows: rows,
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
    var add = function (date, kind, no, pid, amount) { if (rel[pid] && f.inP(date) && (!f.vendor || pid === f.vendor)) rows.push({ date: date, entity: rel[pid].name, relation: rel[pid].relation.replace(/_/g, ' '), kind: kind, no: no, amount: amount }); };
    Store.find('sales.invoice', function (x) { return x.status === 'issued'; }).forEach(function (x) { add(x.invoice_date, 'Sale', x.invoice_no, (Store.get('mdm.customer', x.customer_party_id) || {}).party_id || x.customer_party_id, dtNum_(x.total_value)); });
    Store.find('fin.voucher', function (x) { return x.kind === 'expense_bill' && x.status === 'posted'; }).forEach(function (x) { add(x.vendor_bill_date || x.voucher_date, 'Purchase', x.vendor_bill_no || x.voucher_no, x.party_id, dtNum_(x.total_value)); });
    Store.find('fin.receipt', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.receipt_date, 'Money received', x.receipt_no, x.party_id, dtNum_(x.amount)); });
    Store.find('fin.payment', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.payment_date, 'Money paid', x.payment_no, x.party_id, dtNum_(x.amount)); });
    rows.sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
    return { columns: [C_('date', 'Date', 'date'), C_('entity', 'Group entity'), C_('relation', 'Relation'), C_('kind', 'Transaction'), C_('no', 'Number'), C_('amount', 'Amount', 'money')], rows: rows };
  }
};
