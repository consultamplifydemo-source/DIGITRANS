/**
 * DigiTrans Finance: the direct sales bill, bills, approvals and receipts.
 * finance: there are no sales orders, deliveries or stock here. A bill is typed with its customer, lines and GST (invoices.direct),
 * posted as the full system posts an order bill (dtInvoicePost_); receipts settle bills oldest first.
 */
var SALES_ACTIONS = {
  'approvals.list': { p: 'wf.approval_request.view', fn: apiApprovals_ },
  'approvals.decide': { any: ['wf.approval_request.approve', 'mdm.party.expiry_exception'], fn: apiApprovalDecide_ },   // the step's assignee is checked
  'invoices.list': { p: 'sales.invoice.view', fn: apiInvoices_ },
  'invoices.get': { p: 'sales.invoice.view', fn: apiInvoiceGet_ },
  'invoices.direct': { any: ['sales.invoice.create', 'sales.invoice.direct'], fn: function (p, u) { return apiInvoiceDirect_(p, u); } },   // Drop 22: a bill without an order (Accounts)
  'invoices.directLookups': { any: ['sales.invoice.create', 'sales.invoice.direct'], fn: function (p, u) { return apiInvoiceDirectLookups_(p, u); } },
  'receipts.open': { p: 'fin.receipt.create', fn: apiReceiptsOpen_ },
  'receipts.create': { p: 'fin.receipt.create', fn: apiReceiptCreate_ },
  'receipts.list': { p: 'fin.receipt.view', fn: apiReceipts_ }
};

var LEVELS_ = ['L1', 'L2', 'L3', 'L4'];   // L1 is the highest authority

// ---------------------------------------------------------------- shared lookups
function dtParty_(partyId) { return Store.get('mdm.party', partyId) || {}; }
function dtCustomerByParty_(partyId) { return Store.find('mdm.customer', function (c) { return c.party_id === partyId; })[0] || null; }
function dtBillAddr_(partyId) {
  return Store.find('mdm.party_address', function (a) { return a.party_id === partyId && (a.address_kind === 'billing' || a.address_kind === 'registered'); })[0] || null;
}
function dtBranchState_(user) { var b = Store.get('mdm.branch', user.branchId) || Store.all('mdm.branch')[0]; return String(b.state_code || (Store.get('mdm.company', user.companyId) || {}).state_code); }
/** GST place of supply: 96 for a foreign address; else the address's state, the GSTIN's state, or the branch's. */
function dtPos_(user, addr, party) {
  addr = addr || {}; party = party || {};
  if (addr.country_code && addr.country_code !== 'IN') return '96';
  return String(addr.state_code || (party.gstin ? String(party.gstin).substr(0, 2) : '') || dtBranchState_(user));
}
/** Exports under a Letter of Undertaking go out without IGST (setting export.under_lut = yes). */
function dtExportLut_(user) { return String(Config.setting(user.companyId, 'export.under_lut', 'no')).toLowerCase() === 'yes'; }
function dtTaxCode_(id) { return Store.get('mdm.tax_code', id) || { gst_rate: 0, cess_rate: 0 }; }
function dtNum_(n) { return Number(n || 0); }
function dtAddDays_(d, n) { var x = new Date(d); x.setDate(x.getDate() + Number(n || 0)); return x; }
/** Price-list row for an item: {rate (before GST), mrp, inclusive} from the customer's list, else the Standard list. */
function dtPriceRow_(user, customer, item, qty, gstPct, uom, factor) {
  var lists = [];
  if (customer && customer.price_list_id) lists.push(customer.price_list_id);
  var std = Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId && dtNameIs_(x.name, 'Standard'); })[0] || Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId; })[0];
  if (std && lists.indexOf(std.id) < 0) lists.push(std.id);
  // Drop 9.2.1: a rate for the line's own unit wins; otherwise the base-unit rate × factor (a row in a unit the item does not have counts as base)
  var f = factor || 1, other = uom && uom !== item.base_uom && f !== 1 ? uom : '';
  var unitOf = function (x) { return x.uom_code && x.uom_code !== item.base_uom && dtUomFactor_(item, x.uom_code) != null ? x.uom_code : ''; };
  for (var i = 0; i < lists.length; i++) {
    var all = Store.find('mdm.price_list_item', function (x) { return x.price_list_id === lists[i] && x.item_id === item.id; });
    var pick = function (u, q) { return all.filter(function (x) { return unitOf(x) === u && dtNum_(x.min_qty) <= Math.max(1, q); }).sort(function (a, b) { return dtNum_(b.min_qty) - dtNum_(a.min_qty); }); };
    var rows = other ? pick(other, qty) : [], mul = 1;
    if (!rows.length) { rows = pick('', qty * f); mul = f; }
    if (rows.length) {
      var pl = Store.get('mdm.price_list', lists[i]) || {}, inc = dtBool_(pl.tax_inclusive), r = dtNum_(rows[0].rate) * mul;
      return { rate: inc ? r / (1 + gstPct / 100) : r, mrp: rows[0].mrp === '' || rows[0].mrp == null ? null : dtNum_(rows[0].mrp) * mul };
    }
  }
  return null;
}
/**
 * Tax on an agreed line amount. Exclusive: the amount is the taxable value. Inclusive ("Include taxes in the final amount"):
 * the amount already holds the tax, which is taken out backwards so the line total stays exactly as agreed.
 */
