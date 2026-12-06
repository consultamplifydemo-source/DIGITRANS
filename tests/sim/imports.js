// Drop 19.76: the Excel templates, three passes.
//  1. Every column a template offers is read by the import (none left behind), and the choices it lists are accepted.
//  2. Every kind's example row and a row with only the required columns pass the check; a blank required column is refused.
//  3. A row with every column filled is imported and each value is read back from what was saved.
process.env.DT_PV = '1';   // the live system's checks on GST numbers, PANs and party documents
const { check, signInAs, addUser, done } = require('./lib.js');
const fs = require('fs'), path = require('path');
const ok = (r, what) => { if (!r.ok) throw new Error(what + ' ' + JSON.stringify(r).slice(0, 800)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const changes = ['X2', 'EXP', 'SER', 'EXIM', 'X10', 'COM', 'C9', 'QC', 'WAR', 'X1'].filter(c => !Modules.on(Store.all('mdm.company')[0].id)[c]).map(c => ({ code: c, on: true }));
if (changes.length) ok(api('modules.apply', { changes }, dt), 'modules');
const acc = addUser(dt, 'Ravi Admin', 'ravi1976@demo.in', ['CLIENT_SUPER']);   // the Super admin imports parties with Accounts' columns
const owner = addUser(dt, 'Omana Owner', 'omana1976@demo.in', ['OWNER']);
const smgr = addUser(dt, 'Sunil Sales', 'sunil1976@demo.in', ['SALES_MGR']);
const spec = () => ok(api('imports.spec', {}, dt), 'spec').kinds;
const run = (tok, kind, rows, checkOnly) => ok(api(checkOnly ? 'imports.check' : 'imports.run', { kind, rows, firstRow: 3, fileName: kind + '.xlsx' }, tok), kind);
const onHand = id => Store.find('purchase.stock_balance', b => b.item_id === id).reduce((a, b) => a + Number(b.on_hand || 0), 0);
const errs = r => JSON.stringify(r.errors || []);
const bcat = Store.all('mdm.business_category')[0].name;

// ================= pass 1: every column is read
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'Import.gs'), 'utf8');
const prep = src.slice(src.indexOf('function dtImportPartyMore_'), src.indexOf('function dtOpeningDue_'));
const sp = spec();
const unread = [];
Object.entries(sp).forEach(([kind, s]) => s.cols.forEach(c => {
  const k = c.key, built = /^contact[12]_/.test(k) ? k.replace(/^contact[12]_/, '') : null;
  const read = new RegExp("r\\." + k + "\\b|r\\['" + k + "'\\]|'" + k + "'").test(prep) || (built && prep.includes("k + '" + built + "'"));
  if (!read) unread.push(kind + '.' + k);
}));
check('pass 1: every column of every template is read by the import (' + Object.values(sp).reduce((n, s) => n + s.cols.length, 0) + ' columns, ' + Object.keys(sp).length + ' kinds)', !unread.length, unread);
const capsOk = Object.values(sp).every(s => s.cols.every(c => c.caption && c.key && /^[a-z0-9_]+$/.test(c.key)));
check('pass 1: every column has a caption and a plain key', capsOk);
const dupKeys = Object.entries(sp).filter(([k, s]) => new Set(s.cols.map(c => c.key)).size !== s.cols.length).map(([k]) => k);
check('pass 1: no key twice in a template', !dupKeys.length, dupKeys);

// ================= pass 2: each example row, on the fresh system: only the masters it names may be missing
const NAMES_MASTER = /is not in the item list|is not in the party list|is not saved|is not on the chart|is not a vendor|is not a designation|is not a position|is not a category|is not known|is not set up/;
const exBad = [];
Object.entries(sp).forEach(([kind, s]) => {
  const tok = ['customers', 'vendors', 'opening_dues'].includes(kind) ? acc : dt;
  const x = run(tok, kind, [s.example], true);
  (x.errors || []).forEach(e => e.errors.forEach(m => { if (!NAMES_MASTER.test(m.message)) exBad.push(kind + '.' + m.field + ': ' + m.message); }));
});
check('pass 2: every template\'s example row passes the check (apart from masters it names that are not there yet)', !exBad.length, exBad);

// ================= pass 4: the templates against the database (the dictionary)
const map = global.IMPORT_DB_;
const notMapped = [], notThere = [], stale = [], noType = [];
Object.entries(sp).forEach(([kind, s]) => {
  s.cols.forEach(c => { const d = dtImportDb_(kind, c.key); if (!d) notMapped.push(kind + '.' + c.key); else if (!d.col) notThere.push(kind + '.' + c.key + ' -> ' + d.full); if (d && c.db !== d.full) noType.push(kind + '.' + c.key); });
  Object.keys((map[kind] || [0, {}])[1]).forEach(k => { if (!s.cols.some(c => c.key === k)) stale.push(kind + '.' + k); });
});
check('pass 4: every template column names the database column it fills', !notMapped.length, notMapped);
check('pass 4: every one of those columns is in the dictionary', !notThere.length, notThere);
check('pass 4: no column is mapped that a template does not carry', !stale.length, stale);
check('pass 4: the template definition sent to the page carries each column\'s database column and type', !noType.length && sp.items.cols.find(c => c.key === 'reorder_level').type.kind === 'number' && sp.branches.cols.find(c => c.key === 'opened_on').type.kind === 'date' && sp.customers.cols.find(c => c.key === 'gstin').type.max === 15, noType);
// choices: what a template lists is what the database column takes
const chOut = [], chUnoffered = [];
const FEWER = { 'items.item_type': 'service is set by Goods or service (Drop 23.3)', 'locations.location_type': 'the Locations screen makes only these kinds; transit, job worker and customer places are made by their own screens',
  'items.tracking': 'all offered', 'employees.attendance_mode': 'all offered' };
