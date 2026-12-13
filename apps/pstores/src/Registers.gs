/**
 * Drop 5.2 — the 23 purchase registers of the client scope (section 10), each a filtered table that can be printed or exported.
 * Filters: from, to (dates), vendor (party id), dept (department code), status. Columns carry a kind (text, date, money, num, pct) for display.
 * Pass 8: every register lists the filters it takes (its 6th element; the 5th, its right, may be null for the usual purchase.registers.view) and
 * the page shows only those; a register with a status filter takes its choices from REG_STATUS_.
 */
var REGISTER_ACTIONS = {
  'registers.list': { fn: function (p, u) { return apiRegisters_(p, u); }, any: ['purchase.stock_balance.report', 'purchase.registers.view', 'wf.audit_log.view', 'purchase.freight_payment.view', 'wf.check_record.view', 'mdm.group_entity.edit', 'purchase.supplier_bill.view'] },
  'registers.run': { fn: function (p, u) { return apiRegisterRun_(p, u); }, any: ['purchase.stock_balance.report', 'purchase.registers.view', 'wf.audit_log.view', 'purchase.freight_payment.view', 'wf.check_record.view', 'mdm.group_entity.edit', 'purchase.supplier_bill.view'] },
  'registers.pdf': { fn: function (p, u) { return apiRegisterPdf_(p, u); }, any: ['purchase.stock_balance.report', 'purchase.registers.view', 'wf.audit_log.view', 'purchase.freight_payment.view', 'wf.check_record.view', 'mdm.group_entity.edit', 'purchase.supplier_bill.view'] }
};
var REGISTERS_ = [
  ['10.01', 'po', 'Purchase order register', 'All orders with status, vendor, value and delivery date', null, ['from', 'to', 'vendor', 'status']],
  ['10.02', 'indents', 'Indent tracker', 'Open requests by urgency, age and department', null, ['to', 'dept', 'status']],
  ['10.03', 'grn', 'Goods received summary', 'Received, accepted and rejected by item and vendor', null, ['from', 'to', 'vendor']],
  ['10.04', 'unmatched', 'Pending bill match', 'Goods received but not yet billed, and bills on hold, by age', null, ['vendor']],
  ['10.05', 'variance', 'Variance report', 'Bill differences by type, vendor and item', null, ['from', 'to', 'vendor']],
  ['10.06', 'scorecard', 'Vendor scorecard', 'Monthly KPIs including receiving checks and lab results', null, ['from', 'vendor']],
  ['10.07', 'vendor_status', 'Vendor status report', 'Status, document expiry, last order', null, ['vendor', 'status']],
  ['10.08', 'contracts', 'Contract rate register', 'Active rates and validity', null, ['vendor', 'status']],
  ['10.09', 'category_spend', 'Category-wise spend', 'Approved order value by item category', null, ['from', 'to', 'vendor']],
  ['10.10', 'vendor_spend', 'Vendor-wise spend', 'Order value and count per vendor', null, ['from', 'to', 'vendor']],
  ['10.11', 'shortage', 'Reorder and shortage report', 'Items at or below reorder or safety level', null, []],
  ['10.12', 'queue', 'Payment queue report', 'Matched bills ready for payment', null, ['vendor']],
  ['10.13', 'audit', 'Audit trail', 'Everything changed in the period', null, ['from', 'to']],
  ['10.14', 'rfq', 'RFQ summary', 'RFQs, quotes and awards', null, ['from', 'to', 'status']],
  ['10.15', 'spot', 'Spot purchase report', 'Spot buys with their justification', null, ['from', 'to', 'vendor']],
  ['10.16', 'emergency', 'Emergency purchase report', 'Reason, vendor status, written record', null, ['from', 'to', 'vendor']],
  ['10.17', 'inspection', 'Receiving inspection report', 'Checklist results, deviations accepted, rejections by parameter', null, ['from', 'to', 'vendor']],
  ['10.18', 'sampling', 'Lab sampling register', 'Sampled deliveries, decision, status and result', null, ['from', 'to', 'vendor', 'status']],
  ['10.19', 'lab_pending', 'Pending lab reports', 'Samples at the lab, aged against the turnaround time', null, ['vendor']],
  ['10.20', 'stock_position', 'Daily stock position', 'Committed day-end counts with the usage they imply', null, ['from', 'to']],
  ['10.21', 'count_compliance', 'Stock update compliance', 'Missed or late day-end counts, flagged lines, corrections', null, ['from', 'to']],
  ['10.22', 'dept_spend', 'Department-wise requests and spend', 'Requests and the orders they led to, per department', null, ['from', 'to', 'dept']],
  ['10.23', 'exceptions', 'Exception purchase summary', 'Spot, emergency and non-catalogue buying together', null, ['from', 'to', 'vendor']],
  ['10.24', 'tds', 'TDS deducted', 'TDS on vendor bills by section and vendor, with PAN, for the monthly deposit and the quarterly return', null, ['from', 'to', 'vendor']],
  ['10.25', 'debit_notes', 'Debit note register', 'Debit notes to vendors with reason, bill and GST reduced', null, ['from', 'to', 'vendor', 'status']],
  ['10.26', 'landed', 'Freight and charges', 'Charges added to the cost of goods: to stock and to expense', null, ['from', 'to', 'vendor']],
  ['10.27', 'jobwork', 'Job work challans', 'Material with job workers: sent, used, back, lost and still out, against the due date', null, ['from', 'to', 'vendor', 'status']],
  ['10.28', 'freight', 'Freight paid on arrival', 'Freight paid to transporters with the goods received: LR, GST under reverse charge, TDS and how it was paid', 'purchase.freight_payment.view', ['from', 'to', 'vendor', 'status']],
  // Drop 23: spot and emergency purchases (QuickBuy.gs), with its own filters (6th element)
  ['10.29', 'quick', 'Quick purchases', 'Spot and emergency purchases: what for, the asset repaired, who bought it, the shop, the bill, late bills and reviews', 'purchase.registers.view', ['from', 'to', 'kind', 'person', 'asset', 'status']],
  // Purchase & Stores app (Task 7): input GST by document for the accountant, as Excel (design Q2)
  ['10.30', 'input_gst', 'Input GST by bill', 'Input GST on each posted supplier bill, debit note (as minus), freight and charges, in GSTR-3B order', 'purchase.supplier_bill.view', ['from', 'to', 'vendor']],
  ['12.01', 'checks', 'Checks done', 'Every checklist filled: event, document, who, when and the result', 'wf.check_record.view', ['from', 'to', 'vendor', 'status']],
  ['12.02', 'related', 'Related-party transactions', 'Purchases, debit notes and payments with group companies and sister concerns (AS 18 / Ind AS 24, Companies Act s.188)', 'mdm.group_entity.edit', ['from', 'to', 'vendor']],
  // Drop 9.6: the stock reports (StockReports.gs). The 6th element lists the filters the screen shows.
  ['13.01', 'valuation', 'Stock valuation on a date', 'Quantity and value of each item as on a date, from the stock ledger', 'purchase.stock_balance.report', ['to', 'item', 'loc', 'cat']],
  ['13.02', 'ageing', 'Stock ageing by receipt', 'What is held, by how long ago it came in', 'purchase.stock_balance.report', ['to', 'item', 'loc', 'cat']],
  ['13.03', 'expiry_ageing', 'Stock ageing by expiry', 'Batches held, by how long they have left', 'purchase.stock_balance.report', ['to', 'item', 'loc', 'cat']],
  ['13.04', 'slow', 'Slow- and non-moving stock', 'Stock not used for the days set in Settings', 'purchase.stock_balance.report', ['to', 'item', 'loc', 'cat']],
  ['13.05', 'abc_xyz', 'ABC and XYZ analysis', 'ABC by usage value and XYZ by how steady the monthly usage is, over 12 months', 'purchase.stock_balance.report', ['to', 'item', 'cat']],
  ['13.06', 'movements', 'Item movement history', 'Every movement of one item, with the running balance', 'purchase.stock_balance.report', ['from', 'to', 'item', 'loc']],
  ['13.07', 'batches', 'Batch-wise stock', 'Each batch held, by place, with its dates and status', 'purchase.stock_balance.report', ['item', 'loc', 'cat']],
  ['13.08', 'places', 'Place-wise stock', 'What each place holds', 'purchase.stock_balance.report', ['item', 'loc', 'cat']],
  ['13.09', 'near_expiry', 'Near expiry', 'Batches held that expire within the days asked, and those already expired', 'purchase.stock_balance.report', ['to', 'days', 'item', 'loc', 'cat']],
  ['13.10', 'over_stock', 'Over-stock', 'Usable stock above the most to keep', 'purchase.stock_balance.report', ['item', 'cat']]
];

