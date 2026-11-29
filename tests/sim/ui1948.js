// Drop 19.48 on screen, phone width, Malayalam: an item copied as a new one keeps its category, units, HSN and GST and rate;
// the name, code and barcodes are new; the item copied from is left as it was.
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Kumar', login: 'kumar1948@demo.in', roles: ['STORE_MGR'] }, dt), 'u'); const st = signInAs('kumar1948@demo.in', u.tempPin, '815948');
  const lk = ok(api('items.get', {}, dt), 'lk'), g5 = lk.taxes.find(t => t.rate === 5).id, catId = lk.categories[0].id;
  const sugar = ok(api('items.save', { name: 'Sugar 1 kg', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: g5, rate: 50, item_category_id: catId, barcode: '8901234500011', conversions: [{ uom: 'BAG', factor: 50 }], purchase_uom: 'BAG', reorder_level: 20 }, dt), 'sugar').item;
  ok(api('user.language', { lang: 'ml' }, st), 'ml');
  const k = await uikit('1948');
  await k.signIn('kumar1948@demo.in', '815948');
  await k.p.evaluate(id => openItem(id), sugar.id); await k.wait(1500);
  k.expect('the item shows Copy as a new item (Malayalam)', (await k.text()).includes('പുതിയ ഇനമായി പകർത്തുക'));
  await k.p.evaluate(() => itCopy()); await k.wait(600);
  k.expect('the copy has no name or code, the units and the barcode left behind', await k.p.evaluate(() => v('t_name') === '' && v('t_code') === '' && v('t_bar') === '' && v('t_uom') === 'KGS' && v('cu_0') === 'BAG' && v('t_hsn') === '1701'));
  k.expect('fits a phone', await k.fits()); await k.shot('1-copy');
  await k.p.fill('#t_name', 'Sugar 5 kg'); await k.p.evaluate(() => saveItem()); await k.wait(1200);
  const made = Store.find('mdm.item', i => i.name === 'Sugar 5 kg')[0] || {};
  const conv =Store.find('mdm.item_uom_conversion', c => c.item_id === made.id);
  k.expect('saved as a new item with the category, HSN, GST, reorder level and BAG = 50 KGS', made.id && made.id !== sugar.id && made.item_category_id === catId && made.hsn_sac === '1701' && made.tax_code_id === g5 && Number(made.reorder_level) === 20 && conv.some(c => c.uom_code === 'BAG' && Number(c.factor) === 50) && !made.barcode, made);
  const price = ok(api('items.get', { id: made.id }, dt), 'g').item.rate;
  k.expect('no price from a store manager, who does not keep prices', !price, price);
  const orig = Store.get('mdm.item', sugar.id);
  k.expect('the item copied from is left as it was', orig.name === 'Sugar 1 kg' && orig.barcode === '8901234500011' && orig.version === sugar.version);
  await k.done();
})();
