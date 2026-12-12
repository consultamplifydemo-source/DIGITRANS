/**
 * Drop 9.3: storage conditions (module X1), from the CKS Ingredients WMS (design work/drop9/drop93-design.md).
 *
 *  - Storage conditions on the item (mdm.item store_temp_min_c … storage_note); setting storage.params lists the parameters the
 *    company uses; a new item takes blank conditions from its category's storage_defaults (nearest category up with any).
 *  - Attributes set per category (mdm.attribute_def, values in mdm.item_attribute), inherited by the categories below;
 *    ready-made sets ATTR_SETS_ (food ingredients, medicines, chemicals, hardware) added with one press.
 *  - The storage check (dtStorageProblems_): temperature and humidity range of the place (own or the nearest place it is in)
 *    inside the item's; the kind of place; hazardous goods only in a flammable / hazardous place; odour and "keep away from"
 *    against the other goods in the same area (nearest place up that is not a bin or a rack). Run on put-away, moving stock
 *    and goods found (dtStorageGate_); storage.check = off | advise | block (mdm.location.storage_override places anyway).
 *    Placements made despite a problem are kept in purchase.storage_exception. `storage.check` lists today's problems.
 *  - Environment log (purchase.environment_reading): readings typed or from a logger CSV; out of range against the place's
 *    range; notices; with storage.hold_on_breach = yes the batches whose own range (or the place's) was breached go on hold.
 */
var STORAGE_ACTIONS = {
  'storage.check': { any: ['purchase.stock_balance.view', 'mdm.location.view'], fn: function (p, u) { return apiStorageCheck_(p, u); } },
  'attributes.list': { p: 'mdm.item_category.view', fn: function (p, u) { return apiAttrList_(p, u); } },
  'attributes.save': { any: ['mdm.item_category.edit', 'mdm.item_category.create'], fn: function (p, u) { return apiAttrSave_(p, u); } },
  'env.list': { any: ['purchase.environment_reading.view', 'purchase.environment_reading.create'], fn: function (p, u) { return apiEnvList_(p, u); } },
  'env.save': { p: 'purchase.environment_reading.create', fn: function (p, u) { return apiEnvSave_(p, u); } },
  'env.import': { p: 'purchase.environment_reading.create', fn: function (p, u) { return apiEnvImport_(p, u); } }
};
var STORAGE_PARAMS_ = ['temperature', 'humidity', 'class', 'hazard', 'odour', 'allergens', 'keep_away', 'light', 'cold_chain', 'pests', 'stacking'];
var STORAGE_ALLERGENS_ = ['gluten', 'crustacean', 'mollusc', 'egg', 'fish', 'peanut', 'tree_nut', 'soy', 'milk', 'sesame', 'mustard', 'celery', 'lupin', 'sulphite'];
var STORAGE_HAZARDS_ = ['flammable', 'corrosive', 'toxic', 'oxidiser', 'compressed_gas', 'explosive'];
/** field: [parameter, kind, min, max] */
var STORAGE_FIELDS_ = {
  store_temp_min_c: ['temperature', 'num', -80, 80], store_temp_max_c: ['temperature', 'num', -80, 80],
  store_rh_min_pct: ['humidity', 'num', 0, 100], store_rh_max_pct: ['humidity', 'num', 0, 100],
  storage_class_needed: ['class', 'choice'], hazard_class: ['hazard', 'choice'], odour: ['odour', 'choice'],
  allergens: ['allergens', 'list'], keep_away_from: ['keep_away', 'list'],
  light_sensitive: ['light', 'bool'], cold_chain: ['cold_chain', 'bool'], pest_sensitive: ['pests', 'bool'],
  stack_limit: ['stacking', 'int', 1, 100], storage_note: ['', 'text']
};
/** Ready-made attribute sets: [code, label, kind, choices, unit]. */
var ATTR_SETS_ = {
  food: [['ins_no', 'INS / E number', 'text'], ['cas_no', 'CAS number', 'text'], ['fssai_category', 'FSSAI food category', 'text'], ['fssai_approval', 'FSSAI approval or licence number', 'text'],
    ['codex_ref', 'Codex reference', 'text'], ['adi', 'Acceptable daily intake (ADI)', 'number', '', 'mg/kg body weight'], ['mpl', 'Maximum permitted level', 'number', '', 'mg/kg'],
    ['halal', 'Halal', 'yes_no'], ['kosher', 'Kosher', 'yes_no'], ['vegan', 'Vegan', 'yes_no'], ['organic', 'Organic', 'yes_no'], ['msds_ref', 'MSDS reference', 'text']],
  pharma: [['drug_schedule', 'Drug schedule', 'choice', 'None,G,H,H1,X'], ['drug_licence', 'Drug licence number', 'text'], ['msds_ref', 'MSDS reference', 'text']],
  chem: [['cas_no', 'CAS number', 'text'], ['un_no', 'UN number', 'text'], ['purity_pct', 'Purity', 'number', '', '%'], ['msds_ref', 'MSDS reference', 'text']],
  hardware: [['grade', 'Grade', 'text'], ['standard', 'Standard (IS / ISO)', 'text'], ['finish', 'Finish', 'text']]
};
var ATTR_KINDS_ = ['text', 'number', 'yes_no', 'choice', 'date'];

