// The Sales app on screen, phone width, Hindi: the client's Super admin sees only this app's tiles (sales, CRM, counter, reports, admin;
// no purchase, HR or finance), the party form keeps Customer and offers a vendor only as an agent (no payment days or TDS), the item form
// keeps the selling price and has no reorder level, purchase rate or batches, the Company page keeps exports under LUT and the bank and cash
// accounts, Modules lists the app's 19 modules read-only, Users › Access lists only kept modules, and Help opens at Customer orders with the
// order-to-cash flowchart drawn.
const { signInAs, addUser } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const MODS = ['CORE', 'C1', 'C2', 'C3', 'C5', 'C9', 'C12', 'X1', 'X4', 'X6', 'X10', 'POS', 'ECM', 'DMS', 'COM', 'SUB', 'LOY', 'FRN', 'PRP'];
const GONE_TILES = ['buy', 'request', 'issue', 'grn', 'gate', 'inspect', 'pbills', 'pay', 'vendors', 'rfq', 'counts', 'batches', 'employees', 'payroll',
  'my_attendance', 'my_leave', 'recruitment', 'exits', 'coa', 'vouchers', 'books', 'finals', 'gst_returns', 'tds_returns', 'bank_recon', 'budgets',
  'fixed_assets', 'period_end', 'tasks', 'messages', 'group_report', 'group_balances', 'consol', 'production', 'tickets'];
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Ravi Admin', login: 'ravi@sales.in', roles: ['CLIENT_SUPER'] }, dt), 'super');
  const sup = signInAs('ravi@sales.in', u.tempPin, '815246');
  ok(api('user.language', { lang: 'hi' }, sup), 'hi');
  addUser(dt, 'Asha Sales', 'asha@sales.in', ['SALES_EXEC']);
  const k = await uikit('sales');
  await k.signIn('ravi@sales.in', '815246');
  const tiles = await k.p.evaluate(() => (S.me.tiles || []).map(t => t.a));
  k.expect('the Super admin sees sales, CRM, counter, reports and admin tiles', ['order', 'leads', 'quotes', 'pos', 'registers', 'users', 'switches'].every(a => tiles.includes(a)), tiles);
  k.expect('no purchase, HR or finance tile', !GONE_TILES.some(a => tiles.includes(a)), tiles.filter(a => GONE_TILES.includes(a)));
  k.expect('the home screen fits a phone', await k.fits()); await k.shot('1-home');

  // the party form: customer, and a vendor only as an agent
  await k.p.evaluate(() => openParty(null)); await k.wait(1500);
  const roles = await k.p.$$eval('[data-f=roles] button', bs => bs.map(b => b.getAttribute('onclick') || ''));
  k.expect('the party form offers the customer role', roles.some(o => /isCustomer/.test(o)), roles);
  await k.p.evaluate(() => { var b = [].slice.call(document.querySelectorAll('[data-f=roles] button')).filter(function (x) { return /isVendor/.test(x.getAttribute('onclick') || ''); })[0]; if (b) b.click(); }); await k.wait(600);
  k.expect('a vendor shows as an agent', /handshake/.test(await k.p.$eval('main', e => e.innerHTML)));
  k.expect('the party form has no vendor payment days, TDS or salesperson', !(await k.p.$('#ve_payment_term_id, #ve_tds_tax_code_id, #ve_tds_lower_rate, #cu_salesperson_employee_id, #cu_min_shelf_life_pct')));
  k.expect('the party form fits a phone', await k.fits());
  await k.shot('2-party');

  // the item form: selling price, MRP, lowest price; no buying, reorder or batch fields
  await k.p.evaluate(() => openItem(null)); await k.wait(1500);
  k.expect('the item form opened', !!(await k.p.$('#t_name')));
  k.expect('the item form keeps the selling price, MRP and lowest price', !!(await k.p.$('#t_rate')) && !!(await k.p.$('#t_mrp')) && !!(await k.p.$('#t_floor')));
  k.expect('the item form has no purchase rate, reorder level, batches or quality fields', !(await k.p.$('#t_prate, #t_reorder, #t_reorder_qty, #t_max, #t_track, #t_insp, #t_tol, #t_coa, #ts_card')));
  k.expect('the item form never offers By batch', !/By batch|track_batch/.test(await k.p.$eval('main', e => e.innerHTML)));
  await k.shot('3-item');

  // Company: exports under LUT stay; the bank and cash accounts card
  await k.go('company'); await k.wait(800);
  k.expect('the Company page keeps exports under LUT', !!(await k.p.$('#c_export_under_lut')));
  k.expect('the Company page lists the bank and cash accounts', /account_balance/.test(await k.p.$eval('#co_banks', e => e.innerHTML).catch(() => '')));

  // Modules: the app's 19, read-only for the client
  await k.go('modules');
  const mods = await k.p.$$eval('[data-mod]', xs => xs.map(x => x.getAttribute('data-mod')));
  k.expect('Modules lists the 19 modules of the app', mods.length === MODS.length && MODS.every(m => mods.includes(m)), mods);
  k.expect('the client cannot switch them', !(await k.p.$('main [role=switch]')));
  k.expect('no Products card', !(await k.p.$('#ptCard')));
  await k.shot('4-modules');

  // Users › Access: only kept modules
  const asha = Store.find('mdm.user', x => x.login === 'asha@sales.in')[0].id;
  await k.p.evaluate(id => openAccess(id), asha); await k.wait(1500);
  const amods = await k.p.$$eval('[data-mod]', xs => xs.map(x => x.getAttribute('data-mod')));
  k.expect('Access lists only kept modules', amods.length > 0 && amods.every(m => MODS.includes(m)), amods);
  await k.shot('5-access');

  // Help at Customer orders, the order-to-cash flowchart drawn
  await k.go('home');
  await k.p.evaluate(() => helpOpen('order')); await k.wait(1500);
  const topic = await k.p.evaluate(() => HELP.view + ':' + HELP.topic);
  k.expect('Help opens at the Customer orders topic', topic === 'topic:order', topic);
  await k.p.evaluate(() => helpGo('flow', { flow: 'o2c' })); await k.wait(1200);
  const svg = await k.p.evaluate(() => { var c = document.getElementById('hcanvas'); return c && c.querySelector('svg') ? c.querySelectorAll('svg g, svg rect').length : 0; });
  k.expect('the order-to-cash flowchart draws', svg > 3, svg);
  const flows = await k.p.evaluate(() => HELP.data.flows.map(f => f.id));
  k.expect('Help lists only kept flowcharts', flows.length > 0 && flows.every(f => ['overview', 'o2c', 'lead2order', 'party', 'approvals', 'setup', 'mywork', 'industry1', 'industry2'].includes(f)), flows);
  await k.shot('6-help');
  // commission: the agents' note on the plan form, and a month with an agent line offers the download (Accounts book and pay agents)
  await k.p.evaluate(() => { if (typeof helpClose === 'function') helpClose(); });
  await k.go('commission'); await k.wait(800);
  const note = await k.p.evaluate(() => { S.cm.d = S.cm.d || {}; S.cm.d.agents = (S.cm.d.agents && S.cm.d.agents.length) ? S.cm.d.agents : [{ id: 'a1', name: 'Agent One' }]; S.cm.d.categories = S.cm.d.categories || []; S.cm.d.items = S.cm.d.items || []; return { html: cmPlanMore({ agents: [], itemRates: [] }), cap: esc(T('app.cm_agents_note', '')) }; });
  k.expect('the plan form says Accounts book and pay the agents (no expense bill)', note.cap.length > 20 && note.html.indexOf(note.cap) >= 0 && !/expense bill|खर्च बिल|ചെലവ് ബില്ല/.test(note.html), note.html.slice(0, 300));
  await k.p.evaluate(() => { S.cr2 = { id: 'r1', version: 1, period: '2026-11', status: 'approved', total: 300, agentTotal: 100, staffTotal: 200, by: 'X', approvedBy: '', paidOn: '', banks: [], today: '2026-12-11', can: {}, lines: [{ id: 'l1', who: 'Staff One', agent: false, plan: 'P', base: 1000, itemBase: 0, itemAmount: 0, amount: 200, adjust: 0, note: '', total: 200 }, { id: 'l2', who: 'Agent One', agent: true, plan: 'P', base: 500, itemBase: 0, itemAmount: 0, amount: 100, adjust: 0, note: '', total: 100 }] }; PAGES.commissionRun(); });
  k.expect('a month with agents offers Download the agents\' commission', !!(await k.p.$('#cm_agcsv')));
  const csv = await k.p.evaluate(() => { var got = null, keep = window.csvDownload; window.csvDownload = function (n, h, r) { got = { n: n, h: h, r: r }; }; cmAgentsCsv(); window.csvDownload = keep; return got; });
  k.expect('the download has the agent lines only, five figures each', csv && csv.r.length === 1 && csv.r[0][0] === 'Agent One' && csv.h.length === 6, csv);
  await k.done();
})();
