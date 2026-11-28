/**
 * Drop 17.7: input GST taken back where the law says so, and the tax invoice for goods sent to a branch with another GSTIN.
 * - 180 days (CGST rule 37, section 16(2)): a supplier bill or expense bill still unpaid 180 days after its date has the input GST on the
 *   unpaid part reversed (Cr input GST / Dr ledger.itc_held); as it is paid, the credit comes back (Dr input GST / Cr ledger.itc_held). The
 *   nightly step dtItcHoldNightly_ keeps what is held equal to the bill's input GST × the share still unpaid. Each posting is one
 *   fin.itc_reversal row. A bill written off keeps its credit reversed; reverse-charge bills are left alone (the tax was paid by us).
 *   Settings gst.rule37 yes / no. Only credit taken is held back: with gst.itc_2b_only, a bill not matched with GSTR-2B is left alone.
 *   Interest under section 50 is not worked out.
 * - Goods lost, stolen, destroyed, written off or given away (section 17(5)(h)): dtLossItcLines_ gives the journal lines that take back
 *   the input GST on their value at the item's rate (Cr input GST / Dr ledger.stock_writeoff), called from stock adjustments (Stores.gs)
 *   and goods short on a transfer. Only reasons in gst.loss_reasons, only items bought on a bill with GST, not items whose category's
 *   credit is blocked. Which heads: those of the item's last supplier bill (IGST, or CGST and SGST). Setting gst.reverse_on_loss yes / no.
 * - Reversal and reclaim tax lines carry direction 'reversal' / 'reclaim' and, as party_gstin, the GSTIN whose credit changes;
 *   dtGstAdjust_ gives them to GSTR-3B (4(B)(1) for losses, 4(B)(2) for 180 days, 4(A)(5) and 4(D)(1) for credit brought back).
 * - A transfer to a branch with another GSTIN is a supply (Schedule I): dtTransferInvoice_ makes purchase.transfer_invoice at the value of
 *   the goods (rule 28: what is declared counts when the receiver can take the whole credit), output GST for the sending GSTIN and input
 *   GST for the receiving one, in one journal. GSTR-1 lists it under B2B; the receiving GSTIN's credit waits for GSTR-2B like any bill.
 */

/* ---------------------------------------------------------------- shared */
function dtGstinOfBranch_(user, branchId) {
  var brs = Store.find('mdm.branch', function (b) { return b.company_id === user.companyId; }), b = branchId ? Store.get('mdm.branch', branchId) : null;
  if (b && b.gstin) return String(b.gstin);
  var head = brs.filter(function (x) { return x.branch_type === 'head_office' && x.gstin; })[0] || brs.filter(function (x) { return x.gstin; })[0];
  return head ? String(head.gstin) : '';
}
var ITC_HEADS_ = [['igst', 'ledger.igst_input'], ['cgst', 'ledger.cgst_input'], ['sgst', 'ledger.sgst_input'], ['cess', 'ledger.cess_input']];
function dtItcLedger_(user, head) { var k = ITC_HEADS_.filter(function (h) { return h[0] === head; })[0]; return Ledger.setting(user, k[1]); }

/* ---------------------------------------------------------------- goods lost or written off */
var ITC_LOSS_REASONS_ = 'damaged,expired,lost,theft,write_off,sample,count_correction';
/** Does this item carry input GST we took? {tc, rate, igst}: from its last posted supplier bill line with GST; null when none. */
function dtItcOfItem_(user, it, date) {
  if (!it || !it.id) return null;
  var cat = it.category_id ? Store.get('mdm.item_category', it.category_id) : null; if (cat && dtBool_(cat.itc_blocked)) return null;
  var bills = {}; Store.find('purchase.supplier_bill', function (b) { return b.company_id === user.companyId && b.status === 'posted'; }).forEach(function (b) { bills[b.id] = b; });
  var last = null;
  Store.find('purchase.bill_line', function (l) { return l.item_id === it.id && bills[l.supplier_bill_id] && dtNum_(l.igst) + dtNum_(l.cgst) + dtNum_(l.sgst) > 0; }).forEach(function (l) {
    var d = dtDay_(bills[l.supplier_bill_id].vendor_bill_date); if (!last || d > last.d) last = { d: d, l: l };
  });
  if (!last) return null;
  var t = Tax.forItem(it, date || new Date()), tc = t && t.tc ? t.tc : Store.get('mdm.tax_code', last.l.tax_code_id), rate = tc ? dtNum_(tc.gst_rate) : 0;
  if (!(rate > 0)) return null;
  return { tc: tc, rate: rate, igst: dtNum_(last.l.igst) > 0 };
}
/**
 * losses: [{it, value, reason, branchId, igst?}]. Returns {lines, total, by: [{itemId, tax}]}: Dr ledger.stock_writeoff, Cr input GST with
 * 'reversal' tax lines. Empty when the setting is off or nothing qualifies.
 */
