/**
 * Drop 5.2 — registers, each a filtered table that can be printed or exported. Sales app: the tile is Reports (Task 7), in three
 * groups: Sales (14.01–14.11: orders, bills, receipts, by customer and item, dues by age, quotations, leads, deliveries pending, counter
 * sales and Output GST by bill), Customers and money (11.01–11.05) and Checks (12.01, 12.02 related
 * parties on the sales side, 10.13 the audit trail); the purchase registers (10.xx) and the stock reports (13.xx) are in the
 * Purchase & Stores app.
 * Filters: from, to (dates), vendor (party id: here the customer), status. Columns carry a kind (text, date, money, num, pct) for display.
 */
/** Task 7: the rights of the registers listed; a person with any of them opens Reports (each register still checks its own). */
var REG_RIGHTS_ = ['sales.invoice.view', 'sales.sales_order.view', 'fin.receipt.view', 'sales.quotation.view', 'sales.lead.view', 'sales.delivery.create', 'sales.pos_session.view', 'wf.audit_log.view', 'sales.credit_note.view', 'fin.refund_voucher.view', 'sales.return_disposition.view', 'wf.check_record.view', 'mdm.group_entity.edit'];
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
  // Task 8: the 5th element may be a list of rights, any of which opens the report (14.09)
  ['14.06', 'dues_age', 'Customer dues by age', 'What each customer still owes on a date, by how many days past due, with money not yet set against bills apart', 'fin.receipt.view', ['to', 'customer']],
  ['14.07', 'quotations', 'Quotations and conversion', 'Quotations with their value and status, whether each was ordered, and how many of each salesperson\'s were ordered', 'sales.quotation.view', ['from', 'to', 'person']],
  ['14.08', 'leads', 'Leads by stage and source', 'How many leads came in, won and their expected value, by stage and by how they came', 'sales.lead.view', ['from', 'to']],
  ['14.09', 'to_deliver', 'Deliveries pending', 'Confirmed order lines with goods still to send, and the days since the promised date', ['sales.delivery.create', 'sales.sales_order.view'], ['customer']],
  ['14.10', 'counter', 'Counter sales by day', 'Counter sales each day by way paid (cash, card, UPI, on credit), with the bills and the cash short or over at closing', 'sales.pos_session.view', ['from', 'to']],
  ['14.11', 'output_gst', 'Output GST by bill', 'Output GST on each posted bill and credit note (as minus), with the GSTR-1 table it goes in', 'sales.invoice.view', ['from', 'to', 'customer']],
  ['12.01', 'checks', 'Checks done', 'Every checklist filled: event, document, who, when and the result', 'wf.check_record.view'],
  ['12.02', 'related', 'Related-party transactions', 'Bills, credit notes and money received with group companies and sister concerns, the sales side (AS 18 / Ind AS 24, Companies Act s.188)', 'mdm.group_entity.edit']
];

