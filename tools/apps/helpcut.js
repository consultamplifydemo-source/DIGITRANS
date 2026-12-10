#!/usr/bin/env node
/**
 * helpcut.js: cuts an app's Help and glossary to what the app holds.
 *
 *   node tools/apps/helpcut.js <app dir> [--dry]
 *
 * Reads <app>/tools/help-keep.json: { "flows": [flowchart ids kept], "ifs": {topic: [what-if titles kept though their controls are gone]} }. Everything else follows from the app's own code:
 *  - tiles: the `a` of every entry of TILES in <app>/src/Api.gs; pages: every `PAGES.x =` of <app>/src/Index.html.
 *  - a topic stays when one of its tiles is a kept tile, or it has no tile and (it is for everyone `all`/`pub`, or one of
 *    its pages is kept). Employee topics (`emp`) whose screens are gone leave with them.
 *  - kept topics lose the tiles, pages and related topics that are gone, and the what-ifs whose screen key (`page:caption`)
 *    names a page that is gone (the same what-if leaves the Hindi and Malayalam translations, by its place, so the counts
 *    stay matched).
 *  - flowcharts: the ids listed stay; in them, a box whose topic or flowchart is gone leaves with its arrows.
 *  - How do I…, the audit list, groups without topics and translations follow; a glossary term stays when a topic it leads
 *    or relates to stays (or, with none named, its Help group stays), and loses the topics that are gone.
 * Every edit is a cut of source text found with acorn, so what stays keeps its layout, comments and line endings.
 *
 * Also in help-keep.json, for what the rules above cannot see (Help that describes a feature the app has left out):
 *  - "drop": { "steps": {topic: [step titles]}, "ifs": {topic: [what-if titles]}, "howto": [ids], "terms": [ids],
 *    "nodes": {flowchart: [box ids]} }: cut like the rest (a step or what-if leaves the translations by its place).
 * And <app>/tools/help-patch.json, applied after the cuts: [{ "file": "HelpData.gs", "find": "...", "replace": "...", "why": "..." }].
 * Each entry's find must occur once in the file as the cuts left it; an entry whose replace is already there (or whose find is
 * gone and replace is empty) is taken as done, so a second run changes nothing. Text moved in from another topic, wording
 * that no longer fits, boxes added to a flowchart: the app's own Help edits, kept so the whole cut can be made again from the
 * full system's files.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
let acorn; try { acorn = require('acorn'); } catch (e) { acorn = require(path.join(__dirname, '..', '..', 'node_modules', 'acorn')); }

const dir = path.resolve(process.argv[2] || '.'), dry = process.argv.includes('--dry');
const src = f => path.join(dir, 'src', f);
const keep = JSON.parse(fs.readFileSync(path.join(dir, 'tools', 'help-keep.json'), 'utf8'));
const KEEP_FLOWS = new Set(keep.flows), KEEP_IFS = keep.ifs || {};
const DROP = Object.assign({ steps: {}, ifs: {}, howto: [], terms: [], nodes: {} }, keep.drop || {});   // ifs: {topic: [what-if titles that stay though the controls they name are gone]}

// ---- what the app holds
const apiAst = acorn.parse(fs.readFileSync(src('Api.gs'), 'utf8'), { ecmaVersion: 'latest' });
const tiles = new Set();
apiAst.body.forEach(st => { if (st.type === 'VariableDeclaration') st.declarations.forEach(d => { if (d.id.name === 'TILES') d.init.elements.forEach(e => { const p = e.properties.find(q => (q.key.name || q.key.value) === 'a'); if (p) tiles.add(p.value.value); }); }); });
const pages = new Set([...fs.readFileSync(src('Index.html'), 'utf8').matchAll(/^PAGES\.(\w+) =/gm)].map(m => m[1]));

// ---- the data as values
const ctx = {}; vm.createContext(ctx);
['HelpData.gs', 'HelpHi.gs', 'HelpMl.gs', 'Glossary.gs', 'GlossaryHi.gs', 'GlossaryMl.gs'].forEach(f => vm.runInContext(fs.readFileSync(src(f), 'utf8') + '\n;this.__x = 1;', ctx));
const val = n => vm.runInContext(n, ctx);
const TOPICS = val('HELP_TOPICS');
const keptTopic = new Set(), whyDrop = {};
TOPICS.forEach(t => {
  const tl = t.tiles || [], pg = t.pages || [];
  const ok = tl.length ? tl.some(x => tiles.has(x)) : (t.all || t.pub) ? pg.every(x => pages.has(x)) || pg.some(x => pages.has(x)) : pg.some(x => pages.has(x));
  if (ok) keptTopic.add(t.id); else whyDrop[t.id] = tl.length ? 'tiles gone: ' + tl.join(',') : 'screens gone: ' + pg.join(',');
});
const topicOk = x => !x || keptTopic.has(x) || (/^flow:/.test(x) && KEEP_FLOWS.has(x.slice(5)));
// a what-if names the screen controls it explains as 'page:captionKey' (or '*right'); a key is gone when the Help audit
// (tests/sim/helpaudit.js --report, the guard's own reading of the page) no longer finds that control
const auditOut = path.join(dir, 'work', 'help18'), had = ['audit.json', 'audit.md'].filter(f => fs.existsSync(path.join(auditOut, f)));
require('child_process').execFileSync(process.execPath, [path.join(dir, 'tests', 'sim', 'helpaudit.js'), '--report'], { cwd: dir, stdio: 'pipe' });
const controls = new Set(JSON.parse(fs.readFileSync(path.join(auditOut, 'audit.json'), 'utf8')).map(x => x.key));
['audit.json', 'audit.md'].forEach(f => { if (had.indexOf(f) < 0) fs.unlinkSync(path.join(auditOut, f)); });
const keyGone = k => !!k && k !== '*right' && !controls.has(k);

// ---- cutting by source ranges
function cutter(file) {
  const text = fs.readFileSync(src(file), 'utf8'), ast = acorn.parse(text, { ecmaVersion: 'latest' }), cuts = [];
  const lineStart = i => text.lastIndexOf('\n', i - 1) + 1;
  // an element's own text starts at its line when only space and full-line comments come before it on its lines
  function from(node, prevEnd) {
    let s = node.start, ls = lineStart(s);
    if (ls < prevEnd || text.slice(ls, s).trim() !== '') return s;
    for (;;) {
      if (ls === 0) return ls;
      const ps = lineStart(ls - 1), line = text.slice(ps, ls - 1);
      if (ps < prevEnd || !/^\s*\/\//.test(line)) return ls;
      ls = ps;
    }
  }
  function drop(list, idx, parentStart) {   // list: elements or properties of one array/object; idx: the ones to cut
    const gone = new Set(idx); if (!gone.size) return;
    list.forEach((el, i) => {
      if (!gone.has(i) || !el) return;
      const prevEnd = i ? list[i - 1].end : parentStart + 1;
      let j = i + 1; while (j < list.length && gone.has(j)) j++;
      if (j < list.length) cuts.push([from(el, prevEnd), from(list[j], list[j - 1].end)]);
      else {
        let k = i - 1; while (k >= 0 && gone.has(k)) k--;
        cuts.push([k >= 0 ? list[k].end : from(el, prevEnd), list[list.length - 1].end]);
      }
    });
  }
  const reps = [];   // [start, end, text]: a value written anew
  function put(node, textNew) { reps.push([node.start, node.end, textNew]); }
  function top(name) { for (const st of ast.body) if (st.type === 'VariableDeclaration') for (const d of st.declarations) if (d.id.name === name) return d.init; return null; }
  const key = p => p.key.name || p.key.value;
  const prop = (obj, k) => obj && obj.properties.find(p => key(p) === k);
  function save() {
    cuts.sort((a, b) => a[0] - b[0]); const merged = [];
    cuts.forEach(c => { const m = merged[merged.length - 1]; if (m && c[0] <= m[1]) m[1] = Math.max(m[1], c[1]); else merged.push(c.slice()); });
    const inCut = i => merged.some(c => i >= c[0] && i < c[1]);
    const ops = merged.map(c => [c[0], c[1], '']).concat(reps.filter(x => !inCut(x[0]))).sort((a, b) => a[0] - b[0]);
    let out = '', at = 0; ops.forEach(c => { out += text.slice(at, c[0]) + c[2]; at = c[1]; }); out += text.slice(at);
    // a cut at the end of a list can leave ", ]"; tidy only what the cuts made
    if (!dry) fs.writeFileSync(src(file), out);
    return { file, before: text.length, after: out.length, cuts: merged.length };
  }
  return { ast, text, drop, put, top, key, prop, save };
}
const strArr = n => n && n.type === 'ArrayExpression' ? n.elements : [];
const dropIn = (c, arrNode, test) => { if (arrNode && arrNode.type === 'ArrayExpression') c.drop(arrNode.elements, arrNode.elements.map((e, i) => test(e) ? i : -1).filter(i => i >= 0), arrNode.start); };

const report = [], ifsCut = {}, stepsCut = {};   // ifsCut[topic] = [indexes of what-ifs cut]; stepsCut the same for steps
// ---- HelpData.gs
{
  const c = cutter('HelpData.gs');
  const groupsKept = new Set(TOPICS.filter(t => keptTopic.has(t.id)).map(t => t.g));
  const G = c.top('HELP_GROUPS'); c.drop(G.elements, G.elements.map((e, i) => groupsKept.has(c.prop(e, 'g').value.value) ? -1 : i).filter(i => i >= 0), G.start);
  const T = c.top('HELP_TOPICS');
  c.drop(T.elements, T.elements.map((e, i) => keptTopic.has(c.prop(e, 'id').value.value) ? -1 : i).filter(i => i >= 0), T.start);
  T.elements.forEach(e => {
    const id = c.prop(e, 'id').value.value; if (!keptTopic.has(id)) return;
    const tl = c.prop(e, 'tiles'); if (tl) dropIn(c, tl.value, x => !tiles.has(x.value));
    const pg = c.prop(e, 'pages'); if (pg) dropIn(c, pg.value, x => !pages.has(x.value));
    const rl = c.prop(e, 'rel'); if (rl) dropIn(c, rl.value, x => !topicOk(x.value));
    const ifs = c.prop(e, 'ifs');
    if (ifs) {
      const gone = [];
      ifs.value.elements.forEach((w, i) => {
        const k = w.elements[2], ks = k && k.type === 'ArrayExpression' ? k.elements : k ? [k] : [];
        const out = ks.filter(x => x.type === 'Literal' && keyGone(x.value));
        const title = w.elements[0] && w.elements[0].value, stays = (KEEP_IFS[id] || []).indexOf(title) >= 0;
        if ((ks.length && out.length === ks.length && !stays) || (DROP.ifs[id] || []).indexOf(title) >= 0) gone.push(i);
        else if (out.length) dropIn(c, k, x => out.includes(x));
      });
      if (gone.length) { ifsCut[id] = gone; c.drop(ifs.value.elements, gone, ifs.value.start); }
    }
    const st = c.prop(e, 'steps');
    if (st && DROP.steps[id]) {
      const gone = st.value.elements.map((w, i) => DROP.steps[id].indexOf(w.elements[0].value) >= 0 ? i : -1).filter(i => i >= 0);
      if (gone.length) { stepsCut[id] = gone; c.drop(st.value.elements, gone, st.value.start); }
    }
  });
  const F = c.top('HELP_FLOWS');
  c.drop(F.elements, F.elements.map((e, i) => KEEP_FLOWS.has(c.prop(e, 'id').value.value) ? -1 : i).filter(i => i >= 0), F.start);
  const nodesCut = {};
  F.elements.forEach(e => {
    const id = c.prop(e, 'id').value.value; if (!KEEP_FLOWS.has(id)) return;
    const N = c.prop(e, 'nodes').value, gone = new Set();
    N.elements.forEach(n => { const t = n.elements[5]; if ((t && t.type === 'Literal' && !topicOk(t.value)) || (DROP.nodes[id] || []).indexOf(n.elements[0].value) >= 0) gone.add(n.elements[0].value); });
    nodesCut[id] = [...gone];
    dropIn(c, N, n => gone.has(n.elements[0].value));
    dropIn(c, c.prop(e, 'edges').value, ed => gone.has(ed.elements[0].value) || gone.has(ed.elements[1].value));
  });
  // the titles of the steps and what-ifs that stay, by topic: a How do I… opens one of them
  const heads = {};
  TOPICS.forEach(t => { if (!keptTopic.has(t.id)) return; const cut = ifsCut[t.id] || [], sc = stepsCut[t.id] || [];
    heads[t.id] = new Set((t.steps || []).filter((x, i) => sc.indexOf(i) < 0).map(x => x[0]).concat((t.ifs || []).filter((x, i) => cut.indexOf(i) < 0).map(x => x[0]))); });
  const H = c.top('HELP_HOWTO'), howGone = new Set();
  H.elements.forEach(e => { const tp = c.prop(e, 'topic').value.value, st = c.prop(e, 'step');
    if (!keptTopic.has(tp) || (st && !heads[tp].has(st.value.value)) || DROP.howto.indexOf(c.prop(e, 'id').value.value) >= 0) howGone.add(c.prop(e, 'id').value.value); });
  dropIn(c, H, e => howGone.has(c.prop(e, 'id').value.value));
  dropIn(c, c.top('HELP_AUDIT_DONE'), e => !keptTopic.has(e.value));
  report.push(c.save());
  // ---- translations of Help
  ['HelpHi.gs', 'HelpMl.gs'].forEach(f => {
    const d = cutter(f), lang = f === 'HelpHi.gs' ? 'HI' : 'ML';
    const R = d.top('HELP_TR_' + lang + '_');
    const gr = d.prop(R, 'groups'); if (gr) d.drop(gr.value.properties, gr.value.properties.map((p, i) => groupsKept.has(d.key(p)) ? -1 : i).filter(i => i >= 0), gr.value.start);
    const fl = d.prop(R, 'flows');
    if (fl) { d.drop(fl.value.properties, fl.value.properties.map((p, i) => KEEP_FLOWS.has(d.key(p)) ? -1 : i).filter(i => i >= 0), fl.value.start);
      fl.value.properties.forEach(p => { const nc = nodesCut[d.key(p)]; const nd = nc && d.prop(p.value, 'nodes'); if (nd) d.drop(nd.value.properties, nd.value.properties.map((q, i) => nc.includes(d.key(q)) ? i : -1).filter(i => i >= 0), nd.value.start); }); }
    const tp = d.prop(R, 'topics');
    if (tp) { d.drop(tp.value.properties, tp.value.properties.map((p, i) => keptTopic.has(d.key(p)) ? -1 : i).filter(i => i >= 0), tp.value.start);
      tp.value.properties.forEach(p => { const ic = ifsCut[d.key(p)]; const w = ic && d.prop(p.value, 'ifs'); if (w) d.drop(w.value.elements, ic.filter(i => i < w.value.elements.length), w.value.start);
        const sc = stepsCut[d.key(p)]; const s2 = sc && d.prop(p.value, 'steps'); if (s2) d.drop(s2.value.elements, sc.filter(i => i < s2.value.elements.length), s2.value.start); }); }
    const HT = d.top('HELPHOWTO_TR_' + lang + '_');
    if (HT) d.drop(HT.properties, HT.properties.map((p, i) => howGone.has(d.key(p)) ? i : -1).filter(i => i >= 0), HT.start);
    report.push(d.save());
  });
  // ---- glossary
  const g = cutter('Glossary.gs'), termGone = new Set();
  const TT = g.top('HELP_TERMS');
  TT.elements.forEach(e => {
    const id = g.prop(e, 'id').value.value, named = ['lead', 'rel'].flatMap(k => g.prop(e, k) ? strArr(g.prop(e, k).value).map(x => x.value) : []);
    const ok = named.length ? named.some(x => keptTopic.has(x)) : groupsKept.has(g.prop(e, 'g').value.value);
    if (!ok || DROP.terms.indexOf(id) >= 0) termGone.add(id);
  });
  dropIn(g, TT, e => termGone.has(g.prop(e, 'id').value.value));
  const groupOf = {}; TOPICS.forEach(t => { groupOf[t.id] = t.g; });
  const moved = {};
  TT.elements.forEach(e => {
    const id = g.prop(e, 'id').value.value; if (termGone.has(id)) return;
    ['lead', 'rel'].forEach(k => { const p = g.prop(e, k); if (p) dropIn(g, p.value, x => !keptTopic.has(x.value)); });
    const gp = g.prop(e, 'g').value;
    if (!groupsKept.has(gp.value)) {
      const first = ['lead', 'rel'].flatMap(k => g.prop(e, k) ? strArr(g.prop(e, k).value).map(x => x.value) : []).find(x => keptTopic.has(x));
      moved[id] = gp.value + ' → ' + groupOf[first]; g.put(gp, "'" + groupOf[first] + "'");
    }
  });
  report.push(g.save());
  ['GlossaryHi.gs', 'GlossaryMl.gs'].forEach(f => {
    const d = cutter(f), R = d.top(f === 'GlossaryHi.gs' ? 'GLOSSARY_TR_HI_' : 'GLOSSARY_TR_ML_');
    d.drop(R.properties, R.properties.map((p, i) => termGone.has(d.key(p)) ? i : -1).filter(i => i >= 0), R.start);
    report.push(d.save());
  });
  console.log('topics kept ' + keptTopic.size + ', cut ' + Object.keys(whyDrop).length + '; flowcharts kept ' + F.elements.filter(e => KEEP_FLOWS.has(c.prop(e, 'id').value.value)).length +
    '; boxes cut in kept flowcharts ' + JSON.stringify(nodesCut) + '; what-ifs cut ' + JSON.stringify(ifsCut) + '; How do I… cut ' + howGone.size + '; terms cut ' + termGone.size + '; terms moved to another group ' + JSON.stringify(moved) + (dry ? ' (dry run)' : ''));
  report.forEach(r => console.log('  ' + r.file + ': ' + r.before + ' → ' + r.after + ' chars, ' + r.cuts + ' cuts'));
  // ---- the app's own edits, after the cuts
  const pf = path.join(dir, 'tools', 'help-patch.json');
  if (fs.existsSync(pf)) {
    const P = JSON.parse(fs.readFileSync(pf, 'utf8')).filter(x => x.file), texts = {}, n = { done: 0, applied: 0 };
    P.forEach((x, i) => {
      const t = texts[x.file] !== undefined ? texts[x.file] : (texts[x.file] = fs.readFileSync(src(x.file), 'utf8'));
      const count = t.split(x.find).length - 1;
      if ((x.replace && t.indexOf(x.replace) >= 0) || (!x.replace && !count)) { n.done++; return; }
      if (count !== 1) throw new Error('help-patch.json entry ' + i + ' (' + x.file + ', ' + (x.why || '') + '): its text is found ' + count + ' times');
      texts[x.file] = t.replace(x.find, () => x.replace); n.applied++;
    });
    if (!dry) Object.keys(texts).forEach(f => fs.writeFileSync(src(f), texts[f]));
    console.log('  help-patch.json: ' + n.applied + ' applied, ' + n.done + ' already in place');
  }
  if (process.argv.includes('--list')) Object.keys(whyDrop).forEach(k => console.log('  - ' + k + ' (' + whyDrop[k] + ')'));
}
