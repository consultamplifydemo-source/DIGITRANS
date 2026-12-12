// Pass 5 (rights and what each role sees). Each part runs an older suite for its data in a process of its own, then:
//  crawl parts (c51, c52, c53, c92, c23): one person of every role of the app (system roles and job roles, switched on) calls every
//    registered action with real ids. An action that names a right (p / any) must refuse without it and run with it; an answer must
//    never hold a sealed value in the clear (PAN, bank account numbers) for someone without the right that shows it, a sealed cell
//    as stored (enc1:…), a PIN or password hash or salt, the DigiTrans account's name, login or id in an approver list, or rows of a
//    table the person has no view right on (less ALLOW_ROWS below, each with why).
//  sod: separation of duties, each tried by the one person the rule shuts out (with the right given to them for the test).
//  access: Users › Access overrides and hidden modules change tiles and actions.
//  route: every kind of approval reaches someone who can open and decide it in this app.
// node tests/sim/pass5.js [part]
const path = require('path');
const PARTS = { c51: 'drop51.js', c52: 'drop52.js', c53: 'drop53.js', c92: 'drop92.js', c23: 'drop23.js', sod: 'drop5.js', sod51: 'drop51.js', sod52: 'drop52.js', sod53: 'drop53.js', sod92: 'drop92.js', sod23: 'drop23.js', access: 'drop51.js', route: 'drop51.js' };
const part = process.argv[2];
if (!part) {
  // the parts run side by side, P5_JOBS at a time (default 4): the crawls take some minutes each
  const { spawn } = require('child_process'); let bad = 0; const todo = Object.keys(PARTS), jobs = Number(process.env.P5_JOBS || 4); let running = 0;
  const next = () => {
    if (!todo.length) { if (!running) { console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0); } return; }
    const k = todo.shift(); running++; let out = '';
    const c = spawn(process.execPath, [__filename, k], { env: process.env });
    c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; });
    c.on('close', code => { out.split('\n').filter(l => /^(PASS|FAIL) p5 |^p5 /.test(l)).forEach(l => console.log(l)); if (code !== 0) { bad++; console.log('FAIL part ' + k + ' (exit ' + code + ')'); } running--; next(); });
  };
  for (let i = 0; i < jobs; i++) next();
  return;
}
process.on('beforeExit', () => {
  if (process.__p5) return; process.__p5 = true;
  process.exitCode = 0; console.error = () => {};
  const G = global.__G, cache = G.cache;
  const raw = global.apiRaw || global.api;
  let fails = 0, calls = 0;
  const check = (name, cond, extra) => { if (!cond) fails++; if (!cond || process.env.VERBOSE) console.log((cond ? 'PASS' : 'FAIL') + ' p5 ' + part + ' ' + name + (cond || extra === undefined ? '' : '  ' + String(JSON.stringify(extra)).slice(0, 600))); };
  const company = () => Store.all('mdm.company')[0];
  const setPin = (u, pin) => { Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, Store.get('mdm.user', u.id), { pin_hash: dtHashSecret_(pin, u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false, status: 'active' }) }]); Store.forget('mdm.user'); Store._memo = {}; };
  const tokenOf = u => { setPin(u, '222333'); const r = raw('auth.signIn', { login: u.login, secret: '222333' }); if (!r.ok) throw new Error('sign in ' + u.login + ' ' + JSON.stringify(r)); return r.data.token; };
  const dtUser = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0];
  const tok = tokenOf(dtUser);
  const sys = Auth.context(dtUser, company(), '');
  const ctxOf = u => Auth.context(Store.get('mdm.user', u.id), company(), '');
  // ---- every job role switched on, one person of every role
  const roleRows = Store.all('mdm.role');
  const jobs = roleRows.filter(r => r.kind === 'job' && !dtRoleOn_(r)).map(r => ({ code: r.code, on: true }));
  if (jobs.length && /^(c\d|sod)/.test(part)) { const j = raw('jobroles.apply', { changes: jobs, reason: 'Pass 5: every role' }, tok); if (!j.ok) throw new Error('job roles ' + JSON.stringify(j)); }
  const people = {};   // role code -> {u, tok}
  const makePerson = (code, extra) => {
    const login = 'p5.' + code.toLowerCase() + (extra || '');
    let u = Store.find('mdm.user', x => x.login === login)[0];
    if (!u) {
      const role = Store.find('mdm.role', r => r.code === code)[0];
      Tx.run('p5_user', sys, tx => { u = tx.insert('mdm.user', { login, display_name: 'P5 ' + role.name + (extra || ''), user_kind: 'employee', auth_method: 'pin', mfa_enabled: false, ui_language: 'en', default_branch_id: sys.branchId, failed_attempts: 0, is_protected: false, status: 'active', must_change_secret: false });
        tx.insert('mdm.user_role', { user_id: u.id, role_id: role.id, company_id: company().id, branch_id: '', valid_from: new Date(Date.now() - 864e5) }); });
      u = Store.get('mdm.user', u.id);
    }
    return { u, tok: tokenOf(u) };
  };
  // ---- snapshot and put back (as pass 4): every call starts from the same data
  let saved = null, savedSS = null; const levels = [];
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
  const inSnap = fn => { const s = begin(); try { return fn(); } finally { endCall(s); } };
  const msgOf = r => (r && r.errors || []).map(e => e.message).join(' | ');
  const refused = (r, code) => r && !r.ok && (!code || (r.errors || []).some(e => e.code === code));
  // ---- the actions
  const MAPS = ['ACTIONS', 'MASTER_ACTIONS', 'COMMON_ACTIONS', 'PURCHASE_ACTIONS', 'SOURCING_ACTIONS', 'VENDOR_PORTAL_ACTIONS', 'ADMIN_ACTIONS', 'ARCHIVE_ACTIONS', 'RECEIVING_ACTIONS', 'STOCKCOUNT_ACTIONS', 'PAYABLES_ACTIONS', 'SCORING_ACTIONS', 'REGISTER_ACTIONS', 'DEBIT_ACTIONS', 'LANDED_ACTIONS', 'JOBWORK_ACTIONS', 'ORG_ACTIONS', 'CHECK_ACTIONS', 'FREIGHT_ACTIONS', 'IMPORT_ACTIONS', 'DOC_ACTIONS', 'STOCK_ALERT_ACTIONS', 'STORES_ACTIONS', 'BATCH_ACTIONS', 'STORAGE_ACTIONS', 'COUNT_ACTIONS', 'PICK_ACTIONS', 'HELP_ACTIONS', 'ROLE_ACTIONS', 'GROUP_ACTIONS', 'BOOKS_ACTIONS', 'MSME_ACTIONS', 'QUICK_ACTIONS', 'COPY_ACTIONS', 'RESET_ACTIONS', 'SERIAL_ACTIONS', 'INDUSTRY_ACTIONS', 'PDF_ACTIONS', 'DOC_EXPIRY_ACTIONS', 'VERIFY_ACTIONS', 'STOCKREP_ACTIONS', 'HISTORY_ACTIONS', 'EXTRA_ACTIONS'];
  const specs = {};
  MAPS.forEach(m => { let o; try { o = eval('typeof ' + m + ' !== "undefined" ? ' + m + ' : null'); } catch (e) { o = null; } if (o) Object.keys(o).forEach(a => { if (!specs[a]) specs[a] = o[a]; }); });
  const report = [];
  if (/^c\d/.test(part)) {
    // every role of the app but the DigiTrans one (the auditor's role is given under Audit; here straight into the table)
    roleRows.filter(r => r.code !== 'DT_SUPER').forEach(r => { people[r.code] = makePerson(r.code); });
    const codes = Object.keys(people).sort();
    console.log('p5 ' + part + ': ' + codes.length + ' roles');
    // ---- what may never be in an answer
    const plain = [];   // {v, what, may: [rights]}
    const dec = v => { try { return String(Crypto.dec(v)); } catch (e) { return ''; } };
    Store.acrossCompanies(() => {
      Store.all('mdm.party').forEach(p => { if (p.pan) plain.push({ v: dec(p.pan).toUpperCase(), what: 'party PAN', may: ['mdm.party.verify', 'fin.voucher.post', 'mdm.party.view_sensitive'] }); });
      Store.all('mdm.party_bank_account').forEach(b => { if (b.account_no) plain.push({ v: dec(b.account_no), what: 'vendor bank account', may: ['mdm.party.verify', 'fin.payment.create'] }); });
      Store.all('mdm.bank_account').forEach(b => { if (b.account_no) plain.push({ v: dec(b.account_no), what: 'company bank account', may: ['mdm.bank_account.view_sensitive', 'mdm.bank_account.edit', 'fin.payment.create'] }); });
    });
    const plainRx = plain.filter(x => x.v && x.v.length >= 6 && !/^enc1:/.test(x.v)).map(x => Object.assign(x, { rx: new RegExp('(^|[^A-Za-z0-9])' + x.v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z0-9])') }));
    const secrets = [];
    Store.all('mdm.user', true).forEach(u => ['pin_hash', 'pin_salt', 'password_hash', 'password_salt', 'secret_hash', 'secret_salt', 'totp_secret'].forEach(k => { const v = String(u[k] || ''); if (v.length >= 8) secrets.push(v); }));
    const dtNames = dtDtNames_(), dtId = dtUser.id;
    // ---- row id -> table, and who may view each table
    const tableOf = {}; Object.keys(Config.dd().tables).forEach(f => { if (DT_LEFT_OUT && DT_LEFT_OUT.indexOf && DT_LEFT_OUT.indexOf(f) >= 0) return; try { Store.acrossCompanies(() => Store.all(f, true)).forEach(r => { if (r && r.id && !tableOf[r.id]) tableOf[r.id] = f; }); } catch (e) {} });
    const permSet = new Set(Store.all('mdm.permission').map(p => p.code));
    // Rows a role may see without the table's view right, and why.
    const ALLOW_ROWS = {
      'mdm.user': 'a person\'s own name on a document (raised by, approver), not the user record',
      'wf.notification': 'a person\'s own notices',
      'mdm.company': 'the company a person works in (name, logo) is shown to everyone on every screen',
      'mdm.branch': 'the branch a person works in',
      'cfg.settings': 'a screen reads the settings it follows',
      'mdm.uom': 'units are named on every line', 'mdm.tax_code': 'GST rates are named on every line', 'mdm.country': 'countries for addresses', 'mdm.gst_state': 'states for addresses',
      'mdm.business_category': 'kinds of business on the party form', 'mdm.payment_term': 'payment terms named on a vendor', 'mdm.item_category': 'categories named on items',
      'mdm.department': 'the department a request belongs to', 'mdm.location': 'stores named on documents', 'mdm.designation': 'designations named on people',
      'mdm.transaction_type': 'the kind of an approval', 'mdm.number_series': 'document numbers', 'wf.approval_step': 'a person\'s own approval steps',
      'mdm.role': 'roles named on Users and Help', 'mdm.permission': 'rights named on Help and Access', 'cfg.ui_text': 'captions', 'cfg.ui_action': 'captions', 'mdm.module': 'modules'
    };
    const leaks = {}, gateFaults = {}, saw = {};
    const walk = (o, cb, key, depth) => { if (!o || typeof o !== 'object' || depth > 9) return; if (Array.isArray(o)) { o.forEach(x => walk(x, cb, key, depth + 1)); return; } cb(o, key); Object.keys(o).forEach(k => walk(o[k], cb, k, depth + 1)); };
    const examine = (action, code, ctx, r) => {
      const s = JSON.stringify(r.data === undefined ? null : r.data);
      const add = (what, extra) => { const k = action + ' | ' + code + ' | ' + what; if (!leaks[k]) leaks[k] = extra; };
      if (/enc1:/.test(s)) add('a sealed value as stored (enc1:)', s.slice(s.indexOf('enc1:') - 60, s.indexOf('enc1:') + 20));
      secrets.forEach(v => { if (s.indexOf(v) >= 0) add('a PIN or password hash or salt'); });
      plainRx.forEach(x => { if (x.rx.test(s) && !x.may.some(p => ctx.can(p))) add(x.what + ' in the clear', x.v.slice(0, 3) + '…'); });
      if (action === 'po.get' && r.data && r.data.order && !ctx.can('purchase.po_line.view') && r.data.order.lines.some(l => l.rate !== undefined || l.net !== undefined || l.amount !== undefined)) add('the order\'s rates without purchase.po_line.view');
      if (!ctx.isDigiTrans) dtNames.forEach(n => { if (s.indexOf(n) >= 0) add('the DigiTrans account named: ' + n); });
      walk(r.data, (o, key) => {
        if (/approver|decider|reviewer|holders|deciders/i.test(key || '') && o.id === dtId && !ctx.isDigiTrans) add('the DigiTrans account in an approver list (' + key + ')');
        if (typeof o.id !== 'string' || Object.keys(o).length < 4) return;
        const t = tableOf[o.id]; if (!t || ALLOW_ROWS[t]) return;
        const vp = t + '.view'; if (!permSet.has(vp) || ctx.can(vp)) return;
        add('rows of ' + t + ' without ' + vp + ' (' + (key || 'top') + ')', Object.keys(o).slice(0, 8).join(','));
      }, null, 0);
    };
    // ---- the payload: real ids for every key that names one (as pass 4)
    const PFX = { po: 'purchase.purchase_order', requests: 'purchase.purchase_request', issues: 'purchase.purchase_request', pbills: 'purchase.supplier_bill', grn: 'purchase.goods_receipt', inspect: 'purchase.grn_line', parties: 'mdm.party', vendors: 'mdm.party', items: 'mdm.item', batches: 'purchase.stock_lot', locations: 'mdm.location', rfq: 'purchase.rfq', contracts: 'purchase.vendor_contract', quotes: 'purchase.supplier_quote', debit: 'purchase.debit_note', landed: 'purchase.landed_cost', jobwork: 'purchase.job_work_challan', counts: 'purchase.physical_count', count: 'purchase.stock_count', picks: 'purchase.pick_list', transfers: 'purchase.stock_transfer', adjust: 'purchase.inventory_adjustment', quick: 'purchase.quick_purchase', payments: 'fin.payment', users: 'mdm.user', disputes: 'purchase.bill_dispute', claims: 'purchase.quality_claim', lab: 'purchase.lab_sample', gate: 'purchase.gate_entry', returns: 'purchase.return_note', recall: 'purchase.batch_recall', departments: 'mdm.department', hsn: 'mdm.hsn_sac', approvals: 'wf.approval_step', reviews: 'purchase.vendor_review', checklists: 'mdm.item_checklist', freight: 'purchase.landed_cost', serials: 'purchase.stock_lot', vinv: 'purchase.vendor_invoice', banks: 'mdm.bank_account', numbers: 'mdm.number_series', settings: 'cfg.settings', notices: 'wf.notification', cs: 'ops.client_stock_item', kinds: 'mdm.business_category', categories: 'mdm.item_category', scores: 'purchase.vendor_score', env: 'purchase.environment_reading', pdf: 'purchase.purchase_order', history: 'purchase.purchase_order' };
    const NAME = [[/^(po|purchaseOrder|purchase_order)(Id|_id)$/i, 'purchase.purchase_order'], [/^(request|pr|purchase_request)(Id|_id)$/i, 'purchase.purchase_request'], [/(party|vendor|client|vendorParty|vendor_party)(Id|_id)$/i, 'mdm.party'], [/^item(Id|_id)$/i, 'mdm.item'], [/^lot(Id|_id)$/i, 'purchase.stock_lot'], [/(loc|location|store|fromLoc|toLoc|place)(Id|_id)?$/i, 'mdm.location'], [/^grn(Id|_id)$/i, 'purchase.goods_receipt'], [/^(bill|pbill|supplierBill)(Id|_id)$/i, 'purchase.supplier_bill'], [/^quote(Id|_id)$/i, 'purchase.supplier_quote'], [/^rfq(Id|_id)$/i, 'purchase.rfq'], [/^contract(Id|_id)$/i, 'purchase.vendor_contract'], [/^user(Id|_id)$/i, 'mdm.user'], [/^department(Id|_id)$/i, 'mdm.department'], [/^category(Id|_id)$/i, 'mdm.item_category'], [/^poLine(Id|_id)$/i, 'purchase.po_line'], [/^grnLine(Id|_id)$/i, 'purchase.grn_line'], [/^(hsn|hsnSac|hsn_sac)(Id|_id)$/i, 'mdm.hsn_sac'], [/^count(Id|_id)$/i, 'purchase.physical_count'], [/^(pick|pickList)(Id|_id)$/i, 'purchase.pick_list'], [/^sample(Id|_id)$/i, 'purchase.lab_sample'], [/^claim(Id|_id)$/i, 'purchase.quality_claim'], [/^dispute(Id|_id)$/i, 'purchase.bill_dispute'], [/^challan(Id|_id)$/i, 'purchase.job_work_challan'], [/^vendorInvoice(Id|_id)$/i, 'purchase.vendor_invoice'], [/^bank(Account)?(Id|_id)$/i, 'mdm.bank_account'], [/^step(Id|_id)$/i, 'wf.approval_step']];
    const tableFor = (action, key) => { if (key === 'id' || key === 'ids') return PFX[action.split('.')[0]] || null; for (const [rx, t] of NAME) if (rx.test(key)) return t; return null; };
    const idish = k => /^(id|ids)$|(Id|_id|Ids|_ids)$/.test(k) || /^(loc|fromLoc|toLoc)$/.test(k);
    // the row with the most behind it: a document furthest along (received, billed, posted), else the last one
    const RANK = ['closed', 'received', 'posted', 'billed', 'paid', 'accounted', 'stored', 'part_received', 'part_settled', 'on_hold', 'approved', 'active', 'verified', 'awaiting_approval', 'submitted', 'issued', 'draft'];
    const firstId = t => { if (!t || !Config.has(t)) return null; const rows = Store.all(t); if (!rows.length) return null; const rk = x => { const i = RANK.indexOf(x.status); return i < 0 ? 99 : i; }; return rows.slice().sort((a, b) => rk(a) - rk(b))[0].id; };
    const keysOf = (fn, depth, seen) => {
      const s = String(fn), keys = new Set();
      (s.match(/\bp\.([A-Za-z_]\w*)/g) || []).forEach(k => keys.add(k.slice(2)));
      if (depth > 0) (s.match(/\b(api\w+_|dt\w+_)\(p\b/g) || []).forEach(n => { n = n.split('(')[0]; if (seen.has(n)) return; seen.add(n); let f = null; try { f = eval(n); } catch (e) { f = null; } if (typeof f === 'function') keysOf(f, depth - 1, seen).forEach(k => keys.add(k)); });
      ['length', 'push', 'map', 'forEach', 'filter', 'indexOf', 'trim', 'toString', 'slice', 'join', 'split', 'replace', 'some', 'every'].forEach(k => keys.delete(k));
      return keys;
    };
    const payloadOf = a => { const o = {}; keysOf(specs[a].fn, 2, new Set()).forEach(k => { if (!idish(k)) return; const id = firstId(tableFor(a, k)); if (id) o[k] = /ids$/i.test(k) ? [id] : id; }); if (/^history\./.test(a) && o.id) o.table = 'purchase.purchase_order'; return o; };
    const SKIP = { 'auth.signOut': 1, 'company.switch': 1, 'auth.changeSecret': 1 };
    const actions = Object.keys(specs).filter(a => !SKIP[a]).sort();
    console.log('p5 ' + part + ': ' + actions.length + ' actions');
    actions.forEach(a => {
      const spec = specs[a], gate = spec.p ? [spec.p] : spec.any || null, orig = spec.fn, payload = payloadOf(a);
      let ran = false; spec.fn = function () { ran = true; return orig.apply(this, arguments); };
      try {
        codes.forEach(code => {
          const pp = people[code], ctx = ctxOf(pp.u);
          ran = false; const snap = begin(); let r;
          try { r = raw(a, JSON.parse(JSON.stringify(payload)), pp.tok); } catch (e) { r = { ok: false, errors: [{ code: 'threw', message: String(e) }] }; }
          calls++;
          try {
            if (r && r.mustChange) return;
            const may = gate ? gate.some(c => ctx.can(c)) : true;
            if (gate && !may && (ran || !refused(r, 'no_access'))) gateFaults[a + ' | ' + code] = 'ran without ' + gate.join(' or ');
            if (gate && may && !ran) gateFaults[a + ' | ' + code] = 'refused though it holds ' + gate.filter(c => ctx.can(c)).join(', ') + ': ' + msgOf(r);
            if (r && r.ok) { (saw[a] = saw[a] || []).push(code); examine(a, code, ctx, r); }
          } finally { endCall(snap); }
        });
      } finally { spec.fn = orig; }
    });
    // ---- the result
    const gk = Object.keys(gateFaults);
    check('every action with a right refuses without it and runs with it (' + actions.length + ' actions × ' + codes.length + ' roles)', !gk.length, gk.slice(0, 20).map(k => k + ': ' + gateFaults[k]));
    gk.slice(0, 60).forEach(k => console.log('p5 gate ' + k + ': ' + gateFaults[k]));
    const ALLOW_LEAK = {   // 'action | role | what' (role '*' = any) -> why
      'gate.expected | * | rows of purchase.purchase_order': 'the gate is told which orders are expected (number, vendor, day due; no lines or prices) so it can log an arrival',
      'parties.get | * | rows of mdm.party_address': 'the address of a party the person may open',
      'parties.get | * | rows of mdm.party_contact_point': 'the phones and e-mails of a party the person may open',
      'po.get | * | rows of mdm.party_address': 'the vendor\'s address printed on an order the person may open',
      'po.get | * | rows of purchase.po_line': 'without purchase.po_line.view the lines carry the item and quantities only, no rate or amount (checked apart below)',
      'gate.expected | * | rows of purchase.gate_entry': 'the holder of gate_entry.release sees the arrivals held at the gate, to release them',
      'claims.lines | * | rows of purchase.grn_line': 'a quality claim is worked out from the received line it claims for (quantity and rate)',
      'count.open | * | rows of purchase.stock_count': 'the day-end count sheet, for the person who counts (the Store Assistant counts stock)',
      'count.today | * | rows of purchase.stock_count': 'the day-end count sheet, for the person who counts or verifies it',
      'freight.open | * | rows of purchase.goods_receipt': 'freight is paid against a receipt: number, date, vendor, terms only',
      'lab.list | * | rows of purchase.lab_sample': 'the holder of lab_sample.override sees the samples it may force or skip',
      'lab.list | * | rows of mdm.item_check_param': 'the parameters a sample is tested for',
      'payments.open | * | rows of fin.open_item': 'the bills open to pay, for the person who pays them (fin.payment.create)',
      'payments.queue | * | rows of fin.open_item': 'the bills open to pay, for the person who pays them (fin.payment.create)',
      'adjust.get | * | rows of purchase.inventory_adjustment': 'the holder of inventory_adjustment.approve opens what it approves',
      'adjust.list | * | rows of purchase.inventory_adjustment': 'the holder of inventory_adjustment.approve lists what it approves',
      'transfers.get | * | rows of purchase.stock_transfer_line': 'the lines of a move of stock the person may open'
    };
    const allowedLeak = k => Object.keys(ALLOW_LEAK).some(p => { const [a, r, w] = p.split(' | '), [ka, kr, kw] = k.split(' | '); return a === ka && (r === '*' || r === kr) && kw.indexOf(w) === 0; });
    const lk = Object.keys(leaks).filter(k => !allowedLeak(k));
    check('no answer shows what the person may not see', !lk.length, lk.slice(0, 20));
    lk.slice(0, 300).forEach(k => console.log('p5 leak ' + k + '  ' + String(JSON.stringify(leaks[k]) || '').slice(0, 150)));
    if (process.env.REPORT) Object.keys(saw).sort().forEach(a => { if (!(specs[a].p || specs[a].any)) console.log('p5 open ' + a + ': ' + saw[a].length + ' roles ok'); });
  }
  // ---- give a person rights for one test (an Access override, inside the snapshot)
  const grant = (uid, codes) => { const perm = {}; Store.all('mdm.permission').forEach(x => { perm[x.code] = x; }); Tx.run('p5_grant', sys, tx => codes.forEach(c => { if (perm[c]) tx.insert('mdm.user_permission', { user_id: uid, permission_id: perm[c].id, effect: 'allow', reason: 'pass 5', granted_by: sys.id }); })); Auth._idx = null; };
  const setSetting = (key, value) => { const s = Store.find('cfg.settings', x => x.key === key)[0]; if (s) Store.apply('cfg.settings', [], [{ id: s.id, row: Object.assign({}, s, { value }) }]); else Tx.run('p5_set', sys, tx => tx.insert('cfg.settings', { key, value, module_code: 'C4' })); Store.forget('cfg.settings'); Store._memo = {}; };
  const today = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  if (/^sod/.test(part)) {
    // ---- every document waiting for its second person, tried by its first (given the right for the test): refused
    let tried = 0; const tally = {};
    const probe = (label, uid, rights, action, payload, expect, setup) => {
      if (!uid || !Store.get('mdm.user', uid)) return;
      inSnap(() => {
        if (setup) setup();
        const u = Store.get('mdm.user', uid); grant(uid, rights); const t = tokenOf(u);
        const r = raw(action, payload, t); tried++; tally[label] = (tally[label] || 0) + 1;
        const bad = expect === 'allowed' ? (r && !r.ok && (r.errors || []).some(e => e.code === 'sod' || /someone else|someone other/i.test(e.message))) : !(r && !r.ok && (r.errors || []).some(e => e.code === 'sod' || e.code === 'no_access'));
        if (bad && tally[label] <= 3) check(label + ' (' + (Store.get('mdm.user', uid) || {}).login + ')', false, r);
        else if (bad) fails++;
      });
    };
    const openLine = o => Store.find('purchase.po_line', l => l.purchase_order_id === o.id && dtNum_(l.qty) - dtNum_(l.received_qty) > 0)[0];
    Store.find('purchase.purchase_order', o => ['approved', 'part_received'].indexOf(o.status) >= 0).forEach(o => {
      const l = openLine(o); if (!l) return;
      probe('the buyer does not receive the goods of their own order', o.created_by, ['purchase.goods_receipt.create'], 'grn.create', { poId: o.id, lines: [{ poLineId: l.id, qty: 1 }] });
      probe('...unless purchase.receive_own_order is yes', o.created_by, ['purchase.goods_receipt.create'], 'grn.create', { poId: o.id, lines: [{ poLineId: l.id, qty: 1 }] }, 'allowed', () => setSetting('purchase.receive_own_order', 'yes'));
    });
    Store.find('purchase.purchase_order', o => Store.find('purchase.po_line', l => l.purchase_order_id === o.id && dtNum_(l.accepted_qty || l.received_qty) > 0).length > 0).forEach(o => {
      probe('the buyer does not enter the bill of their own order', o.created_by, ['purchase.supplier_bill.create'], 'pbills.create', { poId: o.id, vendor_bill_no: 'P5-1', vendor_bill_date: today, lines: [] });
    });
    Store.all('mdm.party').filter(p => p.verification !== 'verified').forEach(p => probe('the party\'s creator does not verify it', p.created_by, ['mdm.party.verify'], 'parties.verify', { id: p.id, version: p.version }));
    Store.all('mdm.item').filter(i => !i.tax_verified_on).forEach(i => probe('the item\'s creator does not verify its tax', i.created_by, ['mdm.item.tax.edit'], 'items.verifyTax', { id: i.id, version: i.version }));
    Store.find('purchase.debit_note', d => d.status === 'draft').forEach(d => probe('the raiser does not post the debit note', d.created_by, ['purchase.debit_note.post'], 'debit.post', { id: d.id, version: d.version }));
    Store.find('purchase.vendor_contract', c => c.status === 'draft').forEach(c => probe('the contract\'s maker does not activate it', c.created_by, ['purchase.vendor_contract.activate'], 'contracts.activate', { id: c.id, version: c.version }));
    Store.find('mdm.vendor', v => v.status === 'approved' && v.reviewed_by).forEach(v => probe('the reviewer does not give the vendor its final approval', v.reviewed_by, ['mdm.vendor.activate'], 'vendors.status', { partyId: v.party_id, to: 'active' }));
    Store.find('purchase.grn_line', l => l.inspection === 'pending').forEach(l => { const g = Store.get('purchase.goods_receipt', l.goods_receipt_id); probe('the receiver does not inspect', g && g.received_by, ['purchase.goods_receipt.inspect'], 'inspect.save', { id: l.id, version: l.version, accepted: dtNum_(l.received_qty), rejected: 0 }); });
    Store.find('purchase.stock_transfer', t => t.status === 'in_transit').forEach(t => probe('the sender does not count the goods in', t.dispatched_by, ['purchase.stock_transfer.receive'], 'transfers.receive', { id: t.id, lines: [] }));
    Store.find('purchase.stock_count', c => c.status === 'submitted').forEach(c => probe('the counter does not verify the day-end count', c.submitted_by, ['purchase.stock_count.verify'], 'count.verify', { id: c.id, version: c.version }));
    Store.find('purchase.stock_adjustment', a => a.status === 'requested' || a.status === 'pending').forEach(a => probe('the asker does not approve the count correction', a.requested_by, ['purchase.stock_count.verify'], 'count.adjustDecide', { id: a.id, decision: 'approve' }));
    Store.find('purchase.stock_lot', l => ['on_hold', 'quarantine'].indexOf(l.status) >= 0 && l.status_by).forEach(l => probe('the person who held a batch does not release it', l.status_by, ['purchase.stock_lot.release'], 'batches.status', { id: l.id, to: 'available', reason: 'p5', version: l.version }));
    Store.find('purchase.supplier_bill', b => b.status === 'on_hold').forEach(b => probe('the bill\'s enterer does not accept its difference', b.created_by, ['purchase.supplier_bill.release'], 'pbills.release', { id: b.id, version: b.version, reason: 'p5' }));
    Store.find('purchase.quick_purchase', q => q.status === 'bought').forEach(q => {
      probe('the buyer does not make the store entry of their own spot or emergency purchase', q.buyer_user_id, ['purchase.quick_purchase.store'], 'quick.store', { id: q.id, version: q.version, lines: [] });
      probe('the buyer does not send their own bill back', q.buyer_user_id, ['purchase.quick_purchase.store', 'purchase.quick_purchase.account'], 'quick.sendBack', { id: q.id, version: q.version, reason: 'p5' });
    });
    Store.find('purchase.quick_purchase', q => q.kind === 'emergency' && q.bill_entered_at && !q.reviewed_at).forEach(q => probe('the buyer does not review their own emergency purchase', q.buyer_user_id, ['purchase.quick_purchase.approve'], 'quick.review', { id: q.id, version: q.version, note: 'p5' }));
    // ---- an order drafted by one person and sent by another goes to neither of them
    if (part === 'sod') inSnap(() => {
      const smgr = makePerson('STORE_MGR'), pex = makePerson('PURCHASE_EXEC'), gm = makePerson('GM');
      const v = Store.all('mdm.vendor').map(x => Store.get('mdm.party', x.party_id)).find(pt => pt && pt.verification === 'verified' && pt.status !== 'inactive');
      const it = Store.all('mdm.item').find(i => i.tax_verified_on && i.kind !== 'service');
      const d = raw('po.save', { vendorPartyId: v.id, quotes_note: 'Only maker', lines: [{ item_id: it.id, qty: 100, rate: 600 }] }, smgr.tok);
      check('the store manager drafts an order of about ₹60,000', d.ok, d);
      if (d.ok) {
        const o = d.data.order, s = raw('po.save', { id: o.id, version: o.version, vendorPartyId: v.id, quotes_note: 'Only maker', lines: o.lines.map(l => ({ item_id: l.item_id, qty: l.qty, rate: l.rate })), submit: true }, pex.tok);
        check('the purchase executive sends it', s.ok && s.data.order.status === 'awaiting_approval', s);
        const steps = Store.find('wf.approval_step', st => (Store.get('wf.approval_request', st.approval_request_id) || {}).source_id === o.id);
        check('...it goes to neither the maker nor the sender', steps.length && steps.every(st => st.assignee_user_id !== smgr.u.id && st.assignee_user_id !== pex.u.id), steps.map(st => (Store.get('mdm.user', st.assignee_user_id) || {}).login));
        const mine = raw('approvals.list', {}, smgr.tok);
        check('...and the maker has nothing of it to decide', mine.ok && !mine.data.some(x => x.order && x.order.id === o.id), mine.ok ? mine.data.length : mine);
      }
    });
    // ---- nobody is ever asked to decide what they raised or made
    const srcMaker = r => { const row = r.source_table && Config.has(r.source_table) ? Store.get(r.source_table, r.source_id) : null; if (!row) return []; const out = [row.created_by]; if (r.source_table === 'purchase.purchase_request') out.push(row.requested_by); if (r.source_table === 'purchase.po_amendment') { const o = Store.get('purchase.purchase_order', row.purchase_order_id); if (o) out.push(o.created_by); } if (r.source_table === 'purchase.quick_purchase') out.push(row.buyer_user_id); return out.filter(Boolean); };
    const selfSteps = [];
    Store.all('wf.approval_step').forEach(s => { const r = Store.get('wf.approval_request', s.approval_request_id); if (!r || s.decision === 'noted') return; if (s.assignee_user_id === r.raised_by || (srcMaker(r).indexOf(s.assignee_user_id) >= 0 && r.source_table !== 'purchase.quick_purchase')) selfSteps.push((Store.get('mdm.transaction_type', r.transaction_type_id) || {}).code + ' ' + r.source_id + ' → ' + (Store.get('mdm.user', s.assignee_user_id) || {}).login + (s.decision ? ' (decided ' + s.decision + ')' : '')); });
    check('no approval step is assigned to the person who raised or made the document (' + Store.all('wf.approval_step').length + ' steps)', !selfSteps.length, selfSteps.slice(0, 8));
    Object.keys(tally).sort().forEach(k => console.log('p5 sod tried ' + tally[k] + '× ' + k));
    check('documents tried by the one person their rule shuts out: ' + tried, tried > 0);
  }
  const tilesOf = t => { const r = raw('me', {}, t); return r.ok ? r.data.tiles.map(x => x.a) : []; };
  if (part === 'access') {
    const sa = makePerson('SYS_ADMIN'), own = makePerson('OWNER'), sup = makePerson('CLIENT_SUPER'), pe = makePerson('PURCHASE_EXEC'), sk = makePerson('STOREKEEPER'), hrm = makePerson('HR_MGR'), gm = makePerson('GM');
    const acc = (t, uid, body) => raw('access.save', Object.assign({ userId: uid, reason: 'pass 5' }, body), t);
    // (d) an override denies a feature of the role: the action is refused, the screen says so
    inSnap(() => {
      check('the purchase executive may make orders before', ctxOf(pe.u).can('purchase.purchase_order.create'));
      const r = acc(tok, pe.u.id, { changes: [{ code: 'purchase.purchase_order.create', state: 'deny' }] }); check('a feature denied on Access', r.ok, r);
      const s = raw('po.save', { vendorPartyId: firstVendor(), lines: [] }, pe.tok); check('...the order save is refused', refused(s, 'no_access'), s);
      const g = raw('po.get', {}, pe.tok); check('...the order screen no longer offers New', g.ok && !g.data.canCreate, g.ok ? g.data.canCreate : g);
    });
    // an override allows a feature beyond the role: the action runs, the tile shows
    inSnap(() => {
      check('the purchase executive has no Receive goods tile before', !tilesOf(pe.tok).includes('receive'));
      const r = acc(tok, pe.u.id, { changes: [{ code: 'purchase.goods_receipt.create', state: 'allow' }] }); check('a feature allowed on Access', r.ok, r);
      check('...the Receive goods tile shows', tilesOf(pe.tok).includes('receive'), tilesOf(pe.tok));
      const g = raw('grn.pending', {}, pe.tok); check('...and its list opens', g.ok, g);
    });
    // a module hidden: none of its tiles, none of its actions, also rights added to it later
    inSnap(() => {
      const before = tilesOf(pe.tok);
      const r = acc(tok, pe.u.id, { hide: ['C4'] }); check('purchase (C4) hidden for the purchase executive', r.ok, r);
      const after = tilesOf(pe.tok), c4 = TILES.filter(t => t.mod === 'C4' || (t.p && (Store.find('mdm.permission', x => x.code === t.p)[0] || {}).module === 'C4')).map(t => t.a);
      check('...no purchase tile left', !after.some(a => c4.includes(a)), after.filter(a => c4.includes(a)));
      check('...the tiles changed', JSON.stringify(before) !== JSON.stringify(after));
      const l = raw('po.list', {}, pe.tok); check('...the order list is refused', refused(l, 'no_access'), l);
      const q = raw('requests.save', { reason: 'x', lines: [] }, pe.tok); check('...asking to buy is refused too', !q.ok, q);
      const sh = acc(tok, pe.u.id, { show: ['C4'] }); check('shown again', sh.ok, sh);
      check('...the tiles are back', JSON.stringify(tilesOf(pe.tok)) === JSON.stringify(before));
    });
    // an override that has ended gives nothing
    inSnap(() => {
      const perm = Store.find('mdm.permission', x => x.code === 'purchase.goods_receipt.create')[0];
      Tx.run('p5', sys, tx => tx.insert('mdm.user_permission', { user_id: pe.u.id, permission_id: perm.id, effect: 'allow', reason: 'p5', granted_by: sys.id, valid_to: dtAddDays_(new Date(), -2) })); Auth._idx = null;
      check('an override that ended yesterday gives nothing', !tilesOf(pe.tok).includes('receive') && refused(raw('grn.pending', {}, pe.tok), 'no_access'));
    });
    // nobody changes their own access or roles
    check('nobody changes their own access', refused(acc(sa.tok, sa.u.id, { changes: [{ code: 'mdm.user.edit', state: 'deny' }] }), 'sod'));
    check('nobody changes their own roles', refused(raw('users.save', { id: sa.u.id, version: Store.get('mdm.user', sa.u.id).version, name: sa.u.display_name, login: sa.u.login, roles: ['SYS_ADMIN', 'OWNER'] }, sa.tok), 'no_access'));
    // nobody gives a role at or above their level: every giver, every role, a fresh person
    const givers = { SYS_ADMIN: sa, HR_MGR: hrm, CLIENT_SUPER: sup };
    const giveFaults = [];
    Object.keys(givers).forEach(gc => { const gv = givers[gc], gx = ctxOf(gv.u); Store.all('mdm.role').filter(r => dtRoleOn_(r) && r.code !== 'STAT_AUDITOR').forEach(role => inSnap(() => {
      const r = raw('users.save', { name: 'P5 New ' + role.code, login: 'p5new.' + role.code.toLowerCase() + '@x.in', roles: [role.code] }, gv.tok);
      const may = gx.roles.includes('CLIENT_SUPER') ? role.code !== 'DT_SUPER' : (gx.level === 'L1' ? ['DT_SUPER', 'CLIENT_SUPER'].indexOf(role.code) < 0 : (role.code === 'STAFF' || (role.authority_level || 'L4') > gx.level) && ['DT_SUPER', 'CLIENT_SUPER'].indexOf(role.code) < 0);
      if (may !== !!r.ok) giveFaults.push(gc + ' gives ' + role.code + ': ' + (r.ok ? 'given' : msgOf(r)));
    })); });
    check('a role at or above the giver\'s level is never given (every giver × every role)', !giveFaults.length, giveFaults);
    // pass 5: an L2 administrator does not take over the owner's or the Super admin's sign-in
    const v = u => Store.get('mdm.user', u.id).version;
    [[own, 'the owner'], [sup, 'the Super admin'], [gm, 'the General Manager (same level)']].forEach(([t, who]) => {
      check('the System administrator cannot give ' + who + ' a new PIN', refused(inSnap(() => raw('users.resetPin', { id: t.u.id }, sa.tok)), 'no_access'));
      check('...nor disable ' + who, refused(inSnap(() => raw('users.save', { id: t.u.id, version: v(t.u), name: t.u.display_name, login: t.u.login, status: 'disabled', roles: ctxOf(t.u).roles }, sa.tok)), 'no_access'));
      check('...nor change ' + who + '\'s access', refused(inSnap(() => acc(sa.tok, t.u.id, { changes: [{ code: 'purchase.purchase_order.view', state: 'deny' }] })), 'no_access'));
    });
    check('the System administrator still gives the storekeeper a new PIN', inSnap(() => raw('users.resetPin', { id: sk.u.id }, sa.tok)).ok);
    check('the Super admin gives the owner a new PIN', inSnap(() => raw('users.resetPin', { id: own.u.id }, sup.tok)).ok);
    check('the owner cannot give the Super admin a new PIN', refused(inSnap(() => raw('users.resetPin', { id: sup.u.id }, own.tok)), 'no_access'));
    const ul = raw('users.list', {}, sa.tok);
    check('Users: the owner\'s row offers the System administrator no edit, PIN or access', ul.ok && ul.data.users.find(x => x.id === own.u.id).manage === false && ul.data.users.find(x => x.id === sk.u.id).manage === true);
    check('Users: the roles the System administrator may give are marked', ul.ok && ul.data.roles.find(x => x.code === 'OWNER').give === false && ul.data.roles.find(x => x.code === 'STOREKEEPER').give === true);
    // (c) the DigiTrans account is in no approver list
    const qa = raw('quick.approvers', {}, pe.tok);
    check('the DigiTrans account is not offered as an approver of a spot purchase', qa.ok && !JSON.stringify(qa.data).includes(dtUser.id), qa);
  }
  function firstVendor() { const v = Store.all('mdm.vendor')[0]; return v ? v.party_id : ''; }
  if (part === 'route') {
    // (e) every kind of approval, from every raiser, in every department and at every level it can need, reaches someone who can open
    // and decide it here (never only the DigiTrans account); once with the job roles off (as installed) and once with all on
    const worlds = [['as installed (job roles off)', false], ['with every job role on', true]];
    const tts = Store.all('mdm.transaction_type'), depts = Store.all('mdm.department').map(d => d.code);
    const rules = Store.all('mdm.authority_rule');
    worlds.forEach(([wname, on]) => inSnap(() => {
      if (on) { const jobs = Store.all('mdm.role').filter(r => r.kind === 'job' && !dtRoleOn_(r)).map(r => ({ code: r.code, on: true })); if (jobs.length) raw('jobroles.apply', { changes: jobs, reason: 'p5' }, tok); }
      Store.all('mdm.role').filter(r => dtRoleOn_(r) && r.code !== 'DT_SUPER').forEach(r => { people[r.code] = makePerson(r.code, on ? '' : ''); });
      const faults = [];
      Object.keys(people).forEach(rc => {
        const raiser = ctxOf(people[rc].u);
        tts.forEach(tt => {
          if (tt.code === 'quick_purchase') return;   // named by the buyer: checked through quick.approvers below
          const needs = tt.kind === 'decision' ? [''] : ['L1', 'L2', 'L3', 'L4'].concat(rules.filter(x => x.transaction_type_id === tt.id && x.role_code).map(x => 'R:' + x.role_code));
          const ds = tt.department_code ? [tt.department_code] : depts;
          needs.forEach(need => ds.forEach(d => {
            const who = dtApprovers_(raiser, tt, need, tt.department_code || d);
            const tag = wname + ': ' + tt.code + ' ' + (need || '-') + ' ' + d + ' from ' + rc;
            if (!who.length) { faults.push(tag + ': nobody'); return; }
            if (who.every(x => x.c.isDigiTrans)) faults.push(tag + ': only the DigiTrans account');
            who.forEach(x => {
              const c = x.c; if (c.isDigiTrans) return;
              const canList = COMMON_ACTIONS['approvals.list'].any.some(p => c.can(p)), canDecide = COMMON_ACTIONS['approvals.decide'].any.some(p => c.can(p)) && (c.can('wf.approval_request.approve') || c.can('mdm.party.expiry_exception'));
              if (!canList || !canDecide) faults.push(tag + ': ' + c.roles.join('+') + ' is asked but cannot ' + (!canList ? 'open Approvals' : 'decide'));
              if (!tilesOfCtx(c).includes('approve')) faults.push(tag + ': ' + c.roles.join('+') + ' has no Approvals tile');
            });
          }));
        });
        // spot and emergency purchases: the approvers the buyer is offered
        if (raiser.can('purchase.quick_purchase.create')) {
          const qa = raw('quick.approvers', {}, people[rc].tok);
          if (qa.ok) (qa.data.rows || []).forEach(a => { if (a.id === dtUser.id) faults.push(wname + ': quick_purchase from ' + rc + ': the DigiTrans account offered'); const u = Store.get('mdm.user', a.id); if (u) { const c = ctxOf(u); if (!COMMON_ACTIONS['approvals.list'].any.some(p => c.can(p))) faults.push(wname + ': quick_purchase from ' + rc + ': ' + c.roles.join('+') + ' offered but cannot open Approvals'); } });
        }
      });
      const uniq = [...new Set(faults)];
      check('every approval reaches someone who can decide it here, ' + wname + ' (' + Object.keys(people).length + ' raisers × ' + tts.length + ' kinds)', !uniq.length, uniq.slice(0, 15));
      uniq.slice(0, 80).forEach(f => console.log('p5 route ' + f));
    }));
    function tilesOfCtx(c) { return dtMyTiles_(c).map(t => t.a); }
  }
  console.log('p5 ' + part + ': ' + calls + ' calls, ' + fails + ' faults');
  process.exit(fails ? 1 : 0);
});
require(path.join(__dirname, PARTS[part]));
