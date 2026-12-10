// Upgrade from the Drop 6.1 code and dictionary (dd-1.8) to Drop 7 (dd-1.9): purchase classes on the existing categories,
// checklists that keep working, new columns on orders, credit-note lines, approvals and users; new tables, ledgers, settings and numbers.
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = require('./gas.js');
const OLD = path.join(__dirname, 'legacy/d61/'), NEW = path.join(__dirname, '../../src/');
let failures = 0;
const check = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 400))); if (!cond) failures++; };
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 300)); return r.data; };
const load = (dir, files) => vm.runInThisContext(files.filter(f => fs.existsSync(dir + f)).map(f => fs.readFileSync(dir + f, 'utf8')).join('\n'));

// ---- 1. the system as it is live: Drop 6.1, with an item checklist, a purchase and an approval waiting
const root = G.folderObj('root'), demo = root.createFolder('DigiTrans').createFolder('demo');
const cfgF = demo.createFolder('config'); demo.createFolder('data'); demo.createFolder('documents'); demo.createFolder('backup');
const cfg = new G.SS('demo_config'); cfg.sheets = [];
G.files[cfg.id] = { name: 'demo_config', mime: 'sheet', parent: cfgF.getId(), ss: cfg };
for (const [name, rows] of Object.entries(JSON.parse(fs.readFileSync(OLD + 'dictionary.json', 'utf8')))) {
  const sh = cfg.insertSheet(name); sh.maxC = Math.max(26, rows[0].length); sh.maxR = Math.max(1000, rows.length + 10); sh.data = rows.map(r => r.slice());
}
const FILES = ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Api.gs', 'Ledger.gs', 'Masters.gs', 'Sales.gs', 'Archive.gs', 'Purchase.gs', 'Sourcing.gs', 'Admin.gs',
  'Receiving.gs', 'StockCount.gs', 'Payables.gs', 'Scoring.gs', 'Registers.gs', 'Tds.gs', 'DebitNotes.gs', 'LandedCost.gs', 'JobWork.gs', 'CreditNotes.gs', 'Receivables.gs', 'Jobs.gs'];
load(OLD + 'src/', FILES);
setupAll();
const signIn = (login, pin, newPin) => { const r = ok(api('auth.signIn', { login, secret: pin }), 'sign in ' + login); if (r.mustChange) ok(api('auth.changeSecret', { secret: newPin, confirm: newPin }, r.token), 'change'); return r.token; };
let dt = signIn('digitrans.admin', '246810', '730519');
ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
const mk = (name, login, roles) => signIn(login, ok(api('users.save', { name, login, roles }, dt), 'user').tempPin, '583920');
const acct = mk('Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']), store = mk('Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const accMgr = mk('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), pex = mk('Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const smgr = mk('Mohan Stores Manager', 'mohan@demo.in', ['STORE_MGR']);
const cat = Store.all('mdm.business_category')[0].id;
const vend = ok(api('parties.save', { name: 'Kochi Metals', party_type: 'company', business_category_id: cat, gstin: '32AAACK1234F1Z3', pan: 'AAACK1234F', isCustomer: false, isVendor: true,
  address: { country_code: 'IN', address_line1: 'MG Road 12', city: 'Kochi', state_code: '32', pin_code: '682016', region: '' },
  points: [{ channel: 'mobile', country_code: 'IN', value: '9847000003', label: 'office', is_primary: true }], contact: null, vendor: { vendor_category: 'goods_supplier' } }, pex), 'vend').party;
ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, accMgr), 'verify');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
let bolt = ok(api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'item').item;
ok(api('items.verifyTax', { id: bolt.id, version: bolt.version }, acct), 'v');
ok(api('checklists.save', { itemId: bolt.id, kind: 'receiving', params: [{ parameter: 'Thread pitch', kind: 'pass_fail', criticality: 'major' }] }, smgr), 'checklist');
const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const o = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: bolt.id, qty: 10, rate: 100 }], submit: true }, pex), 'po').order;
ok(api('grn.create', { poId: o.id, lines: [{ poLineId: o.lines[0].id, qty: 10 }] }, store), 'grn');
check('6.1: an item checklist and a receipt exist', Store.find('mdm.item_checklist', c => c.item_id === bolt.id).length === 1 && Store.find('purchase.goods_receipt', g => g.purchase_order_id === o.id).length === 1);
const countBefore = Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat();

