// Drop 10.4: bank statements, matching, the reconciliation statement and cheques. Figures worked by hand.
// Books: opening 1,00,000; a cheque of 5,000 on 20 Oct (before the first statement) → 95,000 in the books, 1,00,000 at the bank on 1 Nov.
// November in the books up to the 17th: +5,000 −8,000 −2,000 −2,000 −3,000 +1,500 = 86,500; then −1,000 (18th) and +700 (19th).
// The bank: −5,000 +5,000 −2,000 −2,000 −8,000 −3,000 +1,500 −118 +250 +4,000 −600 −500 = 89,532 on the 17th.
// As on the 17th before entering: 86,500 + not presented 4,000 + not in books −5,968 + left from before 5,000 = 89,532.
const { fullLedgers, check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
const acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']);
const cashier = addUser(dt, 'Cathy Cash', 'cathy@demo.in', ['CASHIER']);
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0];
const bal = c => Math.round(Store.find('fin.journal_line', l => l.ledger_id === led(c).id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0) * 100) / 100;
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const day = n => dtYmd_(dtAddDays_(dtDay_(), n));
const accU = Auth.user(acc);
let r;

check('dictionary dd-1.42 and seed step 42: interest ledgers, PDC series, matching settings', DT.DD_VERSION === 'finance-1.0' && ['fin.bank_statement', 'fin.bank_line', 'fin.bank_match', 'fin.bank_recon', 'fin.pdc'].every(t => !!Config.table(t)) && !!led('4940') && !!led('5940') &&
  Config.setting(accU.companyId, 'ledger.bank_interest', '') === led('4940').id && Config.setting(accU.companyId, 'bank.match_days', '') === '3' && Store.find('mdm.number_series', n => n.document_type === 'post_dated_cheque').length === 1);
check('tiles: Accounts has both; sales and purchase neither', ['bank_recon', 'cheques'].every(a => tiles(acct).includes(a)) && !tiles(sales).includes('bank_recon') && !tiles(pexec).includes('bank_recon') && !tiles(sales).includes('cheques'));

// ================= the books
const grp = n => Store.find('mdm.ledger_group', g => g.name === n)[0];
ok(api('coa.ledgerSave', { code: '3000', name: 'Share capital', ledger_group_id: grp('Capital and opening balances').id }, acc), 'capital');
const fy = Store.find('mdm.fiscal_year', y => y.status === 'open')[0];
ok(api('opening.save', { cutover: dtYmd_(dtDay_(fy.start_date)), lines: [{ ledger_id: led('1210').id, debit: 100000 }, { ledger_id: led('3000').id, credit: 100000 }] }, acc), 'opening');
const jv = (date, dr, cr, amt) => Tx.run('t', accU, tx => Ledger.post(tx, accU, { voucherType: 'journal', date: dtDay_(date), sourceTable: 'test', sourceId: Utilities.getUuid(), module: 'C1', narration: 'Rent', lines: [{ ledger_id: led(dr).id, debit: amt }, { ledger_id: led(cr).id, credit: amt }] }));
const shar = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), sales), 'c').party;
const micro = ok(api('parties.save', party({ name: 'Micro Fab', phone: '9847000401', customer: false, vendor: true }), pexec), 'v').party;
const rec = (amount, mode, no, date) => ok(api('receipts.create', { partyId: shar.id, amount, mode, instrument_no: no, receipt_date: date }, acc), 'receipt ' + no);
const pay = (amount, mode, no, date) => ok(api('payments.create', { partyId: micro.id, amount, mode, instrument_no: no, payment_date: date }, acc), 'payment ' + no);
jv('2026-10-20', '5530', '1210', 5000);
rec(5000, 'cheque', '000123', '2026-11-02'); pay(8000, 'cheque', '445566', '2026-11-04'); jv('2026-11-06', '5530', '1210', 2000); jv('2026-11-07', '5530', '1210', 2000);
pay(3000, 'neft_rtgs', 'UTR777001', '2026-11-10'); rec(1500, 'upi', 'UPI99887', '2026-11-12'); pay(1000, 'cheque', '445567', '2026-11-18'); rec(700, 'cheque', '000124', '2026-11-19');
check('the bank in the books: ₹86,200', bal('1210') === 86200, bal('1210'));

