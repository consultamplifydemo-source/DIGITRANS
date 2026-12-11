// Sales app: install, seeds and jobs (Task 4). setupAll on an empty simulator builds only the kept tables, seeds only
// kept tables with the Sales set-up (SA_SETTINGS_, SA_LEDGERS_, SA_SERIES_, SA_APPROVALS_ in Seed.gs), and a second run
// changes nothing; the 19 modules are on; the three jobs run with every step ok and only steps of kept modules; startFresh
// makes a new system in DigiTrans › acme (and refuses DigiTrans › sales); healthCheck finds every setting, ledger and series.
const fs = require('fs'), path = require('path');
const { check, signInAs, party, editParty, done, G } = require('./lib.js');
const dd = require('./dictionary.json');
const rowsOf = k => { const [h, ...r] = dd[k]; return r.map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
const snap = () => JSON.stringify(Object.keys(G.files).sort().map(id => [G.files[id].name, (G.files[id].ss ? G.files[id].ss.sheets : []).map(s => [s.name, s.data])]));
const reset = () => { Object.keys(G.cache).forEach(k => delete G.cache[k]); Object.assign(Config, { _ss: {}, _dd: null, _files: null }); Store._memo = {}; Store._known = {}; if (Store._tails) Store._tails = {}; DT_CLIENT_ = null; Store.scope(null); };
const has = (name) => { try { return eval('typeof ' + name) !== 'undefined'; } catch (e) { return false; } };

// ---- setupAll again: nothing written
reset();
const before = snap(), nFiles = Object.keys(G.files).length;
let log = setupAll();
check('setupAll again: an empty log', Array.isArray(log) && log.length === 0, log);
check('setupAll again: no row, no tab, no file', snap() === before && Object.keys(G.files).length === nFiles);

// ---- every kept table has its tab, headers in dictionary order; nothing else
const tables = rowsOf('dd_table'), cols = rowsOf('dd_column');
const keptFull = new Set(tables.map(t => t.schema + '.' + t.table));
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
check('no file of a schema that is not kept', dataIds.every(id => { const m = /^sales_([a-z]+)/.exec(G.files[id].name); return !m || tables.some(t => t.schema === m[1]); }), Object.values(Config.files()).map(id => G.files[id].name));

// ---- modules: the 19 of Task 1, all on
const want = 'CORE C1 C2 C3 C5 C9 C12 X1 X4 X6 X10 POS ECM DMS COM SUB LOY FRN PRP'.split(' ').sort();
const sw = Store.all('cfg.module_switch');
check('the modules seeded are the 19 of the app', JSON.stringify(sw.map(s => s.module_code).sort()) === JSON.stringify(want), sw.map(s => s.module_code));
check('every module is on (COM, POS, SUB, LOY … too)', sw.length === 19 && sw.every(s => dtBool_(s.is_on)), sw.filter(s => !dtBool_(s.is_on)).map(s => s.module_code));

// ---- the seeds are the declarative Sales set-up, and nothing more
check('Seed.gs declares SA_SETTINGS_, SA_LEDGERS_, SA_SERIES_, SA_APPROVALS_', has('SA_SETTINGS_') && has('SA_LEDGERS_') && has('SA_SERIES_') && has('SA_APPROVALS_'));
check('DT_MIGRATIONS is empty', Object.keys(DT_MIGRATIONS).length === 0, DT_MIGRATIONS);
const setKeys = Store.all('cfg.settings').map(x => x.key);
if (has('SA_SETTINGS_')) {
  const wantKeys = SA_SETTINGS_.map(s => s[0]).concat(SA_LEDGERS_.filter(l => l[4]).map(l => l[4][0])).sort();
  check('the settings seeded are exactly SA_SETTINGS_ and the ledger settings (' + wantKeys.length + ')', JSON.stringify(setKeys.slice().sort()) === JSON.stringify(wantKeys), setKeys.filter(k => wantKeys.indexOf(k) < 0).concat(wantKeys.filter(k => setKeys.indexOf(k) < 0).map(k => 'missing ' + k)));
  const ledCodes = Store.all('mdm.ledger').map(l => String(l.code)).sort();
  check('the ledgers seeded are exactly SA_LEDGERS_ (' + SA_LEDGERS_.length + ')', JSON.stringify(ledCodes) === JSON.stringify(SA_LEDGERS_.map(l => l[0]).sort()), ledCodes);
  const ser = Store.all('mdm.number_series').map(n => n.document_type).sort();
  check('the number series seeded are exactly SA_SERIES_ (' + SA_SERIES_.length + ')', JSON.stringify(ser) === JSON.stringify(SA_SERIES_.map(n => n[0]).sort()), ser);
  const tt = Store.all('mdm.transaction_type').map(t => t.code).sort();
  check('the approval types seeded are exactly SA_APPROVALS_', JSON.stringify(tt) === JSON.stringify(SA_APPROVALS_.map(a => a.type.code).sort()), tt);
  const disc = Store.find('mdm.transaction_type', t => t.code === 'sales_discount')[0];
  const tiers = disc ? Store.find('mdm.authority_rule', a => a.transaction_type_id === disc.id).map(a => a.authority_level + ':' + Number(a.limit_value)).sort() : [];
  check('sales discount tiers L4 2 %, L3 5 %, L2 10 %', JSON.stringify(tiers) === JSON.stringify(['L2:10', 'L3:5', 'L4:2']), tiers);
}
// every setting seeded is read by the app's own code (not only listed on the Settings page or in healthCheck)
const SRC = path.join(__dirname, '../../src');
const code = fs.readdirSync(SRC).filter(f => /\.gs$/.test(f) && !/^(Seed|Admin|Util|Dictionary|Countries|Help\w*|Glossary\w*)\.gs$/.test(f)).map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
const unread = setKeys.filter(k => code.indexOf("'" + k + "'") < 0 && code.indexOf('"' + k + '"') < 0);
check('every setting seeded is read by the app\'s code', unread.length === 0, unread);
// the full system has no Settings-page entry for these either: they show under their key, as there (Task 5 decides the page)
const ASIS = ['parties.strict_ids', 'parties.verify_checklist', 'credit.check', 'pos.customer', 'pos.location', 'cash.receipt_limit', 'stock.reservation'];
const offPage = setKeys.filter(k => !SETTING_SPEC[k] && !SETTING_HIDDEN_.test(k) && ASIS.indexOf(k) < 0);
check('every setting seeded is on the Settings page or hidden (or shown under its key as in the full system)', offPage.length === 0, offPage);
const otherDept = setKeys.filter(k => /^(purchase|quick|score|sampling|rfq|vendor|landed|freight|msme|jobwork|batch|storage|count|pick|pack|capacity|stores|transfer|pay|leave|att|rec|exit|review|book|sla|ticket|claim|budget|loan|invest|fx|audit|prod|mrp|product|fleet|fund|email|ui|hr)\./.test(k) || /^gst\.|^stock\.(mode|count|escalate|usage|stale|second|recount|slow|non_moving)/.test(k));
check('no setting of a department or module this app leaves out', otherDept.length === 0, otherDept);
check('the TDS codes an agent carries and the TCS code are seeded, 194A (loans) is not', Store.all('mdm.tax_code').filter(t => t.kind === 'tds').length === 8 && Store.all('mdm.tax_code').some(t => t.kind === 'tcs') && !Store.all('mdm.tax_code').some(t => t.old_section === '194A'));
check('the Standard price list, the main store, cash and bank accounts', Store.all('mdm.price_list').some(p => p.name === 'Standard') && Store.all('mdm.location').length === 1 && Store.all('mdm.bank_account').length === 2);
check('no seed rows in a left-out table\'s place: every approval type\'s table is kept', Store.all('mdm.transaction_type').every(t => keptFull.has(t.source_table)), Store.all('mdm.transaction_type').map(t => t.source_table));

// ---- the DigiTrans account
let r = api('auth.signIn', { login: 'digitrans.admin', secret: '246810' });
check('digitrans.admin signs in with PIN 246810 and must change it', r.ok && r.data.mustChange === true, r);
const tok = signInAs('digitrans.admin', '246810', '519730');
const me = api('me', {}, tok);
check('the DigiTrans account opens its home', me.ok && me.data.tiles.length > 5, me);
['orders.list', 'pos.home', 'loy.home', 'prp.home'].forEach(a => { const x = api(a, {}, tok); check('the ' + a + ' screen opens (its module on)', x.ok, x); });

// ---- the seeded set-up is enough to sell: an item, a customer, an order, a delivery, a bill and a receipt
{
  const ok = (x, w) => { if (!x.ok) throw new Error(w + ' ' + JSON.stringify(x).slice(0, 400)); return x.data; };
  const user = (login, name, roles, p) => { const u = ok(api('users.save', { name, login, roles }, tok), 'u ' + login); return signInAs(login, u.tempPin, p); };
  const acc = user('meera@demo.in', 'Meera', ['ACC_MGR'], '471802'), acct = user('biju@demo.in', 'Biju', ['ACCOUNTANT'], '582913'), store = user('kumar@demo.in', 'Kumar', ['STORE_MGR'], '815024'), exec = user('asha@demo.in', 'Asha', ['SALES_MGR'], '693135');
  let flow = null;
  try {
    const g18 = ok(api('items.get', {}, tok), 'tx').taxes.find(t => t.rate === 18).id;
    const rope = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Rope', hsn_sac: '5607', rate: 100 }, tok), 'item').item;
    ok(api('items.verifyTax', { id: rope.id, version: rope.version }, acct), 'tax'); ok(api('items.opening', { id: rope.id, qty: 100, unit_cost: 40 }, store), 'opening');
    const c = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847012341' }), exec), 'party').party;
    ok(editParty(acc, c.id, x => Object.assign(x.customer, { credit_limit: 900000, credit_status: 'open' })), 'credit');
    const cust = Store.find('mdm.customer', x => x.party_id === c.id)[0];
    const so = ok(api('orders.save', { customerId: cust.id, lines: [{ item_id: rope.id, qty: 10 }], confirm: true }, exec), 'order').order;
    ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty: 10 }] }, store), 'delivery');
    const inv = ok(api('invoices.create', { orderId: so.id }, tok), 'bill');
    const rc = ok(api('receipts.create', { partyId: c.id, amount: 1180, mode: 'cash' }, acc), 'receipt');
    flow = { so: so.so_no || so.soNo, inv, rc };
  } catch (e) { flow = e.message; }
  check('order to cash on the seeded set-up: item, customer, order, delivery, bill, receipt', flow && typeof flow === 'object', flow);
  const nos = Store.all('sales.invoice').map(i => i.invoice_no).concat(Store.all('fin.receipt').map(x => x.receipt_no));
  check('the bill and the receipt take the seeded number series', nos.some(n => /^INV\//.test(n)) && nos.some(n => /^RCT\//.test(n)), nos);
  const sales = Store.find('mdm.ledger', l => l.code === '4100')[0], cgst = Store.find('mdm.ledger', l => l.code === '2100')[0];
  const sum = id => Store.all('fin.journal_line').filter(l => l.ledger_id === id).reduce((a, l) => a + Number(l.credit || 0) - Number(l.debit || 0), 0);
  check('the bill posts to the seeded ledgers: Sales ₹1,000, CGST ₹90', Math.round(sum(sales.id)) === 1000 && Math.round(sum(cgst.id)) === 90, [sum(sales.id), sum(cgst.id)]);
}

// ---- the jobs: each step ok, steps of kept modules only
jobDispatcher(); jobHourly(); jobNightly();
const js = Store.all('cfg.job_state');
check('the jobs ran', js.length >= 10, js.map(j => j.job));
const notOk = js.filter(j => !/^ok/.test(String(j.last_result)));
check('every job step is ok', notOk.length === 0, notOk.map(j => j.job + ': ' + j.last_result));
['recovery', 'doc_read', 'year_files', 'gst_rates', 'settings', 'period_end', 'contracts2', 'crm', 'documents', 'cheques', 'quarantine', 'loyalty', 'rent', 'reminders', 'integrity', 'archive', 'backup', 'approval_reminders'].forEach(j =>
  check('job step ' + j + ' ran', js.some(x => x.job === j)));
const dropped = js.filter(x => /^(sourcing|lab|scoring|batches|quick|vendor_portal|book_escalate|stores_report|tickets|day_end_count|count_abc|job_work|itc_180|hr_moves_exits|attendance|recruitment|leave|exits|transfers|fleet|fees|lending|reporting|investments|borrowings|work|records|budgets)$/.test(x.job));
check('no job step of a department this app leaves out', dropped.length === 0, dropped.map(j => j.job));

// ---- healthCheck: the app's settings, ledgers and series
const owner = { getEmail: () => 'owner@demo.in' };
global.Session = { getEffectiveUser: () => owner, getActiveUser: () => owner };
const hc = JSON.parse(healthCheck());
const miss = [];
hc.companies.forEach(c => ['settings', 'ledgers', 'series'].forEach(k => Object.keys(c[k]).forEach(x => { if (c[k][x] === 'MISSING') miss.push(k + ' ' + x); })));
check('healthCheck: one company, nothing missing', hc.companies.length === 1 && miss.length === 0, miss);
if (has('SA_SETTINGS_')) {
  const c0 = hc.companies[0];
  check('healthCheck lists every setting of the app', Object.keys(c0.settings).length === setKeys.length, Object.keys(c0.settings).length + ' of ' + setKeys.length);
  check('healthCheck lists every ledger of the app', Object.keys(c0.ledgers).length === SA_LEDGERS_.length, Object.keys(c0.ledgers));
  check('healthCheck lists every number series of the app', Object.keys(c0.series).length === SA_SERIES_.length, Object.keys(c0.series));
}

// ---- startFresh in DigiTrans › acme; refused in DigiTrans › sales
const fid = (name, parent) => Object.keys(G.folders).find(k => G.folders[k].name === name && (!parent || G.folders[k].parent === parent));
const dtRoot = fid('DigiTrans');
let n = 0; const folder = (name, parent) => { const k = 'ff' + (++n); G.folders[k] = { name, parent }; return k; };
const live = Object.assign({}, G.props);
{
  const own = folder('sales', dtRoot), sid0 = 'sf' + (++n); G.files[sid0] = { name: 'DigiTrans Sales', mime: 'script', parent: own };
  global.__SCRIPT = sid0; let err = null; try { startFresh(); } catch (e) { err = e; }
  check('startFresh refuses DigiTrans › sales (the app\'s own folder)', !!err && /may not be named sales/.test(err.message) && !/demo/.test(err.message), err && err.message);
  global.__SCRIPT = '';
}
const acme = folder('acme', dtRoot), sid = 'sf' + (++n); G.files[sid] = { name: 'DigiTrans Sales', mime: 'script', parent: acme };
Object.keys(G.props).forEach(k => delete G.props[k]); global.__SCRIPT = sid; reset();
// no seed touches a left-out table: every row setupAll writes is in a kept table
const touched = new Set(), origIns = global.dtSetupInsert_, origUpd = global.dtSetupUpdate_;
const tabOf = (ss, t) => { const f = Object.values(G.files).find(x => x.ss === ss); const m = f && /^acme_([a-z]+)/.exec(f.name); return (m ? (m[1] === 'config' ? 'cfg' : m[1]) : '?') + '.' + t; };
global.dtSetupInsert_ = function (ss, t, c, o, x) { touched.add(tabOf(ss, t)); return origIns.apply(this, arguments); };
global.dtSetupUpdate_ = function (ss, t) { touched.add(tabOf(ss, t)); return origUpd.apply(this, arguments); };
let flog; try { flog = startFresh(); } catch (e) { flog = e.stack; }
global.dtSetupInsert_ = origIns; global.dtSetupUpdate_ = origUpd;
check('startFresh returns setupAll\'s log', Array.isArray(flog), String(flog).slice(0, 600));
const outside = [...touched].filter(t => !keptFull.has(t));
check('no seed touches a left-out table (' + touched.size + ' tables written)', touched.size > 20 && outside.length === 0, outside);
reset();
check('startFresh makes acme_config', G.props.CONFIG_ID && G.files[G.props.CONFIG_ID].name === 'acme_config' && G.files[G.props.CONFIG_ID].parent === fid('config', acme));
check('its data files are acme_', Object.values(Config.files()).length > 2 && Object.values(Config.files()).every(id => /^acme_/.test(G.files[id].name)));
check('the new system has the 19 modules on', Store.all('cfg.module_switch').filter(s => dtBool_(s.is_on)).length === 19);
reset(); log = setupAll(); check('setupAll after startFresh changes nothing', Array.isArray(log) && log.length === 0, log);
Object.keys(G.props).forEach(k => delete G.props[k]); Object.assign(G.props, live); global.__SCRIPT = ''; reset();
done();
