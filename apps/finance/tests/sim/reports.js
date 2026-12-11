// Finance app (Task 7): Reports. The registers tile is shown as Reports and lists the registers a person may see, in groups: Books
// 15.01–15.03; Tax 15.04, 15.05, 10.24; Money and dues 15.06, 11.01–11.04; Assets and budgets 15.07, 15.08; Banking 15.09; Bills
// 15.10; Checks 10.13, 12.02. New: 15.01 Day book, 15.02 Voucher register, 15.03 Receipts and payments, 15.04 Output GST by bill
// and 15.05 Input GST by bill, figures by hand (reportbooks.js). Every register listed runs as the DigiTrans account and as the
// client's Super admin; a sales executive (no fin.journal_entry.view) does not see 15.01.
const { check, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const B = require('./reportbooks.js')();
const { dt, sup, acc, acct, exec, today, d2 } = B;
const run = (id, tok, extra) => ok(api('registers.run', Object.assign({ id, from: today, to: today }, extra || {}), tok || acc), id);
const colOf = r => k => r.columns.find(c => c.k === k) || {};

// ---- Reports: the tile, the groups
const ui = uiBundle_('en'), uih = uiBundle_('hi'), uim = uiBundle_('ml');
check('the registers tile is called Reports, in three languages', ui.icons.registers && ui.icons.registers.caption === 'Reports' && uih.icons.registers.caption === uih.text['app.reports'] && uih.text['app.reports'] !== 'Reports' && uim.icons.registers.caption === uim.text['app.reports'] && uim.text['app.reports'] !== 'Reports', [ui.icons.registers, uih.icons.registers, uim.icons.registers]);
const all = ok(api('registers.list', {}, dt), 'list').registers;
const GROUP = { '15.01': 'books', '15.02': 'books', '15.03': 'books', '15.04': 'tax', '15.05': 'tax', '10.24': 'tax', '11.01': 'money', '11.02': 'money', '11.03': 'money', '11.04': 'money', '10.13': 'checks', '12.02': 'checks', '15.06': 'money', '15.07': 'assets', '15.08': 'assets', '15.09': 'banking', '15.10': 'bills' };
check('every register sits in its group', all.length && all.every(r => r.group === GROUP[r.no]), all.map(r => r.no + ':' + r.group));
check('Books holds 15.01–15.03, Tax 15.04, 15.05 and 10.24, in that order', all.filter(r => r.group === 'books').map(r => r.no).join() === '15.01,15.02,15.03' && all.filter(r => r.group === 'tax').map(r => r.no).join() === '15.04,15.05,10.24', all.map(r => r.no));
check('no purchase, stock or sales-pipeline register here', !all.some(r => /^1[34]\./.test(r.no) || (/^10\./.test(r.no) && ['10.13', '10.24'].indexOf(r.no) < 0)), all.map(r => r.no));
const def = id => all.find(r => r.id === id) || {};
check('the filters each new report offers', JSON.stringify(def('day_book').filters) === '["from","to","kind"]' && JSON.stringify(def('vouchers').filters) === '["from","to","kind","status"]' && JSON.stringify(def('money').filters) === '["from","to","bank"]' &&
  JSON.stringify(def('output_gst').filters) === '["from","to","customer"]' && JSON.stringify(def('input_gst').filters) === '["from","to","vendor"]', all.filter(r => /^15/.test(r.no)).map(r => r.no + JSON.stringify(r.filters)));
check('the voucher types, kinds and statuses are offered as choices', (def('day_book').choices || {}).kind && def('day_book').choices.kind.indexOf('contra') >= 0 && def('vouchers').choices.kind.join() === 'journal,contra,payment,receipt,expense_bill,opening' && def('vouchers').choices.status.join() === 'draft,awaiting_approval,posted,cancelled', [def('day_book').choices, def('vouchers').choices]);
const lists = ok(api('registers.list', {}, acc), 'lists');
check('the lists for the filters: customers, vendors and the cash and bank accounts', lists.customers.some(x => x.name === 'Sharma Traders') && !lists.customers.some(x => x.name === 'Madras Supplies') && lists.vendors.some(x => x.name === 'Madras Supplies') && lists.banks.length === 2, [lists.customers, lists.vendors, lists.banks]);

// ---- 15.01 Day book: the day's journal ₹5,000 and contra ₹2,000
let r = B.dayBook.ok ? B.dayBook.data : { columns: [], rows: [] }, col = colOf(r);
check('15.01: read before the day\'s other documents', B.dayBook.ok, B.dayBook);
check('15.01: the columns', r.columns.map(c => c.label).join('|') === 'Date|Number|Type|Source document|Narration|Debit|Credit', r.columns.map(c => c.label));
check('15.01: two journals: the journal ₹5,000 and the contra ₹2,000, each balanced', r.rows.length === 2 && r.rows.some(x => x.type === 'journal' && x.debit === 5000 && x.credit === 5000 && x.source === 'Voucher ' + Store.get('fin.voucher', B.jv.id).voucher_no) && r.rows.some(x => x.type === 'contra' && x.debit === 2000 && x.credit === 2000), r.rows);
check('15.01: totals by hand: debits ₹7,000 = credits ₹7,000', col('debit').total === 7000 && col('credit').total === 7000, r.columns.map(c => c.k + '=' + c.total));
check('15.01: the source document is the voucher, by its number', r.rows.every(x => /^Voucher (MJ|CT)\//.test(x.source)), r.rows.map(x => x.source));
check('15.01: the type is a choice shown in words, the date a date', col('type').kind === 'status' && col('date').kind === 'date');
r = run('day_book', acc, { kind: 'contra' });
check('15.01: the type filter keeps the contra only', r.rows.length === 1 && r.rows[0].debit === 2000, r.rows);
r = run('day_book'); col = colOf(r);
check('15.01: later in the day every journal still balances (debits = credits)', r.rows.length > 2 && col('debit').total === col('credit').total, r.columns.map(c => c.k + '=' + c.total));

// ---- 15.02 Voucher register on D2
r = run('vouchers', acc, { from: d2, to: d2 }); col = colOf(r);
check('15.02: the columns', r.columns.map(c => c.label).join('|') === 'Number|Date|Kind|Party|Amount|Status|Raised by|Posted by', r.columns.map(c => c.label));
check('15.02: three journals', r.rows.length === 3 && r.rows.every(x => x.kind === 'journal'), r.rows);
const sub = (rr, k) => (rr.subtotals || []).find(s => s.key === k) || { totals: {} };
check('15.02: totals by status by hand: draft ₹1,000, posted ₹2,000, cancelled ₹500, in that order', (r.subtotals || []).map(s => s.key).join() === 'draft,posted,cancelled' && sub(r, 'draft').totals.amount === 1000 && sub(r, 'posted').totals.amount === 2000 && sub(r, 'cancelled').totals.amount === 500, r.subtotals);
check('15.02: no total of all statuses together', col('amount').total == null, col('amount'));
const pv = r.rows.find(x => x.status === 'posted') || {};
check('15.02: raised by the Accountant, posted by the Accounts Manager', pv.by === 'Biju Accountant' && pv.postedBy === 'Meera Accounts Manager' && r.rows.find(x => x.status === 'draft').postedBy === '', r.rows);
check('15.02: the status filter: posted keeps one', run('vouchers', acc, { from: d2, to: d2, status: 'posted' }).rows.length === 1);
r = run('vouchers', acc, { kind: 'expense_bill' });
check('15.02: today\'s expense bills by kind: P ₹11,800, Q ₹5,900 and R ₹2,360, ₹20,060 posted, each with its vendor', r.rows.length === 3 && sub(r, 'posted').totals.amount === 20060 && r.rows.some(x => x.party === 'Madras Supplies' && x.amount === 5900), r.rows);

// ---- 15.03 Receipts and payments
r = run('money'); col = colOf(r);
check('15.03: the columns', r.columns.map(c => c.label).join('|') === 'Date|Document|Party|Cash or bank account|Paid by|Money in|Money out|Net', r.columns.map(c => c.label));
const rin = r.rows.find(x => x.in) || {}, rout = r.rows.find(x => x.out) || {};
check('15.03: the receipt ₹11,600 in and the payment ₹5,900 out, both from the bank', r.rows.length === 2 && rin.in === 11600 && rin.party === 'Sharma Traders' && rout.out === 5900 && rout.party === 'Madras Supplies' && rin.account === rout.account && rin.way === 'neft_rtgs', r.rows);
check('15.03: totals by hand: in ₹11,600, out ₹5,900, net ₹5,700', col('in').total === 11600 && col('out').total === 5900 && col('net').total === 5700, r.columns.map(c => c.k + '=' + c.total));
check('15.03: totals per account: the bank, net ₹5,700', (r.subtotals || []).length === 1 && r.subtotals[0].label === rin.account && r.subtotals[0].totals.net === 5700, r.subtotals);
check('15.03: the account filter: the cash account has none', run('money', acc, { bank: B.cash.id }).rows.length === 0 && run('money', acc, { bank: B.bank.id }).rows.length === 2);

// ---- 15.04 Output GST by bill
r = run('output_gst'); col = colOf(r);
check('15.04: the columns (no TCS column while TCS is not kept)', r.columns.map(c => c.label).join('|') === 'Date|Document|Customer|Customer GSTIN|Place of supply|GSTR-1 table|Taxable value|IGST|CGST|SGST|Cess', r.columns.map(c => c.label));
check('15.04: four rows: three bills and the credit note', r.rows.length === 4, r.rows.map(x => x.doc));
const by = s => r.rows.find(x => String(x.doc).indexOf(s) >= 0) || {};
const A = by(B.billA.no), Bb = by(B.billB.no), C = by(B.billC.no), N = by(Store.get('sales.credit_note', B.cn.id).credit_no);
check('bill A: ₹10,000, CGST ₹900, SGST ₹900, table 4A, Kerala', A.taxable === 10000 && A.cgst === 900 && A.sgst === 900 && A.igst === 0 && A.table === 'app.gstr1_4a' && A.gstin === '32ABCDE1234F1Z5' && /^32 Kerala/.test(A.pos), A);
check('bill B to Karnataka: ₹5,000, IGST ₹900, table 4A, place of supply 29', Bb.taxable === 5000 && Bb.igst === 900 && Bb.cgst === 0 && Bb.table === 'app.gstr1_4a' && /^29 Karnataka/.test(Bb.pos), Bb);
check('bill C unregistered: ₹2,000, CGST ₹50, SGST ₹50, table 7', C.taxable === 2000 && C.cgst === 50 && C.sgst === 50 && C.table === 'app.gstr1_7' && C.gstin === '', C);
check('the credit note: −₹1,000, CGST −₹90, SGST −₹90, table 9B', N.taxable === -1000 && N.cgst === -90 && N.sgst === -90 && N.table === 'app.gstr1_9b', N);
check('15.04 totals by hand: taxable ₹16,000, IGST ₹900, CGST ₹860, SGST ₹860', col('taxable').total === 16000 && col('igst').total === 900 && col('cgst').total === 860 && col('sgst').total === 860 && col('cess').total === 0, r.columns.map(c => c.k + '=' + c.total));
check('15.04 per GSTR-1 table: 4A ₹15,000, 7 ₹2,000, 9B −₹1,000', (r.subtotals || []).map(s => s.key).join() === 'app.gstr1_4a,app.gstr1_7,app.gstr1_9b' && sub(r, 'app.gstr1_4a').totals.taxable === 15000 && sub(r, 'app.gstr1_7').totals.taxable === 2000 && sub(r, 'app.gstr1_9b').totals.taxable === -1000, r.subtotals);
check('15.04: the books\' output tax agrees', Math.abs(['igst', 'cgst', 'sgst', 'cess'].reduce((s, k) => s + col(k).total, 0) - Store.find('fin.journal_tax_line', x => x.direction === 'output').reduce((s, x) => { const l = Store.get('fin.journal_line', x.journal_line_id) || {}; return s + Number(l.credit || 0) - Number(l.debit || 0); }, 0)) < 0.01);
check('15.04: the customer filter keeps bill C', run('output_gst', acc, { customer: B.walk.partyId }).rows.map(x => x.doc).join() === C.doc);
check('15.04: the note names GSTR-1 and the GST returns screen, not another app', /GSTR-1/.test(r.note) && !/app\b/i.test(r.note), r.note);

// ---- 15.05 Input GST by bill
r = run('input_gst'); col = colOf(r);
check('15.05: the columns', r.columns.map(c => c.label).join('|') === 'Date|Document|Vendor|Vendor GSTIN|Place of supply|Taxable value|Eligible IGST|Eligible CGST|Eligible SGST|ITC 4(A)(5) all other|ITC 4(A)(3) reverse charge|Blocked 17(5)|Held back (rule 37)|Input credit|Matched with GSTR-2B', r.columns.map(c => c.label));
const by5 = s => r.rows.find(x => String(x.doc).indexOf(s) >= 0) || {};
const p = by5('P-001'), q = by5('Q-002'), rr = by5('R-003');
check('15.05: three rows, one a bill', r.rows.length === 3, r.rows.map(x => x.doc));
check('P: ₹10,000, CGST ₹900, SGST ₹900 eligible, its vendor\'s GSTIN', p.taxable === 10000 && p.cgst === 900 && p.sgst === 900 && p.igst === 0 && p.other === 1800 && p.blocked === 0 && p.itc === 'eligible' && p.gstin === '32AAAFV1234K1Z5' && p.vendor === 'Varghese and Co', p);
check('Q from Tamil Nadu: ₹5,000, IGST ₹900 eligible', q.taxable === 5000 && q.igst === 900 && q.cgst === 0 && q.other === 900 && q.itc === 'eligible', q);
check('R blocked: ₹2,000, no eligible credit, blocked ₹360', rr.taxable === 2000 && rr.cgst === 0 && rr.sgst === 0 && rr.other === 0 && rr.blocked === 360 && rr.itc === 'blocked', rr);
check('15.05 totals by hand: eligible IGST ₹900, CGST ₹900, SGST ₹900; blocked ₹360; taxable ₹17,000', col('igst').total === 900 && col('cgst').total === 900 && col('sgst').total === 900 && col('blocked').total === 360 && col('taxable').total === 17000 && col('other').total === 2700 && col('rcm').total === 0 && col('held').total === 0, r.columns.map(c => c.k + '=' + c.total));
check('15.05: GSTR-2B not brought in for the month: Not checked', r.rows.every(x => x.matched === 'app.not_checked'), r.rows.map(x => x.matched));
check('15.05: no cess column (an expense bill\'s lines carry no cess)', !r.columns.some(c => /cess/i.test(c.label)));
check('15.05: the credit column and GSTR-2B are choices shown in words', col('itc').kind === 'status' && col('matched').kind === 'status' && col('date').kind === 'date');
check('15.05: the vendor filter keeps Q', run('input_gst', acc, { vendor: B.V2.id }).rows.length === 1);
check('15.05: the eligible credit agrees with the books\' input GST', Math.abs(col('igst').total + col('cgst').total + col('sgst').total - Store.find('fin.journal_tax_line', x => x.direction === 'input').reduce((s, x) => { const l = Store.get('fin.journal_line', x.journal_line_id) || {}; return s + Number(l.debit || 0) - Number(l.credit || 0); }, 0)) < 0.01);

// ---- Fix round 1: 15.05 with a reverse-charge bill, GSTR-2B brought in, and rule 37 held back. By hand: S ₹2,000 at 18 % within
// Kerala under reverse charge: CGST ₹180 + SGST ₹180 in 4(A)(3), none in 4(A)(5). GSTR-2B for the month has P only (matched: yes);
// Q, R and S are not in it (no). P's bill made 200 days old and unpaid: rule 37 holds back its CGST ₹900 + SGST ₹900 = ₹1,800.
// Totals: taxable ₹19,000; eligible IGST ₹900, CGST ₹1,080, SGST ₹1,080; 4(A)(5) ₹2,700; 4(A)(3) ₹360; blocked ₹360; held ₹1,800.
{
  const led = c => Store.find('mdm.ledger', l => String(l.code) === String(c))[0];
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  let S = ok(api('vouchers.save', { kind: 'expense_bill', narration: 'S-004', party_id: B.V1.id, vendor_bill_no: 'S-004', vendor_bill_date: today, reverse_charge: true, lines: [{ ledger_id: led('5530').id, amount: 2000, tax_code_id: g18 }] }, acct), 'S');
  S = Store.get('fin.voucher', S.id); ok(api('vouchers.post', { id: S.id, version: S.version }, acc), 'post S');
  const G = '32AAACD1234E1Z5', P2 = today.slice(0, 7);
  const two = JSON.stringify({ data: { gstin: G, rtnprd: P2.slice(5) + P2.slice(0, 4), docdata: { b2b: [{ ctin: B.V1.gstin, trdnm: 'VARGHESE', inv: [{ inum: 'P-001', dt: today.split('-').reverse().join('-'), val: 11800, pos: '32', rev: 'N', itcavl: 'Y', typ: 'R', txval: 10000, igst: 0, cgst: 900, sgst: 900, cess: 0 }] }] } } });
  const b2 = ok(api('gst.bring2b', { text: two }, acct), '2b');
  check('GSTR-2B brought in: P matched by itself', b2.brought === 1 && b2.matchedNow === 1, [b2.brought, b2.matchedNow]);
  const oiP = Store.find('fin.open_item', o => o.side === 'payable' && /P-001/.test(o.document_no))[0];
  Tx.run('t', Auth.user(acc), tx => tx.update('fin.open_item', oiP.id, { document_date: new Date(dtDay_().getTime() - 200 * 864e5) }));
  check('rule 37: P unpaid 200 days is held back', dtItcHoldNightly_(Auth.user(acc)) === 1);
  r = run('input_gst'); col = colOf(r);
  const s5 = by5x => r.rows.find(x => String(x.doc).indexOf(by5x) >= 0) || {};
  const S5 = s5('S-004'), P5 = s5('P-001');
  check('S under reverse charge: ₹2,000, CGST ₹180 + SGST ₹180 eligible in 4(A)(3), none in 4(A)(5)', S5.taxable === 2000 && S5.cgst === 180 && S5.sgst === 180 && S5.rcm === 360 && S5.other === 0 && /reverse charge/.test(S5.doc), S5);
  check('GSTR-2B: P matched (yes), Q, R and S not found (no)', P5.matched === 'yes' && ['Q-002', 'R-003', 'S-004'].every(n => s5(n).matched === 'no'), r.rows.map(x => x.doc + ':' + x.matched));
  check('rule 37: P has ₹1,800 held back, the others nothing', P5.held === 1800 && r.rows.filter(x => x !== P5).every(x => x.held === 0), r.rows.map(x => x.held));
  check('15.05 totals by hand: taxable ₹19,000; IGST ₹900, CGST ₹1,080, SGST ₹1,080; 4(A)(5) ₹2,700; 4(A)(3) ₹360; blocked ₹360; held ₹1,800',
    col('taxable').total === 19000 && col('igst').total === 900 && col('cgst').total === 1080 && col('sgst').total === 1080 && col('other').total === 2700 && col('rcm').total === 360 && col('blocked').total === 360 && col('held').total === 1800, r.columns.map(c => c.k + '=' + c.total));
  check('15.05: the held back counts only to the To date (yesterday: none)', run('input_gst', acc, { from: today, to: today }).rows.length === 4 && (() => { const y = dtYmd_(new Date(dtDay_().getTime() - 864e5)); return run('input_gst', acc, { from: y, to: y }).rows.length === 0; })());
}

// ---- Fix round 1: 15.03 by right, and a reversed payment voucher. A payment voucher of ₹1,000 from the bank, reversed: its reversal
// brings ₹1,000 back in. Everything: in ₹11,600 + ₹1,000 = ₹12,600, out ₹5,900 + ₹1,000 = ₹6,900, net still ₹5,700.
{
  const led = c => Store.find('mdm.ledger', l => String(l.code) === String(c))[0];
  let pv = ok(api('vouchers.save', { kind: 'payment', narration: 'Rent paid', bank_account_id: B.bank.id, lines: [{ ledger_id: led('2500').id, amount: 1000 }] }, acct), 'pv');
  pv = ok(api('vouchers.post', { id: pv.id, version: Store.get('fin.voucher', pv.id).version }, acc), 'post pv');
  const rv = ok(api('vouchers.reverse', { id: pv.id, reason: 'Paid twice' }, acct), 'reverse');
  ok(api('vouchers.post', { id: rv.id, version: Store.get('fin.voucher', rv.id).version }, acc), 'post reversal');
  r = run('money'); col = colOf(r);
  check('15.03: the payment voucher out ₹1,000 and its reversal in ₹1,000 as its own journal row, on the bank (RF11: from the books, no narration matching)', r.rows.length === 4 && r.rows.some(x => x.doc === 'Voucher ' + pv.no && x.out === 1000) && r.rows.some(x => x.doc === 'Voucher ' + rv.no && x.in === 1000 && x.account === r.rows[0].account), r.rows);
  check('15.03 totals by hand: in ₹12,600, out ₹6,900, net ₹5,700', col('in').total === 12600 && col('out').total === 6900 && col('net').total === 5700, r.columns.map(c => c.k + '=' + c.total));
  // RF11: each account's net equals its ledger's movement for the day (books.ledger) less contras. By hand: the bank ledger moved
  // +11,600 − 5,900 − 1,000 + 1,000 − 2,000 (the contra to cash) = +3,700; 15.03 bank net ₹5,700 = 3,700 + 2,000. The cash ledger moved
  // +2,000, all of it the contra: 15.03 shows nothing on cash.
  const ledMove = b => { const L = ok(api('books.ledger', { ledgerId: b.ledgerId || Store.get('mdm.bank_account', b.id).ledger_id, from: B.today, to: B.today }, acc), 'ledger'); return Ledger.r2(L.debit - L.credit); };
  const netOf = id => Ledger.r2(run('money', acc, { bank: id }).rows.reduce((a, x) => a + x.net, 0));
  check('15.03: each account\'s net is its ledger\'s movement less contras: bank 5,700 = 3,700 + 2,000; cash 0 = 2,000 − 2,000', ledMove(B.bank) === 3700 && netOf(B.bank.id) === 5700 && netOf(B.bank.id) === ledMove(B.bank) + 2000 && ledMove(B.cash) === 2000 && netOf(B.cash.id) === ledMove(B.cash) - 2000, [ledMove(B.bank), netOf(B.bank.id), ledMove(B.cash), netOf(B.cash.id)]);
  const ex = run('money', exec);
  check('15.03 for a sales executive (receipts only): the receipt ₹11,600, no payment and no voucher', ex.rows.length === 1 && ex.rows[0].in === 11600 && /^Receipt /.test(ex.rows[0].doc), ex.rows);
  const pexec = require('./lib.js').addUser(dt, 'Priya Purchase', 'priya@fin.in', ['PURCHASE_EXEC']);
  const pr = run('money', pexec);
  check('15.03 for a payment-only role (Purchase executive): the ₹5,900 payment, no receipt and no voucher', pr.rows.length === 1 && pr.rows[0].out === 5900 && /^Payment /.test(pr.rows[0].doc), pr.rows);
}

// ================= Task 8: 15.06–15.10. Figures by hand.
{
  const { party, addUser, editParty } = require('./lib.js');
  const led = c => Store.find('mdm.ledger', l => String(l.code) === String(c))[0];
  const owner = addUser(dt, 'Thomas Owner', 'thomas@fin.in', ['OWNER']);
  const accU = Auth.user(acc), day = n => dtYmd_(new Date(dtDay_().getTime() + n * 864e5)), yesterday = day(-1);
  const taxes = ok(api('items.get', {}, dt), 'taxes').taxes, g18 = taxes.find(t => t.rate === 18).id, g0 = (taxes.find(t => t.rate === 0) || {}).id;
  const postV = (x, w) => { x = Store.get('fin.voucher', x.id); return ok(api('vouchers.post', { id: x.id, version: x.version }, acc), 'post ' + w); };
  const setS = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); ok(api('settings.save', { key, version: s.version, value }, dt), key); };
  const sub8 = (rr, k) => (rr.subtotals || []).find(s => s.key === k) || { totals: {} };

  // ---- 15.06 Receivables and payables by age. Customer D: bills of ₹1,000 due 10 days ago (₹500 received), ₹2,000 due 40 days ago
  // and ₹3,000 due 100 days ago (each made 110 days ago; nil rated, so the bill is the amount): 1–30 ₹500, 31–60 ₹2,000, 91–180
  // ₹3,000, total ₹5,500. Vendor E, micro: an expense bill of ₹4,000 dated 60 days ago, due 50 days ago: 31–60 ₹4,000, an MSME bill
  // past 45 days. As on yesterday (before the receipt): 1–30 ₹1,000, total ₹6,000.
  const Dc = ok(api('parties.save', party({ name: 'Devi Stores', phone: '9847066601', gstin: '32AADFD1234K1Z1' }), acct), 'D').party;
  ok(editParty(acc, Dc.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'credit D');
  const DcId = Store.find('mdm.customer', c => c.party_id === Dc.id)[0].id;
  const svc = ok(api('items.save', { name: 'Exempt service', kind: 'service', base_uom: 'NOS', hsn_sac: '999293', tax_code_id: g0, rate: 1000 }, dt), 'svc').item;
  ok(api('items.verifyTax', { id: svc.id, version: svc.version }, acct), 'svc tax');
  const dues = [[1000, 10], [2000, 40], [3000, 100]].map(([amt, late]) => ({ late, b: ok(api('invoices.direct', { customerId: DcId, date: today, lines: [{ itemId: svc.id, qty: 1, uom: 'NOS', rate: amt, discount: 0 }] }, acct), 'due bill') }));
  dues.forEach(x => { x.oi = Store.find('fin.open_item', o => o.side === 'receivable' && o.document_no === x.b.no)[0]; Tx.run('t', accU, tx => tx.update('fin.open_item', x.oi.id, { document_date: dtDay_(day(-110)), due_date: dtDay_(day(-x.late)) })); });
  check('15.06: the three bills are ₹1,000, ₹2,000 and ₹3,000', dues.map(x => Number(x.oi.amount)).join() === '1000,2000,3000', dues.map(x => x.oi.amount));
  const E = ok(api('parties.save', party({ name: 'Eswar Micro Works', phone: '9847066602', gstin: '32AAEFE1234K1Z2', customer: false, vendor: true }), acct), 'E').party;
  Tx.run('t', accU, tx => tx.update('mdm.party', E.id, { msme_category: 'micro' }));
  postV(ok(api('vouchers.save', { kind: 'expense_bill', narration: 'E-1', party_id: E.id, voucher_date: day(-60), vendor_bill_no: 'E-1', vendor_bill_date: day(-60), due_date: day(-50), lines: [{ ledger_id: led('5530').id, amount: 4000 }] }, acct), 'E-1'), 'E-1');
  let a = run('dues_age', acc, { to: yesterday, party: Dc.id }), ar = a.rows[0] || {};
  check('15.06 as on yesterday (the receipt not yet made): 1–30 ₹1,000, 31–60 ₹2,000, 91–180 ₹3,000, total ₹6,000', a.rows.length === 1 && ar.b30 === 1000 && ar.b60 === 2000 && ar.b180 === 3000 && ar.total === 6000, a.rows);
  ok(api('receipts.create', { partyId: Dc.id, amount: 500, mode: 'neft_rtgs', instrument_no: 'UTR-D1', bank_account_id: B.bank.id, billIds: [dues[0].oi.id] }, acc), 'receipt D');
  a = run('dues_age', acc, { to: today, party: Dc.id }); ar = a.rows[0] || {};
  check('15.06: the columns', a.columns.map(c => c.label).join('|') === 'To receive or to pay|Party|MSME|Not yet due|1–30 days|31–60 days|61–90 days|91–180 days|Over 180 days|On account|Total|MSME past 45 days|Most days late', a.columns.map(c => c.label));
  check('15.06 receivable by hand: 1–30 ₹500, 31–60 ₹2,000, 91–180 ₹3,000, total ₹5,500', a.rows.length === 1 && ar.side === 'app.receivable' && ar.party === 'Devi Stores' && ar.nd === 0 && ar.b30 === 500 && ar.b60 === 2000 && ar.b90 === 0 && ar.b180 === 3000 && ar.bx === 0 && ar.total === 5500 && ar.oldest === 100, ar);
  check('15.06: on yesterday each bill is worked out from the receipts made up to it', run('dues_age', acc, { to: yesterday, party: Dc.id }).rows[0].b30 === 1000);
  a = run('dues_age', acc, { to: today, party: E.id }); ar = a.rows[0] || {};
  check('15.06 payable by hand: 31–60 ₹4,000, marked MSME, ₹4,000 past 45 days', a.rows.length === 1 && ar.side === 'app.payable' && ar.b60 === 4000 && ar.total === 4000 && ar.msme === 'yes' && ar.msmeLate === 4000, ar);
  a = run('dues_age', acc, { to: today });
  check('15.06: totals per side, none of both together', sub8(a, 'app.receivable').totals.total > 0 && sub8(a, 'app.payable').totals.total > 0 && colOf(a)('total').total == null && (a.subtotals || []).map(s => s.key).join() === 'app.receivable,app.payable', a.subtotals);
  check('15.06: the side filter keeps one side', run('dues_age', acc, { to: today, side: 'payable' }).rows.every(x => x.side === 'app.payable') && run('dues_age', acc, { to: today, side: 'receivable' }).rows.every(x => x.side === 'app.receivable'));
  check('15.06: Statements and ageing gives the same buckets (one ageing)', (() => { const s = ok(api('statements.ageing', { side: 'receivable', asOn: today }, acc), 'ag'); const x = s.rows.find(y => y.partyId === Dc.id); return x.buckets['1-30'] === 500 && x.buckets['31-60'] === 2000 && x.buckets['91-180'] === 3000 && x.total === 5500; })());
  const ex6 = run('dues_age', exec, { to: today });
  check('15.06 for a sales executive (receipts only): customers only, no vendor', ex6.rows.length && ex6.rows.every(x => x.side === 'app.receivable') && !ex6.rows.some(x => x.party === 'Eswar Micro Works'), ex6.rows.map(x => x.side + ':' + x.party));
  const pexec8 = addUser(dt, 'Pooja Purchase', 'pooja@fin.in', ['PURCHASE_EXEC']), pe6 = run('dues_age', pexec8, { to: today });
  check('15.06 for a payment-only role (Purchase executive): vendors only, no customer', pe6.rows.length && pe6.rows.every(x => x.side === 'app.payable') && pe6.rows.some(x => x.party === 'Eswar Micro Works'), pe6.rows.map(x => x.side + ':' + x.party));
  check('15.06: the side choices are only the sides the person may see', JSON.stringify((ok(api('registers.list', {}, exec), 'l').registers.find(x => x.id === 'dues_age') || {}).choices) === '{"side":["app.receivable"]}' &&
    JSON.stringify((ok(api('registers.list', {}, acc), 'l').registers.find(x => x.id === 'dues_age') || {}).choices) === '{"side":["app.receivable","app.payable"]}');

  // ---- 15.07 Fixed asset register: drop107's lathe. Bill 1,00,000 + installing 20,000 − credit 5,000 = 1,15,000, 5 % kept = 5,750,
  // put to use 1 Jul 2026 in the Workshop, 180 months = 5,479 days. Depreciation to 30 Sep (92 days): 1,09,250 × 92 ÷ 5,479 = 1,834.46.
  // Written-down value 1,13,165.54.
  const bankLed = Store.get('mdm.bank_account', B.bank.id).ledger_id;
  const co = Store.all('mdm.company')[0].id, cap = led('1500'), cwip = Store.get('mdm.ledger', Config.setting(co, 'ledger.cwip', ''));
  const jv7 = (l, amt, date, rev) => postV(ok(api('vouchers.save', { kind: 'journal', voucher_date: date, narration: 'Lathe', lines: [{ ledger_id: l.id, debit: rev ? 0 : amt, credit: rev ? amt : 0 }, { ledger_id: bankLed, debit: rev ? amt : 0, credit: rev ? 0 : amt }] }, acct), 'jv'), 'jv');
  jv7(cap, 100000, '2026-06-01'); jv7(cwip, 20000, '2026-06-10'); jv7(cap, 5000, '2026-06-12', true);
  let fa = ok(api('fa.get', {}, acct), 'fa');
  const W = (date, amt) => fa.waiting.find(w => w.date === date && w.left === amt).id, pm = fa.classes.find(c => c.name === 'Plant and machinery'), compC = fa.classes.find(c => c.name === 'Computers');
  fa = ok(api('fa.save', { kind: 'capitalise', name: 'Lathe', classId: pm.id, put: '2026-07-01', sources: [{ id: W('2026-06-01', 100000) }, { id: W('2026-06-10', 20000) }, { id: W('2026-06-12', -5000) }], serial: 'LX-1', place: 'Workshop' }, acct), 'lathe');
  ok(api('fa.post', { ids: [fa.drafts[0].id] }, acc), 'post lathe');
  const dr = ok(api('fa.depSave', { to: '2026-09-30' }, acct), 'run').runs[0]; ok(api('fa.depPost', { id: dr.id, version: dr.version }, acc), 'post run');
  check('15.07: drop107\'s run to 30 September for the lathe: 1,834.46', dr.total === 1834.46, dr);
  let f7 = run('assets', acc, { to: '2026-09-30' }), lr = f7.rows.find(x => /Lathe/.test(x.asset)) || {};
  check('15.07: the columns', f7.columns.map(c => c.label).join('|') === 'Asset|Class|Place|Put to use|Cost|Depreciation to date|Written-down value', f7.columns.map(c => c.label));
  check('15.07 as on 30 Sep by hand: cost ₹1,15,000, depreciation ₹1,834.46, written-down value ₹1,13,165.54, Plant and machinery, Workshop, put to use 1 Jul', f7.rows.length === 1 && lr.cost === 115000 && lr.dep === 1834.46 && lr.wdv === 113165.54 && lr.cls === 'Plant and machinery' && lr.place === 'Workshop' && dtYmd_(dtDay_(lr.put)) === '2026-07-01', f7.rows);
  const f29 = run('assets', acc, { to: '2026-09-29' }).rows[0] || {};
  check('15.07 as on 29 Sep: no depreciation booked yet, the value is the cost', f29.dep === 0 && f29.wdv === 115000, f29);
  const sch = ok(api('fa.schedule', { year: '2026-27' }, acct), 'sch'), sp = sch.rows.find(x => x.name === 'Plant and machinery');
  f7 = run('assets', acc, { to: '2027-03-31' });
  check('15.07 at the year end equals fa.schedule for the class: cost = closing, depreciation = closing depreciation, value = net', sub8(f7, 'Plant and machinery').totals.cost === sp.close && sub8(f7, 'Plant and machinery').totals.dep === sp.accClose && sub8(f7, 'Plant and machinery').totals.wdv === sp.net && colOf(f7)('wdv').total === sch.total.net, [f7.subtotals, sp]);
  check('15.07: the class and place filters', run('assets', acc, { to: '2026-09-30', cls: pm.id }).rows.length === 1 && run('assets', acc, { to: '2026-09-30', cls: compC.id }).rows.length === 0 && run('assets', acc, { to: '2026-09-30', loc: 'Workshop' }).rows.length === 1 && run('assets', acc, { to: '2026-09-30', loc: 'Yard' }).rows.length === 0);
  const l7 = ok(api('registers.list', {}, acc), 'l7');
  check('15.07: the classes and places are offered', l7.classes.some(c => c.id === pm.id) && l7.places.some(p => p.id === 'Workshop'), [l7.classes, l7.places]);

  // ---- 15.08 Budget and actual: ₹1,000 a month on 5520 Telephone and internet; spent ₹1,000 in April, ₹1,000 in May, ₹500 in June.
  // To date at 30 June (three months): budget ₹3,000, actual ₹2,500, left ₹500, used 83.3 %.
  [['2026-04-15', 1000], ['2026-05-15', 1000], ['2026-06-15', 500]].forEach(([d, amt]) => postV(ok(api('vouchers.save', { kind: 'journal', voucher_date: d, narration: 'Phone bill', lines: [{ ledger_id: led('5520').id, debit: amt }, { ledger_id: led('2500').id, credit: amt }] }, acct), 'phone'), 'phone'));
  ok(api('modules.apply', { changes: [{ code: 'X7', on: false }], reason: 'test' }, dt), 'X7 off');
  check('15.08 is not offered while budgets (X7) are off', !ok(api('registers.list', {}, acc), 'l').registers.some(x => x.id === 'budget'));
  ok(api('modules.apply', { changes: [{ code: 'X7', on: true }], reason: 'test' }, dt), 'X7 on');
  let bg = ok(api('bud.save', { year: '2026-27', name: 'Company plan', lines: [{ ledgerId: led('5520').id, months: Array(12).fill(1000) }] }, acct), 'bud');
  bg = ok(api('bud.submit', { id: bg.id, version: bg.version }, acct), 'submit'); ok(api('bud.decide', { id: bg.id, version: bg.version, decision: 'approve' }, owner), 'approve');
  const b8 = run('budget', acc, { year: '2026-27', to: '2026-06-30' }), br = b8.rows.find(x => /5520/.test(x.ledger)) || {};
  check('15.08: the columns, and no committed column', b8.columns.map(c => c.label).join('|') === 'Ledger|Kind|Budget to date|Actual|Left|Used %' && !b8.columns.some(c => /order|commit|approval/i.test(c.label)), b8.columns.map(c => c.label));
  check('15.08 by hand: budget ₹3,000, actual ₹2,500, left ₹500, used 83.3 %', br.budget === 3000 && br.actual === 2500 && br.left === 500 && br.pct === 83.3 && br.kind === 'app.expense', br);
  const rep = ok(api('bud.report', { year: '2026-27', upto: '2026-06' }, acc), 'rep').rows.find(x => x.code === '5520');
  check('15.08 is Budget and actual\'s own figures (bud.report)', rep.budget === br.budget && rep.actual === br.actual && rep.diff === br.left, rep);
  check('15.08: totals per kind; expenses ₹3,000 budget, ₹2,500 actual', sub8(b8, 'app.expense').totals.budget === 3000 && sub8(b8, 'app.expense').totals.actual === 2500, b8.subtotals);
  check('15.08: the years are offered', ok(api('registers.list', {}, acc), 'l').years.some(y => y.id === '2026-27'));

  // ---- 15.09 Bank reconciliation status: drop104's account. Books: opening 1,00,000; a cheque of 5,000 on 20 Oct (before the first
  // statement); November to the 17th +5,000 −8,000 −2,000 −2,000 −3,000 +1,500 = 86,500. The bank 89,532 on the 17th. Four lines
  // match by themselves; as on the 17th: 86,500 + not presented 4,000 + not in the books −5,968 + left from before 5,000 = 89,532.
  ok(api('banks.save', { name: 'Federal Bank current', kind: 'current', bank_name: 'Federal Bank', branch_name: 'Kochi', account_no: '14550200001234', account_no_confirm: '14550200001234', ifsc: 'FDRL0001455' }, acc), 'bank');
  const fb = Store.find('mdm.bank_account', x => x.bank_name === 'Federal Bank')[0];
  ok(api('coa.ledgerSave', { code: '3000', name: 'Share capital', ledger_group_id: Store.find('mdm.ledger_group', g => g.name === 'Capital and opening balances')[0].id }, acc), 'capital');
  const fyS = Store.find('mdm.fiscal_year', y => y.status === 'open')[0].start_date;
  const jb = (type, date, dr2, cr, amt) => Tx.run('t', accU, tx => Ledger.post(tx, accU, { voucherType: type, date: dtDay_(date), sourceTable: 'test', sourceId: Utilities.getUuid(), module: 'C1', narration: 'Rent', lines: [{ ledger_id: dr2, debit: amt }, { ledger_id: cr, credit: amt }] }));
  jb('opening', fyS, fb.ledger_id, led('3000').id, 100000);
  const mf = ok(api('parties.save', party({ name: 'Micro Fab', phone: '9847000401', customer: false, vendor: true }), acct), 'mf').party;
  const rec4 = (amount, mode, no, date) => ok(api('receipts.create', { partyId: B.reg.partyId, amount, mode, instrument_no: no, receipt_date: date, bank_account_id: fb.id }, acc), 'receipt ' + no);
  const pay4 = (amount, mode, no, date) => ok(api('payments.create', { partyId: mf.id, amount, mode, instrument_no: no, payment_date: date, bank_account_id: fb.id }, acc), 'payment ' + no);
  jb('journal', '2026-10-20', led('5530').id, fb.ledger_id, 5000);
  rec4(5000, 'cheque', '000123', '2026-11-02'); pay4(8000, 'cheque', '445566', '2026-11-04'); jb('journal', '2026-11-06', led('5530').id, fb.ledger_id, 2000); jb('journal', '2026-11-07', led('5530').id, fb.ledger_id, 2000);
  pay4(3000, 'neft_rtgs', 'UTR777001', '2026-11-10'); rec4(1500, 'upi', 'UPI99887', '2026-11-12'); pay4(1000, 'cheque', '445567', '2026-11-18'); rec4(700, 'cheque', '000124', '2026-11-19');
  const H = ['Txn Date', 'Description', 'Ref No./Cheque No.', 'Debit', 'Credit', 'Balance'];
  const SL = [['03/11/2026', 'CHQ PAID 440011', '440011', '5,000.00', '', '95,000.00'], ['05/11/2026', 'CLG SHARMA TRADERS', '123', '', '5,000.00', '1,00,000.00'], ['06/11/2026', 'RENT', '', '2,000.00', '', '98,000.00'], ['07/11/2026', 'RENT', '', '2,000.00', '', '96,000.00'],
    ['09/11/2026', 'CHQ PAID', '445566', '8,000.00', '', '88,000.00'], ['10/11/2026', 'NEFT-UTR777001-MICRO FAB', '', '3,000.00', '', '85,000.00'], ['13/11/2026', 'UPI CREDIT', '', '', '1,500.00', '86,500.00'], ['14/11/2026', 'SMS CHARGES', '', '118.00', '', '86,382.00'],
    ['15/11/2026', 'INT.PD', '', '', '250.00', '86,632.00'], ['16/11/2026', 'NEFT-N555001-SHARMA', 'N555001', '', '4,000.00', '90,632.00'], ['17/11/2026', 'IMPS MICRO', 'P900100', '600.00', '', '90,032.00'], ['17/11/2026', 'ATM WDL', '', '500.00', '', '89,532.00']];
  const imp = ok(api('brc.import', { bankId: fb.id, rows: [['Account statement'], ['Account no', 'XXXX1234'], [], H].concat(SL), fileName: 'nov.csv' }, acct), 'import');
  check('15.09: drop104\'s statement brought in, four lines matched by themselves', imp.brought === 12 && imp.matched === 4, [imp.brought, imp.matched]);
  let b9 = run('bank_recon', acc, { to: '2026-11-17', bank: fb.id });
  const r9 = b9.rows[0] || {};
  check('15.09: the columns', b9.columns.map(c => c.label).join('|') === 'Bank account|Book balance|Statement balance|Not yet presented|Not yet credited|Not in the books|Left from before|Difference|Last statement line|Last finished', b9.columns.map(c => c.label));
  check('15.09 as on 17 Nov by hand: books ₹86,500, bank ₹89,532, not presented ₹4,000, not credited 0, not in the books −₹5,968, left from before ₹5,000, no difference', b9.rows.length === 1 && r9.book === 86500 && r9.bank === 89532 && r9.np === 4000 && r9.nc === 0 && r9.nb === -5968 && r9.start === 5000 && r9.diff === 0 && r9.finished === '' && dtYmd_(dtDay_(r9.last)) === '2026-11-17', r9);
  const st9 = ok(api('brc.statement', { bankId: fb.id, asOn: '2026-11-17' }, acct), 'st');
  check('15.09 is the reconciliation statement\'s own figures (brc.statement)', st9.book === r9.book && st9.bank === r9.bank && st9.notPresented === r9.np && st9.notCredited === r9.nc && st9.notInBooks === r9.nb && st9.start === r9.start && st9.difference === r9.diff, st9);
  b9 = run('bank_recon', acc, { to: '2026-11-17' });
  const r0 = b9.rows.find(x => x.id === B.bank.id) || {};
  check('15.09: an account with no statement shows its book balance only', b9.rows.length === 2 && r0.bank === '' && r0.np === '' && typeof r0.book === 'number', b9.rows);

  // ---- 15.10 Expense bills by vendor and ledger, bills of 20 Nov. Vendor V: ₹1,000 + 18 % = ₹1,180 (travel, paid); ₹2,000 + 18 %
  // = ₹2,360 with ₹200 TDS (travel, unpaid: due ₹2,160). Vendor W: ₹500, no GST (staff welfare, paid). V: taxable ₹3,000, GST ₹540,
  // TDS ₹200, total ₹3,340, paid ₹1,180, due ₹2,160; W: ₹500 paid. All: ₹3,840; travel ₹3,340, staff welfare ₹500.
  setS('tds.enabled', 'yes');
  const prof = Store.find('mdm.tax_code', t => t.kind === 'tds' && /professional/.test(t.name))[0];
  Tx.run('t', accU, tx => tx.update('mdm.tax_code', prof.id, { threshold_annual: '' }));   // the yearly limit taken off, so a small bill shows its TDS
  const V = ok(api('parties.save', party({ name: 'Vinod Consultants', gstin: '32AAFFV5678K1Z3', phone: '9847066603', customer: false, vendor: true }), acct), 'V').party;
  const Wv = ok(api('parties.save', party({ name: 'Welfare Canteen', phone: '9847066604', customer: false, vendor: true }), acct), 'W').party;
  const eb10 = (v, no, amt, ledger, o) => postV(ok(api('vouchers.save', Object.assign({ kind: 'expense_bill', narration: no, party_id: v.id, vendor_bill_no: no, vendor_bill_date: '2026-11-20', lines: [Object.assign({ ledger_id: led(ledger).id, amount: amt }, (o || {}).gst ? { tax_code_id: g18 } : {})] }, (o || {}).head || {}), acct), no), no);
  eb10(V, 'V-1', 1000, '5500', { gst: true }); eb10(V, 'V-2', 2000, '5500', { gst: true, head: { tds_tax_code_id: prof.id } }); eb10(Wv, 'W-1', 500, '5510');
  const oiOf = no => Store.find('fin.open_item', x => x.side === 'payable' && String(x.document_no).indexOf(no + ' (') === 0)[0];
  ok(api('payments.create', { partyId: V.id, amount: 1180, mode: 'neft_rtgs', instrument_no: 'UTR-V1', bank_account_id: B.bank.id, billIds: [oiOf('V-1').id] }, acc), 'pay V');
  ok(api('payments.create', { partyId: Wv.id, amount: 500, mode: 'neft_rtgs', instrument_no: 'UTR-W1', bank_account_id: B.bank.id, billIds: [oiOf('W-1').id] }, acc), 'pay W');
  check('15.10: the second bill of V has ₹200 TDS', Number(Store.find('fin.voucher', x => x.vendor_bill_no === 'V-2')[0].tds_amount) === 200);
  const e10 = run('expense_bills', acc, { from: '2026-11-20', to: '2026-11-20' }), c10 = colOf(e10);
  check('15.10: the columns', e10.columns.map(c => c.label).join('|') === 'Date|Bill|Vendor|Ledger|Taxable value|GST|TDS|Total|Paid|Due', e10.columns.map(c => c.label));
  const vS = sub8(e10, 'Vinod Consultants').totals, wS = sub8(e10, 'Welfare Canteen').totals;
  check('15.10 V by hand: taxable ₹3,000, GST ₹540, TDS ₹200, total ₹3,340, paid ₹1,180, due ₹2,160', e10.rows.length === 3 && vS.taxable === 3000 && vS.gst === 540 && vS.tds === 200 && vS.total === 3340 && vS.paid === 1180 && vS.due === 2160, e10.subtotals);
  check('15.10 W by hand: ₹500, no GST, paid', wS.taxable === 500 && wS.gst === 0 && wS.total === 500 && wS.paid === 500 && wS.due === 0, wS);
  check('15.10 totals by hand: ₹3,840 in all, paid ₹1,680, due ₹2,160', c10('total').total === 3840 && c10('paid').total === 1680 && c10('due').total === 2160 && c10('taxable').total === 3500 && c10('gst').total === 540 && c10('tds').total === 200, e10.columns.map(c => c.k + '=' + c.total));
  const lt = k => ((e10.subtotals || []).find(s => s.by === 'ledger' && String(s.key).indexOf(k) === 0) || { totals: {} }).totals;
  check('15.10 per ledger: 5500 travel ₹3,340, 5510 staff welfare ₹500', lt('5500').total === 3340 && lt('5510').total === 500, e10.subtotals);
  check('15.10: per vendor first, then per ledger', (e10.subtotals || []).map(s => s.by).join() === 'vendor,vendor,ledger,ledger', (e10.subtotals || []).map(s => s.by + ':' + s.key));
  check('15.10: the vendor and ledger filters', run('expense_bills', acc, { from: '2026-11-20', to: '2026-11-20', vendor: V.id }).rows.length === 2 && run('expense_bills', acc, { from: '2026-11-20', to: '2026-11-20', ledger: led('5510').id }).rows.length === 1);
  // the same vendor bill number from two vendors: each bill finds its own open item (through its own journal), so V's unpaid ₹590
  // (₹500 + 18 %) stays due and W's ₹300 (no GST), paid, shows paid
  eb10(V, 'X-9', 500, '5500', { gst: true }); eb10(Wv, 'X-9', 300, '5510');
  const wX = Store.find('fin.voucher', x => x.vendor_bill_no === 'X-9' && x.party_id === Wv.id)[0], oiW = Store.find('fin.open_item', x => x.side === 'payable' && x.journal_line_id && Store.find('fin.journal_line', l => l.id === x.journal_line_id && l.journal_entry_id === wX.journal_entry_id).length)[0];
  ok(api('payments.create', { partyId: Wv.id, amount: 300, mode: 'neft_rtgs', instrument_no: 'UTR-W9', bank_account_id: B.bank.id, billIds: [oiW.id] }, acc), 'pay W X-9');
  const xs = (Store.find('fin.voucher', x => x.vendor_bill_no === 'X-9'));
  Tx.run('t', Auth.user(acc), tx => xs.forEach(x => tx.update('fin.voucher', x.id, { vendor_bill_date: dtDay_('2026-11-21') })));
  const e9 = run('expense_bills', acc, { from: '2026-11-21', to: '2026-11-21' }), rV = e9.rows.find(x => x.vendor === 'Vinod Consultants') || {}, rW = e9.rows.find(x => x.vendor === 'Welfare Canteen') || {};
  check('15.10: two bills numbered X-9 from two vendors each find their own open item: V ₹590 due, W ₹300 paid', e9.rows.length === 2 && rV.total === 590 && rV.due === 590 && rV.paid === 0 && rW.total === 300 && rW.paid === 300 && rW.due === 0, e9.rows);
  check('15.10: the ledgers are offered', ok(api('registers.list', {}, acc), 'l').ledgers.some(x => x.id === led('5510').id));

  // ---- each refused to a person without its right
  const fund = addUser(dt, 'Fathima Fund', 'fathima@fin.in', ['ACCOUNTANT']);   // vouchers only: receipts, payments, budgets and the bank taken away
  ok(api('access.save', { userId: Store.find('mdm.user', u => u.login === 'fathima@fin.in')[0].id, reason: 'test', changes: ['fin.receipt.view', 'fin.payment.view', 'fin.budget.view', 'fin.bank_recon.view'].map(code => ({ code, state: 'deny' })) }, sup), 'deny fund');
  const fl = ok(api('registers.list', {}, fund), 'fund list').registers.map(x => x.id);
  check('an accountant with only vouchers (no receipts, payments, budgets or bank) sees 15.10, not 15.06, 15.08 or 15.09', fl.includes('expense_bills') && !fl.includes('dues_age') && !fl.includes('budget') && !fl.includes('bank_recon'), fl);
  check('…and cannot run them', ['dues_age', 'budget', 'bank_recon'].every(id => { const x = api('registers.run', { id }, fund); return !x.ok && x.errors[0].code === 'no_access'; }));
  const dn = addUser(dt, 'Dinesh Denied', 'dinesh@fin.in', ['ACCOUNTANT']);
  ok(api('access.save', { userId: Store.find('mdm.user', u => u.login === 'dinesh@fin.in')[0].id, reason: 'test', changes: ['fin.depreciation_run.view', 'fin.budget.view', 'fin.bank_recon.view', 'fin.voucher.view'].map(code => ({ code, state: 'deny' })) }, sup), 'deny');
  const dl = ok(api('registers.list', {}, dn), 'dn list').registers.map(x => x.id);
  check('an accountant without the depreciation, budget, reconciliation and voucher rights sees 15.06 but not 15.07–15.10', dl.includes('dues_age') && ['assets', 'budget', 'bank_recon', 'expense_bills'].every(id => !dl.includes(id)), dl);
  check('…and cannot run them', ['assets', 'budget', 'bank_recon', 'expense_bills'].every(id => { const x = api('registers.run', { id }, dn); return !x.ok && x.errors[0].code === 'no_access'; }));
  check('15.06–15.10 make a PDF with their filters', [['dues_age', { to: today, side: 'app.payable', party: E.id }], ['assets', { to: '2026-09-30', cls: pm.id, loc: 'Workshop' }], ['budget', { year: '2026-27', to: '2026-06-30' }], ['bank_recon', { to: '2026-11-17', bank: fb.id }], ['expense_bills', { from: '2026-11-20', to: '2026-11-20', ledger: led('5500').id }]]
    .every(([id, p]) => { const x = api('registers.pdf', Object.assign({ id }, p), acc); return x.ok && /^data:application\/pdf/.test(x.data.dataUrl); }));
  const el8 = ok(api('registers.list', {}, exec), 'exec').registers.map(x => x.id);
  check('a sales executive sees 15.06, not 15.07–15.10 (15.07 shows values: fin.depreciation_run.view, as the Fixed assets screen)', el8.includes('dues_age') && ['assets', 'budget', 'bank_recon', 'expense_bills'].every(id => !el8.includes(id)), el8);
  check('…and cannot run 15.07', (() => { const x = api('registers.run', { id: 'assets' }, exec); return !x.ok && x.errors[0].code === 'no_access'; })());
}

// ---- access: the sales executive has no fin.journal_entry.view
const el = ok(api('registers.list', {}, exec), 'exec list').registers;
check('a sales executive does not see 15.01, 15.02 or 15.05', !el.some(x => ['day_book', 'vouchers', 'input_gst'].indexOf(x.id) >= 0), el.map(x => x.no));
check('a sales executive sees 15.03 and 15.04 (receipts and bills)', el.some(x => x.id === 'money') && el.some(x => x.id === 'output_gst'), el.map(x => x.no));
const er = api('registers.run', { id: 'day_book' }, exec);
check('a sales executive cannot run 15.01', !er.ok && er.errors[0].code === 'no_access', er);
check('the Reports tile shows for the Accountant', ok(api('me', {}, acct), 'me').tiles.some(t => t.a === 'registers'));

// ---- every register runs as the DigiTrans account and as the client's Super admin
const from = '2000-01-01', to = new Date(Date.now() + 19800000 + 864e5 * 2).toISOString().slice(0, 10);
[['the DigiTrans account', dt], ['the client\'s Super admin', sup]].forEach(([who, t]) => {
  const regs = ok(api('registers.list', {}, t), who).registers;
  check(who + ' sees every register (' + regs.length + ')', regs.length === REGISTERS_.length, regs.map(x => x.no));
  regs.forEach(x => { const a = api('registers.run', { id: x.id, from, to }, t); check(who + ': ' + x.no + ' ' + x.title + ' runs', a.ok && Array.isArray(a.data.rows), a.errors || a); });
});

// ---- the PDF of 15.05 shows the credit in words and the totals
const pdf = ok(api('registers.pdf', { id: 'input_gst', from: today, to: today }, acc), 'pdf');
const html = Buffer.from(pdf.dataUrl.split(',')[1], 'base64').toString('utf8');
check('the PDF has 15.05 with its totals and the credit in words', /INPUT GST BY BILL/i.test(html) && /19,000/.test(html) && /Blocked/.test(html) && /1,800/.test(html) && !/app\./.test(html), html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 1200));
// ---- RF11: an entry of any other kind (here a donation, FUND) on a cash account shows only with fin.journal_entry.view: ₹700 into cash
{
  const cashLed = Store.get('mdm.bank_account', B.cash.id).ledger_id, don = Store.find('mdm.ledger', l => String(l.code) === '4965')[0];
  Tx.run('t', Auth.user(acc), tx => Ledger.post(tx, Auth.user(acc), { voucherType: 'receipt', date: dtDay_(), sourceTable: 'ops.donation', sourceId: Utilities.getUuid(), module: 'FUND', narration: 'Donation test', lines: [{ ledger_id: cashLed, debit: 700 }, { ledger_id: don.id, credit: 700 }] }));
  const a = run('money', acc, { bank: B.cash.id }), e = run('money', exec, { bank: B.cash.id });
  check('15.03: another kind of entry (a donation) shows to Accounts, with its narration, ₹700 into cash; the sales executive (no fin.journal_entry.view) does not see it', a.rows.length === 1 && a.rows[0].in === 700 && a.rows[0].doc === 'Donation test' && e.rows.length === 0, [a.rows, e.rows]);
}
done();
