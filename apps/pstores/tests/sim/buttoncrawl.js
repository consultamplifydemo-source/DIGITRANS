// Drop 17.8: button audit. Runs an older test for its data, then opens every tile, the first records of each list and every
// active action button on them, with saves in check mode (Tx._dry: everything is checked, nothing is written). A button the
// server refuses is a button that should have been grey: it is listed with the reason. node tests/sim/buttoncrawl.js drop5.js
// Drop 23: CRAWL_AS=login1,login2 crawls as those people, CRAWL_TILES=a,b only those tiles; a tile's tabs (a role=group row of
// chips) are screens of their own.
// Drop 24: several data sets in one run (node tests/sim/buttoncrawl.js drop5.js drop51.js …; each in a process of its own,
// CRAWL_JOBS at a time, default 3). Without CRAWL_AS it crawls as the DigiTrans account and one active person of every role the
// data set has. A refusal is a FAIL unless ALLOW_ below says why it stays (a refusal that depends on what is typed, …).
// --md writes work/drop24/crawl.md.
const path = require('path'), fs = require('fs');

// Refusals that stay, and why. Matched on the action, the error code and the button's onclick (fn).
const ALLOW_ = [
  { action: 'counts.start', msg: /is still open for the same goods here/, why: 'Depends on what is picked: the start card opens on the first place, and the server refuses only when an open count covers the same goods in the place picked; its message names that count. Picking another place or other goods starts it.' },
  { action: 'quick.account', code: 'posting', msg: /Nothing to post/, why: 'Test data only: drop23.js writes a bare quick purchase (QP/T/3: no lines, no amount) straight into the tab to test another path. No screen can make one; a real bill always has lines.' }
];
const allowed = x => ALLOW_.find(a => (!a.action || a.action === x.action) && (!a.code || a.code === x.code) && (!a.fn || a.fn.test(x.fn)) && (!a.msg || a.msg.test(x.msg)) && (!a.who || a.who.test(x.who)));

