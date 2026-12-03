// Drop 22 on screen, on a phone in Malayalam. The DigiTrans account picks Purchase desk on the Modules page's Product card with a
// reason; a purchase and stores person's Home then lacks Receive goods; the client's Super admin sees the card read-only.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const co = Store.all('mdm.company')[0].id;
  const mk = (name, login, roles, newPin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u ' + login).tempPin, newPin);
  const anu = mk('Anu Purchase', 'anu22u@demo.in', ['PURCHASE_EXEC', 'STOREKEEPER', 'STORE_MGR'], '583941');
  mk('Ravi Admin', 'ravi22u@demo.in', ['CLIENT_SUPER'], '583942');
  const g5 = ok(api('items.get', {}, dt), 'taxes').taxes.find(t => t.rate === 5).id;
  const item = ok(api('items.save', { name: 'Ghee Desk Test', base_uom: 'KGS', hsn_sac: '0405', kind: 'goods', tax_code_id: g5, rate: 100, item_category_id: Store.all('mdm.item_category')[0].id, reorder_level: 12, qty_tolerance_pct: 5 }, anu), 'item').item;
  ok(api('user.language', { lang: 'ml' }, dt), 'ml');
  ok(api('user.language', { lang: 'ml' }, anu), 'ml anu');

  const k = await uikit('22'), p = k.p;
  const homeTiles = () => p.evaluate(() => S.me.tiles.map(t => t.a));
  await k.signIn('anu22u@demo.in', '583941');
  k.expect('before: Home has Receive goods', (await homeTiles()).indexOf('receive') >= 0, await homeTiles());

  await k.signIn('digitrans.admin', '730519');
  await k.go('modules', 1500);
  k.expect('the Product card is at the top of Modules', !!(await p.$('#ptCard')) && (await p.evaluate(() => document.querySelector('main .card').id)) === 'ptCard');
  k.expect('four product buttons, Full system marked', (await p.$$('#ptCard [data-product]')).length === 4 && (await p.getAttribute('#ptCard [data-product=full]', 'aria-pressed')) === 'true');
  k.expect('the parts are switches', (await p.$$('#ptCard [data-part] [role=switch]')).length === PARTS_.length);
  k.expect('the card is in Malayalam', (await p.textContent('#ptCard')).includes('ഉൽപ്പന്നം') && (await p.textContent('#ptCard')).includes('പർച്ചേസ് ഡെസ്ക്'));
  k.expect('no Update before a change', !(await p.$('#ptApply')));
  k.expect('Modules fits the phone', await k.fits()); await k.shot('1-card');
  await p.click('#ptCard [data-product=desk]'); await k.wait(400);
  k.expect('Purchase desk marked, the other parts will turn off', (await p.getAttribute('#ptCard [data-product=desk]', 'aria-pressed')) === 'true' && (await p.$$('#ptCard [data-part].pending')).length === PARTS_.length - 1);
  k.expect('Update grey until a reason is written', await p.isDisabled('#ptApply'));
  await p.fill('#pt_reason', 'Bought the purchase desk'); await k.wait(200);
  k.expect('Update ready once the reason is there', !(await p.isDisabled('#ptApply')));
  k.expect('the picked card fits the phone', await k.fits()); await k.shot('2-desk');
  await p.click('#ptApply'); await k.wait(1500);
  k.expect('saved: product.code desk', String(Config.setting(co, 'product.code', '')) === 'desk');
  k.expect('saved: every part but desk off', Object.keys(dtPartsOff_(co)).sort().join() === PRODUCTS_.full.filter(c => c !== 'desk').sort().join());
  k.expect('the card redraws with Purchase desk marked and no Update', (await p.getAttribute('#ptCard [data-product=desk]', 'aria-pressed')) === 'true' && !(await p.$('#ptApply')));
  await k.shot('3-saved');

  await k.signIn('anu22u@demo.in', '583941');
  const after = await homeTiles();
  k.expect('after: Home lacks Receive goods, keeps Purchase orders', after.indexOf('receive') < 0 && after.indexOf('buy') >= 0, after);
  await k.shot('4-home');
  // Drop 22 task 4: the item form follows the parts: no stock, quality or storage sections in Purchase desk; the DigiTrans account sees them
  await p.evaluate(id => openItem(id), item.id); await k.wait(1500);
  k.expect('desk: the item form has no reorder level (stores off)', !(await p.$('#t_reorder')));
  k.expect('desk: the item form has no allowed extra on delivery (receiving off)', !(await p.$('#t_tol')));
  k.expect('desk: the item form has no Stock, quality and lab section', !(await p.$('#t_coa')) && !(await p.$('#t_count')));
  k.expect('desk: partOn says desk is on, stores off', await p.evaluate(() => partOn('desk') && !partOn('stores')));
  k.expect('desk: the item form fits the phone', await k.fits()); await k.shot('6-item-desk');
  await p.evaluate(() => { $('#t_name').value = 'Ghee Desk Tested'; saveItem(); }); await k.wait(1500);
  k.expect('desk: the item saved from the page (its name changed)', Store.get('mdm.item', item.id).name === 'Ghee Desk Tested', Store.get('mdm.item', item.id).name);
  k.expect('desk: saving the item from the page keeps its reorder level 12', Number(Store.get('mdm.item', item.id).reorder_level) === 12, Store.get('mdm.item', item.id).reorder_level);
  await k.signIn('digitrans.admin', '730519');
  await p.evaluate(id => openItem(id), item.id); await k.wait(1500);
  k.expect('the DigiTrans account sees the reorder level', !!(await p.$('#t_reorder')));
  await k.signIn('anu22u@demo.in', '583941');

  // Drop 22 task 6: the Sales product's Add stock page (goods found only; no take-out), on a phone in Malayalam
  ok(api('parts.apply', { product: 'sales', reason: 'sold' }, dt), 'sales product');
  await k.signIn('anu22u@demo.in', '583941');
  const tl = await homeTiles();
  k.expect('sales: Add stock on Home, Stock adjustments not', tl.indexOf('add_stock') >= 0 && tl.indexOf('adjustments') < 0, tl);
  await k.go('addStock', 1500);
  k.expect('Add stock: the page is in Malayalam', (await p.textContent('#app')).includes('സ്റ്റോക്ക് ചേർക്കുക'));
  k.expect('Add stock: no take out choice', !(await p.$('#aj_dir0')) && !!(await p.$('#as_it')));
  await p.selectOption('#as_it', item.id); await p.fill('#as_q', '6'); await p.fill('#as_c', '90'); await p.fill('#as_note', 'Found 6 on the shelf');
  k.expect('Add stock fits the phone', await k.fits()); await k.shot('7-add-stock');
  await p.evaluate(() => saveAddStock()); await k.wait(1500);
  const adjs = Store.find('purchase.inventory_adjustment', a => a.note === 'Found 6 on the shelf');
  k.expect('Add stock saved an adjustment from the page', adjs.length === 1, adjs.length);
  ok(api('parts.apply', { product: 'full', reason: 'back' }, dt), 'full again');
  await k.signIn('ravi22u@demo.in', '583942');
  await k.go('modules', 1500);
  k.expect('client Super admin: the card read-only (no buttons, no switches)', !!(await p.$('#ptCard')) && !(await p.$('#ptCard button')) && !(await p.$('#ptCard [role=switch]')));
  k.expect('client Super admin: names the product Purchase desk', (await p.textContent('#ptCard')).includes('Purchase desk'));
  k.expect('client Super admin: fits the phone', await k.fits()); await k.shot('5-client');
  await k.done();
})();
