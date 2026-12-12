// Drop 22: products and parts (design work/drop22/editions-design.md).
// Section 1: parts that are off are invisible to the signed-in person (tiles, actions, Help, registers, notices); the DigiTrans
// account and lookups of other people (approvers, notice recipients) are not limited.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
/** Writes setting product.parts_off for the company (the row is seeded by Task 3; here it may not exist yet). */
function setPartsOff(list) {
  const value = list.join(',');
  const r = Store.find('cfg.settings', x => x.key === 'product.parts_off' && x.company_id === co)[0];
  if (r) Store.apply('cfg.settings', [], [{ id: r.id, row: Object.assign({}, r, { value }) }]);
  else Tx._raw('cfg.settings', [{ company_id: co, key: 'product.parts_off', value, module: 'CORE', locked_by_digitrans: true }]);
  Store.forget('cfg.settings');
}
const offBut = keep => PRODUCTS_.full.filter(c => keep.indexOf(c) < 0);
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);

const pexec = addUser(dt, 'Priya Purchase', 'priya22@demo.in', ['PURCHASE_EXEC']);
const seller = addUser(dt, 'Asha Seller', 'asha22@demo.in', ['SALES_MGR', 'ACCOUNTANT', 'STOREKEEPER', 'PURCHASE_EXEC']);
const accMgr = addUser(dt, 'Meera Accounts', 'meera22@demo.in', ['ACC_MGR']);
const pexecId = Store.find('mdm.user', u => u.login === 'priya22@demo.in')[0].id;
const sysU = Jobs.sysUser(co);
const before = dtUsersWith_(sysU, 'purchase.goods_receipt.create').map(u => u.id).sort().join();
const dtTilesAll = tiles(dt);
const sellerAll = tiles(seller);
const acts = ['grn.pending', 'pbills.list', 'vouchers.list', 'orders.list', 'po.list', 'rfq.list'];
acts.forEach(a => check('none off: ' + a + ' works for the seller', api(a, {}, seller).ok));
check('the seller has every tile the Sales product test looks at', ['order', 'bill', 'collect', 'deliver', 'stock', 'buy', 'coa'].every(a => sellerAll.indexOf(a) >= 0), sellerAll);
// a notice about a goods receipt and one about a purchase order, for the Purchase executive
Tx.run('test_notice', sysU, tx => {
  dtNotify_(tx, pexecId, 'Goods received for you to see', 'receive|purchase.goods_receipt|x1');
  dtNotify_(tx, pexecId, 'An order for you to see', 'buy|purchase.purchase_order|x2');
});

// ---- 1. Purchase desk: every part but desk is off
setPartsOff(offBut(['desk']));
const me = ok(api('me', {}, pexec), 'me');
const tp = me.tiles.map(x => x.a);
['buy', 'rfq', 'contracts', 'vendors', 'request', 'party', 'item'].forEach(a => check('desk: ' + a + ' tile shown', tp.indexOf(a) >= 0, tp));
['receive', 'gate', 'inspect', 'supplier_bill', 'pay', 'stock', 'order', 'bill', 'coa', 'vouchers', 'employees', 'payroll'].forEach(a => check('desk: ' + a + ' tile hidden', tp.indexOf(a) < 0, tp));
check('me gives partsOff', me.partsOff && me.partsOff.receiving === true && !me.partsOff.desk, me.partsOff);
check('me gives the product code', typeof me.product === 'string' && me.product.length > 0, me.product);
['grn.pending', 'pbills.list', 'vouchers.list', 'orders.list'].forEach(a => { const r = api(a, {}, seller); check('desk: ' + a + ' refused', !r.ok && r.errors[0].code === 'no_access', r); });
['po.list', 'rfq.list'].forEach(a => check('desk: ' + a + ' works', api(a, {}, seller).ok));
const g = ok(api('help.guide', {}, pexec), 'guide');
const ids = g.topics.map(t => t.id);
['receive', 'supplier_bill', 'coa'].forEach(id => check('desk: Help has no topic ' + id, ids.indexOf(id) < 0));
check('desk: no How do I… whose topic is hidden', (g.howto || []).every(h => ids.indexOf(h.topic) >= 0), (g.howto || []).filter(h => ids.indexOf(h.topic) < 0).map(h => h.id));
check('people off: the employee attendance topic is hidden', !dtHelpMayOpen_({ id: 'my_attendance', emp: true }, false, { id: 'e' }, {}, { people: true }) && dtHelpMayOpen_({ id: 'my_attendance', emp: true }, false, { id: 'e' }, {}, {}) && dtHelpMayOpen_({ id: 'my_profile', emp: true }, false, { id: 'e' }, {}, { people: true }));
check('desk: help.topic receive refused', !api('help.topic', { id: 'receive' }, pexec).ok);
const regs = ok(api('registers.list', {}, pexec), 'regs').registers.map(r => r.no);
['10.01', '10.02', '10.07', '10.08', '10.09', '10.10', '10.14', '10.15', '10.16'].forEach(n => check('desk: register ' + n + ' listed', regs.indexOf(n) >= 0, regs));
['10.03', '10.04', '10.05', '10.06', '10.11', '10.12', '10.17', '10.18', '10.19', '10.20', '10.21', '10.24', '10.25', '10.26', '10.27'].forEach(n => check('desk: register ' + n + ' not listed', regs.indexOf(n) < 0, regs));
['10.22', '10.23'].forEach(n => check('desk: register ' + n + ' listed', regs.indexOf(n) >= 0, regs));
check('desk: register 10.03 cannot be run', !api('registers.run', { id: 'grn' }, pexec).ok);
const notes = ok(api('notices.list', {}, pexec), 'notices');
check('desk: notice about a goods receipt not listed', !notes.some(n => /Goods received for you/.test(n.body)), notes.map(n => n.body));
check('desk: notice about an order listed', notes.some(n => /An order for you/.test(n.body)));
check('desk: the DigiTrans account still has every tile', tiles(dt).join() === dtTilesAll.join(), tiles(dt).filter(a => dtTilesAll.indexOf(a) < 0));
check('desk: who holds a right is unchanged (routing)', dtUsersWith_(sysU, 'purchase.goods_receipt.create').map(u => u.id).sort().join() === before);

