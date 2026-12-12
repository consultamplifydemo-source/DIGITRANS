// HR app (Task 5): Help must not describe features of other departments. Fails when the English of a kept topic (title,
// summary, steps, what-ifs, tips, words), a flowchart (title, summary, boxes, arrows), a How do I… or a glossary term (name, other
// names, meaning, why) holds a word of WORDS. work/help18/words-allow.json lists phrases that are right here, each with the reason:
// {"phrase": "why"}; a phrase is matched case-insensitively and taken out of the text before the words are looked for.
// node tests/sim/helpwords.js [--list]: --list prints every hit, so the allow-list can be reviewed.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '../..');
// Each word is a regular expression, matched case-insensitively unless it is in capitals: buying and receiving, stock and items,
// customers and vendors, the sales pipeline, vouchers and the accounts' own screens, budgets, announcements and fixed assets are in other apps.
const WORDS = ['purchase orders?', 'purchase requests?', 'supplier bills?', 'goods received', 'stock', 'batch(es)?', 'items?', 'customers?', 'vendors?',
  'quotations?', 'sales orders?', 'deliver(y|ies)', 'vouchers?', 'chart of accounts', 'GST returns?', 'cost cent(re|er)s?', 'budgets?',
  'announcements?', 'fixed assets?', 'quick purchases?', 'related-party registers?', 'kinds? of business', 'export bills?'];
const ctx = {}; vm.createContext(ctx);
['HelpData.gs', 'Glossary.gs'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'), ctx));
vm.runInContext(';this.T = HELP_TOPICS; this.F = HELP_FLOWS; this.H = HELP_HOWTO; this.G = HELP_TERMS;', ctx);
const allowFile = path.join(ROOT, 'work/help18/words-allow.json');
const allow = fs.existsSync(allowFile) ? JSON.parse(fs.readFileSync(allowFile, 'utf8')) : {};
// a phrase's reason is a string (allowed anywhere) or {why, in}: allowed only where the place (e.g. "topic jobwork step 2") matches in
const phrases = Object.keys(allow).filter(k => k !== 'about').sort((a, b) => b.length - a.length);
const allowedAt = (p, where) => typeof allow[p] === 'string' || new RegExp(allow[p].in).test(where);
const texts = [];   // [where, text]
const add = (where, s) => { if (s) texts.push([where, Array.isArray(s) ? s.join(' ') : String(s)]); };
ctx.T.forEach(t => {
  add('topic ' + t.id + ' title', t.t); add('topic ' + t.id + ' summary', t.sum); add('topic ' + t.id + ' words', t.kw);
  (t.steps || []).forEach((s, i) => add('topic ' + t.id + ' step ' + (i + 1), s[0] + ' ' + s[1]));
  (t.ifs || []).forEach((s, i) => add('topic ' + t.id + ' what-if ' + (i + 1), s[0] + ' ' + s[1]));
  (t.tips || []).forEach((s, i) => add('topic ' + t.id + ' tip ' + (i + 1), s));
});
ctx.F.forEach(f => {
  add('flow ' + f.id + ' title', f.t); add('flow ' + f.id + ' summary', f.sum);
  f.nodes.forEach(n => add('flow ' + f.id + ' box ' + n[0], n[4]));
  f.edges.forEach(e => add('flow ' + f.id + ' arrow ' + e[0] + '>' + e[1], e[2]));
});
ctx.H.forEach(h => { add('howto ' + h.id, h.q); add('howto ' + h.id + ' words', h.kw); });
ctx.G.forEach(g => { add('term ' + g.id, [g.t, (g.aka || []).join(' '), g.def, g.why]); });
const rx = w => new RegExp('\\b' + w.replace(/ /g, '\\s+') + '\\b', /^[A-Z]+$/.test(w) ? '' : 'i');
const used = {}, hits = [];
texts.forEach(([where, s]) => {
  let rest = s;
  phrases.filter(p => allowedAt(p, where)).forEach(p => { const r = new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'); if (r.test(rest)) { used[p] = 1; rest = rest.replace(r, ' '); } });
  WORDS.forEach(w => { const m = rest.match(rx(w)); if (m) { const i = m.index; hits.push(where + ': "' + w + '" in …' + rest.slice(Math.max(0, i - 50), i + 60).replace(/\s+/g, ' ') + '…'); } });
});
const stale = phrases.filter(p => !used[p]);
if (process.argv.includes('--list')) hits.forEach(h => console.log(h));
hits.slice(0, 40).forEach(h => console.log('FAIL ' + h));
stale.forEach(p => console.log('FAIL allowed phrase no longer in Help (take it out of words-allow.json): ' + p));
console.log(texts.length + ' texts checked, ' + hits.length + ' words of other departments, ' + phrases.length + ' phrases allowed');
console.log(hits.length || stale.length ? 'FAILED' : 'ALL PASSED');
process.exitCode = hits.length || stale.length ? 1 : 0;
