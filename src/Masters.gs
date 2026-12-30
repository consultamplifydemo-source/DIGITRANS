/**
 * DigiTrans — masters: parties (customers and vendors), items, opening stock, stock view.
 */
var MASTER_ACTIONS = {
  'parties.list': { p: 'mdm.party.view', fn: apiParties_ },
  'parties.get': { p: 'mdm.party.view', fn: apiPartyGet_ },
  'parties.check': { p: 'mdm.party.create', fn: apiPartyCheck_ },
  'parties.save': { p: 'mdm.party.view', fn: function (p, u) { p._askSame = true; return apiPartySave_(p, u); } },   // Drop 19.46: the screen is asked about a party with the same name        // finer checks inside: party, customer, vendor and finance rights
  'parties.verify': { p: 'mdm.party.verify', fn: apiPartyVerify_ },
  'kinds.list': { p: 'mdm.party.view', fn: function (p, u) { return apiKindsList_(p, u); } },   // Drop 23.5: kinds of business the client adds
  'kinds.save': { any: ['mdm.business_category.create', 'mdm.business_category.edit'], fn: function (p, u) { return apiKindSave_(p, u); } },
  'items.list': { p: 'mdm.item.view', fn: apiItems_ },
  'items.reprice': { any: ['mdm.price_list_item.create', 'mdm.price_list_item.edit'], fn: function (p, u) { return apiItemsReprice_(p, u); } },
  'items.get': { p: 'mdm.item.view', fn: apiItemGet_ },
  'items.save': { fn: function (p, u) { p._askSame = true; return apiItemSave_(p, u); } },   // Drop 19.39: from the screen, a new item with an existing name is asked about first   // create, edit, or (Accounts) tax only: checked inside
  'hsn.list': { p: 'mdm.hsn_sac.view', fn: apiHsnList_ },
  'hsn.save': { p: 'mdm.item.tax.edit', fn: apiHsnSave_ },
  'items.verifyTax': { p: 'mdm.item.tax.edit', fn: apiItemVerifyTax_ },
  'items.opening': { p: 'mdm.item.edit', fn: apiItemOpening_ },
  'stock.list': { p: 'purchase.stock_balance.view', fn: apiStock_ }
};

var GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
var PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;

function dtKeyHash_(v) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(v).toUpperCase().trim(), dtProps_().getProperty('ENC_KEY')));
}
function dtPick_(o, keys) { var out = {}; keys.forEach(function (k) { if (o && o[k] !== undefined) out[k] = o[k]; }); return out; }

// ---------------------------------------------------------------- parties
/*
 * One party master. A party is a customer, a vendor or both (mdm.customer / mdm.vendor role rows).
 * Phones and emails: any number of rows in mdm.party_contact_point, in international form (country → dialling code).
 * Addresses: the country comes first; India needs a GST state and a 6-digit PIN code, other countries a region and postal code.
 */
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function dtCountries_() {
  var out = {}; Store.all('mdm.country').forEach(function (c) { out[c.code] = c; }); return out;
}
/** Normalise a phone: national digits (trunk 0 dropped) and +<dial><digits>. Returns {value, e164} or {error}. */
function dtIntlPhone_(countryCode, raw, countries) {
  var c = countries[countryCode || 'IN'];
  if (!c) return { error: 'Pick the country' };
  var d = String(raw || '').replace(/\D/g, '');
  var dial = String(c.dial_code);
  if (String(raw || '').trim().charAt(0) === '+' && d.indexOf(dial) === 0) d = d.slice(dial.length);   // typed with the code
  var trunk = String(c.trunk_prefix || '');                                                              // e.g. 0 in 0484 234 5678
  if (trunk && d.indexOf(trunk) === 0 && d.length - trunk.length >= Number(c.phone_min_digits)) d = d.slice(trunk.length);
  if (d.length < Number(c.phone_min_digits) || d.length > Number(c.phone_max_digits)) {
    var n = c.phone_min_digits === c.phone_max_digits ? c.phone_min_digits : c.phone_min_digits + '–' + c.phone_max_digits;
    return { error: c.name + ' numbers have ' + n + ' digits after +' + dial };
  }
  if (countryCode === 'IN' && d.length === 10 && !/^[2-9]/.test(d)) return { error: 'Check the number' };
  return { value: d, e164: '+' + dial + d };
}

/** A party's two names: trade (as it is known, `name`, in lists) and legal (as registered, `legal_name`, on documents; blank = the trade name). */
function dtPartyLegal_(pt) { return pt ? String(pt.legal_name || pt.name || '') : ''; }
function dtPartyTrade_(pt) { var t = pt ? String(pt.name || '') : ''; return t && t !== dtPartyLegal_(pt) ? t : ''; }

function apiParties_(p, user) {
  var q = String(p.q || '').toLowerCase().trim(), role = p.role || '';
  var cust = {}, vend = {}, addr = {}, open = {};
  Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; }).forEach(function (c) { cust[c.party_id] = c; });
  Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId; }).forEach(function (v) { vend[v.party_id] = v; });
  Store.find('mdm.party_address', function (a) { return dtBool_(a.is_default) && (a.address_kind === 'billing' || a.address_kind === 'registered'); }).forEach(function (a) { addr[a.party_id] = a; });
  Store.find('fin.open_item', function (o) { return o.side === 'receivable' && o.status !== 'settled'; }).forEach(function (o) { open[o.party_id] = (open[o.party_id] || 0) + Number(o.balance || 0); });
  var countries = dtCountries_();
  return Store.find('mdm.party', function (x) { return x.company_id === user.companyId && x.status !== 'merged'; }).map(function (x) {
    var a = addr[x.id] || {}, c = cust[x.id], v = vend[x.id];
    return { id: x.id, name: x.name, legal: x.legal_name && x.legal_name !== x.name ? x.legal_name : '', phone: x.primary_phone, email: x.primary_email, gstin: x.gstin, city: a.city, country: a.country_code && a.country_code !== 'IN' ? (countries[a.country_code] || {}).name : '',
      isCustomer: !!c, isVendor: !!v, customerId: c ? c.id : null, vendorId: v ? v.id : null, credit: c ? c.credit_status : '', verified: x.verification === 'verified', due: Ledger.r2(open[x.id] || 0), archived: !!x._archived };
  }).filter(function (r) {
    if (role === 'customer' && !r.isCustomer) return false;
    if (role === 'vendor' && !r.isVendor) return false;
    return !q || [r.name, r.legal, r.phone, r.email, r.gstin, r.city, r.country].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; });
  }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).slice(0, p.all ? 100000 : 200);
}

function dtPartyLookups_(user) {
  var mods = user.modules || {};
  var col = function (t, n) { return (Config.table(t).cols.filter(function (x) { return x.n === n; })[0] || { ch: '' }).ch.split(',').filter(String); };
  return {
    countries: Store.find('mdm.country', function (c) { return dtBool_(c.is_active); }).map(function (c) { return { code: c.code, name: c.name, dial: c.dial_code, min: Number(c.phone_min_digits), max: Number(c.phone_max_digits) }; })
      .sort(function (a, b) { return a.code === 'IN' ? -1 : b.code === 'IN' ? 1 : a.name.localeCompare(b.name); }),
    states: Store.all('mdm.gst_state').filter(function (s) { return Number(s.code) < 90; }).map(function (s) { return { code: s.code, name: s.name }; }),
    categories: Store.find('mdm.business_category', function (b) { return dtBool_(b.is_active); })
      .sort(function (a, b) { return a.sort_order - b.sort_order; }).map(function (b) { return { id: b.id, group: b.group_name, name: b.name }; }),
    partyTypes: col('mdm.party', 'party_type'), msme: col('mdm.party', 'msme_category'), gstReg: col('mdm.party', 'gst_registration'),
    segments: col('mdm.customer', 'segment'), customerStatus: col('mdm.customer', 'status'), creditStatus: col('mdm.customer', 'credit_status'),
    vendorCategories: col('mdm.vendor', 'vendor_category'), vendorStatus: col('mdm.vendor', 'status'), labels: col('mdm.party_contact_point', 'label'), purposes: col('mdm.party_contact', 'purpose'),
    terms: Store.find('mdm.payment_term', function (t) { return t.company_id === user.companyId; }).map(function (t) { return { id: t.id, name: t.name }; }),
    creditGroups: Config.has('mdm.credit_group') ? Store.find('mdm.credit_group', function (g) { return g.company_id === user.companyId && g.status !== 'inactive'; }).map(function (g) { return { id: g.id, name: g.name, limit: dtNum_(g.credit_limit) }; }) : [],   // Drop 17.8
    tdsCodes: dtTdsCodes_(user), tdsOn: Config.setting(user.companyId, 'tds.enabled', 'no') === 'yes', expOn: mods.EXP !== false && mods.X1 !== false,
    priceLists: Store.find('mdm.price_list', function (t) { return t.company_id === user.companyId; }).map(function (t) { return { id: t.id, name: t.name }; }),
    agents: user.modules && user.modules.COM === false ? [] : Store.find('mdm.vendor', function (v) { return v.company_id === user.companyId && ['blacklisted', 'suspended', 'inactive', 'blocked'].indexOf(v.status) < 0; }).map(function (v) { return { id: v.party_id, name: dtParty_(v.party_id).name }; }).filter(function (x) { return x.name; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),   // Drop 19.71
    salespeople: Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.status === 'active'; }).map(function (e) { return { id: e.id, name: e.display_name }; }),
    can: {
      customer: mods.C3 !== false && (user.can('mdm.customer.create') || user.can('mdm.customer.edit')),
      vendor: mods.C4 !== false && (user.can('mdm.vendor.create') || user.can('mdm.vendor.edit')),
      customerModule: mods.C3 !== false, vendorModule: mods.C4 !== false,
      party: user.can('mdm.party.edit'), create: user.can('mdm.party.create'), contacts: user.can('mdm.party.contacts'),
      credit: user.can('mdm.customer.credit.edit'), vendorAccounts: user.can('mdm.vendor.accounts.edit'), verify: user.can('mdm.party.verify'), term: user.can('mdm.payment_term.create'),
      kind: user.can('mdm.business_category.create')   // Drop 23.5: Add a kind of business beside the field
    }
  };
}

function apiPartyGet_(p, user) {
  var out = p.noLookups ? {} : dtPartyLookups_(user);
  out.docsRequired = typeof dtDocsRequiredOn_ === 'function' && dtDocsRequiredOn_(user);
  var id = p.id;
  if (!id && p.customerId) id = (Store.get('mdm.customer', p.customerId) || {}).party_id;
  if (!id) { out.party = null; return out; }
  var pt = Store.get('mdm.party', id); if (!pt) throw new DtError('not_found', 'Not found');
  var bill = Store.find('mdm.party_address', function (a) { return a.party_id === pt.id && (a.address_kind === 'billing' || a.address_kind === 'registered'); })[0] || {};
  var ship = Store.find('mdm.party_address', function (a) { return a.party_id === pt.id && a.address_kind === 'shipping'; });
  var people = Store.find('mdm.party_contact', function (x) { return x.party_id === pt.id; }).sort(function (a, b) { return (dtBool_(b.is_primary) ? 1 : 0) - (dtBool_(a.is_primary) ? 1 : 0) || new Date(a.created_at) - new Date(b.created_at); });
  var contact = people.filter(function (x) { return dtBool_(x.is_primary); })[0] || {};
  var points = Store.find('mdm.party_contact_point', function (x) { return x.party_id === pt.id; });
  var mine = function (x) { return dtPick_(x, ['id', 'version', 'channel', 'label', 'country_code', 'value', 'e164', 'has_whatsapp', 'is_primary']); };
  var c = Store.find('mdm.customer', function (k) { return k.party_id === pt.id; })[0], v = Store.find('mdm.vendor', function (k) { return k.party_id === pt.id; })[0];
  out.party = {
    id: pt.id, version: pt.version, name: pt.name, legal_name: dtPartyLegal_(pt), party_type: pt.party_type, business_category_id: pt.business_category_id,
    gst_registration: pt.gst_registration, gstin: pt.gstin, pan: typeof dtPartyPanOut_ === 'function' ? dtPartyPanOut_(pt, user) : pt.pan_last4 ? '******' + pt.pan_last4 : '', msme_category: pt.msme_category, udyam_no: pt.udyam_no,
    verification: pt.verification, archived: !!pt._archived, createdByMe: pt.created_by === user.id, changedByMe: dtChangedByMe_(pt, 'details_changed_by', user), canFix: dtMayFixParty_(user, pt), phone: pt.primary_phone, email: pt.primary_email,
    address: dtPick_(bill, ['id', 'version', 'country_code', 'address_line1', 'address_line2', 'city', 'district', 'state_code', 'region', 'pin_code']),
    shipping: ship.map(function (a) { return dtPick_(a, ['id', 'label', 'country_code', 'address_line1', 'city', 'state_code', 'region', 'pin_code', 'is_default']); }),
    points: points.filter(function (x) { return !x.party_contact_id; }).map(mine),
    contact: contact.id ? { id: contact.id, version: contact.version, name: contact.name, designation: contact.designation,
      mobile: mine(points.filter(function (x) { return x.party_contact_id === contact.id && x.channel !== 'email'; })[0] || {}),
      email: mine(points.filter(function (x) { return x.party_contact_id === contact.id && x.channel === 'email'; })[0] || {}) } : null,
    // Drop 17.4: every contact person, the main one first
    contacts: people.map(function (k) {
      return { id: k.id, version: k.version, name: k.name, designation: k.designation || '', purpose: k.purpose || 'general', is_primary: dtBool_(k.is_primary),
        mobile: mine(points.filter(function (x) { return x.party_contact_id === k.id && x.channel !== 'email'; })[0] || {}),
        email: mine(points.filter(function (x) { return x.party_contact_id === k.id && x.channel === 'email'; })[0] || {}) };
    }),
    customer: c ? { id: c.id, version: c.version, segment: c.segment, salesperson_employee_id: c.salesperson_employee_id, agent_party_id: c.agent_party_id || '', price_list_id: c.price_list_id, status: c.status,
      credit_limit: c.credit_limit, credit_group_id: c.credit_group_id || '', payment_term_id: c.payment_term_id, credit_status: c.credit_status, min_shelf_life_pct: c.min_shelf_life_pct === undefined || c.min_shelf_life_pct === null ? '' : c.min_shelf_life_pct } : null,
    vendor: v ? { id: v.id, version: v.version, vendor_category: v.vendor_category, status: v.status, payment_term_id: v.payment_term_id, tds_section: v.tds_section, tds_tax_code_id: v.tds_tax_code_id || '',
      tds_lower_rate: v.tds_lower_rate === '' || v.tds_lower_rate == null ? '' : dtNum_(v.tds_lower_rate), tds_lower_cert_no: v.tds_lower_cert_no || '', tds_lower_valid_to: v.tds_lower_valid_to || '' } : null
  };
  if (typeof dtBanksOut_ === 'function') {   // Drop 17.3
    out.party.banks = dtBanksOut_(pt.id, user); out.party.returnedReason = pt.verification === 'returned' ? pt.returned_reason || '' : ''; out.party.history = dtVerifyHistory_(pt.id);
    out.party.canBanks = user.can('mdm.party.edit') || out.party.canFix; out.party.checklist = Config.has('mdm.party_verification') && dtPvOn_(user, 'parties.verify_checklist');
  }
  out.party.archiveWhy = pt._archived ? '' : ARCHIVE_UNITS['mdm.party'].ready(pt);   // Drop 24: why Move to archive would be refused (the server's own check)
  out.party.docsMissing = out.docsRequired && typeof dtDocsMissing_ === 'function' ? dtDocsMissing_(pt) : [];   // 12 Dec 2026: verifying is refused while one is missing (apiPartyVerify_)
  return out;
}

