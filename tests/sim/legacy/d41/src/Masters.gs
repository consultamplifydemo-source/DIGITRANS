/**
 * DigiTrans — masters: parties (customers and vendors), items, opening stock, stock view.
 */
var MASTER_ACTIONS = {
  'parties.list': { p: 'mdm.party.view', fn: apiParties_ },
  'parties.get': { p: 'mdm.party.view', fn: apiPartyGet_ },
  'parties.check': { p: 'mdm.party.create', fn: apiPartyCheck_ },
  'parties.save': { p: 'mdm.party.view', fn: apiPartySave_ },        // finer checks inside: party, customer, vendor and finance rights
  'parties.verify': { p: 'mdm.party.verify', fn: apiPartyVerify_ },
  'items.list': { p: 'mdm.item.view', fn: apiItems_ },
  'items.get': { p: 'mdm.item.view', fn: apiItemGet_ },
  'items.save': { p: 'mdm.item.create', fn: apiItemSave_ },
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
    return { id: x.id, name: x.name, phone: x.primary_phone, email: x.primary_email, gstin: x.gstin, city: a.city, country: a.country_code && a.country_code !== 'IN' ? (countries[a.country_code] || {}).name : '',
      isCustomer: !!c, isVendor: !!v, customerId: c ? c.id : null, vendorId: v ? v.id : null, credit: c ? c.credit_status : '', verified: x.verification === 'verified', due: Ledger.r2(open[x.id] || 0) };
  }).filter(function (r) {
    if (role === 'customer' && !r.isCustomer) return false;
    if (role === 'vendor' && !r.isVendor) return false;
    return !q || [r.name, r.phone, r.email, r.gstin, r.city, r.country].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; });
  }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).slice(0, 200);
}

function dtPartyLookups_(user) {
  var mods = user.modules || {};
  var col = function (t, n) { return (Config.table(t).cols.filter(function (x) { return x.n === n; })[0] || { ch: '' }).ch.split(',').filter(String); };
  return {
    countries: Store.find('mdm.country', function (c) { return dtBool_(c.is_active); }).map(function (c) { return { code: c.code, name: c.name, dial: c.dial_code, min: Number(c.phone_min_digits), max: Number(c.phone_max_digits) }; })
      .sort(function (a, b) { return a.code === 'IN' ? -1 : b.code === 'IN' ? 1 : a.name.localeCompare(b.name); }),
    states: Store.all('mdm.gst_state').filter(function (s) { return Number(s.code) < 90; }).map(function (s) { return { code: s.code, name: s.name }; }),
    categories: Store.find('mdm.business_category', function (b) { return b.company_id === user.companyId && dtBool_(b.is_active); })
      .sort(function (a, b) { return a.sort_order - b.sort_order; }).map(function (b) { return { id: b.id, group: b.group_name, name: b.name }; }),
    partyTypes: col('mdm.party', 'party_type'), msme: col('mdm.party', 'msme_category'), gstReg: col('mdm.party', 'gst_registration'),
    segments: col('mdm.customer', 'segment'), customerStatus: col('mdm.customer', 'status'), creditStatus: col('mdm.customer', 'credit_status'),
    vendorCategories: col('mdm.vendor', 'vendor_category'), vendorStatus: col('mdm.vendor', 'status'), labels: col('mdm.party_contact_point', 'label'),
    terms: Store.find('mdm.payment_term', function (t) { return t.company_id === user.companyId; }).map(function (t) { return { id: t.id, name: t.name }; }),
    priceLists: Store.find('mdm.price_list', function (t) { return t.company_id === user.companyId; }).map(function (t) { return { id: t.id, name: t.name }; }),
    salespeople: Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.status === 'active'; }).map(function (e) { return { id: e.id, name: e.display_name }; }),
    can: {
      customer: mods.C3 !== false && (user.can('mdm.customer.create') || user.can('mdm.customer.edit')),
      vendor: mods.C4 !== false && (user.can('mdm.vendor.create') || user.can('mdm.vendor.edit')),
      customerModule: mods.C3 !== false, vendorModule: mods.C4 !== false,
      party: user.can('mdm.party.edit'), create: user.can('mdm.party.create'),
      credit: user.can('mdm.customer.credit.edit'), vendorAccounts: user.can('mdm.vendor.accounts.edit'), verify: user.can('mdm.party.verify')
    }
  };
}

