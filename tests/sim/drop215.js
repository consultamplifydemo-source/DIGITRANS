// Drop 21.5: kitchen orders. Veg biryani (a restaurant service at ₹200 + 18 %) is made from 0.2 kg rice and 0.1 kg vegetables a
// plate. Asha orders 2 biryani for table T4 ("less spicy") and later 1 more; the kitchen starts, readies and serves them. The table
// cannot be billed while a dish waits. Billed at the counter: 3 × ₹200 = ₹600 + ₹108 = ₹708 paid by UPI; 0.6 kg rice and the 0.2 kg
// vegetables held (0.3 needed) leave the store at ₹50 and ₹40 a kg: ₹38 Dr stores consumed; the store is told of the 0.1 kg short.
const { check, signInAs, party, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('215'), { ok, tok, dt } = s;
  check('off until DigiTrans switches the module on', !api('kot.home', {}, tok.exec).ok);
  ok(api('modules.apply', { changes: ['POS', 'KOT'].map(c => ({ code: c, on: true })) }, dt), 'mods');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const item = b => { const i = ok(api('items.save', Object.assign({ tax_code_id: g18 }, b), dt), b.name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, tok.acct), 'v'); return i; };
  const rice = item({ name: 'Rice', base_uom: 'KGS', hsn_sac: '1006', rate: 60 }), veg = item({ name: 'Vegetables', base_uom: 'KGS', hsn_sac: '0709', rate: 50 });
  const biryani = item({ name: 'Veg biryani', kind: 'service', base_uom: 'NOS', hsn_sac: '996331', rate: 200 });
  ok(api('items.opening', { id: rice.id, qty: 10, unit_cost: 50 }, tok.store), 'o1'); ok(api('items.opening', { id: veg.id, qty: 0.2, unit_cost: 40 }, tok.store), 'o2');
  const walk = ok(api('parties.save', party({ name: 'Counter sales', phone: '9847215001' }), tok.exec), 'w').party;
  const loc = ok(api('pos.home', { setup: true }, tok.exec), 'ph').placeId;
  ok(api('pos.setup', { customerId: Store.find('mdm.customer', c => c.party_id === walk.id)[0].id, locationId: loc }, tok.exec), 'setup');
  let h = ok(api('kot.tableSave', { name: 'T4', seats: 4 }, tok.exec), 't');
  check('the same table name twice is refused', !api('kot.tableSave', { name: 't4' }, tok.exec).ok);
  h = ok(api('kot.recipeSave', { dishId: biryani.id, yield: 1, lines: [{ itemId: rice.id, qty: 0.2 }, { itemId: veg.id, qty: 0.1 }] }, tok.store), 'r');
  check('a recipe: biryani from rice and vegetables', h.recipes.length === 1 && h.recipes[0].lines.length === 2);
  const T4 = h.tables[0].id;
  let tb = ok(api('kot.order', { tableId: T4, guests: 2, lines: [{ itemId: biryani.id, qty: 2, note: 'less spicy' }] }, tok.exec), 'k1');
  check('a kitchen order for T4', /^KOT\//.test(tb.kotNo) && tb.lines.length === 1 && tb.lines[0].note === 'less spicy');
  tb = ok(api('kot.order', { tableId: T4, lines: [{ itemId: biryani.id, qty: 1 }] }, tok.exec), 'k2');
  h = ok(api('kot.home', {}, tok.exec), 'h');
  check('the kitchen sees both, oldest first', h.queue.length === 2 && h.queue[0].qty === 2 && h.queue[0].table === 'T4');
  const step = (l, to) => ok(api('kot.step', { id: l.id, version: Store.get('ops.kitchen_order_line', l.id).version, to }, tok.exec), to);
  check('a dish cannot skip a step', !api('kot.step', { id: h.queue[0].id, version: h.queue[0].version, to: 'served' }, tok.exec).ok);
  ['cooking', 'ready', 'served'].forEach(to => step(h.queue[0], to));
  ok(api('pos.open', { float: 500 }, tok.exec), 'open');
  let r = api('kot.bill', { tableId: T4, payments: [{ mode: 'upi', amount: 708, ref: 'U1' }] }, tok.exec);
  check('not billed while a dish waits', !r.ok && /Serve every dish/.test((r.errors || []).map(e => e.message).join()));
  ['cooking', 'ready', 'served'].forEach(to => step(h.queue[1], to));
  tb = ok(api('kot.table', { tableId: T4 }, tok.exec), 'tb');
  check('the table adds up to 3 biryani', tb.bill.length === 1 && tb.bill[0].qty === 3 && tb.allServed);
  const sale = ok(api('kot.bill', { tableId: T4, payments: [{ mode: 'upi', amount: 708, ref: 'U1' }], token: 'k215' }, tok.exec), 'bill');
  const inv = Store.get('sales.invoice', sale.invoiceId);
  check('billed at the counter: ₹600 + ₹108 = ₹708', Number(inv.taxable_value) === 600 && Number(inv.grand_total) === 708, [inv.taxable_value, inv.grand_total]);
  const out = id => Store.find('purchase.stock_ledger', x => x.item_id === id && x.movement_type === 'issue_internal').reduce((t, x) => t + Number(x.qty_out || 0), 0);
  check('0.6 kg rice and the 0.2 kg vegetables held leave the store', Math.abs(out(rice.id) - 0.6) < 1e-6 && Math.abs(out(veg.id) - 0.2) < 1e-6, [out(rice.id), out(veg.id)]);
  const cons = Store.find('fin.journal_line', l => l.ledger_id === Ledger.setting(Auth.user(dt), 'ledger.consumption')).reduce((t, l) => t + Number(l.debit || 0), 0);
  check('₹30 + ₹8 = ₹38 to stores consumed', Math.abs(cons - 38) < 0.01, cons);
  check('the store is told 0.1 kg vegetables ran short', sale.short.length === 1 && /Vegetables 0.1/.test(sale.short[0]) && Store.find('wf.notification', n => /Kitchen used more/.test(n.body || '')).length > 0, sale.short);
  h = ok(api('kot.home', {}, tok.exec), 'h2');
  check('the table is free again', h.tables[0].orders === 0 && !h.queue.length);
  const integ = dtIntegrityCheck_(Auth.user(dt)); check('integrity', !integ || !(integ.problems && integ.problems.length), integ);
  ok(api('kot.order', { tableId: T4, lines: [{ itemId: biryani.id, qty: 1, note: 'no onion' }] }, tok.exec), 'k3');
  const k = await uikit('215');
  ok(api('user.language', { lang: 'ml' }, tok.exec), 'ml');
  await k.signIn(s.login('exec'), s.pin.exec); await k.p.evaluate(() => { S.kotTab = 'kitchen'; }); await k.go('kitchen', 1500);
  const txt = await k.text();
  check('Kitchen (Malayalam): 1 × Veg biryani, no onion', txt.includes('അടുക്കള') && txt.includes('Veg biryani') && txt.includes('no onion'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-kitchen');
  done(); process.exit(process.exitCode || 0);
})();
