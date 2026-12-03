/**
 * Drop 10.5 (design work/drop10/accounts-design.md): GST returns, input credit against GSTR-2B, the monthly set-off and challans,
 * e-invoice and e-way bill files. Everything is per GSTIN (branches with the same GSTIN together) and month.
 * - GSTR-1 comes from the bills and the credit notes that reduce GST (tables B2B, B2CL, B2CS, exports, credit notes, nil rated,
 *   advances, HSN split into registered and others, documents issued), with the portal's JSON. The tax is compared with the books.
 * - Input credit: every posting of input GST, by document (dtGstInward_). With gst.itc_2b_only = yes a bill's credit is taken in the
 *   month it is matched with GSTR-2B (claim_period), never in a filed month; reverse charge and our debit notes follow the books.
 *   Blocked credit (section 17(5)) went into cost when the expense bill was posted; it is shown and taken off.
 * - Set-off (dtGstSetoff_): IGST credit first (IGST, then CGST and SGST, all of it used before any other credit), CGST credit for CGST
 *   then IGST, SGST credit for SGST then IGST, cess for cess; the rest and the reverse charge tax in cash, head by head, from challans.
 *   Accounts may choose how the IGST credit is split. Posted by fin.gst_return.post; undone (not after filing) by a reversing journal.
 * - Files for the portals are made as JSON to upload; nothing is sent from here. Try them in the portal's own tool first.
 */
var GST_ACTIONS = {
  'gst.get': { p: 'fin.gst_return.view', fn: function (p, u) { return apiGstGet_(p, u); } },
  'gst.json': { p: 'fin.gst_return.view', fn: function (p, u) { return apiGstJson_(p, u); } },
  'gst.bring2b': { p: 'fin.gst2b_line.create', fn: function (p, u) { return apiGstBring2b_(p, u); } },
  'gst.match2b': { p: 'fin.gst2b_line.edit', fn: function (p, u) { return apiGstMatch2b_(p, u); } },
  'gst.link': { p: 'fin.gst2b_line.edit', fn: function (p, u) { return apiGstLink_(p, u); } },
  'gst.unlink': { p: 'fin.gst2b_line.edit', fn: function (p, u) { return apiGstUnlink_(p, u); } },
  'gst.setoff': { p: 'fin.gst_return.post', fn: function (p, u) { return apiGstPost_(p, u); } },
  'gst.undo': { p: 'fin.gst_return.post', fn: function (p, u) { return apiGstUndo_(p, u); } },
  'gst.filed': { p: 'fin.gst_return.post', fn: function (p, u) { return apiGstFiled_(p, u); } },
  'gst.challan': { p: 'fin.gst_challan.create', fn: function (p, u) { return apiGstChallan_(p, u); } },
  'gst.amSave': { p: 'fin.gst_amendment.create', fn: function (p, u) { return apiGstAmSave_(p, u); } },
  'gst.amDrop': { p: 'fin.gst_amendment.create', fn: function (p, u) { return apiGstAmDrop_(p, u); } },
  'einv.list': { p: 'fin.gst_return.view', fn: function (p, u) { return apiEinvList_(p, u); } },
  'einv.json': { p: 'fin.gst_return.create', fn: function (p, u) { return apiEinvJson_(p, u); } },
  'einv.save': { p: 'fin.gst_return.create', fn: function (p, u) { return apiEinvSave_(p, u); } },
  'einv.bring': { p: 'fin.gst_return.create', fn: function (p, u) { return apiEinvBring_(p, u); } },
  'eway.json': { p: 'fin.gst_return.create', fn: function (p, u) { return apiEwayJson_(p, u); } },
  'eway.save': { p: 'fin.gst_return.create', fn: function (p, u) { return apiEwaySave_(p, u); } }
};
var GST_HEADS_ = ['igst', 'cgst', 'sgst', 'cess'];
function dtGstZero_() { return { taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 }; }
function dtGstAdd_(t, x, sign) { ['taxable'].concat(GST_HEADS_).forEach(function (k) { t[k] = Ledger.r2(t[k] + (sign || 1) * dtNum_(x[k])); }); return t; }
function dtGstMonth_(v) { return dtYmd_(dtDay_(v)).slice(0, 7); }
function dtGstOk_(p) { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(p || ''))) throw new DtError('invalid', 'invalid', [{ field: 'period', message: 'Pick the month' }]); return String(p); }
function dtGstNorm_(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+/, ''); }
function dtGstDmy_(d, sep) { return Utilities.formatDate(dtDay_(d), 'Asia/Kolkata', 'dd' + (sep || '-') + 'MM' + (sep || '-') + 'yyyy'); }
/**
 * Drop 12.6: quarterly filing (QRMP). Settings gst.quarterly_from / gst.quarterly_to (YYYY-MM, the first month of a quarter / the last one).
 * The quarter's returns, set-off and figures are those of its last month (close); the two months before have only the IFF and PMT-06.
 */
function dtGstQ_(user, period) {
  var f = String(dtSetting_(user, 'gst.quarterly_from', '') || '').trim(), t = String(dtSetting_(user, 'gst.quarterly_to', '') || '').trim(), ok = function (x) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(x); };
  if (!ok(f) || period < f || (ok(t) && period > t)) return { quarterly: false, months: [period], close: period, all: [period] };
  var m = Number(period.slice(5)), end = dtPeriodAdd_(period, (3 - m % 3) % 3), all = [dtPeriodAdd_(end, -2), dtPeriodAdd_(end, -1), end];
  return { quarterly: true, months: period === end ? all : [period], close: end, all: all };
}
/** What each return is due on (the 22nd or the 24th for a quarterly GSTR-3B, by state). */
var GST_22_ = ['22', '23', '24', '26', '27', '29', '30', '31', '32', '33', '34', '35', '36', '37'];
function dtGstDue_(cx, period, q) { var n = dtPeriodAdd_(period, 1) + '-'; return q.quarterly ? (q.close === period ? { r1: n + '13', r3b: n + (GST_22_.indexOf(cx.state) >= 0 ? '22' : '24') } : { iff: n + '13', pmt: n + '25' }) : { r1: n + '11', r3b: n + '20' }; }
/** PMT-06 of the first two months: the fixed sum (35 % of last quarter's cash, or all of the last month's when monthly then), or the tax of the quarter so far. */
function dtGstPmt_(user, cx, period, q, rets) {
  var prev = dtPeriodAdd_(q.all[0], -1), pq = dtGstQ_(user, prev), r = rets[prev], s = r ? dtPayJson_(r.setoff, null) : null, fix = { total: 0, pct: pq.quarterly ? 35 : 100, known: !!s }, self = { total: 0 };
  GST_HEADS_.forEach(function (h) { fix[h] = s ? dtR0_(dtNum_((s.cash || {})[h]) * fix.pct / 100) : 0; fix.total = Ledger.r2(fix.total + fix[h]); });
  var list = q.all.filter(function (m) { return m <= period; }), b = dtGst3b_(user, Object.assign({}, cx, { months: function () { return list; } }), period, {});
  GST_HEADS_.forEach(function (h) { self[h] = b.short[h]; self.total = Ledger.r2(self.total + b.short[h]); });
  return { fixed: fix, self: self };
}
/** The GSTINs of the company's branches; a branch without one goes with the head office. */
function dtGstCtx_(user, p) {
  var brs = Store.find('mdm.branch', function (b) { return b.company_id === user.companyId; }), head = brs.filter(function (b) { return b.branch_type === 'head_office' && b.gstin; })[0] || brs.filter(function (b) { return b.gstin; })[0] || brs[0] || {};
  var gst = []; brs.forEach(function (b) { if (b.gstin && gst.indexOf(b.gstin) < 0) gst.push(String(b.gstin)); });
  var g = p && p.gstin && gst.indexOf(p.gstin) >= 0 ? p.gstin : String(head.gstin || gst[0] || ''), byBr = {};
  brs.forEach(function (b) { byBr[b.id] = String(b.gstin || head.gstin || ''); });
  var br = brs.filter(function (b) { return b.gstin === g; })[0] || head;
  return { months: function (period) { return dtGstQ_(user, period).months; }, close: function (period) { return dtGstQ_(user, period).close; }, gstins: gst, gstin: g, branch: br, state: g ? g.slice(0, 2) : String(br.state_code || ''), mine: function (branchId) { return (byBr[branchId] === undefined ? String(head.gstin || '') : byBr[branchId]) === g; } };
}

