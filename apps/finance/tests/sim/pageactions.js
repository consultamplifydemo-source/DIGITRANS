// Every action the page names (call('x.y'), also escaped inside an onclick string as call(\'x.y\'), quietCall, findCall, callAll's ['x.y', ...] pairs) must be an action of this app's api():
// a screen of another department's app would otherwise answer "Unknown action". Loads the server code in the simulator and reads the
// dispatch tables (ACTIONS and every *_ACTIONS object), plus the actions api() answers itself.
const fs = require('fs'), path = require('path');
require('./lib.js');
const SRC = process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '..', '..', 'src');
const known = new Set(['auth.signIn', 'ui.texts', 'brand', 'help.public', 'help.topic', 'company.switch']);
Object.getOwnPropertyNames(global).filter(n => /(^|_)ACTIONS$/.test(n)).forEach(n => { const o = global[n]; if (o && typeof o === 'object') Object.keys(o).forEach(k => known.add(k)); });
const page = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');
const named = new Map();
const add = (a, at) => { if (!named.has(a)) named.set(a, page.slice(0, at).split('\n').length); };
for (const m of page.matchAll(/\b(?:call|quietCall|callQuiet|findCall|api)\(\s*\\?['"]([a-z0-9]+\.[A-Za-z0-9]+)\\?['"]/g)) add(m[1], m.index);
// callAll([['x.y', {payload}], ...]): a pair whose second element is a payload object
for (const m of page.matchAll(/\[\s*['"]([a-z0-9]+\.[A-Za-z0-9]+)['"]\s*,\s*\{/g)) add(m[1], m.index);
const missing = [...named].filter(([a]) => !known.has(a) && a.indexOf('portal.') !== 0);
if (missing.length) { missing.forEach(([a, l]) => console.log('MISSING ' + a + '  (Index.html line ' + l + ')')); console.log(missing.length + ' actions the page calls are not in this app'); process.exit(1); }
console.log('ALL PASSED (' + named.size + ' actions named by the page, all in the app)');
