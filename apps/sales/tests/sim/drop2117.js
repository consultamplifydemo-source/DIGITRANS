// Drop 21.17: properties and rent. Shop 3 is let to Sharma from 15 October 2025 at ₹20,000 a month, 5 % more each year, billed on
// the 5th. By 29 November 2026: 14 months due (October 2025, from its start day, to November 2026), the first twelve at ₹20,000 and
// October and November 2026 at ₹21,000; the night bills them once. Flat 4B (ours) is listed for sale at ₹60 lakh; the deal at ₹58
// lakh to Nair with ₹50,000 brokerage: a draft order, and the flat is sold. A leaking tap is repaired for ₹800.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
shift = new Real('2026-11-29T10:00:00+05:30').getTime() - Real.now();
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2117'), { ok, tok, dt } = s;
  // Sales app: every module starts on at install, so DigiTrans switches PRP off first (through the server as it is) to see it closed
  ok(apiRaw('modules.apply', { changes: [{ code: 'PRP', on: false }] }, dt), 'off');
  check('off until DigiTrans switches the module on', !api('prp.home', {}, tok.exec).ok);
  ok(apiRaw('modules.apply', { changes: [{ code: 'PRP', on: true }] }, dt), 'mods');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const svc = name => { const i = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name, hsn_sac: '997212', rate: 1 }, dt), name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, tok.acct), 'v'); return i; };
  const rent = svc('Shop rent'), brok = svc('Brokerage');
  ok(api('prp.save', { name: 'Shop 3', kind: 'shop', area: 400, address: 'MG Road' }, tok.exec), 'p1');
  let h = ok(api('prp.save', { name: 'Flat 4B', kind: 'flat', area: 1200 }, tok.exec), 'p2');
  const shop = h.properties.find(x => x.name === 'Shop 3'), flat = h.properties.find(x => x.name === 'Flat 4B');
  h = ok(api('prp.lease', { propertyId: shop.id, partyId: s.cust.partyId, start: '2025-10-15', rent: 20000, increase: 5, deposit: 100000, dueDay: 5, serviceItemId: rent.id }, tok.exec), 'lease');
  check('a second lease on Shop 3 is refused', !api('prp.lease', { propertyId: shop.id, partyId: s.cust.partyId, start: '2026-01-01', rent: 1, dueDay: 1, serviceItemId: rent.id }, tok.exec).ok);
  const L = h.leases[0];
  check('14 months to bill; the rent now ₹21,000', L.toBill === 14 && L.now === 21000, [L.toBill, L.now]);
  const user = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
  check('the night bills 14 rent orders, then none', dtPrpNightly_(user) === '14 rent orders' && dtPrpNightly_(user) === '0 rent orders');
  const bills = Store.find('ops.lease_bill', b => b.lease_id === L.id).sort((a, b) => a.period.localeCompare(b.period));
  check('October 2025 to September 2026 at ₹20,000; October and November 2026 at ₹21,000', bills[0].period === '2025-10' && bills.slice(0, 12).every(b => Number(b.amount) === 20000) && bills.slice(12).every(b => Number(b.amount) === 21000) && bills[13].period === '2026-11', bills.map(b => b.period + ':' + b.amount).join(' '));
  const so = Store.get('sales.sales_order', bills[13].sales_order_id);
  check('each a draft order to Sharma', so.status === 'draft' && Number(so.taxable_value) === 21000 && so.customer_party_id === s.cust.partyId);
  h = ok(api('prp.list', { propertyId: flat.id, purpose: 'sale', price: 6000000 }, tok.exec), 'list');
  check('listed once', !api('prp.list', { propertyId: flat.id, purpose: 'rent', price: 1 }, tok.exec).ok);
  const nair = s.customer('Nair', '9847217171');
  h = ok(api('prp.deal', { id: h.listings[0].id, partyId: nair.partyId, value: 5800000, brokerage: 50000, serviceItemId: brok.id }, tok.exec), 'deal');
  check('the deal: ₹50,000 brokerage as a draft order to Nair; Flat 4B sold', Number(Store.get('sales.sales_order', h.order.id).taxable_value) === 50000 && h.properties.find(x => x.id === flat.id).status === 'sold' && h.listings[0].status === 'deal');
  h = ok(api('prp.fix', { propertyId: shop.id, issue: 'Leaking tap' }, tok.exec), 'fix');
  const f = h.fixes[0];
  h = ok(api('prp.fix', { id: f.id, version: f.version, cost: 800 }, tok.exec), 'fixed');
  check('the tap repaired for ₹800', h.fixes.length === 0 && Number(Store.get('ops.maintenance', f.id).cost) === 800);
  const k = await uikit('2117');
  ok(api('user.language', { lang: 'ml' }, tok.exec), 'ml');
  await k.signIn(s.login('exec'), s.pin.exec); await k.go('properties', 1500);
  const txt = await k.text();
  check('Leases (Malayalam): Shop 3 let to Sharma', txt.includes('ലീസുകൾ') && txt.includes('Shop 3') && txt.includes('Sharma'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-leases');
  done(); process.exit(process.exitCode || 0);
})();
