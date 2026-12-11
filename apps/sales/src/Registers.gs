/**
 * Drop 5.2 — registers, each a filtered table that can be printed or exported. Sales app: the audit trail (10.13), the sales and
 * receivables registers (11.01–11.05), checks done (12.01) and related-party transactions (12.02); the purchase registers (10.xx)
 * and the stock reports (13.xx) are in the Purchase & Stores app.
 * Filters: from, to (dates), vendor (party id: here the customer), status. Columns carry a kind (text, date, money, num, pct) for display.
 */
var REGISTER_ACTIONS = {
  'registers.list': { fn: function (p, u) { return apiRegisters_(p, u); }, any: ['wf.audit_log.view', 'sales.credit_note.view', 'fin.receipt.view', 'fin.refund_voucher.view', 'sales.return_disposition.view', 'wf.check_record.view', 'mdm.group_entity.edit'] },
  'registers.run': { fn: function (p, u) { return apiRegisterRun_(p, u); }, any: ['wf.audit_log.view', 'sales.credit_note.view', 'fin.receipt.view', 'fin.refund_voucher.view', 'sales.return_disposition.view', 'wf.check_record.view', 'mdm.group_entity.edit'] },
  'registers.pdf': { fn: function (p, u) { return apiRegisterPdf_(p, u); }, any: ['wf.audit_log.view', 'sales.credit_note.view', 'fin.receipt.view', 'fin.refund_voucher.view', 'sales.return_disposition.view', 'wf.check_record.view', 'mdm.group_entity.edit'] }
};
var REGISTERS_ = [
  ['10.13', 'audit', 'Audit trail', 'Everything changed in the period'],
  ['11.01', 'credit_notes', 'Credit note register', 'Credit notes and sales returns with the GST reduced, for GSTR-1', 'sales.credit_note.view'],
  ['11.02', 'bounced', 'Cheques returned', 'Returned cheques with the reason and the demand-notice date', 'fin.receipt.view'],
  ['11.03', 'advances', 'Advances and GST on advances', 'Advances received, GST paid on them and what is still to be set against bills', 'fin.receipt.view'],
  ['11.04', 'refunds', 'Refund vouchers', 'Advances and receipts paid back, with the GST taken back (rule 51)', 'fin.refund_voucher.view'],
  ['11.05', 'dispositions', 'Returned goods decisions', 'What happened to goods returned by customers: restocked, reworked, sold as seconds or scrapped', 'sales.return_disposition.view'],
  ['12.01', 'checks', 'Checks done', 'Every checklist filled: event, document, who, when and the result', 'wf.check_record.view'],
  ['12.02', 'related', 'Related-party transactions', 'Sales, purchases and payments with group companies and sister concerns (AS 18 / Ind AS 24, Companies Act s.188)', 'mdm.group_entity.edit']
];

function apiRegisters_(p, user) {
  var parties = Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; })
    .map(function (c) { return { id: c.party_id, name: dtParty_(c.party_id).name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var regs = REGISTERS_.filter(function (r) { return dtRegAllowed_(r, user); });
  return { registers: regs.map(function (r) { return { no: r[0], id: r[1], title: r[2], about: r[3], filters: r[5] || null }; }),
    items: [], places: [], categories: [], people: [],
    vendors: parties, departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }) };
}