function dtLossItcLines_(user, losses, date) {
  var out = { lines: [], total: 0, by: [] };
  if (Config.setting(user.companyId, 'gst.reverse_on_loss', 'yes') === 'no') return out;
  var reasons = String(Config.setting(user.companyId, 'gst.loss_reasons', ITC_LOSS_REASONS_)).split(',').map(function (s) { return s.trim(); });
  var heads = {};
  (losses || []).forEach(function (x) {
    var v = Ledger.r2(x.value); if (!(v > 0) || reasons.indexOf(String(x.reason)) < 0) return;
    // goods short on a taxed transfer: the credit taken was the transfer invoice's, at its rate
    var g = x.inv ? { tc: Store.get('mdm.tax_code', x.inv.tax_code_id) || {}, rate: dtNum_(x.inv.rate), igst: dtNum_(x.inv.igst) > 0 } : dtItcOfItem_(user, x.it, date); if (!g || !(g.rate > 0)) return;
    var gstin = dtGstinOfBranch_(user, x.branchId), tax = 0;
    var useIgst = x.igst === undefined ? g.igst : !!x.igst;   // goods short on a taxed transfer: the heads of its tax invoice
    var parts = useIgst ? [['igst', g.rate]] : [['cgst', g.rate / 2], ['sgst', g.rate / 2]];
    parts.forEach(function (pp) {
      var amt = Ledger.r2(v * pp[1] / 100); if (!amt) return;
      var k = pp[0] + '|' + g.tc.id + '|' + gstin + '|' + (x.it.hsn_sac || '');
      var h = heads[k] = heads[k] || { head: pp[0], tc: g.tc, rate: pp[1], gstin: gstin, hsn: String(x.it.hsn_sac || ''), amount: 0, taxable: 0 };
      h.amount = Ledger.r2(h.amount + amt); h.taxable = Ledger.r2(h.taxable + v); tax = Ledger.r2(tax + amt);
    });
    if (tax) out.by.push({ itemId: x.it.id, tax: tax });
  });
  Object.keys(heads).forEach(function (k) {
    var h = heads[k];
    out.lines.push({ ledger_id: dtItcLedger_(user, h.head), credit: h.amount, line_narration: 'Input GST taken back on goods lost or written off',
      tax: { tax_code_id: h.tc.id, component: h.head, direction: 'reversal', taxable_value: h.head === 'sgst' ? 0 : h.taxable, rate: h.rate, place_of_supply: h.gstin.slice(0, 2), party_gstin: h.gstin, hsn_sac: h.hsn } });
    out.total = Ledger.r2(out.total + h.amount);
  });
  if (out.total) out.lines.unshift({ ledger_id: Ledger.setting(user, 'ledger.stock_writeoff'), debit: out.total, line_narration: 'Input GST on goods lost or written off (section 17(5)(h))' });
  return out;
}

