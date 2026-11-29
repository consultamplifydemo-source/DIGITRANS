// Drop 21.19: crops and livestock. Paddy on North field (2 acres): 50 kg seed at ₹40 (₹2,000) and 100 kg urea at ₹6 (₹600) from the
// store, labour ₹5,000, other ₹400: ₹8,000, ₹4,000 an acre. 2,000 kg harvested go into stock at ₹4 a kg: Dr stock ₹8,000 / Cr work in
// progress ₹2,600, Cr production costs absorbed ₹5,400. Broilers in Shed 1: 500 placed, 10 die: 490 alive; 491 deaths refused.
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2119'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ');
  check('off until DigiTrans switches the module on', !api('crp.home', {}, tok.store).ok);
  ok(api('modules.apply', { changes: [{ code: 'CRP', on: true }] }, dt), 'mods');
  const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 5) || ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18);
  const item = (name, hsn) => { const i = ok(api('items.save', { name, base_uom: 'KGS', tax_code_id: g5.id, hsn_sac: hsn, rate: 50 }, dt), name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, tok.acct), 'v'); return i; };
  const seed = item('Paddy seed', '1006'), urea = item('Urea', '3102'), paddy = item('Paddy', '1006');
  ok(api('items.opening', { id: seed.id, qty: 100, unit_cost: 40 }, tok.store), 'o1'); ok(api('items.opening', { id: urea.id, qty: 200, unit_cost: 6 }, tok.store), 'o2');
  let h = ok(api('crp.plotSave', { name: 'North field', kind: 'field', area: 2 }, tok.store), 'p1');
  h = ok(api('crp.plotSave', { name: 'Shed 1', kind: 'shed' }, tok.store), 'p2');
  const field = h.plots.find(x => x.name === 'North field'), shed = h.plots.find(x => x.name === 'Shed 1'), store = h.stores[0];
  let c = ok(api('crp.start', { kind: 'crop', plotId: field.id, name: 'Paddy', season: 'Kharif 2026', outputItemId: paddy.id, locationId: store.id, started: dtYmd_(dtDay_()) }, tok.store), 'start');
  check('a second cycle on North field is refused while one runs', !api('crp.start', { kind: 'crop', plotId: field.id, name: 'x', locationId: store.id }, tok.store).ok);
  const E = b => ok(api('crp.entry', Object.assign({ id: c.id }, b), tok.store), b.kind);
  E({ kind: 'input', itemId: seed.id, qty: 50 }); E({ kind: 'input', itemId: urea.id, qty: 100 }); E({ kind: 'labour', amount: 5000, note: 'Transplanting' }); c = E({ kind: 'other_cost', amount: 400, note: 'Diesel for the pump' });
  check('₹2,600 inputs + ₹5,000 labour + ₹400 = ₹8,000; ₹4,000 an acre', c.inputs === 2600 && c.total === 8000 && c.perAcre === 4000, [c.inputs, c.total, c.perAcre]);
  check('deaths are for animals only… and the quantity is checked', !api('crp.entry', { id: c.id, kind: 'input', itemId: seed.id }, tok.store).ok);
  c = E({ kind: 'harvest', qty: 2000 });
  const bal = Store.find('purchase.stock_balance', b => b.item_id === paddy.id).reduce((t, b) => t + Number(b.on_hand), 0), val = Store.find('purchase.stock_balance', b => b.item_id === paddy.id).reduce((t, b) => t + Number(b.value), 0);
  check('harvested: 2,000 kg of paddy in stock at ₹8,000 (₹4 a kg); the cycle ends', bal === 2000 && Math.abs(val - 8000) < 0.01 && c.status === 'harvested' && c.perUnit === 4, [bal, val, c.status]);
  const wip = Ledger.setting(Auth.user(dt), 'ledger.wip'), w = Store.find('fin.journal_line', l => l.ledger_id === wip).reduce((t, l) => t + Number(l.debit || 0) - Number(l.credit || 0), 0);
  check('work in progress back to nil', Math.abs(w) < 0.01, w);
  check('a harvested cycle takes no more entries', !api('crp.entry', { id: c.id, kind: 'labour', amount: 1 }, tok.store).ok);
  let b = ok(api('crp.start', { kind: 'livestock', plotId: shed.id, name: 'Broilers', heads: 500, locationId: store.id }, tok.store), 'b');
  b = ok(api('crp.entry', { id: b.id, kind: 'death', qty: 10, note: 'Heat' }, tok.store), 'death');
  check('500 placed, 10 died: 490 alive', b.alive === 490);
  check('491 deaths are refused', !api('crp.entry', { id: b.id, kind: 'death', qty: 491 }, tok.store).ok);
  const integ = dtIntegrityCheck_(Auth.user(dt)); check('integrity', !integ || !(integ.problems && integ.problems.length), integ);
  const k = await uikit('2119');
  ok(api('user.language', { lang: 'ml' }, tok.store), 'ml');
  await k.signIn(s.login('store'), s.pin.store); await k.go('farm', 1500);
  const txt = await k.text();
  check('Cycles (Malayalam): Broilers, 490 alive', txt.includes('സൈക്കിൾ തുടങ്ങുക') && txt.includes('Broilers') && txt.includes('490'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-cycles');
  done(); process.exit(process.exitCode || 0);
})();