/* ---------------- Drop 23.5: kinds of business the client adds ----------------
 * The starter list (BUSINESS_CATEGORIES_ in Seed.gs) is DigiTrans's own, not a government classification, so the client may add
 * to it, rename, regroup and stop using kinds. The list is shared by the group's companies (Store.SHARED). */
var KIND_OWN_GROUP_ = 'Our own';
function dtKindKey_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9ऀ-ൿ]+/g, ''); }
function dtKindSame_(name, exceptId) {
  var k = dtKindKey_(name); if (!k) return null;
  return Store.find('mdm.business_category', function (b) { return b.id !== exceptId && dtKindKey_(b.name) === k; })[0] || null;
}
/** The sort order for a kind placed in a group: after the group's last kind; a new group after every other group. */
function dtKindSort_(group, exceptId) {
  var all = Store.find('mdm.business_category', function (b) { return b.id !== exceptId; }), mine = all.filter(function (b) { return dtNameIs_(b.group_name, group); });
  if (mine.length) return Math.max.apply(null, mine.map(function (b) { return Number(b.sort_order) || 0; })) + 1;
  var top = Math.max.apply(null, [0].concat(all.map(function (b) { return Number(b.sort_order) || 0; })));
  return (Math.floor(top / 100) + 1) * 100;
}
function apiKindsList_(p, user) {
  var used = {}; Store.find('mdm.party', function (x) { return x.company_id === user.companyId; }).forEach(function (x) { if (x.business_category_id) used[x.business_category_id] = (used[x.business_category_id] || 0) + 1; });
  var groups = [], by = {};
  Store.all('mdm.business_category').slice().sort(function (a, b) { return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0); }).forEach(function (b) {
    if (!by[b.group_name]) { by[b.group_name] = { name: b.group_name, kinds: [] }; groups.push(by[b.group_name]); }
    by[b.group_name].kinds.push({ id: b.id, name: b.name, active: dtBool_(b.is_active), parties: used[b.id] || 0 });
  });
  return { groups: groups, canAdd: user.can('mdm.business_category.create'), canEdit: user.can('mdm.business_category.edit'), ownGroup: KIND_OWN_GROUP_ };
}
/** kinds.save {id?, name?, group?, active?}: add a kind (name, group; blank group = Our own) or change one (rename, move, stop or use again). */
function apiKindSave_(p, user) {
  var before = p.id ? Store.get('mdm.business_category', p.id) : null;
  if (p.id && !before) throw new DtError('not_found', 'Not found');
  if (!user.can(before ? 'mdm.business_category.edit' : 'mdm.business_category.create')) throw new DtError('no_access', 'msg.no_access');
  var name = p.name === undefined && before ? before.name : String(p.name || '').replace(/\s+/g, ' ').trim();
  var group = p.group === undefined && before ? before.group_name : String(p.group || '').replace(/\s+/g, ' ').trim() || KIND_OWN_GROUP_;
  var errs = [];
  if (!name) errs.push({ field: 'kind_name', message: 'msg.required' });
  else if (name.length > 80) errs.push({ field: 'kind_name', message: 'At most 80 characters' });
  var same = name && dtKindSame_(name, before && before.id);
  if (same) errs.push({ field: 'kind_name', message: 'This kind of business is already there: ' + same.name + ' (' + same.group_name + ')' });
  if (group.length > 60) errs.push({ field: 'kind_group', message: 'At most 60 characters' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row;
  Tx.run(before ? 'kind_edit' : 'kind_add', user, function (tx) {
    if (!before) {
      row = tx.insert('mdm.business_category', { group_name: group, name: name, sort_order: dtKindSort_(group), is_active: true });
      tx.log('mdm.business_category', row.id, 'insert', 'Kind of business added: ' + name + ' (' + group + ')');
      return;
    }
    var ch = { name: name, group_name: group };
    if (!dtNameIs_(group, before.group_name)) ch.sort_order = dtKindSort_(group, before.id);
    if (p.active !== undefined) ch.is_active = !!p.active;
    row = tx.update('mdm.business_category', before.id, ch);
  });
  return { id: row.id, name: row.name, group: row.group_name, active: dtBool_(row.is_active) };
}

/** Parties that may be the same: same GSTIN, PAN, phone (+international form) or email. */
function apiPartyCheck_(p, user) {
  var gst = String(p.gstin || '').toUpperCase().trim(), pan = String(p.pan || '').toUpperCase().trim();
  if (!pan && GSTIN_RE.test(gst)) pan = gst.substr(2, 10);
  var panH = pan && PAN_RE.test(pan) ? dtKeyHash_(pan) : null;
  var phones = dtList_(p.e164, 'e164').filter(String), mails = dtList_(p.emails, 'emails').map(function (m) { return String(m).toLowerCase(); }).filter(String);
  var byPoint = {};
  Store.find('mdm.party_contact_point', function (x) { return (x.e164 && phones.indexOf(x.e164) >= 0) || (x.channel === 'email' && mails.indexOf(x.value) >= 0); })
    .forEach(function (x) { byPoint[x.party_id] = x.channel === 'email' ? 'email' : 'phone'; });
  return Store.find('mdm.party', function (x) {
    if (x.company_id !== user.companyId || x.id === p.partyId) return false;
    return (gst && x.gstin === gst) || (panH && x.pan_hash === panH) || byPoint[x.id];
  }).map(function (x) {
    var c = Store.find('mdm.customer', function (k) { return k.party_id === x.id; })[0], v = Store.find('mdm.vendor', function (k) { return k.party_id === x.id; })[0];
    return { partyId: x.id, name: x.name, phone: x.primary_phone, gstin: x.gstin, isCustomer: !!c, isVendor: !!v,
      why: gst && x.gstin === gst ? 'gstin' : (panH && x.pan_hash === panH ? 'pan' : byPoint[x.id]) };
  });
}

function apiPartySave_(p, user) {
  var before = p.id ? Store.get('mdm.party', p.id) : null;
  // people who verify get the PAN in full on the form: sent back unchanged it is no change, as the masked one is
  if (before && before.pan && String(p.pan || '').toUpperCase().trim() === String(Crypto.dec(before.pan)).toUpperCase()) p = Object.assign({}, p, { pan: '' });
  if (p.id && !before) throw new DtError('not_found', 'Not found');
  var L = dtPartyLookups_(user), countries = dtCountries_(), errs = [];
  var oldC = before ? Store.find('mdm.customer', function (k) { return k.party_id === before.id; })[0] : null;
  var oldV = before ? Store.find('mdm.vendor', function (k) { return k.party_id === before.id; })[0] : null;
  var wantC = !!p.isCustomer || !!oldC, wantV = !!p.isVendor || !!oldV;
  // Finance-only edits: credit fields of a customer, payment fields of a vendor
  var keeps = user.can('mdm.party.edit') || dtMayFixParty_(user, before);   // 30 Dec 2026: whoever added a party corrects it while it is sent back
  var mayParty = !before ? user.can('mdm.party.create') : (keeps || (oldC && user.can('mdm.customer.edit')) || (oldV && user.can('mdm.vendor.edit')));
  // "Save contacts" is its own feature: it lets a user keep phones, emails and contact people up to date without changing the party itself,
  // and without it nobody changes the contacts of an existing party
  var canContacts = user.can('mdm.party.contacts') || dtMayFixParty_(user, before), contactsOnly = false;
  if (before && !mayParty && canContacts && !p.financeOnly) { contactsOnly = true; mayParty = true; }
  if (before && !mayParty) {
    if (!(L.can.credit && oldC) && !(L.can.vendorAccounts && oldV)) throw new DtError('no_access', 'msg.no_access');
    return dtPartyFinance_(p, user, oldC, oldV, L);
  }
  if (!mayParty) throw new DtError('no_access', 'msg.no_access');
  if (!wantC && !wantV) errs.push({ field: 'roles', message: 'msg.pick_role' });
  var writeContacts = !before || canContacts;
  if (p.isCustomer && !oldC && !(L.can.customerModule && user.can('mdm.customer.create'))) errs.push({ field: 'roles', message: 'msg.no_access' });
  if (p.isVendor && !oldV && !(L.can.vendorModule && user.can('mdm.vendor.create'))) errs.push({ field: 'roles', message: 'msg.no_access' });

  // identity
  var a = p.address || {}, country = String(a.country_code || 'IN').toUpperCase(), india = country === 'IN';
  if (!countries[country]) errs.push({ field: 'country_code', message: 'Pick the country' });
  var gst = india ? String(p.gstin || '').toUpperCase().trim() : '', pan = String(p.pan || '').toUpperCase().trim();
  if (pan.indexOf('******') === 0) pan = '';
  if (!p.name || !String(p.name).trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (!p.business_category_id || !Store.get('mdm.business_category', p.business_category_id)) errs.push({ field: 'business_category_id', message: 'msg.required' });
  if (L.partyTypes.indexOf(p.party_type || 'proprietorship') < 0) errs.push({ field: 'party_type', message: 'Pick one of the listed values' });
  if (gst) {
    if (!GSTIN_RE.test(gst)) errs.push({ field: 'gstin', message: 'GST number looks like 32ABCDE1234F1Z5' });
    else { if (!pan) pan = gst.substr(2, 10); if (a.state_code && a.state_code !== gst.substr(0, 2)) errs.push({ field: 'state_code', message: 'State must match the GST number (' + gst.substr(0, 2) + ')' }); }
  }
  if (pan && !PAN_RE.test(pan)) errs.push({ field: 'pan', message: 'PAN looks like ABCDE1234F' });
  // Drop 17.3: the GSTIN's check character, the PAN's holder letter against the party type, the typed PAN inside the GSTIN
  var panTyped = String(p.pan || '').toUpperCase().trim(); if (panTyped.indexOf('******') === 0) panTyped = '';
  var panFor = pan || (before && before.pan ? String(Crypto.dec(before.pan)).toUpperCase() : '');
  if (typeof dtIdChecks_ === 'function') dtIdChecks_(user, { gst: gst, pan: panFor, panTyped: panTyped, type: p.party_type || 'proprietorship' }, errs);
  // Drop 17.3: bank accounts (on a new party, or by those who change identity)
  var banks = typeof dtBanksIn_ === 'function' && p.banks && (!before || keeps) ? dtBanksIn_(p.banks, errs, india) : null;
  var reg = !india ? 'overseas' : gst ? (['regular', 'composition', 'sez'].indexOf(p.gst_registration) >= 0 ? p.gst_registration : 'regular') : (p.party_type === 'individual' ? 'consumer' : 'unregistered');

  // address
  if (!a.address_line1) errs.push({ field: 'address_line1', message: 'msg.required' });
  if (!a.city) errs.push({ field: 'city', message: 'msg.required' });
  if (india) {
    if (!a.state_code) errs.push({ field: 'state_code', message: 'msg.required' });
    if (!/^\d{6}$/.test(String(a.pin_code || ''))) errs.push({ field: 'pin_code', message: '6 digits' });
  } else if (a.pin_code && !/^[A-Za-z0-9 \-]{2,10}$/.test(String(a.pin_code))) errs.push({ field: 'pin_code', message: 'Check the postal code' });

  // phones and emails
  var points = dtList_(p.points, 'points').filter(function (x) { return !x.remove && String(x.value || '').trim(); }).map(function (x, i) {
    var o = { id: x.id, version: x.version, channel: x.channel === 'email' ? 'email' : (x.channel === 'landline' ? 'landline' : 'mobile'), label: L.labels.indexOf(x.label) >= 0 ? x.label : 'office',
      has_whatsapp: x.channel === 'mobile' && !!x.has_whatsapp, is_primary: !!x.is_primary, country_code: '', e164: '' };
    if (o.channel === 'email') {
      o.value = String(x.value).trim().toLowerCase();
      if (!EMAIL_RE.test(o.value)) errs.push({ field: 'point' + i, message: 'Check the email address' });
    } else {
      o.country_code = String(x.country_code || country).toUpperCase();
      var ph = dtIntlPhone_(o.country_code, x.value, countries);
      if (ph.error) errs.push({ field: 'point' + i, message: ph.error }); else { o.value = ph.value; o.e164 = ph.e164; }
    }
    return o;
  });
  if (!points.length) errs.push({ field: 'points', message: 'Add at least one phone or email' });
  ['phone', 'email'].forEach(function (kind) {
    var list = points.filter(function (x) { return kind === 'email' ? x.channel === 'email' : x.channel !== 'email'; });
    if (list.length && !list.some(function (x) { return x.is_primary; })) list[0].is_primary = true;
    var seen = false; list.forEach(function (x) { if (x.is_primary) { if (seen) x.is_primary = false; seen = true; } });
  });
  var seenVal = {};
  points.forEach(function (x, i) { var k = x.e164 || x.value; if (seenVal[k]) errs.push({ field: 'point' + i, message: 'Entered twice' }); seenVal[k] = true; });

  // contact people (Drop 17.4: any number, each with a purpose; "contact" alone still saves the main one as before)
  var fullContacts = Array.isArray(p.contacts), seenCt = {};
  var ctIn = fullContacts ? p.contacts : (p.contact && String(p.contact.name || '').trim() ? [Object.assign({}, p.contact, { is_primary: true })] : []);
  var contacts = ctIn.map(function (k, i) {   // blank rows are skipped, keeping each row's place for its error fields
    if (!k || !(k.id || [k.name, k.designation, k.mobile && k.mobile.value, k.email && k.email.value].some(function (x) { return String(x || '').trim(); }))) return null;
    var f = fullContacts ? 'contact' + i + '_' : 'contact_';
    var o = { id: k.id || '', version: k.version, remove: !!k.remove, name: String(k.name || '').trim(), designation: String(k.designation || '').trim(), is_primary: !!k.is_primary,
      purpose: L.purposes.indexOf(k.purpose) >= 0 ? k.purpose : 'general', mobile: null, email: null };
    if (o.remove) return o;
    if (!o.name) errs.push({ field: f + 'name', message: 'msg.required' });
    if (k.mobile && String(k.mobile.value || '').trim()) {
      var mcc = String(k.mobile.country_code || country).toUpperCase(), cm = dtIntlPhone_(mcc, k.mobile.value, countries);
      if (cm.error) errs.push({ field: f + 'mobile', message: cm.error }); else o.mobile = { country_code: mcc, value: cm.value, e164: cm.e164 };
      if (o.mobile && seenCt[o.mobile.e164]) errs.push({ field: f + 'mobile', message: 'Entered twice' }); else if (o.mobile) seenCt[o.mobile.e164] = true;
    }
    if (k.email && String(k.email.value || '').trim()) {
      o.email = String(k.email.value).trim().toLowerCase();
      if (!EMAIL_RE.test(o.email)) errs.push({ field: f + 'email', message: 'Check the email address' });
      else if (seenCt[o.email]) errs.push({ field: f + 'email', message: 'Entered twice' }); else seenCt[o.email] = true;
    }
    return o;
  }).filter(Boolean);
  var liveCt = contacts.filter(function (k) { return !k.remove; });
  if (liveCt.length && !liveCt.some(function (k) { return k.is_primary; })) liveCt[0].is_primary = true;
  var seenP = false; liveCt.forEach(function (k) { if (k.is_primary) { if (seenP) k.is_primary = false; seenP = true; } });
  // roles
  var c = p.customer || {}, v = p.vendor || {};
  if (wantC && c.segment && L.segments.indexOf(c.segment) < 0) errs.push({ field: 'segment', message: 'Pick one of the listed values' });
  if (p.isVendor && !oldV && L.vendorCategories.indexOf(v.vendor_category) < 0) errs.push({ field: 'vendor_category', message: 'msg.required' });
  // Drop 7.1: documents filed with the party (GST certificate or no-GST declaration, PAN card, cancelled cheque for vendors)
  var newDocs = typeof dtDocsIn_ === 'function' ? dtDocsIn_(p.documents, errs, true, user) : [];
  if (newDocs.length && typeof dtDocNoCheck_ === 'function') {   // Drop 17.3: the number on each document against the party
    var newMain = (banks || []).filter(function (b) { return !b.remove && b.is_primary && b.account_no; })[0], oldMain = before ? dtBankMain_(before.id) : null;
    var docIds = { gst: gst, pan: panFor, bankNo: newMain ? dtDigits_(newMain.account_no) : (oldMain ? dtDigits_(Crypto.dec(oldMain.account_no)) : ''), ifsc: newMain ? newMain.ifsc : (oldMain ? oldMain.ifsc || '' : ''), legal: String(p.legal_name || '').trim() || String(p.name || '').trim() };
    dtDocNoCheck_(user, newDocs, docIds, errs);
    if (!errs.length && typeof dtDocsGuard_ === 'function') dtDocsGuard_(user, before ? before.id : '', newDocs, docIds, errs);   // Drop 17.5
  }
  // Drop 7.2: a document the party does not have: ask for a waiver with a reason (top management decides)
  var waiverAsks = typeof dtWaiversIn_ === 'function' ? dtWaiversIn_(p.waivers, errs).filter(function (w) { return !newDocs.some(function (d) { return d.kind === w.kind; }); }) : [];
  if (!before && !p.fromImport && typeof dtDocsRequired_ === 'function' && dtDocsRequiredOn_(user)) {
    dtDocsRequired_({ gstin: gst, isVendor: !!p.isVendor }).forEach(function (k) {
      if (!newDocs.some(function (d) { return d.kind === k; }) && !waiverAsks.some(function (w) { return w.kind === k; }) && !errs.some(function (e) { return e.field === 'waiver_' + k; }))
        errs.push({ field: 'doc_' + k, message: 'Attach the ' + DOC_KIND_LABEL_[k] + ', or ask for a waiver' });
    });
  }
  // 12 Dec 2026 (found in the Purchase & Stores app): a customer or vendor editor without mdm.party.edit (the purchase executive) may
  // change the address and the role's own fields, but not who the party is. A change to it was kept back without a word and answered
  // Saved: now it is refused on the field.
  if (before && !contactsOnly && !keeps) {
    var idMsg = 'Only those who keep the parties can change this';
    if (p.name != null && !dtSameText_(p.name, before.name, before.company_id)) errs.push({ field: 'name', message: idMsg });
    if (p.legal_name != null && !dtSameText_(String(p.legal_name).trim() || p.name || before.name, dtPartyLegal_(before), before.company_id)) errs.push({ field: 'legal_name', message: idMsg });
    if (p.party_type && p.party_type !== before.party_type) errs.push({ field: 'party_type', message: idMsg });
    if (gst !== String(before.gstin || '')) errs.push({ field: 'gstin', message: idMsg });
    if (pan && dtKeyHash_(pan) !== before.pan_hash) errs.push({ field: 'pan', message: idMsg });
    if (p.msme_category && p.msme_category !== (before.msme_category || 'none')) errs.push({ field: 'msme_category', message: idMsg });
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);

  if (!before && !p.linkPartyId && !p.ignoreDuplicates) {
    var dups = apiPartyCheck_({ gstin: gst, pan: pan, e164: points.map(function (x) { return x.e164; }).concat(liveCt.filter(function (k) { return k.mobile; }).map(function (k) { return k.mobile.e164; })),
      emails: points.filter(function (x) { return x.channel === 'email'; }).map(function (x) { return x.value; }).concat(liveCt.filter(function (k) { return k.email; }).map(function (k) { return k.email; })) }, user);
    // Drop 23.4: only the GST number makes a party unique. A match by PAN, phone or e-mail with a party that carries another GST number
    // is a separate GST registration (one business in several states, a proprietor's other business): saved; a company or firm is warned
    var apart = dups.filter(function (d) { return d.why !== 'gstin' && gst && d.gstin && d.gstin !== gst; });
    if (apart.length < dups.length) return { duplicates: dups.filter(function (d) { return apart.indexOf(d) < 0; }) };
    if (apart.length && ['individual', 'proprietorship'].indexOf(p.party_type || 'proprietorship') < 0)
      if (typeof dtNote_ === 'function') dtNote_(String(p.name || '').trim() + ': shares its ' + (apart.some(function (d) { return d.why === 'pan'; }) ? 'PAN' : 'phone or e-mail') + ' with ' +
        apart.map(function (d) { return d.name + ' (GSTIN ' + d.gstin + ')'; }).join(', ') + '. Saved as a separate party for its own GST number: check it is not the same one.');
    // Drop 19.46: from the screen, a new party named like one there (trade or legal name, letters and digits, any case) is asked about too
    if (p._askSame && String(p.name || '').trim()) {
      var nm46 = function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9ऀ-ൿ]+/g, ''); }, w46 = [nm46(p.name), nm46(p.legal_name)].filter(Boolean);
      var same46 = Store.find('mdm.party', function (x) { return x.company_id === user.companyId && x.status !== 'archived' && (w46.indexOf(nm46(x.name)) >= 0 || w46.indexOf(nm46(x.legal_name)) >= 0); });
      if (same46.length) return { duplicates: same46.slice(0, 3).map(function (x) { return { partyId: x.id, name: x.name, why: 'name', phone: x.primary_phone || '' }; }) };
    }
  }
  var immediate = Store.find('mdm.payment_term', function (t) { return t.company_id === user.companyId && Number(t.days) === 0; })[0];
  var primaryPhone = points.filter(function (x) { return x.channel !== 'email' && x.is_primary; })[0], primaryMail = points.filter(function (x) { return x.channel === 'email' && x.is_primary; })[0];
  var res = {}, filed = [], filedIds = [];
  if (newDocs.length) filed = dtDocsToDrive_(newDocs, String(p.name).trim());
  try {
  Tx.run(before ? 'party_edit' : 'party_create', user, function (tx) {
    var ch = { name: String(p.name).trim(), legal_name: String(p.legal_name || '').trim() || String(p.name).trim(), party_type: p.party_type || 'proprietorship', business_category_id: p.business_category_id,
      gst_registration: reg, gstin: gst, msme_category: L.msme.indexOf(p.msme_category) >= 0 ? p.msme_category : 'none', udyam_no: p.udyam_no != null ? String(p.udyam_no).trim() : before ? before.udyam_no || '' : '',   /* 12 Dec 2026: the form has no Udyam box; an edit keeps the imported number MSME-1 needs */
      primary_phone: primaryPhone ? primaryPhone.e164 : '', primary_email: primaryMail ? primaryMail.value : '' };
    if (pan) { ch.pan = Crypto.enc(pan); ch.pan_last4 = pan.slice(-4); ch.pan_hash = dtKeyHash_(pan); }
    var party;
    if (contactsOnly) party = { id: before.id };
    else if (before) {
      if (before.verification === 'verified' && (before.gstin !== gst || (pan && before.pan_hash !== ch.pan_hash) || !dtSameText_(before.name, ch.name, before.company_id) || !dtSameText_(dtPartyLegal_(before), ch.legal_name, before.company_id))) ch.verification = 'unverified';
      if (!keeps) ch = dtPick_(ch, ['primary_phone', 'primary_email', 'business_category_id']);   // identity stays with Accounts and Sales managers
      // 30 Dec 2026: whoever changes what Accounts checks (who the party is, its address, bank accounts, documents) does not verify it
      var wasAddr = dtBillAddr_(before.id) || {}, newAddr = { address_line1: a.address_line1, address_line2: a.address_line2, city: a.city, district: a.district, state_code: india ? a.state_code : '', region: india ? '' : a.region, pin_code: a.pin_code, country_code: country };
      var detailsChanged = ['name', 'legal_name', 'party_type', 'gst_registration', 'gstin', 'pan_hash', 'msme_category'].some(function (k) { return ch[k] !== undefined && !dtSameDetail_(ch[k], k === 'legal_name' ? dtPartyLegal_(before) : before[k]); }) ||
        Object.keys(newAddr).some(function (k) { return !dtSameDetail_(newAddr[k], wasAddr[k]); });
      party = tx.update('mdm.party', before.id, ch, p.version);
      party.id = before.id;
    } else {
      ch.verification = 'unverified'; ch.is_customer = false; ch.is_vendor = false; ch.status = 'active';
      party = tx.insert('mdm.party', ch);
    }
    var addr = { party_id: party.id, address_kind: 'billing', country_code: country, address_line1: a.address_line1, address_line2: a.address_line2 || '', city: a.city,
      district: a.district || '', state_code: india ? a.state_code : '', region: india ? '' : (a.region || ''), pin_code: String(a.pin_code || '').toUpperCase(), gstin: '', is_default: true };
    if (!contactsOnly) { if (a.id) tx.update('mdm.party_address', a.id, addr, a.version); else tx.insert('mdm.party_address', addr); }
    if (contactsOnly) tx.update('mdm.party', before.id, { primary_phone: primaryPhone ? primaryPhone.e164 : '', primary_email: primaryMail ? primaryMail.value : '' });
    if (!writeContacts) points = [];   // contacts stay as they are
    // phones and emails: keep, change, add, remove
    var keep = {};
    points.forEach(function (x) {
      var row = { party_id: party.id, party_contact_id: '', channel: x.channel, label: x.label, country_code: x.country_code, value: x.value, e164: x.e164, has_whatsapp: x.has_whatsapp, is_primary: x.is_primary };
      if (x.id) { tx.update('mdm.party_contact_point', x.id, row); keep[x.id] = true; } else tx.insert('mdm.party_contact_point', row);
    });
    if (before && writeContacts) Store.find('mdm.party_contact_point', function (x) { return x.party_id === party.id && !x.party_contact_id && !keep[x.id]; })
      .forEach(function (x) { tx.update('mdm.party_contact_point', x.id, { deleted_at: new Date() }); });
    // contact people
    if (writeContacts && (contacts.length || fullContacts)) {
      var keepCt = {}, dropCt = function (cid) {
        tx.update('mdm.party_contact', cid, { deleted_at: new Date() });
        Store.find('mdm.party_contact_point', function (x) { return x.party_contact_id === cid; }).forEach(function (x) { tx.update('mdm.party_contact_point', x.id, { deleted_at: new Date() }); });
      };
      contacts.forEach(function (ct) {
        var was = ct.id ? Store.get('mdm.party_contact', ct.id) : null;
        if (ct.id && (!was || was.party_id !== party.id)) throw new DtError('not_found', 'Not found');
        if (ct.remove) { if (was) dropCt(was.id); return; }
        var cRow = { party_id: party.id, name: ct.name, designation: ct.designation, purpose: ct.purpose, is_primary: ct.is_primary };
        var cid = ct.id; if (cid) tx.update('mdm.party_contact', cid, cRow, ct.version); else cid = tx.insert('mdm.party_contact', cRow).id;
        keepCt[cid] = true;
        [['mobile', ct.mobile], ['email', ct.email]].forEach(function (k) {
          var old = Store.find('mdm.party_contact_point', function (x) { return x.party_contact_id === cid && (k[0] === 'email' ? x.channel === 'email' : x.channel !== 'email'); })[0];
          if (!k[1]) { if (old) tx.update('mdm.party_contact_point', old.id, { deleted_at: new Date() }); return; }
          var row = k[0] === 'email' ? { channel: 'email', value: k[1], country_code: '', e164: '' } : { channel: 'mobile', value: k[1].value, country_code: k[1].country_code, e164: k[1].e164 };
          Object.assign(row, { party_id: party.id, party_contact_id: cid, label: 'personal', has_whatsapp: false, is_primary: false });
          if (old) tx.update('mdm.party_contact_point', old.id, row); else tx.insert('mdm.party_contact_point', row);
        });
      });
      if (fullContacts && before) Store.find('mdm.party_contact', function (x) { return x.party_id === party.id && !keepCt[x.id]; }).forEach(function (x) { if (!contacts.some(function (k) { return k.id === x.id; })) dropCt(x.id); });
    }
    if (contactsOnly) { res.id = before.id; return; }
    // customer role
    if (wantC && (oldC || p.isCustomer)) {
      var cc = { segment: c.segment || (oldC && oldC.segment) || (india ? 'retailer' : 'overseas_buyer'), salesperson_employee_id: c.salesperson_employee_id || '', price_list_id: c.price_list_id || '', status: L.customerStatus.indexOf(c.status) >= 0 ? c.status : 'active' };
      // Drop 19.71: the outside agent who brought the customer (a vendor, not the party itself); kept as it is unless sent
      if (c.agent_party_id !== undefined) { var ag = String(c.agent_party_id || ''); if (ag && (!dtVendorByParty_(ag) || (party && ag === party.id))) throw new DtError('invalid', 'invalid', [{ field: 'agent_party_id', message: 'Pick an agent set up as a vendor' }]); cc.agent_party_id = ag; }
      else if (oldC) cc.agent_party_id = oldC.agent_party_id || '';
      // Drop 9.2: the least shelf life left a delivery to this customer may have (%); kept as it is unless sent
      if (c.min_shelf_life_pct !== undefined) { var ml = c.min_shelf_life_pct === '' || c.min_shelf_life_pct == null ? '' : Number(c.min_shelf_life_pct); if (ml !== '' && !(ml >= 0 && ml <= 100)) throw new DtError('invalid', 'invalid', [{ field: 'min_shelf_life_pct', message: 'Enter a % from 0 to 100' }]); cc.min_shelf_life_pct = ml; }
      if (L.can.credit) { cc.credit_limit = Number(c.credit_limit || 0); cc.credit_status = L.creditStatus.indexOf(c.credit_status) >= 0 ? c.credit_status : 'open'; if (c.payment_term_id) cc.payment_term_id = c.payment_term_id; if (c.credit_group_id !== undefined) cc.credit_group_id = dtCreditGroupIn_(user, c.credit_group_id); }
      if (oldC) { if (user.can('mdm.customer.edit') || L.can.credit) tx.update('mdm.customer', oldC.id, cc, c.version); res.customerId = oldC.id; }
      else {
        cc.party_id = party.id; cc.since = new Date(); cc.default_shipping_address_id = '';
        if (!L.can.credit) { cc.credit_limit = 0; cc.credit_status = 'open'; }
        cc.payment_term_id = cc.payment_term_id || (immediate && immediate.id);
        cc.receivable_ledger_id = Ledger.setting(user, 'ledger.receivable_control'); cc.tcs_applicable = false;
        res.customerId = tx.insert('mdm.customer', cc).id;
        tx.update('mdm.party', party.id, { is_customer: true });
      }
    }
    // vendor role
    if (wantV && (oldV || p.isVendor)) {
      var twoLevel = String(Config.setting(user.companyId, 'purchase.vendor_approval', 'simple')) === 'two_level';
      var vv = { vendor_category: L.vendorCategories.indexOf(v.vendor_category) >= 0 ? v.vendor_category : (oldV && oldV.vendor_category), status: L.vendorStatus.indexOf(v.status) >= 0 ? v.status : 'active' };
      if (twoLevel) vv.status = oldV ? oldV.status : 'applied';   // with vendor approval on, status moves only through Vendors (review, activate, suspend)
      if (L.can.vendorAccounts) { if (v.payment_term_id) vv.payment_term_id = v.payment_term_id; Object.assign(vv, dtVendorTds_(v, user)); }
      if (oldV) { if (user.can('mdm.vendor.edit') || L.can.vendorAccounts) tx.update('mdm.vendor', oldV.id, vv, v.version); }
      else {
        vv.party_id = party.id; vv.since = new Date(); vv.payment_term_id = vv.payment_term_id || (immediate && immediate.id);
        vv.payable_ledger_id = Ledger.setting(user, 'ledger.payable_control');
        tx.insert('mdm.vendor', vv);
        tx.update('mdm.party', party.id, { is_vendor: true });
      }
    }
    res.id = party.id;
    var banksChanged = !!banks && dtBanksWrite_(tx, user, party.id, banks);
    if (banksChanged && before && before.verification === 'verified') tx.update('mdm.party', party.id, { verification: 'unverified' });   // Drop 17.3
    if (before && (detailsChanged || banksChanged || filed.length)) dtDetailsChanged_(tx, user, before.id, String(p.name).trim());
    if (before && (keeps || filed.length) && typeof dtPartyResubmit_ === 'function') dtPartyResubmit_(tx, user, before);   // not on a save by someone who cannot correct it
    if (filed.length) filedIds = dtDocsRecord_(tx, user, party.id, filed);
    if (waiverAsks.length) dtWaiversRecord_(tx, user, Object.assign({}, party, { id: party.id, name: String(p.name).trim() }), waiverAsks);
    if (!before) dtUsersWith_(user, 'mdm.party.verify').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'New party to verify: ' + String(p.name).trim() + ' (added by ' + user.name + ')', 'verify_parties|mdm.party|' + party.id); });
  });
  } catch (e) { dtDocsTrash_(filed); throw e; }
  if (newDocs.length && typeof dtDocUpsDone_ === 'function') dtDocUpsDone_(newDocs);
  filedIds = (filedIds || []).filter(function (x, i) { return !filed[i].up; });   // one picked before and still unread waits for the job
  if (filedIds.length && typeof dtDocReadNow_ === 'function') dtDocReadNow_(user, filedIds, 8000);   // Drop 17.3: read the files after the save
  return apiPartyGet_({ id: res.id }, user);
}