// ================= the statement file
const bankId = ok(api('brc.home', {}, acct), 'home').bankId;
const H = ['Txn Date', 'Description', 'Ref No./Cheque No.', 'Debit', 'Credit', 'Balance'];
const L = [['03/11/2026', 'CHQ PAID 440011', '440011', '5,000.00', '', '95,000.00'], ['05/11/2026', 'CLG SHARMA TRADERS', '123', '', '5,000.00', '1,00,000.00'], ['06/11/2026', 'RENT', '', '2,000.00', '', '98,000.00'], ['07/11/2026', 'RENT', '', '2,000.00', '', '96,000.00'],
  ['09/11/2026', 'CHQ PAID', '445566', '8,000.00', '', '88,000.00'], ['10/11/2026', 'NEFT-UTR777001-MICRO FAB', '', '3,000.00', '', '85,000.00'], ['13/11/2026', 'UPI CREDIT', '', '', '1,500.00', '86,500.00'], ['14/11/2026', 'SMS CHARGES', '', '118.00', '', '86,382.00'],
  ['15/11/2026', 'INT.PD', '', '', '250.00', '86,632.00'], ['16/11/2026', 'NEFT-N555001-SHARMA', 'N555001', '', '4,000.00', '90,632.00'], ['17/11/2026', 'IMPS MICRO', 'P900100', '600.00', '', '90,032.00'], ['17/11/2026', 'ATM WDL', '', '500.00', '', '89,532.00']];
const top = [['Account statement'], ['Account no', 'XXXX1234'], []];
const file = rows => top.concat([H], rows, [['', 'Statement total', '', '23,218.00', '10,750.00', '']]);
let c = ok(api('brc.check', { bankId, rows: file(L) }, acct), 'check');
check('the columns are found under the bank\'s own headings, below its title rows', c.map.date === 0 && c.map.desc === 1 && c.map.ref === 2 && c.map.wd === 3 && c.map.dep === 4 && c.map.bal === 5 && c.headRow >= 2, [c.map, c.headRow]);
check('12 lines, opening 1,00,000 worked back, closing 89,532, the total row left out', c.count === 12 && c.opening === 100000 && c.closing === 89532 && c.problems.length === 0 && c.warnings.length === 0 && c.withdrawals === 21218 && c.deposits === 10750, c);
check('a newest-first file reads the same', (r = ok(api('brc.check', { bankId, rows: file(L.slice().reverse()) }, acct), 'rev')).opening === 100000 && r.closing === 89532 && r.warnings.length === 0, r);
r = ok(api('brc.check', { bankId, rows: file([['31/13/2026', 'X', '', '5', '', '1']]) }, acct), 'bad');
check('a date that cannot be read is said, with its row', /Row \d+: the date/.test(r.problems[0]), r.problems);
r = ok(api('brc.check', { bankId, rows: file([L[0], ['05/11/2026', 'X', '', 'abc', '', '1']]) }, acct), 'bad2');
check('so is an amount', /amount cannot be read/.test(r.problems[0]), r.problems);
const broken = L.map(x => x.slice()); broken[4][5] = '87,000.00';
r = api('brc.import', { bankId, rows: file(broken) }, acct);
check('a running balance that does not follow is refused until accepted', !r.ok && /does not follow/.test(err(r)), err(r));
r = ok(api('brc.check', { bankId, rows: [['Date', 'Narration', 'Amount', 'Dr/Cr'], ['3-Nov-26', 'A', '100', 'DR'], ['4-Nov-26', 'B', '40', 'CR']] }, acct), 'one col');
check('one amount column with Dr/Cr and no balance: asks for the balance to start from', r.needOpening && r.map.amt === 2 && r.map.drcr === 3, r);
r = ok(api('brc.check', { bankId, rows: [['Date', 'Narration', 'Amount', 'Dr/Cr'], ['3-Nov-26', 'A', '100', 'DR'], ['4-Nov-26', 'B', '40', 'CR']], opening: '1000' }, acct), 'one col 2');
check('…1,000 − 100 + 40 = 940', r.closing === 940 && r.withdrawals === 100 && r.deposits === 40, r);
check('sales cannot bring a statement in; the cashier can look, not bring', !api('brc.import', { bankId, rows: file(L) }, sales).ok && !api('brc.import', { bankId, rows: file(L) }, cashier).ok && api('brc.home', {}, cashier).ok);

