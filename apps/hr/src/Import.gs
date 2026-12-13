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
var IMPORT_DB_ = {
  branches: ['mdm.branch', { name: 'name', branch_type: 'branch_type', gstin: 'gstin', address_line1: 'address_line1', address_line2: 'address_line2', city: 'city', state: 'state_code~', pin_code: 'pin_code', phone: 'phone', email: 'email', opened_on: 'opened_on' }],
  designations: ['mdm.designation', { title: 'title', code: 'code', department: 'department_code~', level: 'authority_level', grade: 'grade_level', reports_to: 'reports_to_designation_id~', department_head: 'is_department_head', role: 'default_role_id~',
    band_min: 'salary_band_min', band_max: 'salary_band_max' }],
  work_sites: ['mdm.work_site', { name: 'name', code: 'code', kind: 'site_kind', address_line1: 'address_line1', address_line2: 'address_line2', city: 'city', state: 'state_code~', pin_code: 'pin_code', latitude: 'latitude', longitude: 'longitude', radius: 'radius_m' }],
  positions: ['mdm.position', { designation: 'designation_id~', title: 'title', reports_to: 'reports_to_position_id~', headcount: 'headcount', work_site: 'work_site_id~', covered_by: 'held_by_position_id~' }],
  employees: ['mdm.employee', { employee_code: 'employee_code', first_name: 'first_name', middle_name: 'middle_name', last_name: 'last_name', other_names: 'other_names', position: 'position_id~', work_site: 'work_site_id~', employment_type: 'employment_type',
    join_date: 'join_date', fixed_term_end: 'fixed_term_end_date', mobile: 'phone', work_email: 'work_email', gender: 'gender', date_of_birth: 'date_of_birth', pan: 'pan', aadhaar: 'aadhaar', bank_account: 'bank_account_no', ifsc: 'bank_ifsc', uan: 'uan', esic: 'esic_no',
    probation_days: 'probation_days', attendance_mode: 'attendance_mode', work_rule: 'work_rule_id~', shift: 'shift_id~', weekly_off: 'weekly_off', other_sites: 'assigned_site_ids~', wfh_eligible: 'wfh_eligible', wfh_monthly_cap: 'wfh_monthly_cap', notice_days: 'notice_period_days', blood_group: 'blood_group~', marital_status: 'marital_status', personal_email: 'personal_email',
    address_line1: 'address_line1', address_line2: 'address_line2', city: 'city', state: 'state_code~', pin_code: 'pin_code', emergency_name: 'emergency_name', emergency_relation: 'emergency_relation', emergency_phone: 'emergency_phone' }]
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
    rules: Store.find('mdm.work_rule', function (w) { return w.company_id === user.companyId; }).map(function (w) { return w.name; }),
    shifts: Store.find('mdm.shift', function (w) { return w.company_id === user.companyId; }).map(function (w) { return w.code || w.name; }),
    branches: Store.find('mdm.branch', function (b) { return b.company_id === user.companyId && !b.closed_on; }).map(function (b) { return b.name; }),
    roles: Store.find('mdm.role', function (q) { return dtRoleOn_(q) && ['DT_SUPER', 'CLIENT_SUPER', 'STAFF', 'STAT_AUDITOR'].indexOf(q.code) < 0; }).map(function (q) { return q.name; })
  };
  return {
    branches: { perm: 'mdm.branch.create', label: 'Branches', cols: [['name', 'Branch', true, null, ''], ['branch_type', 'Type', true, ch('mdm.branch', 'branch_type'), ''],
      ['gstin', 'GSTIN', false, null, 'With the company\'s own PAN'], ['address_line1', 'Address', true, null, ''], ['address_line2', 'Address line 2', false, null, ''], ['city', 'City', true, null, ''], ['state', 'State', true, L.states, ''], ['pin_code', 'PIN code', true, null, ''],
      ['phone', 'Phone', false, null, ''], ['email', 'Email', false, null, ''], ['opened_on', 'Opened on', false, null, 'dd-mm-yyyy']],
      example: { name: 'Coimbatore depot', branch_type: 'warehouse', address_line1: 'SIDCO Estate', city: 'Coimbatore', state: '33', pin_code: '641021' } },
    designations: { perm: 'mdm.designation.create', label: 'Designations', cols: [['title', 'Designation', true, null, ''], ['code', 'Code', false, null, 'Optional short code'],
      ['department', 'Department', true, Store.all('mdm.department').map(function (d) { return d.code + ' ' + d.name; }), 'Code or name, e.g. D5'], ['level', 'Authority level', true, ['L1', 'L2', 'L3', 'L4'], 'L1 = owner level'],
      ['grade', 'Grade (1 = top)', false, null, 'Orders the chart'], ['reports_to', 'Usually reports to', false, null, 'Another designation, from this file or already saved'], ['department_head', 'Department head', false, YN_, ''],
      ['role', 'Role given to holders', false, L.roles, 'The role a new holder gets with their sign-in'], ['band_min', 'Salary band from (CTC a year)', false, null, 'Only people who see salary bands'], ['band_max', 'Salary band to', false, null, '']],
      example: { title: 'Production Supervisor', department: 'D5', level: 'L3', grade: '4', reports_to: 'Production Manager', department_head: 'no' } },
    work_sites: { perm: 'mdm.work_site.create', label: 'Work sites', cols: [['name', 'Work site', true, null, ''], ['code', 'Code', false, null, 'Optional short code'], ['kind', 'Kind', true, ch('mdm.work_site', 'site_kind'), ''],
      ['address_line1', 'Address', false, null, ''], ['address_line2', 'Address line 2', false, null, ''], ['city', 'City', true, null, ''], ['state', 'State', false, L.states, ''], ['pin_code', 'PIN code', false, null, ''],
      ['latitude', 'Latitude', false, null, 'For check-in, e.g. 10.0159'], ['longitude', 'Longitude', false, null, 'e.g. 76.3419'], ['radius', 'Check-in radius (m)', false, null, 'Default 150']],
      example: { name: 'Factory – Kakkanad', kind: 'factory', address_line1: 'KINFRA Park', city: 'Kochi', state: '32', pin_code: '682030', latitude: '10.0159', longitude: '76.3419', radius: '200' } },
    positions: { perm: 'mdm.position.create', label: 'Positions (org chart)', cols: [['designation', 'Designation', true, null, 'As saved'], ['title', 'Title on the chart', false, null, 'Blank = the designation'],
      ['reports_to', 'Reports to', false, null, 'The title of a position already saved or earlier in this file; blank = the usual line'], ['headcount', 'Headcount', true, null, 'Approved number of people'], ['work_site', 'Work site', false, null, ''],
      ['covered_by', 'Covered by (while nobody is hired)', false, null, 'The title of another position on the chart']],
      example: { designation: 'Machine Operator', title: 'Machine Operator – Line 1', reports_to: 'Production Supervisor', headcount: '6', work_site: 'Factory – Kakkanad' } },
    employees: { perm: 'mdm.employee.create', label: 'Employees', cols: [['employee_code', 'Employee ID', false, null, 'Blank = the next number; must contain a letter'], ['first_name', 'First name', true, null, ''], ['middle_name', 'Middle name', false, null, ''], ['last_name', 'Last name', false, null, ''],
      ['other_names', 'Also known as', false, null, 'Other names they go by, for search'],
      ['position', 'Position', true, null, 'The title on the chart'], ['work_site', 'Work site', false, null, 'Blank = the position\'s site'], ['employment_type', 'Employment type', true, ch('mdm.employee', 'employment_type'), ''],
      ['join_date', 'Date of joining', true, null, 'dd-mm-yyyy'], ['fixed_term_end', 'Fixed term ends', false, null, 'dd-mm-yyyy'], ['mobile', 'Mobile', false, null, '10 digits'], ['work_email', 'Work email', false, null, ''],
      ['gender', 'Gender', false, ch('mdm.employee', 'gender'), ''], ['date_of_birth', 'Date of birth', false, null, 'dd-mm-yyyy'], ['pan', 'PAN', false, null, ''], ['aadhaar', 'Aadhaar', false, null, '12 digits'],
      ['bank_account', 'Bank account', false, null, ''], ['ifsc', 'IFSC', false, null, ''], ['uan', 'UAN (PF)', false, null, ''], ['esic', 'ESI number', false, null, ''],
      // Drop 17.8: probation and attendance
      ['probation_days', 'Probation (days)', false, null, '0 to 730; the end date is worked out from the joining day'],
      ['attendance_mode', 'Attendance', false, ch('mdm.employee', 'attendance_mode'), 'Blank = at a fixed site'], ['work_rule', 'Work rule', false, L.rules, 'Blank = the usual'], ['shift', 'Shift', false, L.shifts, 'Code, e.g. GEN'],
      ['weekly_off', 'Weekly off', false, null, 'Days, e.g. sun or sat, sun; blank = the work rule\'s'],
      ['other_sites', 'Other work sites', false, null, 'For multi-site and roster-linked check-in: site names, comma-separated'], ['wfh_eligible', 'May ask to work from home', false, YN_, ''], ['wfh_monthly_cap', 'Work from home days a month', false, null, 'Blank = no limit; 0 = none'],
      // Drop 19.76: the rest of the employee form (the employee can also fill these on My profile)
      ['notice_days', 'Notice period (days)', false, null, "Blank = the company's"], ['blood_group', 'Blood group', false, ch('mdm.employee', 'blood_group'), 'e.g. B+ or b_pos'],
      ['marital_status', 'Marital status', false, ch('mdm.employee', 'marital_status'), ''], ['personal_email', 'Personal email', false, null, ''],
      ['address_line1', 'Home address', false, null, ''], ['address_line2', 'Address line 2', false, null, ''], ['city', 'City', false, null, ''], ['state', 'State', false, L.states, 'Code or name'], ['pin_code', 'PIN code', false, null, '6 digits'],
      ['emergency_name', 'Emergency contact', false, null, ''], ['emergency_relation', 'Emergency contact: relation', false, null, ''], ['emergency_phone', 'Emergency contact: phone', false, null, '']],
      example: { first_name: 'Sunil', last_name: 'Das', position: 'Machine Operator – Line 1', employment_type: 'permanent', join_date: '02-05-2026', mobile: '9847000004', gender: 'male' } }
  };
}

