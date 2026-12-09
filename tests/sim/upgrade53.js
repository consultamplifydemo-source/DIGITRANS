// Upgrade from the Drop 5.2 code and dictionary (dd-1.6) to Drops 5.3 and 6: TDS columns and codes, debit notes, freight and charges, job work,
// credit notes, advances and returned cheques; new ledgers, settings and number series — with bills already posted on the live system, which then count towards the TDS limits.
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = require('./gas.js');
const { approvePending, approvedPo } = require('./poapprove.js');   // Drop 24
const OLD = path.join(__dirname, 'legacy/d52/'), NEW = path.join(__dirname, '../../src/');
let failures = 0;
const check = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 400))); if (!cond) failures++; };
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 300)); return r.data; };
const load = (dir, files) => vm.runInThisContext(files.filter(f => fs.existsSync(dir + f)).map(f => fs.readFileSync(dir + f, 'utf8')).join('\n'));

// ---- 1. the system as it is live: Drop 5.2 code and dictionary, with bills posted
const root = G.folderObj('root'), demo = root.createFolder('DigiTrans').createFolder('demo');
const cfgF = demo.createFolder('config'); demo.createFolder('data'); demo.createFolder('documents'); demo.createFolder('backup');
const cfg = new G.SS('demo_config'); cfg.sheets = [];
G.files[cfg.id] = { name: 'demo_config', mime: 'sheet', parent: cfgF.getId(), ss: cfg };
for (const [name, rows] of Object.entries(JSON.parse(fs.readFileSync(OLD + 'dictionary.json', 'utf8')))) {
  const sh = cfg.insertSheet(name); sh.maxC = Math.max(26, rows[0].length); sh.maxR = Math.max(1000, rows.length + 10); sh.data = rows.map(r => r.slice());
}
const FILES = ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Api.gs', 'Ledger.gs', 'Masters.gs', 'Sales.gs', 'Archive.gs', 'Purchase.gs', 'Sourcing.gs', 'Admin.gs',
  'Receiving.gs', 'Batches.gs', 'Storage.gs', 'Counts.gs', 'Picking.gs', 'Group.gs', 'Transfer.gs', 'StockCount.gs', 'Payables.gs', 'Scoring.gs', 'Registers.gs'];
load(OLD + 'src/', FILES);
setupAll();
const signIn = (login, pin, newPin) => { const r = ok(api('auth.signIn', { login, secret: pin }), 'sign in ' + login); if (r.mustChange) ok(api('auth.changeSecret', { secret: newPin, confirm: newPin }, r.token), 'change'); return r.token; };
let dt = signIn('digitrans.admin', '246810', '730519');
const mk = (name, login, roles) => signIn(login, ok(api('users.save', { name, login, roles }, dt), 'user').tempPin, '583920');
const acct = mk('Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']), store = mk('Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const accMgr = mk('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), pex = mk('Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
mk('Mohan Stores Manager', 'mohan@demo.in', ['STORE_MGR']);
const cat = Store.all('mdm.business_category')[0].id;
const party = (name, phone, gstin, pan) => ({ name, party_type: 'company', business_category_id: cat, gstin, pan: pan || '', isCustomer: false, isVendor: true,
  address: { country_code: 'IN', address_line1: 'MG Road 12', city: 'Kochi', state_code: '32', pin_code: '682016', region: '' },
  points: [{ channel: 'mobile', country_code: 'IN', value: phone, label: 'office', is_primary: true }], contact: null, vendor: { vendor_category: 'goods_supplier' } });
const vend = ok(api('parties.save', party('Kochi Metals', '9847000003', '32AAACK1234F1Z3', 'AAACK1234F'), pex), 'vend').party;
ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, accMgr), 'verify');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
let bolt = ok(api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'item').item;
ok(api('items.verifyTax', { id: bolt.id, version: bolt.version }, acct), 'v');
const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const buy = (qty, rate, no) => {
  const o = approvedPo(ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: bolt.id, qty, rate }], submit: true }, pex), 'po').order, pex);
  ok(api('grn.create', { poId: o.id, lines: [{ poLineId: o.lines[0].id, qty }] }, store), 'grn');
  ok(api('pbills.create', { poId: o.id, vendor_bill_no: no, vendor_bill_date: today, lines: [{ poLineId: o.lines[0].id, qty }] }, acct), 'bill');
  return o;
};
const po0 = buy(350, 100, 'KM-1');   // ₹35,000 before TDS existed
check('5.2: the bill is posted', Store.find('purchase.supplier_bill', b => b.vendor_bill_no === 'KM-1')[0].status === 'posted');
const countBefore = Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat();

// ---- 2. push Drop 5.3 and run setupAll once
load(NEW, FILES.concat(['Parts.gs', 'Tds.gs', 'DebitNotes.gs', 'LandedCost.gs', 'JobWork.gs', 'CreditNotes.gs', 'Receivables.gs', 'Jobs.gs', 'Org.gs', 'Checks.gs', 'Returns.gs', 'Refunds.gs', 'Freight.gs', 'Import.gs']));
const log = setupAll();
console.log(log.join('\n'));
check('setup reports the dictionary update to dd-' + DT.DD_VERSION, log.includes('Dictionary updated to dd-' + DT.DD_VERSION), log);
['purchase.debit_note', 'purchase.debit_note_line', 'purchase.landed_cost', 'purchase.landed_cost_allocation', 'purchase.job_work_challan', 'purchase.job_work_line', 'sales.credit_note', 'sales.credit_note_line'].forEach(t =>
  check('new tab ' + t, log.some(l => l.indexOf('Tab ' + t) === 0), log.filter(l => /Tab/.test(l))));
