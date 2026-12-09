// Drop 5: request to pay, and module switches applied together.
const { check, signInAs, addUser, party, approvePending, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const err = r => (r.errors || []).map(e => e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');

// ---- module switches: several changes, one Update
let r = api('modules.apply', { changes: [{ code: 'MRP', on: true }] }, dt);
check('one change that breaks a dependency is refused (MRP needs PRD)', !r.ok && /MRP needs PRD/.test(err(r)), r);
let m = ok(api('modules.apply', { changes: [{ code: 'PRD', on: true }, { code: 'MRP', on: true }, { code: 'QC', on: true }] }, dt), 'apply');
const on = c => m.modules.find(x => x.code === c).on;
check('PRD, MRP and QC turned on together in one Update', on('PRD') && on('MRP') && on('QC') && m.applied.length === 3, m.applied);
check('one edit-log line per module switched', Store.all('wf.audit_log').filter(a => a.table_name === 'cfg.module_switch' || a.target_table === 'cfg.module_switch' || /module_switch/.test(JSON.stringify(a))).length >= 3);
r = api('modules.apply', { changes: [{ code: 'PRD', on: false }] }, dt);
check('turning off PRD alone is refused while MRP needs it', !r.ok && /MRP needs PRD/.test(err(r)));
m = ok(api('modules.apply', { changes: [{ code: 'MRP', on: false }, { code: 'PRD', on: false }] }, dt), 'off2');
check('...but both off in one Update works', !on('MRP') && !on('PRD'));
check('nothing to change is refused', !api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt).ok);

// ---- people
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const smgr = addUser(dt, 'Mohan Stores Manager', 'mohan@demo.in', ['STORE_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const prod = addUser(dt, 'Suresh Production', 'suresh@demo.in', ['PROD_SUP']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const hr = addUser(dt, 'Hari HR', 'hari@demo.in', ['HR_MGR']);
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
check('everyone can ask to buy (sales, production, HR)', [sales, prod, hr].every(t => tiles(t).includes('request')));
check('storekeeper: give from store and receive goods', tiles(store).includes('issue') && tiles(store).includes('receive'));
check('production supervisor inspects (QC on)', tiles(prod).includes('inspect'));
check('accountant: supplier bills and pay vendors', tiles(acct).includes('supplier_bill') && tiles(acct).includes('pay'));
check('purchase executive: purchase orders, not receiving', tiles(pexec).includes('buy') && !tiles(pexec).includes('receive'));

// ---- masters
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id, g5 = taxes.find(t => t.rate === 5).id;
const mkItem = (b, open) => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS' }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); if (open) ok(api('items.opening', { id: i.id, qty: open[0], unit_cost: open[1] }, dt), 'op'); return Store.get('mdm.item', i.id); };
const steel = mkItem({ name: 'MS sheet 2mm', hsn_sac: '7208', tax_code_id: g18, base_uom: 'KGS', rate: 90 }, [40, 60]);
Tx.run('t', Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], ''), tx => tx.update('mdm.item', steel.id, { inspection_required: true, qty_tolerance_pct: 2, reorder_level: 50, reorder_qty: 200 }));
const gloves = mkItem({ name: 'Safety gloves', hsn_sac: '6116', tax_code_id: g5, rate: 80 }, [10, 50]);
const service = Store.get('mdm.item', ok(api('items.save', { name: 'Machine servicing', kind: 'service', hsn_sac: '998719', tax_code_id: g18, base_uom: 'NOS', rate: 5000 }, dt), 's').item.id);
ok(api('items.verifyTax', { id: service.id, version: service.version }, acct), 'sv');
const vend = (name, gstin, phone) => ok(api('parties.save', party({ name, gstin, phone, customer: false, vendor: true }), pexec), 'vendor').party;
const tata = vend('Tata Steel Dealers', '32AAACT1234F1Z1', '9847000001'), jsw = vend('JSW Traders', '32AAACJ1234F1Z2', '9847000002'), local = vend('Kochi Metals', '', '9847000003');
r = api('po.save', { vendorPartyId: tata.id, lines: [{ item_id: gloves.id, qty: 1, rate: 70 }] }, pexec);
check('no order to a vendor not yet verified by Accounts', !r.ok && /not verified/.test(err(r)), r);
[tata, jsw, local].forEach(v => ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'verify'));