/* ---------------------------------------------------------------- Drop 12.6: corrections of returns already filed */
function dtGstAmends_(cx) { return Config.has('fin.gst_amendment') ? Store.find('fin.gst_amendment', function (a) { return String(a.gstin) === cx.gstin && a.status === 'open'; }) : []; }
/** The bill as corrected by that month. */
function dtGstFixed_(am, i, month) { var a = am.filter(function (x) { return x.invoice_id === i.id && !x.credit_note_id && x.new_gstin && x.period <= month; }).pop(); return a ? Object.assign({}, i, { billing_gstin: a.new_gstin }) : i; }
/** The last day a month's documents can still be corrected: 30 November after its financial year (section 37(3)). */
function dtGstAmLast_(month) { var y = Number(month.slice(0, 4)); if (Number(month.slice(5)) < 4) y--; return (y + 1) + '-11-30'; }
function dtGstAmOut_(user, cx, period, rets) {
  var names = dtNames_(), today = dtYmd_(dtDay_()), filed = function (m) { var r = rets[m], c = rets[cx.close(m)]; return !!(r && r.gstr1_arn) || !!(c && c.gstr1_arn); }, can = user.can('fin.gst_amendment.create'), out = { can: can && !filed(period), rows: Store.find('fin.gst_amendment', function (a) { return String(a.gstin) === cx.gstin; }).sort(function (a, b) { return a.period < b.period ? 1 : -1; }).map(function (a) {
    var n = a.credit_note_id ? Store.get('sales.credit_note', a.credit_note_id) : null, i = Store.get('sales.invoice', a.invoice_id) || {};
    return { id: a.id, version: a.version, kind: a.kind, no: n ? n.credit_no : i.invoice_no, month: a.old_period, period: a.period, was: a.old_gstin || '', now: a.new_gstin || '', sb: a.sb_no || '', reason: a.reason, status: a.status, by: names[a.created_by] || '', canDrop: can && a.status === 'open' && !filed(a.period) };
  }), docs: [] };
  if (!out.can) return out;
  var has = {}; out.rows.forEach(function (a) { if (a.status === 'open') has[a.no] = true; });
  var push = function (kind, x, no, date, gst, extra) { var m = dtGstMonth_(date); if (m < period && cx.months(period).indexOf(m) < 0 && filed(m) && today <= dtGstAmLast_(m) && !has[no]) out.docs.push(Object.assign({ kind: kind, id: x.id, no: no, date: dtYmd_(date), month: m, gstin: gst, party: dtParty_(x.customer_party_id).name, value: dtNum_(x.grand_total || x.total_value) }, extra || {})); };
  var lim = dtNum_(dtSetting_(user, 'gst.b2cl_limit', '100000')), noted = {}; Store.find('sales.credit_note', function (c) { return c.company_id === user.companyId && c.status === 'posted' && dtBool_(c.reduce_gst) && cx.mine(c.branch_id); }).forEach(function (c) { noted[c.invoice_id] = true; var i = Store.get('sales.invoice', c.invoice_id) || {}; if (i.billing_gstin) push('note_gstin', c, c.credit_no, c.credit_date, i.billing_gstin); });
  Store.find('sales.invoice', function (i) { return i.company_id === user.companyId && i.status === 'issued' && cx.mine(i.branch_id); }).forEach(function (i) {
    if (i.invoice_type === 'export' || String(i.place_of_supply) === '96') push('shipping', i, i.invoice_no, i.invoice_date, '');
    else if (i.billing_gstin) push('buyer_gstin', i, i.invoice_no, i.invoice_date, i.billing_gstin);
    else if (!noted[i.id] && (String(i.place_of_supply) === cx.state || dtNum_(i.grand_total) <= lim)) push('now_registered', i, i.invoice_no, i.invoice_date, '');
  });
  out.docs.sort(function (a, b) { return a.date < b.date ? 1 : -1; }); out.docs = out.docs.slice(0, 300);
  return out;
}
/** gst.amSave {gstin, period, kind, docId, new_gstin | sb_no, sb_date, port_code, reason}. */
function apiGstAmSave_(p, user) {
  var cx = dtGstCtx_(user, p), period = dtGstOk_(p.period), errs = [], rets = dtGstReturns_(cx), o = dtGstAmOut_(user, cx, period, rets), doc = o.docs.filter(function (x) { return x.id === p.docId && x.kind === p.kind; })[0], g = String(p.new_gstin || '').trim().toUpperCase(), sbOn = p.sb_date ? dtDateIn_(p.sb_date) : null;
  if (!o.can) throw new DtError('invalid', 'GSTR-1 of this period is already filed: pick a later one');
  if (cx.close(period) !== period && p.kind !== 'buyer_gstin' && p.kind !== 'note_gstin') errs.push({ field: 'kind', message: 'Report this in the quarter\'s return' });
  if (!doc) errs.push({ field: 'docId', message: 'Pick a document of a filed return that can still be corrected' });
  if (p.kind === 'shipping') { if (!String(p.sb_no || '').trim()) errs.push({ field: 'sb_no', message: 'msg.required' }); if (!sbOn || sbOn === 'bad' || sbOn > dtDay_() || (doc && dtYmd_(sbOn) < doc.date)) errs.push({ field: 'sb_date', message: 'Pick the date of the shipping bill' }); if (!/^[A-Z0-9]{6}$/i.test(String(p.port_code || '').trim())) errs.push({ field: 'port_code', message: 'Six letters and numbers' }); }
  else if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(g)) errs.push({ field: 'new_gstin', message: 'Enter the right GSTIN' }); else if (doc && g === String(doc.gstin)) errs.push({ field: 'new_gstin', message: 'That is the GSTIN already reported' }); else if (g === cx.gstin) errs.push({ field: 'new_gstin', message: 'That is our own GSTIN' });
  if (!String(p.reason || '').trim()) errs.push({ field: 'reason', message: 'Say why' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var n = p.kind === 'note_gstin' ? Store.get('sales.credit_note', doc.id) : null, ship = p.kind === 'shipping';
  Tx.run('gst_amend', user, function (tx) {
    var a = tx.insert('fin.gst_amendment', { gstin: cx.gstin, period: period, kind: p.kind, invoice_id: n ? n.invoice_id : doc.id, credit_note_id: n ? n.id : '', old_period: doc.month, old_gstin: ship ? '' : doc.gstin, new_gstin: ship ? '' : g, sb_no: ship ? String(p.sb_no).trim() : '', sb_date: ship ? sbOn : '', port_code: ship ? String(p.port_code).trim().toUpperCase() : '', reason: String(p.reason).trim(), status: 'open' });
    tx.log('fin.gst_amendment', a.id, 'amend', doc.no + ' of ' + doc.month + ' corrected in GSTR-1 of ' + period);
  });
  return apiGstGet_({ gstin: cx.gstin, period: period }, user);
}
function apiGstAmDrop_(p, user) {
  var a = Config.has('fin.gst_amendment') ? Store.get('fin.gst_amendment', p.id) : null; if (!a || a.status !== 'open') throw new DtError('not_found', 'Not found'); var cx = dtGstCtx_(user, { gstin: a.gstin }), r = dtGstReturns_(cx)[a.period]; if (r && r.gstr1_arn) throw new DtError('invalid', 'GSTR-1 of ' + a.period + ' is filed');
  Tx.run('gst_amend', user, function (tx) { tx.update('fin.gst_amendment', a.id, { status: 'cancelled' }, p.version); });
  return apiGstGet_({ gstin: a.gstin, period: p.period || a.period }, user);
}

/* ---------------------------------------------------------------- GSTR-1 */
/** The GSTR-1 tables of a month. */
function dtGstR1_(user, cx, period, plain) {
  var inMonths = cx.months(period), inM = function (d) { return inMonths.indexOf(dtGstMonth_(d)) >= 0; }, am = plain ? [] : dtGstAmends_(cx), r = { b2b: [], b2cl: [], b2cs: {}, exp: [], cdnr: [], cdnur: [], nil: {}, at: {}, txpd: {}, hsn: { b2b: {}, b2c: {} }, docs: [], problems: [], total: dtGstZero_(), zero: dtGstZero_(), nilTotal: 0, unreg: {} };
  var limit = dtNum_(dtSetting_(user, 'gst.b2cl_limit', '100000')), uoms = {}, hsnD = {};
  Store.all('mdm.uom').forEach(function (u) { uoms[u.code] = u; }); Store.all('mdm.hsn_sac').forEach(function (h) { hsnD[String(h.code)] = h; });
  var rates = function (lines) {   // taxed lines by rate; the rest nil
    var by = {}, nil = 0;
    lines.forEach(function (l) {
      var tc = dtTaxCode_(l.tax_code_id), rt = dtNum_(tc.gst_rate);
      if (!rt) { nil = Ledger.r2(nil + dtNum_(l.taxable_value)); return; }
      var x = by[rt] = by[rt] || Object.assign({ rt: rt }, dtGstZero_()); x.taxable = Ledger.r2(x.taxable + dtNum_(l.taxable_value)); GST_HEADS_.forEach(function (k) { x[k] = Ledger.r2(x[k] + dtNum_(l[k])); });
    });
    return { items: Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return by[k]; }), nil: nil };
  };
  var hsn = function (side, l, hsnCode, sign, qty, uom) {
    var tc = dtTaxCode_(l.tax_code_id), code = String(hsnCode || ''), svc = /^99/.test(code), u = uoms[uom] || {}, uqc = svc ? 'NA' : String(u.gst_uqc || 'OTH'), key = [code, uqc, dtNum_(tc.gst_rate)].join('|');
    var x = r.hsn[side][key] = r.hsn[side][key] || Object.assign({ hsn: code, desc: (hsnD[code] || {}).description || '', uqc: uqc, rt: dtNum_(tc.gst_rate), qty: 0 }, dtGstZero_());
    if (!svc) x.qty = Math.round((x.qty + sign * qty) * 1000) / 1000;
    x.taxable = Ledger.r2(x.taxable + sign * dtNum_(l.taxable_value)); GST_HEADS_.forEach(function (k) { x[k] = Ledger.r2(x[k] + sign * dtNum_(l[k])); });
  };
  var nilAdd = function (reg, pos, amt) { var k = (pos === cx.state ? 'INTRA' : 'INTR') + (reg ? 'B2B' : 'B2C'); r.nil[k] = Ledger.r2((r.nil[k] || 0) + amt); r.nilTotal = Ledger.r2(r.nilTotal + amt); };
  var csAdd = function (pos, it, sign) {
    var k = pos + '|' + it.rt, x = r.b2cs[k] = r.b2cs[k] || Object.assign({ pos: pos, rt: it.rt, intra: pos === cx.state }, dtGstZero_()); dtGstAdd_(x, it, sign);
  };
  var unreg = function (pos, it, sign) { if (pos === cx.state || pos === '96') return; var x = r.unreg[pos] = r.unreg[pos] || Object.assign({ pos: pos }, dtGstZero_()); dtGstAdd_(x, it, sign); };
  var lineBy = {}; Store.find('sales.invoice_line', function () { return true; }).forEach(function (l) { (lineBy[l.invoice_id] = lineBy[l.invoice_id] || []).push(l); });
  var kindOf = function (i) { return i.invoice_type === 'export' || String(i.place_of_supply) === '96' ? 'exp' : i.billing_gstin ? 'b2b' : String(i.place_of_supply) !== cx.state && dtNum_(i.grand_total) > limit ? 'b2cl' : 'b2cs'; };
  var invs = Store.find('sales.invoice', function (i) { return i.company_id === user.companyId && cx.mine(i.branch_id) && inM(i.invoice_date); });
  invs.filter(function (i) { return i.status === 'issued'; }).sort(function (a, b) { return String(a.invoice_no).localeCompare(String(b.invoice_no)); }).forEach(function (i) {
    var ls = lineBy[i.id] || [], x = rates(ls), k = kindOf(i), pos = String(i.place_of_supply || cx.state), d = { id: i.id, no: i.invoice_no, date: dtYmd_(i.invoice_date), value: dtNum_(i.grand_total), pos: pos, party: dtParty_(i.customer_party_id).name, gstin: i.billing_gstin || '', items: x.items, irn: i.irn || '', lut: dtBool_(i.export_under_lut) };
    ls.forEach(function (l) { hsn(k === 'b2b' ? 'b2b' : 'b2c', l, l.hsn_sac, 1, dtNum_(l.qty), l.uom_code); });
    if (k === 'exp') { var ex = x.items.slice(); if (x.nil) ex.push(Object.assign({ rt: 0 }, dtGstZero_(), { taxable: x.nil })); d.items = ex; if (ex.length) r.exp.push(d); ex.forEach(function (it) { dtGstAdd_(r.zero, it); }); return; }
    if (x.nil) nilAdd(!!i.billing_gstin, pos, x.nil);
    if (!x.items.length) return;
    if (k === 'b2b') r.b2b.push(d); else if (k === 'b2cl') r.b2cl.push(d); else x.items.forEach(function (it) { csAdd(pos, it, 1); });
    x.items.forEach(function (it) { dtGstAdd_(r.total, it); if (k !== 'b2b') unreg(pos, it, 1); });
    if (k === 'b2b' && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(d.gstin)) r.problems.push(i.invoice_no + ': the buyer\'s GSTIN ' + d.gstin + ' is not in the right form');
    ls.forEach(function (l) { if (String(l.hsn_sac || '').length < 4) r.problems.push(i.invoice_no + ': ' + l.description + ' has no HSN of at least 4 digits'); });
  });
  // Drop 17.7: goods sent to our own branch under another GSTIN, a supply in B2B
  var tinvs = Config.has('purchase.transfer_invoice') ? Store.find('purchase.transfer_invoice', function (x) { return x.company_id === user.companyId && cx.mine(x.from_branch_id) && inM(x.invoice_date); }) : [];
  tinvs.filter(function (x) { return x.status === 'issued'; }).sort(function (a, b) { return String(a.invoice_no).localeCompare(String(b.invoice_no)); }).forEach(function (x) {
    var ls = dtPayJson_(x.lines, []).map(function (l) { return { tax_code_id: l.tax_code_id, taxable_value: l.taxable, igst: l.igst, cgst: l.cgst, sgst: l.sgst, cess: 0, hsn_sac: l.hsn, qty: l.qty, uom_code: l.uom }; }), rr = rates(ls);
    ls.forEach(function (l) { hsn('b2b', l, l.hsn_sac, 1, dtNum_(l.qty), l.uom_code); });
    var d = { id: x.id, no: x.invoice_no, date: dtYmd_(x.invoice_date), value: dtNum_(x.total_value), pos: String(x.place_of_supply || ''), party: dtBranchName_(x.to_branch_id) || '', gstin: String(x.to_gstin || ''), items: rr.items, irn: '', lut: false, transfer: true };
    if (rr.nil) nilAdd(true, d.pos, rr.nil);
    if (!rr.items.length) return;
    r.b2b.push(d); rr.items.forEach(function (it) { dtGstAdd_(r.total, it); });
  });
  var cLines = {}; Store.find('sales.credit_note_line', function () { return true; }).forEach(function (l) { (cLines[l.credit_note_id] = cLines[l.credit_note_id] || []).push(l); });
  var notes = Store.find('sales.credit_note', function (c) { return c.company_id === user.companyId && cx.mine(c.branch_id) && inM(c.credit_date) && c.status === 'posted'; });
  notes.filter(function (c) { return dtBool_(c.reduce_gst); }).sort(function (a, b) { return String(a.credit_no).localeCompare(String(b.credit_no)); }).forEach(function (c) {
    var ls = (cLines[c.id] || []).filter(function (l) { return dtNum_(l.qty) > 0; }), x = rates(ls), i = dtGstFixed_(am, Store.get('sales.invoice', c.invoice_id) || {}, dtGstMonth_(c.credit_date)), k = kindOf(i), pos = String(c.place_of_supply || cx.state), reg = i.billing_gstin || '';
    var d = { id: c.id, no: c.credit_no, date: dtYmd_(c.credit_date), value: dtNum_(c.total_value), pos: pos, party: dtParty_(c.customer_party_id).name, gstin: reg, against: i.invoice_no || '', items: x.items, lut: dtBool_(i.export_under_lut) };
    ls.forEach(function (l) { var il = Store.get('sales.invoice_line', l.invoice_line_id) || {}; hsn(k === 'b2b' ? 'b2b' : 'b2c', l, il.hsn_sac, -1, c.reason_kind === 'goods_return' || c.reason_kind === 'short_supply' ? dtNum_(l.qty) : 0, il.uom_code); });   // a lower price takes no quantity back
    if (k === 'exp') { var ex = x.items.slice(); if (x.nil) ex.push(Object.assign({ rt: 0 }, dtGstZero_(), { taxable: x.nil })); d.items = ex; d.typ = d.lut ? 'EXPWOP' : 'EXPWP'; if (ex.length) r.cdnur.push(d); ex.forEach(function (it) { dtGstAdd_(r.zero, it, -1); }); return; }
    if (x.nil) nilAdd(!!reg, pos, -x.nil);
    if (!x.items.length) return;
    if (k === 'b2b') r.cdnr.push(d); else if (k === 'b2cl') { d.typ = 'B2CL'; r.cdnur.push(d); } else x.items.forEach(function (it) { csAdd(pos, it, -1); });
    x.items.forEach(function (it) { dtGstAdd_(r.total, it, -1); if (k !== 'b2b') unreg(pos, it, -1); });
  });
  // Drop 12.6: corrections of earlier returns, reported now (the value and the tax stay: those are corrected with credit notes)
  r.b2ba = []; r.cdnra = []; r.expa = []; r.b2csa = {};
  am.filter(function (a) { return inMonths.indexOf(a.period) >= 0; }).forEach(function (a) {
    var i = Store.get('sales.invoice', a.invoice_id) || {}, n = a.credit_note_id ? Store.get('sales.credit_note', a.credit_note_id) : null, src = n || i, x = rates(n ? (cLines[n.id] || []).filter(function (l) { return dtNum_(l.qty) > 0; }) : lineBy[i.id] || []), pos = String(src.place_of_supply || cx.state);
    var d = { id: src.id, no: n ? n.credit_no : i.invoice_no, date: dtYmd_(n ? n.credit_date : i.invoice_date), value: dtNum_(n ? n.total_value : i.grand_total), pos: pos, party: dtParty_(src.customer_party_id).name, gstin: a.new_gstin || '', was: a.old_gstin || '', items: x.items, lut: dtBool_(i.export_under_lut), against: n ? i.invoice_no : '', sb: a.sb_no || '', sbDate: dtYmd_(a.sb_date), port: a.port_code || '', amend: true };
    if (a.kind === 'buyer_gstin') r.b2ba.push(d); else if (a.kind === 'note_gstin') r.cdnra.push(d);
    else if (a.kind === 'shipping') { if (x.nil) d.items = d.items.concat([Object.assign({ rt: 0 }, dtGstZero_(), { taxable: x.nil })]); r.expa.push(d); }
    else {
      r.b2b.push(d); x.items.forEach(function (it) { unreg(pos, it, -1); });
      var base = dtGstR1_(user, Object.assign({}, cx, { months: function () { return [String(a.old_period)]; } }), String(a.old_period), true), gone = am.filter(function (b) { return b.kind === 'now_registered' && b.old_period === a.old_period && b.period <= a.period; });
      x.items.forEach(function (it) {
        var key = a.old_period + '|' + pos + '|' + it.rt, row = base.b2cs.filter(function (z) { return z.pos === pos && z.rt === it.rt; })[0] || Object.assign({ pos: pos, rt: it.rt, intra: pos === cx.state }, dtGstZero_()), out = Object.assign({}, row);
        gone.forEach(function (b) { var bi = Store.get('sales.invoice', b.invoice_id) || {}; if (String(bi.place_of_supply || cx.state) === pos) rates(lineBy[bi.id] || []).items.forEach(function (z) { if (z.rt === it.rt) dtGstAdd_(out, z, -1); }); });
        r.b2csa[key] = Object.assign(out, { month: a.old_period });
      });
    }
  });
  r.b2csa = Object.keys(r.b2csa).sort().map(function (k) { return r.b2csa[k]; });
  // advances: received this month and not used in it; earlier ones used now
  var je = {}, jl = {}, rcNo = {}; Store.find('fin.journal_entry', function (e) { return inM(e.posting_date) && (e.source_table === 'fin.receipt' || /^GST on advance /.test(String(e.narration || ''))); }).forEach(function (e) { je[e.id] = e; });
  Store.find('fin.receipt', function (x) { return dtBool_(x.is_advance); }).forEach(function (x) { rcNo[x.receipt_no] = x; });
  Store.find('fin.journal_line', function (l) { return !!je[l.journal_entry_id]; }).forEach(function (l) { jl[l.id] = l; });
  var adv = { now: {}, old: {} }, done = {};
  Store.find('fin.journal_tax_line', function (t) { return t.direction === 'output' && jl[t.journal_line_id]; }).forEach(function (t) {
    var l = jl[t.journal_line_id], e = je[l.journal_entry_id], rc = e.source_table === 'fin.receipt' ? Store.get('fin.receipt', e.source_id) : rcNo[String(e.narration).replace(/^GST on advance /, '').split(' ')[0]];
    if (!rc || !cx.mine(rc.branch_id)) return;
    var tc = dtTaxCode_(rc.advance_tax_code_id), amt = Ledger.r2(dtNum_(l.credit) - dtNum_(l.debit)), same = inM(rc.receipt_date), pos = String(t.place_of_supply || cx.state), k = pos + '|' + dtNum_(tc.gst_rate), box = adv[same ? 'now' : 'old'];
    var x = box[k] = box[k] || Object.assign({ pos: pos, rt: dtNum_(tc.gst_rate), intra: pos === cx.state }, dtGstZero_());
    x[t.component] = Ledger.r2(x[t.component] + amt);
    if (t.component === 'igst' || t.component === 'cgst') x.taxable = Ledger.r2(x.taxable + Math.abs(dtNum_(t.taxable_value)) * (amt < 0 ? -1 : 1));
  });
  var rows = function (box, sign) { return Object.keys(box).map(function (k) { return box[k]; }).filter(function (x) { return Math.abs(x.taxable) > 0.005; }).map(function (x) { return dtGstAdd_(Object.assign({}, x, dtGstZero_()), x, sign); }); };
  r.at = rows(adv.now, 1); r.txpd = rows(adv.old, -1);
  r.at.forEach(function (x) { dtGstAdd_(r.total, x); }); r.txpd.forEach(function (x) { dtGstAdd_(r.total, x, -1); });
  r.b2cs = Object.keys(r.b2cs).sort().map(function (k) { return r.b2cs[k]; }).filter(function (x) { return Math.abs(x.taxable) > 0.005 || Math.abs(x.igst + x.cgst + x.sgst) > 0.005; });
  ['b2b', 'b2c'].forEach(function (s) { r.hsn[s] = Object.keys(r.hsn[s]).sort().map(function (k) { return r.hsn[s][k]; }).filter(function (x) { return Math.abs(x.taxable) > 0.005 || x.qty; }); });
  r.unreg = Object.keys(r.unreg).sort().map(function (k) { return r.unreg[k]; });
  // documents issued, by the fixed part of the number
  var docs = function (num, name, list) {
    var by = {}; list.forEach(function (x) { var m = /^(.*?)(\d+)$/.exec(String(x.no)); if (!m) return; (by[m[1]] = by[m[1]] || []).push({ no: x.no, n: Number(m[2]), cancelled: x.cancelled }); });
    Object.keys(by).sort().forEach(function (k) {
      var l = by[k].sort(function (a, b) { return a.n - b.n; }), tot = l[l.length - 1].n - l[0].n + 1, can = l.filter(function (x) { return x.cancelled; }).length;
      if (tot !== l.length) r.problems.push(name + ' ' + l[0].no + ' to ' + l[l.length - 1].no + ': ' + (tot - l.length) + ' number(s) missing in between');
      r.docs.push({ num: num, name: name, from: l[0].no, to: l[l.length - 1].no, total: tot, cancelled: can + (tot - l.length), net: l.length - can });
    });
  };
  docs(1, 'Bills', invs.filter(function (i) { return i.status !== 'draft'; }).map(function (i) { return { no: i.invoice_no, cancelled: i.status === 'cancelled' }; }));
  docs(5, 'Credit notes', notes.map(function (c) { return { no: c.credit_no }; }));
  if (tinvs.length) docs(1, 'Branch transfer invoices', tinvs.map(function (x) { return { no: x.invoice_no, cancelled: x.status === 'cancelled' }; }));
  docs(6, 'Receipt vouchers', Store.find('fin.receipt', function (x) { return dtBool_(x.is_advance) && x.advance_tax_code_id && cx.mine(x.branch_id) && inM(x.receipt_date); }).map(function (x) { return { no: x.receipt_no }; }).slice(0));
  docs(8, 'Refund vouchers', Store.find('fin.refund_voucher', function (x) { return x.status === 'posted' && cx.mine(x.branch_id) && inM(x.refund_date) && dtNum_(x.refund_tax) > 0; }).map(function (x) { return { no: x.refund_no }; }));
  // receipts share one series with ordinary receipts: gaps there are not missing documents
  r.docs.filter(function (d) { return d.num === 6; }).forEach(function (d) { d.total = d.net; d.cancelled = 0; });
  r.problems = r.problems.filter(function (m) { return m.indexOf('Receipt vouchers') !== 0; });
  return r;
}
/** The portal's JSON for GSTR-1. */
function dtGstR1Json_(cx, period, r) {
  var n2 = function (x) { return Ledger.r2(x); }, item = function (it, i) {
    var d = { txval: n2(it.taxable), rt: it.rt }; if (it.igst) d.iamt = n2(it.igst); if (it.cgst || it.sgst) { d.camt = n2(it.cgst); d.samt = n2(it.sgst); } d.csamt = n2(it.cess); return { num: i + 1, itm_det: d };
  };
  var flat = function (it) { var d = { rt: it.rt, txval: n2(it.taxable), csamt: n2(it.cess) }; if (it.intra) { d.camt = n2(it.cgst); d.samt = n2(it.sgst); } else d.iamt = n2(it.igst); return d; };
  var group = function (list, key, make) { var by = {}, ord = []; list.forEach(function (x) { if (!by[x[key]]) { by[x[key]] = []; ord.push(x[key]); } by[x[key]].push(make(x)); }); return ord.map(function (k) { return [k, by[k]]; }); };
  var o = { gstin: cx.gstin, fp: period.slice(5) + period.slice(0, 4), version: 'GST3.2', hash: 'hash' };
  if (r.b2b.length) o.b2b = group(r.b2b, 'gstin', function (x) { return { inum: x.no, idt: dtGstDmy_(x.date), val: n2(x.value), pos: x.pos, rchrg: 'N', inv_typ: 'R', itms: x.items.map(item) }; }).map(function (g) { return { ctin: g[0], inv: g[1] }; });
  if (r.b2cl.length) o.b2cl = group(r.b2cl, 'pos', function (x) { return { inum: x.no, idt: dtGstDmy_(x.date), val: n2(x.value), itms: x.items.map(item) }; }).map(function (g) { return { pos: g[0], inv: g[1] }; });
  if (r.b2cs.length) o.b2cs = r.b2cs.map(function (x) { return Object.assign({ sply_ty: x.intra ? 'INTRA' : 'INTER', pos: x.pos, typ: 'OE' }, flat(x)); });
  if (r.exp.length) o.exp = [['WPAY', false], ['WOPAY', true]].map(function (t) { return { exp_typ: t[0], inv: r.exp.filter(function (x) { return x.lut === t[1]; }).map(function (x) { return { inum: x.no, idt: dtGstDmy_(x.date), val: n2(x.value), itms: x.items.map(function (it) { return { txval: n2(it.taxable), rt: it.rt, iamt: n2(it.igst), csamt: n2(it.cess) }; }) }; }) }; }).filter(function (g) { return g.inv.length; });
  if (r.cdnr.length) o.cdnr = group(r.cdnr, 'gstin', function (x) { return { ntty: 'C', nt_num: x.no, nt_dt: dtGstDmy_(x.date), val: n2(x.value), pos: x.pos, rchrg: 'N', inv_typ: 'R', itms: x.items.map(item) }; }).map(function (g) { return { ctin: g[0], nt: g[1] }; });
  if (r.cdnur.length) o.cdnur = r.cdnur.map(function (x) { var d = { typ: x.typ, ntty: 'C', nt_num: x.no, nt_dt: dtGstDmy_(x.date), val: n2(x.value), itms: x.items.map(item) }; if (x.typ === 'B2CL') d.pos = x.pos; return d; });
  if ((r.b2ba || []).length) o.b2ba = group(r.b2ba, 'gstin', function (x) { return { oinum: x.no, oidt: dtGstDmy_(x.date), inum: x.no, idt: dtGstDmy_(x.date), val: n2(x.value), pos: x.pos, rchrg: 'N', inv_typ: 'R', itms: x.items.map(item) }; }).map(function (g) { return { ctin: g[0], inv: g[1] }; });
  if ((r.cdnra || []).length) o.cdnra = group(r.cdnra, 'gstin', function (x) { return { ont_num: x.no, ont_dt: dtGstDmy_(x.date), ntty: 'C', nt_num: x.no, nt_dt: dtGstDmy_(x.date), val: n2(x.value), pos: x.pos, rchrg: 'N', inv_typ: 'R', itms: x.items.map(item) }; }).map(function (g) { return { ctin: g[0], nt: g[1] }; });
  if ((r.expa || []).length) o.expa = [['WPAY', false], ['WOPAY', true]].map(function (t) { return { exp_typ: t[0], inv: r.expa.filter(function (x) { return x.lut === t[1]; }).map(function (x) { return { oinum: x.no, oidt: dtGstDmy_(x.date), inum: x.no, idt: dtGstDmy_(x.date), val: n2(x.value), sbpcode: x.port, sbnum: x.sb, sbdt: dtGstDmy_(x.sbDate), itms: x.items.map(function (it) { return { txval: n2(it.taxable), rt: it.rt, iamt: n2(it.igst), csamt: n2(it.cess) }; }) }; }) }; }).filter(function (g) { return g.inv.length; });
  if ((r.b2csa || []).length) o.b2csa = r.b2csa.map(function (x) { return { omon: x.month.slice(5) + x.month.slice(0, 4), sply_ty: x.intra ? 'INTRA' : 'INTER', typ: 'OE', pos: x.pos, itms: [flat(x)] }; });
  var nk = Object.keys(r.nil).filter(function (k) { return r.nil[k]; });
  if (nk.length) o.nil = { inv: nk.map(function (k) { return { sply_ty: k, expt_amt: 0, nil_amt: n2(r.nil[k]), ngsup_amt: 0 }; }) };
  var ad = function (list) { return group(list, 'pos', function (x) { var f = flat(x); f.ad_amt = f.txval; delete f.txval; return f; }).map(function (g) { return { pos: g[0], sply_ty: g[0] === cx.state ? 'INTRA' : 'INTER', itms: g[1] }; }); };
  if (r.at.length) o.at = ad(r.at);
  if (r.txpd.length) o.txpd = ad(r.txpd);
  var hs = function (l) { return l.map(function (x, i) { return { num: i + 1, hsn_sc: x.hsn, desc: String(x.desc).slice(0, 30), uqc: x.uqc, qty: x.qty, rt: x.rt, txval: n2(x.taxable), iamt: n2(x.igst), camt: n2(x.cgst), samt: n2(x.sgst), csamt: n2(x.cess) }; }); };
  if (r.hsn.b2b.length || r.hsn.b2c.length) o.hsn = { hsn_b2b: hs(r.hsn.b2b), hsn_b2c: hs(r.hsn.b2c) };
  if (r.docs.length) o.doc_issue = { doc_det: group(r.docs, 'num', function (x) { return x; }).map(function (g) { return { doc_num: Number(g[0]), docs: g[1].map(function (x, i) { return { num: i + 1, from: x.from, to: x.to, totnum: x.total, cancel: x.cancelled, net_issue: x.net }; }) }; }) };
  return o;
}

