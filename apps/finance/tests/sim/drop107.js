// Drop 10.7: fixed assets. Figures worked by hand:
// Lathe: bill 100,000 + installing 20,000 − credit 5,000 = 115,000, 5% kept = 5,750, put to use 1 Jul 2026, 180 months = 5,479 days to 30 Jun 2041.
//   To 30 Sep (92 days): 109,250 × 92 ÷ 5,479 = 1,834.46.
// Old computers: 60,000, depreciation before 20,000, put 1 Apr 2025, 36 months; from 1 Apr 2026 731 days are left: 37,000 × 183 ÷ 731 = 9,262.65.
// Furniture 100,000, written-down value 10 years, 5,000 kept: 25.89%; 25,890 × 183 ÷ 365 = 12,980.47; whole year 25,890.
// Run to 30 Sep: 24,077.58. Lathe + 10,000 on 10 Oct: depreciation to 9 Oct 2,013.92, then 116,736.08 × 22 ÷ 5,378 = 477.54 to 31 Oct → 657.00 in the run.
// Computers sold 31 Oct for 30,000: 37,000 × 214 ÷ 731 = 10,831.74, charge 1,569.09, value 29,168.26, profit 831.74.
// Furniture to 31 Oct 25,890 × 214 ÷ 365 = 15,179.34 → 2,198.87. Run to 31 Oct 2,855.87.
// Income tax: plant 115,000 × 15% + 10,000 × 7.5% = 18,000; furniture 10,000; computers 40,000 − 30,000 with none left: loss 10,000.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']), acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']);
const exec = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']), owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], co = Store.all('mdm.company')[0].id, r2 = n => Math.round(n * 100) / 100;
const balL = id => r2(Store.find('fin.journal_line', l => l.ledger_id === id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)), bal = k => balL(Config.setting(co, k, ''));
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
let r;
check('dictionary dd-1.45 and seed step 45', DT.DD_VERSION === 'finance-1.2' && ['mdm.asset', 'mdm.asset_class', 'mdm.it_block', 'fin.asset_txn', 'fin.asset_source', 'fin.depreciation_run', 'fin.depreciation_line', 'fin.it_block_year', 'fin.asset_check', 'fin.asset_check_line'].every(t => !!Config.table(t)) && Store.all('mdm.asset_class').length === 9 && Store.all('mdm.it_block').length === 5 && ['ledger.capital_goods', 'ledger.cwip', 'ledger.depreciation', 'ledger.asset_gain', 'ledger.asset_loss'].every(k => Config.setting(co, k, '')) && Store.find('mdm.number_series', n => n.document_type === 'fixed_asset').length === 1);
check('capital goods bought show under capital work in progress', led('1500').sch3_line === 'cwip');
ok(api('modules.apply', { changes: [{ code: 'X2', on: false }], reason: 'test' }, dt), 'X2 off');   // Finance app: every module starts on; switched off here to see it off
check('module X2 off: no tile, refused', !tiles(acct).includes('fixed_assets') && !api('fa.get', {}, acct).ok);
ok(api('modules.apply', { changes: [{ code: 'X2', on: true }] }, dt), 'X2 on');
check('on: Accounts and the owner see Fixed assets, sales does not', tiles(acct).includes('fixed_assets') && tiles(owner).includes('fixed_assets') && !tiles(exec).includes('fixed_assets'), [tiles(owner), tiles(exec)]);

