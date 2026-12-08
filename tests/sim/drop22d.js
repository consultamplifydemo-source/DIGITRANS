// Drop 22 task 10, passes 3, 4 and 5 (outputs), and the Help flowcharts found by pass 1 (results work/drop22/passes.md).
// Pass 3, books unchanged: drop4 (order to cash) runs with every part on and with the Sales product; drop5 (request to pay) runs with
//   every part on and with Purchase desk up to its first goods receipt (where Purchase desk ends). Journals, tax lines, stock ledger
//   and balances, open items, allocations, the documents and the approval steps (who was asked) are compared row by row, ids
//   replaced by what they point at; the integrity check is clean in each run.
// Pass 4, switching, on drop4's and drop5's data with every part on: desk → full → desk, sales → accounts, one part off and on:
//   every record opens for the people whose roles let them (refused only while its part is off, never for the DigiTrans account),
//   records unchanged, one edit-log row per switch, the same sign-in follows each switch, a form opened before a switch keeps the
//   columns of a part switched off meanwhile, a client user (the Super admin too) cannot switch.
// Pass 5, outputs: for each product every register each client user is given: the PDF holds the screen's title, rows and totals;
//   the Excel file (the page's own xlsxDownload, set XLSX_LIB) holds the screen's cells.
// Each run is a child process (D22D_CHILD) so the simulator starts clean.
const path = require('path'), fs = require('fs'), cp = require('child_process');
const CHILD = process.env.D22D_CHILD ? JSON.parse(process.env.D22D_CHILD) : null;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const BOOKS = ['fin.journal_entry', 'fin.journal_line', 'fin.journal_tax_line', 'purchase.stock_ledger', 'purchase.stock_balance', 'fin.open_item', 'fin.allocation'];
const DOCS = ['sales.sales_order', 'sales.so_line', 'sales.delivery', 'sales.delivery_line', 'sales.invoice', 'sales.invoice_line', 'fin.receipt',
  'purchase.purchase_request', 'purchase.purchase_request_line', 'purchase.supplier_quote', 'purchase.supplier_quote_line', 'purchase.purchase_order', 'purchase.po_line',
  'wf.approval_request', 'wf.approval_step'];

if (CHILD) child(); else main();

// ---------------------------------------------------------------- the child: one run of an older test
function child() {
  const lib = require('./lib.js');
  const co = Store.all('mdm.company')[0].id;
  const setOff = keep => {
    const value = keep ? PRODUCTS_.full.filter(c => keep.indexOf(c) < 0).join(',') || 'none' : 'none';
    const r = Store.find('cfg.settings', x => x.key === 'product.parts_off' && x.company_id === co)[0];
    Store.apply('cfg.settings', [], [{ id: r.id, row: Object.assign({}, r, { value }) }]); Store.forget('cfg.settings');
  };
  setOff(CHILD.keep);
  const out = { books: null, integrity: null, p4: [], p5: [] };
  const say = () => { process.stdout.write('\nD22D_RESULT ' + JSON.stringify(out) + '\n'); };
  const v = global.api; let snapped = false;
  const snap = () => { snapped = true; out.books = dump(); out.integrity = dtIntegrityCheck_(Jobs.sysUser(co), true); };
  if (CHILD.stopAt) global.api = function (a) {
    if (!snapped && a === CHILD.stopAt) { snap(); if (CHILD.exitAtStop) { say(); process.exit(0); } }
    return v.apply(this, arguments);
  };
  process.on('beforeExit', () => {
    if (process.__d22d) return; process.__d22d = true; global.api = v;
    if (!snapped) snap();
    try { if (CHILD.pass45) { pass4(out.p4, co); pass5(out.p5, co); } if (CHILD.page) pageFinds(out.p4, co); } catch (e) { out.p4.push(['pass 4/5 threw', false, e.stack.slice(0, 600)]); }
    say(); process.exit(0);
  });
  require('./' + CHILD.test);
}

