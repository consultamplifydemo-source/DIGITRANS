// The Purchase & Stores app on screen, phone width, Malayalam: the client's Super admin sees only this app's tiles (purchase, stores,
// reports, admin; no sales, HR or finance), the party form has no Customer tick, the item form no selling price, Modules lists the 13
// modules read-only, Users › Access lists only kept modules, and Help opens at Ask to buy with its flowchart drawn.
const { signInAs, addUser } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const MODS = ['CORE', 'C1', 'C2', 'C4', 'C5', 'C12', 'X1', 'X9', 'JOB', 'SER', 'EXP', 'WMS', 'QC'];
const GONE_TILES = ['order', 'deliver', 'bill', 'collect', 'credit_notes', 'pos', 'leads', 'quotes', 'employees', 'payroll', 'my_attendance', 'my_leave',
  'recruitment', 'exits', 'coa', 'vouchers', 'books', 'finals', 'gst_returns', 'tds_returns', 'bank_recon', 'budgets', 'fixed_assets', 'period_end', 'tasks', 'messages', 'group_report', 'group_balances'];
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Ravi Admin', login: 'ravi@pstores.in', roles: ['CLIENT_SUPER'] }, dt), 'super');
  const sup = signInAs('ravi@pstores.in', u.tempPin, '815246');
  ok(api('user.language', { lang: 'ml' }, sup), 'ml');
  addUser(dt, 'Priya Purchase', 'priya@pstores.in', ['PURCHASE_EXEC']);
  const k = await uikit('pstores');
  await k.signIn('ravi@pstores.in', '815246');
  const tiles = await k.p.evaluate(() => (S.me.tiles || []).map(t => t.a));
  k.expect('the Super admin sees purchase, stores, reports and admin tiles', ['buy', 'stock', 'registers', 'users', 'switches'].every(a => tiles.includes(a)), tiles);
  k.expect('no sales, HR or finance tile', !GONE_TILES.some(a => tiles.includes(a)), tiles.filter(a => GONE_TILES.includes(a)));
  k.expect('the home screen fits a phone', await k.fits()); await k.shot('1-home');

  // the party form: vendor only
  await k.p.evaluate(() => openParty(null)); await k.wait(1500);
  const roles = await k.p.$$eval('[data-f=roles] button', bs => bs.map(b => b.getAttribute('onclick') || ''));
  k.expect('the party form has no Customer tick', !roles.some(o => /isCustomer/.test(o)) && !(await k.p.$('#cu_credit_limit, #cu_credit_days')), roles);
  k.expect('the party form offers the vendor role', roles.some(o => /isVendor/.test(o)), roles);
  await k.shot('2-party');

  // the item form: no selling price, MRP, lowest price or sales unit
  await k.p.evaluate(() => openItem(null)); await k.wait(1500);
  k.expect('the item form opened', !!(await k.p.$('#t_name')));
  k.expect('the item form has no selling price, MRP or lowest price', !(await k.p.$('#t_rate')) && !(await k.p.$('#t_mrp')) && !(await k.p.$('#t_floor')));
  k.expect('the item form keeps the purchase rate', !!(await k.p.$('#t_prate')));
  await k.shot('3-item');

  // Company: no export LUT choice; the bank and cash accounts card (banks.list) where Accounts' Chart of accounts card was
  await k.go('company');
  await k.p.waitForTimeout(400);
  k.expect('the Company page has no export LUT choice', !(await k.p.$('#c_export_under_lut')));
  k.expect('the Company page lists the bank and cash accounts', /account_balance/.test(await k.p.$eval('#co_banks', e => e.innerHTML).catch(() => '')));

  // Modules: the 13, read-only for the client
  await k.go('modules');
  const mods = await k.p.$$eval('[data-mod]', xs => xs.map(x => x.getAttribute('data-mod')));
  k.expect('Modules lists the 13 modules of the app', mods.length === MODS.length && MODS.every(m => mods.includes(m)), mods);
  k.expect('the client cannot switch them', !(await k.p.$('main [role=switch]')));
  k.expect('no Products card', !(await k.p.$('#ptCard')));
  await k.shot('4-modules');

  // Users › Access: only kept modules
  const priya = Store.find('mdm.user', x => x.login === 'priya@pstores.in')[0].id;
  await k.p.evaluate(id => openAccess(id), priya); await k.wait(1500);
  const amods = await k.p.$$eval('[data-mod]', xs => xs.map(x => x.getAttribute('data-mod')));
  k.expect('Access lists only kept modules', amods.length > 0 && amods.every(m => MODS.includes(m)), amods);
  await k.shot('5-access');

  // Help at Ask to buy, its flowchart drawn
  await k.go('home');
  await k.p.evaluate(() => helpOpen('request')); await k.wait(1500);
  const topic = await k.p.evaluate(() => HELP.view + ':' + HELP.topic);
  k.expect('Help opens at the Ask to buy topic', topic === 'topic:request', topic);
  await k.p.evaluate(() => { var t = helpTopic('request'); helpGo('flow', { flow: (t && t.flow) || 'p2p' }); }); await k.wait(1200);
  const svg = await k.p.evaluate(() => { var c = document.getElementById('hcanvas'); return c && c.querySelector('svg') ? c.querySelectorAll('svg g, svg rect').length : 0; });
  k.expect('its flowchart draws', svg > 3, svg);
  const flows = await k.p.evaluate(() => HELP.data.flows.map(f => f.id));
  k.expect('Help lists only kept flowcharts', flows.every(f => ['overview', 'p2p', 'grn', 'party', 'stock', 'warehouse', 'batches', 'approvals', 'setup', 'control', 'mywork'].includes(f)), flows);
  await k.shot('6-help');
  await k.done();
})();