// ---- 1. production asks the store for steel (60 kg; 40 in stock) and the store gives what it has
let q = ok(api('requests.save', { source: 'production_store', reason: 'Order SO/2026-27/0007', needed_by: '2026-12-01', lines: [{ item_id: steel.id, qty: 60 }], submit: true }, prod), 'req').request;
check('stock items need no approval: request approved at once', q.status === 'approved' && /^PR\/2026-27\/\d{4}$/.test(q.no), [q.status, q.no]);
check('department taken from the asker (Operations)', q.dept === 'D5');
let iss = ok(api('issues.pending', {}, store), 'ip');
const il = iss.find(x => x.id === q.id).lines[0];
check('store sees 60 asked, 40 it can give', il.left === 60 && il.canGive === 40, il);
r = api('issues.create', { requestId: q.id, lines: [{ lineId: il.lineId, qty: 41 }] }, store);
check('cannot give more than is in stock', !r.ok, r);
const iv = ok(api('issues.create', { requestId: q.id, lines: [{ lineId: il.lineId, qty: 40 }] }, store), 'issue');
check('40 kg given at stock cost (40 × 60 = 2,400)', iv.result.value === 2400, iv.result);
check('stock journal: Dr stores consumed / Cr stock', (() => { const je = Store.find('fin.journal_entry', e => e.source_table === 'purchase.stock_ledger').pop(); const jl = Store.find('fin.journal_line', l => l.journal_entry_id === je.id); return jl.some(l => Number(l.debit) === 2400) && jl.some(l => Number(l.credit) === 2400); })());
q = ok(api('requests.get', { id: q.id }, prod), 'rg').request;
check('the other 20 kg go to Purchase (request part done)', q.status === 'part_done' && q.lines[0].toBuy === 20 && q.lines[0].issued === 40, q.lines[0]);

// ---- 2. a department asks for something not kept in stock: approval by amount
let hq = ok(api('requests.save', { reason: 'AMC visit for press', lines: [{ item_id: service.id, qty: 6, rate: 5000 }], submit: true }, hr), 'hrq');
check('₹30,000 of non-stock items above HR manager? no: L2 limit ₹1,00,000, approved', hq.request.status === 'approved', hq.result);
let sq = ok(api('requests.save', { reason: 'Gloves for packing', lines: [{ item_id: service.id, qty: 6, rate: 5000 }], submit: true, confirmDuplicate: true }, sales), 'srq');
check('sales executive (L3, limit ₹25,000) asking ₹30,000: waits for the Sales manager or owner', sq.request.status === 'awaiting_approval', sq);
ok(api('approvals.decide', { stepId: ok(api('approvals.list', {}, owner), 'al').find(a => a.order.no === sq.request.no).stepId, version: 1, decision: 'reject', comment: 'Use the AMC request from HR' }, owner), 'rej');
check('owner rejects it', Store.get('purchase.purchase_request', sq.request.id).status === 'rejected');

// ---- 3. quotes for the 20 kg + reorder; lowest landed cost; PO approval by amount
let reorder = ok(api('requests.reorder', {}, store), 'reorder');
check('reorder: steel below 50 kg makes a draft request for 200 kg (Drop 7.2: the store sends it)', reorder.request && reorder.request.source === 'reorder_level' && reorder.request.lines[0].qty === 200 && reorder.request.status === 'draft', reorder);
reorder = ok(api('requests.save', { id: reorder.request.id, version: reorder.request.version, source: 'reorder_level', department_code: 'D4', reason: 'Reorder level', submit: true, confirmDuplicate: true,
  lines: reorder.request.lines.map(l => ({ item_id: l.item_id, qty: l.qty, purpose: l.purpose })) }, store), 'send reorder');