/** Every row of the compared tables with ids replaced by what they name and times of entry left out. */
function dump() {
  const label = {};
  const name = (t, r, i) => r.code || r.login || r.document_no || r.invoice_no || r.order_no || r.po_no || r.request_no || r.receipt_no || r.voucher_no || r.name || r.legal_name || (t + '#' + i);
  ['mdm.company', 'mdm.branch', 'mdm.ledger', 'mdm.ledger_group', 'mdm.party', 'mdm.item', 'mdm.user', 'mdm.location', 'mdm.uom', 'mdm.tax_code', 'mdm.department', 'mdm.fiscal_year',
    'mdm.payment_term', 'mdm.price_list', 'mdm.item_category', 'mdm.bank_account', 'mdm.role', 'mdm.cost_centre', 'mdm.employee', 'mdm.hsn_sac', 'wf.approval_type', 'mdm.transaction_type']
    .forEach(t => { if (!Config.has(t)) return; Store.all(t).forEach((r, i) => { label[r.id] = t.split('.')[1] + ':' + name(t, r, i); }); });
  ['mdm.customer', 'mdm.vendor'].forEach(t => Store.all(t).forEach(r => { label[r.id] = t.split('.')[1] + ':' + (label[r.party_id] || '?'); }));
  BOOKS.concat(DOCS).forEach(t => { if (Config.has(t)) Store.all(t).forEach((r, i) => { label[r.id] = t.split('.')[1] + '#' + i; }); });
  const norm = (k, x) => {
    if (x == null || x === '') return '';
    if (x instanceof Date) return isNaN(x) ? '' : dtYmd_(x);
    if (typeof x === 'string' && UUID.test(x)) return label[x] || '?id';
    if (typeof x === 'string' && /^\d{4}-\d\d-\d\dT/.test(x)) return x.slice(0, 10);
    if (typeof x === 'string' && x.indexOf('[') === 0) { try { return JSON.stringify(JSON.parse(x).map(y => label[y] || y)); } catch (e) { return x; } }
    return x;
  };
  const out = {};
  BOOKS.concat(DOCS).forEach(t => {
    if (!Config.has(t)) return;
    out[t] = Store.all(t).map(r => { const o = {}; Object.keys(r).sort().forEach(k => { if (k === '_row' || k === '_ys' || /(_at|hash|token|^tx_id|session_ref|_seen)$/.test(k)) return; o[k] = norm(k, r[k]); }); return o; });
  });
  return out;
}

/** Pass 1 (in the page) findings, checked on the server with drop5's whole data: what a screen offers on desk must open. */
function pageFinds(res, co) {
  const ck = (n, c, d) => res.push([n, !!c, c ? '' : String(JSON.stringify(d)).slice(0, 300)]);
  const reset = u => Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false, mfa_enabled: false }) }]);
  const signIn = u => { reset(Store.get('mdm.user', u.id)); const r = api('auth.signIn', { login: u.login, secret: '111222' }); return r.ok ? r.data.token : null; };
  const dt = signIn(Store.find('mdm.user', x => x.login === 'digitrans.admin')[0]);
  const people = Store.all('mdm.user').filter(u => !u.deleted_at && u.status === 'active' && !dtBool_(u.is_protected)).map(u => ({ u, tok: signIn(u) })).filter(p => p.tok);
  const pos = Store.all('purchase.purchase_order').filter(o => !o.deleted_at && Store.find('purchase.supplier_bill', b => b.purchase_order_id === o.id).length && Store.find('purchase.goods_receipt', g => g.purchase_order_id === o.id).length);
  ck('page finds: drop5 has orders with receipts and supplier bills (' + pos.length + ')', pos.length > 0);
  if (!api('parts.apply', { product: 'desk', reason: 'page finds' }, dt).ok) { ck('page finds: desk applied', false); return; }
  const listed = [];
  pos.forEach(o => people.forEach(p => { const x = api('po.get', { id: o.id }, p.tok); if (x.ok && (x.data.order.bills || []).length) listed.push(p.u.login + " " + x.data.order.no); }));
  ck('page finds: desk: a purchase order lists no supplier bills (bills off; receipts stay since Drop 23.7)', !listed.length, listed.slice(0, 4));
  const d = api('po.get', { id: pos[0] && pos[0].id }, dt);
  ck('page finds: desk: the DigiTrans account still sees them', d.ok && d.data.order.bills.length > 0 && d.data.order.receipts.length > 0);
  const bad = [];
  people.forEach(p => {
    const tiles = (api('me', {}, p.tok).data || {}).tiles || [], has = a => tiles.some(t => t.a === a);
    if (has('hsn')) { const r = api('hsn.list', {}, p.tok); if (!r.ok) bad.push(p.u.login + ' hsn → hsn.list ' + r.errors[0].code); }
    if (has('imports')) { const r = api('imports.spec', {}, p.tok); if (!r.ok || !Object.keys(r.data.kinds).some(k => r.data.kinds[k].allowed)) bad.push(p.u.login + ' imports: nothing to import'); }
  });
  ck('page finds: desk: the GST rates and Import tiles open with something in them for everyone who has them', !bad.length, bad);
  api('parts.apply', { product: 'full', reason: 'page finds back' }, dt);
}

