// Drop 19.93: how many server round trips each screen waits for when it opens. Runs an older test for its data, then opens every
// tile with each server call taking LAT ms; a call started only after another one came back is a second round. Lists the screens
// that open in more than one round (each round is a full trip to Google on the live app). node tests/sim/opencrawl.js drop5.js [--fail]
// Pass 3 (Purchase & Stores app): also as one active person of every role (OPEN_AS=login1,login2 for chosen people), every tab of a
// tile and the first two records of each list; a screen fails when the page throws, the console shows an error, or it shows a red
// message (a call answered with an error that reached the person). A refusal the screen took quietly is listed apart (QUIET). Each tile is also reopened after a browser
// refresh, which must bring back the same screen (Drop 24 (6)). Rounds are measured for the DigiTrans account only.
const path = require('path'), fs = require('fs');
const T = process.argv.splice(2, 1)[0] || 'drop4.js', FAIL = process.argv.includes('--fail'), LAT = 250;
process.on('beforeExit', async () => {
  if (process.__crawl) return; process.__crawl = true;
  const { chromium } = require('playwright');
  const tokenOf = login => {
    const u = Store.find('mdm.user', x => x.login === login)[0]; if (!u) return null;
    Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
    Store.forget('mdm.user'); Store._memo = {}; const r = api('auth.signIn', { login, secret: '111222' }); return r.ok ? r.data.token : null;
  };
  let asWho = (process.env.OPEN_AS || '').split(',').filter(Boolean);
  if (!asWho.length) {
    const roles = {}; Store.all('mdm.role').forEach(r => { roles[r.id] = r.code; });
    const users = {}; Store.all('mdm.user').forEach(u => { if (u.status === 'active' && !u.deleted_at) users[u.id] = u; });
    const byRole = {};
    Store.all('mdm.user_role').filter(r => dtRoleCurrent_(r)).forEach(r => { const u = users[r.user_id], c = roles[r.role_id]; if (u && c && !byRole[c] && u.login !== 'digitrans.admin') byRole[c] = u.login; });
    asWho = ['digitrans.admin'].concat(Object.keys(byRole).sort().map(c => byRole[c]).filter((x, i, a) => a.indexOf(x) === i));
  }
  const b = await chromium.launch();
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.__log = []; window.__lat = ${LAT}; window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){var e={a:a,s:performance.now()};window.__log.push(e);window.__api(a,p,t).then(function(r){if(!r.ok&&!r.session)e.err=(r.errors||[]).map(function(x){return (x.field?x.field+': ':'')+x.message}).join(' | ')||r.message||'refused';setTimeout(function(){e.e=performance.now();s&&s(r)},window.__lat)},function(x){e.err='threw: '+(x&&x.message);f&&f(x)})}};return o}}};`);
  const file = path.join(__dirname, 'pageopencrawl.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  let errors = []; p.on('pageerror', e => errors.push('page: ' + e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).map(s => s.trim().replace(/\(file:.*?:(\d+):\d+\)/, '(line $1)')).join(' < '))); p.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_FILE_NOT_FOUND|net::/.test(m.text())) errors.push('console: ' + m.text()); });
  p.on('dialog', d => d.dismiss().catch(() => {}));
  await p.exposeFunction('__api', (a, pl, t) => { try { return JSON.parse(JSON.stringify(api(a, pl, t))); } catch (e) { return { ok: false, message: 'server threw: ' + e.message }; } });
  const rounds = async () => p.evaluate(() => {   // longest chain of calls each started after the previous one came back
    const L = window.__log; let best = 0; const depth = L.map(() => 1);
    L.forEach((x, i) => { L.forEach((y, j) => { if (j < i && y.e != null && y.e <= x.s + 1) depth[i] = Math.max(depth[i], depth[j] + 1); }); best = Math.max(best, depth[i]); });
    return { n: L.length, rounds: best, calls: L.map(x => x.a), errs: L.filter(x => x.err).map(x => x.a + ': ' + x.err) };
  });
  const slow = [], bad = [], quiet = [], seen = {}; let screens = 0;
  const note = (who, where, list, to) => list.forEach(m => { const k = where.split(' › ')[0] + '|' + m; if (!seen[k]) { seen[k] = 1; (to || bad).push({ who, where, m }); } });
  const reds = async () => p.evaluate(() => { const t = [...document.querySelectorAll('#toasts .toast.bad')].map(x => 'red message: ' + x.innerText.replace(/\s+/g, ' ').replace(/close$/, '').trim()); document.querySelectorAll('#toasts .toast').forEach(x => x.remove()); return t; });
  const look = async (who, where) => { const r = await rounds(); note(who, where, errors.concat(await reds())); note(who, where, r.errs, quiet); return r; };
  for (const who of asWho) {
    const tok = tokenOf(who); if (!tok) continue;
    const first = who === 'digitrans.admin';
    await p.goto('file://' + file); await p.evaluate(([t, lat]) => { sessionStorage.clear(); sessionStorage.setItem('dt_token', t); window.__lat = lat; }, [tok, first ? LAT : 15]);
    await p.goto('file://' + file); await p.evaluate(lat => { window.__lat = lat; }, first ? LAT : 15); await p.waitForTimeout(first ? LAT * 6 : 500);
    const lat = first ? LAT : 15, wait = n => p.waitForTimeout(Math.max(lat * n, 300));
    if (first) { const start = await rounds(); console.log('sign-in to Home:', start.rounds, 'round(s)', start.calls.join(' ')); }
    errors = []; await look(who, 'home');
    const tiles = await p.evaluate(() => ((window.S && S.me && S.me.tiles) || []).map(t => ({ a: t.a, page: t.page })).filter(t => t.page));
    for (const t of tiles) {
      const goTile = async () => { await p.evaluate(() => { if (document.querySelector('.sheet')) closeModal(); window.__log = []; go('home', true); }); await wait(3); await p.evaluate(() => { window.__log = []; }); await p.evaluate(pg => { try { go(pg, true); } catch (e) {} }, t.page); await wait(8); };
      errors = []; await goTile(); screens++;
      const r = await look(who, t.a); if (first && r.rounds > 1) slow.push({ tile: t.a, rounds: r.rounds, calls: r.calls.join(' ') });
      // a browser refresh opens the same screen again
      errors = []; await p.reload(); await p.evaluate(l => { window.__lat = l; }, lat); await wait(10);
      const back = await p.evaluate(() => S.page); if (back !== t.page) note(who, t.a, ['refresh opened ' + back + ', not ' + t.page]);
      await look(who, t.a + ' (refresh)');
      const tabs = await p.evaluate(() => [...document.querySelectorAll('main .chips[role=group] button[id]')].map(x => x.id));
      for (const tab of [''].concat(tabs)) {
        const here = t.a + (tab ? ' [' + tab + ']' : '');
        const goTab = async () => { await goTile(); if (tab) { await p.evaluate(() => { window.__log = []; }); await p.locator('#' + tab).first().click({ timeout: 1500 }).catch(() => {}); await wait(6); } };
        if (tab) { errors = []; await goTab(); screens++; await look(who, here); }
        const openers = await p.evaluate(() => [...document.querySelectorAll('main [onclick]')].map(x => x.getAttribute('onclick')).filter(on => /^\s*(open\w*|qbOpen|\w+Open\d?)\(\s*'[0-9a-f-]{36}'/.test(on)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 2));
        for (const on of openers) {
          errors = []; await goTab(); await p.evaluate(() => { window.__log = []; });
          await p.locator('main [onclick="' + on.replace(/"/g, '\\"') + '"]').first().click({ timeout: 1500 }).catch(() => {}); await wait(8); screens++;
          await look(who, here + ' › ' + on.slice(0, 30));
        }
      }
    }
  }
  console.log('data from', T, '| as', asWho.join(', '), '| screens opened:', screens);
  console.log('tiles opened by the DigiTrans account in more than one round:', slow.length);
  slow.forEach(s => console.log('  ' + s.tile.padEnd(18), s.rounds, 'rounds:', s.calls));
  console.log('SCREENS WITH AN ERROR:', bad.length);
  bad.forEach(x => console.log('FAIL', x.who, '|', x.where, '|', x.m.slice(0, 220)));
  console.log('refused but taken quietly (no message):', quiet.length);
  quiet.forEach(x => console.log('QUIET', x.who, '|', x.where, '|', x.m.slice(0, 200)));
  if (!bad.length) console.log('PASS every screen opened without an error (' + asWho.length + ' people)');
  await b.close();
  if (bad.length || (FAIL && slow.length)) process.exitCode = 1;
});
require('./' + T.replace(/^\.\//, ''));
