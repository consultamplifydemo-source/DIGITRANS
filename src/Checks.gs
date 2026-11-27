/**
 * Drop 7: checklists for any event, and a record of every check.
 * A checklist is written by the company (on screen, or uploaded from Excel) for an event: goods received, returned goods,
 * dispatch, job work out and in, leaving the gate, documents received or sent. It applies to one item, a category,
 * one party, or everything; the most specific one in force is used. Each time it is used, wf.check_record keeps who
 * checked what, when, every answer and its evidence, linked to the document checked.
 * Receiving keeps its own record (purchase.grn_check) from Drop 5.2; the lab keeps purchase.lab_result.
 */
var CHECK_ACTIONS = {
  'checklists.all': { fn: function (p, u) { return apiChecklistsAll_(p, u); }, p: 'mdm.item_checklist.view' },
  'checklists.saveAny': { fn: function (p, u) { return apiChecklistSaveAny_(p, u); }, p: 'mdm.item_checklist.create' },
  'checklists.retire': { fn: function (p, u) { return apiChecklistRetire_(p, u); }, p: 'mdm.item_checklist.edit' },
  'checks.for': { fn: function (p, u) { return apiChecksFor_(p, u); }, p: 'wf.check_record.create' },
  'checks.refs': { fn: function (p, u) { return apiCheckRefs_(p, u); }, p: 'wf.check_record.create' },
  'checks.record': { fn: function (p, u) { return apiCheckRecord_(p, u); }, p: 'wf.check_record.create' },
  'checks.list': { fn: function (p, u) { return apiChecksList_(p, u); }, p: 'wf.check_record.view' },
  'checks.get': { fn: function (p, u) { return apiCheckGet_(p, u); }, p: 'wf.check_record.view' }
};

var CHECK_KINDS_ = ['receiving', 'lab', 'return_inspection', 'dispatch', 'job_work_out', 'job_work_in', 'gate_out', 'document_in', 'document_out'];
/** What each event checks, for the "Checks" page: [kind, table, number column, party column, date column, label]. */
var CHECK_REFS_ = {
  dispatch: ['sales.delivery', 'delivery_no', '', 'dispatched_at', 'Delivery'],
  return_inspection: ['sales.credit_note', 'credit_no', 'customer_party_id', 'credit_date', 'Credit note'],
  job_work_out: ['purchase.job_work_challan', 'challan_no', 'job_worker_party_id', 'challan_date', 'Job work challan'],
  job_work_in: ['purchase.job_work_challan', 'challan_no', 'job_worker_party_id', 'challan_date', 'Job work challan'],
  gate_out: ['sales.delivery', 'delivery_no', '', 'dispatched_at', 'Delivery'],
  document_in: ['mdm.party', 'name', 'id', 'created_at', 'Party'],
  document_out: ['sales.invoice', 'invoice_no', 'customer_party_id', 'invoice_date', 'Bill'],
  receiving: ['purchase.goods_receipt', 'grn_no', 'vendor_party_id', 'received_on', 'Goods received']
};

function dtChecklistOut_(c) {
  var it = c.item_id ? Store.get('mdm.item', c.item_id) : null, cat = c.item_category_id ? Store.get('mdm.item_category', c.item_category_id) : null, pt = c.party_id ? dtParty_(c.party_id) : null;
  var scope = c.scope || 'item';
  return { id: c.id, name: c.name || (it ? it.name : ''), kind: c.kind, scope: scope, appliesTo: scope === 'item' ? (it || {}).name : scope === 'category' ? (cat || {}).name : scope === 'party' ? (pt || {}).name : 'Everything',
    item_id: c.item_id || '', item_category_id: c.item_category_id || '', party_id: c.party_id || '', required: dtBool_(c.required), version: dtNum_(c.version_no), from: c.effective_from,
    status: c.status, note: c.note || '', params: dtCheckParams_(c.id).map(dtParamOut_) };
}