Object.entries(sp).forEach(([kind, s]) => s.cols.forEach(c => {
  const d = dtImportDb_(kind, c.key); if (!d || !d.col || d.lookup || !d.col.ch) return;
  const dict = d.col.ch.split(',').map(x => x.trim()).filter(Boolean);
  if (!c.choices) { chOut.push(kind + '.' + c.key + ': the database takes ' + dict.join('/') + ' but the template lists no choices'); return; }
  c.choices.forEach(v => { if (!dict.includes(String(v))) chOut.push(kind + '.' + c.key + '=' + v + ' is not a value of ' + d.full); });
  const missing = dict.filter(v => !c.choices.includes(v));
  if (missing.length && !FEWER[kind + '.' + c.key]) chUnoffered.push(kind + '.' + c.key + ': ' + missing.join(', '));
}));
check('pass 4: every choice a template lists is a value its database column takes, and coded columns list their choices', !chOut.length, chOut);
check('pass 4: a template lists every value of its column, or says why not', !chUnoffered.length, chUnoffered);
// every column a person enters on the screens is in a template, or is listed here with why it is not
const MAIN = { customers: ['mdm.party', 'mdm.customer', 'mdm.party_address'], vendors: ['mdm.party', 'mdm.vendor', 'mdm.party_address'], items: ['mdm.item'], item_categories: ['mdm.item_category'],
  locations: ['mdm.location'], branches: ['mdm.branch'], opening_dues: ['fin.open_item'], fixed_assets: ['mdm.asset'], checklists: ['mdm.item_checklist', 'mdm.item_check_param'], leads: ['sales.lead'],
  vendor_items: ['mdm.vendor_item'], designations: ['mdm.designation'], work_sites: ['mdm.work_site'], positions: ['mdm.position'], employees: ['mdm.employee'] };