function apiPartyGet_(p, user) {
  var out = p.noLookups ? {} : dtPartyLookups_(user);
  var id = p.id;
  if (!id && p.customerId) id = (Store.get('mdm.customer', p.customerId) || {}).party_id;
  if (!id) { out.party = null; return out; }
  var pt = Store.get('mdm.party', id); if (!pt) throw new DtError('not_found', 'Not found');
  var bill = Store.find('mdm.party_address', function (a) { return a.party_id === pt.id && (a.address_kind === 'billing' || a.address_kind === 'registered'); })[0] || {};
  var ship = Store.find('mdm.party_address', function (a) { return a.party_id === pt.id && a.address_kind === 'shipping'; });
  var contact = Store.find('mdm.party_contact', function (x) { return x.party_id === pt.id && dtBool_(x.is_primary); })[0] || {};
  var points = Store.find('mdm.party_contact_point', function (x) { return x.party_id === pt.id; });
  var mine = function (x) { return dtPick_(x, ['id', 'version', 'channel', 'label', 'country_code', 'value', 'e164', 'has_whatsapp', 'is_primary']); };
  var c = Store.find('mdm.customer', function (k) { return k.party_id === pt.id; })[0], v = Store.find('mdm.vendor', function (k) { return k.party_id === pt.id; })[0];
  out.party = {
    id: pt.id, version: pt.version, name: pt.name, legal_name: pt.legal_name, party_type: pt.party_type, business_category_id: pt.business_category_id,
    gst_registration: pt.gst_registration, gstin: pt.gstin, pan: pt.pan_last4 ? '******' + pt.pan_last4 : '', msme_category: pt.msme_category, udyam_no: pt.udyam_no,
    verification: pt.verification, createdByMe: pt.created_by === user.id, phone: pt.primary_phone, email: pt.primary_email,
    address: dtPick_(bill, ['id', 'version', 'country_code', 'address_line1', 'address_line2', 'city', 'district', 'state_code', 'region', 'pin_code']),
    shipping: ship.map(function (a) { return dtPick_(a, ['id', 'label', 'country_code', 'address_line1', 'city', 'state_code', 'region', 'pin_code', 'is_default']); }),
    points: points.filter(function (x) { return !x.party_contact_id; }).map(mine),
    contact: contact.id ? { id: contact.id, version: contact.version, name: contact.name, designation: contact.designation,
      mobile: mine(points.filter(function (x) { return x.party_contact_id === contact.id && x.channel !== 'email'; })[0] || {}),
      email: mine(points.filter(function (x) { return x.party_contact_id === contact.id && x.channel === 'email'; })[0] || {}) } : null,
    customer: c ? { id: c.id, version: c.version, segment: c.segment, salesperson_employee_id: c.salesperson_employee_id, price_list_id: c.price_list_id, status: c.status,
      credit_limit: c.credit_limit, payment_term_id: c.payment_term_id, credit_status: c.credit_status } : null,
    vendor: v ? { id: v.id, version: v.version, vendor_category: v.vendor_category, status: v.status, payment_term_id: v.payment_term_id, tds_section: v.tds_section } : null
  };
  return out;
}