function apiChecklistsAll_(p, user) {
  var rows = Store.find('mdm.item_checklist', function (c) { return c.company_id === user.companyId && (!p.kind || c.kind === p.kind) && (p.all || c.status === 'active'); });
  return { kinds: CHECK_KINDS_, scopes: ['item', 'category', 'party', 'all'], valueKinds: dtChoices_('mdm.item_check_param', 'value_kind'), canEdit: user.can('mdm.item_checklist.create'),
    items: Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && !i.deleted_at; }).map(function (i) { return { id: i.id, name: i.name }; }),
    categories: Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }).map(function (c) { return { id: c.id, name: c.name }; }),
    parties: Store.find('mdm.party', function (x) { return x.company_id === user.companyId && x.status === 'active'; }).map(function (x) { return { id: x.id, name: x.name }; }),
    checklists: rows.map(dtChecklistOut_).sort(function (a, b) { return CHECK_KINDS_.indexOf(a.kind) - CHECK_KINDS_.indexOf(b.kind) || String(a.name).localeCompare(String(b.name)); }) };
}

/**
 * Drop 17.9: a parameter sent with `mandatory` (true / false, yes / no) is graded: good / acceptable / rejected, with an optional
 * good band (goodMin, goodMax) inside min–max for numbers. Without it the parameter keeps critical / major / minor as before.
 * Sets x.graded, x.mandatory, x.criticality (critical for mandatory, minor for optional: kept for the lists that read it).
 */
function dtGradeIn_(x, vk, errs, field, label) {
  var m = x.mandatory;
  x.graded = m === true || m === false || /^(true|false|yes|no|y|n|1|0)$/i.test(String(m == null ? '' : m));
  if (!x.graded) {
    if (vk === 'grade') { x.graded = true; m = true; }
    else {
      if (!x.criticality) x.criticality = 'major';
      if (['critical', 'major', 'minor'].indexOf(x.criticality) < 0) errs.push({ field: field, message: label + ': pick critical, major or minor' });
      return;
    }
  }
  x.mandatory = m === true || /^(true|yes|y|1)$/i.test(String(m));
  x.criticality = x.mandatory ? 'critical' : 'minor';
  if (vk !== 'number') { x.goodMin = ''; x.goodMax = ''; return; }
  var n = function (v) { return v === '' || v == null ? null : Number(v); };
  var mn = n(x.min), mx = n(x.max), gmin = n(x.goodMin), gmax = n(x.goodMax);
  if ((gmin !== null && isNaN(gmin)) || (gmax !== null && isNaN(gmax))) { errs.push({ field: field, message: label + ': the good band must be numbers' }); return; }
  if (gmin !== null && gmax !== null && gmin > gmax) errs.push({ field: field, message: label + ': good from is above good up to' });
  if ((gmin !== null && ((mn !== null && gmin < mn) || (mx !== null && gmin > mx))) || (gmax !== null && ((mx !== null && gmax > mx) || (mn !== null && gmax < mn)))) errs.push({ field: field, message: label + ': the good band must lie inside the minimum and maximum' });
}
/** Validate checklist parameters (shared with the Excel import). Returns {params, errs}. */
function dtCheckParamsIn_(list, prefix) {
  var errs = [], kinds = dtChoices_('mdm.item_check_param', 'value_kind');
  var params = (list || []).filter(function (x) { return String(x.parameter || '').trim(); });
  if (!params.length) errs.push({ field: 'params', message: (prefix || '') + 'Add at least one thing to check' });
  params.forEach(function (x, i) {
    var vk = kinds.indexOf(x.kind) >= 0 ? x.kind : 'pass_fail';
    x.kind = vk;
    if (vk === 'number') {
      var mn = x.min === '' || x.min == null ? null : Number(x.min), mx = x.max === '' || x.max == null ? null : Number(x.max);
      if (mn === null && mx === null) errs.push({ field: 'p' + i, message: (prefix || '') + x.parameter + ': give a minimum, a maximum or both' });
      if ((mn !== null && isNaN(mn)) || (mx !== null && isNaN(mx))) errs.push({ field: 'p' + i, message: (prefix || '') + x.parameter + ': the range must be numbers' });
      if (mn !== null && mx !== null && mn > mx) errs.push({ field: 'p' + i, message: (prefix || '') + x.parameter + ': the minimum is above the maximum' });
    }
    dtGradeIn_(x, vk, errs, 'p' + i, (prefix || '') + x.parameter);
    if (vk === 'document') x.evidence = 'required';
  });
  return { params: params, errs: errs };
}

