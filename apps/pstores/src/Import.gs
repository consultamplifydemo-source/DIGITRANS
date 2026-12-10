/**
 * Drop 7: masters from Excel.
 * The page downloads a template per kind (the Data sheet: a row of captions, a row of column keys, then the rows; a
 * Choices sheet; an Example sheet), and reads the filled file in the browser. Rows come here as plain objects keyed by
 * column. imports.check runs every row through the same save as the screens without writing anything (Tx._dry), so the
 * errors are exactly those a person would see. imports.run saves the rows that pass, a chunk at a time, and keeps a log.
 */
var IMPORT_ACTIONS = {
  'imports.spec': { fn: function (p, u) { return apiImportSpec_(p, u); }, p: 'cfg.import.run' },
  'imports.check': { fn: function (p, u) { return apiImportRows_(p, u, true); }, p: 'cfg.import.run' },
  'imports.run': { fn: function (p, u) { return apiImportRows_(p, u, false); }, p: 'cfg.import.run' },
  'imports.log': { fn: function (p, u) { return apiImportLog_(p, u); }, p: 'cfg.import.run' }
};

var YN_ = ['yes', 'no'];
/**
 * Drop 19.76: where each template column lands in the database: [default table, {key: column}]. A column name alone is in the
 * default table; schema.table.column names another; a trailing ~ marks a value looked up by name or code (a category, a state,
 * a unit) rather than stored as typed. The import checks every typed value against its column's type (number, date, yes or no,
 * the most characters), the How to fill sheet says the type, and tests/sim/imports.js checks every column is here and exists.
 */
var PARTY_DB_ = { name: 'name', legal_name: 'legal_name', party_type: 'party_type', business_category: 'business_category_id~', gstin: 'gstin', pan: 'pan', msme_category: 'msme_category', udyam_no: 'udyam_no',
  country: 'mdm.party_address.country_code~', mobile: 'mdm.party_contact_point.value', email: 'mdm.party_contact_point.value', address_line1: 'mdm.party_address.address_line1', address_line2: 'mdm.party_address.address_line2',
  city: 'mdm.party_address.city', state: 'mdm.party_address.state_code~', region: 'mdm.party_address.region', pin_code: 'mdm.party_address.pin_code',
  contact1_name: 'mdm.party_contact.name', contact1_designation: 'mdm.party_contact.designation', contact1_deals_with: 'mdm.party_contact.purpose', contact1_mobile: 'mdm.party_contact_point.value', contact1_email: 'mdm.party_contact_point.value',
  contact2_name: 'mdm.party_contact.name', contact2_designation: 'mdm.party_contact.designation', contact2_deals_with: 'mdm.party_contact.purpose', contact2_mobile: 'mdm.party_contact_point.value', contact2_email: 'mdm.party_contact_point.value',
  bank_holder: 'mdm.party_bank_account.holder_name', bank_account: 'mdm.party_bank_account.account_no', bank_ifsc: 'mdm.party_bank_account.ifsc', bank_name: 'mdm.party_bank_account.bank_name' };
var IMPORT_DB_ = {
  vendors: ['mdm.party', Object.assign({}, PARTY_DB_, { vendor_category: 'mdm.vendor.vendor_category', payment_terms: 'mdm.vendor.payment_term_id~', tds_code: 'mdm.vendor.tds_tax_code_id~',
    tds_lower_rate: 'mdm.vendor.tds_lower_rate', tds_lower_cert_no: 'mdm.vendor.tds_lower_cert_no', tds_lower_valid_to: 'mdm.vendor.tds_lower_valid_to' })],
  items: ['mdm.item', { name: 'name', kind: 'kind', item_type: 'item_type', category: 'item_category_id~', hsn_sac: 'hsn_sac', gst_rate: 'tax_code_id~', base_uom: 'base_uom~', rate: 'mdm.price_list_item.rate', mrp: 'mdm.price_list_item.mrp', floor_price: 'floor_price',
    reorder_level: 'reorder_level', reorder_qty: 'reorder_qty', safety_stock: 'safety_stock', is_critical: 'is_critical', inspection_required: 'inspection_required', code: 'code', barcode: 'barcode', other_barcodes: 'other_barcodes',
    purchase_rate: 'purchase_rate', max_stock: 'max_stock', tracking: 'tracking', shelf_life_days: 'shelf_life_days', retest_interval_days: 'retest_interval_days', pick_rule: 'pick_rule',
    unit2: 'mdm.item_uom_conversion.uom_code~', unit2_factor: 'mdm.item_uom_conversion.factor', unit3: 'mdm.item_uom_conversion.uom_code~', unit3_factor: 'mdm.item_uom_conversion.factor', buy_in: 'purchase_uom~', sell_in: 'sales_uom~',
    warranty_months: 'warranty_months', store_temp_min_c: 'store_temp_min_c', store_temp_max_c: 'store_temp_max_c', store_rh_min_pct: 'store_rh_min_pct', store_rh_max_pct: 'store_rh_max_pct', storage_class_needed: 'storage_class_needed',
    hazard_class: 'hazard_class', allergens: 'allergens', storage_note: 'storage_note', own_gst_rate: 'tax_follows_hsn', qty_tolerance_pct: 'qty_tolerance_pct', coa_required: 'coa_required', stock_count_method: 'stock_count_method',
    lab_testable: 'lab_testable', sampling_rate_pct: 'sampling_rate_pct', lab_sample_qty: 'lab_sample_qty', odour: 'odour', keep_away_from: 'keep_away_from', light_sensitive: 'light_sensitive', cold_chain: 'cold_chain', pest_sensitive: 'pest_sensitive', stack_limit: 'stack_limit' }],
  item_categories: ['mdm.item_category', { name: 'name', parent: 'parent_id~', purchase_class: 'purchase_class', default_ledger: 'default_ledger_id~', itc_blocked: 'itc_blocked' }],
  locations: ['mdm.location', { name: 'name', code: 'code', location_type: 'location_type', parent: 'parent_id~', branch: 'branch_id~', holds_stock: 'holds_stock', storage_class: 'storage_class', temp_min_c: 'temp_min_c', temp_max_c: 'temp_max_c',
    rh_min_pct: 'rh_min_pct', rh_max_pct: 'rh_max_pct', capacity: 'capacity', capacity_uom: 'capacity_uom~', note: 'note' }],
  branches: ['mdm.branch', { name: 'name', branch_type: 'branch_type', gstin: 'gstin', address_line1: 'address_line1', address_line2: 'address_line2', city: 'city', state: 'state_code~', pin_code: 'pin_code', phone: 'phone', email: 'email', opened_on: 'opened_on' }],
  opening_stock: ['purchase.stock_ledger', { item: 'item_id~', location: 'location_id~', qty: 'qty_in', unit_cost: 'unit_cost', batch_no: 'purchase.stock_lot.lot_no', mfg_date: 'purchase.stock_lot.mfg_date', expiry_date: 'purchase.stock_lot.expiry_date' }],
  opening_dues: ['fin.open_item', { party: 'party_id~', side: 'side', document_no: 'document_no', document_date: 'document_date', due_date: 'due_date', amount: 'amount' }],
  checklists: ['mdm.item_checklist', { checklist: 'name', event: 'kind', applies_to: 'scope', applies_to_name: 'item_id~', required: 'required', effective_from: 'effective_from', parameter: 'mdm.item_check_param.parameter', value_kind: 'mdm.item_check_param.value_kind',
    mandatory: 'mdm.item_check_param.mandatory', min: 'mdm.item_check_param.min_value', max: 'mdm.item_check_param.max_value', good_min: 'mdm.item_check_param.good_min', good_max: 'mdm.item_check_param.good_max', target: 'mdm.item_check_param.target',
    sample_size: 'mdm.item_check_param.sample_size', unit: 'mdm.item_check_param.unit', method: 'mdm.item_check_param.method', evidence: 'mdm.item_check_param.evidence' }],
  open_orders: ['purchase.purchase_order', { order: 'quotes_note', vendor: 'vendor_party_id~', order_date: 'po_date', expected: 'expected_date', item: 'purchase.po_line.item_id~', qty: 'purchase.po_line.qty', received: 'purchase.po_line.received_qty', rate: 'purchase.po_line.rate', discount_pct: 'purchase.po_line.discount_pct' }],   // Drop 19.87
  vendor_items: ['mdm.vendor_item', { vendor: 'vendor_party_id~', item: 'item_id~', preference: 'preference', lead_days: 'lead_time_days', min_order: 'min_order_qty' }]
};
/** The database column of a template column: {full: 'schema.table.column', lookup: bool, col: dictionary column or null}. */
function dtImportDb_(kind, key) {
  var m = IMPORT_DB_[kind], v = m && m[1][key]; if (!v) return null;
  var lookup = /~$/.test(v); v = v.replace(/~$/, '');
  var full = v.split('.').length === 3 ? v : m[0] + '.' + v, parts = full.split('.'), tb = Config.has(parts[0] + '.' + parts[1]) ? Config.table(parts[0] + '.' + parts[1]) : null;
  return { full: full, lookup: lookup, col: tb ? tb.cols.filter(function (c) { return c.n === parts[2]; })[0] || null : null };
}
/** What a typed value must look like, from its column's type: {kind: number | int | date | yesno | text, max: characters}. */
function dtImportType_(kind, key) {
  var d = dtImportDb_(kind, key); if (!d || d.lookup || !d.col) return null;
  var t = String(d.col.t), m = /^(?:var)?char\((\d+)\)/.exec(t);
  if (/^(numeric|decimal|real|double)/.test(t)) return { kind: 'number' };
  if (/^(smallint|integer|int|bigint)$/.test(t)) return { kind: 'int' };
  if (/^date$/.test(t)) return { kind: 'date' };
  if (/^boolean$/.test(t)) return { kind: 'yesno' };
  return { kind: 'text', max: m ? Number(m[1]) : null };
}
/** A cell against its column's type: an error message, or ''. Sealed columns (encrypted on save) are checked as typed. */
function dtImportTypeErr_(type, v) {
  var c = dtCell_(v); if (!c || !type) return '';
  if (type.kind === 'number' && !/^-?[\d,]*\.?\d+%?$/.test(c.replace(/\s/g, ''))) return 'a number';
  if (type.kind === 'int' && !/^-?\d+$/.test(c.replace(/[\s,]/g, ''))) return 'a whole number';
  if (type.kind === 'date' && dtDateCell_(c) === 'bad') return 'a date, dd-mm-yyyy';
  if (type.kind === 'yesno' && !/^(y|yes|n|no|true|false|1|0|haan|ha|nahin|nahi)$/i.test(c)) return 'yes or no';
  if (type.kind === 'text' && type.max && c.length > type.max) return 'at most ' + type.max + ' characters';
  return '';
}

