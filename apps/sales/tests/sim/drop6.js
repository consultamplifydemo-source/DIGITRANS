// Drop 6: credit notes and sales returns (goods counted in by the store, GST time limit, credit waiting for the next bill),
// advances for services with GST on the advance, cheques returned unpaid (bills reopened, charges, notice date, credit hold), registers.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const exec = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const smgr = addUser(dt, 'Ravi Sales Manager', 'ravi@demo.in', ['SALES_MGR']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const store = addUser(dt, 'Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const co = () => Store.all('mdm.company')[0];
const setting = k => Config.setting(co().id, k, '');
const r2 = n => Math.round(n * 100) / 100;
const oi = doc => Store.find('fin.open_item', x => x.side === 'receivable' && x.document_no === doc)[0];
const balanced = je => { const ls = Store.find('fin.journal_line', l => l.journal_entry_id === je); return ls.length > 0 && Math.abs(ls.reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) < 0.005; };
const onHand = id => Store.find('purchase.stock_balance', b => b.item_id === id).reduce((s, b) => s + Number(b.on_hand), 0);

// ================= 0. set-up
check('ledgers and settings for Drop 6', ['ledger.sales_returns', 'ledger.gst_on_advance', 'ledger.bank_charges', 'ledger.charges_recovered'].every(k => !!setting(k)) && setting('receipts.auto_adjust') === 'yes' && setting('cheque.hold_after') === '2');
check('tiles: Sales and the store see credit notes; Accounts sees returned cheques', tiles(exec).includes('credit_notes') && tiles(store).includes('credit_notes') && tiles(acct).includes('bounces') && !tiles(exec).includes('bounces'), [tiles(exec), tiles(store)]);
const mkCust = (o) => { const x = ok(api('parties.save', party(o), exec), 'customer').party; return x; };
const cust = mkCust({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5', segment: 'wholesaler' });
const terms = ok(api('parties.get', {}, accMgr), 'lk').terms, t30 = terms.find(t => t.name === '30 days').id;
ok(editParty(accMgr, cust.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const mkItem = b => { const i = ok(api('items.save', Object.assign({ tax_code_id: g18, base_uom: 'NOS' }, b), dt), 'item').item; return ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v').item; };
const bolt = mkItem({ name: 'Steel bolt M8', hsn_sac: '7318', rate: 100, floor_price: 50 });
const install = mkItem({ name: 'Installation', kind: 'service', hsn_sac: '995461', rate: 10000 });
ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 60 }, store), 'opening');
const sell = (lines) => {
  const o = ok(api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === cust.id)[0].id, lines }, exec), 'order').order;
  ok(api('orders.confirm', { id: o.id }, exec), 'confirm');
  const pend = ok(api('deliveries.pending', {}, store), 'dp').find(x => x.id === o.id);
  if (pend) ok(api('deliveries.create', { orderId: o.id, lines: pend.lines.map(l => ({ soLineId: l.soLineId, qty: l.left })) }, store), 'deliver');
  return ok(api('invoices.create', { orderId: o.id }, exec), 'invoice');
};
const inv1 = sell([{ item_id: bolt.id, qty: 10 }]);
check('bill of 10 bolts: ₹1,180', inv1.total === 1180, inv1.total);
const ils = Store.find('sales.invoice_line', l => l.invoice_id === inv1.id);

