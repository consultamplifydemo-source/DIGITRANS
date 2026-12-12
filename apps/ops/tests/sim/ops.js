// Operations app: the dictionary is a strict subset of the full DigiTrans dictionary (dd-3.04), every name,
// type, reference, choice, right, role and caption unchanged. Plain checks: prints ok / FAIL, exits 1 on failure.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), vm = require('vm');
const app = path.join(__dirname, '..', '..');
const repo = path.join(app, '..', '..');
let bad = 0;
const check = (name, ok, extra) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 300))); if (!ok) bad++; };

const full = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/dd-3.04.json'), 'utf8'));
check('source/dd-3.04.json is the full system\'s tests/sim/dictionary.json', fs.readFileSync(path.join(app, 'tools/dictionary/source/dd-3.04.json')).equals(fs.readFileSync(path.join(repo, 'tests/sim/dictionary.json'))));
let gs = '';
try { gs = fs.readFileSync(path.join(app, 'src/Dictionary.gs'), 'utf8'); } catch (e) { }
check('src/Dictionary.gs exists', gs.length > 0);
if (!gs) { console.log('FAIL no dictionary'); process.exit(1); }

// Dictionary.gs as Apps Script runs it, with a stand-in for Utilities
const Utilities = {
  base64Decode: s => Buffer.from(s, 'base64'),
  newBlob: b => ({ b }),
  ungzip: blob => ({ getDataAsString: () => zlib.gunzipSync(blob.b).toString('utf8') })
};
const ctx = vm.createContext({ Utilities });
vm.runInContext(gs, ctx);
const dd = vm.runInContext('dtDictionary_()', ctx);
const left = vm.runInContext('DT_LEFT_OUT', ctx);
const mine = dd.tabs;
const onDisk = JSON.parse(fs.readFileSync(path.join(app, 'tests/sim/dictionary.json'), 'utf8'));
check('version is ops-1.0', dd.version === 'ops-1.0' && vm.runInContext('DT_DICTIONARY_VERSION', ctx) === 'ops-1.0');
check('tests/sim/dictionary.json is the same as the one in Dictionary.gs', JSON.stringify(onDisk) === JSON.stringify(mine));

