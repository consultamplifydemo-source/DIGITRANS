// Prints the accounts manual HTML to an A4 PDF: cover, contents with page numbers,
// list of pictures, every chapter on a new page, figures kept whole.
// node topdf.js <html> <out.pdf> [pages.json]
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PW || 'playwright');

const [, , htmlPath, outPdf, pagesJson] = process.argv;
const pages = pagesJson && fs.existsSync(pagesJson) ? JSON.parse(fs.readFileSync(pagesJson, 'utf8')) : {};

const CSS = `
@page{size:A4;margin:16mm 15mm 18mm 15mm}
html,body{background:#fff!important;color:#17211f!important}
:root{--bg:#fff;--surface:#fff}
body{font-size:10.5pt;line-height:1.5}
.topbar,.toc,.chtools,.totop,.rolepick,#screens,.results,.progress,.tocfoot,.iconbtn{display:none!important}
.layout{display:block!important;margin:0!important;padding:0!important;max-width:none!important}
main,#main{margin:0!important;padding:0!important;max-width:none!important;width:auto!important}
.chbody{display:block!important}
.chapter{break-before:page;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;background:none!important}
.chhead{position:static!important;border:0!important;padding:0 0 6px!important;margin:0 0 12px!important;border-bottom:2px solid #0b6b5f!important;background:none!important}
.chhead h2{font-size:20pt!important;margin:2px 0 0!important}
.chlabel{font-size:9pt!important;letter-spacing:.06em;text-transform:uppercase;color:#0b6b5f!important}
h3{break-after:avoid;font-size:13.5pt!important;margin-top:18px!important}
h4{break-after:avoid}
p,li{orphans:3;widows:3}
.chbody,.chbody>*,.chbody p,.chbody ul,.chbody ol,.chbody .figs,.chbody figure{max-width:none!important}
.figs{display:grid!important;gap:14px!important}
figure,figure.shot,figure.cycle,.tablewrap table tr,.box,.t-whatif,.t-settings,.t-registers,.t-howto,.minitoc{break-inside:avoid}
figure.shot{border:1px solid #c9d3cf!important;border-radius:8px!important}
figure.shot .shotimg{max-height:none!important}
figure.shot img{max-width:100%!important;max-height:150mm!important;width:auto!important;height:auto!important;display:block;margin:0 auto}
figure.cycle svg{max-width:100%!important;height:auto!important}
.tablewrap{overflow:visible!important}
.tablewrap table{font-size:9pt!important;width:100%!important}
thead{display:table-header-group}
a.xref,a{color:#0b6b5f!important;text-decoration:none!important}
a.anchor{display:none!important}
pre,code{white-space:pre-wrap!important}
/* cover */
.pcover{height:297mm;width:210mm;box-sizing:border-box;padding:42mm 24mm 24mm;display:flex;flex-direction:column;
  background:linear-gradient(160deg,#0b6b5f 0%,#0b6b5f 58%,#e9f3f1 58%);color:#fff;break-after:page}
.pcover .ey{font:600 11pt/1.3 "Space Grotesk",sans-serif;letter-spacing:.14em;text-transform:uppercase;opacity:.85}
.pcover h1{font:700 40pt/1.05 "Space Grotesk",sans-serif;margin:10mm 0 8mm;color:#fff}
.pcover .sub{font-size:12.5pt;line-height:1.55;max-width:150mm;opacity:.95}
.pcover .bottom{margin-top:auto;color:#17211f;font-size:11pt;line-height:1.7}
.pcover .bottom b{font:700 14pt "Space Grotesk",sans-serif;display:block;color:#0b6b5f}
.pcover .dt{display:inline-block;background:#fff;color:#0b6b5f;font:700 16pt "Space Grotesk",sans-serif;border-radius:10px;padding:6px 12px;margin-bottom:16mm;width:max-content}
/* contents */
.ptoc{break-after:page}
.ptoc h2{font:700 20pt "Space Grotesk",sans-serif;border-bottom:2px solid #0b6b5f;padding-bottom:6px;margin:0 0 10px}
.ptoc ol{list-style:none;margin:0;padding:0}
.ptoc li{display:flex;align-items:baseline;gap:6px;padding:1.1px 0;font-size:10pt;break-inside:avoid}
.ptoc li .lab{color:#56635f;min-width:24mm;font-size:9.5pt}
.ptoc li .dots{flex:1;border-bottom:1px dotted #9aa9a4;transform:translateY(-3px)}
.ptoc li .pg{min-width:10mm;text-align:right;font-variant-numeric:tabular-nums}
.ptoc li.grp{margin-top:6px;font-weight:600;color:#0b6b5f}
.ptoc li.sub{padding-left:8mm;font-size:9.5pt}
.ptoc h3{font:700 14pt "Space Grotesk",sans-serif;margin:18px 0 8px!important}
.ptoc .figlist{break-before:page}
`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 1400 } });
  await page.emulateMedia({ media: 'print', colorScheme: 'light' });
  await page.goto('file:///' + path.resolve(htmlPath).replace(/\\/g, '/'), { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: CSS });
  const COVER = process.env.COVER === '1';
  if (COVER) await page.addStyleTag({ content: '@page{margin:0!important} body{margin:0!important}' });
  await page.evaluate(([c, t]) => { window.__COVER = c; window.__T = t; }, [COVER, { title: process.env.TITLE_HTML || '', date: process.env.DATE || '' }]);
  const info = await page.evaluate((pages) => {
    document.documentElement.setAttribute('data-theme', 'light');
    document.body.classList.remove('noshots');
    document.querySelectorAll('.chbody').forEach(b => { b.hidden = false; b.style.display = 'block'; });
    document.querySelectorAll('details').forEach(d => d.open = true);
    document.querySelectorAll('img[loading]').forEach(i => i.loading = 'eager');
    const main = document.getElementById('main');
    const hero = main.querySelector('.hero');
    // cover
    const cover = document.createElement('section');
    cover.className = 'pcover';
    const sub = hero.querySelector('.sub') ? hero.querySelector('.sub').textContent.trim() : '';
    const metas = [...hero.querySelectorAll('.meta span')].map(s => s.textContent.trim());
    cover.innerHTML = `<div class="dt">DT</div><div class="ey">DigiTrans · User manual</div><h1>${(window.__T||{}).title||'DigiTrans<br>Accounts'}</h1>
      <div class="sub">${sub}</div><div class="bottom"><b>${metas[0] || 'Prepared by Amplify Consulting'}</b>${((window.__T||{}).date ? [window.__T.date].concat(metas.slice(2)) : metas.slice(1)).join(' · ')}</div>`;
    hero.replaceWith(cover);
    // contents
    const chs = [...document.querySelectorAll('section.chapter')].filter(s => s.id !== 'screens');
    const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    let rows = '', grp = '';
    const ids = [];
    chs.forEach(s => {
      const lab = (s.querySelector('.chlabel') || {}).textContent || '';
      const title = (s.querySelector('.chhead h2') || {}).textContent || s.id;
      const g = /^Appendix/i.test(lab) ? 'Appendices' : /^Chapter/i.test(lab) ? 'Chapters' : /^Reference/i.test(lab) ? 'Reference' : 'Start here';
      if (g !== grp) { rows += `<li class="grp">${g}</li>`; grp = g; }
      ids.push({ id: s.id, title: title.trim(), kind: 'ch' });
      rows += `<li><span class="lab">${esc(lab.trim())}</span><a href="#${s.id}">${esc(title.trim())}</a><span class="dots"></span><span class="pg">${pages[s.id] || ''}</span></li>`;
    });
    let figs = '';
    document.querySelectorAll('figure.shot, figure.cycle').forEach((f, i) => {
      if (!f.id) f.id = 'pfig-' + i;
      const n = f.classList.contains('cycle') ? 'Diagram' : ((f.querySelector('.fign') || {}).textContent || '');
      let t;
      if (f.classList.contains('cycle')) { const h = f.closest('section.chapter'); t = (h && h.querySelector('.chhead h2') ? h.querySelector('.chhead h2').textContent : 'The cycle at a glance'); }
      else { const c = (f.querySelector('.figt') || f.querySelector('figcaption')); const k = c ? c.cloneNode(true) : null; if (k) k.querySelectorAll('.fign,.phonetag').forEach(e => e.remove()); t = k ? k.textContent : ''; }
      t = t.replace(/^\s*Figure\s*\d+\s*/i, '');
      ids.push({ id: f.id, title: t.trim(), kind: 'fig' });
      figs += `<li class="sub"><span class="lab">${esc(n.trim())}</span><a href="#${f.id}">${esc(t.trim().slice(0, 110))}</a><span class="dots"></span><span class="pg">${pages[f.id] || ''}</span></li>`;
    });
    const toc = document.createElement('section');
    toc.className = 'ptoc';
    toc.innerHTML = `<h2>Contents</h2><ol>${rows}</ol><div class="figlist"><h3>Pictures and diagrams</h3><ol>${figs}</ol></div>`;
    cover.after(toc);
    if (window.__COVER) { document.body.innerHTML=''; document.body.appendChild(cover); } else cover.style.display='none';
    return { ids, figs: document.querySelectorAll('figure.shot img').length, svg: document.querySelectorAll('figure.cycle svg').length };
  }, pages);
  // wait for every image
  await page.evaluate(async () => {
    await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    await document.fonts.ready;
  });
  const broken = await page.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.src));
  // page markers for pass 2: a tiny invisible token at each target
  if (!COVER && (!pagesJson || !fs.existsSync(pagesJson))) {
    await page.evaluate((ids) => ids.forEach((x, i) => {
      const el = document.getElementById(x.id); if (!el) return;
      const m = document.createElement('span');
      m.textContent = `@@M${i}@@`; m.style.cssText = 'position:absolute;font-size:4pt;color:#fff';
      el.prepend(m);
    }), info.ids);
  }
  await page.pdf({
    path: outPdf, format: 'A4', printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: !COVER,
    headerTemplate: '<div></div>',
    footerTemplate: `<div style="width:100%;font:8pt 'Noto Sans',sans-serif;color:#56635f;padding:0 15mm;display:flex;justify-content:space-between">
      <span>${process.env.FOOT || 'DigiTrans Accounts'} · User manual · Amplify Consulting</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
  });
  fs.writeFileSync(outPdf + '.ids.json', JSON.stringify(info.ids));
  console.log(JSON.stringify({ shots: info.figs, svg: info.svg, broken, targets: info.ids.length }));
  await browser.close();
})();
