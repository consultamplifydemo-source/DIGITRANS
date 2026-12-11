// Purchase & Stores app, on screen at phone width: client stock's Monthly bill. The month is billed with Record this month's
// bill; no error on the page, the message and the banner carry the amount (₹4,180) and the day, as the server records it
// (ops.warehouse_bill, no sales order). Figures as drop214.js.
const { signInAs, party } = require('./lib.js');
const hr20 = require('./hr20.js');
const uikit = require('./uikit.js');
(async () => {
  const t = hr20('219'), { ok } = t;
  t.mods(['WMS']);
  const cu = ok(api('parties.save', party({ name: 'Milma', phone: '9847321402' }), t.dt), 'c').party;
  const lk = ok(api('items.get', {}, t.dt), 'tx'), g18 = lk.taxes.find(x => x.rate === 18).id;
  const svc = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Warehousing services', hsn_sac: '996729', item_category_id: lk.categories[0].id }, t.dt), 'svc').item;
  const it = ok(api('cs.itemSave', { partyId: cu.id, name: 'Butter cartons', uom: 'carton', storage: 2, inRate: 5, outRate: 4, serviceItemId: svc.id }, t.T.gm), 'item').items[0];
  ok(api('cs.move', { kind: 'in', itemId: it.id, qty: 100, on: '2026-10-10', place: 'Bay A', ref: 'DN-77' }, t.T.sm), 'in');
  ok(api('cs.move', { kind: 'out', itemId: it.id, qty: 40, on: '2026-10-21', place: 'Bay A', ref: 'INS-1' }, t.T.sm), 'out');
  const k = await uikit('214');
  await k.signIn(t.L.gm, t.PIN.gm); await k.go('clientStock', 1500);
  await k.p.evaluate(a => { S.csTab = 'bill'; S.csParty = a; S.csPer = '2026-10'; drawClientStock(); }, cu.id); await k.wait(1500);
  let txt = await k.text();
  k.expect('the bill so far is ₹4,180 with Record this month\'s bill', txt.includes('4,180') && txt.includes('Record this month\'s bill') && !txt.includes('Make the order'), txt.slice(0, 600));
  await k.shot('1-preview');
  await k.p.evaluate(() => csBill()); await k.wait(1500);
  const wb = Store.find('ops.warehouse_bill', b => b.customer_party_id === cu.id && b.period === '2026-10');
  k.expect('the bill is recorded once', wb.length === 1 && Number(wb[0].amount) === 4180, wb.length);
  txt = await k.text();
  const banner = await k.p.evaluate(() => { const b = document.querySelector('#cb2_out .banner'); return b ? b.innerText : ''; });
  k.expect('the banner says Billed with the amount and no undefined', /Billed/.test(banner) && banner.includes('4,180') && !/undefined/.test(banner), banner);
  const toasts = await k.p.evaluate(() => { const x = document.querySelector('#toasts'); return x ? x.innerText : ''; });
  k.expect('the message carries the amount', toasts.includes('4,180') && !/undefined/.test(toasts), toasts);
  k.expect('the button is gone once billed', !txt.includes('Record this month\'s bill'));
  k.expect('fits a phone', await k.fits()); await k.shot('2-billed');
  await k.done();
})();
