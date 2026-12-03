// Drop 22 task 7: the direct sales bill (Accounts product). Figures by hand, company and Sharma Traders in Kerala (32):
// 2 × ₹1,000 at 18 % → taxable 2,000, CGST 180, SGST 180, total 2,360; Dr Sharma 2,360 / Cr sales 2,000 / Cr CGST 180 / Cr SGST 180.
// With tax included, 2 × ₹1,180 gives the same. Chennai Stores (33): IGST 360. Credit limit ₹5,000: 5 × 1,180 = 5,900 is over. A goods-return credit note on the
// 2,360 tax-included bill posts at once: Cr Sharma 2,360, Dr CGST 180, Dr SGST 180, no stock.
// MRP ₹1,500 on the rack: ₹1,300 + 18 % = ₹1,534 is above it. 10 % off 2 × ₹1,000: taxable 1,800, CGST = SGST 162, total 2,124.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const msg = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const acc = addUser(dt, 'Meera Accounts Manager', 'meera22b@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju22b@demo.in', ['ACCOUNTANT']);
const biller = addUser(dt, 'Asha Billing', 'asha22b@demo.in', ['SALES_MGR']);
const G = '32AAACD1234E1Z5', accU = Auth.user(acc), today = dtYmd_(dtDay_());
const head = Store.find('mdm.branch', b => b.company_id === co)[0];
Tx.run('t', accU, tx => tx.update('mdm.branch', head.id, { gstin: G, branch_type: 'head_office', address_line1: 'KINFRA Park', city: 'Kochi', state_code: '32', pin_code: '682030' }));
const cu = (name, o, limit) => { const x = ok(api('parties.save', party(Object.assign({ name }, o)), biller), name).party; ok(editParty(acc, x.id, b => Object.assign(b.customer, { credit_limit: limit, credit_status: 'open' })), 'credit'); return { party: x, id: Store.find('mdm.customer', c => c.party_id === x.id)[0].id }; };
const sharma = cu('Sharma Traders', { gstin: '32ABCDE1234F1Z5', phone: '9847022101' }, 5000);
const chennai = cu('Chennai Stores', { gstin: '33ABCDE5678F1Z3', phone: '9847022102', state: '33', city: 'Chennai', pin: '600001' }, 900000);
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const rack = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Steel rack', hsn_sac: '7326', rate: 1000, mrp: 1500 }, dt), 'item').item;
ok(api('items.verifyTax', { id: rack.id, version: rack.version }, acct), 'verify');
const bill = (c, lines, extra, tok) => api('invoices.direct', Object.assign({ customerId: c.id, date: today, lines }, extra || {}), tok || biller);
const two = [{ itemId: rack.id, qty: 2, uom: 'NOS', rate: 1000, discount: 0 }];
const stockRows = () => Store.all('purchase.stock_ledger').length;
const led = key => Config.setting(co, key, '');
const jl = inv => Store.find('fin.journal_line', l => l.journal_entry_id === inv.journal_entry_id);
const amt = (lines, key, side) => lines.filter(l => l.ledger_id === led(key)).reduce((s, l) => s + Number(l[side] || 0), 0);

// ---- full system: stock is kept, so the direct bill is not offered
let r = bill(sharma, two);
check('full system: the direct bill is refused (stock is kept)', !r.ok && /bl.direct_stock/.test(msg(r)), msg(r));
r = bill(sharma, two, {}, dt);
check('full system: refused for the DigiTrans account too (the company keeps stock)', !r.ok && /bl.direct_stock/.test(msg(r)), msg(r));
check('full system: me says no direct bill, for the biller and the DigiTrans account', ok(api('me', {}, biller), 'me').directBill === false && ok(api('me', {}, dt), 'me').directBill === false);

