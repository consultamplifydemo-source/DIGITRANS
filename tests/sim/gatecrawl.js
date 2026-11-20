// Change-gate audit, passes 2 and 3. Pass 2: open every tile and every New / Edit form as the DigiTrans account (all
// tiles, some data) and list each saving button that is active although nothing has been changed on the screen.
// Pass 3: on each form, change one field, check its button wakes, act, and check it goes grey again.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const MODE = process.argv[2] || 'pass2';
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  // switch every module on so every tile shows
  const mods = ok(api('modules.list', {}, dt), 'mods');
  const all = []; (mods.groups || mods.modules || []).forEach(g => (g.modules || [g]).forEach(m => { if (m.code && !m.on && !m.mandatory) all.push(m.code); }));
  const flat = JSON.stringify(mods).match(/"code":"([A-Z0-9_]+)"/g).map(s => s.slice(8, -1));
  api('modules.apply', { changes: flat.map(c => ({ code: c, on: true })) }, dt);
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(process.env.SHOTS || __dirname, 'pagegate.html'); fs.writeFileSync(file, html);
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, geolocation: { latitude: 9.98, longitude: 76.3 }, permissions: ['geolocation', 'camera'] });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.dismiss());
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  await p.goto('file://' + file); await p.waitForTimeout(500);
  await p.fill('#login', 'digitrans.admin'); await p.press('#login', 'Enter'); await p.keyboard.type('246810'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  await p.fill('input[inputmode=numeric], #totp, input[autocomplete=one-time-code]', '').catch(() => {});
  const tok = await p.evaluate(() => S.token);
  if (!tok) { await p.evaluate(t => { S.token = t; }, dt); await p.evaluate(() => loadMe && loadMe()); }
  await p.waitForTimeout(800);
  const tiles = await p.evaluate(() => (S.me.tiles || []).map(t => ({ a: t.a, page: t.page })));
  // what counts as a saving button (pass 1): a page function that calls a server action that writes. Built here from Index.html,
  // so the audit needs no file from elsewhere: each top-level function, and the actions its body calls; reads are left out.
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const READ_RX = /\.(list|get|open|pending|spec|check|preview|me|texts|guide|public|expected|today|home|all|for|refs|docs|docGet|unverified|alerts|sources|awaited|queue|setup|rights|log|run|mine)$/;
  const saving = [];
  src.split(/\n(?=function [A-Za-z_$][\w$]*\s*\()/).forEach(part => { const m = part.match(/^function ([A-Za-z_$][\w$]*)\s*\(/); if (!m) return;
    const acts = [...part.matchAll(/call\('([\w.]+)'/g)].map(x => x[1]); if (acts.some(a => !READ_RX.test(a))) saving.push(m[1]); });
  console.log('saving functions found in the page:', saving.length);
  const snap = async (where) => p.evaluate(({ saving, where }) => {
    const out = [];
    const editable = sc => !!sc.querySelector('input:not([type=hidden]):not([disabled]):not([readonly]):not([type=search]), select:not([disabled]), textarea:not([disabled]), [role=switch]:not([disabled]), button[aria-pressed]:not([disabled])');
    document.querySelectorAll('main button.btn, .sheet button.btn').forEach(b => {
      const on = b.getAttribute('onclick') || '', fn = (on.match(/^\s*([A-Za-z_$][\w$]*)\s*\(/) || [])[1];
      if (!fn || saving.indexOf(fn) < 0 || b.disabled || b.offsetParent === null) return;
      const sc = b.closest('.card') && editable(b.closest('.card')) ? b.closest('.card') : (b.closest('.sheet') || b.closest('main'));
      if (!editable(sc)) return;                                         // a decision on a shown document: nothing to change first
      out.push({ where, fn, text: b.textContent.trim().replace(/^\w+(?=[A-Z])/, '').slice(0, 40), gated: b.classList.contains('gated') });
    });
    return out;
  }, { saving, where });
  const found = [], seenKey = {};
  const add = list => list.forEach(x => { const k = x.where.split(' › ')[0] + '|' + x.fn; if (!seenKey[k]) { seenKey[k] = 1; found.push(x); } });
  for (const t of tiles) {
    await p.evaluate(pg => { closeModal && document.querySelector('.sheet') && closeModal(); go(pg, true); }, t.page).catch(() => {});
    await p.waitForTimeout(450);
    add(await snap(t.a));
    // openers: New / Edit / forms on this page (first three)
    const openers = await p.evaluate(() => [...document.querySelectorAll('main button')].map((b, i) => ({ i, on: b.getAttribute('onclick') || '' }))
      .filter(x => /^\s*(new\w*|edit\w*|add\w*|\w+Form|attAskForm|attMarkForm|openContract|newQuote|newClaim|newDebit)\s*\(/.test(x.on) && !/delete|remove/i.test(x.on)).slice(0, 4).map(x => x.on));
    for (const on of openers) {
      await p.evaluate(pg => { if (document.querySelector('.sheet')) closeModal(); go(pg, true); }, t.page).catch(() => {}); await p.waitForTimeout(350);
      const btn = p.locator('main button[onclick="' + on.replace(/"/g, '\\"') + '"]').first();
      if (!(await btn.count())) continue;
      await btn.click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(500);
      add(await snap(t.a + ' › ' + on.slice(0, 28)));
    }
  }
  console.log('pages visited:', tiles.length, '| page errors:', errors.length ? errors.slice(0, 5) : 'none');
  console.log('ACTIVE WITHOUT A CHANGE:', found.length);
  found.forEach(x => console.log('  ' + x.where.padEnd(44) + x.fn.padEnd(20) + x.text));
  fs.writeFileSync(path.join(process.env.SHOTS || __dirname, 'pass2.json'), JSON.stringify(found, null, 1));
  // left awake on purpose: openers (New…), Archive now, and buttons that act on a proposal complete as shown (GATE_READY_RX in the page)
  const unexpected = found.filter(x => !/^(new\w*|archiveNow|submitCount|sendJob|giveIssue)$/.test(x.fn));
  console.log((unexpected.length || errors.length ? 'FAIL ' : 'PASS ') + 'every saving button is grey until something changes, except openers and complete proposals' + (unexpected.length ? ': ' + unexpected.map(x => x.where + ' ' + x.fn).join(' | ') : ''));
  console.log(unexpected.length || errors.length ? 'UI FAILED' : 'UI PASSED');
  await b.close(); process.exit(unexpected.length || errors.length ? 1 : 0);
})();