/** kind → {perm, cols: [key, caption, required, choices (array or a function of lookups), note]} */
function dtImportSpec_(user) {
  var ch = function (t, c) { return dtChoices_(t, c); };
  var L = {
    states: Store.all('mdm.gst_state').filter(function (s) { return Number(s.code) < 90; }).map(function (s) { return s.code + ' ' + s.name; }),
    bcats: Store.find('mdm.business_category', function (b) { return dtBool_(b.is_active); }).map(function (b) { return b.name; }),
    icats: Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId && c.status !== 'inactive'; }).map(function (c) { return c.name; }),
    uoms: Store.all('mdm.uom').map(function (u) { return u.code; }),
    rates: Store.find('mdm.tax_code', function (t) { return (t.kind === 'gst' || t.kind === 'gst_nil') && !(t.valid_to && dtDay_(t.valid_to) < dtDay_()); }).map(function (t) { return String(dtNum_(t.gst_rate)); }),
    locs: Store.find('mdm.location', function (l) { return l.company_id === user.companyId && dtBool_(l.holds_stock); }).map(function (l) { return l.name; }),
    // Drop 17.8: payment terms, TDS codes, shared credit limits, work rules and shifts
    terms: Store.find('mdm.payment_term', function (t) { return t.company_id === user.companyId; }).map(function (t) { return t.name; }),
    tds: typeof dtTdsCodes_ === 'function' ? dtTdsCodes_(user).map(function (t) { return t.name; }) : [],
    groups: Config.has('mdm.credit_group') ? Store.find('mdm.credit_group', function (g) { return g.company_id === user.companyId && g.status !== 'inactive'; }).map(function (g) { return g.name; }) : [],
    rules: Config.has('mdm.work_rule') ? Store.find('mdm.work_rule', function (w) { return w.company_id === user.companyId; }).map(function (w) { return w.name; }) : [],
    shifts: Config.has('mdm.shift') ? Store.find('mdm.shift', function (w) { return w.company_id === user.companyId; }).map(function (w) { return w.code || w.name; }) : [],
    // Drop 19.76: the rest of the screens' lists
    plists: Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId && x.status !== 'inactive'; }).map(function (x) { return x.name; }),
    agents: Store.find('mdm.vendor', function (x) { return x.company_id === user.companyId; }).map(function (x) { return (Store.get('mdm.party', x.party_id) || {}).name; }).filter(Boolean),
    branches: Store.find('mdm.branch', function (b) { return b.company_id === user.companyId && !b.closed_on; }).map(function (b) { return b.name; }),
    roles: Store.find('mdm.role', function (q) { return dtRoleOn_(q) && ['DT_SUPER', 'CLIENT_SUPER', 'STAFF', 'STAT_AUDITOR'].indexOf(q.code) < 0; }).map(function (q) { return q.name; }),
    blocks: Config.has('mdm.it_block') ? Store.find('mdm.it_block', function (b) { return b.company_id === user.companyId && b.status !== 'stopped'; }).map(function (b) { return b.name; }) : []
  };
  // Drop 17.8: contact people (two per row; more on the screen) and a bank account, on customers and vendors alike
  var people = [];
  [1, 2].forEach(function (n) { people.push(['contact' + n + '_name', 'Contact person ' + n, false, null, n === 1 ? 'The main contact' : ''], ['contact' + n + '_designation', 'Contact ' + n + ': designation', false, null, ''],
    ['contact' + n + '_deals_with', 'Contact ' + n + ': deals with', false, ch('mdm.party_contact', 'purpose'), 'Who gets which documents; blank = general'], ['contact' + n + '_mobile', 'Contact ' + n + ': mobile', false, null, ''], ['contact' + n + '_email', 'Contact ' + n + ': email', false, null, '']); });
  var bank = [['bank_holder', 'Bank: name on the account', false, null, 'Blank = the legal name'], ['bank_account', 'Bank account number', false, null, 'Accounts checks it against the cancelled cheque before verifying'],
    ['bank_ifsc', 'IFSC', false, null, 'e.g. SBIN0001234'], ['bank_name', 'Bank name', false, null, '']];
  var party = [['name', 'Name', true, null, 'As you call them'], ['legal_name', 'Legal name', false, null, 'As registered, if different'],
    ['party_type', 'Type of party', true, ch('mdm.party', 'party_type'), ''], ['business_category', 'Kind of business', true, L.bcats, ''],
    ['gstin', 'GSTIN', false, null, '15 characters; blank if not registered'], ['pan', 'PAN', false, null, ''],
    ['msme_category', 'MSME', false, ch('mdm.party', 'msme_category'), 'Blank = not MSME'], ['udyam_no', 'Udyam number', false, null, 'Needed when MSME'],
    ['country', 'Country', false, null, 'Blank = India; otherwise a code or name, e.g. AE or United Arab Emirates'],
    ['mobile', 'Mobile', true, null, '10 digits in India; elsewhere the number with its country code, e.g. +971 50 123 4567'], ['email', 'Email', false, null, ''],
    ['address_line1', 'Address', true, null, ''], ['address_line2', 'Address line 2', false, null, ''], ['city', 'City', true, null, ''],
    ['state', 'State', false, L.states, 'Needed in India: code or name, e.g. 32 or Kerala'], ['region', 'State or region outside India', false, null, ''],
    ['pin_code', 'PIN code', false, null, 'Needed in India: 6 digits; elsewhere the postal code']];
  return {
    vendors: { perm: 'mdm.vendor.create', label: 'Vendors', cols: party.concat([['vendor_category', 'Vendor category', true, ch('mdm.vendor', 'vendor_category'), '']], people, bank,
      [['payment_terms', 'Payment terms', false, L.terms, 'Accounts only; blank = immediate'], ['tds_code', 'TDS', false, L.tds, 'Accounts only; blank = no TDS'],
      ['tds_lower_rate', 'Lower TDS rate (%)', false, null, 'Accounts only: from a lower-deduction certificate (s.197)'], ['tds_lower_cert_no', 'Certificate number', false, null, 'Accounts only'],
      ['tds_lower_valid_to', 'Certificate valid to', false, null, 'Accounts only; dd-mm-yyyy']]),
      example: { name: 'Kerala Steels', party_type: 'company', business_category: L.bcats[0] || '', gstin: '32AAACK1234A1ZJ', mobile: '9847055555', address_line1: 'Industrial Estate', city: 'Aluva', state: 'Kerala', pin_code: '683101', vendor_category: 'goods_supplier' } },
    items: { perm: 'mdm.item.create', label: 'Items', cols: [['name', 'Item name', true, null, ''], ['kind', 'Goods or service', true, ['goods', 'service'], ''],
      ['item_type', 'Item type', false, ITEM_TYPES_, 'Goods only: raw_material, finished_good, trading_good (goods for resale) …; blank = trading_good'],   // Drop 23.3
      ['category', 'Category', true, L.icats, 'One of your item categories'], ['hsn_sac', 'HSN / SAC', true, null, '4, 6 or 8 digits'], ['gst_rate', 'GST %', true, L.rates, 'The rate for that HSN'],
      ['base_uom', 'Unit', true, L.uoms, 'GST unit code, e.g. NOS, KGS'], ['rate', 'Selling rate', false, null, 'Before GST'], ['mrp', 'MRP', false, null, ''], ['floor_price', 'Lowest price', false, null, ''],
      ['reorder_level', 'Reorder level', false, null, ''], ['reorder_qty', 'Reorder quantity', false, null, ''], ['safety_stock', 'Safety stock', false, null, ''],
      ['is_critical', 'Critical item', false, YN_, ''], ['inspection_required', 'Inspect on arrival', false, YN_, ''],
      // Drop 17.8: the item's newer fields
      ['code', 'Item code', false, null, 'Blank = the next number'], ['barcode', 'Barcode', false, null, ''], ['other_barcodes', 'Other barcodes', false, null, 'Comma-separated: a box, a pack'], ['purchase_rate', 'Purchase rate', false, null, 'Before GST, per stock unit'],
      ['max_stock', 'Most to keep', false, null, 'Above the reorder level'], ['tracking', 'Batches', false, ['none', 'batch', 'batch_expiry', 'serial'], 'none, batch, batch with expiry (module EXP) or serial numbers (module SER)'],
      ['shelf_life_days', 'Shelf life (days)', false, null, 'For batches with expiry'], ['retest_interval_days', 'Retest every (days)', false, null, ''], ['pick_rule', 'Take out first', false, ['fefo', 'fifo'], 'fefo = earliest expiry; fifo = oldest received'],
      ['unit2', 'Other unit 1', false, L.uoms, 'e.g. BAG'], ['unit2_factor', 'Stock units in one', false, null, 'e.g. 50 (1 BAG = 50 KGS)'], ['unit3', 'Other unit 2', false, L.uoms, ''], ['unit3_factor', 'Stock units in one (unit 2)', false, null, ''],
      ['buy_in', 'Buy in', false, L.uoms, 'Blank = the stock unit'], ['sell_in', 'Sell in', false, L.uoms, 'Blank = the stock unit'], ['warranty_months', 'Warranty (months)', false, null, ''],
      ['store_temp_min_c', 'Keep at least (°C)', false, null, ''], ['store_temp_max_c', 'Keep at most (°C)', false, null, ''], ['store_rh_min_pct', 'Humidity at least (%)', false, null, ''], ['store_rh_max_pct', 'Humidity at most (%)', false, null, ''],
      ['storage_class_needed', 'Kind of storage', false, ch('mdm.item', 'storage_class_needed'), 'Blank = as its category'], ['hazard_class', 'Hazard', false, ch('mdm.item', 'hazard_class'), ''],
      ['allergens', 'Allergens', false, null, 'Comma-separated, from: ' + (typeof STORAGE_ALLERGENS_ !== 'undefined' ? STORAGE_ALLERGENS_.join(', ') : '')], ['storage_note', 'Storage note', false, null, ''],
      // Drop 19.76: the rest of the item form
      ['own_gst_rate', 'Own GST rate', false, YN_, "yes = the item keeps the GST % above even when its HSN code's rate changes; blank = follows the HSN code"],
      ['qty_tolerance_pct', 'Allowed extra on delivery (%)', false, null, 'Blank = 0'], ['coa_required', 'Certificate of analysis with every delivery', false, YN_, ''],
      ['stock_count_method', 'Day-end count by', false, ch('mdm.item', 'stock_count_method'), 'Day-end stock (module X1)'],
      ['lab_testable', 'Can be sent to the lab', false, YN_, ''], ['sampling_rate_pct', 'Own lab sampling chance (%)', false, null, "Blank = the category's; 0 = never"], ['lab_sample_qty', 'Sample to draw for the lab', false, null, 'e.g. 500 g'],
      ['odour', 'Odour', false, ch('mdm.item', 'odour'), 'emits, absorbs or both'], ['keep_away_from', 'Keep away from', false, null, 'Goods it must not share an area with, comma-separated, from: ' + (typeof dtStorageTagList_ === 'function' ? dtStorageTagList_().join(', ') : '')],
      ['light_sensitive', 'Keep out of light', false, YN_, ''], ['cold_chain', 'Cold chain', false, YN_, ''], ['pest_sensitive', 'Attracts pests', false, YN_, ''], ['stack_limit', 'Stack at most (high)', false, null, '']],
      example: { name: 'Steel bolt M8', kind: 'goods', category: L.icats[0] || '', hsn_sac: '7318', gst_rate: '18', base_uom: 'NOS', rate: '12', reorder_level: '200', reorder_qty: '1000' } },
    item_categories: { perm: 'mdm.item_category.create', label: 'Item categories', cols: [['name', 'Category', true, null, ''], ['parent', 'Under', false, L.icats, 'Blank for a top-level category'],
      ['purchase_class', 'Purchase class', false, PURCHASE_CLASSES_, 'Needed on a top-level category'], ['default_ledger', 'Ledger code', false, null, 'e.g. 5310; blank = the usual purchase ledger'], ['itc_blocked', 'GST credit blocked', false, YN_, 'Food, vehicles and the like (s.17(5))']],
      example: { name: 'Packing materials', parent: L.icats[0] || '', purchase_class: '' } },
    locations: { perm: 'mdm.location.create', label: 'Stock locations', cols: [['name', 'Location', true, null, ''], ['code', 'Code', false, null, 'Short code printed on labels, e.g. WH1-A-R03-B2'],
      ['location_type', 'Type', true, typeof LOC_KINDS_ !== 'undefined' ? LOC_KINDS_ : ch('mdm.location', 'location_type'), 'warehouse > area > rack > bin, or a store'],
      ['parent', 'Inside', false, L.locs, 'A place already saved or earlier in this file; blank = top level'], ['branch', 'Branch', false, L.branches, 'Blank = the head office'], ['holds_stock', 'Holds stock', false, YN_, 'Default yes'],
      ['storage_class', 'Built for', false, ch('mdm.location', 'storage_class'), 'Blank = general'], ['temp_min_c', 'Lowest temperature (°C)', false, null, ''], ['temp_max_c', 'Highest temperature (°C)', false, null, ''],
      ['rh_min_pct', 'Lowest humidity (%)', false, null, ''], ['rh_max_pct', 'Highest humidity (%)', false, null, ''], ['capacity', 'Capacity', false, null, 'Blank = not checked'], ['capacity_uom', 'Capacity unit', false, L.uoms, 'Needed with a capacity'],
      ['note', 'Note', false, null, 'Special conditions or directions']],
      example: { name: 'Rack A1', code: 'MS-A1', location_type: 'rack', parent: 'Main store', holds_stock: 'yes', capacity: '2000', capacity_uom: 'KGS' } },
    branches: { perm: 'mdm.branch.create', label: 'Branches', cols: [['name', 'Branch', true, null, ''], ['branch_type', 'Type', true, ch('mdm.branch', 'branch_type'), ''],
      ['gstin', 'GSTIN', false, null, 'With the company\'s own PAN'], ['address_line1', 'Address', true, null, ''], ['address_line2', 'Address line 2', false, null, ''], ['city', 'City', true, null, ''], ['state', 'State', true, L.states, ''], ['pin_code', 'PIN code', true, null, ''],
      ['phone', 'Phone', false, null, ''], ['email', 'Email', false, null, ''], ['opened_on', 'Opened on', false, null, 'dd-mm-yyyy']],
      example: { name: 'Coimbatore depot', branch_type: 'warehouse', address_line1: 'SIDCO Estate', city: 'Coimbatore', state: '33', pin_code: '641021' } },
    opening_stock: { perm: 'mdm.item.edit', label: 'Opening stock', cols: [['item', 'Item', true, null, 'Item name as in the item list'], ['location', 'Location', false, L.locs, 'Blank = the main store'],
      ['qty', 'Quantity', true, null, 'In the stock unit; for an item kept by batch, the quantity of this batch'], ['unit_cost', 'Cost per unit', true, null, 'Before GST'],
      ['batch_no', 'Batch', false, null, 'Needed for an item kept by batch: one row a batch'], ['mfg_date', 'Made on', false, null, 'dd-mm-yyyy'], ['expiry_date', 'Expires on', false, null, 'dd-mm-yyyy; blank = made on + shelf life']],
      example: { item: 'Steel bolt M8', qty: '500', unit_cost: '7.5' } },
    opening_dues: { perm: 'fin.open_item.view', label: 'Opening dues', cols: [['party', 'Party', true, null, 'Name as in the party list'], ['side', 'They owe us, or we owe them', false, ['payable'], 'We owe them: blank or payable (what customers owe is opened in the Sales app)'],
      ['document_no', 'Bill number', true, null, ''], ['document_date', 'Bill date', true, null, 'dd-mm-yyyy'], ['due_date', 'Due date', false, null, 'Blank = bill date'], ['amount', 'Amount due', true, null, 'Still unpaid, with GST, in rupees']],
      example: { party: 'Sharma Traders', side: 'payable', document_no: 'INV/24-25/0412', document_date: '15-03-2026', amount: '23600' } },
    checklists: { perm: 'mdm.item_checklist.create', label: 'Checklists', cols: [['checklist', 'Checklist name', true, null, 'Rows with the same name make one checklist'],
      ['event', 'When it is used', true, CHECK_KINDS_, 'lab = tests done by the lab, for an item or a category'], ['applies_to', 'Applies to', true, ['item', 'category', 'party', 'all'], ''],
      ['applies_to_name', 'Which item, category or party', false, null, 'Blank when it applies to everything'], ['required', 'Must be filled', false, YN_, ''],
      ['effective_from', 'Applies from', false, null, 'dd-mm-yyyy; blank = today. The settings of a checklist are read from its first row; later rows may leave them blank'],
      ['parameter', 'What is checked', true, null, 'One row per parameter; all rows of a checklist are answered together'], ['value_kind', 'Answer', true, ch('mdm.item_check_param', 'value_kind'), 'grade = the checker picks good, acceptable or rejected'],
      ['mandatory', 'Mandatory', true, YN_, 'yes = rejected on this rejects the whole quantity; no = optional, may be left blank, a rejection is only noted'],
      ['min', 'Minimum', false, null, 'Numbers: below this is rejected'], ['max', 'Maximum', false, null, 'Numbers: above this is rejected'],
      ['good_min', 'Good from', false, null, 'Numbers: good from here; between the minimum and this is acceptable (blank = the minimum)'], ['good_max', 'Good up to', false, null, 'Numbers: good up to here (blank = the maximum)'],
      ['target', 'Target', false, null, 'Numbers: the value aimed at, inside the minimum and maximum'], ['sample_size', 'Sample size', false, null, 'How many pieces or points are checked, e.g. 5 pieces'],
      ['unit', 'Unit', false, null, ''], ['method', 'How it is checked', false, null, ''],
      ['evidence', 'Photo or document', false, ['none', 'optional', 'required'], '']],
      example: { checklist: 'Steel rods: receiving', event: 'receiving', applies_to: 'all', required: 'yes', parameter: 'Diameter', value_kind: 'number', mandatory: 'yes', min: '11.8', max: '12.2', good_min: '11.9', good_max: '12.1', unit: 'mm', evidence: 'none' } },
    open_orders: { perm: 'purchase.purchase_order.create', label: 'Purchase orders still open', cols: [['order', 'Order number', true, null, 'Your number in the old books; rows with the same number make one order'],
      ['vendor', 'Vendor', true, null, 'The vendor name as saved'], ['order_date', 'Order date', true, null, 'dd-mm-yyyy'], ['expected', 'Expected by', false, null, 'dd-mm-yyyy'],
      ['item', 'Item', true, null, 'The item name or code'], ['qty', 'Quantity ordered', true, null, 'In the stock unit of the item'], ['received', 'Already received', false, null, 'Before go-live: it is in opening stock and its bill in opening dues; blank = none'],
      ['rate', 'Rate before GST', true, null, 'A unit'], ['discount_pct', 'Discount %', false, null, '']],
      example: { order: 'OLD/PO/101', vendor: 'Kerala Steel Traders', order_date: '15-11-2026', expected: '20-12-2026', item: 'MS rod 12 mm', qty: '1000', received: '400', rate: '62', discount_pct: '' } },
    // Drop 19.68: which vendor supplies which item (one row a link; a link already there is updated)
    vendor_items: { perm: 'mdm.vendor.edit', label: 'Vendor items (who supplies what)', cols: [['vendor', 'Vendor', true, null, 'The vendor name as saved'], ['item', 'Item', true, null, 'The item name or code'],
      ['preference', 'Preference', false, null, '1 = first choice; blank = after the vendors already linked'], ['lead_days', 'Lead days', false, null, 'Days from order to delivery'], ['min_order', 'Minimum order', false, null, 'In the stock unit of the item']],
      example: { vendor: 'Kerala Steel Traders', item: 'MS rod 12 mm', preference: '1', lead_days: '7', min_order: '500' } },
  };
}

