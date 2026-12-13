// Finance app: install, seeds and jobs (Task 4). setupAll on an empty simulator builds only the kept tables, seeds only
// kept tables with the Finance set-up (SA_SETTINGS_, SA_GROUPS_, SA_LEDGERS_, SA_SERIES_, SA_APPROVALS_ and the fixed-asset
// blocks and classes in Seed.gs), and a second run changes nothing; the 14 modules are on; the three jobs run with every step
// ok and only steps of kept modules; a direct bill and its receipt, and an expense bill and its payment, post on the seeded
// ledgers; modules.apply works after setupAll; startFresh makes a new system in DigiTrans › acme (and refuses DigiTrans ›
// finance); healthCheck finds every setting, ledger and series.
const fs = require('fs'), path = require('path');
const { check, signInAs, party, editParty, done, G } = require('./lib.js');
const dd = require('./dictionary.json');
const rowsOf = k => { const [h, ...r] = dd[k]; return r.map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
const snap = () => JSON.stringify(Object.keys(G.files).sort().map(id => [G.files[id].name, (G.files[id].ss ? G.files[id].ss.sheets : []).map(s => [s.name, s.data])]));
const reset = () => { Object.keys(G.cache).forEach(k => delete G.cache[k]); Object.assign(Config, { _ss: {}, _dd: null, _files: null }); Store._memo = {}; Store._known = {}; if (Store._tails) Store._tails = {}; DT_CLIENT_ = null; Store.scope(null); };
const has = (name) => { try { return eval('typeof ' + name) !== 'undefined'; } catch (e) { return false; } };

// lib.js switched three party checks off for the older tests; put the seeded values back so the snapshot compares like with like
['parties.require_documents', 'parties.strict_ids', 'parties.verify_checklist', 'parties.read_documents'].forEach(k => { const s = Store.find('cfg.settings', x => x.key === k)[0]; if (s && s.value !== 'yes') Store.apply('cfg.settings', [], [{ id: s.id, row: Object.assign({}, s, { value: 'yes' }) }]); });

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
check('no file of a schema that is not kept', dataIds.every(id => { const m = /^finance_([a-z]+)/.exec(G.files[id].name); return !m || tables.some(t => t.schema === m[1]); }), Object.values(Config.files()).map(id => G.files[id].name));

// ---- modules: the 14 of Task 1, all on
const want = 'CORE C1 C2 C5 C6 C10 C12 X2 X7 X10 LIC MKP LOAN FUND'.split(' ').sort();
const sw = Store.all('cfg.module_switch');
check('the modules seeded are the 14 of the app', JSON.stringify(sw.map(s => s.module_code).sort()) === JSON.stringify(want), sw.map(s => s.module_code));
check('every module is on (X2, X7, LIC, MKP, LOAN, FUND too)', sw.length === 14 && sw.every(s => dtBool_(s.is_on)), sw.filter(s => !dtBool_(s.is_on)).map(s => s.module_code));

// ---- the seeds are the declarative Finance set-up, and nothing more
check('Seed.gs declares SA_SETTINGS_, SA_GROUPS_, SA_LEDGERS_, SA_SERIES_, SA_APPROVALS_', ['SA_SETTINGS_', 'SA_GROUPS_', 'SA_LEDGERS_', 'SA_SERIES_', 'SA_APPROVALS_'].every(has));
check('DT_MIGRATIONS is empty', Object.keys(DT_MIGRATIONS).length === 0, DT_MIGRATIONS);
const setKeys = Store.all('cfg.settings').map(x => x.key);
const ok = has('SA_SETTINGS_') && has('SA_LEDGERS_') && has('SA_GROUPS_') && has('SA_SERIES_') && has('SA_APPROVALS_');
if (ok) {
  const wantKeys = SA_SETTINGS_.map(s => s[0]).concat(SA_LEDGERS_.filter(l => l[4]).map(l => l[4][0])).sort();
  check('the settings seeded are exactly SA_SETTINGS_ and the ledger settings (' + wantKeys.length + ')', JSON.stringify(setKeys.slice().sort()) === JSON.stringify(wantKeys), setKeys.filter(k => wantKeys.indexOf(k) < 0).concat(wantKeys.filter(k => setKeys.indexOf(k) < 0).map(k => 'missing ' + k)));
  const groups = Store.all('mdm.ledger_group').map(g => g.name).sort();
  check('the ledger groups seeded are exactly SA_GROUPS_ (' + SA_GROUPS_.length + ')', JSON.stringify(groups) === JSON.stringify(SA_GROUPS_.map(g => g[0]).sort()), groups);
  const ledCodes = Store.all('mdm.ledger').map(l => String(l.code)).sort();
  check('the ledgers seeded are exactly SA_LEDGERS_ (' + SA_LEDGERS_.length + ')', JSON.stringify(ledCodes) === JSON.stringify(SA_LEDGERS_.map(l => l[0]).sort()), ledCodes);
  const ser = Store.all('mdm.number_series').map(n => n.document_type).sort();
  check('the number series seeded are exactly SA_SERIES_ (' + SA_SERIES_.length + ')', JSON.stringify(ser) === JSON.stringify(SA_SERIES_.map(n => n[0]).sort()), ser);
  const tt = Store.all('mdm.transaction_type').map(t => t.code).sort();
  check('the approval types seeded are exactly SA_APPROVALS_', JSON.stringify(tt) === JSON.stringify(SA_APPROVALS_.map(a => a.type.code).sort()), tt);
  const vt = Store.find('mdm.transaction_type', t => t.code === 'voucher')[0];
  const tiers = vt ? Store.find('mdm.authority_rule', a => a.transaction_type_id === vt.id).map(a => a.authority_level + ':' + Number(a.limit_value)).sort() : [];
  check('voucher tiers L3 ₹50,000, L2 ₹2,00,000', JSON.stringify(tiers) === JSON.stringify(['L2:200000', 'L3:50000']), tiers);
  // the ledgers as the full system's install leaves them: group, type, vouchers allowed, Schedule III line
  const gname = {}; Store.all('mdm.ledger_group').forEach(g => { gname[g.id] = g.name; });
  const off = SA_LEDGERS_.filter(l => { const x = Store.find('mdm.ledger', y => String(y.code) === l[0])[0]; return !x || x.name !== l[1] || gname[x.ledger_group_id] !== l[2] || x.ledger_type !== l[3] || dtBool_(x.allow_manual_posting) !== !!l[5] || String(x.sch3_line || '') !== (l[6] || ''); }).map(l => l[0]);
  check('every ledger has its name, group, type, vouchers allowed and Schedule III line', off.length === 0, off);
  const fa = Store.all('mdm.asset_class').map(c => c.name).sort(), bl = Store.all('mdm.it_block').map(b => b.name + ' ' + Number(b.rate)).sort();
  check('the fixed-asset classes (' + SA_FA_CLASSES_.length + ') and income-tax blocks (' + SA_FA_BLOCKS_.length + ') are seeded', JSON.stringify(fa) === JSON.stringify(SA_FA_CLASSES_.map(c => c[1]).sort()) && JSON.stringify(bl) === JSON.stringify(SA_FA_BLOCKS_.map(b => b[1] + ' ' + b[2]).sort()), [fa, bl]);
  const bldg = Store.find('mdm.asset_class', c => c.name === 'Buildings')[0], code = id => (Store.get('mdm.ledger', id) || {}).code;
  check('Buildings: 1530 and its depreciation 1535, 360 months, 5 % left, block Buildings 10 %', bldg && String(code(bldg.asset_ledger_id)) === '1530' && String(code(bldg.accum_ledger_id)) === '1535' && Number(bldg.life_months) === 360 && Number(bldg.residual_pct) === 5 && (Store.get('mdm.it_block', bldg.it_block_id) || {}).name === 'Buildings 10%', bldg);
}
// every setting seeded is read by the app's own code (not only listed on the Settings page or in healthCheck); a key built at
// run time is found by its tail ('ledger.' + 'loan_interest', kind + '.interest_pct')
const SRC = path.join(__dirname, '../../src');
const code = fs.readdirSync(SRC).filter(f => /\.gs$/.test(f) && !/^(Seed|Admin|Util|Dictionary|Countries|Help\w*|Glossary\w*)\.gs$/.test(f)).map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
const NOT_READ = { 'ledger.accrued': 'the accrued-expenses ledger of month end (Drop 10.8): the full system seeds it and reads it nowhere either; vouchers post to it',
  'home.grouping': 'retired by Drop 25.1 (Home always shows departments): still seeded, as the full system does, and kept off the Settings page (SETTING_HIDDEN_)' };
const unread = setKeys.filter(k => { const tail = k.slice(k.indexOf('.') + 1); return !NOT_READ[k] && code.indexOf("'" + k + "'") < 0 && code.indexOf('"' + k + '"') < 0 && code.indexOf("'" + tail + "'") < 0 && code.indexOf("'." + tail + "'") < 0; });
check('every setting seeded is read by the app\'s code', unread.length === 0, unread);
const ASIS = ['parties.strict_ids', 'parties.verify_checklist', 'credit.check', 'cash.receipt_limit'];
const offPage = setKeys.filter(k => !SETTING_SPEC[k] && !SETTING_HIDDEN_.test(k) && ASIS.indexOf(k) < 0);
check('every setting seeded is on the Settings page or hidden (or shown under its key as in the full system)', offPage.length === 0, offPage);
const otherDept = setKeys.filter(k => k !== 'purchase.payment_mode' && /^(purchase|quick|score|sampling|rfq|vendor|landed|freight|jobwork|batch|storage|count|pick|pack|capacity|stores|transfer|stock|returns|pay|leave|att|rec|exit|review|book|sla|ticket|claim|fx|prod|mrp|product|fleet|pos|commission|quote|crm|hr)\./.test(k) || /^gst\.(reverse_on_loss|loss_reasons)$/.test(k) || /^ledger\.(stock|cogs|consumption|grn_clearing|price_variance|purchase_returns|freight|stock_|salar|employer|pf_|esi_|pt_|employee|gratuity|bonus|separation|notice|claims|fx_|pos_|commission|warranty|wip|production|leave|vehicle|staff_awards)/.test(k));
check('no setting or ledger of a department or module this app leaves out', otherDept.length === 0, otherDept);
check('the nine TDS codes (with 393(1) 5(iii), was 194A, for loans) and the TCS code are seeded', Store.all('mdm.tax_code').filter(t => t.kind === 'tds').length === 9 && Store.all('mdm.tax_code').some(t => t.kind === 'tcs') && Store.all('mdm.tax_code').some(t => t.old_section === '194A'));
check('the loan-interest TDS code (was 194A) is valid from 1 April 2026 as in the full system; the other TDS codes from 1 April 2025', Store.all('mdm.tax_code').filter(t => t.kind === 'tds').every(t => dtYmd_(dtDay_(t.valid_from)) === (t.old_section === '194A' ? '2026-04-01' : '2025-04-01')), Store.all('mdm.tax_code').filter(t => t.kind === 'tds').map(t => t.old_section + ' ' + dtYmd_(dtDay_(t.valid_from))));
check('no reason codes are seeded (nothing here reads them)', Store.all('mdm.reason_code').length === 0, Store.all('mdm.reason_code').map(r => r.kind + ':' + r.code));
check('the Standard price list, cash and bank accounts', Store.all('mdm.price_list').some(p => p.name === 'Standard') && Store.all('mdm.bank_account').length === 2);
check('every approval type\'s table is kept', Store.all('mdm.transaction_type').every(t => keptFull.has(t.source_table)), Store.all('mdm.transaction_type').map(t => t.source_table));

// ---- the DigiTrans account
let r = api('auth.signIn', { login: 'digitrans.admin', secret: '246810' });
check('digitrans.admin signs in with PIN 246810 and must change it', r.ok && r.data.mustChange === true, r);
const tok = signInAs('digitrans.admin', '246810', '519730');
const me = api('me', {}, tok);
check('the DigiTrans account opens its home', me.ok && me.data.tiles.length > 5, me);
{ const rp = Store.find('mdm.role_permission', x => true), perm = c => (Store.find('mdm.permission', x => x.code === c)[0] || {}).id, role = c => (Store.find('mdm.role', x => x.code === c)[0] || {}).id;
  const has = (r, p) => rp.some(x => x.role_id === role(r) && x.permission_id === perm(p) && !x.deleted_at);
  check('setupAll keeps the grant: Accountant and Accounts Manager may make customers and vendors, the Accounts Manager insurance policies', has('ACCOUNTANT', 'mdm.customer.create') && has('ACCOUNTANT', 'mdm.vendor.create') && has('ACC_MGR', 'mdm.customer.edit') && has('ACC_MGR', 'mdm.vendor.edit') && has('ACC_MGR', 'ops.policy.create') && has('AR_EXEC', 'mdm.customer.create') && has('TREASURY_EXEC', 'mdm.vendor.create') && has('ACCOUNTANT', 'mdm.item.create') && has('FIN_CONTROLLER', 'mdm.party.contacts') && has('ACC_MGR', 'mdm.item.floor_price.edit'));
  check('and gives no Accounts role a right the grant does not name (the Cashier makes no customer)', !has('CASHIER', 'mdm.customer.create') && !has('ACCOUNTANT', 'ops.policy.create')); }
['coa.get', 'fa.get', 'bud.home', 'bor.list', 'inv.list', 'lic.home', 'lend.home', 'fund.home', 'mkp.home', 'gst.get'].forEach(a => { const x = api(a, {}, tok); check('the ' + a + ' screen opens (its module on)', x.ok, x); });

// ---- the seeded set-up is enough to work: a direct bill and its receipt, an expense bill and its payment
// the party checks off again, as lib.js has them for the ported tests (made-up GST numbers and no documents)
['parties.require_documents', 'parties.strict_ids', 'parties.verify_checklist', 'parties.read_documents'].forEach(k => { const x = Store.find('cfg.settings', y => y.key === k)[0]; if (x) Store.apply('cfg.settings', [], [{ id: x.id, row: Object.assign({}, x, { value: 'no' }) }]); });
{
  const ok2 = (x, w) => { if (!x.ok) throw new Error(w + ' ' + JSON.stringify(x).slice(0, 500)); return x.data; };
  const user = (login, name, roles, p) => { const u = ok2(api('users.save', { name, login, roles }, tok), 'u ' + login); return signInAs(login, u.tempPin, p); };
  const acc = user('meera@demo.in', 'Meera', ['ACC_MGR'], '471802'), acct = user('biju@demo.in', 'Biju', ['ACCOUNTANT'], '582913');
  const today = dtYmd_(dtDay_());
  let flow = null;
  try {
    const head = Store.all('mdm.branch')[0];
    Tx.run('t', Auth.user(tok), tx => tx.update('mdm.branch', head.id, { gstin: '32AAACD1234E1Z5', address_line1: 'KINFRA Park', city: 'Kochi', state_code: '32', pin_code: '682030' }));
    const g18 = ok2(api('items.get', {}, tok), 'tx').taxes.find(t => t.rate === 18).id;
    const svc = ok2(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Annual maintenance', hsn_sac: '9987', rate: 1000 }, tok), 'item').item;
    ok2(api('items.verifyTax', { id: svc.id, version: svc.version }, acct), 'tax');
    const c = ok2(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012341' }), acct), 'party').party;   // Fix round 1: the Accountant adds the customer (grant in app.json, kept by setupAll's role sync)
    ok2(editParty(acc, c.id, x => Object.assign(x.customer, { credit_limit: 100000, credit_status: 'open' })), 'credit');
    const cust = Store.find('mdm.customer', x => x.party_id === c.id)[0];
    const inv = ok2(api('invoices.direct', { customerId: cust.id, date: today, lines: [{ itemId: svc.id, qty: 1, uom: 'NOS', rate: 1000, discount: 0 }] }, acct), 'direct bill');
    const rc = ok2(api('receipts.create', { partyId: c.id, amount: 1180, mode: 'cash' }, acc), 'receipt');
    const v = ok2(api('parties.save', party({ name: 'Varghese and Co', gstin: '32AAAFV1234K1Z5', phone: '9847000301', customer: false, vendor: true }), acct), 'vendor').party;   // and the vendor
    // Final fix I2 (RF10): Accounts keep items, categories, selling prices and party phones in a finance-only company (grant)
    const top = Store.all('mdm.item_category').find(x => !x.parent_id && !x.deleted_at);
    const cg = ok2(api('categories.save', { name: 'Office services', parent_id: top.id }, acct), 'category');
    const cgId = (cg.category || cg).id || Store.find('mdm.item_category', x => x.name === 'Office services')[0].id;
    const amc = ok2(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Printer servicing', hsn_sac: '9987', item_category_id: cgId, rate: 500, floor_price: 450 }, acct), 'item by the Accountant').item;
    const amcRow = Store.get('mdm.item', amc.id), price = Store.find('mdm.price_list_item', x => x.item_id === amc.id && !x.deleted_at)[0];
    check('the Accountant adds a category and an item in it with a selling price and a lowest price', amcRow.item_category_id === cgId && price && Number(price.rate) === 500 && Number(amcRow.floor_price) === 450, [amcRow.item_category_id, cgId, price, amcRow.floor_price]);
    ok2(editParty(acct, c.id, x => { x.points[0].value = '9847099999'; }), 'phone');
    const ph = Store.find('mdm.party_contact_point', x => x.party_id === c.id && x.channel === 'mobile' && !x.deleted_at).map(x => x.value);
    check('the Accountant changes the customer\'s phone after it was made', ph.some(v => /9847099999/.test(v)) && !ph.some(v => /9847012341/.test(v)), ph);
    const led = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];
    let eb = ok2(api('vouchers.save', { kind: 'expense_bill', narration: 'Stationery', party_id: v.id, vendor_bill_no: 'VC/1', vendor_bill_date: today, lines: [{ ledger_id: led('5310').id, amount: 1000, tax_code_id: g18 }] }, acct), 'expense bill');
    eb = ok2(api('vouchers.post', { id: eb.id, version: eb.version }, acc), 'post expense bill');
    const pay = ok2(api('payments.create', { partyId: v.id, amount: 1180, mode: 'neft_rtgs', instrument_no: 'UTR-1' }, acc), 'payment');
    flow = { inv, rc, eb, pay };
  } catch (e) { flow = e.message; }
  check('a direct bill and its receipt, an expense bill and its payment, on the seeded set-up', flow && typeof flow === 'object', flow);
  const nos = Store.all('sales.invoice').map(i => i.invoice_no).concat(Store.all('fin.receipt').map(x => x.receipt_no), Store.all('fin.voucher').map(x => x.voucher_no), Store.all('fin.payment').map(x => x.payment_no));
  check('they take the seeded number series INV, RCT, EB, PAY', ['INV', 'RCT', 'EB', 'PAY'].every(p => nos.some(n => new RegExp('^' + p + '/').test(n))), nos);
  const bal = code => { const l = Store.find('mdm.ledger', x => String(x.code) === code)[0]; return l ? Math.round(Store.all('fin.journal_line').filter(x => x.ledger_id === l.id).reduce((a, x) => a + Number(x.debit || 0) - Number(x.credit || 0), 0) * 100) / 100 : NaN; };
  check('the bill posts to Sales ₹1,000 and CGST, SGST ₹90 each; the customer settled', bal('4100') === -1000 && bal('2100') === -90 && bal('2110') === -90 && bal('1100') === 0, ['4100', '2100', '2110', '1100'].map(bal));
  check('the expense bill posts Consumables ₹1,000 and input CGST, SGST ₹90 each; the vendor paid', bal('5310') === 1000 && bal('1400') === 90 && bal('1410') === 90 && bal('2300') === 0, ['5310', '1400', '1410', '2300'].map(bal));
  check('cash in ₹1,180, bank out ₹1,180', bal('1200') === 1180 && bal('1210') === -1180, [bal('1200'), bal('1210')]);
}

// ---- modules.apply after setupAll: X10 off and on, LIC off and on
{
  const raw = global.apiRaw, isOn = c => { const m = raw('modules.list', {}, tok).data.modules.find(x => x.code === c); return !!(m && m.on); };
  const a = raw('modules.apply', { changes: [{ code: 'LIC', on: false }], reason: 'Licences', confirm: true }, tok), b = raw('modules.apply', { changes: [{ code: 'LIC', on: true }], reason: 'Licences', confirm: true }, tok);
  check('modules.apply switches LIC off and on with X10 on', a.ok && b.ok && isOn('LIC') && isOn('X10'), [a, b]);
  const x = raw('modules.apply', { changes: [{ code: 'X10', on: false }], reason: 'Not needed', confirm: true }, tok), y = raw('modules.apply', { changes: [{ code: 'X10', on: true }], reason: 'Needed' }, tok);
  check('modules.apply switches X10 off and on', x.ok && y.ok && isOn('X10'), [x, y]);
}

// ---- the jobs: each step ok, steps of kept modules only
jobDispatcher(); jobHourly(); jobNightly();
const js = Store.all('cfg.job_state');
check('the jobs ran', js.length >= 10, js.map(j => j.job));
const notOk = js.filter(j => !/^ok/.test(String(j.last_result)));
check('every job step is ok', notOk.length === 0, notOk.map(j => j.job + ': ' + j.last_result));
['recovery', 'doc_read', 'year_files', 'gst_rates', 'backup', 'settings', 'period_end', 'reporting', 'investments', 'borrowings', 'records', 'budgets', 'cheques', 'itc_180', 'documents', 'lending', 'reminders', 'integrity', 'archive', 'approval_reminders'].forEach(j =>
  check('job step ' + j + ' ran', js.some(x => x.job === j)));
const dropped = js.filter(x => /^(sourcing|lab|scoring|batches|quick|vendor_portal|book_escalate|stores_report|tickets|day_end_count|count_abc|job_work|hr_moves_exits|attendance|recruitment|leave|exits|transfers|fleet|fees|work|contracts2|crm|quarantine|loyalty|rent)$/.test(x.job));
check('no job step of a department or module this app leaves out', dropped.length === 0, dropped.map(j => j.job));

// ---- healthCheck: the app's settings, ledgers and series
const owner = { getEmail: () => 'owner@demo.in' };
global.Session = { getEffectiveUser: () => owner, getActiveUser: () => owner };
const hc = JSON.parse(healthCheck());
const miss = [];
hc.companies.forEach(c => ['settings', 'ledgers', 'series'].forEach(k => Object.keys(c[k]).forEach(x => { if (c[k][x] === 'MISSING') miss.push(k + ' ' + x); })));
check('healthCheck: one company, nothing missing', hc.companies.length === 1 && miss.length === 0, miss);
if (ok) {
  const c0 = hc.companies[0];
  check('healthCheck lists every setting of the app', Object.keys(c0.settings).length === setKeys.length, Object.keys(c0.settings).length + ' of ' + setKeys.length);
  check('healthCheck lists every ledger of the app', Object.keys(c0.ledgers).length === SA_LEDGERS_.length, Object.keys(c0.ledgers));
  check('healthCheck lists every number series of the app', Object.keys(c0.series).length === SA_SERIES_.length, Object.keys(c0.series));
}

// ---- startFresh in DigiTrans › acme; refused in DigiTrans › finance
const fid = (name, parent) => Object.keys(G.folders).find(k => G.folders[k].name === name && (!parent || G.folders[k].parent === parent));
const dtRoot = fid('DigiTrans');
let n = 0; const folder = (name, parent) => { const k = 'ff' + (++n); G.folders[k] = { name, parent }; return k; };
const live = Object.assign({}, G.props);
{
  const own = folder('finance', dtRoot), sid0 = 'sf' + (++n); G.files[sid0] = { name: 'DigiTrans Finance', mime: 'script', parent: own };
  global.__SCRIPT = sid0; let err = null; try { startFresh(); } catch (e) { err = e; }
  check('startFresh refuses DigiTrans › finance (the app\'s own folder)', !!err && /may not be named finance/.test(err.message) && !/demo/.test(err.message), err && err.message);
  global.__SCRIPT = '';
}
const acme = folder('acme', dtRoot), sid = 'sf' + (++n); G.files[sid] = { name: 'DigiTrans Finance', mime: 'script', parent: acme };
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
check('the new system has the 14 modules on', Store.all('cfg.module_switch').filter(s => dtBool_(s.is_on)).length === 14);
reset(); log = setupAll(); check('setupAll after startFresh changes nothing', Array.isArray(log) && log.length === 0, log);
Object.keys(G.props).forEach(k => delete G.props[k]); Object.assign(G.props, live); global.__SCRIPT = ''; reset();
done();
