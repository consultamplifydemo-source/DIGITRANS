// Drop 25 on screen: department dashboards. A sales executive on a phone in Malayalam opens the Sales dashboard (no HR one),
// arranges it (switches a widget off, saves: gone, still gone after opening it again; Back to my defaults brings it back);
// the client's Super admin on a desktop finds the Dashboards card on Users › Access; the GM (no Users screen) locks a widget for the
// executive from People's dashboards, in Hindi, with a reason (the executive then sees the padlock and no switch for it); the DigiTrans account sees the Dashboard defaults card on Modules; the Stores tile opens the new page.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles) => { const r = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, r.tempPin, '583925'); };
  const se = mk('Sara Exec', 'sara.ui25@demo.in', ['SALES_EXEC']);
  mk('Ravi Super', 'ravi.ui25@demo.in', ['CLIENT_SUPER']);
  const gm = mk('Gita GM', 'gita.ui25@demo.in', ['GM']);
  ok(api('user.language', { lang: 'hi' }, gm), 'hi');
  mk('Suresh Stores', 'suresh.ui25@demo.in', ['STORE_MGR']);
  ok(api('user.language', { lang: 'ml' }, se), 'ml');
  const seId = ok(api('me', {}, se), 'me').id;
  const lay = () => ok(api('dash.get', { dept: 'sales', slow: false }, se), 'get').layout;

  const k = await uikit('25', { width: 375, height: 812 });
  const p = k.p;
  p.on('dialog', d => d.accept('ok'));
  const cards = () => p.$$eval('#app .dashgrid .dcard[data-w]', xs => xs.map(x => x.getAttribute('data-w')));

  // ---- 1. the sales executive, phone, Malayalam
  await k.signIn('sara.ui25@demo.in', '583925');
  const tiles = await p.evaluate(() => S.me.tiles.map(t => t.a));
  k.expect('Home has the Sales dashboard tile, not the HR one', tiles.includes('dash_sales') && !tiles.includes('dash_hr'), tiles);
  await p.evaluate(() => { var t = S.me.tiles.filter(x => x.a === 'dash_sales')[0]; go(t.page, false, t.a); }); await k.wait(1500);
  let t = await k.text();
  const shown = lay().filter(l => l.shown).map(l => l.id);
  k.expect('the page shows the shown widgets as cards', JSON.stringify(await cards()) === JSON.stringify(shown) && shown.length > 1, { cards: await cards(), shown });
  k.expect('… with Malayalam captions (the page title and a widget name)', t.includes('വിൽപ്പന') && t.includes('എന്റെ ലക്ഷ്യം'));
  k.expect('the dashboard fits a phone', await k.fits());
  await k.shot('1-sales-ml');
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
  await p.evaluate(() => go('dash', false, 'dash_sales')); await k.wait(1500);
  k.expect('still gone when the dashboard is opened again', !(await cards()).includes(off));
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
  const gmTile = await p.evaluate(() => (S.me.tiles.filter(x => x.page === 'dash')[0] || {}).a);
  await p.evaluate(a => go('dash', false, a), gmTile); await k.wait(1500);
  t = await k.text();
  k.expect('the GM\'s dashboard offers People\'s dashboards, in Hindi', !!(await p.$('#dashPeopleBtn')) && t.includes('लोगों के डैशबोर्ड'), gmTile);
  await p.click('#dashPeopleBtn'); await k.wait(1500);
  k.expect('… listing the executive', !!(await p.$('button[data-u="' + seId + '"]')));
  await p.click('button[data-u="' + seId + '"]'); await k.wait(1500);
  k.expect('… which opens the Dashboards card for her', !!(await p.$('#dashAccCard')));
  const lockId = shown[1];
  await p.click('#dashAccCard [data-dw="' + lockId + '"] button[data-st="show"]'); await k.wait(300);
  await p.check('#dashAccCard [data-dw="' + lockId + '"] input[type=checkbox]'); await k.wait(300);
  k.expect('Update stays grey until a reason is typed', await p.$eval('#dashAccSave', b => b.disabled));
  await p.fill('#dash_acc_why', 'Must follow the waiting orders'); await k.wait(300);
  k.expect('the card fits a desktop', await k.fits());
  await k.shot('4-access');
  await p.click('#dashAccSave'); await k.wait(1500);
  const row = Store.find('mdm.user_widget', r => r.user_id === seId && r.widget_id === lockId)[0];
  k.expect('the widget is locked shown for the executive, with the reason, by the GM', !!row && String(row.locked) === 'true' && String(row.shown) === 'true' && row.reason === 'Must follow the waiting orders' && row.set_by === ok(api('me', {}, gm), 'me').id, row);
  k.expect('after the lock the card still fits', await k.fits() && !!(await p.$('#dashAccCard [data-dw="' + lockId + '"] input[type=checkbox]:checked')));
  await p.setViewportSize({ width: 375, height: 812 });
  await k.signIn('sara.ui25@demo.in', '583925');
  await p.evaluate(() => go('dash', false, 'dash_sales')); await k.wait(1500);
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
  k.expect('Modules has the Dashboard defaults card listing the widgets', !!(await p.$('#dashDefCard')) && t.includes('Dashboard defaults') && t.includes('Sales this month') && t.includes('Stock value'));
  await p.click('#dashDefCard details summary'); await k.wait(300);
  await p.click('#dashDefCard button[data-dd="sales_month"]'); await k.wait(500);
  k.expect('Change opens the role chips with a reason', !!(await p.$('#modal .chips button[aria-pressed]')) && !!(await p.$('#dd_reason')));
  await p.click('#modal .chips button[data-role="SALES_EXEC"]'); await p.fill('#dd_reason', 'Sellers watch the monthly total'); await k.wait(300);
  await k.shot('6-defaults');
  await p.click('#ddSave'); await k.wait(1500);
  const def = Store.find('cfg.dashboard_widget', r => r.widget_id === 'sales_month')[0];
  k.expect('the default is saved with SALES_EXEC added', !!def && def.default_roles.split(',').includes('SALES_EXEC') && !!def.tuned_by, def);

  // ---- 4. the Stores tile opens the new page; Stock value still opens the old Stores dashboard
  await p.setViewportSize({ width: 375, height: 812 });
  await k.signIn('suresh.ui25@demo.in', '583925');
  const st = await p.evaluate(() => S.me.tiles.filter(x => x.a === 'stores_dash')[0]);
  k.expect('the Stores dashboard tile opens the dashboard page for stores', st && st.page === 'dash' && st.dept === 'stores', st);
  await p.evaluate(() => go('dash', false, 'stores_dash')); await k.wait(1500);
  k.expect('… with its cards', (await cards()).includes('st_value'));
  k.expect('… a button to the full Stores dashboard for those who hold the stock report', !!(await p.$('#dashFull')));
  k.expect('… and the dashboard is kept for a refresh after Back', await p.evaluate(() => sessionStorage.getItem('dt_dash')) === 'stores');
  await p.click('.dcard[data-w="st_value"] .dopen'); await k.wait(1500);
  k.expect('Stock value opens the old Stores dashboard', (await k.text()).includes('Top 10 by value') || (await k.text()).includes('last 30 days'));
  await k.done();
})();