/** Pass 4: switching with open records (drop4's or drop5's data, every part on). */
function pass4(res, co) {
  const ck = (n, c, d) => res.push([n, !!c, c ? '' : String(JSON.stringify(d)).slice(0, 300)]);
  const reset = u => Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false, mfa_enabled: false }) }]);
  const signIn = u => { reset(Store.get('mdm.user', u.id)); const r = api('auth.signIn', { login: u.login, secret: '111222' }); return r.ok ? r.data.token : null; };
  const dtU = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0], dt = signIn(dtU);
  const people = Store.all('mdm.user').filter(u => !u.deleted_at && u.status === 'active' && !dtBool_(u.is_protected)).map(u => ({ u, tok: signIn(u) })).filter(p => p.tok);
  people.forEach(p => { p.ctx = Auth.user(p.tok); });
  const RECS = [['sales.sales_order', 'orders.get'], ['sales.invoice', 'invoices.get'], ['purchase.purchase_order', 'po.get'], ['purchase.purchase_request', 'requests.get'],
    ['purchase.supplier_bill', 'pbills.get'], ['mdm.party', 'parties.get'], ['mdm.item', 'items.get']];
  const recs = []; RECS.forEach(([t, a]) => Store.all(t).filter(r => !r.deleted_at).slice(0, 3).forEach(r => recs.push({ t, a, id: r.id })));
  const spec = a => (Object.keys(global).filter(k => /_ACTIONS$/.test(k)).concat(['ACTIONS']).map(k => global[k] && global[k][a]).filter(Boolean))[0];
  const SKIPT = /^(cfg\.|wf\.audit_log|wf\.audit_heartbeat|wf\.notification)/;
  const sig = () => { const o = {}; Object.keys(Store._memo).forEach(() => {}); Config.tables ? 0 : 0; const all = {};
    BOOKS.concat(DOCS, RECS.map(x => x[0])).forEach(t => { if (Config.has(t) && !SKIPT.test(t)) all[t] = JSON.stringify(Store.all(t).map(r => { const c = Object.assign({}, r); delete c._row; delete c._ys; return c; })); }); return all; };
  const before = sig();
  const opened = {}; recs.forEach(r => { const x = api(r.a, { id: r.id }, dt); opened[r.id] = x.ok; });
  const base = {};   // what each holder may open with every part on (some screens open only one's own records)
  recs.forEach(r => people.filter(p => p.ctx.canRole(spec(r.a).p)).forEach(p => { base[p.u.id + r.id] = api(r.a, { id: r.id }, p.tok).ok; }));
  ck('pass 4: ' + recs.length + ' records of ' + [...new Set(recs.map(r => r.t))].length + ' kinds open for the DigiTrans account with every part on', recs.length >= 4 && recs.every(r => opened[r.id]), recs.filter(r => !opened[r.id]).map(r => r.a));
  const switches = [['desk'], ['full'], ['desk'], ['sales'], ['accounts'], ['full'], [null, { receiving: false }], [null, { receiving: true }]];
  const logCount = () => Store.all('wf.audit_log').filter(x => x.schema_table === 'cfg.settings' && x.action === 'switch').length;
  let n0 = logCount(), applied = 0;
  const holders = r => people.filter(p => p.ctx.canRole(spec(r.a).p));
  switches.forEach(([prod, parts]) => {
    const label = prod || JSON.stringify(parts);
    const r = api('parts.apply', prod ? { product: prod, reason: 'pass 4 ' + label } : { parts, reason: 'pass 4 ' + label }, dt);
    ck('pass 4: switch to ' + label, r.ok, r); if (r.ok) applied++;
    ck('pass 4: ' + label + ': one edit-log row a switch (' + applied + ')', logCount() - n0 === applied, logCount() - n0);
    const off = dtPartsOff_(co); let wrong = [];
    recs.forEach(rec => {
      const hidden = dtTableHidden_(off, rec.t);
      holders(rec).forEach(p => { const x = api(rec.a, { id: rec.id }, p.tok), want = !hidden && base[p.u.id + rec.id]; if (x.ok !== want || (!x.ok && hidden && x.errors[0].code !== 'no_access')) wrong.push(p.u.login + ' ' + rec.a + ' ' + (x.ok ? 'ok' : x.errors[0].code) + ' want ' + want); });
      const d = api(rec.a, { id: rec.id }, dt); if (!d.ok && opened[rec.id]) wrong.push('digitrans ' + rec.a);
    });
    ck('pass 4: ' + label + ': each record opens for the people whose roles let them unless its part is off; the same sign-in follows the switch; never refused to the DigiTrans account', !wrong.length, wrong.slice(0, 6));
  });
  const after = sig(), changed = Object.keys(before).filter(t => before[t] !== after[t]);
  ck('pass 4: nothing lost or changed in the records by switching (' + Object.keys(before).length + ' tables)', !changed.length, changed);
  ck('pass 4: back on full: every record opens for every holder again', recs.every(rec => holders(rec).every(p => api(rec.a, { id: rec.id }, p.tok).ok === base[p.u.id + rec.id])));
  // a client user cannot switch, the client Super admin included
  const sup = api('users.save', { name: 'Pass Four Super', login: 'p4super' + Date.now() + '@demo.in', roles: ['CLIENT_SUPER'] }, dt);
  const supTok = sup.ok ? (api('auth.signIn', { login: Store.get('mdm.user', sup.data.id || Store.find('mdm.user', u => /^p4super/.test(u.login))[0].id).login, secret: sup.data.tempPin }).data || {}).token : null;
  if (supTok) api('auth.changeSecret', { secret: '583920', confirm: '583920' }, supTok);
  const tryers = people.concat(supTok ? [{ u: { login: 'client super' }, tok: supTok }] : []);
  const let0 = Object.keys(dtPartsOff_(co)).join();
  const bad = tryers.filter(p => { const x = api('parts.apply', { product: 'desk', reason: 'mine' }, p.tok); return x.ok || x.errors[0].code !== 'no_access'; }).map(p => p.u.login);
  ck('pass 4: every client user\'s parts.apply refused (' + tryers.length + ' people, the client Super admin too)', supTok && !bad.length && Object.keys(dtPartsOff_(co)).join() === let0 && logCount() - n0 === applied, bad);
  // a form opened before a switch: the item's stock columns are kept when it is saved after Stores went off
  const editor = people.find(p => p.ctx.canRole('mdm.item.edit') && p.ctx.can('mdm.item.edit'));
  const it = Store.all('mdm.item').filter(x => !x.deleted_at && x.status !== 'inactive')[0];
  if (editor && it) {
    const g = api('items.get', { id: it.id }, editor.tok);
    const was = Store.get('mdm.item', it.id).reorder_level;
    ck('pass 4: switch to sales while the item form is open', api('parts.apply', { product: 'sales', reason: 'pass 4 stale form' }, dt).ok);
    const sv = g.ok ? api('items.save', Object.assign({}, g.data.item, { reorder_level: Number(was || 0) + 7 }), editor.tok) : g;
    const okOrRefused = sv.ok || (sv.errors && sv.errors[0].code !== 'no_access');
    ck('pass 4: the stale form saves (or is refused for its own reasons), its reorder level (Stores, off) kept', okOrRefused && String(Store.get('mdm.item', it.id).reorder_level) === String(was), [sv.ok ? 'saved' : sv.errors, was, Store.get('mdm.item', it.id).reorder_level]);
    api('parts.apply', { product: 'full', reason: 'pass 4 back' }, dt);
  } else res.push(['pass 4: (no item editor in this data: stale form not tried)', true, '']);
  // two companies, different products: a person in both sees each company's own parts after company.switch
  const B = api('companies.add', { legal_name: 'Pass Four Traders LLP', trade_name: 'Pass Four Traders', constitution: 'llp', pan: 'AAKFP' + (1000 + Math.floor(Math.random() * 8999)) + 'Q', state_code: '32', city: 'Kochi' }, dt);
  if (B.ok) {
    api('company.switch', { id: B.data.id }, dt); const pb = api('parts.apply', { product: 'desk', reason: 'B desk' }, dt); api('company.switch', { id: co }, dt);
    const both = people.find(p => p.ctx.canRole('purchase.purchase_order.view') && p.ctx.canRole('sales.sales_order.view')) || people.find(p => p.ctx.canRole('purchase.purchase_order.view'));
    if (both && pb.ok) {
      const row = Store.get('mdm.user', both.u.id), roles = Store.find('mdm.user_role', x => x.user_id === row.id && !x.deleted_at).map(x => (Store.get('mdm.role', x.role_id) || {}).code).filter(Boolean);
      api('company.switch', { id: B.data.id }, dt); const us = api('users.save', { id: row.id, version: row.version, name: row.display_name || row.name, login: row.login, roles }, dt); api('company.switch', { id: co }, dt);
      if (!us.ok) res.push(['pass 4: ' + both.u.login + ' given roles in B', false, JSON.stringify(us).slice(0, 300) + ' ' + roles.join()]);
      const tilesA = (api('me', {}, both.tok).data.tiles || []).map(x => x.a);
      const sw = api('company.switch', { id: B.data.id }, both.tok), tilesB = sw.ok ? (api('me', {}, both.tok).data.tiles || []).map(x => x.a) : [];
      api('company.switch', { id: co }, both.tok);
      const tilesA2 = (api('me', {}, both.tok).data.tiles || []).map(x => x.a);
      ck('pass 4: two companies: B on desk hides B\'s sales and bills for ' + both.u.login + ', A (full) unchanged after switching back', sw.ok && tilesB.indexOf('order') < 0 && tilesB.indexOf('supplier_bill') < 0 && tilesA2.join() === tilesA.join(), { sw: sw.ok ? 'ok' : sw.errors, tilesB, same: tilesA2.join() === tilesA.join() });
    } else res.push(['pass 4: (two companies: no purchase person or B not switched)', !!both, JSON.stringify(pb).slice(0, 200)]);
  } else res.push(['pass 4: second company not added', false, JSON.stringify(B).slice(0, 300)]);
}

