/**
 * Drop 7: the shape of the business.
 *  - Branches: places of the same legal entity (same PAN). A branch in another state has its own GSTIN.
 *  - Group entities: other legal entities related to this company (holding, subsidiary, associate, joint venture,
 *    sister concern). Each keeps its own books; trading with one is flagged related-party.
 *  - Item categories: five purchase classes, each with a default ledger and a GST-credit flag.
 */
var ORG_ACTIONS = {
  'branches.list': { fn: function (p, u) { return apiBranches_(p, u); }, p: 'mdm.branch.view' },
  'branches.save': { fn: function (p, u) { return apiBranchSave_(p, u); }, any: ['mdm.branch.create', 'mdm.branch.edit'] },
  'groups.list': { fn: function (p, u) { return apiGroups_(p, u); }, any: ['mdm.group_entity.edit', 'mdm.group_entity.create'] },
  'groups.save': { fn: function (p, u) { return apiGroupSave_(p, u); }, any: ['mdm.group_entity.create', 'mdm.group_entity.edit'] },
  'categories.list': { fn: function (p, u) { return apiCategories_(p, u); }, p: 'mdm.item_category.view' },
  'categories.save': { fn: function (p, u) { return apiCategorySave_(p, u); }, any: ['mdm.item_category.create', 'mdm.item_category.edit'] },
  'home.layout': { fn: function (p, u) { return apiHomeLayout_(p, u); } }
};

var PURCHASE_CLASSES_ = ['production', 'consumables', 'maintenance', 'capital', 'services'];

/** The company's own PAN, unsealed (it is kept encrypted). */
function dtCompanyPan_(co) { if (!co || !co.pan) return ''; try { return String(Crypto.dec(co.pan)).toUpperCase(); } catch (e) { return ''; } }

// ---------------------------------------------------------------- branches
function apiBranches_(p, user) {
  var states = {}; Store.all('mdm.gst_state').forEach(function (s) { states[s.code] = s.name; });
  var co = Store.get('mdm.company', user.companyId) || {};
  return { company: { name: co.legal_name, pan: co.pan_last4 ? '******' + co.pan_last4 : '' }, types: dtChoices_('mdm.branch', 'branch_type'),
    canEdit: user.can('mdm.branch.edit') || user.can('mdm.branch.create'),
    states: Store.all('mdm.gst_state').map(function (s) { return { code: s.code, name: s.name }; }),
    branches: Store.find('mdm.branch', function (b) { return b.company_id === user.companyId; }).map(function (b) {
      return { id: b.id, version: b.version, name: b.name, branch_type: b.branch_type, gstin: b.gstin || '', state_code: b.state_code || '', stateName: states[b.state_code] || '',
        address_line1: b.address_line1 || '', city: b.city || '', pin_code: b.pin_code || '', phone: b.phone || '', email: b.email || '', opened_on: b.opened_on, closed_on: b.closed_on || '' };
    }) };
}

/** A branch of the same company. Its GSTIN must carry the company's PAN and its own state code. */
function apiBranchSave_(p, user) {
  var old = p.id ? Store.get('mdm.branch', p.id) : null, errs = [], co = Store.get('mdm.company', user.companyId) || {};
  if (p.id && !old) throw new DtError('not_found', 'Not found');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (dtChoices_('mdm.branch', 'branch_type').indexOf(p.branch_type) < 0) errs.push({ field: 'branch_type', message: 'msg.required' });
  if (!String(p.address_line1 || '').trim()) errs.push({ field: 'address_line1', message: 'msg.required' });
  if (!String(p.city || '').trim()) errs.push({ field: 'city', message: 'msg.required' });
  if (!p.state_code) errs.push({ field: 'state_code', message: 'Pick the state' });
  if (!/^\d{6}$/.test(String(p.pin_code || ''))) errs.push({ field: 'pin_code', message: 'Enter the 6-digit PIN code' });
  var gst = String(p.gstin || '').trim().toUpperCase();
  if (gst) {
    if (!GSTIN_RE.test(gst)) errs.push({ field: 'gstin', message: 'That GSTIN is not in the right form' });
    else if (gst.slice(0, 2) !== String(p.state_code)) errs.push({ field: 'gstin', message: 'The GSTIN starts with ' + gst.slice(0, 2) + ', but the branch is in state ' + p.state_code });
    else if (dtCompanyPan_(co) && gst.slice(2, 12) !== dtCompanyPan_(co)) errs.push({ field: 'gstin', message: 'A branch has the company\'s own PAN inside its GSTIN. A different PAN means a separate legal entity: record it under Group companies' });
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim(), branch_type: p.branch_type, gstin: gst, country_code: 'IN', address_line1: String(p.address_line1).trim(), address_line2: p.address_line2 || '',
    city: String(p.city).trim(), district: p.district || '', state_code: String(p.state_code), region: '', pin_code: String(p.pin_code), phone: p.phone || '', email: p.email || '',
    opened_on: p.opened_on ? dtDay_(p.opened_on) : (old ? old.opened_on : dtDay_()), closed_on: p.closed_on ? dtDay_(p.closed_on) : '' };
  var res = {};
  Tx.run('branch_save', user, function (tx) {
    if (old) { tx.update('mdm.branch', old.id, row, p.version); res.id = old.id; }
    else res.id = tx.insert('mdm.branch', row).id;
    tx.log('mdm.branch', res.id, old ? 'update' : 'insert', row.name);
  });
  return apiBranches_({}, user);
}

