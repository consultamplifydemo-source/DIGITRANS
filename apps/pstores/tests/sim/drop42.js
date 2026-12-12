// pstores port: purchase side only (the outsider is the lab; numbers on purchase orders; archive policies of this app).
// Drop 4.2: colours, GST 2.0 rate book per HSN code, rate / MRP / lowest price, man-hours, document number formats,
// prices with or without tax (agreed final amount worked backwards), archiving per module.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 400)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const exec = addUser(dt, 'Asha Lab', '9876543210', ['LAB']);   // pstores: the outsider is the lab (no sales roles here)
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
check('the lab cannot change colours', api('company.colours', { primary: '#000000', accent: '#FFFFFF' }, exec).errors[0].code === 'no_access');

// ---- tiles
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
check('Accounts sees GST rates; the lab does not', tiles(acct).includes('hsn') && !tiles(exec).includes('hsn'), [tiles(acct), tiles(exec)]);
check('Super admin sees Document numbers and Archive', tiles(sup).includes('numbers') && tiles(sup).includes('archive'), tiles(sup));
check('Owner sees Archive; the lab does not', tiles(owner).includes('archive') && !tiles(exec).includes('archive'));

// ---- GST 2.0 rates and units
const L = ok(api('items.get', {}, dt), 'lk');
check('GST 2.0 rates: 0, 0.25, 3, 5, 18, 40 — no 12 or 28', JSON.stringify(L.taxes.map(t => t.rate).sort((a, b) => a - b)) === '[0,0.25,3,5,18,40]', L.taxes.map(t => t.rate));
check('man-hours and man-days are units, printed as OTH on GST returns', ['MHR', 'MDY'].every(c => L.uoms.some(u => u.code === c)) && Store.find('mdm.uom', u => u.code === 'MHR')[0].gst_uqc === 'OTH', L.uoms.map(u => u.code));
const g18 = L.taxes.find(t => t.rate === 18).id, g5 = L.taxes.find(t => t.rate === 5).id, g40 = L.taxes.find(t => t.rate === 40).id;

