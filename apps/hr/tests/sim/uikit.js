// Shared pieces of the Drop 19.47+ screen tests: the real page against the simulator, in Playwright.
// const k = await uikit('1947'); await k.signIn(login, pin); ... k.expect(name, cond, extra); await k.done();
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const SLOW = Number(process.env.UI_SLOW) || 0;   // UI_SLOW=<ms>: every answer comes back that late, as on a busy computer
module.exports = async function uikit(tag, viewport) {
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra).slice(0, 600))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '../../src'), 'Index.html'), 'utf8');   // Drop 24.4: DT_SRC, the built page
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t,st){window.__out=(window.__out||0)+1;window.__api(a,p,t,st).then(function(r){try{s&&s(r)}finally{window.__out--}},function(e){try{f&&f(e)}finally{window.__out--}})}};return o}}};`);
  const file = path.join(OUT, 'page' + tag + '.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: viewport || { width: 390, height: 844 }, acceptDownloads: true }); p.on('pageerror', e => errors.push(e.message));
  // Drop 24.5: the stamp is the fourth argument; k.delay (ms, test only) holds every answer back as a slow connection would
  await p.exposeFunction('__api', async (a, pl, t, st) => { const r = JSON.parse(JSON.stringify(st === undefined || st === null ? api(a, pl, t) : api(a, pl, t, st))); const dl = (typeof k.delay === 'function' ? k.delay(a) : k.delay) || SLOW; if (dl) await new Promise(x => setTimeout(x, dl));   /* k.delay: ms, or (action) => ms */ if (k.lose && k.lose(a)) throw new Error('No connection'); return r; });   // k.lose(action): that answer never comes (the failure handler runs)
  const wait = (ms = 600) => p.waitForTimeout(ms);
  // Waits until the page has had every answer it asked for (a fixed wait was too short on a busy computer: the page a sign-in opens
  // then drew over the next screen). A test that holds answers back or loses them (k.delay, k.lose) looks at the screen meanwhile: not there.
  const settle = async () => {
    if (k.delay || k.lose) return;
    for (let quiet = 0, end = Date.now() + 60000; quiet < 3; ) {
      if (Date.now() > end) { console.log('note: the page still waited for an answer after a minute'); return; }
      quiet = await p.evaluate(() => window.__out || 0) ? 0 : quiet + 1; if (quiet < 3) await p.waitForTimeout(50);
    }
  };
  const k = {
    p, wait, settle, expect, delay: 0, lose: null,
    fits: () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    text: () => p.textContent('#app'),
    shot: name => p.screenshot({ path: path.join(OUT, 'a' + tag + '-' + name + '.png'), fullPage: true }),
    go: async (page, ms) => { await p.evaluate(x => go(x), page); await wait(ms || 1500); await settle(); },
    signIn: async (login, pin) => {
      await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
      await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); await settle();
    },
    done: async () => { finish(); await b.close(); const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length; console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : (process.exitCode || 0)); }   // HR app: a server part that failed first (lib's done) keeps its exit code
  };
  return k;
};
