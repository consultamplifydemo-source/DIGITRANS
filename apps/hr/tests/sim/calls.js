// The app is a cut copy of the full system: files of other departments are gone. Apps Script runs the files as one script, so a
// call to a function that went with them fails only when that screen is used. This reads every src/*.gs (acorn) and lists:
//  - names called or passed (dtX..., apiX...) that no file defines;
//  - constants in capitals (SALES_ACTIONS, ARCHIVE_UNITS...) used and defined nowhere;
//  - X.y( on the engine objects (Store, Tx, Ledger, Stock, Tax, Numbers, Auth, Config, Jobs, Archive, Modules, Rules, Audit, Crypto) where y is defined nowhere;
//  - table names ('<schema>.<name>') passed to Store.*, tx.*, Config.table or listed in an array constant that are not tables of this
//    app's dictionary, unless the use is guarded by Store.leftOut or Config.has (a reference into another department's app);
//  - actions of the dispatch tables (every *_ACTIONS object, dtIndRegister_ maps) whose handler is not defined.
// A use inside a typeof guard (typeof X !== 'undefined' && X..., typeof X === 'function' ? X() : ..., if (typeof X ...) {...}) counts as safe.
//  - typeof guards on a name no file defines (a call into a file of another department's app: a dead branch to remove).
// Exits 1 with the list. DT_SRC=<dir> checks another tree.
const fs = require('fs'), path = require('path');
const acorn = require('acorn');
const SRC = process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '..', '..', 'src');
const OBJECTS = ['Store', 'Tx', 'Ledger', 'Stock', 'Tax', 'Numbers', 'Auth', 'Config', 'Jobs', 'Archive', 'Modules', 'Rules', 'Audit', 'Crypto'];
const NAME_RX = /^(dt|api)[A-Z]/, CONST_RX = /^[A-Z][A-Z0-9_]*_[A-Z0-9_]*$|^[A-Z]{2,}[A-Z0-9]*$/;
// Globals of Apps Script and JavaScript that look like constants
const KNOWN = new Set(['JSON', 'NaN', 'URL', 'DT', 'XLSX', 'UTC']);

const files = fs.readdirSync(SRC).filter(f => /\.gs$/.test(f)).sort();
const asts = files.map(f => ({ f, ast: acorn.parse(fs.readFileSync(path.join(SRC, f), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true }) }));

function walk(node, parents, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node, parents);
  parents.push(node);
  for (const k of Object.keys(node)) {
    if (k === 'type' || k === 'start' || k === 'end' || k === 'loc') continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && walk(c, parents, visit));
    else if (v && typeof v.type === 'string') walk(v, parents, visit);
  }
  parents.pop();
}

