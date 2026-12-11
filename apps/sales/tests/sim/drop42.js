// Drop 4.2: colours, GST 2.0 rate book per HSN code, rate / MRP / lowest price, man-hours, document number formats,
// prices with or without tax (agreed final amount worked backwards), archiving per module.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 400)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const exec = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const smgr = addUser(dt, 'Ravi Sales Manager', 'rsm@demo.in', ['SALES_MGR']);
const store = addUser(dt, 'Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const cashier = addUser(dt, 'Lali Cashier', 'lali@demo.in', ['CASHIER']);

// ---- corporate colours
let r = api('company.colours', { primary: 'blue', accent: '#F2B84B' }, sup);
check('colours must be #RRGGBB', !r.ok, r);
ok(api('company.colours', { primary: '#1D4E89', accent: '#E8A33D' }, sup), 'colours');
let me = ok(api('me', {}, exec), 'me');
check('every user gets the company colours', me.colours.primary === '#1D4E89' && me.colours.accent === '#E8A33D', me.colours);
check('sign-in screen gets them too', ok(api('brand', {}), 'b').colours.primary === '#1D4E89');
check('sales cannot change colours', api('company.colours', { primary: '#000000', accent: '#FFFFFF' }, exec).errors[0].code === 'no_access');

// ---- tiles
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
check('Accounts sees GST rates; sales does not', tiles(acct).includes('hsn') && !tiles(exec).includes('hsn'), [tiles(acct), tiles(exec)]);
check('Super admin sees Document numbers and Archive', tiles(sup).includes('numbers') && tiles(sup).includes('archive'), tiles(sup));
check('Owner sees Archive; sales does not', tiles(owner).includes('archive') && !tiles(exec).includes('archive'));

// ---- GST 2.0 rates and units
const L = ok(api('items.get', {}, dt), 'lk');
check('GST 2.0 rates: 0, 0.25, 3, 5, 18, 40 — no 12 or 28', JSON.stringify(L.taxes.map(t => t.rate).sort((a, b) => a - b)) === '[0,0.25,3,5,18,40]', L.taxes.map(t => t.rate));
check('man-hours and man-days are units, printed as OTH on GST returns', ['MHR', 'MDY'].every(c => L.uoms.some(u => u.code === c)) && Store.find('mdm.uom', u => u.code === 'MHR')[0].gst_uqc === 'OTH', L.uoms.map(u => u.code));
const g18 = L.taxes.find(t => t.rate === 18).id, g5 = L.taxes.find(t => t.rate === 5).id, g40 = L.taxes.find(t => t.rate === 40).id;

// ---- rate, MRP, lowest price
r = api('items.save', { name: 'Paint 1L', hsn_sac: '3209', tax_code_id: g18, base_uom: 'NOS', rate: 100, floor_price: 120 }, dt);
check('lowest price above the rate is refused', !r.ok && /lowest price is above the rate/i.test(JSON.stringify(r.errors)), r);
r = api('items.save', { name: 'Paint 1L', hsn_sac: '3209', tax_code_id: g18, base_uom: 'NOS', rate: 100, mrp: 110 }, dt);
check('rate + GST above the MRP is refused (100 + 18% = 118 > 110)', !r.ok && /MRP/.test(JSON.stringify(r.errors)), r);
let paint = ok(api('items.save', { name: 'Paint 1L', hsn_sac: '3209', tax_code_id: g18, base_uom: 'NOS', rate: 100, mrp: 130, floor_price: 90 }, dt), 'paint').item;
check('an MRP marks the item as pre-packaged', Store.get('mdm.item', paint.id).packaging_form === 'pre_packaged_labelled');
check('new HSN code waits for Accounts', Store.find('mdm.hsn_sac', h => h.code === '3209')[0].rate_status === 'proposed');
paint = ok(api('items.verifyTax', { id: paint.id, version: paint.version }, acct), 'v').item;
const h3209 = Store.find('mdm.hsn_sac', h => h.code === '3209')[0];
check('checking the first item also settles its code\'s rate', h3209.rate_status === 'verified' && h3209.tax_code_id === g18, h3209);
let primer = ok(api('items.save', { name: 'Primer 1L', hsn_sac: '3209', tax_code_id: g5, base_uom: 'NOS', rate: 80 }, store), 'primer').item;
check('a second item with the same code takes the verified rate and needs no check', primer.tax_code_id === g18 && primer.tax_status === 'verified', [primer.tax_code_id === g5, primer.tax_status]);
ok(api('items.opening', { id: paint.id, qty: 100, unit_cost: 60 }, dt), 'op'); ok(api('items.opening', { id: primer.id, qty: 100, unit_cost: 50 }, dt), 'op2');
const svc = ok(api('items.save', { name: 'Painting labour', kind: 'service', hsn_sac: '995472', tax_code_id: g18, base_uom: 'MHR', rate: 250 }, dt), 'svc').item;
ok(api('items.verifyTax', { id: svc.id, version: svc.version }, acct), 'sv');
check('service sold by the man-hour', Store.get('mdm.item', svc.id).base_uom === 'MHR');

// ---- HSN rate book: a notified change with a future date
let hl = ok(api('hsn.list', {}, acct), 'hl');
const row = hl.rows.find(x => x.code === '3209');
check('rate book lists the code with its 2 items', row && row.items === 2 && row.verified && row.rate === 'GST 18%', row);
r = api('hsn.save', { id: row.id, version: row.version, description: 'Paints and varnishes', tax_code_id: g18, next_tax_code_id: g5, next_effective_from: '2020-01-01' }, acct);
check('Drop 19.27: a new rate from a day already come becomes the current rate at once', r.ok && r.data.applied && r.data.rows.find(x => x.code === '3209').rate === 'GST 5%' && !r.data.rows.find(x => x.code === '3209').next, r);
check('sales cannot change rates', !api('hsn.save', { id: row.id, version: row.version, tax_code_id: g5, description: 'x' }, exec).ok);
const future = new Date(Date.now() + 10 * 86400000), fd = future.toISOString().slice(0, 10);
ok(api('hsn.save', { id: row.id, version: Store.find('mdm.hsn_sac', x => x.id === row.id)[0].version, description: 'Paints and varnishes', tax_code_id: g18, next_tax_code_id: g5, next_effective_from: fd, rate_note: 'Notification 9/2026' }, acct), 'next');
const paintRow = Store.get('mdm.item', paint.id);
check('today the item is still 18%', Tax.forItem(paintRow, new Date()).tc.id === g18);
check('from the notified date it is 5%, with nobody touching the item', Tax.forItem(paintRow, new Date(future.getTime() + 86400000)).tc.id === g5);
check('nightly promotion does nothing before the date', dtHsnPromote_(Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '')) === 0);
// an ended rate stops billing until Accounts acts
const tc12 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 12)[0];
check('fresh install has no 12% rate at all', !tc12);
const own = ok(api('items.save', { id: primer.id, version: Store.get('mdm.item', primer.id).version, name: 'Primer 1L', hsn_sac: '3209', tax_code_id: g40, tax_follows_hsn: false, base_uom: 'NOS', rate: 80, kind: 'goods' }, acct), 'own').item;
check('Accounts can give one item its own rate (not following the code)', own.tax_follows_hsn === false && own.tax_code_id === g40, own);
ok(api('items.verifyTax', { id: own.id, version: own.version }, accMgr), 'v40');
check('the rate book counts it as an exception', ok(api('hsn.list', { q: '3209' }, acct), 'h').rows[0].exceptions === 1);
const back = ok(api('items.save', { id: own.id, version: Store.get('mdm.item', own.id).version, name: 'Primer 1L', hsn_sac: '3209', tax_code_id: g18, tax_follows_hsn: true, base_uom: 'NOS', rate: 80, kind: 'goods' }, acct), 'back').item;
check('and back to following the code', back.tax_follows_hsn === true && back.tax_status === 'verified', back);