function apiRegisters_(p, user) {
  var seen = {}, vendors = Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; })
    .filter(function (v) { if (seen[v.party_id]) return false; seen[v.party_id] = true; return true; }).map(function (v) { return { id: v.party_id, name: dtParty_(v.party_id).name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var regs = REGISTERS_.filter(function (r) { return dtRegAllowed_(r, user); }), has = function (k) { return regs.some(function (r) { return r[5] && r[5].indexOf(k) >= 0; }); };
  var stock = has('item') || has('loc') || has('cat');
  return { registers: regs.map(function (r) { return { no: r[0], id: r[1], title: r[2], about: r[3], filters: r[5] || [], statuses: dtRegStatuses_(r), group: REG_GROUP_[r[0].slice(0, 2)] }; }),
    items: stock ? Store.find('mdm.item', function (i) { return i.company_id === user.companyId && dtBool_(i.is_stocked); }).map(function (i) { return { id: i.id, name: i.name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) : [],
    places: stock ? (function () { var locs = dtSrLocs_(); return Store.find('mdm.location', function (l) { return Stock.holds(l) && l.status !== 'inactive'; }).map(function (l) { return { id: l.id, name: dtSrPath_(locs, l.id) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); })() : [],
    categories: stock ? Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }).map(function (c) { return { id: c.id, name: c.name }; }) : [],
    people: has('person') ? dtQuickRegPeople_(user) : [],
    vendors: vendors, departments: Store.all('mdm.department').map(function (d) { return { code: d.code, name: d.name }; }) };
}

/** Pass 8: where a register's status filter takes its choices (the dictionary column of the status shown). */
var REG_STATUS_ = { po: 'purchase.purchase_order.status', indents: 'purchase.purchase_request.status', vendor_status: 'mdm.vendor.status', contracts: 'purchase.vendor_contract.status',
  rfq: 'purchase.rfq.status', sampling: 'purchase.lab_sample.status', debit_notes: 'purchase.debit_note.status', jobwork: 'purchase.job_work_challan.status',
  freight: 'purchase.freight_payment.status', checks: 'wf.check_record.result',
  quick: 'purchase.quick_purchase.status' };   // parity with main 3244121: 10.29 takes a Status filter
function dtRegStatuses_(r) {
  if (!r[5] || r[5].indexOf('status') < 0 || !REG_STATUS_[r[1]]) return null;
  var k = REG_STATUS_[r[1]].split('.'), t = k[0] + '.' + k[1];
  return Config.has(t) ? dtChoices_(t, k[2]) : [];
}
/** Purchase & Stores app (Task 7): Reports lists the registers in three groups, by their number. */
var REG_GROUP_ = { '10': 'purchase', '13': 'stores', '12': 'checks' };
function dtRegAllowed_(r, user) {
  return r[4] ? user.can(r[4]) : r[1] === 'audit' ? user.can('wf.audit_log.view') : user.can('purchase.registers.view');
}
function apiRegisterRun_(p, user) {
  var def = REGISTERS_.filter(function (r) { return r[1] === p.id; })[0]; if (!def) throw new DtError('not_found', 'Not found');
  if (!dtRegAllowed_(def, user)) throw new DtError('no_access', 'msg.no_access');
  var today = dtDay_(), from = p.from ? dtDay_(p.from) : new Date(today.getFullYear(), today.getMonth(), 1), to = p.to ? dtDay_(p.to) : today;
  var f = { user: user, from: from, to: to, vendor: p.vendor || '', dept: p.dept || '', status: p.status || '', item: p.item || '', loc: p.loc || '', cat: p.cat || '', days: p.days || '', kind: p.kind || '', person: p.person || '', vehicle: p.vehicle || '', asset: p.asset || '', inP: function (d) { if (!d) return false; var x = dtDay_(d); return x >= from && x <= to; } };
  var fn = REGISTER_FN_[def[1]] || (typeof STOCK_REG_FN_ !== 'undefined' && STOCK_REG_FN_[def[1]]);
  var r = fn(f, user);
  r.filters = def[5] || []; r.statuses = dtRegStatuses_(def);
  r.no = def[0]; r.title = def[2]; r.about = def[3]; r.from = from; r.to = to; r.count = r.rows.length;
  (r.columns || []).forEach(function (c) { if (c.kind === 'money') c.total = Ledger.r2(r.rows.reduce(function (s, x) { return s + (Number(x[c.k]) || 0); }, 0)); });
  return r;
}
/**
 * Drop 22 (task 8): a register as a PDF, asked for only when the person taps PDF. The same filters and the same checks as registers.run
 * (the right, the parts), made on the document letterhead. Money columns are added up as on the screen.
 */
var REG_ACRONYMS_ = { llp: 'LLP', nbfc: 'NBFC', sez: 'SEZ', opc: 'OPC', upi: 'UPI', gst: 'GST', msme: 'MSME', tds: 'TDS', neft: 'NEFT', rtgs: 'RTGS', huf: 'HUF', it: 'IT', hsn: 'HSN', sac: 'SAC' };   // as the page's ACRONYMS
var REG_PDF_MAX_ = 2000;   // rows a register PDF holds; Excel on the page has them all
function apiRegisterPdf_(p, user) {
  var r = apiRegisterRun_(p, user), cs = r.columns || [], sentence = function (v) {
    // Pass 8: a status in the words the screen and Excel show (its opt. caption), else the code in sentence case; it said Grn posted for Received note posted
    v = String(v); var key = /^app\./.test(v) ? v : 'opt.' + v; if (!capt) { capt = {}; Store.all('cfg.ui_text').forEach(function (x) { capt[x.key] = x.en; }); }
    if (capt[key]) return capt[key]; if (/^app\./.test(v)) v = v.slice(4);
    return v.split('_').map(function (w, i) { return REG_ACRONYMS_[w] || (i ? w : w.charAt(0).toUpperCase() + w.slice(1)); }).join(' '); }, capt = null;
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
    loc: ['Place', function (id) { return dtSrPath_(dtSrLocs_(), id); }],
    cat: ['Category', function (id) { return (Store.get('mdm.item_category', id) || {}).name; }],
    status: ['Status', sentence], days: ['Days', function (x) { return x; }],
    kind: ['Kind', sentence], person: ['Bought by', dtUserName_], asset: ['Repaired', function (x) { return x; }] };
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

/** Pass 8: a department as code and name (D5 · Production), never the bare code. */
function dtRegDept_(code) { var d = Store.all('mdm.department').filter(function (x) { return x.code === code; })[0]; return d ? code + ' · ' + d.name : code || ''; }
/** Pass 8: a table by its label in the dictionary (Purchase order), not its name (purchase.purchase_order). */
function dtRegTable_(t) { if (!t) return ''; var d = Config.has(t) ? Config.table(t) : null; return d && d.label ? String(d.label) : String(t).split('.').pop().replace(/_/g, ' '); }
/** Pass 8: a code written as a detail (ok, accepted, email) in words: its caption, else in sentence case. */
function dtRegWord_(c) { var t = Store.find('cfg.ui_text', function (x) { return x.key === 'opt.' + c; })[0]; if (t && t.en) return t.en; var w = String(c).replace(/_/g, ' '); return w.charAt(0).toUpperCase() + w.slice(1); }
function C_(k, label, kind) { return { k: k, label: label, kind: kind || 'text' }; }
function dtReqDept_(o) {
  var deps = {};
  dtPoLines_(o.id).forEach(function (l) { var rl = l.request_line_id && Store.get('purchase.purchase_request_line', l.request_line_id), r = rl && Store.get('purchase.purchase_request', rl.purchase_request_id); if (r) deps[r.department_code] = true; });
  return Object.keys(deps);
}
var REGISTER_FN_ = {
  po: function (f) {
    var rows = Store.find('purchase.purchase_order', function (o) { return f.inP(o.po_date) && (!f.vendor || o.vendor_party_id === f.vendor) && (!f.status || o.status === f.status); }).map(function (o) {
      var ls = dtPoLines_(o.id), ord = ls.reduce(function (s, l) { return s + dtNum_(l.qty); }, 0), acc = ls.reduce(function (s, l) { return s + dtNum_(l.accepted_qty); }, 0);
      return { no: o.po_no, date: o.po_date, vendor: dtParty_(o.vendor_party_id).name, track: TRACK_NAMES_[o.track || 'direct'], status: o.status, expected: o.expected_date || '', received: ord ? Math.round(acc / ord * 1000) / 10 : 0, total: dtNum_(o.total_value) };
    });
    return { columns: [C_('no', 'Order'), C_('date', 'Date', 'date'), C_('vendor', 'Vendor'), C_('track', 'Track'), C_('status', 'Status', 'status'), C_('expected', 'Expected', 'date'), C_('received', 'Received %', 'pct'), C_('total', 'Value', 'money')], rows: rows };
  },
  indents: function (f) {
    var open = ['awaiting_approval', 'approved', 'acknowledged', 'deferred', 'part_done'], items = dtItemsById_(), names = dtNames_();
    var rows = Store.find('purchase.purchase_request', function (r) { return (f.status ? r.status === f.status : open.indexOf(r.status) >= 0) && (!f.dept || r.department_code === f.dept) && dtDay_(r.request_date || r.created_at) <= f.to; }).map(function (r) {
      var ls = dtReqLines_(r.id);
      return { no: r.pr_no, date: r.request_date || r.created_at, dept: dtRegDept_(r.department_code), by: names[r.requested_by], urgency: r.urgency || 'routine', status: r.status, age: Math.floor((dtDay_() - dtDay_(r.request_date || r.created_at)) / 864e5),
        items: ls.map(function (l) { return (items[l.item_id] || {}).name || l.description; }).join(', '), value: Ledger.r2(ls.reduce(function (s, l) { return s + dtNum_(l.qty) * dtNum_(l.estimated_rate); }, 0)) };
    }).sort(function (a, b) { var u = { critical: 0, urgent: 1, routine: 2 }; return u[a.urgency] - u[b.urgency] || b.age - a.age; });
    return { columns: [C_('no', 'Request'), C_('date', 'Date', 'date'), C_('dept', 'Dept'), C_('by', 'Asked by'), C_('urgency', 'Urgency', 'status'), C_('status', 'Status', 'status'), C_('age', 'Days open', 'num'), C_('items', 'Items'), C_('value', 'Value', 'money')], rows: rows };
  },
  grn: function (f) {
    var items = dtItemsById_(), rows = [];
    Store.find('purchase.goods_receipt', function (g) { return f.inP(g.received_on) && (!f.vendor || g.vendor_party_id === f.vendor); }).forEach(function (g) {
      Store.find('purchase.grn_line', function (l) { return l.goods_receipt_id === g.id; }).forEach(function (l) {
        rows.push({ grn: g.grn_no, date: g.received_on, vendor: dtParty_(g.vendor_party_id).name, item: (items[l.item_id] || {}).name, challan: l.challan_qty === '' ? null : dtNum_(l.challan_qty), received: dtNum_(l.received_qty), accepted: dtNum_(l.accepted_qty), rejected: dtNum_(l.rejected_qty),
          value: Ledger.r2(dtNum_(l.accepted_qty) * dtNum_(l.unit_cost)), status: g.delivery_status || g.status });
      });
    });
    return { columns: [C_('grn', 'Received note'), C_('date', 'Date', 'date'), C_('vendor', 'Vendor'), C_('item', 'Item'), C_('challan', 'Challan', 'num'), C_('received', 'Received', 'num'), C_('accepted', 'Accepted', 'num'), C_('rejected', 'Rejected', 'num'), C_('value', 'Accepted value', 'money'), C_('status', 'Delivery', 'status')], rows: rows };
  },
  unmatched: function (f) {
    var items = dtItemsById_(), rows = [];
    Store.find('purchase.purchase_order', function (o) { return ['approved', 'part_received', 'received'].indexOf(o.status) >= 0 && (!f.vendor || o.vendor_party_id === f.vendor); }).forEach(function (o) {
      dtPoLines_(o.id).forEach(function (l) {
        var q = dtBillable_P_(l); if (q <= 0) return;
        var g = Store.find('purchase.grn_line', function (x) { return x.po_line_id === l.id; }).map(function (x) { return Store.get('purchase.goods_receipt', x.goods_receipt_id); }).sort(function (a, b) { return dtDay_(a.received_on) - dtDay_(b.received_on); })[0];
        rows.push({ kind: 'Not billed', doc: o.po_no + (g ? ' · ' + g.grn_no : ''), vendor: dtParty_(o.vendor_party_id).name, item: (items[l.item_id] || {}).name, qty: q, value: Ledger.r2(q * dtNum_(l.net_rate)), age: g ? Math.floor((dtDay_() - dtDay_(g.received_on)) / 864e5) : null });
      });
    });
    Store.find('purchase.supplier_bill', function (b) { return b.status === 'on_hold' && (!f.vendor || b.vendor_party_id === f.vendor); }).forEach(function (b) {
      rows.push({ kind: 'Bill on hold', doc: b.vendor_bill_no + ' (' + b.bill_no + ')', vendor: dtParty_(b.vendor_party_id).name, item: b.hold_reason, qty: null, value: dtNum_(b.total_value), age: Math.floor((dtDay_() - dtDay_(b.created_at)) / 864e5) });
    });
    rows.sort(function (a, b) { return (b.age || 0) - (a.age || 0); });
    return { columns: [C_('kind', 'What'), C_('doc', 'Document'), C_('vendor', 'Vendor'), C_('item', 'Item or reason'), C_('qty', 'Qty', 'num'), C_('value', 'Value', 'money'), C_('age', 'Days', 'num')], rows: rows };
  },
  variance: function (f) {
    var items = dtItemsById_(), rows = [];
    Store.find('purchase.supplier_bill', function (b) { return b.variance_type && f.inP(b.vendor_bill_date) && (!f.vendor || b.vendor_party_id === f.vendor); }).forEach(function (b) {
      var d = Store.find('purchase.bill_dispute', function (x) { return x.supplier_bill_id === b.id; })[0] || {};
      Store.find('purchase.bill_line', function (l) { return l.supplier_bill_id === b.id && l.match_result !== 'ok'; }).forEach(function (l) {
        rows.push({ bill: b.vendor_bill_no + ' (' + b.bill_no + ')', date: b.vendor_bill_date, vendor: dtParty_(b.vendor_party_id).name, item: (items[l.item_id] || {}).name, type: String(l.match_result).replace('_over', '').replace('tax_differs', 'gst'), note: l.match_note, billVariance: dtNum_(b.variance_amount), dispute: d.status || '', resolution: d.resolution || '' });
      });
    });
    return { columns: [C_('bill', 'Bill'), C_('date', 'Date', 'date'), C_('vendor', 'Vendor'), C_('item', 'Item'), C_('type', 'Type', 'status'), C_('note', 'Difference'), C_('billVariance', 'Bill variance', 'money'), C_('dispute', 'Dispute', 'status'), C_('resolution', 'Resolved by', 'status')], rows: rows };
  },
  scorecard: function (f, user) {
    var period = dtPeriod_(f.from);
    var rows = Store.find('purchase.vendor_score', function (s) { return s.company_id === user.companyId && s.period === period && (!f.vendor || s.vendor_party_id === f.vendor); }).map(dtScoreOut_);
    return { columns: [C_('vendor', 'Vendor'), C_('period', 'Month'), C_('deliveries', 'Deliveries', 'num'), C_('otd', 'On time %', 'pct'), C_('rejection', 'Rejected %', 'pct'), C_('short', 'Short supply %', 'pct'), C_('invoice', 'Bills matched %', 'pct'),
      C_('coa', 'CoA %', 'pct'), C_('checklist', 'Checks passed %', 'pct'), C_('lab', 'Lab %', 'pct'), C_('composite', 'Score', 'pct')], rows: rows, note: 'Month of ' + period };
  },
  vendor_status: function (f, user) {
    var today = dtDay_(), warn = dtPSetting_(user, 'purchase.document_alert_days', 30);
    var rows = Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId && (!f.vendor || v.party_id === f.vendor) && (!f.status || v.status === f.status); }).map(function (v) {
      var docs = Store.find('mdm.vendor_document', function (d) { return d.vendor_party_id === v.party_id && d.valid_to; });
      var lastPo = Store.find('purchase.purchase_order', function (o) { return o.vendor_party_id === v.party_id && o.status !== 'cancelled'; }).sort(function (a, b) { return dtDay_(b.po_date) - dtDay_(a.po_date); })[0];
      return { vendor: dtParty_(v.party_id).name, status: v.status, reason: v.status_reason || '', expired: docs.filter(function (d) { return dtDay_(d.valid_to) < today; }).length, lapsing: docs.filter(function (d) { var x = dtDay_(d.valid_to); return x >= today && x <= dtAddDays_(today, warn); }).length, lastOrder: lastPo ? lastPo.po_date : '' };
    }).sort(function (a, b) { return a.vendor.localeCompare(b.vendor); });
    return { columns: [C_('vendor', 'Vendor'), C_('status', 'Status', 'status'), C_('reason', 'Reason'), C_('expired', 'Documents expired', 'num'), C_('lapsing', 'Lapsing soon', 'num'), C_('lastOrder', 'Last order', 'date')], rows: rows };
  },
  contracts: function (f) {
    var items = dtItemsById_(), rows = [];
    Store.find('purchase.vendor_contract', function (c) { return (f.status ? c.status === f.status : c.status === 'active') && (!f.vendor || c.vendor_party_id === f.vendor); }).forEach(function (c) {
      Store.find('purchase.rate_contract_line', function (l) { return l.vendor_contract_id === c.id; }).forEach(function (l) {
        rows.push({ no: c.contract_no, vendor: dtParty_(c.vendor_party_id).name, item: (items[l.item_id] || {}).name, rate: dtNum_(l.rate), from: c.valid_from, to: c.valid_to, ordered: dtNum_(l.ordered_qty), ceiling: l.max_qty === '' ? null : dtNum_(l.max_qty), status: c.status });
      });
    });
    return { columns: [C_('no', 'Contract'), C_('vendor', 'Vendor'), C_('item', 'Item'), C_('rate', 'Rate', 'money'), C_('from', 'From', 'date'), C_('to', 'To', 'date'), C_('ordered', 'Ordered', 'num'), C_('ceiling', 'Ceiling', 'num'), C_('status', 'Status', 'status')], rows: rows };
  },
  category_spend: function (f) {
    var items = dtItemsById_(), by = {};
    Store.find('purchase.purchase_order', function (o) { return ['approved', 'part_received', 'received', 'closed'].indexOf(o.status) >= 0 && f.inP(o.po_date) && (!f.vendor || o.vendor_party_id === f.vendor); }).forEach(function (o) {
      dtPoLines_(o.id).forEach(function (l) {
        var it = items[l.item_id] || {}, c = it.item_category_id ? (Store.get('mdm.item_category', it.item_category_id) || {}).name : 'No category';
        by[c] = by[c] || { category: c, orders: {}, value: 0 }; by[c].orders[o.id] = 1; by[c].value = Ledger.r2(by[c].value + dtNum_(l.qty) * dtNum_(l.net_rate));
      });
    });
    return { columns: [C_('category', 'Category'), C_('orders', 'Orders', 'num'), C_('value', 'Value before GST', 'money')], rows: Object.keys(by).map(function (k) { return { category: k, orders: Object.keys(by[k].orders).length, value: by[k].value }; }).sort(function (a, b) { return b.value - a.value; }) };
  },
  vendor_spend: function (f) {
    var by = {};
    Store.find('purchase.purchase_order', function (o) { return ['approved', 'part_received', 'received', 'closed'].indexOf(o.status) >= 0 && f.inP(o.po_date) && (!f.vendor || o.vendor_party_id === f.vendor); }).forEach(function (o) {
      var k = o.vendor_party_id; by[k] = by[k] || { vendor: dtParty_(k).name, orders: 0, value: 0, taxable: 0 };
      by[k].orders++; by[k].value = Ledger.r2(by[k].value + dtNum_(o.total_value)); by[k].taxable = Ledger.r2(by[k].taxable + dtNum_(o.taxable_value));
    });
    return { columns: [C_('vendor', 'Vendor'), C_('orders', 'Orders', 'num'), C_('taxable', 'Before GST', 'money'), C_('value', 'With GST', 'money')], rows: Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.value - a.value; }) };
  },
  shortage: function (f, user) {
    var loc = dtMainStore_(user), daily = Config.setting(user.companyId, 'stock.mode', 'ledger') === 'daily_count', onOrder = {};
    Store.find('purchase.purchase_order', function (o) { return ['draft', 'awaiting_approval', 'approved', 'part_received'].indexOf(o.status) >= 0; }).forEach(function (o) { dtPoLines_(o.id).forEach(function (l) { onOrder[l.item_id] = (onOrder[l.item_id] || 0) + Math.max(0, dtNum_(l.qty) - dtNum_(l.accepted_qty)); }); });
    Store.find('purchase.purchase_request', function (r) { return ['draft', 'awaiting_approval', 'approved', 'acknowledged', 'deferred', 'part_done'].indexOf(r.status) >= 0; }).forEach(function (r) { dtReqLines_(r.id).forEach(function (l) { if (l.item_id) onOrder[l.item_id] = (onOrder[l.item_id] || 0) + dtToBuy_(l); }); });
    var rows = Store.find('mdm.item', function (i) { return dtBool_(i.is_stocked) && i.status !== 'inactive' && (dtNum_(i.reorder_level) > 0 || dtNum_(i.safety_stock) > 0); }).map(function (i) {
      var last = daily ? dtLastCommitted_(i.id, loc) : null, pos = daily ? (last ? dtNum_(last.line.closing_qty) : null) : dtOnHand_(i.id, loc);
      if (pos === null) return null;
      var open = onOrder[i.id] || 0, below = pos + open <= dtNum_(i.reorder_level) + 1e-9, safety = dtNum_(i.safety_stock) > 0 && pos <= dtNum_(i.safety_stock) + 1e-9;
      if (!below && !safety) return null;
      return { item: i.name, position: pos, asOf: daily && last ? last.count.count_date : dtDay_(), reorder: dtNum_(i.reorder_level), safety: dtNum_(i.safety_stock), open: open, critical: dtBool_(i.is_critical) ? 'yes' : '', alert: safety ? 'Below safety stock' : 'At or below reorder level' };
    }).filter(Boolean);
    return { columns: [C_('item', 'Item'), C_('position', 'Stock', 'num'), C_('asOf', 'As of', 'date'), C_('reorder', 'Reorder level', 'num'), C_('safety', 'Safety stock', 'num'), C_('open', 'On order or asked', 'num'), C_('critical', 'Critical', 'status'), C_('alert', 'Alert')], rows: rows,
      note: daily ? 'From the last committed day-end count' : 'From the running stock ledger' };
  },
  queue: function (f, user) {
    var q = apiPaymentQueue_({}, user);
    return { columns: [C_('vendor', 'Vendor'), C_('bill', 'Bill'), C_('po', 'Order'), C_('due', 'Due', 'date'), C_('balance', 'To pay', 'money'), C_('held', 'Held'), C_('claim', 'Open claims', 'money')],
      rows: q.rows.filter(function (r) { return !f.vendor || r.vendorId === f.vendor; }) };
  },
  audit: function (f) {
    var names = dtNames_();
    var rows = Store.find('wf.audit_log', function (a) { return f.inP(a.logged_at); }).sort(function (a, b) { return dtNum_(b.seq) - dtNum_(a.seq); }).slice(0, 2000).map(function (a) {
      return { seq: dtNum_(a.seq), at: a.logged_at, by: names[a.user_id] || a.job_name || 'System', table: dtRegTable_(a.schema_table), action: a.action, reason: /^[a-z]+(_[a-z0-9]+)*$/.test(String(a.reason || '')) ? dtRegWord_(a.reason) : a.reason || '' };
    });
    return { columns: [C_('seq', '#', 'num'), C_('at', 'When', 'datetime'), C_('by', 'Who'), C_('table', 'Record'), C_('action', 'What', 'status'), C_('reason', 'Detail')], rows: rows };
  },
  rfq: function (f) {
    var rows = Store.find('purchase.rfq', function (r) { return f.inP(r.issued_on || r.created_at) && (!f.status || r.status === f.status); }).map(function (r) {
      var req = Store.get('purchase.purchase_request', r.purchase_request_id) || {}, qs = Store.find('purchase.supplier_quote', function (q) { return q.rfq_id === r.id; }), aw = r.awarded_quote_id ? Store.get('purchase.supplier_quote', r.awarded_quote_id) : null;
      return { no: r.rfq_no, request: req.pr_no, issued: r.issued_on || '', invited: JSON.parse(r.vendor_party_ids || '[]').length, quotes: qs.length, lowest: qs.length && !qs.some(function (q) { return typeof dtQuoteSealed_ === 'function' && dtQuoteSealed_(f.user, q); }) ? Math.min.apply(null, qs.map(function (q) { return dtNum_(q.landed_value); })) : null,   // Drop 19.78: none while sealed
       
        awarded: aw ? dtParty_(aw.vendor_party_id).name : '', as: r.awarded_as || '', reason: r.award_reason || '', status: r.status };
    });
    return { columns: [C_('no', 'RFQ'), C_('request', 'Request'), C_('issued', 'Issued', 'date'), C_('invited', 'Invited', 'num'), C_('quotes', 'Quotes', 'num'), C_('lowest', 'Lowest landed', 'money'), C_('awarded', 'Awarded to'), C_('as', 'As', 'status'), C_('reason', 'Why not lowest'), C_('status', 'Status', 'status')], rows: rows };
  },
  spot: function (f) {
    var rows = Store.find('purchase.purchase_order', function (o) { return o.track === 'spot' && f.inP(o.po_date) && (!f.vendor || o.vendor_party_id === f.vendor); }).map(function (o) {
      return { no: o.po_no, date: o.po_date, vendor: dtParty_(o.vendor_party_id).name, reason: o.track_reason || '', quotes: Store.find('purchase.supplier_quote', function (q) { return q.purchase_request_id === o.purchase_request_id; }).length, status: o.status, total: dtNum_(o.total_value) };
    });
    return { columns: [C_('no', 'Order'), C_('date', 'Date', 'date'), C_('vendor', 'Vendor'), C_('reason', 'Justification'), C_('quotes', 'Quotes', 'num'), C_('status', 'Status', 'status'), C_('total', 'Value', 'money')], rows: rows };
  },
  emergency: function (f) {
    var rows = Store.find('purchase.purchase_order', function (o) { return o.track === 'emergency' && f.inP(o.po_date) && (!f.vendor || o.vendor_party_id === f.vendor); }).map(function (o) {
      var v = dtVendorByParty_(o.vendor_party_id) || {}, docs = Store.find('mdm.vendor_document', function (d) { return d.vendor_party_id === o.vendor_party_id; }).length;
      return { no: o.po_no, date: o.po_date, vendor: dtParty_(o.vendor_party_id).name, vendorStatus: v.status || '', reason: o.track_reason || '', oral: dtUserName_(o.oral_approved_by), written: o.written_approval_due ? 'Due ' + dtFmt_(o.written_approval_due) : 'Recorded', documents: docs, total: dtNum_(o.total_value) };
    });
    return { columns: [C_('no', 'Order'), C_('date', 'Date', 'date'), C_('vendor', 'Vendor'), C_('vendorStatus', 'Vendor status', 'status'), C_('reason', 'Consequence'), C_('oral', 'Approved orally by'), C_('written', 'Written record'), C_('documents', 'Vendor documents', 'num'), C_('total', 'Value', 'money')], rows: rows };
  },
  inspection: function (f) {
    var items = dtItemsById_(), rows = [];
    Store.find('purchase.goods_receipt', function (g) { return f.inP(g.received_on) && (!f.vendor || g.vendor_party_id === f.vendor); }).forEach(function (g) {
      Store.find('purchase.grn_line', function (l) { return l.goods_receipt_id === g.id && (l.checklist_id || l.outcome || dtNum_(l.rejected_qty) > 0); }).forEach(function (l) {
        var cl = l.checklist_id ? Store.get('mdm.item_checklist', l.checklist_id) : null;
        var bad = Store.find('purchase.grn_check', function (c) { return c.grn_line_id === l.id && (c.grade ? c.grade !== 'good' : c.result !== 'ok'); });   // Drop 17.9: acceptable and rejected points
        rows.push({ grn: g.grn_no, date: g.received_on, vendor: dtParty_(g.vendor_party_id).name, item: (items[l.item_id] || {}).name, version: cl ? 'v' + cl.version_no : '', outcome: l.outcome || l.inspection, grade: { good: 'Good', acceptable: 'Acceptable', rejected: 'Rejected' }[l.check_grade] || '',
          failed: bad.map(function (c) { return c.parameter + ' ' + c.observed + ' (' + (c.grade || c.result) + ')'; }).join('; '), rejected: dtNum_(l.rejected_qty), deviation: l.deviation_reason ? l.deviation_reason + ' · ' + dtUserName_(l.deviation_by) : '' });
      });
    });
    return { columns: [C_('grn', 'Received note'), C_('date', 'Date', 'date'), C_('vendor', 'Vendor'), C_('item', 'Item'), C_('version', 'Checklist'), C_('outcome', 'Outcome', 'status'), C_('grade', 'Grade'), C_('failed', 'Not good'), C_('rejected', 'Rejected', 'num'), C_('deviation', 'Deviation accepted')], rows: rows };
  },
  sampling: function (f) {
    var items = dtItemsById_();
    var rows = Store.find('purchase.lab_sample', function (s) { return f.inP(s.created_at) && (!f.vendor || s.vendor_party_id === f.vendor) && (!f.status || s.status === f.status); }).map(function (s) {
      var g = Store.get('purchase.goods_receipt', s.goods_receipt_id) || {};
      return { code: s.sample_code, date: s.created_at, grn: g.grn_no, vendor: dtParty_(s.vendor_party_id).name, item: (items[s.item_id] || {}).name, decision: s.decision, reason: s.decision_reason || '', chance: s.probability === '' ? null : Math.round(dtNum_(s.probability) * 1000) / 10, status: s.status, verdict: s.verdict || '' };
    });
    return { columns: [C_('code', 'Sample'), C_('date', 'Decided', 'date'), C_('grn', 'Received note'), C_('vendor', 'Vendor'), C_('item', 'Item'), C_('decision', 'Decision', 'status'), C_('reason', 'Why'), C_('chance', 'Chance %', 'pct'), C_('status', 'Status', 'status'), C_('verdict', 'Result', 'status')], rows: rows };
  },
  lab_pending: function (f, user) {
    var items = dtItemsById_(), tat = dtPSetting_(user, 'sampling.tat_days', 7);
    var rows = Store.find('purchase.lab_sample', function (s) { return ['dispatched', 'at_lab'].indexOf(s.status) >= 0 && (!f.vendor || s.vendor_party_id === f.vendor); }).map(function (s) {
      var since = s.received_at || s.collected_at, days = since ? Math.floor((dtDay_() - dtDay_(since)) / 864e5) : 0;
      return { code: s.sample_code, vendor: dtParty_(s.vendor_party_id).name, item: (items[s.item_id] || {}).name, status: s.status, since: since, days: days, due: s.due_on || '', overdue: days > tat ? 'yes' : '' };
    }).sort(function (a, b) { return b.days - a.days; });
    return { columns: [C_('code', 'Sample'), C_('vendor', 'Vendor'), C_('item', 'Item'), C_('status', 'Status', 'status'), C_('since', 'Since', 'date'), C_('days', 'Days', 'num'), C_('due', 'Due', 'date'), C_('overdue', 'Overdue', 'status')], rows: rows };
  },
  stock_position: function (f) {
    var items = dtItemsById_(), rows = [];
    Store.find('purchase.stock_count', function (c) { return c.status === 'committed' && f.inP(c.count_date); }).forEach(function (c) {
      Store.find('purchase.stock_count_line', function (l) { return l.stock_count_id === c.id && dtBool_(l.counted); }).forEach(function (l) {
        var it = items[l.item_id] || {};
        rows.push({ date: c.count_date, item: it.name, unit: it.base_uom, opening: dtNum_(l.opening_qty), receipts: dtNum_(l.receipts_qty), issues: dtNum_(l.issues_qty), closing: dtNum_(l.closing_qty), usage: dtNum_(l.implied_usage), flags: String(l.flags || '').replace(/_/g, ' ') });
      });
    });
    rows.sort(function (a, b) { return dtDay_(b.date) - dtDay_(a.date) || String(a.item).localeCompare(String(b.item)); });
    return { columns: [C_('date', 'Day', 'date'), C_('item', 'Item'), C_('unit', 'Unit'), C_('opening', 'Opening', 'num'), C_('receipts', 'Received', 'num'), C_('issues', 'Given', 'num'), C_('closing', 'Closing', 'num'), C_('usage', 'Used (worked out)', 'num'), C_('flags', 'Flags')], rows: rows };
  },
  count_compliance: function (f, user) {
    var rows = [], loc = dtMainStore_(user);
    // pass 8: days are counted from the first day-end count of the main store; before, every day of the period (from the year 2000 if asked,
    // or every day when day-end counting is not used at all) read Missed
    var first = Store.find('purchase.stock_count', function (x) { return x.location_id === loc; }).reduce(function (m, x) { var d = dtDay_(x.count_date); return !m || d < m ? d : m; }, null);
    for (var d = first ? new Date(Math.max(f.from, first)) : dtAddDays_(f.to, 1); d <= f.to; d = dtAddDays_(d, 1)) {
      var day = dtDay_(d), c = Store.find('purchase.stock_count', function (x) { return x.location_id === loc && dtDay_(x.count_date).getTime() === day.getTime(); })[0];
      var lines = c ? Store.find('purchase.stock_count_line', function (l) { return l.stock_count_id === c.id; }) : [];
      var adj = c ? Store.find('purchase.stock_adjustment', function (a) { return lines.some(function (l) { return l.id === a.stock_count_line_id; }); }).length : 0;
      rows.push({ date: day, status: c ? c.status : 'missed', late: c && dtBool_(c.late) ? 'yes' : '', escalated: c && c.escalated_at ? 'yes' : '', flagged: lines.filter(function (l) { return l.flags; }).length,
        notCounted: lines.filter(function (l) { return !dtBool_(l.counted); }).length, corrections: adj, by: c ? dtUserName_(c.submitted_by) : '' });
    }
    return { columns: [C_('date', 'Day', 'date'), C_('status', 'Status', 'status'), C_('late', 'Late', 'status'), C_('escalated', 'Escalated', 'status'), C_('flagged', 'Flagged lines', 'num'), C_('notCounted', 'Not counted', 'num'), C_('corrections', 'Corrections after commit', 'num'), C_('by', 'Counted by')], rows: rows.reverse() };
  },
  dept_spend: function (f) {
    var by = {};
    Store.find('purchase.purchase_request', function (r) { return f.inP(r.request_date || r.created_at) && (!f.dept || r.department_code === f.dept); }).forEach(function (r) {
      var k = r.department_code || '—'; by[k] = by[k] || { dept: k, requests: 0, asked: 0, ordered: 0, open: 0 };
      by[k].requests++; if (['awaiting_approval', 'approved', 'acknowledged', 'deferred', 'part_done'].indexOf(r.status) >= 0) by[k].open++;
      dtReqLines_(r.id).forEach(function (l) {
        by[k].asked = Ledger.r2(by[k].asked + dtNum_(l.qty) * dtNum_(l.estimated_rate));
        Store.find('purchase.po_line', function (pl) { return pl.request_line_id === l.id; }).forEach(function (pl) { var o = Store.get('purchase.purchase_order', pl.purchase_order_id) || {}; if (['cancelled', 'draft'].indexOf(o.status) < 0) by[k].ordered = Ledger.r2(by[k].ordered + dtNum_(pl.qty) * dtNum_(pl.net_rate)); });
      });
    });
    var names = {}; Store.all('mdm.department').forEach(function (d) { names[d.code] = d.name; });
    return { columns: [C_('dept', 'Department'), C_('requests', 'Requests', 'num'), C_('open', 'Still open', 'num'), C_('asked', 'Asked (estimate)', 'money'), C_('ordered', 'Ordered', 'money')], rows: Object.keys(by).map(function (k) { var x = by[k]; x.dept = names[k] ? k + ' · ' + names[k] : k; return x; }) };
  },
  exceptions: function (f) {
    var items = dtItemsById_(), rows = [];
    Store.find('purchase.purchase_order', function (o) { return f.inP(o.po_date) && ['cancelled'].indexOf(o.status) < 0 && (!f.vendor || o.vendor_party_id === f.vendor); }).forEach(function (o) {
      var nc = dtPoLines_(o.id).filter(function (l) { var rl = l.request_line_id && Store.get('purchase.purchase_request_line', l.request_line_id); return (rl && rl.line_kind === 'non_catalogue') || (items[l.item_id] || {}).catalogue_status === 'temporary'; });
      if (o.track !== 'spot' && o.track !== 'emergency' && !nc.length) return;
      rows.push({ no: o.po_no, date: o.po_date, vendor: dtParty_(o.vendor_party_id).name, kind: o.track === 'spot' || o.track === 'emergency' ? TRACK_NAMES_[o.track] : 'Not in the catalogue', reason: o.track_reason || nc.map(function (l) { return (items[l.item_id] || {}).name; }).join(', '), status: o.status, total: dtNum_(o.total_value) });
    });
    return { columns: [C_('no', 'Order'), C_('date', 'Date', 'date'), C_('vendor', 'Vendor'), C_('kind', 'Exception', 'status'), C_('reason', 'Why / what'), C_('status', 'Status', 'status'), C_('total', 'Value', 'money')], rows: rows };
  },
  tds: function (f) {
    var rows = [];
    var src = Store.find('purchase.supplier_bill', function (b) { return b.status === 'posted' && dtNum_(b.tds_amount) > 0 && f.inP(b.vendor_bill_date) && (!f.vendor || b.vendor_party_id === f.vendor); })
      .map(function (b) { return { party: b.vendor_party_id, doc: b.vendor_bill_no + ' (' + b.bill_no + ')', date: b.vendor_bill_date, tc: b.tds_tax_code_id, value: dtNum_(b.taxable_value), base: dtNum_(b.tds_base), rate: dtNum_(b.tds_rate), amount: dtNum_(b.tds_amount) }; })
      .concat(Store.find('purchase.landed_cost', function (b) { return b.status === 'posted' && dtNum_(b.tds_amount) > 0 && f.inP(b.vendor_bill_date) && (!f.vendor || b.charge_party_id === f.vendor); })
      .map(function (b) { return { party: b.charge_party_id, doc: b.vendor_bill_no + ' (' + b.lc_no + ')', date: b.vendor_bill_date, tc: b.tds_tax_code_id, value: dtNum_(b.amount), base: dtNum_(b.tds_base), rate: dtNum_(b.tds_rate), amount: dtNum_(b.tds_amount) }; }))
      .concat(Store.find('fin.voucher', function (b) { return b.kind === 'expense_bill' && b.status === 'posted' && dtNum_(b.tds_amount) > 0 && f.inP(b.vendor_bill_date) && (!f.vendor || b.party_id === f.vendor); })
      .map(function (b) { var bs = dtNum_(b.tds_base) || dtNum_(b.taxable_value); return { party: b.party_id, doc: b.vendor_bill_no + ' (' + b.voucher_no + ')', date: b.vendor_bill_date, tc: b.tds_tax_code_id, value: dtNum_(b.taxable_value), base: bs, rate: bs ? Math.round(dtNum_(b.tds_amount) / bs * 10000) / 100 : 0, amount: dtNum_(b.tds_amount) }; }));
    src.forEach(function (x) {
      var pt = dtParty_(x.party), tc = dtTaxCode_(x.tc), d = new Date(x.date);
      rows.push({ section: dtTdsSectionOn_(tc, x.date), was: tc.old_section && dtTdsSectionOn_(tc, x.date) !== tc.old_section ? tc.old_section : '', vendor: pt.name, pan: pt.pan_last4 ? 'XXXXXX' + pt.pan_last4 : 'No PAN', doc: x.doc, date: x.date, month: Utilities.formatDate(d, 'Asia/Kolkata', 'MMM yyyy'),
        deposit: Utilities.formatDate(new Date(d.getFullYear(), d.getMonth() + 1, d.getMonth() === 2 ? 30 : 7), 'Asia/Kolkata', 'yyyy-MM-dd'), value: x.value, base: x.base, rate: x.rate, amount: x.amount });
    });
    rows.sort(function (a, b) { return String(a.section).localeCompare(String(b.section)) || new Date(a.date) - new Date(b.date); });
    return { columns: [C_('section', 'Section'), C_('was', 'Was'), C_('vendor', 'Vendor'), C_('pan', 'PAN'), C_('doc', 'Bill'), C_('date', 'Date', 'date'), C_('month', 'Month'), C_('deposit', 'Deposit by', 'date'), C_('value', 'Bill value', 'money'), C_('base', 'Taxed on', 'money'), C_('rate', 'Rate %', 'num'), C_('amount', 'TDS', 'money')], rows: rows,
      note: 'Deposit by the 7th of the next month (30 April for March). From 1 April 2026 the sections are rows of section 393 of the Income-tax Act 2025 and the quarterly statement is Form 140 (was 26Q); bills dated before then keep their 1961 section. Check against the return before filing.' };
  },
  debit_notes: function (f) {
    var rows = Store.find('purchase.debit_note', function (d) { return f.inP(d.debit_date) && (!f.vendor || d.vendor_party_id === f.vendor) && (!f.status || d.status === f.status); }).map(function (d) {
      var b = Store.get('purchase.supplier_bill', d.supplier_bill_id) || {};
      return { no: d.debit_no, date: d.debit_date, vendor: dtParty_(d.vendor_party_id).name, kind: d.reason_kind, bill: b.vendor_bill_no || '', cn: d.vendor_credit_note_no || '', taxable: dtNum_(d.taxable_value), tax: dtNum_(d.tax_total), total: dtNum_(d.total_value), status: d.status };
    });
    return { columns: [C_('no', 'Debit note'), C_('date', 'Date', 'date'), C_('vendor', 'Vendor'), C_('kind', 'Reason', 'status'), C_('bill', 'Bill'), C_('cn', 'Vendor credit note'), C_('taxable', 'Value', 'money'), C_('tax', 'GST reduced', 'money'), C_('total', 'Total', 'money'), C_('status', 'Status', 'status')], rows: rows };
  },
  landed: function (f) {
    var rows = Store.find('purchase.landed_cost', function (x) { return f.inP(x.vendor_bill_date) && (!f.vendor || x.charge_party_id === f.vendor); }).map(function (x) {
      var grns = {}; Store.find('purchase.landed_cost_allocation', function (a) { return a.landed_cost_id === x.id; }).forEach(function (a) { grns[(Store.get('purchase.goods_receipt', a.goods_receipt_id) || {}).grn_no] = true; });
      return { no: x.lc_no, date: x.vendor_bill_date, kind: x.charge_kind, vendor: dtParty_(x.charge_party_id).name, bill: x.vendor_bill_no, grns: Object.keys(grns).join(', '), amount: dtNum_(x.amount), stock: dtNum_(x.to_stock), expense: dtNum_(x.to_expense), tax: dtNum_(x.tax_amount) };
    });
    return { columns: [C_('no', 'Entry'), C_('date', 'Bill date', 'date'), C_('kind', 'Charge', 'status'), C_('vendor', 'Vendor'), C_('bill', 'Bill'), C_('grns', 'Receipts'), C_('amount', 'Charge', 'money'), C_('stock', 'To stock', 'money'), C_('expense', 'To expense', 'money'), C_('tax', 'GST', 'money')], rows: rows };
  },
  quick: function (f) {
    var vkey = function (x) { return String(x || '').toUpperCase().replace(/[^A-Z0-9]+/g, ''); }, want = vkey(f.asset || f.vehicle), today = dtDay_();
    var qs = Store.find('purchase.quick_purchase', function (r) {
      return !r.deleted_at && f.inP(r.bill_date || r.created_at) && (!f.kind || r.kind === f.kind) && (!f.person || r.buyer_user_id === f.person) && (!f.status || r.status === f.status) && (!want || vkey(dtQuickAssetLabel_(r)).indexOf(want) >= 0);
    }), ids = {}, items = {};
    qs.forEach(function (r) { ids[r.id] = true; });
    Store.find('purchase.quick_purchase_line', function (l) { return ids[l.quick_purchase_id] && !l.deleted_at; }).forEach(function (l) {
      (items[l.quick_purchase_id] = items[l.quick_purchase_id] || []).push(l.description || (Store.get('mdm.item', l.item_id) || {}).name || '');
    });
    var rows = qs.map(function (r) {
      return { no: r.qp_no, date: r.bill_date || r.created_at, kind: r.kind, purpose: r.purpose_kind, asset: dtQuickAssetLabel_(r), person: dtUserName_(r.buyer_user_id), approver: dtUserName_(r.approver_user_id),
        items: (items[r.id] || []).join(', '), shop: r.shop_name || '', amount: dtNum_(r.amount), late: dtBool_(r.late) ? 'yes' : 'no', status: r.status,
        review: r.kind !== 'emergency' ? '' : r.reviewed_at ? 'Reviewed by ' + dtUserName_(r.reviewed_by) : dtQuickReviewLate_(r, today) ? 'Overdue since ' + dtYmd_(r.review_due) : r.review_due ? 'Due ' + dtYmd_(r.review_due) : '' };
    }).sort(function (a, b) { return String(a.no).localeCompare(String(b.no)); });
    return { columns: [C_('no', 'Number'), C_('date', 'Date', 'date'), C_('kind', 'Kind', 'status'), C_('purpose', 'What for', 'status'), C_('asset', 'Repaired'), C_('person', 'Bought by'),
      C_('approver', 'Approver'), C_('items', 'Items'), C_('shop', 'Shop'), C_('amount', 'Amount', 'money'), C_('late', 'Late bill', 'status'), C_('status', 'Status', 'status'), C_('review', 'Review')], rows: rows };
  },
  freight: function (f) {
    var rows = Store.find('purchase.freight_payment', function (x) { return f.inP(x.paid_at) && (!f.vendor || x.transporter_party_id === f.vendor) && (!f.status || x.status === f.status); }).map(function (x) {
      return { no: x.freight_no, date: x.paid_at, transporter: x.transporter_name, lr: x.lr_no, grn: (Store.get('purchase.goods_receipt', x.goods_receipt_id) || {}).grn_no, amount: dtNum_(x.amount),
        gst: dtNum_(x.gst_amount), gstMode: x.gst_mode === 'rcm' ? 'Reverse charge' : x.gst_mode === 'forward' ? 'On bill' : 'None', tds: dtNum_(x.tds_amount), tdsMode: x.tds_mode, paid: dtNum_(x.paid_amount), mode: x.mode, status: x.status };
    });
    return { columns: [C_('no', 'Number'), C_('date', 'Paid on', 'date'), C_('transporter', 'Transporter'), C_('lr', 'LR'), C_('grn', 'Goods received'), C_('amount', 'Freight', 'money'), C_('gstMode', 'GST'), C_('gst', 'GST amount', 'money'),
      C_('tdsMode', 'TDS', 'status'), C_('tds', 'TDS amount', 'money'), C_('paid', 'Paid', 'money'), C_('mode', 'Mode', 'status'), C_('status', 'Status', 'status')], rows: rows };
  },
  checks: function (f) {
    var names = dtNames_();
    var rows = Store.find('wf.check_record', function (x) { return f.inP(x.done_at) && (!f.vendor || x.party_id === f.vendor) && (!f.status || x.result === f.status); }).map(function (x) {
      var cl = Store.get('mdm.item_checklist', x.item_checklist_id) || {};
      return { date: x.done_at, event: x.kind, checklist: (cl.name || '') + ' v' + dtNum_(cl.version_no), ref: x.ref_no, party: x.party_id ? dtParty_(x.party_id).name : '', item: x.item_id ? (Store.get('mdm.item', x.item_id) || {}).name : '', by: names[x.done_by], status: x.result };
    });
    return { columns: [C_('date', 'Done', 'date'), C_('event', 'Event', 'status'), C_('checklist', 'Checklist'), C_('ref', 'Document'), C_('party', 'Party'), C_('item', 'Item'), C_('by', 'By'), C_('status', 'Result', 'status')], rows: rows };
  },
  // pstores: the purchase side only (sales and money received are in the Sales and Accounts apps)
  related: function (f, user) {
    var rel = dtRelatedParties_(user.companyId), rows = [];
    var add = function (date, kind, no, pid, amount) { if (rel[pid] && f.inP(date) && (!f.vendor || pid === f.vendor)) rows.push({ date: date, entity: rel[pid].name, relation: rel[pid].relation, kind: kind, no: no, amount: amount }); };
    Store.find('purchase.supplier_bill', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.vendor_bill_date, 'Purchase', x.vendor_bill_no, x.vendor_party_id, dtNum_(x.total_value)); });
    Store.find('purchase.debit_note', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.debit_date, 'Debit note', x.debit_no, x.vendor_party_id, -dtNum_(x.total_value)); });
    Store.find('fin.payment', function (x) { return x.status === 'posted'; }).forEach(function (x) { add(x.payment_date, 'Money paid', x.payment_no, x.party_id, dtNum_(x.amount)); });
    rows.sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
    return { columns: [C_('date', 'Date', 'date'), C_('entity', 'Group entity'), C_('relation', 'Relation', 'status'), C_('kind', 'Transaction'), C_('no', 'Number'), C_('amount', 'Amount', 'money')], rows: rows };
  },
  /**
   * Purchase & Stores app (Task 7): 10.30 Input GST by bill. One row per posted supplier bill, debit note (as minus), freight and
   * charges, freight paid on arrival and quick purchase (pass 6) that carries input GST, from the input tax lines of its journal (fin.journal_tax_line).
   * ITC blocked: lines whose item category has its credit blocked (s.17(5)), or tax lines marked blocked or ineligible.
   * Matched with GSTR-2B: a GSTR-2B line linked to the journal; Not checked when GSTR-2B for the document's own month was never brought in.
   * Credit on reverse-charge documents (GSTR-3B 4(A)(3)) has its own column, apart from all other credit (4(A)(5)).
   */
  input_gst: function (f) {
    var byLine = {}, tax = {}, st = {}, linked = {}, months = {}, rows = [], blockedCat = {};
    Store.find('fin.journal_tax_line', function (t) { return t.direction === 'input' && ['igst', 'cgst', 'sgst', 'cess'].indexOf(t.component) >= 0; }).forEach(function (t) { byLine[t.journal_line_id] = t; });
    if (Object.keys(byLine).length) Store.find('fin.journal_line', function (l) { return !!byLine[l.id]; }).forEach(function (l) {
      var t = byLine[l.id], e = tax[l.journal_entry_id] = tax[l.journal_entry_id] || { igst: 0, cgst: 0, sgst: 0, cess: 0, flagged: 0, pos: '', gstin: '' };
      e[t.component] = Ledger.r2(e[t.component] + dtNum_(t.tax_amount));
      if (t.itc_eligibility === 'blocked' || t.itc_eligibility === 'ineligible') e.flagged = Ledger.r2(e.flagged + dtNum_(t.tax_amount));
      e.pos = e.pos || String(t.place_of_supply || ''); e.gstin = e.gstin || String(t.party_gstin || '');
    });
    Store.all('mdm.gst_state').forEach(function (x) { st[x.code] = x.name; });
    if (Config.has('fin.gst2b_line')) Store.find('fin.gst2b_line', function (l) { return !l.deleted_at; }).forEach(function (l) { if (l.journal_entry_id) linked[l.journal_entry_id] = true; months[String(l.period)] = true; });
    var blockedOf = function (lines) { return Ledger.r2(lines.reduce(function (s, l) {
      var it = Store.get('mdm.item', l.item_id) || {}, k = it.item_category_id || '';
      if (!(k in blockedCat)) blockedCat[k] = !!k && dtBool_(dtCategoryField_(k, 'itc_blocked'));
      return s + (blockedCat[k] ? dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.igst) + Ledger.r2(dtNum_(l.taxable_value) * dtNum_(dtTaxCode_(l.tax_code_id).cess_rate) / 100) : 0); }, 0)); };   // cess from the line's tax code
    var add = function (date, doc, partyId, partyName, gstin, je, taxable, sign, blocked, rcm) {
      var e = tax[je]; if (!e || !f.inP(date) || (f.vendor && partyId !== f.vendor)) return;
      var g = { igst: Ledger.r2(sign * e.igst), cgst: Ledger.r2(sign * e.cgst), sgst: Ledger.r2(sign * e.sgst), cess: Ledger.r2(sign * e.cess) }, all = Ledger.r2(g.igst + g.cgst + g.sgst + g.cess);
      if (!all) return;
      var bl = Ledger.r2(sign * (blocked || e.flagged)), ym = Utilities.formatDate(dtDay_(date), 'Asia/Kolkata', 'yyyy-MM');
      rows.push({ date: date, doc: doc + (rcm ? ' (reverse charge)' : ''), vendor: partyName || (partyId ? dtParty_(partyId).name : ''), gstin: gstin || e.gstin, pos: e.pos ? e.pos + ' ' + (st[e.pos] || '') : '',
        taxable: Ledger.r2(sign * dtNum_(taxable)), igst: g.igst, cgst: g.cgst, sgst: g.sgst, cess: g.cess, eligible: rcm ? 0 : Ledger.r2(all - bl), eligibleRcm: rcm ? Ledger.r2(all - bl) : 0, blocked: bl, matched: !months[ym] ? 'app.not_checked' : linked[je] ? 'yes' : 'no' });
    };
    var bills = {};
    Store.find('purchase.supplier_bill', function (b) { return b.status === 'posted' && b.journal_entry_id; }).forEach(function (b) { bills[b.id] = b; });
    var billLines = {}; Store.find('purchase.bill_line', function (l) { return !!bills[l.supplier_bill_id]; }).forEach(function (l) { (billLines[l.supplier_bill_id] = billLines[l.supplier_bill_id] || []).push(l); });
    Object.keys(bills).forEach(function (id) { var b = bills[id]; add(b.vendor_bill_date, 'Supplier bill ' + b.vendor_bill_no + ' (' + b.bill_no + ')', b.vendor_party_id, '', b.vendor_gstin, b.journal_entry_id, b.taxable_value, 1, blockedOf(billLines[id] || []), dtBool_(b.reverse_charge)); });
    var dns = Store.find('purchase.debit_note', function (d) { return d.status === 'posted' && d.journal_entry_id; }), dnIds = {}, dnLines = {};
    dns.forEach(function (d) { dnIds[d.id] = true; });
    Store.find('purchase.debit_note_line', function (l) { return !!dnIds[l.debit_note_id]; }).forEach(function (l) { (dnLines[l.debit_note_id] = dnLines[l.debit_note_id] || []).push(l); });
    dns.forEach(function (d) { var b = Store.get('purchase.supplier_bill', d.supplier_bill_id) || {}; add(d.debit_date, 'Debit note ' + d.debit_no, d.vendor_party_id, '', b.vendor_gstin, d.journal_entry_id, d.taxable_value, -1, blockedOf(dnLines[d.id] || []), dtBool_(b.reverse_charge)); });
    var fps = Store.find('purchase.freight_payment', function (x) { return x.status === 'posted' && x.journal_entry_id; }), byFreight = {};
    fps.forEach(function (x) { if (x.landed_cost_id) byFreight[x.landed_cost_id] = true; add(x.paid_at, 'Freight paid on arrival, LR ' + x.lr_no + ' (' + x.freight_no + ')', x.transporter_party_id, x.transporter_name, '', x.journal_entry_id, x.amount, 1, 0, x.gst_mode === 'rcm'); });
    Store.find('purchase.landed_cost', function (x) { return x.status === 'posted' && x.journal_entry_id && !byFreight[x.id]; }).forEach(function (x) { add(x.vendor_bill_date, 'Freight and charges ' + x.vendor_bill_no + ' (' + x.lc_no + ')', x.charge_party_id, '', '', x.journal_entry_id, x.amount, 1, 0, false); });
    // pass 6: spot and emergency purchases carry input GST when the shop's GSTIN and a tax invoice are given (quick.account); one not repaid
    // takes it back in its reversing journal (dtQuickNoRepayLines_), shown as a minus. Before, they were left out, so the list fell short of the books.
    Store.find('purchase.quick_purchase', function (q) { return !q.deleted_at && q.journal_entry_id; }).forEach(function (q) {
      var tv = Ledger.r2(dtNum_(q.amount) - dtNum_(q.gst_amount)), doc = 'Quick purchase ' + (q.bill_no || '') + ' (' + q.qp_no + ')';
      add(q.bill_date || q.accounted_at, doc, '', q.shop_name || '', q.shop_gstin || '', q.journal_entry_id, tv, 1, 0, false);
      if (q.repay_way === 'none' && q.repay_journal_id) add(q.repaid_at || q.bill_date, doc + ': not repaid', '', q.shop_name || '', q.shop_gstin || '', q.repay_journal_id, tv, -1, 0, false);
    });
    rows.sort(function (a, b) { return dtDay_(a.date) - dtDay_(b.date) || String(a.doc).localeCompare(String(b.doc)); });
    return { columns: [C_('date', 'Date', 'date'), C_('doc', 'Document'), C_('vendor', 'Vendor'), C_('gstin', 'Vendor GSTIN'), C_('pos', 'Place of supply'), C_('taxable', 'Taxable value', 'money'),
      C_('igst', 'IGST', 'money'), C_('cgst', 'CGST', 'money'), C_('sgst', 'SGST', 'money'), C_('cess', 'Cess', 'money'), C_('eligible', 'ITC eligible', 'money'), C_('eligibleRcm', 'ITC eligible, reverse charge', 'money'), C_('blocked', 'ITC blocked', 'money'), C_('matched', 'Matched with GSTR-2B', 'status')], rows: rows,
      note: 'ITC eligible adds up to GSTR-3B 4(A)(5) All other ITC; ITC eligible, reverse charge to 4(A)(3) Inward supplies liable to reverse charge; ITC blocked (item categories with credit blocked, s.17(5)) goes in 4(B)(1). Matched with GSTR-2B shows Not checked while GSTR-2B for the document\'s month has not been brought in, which is done in the Accounts app. Check against the portal before filing.' };
  },
  jobwork: function (f) {
    var items = dtItemsById_(), rows = [], today = dtDay_();
    Store.find('purchase.job_work_challan', function (c) { return f.inP(c.challan_date) && (!f.vendor || c.job_worker_party_id === f.vendor) && (!f.status || c.status === f.status); }).forEach(function (c) {
      dtJobLines_(c.id).forEach(function (l) {
        var left = dtJobLeft_(l);
        rows.push({ no: c.challan_no, date: c.challan_date, worker: dtParty_(c.job_worker_party_id).name, item: (items[l.item_id] || {}).name, sent: dtNum_(l.qty_sent), used: dtNum_(l.qty_consumed), back: dtNum_(l.qty_returned), lost: dtNum_(l.qty_scrap), out: left,
          value: Ledger.r2(dtNum_(l.value) * left / (dtNum_(l.qty_sent) || 1)), due: c.return_due, days: left > 0 ? Math.round((dtDay_(c.return_due) - today) / 86400000) : null, status: c.status });
      });
    });
    return { columns: [C_('no', 'Challan'), C_('date', 'Date', 'date'), C_('worker', 'Job worker'), C_('item', 'Material'), C_('sent', 'Sent', 'num'), C_('used', 'Used', 'num'), C_('back', 'Back', 'num'), C_('lost', 'Lost', 'num'), C_('out', 'Still out', 'num'),
      C_('value', 'Value still out', 'money'), C_('due', 'Due back', 'date'), C_('days', 'Days left', 'num'), C_('status', 'Status', 'status')], rows: rows };
  }
};
/** Drop 23: the people who bought quick purchases, for the register's Bought by filter. */
function dtQuickRegPeople_(user) {
  if (!Config.has('purchase.quick_purchase')) return [];
  var seen = {};
  Store.find('purchase.quick_purchase', function (r) { return r.company_id === user.companyId && !r.deleted_at; }).forEach(function (r) { seen[r.buyer_user_id] = true; });
  return Object.keys(seen).map(function (id) { return { id: id, name: dtUserName_(id) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
}