// 1. what is defined
const defined = new Set(), members = {};
OBJECTS.forEach(o => { members[o] = new Set(); });
const declare = p => {
  if (!p) return;
  if (p.type === 'Identifier') defined.add(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => declare(q.value || q.argument));
  else if (p.type === 'ArrayPattern') p.elements.forEach(declare);
  else if (p.type === 'AssignmentPattern') declare(p.left);
  else if (p.type === 'RestElement') declare(p.argument);
};
const keyName = k => k && (k.type === 'Identifier' ? k.name : k.type === 'Literal' ? String(k.value) : null);
asts.forEach(({ ast }) => walk(ast, [], (n) => {
  if ((n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression') && n.id) defined.add(n.id.name);
  if (n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression') n.params.forEach(declare);
  if (n.type === 'CatchClause') declare(n.param);
  if (n.type === 'VariableDeclarator') {
    declare(n.id);
    if (n.id.type === 'Identifier' && members[n.id.name] && n.init && n.init.type === 'ObjectExpression') n.init.properties.forEach(p => { const k = keyName(p.key); if (k) members[n.id.name].add(k); });
  }
  if (n.type === 'AssignmentExpression') {
    if (n.left.type === 'Identifier') defined.add(n.left.name);
    if (n.left.type === 'MemberExpression' && n.left.object.type === 'Identifier' && members[n.left.object.name] && !n.left.computed) members[n.left.object.name].add(n.left.property.name);
  }
}));

// 2. guards: is `name` inside a typeof guard among the parents?
const hasTypeof = (node, name) => { let hit = false; walk(node, [], n => { if (n.type === 'UnaryExpression' && n.operator === 'typeof' && n.argument.type === 'Identifier' && n.argument.name === name) hit = true; }); return hit; };
function guarded(name, node, parents) {
  const chain = parents.concat([node]);
  for (let i = chain.length - 2; i >= 0; i--) {
    const p = chain[i], c = chain[i + 1];
    if (p.type === 'UnaryExpression' && p.operator === 'typeof') return true;
    if (p.type === 'LogicalExpression' && p.right === c && hasTypeof(p.left, name)) return true;
    if (p.type === 'ConditionalExpression' && (p.consequent === c || p.alternate === c) && hasTypeof(p.test, name)) return true;
    if (p.type === 'IfStatement' && (p.consequent === c || p.alternate === c) && hasTypeof(p.test, name)) return true;
  }
  return false;
}

// 3. what is used
const missing = new Map();
const note = (what, where) => { if (!missing.has(what)) missing.set(what, new Set()); missing.get(what).add(where); };
asts.forEach(({ f, ast }) => walk(ast, [], (n, parents) => {
  const parent = parents[parents.length - 1];
  if (n.type === 'Identifier') {
    if (parent && parent.type === 'MemberExpression' && parent.property === n && !parent.computed) return;
    if (parent && (parent.type === 'Property' || parent.type === 'MethodDefinition') && parent.key === n && !parent.computed && parent.value !== n) return;
    if (parent && parent.type === 'LabeledStatement') return;
    const name = n.name;
    if (!(NAME_RX.test(name) || CONST_RX.test(name)) || defined.has(name) || KNOWN.has(name)) return;
    if (guarded(name, n, parents)) return;
    note(name, f);
  }
  if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && !n.callee.computed && n.callee.object.type === 'Identifier' && members[n.callee.object.name]) {
    const o = n.callee.object.name, m = n.callee.property.name;
    if (!members[o].has(m)) note(o + '.' + m, f);
  }
}));

// 3b. dead guards: typeof X on a name no kept file defines guards a call into a file that went with another department
const GLOBALS = new Set(['Drive', 'XLSX', 'module', 'require', 'process', 'Session', 'DocumentApp', 'globalThis', 'window', 'console', 'Utilities', 'SpreadsheetApp', 'DriveApp', 'CacheService', 'LockService', 'PropertiesService', 'ScriptApp', 'MailApp', 'HtmlService', 'UrlFetchApp', 'Logger', 'ContentService', 'GmailApp', 'Charts']);
// Guards that stay: names defined outside src on purpose
const GUARD_OK = {
  DT_HIST_SCAN_MS_: 'test hook the simulator sets (History.gs scan budget)',
  DT_HIST_BUDGET_MS_: 'test hook the simulator sets (History.gs time budget)',
  DT_DASH_BUDGET_MS_: 'test hook the simulator sets (Dashboards.gs time budget, Drop 25)',
  DT_SIM_: 'set by the simulator, so scenarios run there (Scenario.gs)',
  dtHelpPack_: 'written by tools/build.js into the built tree only (unpacks the Help data)'
};
asts.forEach(({ f, ast }) => walk(ast, [], (n) => {
  if (n.type === 'UnaryExpression' && n.operator === 'typeof' && n.argument.type === 'Identifier' && !defined.has(n.argument.name) && !GLOBALS.has(n.argument.name) && !GUARD_OK[n.argument.name]) note('dead guard typeof ' + n.argument.name, f);
}));

// 4. dispatch tables: { 'action': { fn: handler } } in *_ACTIONS objects and dtIndRegister_({...})
const tables = [];
asts.forEach(({ f, ast }) => walk(ast, [], (n) => {
  if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && /ACTIONS$/.test(n.id.name) && n.init && n.init.type === 'ObjectExpression') tables.push({ f, name: n.id.name, obj: n.init });
  if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === 'dtIndRegister_' && n.arguments[0] && n.arguments[0].type === 'ObjectExpression') tables.push({ f, name: 'dtIndRegister_', obj: n.arguments[0] });
}));
let actions = 0;
tables.forEach(({ f, name, obj }) => obj.properties.forEach(p => {
  const a = keyName(p.key); if (!a || !p.value || p.value.type !== 'ObjectExpression') return;
  const fn = p.value.properties.find(q => keyName(q.key) === 'fn'); if (!fn) return;
  actions++;
  if (fn.value.type === 'Identifier' && !defined.has(fn.value.name)) note('action ' + a + ' -> ' + fn.value.name, f + ' ' + name);
}));