if (!process.env.CRAWL_CHILD) {
  // Parent: one process per data set, then the list.
  const args = process.argv.slice(2), md = args.indexOf('--md') >= 0;
  const sets = args.filter(a => a !== '--md').join(',').split(',').filter(Boolean);
  if (!sets.length) sets.push('drop4.js');
  const { spawn } = require('child_process'), out = fs.mkdtempSync(path.join(require('os').tmpdir(), 'crawl-'));
  const jobs = +process.env.CRAWL_JOBS || 3, queue = sets.slice(), done = {}, started = Date.now();
  const runOne = set => new Promise(res => {
    const c = spawn(process.execPath, [__filename, set], { env: Object.assign({}, process.env, { CRAWL_CHILD: '1', CRAWL_OUT: out }), stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; c.stdout.on('data', d => { log += d; }); c.stderr.on('data', d => { log += d; });
    c.on('close', code => { done[set] = { code, log }; res(); });
  });
  const worker = async () => { while (queue.length) await runOne(queue.shift()); };
  Promise.all(Array.from({ length: Math.min(jobs, sets.length) }, worker)).then(() => {
    let all = [], bad = [];
    for (const set of sets) {
      const f = path.join(out, 'buttoncrawl-' + set.replace('.js', '') + '.json');
      if (!fs.existsSync(f)) { console.log('FAIL crawl of', set, 'did not finish (exit ' + done[set].code + ')\n' + done[set].log.split('\n').slice(-25).join('\n')); bad.push(set); continue; }
      const r = JSON.parse(fs.readFileSync(f, 'utf8'));
      console.log((done[set].log.split('\n').find(l => /^data from/.test(l)) || set));
      r.found.forEach(x => { x.set = set; x.why = (allowed(x) || {}).why || ''; });
      all = all.concat(r.found);
    }
    // one line per button and reason (the same refusal for several people or data sets is one finding)
    const g = {};
    all.forEach(x => { const k = [x.where.split(' › ')[0].split(' [')[0], x.button, x.action, x.code, x.msg].join('|'); (g[k] = g[k] || Object.assign({ whos: [], sets: [] }, x)); if (g[k].whos.indexOf(x.who) < 0) g[k].whos.push(x.who); if (g[k].sets.indexOf(x.set) < 0) g[k].sets.push(x.set); });
    const rows = Object.values(g), stray = rows.filter(x => !x.why);
    rows.filter(x => x.why).forEach(x => console.log('STAYS |', x.where, '|', x.button, '|', x.action, '|', x.code, '|', x.why));
    stray.forEach(x => console.log('FAIL refused |', x.where, '|', x.button, '|', x.fn, '|', x.action, '|', x.code, '|', x.msg, '|', x.whos.join(','), '|', x.sets.join(',')));
    console.log((stray.length || bad.length ? 'FAIL' : 'PASS') + ' buttons refused by the server: ' + stray.length + ' unexplained, ' + (rows.length - stray.length) + ' explained (' + sets.join(', ') + ', ' + Math.round((Date.now() - started) / 60000) + ' min)');
    if (md) {
      const esc = s => String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
      const lines = ['# Drop 24: buttons the server refuses (button crawl)', '',
        'Made by `node tests/sim/buttoncrawl.js ' + sets.join(' ') + ' --md` on ' + new Date().toISOString().slice(0, 10) + '.',
        'Each data set was crawled as the DigiTrans account and one person of every role it has; every live button on every tile, tab and the first records of each list was tapped with saves in check mode.', '',
        '## Refused and not explained', '', stray.length ? '| Screen | Button | Action | Code | Reason | Who | Data |' : 'None.', stray.length ? '| --- | --- | --- | --- | --- | --- | --- |' : ''];
      stray.forEach(x => lines.push('| ' + [x.where, x.button, x.action, x.code, x.msg, x.whos.join(', '), x.sets.join(', ')].map(esc).join(' | ') + ' |'));
      lines.push('', '## Refusals that stay, and why', '', '| Screen | Button | Action | Code | Server says | Who | Why it stays |', '| --- | --- | --- | --- | --- | --- | --- |');
      rows.filter(x => x.why).forEach(x => lines.push('| ' + [x.where, x.button, x.action, x.code, x.msg, x.whos.join(', '), x.why].map(esc).join(' | ') + ' |'));
      fs.writeFileSync(path.join(__dirname, '../../work/drop24/crawl.md'), lines.join('\n') + '\n');
    }
    process.exit(stray.length || bad.length ? 1 : 0);
  });
  return;
}

const T = process.argv.splice(2, 1)[0] || 'drop4.js';
process.on('beforeExit', async () => {
  if (process.__crawl) return; process.__crawl = true;
  const { chromium } = require('playwright');
  const onlyTiles = (process.env.CRAWL_TILES || '').split(',').filter(Boolean);
  let asWho = (process.env.CRAWL_AS || '').split(',').filter(Boolean);
  if (!asWho.length) {
    // the DigiTrans account and one active person of every role in the data set
    const roles = {}; Store.all('mdm.role').forEach(r => { roles[r.id] = r.code; });
    const users = {}; Store.all('mdm.user').forEach(u => { if (u.status === 'active' && !u.deleted_at) users[u.id] = u; });
    const byRole = {};
    Store.all('mdm.user_role').filter(r => dtRoleCurrent_(r)).forEach(r => { const u = users[r.user_id], c = roles[r.role_id]; if (u && c && !byRole[c] && u.login !== 'digitrans.admin') byRole[c] = u.login; });
    asWho = ['digitrans.admin'].concat(Object.keys(byRole).sort().map(c => byRole[c]).filter((x, i, a) => a.indexOf(x) === i));
  }
  const tokenOf = login => {
    const u = Store.find('mdm.user', x => x.login === login)[0];
    Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
    Store.forget('mdm.user'); Store._memo = {}; const r = api('auth.signIn', { login, secret: '111222' }); return r.ok ? r.data.token : null;
  };
  const b = await chromium.launch();
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(__dirname, 'pagecrawl-' + T.replace('.js', '') + '.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept().catch(() => {}));
  let dry = false, calls = [];
  await p.exposeFunction('__api', (a, pl, t) => {
    if (dry) Tx._dry = true;
    try { const r = JSON.parse(JSON.stringify(api(a, pl, t))); if (dry) calls.push({ a, ok: r.ok, code: r.ok ? '' : ((r.errors || [])[0] || {}).code || r.code || '', msg: r.ok ? '' : ((r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ') || r.message || '') }); return r; }
    finally { Tx._dry = false; }
  });
  const found = [], seen = {};
  for (const who of asWho) {
  const tok = tokenOf(who); if (!tok) continue;
  await p.goto('file://' + file); await p.evaluate(t => { sessionStorage.clear(); sessionStorage.setItem('dt_token', t); }, tok); await p.goto('file://' + file); await p.waitForTimeout(900);
  const tiles = (await p.evaluate(() => ((window.S && S.me && S.me.tiles) || []).map(t => ({ a: t.a, page: t.page })).filter(t => t.page))).filter(t => !onlyTiles.length || onlyTiles.indexOf(t.a) >= 0);
  const NAV = /^\s*(open\w*|go\(|back\(|closeModal|window\.print|print\w*|viewDoc|load\w*|export\w*|download\w*|signOut|setLang|toast|S\.\w+\s*=|PAGES\.|new\w*|edit\w*|add\w*|\w+Form\(|help\w*|scanOpen|pdf\w*|wkBtn|histOpen|render\(|fsExcel|csv\w*|xls\w*|copy\w*|share\w*|wa\w*\(|call\(|this\.)/;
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
      const inSheet = !!(await sheetBtn.count().catch(() => 0));
      if (inSheet) { await sheetBtn.click({ timeout: 1000 }).catch(() => {}); await p.waitForTimeout(300); }
      dry = false;
      calls.filter(c => !c.ok && c.code !== 'dry_ok').forEach(c => found.push({ who, where, button: x.text, fn: x.on.slice(0, 80), action: c.a, code: c.code, msg: c.msg.slice(0, 160), inSheet }));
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
  fs.writeFileSync(path.join(process.env.CRAWL_OUT || __dirname, 'buttoncrawl-' + T.replace('.js', '') + '.json'), JSON.stringify({ as: asWho, errors, found }, null, 1));
  try { fs.unlinkSync(file); } catch (e) {}
  await b.close(); process.exit(0);
});
require(path.join(__dirname, T));
