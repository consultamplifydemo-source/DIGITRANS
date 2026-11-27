/**
 * Drop 5.2 — vendor performance.
 * Monthly KPIs per vendor from what actually happened: on-time delivery, rejection at receiving, short supply against the challan,
 * bills matched without variance, CoA with the delivery, receiving checks passed first time (deviations count half) and lab results.
 * The composite uses the weights in Settings (KPIs without data are left out). Below the watch limit an active vendor goes on watch,
 * a performance review opens and its sampling rate rises; suspension stays with the GM.
 */
var SCORING_ACTIONS = {
  'scores.list': { fn: function (p, u) { return apiScores_(p, u); }, p: 'purchase.vendor_score.view' },
  'scores.vendor': { fn: function (p, u) { return apiScoreVendor_(p, u); }, p: 'purchase.vendor_score.view' },
  'scores.compute': { fn: function (p, u) { return apiScoresCompute_(p, u); }, p: 'purchase.vendor_review.create' },
  'reviews.save': { fn: function (p, u) { return apiReviewSave_(p, u); }, p: 'purchase.vendor_review.create' },
  'reviews.close': { fn: function (p, u) { return apiReviewClose_(p, u); }, any: ['purchase.vendor_review.edit', 'mdm.vendor.activate'] }
};
var KPI_KEYS_ = [['otd', 'otd_pct', 'On time'], ['rejection', 'rejection_pct', 'Not rejected'], ['short', 'short_supply_pct', 'Full supply'], ['invoice', 'invoice_accuracy_pct', 'Bills matched'],
  ['coa', 'coa_pct', 'CoA given'], ['checklist', 'checklist_pass_pct', 'Checks passed'], ['lab', 'lab_score_pct', 'Lab results']];

function dtPeriod_(d) { return Utilities.formatDate(new Date(d), 'Asia/Kolkata', 'yyyy-MM'); }
function dtPrevPeriod_() { var d = dtDay_(); return dtPeriod_(new Date(d.getFullYear(), d.getMonth() - 1, 15)); }

/**
 * KPIs of one vendor for one month (YYYY-MM). Percentages are "good" percentages, except rejection and short supply,
 * which are stored as the share that went wrong and turned round for the composite.
 */
function dtVendorKpis_(user, vid, period) {
  var inP = function (d) { return d && dtPeriod_(d) === period; };
  var grns = Store.find('purchase.goods_receipt', function (g) { return g.vendor_party_id === vid && g.receipt_kind === 'goods' && inP(g.received_on); });
  var k = { deliveries: grns.length };
  if (!grns.length && !Store.find('purchase.supplier_bill', function (b) { return b.vendor_party_id === vid && b.status !== 'cancelled' && inP(b.vendor_bill_date); }).length) return null;
  var short = dtPSetting_(user, 'purchase.short_supply_pct', 95) / 100;
  var onTime = 0, timed = 0, rec = 0, rej = 0, lines = 0, shortN = 0, coaNeed = 0, coaGot = 0, chk = 0, chkScore = 0;
  grns.forEach(function (g) {
    var o = Store.get('purchase.purchase_order', g.purchase_order_id) || {}, gls = Store.find('purchase.grn_line', function (l) { return l.goods_receipt_id === g.id; });
    var due = gls.map(function (l) { var pl = Store.get('purchase.po_line', l.po_line_id) || {}; return pl.delivery_date || o.expected_date; }).filter(Boolean).map(dtDay_).sort(function (a, b) { return a - b; })[0];
    if (due) { timed++; if (dtDay_(g.received_on) <= due) onTime++; }
    gls.forEach(function (l) {
      var it = Store.get('mdm.item', l.item_id) || {}, pl = Store.get('purchase.po_line', l.po_line_id) || {};
      rec += dtNum_(l.received_qty); rej += dtNum_(l.rejected_qty); lines++;
      var base = Math.max(dtNum_(l.challan_qty), dtNum_(l.received_qty));
      if (base > 0 && dtNum_(l.accepted_qty) < short * base - 1e-9 && l.inspection !== 'pending' && l.inspection !== 'deviation') shortN++;
      if (dtBool_(pl.coa_required) || dtBool_(it.coa_required)) { coaNeed++; if (String(l.coa_ref || '').trim()) coaGot++; }
      var checks = Store.find('purchase.grn_check', function (c) { return c.grn_line_id === l.id; });
      if (checks.length) {
        chk++;
        var worst = checks.reduce(function (w, c) { return dtWorse_(w, c.result); }, 'ok');
        chkScore += l.check_grade ? { good: 1, acceptable: 0.75, rejected: 0 }[l.check_grade] : worst === 'ok' ? 1 : worst === 'minor' ? 0.75 : l.outcome === 'accept_deviation' ? 0.5 : 0;   // Drop 17.9: by grade
      }
    });
  });
  if (timed) k.otd_pct = onTime / timed * 100;
  if (rec) k.rejection_pct = rej / rec * 100;
  if (lines) k.short_supply_pct = shortN / lines * 100;
  var bills = Store.find('purchase.supplier_bill', function (b) { return b.vendor_party_id === vid && b.status !== 'cancelled' && inP(b.vendor_bill_date); });
  if (bills.length) k.invoice_accuracy_pct = bills.filter(function (b) { return b.match_status === 'matched'; }).length / bills.length * 100;
  if (coaNeed) k.coa_pct = coaGot / coaNeed * 100;
  if (chk) k.checklist_pass_pct = chkScore / chk * 100;
  var labs = Store.find('purchase.lab_sample', function (s) { return s.vendor_party_id === vid && s.status === 'reported' && inP(s.reported_at); });
  if (labs.length) k.lab_score_pct = labs.reduce(function (t, s) { return t + (s.verdict === 'pass' ? (s.severity === 'minor' ? 90 : 100) : s.severity === 'critical' ? 0 : 25); }, 0) / labs.length;
  var wsum = 0, total = 0;
  KPI_KEYS_.forEach(function (x) {
    var v = k[x[1]]; if (v === undefined) return;
    var good = x[0] === 'rejection' || x[0] === 'short' ? 100 - v : v, w = dtPSetting_(user, 'score.weight_' + x[0], 0);
    wsum += w; total += w * good;
  });
  if (wsum > 0) k.composite = total / wsum;
  KPI_KEYS_.forEach(function (x) { if (k[x[1]] !== undefined) k[x[1]] = Math.round(k[x[1]] * 100) / 100; });
  if (k.composite !== undefined) k.composite = Math.round(k.composite * 100) / 100;
  return k;
}

