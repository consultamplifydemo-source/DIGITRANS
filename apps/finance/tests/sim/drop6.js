// Drop 6: credit notes and sales returns (goods counted in by the store, GST time limit, credit waiting for the next bill),
// advances for services with GST on the advance, cheques returned unpaid (bills reopened, charges, notice date, credit hold), registers.
// Finance app: no orders, deliveries or stock. The bills are bills without an order (by the Accountant) at the items' prices, the same
// amounts. A goods-return credit note on such a bill posts at once (no goods awaited, nothing counted in, nothing back in stock),
// so where the full system raised it for 3 bolts and the store counted 2 back (the note then credited 2: ₹236), here it is raised
// for the 2 that came back: the same ₹236, sales returns ₹200 and GST ₹36, without the stock line (₹120 at cost). Every later
// figure (₹944, ₹885, the cheque, the advance, the credit waiting, the registers) is the full system's.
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

// ================= 0. set-up
check('ledgers and settings for Drop 6', ['ledger.sales_returns', 'ledger.gst_on_advance', 'ledger.bank_charges', 'ledger.charges_recovered'].every(k => !!setting(k)) && setting('receipts.auto_adjust') === 'yes' && setting('cheque.hold_after') === '2');
check('tiles: Accounts sees credit notes and returned cheques; Sales does not see returned cheques', tiles(acct).includes('credit_notes') && tiles(acct).includes('bounces') && !tiles(exec).includes('bounces'), [tiles(exec), tiles(acct)]);
const mkCust = (o) => { const x = ok(api('parties.save', party(o), exec), 'customer').party; return x; };
const cust = mkCust({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5', segment: 'wholesaler' });
const terms = ok(api('parties.get', {}, accMgr), 'lk').terms, t30 = terms.find(t => t.name === '30 days').id;
ok(editParty(accMgr, cust.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', payment_term_id: t30 })), 'credit');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const mkItem = b => { const i = ok(api('items.save', Object.assign({ tax_code_id: g18, base_uom: 'NOS' }, b), dt), 'item').item; return ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v').item; };
const bolt = mkItem({ name: 'Steel bolt M8', hsn_sac: '7318', rate: 100, floor_price: 50 });
const install = mkItem({ name: 'Installation', kind: 'service', hsn_sac: '995461', rate: 10000 });
const sell = (lines) => { const r = ok(api('invoices.direct', { customerId: Store.find('mdm.customer', c => c.party_id === cust.id)[0].id, lines: lines.map(l => { const it = Store.get('mdm.item', l.item_id); return { itemId: it.id, qty: l.qty, uom: it.base_uom, rate: Number(it.rate || (it.id === bolt.id ? 100 : 10000)), discount: 0 }; }) }, acct), 'invoice'); return { id: r.id, no: r.no, total: Number(Store.get('sales.invoice', r.id).grand_total) }; };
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
let cn = ok(api('credit.save', { invoice_id: inv1.id, reason_kind: 'goods_return', note: 'Wrong size sent', lines: [{ invoiceLineId: ils[0].id, qty: 2 }] }, acct), 'cn');
check('draft: 2 × ₹100 + GST (₹236); no goods awaited on a bill without an order', cn.status === 'draft' && cn.goods !== 'awaited' && cn.total === 236 && /^CN\//.test(cn.no), cn);
check('no goods expected back for the store', !api('credit.awaited', {}, store).ok || ok(api('credit.awaited', {}, store), 'aw').length === 0);
r = api('credit.post', { id: cn.id, version: cn.version }, exec);
check('Sales can\'t post a credit note', !r.ok);
cn = ok(api('credit.post', { id: cn.id, version: cn.version }, accMgr), 'post');
const cnRow = Store.get('sales.credit_note', cn.id);
check('posted: the bill owes ₹944', cn.status === 'posted' && Number(oi(inv1.no).balance) === 944, [oi(inv1.no).balance]);
const jl = Store.find('fin.journal_line', l => l.journal_entry_id === cnRow.journal_entry_id);
check('journal: sales returns ₹200, output GST ₹36, no stock line', balanced(cnRow.journal_entry_id) && jl.some(l => l.ledger_id === setting('ledger.sales_returns') && Number(l.debit) === 200)
  && jl.filter(l => [setting('ledger.cgst_output'), setting('ledger.sgst_output')].includes(l.ledger_id)).reduce((s, l) => s + Number(l.debit), 0) === 36
  && jl.length === 4, jl.map(l => [l.debit, l.credit]));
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
check('Sales see the sales and receipt registers (Task 7: 15.03 receipts and payments, 15.04 output GST by bill; Task 8: 15.06 dues by age, their customers\' side, and 15.07 the fixed asset register, mdm.asset.view), not the books or purchase ones', sl.join() === 'money,output_gst,dues_age,assets,credit_notes,bounced,advances', sl);
// ================= 6. refund vouchers (Finance app: the full system's drop7 section 6, figures as there; that suite is the stores' otherwise)
{ const setS = (key, value) => { const x = ok(api('settings.list', {}, dt), 's').settings.find(y => y.key === key); return ok(api('settings.save', { key, version: x.version, value }, dt), 'set ' + key); };
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  check('refunds are off until switched on', !tiles(acct).includes('refunds') && !api('refunds.open', {}, acct).ok);
  setS('receipts.refund_voucher', 'yes');
  ok(api('receipts.create', { partyId: cust.id, amount: 11800, mode: 'neft_rtgs', instrument_no: 'UTR90', advance: true, advance_tax_code_id: g18 }, acct), 'adv');
  const advRc = Store.find('fin.receipt', x => x.instrument_no === 'UTR90')[0];
  const op = ok(api('refunds.open', {}, acct), 'open').open.find(x => x.receiptId === advRc.id);
  check('the advance can be refunded: ₹11,800 with ₹1,800 GST on it', !!op && op.left === 11800 && op.taxLeft === 1800, op);
  const bank = ok(api('refunds.open', {}, acct), 'o').banks.find(b => b.kind !== 'cash');
  r = api('refunds.create', { receiptId: advRc.id, amount: 20000, mode: 'neft_rtgs', bank_account_id: bank.id, reason: 'Order cancelled' }, acct);
  check('cannot refund more than is unused', !r.ok && /11800/.test(err(r).replace(/,/g, '')), r);
  const rv = ok(api('refunds.create', { receiptId: advRc.id, amount: 5900, mode: 'neft_rtgs', bank_account_id: bank.id, instrument_no: 'UTR91', reason: 'Half the work cancelled' }, acct), 'rv');
  check('refund voucher: half refunded, half the GST (₹900) taken back', /^RV\//.test(rv.no) && rv.amount === 5900 && rv.tax === 900 && rv.cgst === 450 && rv.sgst === 450 && Store.find('fin.receipt', x => x.id === advRc.id)[0].advance_tax_left == 900, rv);
  check('the advance has ₹5,900 left', ok(api('refunds.open', {}, acct), 'o2').open.find(x => x.receiptId === advRc.id).left === 5900);
  check('refund journal balanced', balanced(Store.get('fin.refund_voucher', rv.id).journal_entry_id));
  check('refund register', ok(api('registers.run', { id: 'refunds', from: today }, accMgr), 'rr').rows[0].tax === 900); }
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
