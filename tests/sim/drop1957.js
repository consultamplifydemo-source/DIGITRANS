// Drop 19.57: where an item is used. Steel goes into the rack (10 kg for 2 racks, +10 % waste, approved) and into a draft shelf
// (3 kg for 1); bolts only into the rack. The item form lists them; with production off nothing is sent.
const { check, signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519'), tok = {};
  ok(api('modules.apply', { changes: [{ code: 'PRD', on: true }] }, dt), 'on');
  const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); tok[k] = signInAs(login, u.tempPin, pin); };
  user('prod', 'Paul', 'paul1957@demo.in', ['PROD_SUP'], '693957'); user('gm', 'Gita', 'gita1957@demo.in', ['GM'], '582957');
  const lk = ok(api('items.get', {}, dt), 'lk'), g18 = lk.taxes.find(t => t.rate === 18).id;
  const it = (name, uom) => ok(api('items.save', { name, base_uom: uom, hsn_sac: '7308', kind: 'goods', tax_code_id: g18, rate: 100 }, dt), name).item;
  const steel = it('Steel sheet', 'KGS'), bolt = it('Bolt', 'NOS'), rack = it('Rack', 'NOS'), shelf = it('Shelf', 'NOS');
  const b = ok(api('prod.bomSave', { itemId: rack.id, out: 2, conv: 100, days: 3, lines: [{ item_id: steel.id, qty: 10, waste: 10 }, { item_id: bolt.id, qty: 4 }] }, tok.prod), 'b').bom;
  ok(api('prod.bomApprove', { id: b.id, version: b.version }, tok.gm), 'ap');
  ok(api('prod.bomSave', { itemId: shelf.id, out: 1, conv: 0, days: 1, lines: [{ item_id: steel.id, qty: 3 }] }, tok.prod), 'b2');
  const u = ok(api('items.get', { id: steel.id }, tok.prod), 'g').item.usedIn;
  check('steel is used in the rack (approved, 10 kg for 2, +10 %) and the draft shelf (3 kg for 1)', u.length === 2 && u[0].product === 'Rack' && u[0].qty === 10 && u[0].makes === 2 && u[0].waste === 10 && u[0].status === 'active' && u[1].product === 'Shelf' && u[1].status === 'draft', u);
  check('bolts only in the rack', ok(api('items.get', { id: bolt.id }, tok.prod), 'gb').item.usedIn.map(x => x.product).join() === 'Rack');
  check('the rack itself is used in nothing', ok(api('items.get', { id: rack.id }, tok.prod), 'gr').item.usedIn.length === 0);
  const k = await uikit('1957');
  ok(api('user.language', { lang: 'hi' }, tok.prod), 'hi');
  await k.signIn('paul1957@demo.in', '693957');
  await k.p.evaluate(id => openItem(id), steel.id); await k.wait(1500);
  const txt = await k.text();
  check('the item form shows Used to make with both (Hindi)', txt.includes('इसमें लगता है') && txt.includes('Rack') && txt.includes('Shelf'), txt.slice(-600));
  check('fits a phone', await k.fits()); await k.shot('1-used');
  ok(api('modules.apply', { changes: [{ code: 'PRD', on: false }] }, dt), 'off');
  check('with production off nothing is sent', ok(api('items.get', { id: steel.id }, dt), 'g0').item.usedIn === null);
  done(); process.exit(process.exitCode || 0);
})();
