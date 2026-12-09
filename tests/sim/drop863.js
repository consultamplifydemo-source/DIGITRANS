// Drop 8.6.3: trading between group companies kept in this DigiTrans. Kerala Spices (B) buys 2 bags of brown sugar (25 kg each)
// from the demo company (A) at ₹1,500 a bag. A sees B's order, makes its sales order from it (50 kg at ₹60), delivers and bills
// ₹3,000 + GST 5 % = ₹3,150. The bill lands in B's books waiting for B's Accounts; B's store receives the bags, then B posts it
// against its order (2 BAG at ₹1,500) and the two books agree. A part payment shows as a difference until A records it; a bill B
// turns down is listed. Staff transfers left A owing B ₹1,13,077 of gratuity and B owing A ₹4,000 of advances: each side records
// its settlement in its own books. Figures by hand.
const { check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || (r.errors && r.errors[0] && r.errors[0].message) || '';
const msg = r => JSON.stringify(r.errors || r);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'admin@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Omana Owner', 'omana@demo.in', ['OWNER']);
const acc = addUser(dt, 'Arun Accounts', 'arun@demo.in', ['ACC_MGR']);
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const cashier = addUser(dt, 'Cathy Cash', 'cathy@demo.in', ['CASHIER']);
const A = Store.all('mdm.company')[0];
const across = fn => Store.acrossCompanies(fn);
const jsum = (co, code, side) => across(() => { const led = Store.find('mdm.ledger', l => l.company_id === co && l.code === code)[0]; return Math.round(Store.find('fin.journal_line', l => l.ledger_id === led.id).reduce((s, l) => s + Number(l[side] || 0), 0) * 100) / 100; });
let r;

// ================= 0. the group: B added with its own people
check('dictionary dd-1.29: bills from group companies, group settlements, the sales order keeps the group order',
  Number(DT.DD_VERSION) >= 1.29 && !!Config.table('purchase.ic_bill') && !!Config.table('fin.ic_settlement') && Config.table('sales.sales_order').cols.some(c => c.n === 'ic_po_id'));
const B = Store.get('mdm.company', ok(api('companies.add', { legal_name: 'Kerala Spices LLP', trade_name: 'Kerala Spices', constitution: 'llp', pan: 'AAKFK1234L', state_code: '32', city: 'Kochi' }, sup), 'add').id);
ok(api('company.switch', { id: B.id }, dt), 'dt to B');
const mk = (name, login, roles) => { const x = ok(api('users.save', { name, login, roles }, dt), 'u ' + login); return signInAs(login, x.tempPin, '583920'); };
const supB = mk('Bala Admin', 'bala@spices.in', ['CLIENT_SUPER']), accB = mk('Babu Accounts', 'babu@spices.in', ['ACC_MGR']), acctB = mk('Bindu Accountant', 'bindu@spices.in', ['ACCOUNTANT']);
const pexB = mk('Biju Purchase', 'biju@spices.in', ['PURCHASE_EXEC']), storeB = mk('Benny Store', 'benny@spices.in', ['STOREKEEPER']);
const tB = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 5)[0].id;
const sugarB = ok(api('items.save', { name: 'Brown Sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: tB, rate: 70, conversions: [{ uom: 'BAG', factor: 25 }], purchase_uom: 'BAG' }, dt), 'item B').item;
ok(api('items.verifyTax', { id: sugarB.id, version: Store.get('mdm.item', sugarB.id).version }, accB), 'tax B');
const vendA = ok(api('parties.save', party({ name: 'Demo Traders', phone: '9847000111', customer: false, vendor: true }), pexB), 'vendor A in B').party;
ok(api('parties.verify', { id: vendA.id, version: Store.get('mdm.party', vendA.id).version }, accB), 'verify');
ok(api('company.switch', { id: A.id }, dt), 'dt to A');

// ================= 1. A's item, stock and the customer that stands for B
const sugarA = ok(api('items.save', { name: 'Brown sugar', base_uom: 'KGS', hsn_sac: '1701', kind: 'goods', tax_code_id: tB, rate: 62 }, dt), 'item A').item;
ok(api('items.verifyTax', { id: sugarA.id, version: Store.get('mdm.item', sugarA.id).version }, acc), 'tax A');
ok(api('items.opening', { id: sugarA.id, qty: 200, unit_cost: 40 }, dt), 'opening');
const custB = ok(api('parties.save', party({ name: 'Kerala Spices LLP', gstin: '32AAKFK1234L1Z5', phone: '9847000222' }), sales), 'customer B in A').party;
const terms = ok(api('parties.get', {}, acc), 'lk').terms, t30 = terms.find(t => t.name === '30 days').id;
ok(editParty(acc, custB.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');

// ================= 2. linking on Group companies
r = api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: A.id }, owner);
check('a group entity cannot be linked to this company itself', !r.ok && /another company/.test(err(r)), err(r));
const gA = ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: B.id }, owner), 'link in A');
check('the Group companies page lists the other companies to link to', gA.companies.some(c => c.id === B.id) && gA.entities.find(e => e.name === 'Kerala Spices LLP').company_ref_id === B.id);
r = api('groups.save', { name: 'Kerala Spices again', relation: 'sister_concern', legal_form: 'llp', common_control: 'Same partners', company_ref_id: B.id }, owner);
check('only one group entity per company here', !r.ok && /already linked to that company/.test(err(r)), err(r));
check('A sees no order from B yet: B has not linked A', ok(api('ic.orders', {}, sales), 'orders').rows.length === 0);
ok(api('groups.save', { name: 'Demo Traders', relation: 'holding', legal_form: 'company', holding_pct: 60, party_id: vendA.id, company_ref_id: A.id }, supB), 'link in B');

