// Upgrade from the Drop 5.1 code and dictionary (dd-1.5) to Drop 5.2: receiving checklists, gate, lab sampling, day-end count, disputes,
// scores, the Lab role, new choices, settings and number series — with an order received and billed on the live system.
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = require('./gas.js');
const { approvePending, approvedPo } = require('./poapprove.js');   // Drop 24
const OLD = path.join(__dirname, 'legacy/d51/'), NEW = path.join(__dirname, '../../src/');
let failures = 0;
const check = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 400))); if (!cond) failures++; };
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 300)); return r.data; };
const load = (dir, files) => vm.runInThisContext(files.filter(f => fs.existsSync(dir + f)).map(f => fs.readFileSync(dir + f, 'utf8')).join('\n'));

// ---- 1. the system as it is live: Drop 5.1 code and dictionary, with purchase history
const root = G.folderObj('root'), demo = root.createFolder('DigiTrans').createFolder('demo');
const cfgF = demo.createFolder('config'); demo.createFolder('data'); demo.createFolder('documents'); demo.createFolder('backup');
const cfg = new G.SS('demo_config'); cfg.sheets = [];
G.files[cfg.id] = { name: 'demo_config', mime: 'sheet', parent: cfgF.getId(), ss: cfg };
for (const [name, rows] of Object.entries(JSON.parse(fs.readFileSync(OLD + 'dictionary.json', 'utf8')))) {
  const sh = cfg.insertSheet(name); sh.maxC = Math.max(26, rows[0].length); sh.maxR = Math.max(1000, rows.length + 10); sh.data = rows.map(r => r.slice());
}
const FILES = ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Api.gs', 'Ledger.gs', 'Masters.gs', 'Sales.gs', 'Archive.gs', 'Purchase.gs', 'Sourcing.gs', 'Admin.gs'];
load(OLD + 'src/', FILES);
setupAll();
const signIn = (login, pin, newPin) => { const r = ok(api('auth.signIn', { login, secret: pin }), 'sign in ' + login); if (r.mustChange) ok(api('auth.changeSecret', { secret: newPin, confirm: newPin }, r.token), 'change'); return r.token; };
let dt = signIn('digitrans.admin', '246810', '730519');
ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
const mk = (name, login, roles) => signIn(login, ok(api('users.save', { name, login, roles }, dt), 'user').tempPin, '583920');
const acct = mk('Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']), store = mk('Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const smgr = mk('Mohan Stores Manager', 'mohan@demo.in', ['STORE_MGR']), accMgr = mk('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), pex = mk('Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const cat = Store.all('mdm.business_category')[0].id;
const party = (name, phone, gstin) => ({ name, party_type: 'proprietorship', business_category_id: cat, gstin, pan: '', isCustomer: false, isVendor: true,
  address: { country_code: 'IN', address_line1: 'MG Road 12', city: 'Kochi', state_code: '32', pin_code: '682016', region: '' },
  points: [{ channel: 'mobile', country_code: 'IN', value: phone, label: 'office', is_primary: true }], contact: null, vendor: { vendor_category: 'goods_supplier' } });
const vend = ok(api('parties.save', party('Kochi Metals', '9847000003', '32AAACK1234F1Z3'), pex), 'vend').party;
ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, accMgr), 'verify');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
let bolt = ok(api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100, inspection_required: true }, dt), 'item').item;
ok(api('items.verifyTax', { id: bolt.id, version: bolt.version }, acct), 'v');
const po0 = approvedPo(ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: bolt.id, qty: 20, rate: 55 }], submit: true }, pex), 'po0').order, pex);
const g0 = ok(api('grn.create', { poId: po0.id, lines: [{ poLineId: po0.lines[0].id, qty: 20 }] }, store), 'grn0');
const insp0 = ok(api('inspect.pending', {}, smgr), 'ip');
check('5.1: the bolt waits for inspection (old shape: a list)', Array.isArray(insp0) && insp0.length === 1, insp0);
const countBefore = Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat();

// ---- 2. push Drop 5.2 and run setupAll once
load(NEW, FILES.concat(['Parts.gs', 'Receiving.gs', 'Batches.gs', 'Storage.gs', 'Counts.gs', 'Picking.gs', 'Group.gs', 'Transfer.gs', 'StockCount.gs', 'Payables.gs', 'Scoring.gs', 'Registers.gs', 'Tds.gs', 'DebitNotes.gs', 'LandedCost.gs', 'JobWork.gs', 'CreditNotes.gs', 'Receivables.gs', 'Jobs.gs', 'Org.gs', 'Checks.gs', 'Returns.gs', 'Refunds.gs', 'Freight.gs', 'Import.gs']));
const log = setupAll();
console.log(log.join('\n'));
check('setup reports the dictionary update to dd-' + DT.DD_VERSION, log.includes('Dictionary updated to dd-' + DT.DD_VERSION), log);
['mdm.item_checklist', 'mdm.item_check_param', 'purchase.gate_entry', 'purchase.grn_check', 'purchase.return_note', 'purchase.lab_sample', 'purchase.lab_result', 'purchase.quality_claim',
  'purchase.bill_dispute', 'purchase.dispute_note', 'purchase.stock_count', 'purchase.stock_count_line', 'purchase.stock_adjustment', 'purchase.vendor_score', 'purchase.vendor_review'].forEach(t =>
  check('new tab ' + t, log.some(l => l.indexOf('Tab ' + t) === 0), log.filter(l => /Tab/.test(l))));
