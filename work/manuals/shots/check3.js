// Checks the built manual: broken links, duplicate ids, missing images, page errors, phone width, the reading paths and the lightbox.
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const file = path.join(__dirname, '..', 'purchase-manual.html');
  const b = await chromium.launch(); const errs = [];
  for (const vp of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
    const p = await b.newPage({ viewport: vp }); p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + file);
    const r = await p.evaluate(async () => {
      document.querySelectorAll('img').forEach(i => i.loading = 'eager'); await new Promise(r => setTimeout(r, 2500));
      const ids = {}; const dup = [];
      document.querySelectorAll('[id]').forEach(e => { if (ids[e.id]) dup.push(e.id); ids[e.id] = 1; });
      const broken = [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href').slice(1)).filter(h => h && !document.getElementById(h));
      const badImg = [...document.querySelectorAll('img')].filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src'));
      return { dup: [...new Set(dup)], broken: [...new Set(broken)], badImg, sw: document.documentElement.scrollWidth, figs: document.querySelectorAll('figure.shot').length,
        chapters: document.querySelectorAll('section.chapter').length, ap: [...document.querySelectorAll('section.chapter[id^="ap-"]')].map(s => s.id).join(' ') };
    });
    console.log(vp.width, JSON.stringify(r));
    if (vp.width === 390) { const n = await p.$('#fig-qb-emg-form .shotimg'); if (n) { await n.click(); await p.waitForTimeout(300); console.log('lb:', await p.textContent('#lbTitle')); } }
    await p.close();
  }
  console.log('errors', errs); await b.close();
})();
