// Drop 18.1: the Help audit and its guard (design work/help18/help-design.md).
// audit(): every button, field and choice the screens draw only under a condition, page by page (a page runs from its
// `PAGES.<name> = function` to the next one, so the helpers written after it count as its own), with its caption key and the
// condition's kind: right, module, setting, record or other. Best-effort pattern reading; work/help18/extra.json adds what it misses.
//   node tests/sim/helpaudit.js --report   writes work/help18/audit.json and audit.md
//   node tests/sim/helpaudit.js            the guard: every control of a finished group is explained in Help
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'), W = path.join(ROOT, 'work/help18');
const RIGHT = /\bcan\b|\.can\b|can\.|can\(|canEdit|canSave|canPost|canDecide|canApprove|isDigiTrans|seeRows|allowed|\.may[A-Z]/;
const RECORD = /status|state|draft|posted|cancelled|closed|\.irn|isNew|!\w+\.id\b|\.id\b|\.mine\b|\.done\b|\.paid\b|\.version|archived|\.draft\b|\.lines\.length|\.length\b|locked|verified|returned/;
const MODULE = /modules?\.|\.mod\b|isOn\(|modOn/;
const SETTING = /^!?(d|x|c|s|e|g|r)\.[a-zA-Z]+$|setting|\.on\b|nonCatalogue|enabled|allow[A-Z]|required/;
const kindOf = cond => {
  const terms = cond.split(/&&|\|\|/).map(t => t.replace(/[()!\s]/g, ' ').trim()).filter(Boolean);
  const k = terms.map(t => RIGHT.test(t) ? 'right' : MODULE.test(t) ? 'module' : RECORD.test(t) ? 'record' : SETTING.test(t) ? 'setting' : 'other');
  if (k.every(x => x === 'right')) return 'right';
  for (const p of ['setting', 'module', 'other', 'record']) if (k.includes(p)) return p;
  return 'other';
};
/** The caption key and its English words in the text that follows a condition. */
const captionIn = s => {
  let m = /\b(?:T|[a-z]{1,4}T)\('([a-z0-9_.]+)',\s*'((?:[^'\\]|\\.)*)'\)/.exec(s);
  if (m) return { key: m[1].includes('.') ? m[1] : 'x.' + m[1], label: m[2].replace(/\\'/g, "'") };
  m = /\bI\('([a-z0-9_]+)'\)\.caption/.exec(s); if (m) return { key: 'action.' + m[1], label: m[1].replace(/_/g, ' ') };
  m = /ms\('([a-z_]+)'/.exec(s); const f = /onclick="([a-zA-Z0-9_]+)\(/.exec(s);
  if (m || f) return { key: 'icon.' + (m ? m[1] : '') + ':' + (f ? f[1] : ''), label: (m ? m[1] : '') + ' ' + (f ? f[1] : '') };
  return null;
};
/** The condition before a `?` at `end`: back to the unmatched '(' or a '+', ':', '?', '=', ',' or 'return' at depth 0; strings skipped. */
function condBefore(s, end) {
  let i = end - 1, depth = 0, q = '';
  for (let n = 0; i >= 0 && n < 240; i--, n++) {
    const ch = s[i];
    if (q) { if (ch === q && s[i - 1] !== '\\') q = ''; continue; }
    if (ch === "'" || ch === '"') { q = ch; continue; }
    if (ch === ')') depth++;
    else if (ch === '(') { if (!depth) break; depth--; }
    else if (!depth && (ch === '+' || ch === ':' || ch === '?' || ch === ',' || ch === ';' || ch === '{')) break;
    else if (!depth && ch === '=' && s[i - 1] !== '=' && s[i + 1] !== '=' && s[i - 1] !== '!' && s[i - 1] !== '<' && s[i - 1] !== '>') break;
    else if (!depth && s.slice(i - 6, i + 1) === 'return ') { i -= 0; break; }
  }
  return s.slice(i + 1, end).replace(/^return\s+/, '').replace(/\s+/g, ' ').trim();
}
function audit() {
  const src = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
  // top-level blocks: each `PAGES.x = function` and each `function name(` at the start of a line, up to the next one
  const blocks = [], bre = /^(?:PAGES\.([a-zA-Z0-9_]+) = function|function ([a-zA-Z0-9_$]+)\()/gm; let m;
  while ((m = bre.exec(src))) blocks.push({ page: m[1] || '', fn: m[2] || '', at: m.index });
  blocks.forEach((b, i) => { b.body = src.slice(b.at, i + 1 < blocks.length ? blocks[i + 1].at : src.length); });
  const fnBody = {}; blocks.filter(b => b.fn).forEach(b => { fnBody[b.fn] = b.body; });
  const calls = body => { const out = new Set(), cre = /\b([a-zA-Z_$][\w$]*)(?:\(|(?=\s*[,)]))/g; let c;   /* Drop 18.7: a function passed as a callback, call('x', p, gsSet), counts as called */ while ((c = cre.exec(body))) if (fnBody[c[1]]) out.add(c[1]); return out; };
  // a page owns the functions it calls (directly or in an onclick), three levels deep; helpers called by many pages are shared, not owned
  // Drop 18.8: DEPTH levels (nothing new is found beyond six); a function belongs to the pages that reach it in the fewest calls, so a screen's own drawing code is not
  // credited to the screens that open it further down (My pay does not take Payroll's buttons)
  const DEPTH = 8, pages = blocks.filter(b => b.page), dist = {};
  pages.forEach(p => { const at = {}; let front = [...calls(p.body)];
    for (let d = 1; d <= DEPTH && front.length; d++) { const next = []; front.forEach(f => { if (at[f]) return; at[f] = d; calls(fnBody[f]).forEach(g => next.push(g)); }); front = next; }
    dist[p.page] = at; });
  const best = {}; Object.values(dist).forEach(at => Object.keys(at).forEach(f => { best[f] = Math.min(best[f] || 99, at[f]); }));
  const reach = {}; pages.forEach(p => { reach[p.page] = new Set(Object.keys(dist[p.page]).filter(f => dist[p.page][f] === best[f])); });
  const users = {}; Object.values(reach).forEach(s => s.forEach(f => { users[f] = (users[f] || 0) + 1; }));
  const starts = pages.map(p => ({ page: p.page, body: p.body + [...reach[p.page]].filter(f => users[f] <= 6).map(f => fnBody[f]).join('') }));
  const out = [], seen = {};
  starts.forEach(p => {
    const body = p.body;
    const cre = /\s\?\s*('<button|'<label|fld\(|chk\(|sel\(|dateFld\(|'<select|'<input|'<textarea)/g; let c;
    while ((c = cre.exec(body))) {
      const cond = condBefore(body, c.index); if (!cond || /^\d|^typeof|^S\.lang|^lang\b|^[ijn]\b/.test(cond)) continue;
      const cap = captionIn(body.slice(c.index + c[0].length - c[1].length, c.index + c[0].length + 700)); if (!cap) continue;
      const key = p.page + ':' + cap.key; if (seen[key]) continue; seen[key] = true;
      out.push({ page: p.page, key, kind: kindOf(cond), label: cap.label, cond });
    }
    const nre = /data-needs="([^"]+)"[^>]*>[\s\S]{0,400}?(?:T|[a-z]{1,4}T)\('([a-z0-9_.]+)',\s*'([^']*)'/g; let n;
    while ((n = nre.exec(body))) { const key = p.page + ':' + n[2]; if (seen[key]) continue; seen[key] = true; out.push({ page: p.page, key, kind: 'record', label: n[3], cond: 'needs ' + n[1] }); }
  });
  const extra = fs.existsSync(path.join(W, 'extra.json')) ? JSON.parse(fs.readFileSync(path.join(W, 'extra.json'), 'utf8')) : [];
  extra.forEach(x => { if (!seen[x.key]) { seen[x.key] = true; out.push(Object.assign({ extra: true }, x)); } });
  return out;
}
module.exports = { audit };

if (require.main === module) {
  // the Help data as the server holds it
  const vm = require('vm'), ctx = {}; vm.createContext(ctx);
  ['Help.gs', 'HelpData.gs', 'HelpHi.gs', 'HelpMl.gs'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'), ctx));
  vm.runInContext('\n;this.HELP_TOPICS = HELP_TOPICS; this.HELP_AUDIT_DONE = typeof HELP_AUDIT_DONE !== "undefined" ? HELP_AUDIT_DONE : []; this.HELP_HOWTO = typeof HELP_HOWTO !== "undefined" ? HELP_HOWTO : []; this.HI = typeof HELPHOWTO_TR_HI_ !== "undefined" ? HELPHOWTO_TR_HI_ : this.HI; this.ML = typeof HELPHOWTO_TR_ML_ !== "undefined" ? HELPHOWTO_TR_ML_ : this.ML;', ctx);
  const topics = ctx.HELP_TOPICS, list = audit(), byPage = {}; list.forEach(x => (byPage[x.page] = byPage[x.page] || []).push(x));
  const allow = fs.existsSync(path.join(W, 'allow.json')) ? JSON.parse(fs.readFileSync(path.join(W, 'allow.json'), 'utf8')) : {};
  const covered = t => { const keys = {}; (t.ifs || []).forEach(f => (f[2] || []).forEach(k => { keys[k] = true; })); return keys; };
  const status = (t, x) => { const k = covered(t); return k[x.key] ? 'entry' : (x.kind === 'right' && k['*right']) ? 'rights entry' : allow[x.key] ? 'allowed: ' + allow[x.key] : ''; };
  if (process.argv.includes('--report')) {
    fs.mkdirSync(W, { recursive: true }); fs.writeFileSync(path.join(W, 'audit.json'), JSON.stringify(list, null, 1));
    const L = ['# Help audit', '', 'Controls drawn only under a condition, by Help topic (pages from `HELP_TOPICS[].pages`). Kinds: ' + ['right', 'module', 'setting', 'record', 'other'].map(k => k + ' ' + list.filter(x => x.kind === k).length).join(', ') + '.', ''];
    topics.forEach(t => { const xs = (t.pages || []).flatMap(p => byPage[p] || []); if (!xs.length) return;
      L.push('## ' + t.id + ' (' + t.t + ')' + (ctx.HELP_AUDIT_DONE.includes(t.id) ? ' — done' : ''), '', '| Control | Kind | Condition | Help |', '| --- | --- | --- | --- |');
      xs.forEach(x => L.push('| `' + x.key + '` ' + x.label.replace(/\|/g, '/') + ' | ' + x.kind + ' | `' + x.cond.replace(/\|/g, '/') + '` | ' + (status(t, x) || '—') + ' |')); L.push(''); });
    const onPage = new Set(topics.flatMap(t => t.pages || [])), lost = Object.keys(byPage).filter(p => !onPage.has(p));
    L.push('## Pages no topic names', '', lost.map(p => '- ' + p + ' (' + byPage[p].length + ')').join('\n'), '');
    fs.writeFileSync(path.join(W, 'audit.md'), L.join('\n')); console.log('audit: ' + list.length + ' controls; report in work/help18/audit.md');
    process.exit(0);
  }
  // ---- the guard
  let fail = 0; const bad = (m) => { console.log('FAIL ' + m); fail++; }, ok = (m) => console.log('PASS ' + m);
  const keysAll = new Set(list.map(x => x.key));
  ctx.HELP_AUDIT_DONE.forEach(id => {
    const t = topics.find(x => x.id === id); if (!t) return bad('done topic ' + id + ' does not exist');
    const xs = (t.pages || []).flatMap(p => byPage[p] || []), miss = xs.filter(x => !status(t, x));
    if (miss.length) bad(id + ': ' + miss.length + ' control(s) not explained: ' + miss.map(x => x.key + ' [' + x.kind + ']').join(', ')); else ok(id + ': all ' + xs.length + ' conditional controls explained');
    (t.ifs || []).forEach(f => (f[2] || []).forEach(k => { if (k !== '*right' && !keysAll.has(k)) bad(id + ': the entry "' + f[0] + '" names ' + k + ', which is not on its screens any more'); }));
  });
  // Finance fix round 1: an allow entry names a control still drawn, or it is stale (take it out of allow.json)
  const staleAllow = Object.keys(allow).filter(k => k !== 'about' && !keysAll.has(k));
  if (staleAllow.length) bad('allow.json names controls no screen draws any more: ' + staleAllow.join(', ')); else ok('every allow.json entry names a control still drawn');
  // Drop 18.6: every topic is checked, and every screen with conditional controls belongs to a topic
  const notDone = topics.filter(t => !ctx.HELP_AUDIT_DONE.includes(t.id)).map(t => t.id);
  if (notDone.length) bad('topics not checked (add them to HELP_AUDIT_DONE once their controls are explained): ' + notDone.join(', ')); else ok('every one of the ' + topics.length + ' topics is checked');
  const owned = new Set(topics.flatMap(t => t.pages || [])), orphan = Object.keys(byPage).filter(p => !owned.has(p));
  if (orphan.length) bad('screens with conditional controls that no topic opens (add the page to a topic\'s pages): ' + orphan.join(', ')); else ok('every screen with conditional controls belongs to a topic');
  const titles = t => (t.steps || []).concat(t.ifs || []).map(x => x[0]);
  ctx.HELP_HOWTO.forEach(h => {
    const t = topics.find(x => x.id === h.topic);
    if (!t) bad('how-to ' + h.id + ': no topic ' + h.topic); else if (h.step && titles(t).indexOf(h.step) < 0) bad('how-to ' + h.id + ': no step or what-if "' + h.step + '" in ' + h.topic);
  });
  if (ctx.HELP_HOWTO.length) ok(ctx.HELP_HOWTO.length + ' how-tos open an existing topic and step');
  const untr = ctx.HELP_HOWTO.filter(h => ctx.HELP_AUDIT_DONE.includes(h.topic) && !((ctx.HI || {})[h.id] && (ctx.ML || {})[h.id]));
  if (untr.length) bad('how-tos of finished topics not in Hindi and Malayalam: ' + untr.map(h => h.id).join(', ')); else ok('every how-to of a finished topic is in Hindi and Malayalam');
  console.log(fail ? fail + ' FAILED' : 'ALL PASSED'); process.exitCode = fail ? 1 : 0;
}
