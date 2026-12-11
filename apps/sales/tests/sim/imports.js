// Drop 19.76: the Excel templates, three passes.
//  1. Every column a template offers is read by the import (none left behind), and the choices it lists are accepted.
//  2. Every kind's example row and a row with only the required columns pass the check; a blank required column is refused.
//  3. A row with every column filled is imported and each value is read back from what was saved.
// Sales app: nine kinds (customers, vendors (commission agents), items, item categories, branches, opening stock, opening dues,
// checklists, leads). Locations, vendor items, fixed assets and the HR templates are other departments': their sections are left
// out, each marked; items carry only the selling and stock-on-hand fields (no batches, purchase rate, storage or lab), customers no
// salesperson or least shelf life, opening dues are in rupees.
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
check('pass 4: the template definition sent to the page carries each column\'s database column and type', !noType.length && sp.items.cols.find(c => c.key === 'floor_price').type.kind === 'number' && sp.branches.cols.find(c => c.key === 'opened_on').type.kind === 'date' && sp.customers.cols.find(c => c.key === 'gstin').type.max === 15, noType);
// choices: what a template lists is what the database column takes
const chOut = [], chUnoffered = [];
const FEWER = { 'items.item_type': 'service is set by Goods or service (Drop 23.3)', 'locations.location_type': 'the Locations screen makes only these kinds; transit, job worker and customer places are made by their own screens',
  'items.tracking': 'all offered', 'employees.attendance_mode': 'all offered',
  'checklists.event': 'only the events of this app: receiving, lab, job work and documents received are Purchase & Stores\'',
  'opening_dues.side': 'only receivable: this app keeps no amounts owed to suppliers' };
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
  branches: ['mdm.branch'], opening_dues: ['fin.open_item'], checklists: ['mdm.item_checklist', 'mdm.item_check_param'], leads: ['sales.lead'] };   // Sales app: locations, fixed assets, vendor items and HR: not here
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
// Sales app: the reasons for tables of templates this app has not (locations, assets, vendor items, HR) and for columns its dictionary
// does not keep are not needed here
Object.keys(WHY).filter(f => { const p = f.split('.'); return /^(mdm\.location|mdm\.asset|mdm\.vendor_item|mdm\.designation|mdm\.work_site|mdm\.position|mdm\.employee)$/.test(p[0] + '.' + p[1]) || !Config.has(p[0] + '.' + p[1]) || !Config.table(p[0] + '.' + p[1]).cols.some(c => c.n === p[2]); }).forEach(f => { delete WHY[f]; });
WHY['mdm.item.tracking'] = 'always none: batches and serial numbers are Purchase & Stores'; WHY['mdm.item.pick_rule'] = 'batches are Purchase & Stores';
['reorder_level', 'reorder_qty', 'safety_stock', 'is_critical', 'max_stock'].forEach(c => { WHY['mdm.item.' + c] = 'reorder and stock levels: not on the item form here (Purchase & Stores)'; });
['qty_tolerance_pct', 'coa_required', 'stock_count_method'].forEach(c => { WHY['mdm.item.' + c] = 'receiving and day-end count settings: not on the item form here (Purchase & Stores)'; });
['tds_tax_code_id', 'tds_lower_rate', 'tds_lower_cert_no', 'tds_lower_valid_to'].forEach(c => { WHY['mdm.vendor.' + c] = 'an agent has no TDS here'; });
Object.keys(WHY).filter(f => { const p = f.split('.'); return !Config.has(p[0] + '.' + p[1]) || !Config.table(p[0] + '.' + p[1]).cols.some(c => c.n === p[2]); }).forEach(f => { delete WHY[f]; });   // only columns this dictionary keeps
['store_temp_min_c', 'store_temp_max_c', 'store_rh_min_pct', 'store_rh_max_pct', 'storage_class_needed', 'hazard_class', 'odour', 'allergens', 'keep_away_from', 'light_sensitive', 'cold_chain', 'pest_sensitive', 'stack_limit', 'storage_note']
  .forEach(c => { WHY['mdm.item.' + c] = 'storage conditions are Purchase & Stores'; });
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
ok(api('creditgroups.save', { name: 'Varkey Group', credit_limit: 500000, members: [] }, acc), 'group');

