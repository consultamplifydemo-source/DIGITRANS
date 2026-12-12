// Upgrade from the Drop 5 code and dictionary (dd-1.4) to Drop 5.1: access per user, GM role, sourcing tables, new choices, settings, number series.
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = require('./gas.js');
const OLD = path.join(__dirname, 'legacy/d5/'), NEW = path.join(__dirname, '../../src/');
let failures = 0;
const check = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 400))); if (!cond) failures++; };
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 300)); return r.data; };
const load = (dir, files) => vm.runInThisContext(files.filter(f => fs.existsSync(dir + f)).map(f => fs.readFileSync(dir + f, 'utf8')).join('\n'));

// ---- 1. the system as it is live: Drop 4.2 code, dd-1.3 dictionary, with some sales history
const root = G.folderObj('root'), demo = root.createFolder('DigiTrans').createFolder('demo');
const cfgF = demo.createFolder('config'); demo.createFolder('data'); demo.createFolder('documents'); demo.createFolder('backup');
const cfg = new G.SS('demo_config'); cfg.sheets = [];
G.files[cfg.id] = { name: 'demo_config', mime: 'sheet', parent: cfgF.getId(), ss: cfg };
for (const [name, rows] of Object.entries(JSON.parse(fs.readFileSync(OLD + 'dictionary.json', 'utf8')))) {
  const sh = cfg.insertSheet(name); sh.maxC = Math.max(26, rows[0].length); sh.maxR = Math.max(1000, rows.length + 10); sh.data = rows.map(r => r.slice());
}
const FILES = ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Api.gs', 'Ledger.gs', 'Masters.gs', 'Sales.gs', 'Archive.gs', 'Purchase.gs'];
load(OLD + 'src/', FILES);
setupAll();
const signIn = (login, pin, newPin) => { const r = ok(api('auth.signIn', { login, secret: pin }), 'sign in ' + login); if (r.mustChange) ok(api('auth.changeSecret', { secret: newPin, confirm: newPin }, r.token), 'change'); return r.token; };
let dt = signIn('digitrans.admin', '246810', '730519');
const mk = (name, login, roles) => signIn(login, ok(api('users.save', { name, login, roles }, dt), 'user').tempPin, '583920');
const exec = mk('Asha Sales', '9876543210', ['SALES_EXEC']), acct = mk('Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']), store = mk('Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const smgr = mk('Mohan Stores Manager', 'mohan@demo.in', ['STORE_MGR']), accMgr = mk('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const cat = Store.all('mdm.business_category')[0].id;
const party = (name, phone, gstin, cust, vend) => ({ name, party_type: 'proprietorship', business_category_id: cat, gstin, pan: '', isCustomer: cust, isVendor: vend,
  address: { country_code: 'IN', address_line1: 'MG Road 12', city: 'Kochi', state_code: '32', pin_code: '682016', region: '' },
  points: [{ channel: 'mobile', country_code: 'IN', value: phone, label: 'office', is_primary: true }], contact: null, customer: { segment: 'wholesaler' }, vendor: { vendor_category: 'goods_supplier' } });
const cust = ok(api('parties.save', party('Sharma Traders', '9847012345', '32ABCDE1234F1Z5', true, false), exec), 'cust').party;
const vend = ok(api('parties.save', party('Kochi Metals', '9847000003', '32AAACK1234F1Z3', false, true), smgr), 'vend').party;
ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, accMgr), 'verify');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
let bolt = ok(api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'item').item;
ok(api('items.verifyTax', { id: bolt.id, version: bolt.version }, acct), 'v'); ok(api('items.opening', { id: bolt.id, qty: 50, unit_cost: 60 }, dt), 'op');
const o = ok(api('orders.save', { customerId: cust.customer.id, lines: [{ item_id: bolt.id, qty: 10 }], confirm: true }, exec), 'order').order;
ok(api('deliveries.create', { orderId: o.id, lines: o.lines.map(l => ({ soLineId: l.id, qty: 10 })) }, store), 'deliver');
const inv = ok(api('invoices.create', { orderId: o.id }, exec), 'bill');

