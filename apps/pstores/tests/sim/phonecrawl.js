// Pass 9 (Purchase & Stores app): every tile, tab and first record, in Hindi and Malayalam, at phone width (and desktop), as one
// active person of every role (PHONE_AS=login1,login2 for chosen people). A screen fails when
//  - the page is wider than the window, or an element sticks out of the window and no scrolling box holds it (a table scrolls in its card);
//  - a button, chip, tab or heading cuts its own text (its text is wider than the box that hides the rest);
//  - two buttons lie over each other;
//  - English shows: a word of three letters or more that is in no record of the data, in no Hindi or Malayalam caption and not a
//    short form (GST, PDF…), i.e. text written into the page instead of T(…);
//  - a raw code shows (a caption key such as opt.xyz or msg.xyz, or a word_with_underscores);
//  - the page throws.
// node tests/sim/phonecrawl.js drop51.js [--langs hi,ml] [--width 375] [--fail]
const path = require('path'), fs = require('fs');
const T = process.argv.splice(2, 1)[0] || 'drop51.js';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const LANGS = arg('--langs', 'hi,ml').split(','), WIDTH = +arg('--width', 375), FAIL = process.argv.includes('--fail');
const HEIGHT = WIDTH < 700 ? 812 : 900;
process.on('beforeExit', async () => {
  if (process.__crawl) return; process.__crawl = true;
  const { chromium } = require('playwright');
  const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dictionary.json'), 'utf8'));
  // Latin words allowed: every word in any record of the data and every Latin word inside a Hindi or Malayalam caption.
  const okWords = new Set();
  const addWords = s => String(s).toLowerCase().split(/[^a-z]+/).forEach(w => { if (w.length > 2) okWords.add(w); });
  dict.dd_table.slice(1).forEach(t => { try { Store.all(t[0] + '.' + t[1]).forEach(r => Object.keys(r).forEach(k => { if (typeof r[k] === 'string') addWords(r[k]); })); } catch (e) {} });
  dict.ui_text.slice(1).forEach(r => { addWords(r[2] || ''); addWords(r[3] || ''); });
  dict.ui_action.slice(1).forEach(r => r.slice(2).forEach(x => addWords(x || '')));
  ['digitrans', 'gstin', 'pan', 'hsn', 'sac', 'pdf', 'csv', 'excel', 'upi', 'neft', 'rtgs', 'ifsc', 'msme', 'tds', 'igst', 'cgst', 'sgst', 'otp', 'kgs', 'nos', 'pcs', 'ltr', 'udyam', 'fefo', 'fifo', 'abc', 'xyz', 'pin', 'mrp', 'ewb', 'irn', 'coa', 'qty', 'uom', 'rfq', 'grn'].forEach(w => okWords.add(w));
  const tokenOf = (login, lang) => {
    const u = Store.find('mdm.user', x => x.login === login)[0]; if (!u) return null;
    Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { ui_language: lang, pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
    Store.forget('mdm.user'); Store._memo = {}; const r = api('auth.signIn', { login, secret: '111222' }); return r.ok ? r.data.token : null;
  };
  let asWho = (process.env.PHONE_AS || '').split(',').filter(Boolean);
  if (!asWho.length) {
    const roles = {}; Store.all('mdm.role').forEach(r => { roles[r.id] = r.code; });
    const users = {}; Store.all('mdm.user').forEach(u => { if (u.status === 'active' && !u.deleted_at) users[u.id] = u; });
    const byRole = {};
    Store.all('mdm.user_role').filter(r => dtRoleCurrent_(r)).forEach(r => { const u = users[r.user_id], c = roles[r.role_id]; if (u && c && !byRole[c] && u.login !== 'digitrans.admin') byRole[c] = u.login; });
    asWho = ['digitrans.admin'].concat(Object.keys(byRole).sort().map(c => byRole[c]).filter((x, i, a) => a.indexOf(x) === i));
  }
  const b = await chromium.launch();
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){setTimeout(function(){s&&s(r)},5)},function(x){f&&f(x)})}};return o}}};`);
  const file = path.join(__dirname, 'pagephonecrawl.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  let errors = []; p.on('pageerror', e => errors.push('page: ' + e.message));
  p.on('dialog', d => d.dismiss().catch(() => {}));
  await p.exposeFunction('__api', (a, pl, t) => { try { return JSON.parse(JSON.stringify(api(a, pl, t))); } catch (e) { return { ok: false, message: 'server threw: ' + e.message }; } });
  const inspect = () => p.evaluate(() => {
    const W = window.innerWidth, out = [];
    const vis = el => { const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && el.offsetParent !== null || cs.position === 'fixed'; };
    const hiddenUp = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return true; if (/rect\(0|inset\(50%/.test(cs.clip + cs.clipPath)) return true; if (e.parentElement && e.parentElement.tagName === 'DETAILS' && !e.parentElement.open && e.tagName !== 'SUMMARY') return true; } return false; };
    const scroller = el => { for (let e = el.parentElement; e && e !== document.body && e !== document.documentElement; e = e.parentElement) { const ox = getComputedStyle(e).overflowX; if ((ox === 'auto' || ox === 'scroll' || ox === 'hidden') && e.getBoundingClientRect().right <= W + 1) return e; } return null; };
    const name = el => (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (el.innerText || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 40) + '"');
    const roots = [...document.querySelectorAll('#app, .sheet, #toasts')];
    if (document.documentElement.scrollWidth > W + 1) out.push({ k: 'wide', m: 'page ' + document.documentElement.scrollWidth + ' px wide in ' + W });
    const seenWide = new Set();
    roots.forEach(root => root.querySelectorAll('*').forEach(el => {
      if (!vis(el) || hiddenUp(el) || el.closest('.ms')) return;
      const r = el.getBoundingClientRect();
      if ((r.right > W + 1 || r.left < -1) && !scroller(el)) { const k = name(el); if (!seenWide.has(k) && ![...seenWide].some(x => el.parentElement && x === name(el.parentElement))) { seenWide.add(k); out.push({ k: 'sticks out', m: k + ' ' + Math.round(r.left) + '..' + Math.round(r.right) }); } }
      if (el.matches('button, .chip, h1, h2, h3, label, .btn') && !el.matches('select,input,textarea')) {
        const cs = getComputedStyle(el);
        if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && !el.matches('label')) /* text cut, or spilling out of its button */ out.push({ k: 'cut', m: name(el) + ' ' + el.scrollWidth + '>' + el.clientWidth });
      }
    }));
    // buttons lying over each other
    const btns = roots.flatMap(r => [...r.querySelectorAll('button, .btn')]).filter(x => vis(x) && !hiddenUp(x));
    const rs = btns.map(x => x.getBoundingClientRect());
    for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) {
      if (btns[i].contains(btns[j]) || btns[j].contains(btns[i])) continue;
      const a = rs[i], c = rs[j], w = Math.min(a.right, c.right) - Math.max(a.left, c.left), h = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
      if (w > 4 && h > 4 && btns[i].closest('.sheet') === btns[j].closest('.sheet')) out.push({ k: 'overlap', m: name(btns[i]) + ' over ' + name(btns[j]) });
    }
    // visible text
    const texts = [];
    roots.forEach(root => { const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { const el = n.parentElement; if (!el || el.closest('.ms, script, style, select, textarea, [aria-hidden=true]') || hiddenUp(el) || !vis(el)) continue; const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t) texts.push(t); } });
    roots.forEach(root => root.querySelectorAll('select').forEach(s => { if (vis(s) && !hiddenUp(s) && s.selectedOptions[0]) texts.push(s.selectedOptions[0].textContent.trim()); }));
    roots.forEach(root => root.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(s => { if (vis(s) && !hiddenUp(s) && !s.value) texts.push(s.placeholder); }));
    return { out, texts };
  });
  const bad = {}; let screens = 0;
  const note = (lang, who, where, k, m) => { const key = k + '|' + m.replace(/\d+/g, '#'); if (!bad[key]) bad[key] = { lang, who, where, k, m, n: 0 }; bad[key].n++; };
  const look = async (lang, who, where) => {
    screens++;
    const r = await inspect();
    r.out.forEach(x => note(lang, who, where, x.k, x.m));
    errors.forEach(e => note(lang, who, where, 'page error', e)); errors = [];
    if (/^edit_log/.test(where)) r.texts = [];   // the edit log shows what was saved, as saved
    r.texts.forEach(t => {
      if (/\b(opt|msg|field|status|app|action|col|page|tile|help|kd|vi|pk|pc|sc|sd|qb|ev|rfq|bf|vm|icn|tg|dx|pv|cp|vf|pt|lk|grade|hist|tab|if|au|co|tr|gr|bk|pst|ptc|acc|fa|bud|pq|rp|ecl|cm|ps|dv|mis|kd)\.[a-z0-9_]{2,}\b/.test(t)) note(lang, who, where, 'raw key', t.slice(0, 100));
      else if (/\b[a-z]+_[a-z_]+\b/.test(t) && !/@|https?:/.test(t)) note(lang, who, where, 'raw code', t.slice(0, 100));
      const eng = (t.match(/[A-Za-z]{3,}/g) || []).filter(w => !okWords.has(w.toLowerCase()));
      if (eng.length) note(lang, who, where, 'english', eng.join(' ') + '  ‹' + t.slice(0, 80) + '›');
    });
  };
  for (const lang of LANGS) for (const who of asWho) {
    const tok = tokenOf(who, lang); if (!tok) continue;
    await p.goto('file://' + file); await p.evaluate(t => { sessionStorage.clear(); sessionStorage.setItem('dt_token', t); }, tok);
    await p.goto('file://' + file); await p.waitForTimeout(600);
    await look(lang, who, 'home');
    const tiles = await p.evaluate(() => ((window.S && S.me && S.me.tiles) || []).map(t => ({ a: t.a, page: t.page })).filter(t => t.page));
    for (const t of tiles) {
      const goTile = async () => { await p.evaluate(() => { if (document.querySelector('.sheet')) closeModal(); document.querySelectorAll('#toasts .toast').forEach(x => x.remove()); go('home', true); }); await p.evaluate(pg => { try { go(pg, true); } catch (e) {} }, t.page); await p.waitForTimeout(400); };
      await goTile(); await look(lang, who, t.a);
      const tabs = await p.evaluate(() => [...document.querySelectorAll('main .chips[role=group] button[id]')].map(x => x.id));
      for (const tab of [''].concat(tabs)) {
        const here = t.a + (tab ? ' [' + tab + ']' : '');
        const goTab = async () => { await goTile(); if (tab) { await p.locator('#' + tab).first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(300); } };
        if (tab) { await goTab(); await look(lang, who, here); }
        const openers = await p.evaluate(() => [...document.querySelectorAll('main [onclick]')].map(x => x.getAttribute('onclick')).filter(on => /^\s*(open\w*|qbOpen|\w+Open\d?|new\w*|\w+New)\(/.test(on)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3));
        for (const on of openers) {
          await goTab();
          await p.locator('main [onclick="' + on.replace(/"/g, '\\"') + '"]').first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(400);
          await look(lang, who, here + ' › ' + on.slice(0, 40));
        }
      }
    }
  }
  const list = Object.values(bad);
  console.log('data from', T, '| width', WIDTH, '| languages', LANGS.join(','), '| as', asWho.length, 'people | screens looked at:', screens);
  ['page error', 'wide', 'sticks out', 'cut', 'overlap', 'raw key', 'raw code', 'english'].forEach(k => {
    const l = list.filter(x => x.k === k); console.log(k.toUpperCase() + ':', l.length);
    l.forEach(x => console.log('  ' + x.lang + ' ' + x.who + ' | ' + x.where + ' | ' + x.m.slice(0, 200) + (x.n > 1 ? '  (×' + x.n + ')' : '')));
  });
  if (!list.length) console.log('PASS every screen fits, shows no English and no code');
  await b.close();
  if (FAIL && list.length) process.exitCode = 1;
});
require('./' + T.replace(/^\.\//, ''));