function apiRegisters_(p, user) {
  var parties = Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; })
    .map(function (c) { return { id: c.party_id, name: dtParty_(c.party_id).name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var regs = REGISTERS_.filter(function (r) { return dtRegAllowed_(r, user); });
  // Task 8: the salespeople of 14.07, the makers of quotations (as the report counts them)
  var names = dtNames_(), who = {}; if (user.can('sales.quotation.view')) Store.find('sales.quotation', function (q) { return q.company_id === user.companyId && q.created_by; }).forEach(function (q) { who[q.created_by] = names[q.created_by] || ''; });
  return { registers: regs.map(function (r) { return { no: r[0], id: r[1], title: r[2], about: r[3], filters: r[5] || null, group: REG_GROUP_[r[0].slice(0, 2)], choices: REG_CHOICES_[r[1]] || null }; }),
    items: [], places: [], categories: [], people: Object.keys(who).map(function (id) { return { id: id, name: who[id] }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    vendors: parties, departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }) };
}

/** Sales app (Task 7): Reports lists the registers in three groups, by their number; the audit trail (10.13) sits with the checks. */
var REG_GROUP_ = { '14': 'sales', '11': 'money', '12': 'checks', '10': 'checks' };
/** The choices of a register's own filters: the order statuses (14.01) and the ways paid (14.03), as stored. */
var REG_CHOICES_ = { orders: { status: ['draft', 'awaiting_approval', 'credit_hold', 'confirmed', 'part_delivered', 'delivered', 'invoiced', 'closed', 'cancelled'] }, receipts: { way: ['cash', 'cheque', 'neft_rtgs', 'upi', 'card'] } };
function dtRegAllowed_(r, user) {
  if (Array.isArray(r[4])) return r[4].some(function (x) { return user.can(x); });   // Task 8: any of these rights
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
  // Task 8: a report with filters but no From date is as on a day (14.06, 14.09): the period is that day
  r.no = def[0]; r.title = def[2]; r.about = def[3]; r.from = def[5] && def[5].indexOf('from') < 0 ? to : from; r.to = to; r.count = r.rows.length;
  // money columns are added up, and number columns marked sum (Task 8: counts of leads and bills)
  var adds = function (c) { return c.kind === 'money' || c.sum; }, add = function (rs, c) { var n = rs.reduce(function (s, x) { return s + (Number(x[c.k]) || 0); }, 0); return c.kind === 'money' ? Ledger.r2(n) : Math.round(n * 1000) / 1000; };
  (r.columns || []).forEach(function (c) { if (adds(c)) c.total = add(r.rows, c); });
  // Task 7: a register with groupBy adds them up per value of that column too (14.11: per GSTR-1 table), in the order given. Task 8:
  // groupExtra(rows) gives more figures of a group (14.07: the conversion %), groupRaw shows the value itself as the group's name
  // (a salesperson), and noGrandTotal leaves out the total of all rows where the groups count the same rows twice (14.08)
  if (r.groupBy) r.subtotals = (r.groupOrder || []).map(function (key) {
    var rs = r.rows.filter(function (x) { return x[r.groupBy] === key; }), t = {};
    r.columns.forEach(function (c) { if (adds(c)) t[c.k] = add(rs, c); });
    if (r.groupExtra && rs.length) Object.assign(t, r.groupExtra(rs));
    var g = { key: key, count: rs.length, totals: t }; if (r.groupRaw) g.label = key;
    return g;
  }).filter(function (g) { return g.count; });
  if (r.noGrandTotal) (r.columns || []).forEach(function (c) { delete c.total; });
  delete r.groupExtra; delete r.groupRaw; delete r.noGrandTotal;
  return r;
}/**
 * Drop 22 (task 8): a register as a PDF, asked for only when the person taps PDF. The same filters and the same checks as registers.run
 * (the right), made on the document letterhead. Money columns are added up as on the screen.
 */
var REG_PDF_MAX_ = 2000;   // rows a register PDF holds; Excel on the page has them all
function apiRegisterPdf_(p, user) {
  var r = apiRegisterRun_(p, user), cs = r.columns || [], en = null;
  // Task 9: a code reads as the screen shows it (regOpt and opt in Index.html): app.<x> is the app's own caption, a column with pre
  // reads <pre>.<code> first, then opt.<code>; only a code with no caption falls back to the code in sentence case
  var caption = function (k) {
    if (!en) { en = {}; Store.all('cfg.ui_text').forEach(function (x) { if (x.key && x.en) en[x.key] = x.en; }); }
    return en[k];
  };
  var sentence = function (v, pre) {
    v = String(v);
    if (/^app\./.test(v)) { var a = caption(v); if (a) return a; v = v.slice(4); }
    else { var t = (pre && caption(pre + '.' + v)) || caption('opt.' + v); if (t) return t; }
    v = v.replace(/_/g, ' '); return v.charAt(0).toUpperCase() + v.slice(1); };
  var cell = function (c, x) {
    var v = x[c.k]; if (v === null || v === undefined || v === '') return '';
    if (c.kind === 'money') return dtPdfN_(v);
    if (c.kind === 'date') return dtPdfDate_(v);
    if (c.kind === 'datetime') return dtPdfDate_(v) + ' ' + Utilities.formatDate(new Date(v), 'Asia/Kolkata', 'HH:mm');
    if (c.kind === 'status' || c.kind === 'choice') return sentence(v, c.pre);
    return v;
  };
  var filt = [], nameOf = {
    vendor: ['Customer', function (id) { return dtParty_(id).name; }], way: ['Way paid', sentence],
    dept: ['Department', function (c) { var d = Store.all('mdm.department').filter(function (x) { return x.code === c; })[0]; return d ? c + ' ' + d.name : c; }],
    item: ['Item', function (id) { return (Store.get('mdm.item', id) || {}).name; }],
    cat: ['Category', function (id) { return (Store.get('mdm.item_category', id) || {}).name; }],
    status: ['Status', sentence], days: ['Days', function (x) { return x; }], person: ['Salesperson', function (id) { return dtNames_()[id] || ''; }],
    kind: ['Kind', sentence] };
  if (p.customer && !p.vendor) p.vendor = p.customer;
  Object.keys(nameOf).forEach(function (k) { if (p[k]) filt.push([nameOf[k][0], nameOf[k][1](p[k]) || '']); });
  var shown = r.rows.slice(0, REG_PDF_MAX_), cut = r.rows.length > shown.length;
  var m = { kind: 'register', title: r.title, no: r.no, date: new Date(), seller: dtPdfCo_(user.companyId, ''), sign: false, footer: '',
    to: { label: 'Period', name: dtPdfDate_(r.from) + ' to ' + dtPdfDate_(r.to), address: r.about + (r.note ? ' - ' + r.note : '') },
    meta: [['Rows', r.count]].concat(filt),
    cols: cs.map(function (c) { return [c.label, c.kind === 'money' || c.kind === 'num' || c.kind === 'pct' ? 'r' : 'l']; }),
    rows: shown.map(function (x) { return cs.map(function (c) { return cell(c, x); }); }).concat((r.subtotals || []).map(function (g) {   // Task 7: the totals per group (14.11: per GSTR-1 table)
      return cs.map(function (c, k) { var t = g.totals[c.k]; return t != null ? (c.kind === 'money' ? dtPdfN_(t) : String(t)) : k === 0 ? 'Total ' + (g.label || sentence(g.key)) : ''; }); })),
    notes: cut ? [['Note', 'First ' + shown.length + ' rows of ' + r.rows.length + '; use Excel for all. The totals cover all rows.']] : [],
    totals: cs.filter(function (c) { return c.total != null && c.kind === 'money'; }).map(function (c) { return [c.label, c.total]; }) };
  m.file = (r.no + ' ' + r.title).replace(/[\/\:*?"<>|]+/g, '-') + '.pdf';
  var b = dtPdfBlob_(m);
  return { name: m.file, dataUrl: 'data:application/pdf;base64,' + Utilities.base64Encode(b.getBytes()) };
}

function C_(k, label, kind, more) { return Object.assign({ k: k, label: label, kind: kind || 'text' }, more || {}); }   // Task 8: more: {sum: true} adds up a number column; {pre: 'status'} shows a code by status.<code> first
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
    // Task 8: the Sales app has no return to the supplier (Returns.gs offers it nowhere), so such a row is never shown
    var rows = Store.find('sales.return_disposition', function (x) { return x.action !== 'return_to_vendor' && f.inP(x.decided_at) && (!f.status || x.status === f.status); }).map(function (x) {
      var c = Store.get('sales.credit_note', x.credit_note_id) || {};
      return { date: x.decided_at, credit: c.credit_no, customer: dtParty_(c.customer_party_id).name, item: (items[x.item_id] || {}).name, action: x.action, qty: dtNum_(x.qty), value: dtNum_(x.value), loss: dtNum_(x.loss_value),
        by: names[x.decided_by], status: x.status };
    });
    return { columns: [C_('date', 'Decided', 'date'), C_('credit', 'Credit note'), C_('customer', 'Customer'), C_('item', 'Item'), C_('action', 'Decision', 'status'), C_('qty', 'Quantity', 'num'), C_('value', 'Value', 'money'), C_('loss', 'Written off', 'money'),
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
    // Task 8: cancelled orders and drafts (not yet made) are left out, rows and totals, unless the status filter picks them
    var rows = Store.find('sales.sales_order', function (o) { return f.inP(o.order_date) && (!f.vendor || o.customer_party_id === f.vendor) && (f.status ? o.status === f.status : ['cancelled', 'draft'].indexOf(o.status) < 0); }).map(function (o) {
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
  // ---------------- Sales app (Task 8)
  /** 14.06 Customer dues by age: the ageing of Statements and ageing (dtAgeing_, Books.gs) as on the day, one row a customer. Bills by
   *  days past due in the buckets of AGE_BUCKETS_; on a past day each balance is worked out from the allocations made up to it. */
  dues_age: function (f) {
    var a = dtAgeing_(f.to, f.vendor), B = { 'not_due': 'nd', '1-30': 'b30', '31-60': 'b60', '61-90': 'b90', '91-180': 'b180', '180+': 'bx' };
    var rows = a.rows.map(function (x) { var o = { customer: x.name, onAccount: x.onAccount, total: x.total, oldest: x.oldest || 0 }; a.buckets.forEach(function (b) { o[B[b]] = x.buckets[b] || 0; }); return o; });
    return { columns: [C_('customer', 'Customer'), C_('nd', 'Not yet due', 'money'), C_('b30', '1–30 days', 'money'), C_('b60', '31–60 days', 'money'), C_('b90', '61–90 days', 'money'), C_('b180', '91–180 days', 'money'), C_('bx', 'Over 180 days', 'money'),
      C_('onAccount', 'On account', 'money'), C_('total', 'Total', 'money'), C_('oldest', 'Most days late', 'num')], rows: rows,
      note: 'Days late count from each bill\'s due date to the day chosen. On account is money received not yet set against a bill (minus).' };
  },
  /** 14.07 Quotations and conversion. The salesperson is whoever made the quotation (as 14.01 counts orders). A revised quotation is
   *  left out (its revision stands for it), and so is a cancelled one. Value as on the quotation: optional lines are not in it. */
  quotations: function (f) {
    var names = dtNames_();
    var rows = Store.find('sales.quotation', function (q) { return ['revised', 'cancelled'].indexOf(q.status) < 0 && f.inP(q.quote_date) && (!f.person || q.created_by === f.person); }).map(function (q) {
      var ordered = q.status === 'ordered' || !!q.sales_order_id;
      return { no: dtQuoteNo_(q), date: q.quote_date, customer: dtQuoteName_(q), by: names[q.created_by] || '', value: dtNum_(q.taxable_value), total: dtNum_(q.total_value), status: q.status, ordered: ordered ? 'yes' : 'no' };
    }).sort(function (a, b) { return a.by.localeCompare(b.by) || dtDay_(a.date) - dtDay_(b.date) || String(a.no).localeCompare(String(b.no)); });
    var conv = function (rs) { var n = rs.filter(function (x) { return x.ordered === 'yes'; }).length; return { n: n, of: rs.length, pct: rs.length ? Math.round(n / rs.length * 1000) / 10 : 0 }; };
    var people = []; rows.forEach(function (x) { if (people.indexOf(x.by) < 0) people.push(x.by); });
    var all = conv(rows);
    return { columns: [C_('no', 'Quotation'), C_('date', 'Date', 'date'), C_('customer', 'Customer or lead'), C_('by', 'Salesperson'), C_('value', 'Value before tax', 'money'), C_('total', 'Total', 'money'), C_('status', 'Status', 'status'), C_('ordered', 'Ordered', 'status')],
      rows: rows, groupBy: 'by', groupOrder: people, groupRaw: true, conversion: all.pct,
      groupExtra: function (rs) { var c = conv(rs); return { ordered: c.n + ' of ' + c.of + ' · ' + c.pct + ' %' }; },
      note: 'Ordered: ' + all.n + ' of ' + all.of + ' (' + all.pct + ' %). Revised and cancelled quotations are left out; optional items are not in the value.' };
  },
  /** 14.08 Leads by stage and by source: the leads that came in the period which the person sees (dtCrmSees_, Crm.gs). Two groups that
   *  count the same leads, so there is no total of all rows; each group's total is the period's. */
  leads: function (f, user) {
    var ls = Store.find('sales.lead', function (l) { return !l.deleted_at && dtCrmSees_(user, l) && f.inP(l.lead_date); }), rows = [];
    var block = function (by, list, keyOf) {
      list.forEach(function (k) {
        var x = ls.filter(function (l) { return keyOf(l) === k; }); if (!x.length) return;
        rows.push({ by: by, what: k, leads: x.length, won: x.filter(function (l) { return l.stage === 'won'; }).length,
          value: Ledger.r2(x.reduce(function (s, l) { return s + dtNum_(l.expected_value); }, 0)), wonValue: Ledger.r2(x.reduce(function (s, l) { return s + (l.stage === 'won' ? dtNum_(l.won_value) : 0); }, 0)) });
      });
    };
    var other = function (list, keyOf) { var seen = {}; list.forEach(function (k) { seen[k] = true; }); var more = []; ls.forEach(function (l) { var k = keyOf(l); if (!seen[k] && more.indexOf(k) < 0) more.push(k); }); return list.concat(more); };
    block('app.lead_by_stage', other(CRM_STAGES_, function (l) { return l.stage; }), function (l) { return l.stage; });
    block('app.lead_by_source', other(CRM_SOURCES_, function (l) { return l.source; }), function (l) { return l.source; });
    return { columns: [C_('what', 'Stage or how they came', 'status', { pre: 'status' }), C_('leads', 'Leads', 'num', { sum: true }), C_('won', 'Won', 'num', { sum: true }), C_('value', 'Expected value', 'money'), C_('wonValue', 'Value won', 'money')],
      rows: rows, groupBy: 'by', groupOrder: ['app.lead_by_stage', 'app.lead_by_source'], noGrandTotal: true,
      note: 'Leads that came in the period, by stage and by how they came: both groups count the same leads.' + (user.can('sales.lead.view_all') ? '' : ' Only your own leads, those given to nobody and those you entered.') };
  },
  /** 14.09 Deliveries pending: lines of confirmed and part-delivered orders whose goods (items kept in stock) are not all sent, with the
   *  days since the promised date (0 while it has not passed; blank with no promised date), the latest first. */
  to_deliver: function (f) {
    var items = dtItemsById_(), today = dtDay_(), orders = {};
    Store.find('sales.sales_order', function (o) { return ['confirmed', 'part_delivered'].indexOf(o.status) >= 0 && (!f.vendor || o.customer_party_id === f.vendor); }).forEach(function (o) { orders[o.id] = o; });
    var rows = Store.find('sales.so_line', function (l) { return orders[l.sales_order_id] && !l.deleted_at && dtBool_((items[l.item_id] || {}).is_stocked) && dtNum_(l.qty) - dtNum_(l.delivered_qty) > 1e-9; }).map(function (l) {
      var o = orders[l.sales_order_id], q = dtNum_(l.qty), d = dtNum_(l.delivered_qty);
      return { no: o.so_no, date: o.order_date, customer: dtParty_(o.customer_party_id).name, item: (items[l.item_id] || {}).name || '', uom: l.uom_code, qty: q, delivered: d, pending: Math.round((q - d) * 1000) / 1000,
        promised: l.promised_date || '', late: l.promised_date ? Math.max(0, Math.round((today - dtDay_(l.promised_date)) / 864e5)) : '' };
    }).sort(function (a, b) { return (Number(b.late) || 0) - (Number(a.late) || 0) || dtDay_(a.date) - dtDay_(b.date) || String(a.no).localeCompare(String(b.no)); });
    return { columns: [C_('no', 'Order'), C_('date', 'Order date', 'date'), C_('customer', 'Customer'), C_('item', 'Item'), C_('qty', 'Ordered', 'num'), C_('delivered', 'Delivered', 'num'), C_('pending', 'Still to send', 'num'), C_('uom', 'Unit'),
      C_('promised', 'Promised by', 'date'), C_('late', 'Days since promised', 'num')], rows: rows,
      note: 'Quantities are in the unit of the order line. Days since promised is 0 until the promised date passes.' };
  },
  /** 14.10 Counter sales by day: the bills of counter sessions by bill date and way paid (cash, card, UPI, and the part on credit), and
   *  the cash short (minus) or over counted at closing, on the day the session closed. Someone who does not set up the counter
   *  (sales.pos_session.approve) sees only their own sessions, as on the counter's own list. */
  counter: function (f, user) {
    var all = user.can('sales.pos_session.approve'), sess = {}, by = {};
    Store.find('sales.pos_session', function (s) { return s.company_id === user.companyId && (all || s.user_id === user.id); }).forEach(function (s) { sess[s.id] = s; });
    var day = function (d) { var k = dtYmd_(dtDay_(d)); return by[k] = by[k] || { date: k, bills: 0, cash: 0, card: 0, upi: 0, credit: 0, total: 0, diff: 0 }; };
    Store.find('sales.pos_bill', function (b) { return !!sess[b.pos_session_id]; }).forEach(function (b) {
      var i = Store.get('sales.invoice', b.invoice_id) || {}; if (i.status !== 'issued' || !f.inP(i.invoice_date)) return;
      var x = day(i.invoice_date); x.bills++;
      dtWkJson_(b.payments).forEach(function (p) { var k = ['cash', 'card', 'upi', 'credit'].indexOf(p.mode) >= 0 ? p.mode : 'cash'; x[k] = Ledger.r2(x[k] + dtNum_(p.amount)); x.total = Ledger.r2(x.total + dtNum_(p.amount)); });
    });
    Object.keys(sess).forEach(function (id) { var s = sess[id]; if (s.status === 'closed' && s.closed_at && f.inP(s.closed_at) && dtNum_(s.difference)) { var x = day(s.closed_at); x.diff = Ledger.r2(x.diff + dtNum_(s.difference)); } });
    var rows = Object.keys(by).sort().map(function (k) { return by[k]; });
    return { columns: [C_('date', 'Day', 'date'), C_('bills', 'Bills', 'num', { sum: true }), C_('cash', 'Cash', 'money'), C_('card', 'Card', 'money'), C_('upi', 'UPI', 'money'), C_('credit', 'On credit', 'money'), C_('total', 'Total', 'money'), C_('diff', 'Cash short or over', 'money')], rows: rows,
      note: 'Cash short or over is what was counted at closing less what the drawer should have held, on the day the counter closed (short is minus).' + (all ? '' : ' Only your own counter sessions.') };
  },
  /**
   * 14.11 Output GST by bill. One row per issued bill and per posted credit note that reduces GST (as minus), with the output tax
   * on its lines. The GSTR-1 table follows the full system's GSTR-1 (dtGstR1_, GstReturns.gs, kindOf): an export or place of
   * supply 96 is 6A; a bill with the buyer's GSTIN 4A B2B; an inter-state bill to an unregistered buyer above gst.b2cl_limit 5 B2C
   * large; the rest 7 B2C. A credit note goes in 9B (cdnr, cdnur) unless its bill is in table 7, which it reduces there (b2cs),
   * and notes that do not reduce GST are left out, as GSTR-1 leaves them. TCS has a column while TCS is kept (or charged).
   * Task 8: lines at 0 % (nil rated or exempt) go to table 8 as the full system's rates() does: a row of their own, taxable value
   * only, kept out of 4A, 5, 7 and 9B; on an export (and a credit note on one) they stay in 6A or 9B with the rest.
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
      note: 'GSTR-1: 4A B2B takes bills to registered customers; 5 B2C large, inter-state bills above ₹' + limit.toLocaleString('en-IN') + ' to unregistered customers; 6A exports, under LUT or with IGST; 7 the other bills to unregistered customers, less their credit notes; 8 nil rated and exempt lines (taxable value only; exports keep theirs in 6A); 9B credit notes on bills of 4A, 5 and 6A. Credit notes that do not reduce GST are left out. GST returns are filed from the Accounts app; check against the portal before filing.' };
  }
};
/** Task 7: the share of the total for 14.04 and 14.05, largest first. */
function dtRegShare_(rows, columns) {
  var total = rows.reduce(function (s, x) { return s + x.value; }, 0);
  rows.forEach(function (x) { x.share = total ? Math.round(x.value / total * 10000) / 100 : 0; });
  rows.sort(function (a, b) { return b.value - a.value; });
  return { columns: columns, rows: rows };
}