// item categories
let r = run(dt, 'item_categories', [{ name: 'Raw steel', parent: '', purchase_class: 'production', default_ledger: '', itc_blocked: 'no' }, { name: 'Steel rods', parent: 'Raw steel', purchase_class: '', default_ledger: '', itc_blocked: 'no' }, { name: 'Canteen food', purchase_class: 'consumables', itc_blocked: 'yes' }]);
const cat = n => Store.find('mdm.item_category', c => c.name === n)[0];
check('pass 3: item categories: top level with its class, one under it, GST credit blocked', r.ok === 3 && cat('Steel rods').parent_id === cat('Raw steel').id && cat('Raw steel').purchase_class === 'production' && dtBool_(cat('Canteen food').itc_blocked), r.errors);

// items: every column
// Sales app: the item template carries the selling and stock-on-hand fields only (no inspection, purchase rate, batches, Buy in unit,
// warranty, storage or lab: Purchase & Stores), so those columns and their read-backs are left out.
// Sales app: nor reorder, critical or most-to-keep levels, delivery tolerance, certificate or day-end count (the item form has none)
const itemRow = { name: 'MS rod 12 mm', kind: 'goods', category: 'Steel rods', hsn_sac: '7214', gst_rate: '18', base_uom: 'KGS', rate: '72', mrp: '100', floor_price: '68',
  code: 'MSR12', barcode: '8901234567890', other_barcodes: '8901234567891, 8901234567892',
  unit2: 'BAG', unit2_factor: '50', unit3: 'TON', unit3_factor: '1000', sell_in: 'BAG', own_gst_rate: 'yes' };
const uomsHave = Store.all('mdm.uom').map(u => u.code);
['BAG', 'TON'].forEach(u => { if (!uomsHave.includes(u)) itemRow[u === 'BAG' ? 'unit2' : 'unit3'] = uomsHave.find(x => x !== 'KGS' && x !== (u === 'BAG' ? itemRow.unit3 : itemRow.unit2)); });
itemRow.sell_in = itemRow.unit2;
r = run(dt, 'items', [itemRow]);
const it = Store.find('mdm.item', i => i.name === 'MS rod 12 mm')[0] || {};
check('pass 3: the item is imported', r.ok === 1, r.errors);
check('pass 4: the item template has no reorder, stock-level, tolerance, certificate or day-end count column', !sp.items.cols.some(c => ['reorder_level', 'reorder_qty', 'safety_stock', 'is_critical', 'max_stock', 'qty_tolerance_pct', 'coa_required', 'stock_count_method'].includes(c.key)), sp.items.cols.map(c => c.key));
const gotItem = {
  code: it.code === 'MSR12', barcode: it.barcode === '8901234567890', other_barcodes: /8901234567891/.test(it.other_barcodes) && /8901234567892/.test(it.other_barcodes), hsn: it.hsn_sac === '7214', uom: it.base_uom === 'KGS',
  noLevels: !(Number(it.reorder_level) > 0) && !(Number(it.safety_stock) > 0) && !(Number(it.max_stock) > 0) && !dtBool_(it.is_critical),
  floor: Number(it.floor_price) === 68, tracking: (it.tracking || 'none') === 'none',
  units: it.sales_uom === itemRow.unit2 && Store.find('mdm.item_uom_conversion', c => c.item_id === it.id).length === 2,
  ownRate: !dtBool_(it.tax_follows_hsn),
  price: Store.find('mdm.price_list_item', x => x.item_id === it.id).some(x => Number(x.rate) === 72), mrp: Store.find('mdm.price_list_item', x => x.item_id === it.id).some(x => Number(x.mrp) === 100) || Number(it.mrp) === 100 };