/* ---------------------------------------------------------------- 180 days unpaid */
/** The input GST of the journal behind a payable open item, by head; null for reverse charge or none. */
function dtItcOfBill_(oi) {
  var jl = Store.get('fin.journal_line', oi.journal_line_id); if (!jl) return null;
  var je = Store.get('fin.journal_entry', jl.journal_entry_id); if (!je) return null;
  var lines = {}; Store.find('fin.journal_line', function (l) { return l.journal_entry_id === je.id; }).forEach(function (l) { lines[l.id] = l; });
  var tax = { igst: 0, cgst: 0, sgst: 0, cess: 0, taxable: 0, tc: {} }, rcm = false, any = false;
  Store.find('fin.journal_tax_line', function (t) { return lines[t.journal_line_id] && t.direction === 'input' && tax[t.component] !== undefined; }).forEach(function (t) {
    if (dtBool_(t.reverse_charge)) rcm = true;
    var l = lines[t.journal_line_id], a = Ledger.r2(dtNum_(l.debit) - dtNum_(l.credit)); tax[t.component] = Ledger.r2(tax[t.component] + a); any = true;
    if (t.component !== 'sgst') tax.taxable = Ledger.r2(tax.taxable + Math.abs(dtNum_(t.taxable_value)));
    tax.tc[t.component] = { id: t.tax_code_id, rate: dtNum_(t.rate), hsn: t.hsn_sac || '' };
  });
  if (!any || rcm) return null;
  var row = null; try { row = je.source_id ? Store.get(je.source_table, je.source_id) : null; } catch (e) { row = null; }
  return { je: je, row: row || {}, tax: tax };
}
/** What is held back now for an open item, by head. */
function dtItcHeld_(oiId) {
  var h = { igst: 0, cgst: 0, sgst: 0, cess: 0 };
  Store.find('fin.itc_reversal', function (r) { return r.open_item_id === oiId && r.status === 'posted'; }).forEach(function (r) {
    var s = r.kind === 'rule37_reclaim' ? -1 : 1; GST_HEADS_.forEach(function (k) { h[k] = Ledger.r2(h[k] + s * dtNum_(r[k])); });
  });
  return h;
}
/** Nightly (job itc_180): hold back or bring back credit so that what is held = input GST × share unpaid of bills older than 180 days. */
function dtItcHoldNightly_(user, today) {
  if (!Config.has('fin.itc_reversal') || Config.setting(user.companyId, 'gst.rule37', 'yes') === 'no') return 0;
  var now = dtDay_(today), limit = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 180), held = {}, done = 0, rev = 0, back = 0;
  Store.find('fin.itc_reversal', function (r) { return r.company_id === user.companyId && r.status === 'posted'; }).forEach(function (r) { held[r.open_item_id] = true; });
  var ois = Store.find('fin.open_item', function (o) {
    if (o.company_id !== user.companyId || o.side !== 'payable' || o.kind !== 'bill' || o.currency_code) return false;
    var old = dtDay_(o.document_date) <= limit; return (old && dtNum_(o.balance) > 0.005 && o.status !== 'written_off') || held[o.id];
  });
  if (!ois.length) return 0;
  Tx.run('itc_180', user, function (tx) {
    ois.forEach(function (o) {
      var b = dtItcOfBill_(o); if (!b) return;
      // only credit actually taken is held back: with gst.itc_2b_only, a bill not yet matched with GSTR-2B has none
      if (!held[o.id] && dtSetting_(user, 'gst.itc_2b_only', 'yes') === 'yes' && !Store.find('fin.gst2b_line', function (l) { return l.journal_entry_id === b.je.id && l.claim_period; }).length) return;
      var amount = Math.abs(dtNum_(o.amount)); if (!(amount > 0)) return;
      var share = o.status === 'written_off' ? null : Math.max(0, Math.min(1, dtNum_(o.balance) / amount));
      var cur = dtItcHeld_(o.id), d = { igst: 0, cgst: 0, sgst: 0, cess: 0 }, sum = 0;
      GST_HEADS_.forEach(function (k) { var want = share === null ? cur[k] : Ledger.r2(b.tax[k] * share); d[k] = Ledger.r2(want - cur[k]); sum = Ledger.r2(sum + d[k]); });
      if (Math.abs(sum) < 1) return;   // below a rupee: left as it is
      var kind = sum > 0 ? 'rule37_reverse' : 'rule37_reclaim', s = sum > 0 ? 1 : -1, gstin = dtGstinOfBranch_(user, b.row.branch_id);
      var r = tx.insert('fin.itc_reversal', { kind: kind, open_item_id: o.id, party_id: o.party_id || '', document_no: o.document_no, document_date: o.document_date, source_table: b.je.source_table, source_id: b.je.source_id,
        gstin: gstin, igst: Math.abs(d.igst), cgst: Math.abs(d.cgst), sgst: Math.abs(d.sgst), cess: Math.abs(d.cess), unpaid_share: share === null ? '' : Math.round(share * 10000) / 10000, status: 'posted', branch_id: b.row.branch_id || '' });
      var jl = [], tot = 0;
      GST_HEADS_.forEach(function (k) {
        var a = Ledger.r2(Math.abs(d[k])); if (!a || (s > 0) !== (d[k] > 0)) return; var tc = b.tax.tc[k] || b.tax.tc.igst || b.tax.tc.cgst || {};
        var line = { ledger_id: dtItcLedger_(user, k), line_narration: o.document_no, tax: { tax_code_id: tc.id || '', component: k, direction: s > 0 ? 'reversal' : 'reclaim', taxable_value: k === 'sgst' || !b.tax[k] ? 0 : Ledger.r2(b.tax.taxable * Math.abs(d[k]) / Math.abs(b.tax[k])), rate: tc.rate || 0, place_of_supply: gstin.slice(0, 2), party_gstin: gstin, hsn_sac: tc.hsn || '' } };
        if (s > 0) line.credit = a; else line.debit = a; jl.push(line); tot = Ledger.r2(tot + a);
      });
      if (!jl.length) return;
      jl.push(s > 0 ? { ledger_id: Ledger.setting(user, 'ledger.itc_held'), debit: tot } : { ledger_id: Ledger.setting(user, 'ledger.itc_held'), credit: tot });
      var je = Ledger.post(tx, user, { voucherType: 'journal', date: now, sourceTable: 'fin.itc_reversal', sourceId: r.id, module: 'C2',
        narration: (s > 0 ? 'Input GST held back: ' : 'Input GST brought back: ') + o.document_no + (s > 0 ? ' unpaid after 180 days (rule 37)' : ' paid'), lines: jl });
      tx.update('fin.itc_reversal', r.id, { amount: tot, journal_entry_id: je.id });
      tx.log('fin.itc_reversal', r.id, s > 0 ? 'reverse' : 'post', o.document_no + ' ₹' + tot.toFixed(2));
      done++; if (s > 0) rev = Ledger.r2(rev + tot); else back = Ledger.r2(back + tot);
    });
    if (done) dtUsersWith_(user, 'fin.gst_return.post').forEach(function (u) {
      dtNotify_(tx, u.id, (rev ? 'Input GST of ₹' + rev.toFixed(2) + ' held back on bills unpaid for 180 days. ' : '') + (back ? 'Input GST of ₹' + back.toFixed(2) + ' brought back on bills now paid. ' : '') + 'It shows in GSTR-3B for this month.', 'gstReturns');
    });
  });
  return done;
}

