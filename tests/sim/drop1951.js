// Drop 19.51: purchase orders whose goods are late. Written straight to the books: PO/1 approved, line due 6 days ago, nothing received
// (6 days late); PO/2 part received, one line due 2 days ago received in full and another due 4 days ago half received (4 days late);
// PO/3 approved, due in 3 days; PO/4 received; PO/5 approved with no line date but the order expected 9 days ago (9 days late).
const { check, signInAs, done } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const pu = ok(api('users.save', { name: 'Priya Purchase', login: 'priya1951@demo.in', roles: ['PURCHASE_EXEC'] }, dt), 'u'), pexec = signInAs('priya1951@demo.in', pu.tempPin, '951951');
  const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id, item = Utilities.getUuid(), vendor = Utilities.getUuid();
  const day = n => dtAddDays_(dtDay_(), n), pos = [], lines = [];
  const po = (no, status, expected, ls) => { const id = Utilities.getUuid(); pos.push({ id, company_id: co, branch_id: br, po_no: no, po_date: day(-20), vendor_party_id: vendor, status, expected_date: expected === null ? '' : day(expected), total_value: 1000 }); ls.forEach(l => lines.push({ company_id: co, branch_id: br, purchase_order_id: id, item_id: item, qty: l[0], received_qty: l[1], delivery_date: l[2] === null ? '' : day(l[2]), uom: 'NOS', rate: 10 })); };
  po('PO/1', 'approved', -1, [[10, 0, -6]]); po('PO/2', 'part_received', null, [[10, 10, -2], [10, 5, -4]]); po('PO/3', 'approved', 3, [[10, 0, 3]]);
  po('PO/4', 'received', -30, [[10, 10, -30]]); po('PO/5', 'approved', -9, [[5, 0, null]]);
  Tx._raw('purchase.purchase_order', pos); Tx._raw('purchase.po_line', lines); ['purchase.purchase_order', 'purchase.po_line'].forEach(t => Store.forget(t));
  const late = ok(api('po.list', { late: true }, pexec), 'late');
  check('late: PO/5 9 days, PO/1 6 days, PO/2 4 days, most late first', late.map(o => o.no + ':' + o.lateDays).join(' ') === 'PO/5:9 PO/1:6 PO/2:4', late.map(o => o.no + ':' + o.lateDays));
  const open = ok(api('po.list', { status: 'open' }, pexec), 'open');
  check('open still lists PO/3 (not due yet) with no days late', open.some(o => o.no === 'PO/3' && o.lateDays === 0) && open.length === 4);
  const k = await uikit('1951');
  ok(api('user.language', { lang: 'hi' }, pexec), 'hi');
  await k.signIn('priya1951@demo.in', '951951');
  await k.p.evaluate(() => { S.poFilter = 'late'; }); await k.go('buy', 2000);
  const txt = await k.text();
  check('Purchase orders › Late (Hindi) shows the three with days late', txt.includes('देर से') && txt.includes('9 दिन देर') && txt.includes('4 दिन देर') && !txt.includes('PO/3'), txt.slice(0, 500));
  check('fits a phone', await k.fits()); await k.shot('1-late');
  done(); process.exit(process.exitCode || 0);
})();