const missItem = Object.keys(gotItem).filter(k => !gotItem[k]);
check('pass 3: every item column is saved (code, barcodes, units, own GST rate, prices) and no stock level is set', !missItem.length, missItem);
run(dt, 'items', [{ name: 'Hex bolt M8', kind: 'goods', category: 'Steel rods', hsn_sac: '7318', gst_rate: '18', base_uom: 'NOS' }]);

// (locations: Purchase & Stores, not in this app)

// branches
r = run(dt, 'branches', [{ name: 'Coimbatore depot', branch_type: 'warehouse', gstin: '', address_line1: 'SIDCO Estate', address_line2: 'Plot 14', city: 'Coimbatore', state: '33', pin_code: '641021', phone: '04222345678', email: 'cbe@demo.in', opened_on: '01-04-2025' }]);
const br = Store.find('mdm.branch', b => b.name === 'Coimbatore depot')[0] || {};
check('pass 3: the branch with its second address line, state, phone, e-mail and opening day', r.ok === 1 && br.address_line2 === 'Plot 14' && br.state_code === '33' && br.email === 'cbe@demo.in' && dtYmd_(br.opened_on) === '2025-04-01', r.errors);

// opening stock (Sales app: no batches, Purchase & Stores; into the main store, no other places)
r = run(dt, 'opening_stock', [{ item: 'MS rod 12 mm', location: '', qty: '500', unit_cost: '60' }, { item: 'Hex bolt M8', qty: '1000', unit_cost: '2.5' }]);
const bolt = Store.find('mdm.item', i => i.name === 'Hex bolt M8')[0];
check('pass 3: opening stock: two items open in the main store (500 kg, 1000)', r.ok === 2 && onHand(it.id) === 500 && onHand(bolt.id) === 1000, r.errors);
r = run(dt, 'opening_stock', [{ item: 'Hex bolt M8', qty: '5', unit_cost: '2' }], true);
check('pass 2: opening stock: an item that already has stock is refused', r.ok === 0 && /already has stock movements/.test(errs(r)), r.errors);   // the full system: a batch on an item not kept by batch (batches: Purchase & Stores)

// vendors first (a customer's agent is a vendor)
const vendRow = { name: 'Kerala Steel Traders', legal_name: 'Kerala Steel Traders Pvt Ltd', party_type: 'company', business_category: bcat, gstin: '32AAACK1234A1ZJ', pan: 'AAACK1234A', msme_category: 'small', udyam_no: 'UDYAM-KL-07-0012345',
  country: '', mobile: '9847055555', email: 'sales@kst.in', address_line1: 'Industrial Estate', address_line2: 'Phase 2', city: 'Aluva', state: 'Kerala', region: '', pin_code: '683101', vendor_category: '',
  contact1_name: 'Rajan', contact1_designation: 'Sales head', contact1_deals_with: 'sales', contact1_mobile: '9847055556', contact1_email: 'rajan@kst.in', contact2_name: 'Lata', contact2_designation: 'Accounts', contact2_deals_with: 'accounts', contact2_mobile: '', contact2_email: 'accounts@kst.in',
  bank_holder: '', bank_account: '001122334455', bank_ifsc: 'SBIN0001234', bank_name: 'SBI', payment_terms: '30' };