check('columns added to vendor, tax code and supplier bill; data kept (receipts gain theirs when their tab is first made)', ['mdm.vendor', 'mdm.tax_code', 'purchase.supplier_bill'].every(t => log.includes('Columns updated: ' + t)) && Store.find('purchase.supplier_bill', b => b.vendor_bill_no === 'KM-1')[0].status === 'posted', log.filter(l => /Columns/.test(l)));
const countAfter = new Map(Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat());
const shrunk = countBefore.filter(([k, n]) => k.indexOf('.dd_') < 0 && !/\.(README|checks)$/.test(k) && (countAfter.get(k) || 0) < n);
check('no tab lost rows', shrunk.length === 0, shrunk);
const co = Store.all('mdm.company')[0].id;
check('TDS off; TDS payable and purchase-returns ledgers set', Config.setting(co, 'tds.enabled', '') === 'no' && !!Config.setting(co, 'ledger.tds_payable', '') && !!Config.setting(co, 'ledger.purchase_returns', ''));
check('9 TDS codes with their limits', Store.find('mdm.tax_code', t => t.kind === 'tds').length === 9 && Store.find('mdm.tax_code', t => t.old_section === '194Q')[0].threshold_mode === 'annual_excess');
check('Drop 6 ledgers and settings', ['ledger.sales_returns', 'ledger.gst_on_advance', 'ledger.bank_charges', 'ledger.charges_recovered'].every(k => !!Config.setting(co, k, '')) && Config.setting(co, 'receipts.auto_adjust', '') === 'yes'
  && Store.find('mdm.ledger_group', g => g.name === 'Indirect income').length === 1);
check('number series DN, LC, JW, CN', ['debit_note', 'landed_cost', 'job_work_challan', 'credit_note'].every(t => Store.find('mdm.number_series', n => n.document_type === t).length === 1));

// ---- 3. Drop 5.3 on the upgraded system
const ac = signIn('biju@demo.in', '583920'), pe = signIn('priya@demo.in', '583920'), st = signIn('chandran@demo.in', '583920'), am = signIn('meera@demo.in', '583920');
const sup = mk('Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === 'tds.enabled');
ok(api('settings.save', { key: 'tds.enabled', version: s.version, value: 'yes' }, sup), 'tds on');
const c194 = Store.find('mdm.tax_code', t => t.name.indexOf('6(i) contractor (others)') >= 0)[0];
const pg = ok(api('parties.get', { id: vend.id, noLookups: true }, ac), 'pg').party;
ok(api('parties.save', { id: pg.id, version: pg.version, name: pg.name, legal_name: pg.legal_name, party_type: pg.party_type, business_category_id: pg.business_category_id, gstin: pg.gstin, pan: pg.pan, msme_category: pg.msme_category,
  address: pg.address, points: pg.points, contact: pg.contact, customer: {}, vendor: Object.assign({}, pg.vendor, { tds_tax_code_id: c194.id }), isCustomer: false, isVendor: true }, ac), 'tds code');
buy(400, 100, 'KM-2');   // ₹40,000: above the single-bill limit
buy(300, 100, 'KM-3');   // ₹30,000: with the ₹35,000 from before the upgrade the year passes ₹1,00,000
const b2 = Store.find('purchase.supplier_bill', b => b.vendor_bill_no === 'KM-2')[0], b3 = Store.find('purchase.supplier_bill', b => b.vendor_bill_no === 'KM-3')[0];
check('TDS on the ₹40,000 bill: ₹800', Number(b2.tds_amount) === 800, b2.tds_amount);
check('bills from before the upgrade count towards the yearly limit: ₹30,000 + the untaxed ₹35,000 → ₹1,300', Number(b3.tds_amount) === 1300 && Number(b3.tds_base) === 65000, [b3.tds_base, b3.tds_amount]);
const dn = ok(api('debit.save', { supplier_bill_id: Store.find('purchase.supplier_bill', b => b.vendor_bill_no === 'KM-1')[0].id, reason_kind: 'rate_difference', note: 'Rate agreed lower', lines: [{ poLineId: po0.lines[0].id, qty: 350, rate: 2 }] }, pe), 'dn');
check('a debit note on a bill from before the upgrade posts', ok(api('debit.post', { id: dn.id, version: dn.version }, ac), 'post').status === 'posted');
check('the new registers run', ok(api('registers.run', { id: 'tds' }, ac), 'reg').rows.length === 2);

// ---- 4. a second run changes nothing
const again = setupAll();
check('second setupAll changes nothing', again.length === 0, again);
console.log(failures ? failures + ' FAILED' : 'ALL PASSED'); process.exitCode = failures ? 1 : 0;