// ================= 3. B orders from A
const po = approvedPo(ok(api('po.save', { vendorPartyId: vendA.id, lines: [{ item_id: sugarB.id, qty: 2, uom: 'BAG', rate: 1500 }], submit: true }, pexB), 'po').order, pexB);
check('B\'s order: 2 BAG at ₹1,500, approved', po.status === 'approved' && po.taxable === 3000, [po.status, po.taxable]);
let io = ok(api('ic.orders', {}, sales), 'orders').rows;
check('A sees B\'s order under Orders from group companies', io.length === 1 && io[0].no === po.no && io[0].company === 'Kerala Spices' && io[0].lines[0].qty === 2 && io[0].lines[0].uom === 'BAG' && !io[0].order, io);
r = api('ic.makeOrder', { poId: po.id }, sales);
const so = ok(r, 'make order').order;
check('the sales order is made from it: our Brown sugar (same name), 50 KGS at ₹60, B\'s order number kept', so.lines.length === 1 && so.lines[0].item_id === sugarA.id && so.lines[0].qty === 50 && so.lines[0].uom === 'KGS' && so.lines[0].net_rate === 60 && so.po === po.no && so.taxable === 3000, so.lines);
check('it keeps the group order and shows where it came from', Store.get('sales.sales_order', so.id).ic_po_id === po.id && so.ic && so.ic.poNo === po.no && so.ic.company === 'Kerala Spices', so.ic);
r = api('ic.makeOrder', { poId: po.id }, sales);
check('a second sales order from the same group order is refused', !r.ok && /already made/.test(msg(r)), msg(r));
check('the order now shows its sales order', ok(api('ic.orders', {}, sales), 'o').rows[0].order.no === so.no);
r = api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === custB.id)[0].id, icPoId: po.id, lines: [{ item_id: sugarA.id, qty: 5 }] }, sales);
check('a page cannot link another order to the same group order', !r.ok && /already made/.test(msg(r)), msg(r));

