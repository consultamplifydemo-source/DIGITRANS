// Drop 9.6: the Stores dashboard, the stock reports (registers 13.01–13.10) and the daily stores report by e-mail.
// A known stock history is written straight into the ledger, balances and batches (days before today):
//   Cumin: in 100 @ ₹50 (−205 d), in 50 @ ₹56 (−160 d), used 30 @ ₹52 (−144 d), dispatched 20 @ ₹52 (−33 d) → 100 kg, ₹5,200; most to keep 80.
//   Clove: in 10 @ ₹300 (−231 d), never used → ₹3,000; reorder level 20.
//   Mace:  in 5 @ ₹200 as batch M1 and 2 @ ₹200 as batch M2 (−144 d), 1 used from M1 (−113 d) → M1 4 (expires in 10 days), M2 2 (expired 5 days ago).
// Figures by hand.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const hrx = addUser(dt, 'Hari HR', 'hari@demo.in', ['HR_EXEC']);
const acc = addUser(dt, 'Arun Accounts', 'arun@demo.in', ['ACC_MGR']);
const A = Store.all('mdm.company')[0], sys = Jobs.sysUser(A.id);
const day = n => dtYmd_(dtAddDays_(dtDay_(), n)), at = n => new Date(day(n) + 'T10:00:00+05:30');
const reg = (id, f) => ok(api('registers.run', Object.assign({ id }, f || {}), store), id);

check('dictionary dd-1.31 and the four new settings (daily report off, to the store manager and the owner, slow 90, non-moving 180)', /^pstores-/.test(DT.DD_VERSION) &&
  Config.setting(A.id, 'stores.daily_report') === 'no' && Config.setting(A.id, 'stores.report_roles') === 'STORE_MGR,OWNER' && Config.setting(A.id, 'stock.slow_days') === '90' && Config.setting(A.id, 'stock.non_moving_days') === '180');

// ================= 0. the items and their history
const g5 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 5)[0].id;
const mkItem = (name, extra) => ok(api('items.save', Object.assign({ name, base_uom: 'KGS', hsn_sac: '0909', kind: 'goods', tax_code_id: g5, rate: 100 }, extra || {}), dt), name).item;
const cumin = mkItem('Cumin', { max_stock: 80 }), clove = mkItem('Clove', { reorder_level: 20 }), mace = mkItem('Mace');
const main = dtMainStore_(sys);
const L = (item, n, type, qin, qout, cost, lot) => ({ company_id: A.id, branch_id: sys.branchId, movement_date: at(n), movement_type: type, item_id: item.id, location_id: main, lot_id: lot || '', qty_in: qin, qty_out: qout, unit_cost: cost, value: (qin - qout) * cost, source_table: '', source_id: '' });
const m1 = { id: Utilities.getUuid(), company_id: A.id, item_id: mace.id, lot_no: 'M1', expiry_date: new Date(day(10) + 'T00:00:00+05:30'), received_on: at(-144), status: 'available' };
const m2 = { id: Utilities.getUuid(), company_id: A.id, item_id: mace.id, lot_no: 'M2', expiry_date: new Date(day(-5) + 'T00:00:00+05:30'), received_on: at(-144), status: 'expired' };
Tx._raw('purchase.stock_lot', [m1, m2]);
Tx._raw('purchase.stock_ledger', [L(cumin, -205, 'receipt', 100, 0, 50), L(cumin, -160, 'receipt', 50, 0, 56), L(cumin, -144, 'issue_production', 0, 30, 52), L(cumin, -33, 'dispatch', 0, 20, 52),
  L(clove, -231, 'receipt', 10, 0, 300), L(mace, -144, 'receipt', 5, 0, 200, m1.id), L(mace, -144, 'receipt', 2, 0, 200, m2.id), L(mace, -113, 'issue_internal', 0, 1, 200, m1.id)]);
const B = (item, qty, value, lot) => ({ company_id: A.id, branch_id: sys.branchId, item_id: item.id, location_id: main, lot_id: lot || '', on_hand: qty, reserved: 0, available: qty, value });
Tx._raw('purchase.stock_balance', [B(cumin, 100, 5200), B(clove, 10, 3000), B(mace, 4, 800, m1.id), B(mace, 2, 400, m2.id)]);
['purchase.stock_lot', 'purchase.stock_ledger', 'purchase.stock_balance'].forEach(t => Store.forget(t));

