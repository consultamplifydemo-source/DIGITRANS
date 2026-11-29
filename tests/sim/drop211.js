// Drop 21.1: rentals. Scaffolding (₹50 a day, ₹300 a week, deposit ₹500 each) billed as the service Scaffolding rent (18 %); 40 in
// stock. Sharma rents 10 by the day from 9 days ago: handed over, 10 leave the store for his site. Billed up to 3 days ago: 7 days ×
// 10 × ₹50 = ₹3,500 (a draft order). He returns 8 today with ₹600 damage: the last 3 days billed on 10 pieces (3 × 10 × ₹50 = ₹1,500)
// plus ₹600; 2 stay out; 38 in the store. Then the last 2 come back. A storekeeper hands over and takes back; sales bill.
const { check, signInAs, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const t = sales19('211'), { ok, dt } = t, err = r => (r.errors || []).map(e => e.message).join(' | ');
  check('off until DigiTrans switches the module on', !api('rnt.home', {}, t.tok.exec).ok);
  ok(api('modules.apply', { changes: [{ code: 'RNT', on: true }] }, dt), 'on');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const scaf = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Scaffolding set', hsn_sac: '7308', rate: 4000 }, dt), 'i').item;
  const rent = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Scaffolding rent', hsn_sac: '997313', rate: 1 }, dt), 's').item;
  [scaf, rent].forEach(i => ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, t.tok.acct), 'v'));
  ok(api('items.opening', { id: scaf.id, qty: 40, unit_cost: 2500 }, t.tok.store), 'o');
  let h = ok(api('rnt.itemSave', { itemId: scaf.id, rentItemId: rent.id, day: 50, week: 300, deposit: 500 }, t.tok.exec), 'item');
  const ri = h.items[0];
  check('scaffolding set up for rent: ₹50 a day, ₹300 a week, ₹500 deposit', ri.day === 50 && ri.week === 300 && ri.month === null && ri.deposit === 500);
  const day = n => dtYmd_(dtAddDays_(dtDay_(), n)), store = h.stores[0].id;
  let r = api('rnt.save', { customerPartyId: t.cust.partyId, from: day(-9), locationId: store, lines: [{ rentalItemId: ri.id, qty: 10, basis: 'month' }] }, t.tok.exec);
  check('a basis without a rate is refused', !r.ok && /No month rate/.test(err(r)), err(r));
  let x = ok(api('rnt.save', { customerPartyId: t.cust.partyId, from: day(-9), to: day(5), locationId: store, lines: [{ rentalItemId: ri.id, qty: 10, basis: 'day' }] }, t.tok.exec), 'save');
  check('a draft rental, RNT/…, deposit from the items: ₹5,000', /^RNT\//.test(x.no) && x.status === 'draft' && x.deposit === 5000, x);
  check('sales cannot hand it over', !api('rnt.out', { id: x.id, version: x.version }, t.tok.exec).ok);
  x = ok(api('rnt.out', { id: x.id, version: x.version }, t.tok.store), 'out');
  const inStore = () => Store.find('purchase.stock_balance', b => b.item_id === scaf.id && b.location_id === store).reduce((s, b) => s + Number(b.on_hand), 0);
  const site = Store.find('mdm.location', l => l.location_type === 'customer_site' && /Sharma/.test(l.name))[0];
  check('handed over: 30 left in the store, 10 at Sharma\'s site', x.status === 'out' && inStore() === 30 && Store.find('purchase.stock_balance', b => b.item_id === scaf.id && b.location_id === site.id).reduce((s, b) => s + Number(b.on_hand), 0) === 10);
  x = ok(api('rnt.bill', { id: x.id, upto: day(-3) }, t.tok.exec), 'bill1');
  const so1 = Store.get('sales.sales_order', x.made.id);
  check('billed up to 3 days ago: 7 days × 10 × ₹50 = ₹3,500 before GST, a draft order', so1.status === 'draft' && Number(so1.taxable_value) === 3500 && x.billedTo === day(-3), [so1.status, so1.taxable_value]);
  check('billing again for the same days gives nothing', !api('rnt.bill', { id: x.id, upto: day(-3) }, t.tok.exec).ok);
  r = api('rnt.back', { id: x.id, version: x.version, lines: [{ id: x.lines[0].id, qty: 8, damage: 600, note: '' }] }, t.tok.store);
  check('damage needs a word on what', !r.ok && /Say what was damaged/.test(err(r)), err(r));
  x = ok(api('rnt.back', { id: x.id, version: x.version, lines: [{ id: x.lines[0].id, qty: 8, damage: 600, note: 'Two bent pipes' }] }, t.tok.store), 'back1');
  const so2 = Store.get('sales.sales_order', x.made.id);
  check('8 back today: 3 days × 10 × ₹50 = ₹1,500 plus ₹600 damage = ₹2,100; 2 still out; 38 in the store', Number(so2.taxable_value) === 2100 && x.status === 'out' && x.lines[0].back === 8 && inStore() === 38, [so2.taxable_value, x.lines[0]]);
  x = ok(api('rnt.back', { id: x.id, version: x.version, lines: [{ id: x.lines[0].id, qty: 2 }] }, t.tok.store), 'back2');
  check('the last 2 back: returned, everything in the store', x.status === 'returned' && inStore() === 40 && !x.made, x.made);
  const k = await uikit('211');
  ok(api('user.language', { lang: 'ml' }, t.tok.exec), 'ml');
  await k.signIn(t.login('exec'), t.pin.exec); await k.go('rentals', 1500);
  let txt = await k.text();
  check('Rentals (Malayalam): the rental with its customer', txt.includes('വാടകകൾ') && txt.includes('Sharma'), txt.slice(0, 400));
  await k.p.evaluate(id => rnOpen(id), x.id); await k.wait(1000); txt = await k.text();
  check('the rental shows its two bills', (txt.match(/SO\//g) || []).length >= 2, txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-rental');
  done(); process.exit(process.exitCode || 0);
})();