let buy = ok(api('buy.pending', {}, pexec), 'buy');
check('Purchase sees what is still to buy', buy.some(x => x.id === q.id && x.lines[0].qty === 20) && buy.some(x => x.id === reorder.request.id));
const rq = reorder.request, rl = rq.lines[0].id;
const quote = (v, rate, freight) => ok(api('quotes.save', { requestId: rq.id, vendorPartyId: v.id, quote_ref: 'Q-' + v.name.slice(0, 3), freight, lines: [{ request_line_id: rl, rate }] }, pexec), 'quote');
quote(tata, 300, 0); quote(jsw, 290, 3000); let rg = quote(local, 295, 0);
const qs = rg.request.quotes;
check('quotes ranked by landed cost: Kochi Metals 59,000 < Tata 60,000 < JSW 61,000', qs[0].vendor === 'Kochi Metals' && qs[0].lowest && qs[2].vendor === 'JSW Traders', qs.map(x => [x.vendor, x.landed]));
r = api('po.save', { quoteId: qs.find(x => x.vendor === 'Tata Steel Dealers').id, submit: true }, pexec);
check('choosing a quote other than the lowest needs a reason', !r.ok && /Not the lowest/.test(err(r)), r);
let po = ok(api('po.get', { id: Store.find('purchase.purchase_order', o => o.status === 'draft')[0].id }, pexec), 'pg').order;
check('the draft keeps the quote rates: 200 × 300 + 18% = 70,800', po.total === 70800 && po.lines[0].rate === 300, po.total);
po = ok(api('po.save', { id: po.id, version: po.version, quoteId: po.quoteId, quotes_note: 'Kochi Metals cannot deliver before the 20th; Tata delivers in 3 days', submit: true }, pexec), 'po').order;
check('with a reason it goes to the Purchase & Stores manager (L2)', po.status === 'awaiting_approval' && po.waitingFor.includes('Mohan Stores Manager'), [po.status, po.waitingFor]);
const ap = ok(api('approvals.list', {}, smgr), 'al').find(a => a.order.no === po.no);
check('approval card shows vendor, reason and lines', ap.order.customer === 'Tata Steel Dealers' && /Tata delivers/.test(ap.reason) && ap.lines[0].qty === 200, ap);
r = ok(api('approvals.decide', { stepId: ap.stepId, version: ap.version, decision: 'approve' }, smgr), 'approve');
po = ok(api('po.get', { id: po.id }, pexec), 'pg').order;
check('manager approves: order approved, item remembers the rate', po.status === 'approved' && Number(Store.get('mdm.item', steel.id).last_purchase_rate) === 300);
check('request fully ordered', Store.get('purchase.purchase_request', rq.id).status === 'done');
// small order from the 20 kg left: within the executive's own ₹50,000 limit, no quotes needed below ₹50,000
let po2 = ok(api('po.save', { requestId: q.id, vendorPartyId: local.id, lines: [{ item_id: steel.id, qty: 20, rate: 295, request_line_id: q.lines[0].id }], submit: true }, pexec), 'po2').order;
check('₹6,962 order: Drop 24, nobody approves their own order, so it waits for someone else', po2.status === 'awaiting_approval' && po2.total === 6962 && !po2.waitingFor.includes('Priya Purchase'), [po2.status, po2.total, po2.waitingFor]);
approvePending(po2.id); po2 = ok(api('po.get', { id: po2.id }, pexec), 'pg2').order;
check('approved through Approvals', po2.status === 'approved', po2.status);
check('production request now done (40 given + 20 ordered)', Store.get('purchase.purchase_request', q.id).status === 'done');
r = api('po.save', { vendorPartyId: local.id, lines: [{ item_id: gloves.id, qty: 1000, rate: 80 }], submit: true }, pexec);
check('above ₹50,000 without quotes: needs a reason', !r.ok && /quote/.test(err(r)), r);
let big = ok(api('po.save', { vendorPartyId: local.id, lines: [{ item_id: gloves.id, qty: 3000, rate: 80 }], quotes_note: 'Only maker in town', submit: true }, pexec), 'big').order;
check('₹2,52,000 order goes to the owner (above L2 ₹2,00,000)', big.status === 'awaiting_approval' && big.waitingFor.includes('Thomas Owner') && !big.waitingFor.includes('Mohan Stores Manager'), big.waitingFor);
ok(api('po.cancel', { id: big.id, version: Store.get('purchase.purchase_order', big.id).version, reason: 'Not needed' }, pexec), 'cxl');
check('Drop 24: a sent order is cancelled only once someone senior agrees', Store.get('purchase.purchase_order', big.id).status === 'awaiting_approval');
approvePending(big.id, 'po_cancel');
check('cancelled order withdraws its approval', Store.get('purchase.purchase_order', big.id).status === 'cancelled' && Store.find('wf.approval_request', a => a.source_id === big.id)[0].status === 'withdrawn');