// ================= bringing in, automatic matching
let h = ok(api('brc.import', { bankId, rows: file(L), fileName: 'nov.csv' }, acct), 'import');
check('brought in: 12 lines from 3 Nov; four matched by themselves (three by number, one by amount and date)', h.brought === 12 && h.matched === 4 && h.from === '2026-11-03' && h.openCount === 8, [h.brought, h.matched, h.openCount]);
check('cheque 000123 found as 123; the UTR inside the description', h.done.some(g => g.lines[0].reference === '123' && g.book[0].ref === '000123') && h.done.some(g => /UTR777001/.test(g.lines[0].description) && g.book[0].ref === 'UTR777001'));
check('two equal rents are left for a person, with both suggested', h.lines.filter(l => l.description === 'RENT').every(l => l.suggest.length === 2));
check('the account keeps its columns and the starting balance', Number(Store.get('mdm.bank_account', bankId).recon_opening) === 100000 && ok(api('brc.check', { bankId, rows: file(L) }, acct), 'again').saved === true);
r = api('brc.import', { bankId, rows: file(L) }, acct);
check('the same file again brings nothing', !r.ok && /already here/.test(err(r)), err(r));
let s = ok(api('brc.statement', { bankId }, acct), 'st');
check('as on 17 Nov: 86,500 + 4,000 − 5,968 + 5,000 left from before = 89,532', s.asOn === '2026-11-17' && s.book === 86500 && s.notPresented === 4000 && s.notCredited === 0 && s.notInBooks === -5968 && s.start === 5000 && s.expected === 89532 && s.bank === 89532 && s.difference === 0, s);
s = ok(api('brc.statement', { bankId, asOn: '2026-11-08' }, acct), 'st8');
check('as on 8 Nov the cheque of 8,000 (passed on the 9th) is not presented: books 88,000, bank 96,000', s.book === 88000 && s.bank === 96000 && s.np.some(x => x.amount === -8000) && s.difference === 0, s);
check('…and the lines matched on the 5th are', !s.nc.length);

// ================= by hand
const ln = d => h.lines.find(l => l.description === d);
const rents = h.lines.filter(l => l.description === 'RENT'), rb = h.book.filter(b => b.amount === -2000);
r = api('brc.match', { bankId, lineIds: [rents[0].id], bookIds: rb.map(b => b.id) }, acct);
check('amounts must agree', !r.ok && /must agree/.test(err(r)), err(r));
r = api('brc.match', { bankId, lineIds: [rents[0].id], bookIds: [rb[0].id] }, cashier);
check('the cashier does not match', !r.ok);
h = ok(api('brc.match', { bankId, lineIds: rents.map(l => l.id), bookIds: rb.map(b => b.id) }, acct), 'match');
check('two and two matched together', h.openCount === 6 && h.done.some(g => g.lines.length === 2 && g.book.length === 2 && g.how === 'manual'));
r = api('brc.match', { bankId, lineIds: rents.map(l => l.id), bookIds: rb.map(b => b.id) }, acct);
check('not twice', !r.ok && /already matched/.test(err(r)));
h = ok(api('brc.unmatch', { bankId, groupId: h.done.find(g => g.lines.length === 2).id }, acct), 'unmatch');
check('taken off', h.openCount === 8);
h = ok(api('brc.match', { bankId, lineIds: rents.map(l => l.id), bookIds: rb.map(b => b.id) }, acct), 'match again');
h = ok(api('brc.before', { bankId, lineId: ln('CHQ PAID 440011').id, version: ln('CHQ PAID 440011').version, on: true }, acct), 'before');
s = ok(api('brc.statement', { bankId }, acct), 'st');
check('the old cheque marked as from before: nothing left from before; still explains the bank', s.start === 0 && s.difference === 0, s);
check('not in the books now: −118 + 250 + 4,000 − 600 − 500 = 3,032', s.notInBooks === 3032, s.notInBooks);