function dtLineTax_(amount, inclusive, tc, intra, zero) {
  var gstR = zero ? 0 : dtNum_(tc.gst_rate), cessR = zero ? 0 : dtNum_(tc.cess_rate), amt = Ledger.r2(amount);
  if (!inclusive) { var g = dtGst_(amt, tc, intra, zero); g.taxable = amt; return g; }
  var taxable = Ledger.r2(amt / (1 + (gstR + cessR) / 100)), total = Ledger.r2(amt - taxable);
  var cess = Ledger.r2(taxable * cessR / 100), gst = Ledger.r2(total - cess);
  var t = { rate: gstR, taxable: taxable, cess: cess, cgst: 0, sgst: 0, igst: 0, total: total };
  if (intra) { t.cgst = Ledger.r2(gst / 2); t.sgst = Ledger.r2(gst - t.cgst); } else t.igst = gst;
  return t;
}
function dtR4_(n) { return Math.round(Number(n) * 10000) / 10000; }
/** GST on a taxable value: CGST+SGST inside the branch's state, IGST across states. */
function dtGst_(taxable, taxCode, intra, zeroRated) {
  var rate = zeroRated ? 0 : dtNum_(taxCode.gst_rate), cessRate = zeroRated ? 0 : dtNum_(taxCode.cess_rate);
  var t = { rate: rate, cgst: 0, sgst: 0, igst: 0, cess: Ledger.r2(taxable * cessRate / 100) };
  if (intra) { t.cgst = Ledger.r2(taxable * rate / 200); t.sgst = Ledger.r2(taxable * rate / 200); } else t.igst = Ledger.r2(taxable * rate / 100);
  t.total = Ledger.r2(t.cgst + t.sgst + t.igst + t.cess);
  return t;
}

// ---------------------------------------------------------------- credit
/** Over the credit limit (own or shared), on hold or overdue: the reason, else null. o: {id, customer_party_id, total_value, credit_check}. */
/** Returns a reason string when the order must wait for Accounts, else null. */
function dtCreditCheck_(user, o) {
  if (user.modules.X10 === false || Config.setting(user.companyId, 'credit.check', 'enforce') === 'off') return null;
  if (o.credit_check === 'overridden') return null;
  var cust = dtCustomerByParty_(o.customer_party_id) || {};
  if (cust.credit_status === 'on_hold' || cust.credit_status === 'blocked') return 'Customer is ' + cust.credit_status.replace('_', ' ') + ' by Accounts';
  var term = Store.get('mdm.payment_term', cust.payment_term_id) || { days: 0 };
  var limit = dtNum_(cust.credit_limit);
  // finance: no sales orders here, so nothing unbilled uses up the limit; what is due and this bill do
  var ex = dtCustExposure_(o.customer_party_id), open = ex.open, due = ex.due;
  var exposure = Ledger.r2(due + dtNum_(o.total_value));
  // Drop 17.8: a shared credit limit covers all its customers together; the customer's own limit counts too when it has one
  var grp = dtCreditGroupOf_(cust);
  if (grp) {
    var gl = dtNum_(grp.credit_limit), gx = Ledger.r2(dtCreditGroupUsed_(grp.id, o.id).used + dtNum_(o.total_value));
    if (gx > gl + 0.005) return 'Over the shared credit limit of ' + grp.name + ': ₹' + gx.toFixed(2) + ' against ₹' + gl.toFixed(2);
    if (limit && exposure > limit + 0.005) return 'Over the credit limit: ₹' + exposure.toFixed(2) + ' against ₹' + limit.toFixed(2);
  } else {
    if (!limit && dtNum_(term.days) === 0 && due <= 0.005) return null;   // cash customer with nothing outstanding
    if (exposure > limit + 0.005) return 'Over the credit limit: ₹' + exposure.toFixed(2) + ' against ₹' + limit.toFixed(2);
  }
  var company = Store.get('mdm.company', user.companyId) || {};
  var grace = dtNum_(company.credit_grace_days), today = dtDay_();
  var late = open.filter(function (x) { return dtNum_(x.balance) > 0.005 && dtAddDays_(x.due_date, grace) < today; });
  if (late.length) return late.length + ' bill(s) overdue beyond ' + grace + ' days';
  return null;
}

// ---------------------------------------------------------------- approvals
/** The right that decides each kind of approval (others: wf.approval_request.approve). */
var APPROVAL_RIGHT_ = { document_waiver: 'mdm.party.waive', document_expiry: 'mdm.party.expiry_exception' };
function dtApprovers_(user, tt, need, dept) {
  var company = Store.get('mdm.company', user.companyId);
  var people = Store.find('mdm.user', function (u) { return u.status === 'active' && u.id !== user.id; }).map(function (u) { return { u: u, c: Auth.context(u, company, '') }; });
  var depOf = {}; Store.all('mdm.role').forEach(function (r) { depOf[r.code] = r.department_code; });
  var perm = APPROVAL_RIGHT_[tt.code] || 'wf.approval_request.approve';
  var ok = people.filter(function (x) {
    if (!x.c.can(perm)) return false;
    if (tt.kind === 'decision') return true;
    if (String(need).indexOf('R:') === 0) return x.c.roles.indexOf(need.slice(2)) >= 0;   // a role tier, such as the General Manager
    if (String(need).indexOf('U:') === 0) return x.u.id === need.slice(2);                  // a named person, such as a department head
    return LEVELS_.indexOf(x.c.level) <= LEVELS_.indexOf(need) && x.c.roles.some(function (r) { return depOf[r] === dept; });
  });
  if (tt.code === 'document_expiry') { var lv = dtDxLevels_(user); ok = ok.filter(function (x) { return lv.indexOf(x.c.level) >= 0; }); }   // Drop 17.2: levels named in the setting
  if (!ok.length) ok = people.filter(function (x) { return x.c.level === 'L1' && x.c.can(perm); });
  // the DigiTrans account only steps in when nobody at the client can
  var client = ok.filter(function (x) { return !x.c.isDigiTrans; });
  return (client.length ? client : ok);
}
/**
 * Raise an approval for any document. doc: {table, id, no, total, hash, link, to?}. need = the authority level required (limit types).
 * Drop 23: doc.to = [user ids] names the approvers outright (a spot or emergency purchase goes to the one senior the buyer named),
 * skipping the search by right and level.
 */