// Drop 22: the right of each import kind (dtImportSpec_ reads lookups; the Import tile only asks whether any kind is open). drop22d checks it matches.
var IMPORT_PERMS_ = { vendors: 'mdm.vendor.create', items: 'mdm.item.create', item_categories: 'mdm.item_category.create',
  locations: 'mdm.location.create', branches: 'mdm.branch.create', opening_stock: 'mdm.item.edit', opening_dues: 'fin.open_item.view',
  checklists: 'mdm.item_checklist.create', open_orders: 'purchase.purchase_order.create', vendor_items: 'mdm.vendor.edit' };
function dtImportAny_(user) { return Object.keys(IMPORT_PERMS_).some(function (k) { return user.can(IMPORT_PERMS_[k]); }); }

function apiImportSpec_(p, user) {
  var spec = dtImportSpec_(user), out = {};
  Object.keys(spec).forEach(function (k) {
    var s = spec[k];
    out[k] = { label: s.label, allowed: user.can(s.perm), example: s.example, cols: s.cols.map(function (c) { var d = dtImportDb_(k, c[0]); return { key: c[0], caption: c[1], required: !!c[2], choices: c[3] || null, note: c[4] || '', type: dtImportType_(k, c[0]), db: d ? d.full : '' }; }) };
  });
  return { kinds: out, recent: apiImportLog_({}, user) };
}