// ================= 4. A confirms, delivers and bills
ok(api('orders.confirm', { id: so.id }, sales), 'confirm');
const sol = Store.find('sales.so_line', l => l.sales_order_id === so.id)[0];
ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: sol.id, qty: 50 }] }, store), 'deliver');
const inv = ok(api('invoices.create', { orderId: so.id }, sales), 'invoice');
check('A\'s bill: ₹3,000 + GST ₹150 = ₹3,150', inv.taxable === 3000 && inv.total === 3150, [inv.taxable, inv.total]);
const ib = across(() => Store.find('purchase.ic_bill', x => x.invoice_id === inv.id)[0]);
check('the bill lands in B\'s books, waiting, against B\'s order', !!ib && ib.company_id === B.id && ib.status === 'waiting' && ib.purchase_order_id === po.id && ib.vendor_party_id === vendA.id && Number(ib.total_value) === 3150 && !ib.problem, ib);
const ibl = JSON.parse(ib.lines)[0];
check('its line is B\'s Brown Sugar, 50 KGS at ₹60', ibl.item_id === sugarB.id && ibl.qty === 50 && ibl.rate === 60, ibl);
check('B\'s Accounts is told', across(() => Store.find('wf.notification', n => n.company_id === B.id && /Bill .* from /.test(n.body) && n.link === 'pbills')).length >= 1);
check('A\'s bill shows it waiting there', ok(api('invoices.get', { id: inv.id }, sales), 'inv').ic.status === 'waiting');
check('A cannot see B\'s bills from group companies', ok(api('ic.bills', {}, acc), 'A bills').rows.length === 0);

// balances before B posts
let bal = ok(api('ic.balances', {}, acc), 'bal').rows.find(x => x.id === B.id);
check('A\'s group balances: B owes ₹3,150 in our books, nothing yet in theirs; the difference is our bill not posted there',
  bal.trade.ourNet === 3150 && bal.trade.theirNet === 0 && bal.trade.diff === 3150 && bal.trade.items.length === 1 && bal.trade.items[0].kind === 'ours_open' && bal.trade.unexplained === 0, bal.trade);

// ================= 5. B receives and posts
let bl = ok(api('ic.bills', {}, acctB), 'B bills');
check('B\'s Accounts sees the bill: from the demo company, against its order, Brown Sugar 50 KGS', bl.canPost && bl.rows.length === 1 && bl.rows[0].po.no === po.no && bl.rows[0].lines[0].item === 'Brown Sugar' && bl.rows[0].lines[0].qty === 50, bl.rows[0]);
r = api('ic.post', { id: ib.id, version: ib.version }, acctB);
check('it cannot be posted before the goods are received', !r.ok && /once the goods are received/.test(err(r)), err(r));
const pol = Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0];
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: pol.id, qty: 2 }] }, storeB), 'grn');
r = api('ic.post', { id: ib.id, version: ib.version }, acctB);
const posted = ok(r, 'post');
check('posted as B\'s supplier bill: 2 BAG at ₹1,500, ₹3,150, matched', posted.bill.status === 'posted' && posted.bill.total === 3150 && posted.bill.lines[0].qty === 2 && posted.bill.lines[0].rate === 1500 && posted.bill.vendorNo === inv.no, posted.bill);
check('the bill from the group company is marked posted with it', posted.row.status === 'posted' && posted.row.bill.no === posted.bill.no);
r = api('ic.post', { id: ib.id }, acctB);
check('it cannot be posted twice', !r.ok && /is posted/.test(msg(r)), msg(r));
check('A\'s bill shows it posted there', (i => i.status === 'posted' && i.billStatus === 'posted' && i.billNo === posted.bill.no)(ok(api('invoices.get', { id: inv.id }, sales), 'inv').ic));
bal = ok(api('ic.balances', {}, acc), 'bal').rows.find(x => x.id === B.id);
check('now both books agree: ₹3,150 owed by B', bal.trade.ourNet === 3150 && bal.trade.theirNet === 3150 && bal.trade.diff === 0 && !bal.trade.items.length, bal.trade);