// ---- customer
const cust = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5' }), exec), 'c').party;
ok(editParty(accMgr, cust.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'credit');
const custId = cust.customer.id;

// ---- prices with tax included: the agreed final amount
let L2 = ok(api('orders.get', {}, exec), 'ol');
check('order form knows the company default (prices before tax)', L2.inclusiveDefault === false);
let o = ok(api('orders.save', { customerId: custId, tax_inclusive: true, lines: [{ item_id: paint.id, qty: 10, amount: 1180 }] }, exec), 'inc').order;
check('1,180 with tax for 10 at 18%: 1,000 + 180, no discount', o.taxInclusive && o.taxable === 1000 && o.tax === 180 && o.total === 1180 && o.lines[0].manual_discount_pct === 0, o);
o = ok(api('orders.save', { id: o.id, version: o.version, customerId: custId, tax_inclusive: true, lines: [{ item_id: paint.id, qty: 10, amount: 1150 }] }, exec), 'neg').order;
check('negotiated 1,150: total stays exactly 1,150 (974.58 + 175.42)', o.total === 1150 && o.taxable === 974.58 && o.tax === 175.42, [o.taxable, o.tax, o.total]);
check('the discount is measured before tax against the list (2.54%)', Math.abs(o.lines[0].manual_discount_pct - 2.542) < 0.01 && o.lines[0].line_amount === 1150, o.lines[0]);
let c = ok(api('orders.confirm', { id: o.id }, exec), 'conf');
check('2.54% is inside the executive\'s 5%: confirmed', c.order.status === 'confirmed', c.order.status);
const incOrder = c.order;
o = ok(api('orders.save', { customerId: custId, tax_inclusive: true, lines: [{ item_id: paint.id, qty: 10, amount: 1100 }] }, exec), 'big').order;
check('1,100 means 6.78% off: goes to the manager', o.lines[0].manual_discount_pct > 5 && ok(api('orders.confirm', { id: o.id }, exec), 'c').order.status === 'awaiting_approval');
r = api('orders.save', { customerId: custId, tax_inclusive: true, lines: [{ item_id: paint.id, qty: 1, price: 131 }] }, exec);
check('a price with tax above the MRP (131 > 130) is refused', !r.ok && /MRP/.test(r.errors[0].message), r);
o = ok(api('orders.save', { customerId: custId, lines: [{ item_id: paint.id, qty: 4, price: 95 }] }, exec), 'excl').order;
check('without tax: price 95 × 4 = 380 + 18% = 448.40', !o.taxInclusive && o.taxable === 380 && o.total === 448.4 && o.lines[0].manual_discount_pct === 5, o);
o = ok(api('orders.save', { customerId: custId, lines: [{ item_id: svc.id, qty: 7.5 }] }, exec), 'svc').order;
check('7.5 man-hours of labour at 250 = 1,875', o.taxable === 1875 && o.lines[0].uom === 'MHR', [o.taxable, o.lines[0].uom]);

// deliver and bill the inclusive order: the bill keeps the agreed 1,150
const pend = ok(api('deliveries.pending', {}, store), 'dp').find(x => x.id === incOrder.id);
ok(api('deliveries.create', { orderId: incOrder.id, lines: pend.lines.map(l => ({ soLineId: l.soLineId, qty: l.left })) }, store), 'dl');
const inv = ok(api('invoices.create', { orderId: incOrder.id }, exec), 'inv');
check('bill total is exactly the agreed 1,150', inv.total === 1150 || inv.grandTotal === 1150 || Number(Store.find('sales.invoice', i => i.invoice_no === inv.no)[0].grand_total) === 1150, inv);

// ---- document numbers
let nums = ok(api('numbers.list', {}, sup), 'nl');
const soN = nums.rows.find(x => x.type === 'sales_order'), invN = nums.rows.find(x => x.type === 'sales_invoice');
check('patterns carried as SO/{FY}/####, preview shows the next number', soN.pattern === 'SO/{FY}/####' && /^SO\/2026-27\/\d{4}$/.test(soN.preview[0]), soN);
r = api('numbers.save', { id: soN.id, version: soN.version, pattern: 'SO-{BRANCH}-###', next: soN.next }, sup);
check('unknown token refused', !r.ok && r.errors[0].field === 'pattern', r);
r = api('numbers.save', { id: soN.id, version: soN.version, pattern: 'SO/{YY}{MM}/', next: soN.next }, sup);
check('a pattern without # is refused', !r.ok, r);
r = api('numbers.save', { id: soN.id, version: soN.version, pattern: 'SO/{FY}/####', next: 1 }, sup);
check('the next number cannot go back', soN.next > 1 ? !r.ok && r.errors[0].field === 'next' : r.ok, r);
r = api('numbers.save', { id: invN.id, version: invN.version, pattern: 'SHARMA-TRADERS-INVOICE/{FY}/#####', next: invN.next }, sup);
check('a bill number longer than 16 characters is refused (GST rule)', !r.ok && /16/.test(JSON.stringify(r.errors)), r);
check('sales cannot change number formats', !api('numbers.save', { id: soN.id, version: soN.version, pattern: 'X/###', next: 50 }, exec).ok);
nums = ok(api('numbers.save', { id: soN.id, version: soN.version, pattern: 'ORD/{FY2}/{MM}-#####', next: 100 }, sup), 'ns');
o = ok(api('orders.save', { customerId: custId, lines: [{ item_id: paint.id, qty: 1 }] }, exec), 'new no').order;
const mm = ('0' + (new Date().getMonth() + 1)).slice(-2);
check('the next order uses the new format: ORD/26-27/' + mm + '-00100', o.no === 'ORD/26-27/' + mm + '-00100', o.no);

// ---- archiving
let al = ok(api('archive.list', {}, owner), 'al');
check('policies per module: sales off by default, sign-ins on', al.modules.find(m => m.code === 'C3').auto === false && al.modules.find(m => m.code === 'C12').auto === true, al.modules.map(m => [m.code, m.auto, m.days]));
check('accountant manager can look but not change', ok(api('archive.list', {}, accMgr), 'a').canEdit === false && !api('archive.policy', { code: 'C3', auto: true, days: 365 }, accMgr).ok);
r = api('archive.policy', { code: 'C3', auto: true, days: 3 }, owner);
check('archiving after fewer than 7 days refused', !r.ok, r);
al = ok(api('archive.policy', { code: 'C3', auto: true, days: 400 }, owner), 'pol');
check('owner turns on auto-archiving for sales after 400 days', al.modules.find(m => m.code === 'C3').auto && al.modules.find(m => m.code === 'C3').days === 400);
r = api('archive.record', { table: 'sales.sales_order', id: incOrder.id }, exec);
check('a billed order with an unpaid bill cannot be archived', !r.ok && /not fully paid/.test(r.errors[0].message), r);
ok(api('receipts.create', { partyId: cust.id, amount: 1150, mode: 'cash' }, cashier), 'paid');
ok(api('archive.record', { table: 'sales.sales_order', id: incOrder.id }, exec), 'arch');
check('the order, its lines, delivery and bill move to the archive file', !Store.all('sales.sales_order').some(x => x.id === incOrder.id) && !Store.all('sales.invoice').some(x => x.invoice_no === inv.no) && Archive.find('sales.so_line', () => true).length === 1 && Archive.rows('sales.invoice').length === 1 && Archive.rows('sales.delivery_line').length === 1,
  [Archive.find('sales.so_line', () => true).length, Archive.rows('sales.invoice').length]);
check('archive file registered in the file list', Store.all('cfg.files').some(f => f.fiscal_year === 'archive' && f.schema === 'sales'), Store.all('cfg.files').map(f => f.fiscal_year));
let list = ok(api('orders.list', {}, exec), 'l');
check('everyday order list no longer shows it', !list.some(x => x.id === incOrder.id));
list = ok(api('orders.list', { archived: true }, exec), 'la');
check('"Include archived" finds it, marked archived', list.some(x => x.id === incOrder.id && x.archived));
let og = ok(api('orders.get', { id: incOrder.id, archived: true }, exec), 'og').order;
check('archived order opens with its lines', og.archived && og.lines.length === 1 && og.lines[0].line_amount === 1150, og);
check('archived bill is still searchable and opens', ok(api('invoices.list', { q: inv.no, archived: true }, exec), 'il').some(x => x.archived) && ok(api('invoices.get', { id: Archive.rows('sales.invoice')[0].id, archived: true }, exec), 'ig').archived);
r = api('orders.cancel', { id: incOrder.id, version: og.version, reason: 'x' }, smgr);
check('archived records cannot be changed', !r.ok, r);
ok(api('archive.restore', { table: 'sales.sales_order', id: incOrder.id }, exec), 'restore');
check('bring back: order and bill are live again, archive empty', Store.all('sales.sales_order').some(x => x.id === incOrder.id) && Store.all('sales.invoice').some(x => x.invoice_no === inv.no) && Archive.rows('sales.so_line').length === 0);
r = api('archive.record', { table: 'mdm.item', id: paint.id }, dt);
check('an active item cannot be archived', !r.ok && /inactive/.test(r.errors[0].message), r);
al = ok(api('archive.now', { code: 'C12' }, owner), 'now');
check('archive now runs a module by hand (nothing old enough yet)', al.result && al.result.moved === 0 && al.modules.find(m => m.code === 'C12').lastRun, al.result);
// age-based move: an old sign-in session goes after 30 days
const sys = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
const ses = Store.all('cfg.session')[0];
Tx.run('t', sys, tx => tx.update('cfg.session', ses.id, { last_seen_at: new Date(Date.now() - 60 * 86400000), status: 'ended' }));
jobNightly();
check('the nightly job archives the 60-day-old session', !Store.all('cfg.session').some(s => s.id === ses.id) && Archive.rows('cfg.session').some(s => s.id === ses.id), Store.all('cfg.session').length);
check('sign-in still works for current sessions', ok(api('me', {}, exec), 'me2').name === 'Asha Sales');

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
