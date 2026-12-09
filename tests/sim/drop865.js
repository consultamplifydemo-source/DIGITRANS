// Drop 8.6.5: credit and debit notes between group companies. The set-up of drop863 (A bills B 50 kg of brown sugar, 2 BAG, Rs 3,150; B posts it),
// then A's credit note (Rs 2 a kg off), B's debit note sending back 1 BAG, and a note turned down. Each side takes the other's note in and
// posts it in its own books; Group balances explain what is posted on one side only. Figures by hand.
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
const gA = ok(api('groups.save', { name: 'Kerala Spices LLP', relation: 'subsidiary', legal_form: 'llp', pan: 'AAKFK1234L', holding_pct: 60, party_id: custB.id, company_ref_id: B.id }, owner), 'link in A');
r = api('groups.save', { name: 'Kerala Spices again', relation: 'sister_concern', legal_form: 'llp', common_control: 'Same partners', company_ref_id: B.id }, owner);
ok(api('groups.save', { name: 'Demo Traders', relation: 'holding', legal_form: 'company', holding_pct: 60, party_id: vendA.id, company_ref_id: A.id }, supB), 'link in B');

// ================= 3. B orders from A
const po = approvedPo(ok(api('po.save', { vendorPartyId: vendA.id, lines: [{ item_id: sugarB.id, qty: 2, uom: 'BAG', rate: 1500 }], submit: true }, pexB), 'po').order, pexB);
let io = ok(api('ic.orders', {}, sales), 'orders').rows;
r = api('ic.makeOrder', { poId: po.id }, sales);
const so = ok(r, 'make order').order;
r = api('ic.makeOrder', { poId: po.id }, sales);
r = api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === custB.id)[0].id, icPoId: po.id, lines: [{ item_id: sugarA.id, qty: 5 }] }, sales);

// ================= 4. A confirms, delivers and bills
ok(api('orders.confirm', { id: so.id }, sales), 'confirm');
const sol = Store.find('sales.so_line', l => l.sales_order_id === so.id)[0];
ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: sol.id, qty: 50 }] }, store), 'deliver');
const inv = ok(api('invoices.create', { orderId: so.id }, sales), 'invoice');
const ib = across(() => Store.find('purchase.ic_bill', x => x.invoice_id === inv.id)[0]);
const ibl = JSON.parse(ib.lines)[0];

let bal = ok(api('ic.balances', {}, acc), 'bal').rows.find(x => x.id === B.id);

// ================= 5. B receives and posts
let bl = ok(api('ic.bills', {}, acctB), 'B bills');
r = api('ic.post', { id: ib.id, version: ib.version }, acctB);
const pol = Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0];
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: pol.id, qty: 2 }] }, storeB), 'grn');
r = api('ic.post', { id: ib.id, version: ib.version }, acctB);
const posted = ok(r, 'post');
r = api('ic.post', { id: ib.id }, acctB);
bal = ok(api('ic.balances', {}, acc), 'bal').rows.find(x => x.id === B.id);
// ================= Drop 8.6.5
check('dictionary dd-1.35: notes from group companies; our notes keep the one they came from',
  Number(DT.DD_VERSION) >= 1.35 && !!Config.table('fin.ic_note') && Config.table('purchase.debit_note').cols.some(c => c.n === 'ic_note_id') && Config.table('sales.credit_note').cols.some(c => c.n === 'ic_note_id'));
const icNotes = co => across(() => Store.find('fin.ic_note', n => n.company_id === co));
const icNote = id => across(() => Store.get('fin.ic_note', id));
const balOf = (tok, other) => ok(api('ic.balances', {}, tok), 'bal').rows.find(x => x.id === other).trade;
const il = Store.find('sales.invoice_line', l => l.invoice_id === inv.id)[0];
const storeLocB = across(() => Store.find('mdm.location', l => l.company_id === B.id && l.location_type === 'store')[0]);
const storeLocA = Store.find('mdm.location', l => l.company_id === A.id && l.location_type === 'store')[0];
const notesTo = (co, re) => across(() => Store.find('wf.notification', n => n.company_id === co && re.test(n.body)));

// ---- the bill fix: seen from B, a bill on one side only was counted with the wrong sign
const fixed = ok(api('ic.balances', {}, accB), 'balB').rows.find(x => x.id === A.id).trade;
check('B\'s books agree with A\'s after B posted the bill', fixed.diff === 0 && fixed.unexplained === 0 && fixed.ourNet === -3150, fixed);

