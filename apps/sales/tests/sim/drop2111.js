// Drop 21.11: members and points. Gold: ₹500 a year, 5 % off orders, 2 points per ₹100 billed, ₹1 a point, points last 30 days.
// Sharma joins on 30 November (a ₹500 draft fee order). Bills of ₹1,000 and ₹500 earn 20 + 10 = 30 points, each once. On a draft
// order of ₹1,000: 5 % off = ₹950, less 30 points = ₹920; the points are used, once an order. A later ₹1,000 bill earns 20 points,
// which lapse 31 days on.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = ymd => { shift = new Real(ymd + 'T10:00:00+05:30').getTime() - Real.now(); };
at('2026-11-30');
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2111'), { ok, tok, dt } = s;
  // Sales app: every module starts on at install, so DigiTrans switches LOY off first (through the server as it is) to see it closed
  ok(apiRaw('modules.apply', { changes: [{ code: 'LOY', on: false }] }, dt), 'off');
  check('off until DigiTrans switches the module on', !api('loy.home', {}, tok.exec).ok);
  ok(apiRaw('modules.apply', { changes: [{ code: 'LOY', on: true }] }, dt), 'mods');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(x => x.rate === 18).id;
  const fee = ok(api('items.save', { kind: 'service', base_uom: 'NOS', tax_code_id: g18, name: 'Membership fee', hsn_sac: '999599', rate: 1 }, dt), 'svc').item;
  ok(api('items.verifyTax', { id: fee.id, version: Store.get('mdm.item', fee.id).version }, tok.acct), 'v');
  let h = ok(api('loy.planSave', { name: 'Gold', fee: 500, serviceItemId: fee.id, days: 365, discount: 5, per100: 2, value: 1, lasts: 30 }, tok.exec), 'plan');
  let m = ok(api('loy.join', { partyId: s.cust.partyId, planId: h.plans[0].id }, tok.exec), 'join');
  check('Sharma joins: a ₹500 fee order, valid a year', /^MEM\//.test(m.no) && m.to === '2027-11-29' && Number(Store.get('sales.sales_order', m.order.id).taxable_value) === 500, m.to);
  check('a second membership is refused', !api('loy.join', { partyId: s.cust.partyId, planId: h.plans[0].id }, tok.exec).ok);
  s.sell(10); s.sell(5);
  m = ok(api('loy.sync', { id: m.id }, tok.exec), 'sync');
  check('bills of ₹1,000 and ₹500 earn 30 points', m.points === 30 && m.synced.earned === 30, m.points);
  m = ok(api('loy.sync', { id: m.id }, tok.exec), 'sync2');
  check('each bill earns once', m.points === 30 && m.synced.earned === 0);
  const so = ok(api('orders.save', { customerId: s.cust.id, lines: [{ item_id: s.rope.id, qty: 10 }] }, tok.exec), 'so').order;
  m = ok(api('loy.get', { id: m.id }, tok.exec), 'g');
  check('the draft order is offered', m.orders.some(o => o.id === so.id));
  check('more points than held are refused', !api('loy.apply', { id: m.id, orderId: so.id, points: 31 }, tok.exec).ok);
  m = ok(api('loy.apply', { id: m.id, orderId: so.id, points: 30 }, tok.exec), 'apply');
  check('₹1,000 less 5 % = ₹950, less 30 points = ₹920', m.order.before === 1000 && m.order.after === 920 && Number(Store.get('sales.sales_order', so.id).taxable_value) === 920 && m.points === 0, m.order);
  check('used once an order', !api('loy.apply', { id: m.id, orderId: so.id, points: 0 }, tok.exec).ok);
  s.sell(10);
  const user = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
  dtLoyNightly_(user);
  m = ok(api('loy.get', { id: m.id }, tok.exec), 'g2');
  check('the night earns 20 on the new bill', m.points === 20, m.points);
  at('2027-01-01'); Store._memo = {};
  check('31 days on, the 20 points lapse', dtLoyNightly_(user) === '0 earned, 20 lapsed');
  tok.exec = ok(api('auth.signIn', { login: s.login('exec'), secret: s.pin.exec }), 'si').token;
  m = ok(api('loy.get', { id: m.id }, tok.exec), 'g3');
  check('none left; the first 30 were used, not lapsed', m.points === 0 && m.entries.filter(e => e.kind === 'expire').length === 1);
  const k = await uikit('2111');
  ok(api('user.language', { lang: 'ml' }, tok.exec), 'ml');
  await k.signIn(s.login('exec'), s.pin.exec); await k.p.evaluate(id => loyOpen(id), m.id); await k.p.waitForTimeout(1200);
  const txt = await k.text();
  check('The member (Malayalam): Gold, earned, used and lapsed', txt.includes('Gold') && txt.includes('കിട്ടിയത്') && txt.includes('കാലഹരണപ്പെട്ടത്'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-member');
  done(); process.exit(process.exitCode || 0);
})();