/** Pass 5: every register of each product, as each client user: the PDF and the Excel file equal the screen. */
function pass5(res, co) {
  const ck = (n, c, d) => res.push([n, !!c, c ? '' : String(JSON.stringify(d)).slice(0, 400)]);
  const SIB = path.join(__dirname, '../../../digitrans-purchase/node_modules/xlsx'), XLIB = process.env.XLSX_LIB || (fs.existsSync(SIB) ? SIB : null);   // SheetJS 0.18.5, as xlsxfile.js
  let XLSX = null, box = null;
  if (XLIB) {
    const vm = require('vm'); XLSX = require(XLIB);
    const page = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
    const fn = n => { const i = page.indexOf('function ' + n + '('); let d = 0; for (let k = page.indexOf('{', i); k < page.length; k++) { if (page[k] === '{') d++; else if (page[k] === '}' && !--d) return page.slice(i, k + 1); } };
    const cap = {}; Store.all('cfg.ui_text').forEach(r => { cap[r.key] = r.en; });
    box = { XLSX, S: {}, out: null, console, withXlsx: f => f(), T: (k, f) => f, toast: () => {}, esc: x => String(x), ms: n => '', $: () => null,
      opt: c => cap['opt.' + c] || cap['status.' + c] || c, isoDay: d => typeof d.toISOString === 'function' ? d.toISOString().slice(0, 10) : String(d).slice(0, 10) };
    vm.createContext(box); vm.runInContext([fn('xlsxCell'), fn('xlsxDownload')].join('\n'), box);
    XLSX.writeFile = (wb, name) => { box.out = { name, bytes: XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) }; };
    box.__run = c => vm.runInContext(c, box);
  }
  const reset = u => Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_attempts: 0, must_change_secret: false, mfa_enabled: false }) }]);
  const signIn = u => { reset(Store.get('mdm.user', u.id)); const r = api('auth.signIn', { login: u.login, secret: '111222' }); return r.ok ? r.data.token : null; };
  const dt = signIn(Store.find('mdm.user', x => x.login === 'digitrans.admin')[0]);
  const people = Store.all('mdm.user').filter(u => !u.deleted_at && u.status === 'active' && !dtBool_(u.is_protected)).map(u => ({ u, tok: signIn(u) })).filter(p => p.tok);
  const html = d => Buffer.from(d.dataUrl.split(',')[1], 'base64').toString('utf8');
  ['full', 'desk', 'sales', 'accounts'].forEach(prod => {
    const ap = api('parts.apply', { product: prod, reason: 'pass 5 ' + prod }, dt);
    if (!ap.ok && !/Nothing to change/.test(JSON.stringify(ap))) { ck('pass 5: switch to ' + prod, false, ap); return; }
    const seen = {}, bad = []; let n = 0, rows = 0, cells = 0;
    people.forEach(p => {
      const l = api('registers.list', {}, p.tok); if (!l.ok) return;
      l.data.registers.forEach(g => {
        if (seen[g.id]) return; seen[g.id] = 1;
        const run = api('registers.run', { id: g.id }, p.tok), pdf = api('registers.pdf', { id: g.id }, p.tok);
        if (!run.ok) { bad.push(g.no + ' run refused'); return; }
        if (!pdf.ok) { bad.push(g.no + ' pdf refused ' + JSON.stringify(pdf.errors)); return; }
        n++; const r = run.data, h = html(pdf.data); rows += r.rows.length;
        if (h.indexOf(dtHtmlEsc_(r.title.toUpperCase())) < 0 || h.indexOf(g.no) < 0) bad.push(g.no + ' pdf title');
        const first = r.columns[0];
        if (first && (first.kind || 'text') === 'text') r.rows.slice(0, REG_PDF_MAX_).forEach(x => { if (x[first.k] && h.indexOf(dtHtmlEsc_(String(x[first.k]))) < 0) bad.push(g.no + ' pdf row ' + x[first.k]); });
        r.columns.forEach(c => { if (c.total != null && h.indexOf(dtPdfN_(c.total)) < 0) bad.push(g.no + ' pdf total ' + c.k); });
        if (box) {
          box.out = null; box.COLS = r.columns; box.DATA = r.rows.map(x => r.columns.map(c => x[c.k]));
          box.__run('xlsxDownload(NAME, COLS, DATA)'.replace('NAME', JSON.stringify(g.no + ' ' + r.title)));
          const ws = XLSX.read(box.out.bytes, { type: 'buffer', cellNF: true }).Sheets[XLSX.read(box.out.bytes, { type: 'buffer' }).SheetNames[0]];
          const cell = (i, j) => ws[XLSX.utils.encode_cell({ r: i, c: j })];
          r.columns.forEach((c, j) => { if (!cell(0, j) || String(cell(0, j).v) !== String(c.label)) bad.push(g.no + ' xlsx heading ' + c.label); });
          r.rows.forEach((x, i) => r.columns.forEach((c, j) => {
            cells++; const v = x[c.k], w = cell(i + 1, j), k = c.kind || 'text';
            if (v == null || v === '') { if (w && w.v !== '' && w.v != null) bad.push(g.no + ' xlsx blank ' + c.k); return; }
            if (k === 'money' || k === 'num' || k === 'pct') { if (!w || w.t !== 'n' || Math.abs(w.v - Number(v)) > 0.005) bad.push(g.no + ' xlsx number ' + c.k + ' ' + v + ' ' + (w && w.v)); }
            else if (k === 'datetime') { const t = new Date(v).getTime(); if (!w || w.t !== 'n' || Math.abs(w.v - ((t + 19800000) / 864e5 + 25569)) > 1 / 1440 || !/h/.test(w.z || '')) bad.push(g.no + ' xlsx date and time ' + c.k + ' ' + v + ' ' + (w && w.v)); }
            else if (k === 'date') { const dc = w && w.t === 'n' ? XLSX.SSF.parse_date_code(w.v) : null, ymd = dc ? dc.y + '-' + String(dc.m).padStart(2, '0') + '-' + String(dc.d).padStart(2, '0') : w && String(w.v); if (ymd !== box.isoDay(new Date(v)) && ymd !== String(v).slice(0, 10)) bad.push(g.no + ' xlsx date ' + c.k + ' ' + v + ' ' + ymd); }
            else if (k === 'status') { if (!w || String(w.v) !== String(box.opt(v))) bad.push(g.no + ' xlsx status ' + c.k + ' ' + v + ' ' + (w && w.v)); }
            else if (!w || String(w.v) !== String(v)) bad.push(g.no + ' xlsx text ' + c.k + ' ' + String(v).slice(0, 30) + ' ' + (w && String(w.v).slice(0, 30)));
          }));
        }
      });
    });
    ck('pass 5: ' + prod + ': ' + n + ' registers (' + rows + ' rows' + (box ? ', ' + cells + ' Excel cells' : ', Excel skipped: set XLSX_LIB') + '): PDF and Excel equal the screen', n > 0 && !bad.length, bad.slice(0, 8));
  });
  api('parts.apply', { product: 'full', reason: 'pass 5 back' }, dt);
}