/* ---------------------------------------------------------------- input credit */
/** Every posting of input GST, by journal: what it is, whose, how much. */
function dtGstInward_(user, cx) {
  var by = {}, jl = {}, je = {}, tl = Store.find('fin.journal_tax_line', function (t) { return t.direction === 'input' && GST_HEADS_.indexOf(t.component) >= 0; });
  Store.find('fin.journal_line', function () { return true; }).forEach(function (l) { jl[l.id] = l; }); Store.find('fin.journal_entry', function () { return true; }).forEach(function (e) { je[e.id] = e; });
  tl.forEach(function (t) {
    var l = jl[t.journal_line_id]; if (!l) return; var e = je[l.journal_entry_id]; if (!e) return;
    var x = by[e.id] = by[e.id] || Object.assign({ id: e.id, e: e, rcm: false, gstin: '' }, dtGstZero_()), amt = Ledger.r2(dtNum_(l.debit) - dtNum_(l.credit));
    x[t.component] = Ledger.r2(x[t.component] + amt);
    if (t.component === 'igst' || t.component === 'cgst') x.taxable = Ledger.r2(x.taxable + Math.abs(dtNum_(t.taxable_value)) * (amt < 0 ? -1 : 1));
    if (dtBool_(t.reverse_charge)) x.rcm = true;
    if (dtBool_(t.imported)) x.imp = true;   // Drop 19.89: IGST paid at customs
    if (t.party_gstin) x.gstin = String(t.party_gstin);
  });
  var fpRcm = {}; Store.find('fin.journal_tax_line', function (t) { return t.direction === 'reverse_charge'; }).forEach(function (t) { var l = jl[t.journal_line_id]; if (l) fpRcm[l.journal_entry_id] = true; });
  // blocked credit went into cost and has no input line: kept beside the bill, so the whole bill compares with GSTR-2B
  Store.find('fin.voucher', function (v) { return v.kind === 'expense_bill' && v.status === 'posted' && je[v.journal_entry_id]; }).forEach(function (v) {
    Store.find('fin.voucher_line', function (l) { return l.voucher_id === v.id && !l.deleted_at && l.itc === 'blocked' && dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.igst) > 0; }).forEach(function (l) {
      var x = by[v.journal_entry_id] = by[v.journal_entry_id] || Object.assign({ id: v.journal_entry_id, e: je[v.journal_entry_id], rcm: dtBool_(v.reverse_charge), gstin: '' }, dtGstZero_());
      dtGstAdd_(x.blk = x.blk || dtGstZero_(), { taxable: l.debit, igst: l.igst, cgst: l.cgst, sgst: l.sgst, cess: 0 });
    });
  });
  return Object.keys(by).map(function (k) {
    var x = by[k], st = String(x.e.source_table || '').replace(/\.cancel$/, ''), row = null; try { row = x.e.source_id ? Store.get(st, x.e.source_id) : null; } catch (err) { row = null; }   // Drop 17.7: a cancelled transfer invoice's reversal
    row = row || {}; x.rcm = x.rcm || !!fpRcm[x.id]; x.kind = st === 'purchase.debit_note' ? 'credit_note' : 'invoice';
    x.no = String(row.vendor_bill_no || row.vendor_credit_note_no || row.debit_no || row.freight_no || x.e.voucher_no); x.ours = String(row.bill_no || row.voucher_no || row.lc_no || row.freight_no || row.debit_no || x.e.voucher_no);
    var pid = row.vendor_party_id || row.party_id || row.charge_party_id || row.transporter_party_id || '', pt = pid ? dtParty_(pid) : {};
    x.party = pt.name || row.transporter_name || ''; x.gstin = x.gstin || pt.gstin || ''; x.date = dtYmd_(row.vendor_bill_date || row.vendor_credit_note_date || x.e.posting_date); x.month = dtGstMonth_(x.e.posting_date); x.branch = row.branch_id;
    if (st === 'purchase.quick_purchase') { x.no = String(row.bill_no || ''); x.ours = String(row.qp_no || ''); x.party = String(row.shop_name || ''); x.date = dtYmd_(row.bill_date); }   // Drop 23: a spot or emergency purchase's shop
    if (st === 'purchase.transfer_invoice') { x.branch = row.to_branch_id; x.no = x.ours = String(row.invoice_no || ''); x.party = 'Goods from ' + (dtBranchName_(row.from_branch_id) || 'branch'); x.gstin = String(row.from_gstin || ''); x.date = dtYmd_(row.invoice_date); }   // Drop 17.7
    x.tax = Ledger.r2(x.igst + x.cgst + x.sgst + x.cess);
    x.full = dtGstAdd_(dtGstZero_(), x); if (x.blk) dtGstAdd_(x.full, x.blk); x.blocked = x.blk ? dtGstTax_(x.blk) : 0;
    return x;
  }).filter(function (x) { return cx.mine(x.branch) && (Math.abs(x.tax) > 0.005 || x.blocked > 0.005); });
}
/** Blocked credit of the month: GST on expense bills that went into cost. {other, rcm}. */
function dtGstBlocked_(user, cx, period) {
  var out = { other: dtGstZero_(), rcm: dtGstZero_() };
  Store.find('fin.voucher', function (v) { return v.kind === 'expense_bill' && v.status === 'posted' && cx.mine(v.branch_id) && cx.months(period).indexOf(dtGstMonth_(v.voucher_date)) >= 0; }).forEach(function (v) {
    Store.find('fin.voucher_line', function (l) { return l.voucher_id === v.id && !l.deleted_at && l.itc === 'blocked' && dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.igst) > 0; }).forEach(function (l) { dtGstAdd_(out[dtBool_(v.reverse_charge) ? 'rcm' : 'other'], { taxable: l.debit, igst: l.igst, cgst: l.cgst, sgst: l.sgst, cess: 0 }); });
  });
  return out;
}
function dtGstReturns_(cx) { var m = {}; Store.find('fin.gst_return', function (r) { return String(r.gstin) === cx.gstin; }).forEach(function (r) { m[r.period] = r; }); return m; }
function dtGstClosed_(r) { return !!r && (r.status === 'filed' || r.status === 'set_off'); }
/** In which return a bill's credit is taken: '' while it waits for GSTR-2B. */
function dtGstClaim_(user, x, link) {
  if (x.rcm || x.imp || x.kind === 'credit_note') return x.month;   // Drop 19.89: IGST paid at customs is claimed in the bill of entry's month (GSTR-2B's import part is not read here)
  if (dtSetting_(user, 'gst.itc_2b_only', 'yes') !== 'yes') return x.month;
  return link ? String(link.claim_period || '') : '';
}
function dtGstItc_(user, cx, period) {
  var inw = dtGstInward_(user, cx), links = {}; Store.find('fin.gst2b_line', function (l) { return String(l.gstin) === cx.gstin && l.journal_entry_id; }).forEach(function (l) { links[l.journal_entry_id] = l; });
  var o = { rcm: dtGstZero_(), other: dtGstZero_(), imp: dtGstZero_(), held: dtGstZero_(), list: inw, links: links };
  inw.forEach(function (x) {
    x.link = links[x.id] || null; x.claim = dtGstClaim_(user, x, x.link);
    if (cx.months(period).indexOf(x.claim) >= 0) dtGstAdd_(x.rcm ? o.rcm : x.imp ? o.imp : o.other, x);   // Drop 19.89: imports in 4(A)(1)
    else if (!x.claim && x.month <= period) dtGstAdd_(o.held, x);
  });
  o.blocked = dtGstBlocked_(user, cx, period);
  // Drop 17.7: credit taken back (goods lost, 4(B)(1); unpaid after 180 days, 4(B)(2)) and brought back when paid (4(A)(5), 4(D)(1))
  var adj = typeof dtGstAdjust_ === 'function' ? dtGstAdjust_(user, cx, period) : { loss: dtGstZero_(), rule37: dtGstZero_(), reclaim: dtGstZero_(), list: [] };
  o.revLoss = adj.loss; o.rev37 = adj.rule37; o.reclaim = adj.reclaim; o.adjList = adj.list;
  o.net = dtGstAdd_(dtGstAdd_(dtGstAdd_(dtGstAdd_(dtGstAdd_(dtGstAdd_(dtGstZero_(), o.rcm), o.other), o.imp), o.reclaim), o.rev37, -1), o.revLoss, -1);
  return o;
}

