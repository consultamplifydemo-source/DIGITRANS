// Drop 23.5 on screen, phone width, Malayalam: the Super admin adds a kind of business from the party form (it is picked at once),
// from the pop-up that adds a vendor, and on Parties › Kinds of business, where one is stopped.
const { signInAs, addUser } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Ravi', login: 'ravi235@demo.in', roles: ['CLIENT_SUPER'] }, dt), 'u'); const sa = signInAs('ravi235@demo.in', u.tempPin, '815235');
  ok(api('user.language', { lang: 'ml' }, sa), 'ml');
  const k = await uikit('235');
  await k.signIn('ravi235@demo.in', '815235');
  await k.p.evaluate(() => openParty(null, false, 'vendor')); await k.wait(1500);
  k.expect('the party form offers Add a kind of business (Malayalam)', (await k.text()).includes('ബിസിനസ് തരം ചേർക്കുക'));
  await k.p.fill('#p_name', 'Green Farms');
  await k.p.evaluate(() => kindAddOpen('p_business_category_id')); await k.wait(300);
  await k.p.fill('#p_business_category_id_kn', 'Organic manure');
  k.expect('fits a phone with the box open', await k.fits()); await k.shot('1-add');
  await k.p.evaluate(() => kindAddSave('p_business_category_id')); await k.wait(1500);
  const om = Store.find('mdm.business_category', b => b.name === 'Organic manure')[0] || {};
  k.expect('the kind is added under Our own', om.group_name === 'Our own', om);
  k.expect('… and picked on the form, with the name typed before still there', await k.p.evaluate(id => v('p_business_category_id') === id && v('p_name') === 'Green Farms', om.id));
  // the pop-up that adds a vendor from an order
  await k.p.evaluate(() => quickParty('vendor', function () {})); await k.wait(1500);
  await k.p.evaluate(() => kindAddOpen('qp_cat')); await k.wait(300);
  await k.p.fill('#qp_cat_kn', 'Packing materials'); await k.p.fill('#qp_cat_kg', 'Packing');
  await k.p.evaluate(() => kindAddSave('qp_cat')); await k.wait(1500);
  const pm = Store.find('mdm.business_category', b => b.name === 'Packing materials')[0] || {};
  k.expect('from the pop-up too, in the group typed, and picked', pm.group_name === 'Packing' && await k.p.evaluate(id => v('qp_cat') === id, pm.id), pm);
  await k.p.evaluate(() => closeModal());
  // Parties › Kinds of business
  await k.go('parties'); await k.wait(1200);
  k.expect('Parties has Kinds of business', (await k.text()).includes('ബിസിനസ് തരങ്ങൾ'));
  await k.p.evaluate(() => openKinds()); await k.wait(1500);
  const t = await k.text();
  k.expect('the page lists the starter groups and the new ones', t.includes('Manufacturing') && t.includes('Our own') && t.includes('Organic manure'));
  k.expect('fits a phone', await k.fits()); await k.shot('2-kinds');
  await k.p.evaluate(id => kindEdit(id, 'active'), pm.id); await k.wait(1500);
  k.expect('a kind is stopped from the page', Store.get('mdm.business_category', pm.id).is_active === false || String(Store.get('mdm.business_category', pm.id).is_active) === 'false');
  k.expect('… and shows Not in use', (await k.text()).includes('ഉപയോഗത്തിലില്ല')); await k.shot('3-stopped');
  await k.done();
})();