function dtRaiseApprovalFor_(tx, user, tt, doc, value, need, dept, reason) {
  if (!tt) throw new DtError('setup', 'Approval type missing');
  var company = doc.to ? Store.get('mdm.company', user.companyId) : null;
  var who = doc.to ? doc.to.map(function (id) { var u = Store.get('mdm.user', id); return u ? { u: u, c: Auth.context(u, company, '') } : null; }).filter(Boolean) : dtApprovers_(user, tt, need, tt.department_code || dept);
  if (!who.length) throw new DtError('setup', 'Nobody can approve this yet. Ask your administrator to give someone the approve right.');
  var rule = need ? Store.find('mdm.authority_rule', function (r) { return r.transaction_type_id === tt.id && (String(need).indexOf('R:') === 0 ? r.role_code === need.slice(2) : r.authority_level === need && !r.role_code); })[0] : null;
  var req = tx.insert('wf.approval_request', { transaction_type_id: tt.id, source_table: doc.table, source_id: doc.id, document_hash: doc.hash,
    value: value, unit: tt.limit_unit || 'amount', department_code: tt.department_code || dept, raised_by: user.id, authority_rule_id: rule ? rule.id : '',
    decision_right_ids: [], status: 'submitted', owner_self_action: false, submitted_at: new Date(), reason: reason || '' });
  var due = new Date(Date.now() + dtNum_(tt.response_hours || 24) * 3600000);
  who.forEach(function (x, i) {
    tx.insert('wf.approval_step', { approval_request_id: req.id, sequence: 1, part: doc.part || 'A', role_code: x.c.roles[0] || '', assignee_user_id: x.u.id, due_at: due });
    tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: x.u.id, channel: 'in_app', template: 'approval_waiting',
      body: tt.name + ': ' + doc.no + ' · ₹' + dtNum_(doc.total).toFixed(2) + (reason ? ' · ' + reason : ''), link: 'approvals', delivery_status: 'sent', sent_at: new Date() });
  });
  req._names = who.map(function (x) { return x.u.display_name; });
  return req;
}
function apiApprovals_(p, user) {
  var names = {}; Store.all('mdm.user', true).forEach(function (u) { names[u.id] = u.display_name; });
  var mine = Store.find('wf.approval_step', function (s) { return s.assignee_user_id === user.id && !s.decision; });
  return mine.map(function (s) {
    var r = Store.get('wf.approval_request', s.approval_request_id) || {}, tt = Store.get('mdm.transaction_type', r.transaction_type_id) || {};
    var view = dtApprovalSource_(r.source_table).view(r, user);
    return Object.assign({ stepId: s.id, version: s.version, kind: tt.code, title: tt.name, value: dtNum_(r.value), unit: r.unit, raisedBy: names[r.raised_by], at: r.submitted_at, due: s.due_at, recommend: s.part === 'R' }, view);
  }).filter(function (x) { return ['submitted', 'in_review'].indexOf((Store.get('wf.approval_request', Store.get('wf.approval_step', x.stepId).approval_request_id) || {}).status) >= 0; })
    .map(function (x) { var now = new Date(); x.waitDays = x.at ? Math.max(0, Math.floor((now - new Date(x.at)) / 864e5)) : 0; x.pastDue = !!(x.due && new Date(x.due) < now); return x; })   // Drop 19.53: how long it has waited
    .sort(function (a, b) { return new Date(a.at || 0) - new Date(b.at || 0); });   // the oldest first
}
function apiApprovalDecide_(p, user) {
  var s = Store.get('wf.approval_step', p.stepId);
  if (!s || s.assignee_user_id !== user.id) throw new DtError('no_access', 'msg.no_access');
  if (s.decision) throw new DtError('invalid', 'Already decided');
  var r = Store.get('wf.approval_request', s.approval_request_id);
  if (['submitted', 'in_review'].indexOf(r.status) < 0) throw new DtError('invalid', 'This request is already ' + dtWordOf_(r.status));
  if (r.raised_by === user.id) throw new DtError('sod', 'msg.own_approval');
  if (!user.can('wf.approval_request.approve') && !user.can('mdm.party.expiry_exception')) throw new DtError('no_access', 'msg.no_access');
  if (['approve', 'reject', 'return'].indexOf(p.decision) < 0) throw new DtError('invalid', 'Pick approve, reject or return');
  if (p.decision !== 'approve' && !String(p.comment || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'comment', message: 'Say why, so the sender can fix it' }]);
  var tt = Store.get('mdm.transaction_type', r.transaction_type_id);
  var out = {};
  var closeSteps = function (tx, now) {
    tx.update('wf.approval_step', s.id, { decision: p.decision, comment: p.comment || '', decided_at: now }, p.version);
    Store.find('wf.approval_step', function (x) { return x.approval_request_id === r.id && x.id !== s.id && !x.decision; }).forEach(function (x) {
      tx.update('wf.approval_step', x.id, { decision: 'noted', comment: 'Decided by ' + user.name, decided_at: now });
    });
  };
  // purchase requests and orders: their own module decides what approval means
  var src = dtApprovalSource_(r.source_table);
  Tx.run('approval_decide', user, function (tx) {
    var now = new Date();
    closeSteps(tx, now);
    out.result = src.decide(tx, user, r, p.decision, p.comment || '', now);
    tx.insert('wf.notification', { recipient_kind: 'user', recipient_id: r.raised_by, channel: 'in_app', template: 'approval_' + p.decision,
      body: tt.name + ' ' + (out.result.no || '') + ': ' + p.decision + (p.comment ? ' · ' + p.comment : ''), link: src.link, delivery_status: 'sent', sent_at: now });
  });
  return { result: out.result, waiting: apiApprovals_({}, user) };
}

// ---------------------------------------------------------------- bills
/**
 * Drop 22: the posting of a direct bill, inside its Tx.run. h: {pt, cust, pos, zero, date, term, eachLine(c)}; calc: [{l: {uom_code,
 * factor}, it, tc, q, taxable, g, rate, discount, desc}]. Inserts the bill and its lines, posts the journal (Dr customer / Cr sales, GST
 * per component, TCS, round-off), opens the open item due by the payment term and uses waiting credits. Returns the bill. Rupees only.
 */