// the same cheque matched with the October entry instead
const o440 = h.before[0].id; h = ok(api('brc.before', { bankId, lineId: o440, on: false }, acct), 'before off');
const oct = h.early.find(b => b.amount === -5000);
h = ok(api('brc.match', { bankId, lineIds: [o440], bookIds: [oct.id] }, acct), 'early');
s = ok(api('brc.statement', { bankId }, acct), 'st');
check('an entry from before the first statement can be matched by hand: it leaves the starting balance, nothing left', s.start === 0 && s.notInBooks === 3032 && s.difference === 0, s);
s = ok(api('brc.statement', { bankId, asOn: '2026-11-03' }, acct), 'st3');
check('…as on 3 Nov: books 1,00,000, bank 95,000, the receipt of 2 Nov not yet credited', s.book === 100000 && s.bank === 95000 && s.notCredited === 5000 && s.difference === 0, s);
// ================= entering from the statement
r = api('brc.enter', { bankId, lineId: ln('INT.PD').id, kind: 'payment', partyId: micro.id }, acct);
check('money that came in is not a payment', !r.ok && /came in/.test(err(r)));
h = ok(api('brc.enter', { bankId, lineId: ln('SMS CHARGES').id, kind: 'charge' }, acct), 'charge');
const sms = () => h.lines.find(l => l.description === 'SMS CHARGES');
check('bank charges: a draft voucher dated 14 Nov, waiting for someone else to post', h.made.voucher && sms().voucher && Store.get('fin.voucher', h.made.id).status === 'draft' && dtYmd_(Store.get('fin.voucher', h.made.id).voucher_date) === '2026-11-14' && h.openCount === 5, h.made);
r = api('brc.enter', { bankId, lineId: sms().id, kind: 'charge' }, acct);
check('not entered twice', !r.ok && /waits to be posted/.test(err(r)));
let v = Store.get('fin.voucher', h.made.id);
ok(api('vouchers.cancel', { id: v.id, version: v.version, reason: 'Wrong' }, acct), 'cancel');
h = ok(api('brc.home', { bankId }, acct), 'home');
check('cancelling it frees the line', !sms().voucher);
h = ok(api('brc.enter', { bankId, lineId: sms().id, kind: 'charge' }, acct), 'charge 2');
v = Store.get('fin.voucher', h.made.id); ok(api('vouchers.post', { id: v.id, version: v.version }, acc), 'post');
check('posted by the Accounts Manager: Dr bank charges 118, and matched', bal('5930') === 118 && ok(api('brc.home', { bankId }, acct), 'h').openCount === 4);
h = ok(api('brc.enter', { bankId, lineId: ln('INT.PD').id, kind: 'interest' }, acct), 'interest');
v = Store.get('fin.voucher', h.made.id); ok(api('vouchers.post', { id: v.id, version: v.version }, acc), 'post');
check('interest 250 to Interest received', bal('4940') === -250);
h = ok(api('brc.enter', { bankId, lineId: ln('NEFT-N555001-SHARMA').id, kind: 'receipt', partyId: shar.id }, acct), 'receipt');
const rc = Store.find('fin.receipt', x => x.instrument_no === 'N555001')[0];
check('a customer\'s money: a receipt of 4,000 dated 16 Nov with the bank\'s reference, matched at once', rc && Number(rc.amount) === 4000 && dtYmd_(rc.receipt_date) === '2026-11-16' && !h.lines.some(l => l.reference === 'N555001'));
h = ok(api('brc.enter', { bankId, lineId: ln('IMPS MICRO').id, kind: 'payment', partyId: micro.id }, acct), 'payment');
check('a vendor\'s payment of 600, matched', Store.find('fin.payment', x => x.instrument_no === 'P900100' && Number(x.amount) === 600).length === 1 && !h.lines.some(l => l.description === 'IMPS MICRO'));
const cashB = Store.find('mdm.bank_account', b => b.account_kind === 'cash')[0];
h = ok(api('brc.enter', { bankId, lineId: ln('ATM WDL').id, kind: 'transfer', otherBankId: cashB.id }, acct), 'transfer');
v = Store.get('fin.voucher', h.made.id);
check('cash drawn: a contra to cash', v.kind === 'contra');
ok(api('vouchers.post', { id: v.id, version: v.version }, acc), 'post');
h = ok(api('brc.home', { bankId }, acct), 'home');
check('nothing left at the bank', h.openCount === 0 && bal('1200') === 500, h.lines);
s = ok(api('brc.statement', { bankId }, acct), 'st');
check('as on 17 Nov the books and the bank are both 89,532', s.book === 89532 && s.bank === 89532 && s.notPresented === 0 && s.notInBooks === 0 && s.start === 0 && s.difference === 0, s);