// ---- Accounts product
ok(api('parts.apply', { product: 'accounts', reason: 'Accounts only' }, dt), 'accounts');
const s0 = stockRows();
check('accounts: me says the direct bill is offered, to the biller and the DigiTrans account', ok(api('me', {}, biller), 'me').directBill === true && ok(api('me', {}, dt), 'me').directBill === true);
r = bill(sharma, two);
check('accounts: the direct bill is made', r.ok, msg(r));
const b1 = r.ok ? r.data : {}, inv1 = Store.get('sales.invoice', b1.id) || {};
check('answer has the id and the number', !!b1.id && !!b1.no && b1.no === inv1.invoice_no, b1);
check('taxable 2,000, tax 360, total 2,360', Number(inv1.taxable_value) === 2000 && Number(inv1.tax_total) === 360 && Number(inv1.grand_total) === 2360, inv1);
check('no order, no delivery; issued tax invoice to Kerala', !inv1.sales_order_id && !String(inv1.delivery_ids || '').replace(/[\[\]"\s]/g, '') && inv1.status === 'issued' && inv1.invoice_type === 'tax_invoice' && String(inv1.place_of_supply) === '32', inv1);
const il1 = Store.find('sales.invoice_line', l => l.invoice_id === b1.id);
check('one line: 2 NOS at 1,000, CGST 180, SGST 180, HSN 7326', il1.length === 1 && Number(il1[0].qty) === 2 && Number(il1[0].rate) === 1000 && Number(il1[0].cgst) === 180 && Number(il1[0].sgst) === 180 && Number(il1[0].igst) === 0 && il1[0].hsn_sac === '7326' && !il1[0].so_line_id, il1);
const j1 = jl(inv1), recv = Store.find('fin.journal_line', l => l.journal_entry_id === inv1.journal_entry_id && Number(l.debit) > 0);
check('journal: Dr the customer 2,360', recv.length === 1 && Number(recv[0].debit) === 2360 && recv[0].party_id === sharma.party.id, recv);
check('journal: Cr sales 2,000, output CGST 180, output SGST 180', amt(j1, 'ledger.sales', 'credit') === 2000 && amt(j1, 'ledger.cgst_output', 'credit') === 180 && amt(j1, 'ledger.sgst_output', 'credit') === 180, j1.map(l => [l.ledger_id, l.debit, l.credit]));
const term = Store.get('mdm.payment_term', Store.get('mdm.customer', sharma.id).payment_term_id) || { days: 0 };
const oi1 = Store.find('fin.open_item', x => x.document_no === inv1.invoice_no && x.kind === 'invoice')[0] || {};
check('open item 2,360 due by the payment term', Number(oi1.amount) === 2360 && Number(oi1.balance) === 2360 && dtYmd_(oi1.due_date) === dtYmd_(dtAddDays_(dtDay_(), Number(term.days || 0))), [oi1.amount, oi1.due_date, term.days]);
check('the journal balances', Math.abs(j1.reduce((t, l) => t + Number(l.debit || 0) - Number(l.credit || 0), 0)) < 0.005);
check('no stock moved', stockRows() === s0, stockRows() - s0);
const got = api('invoices.get', { id: b1.id }, biller);
check('invoices.get reads it like any bill', got.ok && got.data.total === 2360 && got.data.lines.length === 1 && got.data.lines[0].cgst === 180, msg(got));
const g = api('gst.get', { period: today.slice(0, 7) }, acct);
check('GSTR-1 B2B lists it: 2,000 at 18 %, CGST 180', g.ok && g.data.r1.b2b.some(x => x.no === inv1.invoice_no && x.items[0].taxable === 2000 && x.items[0].cgst === 180), g.ok ? g.data.r1.b2b : msg(g));
ok(api('receipts.create', { partyId: sharma.party.id, amount: 2360, mode: 'neft_rtgs', instrument_no: 'UTR22B1', billIds: [oi1.id] }, acct), 'receipt');
const oi1b = Store.get('fin.open_item', oi1.id) || {};
check('a receipt of 2,360 settles it', Number(oi1b.balance) === 0 && oi1b.status === 'settled', [oi1b.balance, oi1b.status]);

// ---- tax included: 2 × 1,180 with GST in it
r = bill(sharma, [{ itemId: rack.id, qty: 2, uom: 'NOS', rate: 1180, discount: 0 }], { taxInclusive: true });
const inv2 = r.ok ? Store.get('sales.invoice', r.data.id) : {};
const il2 = r.ok ? Store.find('sales.invoice_line', l => l.invoice_id === r.data.id)[0] : {};
check('tax included 2,360: taxable 2,000, CGST 180, SGST 180, total 2,360', r.ok && Number(inv2.taxable_value) === 2000 && Number(il2.cgst) === 180 && Number(il2.sgst) === 180 && Number(inv2.grand_total) === 2360, r.ok ? inv2 : msg(r));

// ---- a goods-return credit note on a direct bill: posts at once (no goods awaited), no stock moves
const sCn = stockRows(), oi2 = Store.find('fin.open_item', x => x.document_no === inv2.invoice_no && x.kind === 'invoice')[0] || {};
const cnr = api('credit.save', { invoice_id: inv2.id, reason_kind: 'goods_return', note: 'Two racks came back', lines: [{ invoiceLineId: il2.id, qty: 2 }] }, biller);
const cnd = cnr.ok ? cnr.data : {};
check('credit note on a direct bill: no goods awaited, nothing to count in', cnr.ok && cnd.goods !== 'awaited' && Store.find('sales.credit_note_line', l => l.credit_note_id === cnd.id).every(l => !(l.return_stock === true || l.return_stock === 'TRUE' || l.return_stock === 'true')), cnr.ok ? cnd.goods : msg(cnr));
const cnp = cnr.ok ? api('credit.post', { id: cnd.id, version: cnd.version }, acc) : cnr;
check('the credit note posts', cnp.ok, msg(cnp));
const cnRow = Store.get('sales.credit_note', cnd.id) || {}, cje = Store.find('fin.journal_line', l => l.journal_entry_id === cnRow.journal_entry_id);
check('it credits the customer 2,360 and takes back output CGST 180 and SGST 180', Number(cnRow.total_value) === 2360 && cje.filter(l => l.party_id === sharma.party.id).reduce((t, l) => t + Number(l.credit || 0) - Number(l.debit || 0), 0) === 2360 && amt(cje, 'ledger.cgst_output', 'debit') === 180 && amt(cje, 'ledger.sgst_output', 'debit') === 180, cje.map(l => [l.ledger_id, l.debit, l.credit]));
check('the bill is settled by the note', Number((Store.get('fin.open_item', oi2.id) || {}).balance) === 0, Store.get('fin.open_item', oi2.id));
check('the credit note moved no stock', stockRows() === sCn, stockRows() - sCn);

// ---- another state: IGST
r = bill(chennai, two);
const inv3 = r.ok ? Store.get('sales.invoice', r.data.id) : {}, il3 = r.ok ? Store.find('sales.invoice_line', l => l.invoice_id === r.data.id)[0] : {};
check('Tamil Nadu: IGST 360, no CGST or SGST, total 2,360', r.ok && Number(il3.igst) === 360 && !Number(il3.cgst) && !Number(il3.sgst) && Number(inv3.grand_total) === 2360 && String(inv3.place_of_supply) === '33', r.ok ? il3 : msg(r));
check('journal: Cr output IGST 360', r.ok && amt(jl(inv3), 'ledger.igst_output', 'credit') === 360);

// ---- discount 10 %
r = bill(chennai, [{ itemId: rack.id, qty: 2, uom: 'NOS', rate: 1000, discount: 10 }]);
const il4 = r.ok ? Store.find('sales.invoice_line', l => l.invoice_id === r.data.id)[0] : {};
check('10 % off: taxable 1,800, discount 200, IGST 324, total 2,124', r.ok && Number(il4.taxable_value) === 1800 && Number(il4.discount) === 200 && Number(il4.igst) === 324 && Number(Store.get('sales.invoice', r.data.id).grand_total) === 2124, r.ok ? il4 : msg(r));

r = bill(chennai, [{ itemId: rack.id, qty: 3, uom: 'NOS', rate: 1000, discount: 33.33, amount: 2000.1 }]);
const il5 = r.ok ? Store.find('sales.invoice_line', l => l.invoice_id === r.data.id)[0] : {};
check('the amount from the screen wins over rate and discount: taxable 2,000.10, rate 1,000, discount 999.90', r.ok && Number(il5.taxable_value) === 2000.1 && Number(il5.rate) === 1000 && Number(il5.discount) === 999.9, r.ok ? il5 : msg(r));

// ---- refusals
const nInv = () => Store.all('sales.invoice').length, n0 = nInv();
r = bill(sharma, [{ itemId: rack.id, qty: 5, uom: 'NOS', rate: 1000, discount: 0 }]);
check('over the credit limit (nothing owed after the credit note; 5,900 > 5,000): refused with the reason', !r.ok && /credit limit/i.test(msg(r)), msg(r));
r = bill(sharma, [{ itemId: rack.id, qty: 1, uom: 'NOS', rate: 1300, discount: 0 }]);
check('rate with GST ₹1,534 above the MRP ₹1,500: refused', !r.ok && /MRP/.test(msg(r)), msg(r));
r = bill(sharma, []);
check('no lines: refused', !r.ok, msg(r));
r = bill(sharma, [{ itemId: rack.id, qty: 0, uom: 'NOS', rate: 1000 }]);
check('quantity 0: refused', !r.ok, msg(r));
r = bill({ id: 'nobody' }, two);
check('no customer: refused', !r.ok, msg(r));
check('nothing was billed by the refusals', nInv() === n0, nInv() - n0);
r = bill(chennai, two, {}, dt);
check('the DigiTrans account makes a direct bill in an Accounts-only company', r.ok && !Store.get('sales.invoice', r.data.id).sales_order_id, msg(r));
r = bill(chennai, two, {}, acct);
check('the Accountant makes it too: no purchase here (Drop 22.1, sales.invoice.direct)', r.ok, msg(r));
const nDt = nInv();

// ---- stock on hand switched on: refused
ok(api('parts.apply', { parts: { onhand: true }, reason: 'Stock on hand too' }, dt), 'onhand');
r = bill(chennai, two);
check('onhand on: the direct bill is refused', !r.ok && /bl.direct_stock/.test(msg(r)), msg(r));
check('onhand on: no new bill', nInv() === nDt);
ok(api('parts.apply', { product: 'full', reason: 'back' }, dt), 'full');
done();