function apiImportLog_(p, user) {
  var names = dtNames_();
  return Store.find('cfg.import_batch', function (b) { return b.company_id === user.companyId; }).sort(function (a, b) { return new Date(b.imported_at) - new Date(a.imported_at); }).slice(0, 20).map(function (b) {
    return { id: b.id, kind: b.kind, file: b.file_name, total: dtNum_(b.rows_total), ok: dtNum_(b.rows_ok), failed: dtNum_(b.rows_failed), status: b.status, by: names[b.imported_by], at: b.imported_at };
  });
}

// ---------------------------------------------------------------- reading cells
function dtCell_(v) { return v === undefined || v === null ? '' : String(v).trim(); }
function dtYes_(v) { return /^(y|yes|true|1|haan|ha)$/i.test(dtCell_(v)); }
/** dd-mm-yyyy, yyyy-mm-dd or an Excel serial number. */
function dtDateCell_(v) {
  var s = dtCell_(v), m;
  if (!s) return null;
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Math.round((Number(s) - 25569) * 864e5));
  if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(s))) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return 'bad';
}
/** Drop 19.87: an order still open at go-live: saved as a draft by the usual save, then marked approved as it was in the old books,
 *  with what was already received (in opening stock) taken as received, accepted and billed. No GRN, no journal. */
function dtOpenPoSave_(user, g) {
  var d = apiPoSave_({ vendorPartyId: g.vendor, expected_date: g.expected ? dtYmd_(g.expected) : '', quotes_note: 'Opened from the old books: ' + g.name, lines: g.lines.map(function (l) { return { item_id: l.item_id, qty: l.qty, rate: l.rate, discount_pct: l.discount_pct }; }) }, user);
  var o = Store.get('purchase.purchase_order', d.order.id), lines = dtPoLines_(o.id), any = false;
  Tx.run('po_opening', user, function (tx) {
    lines.forEach(function (l, i) { var x = g.lines[i]; if (x && x.received > 0) { any = true; tx.update('purchase.po_line', l.id, { received_qty: x.received, accepted_qty: x.received, billed_qty: x.received }); } });
    tx.update('purchase.purchase_order', o.id, { status: any ? 'part_received' : 'approved', po_date: g.date });
    tx.log('purchase.purchase_order', o.id, 'status', 'Opened from the old books: ' + g.name + ' (approved there)');
  });
  return null;
}
function dtByName_(rows, name, field) {
  var n = dtCell_(name).toLowerCase(); if (!n) return null;
  var hits = rows.filter(function (r) { return String(r[field || 'name'] || '').trim().toLowerCase() === n; });
  return hits.filter(function (r) { return r.status !== 'inactive'; })[0] || hits[0] || null;   // Drop 23.9: the one that is on first
}
function dtStateCell_(v) {
  var s = dtCell_(v); if (!s) return '';
  var code = /^\d{1,2}/.exec(s);
  if (code) { var c = ('0' + code[0]).slice(-2); return Store.find('mdm.gst_state', function (x) { return x.code === c; }).length ? c : ''; }
  var hit = Store.find('mdm.gst_state', function (x) { return String(x.name).toLowerCase() === s.toLowerCase(); })[0];
  return hit ? hit.code : '';
}