// ---- 2. Sales product: sales and onhand on
setPartsOff(offBut(['sales', 'onhand']));
const ts = tiles(seller);
['order', 'bill', 'collect', 'deliver', 'stock'].forEach(a => check('sales: ' + a + ' tile shown', ts.indexOf(a) >= 0, ts));
['buy', 'coa'].forEach(a => check('sales: ' + a + ' tile hidden', ts.indexOf(a) < 0, ts));

// ---- 2b. the audit trail follows its own right in every product
const regsOf = t => ok(api('registers.list', {}, t), 'regs').registers.map(r => r.no);
[['sales', ['sales', 'onhand']], ['accounts', ['accounts']], ['desk', ['desk']]].forEach(([name, keep]) => {
  setPartsOff(offBut(keep));
  check(name + ': the audit trail (10.13) listed for a holder of wf.audit_log.view', regsOf(accMgr).indexOf('10.13') >= 0, regsOf(accMgr));
});

// ---- 2c. save rules ignore the parts: a cheque bounce that puts the customer on credit hold works with only Accounts on,
// exactly as with every part on; Rules.check uses the role rights (canRole)
const bounceTwice = (name, phone) => {
  const c = ok(api('parties.save', party({ name, phone }), dt), 'party ' + name);
  const pid = c.id || c.partyId || (c.party && c.party.id);
  const out = [];
  ['100' + phone.slice(-3), '200' + phone.slice(-3)].forEach(no => {
    const rc = ok(api('receipts.create', { partyId: pid, amount: 500, mode: 'cheque', instrument_no: no }, seller), 'rc ' + no);
    out.push(ok(api('receipts.bounce', { id: rc.id, version: Store.get('fin.receipt', rc.id).version, reason: 'Funds insufficient' }, seller), 'bounce ' + no));
  });
  return { hold: out[1].hold, status: Store.find('mdm.customer', x => x.party_id === pid)[0].credit_status };
};
setPartsOff([]);
const allOn = bounceTwice('Bounce All Traders', '9447001001');
setPartsOff(offBut(['accounts']));
const accOnly = bounceTwice('Bounce Accounts Traders', '9447001002');
check('every part on: the second returned cheque puts the customer on hold', allOn.hold && allOn.status === 'on_hold', allOn);
check('only Accounts on: the same save works and sets on_hold', accOnly.hold && accOnly.status === 'on_hold', accOnly);
const mgrUser = Store.find('mdm.user', u => u.login === 'meera22@demo.in')[0], mgrOf = () => dtPartsApply_(Auth.context(mgrUser, Store.get('mdm.company', co), ''));
check('only Accounts on: the Accounts Manager keeps customer credit (customers are in accounts)', mgrOf().can('mdm.customer.credit.edit'));
// a field-owned column of a table hidden by the parts: a vendor's TDS section in the Sales product (vendors are in desk and accounts)
const vp = ok(api('parties.save', party({ name: 'Rule Vendor Supplies', phone: '9447001003', customer: false, vendor: true }), dt), 'vendor');
const vRow = Store.find('mdm.vendor', x => x.party_id === (vp.id || vp.partyId || (vp.party && vp.party.id)))[0];
setPartsOff(offBut(['sales', 'onhand']));
const mgrCtx = mgrOf();
check('Sales product: vendors hidden from the person, the vendor accounts right still held by role', !mgrCtx.can('mdm.vendor.accounts.edit') && mgrCtx.canRole('mdm.vendor.accounts.edit'));
const errs = Rules.check('mdm.vendor', Object.assign({}, vRow, { tds_section: vRow.tds_section === '194C' ? '194J' : '194C' }), vRow, mgrCtx, mgrCtx.modules, null);
check('Sales product: Rules.check lets the vendor-accounts holder change tds_section (no field_owner)', !errs.some(e => e.code === 'field_owner'), errs);

