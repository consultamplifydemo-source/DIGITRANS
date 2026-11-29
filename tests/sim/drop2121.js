// Drop 21.21: formulas and batches. Floor cleaner: water 80 %, surfactant 15 %, fragrance 5 % of a 100 kg batch, with two steps
// (charge the water; add the surfactant and mix, reading the pH). 95 % in all is refused. Pradeep prepares it; he cannot approve it;
// George approves: the bill of material for 100 kg is 80 + 15 + 5 kg. A 250 kg batch: a planned work order and the quantities 200,
// 37.5 and 12.5 kg; its batch record is done in order, the pH step needs its reading.
const { check, signInAs, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2121'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ');
  ok(api('modules.apply', { changes: ['PRD', 'BAT'].map(c => ({ code: c, on: true })) }, dt), 'mods');
  const mk = (name, login, role, pin) => signInAs(login, ok(api('users.save', { name, login, roles: [role] }, dt), 'u').tempPin, pin);
  const prod = mk('Pradeep', 'pradeep2121@demo.in', 'PROD_SUP', '615221'), gm = mk('George', 'george2121@demo.in', 'GM', '604221');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const item = name => { const i = ok(api('items.save', { name, base_uom: 'KGS', tax_code_id: g18, hsn_sac: '3402', rate: 50 }, dt), name).item; ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, tok.acct), 'v'); return i; };
  const cleaner = item('Floor cleaner'), water = item('DM water'), surf = item('Surfactant'), frag = item('Fragrance');
  const lines = [{ itemId: water.id, pct: 80 }, { itemId: surf.id, pct: 15 }, { itemId: frag.id, pct: 5 }], steps = [{ text: 'Charge the water' }, { text: 'Add the surfactant and mix', check: 'pH' }];
  let r = api('bat.save', { productId: cleaner.id, batch: 100, lines: lines.slice(0, 2).concat([{ itemId: frag.id, pct: 0.0001 }]) }, prod);
  check('ingredients short of 100 % are refused', !r.ok && /100 %/.test(err(r)), err(r));
  let f = ok(api('bat.save', { productId: cleaner.id, batch: 100, lines, steps }, prod), 'f');
  check('a draft, version 1', f.status === 'draft' && f.no === 1 && f.lines.length === 3);
  check('Pradeep cannot approve his own formula', !api('bat.approve', { id: f.id }, prod).ok);
  f = ok(api('bat.approve', { id: f.id }, gm), 'ap');
  const bom = Store.get('ops.bom', Store.get('ops.formula', f.id).bom_id), bl = Store.find('ops.bom_line', l => l.bom_id === bom.id).map(l => Number(l.qty)).sort((a, b) => b - a);
  check('approved: the bill of material for 100 kg is 80 + 15 + 5', bom.status === 'active' && Number(bom.output_qty) === 100 && bl.join() === '80,15,5', bl);
  const stores = ok(api('bat.home', {}, gm), 'h').stores;
  const rec = ok(api('bat.make', { id: f.id, size: 250, fromId: stores[0].id, toId: stores[0].id }, gm), 'make');
  const wo = Store.get('ops.work_order', rec.woId);
  check('250 kg: a planned work order; 200, 37.5 and 12.5 kg', wo && wo.status === 'planned' && Number(wo.planned_qty || wo.qty) === 250 && rec.scaled.map(l => l.qty).join() === '200,37.5,12.5', [wo && wo.status, rec.scaled.map(l => l.qty)]);
  check('steps are done in order', !api('bat.step', { id: rec.id, index: 1, value: '7' }, prod).ok);
  ok(api('bat.step', { id: rec.id, index: 0 }, prod), 's0');
  r = api('bat.step', { id: rec.id, index: 1 }, prod);
  check('the pH step needs its reading', !r.ok && /pH/.test(err(r)), err(r));
  const done2 = ok(api('bat.step', { id: rec.id, index: 1, value: '7.2' }, prod), 's1');
  check('the batch record is done, pH 7.2 by Pradeep', done2.status === 'done' && done2.steps[1].value === '7.2' && done2.steps[1].by === 'Pradeep');
  const v2 = ok(api('bat.save', { productId: cleaner.id, batch: 200, lines, steps }, prod), 'v2');
  check('a new version is 2', v2.no === 2 && v2.status === 'draft');
  const k = await uikit('2121');
  ok(api('user.language', { lang: 'ml' }, prod), 'ml');
  await k.signIn('pradeep2121@demo.in', '615221'); await k.p.evaluate(id => batOpen(id), f.id); await k.p.waitForTimeout(1200);
  const txt = await k.text();
  check('The formula (Malayalam): 80 kg of DM water for 100; Make a batch is for those who make work orders', !txt.includes('ബാച്ച് ഉണ്ടാക്കുക') && txt.includes('DM water') && txt.includes('80'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-formula');
  done(); process.exit(process.exitCode || 0);
})();
