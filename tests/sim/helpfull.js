// Drop 19.72: the full Help audit. helpaudit.js checks the controls drawn only under a condition; this one checks every button of
// every screen a topic opens (pages credited as in helpaudit: a page owns the functions it reaches first) against the words of
// that topic (summary, steps, what-ifs, tips), and every topic against the flowcharts.
//   node tests/sim/helpfull.js --report   writes work/help18/full.md (what is missing, by topic)
//   node tests/sim/helpfull.js            the guard: nothing missing
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '../..'), W = path.join(ROOT, 'work/help18');
const src = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
// words every screen has, explained once under Using the screens (topic screens)
const COMMON = new Set(['save', 'cancel', 'back', 'close', 'edit', 'new', 'print', 'delete', 'remove', 'ok', 'yes', 'no', 'search', 'home', 'help', 'next', 'previous',
  'show', 'hide', 'more', 'less', 'done', 'refresh', 'add', 'open', 'download', 'send', 'sign out', 'clear', 'apply', 'update', 'submit', 'confirm', 'skip', 'all', 'none', 'select', 'pick']);
const norm = x => String(x || '').toLowerCase().replace(/&amp;/g, '&').replace(/[‘’]/g, "'").replace(/…|\.\.\./g, '').replace(/[^a-z0-9'%₹&+ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const BODIES = { owned: {}, all: {} };
function pagesAndButtons() {
  const blocks = [], bre = /^(?:PAGES\.([a-zA-Z0-9_]+) = function|function ([a-zA-Z0-9_$]+)\()/gm; let m;
  while ((m = bre.exec(src))) blocks.push({ page: m[1] || '', fn: m[2] || '', at: m.index });
  blocks.forEach((b, i) => { b.body = src.slice(b.at, i + 1 < blocks.length ? blocks[i + 1].at : src.length); });
  const fnBody = {}; blocks.filter(b => b.fn).forEach(b => { fnBody[b.fn] = b.body; });
  const calls = body => { const out = new Set(), cre = /\b([a-zA-Z_$][\w$]*)(?:\(|(?=\s*[,)]))/g; let c; while ((c = cre.exec(body || ''))) if (fnBody[c[1]]) out.add(c[1]); return out; };
  const DEPTH = 8, pages = blocks.filter(b => b.page), dist = {};
  pages.forEach(p => { const at = {}; let front = [...calls(p.body)];
    for (let d = 1; d <= DEPTH && front.length; d++) { const next = []; front.forEach(f => { if (at[f]) return; at[f] = d; calls(fnBody[f]).forEach(g => next.push(g)); }); front = next; }
    dist[p.page] = at; });
  const best = {}; Object.values(dist).forEach(at => Object.keys(at).forEach(f => { best[f] = Math.min(best[f] || 99, at[f]); }));
  const reach = {}; pages.forEach(p => { reach[p.page] = new Set(Object.keys(dist[p.page]).filter(f => dist[p.page][f] === best[f])); });
  const users = {}; Object.values(reach).forEach(s => s.forEach(f => { users[f] = (users[f] || 0) + 1; }));
  const out = {};
  pages.forEach(p => {
    const body = p.body + [...reach[p.page]].filter(f => users[f] <= 6).map(f => fnBody[f]).join(''), seen = {}, list = [];
    BODIES.owned[p.page] = body; BODIES.all[p.page] = p.body + Object.keys(dist[p.page]).map(f => fnBody[f]).join('');   // Drop 19.74: for helpflow.js
    const bre2 = /<button\b[^>]*>([\s\S]{0,600}?)<\/button>/g; let b;
    while ((b = bre2.exec(body))) {
      const inner = b[1]; let label = '', key = '';
      let t = /\b(?:T|[a-z]{1,4}T)\('([a-z0-9_.]+)',\s*'((?:[^'\\]|\\.)*)'\)/.exec(inner);
      if (t) { key = t[1]; label = t[2].replace(/\\'/g, "'"); }
      else if ((t = /\bI\('([a-z0-9_]+)'\)\.caption/.exec(inner))) { key = 'action.' + t[1]; label = t[1].replace(/_/g, ' '); }
      else if ((t = /esc\('((?:[^'\\]|\\.)+)'\)/.exec(inner))) { key = 'text'; label = t[1]; }
      if (!label) continue; const n = norm(label); if (!n || n.length < 3 || COMMON.has(n) || seen[n]) continue; seen[n] = 1;
      const on = /onclick="([^"]{0,80})/.exec(b[0]); list.push({ key, label, n, on: on ? on[1] : '' });
    }
    out[p.page] = list;
  });
  return out;
}
function helpData() {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/HelpData.gs'), 'utf8') + '\n;this.T = HELP_TOPICS; this.F = HELP_FLOWS;', ctx);
  return { topics: ctx.T, flows: ctx.F };
}
const topicText = t => norm([t.t, t.sum, t.kw].concat((t.steps || []).map(s => s.join(' ')), (t.ifs || []).map(s => s[0] + ' ' + s[1]), t.tips || []).join(' '));
// a label counts as named when its words (2 words at least, or the word) appear in the text, in order, allowing small words between
const named = (n, text) => { if (text.includes(n)) return true; const w = n.split(' ').filter(x => x.length > 2); if (!w.length) return true; let at = 0; for (const x of w) { const i = text.indexOf(x.replace(/s$/, ''), at); if (i < 0) return false; at = i; } return w.length >= 2; };
function check() {
  const btn = pagesAndButtons(), { topics, flows } = helpData(), allow = fs.existsSync(path.join(W, 'full-allow.json')) ? JSON.parse(fs.readFileSync(path.join(W, 'full-allow.json'), 'utf8')) : {};
  const miss = [], owned = new Set();
  topics.forEach(t => { const text = topicText(t); (t.pages || []).forEach(p => { owned.add(p); (btn[p] || []).forEach(b => { if (!named(b.n, text) && !allow[p + ':' + b.n]) miss.push({ topic: t.id, page: p, label: b.label, key: b.key, on: b.on }); }); }); });
  const orphanPages = Object.keys(btn).filter(p => !owned.has(p) && btn[p].length);
  const inFlow = new Set(); flows.forEach(f => (f.nodes || []).forEach(n => { if (n[5] && !/^flow:/.test(n[5])) inFlow.add(n[5]); }));
  const noFlow = topics.filter(t => !inFlow.has(t.id) && !(allow['noflow:' + t.id])).map(t => t.id);
  const badNode = []; const ids = new Set(topics.map(t => t.id)), fids = new Set(flows.map(f => f.id));
  flows.forEach(f => (f.nodes || []).forEach(n => { const k = n[5]; if (!k) return; if (/^flow:/.test(k) ? !fids.has(k.slice(5)) : !ids.has(k)) badNode.push(f.id + '.' + n[0] + ' → ' + k); }));
  return { miss, orphanPages, noFlow, badNode, buttons: Object.values(btn).reduce((s, l) => s + l.length, 0), topics: topics.length, flows: flows.length };
}
module.exports = { check, pageBodies: () => { pagesAndButtons(); return BODIES; }, helpData, topicText, norm };
if (require.main === module) {
  const r = check();
  if (process.argv.includes('--report')) {
    const by = {}; r.miss.forEach(x => (by[x.topic] = by[x.topic] || []).push(x));
    const L = ['# Full Help audit', '', r.buttons + ' buttons on the screens, ' + r.topics + ' topics, ' + r.flows + ' flowcharts.', '',
      '## Buttons not named in their topic (' + r.miss.length + ')', ''].concat(Object.keys(by).map(k => '- **' + k + '**: ' + by[k].map(x => x.label + ' (' + x.page + (x.on ? ' · ' + x.on.replace(/\|/g, '/') : '') + ')').join('; ')),
      ['', '## Screens with buttons that no topic opens (' + r.orphanPages.length + ')', '', r.orphanPages.join(', '), '', '## Topics in no flowchart (' + r.noFlow.length + ')', '', r.noFlow.join(', '), '', '## Flowchart boxes pointing nowhere', '', r.badNode.join(', ')]);
    fs.mkdirSync(W, { recursive: true }); fs.writeFileSync(path.join(W, 'full.md'), L.join('\n'));
    console.log('missing ' + r.miss.length + ' in ' + Object.keys(by).length + ' topics; orphan pages ' + r.orphanPages.length + '; topics in no flowchart ' + r.noFlow.length + '; bad boxes ' + r.badNode.length);
    process.exit(0);
  }
  let fail = 0; const bad = m => { console.log('FAIL ' + m); fail++; }, ok = m => console.log('PASS ' + m);
  if (r.miss.length) bad(r.miss.length + ' buttons not named in their Help topic: ' + r.miss.slice(0, 30).map(x => x.topic + ':' + x.label).join('; ')); else ok('every one of the ' + r.buttons + ' buttons is named in its topic');
  if (r.orphanPages.length) bad('screens with buttons that no topic opens: ' + r.orphanPages.join(', ')); else ok('every screen with buttons belongs to a topic');
  if (r.noFlow.length) bad('topics in no flowchart: ' + r.noFlow.join(', ')); else ok('every topic is in a flowchart');
  if (r.badNode.length) bad('flowchart boxes pointing nowhere: ' + r.badNode.join(', ')); else ok('every flowchart box opens a topic or a flowchart');
  console.log(fail ? fail + ' FAILED' : 'ALL PASSED'); process.exitCode = fail ? 1 : 0;
}
