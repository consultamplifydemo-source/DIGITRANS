// Drop 10.2: books of account, party statements, ageing and petty cash. Figures worked by hand:
// Sharma Traders owes old bills OLD/1 ₹10,000 (due 50 days ago) and OLD/2 ₹5,000 (due in 20 days) and paid ₹2,000 → ₹13,000:
// ₹8,000 in 31–60 days and ₹5,000 not yet due. We owe Micro Fab (a micro enterprise) MF/1 ₹8,000 billed 70 days ago (past 45 days)
// and Big Supplies BS/1 ₹3,000 not yet due. Petty cash: float ₹5,000 kept by the storekeeper, topped up from the bank, ₹300 spent.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || (r.error && r.error.message) || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']);
const cashier = addUser(dt, 'Cathy Cash', 'cathy@demo.in', ['CASHIER']);
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const r2 = n => Math.round(n * 100) / 100;
const led = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];
const bal = code => r2(Store.find('fin.journal_line', l => l.ledger_id === led(code).id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const day = n => dtAddDays_(dtDay_(), n), dmy = d => Utilities.formatDate(d, 'Asia/Kolkata', 'dd-MM-yyyy');
let r;
global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };

check('dictionary dd-1.39: a cash account keeps its keeper and float', DT.DD_VERSION === 'finance-1.1' && ['custodian_user_id', 'float_amount'].every(n => Config.table('mdm.bank_account').cols.some(c => c.n === n)));

// ================= set-up: parties and their old dues
const shar = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345', points: [{ channel: 'mobile', country_code: 'IN', value: '9847012345', label: 'office', is_primary: true, has_whatsapp: true },
  { channel: 'email', value: 'accounts@sharma.in', label: 'accounts', is_primary: true }] }), sales), 'customer').party;
const micro = ok(api('parties.save', Object.assign(party({ name: 'Micro Fab', phone: '9847000401', customer: false, vendor: true }), { msme_category: 'micro', udyam_no: 'UDYAM-KL-07-0001234' }), pexec), 'micro').party;
const big = ok(api('parties.save', party({ name: 'Big Supplies', phone: '9847000402', customer: false, vendor: true }), pexec), 'big').party;
check('the micro enterprise is marked', Store.get('mdm.party', micro.id).msme_category === 'micro');
const run = ok(api('imports.run', { kind: 'opening_dues', rows: [
  { party: 'Sharma Traders', side: 'receivable', document_no: 'OLD/1', document_date: dmy(day(-60)), due_date: dmy(day(-50)), amount: '10000' },
  { party: 'Sharma Traders', side: 'receivable', document_no: 'OLD/2', document_date: dmy(day(-10)), due_date: dmy(day(20)), amount: '5000' },
  { party: 'Micro Fab', side: 'payable', document_no: 'MF/1', document_date: dmy(day(-70)), due_date: dmy(day(-60)), amount: '8000' },
  { party: 'Big Supplies', side: 'payable', document_no: 'BS/1', document_date: dmy(day(-20)), due_date: dmy(day(10)), amount: '3000' }] }, sup), 'dues');
check('four old dues brought in', Store.find('fin.open_item', x => x.kind === 'opening').length === 4, run);
ok(api('receipts.create', { partyId: shar.id, amount: 2000, mode: 'neft_rtgs', instrument_no: 'UTR-1' }, cashier), 'receipt');

// ================= tiles
check('tiles: Accounts has Books, Statements and ageing, Petty cash; sales has Statements only; the storekeeper none yet',
  ['books', 'statements', 'petty_cash'].every(a => tiles(acc).includes(a)) && tiles(sales).includes('statements') && !tiles(sales).includes('books') && !tiles(store).includes('petty_cash'), [tiles(acc), tiles(sales)]);