// ================= finishing
check('the accountant cannot finish', !api('brc.finish', { bankId, asOn: '2026-11-17' }, acct).ok);
r = api('brc.finish', { bankId, asOn: '2026-11-20' }, acc);
check('not beyond the statement', !r.ok && /ends on 2026-11-17/.test(err(r)), err(r));
s = ok(api('brc.finish', { bankId, asOn: '2026-11-17' }, acc), 'finish');
check('finished by the Accounts Manager', s.finished && !s.finished.changed && s.latest === '2026-11-17');
h = ok(api('brc.home', { bankId }, acct), 'home');
r = api('brc.unmatch', { bankId, groupId: h.done[0].id }, acct);
check('matches up to it stay', h.done.every(g => g.fixed) && !r.ok && /reopen/.test(err(r)), err(r));

// ================= the next statement, overlapping
const L2 = L.slice(9).concat([['20/11/2026', 'CHQ PAID', '445567', '1,000.00', '', '88,532.00']]);
h = ok(api('brc.import', { bankId, rows: file(L2) }, acct), 'next');
check('three lines already here are left out, one new one matched to cheque 445567', h.brought === 1 && h.left === 3 && h.matched === 1 && h.openCount === 0, [h.brought, h.left, h.matched]);
s = ok(api('brc.statement', { bankId }, acct), 'st20');
check('as on 20 Nov: books 89,232 less 700 not yet credited = bank 88,532', s.book === 89232 && s.notCredited === 700 && s.bank === 88532 && s.difference === 0 && s.start === 0, s);
r = api('brc.import', { bankId, rows: file([['21/11/2026', 'X', '', '10', '', '80,000.00']]) }, acct);
check('a missing part is noticed', !r.ok && /may be missing/.test(err(r)), err(r));
r = api('brc.import', { bankId, rows: file([['01/11/2026', 'OLD', '', '10', '', '99,990.00']]) }, acct);
check('lines older than those here are refused', !r.ok && /before the last line/.test(err(r)), err(r));
r = api('brc.reopen', { bankId }, acc); check('reopening needs a reason', !r.ok && /Say why/.test(err(r)));
jv('2026-11-21', '5530', '1210', 900); jv('2026-11-21', '1210', '5530', 900);
h = ok(api('brc.home', { bankId }, acct), 'home');
const ko = h.book.filter(b => Math.abs(b.amount) === 900);
h = ok(api('brc.match', { bankId, lineIds: [], bookIds: ko.map(b => b.id) }, acct), 'knock');
check('an entry and its reversal cancel out in the books without the bank', ko.length === 2 && !h.book.some(b => Math.abs(b.amount) === 900) && ok(api('brc.statement', { bankId }, acct), 's').difference === 0);
h = ok(api('brc.reopen', { bankId, reason: 'One more bill' }, acc), 'reopen');
check('reopened with a reason', !h.finished);