function dtSplitList_(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(String); }
function dtWords_(code) { return String(code || '').replace(/_/g, ' '); }
function dtBlank_(v) { return v === '' || v == null; }
/** The storage parameters the company uses: {temperature: true, …} */
function dtStorageOn_(user) {
  var on = {}; dtSplitList_(dtSetting_(user, 'storage.params', STORAGE_PARAMS_.join(','))).forEach(function (x) { if (STORAGE_PARAMS_.indexOf(x) >= 0) on[x] = true; });
  return on;
}
/** Tags another item can be kept away from: hazard classes, odour, allergens, each allergen. */
function dtStorageTagList_() { return STORAGE_HAZARDS_.concat(['odour', 'allergens']).concat(STORAGE_ALLERGENS_); }
function dtItemTags_(it, on) {
  var t = {};
  if (it.hazard_class && it.hazard_class !== 'none') t[it.hazard_class] = true;
  if (it.odour === 'emits' || it.odour === 'both') t.odour = true;
  var al = (!on || on.allergens) ? dtSplitList_(it.allergens) : [];
  if (al.length) { t.allergens = true; al.forEach(function (a) { t[a] = true; }); }
  return t;
}
function dtTagWords_(t) { return t === 'odour' ? 'goods that give off odour' : t === 'allergens' ? 'goods with allergens' : dtWords_(t); }

// ---------------------------------------------------------------- item conditions
/** The storage conditions of an item as the page shows them. */
function dtStorageOut_(i) {
  var o = {};
  Object.keys(STORAGE_FIELDS_).forEach(function (k) { var f = STORAGE_FIELDS_[k][1]; o[k] = f === 'bool' ? dtBool_(i[k]) : dtBlank_(i[k]) ? '' : f === 'num' || f === 'int' ? dtNum_(i[k]) : String(i[k]); });
  return o;
}
/** A category's storage defaults (nearest category up with any): {field: value}. */
function dtCatStorage_(catId) {
  var seen = {}, c = catId ? Store.get('mdm.item_category', catId) : null;
  while (c && !seen[c.id]) {
    var d = dtJson_(c.storage_defaults); if (d && Object.keys(d).length) return d;
    seen[c.id] = true; c = c.parent_id ? Store.get('mdm.item_category', c.parent_id) : null;
  }
  return {};
}
function dtJson_(s) { if (!s) return null; if (typeof s === 'object') return s; try { return JSON.parse(s); } catch (e) { return null; } }
/**
 * Storage fields from a save: {field: value} to write. Fields not sent stay as they are; on a new item (before null) blank fields
 * take the category's defaults. dflt: the category defaults (or null for a category's own defaults). Throws on a bad value.
 */