const SYS = 'set by the app (status, numbering, links, who and when)';
const WHY = {
  'mdm.party.gst_registration': 'worked out by the save from the GSTIN', 'mdm.party.verification': 'Accounts verifies a party after it is saved', 'mdm.party.returned_reason': 'Accounts verifies a party after it is saved',
  'mdm.party.verified_by': SYS, 'mdm.party.verified_on': SYS, 'mdm.party.merged_into_party_id': 'set when two parties are merged', 'mdm.party.status': SYS,
  'mdm.customer.party_id': SYS, 'mdm.customer.source': 'set when a lead becomes a customer', 'mdm.customer.default_shipping_address_id': 'shipping addresses are added on the party screen, one by one',
  'mdm.customer.since': SYS, 'mdm.customer.status': SYS, 'mdm.customer.credit_status': 'Accounts puts a customer on hold or blocks it later; a new one is open', 'mdm.customer.receivable_ledger_id': 'the receivables control ledger, set by the app',
  'mdm.customer.tcs_applicable': 'set on TDS and TCS returns › TCS set-up', 'mdm.customer.tan': 'set on TDS and TCS returns, where TDS kept back by customers is matched', 'mdm.customer.tcs_declaration': 'set on TDS and TCS returns › TCS set-up',
  'mdm.vendor.party_id': SYS, 'mdm.vendor.since': SYS, 'mdm.vendor.status': 'a vendor goes through its approval steps on the Vendors screen', 'mdm.vendor.status_reason': SYS, 'mdm.vendor.status_changed_by': SYS, 'mdm.vendor.status_changed_on': SYS,
  'mdm.vendor.reviewed_by': SYS, 'mdm.vendor.activated_by': SYS, 'mdm.vendor.temporary_po_id': 'only for an emergency order', 'mdm.vendor.payable_ledger_id': 'the payables control ledger, set by the app', 'mdm.vendor.tds_section': 'taken from the TDS code',
  'mdm.vendor.portal_token_hash': 'the vendor portal link, made on the vendor screen', 'mdm.vendor.portal_expires_on': 'the vendor portal link, made on the vendor screen', 'mdm.vendor.portal_sent_at': SYS, 'mdm.vendor.portal_last_seen_at': SYS,
  'mdm.party_address.party_id': SYS, 'mdm.party_address.address_kind': 'the billing address', 'mdm.party_address.label': 'the billing address', 'mdm.party_address.district': 'not on the party screen', 'mdm.party_address.gstin': 'the party\'s GSTIN column',
  'mdm.party_address.is_default': 'the billing address is the default',
  'mdm.item.description': 'not on the item screen', 'mdm.item.photo_document_id': 'a photo is added on the item screen', 'mdm.item.packaging_form': 'set by the save', 'mdm.item.supply_nature': 'set by the save',
  'mdm.item.principal_item_id': 'not on the item screen', 'mdm.item.is_purchased': 'set by the save from the kind', 'mdm.item.is_sold': 'set by the save from the kind', 'mdm.item.is_stocked': 'set by the save from the kind',
  'mdm.item.lead_time_days': 'kept per vendor: Vendor items, lead days', 'mdm.item.preferred_vendor_party_id': 'kept per vendor: Vendor items, preference', 'mdm.item.tax_status': 'Accounts checks the tax after the save',
  'mdm.item.tax_verified_by': SYS, 'mdm.item.tax_verified_on': SYS, 'mdm.item.valuation_method': 'weighted average for every item', 'mdm.item.inventory_ledger_id': 'from the item category', 'mdm.item.cogs_ledger_id': 'from the item category',
  'mdm.item.income_ledger_id': 'from the item category', 'mdm.item.expense_ledger_id': 'from the item category', 'mdm.item.inspection_plan': 'the Checklists template', 'mdm.item.catalogue_status': 'temporary items come only from an order', 'mdm.item.status': SYS,
  'mdm.item.tcs_tax_code_id': 'set on TDS and TCS returns › TCS set-up',
  'mdm.item_category.default_tax_code_id': 'not on the category screen: GST follows the HSN code', 'mdm.item_category.sampling_rate_pct': 'set on Settings › lab sampling, by category', 'mdm.item_category.storage_defaults': 'set on the category\'s Details for this category screen', 'mdm.item_category.status': SYS,
  'mdm.location.allow_negative': 'never: stock may not go below nil', 'mdm.location.job_worker_party_id': 'made by Job work', 'mdm.location.owner_party_id': 'made by Client stock', 'mdm.location.status': SYS,
  'mdm.branch.country_code': 'branches are in India', 'mdm.branch.district': 'not on the branch screen', 'mdm.branch.region': 'branches are in India', 'mdm.branch.closed_on': 'a branch is closed later, on the branch screen',
  'fin.open_item.employee_id': 'opening dues are of parties', 'fin.open_item.kind': 'opening', 'fin.open_item.journal_line_id': SYS, 'fin.open_item.amount': 'the amount due in rupees: the Amount column, times the rate when in a currency', 'fin.open_item.status': SYS, 'fin.open_item.msme_deadline': 'worked out from the bill date',
  'mdm.asset.asset_no': SYS, 'mdm.asset.is_opening': 'yes: assets already had', 'mdm.asset.disposed_on': 'a disposal is entered later', 'mdm.asset.note': 'not on the asset screen', 'mdm.asset.status': SYS,
  'mdm.item_checklist.item_category_id': 'the Which item, category or party column', 'mdm.item_checklist.party_id': 'the Which item, category or party column', 'mdm.item_checklist.version_no': SYS, 'mdm.item_checklist.status': SYS, 'mdm.item_checklist.note': 'not on the checklist screen',
  'mdm.item_check_param.item_checklist_id': SYS, 'mdm.item_check_param.seq': 'the order of the rows', 'mdm.item_check_param.criticality': 'set from Mandatory',
  'sales.lead.lead_no': SYS, 'sales.lead.lead_date': SYS, 'sales.lead.stage': 'a new lead is new', 'sales.lead.party_id': 'set when the lead becomes a customer', 'sales.lead.lost_reason': 'set when a lead is lost', 'sales.lead.lost_note': 'set when a lead is lost', 'sales.lead.closed_on': SYS,
  'mdm.designation.status': SYS, 'mdm.designation.jd_purpose': 'the job description is written on its own screen', 'mdm.designation.jd_duties': 'the job description is written on its own screen', 'mdm.designation.jd_qualification': 'the job description is written on its own screen',
  'mdm.designation.jd_experience': 'the job description is written on its own screen', 'mdm.designation.jd_skills': 'the job description is written on its own screen',
  'mdm.work_site.country_code': 'work sites are in India', 'mdm.work_site.district': 'not on the work site screen', 'mdm.work_site.region': 'work sites are in India', 'mdm.work_site.status': SYS,
  'mdm.position.cost_centre_id': 'not on the position screen', 'mdm.position.status': 'a new position waits for the Owner or GM', 'mdm.position.approved_by': SYS, 'mdm.position.acting_holder_employee_id': 'an acting charge is a move', 'mdm.position.acting_until': 'an acting charge is a move',
  'mdm.employee.display_name': 'made from the names', 'mdm.employee.party_id': 'not on the employee screen', 'mdm.employee.probation_end_date': 'worked out from the probation days', 'mdm.employee.confirmation_date': 'set when HR confirms the person',
  'mdm.employee.exit_kind': 'set by a separation', 'mdm.employee.previous_employee_id': 'set by a transfer between group companies', 'mdm.employee.service_from': 'set by a transfer between group companies', 'mdm.employee.country_code': 'the home address is in India',
  'mdm.employee.district': 'not on the employee screen', 'mdm.employee.region': 'the home address is in India', 'mdm.employee.bank_verified_by': 'a second person checks the bank details', 'mdm.employee.bank_verified_on': 'a second person checks the bank details',
  'mdm.employee.photo_file_ref': 'the photograph is taken on the screen', 'mdm.employee.profile_submitted_at': 'set when the person submits My profile', 'mdm.employee.status': SYS, 'mdm.employee.suspended_from': 'a suspension is entered on the employee screen',
  'mdm.employee.suspended_to': 'a suspension is entered on the employee screen', 'mdm.employee.suspension_reason': 'a suspension is entered on the employee screen'
};
const uncovered = [];
Object.entries(MAIN).forEach(([kind, tabs]) => {
  const mapped = new Set(Object.keys(map[kind][1]).map(k => dtImportDb_(kind, k).full));
  tabs.forEach(t => Config.table(t).cols.forEach(c => { if (c.std || c.c) return; const f = t + '.' + c.n; if (!mapped.has(f) && !WHY[f]) uncovered.push(kind + ': ' + f); }));
});
check('pass 4: every column a person enters is in its template, or listed with why it is not (' + Object.keys(WHY).length + ' listed)', !uncovered.length, uncovered);
const staleWhy = Object.keys(WHY).filter(f => { const p = f.split('.'); return !Config.has(p[0] + '.' + p[1]) || !Config.table(p[0] + '.' + p[1]).cols.some(c => c.n === p[2]); });
check('pass 4: every column listed as not imported is still in the dictionary', !staleWhy.length, staleWhy);
// types: a value that does not fit its column is refused, for every typed column
const typeMiss = []; let typed = 0;
Object.entries(sp).forEach(([kind, s]) => {
  const tok = ['customers', 'vendors', 'opening_dues'].includes(kind) ? acc : dt;
  s.cols.forEach(c => {
    const t = c.type; if (!t || (t.kind === 'text' && !t.max)) return;
    typed++;
    const bad = t.kind === 'number' ? 'twelve' : t.kind === 'int' ? '7.5' : t.kind === 'date' ? '31-02-20X6' : t.kind === 'yesno' ? 'maybe' : 'X'.repeat(t.max + 1);
    const x = run(tok, kind, [Object.assign({}, s.example, { [c.key]: bad })], true);
    if (!(x.errors || []).some(e => e.errors.some(m => m.field === c.key))) typeMiss.push(kind + '.' + c.key + ' (' + t.kind + (t.max ? ' ' + t.max : '') + ') took "' + bad + '"');
  });
});
check('pass 4: a value that does not fit its database column is refused (' + typed + ' typed columns tried)', !typeMiss.length, typeMiss);

// ================= masters the rows point at
const tdsName = Store.find('mdm.tax_code', t => t.kind === 'tds')[0].name;
ok(api('creditgroups.save', { name: 'Varkey Group', credit_limit: 500000, members: [] }, acc), 'group');

// item categories
let r = run(dt, 'item_categories', [{ name: 'Raw steel', parent: '', purchase_class: 'production', default_ledger: '', itc_blocked: 'no' }, { name: 'Steel rods', parent: 'Raw steel', purchase_class: '', default_ledger: '', itc_blocked: 'no' }, { name: 'Canteen food', purchase_class: 'consumables', itc_blocked: 'yes' }]);
const cat = n => Store.find('mdm.item_category', c => c.name === n)[0];
check('pass 3: item categories: top level with its class, one under it, GST credit blocked', r.ok === 3 && cat('Steel rods').parent_id === cat('Raw steel').id && cat('Raw steel').purchase_class === 'production' && dtBool_(cat('Canteen food').itc_blocked), r.errors);