/* ---------------------------------------------------------------- GSTR-3B and the set-off */
/** Output and reverse-charge tax in the books for the month, to compare. */
function dtGstBooks_(user, cx, period) {
  var je = {}, jl = {}, out = dtGstZero_(), rcm = dtGstZero_();
  var inMonths = cx.months(period); Store.find('fin.journal_entry', function (e) { return inMonths.indexOf(dtGstMonth_(e.posting_date)) >= 0; }).forEach(function (e) { je[e.id] = e; });
  Store.find('fin.journal_line', function (l) { return !!je[l.journal_entry_id]; }).forEach(function (l) { jl[l.id] = l; });
  Store.find('fin.journal_tax_line', function (t) { return jl[t.journal_line_id] && (t.direction === 'output' || t.direction === 'reverse_charge') && GST_HEADS_.indexOf(t.component) >= 0; }).forEach(function (t) {
    var l = jl[t.journal_line_id], e = je[l.journal_entry_id], row = null; try { row = e.source_id ? Store.get(String(e.source_table).replace(/\.cancel$/, ''), e.source_id) : null; } catch (x) { row = null; }
    if (!cx.mine((row || {}).branch_id)) return;
    var box = t.direction === 'output' ? out : rcm, amt = Ledger.r2(dtNum_(l.credit) - dtNum_(l.debit));
    box[t.component] = Ledger.r2(box[t.component] + amt);
    if (t.component === 'igst' || t.component === 'cgst') box.taxable = Ledger.r2(box.taxable + Math.abs(dtNum_(t.taxable_value)) * (amt < 0 ? -1 : 1));
  });
  return { out: out, rcm: rcm };
}
/** Credit brought forward per head: the opening balance of the input ledgers, what earlier returns took, less what they used. */
function dtGstCreditFwd_(user, cx, period, rets) {
  var c = { igst: 0, cgst: 0, sgst: 0, cess: 0 }, je = {}, led = {};
  if (cx.gstins.length <= 1 || (cx.branch && cx.branch.branch_type === 'head_office')) {   // the opening voucher has no branch: it belongs to the head office's GSTIN
    Store.find('fin.journal_entry', function (e) { return e.voucher_type === 'opening'; }).forEach(function (e) { je[e.id] = true; });
    GST_HEADS_.forEach(function (h) { var id = Config.setting(user.companyId, 'ledger.' + h + '_input', ''); if (id) led[id] = h; });
    Store.find('fin.journal_line', function (l) { return je[l.journal_entry_id] && led[l.ledger_id]; }).forEach(function (l) { c[led[l.ledger_id]] = Ledger.r2(c[led[l.ledger_id]] + dtNum_(l.debit) - dtNum_(l.credit)); });
  }
  Object.keys(rets).forEach(function (k) {
    if (k >= period || !dtGstClosed_(rets[k])) return;
    var s = dtPayJson_(rets[k].setoff, null); if (!s) return;
    GST_HEADS_.forEach(function (h) { c[h] = Ledger.r2(c[h] + dtNum_(s.itc[h]) - dtNum_(s.used[h])); });
  });
  return c;
}
/** The electronic cash ledger per head: challans less cash used. */
function dtGstCash_(cx, rets) {
  var c = { igst: 0, cgst: 0, sgst: 0, cess: 0, interest: 0, late_fee: 0 };
  Store.find('fin.gst_challan', function (x) { return String(x.gstin) === cx.gstin && x.status === 'posted'; }).forEach(function (x) { Object.keys(c).forEach(function (h) { c[h] = Ledger.r2(c[h] + dtNum_(x[h])); }); });
  Object.keys(rets).forEach(function (k) { if (!dtGstClosed_(rets[k])) return; var s = dtPayJson_(rets[k].setoff, null); if (s) Object.keys(c).forEach(function (h) { c[h] = Ledger.r2(c[h] - dtNum_((s.cash || {})[h])); }); });
  return c;
}
/** Section 49A, 49B and rule 88A. tax, credit: {igst, cgst, sgst, cess}; want: IGST credit to use for CGST, when chosen. */
function dtGstSetoff_(tax, credit, want) {
  var m = {}, left = {}, due = {}; GST_HEADS_.forEach(function (h) { left[h] = Math.max(0, dtNum_(credit[h])); due[h] = Math.max(0, dtNum_(tax[h])); m[h] = {}; });
  var use = function (from, to, amt) { var a = Ledger.r2(Math.max(0, Math.min(amt === undefined ? Infinity : amt, left[from], due[to]))); if (!a) return; m[to][from] = Ledger.r2((m[to][from] || 0) + a); left[from] = Ledger.r2(left[from] - a); due[to] = Ledger.r2(due[to] - a); };
  use('igst', 'igst');
  var r = left.igst, lo = Ledger.r2(Math.max(0, Math.min(due.cgst, r - due.sgst))), hi = Ledger.r2(Math.min(due.cgst, r)), toC;
  var nc = Math.max(0, due.cgst - left.cgst), ns = Math.max(0, due.sgst - left.sgst);
  if (want !== undefined && want !== null && want !== '') toC = dtNum_(want);
  else if (nc + ns <= 0) toC = Ledger.r2(Math.min(hi, r / 2));
  else if (nc + ns >= r) toC = Ledger.r2(r * nc / (nc + ns));
  else toC = Ledger.r2(nc + (r - nc - ns) / 2);   // enough for both: what is over is used up too, half each
  toC = Math.max(lo, Math.min(hi, toC));
  use('igst', 'cgst', toC); use('igst', 'sgst'); use('igst', 'cgst');
  use('cgst', 'cgst'); use('sgst', 'sgst'); use('cgst', 'igst'); use('sgst', 'igst'); use('cess', 'cess');
  var used = {}; GST_HEADS_.forEach(function (h) { used[h] = 0; }); GST_HEADS_.forEach(function (t) { Object.keys(m[t]).forEach(function (f) { used[f] = Ledger.r2(used[f] + m[t][f]); }); });
  return { by: m, used: used, cash: due, left: left, toCgst: (m.cgst.igst || 0), range: { from: lo, to: hi } };
}
function dtGst3b_(user, cx, period, p) {
  var r1 = dtGstR1_(user, cx, period), itc = dtGstItc_(user, cx, period), books = dtGstBooks_(user, cx, period), rets = dtGstReturns_(cx);
  var fwd = dtGstCreditFwd_(user, cx, period, rets), credit = {}, tax = {}, f = { outward: dtGstAdd_(dtGstZero_(), r1.total), zero: r1.zero, nil: r1.nilTotal, rcm: books.rcm, unreg: r1.unreg, itcRcm: itc.rcm, itcOther: itc.other, itcImport: itc.imp, revLoss: itc.revLoss, rev37: itc.rev37, reclaim: itc.reclaim, blockedRcm: itc.blocked.rcm, blockedOther: itc.blocked.other, held: itc.held, net: itc.net };
  GST_HEADS_.forEach(function (h) { tax[h] = Ledger.r2(r1.total[h] + r1.zero[h]); credit[h] = Ledger.r2(fwd[h] + itc.net[h]); });
  var so = dtGstSetoff_(tax, credit, p && p.toCgst), cash = {}, have = dtGstCash_(cx, rets), short = {}, total = 0;
  GST_HEADS_.forEach(function (h) { cash[h] = Ledger.r2(so.cash[h] + Math.max(0, books.rcm[h])); }); cash.interest = Ledger.r2(Math.max(0, dtNum_(p && p.interest))); cash.late_fee = Ledger.r2(Math.max(0, dtNum_(p && p.lateFee)));
  Object.keys(cash).forEach(function (h) { short[h] = Ledger.r2(Math.max(0, cash[h] - have[h])); total = Ledger.r2(total + short[h]); });
  var diff = {}, bad = 0; GST_HEADS_.forEach(function (h) { diff[h] = Ledger.r2(tax[h] - books.out[h]); bad = Ledger.r2(bad + Math.abs(diff[h])); });
  return { r1: r1, itc: itc, figures: f, tax: tax, fwd: fwd, credit: credit, so: so, cash: cash, have: have, short: short, shortTotal: total, booksDiff: bad, rets: rets, negative: GST_HEADS_.some(function (h) { return tax[h] < -0.005 || credit[h] < -0.005; }) };
}
function dtGstKey_(b) { return JSON.stringify([b.tax, b.figures.rcm, b.figures.net]); }
/** gst.get {gstin?, period?, toCgst?, interest?, lateFee?}: the month's returns, input credit, set-off and challans. */
function apiGstGet_(p, user) {
  var cx = dtGstCtx_(user, p), period = p.period ? dtGstOk_(p.period) : dtGstMonth_(dtAddDays_(dtDay_(dtYmd_(dtDay_()).slice(0, 8) + '01'), -1));
  var q = dtGstQ_(user, period), b = dtGst3b_(user, cx, period, p), ret = b.rets[period] || null, snap = ret ? dtPayJson_(ret.setoff, null) : null, names = {}; Store.all('mdm.gst_state').forEach(function (s) { names[s.code] = s.name; });
  var lines = Store.find('fin.gst2b_line', function (l) { return String(l.gstin) === cx.gstin; }), byId = {}; b.itc.list.forEach(function (x) { byId[x.id] = x; });
  var out2b = function (l) { var x = byId[l.journal_entry_id]; return { id: l.id, version: l.version, period: l.period, type: l.doc_type, gstin: l.supplier_gstin, name: l.supplier_name || '', no: l.doc_no, date: dtYmd_(l.doc_date), taxable: dtNum_(l.taxable), tax: dtGstTax_(l), available: dtBool_(l.itc_available), rcm: dtBool_(l.reverse_charge), how: l.how || '', claim: l.claim_period || '', note: l.note || '', bill: x ? { id: x.id, no: x.no, ours: x.ours, tax: x.tax, party: x.party } : null, fixed: !!l.claim_period && dtGstClosed_(b.rets[l.claim_period]) }; };
  var inOut = function (x) { return { id: x.id, no: x.no, ours: x.ours, party: x.party, gstin: x.gstin, date: x.date, month: x.month, taxable: x.taxable, tax: x.tax, blocked: x.blocked, rcm: x.rcm, kind: x.kind, claim: x.claim, source: dtJournalSource_(x.e) }; };
  var open = b.itc.list.filter(function (x) { return !x.link && !x.rcm && !x.imp && x.month <= period; });
  var only = lines.filter(function (l) { return !l.journal_entry_id && l.period <= period && dtBool_(l.reverse_charge) === false; });
  return {
    q: { on: q.quarterly, close: q.close, months: q.all, due: dtGstDue_(cx, period, q), pmt: q.quarterly && q.close !== period ? dtGstPmt_(user, cx, period, q, b.rets) : null }, amend: Config.has('fin.gst_amendment') ? dtGstAmOut_(user, cx, period, b.rets) : null,
    int37: dtGst37Interest_(user, cx, period),   // Drop 17.12
    gstins: cx.gstins, gstin: cx.gstin, period: period, today: dtYmd_(dtDay_()), states: names, r1: b.r1, r3: b.figures, tax: b.tax, fwd: b.fwd, credit: b.credit, so: b.so, cash: b.cash, have: b.have, short: b.short, shortTotal: b.shortTotal, booksDiff: b.booksDiff, negative: b.negative,
    ret: ret ? { id: ret.id, version: ret.version, status: ret.status, r1Arn: ret.gstr1_arn || '', r1On: dtYmd_(ret.gstr1_filed_on), r3Arn: ret.gstr3b_arn || '', r3On: dtYmd_(ret.gstr3b_filed_on), setoff: snap, changed: !!snap && snap.key !== dtGstKey_(b) } : null,
    earlier: Object.keys(b.rets).length > 0 && Object.keys(b.rets).some(function (k) { return k > period && dtGstClosed_(b.rets[k]); }),
    b2b: { open: open.map(function (x) { var o = inOut(x), c = only.filter(function (l) { return dtGstSame_(x, l, true); })[0]; o.like = c ? c.id : ''; return o; }), only: only.map(function (l) { var o = out2b(l), c = open.filter(function (x) { return dtGstSame_(x, l, true); })[0]; o.like = c ? inOut(c) : null; return o; }),
      matched: lines.filter(function (l) { return l.journal_entry_id && (l.period === period || l.claim_period === period); }).map(out2b), count: lines.filter(function (l) { return l.period === period; }).length, rule: dtSetting_(user, 'gst.itc_2b_only', 'yes') },
    register: b.itc.list.filter(function (x) { return x.claim === period || x.month === period; }).map(inOut),
    challans: Store.find('fin.gst_challan', function (x) { return String(x.gstin) === cx.gstin; }).sort(function (a, c) { return dtDay_(c.paid_on) - dtDay_(a.paid_on); }).slice(0, 40).map(function (x) { return { no: x.challan_no, on: dtYmd_(x.paid_on), total: dtNum_(x.total) }; }),
    banks: Store.find('mdm.bank_account', function (x) { return x.company_id === user.companyId && x.account_kind !== 'cash'; }).map(function (x) { return { id: x.id, name: dtBrcName_(x) }; }),
    can: { bring: user.can('fin.gst2b_line.create'), match: user.can('fin.gst2b_line.edit'), post: user.can('fin.gst_return.post'), challan: user.can('fin.gst_challan.create'), einv: user.can('fin.gst_return.create') }
  };
}
function apiGstJson_(p, user) {
  var cx = dtGstCtx_(user, p), period = dtGstOk_(p.period); if (!cx.gstin) throw new DtError('invalid', 'Enter the branch\'s GSTIN on Branches first');
  var q = dtGstQ_(user, period), r = dtGstR1_(user, cx, period), iff = q.quarterly && q.close !== period, rets = dtGstReturns_(cx);
  if (iff) { r = { b2b: r.b2b, b2cl: [], b2cs: [], exp: [], cdnr: r.cdnr, cdnur: [], nil: {}, at: [], txpd: [], hsn: { b2b: [], b2c: [] }, docs: [], problems: r.problems, b2ba: r.b2ba, cdnra: r.cdnra, expa: [], b2csa: [] }; }
  else if (q.quarterly) { var done = {}; q.all.forEach(function (m) { if (m !== period && rets[m] && rets[m].gstr1_arn) done[m] = true; }); ['b2b', 'cdnr'].forEach(function (k) { r[k] = r[k].filter(function (x) { return !done[String(x.date).slice(0, 7)]; }); }); }   // what went in the IFF is not sent again
  Tx.run('gst_file', user, function (tx) { tx.log('fin.gst_return', user.companyId, 'export', 'GSTR-1 file of ' + period + ' made'); });
  return { fileName: (iff ? 'IFF_' : 'GSTR1_') + cx.gstin + '_' + period + '.json', json: JSON.stringify(dtGstR1Json_(cx, period, r)), problems: r.problems };
}
/** gst.setoff {gstin, period, toCgst?, interest?, lateFee?}: credit against tax, the rest from the cash ledger. */
function apiGstPost_(p, user) {
  var cx = dtGstCtx_(user, p), period = dtGstOk_(p.period), now = dtGstMonth_(dtAttNow_());
  if (!cx.gstin) throw new DtError('invalid', 'Enter the branch\'s GSTIN on Branches first');
  if (period >= now) throw new DtError('invalid', 'Wait till the month is over');
  if (cx.close(period) !== period) throw new DtError('invalid', 'Returns are quarterly: the credit is set off in ' + cx.close(period));
  Tx.run('gst_setoff', user, function (tx) {
    var b = dtGst3b_(user, cx, period, p), ret = b.rets[period];
    if (dtGstClosed_(ret)) throw new DtError('invalid', 'The credit of this month is already set off');
    if (Object.keys(b.rets).some(function (k) { return k > period && dtGstClosed_(b.rets[k]); })) throw new DtError('invalid', 'A later month is already set off: undo that first');
    if (b.negative) throw new DtError('invalid', 'The tax or the credit is below zero (credit notes larger than bills): speak to your CA before setting off');
    if (b.booksDiff > 1) throw new DtError('invalid', 'The tax in the books differs from this return by ₹' + b.booksDiff.toFixed(2) + ': find the entry first');
    if (b.shortTotal > 0.005) throw new DtError('invalid', '₹' + b.shortTotal.toFixed(2) + ' is still to be paid by challan');
    var jl = [], date = dtAddDays_(dtDay_(period + '-28'), 5); date = dtAddDays_(dtDay_(dtYmd_(date).slice(0, 8) + '01'), -1);   // the last day of the month
    GST_HEADS_.forEach(function (h) { if (b.tax[h] > 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.' + h + '_output'), debit: b.tax[h], line_narration: 'Output tax' }); });
    GST_HEADS_.forEach(function (h) { if (b.so.used[h] > 0) jl.push({ ledger_id: Ledger.setting(user, 'ledger.' + h + '_input'), credit: b.so.used[h], line_narration: 'Credit used' }); });
    var rcm = 0, cash = 0; GST_HEADS_.forEach(function (h) { rcm = Ledger.r2(rcm + Math.max(0, b.figures.rcm[h])); }); Object.keys(b.cash).forEach(function (h) { cash = Ledger.r2(cash + b.cash[h]); });
    if (rcm) jl.push({ ledger_id: Ledger.setting(user, 'ledger.gst_rcm_payable'), debit: rcm, line_narration: 'Reverse charge' });
    var fee = Ledger.r2(b.cash.interest + b.cash.late_fee); if (fee) jl.push({ ledger_id: Ledger.setting(user, 'ledger.gst_interest'), debit: fee });
    if (cash) jl.push({ ledger_id: Ledger.setting(user, 'ledger.gst_cash'), credit: cash });
    var je = jl.length ? Ledger.post(tx, user, { voucherType: 'journal', date: date, sourceTable: 'fin.gst_return', sourceId: Utilities.getUuid(), module: 'C2', narration: 'GST set-off ' + period + ' · ' + cx.gstin, lines: jl }) : null;
    var itc = {}; GST_HEADS_.forEach(function (h) { itc[h] = b.figures.net[h]; });
    var so = { by: b.so.by, used: b.so.used, left: b.so.left, cash: b.cash, itc: itc, tax: b.tax, fwd: b.fwd, rcm: b.figures.rcm, key: dtGstKey_(b) }, ch = { figures: JSON.stringify(b.figures), setoff: JSON.stringify(so), journal_entry_id: je ? je.id : '', status: 'set_off', undo_reason: '' };
    if (ret) tx.update('fin.gst_return', ret.id, ch); else ret = tx.insert('fin.gst_return', Object.assign({ gstin: cx.gstin, period: period, gstr1_arn: '', gstr1_filed_on: '', gstr3b_arn: '', gstr3b_filed_on: '' }, ch));
    tx.log('fin.gst_return', ret.id, 'post', 'GST set off for ' + period + ': cash ₹' + cash.toFixed(2));
  });
  return apiGstGet_({ gstin: cx.gstin, period: period }, user);
}
function apiGstUndo_(p, user) {
  var cx = dtGstCtx_(user, p), period = dtGstOk_(p.period), why = String(p.reason || '').trim();
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('gst_undo', user, function (tx) {
    var rets = dtGstReturns_(cx), ret = rets[period];
    if (!ret || ret.status !== 'set_off') throw new DtError('invalid', ret && ret.status === 'filed' ? 'The return is filed: correct it in a later month' : 'Nothing is set off');
    if (Object.keys(rets).some(function (k) { return k > period && dtGstClosed_(rets[k]); })) throw new DtError('invalid', 'A later month is already set off: undo that first');
    if (ret.journal_entry_id) {
      var e = Store.get('fin.journal_entry', ret.journal_entry_id);
      Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(e.posting_date), sourceTable: 'fin.gst_return.undo', sourceId: Utilities.getUuid(), module: 'C2', narration: 'GST set-off ' + period + ' undone: ' + why,
        lines: Store.find('fin.journal_line', function (l) { return l.journal_entry_id === e.id; }).map(function (l) { return { ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit), line_narration: l.line_narration || '' }; }) });
    }
    tx.update('fin.gst_return', ret.id, { status: 'open', setoff: '', figures: '', journal_entry_id: '', undo_reason: why }, p.version);
    tx.log('fin.gst_return', ret.id, 'reverse', why);
  });
  return apiGstGet_({ gstin: cx.gstin, period: period }, user);
}
/** gst.filed {gstin, period, form: r1 | r3b, arn, on}. */
function apiGstFiled_(p, user) {
  var cx = dtGstCtx_(user, p), period = dtGstOk_(p.period), arn = String(p.arn || '').trim().toUpperCase(), on = dtDateIn_(p.on), errs = [];
  if (!arn) errs.push({ field: 'arn', message: 'msg.required' });
  if (!on || on === 'bad' || on > dtDay_() || dtGstMonth_(on) < period) errs.push({ field: 'on', message: 'Pick the date it was filed' });
  if (!cx.gstin) errs.push({ field: 'arn', message: 'Enter the branch\'s GSTIN on Branches first' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('gst_filed', user, function (tx) {
    var b = dtGst3b_(user, cx, period, {}), ret = b.rets[period], ch;
    if (p.form === 'r3b') {
      if (!ret || ret.status !== 'set_off') throw new DtError('invalid', ret && ret.status === 'filed' ? 'Already marked filed' : 'Set off the credit first');
      if (dtPayJson_(ret.setoff, {}).key !== dtGstKey_(b)) throw new DtError('invalid', 'Something changed in this month after the set-off: undo it and set off again');
      ch = { gstr3b_arn: arn, gstr3b_filed_on: on, status: 'filed' };
    } else { if (ret && ret.gstr1_arn) throw new DtError('invalid', 'Already marked filed'); ch = { gstr1_arn: arn, gstr1_filed_on: on }; }
    if (ret) tx.update('fin.gst_return', ret.id, ch); else ret = tx.insert('fin.gst_return', Object.assign({ gstin: cx.gstin, period: period, figures: '', setoff: '', journal_entry_id: '', gstr1_arn: '', gstr1_filed_on: '', gstr3b_arn: '', gstr3b_filed_on: '', undo_reason: '', status: 'open' }, ch));
    tx.log('fin.gst_return', ret.id, 'commit', (p.form === 'r3b' ? 'GSTR-3B' : 'GSTR-1') + ' of ' + period + ' filed, ARN ' + arn);
  });
  return apiGstGet_({ gstin: cx.gstin, period: period }, user);
}
/** gst.challan {gstin, challan_no, paid_on, bankId, igst, cgst, sgst, cess, interest, late_fee}: Dr GST cash ledger / Cr bank. */
function apiGstChallan_(p, user) {
  var cx = dtGstCtx_(user, p), errs = [], no = String(p.challan_no || '').trim().toUpperCase(), on = dtDateIn_(p.paid_on), bank = p.bankId ? Store.get('mdm.bank_account', p.bankId) : null, x = {}, total = 0;
  ['igst', 'cgst', 'sgst', 'cess', 'interest', 'late_fee'].forEach(function (h) { x[h] = Ledger.r2(dtNum_(p[h])); if (!(x[h] >= 0)) errs.push({ field: h, message: 'Enter an amount of zero or more' }); total = Ledger.r2(total + x[h]); });
  if (!cx.gstin) errs.push({ field: 'challan_no', message: 'Enter the branch\'s GSTIN on Branches first' });
  if (!no) errs.push({ field: 'challan_no', message: 'msg.required' });
  else if (Store.find('fin.gst_challan', function (c) { return c.company_id === user.companyId && c.challan_no === no; }).length) errs.push({ field: 'challan_no', message: 'This challan is already here' });
  if (!on || on === 'bad' || on > dtDay_()) errs.push({ field: 'paid_on', message: 'Pick the date paid' });
  if (!bank || bank.company_id !== user.companyId || bank.account_kind === 'cash') errs.push({ field: 'bankId', message: 'Pick the bank account' });
  if (!errs.length && !(total > 0)) errs.push({ field: 'igst', message: 'Enter the amounts on the challan' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('gst_challan', user, function (tx) {
    var c = tx.insert('fin.gst_challan', Object.assign({ gstin: cx.gstin, challan_no: no, paid_on: on, bank_account_id: bank.id, total: total, journal_entry_id: '', status: 'posted' }, x));
    var je = Ledger.post(tx, user, { voucherType: 'payment', date: on, sourceTable: 'fin.gst_challan', sourceId: c.id, module: 'C2', narration: 'GST challan ' + no, lines: [{ ledger_id: Ledger.setting(user, 'ledger.gst_cash'), debit: total }, { ledger_id: bank.ledger_id, credit: total, line_narration: no }] });
    tx.update('fin.gst_challan', c.id, { journal_entry_id: je.id });
  });
  return apiGstGet_({ gstin: cx.gstin, period: p.period || '' }, user);
}

/* ---------------------------------------------------------------- GSTR-2B */
function dtGstTax_(l) { return Ledger.r2(dtNum_(l.igst) + dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.cess)); }
/** The same supplier and number; loose: the same supplier and the same number only, whatever the amounts. */
function dtGstSame_(x, l, loose) {
  if (String(x.gstin) !== String(l.supplier_gstin) || (x.kind === 'credit_note') !== (l.doc_type === 'credit_note')) return false;
  var same = dtGstNorm_(x.no) === dtGstNorm_(l.doc_no);
  return same || (!!loose && x.kind === 'credit_note' && Math.abs(Math.abs(x.tax) - dtGstTax_(l)) <= 1);
}
function dtGstAgrees_(x, l, tol) { return Math.abs(Math.abs(x.full.taxable) - dtNum_(l.taxable)) <= tol + 0.005 && GST_HEADS_.every(function (h) { return Math.abs(Math.abs(x.full[h]) - dtNum_(l[h])) <= tol + 0.005; }); }
/** The lines of the portal's GSTR-2B file, whichever way it is wrapped. */
function dtGst2bRead_(text) {
  var o; try { o = JSON.parse(text); } catch (e) { throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'This is not the portal\'s JSON file' }]); }
  var d = o.data || o, doc = d.docdata || d.docData || d, num = function (v) { return Ledger.r2(Number(v) || 0); }, out = [];
  var sum = function (x) {
    var it = x.items || x.itms || [], s = { taxable: num(x.txval), igst: num(x.igst !== undefined ? x.igst : x.iamt), cgst: num(x.cgst !== undefined ? x.cgst : x.camt), sgst: num(x.sgst !== undefined ? x.sgst : x.samt), cess: num(x.cess !== undefined ? x.cess : x.csamt) };
    if (it.length && x.txval === undefined) { s = { taxable: 0, igst: 0, cgst: 0, sgst: 0, cess: 0 }; it.forEach(function (r) { var q = r.itm_det || r; s.taxable = Ledger.r2(s.taxable + num(q.txval)); s.igst = Ledger.r2(s.igst + num(q.igst !== undefined ? q.igst : q.iamt)); s.cgst = Ledger.r2(s.cgst + num(q.cgst !== undefined ? q.cgst : q.camt)); s.sgst = Ledger.r2(s.sgst + num(q.sgst !== undefined ? q.sgst : q.samt)); s.cess = Ledger.r2(s.cess + num(q.cess !== undefined ? q.cess : q.csamt)); }); }
    return s;
  };
  var add = function (sup, x, type) {
    var no = String(x.inum || x.ntnum || x.nt_num || '').trim(), dt = String(x.dt || x.idt || x.nt_dt || ''), m = /^(\d{2})[-\/](\d{2})[-\/](\d{4})$/.exec(dt);
    if (!no || !sup.ctin) return;
    var l = Object.assign({ doc_type: type, supplier_gstin: String(sup.ctin).toUpperCase(), supplier_name: String(sup.trdnm || sup.cname || '').slice(0, 120), doc_no: no, doc_date: m ? m[3] + '-' + m[2] + '-' + m[1] : '', doc_value: num(x.val), itc_available: String(x.itcavl || 'Y').toUpperCase() !== 'N', reverse_charge: String(x.rev || x.rchrg || 'N').toUpperCase() === 'Y' }, sum(x));
    l.line_key = [l.supplier_gstin, type, dtGstNorm_(no), l.doc_date].join('|'); out.push(l);
  };
  ['b2b', 'b2ba'].forEach(function (k) { (doc[k] || []).forEach(function (s) { (s.inv || []).forEach(function (x) { add(s, x, 'invoice'); }); }); });
  ['cdnr', 'cdn', 'cdnra'].forEach(function (k) { (doc[k] || []).forEach(function (s) { (s.nt || []).forEach(function (x) { add(s, x, String(x.typ || x.ntty || 'C').toUpperCase().charAt(0) === 'D' ? 'debit_note' : 'credit_note'); }); }); });
  return { gstin: String(d.gstin || o.gstin || ''), period: /^\d{6}$/.test(String(d.rtnprd || o.rtnprd || '')) ? String(d.rtnprd || o.rtnprd).slice(2) + '-' + String(d.rtnprd || o.rtnprd).slice(0, 2) : '', lines: out };
}
function apiGstBring2b_(p, user) {
  var cx = dtGstCtx_(user, p), f = dtGst2bRead_(String(p.text || '')), period = f.period || dtGstOk_(p.period), errs = [];
  if (f.gstin && f.gstin !== cx.gstin) errs.push({ field: 'file', message: 'The file is for GSTIN ' + f.gstin });
  if (!f.lines.length) errs.push({ field: 'file', message: 'No bills found in the file' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var n = 0, ch = 0, gone = 0;
  Tx.run('gst_2b', user, function (tx) {
    var have = {}, want = {}; Store.find('fin.gst2b_line', function (l) { return String(l.gstin) === cx.gstin && l.period === period; }).forEach(function (l) { have[l.line_key] = l; });
    f.lines.forEach(function (l) {
      if (want[l.line_key]) { GST_HEADS_.concat(['taxable']).forEach(function (k) { want[l.line_key][k] = Ledger.r2(want[l.line_key][k] + l[k]); }); return; }
      want[l.line_key] = Object.assign({}, l);
    });
    Object.keys(want).forEach(function (k) {
      var l = want[k], h = have[k];
      if (!h) { tx.insert('fin.gst2b_line', Object.assign({ gstin: cx.gstin, period: period, journal_entry_id: '', how: '', claim_period: '', note: '' }, l, { doc_date: l.doc_date ? dtDay_(l.doc_date) : '' })); n++; return; }
      var same = ['taxable'].concat(GST_HEADS_).every(function (c) { return Math.abs(dtNum_(h[c]) - l[c]) < 0.005; }) && dtBool_(h.itc_available) === l.itc_available;
      if (!same && !h.journal_entry_id) { tx.update('fin.gst2b_line', h.id, { taxable: l.taxable, igst: l.igst, cgst: l.cgst, sgst: l.sgst, cess: l.cess, itc_available: l.itc_available }); ch++; }
    });
    Object.keys(have).forEach(function (k) { if (!want[k] && !have[k].journal_entry_id) { tx.update('fin.gst2b_line', have[k].id, { deleted_at: new Date() }); gone++; } });
    tx.log('fin.gst_return', user.companyId, 'commit', 'GSTR-2B of ' + period + ': ' + n + ' new, ' + ch + ' changed, ' + gone + ' gone');
  });
  var m = user.can('fin.gst2b_line.edit') ? dtGstMatchRun_(user, cx) : 0, out = apiGstGet_({ gstin: cx.gstin, period: period }, user);
  out.brought = n; out.matchedNow = m; return out;
}
/** The first return the credit can still be taken in: not before the bill, not before the statement, not a closed month. */
function dtGstClaimIn_(rets, x, l, cx) { var m = x.month > l.period ? x.month : l.period, n = 0; while (dtGstClosed_(rets[cx ? cx.close(m) : m]) && n++ < 36) m = dtPeriodAdd_(m, 1); return m; }
function dtGstMatchRun_(user, cx) {
  var n = 0, tol = dtNum_(dtSetting_(user, 'gst.match_tolerance', '1'));
  Tx.run('gst_match', user, function (tx) {
    var itc = dtGstItc_(user, cx, '9999-12'), rets = dtGstReturns_(cx), open = itc.list.filter(function (x) { return !x.link && !x.rcm; }), lines = Store.find('fin.gst2b_line', function (l) { return String(l.gstin) === cx.gstin && !l.journal_entry_id && dtBool_(l.itc_available) && !dtBool_(l.reverse_charge); }), used = {};
    lines.forEach(function (l) {
      var c = open.filter(function (x) { return !used[x.id] && dtGstSame_(x, l) && dtGstAgrees_(x, l, tol); });
      if (c.length !== 1) return; used[c[0].id] = true; n++;
      tx.update('fin.gst2b_line', l.id, { journal_entry_id: c[0].id, how: 'auto', claim_period: dtGstClaimIn_(rets, c[0], l, cx) });
    });
  });
  return n;
}
function apiGstMatch2b_(p, user) { var cx = dtGstCtx_(user, p), n = dtGstMatchRun_(user, cx), out = apiGstGet_({ gstin: cx.gstin, period: p.period }, user); out.matchedNow = n; return out; }
/** gst.link {lineId, entryId, note}: by hand. Our tax may be less than the statement's, not more. */
function apiGstLink_(p, user) {
  var cx = dtGstCtx_(user, p), note = String(p.note || '').trim(), tol = dtNum_(dtSetting_(user, 'gst.match_tolerance', '1'));
  Tx.run('gst_link', user, function (tx) {
    var l = Store.get('fin.gst2b_line', p.lineId), x = dtGstItc_(user, cx, '9999-12').list.filter(function (b) { return b.id === p.entryId; })[0];
    if (!l || String(l.gstin) !== cx.gstin || !x) throw new DtError('not_found', 'Not found');
    if (l.journal_entry_id || x.link) throw new DtError('changed', 'Already matched');
    if (String(x.gstin) !== String(l.supplier_gstin)) throw new DtError('invalid', 'The supplier\'s GSTIN is not the same: ' + (x.gstin || '—') + ' in our books');
    if ((x.kind === 'credit_note') !== (l.doc_type === 'credit_note')) throw new DtError('invalid', 'One is a bill and the other a credit note');
    if (!dtBool_(l.itc_available)) throw new DtError('invalid', 'The portal says this credit is not available');
    if (x.kind !== 'credit_note' && GST_HEADS_.some(function (h) { return x[h] > dtNum_(l[h]) + tol + 0.005; })) throw new DtError('invalid', 'Our books take more credit than the statement shows: correct the bill or ask the supplier');
    if (!(dtGstSame_(x, l) && dtGstAgrees_(x, l, tol)) && !note) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say why they belong together' }]);
    tx.update('fin.gst2b_line', l.id, { journal_entry_id: x.id, how: 'manual', note: note, claim_period: dtGstClaimIn_(dtGstReturns_(cx), x, l, cx) }, p.version);
  });
  return apiGstGet_({ gstin: cx.gstin, period: p.period }, user);
}
function apiGstUnlink_(p, user) {
  var cx = dtGstCtx_(user, p);
  Tx.run('gst_unlink', user, function (tx) {
    var l = Store.get('fin.gst2b_line', p.lineId); if (!l || String(l.gstin) !== cx.gstin || !l.journal_entry_id) throw new DtError('not_found', 'Not found');
    if (dtGstClosed_(dtGstReturns_(cx)[cx.close(String(l.claim_period))])) throw new DtError('invalid', 'Its credit is taken in ' + l.claim_period + ', which is set off');
    tx.update('fin.gst2b_line', l.id, { journal_entry_id: '', how: '', claim_period: '', note: '' }, p.version);
  });
  return apiGstGet_({ gstin: cx.gstin, period: p.period }, user);
}

/* ---------------------------------------------------------------- e-invoice and e-way bill */
function dtEinvDocs_(user, cx, period) {
  var out = [], on = dtSetting_(user, 'gst.einvoice', 'no') === 'yes', lim = dtNum_(dtSetting_(user, 'gst.eway_limit', '50000'));
  Store.find('sales.invoice', function (i) { return i.company_id === user.companyId && cx.mine(i.branch_id) && i.status === 'issued' && dtGstMonth_(i.invoice_date) === period; }).forEach(function (i) {
    var ls = Store.find('sales.invoice_line', function (l) { return l.invoice_id === i.id; }), exp = String(i.place_of_supply) === '96' || i.invoice_type === 'export', goods = ls.some(function (l) { return !/^99/.test(String(l.hsn_sac)); });
    out.push({ t: 'sales.invoice', row: i, no: i.invoice_no, date: i.invoice_date, total: dtNum_(i.grand_total), lines: ls, exp: exp, need: on && i.invoice_type !== 'bill_of_supply' && (exp || !!i.billing_gstin), eway: goods && dtNum_(i.grand_total) >= lim });
  });
  Store.find('sales.credit_note', function (c) { return c.company_id === user.companyId && cx.mine(c.branch_id) && c.status === 'posted' && dtBool_(c.reduce_gst) && dtGstMonth_(c.credit_date) === period; }).forEach(function (c) {
    var i = Store.get('sales.invoice', c.invoice_id) || {}, exp = String(i.place_of_supply) === '96' || i.invoice_type === 'export';
    out.push({ t: 'sales.credit_note', row: c, inv: i, no: c.credit_no, date: c.credit_date, total: dtNum_(c.total_value), lines: Store.find('sales.credit_note_line', function (l) { return l.credit_note_id === c.id && dtNum_(l.qty) > 0; }), exp: exp, need: on && i.invoice_type !== 'bill_of_supply' && (exp || !!i.billing_gstin), eway: false });
  });
  // Drop 17.11: tax invoices for goods sent to a branch with another GSTIN (Drop 17.7); the receiver is always registered
  if (Config.has('purchase.transfer_invoice')) Store.find('purchase.transfer_invoice', function (t) { return t.company_id === user.companyId && cx.mine(t.from_branch_id) && t.status === 'issued' && dtGstMonth_(t.invoice_date) === period; }).forEach(function (t) {
    out.push({ t: 'purchase.transfer_invoice', row: t, no: t.invoice_no, date: t.invoice_date, total: dtNum_(t.total_value), lines: dtPayJson_(t.lines, []), exp: false, need: on, eway: false });
  });
  return out;
}
/** One document as the e-invoice portal wants it, with what is missing. */
function dtEinvOne_(user, cx, d) {
  if (d.t === 'purchase.transfer_invoice') return dtEinvTransfer_(user, cx, d);
  var i = d.t === 'sales.invoice' ? d.row : d.inv, pt = dtParty_(i.customer_party_id), o = Store.get('sales.sales_order', i.sales_order_id) || {}, a = dtBillAddr_(pt.id) || {}, sh = Store.get('mdm.party_address', o.shipping_address_id) || a, co = dtCompanyNow_(), br = cx.branch || {}, bad = [], r2 = Ledger.r2;
  var sPin = Number(br.pin_code || co.pin_code) || 0, bPin = d.exp ? 999999 : Number(a.pin_code) || 0;
  if (!cx.gstin) bad.push('our GSTIN'); if (!String(br.address_line1 || co.address_line1 || '').trim() || String(br.address_line1 || co.address_line1).indexOf('[') === 0) bad.push('our address'); if (!(sPin >= 100000)) bad.push('our PIN code');
  if (!a.address_line1) bad.push('the buyer\'s address'); if (!(bPin >= 100000)) bad.push('the buyer\'s PIN code'); if (String(d.no).length > 16) bad.push('a number of at most 16 characters');
  var tot = { ass: 0, c: 0, s: 0, i: 0, cs: 0 }, items = d.lines.map(function (l, n) {
    var il = d.t === 'sales.invoice' ? l : Store.get('sales.invoice_line', l.invoice_line_id) || {}, hsn = String(il.hsn_sac || ''), svc = /^99/.test(hsn), tc = dtTaxCode_(l.tax_code_id), q = dtNum_(l.qty), amt = r2(q * dtNum_(l.rate)), ass = dtNum_(l.taxable_value), u = Store.find('mdm.uom', function (x) { return x.code === il.uom_code; })[0] || {};
    if (hsn.length < 4) bad.push('HSN of ' + (il.description || n + 1)); if (amt < ass) amt = ass;
    tot.ass = r2(tot.ass + ass); tot.c = r2(tot.c + dtNum_(l.cgst)); tot.s = r2(tot.s + dtNum_(l.sgst)); tot.i = r2(tot.i + dtNum_(l.igst)); tot.cs = r2(tot.cs + dtNum_(l.cess));
    return { SlNo: String(n + 1), PrdDesc: String(il.description || '').slice(0, 300), IsServc: svc ? 'Y' : 'N', HsnCd: hsn, Qty: q, Unit: svc ? 'OTH' : String(u.gst_uqc || 'OTH'), UnitPrice: q ? Math.round(amt / q * 1000) / 1000 : 0, TotAmt: amt, Discount: r2(amt - ass), AssAmt: ass, GstRt: dtNum_(tc.gst_rate), IgstAmt: dtNum_(l.igst), CgstAmt: dtNum_(l.cgst), SgstAmt: dtNum_(l.sgst), CesRt: dtNum_(tc.cess_rate), CesAmt: dtNum_(l.cess), TotItemVal: r2(ass + dtNum_(l.igst) + dtNum_(l.cgst) + dtNum_(l.sgst) + dtNum_(l.cess)) };
  });
  var sum = r2(tot.ass + tot.c + tot.s + tot.i + tot.cs), j = { Version: '1.1', TranDtls: { TaxSch: 'GST', SupTyp: d.exp ? (dtBool_(i.export_under_lut) ? 'EXPWOP' : 'EXPWP') : 'B2B', RegRev: 'N', IgstOnIntra: 'N' }, DocDtls: { Typ: d.t === 'sales.invoice' ? 'INV' : 'CRN', No: String(d.no), Dt: dtGstDmy_(d.date, '/') },
    SellerDtls: { Gstin: cx.gstin, LglNm: co.legal_name || '', TrdNm: co.trade_name || co.legal_name || '', Addr1: String(br.address_line1 || co.address_line1 || '').slice(0, 100), Loc: String(br.city || co.city || '').slice(0, 50), Pin: sPin, Stcd: cx.state },
    BuyerDtls: { Gstin: d.exp ? 'URP' : i.billing_gstin, LglNm: dtPartyLegal_(pt), Pos: String(i.place_of_supply), Addr1: String(a.address_line1 || '').slice(0, 100), Loc: String(a.city || '').slice(0, 50), Pin: bPin, Stcd: d.exp ? '96' : String(i.billing_gstin || '').slice(0, 2) },
    ItemList: items, ValDtls: { AssVal: tot.ass, CgstVal: tot.c, SgstVal: tot.s, IgstVal: tot.i, CesVal: tot.cs, OthChrg: d.t === 'sales.invoice' ? dtNum_(d.row.tcs_amount) : 0, RndOffAmt: r2(d.total - sum - (d.t === 'sales.invoice' ? dtNum_(d.row.tcs_amount) : 0)), TotInvVal: d.total } };
  if (d.exp) j.ExpDtls = { ForCur: i.currency_code && i.currency_code !== 'INR' ? i.currency_code : 'INR', CntCode: String(a.country_code || '') };   // Drop 11.4
  if (d.exp && d.t === 'sales.invoice' && dtNum_(i.fx_total)) j.ValDtls.TotInvValFc = dtNum_(i.fx_total);
  if (d.t === 'sales.credit_note') j.RefDtls = { PrecDocDtls: [{ InvNo: i.invoice_no, InvDt: dtGstDmy_(i.invoice_date, '/') }] };
  return { json: j, bad: bad.filter(function (x, n, all) { return all.indexOf(x) === n; }), party: pt, addr: a, ship: sh, branch: br, co: co, order: o, inv: i };
}
/** Drop 17.11: a transfer invoice as an e-invoice: seller the sending branch, buyer the receiving branch (the same company, its own GSTIN). */
function dtEinvTransfer_(user, cx, d) {
  var t = d.row, co = dtCompanyNow_(), br = cx.branch || {}, tb = Store.get('mdm.branch', t.to_branch_id) || {}, bad = [], r2 = Ledger.r2;
  var sPin = Number(br.pin_code || co.pin_code) || 0, bPin = Number(tb.pin_code) || 0;
  if (!cx.gstin) bad.push('our GSTIN'); if (!String(br.address_line1 || co.address_line1 || '').trim() || String(br.address_line1 || co.address_line1).indexOf('[') === 0) bad.push('our address'); if (!(sPin >= 100000)) bad.push('our PIN code');
  if (!String(tb.address_line1 || '').trim() || String(tb.address_line1).indexOf('[') === 0) bad.push('the receiving branch\'s address'); if (!(bPin >= 100000)) bad.push('the receiving branch\'s PIN code'); if (String(d.no).length > 16) bad.push('a number of at most 16 characters');
  var items = d.lines.map(function (l, n) {
    var hsn = String(l.hsn || ''), svc = /^99/.test(hsn), u = Store.find('mdm.uom', function (x) { return x.code === l.uom; })[0] || {}, q = dtNum_(l.qty), ass = dtNum_(l.taxable);
    if (hsn.length < 4) bad.push('HSN of ' + (l.item || n + 1));
    return { SlNo: String(n + 1), PrdDesc: String(l.item || '').slice(0, 300), IsServc: svc ? 'Y' : 'N', HsnCd: hsn, Qty: q, Unit: svc ? 'OTH' : String(u.gst_uqc || 'OTH'), UnitPrice: q ? Math.round(ass / q * 1000) / 1000 : 0, TotAmt: ass, Discount: 0, AssAmt: ass, GstRt: dtNum_(l.rate),
      IgstAmt: dtNum_(l.igst), CgstAmt: dtNum_(l.cgst), SgstAmt: dtNum_(l.sgst), CesRt: 0, CesAmt: 0, TotItemVal: r2(ass + dtNum_(l.igst) + dtNum_(l.cgst) + dtNum_(l.sgst)) };
  });
  var sum = r2(dtNum_(t.taxable_value) + dtNum_(t.igst) + dtNum_(t.cgst) + dtNum_(t.sgst) + dtNum_(t.cess)), addr = { address_line1: tb.address_line1 || '', city: tb.city || '', pin_code: tb.pin_code || '', state_code: String(t.to_gstin).slice(0, 2) };
  var j = { Version: '1.1', TranDtls: { TaxSch: 'GST', SupTyp: 'B2B', RegRev: 'N', IgstOnIntra: 'N' }, DocDtls: { Typ: 'INV', No: String(d.no), Dt: dtGstDmy_(d.date, '/') },
    SellerDtls: { Gstin: cx.gstin, LglNm: co.legal_name || '', TrdNm: co.trade_name || co.legal_name || '', Addr1: String(br.address_line1 || co.address_line1 || '').slice(0, 100), Loc: String(br.city || co.city || '').slice(0, 50), Pin: sPin, Stcd: cx.state },
    BuyerDtls: { Gstin: t.to_gstin, LglNm: co.legal_name || '', TrdNm: tb.name || co.trade_name || '', Pos: String(t.place_of_supply), Addr1: String(tb.address_line1 || '').slice(0, 100), Loc: String(tb.city || '').slice(0, 50), Pin: bPin, Stcd: String(t.to_gstin).slice(0, 2) },
    ItemList: items, ValDtls: { AssVal: dtNum_(t.taxable_value), CgstVal: dtNum_(t.cgst), SgstVal: dtNum_(t.sgst), IgstVal: dtNum_(t.igst), CesVal: dtNum_(t.cess), OthChrg: 0, RndOffAmt: r2(d.total - sum), TotInvVal: d.total } };
  return { json: j, bad: bad.filter(function (x, n, all) { return all.indexOf(x) === n; }), party: { name: tb.name || 'Branch' }, addr: addr, ship: addr, branch: br, co: co, order: {}, inv: t };
}
function apiEinvList_(p, user) {
  var cx = dtGstCtx_(user, p), period = dtGstOk_(p.period), today = dtDay_();
  return { gstin: cx.gstin, period: period, on: dtSetting_(user, 'gst.einvoice', 'no') === 'yes', docs: dtEinvDocs_(user, cx, period).map(function (d) {
    var x = dtEinvOne_(user, cx, d);
    return { table: d.t, kind: d.t === 'purchase.transfer_invoice' ? 'transfer' : '', id: d.row.id, version: d.row.version, no: d.no, date: dtYmd_(d.date), party: x.party.name, total: d.total, need: d.need, irn: d.row.irn || '', ack: d.row.ack_no || '', eway: d.eway, ewayNo: d.row.eway_bill_no || '', bad: x.bad, days: Math.floor((today - dtDay_(d.date)) / 864e5) };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }), can: user.can('fin.gst_return.create') };
}
function dtEinvPick_(user, cx, p) { var ids = p.ids || []; return dtEinvDocs_(user, cx, dtGstOk_(p.period)).filter(function (d) { return ids.indexOf(d.row.id) >= 0; }); }
function apiEinvJson_(p, user) {
  var cx = dtGstCtx_(user, p), ds = dtEinvPick_(user, cx, p).filter(function (d) { return d.need && !d.row.irn; }); if (!ds.length) throw new DtError('invalid', 'Pick the bills');
  var xs = ds.map(function (d) { return dtEinvOne_(user, cx, d); }), bad = []; xs.forEach(function (x, i) { if (x.bad.length) bad.push(ds[i].no + ': ' + x.bad.join(', ')); });
  if (bad.length) throw new DtError('invalid', 'Missing: ' + bad.join('; '));
  return { fileName: 'einvoice_' + cx.gstin + '_' + dtYmd_(dtDay_()) + '.json', json: JSON.stringify(xs.map(function (x) { return x.json; })) };
}
function dtEinvWrite_(tx, d, irn, ack, on, qr) { tx.update(d.t, d.row.id, { irn: irn, ack_no: ack, ack_date: on, signed_qr: qr }); tx.log(d.t, d.row.id, 'update', 'E-invoice number ' + irn); }
/** einv.save {period, id, irn, ack_no, ack_date, qr}. */
function apiEinvSave_(p, user) {
  var cx = dtGstCtx_(user, p), d = dtEinvPick_(user, cx, { period: p.period, ids: [p.id] })[0], irn = String(p.irn || '').trim().toLowerCase(), on = p.ack_date ? dtDateIn_(p.ack_date) : '', errs = [];
  if (!d) throw new DtError('not_found', 'Not found');
  if (d.row.irn) throw new DtError('invalid', 'It has an e-invoice number');
  if (!/^[0-9a-f]{64}$/.test(irn)) errs.push({ field: 'irn', message: 'The e-invoice number has 64 letters and digits' });
  if (!String(p.ack_no || '').trim()) errs.push({ field: 'ack_no', message: 'msg.required' });
  if (on === 'bad' || !on) errs.push({ field: 'ack_date', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('einvoice', user, function (tx) { dtEinvWrite_(tx, d, irn, String(p.ack_no).trim(), on, String(p.qr || '').trim()); });
  return apiEinvList_({ gstin: cx.gstin, period: p.period }, user);
}
/** The portal's answer file: each entry's signed invoice names its document. */
function apiEinvBring_(p, user) {
  var cx = dtGstCtx_(user, p), list; try { list = JSON.parse(String(p.text || '')); } catch (e) { throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'This is not the portal\'s JSON file' }]); }
  if (!Array.isArray(list)) list = list.data || list.Data || [list];
  var by = {}; dtEinvDocs_(user, cx, dtGstOk_(p.period)).forEach(function (d) { by[(d.t === 'sales.credit_note' ? 'CRN' : 'INV') + '|' + String(d.no).toUpperCase()] = d; });
  var n = 0, left = [];
  Tx.run('einvoice_bring', user, function (tx) {
    list.forEach(function (x) {
      var irn = String(x.Irn || x.IRN || '').toLowerCase(), doc = x.DocDtls || null;
      if (!doc && x.SignedInvoice) try { var b = String(x.SignedInvoice).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; var pl = JSON.parse(Utilities.newBlob(Utilities.base64Decode(b)).getDataAsString()); doc = (typeof pl.data === 'string' ? JSON.parse(pl.data) : pl.data || pl).DocDtls; } catch (e) { doc = null; }
      var no = String((doc || {}).No || x.DocNo || ''), d = by[String((doc || {}).Typ || 'INV') + '|' + no.toUpperCase()];
      if (!d || !/^[0-9a-f]{64}$/.test(irn) || d.row.irn) { left.push(no || irn.slice(0, 8) || '?'); return; }
      var dt = dtDateIn_(String(x.AckDt || '').slice(0, 10)); dtEinvWrite_(tx, d, irn, String(x.AckNo || ''), dt === 'bad' || !dt ? dtDay_() : dt, String(x.SignedQRCode || '')); n++;
    });
  });
  var out = apiEinvList_({ gstin: cx.gstin, period: p.period }, user); out.brought = n; out.left = left; return out;
}
/** eway.json {period, ids, distance, vehicle}: the bulk file of the e-way bill portal. */
function apiEwayJson_(p, user) {
  var cx = dtGstCtx_(user, p), ds = dtEinvPick_(user, cx, p).filter(function (d) { return d.t === 'sales.invoice' && !d.row.eway_bill_no; }), bad = [], veh = String(p.vehicle || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!ds.length) throw new DtError('invalid', 'Pick the bills');
  var bills = ds.map(function (d) {
    var x = dtEinvOne_(user, cx, d), j = x.json, s = x.ship, i = x.inv, st = d.exp ? 96 : Number(s.state_code || i.place_of_supply), dl = Store.find('sales.delivery', function (q) { return q.sales_order_id === i.sales_order_id; }).sort(function (a, b) { return String(b.delivery_no).localeCompare(String(a.delivery_no)); })[0] || {}, tp = dl.transporter_party_id ? dtParty_(dl.transporter_party_id) : {}, v = veh || String(dl.vehicle_no || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (x.bad.length) bad.push(d.no + ': ' + x.bad.join(', '));
    var goods = j.ItemList.filter(function (it) { return it.IsServc === 'N'; });
    return { userGstin: cx.gstin, supplyType: 'O', subSupplyType: d.exp ? 3 : 1, docType: 'INV', docNo: String(d.no), docDate: dtGstDmy_(d.date, '/'), transType: 1, fromGstin: cx.gstin, fromTrdName: j.SellerDtls.TrdNm, fromAddr1: j.SellerDtls.Addr1, fromAddr2: '', fromPlace: j.SellerDtls.Loc, fromPincode: j.SellerDtls.Pin, fromStateCode: Number(cx.state), actualFromStateCode: Number(cx.state),
      toGstin: d.exp ? 'URP' : i.billing_gstin || 'URP', toTrdName: x.party.name, toAddr1: String(s.address_line1 || ''), toAddr2: String(s.address_line2 || ''), toPlace: String(s.city || ''), toPincode: d.exp ? 999999 : Number(s.pin_code) || 0, toStateCode: st, actualToStateCode: st,
      totalValue: j.ValDtls.AssVal, cgstValue: j.ValDtls.CgstVal, sgstValue: j.ValDtls.SgstVal, igstValue: j.ValDtls.IgstVal, cessValue: j.ValDtls.CesVal, TotNonAdvolVal: 0, OthValue: Ledger.r2(j.ValDtls.RndOffAmt + j.ValDtls.OthChrg), totInvValue: j.ValDtls.TotInvVal,
      transMode: v ? 1 : '', transDistance: Math.round(dtNum_(p.distance)), transporterName: tp.name || '', transporterId: tp.gstin || '', transDocNo: String(dl.lr_no || ''), transDocDate: '', vehicleNo: v, vehicleType: v ? 'R' : '', mainHsnCode: (goods[0] || {}).HsnCd || '',
      itemList: goods.map(function (it, n) { return { itemNo: n + 1, productName: it.PrdDesc.slice(0, 100), productDesc: it.PrdDesc.slice(0, 100), hsnCode: Number(it.HsnCd), quantity: it.Qty, qtyUnit: it.Unit, taxableAmount: it.AssAmt, sgstRate: it.SgstAmt ? it.GstRt / 2 : 0, cgstRate: it.CgstAmt ? it.GstRt / 2 : 0, igstRate: it.IgstAmt ? it.GstRt : 0, cessRate: it.CesRt, cessNonAdvol: 0 }; }) };
  });
  if (bad.length) throw new DtError('invalid', 'Missing: ' + bad.join('; '));
  return { fileName: 'ewaybill_' + cx.gstin + '_' + dtYmd_(dtDay_()) + '.json', json: JSON.stringify({ version: '1.0.0621', billLists: bills }) };
}
function apiEwaySave_(p, user) {
  var cx = dtGstCtx_(user, p), d = dtEinvPick_(user, cx, { period: p.period, ids: [p.id] })[0], no = String(p.no || '').replace(/\s/g, ''); if (!d || d.t !== 'sales.invoice') throw new DtError('not_found', 'Not found');
  if (!/^\d{12}$/.test(no)) throw new DtError('invalid', 'invalid', [{ field: 'no', message: 'An e-way bill number has 12 digits' }]);
  Tx.run('eway', user, function (tx) { tx.update(d.t, d.row.id, { eway_bill_no: no }); tx.log(d.t, d.row.id, 'update', 'E-way bill ' + no); });
  return apiEinvList_({ gstin: cx.gstin, period: p.period }, user);
}