/**
 * p: {kind, scope, item_id | item_category_id | party_id, name, required, effective_from, note, params:[...]}.
 * Saves a new version of the checklist for that event and scope; earlier versions stay with the records that used them.
 */
function apiChecklistSaveAny_(p, user, txOuter) {
  var errs = [], kind = p.kind, scope = p.scope || 'item', from = p.effective_from ? dtDay_(p.effective_from) : dtDay_();
  if (CHECK_KINDS_.indexOf(kind) < 0) errs.push({ field: 'kind', message: 'Pick when the check is done' });
  if (['item', 'category', 'party', 'all'].indexOf(scope) < 0) errs.push({ field: 'scope', message: 'Pick what it applies to' });
  var key = { item_id: '', item_category_id: '', party_id: '' };
  if (scope === 'item') { if (!p.item_id || !Store.get('mdm.item', p.item_id)) errs.push({ field: 'item_id', message: 'Pick the item' }); else key.item_id = p.item_id; }
  if (scope === 'category') { if (!p.item_category_id || !Store.get('mdm.item_category', p.item_category_id)) errs.push({ field: 'item_category_id', message: 'Pick the category' }); else key.item_category_id = p.item_category_id; }
  if (scope === 'party') { if (!p.party_id || !Store.get('mdm.party', p.party_id)) errs.push({ field: 'party_id', message: 'Pick the party' }); else key.party_id = p.party_id; }
  var name = String(p.name || '').trim();
  if (!name) errs.push({ field: 'name', message: 'Give the checklist a name' });
  var pin = dtCheckParamsIn_(p.params);
  errs = errs.concat(pin.errs);
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var same = function (c) { return c.company_id === user.companyId && c.kind === kind && (c.scope || 'item') === scope && (c.item_id || '') === key.item_id && (c.item_category_id || '') === key.item_category_id && (c.party_id || '') === key.party_id; };
  var prior = Store.find('mdm.item_checklist', same);
  var next = prior.reduce(function (m, c) { return Math.max(m, dtNum_(c.version_no)); }, 0) + 1, res = {};
  var write = function (tx) {
    prior.forEach(function (c) { if (c.status === 'active' && dtDay_(c.effective_from) >= from) tx.update('mdm.item_checklist', c.id, { status: 'retired' }); });
    var cl = tx.insert('mdm.item_checklist', Object.assign({ name: name, kind: kind, scope: scope, required: !!p.required, version_no: next, effective_from: from, status: 'active', note: p.note || '' }, key));
    pin.params.forEach(function (x, i) {
      tx.insert('mdm.item_check_param', { item_checklist_id: cl.id, seq: i + 1, parameter: String(x.parameter).trim(), method: x.method || '', unit: x.unit || '', value_kind: x.kind,
        min_value: x.kind === 'number' && x.min !== '' && x.min != null ? Number(x.min) : '', max_value: x.kind === 'number' && x.max !== '' && x.max != null ? Number(x.max) : '',
        target: x.target !== '' && x.target != null ? Number(x.target) : '', criticality: x.criticality, sample_size: x.sample || '', evidence: ['optional', 'required'].indexOf(x.evidence) >= 0 ? x.evidence : 'none',
        mandatory: x.graded ? !!x.mandatory : '', good_min: x.graded && x.kind === 'number' && x.goodMin !== '' && x.goodMin != null ? Number(x.goodMin) : '', good_max: x.graded && x.kind === 'number' && x.goodMax !== '' && x.goodMax != null ? Number(x.goodMax) : '' });
    });
    tx.log('mdm.item_checklist', cl.id, 'insert', name + ' v' + next + ' (' + kind + ', ' + scope + ') from ' + dtFmt_(from));
    res.id = cl.id;
  };
  if (txOuter) write(txOuter); else Tx.run('checklist_save', user, write);
  return res.id && !txOuter ? dtChecklistOut_(Store.get('mdm.item_checklist', res.id)) : res;
}

function apiChecklistRetire_(p, user) {
  var c = Store.get('mdm.item_checklist', p.id); if (!c) throw new DtError('not_found', 'Not found');
  Tx.run('checklist_retire', user, function (tx) { tx.update('mdm.item_checklist', c.id, { status: 'retired' }); tx.log('mdm.item_checklist', c.id, 'update', 'Retired'); });
  return apiChecklistsAll_({}, user);
}