/** Work out (or redo) the month's scores; vendors below the watch limit go on watch and a review opens. Returns the list for the period. */
function dtScoreVendors_(user, period) {
  var limit = dtPSetting_(user, 'score.watch_below', 70), res = { scored: 0, flagged: [] };
  var vendors = Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; });
  Tx.run('vendor_scores', user, function (tx) {
    vendors.forEach(function (v) {
      var k = dtVendorKpis_(user, v.party_id, period); if (!k) return;
      var row = { vendor_party_id: v.party_id, period: period, deliveries: k.deliveries, composite: k.composite === undefined ? '' : k.composite, flagged: k.composite !== undefined && k.composite < limit };
      KPI_KEYS_.forEach(function (x) { row[x[1]] = k[x[1]] === undefined ? '' : k[x[1]]; });
      var old = Store.find('purchase.vendor_score', function (s) { return s.vendor_party_id === v.party_id && s.period === period; })[0];
      if (old) tx.update('purchase.vendor_score', old.id, row); else tx.insert('purchase.vendor_score', row);
      res.scored++;
      if (row.flagged) {
        res.flagged.push(dtParty_(v.party_id).name);
        var why = 'Score ' + k.composite + ' in ' + period + ' (watch below ' + limit + ')';
        if (v.status === 'active') {
          tx.update('mdm.vendor', v.id, { status: 'watch', status_reason: why, status_changed_by: user.id, status_changed_on: new Date() });
          tx.log('mdm.vendor', v.id, 'status', 'active → watch · ' + why);
        }
        if (!Store.find('purchase.vendor_review', function (r) { return r.vendor_party_id === v.party_id && r.status === 'open'; }).length) tx.insert('purchase.vendor_review', { vendor_party_id: v.party_id, opened_on: dtDay_(), reason: why, status: 'open' });
        dtUsersInRole_('STORE_MGR').concat(dtUsersInRole_('GM')).forEach(function (u) { dtNotify_(tx, u.id, dtParty_(v.party_id).name + ' is on watch: ' + why + '. A performance review is open.', 'scores'); });
      }
    });
    tx.log('mdm.company', user.companyId, 'score', 'Vendor scores for ' + period + ': ' + res.scored + ' vendors, ' + res.flagged.length + ' below ' + limit);
  });
  return res;
}
function apiScoresCompute_(p, user) {
  var period = /^\d{4}-\d{2}$/.test(p.period || '') ? p.period : dtPeriod_(new Date());
  var r = dtScoreVendors_(user, period), out = apiScores_({ period: period }, user); out.result = r; return out;
}
function dtScoreOut_(s) {
  var o = { vendorId: s.vendor_party_id, vendor: dtParty_(s.vendor_party_id).name, period: s.period, deliveries: dtNum_(s.deliveries), composite: s.composite === '' ? null : dtNum_(s.composite), flagged: dtBool_(s.flagged) };
  KPI_KEYS_.forEach(function (x) { o[x[0]] = s[x[1]] === '' || s[x[1]] == null ? null : dtNum_(s[x[1]]); });
  return o;
}
function apiScores_(p, user) {
  var period = /^\d{4}-\d{2}$/.test(p.period || '') ? p.period : dtPeriod_(new Date());
  var periods = {}; Store.find('purchase.vendor_score', function (s) { return s.company_id === user.companyId; }).forEach(function (s) { periods[s.period] = true; });
  return { period: period, periods: Object.keys(periods).sort().reverse(), canCompute: user.can('purchase.vendor_review.create'), limit: dtPSetting_(user, 'score.watch_below', 70),
    weights: KPI_KEYS_.map(function (x) { return { key: x[0], label: x[2], weight: dtPSetting_(user, 'score.weight_' + x[0], 0) }; }),
    rows: Store.find('purchase.vendor_score', function (s) { return s.company_id === user.companyId && s.period === period; }).map(dtScoreOut_).sort(function (a, b) { return (a.composite === null ? 999 : a.composite) - (b.composite === null ? 999 : b.composite); }),
    reviews: Store.find('purchase.vendor_review', function (r) { return r.company_id === user.companyId && r.status === 'open'; }).map(dtReviewOut_) };
}
function dtReviewOut_(r) { return { id: r.id, version: r.version, vendorId: r.vendor_party_id, vendor: dtParty_(r.vendor_party_id).name, opened: r.opened_on, reason: r.reason, status: r.status, outcome: r.outcome || '', action: r.corrective_action || '', closed: r.closed_on || '', closedBy: dtUserName_(r.closed_by) }; }
/** Twelve months of scores for one vendor, and its reviews. */
function apiScoreVendor_(p, user) {
  var since = dtPeriod_(new Date(dtDay_().getFullYear() - 1, dtDay_().getMonth(), 1));
  return { vendor: dtParty_(p.partyId).name, status: (dtVendorByParty_(p.partyId) || {}).status || '',
    history: Store.find('purchase.vendor_score', function (s) { return s.vendor_party_id === p.partyId && s.period >= since; }).map(dtScoreOut_).sort(function (a, b) { return a.period.localeCompare(b.period); }),
    reviews: Store.find('purchase.vendor_review', function (r) { return r.vendor_party_id === p.partyId; }).map(dtReviewOut_).sort(function (a, b) { return new Date(b.opened) - new Date(a.opened); }) };
}
function apiReviewSave_(p, user) {
  if (!dtVendorByParty_(p.partyId)) throw new DtError('invalid', 'invalid', [{ field: 'partyId', message: 'Pick a vendor' }]);
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  if (Store.find('purchase.vendor_review', function (r) { return r.vendor_party_id === p.partyId && r.status === 'open'; }).length) throw new DtError('invalid', 'A review is already open for this vendor');
  Tx.run('review_open', user, function (tx) { tx.insert('purchase.vendor_review', { vendor_party_id: p.partyId, opened_on: dtDay_(), reason: p.reason, status: 'open' }); });
  return apiScoreVendor_({ partyId: p.partyId }, user);
}
/** Close a review with its outcome and the corrective action agreed. Suspension is then done by the GM on the vendor's page. p: {id, version, outcome, action}. */
function apiReviewClose_(p, user) {
  var r = Store.get('purchase.vendor_review', p.id); if (!r) throw new DtError('not_found', 'Not found');
  if (r.status !== 'open') throw new DtError('invalid', 'Already closed');
  if (['improve', 'continue', 'suspend'].indexOf(p.outcome) < 0) throw new DtError('invalid', 'invalid', [{ field: 'outcome', message: 'Pick the outcome' }]);
  if (!String(p.action || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'action', message: 'Write the corrective action agreed' }]);
  Tx.run('review_close', user, function (tx) {
    tx.update('purchase.vendor_review', r.id, { status: 'closed', outcome: p.outcome, corrective_action: p.action, closed_on: dtDay_(), closed_by: user.id }, p.version);
    if (p.outcome === 'suspend') dtUsersWith_(user, 'mdm.vendor.activate').forEach(function (u) { dtNotify_(tx, u.id, 'Review of ' + dtParty_(r.vendor_party_id).name + ' recommends suspension: ' + p.action, 'vendors'); });
  });
  return apiScoreVendor_({ partyId: r.vendor_party_id }, user);
}
/** Nightly: on the 1st, last month's scores. */
function dtScoringNightly_(user) {
  if (dtDay_().getDate() !== 1) return 0;
  var period = dtPrevPeriod_();
  if (Store.find('purchase.vendor_score', function (s) { return s.period === period; }).length) return 0;
  return dtScoreVendors_(user, period).scored;
}