// ================= 6. payments on each side
ok(api('payments.create', { partyId: vendA.id, amount: 1000, mode: 'neft_rtgs', instrument_no: 'UTR-55' }, accB), 'B pays');
bal = ok(api('ic.balances', {}, acc), 'bal').rows.find(x => x.id === B.id);
check('B paid ₹1,000 that A has not recorded: the ₹1,000 difference is explained by B\'s payment waiting in A\'s books (Drop 8.6.6)', bal.trade.ourNet === 3150 && bal.trade.theirNet === 2150 && bal.trade.diff === 1000 && bal.trade.items.length === 1 && bal.trade.items[0].note === 'payment' && bal.trade.unexplained === 0, bal.trade);
ok(api('receipts.create', { partyId: custB.id, amount: 1000, mode: 'neft_rtgs', instrument_no: 'UTR-55' }, cashier), 'A receives');
bal = ok(api('ic.balances', {}, acc), 'bal').rows.find(x => x.id === B.id);
check('A records it by hand with the same reference: linked to B\'s payment, ₹2,150 in both books, nothing left to explain', bal.trade.ourNet === 2150 && bal.trade.theirNet === 2150 && bal.trade.diff === 0 && !bal.trade.items.length, bal.trade);

// ================= 7. a bill B turns down
const so2 = ok(api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === custB.id)[0].id, lines: [{ item_id: sugarA.id, qty: 10, price: 60 }] }, sales), 'so2').order;
ok(api('orders.confirm', { id: so2.id }, sales), 'confirm2');
ok(api('deliveries.create', { orderId: so2.id, lines: [{ soLineId: so2.lines[0].id, qty: 10 }] }, store), 'deliver2');
const inv2 = ok(api('invoices.create', { orderId: so2.id }, sales), 'invoice2');
const ib2 = across(() => Store.find('purchase.ic_bill', x => x.invoice_id === inv2.id)[0]);
check('a sale without B\'s order still reaches B, with no order to match yet', ib2.status === 'waiting' && !ib2.purchase_order_id && Number(ib2.total_value) === 630, ib2);
r = api('ic.post', { id: ib2.id }, acctB);
check('B must pick its order to post it', !r.ok && /Pick our order/.test(err(r)), err(r));
r = api('ic.decline', { id: ib2.id }, acctB);
check('turning it down needs a reason', !r.ok && /Say why/.test(err(r)));
const dcl = ok(api('ic.decline', { id: ib2.id, version: Store.get('purchase.ic_bill', ib2.id).version, reason: 'Not ordered' }, acctB), 'decline');
check('turned down: A is told', dcl.status === 'declined' && across(() => Store.find('wf.notification', n => n.company_id === A.id && /turned down bill/.test(n.body))).length >= 1);
check('A\'s bill shows it turned down with the reason', (i => i.status === 'declined' && i.reason === 'Not ordered')(ok(api('invoices.get', { id: inv2.id }, sales), 'inv2').ic));
bal = ok(api('ic.balances', {}, acc), 'bal').rows.find(x => x.id === B.id);
check('the turned-down bill explains the ₹630 difference', bal.trade.diff === 630 && bal.trade.items.length === 1 && bal.trade.items[0].status === 'declined' && bal.trade.unexplained === 0, bal.trade);
const balB = ok(api('ic.balances', {}, accB), 'balB').rows.find(x => x.id === A.id);
check('B\'s view is the mirror: it owes ₹2,150, A says ₹2,780', balB.trade.ourNet === -2150 && balB.trade.theirNet === -2780 && balB.trade.diff === 630 && balB.trade.items[0].kind === 'theirs_open' && balB.trade.items[0].effect === 630 && balB.trade.unexplained === 0, balB.trade);   // Drop 8.6.5: was −630 and 1,260 unexplained (wrong sign from the buyer's side)

// ================= 8. staff transfers: what each owes, settled on each side
const sys = Jobs.sysUser(A.id);
Tx._raw('hr.separation', [{ id: Utilities.getUuid(), company_id: A.id, employee_id: '', kind: 'transfer', to_company_id: B.id, status: 'settled', carry_service: true, carry_loans: true,
  carried: JSON.stringify({ leave: [], loans: [{ kind: 'salary_advance', amount: 4000 }, { kind: 'recovery', amount: 3000 }], gratuity: { amount: 113077 } }), version: 1, created_at: new Date() }]);