// items: every column
const itemRow = { name: 'MS rod 12 mm', kind: 'goods', category: 'Steel rods', hsn_sac: '7214', gst_rate: '18', base_uom: 'KGS', rate: '72', mrp: '100', floor_price: '68', reorder_level: '500', reorder_qty: '2000', safety_stock: '200',
  is_critical: 'yes', inspection_required: 'yes', code: 'MSR12', barcode: '8901234567890', other_barcodes: '8901234567891, 8901234567892', purchase_rate: '65', max_stock: '5000', tracking: 'batch_expiry', shelf_life_days: '720', retest_interval_days: '180', pick_rule: 'fefo',
  unit2: 'BAG', unit2_factor: '50', unit3: 'TON', unit3_factor: '1000', buy_in: 'TON', sell_in: 'BAG', warranty_months: '6', store_temp_min_c: '10', store_temp_max_c: '40', store_rh_min_pct: '20', store_rh_max_pct: '60', storage_class_needed: 'dry_ambient', hazard_class: 'none',
  allergens: '', storage_note: 'Off the floor', own_gst_rate: 'yes', qty_tolerance_pct: '2', coa_required: 'yes', stock_count_method: 'weighed', lab_testable: 'yes', sampling_rate_pct: '5', lab_sample_qty: '1 piece of 30 cm', odour: 'none', keep_away_from: 'corrosive, odour',
  light_sensitive: 'no', cold_chain: 'no', pest_sensitive: 'no', stack_limit: '6' };
const uomsHave = Store.all('mdm.uom').map(u => u.code);
['BAG', 'TON'].forEach(u => { if (!uomsHave.includes(u)) itemRow[u === 'BAG' ? 'unit2' : 'unit3'] = uomsHave.find(x => x !== 'KGS' && x !== (u === 'BAG' ? itemRow.unit3 : itemRow.unit2)); });
itemRow.buy_in = itemRow.unit3; itemRow.sell_in = itemRow.unit2;
r = run(dt, 'items', [itemRow]);
const it = Store.find('mdm.item', i => i.name === 'MS rod 12 mm')[0] || {};
check('pass 3: the item is imported', r.ok === 1, r.errors);
const gotItem = {
  code: it.code === 'MSR12', barcode: it.barcode === '8901234567890', other_barcodes: /8901234567891/.test(it.other_barcodes) && /8901234567892/.test(it.other_barcodes), hsn: it.hsn_sac === '7214', uom: it.base_uom === 'KGS',
  reorder: Number(it.reorder_level) === 500 && Number(it.reorder_qty) === 2000 && Number(it.safety_stock) === 200 && Number(it.max_stock) === 5000, critical: dtBool_(it.is_critical), inspect: dtBool_(it.inspection_required),
  prate: Number(it.purchase_rate) === 65, floor: Number(it.floor_price) === 68, tracking: it.tracking === 'batch_expiry' && Number(it.shelf_life_days) === 720 && Number(it.retest_interval_days) === 180 && it.pick_rule === 'fefo',
  units: it.purchase_uom === itemRow.unit3 && it.sales_uom === itemRow.unit2 && Store.find('mdm.item_uom_conversion', c => c.item_id === it.id).length === 2, warranty: Number(it.warranty_months) === 6,
  storage: Number(it.store_temp_min_c) === 10 && Number(it.store_temp_max_c) === 40 && Number(it.store_rh_max_pct) === 60 && it.storage_class_needed === 'dry_ambient' && it.storage_note === 'Off the floor' && Number(it.stack_limit) === 6 && /corrosive/.test(it.keep_away_from) && it.odour === 'none',
  ownRate: !dtBool_(it.tax_follows_hsn), tolerance: Number(it.qty_tolerance_pct) === 2, coa: dtBool_(it.coa_required), count: it.stock_count_method === 'weighed', lab: dtBool_(it.lab_testable) && Number(it.sampling_rate_pct) === 5 && it.lab_sample_qty === '1 piece of 30 cm',
  price: Store.find('mdm.price_list_item', x => x.item_id === it.id).some(x => Number(x.rate) === 72), mrp: Store.find('mdm.price_list_item', x => x.item_id === it.id).some(x => Number(x.mrp) === 100) || Number(it.mrp) === 100 };
const missItem = Object.keys(gotItem).filter(k => !gotItem[k]);
check('pass 3: every item column is saved (code, barcodes, units, batches, storage, own GST rate, tolerance, certificate, count, lab, prices)', !missItem.length, missItem);
run(dt, 'items', [{ name: 'Hex bolt M8', kind: 'goods', category: 'Steel rods', hsn_sac: '7318', gst_rate: '18', base_uom: 'NOS' }]);

// locations: through the Locations screen's own save
r = run(dt, 'locations', [{ name: 'Main warehouse', code: 'WH1', location_type: 'warehouse', holds_stock: 'yes', storage_class: 'dry_ambient', temp_min_c: '5', temp_max_c: '35', rh_min_pct: '20', rh_max_pct: '70', note: 'Ground floor' },
  { name: 'Rack A1', code: 'WH1-A1', location_type: 'rack', parent: 'Main warehouse', capacity: '2000', capacity_uom: 'KGS' }]);
const loc = n => Store.find('mdm.location', l => l.name === n)[0] || {};
check('pass 3: locations: code, kind, the rack inside the warehouse, ranges, capacity and note', r.ok === 2 && loc('Main warehouse').code === 'WH1' && loc('Main warehouse').location_type === 'warehouse' && loc('Rack A1').parent_id === loc('Main warehouse').id && Number(loc('Main warehouse').temp_max_c) === 35 && Number(loc('Main warehouse').rh_min_pct) === 20 && loc('Main warehouse').storage_class === 'dry_ambient' && Number(loc('Rack A1').capacity) === 2000 && loc('Rack A1').capacity_uom === 'KGS' && loc('Main warehouse').note === 'Ground floor', r.errors);
r = run(dt, 'locations', [{ name: 'Bin X', location_type: 'bin', parent: 'Nowhere' }, { name: 'Odd place', location_type: 'transit' }, { name: 'Rack A2', code: 'WH1-A1', location_type: 'rack', parent: 'Main warehouse' }]);
check('pass 2: locations: an unknown parent, a kind the screen does not offer and a code already used are refused', r.ok === 0 && /Nowhere/.test(errs(r)) && /transit/.test(errs(r)) && /WH1-A1/.test(errs(r)), r.errors);