// ================= 1. credit notes
let src = ok(api('credit.sources', { partyId: cust.id }, exec), 'src');
check('sources: the customer\'s bills, lines with what can be credited, GST time limit', src.bills.length === 1 && src.bills[0].lines[0].qty === 10 && src.bills[0].gstOk && src.bills[0].lines[0].rate === 100);
let r = api('credit.save', { invoice_id: inv1.id, reason_kind: 'goods_return', note: 'Wrong size', lines: [{ invoiceLineId: ils[0].id, qty: 11 }] }, exec);
check('more than billed is refused', !r.ok && /only 10/.test(err(r)), r);
r = api('credit.save', { invoice_id: inv1.id, reason_kind: 'rate_difference', note: 'x', lines: [{ invoiceLineId: ils[0].id, qty: 10, rate: 120 }] }, exec);
check('a reduction above the billed rate is refused', !r.ok && /more than the billed rate/.test(err(r)), r);
let cn = ok(api('credit.save', { invoice_id: inv1.id, reason_kind: 'goods_return', note: 'Wrong size sent', lines: [{ invoiceLineId: ils[0].id, qty: 3 }] }, exec), 'cn');
check('draft: 3 × ₹100 + GST; goods awaited', cn.status === 'draft' && cn.goods === 'awaited' && cn.total === 354 && /^CN\//.test(cn.no), cn);
r = api('credit.post', { id: cn.id, version: cn.version }, acct);
check('Accounts can\'t post before the goods are counted in', !r.ok && /not counted in/.test(err(r)), r);
const aw = ok(api('credit.awaited', {}, store), 'aw');
check('the store sees the goods expected back', aw.length === 1 && aw[0].lines[0].back && aw[0].locations.length >= 1);
const loc = aw[0].locations[0].id;
r = api('credit.receive', { id: cn.id, version: aw[0].version, lines: [{ lineId: aw[0].lines[0].id, qty: 2, location_id: loc }] }, store);
check('condition is needed', !r.ok && /Good or damaged/.test(err(r)), r);
cn = ok(api('credit.receive', { id: cn.id, version: aw[0].version, lines: [{ lineId: aw[0].lines[0].id, qty: 2, condition: 'good', location_id: loc }] }, store), 'recv');
check('2 came back: the note now credits 2 (₹236)', cn.goods === 'received' && cn.total === 236 && cn.lines[0].received === 2, cn);
r = api('credit.post', { id: cn.id, version: cn.version }, exec);
check('Sales can\'t post a credit note', !r.ok);
const stockBefore = onHand(bolt.id);
cn = ok(api('credit.post', { id: cn.id, version: cn.version }, acct), 'post');
const cnRow = Store.get('sales.credit_note', cn.id);
check('posted: 2 back in stock, the bill owes ₹944', cn.status === 'posted' && onHand(bolt.id) === stockBefore + 2 && Number(oi(inv1.no).balance) === 944, [onHand(bolt.id), oi(inv1.no).balance]);
const jl = Store.find('fin.journal_line', l => l.journal_entry_id === cnRow.journal_entry_id);
check('journal: sales returns ₹200, output GST ₹36, stock back at cost ₹120', balanced(cnRow.journal_entry_id) && jl.some(l => l.ledger_id === setting('ledger.sales_returns') && Number(l.debit) === 200)
  && jl.filter(l => [setting('ledger.cgst_output'), setting('ledger.sgst_output')].includes(l.ledger_id)).reduce((s, l) => s + Number(l.debit), 0) === 36
  && jl.some(l => l.ledger_id === setting('ledger.stock') && Number(l.debit) === 120), jl.map(l => [l.debit, l.credit]));
let cn2 = ok(api('credit.save', { invoice_id: inv1.id, reason_kind: 'rate_difference', note: 'Agreed ₹5 less', lines: [{ invoiceLineId: ils[0].id, qty: 10, rate: 5 }] }, accMgr), 'cn2');
check('a rate difference needs no goods back', cn2.goods === 'not_needed' && cn2.total === 59);
r = api('credit.post', { id: cn2.id, version: cn2.version }, accMgr);
check('nobody posts their own credit note', !r.ok && /someone else/.test(err(r)), r);
cn2 = ok(api('credit.post', { id: cn2.id, version: cn2.version }, acct), 'cn2p');
check('bill now owes ₹885', Number(oi(inv1.no).balance) === 885, oi(inv1.no).balance);
check('GST time limit: 30 November after the bill\'s year', dtCreditGstDeadline_(new Date(2025, 5, 1)).getTime() === new Date(2026, 10, 30).getTime() && dtCreditGstDeadline_(new Date(2026, 1, 1)).getTime() === new Date(2026, 10, 30).getTime() && dtCreditGstDeadline_(new Date(2026, 3, 1)).getTime() === new Date(2027, 10, 30).getTime());
src = ok(api('credit.sources', { partyId: cust.id }, exec), 'src2');
check('credited quantity no longer offered for returns', src.bills[0].lines[0].qty === 8, src.bills[0].lines[0]);

// ================= 2. cheque returned
let rc = ok(api('receipts.create', { partyId: cust.id, amount: 885, mode: 'cheque', instrument_no: '004512', instrument_date: new Date(Date.now() + 19800000).toISOString().slice(0, 10), billIds: [oi(inv1.no).id] }, acct), 'rc');
check('cheque settles the bill', Number(oi(inv1.no).balance) === 0);
const cashRc = ok(api('receipts.create', { partyId: cust.id, amount: 10, mode: 'cash' }, acct), 'cash');
r = api('receipts.bounce', { id: cashRc.id, reason: 'x' }, acct);
check('only a cheque can come back', !r.ok && /Only a cheque/.test(err(r)), r);
const bl = ok(api('receipts.bounced', {}, acct), 'bl');
check('returned-cheques screen lists recent cheques', bl.cheques.some(c => c.id === rc.id) && bl.canBounce);
r = api('receipts.bounce', { id: rc.id, reason: '' }, acct);
check('the bank\'s reason is needed', !r.ok, r);
const b1 = ok(api('receipts.bounce', { id: rc.id, version: Store.get('fin.receipt', rc.id).version, reason: 'Funds insufficient', charges: 500, bank_charges: 118 }, acct), 'bounce');
const rcRow = Store.get('fin.receipt', rc.id);
check('cheque returned: receipt marked, the bill is open again', rcRow.status === 'bounced' && Number(oi(inv1.no).balance) === 885 && Number(oi(inv1.no).balance) === Number(oi(inv1.no).balance), [rcRow.status, oi(inv1.no).balance]);
check('charges recovered from the customer are due; notice date 30 days on', Number(Store.find('fin.open_item', x => x.kind === 'charge')[0].balance) === 500 && Math.round((new Date(rcRow.notice_due) - new Date(rcRow.bounced_on)) / 864e5) === 30 && balanced(rcRow.bounce_journal_id));
check('Accounts and the sales head are told', ok(api('notices.list', {}, accMgr), 'n').some(n => /returned: Funds insufficient/.test(n.body)) && ok(api('notices.list', {}, smgr), 'n2').some(n => /demand notice/.test(n.body)));
check('one return: no credit hold yet', !b1.hold && Store.find('mdm.customer', c => c.party_id === cust.id)[0].credit_status === 'open');
const rc2 = ok(api('receipts.create', { partyId: cust.id, amount: 885, mode: 'cheque', instrument_no: '004513' }, acct), 'rc2');
const b2 = ok(api('receipts.bounce', { id: rc2.id, version: Store.get('fin.receipt', rc2.id).version, reason: 'Signature differs' }, acct), 'bounce2');
check('second return in a year: credit hold', b2.hold && Store.find('mdm.customer', c => c.party_id === cust.id)[0].credit_status === 'on_hold');

// ================= 3. advance for services, GST on the advance
ok(editParty(accMgr, cust.id, b => Object.assign(b.customer, { credit_status: 'open' })), 'unhold');
const adv = ok(api('receipts.create', { partyId: cust.id, amount: 11800, mode: 'neft_rtgs', instrument_no: 'UTR77', advance: true, advance_tax_code_id: g18 }, acct), 'adv');
const advRow = Store.get('fin.receipt', adv.id);
check('advance of ₹11,800: GST ₹1,800 paid on it, not set against old bills', adv.advanceTax === 1800 && Number(advRow.advance_tax_left) === 1800 && Number(oi(inv1.no).balance) === 885 && Number(oi(adv.no).balance) === -11800, [adv, oi(inv1.no).balance]);
const advJl = Store.find('fin.journal_line', l => l.journal_entry_id === advRow.journal_entry_id);
check('journal: GST on advance debited, output GST credited', balanced(advRow.journal_entry_id) && advJl.some(l => l.ledger_id === setting('ledger.gst_on_advance') && Number(l.debit) === 1800));
const vch = ok(api('receipts.voucher', { id: adv.id }, acct), 'vch');
check('receipt voucher (rule 50): value, rate, CGST and SGST, place of supply', vch.advance && vch.taxable === 10000 && vch.rate === 18 && vch.cgst === 900 && vch.sgst === 900 && vch.pos === '32');
const inv2 = sell([{ item_id: install.id, qty: 1 }]);
// the ₹10 cash on account is older, so the bill takes it first and ₹11,790 of the advance
check('installation bill ₹11,800 takes up the older ₹10 and ₹11,790 of the advance; GST taken back in proportion', Number(oi(inv2.no).balance) === 0 && Number(oi(adv.no).balance) === -10 && Number(Store.get('fin.receipt', adv.id).advance_tax_left) === 1.53, [oi(inv2.no).balance, oi(adv.no).balance, Store.get('fin.receipt', adv.id).advance_tax_left]);
const gstAdv = Store.find('fin.journal_line', l => l.ledger_id === setting('ledger.gst_on_advance')).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0);
check('GST paid on advances holds only the unused part', Math.abs(gstAdv - 1.53) < 0.005, gstAdv);