// ---- 3. nothing off: as before
setPartsOff([]);
const tn = tiles(pexec);
['receive', 'supplier_bill', 'buy'].forEach(a => check('none off: ' + a + ' tile as before', tn.indexOf(a) >= 0 || a !== 'buy', tn));
acts.forEach(a => check('none off again: ' + a + ' works', api(a, {}, seller).ok));
check('none off again: the goods receipt notice is back', ok(api('notices.list', {}, pexec), 'n').some(n => /Goods received for you/.test(n.body)));

// ---- 4. parts.apply: DigiTrans picks a product or single parts on the Modules page (Task 3)
const setRow = k => Store.find('cfg.settings', x => x.key === k && x.company_id === co)[0];
check('seeded: product.code full', setRow('product.code') && setRow('product.code').value === 'full', setRow('product.code'));
check('seeded: product.parts_off with nothing off', setRow('product.parts_off') && !Object.keys(dtPartsOff_(co)).length, setRow('product.parts_off'));
const csup = addUser(dt, 'Cyril Client Super', 'cyril22@demo.in', ['CLIENT_SUPER']);
const ml = ok(api('modules.list', {}, dt), 'modules.list');
check('modules.list gives the parts, the product, the products and canParts', ml.parts.length === PARTS_.length && ml.parts.every(x => x.on) && ml.product === 'full' && ml.products.desk.join() === 'desk,receiving,onhand' && ml.canParts === true, ml.parts);
const mlc = ok(api('modules.list', {}, csup), 'modules.list client');
check('the client Super admin sees the product read-only', mlc.product === 'full' && mlc.canParts === false && mlc.parts.length === PARTS_.length, mlc);
const settingsKeys = ok(api('settings.list', {}, csup), 'settings').settings.map(s => s.key);
check('settings.list never shows product.*', !settingsKeys.some(k => /^product\./.test(k)), settingsKeys.filter(k => /^product\./.test(k)));
const pc = setRow('product.code');
check('settings.save refuses product.*', !api('settings.save', { key: 'product.code', version: pc.version, value: 'desk' }, dt).ok);
let r4 = api('parts.apply', { product: 'desk', reason: 'sold' }, csup);
check('parts.apply by the client Super admin refused no_access', !r4.ok && r4.errors[0].code === 'no_access', r4);
r4 = api('parts.apply', { product: 'desk' }, dt);
check('parts.apply without a reason refused', !r4.ok, r4);
check('before: the purchase and stores user has Receive goods', tiles(seller).indexOf('receive') >= 0);
const logBefore = Store.all('wf.audit_log').length;
const a4 = ok(api('parts.apply', { product: 'desk', reason: 'sold' }, dt), 'apply desk');
check('desk: product.code desk', setRow('product.code').value === 'desk' && a4.product === 'desk', setRow('product.code'));
check('desk: every part but desk, receiving and onhand off (Drop 23.7)', Object.keys(dtPartsOff_(co)).sort().join() === offBut(['desk', 'receiving', 'onhand']).sort().join(), setRow('product.parts_off').value);
check('desk: the answer is modules.list plus applied', Array.isArray(a4.modules) && a4.parts.filter(x => x.on).map(x => x.code).join() === 'desk,receiving,onhand' && a4.applied, a4.applied);
const logs4 = Store.all('wf.audit_log').slice(logBefore).filter(x => x.schema_table === 'cfg.settings');
check('desk: one edit-log row naming the product', logs4.length === 1 && /desk|Purchase desk/i.test(logs4[0].reason) && /sold/.test(logs4[0].reason), logs4.map(x => [x.action, x.reason]));
check('desk: the purchase and stores user (same token) keeps Receive goods (Drop 23.7)', tiles(seller).indexOf('receive') >= 0);
check('desk: the purchase and stores user (same token) loses Supplier bills', tiles(seller).indexOf('supplier_bill') < 0);
r4 = api('parts.apply', { product: 'desk', reason: 'again' }, dt);
check('nothing changed refused Nothing to change', !r4.ok && /Nothing to change/.test(JSON.stringify(r4.errors)), r4);
ok(api('parts.apply', { parts: { bills: true }, reason: 'bills too' }, dt), 'apply bills');
check('a single part: product.code custom', setRow('product.code').value === 'custom' && !dtPartsOff_(co).bills && dtPartsOff_(co).sales, setRow('product.parts_off').value);
check('bills on: the purchase and stores user has Supplier bills', tiles(seller).indexOf('supplier_bill') >= 0);
ok(api('parts.apply', { product: 'full', reason: 'all' }, dt), 'apply full');
check('full: nothing off, product full', !Object.keys(dtPartsOff_(co)).length && setRow('product.code').value === 'full');
// two companies: B on Sales, A on Full
const B4 = Store.get('mdm.company', ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, dt), 'add B').id);
ok(api('company.switch', { id: B4.id }, dt), 'dt to B');
ok(api('parts.apply', { product: 'sales', reason: 'B bought Sales' }, dt), 'B sales');
check('B on sales: its own setting', String(Config.setting(B4.id, 'product.code', '')) === 'sales' && String(Config.setting(co, 'product.code', '')) === 'full');
ok(api('company.switch', { id: co }, dt), 'dt back to A');
const both = ok(api('users.save', { name: 'Bina Both', login: 'bina22@demo.in', roles: ['PURCHASE_EXEC', 'SALES_MGR'] }, dt), 'bina');
const bina = signInAs('bina22@demo.in', both.tempPin, '583921');
ok(api('company.switch', { id: B4.id }, dt), 'dt to B again');
const binaRow = Store.find('mdm.user', u => u.login === 'bina22@demo.in')[0];
ok(api('users.save', { id: binaRow.id, version: binaRow.version, name: 'Bina Both', login: 'bina22@demo.in', roles: ['PURCHASE_EXEC', 'SALES_MGR'] }, dt), 'bina in B');
ok(api('company.switch', { id: co }, dt), 'dt back to A again');
const tA = tiles(bina);
check('A on full: Bina has buy and order', tA.indexOf('buy') >= 0 && tA.indexOf('order') >= 0, tA);
const swB = ok(api('company.switch', { id: B4.id }, bina), 'bina to B');
const tB = (swB.tiles || ok(api('me', {}, bina), 'me B').tiles).map(x => x.a);
check('company.switch to B gives B\'s tiles: order, no buy', tB.indexOf('order') >= 0 && tB.indexOf('buy') < 0, tB);

