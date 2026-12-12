// Drop 19.20: the last rate ordered from this vendor, shown on purchase order lines. Orders written straight to the books here (the
// order flow has its own tests): from Tata, gloves at ₹70 (1 Nov), then ₹66 (20 Nov) and a draft at ₹50 (25 Nov, not approved yet);
// a cancelled order at ₹40; from Kochi Metals ₹75. Tata's last rate is ₹66 from PO/2; Kochi's its own ₹75; nothing for bolts.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const pexec = addUser(dt, 'Priya Purchase', 'priya1920@demo.in', ['PURCHASE_EXEC']);
const co = Store.all('mdm.company')[0].id, br = Store.all('mdm.branch')[0].id;
const tata = Utilities.getUuid(), kochi = Utilities.getUuid(), gloves = Utilities.getUuid(), bolts = Utilities.getUuid();
const pos = [], lines = [];
const po = (no, date, vendor, status, rate) => { const id = Utilities.getUuid(); pos.push({ id, company_id: co, branch_id: br, po_no: no, po_date: new Date(date + 'T00:00:00+05:30'), vendor_party_id: vendor, status }); lines.push({ company_id: co, branch_id: br, purchase_order_id: id, line_no: 1, item_id: gloves, qty: 10, uom_code: 'PR', rate, discount_pct: 0, net_rate: rate }); };
po('PO/1', '2026-11-01', tata, 'received', 70); po('PO/2', '2026-11-20', tata, 'approved', 66); po('PO/3', '2026-11-25', tata, 'draft', 50); po('PO/4', '2026-11-26', tata, 'cancelled', 40); po('PO/5', '2026-11-22', kochi, 'part_received', 75);
Tx._raw('purchase.purchase_order', pos); Tx._raw('purchase.po_line', lines); ['purchase.purchase_order', 'purchase.po_line'].forEach(t => Store.forget(t));
const r = ok(api('po.lastRates', { vendorPartyId: tata }, pexec), 'lr').items;
check('Tata\'s last rate for gloves is ₹66 a pair from PO/2 (a draft and a cancelled order do not count)', r[gloves] && r[gloves].rate === 66 && r[gloves].no === 'PO/2' && r[gloves].uom === 'PR' && r[gloves].date === '2026-11-20', r[gloves]);
check('nothing for bolts', !r[bolts]);
check('Kochi Metals has its own ₹75', ok(api('po.lastRates', { vendorPartyId: kochi }, pexec), 'lk').items[gloves].rate === 75);
check('no vendor gives nothing', Object.keys(ok(api('po.lastRates', {}, pexec), 'l0').items).length === 0);
done();