// ---------------------------------------------------------------- group entities
function apiGroups_(p, user) {
  return { relations: dtChoices_('mdm.group_entity', 'relation'), forms: dtChoices_('mdm.group_entity', 'legal_form'),
    canEdit: user.can('mdm.group_entity.edit') || user.can('mdm.group_entity.create'),
    parties: Store.find('mdm.party', function (x) { return x.company_id === user.companyId && x.status === 'active'; }).map(function (x) { return { id: x.id, name: x.name }; }),
    companies: Store.all('mdm.company').filter(function (c) { return c.id !== user.companyId && !c.deleted_at; }).map(function (c) { return { id: c.id, name: dtCoName_(c) }; }),
    entities: Store.find('mdm.group_entity', function (g) { return g.company_id === user.companyId; }).map(function (g) {
      return { id: g.id, version: g.version, name: g.name, relation: g.relation, legal_form: g.legal_form, pan: g.pan || '', cin_llpin: g.cin_llpin || '', gstin: g.gstin || '',
        holding_pct: g.holding_pct === '' || g.holding_pct == null ? '' : dtNum_(g.holding_pct), common_control: g.common_control || '', party_id: g.party_id || '', party: g.party_id ? dtParty_(g.party_id).name : '',
        deployment_url: g.deployment_url || '', company_ref_id: g.company_ref_id || '', since: g.since || '', until: g.until || '', note: g.note || '', status: g.status };
    }) };
}