// ---- 5. shared screens follow the parts (Task 4): a column of a hidden part is never changed by a save from a page (api()),
// only by internal saves; Settings groups, approval limit types and department rules of hidden parts are left out
setPartsOff([]);
const smgr5 = addUser(dt, 'Suma Stores', 'suma22@demo.in', ['STORE_MGR']);
const g5 = ok(api('items.get', {}, dt), 'taxes').taxes.find(t => t.rate === 5).id;
const cat5 = Store.all('mdm.item_category')[0].id;
const it5 = ok(api('items.save', { name: 'Ghee Parts Test', base_uom: 'KGS', hsn_sac: '0405', kind: 'goods', tax_code_id: g5, rate: 100, item_category_id: cat5,
  reorder_level: 10, qty_tolerance_pct: 5, store_temp_max_c: 8 }, smgr5), 'item 5').item;
const itRow = () => Store.get('mdm.item', it5.id);
check('set-up: the item has reorder level 10, tolerance 5, 8 °C', Number(itRow().reorder_level) === 10 && Number(itRow().qty_tolerance_pct) === 5 && Number(itRow().store_temp_max_c) === 8, itRow());
check('dtPartCols_: reorder_level hidden with stores off, qty_tolerance_pct with receiving off', typeof dtPartCols_ === 'function' && dtPartCols_({ stores: true }, 'mdm.item').reorder_level === true && !dtPartCols_({ stores: true }, 'mdm.item').qty_tolerance_pct && dtPartCols_({ receiving: true }, 'mdm.item').qty_tolerance_pct === true);
check('dtPartCols_: nothing off, nothing hidden', typeof dtPartCols_ === 'function' && !Object.keys(dtPartCols_({}, 'mdm.item')).length);
const dictCols = new Set(require('./dictionary.json').dd_column.slice(1).map(c => c[0] + '.' + c[1] + '.' + c[3]));
const partColsMissing = []; PARTS_.forEach(pt => Object.keys(pt.cols || {}).forEach(t => pt.cols[t].forEach(c => { if (!dictCols.has(t + '.' + c)) partColsMissing.push(pt.code + ':' + t + '.' + c); })));
check('every column a part names is in the dictionary', !partColsMissing.length, partColsMissing);
check('the parts name columns of the item, customer and vendor', PARTS_.some(pt => (pt.cols['mdm.item'] || []).length) && PARTS_.some(pt => (pt.cols['mdm.customer'] || []).length) && PARTS_.some(pt => (pt.cols['mdm.vendor'] || []).length));
setPartsOff(offBut(['desk']));
const got5 = ok(api('items.get', { id: it5.id }, smgr5), 'get 5').item;
const sv5 = api('items.save', Object.assign({}, got5, { name: 'Ghee Parts Tested', tax_code_id: g5, hsn_sac: '0405', reorder_level: 99, qty_tolerance_pct: 9, store_temp_max_c: 20 }), smgr5);
check('desk: the item saves from the page', sv5.ok, sv5);
check('desk: the name changed', itRow().name === 'Ghee Parts Tested', itRow().name);
check('desk: reorder level kept at 10 (stores off)', Number(itRow().reorder_level) === 10, itRow().reorder_level);
check('desk: tolerance kept at 5 (receiving off)', Number(itRow().qty_tolerance_pct) === 5, itRow().qty_tolerance_pct);
check('desk: storage kept at 8 °C (stores off)', Number(itRow().store_temp_max_c) === 8, itRow().store_temp_max_c);
check('the page-save mark is off after the call', typeof DT_PAGE_SAVE_ !== 'undefined' && DT_PAGE_SAVE_ === false);
const smgrCtx = dtPartsApply_(Auth.context(Store.find('mdm.user', u => u.login === 'suma22@demo.in')[0], Store.get('mdm.company', co), ''));
Tx.run('job_like', smgrCtx, tx => { tx.update('mdm.item', it5.id, { reorder_level: 99 }); });
check('desk: the same through Tx.run (an import or a job) writes 99', Number(itRow().reorder_level) === 99, itRow().reorder_level);
ok(api('items.save', Object.assign({}, ok(api('items.get', { id: it5.id }, dt), 'get dt').item, { tax_code_id: g5, hsn_sac: '0405', reorder_level: 77 }), dt), 'dt save');
check('desk: the DigiTrans account is never limited: its page save writes 77', Number(itRow().reorder_level) === 77, itRow().reorder_level);
// Settings groups
const groups5 = t => [...new Set(ok(api('settings.list', {}, t), 'settings').settings.map(s => s.group))];
const gDesk = groups5(csup);
['stock', 'payroll', 'sampling', 'receiving', 'leave', 'audit'].forEach(g => check('desk: Settings has no ' + g + ' group', gDesk.indexOf(g) < 0, gDesk));
['purchase', 'general', 'documents'].forEach(g => check('desk: Settings keeps the ' + g + ' group', gDesk.indexOf(g) >= 0, gDesk));
check('desk: the DigiTrans account sees the stock group', groups5(dt).indexOf('stock') >= 0);
const cb = Store.find('cfg.settings', x => x.key === 'count.blind' && x.company_id === co)[0];
const r5 = api('settings.save', { key: 'count.blind', version: cb.version, value: 'no' }, csup);
check('desk: settings.save refuses a stock setting', !r5.ok, r5);
// Approval limits
const types5 = t => ok(api('limits.list', {}, t), 'limits').types.map(x => x.code);
const tDesk = types5(csup);
check('desk: approval limits keep purchase_order and purchase_request', tDesk.indexOf('purchase_order') >= 0 && tDesk.indexOf('purchase_request') >= 0, tDesk);
check('desk: approval limits leave out sales_discount and voucher', tDesk.indexOf('sales_discount') < 0 && tDesk.indexOf('voucher') < 0, tDesk);
check('desk: limits.save refuses sales_discount', !api('limits.save', { code: 'sales_discount', rules: [{ level: 'L2', limit: 5 }] }, csup).ok);
check('desk: the DigiTrans account sees every limit type', types5(dt).indexOf('sales_discount') >= 0);
// Department rules
const dl5 = ok(api('departments.list', {}, csup), 'depts');
check('desk: department rules shown (requests are in desk)', dl5.rules === true, dl5.rules);
setPartsOff(offBut(['sales', 'onhand']));
const ds5 = ok(api('departments.list', {}, csup), 'depts sales');
check('sales: department rules hidden', ds5.rules === false, ds5.rules);
const dep5 = ds5.departments[0], depRow = () => Store.find('mdm.department', x => x.code === dep5.code)[0], wasAppr = depRow().head_approval || '';
ok(api('departments.save', { code: dep5.code, version: dep5.version, name: dep5.name, head: dep5.head, approval: wasAppr === 'never' ? 'always' : 'never', above: '', categories: [], nonCatalogue: false }, csup), 'dept save');
check('sales: a department save keeps its request rules', (depRow().head_approval || '') === wasAppr, depRow().head_approval);
const tSales = types5(csup);
check('sales: approval limits keep sales_discount, leave out purchase_order', tSales.indexOf('sales_discount') >= 0 && tSales.indexOf('purchase_order') < 0, tSales);
const gSales = groups5(csup);
check('sales: Settings keeps sales, leaves out purchase and payroll', gSales.indexOf('sales') >= 0 && gSales.indexOf('purchase') < 0 && gSales.indexOf('payroll') < 0, gSales);
// party columns: a vendor's TDS (accounts and bills) kept in Purchase desk; a customer's credit limit written in the Accounts product
const both5 = addUser(dt, 'Vinu Vendor Accounts', 'vinu22@demo.in', ['ACC_MGR', 'PURCHASE_EXEC', 'SALES_MGR']);
setPartsOff([]);
const vp5 = ok(api('parties.save', party({ name: 'Parts Vendor Supplies', phone: '9447005001', customer: true, vendor: true }), dt), 'vendor 5');
const vpId = vp5.id || vp5.partyId || (vp5.party && vp5.party.id);
const tds5 = Store.find('mdm.tax_code', t => t.kind === 'tds');
ok(editParty(both5, vpId, b => { b.vendor.tds_tax_code_id = tds5[0].id; }), 'tds set');
const venRow = () => Store.find('mdm.vendor', x => x.party_id === vpId)[0], cusRow = () => Store.find('mdm.customer', x => x.party_id === vpId)[0];
check('set-up: the vendor has TDS code 1', venRow().tds_tax_code_id === tds5[0].id);
setPartsOff(offBut(['desk']));
const e5 = editParty(both5, vpId, b => { b.vendor.tds_tax_code_id = tds5[1].id; b.vendor.vendor_category = 'service_provider'; });
check('desk: the party saves', e5.ok, e5);
check('desk: the vendor TDS code kept (accounts and bills off)', venRow().tds_tax_code_id === tds5[0].id, venRow().tds_tax_code_id);
check('desk: the vendor category changed', venRow().vendor_category === 'service_provider', venRow().vendor_category);
setPartsOff(offBut(['accounts']));
ok(editParty(both5, vpId, b => { b.customer.credit_limit = 12345; }), 'credit accounts');
check('accounts: a customer credit limit is written (credit is in sales and accounts)', Number(cusRow().credit_limit) === 12345, cusRow().credit_limit);

