/**
 * Drop 5.2 — registers, each a filtered table that can be printed or exported. Sales app: the tile is Reports (Task 7), in three
 * groups: Sales (14.01–14.05 and 14.11 Output GST by bill), Customers and money (11.01–11.05) and Checks (12.01, 12.02 related
 * parties on the sales side, 10.13 the audit trail); the purchase registers (10.xx) and the stock reports (13.xx) are in the
 * Purchase & Stores app.
 * Filters: from, to (dates), vendor (party id: here the customer), status. Columns carry a kind (text, date, money, num, pct) for display.
 */
/** Task 7: the rights of the registers listed; a person with any of them opens Reports (each register still checks its own). */
var REG_RIGHTS_ = ['sales.invoice.view', 'sales.sales_order.view', 'fin.receipt.view', 'wf.audit_log.view', 'sales.credit_note.view', 'fin.refund_voucher.view', 'sales.return_disposition.view', 'wf.check_record.view', 'mdm.group_entity.edit'];
var REGISTER_ACTIONS = {
  'registers.list': { fn: function (p, u) { return apiRegisters_(p, u); }, any: REG_RIGHTS_ },
  'registers.run': { fn: function (p, u) { return apiRegisterRun_(p, u); }, any: REG_RIGHTS_ },
  'registers.pdf': { fn: function (p, u) { return apiRegisterPdf_(p, u); }, any: REG_RIGHTS_ }
};
var REGISTERS_ = [
  ['10.13', 'audit', 'Audit trail', 'Everything changed in the period'],
  ['11.01', 'credit_notes', 'Credit note register', 'Credit notes and sales returns with the GST reduced, for GSTR-1', 'sales.credit_note.view'],
  ['11.02', 'bounced', 'Cheques returned', 'Returned cheques with the reason and the demand-notice date', 'fin.receipt.view'],
  ['11.03', 'advances', 'Advances and GST on advances', 'Advances received, GST paid on them and what is still to be set against bills', 'fin.receipt.view'],
  ['11.04', 'refunds', 'Refund vouchers', 'Advances and receipts paid back, with the GST taken back (rule 51)', 'fin.refund_voucher.view'],
  ['11.05', 'dispositions', 'Returned goods decisions', 'What happened to goods returned by customers: restocked, reworked, sold as seconds or scrapped', 'sales.return_disposition.view'],
  // Sales app (Task 7): the sales reports. The 6th element lists the filters the screen shows (customer is the party filter).
  ['14.01', 'orders', 'Order register', 'Customer orders with their value, status and how much has been delivered', 'sales.sales_order.view', ['from', 'to', 'customer', 'status']],
  ['14.02', 'sales', 'Sales register', 'Bills with their taxable value, tax, round off, total and what is still due', 'sales.invoice.view', ['from', 'to', 'customer']],
  ['14.03', 'receipts', 'Receipts', 'Money received from customers: how, the reference, TDS kept back and the bills it was set against', 'fin.receipt.view', ['from', 'to', 'customer', 'way']],
  ['14.04', 'by_customer', 'Sales by customer', 'Billed less credit notes before tax, per customer, with the tax, the bills and the share of the total', 'sales.invoice.view', ['from', 'to']],
  ['14.05', 'by_item', 'Sales by item', 'Billed less credit notes before tax, per item, with the quantity, the tax, the bills and the share of the total', 'sales.invoice.view', ['from', 'to']],
  ['14.11', 'output_gst', 'Output GST by bill', 'Output GST on each posted bill and credit note (as minus), with the GSTR-1 table it goes in', 'sales.invoice.view', ['from', 'to', 'customer']],
  ['12.01', 'checks', 'Checks done', 'Every checklist filled: event, document, who, when and the result', 'wf.check_record.view'],
  ['12.02', 'related', 'Related-party transactions', 'Bills, credit notes and money received with group companies and sister concerns, the sales side (AS 18 / Ind AS 24, Companies Act s.188)', 'mdm.group_entity.edit']
];

