// Upgrade from the Drop 4 code and dictionary (dd-1.1, as live) to this code: setupAll() must keep every record.
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = require('./gas.js');
const OLD = path.join(__dirname, 'legacy/d4/'), NEW = path.join(__dirname, '../../src/');
let failures = 0;
const check = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 400))); if (!cond) failures++; };
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 300)); return r.data; };
const load = (dir, files) => vm.runInThisContext(files.filter(f => fs.existsSync(dir + f)).map(f => fs.readFileSync(dir + f, 'utf8')).join('\n'));

// ---- 1. the system as it is live: Drop 4 code, dd-1.1 dictionary
const root = G.folderObj('root'), demo = root.createFolder('DigiTrans').createFolder('demo');
const cfgF = demo.createFolder('config'); demo.createFolder('data'); demo.createFolder('documents'); demo.createFolder('backup');
const cfg = new G.SS('demo_config'); cfg.sheets = [];
G.files[cfg.id] = { name: 'demo_config', mime: 'sheet', parent: cfgF.getId(), ss: cfg };
for (const [name, rows] of Object.entries(JSON.parse(fs.readFileSync(OLD + 'dictionary.json', 'utf8')))) {
  const sh = cfg.insertSheet(name); sh.maxC = Math.max(26, rows[0].length); sh.maxR = Math.max(1000, rows.length + 10); sh.data = rows.map(r => r.slice());
}
load(OLD + 'src/', ['Util.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Api.gs', 'Ledger.gs', 'Masters.gs', 'Sales.gs']);
setupAll();
const signIn = (login, pin, newPin) => { const r = ok(api('auth.signIn', { login, secret: pin }), 'sign in ' + login); if (r.mustChange) ok(api('auth.changeSecret', { secret: newPin, confirm: newPin }, r.token), 'change'); return r.token; };
let dt = signIn('digitrans.admin', '246810', '730519');
const mk = (name, login, roles) => signIn(login, ok(api('users.save', { name, login, roles }, dt), 'user').tempPin, '583920');
const sup = mk('Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']), exec = mk('Asha Sales', '9876543210', ['SALES_EXEC']);
const acct = mk('Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']), store = mk('Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']), cash = mk('Lali Cashier', 'lali@demo.in', ['CASHIER']);
const c = ok(api('customers.save', { name: 'Sharma Traders', party_type: 'proprietorship', phone: '9847012345', email: 'Sharma@Traders.in', gstin: '32ABCDE1234F1Z5', segment: 'wholesale',
  address: { address_line1: 'MG Road 12', city: 'Kochi', state_code: '32', pin_code: '682016' }, contact: { name: 'Mr Sharma', phone: '9847099999', email: 'mr@sharma.in' } }, exec), 'cust').customer;
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
let it = ok(api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
ok(api('items.opening', { id: it.id, qty: 50, unit_cost: 60 }, dt), 'opening');
const o = ok(api('orders.save', { customerId: c.id, lines: [{ item_id: it.id, qty: 10 }], confirm: true }, exec), 'order').order;
ok(api('deliveries.create', { orderId: o.id, lines: o.lines.map(l => ({ soLineId: l.id, qty: 10 })) }, store), 'deliver');
const inv = ok(api('invoices.create', { orderId: o.id }, exec), 'bill');
ok(api('receipts.create', { partyId: c.partyId, amount: 500, mode: 'cash' }, cash), 'receipt');
const countBefore = Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat();
const auditBefore = Store.all('wf.audit_log').length;

// ---- 2. push the new code and run setupAll once
load(NEW, ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Api.gs', 'Parts.gs', 'Ledger.gs', 'Masters.gs', 'Sales.gs', 'Archive.gs', 'Purchase.gs', 'Sourcing.gs', 'Admin.gs', 'Receiving.gs', 'Batches.gs', 'Storage.gs', 'Counts.gs', 'Picking.gs', 'Group.gs', 'Transfer.gs', 'StockCount.gs', 'Payables.gs', 'Scoring.gs', 'Registers.gs', 'Tds.gs', 'DebitNotes.gs', 'LandedCost.gs', 'JobWork.gs', 'CreditNotes.gs', 'Receivables.gs', 'Jobs.gs', 'Org.gs', 'Checks.gs', 'Returns.gs', 'Refunds.gs', 'Freight.gs', 'Import.gs']);
const log = setupAll();
console.log(log.join('\n'));
check('setup reports the dictionary update', log.includes('Dictionary updated to dd-' + DT.DD_VERSION), log);
['mdm.company', 'mdm.branch', 'mdm.party', 'mdm.party_address', 'mdm.party_contact', 'cfg.module_switch'].forEach(t => check('columns updated with data kept: ' + t, log.includes('Columns updated: ' + t), log));
check('new tables created', ['mdm.country', 'mdm.business_category', 'mdm.party_contact_point', 'mdm.vendor'].every(t => log.includes('Tab ' + t)), log);
check('Super admin renamed', log.includes('Renamed role CLIENT_SUPER to Super admin'));
check('module-switch right withdrawn from the client Super admin', log.some(l => /^Withdrew \d+ role rights$/.test(l)) && log.includes('Withdrew permission cfg.module_switch.lock'), log);

// ---- 3. nothing lost
const countAfter = new Map(Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat());
const shrunk = countBefore.filter(([k, n]) => k.indexOf('.dd_') < 0 && !/\.(README|checks)$/.test(k) && (countAfter.get(k) || 0) < n);
check('no tab lost rows', shrunk.length === 0, shrunk);
const pt = Store.get('mdm.party', c.partyId), addr = Store.find('mdm.party_address', a => a.party_id === pt.id)[0];
check('customer kept', pt.name === 'Sharma Traders' && pt.gstin === '32ABCDE1234F1Z5' && Store.get('mdm.customer', c.id).party_id === pt.id);
check('PIN code still text "682016", country IN, state 32', addr.pin_code === '682016' && addr.country_code === 'IN' && String(addr.state_code) === '32', addr);
check('phone moved to international form', pt.primary_phone === '+919847012345', pt.primary_phone);
const pts = Store.find('mdm.party_contact_point', x => x.party_id === pt.id);
check('party phone and email became contact points', pts.some(x => x.e164 === '+919847012345' && dtBool_(x.is_primary)) && pts.some(x => x.channel === 'email' && x.value === 'sharma@traders.in'), pts.map(x => x.value));
const ct = Store.find('mdm.party_contact', x => x.party_id === pt.id)[0];
check('contact person\'s phone and email moved to their own points', pts.some(x => x.party_contact_id === ct.id && x.e164 === '+919847099999') && pts.some(x => x.party_contact_id === ct.id && x.value === 'mr@sharma.in'), pts.filter(x => x.party_contact_id));
check('order, bill and receipt untouched', Store.get('sales.sales_order', o.id).status === 'invoiced' && Store.find('sales.invoice', i => i.invoice_no === inv.no).length === 1 && Store.all('fin.receipt').length === 1);
const jl = Store.all('fin.journal_line'), dr = jl.reduce((s, x) => s + Number(x.debit || 0), 0), cr = jl.reduce((s, x) => s + Number(x.credit || 0), 0);
check('books still balance', Math.round(dr * 100) === Math.round(cr * 100), [dr, cr]);
check('edit log intact', Store.all('wf.audit_log').length === auditBefore);

// ---- 4. the upgraded system works
dt = signIn('digitrans.admin', '730519');
const sup2 = signIn('ravi@demo.in', '583920');
const roles = ok(api('users.list', {}, sup2), 'users').roles.map(r => r.name);
check('client Super admin is called "Super admin"', roles.includes('Super admin') && !roles.some(r => /DigiTrans|Client/.test(r)), roles);
check('client Super admin can no longer switch modules', ok(api('modules.list', {}, sup2), 'm').canSwitch === false && !api('modules.switch', { code: 'POS', on: true }, sup2).ok);
const exec2 = signIn('9876543210', '583920');
const p = ok(api('parties.get', { id: pt.id }, exec2), 'party').party;
check('migrated customer opens in the new party form', p.customer && p.points.length === 2 && p.contact.mobile.e164 === '+919847099999', p);
const vend = api('parties.save', { ...p, business_category_id: Store.all('mdm.business_category')[0].id, isVendor: false, contact: p.contact }, exec2);
check('migrated customer saves after choosing its kind of business', vend.ok, vend);
check('vendors control ledger and setting added', Store.find('mdm.ledger', l => l.ledger_type === 'payable_control').length === 1 && !!Config.setting(Store.all('mdm.company')[0].id, 'ledger.payable_control', ''));
check('place of supply 96 (exports) added', Store.find('mdm.gst_state', s => String(s.code) === '96').length === 1);

// ---- 5. a second run changes nothing
check('second setupAll changes nothing', setupAll().length === 0);
console.log(failures ? failures + ' FAILED' : 'ALL PASSED'); process.exitCode = failures ? 1 : 0;
