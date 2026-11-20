// Drop 4: order → approval → credit check → reservation → delivery → bill → receipt.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, what) => { if (!r.ok) throw new Error(what + ' ' + JSON.stringify(r).slice(0, 400)); return r.data; };
const r2 = n => Math.round(n * 100) / 100;

const dt = signInAs('digitrans.admin', '246810', '730519');
const exec = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);          // L3: 5% on her own
const smgr = addUser(dt, 'Ravi Sales Manager', 'ravi@demo.in', ['SALES_MGR']);  // L2: 10%
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);         // L1
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const cashier = addUser(dt, 'Lali Cashier', 'lali@demo.in', ['CASHIER']);
const store = addUser(dt, 'Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);

// ---- core fixes
let log = Store.all('wf.audit_log').filter(x => x.action === 'sign_in');
check('sign-in rows in the edit log name the user', log.length >= 8 && log.every(x => x.user_id), log.slice(-2));
let ver = {};
Tx.run('t', Auth.user(dt), tx => {
  const c = Store.all('mdm.location')[0];
  tx.update('mdm.location', c.id, { name: 'Main store A' }); tx.update('mdm.location', c.id, { name: 'Main store' , allow_negative: false, location_type: 'store' });
  tx.update('mdm.location', c.id, { holds_stock: true, name: 'Main store' });
  ver.before = Number(c.version); ver.n = tx.upd['mdm.location'].length;
});
const co = Store.all('mdm.location')[0];
check('several changes to one record in one save: one write, one version step', ver.n === 1 && Number(co.version) === ver.before + 1 && co.name === 'Main store', [ver, co.version]);

// ---- masters
const mkCust = (o, who) => { const x = ok(api('parties.save', party(o), who), 'customer').party; return { id: x.customer.id, partyId: x.id, version: x.customer.version }; };
const kerala = mkCust({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5', segment: 'wholesaler' }, exec);
const karn = mkCust({ name: 'Bengaluru Hardware', party_type: 'company', phone: '9845000001', gstin: '29AAACB1234C1Z2', segment: 'wholesaler',
  line1: 'KR Road 4', city: 'Bengaluru', state: '29', pin: '560002' }, exec);
const terms = ok(api('parties.get', {}, accMgr), 'lk').terms, t30 = terms.find(t => t.name === '30 days').id;
ok(editParty(accMgr, kerala.partyId, b => Object.assign(b.customer, { credit_limit: 50000, credit_status: 'open', payment_term_id: t30 })), 'credit');

const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id;
const mkItem = (body) => {
  let it = ok(api('items.save', body, dt), 'item').item;
  it = ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'verify').item;
  return it;
};
let bolt = ok(api('items.save', { name: 'Steel bolt M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100, floor_price: 80 }, store), 'bolt').item;
let r = api('orders.save', { customerId: kerala.id, lines: [{ item_id: bolt.id, qty: 1 }] }, exec);
check('item with unchecked tax cannot be ordered', !r.ok && /tax not yet checked/.test(r.errors[0].message), r);
bolt = ok(api('items.verifyTax', { id: bolt.id, version: bolt.version }, acct), 'v').item;
bolt = ok(api('items.save', { ...bolt, rate: 100, floor_price: 80 }, dt), 'price').item;
ok(api('items.opening', { id: bolt.id, qty: 50, unit_cost: 60 }, dt), 'opening');
const nut = mkItem({ name: 'Hex nut M8', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 10, floor_price: 9.8 });
ok(api('items.opening', { id: nut.id, qty: 1000, unit_cost: 6 }, dt), 'opening nut');
const fit = mkItem({ name: 'Fitting charges', kind: 'service', hsn_sac: '995468', tax_code_id: g18, base_uom: 'NOS', rate: 500 });

// ---- order within the executive's limit
let o = ok(api('orders.save', { customerId: kerala.id, lines: [{ item_id: bolt.id, qty: 10, manual_discount_pct: 4 }] }, exec), 'order').order;
check('order numbered and priced from the list', /^SO\/2026-27\/0001$/.test(o.no) && o.lines[0].list_rate === 100 && o.lines[0].net_rate === 96, o);
check('same state → CGST+SGST; totals', o.taxable === 960 && o.tax === 172.8 && o.total === 1132.8, o);
let c = ok(api('orders.confirm', { id: o.id }, exec), 'confirm');
check('4% by L3 confirms without approval', c.order.status === 'confirmed' && c.order.credit === 'passed', c.order);
check('stock reserved on confirm', c.order.lines[0].reserved === 10, c.order.lines);
let st = ok(api('stock.list', { q: 'bolt' }, store), 'stock')[0];
check('available falls, on hand stays', st.onHand === 50 && st.reserved === 10 && st.available === 40, st);
const order1 = o;

// ---- above the limit → sales manager
o = ok(api('orders.save', { customerId: kerala.id, lines: [{ item_id: bolt.id, qty: 5, manual_discount_pct: 7 }] }, exec), 'o2').order;
c = ok(api('orders.confirm', { id: o.id }, exec), 'c2');
check('7% by L3 waits for approval', c.order.status === 'awaiting_approval' && c.result.message === 'msg.discount_approval' && c.result.n === 5, c.result);
check('sales manager (L2, Sales) is the approver', c.result.approvers.join() === 'Ravi Sales Manager', c.result.approvers);
check('approver sees it on home', ok(api('me', {}, smgr), 'me').waiting === 1);
r = api('approvals.decide', { stepId: 'x', decision: 'approve' }, exec);
check('sales executive has no approve right', !r.ok && r.errors[0].code === 'no_access', r);
let inbox = ok(api('approvals.list', {}, smgr), 'inbox');
check('inbox shows the order and its discount', inbox.length === 1 && inbox[0].order.no === o.no && inbox[0].lines[0].pct === 7, inbox);
r = api('approvals.decide', { stepId: inbox[0].stepId, version: inbox[0].version, decision: 'return' }, smgr);
check('return needs a comment', !r.ok && r.errors[0].field === 'comment', r);
let d = ok(api('approvals.decide', { stepId: inbox[0].stepId, version: inbox[0].version, decision: 'approve' }, smgr), 'approve');
check('approval continues the confirmation', d.result.status === 'confirmed' && d.waiting.length === 0, d);
let g = ok(api('orders.get', { id: o.id, noLookups: true }, exec), 'g').order;
check('approved order reserved', g.status === 'confirmed' && g.approval === 'approved' && g.lines[0].reserved === 5, g);

// ---- 15% → only L1 (owner); the DigiTrans account is not asked while a client user can decide
o = ok(api('orders.save', { customerId: kerala.id, lines: [{ item_id: bolt.id, qty: 1, manual_discount_pct: 15 }] }, smgr), 'o3').order;
c = ok(api('orders.confirm', { id: o.id }, smgr), 'c3');
check('15% goes to the owner only', c.result.approvers.join() === 'Thomas Owner', c.result);
inbox = ok(api('approvals.list', {}, owner), 'inbox owner');
d = ok(api('approvals.decide', { stepId: inbox[0].stepId, version: inbox[0].version, decision: 'reject', comment: 'Too low' }, owner), 'reject');
g = ok(api('orders.get', { id: o.id, noLookups: true }, smgr), 'g3').order;
check('rejected order back to draft', d.result.status === 'draft' && g.status === 'draft' && g.approval === 'rejected', g);
r = api('orders.cancel', { id: o.id, version: g.version }, smgr);
check('cancel needs a reason', !r.ok, r);
ok(api('orders.cancel', { id: o.id, version: g.version, reason: 'customer_request' }, smgr), 'cancel');

// ---- below floor price inside the executive's % limit → still L2
o = ok(api('orders.save', { customerId: kerala.id, lines: [{ item_id: nut.id, qty: 100, manual_discount_pct: 3 }] }, exec), 'o4').order;
c = ok(api('orders.confirm', { id: o.id }, exec), 'c4');
check('net rate below floor needs the manager even at 3%', c.order.status === 'awaiting_approval' && c.result.approvers.join() === 'Ravi Sales Manager', c.result);
inbox = ok(api('approvals.list', {}, smgr), 'i4');
ok(api('approvals.decide', { stepId: inbox[0].stepId, version: inbox[0].version, decision: 'approve' }, smgr), 'a4');
const order4 = o;

// ---- credit: limit 50,000 for Sharma Traders
o = ok(api('orders.save', { customerId: kerala.id, lines: [{ item_id: nut.id, qty: 900, manual_discount_pct: 0 }, { item_id: fit.id, qty: 80 }] }, exec), 'o5').order;
c = ok(api('orders.confirm', { id: o.id }, exec), 'c5');
check('over the credit limit → credit hold', c.order.status === 'credit_hold' && c.order.credit === 'held' && /Over the credit limit/.test(c.result.reason), c.result);
check('credit release goes to the Accounts Manager and the owner, not to sales', c.result.approvers.sort().join() === 'Meera Accounts Manager,Thomas Owner', c.result.approvers);
inbox = ok(api('approvals.list', {}, accMgr), 'i5');
check('Accounts sees why it is held', inbox.length === 1 && /Over the credit limit/.test(inbox[0].reason), inbox);
d = ok(api('approvals.decide', { stepId: inbox[0].stepId, version: inbox[0].version, decision: 'approve', comment: 'Old customer, cheque promised' }, accMgr), 'release');
g = ok(api('orders.get', { id: o.id, noLookups: true }, exec), 'g5').order;
check('released order is confirmed, credit overridden, nut reserved', g.status === 'confirmed' && g.credit === 'overridden' && g.lines[0].reserved === 900, g);
check('the owner\'s parallel step is closed', ok(api('approvals.list', {}, owner), 'io').length === 0);
const order5 = o;
st = ok(api('stock.list', { q: 'nut' }, store), 'sn')[0];
check('nut: 100 + 900 reserved of 1000', st.reserved === 1000 && st.available === 0, st);

// ---- inter-state cash customer: IGST
o = ok(api('orders.save', { customerId: karn.id, lines: [{ item_id: bolt.id, qty: 3 }] }, exec), 'o6').order;
check('other state → IGST', o.tax === 54 && o.total === 354, o);
c = ok(api('orders.confirm', { id: o.id }, exec), 'c6');
check('cash customer with nothing due passes', c.order.status === 'confirmed' && c.order.credit === 'passed', c.order);
const order6 = o;

// ---- deliveries
let pend = ok(api('deliveries.pending', {}, store), 'dp');
check('storekeeper sees orders to send, services left out', pend.length === 5 && pend.find(x => x.no === order5.no).lines.length === 1, pend.map(x => x.no));
let l1 = pend.find(x => x.id === order1.id).lines[0];
r = api('deliveries.create', { orderId: order1.id, lines: [{ soLineId: l1.soLineId, qty: 11 }] }, store);
check('cannot send more than ordered', !r.ok && /More than ordered/.test(r.errors[0].message), r);
let dl = ok(api('deliveries.create', { orderId: order1.id, lines: [{ soLineId: l1.soLineId, qty: 6 }], vehicle_no: 'kl07 ab 1234' }, store), 'd1');
check('delivery numbered', dl.no === 'DL/2026-27/0001', dl);
g = ok(api('orders.get', { id: order1.id, noLookups: true }, exec), 'g1').order;
check('part delivered: 6 sent, 4 still reserved', g.status === 'part_delivered' && g.lines[0].delivered === 6 && g.lines[0].reserved === 4, g.lines);
st = ok(api('stock.list', { q: 'bolt' }, store), 'sb')[0];
check('bolt: on hand 44, reserved 4+5+3', st.onHand === 44 && st.reserved === 12, st);
const cogs = Store.find('fin.journal_entry', e => e.source_table === 'sales.delivery');
const cl = Store.find('fin.journal_line', x => x.journal_entry_id === cogs[0].id);
check('cost of goods: Dr COGS / Cr Stock 360', cl.length === 2 && cl.some(x => Number(x.debit) === 360) && cl.some(x => Number(x.credit) === 360), cl.map(x => [x.debit, x.credit]));
ok(api('deliveries.create', { orderId: order1.id, lines: [{ soLineId: l1.soLineId, qty: 4 }] }, store), 'd2');
check('second delivery completes the order', ok(api('orders.get', { id: order1.id, noLookups: true }, exec), 'g').order.status === 'delivered');
r = api('deliveries.create', { orderId: order1.id, lines: [{ soLineId: l1.soLineId, qty: 1 }] }, store);
check('delivered order takes no more', !r.ok, r);
pend = ok(api('deliveries.pending', {}, store), 'dp2');
ok(api('deliveries.create', { orderId: order6.id, lines: pend.find(x => x.id === order6.id).lines.map(l => ({ soLineId: l.soLineId, qty: l.left })) }, store), 'd6');
ok(api('deliveries.create', { orderId: order5.id, lines: pend.find(x => x.id === order5.id).lines.map(l => ({ soLineId: l.soLineId, qty: l.left })) }, store), 'd5');

// ---- bills
let ip = ok(api('invoices.pending', {}, exec), 'ip');
check('bills waiting: delivered goods and services', ip.some(x => x.id === order1.id) && ip.some(x => x.id === order5.id) && !ip.some(x => x.id === order4.id), ip);
r = api('invoices.create', { orderId: order4.id }, exec);
check('nothing sent → nothing to bill', !r.ok && /send the goods first/.test(r.errors[0].message), r);
r = api('invoices.create', { orderId: order1.id }, store);
check('storekeeper cannot bill', !r.ok && r.errors[0].code === 'no_access', r);
let inv = ok(api('invoices.create', { orderId: order1.id }, exec), 'inv1');
check('bill numbered, GST split, rounded to the rupee', inv.no === 'INV/2026-27/0001' && inv.taxable === 960 && inv.tax === 172.8 && inv.total === 1133 && inv.roundOff === 0.2, inv);
check('bill has HSN summary and amount in words', inv.taxSummary.length === 1 && inv.taxSummary[0].cgst === 86.4 && inv.words === 'One Thousand One Hundred Thirty-Three Rupees Only', inv.taxSummary);
check('discount shown on the bill line', inv.lines[0].rate === 100 && inv.lines[0].discount === 40, inv.lines);
let je = Store.find('fin.journal_entry', e => e.source_table === 'sales.invoice')[0];
let jl = Store.find('fin.journal_line', x => x.journal_entry_id === je.id);
const sum = (a, f) => r2(a.reduce((s, x) => s + Number(x[f] || 0), 0));
check('sales journal balances (Dr customer 1133)', sum(jl, 'debit') === 1133 && sum(jl, 'credit') === 1133 && jl.find(x => Number(x.debit) === 1133).party_id === kerala.partyId, jl.map(x => [x.debit, x.credit]));
let tl = Store.find('fin.journal_tax_line', t => jl.some(x => x.id === t.journal_line_id));
check('tax lines for CGST and SGST, output, place of supply 32', tl.length === 2 && tl.every(t => t.direction === 'output' && t.place_of_supply === '32' && Number(t.taxable_value) === 960), tl.map(t => [t.component, t.tax_amount]));
let oi = Store.find('fin.open_item', x => x.document_no === inv.no)[0];
const days = Math.round((new Date(oi.due_date) - new Date(oi.document_date)) / 86400000);
check('open item due in 30 days', Number(oi.balance) === 1133 && oi.status === 'open' && days === 30, [oi.balance, days]);
check('order invoiced', ok(api('orders.get', { id: order1.id, noLookups: true }, exec), 'g').order.status === 'invoiced');
const inv6 = ok(api('invoices.create', { orderId: order6.id }, exec), 'inv6');
const jl6 = Store.find('fin.journal_line', x => x.journal_entry_id === Store.find('fin.journal_entry', e => e.source_id === inv6.id)[0].id);
check('inter-state bill posts IGST only', inv6.lines[0].igst === 54 && inv6.lines[0].cgst === 0 && jl6.length === 3, inv6.lines);
const inv5 = ok(api('invoices.create', { orderId: order5.id }, exec), 'inv5');
check('goods and service on one bill', inv5.lines.length === 2 && inv5.taxable === 9000 + 40000, inv5.taxable);

// ---- a cash customer who now owes money is held next time
o = ok(api('orders.save', { customerId: karn.id, lines: [{ item_id: bolt.id, qty: 1 }] }, exec), 'o7').order;
c = ok(api('orders.confirm', { id: o.id }, exec), 'c7');
check('unpaid cash customer → credit hold', c.order.status === 'credit_hold', c.result);

// ---- receipts
let ro = ok(api('receipts.open', { partyId: kerala.partyId }, cashier), 'ro');
check('cashier sees customers with dues', ro.customers.length === 2 && ro.bills.length === 2 && ro.cashLimit === 199999, ro.customers);
r = api('receipts.create', { partyId: kerala.partyId, amount: 200000, mode: 'cash' }, cashier);
check('cash of 2 lakh refused (s.269ST)', !r.ok && /269ST/.test(r.errors[0].message), r);
r = api('receipts.create', { partyId: kerala.partyId, amount: 1000, mode: 'upi' }, cashier);
check('UPI needs a reference', !r.ok && r.errors[0].field === 'instrument_no', r);
let rc = ok(api('receipts.create', { partyId: kerala.partyId, amount: 500, mode: 'cash' }, cashier), 'rc1');
check('receipt numbered and allocated to the oldest bill', rc.no === 'RCT/2026-27/0001' && rc.allocated[0].no === inv.no && rc.allocated[0].amount === 500 && rc.onAccount === 0, rc);
oi = Store.find('fin.open_item', x => x.document_no === inv.no)[0];
check('bill part settled', Number(oi.balance) === 633 && oi.status === 'part_settled', oi);
rc = ok(api('receipts.create', { partyId: kerala.partyId, amount: 1000, mode: 'upi', instrument_no: 'UPI123', billIds: [] }, cashier), 'rc2');
check('second receipt settles it and the rest goes to the next bill', rc.allocated[0].amount === 633 && rc.allocated[0].settled && rc.allocated[1].no === inv5.no && rc.allocated[1].amount === 367, rc);
const rj = Store.find('fin.journal_line', x => x.journal_entry_id === Store.find('fin.receipt', y => y.receipt_no === rc.no)[0].journal_entry_id);
const bankLed = Store.find('mdm.bank_account', b => b.is_default_receipt === true || b.is_default_receipt === 'TRUE')[0].ledger_id;
check('UPI goes to the bank: Dr bank / Cr customer', rj.some(x => x.ledger_id === bankLed && Number(x.debit) === 1000) && rj.some(x => Number(x.credit) === 1000 && x.party_id === kerala.partyId), rj.map(x => [x.ledger_id, x.debit, x.credit]));
r = api('receipts.create', { partyId: karn.partyId, amount: 199999, mode: 'cash' }, cashier);
check('cash within the limit is taken (over-payment stays on account)', r.ok && r.data.onAccount === 199999 - 354, r);
r = api('receipts.create', { partyId: karn.partyId, amount: 1, mode: 'cash' }, cashier);
check('more cash from the same customer the same day refused', !r.ok && /today/.test(r.errors[0].message), r);
let cl2 = ok(api('parties.list', { role: 'customer' }, exec), 'cl').find(x => x.name === 'Sharma Traders');
check('customer list shows what is still due', cl2.due === r2(1133 + 57820 - 1500), cl2);

// ---- the books
const all = Store.all('fin.journal_line');
check('every journal balances; trial balance is zero', sum(all, 'debit') === sum(all, 'credit'), [sum(all, 'debit'), sum(all, 'credit')]);
const recv = Store.find('fin.journal_line', x => x.party_id === kerala.partyId);
const openSum = sum(Store.find('fin.open_item', x => x.party_id === kerala.partyId), 'balance');
check('customer ledger equals open items', r2(sum(recv, 'debit') - sum(recv, 'credit')) === openSum, [sum(recv, 'debit') - sum(recv, 'credit'), openSum]);
const bal = Store.all('purchase.stock_balance').find(b => b.item_id === bolt.id);
const moves = Store.find('purchase.stock_ledger', m => m.item_id === bolt.id);
check('stock balance equals the movements', Number(bal.on_hand) === sum(moves, 'qty_in') - sum(moves, 'qty_out') && Number(bal.available) === Number(bal.on_hand) - Number(bal.reserved), [bal.on_hand, bal.reserved]);
const chain = Store.all('wf.audit_log');
check('edit log chain unbroken', chain.every((x, i) => i === 0 || x.prev_hash === chain[i - 1].row_hash), chain.length);
check('no pending saves left', Store.all('cfg.tx_log').every(x => x.status === 'done'));
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
