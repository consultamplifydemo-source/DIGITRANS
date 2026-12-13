// HR app: the dictionary is a strict subset of the full DigiTrans dictionary (the full dictionary (source/dd-<ver>.json)), every name,
// type, reference, choice, right, role and caption unchanged. Plain checks: prints ok / FAIL, exits 1 on failure.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), vm = require('vm');
const app = path.join(__dirname, '..', '..');
let bad = 0;
const check = (name, ok, extra) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 300))); if (!ok) bad++; };

const full = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source', fs.readdirSync(path.join(app, 'tools/dictionary/source')).filter(n => /^dd-.*\.json$/.test(n)).sort().pop()), 'utf8'));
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
check('version is the one Util.gs names (hr-1.2)', dd.version === 'hr-1.2' && vm.runInContext('DT_DICTIONARY_VERSION', ctx) === 'hr-1.2' && /DD_VERSION: 'hr-1.2'/.test(fs.readFileSync(path.join(app, 'src/Util.gs'), 'utf8')));
check('tests/sim/dictionary.json is the same as the one in Dictionary.gs', JSON.stringify(onDisk) === JSON.stringify(mine));

const rows = (tabs, k) => { const [h, ...r] = tabs[k]; return r.map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
const key = (r, ...f) => f.map(x => r[x]).join('|');
const appJson = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/app.json'), 'utf8'));

// ---- tables and columns
const fullT = rows(full, 'dd_table'), myT = rows(mine, 'dd_table');
const fullTk = new Set(fullT.map(r => key(r, 'schema', 'table')));
check('every kept table is a table of the full dictionary (source/dd-<ver>.json)', myT.length > 0 && myT.every(r => fullTk.has(key(r, 'schema', 'table'))), myT.length);
const fullTrow = {}; fullT.forEach(r => { fullTrow[key(r, 'schema', 'table')] = r; });
check('each table row is as in the full dictionary (source/dd-<ver>.json) (owner, module, numbering, split, cache), but the column count', myT.every(r => { const f = fullTrow[key(r, 'schema', 'table')]; return Object.keys(f).every(k => k === 'columns' || String(f[k]) === String(r[k])); }));
const fullC = {}; rows(full, 'dd_column').forEach(r => { fullC[key(r, 'schema', 'table', 'column')] = r; });
const myC = rows(mine, 'dd_column');
check('every column is a column of the full dictionary (source/dd-<ver>.json) with the same type, ref, required flag and choices',
  myC.length > 0 && myC.every(c => { const f = fullC[key(c, 'schema', 'table', 'column')]; return f && f.type === c.type && f.ref === c.ref && f.required === c.required && f.choices === c.choices; }), myC.length);
check('the whole column row is as in the full dictionary (source/dd-<ver>.json)', myC.every(c => JSON.stringify(c) === JSON.stringify(fullC[key(c, 'schema', 'table', 'column')])));
check('the column count of each table matches its columns', myT.every(t => t.columns === myC.filter(c => c.schema === t.schema && c.table === t.table).length));
check('the standard columns are on every table', myT.every(t => ['id', 'version', 'created_by', 'created_at', 'updated_by', 'updated_at', 'deleted_at', 'tx_id'].every(s => myC.some(c => c.schema === t.schema && c.table === t.table && c.column === s))));
check('no column points to a table that is not here', myC.every(c => { const p = String(c.ref || '').split('.'); return !c.ref || c.ref.charAt(0) === '@' || p.length !== 2 || !fullTk.has(c.ref) || myT.some(t => t.schema === p[0] && t.table === p[1]); }));
const hasT = n => myT.some(t => t.schema + '.' + t.table === n);
const HRM = ['C7', 'C8', 'PRF', 'TRN', 'WFP', 'FBK'];
check('every table of C7, C8, PRF, TRN, WFP and FBK is here', fullT.filter(t => HRM.includes(t.module)).every(t => hasT(t.schema + '.' + t.table)));
check('the hr schema is here whole (hr.document through keep_columns, call 7)', fullT.filter(t => t.schema === 'hr').every(t => hasT('hr.' + t.table)));
check('the CORE people and platform tables are here',
  ['mdm.employee', 'mdm.designation', 'mdm.position', 'mdm.work_site', 'mdm.department', 'mdm.branch', 'mdm.company', 'mdm.company_profile', 'mdm.group_entity', 'mdm.user', 'mdm.role', 'mdm.permission', 'mdm.role_permission', 'mdm.user_role', 'mdm.user_module', 'mdm.user_permission', 'mdm.number_series', 'mdm.country', 'mdm.gst_state', 'mdm.reason_code', 'mdm.authority_rule', 'mdm.transaction_type',
    'wf.approval_request', 'wf.approval_step', 'wf.delegation', 'wf.notification', 'wf.audit_log', 'wf.audit_heartbeat', 'wf.alert_rule',
    'cfg.files', 'cfg.archive_policy', 'cfg.module', 'cfg.profile_module', 'cfg.module_switch', 'cfg.settings', 'cfg.ui_action', 'cfg.ui_text', 'cfg.session', 'cfg.tx_log', 'cfg.job_state', 'cfg.import_batch'].every(hasT));
// call 1: the books underneath are only what the kept code posts to; calls 2 and 4: claims and provisions
const FIN_IN = ['fin.journal_entry', 'fin.journal_line', 'fin.period_lock', 'fin.expense_claim', 'fin.expense_claim_line', 'fin.provision_run'];
check('the fin schema is exactly journals, period locks, expense claims and staff provisions', JSON.stringify(myT.filter(t => t.schema === 'fin').map(t => 'fin.' + t.table).sort()) === JSON.stringify(FIN_IN.slice().sort()), myT.filter(t => t.schema === 'fin').map(t => t.table));
check('ledger groups, ledgers, fiscal years and bank accounts are here; tax codes, HSN codes and cost centres are not',
  ['mdm.ledger_group', 'mdm.ledger', 'mdm.fiscal_year', 'mdm.bank_account'].every(hasT) && !['mdm.tax_code', 'mdm.hsn_sac', 'mdm.cost_centre'].some(hasT));
check('the C1, C2 and C5 tables not kept are all in app.json exclude', fullT.filter(t => ['C1', 'C2', 'C5'].includes(t.module) && !hasT(t.schema + '.' + t.table)).every(t => (appJson.exclude || []).includes(t.schema + '.' + t.table)) && (appJson.exclude || []).every(t => !hasT(t)));
check('no party, item, stock, sales, purchase, operations, reporting, task, message or record table (call 9)',
  !myT.some(t => ['purchase', 'sales', 'ops', 'rpt'].includes(t.schema)) && !myT.some(t => /^(party|item|uom|location|customer|vendor|payment_term|price_list|asset|licence|business_category|exchange_rate|credit_group|decision_right)/.test(t.table) && t.schema === 'mdm') &&
  ['wf.announcement', 'wf.message', 'wf.conversation', 'wf.task', 'wf.project', 'wf.record_doc', 'wf.record_version', 'wf.check_record', 'wf.outgoing_document'].every(n => !hasT(n)));
const colIs = (t, c) => myC.some(x => x.schema + '.' + x.table === t && x.column === c);
check('employees, journal lines, bank accounts and group entities keep no party; positions and journal lines no cost centre; awards no voucher (call 5)',
  !colIs('mdm.employee', 'party_id') && !colIs('fin.journal_line', 'party_id') && !colIs('mdm.bank_account', 'bank_party_id') && !colIs('mdm.group_entity', 'party_id') &&
  !colIs('mdm.position', 'cost_centre_id') && !colIs('fin.journal_line', 'cost_centre_id') && !colIs('fin.journal_line', 'asset_id') && !colIs('hr.award', 'voucher_id') && colIs('fin.journal_line', 'employee_id'));
check('hr.document keeps every column it has in the full dictionary (source/dd-<ver>.json)', rows(full, 'dd_column').filter(c => c.schema === 'hr' && c.table === 'document').every(c => colIs('hr.document', c.column)));

// ---- modules
const mods = rows(mine, 'module').map(m => m.code).sort();
const want = 'CORE C1 C2 C5 C7 C8 C12 PRF TRN WFP FBK'.split(' ').sort();
check('the modules are exactly CORE, C1, C2, C5, C7, C8, C12, PRF, TRN, WFP, FBK', JSON.stringify(mods) === JSON.stringify(want), mods);
const fullM = {}; rows(full, 'module').forEach(m => { fullM[m.code] = JSON.stringify(m); });
check('each module row is as in the full dictionary (source/dd-<ver>.json)', rows(mine, 'module').every(m => fullM[m.code] === JSON.stringify(m)));
check('every module depends only on modules that are here, and app.json has no depends_ok', rows(mine, 'module').every(m => String(m.depends_on || '').split(',').filter(Boolean).every(d => mods.includes(d))) && !appJson.depends_ok);
const fullPM = {}; rows(full, 'profile_module').forEach(r => { fullPM[r.profile_code] = r; });
const myPM = rows(mine, 'profile_module');
check('profile_module: every row as in the full dictionary (source/dd-<ver>.json), with default_modules only of the kept modules',
  myPM.length === Object.keys(fullPM).length && myPM.every(r => { const f = fullPM[r.profile_code]; return f && Object.keys(f).every(k => k === 'default_modules' ? r[k] === f[k].split(',').filter(m => mods.includes(m)).join(',') : String(f[k]) === String(r[k])); }), myPM.length);

// Tables of a module that is not kept (C11): only through keep_columns, their rights only through keep_perms
const KEEP_P = appJson.keep_perms || [], forced = appJson.keep_columns || {};
check('the one table of a module not kept is hr.document (C11)', JSON.stringify(myT.filter(t => !mods.includes(t.module)).map(t => t.schema + '.' + t.table)) === JSON.stringify(['hr.document']));
check('no table of a module not kept is here but keep_columns names it', myT.filter(t => !mods.includes(t.module)).every(t => forced[t.schema + '.' + t.table]));
const STDC = ['id', 'company_id', 'branch_id', 'version', 'created_by', 'created_at', 'updated_by', 'updated_at', 'deleted_at', 'tx_id'];
const strays = myC.filter(c => c.module && !mods.includes(c.module) && !STDC.includes(c.column) && !(forced[c.schema + '.' + c.table] || []).includes(c.column));
check('every kept column of a module that is not kept is listed in app.json keep_columns', strays.length === 0, strays.map(c => c.schema + '.' + c.table + '.' + c.column));
check('keep_columns names only columns that are kept', Object.keys(forced).every(t => forced[t].every(c => colIs(t, c))));
const myP = rows(mine, 'permission');
check('every right of a module not kept is in app.json keep_perms, and every keep_perms right is kept', myP.every(p => !p.module || mods.includes(p.module) || KEEP_P.includes(p.code)) && KEEP_P.every(c => myP.some(p => p.code === c)));
check('keep_perms are exactly hr.document.view/create/edit (call 7) and fin.stock_nrv.view/create/post (call 4)', JSON.stringify(KEEP_P.slice().sort()) === JSON.stringify(['hr.document.view', 'hr.document.create', 'hr.document.edit', 'fin.stock_nrv.view', 'fin.stock_nrv.create', 'fin.stock_nrv.post'].sort()), KEEP_P);
const fullP = {}; rows(full, 'permission').forEach(p => { fullP[p.code] = JSON.stringify(p); });
check('every right is as in the full dictionary (source/dd-<ver>.json)', myP.length > 0 && myP.every(p => fullP[p.code] === JSON.stringify(p)), myP.length);
check('every right belongs to a table kept, is one of the listed extras, or is in keep_perms', myP.every(p => { const o = p.code.split('.').slice(0, 2).join('.'); return hasT(o) || (appJson.extra_perms || []).includes(o) || KEEP_P.includes(p.code); }), myP.filter(p => { const o = p.code.split('.').slice(0, 2).join('.'); return !(hasT(o) || (appJson.extra_perms || []).includes(o) || KEEP_P.includes(p.code)); }).map(p => p.code));
check('cfg.import.run, hr.statutory.export and mdm.group.view are kept (rights with no table, through extra_perms)', ['cfg.import.run', 'hr.statutory.export', 'mdm.group.view'].every(c => myP.some(p => p.code === c)));
check('every right of every kept table of a kept module is here', rows(full, 'permission').filter(p => { const o = p.code.split('.').slice(0, 2).join('.'); return hasT(o) && (!p.module || mods.includes(p.module)); }).every(p => myP.some(x => x.code === p.code)));
check('the payroll, claims, provisions, statutory and people rights are here', ['hr.payroll_run.approve', 'hr.payroll_run.authorise', 'hr.payroll_run.post', 'fin.expense_claim.approve', 'fin.expense_claim.pay', 'fin.provision_run.view', 'fin.stock_nrv.post', 'hr.statutory_filing.create', 'mdm.employee.view_sensitive', 'mdm.employee.bank_verify', 'hr.tax_declaration.verify', 'hr.document.view'].every(c => myP.some(p => p.code === c)));
check('no purchase, sales, stock, party, item, voucher, receipt, GST or TDS right', !myP.some(p => /^(purchase\.|sales\.|ops\.|rpt\.|mdm\.(party|item|customer|vendor|location|asset|price_list|tax_code|hsn_sac|cost_centre)\.|fin\.(voucher|receipt|payment|gst_|tds_|open_item|allocation|budget|borrowing|investment|ic_))/.test(p.code)), myP.filter(p => /^(purchase\.|sales\.|ops\.|mdm\.(party|item)\.)/.test(p.code)).map(p => p.code));
const fullR = {}; rows(full, 'role').forEach(r => { fullR[r.code] = JSON.stringify(r); });
const myR = rows(mine, 'role');
check('every role is as in the full dictionary (source/dd-<ver>.json), and all system roles are kept', myR.every(r => fullR[r.code] === JSON.stringify(r)) && myR.filter(r => r.kind === 'system').length === rows(full, 'role').filter(r => r.kind === 'system').length);
check('every kept role reports to nobody or to a kept role', myR.every(r => !r.reports_to || myR.some(x => x.code === r.reports_to)), myR.filter(r => r.reports_to && !myR.some(x => x.code === r.reports_to)).map(r => r.code));
check('a job role is kept with its module (or as the line of one that is)', myR.filter(r => r.kind === 'job').every(r => mods.includes(r.module) || myR.some(x => x.reports_to === r.code)));
check('the HR job roles PAYROLL_EXEC, RECRUITER, TIME_OFFICE, TRAINING_COORD are kept', ['PAYROLL_EXEC', 'RECRUITER', 'TIME_OFFICE', 'TRAINING_COORD'].every(c => myR.some(r => r.code === c && r.kind === 'job')));
check('the books job roles FIN_CONTROLLER, TAX_EXEC, TREASURY_EXEC are kept (call 1), off by default as in the full dictionary (source/dd-<ver>.json)', ['FIN_CONTROLLER', 'TAX_EXEC', 'TREASURY_EXEC'].every(c => myR.some(r => r.code === c)));
check('every job role of a kept module is kept', rows(full, 'role').filter(r => r.kind === 'job' && mods.includes(r.module)).every(r => myR.some(x => x.code === r.code)));
const fullRP = {}; rows(full, 'role_permission').forEach(r => { fullRP[r.permission] = r; });
const myRP = rows(mine, 'role_permission');
check('app.json has no grant (call 3)', !('grant' in appJson));
const differs = [];
myRP.forEach(r => Object.keys(r).forEach(k => { if (k !== 'permission' && String(r[k]) !== String(fullRP[r.permission][k])) differs.push(r.permission + '>' + k); }));
check('role rights: one row for each right kept, every cell as in the full dictionary (source/dd-<ver>.json), columns only for roles kept',
  myRP.length === myP.length && differs.length === 0 && Object.keys(myRP[0]).filter(k => k !== 'permission').every(k => myR.some(r => r.code === k)) && myR.every(r => Object.keys(myRP[0]).includes(r.code)), differs.slice(0, 20));

// ---- captions
const fullUT = {}; rows(full, 'ui_text').forEach(t => { fullUT[t.key] = JSON.stringify(t); });
const myUT = rows(mine, 'ui_text');
const appCaps = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/captions.json'), 'utf8'));
const capOf = {}; appCaps.forEach(c => { capOf[c.key] = JSON.stringify({ key: c.key, en: c.en, hi: c.hi, ml: c.ml }); });
check('every caption is as in the full dictionary (source/dd-<ver>.json) (English, Hindi, Malayalam), but the app\'s own', myUT.length > 0 && myUT.every(t => fullUT[t.key] === JSON.stringify(t) || capOf[t.key] === JSON.stringify(t)), myUT.filter(t => fullUT[t.key] !== JSON.stringify(t) && capOf[t.key] !== JSON.stringify(t)).map(t => t.key));
check('the app\'s own captions are all of the group app., none in the full dictionary (source/dd-<ver>.json), each once, in three languages, and all in the dictionary',
  appCaps.every(c => /^app\.\w/.test(c.key) && !fullUT[c.key] && c.en && c.hi && c.ml) && new Set(appCaps.map(c => c.key)).size === appCaps.length && appCaps.every(c => myUT.some(t => capOf[t.key] === JSON.stringify(t) && t.key === c.key)));
check('a caption not in the full dictionary (source/dd-<ver>.json) is always of the group app.', myUT.every(t => fullUT[t.key] || /^app\./.test(t.key)));
const fullUA = new Set(rows(full, 'ui_action').map(t => JSON.stringify(t)));
check('every action caption is as in the full dictionary (source/dd-<ver>.json)', rows(mine, 'ui_action').every(t => fullUA.has(JSON.stringify(t))));
const HR_GROUPS = ['att', 'aw', 'ecl', 'fb', 'jd', 'lk', 'lv', 'oc', 'pay', 'rec', 'rv', 'st', 'sv', 'tn', 'tr', 'ex', 'hm', 'wp', 'rel', 'tt'];
check('the caption groups of HR are here, whole', HR_GROUPS.every(g => rows(full, 'ui_text').filter(t => t.key.split('.')[0] === g).every(t => myUT.some(x => x.key === t.key))));
check('no HR caption group is in text_drop', HR_GROUPS.every(g => !appJson.text_drop.includes(g)));
const GONE = ['gst', 'fa', 'fs', 'bud', 'bor', 'inv', 'tdr', 'brc', 'chq', 'cons', 'mis', 'po', 'so', 'crm', 'qt', 'qb', 'ps', 'rfq', 'ic', 'pv', 'dx', 'pdf', 'an', 'tl', 'tk'];
const TK = appJson.text_keep || [];
check('the caption groups of finance, purchase, sales, parties, documents, messages and tasks are not here, but text_keep', GONE.every(g => !myUT.some(t => t.key.split('.')[0] === g && !TK.includes(t.key))));
check('every text_keep caption is here, and is of a dropped group', TK.every(k => myUT.some(t => t.key === k) && appJson.text_drop.includes(k.split('.')[0])));
check('the provisions and bank-account captions a kept screen names are kept', ['pe.provisions', 'pe.gratuity', 'pe.leave', 'pe.grat_owed', 'acc.banks', 'acc.add_bank', 'fa.post'].every(k => myUT.some(t => t.key === k)));
check('captions no kept screen names are not kept: vi.move_up (the bank file layout is not here), acc.on_bills (no Printed on bills box)', ['vi.move_up', 'acc.on_bills'].every(k => !myUT.some(t => t.key === k) && !TK.includes(k)));

// ---- left out
const myTk = myT.map(r => key(r, 'schema', 'table'));
const all = [...myTk.map(x => x.replace('|', '.')), ...left];
check('DT_LEFT_OUT and the kept tables give every table of the full dictionary (source/dd-<ver>.json), none twice', all.length === fullTk.size && new Set(all).size === all.length && all.every(t => fullTk.has(t.replace('.', '|'))), [all.length, fullTk.size]);
check('no table is both kept and left out', left.every(t => !myTk.includes(t.replace('.', '|'))));
check('DT_LEFT_OUT lists parties, items, vouchers, receipts, payments, tax lines, cost centres, stock and announcements, not the kept tables', ['mdm.party', 'mdm.item', 'fin.voucher', 'fin.receipt', 'fin.payment', 'fin.journal_tax_line', 'fin.open_item', 'mdm.cost_centre', 'fin.stock_nrv', 'purchase.stock_ledger', 'wf.announcement', 'mdm.asset'].every(t => left.includes(t)) && !left.includes('hr.payslip') && !left.includes('fin.expense_claim'));

// ---- EXTRACT.md
const mdText = fs.readFileSync(path.join(app, 'EXTRACT.md'), 'utf8'), md = mdText.split('\n');
const dropped = md.filter(l => /^\| [a-z]+\.[a-z0-9_]+ \| [a-z0-9_]+( \*)? \| /.test(l)).map(l => l.split('|').map(s => s.trim()).slice(1, 3)).map(([t, c]) => [t, c.replace(' *', '')]).filter(([t]) => fullTk.has(t.replace('.', '|')));
check('EXTRACT.md lists dropped columns', dropped.length > 20, dropped.length);
check('every column of the "dropped" list is absent, and exists in the full dictionary (source/dd-<ver>.json)', dropped.every(([t, c]) => { const [s, n] = t.split('.'); return !myC.some(x => x.schema === s && x.table === n && x.column === c) && fullC[key({ schema: s, table: n, column: c }, 'schema', 'table', 'column')]; }));
const ex = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/extract.json'), 'utf8'));
check('every column in a table\'s "drop" list of extract.json is in EXTRACT.md', ex.tables.every(t => t.drop.every(d => dropped.some(([tt, cc]) => tt === t.table && cc === d.column))));
check('EXTRACT.md counts are the dictionary\'s', md.some(l => l.includes('**In the extract:** ' + myT.length + ' tables and ' + myC.length + ' columns')) && md.some(l => l.includes('**Tables left out:** ' + left.length)));
check('EXTRACT.md names the app captions', mdText.indexOf('app captions, key group `app.`') >= 0);
check('EXTRACT.md says why each table of a module not kept and each keep_perms right is here', ['hr.document', 'fin.stock_nrv.view/create/post', 'keep_perms', 'keep_columns', 'extra_perms'].every(s => mdText.indexOf(s) >= 0));

// ---- the cutter is the one tools/apps has, and the other apps' cuts do not move
const repo = path.join(app, '..', '..');
check('tools/dictionary/subset.py is byte-identical to tools/apps/subset.py, and so are those of pstores, sales and finance', ['pstores', 'sales', 'finance', 'hr'].every(a => fs.readFileSync(path.join(repo, 'apps', a, 'tools/dictionary/subset.py')).equals(fs.readFileSync(path.join(repo, 'tools/apps/subset.py')))));
for (const other of ['pstores', 'sales', 'finance']) {
  const cp = require('child_process'), os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), other + '-cut-'));
  const dir = path.join(tmp, 'tools', 'dictionary');
  fs.mkdirSync(path.join(dir, 'source'), { recursive: true }); fs.mkdirSync(path.join(tmp, 'src')); fs.mkdirSync(path.join(tmp, 'tests', 'sim'), { recursive: true });
  const ps = path.join(repo, 'apps', other, 'tools', 'dictionary');
  fs.readdirSync(path.join(ps, 'source')).forEach(f => fs.copyFileSync(path.join(ps, 'source', f), path.join(dir, 'source', f)));
  fs.copyFileSync(path.join(repo, 'tools/apps/subset.py'), path.join(dir, 'subset.py'));
  const ver = vm.runInContext('DT_DICTIONARY_VERSION', (() => { const c = vm.createContext({ Utilities }); vm.runInContext(fs.readFileSync(path.join(repo, 'apps', other, 'src/Dictionary.gs'), 'utf8'), c); return c; })());
  const py = process.env.PYTHON || 'python';
  const r = cp.spawnSync(py, ['subset.py', ver], { cwd: dir, encoding: 'utf8' });
  const unpack = f => { const c = vm.createContext({ Utilities }); vm.runInContext(fs.readFileSync(f, 'utf8'), c); return JSON.stringify(vm.runInContext('dtDictionary_()', c)) + JSON.stringify(vm.runInContext('DT_LEFT_OUT', c)); };
  const same = r.status === 0 && unpack(path.join(tmp, 'src/Dictionary.gs')) === unpack(path.join(repo, 'apps/' + other + '/src/Dictionary.gs')) &&
    fs.readFileSync(path.join(tmp, 'tests/sim/dictionary.json')).equals(fs.readFileSync(path.join(repo, 'apps/' + other + '/tests/sim/dictionary.json')));
  check('rerunning ' + other + '\'s cutter (tools/apps/subset.py, version ' + ver + ') gives the Dictionary.gs and dictionary.json it has', same, r.stderr || r.error);
  fs.rmSync(tmp, { recursive: true, force: true });
}