/** Holding / subsidiary need a share; a subsidiary is more than half, an associate usually 20-50 %. */
function apiGroupSave_(p, user) {
  var old = p.id ? Store.get('mdm.group_entity', p.id) : null, errs = [], co = Store.get('mdm.company', user.companyId) || {};
  if (p.id && !old) throw new DtError('not_found', 'Not found');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (dtChoices_('mdm.group_entity', 'relation').indexOf(p.relation) < 0) errs.push({ field: 'relation', message: 'msg.required' });
  if (dtChoices_('mdm.group_entity', 'legal_form').indexOf(p.legal_form) < 0) errs.push({ field: 'legal_form', message: 'msg.required' });
  var pan = String(p.pan || '').trim().toUpperCase(), gst = String(p.gstin || '').trim().toUpperCase(), pct = p.holding_pct === '' || p.holding_pct == null ? '' : Number(p.holding_pct);
  if (pan && !PAN_RE.test(pan)) errs.push({ field: 'pan', message: 'That PAN is not in the right form' });
  if (pan && dtCompanyPan_(co) && pan === dtCompanyPan_(co)) errs.push({ field: 'pan', message: 'Same PAN as this company: that is a branch, not a separate entity' });
  if (gst && !GSTIN_RE.test(gst)) errs.push({ field: 'gstin', message: 'That GSTIN is not in the right form' });
  if (gst && pan && gst.slice(2, 12) !== pan) errs.push({ field: 'gstin', message: 'The GSTIN does not carry that PAN' });
  if (pct !== '' && (isNaN(pct) || pct < 0 || pct > 100)) errs.push({ field: 'holding_pct', message: 'Between 0 and 100' });
  if (['subsidiary', 'step_down_subsidiary', 'holding'].indexOf(p.relation) >= 0 && pct !== '' && pct <= 50) errs.push({ field: 'holding_pct', message: 'A subsidiary or holding relation means more than 50 % (or control of the board): enter the share, or pick Associate' });
  if (['subsidiary', 'holding', 'associate', 'joint_venture'].indexOf(p.relation) >= 0 && pct === '') errs.push({ field: 'holding_pct', message: 'Enter the share held' });
  if (p.relation === 'sister_concern' && !String(p.common_control || '').trim()) errs.push({ field: 'common_control', message: 'Name the owners, partners or directors in common' });
  if (p.party_id && !Store.get('mdm.party', p.party_id)) errs.push({ field: 'party_id', message: 'Not found' });
  if (p.party_id && Store.find('mdm.group_entity', function (g) { return g.party_id === p.party_id && (!old || g.id !== old.id); }).length) errs.push({ field: 'party_id', message: 'That party is already linked to another group entity' });
  // Drop 8.6.3: the same group company kept as a company in this DigiTrans (bills and orders then cross between the books)
  var ref = p.company_ref_id === undefined ? (old ? old.company_ref_id || '' : '') : String(p.company_ref_id || '');
  if (ref && (ref === user.companyId || !Store.get('mdm.company', ref))) errs.push({ field: 'company_ref_id', message: 'Pick another company in this DigiTrans' });
  if (ref && Store.find('mdm.group_entity', function (g) { return g.company_id === user.companyId && g.company_ref_id === ref && g.status === 'active' && (!old || g.id !== old.id); }).length) errs.push({ field: 'company_ref_id', message: 'Another group entity is already linked to that company' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim(), relation: p.relation, legal_form: p.legal_form, pan: pan, cin_llpin: String(p.cin_llpin || '').trim().toUpperCase(), gstin: gst, holding_pct: pct,
    common_control: String(p.common_control || '').trim(), party_id: p.party_id || '', deployment_url: String(p.deployment_url || '').trim(),
    since: p.since ? dtDay_(p.since) : '', until: p.until ? dtDay_(p.until) : '', note: p.note || '', status: p.status === 'inactive' ? 'inactive' : 'active', company_ref_id: ref };
  Tx.run('group_entity_save', user, function (tx) {
    var id = old ? old.id : null;
    if (old) tx.update('mdm.group_entity', old.id, row, p.version); else id = tx.insert('mdm.group_entity', row).id;
    tx.log('mdm.group_entity', id, old ? 'update' : 'insert', row.name + ' · ' + row.relation);
  });
  return apiGroups_({}, user);
}

/** Party id → {name, relation} for parties that are group entities (related parties). */
function dtRelatedParties_(companyId) {
  var out = {};
  Store.find('mdm.group_entity', function (g) { return g.company_id === companyId && g.party_id && g.status === 'active'; }).forEach(function (g) { out[g.party_id] = { name: g.name, relation: g.relation }; });
  return out;
}

// ---------------------------------------------------------------- item categories
/** The purchase class of a category: its own, else the nearest parent's. */
function dtPurchaseClass_(catId) {
  var seen = {}, c = catId ? Store.get('mdm.item_category', catId) : null;
  while (c && !seen[c.id]) { if (c.purchase_class) return c.purchase_class; seen[c.id] = true; c = c.parent_id ? Store.get('mdm.item_category', c.parent_id) : null; }
  return '';
}
/** The category value of a field, walking up to the parents. */
function dtCategoryField_(catId, field) {
  var seen = {}, c = catId ? Store.get('mdm.item_category', catId) : null;
  while (c && !seen[c.id]) { if (c[field] !== '' && c[field] != null && c[field] !== false) return c[field]; seen[c.id] = true; c = c.parent_id ? Store.get('mdm.item_category', c.parent_id) : null; }
  return '';
}

function apiCategories_(p, user) {
  var cats = Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }), names = {};
  cats.forEach(function (c) { names[c.id] = c.name; });
  var count = {}; Store.find('mdm.item', function (i) { return i.company_id === user.companyId && !i.deleted_at; }).forEach(function (i) { count[i.item_category_id] = (count[i.item_category_id] || 0) + 1; });
  return { classes: PURCHASE_CLASSES_, canEdit: user.can('mdm.item_category.edit') || user.can('mdm.item_category.create'),
    ledgers: Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && !l.deleted_at && ['general'].indexOf(l.ledger_type) >= 0; }).map(function (l) { return { id: l.id, name: l.code + ' ' + l.name }; }),
    categories: cats.map(function (c) {
      return { id: c.id, version: c.version, name: c.name, parent_id: c.parent_id || '', parent: names[c.parent_id] || '', purchase_class: c.purchase_class || '', classNow: dtPurchaseClass_(c.id),
        default_ledger_id: c.default_ledger_id || '', itc_blocked: dtBool_(c.itc_blocked), status: c.status || 'active', items: count[c.id] || 0 };
    }).sort(function (a, b) { return PURCHASE_CLASSES_.indexOf(a.classNow) - PURCHASE_CLASSES_.indexOf(b.classNow) || (a.parent_id ? 1 : 0) - (b.parent_id ? 1 : 0) || a.name.localeCompare(b.name); }) };
}

