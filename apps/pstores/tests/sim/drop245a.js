// Drop 24.5 task 1: every table a call reads is recorded (Store._reads, whatever the path: a tab, the cache, memory, the tail, an
// archive file, another year), and every write to a data tab outside Store.apply renews that table's change mark (Store.forget).
// Later tasks keep lists on the device on the strength of these two: a missed read or a missed mark would serve a stale list.
// Purchase & Stores app: the archive reads are of purchase orders and supplier bills (sales are not in this app).
const { check, signInAs, done } = require('./lib.js');
const fs = require('fs'), path = require('path'), acorn = require('acorn');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 400)); return r.data; };
const reads = () => (typeof Store._readsList === 'function' ? Store._readsList() : null);
const has = (list, t) => !!list && list.indexOf(t) >= 0;

let dt = null;
try { dt = signInAs('digitrans.admin', '246810', '730524'); } catch (e) { check('sign in', false, e.message); }

// --- reads recorded: warmed tables (and the sign-in tables)
if (dt) {
  ok(api('items.list', {}, dt), 'items.list');
  const l1 = reads();
  check('reads recorded: Store._readsList is a function', typeof Store._readsList === 'function');
  check('reads recorded: warmed tables (mdm.item)', has(l1, 'mdm.item'), l1);
  ['mdm.user', 'mdm.user_role', 'mdm.role_permission'].forEach(t => check('reads recorded: sign-in table ' + t, has(l1, t), l1));
  check('reads recorded: the list is sorted', !!l1 && l1.join('|') === l1.slice().sort().join('|'));

  // --- second call in memory: Store._memo kept (as the simulator does), the tables still recorded
  ok(api('items.list', {}, dt), 'items.list again');
  const l2 = reads();
  check('reads recorded: second call in memory still has mdm.item', has(l2, 'mdm.item'), l2);
  ['mdm.user', 'mdm.user_role', 'mdm.role_permission'].forEach(t => check('reads recorded: second call has ' + t, has(l2, t), l2));
  check('reads recorded: mdm.item was in memory before the second call', !!Store._memo['mdm.item']);

  // --- reset at the start of every call
  ok(api('editlog.list', {}, dt), 'editlog.list');
  const l3 = reads();
  check('reads recorded: tail (editlog.list records wf.audit_log)', has(l3, 'wf.audit_log'), l3);
  check('reads recorded: reset each call (items not read by editlog.list)', !has(l3, 'mdm.item'), l3);

  // --- get from _known (rows found by tail), with the table not in memory
  const lg = Store.tail('wf.audit_log', 5); delete Store._memo['wf.audit_log'];
  Store._reads = {}; Store.get('wf.audit_log', lg[lg.length - 1].id);
  check('reads recorded: get from rows the tail found', has(reads(), 'wf.audit_log'), reads());
  Store._reads = {}; Store.get('mdm.uom', 'no-such-id');
  check('reads recorded: get of a table', has(reads(), 'mdm.uom'), reads());
  Store._reads = {}; Store.find('mdm.uom', () => true);
  check('reads recorded: find of a table in memory', has(reads(), 'mdm.uom'), reads());

  // --- archive reads
  Store._reads = {}; Archive.rows('purchase.purchase_order');
  check('reads recorded: archive rows', has(reads(), 'purchase.purchase_order'), reads());
  Store._reads = {}; Store.withArchive(() => Store.find('purchase.supplier_bill', () => true));
  check('reads recorded: find with the archive', has(reads(), 'purchase.supplier_bill'), reads());

  // --- other year files
  Store._reads = {}; Store._years('wf.audit_log');
  check('reads recorded: year files', has(reads(), 'wf.audit_log'), reads());
}

// --- (a) a save's marks are renewed again after its writes are sent (flush): a reader between apply and the flush sees the old rows
// with the mark the immediate forget gave; once the save is done the mark must differ from that one and the cached copy be void.
if (dt) {
  const { party } = require('./lib.js');
  const cache = CacheService.getScriptCache(), full = 'mdm.party', vk = Store._vk(full), tkn = Store._tk(full) + ':n';
  const old = JSON.parse(JSON.stringify(Store.all(full, true))), ev = global.__ev = [], origFlush = SpreadsheetApp.flush; let seen = null, gap = false, wrote = false;
  const origApply = Store.apply; Store.apply = function (t) { if (t === full) wrote = true; return origApply.apply(this, arguments); };
  SpreadsheetApp.flush = function () {   // just before the writes are sent: another execution reads the old rows with the mark just set, and caches them
    if (wrote && !seen) { gap = true; seen = cache.get(vk); Cache_.put(Store._tk(full), old); ev.push('reader'); }
    return origFlush.apply(this, arguments);
  };
  let r; try { r = api('parties.save', party({ name: 'Mark Gap Traders', phone: '9847024501' }), dt); } finally { Store.apply = origApply; SpreadsheetApp.flush = origFlush; global.__ev = null; }
  check('(a) the save went through', r && r.ok, r);
  check('(a) the reader came before the flush', gap && seen, { gap, seen });
  check('(a) after the save the mark differs from what the reader saw', !!cache.get(vk) && cache.get(vk) !== seen, [seen, cache.get(vk)]);
  const cc = Cache_.get(Store._tk(full));   // void, or cached again after the flush (then with the new party)
  check('(a) the copy the reader cached is void (or read again after the flush)', cc === null || cc.some(x => x.name === 'Mark Gap Traders'), cache.get(tkn));
  check('(a) nothing left to renew', typeof Store._dirty === 'object' && Object.keys(Store._dirty).length === 0, Store._dirty);
}

