// Cuts an app's page (src/Index.html) to the screens it keeps: the PAGES.<name> = ... statements of the screens named in a list
// are taken out, then every top-level function and var no kept statement names (by a word anywhere in its text: code, strings,
// onclick attributes) is taken out, again and again until nothing more goes. Run it after hand edits to kept functions too.
//   node tools/apps/pagecut.js <app dir> [--drop page,page,...] [--dry]
// The list of pages dropped is also read from <app dir>/tools/pages-drop.txt (one name a line, # comments).
// Only the page's one <script> is touched; line endings are kept.
const fs = require('fs'), path = require('path');
const acorn = require('acorn');
const dir = path.resolve(process.argv[2] || '.');
const file = path.join(dir, 'src', 'Index.html');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const listFile = path.join(dir, 'tools', 'pages-drop.txt');
const drop = new Set((arg('--drop') || '').split(',').filter(Boolean));
if (fs.existsSync(listFile)) fs.readFileSync(listFile, 'utf8').split(/\r?\n/).map(s => s.replace(/#.*/, '').trim()).filter(Boolean).forEach(s => drop.add(s));
const dry = process.argv.includes('--dry');

const html = fs.readFileSync(file, 'utf8');
const open = html.indexOf('<script>'), close = html.lastIndexOf('</script>');
if (open < 0 || close < open || html.indexOf('<script', open + 1) < close && html.indexOf('<script', open + 1) > 0) throw new Error('expected one <script> in ' + file);
const head = html.slice(0, open + 8), code = html.slice(open + 8, close), tail = html.slice(close);
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script' });

// statements with their names
const nodes = ast.body.map(st => {
  let name = null, page = null;
  if (st.type === 'FunctionDeclaration') name = st.id.name;
  else if (st.type === 'VariableDeclaration' && st.declarations.length === 1 && st.declarations[0].id.type === 'Identifier') name = st.declarations[0].id.name;
  else if (st.type === 'ExpressionStatement' && st.expression.type === 'AssignmentExpression' && st.expression.left.type === 'MemberExpression' &&
    st.expression.left.object.type === 'Identifier' && st.expression.left.object.name === 'PAGES' && !st.expression.left.computed) page = st.expression.left.property.name;
  // a statement starts at the end of the one before it, so its comments go with it
  return { st, name, page };
});
nodes.forEach((n, i) => { n.from = i ? nodes[i - 1].st.end : 0; n.to = n.st.end; n.text = code.slice(n.st.start, n.st.end); });
// The names a statement uses: identifiers (not property names after a dot, not object keys) and the words inside its strings and
// templates (onclick="openX()" in built HTML, 'openX' in a map of openers). Regular expressions only test names, so they do not count.
// A function or var named twice is kept as long as either is used.
const WORD_RX = /(?<![\w$.])[A-Za-z_$][\w$]*/g;   // a word, not a property after a dot (S.csTab is not the function csTab)
const words = s => new Set(s.match(WORD_RX) || []);
function uses(node) {
  const out = new Set(), add = t => (t.match(WORD_RX) || []).forEach(w => out.add(w));
  (function walk(x, parent, key) {
    if (!x || typeof x.type !== 'string') return;
    if (x.type === 'Identifier') { if (!(parent && ((parent.type === 'MemberExpression' && key === 'property' && !parent.computed) || (parent.type === 'Property' && key === 'key' && !parent.computed)))) out.add(x.name); }
    else if (x.type === 'Literal' && typeof x.value === 'string') add(x.value);
    else if (x.type === 'TemplateElement') add(x.value.cooked || x.value.raw);
    for (const k of Object.keys(x)) {
      if (k === 'type' || k === 'start' || k === 'end') continue;
      const v = x[k];
      if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && walk(c, x, k)); else if (v && typeof v.type === 'string') walk(v, x, k);
    }
  })(node, null, null);
  return out;
}
nodes.forEach(n => { n.words = uses(n.st); });
const outside = words(head + tail);
const byName = Object.create(null); nodes.forEach(n => { if (n.name) (byName[n.name] = byName[n.name] || []).push(n); });
const kept = new Set();
const queue = [];
const reach = n => { if (!kept.has(n)) { kept.add(n); queue.push(n); } };
nodes.forEach(n => { if (n.page ? !drop.has(n.page) : !n.name) reach(n); });
outside.forEach(w => (byName[w] || []).forEach(reach));
while (queue.length) { const n = queue.pop(); n.words.forEach(w => { if (w !== n.name) (byName[w] || []).forEach(reach); }); }
const gone = nodes.filter(n => !kept.has(n));
const already = [...drop].filter(p => !nodes.some(n => n.page === p)).length;
let out = '';
nodes.forEach(n => { if (kept.has(n)) out += code.slice(n.from, n.to); });
out += code.slice(nodes.length ? nodes[nodes.length - 1].to : 0);
const res = head + out + tail;
console.log('pages dropped: ' + gone.filter(n => n.page).length + '; functions: ' + gone.filter(n => n.st.type === 'FunctionDeclaration').length + '; vars: ' + gone.filter(n => n.st.type === 'VariableDeclaration').length +
  '; bytes ' + html.length + ' → ' + res.length + (already ? '; ' + already + ' listed pages already gone' : ''));
if (process.argv.includes('--list')) gone.forEach(n => console.log('  - ' + (n.page ? 'PAGES.' + n.page : n.name)));
if (!dry) fs.writeFileSync(file, res);