/** Drop 17.4: a party's contact people to call or write to, the main one first: [{name, designation, purpose, main, phone, email}]. */
function dtPartyPeople_(partyId) {
  var pts = Store.find('mdm.party_contact_point', function (x) { return x.party_id === partyId && x.party_contact_id; });
  return Store.find('mdm.party_contact', function (k) { return k.party_id === partyId; })
    .sort(function (a, b) { return (dtBool_(b.is_primary) ? 1 : 0) - (dtBool_(a.is_primary) ? 1 : 0) || new Date(a.created_at) - new Date(b.created_at); })
    .map(function (k) {
      var ph = pts.filter(function (x) { return x.party_contact_id === k.id && x.channel !== 'email'; })[0], em = pts.filter(function (x) { return x.party_contact_id === k.id && x.channel === 'email'; })[0];
      return { name: k.name, designation: k.designation || '', purpose: k.purpose || 'general', main: dtBool_(k.is_primary), phone: ph ? ph.e164 || ph.value : '', email: em ? em.value : '' };
    });
}
/** The vendor's TDS fields as sent from the party screen (the section follows the chosen TDS code). */
function dtVendorTds_(v, user) {
  var tc = v.tds_tax_code_id ? Store.get('mdm.tax_code', v.tds_tax_code_id) : null;
  if (v.tds_tax_code_id && (!tc || tc.kind !== 'tds')) throw new DtError('invalid', 'invalid', [{ field: 'tds_tax_code_id', message: 'Pick a TDS code' }]);
  var lr = v.tds_lower_rate === '' || v.tds_lower_rate == null ? '' : Number(v.tds_lower_rate);
  if (lr !== '' && (isNaN(lr) || lr < 0 || lr > 30)) throw new DtError('invalid', 'invalid', [{ field: 'tds_lower_rate', message: 'Enter the certificate rate' }]);
  if (lr !== '' && (!String(v.tds_lower_cert_no || '').trim() || !v.tds_lower_valid_to)) throw new DtError('invalid', 'invalid', [{ field: 'tds_lower_cert_no', message: 'Enter the certificate number and its end date' }]);
  return { tds_tax_code_id: tc ? tc.id : '', tds_section: tc ? tc.section : (v.tds_section || ''), tds_lower_rate: lr, tds_lower_cert_no: lr === '' ? '' : String(v.tds_lower_cert_no).trim(), tds_lower_valid_to: lr === '' ? '' : dtDay_(v.tds_lower_valid_to) };
}

