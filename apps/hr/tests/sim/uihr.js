// The HR app on screen, phone width, Malayalam: the client's Super admin sees the people, time, pay, hiring and development tiles and
// the reports, and no purchase, stock, sales or accounts tile; an employee sees My profile, Attendance, Leave, My pay, Resign and Expense
// claims; Payroll has Staff provisions (call 4); Salary set-up has the Bank and cash accounts card (call 11); Modules lists the app's
// modules read-only; Users › Access lists only kept modules; the candidate's link page opens from its ?c= link and a vendor's ?v= link
// says it is not valid (call 10); Help opens at Payroll and the payroll flowchart draws. Data: hrdata2.js (a posted payroll month, a candidate).
require('./hrdata2.js');
const { signInAs } = require('./lib.js');
const fs = require('fs'), path = require('path');
const t = global.HRDATA;
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const MODS = ['CORE', 'C1', 'C2', 'C5', 'C7', 'C8', 'C12', 'PRF', 'TRN', 'WFP', 'FBK'];
const KEPT_TILES = ['employees', 'org_chart', 'work_sites', 'payroll', 'pay_setup', 'overtime', 'recruitment', 'exits', 'statutory', 'att_setup',
  'reviews', 'training', 'workforce', 'feedback', 'registers', 'users', 'switches'];
const GONE_TILES = ['buy', 'request', 'issue', 'grn', 'gate', 'inspect', 'pbills', 'vendors', 'rfq', 'contracts', 'stock', 'counts', 'batches',
  'locations', 'transfers', 'adjustments', 'picks', 'order', 'leads', 'quotes', 'deliver', 'pos', 'commission', 'tickets', 'service_jobs',
  'production', 'mrp', 'tasks', 'messages', 'announcements', 'coa', 'vouchers', 'expense_bills', 'books', 'collect', 'pay', 'bill', 'bank_recon',
  'cheques', 'gst_returns', 'tds_returns', 'fixed_assets', 'budgets', 'borrowings', 'investments', 'finals', 'period_end', 'audit_room', 'forex',
  'group_balances', 'group_report', 'quick_buy', 'add_stock'];
