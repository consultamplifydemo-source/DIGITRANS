/**
 * DigiTrans — Drop 3: customers, items, opening stock, stock view.
 */
var MASTER_ACTIONS = {
  'customers.list': { p: 'mdm.customer.view', fn: apiCustomers_ },
  'customers.get': { p: 'mdm.customer.view', fn: apiCustomerGet_ },
  'customers.check': { p: 'mdm.party.create', fn: apiCustomerCheck_ },
  'customers.save': { p: 'mdm.customer.view', fn: apiCustomerSave_ },
  'customers.verify': { p: 'mdm.party.verify', fn: apiCustomerVerify_ },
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
function dtPhone_(p) { var d = String(p || '').replace(/\D/g, ''); return d.length > 10 ? d.slice(-10) : d; }
function dtPick_(o, keys) { var out = {}; keys.forEach(function (k) { if (o && o[k] !== undefined) out[k] = o[k]; }); return out; }

// ---------------------------------------------------------------- customers
function apiCustomers_(p, user) {
  var q = String(p.q || '').toLowerCase().trim();
  var parties = {}; Store.all('mdm.party').forEach(function (x) { parties[x.id] = x; });
  var addr = {}; Store.find('mdm.party_address', function (a) { return dtBool_(a.is_default) && (a.address_kind === 'billing' || a.address_kind === 'registered'); }).forEach(function (a) { addr[a.party_id] = a; });
  var open = {}; Store.find('fin.open_item', function (o) { return o.side === 'receivable' && o.status !== 'settled'; }).forEach(function (o) { open[o.party_id] = (open[o.party_id] || 0) + Number(o.balance || 0); });
  return Store.find('mdm.customer', function (c) { return c.company_id === user.companyId; }).map(function (c) {
    var pt = parties[c.party_id] || {}, a = addr[c.party_id] || {};
    return { id: c.id, partyId: c.party_id, name: pt.name, phone: pt.primary_phone, gstin: pt.gstin, city: a.city, status: c.status,
      credit: c.credit_status, verified: pt.verification === 'verified', due: Ledger.r2(open[c.party_id] || 0) };
  }).filter(function (r) {
    return !q || [r.name, r.phone, r.gstin, r.city].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; });
  }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).slice(0, 200);
}

function dtCustomerLookups_(user) {
  return {
    states: Store.all('mdm.gst_state').map(function (s) { return { code: s.code, name: s.name }; }),
    terms: Store.find('mdm.payment_term', function (t) { return t.company_id === user.companyId; }).map(function (t) { return { id: t.id, name: t.name }; }),
    segments: String(Config.setting(user.companyId, 'customer.segments', 'retail,wholesale,institutional')).split(','),
    priceLists: Store.find('mdm.price_list', function (t) { return t.company_id === user.companyId; }).map(function (t) { return { id: t.id, name: t.name }; }),
    salespeople: Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.status === 'active'; }).map(function (e) { return { id: e.id, name: e.display_name }; }),
    canCredit: user.can('mdm.customer.credit.edit'), canVerify: user.can('mdm.party.verify'), canEdit: user.can('mdm.customer.edit')
  };
}

function apiCustomerGet_(p, user) {
  var out = dtCustomerLookups_(user);
  if (!p.id) { out.customer = null; return out; }
  var c = Store.get('mdm.customer', p.id); if (!c) throw new DtError('not_found', 'Not found');
  var pt = Store.get('mdm.party', c.party_id);
  var bill = Store.find('mdm.party_address', function (a) { return a.party_id === pt.id && (a.address_kind === 'billing' || a.address_kind === 'registered'); })[0] || {};
  var ship = Store.find('mdm.party_address', function (a) { return a.party_id === pt.id && a.address_kind === 'shipping'; });
  var contact = Store.find('mdm.party_contact', function (x) { return x.party_id === pt.id && dtBool_(x.is_primary); })[0] || {};
  out.customer = {
    id: c.id, version: c.version, partyId: pt.id, partyVersion: pt.version, name: pt.name, legal_name: pt.legal_name, party_type: pt.party_type,
    gst_registration: pt.gst_registration, gstin: pt.gstin, pan: pt.pan_last4 ? '******' + pt.pan_last4 : '', phone: pt.primary_phone, email: pt.primary_email,
    msme_category: pt.msme_category, verification: pt.verification, createdByMe: pt.created_by === user.id,
    address: dtPick_(bill, ['id', 'version', 'address_line1', 'address_line2', 'city', 'district', 'state_code', 'pin_code']),
    shipping: ship.map(function (a) { return dtPick_(a, ['id', 'label', 'address_line1', 'city', 'state_code', 'pin_code', 'is_default']); }),
    contact: dtPick_(contact, ['id', 'version', 'name', 'phone', 'email']),
    segment: c.segment, salesperson_employee_id: c.salesperson_employee_id, price_list_id: c.price_list_id, status: c.status,
    credit_limit: c.credit_limit, payment_term_id: c.payment_term_id, credit_status: c.credit_status
  };
  return out;
}