/** Drop 17.8: a shared credit limit picked on the party form: one of this company's, or blank. */
function dtCreditGroupIn_(user, id) { if (!id) return ''; var g = Config.has('mdm.credit_group') ? Store.get('mdm.credit_group', id) : null; if (!g || g.company_id !== user.companyId) throw new DtError('invalid', 'invalid', [{ field: 'credit_group_id', message: 'Not found' }]); return g.id; }
/** Accounts changes only the money fields: customer credit, vendor payment term and TDS. */
function dtPartyFinance_(p, user, oldC, oldV, L) {
  var c = p.customer || {}, v = p.vendor || {};
  if (oldC && L.can.credit) {
    var lim = Number(c.credit_limit);
    if (isNaN(lim) || lim < 0) throw new DtError('invalid', 'invalid', [{ field: 'credit_limit', message: 'Enter a number' }]);
  }
  Tx.run('party_finance', user, function (tx) {
    if (oldC && L.can.credit) {
      var ch = { credit_limit: Number(c.credit_limit), credit_status: L.creditStatus.indexOf(c.credit_status) >= 0 ? c.credit_status : 'open' };
      if (c.credit_group_id !== undefined) ch.credit_group_id = dtCreditGroupIn_(user, c.credit_group_id);
      if (c.payment_term_id) ch.payment_term_id = c.payment_term_id;
      tx.update('mdm.customer', oldC.id, ch, c.version);
    }
    if (oldV && L.can.vendorAccounts) {
      var vh = dtVendorTds_(v, user); if (v.payment_term_id) vh.payment_term_id = v.payment_term_id;
      tx.update('mdm.vendor', oldV.id, vh, v.version);
    }
  });
  return apiPartyGet_({ id: p.id }, user);
}
/* 30 Dec 2026: nobody verifies their own work. Besides whoever created a party or an item, whoever changed what is checked since it was last
   verified may not verify it: mdm.party.details_changed_by, mdm.item.tax_changed_by (user ids, comma-separated; emptied by the verification). */
