// Sales app: the dictionary is a strict subset of the full DigiTrans dictionary (the full dictionary (source/dd-<ver>.json)), every name,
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
check('version is the one Util.gs names (sales-1.2)', dd.version === 'sales-1.2' && vm.runInContext('DT_DICTIONARY_VERSION', ctx) === 'sales-1.2' && /DD_VERSION: 'sales-1.2'/.test(fs.readFileSync(path.join(app, 'src/Util.gs'), 'utf8')));
check('tests/sim/dictionary.json is the same as the one in Dictionary.gs', JSON.stringify(onDisk) === JSON.stringify(mine));

const rows = (tabs, k) => { const [h, ...r] = tabs[k]; return r.map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
const key = (r, ...f) => f.map(x => r[x]).join('|');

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
check('the sales schema is whole, stock on hand is here, and purchase orders, receiving, HR, payroll and reporting tables are not',
  fullT.filter(t => t.schema === 'sales').every(t => hasT('sales.' + t.table)) && hasT('mdm.customer') && hasT('mdm.vendor') && hasT('purchase.stock_ledger') && hasT('purchase.stock_balance') && hasT('purchase.stock_lot') && hasT('purchase.inventory_adjustment') &&
  !hasT('purchase.purchase_order') && !hasT('purchase.supplier_bill') && !hasT('purchase.goods_receipt') && !myT.some(t => ['hr', 'rpt'].includes(t.schema)) && !hasT('mdm.employee') && hasT('fin.payment'));
check('vendors are kept only as commission agents: mdm.vendor has its party and status, no purchase lifecycle', ['party_id', 'status', 'payment_term_id'].every(c => myC.some(x => x.schema === 'mdm' && x.table === 'vendor' && x.column === c)) && !myC.some(x => x.table === 'vendor' && ['portal_token_hash', 'reviewed_by', 'activated_by'].includes(x.column)) && !hasT('mdm.vendor_item') && !hasT('mdm.vendor_document'));

// ---- modules
const mods = rows(mine, 'module').map(m => m.code).sort();
const want = 'CORE C1 C2 C3 C5 C9 C12 X1 X4 X6 X10 POS ECM DMS COM SUB LOY FRN PRP'.split(' ').sort();
check('the modules are exactly CORE, C1, C2, C3, C5, C9, C12, X1, X4, X6, X10, POS, ECM, DMS, COM, SUB, LOY, FRN, PRP', JSON.stringify(mods) === JSON.stringify(want), mods);
const fullM = {}; rows(full, 'module').forEach(m => { fullM[m.code] = JSON.stringify(m); });
check('each module row is as in the full dictionary (source/dd-<ver>.json)', rows(mine, 'module').every(m => fullM[m.code] === JSON.stringify(m)));
check('every module depends only on modules that are here', rows(mine, 'module').every(m => String(m.depends_on || '').split(',').filter(Boolean).every(d => mods.includes(d))));
// mdm.vendor is the one table of a module left out (C4, Purchase): kept so a commission agent is a party with a vendor role
const KEEP_P = ['mdm.vendor.create', 'mdm.vendor.edit'];   // C4 rights kept so a commission agent can be saved (app.json keep_perms)
check('no table or right belongs to a module that is not here, but mdm.vendor and its create and edit rights (C4, kept for commission agents)', myT.every(t => mods.includes(t.module) || t.schema + '.' + t.table === 'mdm.vendor') && rows(mine, 'permission').every(p => !p.module || mods.includes(p.module) || KEEP_P.includes(p.code)));

// ---- rights, roles, captions
const fullP = {}; rows(full, 'permission').forEach(p => { fullP[p.code] = JSON.stringify(p); });
const myP = rows(mine, 'permission');
check('every right is as in the full dictionary (source/dd-<ver>.json)', myP.length > 0 && myP.every(p => fullP[p.code] === JSON.stringify(p)), myP.length);
check('mdm.vendor.create and mdm.vendor.edit are kept, each as in the full dictionary (source/dd-<ver>.json), with the role holders the full dictionary (source/dd-<ver>.json) gives the roles kept', KEEP_P.every(c => myP.some(p => p.code === c) && fullP[c] === JSON.stringify(myP.find(p => p.code === c))));
check('every right belongs to a table kept (or is one of the listed extras)', myP.every(p => { const o = p.code.split('.').slice(0, 2).join('.'); return hasT(o) || ['cfg.import', 'mdm.group'].includes(o); }));
check('no HR, payroll or purchase-order right', !myP.some(p => /^(hr\.|purchase\.(purchase_order|supplier_bill|goods_receipt|rfq|vendor_contract))/.test(p.code)));
const fullR = {}; rows(full, 'role').forEach(r => { fullR[r.code] = JSON.stringify(r); });
const myR = rows(mine, 'role');
check('every role is as in the full dictionary (source/dd-<ver>.json), and all 19 system roles are kept', myR.every(r => fullR[r.code] === JSON.stringify(r)) && myR.filter(r => r.kind === 'system').length === rows(full, 'role').filter(r => r.kind === 'system').length);
check('every kept role reports to nobody or to a kept role', myR.every(r => !r.reports_to || myR.some(x => x.code === r.reports_to)), myR.filter(r => r.reports_to && !myR.some(x => x.code === r.reports_to)).map(r => r.code));
check('a job role is kept with its module (or as the line of one that is)', myR.filter(r => r.kind === 'job').every(r => mods.includes(r.module) || myR.some(x => x.reports_to === r.code)));
const fullRP = {}; rows(full, 'role_permission').forEach(r => { fullRP[r.permission] = r; });
const myRP = rows(mine, 'role_permission');
check('role rights: one row for each right kept, every cell as in the full dictionary (source/dd-<ver>.json), columns only for roles kept',
  myRP.length === myP.length && myRP.every(r => Object.keys(r).every(k => k === 'permission' || String(r[k]) === String(fullRP[r.permission][k]))) && Object.keys(myRP[0]).filter(k => k !== 'permission').every(k => myR.some(r => r.code === k)));
const fullUT = {}; rows(full, 'ui_text').forEach(t => { fullUT[t.key] = JSON.stringify(t); });
const myUT = rows(mine, 'ui_text');
// Task 7: the app's own captions (source/captions.json) are the one addition, and only under the key group app.
const appCaps = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/captions.json'), 'utf8'));
const capOf = {}; appCaps.forEach(c => { capOf[c.key] = JSON.stringify({ key: c.key, en: c.en, hi: c.hi, ml: c.ml }); });
check('every caption is as in the full dictionary (source/dd-<ver>.json) (English, Hindi, Malayalam), but the app\'s own', myUT.length > 0 && myUT.every(t => fullUT[t.key] === JSON.stringify(t) || capOf[t.key] === JSON.stringify(t)), myUT.filter(t => fullUT[t.key] !== JSON.stringify(t) && capOf[t.key] !== JSON.stringify(t)).map(t => t.key));
check('the app\'s own captions are all of the group app., none in the full dictionary (source/dd-<ver>.json), each once, in three languages, and all in the dictionary',
  appCaps.every(c => /^app\.\w/.test(c.key) && !fullUT[c.key] && c.en && c.hi && c.ml) && new Set(appCaps.map(c => c.key)).size === appCaps.length && appCaps.every(c => myUT.some(t => capOf[t.key] === JSON.stringify(t) && t.key === c.key)));
check('a caption not in the full dictionary (source/dd-<ver>.json) is always of the group app.', myUT.every(t => fullUT[t.key] || /^app\./.test(t.key)));
check('EXTRACT.md names the app captions', fs.readFileSync(path.join(app, 'EXTRACT.md'), 'utf8').indexOf('app captions, key group `app.`') >= 0);
const fullUA = new Set(rows(full, 'ui_action').map(t => JSON.stringify(t)));
check('every action caption is as in the full dictionary (source/dd-<ver>.json)', rows(mine, 'ui_action').every(t => fullUA.has(JSON.stringify(t))));
check('the caption groups of HR, purchase and finance are not here, and those of sales are', !myUT.some(t => /^(att|lv|pay|rec|rfq|po|bor)\./.test(t.key)) && myUT.some(t => /^crm\./.test(t.key)) && myUT.some(t => /^qt\./.test(t.key)));

// ---- left out
const myTk = myT.map(r => key(r, 'schema', 'table'));
const all = [...myTk.map(x => x.replace('|', '.')), ...left];
check('DT_LEFT_OUT and the kept tables give every table of the full dictionary (source/dd-<ver>.json), none twice', all.length === fullTk.size && new Set(all).size === all.length && all.every(t => fullTk.has(t.replace('.', '|'))), [all.length, fullTk.size]);
check('no table is both kept and left out', left.every(t => !myTk.includes(t.replace('.', '|'))));
check('DT_LEFT_OUT lists purchase, HR and finance tables', ['purchase.purchase_order', 'hr.payslip', 'mdm.employee', 'purchase.bill_of_entry', 'purchase.stock_count', 'fin.gst_return'].every(t => left.includes(t)));

// ---- EXTRACT.md
const md = fs.readFileSync(path.join(app, 'EXTRACT.md'), 'utf8').split('\n');
const dropped = md.filter(l => /^\| [a-z]+\.[a-z0-9_]+ \| [a-z0-9_]+( \*)? \| /.test(l)).map(l => l.split('|').map(s => s.trim()).slice(1, 3)).map(([t, c]) => [t, c.replace(' *', '')]).filter(([t]) => fullTk.has(t.replace('.', '|')));
check('EXTRACT.md lists dropped columns', dropped.length > 20, dropped.length);
check('every column of the "dropped" list is absent, and exists in the full dictionary (source/dd-<ver>.json)', dropped.every(([t, c]) => { const [s, n] = t.split('.'); return !myC.some(x => x.schema === s && x.table === n && x.column === c) && fullC[key({ schema: s, table: n, column: c }, 'schema', 'table', 'column')]; }));
const ex = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/extract.json'), 'utf8'));
check('every column in a table\'s "drop" list of extract.json is in EXTRACT.md', ex.tables.every(t => t.drop.every(d => dropped.some(([tt, cc]) => tt === t.table && cc === d.column))));
check('EXTRACT.md counts are the dictionary\'s', md.some(l => l.includes('**In the extract:** ' + myT.length + ' tables and ' + myC.length + ' columns')) && md.some(l => l.includes('**Tables left out:** ' + left.length)));


// ---- the cutter is the one tools/apps has, and pstores' cut does not move
const repo = path.join(app, '..', '..');
check('tools/dictionary/subset.py is byte-identical to tools/apps/subset.py', fs.readFileSync(path.join(app, 'tools/dictionary/subset.py')).equals(fs.readFileSync(path.join(repo, 'tools/apps/subset.py'))));
{
  const cp = require('child_process'), os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pstores-cut-'));
  const dir = path.join(tmp, 'tools', 'dictionary');
  fs.mkdirSync(path.join(dir, 'source'), { recursive: true }); fs.mkdirSync(path.join(tmp, 'src')); fs.mkdirSync(path.join(tmp, 'tests', 'sim'), { recursive: true });
  const ps = path.join(repo, 'apps', 'pstores', 'tools', 'dictionary');
  fs.readdirSync(path.join(ps, 'source')).forEach(f => fs.copyFileSync(path.join(ps, 'source', f), path.join(dir, 'source', f)));
  fs.copyFileSync(path.join(ps, 'subset.py'), path.join(dir, 'subset.py'));
  const py = process.env.PYTHON || 'python';
  const psVer = (/DD_VERSION: '([^']+)'/.exec(fs.readFileSync(path.join(repo, 'apps', 'pstores', 'src', 'Util.gs'), 'utf8')) || [])[1] || 'pstores-1.0';   // pstores raises its version with its passes
  const r = cp.spawnSync(py, ['subset.py', psVer], { cwd: dir, encoding: 'utf8' });
  const unpack = f => { const c = vm.createContext({ Utilities }); vm.runInContext(fs.readFileSync(f, 'utf8'), c); return JSON.stringify(vm.runInContext('dtDictionary_()', c)) + JSON.stringify(vm.runInContext('DT_LEFT_OUT', c)); };
  const same = r.status === 0 && unpack(path.join(tmp, 'src/Dictionary.gs')) === unpack(path.join(repo, 'apps/pstores/src/Dictionary.gs')) &&
    fs.readFileSync(path.join(tmp, 'tests/sim/dictionary.json')).equals(fs.readFileSync(path.join(repo, 'apps/pstores/tests/sim/dictionary.json')));
  check('rerunning pstores\' cutter gives the Dictionary.gs and dictionary.json pstores has (as the dictionary unpacks)', same, r.stderr);
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---- fix round 1: LUT exports, profile_module, and keep_columns as the only way a column of a module left out gets in
const appJson = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/app.json'), 'utf8'));
check('sales.invoice.export_under_lut is kept (LUT exports are billed in rupees)', myC.some(c => c.schema === 'sales' && c.table === 'invoice' && c.column === 'export_under_lut'));
const STDC = ['id', 'company_id', 'branch_id', 'version', 'created_by', 'created_at', 'updated_by', 'updated_at', 'deleted_at', 'tx_id'];
const forced = appJson.keep_columns || {};
const strays = myC.filter(c => c.module && !mods.includes(c.module) && !STDC.includes(c.column) && !(forced[c.schema + '.' + c.table] || []).includes(c.column));
check('every kept column of a module that is not kept is listed in app.json keep_columns', strays.length === 0, strays.map(c => c.schema + '.' + c.table + '.' + c.column));
const fullPM = {}; rows(full, 'profile_module').forEach(r => { fullPM[r.profile_code] = r; });
const myPM = rows(mine, 'profile_module');
check('profile_module: every row as in the full dictionary (source/dd-<ver>.json), with default_modules only of the kept modules',
  myPM.length === Object.keys(fullPM).length && myPM.every(r => { const f = fullPM[r.profile_code]; return f && Object.keys(f).every(k => k === 'default_modules' ? r[k] === f[k].split(',').filter(m => mods.includes(m)).join(',') : String(f[k]) === String(r[k])); }), myPM.length);

console.log('tables ' + myT.length + ', columns ' + myC.length + ', rights ' + myP.length + ', roles ' + myR.length + ', captions ' + myUT.length + ', left out ' + left.length);
console.log(bad ? bad + ' FAILED' : 'all passed');
process.exit(bad ? 1 : 0);
