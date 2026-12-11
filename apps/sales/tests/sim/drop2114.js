// Drop 21.14: online orders. A Shopify file: #1001 (two rows, rope 2 + 1 at ₹118 with GST, paid online) and #1002 (rope 1 at ₹118,
// cash on delivery) and #1003 with an item we do not have. Brought in: two draft orders (#1001 ₹300 before GST), #1003 left out; the
// same file again brings nothing new. #1002 is shipped by Delhivery and delivered; the courier pays ₹118 for it: one receipt.
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2114'), { ok, tok, dt } = s;
  // Sales app: every module starts on at install, so DigiTrans switches ECM off first (through the server as it is) to see it closed
  ok(apiRaw('modules.apply', { changes: [{ code: 'ECM', on: false }] }, dt), 'off');
  check('off until DigiTrans switches the module on', !api('ecm.home', {}, tok.exec).ok);
  ok(apiRaw('modules.apply', { changes: [{ code: 'ECM', on: true }] }, dt), 'mods');
  const buyers = s.customer('Shopify buyers', '9847214141');
  const rows = [
    { order: '#1001', date: '2026-11-28', buyer: 'Anil', phone: '9847000111', address: 'Kakkanad', item: 'rope', qty: '2', price: '118', pay: 'paid' },
    { order: '#1001', item: 'Rope', qty: '1', price: '118' },
    { order: '#1002', date: '2026-11-28', buyer: 'Bina', phone: '9847000222', address: 'Aluva', item: 'Rope', qty: '1', price: '118', pay: 'COD' },
    { order: '#1003', buyer: 'Chacko', item: 'Kettle', qty: '1', price: '500' }];
  let h = ok(api('ecm.import', { channel: 'Shopify', partyId: buyers.partyId, rows }, tok.exec), 'imp');
  check('two orders brought in, #1003 left out (item not found)', h.result.made.length === 2 && h.result.skipped.length === 1 && /item not found/.test(h.result.skipped[0].why), h.result);
  const o1 = h.toShip.find(o => o.ext === '#1001'), so1 = Store.find('sales.sales_order', o => o.so_no === o1.orderNo)[0];
  check('#1001: ₹354 with GST, a draft order of ₹300 before GST, paid online', o1.amount === 354 && so1.status === 'draft' && Number(so1.taxable_value) === 300 && o1.pay === 'prepaid', [o1.amount, so1.taxable_value]);
  h = ok(api('ecm.import', { channel: 'Shopify', partyId: buyers.partyId, rows }, tok.exec), 'imp2');
  check('the same file again: nothing new', h.result.made.length === 0 && h.result.skipped.filter(x => x.why === 'brought in before').length === 2);
  const o2 = h.toShip.find(o => o.ext === '#1002');
  check('shipping needs the courier and waybill', !api('ecm.ship', { id: o2.id, version: o2.version, to: 'shipped' }, tok.store).ok);
  h = ok(api('ecm.ship', { id: o2.id, version: o2.version, to: 'shipped', courier: 'Delhivery', awb: 'dl123' }, tok.store), 'ship');
  const s2 = h.shipped.find(o => o.ext === '#1002');
  check('on the way with Delhivery DL123', s2.awb === 'DL123');
  h = ok(api('ecm.ship', { id: s2.id, version: Store.get('ops.online_order', s2.id).version, to: 'delivered' }, tok.store), 'del');
  check('delivered: cash on delivery waits for the courier', h.codDue.length === 1 && h.codDue[0].amount === 118);
  check('the store cannot record money', !api('ecm.remit', { ids: [s2.id], ref: 'R1' }, tok.store).ok);
  h = ok(api('ecm.remit', { ids: [s2.id], ref: 'DLV-REM-77' }, tok.acc), 'remit');
  const rc = Store.find('fin.receipt', r => r.receipt_no === h.receipt.no)[0];
  check('one receipt of ₹118 from Shopify buyers; nothing left waiting', rc && Number(rc.amount) === 118 && rc.party_id === buyers.partyId && h.codDue.length === 0, h.receipt);
  check('paid once', !api('ecm.remit', { ids: [s2.id], ref: 'x' }, tok.acc).ok);
  const k = await uikit('2114');
  ok(api('user.language', { lang: 'hi' }, tok.exec), 'hi');
  await k.signIn(s.login('exec'), s.pin.exec); await k.go('online', 1500);
  const txt = await k.text();
  check('To ship (Hindi): Shopify #1001', txt.includes('भेजने हैं') && txt.includes('#1001'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-to-ship');
  done(); process.exit(process.exitCode || 0);
})();