function dtAddChanger_(list, user) { var a = String(list || '').split(',').filter(Boolean); if (a.indexOf(user.id) < 0) a.push(user.id); return a.join(','); }
function dtChangedByMe_(row, col, user) { return String(row[col] || '').split(',').indexOf(user.id) >= 0; }
/** May this person correct a party though their role does not keep parties? Whoever added it, while Accounts has it sent back to them. */
function dtMayFixParty_(user, pt) { return !!pt && pt.verification === 'returned' && pt.created_by === user.id && user.can('mdm.party.create'); }
/** The same detail, whatever its capitals and spaces at the ends (a company in all capitals saves them so). */
function dtSameDetail_(x, y) { var t = function (v) { return String(v === undefined || v === null ? '' : v).trim().toLowerCase(); }; return t(x) === t(y); }
/** Call inside a save that changed a party's checked details. The other verifiers are told once when it now waits for one of them. Returns {was, now}: the party's version, for the open form. */
function dtDetailsChanged_(tx, user, partyId, name) {
  var pt = Store.get('mdm.party', partyId); if (!pt || pt.created_by === user.id) return null;
  if (dtChangedByMe_(pt, 'details_changed_by', user)) return null;
  var row = tx.update('mdm.party', partyId, { details_changed_by: dtAddChanger_(pt.details_changed_by, user) });
  if (row.verification === 'unverified' && pt.verification !== 'returned' && (pt.verification === 'verified' || user.can('mdm.party.verify')))
    dtUsersWith_(user, 'mdm.party.verify').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Party to verify: ' + (name || pt.name) + ' (changed by ' + user.name + ')', 'verify_parties|mdm.party|' + partyId); });
  return { was: Number(pt.version), now: Number(row.version) };
}

function apiPartyVerify_(p, user) {
  var pt = Store.get('mdm.party', p.id);
  if (!pt) throw new DtError('not_found', 'Not found');
  if (pt.created_by === user.id) throw new DtError('sod', 'Someone other than the person who created this party must verify it');
  if (dtChangedByMe_(pt, 'details_changed_by', user)) throw new DtError('sod', 'You changed this party\'s details: someone other than you must verify it');
  if (typeof dtDocsMissing_ === 'function' && dtDocsRequiredOn_(user)) {
    var miss = dtDocsMissing_(pt);
    if (miss.length) {
      var waiting = {}; Store.find('mdm.party_document', function (d) { return d.party_id === pt.id && d.status === 'waiver_requested'; }).forEach(function (d) { waiting[d.doc_kind] = true; });
      var w = miss.filter(function (k) { return waiting[k]; }), a = miss.filter(function (k) { return !waiting[k]; });
      throw new DtError('invalid', 'invalid', [{ field: 'documents', message: 'Before verifying, ' + [a.length ? 'attach: ' + a.map(function (k) { return DOC_KIND_LABEL_[k]; }).join(', ') : '', w.length ? 'the waiver for ' + w.map(function (k) { return DOC_KIND_LABEL_[k]; }).join(', ') + ' must be approved by top management' : ''].filter(String).join('; ') }]);
    }
  }
  var rec = typeof dtVerifyCheck_ === 'function' ? dtVerifyCheck_(user, pt, p.checks) : null;   // Drop 17.3: Accounts' checklist
  Tx.run('party_verify', user, function (tx) {
    tx.update('mdm.party', pt.id, { verification: 'verified', verified_by: user.id, verified_on: new Date(), returned_reason: '', details_changed_by: '' }, p.version);
    if (rec) tx.insert('mdm.party_verification', { party_id: pt.id, outcome: 'verified', checks: JSON.stringify(rec), note: String(p.note || '').slice(0, 500) });
  });
  return apiPartyGet_({ id: p.id }, user);
}

// ---------------------------------------------------------------- items
/** Drop 23.3: what kind of goods an item is, in the dictionary's order (a service item is always 'service'). */
var ITEM_TYPES_ = ['raw_material', 'component', 'packing', 'semi_finished', 'finished_good', 'repacked_good', 'kit', 'trading_good', 'consumable', 'spare', 'by_product', 'scrap'];
function dtItemLookups_(user) {
  return {
    itemTypes: ITEM_TYPES_.slice(),   // Drop 23.3
    uoms: Store.all('mdm.uom').map(function (u) { return { code: u.code, name: u.name, decimals: dtNum_(u.decimals) }; }),
    categories: Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }).map(function (c) { return { id: c.id, name: c.name }; }),
    taxes: dtGstCodes_(user, true),
    hsn: Store.all('mdm.hsn_sac').map(function (h) { return { code: h.code, taxCodeId: h.tax_code_id, verified: h.rate_status === 'verified', description: h.description }; }),
    locations: Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtBool_(l.holds_stock); }).map(function (l) { return { id: l.id, name: l.name }; }),
    stockOn: user.modules.X1 !== false, expOn: user.modules.EXP !== false, warOn: user.modules.WAR !== false, serOn: user.modules.SER !== false && user.modules.X1 !== false, qcOn: user.modules.QC !== false, canTax: user.can('mdm.item.tax.edit'), canFloor: user.can('mdm.item.floor_price.edit'),
    canPrice: user.can('mdm.price_list_item.create') || user.can('mdm.price_list_item.edit'), canEdit: user.can('mdm.item.edit')
  };
}
/** GST rates in force today (current=true) or all of them, lowest first. */
function dtGstCodes_(user, current) {
  var today = dtDay_();
  return Store.find('mdm.tax_code', function (t) {
    return (t.kind === 'gst' || t.kind === 'gst_nil' || t.kind === 'gst_exempt') && (!current || !t.valid_to || dtDay_(t.valid_to) >= today);
  }).map(function (t) { return { id: t.id, name: t.name, rate: Number(t.gst_rate || 0), ended: !!t.valid_to && dtDay_(t.valid_to) < today, validTo: t.valid_to }; })
    .sort(function (a, b) { return a.rate - b.rate; });
}
function dtStdPrice_(user, itemId) {
  var pl = Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId; })[0];
  if (!pl) return { pl: null, row: null };
  return { pl: pl, row: Store.find('mdm.price_list_item', function (x) { return x.price_list_id === pl.id && x.item_id === itemId && Number(x.min_qty) <= 1; })[0] || null };
}

/**
 * Drop 19.25: items.reprice {categoryId ('' = every category), pct (−50 to +100), roundTo (0.01, 1, 5 or 10), apply}: the selling rate of
 * each active item in the Standard list (the base row, quantity 1, each unit) up or down by the percentage, rounded. An item whose new
 * rate would fall below its lowest price, or whose rate with GST would pass its MRP, is left as it is and listed. Without apply,
 * only the list is sent back.
 */
function apiItemsReprice_(p, user) {
  if (p.probe) return { categories: Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }).map(function (c) { return { id: c.id, name: c.name }; }) };   // Drop 19.29: the button and its categories, nothing else
  var pct = Number(p.pct), step = Number(p.roundTo || 1), errs = [];
  if (isNaN(pct) || !pct || pct < -50 || pct > 100) errs.push({ field: 'pct', message: 'Between −50 and +100, not 0' });
  if ([0.01, 1, 5, 10].indexOf(step) < 0) errs.push({ field: 'roundTo', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var sp = Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId; })[0]; if (!sp) throw new DtError('invalid', 'There is no price list yet');
  var items = {}; Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && !i.deleted_at && (!p.categoryId || i.item_category_id === p.categoryId); }).forEach(function (i) { items[i.id] = i; });
  var tax = {}; Store.all('mdm.tax_code').forEach(function (t) { tax[t.id] = t; }), rows = [];
  Store.find('mdm.price_list_item', function (x) { return x.price_list_id === sp.id && items[x.item_id] && Number(x.min_qty) <= 1 && !x.deleted_at && dtNum_(x.rate) > 0; }).forEach(function (x) {
    var it = items[x.item_id], old = dtNum_(x.rate), nw = Ledger.r2(Math.round(old * (1 + pct / 100) / step) * step), why = '', t = tax[it.tax_code_id] || {};
    if (nw <= 0) why = 'Would be nil';
    else if (dtNum_(it.floor_price) && nw < dtNum_(it.floor_price) - 0.004) why = 'Below the lowest price ₹' + dtNum_(it.floor_price);
    else if (dtNum_(x.mrp) && Ledger.r2(nw * (1 + (dtNum_(t.gst_rate) + dtNum_(t.cess_rate)) / 100)) > dtNum_(x.mrp) + 0.005) why = 'With GST above the MRP ₹' + dtNum_(x.mrp);
    if (nw === old && !why) return;
    rows.push({ id: x.id, itemId: it.id, item: it.name, uom: x.uom_code, old: old, rate: why ? old : nw, newRate: nw, why: why });
  });
  rows.sort(function (a, b) { return (a.why ? 1 : 0) - (b.why ? 1 : 0) || a.item.localeCompare(b.item); });
  var change = rows.filter(function (r) { return !r.why; });
  if (p.apply) {
    if (!change.length) throw new DtError('invalid', 'No price changes');
    Tx.run('reprice', user, function (tx) { change.forEach(function (r) { tx.update('mdm.price_list_item', r.id, { rate: r.newRate }); }); tx.log('mdm.price_list', sp.id, 'update', (pct > 0 ? '+' : '') + pct + '%, rounded to ' + step + ': ' + change.length + ' price' + (change.length === 1 ? '' : 's')); });
  }
  return { pct: pct, roundTo: step, applied: !!p.apply, changed: change.length, rows: rows.slice(0, 500) };
}
function apiItems_(p, user) {
  var q = String(p.q || '').toLowerCase().trim();
  var bal = {}; Store.all('purchase.stock_balance').forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + Number(b.on_hand || 0); });
  var tax = {}; Store.all('mdm.tax_code').forEach(function (t) { tax[t.id] = t; });
  var pl = Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId; })[0];
  var price = {}; if (pl) Store.find('mdm.price_list_item', function (x) { return x.price_list_id === pl.id; }).forEach(function (x) { price[x.item_id] = Number(x.rate); });
  return Store.find('mdm.item', function (i) { return i.company_id === user.companyId; }).map(function (i) {
    return { id: i.id, code: i.code, name: i.name, kind: i.kind, uom: i.base_uom, gst: tax[i.tax_code_id] ? Number(tax[i.tax_code_id].gst_rate) : null,
      taxVerified: i.tax_status === 'verified', stock: dtBool_(i.is_stocked) ? (bal[i.id] || 0) : null, rate: price[i.id] == null ? null : price[i.id], status: i.status, archived: !!i._archived,
      type: i.item_type || (i.kind === 'service' ? 'service' : 'trading_good') };   // Drop 23.3
  }).filter(function (r) { return (!p.type || r.type === p.type) && (!q || [r.code, r.name].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; })); })
    .sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).slice(0, p.all ? 100000 : 300);
}