function dtStorageIn_(p, before, dflt) {
  var ch = {}, errs = [], tags = dtStorageTagList_();
  var hz = dtChoices_('mdm.item', 'hazard_class'), cl = dtChoices_('mdm.item', 'storage_class_needed'), od = dtChoices_('mdm.item', 'odour');
  Object.keys(STORAGE_FIELDS_).forEach(function (k) {
    var f = STORAGE_FIELDS_[k], v = p[k];
    if (v === undefined) { if (!before) ch[k] = dflt && dflt[k] !== undefined ? dflt[k] : f[1] === 'bool' ? false : ''; return; }
    if (f[1] === 'bool') { v = !!v; if (!before && !v && dflt && dflt[k]) v = true; ch[k] = v; return; }
    if (dtBlank_(v) || (typeof v === 'string' && !v.trim())) { ch[k] = !before && dflt && dflt[k] !== undefined ? dflt[k] : ''; return; }
    if (f[1] === 'num' || f[1] === 'int') {
      var x = Number(v); if (f[1] === 'int') x = Math.round(x);
      if (isNaN(x) || x < f[2] || x > f[3]) { errs.push({ field: k, message: 'Between ' + f[2] + ' and ' + f[3] }); return; }
      ch[k] = x; return;
    }
    if (f[1] === 'choice') {
      var list = k === 'hazard_class' ? hz : k === 'odour' ? od : cl;
      if (list.indexOf(String(v)) < 0) { errs.push({ field: k, message: 'msg.required' }); return; }
      ch[k] = String(v); return;
    }
    if (f[1] === 'list') {
      var arr = (Array.isArray(v) ? v : dtSplitList_(v)).map(String), ok = k === 'allergens' ? STORAGE_ALLERGENS_ : tags;
      var bad = arr.filter(function (a) { return ok.indexOf(a) < 0; });
      if (bad.length) { errs.push({ field: k, message: 'Not known: ' + bad.join(', ') }); return; }
      ch[k] = arr.filter(function (a, i) { return arr.indexOf(a) === i; }).join(','); return;
    }
    ch[k] = String(v).trim();
  });
  var get = function (k) { return ch[k] !== undefined ? ch[k] : before ? before[k] : ''; };
  if (!dtBlank_(get('store_temp_min_c')) && !dtBlank_(get('store_temp_max_c')) && Number(get('store_temp_min_c')) > Number(get('store_temp_max_c'))) errs.push({ field: 'store_temp_max_c', message: 'The highest temperature is below the lowest' });
  if (!dtBlank_(get('store_rh_min_pct')) && !dtBlank_(get('store_rh_max_pct')) && Number(get('store_rh_min_pct')) > Number(get('store_rh_max_pct'))) errs.push({ field: 'store_rh_max_pct', message: 'The highest humidity is below the lowest' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  return ch;
}
/** A category's own defaults from a save: only the fields given a value are kept. */
function dtCatStorageIn_(obj) {
  if (!obj || typeof obj !== 'object') return '';
  var ch = dtStorageIn_(obj, {}, null), out = {};
  Object.keys(ch).forEach(function (k) { if (!dtBlank_(ch[k]) && ch[k] !== false) out[k] = ch[k]; });
  return Object.keys(out).length ? JSON.stringify(out) : '';
}
/** What the item form needs: the parameters on, the allergen and tag lists, the choices. */
function dtStorageLookups_(user) {
  return { on: dtStorageOn_(user), allergens: STORAGE_ALLERGENS_, tags: dtStorageTagList_(), classes: dtChoices_('mdm.item', 'storage_class_needed'),
    hazards: dtChoices_('mdm.item', 'hazard_class'), odours: dtChoices_('mdm.item', 'odour') };
}

// ---------------------------------------------------------------- the check
function dtLocUp_(loc) { var out = [], seen = {}; while (loc && !seen[loc.id]) { out.push(loc); seen[loc.id] = true; loc = loc.parent_id ? Store.get('mdm.location', loc.parent_id) : null; } return out; }
/** The range a place is kept in: its own, else the nearest place it is in with one. kind: temp | rh. */
function dtLocRange_(loc, kind) {
  var a = kind === 'temp' ? 'temp_min_c' : 'rh_min_pct', b = kind === 'temp' ? 'temp_max_c' : 'rh_max_pct';
  var up = dtLocUp_(loc);
  for (var i = 0; i < up.length; i++) if (!dtBlank_(up[i][a]) || !dtBlank_(up[i][b])) return { min: dtBlank_(up[i][a]) ? null : dtNum_(up[i][a]), max: dtBlank_(up[i][b]) ? null : dtNum_(up[i][b]), at: up[i] };
  return null;
}
function dtLocClass_(loc) { var up = dtLocUp_(loc); for (var i = 0; i < up.length; i++) if (up[i].storage_class) return up[i].storage_class; return ''; }
/** The area goods share: the nearest place up (itself included) that is not a bin or a rack. */
function dtLocArea_(loc) { var up = dtLocUp_(loc); for (var i = 0; i < up.length; i++) if (['bin', 'rack'].indexOf(up[i].location_type) < 0) return up[i]; return up[up.length - 1] || loc; }
function dtStRange_(min, max, unit) { return min != null && max != null ? min + ' to ' + max + ' ' + unit : min != null ? 'at least ' + min + ' ' + unit : 'at most ' + max + ' ' + unit; }
function dtBalByLoc_() {
  var m = {}; Store.find('purchase.stock_balance', function (b) { return dtNum_(b.on_hand) > 1e-9; }).forEach(function (b) { (m[b.location_id] = m[b.location_id] || {})[b.item_id] = true; });
  return m;
}
/**
 * What is wrong with keeping item `it` in place `loc`: a list of sentences (empty = fine).
 * o: {on, items, bal (dtBalByLoc_), also: [{it, loc}] other goods being placed in the same save}
 */
function dtStorageProblems_(user, it, loc, o) {
  o = o || {};
  var on = o.on || dtStorageOn_(user), out = [], name = it.name, place = loc.name;
  [['temperature', 'temp', 'store_temp_min_c', 'store_temp_max_c', '°C', 'temperature'], ['humidity', 'rh', 'store_rh_min_pct', 'store_rh_max_pct', '% humidity', 'humidity']].forEach(function (x) {
    if (!on[x[0]]) return;
    var a = dtBlank_(it[x[2]]) ? null : dtNum_(it[x[2]]), b = dtBlank_(it[x[3]]) ? null : dtNum_(it[x[3]]);
    if (a == null && b == null) return;
    var r = dtLocRange_(loc, x[1]), need = dtStRange_(a, b, x[4]);
    if (!r) { out.push(name + ' needs ' + need + '; ' + place + ' keeps no set ' + x[5]); return; }
    if ((a != null && (r.min == null || r.min < a)) || (b != null && (r.max == null || r.max > b))) out.push(name + ' needs ' + need + '; ' + place + ' is kept at ' + dtStRange_(r.min, r.max, x[4]));
  });
  var cls = dtLocClass_(loc), exempt = ['quarantine_hold', 'rejection'].indexOf(cls) >= 0 || loc.location_type === 'quarantine';
  if (on['class'] && it.storage_class_needed && it.storage_class_needed !== 'general' && !exempt && cls !== it.storage_class_needed)
    out.push(name + ' needs a ' + dtWords_(it.storage_class_needed) + ' place; ' + place + ' is ' + (cls ? dtWords_(cls) : 'not marked for any kind of goods'));
  if (on.hazard && it.hazard_class && it.hazard_class !== 'none' && !exempt && !(cls === 'hazardous' || (it.hazard_class === 'flammable' && cls === 'flammable')))
    out.push(name + ' is ' + dtWords_(it.hazard_class) + ': it goes only into a ' + (it.hazard_class === 'flammable' ? 'flammable or hazardous' : 'hazardous') + ' goods place');
  if (on.odour || on.keep_away) {
    var area = dtLocArea_(loc), tree = Stock.tree(area.id), items = o.items || dtItemsById_(), bal = o.bal || dtBalByLoc_(), near = {};
    tree.forEach(function (id) { Object.keys(bal[id] || {}).forEach(function (k) { near[k] = true; }); });
    (o.also || []).forEach(function (y) { if (y.it.id !== it.id && tree.indexOf(y.loc.id) >= 0) near[y.it.id] = true; });
    delete near[it.id];
    var mine = dtItemTags_(it, on), keep = dtSplitList_(it.keep_away_from);
    var gives = function (x) { return x.odour === 'emits' || x.odour === 'both'; }, takes = function (x) { return x.odour === 'absorbs' || x.odour === 'both'; };
    Object.keys(near).forEach(function (k) {
      var y = items[k] || Store.get('mdm.item', k); if (!y) return;
      if (on.odour) {
        if (gives(it) && takes(y)) out.push(name + ' gives off odour and ' + y.name + ' in ' + area.name + ' takes it up');
        else if (takes(it) && gives(y)) out.push(name + ' takes up odour and ' + y.name + ' in ' + area.name + ' gives it off');
      }
      if (on.keep_away) {
        var theirs = dtItemTags_(y, on), hit = keep.filter(function (t) { return theirs[t]; });
        if (hit.length) out.push(name + ' is kept away from ' + hit.map(dtTagWords_).join(', ') + ': ' + y.name + ' is in ' + area.name);
        var back = dtSplitList_(y.keep_away_from).filter(function (t) { return mine[t]; });
        if (back.length) out.push(y.name + ' in ' + area.name + ' is kept away from ' + back.map(dtTagWords_).join(', ') + ': ' + name + ' is');
      }
    });
  }
  return out.filter(function (s, i) { return out.indexOf(s) === i; });
}
/**
 * The storage check on goods being placed. places: [{it, loc, qty, lotId}]. p: the save's payload (storage_ok, storage_reason).
 * Returns {ok: true, rows, mode, reason} to go ahead (rows: placements to record), or {ok: false, ask} for the page to ask.
 */
function dtStorageGate_(user, places, p) {
  if (user.modules && user.modules.X1 === false) return { ok: true, rows: [] };
  var mode = dtSetting_(user, 'storage.check', 'advise'), cmode = dtSetting_(user, 'capacity.check', 'advise');   // Drop 9.5: the capacity check asks in the same pop-up
  if (mode === 'off' && cmode === 'off') return { ok: true, rows: [] };
  var on = mode !== 'off' ? dtStorageOn_(user) : null, items = dtItemsById_(), bal = dtBalByLoc_(), rows = [], block = false;
  var cap = cmode !== 'off' ? dtCapacityProblems_(user, places) : places.map(function () { return []; });
  places.forEach(function (x, i) {
    var pr = mode !== 'off' ? dtStorageProblems_(user, x.it, x.loc, { on: on, items: items, bal: bal, also: places.filter(function (y, j) { return j !== i; }) }) : [];
    if ((pr.length && mode === 'block') || (cap[i].length && cmode === 'block')) block = true;
    var all = pr.concat(cap[i]);
    if (all.length) rows.push({ x: x, problems: all });
  });
  if (!rows.length) return { ok: true, rows: [] };
  var all = []; rows.forEach(function (r) { r.problems.forEach(function (s) { if (all.indexOf(s) < 0) all.push(s); }); });
  var m = block ? 'block' : 'advise', can = !block || user.can('mdm.location.storage_override'), reason = String(p.storage_reason || '').trim();
  if (!p.storage_ok) return { ok: false, ask: { problems: all, mode: m, canPlace: can, needReason: block } };
  if (!can) throw new DtError('storage_blocked', 'The storage check refuses this: ' + all.join('; '));
  if (block && !reason) throw new DtError('invalid', 'invalid', [{ field: 'storage_reason', message: 'Say why the goods go there' }]);
  return { ok: true, rows: rows, mode: m, reason: reason };
}
/**
 * Drop 9.5: what places would hold beyond their capacity after these placements. places: [{it, loc, qty, from?}] (from: where the
 * goods leave; a place that already holds them, say the store above a bin, fills no more). Every place up from each target with a
 * capacity counts the goods in it and in the places inside it, in its capacity unit (goods with no conversion to it are not
 * counted). Returns one list of sentences per placement.
 */
function dtCapacityProblems_(user, places) {
  var out = places.map(function () { return []; }), caps = {}, items = dtItemsById_(), convs = dtConvs_(), bal = null;
  places.forEach(function (x, i) { dtLocUp_(x.loc).forEach(function (c) { if (dtNum_(c.capacity) > 0) (caps[c.id] = caps[c.id] || { c: c, idx: [] }).idx.push(i); }); });
  Object.keys(caps).forEach(function (id) {
    var c = caps[id].c, set = {}, fill = 0, add = 0, capQ = dtNum_(c.capacity);
    Stock.tree(id).forEach(function (t) { set[t] = true; });
    caps[id].idx.forEach(function (i) { var x = places[i], f = x.from && (x.from.id || x.from); if (f && set[f]) return; add += dtInCapUnit_(x.it, dtNum_(x.qty), c.capacity_uom, convs) || 0; });
    if (!(add > 0)) return;
    bal = bal || Store.find('purchase.stock_balance', function (b) { return dtNum_(b.on_hand) > 1e-9; });
    bal.forEach(function (b) { if (set[b.location_id]) fill += dtInCapUnit_(items[b.item_id] || {}, dtNum_(b.on_hand), c.capacity_uom, convs) || 0; });
    if (fill + add <= capQ + 1e-9) return;
    var u = c.capacity_uom ? ' ' + c.capacity_uom : '';
    var s = c.name + ' holds at most ' + capQ + u + ': it has ' + Ledger.r2(fill) + u + ' and ' + Ledger.r2(add) + u + ' more would make ' + Ledger.r2(fill + add) + u;
    caps[id].idx.forEach(function (i) { out[i].push(s); });
  });
  return out;
}
/** Keep the placements made despite the check, log them and tell the store manager. */
function dtStorageRecord_(tx, user, gate, srcTable, srcId, docNo) {
  if (!gate || !gate.rows || !gate.rows.length) return;
  gate.rows.forEach(function (r) {
    var e = tx.insert('purchase.storage_exception', { item_id: r.x.it.id, location_id: r.x.loc.id, lot_id: r.x.lotId || '', qty: r.x.qty || '', problems: r.problems.join('\n'), check_mode: gate.mode,
      reason: gate.reason || '', source_table: srcTable || '', source_id: srcId || '', branch_id: r.x.loc.branch_id || user.branchId });
    tx.log('purchase.storage_exception', e.id, 'storage', r.x.it.name + ' placed in ' + dtLocPath_(r.x.loc.id) + ' despite: ' + r.problems.join('; ') + (gate.reason ? ' (' + gate.reason + ')' : ''));
  });
  var msg = (docNo ? docNo + ': ' : '') + gate.rows.map(function (r) { return r.x.it.name + ' in ' + r.x.loc.name; }).join(', ') + ' placed despite the storage or capacity check: ' + gate.rows[0].problems[0] + (gate.reason ? ' (' + gate.reason + ')' : '');
  dtUsersInRole_('STORE_MGR').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, msg, 'storageCheck'); });
}