function dtInvoicePost_(tx, user, h, calc) {
  var pt = h.pt, cust = h.cust, pos = h.pos, zero = h.zero, date = h.date, term = h.term;
  var taxable = Ledger.r2(calc.reduce(function (s, c) { return s + c.taxable; }, 0));
  var sum = { cgst: 0, sgst: 0, igst: 0, cess: 0 };
  calc.forEach(function (c) { ['cgst', 'sgst', 'igst', 'cess'].forEach(function (k) { sum[k] = Ledger.r2(sum[k] + c.g[k]); }); });
  var tax = Ledger.r2(sum.cgst + sum.sgst + sum.igst + sum.cess), gross = Ledger.r2(taxable + tax);
  var tcs = dtTcsFor_(user, pt, cust, calc);   // Drop 10.6: on the value with GST
  gross = Ledger.r2(gross + tcs.amount);
  var grand = Math.round(gross), round = Ledger.r2(grand - gross);
  var allZero = calc.every(function (c) { return !dtNum_(c.tc.gst_rate); });
  var inv = tx.insert('sales.invoice', { invoice_no: Numbers.next(tx, user, 'sales_invoice', date), invoice_type: pos === '96' ? 'export' : allZero ? 'bill_of_supply' : 'tax_invoice', invoice_date: date,
    customer_party_id: pt.id, billing_gstin: pt.gstin || '', place_of_supply: pos, reverse_charge: false, export_under_lut: zero,
    taxable_value: taxable, tax_total: tax, round_off: round, grand_total: grand, tcs_base: tcs.base || '', tcs_amount: tcs.amount || '', status: 'issued' });
  calc.forEach(function (c, i) {
    tx.insert('sales.invoice_line', { invoice_id: inv.id, line_no: i + 1, item_id: c.it.id, description: c.desc || c.it.name, hsn_sac: c.it.hsn_sac,
      qty: c.q, uom_code: c.l.uom_code, factor: dtLineF_(c.l), rate: c.rate, discount: c.discount, taxable_value: c.taxable, tax_code_id: c.tc.id,
      cgst: c.g.cgst, sgst: c.g.sgst, igst: c.g.igst, cess: c.g.cess });
    if (h.eachLine) h.eachLine(c);
  });
  // journal: Dr customer / Cr sales, GST output (one line per component and rate, each with its tax line) and round-off
  var jl = [{ ledger_id: cust.receivable_ledger_id || Ledger.setting(user, 'ledger.receivable_control'), debit: grand, party_id: pt.id, _recv: true },
    { ledger_id: Ledger.setting(user, 'ledger.sales'), credit: taxable }];
  var byRate = {};
  calc.forEach(function (c) {
    var k = c.tc.id; byRate[k] = byRate[k] || { tc: c.tc, taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, hsn: c.it.hsn_sac };
    var b = byRate[k]; b.taxable = Ledger.r2(b.taxable + c.taxable); ['cgst', 'sgst', 'igst', 'cess'].forEach(function (x) { b[x] = Ledger.r2(b[x] + c.g[x]); });
  });
  Object.keys(byRate).forEach(function (k) {
    var b = byRate[k];
    [['cgst', 'ledger.cgst_output', dtNum_(b.tc.gst_rate) / 2], ['sgst', 'ledger.sgst_output', dtNum_(b.tc.gst_rate) / 2], ['igst', 'ledger.igst_output', dtNum_(b.tc.gst_rate)], ['cess', 'ledger.cess_output', dtNum_(b.tc.cess_rate)]].forEach(function (x) {
      if (!b[x[0]]) return;
      jl.push({ ledger_id: Ledger.setting(user, x[1]), credit: b[x[0]], tax: { tax_code_id: k, component: x[0], direction: 'output', taxable_value: b.taxable, rate: x[2], place_of_supply: pos, party_gstin: pt.gstin || '', hsn_sac: b.hsn } });
    });
  });
  tcs.codes.forEach(function (x) { jl.push({ ledger_id: Ledger.setting(user, 'ledger.tcs_payable'), credit: x.amount, line_narration: 'TCS ' + (x.tc.section || '') + ' @ ' + x.rate + '%', tax: { tax_code_id: x.tc.id, component: 'tcs', direction: 'collected', taxable_value: x.base, rate: x.rate, party_gstin: pt.gstin || '' } }); });
  if (round > 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), credit: round });
  if (round < 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.round_off'), debit: -round });
  var je = Ledger.post(tx, user, { voucherType: 'sales', date: date, sourceTable: 'sales.invoice', sourceId: inv.id, module: 'C3', narration: 'Bill ' + inv.invoice_no + ' · ' + pt.name, lines: jl });
  tx.update('sales.invoice', inv.id, { journal_entry_id: je.id });
  var recvLine = je._lines.filter(function (l) { return l._recv; })[0]._line;
  var invOi = tx.insert('fin.open_item', { party_id: pt.id, side: 'receivable', kind: 'invoice', journal_line_id: recvLine.id, document_no: inv.invoice_no, document_date: date,
    due_date: dtAddDays_(date, dtNum_(term.days)), amount: grand, balance: grand, status: 'open' });
  dtUseWaitingCreditsR_(tx, user, pt.id, invOi, date);   // advances, credit notes and receipts on account
  return inv;
}

// ---------------------------------------------------------------- Drop 22: the direct sales bill
/**
 * A bill typed with its customer, lines and GST, with no order and no delivery. finance: always offered (this app keeps no stock and has no
 * orders); who: holders of sales.invoice.direct (the Accounts roles) or sales.invoice.create. It never moves stock, and a credit note on it
 * takes no goods back into stock.
 */