// ================= 1. A gives B ₹2 a kg off: credit note ₹100 + GST ₹5 = ₹105
const cn = ok(api('credit.save', { invoice_id: inv.id, reason_kind: 'rate_difference', note: 'Agreed 58 a kg', lines: [{ invoiceLineId: il.id, qty: 50, rate: 2 }] }, sales), 'cn');
check('A\'s draft credit note: 50 KGS at ₹2 = ₹100 + GST ₹5', cn.taxable === 100 && cn.tax === 5 && cn.total === 105, [cn.taxable, cn.tax, cn.total]);
check('nothing crosses while it is a draft', icNotes(B.id).length === 0);
ok(api('credit.post', { id: cn.id, version: cn.version }, acc), 'post cn');
const nB = icNotes(B.id);
check('posting it puts a note in B\'s books, waiting', nB.length === 1 && nB[0].kind === 'credit_note' && nB[0].status === 'waiting' && nB[0].source_no === cn.no && nB[0].party_id === vendA.id && Number(nB[0].total_value) === 105 && !nB[0].problem, nB[0]);
const nl = JSON.parse(nB[0].lines)[0];
check('its line is B\'s Brown Sugar, 50 KGS at ₹2 off a kg', nl.item_id === sugarB.id && nl.qty === 50 && nl.rate === 2 && !nl.back, nl);
check('B\'s Accounts is told to take it in', notesTo(B.id, /Credit note .* from .*take it in/).some(n => n.link === 'debit_notes'));
check('A\'s credit note shows it sent to Kerala Spices, waiting', (i => !!i && i.to === 'Kerala Spices' && i.status === 'waiting')(ok(api('credit.get', { id: cn.id }, sales), 'cg').ic));
let t = balOf(acc, B.id);
check('A\'s balances: A says ₹3,045, B still ₹3,150; the ₹105 credit note not yet in B\'s books explains it', t.ourNet === 3045 && t.theirNet === 3150 && t.diff === -105 && t.items.length === 1 && t.items[0].kind === 'note_ours_open' && t.items[0].effect === -105 && t.unexplained === 0, t);
t = balOf(accB, A.id);
check('…and B\'s view agrees (−₹105, explained)', t.diff === -105 && t.items.length === 1 && t.items[0].kind === 'note_theirs_open' && t.unexplained === 0, t);

// B takes it in as a debit note against its supplier bill
const nv = ok(api('ic.notes', { kind: 'credit_note' }, acctB), 'notes B');
check('B sees it under Debit notes › From group companies, with the bill it reduces, and can take it in', nv.rows.length === 1 && nv.rows[0].canTake && nv.rows[0].doc.indexOf(inv.no) === 0 && nv.rows[0].lines[0].item === 'Brown Sugar', nv.rows[0]);
check('A sees no notes from B', ok(api('ic.notes', {}, acc), 'notes A').rows.length === 0);
const tk = ok(api('ic.noteTake', { id: nB[0].id, version: nB[0].version }, acctB), 'take');
const dn1 = tk.note;
check('taken in as B\'s draft debit note: 2 BAG at ₹50 off a bag = ₹100 + GST ₹5, their note number kept', dn1.status === 'draft' && dn1.kind === 'rate_difference' && dn1.lines[0].qty === 2 && dn1.lines[0].rate === 50 && dn1.taxable === 100 && dn1.total === 105 && dn1.vendorCn === cn.no, dn1);
check('the note is marked taken, and the debit note shows where it came from', tk.row.status === 'taken' && tk.row.ours.no === dn1.no && !!dn1.ic && dn1.ic.no === cn.no, [tk.row, dn1.ic]);
r = api('ic.noteTake', { id: nB[0].id }, acctB);
check('it cannot be taken in twice', !r.ok && /is taken/.test(msg(r)), msg(r));
r = api('debit.post', { id: dn1.id, version: dn1.version }, acctB);
check('the person who took it in cannot post it', !r.ok && /someone else/.test(msg(r)), msg(r));
ok(api('debit.post', { id: dn1.id, version: Store.get('purchase.debit_note', dn1.id).version }, accB), 'post dn1');
check('posted: the note is posted on both sides, and nothing is sent back to A', icNote(nB[0].id).status === 'posted' && icNotes(A.id).length === 0);
check('A is told', notesTo(A.id, /posted your credit note/).length >= 1);
check('A\'s credit note shows it posted there with B\'s debit note', (i => i.status === 'posted' && i.theirNo === dn1.no)(ok(api('credit.get', { id: cn.id }, sales), 'cg').ic));
t = balOf(acc, B.id);
check('both books agree again: ₹3,045', t.ourNet === 3045 && t.theirNet === 3045 && t.diff === 0 && !t.items.length, t);