check('columns added to item, category, goods receipt, GRN line, PO line; data kept', ['mdm.item', 'mdm.item_category', 'purchase.goods_receipt', 'purchase.grn_line', 'purchase.po_line'].every(t => log.includes('Columns updated: ' + t)) && Store.get('mdm.item', bolt.id).name === 'Steel bolt M8', log.filter(l => /Columns/.test(l)));
check('choices widened (edit-log actions, number series, inspection)', ['wf.audit_log', 'mdm.number_series'].every(t => log.includes('Choices updated: ' + t)), log.filter(l => /Choices/.test(l)));
const countAfter = new Map(Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat());
const shrunk = countBefore.filter(([k, n]) => k.indexOf('.dd_') < 0 && !/\.(README|checks)$/.test(k) && (countAfter.get(k) || 0) < n);
check('no tab lost rows', shrunk.length === 0, shrunk);
check('Lab Personnel role added', Store.find('mdm.role', r => r.code === 'LAB').length === 1);
const co = Store.all('mdm.company')[0].id;
check('5.2 settings seeded, everything new is off', Config.setting(co, 'sampling.enabled', '') === 'no' && Config.setting(co, 'stock.mode', '') === 'ledger' && Config.setting(co, 'purchase.gate_entry_required', '') === 'no' && Config.setting(co, 'purchase.payment_mode', '') === 'pay_here');
check('number series GE, RN, QCL', ['gate_entry', 'return_note', 'quality_claim'].every(t => Store.find('mdm.number_series', n => n.document_type === t).length === 1));

// ---- 3. Drop 5.2 works on the upgraded system, and the old receipt finishes
const sm = signIn('mohan@demo.in', '583920'), st = signIn('chandran@demo.in', '583920'), pe = signIn('priya@demo.in', '583920');
const ip = ok(api('inspect.pending', {}, sm), 'ip2');
check('the 5.1 receipt still waits for inspection (new shape)', ip.pending.length === 1 && ip.pending[0].item === 'Steel bolt M8', ip);
ok(api('inspect.save', { id: ip.pending[0].id, version: ip.pending[0].version, accepted: 19, rejected: 1, reason: 'Thread damaged' }, sm), 'save');
check('inspected: 19 in stock and a return note RN/…/0001', Number(Store.find('purchase.stock_balance', x => x.item_id === bolt.id)[0].on_hand) === 19 && Store.all('purchase.return_note').length === 1 && /^RN\/.*0001$/.test(Store.all('purchase.return_note')[0].return_no), Store.all('purchase.return_note').map(r => r.return_no));
const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
ok(api('checklists.save', { itemId: bolt.id, kind: 'receiving', effective_from: yesterday, params: [{ parameter: 'Thread', kind: 'pass_fail', criticality: 'major' }] }, pe), 'cl');
const po1 = approvedPo(ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: bolt.id, qty: 10, rate: 55 }], submit: true }, pe), 'po1').order, pe);
const ge = ok(api('gate.log', { poId: po1.id, vehicle_no: 'KL07AB1', challan_no: 'C1' }, st), 'gate').result;
check('first gate entry: GE/…/0001', /^GE\/.*0001$/.test(ge.no), ge.no);
ok(api('grn.create', { poId: po1.id, gateEntryId: ge.id, lines: [{ poLineId: po1.lines[0].id, qty: 10 }] }, st), 'grn1');
check('with the checklist the line waits for the inspector', ok(api('inspect.pending', {}, sm), 'ip3').pending[0].checklist.params.length === 1);
const ac = signIn('biju@demo.in', '583920');
ok(api('pbills.create', { poId: po0.id, vendor_bill_no: 'KM-77', vendor_bill_date: new Date().toISOString().slice(0, 10), lines: [{ poLineId: po0.lines[0].id, qty: 19, rate: 60 }] }, ac), 'bill');
const bl = Store.find('purchase.supplier_bill', b => b.vendor_bill_no === 'KM-77')[0];
check('a bill above the order rate on the upgraded system: held, variance kept, dispute opened', bl.status === 'on_hold' && bl.variance_type === 'rate' && Number(bl.variance_amount) > 0 && Store.find('purchase.bill_dispute', d => d.supplier_bill_id === bl.id).length === 1, [bl.status, bl.variance_type, bl.variance_amount]);
check('registers run on upgraded data', ok(api('registers.run', { id: 'grn' }, signIn('mohan@demo.in', '583920')), 'reg').rows.length >= 1);

// ---- 4. a second run changes nothing
const again = setupAll();
check('second setupAll changes nothing', again.length === 0, again);
console.log(failures ? failures + ' FAILED' : 'ALL PASSED'); process.exitCode = failures ? 1 : 0;
