// Drop 23.3 on screen, phone width, Malayalam: the item form asks the Item type (goods only), the saved item keeps it, and the
// Items and Stock lists show one type when one is picked.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Kumar', login: 'kumar233@demo.in', roles: ['STORE_MGR'] }, dt), 'u'); const st = signInAs('kumar233@demo.in', u.tempPin, '815233');
  const lk = ok(api('items.get', {}, dt), 'lk'), g18 = lk.taxes.find(t => t.rate === 18).id, catId = lk.categories[0].id;
  const base = { base_uom: 'NOS', hsn_sac: '7326', kind: 'goods', tax_code_id: g18, item_category_id: catId };
  const lock = ok(api('items.save', Object.assign({ name: 'Padlock' }, base), dt), 'lock').item;
  ok(api('items.opening', { id: lock.id, qty: 5, unit_cost: 200 }, dt), 'open');
  ok(api('user.language', { lang: 'ml' }, st), 'ml');
  const k = await uikit('233');
  await k.signIn('kumar233@demo.in', '815233');
  await k.p.evaluate(() => openItem()); await k.wait(1500);
  k.expect('a new goods item asks the Item type, goods for resale first chosen (Malayalam)', await k.p.evaluate(() => !!$('#t_type') && v('t_type') === 'trading_good') && (await k.text()).includes('ഇനത്തിന്റെ തരം'));
  k.expect('fits a phone', await k.fits()); await k.shot('1-form');
  await k.p.fill('#t_name', 'MS Sheet 2 mm'); await k.p.fill('#t_hsn', '7208');
  await k.p.evaluate(() => { $('#t_type').value = 'raw_material'; });
  await k.p.evaluate(a => { $('#t_tax').value = a[0]; $('#t_cat').value = a[1]; }, [g18, catId]);
  await k.p.evaluate(() => saveItem()); await k.wait(1500);
  const made = Store.find('mdm.item', i => i.name === 'MS Sheet 2 mm')[0] || {};
  k.expect('saved as a raw material', made.item_type === 'raw_material', made.item_type);
  await k.p.evaluate(() => setKind('service')); await k.wait(400);
  k.expect('a service has no Item type', await k.p.evaluate(() => !$('#t_type')));
  await k.go('items'); await k.wait(1200);
  await k.p.evaluate(() => { const s = $('#iType_f'); s.value = 'raw_material'; s.onchange(); }); await k.wait(1200);
  const t1 = await k.p.evaluate(() => $('#ilist').innerText);
  k.expect('Items with Raw material picked show the sheet, not the padlock', t1.includes('MS Sheet 2 mm') && !t1.includes('Padlock'), t1.slice(0, 300));
  k.expect('the list says the type', t1.includes('അസംസ്കൃത വസ്തു'));
  await k.shot('2-items');
  await k.go('stock'); await k.wait(1200);
  await k.p.evaluate(() => { const s = $('#sType_f'); s.value = 'trading_good'; s.onchange(); }); await k.wait(1200);
  const t2 = await k.p.evaluate(() => $('#slist').innerText);
  k.expect('Stock with Goods for resale picked shows the padlock', t2.includes('Padlock'), t2.slice(0, 300));
  k.expect('fits a phone', await k.fits()); await k.shot('3-stock');
  await k.done();
})();
