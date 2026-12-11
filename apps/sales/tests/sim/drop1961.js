// Drop 19.61: what was received today, on Collect. Lali (cashier) takes ₹500 cash and ₹1,000 by UPI from Sharma; Meera (Accounts)
// takes ₹2,000 cash; a receipt dated yesterday and a bounced one do not count. Today: ₹3,500 in 3 receipts, cash ₹2,500, UPI ₹1,000;
// Lali took ₹1,500.
const { check, signInAs, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const t = sales19('1961'), { ok, dt } = t;
  t.sell(60);
  const cu = ok(api('users.save', { name: 'Lali', login: 'lali1961@demo.in', roles: ['CASHIER'] }, dt), 'c'), lali = signInAs('lali1961@demo.in', cu.tempPin, '361961');
  const rec = (tok, amount, mode) => ok(api('receipts.create', Object.assign({ partyId: t.cust.partyId, amount, mode }, mode === 'cash' ? {} : { instrument_no: 'UTR' + amount }), tok), 'r' + amount);
  rec(lali, 500, 'cash'); rec(lali, 1000, 'upi'); rec(t.tok.acc, 2000, 'cash');
  const old = rec(t.tok.acc, 300, 'cash'), bad = rec(t.tok.acc, 400, 'upi');
  const r1 = Store.find('fin.receipt', r => r.receipt_no === old.no)[0], r2 = Store.find('fin.receipt', r => r.receipt_no === bad.no)[0];
  Store.apply('fin.receipt', [], [{ id: r1.id, row: Object.assign({}, r1, { receipt_date: dtAddDays_(dtDay_(), -1) }) }, { id: r2.id, row: Object.assign({}, r2, { status: 'bounced' }) }]);
  const d = ok(api('receipts.open', {}, lali), 'open').today;
  check('today: ₹3,500 in 3 receipts, cash ₹2,500 then UPI ₹1,000; Lali took ₹1,500', d.n === 3 && d.total === 3500 && d.byMode.map(m => m.mode + ':' + m.amount).join(' ') === 'cash:2500 upi:1000' && d.mine === 1500, d);
  const k = await uikit('1961');
  ok(api('user.language', { lang: 'hi' }, lali), 'hi');
  await k.signIn('lali1961@demo.in', '361961'); await k.go('collect', 1500);
  await k.p.click('details summary'); await k.wait(200);
  const txt = await k.text();
  check('Collect (Hindi) shows Received today ₹3,500, UPI ₹1,000 and Taken by me ₹1,500', txt.includes('आज मिला') && txt.includes('₹3,500') && txt.includes('यूपीआई') && txt.includes('मैंने लिया') && txt.includes('₹1,500'), txt.slice(0, 500));
  check('fits a phone', await k.fits()); await k.shot('1-today');
  done(); process.exit(process.exitCode || 0);
})();
