// Pass 10: the live dtstores install runs the code of commit 70b8238 with dictionary pstores-1.0. This proves that such a system, with
// data in it, upgrades to this code with setupAll: it runs to the end, a second run changes nothing, no row is lost and no value moves,
// the new captions (pstores-1.1, 1.2) arrive with their Hindi and Malayalam, every setting, series, role, right and other seed of a fresh
// install is there, and the work goes on: on each upgraded system new people buy, receive, bill, pay, move and count, spot-buy, every
// report runs, the jobs run clean, the books, stock and edit-log chain stay whole across the upgrade.
// The data: pass 6's month (request to pay) and pass 7's stores (it stops where 70b8238 let a half box in), drop52 (gate, checks, lab,
// day-end count), drop53 (TDS, debit notes, landed cost, job work), drop92 (batches), drop94 (counts), drop95 (pick lists) and drop23
// (spot and emergency buys), each run on the 70b8238 code (tests/sim/legacy/p70b8238/src, its server files as they were) in its own
// process and written out (DT_DUMP, state.js). Last, pass6 and pass7 run whole on a system installed at 70b8238 and upgraded
// (DT_UPGRADE_FROM, run.js).
const { check, signInAs, addUser, party, done, approvePending, G } = require('./lib.js');   // a fresh install of this code: the seeds to compare with
const state = require('./state.js');
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const OLD = path.join(__dirname, 'legacy/p70b8238/src');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-upgradepass-'));
const B36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const gstin = (st, pan) => { const g = st + pan + '1Z'; let s = 0; for (let i = 0; i < 14; i++) { const p = B36.indexOf(g.charAt(i)) * (i % 2 ? 2 : 1); s += Math.floor(p / 36) + p % 36; } return g + B36.charAt((36 - s % 36) % 36); };

// ---- what a fresh install of this code seeds (rows written by setupAll: tx_id 'setup'), each by its natural key
const SKIP_SEED = /^(files|session|tx_log|audit_log|job_state|company|branch|company_profile)$/;   // the company's own name and branch are the data's
function seedKeys(onlySetup) {
  const byId = {};
  const tabs = {};
  Object.values(G.files).forEach(f => f.ss && f.ss.sheets.forEach(s => { if (!/^dd_|^README$|^checks$|^Sheet1$/.test(s.name)) tabs[f.name.replace(/^[a-z0-9]+_/, '') + '.' + s.name] = s; }));
  const rows = s => { const h = s.data[0] || []; return s.data.slice(1).filter(r => r && r.some(v => v !== '' && v != null)).map(r => Object.fromEntries(h.map((c, i) => [c, r[i]]))); };
  Object.keys(tabs).forEach(k => rows(tabs[k]).forEach(r => { byId[r.id] = r; }));
  const name = id => { const r = byId[id]; return r ? (r.code || r.key || r.login || r.name || r.document_type || r.module_code || '?') : ''; };
  const keyOf = (tab, r) => {
    const t = tab.split('.').pop();
    if (t === 'role_permission') return name(r.role_id) + '>' + name(r.permission_id);
    if (t === 'authority_rule') return name(r.transaction_type_id) + '|' + r.authority_level + '|' + r.role_code;
    if (t === 'profile_module') return r.profile_code + '|' + r.module_code;
    if (t === 'ui_text') return r.key;
    if (t === 'ui_action') return r.action;
    if (t === 'number_series') return r.document_type;
    for (const c of ['key', 'code', 'login', 'document_type', 'module_code', 'action', 'name', 'legal_name', 'profile_code']) if (r[c] !== undefined && r[c] !== '') return c + '=' + r[c];
    return null;
  };
  const out = {};
  Object.keys(tabs).forEach(tab => {
    if (SKIP_SEED.test(tab.split('.').pop())) return;
    rows(tabs[tab]).forEach(r => { if (onlySetup && r.tx_id !== 'setup') return; if (r.deleted_at) return; const k = keyOf(tab, r); (out[tab] = out[tab] || []).push(k === null ? '#' : k); });
  });
  return out;
}
const freshSeeds = seedKeys(true);
const uiText = () => Object.fromEntries(Store.all('cfg.ui_text').map(r => [r.key, [r.en, r.hi, r.ml]]));
const freshText = uiText();
const appKeys = Object.keys(freshText).filter(k => /^app\./.test(k));
check('a fresh install has the app. captions of pstores-1.1 and 1.2 (app.award_early, app.name_on_bills …)', ['app.award_early', 'app.name_on_bills', 'app.wait_verify', 'app.features'].every(k => freshText[k]), appKeys);