// ================= books
const lk = ok(api('books.lookups', {}, acct), 'lk');
check('the books know every ledger and the cash and bank accounts, from the start of the year', lk.ledgers.some(l => l.code === '1100') && lk.banks.some(b => b.cash) && !!lk.fyStart);
let lg = ok(api('books.ledger', { ledgerId: led('1100').id, from: lk.fyStart }, acct), 'ledger');
check('the customers ledger: Dr ₹10,000 and ₹5,000, Cr ₹2,000, closing ₹13,000 with a running balance', lg.rows.length === 3 && lg.debit === 15000 && lg.credit === 2000 && lg.closing === 13000 && lg.rows[lg.rows.length - 1].balance === 13000, lg);
check('each entry names its party and its document', lg.rows.every(x => x.party === 'Sharma Traders') && lg.rows.some(x => x.source.table === 'fin.receipt'));
lg = ok(api('books.ledger', { ledgerId: led('1100').id, from: dtYmd_(day(-30)) }, acct), 'ledger 2');
check('from 30 days ago: OLD/1 is in the opening balance (₹10,000), the rest below', lg.opening === 10000 && lg.rows.length === 2 && lg.closing === 13000, lg);
r = api('books.ledger', { ledgerId: led('1100').id, from: dtYmd_(day(0)), to: dtYmd_(day(-1)) }, acct);
check('the end cannot be before the start', !r.ok && /before the start/.test(err(r)), err(r));
const bankL = lk.banks.find(b => !b.cash);
const bb = ok(api('books.ledger', { ledgerId: bankL.ledgerId, from: lk.fyStart }, acct), 'bank book');
check('the bank book shows the ₹2,000 received', bb.rows.length === 1 && bb.rows[0].debit === 2000 && bb.closing === 2000);
const db = ok(api('books.day', {}, acct), 'day');
check('today\'s day book has the receipt, its lines balanced', db.entries.some(e => e.type === 'receipt') && db.entries.every(e => r2(e.lines.reduce((s, l) => s + l.debit - l.credit, 0)) === 0));
const en = ok(api('books.entry', { id: db.entries[0].id }, acct), 'entry');
check('one journal opens with its lines', en.lines.length >= 2);
check('purchase cannot read the books', !api('books.ledger', { ledgerId: led('1100').id }, pexec).ok);

// ================= statements
let pl = ok(api('statements.parties', {}, sales), 'parties sales');
check('sales lists customers only', pl.parties.some(p => p.id === shar.id) && pl.parties.every(p => p.side === 'receivable') && !pl.sides.payable);
let stt = ok(api('statements.party', { partyId: shar.id, side: 'receivable', from: lk.fyStart }, sales), 'statement');
check('Sharma\'s statement: ₹10,000 + ₹5,000 − ₹2,000 = ₹13,000, with the two bills still unpaid', stt.closing === 13000 && stt.lines.length === 3 && stt.unpaid.length === 2 && stt.unpaid[0].document === 'OLD/1' && stt.unpaid[0].balance === 8000 && stt.unpaid[0].late === 50, stt);
check('…with its e-mail and WhatsApp number', stt.party.email === 'accounts@sharma.in' && stt.party.whatsapp === '919847012345', stt.party);
const sent = ok(api('statements.send', { partyId: shar.id, side: 'receivable', from: lk.fyStart }, sales), 'send');
check('e-mailed to the party\'s accounts address, logged', sent.sent === 'accounts@sharma.in' && MailApp.sent.length === 1 && /13,000/.test(MailApp.sent[0].htmlBody));
r = api('statements.party', { partyId: micro.id, side: 'payable' }, sales);
check('sales cannot open a vendor\'s statement', !r.ok, err(r));
stt = ok(api('statements.party', { partyId: micro.id, side: 'payable', from: lk.fyStart }, acc), 'vendor statement');
check('Micro Fab\'s statement: we owe ₹8,000', stt.closing === 8000 && stt.unpaid.length === 1);
MailApp.quota = 20;
r = api('statements.send', { partyId: shar.id, side: 'receivable' }, acc);
check('no e-mail when 20 or fewer of the day\'s are left', !r.ok && /nearly used up/.test(err(r)), err(r));