// ================= to capitalise
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
const jv = (l, amt, date, rev) => { const x = ok(api('vouchers.save', { kind: 'journal', voucher_date: date, narration: 'Lathe', lines: [{ ledger_id: l.id, debit: rev ? 0 : amt, credit: rev ? amt : 0 }, { ledger_id: bank.ledger_id, debit: rev ? amt : 0, credit: rev ? 0 : amt }] }, acct), 'jv'); ok(api('vouchers.post', { id: x.id, version: x.version }, owner), 'post jv'); };
const cap = led('1500'), cwip = Store.get('mdm.ledger', Config.setting(co, 'ledger.cwip', ''));
jv(cap, 100000, '2026-06-01'); jv(cwip, 20000, '2026-06-10'); jv(cap, 5000, '2026-06-12', true); jv(cap, 100000, '2026-04-01');
let d = ok(api('fa.get', {}, acct), 'get');
check('four entries wait, the credit as a minus', d.waiting.length === 4 && d.waiting.map(w => w.left).sort((a, b) => a - b).join() === '-5000,20000,100000,100000');
const W = (date, amt) => d.waiting.find(w => w.date === date && w.left === amt).id, cls = n => d.classes.find(c => c.name === n);
const lathe = { kind: 'capitalise', name: 'Lathe', classId: cls('Plant and machinery').id, put: '2026-07-01', sources: [{ id: W('2026-06-01', 100000) }, { id: W('2026-06-10', 20000) }, { id: W('2026-06-12', -5000) }], serial: 'LX-1', place: 'Workshop' };
check('sales cannot', !api('fa.save', lathe, exec).ok);
r = api('fa.save', Object.assign({}, lathe, { sources: [] }), acct); check('something must be ticked', !r.ok && /Tick/.test(err(r)), err(r));
r = api('fa.save', Object.assign({}, lathe, { sources: [{ id: W('2026-06-12', -5000) }] }), acct); check('a credit alone makes no asset', !r.ok && /more than zero/.test(err(r)), err(r));
r = api('fa.save', Object.assign({}, lathe, { sources: [{ id: W('2026-06-10', 20000), amount: 25000 }] }), acct); check('no more than is there', !r.ok && /up to/.test(err(r)), err(r));
d = ok(api('fa.save', lathe, acct), 'save'); const L = d.savedId;
check('a draft of 115,000; its entries are taken', d.drafts.length === 1 && d.drafts[0].amount === 115000 && d.waiting.length === 1 && d.assets[0].status === 'draft' && /^FA\//.test(d.assets[0].no), d.assets[0]);
r = api('fa.post', { ids: [d.drafts[0].id] }, acct); check('the accountant may not post', !r.ok);
d = ok(api('fa.save', { kind: 'capitalise', name: 'Wrong', classId: cls('Furniture and fittings').id, put: '2026-04-01', sources: [{ id: d.waiting[0].id }] }, acc), 'own');
const own = d.drafts.find(t => /Wrong/.test(t.asset));
r = api('fa.post', { ids: [own.id] }, acc); check('nor the Accounts Manager what they raised', !r.ok && /someone else/.test(err(r)), err(r));
r = api('fa.drop', { id: own.id }, acc); check('cancelling needs a reason', !r.ok);
d = ok(api('fa.drop', { id: own.id, reason: 'wrong class' }, acc), 'drop');
check('cancelled: its entry waits again', d.waiting.length === 1 && d.waiting[0].left === 100000 && !d.assets.some(a => a.name === 'Wrong'));
d = ok(api('fa.post', { ids: [d.drafts[0].id] }, acc), 'post');
const pm = cls('Plant and machinery');
check('posted: Dr plant 115,000; capital goods and work in progress taken', balL(pm.assetLedgerId) === 115000 && balL(cap.id) === 100000 && balL(cwip.id) === 0 && d.assets.find(a => a.id === L).status === 'in_use');
check('the line carries the asset', Store.find('fin.journal_line', l => l.asset_id === L && Number(l.debit) === 115000).length === 1);
d = ok(api('fa.save', { kind: 'capitalise', name: 'Office furniture', classId: cls('Furniture and fittings').id, put: '2026-04-01', method: 'wdv', sources: [{ id: d.waiting[0].id }] }, acct), 'furn'); const F = d.savedId;
// ================= already had
const oldC = { kind: 'opening', name: 'Computers', classId: cls('Computers').id, put: '2025-04-01', cost: 60000, openingDep: 20000 };
r = api('fa.save', Object.assign({}, oldC, { put: '2026-05-01' }), acct); check('an old asset was used before the cut-over date', !r.ok && /before/.test(err(r)), err(r));
r = api('fa.save', Object.assign({}, oldC, { openingDep: 59000 }), acct); check('no less than its end value is left', !r.ok && /Less than/.test(err(r)), err(r));
d = ok(api('fa.save', oldC, acct), 'open'); const C = d.savedId;
const n0 = Store.find('fin.journal_entry', () => true).length;
d = ok(api('fa.post', { ids: d.drafts.map(t => t.id) }, acc), 'post all');
check('both posted; the old one makes no journal', d.drafts.length === 0 && d.posted === 2 && Store.find('fin.journal_entry', () => true).length === n0 + 1);
const imp = ok(api('imports.check', { kind: 'fixed_assets', rows: [{ name: 'Old drill', class: 'Plant and machinery', put: '01-07-2022', cost: '45000', dep: '11500' }, { name: 'Bad', class: 'Nothing', put: '01-07-2022', cost: '1' }], firstRow: 3 }, sup), 'imp');
check('assets from Excel: one row passes, one does not', imp.ok === 1 && imp.failed === 1, imp);

// ================= depreciation
check('life in days: leap years counted', dtFaDays_(dtDay_('2026-07-01'), dtFaLifeEnd_(Store.get('mdm.asset', L))) === 5479);
let pv = ok(api('fa.depPreview', { to: '2026-09-30' }, acct), 'pv'), of = (x, id) => (x.rows.find(y => y.assetId === id) || {}).amount;
check('to 30 September: lathe 1,834.46, computers 9,262.65, furniture 12,980.47', of(pv, L) === 1834.46 && of(pv, C) === 9262.65 && of(pv, F) === 12980.47 && pv.total === 24077.58, pv);
check('nothing beyond this month', !api('fa.depPreview', { to: '2027-12-31' }, acct).ok);
check('written-down value 25.89%, 25,890 in the whole year', ok(api('fa.one', { id: F }, acct), 'one').rate === 25.89 && r2(dtFaCum_(Store.get('mdm.asset', F), dtDay_('2027-03-31'))) === 25890);
check('at the end of its life an asset is down to its end value', r2(dtFaCum_(Store.get('mdm.asset', F), dtDay_('2036-03-31'))) === 95000 && r2(dtFaCum_(Store.get('mdm.asset', L), dtDay_('2041-06-30'))) === 109250 && r2(dtFaCum_(Store.get('mdm.asset', L), dtDay_('2050-01-01'))) === 109250);
d = ok(api('fa.depSave', { to: '2026-09-30' }, acct), 'run'); let run = d.runs[0];
check('one run at a time', !api('fa.depSave', { to: '2026-10-31' }, acct).ok);
check('the accountant may not post it', !api('fa.depPost', { id: run.id }, acct).ok);
d = ok(api('fa.depPost', { id: run.id, version: run.version }, acc), 'post run');
check('posted: Dr depreciation 24,077.58', bal('ledger.depreciation') === 24077.58 && balL(pm.accLedgerId) === -1834.46 && d.assets.find(a => a.id === C).net === 30737.35, d.assets.find(a => a.id === C));
r = api('fa.depPreview', { to: '2026-09-30' }, acct); check('not twice', !r.ok && /posted up to/.test(err(r)));
d = ok(api('fa.depCancel', { id: run.id, version: d.runs[0].version, reason: 'wrong month' }, acc), 'cancel run');
check('cancelled by a reversing journal', bal('ledger.depreciation') === 0 && d.assets.find(a => a.id === C).acc === 20000);
d = ok(api('fa.depSave', { to: '2026-09-30' }, acct), 'run again'); ok(api('fa.depPost', { id: d.runs[0].id, version: d.runs[0].version }, acc), 'post again');
check('and worked out again the same', bal('ledger.depreciation') === 24077.58);

// ================= added to
jv(cwip, 10000, '2026-10-10'); d = ok(api('fa.get', {}, acct), 'g');
d = ok(api('fa.add', { id: L, sources: [{ id: d.waiting[0].id }], date: '2026-10-10', reason: 'New chuck' }, acct), 'add');
check('one thing at a time on an asset', !api('fa.dispose', { id: L, kind: 'lost', date: '2026-10-31', reason: 'x' }, acct).ok);
ok(api('fa.post', { ids: [d.drafts[0].id] }, acc), 'post add');
const la = Store.get('mdm.asset', L);
check('cost 125,000; its base moves to 10 October', Number(la.cost) === 125000 && Number(la.residual_value) === 6250 && Number(la.base_acc) === 2013.92 && Number(la.base_value) === 122986.08, la);

// ================= sold on our bill
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id, it = ok(api('items.save', { name: 'Used computers', kind: 'service', hsn_sac: '998599', rate: 30000, base_uom: 'NOS', tax_code_id: g18 }, dt), 'i').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const kst = ok(api('parties.save', party({ name: 'Kochi Traders', gstin: '32ABCDE7777F1Z7', phone: '9847012397' }), exec), 'c').party; ok(editParty(acc, kst.id, b => Object.assign(b.customer, { credit_limit: 900000, credit_status: 'open' })), 'credit');
ok(api('invoices.direct', { customerId: Store.find('mdm.customer', x => x.party_id === kst.id)[0].id, lines: [{ itemId: it.id, qty: 1, uom: 'NOS', rate: 30000, discount: 0 }] }, acct), 'inv');   // Finance app: a bill without an order, the same line
d = ok(api('fa.get', {}, acct), 'bills');
check('the bill is offered: 30,000 before GST', d.bills.length === 1 && d.bills[0].left === 30000, d.bills);
r = api('fa.dispose', { id: C, kind: 'sold', date: '2026-10-31', reason: 'Replaced' }, acct); check('a sale needs our bill', !r.ok && /needs our bill/.test(err(r)), err(r));
const dis = { id: C, kind: 'sold', date: '2026-10-31', billLineId: d.bills[0].id, reason: 'Replaced' };
pv = ok(api('fa.dispose', Object.assign({ preview: true }, dis), acct), 'prev');
check('worked out first: charge 1,569.09, value 29,168.26, profit 831.74', pv.charge === 1569.09 && pv.net === 29168.26 && pv.gain === 831.74, pv);
const sales0 = bal('ledger.sales');
d = ok(api('fa.dispose', dis, acct), 'dispose'); d = ok(api('fa.post', { ids: [d.drafts[0].id] }, acc), 'post dis');
const cc = cls('Computers');
check('sold: sales give back 30,000, profit 831.74, its depreciation off', r2(bal('ledger.sales') - sales0) === 30000 && bal('ledger.asset_gain') === -831.74 && bal('ledger.depreciation') === 25646.67 && d.assets.find(a => a.id === C).status === 'disposed', [bal('ledger.sales') - sales0, bal('ledger.asset_gain'), bal('ledger.depreciation')]);
check('the bill is used up', ok(api('fa.get', {}, acct), 'b').bills.length === 0);
run = ok(api('fa.depSave', { to: '2026-10-31' }, acct), 'run2').runs[0];
check('run to 31 October 2,855.87: lathe 657.00, furniture 2,198.87', run.total === 2855.87, run);
ok(api('fa.depPost', { id: run.id, version: run.version }, acc), 'post2');

// ================= life changed, moved, scrapped
r = api('fa.estimate', { id: F, method: 'slm', life: 60, residual: 5000, date: '2026-10-15', reason: 'Worn' }, acct); check('a change starts after the last run', !r.ok && /posted up to/.test(err(r)), err(r));
d = ok(api('fa.estimate', { id: F, method: 'slm', life: 60, residual: 5000, date: '2026-11-01', reason: 'Worn' }, acct), 'est'); ok(api('fa.post', { ids: [d.drafts[0].id] }, acc), 'post est');
const fa = Store.get('mdm.asset', F);
// 84,820.66 − 5,000 over 1 Nov 2026 to 31 Mar 2031 = 1,612 days; 30 days of November = 1,485.49
check('from 1 November the value left over the life left: 1,485.49 for November', Number(fa.base_value) === 84820.66 && fa.method === 'slm' && r2(dtFaDue_(fa, dtDay_('2026-11-30')) - 15179.34) === r2(79820.66 * 30 / dtFaDays_(dtDay_('2026-11-01'), dtDay_('2031-04-01'))), [fa.base_value, dtFaDue_(fa, dtDay_('2026-11-30')), dtFaDays_(dtDay_('2026-11-01'), dtDay_('2031-04-01'))]);
let one = ok(api('fa.move', { id: L, version: Store.get('mdm.asset', L).version, place: 'Hall 2', department: 'D5' }, acct), 'move');
check('moved at once and kept in its history', one.place === 'Hall 2' && one.txns.some(t => t.kind === 'transfer' && t.detail.from.place === 'Workshop'));
r = api('fa.move', { id: L, place: 'Hall 2', department: 'D5' }, acct); check('nothing to change', !r.ok);

// ================= schedule, income tax, statements
let s = ok(api('fa.schedule', { year: '2026-27' }, acct), 'sch'), row = n => s.rows.find(x => x.name === n);
check('schedule: plant 0 + 125,000; computers 60,000 out; depreciation for the year 28,502.54', row('Plant and machinery').add === 125000 && row('Computers').open === 60000 && row('Computers').out === 60000 && row('Computers').close === 0 && row('Computers').accClose === 0 && s.total.year === 28502.54, s.total);
check('register and ledgers: only the old computers differ (not in Opening balances yet)', s.compare.filter(x => x.diff).map(x => x.diff).sort((a, b) => a - b).join() === '-60000,20000', s.compare);
ok(api('opening.save', { cutover: '2026-04-01', lines: [{ ledger_id: cc.assetLedgerId, debit: 60000 }, { ledger_id: cc.accLedgerId, credit: 20000 }] }, acc), 'opening');
s = ok(api('fa.schedule', { year: '2026-27' }, acct), 'sch2'); check('after Opening balances they agree', s.compare.every(x => x.diff === 0), s.compare.filter(x => x.diff));
const blk = n => d.blocks.find(b => b.name.indexOf(n) === 0).id;
let t = ok(api('fa.taxOpening', { blockId: blk('Computers'), year: '2026-27', opening: 40000 }, acct), 'top'), tr = n => t.rows.find(x => x.name.indexOf(n) === 0);
check('income tax: plant 17,250 + 750 (under 180 days half)', tr('Plant').full === 115000 && tr('Plant').half === 10000 && tr('Plant').dep === 18000 && tr('Plant').closing === 107000, tr('Plant'));
check('furniture 10,000; computers a short-term loss of 10,000', tr('Furniture').dep === 10000 && tr('Computers').stcl === 10000 && tr('Computers').dep === 0 && tr('Computers').closing === 0, tr('Computers'));
check('next year opens with what is left', ok(api('fa.tax', { year: '2027-28' }, acct), 't2').rows.find(x => x.name.indexOf('Plant') === 0).opening === 107000);
check('beside the books', t.books === 28502.54);
const fs = ok(api('fs.get', { from: '2026-04-01', to: '2026-10-31' }, acc), 'fs');
check('statements balance; depreciation 28,502.54; the profit is taken to investing', fs.bs.diff === 0 && fs.cf.dep === 28502.54 && fs.cf.sold === -831.74 && fs.cf.unexplained === 0, [fs.bs.diff, fs.cf.dep, fs.cf.sold, fs.cf.unexplained]);
check('the balance sheet has plant net of depreciation', (() => { const x = JSON.stringify(fs.bs); return x.includes('"ppe"'); })());

// ================= checks, tags, the person leaving
let ck = ok(api('fa.checkStart', { title: 'Year end' }, acct), 'cs');
check('a check lists what is in use', ck.lines.length === 2 && ck.counts.waiting === 2);
// Finance app: asset tags and scanning (labels.data, scan.resolve) are the stores' pick-list and label screens (Picking.gs, left out);
// assets are marked on the check by hand
check('tags and scanning are not in this app', !api('labels.data', { kind: 'asset', ids: [L] }, acct).ok && !api('scan.resolve', { code: 'DT:A:' + L }, acct).ok);
ck = ok(api('fa.checkMark', { checkId: ck.id, assetId: L, result: 'found', condition: 'needs_repair', place: 'Yard' }, acct), 'cm');
d = ok(api('fa.checkClose', { id: ck.id, version: ck.version }, acct), 'cc');
check('closed: the lathe found in the yard, the furniture not found, the poster told', d.assets.find(a => a.id === L).place === 'Yard' && d.assets.find(a => a.id === L).verified === d.today && d.checks[0].counts.missing === 1 && ok(api('notices.list', {}, acc), 'n').some && JSON.stringify(api('notices.list', {}, acc)).includes('not found'));
d = ok(api('fa.dispose', { id: F, kind: 'lost', date: d.today, amount: 10000, bankId: bank.id, reason: 'Stolen, insurance paid' }, acct), 'lost'); d = ok(api('fa.post', { ids: [d.drafts[0].id] }, acc), 'plost');
const lost = Store.find('fin.asset_txn', x => x.asset_id === F && x.kind === 'disposal')[0];
check('lost with insurance: money in the bank, the rest a loss', Number(lost.gain_loss) < 0 && bal('ledger.asset_loss') === -Number(lost.gain_loss) && Number(lost.sale_value) === 10000);
run = ok(api('fa.get', {}, acc), 'x').runs[0];
r = api('fa.depCancel', { id: run.id, reason: 'x' }, acc); check('a run with an asset disposed of since is kept', !r.ok && /disposed/.test(err(r)), err(r));
s = ok(api('fa.schedule', { year: '2026-27' }, acct), 'sch3'); check('register and ledgers still agree', s.compare.every(x => x.diff === 0), s.compare);
r = api('fa.classSave', { id: pm.id, version: pm.version, name: pm.name, method: 'slm', life: 120, residualPct: 5, assetLedgerId: cc.assetLedgerId, accLedgerId: pm.accLedgerId }, acc); check('a class with assets keeps its ledgers', !r.ok && /already on/.test(err(r)), err(r));
d = ok(api('fa.classSave', { name: 'Dies and moulds', method: 'slm', life: 96, residualPct: 5, assetLedgerId: pm.assetLedgerId, accLedgerId: pm.accLedgerId, blockId: blk('Plant') }, acc), 'cls');
check('a class may be added', d.classes.some(c => c.name === 'Dies and moulds'));
check('edit log chain', Audit.verify ? (Audit.verify().ok !== false) : true);
// Drop 19.5: the run itself (the import log refused the kind fixed_assets until dd-1.83)
const impRun = api('imports.run', { kind: 'fixed_assets', rows: [{ name: 'Old drill', class: 'Plant and machinery', put: '01-07-2022', cost: '45000', dep: '11500' }], firstRow: 3, fileName: 'assets.xlsx' }, sup);
check('assets from Excel: the run saves the row and logs the import', impRun.ok && impRun.data.ok === 1 && Store.find('mdm.asset', a => a.name === 'Old drill').length === 1, impRun);
done();
