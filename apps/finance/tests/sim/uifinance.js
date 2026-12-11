// The Finance app on screen, phone width, Malayalam: the client's Super admin sees accounts, money, GST, assets and reports tiles and no
// purchase, stock, HR or sales-pipeline tile; Vouchers open with a voucher form; the bill without an order asks no currency; Modules lists
// the app's 14 modules read-only; Users › Access lists only kept modules; Help opens at Vouchers and the accounts flowchart (r2r) draws.
const { signInAs, addUser } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const MODS = ['CORE', 'C1', 'C2', 'C5', 'C6', 'C10', 'C12', 'X2', 'X7', 'X10', 'LIC', 'MKP', 'LOAN', 'FUND'];
const KEPT_TILES = ['coa', 'vouchers', 'expense_bills', 'books', 'collect', 'pay', 'bill', 'bank_recon', 'cheques', 'gst_returns', 'tds_returns',
  'fixed_assets', 'budgets', 'borrowings', 'investments', 'finals', 'registers', 'period_end', 'audit_room', 'users', 'switches'];
const GONE_TILES = ['buy', 'request', 'issue', 'grn', 'gate', 'inspect', 'pbills', 'vendors', 'rfq', 'contracts', 'stock', 'counts', 'batches',
  'locations', 'transfers', 'adjustments', 'picks', 'employees', 'payroll', 'my_attendance', 'my_leave', 'my_pay', 'recruitment', 'exits', 'org_chart',
  'order', 'leads', 'quotes', 'deliver', 'pos', 'commission', 'tickets', 'service_jobs', 'production', 'mrp', 'tasks', 'messages', 'exp_claims',
  'forex', 'group_balances', 'group_report', 'quick_buy', 'add_stock'];
const FLOWS = ['overview', 'r2r', 'party', 'approvals', 'setup', 'mywork', 'industry2'];
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Ravi Admin', login: 'ravi@fin.in', roles: ['CLIENT_SUPER'] }, dt), 'super');
  const sup = signInAs('ravi@fin.in', u.tempPin, '815246');
  ok(api('user.language', { lang: 'ml' }, sup), 'ml');
  addUser(dt, 'Anu Accounts', 'anu@fin.in', ['ACCOUNTANT']);
  const k = await uikit('finance');
  await k.signIn('ravi@fin.in', '815246');
  const tiles = await k.p.evaluate(() => (S.me.tiles || []).map(t => t.a));
  k.expect('the Super admin sees the accounts, money, GST, assets and reports tiles', KEPT_TILES.every(a => tiles.includes(a)), KEPT_TILES.filter(a => !tiles.includes(a)));
  k.expect('no purchase, stock, HR or sales-pipeline tile', !GONE_TILES.some(a => tiles.includes(a)), tiles.filter(a => GONE_TILES.includes(a)));
  k.expect('Home is in Malayalam', /[ഀ-ൿ]/.test(await k.text()));
  k.expect('the home screen fits a phone', await k.fits()); await k.shot('1-home');

  // Vouchers: the list opens, and New voucher gives the kinds and a form
  await k.go('vouchers'); await k.wait(800);
  k.expect('Vouchers open', !!(await k.p.$('main')) && (await k.p.evaluate(() => S.page)) === 'vouchers');
  k.expect('the vouchers list fits a phone', await k.fits());
  await k.p.evaluate(() => vNew('journal')); await k.wait(1500);
  k.expect('a journal voucher form opens', (await k.p.evaluate(() => S.page)) === 'voucherForm', await k.p.evaluate(() => S.page));
  k.expect('the voucher form fits a phone', await k.fits()); await k.shot('2-voucher');

  // the bill without an order: no currency, no order, no stock
  await k.go('home');
  await k.p.evaluate(() => dbOpen()); await k.wait(1500);
  k.expect('the bill without an order opens', (await k.p.evaluate(() => S.page)) === 'directBill', await k.p.evaluate(() => S.page));
  const db = await k.p.$eval('main', e => e.innerHTML);
  k.expect('the bill asks no currency or exchange rate', !/o_cur|o_fx|currency_code|fx_rate|ordFx/.test(db) && !(await k.p.$('#o_cur, #o_fx, #db_cur')));
  k.expect('the bill form fits a phone', await k.fits()); await k.shot('3-direct-bill');

  // Modules: the app's 14, read-only for the client
  await k.go('modules');
  const mods = await k.p.$$eval('[data-mod]', xs => xs.map(x => x.getAttribute('data-mod')));
  k.expect('Modules lists the 14 modules of the app', mods.length === MODS.length && MODS.every(m => mods.includes(m)), mods);
  k.expect('the client cannot switch them', !(await k.p.$('main [role=switch]')));
  k.expect('no Products card', !(await k.p.$('#ptCard')));
  k.expect('Modules fits a phone', await k.fits()); await k.shot('4-modules');

  // Users › Access: only kept modules
  const anu = Store.find('mdm.user', x => x.login === 'anu@fin.in')[0].id;
  await k.p.evaluate(id => openAccess(id), anu); await k.wait(1500);
  const amods = await k.p.$$eval('[data-mod]', xs => xs.map(x => x.getAttribute('data-mod')));
  k.expect('Access lists only kept modules', amods.length > 0 && amods.every(m => MODS.includes(m)), amods);
  k.expect('Access fits a phone', await k.fits()); await k.shot('5-access');

  // Help at Vouchers, the accounts flowchart drawn
  await k.go('home');
  await k.p.evaluate(() => helpOpen('vouchers')); await k.wait(1500);
  const topic = await k.p.evaluate(() => HELP.view + ':' + HELP.topic);
  k.expect('Help opens at the Vouchers topic', topic === 'topic:vouchers', topic);
  k.expect('the Vouchers topic is in Malayalam', /[ഀ-ൿ]/.test(await k.p.evaluate(() => document.getElementById('help') ? document.getElementById('help').textContent : document.body.textContent)));
  await k.p.evaluate(() => helpGo('flow', { flow: 'r2r' })); await k.wait(1200);
  const svg = await k.p.evaluate(() => { var c = document.getElementById('hcanvas'); return c && c.querySelector('svg') ? c.querySelectorAll('svg g, svg rect').length : 0; });
  k.expect('the accounts flowchart (r2r) draws', svg > 3, svg);
  const flows = await k.p.evaluate(() => HELP.data.flows.map(f => f.id));
  k.expect('Help lists only kept flowcharts', flows.length > 0 && flows.every(f => FLOWS.includes(f)), flows);
  await k.shot('6-help');
  await k.done();
})();