const EMP_TILES = ['my_profile', 'my_attendance', 'my_leave', 'my_pay', 'my_exit', 'exp_claims'];
const FLOWS = ['overview', 'people', 'attendance', 'leave', 'payroll', 'recruitment', 'approvals', 'exit', 'setup', 'mywork', 'develop'];
(async () => {
  const u = ok(api('users.save', { name: 'Ravi Admin', login: 'ravi@hr.in', roles: ['CLIENT_SUPER'] }, t.dt), 'super');
  const sup = signInAs('ravi@hr.in', u.tempPin, '815246');
  ok(api('user.language', { lang: 'ml' }, sup), 'ml');
  ok(api('user.language', { lang: 'ml' }, t.T.anu), 'ml anu');
  // the candidate's link, and what doGet makes of a vendor's link (the simulator has no template engine: the template is caught here)
  const cand = Store.all('hr.candidate')[0];
  let ctok = null;
  if (cand && cand.id) ctok = ok(api('rec.portalLink', { id: cand.id }, t.hr), 'link').url.split('?c=')[1];
  const caught = [];
  HtmlService.createTemplateFromFile = name => { const tpl = { name, evaluate() { caught.push({ name, kind: tpl.kind, token: tpl.token }); const o = { setTitle: () => o, addMetaTag: () => o, setXFrameOptionsMode: () => o, setFaviconUrl: () => o }; return o; } }; return tpl; };
  HtmlService.XFrameOptionsMode = HtmlService.XFrameOptionsMode || { DEFAULT: 'DEFAULT', ALLOWALL: 'ALLOWALL' };
  ['v', 'vr', 'book', 'bs'].forEach(q => doGet({ parameter: { [q]: 'abc123' } }));
  if (ctok) doGet({ parameter: { c: ctok } });

  const k = await uikit('hr');
  // ---- the Super admin
  await k.signIn('ravi@hr.in', '815246');
  const tiles = await k.p.evaluate(() => (S.me.tiles || []).map(t => t.a));
  k.expect('the Super admin sees the people, time, pay, hiring, development and reports tiles', KEPT_TILES.every(a => tiles.includes(a)), KEPT_TILES.filter(a => !tiles.includes(a)));
  k.expect('no purchase, stock, sales or accounts tile', !GONE_TILES.some(a => tiles.includes(a)), tiles.filter(a => GONE_TILES.includes(a)));
  k.expect('Home is in Malayalam', /[ഀ-ൿ]/.test(await k.text()));
  k.expect('the home screen fits a phone', await k.fits()); await k.shot('1-home');

  // Payroll: the runs, and the Staff provisions tab (call 4)
  await k.go('payroll', 2000);
  k.expect('Payroll opens', (await k.p.evaluate(() => S.page)) === 'payroll');
  const tabs = await k.p.evaluate(() => [...document.querySelectorAll('main [role=tab]')].map(b => b.getAttribute('data-tab') || b.textContent.trim()));
  await k.p.evaluate(() => { S.prTab = 'provisions'; payLoad(); }); await k.wait(2000);
  const prov = await k.text();
  k.expect('Payroll has the Staff provisions tab with gratuity and leave encashment', (await k.p.evaluate(() => S.prTab)) === 'provisions' && !!(await k.p.evaluate(() => S.pe && S.pe.g && S.pe.lv)) && /₹/.test(prov), { tabs, pe: await k.p.evaluate(() => S.pe && Object.keys(S.pe)) });
  k.expect('Staff provisions fits a phone', await k.fits()); await k.shot('2-provisions');

  // Salary set-up: the Bank and cash accounts card (call 11)
  await k.go('paySetup', 2500);
  const banks = await k.p.evaluate(() => { const c = document.getElementById('ps_banks'); return c ? c.textContent : ''; });
  k.expect('Salary set-up has the Bank and cash accounts card with the seeded accounts', banks.length > 10 && (await k.p.$$('#ps_banks .item')).length >= 2, banks.slice(0, 200));
  k.expect('the card has no Printed on bills box and no bank file layout button', !(await k.p.$('#bk_def, #bkf_open')) && !/bkfOpen/.test(await k.p.evaluate(() => document.getElementById('ps_banks').innerHTML)));
  k.expect('Salary set-up fits a phone', await k.fits()); await k.shot('3-pay-setup');

  // the employee form: every HR card, no cost centre or fixed-asset picker
  await k.p.evaluate(id => openEmployee(id), t.E.anu.id); await k.wait(2000);
  const ef = await k.p.evaluate(() => document.querySelector('main') ? document.querySelector('main').innerHTML : '');
  k.expect('the employee form opens', (await k.p.evaluate(() => S.page)) === 'employeeForm', await k.p.evaluate(() => S.page));
  k.expect('no cost centre or fixed-asset picker on the employee form', !/cost_centre|ef_cc|asset_id|fa\.|fixed asset/i.test(ef));
  k.expect('the employee form fits a phone', await k.fits()); await k.shot('4-employee');

  // Modules: the app's own, read-only for the client
  await k.go('modules');
  const mods = await k.p.$$eval('[data-mod]', xs => xs.map(x => x.getAttribute('data-mod')));
  k.expect('Modules lists the ' + MODS.length + ' modules of the app', mods.length === MODS.length && MODS.every(m => mods.includes(m)), mods);
  k.expect('the client cannot switch them', !(await k.p.$('main [role=switch]')));
  k.expect('no Products card', !(await k.p.$('#ptCard')));
  k.expect('Modules fits a phone', await k.fits()); await k.shot('5-modules');

  // Users › Access: only kept modules
  const anuUser = Store.find('mdm.user', x => x.employee_id === t.E.anu.id)[0].id;
  await k.p.evaluate(id => openAccess(id), anuUser); await k.wait(1500);
  const amods = await k.p.$$eval('[data-mod]', xs => xs.map(x => x.getAttribute('data-mod')));
  k.expect('Access lists only kept modules', amods.length > 0 && amods.every(m => MODS.includes(m)), amods);
  k.expect('Access fits a phone', await k.fits()); await k.shot('6-access');

  // Help at Payroll, the payroll flowchart drawn
  await k.go('home');
  await k.p.evaluate(() => helpOpen('payroll')); await k.wait(1500);
  const topic = await k.p.evaluate(() => HELP.view + ':' + HELP.topic);
  k.expect('Help opens at the Payroll topic', topic === 'topic:payroll', topic);
  k.expect('the Payroll topic is in Malayalam', /[ഀ-ൿ]/.test(await k.p.evaluate(() => document.getElementById('help') ? document.getElementById('help').textContent : document.body.textContent)));
  await k.p.evaluate(() => helpGo('flow', { flow: 'payroll' })); await k.wait(1200);
  const svg = await k.p.evaluate(() => { var c = document.getElementById('hcanvas'); return c && c.querySelector('svg') ? c.querySelectorAll('svg g, svg rect').length : 0; });
  k.expect('the payroll flowchart draws', svg > 3, svg);
  const flows = await k.p.evaluate(() => HELP.data.flows.map(f => f.id));
  k.expect('Help lists only kept flowcharts', flows.length === FLOWS.length && flows.every(f => FLOWS.includes(f)), flows);
  await k.shot('7-help');

  // Approvals: another app's request waiting for the owner is not listed (hrdata2 wrote one); a row without an order never breaks the page
  k.expect('approvals.list leaves out a request this app cannot decide, and me counts none waiting', ok(api('approvals.list', {}, t.owner), 'appr').length === 0 && ok(api('me', {}, t.owner), 'me').waiting === 0 && Store.all('wf.approval_step').length >= 1);
  const errsBefore = await k.p.evaluate(() => window.__errs || 0);
  const drew = await k.p.evaluate(() => { try { S.appr = [{ stepId: 'x', version: 1, icon: 'approval', source: 'purchase.purchase_order', other: true, title: 'Purchase order', waitDays: 2, raisedBy: 'Suma' }]; drawApprovals(); return !!document.querySelector('main .card'); } catch (e) { return 'threw: ' + e.message; } });
  k.expect('the Approvals page draws a row that carries no order without throwing', drew === true, drew);
  await k.go('approvals', 1500);
  k.expect('Approvals says Nothing waiting', /task_alt/.test(await k.p.evaluate(() => document.querySelector('main').innerHTML)) && await k.fits());
  // ---- an employee: Anu
  await k.p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await k.signIn(t.L.anu, t.PIN.anu);
  const et = await k.p.evaluate(() => (S.me.tiles || []).map(t => t.a));
  k.expect('an employee sees My profile, Attendance, Leave, My pay, Resign and Expense claims', EMP_TILES.every(a => et.includes(a)), { missing: EMP_TILES.filter(a => !et.includes(a)), tiles: et });
  k.expect('…and no payroll, recruitment or set-up tile', !['payroll', 'pay_setup', 'recruitment', 'users', 'switches', 'statutory'].some(a => et.includes(a)), et);
  k.expect('the employee\'s Home is in Malayalam and fits a phone', /[ഀ-ൿ]/.test(await k.text()) && await k.fits()); await k.shot('8-employee-home');
  await k.go('myPay', 2000);
  k.expect('My pay opens', (await k.p.evaluate(() => S.page)) === 'myPay' && await k.fits()); await k.shot('9-my-pay');

  // ---- the link pages (call 10)
  k.expect('a vendor, registration or booking link makes the small page say it is not valid', caught.filter(c => c.name === 'Portal' && c.kind === 'gone' && c.token === '').length === 4, caught);
  const portalHtml = (kind, token) => { const f = path.join(process.env.SHOTS || __dirname, 'pagehr' + kind + '.html');
    fs.writeFileSync(f, fs.readFileSync(path.join(process.env.DT_SRC ? path.resolve(process.env.DT_SRC) : path.join(__dirname, '../../src'), 'Portal.html'), 'utf8').replace("'<?= kind ?>'", "'" + kind + "'").replace("'<?= token ?>'", "'" + token + "'").replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`)); return f; };
  const cc = caught.find(c => c.kind === 'c');
  k.expect('the candidate\'s ?c= link opens the candidate page', !!cc && cc.token === ctok, caught);
  await k.p.goto('file://' + portalHtml('c', ctok)); await k.wait(1200);
  const cp = await k.p.textContent('body');
  k.expect('the candidate sees their page and the consent request', /Ravi Kumar/.test(cp) && /I agree/.test(cp), cp.slice(0, 300));
  k.expect('the candidate page fits a phone', await k.fits()); await k.shot('a-candidate');
  await k.p.goto('file://' + portalHtml('gone', '')); await k.wait(900);
  const gp = await k.p.textContent('body');
  k.expect('a vendor\'s ?v= link: the page says the link is not valid, no sign-in', /expired or been replaced/.test(gp) && !(await k.p.$('#login')), gp.slice(0, 200));
  await k.shot('b-vendor-link');
  await k.done();
})();