// branches
r = run(dt, 'branches', [{ name: 'Coimbatore depot', branch_type: 'warehouse', gstin: '', address_line1: 'SIDCO Estate', address_line2: 'Plot 14', city: 'Coimbatore', state: '33', pin_code: '641021', phone: '04222345678', email: 'cbe@demo.in', opened_on: '01-04-2025' }]);
const br = Store.find('mdm.branch', b => b.name === 'Coimbatore depot')[0] || {};
check('pass 3: the branch with its second address line, state, phone, e-mail and opening day', r.ok === 1 && br.address_line2 === 'Plot 14' && br.state_code === '33' && br.email === 'cbe@demo.in' && dtYmd_(br.opened_on) === '2025-04-01', r.errors);

// opening stock: batches of one item open together
r = run(dt, 'opening_stock', [{ item: 'MS rod 12 mm', location: 'Main warehouse', qty: '300', unit_cost: '60', batch_no: 'A101', mfg_date: '01-10-2026', expiry_date: '' },
  { item: 'MS rod 12 mm', location: 'Main warehouse', qty: '200', unit_cost: '60', batch_no: 'A102', mfg_date: '01-11-2026', expiry_date: '30-11-2027' }, { item: 'Hex bolt M8', qty: '1000', unit_cost: '2.5' }]);
const lots = Store.find('purchase.stock_lot', l => l.item_id === it.id);
const bolt = Store.find('mdm.item', i => i.name === 'Hex bolt M8')[0];
check('pass 3: opening stock: an item kept by batch opens with both its batches (500 kg), dates kept; a plain item opens as before', r.ok === 3 && lots.length === 2 && lots.some(l => l.lot_no === 'A101' && dtYmd_(l.expiry_date) === '2028-09-20') && lots.some(l => l.lot_no === 'A102' && dtYmd_(l.expiry_date) === '2027-11-30') && onHand(it.id) === 500 && onHand(bolt.id) === 1000, r.errors);
r = run(dt, 'opening_stock', [{ item: 'Hex bolt M8', qty: '5', unit_cost: '2', batch_no: 'Z1' }], true);
check('pass 2: opening stock: a batch on an item not kept by batch is refused', r.ok === 0 && /not kept by batch/.test(errs(r)), r.errors);

// vendors first (a customer's agent is a vendor)
const vendRow = { name: 'Kerala Steel Traders', legal_name: 'Kerala Steel Traders Pvt Ltd', party_type: 'company', business_category: bcat, gstin: '32AAACK1234A1ZJ', pan: 'AAACK1234A', msme_category: 'small', udyam_no: 'UDYAM-KL-07-0012345',
  country: '', mobile: '9847055555', email: 'sales@kst.in', address_line1: 'Industrial Estate', address_line2: 'Phase 2', city: 'Aluva', state: 'Kerala', region: '', pin_code: '683101', vendor_category: 'goods_supplier',
  contact1_name: 'Rajan', contact1_designation: 'Sales head', contact1_deals_with: 'sales', contact1_mobile: '9847055556', contact1_email: 'rajan@kst.in', contact2_name: 'Lata', contact2_designation: 'Accounts', contact2_deals_with: 'accounts', contact2_mobile: '', contact2_email: 'accounts@kst.in',
  bank_holder: '', bank_account: '001122334455', bank_ifsc: 'SBIN0001234', bank_name: 'SBI', payment_terms: '30', tds_code: tdsName, tds_lower_rate: '0.5', tds_lower_cert_no: 'LDC/2026/77', tds_lower_valid_to: '31-03-2027' };
r = run(acc, 'vendors', [vendRow, Object.assign({}, vendRow, { name: 'Agent Krishnan', legal_name: '', gstin: '', pan: '', msme_category: '', udyam_no: '', mobile: '9847055557', email: '', vendor_category: 'service_provider', contact1_name: '', contact1_designation: '', contact1_deals_with: '', contact1_mobile: '', contact1_email: '', contact2_name: '', contact2_designation: '', contact2_deals_with: '', contact2_email: '', bank_account: '', bank_ifsc: '', bank_name: '', tds_code: '', tds_lower_rate: '', tds_lower_cert_no: '', tds_lower_valid_to: '' })]);
const vp = Store.find('mdm.party', p => p.name === 'Kerala Steel Traders')[0] || {}, vv = Store.find('mdm.vendor', v => v.party_id === vp.id)[0] || {}, va = Store.find('mdm.party_address', a => a.party_id === vp.id)[0] || {};
check('pass 3: the vendor is imported by Accounts', r.ok === 2, r.errors);
const gotVend = { legal: vp.legal_name === 'Kerala Steel Traders Pvt Ltd', gstin: vp.gstin === '32AAACK1234A1ZJ', msme: vp.msme_category === 'small' && vp.udyam_no === 'UDYAM-KL-07-0012345', line2: va.address_line2 === 'Phase 2', state: va.state_code === '32', pin: va.pin_code === '683101',
  email: Store.find('mdm.party_contact_point', x => x.party_id === vp.id && x.channel === 'email' && !x.party_contact_id).some(x => x.value === 'sales@kst.in'), people: Store.find('mdm.party_contact', k => k.party_id === vp.id).length === 2,
  bank: (Store.find('mdm.party_bank_account', b => b.party_id === vp.id)[0] || {}).account_no_last4 === '4455', terms: (Store.get('mdm.payment_term', vv.payment_term_id) || {}).name === '30 days', tds: !!vv.tds_tax_code_id,
  cert: Number(vv.tds_lower_rate) === 0.5 && vv.tds_lower_cert_no === 'LDC/2026/77' && dtYmd_(vv.tds_lower_valid_to) === '2027-03-31', category: vv.vendor_category === 'goods_supplier' };
const missV = Object.keys(gotVend).filter(k => !gotVend[k]);
check('pass 3: every vendor column is saved (legal name, MSME, second line, people, bank, terms, TDS and its lower-deduction certificate)', !missV.length, missV);
r = run(smgr, 'customers', [{ name: 'Other Buyer', party_type: 'company', business_category: bcat, mobile: '9847066666', address_line1: 'X', city: 'Kochi', state: '32', pin_code: '682001', segment: 'retailer', credit_limit: '50000' }], true);
check('pass 2: a credit limit from someone outside Accounts is refused (the Sales manager imports customers)', r.ok === 0 && /Only Accounts sets this/.test(errs(r)), r.errors);