/** Parties that may be the same: same GSTIN, PAN, phone (+international form) or email. */
function apiPartyCheck_(p, user) {
  var gst = String(p.gstin || '').toUpperCase().trim(), pan = String(p.pan || '').toUpperCase().trim();
  if (!pan && GSTIN_RE.test(gst)) pan = gst.substr(2, 10);
  var panH = pan && PAN_RE.test(pan) ? dtKeyHash_(pan) : null;
  var phones = (p.e164 || []).filter(String), mails = (p.emails || []).map(function (m) { return String(m).toLowerCase(); }).filter(String);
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
  if (p.id && !before) throw new DtError('not_found', 'Not found');
  var L = dtPartyLookups_(user), countries = dtCountries_(), errs = [];
  var oldC = before ? Store.find('mdm.customer', function (k) { return k.party_id === before.id; })[0] : null;
  var oldV = before ? Store.find('mdm.vendor', function (k) { return k.party_id === before.id; })[0] : null;
  var wantC = !!p.isCustomer || !!oldC, wantV = !!p.isVendor || !!oldV;
  // Finance-only edits: credit fields of a customer, payment fields of a vendor
  var mayParty = !before ? user.can('mdm.party.create') : (user.can('mdm.party.edit') || (oldC && user.can('mdm.customer.edit')) || (oldV && user.can('mdm.vendor.edit')));
  if (before && !mayParty) {
    if (!(L.can.credit && oldC) && !(L.can.vendorAccounts && oldV)) throw new DtError('no_access', 'msg.no_access');
    return dtPartyFinance_(p, user, oldC, oldV, L);
  }
  if (!mayParty) throw new DtError('no_access', 'msg.no_access');
  if (!wantC && !wantV) errs.push({ field: 'roles', message: 'msg.pick_role' });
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
  var reg = !india ? 'overseas' : gst ? (['regular', 'composition', 'sez'].indexOf(p.gst_registration) >= 0 ? p.gst_registration : 'regular') : (p.party_type === 'individual' ? 'consumer' : 'unregistered');

  // address
  if (!a.address_line1) errs.push({ field: 'address_line1', message: 'msg.required' });
  if (!a.city) errs.push({ field: 'city', message: 'msg.required' });
  if (india) {
    if (!a.state_code) errs.push({ field: 'state_code', message: 'msg.required' });
    if (!/^\d{6}$/.test(String(a.pin_code || ''))) errs.push({ field: 'pin_code', message: '6 digits' });
  } else if (a.pin_code && !/^[A-Za-z0-9 \-]{2,10}$/.test(String(a.pin_code))) errs.push({ field: 'pin_code', message: 'Check the postal code' });

  // phones and emails
  var points = (p.points || []).filter(function (x) { return !x.remove && String(x.value || '').trim(); }).map(function (x, i) {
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

  // contact person
  var ct = p.contact && String(p.contact.name || '').trim() ? p.contact : null, ctMobile = null, ctEmail = null;
  if (ct) {
    if (ct.mobile && String(ct.mobile.value || '').trim()) {
      var cm = dtIntlPhone_(String(ct.mobile.country_code || country).toUpperCase(), ct.mobile.value, countries);
      if (cm.error) errs.push({ field: 'contact_mobile', message: cm.error }); else ctMobile = { country_code: String(ct.mobile.country_code || country).toUpperCase(), value: cm.value, e164: cm.e164 };
    }
    if (ct.email && String(ct.email.value || '').trim()) {
      ctEmail = String(ct.email.value).trim().toLowerCase();
      if (!EMAIL_RE.test(ctEmail)) errs.push({ field: 'contact_email', message: 'Check the email address' });
    }
  }
  // roles
  var c = p.customer || {}, v = p.vendor || {};
  if (wantC && c.segment && L.segments.indexOf(c.segment) < 0) errs.push({ field: 'segment', message: 'Pick one of the listed values' });
  if (p.isVendor && !oldV && L.vendorCategories.indexOf(v.vendor_category) < 0) errs.push({ field: 'vendor_category', message: 'msg.required' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);

  if (!before && !p.linkPartyId && !p.ignoreDuplicates) {
    var dups = apiPartyCheck_({ gstin: gst, pan: pan, e164: points.map(function (x) { return x.e164; }).concat(ctMobile ? [ctMobile.e164] : []),
      emails: points.filter(function (x) { return x.channel === 'email'; }).map(function (x) { return x.value; }) }, user);
    if (dups.length) return { duplicates: dups };
  }
  var immediate = Store.find('mdm.payment_term', function (t) { return t.company_id === user.companyId && Number(t.days) === 0; })[0];
  var primaryPhone = points.filter(function (x) { return x.channel !== 'email' && x.is_primary; })[0], primaryMail = points.filter(function (x) { return x.channel === 'email' && x.is_primary; })[0];
  var res = {};
  Tx.run(before ? 'party_edit' : 'party_create', user, function (tx) {
    var ch = { name: String(p.name).trim(), legal_name: p.legal_name || '', party_type: p.party_type || 'proprietorship', business_category_id: p.business_category_id,
      gst_registration: reg, gstin: gst, msme_category: L.msme.indexOf(p.msme_category) >= 0 ? p.msme_category : 'none', udyam_no: p.udyam_no || '',
      primary_phone: primaryPhone ? primaryPhone.e164 : '', primary_email: primaryMail ? primaryMail.value : '' };
    if (pan) { ch.pan = Crypto.enc(pan); ch.pan_last4 = pan.slice(-4); ch.pan_hash = dtKeyHash_(pan); }
    var party;
    if (before) {
      if (before.verification === 'verified' && (before.gstin !== gst || (pan && before.pan_hash !== ch.pan_hash) || before.name !== ch.name)) ch.verification = 'unverified';
      if (!user.can('mdm.party.edit')) ch = dtPick_(ch, ['primary_phone', 'primary_email', 'business_category_id']);   // identity stays with Accounts and Sales managers
      party = tx.update('mdm.party', before.id, ch, p.version);
      party.id = before.id;
    } else {
      ch.verification = 'unverified'; ch.is_customer = false; ch.is_vendor = false; ch.status = 'active';
      party = tx.insert('mdm.party', ch);
    }
    var addr = { party_id: party.id, address_kind: 'billing', country_code: country, address_line1: a.address_line1, address_line2: a.address_line2 || '', city: a.city,
      district: a.district || '', state_code: india ? a.state_code : '', region: india ? '' : (a.region || ''), pin_code: String(a.pin_code || '').toUpperCase(), gstin: '', is_default: true };
    if (a.id) tx.update('mdm.party_address', a.id, addr, a.version); else tx.insert('mdm.party_address', addr);
    // phones and emails: keep, change, add, remove
    var keep = {};
    points.forEach(function (x) {
      var row = { party_id: party.id, party_contact_id: '', channel: x.channel, label: x.label, country_code: x.country_code, value: x.value, e164: x.e164, has_whatsapp: x.has_whatsapp, is_primary: x.is_primary };
      if (x.id) { tx.update('mdm.party_contact_point', x.id, row); keep[x.id] = true; } else tx.insert('mdm.party_contact_point', row);
    });
    if (before) Store.find('mdm.party_contact_point', function (x) { return x.party_id === party.id && !x.party_contact_id && !keep[x.id]; })
      .forEach(function (x) { tx.update('mdm.party_contact_point', x.id, { deleted_at: new Date() }); });
    // contact person
    if (ct) {
      var cRow = { party_id: party.id, name: String(ct.name).trim(), designation: ct.designation || '', purpose: 'general', is_primary: true };
      var cid = ct.id; if (cid) tx.update('mdm.party_contact', cid, cRow, ct.version); else cid = tx.insert('mdm.party_contact', cRow).id;
      [['mobile', ctMobile], ['email', ctEmail]].forEach(function (k) {
        var old = Store.find('mdm.party_contact_point', function (x) { return x.party_contact_id === cid && (k[0] === 'email' ? x.channel === 'email' : x.channel !== 'email'); })[0];
        if (!k[1]) { if (old) tx.update('mdm.party_contact_point', old.id, { deleted_at: new Date() }); return; }
        var row = k[0] === 'email' ? { channel: 'email', value: k[1], country_code: '', e164: '' } : { channel: 'mobile', value: k[1].value, country_code: k[1].country_code, e164: k[1].e164 };
        Object.assign(row, { party_id: party.id, party_contact_id: cid, label: 'personal', has_whatsapp: false, is_primary: false });
        if (old) tx.update('mdm.party_contact_point', old.id, row); else tx.insert('mdm.party_contact_point', row);
      });
    }
    // customer role
    if (wantC && (oldC || p.isCustomer)) {
      var cc = { segment: c.segment || (oldC && oldC.segment) || (india ? 'retailer' : 'overseas_buyer'), salesperson_employee_id: c.salesperson_employee_id || '', price_list_id: c.price_list_id || '', status: L.customerStatus.indexOf(c.status) >= 0 ? c.status : 'active' };
      if (L.can.credit) { cc.credit_limit = Number(c.credit_limit || 0); cc.credit_status = L.creditStatus.indexOf(c.credit_status) >= 0 ? c.credit_status : 'open'; if (c.payment_term_id) cc.payment_term_id = c.payment_term_id; }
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
      var vv = { vendor_category: L.vendorCategories.indexOf(v.vendor_category) >= 0 ? v.vendor_category : (oldV && oldV.vendor_category), status: L.vendorStatus.indexOf(v.status) >= 0 ? v.status : 'active' };
      if (L.can.vendorAccounts) { if (v.payment_term_id) vv.payment_term_id = v.payment_term_id; vv.tds_section = v.tds_section || ''; }
      if (oldV) { if (user.can('mdm.vendor.edit') || L.can.vendorAccounts) tx.update('mdm.vendor', oldV.id, vv, v.version); }
      else {
        vv.party_id = party.id; vv.since = new Date(); vv.payment_term_id = vv.payment_term_id || (immediate && immediate.id);
        vv.payable_ledger_id = Ledger.setting(user, 'ledger.payable_control');
        tx.insert('mdm.vendor', vv);
        tx.update('mdm.party', party.id, { is_vendor: true });
      }
    }
    res.id = party.id;
  });
  return apiPartyGet_({ id: res.id }, user);
}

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
      if (c.payment_term_id) ch.payment_term_id = c.payment_term_id;
      tx.update('mdm.customer', oldC.id, ch, c.version);
    }
    if (oldV && L.can.vendorAccounts) {
      var vh = { tds_section: v.tds_section || '' }; if (v.payment_term_id) vh.payment_term_id = v.payment_term_id;
      tx.update('mdm.vendor', oldV.id, vh, v.version);
    }
  });
  return apiPartyGet_({ id: p.id }, user);
}