// ---- 2. push Drop 7 and run setupAll once
load(NEW, FILES.concat(['Org.gs', 'Checks.gs', 'Returns.gs', 'Refunds.gs', 'Freight.gs', 'Import.gs', 'Repair.gs', 'Docs.gs', 'StockAlerts.gs', 'Hr.gs', 'Help.gs', 'HelpData.gs', 'Attendance.gs', 'Leave.gs', 'Roles.gs', 'Payroll.gs', 'PayInputs.gs', 'Recruit.gs', 'PortalApi.gs', 'Stores.gs', 'Batches.gs', 'Storage.gs', 'Counts.gs', 'Picking.gs', 'Group.gs', 'Transfer.gs', 'Parts.gs']));
const log = setupAll();
console.log(log.join('\n'));
check('setup reports the dictionary update to dd-' + DT.DD_VERSION, log.includes('Dictionary updated to dd-' + DT.DD_VERSION), log);
['mdm.group_entity', 'wf.check_record', 'wf.check_record_line', 'purchase.freight_payment', 'fin.refund_voucher', 'sales.return_disposition', 'cfg.import_batch'].forEach(t =>
  check('new tab ' + t, log.some(l => l.indexOf('Tab ' + t) === 0), log.filter(l => /Tab/.test(l))));
check('columns added to categories, checklists, orders and users; data kept', ['mdm.item_category', 'mdm.item_checklist', 'purchase.purchase_order', 'mdm.user'].every(t => log.includes('Columns updated: ' + t))
  && Store.find('mdm.item_checklist', c => c.item_id === bolt.id).length === 1 && Store.find('purchase.purchase_order', x => x.id === o.id).length === 1, log.filter(l => /Columns/.test(l)));
const countAfter = new Map(Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat());
const shrunk = countBefore.filter(([k, n]) => k.indexOf('.dd_') < 0 && !/\.(README|checks)$/.test(k) && (countAfter.get(k) || 0) < n);
check('no tab lost rows', shrunk.length === 0, shrunk);
const co = Store.all('mdm.company')[0].id;
const cats = Store.find('mdm.item_category', c => !c.parent_id);
check('existing categories get their class (General goods: production; Services: services); three new ones for the other classes', cats.find(c => c.name === 'General goods').purchase_class === 'production' && cats.find(c => c.name === 'Services').purchase_class === 'services'
  && ['consumables', 'maintenance', 'capital'].every(k => cats.some(c => c.purchase_class === k)) && cats.length === 5, cats.map(c => c.name + ':' + c.purchase_class));
check('new ledgers and settings', ['1500', '2160', '5220', '5310', '5320', '5330'].every(c => Store.find('mdm.ledger', l => String(l.code) === c).length === 1) && Config.setting(co, 'returns.disposition', '') === 'restock'
  && Config.setting(co, 'home.grouping', '') === 'flat' && !!Config.setting(co, 'ledger.gst_rcm_payable', '') && Store.find('mdm.ledger_group', g => g.name === 'Fixed assets').length === 1);
check('number series RV and FP', ['refund_voucher', 'freight_payment'].every(t => Store.find('mdm.number_series', n => n.document_type === t).length === 1));

// ---- 2b. what happened live: setupAll ran, but the web app was still the Drop 6.1 version (old dictionary in its cache)
//          and people signed in: their user rows were written in the old column order, one place to the left
// (the live sheet let the write through its drop-down check; the simulator refuses it, so the old-order write is replayed directly)
const userTab = () => G.files[Object.keys(G.files).find(k => G.files[k].name === 'demo_mdm')].ss.getSheetByName('user');
const oldOrder = login => { const sh = userTab(), h = sh.data[0], i = sh.data.findIndex(x => x[h.indexOf('login')] === login), r = sh.data[i];
  const vals = DD18_COLUMNS_['mdm.user'].map(c => r[h.indexOf(c)]); sh.data[i] = vals.concat(r.slice(vals.length)); };   // the Drop 6.1 code wrote in the dd-1.8 order
