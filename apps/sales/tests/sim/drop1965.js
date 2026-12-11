// Drop 19.65: quotations about to run out. Written straight to the books, for Sharma: QT/1 sent, valid until today; QT/2 sent, in 3
// days; QT/3 approved, in 7 days; QT/4 sent, in 10 days; QT/5 ordered, in 2 days; QT/6 sent, ended yesterday. Ending soon lists
// QT/1, QT/2, QT/3 with the days left.
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const t = sales19('1965'), { ok } = t, co = Store.all('mdm.company')[0].id, day = n => dtAddDays_(dtDay_(), n);
  const q = (no, status, valid) => ({ id: Utilities.getUuid(), company_id: co, quote_no: no, quote_date: day(-10), valid_until: day(valid), customer_party_id: t.cust.partyId, total_value: 1000, status });
  Tx._raw('sales.quotation', [q('QT/1', 'quote_sent', 0), q('QT/2', 'quote_sent', 3), q('QT/3', 'approved', 7), q('QT/4', 'quote_sent', 10), q('QT/5', 'ordered', 2), q('QT/6', 'quote_sent', -1)]); Store.forget('sales.quotation');
  const rows = ok(api('cq.list', { status: 'approved,quote_sent', ending: true }, t.tok.exec), 'l').rows;
  check('ending soon: QT/1 today, QT/2 in 3 days, QT/3 in 7', rows.map(r => r.no + ':' + r.daysLeft).join(' ') === 'QT/1:0 QT/2:3 QT/3:7', rows.map(r => [r.no, r.daysLeft]));
  const k = await uikit('1965');
  ok(api('user.language', { lang: 'ml' }, t.tok.exec), 'ml');
  await k.signIn(t.login('exec'), t.pin.exec);
  await k.p.evaluate(() => { S.qtF = 'ending'; }); await k.go('quotes', 1500);
  const txt = await k.text();
  check('the screen (Malayalam): Ending soon with Ends today and Ends in 3 days', txt.includes('ഉടൻ അവസാനിക്കുന്നവ') && txt.includes('ഇന്ന് അവസാനിക്കും') && txt.includes('3 ദിവസത്തിനകം അവസാനിക്കും') && !txt.includes('QT/4'), txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-ending');
  done(); process.exit(process.exitCode || 0);
})();