/** Drop 19.76: a country by ISO code or name ('' = India). */
function dtCountryCell_(v) {
  var c = dtCell_(v); if (!c) return 'IN';
  var hit = Store.all('mdm.country').filter(function (x) { return String(x.code).toLowerCase() === c.toLowerCase() || String(x.name).toLowerCase() === c.toLowerCase(); })[0];
  return hit ? hit.code : '';
}
/** Drop 19.76: yes / no / blank (blank leaves the save's own default). */
function dtYnCell_(v) { return dtCell_(v) ? dtYes_(v) : undefined; }
/** Drop 17.8: the newer party columns onto the save's body: contact people, a bank account, payment terms, credit limit, shared limit, TDS. */
function dtImportPartyMore_(r, user, body, errs, kind) {
  var lc = function (k) { return dtCell_(r[k]).toLowerCase(); };
  var cts = [1, 2].map(function (n) {
    var k = 'contact' + n + '_';
    if (![k + 'name', k + 'designation', k + 'mobile', k + 'email'].some(function (x) { return dtCell_(r[x]); })) return null;
    if (!dtCell_(r[k + 'name'])) errs.push({ field: k + 'name', message: 'Contact person ' + n + ': fill the name' });
    return { name: dtCell_(r[k + 'name']), designation: dtCell_(r[k + 'designation']), purpose: lc(k + 'deals_with') || 'general', is_primary: n === 1,
      mobile: dtCell_(r[k + 'mobile']) ? { country_code: body.address.country_code || 'IN', value: dtCell_(r[k + 'mobile']).replace(/[^\d+]/g, '') } : null, email: dtCell_(r[k + 'email']) ? { value: dtCell_(r[k + 'email']) } : null };
  }).filter(Boolean);
  if (cts.length) { if (!cts.some(function (c) { return c.is_primary; })) cts[0].is_primary = true; body.contacts = cts; }
  if (dtCell_(r.bank_account) || dtCell_(r.bank_ifsc)) {
    var acc = dtCell_(r.bank_account).replace(/[\s-]/g, '');
    body.banks = [{ holder_name: dtCell_(r.bank_holder) || dtCell_(r.legal_name) || dtCell_(r.name), account_no: acc, account_no_confirm: acc, ifsc: dtCell_(r.bank_ifsc), bank_name: dtCell_(r.bank_name), is_primary: true }];
  }
  var acctOnly = ['payment_terms', 'tds_code', 'tds_lower_rate', 'tds_lower_cert_no', 'tds_lower_valid_to'];
  var filled = acctOnly.filter(function (k) { return dtCell_(r[k]); });
  var can = user.can('mdm.vendor.accounts.edit');
  if (filled.length && !can) { filled.forEach(function (k) { errs.push({ field: k, message: 'Only Accounts sets this: leave it blank, or let Accounts import the file' }); }); return; }
  var term = null;
  if (dtCell_(r.payment_terms)) {
    var tv = lc('payment_terms'), days = /^\d+/.exec(tv), terms = Store.find('mdm.payment_term', function (t) { return t.company_id === user.companyId; });
    term = terms.filter(function (t) { return String(t.name).toLowerCase() === tv; })[0] || (days ? terms.filter(function (t) { return dtNum_(t.days) === Number(days[0]) && String(t.name).toLowerCase().indexOf('month') < 0; })[0] : null);
    if (!term) errs.push({ field: 'payment_terms', message: 'Payment terms: "' + dtCell_(r.payment_terms) + '" is not set up (add it on the party screen first)' });
  }
  {
    var tc = dtCell_(r.tds_code) ? Store.find('mdm.tax_code', function (t) { return t.kind === 'tds' && String(t.name).toLowerCase() === lc('tds_code'); })[0] : null;
    if (dtCell_(r.tds_code) && !tc) errs.push({ field: 'tds_code', message: 'TDS: "' + dtCell_(r.tds_code) + '" is not one of the codes' });
    var lr = dtCell_(r.tds_lower_rate), lv = dtDateCell_(r.tds_lower_valid_to);   // Drop 19.76: a lower-deduction certificate
    if (lr && !(Number(lr) >= 0 && Number(lr) <= 30)) errs.push({ field: 'tds_lower_rate', message: 'Lower TDS rate: a % from 0 to 30' });
    if (lr && (!dtCell_(r.tds_lower_cert_no) || !lv)) errs.push({ field: 'tds_lower_cert_no', message: 'A lower rate needs its certificate number and the date it is valid to' });
    if (lv === 'bad') errs.push({ field: 'tds_lower_valid_to', message: 'Certificate valid to: use dd-mm-yyyy' });
    if (filled.length) Object.assign(body.vendor, { payment_term_id: term ? term.id : '', tds_tax_code_id: tc ? tc.id : '' }, lr ? { tds_lower_rate: Number(lr), tds_lower_cert_no: dtCell_(r.tds_lower_cert_no), tds_lower_valid_to: lv && lv !== 'bad' ? dtYmd_(lv) : '' } : {});
  }
}
/** Drop 17.8: the newer item columns onto the save's body: code, barcode, purchase rate, most to keep, batches, other units, warranty, storage. */
function dtImportItemMore_(r, ib, errs) {
  var lc = function (k) { return dtCell_(r[k]).toLowerCase(); }, put = function (k) { if (dtCell_(r[k])) ib[k] = dtCell_(r[k]); };
  ['code', 'barcode', 'other_barcodes', 'purchase_rate', 'max_stock', 'shelf_life_days', 'retest_interval_days', 'warranty_months', 'store_temp_min_c', 'store_temp_max_c', 'store_rh_min_pct', 'store_rh_max_pct', 'storage_note',
   'qty_tolerance_pct', 'sampling_rate_pct', 'lab_sample_qty', 'stack_limit'].forEach(put);   // Drop 19.76: other barcodes were never read
  ['coa_required', 'lab_testable', 'light_sensitive', 'cold_chain', 'pest_sensitive'].forEach(function (k) { var y = dtYnCell_(r[k]); if (y !== undefined) ib[k] = y; });
  ['stock_count_method', 'odour'].forEach(function (k) { if (dtCell_(r[k])) ib[k] = lc(k); });
  if (dtCell_(r.keep_away_from)) ib.keep_away_from = lc('keep_away_from').split(/\s*,\s*/).filter(String);
  if (dtCell_(r.own_gst_rate)) ib.tax_follows_hsn = !dtYes_(r.own_gst_rate);
  if (dtCell_(r.tracking)) ib.tracking = lc('tracking');
  if (dtCell_(r.pick_rule)) ib.pick_rule = lc('pick_rule');
  ['storage_class_needed', 'hazard_class'].forEach(function (k) { if (dtCell_(r[k])) ib[k] = lc(k); });
  if (dtCell_(r.allergens)) ib.allergens = lc('allergens').split(/\s*,\s*/).filter(String);
  var conv = [];
  [['unit2', 'unit2_factor'], ['unit3', 'unit3_factor']].forEach(function (u) {
    if (!dtCell_(r[u[0]]) && !dtCell_(r[u[1]])) return;
    if (!dtCell_(r[u[0]]) || !(Number(dtCell_(r[u[1]])) > 0)) errs.push({ field: u[0], message: 'Give both the other unit and how many stock units are in one' });
    conv.push({ uom: dtCell_(r[u[0]]).toUpperCase(), factor: dtCell_(r[u[1]]) });
  });
  if (conv.length || dtCell_(r.buy_in) || dtCell_(r.sell_in)) { ib.conversions = conv; ib.purchase_uom = dtCell_(r.buy_in).toUpperCase(); ib.sales_uom = dtCell_(r.sell_in).toUpperCase(); }
}
/** Turn one row into the call the screens make: returns {run: function(), errs: []}. ctx carries names seen earlier in the file. */
function dtImportPrepare_(kind, r, user, ctx) {
  var errs = [], need = function (k, msg) { if (!dtCell_(r[k])) errs.push({ field: k, message: msg || 'Fill this' }); };
  var spec = dtImportSpec_(user)[kind];
  // Drop 17.9.2: a later row of a checklist already started may leave the checklist's own settings blank
  var later = (kind === 'checklists' && !!ctx.groups[dtCell_(r.checklist).toLowerCase()]) || (kind === 'open_orders' && !!ctx.groups['po:' + dtCell_(r.order).toLowerCase()]), own = kind === 'open_orders' ? ['vendor', 'order_date'] : ['event', 'applies_to'];   // Drop 19.87: an order's later rows may leave its vendor and date blank
  spec.cols.forEach(function (c) {
    if (c[2] && !dtCell_(r[c[0]]) && !(later && own.indexOf(c[0]) >= 0)) errs.push({ field: c[0], message: c[1] + ': fill this' });
    var te = dtImportTypeErr_(dtImportType_(kind, c[0]), r[c[0]]); if (te) errs.push({ field: c[0], message: c[1] + ': "' + dtCell_(r[c[0]]) + '" is not ' + te });
    if (c[3] && dtCell_(r[c[0]]) && c[0] !== 'state' && !(c[0] === 'business_category' && user.can('mdm.business_category.create')) && c[0] !== 'parent' && c[0] !== 'location' && c[0] !== 'department' && c[0] !== 'payment_terms' && c[0] !== 'work_rule' && c[0] !== 'shift' && c[0] !== 'shared_credit_limit' && c[0] !== 'tds_code' && c[0] !== 'blood_group' && c[0] !== 'role' && c[3].map(function (x) { return String(x).toLowerCase(); }).indexOf(dtCell_(r[c[0]]).toLowerCase()) < 0)
      errs.push({ field: c[0], message: c[1] + ': "' + dtCell_(r[c[0]]) + '" is not one of the choices' });
  });
  var lc = function (k) { return dtCell_(r[k]).toLowerCase(); };
  if (kind === 'vendors') {
    var bc = dtByName_(Store.find('mdm.business_category', function () { return true; }), r.business_category);
    var cty = dtCountryCell_(r.country), india = cty === 'IN', st = india ? dtStateCell_(r.state) : '';
    if (!cty) errs.push({ field: 'country', message: 'Country: "' + dtCell_(r.country) + '" is not known' });
    if (india && dtCell_(r.state) && !st) errs.push({ field: 'state', message: 'State: "' + dtCell_(r.state) + '" is not known' });
    if (india && !dtCell_(r.state)) errs.push({ field: 'state', message: 'State: fill this (needed in India)' });
    if (india && !dtCell_(r.pin_code)) errs.push({ field: 'pin_code', message: 'PIN code: fill this (needed in India)' });
    var key = (dtCell_(r.gstin) || dtCell_(r.name)).toUpperCase();
    if (ctx.seen[key]) errs.push({ field: 'name', message: 'The same party is on row ' + ctx.seen[key] + ' too' }); else ctx.seen[key] = ctx.rowNo;
    var body = { name: dtCell_(r.name), legal_name: dtCell_(r.legal_name), party_type: lc('party_type') || 'proprietorship', business_category_id: bc ? bc.id : '', gstin: dtCell_(r.gstin).toUpperCase(), pan: dtCell_(r.pan).toUpperCase(),
      msme_category: lc('msme_category') || 'none', udyam_no: dtCell_(r.udyam_no), isCustomer: false, isVendor: true,
      address: { country_code: cty || 'IN', address_line1: dtCell_(r.address_line1), address_line2: dtCell_(r.address_line2), city: dtCell_(r.city), state_code: st, region: india ? '' : dtCell_(r.region), pin_code: dtCell_(r.pin_code) },
      points: [{ channel: 'mobile', country_code: cty || 'IN', value: dtCell_(r.mobile).replace(/[^\d+]/g, ''), label: 'office', is_primary: true }].concat(dtCell_(r.email) ? [{ channel: 'email', country_code: cty || 'IN', value: dtCell_(r.email), label: 'office', is_primary: true }] : []),
      vendor: { vendor_category: lc('vendor_category') }, fromImport: true };
    dtImportPartyMore_(r, user, body, errs, kind);   // Drop 17.8: contact people, bank account, Accounts' fields
    // Drop 23.5: a kind of business not in the list is added when the importer may add kinds (once, however it is spelt in capitals)
    var newKind = dtCell_(r.business_category) && !bc && user.can('mdm.business_category.create') ? dtCell_(r.business_category).replace(/\s+/g, ' ') : '';
    if (newKind && !dtKindSame_(newKind)) { ctx.newKinds = ctx.newKinds || {}; if (!ctx.newKinds[dtKindKey_(newKind)]) ctx.newKinds[dtKindKey_(newKind)] = newKind; }
    if (dtCell_(r.business_category) && !bc && !newKind) errs.push({ field: 'business_category', message: 'Kind of business: "' + dtCell_(r.business_category) + '" is not in the list' });
    return { errs: errs, run: function () {
      if (newKind) {
        var have = dtKindSame_(newKind);
        if (have) body.business_category_id = have.id;
        else if (Tx._dry) body.business_category_id = (Store.find('mdm.business_category', function (b) { return dtBool_(b.is_active); })[0] || {}).id;   // checking only: the kind is added when the row is imported
        else { body.business_category_id = apiKindSave_({ name: newKind, group: KIND_OWN_GROUP_ }, user).id; }
      }
      var x = apiPartySave_(body, user); if (x && x.duplicates) throw new DtError('invalid', 'invalid', [{ field: 'name', message: 'A party with this name, phone or GSTIN already exists: ' + x.duplicates.map(function (d) { return d.name; }).join(', ') }]); return x; } };
  }
  if (kind === 'items') {
    var cat = dtByName_(Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }), r.category);
    if (dtCell_(r.category) && !cat) errs.push({ field: 'category', message: 'Category: "' + dtCell_(r.category) + '" is not in the list' });
    var rate = Number(dtCell_(r.gst_rate).replace('%', '')), tc = Store.find('mdm.tax_code', function (t) { return (t.kind === 'gst' || t.kind === 'gst_nil') && dtNum_(t.gst_rate) === rate && !(t.valid_to && dtDay_(t.valid_to) < dtDay_()); })[0];
    if (dtCell_(r.gst_rate) && !tc) errs.push({ field: 'gst_rate', message: 'GST %: there is no ' + dtCell_(r.gst_rate) + '% rate' });
    if (dtByName_(Store.find('mdm.item', function (i) { return i.company_id === user.companyId && !i.deleted_at; }), r.name)) errs.push({ field: 'name', message: 'An item of this name already exists' });
    if (ctx.seen[lc('name')]) errs.push({ field: 'name', message: 'The same item is on row ' + ctx.seen[lc('name')] + ' too' }); else ctx.seen[lc('name')] = ctx.rowNo;
    var ib = { name: dtCell_(r.name), kind: lc('kind') === 'service' ? 'service' : 'goods', item_type: lc('item_type') || undefined, item_category_id: cat ? cat.id : '', hsn_sac: dtCell_(r.hsn_sac), tax_code_id: tc ? tc.id : '', base_uom: dtCell_(r.base_uom).toUpperCase(),
      rate: dtCell_(r.rate), mrp: dtCell_(r.mrp), floor_price: dtCell_(r.floor_price), reorder_level: dtCell_(r.reorder_level), reorder_qty: dtCell_(r.reorder_qty), safety_stock: dtCell_(r.safety_stock),
      is_critical: dtYes_(r.is_critical), inspection_required: dtYes_(r.inspection_required) };
    dtImportItemMore_(r, ib, errs);   // Drop 17.8
    return { errs: errs, run: function () { return apiItemSave_(ib, user); } };
  }
  if (kind === 'item_categories') {
    var cats = Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; });
    var parent = dtCell_(r.parent) ? dtByName_(cats, r.parent) : null, parentInFile = dtCell_(r.parent) && !parent ? ctx.names[lc('parent')] : null;
    if (dtCell_(r.parent) && !parent && !parentInFile) errs.push({ field: 'parent', message: 'Under: "' + dtCell_(r.parent) + '" is not a category' });
    var led = dtCell_(r.default_ledger) ? Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && String(l.code) === dtCell_(r.default_ledger); })[0] : null;
    if (dtCell_(r.default_ledger) && !led) errs.push({ field: 'default_ledger', message: 'No ledger with code ' + dtCell_(r.default_ledger) });
    ctx.names[lc('name')] = { cls: lc('purchase_class') || (parentInFile || {}).cls || '' };
    return { errs: errs, run: function () {
      var par = parent || (dtCell_(r.parent) ? dtByName_(Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }), r.parent) : null);
      // in a check run a parent from earlier in the file is not saved yet: check this row as a top-level one with the parent's class
      return apiCategorySave_({ name: dtCell_(r.name), parent_id: par ? par.id : '', purchase_class: lc('purchase_class') || (!par && parentInFile ? parentInFile.cls : ''), default_ledger_id: led ? led.id : '', itc_blocked: dtYes_(r.itc_blocked) }, user);
    } };
  }
  if (kind === 'locations') {
    var locs = Store.find('mdm.location', function (l) { return l.company_id === user.companyId; }), pl = dtCell_(r.parent) ? dtByName_(locs, r.parent) : null;
    if (dtCell_(r.parent) && !pl && !ctx.names[lc('parent')]) errs.push({ field: 'parent', message: 'Inside: "' + dtCell_(r.parent) + '" is not a location' });
    if (dtByName_(locs, r.name) || ctx.names[lc('name')]) errs.push({ field: 'name', message: 'A location of this name already exists' });
    ctx.names[lc('name')] = true;
    var lbr = dtCell_(r.branch) ? dtByName_(Store.find('mdm.branch', function (x) { return x.company_id === user.companyId; }), r.branch) : null;
    if (dtCell_(r.branch) && !lbr) errs.push({ field: 'branch', message: 'Branch: "' + dtCell_(r.branch) + '" is not a branch' });
    return { errs: errs, run: function () {   // Drop 19.76: through the Locations screen's own save (codes, nesting, ranges and capacity are checked there)
      var par = pl || (dtCell_(r.parent) ? dtByName_(Store.find('mdm.location', function (l) { return l.company_id === user.companyId; }), r.parent) : null);
      return apiLocationSave_({ name: dtCell_(r.name), code: dtCell_(r.code), kind: lc('location_type'), parent_id: par ? par.id : '', branch_id: lbr ? lbr.id : '', holds_stock: dtCell_(r.holds_stock) ? dtYes_(r.holds_stock) : true,
        storage_class: lc('storage_class'), temp_min_c: dtCell_(r.temp_min_c), temp_max_c: dtCell_(r.temp_max_c), rh_min_pct: dtCell_(r.rh_min_pct), rh_max_pct: dtCell_(r.rh_max_pct), capacity: dtCell_(r.capacity), capacity_uom: dtCell_(r.capacity_uom).toUpperCase(), status: 'active', note: dtCell_(r.note) }, user);
    } };
  }
  if (kind === 'branches') {
    var bst = dtStateCell_(r.state), od = dtDateCell_(r.opened_on);
    if (dtCell_(r.state) && !bst) errs.push({ field: 'state', message: 'State: "' + dtCell_(r.state) + '" is not known' });
    if (od === 'bad') errs.push({ field: 'opened_on', message: 'Opened on: use dd-mm-yyyy' });
    return { errs: errs, run: function () { return apiBranchSave_({ name: dtCell_(r.name), branch_type: lc('branch_type'), gstin: dtCell_(r.gstin), address_line1: dtCell_(r.address_line1), address_line2: dtCell_(r.address_line2), city: dtCell_(r.city), state_code: bst, pin_code: dtCell_(r.pin_code), phone: dtCell_(r.phone), email: dtCell_(r.email), opened_on: od && od !== 'bad' ? od : '' }, user); } };
  }
  if (kind === 'opening_stock') {
    var it = dtByName_(Store.find('mdm.item', function (i) { return i.company_id === user.companyId && !i.deleted_at; }), r.item);
    if (dtCell_(r.item) && !it) errs.push({ field: 'item', message: 'Item: "' + dtCell_(r.item) + '" is not in the item list' });
    var lo = dtCell_(r.location) ? dtByName_(Store.find('mdm.location', function (l) { return l.company_id === user.companyId; }), r.location) : null;
    if (dtCell_(r.location) && !lo) errs.push({ field: 'location', message: 'Location: "' + dtCell_(r.location) + '" is not known' });
    var lotted = it && Stock.tracked(it), md = dtDateCell_(r.mfg_date), ed = dtDateCell_(r.expiry_date);
    if (md === 'bad') errs.push({ field: 'mfg_date', message: 'Made on: use dd-mm-yyyy' });
    if (ed === 'bad') errs.push({ field: 'expiry_date', message: 'Expires on: use dd-mm-yyyy' });
    if (it && !lotted && (dtCell_(r.batch_no) || md || ed)) errs.push({ field: 'batch_no', message: it.name + ' is not kept by batch: leave the batch columns blank' });
    if (lotted && !dtCell_(r.batch_no)) errs.push({ field: 'batch_no', message: it.name + ' is kept by batch: give the batch (one row a batch)' });
    if (!lotted) { if (it && ctx.seen[it.id]) errs.push({ field: 'item', message: 'The same item is on row ' + ctx.seen[it.id] + ' too' }); else if (it) ctx.seen[it.id] = ctx.rowNo;
      return { errs: errs, run: function () { return apiItemOpening_({ id: it.id, qty: dtCell_(r.qty), unit_cost: dtCell_(r.unit_cost), location_id: lo ? lo.id : '' }, user); } }; }
    // Drop 19.76: the rows of one item kept by batch (same place and cost) open it together, as the item screen does
    var gk = 'os:' + it.id, og = ctx.groups[gk];
    if (og && ((lo ? lo.id : '') !== og.loc || Number(dtCell_(r.unit_cost)) !== og.cost)) errs.push({ field: 'unit_cost', message: 'The batches of ' + it.name + ' open at one place and one cost: as on row ' + og.firstRow });
    if (!og) og = ctx.groups[gk] = { name: it.name, firstRow: ctx.rowNo, loc: lo ? lo.id : '', cost: Number(dtCell_(r.unit_cost)), batches: [],
      save: function () { var q = og.batches.reduce(function (a, x) { return a + Number(x.qty || 0); }, 0); return apiItemOpening_({ id: it.id, qty: q, unit_cost: og.cost, location_id: og.loc, batches: og.batches }, user); } };
    og.batches.push({ batch_no: dtCell_(r.batch_no), mfg_date: md && md !== 'bad' ? md : '', expiry_date: ed && ed !== 'bad' ? ed : '', qty: dtCell_(r.qty) });
    return { errs: errs, group: og, run: null };
  }
  if (kind === 'opening_dues') {
    var pt = dtByName_(Store.find('mdm.party', function (x) { return x.company_id === user.companyId && x.status === 'active'; }), r.party);
    if (dtCell_(r.party) && !pt) errs.push({ field: 'party', message: 'Party: "' + dtCell_(r.party) + '" is not in the party list' });
    var dd = dtDateCell_(r.document_date), due = dtDateCell_(r.due_date), amt = Number(dtCell_(r.amount).replace(/,/g, ''));
    if (dd === 'bad' || (dtCell_(r.document_date) && !dd)) errs.push({ field: 'document_date', message: 'Bill date: use dd-mm-yyyy' });
    if (due === 'bad') errs.push({ field: 'due_date', message: 'Due date: use dd-mm-yyyy' });
    if (!(amt > 0)) errs.push({ field: 'amount', message: 'Amount: a number above 0' });
    if (dtCell_(r.side) && lc('side') !== 'payable') errs.push({ field: 'side', message: 'Only what we owe vendors (payable) is opened here' });
    return { errs: errs, run: function () { return dtOpeningDue_(user, pt, 'payable', dtCell_(r.document_no), dd, due && due !== 'bad' ? due : dd, amt); } };
  }
  if (kind === 'checklists') {
    var nm = dtCell_(r.checklist), g = ctx.groups[nm.toLowerCase()];
    var from = dtDateCell_(r.effective_from), fromYmd = from && from !== 'bad' ? dtYmd_(from) : '';
    if (from === 'bad') errs.push({ field: 'effective_from', message: 'Applies from: use dd-mm-yyyy' });
    if (g) {   // Drop 17.9.2: a later row may leave the checklist's settings blank; a different value is refused
      [['event', g.kind, 'When it is used'], ['applies_to', g.scope, 'Applies to'], ['applies_to_name', g.target, 'Which item, category or party'], ['required', g.reqText, 'Must be filled'], ['effective_from', g.fromYmd, 'Applies from']].forEach(function (c) {
        var v = c[0] === 'effective_from' ? fromYmd : c[0] === 'applies_to_name' ? dtCell_(r[c[0]]).toLowerCase() : c[0] === 'required' ? (dtCell_(r.required) ? (dtYes_(r.required) ? 'yes' : 'no') : '') : lc(c[0]);
        if (v && v !== String(c[1] || '').toLowerCase()) errs.push({ field: c[0], message: c[2] + ': differs from row ' + g.firstRow + ' of ' + nm + ' (leave it blank, or the same)' });
      });
    }
    if (!g) {
      g = ctx.groups[nm.toLowerCase()] = { name: nm, kind: lc('event'), scope: lc('applies_to') || 'all', required: dtYes_(r.required), params: [], firstRow: ctx.rowNo,
        target: dtCell_(r.applies_to_name), reqText: dtCell_(r.required) ? (dtYes_(r.required) ? 'yes' : 'no') : 'no', fromYmd: fromYmd, effective_from: fromYmd };
      if (g.kind === 'lab' && ['item', 'category'].indexOf(g.scope) < 0) errs.push({ field: 'applies_to', message: 'A lab checklist applies to an item or a category' });
      var sc = g.scope, target = dtCell_(r.applies_to_name);
      if (sc === 'item') { var ii = dtByName_(Store.find('mdm.item', function (i) { return i.company_id === user.companyId; }), target); if (!ii) errs.push({ field: 'applies_to_name', message: 'Item "' + target + '" is not in the item list' }); else g.item_id = ii.id; }
      if (sc === 'category') { var cc = dtByName_(Store.find('mdm.item_category', function (c) { return c.company_id === user.companyId; }), target); if (!cc) errs.push({ field: 'applies_to_name', message: 'Category "' + target + '" is not known' }); else g.item_category_id = cc.id; }
      if (sc === 'party') { var pp = dtByName_(Store.find('mdm.party', function (x) { return x.company_id === user.companyId; }), target); if (!pp) errs.push({ field: 'applies_to_name', message: 'Party "' + target + '" is not in the party list' }); else g.party_id = pp.id; }
    }
    if (dtCell_(r.mandatory) && !/^(yes|no|y|n)$/i.test(dtCell_(r.mandatory))) errs.push({ field: 'mandatory', message: 'Mandatory: yes or no' });
    if (g.kind === 'lab' && ['number', 'pass_fail', 'grade'].indexOf(lc('value_kind')) < 0) errs.push({ field: 'value_kind', message: 'Answer: the lab reads number, pass_fail or grade' });
    g.params.push({ parameter: dtCell_(r.parameter), kind: lc('value_kind'), mandatory: dtCell_(r.mandatory) ? dtYes_(r.mandatory) : undefined, min: dtCell_(r.min), max: dtCell_(r.max), goodMin: dtCell_(r.good_min), goodMax: dtCell_(r.good_max),
      target: dtCell_(r.target), sample: dtCell_(r.sample_size), unit: dtCell_(r.unit), method: dtCell_(r.method), evidence: lc('evidence') });
    var pin = dtCheckParamsIn_([g.params[g.params.length - 1]]); errs = errs.concat(pin.errs);
    return { errs: errs, group: g, run: null };
  }
  if (kind === 'open_orders') {   // Drop 19.87: rows with the same order number make one order, saved whole
    var on = dtCell_(r.order), og = ctx.groups['po:' + on.toLowerCase()];
    var opt0 = dtByName_(Store.find('mdm.party', function (x) { return x.company_id === user.companyId; }), r.vendor) || dtByName_(Store.find('mdm.party', function (x) { return x.company_id === user.companyId; }), r.vendor, 'legal_name');
    var ov = opt0 ? dtVendorByParty_(opt0.id) : null, ois = Store.find('mdm.item', function (i) { return i.company_id === user.companyId && !i.deleted_at; }), oit = dtByName_(ois, r.item) || dtByName_(ois, r.item, 'code');
    var odate = dtDateCell_(r.order_date), oexp = dtDateCell_(r.expected), oq = Number(dtCell_(r.qty)), orc = dtCell_(r.received) === '' ? 0 : Number(dtCell_(r.received)), orate = Number(dtCell_(r.rate)), odis = dtCell_(r.discount_pct) === '' ? 0 : Number(dtCell_(r.discount_pct));
    if (dtCell_(r.vendor) && !ov) errs.push({ field: 'vendor', message: 'Vendor: "' + dtCell_(r.vendor) + '" is not a vendor' });
    if (og && !dtCell_(r.order_date)) odate = og.date;
    if (dtCell_(r.item) && !oit) errs.push({ field: 'item', message: 'Item: "' + dtCell_(r.item) + '" is not in the item list' });
    if (!odate || odate === 'bad') errs.push({ field: 'order_date', message: 'Order date: use dd-mm-yyyy' });
    if (oexp === 'bad') errs.push({ field: 'expected', message: 'Expected by: use dd-mm-yyyy' });
    if (!(oq > 0)) errs.push({ field: 'qty', message: 'Quantity ordered: more than 0' });
    if (!(orc >= 0) || orc >= oq) errs.push({ field: 'received', message: 'Already received: 0 or more, less than ordered (an order received in full is not open)' });
    if (!(orate > 0)) errs.push({ field: 'rate', message: 'Rate before GST: more than 0' });
    if (!(odis >= 0 && odis < 100)) errs.push({ field: 'discount_pct', message: 'Discount %: 0 to under 100' });
    if (on && Store.find('purchase.purchase_order', function (o) { return o.company_id === user.companyId && o.status !== 'cancelled' && o.quotes_note === 'Opened from the old books: ' + on; }).length) errs.push({ field: 'order', message: 'Order ' + on + ' is opened already' });
    if (og && dtCell_(r.vendor) && ov && og.vendor !== opt0.id) errs.push({ field: 'vendor', message: 'Vendor: differs from row ' + og.firstRow + ' of order ' + on });
    if (!og) og = ctx.groups['po:' + on.toLowerCase()] = { name: on, firstRow: ctx.rowNo, vendor: opt0 ? opt0.id : '', date: odate, expected: oexp && oexp !== 'bad' ? oexp : '', lines: [],
      save: function () { return dtOpenPoSave_(user, og); } };
    og.lines.push({ item_id: oit ? oit.id : '', qty: oq, received: orc, rate: orate, discount_pct: odis });
    return { errs: errs, group: og, run: null };
  }
  if (kind === 'vendor_items') {   // Drop 19.68
    var vpt = dtByName_(Store.find('mdm.party', function (x) { return x.company_id === user.companyId && x.status !== 'inactive'; }), r.vendor) || dtByName_(Store.find('mdm.party', function (x) { return x.company_id === user.companyId; }), r.vendor, 'legal_name');
    var vv = vpt ? dtVendorByParty_(vpt.id) : null;
    var vits = Store.find('mdm.item', function (i) { return i.company_id === user.companyId && !i.deleted_at; }), vit = dtByName_(vits, r.item) || dtByName_(vits, r.item, 'code');
    if (dtCell_(r.vendor) && !vv) errs.push({ field: 'vendor', message: 'Vendor: "' + dtCell_(r.vendor) + '" is not a vendor' });
    if (dtCell_(r.item) && !vit) errs.push({ field: 'item', message: 'Item: "' + dtCell_(r.item) + '" is not in the item list' });
    ['preference', 'lead_days', 'min_order'].forEach(function (k) { var c = dtCell_(r[k]); if (c && !(Number(c) >= 0)) errs.push({ field: k, message: k.replace('_', ' ') + ': a number' }); });
    ctx.seenVi = ctx.seenVi || {}; var vk = (vv ? vpt.id : '') + '|' + (vit ? vit.id : '');
    if (vv && vit) { if (ctx.seenVi[vk]) errs.push({ field: 'item', message: 'The same vendor and item are on row ' + ctx.seenVi[vk] + ' too' }); else ctx.seenVi[vk] = ctx.rowNo; }
    return { errs: errs, run: function () {
      var cur = Store.find('mdm.vendor_item', function (x) { return x.vendor_party_id === vpt.id && x.item_id === vit.id; })[0];
      var pref = dtCell_(r.preference) ? Number(dtCell_(r.preference)) : cur ? dtNum_(cur.preference) : Store.find('mdm.vendor_item', function (x) { return x.item_id === vit.id; }).length + 1;
      var row = { vendor_party_id: vpt.id, item_id: vit.id, preference: pref, lead_time_days: dtCell_(r.lead_days) || (cur ? cur.lead_time_days : ''), min_order_qty: dtCell_(r.min_order) || (cur ? cur.min_order_qty : '') };
      var res = {};
      Tx.run('vendor_items', user, function (tx) { res.row = cur ? tx.update('mdm.vendor_item', cur.id, row) : tx.insert('mdm.vendor_item', row); });
      return res.row;
    } };
  }
  throw new DtError('invalid', 'Unknown kind');
}