// Task 3: every right the kept server code names (can('…'), p: '…', any: […], dtUsersWith_(…, '…'), the *_RIGHTS_ lists) is a right of this dictionary.
// The Help data files are left out: their text names the rights of every app, and a topic shows only where its tile does.
{
  const have = new Set(myP.map(p => p.code)), named = {};
  fs.readdirSync(path.join(app, 'src')).filter(f => /\.gs$/.test(f) && !/^(Dictionary|Countries|HelpData|HelpHi|HelpMl|Glossary|GlossaryHi|GlossaryMl)\.gs$/.test(f)).forEach(f => {
    const s = fs.readFileSync(path.join(app, 'src', f), 'utf8'), add = x => { (named[x] = named[x] || []).push(f); };
    let m; const q = /'[a-z]+\.[a-z_0-9]+\.[a-z_0-9]+'/g;
    const re1 = /(?:\bcan\(|\bp: |dtUsersWith_\([^,()]+, )'([a-z]+\.[a-z_0-9]+\.[a-z_0-9]+)'/g; while ((m = re1.exec(s))) add(m[1]);
    const re2 = /\bany: \[([^\]]*)\]|var [A-Z_]*RIGHTS?_ = \[([^\]]*)\]/g; while ((m = re2.exec(s))) ((m[1] || m[2]).match(q) || []).forEach(x => add(x.slice(1, -1)));
  });
  const miss = Object.keys(named).filter(k => !have.has(k)).map(k => k + ' (' + named[k][0] + ')');
  check('every right named in the kept .gs files is in the dictionary (' + Object.keys(named).length + ' named)', Object.keys(named).length > 100 && !miss.length, miss);
}
console.log('tables ' + myT.length + ', columns ' + myC.length + ', rights ' + myP.length + ', roles ' + myR.length + ', captions ' + myUT.length + ', left out ' + left.length);
console.log(bad ? bad + ' FAILED' : 'all passed');
process.exit(bad ? 1 : 0);
