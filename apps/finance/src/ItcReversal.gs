/**
 * Drop 17.7: input GST taken back where the law says so.
 * finance: only the 180-day rule on expense bills (no supplier bills, stock losses or transfers between branches here).
 * - 180 days (CGST rule 37, section 16(2)): an expense bill still unpaid 180 days after its date has the input GST on the
 *   unpaid part reversed (Cr input GST / Dr ledger.itc_held); as it is paid, the credit comes back (Dr input GST / Cr ledger.itc_held). The
 *   nightly step dtItcHoldNightly_ keeps what is held equal to the bill's input GST × the share still unpaid. Each posting is one
 *   fin.itc_reversal row. A bill written off keeps its credit reversed; reverse-charge bills are left alone (the tax was paid by us).
 *   Settings gst.rule37 yes / no. Only credit taken is held back: with gst.itc_2b_only, a bill not matched with GSTR-2B is left alone.
 *   Interest under section 50(3) is worked out by dtGst37Interest_ (below) for the GSTR-3B set-off; nothing is posted here.
 * - Reversal and reclaim tax lines carry direction 'reversal' / 'reclaim' and, as party_gstin, the GSTIN whose credit changes;
 *   dtGstAdjust_ gives them to GSTR-3B (4(B)(2) for 180 days, 4(A)(5) and 4(D)(1) for credit brought back).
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
    if (o.company_id !== user.companyId || o.side !== 'payable' || o.kind !== 'bill') return false;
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