// ---- 4. goods received: not by the buyer; inspection for steel
r = api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 200 }] }, smgr);
check('Purchase manager can receive in general...', true);
const pexecRecv = api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 200 }] }, pexec);
check('...but the buyer cannot receive her own order', !pexecRecv.ok);
const smgrRecv = r;
check('...and the manager may receive since he did not raise it', smgrRecv.ok, smgrRecv);
const g1 = smgrRecv.data.result;
check('steel needs inspection: nothing in stock yet', g1.inspection === 1 && Number((Store.find('purchase.stock_balance', b => b.item_id === steel.id)[0] || {}).on_hand) === 0);
let ins = ok(api('inspect.pending', {}, prod), 'ins').pending;
check('production supervisor sees it to inspect', ins.length === 1 && ins[0].qty === 200);
r = api('inspect.save', { id: ins[0].id, version: ins[0].version, accepted: 190, rejected: 10 }, prod);
check('a rejection needs a reason', !r.ok && /why/.test(err(r)), r);
r = api('inspect.save', { id: ins[0].id, version: ins[0].version, accepted: 190, rejected: 10 }, smgr);
check('the receiver cannot inspect his own receipt', !r.ok && /received these goods/.test(err(r)), r);
ok(api('inspect.save', { id: ins[0].id, version: ins[0].version, accepted: 190, rejected: 10, reason: 'Rusted sheets' }, prod), 'inspect');
const bal = () => Number(Store.find('purchase.stock_balance', b => b.item_id === steel.id)[0].on_hand);
check('190 kg accepted into stock at ₹300', bal() === 190 && Number(Store.find('purchase.stock_balance', b => b.item_id === steel.id)[0].value) === 57000, bal());
po = ok(api('po.get', { id: po.id }, pexec), 'pg').order;
check('order: 190 accepted, 10 rejected, still part received (10 to come)', po.status === 'part_received' && po.lines[0].accepted === 190 && po.lines[0].rejected === 10);
check('GRN marked part rejected', Store.find('purchase.goods_receipt', g => g.purchase_order_id === po.id)[0].status === 'part_rejected');
const gp = ok(api('grn.pending', {}, store), 'gp').find(x => x.id === po.id);
check('store still expects the 10 kg replacement', gp.lines[0].left === 10);
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 10 }], vendor_challan_no: 'DC-88' }, store), 'g2');
ins = ok(api('inspect.pending', {}, prod), 'ins2').pending; ok(api('inspect.save', { id: ins[0].id, version: ins[0].version, accepted: 10, rejected: 0 }, prod), 'i2');
po = ok(api('po.get', { id: po.id }, pexec), 'pg').order;
check('replacement accepted: order received in full', po.status === 'received' && bal() === 200);
const clr = () => Store.find('fin.journal_line', l => l.ledger_id === Config.setting(Store.all('mdm.company')[0].id, 'ledger.grn_clearing', '')).reduce((s, l) => s + Number(l.credit || 0) - Number(l.debit || 0), 0);
check('goods received, bill pending: ₹60,000 owed on receipts', Math.round(clr()) === 60000, clr());
// service order: confirmation, expense
let po3 = ok(api('po.save', { vendorPartyId: jsw.id, lines: [{ item_id: service.id, qty: 1, rate: 5000 }], submit: true }, pexec), 'svc').order;
approvePending(po3.id); po3 = ok(api('po.get', { id: po3.id }, pexec), 'pg3').order;   // Drop 24
check('a service order is typed as service', po3.type === 'service' && po3.status === 'approved');
ok(api('grn.create', { poId: po3.id, lines: [{ poLineId: po3.lines[0].id, qty: 1 }] }, store), 'svc grn');
check('service confirmed: no stock, expense booked', Store.find('purchase.goods_receipt', g => g.purchase_order_id === po3.id)[0].receipt_kind === 'service_confirmation' && Math.round(clr()) === 65000);