// 5. tables: a literal naming a table of another department's app, used to read or write, fails at run time (Config.table throws,
// a write throws left_out). Kept tables come from the app's dictionary.
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dictionary.json'), 'utf8')), th = dict.dd_table[0];
const KEPT = new Set(dict.dd_table.slice(1).map(r => r[th.indexOf('schema')] + '.' + r[th.indexOf('table')]));
const TABLE_RX = /^(mdm|purchase|sales|fin|hr|ops|wf|cfg|rpt)\.[a-z0-9_]+$/;
// a string of that shape is a table only when the full dictionary (source/dd-<ver>.json) has the table (purchase.payment_mode is a setting key)
const full = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'tools', 'dictionary', 'source', fs.readdirSync(path.join(__dirname, '..', '..', 'tools', 'dictionary', 'source')).filter(n => /^dd-.*\.json$/.test(n)).sort().pop()), 'utf8')), fh = full.dd_table[0];
const ALL = new Set(full.dd_table.slice(1).map(r => r[fh.indexOf('schema')] + '.' + r[fh.indexOf('table')]));
// DT_LEFT_OUT (Dictionary.gs) is the list of left-out tables itself, read by Store.leftOut
const LIST_OK = new Set(['DT_LEFT_OUT']);
const isGuardCall = n => n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && !n.callee.computed && n.callee.object.type === 'Identifier' &&
  ((n.callee.object.name === 'Store' && n.callee.property.name === 'leftOut') || (n.callee.object.name === 'Config' && n.callee.property.name === 'has'));
const hasGuard = node => { let hit = false; walk(node, [], n => { if (isGuardCall(n)) hit = true; }); return hit; };
function tableGuarded(node, parents) {
  const chain = parents.concat([node]);
  for (let i = chain.length - 2; i >= 0; i--) {
    const p = chain[i], c = chain[i + 1];
    if (isGuardCall(p)) return true;
    if (p.type === 'LogicalExpression' && p.right === c && hasGuard(p.left)) return true;
    if (p.type === 'ConditionalExpression' && (p.consequent === c || p.alternate === c) && hasGuard(p.test)) return true;
    if (p.type === 'IfStatement' && (p.consequent === c || p.alternate === c) && hasGuard(p.test)) return true;
  }
  return false;
}
let tableUses = 0;
asts.forEach(({ f, ast }) => walk(ast, [], (n, parents) => {
  if (n.type !== 'Literal' || typeof n.value !== 'string' || !TABLE_RX.test(n.value) || !ALL.has(n.value)) return;
  const parent = parents[parents.length - 1];
  let used = false;
  if (parent && parent.type === 'CallExpression' && parent.arguments.indexOf(n) >= 0 && parent.callee.type === 'MemberExpression' && parent.callee.object.type === 'Identifier') {
    const o = parent.callee.object.name, m = parent.callee.property && parent.callee.property.name;
    used = o === 'Store' || o === 'tx' || (o === 'Config' && m === 'table');
  }
  if (parent && parent.type === 'ArrayExpression') {   // listed in an array constant (top level: var X_ = [...] or nested arrays in one)
    for (let i = parents.length - 1; i >= 0; i--) {
      const q = parents[i];
      if (q.type === 'ArrayExpression') continue;
      if (q.type === 'VariableDeclarator' && q.id.type === 'Identifier' && CONST_RX.test(q.id.name) && !LIST_OK.has(q.id.name)) used = true;
      break;
    }
  }
  if (!used) return;
  tableUses++;
  if (KEPT.has(n.value) || tableGuarded(n, parents)) return;
  note('table ' + n.value, f);
}));

if (missing.size) {
  [...missing.keys()].sort().forEach(k => console.log('MISSING ' + k + '  (' + [...missing.get(k)].join(', ') + ')'));
  console.log(missing.size + ' MISSING (' + files.length + ' files, ' + actions + ' actions, ' + tableUses + ' table uses)');
  process.exit(1);
}
console.log('ALL PASSED (' + files.length + ' files, ' + defined.size + ' names, ' + actions + ' actions, ' + tableUses + ' table uses, 0 missing)');