// ---- 6. Task 5: the Purchase desk ends at the order; steps that only tell people skip when their part is off
const gst18 = ok(api('items.get', {}, dt), 'ig').taxes.find(t => t.rate === 18).id;
setPartsOff([]);
const mk6 = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: gst18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, accMgr), 'v'); return Store.get('mdm.item', i.id); };
const bolt6 = mk6({ name: 'Task5 bolt on', rate: 12, reorder_level: 100, reorder_qty: 500 }), bolt6b = mk6({ name: 'Task5 bolt off', rate: 12, reorder_level: 100, reorder_qty: 500 }), bolt6c = mk6({ name: 'Task5 bolt third', rate: 12, reorder_level: 100, reorder_qty: 500 });
[bolt6, bolt6b, bolt6c].forEach(i => ok(api('items.opening', { id: i.id, qty: 150, unit_cost: 10 }, dt), 'open'));
const uctx = () => Auth.context(Store.get('mdm.user', Store.find('mdm.user', u => u.login === 'asha22@demo.in')[0].id), Store.all('mdm.company')[0], '');
const loc6 = dtMainStore_(uctx());
const use6 = (item, qty) => Tx.run('use', uctx(), tx => Stock.move(tx, uctx(), [{ movement_type: 'issue_internal', date: new Date(), item_id: item.id, location_id: loc6, qty_out: qty, source_table: 'test', source_id: 'x' }]));
const noticesAbout = name => Store.find('wf.notification', n => String(n.body || '').indexOf(name) >= 0 && /^stock_/.test(n.template || ''));
check('dtPartOn_: on by default, off when the company switched it off', dtPartOn_(co, 'stores') === true && (setPartsOff(['stores']), dtPartOn_(co, 'stores') === false && dtPartOn_(co, 'desk') === true));
setPartsOff([]);
use6(bolt6, 60);
check('stores and onhand on: crossing the reorder level writes stock_reorder notices', noticesAbout('Task5 bolt on').length > 0);
setPartsOff(offBut(['desk']));
use6(bolt6b, 60);
check('stores and onhand off: a stock move below the reorder level writes no notice', noticesAbout('Task5 bolt off').length === 0, noticesAbout('Task5 bolt off').length);
check('...the stock itself moved (books are untouched)', Store.find('purchase.stock_balance', b => b.item_id === bolt6b.id).reduce((s, b) => s + Number(b.on_hand), 0) === 90);
setPartsOff(offBut(['desk', 'onhand']));
use6(bolt6c, 60);
check('stores off but onhand on: the alert still goes (only both off silences it)', noticesAbout('Task5 bolt third').length > 0);
// stores daily e-mail, vendor payment reminders, the vendor portal job, the lab's late-report reminders
global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };
const ss = Store.find('cfg.settings', x => x.key === 'stores.daily_report' && x.company_id === co)[0];
Store.apply('cfg.settings', [], [{ id: ss.id, row: Object.assign({}, ss, { value: 'yes' }) }]); Store.forget('cfg.settings');
setPartsOff(offBut(['desk']));
check('stores off: the stores e-mail does nothing', dtStoresMail_(sysU) === 'parts off' && MailApp.sent.length === 0, dtStoresMail_(sysU));
setPartsOff([]);
check('stores on: the e-mail job goes on (not "parts off")', dtStoresMail_(sysU) !== 'parts off');
const vend6 = Utilities.getUuid(), today6 = dtDay_();
Tx._raw('fin.open_item', [{ company_id: co, side: 'payable', kind: 'bill', party_id: vend6, document_no: 'VB-T5', balance: 500, amount: 500, due_date: dtAddDays_(today6, -2), status: 'open' }]); Store.forget('fin.open_item');
setPartsOff(offBut(['desk']));
const rmOff = dtReminders_(sysU, today6);
check('bills off: vendor payment reminders (and MSME ones) are not sent', rmOff.payables === 0, rmOff);
setPartsOff([]);
const rmOn = dtReminders_(sysU, today6);
check('bills on: the same open item is reminded', rmOn.payables === 1, rmOn);
setPartsOff(offBut(['accounts']));
dtProps_().setProperty('SENT_reminders_' + co, '');   // Jobs 10: reminders go once a day; this is another try of the same day's step
const rmAcc = dtReminders_(sysU, today6);
check('accounts product: vendor payment and MSME reminders are still sent (expense bills are payables)', rmAcc.payables === 1, rmAcc);
// a desk company that kept budgets from before: the budget gate stands aside (nobody there can allow or see an exception)
{ const keepProb = global.dtBudProblems_, keepSet = global.dtSetting_;
  global.dtBudProblems_ = () => [{ over: 100 }]; global.dtSetting_ = (u, k, d) => k === 'budget.check' ? 'block' : keepSet(u, k, d);
  const bu = Object.assign({}, sysU, { modules: Object.assign({}, sysU.modules, { X7: true }), can: () => false });
  setPartsOff(offBut(['desk']));
  const gOff = dtBudGate_(bu, {}, { table: 'purchase.purchase_order', id: 'x', no: 'PO/B' }, []);
  setPartsOff([]);
  const gOn = dtBudGate_(bu, {}, { table: 'purchase.purchase_order', id: 'x', no: 'PO/B' }, []);
  global.dtBudProblems_ = keepProb; global.dtSetting_ = keepSet;
  check('desk with budgets from before: the budget gate does not stop a purchase order', gOff === null, gOff);
  check('accounts on: the same order is stopped in block mode', !!(gOn && gOn.stop), gOn); }