// ================= cheques
pay(50, 'cheque', '330001', day(-100));
let q = ok(api('chq.list', {}, acct), 'chq');
const ch = (list, no) => list.find(x => x.chequeNo === no) || {};
check('cheques given: 445566 cleared on 9 Nov, 445567 on 20 Nov, an old one out of date', ch(q.issued, '445566').clearedOn === '2026-11-09' && ch(q.issued, '445567').status === 'cleared' && ch(q.issued, '330001').status === 'stale' && q.issuedOpen === 50, q.issued);
check('cheques got: 000123 cleared on 5 Nov, 000124 not yet (₹700)', ch(q.received, '000123').clearedOn === '2026-11-05' && ch(q.received, '000124').status === 'not_cleared' && q.receivedOpen === 700, q.received);
r = api('chq.save', { direction: 'received', partyId: shar.id, cheque_no: '777', cheque_date: day(0), bankId, amount: 2500 }, cashier);
check('a cheque dated today is a receipt, not post-dated', !r.ok && /receipt/.test(err(r)), err(r));
const before = bal('1210');
q = ok(api('chq.save', { direction: 'received', partyId: shar.id, cheque_no: '777001', cheque_date: day(5), drawn_on: 'SBI', bankId, amount: 2500 }, cashier), 'pdc');
check('a post-dated cheque is kept by the cashier with nothing posted', /^PDC\//.test(q.pdc[0].no) && q.pdc[0].status === 'held' && bal('1210') === before);
r = api('chq.save', { direction: 'received', partyId: shar.id, cheque_no: '0777001', cheque_date: day(6), bankId, amount: 1 }, cashier);
check('not twice', !r.ok && /already here/.test(err(r)));
r = api('chq.use', { id: q.pdc[0].id, version: q.pdc[0].version }, cashier);
check('not before its date', !r.ok && /is dated/.test(err(r)), err(r));
const N = () => Store.find('wf.notification', n => /777001/.test(n.body)).length;
check('no reminder before its date', dtChequesNightly_(Jobs.sysUser()) === 0 && N() === 0);
Tx.run('t', accU, tx => tx.update('fin.pdc', q.pdc[0].id, { cheque_date: dtDay_(day(-1)) }));
check('on its date the receipt people are told, once', dtChequesNightly_(Jobs.sysUser()) === 1 && N() >= 1 && dtChequesNightly_(Jobs.sysUser()) === 0);
q = ok(api('chq.list', {}, cashier), 'list');
q = ok(api('chq.use', { id: q.pdc[0].id, version: q.pdc[0].version }, cashier), 'use');
check('deposited: a receipt by cheque 777001 of ₹2,500 and the cheque closed in the same save', bal('1210') === before + 2500 && q.pdc[0].status === 'deposited' && ch(q.received, '777001').status === 'not_cleared');
q = ok(api('chq.save', { direction: 'issued', partyId: micro.id, cheque_no: '900', cheque_date: day(9), bankId, amount: 100 }, acct), 'issued');
const mine = q.pdc.find(x => x.chequeNo === '900');
r = api('chq.close', { id: mine.id, version: mine.version, how: 'cancelled' }, acct); check('cancelling needs a reason', !r.ok && /Say why/.test(err(r)));
q = ok(api('chq.close', { id: mine.id, version: mine.version, how: 'cancelled', reason: 'Paid by UPI' }, acct), 'close');
check('cancelled', q.pdc.find(x => x.chequeNo === '900').status === 'cancelled');
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