const rows = (tabs, k) => { const [h, ...r] = tabs[k]; return r.map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
const key = (r, ...f) => f.map(x => r[x]).join('|');
const appJson = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/app.json'), 'utf8'));
check('app.json names the app ops, Operations', appJson.code === 'ops' && appJson.name === 'Operations');

// ---- tables and columns
const fullT = rows(full, 'dd_table'), myT = rows(mine, 'dd_table');
const fullTk = new Set(fullT.map(r => key(r, 'schema', 'table')));
check('every kept table is a table of dd-3.04', myT.length > 0 && myT.every(r => fullTk.has(key(r, 'schema', 'table'))), myT.length);
const fullTrow = {}; fullT.forEach(r => { fullTrow[key(r, 'schema', 'table')] = r; });
check('each table row is as in dd-3.04 (owner, module, numbering, split, cache), but the column count', myT.every(r => { const f = fullTrow[key(r, 'schema', 'table')]; return Object.keys(f).every(k => k === 'columns' || String(f[k]) === String(r[k])); }));
const fullC = {}; rows(full, 'dd_column').forEach(r => { fullC[key(r, 'schema', 'table', 'column')] = r; });
const myC = rows(mine, 'dd_column');
check('every column is a column of dd-3.04 with the same type, ref, required flag and choices',
  myC.length > 0 && myC.every(c => { const f = fullC[key(c, 'schema', 'table', 'column')]; return f && f.type === c.type && f.ref === c.ref && f.required === c.required && f.choices === c.choices; }), myC.length);
check('the whole column row is as in dd-3.04', myC.every(c => JSON.stringify(c) === JSON.stringify(fullC[key(c, 'schema', 'table', 'column')])));
check('the column count of each table matches its columns', myT.every(t => t.columns === myC.filter(c => c.schema === t.schema && c.table === t.table).length));
check('the standard columns are on every table', myT.every(t => ['id', 'version', 'created_by', 'created_at', 'updated_by', 'updated_at', 'deleted_at', 'tx_id'].every(s => myC.some(c => c.schema === t.schema && c.table === t.table && c.column === s))));
check('no column points to a table that is not here', myC.every(c => { const p = String(c.ref || '').split('.'); return !c.ref || c.ref.charAt(0) === '@' || p.length !== 2 || !fullTk.has(c.ref) || myT.some(t => t.schema === p[0] && t.table === p[1]); }));
const hasT = n => myT.some(t => t.schema + '.' + t.table === n);
const colIs = (t, c) => myC.some(x => x.schema + '.' + x.table === t && x.column === c);

// ---- modules (call 1)
const MODS = 'CORE C1 C2 C3 C5 C12 X1 X3 X5 POS PRD BAT MRP SVC WAR RNT PRJ TMS TKT FLD FLT KOT RES APT PAT ENR EVT WST CRP CTR'.split(' ');
const mods = rows(mine, 'module').map(m => m.code).sort();
check('the modules are exactly the 30 of call 1', mods.length === 30 && JSON.stringify(mods) === JSON.stringify(MODS.slice().sort()), mods);
const fullM = {}; rows(full, 'module').forEach(m => { fullM[m.code] = JSON.stringify(m); });
check('each module row is as in dd-3.04', rows(mine, 'module').every(m => fullM[m.code] === JSON.stringify(m)));
check('app.json has no depends_ok, and every kept module depends only on kept modules', !appJson.depends_ok && rows(mine, 'module').every(m => String(m.depends_on || '').split(',').filter(Boolean).every(d => mods.includes(d))));
check('KOT depends on POS and X1, PRD on X1, PRJ and TMS on X5, SVC and TKT on X3 (call 1)', ['KOT:POS', 'KOT:X1', 'PRD:X1', 'BAT:PRD', 'MRP:PRD', 'PRJ:X5', 'TMS:X5', 'SVC:X3', 'TKT:X3', 'PAT:APT', 'POS:C3'].every(x => { const [m, d] = x.split(':'); return String(rows(mine, 'module').find(r => r.code === m).depends_on).split(',').includes(d); }));
const LEFT_MODS = 'C4 C6 C7 C8 C9 C10 C11 X2 X4 X6 X7 X8 X9 X10 EXIM QC SER EXP WMS JOB COM SUB LOY DMS FRN ECM PRP MKP LOAN FUND'.split(' ');
check('the modules left out (Global constraints) are not here', LEFT_MODS.every(m => !mods.includes(m)));
const fullPM = {}; rows(full, 'profile_module').forEach(r => { fullPM[r.profile_code] = r; });
const myPM = rows(mine, 'profile_module');
check('profile_module: every row as in dd-3.04, with default_modules only of the kept modules',
  myPM.length === Object.keys(fullPM).length && myPM.every(r => { const f = fullPM[r.profile_code]; return f && Object.keys(f).every(k => k === 'default_modules' ? r[k] === f[k].split(',').filter(m => mods.includes(m)).join(',') : String(f[k]) === String(r[k])); }), myPM.length);

// ---- which tables
const OPS_MODS = ['PRD', 'BAT', 'SVC', 'TKT', 'PRJ', 'TMS', 'RNT', 'FLT', 'KOT', 'RES', 'APT', 'PAT', 'ENR', 'EVT', 'WST', 'CRP', 'CTR', 'X5', 'POS'];
check('every table of the operations modules, X5 and POS is here', fullT.filter(t => OPS_MODS.includes(t.module)).every(t => hasT(t.schema + '.' + t.table)));
check('the ops schema is exactly the tables of kept modules (no WMS, LOY, DMS, FRN, ECM, MKP, LOAN, PRP, FUND)', JSON.stringify(myT.filter(t => t.schema === 'ops').map(t => t.table).sort()) === JSON.stringify(fullT.filter(t => t.schema === 'ops' && mods.includes(t.module)).map(t => t.table).sort()) &&
  ['ops.client_stock_item', 'ops.warehouse_move', 'ops.warehouse_bill', 'ops.member', 'ops.beat', 'ops.franchise', 'ops.online_order', 'ops.mkp_settlement', 'ops.policy', 'ops.lease', 'ops.fund'].every(n => !hasT(n)));
const C3_IN = ['mdm.customer', 'mdm.price_list', 'mdm.price_list_item', 'sales.sales_order', 'sales.so_line', 'sales.invoice', 'sales.invoice_line', 'sales.credit_note', 'sales.credit_note_line'];
check('C3: orders, bills, credit notes, customers and price lists are here; quotations and sales targets are not (call 3)', C3_IN.every(hasT) && !['sales.quotation', 'sales.quotation_line', 'sales.sales_target'].some(hasT));
const SALES_IN = ['sales.sales_order', 'sales.so_line', 'sales.invoice', 'sales.invoice_line', 'sales.credit_note', 'sales.credit_note_line', 'sales.delivery', 'sales.delivery_line', 'sales.return_disposition', 'sales.pos_session', 'sales.pos_bill'];
check('the sales schema is exactly orders, bills, credit notes, deliveries, returned goods and the counter', JSON.stringify(myT.filter(t => t.schema === 'sales').map(t => 'sales.' + t.table).sort()) === JSON.stringify(SALES_IN.slice().sort()), myT.filter(t => t.schema === 'sales').map(t => t.table));
const PUR_IN = ['purchase.stock_ledger', 'purchase.stock_balance', 'purchase.stock_lot', 'purchase.inventory_adjustment', 'purchase.inventory_adjustment_line'];
check('the purchase schema is exactly stock on hand (call 4)', JSON.stringify(myT.filter(t => t.schema === 'purchase').map(t => 'purchase.' + t.table).sort()) === JSON.stringify(PUR_IN.slice().sort()), myT.filter(t => t.schema === 'purchase').map(t => t.table));
const FIN_IN = ['fin.journal_entry', 'fin.journal_line', 'fin.journal_tax_line', 'fin.open_item', 'fin.allocation', 'fin.receipt', 'fin.refund_voucher', 'fin.period_lock'];
check('the fin schema is exactly journals, tax lines, open items, allocations, receipts, refund vouchers and period locks (call 2)', JSON.stringify(myT.filter(t => t.schema === 'fin').map(t => 'fin.' + t.table).sort()) === JSON.stringify(FIN_IN.slice().sort()), myT.filter(t => t.schema === 'fin').map(t => t.table));
check('ledger groups, ledgers, fiscal years, bank accounts, tax codes, HSN codes and GST states are here; cost centres, vouchers, payments and TDS credits are not',
  ['mdm.ledger_group', 'mdm.ledger', 'mdm.fiscal_year', 'mdm.bank_account', 'mdm.tax_code', 'mdm.hsn_sac', 'mdm.gst_state'].every(hasT) && !['mdm.cost_centre', 'fin.voucher', 'fin.payment', 'fin.tds_credit'].some(hasT));
check('the CORE people tables are here (call 10), and no hr table', ['mdm.employee', 'mdm.designation', 'mdm.position', 'mdm.work_site'].every(hasT) && !myT.some(t => t.schema === 'hr'));
check('the platform, party and item tables are here',
  ['mdm.department', 'mdm.branch', 'mdm.company', 'mdm.company_profile', 'mdm.group_entity', 'mdm.user', 'mdm.role', 'mdm.permission', 'mdm.role_permission', 'mdm.user_role', 'mdm.user_module', 'mdm.user_permission', 'mdm.number_series', 'mdm.country', 'mdm.reason_code', 'mdm.authority_rule', 'mdm.transaction_type',
    'mdm.party', 'mdm.party_address', 'mdm.party_contact', 'mdm.party_contact_point', 'mdm.party_document', 'mdm.party_doc_exception', 'mdm.party_bank_account', 'mdm.party_verification', 'mdm.payment_term', 'mdm.business_category',
    'mdm.item', 'mdm.item_category', 'mdm.attribute_def', 'mdm.item_attribute', 'mdm.item_checklist', 'mdm.item_check_param', 'mdm.uom', 'mdm.item_uom_conversion', 'mdm.location',
    'wf.approval_request', 'wf.approval_step', 'wf.delegation', 'wf.notification', 'wf.audit_log', 'wf.audit_heartbeat', 'wf.alert_rule', 'wf.check_record', 'wf.check_record_line', 'wf.outgoing_document',
    'cfg.files', 'cfg.archive_policy', 'cfg.module', 'cfg.profile_module', 'cfg.module_switch', 'cfg.settings', 'cfg.ui_action', 'cfg.ui_text', 'cfg.session', 'cfg.tx_log', 'cfg.job_state', 'cfg.import_batch'].every(hasT));
check('the wf schema keeps tasks and projects; no messages, announcements or records (X8, C11)', ['wf.project', 'wf.task', 'wf.task_note'].every(hasT) && ['wf.announcement', 'wf.announcement_read', 'wf.message', 'wf.conversation', 'wf.conversation_member', 'wf.record_doc', 'wf.record_version'].every(n => !hasT(n)));
check('no lead, credit group, scheme, asset, licence, exchange rate, budget, vendor item, holiday or report table', !['sales.lead', 'sales.crm_activity', 'mdm.credit_group', 'mdm.scheme', 'mdm.asset', 'mdm.licence', 'mdm.exchange_rate', 'fin.budget', 'rpt.monthly_fact', 'mdm.vendor_item', 'mdm.vendor_document', 'mdm.holiday_calendar', 'mdm.decision_right'].some(hasT) && !myT.some(t => t.schema === 'rpt'));
check('the X1 and C2 purchase tables not kept are in app.json exclude, and nothing excluded is kept', fullT.filter(t => t.schema === 'purchase' && mods.includes(t.module) && !hasT('purchase.' + t.table)).every(t => appJson.exclude.includes('purchase.' + t.table)) && appJson.exclude.every(t => !hasT(t)));

// ---- dropped columns (calls 3, 6, 7, 8)
check('lot_id is dropped from ops.ticket, ops.service_job and ops.wo_output (call 6); the service job keeps serial_text', ['ops.ticket', 'ops.service_job', 'ops.wo_output'].every(t => !colIs(t, 'lot_id')) && colIs('ops.service_job', 'serial_text'));
check('the stock engine keeps its lot_id (stock ledger, balance, delivery, credit note and adjustment lines)', ['purchase.stock_ledger', 'purchase.stock_balance', 'sales.delivery_line', 'sales.credit_note_line', 'purchase.inventory_adjustment_line'].every(t => colIs(t, 'lot_id')));
check('events and weighings keep no purchase order (call 7), trip expenses no voucher (call 8)', !colIs('ops.event_cost', 'purchase_order_id') && !colIs('ops.weighing', 'purchase_order_id') && !colIs('ops.trip_expense', 'voucher_id'));
check('customers keep their own credit limit and status, not a credit group (call 3)', !colIs('mdm.customer', 'credit_group_id') && colIs('mdm.customer', 'credit_limit') && colIs('mdm.customer', 'credit_status') && colIs('mdm.company', 'credit_grace_days') && colIs('sales.sales_order', 'credit_check'));
check('orders keep no quotation, agent or scheme; journal lines no cost centre or asset; receipts no TDS credit', !colIs('sales.sales_order', 'quotation_id') && !colIs('sales.sales_order', 'agent_party_id') && !colIs('sales.so_line', 'scheme_id') && !colIs('fin.journal_line', 'cost_centre_id') && !colIs('fin.journal_line', 'asset_id') && !colIs('fin.receipt', 'tds_credit_id') && colIs('fin.journal_line', 'employee_id') && colIs('fin.journal_line', 'project_id'));
check('the item keeps the warranty months (WAR) and its tax; no purchase rate (C4) or shelf life (EXP)', colIs('mdm.item', 'warranty_months') && colIs('mdm.item', 'hsn_sac') && colIs('mdm.item', 'tax_code_id') && !colIs('mdm.item', 'purchase_rate') && !colIs('mdm.item', 'shelf_life_days'));
check('the employee keeps its position and exit day and reason (direct exit, call 10); no bank, PAN or attendance columns', colIs('mdm.employee', 'position_id') && colIs('mdm.employee', 'exit_date') && colIs('mdm.employee', 'exit_kind') && !['bank_account_no', 'pan', 'aadhaar', 'shift_id', 'work_rule_id', 'attendance_mode', 'date_of_birth'].some(c => colIs('mdm.employee', c)));
check('project deals and timesheets keep their project (X5), client sites their work site, deployments their employee', colIs('ops.project_deal', 'project_id') && colIs('ops.timesheet', 'project_id') && colIs('ops.client_site', 'work_site_id') && colIs('ops.deployment', 'employee_id'));

// Tables and columns of a module not kept: only through keep_columns, their rights only through keep_perms
const KEEP_P = appJson.keep_perms || [], forced = appJson.keep_columns || {};
const STDC = ['id', 'company_id', 'branch_id', 'version', 'created_by', 'created_at', 'updated_by', 'updated_at', 'deleted_at', 'tx_id'];
check('the one table of a module not kept is mdm.vendor (C4, call 9)', JSON.stringify(myT.filter(t => !mods.includes(t.module)).map(t => t.schema + '.' + t.table)) === JSON.stringify(['mdm.vendor']));
check('no table of a module not kept is here but keep_columns names it', myT.filter(t => !mods.includes(t.module)).every(t => forced[t.schema + '.' + t.table]));
check('mdm.vendor keeps of its C4 columns exactly party, category, since, status, reason and payment term (call 9)', JSON.stringify(myC.filter(c => c.schema === 'mdm' && c.table === 'vendor' && c.module === 'C4').map(c => c.column).sort()) === JSON.stringify(['party_id', 'vendor_category', 'since', 'status', 'status_reason', 'payment_term_id'].sort()));
const strays = myC.filter(c => c.module && !mods.includes(c.module) && !STDC.includes(c.column) && !(forced[c.schema + '.' + c.table] || []).includes(c.column));
check('every kept column of a module that is not kept is listed in app.json keep_columns', strays.length === 0, strays.map(c => c.schema + '.' + c.table + '.' + c.column));
check('keep_columns names only columns that are kept', Object.keys(forced).every(t => forced[t].every(c => colIs(t, c))));
check('keep_columns are mdm.vendor (call 9), sales.invoice.export_under_lut (as sales), the customer\'s own credit limit (call 3) and the exit day and reason (call 10)',
  JSON.stringify(Object.keys(forced).sort()) === JSON.stringify(['mdm.vendor', 'sales.invoice', 'mdm.customer', 'mdm.company', 'sales.sales_order', 'mdm.employee'].sort()) && JSON.stringify(forced['sales.invoice']) === '["export_under_lut"]' &&
  JSON.stringify(forced['mdm.customer']) === '["credit_limit","credit_status"]' && JSON.stringify(forced['mdm.company']) === '["credit_grace_days"]' && JSON.stringify(forced['sales.sales_order']) === '["credit_check"]' && JSON.stringify(forced['mdm.employee']) === '["exit_date","exit_kind"]');
const myP = rows(mine, 'permission');
check('every right of a module not kept is in app.json keep_perms, and every keep_perms right is kept', myP.every(p => !p.module || mods.includes(p.module) || KEEP_P.includes(p.code)) && KEEP_P.every(c => myP.some(p => p.code === c)));
check('keep_perms are mdm.vendor.create/edit (call 9), mdm.customer.credit.edit and sales.sales_order.credit_release (call 3) and mdm.employee.exit (call 10)', JSON.stringify(KEEP_P.slice().sort()) === JSON.stringify(['mdm.vendor.create', 'mdm.vendor.edit', 'mdm.customer.credit.edit', 'sales.sales_order.credit_release', 'mdm.employee.exit'].sort()), KEEP_P);
const fullP = {}; rows(full, 'permission').forEach(p => { fullP[p.code] = JSON.stringify(p); });
check('every right is as in dd-3.04', myP.length > 0 && myP.every(p => fullP[p.code] === JSON.stringify(p)), myP.length);
check('every right belongs to a table kept, is one of the listed extras, or is in keep_perms', myP.every(p => { const o = p.code.split('.').slice(0, 2).join('.'); return hasT(o) || (appJson.extra_perms || []).includes(o) || KEEP_P.includes(p.code); }));
check('extra_perms are cfg.import, mdm.group and ops.mrp, and their rights cfg.import.run, mdm.group.view and ops.mrp.plan are kept (not fin.statement.view: no kept file checks it)', JSON.stringify((appJson.extra_perms || []).slice().sort()) === JSON.stringify(['cfg.import', 'mdm.group', 'ops.mrp']) && ['cfg.import.run', 'mdm.group.view', 'ops.mrp.plan'].every(c => myP.some(p => p.code === c)) && !myP.some(p => p.code === 'fin.statement.view'));
check('every right of every kept table of a kept module is here', rows(full, 'permission').filter(p => { const o = p.code.split('.').slice(0, 2).join('.'); return hasT(o) && (!p.module || mods.includes(p.module)); }).every(p => myP.some(x => x.code === p.code)));
const MUST = ['ops.bom.approve', 'ops.work_order.issue', 'ops.work_order.output', 'ops.ticket.assign', 'ops.timesheet.approve', 'ops.booking.confirm', 'ops.appointment.confirm', 'sales.pos_session.approve', 'sales.invoice.direct', 'mdm.position.approve', 'mdm.item.tax.edit', 'wf.task.view_all', 'purchase.inventory_adjustment.approve'];
check('the production, service, project, booking, counter and people rights are here', MUST.every(c => myP.some(p => p.code === c)), MUST.filter(c => !myP.some(p => p.code === c)));
const NOT_RX = /^(purchase\.(purchase|po_|goods|supplier|rfq|grn|lab|quick|stock_lot\.serial|stock_count|stock_transfer|pick|physical)|sales\.(quotation|lead|crm|commission|sales_target|contract|package)|mdm\.(credit_group|scheme|asset|cost_centre|vendor\.(view|review|activate|portal))|fin\.(voucher|payment|gst_|tds_|budget|borrowing|investment|ic_|expense)|hr\.|rpt\.)/;
check('no purchase order, voucher, payment, GST or TDS return, quotation, lead, commission, credit group, serial or HR process right', !myP.some(p => NOT_RX.test(p.code)), myP.filter(p => NOT_RX.test(p.code)).map(p => p.code));
const fullR = {}; rows(full, 'role').forEach(r => { fullR[r.code] = JSON.stringify(r); });
const myR = rows(mine, 'role');
check('every role is as in dd-3.04, and all system roles are kept (RF12)', myR.every(r => fullR[r.code] === JSON.stringify(r)) && myR.filter(r => r.kind === 'system').length === rows(full, 'role').filter(r => r.kind === 'system').length);
check('every kept role reports to nobody or to a kept role', myR.every(r => !r.reports_to || myR.some(x => x.code === r.reports_to)));
check('a job role is kept with its module (or as the line of one that is)', myR.filter(r => r.kind === 'job').every(r => mods.includes(r.module) || myR.some(x => x.reports_to === r.code)));
check('every job role of a kept module is kept', rows(full, 'role').filter(r => r.kind === 'job' && mods.includes(r.module)).every(r => myR.some(x => x.code === r.code)));
const JOBS = 'PLANT_MGR PROD_PLANNER MACHINE_OP BATCH_CHEMIST SERVICE_MGR SERVICE_ADVISOR TECHNICIAN FIELD_ENGINEER HELPDESK_EXEC PROJECT_MGR PROJECT_COORD RENTAL_EXEC FLEET_MGR DRIVER HEAD_CHEF KITCHEN_STAFF POS_CASHIER FRONT_DESK DOCTOR NURSE ACADEMIC_COORD TEACHER EVENT_MGR SITE_ENGINEER FARM_SUP COLLECTION_SUP DEPLOYMENT_MGR BILLING_EXEC DISPATCH_EXEC'.split(' ');
check('the job roles of the kept modules are kept (' + JOBS.length + ')', JOBS.every(c => myR.some(r => r.code === c && r.kind === 'job')), JOBS.filter(c => !myR.some(r => r.code === c)));
check('MAINT_ENG (X2) and AR_EXEC (X10) are left out with their modules: the cutter keeps a job role with its module, and no kept role reports to them', ['MAINT_ENG', 'AR_EXEC'].every(c => !myR.some(r => r.code === c)) && rows(full, 'role').filter(r => ['MAINT_ENG', 'AR_EXEC'].includes(r.code)).every(r => !mods.includes(r.module)));
const fullRP = {}; rows(full, 'role_permission').forEach(r => { fullRP[r.permission] = r; });
const myRP = rows(mine, 'role_permission');
check('app.json has no grant (call 11)', !('grant' in appJson));
const differs = [];
myRP.forEach(r => Object.keys(r).forEach(k => { if (k !== 'permission' && String(r[k]) !== String(fullRP[r.permission][k])) differs.push(r.permission + '>' + k); }));
check('role rights: one row for each right kept, every cell as in dd-3.04, columns only for roles kept',
  myRP.length === myP.length && differs.length === 0 && Object.keys(myRP[0]).filter(k => k !== 'permission').every(k => myR.some(r => r.code === k)) && myR.every(r => Object.keys(myRP[0]).includes(r.code)), differs.slice(0, 20));
// call 11: in dd-3.04 the steps an operations-only company needs are held by system roles
const holds = (perm, role) => { const r = myRP.find(x => x.permission === perm); return !!r && r[role] === 'Y'; };
const HOLD = [['sales.sales_order.create', 'SALES_MGR'], ['mdm.customer.create', 'SALES_MGR'], ['sales.invoice.create', 'SALES_MGR'], ['ops.work_order.create', 'PROD_SUP'], ['ops.work_order.create', 'GM'], ['ops.bom.approve', 'OWNER'], ['ops.bom.approve', 'GM'],
  ['fin.receipt.create', 'ACC_MGR'], ['fin.receipt.create', 'ACCOUNTANT'], ['fin.receipt.create', 'CASHIER'], ['mdm.item.create', 'STORE_MGR'], ['sales.delivery.create', 'STORE_MGR'], ['mdm.employee.create', 'HR_MGR'], ['mdm.customer.credit.edit', 'ACC_MGR']];
check('system roles hold the kept flows (call 11)', HOLD.every(([p, r]) => holds(p, r)), HOLD.filter(([p, r]) => !holds(p, r)).map(x => x.join(' ')));

// ---- captions
const fullUT = {}; rows(full, 'ui_text').forEach(t => { fullUT[t.key] = JSON.stringify(t); });
const myUT = rows(mine, 'ui_text');
const appCaps = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/captions.json'), 'utf8'));
const capOf = {}; appCaps.forEach(c => { capOf[c.key] = JSON.stringify({ key: c.key, en: c.en, hi: c.hi, ml: c.ml }); });
check('every caption is as in dd-3.04 (English, Hindi, Malayalam), but the app\'s own', myUT.length > 0 && myUT.every(t => fullUT[t.key] === JSON.stringify(t) || capOf[t.key] === JSON.stringify(t)), myUT.filter(t => fullUT[t.key] !== JSON.stringify(t) && capOf[t.key] !== JSON.stringify(t)).map(t => t.key));
check('the app\'s own captions are all of the group app., none in dd-3.04, each once, in three languages, and all in the dictionary',
  appCaps.every(c => /^app\.\w/.test(c.key) && !fullUT[c.key] && c.en && c.hi && c.ml) && new Set(appCaps.map(c => c.key)).size === appCaps.length && appCaps.every(c => myUT.some(t => capOf[t.key] === JSON.stringify(t) && t.key === c.key)));
check('a caption not in dd-3.04 is always of the group app.', myUT.every(t => fullUT[t.key] || /^app\./.test(t.key)));
const fullUA = new Set(rows(full, 'ui_action').map(t => JSON.stringify(t)));
check('every action caption is as in dd-3.04', rows(mine, 'ui_action').every(t => fullUA.has(JSON.stringify(t))));
const OPS_GROUPS = ['pr', 'bat', 'tk', 'bg', 'apt', 'crp', 'ctr', 'enr', 'evt', 'flt', 'kot', 'pat', 'res', 'rnt', 'wst', 'ps', 'so', 'bill', 'bl', 'dv', 'it', 'hsn', 'kd', 'cp', 'dx', 'pv', 'pdf', 'pk', 'sk', 'oc', 'lk', 'hm', 'acc', 'pst', 'rc'];
check('the caption groups of the kept screens are here, whole', OPS_GROUPS.every(g => rows(full, 'ui_text').filter(t => t.key.split('.')[0] === g).every(t => myUT.some(x => x.key === t.key))));
check('no caption group of a kept screen is in text_drop', OPS_GROUPS.every(g => !appJson.text_drop.includes(g)));
const GONE = ['att', 'aw', 'ecl', 'fb', 'jd', 'lv', 'pay', 'rec', 'rv', 'st', 'sv', 'tn', 'tr', 'rel', 'ex', 'cg', 'cm', 'crm', 'dms', 'ecm', 'frn', 'loy', 'prp', 'qt', 'tg', 'gst', 'fa', 'fs', 'bud', 'bor', 'inv', 'brc', 'chq', 'cons', 'mis', 'po', 'qb', 'rfq', 'ic', 'icn', 'an', 'tl', 'rd', 'sr', 'pc', 'sd', 'vp', 'vi', 'ev', 'ds', 'mkp', 'lend', 'fund', 'cs'];
const TK = appJson.text_keep || [];
check('the caption groups of HR, finance, purchase, Sales\' own modules, messages, records and serials are dropped, but text_keep', GONE.every(g => appJson.text_drop.includes(g) && !myUT.some(t => t.key.split('.')[0] === g && !TK.includes(t.key))), GONE.filter(g => !appJson.text_drop.includes(g)));
check('every text_keep caption is here, and is of a dropped group', TK.every(k => myUT.some(t => t.key === k) && appJson.text_drop.includes(k.split('.')[0])));

// ---- left out
const myTk = myT.map(r => key(r, 'schema', 'table'));
const all = [...myTk.map(x => x.replace('|', '.')), ...left];
check('DT_LEFT_OUT and the kept tables give every table of dd-3.04, none twice', all.length === fullTk.size && new Set(all).size === all.length && all.every(t => fullTk.has(t.replace('.', '|'))), [all.length, fullTk.size]);
check('no table is both kept and left out', left.every(t => !myTk.includes(t.replace('.', '|'))));
check('DT_LEFT_OUT lists quotations, leads, purchase orders and requests, vouchers, payments, cost centres, counts, credit groups, the WMS tables, hr and messages, not the kept tables',
  ['sales.quotation', 'sales.lead', 'sales.sales_target', 'purchase.purchase_order', 'purchase.purchase_request', 'fin.voucher', 'fin.payment', 'mdm.cost_centre', 'purchase.physical_count', 'mdm.credit_group', 'ops.warehouse_move', 'hr.position_history', 'hr.attendance', 'mdm.holiday_calendar', 'wf.message'].every(t => left.includes(t)) && !left.includes('ops.work_order') && !left.includes('sales.invoice') && !left.includes('purchase.stock_lot'));

// ---- EXTRACT.md
const mdText = fs.readFileSync(path.join(app, 'EXTRACT.md'), 'utf8'), md = mdText.split(/\r?\n/);
const dropped = md.filter(l => /^\| [a-z]+\.[a-z0-9_]+ \| [a-z0-9_]+( \*)? \| /.test(l)).map(l => l.split('|').map(s => s.trim()).slice(1, 3)).map(([t, c]) => [t, c.replace(' *', '')]).filter(([t]) => fullTk.has(t.replace('.', '|')));
check('EXTRACT.md lists dropped columns', dropped.length > 20, dropped.length);
check('every column of the "dropped" list is absent, and exists in dd-3.04', dropped.every(([t, c]) => { const [s, n] = t.split('.'); return !myC.some(x => x.schema === s && x.table === n && x.column === c) && fullC[key({ schema: s, table: n, column: c }, 'schema', 'table', 'column')]; }));
const ex = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/extract.json'), 'utf8'));
check('every column in a table\'s "drop" list of extract.json is in EXTRACT.md, and the other way round', ex.tables.every(t => t.drop.every(d => dropped.some(([tt, cc]) => tt === t.table && cc === d.column))) && dropped.every(([t, c]) => ex.tables.some(x => x.table === t && x.drop.some(d => d.column === c))));
check('extract.json keeps exactly the dictionary\'s columns', ex.tables.length === myT.length && ex.tables.every(t => JSON.stringify(t.keep.slice().sort()) === JSON.stringify(myC.filter(c => c.schema + '.' + c.table === t.table).map(c => c.column).sort())));
const DROPS = [['ops.ticket', 'lot_id'], ['ops.service_job', 'lot_id'], ['ops.wo_output', 'lot_id'], ['ops.event_cost', 'purchase_order_id'], ['ops.weighing', 'purchase_order_id'], ['ops.trip_expense', 'voucher_id'], ['mdm.customer', 'credit_group_id']];
check('EXTRACT.md lists the dropped columns of calls 3, 6, 7 and 8', DROPS.every(([t, c]) => dropped.some(([tt, cc]) => tt === t && cc === c)));
check('app.json drop_columns are exactly the lot_id of call 6', JSON.stringify(Object.keys(appJson.drop_columns || {}).sort()) === JSON.stringify(['ops.service_job', 'ops.ticket', 'ops.wo_output']) && Object.values(appJson.drop_columns).every(o => JSON.stringify(Object.keys(o)) === '["lot_id"]'));
check('EXTRACT.md counts are the dictionary\'s', md.some(l => l.includes('**In the extract:** ' + myT.length + ' tables and ' + myC.length + ' columns. **Columns dropped from kept tables:** ' + ex.tables.reduce((s, t) => s + t.drop.length, 0) + '.')) && md.some(l => l.includes('**Tables left out:** ' + left.length)));
check('EXTRACT.md\'s table list gives each table\'s kept column count', ex.tables.every(t => md.some(l => l.startsWith('| ' + t.table + ' | ') && l.endsWith(' | ' + t.keep.length + ' |'))));
check('EXTRACT.md says why each table of a module not kept, each keep_columns, keep_perms and extra_perms entry and drop_columns are here', ['mdm.vendor', 'keep_perms', 'keep_columns', 'extra_perms', 'drop_columns', 'mdm.customer.credit.edit', 'sales.sales_order.credit_release', 'mdm.employee.exit', 'exit_kind', 'credit_grace_days', 'ops.mrp.plan', 'MAINT_ENG', 'AR_EXEC'].every(s => mdText.indexOf(s) >= 0));

// ---- the cutter is the one tools/apps has, and the other apps' cuts do not move
check('tools/dictionary/subset.py is byte-identical to tools/apps/subset.py, and so are those of pstores, sales, finance and hr', ['ops', 'pstores', 'sales', 'finance', 'hr'].every(a => fs.readFileSync(path.join(repo, 'apps', a, 'tools/dictionary/subset.py')).equals(fs.readFileSync(path.join(repo, 'tools/apps/subset.py')))));
const cp = require('child_process'), os = require('os');
const py = process.env.PYTHON || 'python';
const env = Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' });
const unpack = f => { const c = vm.createContext({ Utilities }); vm.runInContext(fs.readFileSync(f, 'utf8'), c); return JSON.stringify(vm.runInContext('dtDictionary_()', c)) + JSON.stringify(vm.runInContext('DT_LEFT_OUT', c)); };
for (const other of ['pstores', 'sales', 'finance', 'hr']) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), other + '-cut-'));
  const dir = path.join(tmp, 'tools', 'dictionary');
  fs.mkdirSync(path.join(dir, 'source'), { recursive: true }); fs.mkdirSync(path.join(tmp, 'src')); fs.mkdirSync(path.join(tmp, 'tests', 'sim'), { recursive: true });
  const ps = path.join(repo, 'apps', other, 'tools', 'dictionary');
  fs.readdirSync(path.join(ps, 'source')).forEach(f => fs.copyFileSync(path.join(ps, 'source', f), path.join(dir, 'source', f)));
  fs.copyFileSync(path.join(repo, 'tools/apps/subset.py'), path.join(dir, 'subset.py'));
  const ver = vm.runInContext('DT_DICTIONARY_VERSION', (() => { const c = vm.createContext({ Utilities }); vm.runInContext(fs.readFileSync(path.join(repo, 'apps', other, 'src/Dictionary.gs'), 'utf8'), c); return c; })());
  const r = cp.spawnSync(py, ['subset.py', ver], { cwd: dir, encoding: 'utf8', env });
  const same = r.status === 0 && unpack(path.join(tmp, 'src/Dictionary.gs')) === unpack(path.join(repo, 'apps/' + other + '/src/Dictionary.gs')) &&
    fs.readFileSync(path.join(tmp, 'tests/sim/dictionary.json')).equals(fs.readFileSync(path.join(repo, 'apps/' + other + '/tests/sim/dictionary.json')));
  check('rerunning ' + other + '\'s cutter (tools/apps/subset.py, version ' + ver + ') gives the Dictionary.gs and dictionary.json it has', same, r.stderr || r.error);
  fs.rmSync(tmp, { recursive: true, force: true });
}
// and this app's own: draw_extract.py, drop_columns.py and subset.py again give the files committed
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-cut-'));
  const dir = path.join(tmp, 'tools', 'dictionary');
  fs.mkdirSync(path.join(dir, 'source'), { recursive: true }); fs.mkdirSync(path.join(tmp, 'src')); fs.mkdirSync(path.join(tmp, 'tests', 'sim'), { recursive: true });
  const ps = path.join(app, 'tools', 'dictionary');
  ['app.json', 'tables.txt', 'captions.json', 'dd-3.04.json'].forEach(f => fs.copyFileSync(path.join(ps, 'source', f), path.join(dir, 'source', f)));
  ['subset.py', 'drop_columns.py'].forEach(f => fs.copyFileSync(path.join(ps, f), path.join(dir, f)));
  const a = cp.spawnSync(py, [path.join(repo, 'tools/apps/draw_extract.py')], { cwd: dir, encoding: 'utf8', env });
  const b = cp.spawnSync(py, ['drop_columns.py'], { cwd: dir, encoding: 'utf8', env });
  const c = cp.spawnSync(py, ['subset.py', 'ops-1.0'], { cwd: dir, encoding: 'utf8', env });
  const same = a.status === 0 && b.status === 0 && c.status === 0 &&
    fs.readFileSync(path.join(dir, 'source/extract.json')).equals(fs.readFileSync(path.join(ps, 'source/extract.json'))) &&
    fs.readFileSync(path.join(tmp, 'EXTRACT.md')).equals(fs.readFileSync(path.join(app, 'EXTRACT.md'))) &&
    unpack(path.join(tmp, 'src/Dictionary.gs')) === unpack(path.join(app, 'src/Dictionary.gs')) &&
    fs.readFileSync(path.join(tmp, 'tests/sim/dictionary.json')).equals(fs.readFileSync(path.join(app, 'tests/sim/dictionary.json')));
  check('drawing this app again (draw_extract.py, drop_columns.py, subset.py ops-1.0) gives the extract.json, EXTRACT.md, Dictionary.gs and dictionary.json committed', same, [a.stderr, b.stderr, c.stderr].join(' '));
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('tables ' + myT.length + ', columns ' + myC.length + ', rights ' + myP.length + ', roles ' + myR.length + ', captions ' + myUT.length + ', left out ' + left.length);
console.log(bad ? bad + ' FAILED' : 'all passed');
process.exit(bad ? 1 : 0);