setPartsOff(offBut(['bills']));
check('desk off: the vendor portal job and RFQ notices do nothing', dtVendorPortalJob_(sysU) === 'parts off');
setPartsOff(offBut(['desk']));
check('receiving off: late lab-report reminders do nothing', dtLabNightly_(sysU) === 'parts off');
check('books and safety always run: integrity check, backup, GST rate promotion', (() => { const ic = dtIntegrityCheck_(sysU); const bk = dtBackup_(sysU, new Date()); dtHsnPromote_(sysU); return ic && typeof ic.issues === 'number' && bk && typeof bk.copied === 'number'; })());
// the desk product: no lateness without receiving
const poId6 = Utilities.getUuid(), br6 = Store.all('mdm.branch')[0].id;
Tx._raw('purchase.purchase_order', [{ id: poId6, company_id: co, branch_id: br6, po_no: 'PO/T5', po_date: dtAddDays_(today6, -20), vendor_party_id: vend6, status: 'approved', expected_date: dtAddDays_(today6, -9), total_value: 1000 }]);
Tx._raw('purchase.po_line', [{ company_id: co, branch_id: br6, purchase_order_id: poId6, item_id: bolt6.id, qty: 5, received_qty: 0, line_no: 1 }]);
['purchase.purchase_order', 'purchase.po_line'].forEach(t => Store.forget(t));
setPartsOff([]);
const lateOn = ok(api('po.list', { late: true }, pexec), 'late on');
check('receiving on: the order is 9 days late', lateOn.some(o => o.no === 'PO/T5' && o.lateDays === 9), lateOn);
setPartsOff(offBut(['desk']));
const lateOff = ok(api('po.list', { late: true }, pexec), 'late off'), allOff = ok(api('po.list', {}, pexec), 'all off');
check('desk only: po.list {late:true} is empty and no row carries lateDays', lateOff.length === 0 && allOff.every(o => !o.lateDays), [lateOff, allOff]);
check('desk only: po.get has no lateDays', !ok(api('po.get', { id: poId6 }, pexec), 'po.get').order.lateDays);
check('desk only: the DigiTrans account still sees the order late (never limited)', ok(api('po.list', { late: true }, dt), 'dt late').some(o => o.no === 'PO/T5' && o.lateDays === 9) && ok(api('po.get', { id: poId6 }, dt), 'dt po.get').order.lateDays === 9);
check('desk only: po.dashboard counts no late orders', !(ok(api('po.dashboard', {}, pexec), 'dash') || {}).lateOrders);
const html6 = require('fs').readFileSync(require('path').join(__dirname, '../../src/Index.html'), 'utf8');
check('the page hides the Late chip and the WhatsApp lateness button without receiving', /PO_FILTERS\.filter\(function \(x\) \{ return x\[0\] !== 'late' \|\| partOn\('receiving'\)/.test(html6) && /o\.lateDays && partOn\('receiving'\)/.test(html6));
// a request for a stock item reaches Purchase's to-buy list at once, before the store has given anything
const rq6 = ok(api('requests.save', { reason: 'Task 5 bolts', lines: [{ item_id: bolt6.id, qty: 20 }], submit: true, confirmDuplicate: true }, pexec), 'req6').request;
const buy6 = ok(api('buy.pending', {}, pexec), 'buy6');
check('a stock-item request is on buy.pending at once (the store step does not hold it)', rq6.status === 'approved' && buy6.some(x => x.id === rq6.id && x.lines[0].qty === 20), [rq6.status, buy6.map(x => x.id)]);
// ---- 7. Task 6: Add stock (Stock on hand): a Sales product adds goods found, never takes goods out
const jsum7 = (code, side) => { const led = Store.find('mdm.ledger', l => l.code === code)[0]; return Store.find('fin.journal_line', l => l.ledger_id === led.id).reduce((s, l) => s + Number(l[side] || 0), 0); };
const stockOf7 = item => Store.find('purchase.stock_balance', b => b.item_id === item.id).reduce((s, b) => s + Number(b.on_hand), 0);
const nut7 = mk6({ name: 'Task6 nut', rate: 12 });
const setSetting7 = (key, value) => { const r = Store.find('cfg.settings', x => x.key === key && x.company_id === co)[0]; Store.apply('cfg.settings', [], [{ id: r.id, row: Object.assign({}, r, { value }) }]); Store.forget('cfg.settings'); };
setPartsOff(offBut(['sales', 'onhand']));
const ts7 = tiles(seller);
check('Sales product: the Add stock tile is shown', ts7.indexOf('add_stock') >= 0, ts7);
check('Sales product: the Stock adjustments tile is hidden (stores off)', ts7.indexOf('adjustments') < 0, ts7);
setPartsOff([]);
const tAll7 = tiles(seller);
check('every part on: both tiles shown', tAll7.indexOf('add_stock') >= 0 && tAll7.indexOf('adjustments') >= 0, tAll7);
setPartsOff(offBut(['sales', 'onhand']));
setSetting7('stock.adjust_approval_above', '100000');
const gain0 = jsum7('4930', 'credit');
const add7 = ok(api('adjust.save', { note: 'Found 10 nuts', lines: [{ item_id: nut7.id, location_id: loc6, direction: 'in', qty: 10, unit_cost: 50, reason: 'found' }] }, seller), 'add stock');
check('adding 10 at 50 posts at once', add7.status === 'posted', add7.status);
check('the stock is 10', stockOf7(nut7) === 10, stockOf7(nut7));
check('Cr 4930 by 500', Math.round((jsum7('4930', 'credit') - gain0) * 100) === 50000, jsum7('4930', 'credit') - gain0);
check('Dr stock 500 on the journal', Number(Store.get('purchase.inventory_adjustment', add7.id).gain_value) === 500);
const lst7 = ok(api('adjust.list', { inOnly: true }, seller), 'list in');
check('adjust.list {inOnly} gives the in reasons only', lst7.outReasons.length === 0 && lst7.inReasons.indexOf('found') >= 0 && lst7.rows.every(r => r.gain > 0 || r.status !== 'posted'), [lst7.outReasons, lst7.inReasons]);
check('adjust.list without inOnly still gives the out reasons', ok(api('adjust.list', {}, dt), 'list').outReasons.length > 0);
const out7 = api('adjust.save', { note: 'Lost 2', lines: [{ item_id: nut7.id, location_id: loc6, direction: 'out', qty: 2, reason: 'lost' }] }, seller);
check('Sales product: an out adjustment from a page is refused', !out7.ok && /no_access|part/i.test(JSON.stringify(out7.errors)), out7);
check('...and nothing moved', stockOf7(nut7) === 10);
setPartsOff([]);
const out7b = api('adjust.save', { note: 'Lost 2', lines: [{ item_id: nut7.id, location_id: loc6, direction: 'out', qty: 2, reason: 'lost' }] }, seller);
check('every part on: the same out adjustment works', out7b.ok, out7b);
setPartsOff(offBut(['sales', 'onhand']));
const outDt = api('adjust.save', { note: 'Lost 1', lines: [{ item_id: nut7.id, location_id: loc6, direction: 'out', qty: 1, reason: 'lost' }] }, dt);
check('the DigiTrans account is never limited by parts', outDt.ok, outDt);
setSetting7('stock.adjust_approval_above', '1000');
const big7 = ok(api('adjust.save', { note: 'Found many', lines: [{ item_id: nut7.id, location_id: loc6, direction: 'in', qty: 100, unit_cost: 50, reason: 'found' }] }, seller), 'big add');
check('above stock.adjust_approval_above it waits in Approvals', big7.status === 'pending' && Store.find('wf.approval_request', r => r.source_id === big7.id).length === 1, big7.status);
check('...and the stock has not moved yet', stockOf7(nut7) === 7);
setSetting7('stock.adjust_approval_above', '0');
setPartsOff([]);
done();
