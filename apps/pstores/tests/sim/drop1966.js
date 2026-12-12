// Drop 19.66: what is overdue and due this week, on Pay vendors. Written straight to the books: Tata ₹5,000 due 10 days ago and
// ₹900 due in 3 days; Kochi Tools (micro enterprise) ₹1,200 due in 5 days; Malabar ₹800 due in 20 days. Overdue ₹5,000, due in 7 days
// ₹2,100; Kochi first (MSME), then Tata; Malabar not listed. Tapping Kochi picks it to pay.
const { check, signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Meera', login: 'meera1966@demo.in', roles: ['ACC_MGR'] }, dt), 'u'), acc = signInAs('meera1966@demo.in', u.tempPin, '471966');
  const co = Store.all('mdm.company')[0].id, day = n => dtAddDays_(dtDay_(), n);
  const tata = Utilities.getUuid(), kochi = Utilities.getUuid(), mal = Utilities.getUuid();
  Tx._raw('mdm.party', [{ id: tata, company_id: co, name: 'Tata Steel', party_type: 'company', status: 'active' }, { id: kochi, company_id: co, name: 'Kochi Tools', party_type: 'proprietorship', status: 'active', msme_category: 'micro' },
    { id: mal, company_id: co, name: 'Malabar Paints', party_type: 'company', status: 'active' }]); Store.forget('mdm.party');
  const oi = (party, no, due, bal) => ({ id: Utilities.getUuid(), company_id: co, side: 'payable', kind: 'bill', party_id: party, document_no: no, document_date: day(-30), amount: bal, balance: bal, due_date: due, status: 'open' });
  Tx._raw('fin.open_item', [oi(tata, 'T1', day(-10), 5000), oi(tata, 'T2', day(3), 900), oi(kochi, 'K1', day(5), 1200), oi(mal, 'M1', day(20), 800)]); Store.forget('fin.open_item');
  const x = ok(api('payments.open', {}, acc), 'o').soon;
  check('overdue ₹5,000, due in 7 days ₹2,100; Kochi (MSME) then Tata; Malabar not listed', x.late === 5000 && x.week === 2100 && x.vendors.map(v => v.name + ':' + v.late + '/' + v.week + (v.msme ? 'M' : '')).join(' ') === 'Kochi Tools:0/1200M Tata Steel:5000/900', x);
  const k = await uikit('1966');
  ok(api('user.language', { lang: 'hi' }, acc), 'hi');
  await k.signIn('meera1966@demo.in', '471966'); await k.go('pay', 1500);
  let txt = await k.text();
  check('Pay vendors (Hindi): overdue ₹5,000 and due in 7 days ₹2,100', txt.includes('₹5,000') && txt.includes('7 दिन में देय') && txt.includes('₹2,100'), txt.slice(0, 500));
  check('fits a phone', await k.fits()); await k.shot('1-soon');
  await k.p.click('details .list button.item'); await k.wait(400);
  check('tapping Kochi Tools picks it to pay', await k.p.evaluate(() => S.py.partyId) === kochi);
  done(); process.exit(process.exitCode || 0);
})();
