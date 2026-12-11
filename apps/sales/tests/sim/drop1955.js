// Drop 19.55: the customer's credit on the order form. Sharma has a ₹10,000 limit and a ₹5,900 bill (50 ropes) not paid, and a
// confirmed order of ₹1,180 not billed: owed and on order ₹7,080, ₹2,920 left. A new order of 30 ropes (₹3,540) goes over it: the
// form says so. An order being edited is not counted twice. A customer with no limit and no credit days shows nothing.
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const t = sales19('1955', { limit: 10000 }), { ok } = t;
  t.sell(50); const pending = t.order(10);
  let c = ok(api('orders.credit', { customerId: t.cust.id }, t.tok.exec), 'cr').credit;
  check('limit ₹10,000, owed and on order ₹7,080, ₹2,920 left', c.limit === 10000 && c.used === 7080 && c.left === 2920 && !c.cash && c.overdue === 0, c);
  c = ok(api('orders.credit', { customerId: t.cust.id, orderId: pending.id }, t.tok.exec), 'cr2').credit;
  check('editing that order leaves it out: ₹5,900 used', c.used === 5900, c);
  const cash = t.customer('Walk-in Traders', '9847019559', 0);
  check('a customer with no limit and no credit days is a cash customer', ok(api('orders.credit', { customerId: cash.id }, t.tok.exec), 'cash').credit.cash === true);
  const k = await uikit('1955');
  ok(api('user.language', { lang: 'ml' }, t.tok.exec), 'ml');
  await k.signIn(t.login('exec'), t.pin.exec);
  await k.p.evaluate(() => openOrder()); await k.wait(1500);
  await k.p.selectOption('#o_cust', t.cust.id); await k.p.dispatchEvent('#o_cust', 'change'); await k.wait(800);
  await k.p.evaluate(id => addLine(id), t.rope.id); await k.wait(400);
  await k.p.evaluate(() => { S.ordLines[0].qty = 30; drawOrderLines(); drawOrderSum(); }); await k.wait(800);
  const txt = await k.text();
  check('the form shows ₹2,920 left and that this order goes over it (Malayalam)', txt.includes('ക്രെഡിറ്റ്') && txt.includes('₹2,920') && txt.includes('ബാക്കിയുള്ള ക്രെഡിറ്റിനെക്കാൾ കൂടുതലാണ്'), txt.slice(0, 700));
  check('fits a phone', await k.fits()); await k.shot('1-credit');
  done(); process.exit(process.exitCode || 0);
})();