oldOrder('biju@demo.in'); oldOrder('mohan@demo.in');
const urow = login => { const sh = G.files[Object.keys(G.files).find(k => G.files[k].name === 'demo_mdm')].ss.getSheetByName('user'); const h = sh.data[0]; const r = sh.data.find(x => x[h.indexOf('login')] === login); return Object.fromEntries(h.map((c, i) => [c, r[i]])); };
check('reproduced: the old version shifted the rows it wrote (status no longer "active")', urow('biju@demo.in').status !== 'active' && urow('chandran@demo.in').status === 'active', [urow('biju@demo.in').status, urow('biju@demo.in').home_layout]);
load(NEW, FILES.concat(['Org.gs', 'Checks.gs', 'Returns.gs', 'Refunds.gs', 'Freight.gs', 'Import.gs', 'Repair.gs', 'Docs.gs', 'StockAlerts.gs', 'Hr.gs', 'Help.gs', 'HelpData.gs', 'Attendance.gs', 'Leave.gs', 'Roles.gs', 'Payroll.gs', 'PayInputs.gs', 'Recruit.gs', 'PortalApi.gs', 'Stores.gs', 'Batches.gs', 'Storage.gs', 'Counts.gs', 'Picking.gs', 'Group.gs', 'Transfer.gs', 'Parts.gs']));
const fixLog = setupAll();
check('setupAll puts the shifted rows back in their columns', fixLog.some(l => /Rows put back in their columns: mdm.user \(2\)/.test(l)) && urow('biju@demo.in').status === 'active' && urow('mohan@demo.in').status === 'active' && urow('biju@demo.in').home_layout === '', fixLog);
check('and they can sign in again', api('auth.signIn', { login: 'biju@demo.in', secret: '583920' }).ok && api('auth.signIn', { login: 'mohan@demo.in', secret: '583920' }).ok);
// the new code writes by each tab's own header, so an old dictionary and a new tab (or the reverse) no longer misplace values
{ const before = urow('chandran@demo.in'); Config._dd = null; Cache_.put('dd' + DT.DD_VERSION, (() => { const d = JSON.parse(JSON.stringify(Config.dd())); d.tables['mdm.user'].cols = d.tables['mdm.user'].cols.filter(c => c.n !== 'home_layout'); return d; })());
  Config._dd = null; api('auth.signIn', { login: 'chandran@demo.in', secret: '583920' });
  const after = urow('chandran@demo.in'); Cache_.drop('dd' + DT.DD_VERSION); Config._dd = null;
  check('writing with a dictionary that lacks a column keeps every other value in its own column', after.status === 'active' && after.login === before.login && after.secret_hash === before.secret_hash && after.is_protected === before.is_protected, after); }
// ---- 3. Drop 7 on the upgraded system
const st = signIn('chandran@demo.in', '583920'), sm = signIn('mohan@demo.in', '583920'), ac = signIn('biju@demo.in', '583920');
const old = dtChecklistFor_(bolt.id, 'receiving', new Date());
check('the checklist from before the upgrade is still the one used at receiving', !!old && old.params[0].parameter === 'Thread pitch');
const all = ok(api('checklists.all', {}, sm), 'all');
check('it shows on the checklists page as one for that item', all.checklists.some(c => c.scope === 'item' && c.appliesTo === 'Steel bolt M8'));
const fo = ok(api('freight.open', {}, st), 'fo'), gr = fo.receipts.find(x => x.po === o.no);
check('a receipt from before the upgrade can carry freight paid on arrival (order terms blank = included)', !!gr && gr.terms === 'included');
const fp = ok(api('freight.pay', { grnId: gr.id, transporter_name: 'Local tempo', transporter_pan: 'ABCPT1234K', lr_no: 'T-1', amount: 300, gst_mode: 'none', tds_mode: 'declaration', mode: 'cash', bank_account_id: fo.banks.find(b => b.kind === 'cash').id }, st), 'fp');
check('freight paid; the goods are still in inspection (not in stock), so it is held until they are decided (Drop 7.3)', fp.paid === 300 && fp.toStock === 0 && fp.toExpense === 0 && fp.held === 300, fp);
check('the hourly job runs approval reminders', (jobHourly(), /^ok/.test((Store.find('cfg.job_state', x => x.job === 'approval_reminders')[0] || {}).last_result || '')));

// ---- Drop 7.2 on the upgraded system: waivers decided by top management, no automatic purchase requests
check('the document waiver approval type is added', Store.find('mdm.transaction_type', x => x.code === 'document_waiver').length === 1);
check('automatic requests after the day-end count are switched off', (Store.find('cfg.settings', x => x.key === 'stock.auto_indent')[0] || {}).value === 'off');
// ---- 4. a second run changes nothing
const again = setupAll();
check('second setupAll changes nothing', again.length === 0, again);
console.log(failures ? failures + ' FAILED' : 'ALL PASSED'); process.exitCode = failures ? 1 : 0;
