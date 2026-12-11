// Drop 19.52: customer orders whose goods are late. Sharma's orders, Deliver by: A 5 days ago, nothing sent (5 days late); B 2 days
// ago, half sent (2 days late); C in 4 days; D 8 days ago, all sent (not late); E with no date. Late lists A then B; the order form
// asks Deliver by, saves it on every line and shows it on the order.
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const t = sales19('1952'), { ok } = t, day = n => dtYmd_(dtAddDays_(dtDay_(), n));
  const mk = (qty, by) => ok(api('orders.save', { customerId: t.cust.id, lines: [{ item_id: t.rope.id, qty, promised_date: by }], confirm: true }, t.tok.exec), 'so').order;
  const A = mk(10, day(-5)), B = mk(10, day(-2)), C = mk(10, day(4)), D = mk(10, day(-8)), E = mk(10, '');
  ok(api('deliveries.create', { orderId: B.id, lines: [{ soLineId: B.lines[0].id, qty: 5 }] }, t.tok.store), 'dB');
  ok(api('deliveries.create', { orderId: D.id, lines: [{ soLineId: D.lines[0].id, qty: 10 }] }, t.tok.store), 'dD');
  const late = ok(api('orders.list', { late: true, status: 'confirmed,part_delivered' }, t.tok.exec), 'late');
  check('late: A 5 days, then B 2 days', late.map(o => [o.no === A.no ? 'A' : o.no === B.no ? 'B' : o.no, o.lateDays].join(':')).join(' ') === 'A:5 B:2', late.map(o => [o.no, o.lateDays]));
  check('C (not due), D (all sent) and E (no date) are not late', ok(api('orders.list', {}, t.tok.exec), 'all').filter(o => [C.no, D.no, E.no].includes(o.no)).every(o => o.lateDays === 0));
  const k = await uikit('1952');
  ok(api('user.language', { lang: 'ml' }, t.tok.exec), 'ml');
  await k.signIn(t.login('exec'), t.pin.exec);
  await k.p.evaluate(() => { S.oFilter = 'late'; }); await k.go('orders', 2000);
  let txt = await k.text();
  check('Orders › Late (Malayalam): A and B with days late', txt.includes('വൈകിയവ') && txt.includes('5 ദിവസം വൈകി') && txt.includes('2 ദിവസം വൈകി') && !txt.includes(C.no), txt.slice(0, 500));
  check('fits a phone', await k.fits()); await k.shot('1-late');
  await k.p.evaluate(id => openOrder(id), A.id); await k.wait(1500); txt = await k.text();
  check('the order shows Deliver by', txt.includes('ഈ തീയതിക്കകം എത്തിക്കുക'), txt.slice(0, 400));
  await k.p.evaluate(() => openOrder()); await k.wait(1500);
  check('a new order asks Deliver by', !!(await k.p.$('#o_by')));
  done(); process.exit(process.exitCode || 0);
})();
