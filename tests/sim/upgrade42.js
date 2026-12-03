// Upgrade from the Drop 4.1 code and dictionary (dd-1.2, as live) to Drop 4.2: GST 2.0 rates, HSN rate book, number patterns, order amounts, archiving.
const fs = require('fs'), vm = require('vm'), path = require('path');
const G = require('./gas.js');
const OLD = path.join(__dirname, 'legacy/d41/'), NEW = path.join(__dirname, '../../src/');
let failures = 0;
const check = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 400))); if (!cond) failures++; };
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 300)); return r.data; };
const load = (dir, files) => vm.runInThisContext(files.filter(f => fs.existsSync(dir + f)).map(f => fs.readFileSync(dir + f, 'utf8')).join('\n'));

// ---- 1. the system as it is live: Drop 4.1 code, dd-1.2 dictionary
const root = G.folderObj('root'), demo = root.createFolder('DigiTrans').createFolder('demo');
const cfgF = demo.createFolder('config'); demo.createFolder('data'); demo.createFolder('documents'); demo.createFolder('backup');
const cfg = new G.SS('demo_config'); cfg.sheets = [];
G.files[cfg.id] = { name: 'demo_config', mime: 'sheet', parent: cfgF.getId(), ss: cfg };
for (const [name, rows] of Object.entries(JSON.parse(fs.readFileSync(OLD + 'dictionary.json', 'utf8')))) {
  const sh = cfg.insertSheet(name); sh.maxC = Math.max(26, rows[0].length); sh.maxR = Math.max(1000, rows.length + 10); sh.data = rows.map(r => r.slice());
}
load(OLD + 'src/', ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Api.gs', 'Ledger.gs', 'Masters.gs', 'Sales.gs']);
setupAll();
const signIn = (login, pin, newPin) => { const r = ok(api('auth.signIn', { login, secret: pin }), 'sign in ' + login); if (r.mustChange) ok(api('auth.changeSecret', { secret: newPin, confirm: newPin }, r.token), 'change'); return r.token; };
let dt = signIn('digitrans.admin', '246810', '730519');
const mk = (name, login, roles) => signIn(login, ok(api('users.save', { name, login, roles }, dt), 'user').tempPin, '583920');
const exec = mk('Asha Sales', '9876543210', ['SALES_EXEC']), acct = mk('Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const store = mk('Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']), cash = mk('Lali Cashier', 'lali@demo.in', ['CASHIER']);
const { party } = { party: o => ({ name: o.name, party_type: 'proprietorship', business_category_id: Store.all('mdm.business_category')[0].id, gstin: o.gstin, pan: '', isCustomer: true, isVendor: false,
  address: { country_code: 'IN', address_line1: 'MG Road 12', city: 'Kochi', state_code: '32', pin_code: '682016', region: '' },
  points: [{ channel: 'mobile', country_code: 'IN', value: o.phone, label: 'office', is_primary: true }], contact: null, customer: { segment: 'wholesaler' }, vendor: {} }) };
const pty = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5' }), exec), 'cust').party;
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id, g12 = taxes.find(t => t.rate === 12).id;
const mkItem = b => { const i = ok(api('items.save', b, dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); ok(api('items.opening', { id: i.id, qty: 50, unit_cost: 60 }, dt), 'op'); return i; };
const bolt = mkItem({ name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100 });
const nut = mkItem({ name: 'Hex nut M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 10 });
const ghee = mkItem({ name: 'Ghee 1L', hsn_sac: '0405', tax_code_id: g12, base_uom: 'NOS', rate: 500 });
const o = ok(api('orders.save', { customerId: pty.customer.id, lines: [{ item_id: bolt.id, qty: 10, manual_discount_pct: 2 }], confirm: true }, exec), 'order').order;
ok(api('deliveries.create', { orderId: o.id, lines: o.lines.map(l => ({ soLineId: l.id, qty: 10 })) }, store), 'deliver');
const inv = ok(api('invoices.create', { orderId: o.id }, exec), 'bill');
ok(api('receipts.create', { partyId: pty.id, amount: 500, mode: 'cash' }, cash), 'receipt');
const nsBefore = Store.find('mdm.number_series', n => n.document_type === 'sales_order')[0];
const countBefore = Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat();
const auditBefore = Store.all('wf.audit_log').length;

// ---- 2. push the new code and run setupAll once
load(NEW, ['Util.gs', 'Dictionary.gs', 'Countries.gs', 'Setup.gs', 'Seed.gs', 'Core.gs', 'Api.gs', 'Parts.gs', 'Ledger.gs', 'Masters.gs', 'Sales.gs', 'Archive.gs', 'Purchase.gs', 'Sourcing.gs', 'Admin.gs', 'Receiving.gs', 'Batches.gs', 'Storage.gs', 'Counts.gs', 'Picking.gs', 'Group.gs', 'Transfer.gs', 'StockCount.gs', 'Payables.gs', 'Scoring.gs', 'Registers.gs', 'Tds.gs', 'DebitNotes.gs', 'LandedCost.gs', 'JobWork.gs', 'CreditNotes.gs', 'Receivables.gs', 'Jobs.gs', 'Org.gs', 'Checks.gs', 'Returns.gs', 'Refunds.gs', 'Freight.gs', 'Import.gs']);
const log = setupAll();
console.log(log.join('\n'));
check('setup reports the dictionary update to dd-' + DT.DD_VERSION, log.includes('Dictionary updated to dd-' + DT.DD_VERSION), log);
['mdm.hsn_sac', 'mdm.number_series', 'mdm.item', 'mdm.uom', 'sales.sales_order', 'sales.so_line'].forEach(t => check('columns updated with data kept: ' + t, log.includes('Columns updated: ' + t), log));
check('archive policy table created', log.includes('Tab cfg.archive_policy'), log);

// ---- 3. nothing lost, everything carried
const countAfter = new Map(Object.values(G.files).filter(f => f.ss).map(f => f.ss.sheets.map(s => [f.name + '.' + s.name, s.getLastRow()])).flat());
const shrunk = countBefore.filter(([k, n]) => k.indexOf('.dd_') < 0 && !/\.(README|checks)$/.test(k) && (countAfter.get(k) || 0) < n);
check('no tab lost rows', shrunk.length === 0, shrunk);
const rates = Store.all('mdm.tax_code').filter(t => !t.valid_to && t.kind !== 'tds' && t.kind !== 'tcs').map(t => Number(t.gst_rate)).sort((a, b) => a - b);
check('GST 2.0: current rates 0, 0.25, 3, 5, 18, 40', JSON.stringify(rates) === '[0,0.25,3,5,18,40]', rates);
const t12 = Store.get('mdm.tax_code', g12);
check('12% and 28% ended (kept for old bills)', !!t12.valid_to && Store.find('mdm.tax_code', t => Number(t.gst_rate) === 28)[0].valid_to !== '', t12);
check('item on 12% sent back to Accounts', Store.get('mdm.item', ghee.id).tax_status === 'proposed');
const h7318 = Store.find('mdm.hsn_sac', h => h.code === '7318')[0], h0405 = Store.find('mdm.hsn_sac', h => h.code === '0405')[0];
check('HSN 7318 carries 18%, verified (its items were checked)', h7318.tax_code_id === g18 && h7318.rate_status === 'verified', h7318);
check('HSN 0405 on the ended 12% waits for Accounts', h0405.rate_status === 'proposed', h0405);
check('items follow their code', dtBool_(Store.get('mdm.item', bolt.id).tax_follows_hsn) && dtBool_(Store.get('mdm.item', ghee.id).tax_follows_hsn));
const ns = Store.get('mdm.number_series', nsBefore.id);
check('number prefix + padding became SO/{FY}/####, next number kept', ns.pattern === 'SO/{FY}/####' && Number(ns.next_number) === Number(nsBefore.next_number) && ns.prefix === undefined, ns);
const line = Store.find('sales.so_line', l => l.sales_order_id === o.id)[0];
check('old order line got its amount (10 × 98 = 980) and price', Number(line.line_amount) === 980 && Number(line.entered_price) === 98, line);
check('old order marked as prices before tax', Store.get('sales.sales_order', o.id).tax_inclusive === false || Store.get('sales.sales_order', o.id).tax_inclusive === 'FALSE', Store.get('sales.sales_order', o.id).tax_inclusive);
check('man-hours and man-days added; units carry their GST code', Store.find('mdm.uom', u => u.code === 'MHR' && u.gst_uqc === 'OTH').length === 1 && Store.find('mdm.uom', u => u.code === 'NOS')[0].gst_uqc === 'NOS');
check('archive policies for 6 modules', Store.all('cfg.archive_policy').length === 6);
check('setting: prices before tax by default', Config.setting(Store.all('mdm.company')[0].id, 'sales.prices_include_tax', '') === 'no');
check('bill, receipt and books untouched', Store.find('sales.invoice', i => i.invoice_no === inv.no).length === 1 && Store.all('fin.receipt').length === 1);
const jl = Store.all('fin.journal_line'), dr = jl.reduce((s, x) => s + Number(x.debit || 0), 0), cr = jl.reduce((s, x) => s + Number(x.credit || 0), 0);
check('books still balance', Math.round(dr * 100) === Math.round(cr * 100), [dr, cr]);
check('edit log intact', Store.all('wf.audit_log').length === auditBefore);

// ---- 4. the upgraded system works
const exec2 = signIn('9876543210', '583920'), acct2 = signIn('biju@demo.in', '583920');
let r = api('orders.save', { customerId: pty.customer.id, lines: [{ item_id: ghee.id, qty: 1 }] }, exec2);
check('item on an ended rate cannot be ordered until Accounts acts', !r.ok && /tax not yet checked|ended/.test(r.errors[0].message), r);
const hl = ok(api('hsn.list', {}, acct2), 'hl'), g5 = hl.taxes.find(t => t.rate === 5 || t.name === 'GST 5%').id, hr = hl.rows.find(x => x.code === '0405');
check('rate book puts the ended code first', hl.rows[0].code === '0405' && hr.ended, hl.rows.map(x => [x.code, x.ended]));
const sv = ok(api('hsn.save', { id: hr.id, version: hr.version, description: 'Butter and ghee', tax_code_id: g5, rate_note: 'GST 2.0' }, acct2), 'hsave');
check('Accounts sets 5% once for the code; its item follows, checked', sv.moved === 1 && Store.get('mdm.item', ghee.id).tax_code_id === g5 && Store.get('mdm.item', ghee.id).tax_status === 'verified');
const o2 = ok(api('orders.save', { customerId: pty.customer.id, lines: [{ item_id: ghee.id, qty: 2 }, { item_id: nut.id, qty: 5 }] }, exec2), 'o2').order;
check('new order: next number in the old style, ghee at 5%', o2.no === 'SO/2026-27/0002' && o2.lines.find(l => l.item_id === ghee.id).gst === 5, [o2.no, o2.lines.map(l => l.gst)]);
const og = ok(api('orders.get', { id: o.id }, exec2), 'og').order;
check('old order opens with its amount', og.lines[0].line_amount === 980 && og.taxInclusive === false, og.lines[0]);
check('nightly job runs', (() => { jobNightly(); return true; })());

// ---- 5. a second run changes nothing
const again = setupAll();
check('second setupAll changes nothing', again.length === 0, again);
console.log(failures ? failures + ' FAILED' : 'ALL PASSED'); process.exitCode = failures ? 1 : 0;
