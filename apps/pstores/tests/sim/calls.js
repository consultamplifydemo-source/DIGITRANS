// The app is a cut copy of the full system: files of other departments are gone. Apps Script runs the files as one script, so a
// call to a function that went with them fails only when that screen is used. This reads every src/*.gs (acorn) and lists:
//  - names called or passed (dtX..., apiX...) that no file defines;
//  - constants in capitals (SALES_ACTIONS, ARCHIVE_UNITS...) used and defined nowhere;
//  - X.y( on the engine objects (Store, Tx, Ledger, Stock, Tax, Numbers, Auth, Config, Jobs, Archive) where y is defined nowhere;
//  - actions of the dispatch tables (every *_ACTIONS object, dtIndRegister_ maps) whose handler is not defined.
// A use inside a typeof guard (typeof X !== 'undefined' && X..., typeof X === 'function' ? X() : ..., if (typeof X ...) {...}) counts as safe.
// Exits 1 with the list. DT_SRC=<dir> checks another tree.
const fs = require('fs'), path = require('path');
const acorn = require('acorn');
const SRC = process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '..', '..', 'src');
const OBJECTS = ['Store', 'Tx', 'Ledger', 'Stock', 'Tax', 'Numbers', 'Auth', 'Config', 'Jobs', 'Archive'];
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

if (missing.size) {
  [...missing.keys()].sort().forEach(k => console.log('MISSING ' + k + '  (' + [...missing.get(k)].join(', ') + ')'));
  console.log(missing.size + ' MISSING (' + files.length + ' files, ' + actions + ' actions)');
  process.exit(1);
}
console.log('ALL PASSED (' + files.length + ' files, ' + defined.size + ' names, ' + actions + ' actions, 0 missing)');
