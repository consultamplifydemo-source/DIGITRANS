// Drop 19.50: bills past their due date. Three bills to Sharma (₹1,180, ₹2,360, ₹3,540); the first made due 10 days ago, the second
// 3 days ago, the third not yet due; the second then paid in full. Overdue lists the first only (10 days late), and the screen shows it.
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const t = sales19('1950'), { ok, dt } = t;
  t.sell(10); t.sell(20); t.sell(30);
  const inv = Store.all('sales.invoice').sort((a, b) => String(a.invoice_no).localeCompare(b.invoice_no));
  const oi = n => Store.find('fin.open_item', x => x.document_no === inv[n].invoice_no)[0];
  const due = (n, days) => { const x = oi(n); Store.apply('fin.open_item', [], [{ id: x.id, row: Object.assign({}, x, { due_date: dtAddDays_(dtDay_(), days) }) }]); };
  due(0, -10); due(1, -3); due(2, 5);
  let rows = ok(api('invoices.list', { overdue: true }, dt), 'list');
  check('two overdue, most late first: 10 and 3 days', rows.length === 2 && rows[0].no === inv[0].invoice_no && rows[0].overdueDays === 10 && rows[1].overdueDays === 3, rows.map(r => [r.no, r.overdueDays]));
  const all = ok(api('invoices.list', {}, dt), 'all');
  check('the full list still has all three, the one not due with no days late', all.length === 3 && all.find(r => r.no === inv[2].invoice_no).overdueDays === 0);
  const x = oi(1); Store.apply('fin.open_item', [], [{ id: x.id, row: Object.assign({}, x, { balance: 0, status: 'settled' }) }]);
  rows = ok(api('invoices.list', { overdue: true }, dt), 'list2');
  check('a bill paid in full is not overdue', rows.length === 1 && rows[0].no === inv[0].invoice_no && rows[0].balance === 1180, rows);
  const k = await uikit('1950');
  ok(api('user.language', { lang: 'ml' }, t.tok.acc), 'ml');
  await k.signIn(t.login('acc'), t.pin.acc); await k.p.evaluate(() => { S.bOver = true; }); await k.go('bills', 2000);
  const txt = await k.text();
  check('Bills › Overdue shows one bill, 10 days late, with the total due (Malayalam)', txt.includes('10 ദിവസം വൈകി') && txt.includes('കാലാവധി കഴിഞ്ഞത്: 1') && txt.includes('₹1,180'), txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-overdue');
  done(); process.exit(process.exitCode || 0);
})();
