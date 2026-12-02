// Drop 19.80 pass 9: every field on screen. Runs an older test for its data, then opens every tile, its New / Add / Edit forms and
// the first records of each list, and checks each text field: a field that saves to a capitalised column must ask the phone's
// keyboard for a capital; a code, number, e-mail or phone field must not. node tests/sim/capscrawl.js drop4.js
const path = require('path'), fs = require('fs');
const T = process.argv.splice(2, 1)[0] || 'drop4.js';
process.on('beforeExit', async () => {
  if (process.__crawl) return; process.__crawl = true;
  const { chromium } = require('playwright');
  const u = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
  Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
  Store._memo = {}; const tok = api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }).data.token;
  const b = await chromium.launch();
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(__dirname, 'pagecapscrawl.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } }); const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.dismiss().catch(() => {}));
  let dry = false;
  await p.exposeFunction('__api', (a, pl, t) => { if (dry) Tx._dry = true; try { return JSON.parse(JSON.stringify(api(a, pl, t))); } finally { Tx._dry = false; } });
  await p.goto('file://' + file); await p.evaluate(t => { sessionStorage.setItem('dt_token', t); }, tok); await p.goto('file://' + file); await p.waitForTimeout(900);
  const tiles = await p.evaluate(() => (S.me.tiles || []).map(t => ({ a: t.a, page: t.page })).filter(t => t.page));
  const keep = []; Object.keys(CAPS_KEEP_).filter(k => k !== 'system').forEach(k => CAPS_KEEP_[k].forEach(n => keep.push(n)));
  const fields = {}, bad = [];
  const look = async where => {
    const xs = await p.evaluate(() => [...document.querySelectorAll('input, textarea')].filter(x => x.offsetParent !== null && (x.tagName === 'TEXTAREA' || ['', 'text', 'search'].indexOf((x.getAttribute('type') || '').toLowerCase()) >= 0))
      .map(x => { capsField({ target: x }); return { f: x.getAttribute('data-f') || '', id: x.id || '', cap: x.getAttribute('autocapitalize') || '' }; }));
    xs.forEach(x => {
      const n = x.f || ''; if (!n) return;
      const k = n + '|' + x.id.replace(/\d+$/, '#'); if (fields[k]) return; fields[k] = { where, ...x };
      if (CAPS_NAMES_.indexOf(n) >= 0 && x.cap !== 'sentences' && x.cap !== 'words') bad.push({ why: 'saves to a capitalised column but the keyboard is not asked', where, ...x });
      if (keep.indexOf(n) >= 0 && x.cap === 'sentences') bad.push({ why: 'a code, number or contact field asks for a capital', where, ...x });
    });
  };
  const OPEN = /^\s*(new\w*|add\w*|edit\w*|\w+Form\(|open\w*New|quick\w*)/i;
  for (const t of tiles) {
    const goTile = async () => { await p.evaluate(pg => { if (document.querySelector('.sheet')) closeModal(); go(pg, true); }, t.page).catch(() => {}); await p.waitForTimeout(450); };
    await goTile(); await look(t.a);
    const forms = await p.evaluate(re => [...document.querySelectorAll('main [onclick]')].map(b => b.getAttribute('onclick')).filter(on => new RegExp(re, 'i').test(on)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 6), OPEN.source);
    for (const on of forms) { await goTile(); dry = true; await p.locator('main [onclick="' + on.replace(/"/g, '\\"') + '"]').first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(500); dry = false; await look(t.a + ' › ' + on.slice(0, 30)); }
    await goTile();
    const openers = await p.evaluate(() => [...document.querySelectorAll('main [onclick]')].map(b => b.getAttribute('onclick')).filter(on => /^\s*open\w*\(\s*'[0-9a-f-]{36}'/.test(on)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 2));
    for (const on of openers) { await goTile(); await p.locator('main [onclick="' + on.replace(/"/g, '\\"') + '"]').first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(550); await look(t.a + ' › ' + on.slice(0, 30)); }
  }
  console.log('data from', T, '| tiles', tiles.length, '| text fields', Object.keys(fields).length, '| page errors', errors.length ? errors.slice(0, 5) : 'none');
  console.log('PROBLEMS:', bad.length); bad.forEach(x => console.log(['', x.why, x.where, x.f, x.id, x.cap].join(' | ')));
  fs.writeFileSync(path.join(process.env.CRAWL_OUT || __dirname, 'capscrawl-' + T.replace('.js', '') + '.json'), JSON.stringify({ fields, bad }, null, 1));
  if (bad.length || errors.length) console.log('FAIL capscrawl: ' + bad.length + ' field(s), ' + errors.length + ' page error(s)'); else console.log('ALL PASSED');
  await b.close(); process.exit(bad.length || errors.length ? 1 : 0);
});
require('./' + T);