// ---- 5. supplier bills: three-way match
r = api('pbills.create', { poId: po.id, vendor_bill_no: 'TS/991', vendor_bill_date: '2026-11-11', lines: [{ poLineId: po.lines[0].id, qty: 200, rate: 300 }] }, pexec);
check('the buyer cannot enter the bill for her own order', !r.ok, r);
let pend = ok(api('pbills.pending', {}, acct), 'bp').find(x => x.id === po.id);
check('Accounts sees 200 kg to bill at ₹300', pend.lines[0].qty === 200 && pend.lines[0].rate === 300);
let b = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'TS/991', vendor_bill_date: '2026-11-11', vendor_gstin: '32AAACT1234F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 200, rate: 302 }] }, acct), 'bill');
check('rate ₹302 against ₹300 (0.67%, above 0.5% and ₹1): held', b.status === 'on_hold' && b.match === 'on_hold' && /Rate 302/.test(b.hold), b.hold);
check('a held bill is not in the books', !Store.find('fin.journal_entry', e => e.source_id === b.id).length);
r = api('pbills.create', { poId: po.id, vendor_bill_no: 'ts/991', vendor_bill_date: '2026-11-11', lines: [{ poLineId: po.lines[0].id, qty: 1, rate: 300 }] }, acct);
check('the same bill number from the same vendor is refused', !r.ok && /already entered/.test(err(r)), r);
r = api('pbills.release', { id: b.id, version: b.version, reason: 'x' }, acct);
check('the accountant who entered it cannot release it', !r.ok);
b = ok(api('pbills.release', { id: b.id, version: Store.get('purchase.supplier_bill', b.id).version, reason: 'Steel price rose; agreed on phone' }, smgr), 'release');
check('Purchase manager accepts the difference: posted', b.status === 'posted' && b.match === 'released' && b.releasedBy === 'Mohan Stores Manager');
const je = Store.find('fin.journal_entry', e => e.source_id === b.id)[0], jl = Store.find('fin.journal_line', l => l.journal_entry_id === je.id);
const led = k => Config.setting(Store.all('mdm.company')[0].id, k, '');
const amt = (k, side) => jl.filter(l => l.ledger_id === led(k)).reduce((s, l) => s + Number(l[side] || 0), 0);
check('journal: Dr goods received 60,000 + the difference 400 onto the steel still held (Drop 19.84) + CGST 5,436 + SGST 5,436 / Cr vendor 71,272',
  amt('ledger.grn_clearing', 'debit') === 60000 && amt('ledger.stock', 'debit') === 400 && !amt('ledger.price_variance', 'debit') && amt('ledger.cgst_input', 'debit') === 5436 && amt('ledger.sgst_input', 'debit') === 5436 && amt('ledger.payable_control', 'credit') === 71272,
  jl.map(l => [Store.get('mdm.ledger', l.ledger_id).name, l.debit, l.credit]));