/** Every item held in every usable place, checked today. */
function apiStorageCheck_(p, user) {
  dtX1_(user);
  var on = dtStorageOn_(user), items = dtItemsById_(), bal = dtBalByLoc_(), rows = [], names = dtNames_();
  var places = Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtLocActive_(l) && Stock.holds(l) && LOC_KINDS_.indexOf(l.location_type) >= 0; });
  places.forEach(function (l) {
    // goods waiting to be put away (in a place with usable places inside it) are on the Put away list, not here
    if (Stock._inside(l.id).some(function (id) { var x = Store.get('mdm.location', id); return x && dtLocActive_(x) && Stock.usable(x); })) return;
    Object.keys(bal[l.id] || {}).forEach(function (k) {
      var it = items[k]; if (!it) return;
      var pr = dtStorageProblems_(user, it, l, { on: on, items: items, bal: bal });
      if (!pr.length) return;
      var qty = Store.find('purchase.stock_balance', function (b) { return b.item_id === k && b.location_id === l.id; }).reduce(function (s, b) { return s + dtNum_(b.on_hand); }, 0);
      rows.push({ itemId: k, item: it.name, code: it.code || '', placeId: l.id, place: dtLocPath_(l.id), qty: Ledger.r2(qty), uom: it.base_uom || '', problems: pr });
    });
  });
  rows.sort(function (a, b) { return a.place.localeCompare(b.place) || a.item.localeCompare(b.item); });
  var ex = Store.find('purchase.storage_exception', function (e) { return e.company_id === user.companyId; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }).slice(0, 40)
    .map(function (e) { return { item: (items[e.item_id] || {}).name || '', place: dtLocPath_(e.location_id), problems: String(e.problems || '').split('\n'), mode: e.check_mode, reason: e.reason || '', by: names[e.created_by] || '', at: e.created_at }; });
  return { rows: rows, exceptions: ex, mode: dtSetting_(user, 'storage.check', 'advise') };
}

