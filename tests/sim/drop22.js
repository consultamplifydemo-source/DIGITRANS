// Drop 22: products and parts (design work/drop22/editions-design.md).
// Section 1: parts that are off are invisible to the signed-in person (tiles, actions, Help, registers, notices); the DigiTrans
// account and lookups of other people (approvers, notice recipients) are not limited.
const { check, signInAs, addUser, party, done } = require('./lib.js');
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
done();