// ---- rate, MRP, lowest price
// pstores: no selling price, MRP or lowest price on the item.
let paint = ok(api('items.save', { name: 'Paint 1L', hsn_sac: '3209', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'paint').item;
check('new HSN code waits for Accounts', Store.find('mdm.hsn_sac', h => h.code === '3209')[0].rate_status === 'proposed');
paint = ok(api('items.verifyTax', { id: paint.id, version: paint.version }, acct), 'v').item;
const h3209 = Store.find('mdm.hsn_sac', h => h.code === '3209')[0];
check('checking the first item also settles its code\'s rate', h3209.rate_status === 'verified' && h3209.tax_code_id === g18, h3209);
let primer = ok(api('items.save', { name: 'Primer 1L', hsn_sac: '3209', tax_code_id: g5, base_uom: 'NOS', rate: 80 }, store), 'primer').item;
check('a second item with the same code takes the verified rate and needs no check', primer.tax_code_id === g18 && primer.tax_status === 'verified', [primer.tax_code_id === g5, primer.tax_status]);
ok(api('items.opening', { id: paint.id, qty: 100, unit_cost: 60 }, dt), 'op'); ok(api('items.opening', { id: primer.id, qty: 100, unit_cost: 50 }, dt), 'op2');
const svc = ok(api('items.save', { name: 'Painting labour', kind: 'service', hsn_sac: '995472', tax_code_id: g18, base_uom: 'MHR', rate: 250 }, dt), 'svc').item;
ok(api('items.verifyTax', { id: svc.id, version: svc.version }, acct), 'sv');
check('service bought by the man-hour', Store.get('mdm.item', svc.id).base_uom === 'MHR');

// ---- HSN rate book: a notified change with a future date
let hl = ok(api('hsn.list', {}, acct), 'hl');
const row = hl.rows.find(x => x.code === '3209');
check('rate book lists the code with its 2 items', row && row.items === 2 && row.verified && row.rate === 'GST 18%', row);
r = api('hsn.save', { id: row.id, version: row.version, description: 'Paints and varnishes', tax_code_id: g18, next_tax_code_id: g5, next_effective_from: '2020-01-01' }, acct);
check('Drop 19.27: a new rate from a day already come becomes the current rate at once', r.ok && r.data.applied && r.data.rows.find(x => x.code === '3209').rate === 'GST 5%' && !r.data.rows.find(x => x.code === '3209').next, r);
check('the lab cannot change rates', !api('hsn.save', { id: row.id, version: row.version, tax_code_id: g5, description: 'x' }, exec).ok);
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

// pstores: no customers, orders or bills here (the full system's tax-included order section).

// ---- document numbers
let nums = ok(api('numbers.list', {}, sup), 'nl');
const soN = nums.rows.find(x => x.type === 'purchase_order');
check('patterns carried as PO/{FY}/####, preview shows the next number', soN.pattern === 'PO/{FY}/####' && /^PO\/2026-27\/\d{4}$/.test(soN.preview[0]), soN);
r = api('numbers.save', { id: soN.id, version: soN.version, pattern: 'PO-{BRANCH}-###', next: soN.next }, sup);
check('unknown token refused', !r.ok && r.errors[0].field === 'pattern', r);
r = api('numbers.save', { id: soN.id, version: soN.version, pattern: 'PO/{YY}{MM}/', next: soN.next }, sup);
check('a pattern without # is refused', !r.ok, r);
r = api('numbers.save', { id: soN.id, version: soN.version, pattern: 'PO/{FY}/####', next: 1 }, sup);
check('the next number cannot go back', soN.next > 1 ? !r.ok && r.errors[0].field === 'next' : r.ok, r);
r = api('numbers.save', { id: soN.id, version: soN.version, pattern: 'SHARMA-TRADERS-PURCHASE-ORDERS/{FY}/#####', next: soN.next }, sup);
check('a number longer than 30 characters is refused', !r.ok && /30/.test(JSON.stringify(r.errors)), r);
check('the lab cannot change number formats', !api('numbers.save', { id: soN.id, version: soN.version, pattern: 'X/###', next: 50 }, exec).ok);
nums = ok(api('numbers.save', { id: soN.id, version: soN.version, pattern: 'ORD/{FY2}/{MM}-#####', next: 100 }, sup), 'ns');
const pexec = addUser(dt, 'Priya Purchase', 'priya42@demo.in', ['PURCHASE_EXEC']);
const vend = ok(api('parties.save', party({ name: 'Kochi Paints', phone: '9847004201' }), pexec), 'v').party;
ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, accMgr), 'verify');
const o = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: paint.id, qty: 1, rate: 100 }] }, pexec), 'new no').order;
const mm = ('0' + (new Date().getMonth() + 1)).slice(-2);
check('the next order uses the new format: ORD/26-27/' + mm + '-00100', o.no === 'ORD/26-27/' + mm + '-00100', o.no);

// ---- archiving
let al = ok(api('archive.list', {}, owner), 'al');
check('policies per module: dues off by default, sign-ins on', al.modules.find(m => m.code === 'C5').auto === false && al.modules.find(m => m.code === 'C12').auto === true, al.modules.map(m => [m.code, m.auto, m.days]));
check('accountant manager can look but not change', ok(api('archive.list', {}, accMgr), 'a').canEdit === false && !api('archive.policy', { code: 'C5', auto: true, days: 365 }, accMgr).ok);
r = api('archive.policy', { code: 'C5', auto: true, days: 3 }, owner);
check('archiving after fewer than 7 days refused', !r.ok, r);
al = ok(api('archive.policy', { code: 'C5', auto: true, days: 400 }, owner), 'pol');
check('owner turns on auto-archiving for dues after 400 days', al.modules.find(m => m.code === 'C5').auto && al.modules.find(m => m.code === 'C5').days === 400);
check('no policy for a module this app does not have (sales)', !al.modules.some(m => m.code === 'C3') && !api('archive.policy', { code: 'C3', auto: true, days: 400 }, owner).ok);
// pstores: the full system's archiving of a billed sales order is not here.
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
check('sign-in still works for current sessions', ok(api('me', {}, exec), 'me2').name === 'Asha Lab');

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