// --- (b) a set-up write (outside any save lock) is sent before its mark is renewed for good: setupAll ends with a flush, then the renewal
if (dt) {
  const g = Store.find('cfg.dashboard_widget', x => x.widget_id === 'st_value')[0];   // pstores: upgrade step 6 (dashboard defaults) adds it again
  if (g) Store.apply('cfg.dashboard_widget', [], [{ id: g.id, row: Object.assign({}, g, { widget_id: 'st_value_x', deleted_at: new Date() }) }]);
  const ev = global.__ev = [], cache = CacheService.getScriptCache(), origRenew = Store.renew;
  if (typeof origRenew === 'function') Store.renew = function () { ev.push('renew:' + Object.keys(Store._dirty).sort().join(',')); return origRenew.apply(this, arguments); };
  let before = null; const vk = Store._vk('cfg.dashboard_widget'), origForget = Store.forget;
  Store.forget = function (t) { if (t === 'cfg.dashboard_widget') { ev.push('forget:' + t); before = cache.get(vk); } return origForget.apply(this, arguments); };
  try { setupAll(); } finally { Store.forget = origForget; if (origRenew) Store.renew = origRenew; global.__ev = null; }
  const fi = ev.lastIndexOf('forget:cfg.dashboard_widget'), after = ev.slice(fi + 1), fl = after.indexOf('flush'), rn = after.findIndex(e => /^renew:/.test(e) && e.split(/[:,]/).indexOf('cfg.dashboard_widget') >= 0);
  check('(b) set-up wrote cfg.dashboard_widget again', fi >= 0 && Store.find('cfg.dashboard_widget', x => x.widget_id === 'st_value').length === 1, ev.slice(0, 20));
  check('(b) a flush after the set-up write, then its mark renewed', fl >= 0 && rn > fl, after.slice(0, 12));
}

// --- (c) a time-trigger run (no api(), no save lock around its own writes) renews what it wrote once its writes are sent: the 15-minute
// job finishing a cut-off save writes a data table through Store.apply (dtRecoverTx_ is stood in for by a redo of one mdm.uom row)
if (dt) {
  Store._dirty = {};
  const ev = global.__ev = [], origRec = dtRecoverTx_, origRenew = Store.renew, full = 'mdm.uom';
  Store.renew = function () { ev.push('renew:' + Object.keys(Store._dirty).sort().join(',')); return origRenew.apply(this, arguments); };
  global.dtRecoverTx_ = function () { const u = Store.all(full)[0]; Store.apply(full, [], [{ id: u.id, row: Object.assign({}, u, { updated_at: new Date() }) }]); ev.push('redo'); return { finished: 1 }; };
  try { jobDispatcher(); } finally { global.dtRecoverTx_ = origRec; Store.renew = origRenew; global.__ev = null; }
  const after = ev.slice(ev.indexOf('redo') + 1), fl = after.indexOf('flush'), rn = after.findIndex((e, i) => i > fl && /^renew:/.test(e) && e.split(/[:,]/).indexOf(full) >= 0);
  check('(c) the job redid the row', ev.indexOf('redo') >= 0, ev);
  check('(c) jobDispatcher flushes, then renews the table it wrote', fl >= 0 && rn > fl, after.slice(0, 12));
}