// ---------------------------------------------------------------- the parent: Help flowcharts, then the runs
function main() {
  const { check, signInAs, addUser, done } = require('./lib.js');
  const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 400)); return r.data; };
  // ---- pass 1 finding: flowcharts of parts that are off were sent to everyone (Help › Workflow)
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pe = addUser(dt, 'Dev Purchase', 'dev22d@demo.in', ['PURCHASE_EXEC']);
  const sm = addUser(dt, 'Sona Sales', 'sona22d@demo.in', ['SALES_MGR']);
  const flowIds = t => ok(api('help.guide', {}, t), 'guide').flows.map(f => f.id);
  check('full: every flowchart, as before', flowIds(pe).length === HELP_FLOWS.length, flowIds(pe));
  ok(api('parts.apply', { product: 'desk', reason: 'pass 1' }, dt), 'desk');
  ok(api('parts.apply', { parts: { receiving: false, onhand: false }, reason: 'desk part alone' }, dt), 'desk alone');   // Drop 23.7: the Purchase desk holds receiving and onhand; these checks are of the desk part alone
  const g = ok(api('help.guide', {}, pe), 'guide desk'), ids = g.flows.map(f => f.id), seen = {}; g.topics.forEach(t => { seen[t.id] = 1; });
  ['o2c', 'payroll', 'attendance', 'leave', 'recruitment', 'exit', 'grn', 'r2r'].forEach(f => check('desk: no flowchart ' + f, ids.indexOf(f) < 0, ids));
  check('desk: the request-to-pay flowchart stays', ids.indexOf('p2p') >= 0, ids);
  const p2p = g.flows.find(f => f.id === 'p2p') || { nodes: [], edges: [] }, byNode = {}; HELP_FLOWS.find(f => f.id === 'p2p').nodes.forEach(n => { byNode[n[0]] = n[5]; });
  check('desk: p2p has no box about receiving, supplier bills or paying', !p2p.nodes.some(n => ['receive', 'inspect', 'supplier_bill', 'pay', 'gate', 'queue'].indexOf(byNode[n.id]) >= 0), p2p.nodes.map(n => byNode[n.id]));
  const nodeIds = {}; p2p.nodes.forEach(n => { nodeIds[n.id] = 1; });
  check('desk: p2p keeps only arrows between boxes it shows', p2p.edges.every(e => nodeIds[e[0]] && nodeIds[e[1]]) && p2p.edges.length > 0, p2p.edges);
  check('desk: no box links a flowchart left out', g.flows.every(f => f.nodes.every(n => !n.link || ids.indexOf(n.link) >= 0)));
  check('desk: no topic points at a flowchart left out', g.topics.every(t => !t.flow || ids.indexOf(t.flow) >= 0), g.topics.filter(t => t.flow && ids.indexOf(t.flow) < 0).map(t => t.id + '→' + t.flow));
  check('desk: the DigiTrans account still has every flowchart', flowIds(dt).length === HELP_FLOWS.length);
  // ---- pass 1 (page) finding: the GST rate tables are CORE (design: GST rates belong to no part), though their module C2 is in Accounts
  { const sp = dtImportSpec_(Auth.user(pe)), m = {}; Object.keys(sp).forEach(k => { m[k] = sp[k].perm; });
    check('the Import tile list of rights (IMPORT_PERMS_) matches every import kind', JSON.stringify(m) === JSON.stringify(IMPORT_PERMS_), [m, IMPORT_PERMS_]); }
  ['mdm.hsn_sac', 'mdm.tax_code', 'mdm.gst_state'].forEach(t => check('GST rates are CORE: ' + t + ' belongs to no part', !dtPartsOfTable_(t).length, dtPartsOfTable_(t)));
  // ---- pass 2 finding: actions that check their rights inside answered whatever the parts (pay.mine, att.requests, expclaims.list…)
  const maps = Object.keys(global).filter(k => /_ACTIONS$/.test(k) && global[k] && typeof global[k] === 'object').concat(['ACTIONS']), nop = [];
  maps.forEach(m => Object.keys(global[m]).forEach(a => { const x = global[m][a]; if (x && typeof x.fn === 'function' && !x.p && !x.any && nop.indexOf(a) < 0) nop.push(a); }));
  const unplaced = nop.filter(a => !dtActionParts_(a).length && !(typeof ACTION_CORE_ !== 'undefined' && ACTION_CORE_.test(a)));
  check('every action that checks its rights inside (' + nop.length + ') has its parts (ACTION_PARTS_) or is CORE (ACTION_CORE_)', typeof ACTION_CORE_ !== 'undefined' && !unplaced.length, unplaced);
  ['pay.mine', 'att.requests', 'expclaims.list', 'exit.mine', 'loan.list', 'rec.home', 'comm.mine', 'bud.overList', 'jd.mine', 'grn.create', 'vendors.status'].forEach(a => {
    const who = a === 'vendors.status' ? sm : pe;   // desk is on: vendors.status is tried in the Sales product below
    if (a === 'vendors.status') return;
    const r = api(a, {}, who); check('desk: ' + a + ' refused (its part is off)', !r.ok && r.errors[0].code === 'no_access', r);
  });
  check('desk: the DigiTrans account still calls pay.mine', api('pay.mine', {}, dt).ok || api('pay.mine', {}, dt).errors[0].code !== 'no_access');
  check('desk: help.guide, notices.list and items.save are CORE (not refused by the parts)', api('help.guide', {}, pe).ok && api('notices.list', {}, pe).ok && api('items.save', {}, pe).errors[0].code !== 'no_access');
  ok(api('parts.apply', { product: 'sales', reason: 'pass 1' }, dt), 'sales');
  { const r = api('vendors.status', {}, pe); check('sales: vendors.status refused (desk off)', !r.ok && r.errors[0].code === 'no_access', r); }
  const is = flowIds(sm);
  check('sales: o2c stays, p2p and payroll go', is.indexOf('o2c') >= 0 && is.indexOf('p2p') < 0 && is.indexOf('payroll') < 0, is);
  ok(api('parts.apply', { product: 'full', reason: 'pass 1' }, dt), 'full');
  check('full again: every flowchart', flowIds(pe).length === HELP_FLOWS.length);

  // ---- passes 3, 4, 5: the runs
  const run = (spec) => {
    const r = cp.spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { D22D_CHILD: JSON.stringify(spec) }), encoding: 'utf8', maxBuffer: 1 << 28 });
    const line = (r.stdout || '').split('\n').filter(l => l.indexOf('D22D_RESULT ') === 0).pop();
    if (!line) { console.log('child ' + JSON.stringify(spec) + ' gave no result: ' + (r.stderr || '').slice(-800)); return null; }
    return JSON.parse(line.slice(12));
  };
  const compare = (what, a, b) => {
    if (!a || !b) { check(what + ': both runs finished', false, [!!a, !!b]); return; }
    const diffs = [];
    Object.keys(a.books).forEach(t => {
      const x = a.books[t], y = b.books[t] || [];
      if (x.length !== y.length) { diffs.push(t + ' rows ' + x.length + ' vs ' + y.length); return; }
      for (let i = 0; i < x.length; i++) { const s = JSON.stringify(x[i]), u = JSON.stringify(y[i]); if (s !== u) { diffs.push(t + '#' + i + ' ' + s.slice(0, 200) + ' VS ' + u.slice(0, 200)); break; } }
    });
    const n = t => (a.books[t] || []).length;
    check(what + ': journals (' + n('fin.journal_line') + ' lines), tax lines, stock ledger (' + n('purchase.stock_ledger') + '), open items (' + n('fin.open_item') + '), allocations, documents and approval steps (' + n('wf.approval_step') + ') equal row by row', !diffs.length, diffs.slice(0, 4));
    check(what + ': the integrity check is clean in both runs', a.integrity && b.integrity && a.integrity.issues === 0 && b.integrity.issues === 0, [a.integrity, b.integrity]);
  };
  const d4full = run({ test: 'drop4.js', keep: null, pass45: true }), d4sales = run({ test: 'drop4.js', keep: ['sales', 'onhand'] });
  compare('pass 3: drop4 order to cash, full vs Sales', d4full, d4sales);
  check('pass 3: drop4 posts journals and stock (the comparison is not empty)', d4full && d4full.books['fin.journal_line'].length > 10 && d4full.books['purchase.stock_ledger'].length > 3, d4full && d4full.books['fin.journal_line'].length);
  const d5full = run({ test: 'drop5.js', keep: null, stopAt: 'grn.create', pass45: true }), d5desk = run({ test: 'drop5.js', keep: ['desk'], stopAt: 'grn.create', exitAtStop: true });
  compare('pass 3: drop5 request to order, full vs Purchase desk (to the first goods receipt)', d5full, d5desk);
  check('pass 3: drop5 had orders and approvals before the first receipt', d5full && d5full.books['purchase.purchase_order'].length > 0 && d5full.books['wf.approval_step'].length > 0, d5full && d5full.books['purchase.purchase_order'].length);
  const d5page = run({ test: 'drop5.js', keep: null, page: true });
  check('drop5 page finds: the run finished', !!d5page);
  [['drop4', d4full], ['drop5', d5full], ['drop5', d5page]].forEach(([w, r]) => { if (!r) return; r.p4.concat(r.p5).forEach(([n, c, d]) => check(w + ' ' + n, c, d)); });
  done();
}