function dtDirectBillOn_(user) { return true; }
function dtDirectBillMay_(user) { return user.can('sales.invoice.create') || user.can('sales.invoice.direct'); }
function dtDirectBillGate_(user) { if (!dtDirectBillMay_(user)) throw new DtError('no_access', 'msg.no_access'); }
/** invoices.directLookups {probe}: customers and items for the form; probe only says it is offered (no reads). */
function apiInvoiceDirectLookups_(p, user) {
  dtDirectBillGate_(user);
  if (p.probe) return { on: true };
  var tax = {}, parties = {}; Store.all('mdm.party').forEach(function (x) { parties[x.id] = x; });
  return {
    branchState: dtBranchState_(user), myLimit: null, lut: dtExportLut_(user), inclusiveDefault: String(Config.setting(user.companyId, 'sales.prices_include_tax', 'no')) === 'yes',
    customers: Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status === 'active'; }).map(function (c) {
      var pt = parties[c.party_id] || {}, a = dtBillAddr_(c.party_id) || {};
      return { id: c.id, partyId: c.party_id, name: pt.name, city: a.city, state: a.country_code && a.country_code !== 'IN' ? '96' : a.state_code, credit: c.credit_status };
    }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }),
    items: Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && !i._archived && dtBool_(i.is_sold); }).map(function (i) {
      var t0 = Tax.forItem(i, new Date()), tc = t0.tc || {}, gst = dtNum_(tc.gst_rate), pct = gst + dtNum_(tc.cess_rate), pr = dtPriceRow_(user, null, i, 1, pct) || {};
      var units = dtItemUnits_(i).map(function (u) { var pu = u.factor === 1 ? pr : dtPriceRow_(user, null, i, 1, pct, u.uom, u.factor) || {}; u.rate = pu.rate == null ? null : dtR4_(pu.rate); u.mrp = pu.mrp == null ? null : pu.mrp; return u; });
      return { id: i.id, code: i.code, name: i.name, bc: dtItemBarcodes_(i).join(' '), uom: i.sales_uom || i.base_uom, base: i.base_uom, units: units, gst: gst, cess: dtNum_(tc.cess_rate), taxOk: !t0.error, taxError: t0.error || '',
        available: null, rate: pr.rate == null ? null : dtR4_(pr.rate), mrp: pr.mrp == null ? null : pr.mrp, floor: null };
    }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); })
  };
}
/**
 * invoices.direct {customerId, date, lines: [{itemId, description, qty, uom, rate, discount, amount?}], taxInclusive, lut} → {id, no}.
 * rate is per unit in the bill's terms (with GST when taxInclusive), discount a % off it; amount, when sent, is the agreed line total.
 * GST from Tax.forItem on the bill's date, by place of supply; the MRP is checked; over the credit limit (own or shared), on hold or
 * overdue is refused with the reason. Posted through dtInvoicePost_, as an order bill.
 */
