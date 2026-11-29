// Drop 19.63: supplier bills past their due date. Written straight to the books: Tata (not MSME) bill due 10 days ago with ₹5,000
// still to pay; Kochi Tools (micro enterprise) bill due 2 days ago with ₹1,200 to pay; a Tata bill due in 5 days; a Kochi bill due
// 20 days ago but paid. Overdue lists Kochi first (MSME), then Tata.
const { check, signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Meera', login: 'meera1963@demo.in', roles: ['ACC_MGR'] }, dt), 'u'), acc = signInAs('meera1963@demo.in', u.tempPin, '471963');
  const co = Store.all('mdm.company')[0].id, day = n => dtAddDays_(dtDay_(), n);
  const tata = Utilities.getUuid(), kochi = Utilities.getUuid();
  Tx._raw('mdm.party', [{ id: tata, company_id: co, name: 'Tata Steel', party_type: 'company', status: 'active' }, { id: kochi, company_id: co, name: 'Kochi Tools', party_type: 'proprietorship', status: 'active', msme_category: 'micro' }]); Store.forget('mdm.party');
  const bills = [], items = [];
  const bill = (no, vendor, due, total, balance) => { bills.push({ id: Utilities.getUuid(), company_id: co, bill_no: no, vendor_bill_no: 'V' + no, vendor_bill_date: day(-30), vendor_party_id: vendor, total_value: total, status: 'posted', due_date: due }); items.push({ id: Utilities.getUuid(), company_id: co, side: 'payable', kind: 'bill', party_id: vendor, document_no: 'V' + no + ' (' + no + ')', amount: total, balance, due_date: due, status: balance ? 'open' : 'settled' }); };
  bill('PB/1', tata, day(-10), 5000, 5000); bill('PB/2', kochi, day(-2), 1200, 1200); bill('PB/3', tata, day(5), 900, 900); bill('PB/4', kochi, day(-20), 700, 0);
  Tx._raw('purchase.supplier_bill', bills); Tx._raw('fin.open_item', items); ['purchase.supplier_bill', 'fin.open_item'].forEach(t => Store.forget(t));
  const rows = ok(api('pbills.list', { overdue: true }, acc), 'l');
  check('overdue: Kochi Tools (MSME, 2 days) first, then Tata (10 days); not due and paid left out', rows.map(r => r.no + ':' + r.overdueDays + (r.msme ? 'M' : '')).join(' ') === 'PB/2:2M PB/1:10', rows.map(r => [r.no, r.overdueDays, r.msme]));
  const k = await uikit('1963');
  ok(api('user.language', { lang: 'ml' }, acc), 'ml');
  await k.signIn('meera1963@demo.in', '471963');
  await k.p.evaluate(() => { S.pbOver = true; }); await k.go('pbills', 2000);
  const txt = await k.text();
  check('the screen (Malayalam): two overdue, ₹6,200, the MSME mark and days late', txt.includes('കാലാവധി കഴിഞ്ഞത്: 2') && txt.includes('₹6,200') && txt.includes('MSME') && txt.includes('10 ദിവസം വൈകി'), txt.slice(0, 600));
  check('fits a phone', await k.fits()); await k.shot('1-overdue');
  done(); process.exit(process.exitCode || 0);
})();