/** The checklists in force for an event: one per item (items: [ids]) or one for the party / everything. */
function apiChecksFor_(p, user) {
  var kind = p.kind, out = [], seen = {};
  (p.itemIds && p.itemIds.length ? p.itemIds : ['']).forEach(function (id) {
    var spec = dtChecklistFor_(id || '', kind, p.date || new Date(), p.partyId || '');
    if (!spec || seen[spec.cl.id]) return;
    seen[spec.cl.id] = true;
    out.push(Object.assign(dtChecklistOut_(spec.cl), { forItem: id || '' }));
  });
  return { kind: kind, checklists: out };
}

/** Recent documents a standalone check can be recorded against. */
function apiCheckRefs_(p, user) {
  var r = CHECK_REFS_[p.kind]; if (!r) throw new DtError('invalid', 'Pick when the check is done');
  var since = dtAddDays_(dtDay_(), -90);
  var rows = Store.find(r[0], function (x) { return x.company_id === user.companyId && !x.deleted_at && (r[0] === 'mdm.party' ? x.status === 'active' : new Date(x[r[3]]) >= since); });
  return { label: r[4], refs: rows.slice(-200).reverse().map(function (x) {
    var pid = r[2] === 'id' ? x.id : r[2] ? x[r[2]] : (x.sales_order_id ? (Store.get('sales.sales_order', x.sales_order_id) || {}).customer_party_id : '');
    var pt = pid ? Store.get('mdm.party', pid) || Store.get('mdm.party', (Store.get('mdm.customer', pid) || {}).party_id) : null;
    return { id: x.id, no: x[r[1]], party_id: pt ? pt.id : '', party: pt && r[0] !== 'mdm.party' ? pt.name : '', date: r[0] === 'mdm.party' ? '' : x[r[3]] };
  }) };
}

/**
 * Write one check inside a save. a: {checklist_id, kind, ref_table, ref_id, ref_no, party_id, item_id, answers:[{paramId, observed, evidence}], note}.
 * Every point needs an answer (or "na" for a non-critical one); required evidence must be attached. Returns {record, result, worst}.
 */