/** Opening dues: what a party owed us (or we owed them) when the books moved here. */
function dtOpeningDue_(user, pt, side, no, date, due, amt) {   // pstores: vendors only (side payable), in rupees
  if (side !== 'payable') throw new DtError('invalid', 'invalid', [{ field: 'side', message: 'Only what we owe vendors is opened here' }]);
  var ven = dtVendorByParty_(pt.id);
  if (!ven) throw new DtError('invalid', 'invalid', [{ field: 'party', message: pt.name + ' is not a vendor' }]);
  if (Store.find('fin.open_item', function (x) { return x.party_id === pt.id && x.kind === 'opening' && x.document_no === no; }).length) throw new DtError('invalid', 'invalid', [{ field: 'document_no', message: 'Bill ' + no + ' of ' + pt.name + ' is already in the opening dues' }]);
  var res = {};
  Tx.run('opening_due', user, function (tx) {
    var ctl = ven.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control');
    var jl = [{ ledger_id: Ledger.setting(user, 'ledger.opening'), debit: amt }, { ledger_id: ctl, credit: amt, party_id: pt.id, _p: true }];
    var src = Utilities.getUuid(), fy = Ledger.year(user, new Date()), start = dtDay_(fy.start_date), jd = date < start ? start : date;   // the bill may be from an earlier year: the entry opens this year's books
    var je = Ledger.post(tx, user, { voucherType: 'opening', date: jd, documentDate: date, sourceTable: 'fin.open_item', sourceId: src, module: 'C5', narration: 'Opening due: ' + pt.name + ' · ' + no, lines: jl });
    res.oi = tx.insert('fin.open_item', Object.assign({ id: src, party_id: pt.id, side: side, kind: 'opening', journal_line_id: je._lines.filter(function (l) { return l._p; })[0]._line.id, document_no: no, document_date: date, due_date: due, amount: amt, balance: amt, status: 'open' }));
  });
  return res.oi;
}

