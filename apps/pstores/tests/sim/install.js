// Purchase & Stores app: install, seeds and jobs (Task 4). setupAll on an empty simulator builds only the kept tables,
// seeds only kept tables, and a second run changes nothing; the three jobs run with every step ok; startFresh makes a
// new system in DigiTrans › acme; healthCheck finds every setting, ledger and number series it names.
const { check, signInAs, done, G } = require('./lib.js');
const dd = require('./dictionary.json');
const rowsOf = k => { const [h, ...r] = dd[k]; return r.map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
const snap = () => JSON.stringify(Object.keys(G.files).sort().map(id => [G.files[id].name, (G.files[id].ss ? G.files[id].ss.sheets : []).map(s => [s.name, s.data])]));
const reset = () => { Object.keys(G.cache).forEach(k => delete G.cache[k]); Object.assign(Config, { _ss: {}, _dd: null, _files: null }); Store._memo = {}; Store._known = {}; if (Store._tails) Store._tails = {}; DT_CLIENT_ = null; Store.scope(null); };

// ---- setupAll again: nothing written
reset();
const before = snap(), nFiles = Object.keys(G.files).length;
let log = setupAll();
check('setupAll again: an empty log', Array.isArray(log) && log.length === 0, log);
check('setupAll again: no row, no tab, no file', snap() === before && Object.keys(G.files).length === nFiles);

// ---- every kept table has its tab, headers in dictionary order; nothing else
const tables = rowsOf('dd_table'), cols = rowsOf('dd_column');
const bad = [];
tables.forEach(t => {
  const full = t.schema + '.' + t.table, want = cols.filter(c => c.schema === t.schema && c.table === t.table).sort((a, b) => a.pos - b.pos).map(c => c.column);
  let sh = null; try { sh = Config.ssFor(full).getSheetByName(t.table); } catch (e) { }
  const have = sh ? sh.data[0] || [] : null;
  if (!have || have.join('|') !== want.join('|')) bad.push(full);
});
check('every kept table (' + tables.length + ') has its tab with the dictionary\'s headers in order', bad.length === 0, bad);
const keptNames = new Set(tables.map(t => t.table).concat(['files']));
const extra = [];
const dataIds = Object.values(Config.files()).filter(id => !/_config$/.test(G.files[id].name));
dataIds.forEach(id => G.files[id].ss.sheets.forEach(s => { if (!keptNames.has(s.name)) extra.push(G.files[id].name + '.' + s.name); }));
check('no data file has a tab of a left-out table', extra.length === 0, extra);
check('no file of a schema that is not kept', dataIds.every(id => { const m = /^pstores_([a-z]+)/.exec(G.files[id].name); return !m || tables.some(t => t.schema === m[1]); }), Object.values(Config.files()).map(id => G.files[id].name));

// ---- modules: the 13, all on
const want = 'CORE C1 C2 C4 C5 C12 X1 X9 JOB SER EXP WMS QC'.split(' ').sort();
const sw = Store.all('cfg.module_switch');
check('the modules seeded are the 13 of the app', JSON.stringify(sw.map(s => s.module_code).sort()) === JSON.stringify(want), sw.map(s => s.module_code));
check('every module is on', sw.length === 13 && sw.every(s => dtBool_(s.is_on)), sw.filter(s => !dtBool_(s.is_on)).map(s => s.module_code));

// ---- seeds name only kept tables' rows: settings, series, ledgers are there
check('settings seeded', Store.all('cfg.settings').length > 50, Store.all('cfg.settings').length);
const offPage = Store.all('cfg.settings').map(x => x.key).filter(k => !SETTING_SPEC[k] && !SETTING_HIDDEN_.test(k));
check('every setting seeded is on the Settings page or hidden', offPage.length === 0, offPage);
const otherDept = Store.all('cfg.settings').map(x => x.key).filter(k => /^(export|pay|leave|att|rec|exit|review|pos|book|sla|quote|crm|sales|receipts|cheque|claim|budget|loan|invest|fx|audit|tcs|returns|prod|mrp|product)\./.test(k));
check('no setting of a department this app leaves out', otherDept.length === 0, otherDept);
check('a chart of accounts', Store.all('mdm.ledger').length > 30, Store.all('mdm.ledger').length);

// ---- a kept table whose tab is missing fails loudly (only tables this app leaves out are skipped)
{
  const cfgSS = Object.values(G.files).find(f => f.name === 'pstores_config').ss, mdm = Config.ssFor('mdm.ledger');
  const noLedger = { getSheetByName: n => n === 'ledger' ? null : mdm.getSheetByName(n) };
  const book = schema => schema === 'cfg' ? cfgSS : schema === 'mdm' ? noLedger : Config.ssFor(schema + '.' + tables.find(t => t.schema === schema).table);
  const colsBy = {}; cols.forEach(c => (colsBy[c.schema + '.' + c.table] = colsBy[c.schema + '.' + c.table] || []).push(c));
  const src = tab => dtReadTab_(cfgSS.getSheetByName('dd_' + tab)).rows;
  let threw = null; try { dtUpgrade_(book, colsBy, {}, src, [], { dropped: {} }); } catch (e) { threw = e; }
  check('a kept table with its tab missing stops the seed', !!threw, 'no error');
  let clean = null; try { dtUpgrade_(s => s === 'mdm' ? mdm : book(s), colsBy, {}, src, [], { dropped: {} }); } catch (e) { clean = e; }
  check('the same call with the tab there goes through (so the error above is the missing tab)', !clean, clean && clean.message);
  console.log('  (the error: ' + (threw && threw.message) + ')');
  check('a left-out table is skipped quietly', dtSeedLeftOut_('purchase.bill_of_entry') && !dtSeedLeftOut_('mdm.ledger'));
}

// ---- the DigiTrans account
let r = api('auth.signIn', { login: 'digitrans.admin', secret: '246810' });
check('digitrans.admin signs in with PIN 246810 and must change it', r.ok && r.data.mustChange === true, r);
const tok = signInAs('digitrans.admin', '246810', '519730');
const me = api('me', {}, tok);
check('the DigiTrans account opens its home', me.ok && me.data.tiles.length > 5, me);
const ws = api('cs.home', {}, tok);
check('the WMS screen opens (module WMS on)', ws.ok, ws);

// ---- the jobs: each step ok
jobDispatcher(); jobHourly(); jobNightly();
const js = Store.all('cfg.job_state');
check('the jobs ran', js.length >= 10, js.map(j => j.job));
const notOk = js.filter(j => !/^ok/.test(String(j.last_result)));
check('every job step is ok', notOk.length === 0, notOk.map(j => j.job + ': ' + j.last_result));
['recovery', 'gst_rates', 'sourcing', 'lab', 'scoring', 'batches', 'reminders', 'integrity', 'archive', 'backup', 'approval_reminders', 'quick'].forEach(j =>
  check('job step ' + j + ' ran', js.some(x => x.job === j)));

// ---- healthCheck
const owner = { getEmail: () => 'owner@demo.in' };
global.Session = { getEffectiveUser: () => owner, getActiveUser: () => owner };
const hc = JSON.parse(healthCheck());
const miss = [];
hc.companies.forEach(c => ['settings', 'ledgers', 'series'].forEach(k => Object.keys(c[k]).forEach(x => { if (c[k][x] === 'MISSING') miss.push(k + ' ' + x); })));
check('healthCheck: one company, nothing missing', hc.companies.length === 1 && miss.length === 0, miss);
check('healthCheck names settings, ledgers and series', Object.keys(hc.companies[0].settings).length > 0 && Object.keys(hc.companies[0].ledgers).length > 0 && Object.keys(hc.companies[0].series).length > 0);

// ---- startFresh in DigiTrans › acme
const fid = (name, parent) => Object.keys(G.folders).find(k => G.folders[k].name === name && (!parent || G.folders[k].parent === parent));
const dtRoot = fid('DigiTrans');
let n = 0; const folder = (name, parent) => { const k = 'ff' + (++n); G.folders[k] = { name, parent }; return k; };
const acme = folder('acme', dtRoot), sid = 'sf' + (++n); G.files[sid] = { name: 'DigiTrans Purchase & Stores', mime: 'script', parent: acme };
const live = Object.assign({}, G.props);
Object.keys(G.props).forEach(k => delete G.props[k]); global.__SCRIPT = sid; reset();
let flog; try { flog = startFresh(); } catch (e) { flog = e.stack; }
check('startFresh returns setupAll\'s log', Array.isArray(flog), String(flog).slice(0, 600));
reset();
check('startFresh makes acme_config', G.props.CONFIG_ID && G.files[G.props.CONFIG_ID].name === 'acme_config' && G.files[G.props.CONFIG_ID].parent === fid('config', acme));
check('its data files are acme_', Object.values(Config.files()).length > 2 && Object.values(Config.files()).every(id => /^acme_/.test(G.files[id].name)));
check('the new system has the 13 modules on', Store.all('cfg.module_switch').filter(s => dtBool_(s.is_on)).length === 13);
reset(); log = setupAll(); check('setupAll after startFresh changes nothing', Array.isArray(log) && log.length === 0, log);
Object.keys(G.props).forEach(k => delete G.props[k]); Object.assign(G.props, live); global.__SCRIPT = ''; reset();
done();