/** Duplicate check before a party is created: same GSTIN, PAN or phone. */
function apiCustomerCheck_(p, user) {
  var gst = String(p.gstin || '').toUpperCase().trim(), pan = String(p.pan || '').toUpperCase().trim(), ph = dtPhone_(p.phone);
  if (!pan && GSTIN_RE.test(gst)) pan = gst.substr(2, 10);
  var ph_ = pan ? dtKeyHash_(pan) : null;
  return Store.find('mdm.party', function (x) {
    if (x.company_id !== user.companyId || x.id === p.partyId) return false;
    return (gst && x.gstin === gst) || (ph_ && x.pan_hash === ph_) || (ph && dtPhone_(x.primary_phone) === ph);
  }).map(function (x) {
    var c = Store.find('mdm.customer', function (k) { return k.party_id === x.id; })[0];
    return { partyId: x.id, name: x.name, phone: x.primary_phone, gstin: x.gstin, customerId: c ? c.id : null, isVendor: dtBool_(x.is_vendor),
      why: gst && x.gstin === gst ? 'gstin' : (ph_ && x.pan_hash === ph_ ? 'pan' : 'phone') };
  });
}

function apiCustomerSave_(p, user) {
  if (!p.id && !user.can('mdm.customer.create')) throw new DtError('no_access', 'msg.no_access');
  if (p.id && !user.can('mdm.customer.edit')) {
    if (!user.can('mdm.customer.credit.edit')) throw new DtError('no_access', 'msg.no_access');
    return dtCustomerCredit_(p, user);   // Finance changes only the credit fields
  }
  var errs = [], gst = String(p.gstin || '').toUpperCase().trim(), pan = String(p.pan || '').toUpperCase().trim();
  if (pan.indexOf('******') === 0) pan = '';
  if (!p.name || !String(p.name).trim()) errs.push({ field: 'name', message: 'msg.required' });
  if (!p.phone && !p.email) errs.push({ field: 'phone', message: 'Phone or email is needed' });
  if (p.phone && dtPhone_(p.phone).length !== 10) errs.push({ field: 'phone', message: '10-digit mobile number' });
  if (gst) {
    if (!GSTIN_RE.test(gst)) errs.push({ field: 'gstin', message: 'GST number looks like 32ABCDE1234F1Z5' });
    else { if (!pan) pan = gst.substr(2, 10); if (p.address && p.address.state_code && p.address.state_code !== gst.substr(0, 2)) errs.push({ field: 'state_code', message: 'State must match the GST number (' + gst.substr(0, 2) + ')' }); }
  }
  if (pan && !PAN_RE.test(pan)) errs.push({ field: 'pan', message: 'PAN looks like ABCDE1234F' });
  var reg = gst ? (p.gst_registration && p.gst_registration !== 'unregistered' && p.gst_registration !== 'consumer' ? p.gst_registration : 'regular') : (p.party_type === 'individual' ? 'consumer' : 'unregistered');
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  if (!p.id && !p.partyId && !p.ignoreDuplicates) {
    var dups = apiCustomerCheck_({ gstin: gst, pan: pan, phone: p.phone }, user);
    if (dups.length) return { duplicates: dups };
  }
  var term = Store.find('mdm.payment_term', function (t) { return t.company_id === user.companyId && Number(t.days) === 0; })[0];
  var res = {};
  Tx.run(p.id ? 'customer_edit' : 'customer_create', user, function (tx) {
    var partyCh = { name: String(p.name).trim(), legal_name: p.legal_name || '', party_type: p.party_type || 'proprietorship', gst_registration: reg, gstin: gst,
      msme_category: p.msme_category || 'none', primary_phone: dtPhone_(p.phone), primary_email: String(p.email || '').trim().toLowerCase() };
    if (pan) { partyCh.pan = Crypto.enc(pan); partyCh.pan_last4 = pan.slice(-4); partyCh.pan_hash = dtKeyHash_(pan); }
    var party, cust = p.id ? Store.get('mdm.customer', p.id) : null;
    var partyId = cust ? cust.party_id : p.partyId;
    if (partyId) {
      var before = Store.get('mdm.party', partyId);
      // identity changes on a verified party send it back for verification
      if (before.verification === 'verified' && (before.gstin !== gst || (pan && before.pan_hash !== partyCh.pan_hash) || before.name !== partyCh.name)) partyCh.verification = 'unverified';
      if (!user.can('mdm.party.edit')) { /* without party rights only contact details change */ partyCh = dtPick_(partyCh, ['primary_phone', 'primary_email']); }
      party = tx.update('mdm.party', partyId, partyCh, p.id ? p.partyVersion : undefined);
    } else {
      partyCh.verification = 'unverified'; partyCh.is_customer = true; partyCh.is_vendor = false; partyCh.status = 'active';
      party = tx.insert('mdm.party', partyCh);
    }
    var a = p.address || {};
    var addrCh = { party_id: party.id, address_kind: 'billing', address_line1: a.address_line1, address_line2: a.address_line2 || '', city: a.city, district: a.district || '',
      state_code: a.state_code || (gst ? gst.substr(0, 2) : ''), pin_code: a.pin_code, country_code: 'IN', gstin: '', is_default: true };
    if (a.id) tx.update('mdm.party_address', a.id, addrCh, a.version); else tx.insert('mdm.party_address', addrCh);
    if (p.contact && p.contact.name) {
      var cc = { party_id: party.id, name: p.contact.name, phone: dtPhone_(p.contact.phone), email: p.contact.email || '', purpose: 'sales', is_primary: true };
      if (p.contact.id) tx.update('mdm.party_contact', p.contact.id, cc, p.contact.version); else tx.insert('mdm.party_contact', cc);
    }
    var custCh = { party_id: party.id, segment: p.segment || 'retail', salesperson_employee_id: p.salesperson_employee_id || '', price_list_id: p.price_list_id || '',
      default_shipping_address_id: '', since: new Date(), status: p.status || 'active' };
    if (cust) {
      delete custCh.since; delete custCh.party_id;
      if (user.can('mdm.customer.credit.edit')) {
        custCh.credit_limit = Number(p.credit_limit || 0); custCh.credit_status = p.credit_status || 'open'; if (p.payment_term_id) custCh.payment_term_id = p.payment_term_id;
      }
      tx.update('mdm.customer', cust.id, custCh, p.version); res.id = cust.id;
    } else {
      var existing = Store.find('mdm.customer', function (k) { return k.party_id === party.id; })[0];
      if (existing) throw new DtError('invalid', 'This party is already a customer');
      custCh.credit_limit = user.can('mdm.customer.credit.edit') ? Number(p.credit_limit || 0) : 0;
      custCh.payment_term_id = (user.can('mdm.customer.credit.edit') && p.payment_term_id) || (term && term.id);
      custCh.credit_status = 'open';
      custCh.receivable_ledger_id = Ledger.setting(user, 'ledger.receivable_control');
      custCh.tcs_applicable = false;
      res.id = tx.insert('mdm.customer', custCh).id;
      if (partyId) tx.update('mdm.party', partyId, { is_customer: true });
    }
  });
  return apiCustomerGet_({ id: res.id }, user);
}

function dtCustomerCredit_(p, user) {
  var lim = Number(p.credit_limit);
  if (isNaN(lim) || lim < 0) throw new DtError('invalid', 'invalid', [{ field: 'credit_limit', message: 'Enter a number' }]);
  Tx.run('customer_credit', user, function (tx) {
    var ch = { credit_limit: lim, credit_status: p.credit_status || 'open' };
    if (p.payment_term_id) ch.payment_term_id = p.payment_term_id;
    tx.update('mdm.customer', p.id, ch, p.version);
  });
  return apiCustomerGet_({ id: p.id }, user);
}

function apiCustomerVerify_(p, user) {
  var c = Store.get('mdm.customer', p.id), pt = c && Store.get('mdm.party', c.party_id);
  if (!pt) throw new DtError('not_found', 'Not found');
  if (pt.created_by === user.id) throw new DtError('sod', 'Someone other than the person who created this customer must verify it');
  Tx.run('party_verify', user, function (tx) { tx.update('mdm.party', pt.id, { verification: 'verified', verified_by: user.id, verified_on: new Date() }, p.partyVersion); });
  return apiCustomerGet_({ id: p.id }, user);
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
