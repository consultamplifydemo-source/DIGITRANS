// Drop 17.8: button audit. Runs an older test for its data, then opens every tile, the first records of each list and every
// active action button on them, with saves in check mode (Tx._dry: everything is checked, nothing is written). A button the
// server refuses is a button that should have been grey: it is listed with the reason. node tests/sim/buttoncrawl.js drop5.js
// Drop 23: CRAWL_AS=login1,login2 crawls as those people (default the DigiTrans account), CRAWL_TILES=a,b only those tiles; a tile's
// tabs (a role=group row of chips) are screens of their own.
const path = require('path'), fs = require('fs');
const T = process.argv.splice(2, 1)[0] || 'drop4.js';
process.on('beforeExit', async () => {
  if (process.__crawl) return; process.__crawl = true;
  const { chromium } = require('playwright');
  const asWho = (process.env.CRAWL_AS || 'digitrans.admin').split(',').filter(Boolean), onlyTiles = (process.env.CRAWL_TILES || '').split(',').filter(Boolean);
  const tokenOf = login => {
    const u = Store.find('mdm.user', x => x.login === login)[0];
    Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
    Store.forget('mdm.user'); Store._memo = {}; return api('auth.signIn', { login, secret: '111222' }).data.token;
  };
  const b = await chromium.launch();
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(__dirname, 'pagecrawl.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept().catch(() => {}));
  let dry = false, calls = [];
  await p.exposeFunction('__api', (a, pl, t) => {
    if (dry) Tx._dry = true;
    try { const r = JSON.parse(JSON.stringify(api(a, pl, t))); if (dry) calls.push({ a, ok: r.ok, code: r.ok ? '' : ((r.errors || [])[0] || {}).code || r.code || '', msg: r.ok ? '' : ((r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ') || r.message || '') }); return r; }
    finally { Tx._dry = false; }
  });
  const found = [], seen = {};
  for (const who of asWho) {
  const tok = tokenOf(who);
  await p.goto('file://' + file); await p.evaluate(t => { sessionStorage.setItem('dt_token', t); }, tok); await p.goto('file://' + file); await p.waitForTimeout(900);
  const tiles = (await p.evaluate(() => (S.me.tiles || []).map(t => ({ a: t.a, page: t.page })).filter(t => t.page))).filter(t => !onlyTiles.length || onlyTiles.indexOf(t.a) >= 0);
  const NAV = /^\s*(open\w*|go\(|back\(|closeModal|window\.print|print\w*|viewDoc|load\w*|export\w*|download\w*|signOut|setLang|toast|S\.\w+\s*=|PAGES\.|new\w*|edit\w*|add\w*|\w+Form\(|help\w*|scanOpen|pdf\w*|wkBtn|render\(|fsExcel|csv\w*|xls\w*|copy\w*|share\w*|wa\w*\(|call\(|this\.)/;
  const screen = async (where, restore) => {
    const acts = await p.evaluate(nav => [...document.querySelectorAll('main button.btn, main button.mini')].filter(b => !b.disabled && b.offsetParent !== null)
      .map(b => ({ on: b.getAttribute('onclick') || '', text: b.textContent.trim().replace(/^[a-z_]+(?=[A-Z])/, '').slice(0, 40) })).filter(x => x.on && !new RegExp(nav).test(x.on)), NAV.source);
    for (const x of acts) {
      const key = who + '|' + where.split(' › ')[0] + '|' + x.on.replace(/'[0-9a-f-]{36}'/g, "'id'");
      if (seen[key]) continue; seen[key] = 1;
      await restore(); calls = []; dry = true;
      const btn = p.locator('main button[onclick="' + x.on.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"]').first();
      if (!(await btn.count()) || await btn.isDisabled()) { dry = false; continue; }
      await btn.click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(350);
      // a pop-up of its own: try its main button once (nothing filled in)
      const sheetBtn = p.locator('.sheet button.btn:not([disabled])').last();
      if (await sheetBtn.count().catch(() => 0)) { await sheetBtn.click({ timeout: 1000 }).catch(() => {}); await p.waitForTimeout(300); }
      dry = false;
      calls.filter(c => !c.ok && c.code !== 'dry_ok').forEach(c => found.push({ who, where, button: x.text, fn: x.on.slice(0, 60), action: c.a, code: c.code, msg: c.msg.slice(0, 160), inSheet: !!(sheetBtn) }));
      await p.evaluate(() => { document.querySelectorAll('.sheet').length && closeModal(); document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); });
    }
  };
  for (const t of tiles) {
    const goTile = async () => { await p.evaluate(pg => { if (document.querySelector('.sheet')) closeModal(); go(pg, true); }, t.page).catch(() => {}); await p.waitForTimeout(450); };
    await goTile();
    const tabs = await p.evaluate(() => [...document.querySelectorAll('main .chips[role=group] button[id]')].map(b => b.id));
    for (const tab of [''].concat(tabs)) {
      const goTab = async () => { await goTile(); if (tab) { await p.locator('#' + tab).first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(450); } };
      const here = t.a + (tab ? ' [' + tab + ']' : '');
      await goTab(); await screen(here, goTab);
      await goTab();
      const openers = await p.evaluate(() => [...document.querySelectorAll('main [onclick]')].map(b => b.getAttribute('onclick')).filter(on => /^\s*(open\w*|qbOpen)\(\s*'[0-9a-f-]{36}'/.test(on)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3));
      for (const on of openers) {
        const goRec = async () => { await goTab(); await p.locator('main [onclick="' + on.replace(/"/g, '\\"') + '"]').first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(550); };
        await goRec(); await screen(here + ' › ' + on.slice(0, 30), goRec);
      }
    }
  }
  }
  console.log('data from', T, '| as', asWho.join(', '), '| page errors', errors.length ? errors.slice(0, 5) : 'none');
  console.log('ACTIVE BUT REFUSED:', found.length);
  found.forEach(x => console.log(['', x.who, x.where, x.button, x.action, x.code, x.msg].join(' | ')));
  fs.writeFileSync(path.join(process.env.CRAWL_OUT || __dirname, 'buttoncrawl-' + T.replace('.js', '') + '.json'), JSON.stringify(found, null, 1));
  await b.close(); process.exit(0);
});
require(path.join(__dirname, T));