function apiCategorySave_(p, user) {
  var old = p.id ? Store.get('mdm.item_category', p.id) : null, errs = [];
  if (p.id && !old) throw new DtError('not_found', 'Not found');
  var name = String(p.name || '').trim();
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId && String(c.name).toLowerCase() === name.toLowerCase() && (!old || c.id !== old.id); }).length) errs.push({ field: 'name', message: 'There is already a category of that name' });
  var parent = p.parent_id ? Store.get('mdm.item_category', p.parent_id) : null;
  if (p.parent_id && !parent) errs.push({ field: 'parent_id', message: 'Not found' });
  if (old && parent) { var c = parent, seen = {}; while (c && !seen[c.id]) { if (c.id === old.id) { errs.push({ field: 'parent_id', message: 'A category cannot sit under itself' }); break; } seen[c.id] = true; c = c.parent_id ? Store.get('mdm.item_category', c.parent_id) : null; } }
  if (!parent && PURCHASE_CLASSES_.indexOf(p.purchase_class) < 0) errs.push({ field: 'purchase_class', message: 'A top-level category needs its purchase class' });
  if (p.purchase_class && PURCHASE_CLASSES_.indexOf(p.purchase_class) < 0) errs.push({ field: 'purchase_class', message: 'Pick one of the five classes' });
  if (p.default_ledger_id && !Store.get('mdm.ledger', p.default_ledger_id)) errs.push({ field: 'default_ledger_id', message: 'Not found' });
  if (old && p.status === 'inactive' && Store.find('mdm.item', function (i) { return i.item_category_id === old.id && i.status === 'active' && !i.deleted_at; }).length) errs.push({ field: 'status', message: 'Move its active items to another category first' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: name, parent_id: parent ? parent.id : '', purchase_class: p.purchase_class || '', default_ledger_id: p.default_ledger_id || '', itc_blocked: !!p.itc_blocked, status: p.status === 'inactive' ? 'inactive' : 'active' };
  if (p.default_tax_code_id !== undefined) row.default_tax_code_id = p.default_tax_code_id || '';
  if (p.sampling_rate_pct !== undefined) row.sampling_rate_pct = p.sampling_rate_pct === '' ? '' : dtNum_(p.sampling_rate_pct);
  Tx.run('category_save', user, function (tx) {
    var id = old ? old.id : null;
    if (old) tx.update('mdm.item_category', old.id, row, p.version); else id = tx.insert('mdm.item_category', row).id;
    tx.log('mdm.item_category', id, old ? 'update' : 'insert', name + (row.purchase_class ? ' · ' + row.purchase_class : ''));
  });
  return apiCategories_({}, user);
}

// ---------------------------------------------------------------- home screen
/** Each person can keep the company's choice, or group or flatten their own home screen. */
function apiHomeLayout_(p, user) {
  var v = ['company', 'grouped', 'flat'].indexOf(p.layout) >= 0 ? p.layout : 'company';
  Tx.run('home_layout', user, function (tx) { tx.update('mdm.user', user.id, { home_layout: v }); });
  return { layout: v };
}