// ================= 1. the stock reports
const list = ok(api('registers.list', {}, store), 'list');
check('the storekeeper sees the ten stock reports with their filters, items and places', ['13.01', '13.05', '13.10'].every(n => list.registers.some(r => r.no === n)) &&
  list.registers.find(r => r.no === '13.06').filters.join() === 'from,to,item,loc' && list.items.some(i => i.id === cumin.id) && list.places.length >= 1);
check('someone without stock rights does not get them', !api('registers.run', { id: 'valuation' }, hrx).ok);

let r = reg('valuation');
const row = (rr, name) => rr.rows.find(x => x.item === name);
check('13.01 valuation today: Cumin 100 kg ₹5,200 (average ₹52), Clove ₹3,000, Mace 6 kg ₹1,200; total ₹9,400',
  row(r, 'Cumin').qty === 100 && row(r, 'Cumin').value === 5200 && row(r, 'Cumin').rate === 52 && row(r, 'Clove').value === 3000 && row(r, 'Mace').qty === 6 && r.columns.find(c => c.k === 'value').total === 9400, r.rows);
r = reg('valuation', { to: day(-150) });
check('13.01 as on 150 days ago: Cumin 150 kg ₹7,800 (both receipts, nothing used yet)', row(r, 'Cumin').qty === 150 && row(r, 'Cumin').value === 7800, row(r, 'Cumin'));
r = reg('valuation', { item: clove.id });
check('13.01 for one item', r.rows.length === 1 && r.rows[0].item === 'Clove');

r = reg('ageing');
let c = row(r, 'Cumin');
check('13.02 ageing: Cumin\'s 100 kg are the latest receipts: 50 from 160 days ago (₹2,600 at ₹52) and 50 from 205 days ago (₹2,600)', c.b3 === 2600 && c.b4 === 2600 && c.b0 === 0 && c.value === 5200, c);
check('13.02 Clove all over 180 days; Mace all 91–180', row(r, 'Clove').b4 === 3000 && row(r, 'Mace').b3 === 1200);

r = reg('expiry_ageing');
check('13.03 expiry ageing: M2 expired 5 days ago comes first, M1 in 0–30 days', r.rows[0].batch === 'M2' && r.rows[0].band === 'Expired' && r.rows[0].days === -5 && r.rows[1].batch === 'M1' && r.rows[1].band === '0–30 days' && r.rows[1].value === 800, r.rows);

r = reg('slow');
check('13.04 slow and non-moving: Clove non-moving (231 days, never used), Mace slow (last used 113 days ago); Cumin used 33 days ago is not listed',
  row(r, 'Clove').kind === 'non_moving' && row(r, 'Clove').days === 231 && row(r, 'Mace').kind === 'slow' && row(r, 'Mace').days === 113 && !row(r, 'Cumin'), r.rows);

r = reg('abc_xyz');
check('13.05 ABC: Cumin A (₹2,600 of ₹2,800 used, 92.9 %), Mace B, Clove C (not used)', row(r, 'Cumin').abc === 'A' && row(r, 'Cumin').usage === 2600 && row(r, 'Cumin').share === 92.9 && row(r, 'Mace').abc === 'B' && row(r, 'Clove').abc === 'C', r.rows);
check('13.05 XYZ: Cumin used in two months only is irregular (Z, variation above 1); Clove never used is Z', row(r, 'Cumin').xyz === 'Z' && row(r, 'Cumin').cv > 1 && row(r, 'Clove').xyz === 'Z' && row(r, 'Cumin').cls === 'AZ');

r = reg('movements');
check('13.06 without an item asks for one', r.rows.length === 0 && /Pick an item/.test(r.note));
r = reg('movements', { item: cumin.id, from: day(-180), to: day(0) });
check('13.06 Cumin from 180 days ago: opening 100, then +50 (150), −30 (120), −20 (100)', /opening 100 KGS/.test(r.note) && r.rows.map(x => x.balance).join() === '150,120,100' && r.rows[1].type === 'issue_production' && r.rows[2].qout === 20, [r.note, r.rows]);