// ---------------------------------------------------------------- attributes per category
function dtCatChain_(catId) { var out = [], seen = {}, c = catId ? Store.get('mdm.item_category', catId) : null; while (c && !seen[c.id]) { out.push(c); seen[c.id] = true; c = c.parent_id ? Store.get('mdm.item_category', c.parent_id) : null; } return out; }
function dtAttrRow_(d, cat) {
  return { id: d.id, version: d.version, code: d.code, label: d.label, kind: d.kind, choices: dtSplitList_(d.choices), unit: d.unit || '', required: dtBool_(d.required), sort: dtNum_(d.sort_order),
    status: d.status || 'active', categoryId: d.item_category_id, from: cat ? cat.name : '' };
}
/** The attributes an item of a category carries: the category's own and those of the categories above it (top first). */
function dtAttrDefs_(catId) {
  var chain = dtCatChain_(catId).reverse(), out = [], codes = {};
  chain.forEach(function (c) {
    Store.find('mdm.attribute_def', function (d) { return d.item_category_id === c.id && d.status !== 'inactive'; }).sort(function (a, b) { return dtNum_(a.sort_order) - dtNum_(b.sort_order); })
      .forEach(function (d) { if (codes[d.code]) return; codes[d.code] = true; out.push(dtAttrRow_(d, c)); });
  });
  return out;
}
/** {categoryId: [defs]} for every category, for the item form. */
function dtAttrDefsAll_(user) {
  var m = {}; Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }).forEach(function (c) { var d = dtAttrDefs_(c.id); if (d.length) m[c.id] = d; });
  return m;
}
function dtItemAttrs_(itemId) { var m = {}; Store.find('mdm.item_attribute', function (a) { return a.item_id === itemId; }).forEach(function (a) { m[a.attribute_def_id] = a.value; }); return m; }
/** Check attribute values from an item save against the category's attributes: [{def, value}] or throws. */
function dtAttrsIn_(vals, catId) {
  var defs = dtAttrDefs_(catId), errs = [], out = [];
  defs.forEach(function (d) {
    var v = vals[d.id]; v = v === undefined || v === null ? '' : String(v).trim();
    if (!v) { if (d.required) errs.push({ field: 'attr_' + d.id, message: d.label + ': required' }); out.push({ def: d, value: '' }); return; }
    if (d.kind === 'number' && isNaN(Number(v))) errs.push({ field: 'attr_' + d.id, message: d.label + ': enter a number' });
    if (d.kind === 'yes_no' && ['yes', 'no'].indexOf(v) < 0) errs.push({ field: 'attr_' + d.id, message: d.label + ': yes or no' });
    if (d.kind === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) errs.push({ field: 'attr_' + d.id, message: d.label + ': enter a date' });
    if (d.kind === 'choice' && d.choices.indexOf(v) < 0) errs.push({ field: 'attr_' + d.id, message: d.label + ': pick one of ' + d.choices.join(', ') });
    out.push({ def: d, value: v });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  return out;
}
function dtAttrsWrite_(tx, itemId, list) {
  var old = {}; Store.find('mdm.item_attribute', function (a) { return a.item_id === itemId; }).forEach(function (a) { old[a.attribute_def_id] = a; });
  list.forEach(function (x) {
    var o = old[x.def.id];
    if (!o && x.value) tx.insert('mdm.item_attribute', { item_id: itemId, attribute_def_id: x.def.id, value: x.value });
    else if (o && !x.value) tx.update('mdm.item_attribute', o.id, { deleted_at: new Date() });
    else if (o && String(o.value) !== x.value) tx.update('mdm.item_attribute', o.id, { value: x.value });
  });
}
function apiAttrList_(p, user) {
  var cat = Store.get('mdm.item_category', p.category_id); if (!cat) throw new DtError('not_found', 'Not found');
  var own = Store.find('mdm.attribute_def', function (d) { return d.item_category_id === cat.id; }).sort(function (a, b) { return dtNum_(a.sort_order) - dtNum_(b.sort_order); }).map(function (d) { return dtAttrRow_(d, cat); });
  var above = dtAttrDefs_(cat.parent_id);
  var used = {}; Store.find('mdm.item_attribute', function (a) { return own.some(function (d) { return d.id === a.attribute_def_id; }); }).forEach(function (a) { used[a.attribute_def_id] = (used[a.attribute_def_id] || 0) + 1; });
  own.forEach(function (d) { d.used = used[d.id] || 0; });
  return { categoryId: cat.id, category: cat.name, own: own, inherited: above, kinds: ATTR_KINDS_, sets: Object.keys(ATTR_SETS_),
    storage: dtJson_(cat.storage_defaults) || {}, storageAbove: dtCatStorage_(cat.parent_id), lookups: dtStorageLookups_(user), canEdit: user.can('mdm.item_category.edit') };
}
/** p: {category_id, defs: [{id?, label, kind, choices, unit, required, status}], add_set?, storage_defaults?} */
function apiAttrSave_(p, user) {
  var cat = Store.get('mdm.item_category', p.category_id); if (!cat) throw new DtError('not_found', 'Not found');
  if (!user.can('mdm.item_category.edit')) throw new DtError('no_access', 'msg.no_access');
  var old = Store.find('mdm.attribute_def', function (d) { return d.item_category_id === cat.id; }), byId = {}, errs = [];
  old.forEach(function (d) { byId[d.id] = d; });
  var codes = {}; old.forEach(function (d) { codes[d.code] = d.id; });
  var slug = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'detail'; };
  var defs = dtList_(p.defs, 'defs').map(function (x, i) {
    var label = String(x.label || '').trim(), kind = ATTR_KINDS_.indexOf(x.kind) >= 0 ? x.kind : '', choices = dtSplitList_(x.choices).join(',');
    if (x.id && !byId[x.id]) { errs.push({ field: 'def' + i, message: 'Not a detail of this category' }); return null; }
    if (!label) { errs.push({ field: 'def' + i, message: 'Give the detail a name' }); return null; }
    if (!kind) { errs.push({ field: 'def' + i, message: label + ': pick the kind' }); return null; }
    if (kind === 'choice' && dtSplitList_(choices).length < 2) { errs.push({ field: 'def' + i, message: label + ': list at least two choices' }); return null; }
    return { id: x.id || '', label: label, kind: kind, choices: kind === 'choice' ? choices : '', unit: String(x.unit || '').trim(), required: !!x.required, sort_order: i + 1, status: x.status === 'inactive' ? 'inactive' : 'active' };
  }).filter(Boolean);
  var labels = {}; defs.forEach(function (d, i) { var k = d.label.toLowerCase(); if (labels[k] && d.status === 'active') errs.push({ field: 'def' + i, message: d.label + ' is listed twice' }); if (d.status === 'active') labels[k] = true; });
  if (p.add_set && !ATTR_SETS_[p.add_set]) errs.push({ field: 'add_set', message: 'Not a ready-made set' });
  var stor; if (p.storage_defaults !== undefined) { try { stor = dtCatStorageIn_(p.storage_defaults); } catch (e) { (e.errors || []).forEach(function (x) { errs.push(x); }); } }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var n = 0;
  Tx.run('attributes_save', user, function (tx) {
    var keep = {};
    defs.forEach(function (d) {
      if (d.id) { keep[d.id] = true; var o = byId[d.id], ch = {}; ['label', 'kind', 'choices', 'unit', 'required', 'sort_order', 'status'].forEach(function (k) { if (String(o[k]) !== String(d[k])) ch[k] = d[k]; }); if (Object.keys(ch).length) { tx.update('mdm.attribute_def', o.id, ch); n++; } return; }
      var code = slug(d.label), c0 = code, k = 2; while (codes[code]) code = c0 + '_' + (k++);
      codes[code] = true; var row = Object.assign({ item_category_id: cat.id, code: code }, d); delete row.id; tx.insert('mdm.attribute_def', row); n++;
    });
    if (p.defs) old.forEach(function (o) { if (!keep[o.id] && o.status !== 'inactive') { tx.update('mdm.attribute_def', o.id, { status: 'inactive' }); n++; } });
    if (p.add_set) {
      var at = defs.length || old.length;
      ATTR_SETS_[p.add_set].forEach(function (s) {
        if (codes[s[0]]) { var ex = old.filter(function (o) { return o.code === s[0] && o.status === 'inactive'; })[0]; if (ex) { tx.update('mdm.attribute_def', ex.id, { status: 'active' }); n++; } return; }
        codes[s[0]] = true; at++;
        tx.insert('mdm.attribute_def', { item_category_id: cat.id, code: s[0], label: s[1], kind: s[2], choices: s[3] || '', unit: s[4] || '', required: false, sort_order: at, status: 'active' }); n++;
      });
    }
    if (stor !== undefined && String(cat.storage_defaults || '') !== stor) { tx.update('mdm.item_category', cat.id, { storage_defaults: stor }); n++; }
    tx.log('mdm.item_category', cat.id, 'update', cat.name + ': details and storage' + (p.add_set ? ' (set ' + p.add_set + ' added)' : ''));
  });
  var out = apiAttrList_({ category_id: cat.id }, user); out.changed = n; return out;
}

// ---------------------------------------------------------------- environment log
function dtEnvPlaces_(user) {
  return Store.find('mdm.location', function (l) {
    return l.company_id === user.companyId && dtLocActive_(l) && (!dtBlank_(l.temp_min_c) || !dtBlank_(l.temp_max_c) || !dtBlank_(l.rh_min_pct) || !dtBlank_(l.rh_max_pct));
  });
}
function dtEnvTile_(user) { return dtEnvPlaces_(user).length > 0; }
/** What a reading breaks against a range pair: '' when fine. */
function dtEnvOut_(r, tr, hr) {
  var bits = [];
  if (r.temp != null && tr && ((tr.min != null && r.temp < tr.min) || (tr.max != null && r.temp > tr.max))) bits.push(r.temp + ' °C (kept at ' + dtStRange_(tr.min, tr.max, '°C') + ')');
  if (r.rh != null && hr && ((hr.min != null && r.rh < hr.min) || (hr.max != null && r.rh > hr.max))) bits.push(r.rh + ' % humidity (kept at ' + dtStRange_(hr.min, hr.max, '%') + ')');
  return bits.join(', ');
}
function dtEnvRow_(r, names) {
  return { id: r.id, at: r.read_at, temp: dtBlank_(r.temp_c) ? null : dtNum_(r.temp_c), rh: dtBlank_(r.rh_pct) ? null : dtNum_(r.rh_pct), out: dtBool_(r.out_of_range), problem: r.problem || '',
    held: dtNum_(r.batches_held), source: r.source, note: r.note || '', by: names[r.created_by] || '' };
}
function apiEnvList_(p, user) {
  dtX1_(user);
  var names = dtNames_(), all = Store.find('purchase.environment_reading', function (r) { return r.company_id === user.companyId; });
  var by = {}; all.forEach(function (r) { (by[r.location_id] = by[r.location_id] || []).push(r); });
  Object.keys(by).forEach(function (k) { by[k].sort(function (a, b) { return new Date(b.read_at) - new Date(a.read_at); }); });
  var week = new Date(Date.now() - 7 * 864e5);
  var places = dtEnvPlaces_(user).map(function (l) {
    var tr = dtLocRange_(l, 'temp'), hr = dtLocRange_(l, 'rh'), list = by[l.id] || [];
    return { id: l.id, name: dtLocPath_(l.id), temp: tr && tr.at.id === l.id ? { min: tr.min, max: tr.max } : null, rh: hr && hr.at.id === l.id ? { min: hr.min, max: hr.max } : null,
      last: list[0] ? dtEnvRow_(list[0], names) : null, outWeek: list.filter(function (r) { return dtBool_(r.out_of_range) && new Date(r.read_at) >= week; }).length };
  }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  var sel = p.locId && places.some(function (x) { return x.id === p.locId; }) ? p.locId : '';
  return { places: places, locId: sel, readings: sel ? (by[sel] || []).slice(0, 100).map(function (r) { return dtEnvRow_(r, names); }) : [],
    canCreate: user.can('purchase.environment_reading.create'), holdOnBreach: dtSetting_(user, 'storage.hold_on_breach', 'no') === 'yes' };
}
function dtEnvNum_(v, lo, hi, label, errs, field) {
  if (dtBlank_(v) || String(v).trim() === '') return null;
  var x = Number(v); if (isNaN(x) || x < lo || x > hi) { errs.push({ field: field, message: label + ': between ' + lo + ' and ' + hi }); return null; }
  return Math.round(x * 100) / 100;
}
/** Readings in: [{at: Date, temp, rh, note}] already checked. Writes them, then holds and tells. Returns {added, out, held}. */
function dtEnvWrite_(tx, user, loc, list, source) {
  var tr = dtLocRange_(loc, 'temp'), hr = dtLocRange_(loc, 'rh'), outs = [], added = 0;
  list.forEach(function (r) {
    var prob = dtEnvOut_(r, tr, hr);
    var row = tx.insert('purchase.environment_reading', { location_id: loc.id, read_at: r.at, temp_c: r.temp == null ? '' : r.temp, rh_pct: r.rh == null ? '' : r.rh, source: source,
      out_of_range: !!prob, problem: prob, batches_held: '', note: r.note || '', branch_id: loc.branch_id || user.branchId });
    added++;
    if (prob) outs.push({ r: r, row: row, prob: prob });
  });
  var held = 0, plain = [];
  if (!outs.length) return { added: added, out: 0, held: 0 };
  var when = function (d) { return Utilities.formatDate(new Date(d), 'Asia/Kolkata', 'dd-MM-yyyy HH:mm'); };
  if (dtSetting_(user, 'storage.hold_on_breach', 'no') === 'yes') {
    var tree = Stock.tree(loc.id), items = dtItemsById_(), seen = {}, plainSeen = {};
    Store.find('purchase.stock_balance', function (b) { return tree.indexOf(b.location_id) >= 0 && dtNum_(b.on_hand) > 1e-9; }).forEach(function (b) {
      var it = items[b.item_id]; if (!it) return;
      var at = Store.get('mdm.location', b.location_id) || loc;
      var itr = dtBlank_(it.store_temp_min_c) && dtBlank_(it.store_temp_max_c) ? dtLocRange_(at, 'temp') : { min: dtBlank_(it.store_temp_min_c) ? null : dtNum_(it.store_temp_min_c), max: dtBlank_(it.store_temp_max_c) ? null : dtNum_(it.store_temp_max_c) };
      var ihr = dtBlank_(it.store_rh_min_pct) && dtBlank_(it.store_rh_max_pct) ? dtLocRange_(at, 'rh') : { min: dtBlank_(it.store_rh_min_pct) ? null : dtNum_(it.store_rh_min_pct), max: dtBlank_(it.store_rh_max_pct) ? null : dtNum_(it.store_rh_max_pct) };
      var hit = outs.filter(function (o) { return dtEnvOut_(o.r, itr, ihr); })[0];
      if (!hit) return;
      if (!b.lot_id) { if (!plainSeen[it.id]) { plainSeen[it.id] = true; plain.push(it.name); } return; }
      if (seen[b.lot_id]) return; seen[b.lot_id] = true;
      var lot = Store.get('purchase.stock_lot', b.lot_id); if (!lot || (lot.status || 'available') !== 'available') return;
      var why = 'Storage breach: ' + dtEnvOut_(hit.r, itr, ihr) + ' in ' + loc.name + ' on ' + when(hit.r.at);
      tx.update('purchase.stock_lot', lot.id, { status: 'on_hold', status_reason: why, status_by: '', status_at: new Date() });
      tx.log('purchase.stock_lot', lot.id, 'hold', it.name + ' batch ' + lot.lot_no + ': ' + why);
      held++;
    });
    if (held) tx.update('purchase.environment_reading', outs[0].row.id, { batches_held: held });
  }
  var msg = loc.name + ': ' + outs.length + ' reading' + (outs.length > 1 ? 's' : '') + ' out of range, e.g. ' + outs[0].prob + ' on ' + when(outs[0].r.at) + '.' +
    (held ? ' ' + held + ' batch(es) put on hold: check and release them in Batches.' : '') + (plain.length ? ' Goods not kept by batch that may be affected: ' + plain.slice(0, 6).join(', ') + '.' : '');
  var people = {}; dtUsersInRole_('STORE_MGR').concat(dtUsersWith_(user, 'purchase.stock_lot.release')).forEach(function (u) { if (u.id !== user.id) people[u.id] = true; });
  Object.keys(people).forEach(function (k) { dtNotify_(tx, k, msg, 'envLog'); });
  tx.log('mdm.location', loc.id, 'storage', msg);
  return { added: added, out: outs.length, held: held };
}
function dtEnvLoc_(user, id) {
  var loc = Store.get('mdm.location', id);
  if (!loc || loc.company_id !== user.companyId || !dtLocActive_(loc)) throw new DtError('invalid', 'invalid', [{ field: 'location_id', message: 'Pick the place' }]);
  if (!dtLocRange_(loc, 'temp') && !dtLocRange_(loc, 'rh')) throw new DtError('invalid', 'invalid', [{ field: 'location_id', message: loc.name + ' has no temperature or humidity range: set one on Locations' }]);
  return loc;
}
/** p: {location_id, temp_c, rh_pct, read_at?, note} */
function apiEnvSave_(p, user) {
  dtX1_(user);
  var loc = dtEnvLoc_(user, p.location_id), errs = [];
  var temp = dtEnvNum_(p.temp_c, -80, 100, 'Temperature', errs, 'temp_c'), rh = dtEnvNum_(p.rh_pct, 0, 100, 'Humidity', errs, 'rh_pct');
  if (temp == null && rh == null && !errs.length) errs.push({ field: 'temp_c', message: 'Enter the temperature or the humidity' });
  var at = p.read_at ? new Date(p.read_at) : new Date();
  if (isNaN(at.getTime())) errs.push({ field: 'read_at', message: 'Enter when it was read' });
  else if (at.getTime() > Date.now() + 5 * 60000) errs.push({ field: 'read_at', message: 'That time has not come yet' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var res;
  Tx.run('environment_reading', user, function (tx) { res = dtEnvWrite_(tx, user, loc, [{ at: at, temp: temp, rh: rh, note: String(p.note || '').trim() }], 'manual'); });
  var out = apiEnvList_({ locId: loc.id }, user); out.result = res; return out;
}
/** p: {location_id, rows: [{at, temp, rh}]} from a logger's CSV, read in the browser. */
function apiEnvImport_(p, user) {
  dtX1_(user);
  var loc = dtEnvLoc_(user, p.location_id), rows = p.rows || [], errs = [];
  if (!rows.length) throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'The file has no readings' }]);
  if (rows.length > 2000) throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'At most 2,000 readings at a time: split the file' }]);
  var have = {}; Store.find('purchase.environment_reading', function (r) { return r.location_id === loc.id; }).forEach(function (r) { have[new Date(r.read_at).getTime()] = true; });
  var list = [], skipped = 0;
  rows.forEach(function (x, i) {
    var at = new Date(x.at), e0 = errs.length;
    if (isNaN(at.getTime())) { errs.push({ field: 'file', message: 'Row ' + (i + 1) + ': the time is not a date' }); return; }
    var temp = dtEnvNum_(x.temp, -80, 100, 'Row ' + (i + 1) + ' temperature', errs, 'file'), rh = dtEnvNum_(x.rh, 0, 100, 'Row ' + (i + 1) + ' humidity', errs, 'file');
    if (errs.length > e0) return;
    if (temp == null && rh == null) { skipped++; return; }
    if (have[at.getTime()]) { skipped++; return; }
    have[at.getTime()] = true; list.push({ at: at, temp: temp, rh: rh });
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs.slice(0, 10));
  var res = { added: 0, out: 0, held: 0 };
  if (list.length) Tx.run('environment_import', user, function (tx) { res = dtEnvWrite_(tx, user, loc, list.sort(function (a, b) { return a.at - b.at; }), 'logger_file'); });
  res.skipped = skipped;
  var out = apiEnvList_({ locId: loc.id }, user); out.result = res; return out;
}