function apiPartyVerify_(p, user) {
  var pt = Store.get('mdm.party', p.id);
  if (!pt) throw new DtError('not_found', 'Not found');
  if (pt.created_by === user.id) throw new DtError('sod', 'Someone other than the person who created this party must verify it');
  Tx.run('party_verify', user, function (tx) { tx.update('mdm.party', pt.id, { verification: 'verified', verified_by: user.id, verified_on: new Date() }, p.version); });
  return apiPartyGet_({ id: p.id }, user);
}

// ---------------------------------------------------------------- items
function dtItemLookups_(user) {
  return {
    uoms: Store.all('mdm.uom').map(function (u) { return { code: u.code, name: u.name }; }),
    categories: Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }).map(function (c) { return { id: c.id, name: c.name }; }),
    taxes: Store.find('mdm.tax_code', function (t) { return t.company_id === user.companyId && (t.kind === 'gst' || t.kind === 'gst_nil' || t.kind === 'gst_exempt'); })
      .map(function (t) { return { id: t.id, name: t.name, rate: Number(t.gst_rate || 0) }; }).sort(function (a, b) { return a.rate - b.rate; }),
    locations: Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtBool_(l.holds_stock); }).map(function (l) { return { id: l.id, name: l.name }; }),
    stockOn: user.modules.X1 !== false, canTax: user.can('mdm.item.tax.edit'), canFloor: user.can('mdm.item.floor_price.edit'),
    canPrice: user.can('mdm.price_list_item.create') || user.can('mdm.price_list_item.edit'), canEdit: user.can('mdm.item.edit')
  };
}
function dtStdPrice_(user, itemId) {
  var pl = Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId; })[0];
  if (!pl) return { pl: null, row: null };
  return { pl: pl, row: Store.find('mdm.price_list_item', function (x) { return x.price_list_id === pl.id && x.item_id === itemId && Number(x.min_qty) <= 1; })[0] || null };
}

