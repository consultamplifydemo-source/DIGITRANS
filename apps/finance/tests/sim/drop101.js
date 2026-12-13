// Drop 10.1: chart of accounts, opening balances, vouchers and expense bills. Figures worked by hand:
// opening: bank ₹5,00,000 Dr, share capital ₹4,00,000 Cr, opening stock ₹4,000, reserves ₹1,04,000 Cr → nothing left in 3100;
// (Finance app: no stock lists, so the ₹4,000 of stock is an opening balance on a general ledger "Stock in hand (as counted)" under
// the Stock in hand group, entered with the reserves: the same figures);
// expense bill: audit fees ₹10,000 at 18 % (credit allowed) + staff welfare ₹1,000 at 5 % (credit blocked) = ₹12,850 payable;
// a transporter's bill under reverse charge ₹2,000 at 5 % = ₹2,000 payable, ₹100 GST owed by us and claimed back.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || (r.error && r.error.message) || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const co = () => Store.all('mdm.company')[0];
const r2 = n => Math.round(n * 100) / 100;
const led = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];
const bal = code => r2(Store.find('fin.journal_line', l => l.ledger_id === led(code).id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
let r;

// ================= 0. the seed
check('dictionary dd-1.38: vouchers and their lines; Schedule III lines on groups and ledgers', DT.DD_VERSION === 'finance-1.1' && !!Config.table('fin.voucher') && !!Config.table('fin.voucher_line') &&
  Config.table('mdm.ledger_group').cols.some(c => c.n === 'sch3_line') && Config.table('mdm.ledger').cols.some(c => c.n === 'sch3_line'));
check('seed step 40: number series MJ, CT, BP, BR, EB, OB', ['journal_voucher', 'contra_voucher', 'payment_voucher', 'receipt_voucher', 'expense_bill', 'opening_balance'].every(t => Store.find('mdm.number_series', n => n.document_type === t).length === 1));
const tt = Store.find('mdm.transaction_type', t => t.code === 'voucher')[0];
check('the voucher approval type with tiers: L3 up to ₹50,000, L2 up to ₹2,00,000, above that the owner', !!tt && Store.find('mdm.authority_rule', r => r.transaction_type_id === tt.id).map(r => r.authority_level + ':' + Number(r.limit_value)).sort().join() === 'L2:200000,L3:50000');
const grp = name => Store.find('mdm.ledger_group', g => g.name === name)[0];
check('seeded groups are on Schedule III lines (debtors, bank, stock, sales, indirect expenses)', grp('Sundry debtors').sch3_line === 'trade_receivables' && grp('Cash and bank').sch3_line === 'cash_bank' &&
  grp('Stock in hand').sch3_line === 'inventories' && grp('Sales accounts').sch3_line === 'revenue_operations' && grp('Indirect expenses').sch3_line === 'other_expenses');
check('vouchers may post to the bank, not to the customers\' control ledger', Store.get('mdm.ledger', led('1210').id).allow_manual_posting === true && !Store.get('mdm.ledger', led('1100').id).allow_manual_posting);
check('tiles: Accounts Manager has all four; the accountant has the chart, vouchers and expense bills, not opening balances; purchase has none',
  ['coa', 'vouchers', 'expense_bills', 'opening'].every(a => tiles(acc).includes(a)) && ['coa', 'vouchers', 'expense_bills'].every(a => tiles(acct).includes(a)) && !tiles(acct).includes('opening') && !['coa', 'vouchers'].some(a => tiles(pexec).includes(a)), [tiles(acc), tiles(acct)]);

// ================= 1. the chart of accounts
let coa = ok(api('coa.get', {}, acct), 'coa');
check('the accountant reads the chart: groups, ledgers with balances and lines, but cannot change it', coa.groups.length >= 15 && coa.ledgers.some(l => l.code === '1100' && l.control && l.sch3Eff === 'trade_receivables') && !coa.canEdit);
r = api('coa.ledgerSave', { code: '5600', name: 'Audit fees', ledger_group_id: grp('Indirect expenses').id }, acct);
check('…and the accountant cannot add a ledger', !r.ok, err(r));
r = api('coa.groupSave', { name: 'Professional fees', parent_id: grp('Indirect expenses').id, sch3_line: 'trade_receivables' }, acc);
check('a group\'s Schedule III line must fit its kind (an expense group cannot be trade receivables)', !r.ok && /not for expense/.test(err(r)), err(r));
coa = ok(api('coa.groupSave', { name: 'Professional fees', parent_id: grp('Indirect expenses').id }, acc), 'group');
const pf = coa.groups.find(g => g.name === 'Professional fees');
check('a new group sits under Indirect expenses, takes its kind and its line', pf.nature === 'expense' && pf.sch3Eff === 'other_expenses');
r = api('coa.groupSave', { id: pf.id, version: pf.version, name: 'Professional fees', parent_id: grp('Sundry debtors').id }, acc);
check('a group moves only under a group of the same kind', !r.ok && /same kind/.test(err(r)), err(r));
coa = ok(api('coa.ledgerSave', { code: '5600', name: 'Audit fees', ledger_group_id: pf.id }, acc), 'audit fees');
r = api('coa.ledgerSave', { code: '5600', name: 'Another', ledger_group_id: pf.id }, acc);
check('ledger codes are unique', !r.ok && /taken/.test(err(r)), err(r));
const af = coa.ledgers.find(l => l.code === '5600');
check('the new ledger takes vouchers and its group\'s line', af.manual && af.sch3Eff === 'other_expenses' && af.type === 'general');
const cap = grp('Capital and opening balances');
coa = ok(api('coa.ledgerSave', { code: '3000', name: 'Share capital', ledger_group_id: cap.id, sch3_line: 'share_capital' }, acc), 'capital');
coa = ok(api('coa.ledgerSave', { code: '3200', name: 'Reserves and surplus', ledger_group_id: cap.id }, acc), 'reserves');
coa = ok(api('coa.ledgerSave', { code: '2500', name: 'Expenses payable', ledger_group_id: grp('Current liabilities').id }, acc), 'payable');
coa = ok(api('coa.ledgerSave', { code: '5610', name: 'Staff welfare', ledger_group_id: grp('Indirect expenses').id }, acc), 'welfare');
coa = ok(api('coa.ledgerSave', { code: '5620', name: 'Freight on expenses', ledger_group_id: grp('Indirect expenses').id }, acc), 'freight exp');
check('share capital keeps its own line; reserves take the group\'s (other equity)', coa.ledgers.find(l => l.code === '3000').sch3Eff === 'share_capital' && coa.ledgers.find(l => l.code === '3200').sch3Eff === 'other_equity');
const l1100 = coa.ledgers.find(l => l.code === '1100');
r = api('coa.ledgerSave', { id: l1100.id, version: l1100.version, code: '1100', name: 'Customers (control)', ledger_group_id: l1100.groupId, status: 'stopped' }, acc);
check('a ledger the documents post to cannot be stopped', !r.ok && /cannot be stopped/.test(err(r)), err(r));
ok(api('coa.ledgerSave', { id: l1100.id, version: l1100.version, code: '1100', name: 'Trade receivables (control)', ledger_group_id: l1100.groupId, allow_manual_posting: true }, acc), 'rename');
check('…but it can be renamed, and still takes no vouchers', led('1100').name === 'Trade receivables (control)' && !Store.get('mdm.ledger', led('1100').id).allow_manual_posting);

// ================= 2. opening balances
const fy = Store.find('mdm.fiscal_year', y => y.status === 'open')[0], cut = dtYmd_(dtDay_(fy.start_date));
let op = ok(api('opening.get', {}, acc), 'opening');
// Finance app: there is no stock ledger 1300 (no stock); customers and vendors still come from their own lists
check('no cut-over yet; customers and vendors come from their own lists', op.cutover === '' && op.ledgers.find(l => l.code === '1100').fromLists && !op.ledgers.find(l => l.code === '1210').fromLists);
r = api('opening.save', { lines: [{ ledger_id: led('1210').id, debit: 500000 }] }, acc);
check('the cut-over date is needed first', !r.ok && /cut-over/.test(err(r)), err(r));
r = api('opening.save', { cutover: cut, lines: [{ ledger_id: led('1100').id, debit: 4000 }] }, acc);
check('customers are entered as opening dues, not here', !r.ok && /opening dues or opening stock/.test(err(r)), err(r));   // Finance app: 1100 for 1300 (no stock ledger)
op = ok(api('opening.save', { cutover: cut, lines: [{ ledger_id: led('1210').id, debit: 500000 }, { ledger_id: led('3000').id, credit: 400000 }] }, acc), 'opening 1');
check('posted as OB/…: bank ₹5,00,000 Dr, share capital ₹4,00,000 Cr, the ₹1,00,000 left in the opening ledger', /^OB\//.test(op.posted) && bal('1210') === 500000 && bal('3000') === -400000 && op.difference === -100000, op.difference);
check('the cut-over date is set and stays', op.cutover === cut && (r = api('opening.save', { cutover: dtYmd_(dtAddDays_(dtDay_(cut), 5)), lines: [{ ledger_id: led('1210').id, debit: 1 }] }, acc), !r.ok && /stays/.test(err(r))));
// Finance app: no opening stock screen (items.opening is the stores' own); the ₹4,000 counted stock goes on a general ledger instead
ok(api('coa.ledgerSave', { code: '1310', name: 'Stock in hand (as counted)', ledger_group_id: grp('Stock in hand').id }, acc), 'stock ledger');
op = ok(api('opening.get', {}, acc), 'op2');
check('the general stock ledger is entered here, not from lists; ₹1,00,000 still to place', op.difference === -100000 && !op.ledgers.find(l => l.code === '1310').fromLists, op.difference);
r = api('opening.save', { lines: [{ ledger_id: led('1210').id, debit: 500000 }, { ledger_id: led('3000').id, credit: 400000 }] }, acc);
check('saving the same figures again changes nothing', !r.ok && /Nothing changed/.test(err(r)), err(r));
op = ok(api('opening.save', { lines: [{ ledger_id: led('1310').id, debit: 4000 }, { ledger_id: led('3200').id, credit: 104000 }] }, acc), 'opening 2');   // Finance app: the stock ₹4,000 with the reserves
check('reserves ₹1,04,000: a second voucher with only the change; the opening ledger is nil', op.difference === 0 && op.vouchers.length === 2 && bal('3100') === 0, [op.difference, bal('3100')]);

// ================= 3. a journal voucher
r = api('vouchers.save', { kind: 'journal', narration: 'Audit fees for the year', lines: [{ ledger_id: led('5600').id, debit: 10000 }, { ledger_id: led('2500').id, credit: 9000 }] }, acct);
check('debits and credits must agree', !r.ok && /do not agree/.test(err(r)), err(r));
r = api('vouchers.save', { kind: 'journal', narration: 'x', lines: [{ ledger_id: led('5600').id, debit: 10000 }, { ledger_id: led('1100').id, credit: 10000 }] }, acct);
check('a voucher cannot post to a control ledger', !r.ok && /do not post to this ledger/.test(err(r)), err(r));
let jv = ok(api('vouchers.save', { kind: 'journal', narration: 'Audit fees for the year', lines: [{ ledger_id: led('5600').id, debit: 10000 }, { ledger_id: led('2500').id, credit: 10000 }],
  files: [{ dataUrl: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 audit').toString('base64'), name: 'engagement letter.pdf' }] }, acct), 'jv');
check('saved as a draft MJ/… with the attachment filed in Drive', /^MJ\//.test(jv.no) && jv.status === 'draft' && jv.attachments.length === 1 && bal('5600') === 0, jv);
r = api('vouchers.post', { id: jv.id, version: jv.version }, acct);
check('the accountant cannot post (Accounts Manager posts)', !r.ok, err(r));
jv = ok(api('vouchers.post', { id: jv.id, version: jv.version }, acc), 'post jv');
check('posted by the Accounts Manager (₹10,000 is within the L3 tier): audit fees ₹10,000 Dr, expenses payable Cr', jv.status === 'posted' && bal('5600') === 10000 && bal('2500') === -10000 && jv.postedBy === 'Meera Accounts Manager');
check('the accountant is told', Store.find('wf.notification', n => /Voucher MJ\/.* posted/.test(n.body)).length >= 1);
const f = ok(api('vouchers.file', { id: jv.id, fileId: jv.attachments[0].fileId }, acc), 'file');
check('the attachment opens', /^data:application\/pdf;base64,/.test(f.dataUrl));
r = api('vouchers.cancel', { id: jv.id, reason: 'x' }, acc);
check('a posted voucher is reversed, not cancelled', !r.ok && /reversed/.test(err(r)), err(r));
const rev = ok(api('vouchers.reverse', { id: jv.id, reason: 'Booked twice' }, acct), 'reverse');
check('Reverse makes a draft journal with the sides swapped', rev.kind === 'journal' && rev.status === 'draft' && rev.lines[0].credit === 10000 && rev.lines[1].debit === 10000 && /Reverses MJ/.test(rev.narration));
check('the original names its reversal', ok(api('vouchers.get', { id: jv.id }, acc), 'g').reversedNo === rev.no);
r = api('vouchers.reverse', { id: jv.id, reason: 'Again' }, acct);
check('no Reverse button once reversed', !ok(api('vouchers.get', { id: jv.id }, acct), 'g').canReverse); check('a voucher is not reversed twice', !r.ok && /already reversed/.test(err(r)), err(r));
ok(api('vouchers.cancel', { id: rev.id, version: rev.version, reason: 'Not needed after all' }, acct), 'cancel draft');
check('a draft is cancelled with a reason', Store.get('fin.voucher', rev.id).status === 'cancelled');
check('cancelling the reversal frees the original', !Store.get('fin.voucher', jv.id).reversed_voucher_id && ok(api('vouchers.get', { id: jv.id }, acc), 'g').reversedNo === '');
const rev2 = ok(api('vouchers.reverse', { id: jv.id, reason: 'Booked twice' }, acct), 'reverse again');
ok(api('vouchers.cancel', { id: rev2.id, version: rev2.version, reason: 'Not needed after all' }, acct), 'cancel draft 2');

// ================= 4. payments: within the tier, and above it through Approvals
const bank = ok(api('vouchers.lookups', {}, acct), 'lk').banks.find(b => b.kind !== 'cash'), cash = ok(api('vouchers.lookups', {}, acct), 'lk').banks.find(b => b.kind === 'cash');
let pv = ok(api('vouchers.save', { kind: 'payment', narration: 'Audit fees paid', bank_account_id: bank.id, lines: [{ ledger_id: led('2500').id, amount: 10000 }] }, acct), 'pv');
pv = ok(api('vouchers.post', { id: pv.id, version: pv.version }, acc), 'post pv');
check('a payment BP/…: expenses payable cleared, bank down ₹10,000', /^BP\//.test(pv.no) && bal('2500') === 0 && bal('1210') === 490000);
let big = ok(api('vouchers.save', { kind: 'payment', narration: 'Advance rent for the godown', bank_account_id: bank.id, lines: [{ ledger_id: led('5600').id, amount: 250000 }] }, acct), 'big');
big = ok(api('vouchers.post', { id: big.id, version: big.version }, acc), 'post big');
check('₹2,50,000 is above the Accounts Manager\'s tier: it waits for the owner', big.status === 'awaiting_approval' && big.waitingFor.indexOf('Thomas Owner') >= 0 && bal('1210') === 490000, big);
const w = ok(api('approvals.list', {}, owner), 'appr').find(x => x.order && x.order.no === big.no);
check('the owner sees it in Approvals with its lines', !!w && w.lines.length === 2, w);
ok(api('approvals.decide', { stepId: w.stepId, version: w.version, decision: 'approve', comment: 'Agreed' }, owner), 'approve');
check('approved: posted, bank down ₹2,50,000', Store.get('fin.voucher', big.id).status === 'posted' && bal('1210') === 240000);

// ================= 5. contra
const ct = ok(api('vouchers.save', { kind: 'contra', narration: 'Cash drawn for petty expenses', bank_account_id: bank.id, to_bank_account_id: cash.id, amount: 5000 }, acct), 'ct');
ok(api('vouchers.post', { id: ct.id, version: ct.version }, acc), 'post ct');
check('a contra CT/…: bank ₹5,000 to cash', /^CT\//.test(ct.no) && bal('1210') === 235000 && bal('1200') === 5000);

// ================= 6. expense bills
const vend = ok(api('parties.save', party({ name: 'Varghese and Co, Chartered Accountants', gstin: '32AAAFV1234K1Z5', phone: '9847000301', customer: false, vendor: true }), pexec), 'vendor').party;
const lk = ok(api('vouchers.lookups', {}, acct), 'lk'), g18 = lk.gst.find(g => g.rate === 18).id, g5 = lk.gst.find(g => g.rate === 5).id;
check('the expense-bill lookups list the vendor and GST rates', lk.vendors.some(v => v.partyId === vend.id) && !!g18 && !!g5);
let eb = ok(api('vouchers.save', { kind: 'expense_bill', narration: 'Statutory audit 2026-27', party_id: vend.id, vendor_bill_no: 'VC/118', vendor_bill_date: dtYmd_(dtDay_()),
  lines: [{ ledger_id: led('5600').id, amount: 10000, tax_code_id: g18 }, { ledger_id: led('5610').id, amount: 1000, tax_code_id: g5, itc: 'blocked' }] }, acct), 'eb');
check('expense bill EB/…: ₹11,000 + GST ₹1,850 = ₹12,850 payable', /^EB\//.test(eb.no) && eb.taxable === 11000 && eb.tax === 1850 && eb.total === 12850 && eb.payable === 12850, eb);
r = api('vouchers.save', { kind: 'expense_bill', narration: 'again', party_id: vend.id, vendor_bill_no: 'vc/118', vendor_bill_date: dtYmd_(dtDay_()), lines: [{ ledger_id: led('5600').id, amount: 10 }] }, acct);
check('the same bill number from the same vendor is refused this year', !r.ok && /already entered/.test(err(r)), err(r));
r = api('vouchers.save', { kind: 'expense_bill', narration: 'x', party_id: vend.id, vendor_bill_no: 'VC/119', vendor_bill_date: dtYmd_(dtDay_()), lines: [{ ledger_id: led('2500').id, amount: 10 }] }, acct);
check('an expense bill goes to an expense or asset ledger', !r.ok && /expense or an asset ledger/.test(err(r)), err(r));
const in0 = bal('1400') + bal('1410');
eb = ok(api('vouchers.post', { id: eb.id, version: eb.version }, acc), 'post eb');
check('posted: audit fees ₹10,000; input CGST + SGST ₹1,800; staff welfare ₹1,050 (its ₹50 GST blocked, to cost)', bal('5600') === 270000 && r2(bal('1400') + bal('1410') - in0) === 1800 && bal('5610') === 1050, [bal('5600'), bal('5610')]);
const oi = Store.find('fin.open_item', x => x.party_id === vend.id && x.side === 'payable' && x.kind === 'bill')[0];
check('the vendor\'s bill is payable: ₹12,850, due by the payment term', !!oi && Number(oi.amount) === 12850 && oi.document_no === 'VC/118 (' + eb.no + ')');
const pay = ok(api('payments.create', { partyId: vend.id, amount: 12850, mode: 'neft_rtgs', instrument_no: 'UTR-9' }, acc), 'pay');
check('Pay vendors settles it like any bill', pay.settled.length === 1 && pay.settled[0].amount === 12850 && Number(Store.get('fin.open_item', oi.id).balance) === 0);
const gta = ok(api('parties.save', party({ name: 'Malabar Roadways', gstin: '32AAACM4321F1Z9', phone: '9847000302', customer: false, vendor: true }), pexec), 'gta').party;
const rc0 = bal('2160');
let eb2 = ok(api('vouchers.save', { kind: 'expense_bill', narration: 'Transport of office furniture', party_id: gta.id, vendor_bill_no: 'MR-77', vendor_bill_date: dtYmd_(dtDay_()), reverse_charge: true,
  lines: [{ ledger_id: led('5620').id, amount: 2000, tax_code_id: g5 }] }, acct), 'eb2');
check('under reverse charge the vendor is owed ₹2,000; the ₹100 GST is ours to pay', eb2.payable === 2000 && eb2.tax === 100, eb2);
ok(api('vouchers.post', { id: eb2.id, version: eb2.version }, acc), 'post eb2');
check('posted: ₹100 owed under reverse charge and ₹100 claimed back as input', r2(bal('2160') - rc0) === -100 && Number(Store.find('fin.open_item', x => x.party_id === gta.id && x.kind === 'bill')[0].amount) === 2000);
check('the GST lines say reverse charge', Store.find('fin.journal_tax_line', t => t.direction === 'reverse_charge').length === 2);

// ================= 7. the books still balance
const tb = r2(Store.find('fin.journal_line', () => true).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
check('the trial balance is nil', tb === 0, tb);
check('the voucher lists: vouchers and expense bills apart', ok(api('vouchers.list', { kind: 'vouchers' }, acc), 'l').every(v => v.kind !== 'expense_bill') && ok(api('vouchers.list', { kind: 'expense_bill' }, acc), 'l2').length === 2);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