function apiInvoiceDirect_(p, user) {
  dtDirectBillGate_(user);
  var cust = p.customerId ? Store.get('mdm.customer', p.customerId) : null;
  if (!cust || cust.company_id !== user.companyId || cust.status !== 'active') throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: 'Pick a customer' }]);
  if (cust.credit_status === 'blocked') throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: 'This customer is blocked by Accounts' }]);
  var pt = dtParty_(cust.party_id), pos = dtPos_(user, dtBillAddr_(cust.party_id) || {}, pt);
  var intra = pos === dtBranchState_(user), zero = pos === '96' && dtExportLut_(user) && p.lut !== false, inclusive = !!p.taxInclusive;
  var date = dtDay_(p.date || undefined), today = dtDay_();
  if (isNaN(date.getTime()) || date > today) throw new DtError('invalid', 'invalid', [{ field: 'date', message: 'Enter a date up to today' }]);
  var term = Store.get('mdm.payment_term', cust.payment_term_id) || { days: 0 }, errs = [], calc = [];
  if (!p.lines || !p.lines.length) errs.push({ field: 'lines', message: 'Add at least one item' });
  (p.lines || []).forEach(function (l, i) {
    var it = Store.get('mdm.item', l.itemId), f = 'line' + i, qty = dtNum_(l.qty), rate = dtNum_(l.rate), disc = dtNum_(l.discount);
    if (!it || it.company_id !== user.companyId || it.status !== 'active' || !dtBool_(it.is_sold)) { errs.push({ field: f, message: 'This item is not for sale' }); return; }
    var t = Tax.forItem(it, date); if (t.error) { errs.push({ field: f, message: t.error }); return; }
    if (!(qty > 0)) { errs.push({ field: f, message: it.name + ': enter a quantity above 0' }); return; }
    var un; try { un = dtLineUnit_(it, l.uom, it.sales_uom); } catch (e) { errs.push({ field: f, message: e.errors && e.errors[0] ? e.errors[0].message : String(e.message) }); return; }
    if (!dtWholeOk_(un.uom, qty)) { errs.push({ field: f, message: it.name + ': ' + un.uom + ' is counted in whole numbers' }); return; }
    if (isNaN(disc) || disc < 0 || disc >= 100) { errs.push({ field: f, message: it.name + ': discount must be 0 to 99%' }); return; }
    var hasAmt = l.amount !== undefined && l.amount !== null && l.amount !== '';
    var amt = hasAmt ? Ledger.r2(l.amount) : Ledger.r2(qty * rate * (1 - disc / 100));
    if (!(amt > 0)) { errs.push({ field: f, message: it.name + ': enter a price above 0' }); return; }
    var g = dtLineTax_(amt, inclusive, t.tc, intra, zero), full = rate > 0 ? Math.max(g.taxable, dtLineTax_(Ledger.r2(qty * rate), inclusive, t.tc, intra, zero).taxable) : g.taxable;   // the rate before discount, for the printed bill
    var pr = dtPriceRow_(user, cust, it, qty, dtNum_(t.tc.gst_rate) + dtNum_(t.tc.cess_rate), un.uom, un.factor);
    if (pr && pr.mrp != null && (g.taxable + g.total) / qty > pr.mrp + 0.005)
      { errs.push({ field: f, message: it.name + ': ₹' + ((g.taxable + g.total) / qty).toFixed(2) + ' with GST is above the MRP of ₹' + pr.mrp.toFixed(2) }); return; }
    calc.push({ l: { uom_code: un.uom, factor: un.factor }, it: it, tc: t.tc, q: qty, taxable: g.taxable, g: g, rate: dtR4_(full / qty), discount: Ledger.r2(full - g.taxable), desc: String(l.description || '').trim() });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  dtDocGate_(user, cust.party_id, 'a new bill');   // Drop 17.2: expired documents, as a new order
  var res = {};
  Tx.run('invoice_direct', user, function (tx) {
    var taxable = calc.reduce(function (s, c) { return s + c.taxable; }, 0), tax = calc.reduce(function (s, c) { return s + c.g.total; }, 0);
    var tcs = dtTcsFor_(user, pt, cust, calc);
    var why = dtCreditCheck_(user, { id: '', customer_party_id: pt.id, total_value: Math.round(Ledger.r2(taxable + tax + tcs.amount)), credit_check: '' });   // checked under the lock
    if (why) throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: why }]);
    var inv = dtInvoicePost_(tx, user, { pt: pt, cust: cust, pos: pos, zero: zero, date: date, term: term }, calc);
    res.id = inv.id; res.no = inv.invoice_no;
  });
  return res;
}
function apiInvoices_(p, user) {
  var q = String(p.q || '').toLowerCase().trim();
  var open = {}, today = dtDay_(); Store.find('fin.open_item', function (x) { return x.kind === 'invoice'; }).forEach(function (x) { open[x.document_no] = x; });
  return Store.find('sales.invoice', function (i) { return i.company_id === user.companyId; }).map(function (i) {
    var oi = open[i.invoice_no] || {};
    var late = oi.due_date && dtNum_(oi.balance) > 0 && i.status !== 'cancelled' ? Math.round((today - dtDay_(oi.due_date)) / 864e5) : 0;   // Drop 19.50: days past the due date
    return { id: i.id, no: i.invoice_no, date: i.invoice_date, customer: dtParty_(i.customer_party_id).name, total: dtNum_(i.grand_total), balance: oi.balance === undefined ? null : dtNum_(oi.balance), status: i.status, paid: oi.status, archived: !!i._archived, dueDate: oi.due_date || '', overdueDays: late > 0 ? late : 0 };
  }).filter(function (r) { return (!q || [r.no, r.customer].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; })) && (!p.overdue || r.overdueDays > 0); })
    .sort(function (a, b) { return p.overdue ? b.overdueDays - a.overdueDays : String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}
/** Everything the printable bill needs. */
/** Everything the printable bill needs. */
/**
 * Drop 19.26: the UPI payment link printed as a QR on a bill: the UPI id of the bank account printed on bills (is_default_receipt), the
 * company's name, what is still due on the bill and the bill number. Only for a bill in rupees with something due and not cancelled.
 */
function dtBillUpi_(user, i, oi) {
  if (i.status === 'cancelled' || !(dtNum_(oi.balance) > 0)) return null;
  var ba = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && dtBool_(b.is_default_receipt) && String(b.upi_id || '').trim() && b.status !== 'stopped' && !b.deleted_at; })[0]; if (!ba) return null;
  var co = Store.get('mdm.company', user.companyId) || {}, name = String(co.trade_name || co.legal_name || '').slice(0, 40), amt = Ledger.r2(dtNum_(oi.balance)).toFixed(2), id = String(ba.upi_id).trim();
  return { id: id, amount: Number(amt), link: 'upi://pay?pa=' + encodeURIComponent(id) + '&pn=' + encodeURIComponent(name) + '&am=' + amt + '&cu=INR&tn=' + encodeURIComponent('Bill ' + i.invoice_no) };
}
function apiInvoiceGet_(p, user) {
  var i = Store.get('sales.invoice', p.id); if (!i) throw new DtError('not_found', 'Not found');
  var co = Store.get('mdm.company', i.company_id) || {}, br = Store.get('mdm.branch', i.branch_id) || {}, pt = dtParty_(i.customer_party_id);
  var bill = dtBillAddr_(pt.id) || {}, ship = bill;
  var states = {}; Store.all('mdm.gst_state').forEach(function (s) { states[s.code] = s.name; });
  var countries = {}; Store.all('mdm.country').forEach(function (x) { countries[x.code] = x.name; });
  function place(a) { return a.country_code && a.country_code !== 'IN' ? [a.region, countries[a.country_code]].filter(Boolean).join(', ') : states[a.state_code]; }
  var oi = Store.find('fin.open_item', function (x) { return x.kind === 'invoice' && x.document_no === i.invoice_no; })[0] || {};
  var lines = Store.find('sales.invoice_line', function (l) { return l.invoice_id === i.id; }).sort(function (a, b) { return a.line_no - b.line_no; });
  var taxSum = {};
  lines.forEach(function (l) {
    var k = l.hsn_sac + '|' + dtNum_(dtTaxCode_(l.tax_code_id).gst_rate);
    var t = taxSum[k] = taxSum[k] || { hsn: l.hsn_sac, rate: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate), taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0 };
    ['taxable_value', 'cgst', 'sgst', 'igst', 'cess'].forEach(function (f) { var key = f === 'taxable_value' ? 'taxable' : f; t[key] = Ledger.r2(t[key] + dtNum_(l[f])); });
  });
  return { archived: !!i._archived, fx: null,
    id: i.id, no: i.invoice_no, type: i.invoice_type, date: i.invoice_date, status: i.status, orderNo: '', pos: i.place_of_supply, posName: states[i.place_of_supply],
    seller: { name: co.legal_name, trade: co.trade_name, gstin: br.gstin || '', address: [br.address_line1 || co.address_line1, br.address_line2, br.city || co.city, br.pin_code || co.pin_code].filter(Boolean).join(', '), state: states[br.state_code || co.state_code] },
    buyer: { name: dtPartyLegal_(pt), trade: dtPartyTrade_(pt), gstin: i.billing_gstin, address: [bill.address_line1, bill.address_line2, bill.city, bill.pin_code].filter(Boolean).join(', '), state: place(bill),
      shipTo: [ship.address_line1, ship.city, ship.pin_code, ship.country_code && ship.country_code !== 'IN' ? countries[ship.country_code] : ''].filter(Boolean).join(', ') },
    lut: dtBool_(i.export_under_lut), irn: i.irn || '', ackNo: i.ack_no || '', ackDate: i.ack_date ? dtYmd_(i.ack_date) : '', qr: i.signed_qr || '', ewayNo: i.eway_bill_no || '',
    lines: lines.map(function (l) { return { n: l.line_no, serials: [], item: l.description, hsn: l.hsn_sac, qty: dtNum_(l.qty), uom: l.uom_code, rate: dtNum_(l.rate), discount: dtNum_(l.discount), taxable: dtNum_(l.taxable_value), fx: null, cgst: dtNum_(l.cgst), sgst: dtNum_(l.sgst), igst: dtNum_(l.igst), cess: dtNum_(l.cess), gst: dtNum_(dtTaxCode_(l.tax_code_id).gst_rate) }; }),
    taxSummary: Object.keys(taxSum).map(function (k) { return taxSum[k]; }),
    tcs: dtNum_(i.tcs_amount), taxable: dtNum_(i.taxable_value), tax: dtNum_(i.tax_total), roundOff: dtNum_(i.round_off), total: dtNum_(i.grand_total), words: dtRupeesInWords_(dtNum_(i.grand_total)),
    balance: oi.balance === undefined ? null : dtNum_(oi.balance), dueDate: oi.due_date,
    upi: dtBillUpi_(user, i, oi),   // Drop 19.26
    phone: String(pt.primary_phone || '').replace(/\D/g, '')   // Drop 19.35: for the WhatsApp reminder
  };
}
/** Indian numbering in words: 1,23,456 → One Lakh Twenty-Three Thousand Four Hundred Fifty-Six Rupees Only. */
function dtRupeesInWords_(n) {
  var a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var t = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function two(x) { return x < 20 ? a[x] : t[Math.floor(x / 10)] + (x % 10 ? '-' + a[x % 10] : ''); }
  function three(x) { return (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : ''); }
  var r = Math.floor(n), p = Math.round((n - r) * 100), parts = [];
  var cr = Math.floor(r / 10000000), lk = Math.floor(r / 100000) % 100, th = Math.floor(r / 1000) % 100, rest = r % 1000;
  if (cr) parts.push(three(cr) + ' Crore'); if (lk) parts.push(two(lk) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand'); if (rest) parts.push(three(rest));
  return (parts.length ? parts.join(' ') : 'Zero') + ' Rupees' + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only';
}

// ---------------------------------------------------------------- receipts
/** Drop 19.61: money received today (receipts dated today, not bounced or cancelled): the total, by way paid, and what this person took. */
function dtReceivedToday_(user) {
  var today = dtYmd_(dtDay_()), by = {}, total = 0, mine = 0, n = 0;
  Store.find('fin.receipt', function (r) { return r.company_id === user.companyId && r.receipt_date && dtYmd_(r.receipt_date) === today && r.status !== 'bounced' && r.status !== 'cancelled' && !r.deleted_at; }).forEach(function (r) {
    var a = dtNum_(r.amount); n++; total += a; by[r.mode || 'other'] = (by[r.mode || 'other'] || 0) + a; if (r.received_by === user.id) mine += a;
  });
  return { n: n, total: Ledger.r2(total), mine: Ledger.r2(mine), byMode: Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).map(function (k) { return { mode: k, amount: Ledger.r2(by[k]) }; }) };
}
function apiReceiptsOpen_(p, user) {
  var parties = {}; Store.all('mdm.party').forEach(function (x) { parties[x.id] = x; });
  var open = Store.find('fin.open_item', function (x) { return x.side === 'receivable' && x.status !== 'settled' && x.status !== 'written_off'; });
  var due = {}; open.forEach(function (x) { due[x.party_id] = Ledger.r2((due[x.party_id] || 0) + dtNum_(x.balance)); });
  var out = {
    cashLimit: dtNum_(Config.setting(user.companyId, 'cash.receipt_limit', '199999')),
    banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).map(function (b) { return { id: b.id, kind: b.account_kind, name: b.account_kind === 'cash' ? 'Cash' : (b.bank_name + (b.account_no_last4 ? ' ••' + b.account_no_last4 : '')), isDefault: dtBool_(b.is_default_receipt) }; }),
    customers: Object.keys(due).filter(function (k) { return due[k] > 0.005; }).map(function (k) { return { partyId: k, name: (parties[k] || {}).name, due: due[k] }; }).sort(function (a, b) { return b.due - a.due; }),
    allCustomers: Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status !== 'inactive'; }).map(function (c) { return { partyId: c.party_id, name: (parties[c.party_id] || {}).name, due: due[c.party_id] || 0 }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }),
    gstRates: Store.find('mdm.tax_code', function (t) { return t.kind === 'gst' && dtNum_(t.gst_rate) > 0 && (!t.valid_to || dtDay_(t.valid_to) >= dtDay_()); }).map(function (t) { return { id: t.id, name: t.name, rate: dtNum_(t.gst_rate) }; }).sort(function (a, b) { return a.rate - b.rate; })
  };
  out.today = dtReceivedToday_(user);   // Drop 19.61
  if (p.partyId) out.bills = open.filter(function (x) { return x.party_id === p.partyId && (x.kind === 'invoice' || x.kind === 'charge' || x.kind === 'opening'); }).sort(function (a, b) { return new Date(a.document_date) - new Date(b.document_date); })
    .map(function (x) { return { id: x.id, no: x.document_no, date: x.document_date, due: x.due_date, amount: dtNum_(x.amount), balance: dtNum_(x.balance), late: new Date(x.due_date) < dtDay_() }; });
  return out;
}
function apiReceiptCreate_(p, user) {
  if (user.modules.C5 === false) throw new DtError('module_off', 'msg.module_off');
  var amt = Ledger.r2(p.amount), mode = p.mode || 'cash';
  var errs = [];
  if (!p.partyId || !dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick a customer' });
  var kept = Ledger.r2(dtNum_(p.tds)); if (kept < 0) errs.push({ field: 'tds', message: 'Enter zero or more' });   // Drop 10.6: TDS the customer kept back
  if (kept > 0 && p.advance) errs.push({ field: 'tds', message: 'Enter the TDS when the bill is settled, not on an advance' });
  if (!(amt > 0) && !(amt === 0 && kept > 0)) errs.push({ field: 'amount', message: 'Enter the amount received' });
  if (['cash', 'cheque', 'neft_rtgs', 'upi', 'card'].indexOf(mode) < 0) errs.push({ field: 'mode', message: 'Pick how it was paid' });
  var limit = dtNum_(Config.setting(user.companyId, 'cash.receipt_limit', '199999'));
  if (mode === 'cash' && amt > limit) errs.push({ field: 'amount', message: 'Cash above ₹' + limit.toLocaleString('en-IN') + ' can\'t be taken from one person in a day (Income Tax s.269ST). Take it by bank or UPI.' });
  if (mode === 'cash') {
    var today = dtDay_(), sameDay = Store.find('fin.receipt', function (r) { return r.party_id === p.partyId && r.mode === 'cash' && r.status === 'posted' && dtDay_(r.receipt_date).getTime() === today.getTime(); })
      .reduce(function (s, r) { return s + dtNum_(r.amount); }, 0);
    if (sameDay + amt > limit) errs.push({ field: 'amount', message: 'Cash from this customer today would be ₹' + (sameDay + amt).toFixed(2) + ', above ₹' + limit.toLocaleString('en-IN') });
  }
  if (['cheque', 'neft_rtgs', 'upi', 'card'].indexOf(mode) >= 0 && !String(p.instrument_no || '').trim()) errs.push({ field: 'instrument_no', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; });
  var bank = p.bank_account_id ? banks.filter(function (b) { return b.id === p.bank_account_id; })[0] : null;
  if (!bank) bank = mode === 'cash' ? banks.filter(function (b) { return b.account_kind === 'cash'; })[0] : (banks.filter(function (b) { return dtBool_(b.is_default_receipt); })[0] || banks.filter(function (b) { return b.account_kind !== 'cash'; })[0]);
  if (!bank) throw new DtError('setup', 'No cash or bank account set up');
  if ((mode === 'cash') !== (bank.account_kind === 'cash')) throw new DtError('invalid', 'invalid', [{ field: 'bank_account_id', message: mode === 'cash' ? 'Cash goes to the cash account' : 'Pick a bank account' }]);
  var pt = dtParty_(p.partyId), cust = dtCustomerByParty_(p.partyId);
  var adv = p.advance && p.advance_tax_code_id ? dtAdvanceTax_(user, pt, amt, p.advance_tax_code_id) : null;
  var res = {};
  Tx.run('receipt_create', user, function (tx) {
    var date = dtDay_(p.receipt_date);
    var rc = tx.insert('fin.receipt', { receipt_no: Numbers.next(tx, user, 'receipt', date), receipt_date: date, party_id: pt.id, bank_account_id: bank.id, mode: mode,
      instrument_no: p.instrument_no || '', instrument_date: p.instrument_date || '', amount: amt, tds_deducted: kept, received_by: user.id, status: 'posted',
      is_advance: !!p.advance, advance_tax_code_id: adv ? adv.tc.id : '', advance_taxable: adv ? adv.taxable : '', advance_tax: adv ? adv.tax : '', advance_tax_left: adv ? adv.tax : '' });
    var je = Ledger.post(tx, user, { voucherType: 'receipt', date: date, sourceTable: 'fin.receipt', sourceId: rc.id, module: 'C5', narration: (p.advance ? 'Advance from ' : 'Received from ') + pt.name + ' · ' + rc.receipt_no,
      lines: [{ ledger_id: bank.ledger_id, debit: amt }, { ledger_id: kept ? Ledger.setting(user, 'ledger.tds_receivable') : '', debit: kept, party_id: pt.id, line_narration: 'TDS kept back' }, { ledger_id: cust.receivable_ledger_id || Ledger.setting(user, 'ledger.receivable_control'), credit: Ledger.r2(amt + kept), party_id: pt.id, _recv: true }].concat(adv ? adv.lines : []) });
    tx.update('fin.receipt', rc.id, { journal_entry_id: je.id });
    dtBrcTaken_(tx, je, bank.ledger_id); dtPdcTaken_(tx, 'receipt', rc.id);   // Drop 10.4
    amt = Ledger.r2(amt + kept);   // the bills are settled by the money and the TDS together
    var credit = tx.insert('fin.open_item', { party_id: pt.id, side: 'receivable', kind: 'receipt', journal_line_id: je._lines.filter(function (l) { return l._recv; })[0]._line.id,
      document_no: rc.receipt_no, document_date: date, due_date: date, amount: -amt, balance: -amt, status: 'open' });
    // settle bills: the ones the user ticked first, then the oldest
    var left = amt, chosen = p.billIds || [];
    var bills = Store.find('fin.open_item', function (x) { return x.party_id === pt.id && x.side === 'receivable' && (x.kind === 'invoice' || x.kind === 'charge' || x.kind === 'opening') && dtNum_(x.balance) > 0.005; })
      .sort(function (a, b) { var ca = chosen.indexOf(a.id) >= 0 ? 0 : 1, cb = chosen.indexOf(b.id) >= 0 ? 0 : 1; return ca - cb || new Date(a.due_date) - new Date(b.due_date) || new Date(a.document_date) - new Date(b.document_date); });
    res.allocated = [];
    if (user.can('fin.receipt.allocate') && !p.advance) bills.forEach(function (b) {
      if (left <= 0.005) return;
      var take = Ledger.r2(Math.min(left, dtNum_(b.balance)));
      tx.insert('fin.allocation', { from_open_item_id: credit.id, to_open_item_id: b.id, amount: take, allocated_on: date, discount_amount: 0 });
      var nb = Ledger.r2(dtNum_(b.balance) - take);
      tx.update('fin.open_item', b.id, { balance: nb, status: nb <= 0.005 ? 'settled' : 'part_settled' });
      left = Ledger.r2(left - take);
      res.allocated.push({ no: b.document_no, amount: take, settled: nb <= 0.005 });
    });
    tx.update('fin.open_item', credit.id, { balance: -left, status: left <= 0.005 ? 'settled' : (left < amt ? 'part_settled' : 'open') });
    res.id = rc.id; res.no = rc.receipt_no; res.onAccount = left; res.advanceTax = adv ? adv.tax : 0;
  });
  return res;
}
function apiReceipts_(p, user) {
  var banks = {}; Store.all('mdm.bank_account').forEach(function (b) { banks[b.id] = b; });
  return Store.find('fin.receipt', function (r) { return r.company_id === user.companyId; }).map(function (r) {
    return { id: r.id, no: r.receipt_no, date: r.receipt_date, customer: dtParty_(r.party_id).name, amount: dtNum_(r.amount), mode: r.mode, status: r.status };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}