function apiItems_(p, user) {
  var q = String(p.q || '').toLowerCase().trim();
  var bal = {}; Store.all('purchase.stock_balance').forEach(function (b) { bal[b.item_id] = (bal[b.item_id] || 0) + Number(b.on_hand || 0); });
  var tax = {}; Store.all('mdm.tax_code').forEach(function (t) { tax[t.id] = t; });
  var pl = Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId; })[0];
  var price = {}; if (pl) Store.find('mdm.price_list_item', function (x) { return x.price_list_id === pl.id; }).forEach(function (x) { price[x.item_id] = Number(x.rate); });
  return Store.find('mdm.item', function (i) { return i.company_id === user.companyId; }).map(function (i) {
    return { id: i.id, code: i.code, name: i.name, kind: i.kind, uom: i.base_uom, gst: tax[i.tax_code_id] ? Number(tax[i.tax_code_id].gst_rate) : null,
      taxVerified: i.tax_status === 'verified', stock: dtBool_(i.is_stocked) ? (bal[i.id] || 0) : null, rate: price[i.id] == null ? null : price[i.id], status: i.status };
  }).filter(function (r) { return !q || [r.code, r.name].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; }); })
    .sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).slice(0, 300);
}

function apiItemGet_(p, user) {
  var out = dtItemLookups_(user);
  if (!p.id) { out.item = null; return out; }
  var i = Store.get('mdm.item', p.id); if (!i) throw new DtError('not_found', 'Not found');
  var sp = dtStdPrice_(user, i.id);
  var hasMoves = Store.find('purchase.stock_ledger', function (m) { return m.item_id === i.id; }).length > 0;
  out.item = dtPick_(i, ['id', 'version', 'code', 'name', 'description', 'kind', 'item_type', 'item_category_id', 'base_uom', 'sales_uom', 'hsn_sac', 'tax_code_id',
    'tax_status', 'is_stocked', 'is_sold', 'is_purchased', 'tracking', 'reorder_level', 'floor_price', 'barcode', 'status']);
  out.item.rate = sp.row ? sp.row.rate : ''; out.item.mrp = sp.row ? sp.row.mrp : '';
  out.item.createdByMe = i.created_by === user.id; out.item.canOpen = dtBool_(i.is_stocked) && !hasMoves;
  out.item.onHand = Store.find('purchase.stock_balance', function (b) { return b.item_id === i.id; }).reduce(function (s, b) { return s + Number(b.on_hand || 0); }, 0);
  return out;
}