/* ---------------------------------------------------------------- Drop 17.12: interest on the credit held back */
/**
 * Rule 37 pays the credit back with interest under section 50(3). For each 180-day reversal of the GSTIN posted in the months of the
 * period: GST reversed × gst.rule37_interest_pct × days ÷ 365, to the rupee. Days run from the day the credit counts as used, the
 * GSTR-3B due date of the bill's month (dtGstDue_: the 20th; a quarterly filer the 22nd or 24th after the quarter), to the reversal;
 * none before that day. Credit brought back carries none. Only offered on the set-off: Accounts confirms the figure (rule 88B).
 * Returns null when the rate is 0 or nothing was reversed; else {pct, rows, total}.
 */
function dtGst37Interest_(user, cx, period) {
  if (!Config.has('fin.itc_reversal')) return null;
  var pct = dtNum_(dtSetting_(user, 'gst.rule37_interest_pct', '18')); if (!(pct > 0)) return null;
  var months = cx.months(period), names = {}, day = function (s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); };
  var rows = Store.find('fin.itc_reversal', function (r) { return r.company_id === user.companyId && r.kind === 'rule37_reverse' && r.status === 'posted' && String(r.gstin) === cx.gstin && r.journal_entry_id; }).map(function (r) {
    var je = Store.get('fin.journal_entry', r.journal_entry_id); if (!je || months.indexOf(dtGstMonth_(je.posting_date)) < 0) return null;
    var bm = dtGstMonth_(r.document_date), q = dtGstQ_(user, bm), d = dtGstDue_(cx, q.close, dtGstQ_(user, q.close)), from = d.r3b, to = dtYmd_(je.posting_date);
    var n = Math.max(0, Math.round((day(to) - day(from)) / 864e5)), gst = Ledger.r2(dtNum_(r.igst) + dtNum_(r.cgst) + dtNum_(r.sgst) + dtNum_(r.cess));
    if (r.party_id && names[r.party_id] === undefined) names[r.party_id] = (Store.get('mdm.party', r.party_id) || {}).name || '';
    return { id: r.id, no: r.document_no || '', party: names[r.party_id] || '', billDate: dtYmd_(r.document_date), gst: gst, from: from, to: to, days: n, interest: Math.round(gst * pct / 100 * n / 365) };
  }).filter(function (x) { return x; }).sort(function (a, b) { return a.to < b.to ? -1 : a.to > b.to ? 1 : 0; });
  if (!rows.length) return null;
  return { pct: pct, rows: rows, total: rows.reduce(function (s, x) { return s + x.interest; }, 0) };
}

