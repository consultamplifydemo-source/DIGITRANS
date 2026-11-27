/**
 * Drop 5.2 — receiving.
 * Gate arrivals (no open order: held, not received); item checklists with effective-dated versions;
 * checks evaluated against ranges (critical rejects, major needs the Purchase head's deviation decision, minor is noted);
 * return notes for rejected quantity; random lab sampling decided after the goods received note is posted
 * (the receiver cannot change it); blind-coded samples for the lab; lab reports that score the vendor and raise quality claims.
 */
var RECEIVING_ACTIONS = {
  'checklists.get': { fn: function (p, u) { return apiChecklistGet_(p, u); }, p: 'mdm.item_checklist.view' },
  'checklists.save': { fn: function (p, u) { return apiChecklistSave_(p, u); }, p: 'mdm.item_checklist.create' },
  'sampling.categories': { fn: function (p, u) { return apiSamplingCategories_(p, u); }, p: 'cfg.settings.edit' },
  'sampling.categorySave': { fn: function (p, u) { return apiSamplingCategorySave_(p, u); }, p: 'cfg.settings.edit' },
  'gate.expected': { fn: function (p, u) { return apiGateExpected_(p, u); }, p: 'purchase.gate_entry.view' },
  'gate.log': { fn: function (p, u) { return apiGateLog_(p, u); }, p: 'purchase.gate_entry.create' },
  'gate.decide': { fn: function (p, u) { return apiGateDecide_(p, u); }, p: 'purchase.gate_entry.release' },
  'inspect.deviation': { fn: function (p, u) { return apiDeviationDecide_(p, u); }, p: 'purchase.goods_receipt.deviation' },
  'returns.list': { fn: function (p, u) { return apiReturns_(p, u); }, p: 'purchase.return_note.view' },
  'returns.get': { fn: function (p, u) { return apiReturnGet_(p, u); }, p: 'purchase.return_note.view' },
  'returns.collected': { fn: function (p, u) { return apiReturnCollected_(p, u); }, p: 'purchase.return_note.edit' },
  'lab.list': { fn: function (p, u) { return apiLabList_(p, u); }, any: ['purchase.lab_sample.view', 'purchase.lab_sample.report'] },
  'lab.collect': { fn: function (p, u) { return apiLabCollect_(p, u); }, p: 'purchase.lab_sample.edit' },
  'lab.note': { fn: function (p, u) { return apiLabNote_(p, u); }, any: ['purchase.lab_sample.edit', 'purchase.lab_sample.report'] },
  'lab.receive': { fn: function (p, u) { return apiLabReceive_(p, u); }, p: 'purchase.lab_sample.report' },
  'lab.report': { fn: function (p, u) { return apiLabReport_(p, u); }, p: 'purchase.lab_sample.report' },
  'lab.override': { fn: function (p, u) { return apiLabOverride_(p, u); }, p: 'purchase.lab_sample.override' },
  'lab.cancel': { fn: function (p, u) { return apiLabCancel_(p, u); }, any: ['purchase.lab_sample.override', 'purchase.lab_sample.report'] },
  'claims.list': { fn: function (p, u) { return apiClaims_(p, u); }, p: 'purchase.quality_claim.view' },
  'claims.lines': { fn: function (p, u) { return apiClaimLines_(p, u); }, p: 'purchase.quality_claim.create' },
  'claims.save': { fn: function (p, u) { return apiClaimSave_(p, u); }, p: 'purchase.quality_claim.create' },
  'claims.act': { fn: function (p, u) { return apiClaimAct_(p, u); }, p: 'purchase.quality_claim.edit' }
};

// ---------------------------------------------------------------- helpers
/** Active users (not the DigiTrans account) who hold a permission. */
function dtUsersWith_(user, perm) {
  var company = Store.get('mdm.company', user.companyId);
  return Store.find('mdm.user', function (u) { return u.status === 'active' && !dtBool_(u.is_protected); }).filter(function (u) { return Auth.context(u, company, '').can(perm); });
}
function dtUsersInRole_(role) {
  // only current roles that are switched on (an ended or switched-off role no longer brings notices)
  var ids = {}; Store.find('mdm.user_role', function (r) { var ro = Store.get('mdm.role', r.role_id) || {}; return (r.role_code === role || ro.code === role) && dtRoleCurrent_(r) && dtRoleOn_(ro); }).forEach(function (r) { ids[r.user_id] = true; });
  return Store.find('mdm.user', function (u) { return ids[u.id] && u.status === 'active' && !dtBool_(u.is_protected); });
}
function dtSetting_(user, key, dflt) { return String(Config.setting(user.companyId, key, dflt)); }
var SEVERITY_ = ['ok', 'minor', 'major', 'critical'];
function dtWorse_(a, b) { return SEVERITY_.indexOf(b) > SEVERITY_.indexOf(a) ? b : a; }

// ---------------------------------------------------------------- checklists
/** The checklist version in force for an item on a date: {cl, params} or null. */
function dtChecklistFor_(itemId, kind, date, partyId) {
  var d = dtDay_(date), item = itemId ? Store.get('mdm.item', itemId) : null, cats = [];
  for (var c = item && item.item_category_id ? Store.get('mdm.item_category', item.item_category_id) : null, seen = {}; c && !seen[c.id]; c = c.parent_id ? Store.get('mdm.item_category', c.parent_id) : null) { seen[c.id] = true; cats.push(c.id); }
  // most specific first: the item, its category (nearest first), the party, then a checklist for everything
  var rank = function (x) {
    var sc = x.scope || 'item';
    if (sc === 'item') return itemId && x.item_id === itemId ? 0 : -1;
    if (sc === 'category') { var i = cats.indexOf(x.item_category_id); return i >= 0 ? 1 + i / 100 : -1; }
    if (sc === 'party') return partyId && x.party_id === partyId ? 2 : -1;
    return sc === 'all' ? 3 : -1;
  };
  var cl = Store.find('mdm.item_checklist', function (x) { return x.kind === kind && x.status === 'active' && dtDay_(x.effective_from) <= d && rank(x) >= 0; })
    .sort(function (a, b) { return rank(a) - rank(b) || dtDay_(b.effective_from) - dtDay_(a.effective_from) || dtNum_(b.version_no) - dtNum_(a.version_no); })[0];
  if (!cl) return null;
  return { cl: cl, params: dtCheckParams_(cl.id) };
}
function dtCheckParams_(clId) { return Store.find('mdm.item_check_param', function (x) { return x.item_checklist_id === clId; }).sort(function (a, b) { return a.seq - b.seq; }); }
function dtParamOut_(x) {
  return { id: x.id, parameter: x.parameter, method: x.method || '', unit: x.unit || '', kind: x.value_kind, min: x.min_value === '' ? null : x.min_value, max: x.max_value === '' ? null : x.max_value,
    target: x.target === '' ? null : x.target, criticality: x.criticality, sample: x.sample_size || '', evidence: x.evidence || 'none',
    graded: dtGraded_(x), mandatory: dtGraded_(x) ? dtBool_(x.mandatory) : x.criticality !== 'minor', goodMin: x.good_min === '' || x.good_min == null ? null : x.good_min, goodMax: x.good_max === '' || x.good_max == null ? null : x.good_max,
    range: x.value_kind === 'pass_fail' ? 'Pass' : x.value_kind === 'yes_no' ? 'Yes' : x.value_kind === 'text' ? 'Note it' : x.value_kind === 'document' ? 'Attach it' : x.value_kind === 'grade' ? 'Good, acceptable or rejected' : dtRangeText_(x) + dtGoodText_(x) };
}
/** Drop 17.9: the good band of a graded number, e.g. " (good 11.9 – 12.1)". */
function dtGoodText_(x) {
  if (!dtGraded_(x) || x.value_kind !== 'number') return '';
  var g = dtRangeText_({ min_value: x.good_min === '' || x.good_min == null ? x.min_value : x.good_min, max_value: x.good_max === '' || x.good_max == null ? x.max_value : x.good_max, unit: '' });
  var all = dtRangeText_({ min_value: x.min_value, max_value: x.max_value, unit: '' });
  return g && g !== all ? ' (good ' + g + ')' : '';
}
function dtRangeText_(x) {
  var lo = x.min_value !== '' && x.min_value != null ? dtNum_(x.min_value) : null, hi = x.max_value !== '' && x.max_value != null ? dtNum_(x.max_value) : null;
  var t = lo !== null && hi !== null ? lo + ' – ' + hi : lo !== null ? '≥ ' + lo : hi !== null ? '≤ ' + hi : '';
  return t + (x.unit ? ' ' + x.unit : '');
}

function apiChecklistGet_(p, user) {
  var it = Store.get('mdm.item', p.itemId); if (!it) throw new DtError('not_found', 'Not found');
  var out = { item: { id: it.id, name: it.name, labTestable: dtBool_(it.lab_testable), samplingRate: it.sampling_rate_pct === '' || it.sampling_rate_pct == null ? '' : dtNum_(it.sampling_rate_pct), sampleQty: it.lab_sample_qty || '', countMethod: it.stock_count_method || '' },
    canEdit: user.can('mdm.item_checklist.create') };
  ['receiving', 'lab'].forEach(function (k) {
    var now = dtChecklistFor_(it.id, k, new Date());
    out[k] = Store.find('mdm.item_checklist', function (c) { return c.item_id === it.id && c.kind === k && (!c.scope || c.scope === 'item'); }).sort(function (a, b) { return dtNum_(b.version_no) - dtNum_(a.version_no); }).map(function (c) {
      return { id: c.id, version: dtNum_(c.version_no), from: c.effective_from, status: c.status, current: !!now && now.cl.id === c.id, note: c.note || '', params: dtCheckParams_(c.id).map(dtParamOut_) };
    });
  });
  return out;
}