// --- (d) every top-level entry point (a function without a trailing _: triggers, the editor, clasp run) ends with the flush and renewal:
// its body is one try whose finally calls dtFlushRenew_(), unless listed here as one that writes nothing or does it otherwise
const ENTRY_OK = {
  doGet: 'serves the page; every call it leads to goes through api()',
  include: 'reads a page file',
  DtError: 'an error object',
  whereAmI: 'reads only',
  healthCheck: 'reads only',
  auditChainBreaks: 'reads only'
};
{
  const bad = [];
  fs.readdirSync(path.join(__dirname, '../../src')).filter(f => /\.gs$/.test(f)).forEach(file => {
    const code = fs.readFileSync(path.join(__dirname, '../../src', file), 'utf8'), ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script' });
    ast.body.filter(n => n.type === 'FunctionDeclaration' && !/_$/.test(n.id.name) && !ENTRY_OK[n.id.name]).forEach(n => {
      const b = n.body.body, t = b.length === 1 && b[0].type === 'TryStatement' ? b[0] : (b.length && b[b.length - 1].type === 'TryStatement' ? b[b.length - 1] : null);
      if (!t || !t.finalizer || !/dtFlushRenew_\(/.test(code.slice(t.finalizer.start, t.finalizer.end))) bad.push(file + ' ' + n.id.name);
    });
  });
  check('(d) every entry point ends with dtFlushRenew_ in a finally', bad.length === 0, bad);
}

// --- writes renew marks: a static scan of src/*.gs
// The guard is textual: a function passes when its text calls Store.forget anywhere, for any table, before or after the write; it does not
// prove the right table is forgotten, only that nobody writes a tab without thinking of the marks.
// Every function (a top-level function, or a method of a top-level object) that calls a write on a sheet must also call Store.forget,
// unless listed here with the reason.
const ALLOW = {
  'Store._writeAt': 'helper of Store.apply, which forgets the table',
  'Store._applyYears': 'helper of Store.apply, which forgets the table',
  'Archive._remove': 'helper of Archive._move, which forgets each table it moves',
  'Archive._header': 'writes the header row of an archive tab only (no rows a list reads)',
  'Cache_.put': 'the script cache, not a sheet',
  'Cache_.drop': 'the script cache, not a sheet',
  'dtUnlock_': 'releases the lock, writes nothing',
  'dtSetupAllRun_': 'renames the dictionary source tabs to dd_* and deletes the empty Sheet1 of new files; its data writes go through dtEnsureTab_ and dtSetupInsert_, which forget, and setupAll renews the marks after its flush',
  'dtSyncDictionary_': 'writes the dd_* catalogue tabs of the config file (the dictionary itself, read by Config.dd under a key with the dictionary version), no data tab',
  'dtEmpty_': 'works on files handed to it: the copy\'s own files (a copy has its own script and cache), or ours from reset.run, which forgets every table right after',
  'dtSealedOut_': 'only on the copy\'s own files (apiCopyFinish_): another script and another cache',
  'apiCopyFinish_': 'writes the copy\'s own files tab: another script and another cache',
  'dtCopyRecords_': 'only on the copy\'s own files: another script and another cache'
};
const WRITES = Object.assign(Object.create(null), { setValues: 1, setValue: 1, appendRow: 1, deleteRow: 1, deleteRows: 1, clear: 1, clearContent: 1, clearContents: 1,
  setFormula: 1, setFormulas: 1, setRichTextValue: 1, setRichTextValues: 1, deleteSheet: 1, insertSheet: 1, insertRows: 1, insertRowsAfter: 1, insertRowsBefore: 1,
  insertRowAfter: 1, insertRowBefore: 1, deleteColumns: 1, deleteColumn: 1 });
// verbs arrays and Drive files share: counted only on something that reads as a sheet or range (not DriveApp, a file or a folder)
const SHEET_ONLY = Object.assign(Object.create(null), { sort: 1, copyTo: 1, moveTo: 1, setName: 1 });
const sheetish = o => (o.type === 'CallExpression' && o.callee.type === 'MemberExpression' && /^(getRange|getDataRange|getSheetByName|getActiveSheet|insertSheet|getSheets)$/.test(o.callee.property.name || '')) ||
  (o.type === 'Identifier' && /^(sh|sheet|ysh|dest|ft|cs|cv|rng|range|tab)$/.test(o.name));
const SRC = path.join(__dirname, '../../src');
const offenders = [], seen = {};
fs.readdirSync(SRC).filter(f => /\.gs$/.test(f)).forEach(file => {
  const code = fs.readFileSync(path.join(SRC, file), 'utf8');
  let ast; try { ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true }); } catch (e) { check('parse ' + file, false, e.message); return; }
  const src = n => code.slice(n.start, n.end);
  // the name of the outermost function a write is in: a function declaration, var x = function, a method of a top-level object
  // (var X = { m: function }), or an assignment X.y = function; anything else is named by its line
  (function walk(node, unit, hint) {
    if (!node || typeof node.type !== 'string') return;
    if (!unit && /Function/.test(node.type)) unit = { name: node.id ? node.id.name : (hint || 'line ' + (code.slice(0, node.start).split('\n').length)), node: node };
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && !node.callee.computed && (WRITES[node.callee.property.name] || (SHEET_ONLY[node.callee.property.name] && sheetish(node.callee.object)))) {
      const name = unit ? unit.name : 'top level, line ' + code.slice(0, node.start).split('\n').length, key = file + ' ' + name;
      if (!seen[key]) { seen[key] = true; const body = unit ? src(unit.node) : ''; if (!/Store\.forget\(/.test(body) && !ALLOW[name]) offenders.push(key + ' (' + node.callee.property.name + ')'); }
    }
    let h = null;
    if (!unit) {
      if (node.type === 'VariableDeclarator') h = node.id.name;
      else if (node.type === 'AssignmentExpression') h = src(node.left);
      else if (node.type === 'Property' && hint) h = hint + '.' + (node.key.name || node.key.value);
      else if (node.type === 'ObjectExpression') h = hint;
    }
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (Array.isArray(v)) v.forEach(c => walk(c, unit, h)); else if (v && typeof v.type === 'string') walk(v, unit, h);
    }
  })(ast, null, null);
});
check('writes renew marks: every function that writes a sheet calls Store.forget', offenders.length === 0, offenders);
if (offenders.length) console.log('  offenders:\n  ' + offenders.join('\n  '));

done();