/* ---------------------------------------------------------------- what GSTR-3B takes from these */
/** {loss, rule37, reclaim}: per head, positive, for the GSTIN and the months of the period. */
function dtGstAdjust_(user, cx, period) {
  var o = { loss: dtGstZero_(), rule37: dtGstZero_(), reclaim: dtGstZero_(), list: [] }, months = cx.months(period), je = {}, jl = {};
  Store.find('fin.journal_entry', function (e) { return months.indexOf(dtGstMonth_(e.posting_date)) >= 0; }).forEach(function (e) { je[e.id] = e; });
  Store.find('fin.journal_line', function (l) { return !!je[l.journal_entry_id]; }).forEach(function (l) { jl[l.id] = l; });
  Store.find('fin.journal_tax_line', function (t) { return jl[t.journal_line_id] && (t.direction === 'reversal' || t.direction === 'reclaim') && GST_HEADS_.indexOf(t.component) >= 0; }).forEach(function (t) {
    var g = String(t.party_gstin || '') || String(cx.gstins[0] || ''); if (g !== cx.gstin) return;
    var l = jl[t.journal_line_id], e = je[l.journal_entry_id], amt = Ledger.r2(Math.abs(dtNum_(l.debit) - dtNum_(l.credit))), sign = t.direction === 'reversal' ? (dtNum_(l.credit) > 0 ? 1 : -1) : (dtNum_(l.debit) > 0 ? 1 : -1);
    var box = t.direction === 'reclaim' ? o.reclaim : e.source_table === 'fin.itc_reversal' ? o.rule37 : o.loss;
    box[t.component] = Ledger.r2(box[t.component] + sign * amt); if (t.component !== 'sgst') box.taxable = Ledger.r2(box.taxable + sign * Math.abs(dtNum_(t.taxable_value)));
    o.list.push({ kind: t.direction === 'reclaim' ? 'reclaim' : e.source_table === 'fin.itc_reversal' ? 'rule37' : 'loss', head: t.component, amount: Ledger.r2(sign * amt), date: dtYmd_(e.posting_date), what: l.line_narration || e.narration || '', no: e.voucher_no });
  });
  return o;
}

/* ---------------------------------------------------------------- goods to a branch with another GSTIN */
/**
 * Inside the transfer's save: lines [{it, value}] already moved. Makes the tax invoice and its journal. Returns the invoice row.
 * Throws when an item's GST rate is not set or not checked by Accounts.
 */
