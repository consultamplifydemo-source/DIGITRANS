// Upgrade from the Drop 4.2 code and dictionary (dd-1.3) to Drop 5: purchase tables, roles, ledgers, settings, number series, approval rules.
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = require('./gas.js');
const { approvePending, approvedPo } = require('./poapprove.js');   // Drop 24
const OLD = path.join(__dirname, 'legacy/d42/'), NEW = path.join(__dirname, '../../src/');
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
const FILES = ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Api.gs', 'Ledger.gs', 'Masters.gs', 'Sales.gs', 'Archive.gs'];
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
const countBefore = Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat();
const auditBefore = Store.all('wf.audit_log').length;

// ---- 2. push Drop 5 and run setupAll once
load(NEW, FILES.concat(['Parts.gs', 'Purchase.gs', 'Sourcing.gs', 'Admin.gs', 'Receiving.gs', 'Batches.gs', 'Storage.gs', 'Counts.gs', 'Picking.gs', 'Group.gs', 'Transfer.gs', 'StockCount.gs', 'Payables.gs', 'Scoring.gs', 'Registers.gs', 'Tds.gs', 'DebitNotes.gs', 'LandedCost.gs', 'JobWork.gs', 'CreditNotes.gs', 'Receivables.gs', 'Jobs.gs', 'Org.gs', 'Checks.gs', 'Returns.gs', 'Refunds.gs', 'Freight.gs', 'Import.gs']));
const log = setupAll();
console.log(log.join('\n'));
check('setup reports the dictionary update to dd-' + DT.DD_VERSION, log.includes('Dictionary updated to dd-' + DT.DD_VERSION), log);
['purchase_request', 'purchase_request_line', 'supplier_quote', 'supplier_quote_line', 'purchase_order', 'po_line', 'goods_receipt', 'grn_line', 'supplier_bill', 'bill_line'].forEach(t =>
  check('new tab purchase.' + t, log.some(l => l.indexOf('Tab purchase.' + t) === 0), log.filter(l => /purchase/.test(l))));
check('drop-down lists widened on existing tabs (new document types, edit-log actions)', log.includes('Choices updated: mdm.number_series') && log.includes('Choices updated: wf.audit_log'), log.filter(l => /Choices/.test(l)));
check('new tab fin.payment', log.some(l => l.indexOf('Tab fin.payment') === 0));
check('item gains the last purchase rate column, data kept', log.includes('Columns updated: mdm.item') && Store.get('mdm.item', bolt.id).name === 'Steel bolt M8');

// ---- 3. nothing lost; Drop 5 set-up added
const countAfter = new Map(Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat());
const shrunk = countBefore.filter(([k, n]) => k.indexOf('.dd_') < 0 && !/\.(README|checks)$/.test(k) && (countAfter.get(k) || 0) < n);
check('no tab lost rows', shrunk.length === 0, shrunk);
check('roles Purchase Executive and Production Supervisor added', ['PURCHASE_EXEC', 'PROD_SUP'].every(c => Store.find('mdm.role', r => r.code === c).length === 1));
check('ledgers for input GST, goods received, consumption, price differences', ['1400', '1410', '1420', '2310', '5200', '5300', '5920'].every(c => Store.find('mdm.ledger', l => l.code === c).length === 1));
const co = Store.all('mdm.company')[0].id;
check('settings: ledgers, quotes above ₹50,000, 3 quotes, rate tolerance, cash payment limit', ['ledger.grn_clearing', 'ledger.cgst_input', 'ledger.consumption', 'ledger.price_variance'].every(k => Config.setting(co, k, '')) &&
  Config.setting(co, 'purchase.quotes_above', '') === '50000' && Config.setting(co, 'purchase.min_quotes', '') === '3' && Config.setting(co, 'cash.payment_limit', '') === '10000');
check('number series PR, PO, GRN, PB, PAY', ['purchase_request', 'purchase_order', 'goods_receipt', 'supplier_bill', 'payment'].every(t => Store.find('mdm.number_series', n => n.document_type === t).length === 1));
const tt = Store.find('mdm.transaction_type', t => t.code === 'purchase_order')[0];
check('approval by amount: purchase orders L3 ₹50,000, L2 ₹2,00,000', tt && Store.find('mdm.authority_rule', r => r.transaction_type_id === tt.id).map(r => r.authority_level + ':' + r.limit_value).sort().join(',') === 'L2:200000,L3:50000');
check('bill, books and edit log untouched', Store.find('sales.invoice', i => i.invoice_no === inv.no).length === 1 && Store.all('wf.audit_log').length === auditBefore);
check('storekeeper now has receive and issue; Purchase manager has release', (() => { const c = Auth.context(Store.find('mdm.user', u => u.login === 'chandran@demo.in')[0], Store.all('mdm.company')[0], ''), m = Auth.context(Store.find('mdm.user', u => u.login === 'mohan@demo.in')[0], Store.all('mdm.company')[0], ''); return c.can('purchase.goods_receipt.create') && c.can('purchase.purchase_request.issue') && m.can('purchase.supplier_bill.release'); })());

// ---- 4. the upgraded system buys
const store2 = signIn('chandran@demo.in', '583920'), smgr2 = signIn('mohan@demo.in', '583920'), acct2 = signIn('biju@demo.in', '583920');
const rq = ok(api('requests.save', { lines: [{ item_id: bolt.id, qty: 100, rate: 55 }], submit: true }, store2), 'rq').request;
check('a request on the upgraded system: PR/2026-27/0001, approved', rq.no === 'PR/2026-27/0001' && rq.status === 'approved', [rq.no, rq.status]);
const po = approvedPo(ok(api('po.save', { requestId: rq.id, vendorPartyId: vend.id, lines: [{ item_id: bolt.id, qty: 100, rate: 55, request_line_id: rq.lines[0].id }], submit: true }, smgr2), 'po').order, smgr2);
check('Purchase manager orders it: PO/2026-27/0001 approved', po.no === 'PO/2026-27/0001' && po.status === 'approved', [po.no, po.status]);
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 100 }] }, store2), 'grn');
const b = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-1', vendor_bill_date: '2026-11-11', lines: [{ poLineId: po.lines[0].id, qty: 100, rate: 55 }] }, acct2), 'bill');
check('received and billed: posted 6,490', b.status === 'posted' && b.total === 6490, [b.status, b.total]);
const jl = Store.all('fin.journal_line'), dr = jl.reduce((s, l) => s + Number(l.debit || 0), 0), cr = jl.reduce((s, l) => s + Number(l.credit || 0), 0);
check('books still balance', Math.round(dr * 100) === Math.round(cr * 100), [dr, cr]);
check('stock 40 + 100 = 140', Number(Store.find('purchase.stock_balance', x => x.item_id === bolt.id)[0].on_hand) === 140);

// ---- 5. a second run changes nothing
const again = setupAll();
check('second setupAll changes nothing', again.length === 0, again);
console.log(failures ? failures + ' FAILED' : 'ALL PASSED'); process.exitCode = failures ? 1 : 0;
