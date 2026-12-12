// Drop 19.60: items to reorder on the Stock list. Rope (reorder at 50) has 30 in the main store and 30 in a second store: 60 in
// all, so not low, though each place alone is under 50 (the old check marked both). Twine (reorder at 20) has 15: low. Gloves have no
// reorder level. To reorder lists Twine only.
const { check, signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Kumar', login: 'kumar1960@demo.in', roles: ['STORE_MGR'] }, dt), 'u'), st = signInAs('kumar1960@demo.in', u.tempPin, '815960');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = (name, reorder) => ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name, hsn_sac: '5607', rate: 100, reorder_level: reorder }, dt), name).item;
  const rope = it('Rope', 50), twine = it('Twine', 20), gloves = it('Gloves', '');
  const main = Store.all('mdm.location')[0];
  ok(api('locations.save', { name: 'Second store', kind: 'warehouse', code: 'S2' }, dt), 'loc');
  const s2 = Store.find('mdm.location', l => l.name === 'Second store')[0];
  ok(api('items.opening', { id: rope.id, qty: 30, unit_cost: 40, location_id: main.id }, st), 'o1');
  Tx._raw('purchase.stock_balance', [{ company_id: main.company_id, branch_id: main.branch_id, item_id: rope.id, location_id: s2.id, on_hand: 30, reserved: 0, available: 30, value: 1200 }]); Store.forget('purchase.stock_balance');
  ok(api('items.opening', { id: twine.id, qty: 15, unit_cost: 10 }, st), 'o2'); ok(api('items.opening', { id: gloves.id, qty: 5, unit_cost: 10 }, st), 'o3');
  const all = ok(api('stock.list', {}, st), 'all');
  check('rope: 60 in all, not low in either place', all.filter(r => r.item === 'Rope').every(r => !r.low && r.total === 60), all.filter(r => r.item === 'Rope'));
  const low = ok(api('stock.list', { low: true }, st), 'low');
  check('To reorder: Twine only, 15 of 20', low.length === 1 && low[0].item === 'Twine' && low[0].total === 15 && low[0].reorderAt === 20, low);
  const k = await uikit('1960');
  ok(api('user.language', { lang: 'ml' }, st), 'ml');
  await k.signIn('kumar1960@demo.in', '815960');
  await k.p.evaluate(() => { S.sLow = true; }); await k.go('stock', 1500);
  const txt = await k.text();
  check('the screen (Malayalam): To reorder shows Twine with 15 of 20', txt.includes('വീണ്ടും വാങ്ങേണ്ടത്') && txt.includes('Twine') && !txt.includes('Rope') && txt.includes('20-ൽ 15'), txt.slice(0, 500));
  check('fits a phone', await k.fits()); await k.shot('1-reorder');
  done(); process.exit(process.exitCode || 0);
})();