function apiItemSave_(p, user) {
  if (p.id && !user.can('mdm.item.edit')) throw new DtError('no_access', 'msg.no_access');
  var errs = [], hsn = String(p.hsn_sac || '').replace(/\s/g, '');
  if (!p.name || !String(p.name).trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (!/^\d{4}(\d{2})?(\d{2})?$/.test(hsn)) errs.push({ field: 'hsn_sac', message: 'HSN/SAC is 4, 6 or 8 digits' });
  if (!p.tax_code_id) errs.push({ field: 'tax_code_id', message: 'msg.required' });
  if (!p.base_uom) errs.push({ field: 'base_uom', message: 'msg.required' });
  if (p.rate !== '' && p.rate != null && (isNaN(Number(p.rate)) || Number(p.rate) < 0)) errs.push({ field: 'rate', message: 'Enter a number' });
  if (p.floor_price && p.rate && Number(p.floor_price) > Number(p.rate)) errs.push({ field: 'floor_price', message: 'Floor price is above the sale rate' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var service = p.kind === 'service' || /^99/.test(hsn);
  var res = {};
  Tx.run(p.id ? 'item_edit' : 'item_create', user, function (tx) {
    if (!Store.find('mdm.hsn_sac', function (h) { return h.code === hsn; }).length) {
      tx.insert('mdm.hsn_sac', { code: hsn, kind: service ? 'sac' : 'hsn', description: 'Added with item ' + String(p.name).trim() + ' (check the official description)', suggested_tax_code_id: p.tax_code_id });
    }
    var cat = p.item_category_id || (Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId && c.name === (service ? 'Services' : 'General goods'); })[0] || {}).id;
    var ch = { name: String(p.name).trim(), description: p.description || '', kind: service ? 'service' : 'goods', item_type: service ? 'service' : (p.item_type || 'trading_good'),
      item_category_id: cat, base_uom: p.base_uom, sales_uom: p.sales_uom || '', barcode: p.barcode || '', reorder_level: p.reorder_level || '', status: p.status || 'active',
      is_sold: true, is_purchased: !service, is_stocked: !service && user.modules.X1 !== false, tracking: 'none' };
    var before = p.id ? Store.get('mdm.item', p.id) : null;
    var taxChanged = !before || before.hsn_sac !== hsn || before.tax_code_id !== p.tax_code_id;
    if (!before || user.can('mdm.item.tax.edit')) { ch.hsn_sac = hsn; ch.tax_code_id = p.tax_code_id; }
    else if (taxChanged) throw new DtError('invalid', 'invalid', [{ field: 'hsn_sac', message: 'Only Accounts can change the tax of an existing item' }]);
    if (taxChanged && before) ch.tax_status = 'proposed';
    if (user.can('mdm.item.floor_price.edit') || !before) ch.floor_price = p.floor_price || '';
    var item;
    if (before) item = tx.update('mdm.item', before.id, ch, p.version);
    else {
      var n = Store.find('mdm.item', function (i) { return i.company_id === user.companyId; }).length + 1;
      ch.code = String(p.code || '').trim() || 'ITM-' + String(n).padStart(4, '0');
      ch.packaging_form = p.packaging_form || 'loose'; ch.supply_nature = 'single'; ch.tax_status = 'proposed'; ch.valuation_method = 'weighted_average';
      ch.inspection_required = false; ch.qty_tolerance_pct = 0;
      item = tx.insert('mdm.item', ch);
    }
    if (p.rate !== '' && p.rate != null && (user.can('mdm.price_list_item.create') || user.can('mdm.price_list_item.edit'))) {
      var sp = dtStdPrice_(user, item.id);
      if (sp.pl) {
        var pr = { price_list_id: sp.pl.id, item_id: item.id, uom_code: p.sales_uom || p.base_uom, min_qty: 1, rate: Number(p.rate), default_discount_pct: 0, mrp: p.mrp || '' };
        if (sp.row) tx.update('mdm.price_list_item', sp.row.id, pr); else tx.insert('mdm.price_list_item', pr);
      }
    }
    res.id = item.id;
  });
  return apiItemGet_({ id: res.id }, user);
}

function apiItemVerifyTax_(p, user) {
  var i = Store.get('mdm.item', p.id); if (!i) throw new DtError('not_found', 'Not found');
  if (i.created_by === user.id) throw new DtError('sod', 'Someone other than the person who created this item must verify its tax');
  Tx.run('item_tax_verify', user, function (tx) { tx.update('mdm.item', i.id, { tax_status: 'verified', tax_verified_by: user.id, tax_verified_on: new Date() }, p.version); });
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
  var loc = p.location_id || (Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtBool_(l.holds_stock); })[0] || {}).id;
  Tx.run('opening_stock', user, function (tx) {
    var src = Utilities.getUuid();
    var mv = Stock.move(tx, user, [{ movement_type: 'opening', date: new Date(), item_id: i.id, location_id: loc, qty_in: qty, qty_out: 0, unit_cost: cost, source_table: 'mdm.item', source_id: i.id }])[0];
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
  return Store.find('purchase.stock_balance', function (b) { return b.company_id === user.companyId; }).map(function (b) {
    var i = items[b.item_id] || {};
    return { item: i.name, code: i.code, uom: i.base_uom, location: (locs[b.location_id] || {}).name, onHand: Number(b.on_hand), reserved: Number(b.reserved), available: Number(b.available),
      value: user.can('fin.journal_entry.view') ? Number(b.value) : null, low: i.reorder_level !== '' && Number(b.available) <= Number(i.reorder_level) };
  }).filter(function (r) { return !q || String(r.item + ' ' + r.code).toLowerCase().indexOf(q) >= 0; })
    .sort(function (a, b) { return String(a.item).localeCompare(String(b.item)); });
}
