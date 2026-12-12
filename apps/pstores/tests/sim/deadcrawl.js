// Pass 2: buttons that do nothing. Runs an older test for its data, then opens every tile (and its tabs, and the first records
// of each list) as the DigiTrans account and lists visible, live buttons with no onclick that are not in a form: tapping such a
// button does nothing. Also every pop-up opened from those screens must have a way to close. node tests/sim/deadcrawl.js drop51.js
const path = require('path'), fs = require('fs');
const T = process.argv.splice(2, 1)[0] || 'drop51.js';
process.on('beforeExit', async () => {
  if (process.__crawl) return; process.__crawl = true;
  const { chromium } = require('playwright');
  const u = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
  Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
  Store.forget('mdm.user'); Store._memo = {}; const tok = api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }).data.token;
  const b = await chromium.launch();
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(__dirname, 'pagedead-' + T.replace('.js', '') + '.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.dismiss().catch(() => {}));
  await p.exposeFunction('__api', (a, pl, t) => { Tx._dry = /\.(list|get|home|lookups|pending|open|dashboard|info)$/.test(a) ? false : true; try { return JSON.parse(JSON.stringify(api(a, pl, t))); } finally { Tx._dry = false; } });
  await p.goto('file://' + file); await p.evaluate(t => { sessionStorage.clear(); sessionStorage.setItem('dt_token', t); }, tok); await p.goto('file://' + file); await p.waitForTimeout(900);
  const dead = {}, stuck = {};
  const look = async where => {
    const r = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => !b.disabled && b.offsetParent !== null && !b.getAttribute('onclick') && !b.closest('form') && b.type !== 'submit' && !b.closest('[onclick]'))
      .map(b => (b.id ? '#' + b.id + ' ' : '') + (b.className ? '.' + b.className + ' ' : '') + b.textContent.trim().slice(0, 40)));
    r.forEach(x => { (dead[x] = dead[x] || []).length < 3 && dead[x].push(where); });
    const sheet = await p.evaluate(() => { const s = document.querySelector('.sheet'); return s ? !!s.querySelector('[onclick*="closeModal"]') : null; });
    if (sheet === false) stuck[where] = 1;
  };
  const tiles = await p.evaluate(() => (S.me.tiles || []).map(t => ({ a: t.a, page: t.page })).filter(t => t.page));
  let screens = 0;
  for (const t of tiles) {
    const goTile = async () => { await p.evaluate(pg => { if (document.querySelector('.sheet')) closeModal(); go(pg, true); }, t.page).catch(() => {}); await p.waitForTimeout(400); };
    await goTile();
    const tabs = await p.evaluate(() => [...document.querySelectorAll('main .chips[role=group] button[id]')].map(b => b.id));
    for (const tab of [''].concat(tabs)) {
      const goTab = async () => { await goTile(); if (tab) { await p.locator('#' + tab).first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(400); } };
      const here = t.a + (tab ? ' [' + tab + ']' : '');
      await goTab(); await look(here); screens++;
      // every opener and New/Add button: open it and look again (pop-ups too)
      const openers = await p.evaluate(() => [...document.querySelectorAll('main [onclick]')].map(b => b.getAttribute('onclick')).filter(on => /^\s*(open\w*|qbOpen|new\w*|add\w*)\(/.test(on)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 6));
      for (const on of openers) {
        await goTab(); await p.locator('main [onclick="' + on.replace(/"/g, '\\"') + '"]').first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(500);
        await look(here + ' › ' + on.slice(0, 40)); screens++;
      }
    }
  }
  console.log('data from', T, '| tiles', tiles.length, '| screens', screens, '| page errors', errors.length ? errors.slice(0, 5) : 'none');
  const d = Object.keys(dead);
  d.forEach(x => console.log('FAIL button with nothing to do |', x, '|', dead[x].join('; ')));
  Object.keys(stuck).forEach(x => console.log('FAIL pop-up with no way to close |', x));
  errors.forEach(e => console.log('FAIL page error |', e));
  console.log((d.length || Object.keys(stuck).length || errors.length ? 'FAIL' : 'PASS') + ' dead buttons ' + d.length + ', pop-ups that cannot be closed ' + Object.keys(stuck).length);
  try { fs.unlinkSync(file); } catch (e) {}
  await b.close(); process.exit(d.length || Object.keys(stuck).length || errors.length ? 1 : 0);
});
require(path.join(__dirname, T));