r = reg('batches');
check('13.07 batch-wise: M1 4 kg and M2 2 kg with their status', r.rows.length === 2 && r.rows.find(x => x.batch === 'M1').qty === 4 && r.rows.find(x => x.batch === 'M2').status === 'expired');
r = reg('places');
check('13.08 place-wise: the main store holds four lines worth ₹9,400', r.rows.length === 4 && r.columns.find(x => x.k === 'value').total === 9400 && r.rows.every(x => x.place));
r = reg('near_expiry');
check('13.09 near expiry within 30 days: M2 (expired) and M1 (10 days)', r.rows.map(x => x.batch + ':' + x.days).join() === 'M2:-5,M1:10', r.rows);
r = reg('near_expiry', { days: 5 });
check('13.09 within 5 days: only M2', r.rows.length === 1 && r.rows[0].batch === 'M2');
r = reg('over_stock');
check('13.10 over-stock: Cumin 100 kg against 80, 20 above, ₹1,040', r.rows.length === 1 && r.rows[0].item === 'Cumin' && r.rows[0].excess === 20 && r.rows[0].value === 1040, r.rows);

// ================= 2. the dashboard
const d = ok(api('stores.dashboard', {}, smgr), 'dash');
check('dashboard: stock ₹9,400, 3 items in stock, Clove at reorder, Cumin over the most to keep', d.kpi.stockValue === 9400 && d.kpi.items === 3 && d.kpi.reorder === 1 && d.kpi.over === 1, d.kpi);
check('dashboard: 1 batch expiring within 30 days (₹800), 1 expired still held (₹400)', d.kpi.expiring === 1 && d.kpi.expiringValue === 800 && d.kpi.expired === 1 && d.kpi.expiredValue === 400, d.kpi);
check('dashboard: 30 days of movements, value by category, top item Cumin, M1 in the second week of expiries', d.trend.length === 30 && d.byCategory[0].value === 9400 && d.top[0].name === 'Cumin' && d.expiryWeeks[1].value === 800, [d.byCategory, d.top[0], d.expiryWeeks.slice(0, 2)]);
check('dashboard: Clove is listed as short', d.alerts.some(a => a.name === 'Clove' && a.level === 'reorder'));
check('the Stores dashboard is there for the store manager, not for HR (Drop 25.1: the Stores department opens on it)', ok(api('me', {}, smgr), 'me').dashDepts.includes('stores') && !ok(api('me', {}, hrx), 'me').dashDepts.includes('stores'));
check('HR cannot open the dashboard', !api('stores.dashboard', {}, hrx).ok);
const salesx = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
check('a sales executive sees stock but not its costs: no dashboard, no stock reports', !ok(api('me', {}, salesx), 'me').dashDepts.includes('stores') && !api('stores.dashboard', {}, salesx).ok && !api('registers.run', { id: 'valuation' }, salesx).ok);

// ================= 3. the daily e-mail
global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };
check('switched off: nothing is sent', dtStoresMail_(sys) === 'off' && MailApp.sent.length === 0);
const sset = Store.find('cfg.settings', x => x.key === 'stores.daily_report' && x.company_id === A.id)[0];
ok(api('settings.save', { key: 'stores.daily_report', value: 'yes', version: sset.version }, owner), 'switch on');
check('switched on: the store manager and the owner get it (the storekeeper does not)', dtStoresMail_(sys) === 'sent 2 of 2' && MailApp.sent.map(m => m.to).sort().join() === 'omana@demo.in,suresh@demo.in', MailApp.sent.map(m => m.to));
const m = MailApp.sent[0];
check('the e-mail: subject with the date, stock value, Clove short, M1 expiring', /Stores report · \d{4}-\d{2}-\d{2}/.test(m.subject) && m.htmlBody.includes('₹9,400') && m.htmlBody.includes('Clove') && m.htmlBody.includes('M1'), m.subject);
check('a nightly run started again the same day does not send it twice (parity with main 606c136)', dtStoresMail_(sys) === 'sent today already' && MailApp.sent.length === 2);
MailApp.sent = []; MailApp.quota = 21; dtProps_().setProperty('SENT_stores_report_' + A.id, '');   // another day
check('it keeps 20 of the day\'s e-mails in hand: only one goes when 21 are left', dtStoresMail_(sys) === 'sent 1 of 2' && MailApp.sent.length === 1);
check('the preview on the dashboard is the same report', /Stores report/.test(ok(api('stores.report', {}, smgr), 'preview').subject));
check('the nightly job runs it as stores_report', /run\('stores_report'/.test(require('fs').readFileSync(require('path').join(__dirname, '../../src/Setup.gs'), 'utf8')));
done();