// ================= ageing
let ag = ok(api('statements.ageing', { side: 'receivable' }, acc), 'ageing r');
const sr = ag.rows.find(x => x.partyId === shar.id);
check('receivables: Sharma ₹8,000 in 31–60 days, ₹5,000 not yet due, ₹13,000 in all', sr.buckets['31-60'] === 8000 && sr.buckets['not_due'] === 5000 && sr.total === 13000 && sr.oldest === 50, sr);
ag = ok(api('statements.ageing', { side: 'payable' }, acc), 'ageing p');
const mr = ag.rows.find(x => x.partyId === micro.id), br = ag.rows.find(x => x.partyId === big.id);
check('payables: Micro Fab ₹8,000 in 31–60 days, past 45 days for an MSME', mr.msme && mr.buckets['31-60'] === 8000 && mr.msmeLate === 8000, mr);
check('…Big Supplies ₹3,000 not yet due and not MSME; totals ₹11,000, ₹8,000 MSME late', !br.msme && br.buckets['not_due'] === 3000 && ag.totals.total === 11000 && ag.totals.msmeLate === 8000, ag.totals);
check('sales cannot see the payables ageing', !api('statements.ageing', { side: 'payable' }, sales).ok);
ag = ok(api('statements.ageing', { side: 'receivable', asOn: dtYmd_(day(-55)) }, acc), 'as on');
check('ageing as on 55 days ago: only OLD/1, not yet due then', ag.rows.length === 1 && ag.rows[0].buckets['not_due'] === 10000, ag.rows);

// ================= petty cash
let pc = ok(api('petty.list', {}, acc), 'petty');
const cash = pc.accounts[0], storeUser = Store.find('mdm.user', u => u.login === 'kumar@demo.in')[0];
check('the cash account is listed, no float or keeper yet', pc.accounts.length === 1 && cash.float === 0 && !cash.custodianId && pc.canSetUp);
pc = ok(api('petty.setup', { id: cash.id, version: cash.version, custodian_user_id: storeUser.id, float_amount: 5000 }, acc), 'setup');
check('float ₹5,000 kept by the storekeeper, who is told and now has the tile', pc.accounts[0].float === 5000 && pc.accounts[0].custodian === 'Kumar Store' && tiles(store).includes('petty_cash') &&
  Store.find('wf.notification', n => n.recipient_id === storeUser.id && /petty cash/.test(n.body)).length === 1);
r = api('petty.topUp', { id: cash.id, fromBankAccountId: bankL.id }, acct);
const top = ok(r, 'top up');
check('top up: a draft contra of ₹5,000 from the bank', top.kind === 'contra' && top.total === 5000 && top.status === 'draft');
ok(api('vouchers.post', { id: top.id, version: top.version }, acc), 'post top up');
check('posted: ₹5,000 in petty cash', bal('1200') === 5000);
const sp = ok(api('petty.list', {}, store), 'store list');
check('the storekeeper sees only the petty cash they keep, with what can be spent on', sp.accounts.length === 1 && sp.accounts[0].mine && sp.ledgers.length > 0 && !sp.canTopUp);
const exp = sp.ledgers.find(l => l.code === '5910') || sp.ledgers[0];
r = api('petty.pay', { id: cash.id, ledger_id: exp.id, amount: 6000, narration: 'Too much' }, store);
check('no more than is in the petty cash', !r.ok && /Only ₹5,000/.test(err(r)), err(r));
const pv = ok(api('petty.pay', { id: cash.id, ledger_id: exp.id, amount: 300, narration: 'Tea for the loading crew' }, store), 'pay');
check('the storekeeper raises a payment BP/… of ₹300 from the petty cash, as a draft', pv.kind === 'payment' && pv.total === 300 && pv.status === 'draft' && pv.raisedBy === 'Kumar Store');
r = api('petty.pay', { id: cash.id, ledger_id: exp.id, amount: 100, narration: 'x' }, pexec);
check('someone who does not keep it cannot pay from it', !r.ok, err(r));
ok(api('vouchers.post', { id: pv.id, version: pv.version }, acc), 'post pay');
pc = ok(api('petty.list', {}, acc), 'petty 2');
check('posted: ₹4,700 left, ₹300 spent since the top-up, the payment listed', pc.accounts[0].balance === 4700 && pc.accounts[0].spent === 300 && pc.accounts[0].recent.some(v => v.id === pv.id));
const t2 = ok(api('petty.topUp', { id: cash.id, fromBankAccountId: bankL.id }, acct), 'top up 2');
check('the next top-up is the ₹300 spent', t2.total === 300);

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
