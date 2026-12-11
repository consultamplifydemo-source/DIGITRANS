// Drop 19.93: how many server round trips each screen waits for when it opens. Runs an older test for its data, then opens every
// tile with each server call taking LAT ms; a call started only after another one came back is a second round. Lists the screens
// that open in more than one round (each round is a full trip to Google on the live app). node tests/sim/opencrawl.js drop5.js [--fail]
const path = require('path'), fs = require('fs');
const T = process.argv.splice(2, 1)[0] || 'drop4.js', FAIL = process.argv.includes('--fail'), LAT = 250;
if (FAIL) process.argv.splice(process.argv.indexOf('--fail'), 1);   // Finance app: run.js reads the rest of argv as source files
process.on('beforeExit', async () => {
  if (process.__crawl) return; process.__crawl = true;
  const { chromium } = require('playwright');
  const u = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
  Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
  Store._memo = {}; const tok = api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }).data.token;
  const b = await chromium.launch();
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.__log = []; window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){var e={a:a,s:performance.now()};window.__log.push(e);window.__api(a,p,t).then(function(r){setTimeout(function(){e.e=performance.now();s&&s(r)},${LAT})},function(x){f&&f(x)})}};return o}}};`);
  const file = path.join(__dirname, 'pageopencrawl.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept().catch(() => {}));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  await p.goto('file://' + file); await p.evaluate(t => { sessionStorage.setItem('dt_token', t); }, tok); await p.goto('file://' + file); await p.waitForTimeout(LAT * 6);
  const rounds = async () => p.evaluate(() => {   // longest chain of calls each started after the previous one came back
    const L = window.__log; let best = 0; const depth = L.map(() => 1);
    L.forEach((x, i) => { L.forEach((y, j) => { if (j < i && y.e != null && y.e <= x.s + 1) depth[i] = Math.max(depth[i], depth[j] + 1); }); best = Math.max(best, depth[i]); });
    return { n: L.length, rounds: best, calls: L.map(x => x.a) };
  });
  const start = await rounds(); console.log('sign-in to Home:', start.rounds, 'round(s)', start.calls.join(' '));
  const tiles = await p.evaluate(() => (S.me.tiles || []).map(t => ({ a: t.a, page: t.page })).filter(t => t.page));
  const slow = [];
  for (const t of tiles) {
    await p.evaluate(() => { window.__log = []; go('home', true); }); await p.waitForTimeout(LAT * 3);
    await p.evaluate(() => { window.__log = []; }); await p.evaluate(pg => { try { go(pg); } catch (e) {} }, t.page); await p.waitForTimeout(LAT * 8);
    const r = await rounds(); if (r.rounds > 1) slow.push({ tile: t.a, rounds: r.rounds, calls: r.calls.join(' ') });
  }
  console.log('tiles opened:', tiles.length, '· more than one round:', slow.length);
  slow.forEach(s => console.log('  ' + s.tile.padEnd(18), s.rounds, 'rounds:', s.calls));
  console.log('page errors:', errors.length ? errors.slice(0, 5) : 'none');
  await b.close();
  if (FAIL && slow.length) process.exitCode = 1;
  if (errors.length) process.exitCode = 1;   // Sales app: a page error always fails the run
});
require('./' + T.replace(/^\.\//, ''));