// employees for the salesperson (via the HR templates below), so customers come after HR: see further down
// ================= HR: designations, work sites, positions, employees
const role = Store.find('mdm.role', q => q.code === 'SALES_EXEC')[0] || Store.find('mdm.role', q => dtRoleOn_(q) && q.code !== 'DT_SUPER' && q.code !== 'CLIENT_SUPER' && q.code !== 'STAFF')[0];
r = run(dt, 'designations', [{ title: 'Sales Manager 76', code: 'SM76', department: 'D3', level: 'L3', grade: '3', reports_to: '', department_head: 'yes', role: '', band_min: '600000', band_max: '900000' },
  { title: 'Sales Executive 76', code: 'SE76', department: 'D3', level: 'L4', grade: '5', reports_to: 'Sales Manager 76', department_head: 'no', role: role.name, band_min: '', band_max: '' }]);
const des = t => Store.find('mdm.designation', d => d.title === t)[0] || {};
check('pass 3: designations with the line, head, the role given to holders and the salary band (sealed)', r.ok === 2 && des('Sales Executive 76').reports_to_designation_id === des('Sales Manager 76').id && des('Sales Executive 76').default_role_id === role.id && dtBool_(des('Sales Manager 76').is_department_head) && !!des('Sales Manager 76').salary_band_min && String(des('Sales Manager 76').salary_band_min) !== '600000', r.errors);
r = run(dt, 'designations', [{ title: 'Clerk 76', department: 'D3', level: 'L4', band_min: 'six lakh', role: 'Nobody role' }], true);
check('pass 2: a salary band that is not a number, or a role that is not there, is refused', r.ok === 0 && /band_min/.test(errs(r)) && /Nobody role/.test(errs(r)), r.errors);
r = run(dt, 'work_sites', [{ name: 'Showroom Edappally', code: 'EDP', kind: 'outlet', address_line1: 'NH 66', address_line2: 'Near Lulu', city: 'Kochi', state: '32', pin_code: '682024', latitude: '10.0261', longitude: '76.3125', radius: '120' }]);
const ws = Store.find('mdm.work_site', w => w.name === 'Showroom Edappally')[0] || {};
check('pass 3: the work site with its code, second line, geotag and radius', r.ok === 1 && ws.code === 'EDP' && ws.address_line2 === 'Near Lulu' && Number(ws.radius_m) === 120 && Math.abs(Number(ws.latitude) - 10.0261) < 1e-6, r.errors);
r = run(dt, 'positions', [{ designation: 'Sales Manager 76', title: 'Sales Manager – Kochi', reports_to: '', headcount: '1', work_site: 'Showroom Edappally' }, { designation: 'Sales Executive 76', title: 'Sales Executive – Kochi', reports_to: 'Sales Manager – Kochi', headcount: '3', work_site: 'Showroom Edappally' },
  { designation: 'Sales Executive 76', title: 'Sales Executive – Thrissur', reports_to: 'Sales Manager – Kochi', headcount: '1', work_site: '', covered_by: 'Sales Executive – Kochi' }]);
const pos = t => Store.find('mdm.position', x => x.title === t)[0] || {};
check('pass 3: positions on the chart, one under the other, with headcount and site, one covered by another', r.ok === 3 && pos('Sales Executive – Thrissur').held_by_position_id === pos('Sales Executive – Kochi').id && pos('Sales Executive – Kochi').reports_to_position_id === pos('Sales Manager – Kochi').id && Number(pos('Sales Executive – Kochi').headcount) === 3 && pos('Sales Executive – Kochi').work_site_id === ws.id, r.errors);
Store.find('mdm.position', x => x.status === 'draft').forEach(x => ok(api('positions.approve', { id: x.id }, owner), 'open position'));
const empRow = { employee_code: 'S076', first_name: 'Anitha', middle_name: 'K', last_name: 'Menon', other_names: 'Ani', position: 'Sales Executive – Kochi', work_site: '', employment_type: 'permanent', join_date: '01-06-2026', fixed_term_end: '',
  mobile: '9847076001', work_email: 'anitha@demo.in', gender: 'female', date_of_birth: '12-03-1994', pan: 'ABCPM1234F', aadhaar: '234567890124', bank_account: '009988776655', ifsc: 'HDFC0001234', uan: '100123456789', esic: '3100123456',
  probation_days: '180', attendance_mode: 'multi_site', work_rule: '', shift: 'GEN', weekly_off: 'sun', other_sites: 'Showroom Edappally', wfh_eligible: 'yes', wfh_monthly_cap: '4', notice_days: '30', blood_group: 'B+', marital_status: 'married', personal_email: 'anitha.m@gmail.com',
  address_line1: '12 Lake View', address_line2: 'Vyttila', city: 'Kochi', state: 'Kerala', pin_code: '682019', emergency_name: 'Suresh Menon', emergency_relation: 'Husband', emergency_phone: '9847076002' };
r = run(dt, 'employees', [empRow]);
const emp = Store.find('mdm.employee', e => e.employee_code === 'S076')[0] || {};
check('pass 3: the employee is imported', r.ok === 1, r.errors);
const gotEmp = { names: emp.middle_name === 'K' && emp.other_names === 'Ani' && emp.last_name === 'Menon', pos: emp.position_id === pos('Sales Executive – Kochi').id, join: dtYmd_(emp.join_date) === '2026-06-01', prob: Number(emp.probation_days) === 180,
  notice: Number(emp.notice_period_days) === 30, blood: emp.blood_group === 'b_pos', marital: emp.marital_status === 'married', pemail: emp.personal_email === 'anitha.m@gmail.com',
  address: emp.address_line1 === '12 Lake View' && emp.address_line2 === 'Vyttila' && emp.state_code === '32' && emp.pin_code === '682019', emergency: emp.emergency_name === 'Suresh Menon' && emp.emergency_relation === 'Husband' && /9847076002/.test(emp.emergency_phone),
  sealed: !!emp.pan && emp.pan !== 'ABCPM1234F' && !!emp.bank_account_no, uan: emp.uan === '100123456789', weekly: /sun/.test(emp.weekly_off || ''), sites: emp.attendance_mode === 'multi_site' && String(emp.assigned_site_ids || '').includes(ws.id), wfh: dtBool_(emp.wfh_eligible) && Number(emp.wfh_monthly_cap) === 4, gender: emp.gender === 'female', email: emp.work_email === 'anitha@demo.in' };