/**
 * p: {kind, rows: [{...}], firstRow (the sheet row of rows[0]), fileName, batchId?}.
 * check: every row validated through the real save without writing. run: the rows that pass are saved; failures are reported.
 */
function apiImportRows_(p, user, check) {
  var spec = dtImportSpec_(user)[p.kind]; if (!spec) throw new DtError('invalid', 'Unknown kind');
  if (!user.can(spec.perm)) throw new DtError('no_access', 'You may not add ' + spec.label.toLowerCase());
  var rows = (p.rows || []).filter(function (r) { return Object.keys(r).some(function (k) { return dtCell_(r[k]); }); });
  if (!rows.length) throw new DtError('invalid', 'The file has no rows under the column keys');
  if (rows.length > 500) throw new DtError('invalid', 'At most 500 rows at a time');
  var first = Number(p.firstRow || 3), ctx = { seen: {}, names: {}, groups: {}, fill: {}, rowNo: 0 }, out = [], okCount = 0, started = Date.now();
  var attempt = function (fn) {
    Tx._dry = !!check;
    try { fn(); return null; }
    catch (e) { if (e instanceof DtError && e.code === 'dry_ok') return null; if (e instanceof DtError) return e.errors.length ? e.errors : [{ message: e.message }]; return [{ message: 'Something went wrong: ' + (e && e.message) }]; }
    finally { Tx._dry = false; }
  };
  var label = function (k) { var c = spec.cols.filter(function (x) { return x[0] === k; })[0]; return c ? c[1] : ''; };
  var groups = [];
  rows.forEach(function (r, i) {
    ctx.rowNo = first + i;
    if (!check && Date.now() - started > 270000) { out.push({ row: ctx.rowNo, errors: [{ message: 'Not done: time ran out. Import the remaining rows again.' }] }); return; }
    var prep;
    try { prep = dtImportPrepare_(p.kind, r, user, ctx); } catch (e) { out.push({ row: ctx.rowNo, errors: [{ message: e.message }] }); return; }
    var errs = prep.errs;
    if (prep.group) { if (groups.indexOf(prep.group) < 0) groups.push(prep.group); (prep.group.rows = prep.group.rows || []).push(ctx.rowNo); if (errs.length) prep.group.bad = true; }
    else if (!errs.length) errs = attempt(prep.run) || [];
    if (errs.length) out.push({ row: ctx.rowNo, errors: errs.map(function (e) { return { field: e.field || '', message: (e.message === 'msg.required' ? (label(e.field) || e.field) + ': fill this' : e.message) }; }) });
    else if (!prep.group) okCount++;
  });
  groups.forEach(function (g) {   // a checklist (or an item's batches) is saved whole, from all its rows
    if (g.bad) return;
    var errs = attempt(g.save || function () { apiChecklistSaveAny_({ name: g.name, kind: g.kind, scope: g.scope, item_id: g.item_id, item_category_id: g.item_category_id, party_id: g.party_id, required: g.required, effective_from: g.effective_from, params: g.params }, user); });
    if (errs && errs.length) out.push({ row: g.firstRow, errors: errs.map(function (e) { return { field: e.field || '', message: g.name + ': ' + e.message }; }) });
    else okCount += g.rows.length;
  });
  var nk = Object.keys(ctx.newKinds || {}).map(function (k) { return ctx.newKinds[k]; });   // Drop 23.5
  if (nk.length && typeof dtNote_ === 'function') dtNote_((check ? 'Kinds of business to be added (group ' + KIND_OWN_GROUP_ + '): ' : 'Kinds of business added (group ' + KIND_OWN_GROUP_ + '): ') + nk.join(', '));
  var res = { rows: rows.length, ok: okCount, failed: rows.length - okCount, errors: out.sort(function (a, b) { return a.row - b.row; }), checked: !!check };
  if (!check) {
    Tx.run('import_log', user, function (tx) {
      var row = { kind: p.kind, file_name: String(p.fileName || '').slice(0, 200), rows_total: rows.length, rows_ok: okCount, rows_failed: rows.length - okCount,
        status: okCount === rows.length ? 'imported' : okCount ? 'partly_imported' : 'failed', errors: JSON.stringify(out.slice(0, 200)), imported_by: user.id, imported_at: new Date() };
      var b = p.batchId ? Store.get('cfg.import_batch', p.batchId) : null;
      if (b) { row.rows_total += dtNum_(b.rows_total); row.rows_ok += dtNum_(b.rows_ok); row.rows_failed += dtNum_(b.rows_failed); row.status = row.rows_ok === row.rows_total ? 'imported' : row.rows_ok ? 'partly_imported' : 'failed'; tx.update('cfg.import_batch', b.id, row); res.batchId = b.id; }
      else res.batchId = tx.insert('cfg.import_batch', row).id;
      tx.log('cfg.import_batch', res.batchId, 'insert', spec.label + ': ' + okCount + ' of ' + rows.length + ' rows imported' + (p.fileName ? ' from ' + p.fileName : ''));
    });
  }
  return res;
}