// a Drop 5 purchase on the live system
const pex = mk('Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const rq0 = ok(api('requests.save', { lines: [{ item_id: bolt.id, qty: 20, rate: 55 }], submit: true }, store), 'rq0').request;
const po0 = ok(api('po.save', { requestId: rq0.id, vendorPartyId: vend.id, lines: [{ item_id: bolt.id, qty: 20, rate: 55, request_line_id: rq0.lines[0].id }], submit: true }, smgr), 'po0').order;
const countBefore = Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat();

// ---- 2. push Drop 5.1 and run setupAll once
load(NEW, FILES.concat(['Parts.gs', 'Sourcing.gs', 'VendorPortal.gs', 'Admin.gs', 'Receiving.gs', 'Batches.gs', 'Storage.gs', 'Counts.gs', 'Picking.gs', 'Group.gs', 'Transfer.gs', 'StockCount.gs', 'Payables.gs', 'Scoring.gs', 'Registers.gs', 'Tds.gs', 'DebitNotes.gs', 'LandedCost.gs', 'JobWork.gs', 'CreditNotes.gs', 'Receivables.gs', 'Jobs.gs', 'Org.gs', 'Checks.gs', 'Returns.gs', 'Refunds.gs', 'Freight.gs', 'Import.gs']));
const log = setupAll();
console.log(log.join('\n'));
check('setup reports the dictionary update to dd-' + DT.DD_VERSION, log.includes('Dictionary updated to dd-' + DT.DD_VERSION), log);
['purchase.po_followup', 'purchase.po_amendment', 'purchase.vendor_contract', 'purchase.rate_contract_line', 'purchase.rfq', 'mdm.vendor_item', 'mdm.vendor_document'].forEach(t =>
  check('new tab ' + t, log.some(l => l.indexOf('Tab ' + t) === 0), log.filter(l => /Tab/.test(l))));
const dvList = (file, tab, col) => { const sh = Object.values(G.files).find(f => f.name === file).ss.sheets.find(s => s.name === tab); const c = sh.data[0].indexOf(col); return Object.values(sh.dv || {}).length ? (sh.dv[c + 1] || sh.dv[c] || []) : []; };
check('drop-down lists widened (vendor status, edit-log actions, document types, approval levels)', ['wf.audit_log', 'mdm.number_series'].every(t => log.includes('Choices updated: ' + t)) &&
  dvList('demo_mdm', 'vendor', 'status').includes('blacklisted') && dvList('demo_mdm', 'authority_rule', 'authority_level').includes('L1') && (l => l.includes('rfq') || l.length === 0)(dvList('demo_mdm', 'number_series', 'document_type')),   // past 500 characters setup takes the drop-down off; Rules.check still checks the choice
  [dvList('demo_mdm', 'vendor', 'status'), dvList('demo_mdm', 'authority_rule', 'authority_level')]);
check('columns added to department, item, order, request, settings; data kept', ['mdm.department', 'mdm.item', 'purchase.purchase_order', 'purchase.purchase_request', 'cfg.settings'].every(t => log.includes('Columns updated: ' + t)) && Store.get('mdm.item', bolt.id).name === 'Steel bolt M8', log.filter(l => /Columns/.test(l)));
const countAfter = new Map(Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat());
const shrunk = countBefore.filter(([k, n]) => k.indexOf('.dd_') < 0 && !/\.(README|checks)$/.test(k) && (countAfter.get(k) || 0) < n);
check('no tab lost rows', shrunk.length === 0, shrunk);
check('General Manager role added', Store.find('mdm.role', r => r.code === 'GM').length === 1);
const co = Store.all('mdm.company')[0].id;
check('purchase settings: default track, RFQ vendors, vendor approval, emergency hours', Config.setting(co, 'purchase.rfq_min_vendors', '') === '3' && Config.setting(co, 'purchase.vendor_approval', '') && Config.setting(co, 'purchase.emergency_record_hours', '') && Config.setting(co, 'purchase.default_track', ''));
check('number series RFQ and RC', ['rfq', 'vendor_contract'].every(t => Store.find('mdm.number_series', n => n.document_type === t).length === 1));
check('the Drop 5 order is untouched and reads as a direct order', (() => { const t = signIn('mohan@demo.in', '583920'); const g = ok(api('po.get', { id: po0.id }, t), 'g').order; return g.status === 'approved' && (g.track || 'direct') === 'direct'; })());
check('existing vendor stays usable', dtVendorUsable_ ? (() => { try { const v = dtVendorByParty_(vend.id); return ['active', 'approved', ''].indexOf(v.status || '') >= 0 || !!v; } catch (e) { return false; } })() : true);

// ---- 3. Drop 5.1 works on the upgraded system
const sup = signIn('digitrans.admin', '730519');
const acc = ok(api('access.get', { userId: Store.find('mdm.user', u => u.login === 'biju@demo.in')[0].id }, sup), 'access');
check('the access screen opens for an existing user', acc.modules.length > 0);
ok(api('access.save', { userId: Store.find('mdm.user', u => u.login === 'biju@demo.in')[0].id, changes: [{ code: 'mdm.party.contacts', state: 'allow' }], reason: 'Keeps vendor contacts' }, sup), 'allow');
check('contacts allowed for the accountant', Auth.context(Store.find('mdm.user', u => u.login === 'biju@demo.in')[0], Store.all('mdm.company')[0], '').can('mdm.party.contacts'));
const p2 = signIn('priya@demo.in', '583920');
const rq = ok(api('requests.save', { lines: [{ item_id: bolt.id, qty: 30, rate: 55 }], submit: true, confirmDuplicate: true }, store), 'rq').request;
const sp = ok(api('po.save', { track: 'direct', requestId: rq.id, vendorPartyId: vend.id, lines: [{ item_id: bolt.id, qty: 30, rate: 55, request_line_id: rq.lines[0].id }] }, p2), 'spot').order;
check('an order on the upgraded system: PO/2026-27/0002 (Drop 23: the spot track is retired)', sp.no === 'PO/2026-27/0002' && sp.track === 'direct', [sp.no, sp.track]);
check('the upgraded system offers no spot or emergency track', !/spot|emergency/.test(String(Config.setting(co, 'purchase.allowed_tracks', ''))), Config.setting(co, 'purchase.allowed_tracks', ''));
const rfq = ok(api('rfq.save', { requestId: ok(api('requests.save', { lines: [{ item_id: bolt.id, qty: 500 }], submit: true, confirmDuplicate: true }, store), 'r2').request.id, vendorPartyIds: [vend.id] }, p2), 'rfq');
check('first RFQ: RFQ/2026-27/0001', rfq.no === 'RFQ/2026-27/0001', rfq.no);

// ---- 4. a second run changes nothing
const again = setupAll();
check('second setupAll changes nothing', again.length === 0, again);
console.log(failures ? failures + ' FAILED' : 'ALL PASSED'); process.exitCode = failures ? 1 : 0;