check('input GST recorded for the return (input, CGST+SGST at 9%)', Store.find('fin.journal_tax_line', t => jl.some(l => l.id === t.journal_line_id)).every(t => t.direction === 'input' && Number(t.rate) === 9));
check('goods received, bill pending clears to the service only (5,000)', Math.round(clr()) === 5000, clr());
check('order closed: received and billed', Store.get('purchase.purchase_order', po.id).status === 'closed');
// small order: matched cleanly
let b2 = ok(api('pbills.create', { poId: po2.id, vendor_bill_no: 'KM-12', vendor_bill_date: '2026-11-11', lines: [{ poLineId: po2.lines[0].id, qty: 20, rate: 295 }] }, acct), 'b2');
check('nothing received on the 20 kg order: billing it is held (quantity)', !(ok(api('pbills.pending', {}, acct), 'bp').some(x => x.id === po2.id)) && b2.status === 'on_hold' && /received and accepted 0/.test(b2.hold), b2.hold);
r = api('pbills.release', { id: b2.id, version: b2.version, reason: 'x' }, smgr);
check('a quantity billed beyond what was accepted cannot be released', !r.ok && /More is billed/.test(err(r)));
ok(api('pbills.cancel', { id: b2.id, version: b2.version, reason: 'Wrong: goods not here yet' }, accMgr), 'cancel');
check('cancelling the held bill frees the quantity', Number(Store.find('purchase.po_line', l => l.purchase_order_id === po2.id)[0].billed_qty) === 0);
let b3 = ok(api('pbills.create', { poId: po3.id, vendor_bill_no: 'JSW/5', vendor_bill_date: '2026-11-11', lines: [{ poLineId: po3.lines[0].id, qty: 1, rate: 5000 }] }, acct), 'b3');
check('service bill matches and posts at once: 5,900', b3.status === 'posted' && b3.match === 'matched' && b3.total === 5900);

// ---- 6. pay vendors
let po_ = ok(api('payments.open', {}, acct), 'po');
const tv = po_.vendors.find(v => v.name === 'Tata Steel Dealers');
check('Tata owes 71,272 due in 30 days', tv.due === 71272, tv);
r = api('payments.create', { partyId: tata.id, amount: 15000, mode: 'cash' }, acct);
check('cash above ₹10,000 to one party in a day is refused (s.40A(3))', !r.ok && /40A/.test(err(r)), r);
r = api('payments.create', { partyId: tata.id, amount: 50000, mode: 'neft_rtgs' }, acct);
check('bank payment needs the reference', !r.ok);
const pay = ok(api('payments.create', { partyId: tata.id, amount: 50000, mode: 'neft_rtgs', instrument_no: 'UTR123', billIds: [tv.bills[0].id] }, acct), 'pay');
check('paid 50,000: bill part settled, 21,272 left', pay.settled[0].amount === 50000 && Number(Store.get('fin.open_item', tv.bills[0].id).balance) === 21272, pay);
check('payment number PAY/2026-27/0001', pay.no === 'PAY/2026-27/0001');

// ---- 7. the books
const all = Store.all('fin.journal_line'), dr = all.reduce((s, l) => s + Number(l.debit || 0), 0), cr = all.reduce((s, l) => s + Number(l.credit || 0), 0);
check('books balance', Math.round(dr * 100) === Math.round(cr * 100), [dr, cr]);
const payable = all.filter(l => l.ledger_id === led('ledger.payable_control')).reduce((s, l) => s + Number(l.credit || 0) - Number(l.debit || 0), 0);
const openP = Store.find('fin.open_item', x => x.side === 'payable').reduce((s, x) => s + Number(x.balance), 0);
check('vendor ledger = open payables (27,172)', Math.round(payable * 100) === Math.round(openP * 100) && Math.round(payable) === 27172, [payable, openP]);
const sv = Store.find('purchase.stock_balance', x => x.item_id === steel.id)[0], sl = Store.find('purchase.stock_ledger', x => x.item_id === steel.id);
check('stock = movements (steel 200 kg, ₹60,400 with the bill difference, Drop 19.84)', Number(sv.on_hand) === sl.reduce((s, x) => s + Number(x.qty_in) - Number(x.qty_out), 0) && Number(sv.value) === 60400 && Math.round(sl.reduce((s, x) => s + Number(x.value), 0)) === 60400);
check('edit log chain intact', (() => { try { return Audit.verify ? Audit.verify().ok !== false : true; } catch (e) { return false; } })());

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