/** p: {itemId, kind, effective_from, note, params:[{parameter, method, unit, kind, min, max, target, criticality, sample, evidence}]}. Saves a new version; deliveries keep the version they were checked with. */
function apiChecklistSave_(p, user) {
  var it = Store.get('mdm.item', p.itemId); if (!it) throw new DtError('not_found', 'Not found');
  var kind = p.kind === 'lab' ? 'lab' : 'receiving', errs = [], from = p.effective_from ? dtDay_(p.effective_from) : dtDay_();
  var params = (p.params || []).filter(function (x) { return String(x.parameter || '').trim(); });
  if (!params.length) errs.push({ field: 'params', message: 'Add at least one thing to check' });
  params.forEach(function (x, i) {
    var vk = ['pass_fail', 'grade'].indexOf(x.kind) >= 0 ? x.kind : 'number'; x.kind = vk;
    if (vk === 'number') {
      var mn = x.min === '' || x.min == null ? null : Number(x.min), mx = x.max === '' || x.max == null ? null : Number(x.max);
      if (mn === null && mx === null) errs.push({ field: 'p' + i, message: x.parameter + ': give a minimum, a maximum or both' });
      if ((mn !== null && isNaN(mn)) || (mx !== null && isNaN(mx))) errs.push({ field: 'p' + i, message: x.parameter + ': the range must be numbers' });
      if (mn !== null && mx !== null && mn > mx) errs.push({ field: 'p' + i, message: x.parameter + ': the minimum is above the maximum' });
    }
    dtGradeIn_(x, vk, errs, 'p' + i, x.parameter);   // Drop 17.9
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var prior = Store.find('mdm.item_checklist', function (c) { return c.item_id === it.id && c.kind === kind && (!c.scope || c.scope === 'item'); });
  var next = prior.reduce(function (m, c) { return Math.max(m, dtNum_(c.version_no)); }, 0) + 1;
  Tx.run('checklist_save', user, function (tx) {
    // a version starting on or after the new date is replaced by it
    prior.forEach(function (c) { if (c.status === 'active' && dtDay_(c.effective_from) >= from) tx.update('mdm.item_checklist', c.id, { status: 'retired' }); });
    var cl = tx.insert('mdm.item_checklist', { item_id: it.id, scope: 'item', name: it.name, kind: kind, version_no: next, effective_from: from, status: 'active', note: p.note || '' });
    params.forEach(function (x, i) {
      var vk = x.kind;
      tx.insert('mdm.item_check_param', { item_checklist_id: cl.id, seq: i + 1, parameter: String(x.parameter).trim(), method: x.method || '', unit: x.unit || '', value_kind: vk,
        min_value: vk === 'number' && x.min !== '' && x.min != null ? Number(x.min) : '', max_value: vk === 'number' && x.max !== '' && x.max != null ? Number(x.max) : '',
        target: x.target !== '' && x.target != null ? Number(x.target) : '', criticality: x.criticality, sample_size: x.sample || '', evidence: ['optional', 'required'].indexOf(x.evidence) >= 0 ? x.evidence : 'none',
        mandatory: x.graded ? !!x.mandatory : '', good_min: x.graded && vk === 'number' && x.goodMin !== '' && x.goodMin != null ? Number(x.goodMin) : '', good_max: x.graded && vk === 'number' && x.goodMax !== '' && x.goodMax != null ? Number(x.goodMax) : '' });
    });
    if (p.item) {   // lab fields kept on the item record
      var ch = {};
      if (p.item.labTestable !== undefined) ch.lab_testable = !!p.item.labTestable;
      if (p.item.samplingRate !== undefined) ch.sampling_rate_pct = p.item.samplingRate === '' || p.item.samplingRate == null ? '' : dtNum_(p.item.samplingRate);
      if (p.item.sampleQty !== undefined) ch.lab_sample_qty = p.item.sampleQty;
      if (Object.keys(ch).length) tx.update('mdm.item', it.id, ch);
    }
    tx.log('mdm.item', it.id, 'update', (kind === 'lab' ? 'Lab test set' : 'Receiving checklist') + ' v' + next + ' from ' + dtFmt_(from));
  });
  return apiChecklistGet_({ itemId: it.id }, user);
}

/**
 * Drop 17.9: graded parameters. A parameter saved with `mandatory` set is graded good / acceptable / rejected:
 * a number is rejected outside min–max, good inside the good band (good_min–good_max, blank = the limits), acceptable between;
 * pass / yes = good, fail / no = rejected; kind grade = the checker's pick; text and documents are good once given.
 * A rejected mandatory parameter rejects the whole quantity (dtJudge_); a rejected optional one is noted.
 * Parameters saved before (mandatory blank) keep critical / major / minor.
 */
function dtGraded_(pp) { return pp.mandatory === true || pp.mandatory === false || /^(true|false)$/i.test(String(pp.mandatory == null ? '' : pp.mandatory)); }
function dtCheckGrade_(pp, observed) {
  if (observed === undefined || observed === null || String(observed).trim() === '') return null;
  var o = String(observed).trim().toLowerCase();
  if (pp.value_kind === 'grade') return ['good', 'acceptable', 'rejected'].indexOf(o) >= 0 ? o : null;
  if (pp.value_kind === 'pass_fail' || pp.value_kind === 'yes_no') return /^(pass|ok|yes|y|1|true|good)$/.test(o) ? 'good' : 'rejected';
  if (pp.value_kind === 'text' || pp.value_kind === 'document') return 'good';
  var v = Number(observed); if (isNaN(v)) return null;
  var num = function (x, d) { return x === '' || x == null ? d : Number(x); };
  var lo = num(pp.min_value, -Infinity), hi = num(pp.max_value, Infinity);
  if (v < lo - 1e-9 || v > hi + 1e-9) return 'rejected';
  return v >= num(pp.good_min, lo) - 1e-9 && v <= num(pp.good_max, hi) + 1e-9 ? 'good' : 'acceptable';
}
/** The grade of an older (critical / major / minor) result, for lists that show grades. */
function dtGradeOf_(pp, result) { return result === 'ok' ? 'good' : result === 'minor' ? 'acceptable' : 'rejected'; }
var GRADES_ = ['good', 'acceptable', 'rejected'];
function dtWorseGrade_(a, b) { return GRADES_.indexOf(b) > GRADES_.indexOf(a) ? b : a; }

/** Evaluate one observed value. Returns 'ok' or the parameter's criticality (graded: rejected mandatory = critical, rejected optional = minor). */
function dtCheckResult_(param, observed) {
  if (observed === undefined || observed === null || String(observed).trim() === '') return null;
  if (dtGraded_(param)) { var gr = dtCheckGrade_(param, observed); return gr === null ? null : gr === 'rejected' ? (dtBool_(param.mandatory) ? 'critical' : 'minor') : 'ok'; }
  if (param.value_kind === 'grade') { var g0 = String(observed).trim().toLowerCase(); return g0 === 'rejected' ? param.criticality : GRADES_.indexOf(g0) >= 0 ? 'ok' : null; }
  if (param.value_kind === 'pass_fail' || param.value_kind === 'yes_no') return /^(pass|ok|yes|y|1|true)$/i.test(String(observed).trim()) ? 'ok' : param.criticality;
  if (param.value_kind === 'text' || param.value_kind === 'document') return 'ok';
  var v = Number(observed);
  if (String(observed).trim() === '' || isNaN(v)) return null;
  var lo = param.min_value === '' || param.min_value == null ? -Infinity : Number(param.min_value), hi = param.max_value === '' || param.max_value == null ? Infinity : Number(param.max_value);
  return v >= lo - 1e-9 && v <= hi + 1e-9 ? 'ok' : param.criticality;
}

/**
 * Judge one received line against its checklist.
 * x: {checks:[{paramId, observed, evidence}], rejected, reason, deviation}. Returns {accepted, rejected, outcome, inspection, results, worst, reason, errors}.
 * Critical: the affected quantity must be rejected. Major: reject it, or ask the Purchase head to accept the deviation. Minor: noted.
 */
function dtJudge_(params, x, received, itemName) {
  var errors = [], results = [], worst = 'ok', byId = {};
  (x.checks || []).forEach(function (c) { byId[c.paramId] = c; });
  var grade = 'good', mandFail = [];
  params.forEach(function (pp) {
    var c = byId[pp.id] || {}, obs = c.observed === undefined ? '' : c.observed, res = dtCheckResult_(pp, obs), graded = dtGraded_(pp);
    if (res === null) {
      if (graded && !dtBool_(pp.mandatory) && String(obs).trim() === '') return;   // Drop 17.9: an optional check may be left blank
      errors.push({ field: 'check_' + pp.id, message: itemName + ': enter ' + pp.parameter }); return;
    }
    if (pp.evidence === 'required' && !String(c.evidence || '').trim()) errors.push({ field: 'evidence_' + pp.id, message: itemName + ': ' + pp.parameter + ' needs a photo or reading reference' });
    var gr = graded ? dtCheckGrade_(pp, obs) : dtGradeOf_(pp, res);
    results.push({ param: pp, observed: String(obs), result: res, grade: gr, evidence: c.evidence || '' });
    worst = dtWorse_(worst, res); grade = dtWorseGrade_(grade, gr === 'rejected' && graded && !dtBool_(pp.mandatory) ? 'acceptable' : gr);   // an optional rejection leaves the line acceptable
    if (graded && dtBool_(pp.mandatory) && gr === 'rejected') mandFail.push(pp.parameter);
  });
  var rej = Math.max(0, dtNum_(x.rejected)), findings = results.filter(function (r) { return r.grade !== 'good'; }).map(function (r) {
    return r.param.parameter + ' ' + r.observed + (r.param.unit ? ' ' + r.param.unit : '') + ' (' + dtParamOut_(r.param).range + ', ' + (dtGraded_(r.param) ? r.grade + (r.grade === 'rejected' ? (dtBool_(r.param.mandatory) ? ', mandatory' : ', optional') : '') : r.result) + ')';
  }).join('; ');
  if (rej > received + 1e-9) errors.push({ field: 'rejected', message: itemName + ': more rejected than received' });
  var reason = String(x.reason || '').trim() || findings;
  if (mandFail.length) {   // Drop 17.9: a rejected mandatory check rejects the whole quantity, whatever the other checks say
    var out0 = { results: results, worst: 'critical', grade: 'rejected', findings: findings, reason: String(x.reason || '').trim() || 'Mandatory check rejected: ' + findings, errors: errors.filter(function (e) { return e.field !== 'rejected'; }),
      rejected: received, accepted: 0, inspection: 'done', outcome: 'full_reject', mandatoryFailed: mandFail };
    return out0;
  }
  var out = { results: results, worst: worst, grade: rej >= received - 1e-9 && rej > 0 ? 'rejected' : grade, findings: findings, reason: reason, errors: errors, rejected: rej, accepted: received - rej, inspection: 'done' };
  if (worst === 'critical' && rej <= 0) errors.push({ field: 'rejected', message: itemName + ': a critical check failed (' + findings + '). Reject the affected quantity.' });
  if (worst === 'major' && rej < received - 1e-9 && !x.deviation) errors.push({ field: 'rejected', message: itemName + ': ' + findings + '. Reject the quantity, or ask the Purchase head to accept the deviation.' });
  if (rej > 0 && !reason) errors.push({ field: 'reason', message: itemName + ': say why it was rejected' });
  if (worst === 'major' && x.deviation && rej < received - 1e-9) { out.inspection = 'deviation'; out.accepted = 0; out.outcome = ''; }
  else out.outcome = rej <= 0 ? 'accept' : rej >= received - 1e-9 ? 'full_reject' : 'partial_reject';
  return out;
}

// ---------------------------------------------------------------- gate
function apiGateExpected_(p, user) {
  var items = dtItemsById_(), today = dtDay_(), names = dtNames_();
  var orders = Store.find('purchase.purchase_order', function (o) { return ['approved', 'part_received'].indexOf(o.status) >= 0 && o.po_type !== 'service'; }).map(function (o) {
    var lines = dtPoLines_(o.id).filter(function (l) { return dtToReceive_(l) > 0; });
    if (!lines.length) return null;
    var due = lines.map(function (l) { return l.delivery_date || o.expected_date; }).filter(Boolean).map(dtDay_).sort(function (a, b) { return a - b; })[0] || null;
    return { id: o.id, no: o.po_no, vendor: dtParty_(o.vendor_party_id).name, vendorId: o.vendor_party_id, due: due, overdue: !!due && due < today, today: !!due && due.getTime() === today.getTime(),
      lines: lines.map(function (l) { return { item: (items[l.item_id] || {}).name, left: dtToReceive_(l), uom: l.uom_code }; }) };
  }).filter(Boolean).sort(function (a, b) { return (a.due ? a.due.getTime() : 9e15) - (b.due ? b.due.getTime() : 9e15); });
  var since = dtAddDays_(today, -7);
  var entries = Store.find('purchase.gate_entry', function (e) { return e.status === 'arrived' || e.status === 'held' || dtDay_(e.arrived_at) >= since; }).map(dtGateOut_)
    .sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
  return { orders: orders, entries: entries, required: dtSetting_(user, 'purchase.gate_entry_required', 'no') === 'yes', canDecide: user.can('purchase.gate_entry.release'), canLog: user.can('purchase.gate_entry.create') };
}
function dtGateOut_(e) {
  var o = e.purchase_order_id ? Store.get('purchase.purchase_order', e.purchase_order_id) : null;
  return { id: e.id, version: e.version, no: e.entry_no, at: e.arrived_at, po: o ? o.po_no : '', poId: e.purchase_order_id || '', vendor: e.vendor_party_id ? dtParty_(e.vendor_party_id).name : e.vendor_name || '',
    vehicle: e.vehicle_no || '', challan: e.challan_no || '', weighbridge: e.weighbridge_ref || '', weight: e.net_weight === '' ? null : dtNum_(e.net_weight), status: e.status, hold: e.hold_reason || '',
    by: dtUserName_(e.logged_by), decidedBy: dtUserName_(e.decided_by), grn: e.goods_receipt_id ? (Store.get('purchase.goods_receipt', e.goods_receipt_id) || {}).grn_no : '' };
}
/** A delivery at the gate. Without a valid open order it is held and the Purchase head is told; it is not received. */
function apiGateLog_(p, user) {
  var o = p.poId ? Store.get('purchase.purchase_order', p.poId) : null, errs = [];
  if (!String(p.vehicle_no || '').trim() && !String(p.challan_no || '').trim()) errs.push({ field: 'vehicle_no', message: 'Give the vehicle or the challan number' });
  if (!o && !String(p.vendor_name || '').trim()) errs.push({ field: 'vendor_name', message: 'Pick the order, or write who brought it' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var valid = o && ['approved', 'part_received'].indexOf(o.status) >= 0 && dtPoLines_(o.id).some(function (l) { return dtToReceive_(l) > 0; });
  var hold = valid ? '' : !o ? 'No purchase order' : 'Order ' + o.po_no + ' is ' + String(o.status).replace(/_/g, ' ') + (o.status === 'received' || o.status === 'closed' ? ': nothing more is due' : '');
  var res = {};
  Tx.run('gate_log', user, function (tx) {
    var e = tx.insert('purchase.gate_entry', { entry_no: Numbers.next(tx, user, 'gate_entry', dtDay_()), arrived_at: new Date(), purchase_order_id: o ? o.id : '', vendor_party_id: o ? o.vendor_party_id : '',
      vendor_name: p.vendor_name || '', vehicle_no: p.vehicle_no || '', challan_no: p.challan_no || '', challan_date: p.challan_date || '', weighbridge_ref: p.weighbridge_ref || '',
      net_weight: p.net_weight === '' || p.net_weight == null ? '' : dtNum_(p.net_weight), logged_by: user.id, status: valid ? 'arrived' : 'held', hold_reason: hold });
    if (!valid) {
      tx.log('purchase.gate_entry', e.id, 'hold', hold);
      dtUsersWith_(user, 'purchase.gate_entry.release').forEach(function (u) { dtNotify_(tx, u.id, 'Held at the gate: ' + e.entry_no + ' · ' + (p.vendor_name || (o ? dtParty_(o.vendor_party_id).name : '')) + ' · ' + hold + '. Not received until you decide.', 'gate'); });
    }
    res = { id: e.id, no: e.entry_no, status: e.status, hold: hold };
  });
  var out = apiGateExpected_({}, user); out.result = res; return out;
}
/** p: {id, version, act: 'release' (with poId) | 'turn_away', reason}. */
function apiGateDecide_(p, user) {
  var e = Store.get('purchase.gate_entry', p.id); if (!e) throw new DtError('not_found', 'Not found');
  if (e.status !== 'held') throw new DtError('invalid', 'This delivery is ' + e.status.replace('_', ' '));
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  var ch = { decided_by: user.id };
  if (p.act === 'release') {
    var o = Store.get('purchase.purchase_order', p.poId);
    if (!o || ['approved', 'part_received'].indexOf(o.status) < 0) throw new DtError('invalid', 'invalid', [{ field: 'poId', message: 'Pick an approved order that still expects goods' }]);
    ch.purchase_order_id = o.id; ch.vendor_party_id = o.vendor_party_id; ch.status = 'arrived';
  } else if (p.act === 'turn_away') ch.status = 'turned_away';
  else throw new DtError('invalid', 'Pick release or turn away');
  Tx.run('gate_decide', user, function (tx) {
    tx.update('purchase.gate_entry', e.id, ch, p.version);
    tx.log('purchase.gate_entry', e.id, p.act === 'release' ? 'release' : 'reject', p.reason);
    dtNotify_(tx, e.logged_by, e.entry_no + (p.act === 'release' ? ': released to ' + Store.get('purchase.purchase_order', ch.purchase_order_id).po_no + ', receive it now' : ': turn the vehicle away') + ' · ' + p.reason, 'gate');
  });
  return apiGateExpected_({}, user);
}

// ---------------------------------------------------------------- receiving: goods received note with checklist
/**
 * Receive against an approved order. p: {poId, gateEntryId?, received_on, vehicle_no, vendor_challan_no, vendor_invoice_no,
 *   lines:[{poLineId, qty, challan_qty, batch_no, expiry_date, coa_ref, rejected, reason, deviation, checks:[{paramId, observed, evidence}]}]}
 * Items with a receiving checklist are checked by the receiver here (setting purchase.inspection_by = receiver) or wait for the inspector.
 */
function apiGrnCreate_(p, user) {
  var o = Store.get('purchase.purchase_order', p.poId); if (!o) throw new DtError('not_found', 'Not found');
  if (['approved', 'part_received'].indexOf(o.status) < 0) throw new DtError('invalid', o.status === 'awaiting_approval' || o.status === 'draft' ? 'No approved order, no receipt: this order is not approved yet' : 'This order is ' + o.status.replace('_', ' '));
  if (o.created_by === user.id) throw new DtError('sod', 'You raised this order, so someone else must receive the goods');
  var items = dtItemsById_(), lines = dtPoLines_(o.id), errs = [];
  var requesters = {};
  lines.forEach(function (l) { var x = l.request_line_id && Store.get('purchase.purchase_request_line', l.request_line_id), r = x && Store.get('purchase.purchase_request', x.purchase_request_id); if (r) requesters[r.requested_by] = true; });
  if (!user.can('purchase.goods_receipt.create') && !(o.po_type === 'service' && requesters[user.id])) throw new DtError('no_access', 'msg.no_access');
  var gate = p.gateEntryId ? Store.get('purchase.gate_entry', p.gateEntryId) : null;
  if (p.gateEntryId && (!gate || gate.status !== 'arrived' || gate.purchase_order_id !== o.id)) throw new DtError('invalid', 'invalid', [{ field: 'gateEntryId', message: 'That gate entry is not an open arrival for this order' }]);
  if (!gate && o.po_type !== 'service' && dtSetting_(user, 'purchase.gate_entry_required', 'no') === 'yes') throw new DtError('invalid', 'invalid', [{ field: 'gateEntryId', message: 'Log the arrival at the gate first' }]);
  var date = dtDay_(p.received_on), qc = user.modules.QC !== false, byReceiver = dtSetting_(user, 'purchase.inspection_by', 'inspector') === 'receiver';
  var want = (p.lines || []).map(function (x) {
    var l = lines.filter(function (y) { return y.id === x.poLineId; })[0], q = dtNum_(x.qty);
    if (!l || q <= 0) return null;
    var it = items[l.item_id], tol = dtToReceive_(l) * dtNum_(it.qty_tolerance_pct) / 100;
    if (q > dtToReceive_(l) + tol + 1e-9) errs.push({ field: 'qty', message: it.name + ': only ' + dtToReceive_(l) + ' still due on the order' });
    var cl = qc && it.kind !== 'service' ? dtChecklistFor_(it.id, 'receiving', date) : null;
    var needs = qc && it.kind !== 'service' && (!!cl || dtBool_(it.inspection_required));
    var w = { l: l, q: q, it: it, x: x, cl: cl };
    dtLotCheck_(user, it, x, 'batch', errs);   // Drop 9.2: an item kept by batch needs its batch (and expiry)
    if (needs && cl && byReceiver) { w.j = dtJudge_(cl.params, x, q, it.name); errs = errs.concat(w.j.errors); }
    else if (needs) w.pending = true;
    else {
      var rej = Math.max(0, dtNum_(x.rejected));
      if (rej > q + 1e-9) errs.push({ field: 'rejected', message: it.name + ': more rejected than received' });
      if (rej > 0 && !String(x.reason || '').trim()) errs.push({ field: 'reason', message: it.name + ': say why it was rejected' });
      w.j = { accepted: q - rej, rejected: rej, outcome: rej <= 0 ? 'accept' : rej >= q - 1e-9 ? 'full_reject' : 'partial_reject', inspection: 'not_needed', results: [], reason: String(x.reason || '').trim(), findings: '' };
    }
    return w;
  }).filter(Boolean);
  if (!want.length) errs.push({ field: 'qty', message: 'Enter what arrived' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var res = {};
  Tx.run('grn_create', user, function (tx) {
    var g = tx.insert('purchase.goods_receipt', { grn_no: Numbers.next(tx, user, 'goods_receipt', date), purchase_order_id: o.id, vendor_party_id: o.vendor_party_id, received_on: date, received_by: user.id,
      location_id: o.deliver_to_location_id || dtMainStore_(user), receipt_kind: o.po_type === 'service' ? 'service_confirmation' : 'goods', gate_entry_id: gate ? gate.id : '',
      vendor_invoice_no: p.vendor_invoice_no || '', vendor_challan_no: p.vendor_challan_no || (gate ? gate.challan_no : '') || '', vehicle_no: p.vehicle_no || (gate ? gate.vehicle_no : '') || '', status: 'accepted', delivery_status: 'arrived' });
    var post = [], rejects = [], state = {};
    want.forEach(function (w) {
      var j = w.j || { accepted: 0, rejected: 0, inspection: 'pending', outcome: '', results: [] };
      var gl = tx.insert('purchase.grn_line', { goods_receipt_id: g.id, po_line_id: w.l.id, item_id: w.it.id, received_qty: w.q, accepted_qty: j.inspection === 'deviation' ? 0 : j.accepted, rejected_qty: j.rejected,
        inspection: j.inspection, inspected_by: w.j && j.inspection !== 'not_needed' ? user.id : '', inspected_at: w.j && j.inspection !== 'not_needed' ? new Date() : '', reject_reason: j.rejected > 0 ? j.reason : '',
        unit_cost: dtNum_(w.l.net_rate), challan_qty: w.x.challan_qty === '' || w.x.challan_qty == null ? '' : dtNum_(w.x.challan_qty), checklist_id: w.cl ? w.cl.cl.id : '', outcome: j.outcome || '', check_grade: j.grade || '',
        batch_no: Stock.tracked(w.it) ? dtLotNo_(w.x.batch_no) : w.x.batch_no || '', expiry_date: w.x.expiry_date || '', mfg_date: w.x.mfg_date || '', coa_ref: w.x.coa_ref || '' });
      dtWriteChecks_(tx, gl.id, j.results);
      var acc = j.inspection === 'deviation' ? 0 : j.accepted;
      w.l.received_qty = dtNum_(w.l.received_qty) + w.q; w.l.accepted_qty = dtNum_(w.l.accepted_qty) + acc; w.l.rejected_qty = dtNum_(w.l.rejected_qty) + j.rejected;
      tx.update('purchase.po_line', w.l.id, { received_qty: w.l.received_qty, accepted_qty: w.l.accepted_qty, rejected_qty: w.l.rejected_qty });
      if (acc > 0) post.push({ q: acc, pl: w.l, it: w.it, gl: gl });
      if (j.rejected > 0) rejects.push({ gl: gl, it: w.it, q: j.rejected, reason: j.reason, findings: j.findings });
      if (j.inspection === 'deviation') dtAskDeviation_(tx, user, g, gl, w.it, j);
      state[gl.id] = { inspection: j.inspection, accepted: acc, rejected: j.rejected };
    });
    var je = dtPostAccepted_(tx, user, g, post, 'purchase.goods_receipt', g.id, date);
    if (rejects.length) res.returnNo = dtReturnNote_(tx, user, g, rejects).return_no;
    var st = dtGrnState_(g, state);
    tx.update('purchase.goods_receipt', g.id, { status: st.status, delivery_status: st.delivery, journal_entry_id: je ? je.id : '' });
    if (gate) tx.update('purchase.gate_entry', gate.id, { status: 'received', goods_receipt_id: g.id });
    dtPoReceiptStatus_(tx, o, lines);
    res.id = g.id; res.no = g.grn_no; res.inspection = want.filter(function (w) { return w.pending; }).length; res.deviation = want.filter(function (w) { return w.j && w.j.inspection === 'deviation'; }).length;
  });
  res.samples = dtGrnSettle_(user, res.id);
  return { result: res, pending: apiGrnPending_({}, user) };
}
function dtWriteChecks_(tx, glId, results) {
  (results || []).forEach(function (r) { tx.insert('purchase.grn_check', { grn_line_id: glId, item_check_param_id: r.param.id, parameter: r.param.parameter, observed: r.observed, result: r.result, grade: r.grade || '', evidence_ref: r.evidence || '' }); });
}
/** GRN status from its lines; `state` overrides lines changed in this transaction. */
function dtGrnState_(g, state) {
  var mine = Store.find('purchase.grn_line', function (x) { return x.goods_receipt_id === g.id; }).map(function (x) { return Object.assign({}, x, state[x.id] ? { inspection: state[x.id].inspection, accepted_qty: state[x.id].accepted, rejected_qty: state[x.id].rejected } : {}); });
  Object.keys(state).forEach(function (k) { if (!mine.some(function (x) { return x.id === k; })) mine.push({ id: k, inspection: state[k].inspection, accepted_qty: state[k].accepted, rejected_qty: state[k].rejected }); });
  var pending = mine.some(function (x) { return x.inspection === 'pending'; }), dev = mine.some(function (x) { return x.inspection === 'deviation'; });
  var allRej = mine.every(function (x) { return dtNum_(x.accepted_qty) <= 0 && x.inspection !== 'pending' && x.inspection !== 'deviation'; }), anyRej = mine.some(function (x) { return dtNum_(x.rejected_qty) > 0; });
  return { status: pending || dev ? 'in_inspection' : allRej ? 'rejected' : anyRej ? 'part_rejected' : 'accepted', delivery: pending ? 'arrived' : dev ? 'inspected' : 'grn_posted', settled: !pending && !dev };
}
function dtAskDeviation_(tx, user, g, gl, it, j) {
  dtUsersWith_(user, 'purchase.goods_receipt.deviation').filter(function (u) { return u.id !== user.id; }).forEach(function (u) {
    dtNotify_(tx, u.id, 'Deviation to decide: ' + g.grn_no + ' · ' + it.name + ' · ' + j.findings, 'inspect');
  });
}
function dtReturnNote_(tx, user, g, rejects) {
  var rn = tx.insert('purchase.return_note', { return_no: Numbers.next(tx, user, 'return_note', dtDay_()), goods_receipt_id: g.id, vendor_party_id: g.vendor_party_id, return_date: dtDay_(), status: 'issued' });
  rejects.forEach(function (r) { tx.insert('purchase.return_note_line', { return_note_id: rn.id, grn_line_id: r.gl.id, item_id: r.it.id, qty: r.q, reason: r.reason || 'Rejected at receiving', findings: r.findings || '' }); });
  tx.log('purchase.goods_receipt', g.id, 'reject', rn.return_no + ': ' + rejects.map(function (r) { return r.it.name + ' ' + r.q; }).join(', '));
  return rn;
}

function apiInspectPending_(p, user) {
  var items = dtItemsById_(), names = dtNames_();
  var line = function (l) {
    var g = Store.get('purchase.goods_receipt', l.goods_receipt_id) || {}, it = items[l.item_id] || {};
    var cl = l.checklist_id ? { cl: Store.get('mdm.item_checklist', l.checklist_id), params: dtCheckParams_(l.checklist_id) } : dtChecklistFor_(it.id, 'receiving', g.received_on);
    var plan = []; try { plan = it.inspection_plan ? JSON.parse(it.inspection_plan) : []; } catch (e) { plan = []; }
    var checks = Store.find('purchase.grn_check', function (c) { return c.grn_line_id === l.id; }).map(function (c) { return { parameter: c.parameter, observed: c.observed, result: c.result, grade: c.grade || '' }; });
    return { id: l.id, version: l.version, grn: g.grn_no, date: g.received_on, vendor: dtParty_(g.vendor_party_id).name, item: it.name, qty: dtNum_(l.received_qty), rejected: dtNum_(l.rejected_qty),
      receivedBy: names[g.received_by], mine: g.received_by === user.id, plan: plan, checklist: cl ? { version: dtNum_(cl.cl.version_no), params: cl.params.map(dtParamOut_) } : null,
      checks: checks, batch: l.batch_no || '', coa: l.coa_ref || '', reason: l.reject_reason || '', inspector: names[l.inspected_by] || '' };
  };
  return { pending: Store.find('purchase.grn_line', function (l) { return l.inspection === 'pending'; }).map(line),
    deviations: Store.find('purchase.grn_line', function (l) { return l.inspection === 'deviation'; }).map(line), canDeviation: user.can('purchase.goods_receipt.deviation'), canInspect: user.can('purchase.goods_receipt.inspect') };
}

/** The inspector's decision. p: {id, version, checks, rejected, reason, deviation} or, for items without a checklist, {accepted, rejected, reason}. */
function apiInspectSave_(p, user) {
  var gl = Store.get('purchase.grn_line', p.id); if (!gl) throw new DtError('not_found', 'Not found');
  if (gl.inspection !== 'pending') throw new DtError('invalid', 'Already inspected');
  if (!user.can('purchase.goods_receipt.inspect')) throw new DtError('no_access', 'msg.no_access');
  var g = Store.get('purchase.goods_receipt', gl.goods_receipt_id);
  if (g.received_by === user.id) throw new DtError('sod', 'You received these goods, so someone else must inspect them');
  var got = dtNum_(gl.received_qty), it = Store.get('mdm.item', gl.item_id), j;
  var cl = gl.checklist_id ? { cl: Store.get('mdm.item_checklist', gl.checklist_id), params: dtCheckParams_(gl.checklist_id) } : null;
  if (cl) { j = dtJudge_(cl.params, p, got, it.name); if (j.errors.length) throw new DtError('invalid', 'invalid', j.errors); }
  else {
    var acc = dtNum_(p.accepted), rej = dtNum_(p.rejected);
    if (p.accepted === undefined) acc = got - rej;
    if (acc < 0 || rej < 0 || Math.abs(acc + rej - got) > 1e-9) throw new DtError('invalid', 'invalid', [{ field: 'accepted', message: 'Accepted and rejected must add up to ' + got }]);
    if (rej > 0 && !String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why it was rejected' }]);
    j = { accepted: acc, rejected: rej, inspection: 'done', outcome: rej <= 0 ? 'accept' : rej >= got - 1e-9 ? 'full_reject' : 'partial_reject', results: [], reason: String(p.reason || '').trim(), findings: '' };
  }
  var o = Store.get('purchase.purchase_order', g.purchase_order_id), lines = dtPoLines_(o.id), pl = lines.filter(function (l) { return l.id === gl.po_line_id; })[0];
  var res = {};
  Tx.run('inspect', user, function (tx) {
    var acc = j.inspection === 'deviation' ? 0 : j.accepted;
    tx.update('purchase.grn_line', gl.id, { accepted_qty: acc, rejected_qty: j.rejected, inspection: j.inspection, inspected_by: user.id, inspected_at: new Date(), reject_reason: j.rejected > 0 ? j.reason : '', outcome: j.outcome || '', check_grade: j.grade || '' }, p.version);
    dtWriteChecks_(tx, gl.id, j.results);
    pl.accepted_qty = dtNum_(pl.accepted_qty) + acc; pl.rejected_qty = dtNum_(pl.rejected_qty) + j.rejected;
    tx.update('purchase.po_line', pl.id, { accepted_qty: pl.accepted_qty, rejected_qty: pl.rejected_qty });
    if (acc > 0) dtPostAccepted_(tx, user, g, [{ q: acc, pl: pl, it: it, gl: gl }], 'purchase.grn_line', gl.id, dtDay_());
    if (j.inspection !== 'deviation') dtChargeSettle_(tx, user, g, gl, acc, dtDay_());   // Drop 7.3
    if (j.rejected > 0) res.returnNo = dtReturnNote_(tx, user, g, [{ gl: gl, it: it, q: j.rejected, reason: j.reason, findings: j.findings }]).return_no;
    if (j.inspection === 'deviation') dtAskDeviation_(tx, user, g, gl, it, j);
    var st = {}; st[gl.id] = { inspection: j.inspection, accepted: acc, rejected: j.rejected };
    var s2 = dtGrnState_(g, st);
    tx.update('purchase.goods_receipt', g.id, { status: s2.status, delivery_status: s2.delivery });
    dtPoReceiptStatus_(tx, o, lines);
  });
  res.samples = dtGrnSettle_(user, g.id);
  var out = apiInspectPending_({}, user); out.result = res; return out;
}

/** The Purchase head accepts a major deviation (the goods go into stock) or rejects them. p: {id, version, decision: 'accept'|'reject', reason}. */
function apiDeviationDecide_(p, user) {
  var gl = Store.get('purchase.grn_line', p.id); if (!gl) throw new DtError('not_found', 'Not found');
  if (gl.inspection !== 'deviation') throw new DtError('invalid', 'Nothing to decide');
  var g = Store.get('purchase.goods_receipt', gl.goods_receipt_id);
  if (g.received_by === user.id || gl.inspected_by === user.id) throw new DtError('sod', 'You checked these goods, so someone else decides the deviation');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  if (['accept', 'reject'].indexOf(p.decision) < 0) throw new DtError('invalid', 'Pick accept or reject');
  var it = Store.get('mdm.item', gl.item_id), o = Store.get('purchase.purchase_order', g.purchase_order_id), lines = dtPoLines_(o.id), pl = lines.filter(function (l) { return l.id === gl.po_line_id; })[0];
  var left = dtNum_(gl.received_qty) - dtNum_(gl.rejected_qty), res = {};
  var findings = Store.find('purchase.grn_check', function (c) { return c.grn_line_id === gl.id && c.result !== 'ok'; }).map(function (c) { return c.parameter + ' ' + c.observed + ' (' + c.result + ')'; }).join('; ');
  Tx.run('deviation', user, function (tx) {
    var acc = p.decision === 'accept' ? left : 0, rej = dtNum_(gl.rejected_qty) + (p.decision === 'accept' ? 0 : left);
    tx.update('purchase.grn_line', gl.id, { inspection: 'done', accepted_qty: acc, rejected_qty: rej, outcome: p.decision === 'accept' ? 'accept_deviation' : rej >= dtNum_(gl.received_qty) - 1e-9 ? 'full_reject' : 'partial_reject',
      deviation_reason: p.reason, deviation_by: user.id, reject_reason: p.decision === 'accept' ? gl.reject_reason : (gl.reject_reason ? gl.reject_reason + '; ' : '') + p.reason }, p.version);
    pl.accepted_qty = dtNum_(pl.accepted_qty) + acc; pl.rejected_qty = dtNum_(pl.rejected_qty) + (p.decision === 'accept' ? 0 : left);
    tx.update('purchase.po_line', pl.id, { accepted_qty: pl.accepted_qty, rejected_qty: pl.rejected_qty });
    if (acc > 0) dtPostAccepted_(tx, user, g, [{ q: acc, pl: pl, it: it, gl: gl }], 'purchase.grn_line', gl.id, dtDay_());
    else res.returnNo = dtReturnNote_(tx, user, g, [{ gl: gl, it: it, q: left, reason: p.reason, findings: findings }]).return_no;
    dtChargeSettle_(tx, user, g, gl, acc, dtDay_());   // Drop 7.3
    tx.log('purchase.grn_line', gl.id, 'deviation', (p.decision === 'accept' ? 'Accepted with deviation: ' : 'Rejected: ') + findings + ' · ' + p.reason);
    var st = {}; st[gl.id] = { inspection: 'done', accepted: acc, rejected: rej };
    var s2 = dtGrnState_(g, st);
    tx.update('purchase.goods_receipt', g.id, { status: s2.status, delivery_status: s2.delivery });
    dtPoReceiptStatus_(tx, o, lines);
    dtNotify_(tx, g.received_by, g.grn_no + ' · ' + it.name + ': deviation ' + (p.decision === 'accept' ? 'accepted' : 'rejected') + ' by ' + user.name, 'receive');
  });
  res.samples = dtGrnSettle_(user, g.id);
  var out = apiInspectPending_({}, user); out.result = res; return out;
}

// ---------------------------------------------------------------- return notes
function apiReturns_(p, user) {
  return Store.find('purchase.return_note', function (r) { return r.company_id === user.companyId; }).map(function (r) {
    var g = Store.get('purchase.goods_receipt', r.goods_receipt_id) || {};
    return { id: r.id, no: r.return_no, date: r.return_date, vendor: dtParty_(r.vendor_party_id).name, grn: g.grn_no, status: r.status,
      lines: Store.find('purchase.return_note_line', function (l) { return l.return_note_id === r.id; }).length };
  }).sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}
function apiReturnGet_(p, user) {
  var r = Store.get('purchase.return_note', p.id); if (!r) throw new DtError('not_found', 'Not found');
  var g = Store.get('purchase.goods_receipt', r.goods_receipt_id) || {}, o = Store.get('purchase.purchase_order', g.purchase_order_id) || {}, items = dtItemsById_(), co = Store.get('mdm.company', user.companyId) || {};
  var pt = dtParty_(r.vendor_party_id), addr = dtBillAddr_(r.vendor_party_id) || {};
  return { id: r.id, version: r.version, no: r.return_no, date: r.return_date, status: r.status, grn: g.grn_no, grnDate: g.received_on, po: o.po_no, challan: g.vendor_challan_no || '', vehicle: g.vehicle_no || '',
    vendor: { name: dtPartyLegal_(pt), trade: dtPartyTrade_(pt), gstin: pt.gstin || '', addr: [addr.address_line1, addr.city].filter(Boolean).join(', ') },
    company: { name: co.trade_name || co.legal_name, addr: [co.address_line1, co.city, co.pin_code].filter(Boolean).join(', '), gstin: (Store.find('mdm.branch', function (b) { return b.company_id === co.id; })[0] || {}).gstin || '' },
    lines: Store.find('purchase.return_note_line', function (l) { return l.return_note_id === r.id; }).map(function (l) { var it = items[l.item_id] || {}; return { item: it.name, uom: it.base_uom, qty: dtNum_(l.qty), reason: l.reason, findings: l.findings || '' }; }) };
}
function apiReturnCollected_(p, user) {
  var r = Store.get('purchase.return_note', p.id); if (!r) throw new DtError('not_found', 'Not found');
  Tx.run('return_collected', user, function (tx) { tx.update('purchase.return_note', r.id, { status: 'collected' }, p.version); });
  return apiReturnGet_({ id: r.id }, user);
}

// ---------------------------------------------------------------- random lab sampling
var DT_RANDOM_ = null;   // tests may set a fixed source
function dtRandom_() { return DT_RANDOM_ ? DT_RANDOM_() : Math.random(); }
function dtSampleCode_() {
  var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code;
  do { code = 'S-'; for (var i = 0; i < 5; i++) code += abc.charAt(Math.floor(Math.random() * abc.length)); } while (Store.find('purchase.lab_sample', function (s) { return s.sample_code === code; }).length);
  return code;
}
function dtWeekStart_(d) { var x = dtDay_(d), dow = (x.getDay() + 6) % 7; return dtAddDays_(x, -dow); }

/**
 * After a goods received note is fully decided: the sampling decision for each accepted, lab-testable line, and the delivery record's status.
 * Runs in its own transaction after the note is posted, so the receiver learns of it only afterwards. Returns [{item, selected, code, decision, reason}].
 */
function dtGrnSettle_(user, grnId) {
  var g = Store.get('purchase.goods_receipt', grnId); if (!g || g.receipt_kind !== 'goods') return [];
  var gls = Store.find('purchase.grn_line', function (x) { return x.goods_receipt_id === g.id; });
  if (gls.some(function (x) { return x.inspection === 'pending' || x.inspection === 'deviation'; })) return [];
  if (Store.find('purchase.lab_sample', function (s) { return s.goods_receipt_id === g.id; }).length) return [];
  var out = [], on = dtSetting_(user, 'sampling.enabled', 'no') === 'yes' && user.modules.QC !== false;
  Tx.run('sampling', user, function (tx) {
    var decided = [];
    if (on) gls.forEach(function (gl) { if (dtNum_(gl.accepted_qty) > 0) { var d = dtSampleDecide_(tx, user, g, gl, decided); if (d) { decided.push(d); out.push(d.view); } } });
    var sel = decided.some(function (d) { return d.row.status === 'to_collect'; });
    tx.update('purchase.goods_receipt', g.id, { delivery_status: sel ? 'lab_pending' : 'closed' });
    if (sel) tx.log('purchase.goods_receipt', g.id, 'sample', decided.filter(function (d) { return d.row.status === 'to_collect'; }).map(function (d) { return d.view.item + ' → ' + d.row.sample_code + ' (' + d.row.decision + ')'; }).join(', '));
  });
  return out;
}
/** The decision for one line. `same` = decisions already made in this note (they count for capacity). */
function dtSampleDecide_(tx, user, g, gl, same) {
  var it = Store.get('mdm.item', gl.item_id); if (!it || !dtBool_(it.lab_testable)) return null;
  var cat = it.item_category_id ? Store.get('mdm.item_category', it.item_category_id) : null;
  var base = dtPSetting_(user, 'sampling.base_rate_pct', 10);
  var rate = it.sampling_rate_pct !== '' && it.sampling_rate_pct != null ? dtNum_(it.sampling_rate_pct) : cat && cat.sampling_rate_pct !== '' && cat.sampling_rate_pct != null ? dtNum_(cat.sampling_rate_pct) : base;
  if (rate <= 0) return null;
  var vid = g.vendor_party_id, hist = Store.find('purchase.lab_sample', function (s) { return s.vendor_party_id === vid; }).sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); });
  var pair = hist.filter(function (s) { return s.item_id === it.id; }), reasons = [], mandatory = false, mult = 1;
  var deliveries = {}; hist.forEach(function (s) { deliveries[s.goods_receipt_id] = true; });
  var nNew = dtPSetting_(user, 'sampling.new_vendor_n', 3);
  if (Object.keys(deliveries).length < nNew) { mandatory = true; reasons.push('New vendor: delivery ' + (Object.keys(deliveries).length + 1) + ' of the first ' + nNew); }
  var last = pair[pair.length - 1];
  if (last && (last.decision === 'deferred' || (last.status === 'cancelled' && /reselect/.test(last.cancel_reason || '')))) { mandatory = true; reasons.push(last.decision === 'deferred' ? 'Deferred last time' : 'Last sample was cancelled'); }
  var gap = 0; for (var i = pair.length - 1; i >= 0 && pair[i].decision === 'not_selected'; i--) gap++;
  var maxGap = dtPSetting_(user, 'sampling.max_gap', 10);
  if (maxGap > 0 && gap >= maxGap) { mandatory = true; reasons.push(gap + ' deliveries without a sample'); }
  var v = dtVendorByParty_(vid) || {};
  if (v.status === 'watch') { mult *= dtPSetting_(user, 'sampling.watch_multiplier', 2); reasons.push('Vendor on watch'); }
  var fails = hist.filter(function (s) { return s.verdict === 'fail'; }).sort(function (a, b) { return new Date(a.reported_at) - new Date(b.reported_at); }), lastFail = fails[fails.length - 1];
  if (lastFail) {
    var after = {}; hist.forEach(function (s) { if (new Date(s.created_at) > new Date(lastFail.reported_at)) after[s.goods_receipt_id] = true; });
    if (Object.keys(after).length < dtPSetting_(user, 'sampling.failure_deliveries', 5)) { mult *= dtPSetting_(user, 'sampling.failure_multiplier', 3); reasons.push('Recent lab failure'); }
  }
  var value = dtNum_(gl.accepted_qty) * dtNum_(gl.unit_cost), vAbove = dtPSetting_(user, 'sampling.value_above', 50000);
  if (vAbove > 0 && value > vAbove) { mult *= dtPSetting_(user, 'sampling.value_multiplier', 1.5); reasons.push('Value above ₹' + vAbove.toLocaleString('en-IN')); }
  var prob = Math.min(1, rate / 100 * mult), pick = mandatory || dtRandom_() < prob, decision = pick ? (mandatory ? 'mandatory' : 'random') : 'not_selected';
  var cap = dtPSetting_(user, 'sampling.capacity_week', 8);
  if (pick && cap > 0) {
    var wk = dtWeekStart_(new Date());
    var used = Store.find('purchase.lab_sample', function (s) { return ['random', 'mandatory', 'forced'].indexOf(s.decision) >= 0 && s.status !== 'cancelled' && new Date(s.created_at) >= wk; }).length
      + same.filter(function (d) { return d.row.status === 'to_collect'; }).length;
    if (used >= cap) { decision = 'deferred'; reasons.push('Lab is full this week (' + cap + ')'); }
  }
  var row = tx.insert('purchase.lab_sample', { sample_code: dtSampleCode_(), goods_receipt_id: g.id, grn_line_id: gl.id, item_id: it.id, vendor_party_id: vid, decision: decision,
    decision_reason: reasons.join('; '), probability: Math.round(prob * 10000) / 10000, status: decision === 'random' || decision === 'mandatory' ? 'to_collect' : 'none', sample_qty: it.lab_sample_qty || '' });
  return { row: row, view: { item: it.name, selected: row.status === 'to_collect', code: row.status === 'to_collect' ? row.sample_code : '', decision: decision, reason: row.decision_reason } };
}

function dtLabBlind_(user) { return dtSetting_(user, 'sampling.blind', 'yes') === 'yes'; }
function dtLabOut_(s, user, forLab) {
  var it = Store.get('mdm.item', s.item_id) || {}, g = Store.get('purchase.goods_receipt', s.goods_receipt_id) || {}, blind = forLab && dtLabBlind_(user);
  var spec = dtChecklistFor_(s.item_id, 'lab', s.received_at || new Date());
  var out = { id: s.id, version: s.version, code: s.sample_code, item: it.name, status: s.status, decision: s.decision, reason: s.decision_reason || '', qty: s.sample_qty || it.lab_sample_qty || '',
    method: s.method || '', seal: s.seal_no || '', collectedAt: s.collected_at || '', receivedAt: s.received_at || '', due: s.due_on || '', overdue: !!s.due_on && s.status === 'at_lab' && dtDay_(s.due_on) < dtDay_(),
    verdict: s.verdict || '', severity: s.severity || '', reportRef: s.report_ref || '', reportedAt: s.reported_at || '', remarks: s.remarks || '',
    spec: spec ? spec.params.map(dtParamOut_) : [], results: Store.find('purchase.lab_result', function (r) { return r.lab_sample_id === s.id; }).map(function (r) { return { parameter: r.parameter, observed: r.observed, result: r.result }; }) };
  if (!blind) { out.vendor = dtParty_(s.vendor_party_id).name; out.grn = g.grn_no; out.grnId = g.id; out.date = g.received_on; out.probability = dtNum_(s.probability); }
  return out;
}
/** Receiver and Purchase see everything; Lab Personnel see blind-coded samples only. */
function apiLabList_(p, user) {
  var forLab = user.can('purchase.lab_sample.report') && !user.can('purchase.lab_sample.edit') && !user.can('purchase.lab_sample.override');
  var all = Store.find('purchase.lab_sample', function (s) { return s.company_id === user.companyId; });
  var since = dtAddDays_(dtDay_(), -30);
  if (forLab) return { lab: true, samples: all.filter(function (s) { return ['dispatched', 'at_lab'].indexOf(s.status) >= 0 || (s.status === 'reported' && new Date(s.reported_at) >= since); }).map(function (s) { return dtLabOut_(s, user, true); }) };
  var sel = all.filter(function (s) { return ['random', 'mandatory', 'forced'].indexOf(s.decision) >= 0; });
  var eligible = all.filter(function (s) { return ['random', 'not_selected'].indexOf(s.decision) >= 0; });
  var reported = all.filter(function (s) { return s.status === 'reported' && s.received_at; });
  var tat = reported.length ? reported.reduce(function (t, s) { return t + (new Date(s.reported_at) - new Date(s.received_at)) / 864e5; }, 0) / reported.length : null;
  return { lab: false, canOverride: user.can('purchase.lab_sample.override'), canCollect: user.can('purchase.lab_sample.edit'), canReport: user.can('purchase.lab_sample.report'),
    open: all.filter(function (s) { return ['to_collect', 'dispatched', 'at_lab'].indexOf(s.status) >= 0; }).map(function (s) { return dtLabOut_(s, user, false); }),
    recent: all.filter(function (s) { return new Date(s.created_at) >= since && ['to_collect', 'dispatched', 'at_lab'].indexOf(s.status) < 0; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }).slice(0, 60).map(function (s) { return dtLabOut_(s, user, false); }),
    stats: { configured: dtPSetting_(user, 'sampling.base_rate_pct', 10), achieved: eligible.length ? Math.round(all.filter(function (s) { return s.decision === 'random'; }).length / eligible.length * 1000) / 10 : null,
      selected: sel.length, forced: all.filter(function (s) { return s.decision === 'forced'; }).length, skipped: all.filter(function (s) { return s.decision === 'skipped'; }).length,
      deferred: all.filter(function (s) { return s.decision === 'deferred'; }).length, failed: all.filter(function (s) { return s.verdict === 'fail'; }).length, tatDays: tat === null ? null : Math.round(tat * 10) / 10,
      enabled: dtSetting_(user, 'sampling.enabled', 'no') === 'yes' } };
}
function dtLabSample_(id, statuses) {
  var s = Store.get('purchase.lab_sample', id); if (!s) throw new DtError('not_found', 'Not found');
  if (statuses && statuses.indexOf(s.status) < 0) throw new DtError('invalid', 'This sample is ' + String(s.status).replace(/_/g, ' '));
  return s;
}
/** The receiver draws and seals the sample. p: {id, version, sample_qty, method, seal_no, witness}. */
function apiLabCollect_(p, user) {
  var s = dtLabSample_(p.id, ['to_collect']);
  if (!String(p.seal_no || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'seal_no', message: 'msg.required' }]);
  Tx.run('lab_collect', user, function (tx) {
    tx.update('purchase.lab_sample', s.id, { status: 'dispatched', sample_qty: p.sample_qty || s.sample_qty || '', method: p.method || '', seal_no: p.seal_no, witness: p.witness || '', collected_by: user.id, collected_at: new Date(),
      retention_until: dtAddDays_(dtDay_(), dtPSetting_(user, 'sampling.retention_days', 90)) }, p.version);
    dtUsersWith_(user, 'purchase.lab_sample.report').forEach(function (u) { dtNotify_(tx, u.id, 'Sample ' + s.sample_code + ' is on its way to the lab', 'lab'); });
  });
  return apiLabNote_({ id: s.id }, user);
}
/** The dispatch note that goes with the sample: code, item and the lab's test set; never the vendor. */
function apiLabNote_(p, user) {
  var s = dtLabSample_(p.id), it = Store.get('mdm.item', s.item_id) || {}, co = Store.get('mdm.company', user.companyId) || {};
  var spec = dtChecklistFor_(s.item_id, 'lab', s.collected_at || new Date());
  return { id: s.id, code: s.sample_code, item: it.name, qty: s.sample_qty || '', method: s.method || '', seal: s.seal_no || '', witness: s.witness || '', collectedBy: dtUserName_(s.collected_by), collectedAt: s.collected_at || '',
    retention: s.retention_until || '', company: co.trade_name || co.legal_name, spec: spec ? spec.params.map(dtParamOut_) : [], status: s.status };
}
function apiLabReceive_(p, user) {
  var s = dtLabSample_(p.id, ['dispatched']);
  Tx.run('lab_receive', user, function (tx) {
    tx.update('purchase.lab_sample', s.id, { status: 'at_lab', received_by: user.id, received_at: new Date(), condition: p.condition || 'Sealed, intact', due_on: dtAddDays_(dtDay_(), dtPSetting_(user, 'sampling.tat_days', 7)) }, p.version);
  });
  return apiLabList_({}, user);
}
/**
 * The lab's report. p: {id, version, report_ref, results:[{paramId, observed}], remarks} — or, with no lab test set for the item, {verdict, severity}.
 * A fail raises a quality claim to the vendor, tells Purchase and Accounts, and raises the vendor's sampling rate.
 */
function apiLabReport_(p, user) {
  var s = dtLabSample_(p.id, ['at_lab']);
  if (!String(p.report_ref || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'report_ref', message: 'msg.required' }]);
  var spec = dtChecklistFor_(s.item_id, 'lab', s.received_at), results = [], worst = 'ok', errs = [];
  if (spec) {
    var by = {}; (p.results || []).forEach(function (r) { by[r.paramId] = r; });
    spec.params.forEach(function (pp) {
      var r = by[pp.id] || {}, obs = r.observed === undefined ? '' : r.observed, res = dtCheckResult_(pp, obs);
      if (res === null) { if (dtGraded_(pp) && !dtBool_(pp.mandatory) && String(obs).trim() === '') return; errs.push({ field: 'result_' + pp.id, message: 'Enter ' + pp.parameter }); return; }
      results.push({ param: pp, observed: String(obs), result: res, grade: dtGraded_(pp) ? dtCheckGrade_(pp, obs) : dtGradeOf_(pp, res) }); worst = dtWorse_(worst, res);
    });
  } else {
    if (['pass', 'fail'].indexOf(p.verdict) < 0) errs.push({ field: 'verdict', message: 'Pick pass or fail' });
    worst = p.verdict === 'fail' ? (['minor', 'major', 'critical'].indexOf(p.severity) >= 0 ? p.severity : 'major') : 'ok';
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var verdict = worst === 'major' || worst === 'critical' ? 'fail' : 'pass', g = Store.get('purchase.goods_receipt', s.goods_receipt_id), it = Store.get('mdm.item', s.item_id), res = {};
  Tx.run('lab_report', user, function (tx) {
    tx.update('purchase.lab_sample', s.id, { status: 'reported', report_ref: p.report_ref, verdict: verdict, severity: worst === 'ok' ? 'none' : worst, reported_by: user.id, reported_at: new Date(), remarks: p.remarks || '' }, p.version);
    results.forEach(function (r) { tx.insert('purchase.lab_result', { lab_sample_id: s.id, item_check_param_id: r.param.id, parameter: r.param.parameter, observed: r.observed, result: r.result, grade: r.grade || '' }); });
    var open = Store.find('purchase.lab_sample', function (x) { return x.goods_receipt_id === g.id && x.id !== s.id && ['to_collect', 'dispatched', 'at_lab'].indexOf(x.status) >= 0; }).length;
    if (!open) tx.update('purchase.goods_receipt', g.id, { delivery_status: 'closed' });
    tx.log('purchase.lab_sample', s.id, 'report', s.sample_code + ': ' + verdict + (worst !== 'ok' ? ' (' + worst + ')' : '') + ' · ' + p.report_ref);
    if (verdict === 'fail') {
      var bill = Store.find('purchase.bill_line', function (b) { return b.po_line_id === (Store.get('purchase.grn_line', s.grn_line_id) || {}).po_line_id; })[0];
      var findings = results.filter(function (r) { return r.result !== 'ok'; }).map(function (r) { return r.param.parameter + ' ' + r.observed + (r.param.unit ? ' ' + r.param.unit : '') + ' (' + dtParamOut_(r.param).range + ')'; }).join('; ') || (p.remarks || 'Failed');
      var c = tx.insert('purchase.quality_claim', { claim_no: Numbers.next(tx, user, 'quality_claim', dtDay_()), vendor_party_id: s.vendor_party_id, goods_receipt_id: g.id, grn_line_id: s.grn_line_id, lab_sample_id: s.id,
        supplier_bill_id: bill ? bill.supplier_bill_id : '', kind: 'lab_failure', qty: dtNum_((Store.get('purchase.grn_line', s.grn_line_id) || {}).accepted_qty), amount: '', description: 'Lab failure on ' + g.grn_no + ' · ' + it.name + ': ' + findings, status: 'open' });
      res.claim = c.claim_no;
      dtUsersWith_(user, 'purchase.quality_claim.edit').forEach(function (u) { dtNotify_(tx, u.id, 'Lab failure: ' + it.name + ' from ' + dtParty_(s.vendor_party_id).name + ' (' + g.grn_no + '). Claim ' + c.claim_no + ' opened: send it to the vendor and recommend recovery to Accounts.', 'claims'); });
    }
  });
  var out = apiLabList_({}, user); out.result = res; return out;
}
/** Force a sample for a delivery line, or skip a selected one. p: {grnLineId | id, act: 'force'|'skip', reason}. */
function apiLabOverride_(p, user) {
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  var s = p.id ? Store.get('purchase.lab_sample', p.id) : Store.find('purchase.lab_sample', function (x) { return x.grn_line_id === p.grnLineId; })[0];
  var gl = s ? Store.get('purchase.grn_line', s.grn_line_id) : Store.get('purchase.grn_line', p.grnLineId);
  if (!gl) throw new DtError('not_found', 'Not found');
  var g = Store.get('purchase.goods_receipt', gl.goods_receipt_id);
  if (p.act === 'force' && s && ['to_collect', 'dispatched', 'at_lab', 'reported'].indexOf(s.status) >= 0) throw new DtError('invalid', 'Already sampled');
  if (p.act === 'skip' && (!s || s.status !== 'to_collect')) throw new DtError('invalid', 'Only a sample still to collect can be skipped');
  Tx.run('lab_override', user, function (tx) {
    if (p.act === 'force') {
      if (s) tx.update('purchase.lab_sample', s.id, { decision: 'forced', decision_reason: p.reason, status: 'to_collect' });
      else tx.insert('purchase.lab_sample', { sample_code: dtSampleCode_(), goods_receipt_id: g.id, grn_line_id: gl.id, item_id: gl.item_id, vendor_party_id: g.vendor_party_id, decision: 'forced', decision_reason: p.reason, probability: '', status: 'to_collect',
        sample_qty: (Store.get('mdm.item', gl.item_id) || {}).lab_sample_qty || '' });
      tx.update('purchase.goods_receipt', g.id, { delivery_status: 'lab_pending' });
    } else {
      tx.update('purchase.lab_sample', s.id, { decision: 'skipped', decision_reason: (s.decision_reason ? s.decision_reason + '; ' : '') + 'Skipped: ' + p.reason, status: 'none' });
      var open = Store.find('purchase.lab_sample', function (x) { return x.goods_receipt_id === g.id && x.id !== s.id && ['to_collect', 'dispatched', 'at_lab'].indexOf(x.status) >= 0; }).length;
      if (!open) tx.update('purchase.goods_receipt', g.id, { delivery_status: 'closed' });
    }
    tx.log('purchase.goods_receipt', g.id, 'override', (p.act === 'force' ? 'Sample forced: ' : 'Sample skipped: ') + (Store.get('mdm.item', gl.item_id) || {}).name + ' · ' + p.reason);
  });
  return apiLabList_({}, user);
}
/** A damaged, short or lost sample. p: {id, reason, reselect}. With reselect the next delivery of that item from that vendor is sampled. */
function apiLabCancel_(p, user) {
  var s = dtLabSample_(p.id, ['to_collect', 'dispatched', 'at_lab']);
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('lab_cancel', user, function (tx) {
    tx.update('purchase.lab_sample', s.id, { status: 'cancelled', cancel_reason: p.reason + (p.reselect ? ' · reselect next delivery' : '') });
    var open = Store.find('purchase.lab_sample', function (x) { return x.goods_receipt_id === s.goods_receipt_id && x.id !== s.id && ['to_collect', 'dispatched', 'at_lab'].indexOf(x.status) >= 0; }).length;
    if (!open) tx.update('purchase.goods_receipt', s.goods_receipt_id, { delivery_status: 'closed' });
    tx.log('purchase.lab_sample', s.id, 'cancel', p.reason);
  });
  return apiLabList_({}, user);
}
/** Nightly: lab reports due today are reminded; reports overdue beyond the escalation days go to the configured role. */
function dtLabNightly_(user) {
  var today = dtDay_(), esc = dtPSetting_(user, 'sampling.escalation_days', 10), to = dtSetting_(user, 'sampling.escalate_to', 'GM');
  var due = Store.find('purchase.lab_sample', function (s) { return s.status === 'at_lab' && s.due_on && dtDay_(s.due_on).getTime() === today.getTime(); });
  var late = Store.find('purchase.lab_sample', function (s) { return s.status === 'at_lab' && !s.escalated_at && s.received_at && dtAddDays_(dtDay_(s.received_at), esc) <= today; });
  if (!due.length && !late.length) return 0;
  Tx.run('lab_nightly', user, function (tx) {
    var lab = dtUsersWith_(user, 'purchase.lab_sample.report');
    due.forEach(function (s) { lab.forEach(function (u) { dtNotify_(tx, u.id, 'Lab report for ' + s.sample_code + ' is due today', 'lab'); }); });
    late.forEach(function (s) {
      tx.update('purchase.lab_sample', s.id, { escalated_at: new Date() });
      dtUsersInRole_(to).forEach(function (u) { dtNotify_(tx, u.id, 'Lab report overdue: ' + s.sample_code + ' (' + (Store.get('mdm.item', s.item_id) || {}).name + ', ' + dtParty_(s.vendor_party_id).name + ') was received ' + dtFmt_(s.received_at), 'lab'); });
    });
  });
  return due.length + late.length;
}

// ---------------------------------------------------------------- sampling rates per category
function apiSamplingCategories_(p, user) {
  return Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }).map(function (c) {
    return { id: c.id, version: c.version, name: c.name, rate: c.sampling_rate_pct === '' || c.sampling_rate_pct == null ? '' : dtNum_(c.sampling_rate_pct) };
  }).sort(function (a, b) { return a.name.localeCompare(b.name); });
}
function apiSamplingCategorySave_(p, user) {
  var c = Store.get('mdm.item_category', p.id); if (!c) throw new DtError('not_found', 'Not found');
  var v = p.rate === '' || p.rate == null ? '' : Number(p.rate);
  if (v !== '' && (isNaN(v) || v < 0 || v > 100)) throw new DtError('invalid', 'invalid', [{ field: 'rate', message: 'Between 0 and 100' }]);
  Tx.run('sampling_category', user, function (tx) {
    tx.update('mdm.item_category', c.id, { sampling_rate_pct: v }, p.version);
    tx.log('mdm.item_category', c.id, 'setting', c.name + ' sampling rate: ' + (c.sampling_rate_pct === '' ? 'base' : c.sampling_rate_pct) + ' → ' + (v === '' ? 'base' : v));
  });
  return apiSamplingCategories_({}, user);
}

// ---------------------------------------------------------------- quality claims
function dtClaimOut_(c) {
  var g = Store.get('purchase.goods_receipt', c.goods_receipt_id) || {}, b = c.supplier_bill_id ? Store.get('purchase.supplier_bill', c.supplier_bill_id) : null, s = c.lab_sample_id ? Store.get('purchase.lab_sample', c.lab_sample_id) : null;
  return { billed: typeof dtClaimBill_ === 'function' ? !!dtClaimBill_(c) : true, id: c.id, version: c.version, no: c.claim_no, date: c.created_at, vendor: dtParty_(c.vendor_party_id).name, grn: g.grn_no, bill: b ? b.vendor_bill_no + ' (' + b.bill_no + ')' : '', sample: s ? s.sample_code : '',
    kind: c.kind, qty: c.qty === '' ? null : dtNum_(c.qty), amount: c.amount === '' ? null : dtNum_(c.amount), description: c.description, status: c.status, resolution: c.resolution || '', note: c.resolution_note || '', settledOn: c.settled_on || '' };
}
function apiClaims_(p, user) {
  return Store.find('purchase.quality_claim', function (c) { return c.company_id === user.companyId && (!p.status || c.status === p.status); }).map(dtClaimOut_)
    .sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); }).slice(0, 200);
}
/** Accepted lines of the last 90 days, to raise a claim against. */
function apiClaimLines_(p, user) {
  var since = dtAddDays_(dtDay_(), -90), items = dtItemsById_();
  var out = [];
  Store.find('purchase.goods_receipt', function (g) { return g.receipt_kind === 'goods' && dtDay_(g.received_on) >= since; }).sort(function (a, b) { return dtDay_(b.received_on) - dtDay_(a.received_on); }).forEach(function (g) {
    Store.find('purchase.grn_line', function (l) { return l.goods_receipt_id === g.id && dtNum_(l.accepted_qty) > 0; }).forEach(function (l) {
      out.push({ id: l.id, label: g.grn_no + ' · ' + (items[l.item_id] || {}).name + ' · ' + dtParty_(g.vendor_party_id).name + ' · ' + dtNum_(l.accepted_qty), qty: dtNum_(l.accepted_qty), rate: dtNum_(l.unit_cost) });
    });
  });
  return out;
}
/** A claim for goods found faulty after they were accepted. p: {grnLineId, qty, amount, description}. */
function apiClaimSave_(p, user) {
  var gl = Store.get('purchase.grn_line', p.grnLineId); if (!gl) throw new DtError('invalid', 'invalid', [{ field: 'grnLineId', message: 'Pick the goods received line' }]);
  if (!String(p.description || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'description', message: 'Describe what is wrong' }]);
  var g = Store.get('purchase.goods_receipt', gl.goods_receipt_id), q = dtNum_(p.qty);
  if (q <= 0 || q > dtNum_(gl.accepted_qty) + 1e-9) throw new DtError('invalid', 'invalid', [{ field: 'qty', message: 'Between 0 and ' + dtNum_(gl.accepted_qty) + ' accepted' }]);
  var bill = Store.find('purchase.bill_line', function (b) { return b.po_line_id === gl.po_line_id; })[0], res = {};
  Tx.run('claim_save', user, function (tx) {
    var c = tx.insert('purchase.quality_claim', { claim_no: Numbers.next(tx, user, 'quality_claim', dtDay_()), vendor_party_id: g.vendor_party_id, goods_receipt_id: g.id, grn_line_id: gl.id, lab_sample_id: '',
      supplier_bill_id: bill ? bill.supplier_bill_id : '', kind: 'later_rejection', qty: q, amount: p.amount === '' || p.amount == null ? Ledger.r2(q * dtNum_(gl.unit_cost)) : dtNum_(p.amount), description: p.description, status: 'open' });
    tx.log('purchase.quality_claim', c.id, 'claim', c.claim_no + ': ' + p.description);
    res.id = c.id;
  });
  return dtClaimOut_(Store.get('purchase.quality_claim', res.id));
}
/** p: {id, version, act: 'send'|'settle'|'withdraw', resolution, amount, note}. */
function apiClaimAct_(p, user) {
  var c = Store.get('purchase.quality_claim', p.id); if (!c) throw new DtError('not_found', 'Not found');
  var ch = {};
  if (p.act === 'send') { if (c.status !== 'open') throw new DtError('invalid', 'Already sent'); ch.status = 'sent'; if (p.amount !== undefined && p.amount !== '') ch.amount = dtNum_(p.amount); }
  else if (p.act === 'settle') {
    if (['open', 'sent'].indexOf(c.status) < 0) throw new DtError('invalid', 'This claim is ' + c.status);
    if (['credit_note', 'replacement', 'waived'].indexOf(p.resolution) < 0) throw new DtError('invalid', 'invalid', [{ field: 'resolution', message: 'Pick credit note, replacement or waived' }]);
    ch.status = 'settled'; ch.resolution = p.resolution; ch.settled_on = dtDay_();
  } else if (p.act === 'withdraw') { if (['open', 'sent'].indexOf(c.status) < 0) throw new DtError('invalid', 'This claim is ' + c.status); ch.status = 'withdrawn'; }
  else throw new DtError('invalid', 'Pick send, settle or withdraw');
  if (!String(p.note || '').trim() && p.act !== 'send') throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Say what was agreed' }]);
  ch.resolution_note = p.note || c.resolution_note || '';
  Tx.run('claim_act', user, function (tx) {
    tx.update('purchase.quality_claim', c.id, ch, p.version);
    tx.log('purchase.quality_claim', c.id, 'claim', c.claim_no + ': ' + p.act + (p.resolution ? ' (' + p.resolution + ')' : '') + (p.note ? ' · ' + p.note : ''));
    if (p.act === 'send' && dtNum_(ch.amount || c.amount) > 0) dtUsersWith_(user, 'purchase.supplier_bill.release').forEach(function (u) {
      dtNotify_(tx, u.id, 'Quality claim ' + c.claim_no + ' on ' + dtParty_(c.vendor_party_id).name + ': recover ₹' + dtNum_(ch.amount || c.amount).toLocaleString('en-IN') + ' (hold or adjust the next payment)', 'claims');
    });
  });
  return dtClaimOut_(Store.get('purchase.quality_claim', c.id));
}