// Drop 22: the right of each import kind (dtImportSpec_ reads lookups; the Import tile only asks whether any kind is open). drop22d checks it matches.
var IMPORT_PERMS_ = { branches: 'mdm.branch.create', designations: 'mdm.designation.create', work_sites: 'mdm.work_site.create', positions: 'mdm.position.create', employees: 'mdm.employee.create' };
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

/** Turn one row into the call the screens make: returns {run: function(), errs: []}. ctx carries names seen earlier in the file. */
function dtImportPrepare_(kind, r, user, ctx) {
  var errs = [], need = function (k, msg) { if (!dtCell_(r[k])) errs.push({ field: k, message: msg || 'Fill this' }); };
  var spec = dtImportSpec_(user)[kind];
  spec.cols.forEach(function (c) {
    if (c[2] && !dtCell_(r[c[0]])) errs.push({ field: c[0], message: c[1] + ': fill this' });
    var te = dtImportTypeErr_(dtImportType_(kind, c[0]), r[c[0]]); if (te) errs.push({ field: c[0], message: c[1] + ': "' + dtCell_(r[c[0]]) + '" is not ' + te });
    if (c[3] && dtCell_(r[c[0]]) && c[0] !== 'state' && c[0] !== 'department' && c[0] !== 'work_rule' && c[0] !== 'shift' && c[0] !== 'blood_group' && c[0] !== 'role' && c[3].map(function (x) { return String(x).toLowerCase(); }).indexOf(dtCell_(r[c[0]]).toLowerCase()) < 0)
      errs.push({ field: c[0], message: c[1] + ': "' + dtCell_(r[c[0]]) + '" is not one of the choices' });
  });
  var lc = function (k) { return dtCell_(r[k]).toLowerCase(); };
  if (kind === 'branches') {
    var bst = dtStateCell_(r.state), od = dtDateCell_(r.opened_on);
    if (dtCell_(r.state) && !bst) errs.push({ field: 'state', message: 'State: "' + dtCell_(r.state) + '" is not known' });
    if (od === 'bad') errs.push({ field: 'opened_on', message: 'Opened on: use dd-mm-yyyy' });
    return { errs: errs, run: function () { return apiBranchSave_({ name: dtCell_(r.name), branch_type: lc('branch_type'), gstin: dtCell_(r.gstin), address_line1: dtCell_(r.address_line1), address_line2: dtCell_(r.address_line2), city: dtCell_(r.city), state_code: bst, pin_code: dtCell_(r.pin_code), phone: dtCell_(r.phone), email: dtCell_(r.email), opened_on: od && od !== 'bad' ? od : '' }, user); } };
  }
  if (kind === 'designations') {
    var ds = Store.find('mdm.designation', function (d) { return d.company_id === user.companyId; });
    var dep = Store.all('mdm.department').filter(function (d) { var v = lc('department'); return v && (v === d.code.toLowerCase() || v.indexOf(d.code.toLowerCase() + ' ') === 0 || v === String(d.name).toLowerCase()); })[0];
    if (dtCell_(r.department) && !dep) errs.push({ field: 'department', message: 'Department: "' + dtCell_(r.department) + '" is not known' });
    var upD = dtCell_(r.reports_to) ? dtByName_(ds, r.reports_to, 'title') : null;
    if (dtCell_(r.reports_to) && !upD && !ctx.names[lc('reports_to')]) errs.push({ field: 'reports_to', message: 'Usually reports to: "' + dtCell_(r.reports_to) + '" is not a designation' });
    ctx.names[lc('title')] = true;
    var drole = dtCell_(r.role) ? Store.find('mdm.role', function (q) { return dtRoleOn_(q) && (String(q.code).toLowerCase() === lc('role') || String(q.name).toLowerCase() === lc('role')); })[0] : null;   // Drop 19.76
    if (dtCell_(r.role) && !drole) errs.push({ field: 'role', message: 'Role given to holders: "' + dtCell_(r.role) + '" is not a role that is on' });
    if ((dtCell_(r.band_min) || dtCell_(r.band_max)) && !user.can('mdm.designation.view_sensitive')) errs.push({ field: 'band_min', message: 'Only people who see salary bands set them: leave them blank' });
    ['band_min', 'band_max'].forEach(function (k) { if (dtCell_(r[k]) && !(Number(dtCell_(r[k]).replace(/,/g, '')) >= 0)) errs.push({ field: k, message: 'A number' }); });
    return { errs: errs, run: function () {
      var up2 = upD || (dtCell_(r.reports_to) ? dtByName_(Store.find('mdm.designation', function (d) { return d.company_id === user.companyId; }), r.reports_to, 'title') : null);
      return apiDesignationSave_({ title: dtCell_(r.title), code: dtCell_(r.code), dept: dep ? dep.code : '', level: dtCell_(r.level).toUpperCase(), grade: dtCell_(r.grade), reportsTo: up2 ? up2.id : '', head: dtYes_(r.department_head), role: drole ? drole.id : '',
        bandMin: dtCell_(r.band_min) ? Number(dtCell_(r.band_min).replace(/,/g, '')) : undefined, bandMax: dtCell_(r.band_max) ? Number(dtCell_(r.band_max).replace(/,/g, '')) : undefined }, user);
    } };
  }
  if (kind === 'work_sites') {
    var wst = dtStateCell_(r.state);
    if (dtCell_(r.state) && !wst) errs.push({ field: 'state', message: 'State: "' + dtCell_(r.state) + '" is not known' });
    return { errs: errs, run: function () { return apiWorkSiteSave_({ name: dtCell_(r.name), code: dtCell_(r.code), kind: lc('kind'), line1: dtCell_(r.address_line1), line2: dtCell_(r.address_line2), city: dtCell_(r.city), state: wst, pin: dtCell_(r.pin_code), lat: dtCell_(r.latitude), lng: dtCell_(r.longitude), radius: dtCell_(r.radius) || 150 }, user); } };
  }
  if (kind === 'positions') {
    var pdes = dtByName_(Store.find('mdm.designation', function (d) { return d.company_id === user.companyId; }), r.designation, 'title');
    if (dtCell_(r.designation) && !pdes) errs.push({ field: 'designation', message: 'Designation: "' + dtCell_(r.designation) + '" is not saved yet (import designations first)' });
    var findPos = function (name) { var n = dtCell_(name).toLowerCase(); return Store.find('mdm.position', function (x) { return x.company_id === user.companyId && x.status !== 'abolished' && dtPosTitle_(x).toLowerCase() === n; })[0]; };
    if (dtCell_(r.reports_to) && !findPos(r.reports_to) && !ctx.names[lc('reports_to')]) errs.push({ field: 'reports_to', message: 'Reports to: "' + dtCell_(r.reports_to) + '" is not a position' });
    if (dtCell_(r.covered_by) && !findPos(r.covered_by) && !ctx.names[lc('covered_by')]) errs.push({ field: 'covered_by', message: 'Covered by: "' + dtCell_(r.covered_by) + '" is not a position' });
    var psite = dtCell_(r.work_site) ? dtByName_(Store.find('mdm.work_site', function (s) { return s.company_id === user.companyId; }), r.work_site) : null;
    if (dtCell_(r.work_site) && !psite) errs.push({ field: 'work_site', message: 'Work site: "' + dtCell_(r.work_site) + '" is not saved' });
    ctx.names[(dtCell_(r.title) || dtCell_(r.designation)).toLowerCase()] = true;
    return { errs: errs, run: function () {
      var up = dtCell_(r.reports_to) ? findPos(r.reports_to) : null;
      if (dtCell_(r.reports_to) && !up && Tx._dry) return null;   // a check run: the manager position is earlier in this file
      var cov = dtCell_(r.covered_by) ? findPos(r.covered_by) : null;
      if (dtCell_(r.covered_by) && !cov && Tx._dry) return null;   // a check run: the covering position is earlier in this file
      if (dtCell_(r.covered_by) && !cov) throw new DtError('invalid', 'invalid', [{ field: 'covered_by', message: 'Covered by: "' + dtCell_(r.covered_by) + '" is not a position' }]);
      return apiPositionSave_({ designationId: pdes.id, title: dtCell_(r.title), reportsTo: up ? up.id : '', headcount: dtCell_(r.headcount), siteId: psite ? psite.id : '', coveredBy: cov ? cov.id : '' }, user);
    } };
  }
  if (kind === 'employees') {
    var epos = Store.find('mdm.position', function (x) { return x.company_id === user.companyId && x.status !== 'abolished' && dtPosTitle_(x).toLowerCase() === lc('position'); });
    if (dtCell_(r.position) && epos.length !== 1) errs.push({ field: 'position', message: 'Position: "' + dtCell_(r.position) + '" ' + (epos.length ? 'matches more than one position' : 'is not on the chart') });
    var esite = dtCell_(r.work_site) ? dtByName_(Store.find('mdm.work_site', function (s) { return s.company_id === user.companyId; }), r.work_site) : null;
    if (dtCell_(r.work_site) && !esite) errs.push({ field: 'work_site', message: 'Work site: "' + dtCell_(r.work_site) + '" is not saved' });
    var dates = {}; ['join_date', 'fixed_term_end', 'date_of_birth'].forEach(function (k) { var d = dtDateCell_(r[k]); if (d === 'bad') errs.push({ field: k, message: 'Use dd-mm-yyyy' }); dates[k] = d && d !== 'bad' ? d : ''; });
    var ecode = dtCell_(r.employee_code).toUpperCase();
    if (ecode) { if (ctx.seen[ecode]) errs.push({ field: 'employee_code', message: 'The same ID is on row ' + ctx.seen[ecode] + ' too' }); else ctx.seen[ecode] = ctx.rowNo; }
    if (epos.length === 1) { ctx.fill[epos[0].id] = (ctx.fill[epos[0].id] || 0) + 1; }
    // Drop 17.8: attendance as on the employee form
    var erule = dtCell_(r.work_rule) ? dtByName_(Store.find('mdm.work_rule', function (w) { return w.company_id === user.companyId; }), r.work_rule) : null;
    if (dtCell_(r.work_rule) && !erule) errs.push({ field: 'work_rule', message: 'Work rule: "' + dtCell_(r.work_rule) + '" is not set up' });
    var eshift = dtCell_(r.shift) ? Store.find('mdm.shift', function (w) { return w.company_id === user.companyId && (String(w.code || '').toLowerCase() === lc('shift') || String(w.name || '').toLowerCase() === lc('shift')); })[0] : null;
    if (dtCell_(r.shift) && !eshift) errs.push({ field: 'shift', message: 'Shift: "' + dtCell_(r.shift) + '" is not set up' });
    var pdays = dtCell_(r.probation_days); if (pdays && !(/^\d+$/.test(pdays) && Number(pdays) <= 730)) errs.push({ field: 'probation_days', message: 'Probation: whole days, 0 to 730' });
    var BLOOD_ = { 'a+': 'a_pos', 'a-': 'a_neg', 'b+': 'b_pos', 'b-': 'b_neg', 'ab+': 'ab_pos', 'ab-': 'ab_neg', 'o+': 'o_pos', 'o-': 'o_neg' }, blood = BLOOD_[lc('blood_group').replace(/\s|ve$/g, '')] || lc('blood_group');
    if (blood && dtChoices_('mdm.employee', 'blood_group').indexOf(blood) < 0) errs.push({ field: 'blood_group', message: 'Blood group: "' + dtCell_(r.blood_group) + '" is not one (e.g. B+)' });
    var nd = dtCell_(r.notice_days); if (nd && !(/^\d+$/.test(nd) && Number(nd) <= 365)) errs.push({ field: 'notice_days', message: 'Notice period: whole days, 0 to 365' });
    var hst = dtCell_(r.state) ? dtStateCell_(r.state) : ''; if (dtCell_(r.state) && !hst) errs.push({ field: 'state', message: 'State: "' + dtCell_(r.state) + '" is not known' });
    var homeAddr = ['address_line1', 'address_line2', 'city', 'state', 'pin_code'].some(function (k) { return dtCell_(r[k]); }) ? { country_code: 'IN', address_line1: dtCell_(r.address_line1), address_line2: dtCell_(r.address_line2), city: dtCell_(r.city), state_code: hst, pin_code: dtCell_(r.pin_code) } : undefined;
    var emerg = ['emergency_name', 'emergency_relation', 'emergency_phone'].some(function (k) { return dtCell_(r[k]); }) ? { name: dtCell_(r.emergency_name), relation: dtCell_(r.emergency_relation), phone: dtCell_(r.emergency_phone) } : undefined;
    var osites = dtCell_(r.other_sites) ? dtCell_(r.other_sites).split(/\s*,\s*/).filter(String).map(function (n) { var w = dtByName_(Store.find('mdm.work_site', function (x) { return x.company_id === user.companyId; }), n); if (!w) errs.push({ field: 'other_sites', message: 'Other work sites: "' + n + '" is not saved' }); return w; }).filter(Boolean) : [];
    var eatt = [r.attendance_mode, r.work_rule, r.shift, r.weekly_off, r.other_sites, r.wfh_eligible, r.wfh_monthly_cap].some(function (x) { return dtCell_(x); }) ? { mode: lc('attendance_mode') || 'fixed_site', ruleId: erule ? erule.id : '', shiftId: eshift ? eshift.id : '', weeklyOff: lc('weekly_off'),
      sites: (esite ? [esite.id] : []).concat(osites.map(function (w) { return w.id; })), wfh: dtYes_(r.wfh_eligible), wfhCap: dtCell_(r.wfh_monthly_cap) } : undefined;
    return { errs: errs, run: function () {
      return apiEmployeeSave_({ code: ecode, first: dtCell_(r.first_name), middle: dtCell_(r.middle_name), otherNames: dtCell_(r.other_names), last: dtCell_(r.last_name), probationDays: dtCell_(r.probation_days) || undefined, att: eatt, positionId: epos[0].id, siteId: esite ? esite.id : '', type: lc('employment_type'), joined: dates.join_date,
        fixedTermEnd: dates.fixed_term_end, phone: dtCell_(r.mobile), workEmail: dtCell_(r.work_email), gender: lc('gender'), dob: dates.date_of_birth || undefined,
        pan: dtCell_(r.pan) || undefined, aadhaar: dtCell_(r.aadhaar) || undefined, bank: dtCell_(r.bank_account) || undefined, ifsc: dtCell_(r.ifsc) || undefined, uan: dtCell_(r.uan), esic: dtCell_(r.esic),
        noticeDays: nd || undefined, blood: blood || undefined, marital: lc('marital_status') || undefined, personalEmail: dtCell_(r.personal_email) || undefined, address: homeAddr, emergency: emerg }, user);
    } };
  }
  throw new DtError('invalid', 'Unknown kind');
}


