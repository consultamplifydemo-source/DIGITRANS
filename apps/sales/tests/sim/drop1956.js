// Drop 19.56: what a customer bought, on the customer card. Sharma: ₹1,000 billed this month and ₹2,000 three months ago (before tax),
// a credit note of ₹200 this month; ₹1,500 billed a year ago this month. Months: this month ₹800, three months ago ₹2,000; this year so
// far and the same months last year worked out from the dates (the bills are moved back in time).
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const t = sales19('1956'), { ok } = t;
  t.sell(10); t.sell(20); t.sell(15);
  const inv = Store.all('sales.invoice').sort((a, b) => String(a.invoice_no).localeCompare(b.invoice_no)), today = dtDay_();
  const move = (i, d) => Store.apply('sales.invoice', [], [{ id: inv[i].id, row: Object.assign({}, inv[i], { invoice_date: d }) }]);
  const mAgo = n => new Date(today.getFullYear(), today.getMonth() - n, Math.min(today.getDate(), 28));
  move(1, mAgo(3)); move(2, mAgo(12));
  Tx._raw('sales.credit_note', [{ id: Utilities.getUuid(), company_id: Store.all('mdm.company')[0].id, credit_no: 'CN/1', credit_date: today, customer_party_id: t.cust.partyId, taxable_value: 200, status: 'posted' }]); Store.forget('sales.credit_note');
  const tr = ok(api('crm.customer', { partyId: t.cust.partyId }, t.tok.exec), 'cu').trend;
  const ym = d => dtYmd_(d).slice(0, 7), at = d => tr.months.find(x => x.m === ym(d)).v;
  check('12 months, ending this month', tr.months.length === 12 && tr.months[11].m === ym(today), tr.months.map(x => x.m));
  check('this month ₹800 (₹1,000 less the ₹200 credit note), three months ago ₹2,000', at(today) === 800 && at(mAgo(3)) === 2000, tr.months);
  const fy = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1, fyStart = new Date(fy, 3, 1);
  const expNow = 800 + (mAgo(3) >= fyStart ? 2000 : 0), expLast = mAgo(12) >= new Date(fy - 1, 3, 1) ? 1500 : 0;
  check('this year so far and the same months last year', tr.thisYear === expNow && tr.lastYear === expLast, [tr.thisYear, tr.lastYear, expNow, expLast]);
  const k = await uikit('1956');
  ok(api('user.language', { lang: 'ml' }, t.tok.exec), 'ml');
  await k.signIn(t.login('exec'), t.pin.exec);
  await k.p.evaluate(id => call('crm.customer', { partyId: id }, function (d) { S.ch = d; go('custView'); }), t.cust.partyId); await k.wait(1500);
  const txt = await k.text();
  check('the card shows what they bought with this year and last (Malayalam) and 12 bars', txt.includes('അവർ വാങ്ങിയത്') && txt.includes('ഈ വർഷം ഇതുവരെ') && (await k.p.$$('svg rect')).length === 12, txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-trend');
  done(); process.exit(process.exitCode || 0);
})();
