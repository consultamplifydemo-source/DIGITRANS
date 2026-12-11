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
const GROUP = { '15.01': 'books', '15.02': 'books', '15.03': 'books', '15.04': 'tax', '15.05': 'tax', '10.24': 'tax', '11.01': 'money', '11.02': 'money', '11.03': 'money', '11.04': 'money', '10.13': 'checks', '12.02': 'checks' };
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
  check('15.03: the payment voucher out ₹1,000 and its reversal in ₹1,000, on the bank', r.rows.length === 4 && r.rows.some(x => x.doc === 'Voucher ' + pv.no && x.out === 1000) && r.rows.some(x => x.doc === 'Voucher ' + rv.no + ' (reverses ' + pv.no + ')' && x.in === 1000 && x.account === r.rows[0].account), r.rows);
  check('15.03 totals by hand: in ₹12,600, out ₹6,900, net ₹5,700', col('in').total === 12600 && col('out').total === 6900 && col('net').total === 5700, r.columns.map(c => c.k + '=' + c.total));
  const ex = run('money', exec);
  check('15.03 for a sales executive (receipts only): the receipt ₹11,600, no payment and no voucher', ex.rows.length === 1 && ex.rows[0].in === 11600 && /^Receipt /.test(ex.rows[0].doc), ex.rows);
  const pexec = require('./lib.js').addUser(dt, 'Priya Purchase', 'priya@fin.in', ['PURCHASE_EXEC']);
  const pr = run('money', pexec);
  check('15.03 for a payment-only role (Purchase executive): the ₹5,900 payment, no receipt and no voucher', pr.rows.length === 1 && pr.rows[0].out === 5900 && /^Payment /.test(pr.rows[0].doc), pr.rows);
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
done();
