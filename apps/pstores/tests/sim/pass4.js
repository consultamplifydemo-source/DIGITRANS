// Pass 4 (bad input to every action): every registered action of the app is called as the DigiTrans account (never limited) with
// bad payloads: none, empty, empty strings, missing fields, negative, zero and huge numbers, words in number fields, impossible dates,
// ids that do not exist, ids of a row of another table, ids of another company's rows, lines full of bad values; and targeted cases:
// a save sent twice with the same version, an archived row. Each part runs an older suite for its data in a process of its own.
// Every call starts from the same data (what a call writes is put back after it). An answer fails the pass when it is
//  - not a clean refusal: a server error (a TypeError or any exception that is not a DtError), an error with no message, or a message
//    that shows a JavaScript value (undefined, NaN, null, [object Object], "Cannot read", "is not a function");
//  - a refusal that wrote something (a half-written save) other than the session's own last-seen time;
//  - a save that left negative stock, an unbalanced journal, or a row holding NaN, Infinity or an invalid date.
// node tests/sim/pass4.js [part]   (REPORT=1 lists every refusal message per action)
const path = require('path');
const PARTS = { p51: 'drop51.js', p53: 'drop53.js', p52: 'drop52.js', p92: 'drop92.js', p95: 'drop95.js', p23: 'drop23.js', co2: 'drop5.js', mut: 'drop5.js', mut91: 'drop91.js', mut23: 'drop23.js' };
const part = process.argv[2];
if (!part) {
  const { spawnSync } = require('child_process'); let bad = 0;
  for (const k of Object.keys(PARTS)) {
    const r = spawnSync(process.execPath, [__filename, k], { encoding: 'utf8', maxBuffer: 1 << 28, env: process.env });
    const out = (r.stdout || '') + (r.stderr || '');
    out.split('\n').filter(l => /^(PASS|FAIL) p4 |^p4 /.test(l)).forEach(l => console.log(l));
    if (r.status !== 0) { bad++; console.log('FAIL part ' + k + ' (exit ' + r.status + ')'); }
  }
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
}
process.on('beforeExit', () => {
  if (process.__p4) return; process.__p4 = true;
  process.exitCode = 0; console.error = () => {};
  const G = global.__G, cache = G.cache;
  const raw = global.apiRaw || global.api;
  let fails = 0, calls = 0;
  const check = (name, cond, extra) => { if (!cond) fails++; if (!cond || process.env.VERBOSE) console.log((cond ? 'PASS' : 'FAIL') + ' p4 ' + part + ' ' + name + (cond || extra === undefined ? '' : '  ' + String(JSON.stringify(extra)).slice(0, 500))); };
  // ---- a fresh token for the DigiTrans account
  const pin = login => { const u = Store.find('mdm.user', x => x.login === login)[0]; Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('222333', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false }) }]); Store.forget('mdm.user'); Store._memo = {}; };
  pin('digitrans.admin');
  const tok = raw('auth.signIn', { login: 'digitrans.admin', secret: '222333' }).data.token;
  const sys = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
  const coA = Store.all('mdm.company')[0].id;
  // ---- a second company with a party and an item of its own (part co2)
  let coB = null;
  if (part === 'co2') {
    const r = raw('companies.add', { legal_name: 'Beta Works Private Limited', trade_name: 'Beta Works', constitution: 'private_ltd', pan: 'AABCB1234C', state_code: '32', city: 'Kochi' }, tok);
    check('a second company is added', r.ok, r);
    coB = r.ok ? (r.data.company ? r.data.company.id : r.data.id) : null;
    if (!coB) coB = (Store.acrossCompanies(() => Store.all('mdm.company')).find(c => c.id !== coA) || {}).id;
    if (coB) {
      const sw = raw('company.switch', { id: coB }, tok); check('switch to the second company', sw.ok, sw);
      const pr = raw('parties.save', require('./lib.js').party({ name: 'Beta Vendor', phone: '9811122233' }), tok);
      check('the second company gets a vendor of its own', pr.ok, pr);
      const icat = Store.find('mdm.item_category', c => c.company_id === coB)[0];
      const ir = raw('items.save', { name: 'Beta bolt', kind: 'goods', base_uom: 'NOS', hsn_sac: '7318', tax_code_id: (Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18 && t.tax_type !== 'tds')[0] || {}).id, category_id: icat && icat.id, rate: 10 }, tok);
      check('the second company gets an item of its own', ir.ok, ir);
      raw('company.switch', { id: coA }, tok);
    }
  }
  // ---- snapshot and put back: every call starts from the same data
  const sessSheet = Config.table('cfg.session').table, txSheet = Config.table('cfg.tx_log').table;
  let saved = null, savedSS = null; const levels = [];   // snapshots nest: a check inside a case keeps the case's own
  const R = G.SS.prototype, proto = Object.getPrototypeOf(G.SS.prototype.insertSheet.call(new G.SS('x'), 'y').getRange(1, 1));
  const keep = sh => levels.forEach(L => { if (!L.saved.has(sh)) L.saved.set(sh, { data: sh.data.map(r => r ? r.slice() : r), maxR: sh.maxR, maxC: sh.maxC, fmt: Object.assign({}, sh.fmt), dv: sh.dv ? Object.assign({}, sh.dv) : sh.dv }); });
  const sv = proto.setValues, cc = proto.clearContent;
  proto.setValues = function (v) { keep(this.sh); return sv.call(this, v); };
  proto.clearContent = function () { keep(this.sh); return cc.call(this); };
  const SH = G.Sheet.prototype, shClear = SH.clear, shIns = SH.insertRowsAfter, shInsC = SH.insertColumnsAfter, shDelC = SH.deleteColumns;
  SH.clear = function () { keep(this); return shClear.call(this); };
  SH.insertRowsAfter = function (a, n) { keep(this); return shIns.call(this, a, n); };
  SH.insertColumnsAfter = function (a, n) { keep(this); return shInsC.call(this, a, n); };
  SH.deleteColumns = function (a, n) { keep(this); return shDelC.call(this, a, n); };
  const ssIns = R.insertSheet, ssDel = R.deleteSheet;
  R.insertSheet = function (n) { levels.forEach(L => { if (!L.savedSS.has(this)) L.savedSS.set(this, this.sheets.slice()); }); return ssIns.call(this, n); };
  R.deleteSheet = function (s) { levels.forEach(L => { if (!L.savedSS.has(this)) L.savedSS.set(this, this.sheets.slice()); }); return ssDel.call(this, s); };
  const resetMem = () => { Store._memo = {}; Store._known = {}; Store._tok = {}; Store._byId = {}; Store._raw = {}; Store._meta = {}; Store._warmed = {}; Store._late = {}; Store._sh = {}; Config._files = null; Auth._idx = null; if (typeof Archive !== 'undefined') Archive._memo = {}; };
  const begin = () => {
    saved = new Map(); savedSS = new Map(); levels.push({ saved, savedSS });
    return { L: levels[levels.length - 1], files: new Set(Object.keys(G.files)), folders: new Set(Object.keys(G.folders)), cache: Object.assign({}, cache), props: Object.assign({}, G.props) };
  };
  const written = () => [...saved.keys()].map(sh => sh.name).filter(n => n !== sessSheet);
  const endCall = snap => {
    saved = snap.L.saved; savedSS = snap.L.savedSS; levels.pop();
    for (const [sh, s] of saved) { sh.data = s.data; sh.maxR = s.maxR; sh.maxC = s.maxC; sh.fmt = s.fmt; sh.dv = s.dv; }
    for (const [ss, list] of savedSS) ss.sheets = list;
    Object.keys(G.files).forEach(k => { if (!snap.files.has(k)) delete G.files[k]; });
    Object.keys(G.folders).forEach(k => { if (!snap.folders.has(k)) delete G.folders[k]; });
    Object.keys(cache).forEach(k => delete cache[k]); Object.assign(cache, snap.cache);
    Object.keys(G.props).forEach(k => delete G.props[k]); Object.assign(G.props, snap.props);
    const up = levels[levels.length - 1]; saved = up ? up.saved : null; savedSS = up ? up.savedSS : null; resetMem();
  };
  // ---- what a save may never leave behind
  const sane = () => {
    const out = [];
    Store.acrossCompanies(() => {
      Store.all('purchase.stock_balance').forEach(b => { if (Number(b.qty) < -1e-9) out.push('negative stock ' + b.qty + ' of ' + b.item_id); });
      const je = {}; Store.all('fin.journal_line').forEach(l => { const k = l.journal_entry_id; je[k] = (je[k] || 0) + Number(l.debit || 0) - Number(l.credit || 0); if (!isFinite(Number(l.debit || 0)) || !isFinite(Number(l.credit || 0))) out.push('journal line not a number'); });
      Object.keys(je).forEach(k => { if (Math.abs(je[k]) > 0.005) out.push('journal ' + k + ' off by ' + je[k]); });
    });
    return out;
  };
  const BADVAL = /^(NaN|Infinity|-Infinity|Invalid Date|undefined|\[object Object\])$/;
  const colTypes = {};   // sheet name -> column name -> type
  Object.keys(Config.dd().tables).forEach(f => { const t = Config.dd().tables[f]; if (colTypes[t.table]) return; const m = {}; t.cols.forEach(c => { m[c.n] = c.t; }); colTypes[t.table] = m; });
  const badCell = (v, ty) => {
    if ((typeof v === 'number' && !isFinite(v)) || (typeof v === 'string' && BADVAL.test(v)) || (v instanceof Date && isNaN(v))) return true;
    if (v === '' || v === null || v === undefined || !ty) return false;
    if (/^(numeric|integer|smallint|bigint)/.test(ty)) return typeof v === 'number' ? Math.abs(v) >= 1e13 : (typeof v === 'string' && !/^-?\d+(\.\d+)?$/.test(v));
    if (/^(date|timestamptz)/.test(ty)) { if (v instanceof Date) return v.getFullYear() < 1900 || v.getFullYear() > 2200; if (typeof v === 'number') return true; const d = new Date(v); return isNaN(d) || d.getFullYear() < 1900 || d.getFullYear() > 2200; }
    return false;
  };
  const badCells = names => {
    const out = [];
    for (const [sh, s] of saved) {
      if (!names.includes(sh.name)) continue;
      const head = sh.data[0] || [], types = colTypes[sh.name] || {};
      sh.data.forEach((row, i) => { if (!row || i === 0) return; const old = s.data[i]; row.forEach((v, j) => { if (old && old[j] === v) return; if (badCell(v, types[head[j]])) out.push(sh.name + '!' + (i + 1) + ':' + head[j] + '=' + String(v)); }); });
    }
    return out;
  };
  const JSRX = /\bundefined\b|\bNaN\b|\[object |Cannot read|is not a function|is not defined|of null|TypeError|ReferenceError|\bnull\b/;
  const msgOf = r => (r.errors || []).map(e => e.message).join(' | ');
  // a refusal is clean when every error has a code and a plain message (a caption key or words), and it is no server error
  const cleanRefusal = r => Array.isArray(r.errors) && r.errors.length && r.errors.every(e => e && e.code !== 'server' && typeof e.message === 'string' && e.message.trim() && !JSRX.test(e.message));
  const firstFault = {};   // one line per action and kind of fault
  const report = {};
  const call = (action, payload, label, opt) => {
    const snap = begin(); let r, threw = null;
    try { r = raw(action, payload, (opt && opt.tok) || tok); } catch (e) { threw = e; }
    calls++;
    const w = written(); let fault = null;
    if (threw) fault = 'threw ' + (threw && threw.stack || threw).toString().split('\n').slice(0, 3).join(' / ');
    else if (!r || typeof r !== 'object' || typeof r.ok !== 'boolean') fault = 'not an answer ' + JSON.stringify(r);
    else if (!r.ok) {
      if (!cleanRefusal(r) && !r.mustChange) fault = 'unclean refusal: ' + JSON.stringify(r.errors);
      else if (w.length) fault = 'refused but wrote ' + w.join(', ') + ' (' + msgOf(r) + ')';
      (report[action] = report[action] || new Set()).add(msgOf(r));
    } else {
      const s = sane(); if (s.length) fault = 'saved and left: ' + s.slice(0, 3).join('; ');
      const bc = badCells(w); if (!fault && bc.length) fault = 'saved bad values: ' + bc.slice(0, 4).join('; ');
      if (!fault && opt && opt.mustRefuse) fault = 'took it: ' + opt.mustRefuse;
      if (!fault && opt && opt.noWrite && w.length) fault = 'saved with ' + opt.noWrite + ': ' + w.join(', ');
    }
    endCall(snap);
    const key = action + ' ' + (fault ? fault.slice(0, 60) : '');
    if (fault && process.env.ALL) console.log('p4 all ' + action + ' [' + label + '] ' + fault.slice(0, 200));
    if (fault && !firstFault[key]) { firstFault[key] = 1; check(action + ' [' + label + ']', false, fault + ' payload=' + String(JSON.stringify(payload)).slice(0, 300)); }
    else if (fault) fails++;
    return r;
  };
  // ---- the actions and the fields each reads
  const MAPS = ['ACTIONS', 'MASTER_ACTIONS', 'COMMON_ACTIONS', 'PURCHASE_ACTIONS', 'SOURCING_ACTIONS', 'VENDOR_PORTAL_ACTIONS', 'ADMIN_ACTIONS', 'ARCHIVE_ACTIONS', 'RECEIVING_ACTIONS', 'STOCKCOUNT_ACTIONS', 'PAYABLES_ACTIONS', 'SCORING_ACTIONS', 'REGISTER_ACTIONS', 'DEBIT_ACTIONS', 'LANDED_ACTIONS', 'JOBWORK_ACTIONS', 'ORG_ACTIONS', 'CHECK_ACTIONS', 'FREIGHT_ACTIONS', 'IMPORT_ACTIONS', 'DOC_ACTIONS', 'STOCK_ALERT_ACTIONS', 'STORES_ACTIONS', 'BATCH_ACTIONS', 'STORAGE_ACTIONS', 'COUNT_ACTIONS', 'PICK_ACTIONS', 'HELP_ACTIONS', 'ROLE_ACTIONS', 'GROUP_ACTIONS', 'BOOKS_ACTIONS', 'MSME_ACTIONS', 'QUICK_ACTIONS', 'COPY_ACTIONS', 'RESET_ACTIONS', 'SERIAL_ACTIONS', 'INDUSTRY_ACTIONS', 'PDF_ACTIONS', 'DOC_EXPIRY_ACTIONS', 'VERIFY_ACTIONS', 'STOCKREP_ACTIONS', 'HISTORY_ACTIONS', 'EXTRA_ACTIONS'];
  const specs = {};
  MAPS.forEach(m => { let o; try { o = vmGet(m); } catch (e) { o = null; } if (o) Object.keys(o).forEach(a => { if (!specs[a]) specs[a] = o[a]; }); });
  function vmGet(n) { return eval('typeof ' + n + ' !== "undefined" ? ' + n + ' : null'); }
  const SKIP = { 'auth.signOut': 'ends the session the pass uses (put back after, but nothing to test)', 'company.switch': 'tested in co2' };
  const srcOf = f => { try { return String(f); } catch (e) { return ''; } };
  const keysOf = (fn, depth, seen) => {
    const s = srcOf(fn), keys = new Set(), inner = new Set();
    (s.match(/\bp\.([A-Za-z_]\w*)/g) || []).forEach(k => keys.add(k.slice(2)));
    (s.match(/\bp\[['"]([A-Za-z_]\w*)['"]\]/g) || []).forEach(k => keys.add(k.replace(/^p\[['"]|['"]\]$/g, '')));
    (s.match(/\b(?:l|ln|line|it|row|x|q|m|g|d|a|c)\.([A-Za-z_]\w*)/g) || []).forEach(k => inner.add(k.split('.')[1]));
    if (depth > 0) (s.match(/\b(api\w+_|dt\w+_)\(p\b/g) || []).forEach(n => { n = n.split('(')[0]; if (seen.has(n)) return; seen.add(n); const f = global[n] || (function () { try { return eval(n); } catch (e) { return null; } })(); if (typeof f === 'function') { const r = keysOf(f, depth - 1, seen); r.keys.forEach(k => keys.add(k)); r.inner.forEach(k => inner.add(k)); } });
    ['length', 'push', 'map', 'forEach', 'filter', 'indexOf', 'trim', 'toString', 'slice', 'join', 'split', 'replace', 'some', 'every', 'reduce', 'concat', 'sort', 'test', 'exec', 'getTime', 'apply', 'call', 'keys'].forEach(k => { keys.delete(k); inner.delete(k); });
    return { keys, inner };
  };
  // ids to use: a table guessed from the field's name (or, for id, the action's prefix)
  const PFX = { po: 'purchase.purchase_order', requests: 'purchase.purchase_request', issues: 'purchase.purchase_request', pbills: 'purchase.supplier_bill', grn: 'purchase.goods_receipt', inspect: 'purchase.grn_line', parties: 'mdm.party', vendors: 'mdm.party', items: 'mdm.item', batches: 'purchase.stock_lot', locations: 'mdm.location', rfq: 'purchase.rfq', contracts: 'purchase.vendor_contract', quotes: 'purchase.supplier_quote', debit: 'purchase.debit_note', landed: 'purchase.landed_cost', jobwork: 'purchase.job_work_challan', counts: 'purchase.physical_count', count: 'purchase.stock_count', picks: 'purchase.pick_list', transfers: 'purchase.stock_transfer', adjust: 'purchase.inventory_adjustment', quick: 'purchase.quick_purchase', payments: 'fin.payment', users: 'mdm.user', disputes: 'purchase.bill_dispute', claims: 'purchase.quality_claim', lab: 'purchase.lab_sample', gate: 'purchase.gate_entry', returns: 'purchase.return_note', recall: 'purchase.batch_recall', departments: 'mdm.department', hsn: 'mdm.hsn_sac', approvals: 'wf.approval_step', reviews: 'purchase.vendor_review', checklists: 'mdm.item_checklist', freight: 'purchase.landed_cost', serials: 'purchase.stock_lot', vinv: 'purchase.vendor_invoice', banks: 'mdm.bank_account', numbers: 'mdm.number_series', settings: 'cfg.settings', notices: 'wf.notification', cs: 'ops.client_stock_item', kinds: 'mdm.business_category', categories: 'mdm.item_category' };
  const NAME = [[/^(po|purchaseOrder|purchase_order)(Id|_id)$/i, 'purchase.purchase_order'], [/^(request|pr|purchase_request)(Id|_id)$/i, 'purchase.purchase_request'], [/(party|vendor|client|vendorParty|vendor_party)(Id|_id)$/i, 'mdm.party'], [/^item(Id|_id)$/i, 'mdm.item'], [/^lot(Id|_id)$/i, 'purchase.stock_lot'], [/(loc|location|store|fromLoc|toLoc|place)(Id|_id)?$/i, 'mdm.location'], [/^grn(Id|_id)$/i, 'purchase.goods_receipt'], [/^(bill|pbill|supplierBill)(Id|_id)$/i, 'purchase.supplier_bill'], [/^quote(Id|_id)$/i, 'purchase.supplier_quote'], [/^rfq(Id|_id)$/i, 'purchase.rfq'], [/^contract(Id|_id)$/i, 'purchase.vendor_contract'], [/^user(Id|_id)$/i, 'mdm.user'], [/^department(Id|_id)$/i, 'mdm.department'], [/^category(Id|_id)$/i, 'mdm.item_category'], [/^poLine(Id|_id)$/i, 'purchase.po_line'], [/^grnLine(Id|_id)$/i, 'purchase.grn_line'], [/^(hsn|hsnSac|hsn_sac)(Id|_id)$/i, 'mdm.hsn_sac'], [/^count(Id|_id)$/i, 'purchase.physical_count'], [/^(pick|pickList)(Id|_id)$/i, 'purchase.pick_list'], [/^sample(Id|_id)$/i, 'purchase.lab_sample'], [/^claim(Id|_id)$/i, 'purchase.quality_claim'], [/^dispute(Id|_id)$/i, 'purchase.bill_dispute'], [/^challan(Id|_id)$/i, 'purchase.job_work_challan'], [/^vendorInvoice(Id|_id)$/i, 'purchase.vendor_invoice'], [/^bank(Account)?(Id|_id)$/i, 'mdm.bank_account']];
  const tableFor = (action, key) => { if (key === 'id' || key === 'ids') return PFX[action.split('.')[0]] || null; for (const [rx, t] of NAME) if (rx.test(key)) return t; return null; };
  const idish = k => /^(id|ids)$|(Id|_id|Ids|_ids)$/.test(k) || /^(loc|fromLoc|toLoc)$/.test(k);
  const firstId = (t, co) => { if (!t || !Config.has(t)) return null; const rows = Store.acrossCompanies(() => Store.all(t)); const r = rows.find(x => !co || x.company_id === co); return r ? r.id : null; };
  const otherTableId = firstId('mdm.user') || 'x';
  const arrKey = k => /(lines|items|rows|changes|ids|picks|lots|parts|points|contacts|banks|serials|weights|params|batches|files|docs|kinds|tiers|values|members|answers|steps|list|quotes|vendors|tracks|attributes|conversions)$/i.test(k);
  const ELEM = ['qty', 'quantity', 'rate', 'price', 'amount', 'discount', 'discount_pct', 'itemId', 'item_id', 'poLineId', 'grnLineId', 'lotId', 'lot_id', 'loc', 'uom', 'id', 'version', 'value', 'date', 'accepted', 'rejected', 'counted', 'gst_rate', 'factor', 'min', 'max'];
  const VARIANTS = [
    ['empty strings', () => ''], ['zero', () => 0], ['negative', () => -5], ['huge', () => 1e18], ['word in a number', () => 'abc'], ['impossible date', () => '2026-02-31'],
    ['date in another form', () => '31/02/2026'], ['missing id', k => idish(k) ? '00000000-0000-0000-0000-000000000000' : 'x'], ['null', () => null], ['an object', () => ({ a: 1 })], ['a list', () => [1, 2]]
  ];
  const build = (action, keys, inner, val, realIds, co) => {
    const o = {};
    keys.forEach(k => {
      if (realIds && idish(k)) { const t = tableFor(action, k), id = realIds === 'other' ? otherTableId : firstId(t, co); if (id) { o[k] = /ids$/i.test(k) ? [id] : id; return; } }
      if (arrKey(k) && !idish(k)) { const e = {}; [...new Set(ELEM.concat([...inner]))].forEach(f => { if (realIds && idish(f)) { const t = tableFor(action, f); const id = realIds === 'other' ? otherTableId : firstId(t, co); e[f] = id || val(f); } else e[f] = val(f); }); o[k] = [e]; return; }
      o[k] = val(k);
    });
    return o;
  };
  const bodyOf = x => ({ id: x.id, version: x.version, name: x.name, legal_name: x.legal_name, party_type: x.party_type, business_category_id: x.business_category_id, gstin: x.gstin, pan: x.pan,
    msme_category: x.msme_category, address: x.address, points: x.points, contact: x.contact, vendor: x.vendor || {}, isVendor: true });
  const actions = Object.keys(specs).filter(a => !SKIP[a]).sort();
  console.log('p4 ' + part + ': ' + actions.length + ' actions');
  const NOWRITE_OK = { 'counts.abc': 'works out the ABC classes of this company\'s own items, whatever place is named (the plan falls back to the first place)' };
  if (part === 'co2') {
    // ids of the second company's rows, sent from the first: each refused (not found), nothing written
    if (coB) actions.forEach(a => { const ks = keysOf(specs[a].fn, 2, new Set()); if (![...ks.keys].some(idish)) return; call(a, build(a, ks.keys, ks.inner, () => 'x', true, coB), 'another company\'s ids', NOWRITE_OK[a] ? null : { noWrite: 'another company\'s ids' }); });
    // and the same ids through every record screen's get: nothing of the second company comes back
    const bParty = firstId('mdm.party', coB), bItem = firstId('mdm.item', coB);
    [['parties.get', { id: bParty }], ['items.get', { id: bItem }], ['history.get', { table: 'mdm.party', id: bParty }], ['stock.list', { itemId: bItem }]].forEach(([a, p]) => {
      const r = call(a, p, 'another company\'s record');
      check(a + ': another company\'s record does not come back', !r.ok || !JSON.stringify(r.data).includes('Beta'), r.ok ? JSON.stringify(r.data).slice(0, 200) : r);
    });
  } else if (part === 'mut' || part === 'mut91' || part === 'mut23') {
    // ---- every field of a real save, one at a time: taken away, empty, negative, zero, huge, a word, an impossible date, null,
    // an object, a list, an id that does not exist. A quantity, amount or rate that is negative, huge or a word, a quantity of 0, an
    // id that does not exist and an impossible date must be refused; anything else may be taken, but must leave nothing bad behind.
    const MV = [['taken away', undefined], ['empty', ''], ['negative', -5], ['zero', 0], ['huge', 1e18], ['a word', 'abc'], ['impossible date', '2026-02-31'], ['other date form', '31/02/2026'], ['null', null], ['an object', { a: 1 }], ['a list', [1, 2]], ['missing id', '00000000-0000-0000-0000-000000000000']];
    const isNum = k => /^(qty|amount|rate|unit_cost|price|quantity|freight|estRate)$/.test(k), isId = k => /(Id|_id)$/.test(k), isDate = k => /(date|_on|needed_by)$/.test(k);
    const must = (k, lbl) => (isNum(k) && ['negative', 'huge', 'a word'].indexOf(lbl) >= 0) || (/^(qty|quantity)$/.test(k) && lbl === 'zero') || (isId(k) && lbl === 'missing id') || (isDate(k) && ['impossible date', 'other date form', 'a word'].indexOf(lbl) >= 0);
    const mutate = (action, base, name, as) => {
      const snap = begin(); let r0; try { r0 = raw(action, base(), as || tok); } finally { endCall(snap); }
      if (!r0 || !r0.ok) { console.log('p4 ' + part + ' baseline ' + name + ' not taken: ' + msgOf(r0 || {})); check(name + ': the real save is taken', false, r0); return; }
      calls++;
      const b0 = base(), paths = [];
      Object.keys(b0).forEach(k => { if (Array.isArray(b0[k]) && b0[k][0] && typeof b0[k][0] === 'object') Object.keys(b0[k][0]).forEach(f => paths.push([k, 0, f])); else paths.push([k]); });
      console.log('p4 ' + part + ' ' + name + ': ' + paths.length + ' fields');
      paths.forEach(pth => MV.forEach(([lbl, v]) => {
        const b = base(); let o = b; for (let i = 0; i < pth.length - 1; i++) o = o[pth[i]];
        const k = pth[pth.length - 1]; if (v === undefined) delete o[k]; else o[k] = v;
        call(action, b, name + ' ' + pth.join('.') + ' ' + lbl, Object.assign({ tok: as || tok }, must(k, lbl) ? { mustRefuse: pth.join('.') + ' ' + lbl } : {}));
      }));
    };
    const first = (t, fn) => Store.find(t, fn)[0];
    if (part === 'mut23') {
      const u = l => Store.find('mdm.user', x => x.login === l)[0];
      const st = require('./lib.js').addUser(tok, 'Pass Four Staff', 'p4staff@demo.in', ['STAFF']);
      mutate('quick.save', () => ({ kind: 'spot', approverId: u('deepa23@demo.in').id, purposeKind: 'repair', assetNote: 'Site generator', reason: 'Tyre burst', lines: [{ description: 'Fan belt for the pump', uom: 'NOS', qty: 1, estRate: 900 }] }), 'spot buy', st);
    }
    const item = first('mdm.item', i => i.status === 'active' && dtBool_(i.is_stocked) && i.tax_status === 'verified' && !Stock.lotted(i));
    const vendor = first('mdm.party', x => x.status !== 'inactive' && x.verification === 'verified' && Store.find('mdm.vendor', v => v.party_id === x.id && ['active', 'approved'].indexOf(v.status || 'active') >= 0).length);
    const main = dtMainStore_(sys), other = first('mdm.location', l => l.id !== main && l.status !== 'inactive' && Stock.usable(l));
    const bal = item && Store.find('purchase.stock_balance', b => b.item_id === item.id && Number(b.on_hand) > 3)[0];
    if (item) mutate('requests.save', () => ({ reason: 'Bolts for line 2', needed_by: '2027-01-10', lines: [{ item_id: item.id, qty: 5 }] }), 'request');
    if (item && vendor) mutate('po.save', () => ({ vendorPartyId: vendor.id, quotes_note: 'Only one maker nearby', lines: [{ item_id: item.id, qty: 2, rate: 50 }] }), 'order');
    const fresh = first('mdm.item', i => i.status === 'active' && dtBool_(i.is_stocked) && !Stock.lotted(i) && !Store.find('purchase.stock_ledger', l => l.item_id === i.id).length);
    if (fresh) mutate('items.opening', () => ({ id: fresh.id, qty: 5, unit_cost: 40 }), 'opening stock');
    else {   // an item made in the check, with no movements yet
      const snap = begin();
      try {
        const g18b = (Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18 && t.tax_type !== 'tds')[0] || {}).id;
        const ni = raw('items.save', { name: 'Washer M10', kind: 'goods', base_uom: 'NOS', hsn_sac: '7318', tax_code_id: g18b }, tok);
        if (ni.ok) mutate('items.opening', () => ({ id: ni.data.item.id, qty: 5, unit_cost: 40 }), 'opening stock'); else console.log('p4 ' + part + ' opening stock: no item made ' + msgOf(ni));
      } finally { endCall(snap); }
    }
    if (bal) mutate('adjust.save', () => ({ note: 'Crushed', lines: [{ item_id: item.id, location_id: bal.location_id, direction: 'out', qty: 1, reason: 'damaged' }] }), 'adjustment');
    if (bal && other) mutate('transfers.save', () => ({ kind: 'in_branch', from_location_id: bal.location_id, to_location_id: other.id, lines: [{ item_id: item.id, qty: 1 }] }), 'move stock');
    const po = first('purchase.purchase_order', o => ['approved', 'part_received'].indexOf(o.status) >= 0 && dtPoLines_(o.id).some(l => dtToReceive_(l) > 1 && (Store.get('mdm.item', l.item_id) || {}).kind !== 'service' && !Stock.lotted(Store.get('mdm.item', l.item_id))));
    const pl = po && dtPoLines_(po.id).find(l => dtToReceive_(l) > 1);
    if (pl) mutate('grn.create', () => ({ poId: po.id, vendor_challan_no: 'DC-1', lines: [{ poLineId: pl.id, qty: 1 }] }), 'receive');
    const iss = raw('issues.pending', {}, tok); const ir = iss.ok && iss.data.find(r => r.lines.some(l => l.canGive >= 1 && !l.batch));
    const il = ir && ir.lines.find(l => l.canGive >= 1 && !l.batch);
    if (il) mutate('issues.create', () => ({ requestId: ir.id, lines: [{ lineId: il.lineId, qty: 1 }] }), 'give from store');
    const ob = Store.find('fin.open_item', o => o.side === 'payable' && Number(o.balance) > 10)[0];
    if (ob) mutate('payments.create', () => ({ partyId: ob.party_id, amount: 10, mode: 'neft_rtgs', instrument_no: 'UTR77', billIds: [ob.id] }), 'vendor payment');
    const pb = first('purchase.supplier_bill', b => b.status === 'posted'), pbl = pb && first('purchase.bill_line', l => l.supplier_bill_id === pb.id);
    if (pbl) mutate('debit.save', () => ({ supplier_bill_id: pb.id, reason_kind: 'rate_difference', note: 'Agreed less', lines: [{ poLineId: pbl.po_line_id, qty: 1, rate: 1 }] }), 'debit note');
    const g18 = (Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18 && t.tax_type !== 'tds')[0] || {}).id, icat = first('mdm.item_category', () => true);
    mutate('items.save', () => ({ name: 'Hex nut M' + Math.floor(Math.random() * 1e6), kind: 'goods', base_uom: 'NOS', hsn_sac: '9617',   // a code with no checked rate, so the rate sent is the one used
      tax_code_id: g18, item_category_id: icat && icat.id, reorder_level: 5, max_stock: 50 }), 'new item');
    mutate('parties.save', () => require('./lib.js').party({ name: 'Fresh Vendor ' + Math.floor(Math.random() * 1e6), phone: '98' + String(Math.floor(1e7 + Math.random() * 8e7)) }), 'new party');
    // a supplier bill on goods received in the same check
    if (pl) {
      const snap = begin();
      try {
        const keeper = Store.find('mdm.user', u => u.login === 'chandran@demo.in' || u.login === 'kumar@demo.in')[0];
        let ktok = tok; if (keeper) { pin(keeper.login); ktok = raw('auth.signIn', { login: keeper.login, secret: '222333' }).data.token; }
        const g = raw('grn.create', { poId: po.id, lines: [{ poLineId: pl.id, qty: 1 }] }, ktok);
        if (g.ok) { const gl = Store.find('purchase.grn_line', l => l.po_line_id === pl.id && l.inspection === 'pending').pop(); if (gl) { const ins = raw('inspect.save', { id: gl.id, version: gl.version, accepted: Number(gl.received_qty), rejected: 0 }, tok); if (!ins.ok) console.log('p4 ' + part + ' inspect for the bill: ' + msgOf(ins)); resetMem(); } }
        const accepted = g.ok && Number((Store.get('purchase.po_line', pl.id) || {}).accepted_qty) > Number(pl.accepted_qty || 0);
        if (accepted) mutate('pbills.create', () => ({ poId: po.id, vendor_bill_no: 'VB-' + Math.floor(Math.random() * 1e6), vendor_bill_date: '2026-12-10', lines: [{ poLineId: pl.id, qty: 1, rate: Number(pl.rate) }] }), 'supplier bill');
        else console.log('p4 ' + part + ' supplier bill: the receipt waits for inspection, not tried ' + msgOf(g));
      } finally { endCall(snap); }
    }
  } else {
    actions.forEach(a => {
      const spec = specs[a], ks = keysOf(spec.fn, 2, new Set());
      call(a, undefined, 'no payload'); call(a, {}, 'empty payload');
      VARIANTS.forEach(([label, val]) => call(a, build(a, ks.keys, ks.inner, val, false), label));
      if ([...ks.keys].some(idish)) {
        ['negative', 'word in a number', 'impossible date', 'empty strings', 'huge'].forEach(lbl => { const val = VARIANTS.find(v => v[0] === lbl)[1]; call(a, build(a, ks.keys, ks.inner, val, true), 'real ids, ' + lbl); });
        call(a, build(a, ks.keys, ks.inner, () => 1, 'other'), 'ids of a row of another table');
      }
    });
    // ---- targeted: a save sent twice with the same version (the second is refused as changed by someone else)
    const twice = (action, payloadOf, name) => {
      const snap = begin(); let r1, r2;
      try { r1 = raw(action, payloadOf(), tok); r2 = raw(action, payloadOf(), tok); } finally { endCall(snap); }
      check(name + ': the first save goes through', r1 && r1.ok, r1);
      check(name + ': the same save again on the old version is refused as changed', r2 && !r2.ok && r2.errors.some(e => e.code === 'changed'), r2);
    };
    const pt = Store.find('mdm.party', x => !x.deleted_at)[0];
    if (pt) { const g = raw('parties.get', { id: pt.id, noLookups: true }, tok).data; if (g && g.party) { const body = () => { const b = bodyOf(JSON.parse(JSON.stringify(g.party))); b.address = Object.assign({}, b.address, { city: 'Thrissur ' + Math.random().toString(36).slice(2, 6) }); return b; }; twice('parties.save', body, 'party'); } }
    const st = Store.find('cfg.settings', x => x.key === 'purchase.min_quotes')[0];
    if (st) twice('settings.save', () => ({ key: st.key, value: String(Number(st.value || 2) + 1), version: st.version }), 'setting');
    const dl = raw('departments.list', {}, tok), d0 = dl.ok && dl.data.departments[0];
    if (d0) twice('departments.save', () => ({ code: d0.code, version: d0.version, approval: d0.approval === 'never' ? 'always' : 'never', above: d0.above, head: d0.head, categories: d0.categories, nonCatalogue: d0.nonCatalogue }), 'department');
    // ---- targeted: an archived party cannot be changed until it is brought back, and the refusal writes nothing
    {
      const snap0 = begin();
      try {
        const cat = Store.all('mdm.business_category')[0], st = Store.all('mdm.company')[0].state_id;
        void cat; void st; const np = raw('parties.save', require('./lib.js').party({ name: 'Old Supplier Co', phone: '9811199988' }), tok);
        const id = np.ok && np.data.party && np.data.party.id;
        if (id) { const row = Store.get('mdm.party', id); Store.apply('mdm.party', [], [{ id, row: Object.assign({}, row, { status: 'inactive' }) }]); Store.forget('mdm.party'); Store.find('mdm.vendor', v => v.party_id === id).forEach(v => { Store.apply('mdm.vendor', [], [{ id: v.id, row: Object.assign({}, v, { status: 'inactive' }) }]); }); Store.forget('mdm.vendor'); resetMem(); }
        const ar = id ? raw('archive.record', { table: 'mdm.party', id, reason: 'Not used' }, tok) : null;
        check('a party set inactive can be archived', ar && ar.ok, ar || np);
        if (ar && ar.ok) {
          resetMem();
          const g = raw('parties.get', { id, noLookups: true, archived: true }, tok);
          check('the archived party still opens', g.ok && g.data.party, g);
          const r = call('parties.save', Object.assign(bodyOf(g.data.party), { address: Object.assign({}, g.data.party.address, { city: 'Elsewhere' }) }), 'an archived party');
          check('an archived party is refused until it is brought back', r && !r.ok && r.errors.some(e => e.code === 'archived'), r);
        }
      } finally { endCall(snap0); }
    }
  }
  // ---- after it all: the data is as it was (every call put back), books and stock still sound
  const s = sane(); check('books and stock still sound after ' + calls + ' calls', !s.length, s);
  if (process.env.REPORT) Object.keys(report).sort().forEach(a => console.log('p4 msg ' + a + ': ' + [...report[a]].slice(0, 6).join(' || ')));
  console.log('p4 ' + part + ': ' + calls + ' calls, ' + fails + ' faults');
  process.exit(fails ? 1 : 0);
});
require(path.join(__dirname, PARTS[part]));
