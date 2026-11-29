// Drop 21.20: collection and weighing. Kalamassery route: Raj Scrap (we buy) and Sharma's shop (we bill ₹2 a kg for collecting).
// A round goes out. PET bottles from Raj: 1,250 − 250 = 1,000 kg at ₹12: a draft purchase order of ₹12,000. Cardboard from Sharma:
// 800 − 300 = 500 kg: a draft order of ₹1,000, and 500 kg of cardboard in stock at no cost. A tare above the gross is refused.
const { check, signInAs, party, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2120'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ');
  check('off until DigiTrans switches the module on', !api('wst.home', {}, tok.store).ok);
  ok(api('modules.apply', { changes: [{ code: 'WST', on: true }] }, dt), 'mods');
  const pu = ok(api('users.save', { name: 'Priya', login: 'priya2120@demo.in', roles: ['PURCHASE_EXEC'] }, dt), 'p'), pexec = signInAs('priya2120@demo.in', pu.tempPin, '704220');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const item = (b) => { const i = ok(api('items.save', Object.assign({ tax_code_id: g18, rate: 10 }, b), dt), b.name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, tok.acct), 'v'); return i; };
  const pet = item({ name: 'PET bottles grade A', base_uom: 'KGS', hsn_sac: '3915' }), card = item({ name: 'Cardboard', base_uom: 'KGS', hsn_sac: '4707' }), coll = item({ name: 'Waste collection', kind: 'service', base_uom: 'NOS', hsn_sac: '999431' });
  const raj = ok(api('parties.save', party({ name: 'Raj Scrap', gstin: '32AAACR2120F1Z1', phone: '9847212001', customer: false, vendor: true }), pexec), 'raj').party;
  ok(api('parties.verify', { id: raj.id, version: Store.get('mdm.party', raj.id).version }, tok.acc), 'verify');
  check('a buying point must be a vendor', !api('wst.pointSave', { name: 'X', route: 'Kalamassery', partyId: s.cust.partyId, mode: 'buy' }, tok.store).ok);
  ok(api('wst.pointSave', { name: 'Raj yard', route: 'Kalamassery', partyId: raj.id, mode: 'buy' }, tok.store), 'pa');
  let h = ok(api('wst.pointSave', { name: 'Sharma shop', route: 'Kalamassery', partyId: s.cust.partyId, mode: 'service', serviceItemId: coll.id, rate: 2 }, tok.store), 'pb');
  h = ok(api('wst.round', { route: 'Kalamassery', vehicle: 'kl 07 c 2120', driver: 'Suresh' }, tok.store), 'round');
  check('a round out with KL07C2120', h.rounds.length === 1 && h.rounds[0].vehicle === 'KL07C2120');
  const A = h.points.find(x => x.name === 'Raj yard'), B = h.points.find(x => x.name === 'Sharma shop'), loc = h.stores[0].id, rd = h.rounds[0].id;
  check('a tare above the gross is refused', !api('wst.weigh', { pointId: A.id, itemId: pet.id, gross: 100, tare: 150, rate: 12, locationId: loc }, tok.store).ok);
  h = ok(api('wst.weigh', { pointId: A.id, roundId: rd, itemId: pet.id, gross: 1250, tare: 250, rate: 12, locationId: loc }, tok.store), 'w1');
  const po = Store.find('purchase.purchase_order', o => o.po_no === h.ticket.poNo)[0];
  check('PET 1,000 kg at ₹12: a draft purchase order of ₹12,000 to Raj Scrap', h.ticket.net === 1000 && po && po.status === 'draft' && Number(po.taxable_value) === 12000 && po.vendor_party_id === raj.id, [h.ticket, po && po.taxable_value]);
  h = ok(api('wst.weigh', { pointId: B.id, roundId: rd, itemId: card.id, gross: 800, tare: 300, locationId: loc }, tok.store), 'w2');
  const so = Store.find('sales.sales_order', o => o.so_no === h.ticket.soNo)[0];
  check('cardboard 500 kg: a draft order of ₹1,000 to Sharma', h.ticket.net === 500 && so.status === 'draft' && Number(so.taxable_value) === 1000);
  check('stock by grade: 500 kg of cardboard at no cost', h.stock.length === 1 && h.stock[0].name === 'Cardboard' && h.stock[0].kg === 500 && h.stock[0].value === 0, h.stock);
  h = ok(api('wst.round', { id: rd, version: Store.get('ops.collection_round', rd).version, close: true }, tok.store), 'back');
  check('the round is back', h.rounds.length === 0);
  const integ = dtIntegrityCheck_(Auth.user(dt)); check('integrity', !integ || !(integ.problems && integ.problems.length), integ);
  const k = await uikit('2120');
  ok(api('user.language', { lang: 'hi' }, tok.store), 'hi');
  await k.signIn(s.login('store'), s.pin.store); await k.go('weighing', 1500);
  const txt = await k.text();
  check('Weighing (Hindi): PET 1,000 kg and cardboard 500 kg', txt.includes('माल तौलें') && txt.includes('1000 kg') && txt.includes('500 kg'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-weighing');
  done(); process.exit(process.exitCode || 0);
})();
