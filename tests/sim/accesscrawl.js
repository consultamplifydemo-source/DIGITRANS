// Pending-change screens, every switch (pass 2 for "Update stays on after the change is committed"):
// Access (Users › a person's access) for several kinds of user — every module switch and one feature chip per module,
// each changed, Updated, and changed back; Modules (DigiTrans) — every switch that can move, off and on again.
// After each Update: the bar must be gone, with no error, and the change must show as made.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mkUser = (name, login, roles, pin) => { const t = ok(api('users.save', { name, login, roles }, dt), name).tempPin; signInAs(login, t, pin); };
  mkUser('Client Super', 'super@demo.in', ['CLIENT_SUPER'], '583920');
  mkUser('Asha Sales', 'asha@demo.in', ['SALES_EXEC'], '583923');
  mkUser('Hema HR', 'hema@demo.in', ['HR_MGR'], '583922');
  mkUser('Sam Store', 'sam@demo.in', ['STOREKEEPER'], '583924');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(process.env.SHOTS || __dirname, 'pageaccess.html'); fs.writeFileSync(file, html);
  const c = await b.newContext({ viewport: { width: 1366, height: 900 } }); const p = await c.newPage(); p.setDefaultTimeout(4000);
  p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 350) => p.waitForTimeout(ms);
  // remember every error message the page shows
  await p.addInitScript(() => { window.__errs = []; });
  const signIn = async (login, pin) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(500);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(700); };
  const watchErrors = () => p.evaluate(() => { if (window.__w) return; window.__w = 1; const o = window.showErrors; window.showErrors = function (e) { (e || []).forEach(x => window.__errs.push(x.message)); return o.apply(this, arguments); }; const t = window.toast; window.toast = function (m, i) { if (i === 'error') window.__errs.push(m); return t.apply(this, arguments); }; });
  const takeErrs = () => p.evaluate(() => { const e = window.__errs.slice(); window.__errs.length = 0; return e; });
  const bar = sel => p.evaluate(s => { const x = document.querySelector(s); return !x || x.offsetParent === null ? 'gone' : x.disabled ? 'grey' : 'on'; }, sel);
  let n = 0, bad = [];

  // ---------- Access, for each kind of user
  await signIn('super@demo.in', '583920'); await watchErrors();
  for (const who of ['Asha Sales', 'Hema HR', 'Sam Store']) {
    const uid = Store.find('mdm.user', u => u.display_name === who)[0].id;
    await p.evaluate(id => openAccess(id), uid); await wait(700);
    const mods = await p.$$eval('main .card[data-mod]', cs => cs.map(c => ({ code: c.dataset.mod, on: c.querySelector('.switch').classList.contains('on'), dis: c.querySelector('.switch').disabled, has: c.textContent })));
    for (const m of mods) {
      if (m.dis) {
        const okEmpty = await p.evaluate(code => { const mm = S.acc.modules.find(x => x.code === code); return mm.empty && !mm.features.some(f => f.role || f.state === 'allow'); }, m.code);
        if (!okEmpty) bad.push(who + ' ' + m.code + ': switch off but the person has features'); continue;
      }
      for (const round of [1, 2]) {
        await p.click(`main .card[data-mod="${m.code}"] .switch`); await wait(200);
        if ((await bar('#accApply')) !== 'on') { bad.push(who + ' ' + m.code + ' round ' + round + ': no Update after switching'); await p.evaluate(() => { S.accPend = { ch: {}, hide: {}, show: {} }; PAGES.access(); }); break; }
        await p.fill('#acc_why', 'Access check'); await p.click('#accApply'); await wait(450); n++;
        const errs = await takeErrs(), after = await bar('#accApply');
        const now = await p.$eval(`main .card[data-mod="${m.code}"] .switch`, x => x.classList.contains('on'));
        const want = round === 1 ? !m.on : m.on;
        if (after !== 'gone' || errs.length || now !== want) { bad.push(who + ' ' + m.code + ' round ' + round + ': Update ' + after + (errs.length ? ', error: ' + errs.join('; ') : '') + (now !== want ? ', switch did not move' : '')); if (after !== 'gone') { await p.evaluate(() => { S.accPend = { ch: {}, hide: {}, show: {} }; PAGES.access(); }); } break; }
      }
      // one feature chip: Deny (or Allow), Update, back to From role, Update
      const chip = await p.evaluate(code => { const mm = S.acc.modules.find(x => x.code === code); const f = mm.features.find(x => x.state === 'role'); return f ? { code: f.code, to: f.role ? 'deny' : (f.mayGrant ? 'allow' : '') } : null; }, m.code);
      if (chip && chip.to) {
        for (const st of [chip.to, 'role']) {
          // click the chip itself, as a person would (open the module's features first)
          await p.evaluate(code => { const d = document.querySelector('main .card[data-mod="' + code + '"] details'); if (d) d.open = true; }, m.code);
          const label = { role: 'From role', allow: 'Allow', deny: 'Deny' }[st];
          await p.click(`main .item[data-feat="${chip.code}"] .chips button:text-is("${label}")`); await wait(200);
          if ((await bar('#accApply')) !== 'on') { bad.push(who + ' ' + chip.code + ' → ' + st + ': no Update'); await p.evaluate(() => { S.accPend = { ch: {}, hide: {}, show: {} }; PAGES.access(); }); break; }
          await p.fill('#acc_why', 'Feature check'); await p.click('#accApply'); await wait(450); n++;
          const errs = await takeErrs(), after = await bar('#accApply');
          const now = await p.evaluate(c => { let s = ''; S.acc.modules.forEach(mm => mm.features.forEach(f => { if (f.code === c) s = f.state; })); return s; }, chip.code);
          if (after !== 'gone' || errs.length || now !== st) { bad.push(who + ' ' + chip.code + ' → ' + st + ': Update ' + after + (errs.length ? ', error: ' + errs.join('; ') : '') + (now !== st ? ', now ' + now : '')); if (after !== 'gone') await p.evaluate(() => { S.accPend = { ch: {}, hide: {}, show: {} }; PAGES.access(); }); break; }
        }
      }
    }
  }
  expect('Access: every module switch and a feature of each, for 3 kinds of user — Update gone after each, no errors, the change shown (' + n + ' updates)' + (bad.length ? ': ' + bad.join(' | ') : ''), !bad.length && n > 50);

  // ---------- Modules (DigiTrans): every switch that can move, off and on
  bad = []; n = 0;
  await signIn('digitrans.admin', '730519'); await watchErrors();
  if (!(await p.evaluate(() => !!S.token))) { await p.evaluate(t => { S.token = t; }, dt); await p.evaluate(() => loadMe()); await wait(700); }
  await p.evaluate(() => go('modules', true)); await wait(800);
  const codes = await p.$$eval('main .item[data-mod] .switch:not([disabled])', xs => xs.map(x => x.closest('.item').dataset.mod));
  for (const code of codes) {
    const was = await p.$eval(`main .item[data-mod="${code}"] .switch`, x => x.classList.contains('on'));
    for (const round of [1, 2]) {
      await p.click(`main .item[data-mod="${code}"] .switch`); await wait(150);
      if ((await bar('#modApply')) !== 'on') { bad.push(code + ' round ' + round + ': no Update'); break; }
      await p.click('#modApply'); await wait(450); n++;
      const errs = await takeErrs(), after = await bar('#modApply');
      const now = await p.$eval(`main .item[data-mod="${code}"] .switch`, x => x.classList.contains('on'));
      const want = round === 1 ? !was : was;
      if (after !== 'gone' && !errs.length) { bad.push(code + ' round ' + round + ': Update still ' + after + ' with no error'); await p.evaluate(() => { S.modPend = {}; drawModules(); }); break; }
      if (errs.length) { await p.evaluate(() => { S.modPend = {}; drawModules(); }); if (after !== 'on') bad.push(code + ': error but the bar went: ' + errs.join('; ')); break; }   // refused with a reason (a module others need): fine while the bar stays to show it
      if (now !== want) { bad.push(code + ' round ' + round + ': switch did not move'); break; }
    }
  }
  expect('Modules: every movable switch off and on — Update gone after each, or kept with the reason shown (' + n + ' updates)' + (bad.length ? ': ' + bad.join(' | ') : ''), !bad.length && n >= 6);   // purchase system: six modules can be switched (the full system has many more)
  results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none');
  const failed = results.filter(r => r.startsWith('FAIL')).length || errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED');
  await b.close(); process.exit(failed ? 1 : 0);
})();