function dtTransferInvoice_(tx, user, t, fb, tb, lines, date) {
  var fromG = String(fb.gstin), toG = String(tb.gstin), intra = fromG.slice(0, 2) === toG.slice(0, 2), errs = [], out = [], tot = { taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 };
  lines.forEach(function (x, i) {
    var tr = Tax.forItem(x.it, date); if (!tr || tr.error) { errs.push({ field: 'line' + i, message: (tr && tr.error) || x.it.name + ': no GST rate' }); return; }
    var rate = dtNum_(tr.tc.gst_rate), v = Ledger.r2(x.value), l = { item_id: x.it.id, item: x.it.name, hsn: String(x.it.hsn_sac || ''), qty: x.q, uom: x.it.base_uom || '', taxable: v, rate: rate, tax_code_id: tr.tc.id, igst: 0, cgst: 0, sgst: 0 };
    if (intra) { l.cgst = Ledger.r2(v * rate / 200); l.sgst = Ledger.r2(v * rate / 200); } else l.igst = Ledger.r2(v * rate / 100);
    ['taxable', 'igst', 'cgst', 'sgst'].forEach(function (k) { tot[k] = Ledger.r2(tot[k] + l[k]); }); out.push(l);
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var taxT = Ledger.r2(tot.igst + tot.cgst + tot.sgst);
  var inv = tx.insert('purchase.transfer_invoice', { stock_transfer_id: t.id, invoice_no: Numbers.next(tx, user, 'transfer_invoice', date), invoice_date: date, from_branch_id: fb.id, to_branch_id: tb.id, from_gstin: fromG, to_gstin: toG,
    place_of_supply: toG.slice(0, 2), taxable_value: tot.taxable, igst: tot.igst, cgst: tot.cgst, sgst: tot.sgst, cess: 0, tax_total: taxT, total_value: Ledger.r2(tot.taxable + taxT), lines: JSON.stringify(out), status: 'issued', branch_id: fb.id });
  var jl = [];
  out.forEach(function (l) {
    [['igst', l.rate], ['cgst', l.rate / 2], ['sgst', l.rate / 2]].forEach(function (c) {
      if (!l[c[0]]) return;
      jl.push({ ledger_id: Ledger.setting(user, 'ledger.' + c[0] + '_input'), debit: l[c[0]], line_narration: l.item, tax: { tax_code_id: l.tax_code_id, component: c[0], direction: 'input', taxable_value: c[0] === 'sgst' ? 0 : l.taxable, rate: c[1], place_of_supply: toG.slice(0, 2), party_gstin: fromG, hsn_sac: l.hsn } });
      jl.push({ ledger_id: Ledger.setting(user, 'ledger.' + c[0] + '_output'), credit: l[c[0]], line_narration: l.item, tax: { tax_code_id: l.tax_code_id, component: c[0], direction: 'output', taxable_value: c[0] === 'sgst' ? 0 : l.taxable, rate: c[1], place_of_supply: toG.slice(0, 2), party_gstin: toG, hsn_sac: l.hsn } });
    });
  });
  if (jl.length) {
    var je = Ledger.post(tx, user, { voucherType: 'journal', date: date, sourceTable: 'purchase.transfer_invoice', sourceId: inv.id, module: 'C2', narration: 'GST on goods sent to ' + (tb.name || 'branch') + ' (' + toG + '), ' + t.transfer_no, lines: jl });
    tx.update('purchase.transfer_invoice', inv.id, { journal_entry_id: je.id });
  }
  tx.log('purchase.transfer_invoice', inv.id, 'insert', inv.invoice_no + ' for ' + t.transfer_no + ' · ' + fromG + ' → ' + toG + ' · GST ₹' + taxT.toFixed(2));
  return inv;
}
/** A transfer cancelled while on the way: its tax invoice is cancelled and its journal turned round. */
function dtTransferInvoiceCancel_(tx, user, t) {
  if (!Config.has('purchase.transfer_invoice')) return;
  Store.find('purchase.transfer_invoice', function (x) { return x.stock_transfer_id === t.id && x.status === 'issued'; }).forEach(function (inv) {
    if (inv.journal_entry_id) {
      var e = Store.get('fin.journal_entry', inv.journal_entry_id), lines = Store.find('fin.journal_line', function (l) { return l.journal_entry_id === e.id; }), tl = {};
      Store.find('fin.journal_tax_line', function (x) { return lines.some(function (l) { return l.id === x.journal_line_id; }); }).forEach(function (x) { tl[x.journal_line_id] = x; });
      var je = Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(), sourceTable: 'purchase.transfer_invoice.cancel', sourceId: inv.id, module: 'C2', narration: 'Cancelled: GST on goods sent, ' + t.transfer_no,
        lines: lines.map(function (l) { var x = tl[l.id], o = { ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit), line_narration: l.line_narration || '' };
          if (x) o.tax = { tax_code_id: x.tax_code_id, component: x.component, direction: x.direction, taxable_value: -dtNum_(x.taxable_value), rate: x.rate, place_of_supply: x.place_of_supply, party_gstin: x.party_gstin, hsn_sac: x.hsn_sac }; return o; }) });
    }
    tx.update('purchase.transfer_invoice', inv.id, { status: 'cancelled' });
    tx.log('purchase.transfer_invoice', inv.id, 'cancel', t.transfer_no);
  });
}
/** For the transfer screen and the printed challan: the tax invoice, if any. */
function dtTransferInvoiceOf_(t) {
  if (!Config.has('purchase.transfer_invoice')) return null;
  var inv = Store.find('purchase.transfer_invoice', function (x) { return x.stock_transfer_id === t.id; }).sort(function (a, b) { return a.status === 'issued' ? -1 : 1; })[0];
  if (!inv) return null;
  return { no: inv.invoice_no, date: dtYmd_(inv.invoice_date), status: inv.status, fromGstin: inv.from_gstin, toGstin: inv.to_gstin, pos: inv.place_of_supply, taxable: dtNum_(inv.taxable_value),
    igst: dtNum_(inv.igst), cgst: dtNum_(inv.cgst), sgst: dtNum_(inv.sgst), tax: dtNum_(inv.tax_total), total: dtNum_(inv.total_value), lines: dtPayJson_(inv.lines, []),
    irn: inv.irn || '', ackNo: inv.ack_no || '', ackDate: inv.ack_date ? dtYmd_(inv.ack_date) : '', qr: inv.signed_qr || '' };   // Drop 17.11
}