function apiRegisters_(p, user) {
  var parties = Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; })
    .map(function (c) { return { id: c.party_id, name: dtParty_(c.party_id).name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var regs = REGISTERS_.filter(function (r) { return dtRegAllowed_(r, user); });
  return { registers: regs.map(function (r) { return { no: r[0], id: r[1], title: r[2], about: r[3], filters: r[5] || null, group: REG_GROUP_[r[0].slice(0, 2)], choices: REG_CHOICES_[r[1]] || null }; }),
    items: [], places: [], categories: [], people: [],
    vendors: parties, departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }) };
}

/** Sales app (Task 7): Reports lists the registers in three groups, by their number; the audit trail (10.13) sits with the checks. */
var REG_GROUP_ = { '14': 'sales', '11': 'money', '12': 'checks', '10': 'checks' };
/** The choices of a register's own filters: the order statuses (14.01) and the ways paid (14.03), as stored. */
var REG_CHOICES_ = { orders: { status: ['draft', 'awaiting_approval', 'credit_hold', 'confirmed', 'part_delivered', 'delivered', 'invoiced', 'closed', 'cancelled'] }, receipts: { way: ['cash', 'cheque', 'neft_rtgs', 'upi', 'card'] } };
function dtRegAllowed_(r, user) {
  return r[4] ? user.can(r[4]) : r[1] === 'audit' ? user.can('wf.audit_log.view') : false;
}
function apiRegisterRun_(p, user) {
  var def = REGISTERS_.filter(function (r) { return r[1] === p.id; })[0]; if (!def) throw new DtError('not_found', 'Not found');
  if (!dtRegAllowed_(def, user)) throw new DtError('no_access', 'msg.no_access');
  var today = dtDay_(), from = p.from ? dtDay_(p.from) : new Date(today.getFullYear(), today.getMonth(), 1), to = p.to ? dtDay_(p.to) : today;
  var f = { user: user, from: from, to: to, vendor: p.vendor || p.customer || '', way: p.way || '', dept: p.dept || '', status: p.status || '', item: p.item || '', loc: p.loc || '', cat: p.cat || '', days: p.days || '', kind: p.kind || '', person: p.person || '', vehicle: p.vehicle || '', asset: p.asset || '', inP: function (d) { if (!d) return false; var x = dtDay_(d); return x >= from && x <= to; } };
  var fn = REGISTER_FN_[def[1]];
  var r = fn(f, user);
  r.filters = def[5] || null;
  r.no = def[0]; r.title = def[2]; r.about = def[3]; r.from = from; r.to = to; r.count = r.rows.length;
  (r.columns || []).forEach(function (c) { if (c.kind === 'money') c.total = Ledger.r2(r.rows.reduce(function (s, x) { return s + (Number(x[c.k]) || 0); }, 0)); });
  // Task 7: a register with groupBy adds up its money columns per value of that column too (14.11: per GSTR-1 table), in the order given
  if (r.groupBy) r.subtotals = (r.groupOrder || []).map(function (key) {
    var rs = r.rows.filter(function (x) { return x[r.groupBy] === key; }), t = {};
    r.columns.forEach(function (c) { if (c.kind === 'money') t[c.k] = Ledger.r2(rs.reduce(function (s, x) { return s + (Number(x[c.k]) || 0); }, 0)); });
    return { key: key, count: rs.length, totals: t };
  }).filter(function (g) { return g.count; });
  return r;
}/**
 * Drop 22 (task 8): a register as a PDF, asked for only when the person taps PDF. The same filters and the same checks as registers.run
 * (the right), made on the document letterhead. Money columns are added up as on the screen.
 */
