// Finance app: the dictionary is a strict subset of the full DigiTrans dictionary (dd-3.12), every name,
// type, reference, choice, right, role and caption unchanged. Plain checks: prints ok / FAIL, exits 1 on failure.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), vm = require('vm');
const app = path.join(__dirname, '..', '..');
let bad = 0;
const check = (name, ok, extra) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 300))); if (!ok) bad++; };

const full = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/dd-3.12.json'), 'utf8'));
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
check('version is finance-1.4 (1.0 was installed as dtfinance on 12 Dec 2026; 1.1 brings the Lang 9 captions, 1.2 the dashboards from dd-3.08, 1.3 who changed what is verified, from dd-3.12, 1.4 the warning that background jobs stopped)', dd.version === 'finance-1.4' && vm.runInContext('DT_DICTIONARY_VERSION', ctx) === 'finance-1.4' && /DD_VERSION: 'finance-1\.4'/.test(fs.readFileSync(path.join(app, 'src/Util.gs'), 'utf8')));
check('tests/sim/dictionary.json is the same as the one in Dictionary.gs', JSON.stringify(onDisk) === JSON.stringify(mine));

const rows = (tabs, k) => { const [h, ...r] = tabs[k]; return r.map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
const key = (r, ...f) => f.map(x => r[x]).join('|');

// ---- tables and columns
const fullT = rows(full, 'dd_table'), myT = rows(mine, 'dd_table');
const fullTk = new Set(fullT.map(r => key(r, 'schema', 'table')));
check('every kept table is a table of dd-3.12', myT.length > 0 && myT.every(r => fullTk.has(key(r, 'schema', 'table'))), myT.length);
const fullTrow = {}; fullT.forEach(r => { fullTrow[key(r, 'schema', 'table')] = r; });
check('each table row is as in dd-3.12 (owner, module, numbering, split, cache), but the column count', myT.every(r => { const f = fullTrow[key(r, 'schema', 'table')]; return Object.keys(f).every(k => k === 'columns' || String(f[k]) === String(r[k])); }));
const fullC = {}; rows(full, 'dd_column').forEach(r => { fullC[key(r, 'schema', 'table', 'column')] = r; });
const myC = rows(mine, 'dd_column');
check('every column is a column of dd-3.12 with the same type, ref, required flag and choices',
  myC.length > 0 && myC.every(c => { const f = fullC[key(c, 'schema', 'table', 'column')]; return f && f.type === c.type && f.ref === c.ref && f.required === c.required && f.choices === c.choices; }), myC.length);
check('the whole column row is as in dd-3.12', myC.every(c => JSON.stringify(c) === JSON.stringify(fullC[key(c, 'schema', 'table', 'column')])));
check('the column count of each table matches its columns', myT.every(t => t.columns === myC.filter(c => c.schema === t.schema && c.table === t.table).length));
check('the standard columns are on every table', myT.every(t => ['id', 'version', 'created_by', 'created_at', 'updated_by', 'updated_at', 'deleted_at', 'tx_id'].every(s => myC.some(c => c.schema === t.schema && c.table === t.table && c.column === s))));
check('no column points to a table that is not here', myC.every(c => { const p = String(c.ref || '').split('.'); return !c.ref || c.ref.charAt(0) === '@' || p.length !== 2 || !fullTk.has(c.ref) || myT.some(t => t.schema === p[0] && t.table === p[1]); }));
const hasT = n => myT.some(t => t.schema + '.' + t.table === n);
const appJson = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/app.json'), 'utf8'));
const FIN_OUT = ['fin.expense_claim', 'fin.expense_claim_line', 'fin.stock_nrv', 'fin.stock_nrv_line', 'fin.provision_run', 'fin.ic_note', 'fin.ic_settlement'];
check('the fin schema is here but for expense claims, the closing-stock check, HR provisions and group trading',
  fullT.filter(t => t.schema === 'fin').every(t => FIN_OUT.includes('fin.' + t.table) ? !hasT('fin.' + t.table) : hasT('fin.' + t.table)));
check('the books, tax, banking, asset, budget, loan, investment, audit, licence, reporting and the three industry tables are here',
  ['mdm.ledger', 'mdm.ledger_group', 'mdm.bank_account', 'mdm.asset', 'mdm.licence', 'mdm.credit_group', 'fin.voucher', 'fin.receipt', 'fin.payment', 'fin.gst_return', 'fin.tds_return', 'fin.budget', 'fin.borrowing', 'fin.investment', 'fin.itc_reversal', 'rpt.monthly_fact', 'ops.mkp_settlement', 'ops.policy', 'ops.collection_note', 'ops.fund', 'ops.donation', 'mdm.customer', 'mdm.vendor', 'sales.invoice', 'sales.invoice_line', 'sales.credit_note', 'sales.credit_note_line'].every(hasT));
check('no purchase, stock, HR, payroll, order, delivery, lead or other operations table',
  !myT.some(t => ['hr', 'purchase'].includes(t.schema)) && !myT.some(t => t.schema === 'ops' && !['ops.mkp_settlement', 'ops.policy', 'ops.collection_note', 'ops.fund', 'ops.donation'].includes('ops.' + t.table)) &&
  ['sales_order', 'so_line', 'delivery', 'lead', 'quotation', 'pos_bill', 'commission_plan', 'contract'].every(n => !hasT('sales.' + n)) && !hasT('mdm.employee') && !hasT('mdm.location') && !hasT('mdm.exchange_rate'));
check('the direct bill has no order, delivery, stock or group-note reference',
  ['sales_order_id', 'delivery_ids', 'currency_code', 'fx_rate', 'fx_total'].every(c => !myC.some(x => x.table === 'invoice' && x.column === c)) && ['so_line_id', 'delivery_line_id', 'fx_amount'].every(c => !myC.some(x => x.table === 'invoice_line' && x.column === c)) &&
  ['ic_note_id', 'received_by'].every(c => !myC.some(x => x.table === 'credit_note' && x.column === c)) && ['location_id', 'lot_id', 'stock_ledger_id', 'qty_received'].every(c => !myC.some(x => x.table === 'credit_note_line' && x.column === c)));
check('vendors are full parties with Accounts\' fields (payment term, TDS, payable ledger), no purchase lifecycle', ['party_id', 'status', 'payment_term_id', 'tds_section', 'tds_tax_code_id', 'tds_lower_rate', 'payable_ledger_id'].every(c => myC.some(x => x.schema === 'mdm' && x.table === 'vendor' && x.column === c)) && !myC.some(x => x.table === 'vendor' && ['portal_token_hash', 'reviewed_by', 'activated_by', 'temporary_po_id'].includes(x.column)) && !hasT('mdm.vendor_item') && !hasT('mdm.vendor_document'));
check('customers keep the credit limit and group (X10), price list and payment term, no salesperson, agent or shelf-life', ['party_id', 'credit_limit', 'credit_group_id', 'credit_status', 'price_list_id', 'payment_term_id', 'tcs_applicable'].every(c => myC.some(x => x.table === 'customer' && x.column === c)) && ['salesperson_employee_id', 'agent_party_id', 'min_shelf_life_pct'].every(c => !myC.some(x => x.table === 'customer' && x.column === c)));
check('items keep no stock, tracking, reorder, quality or storage columns', ['is_stocked', 'tracking', 'reorder_level', 'reorder_qty', 'shelf_life_days', 'inspection_required', 'storage_class_needed', 'abc_class'].every(c => !myC.some(x => x.table === 'item' && x.column === c)) && ['hsn_sac', 'sales_uom', 'floor_price'].every(c => myC.some(x => x.table === 'item' && x.column === c)));

// ---- modules
const mods = rows(mine, 'module').map(m => m.code).sort();
const want = 'CORE C1 C2 C5 C6 C10 C12 X2 X7 X10 LIC MKP LOAN FUND'.split(' ').sort();
check('the modules are exactly CORE, C1, C2, C5, C6, C10, C12, X2, X7, X10, LIC, MKP, LOAN, FUND', JSON.stringify(mods) === JSON.stringify(want), mods);
const fullM = {}; rows(full, 'module').forEach(m => { fullM[m.code] = JSON.stringify(m); });
check('each module row is as in dd-3.12', rows(mine, 'module').every(m => fullM[m.code] === JSON.stringify(m)));
// X10 (credit groups) names C3 in dd-3.12; the app keeps the row as it is and says so in app.json depends_ok (the one module that does)
const depOk = appJson.depends_ok || {};
check('every module depends only on modules that are here, but X10 on C3 (app.json depends_ok, the row as in dd-3.12)', rows(mine, 'module').every(m => String(m.depends_on || '').split(',').filter(Boolean).every(d => mods.includes(d) || (depOk[m.code] || []).includes(d))) && JSON.stringify(depOk) === JSON.stringify({ X10: ['C3'] }));
// Tables of a module that is not kept (C3 Sales, C4 Purchase): only through keep_columns, their rights only through keep_perms
const KEEP_P = appJson.keep_perms || [];
const KT = ['mdm.customer', 'mdm.vendor', 'mdm.price_list', 'mdm.price_list_item', 'sales.invoice', 'sales.invoice_line', 'sales.credit_note', 'sales.credit_note_line'];
check('the tables of a module not kept are exactly the eight the direct bill and the parties need', JSON.stringify(myT.filter(t => !mods.includes(t.module)).map(t => t.schema + '.' + t.table).sort()) === JSON.stringify(KT.slice().sort()));
check('every right of a module not kept is in app.json keep_perms, and every keep_perms right is kept', rows(mine, 'permission').every(p => !p.module || mods.includes(p.module) || KEEP_P.includes(p.code)) && KEEP_P.every(c => rows(mine, 'permission').some(p => p.code === c)));
check('keep_perms are rights of the direct bill, credit notes, customers, vendors, price lists and the item floor price only', KEEP_P.every(c => /^(sales\.(invoice|invoice_line|credit_note|credit_note_line)|mdm\.(customer|vendor|price_list|price_list_item))\.|^mdm\.item\.floor_price\.edit$/.test(c)), KEEP_P);
check('no table of a module not kept is in app.json but keep_columns names it', myT.filter(t => !mods.includes(t.module)).every(t => (appJson.keep_columns || {})[t.schema + '.' + t.table]));
const fullP = {}; rows(full, 'permission').forEach(p => { fullP[p.code] = JSON.stringify(p); });
const myP = rows(mine, 'permission');
check('every right is as in dd-3.12', myP.length > 0 && myP.every(p => fullP[p.code] === JSON.stringify(p)), myP.length);
check('sales.invoice.direct is kept (C1) with the holders dd-3.12 gives; sales.invoice.create is kept with its (sales) holders', ['sales.invoice.direct', 'sales.invoice.create', 'sales.credit_note.post'].every(c => myP.some(p => p.code === c)));
check('every right belongs to a table kept (or is one of the listed extras)', myP.every(p => { const o = p.code.split('.').slice(0, 2).join('.'); return hasT(o) || (appJson.extra_perms || []).includes(o); }));
check('fin.statement.view is kept: final statements, audit scrutiny and MIS profit need it (a right with no table, kept through extra_perms)', myP.some(p => p.code === 'fin.statement.view'));
check('no HR, payroll, purchase, stock or order right', !myP.some(p => /^(hr\.|purchase\.|sales\.(sales_order|delivery|lead|quotation|pos_)|fin\.(expense_claim|stock_nrv|provision_run|ic_))/.test(p.code)));
const fullR = {}; rows(full, 'role').forEach(r => { fullR[r.code] = JSON.stringify(r); });
const myR = rows(mine, 'role');
check('every role is as in dd-3.12, and all 19 system roles are kept', myR.every(r => fullR[r.code] === JSON.stringify(r)) && myR.filter(r => r.kind === 'system').length === rows(full, 'role').filter(r => r.kind === 'system').length);
check('every kept role reports to nobody or to a kept role', myR.every(r => !r.reports_to || myR.some(x => x.code === r.reports_to)), myR.filter(r => r.reports_to && !myR.some(x => x.code === r.reports_to)).map(r => r.code));
check('a job role is kept with its module (or as the line of one that is)', myR.filter(r => r.kind === 'job').every(r => mods.includes(r.module) || myR.some(x => x.reports_to === r.code)));
const fullRP = {}; rows(full, 'role_permission').forEach(r => { fullRP[r.permission] = r; });
const myRP = rows(mine, 'role_permission');
// Fix round 1: the one departure, app.json grant {right: [roles]} (Accounts make customers and vendors, and insurance policies)
const grant = appJson.grant || {}, granted = (p, k) => (grant[p] || []).includes(k);
const differs = [];
myRP.forEach(r => Object.keys(r).forEach(k => { if (k !== 'permission' && String(r[k]) !== String(fullRP[r.permission][k])) differs.push(r.permission + '>' + k); }));
check('role rights: one row for each right kept, every cell as in dd-3.12 but the grant ones, columns only for roles kept',
  myRP.length === myP.length && differs.every(x => granted(...x.split('>'))) && Object.keys(myRP[0]).filter(k => k !== 'permission').every(k => myR.some(r => r.code === k)), differs.filter(x => !granted(...x.split('>'))));
const grantCells = []; Object.keys(grant).forEach(p => grant[p].forEach(k => grantCells.push(p + '>' + k)));
check('the cells that differ from dd-3.12 are exactly the grant ones (each Y)', grantCells.length === 39 && grantCells.every(x => differs.includes(x) || String(fullRP[x.split('>')[0]][x.split('>')[1]]) === 'Y') && grantCells.every(x => myRP.find(r => r.permission === x.split('>')[0])[x.split('>')[1]] === 'Y') && differs.length === grantCells.filter(x => String(fullRP[x.split('>')[0]][x.split('>')[1]]) !== 'Y').length, { differs, grantCells });
const fullUT = {}; rows(full, 'ui_text').forEach(t => { fullUT[t.key] = JSON.stringify(t); });
const myUT = rows(mine, 'ui_text');
// Task 7: the app's own captions (source/captions.json) are the one addition, and only under the key group app.
const appCaps = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/captions.json'), 'utf8'));
const capOf = {}; appCaps.forEach(c => { capOf[c.key] = JSON.stringify({ key: c.key, en: c.en, hi: c.hi, ml: c.ml }); });
check('every caption is as in dd-3.12 (English, Hindi, Malayalam), but the app\'s own', myUT.length > 0 && myUT.every(t => fullUT[t.key] === JSON.stringify(t) || capOf[t.key] === JSON.stringify(t)), myUT.filter(t => fullUT[t.key] !== JSON.stringify(t) && capOf[t.key] !== JSON.stringify(t)).map(t => t.key));
check('the app\'s own captions are all of the group app., none in dd-3.12, each once, in three languages, and all in the dictionary',
  appCaps.every(c => /^app\.\w/.test(c.key) && !fullUT[c.key] && c.en && c.hi && c.ml) && new Set(appCaps.map(c => c.key)).size === appCaps.length && appCaps.every(c => myUT.some(t => capOf[t.key] === JSON.stringify(t) && t.key === c.key)));
check('a caption not in dd-3.12 is always of the group app.', myUT.every(t => fullUT[t.key] || /^app\./.test(t.key)));
check('EXTRACT.md names the app captions', fs.readFileSync(path.join(app, 'EXTRACT.md'), 'utf8').indexOf('app captions, key group `app.`') >= 0);
const fullUA = new Set(rows(full, 'ui_action').map(t => JSON.stringify(t)));
check('every action caption is as in dd-3.12', rows(mine, 'ui_action').every(t => fullUA.has(JSON.stringify(t))));
check('the caption groups of HR, purchase and the sales pipeline are not here, and those of finance are', !myUT.some(t => /^(att|lv|pay|rec|rfq|po|crm|qt|so|ps|ecl|ic)\./.test(t.key)) && ['gst', 'bud', 'fa', 'fs', 'bor', 'tdr', 'brc', 'au', 'inv', 'mkp', 'lend', 'fund'].every(g => myUT.some(t => t.key.split('.')[0] === g)));

// ---- left out
const myTk = myT.map(r => key(r, 'schema', 'table'));
const all = [...myTk.map(x => x.replace('|', '.')), ...left];
check('DT_LEFT_OUT and the kept tables give every table of dd-3.12, none twice', all.length === fullTk.size && new Set(all).size === all.length && all.every(t => fullTk.has(t.replace('.', '|'))), [all.length, fullTk.size]);
check('no table is both kept and left out', left.every(t => !myTk.includes(t.replace('.', '|'))));
check('DT_LEFT_OUT lists purchase, stock, HR, sales-pipeline and the left-out finance tables, not the kept ones', ['purchase.purchase_order', 'hr.payslip', 'mdm.employee', 'purchase.bill_of_entry', 'purchase.stock_ledger', 'sales.sales_order', 'fin.expense_claim', 'fin.ic_note', 'fin.provision_run', 'mdm.exchange_rate'].every(t => left.includes(t)) && !left.includes('fin.gst_return'));

// ---- EXTRACT.md
const md = fs.readFileSync(path.join(app, 'EXTRACT.md'), 'utf8').split('\n');
const dropped = md.filter(l => /^\| [a-z]+\.[a-z0-9_]+ \| [a-z0-9_]+( \*)? \| /.test(l)).map(l => l.split('|').map(s => s.trim()).slice(1, 3)).map(([t, c]) => [t, c.replace(' *', '')]).filter(([t]) => fullTk.has(t.replace('.', '|')));
check('EXTRACT.md lists dropped columns', dropped.length > 20, dropped.length);
check('every column of the "dropped" list is absent, and exists in dd-3.12', dropped.every(([t, c]) => { const [s, n] = t.split('.'); return !myC.some(x => x.schema === s && x.table === n && x.column === c) && fullC[key({ schema: s, table: n, column: c }, 'schema', 'table', 'column')]; }));
const ex = JSON.parse(fs.readFileSync(path.join(app, 'tools/dictionary/source/extract.json'), 'utf8'));
check('every column in a table\'s "drop" list of extract.json is in EXTRACT.md', ex.tables.every(t => t.drop.every(d => dropped.some(([tt, cc]) => tt === t.table && cc === d.column))));
check('EXTRACT.md counts are the dictionary\'s', md.some(l => l.includes('**In the extract:** ' + myT.length + ' tables and ' + myC.length + ' columns')) && md.some(l => l.includes('**Tables left out:** ' + left.length)));


// ---- the cutter is the one tools/apps has, and pstores' cut does not move
const repo = path.join(app, '..', '..');
check('tools/dictionary/subset.py is byte-identical to tools/apps/subset.py, and so are those of pstores and sales', ['pstores', 'sales', 'finance'].every(a => fs.readFileSync(path.join(repo, 'apps', a, 'tools/dictionary/subset.py')).equals(fs.readFileSync(path.join(repo, 'tools/apps/subset.py')))));
for (const other of ['pstores', 'sales']) {
  const cp = require('child_process'), os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), other + '-cut-'));
  const dir = path.join(tmp, 'tools', 'dictionary');
  fs.mkdirSync(path.join(dir, 'source'), { recursive: true }); fs.mkdirSync(path.join(tmp, 'src')); fs.mkdirSync(path.join(tmp, 'tests', 'sim'), { recursive: true });
  const ps = path.join(repo, 'apps', other, 'tools', 'dictionary');
  fs.readdirSync(path.join(ps, 'source')).forEach(f => fs.copyFileSync(path.join(ps, 'source', f), path.join(dir, 'source', f)));
  fs.copyFileSync(path.join(ps, 'subset.py'), path.join(dir, 'subset.py'));
  const py = process.env.PYTHON || 'python';
  const ver = (fs.readFileSync(path.join(repo, 'apps', other, 'src', 'Dictionary.gs'), 'utf8').match(/DT_DICTIONARY_VERSION = "([^"]+)"/) || [])[1] || other + '-1.0';   // the version that app is at now (pstores-1.2 on 13 Dec 2026), not a fixed 1.0
  const r = cp.spawnSync(py, ['subset.py', ver], { cwd: dir, encoding: 'utf8' });
  const unpack = f => { const c = vm.createContext({ Utilities }); vm.runInContext(fs.readFileSync(f, 'utf8'), c); return JSON.stringify(vm.runInContext('dtDictionary_()', c)) + JSON.stringify(vm.runInContext('DT_LEFT_OUT', c)); };
  const same = r.status === 0 && unpack(path.join(tmp, 'src/Dictionary.gs')) === unpack(path.join(repo, 'apps/' + other + '/src/Dictionary.gs')) &&
    fs.readFileSync(path.join(tmp, 'tests/sim/dictionary.json')).equals(fs.readFileSync(path.join(repo, 'apps/' + other + '/tests/sim/dictionary.json')));
  check('rerunning ' + other + '\'s cutter (with the shared subset.py) gives the Dictionary.gs and dictionary.json it has (as the dictionary unpacks)', same, r.stderr);
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---- fix round 1: LUT exports, profile_module, and keep_columns as the only way a column of a module left out gets in
check('sales.invoice.export_under_lut is kept (LUT exports are billed in rupees)', myC.some(c => c.schema === 'sales' && c.table === 'invoice' && c.column === 'export_under_lut'));
const STDC = ['id', 'company_id', 'branch_id', 'version', 'created_by', 'created_at', 'updated_by', 'updated_at', 'deleted_at', 'tx_id'];
const forced = appJson.keep_columns || {};
const strays = myC.filter(c => c.module && !mods.includes(c.module) && !STDC.includes(c.column) && !(forced[c.schema + '.' + c.table] || []).includes(c.column));
check('every kept column of a module that is not kept is listed in app.json keep_columns', strays.length === 0, strays.map(c => c.schema + '.' + c.table + '.' + c.column));
const fullPM = {}; rows(full, 'profile_module').forEach(r => { fullPM[r.profile_code] = r; });
const myPM = rows(mine, 'profile_module');
check('profile_module: every row as in dd-3.12, with default_modules only of the kept modules',
  myPM.length === Object.keys(fullPM).length && myPM.every(r => { const f = fullPM[r.profile_code]; return f && Object.keys(f).every(k => k === 'default_modules' ? r[k] === f[k].split(',').filter(m => mods.includes(m)).join(',') : String(f[k]) === String(r[k])); }), myPM.length);

console.log('tables ' + myT.length + ', columns ' + myC.length + ', rights ' + myP.length + ', roles ' + myR.length + ', captions ' + myUT.length + ', left out ' + left.length);
console.log(bad ? bad + ' FAILED' : 'all passed');
process.exit(bad ? 1 : 0);