Store.forget && Store.forget('hr.separation');
bal = ok(api('ic.balances', {}, acc), 'bal').rows.find(x => x.id === B.id);
check('A owes B the gratuity ₹1,13,077; B owes A the advance ₹4,000 (a recovery carries no money)', bal.group.weOwe === 113077 && bal.group.theyOwe === 4000 && bal.group.net === -109077 && bal.group.theirNet === -109077, bal.group);
const bankA = ok(api('ic.balances', {}, acc), 'b').banks[0].id;
r = api('ic.settle', { companyId: B.id, direction: 'paid', amount: 120000, bankAccountId: bankA, reference: 'UTR-91', date: dtYmd_(new Date()) }, acc);
check('paying more than we owe is refused', !r.ok && /We owe them ₹1,13,077/.test(err(r)), err(r));
r = api('ic.settle', { companyId: B.id, direction: 'paid', amount: 113077, bankAccountId: bankA, date: dtYmd_(new Date()) }, acc);
check('a bank reference is needed', !r.ok && /reference/.test(err(r)));
const before2450 = jsum(A.id, '2450', 'debit');
bal = ok(api('ic.settle', { companyId: B.id, direction: 'paid', amount: 113077, bankAccountId: bankA, reference: 'UTR-91', date: dtYmd_(new Date()) }, acc), 'settle').rows.find(x => x.id === B.id);
check('A paid it: Dr Due to group companies ₹1,13,077 / Cr bank', jsum(A.id, '2450', 'debit') - before2450 === 113077);
check('in A\'s books we now owe nothing; B has not recorded the receipt yet', bal.group.weOwe === 0 && bal.group.net === 4000 && bal.group.theirNet === -109077, bal.group);
check('B\'s Accounts is told to record it', across(() => Store.find('wf.notification', n => n.company_id === B.id && /paid you ₹1,13,077/.test(n.body))).length >= 1);
const bankB = ok(api('ic.balances', {}, accB), 'b').banks[0].id;
let gB = ok(api('ic.settle', { companyId: A.id, direction: 'received', amount: 113077, bankAccountId: bankB, reference: 'UTR-91', date: dtYmd_(new Date()) }, accB), 'B records').rows.find(x => x.id === A.id).group;
check('B records the receipt: Dr bank / Cr Due from group companies; both books say B owes A ₹4,000', gB.theyOwe === 0 && gB.weOwe === 4000 && gB.net === -4000 && gB.theirNet === -4000 && jsum(B.id, '1470', 'credit') === 113077, gB);
gB = ok(api('ic.settle', { companyId: A.id, direction: 'paid', amount: 4000, bankAccountId: bankB, reference: 'UTR-92', date: dtYmd_(new Date()) }, accB), 'B pays').rows.find(x => x.id === A.id).group;
bal = ok(api('ic.settle', { companyId: B.id, direction: 'received', amount: 4000, bankAccountId: bankA, reference: 'UTR-92', date: dtYmd_(new Date()) }, acc), 'A records').rows.find(x => x.id === B.id);
check('all settled: nothing owed either way, four settlements listed', bal.group.weOwe === 0 && bal.group.theyOwe === 0 && bal.group.net === 0 && bal.group.theirNet === 0 && bal.group.settlements.length === 4, bal.group);
r = api('ic.settle', { companyId: B.id, direction: 'received', amount: 1, bankAccountId: bankA, reference: 'X' }, acc);
check('nothing more can be recorded as received', !r.ok && /They owe us ₹0/.test(err(r)), err(r));
check('a sales executive has no group balances', !api('ic.balances', {}, sales).ok);
check('the Group balances tile is there for Accounts', ok(api('me', {}, acc), 'me').tiles.some(t => t.a === 'group_balances'));
check('every journal balances in both companies', across(() => Store.all('fin.journal_entry').every(je => { const ls = Store.find('fin.journal_line', l => l.journal_entry_id === je.id); return Math.abs(ls.reduce((s, l) => s + Number(l.debit || 0) - Number(l.credit || 0), 0)) < 0.005; })));
done();