r = run(acc, 'vendors', [vendRow, Object.assign({}, vendRow, { name: 'Agent Krishnan', legal_name: '', gstin: '', pan: '', msme_category: '', udyam_no: '', mobile: '9847055557', email: '', vendor_category: 'goods_supplier', contact1_name: '', contact1_designation: '', contact1_deals_with: '', contact1_mobile: '', contact1_email: '', contact2_name: '', contact2_designation: '', contact2_deals_with: '', contact2_email: '', bank_account: '', bank_ifsc: '', bank_name: '' })]);
const vp = Store.find('mdm.party', p => p.name === 'Kerala Steel Traders')[0] || {}, vv = Store.find('mdm.vendor', v => v.party_id === vp.id)[0] || {}, va = Store.find('mdm.party_address', a => a.party_id === vp.id)[0] || {};
check('pass 3: the agent (vendor) is imported by Accounts', r.ok === 2, r.errors);
const gotVend = { legal: vp.legal_name === 'Kerala Steel Traders Pvt Ltd', gstin: vp.gstin === '32AAACK1234A1ZJ', msme: vp.msme_category === 'small' && vp.udyam_no === 'UDYAM-KL-07-0012345', line2: va.address_line2 === 'Phase 2', state: va.state_code === '32', pin: va.pin_code === '683101',
  email: Store.find('mdm.party_contact_point', x => x.party_id === vp.id && x.channel === 'email' && !x.party_contact_id).some(x => x.value === 'sales@kst.in'), people: Store.find('mdm.party_contact', k => k.party_id === vp.id).length === 2,
  bank: (Store.find('mdm.party_bank_account', b => b.party_id === vp.id)[0] || {}).account_no_last4 === '4455', terms: (Store.get('mdm.payment_term', vv.payment_term_id) || {}).name === '30 days', noTds: !vv.tds_tax_code_id,
  category: vv.vendor_category === 'service_provider', given: (Store.find('mdm.vendor', v => v.party_id === (Store.find('mdm.party', p => p.name === 'Agent Krishnan')[0] || {}).id)[0] || {}).vendor_category === 'goods_supplier' };
const missV = Object.keys(gotVend).filter(k => !gotVend[k]);
check('pass 3: every agent column is saved (legal name, MSME, second line, people, bank, terms); a blank category is service_provider, a given one kept; no TDS', !missV.length, missV);
r = run(smgr, 'customers', [{ name: 'Other Buyer', party_type: 'company', business_category: bcat, mobile: '9847066666', address_line1: 'X', city: 'Kochi', state: '32', pin_code: '682001', segment: 'retailer', credit_limit: '50000' }], true);
check('pass 2: a credit limit from someone outside Accounts is refused (the Sales manager imports customers)', r.ok === 0 && /Only Accounts sets this/.test(errs(r)), r.errors);

// (the HR templates: designations, work sites, positions and employees: HR, not in this app)

// ================= customers: every column
const custRow = { name: 'Varkey Aluva', legal_name: 'Varkey and Sons', party_type: 'partnership', business_category: bcat, gstin: '', pan: 'AAFFV1234K', msme_category: '', udyam_no: '', country: '', mobile: '9847300001', email: 'buy@varkey.in',
  address_line1: 'Market Road', address_line2: 'Near the bus stand', city: 'Aluva', state: '32', region: '', pin_code: '683101', segment: 'wholesaler', agent: 'Agent Krishnan', price_list: 'Standard',   // Sales app: no salesperson (dropped) nor least shelf life (batches)
 
  contact1_name: 'Joseph', contact1_designation: 'Owner', contact1_deals_with: 'sales', contact1_mobile: '9847300011', contact1_email: '', contact2_name: 'Mini', contact2_designation: '', contact2_deals_with: 'accounts', contact2_mobile: '', contact2_email: 'accounts@varkey.in',
  bank_holder: '', bank_account: '', bank_ifsc: '', bank_name: '', payment_terms: '30', credit_limit: '200000', shared_credit_limit: 'Varkey Group' };