// ---- a whole-Drive snapshot: every tab's header and rows (dates as text)
const cell = v => v instanceof Date ? v.toISOString() : v === null || v === undefined ? '' : String(v);
function snapshot() {
  const out = {};
  Object.values(G.files).forEach(f => f.ss && f.ss.sheets.forEach(s => { out[f.name + '.' + s.name] = s.data.map(r => (r || []).map(cell)); }));
  return out;
}
const CATALOGUE = /^pstores_config\.(dd_.*|README|checks|ui_text|ui_action|module|profile_module)$/;
/** Every row of before (by its id, else by its place) is still there after with the same value in every column of the same name. */
function compare(before, after) {
  const lost = [], moved = [], gone = [];
  Object.keys(before).forEach(tab => {
    if (CATALOGUE.test(tab)) return;
    const b = before[tab], a = after[tab];
    if (!a) { if (b.length > 1) gone.push(tab); return; }
    const hb = b[0] || [], ha = a[0] || [], idB = hb.indexOf('id'), idA = ha.indexOf('id');
    const missingCols = hb.filter(c => c && ha.indexOf(c) < 0);
    if (missingCols.length) { lost.push(tab + ' columns ' + missingCols.join(',')); return; }
    const byId = {}; if (idA >= 0) a.slice(1).forEach(r => { if (r[idA]) byId[r[idA]] = r; });
    b.slice(1).forEach((r, i) => {
      if (!r.some(v => v !== '')) return;
      const r2 = idB >= 0 && r[idB] ? byId[r[idB]] : a[i + 1];
      if (!r2) { lost.push(tab + ' ' + (r[idB] || 'row ' + (i + 2))); return; }
      const diff = hb.filter((c, j) => c && (r[j] === undefined ? '' : r[j]) !== (r2[ha.indexOf(c)] === undefined ? '' : r2[ha.indexOf(c)]));
      // setupAll's seed step 25 gives a job designation with no line the usual one once the chart has a top (it does so on every
      // run, whatever the version): an empty reports_to filled, with the row's version and stamps
      if (/\.designation$/.test(tab) && diff.length && diff.every(c => /^(reports_to_designation_id|version|updated_at|updated_by|tx_id)$/.test(c)) && r[hb.indexOf('reports_to_designation_id')] === '') return;
      diff.forEach(c => { const j = hb.indexOf(c); moved.push(tab + '.' + c + ' ' + (r[idB] || i) + ': ' + String(r[j]).slice(0, 40) + ' → ' + String(r2[ha.indexOf(c)]).slice(0, 40)); });
    });
  });
  return { lost, moved, gone };
}

/** setupAll until it finishes, as the owner runs it again after each stop at the time limit. slow: the first run takes 5 s a tick of
 *  the clock, so it stops near Google's 6-minute limit part-way through the tabs, as it may on the live system. */
function runSetup(slow) {
  const log = [];
  for (let n = 0; n < 6; n++) {
    state.fresh();
    const now = Date.now; let k = 0; if (slow && n === 0) Date.now = () => now() + (k++) * 5000;
    try { return log.concat(setupAll()); } catch (e) { if (!/Time limit near/.test(e.message)) throw e; log.push('(stopped: ' + e.message.slice(0, 60) + ')'); } finally { Date.now = now; }
  }
  throw new Error('setupAll did not finish in 6 runs');
}

/** Sign the DigiTrans account in with a known PIN (the data's own PIN is the suite's): its hash written as a sign-in change would. */
function dtToken() {
  const u = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0], salt = dtRandomToken_();
  Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('864213', salt), pin_salt: salt, must_change_secret: false, failed_attempts: 0, locked_until: '' }) }]);
  state.fresh();
  return signInAs('digitrans.admin', '864213', '864213');
}

