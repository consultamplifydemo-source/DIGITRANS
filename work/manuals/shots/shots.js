// Takes the manual's screenshots: the real page against the simulator, with the buttons the text talks about marked 1, 2, 3...
// node shots.js [only-id ...]   writes img/<id>.jpg and manifest.json
const fs = require('fs'), path = require('path');
const IMG = process.env.IMGDIR || path.join(__dirname, 'img'); fs.mkdirSync(IMG, { recursive: true });
process.env.SHOTS = path.join(__dirname, 'tmp'); fs.mkdirSync(process.env.SHOTS, { recursive: true });
const d = require('./data.js')();
const uikit = require('../../../tests/sim/uikit.js');
const ONLY = (process.env.ONLY || '').split(' ').filter(Boolean);
const steps = require(process.env.STEPS || './steps.js')(d);
const W = 1366, H = 860;

(async () => {
  const k = await uikit('man', { width: W, height: H });
  const p = k.p;
  let answers = []; p.on('dialog', x => { const a = answers.shift(); if (a === false) return x.dismiss(); x.type() === 'prompt' ? x.accept(a == null ? '' : a) : x.accept(); });
  const MAN = process.env.MANIFEST || path.join(__dirname, 'manifest.json');
  const man = fs.existsSync(MAN) ? JSON.parse(fs.readFileSync(MAN, 'utf8')) : {};
  let cur = '', curSize = 'desk';
  const vis = 'e => { const r = e.getBoundingClientRect(); return e.offsetParent !== null && r.width > 0 && r.height > 0; }';
  const h = {
    d, p, k, wait: k.wait, answers,
    as: async who => { await k.signIn(d.L[who], d.PIN); cur = who; await k.wait(400); },
    go: async (page, ms) => { await k.go(page, ms || 1300); },
    // tap the smallest visible clickable holding the text
    tap: async (t, ms) => {
      const ok = await p.evaluate(([t]) => { const c = [...document.querySelectorAll('#app button, #app .item, #app a, #app .chip, #app [onclick], .modal button, .modal [onclick]')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.textContent.replace(/\s+/g, ' ').includes(t); });
        c.sort((a, b) => a.textContent.length - b.textContent.length); if (!c[0]) return false; c[0].scrollIntoView({ block: 'center' }); c[0].click(); return true; }, [t]);
      if (!ok) console.log('  no tap:', t);
      await k.wait(ms || 1000); return ok;
    },
    fill: async (sel, v) => { try { await p.fill(sel, String(v)); await p.dispatchEvent(sel, 'input'); await p.dispatchEvent(sel, 'change'); } catch (e) { console.log('  no fill', sel); } },
    closeToasts: () => p.evaluate(() => document.querySelectorAll('#toasts > *').forEach(e => e.remove())),
    eval: (f, a) => p.evaluate(f, a)
  };
  const results = [];
  for (const s of steps) {
    if (ONLY.length && !ONLY.includes(s.id)) continue;
    const size = s.phone ? 'phone' : 'desk';
    if (size !== curSize) { await p.setViewportSize(s.phone ? { width: 390, height: 844 } : { width: W, height: H }); curSize = size; cur = ''; }
    try {
      if (s.who === null) { await p.goto('file://' + path.join(process.env.SHOTS, 'pageman.html')); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + path.join(process.env.SHOTS, 'pageman.html')); await k.wait(800); cur = ''; }
      else if (s.who && (cur !== s.who || s.fresh)) await h.as(s.who);
      if (s.who === false) cur = '';
      if (s.go) await h.go(s.go);
      if (s.act) await s.act(h);
      await h.closeToasts();
      if (s.open !== false) await p.evaluate(() => document.querySelectorAll('#app details').forEach(e => e.open = true));
      // mark the buttons
      const miss = await p.evaluate(([specs]) => {
        document.querySelectorAll('.__hlb').forEach(e => e.remove());
        const out = [];
        specs.forEach((s, i) => {
          const sel = s[2] || 'button, .tile, label, .chip, a, input, select, textarea, .item, h1, h2, h3, th, td, b, .card, [onclick]';
          let c = [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('#toasts') && !e.closest('#side') && (s[2] || !e.closest('header')) && (s[0] === '' || e.textContent.replace(/\s+/g, ' ').includes(s[0]) || (e.placeholder || '').includes(s[0]) || (e.value || '').includes(s[0])); });
          c.sort((a, b) => a.textContent.length - b.textContent.length);
          const el = (s[0] === '' && !s[2]) ? null : c[s[3] || 0]; if (!el) { out.push(s[0] + (s[2] ? ' @' + s[2] : '')); return; }
          el.dataset.hl = '1'; el.style.outline = '3px solid #e8590c'; el.style.outlineOffset = '2px'; el.style.borderRadius = el.style.borderRadius || '6px';
          const r = el.getBoundingClientRect(); const b = document.createElement('div'); b.className = '__hlb'; b.textContent = String(i + 1);
          Object.assign(b.style, { position: 'absolute', left: Math.max(2, r.left + scrollX - 13) + 'px', top: Math.max(2, r.top + scrollY - 13) + 'px', width: '26px', height: '26px', borderRadius: '50%', background: '#e8590c', color: '#fff', font: '700 14px/26px system-ui,sans-serif', textAlign: 'center', zIndex: 2147483647, boxShadow: '0 1px 4px rgba(0,0,0,.45)', pointerEvents: 'none' });
          document.body.appendChild(b);
        });
        return out;
      }, [s.hl || []]);
      if (s.scrollTop !== false) await p.evaluate(() => window.scrollTo(0, 0));
      const full = await p.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
      const vw = s.phone ? 390 : W;
      const hgt = Math.min(full, s.maxH || (s.phone ? 1500 : 1300));
      await p.setViewportSize({ width: vw, height: Math.max(hgt, s.phone ? 844 : 700) }); await k.wait(250);
      await p.screenshot({ path: path.join(IMG, s.id + '.jpg'), type: 'jpeg', quality: 80, fullPage: true, clip: { x: 0, y: s.y || 0, width: vw, height: hgt - (s.y || 0) } });
      await p.setViewportSize(s.phone ? { width: 390, height: 844 } : { width: W, height: H });
      man[s.id] = { id: s.id, anchor: s.anchor, title: s.title, legend: (s.hl || []).map(x => x[1]), note: s.note || '', phone: !!s.phone, after: s.after || '' };
      let dump = '';
      if (miss.length) dump = '\n     buttons: ' + (await p.evaluate(() => [...new Set([...document.querySelectorAll('#app button, .modal button, #app b, #app h2, #app h3, #app label')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.textContent.replace(/\s+/g, ' ').trim().slice(0, 50)).filter(Boolean))].join(' | '))).slice(0, 1400);
      results.push((miss.length ? 'MISS ' : 'OK   ') + s.id + (miss.length ? '  ' + miss.join(' ; ') + dump : ''));
    } catch (e) { results.push('ERR  ' + s.id + ' ' + String(e.message).split('\n')[0]); }
    // undo the marks
    await p.evaluate(() => { document.querySelectorAll('.__hlb').forEach(e => e.remove()); document.querySelectorAll('[data-hl]').forEach(e => { e.style.outline = ''; e.style.outlineOffset = ''; delete e.dataset.hl; }); });
  }
  fs.writeFileSync(MAN, JSON.stringify(man, null, 1));
  results.forEach(r => console.log(r));
  await k.done();
})();