const plStd = Store.find('mdm.price_list', x => x.name === 'Standard')[0];
if (!plStd) custRow.price_list = '';
r = run(acc, 'customers', [custRow]);
const cp = Store.find('mdm.party', p => p.name === 'Varkey Aluva')[0] || {}, cu = Store.find('mdm.customer', c => c.party_id === cp.id)[0] || {}, ca = Store.find('mdm.party_address', a => a.party_id === cp.id)[0] || {};
check('pass 3: the customer is imported', r.ok === 1, r.errors);
const gotCust = { legal: cp.legal_name === 'Varkey and Sons', line2: ca.address_line2 === 'Near the bus stand', segment: cu.segment === 'wholesaler', agent: cu.agent_party_id === (Store.find('mdm.party', p => p.name === 'Agent Krishnan')[0] || {}).id,
  plist: !plStd || cu.price_list_id === plStd.id, people: Store.find('mdm.party_contact', k => k.party_id === cp.id).length === 2, terms: (Store.get('mdm.payment_term', cu.payment_term_id) || {}).name === '30 days',
  limit: Number(cu.credit_limit) === 200000, group: cu.credit_group_id === Store.find('mdm.credit_group', g => g.name === 'Varkey Group')[0].id };
const missC = Object.keys(gotCust).filter(k => !gotCust[k]);
check('pass 3: every customer column is saved (legal name, second line, segment, agent, price list, people, terms, limit, shared limit)', !missC.length, missC);
r = run(dt, 'customers', [{ name: 'Gulf Hardware LLC', party_type: 'company', business_category: bcat, country: 'United Arab Emirates', mobile: '+971501234567', address_line1: 'Al Quoz 3', city: 'Dubai', region: 'Dubai', pin_code: '', state: '', segment: 'overseas_buyer' }]);
const gp = Store.find('mdm.party', p => p.name === 'Gulf Hardware LLC')[0] || {}, ga = Store.find('mdm.party_address', a => a.party_id === gp.id)[0] || {};
check('pass 3: a customer abroad: country by name, region, no state or PIN needed', r.ok === 1 && ga.country_code === 'AE' && ga.region === 'Dubai', r.errors);
r = run(dt, 'customers', [{ name: 'No State Co', party_type: 'company', business_category: bcat, mobile: '9847300099', address_line1: 'X', city: 'Y', segment: 'retailer' }, { name: 'Nowhere Co', party_type: 'company', business_category: bcat, country: 'Atlantis', mobile: '12345', address_line1: 'X', city: 'Y', segment: 'retailer' }], true);
check('pass 2: in India the state and PIN are needed; an unknown country is refused', r.ok === 0 && /State: fill this/.test(errs(r)) && /PIN code: fill this/.test(errs(r)) && /Atlantis/.test(errs(r)), r.errors);

// opening dues, checklists, leads
// (vendor items: Purchase & Stores, not in this app)
// Sales app: opening dues are what customers owe, in rupees (what we owe vendors, and a due in a currency: not here)
r = run(acc, 'opening_dues', [{ party: 'Varkey Aluva', side: 'receivable', document_no: 'INV/25-26/0412', document_date: '15-03-2026', due_date: '14-04-2026', amount: '23,600' },
  { party: 'Gulf Hardware LLC', side: 'receivable', document_no: 'INV/25-26/0413', document_date: '20-03-2026', due_date: '', amount: '1000' }]);
