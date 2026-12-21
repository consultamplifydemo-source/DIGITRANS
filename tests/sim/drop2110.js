// Drop 21.10: events. Sharma's wedding reception on 20 December for 300 guests. From vendors: decoration ₹40,000 (Bloom Decor),
// 300 plates of catering at ₹250 = ₹75,000 (Spice Caterers): ₹1,15,000. Billing the client: advance ₹50,000, balance ₹1,00,000:
// ₹1,50,000, so ₹35,000 profit before GST. Priya orders from Spice: one draft purchase order of ₹75,000; Asha makes the advance's
// draft order. The checklist: hall booked ticked by Asha.
const { check, signInAs, party, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2110'), { ok, tok, dt } = s;
  check('off until DigiTrans switches the module on', !api('evt.home', {}, tok.exec).ok);
  ok(api('modules.apply', { changes: [{ code: 'EVT', on: true }] }, dt), 'mods');
  const pu = ok(api('users.save', { name: 'Priya', login: 'priya2110@demo.in', roles: ['PURCHASE_EXEC'] }, dt), 'p'), pexec = signInAs('priya2110@demo.in', pu.tempPin, '704211');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const svc = (name, sac) => { const i = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name, hsn_sac: sac, rate: 1 }, dt), name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, tok.acct), 'v'); return i; };
  const deco = svc('Decoration', '998596'), cater = svc('Catering', '996334'), eventSvc = svc('Event management', '998596');
  const vendor = (name, gstin, phone) => { const v = ok(api('parties.save', party({ name, gstin, phone, customer: false, vendor: true }), pexec), name).party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, tok.acc), 'verify'); return v; };
  const bloom = vendor('Bloom Decor', '32AAACB2110F1Z1', '9847211001'), spice = vendor('Spice Caterers', '32AAACS2110F1Z1', '9847211002');
  let e = ok(api('evt.save', { partyId: s.cust.partyId, title: 'Wedding reception', on: new Date(Date.now() + 19800000 + 10 * 864e5).toISOString().slice(0, 10), venue: 'Bolgatty Palace', guests: 300, checklist: ['Hall booked', 'Menu agreed', 'Decor theme'] }, tok.exec), 'e');
  check('the event with a number and three checks', /^EVT\//.test(e.no) && e.checklist.length === 3 && e.status === 'planned');
  check('it cannot be done before its day', !api('evt.save', { id: e.id, version: Store.get('ops.event', e.id).version, partyId: s.cust.partyId, title: e.title, on: e.on, status: 'done' }, tok.exec).ok);
  ok(api('evt.cost', { eventId: e.id, vendorPartyId: bloom.id, itemId: deco.id, qty: 1, rate: 40000 }, tok.exec), 'c1');
  ok(api('evt.cost', { eventId: e.id, vendorPartyId: spice.id, itemId: cater.id, qty: 300, rate: 250, note: 'Veg and non-veg' }, pexec), 'c2');
  ok(api('evt.stage', { eventId: e.id, label: 'Advance', itemId: eventSvc.id, amount: 50000, due: '2026-12-01' }, tok.exec), 's1');
  e = ok(api('evt.stage', { eventId: e.id, label: 'Balance', itemId: eventSvc.id, amount: 100000, due: '2026-12-21' }, tok.exec), 's2');
  check('₹1,50,000 billed less ₹1,15,000 bought: ₹35,000 profit', e.billed === 150000 && e.cost === 115000 && e.profit === 35000, [e.billed, e.cost, e.profit]);
  check('sales cannot make a purchase order', !api('evt.costOrder', { eventId: e.id, vendorPartyId: spice.id }, tok.exec).ok);
  e = ok(api('evt.costOrder', { eventId: e.id, vendorPartyId: spice.id }, pexec), 'po');
  const po = Store.get('purchase.purchase_order', e.po.id);
  check('Priya orders from Spice: a draft purchase order of ₹75,000', po.status === 'draft' && po.vendor_party_id === spice.id && Number(po.taxable_value) === 75000 && e.costs.find(x => x.vendor === 'Spice Caterers').poNo === e.po.no, [po.status, po.taxable_value]);
  check('Spice is ordered once', !api('evt.costOrder', { eventId: e.id, vendorPartyId: spice.id }, pexec).ok);
  const adv = e.stages.find(x => x.label === 'Advance');
  e = ok(api('evt.stageBill', { id: adv.id }, tok.exec), 'bill');
  const so = Store.get('sales.sales_order', e.order.id);
  check('the advance: a draft order of ₹50,000 to Sharma, once', so.status === 'draft' && Number(so.taxable_value) === 50000 && !api('evt.stageBill', { id: adv.id }, tok.exec).ok);
  e = ok(api('evt.check', { id: e.id, index: 0, done: true }, tok.exec), 'chk');
  check('hall booked ticked by Asha', e.checklist[0].done && e.checklist[0].by === 'Asha' && e.checked === 1);
  const k = await uikit('2110');
  ok(api('user.language', { lang: 'hi' }, tok.exec), 'hi');
  await k.signIn(s.login('exec'), s.pin.exec); await k.p.evaluate(id => evtOpen(id), e.id); await k.p.waitForTimeout(1200);
  const txt = await k.text();
  check('The event (Hindi): Bloom Decor, Spice Caterers and the profit', txt.includes('GST से पहले लाभ') && txt.includes('Spice Caterers') && txt.includes('35,000'), txt.slice(0, 500));
  check('fits a phone', await k.fits()); await k.shot('1-event');
  done(); process.exit(process.exitCode || 0);
})();