/** Work on the upgraded data, as people would the morning after. Returns the problems met. */
function carryOn(tag) {
  const dt = dtToken(), co = Store.all('mdm.company')[0], sfx = tag.replace(/\W/g, '').slice(0, 6).toLowerCase();
  const mk = (n, role) => addUser(dt, n + ' ' + tag, n.toLowerCase() + '.' + sfx + '@upg.in', [role]);
  const sup = mk('Sup', 'CLIENT_SUPER'), pex = mk('Buyer', 'PURCHASE_EXEC'), smgr = mk('Smgr', 'STORE_MGR'), store = mk('Store', 'STOREKEEPER'), store2 = mk('Store2', 'STOREKEEPER'),
    acct = mk('Acct', 'ACCOUNTANT'), accMgr = mk('Accmgr', 'ACC_MGR'), owner = mk('Owner', 'OWNER'), prod = mk('Prod', 'PROD_SUP');
  const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); if (!s) return; if (s.value !== value) ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
  // the company may have no PAN or GSTIN yet in a suite's data: Accounts' bills need the head office's state
  const c = ok(api('company.get', {}, sup), 'c');
  if (!c.pan) ok(api('company.save', Object.assign({}, c, { legal_name: c.legal_name || 'Upgrade Test Pvt Ltd', pan: 'AAACU1010K', constitution: c.constitution || 'private_ltd' }), sup), 'pan');
  const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
  if (!home.gstin) ok(api('branches.save', Object.assign({}, home, { gstin: gstin('32', Store.all('mdm.company')[0].pan ? 'AAACU1010K' : 'AAACU1010K'), branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'gstin');
  setS('purchase.gate_entry_required', 'no'); setS('purchase.payment_mode', 'pay_here');
  const taxes = ok(api('items.get', {}, dt), 'tx').taxes, tax = n => taxes.find(t => t.rate === n).id;
  const item = ok(api('items.save', { name: 'Upgrade bolt ' + tag, hsn_sac: '7318', tax_code_id: tax(18), base_uom: 'NOS', kind: 'goods' }, dt), 'item').item;
  ok(api('items.verifyTax', { id: item.id, version: Store.get('mdm.item', item.id).version }, acct), 'verify item');
  const pan = ('AAACV' + String(1000 + Math.floor(Math.random() * 8999)) + 'K');
  const v = ok(api('parties.save', party({ name: 'Upgrade Metals ' + tag, party_type: 'company', gstin: gstin('32', pan), pan, phone: '98' + String(10000000 + Math.floor(Math.random() * 89999999)) }), pex), 'vendor').party;
  ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'verify vendor');
  // request, approval, order, approval, receipt, bill, payment
  const rq = ok(api('requests.save', { reason: 'Maintenance after the upgrade', submit: true, lines: [{ item_id: item.id, qty: 10, rate: 100 }] }, prod), 'request').request;
  approvePending(rq.id);
  let o = ok(api('po.save', { vendorPartyId: v.id, quotes_note: 'Usual vendor', submit: true, lines: [{ item_id: item.id, qty: 10, rate: 100 }] }, pex), 'po').order;
  if (o.status === 'awaiting_approval') approvePending(o.id);
  o = ok(api('po.get', { id: o.id }, pex), 'po get').order;
  check(tag + ': a new order is approved on the upgraded system', o.status === 'approved', o.status);
  const g = ok(api('grn.create', { poId: o.id, lines: [{ poLineId: o.lines[0].id, qty: 10 }] }, store), 'grn');
  const insp = Store.find('purchase.grn_line', l => l.goods_receipt_id === (g.receipt || g).id && l.inspection_status === 'pending');
  const b = ok(api('pbills.create', { poId: o.id, vendor_bill_no: 'UPG-' + sfx, vendor_bill_date: dtYmd_(dtDay_()), vendor_gstin: gstin('32', pan), lines: [{ poLineId: o.lines[0].id, qty: 10, rate: 100 }] }, acct), 'bill');
  const bill = Store.find('purchase.supplier_bill', x => x.vendor_bill_no === 'UPG-' + sfx)[0];
  check(tag + ': its bill posts (₹1,180 with GST)', bill && bill.status === 'posted' && Math.abs(Number(bill.total_value) - 1180) < 0.01, bill && [bill.status, bill.total_value, insp.length]);
  const bank = Store.find('mdm.bank_account', x => x.account_kind !== 'cash')[0];
  const pay = api('payments.create', { partyId: v.id, amount: 1180, mode: 'neft_rtgs', instrument_no: 'UTR-UPG-' + sfx, payment_date: dtYmd_(dtDay_()), bank_account_id: bank.id }, acct);
  check(tag + ': and is paid', pay.ok && Store.find('fin.open_item', x => x.document_no && x.party_id === v.id && x.kind !== 'payment').every(x => Math.abs(Number(x.balance)) < 0.01), pay.errors || pay);
  // stores: an adjustment, a count of the new item, a spot buy
  const main = dtDefaultLoc_(Jobs.sysUser());
  const adj = api('adjust.save', { note: 'Two found after the upgrade', lines: [{ item_id: item.id, location_id: main, direction: 'in', qty: 2, reason: 'found', unit_cost: 100 }] }, store);
  const adjRow = adj.ok && Store.find('purchase.inventory_adjustment', x => x.note === 'Two found after the upgrade')[0];
  if (adjRow && adjRow.status !== 'posted') approvePending(adjRow.id);
  check(tag + ': an adjustment of goods found posts (through Approvals when above the limit)', adjRow && Store.get('purchase.inventory_adjustment', adjRow.id).status === 'posted', adj.errors || Store.get('purchase.inventory_adjustment', adjRow.id).status);
  let cnt = api('counts.start', { kind: 'cycle_count', location_id: main, item_ids: [item.id] }, store);
  if (cnt.ok) {
    let cc = cnt.data;
    cc = ok(api('counts.save', { id: cc.id, lines: cc.lines.map(l => ({ id: l.id, qty: l.placeId === main ? 12 : 0 })) }, store), 'counted');
    cc = ok(api('counts.submit', { id: cc.id, version: cc.version }, store), 'submit');
    const rv = ok(api('counts.get', { id: cc.id }, smgr), 'review');
    cnt = api('counts.close', { id: cc.id, version: rv.version, note: 'All there' }, smgr);
  }
  const bal = Store.find('purchase.stock_balance', x => x.item_id === item.id).reduce((s, x) => s + Number(x.on_hand || 0), 0);
  check(tag + ': a stock count of the 12 bolts (10 received, 2 found) closes with nothing to adjust', cnt.ok && cnt.data.status === 'closed' && bal === 12, [cnt.errors || cnt.data.status, bal]);
  const qs = api('quick.save', { kind: 'spot', approverId: Store.find('mdm.user', x => x.login === 'owner.' + sfx + '@upg.in')[0].id, purposeKind: 'safety', reason: 'Lock after the upgrade', lines: [{ description: 'Padlock', uom: 'NOS', qty: 1, estRate: 300 }] }, pex);
  check(tag + ': a spot buy is asked', qs.ok, qs.errors);
  // every report runs as the DigiTrans account
  const L = ok(api('registers.list', {}, dt), 'reg list').registers, bad = [];
  L.forEach(x => { const r = api('registers.run', { id: x.id, from: dtYmd_(dtAddDays_(dtDay_(), -400)) }, dt); if (!r.ok) bad.push(x.id + ': ' + JSON.stringify(r.errors).slice(0, 120)); });
  check(tag + ': every one of the ' + L.length + ' reports runs on the upgraded data', bad.length === 0 && L.length > 30, bad);
  // the jobs
  const was = Store.all('cfg.job_state').length;
  jobDispatcher(); jobHourly(); jobNightly();
  state.fresh();
  const failed = Store.all('cfg.job_state').filter(j => /^failed/.test(j.last_result)).map(j => j.job + ': ' + j.last_result);
  check(tag + ': the 15-minute, hourly and nightly jobs run with every step ok', failed.length === 0 && Store.all('cfg.job_state').length > was - 1, failed);
  const integ = dtIntegrityCheck_(Jobs.sysUser());
  check(tag + ': the integrity check is clean after the upgrade and the new work', integ && integ.issues === 0, integ);
  const ch = dtAuditChain_(true);
  check(tag + ': the edit-log chain runs whole across the upgrade', ch.valid, ch);
}

// ---- 1. each data set on the 70b8238 code
const SETS = ['pass6', 'pass7', 'drop52', 'drop53', 'drop92', 'drop94', 'drop95', 'drop23'];
for (const set of SETS) {
  const file = path.join(TMP, set + '.json');
  const r = spawnSync(process.execPath, [path.join(__dirname, set + '.js')], { cwd: path.join(__dirname, '../..'), encoding: 'utf8', maxBuffer: 64 << 20,
    env: Object.assign({}, process.env, { DT_SRC: OLD, DT_SRC_OLD: '1', DT_DUMP: file, DT_UPGRADE_FROM: '' }) });
  if (!fs.existsSync(file)) { check(set + ' ran on the 70b8238 code and left its data', false, (r.stderr || r.stdout || '').slice(-600)); continue; }
  console.log('--- ' + set + ' on 70b8238: exit ' + r.status + ' (checks of faults fixed since then fail there: ' + ((r.stdout || '').match(/^FAIL/mg) || []).length + ')');

  // ---- 2. this code pushed onto it, setupAll
  state.restore(G, file); state.fresh();
  check(set + ': the system is at pstores-1.0 before', G.props.DD_VERSION === 'pstores-1.0', G.props.DD_VERSION);
  // the new code is pushed and in use before the owner runs setupAll: people sign in and work, the new captions fall back to English
  { const t = dtToken(), me = api('me', {}, t), po = api('po.list', {}, t), tx = api('ui.texts', { lang: 'ml' });
    check(set + ': before setupAll the new code already serves sign-in, Home, lists and the captions', me.ok && me.data.tiles.length > 10 && po.ok && tx.ok, [me.errors, po.errors, tx.errors]); }
  state.fresh();
  const before = snapshot(), rowsBefore = Store.all('fin.journal_line').length + Store.all('purchase.stock_ledger').length;
  let log;
  const slow = set === 'drop52';
  try { log = runSetup(slow); } catch (e) { check(set + ': setupAll runs to the end', false, e.stack); continue; }
  if (slow) check(set + ': setupAll stopped near the time limit part-way, and the next run carried on to the end', log.some(l => /^\(stopped: Time limit near: run setupAll again/.test(l)) && G.props.SETUP_TABS === DT.DD_VERSION + '|all', log);
  check(set + ': setupAll runs to the end and brings the dictionary to ' + DT.DD_VERSION, (slow || log.indexOf('Dictionary updated to ' + DT.DD_VERSION) >= 0) && G.props.DD_VERSION === DT.DD_VERSION, log);
  check(set + ': only the two tabs of 1.3 (dashboards) are added, and only parties and items gain a column (1.5: who changed what is verified)', !log.some(l => /^(Tab |Columns updated|Created file)/.test(l) && !/^(Tab (mdm\.user_widget|cfg\.dashboard_widget|mdm\.party)|Columns updated: mdm\.(party|item))$/.test(l)), log);
  const after = snapshot(), cmp = compare(before, after);
  check(set + ': no row lost, no tab gone, no value moved in any data tab', cmp.lost.length === 0 && cmp.gone.length === 0 && cmp.moved.length === 0, cmp);
  // ---- 3. a second run changes nothing
  const log2 = runSetup();
  check(set + ': setupAll again: an empty log and not a cell changed', log2.length === 0 && JSON.stringify(snapshot()) === JSON.stringify(after), log2);
  // ---- 4. the new captions, and every seed of a fresh install
  const txt = uiText();
  const capsOff = appKeys.filter(k => !txt[k] || !txt[k][1] || !txt[k][2] || txt[k].join('|') !== freshText[k].join('|'));
  check(set + ': the ' + appKeys.length + ' app. captions are there in English, Hindi and Malayalam', capsOff.length === 0, capsOff);
  const textOff = Object.keys(freshText).filter(k => !txt[k] || txt[k].join('|') !== freshText[k].join('|'));
  check(set + ': every caption is as a fresh install has it', textOff.length === 0, textOff.slice(0, 20));
  const have = seedKeys(false), missing = [];
  Object.keys(freshSeeds).forEach(tab => {
    const h = {}; (have[tab] || []).forEach(k => { h[k] = (h[k] || 0) + 1; });
    const f = {}; freshSeeds[tab].forEach(k => { f[k] = (f[k] || 0) + 1; });
    Object.keys(f).forEach(k => { if ((h[k] || 0) < (k === '#' ? 1 : 1)) missing.push(tab + ': ' + k); });
  });
  check(set + ': every setting, number series, ledger, role, right and other seed of a fresh install is there', missing.length === 0, missing.slice(0, 30));
  check(set + ': the books and the stock ledger kept every row', Store.all('fin.journal_line').length + Store.all('purchase.stock_ledger').length === rowsBefore);
  // ---- 5. the work goes on
  try { carryOn(set); } catch (e) { check(set + ': work goes on on the upgraded data', false, e.stack); }
}

// ---- 6. whole suites on a system installed at 70b8238 and upgraded
['pass6', 'pass7'].forEach(set => {
  const r = spawnSync(process.execPath, [path.join(__dirname, set + '.js')], { cwd: path.join(__dirname, '../..'), encoding: 'utf8', maxBuffer: 64 << 20, env: Object.assign({}, process.env, { DT_UPGRADE_FROM: OLD, DT_SRC: '', DT_SRC_OLD: '', DT_DUMP: '' }) });
  check(set + ' passes whole on a system installed at 70b8238 and upgraded', r.status === 0 && /installed the older code/.test(r.stdout) && /ALL PASSED/.test(r.stdout), (r.stdout || '').split('\n').filter(l => /^FAIL|Error/.test(l)).slice(0, 8).concat([(r.stderr || '').slice(-400)]));
});
try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { }
done();