// ================= 2. B sends back 1 BAG: debit note 1 BAG at ₹1,450 (₹1,500 less ₹50) + GST ₹72.50 = ₹1,522.50
const sbl = across(() => Store.find('purchase.bill_line', l => l.supplier_bill_id === posted.bill.id)[0]);
const dn2 = ok(api('debit.save', { supplier_bill_id: posted.bill.id, reason_kind: 'goods_return', note: 'Damp bag', lines: [{ poLineId: sbl.po_line_id, qty: 1, rate: 1450, return_stock: true, location_id: storeLocB.id }] }, pexB), 'dn2');
check('B\'s debit note: 1 BAG at ₹1,450 + GST ₹72.50 = ₹1,522.50', dn2.taxable === 1450 && dn2.total === 1522.5, [dn2.taxable, dn2.total]);
ok(api('debit.post', { id: dn2.id, version: dn2.version }, accB), 'post dn2');
const nA = icNotes(A.id);
check('posting it puts a note in A\'s books, waiting, goods coming back', nA.length === 1 && nA[0].kind === 'debit_note' && nA[0].status === 'waiting' && dtBool_(nA[0].goods_back) && nA[0].doc_id === inv.id, nA[0]);
const al = JSON.parse(nA[0].lines)[0];
check('…the line in A\'s stock unit: 25 KGS at ₹58', al.item_id === sugarA.id && al.qty === 25 && al.rate === 58 && al.back, al);
t = balOf(acc, B.id);
check('A\'s balances: B now says ₹1,522.50, A ₹3,045; B\'s debit note not yet here explains it', t.theirNet === 1522.5 && t.diff === 1522.5 && t.items.length === 1 && t.items[0].effect === 1522.5 && t.unexplained === 0, t);

// A takes it in: a credit note with goods awaited, counted in by the store, posted by Accounts
const tk2 = ok(api('ic.noteTake', { id: nA[0].id, version: nA[0].version }, sales), 'take A');
const cn2 = tk2.note;
check('A\'s draft credit note: goods return, 25 KGS at ₹58, goods awaited', cn2.kind === 'goods_return' && cn2.lines[0].qty === 25 && cn2.lines[0].rate === 58 && cn2.goods === 'awaited' && cn2.taxable === 1450 && cn2.total === 1522.5, cn2);
const onA = () => Store.find('purchase.stock_balance', b => b.item_id === sugarA.id).reduce((s, b) => s + Number(b.on_hand), 0);
const before = onA();
ok(api('credit.receive', { id: cn2.id, version: Store.get('sales.credit_note', cn2.id).version, lines: [{ lineId: cn2.lines[0].id, qty: 25, condition: 'good', location_id: storeLocA.id, hold: 'store' }] }, store), 'count in');
ok(api('credit.post', { id: cn2.id, version: Store.get('sales.credit_note', cn2.id).version }, acc), 'post cn2');
check('the 25 KGS are back in A\'s stock', onA() === before + 25, [before, onA()]);
check('the note is posted on both sides; nothing new goes to B', icNote(nA[0].id).status === 'posted' && icNotes(B.id).length === 1);
t = balOf(acc, B.id);
check('books agree: ₹1,522.50', t.ourNet === 1522.5 && t.theirNet === 1522.5 && t.diff === 0 && !t.items.length, t);

// ================= 3. a draft cancelled goes back to waiting; a note turned down
const cn3 = ok(api('credit.save', { invoice_id: inv.id, reason_kind: 'discount', note: 'Festival discount', lines: [{ invoiceLineId: il.id, qty: 25, rate: 1 }] }, sales), 'cn3');
ok(api('credit.post', { id: cn3.id, version: cn3.version }, acc), 'post cn3');
const n3 = icNotes(B.id).find(n => n.source_id === cn3.id);
const tk3 = ok(api('ic.noteTake', { id: n3.id, version: n3.version }, acctB), 'take 3');
check('a discount is taken in as a rate difference', tk3.note.kind === 'rate_difference');
ok(api('debit.cancel', { id: tk3.note.id, version: Store.get('purchase.debit_note', tk3.note.id).version, reason: 'Taken in by mistake' }, acctB), 'cancel draft');
check('cancelling our draft puts their note back to waiting', icNote(n3.id).status === 'waiting' && !icNote(n3.id).our_note_id);
r = api('ic.noteDecline', { id: n3.id }, acctB);
check('turning it down needs a reason', !r.ok && /Say why/.test(err(r)), err(r));
const dec = ok(api('ic.noteDecline', { id: n3.id, version: icNote(n3.id).version, reason: 'No festival discount was agreed' }, acctB), 'decline');
check('turned down with the reason; A is told', dec.status === 'declined' && notesTo(A.id, /turned down credit note .*No festival discount/).length >= 1);
check('A\'s credit note shows it turned down there', (i => i.status === 'declined' && /festival/.test(i.reason))(ok(api('credit.get', { id: cn3.id }, sales), 'cg3').ic));
t = balOf(acc, B.id);
check('the turned-down ₹26.26 (₹25 + CGST ₹0.63 + SGST ₹0.63) explains the difference', t.diff === -26.26 && t.items.length === 1 && t.items[0].status === 'declined' && t.items[0].effect === -26.26 && t.unexplained === 0, t);
check('one company cannot take in a note kept in another', !api('ic.noteTake', { id: nA[0].id }, acctB).ok);

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
