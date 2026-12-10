// Drop 24.5 task 1: every table a call reads is recorded (Store._reads, whatever the path: a tab, the cache, memory, the tail, an
// archive file, another year), and every write to a data tab outside Store.apply renews that table's change mark (Store.forget).
// Later tasks keep lists on the device on the strength of these two: a missed read or a missed mark would serve a stale list.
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
  Store._reads = {}; Archive.rows('sales.sales_order');
  check('reads recorded: archive rows', has(reads(), 'sales.sales_order'), reads());
  Store._reads = {}; Store.withArchive(() => Store.find('sales.invoice', () => true));
  check('reads recorded: find with the archive', has(reads(), 'sales.invoice'), reads());

  // --- other year files
  Store._reads = {}; Store._years('wf.audit_log');
  check('reads recorded: year files', has(reads(), 'wf.audit_log'), reads());
}

// --- writes renew marks: a static scan of src/*.gs
// Every function (a top-level function, or a method of a top-level object) that calls a write on a sheet must also call Store.forget,
// unless listed here with the reason.
const ALLOW = {
  'Store._writeAt': 'helper of Store.apply, which forgets the table',
  'Store._applyYears': 'helper of Store.apply, which forgets the table',
  'Archive._remove': 'helper of Archive._move, which forgets each table it moves',
  'Archive._header': 'writes the header row of an archive tab only (no rows a list reads)',
  'Archive.sheet': 'makes an archive file and writes its row in the config files tab (cfg files is read through Config.files and its own cache key, dropped here)',
  'Cache_.put': 'the script cache, not a sheet',
  'Cache_.drop': 'the script cache, not a sheet',
  'dtUnlock_': 'releases the lock, writes nothing',
  'dtSyncDictionary_': 'writes the dd_* catalogue tabs of the config file (the dictionary itself, read by Config.dd under a key with the dictionary version), no data tab',
  'dtEmpty_': 'works on files handed to it: the copy\'s own files (a copy has its own script and cache), or ours from reset.run, which forgets every table right after',
  'dtSealedOut_': 'only on the copy\'s own files (apiCopyFinish_): another script and another cache',
  'apiCopyFinish_': 'writes the copy\'s own files tab: another script and another cache',
  'dtCopyRecords_': 'only on the copy\'s own files: another script and another cache'
};
const WRITES = Object.assign(Object.create(null), { setValues: 1, setValue: 1, appendRow: 1, deleteRow: 1, deleteRows: 1, clear: 1, clearContent: 1, clearContents: 1 });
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
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && !node.callee.computed && WRITES[node.callee.property.name]) {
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