const missE = Object.keys(gotEmp).filter(k => !gotEmp[k]);
check('pass 3: every employee column is saved (names, position, probation, notice, blood group, marital, personal e-mail, home address, emergency contact, sealed IDs)', !missE.length, missE.concat([emp.weekly_off]));
r = run(dt, 'employees', [Object.assign({}, empRow, { employee_code: 'S077', mobile: '9847076003', pan: '', aadhaar: '', bank_account: '', ifsc: '', blood_group: 'Q+', notice_days: '400' })], true);
check('pass 2: a blood group or notice period that is not one is refused', r.ok === 0 && /Blood group/.test(errs(r)) && /Notice period/.test(errs(r)), r.errors);

// ================= customers: every column
const custRow = { name: 'Varkey Aluva', legal_name: 'Varkey and Sons', party_type: 'partnership', business_category: bcat, gstin: '', pan: 'AAFFV1234K', msme_category: '', udyam_no: '', country: '', mobile: '9847300001', email: 'buy@varkey.in',
  address_line1: 'Market Road', address_line2: 'Near the bus stand', city: 'Aluva', state: '32', region: '', pin_code: '683101', segment: 'wholesaler', salesperson: 'S076', agent: 'Agent Krishnan', price_list: 'Standard', min_shelf_life_pct: '60',
  contact1_name: 'Joseph', contact1_designation: 'Owner', contact1_deals_with: 'sales', contact1_mobile: '9847300011', contact1_email: '', contact2_name: 'Mini', contact2_designation: '', contact2_deals_with: 'accounts', contact2_mobile: '', contact2_email: 'accounts@varkey.in',
  bank_holder: '', bank_account: '', bank_ifsc: '', bank_name: '', payment_terms: '30', credit_limit: '200000', shared_credit_limit: 'Varkey Group' };
const plStd = Store.find('mdm.price_list', x => x.name === 'Standard')[0];
if (!plStd) custRow.price_list = '';
r = run(acc, 'customers', [custRow]);
const cp = Store.find('mdm.party', p => p.name === 'Varkey Aluva')[0] || {}, cu = Store.find('mdm.customer', c => c.party_id === cp.id)[0] || {}, ca = Store.find('mdm.party_address', a => a.party_id === cp.id)[0] || {};
check('pass 3: the customer is imported', r.ok === 1, r.errors);
const gotCust = { legal: cp.legal_name === 'Varkey and Sons', line2: ca.address_line2 === 'Near the bus stand', segment: cu.segment === 'wholesaler', sales: cu.salesperson_employee_id === emp.id, agent: cu.agent_party_id === (Store.find('mdm.party', p => p.name === 'Agent Krishnan')[0] || {}).id,
  plist: !plStd || cu.price_list_id === plStd.id, shelf: Number(cu.min_shelf_life_pct) === 60, people: Store.find('mdm.party_contact', k => k.party_id === cp.id).length === 2, terms: (Store.get('mdm.payment_term', cu.payment_term_id) || {}).name === '30 days',
  limit: Number(cu.credit_limit) === 200000, group: cu.credit_group_id === Store.find('mdm.credit_group', g => g.name === 'Varkey Group')[0].id };
const missC = Object.keys(gotCust).filter(k => !gotCust[k]);
check('pass 3: every customer column is saved (legal name, second line, segment, salesperson, agent, price list, shelf life, people, terms, limit, shared limit)', !missC.length, missC);
r = run(dt, 'customers', [{ name: 'Gulf Hardware LLC', party_type: 'company', business_category: bcat, country: 'United Arab Emirates', mobile: '+971501234567', address_line1: 'Al Quoz 3', city: 'Dubai', region: 'Dubai', pin_code: '', state: '', segment: 'overseas_buyer' }]);
const gp = Store.find('mdm.party', p => p.name === 'Gulf Hardware LLC')[0] || {}, ga = Store.find('mdm.party_address', a => a.party_id === gp.id)[0] || {};
check('pass 3: a customer abroad: country by name, region, no state or PIN needed', r.ok === 1 && ga.country_code === 'AE' && ga.region === 'Dubai', r.errors);
r = run(dt, 'customers', [{ name: 'No State Co', party_type: 'company', business_category: bcat, mobile: '9847300099', address_line1: 'X', city: 'Y', segment: 'retailer' }, { name: 'Nowhere Co', party_type: 'company', business_category: bcat, country: 'Atlantis', mobile: '12345', address_line1: 'X', city: 'Y', segment: 'retailer' }], true);
check('pass 2: in India the state and PIN are needed; an unknown country is refused', r.ok === 0 && /State: fill this/.test(errs(r)) && /PIN code: fill this/.test(errs(r)) && /Atlantis/.test(errs(r)), r.errors);

// vendor items, opening dues, checklists, leads, fixed assets
r = run(dt, 'vendor_items', [{ vendor: 'Kerala Steel Traders', item: 'MSR12', preference: '1', lead_days: '7', min_order: '500' }]);
const vi = Store.find('mdm.vendor_item', x => x.vendor_party_id === vp.id && x.item_id === it.id)[0] || {};
check('pass 3: vendor items: the item by its code, preference, lead days, minimum order', r.ok === 1 && Number(vi.preference) === 1 && Number(vi.lead_time_days) === 7 && Number(vi.min_order_qty) === 500, r.errors);
r = run(acc, 'opening_dues', [{ party: 'Varkey Aluva', side: 'receivable', document_no: 'INV/25-26/0412', document_date: '15-03-2026', due_date: '14-04-2026', amount: '23,600', currency: '', rate: '' },
  { party: 'Kerala Steel Traders', side: 'payable', document_no: 'KST/881', document_date: '20-03-2026', due_date: '', amount: '1000', currency: 'USD', rate: '83' }]);
