// Change-gate check (pass 3): on each form the action button is grey until something changes, wakes when it does, and is grey
// (or gone) again once the action is done. Covers switch-only screens (modules, access), settings, company, users, masters,
// HR forms, attendance forms, roster and the form-style buttons in documents.
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const hrPin = ok(api('users.save', { name: 'Hema HR', login: 'hema@demo.in', roles: ['HR_MGR'] }, dt), 'h').tempPin; const hr = signInAs('hema@demo.in', hrPin, '583922');
  const salesPin = ok(api('users.save', { name: 'Asha Sales', login: 'asha@demo.in', roles: ['SALES_EXEC'] }, dt), 's').tempPin; signInAs('asha@demo.in', salesPin, '583923');
  const ho = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.98, lng: 76.3 }, hr), 'ho').rows[0].id;
  const roleId = c => Store.find('mdm.role', r => r.code === c)[0].id;
  const des = ok(api('designations.save', { title: 'Office Assistant', dept: 'D1', level: 'L4', role: roleId('SALES_EXEC') }, hr), 'd').rows[0].id;
  const pos = ok(api('positions.save', { designationId: des, headcount: 2, siteId: ho }, dt), 'p').saved.id;
  const emp = ok(api('employees.save', { type: 'permanent', joined: '2026-04-01', first: 'Anu', positionId: pos, phone: '9847300001', giveAccess: true, att: { mode: 'fixed_site', wfh: true } }, hr), 'e');
  signInAs(emp.secrets.login, emp.secrets.pin, '612399');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond) => results.push((cond ? 'PASS ' : 'FAIL ') + name);
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(__dirname, 'pagegate3.html'); fs.writeFileSync(file, html);
  const mk = async () => { const c = await b.newContext({ viewport: { width: 1366, height: 900 } }); const p = await c.newPage(); p.setDefaultTimeout(3000); p.setDefaultNavigationTimeout(30000); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept('ok'));
    await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t)))); return p; };
  const wait = (p, ms = 450) => p.waitForTimeout(ms);
  const signIn = async (p, login, pin, totp) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(p);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(p, 700);
    if (totp && await p.$('#totp')) { await p.fill('#totp', totp); await p.keyboard.press('Enter'); await wait(p, 700); } };
  const page = async (p, pg) => { await p.evaluate(x => { if (document.querySelector('.sheet')) closeModal(); go(x, true); }, pg); await wait(p, 600); };
  const st = async (p, sel) => p.evaluate(s => { const b = document.querySelector(s); return !b || b.offsetParent === null ? 'gone' : b.disabled ? 'grey' : 'on'; }, sel);
  // one check: before → change → after change → act → after act
  const cycle = async (p, name, sel, change, act, afterAct) => { try { await cycle0(p, name, sel, change, act, afterAct); } catch (x) {
    const btns = await p.evaluate(() => [...document.querySelectorAll('.sheet button.btn, main button.btn, .savebar button.btn')].map(b => (b.getAttribute('onclick') || '').slice(0, 30)).join(' | '));
    expect(name + ' — could not run: ' + x.message.split('\n')[0].slice(0, 90) + ' — buttons: ' + btns, false); } };
  const cycle0 = async (p, name, sel, change, act, afterAct) => {
    const s0 = await st(p, sel); await change(); await wait(p, 250); const s1 = await st(p, sel);
    let s2 = 'skip'; if (act) { await act(); await wait(p, 900); s2 = await st(p, afterAct || sel); }
    const good = (s0 === 'grey' || s0 === 'gone') && s1 === 'on' && (!act || s2 === 'grey' || s2 === 'gone');
    expect(name + ' [before ' + s0 + ', after change ' + s1 + (act ? ', after action ' + s2 : '') + ']', good);
  };
  const p = await mk();
  const dtTotp = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0];
  await signIn(p, 'digitrans.admin', '730519');
  if (!(await p.evaluate(() => !!S.token))) { await p.evaluate(t => { S.token = t; sessionStorage.setItem('dt.token', t); }, dt); await p.evaluate(() => loadMe()); await wait(p, 800); }

  // 1. modules (switches only)
  await page(p, 'modules');
  const sw = 'main .switch:not([disabled]):not(.on)';
  await cycle(p, 'Modules: Update', '#modApply', () => p.click(sw), null);
  await p.click('main .item.pending .switch'); await wait(p, 300);
  expect('Modules: switching back leaves nothing to update [' + await st(p, '#modApply') + ']', (await st(p, '#modApply')) === 'gone');
  await p.click(sw); await wait(p, 300); await p.click('#modApply'); await wait(p, 900);
  expect('Modules: after Update nothing is left to update [' + await st(p, '#modApply') + ']', (await st(p, '#modApply')) === 'gone');
  // 2. settings
  await page(p, 'settings');
  const firstSave = 'main .card button.btn[onclick^="save"]';
  await cycle(p, 'Settings: Save', firstSave, async () => { const i = p.locator('main .card').first().locator('input:not([type=hidden]), select').first(); const tag = await i.evaluate(x => x.tagName); if (tag === 'SELECT') { const o = await i.evaluate(x => [...x.options].map(o => o.value).find(v => v !== x.value)); await i.selectOption(o); } else { await i.fill(String(Number((await i.inputValue()) || 0) + 1)); } }, () => p.click(firstSave));
  // 3. company
  await page(p, 'company');
  await cycle(p, 'Company: Save', 'main button.btn[onclick^="saveCompany"]', () => p.fill('#co_pan, input[data-f="pan"]', 'AAACD1234F'), null);
  expect('Company: Back to standard is grey while the colours are standard [' + await st(p, 'main button[onclick^="resetColours"]') + ']', (await st(p, 'main button[onclick^="resetColours"]')) !== 'on');
  await cycle(p, 'Company: Standard colours', '#c_reset', () => p.locator('#c_primary').evaluate(x => { x.value = '#aa3311'; x.dispatchEvent(new Event('input', { bubbles: true })); }), () => p.click('#c_reset'));
  await page(p, 'company');
  await cycle(p, 'Company: colours Save', 'main button.btn[onclick^="saveColours"]', () => p.locator('#c_accent').evaluate(x => { x.value = '#3366aa'; x.dispatchEvent(new Event('input', { bubbles: true })); }), () => p.click('main button.btn[onclick^="saveColours"]'));
  // 4. users: edit an existing user
  await page(p, 'users');
  await p.click('main .item:has-text("Asha Sales") .iconbtn[onclick^="editUser"]'); await wait(p, 600);
  await cycle(p, 'Users: Save (existing user)', 'button.btn[onclick^="saveUser"]', () => p.locator('main input:not([type=hidden]):visible').first().fill('Asha S'), () => p.click('button.btn[onclick^="saveUser"]'));
  // 5. access: switch a module off for a person
  await page(p, 'users');
  await p.click('main .item:has-text("Asha") .iconbtn[onclick^="openAccess"]'); await wait(p, 800);
  await cycle(p, 'Access: Update', '#accApply', () => p.click('main .switch.on >> nth=0'), async () => { await p.fill('#acc_why', 'Not needed'); await p.click('#accApply'); });
  // a module the person has nothing in: shown off and cannot be switched (before, it showed on and its Update could never go through)
  const emptyMods = await p.$$eval('main .card[data-mod]', cs => cs.filter(c => { const m = S.acc.modules.find(x => x.code === c.dataset.mod); return m.empty; }).map(c => ({ code: c.dataset.mod, on: c.querySelector('.switch').classList.contains('on'), dis: c.querySelector('.switch').disabled })));
  expect('Access: modules the person has nothing in show off and cannot be switched (' + emptyMods.map(m => m.code).join(', ') + ')', emptyMods.length > 0 && emptyMods.every(m => !m.on && m.dis));
  // a feature chip, Update, then back
  await p.evaluate(() => { const d = document.querySelector('main .card[data-mod] details'); d.open = true; });
  const featSel = 'main .card[data-mod] details .item[data-feat] .chips button:text-is("Deny")';
  await cycle(p, 'Access: a feature denied, Update', '#accApply', () => p.click(featSel + ' >> nth=0'), async () => { await p.fill('#acc_why', 'Feature check'); await p.click('#accApply'); });
  // out of date: the change was made elsewhere meanwhile; Update must not stay waiting
  await p.click('main .switch.on:not([disabled]) >> nth=0'); await wait(p, 250);
  const stale = await p.evaluate(() => ({ uid: S.acc.user.id, hide: Object.keys(S.accPend.hide) }));
  ok(api('access.save', { userId: stale.uid, changes: [], hide: stale.hide, show: [], reason: 'Done from another screen' }, dt), 'elsewhere');
  await p.fill('#acc_why', 'Same change'); await p.click('#accApply'); await wait(p, 900);
  expect('Access: a change already made elsewhere — Update goes, the page is reloaded [' + await st(p, '#accApply') + ']', (await st(p, '#accApply')) === 'gone');
  await page(p, 'modules');
  await p.click('main .switch:not([disabled]):not(.on) >> nth=0'); await wait(p, 250);
  const mstale = await p.evaluate(() => Object.keys(S.modPend).map(c => ({ code: c, on: S.modPend[c] })));
  ok(api('modules.apply', { changes: mstale, confirm: true }, dt), 'mod elsewhere');
  await p.click('#modApply'); await wait(p, 900);
  expect('Modules: a switch already moved elsewhere — Update goes, the page is reloaded [' + await st(p, '#modApply') + ']', (await st(p, '#modApply')) === 'gone');
  // 6. departments, numbers, approval limits
  await page(p, 'departments');
  await cycle(p, 'Departments: Save', 'main button.btn[onclick="saveDept(0)"]', () => p.locator('main .card:has(button[onclick="saveDept(0)"])').locator('select, input:not([type=hidden])').first().evaluate(x => { if (x.tagName === 'SELECT') { x.selectedIndex = (x.selectedIndex + 1) % x.options.length; } else x.value = '9'; x.dispatchEvent(new Event('change', { bubbles: true })); }), () => p.click('main button.btn[onclick="saveDept(0)"]'));
  await page(p, 'numbers');
  await cycle(p, 'Document numbers: Save', 'main button.btn[onclick="saveNumber(0)"]', () => p.locator('main .card:has(button[onclick="saveNumber(0)"]) input').first().fill('SO/{FY}/#####'), () => p.click('main button.btn[onclick="saveNumber(0)"]'));
  // 7. masters: new party and item forms start grey
  await page(p, 'parties'); await p.click('main button.btn:has-text("New")'); await wait(p, 600);
  await cycle(p, 'Party (new): Save', 'main button.btn[onclick^="saveParty"]', () => p.fill('#p_name, input[data-f="name"]', 'Kerala Traders'), null);
  await page(p, 'items'); await p.click('main button.btn:has-text("New")'); await wait(p, 600);
  await cycle(p, 'Item (new): Save', 'main button.btn[onclick^="saveItem"]', () => p.fill('#i_name, input[data-f="name"]', 'Steel rod'), null);
  // 8. HR: work rule, shift, holiday, roster, employee form, work site
  await page(p, 'attSetup');
  await p.click('main .item:has-text("GEN") .iconbtn'); await wait(p, 500);
  await cycle(p, 'Work rule (edit): Save', '.sheet button.btn[onclick^="saveRule"]', () => p.fill('#wr_grace_minutes', '15'), () => p.click('.sheet button.btn[onclick^="saveRule"]'));
  await p.click('main button:has-text("Shifts")'); await wait(p, 300); await p.click('main .item:has-text("General") .iconbtn'); await wait(p, 400);
  await cycle(p, 'Shift (edit): Save', '.sheet button.btn[onclick^="saveShift"]', () => p.fill('#sh_name', 'General day'), () => p.click('.sheet button.btn[onclick^="saveShift"]'));
  await p.click('main button:has-text("Holidays")'); await wait(p, 300); await p.click('main .btn:has-text("New")'); await wait(p, 400);
  await cycle(p, 'Holiday (new): Save', '.sheet button.btn[onclick^="saveHoliday"]', async () => { await p.fill('#hd_date', '2026-12-25'); await p.fill('#hd_name', 'Christmas'); }, () => p.click('.sheet button.btn[onclick^="saveHoliday"]'));
  await page(p, 'teamAttendance'); await p.click('main button:has-text("Roster")'); await wait(p, 700);
  await cycle(p, 'Roster: Save', 'main button.btn[onclick^="saveRoster"]', () => p.locator('table.reg input').nth(3).fill('WO'), () => p.click('main button.btn[onclick^="saveRoster"]'));
  await page(p, 'employees'); await p.click('main .item:has-text("Anu")'); await wait(p, 900);
  await cycle(p, 'Employee (existing): Save', 'main button.btn[onclick^="saveEmployee"]', () => p.selectOption('#ef_mode', 'multi_site'), () => p.click('main button.btn[onclick^="saveEmployee"]'));
  await page(p, 'workSites'); await p.click('main .item:has-text("Head office") .iconbtn'); await wait(p, 500);
  await cycle(p, 'Work site (edit): Save', '.sheet button.btn[onclick^="saveSite"]', () => p.fill('#ws_radius, input[data-f="radius_m"]', '180'), () => p.click('.sheet button.btn[onclick^="saveSite"]'));
  await page(p, 'orgChart'); await p.click('main button:has-text("Designations")').catch(() => {}); await wait(p, 400);
  await p.click('main .iconbtn[onclick^="editDesignation"] >> nth=0').catch(() => {}); await wait(p, 400);
  await cycle(p, 'Designation (edit): Save', '.sheet button.btn[onclick^="saveDesignation"]', () => p.fill('.sheet input[data-f="title"], #dg_title', 'Office Assistant II'), null);
  // 9. the employee's own screens
  const e = await mk();
  await signIn(e, emp.secrets.login, '612399');
  await e.evaluate(() => go('attendance', true)); await wait(e, 800);
  await e.click('button:has-text("Ask for a correction")'); await wait(e, 400);
  await cycle(e, 'Attendance correction: Send', '.sheet button.btn[onclick^="attAskGo"]', () => e.fill('#aq_note', 'Forgot'), null);
  await e.evaluate(() => closeModal()); await e.click('button:has-text("Work from home")'); await wait(e, 400);
  await cycle(e, 'Work from home: Send', '.sheet button.btn[onclick^="attAskGo"]', () => e.fill('#aq_note', 'Plumber'), null);
  await e.evaluate(() => { closeModal(); go('myProfile', true); }); await wait(e, 900);
  await cycle(e, 'My profile: Submit', 'main button.btn[onclick^="submitProfile"]', () => e.fill('input[data-f="personal_email"], #mp_personalEmail, input[type=email]', 'anu@x.in'), null);
  results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors.slice(0, 4) : 'none');
  const failed = results.filter(r => r.startsWith('FAIL')).length || errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED');
  await b.close(); process.exit(failed ? 1 : 0);
})();