/**
 * p: {kind, rows: [{...}], firstRow (the sheet row of rows[0]), fileName, batchId?}.
 * check: every row validated through the real save without writing. run: the rows that pass are saved; failures are reported.
 */
function apiImportRows_(p, user, check) {
  var spec = dtImportSpec_(user)[p.kind]; if (!spec) throw new DtError('invalid', 'Unknown kind');
  if (!user.can(spec.perm)) throw new DtError('no_access', 'You may not add ' + spec.label.toLowerCase());
  var rows = dtList_(p.rows, 'rows').filter(function (r) { return Object.keys(r).some(function (k) { return dtCell_(r[k]); }); });
  if (!rows.length) throw new DtError('invalid', 'The file has no rows under the column keys');
  if (rows.length > 500) throw new DtError('invalid', 'At most 500 rows at a time');
  var first = Number(p.firstRow || 3), ctx = { seen: {}, names: {}, fill: {}, rowNo: 0 }, out = [], okCount = 0, started = Date.now();
  var attempt = function (fn) {
    Tx._dry = !!check;
    try { fn(); return null; }
    catch (e) { if (e instanceof DtError && e.code === 'dry_ok') return null; if (e instanceof DtError) return e.errors.length ? e.errors : [{ message: e.message }]; return [{ message: 'Something went wrong: ' + (e && e.message) }]; }
    finally { Tx._dry = false; }
  };
  var label = function (k) { var c = spec.cols.filter(function (x) { return x[0] === k; })[0]; return c ? c[1] : ''; };
  rows.forEach(function (r, i) {
    ctx.rowNo = first + i;
    if (!check && Date.now() - started > 270000) { out.push({ row: ctx.rowNo, errors: [{ message: 'Not done: time ran out. Import the remaining rows again.' }] }); return; }
    var prep;
    try { prep = dtImportPrepare_(p.kind, r, user, ctx); } catch (e) { out.push({ row: ctx.rowNo, errors: [{ message: e.message }] }); return; }
    var errs = prep.errs;
    if (!errs.length) errs = attempt(prep.run) || [];
    if (errs.length) out.push({ row: ctx.rowNo, errors: errs.map(function (e) { return { field: e.field || '', message: (e.message === 'msg.required' ? (label(e.field) || e.field) + ': fill this' : e.message) }; }) });
    else okCount++;
  });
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
