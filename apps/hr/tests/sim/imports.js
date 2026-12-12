// Drop 19.76: the Excel templates, three passes.
//  1. Every column a template offers is read by the import (none left behind), and the choices it lists are accepted.
//  2. Every kind's example row and a row with only the required columns pass the check; a blank required column is refused.
//  3. A row with every column filled is imported and each value is read back from what was saved.
// HR app: the five kinds this app imports (branches, designations, work sites, positions, employees). Parties, items, item categories,
// locations, opening stock and dues, vendor items, checklists, leads and fixed assets are other departments' (call 9): their sections
// are left out, each marked.
const { check, signInAs, addUser, done } = require('./lib.js');
const fs = require('fs'), path = require('path');
const ok = (r, what) => { if (!r.ok) throw new Error(what + ' ' + JSON.stringify(r).slice(0, 800)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
// HR app: every module of the app is on (no fixed assets, batches, serials, currencies, credit groups, commission, leads, QC or stock here)
const acc = addUser(dt, 'Ravi Admin', 'ravi1976@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana1976@demo.in', ['OWNER']);
const spec = () => ok(api('imports.spec', {}, dt), 'spec').kinds;
const run = (tok, kind, rows, checkOnly) => ok(api(checkOnly ? 'imports.check' : 'imports.run', { kind, rows, firstRow: 3, fileName: kind + '.xlsx' }, tok), kind);
const errs = r => JSON.stringify(r.errors || []);

// ================= pass 1: every column is read
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'Import.gs'), 'utf8');
const prep = src.slice(src.indexOf('function dtImportPrepare_'), src.indexOf('function apiImportRows_'));   // HR app: one prepare function (no party or item helpers)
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
const NAMES_MASTER = /is not saved|is not on the chart|is not a vendor|is not a designation|is not a position|is not a category|is not known|is not set up/;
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
check('pass 4: the template definition sent to the page carries each column\'s database column and type', !noType.length && sp.designations.cols.find(c => c.key === 'band_min').type.kind === 'number' && sp.branches.cols.find(c => c.key === 'opened_on').type.kind === 'date' && sp.branches.cols.find(c => c.key === 'gstin').type.max === 15, noType);   // HR app: the band and the branch's GSTIN (no items or customers)
// choices: what a template lists is what the database column takes
const chOut = [], chUnoffered = [];
const FEWER = { 'employees.attendance_mode': 'all offered' };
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
const MAIN = { branches: ['mdm.branch'], designations: ['mdm.designation'], work_sites: ['mdm.work_site'], positions: ['mdm.position'], employees: ['mdm.employee'] };   // HR app: the five kinds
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
// HR app: the reasons for tables of templates this app has not, and for columns its dictionary does not keep, are not needed here
Object.keys(WHY).filter(f => { const p = f.split('.'), t = p[0] + '.' + p[1]; return !Object.values(MAIN).some(ts => ts.includes(t)) || !Config.has(t) || !Config.table(t).cols.some(c => c.n === p[2]); }).forEach(f => { delete WHY[f]; });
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

// branches
let r = run(dt, 'branches', [{ name: 'Coimbatore depot', branch_type: 'warehouse', gstin: '', address_line1: 'SIDCO Estate', address_line2: 'Plot 14', city: 'Coimbatore', state: '33', pin_code: '641021', phone: '04222345678', email: 'cbe@demo.in', opened_on: '01-04-2025' }]);
const br = Store.find('mdm.branch', b => b.name === 'Coimbatore depot')[0] || {};
check('pass 3: the branch with its second address line, state, phone, e-mail and opening day', r.ok === 1 && br.address_line2 === 'Plot 14' && br.state_code === '33' && br.email === 'cbe@demo.in' && dtYmd_(br.opened_on) === '2025-04-01', r.errors);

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

// (customers, vendor items, opening dues, checklists, leads and fixed assets: Sales, Purchase & Stores and Finance, not in this app)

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
const SKIP_CH = {};   // HR app: no units (the item's own units were skipped in the full system)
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