const oi = n => Store.find('fin.open_item', o => o.document_no === n)[0] || {};
check('pass 3: opening dues: dates, amount with commas, a due in a currency at its rate', r.ok === 2 && Number(oi('INV/25-26/0412').amount) === 23600 && dtYmd_(oi('INV/25-26/0412').due_date) === '2026-04-14' && oi('KST/881').currency_code === 'USD' && Number(oi('KST/881').amount) === 83000 && dtYmd_(oi('KST/881').due_date) === '2026-03-20', r.errors);
r = run(dt, 'checklists', [{ checklist: 'Rods: receiving', event: 'receiving', applies_to: 'item', applies_to_name: 'MS rod 12 mm', required: 'yes', effective_from: '01-12-2026', parameter: 'Diameter', value_kind: 'number', mandatory: 'yes', min: '11.8', max: '12.2', good_min: '11.9', good_max: '12.1', target: '12', sample_size: '5 pieces', unit: 'mm', method: 'Vernier', evidence: 'optional' },
  { checklist: 'Rods: receiving', parameter: 'Rust', value_kind: 'grade', mandatory: 'no', evidence: 'none' }]);
const cl = Store.find('mdm.item_checklist', c => c.name === 'Rods: receiving')[0] || {}, cps = Store.find('mdm.item_check_param', x => x.item_checklist_id === cl.id);
const dia = cps.find(x => x.parameter === 'Diameter') || {};
check('pass 3: a checklist from two rows: item, from date, every parameter field', r.ok === 2 && cl.item_id === it.id && dtYmd_(cl.effective_from) === '2026-12-01' && cps.length === 2 && Number(dia.min_value) === 11.8 && Number(dia.good_max) === 12.1 && Number(dia.target) === 12 && dia.sample_size === '5 pieces' && dia.unit === 'mm' && dia.method === 'Vernier' && dia.evidence === 'optional' && dtBool_(dia.mandatory), [r.errors, dia]);
r = run(dt, 'leads', [{ name: 'Dubai Traders', phone: '+971501112222', country: 'AE', city: 'Dubai', source: 'website' }, { name: 'Sree Hardware', contact: 'Anil', phone: '9847012345', email: 'anil@sree.in', city: 'Thrissur', state: '32', source: 'exhibition', interest: 'Racks', value: '150000', priority: 'warm', follow_up: Utilities.formatDate(new Date(Date.now() + 7 * 864e5), 'Asia/Kolkata', 'dd-MM-yyyy'), looked_after_by: '' }]);
const ld = Store.find('sales.lead', l => l.name === 'Sree Hardware')[0] || {};
check('pass 3: a lead abroad keeps its country', (Store.find('sales.lead', l => l.name === 'Dubai Traders')[0] || {}).country_code === 'AE', r.errors);
check('pass 3: a lead with its contact, place, source, interest, value, priority and a planned follow-up', r.ok === 2 && ld.contact_person === 'Anil' && ld.city === 'Thrissur' && ld.state_code === '32' && ld.interest === 'Racks' && ld.source === 'exhibition' && Number(ld.expected_value) === 150000 && ld.priority === 'warm' && Store.find('sales.crm_activity', a => a.lead_id === ld.id).length === 1, [r.errors, ld]);
const aClass = Store.find('mdm.asset_class', c => c.status !== 'stopped')[0], aBlock = Store.find('mdm.it_block', b => b.status !== 'stopped')[0];
r = run(dt, 'fixed_assets', [{ name: 'Lathe machine', 'class': aClass.name, put: '01-07-2022', acquired: '15-06-2022', cost: '450000', dep: '115000', life: '180', serial: 'LT-9921', place: 'Workshop', bill: 'MT/22/118',
  method: 'slm', residual: '22500', it_block: aBlock.name, department: 'D5', custodian: 'S076', vendor: 'Kerala Steel Traders', warranty_until: '30-06-2027' }]);
const as = Store.find('mdm.asset', a => a.name === 'Lathe machine')[0] || {};
check('pass 3: an asset we already had, with method, residual, block, department, keeper, vendor and warranty', r.ok === 1 && as.method === 'slm' && Number(as.life_months) === 180 && as.it_block_id === aBlock.id && as.department_code === 'D5' && as.custodian_employee_id === emp.id && as.vendor_party_id === vp.id && dtYmd_(as.warranty_until) === '2027-06-30' && as.serial_no === 'LT-9921', [r.errors, as]);

// ================= pass 2: examples and minimal rows
const sp2 = spec();
const blankOk = [];
Object.entries(sp2).forEach(([kind, s]) => {
  if (!s.allowed) return;
  const tok = ['customers', 'vendors', 'opening_dues'].includes(kind) ? acc : dt;
  s.cols.filter(c => c.required).forEach(c => { const row = Object.assign({}, s.example); delete row[c.key]; const x = run(tok, kind, [row], true); if (x.ok) blankOk.push(kind + '.' + c.key); });
});
check('pass 2: a row missing any required column is refused, in every template', !blankOk.length, blankOk);
// every value a Choices sheet offers is taken by the import (the value tried on the example row; only that column's own errors count)
const SKIP_CH = { buy_in: 1, sell_in: 1, unit2: 1, unit3: 1 };   // a unit the item is bought or sold in must be one of its own units
const chBad = [];
let tried = 0;
Object.entries(sp2).forEach(([kind, s]) => {
  if (!s.allowed) return;
  const tok = ['customers', 'vendors', 'opening_dues'].includes(kind) ? acc : dt;
  s.cols.filter(c => c.choices && c.choices.length && !SKIP_CH[c.key]).forEach(c => c.choices.forEach(v => {
    tried++;
    const row = Object.assign({}, s.example, { [c.key]: v, name: (s.example.name || '') + ' ' + tried, title: s.example.title ? s.example.title + ' ' + tried : undefined, checklist: s.example.checklist ? s.example.checklist + ' ' + tried : undefined, mobile: s.example.mobile ? '98' + String(47000000 + tried).padStart(8, '0') : undefined, gstin: '' });
    const x = run(tok, kind, [row], true);
    (x.errors || []).forEach(e => e.errors.forEach(m => { if (m.field === c.key) chBad.push(kind + '.' + c.key + '=' + v + ': ' + m.message); }));
  }));
});
check('pass 2: every value the Choices sheets list is taken (' + tried + ' values tried)', !chBad.length, chBad);
done();