function apiItemGet_(p, user) {
  var out = dtItemLookups_(user);
  if (typeof dtStorageLookups_ === 'function') { out.storageLk = dtStorageLookups_(user); out.attrDefs = dtAttrDefsAll_(user); }   // Drop 9.3
  if (!p.id) { out.item = null; return out; }
  var i = Store.get('mdm.item', p.id); if (!i) throw new DtError('not_found', 'Not found');
  var sp = dtStdPrice_(user, i.id);
  var hasMoves = Store.find('purchase.stock_ledger', function (m) { return m.item_id === i.id; }).length > 0;
  out.item = dtPick_(i, ['id', 'version', 'code', 'name', 'description', 'kind', 'item_type', 'item_category_id', 'base_uom', 'sales_uom', 'hsn_sac', 'tax_code_id',
    'tax_status', 'is_stocked', 'is_sold', 'is_purchased', 'tracking', 'reorder_level', 'reorder_qty', 'floor_price', 'barcode', 'other_barcodes', 'status', 'packaging_form', 'qty_tolerance_pct', 'last_purchase_rate', 'purchase_rate']);
  out.item.inspection_required = dtBool_(i.inspection_required);
  out.item.archiveWhy = i._archived ? '' : ARCHIVE_UNITS['mdm.item'].ready(i);   // Drop 24: why Move to archive would be refused (the server's own check)
  ['is_critical', 'coa_required', 'lab_testable'].forEach(function (k) { out.item[k] = dtBool_(i[k]); });
  ['safety_stock', 'max_stock', 'stock_count_method', 'sampling_rate_pct', 'lab_sample_qty', 'catalogue_status', 'shelf_life_days', 'retest_interval_days', 'warranty_months', 'pick_rule'].forEach(function (k) { out.item[k] = i[k] === undefined || i[k] === null ? '' : i[k]; });
  out.item.tracking = i.tracking || 'none';
  out.item.purchase_uom = i.purchase_uom || ''; out.item.conversions = dtItemConvs_(i.id);   // Drop 9.2.1
  if (typeof dtStorageOut_ === 'function') { out.item.storage = dtStorageOut_(i); out.item.attributes = dtItemAttrs_(i.id); }   // Drop 9.3
  out.item.checklists = typeof dtChecklistFor_ === 'function' ? { receiving: !!dtChecklistFor_(i.id, 'receiving', new Date()), lab: !!dtChecklistFor_(i.id, 'lab', new Date()) } : {};
  out.item.rate = sp.row ? sp.row.rate : ''; out.item.mrp = sp.row ? sp.row.mrp : '';
  var tx0 = Tax.forItem(i, new Date());
  out.item.tax_follows_hsn = i.tax_follows_hsn === '' || dtBool_(i.tax_follows_hsn);
  out.item.taxNow = tx0.tc ? { id: tx0.tc.id, name: tx0.tc.name, rate: Number(tx0.tc.gst_rate || 0) } : null; out.item.taxError = tx0.error || '';
  out.item.archived = !!i._archived; out.item.createdByMe = i.created_by === user.id; out.item.taxChangedByMe = dtChangedByMe_(i, 'tax_changed_by', user); out.item.canOpen = dtBool_(i.is_stocked) && !hasMoves;
  out.item.onHand = Store.find('purchase.stock_balance', function (b) { return b.item_id === i.id; }).reduce(function (s, b) { return s + Number(b.on_hand || 0); }, 0);
  out.item.usedIn = dtItemUsedIn_(user, i.id);   // Drop 19.57
  // Drop 19.68: Supplied by (the vendors linked to the item); kept here by people who change vendors
  out.item.suppliers = user.can('mdm.vendor.view') || user.can('mdm.vendor.edit') ? dtItemSuppliers_(i.id) : null;
  out.canLinkVendors = user.can('mdm.vendor.edit'); out.enforceVendorItems = dtVendorItemsOn_(user);
  if (out.canLinkVendors) out.vendorChoices = apiVendorList_(user).filter(function (v) { return v.status !== 'blacklisted'; }).map(function (v) { return { id: v.id, name: v.name, status: v.status }; });
  return out;
}
/** Drop 19.57: the bills of material that use an item (active and draft ones), with the product, how much each makes needs and the status. */
function dtItemUsedIn_(user, itemId) {
  if (user.modules.PRD === false || !Config.has('ops.bom') || !user.can('ops.bom.view')) return null;
  var boms = {}; Store.find('ops.bom', function (b) { return b.company_id === user.companyId && (b.status === 'active' || b.status === 'draft'); }).forEach(function (b) { boms[b.id] = b; });
  return Store.find('ops.bom_line', function (l) { return l.item_id === itemId && boms[l.bom_id] && !l.deleted_at; }).map(function (l) {
    var b = boms[l.bom_id], it = Store.get('mdm.item', b.item_id) || {};
    return { bomId: b.id, product: it.name || '', makes: dtNum_(b.output_qty), uom: it.base_uom || '', qty: dtNum_(l.qty), waste: dtNum_(l.waste_pct), status: b.status, versionNo: b.version_no };
  }).sort(function (a, b) { return a.product.localeCompare(b.product); });
}

