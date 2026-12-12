// Purchase & Stores app: the dictionary is a strict subset of the full DigiTrans dictionary (dd-3.04), every name,
// type, reference, choice, right, role and caption unchanged. Plain checks: prints ok / FAIL, exits 1 on failure.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), vm = require('vm');
const app = path.join(__dirname, '..', '..');
let bad = 0;
const check = (name, ok, extra) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 300))); if (!ok) bad++; };

const full = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/dd-3.04.json'), 'utf8'));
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
check('version is pstores-1.1', dd.version === 'pstores-1.1' && vm.runInContext('DT_DICTIONARY_VERSION', ctx) === 'pstores-1.1');
check('tests/sim/dictionary.json is the same as the one in Dictionary.gs', JSON.stringify(onDisk) === JSON.stringify(mine));

const rows = (tabs, k) => { const [h, ...r] = tabs[k]; return r.map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
const key = (r, ...f) => f.map(x => r[x]).join('|');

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
check('the purchase schema is here (but not bill_of_entry), and sales, HR and payroll tables are not',
  hasT('purchase.purchase_order') && hasT('purchase.stock_ledger') && hasT('purchase.job_work_challan') && !hasT('purchase.bill_of_entry') && !myT.some(t => ['hr', 'rpt'].includes(t.schema)) && !myT.some(t => t.schema === 'sales') && !hasT('sales.sales_order') && !hasT('mdm.customer') && !hasT('mdm.employee'));

// ---- modules
const mods = rows(mine, 'module').map(m => m.code).sort();
const want = 'CORE C1 C2 C4 C5 C12 X1 X9 JOB SER EXP WMS QC'.split(' ').sort();
check('the modules are exactly CORE, C1, C2, C4, C5, C12, X1, X9, JOB, SER, EXP, WMS, QC', JSON.stringify(mods) === JSON.stringify(want), mods);
const fullM = {}; rows(full, 'module').forEach(m => { fullM[m.code] = JSON.stringify(m); });
check('each module row is as in dd-3.04', rows(mine, 'module').every(m => fullM[m.code] === JSON.stringify(m)));
check('every module depends only on modules that are here', rows(mine, 'module').every(m => String(m.depends_on || '').split(',').filter(Boolean).every(d => mods.includes(d))));
check('no table or right belongs to a module that is not here', myT.every(t => mods.includes(t.module)) && rows(mine, 'permission').every(p => !p.module || mods.includes(p.module)));

// ---- rights, roles, captions
const fullP = {}; rows(full, 'permission').forEach(p => { fullP[p.code] = JSON.stringify(p); });
const myP = rows(mine, 'permission');
check('every right is as in dd-3.04', myP.length > 0 && myP.every(p => fullP[p.code] === JSON.stringify(p)), myP.length);
check('every right belongs to a table kept (or is one of the listed extras)', myP.every(p => { const o = p.code.split('.').slice(0, 2).join('.'); return hasT(o) || ['cfg.import', 'purchase.registers', 'mdm.group'].includes(o); }));
check('no sales (but packing), HR or payroll right', !myP.some(p => /^(hr\.|sales\.(?!package))/.test(p.code)));
const fullR = {}; rows(full, 'role').forEach(r => { fullR[r.code] = JSON.stringify(r); });
const myR = rows(mine, 'role');
check('every role is as in dd-3.04, and all 19 system roles are kept', myR.every(r => fullR[r.code] === JSON.stringify(r)) && myR.filter(r => r.kind === 'system').length === rows(full, 'role').filter(r => r.kind === 'system').length);
check('every kept role reports to nobody or to a kept role', myR.every(r => !r.reports_to || myR.some(x => x.code === r.reports_to)), myR.filter(r => r.reports_to && !myR.some(x => x.code === r.reports_to)).map(r => r.code));
check('a job role is kept with its module (or as the line of one that is)', myR.filter(r => r.kind === 'job').every(r => mods.includes(r.module) || myR.some(x => x.reports_to === r.code)));
const fullRP = {}; rows(full, 'role_permission').forEach(r => { fullRP[r.permission] = r; });
const myRP = rows(mine, 'role_permission');
check('role rights: one row for each right kept, every cell as in dd-3.04, columns only for roles kept',
  myRP.length === myP.length && myRP.every(r => Object.keys(r).every(k => k === 'permission' || String(r[k]) === String(fullRP[r.permission][k]))) && Object.keys(myRP[0]).filter(k => k !== 'permission').every(k => myR.some(r => r.code === k)));
const fullUT = {}; rows(full, 'ui_text').forEach(t => { fullUT[t.key] = JSON.stringify(t); });
const myUT = rows(mine, 'ui_text');
// Task 7: the app's own captions (source/captions.json) are the one addition, and only under the key group app.
const appCaps = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/captions.json'), 'utf8'));
const capOf = {}; appCaps.forEach(c => { capOf[c.key] = JSON.stringify({ key: c.key, en: c.en, hi: c.hi, ml: c.ml }); });
check('every caption is as in dd-3.04 (English, Hindi, Malayalam), but the app\'s own', myUT.length > 0 && myUT.every(t => fullUT[t.key] === JSON.stringify(t) || capOf[t.key] === JSON.stringify(t)), myUT.filter(t => fullUT[t.key] !== JSON.stringify(t) && capOf[t.key] !== JSON.stringify(t)).map(t => t.key));
check('the app\'s own captions are all of the group app., none in dd-3.04, each once, in three languages, and all in the dictionary',
  appCaps.length > 0 && appCaps.every(c => /^app\.\w/.test(c.key) && !fullUT[c.key] && c.en && c.hi && c.ml) && new Set(appCaps.map(c => c.key)).size === appCaps.length && appCaps.every(c => myUT.some(t => capOf[t.key] === JSON.stringify(t) && t.key === c.key)));
check('a caption not in dd-3.04 is always of the group app.', myUT.every(t => fullUT[t.key] || /^app\./.test(t.key)));
check('EXTRACT.md names the app captions', fs.readFileSync(path.join(app, 'EXTRACT.md'), 'utf8').indexOf('app captions, key group `app.`') >= 0);
const fullUA = new Set(rows(full, 'ui_action').map(t => JSON.stringify(t)));
check('every action caption is as in dd-3.04', rows(mine, 'ui_action').every(t => fullUA.has(JSON.stringify(t))));
check('the caption groups of sales and HR are not here', !myUT.some(t => /^(att|lv|pay|rec|crm|qt)\./.test(t.key)));

// ---- left out
const myTk = myT.map(r => key(r, 'schema', 'table'));
const all = [...myTk.map(x => x.replace('|', '.')), ...left];
check('DT_LEFT_OUT and the kept tables give every table of dd-3.04, none twice', all.length === fullTk.size && new Set(all).size === all.length && all.every(t => fullTk.has(t.replace('.', '|'))), [all.length, fullTk.size]);
check('no table is both kept and left out', left.every(t => !myTk.includes(t.replace('.', '|'))));
check('DT_LEFT_OUT lists sales, HR and customer tables', ['sales.sales_order', 'hr.payslip', 'mdm.employee', 'mdm.customer', 'purchase.bill_of_entry'].every(t => left.includes(t)));

// ---- EXTRACT.md
const md = fs.readFileSync(path.join(app, 'EXTRACT.md'), 'utf8').split('\n');
const dropped = md.filter(l => /^\| [a-z]+\.[a-z0-9_]+ \| [a-z0-9_]+( \*)? \| /.test(l)).map(l => l.split('|').map(s => s.trim()).slice(1, 3)).map(([t, c]) => [t, c.replace(' *', '')]).filter(([t]) => fullTk.has(t.replace('.', '|')));
check('EXTRACT.md lists dropped columns', dropped.length > 20, dropped.length);
check('every column of the "dropped" list is absent, and exists in dd-3.04', dropped.every(([t, c]) => { const [s, n] = t.split('.'); return !myC.some(x => x.schema === s && x.table === n && x.column === c) && fullC[key({ schema: s, table: n, column: c }, 'schema', 'table', 'column')]; }));
const ex = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/extract.json'), 'utf8'));
check('every column in a table\'s "drop" list of extract.json is in EXTRACT.md', ex.tables.every(t => t.drop.every(d => dropped.some(([tt, cc]) => tt === t.table && cc === d.column))));
check('EXTRACT.md counts are the dictionary\'s', md.some(l => l.includes('**In the extract:** ' + myT.length + ' tables and ' + myC.length + ' columns')) && md.some(l => l.includes('**Tables left out:** ' + left.length)));

console.log(bad ? bad + ' FAILED' : 'all passed');
process.exit(bad ? 1 : 0);
