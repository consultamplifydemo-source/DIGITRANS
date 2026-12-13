// Drop 25 on screen: department dashboards. Drop 25.1: a department opens on its dashboard (no dashboard tiles), its tasks below
// under Work in {department}; Back from a task returns to it and a refresh keeps it; the side menu's department headings open it.
// Purchase & Stores app: a purchase executive on a phone in Malayalam opens the Purchase department (no Sales or HR one; this app
// has Purchase, Stores and Accounts dashboards only),
// arranges it (switches a widget off, saves: gone, still gone after opening it again; Back to my defaults brings it back);
// the client's Super admin on a desktop finds the Dashboards card on Users › Access; the GM (no Users screen) locks a widget for the
// executive from People's dashboards (on the Stores page: the app has no Management department), in Hindi, with a reason (the executive then sees the padlock and no switch for it); the DigiTrans account sees the Dashboard defaults card on Modules; the Stores tile opens the new page.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const DD = JSON.stringify(require('./dictionary.json')), cap = (key, lang) => { const i = DD.indexOf('["' + key + '",'); if (i < 0) return key; const row = JSON.parse(DD.slice(i, DD.indexOf(']', i) + 1)); return row[row.length - { en: 3, hi: 2, ml: 1 }[lang]]; };   // ui_text [key, en, hi, ml]; ui_action [key, icon, module, en, hi, ml]
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles) => { const r = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, r.tempPin, '583925'); };
  const se = mk('Sara Exec', 'sara.ui25@demo.in', ['PURCHASE_EXEC']);
  mk('Ravi Super', 'ravi.ui25@demo.in', ['CLIENT_SUPER']);
  const gm = mk('Gita GM', 'gita.ui25@demo.in', ['GM']);
  ok(api('user.language', { lang: 'hi' }, gm), 'hi');
  mk('Suresh Stores', 'suresh.ui25@demo.in', ['STORE_MGR']);
  ok(api('user.language', { lang: 'ml' }, se), 'ml');
  const seId = ok(api('me', {}, se), 'me').id;
  const lay = () => ok(api('dash.get', { dept: 'purchase', slow: false }, se), 'get').layout;

  const k = await uikit('25', { width: 375, height: 812 });
  const p = k.p;
  p.on('dialog', d => d.accept('ok'));
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };   // messages stay until tapped (17.8): tap them away as a person would
  const cards = () => p.$$eval('#app .dashgrid .dcard[data-w]', xs => xs.map(x => x.getAttribute('data-w')));

  // ---- 1. the purchase executive, phone, Malayalam
  await k.signIn('sara.ui25@demo.in', '583925');
  const me1 = await p.evaluate(() => ({ tiles: S.me.tiles.map(t => t.a + '|' + t.page), depts: S.me.dashDepts }));
  k.expect('no dashboard tile is sent or drawn anywhere', !me1.tiles.some(x => /^(dash_|stores_dash)|\|dash$/.test(x)) && !(await p.$('#app .tile[onclick*="\'dash\'"]')), me1.tiles);
  k.expect('Home shows the Purchase department, no Sales, HR or Management one', !!(await p.$('.tile.grp[data-g="purchase"]')) && !(await p.$('.tile.grp[data-g="hr"]')) && !(await p.$('.tile.grp[data-g="mgmt"]')) && me1.depts.includes('purchase') && !me1.depts.some(d => /^(sales|hr|ops|mgmt)$/.test(d)), me1.depts);
  k.expect('… a department tile for every dashboard the person has', (await p.$$eval('.tile.grp[data-g]', xs => xs.map(x => x.getAttribute('data-g')))).filter(g => me1.depts.includes(g)).length === me1.depts.length);
  k.expect('Home has no Home screen switch', !(await p.$('.card .chips button[onclick*="home.layout"]')));
  await k.shot('0-home-ml');
  await p.click('.tile.grp[data-g="purchase"]'); await k.wait(1500);
  let t = await k.text();
  const shown = lay().filter(l => l.shown).map(l => l.id);
  k.expect('the Purchase department opens on its dashboard cards', JSON.stringify(await cards()) === JSON.stringify(shown) && shown.length > 1 && await p.evaluate(() => S.page === 'group' && S.grp === 'purchase'), { cards: await cards(), shown });
  k.expect('… with Malayalam captions (the page title and a widget name)', t.includes(cap('grp_purchase', 'ml')) && t.includes(cap('dash.' + shown[0], 'ml')), [cap('grp_purchase', 'ml'), cap('dash.' + shown[0], 'ml')]);
  const work = await p.$$eval('#deptWork + .grid .tile', xs => xs.map(x => x.textContent.trim()));
  k.expect('… and the Purchase tasks below the cards, under Work in Purchase', work.length >= 2 && (await p.textContent('#deptWork')).includes(cap('grp_purchase', 'ml')) && await p.evaluate(() => { var h = document.getElementById('deptWork'), g = document.querySelector('#app .dashgrid'); return !!g && !!(g.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING); }), work);
  k.expect('the department page fits a phone', await k.fits());
  await k.shot('1-purchase-ml');
  await p.click('#deptWork + .grid .tile >> nth=0'); await k.wait(1200);
  const fnPage = await p.evaluate(() => S.page);
  k.expect('a task opens its screen', fnPage !== 'group' && fnPage !== 'home', fnPage);
  await p.evaluate(() => back()); await k.wait(1500);
  k.expect('Back from the task returns to the Purchase department page', await p.evaluate(() => S.page === 'group' && S.grp === 'purchase') && (await cards()).length === shown.length && !!(await p.$('#deptWork')));
  await p.reload(); await k.wait(2000);
  k.expect('a refresh keeps the department', await p.evaluate(() => S.page === 'group' && S.grp === 'purchase') && (await cards()).length === shown.length);
  await p.evaluate(() => go('home', true)); await k.wait(600);
  await p.evaluate(() => go('dash', false, 'dash_purchase')); await k.wait(1500);
  k.expect('an old dashboard link opens the department page', await p.evaluate(() => S.page === 'group' && S.grp === 'purchase') && !!(await p.$('#deptWork')));
  await p.evaluate(() => go('home', true)); await k.wait(600);
  await p.evaluate(() => go('dash', false, 'ops')); await k.wait(800);
  k.expect('a link to a dashboard the person does not have opens Home, not an empty page', await p.evaluate(() => S.page === 'home') && !!(await p.$('.tile.grp[data-g="purchase"]')), await p.evaluate(() => ({ page: S.page, grp: S.grp, groups: tilesByGroup().map(x => x.g) })));
  await p.evaluate(() => go('group', false, 'purchase')); await k.wait(1500);
  await p.evaluate(() => signOutLocal());
  k.expect('signing out forgets the dashboard drawn for this person', await p.evaluate(() => S.dash === null && S.dashDept === null && !sessionStorage.getItem('dt_dash')));
  await k.signIn('sara.ui25@demo.in', '583925');
  await p.evaluate(() => go('group', false, 'purchase')); await k.wait(1500);
  await p.click('#dashArrangeBtn'); await k.wait(500);
  k.expect('Arrange shows a switch on each card', (await p.$$('#app .dcard [role=switch]')).length === lay().length);
  k.expect('… and Save stays grey until something changes', await p.$eval('#dashSave', b => b.disabled));
  const off = shown[0];
  await p.click('.dcard[data-w="' + off + '"] [role=switch]'); await k.wait(300);
  k.expect('switching one off opens Save', await p.$eval('#dashSave', b => !b.disabled));
  k.expect('arranging fits a phone', await k.fits());
  await k.shot('2-arrange');
  await p.click('#dashSave'); await k.wait(1500);
  k.expect('saved: the card is gone', !(await cards()).includes(off) && (await cards()).length === shown.length - 1, await cards());
  k.expect('… and the server keeps it hidden', lay().find(l => l.id === off).shown === false);
  await p.evaluate(() => { go('home', true); }); await k.wait(600);
  await p.click('.tile.grp[data-g="purchase"]'); await k.wait(1500);
  k.expect('still gone when the department is opened again', !(await cards()).includes(off));
  await p.click('#dashArrangeBtn'); await k.wait(500);
  await p.click('#dashReset'); await k.wait(1500);
  k.expect('Back to my defaults: the card is back', (await cards()).includes(off) && lay().find(l => l.id === off).shown === true);
  await k.shot('3-back');

  // ---- 2. the Super admin on a desktop sees the Dashboards card on Users › Access; the GM locks a widget for the executive
  await p.setViewportSize({ width: 1280, height: 900 });
  await k.signIn('ravi.ui25@demo.in', '583925');
  await p.evaluate(id => openAccess(id), seId); await k.wait(1500);
  t = await k.text();
  k.expect('Users › Access has the Dashboards card', !!(await p.$('#dashAccCard')) && t.includes('Dashboards'));
  await k.signIn('gita.ui25@demo.in', '583925');
  const gmDepts = await p.evaluate(() => S.me.dashDepts);
  k.expect('the GM has the Stores department in the side menu, a heading that opens it (no Management here)', gmDepts.includes('stores') && !gmDepts.includes('mgmt') && !!(await p.$('#side .sg[data-g="stores"]')), gmDepts);
  k.expect('… and the side menu lists no dashboard rows', !(await p.$('#side .sl[onclick*="\'dash\'"]')));
  await p.click('#side .sg[data-g="stores"]'); await k.wait(1500);
  t = await k.text();
  k.expect('… which opens the Stores page on its cards, the heading highlighted', await p.evaluate(() => S.page === 'group' && S.grp === 'stores') && (await cards()).length > 0 && !!(await p.$('#side .sg.on[data-g="stores"]')) && t.includes(cap('grp_stores', 'hi')));
  await k.shot('3b-stores-desktop');
  k.expect('the GM\'s dashboard offers People\'s dashboards, in Hindi', !!(await p.$('#dashPeopleBtn')) && t.includes(cap('dash.people', 'hi')));
  await p.click('#dashPeopleBtn'); await k.wait(1500);
  k.expect('… listing the executive', !!(await p.$('button[data-u="' + seId + '"]')));
  await p.click('button[data-u="' + seId + '"]'); await k.wait(1500);
  k.expect('… which opens the Dashboards card for her', !!(await p.$('#dashAccCard')));
  const lockId = shown[1];
  await p.click('#dashAccCard [data-dw="' + lockId + '"] button[data-st="show"]'); await k.wait(300);
  await p.check('#dashAccCard [data-dw="' + lockId + '"] input[type=checkbox]'); await k.wait(300);
  k.expect('Update stays grey until a reason is typed', await p.$eval('#dashAccSave', b => b.disabled));
  await p.fill('#dash_acc_why', 'Must follow the late orders'); await k.wait(300);
  k.expect('the card fits a desktop', await k.fits());
  await k.shot('4-access');
  await p.click('#dashAccSave'); await k.wait(1500);
  const row = Store.find('mdm.user_widget', r => r.user_id === seId && r.widget_id === lockId)[0];
  k.expect('the widget is locked shown for the executive, with the reason, by the GM', !!row && String(row.locked) === 'true' && String(row.shown) === 'true' && row.reason === 'Must follow the late orders' && row.set_by === ok(api('me', {}, gm), 'me').id, row);
  k.expect('after the lock the card still fits', await k.fits() && !!(await p.$('#dashAccCard [data-dw="' + lockId + '"] input[type=checkbox]:checked')));
  await p.setViewportSize({ width: 375, height: 812 });
  await k.signIn('sara.ui25@demo.in', '583925');
  await p.click('.tile.grp[data-g="purchase"]'); await k.wait(1500);
  k.expect('the executive sees the padlock on it', !!(await p.$('.dcard[data-w="' + lockId + '"] .dlock')));
  k.expect('… on a phone the padlock alone, its words in the label', await p.$eval('.dcard[data-w="' + lockId + '"] .dlock', x => /Gita/.test(x.getAttribute('aria-label')) && getComputedStyle(x.querySelector('.dlt')).display === 'none'));
  k.expect('the locked dashboard fits a phone', await k.fits());
  await p.click('#dashArrangeBtn'); await k.wait(500);
  k.expect('… and no switch on it while arranging', !(await p.$('.dcard[data-w="' + lockId + '"] [role=switch]')) && !!(await p.$('.dcard[data-w="' + lockId + '"] .dlock')));
  k.expect('… the others still have their switch', (await p.$$('#app .dcard [role=switch]')).length === lay().length - 1);
  await k.shot('5-locked');

  // ---- 3. DigiTrans: Modules › Dashboard defaults
  await p.setViewportSize({ width: 1280, height: 900 });
  await k.signIn('digitrans.admin', '730519');
  await k.go('modules', 2000);
  t = await k.text();
  k.expect('Modules has the Dashboard defaults card listing the widgets', !!(await p.$('#dashDefCard')) && t.includes('Dashboard defaults') && t.includes('Late purchase orders') && t.includes('Stock value') && !t.includes('Sales this month'));
  await p.click('#dashDefCard details summary'); await k.wait(300);
  await p.click('#dashDefCard button[data-dd="pur_late"]'); await k.wait(500);
  k.expect('Change opens the role chips with a reason', !!(await p.$('#modal .chips button[aria-pressed]')) && !!(await p.$('#dd_reason')));
  await p.click('#modal .chips button[data-role="STOREKEEPER"]'); await p.fill('#dd_reason', 'The store follows late deliveries'); await k.wait(300);
  await k.shot('6-defaults');
  await p.click('#ddSave'); await k.wait(1500);
  const def = Store.find('cfg.dashboard_widget', r => r.widget_id === 'pur_late')[0];
  k.expect('the default is saved with STOREKEEPER added', !!def && def.default_roles.split(',').includes('STOREKEEPER') && !!def.tuned_by, def);

  // ---- 4. the Stores tile opens the new page; Stock value still opens the old Stores dashboard
  await p.setViewportSize({ width: 375, height: 812 });
  await k.signIn('suresh.ui25@demo.in', '583925');
  const st = await p.evaluate(() => ({ depts: S.me.dashDepts, tile: S.me.tiles.some(x => x.a === 'stores_dash'), ops: S.me.tiles.some(x => x.g === 'ops') || S.me.dashDepts.includes('ops') }));
  k.expect('the store manager has the Stores department, no Stores dashboard tile', st.depts.includes('stores') && !st.tile, st);
  k.expect('no Production and operations department in this app', !(await p.$('.tile.grp[data-g="ops"]')) && !st.ops, st);
  await p.click('.tile.grp[data-g="stores"]'); await k.wait(1500);
  k.expect('… which opens on its cards', (await cards()).includes('st_value') && !!(await p.$('#deptWork')));
  k.expect('… a button to the full Stores dashboard for those who hold the stock report', !!(await p.$('#dashFull')));
  k.expect('… and the dashboard is kept for a refresh after Back', await p.evaluate(() => sessionStorage.getItem('dt_dash')) === 'stores');
  await p.click('.dcard[data-w="st_value"] .dopen'); await k.wait(1500);
  k.expect('Stock value opens the old Stores dashboard', (await k.text()).includes('Top 10 by value') || (await k.text()).includes('last 30 days'));
  await p.evaluate(() => back()); await k.wait(1500);
  k.expect('Back from it returns to the Stores department page', await p.evaluate(() => S.page === 'group' && S.grp === 'stores') && (await cards()).includes('st_value'));
  await k.done();
})();