function apiItemSave_(p, user) {
  var taxOnly = !!p.id && !user.can('mdm.item.edit') && user.can('mdm.item.tax.edit');
  if (p.id ? !user.can('mdm.item.edit') && !taxOnly : !user.can('mdm.item.create')) throw new DtError('no_access', 'msg.no_access');
  // Drop 19.39: a new item named like one there already (letters and digits only, any case) is not saved until the person says so
  if (p._askSame && !p.id && !p.confirmSame && String(p.name || '').trim()) {
    var nm = function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9ऀ-ൿ]+/g, ''); }, want = nm(p.name);
    var same = want ? Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status !== 'archived' && nm(i.name) === want; }) : [];
    if (same.length) return { same: same.slice(0, 5).map(function (i) { return { id: i.id, name: i.name, code: i.code || '', status: i.status }; }) };
  }
  var errs = [], hsn = String(p.hsn_sac || '').replace(/\s/g, '');
  if (!p.name || !String(p.name).trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (!/^\d{4}(\d{2})?(\d{2})?$/.test(hsn)) errs.push({ field: 'hsn_sac', message: 'HSN/SAC is 4, 6 or 8 digits' });
  if (!p.tax_code_id) errs.push({ field: 'tax_code_id', message: 'msg.required' });
  if (!p.base_uom) errs.push({ field: 'base_uom', message: 'msg.required' });
  if (p.rate !== '' && p.rate != null && (isNaN(Number(p.rate)) || Number(p.rate) < 0)) errs.push({ field: 'rate', message: 'Enter a number' });
  if (p.floor_price && p.rate && Number(p.floor_price) > Number(p.rate)) errs.push({ field: 'floor_price', message: 'The lowest price is above the rate' });
  if (p.mrp !== '' && p.mrp != null && (isNaN(Number(p.mrp)) || Number(p.mrp) <= 0)) errs.push({ field: 'mrp', message: 'Enter a number' });
  // Drop 9.1: the most to keep is above the reorder level
  if (p.max_stock !== '' && p.max_stock != null && (isNaN(Number(p.max_stock)) || Number(p.max_stock) < 0)) errs.push({ field: 'max_stock', message: 'Enter a number' });
  else if (dtNum_(p.max_stock) > 0 && dtNum_(p.reorder_level) > 0 && dtNum_(p.max_stock) <= dtNum_(p.reorder_level)) errs.push({ field: 'max_stock', message: 'The most to keep must be above the reorder level (' + dtNum_(p.reorder_level) + ')' });
  // the HSN code's verified rate wins: an item takes it unless Accounts marks the item as an exception
  var hsnRow = Store.find('mdm.hsn_sac', function (h) { return h.code === hsn; })[0];
  var follows = p.tax_follows_hsn === undefined ? true : !!p.tax_follows_hsn;
  if (follows && hsnRow && hsnRow.tax_code_id && hsnRow.rate_status === 'verified') p.tax_code_id = hsnRow.tax_code_id;
  var tc = Store.get('mdm.tax_code', p.tax_code_id);
  if (p.tax_code_id && !tc) errs.push({ field: 'tax_code_id', message: 'Pick a GST rate from the list' });   // pass 4: an unknown rate
  if (tc && tc.valid_to && dtDay_(tc.valid_to) < dtDay_()) errs.push({ field: 'tax_code_id', message: tc.name + ' ended on ' + Utilities.formatDate(new Date(tc.valid_to), 'Asia/Kolkata', 'dd-MM-yyyy') + '; pick the current rate' });
  // MRP is printed on the pack and includes all taxes: the rate plus GST may not go above it (Legal Metrology)
  if (tc && p.mrp && p.rate && Ledger.r2(Number(p.rate) * (1 + (Number(tc.gst_rate || 0) + Number(tc.cess_rate || 0)) / 100)) > Number(p.mrp) + 0.005)
    errs.push({ field: 'mrp', message: 'The rate with GST (₹' + Ledger.r2(Number(p.rate) * (1 + Number(tc.gst_rate || 0) / 100)).toFixed(2) + ') is above the MRP' });
  // Drop 23.3: the kind of goods; kept when not sent (a tax check, an older page); a service is always 'service'
  var tOld = p.id ? Store.get('mdm.item', p.id) : null, isSvc = p.kind === 'service' || /^99/.test(hsn);
  var itemType = isSvc ? 'service' : p.item_type !== undefined && p.item_type !== '' && p.item_type !== null ? String(p.item_type) : tOld && tOld.item_type && tOld.item_type !== 'service' ? tOld.item_type : 'trading_good';
  if (!isSvc && ITEM_TYPES_.indexOf(itemType) < 0) errs.push({ field: 'item_type', message: 'Pick a type from the list' });
  // Drop 19.14: several barcodes; every one belongs to this item only
  var bOld = p.id ? Store.get('mdm.item', p.id) : null, bMain = p.barcode === undefined && bOld ? String(bOld.barcode || '') : String(p.barcode || '').trim();
  var bMore = p.other_barcodes === undefined ? (bOld ? dtItemBarcodes_({ other_barcodes: bOld.other_barcodes }) : []) : String(p.other_barcodes || '').split(/[,;\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
  ['barcode', 'other_barcodes'].forEach(function (k) { if (p[k] !== undefined && p[k] !== null && typeof p[k] !== 'string' && typeof p[k] !== 'number') { errs.push({ field: k, message: 'Enter text' }); if (k === 'barcode') bMain = ''; else bMore = []; } });   // pass 4
  var bAll = (bMain ? [bMain] : []).concat(bMore), bSeen = {};
  bAll.forEach(function (c) { if (bSeen[c]) errs.push({ field: 'other_barcodes', message: 'Barcode ' + c + ' is on this item twice' }); bSeen[c] = true; });
  if (bAll.length) Store.find('mdm.item', function (x) { return x.company_id === user.companyId && x.id !== p.id && !x.deleted_at; }).forEach(function (x) { dtItemBarcodes_(x).forEach(function (c) { if (bSeen[c]) errs.push({ field: bMain === c ? 'barcode' : 'other_barcodes', message: 'Barcode ' + c + ' is already on ' + x.name }); }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var service = p.kind === 'service' || /^99/.test(hsn);
  var res = {}, before0 = p.id ? Store.get('mdm.item', p.id) : null;
  Tx.run(p.id ? 'item_edit' : 'item_create', user, function (tx) {
    if (!hsnRow) {
      tx.insert('mdm.hsn_sac', { code: hsn, kind: service ? 'sac' : 'hsn', description: 'Added with item ' + String(p.name).trim() + ' (check the official description)', tax_code_id: p.tax_code_id, rate_status: 'proposed' });
    }
    var cat = p.item_category_id || (before0 && before0.item_category_id) || (Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId && dtNameIs_(c.name, service ? 'Services' : 'General goods'); })[0] || {}).id;
    if (!cat) throw new DtError('invalid', 'invalid', [{ field: 'item_category_id', message: 'Pick a category' }]);
    var ch = { name: String(p.name).trim(), description: p.description || '', kind: service ? 'service' : 'goods', item_type: itemType,
      item_category_id: cat, base_uom: p.base_uom, barcode: p.barcode === undefined && before0 ? (before0.barcode || '') : String(p.barcode || '').trim(), reorder_level: p.reorder_level || '', status: p.status || 'active',   // Drop 19.14: kept when not sent
      is_sold: true, is_purchased: true, is_stocked: !service && user.modules.X1 !== false };
    ch.other_barcodes = bMore.join(',');   // Drop 19.14
    var before = p.id ? Store.get('mdm.item', p.id) : null;
    var units = dtUnitsIn_(p, before);   // Drop 9.2.1: other units, Buy in and Sell in
    ch.purchase_uom = units.buy; ch.sales_uom = units.sell;
    // Drop 9.2: batches. Kept as they are unless sent; expiry dates need the EXP module.
    var trk = p.tracking !== undefined ? String(p.tracking || 'none') : before ? before.tracking || 'none' : 'none';
    if (service || ch.is_stocked === false) trk = 'none';
    if (trk === 'batch_expiry' && user.modules.EXP === false) trk = 'batch';
    if (['none', 'batch', 'batch_expiry', 'serial'].indexOf(trk) < 0 || (trk === 'serial' && user.modules.SER === false && !(before && before.tracking === 'serial'))) trk = 'none';
    if (trk === 'serial' && dtWholeOk_(p.base_uom || (before && before.base_uom), 0.5)) throw new DtError('invalid', 'invalid', [{ field: 'tracking', message: 'Serial numbers are for items counted in whole numbers' }]);
    if (before && before.tracking !== trk && (trk === 'serial' || before.tracking === 'serial') && Store.find('purchase.stock_balance', function (b) { return b.item_id === before.id && b.lot_id && dtNum_(b.on_hand) > 1e-9; }).length) throw new DtError('invalid', 'invalid', [{ field: 'tracking', message: 'Its batches or serial numbers are still in stock' }]);
    if (before && Stock.tracked(before) && trk === 'none' && Store.find('purchase.stock_balance', function (b) { return b.item_id === before.id && b.lot_id && dtNum_(b.on_hand) > 1e-9; }).length)
      throw new DtError('invalid', 'invalid', [{ field: 'tracking', message: 'Batches of this item are still in stock: it stays kept by batch' }]);
    ch.tracking = trk;
    [['shelf_life_days', 0, 36500], ['retest_interval_days', 0, 36500], ['warranty_months', 0, 600]].forEach(function (k) {
      if (p[k[0]] === undefined) { if (!before) ch[k[0]] = ''; return; }
      var v = p[k[0]] === '' || p[k[0]] == null ? '' : Math.round(Number(p[k[0]]));
      if (v !== '' && (isNaN(v) || v < k[1] || v > k[2])) throw new DtError('invalid', 'invalid', [{ field: k[0], message: 'Enter a number of days' }]);
      ch[k[0]] = v;
    });
    if (p.pick_rule !== undefined) ch.pick_rule = p.pick_rule === 'fifo' || p.pick_rule === 'fefo' ? p.pick_rule : '';
    else if (!before) ch.pick_rule = '';
    // purchase settings: kept as they are unless sent
    var BOOL_ = { inspection_required: 1, is_critical: 1, coa_required: 1, lab_testable: 1 };
    [['reorder_qty', ''], ['qty_tolerance_pct', 0], ['inspection_required', false], ['safety_stock', ''], ['is_critical', false], ['coa_required', false], ['stock_count_method', ''],
     ['lab_testable', false], ['sampling_rate_pct', ''], ['lab_sample_qty', ''], ['max_stock', '']].forEach(function (k) {
      if (p[k[0]] !== undefined) ch[k[0]] = BOOL_[k[0]] ? !!p[k[0]] : (p[k[0]] === '' ? k[1] : p[k[0]]);
      else if (!before) ch[k[0]] = k[1];
    });
    // Drop 9.3: storage conditions (a new item takes blank ones from its category)
    if (typeof dtStorageIn_ === 'function' && !service) Object.assign(ch, dtStorageIn_(p, before, before ? null : dtCatStorage_(cat)));
    if (taxOnly) ch = {};   // Accounts changes the tax and nothing else
    if (before) Object.keys(dtItemMend_(before)).forEach(function (k) { if (ch[k] === undefined) ch[k] = dtItemMend_(before)[k]; });   // Drop 17.8: blanks left by older versions
    var taxChanged = !before || before.hsn_sac !== hsn || before.tax_code_id !== p.tax_code_id;
    if (!before || user.can('mdm.item.tax.edit')) { ch.hsn_sac = hsn; ch.tax_code_id = p.tax_code_id; ch.tax_follows_hsn = user.can('mdm.item.tax.edit') ? follows : (before ? dtBool_(before.tax_follows_hsn) : true); }
    else if (taxChanged) throw new DtError('invalid', 'invalid', [{ field: 'hsn_sac', message: 'Only Accounts can change the tax of an existing item' }]);
    if (taxChanged && before) { ch.tax_status = 'proposed'; if (before.created_by !== user.id) ch.tax_changed_by = dtAddChanger_(before.tax_changed_by, user); }   // 30 Dec 2026: whoever changes the tax does not check it
    // an item following a verified HSN rate needs no separate check
    // (an item already checked and not changed keeps its check: someone outside Accounts may edit its other fields)
    if (ch.tax_follows_hsn !== false && hsnRow && hsnRow.rate_status === 'verified' && hsnRow.tax_code_id === p.tax_code_id && !(before && before.tax_status === 'verified' && !taxChanged)) { ch.tax_status = 'verified'; ch.tax_verified_by = hsnRow.rate_verified_by || user.id; ch.tax_verified_on = new Date(); ch.tax_changed_by = ''; }
    if (taxOnly) { /* price and packaging stay as they are */ } else if (p.mrp) ch.packaging_form = 'pre_packaged_labelled'; else if (before && before.packaging_form === 'pre_packaged_labelled' && p.mrp === '') ch.packaging_form = 'loose';
    if (!taxOnly && (user.can('mdm.item.floor_price.edit') || !before)) ch.floor_price = p.floor_price || '';
    if (!taxOnly && p.purchase_rate !== undefined) ch.purchase_rate = p.purchase_rate === '' || p.purchase_rate == null ? '' : Number(p.purchase_rate);
    var item;
    if (before) item = tx.update('mdm.item', before.id, ch, p.version);
    else {
      var n = Store.find('mdm.item', function (i) { return i.company_id === user.companyId; }).length + 1;
      ch.code = String(p.code || '').trim() || 'ITM-' + String(n).padStart(4, '0');
      ch.packaging_form = ch.packaging_form || p.packaging_form || 'loose'; ch.supply_nature = 'single'; ch.tax_status = ch.tax_status || 'proposed'; ch.valuation_method = 'weighted_average';
      if (ch.inspection_required === undefined) ch.inspection_required = false; if (ch.qty_tolerance_pct === undefined) ch.qty_tolerance_pct = 0;
      item = tx.insert('mdm.item', ch);
    }
    if (!taxOnly && units.list) dtUnitsWrite_(tx, item.id, units.list);
    if (!taxOnly && p.attributes && typeof dtAttrsIn_ === 'function') dtAttrsWrite_(tx, item.id, dtAttrsIn_(p.attributes, cat));   // Drop 9.3
    if (!taxOnly && p.rate !== '' && p.rate != null && (user.can('mdm.price_list_item.create') || user.can('mdm.price_list_item.edit'))) {
      var sp = dtStdPrice_(user, item.id);
      if (sp.pl) {
        var pr = { price_list_id: sp.pl.id, item_id: item.id, uom_code: p.base_uom, min_qty: 1, rate: Number(p.rate), default_discount_pct: 0, mrp: p.mrp || '' };   // the item's rate is per base unit
        if (sp.row) tx.update('mdm.price_list_item', sp.row.id, pr); else tx.insert('mdm.price_list_item', pr);
      }
    }
    res.id = item.id;
    if (typeof dtItemTaxNotice_ === 'function' && (!before || taxChanged) && (item.tax_status || ch.tax_status) !== 'verified') dtItemTaxNotice_(tx, user, { id: item.id, name: ch.name || before.name }, !before);   // Drop 17.5
  });
  return apiItemGet_({ id: res.id }, user);
}

// ---------------------------------------------------------------- Drop 9.2.1: units
/** The item's other units: [{uom, factor}] (factor = base units in one). */
function dtItemConvs_(itemId) {
  return Store.find('mdm.item_uom_conversion', function (c) { return c.item_id === itemId && dtNum_(c.factor) > 0; })
    .map(function (c) { return { uom: c.uom_code, factor: dtNum_(c.factor) }; }).sort(function (a, b) { return a.factor - b.factor; });
}
/** Base units in one `uom` of the item: 1 for the base unit (or blank), the conversion's factor, else null (not a unit of this item). */
function dtUomFactor_(item, uom) {
  if (!uom || !item || uom === item.base_uom) return 1;
  var c = Store.find('mdm.item_uom_conversion', function (x) { return x.item_id === item.id && x.uom_code === uom && dtNum_(x.factor) > 0; })[0];
  return c ? dtNum_(c.factor) : null;
}
/** A document line's factor: kept on the line; lines made before 9.2.1 count as 1. */
function dtLineF_(l) { return l && dtNum_(l.factor) > 0 ? dtNum_(l.factor) : 1; }
/** The units a document line may use for an item, base first: [{uom, factor, decimals}]. */
function dtItemUnits_(item) {
  var dec = {}; Store.all('mdm.uom').forEach(function (u) { dec[u.code] = dtNum_(u.decimals); });
  return [{ uom: item.base_uom, factor: 1, decimals: dec[item.base_uom] || 0 }].concat(dtItemConvs_(item.id).filter(function (c) { return c.uom !== item.base_uom; })
    .map(function (c) { return { uom: c.uom, factor: c.factor, decimals: dec[c.uom] || 0 }; }));
}
/** Pick the unit for a new line: the one asked for, else the default; refuses a unit the item does not have. */
function dtLineUnit_(item, asked, dflt) {
  var u = asked || dflt || item.base_uom, f = dtUomFactor_(item, u);
  if (f == null && !asked) { u = item.base_uom; f = 1; }
  if (f == null) throw new DtError('invalid', 'invalid', [{ field: 'lines', message: item.name + ': ' + u + ' is not one of its units (add it on the item: Units)' }]);
  return { uom: u, factor: f };
}
/**
 * Drop 9.2.2: a quantity given in any unit of the item, or in several at once (3 BAG + 12 KGS, for counting).
 * x: {qty, uom} or {parts: [{qty, uom}]}. Returns {base, as, uom, qty}: base in the stock unit; as = how it was given ('' when in the
 * stock unit alone); uom and qty when given in one unit. Returns null after adding errors; base null when nothing was given.
 */
/** Drop 19.14: every barcode of an item, the main one first. */
function dtItemBarcodes_(i) { return [String(i.barcode || '').trim()].concat(String(i.other_barcodes || '').split(',').map(function (x) { return x.trim(); })).filter(Boolean); }
function dtQtyIn_(item, x, field, errs) {
  var parts = Array.isArray(x.parts) ? x.parts.filter(function (p) { return p && p.qty !== '' && p.qty != null; }) : (x.qty === '' || x.qty == null ? [] : [{ qty: x.qty, uom: x.uom }]);
  if (!parts.length) return { base: null, as: '', uom: item.base_uom, qty: null };
  var base = 0, as = [], n0 = errs.length;
  parts.forEach(function (p) {
    var q = Number(p.qty), u = p.uom || item.base_uom, f = dtUomFactor_(item, u);
    if (isNaN(q) || q < 0) { errs.push({ field: field, message: item.name + ': enter a quantity' }); return; }
    if (f == null) { errs.push({ field: field, message: item.name + ': ' + u + ' is not one of its units (add it on the item: Units)' }); return; }
    if (!dtWholeOk_(u, q)) { errs.push({ field: field, message: item.name + ': ' + u + ' takes whole numbers' }); return; }
    base += q * f; as.push(dtR4_(q) + ' ' + u);
  });
  if (errs.length > n0) return null;
  var one = parts.length === 1 ? (parts[0].uom || item.base_uom) : '';
  return { base: dtR4_(base), as: one === item.base_uom ? '' : as.join(' + '), uom: one || item.base_uom, qty: one ? Number(parts[0].qty) : null };
}
/** A whole number for a counted unit. */
function dtWholeOk_(uom, qty) {
  var u = Store.find('mdm.uom', function (x) { return x.code === uom; })[0];
  return !u || dtNum_(u.decimals) > 0 || Math.abs(qty - Math.round(qty)) < 1e-9;
}
/** Read the units sent with an item save. Kept as they are when not sent. */
function dtUnitsIn_(p, before) {
  var base = p.base_uom, known = {}; Store.all('mdm.uom').forEach(function (u) { known[u.code] = u; });
  var list = null, have = {};
  if (p.conversions !== undefined) {
    list = []; var errs = [];
    dtList_(p.conversions, 'conversions').forEach(function (c, k) {
      var u = String(c.uom || '').trim(); if (!u && (c.factor === '' || c.factor == null)) return;
      var f = Number(c.factor);
      if (!known[u]) errs.push({ field: 'conv_' + k, message: 'Pick the unit' });
      else if (u === base) errs.push({ field: 'conv_' + k, message: u + ' is the base unit already' });
      else if (have[u]) errs.push({ field: 'conv_' + k, message: u + ' is on the list twice' });
      else if (!(f > 0) || f > 1e9) errs.push({ field: 'conv_' + k, message: 'How many ' + base + ' in one ' + u + '?' });
      else { have[u] = true; list.push({ uom: u, factor: Math.round(f * 1e6) / 1e6 }); }
    });
    if (errs.length) throw new DtError('invalid', 'invalid', errs);
  } else if (before) dtItemConvs_(before.id).forEach(function (c) { have[c.uom] = true; });
  var keep = function (k) { return p[k] !== undefined ? String(p[k] || '') : before ? String(before[k] || '') : ''; };
  var buy = keep('purchase_uom'), sell = keep('sales_uom');
  if (buy === base) buy = ''; if (sell === base) sell = '';
  var bad = [];
  if (buy && !have[buy]) bad.push({ field: 'purchase_uom', message: buy + ' is not on the list of units' });
  if (sell && !have[sell]) bad.push({ field: 'sales_uom', message: sell + ' is not on the list of units' });
  if (bad.length) throw new DtError('invalid', 'invalid', bad);
  return { list: list, buy: buy, sell: sell };
}
/** Write the item's unit list: change factors, add new units, take off the ones left out. */
function dtUnitsWrite_(tx, itemId, list) {
  var old = {}; Store.find('mdm.item_uom_conversion', function (c) { return c.item_id === itemId; }).forEach(function (c) { old[c.uom_code] = c; });
  list.forEach(function (c) {
    var o = old[c.uom]; delete old[c.uom];
    if (!o) tx.insert('mdm.item_uom_conversion', { item_id: itemId, uom_code: c.uom, factor: c.factor });
    else if (Math.abs(dtNum_(o.factor) - c.factor) > 1e-9) tx.update('mdm.item_uom_conversion', o.id, { factor: c.factor });
  });
  Object.keys(old).forEach(function (u) { tx.update('mdm.item_uom_conversion', old[u].id, { deleted_at: new Date() }); });
}

/** The HSN/SAC rate book: one rate per code, set by Accounts, followed by every item with that code. */
function apiHsnList_(p, user) {
  var tcs = {}; Store.all('mdm.tax_code').forEach(function (t) { tcs[t.id] = t; });
  var count = {}, exceptions = {};
  Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active'; }).forEach(function (i) {
    count[i.hsn_sac] = (count[i.hsn_sac] || 0) + 1; if (i.tax_follows_hsn !== '' && !dtBool_(i.tax_follows_hsn)) exceptions[i.hsn_sac] = (exceptions[i.hsn_sac] || 0) + 1;
  });
  var today = dtDay_(), q = String(p.q || '').toLowerCase();
  var rows = Store.all('mdm.hsn_sac').map(function (h) {
    var tc = tcs[h.tax_code_id] || {}, nx = tcs[h.next_tax_code_id];
    var ended = !!tc.valid_to && dtDay_(tc.valid_to) < today && !(nx && h.next_effective_from && dtDay_(h.next_effective_from) <= today);
    return { id: h.id, version: h.version, code: h.code, kind: h.kind, description: h.description, taxCodeId: h.tax_code_id || '', rate: tc.name || '', verified: h.rate_status === 'verified',
      ended: ended, next: nx ? { taxCodeId: nx.id, rate: nx.name, from: h.next_effective_from } : null, note: h.rate_note || '', rcm: dtBool_(h.reverse_charge), items: count[h.code] || 0, exceptions: exceptions[h.code] || 0 };
  }).filter(function (r) { return r.items > 0 || p.all; })
    .filter(function (r) { return !q || [r.code, r.description, r.rate].some(function (x) { return String(x || '').toLowerCase().indexOf(q) >= 0; }); })
    .sort(function (a, b) { return (b.ended - a.ended) || (a.verified - b.verified) || String(a.code).localeCompare(String(b.code)); });
  return { rows: rows, taxes: dtGstCodes_(user, false), canEdit: user.can('mdm.item.tax.edit') };
}
function apiHsnSave_(p, user) {
  var h = Store.find('mdm.hsn_sac', function (x) { return x.id === p.id; })[0];
  if (!h) throw new DtError('not_found', 'Not found');
  var now = Store.get('mdm.tax_code', p.tax_code_id), nx = p.next_tax_code_id ? Store.get('mdm.tax_code', p.next_tax_code_id) : null, errs = [];
  if (!now) errs.push({ field: 'tax_code_id', message: 'msg.required' });
  var from = p.next_effective_from ? dtDay_(p.next_effective_from) : null;
  if (nx && !from) errs.push({ field: 'next_effective_from', message: 'Give the date the new rate applies from' });
  // Drop 19.27: a new rate from today or earlier is the current rate now (it was refused); the same rate as now is no change
  var applied = false; if (nx && from && from <= dtDay_()) { now = nx; nx = null; from = null; applied = true; } else if (nx && now && nx.id === now.id) { nx = null; from = null; }
  if (!String(p.description || '').trim()) errs.push({ field: 'description', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var moved = 0;
  Tx.run('hsn_rate', user, function (tx) {
    tx.update('mdm.hsn_sac', h.id, Object.assign({ description: String(p.description).trim(), tax_code_id: now.id, rate_status: 'verified', rate_verified_by: user.id, rate_verified_on: new Date(),
      next_tax_code_id: nx ? nx.id : '', next_effective_from: nx ? from : '', rate_note: p.rate_note || '' }, p.reverse_charge === undefined ? {} : { reverse_charge: !!p.reverse_charge }), p.version);
    moved = dtHsnToItems_(tx, user, h.code, now.id);
  });
  var out = apiHsnList_({ q: p.code }, user); out.moved = moved; out.applied = applied;
  return out;
}
/** Drop 19.81: is the item's HSN/SAC code notified for reverse charge (the buyer pays the GST)? */
function dtHsnRcm_(code) { var h = code ? Store.find('mdm.hsn_sac', function (x) { return String(x.code) === String(code); })[0] : null; return !!h && dtBool_(h.reverse_charge); }
/** Every item following an HSN code takes its rate, verified. */
function dtHsnToItems_(tx, user, code, taxCodeId) {
  var n = 0;
  Store.find('mdm.item', function (i) { return i.hsn_sac === code && (i.tax_follows_hsn === '' || dtBool_(i.tax_follows_hsn)); }).forEach(function (i) {
    if (i.tax_code_id === taxCodeId && i.tax_status === 'verified') return;
    tx.update('mdm.item', i.id, { tax_code_id: taxCodeId, tax_status: 'verified', tax_verified_by: user.id, tax_verified_on: new Date(), tax_changed_by: '' }); n++;
  });
  return n;
}
/** Nightly: notified rates whose date has come become the current rate, and their items follow. */
function dtHsnPromote_(user) {
  var today = dtDay_(), due = Store.all('mdm.hsn_sac').filter(function (h) { return h.next_tax_code_id && h.next_effective_from && dtDay_(h.next_effective_from) <= today; });
  if (!due.length) return 0;
  Tx.run('hsn_rate_due', user, function (tx) {
    due.forEach(function (h) { tx.update('mdm.hsn_sac', h.id, { tax_code_id: h.next_tax_code_id, next_tax_code_id: '', next_effective_from: '' }); dtHsnToItems_(tx, user, h.code, h.next_tax_code_id); });
  });
  return due.length;
}
/** Drop 17.8: an item's fields a person must fill (name, stock unit, HSN/SAC, GST rate, category): the ones blank, each with its message. */
function dtItemMissing_(i) {
  var m = [], hsn = String(i.hsn_sac || '').replace(/\s/g, '');
  if (!String(i.name || '').trim()) m.push({ field: 'name', message: 'msg.required' });
  if (!i.base_uom) m.push({ field: 'base_uom', message: 'msg.required' });
  if (!/^\d{4}(\d{2})?(\d{2})?$/.test(hsn)) m.push({ field: 'hsn_sac', message: hsn ? 'HSN/SAC is 4, 6 or 8 digits' : 'msg.required' });
  if (!i.tax_code_id || !Store.get('mdm.tax_code', i.tax_code_id)) m.push({ field: 'tax_code_id', message: 'msg.required' });
  if (!i.item_category_id || !Store.get('mdm.item_category', i.item_category_id)) m.push({ field: 'item_category_id', message: 'msg.required' });
  return m;
}
/** Drop 17.8: blanks in the item's own settings (left by older versions or imports) get their usual values, so a save or a tax check never stops on them. */
function dtItemMend_(i) {
  var service = i.kind === 'service' || /^99/.test(String(i.hsn_sac || '')), d = { kind: service ? 'service' : 'goods', item_type: service ? 'service' : 'trading_good', packaging_form: 'loose', supply_nature: 'single',
    valuation_method: 'weighted_average', tracking: 'none', tax_follows_hsn: true, tax_status: 'proposed', inspection_required: false, qty_tolerance_pct: 0, is_purchased: true, is_sold: true, is_stocked: !service, status: 'active' }, ch = {};
  Object.keys(d).forEach(function (k) { if (i[k] === '' || i[k] === null || i[k] === undefined) ch[k] = d[k]; });
  return ch;
}
function apiItemVerifyTax_(p, user) {
  var i = Store.get('mdm.item', p.id); if (!i) throw new DtError('not_found', 'Not found');
  if (i.created_by === user.id) throw new DtError('sod', 'Someone other than the person who created this item must verify its tax');
  if (dtChangedByMe_(i, 'tax_changed_by', user)) throw new DtError('sod', 'You changed this item\'s tax: someone other than you must check it');
  var miss = dtItemMissing_(i); if (miss.length) throw new DtError('invalid', 'Fill in the fields marked in red and save the item before checking its tax', miss);
  var tc = Store.get('mdm.tax_code', i.tax_code_id);
  if (tc && tc.valid_to && dtDay_(tc.valid_to) < dtDay_()) throw new DtError('invalid', tc.name + ' has ended. Choose the current rate first.');
  var hsn = Store.find('mdm.hsn_sac', function (h) { return h.code === String(i.hsn_sac); })[0];
  Tx.run('item_tax_verify', user, function (tx) {
    tx.update('mdm.item', i.id, Object.assign(dtItemMend_(i), { tax_status: 'verified', tax_verified_by: user.id, tax_verified_on: new Date(), tax_changed_by: '' }), p.version);
    // the first check of an item also settles its code's rate, so later items with the same code follow it
    if (hsn && hsn.rate_status !== 'verified' && (!hsn.tax_code_id || hsn.tax_code_id === i.tax_code_id))
      tx.update('mdm.hsn_sac', hsn.id, { tax_code_id: i.tax_code_id, rate_status: 'verified', rate_verified_by: user.id, rate_verified_on: new Date() });
  });
  return apiItemGet_({ id: i.id }, user);
}

/** Opening stock: one movement per item and location, posted Dr Stock / Cr Opening balances. */
function apiItemOpening_(p, user) {
  var i = Store.get('mdm.item', p.id); if (!i) throw new DtError('not_found', 'Not found');
  if (!dtBool_(i.is_stocked)) throw new DtError('invalid', 'Services carry no stock');
  if (user.modules.X1 === false) throw new DtError('module_off', 'msg.module_off');
  var qty = Number(p.qty), cost = Number(p.unit_cost);
  if (!(qty > 0)) throw new DtError('invalid', 'invalid', [{ field: 'qty', message: 'Enter a quantity above 0' }]);
  if (!(cost >= 0)) throw new DtError('invalid', 'invalid', [{ field: 'unit_cost', message: 'Enter the cost per unit' }]);
  if (Store.find('purchase.stock_ledger', function (m) { return m.item_id === i.id; }).length) throw new DtError('invalid', 'This item already has stock movements');
  var loc = p.location_id || dtDefaultLoc_(user);
  // Drop 9.2: an item kept by batch opens with its batches: [{batch_no, mfg_date, expiry_date, qty}] adding up to the quantity
  var lots = Stock.tracked(i) ? (p.batches && p.batches.length ? p.batches : [{ batch_no: p.batch_no, mfg_date: p.mfg_date, expiry_date: p.expiry_date, qty: qty }]).filter(function (b) { return dtNum_(b.qty) > 0 || String(b.batch_no || '').trim(); }) : null;
  if (lots) {
    var errs = [], seen = {}, sum = 0;
    lots.forEach(function (b, k) {
      dtLotCheck_(user, i, b, 'batch' + k, errs, 'Batch ' + (k + 1));
      if (!(dtNum_(b.qty) > 0)) errs.push({ field: 'batch' + k, message: 'Batch ' + (k + 1) + ': enter its quantity' });
      var no = dtLotNo_(b.batch_no); if (no && seen[no]) errs.push({ field: 'batch' + k, message: 'Batch ' + no + ' is entered twice' }); seen[no] = true;
      sum += dtNum_(b.qty);
    });
    if (!lots.length) errs.push({ field: 'batch0', message: 'Enter the batch' });
    else if (Math.abs(sum - qty) > 1e-6) errs.push({ field: 'qty', message: 'The batches add up to ' + Ledger.r2(sum) + ', not ' + qty });
    if (errs.length) throw new DtError('invalid', 'invalid', errs);
  }
  Tx.run('opening_stock', user, function (tx) {
    var src = Utilities.getUuid();
    var ms = lots ? lots.map(function (b) { return { movement_type: 'opening', date: new Date(), item_id: i.id, location_id: loc, lot_id: dtLotFor_(tx, user, i, Object.assign({ date: new Date() }, b)), qty_in: dtNum_(b.qty), qty_out: 0, unit_cost: cost, source_table: 'mdm.item', source_id: i.id }; })
      : [{ movement_type: 'opening', date: new Date(), item_id: i.id, location_id: loc, qty_in: qty, qty_out: 0, unit_cost: cost, source_table: 'mdm.item', source_id: i.id }];
    var mv = Stock.move(tx, user, ms)[0];
    var value = Ledger.r2(qty * cost);
    if (value > 0) Ledger.post(tx, user, { voucherType: 'opening', date: new Date(), sourceTable: 'purchase.stock_ledger', sourceId: mv.id, narration: 'Opening stock: ' + i.name,
      lines: [{ ledger_id: Ledger.setting(user, 'ledger.stock'), debit: value }, { ledger_id: Ledger.setting(user, 'ledger.opening'), credit: value }] });
  });
  return apiItemGet_({ id: i.id }, user);
}

function apiStock_(p, user) {
  var items = {}; Store.all('mdm.item').forEach(function (i) { items[i.id] = i; });
  var locs = {}; Store.all('mdm.location').forEach(function (l) { locs[l.id] = l; });
  var q = String(p.q || '').toLowerCase();
  var day = dtDay_(), bals = Store.find('purchase.stock_balance', function (b) { return b.company_id === user.companyId && (Math.abs(dtNum_(b.on_hand)) > 1e-9 || dtNum_(b.reserved) > 1e-9 || !b.lot_id); });
  var tot = {}; bals.forEach(function (b) { tot[b.item_id] = (tot[b.item_id] || 0) + dtNum_(b.available); });   // Drop 19.60: an item is low on its stock in every place together
  var low = function (i) { return i.reorder_level !== '' && i.reorder_level != null && (tot[i.id] || 0) <= dtNum_(i.reorder_level); };
  return bals.map(function (b) {
    var i = items[b.item_id] || {}, lot = b.lot_id ? Store.get('purchase.stock_lot', b.lot_id) : null;
    return { item: i.name, code: i.code, uom: i.base_uom, location: (locs[b.location_id] || {}).name, onHand: Number(b.on_hand), reserved: Number(b.reserved), available: Number(b.available),
      batch: lot ? lot.lot_no : '', lotId: lot ? lot.id : '', expiry: lot && lot.expiry_date ? dtYmd_(lot.expiry_date) : '', usable: Stock.lotUsable(b.lot_id, day), lotStatus: lot ? lot.status : '',
      value: user.can('fin.journal_entry.view') ? Number(b.value) : null, low: low(i), total: Ledger.r2(tot[b.item_id] || 0), reorderAt: i.reorder_level === '' || i.reorder_level == null ? null : dtNum_(i.reorder_level),
      type: i.item_type || 'trading_good' };   // Drop 23.3
  }).filter(function (r) { return (!q || String(r.item + ' ' + r.code).toLowerCase().indexOf(q) >= 0) && (!p.low || r.low) && (!p.type || r.type === p.type); })
    .sort(function (a, b) { return String(a.item).localeCompare(String(b.item)); });
}