function dtWriteCheck_(tx, user, a) {
  var cl = Store.get('mdm.item_checklist', a.checklist_id); if (!cl) throw new DtError('invalid', 'That checklist is not found');
  var params = dtCheckParams_(cl.id), got = {}, errs = [], worst = 'ok', lines = [];
  (a.answers || []).forEach(function (x) { got[x.paramId] = x; });
  params.forEach(function (pp) {
    var x = got[pp.id] || {}, obs = x.observed, ev = String(x.evidence || '').trim(), res, graded = dtGraded_(pp);
    if (graded && !dtBool_(pp.mandatory) && String(obs == null ? '' : obs).trim() === '') obs = 'na';   // Drop 17.9: an optional point may be left blank
    if (String(obs == null ? '' : obs).toLowerCase() === 'na') {
      if (graded ? dtBool_(pp.mandatory) : pp.criticality === 'critical') errs.push({ field: 'chk_' + pp.id, message: pp.parameter + (graded ? ': a mandatory point cannot be skipped' : ': a critical point cannot be skipped') });
      res = 'na';
    } else {
      res = dtCheckResult_(pp, obs);
      if (res === null) errs.push({ field: 'chk_' + pp.id, message: pp.parameter + ': answer this' });
      if (pp.value_kind === 'document' && !ev) errs.push({ field: 'chk_' + pp.id, message: pp.parameter + ': attach the document' });
      if (pp.evidence === 'required' && !ev && pp.value_kind !== 'document') errs.push({ field: 'chk_' + pp.id, message: pp.parameter + ': add the photo or reference' });
    }
    if (res && res !== 'na') worst = dtWorse_(worst, res);
    lines.push({ pp: pp, obs: obs, ev: ev, res: res || 'ok', grade: res && res !== 'na' ? (graded ? dtCheckGrade_(pp, obs) : dtGradeOf_(pp, res)) : '' });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var result = worst === 'critical' ? 'fail' : worst === 'major' ? 'deviation' : 'pass';
  var rec = tx.insert('wf.check_record', { item_checklist_id: cl.id, kind: a.kind || cl.kind, ref_table: a.ref_table, ref_id: a.ref_id, ref_no: a.ref_no || '', party_id: a.party_id || '', item_id: a.item_id || '',
    done_by: user.id, done_at: new Date(), result: result, note: a.note || '' });
  lines.forEach(function (l) {
    tx.insert('wf.check_record_line', { check_record_id: rec.id, item_check_param_id: l.pp.id, parameter: l.pp.parameter, observed: l.obs == null ? '' : String(l.obs), result: l.res, grade: l.grade || '', evidence_ref: l.ev });
  });
  tx.log('wf.check_record', rec.id, 'insert', (cl.name || cl.kind) + ' · ' + (a.ref_no || '') + ' · ' + result);
  return { record: rec, result: result, worst: worst };
}

/** A required checklist must have been answered before the event finishes. Returns the spec or null. */
function dtRequiredCheck_(kind, itemId, partyId, date) {
  var spec = dtChecklistFor_(itemId || '', kind, date || new Date(), partyId || '');
  return spec && dtBool_(spec.cl.required) ? spec : null;
}

/** A standalone check against a document (the Checks page). */
function apiCheckRecord_(p, user) {
  var r = CHECK_REFS_[p.kind]; if (!r) throw new DtError('invalid', 'Pick when the check is done');
  var doc = Store.get(r[0], p.ref_id); if (!doc) throw new DtError('invalid', 'invalid', [{ field: 'ref_id', message: 'Pick what was checked' }]);
  var res = {};
  Tx.run('check_record', user, function (tx) {
    var w = dtWriteCheck_(tx, user, { checklist_id: p.checklist_id, kind: p.kind, ref_table: r[0], ref_id: doc.id, ref_no: doc[r[1]], party_id: p.party_id || '', item_id: p.item_id || '', answers: p.answers, note: p.note });
    res.id = w.record.id;
    if (w.result !== 'pass') {
      var who = dtUsersInRole_(p.kind === 'document_in' || p.kind === 'document_out' ? 'ACC_MGR' : 'STORE_MGR');
      who.forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, (w.result === 'fail' ? 'Check failed: ' : 'Check with a deviation: ') + r[4].toLowerCase() + ' ' + doc[r[1]] + ' (by ' + user.name + ')', 'checks'); });
    }
  });
  return apiCheckGet_({ id: res.id }, user);
}

function apiChecksList_(p, user) {
  var names = dtNames_();
  return Store.find('wf.check_record', function (c) { return c.company_id === user.companyId && (!p.kind || c.kind === p.kind) && (!p.ref_id || c.ref_id === p.ref_id); })
    .sort(function (a, b) { return new Date(b.done_at) - new Date(a.done_at); }).slice(0, 300).map(function (c) {
      var cl = Store.get('mdm.item_checklist', c.item_checklist_id) || {};
      return { id: c.id, kind: c.kind, checklist: cl.name || '', refNo: c.ref_no, party: c.party_id ? dtParty_(c.party_id).name : '', by: names[c.done_by], at: c.done_at, result: c.result };
    });
}

function apiCheckGet_(p, user) {
  var c = Store.get('wf.check_record', p.id); if (!c) throw new DtError('not_found', 'Not found');
  var cl = Store.get('mdm.item_checklist', c.item_checklist_id) || {}, names = dtNames_(), pars = {};
  dtCheckParams_(cl.id).forEach(function (x) { pars[x.id] = x; });
  return { id: c.id, kind: c.kind, checklist: cl.name || '', version: dtNum_(cl.version_no), refTable: c.ref_table, refNo: c.ref_no, party: c.party_id ? dtParty_(c.party_id).name : '',
    item: c.item_id ? (Store.get('mdm.item', c.item_id) || {}).name : '', by: names[c.done_by], at: c.done_at, result: c.result, note: c.note || '',
    lines: Store.find('wf.check_record_line', function (l) { return l.check_record_id === c.id; }).map(function (l) {
      var pp = pars[l.item_check_param_id] || {};
      return { parameter: l.parameter, observed: l.observed, result: l.result, grade: l.grade || '', mandatory: pp.id ? dtParamOut_(pp).mandatory : null, evidence: l.evidence_ref || '', range: pp.id ? dtParamOut_(pp).range : '', criticality: pp.criticality || '' };
    }) };
}