function dtRegAllowed_(r, user) {
  return r[4] ? user.can(r[4]) : r[1] === 'audit' ? user.can('wf.audit_log.view') : false;
}
function apiRegisterRun_(p, user) {
  var def = REGISTERS_.filter(function (r) { return r[1] === p.id; })[0]; if (!def) throw new DtError('not_found', 'Not found');
  if (!dtRegAllowed_(def, user)) throw new DtError('no_access', 'msg.no_access');
  var today = dtDay_(), from = p.from ? dtDay_(p.from) : new Date(today.getFullYear(), today.getMonth(), 1), to = p.to ? dtDay_(p.to) : today;
  var f = { user: user, from: from, to: to, vendor: p.vendor || '', dept: p.dept || '', status: p.status || '', item: p.item || '', loc: p.loc || '', cat: p.cat || '', days: p.days || '', kind: p.kind || '', person: p.person || '', vehicle: p.vehicle || '', asset: p.asset || '', inP: function (d) { if (!d) return false; var x = dtDay_(d); return x >= from && x <= to; } };
  var fn = REGISTER_FN_[def[1]];
  var r = fn(f, user);
  r.filters = def[5] || null;
  r.no = def[0]; r.title = def[2]; r.about = def[3]; r.from = from; r.to = to; r.count = r.rows.length;
  (r.columns || []).forEach(function (c) { if (c.kind === 'money') c.total = Ledger.r2(r.rows.reduce(function (s, x) { return s + (Number(x[c.k]) || 0); }, 0)); });
  return r;
}/**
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
    item: ['Item', function (id) { return (Store.get('mdm.item', id) || {}).name; }],
    cat: ['Category', function (id) { return (Store.get('mdm.item_category', id) || {}).name; }],
    status: ['Status', sentence], days: ['Days', function (x) { return x; }],
    kind: ['Kind', sentence] };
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
  },
  credit_notes: function (f) {
    var rows = Store.find('sales.credit_note', function (c) { return f.inP(c.credit_date) && (!f.vendor || c.customer_party_id === f.vendor) && (!f.status || c.status === f.status); }).map(function (c) {
      var inv = Store.get('sales.invoice', c.invoice_id) || {}, pt = dtParty_(c.customer_party_id);
      return { no: c.credit_no, date: c.credit_date, customer: pt.name, gstin: inv.billing_gstin || '', bill: inv.invoice_no, billDate: inv.invoice_date, kind: c.reason_kind, pos: c.place_of_supply, gstOn: dtBool_(c.reduce_gst) ? 'Yes' : 'No',
        taxable: dtNum_(c.taxable_value), tax: dtNum_(c.tax_total), total: dtNum_(c.total_value), status: c.status };
    });
    return { columns: [C_('no', 'Credit note'), C_('date', 'Date', 'date'), C_('customer', 'Customer'), C_('gstin', 'GSTIN'), C_('bill', 'Bill'), C_('billDate', 'Bill date', 'date'), C_('kind', 'Reason', 'status'), C_('pos', 'Place of supply'),
      C_('gstOn', 'GST reduced'), C_('taxable', 'Value', 'money'), C_('tax', 'GST', 'money'), C_('total', 'Total', 'money'), C_('status', 'Status', 'status')], rows: rows };
  },
  bounced: function (f) {
    var rows = Store.find('fin.receipt', function (r) { return r.status === 'bounced' && f.inP(r.bounced_on) && (!f.vendor || r.party_id === f.vendor); }).map(function (r) {
      return { no: r.receipt_no, customer: dtParty_(r.party_id).name, cheque: r.instrument_no, date: r.instrument_date || r.receipt_date, on: r.bounced_on, reason: r.bounce_reason, amount: dtNum_(r.amount), charges: dtNum_(r.bounce_charges), notice: r.notice_due };
    });
    return { columns: [C_('no', 'Receipt'), C_('customer', 'Customer'), C_('cheque', 'Cheque'), C_('date', 'Cheque date', 'date'), C_('on', 'Returned on', 'date'), C_('reason', 'Reason'), C_('amount', 'Amount', 'money'), C_('charges', 'Charges', 'money'), C_('notice', 'Notice by', 'date')], rows: rows };
  },
  advances: function (f) {
    var rows = Store.find('fin.receipt', function (r) { return dtBool_(r.is_advance) && f.inP(r.receipt_date) && (!f.vendor || r.party_id === f.vendor); }).map(function (r) {
      var oi = Store.find('fin.open_item', function (x) { return x.side === 'receivable' && x.document_no === r.receipt_no; })[0] || {};
      return { no: r.receipt_no, date: r.receipt_date, customer: dtParty_(r.party_id).name, amount: dtNum_(r.amount), taxable: dtNum_(r.advance_taxable), tax: dtNum_(r.advance_tax), taxLeft: dtNum_(r.advance_tax_left), left: -dtNum_(oi.balance), status: r.status };
    });
    return { columns: [C_('no', 'Receipt'), C_('date', 'Date', 'date'), C_('customer', 'Customer'), C_('amount', 'Advance', 'money'), C_('taxable', 'Value', 'money'), C_('tax', 'GST paid', 'money'), C_('taxLeft', 'GST still on advance', 'money'), C_('left', 'Advance not yet used', 'money'), C_('status', 'Status', 'status')], rows: rows };
  },
  refunds: function (f) {
    var rows = Store.find('fin.refund_voucher', function (x) { return f.inP(x.refund_date) && (!f.vendor || x.party_id === f.vendor); }).map(function (x) {
      return { no: x.refund_no, date: x.refund_date, party: dtParty_(x.party_id).name, receipt: (Store.get('fin.receipt', x.receipt_id) || {}).receipt_no, amount: dtNum_(x.amount), taxable: dtNum_(x.refund_taxable), tax: dtNum_(x.refund_tax), reason: x.reason, status: x.status };
    });
    return { columns: [C_('no', 'Voucher'), C_('date', 'Date', 'date'), C_('party', 'Customer'), C_('receipt', 'Receipt'), C_('amount', 'Paid back', 'money'), C_('taxable', 'Value', 'money'), C_('tax', 'GST taken back', 'money'), C_('reason', 'Why'), C_('status', 'Status', 'status')], rows: rows };
  },
  dispositions: function (f) {
    var items = dtItemsById_(), names = dtNames_();
    var rows = Store.find('sales.return_disposition', function (x) { return f.inP(x.decided_at) && (!f.status || x.status === f.status); }).map(function (x) {
      var c = Store.get('sales.credit_note', x.credit_note_id) || {};
      return { date: x.decided_at, credit: c.credit_no, customer: dtParty_(c.customer_party_id).name, item: (items[x.item_id] || {}).name, action: x.action.replace(/_/g, ' '), qty: dtNum_(x.qty), value: dtNum_(x.value), loss: dtNum_(x.loss_value),
        by: names[x.decided_by], status: x.status };
    });
    return { columns: [C_('date', 'Decided', 'date'), C_('credit', 'Credit note'), C_('customer', 'Customer'), C_('item', 'Item'), C_('action', 'Decision'), C_('qty', 'Quantity', 'num'), C_('value', 'Value', 'money'), C_('loss', 'Written off', 'money'),
      C_('by', 'By'), C_('status', 'Status', 'status')], rows: rows };
  },
  checks: function (f) {
    var names = dtNames_();
    var rows = Store.find('wf.check_record', function (x) { return f.inP(x.done_at) && (!f.vendor || x.party_id === f.vendor) && (!f.status || x.result === f.status); }).map(function (x) {
      var cl = Store.get('mdm.item_checklist', x.item_checklist_id) || {};
      return { date: x.done_at, event: x.kind.replace(/_/g, ' '), checklist: (cl.name || '') + ' v' + dtNum_(cl.version_no), ref: x.ref_no, party: x.party_id ? dtParty_(x.party_id).name : '', item: x.item_id ? (Store.get('mdm.item', x.item_id) || {}).name : '', by: names[x.done_by], status: x.result };
    });
    return { columns: [C_('date', 'Done', 'date'), C_('event', 'Event'), C_('checklist', 'Checklist'), C_('ref', 'Document'), C_('party', 'Party'), C_('item', 'Item'), C_('by', 'By'), C_('status', 'Result', 'status')], rows: rows };
  },
  related: function (f, user) {
    var rel = dtRelatedParties_(user.companyId), rows = [];
    var add = function (date, kind, no, pid, amount) { if (rel[pid] && f.inP(date) && (!f.vendor || pid === f.vendor)) rows.push({ date: date, entity: rel[pid].name, relation: rel[pid].relation.replace(/_/g, ' '), kind: kind, no: no, amount: amount }); };
    Store.find('sales.invoice', function (x) { return x.status === 'issued'; }).forEach(function (x) { add(x.invoice_date, 'Sale', x.invoice_no, (Store.get('mdm.customer', x.customer_party_id) || {}).party_id || x.customer_party_id, dtNum_(x.total_value)); });
    Store.find('fin.receipt', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.receipt_date, 'Money received', x.receipt_no, x.party_id, dtNum_(x.amount)); });
    Store.find('fin.payment', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.payment_date, 'Money paid', x.payment_no, x.party_id, dtNum_(x.amount)); });
    rows.sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
    return { columns: [C_('date', 'Date', 'date'), C_('entity', 'Group entity'), C_('relation', 'Relation'), C_('kind', 'Transaction'), C_('no', 'Number'), C_('amount', 'Amount', 'money')], rows: rows };
  }
};