const oi = n => Store.find('fin.open_item', o => o.document_no === n)[0] || {};
check('pass 4: the vendors template is for agents: labelled Agents, category not required, no TDS columns', sp.vendors.label === 'Agents' && !sp.vendors.cols.find(c => c.key === 'vendor_category').required && !sp.vendors.cols.some(c => /^tds/.test(c.key)), sp.vendors.cols.map(c => c.key));
check('pass 4: opening dues are receivable only (one choice, not required)', JSON.stringify(sp.opening_dues.cols.find(c => c.key === 'side').choices) === '["receivable"]' && !sp.opening_dues.cols.find(c => c.key === 'side').required);
check('pass 3: opening dues: dates, amount with commas, a blank due date is the bill date', r.ok === 2 && Number(oi('INV/25-26/0412').amount) === 23600 && dtYmd_(oi('INV/25-26/0412').due_date) === '2026-04-14' && Number(oi('INV/25-26/0413').amount) === 1000 && dtYmd_(oi('INV/25-26/0413').due_date) === '2026-03-20', r.errors);
r = run(acc, 'opening_dues', [{ party: 'Kerala Steel Traders', side: 'payable', document_no: 'PB/1', document_date: '15-03-2026', amount: '500' }], true);
check('pass 2: opening dues: payable (what we owe) is refused on its own column, with the reason', r.ok === 0 && (r.errors[0] || { errors: [] }).errors.some(m => m.field === 'side' && /only receivable/.test(m.message)), r.errors);
r = run(acc, 'opening_dues', [{ party: 'Varkey Aluva', side: '', document_no: 'INV/25-26/0414', document_date: '16-03-2026', amount: '200' }]);
check('pass 3: opening dues: a blank side is receivable', r.ok === 1 && oi('INV/25-26/0414').side === 'receivable', r.errors);
r = run(acc, 'opening_dues', [{ party: 'Kerala Steel Traders', document_no: 'PB/2', document_date: '15-03-2026', amount: '500' }], true);
check('pass 2: opening dues: an agent that is not a customer is refused', r.ok === 0 && /is not a customer/.test(errs(r)), r.errors);
r = run(dt, 'checklists', [{ checklist: 'Rods: dispatch', event: 'dispatch', applies_to: 'item', applies_to_name: 'MS rod 12 mm', required: 'yes', effective_from: '01-12-2026', parameter: 'Diameter', value_kind: 'number', mandatory: 'yes', min: '11.8', max: '12.2', good_min: '11.9', good_max: '12.1', target: '12', sample_size: '5 pieces', unit: 'mm', method: 'Vernier', evidence: 'optional' },
  { checklist: 'Rods: dispatch', parameter: 'Rust', value_kind: 'grade', mandatory: 'no', evidence: 'none' }]);
const cl = Store.find('mdm.item_checklist', c => c.name === 'Rods: dispatch')[0] || {}, cps = Store.find('mdm.item_check_param', x => x.item_checklist_id === cl.id);
const dia = cps.find(x => x.parameter === 'Diameter') || {};
check('pass 3: a checklist from two rows: item, from date, every parameter field', r.ok === 2 && cl.item_id === it.id && dtYmd_(cl.effective_from) === '2026-12-01' && cps.length === 2 && Number(dia.min_value) === 11.8 && Number(dia.good_max) === 12.1 && Number(dia.target) === 12 && dia.sample_size === '5 pieces' && dia.unit === 'mm' && dia.method === 'Vernier' && dia.evidence === 'optional' && dtBool_(dia.mandatory), [r.errors, dia]);
r = run(dt, 'leads', [{ name: 'Dubai Traders', phone: '+971501112222', country: 'AE', city: 'Dubai', source: 'website' }, { name: 'Sree Hardware', contact: 'Anil', phone: '9847012345', email: 'anil@sree.in', city: 'Thrissur', state: '32', source: 'exhibition', interest: 'Racks', value: '150000', priority: 'warm', follow_up: Utilities.formatDate(new Date(Date.now() + 7 * 864e5), 'Asia/Kolkata', 'dd-MM-yyyy'), looked_after_by: '' }]);
const ld = Store.find('sales.lead', l => l.name === 'Sree Hardware')[0] || {};
check('pass 3: a lead abroad keeps its country', (Store.find('sales.lead', l => l.name === 'Dubai Traders')[0] || {}).country_code === 'AE', r.errors);
check('pass 3: a lead with its contact, place, source, interest, value, priority and a planned follow-up', r.ok === 2 && ld.contact_person === 'Anil' && ld.city === 'Thrissur' && ld.state_code === '32' && ld.interest === 'Racks' && ld.source === 'exhibition' && Number(ld.expected_value) === 150000 && ld.priority === 'warm' && Store.find('sales.crm_activity', a => a.lead_id === ld.id).length === 1, [r.errors, ld]);
// (fixed assets: Accounts, not in this app)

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