// ================= 4. credit waiting for the next bill
ok(api('receipts.create', { partyId: cust.id, amount: 885 + 500, mode: 'neft_rtgs', instrument_no: 'UTR78' }, acct), 'payall');
let cn3 = ok(api('credit.save', { invoice_id: inv1.id, reason_kind: 'quality', note: 'Rust on 2 bolts', lines: [{ invoiceLineId: ils[0].id, qty: 2 }] }, exec), 'cn3');
cn3 = ok(api('credit.post', { id: cn3.id, version: cn3.version }, acct), 'cn3p');
check('nothing open: the credit waits', Number(oi(cn3.no).balance) === -236, oi(cn3.no).balance);
const inv3 = sell([{ item_id: bolt.id, qty: 5 }]);
check('the next bill takes it up (and the last ₹10 of the advance)', Number(oi(cn3.no).balance) === 0 && Number(oi(inv3.no).balance) === r2(590 - 236 - 10), [oi(cn3.no).balance, oi(inv3.no).balance]);

// ================= 5. registers
const run = (id, t) => ok(api('registers.run', { id }, t || owner), 'reg ' + id);
check('11.01 credit notes with GST for GSTR-1', run('credit_notes').rows.length === 3 && run('credit_notes').columns.find(c => c.k === 'tax').total === 36 + 9 + 36);
check('11.02 cheques returned', run('bounced').rows.length === 2 && run('bounced').rows.some(x => x.reason === 'Funds insufficient' && x.charges === 500));
check('11.03 advances', run('advances').rows[0].tax === 1800 && run('advances').rows[0].taxLeft === 0 && run('advances').rows[0].left === 0);
const sl = ok(api('registers.list', {}, exec), 'rl').registers.map(x => x.id);
check('Sales see the sales and receipt registers, not the purchase ones', sl.join() === 'credit_notes,bounced,advances,orders,sales,receipts,by_customer,by_item,dues_age,quotations,leads,to_deliver,output_gst', sl);   // Task 7: the sales reports 14.01-14.05 and 14.11; Task 8: 14.06-14.09 (a sales executive has no counter sessions, 14.10)
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