var REG_PDF_MAX_ = 2000;   // rows a register PDF holds; Excel on the page has them all
function apiRegisterPdf_(p, user) {
  var r = apiRegisterRun_(p, user), cs = r.columns || [], sentence = function (v) {
    if (/^app\./.test(v)) { var t = Store.find('cfg.ui_text', function (x) { return x.key === v; })[0]; if (t) return t.en; v = v.slice(4); }   // Task 7: an app caption in words
    v = String(v).replace(/_/g, ' '); return v.charAt(0).toUpperCase() + v.slice(1); };
  var cell = function (c, x) {
    var v = x[c.k]; if (v === null || v === undefined || v === '') return '';
    if (c.kind === 'money') return dtPdfN_(v);
    if (c.kind === 'date') return dtPdfDate_(v);
    if (c.kind === 'datetime') return dtPdfDate_(v) + ' ' + Utilities.formatDate(new Date(v), 'Asia/Kolkata', 'HH:mm');
    if (c.kind === 'status') return sentence(v);
    return v;
  };
  var filt = [], nameOf = {
    vendor: ['Customer', function (id) { return dtParty_(id).name; }], way: ['Way paid', sentence],
    dept: ['Department', function (c) { var d = Store.all('mdm.department').filter(function (x) { return x.code === c; })[0]; return d ? c + ' ' + d.name : c; }],
    item: ['Item', function (id) { return (Store.get('mdm.item', id) || {}).name; }],
    cat: ['Category', function (id) { return (Store.get('mdm.item_category', id) || {}).name; }],
    status: ['Status', sentence], days: ['Days', function (x) { return x; }],
    kind: ['Kind', sentence] };
  if (p.customer && !p.vendor) p.vendor = p.customer;
  Object.keys(nameOf).forEach(function (k) { if (p[k]) filt.push([nameOf[k][0], nameOf[k][1](p[k]) || '']); });
  var shown = r.rows.slice(0, REG_PDF_MAX_), cut = r.rows.length > shown.length;
  var m = { kind: 'register', title: r.title, no: r.no, date: new Date(), seller: dtPdfCo_(user.companyId, ''), sign: false, footer: '',
    to: { label: 'Period', name: dtPdfDate_(r.from) + ' to ' + dtPdfDate_(r.to), address: r.about + (r.note ? ' - ' + r.note : '') },
    meta: [['Rows', r.count]].concat(filt),
    cols: cs.map(function (c) { return [c.label, c.kind === 'money' || c.kind === 'num' || c.kind === 'pct' ? 'r' : 'l']; }),
    rows: shown.map(function (x) { return cs.map(function (c) { return cell(c, x); }); }).concat((r.subtotals || []).map(function (g) {   // Task 7: the totals per group (14.11: per GSTR-1 table)
      return cs.map(function (c, k) { return c.kind === 'money' ? dtPdfN_(g.totals[c.k]) : k === 0 ? 'Total ' + sentence(g.key) : ''; }); })),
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
    Store.find('sales.invoice', function (x) { return x.status === 'issued'; }).forEach(function (x) { add(x.invoice_date, 'Sale', x.invoice_no, (Store.get('mdm.customer', x.customer_party_id) || {}).party_id || x.customer_party_id, dtNum_(x.grand_total)); });   // Task 7: a bill's total is grand_total (sales.invoice has no total_value)
    Store.find('fin.receipt', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.receipt_date, 'Money received', x.receipt_no, x.party_id, dtNum_(x.amount)); });
    Store.find('sales.credit_note', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.credit_date, 'Credit note', x.credit_no, x.customer_party_id, -dtNum_(x.total_value)); });   // Task 7: the sales side (payments are the Purchase & Stores app's)
    rows.sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
    return { columns: [C_('date', 'Date', 'date'), C_('entity', 'Group entity'), C_('relation', 'Relation'), C_('kind', 'Transaction'), C_('no', 'Number'), C_('amount', 'Amount', 'money')], rows: rows };
  },
  // ---------------- Sales app (Task 7): the sales reports
  /** 14.01 Order register. The salesperson is whoever made the order (as commission counts it: Pos.gs). Delivered %: goods kept in stock
   *  by what was delivered, other lines (services, or stock not kept) by what was billed. */
  orders: function (f, user) {
    var names = dtNames_(), items = dtItemsById_(), lines = {}, stock = user.modules.X1 !== false;
    Store.find('sales.so_line', function (l) { return !l.deleted_at; }).forEach(function (l) { (lines[l.sales_order_id] = lines[l.sales_order_id] || []).push(l); });
    var rows = Store.find('sales.sales_order', function (o) { return f.inP(o.order_date) && (!f.vendor || o.customer_party_id === f.vendor) && (!f.status || o.status === f.status); }).map(function (o) {
      var q = 0, d = 0;
      (lines[o.id] || []).forEach(function (l) { var qty = dtNum_(l.qty), it = items[l.item_id] || {}; q += qty; d += Math.min(qty, stock && dtBool_(it.is_stocked) ? dtNum_(l.delivered_qty) : dtNum_(l.invoiced_qty)); });
      return { no: o.so_no, date: o.order_date, customer: dtParty_(o.customer_party_id).name, by: names[o.created_by] || '', value: dtNum_(o.taxable_value), tax: dtNum_(o.tax_total), total: dtNum_(o.total_value), status: o.status, delivered: q ? Math.round(d / q * 1000) / 10 : 0 };
    }).sort(function (a, b) { return dtDay_(a.date) - dtDay_(b.date) || String(a.no).localeCompare(String(b.no)); });
    return { columns: [C_('no', 'Order'), C_('date', 'Date', 'date'), C_('customer', 'Customer'), C_('by', 'Salesperson'), C_('value', 'Value before tax', 'money'), C_('tax', 'Tax', 'money'), C_('total', 'Total', 'money'), C_('status', 'Status', 'status'), C_('delivered', 'Delivered %', 'pct')], rows: rows };
  },
  /** 14.02 Sales register: issued bills; Due and Status from the bill's open item (open, part settled, settled). */
  sales: function (f) {
    var oi = {}; Store.find('fin.open_item', function (x) { return x.side === 'receivable' && x.kind === 'invoice'; }).forEach(function (x) { oi[x.document_no] = x; });
    var rows = Store.find('sales.invoice', function (i) { return i.status === 'issued' && f.inP(i.invoice_date) && (!f.vendor || i.customer_party_id === f.vendor); }).map(function (i) {
      var o = oi[i.invoice_no];
      return { no: i.invoice_no, date: i.invoice_date, customer: dtParty_(i.customer_party_id).name, taxable: dtNum_(i.taxable_value), tax: dtNum_(i.tax_total), round: dtNum_(i.round_off), total: dtNum_(i.grand_total), due: o ? Ledger.r2(Math.max(0, dtNum_(o.balance))) : 0, status: o ? o.status : 'open' };
    }).sort(function (a, b) { return dtDay_(a.date) - dtDay_(b.date) || String(a.no).localeCompare(String(b.no)); });
    return { columns: [C_('no', 'Bill'), C_('date', 'Date', 'date'), C_('customer', 'Customer'), C_('taxable', 'Taxable value', 'money'), C_('tax', 'Tax', 'money'), C_('round', 'Round off', 'money'), C_('total', 'Total', 'money'), C_('due', 'Due', 'money'), C_('status', 'Status', 'status')], rows: rows };
  },
  /** 14.03 Receipts: posted receipts; Amount is the money received, TDS kept back apart; Set against the bills its credit settled. */
  receipts: function (f) {
    var oiById = {}, recOi = {}, alloc = {};
    Store.find('fin.open_item', function (x) { return x.side === 'receivable'; }).forEach(function (x) { oiById[x.id] = x; if (x.kind === 'receipt') recOi[x.document_no] = x; });
    Store.find('fin.allocation', function (a) { return !a.deleted_at; }).forEach(function (a) { (alloc[a.from_open_item_id] = alloc[a.from_open_item_id] || []).push(a); });
    var rows = Store.find('fin.receipt', function (r) { return r.status === 'posted' && f.inP(r.receipt_date) && (!f.vendor || r.party_id === f.vendor) && (!f.way || r.mode === f.way); }).map(function (r) {
      var o = recOi[r.receipt_no], seen = {}, against = [];
      (o ? alloc[o.id] || [] : []).forEach(function (a) { var t = oiById[a.to_open_item_id]; if (t && !seen[t.document_no]) { seen[t.document_no] = true; against.push(t.document_no); } });
      return { no: r.receipt_no, date: r.receipt_date, customer: dtParty_(r.party_id).name, way: r.mode, ref: r.instrument_no || '', amount: dtNum_(r.amount), tds: dtNum_(r.tds_deducted), against: against.join(', ') };
    }).sort(function (a, b) { return dtDay_(a.date) - dtDay_(b.date) || String(a.no).localeCompare(String(b.no)); });
    return { columns: [C_('no', 'Receipt'), C_('date', 'Date', 'date'), C_('customer', 'Customer'), C_('way', 'Way paid', 'status'), C_('ref', 'Reference'), C_('amount', 'Amount', 'money'), C_('tds', 'TDS kept back', 'money'), C_('against', 'Set against')], rows: rows };
  },
  /** 14.04 Sales by customer: issued bills less posted credit notes in the period, before tax. */
  by_customer: function (f) {
    var by = {}, get = function (pid) { return by[pid] = by[pid] || { customer: dtParty_(pid).name, value: 0, tax: 0, bills: {} }; };
    Store.find('sales.invoice', function (i) { return i.status === 'issued' && f.inP(i.invoice_date); }).forEach(function (i) { var x = get(i.customer_party_id); x.value += dtNum_(i.taxable_value); x.tax += dtNum_(i.tax_total); x.bills[i.id] = true; });
    Store.find('sales.credit_note', function (c) { return c.status === 'posted' && f.inP(c.credit_date); }).forEach(function (c) { var x = get(c.customer_party_id); x.value -= dtNum_(c.taxable_value); x.tax -= dtNum_(c.tax_total); });
    return dtRegShare_(Object.keys(by).map(function (k) { var x = by[k]; return { customer: x.customer, value: Ledger.r2(x.value), tax: Ledger.r2(x.tax), bills: Object.keys(x.bills).length }; }),
      [C_('customer', 'Customer'), C_('value', 'Billed less credit notes', 'money'), C_('tax', 'Tax', 'money'), C_('bills', 'Bills', 'num'), C_('share', 'Share %', 'pct')]);
  },
  /** 14.05 Sales by item: bill lines less credit note lines; quantity in the stock unit, taken back only by goods returned or short
   *  supplied (a lower price takes no quantity back, as in GSTR-1's HSN summary). */
  by_item: function (f) {
    var items = dtItemsById_(), by = {}, get = function (id) { return by[id] = by[id] || { item: (items[id] || {}).name || '', value: 0, qty: 0, tax: 0, bills: {} }; }, tax = function (l) { return dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.igst) + dtNum_(l.cess); };
    var invs = {}; Store.find('sales.invoice', function (i) { return i.status === 'issued' && f.inP(i.invoice_date); }).forEach(function (i) { invs[i.id] = true; });
    Store.find('sales.invoice_line', function (l) { return invs[l.invoice_id] && !l.deleted_at; }).forEach(function (l) { var x = get(l.item_id); x.value += dtNum_(l.taxable_value); x.qty += dtNum_(l.qty) * dtLineF_(l); x.tax += tax(l); x.bills[l.invoice_id] = true; });
    var notes = {}; Store.find('sales.credit_note', function (c) { return c.status === 'posted' && f.inP(c.credit_date); }).forEach(function (c) { notes[c.id] = c; });
    Store.find('sales.credit_note_line', function (l) { return notes[l.credit_note_id] && !l.deleted_at && dtNum_(l.qty) > 0; }).forEach(function (l) {
      var x = get(l.item_id), c = notes[l.credit_note_id], il = Store.get('sales.invoice_line', l.invoice_line_id) || {};
      x.value -= dtNum_(l.taxable_value); x.tax -= tax(l);
      if (c.reason_kind === 'goods_return' || c.reason_kind === 'short_supply') x.qty -= dtNum_(l.qty) * dtLineF_(il);
    });
    return dtRegShare_(Object.keys(by).map(function (k) { var x = by[k]; return { item: x.item, value: Ledger.r2(x.value), qty: Math.round(x.qty * 1000) / 1000, tax: Ledger.r2(x.tax), bills: Object.keys(x.bills).length }; }),
      [C_('item', 'Item'), C_('value', 'Billed less credit notes', 'money'), C_('qty', 'Quantity', 'num'), C_('tax', 'Tax', 'money'), C_('bills', 'Bills', 'num'), C_('share', 'Share %', 'pct')]);
  },
  /**
   * 14.11 Output GST by bill. One row per issued bill and per posted credit note that reduces GST (as minus), with the output tax
   * on its lines. The GSTR-1 table follows the full system's GSTR-1 (dtGstR1_, GstReturns.gs, kindOf): an export or place of
   * supply 96 is 6A; a bill with the buyer's GSTIN 4A B2B; an inter-state bill to an unregistered buyer above gst.b2cl_limit 5 B2C
   * large; the rest 7 B2C. A credit note goes in 9B (cdnr, cdnur) unless its bill is in table 7, which it reduces there (b2cs),
   * and notes that do not reduce GST are left out, as GSTR-1 leaves them. TCS has a column while TCS is kept (or charged).
   */
  output_gst: function (f, user) {
    var st = {}, rows = [], lineBy = {}, cLines = {};
    Store.all('mdm.gst_state').forEach(function (x) { st[x.code] = x.name; });
    var limit = dtNum_(dtSetting_(user, 'gst.b2cl_limit', '100000')), co = Store.get('mdm.company', user.companyId) || {};
    var home = function (branchId) { var b = Store.get('mdm.branch', branchId) || Store.all('mdm.branch')[0] || {}; return String(b.state_code || co.state_code || ''); };
    var kindOf = function (i) { return i.invoice_type === 'export' || String(i.place_of_supply) === '96' ? 'exp' : i.billing_gstin ? 'b2b' : String(i.place_of_supply) !== home(i.branch_id) && dtNum_(i.grand_total) > limit ? 'b2cl' : 'b2cs'; };
    var TABLE = { b2b: 'app.gstr1_4a', b2cl: 'app.gstr1_5', exp: 'app.gstr1_6a', b2cs: 'app.gstr1_7' };
    var sum = function (ls, sign) { var g = { taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 }; ls.forEach(function (l) { Object.keys(g).forEach(function (k) { g[k] = Ledger.r2(g[k] + sign * dtNum_(l[k === 'taxable' ? 'taxable_value' : k])); }); }); return g; };
    var posOf = function (pos) { pos = String(pos || ''); return pos ? pos + ' ' + (st[pos] || '') : ''; };
    var add = function (date, doc, partyId, gstin, pos, table, g, tcs) { rows.push(Object.assign({ date: date, doc: doc, customer: dtParty_(partyId).name, gstin: gstin || '', pos: posOf(pos), table: table, tcs: Ledger.r2(tcs || 0) }, g)); };
    var invs = Store.find('sales.invoice', function (i) { return i.status === 'issued' && f.inP(i.invoice_date) && (!f.vendor || i.customer_party_id === f.vendor); }), invIds = {};
    invs.forEach(function (i) { invIds[i.id] = true; });
    Store.find('sales.invoice_line', function (l) { return invIds[l.invoice_id] && !l.deleted_at; }).forEach(function (l) { (lineBy[l.invoice_id] = lineBy[l.invoice_id] || []).push(l); });
    invs.forEach(function (i) {
      var k = kindOf(i), what = k === 'exp' ? (dtBool_(i.export_under_lut) ? ' (export under LUT)' : ' (export with IGST)') : '';
      add(i.invoice_date, 'Bill ' + i.invoice_no + what, i.customer_party_id, i.billing_gstin, i.place_of_supply, TABLE[k], sum(lineBy[i.id] || [], 1), dtNum_(i.tcs_amount));
    });
    var notes = Store.find('sales.credit_note', function (c) { return c.status === 'posted' && dtBool_(c.reduce_gst) && f.inP(c.credit_date) && (!f.vendor || c.customer_party_id === f.vendor); }), noteIds = {};
    notes.forEach(function (c) { noteIds[c.id] = true; });
    Store.find('sales.credit_note_line', function (l) { return noteIds[l.credit_note_id] && !l.deleted_at && dtNum_(l.qty) > 0; }).forEach(function (l) { (cLines[l.credit_note_id] = cLines[l.credit_note_id] || []).push(l); });
    notes.forEach(function (c) {
      var i = Store.get('sales.invoice', c.invoice_id) || {}, k = kindOf(i);
      add(c.credit_date, 'Credit note ' + c.credit_no + (i.invoice_no ? ' on bill ' + i.invoice_no : ''), c.customer_party_id, i.billing_gstin, c.place_of_supply || i.place_of_supply, k === 'b2cs' ? TABLE.b2cs : 'app.gstr1_9b', sum(cLines[c.id] || [], -1), 0);
    });
    rows.sort(function (a, b) { return dtDay_(a.date) - dtDay_(b.date) || String(a.doc).localeCompare(String(b.doc)); });
    var cols = [C_('date', 'Date', 'date'), C_('doc', 'Document'), C_('customer', 'Customer'), C_('gstin', 'Customer GSTIN'), C_('pos', 'Place of supply'), C_('table', 'GSTR-1 table', 'status'), C_('taxable', 'Taxable value', 'money'),
      C_('igst', 'IGST', 'money'), C_('cgst', 'CGST', 'money'), C_('sgst', 'SGST', 'money'), C_('cess', 'Cess', 'money')];
    if (dtSetting_(user, 'tcs.enabled', 'no') === 'yes' || rows.some(function (x) { return x.tcs; })) cols.push(C_('tcs', 'TCS', 'money'));
    else rows.forEach(function (x) { delete x.tcs; });
    return { columns: cols, rows: rows, groupBy: 'table', groupOrder: ['app.gstr1_4a', 'app.gstr1_5', 'app.gstr1_6a', 'app.gstr1_7', 'app.gstr1_9b'],
      note: 'GSTR-1: 4A B2B takes bills to registered customers; 5 B2C large, inter-state bills above ₹' + limit.toLocaleString('en-IN') + ' to unregistered customers; 6A exports, under LUT or with IGST; 7 the other bills to unregistered customers, less their credit notes; 9B credit notes on bills of 4A, 5 and 6A. Credit notes that do not reduce GST are left out. GST returns are filed from the Accounts app; check against the portal before filing.' };
  }
};
/** Task 7: the share of the total for 14.04 and 14.05, largest first. */
function dtRegShare_(rows, columns) {
  var total = rows.reduce(function (s, x) { return s + x.value; }, 0);
  rows.forEach(function (x) { x.share = total ? Math.round(x.value / total * 10000) / 100 : 0; });
  rows.sort(function (a, b) { return b.value - a.value; });
  return { columns: columns, rows: rows };
}
