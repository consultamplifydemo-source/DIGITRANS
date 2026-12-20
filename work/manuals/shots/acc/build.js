// Builds the interactive HTML manual from the exported markdown.
const fs = require('fs');
const [, , mdPath, tplPath, outPath, manPath] = process.argv;
let md = fs.readFileSync(mdPath, 'utf8').replace(/\r/g, '');

const esc = s => s.replace(/&(?!#?\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unesc = s => s.replace(/\\([\[\]*_#|>\-.!`()])/g, '$1');
function inline(s, opts) {
  s = esc(unesc(s));
  s = s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*([^*\n]+?)\*(?!\w)/g, '$1<i>$2</i>');
  if (!(opts && opts.noLinks)) {
    s = s.replace(/\bChapters? (\d{1,2})\b/g, (m, n) => +n >= 1 && +n <= 25 ? `<a class="xref" href="#ch-${n}">${m}</a>` : m);
    s = s.replace(/\((\d{1,2})\.([1-9]\d?)\)/g, (m, a, b) => `(<a class="xref" href="#s-${a}-${b}">${a}.${b}</a>)`);
  }
  return s;
}
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---- screenshots: each under its section, after the section's first block
const man = manPath ? Object.values(JSON.parse(fs.readFileSync(manPath, 'utf8'))) : [];
const byAnchor = {}; man.forEach(f => (byAnchor[f.anchor] = byAnchor[f.anchor] || []).push(f));
function figHtml(f) {
  return `<figure class="shot${f.phone ? ' phone' : ''}" id="fig-${f.id}"><button class="shotimg" type="button" data-zoom="img/${f.id}.jpg" aria-label="Show full size: ${esc(f.title)}"><img src="img/${f.id}.jpg" alt="${esc(f.title)}" loading="lazy"></button>` +
    `<figcaption><div class="figt"><span class="fign">Figure %%N%%</span>${f.phone ? '<span class="phonetag">Phone</span>' : ''}${esc(f.title)}</div>` +
    (f.legend.length ? `<ol class="legend">${f.legend.map(x => `<li>${inline(x, { noLinks: true })}</li>`).join('')}</ol>` : '') + `</figcaption></figure>`;
}

let pending = null; const usedIds = {};
const flush = () => { if (pending && byAnchor[pending]) html += `<div class="figs">${byAnchor[pending].map(figHtml).join('')}</div>`; pending = null; };
const lines = md.split('\n');
let i = 0, html = '', toc = [], cur = null, title = '';
const sec = { opened: false };
function closeChapter() { if (sec.opened) html += '</div></section>'; sec.opened = false; }

function linkRefs(cell) {
  // "4.1, 5.1" or "12" or "5, 6" -> links
  if (!/^\s*\d{1,2}(\.\d{1,2})?(\s*,\s*\d{1,2}(\.\d{1,2})?)*\s*$/.test(cell)) return null;
  return cell.split(',').map(x => x.trim()).map(x => {
    const h = x.includes('.') ? `#s-${x.replace('.', '-')}` : `#ch-${x}`;
    return `<a class="xref" href="${h}">${x}</a>`;
  }).join(', ');
}

function table(rows) {
  const cells = r => r.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split(/(?<!\\)\|/).map(c => c.trim());
  const head = cells(rows[0]);
  const body = rows.slice(2).map(cells);
  const h0 = head.join('|');
  let kind = 'plain';
  if (/^Step\|Who may do it/.test(h0)) kind = 'who';
  else if (/^Group\|Setting/.test(h0)) kind = 'settings';
  else if (/^How do I/.test(h0)) kind = 'howto';
  else if (/^What if/.test(h0)) kind = 'whatif';
  else if (/^Term\|/.test(h0)) kind = 'glossary';
  else if (/^No\.\|Register/.test(h0)) kind = 'registers';
  const refCol = head.findIndex(h => /^(See|Chapter)$/.test(h));
  let t = `<div class="tablewrap" data-kind="${kind}"><table class="t-${kind}"><thead><tr>${head.map(h => `<th>${inline(h, { noLinks: true })}</th>`).join('')}</tr></thead><tbody>`;
  for (const r of body) {
    const attrs = kind === 'settings' ? ` data-group="${esc(r[0])}"` : '';
    t += `<tr${attrs}>` + r.map((c, j) => {
      const l = j === refCol ? linkRefs(c) : null;
      return `<td>${l || inline(c)}</td>`;
    }).join('') + '</tr>';
  }
  return t + '</tbody></table></div>';
}

function list(start) {
  // returns [html, nextIndex]; supports one nested level (indent >= 2 spaces)
  const ordered = /^\d+\.\s/.test(lines[start]);
  let out = ordered ? '<ol>' : '<ul>', j = start, open = false;
  while (j < lines.length) {
    const L = lines[j];
    const top = L.match(/^(\d+\.|-)\s+(.*)$/);
    const sub = L.match(/^\s{2,}(\d+\.|-)\s+(.*)$/);
    if (top) { if (open) out += '</li>'; out += `<li>${inline(top[2])}`; open = true; j++; continue; }
    if (sub) {
      const subOrdered = /\d/.test(sub[1]);
      out += subOrdered ? '<ol>' : '<ul>';
      while (j < lines.length) { const m = lines[j].match(/^\s{2,}(\d+\.|-)\s+(.*)$/); if (!m) break; out += `<li>${inline(m[2])}</li>`; j++; }
      out += subOrdered ? '</ol>' : '</ul>';
      continue;
    }
    break;
  }
  if (open) out += '</li>';
  return [out + (ordered ? '</ol>' : '</ul>'), j];
}

while (i < lines.length) {
  const L = lines[i];
  if (!L.trim()) { i++; continue; }
  let m;
  if ((m = L.match(/^# (.*)/))) { title = unesc(m[1]); i++; continue; }
  if (/^[A-Z][a-z]{2} \d{1,2}, 20\d\d/.test(L)) { i++; continue; }
  if ((m = L.match(/^## (.*)/))) {
    flush(); closeChapter();
    const t = unesc(m[1]);
    const cm = t.match(/^Chapter (\d+)\. (.*)$/), am = t.match(/^Appendix ([A-Z])\. (.*)$/);
    const id = cm ? `ch-${cm[1]}` : am ? `ap-${am[1].toLowerCase()}` : (/glance/.test(t) ? 'cycle' : /^Getting around/.test(t) ? 'tour' : slug(t).replace(/^about.*/, 'about'));
    cur = { id, num: cm ? cm[1] : am ? am[1] : '', name: cm ? cm[2] : am ? am[2] : t, subs: [] };
    toc.push(cur);
    html += `<section class="chapter" id="${id}" data-ch="${cur.num}"><header class="chhead"><div class="chlabel">${cm ? 'Chapter ' + cm[1] : am ? 'Appendix ' + am[1] : (id === 'glossary' ? 'Reference' : 'Start here')}</div><h2>${esc(cur.name)}</h2>` +
      `<div class="chtools"><button class="readbtn" type="button" data-read="${id}" aria-pressed="false"><span class="box" aria-hidden="true"></span><span class="lbl">Mark as read</span></button>` +
      `<button class="foldbtn" type="button" data-fold="${id}" aria-expanded="true">Hide</button><a class="anchor" href="#${id}" title="Link to this chapter">#</a></div></header><div class="chbody">` + (am ? `%%MINI-${id}%%` : '');
    sec.opened = true; pending = id; i++; continue;
  }
  if ((m = L.match(/^### (.*)/))) {
    const t = unesc(m[1]);
    const nm = t.match(/^(\d+)\.(\d+) (.*)$/);
    let id = nm ? `s-${nm[1]}-${nm[2]}` : `${cur.id}-${slug(t) || 'whatif'}`; if (usedIds[id]) { let k = 2; while (usedIds[id + '-' + k]) k++; id = id + '-' + k; } usedIds[id] = 1;
    cur.subs.push({ id, name: t, whatif: /^What if/.test(t) });
    flush(); pending = id; html += `<h3 id="${id}" class="${/^What if/.test(t) ? 'whatif-h' : ''}">${esc(t)}<a class="anchor" href="#${id}" title="Link to this section">#</a></h3>`;
    i++; continue;
  }
  if (/^&#91;embedded content/.test(L)) { html += '%%DIAGRAM%%'; i++; continue; }
  if (/^\|/.test(L)) { const rows = []; while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]); html += table(rows); flush(); continue; }
  if (/^(\d+\.|-)\s/.test(L)) { const [h, j] = list(i); html += h; flush(); i = j; continue; }
  // paragraph (joins consecutive non-empty lines)
  const para = []; while (i < lines.length && lines[i].trim() && !/^(#|\||\d+\.\s|-\s)/.test(lines[i])) para.push(lines[i++]);
  const p = para.join(' '); if (!cur) continue;
  if (/^\*\*[^*]+\*\*$/.test(p.trim())) html += `<p class="lead-in">${inline(p)}</p>`;
  else if (/^\*[^*].*\*$/.test(p.trim())) html += `<p class="footnote">${inline(p)}</p>`;
  else html += `<p>${inline(p)}</p>`;
  if (!/^\*\*[^*]+\*\*$/.test(p.trim())) flush();
}
flush(); closeChapter();

const tocOf = () => toc.map(c => `<li data-toc="${c.id}"><a href="#${c.id}" class="toc-ch"><span class="n">${c.num || (c.id === 'glossary' ? 'G' : c.id === 'screens' ? 'S' : '·')}</span><span class="t">${esc(c.name)}</span><span class="tick" aria-hidden="true"></span></a>` +
  (!/^ap-/.test(c.id) && c.subs.filter(s => !s.whatif).length ? `<ul>${c.subs.filter(s => !s.whatif).map(s => `<li><a href="#${s.id}">${esc(s.name)}</a></li>`).join('')}</ul>` : '') + '</li>').join('');

let fn = 0; html = html.replace(/%%N%%/g, () => ++fn);
// a list of screens at the end
const shotsList = [...html.matchAll(/<figure class="shot[^"]*" id="fig-([^"]+)">[\s\S]*?<span class="fign">Figure (\d+)<\/span>(?:<span class="phonetag">Phone<\/span>)?([^<]*)</g)];
if (shotsList.length) {
  toc.push({ id: 'screens', num: '', name: 'Screens in this manual', subs: [] });
  html += `<section class="chapter" id="screens" data-ch=""><header class="chhead"><div class="chlabel">Reference</div><h2>Screens in this manual</h2><div class="chtools"><button class="readbtn" type="button" data-read="screens" aria-pressed="false"><span class="box" aria-hidden="true"></span><span class="lbl">Mark as read</span></button><button class="foldbtn" type="button" data-fold="screens" aria-expanded="true">Hide</button><a class="anchor" href="#screens" title="Link to this chapter">#</a></div></header><div class="chbody"><p>Every picture in this manual, in order. Tap one to go to it.</p><div class="shotgrid">` +
    shotsList.map(m => `<a class="shotcard" href="#fig-${m[1]}"><img src="img/${m[1]}.jpg" alt="" loading="lazy"><span><b>Figure ${m[2]}</b> ${m[3]}</span></a>`).join('') + `</div></div></section>`;
}
toc.filter(c => /^ap-/.test(c.id)).forEach(c => { html = html.replace(`%%MINI-${c.id}%%`, () => c.subs.length ? `<nav class="minitoc" aria-label="In this appendix"><b>In this appendix:</b> ${c.subs.map(x => `<a href="#${x.id}">${esc(x.name)}</a>`).join(' · ')}</nav>` : ''); });
let tpl = fs.readFileSync(tplPath, 'utf8');
const diagram = fs.readFileSync(require('path').join(require('path').dirname(tplPath), 'diagram.svg'), 'utf8');
tpl = tpl.replace('%%TOC%%', () => tocOf()).replace('%%BODY%%', () => html.replace('%%DIAGRAM%%', () => diagram));
fs.writeFileSync(outPath, tpl);
console.log('ok', toc.length, 'chapters', fn, 'figures', tpl.length, 'bytes');
