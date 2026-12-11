// Finance app: the richer data set for the screen crawls, on top of findata.js and made only with the app's own actions: a credit note on
// the bill, a cheque that came back, a loan taken and a loan given, an investment, a bank statement brought in, the industry modules'
// records (a marketplace settlement, a collection note and an insurance policy on a loan given, a fund with a donation).
require('./findata.js');
const F = global.FINDATA;
const ok = (r, w) => { if (!r.ok) throw new Error('findata2: ' + w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const bank = Store.find('mdm.bank_account', b => b.company_id === F.co && b.account_kind !== 'cash')[0];

// modules MKP, LOAN and FUND on (DigiTrans switches them)
ok(api('modules.apply', { changes: ['MKP', 'LOAN', 'FUND'].map(code => ({ code, on: true })), reason: 'crawl data' }, F.dt), 'modules');

// a credit note on the bill, posted by someone other than its maker
const bill = ok(api('invoices.get', { id: F.bill.id }, F.acct), 'bill');
const line = Store.find('sales.invoice_line', l => l.invoice_id === F.bill.id)[0];
let cn = ok(api('credit.save', { invoice_id: F.bill.id, reason_kind: 'rate_difference', note: 'Price agreed', lines: [{ invoiceLineId: line.id, qty: 5, rate: 50 }] }, F.acct), 'credit note');
cn = Store.get('sales.credit_note', cn.id);
ok(api('credit.post', { id: cn.id, version: cn.version }, F.acc), 'post credit note');

// a cheque received, then returned by the bank
const chq = ok(api('receipts.create', { partyId: F.custParty.id, amount: 1000, mode: 'cheque', instrument_no: '445566', bank_account_id: bank.id }, F.cashier), 'cheque');
const row = Store.get('fin.receipt', chq.id || chq.receipt.id);
ok(api('receipts.bounce', { id: row.id, version: row.version, reason: 'Funds insufficient', bounced_on: F.today }, F.acc), 'bounce');

// a loan taken, approved by the owner
let loan = ok(api('bor.save', { name: 'Machine loan', kind: 'term_loan', lender: 'State Bank', bankAccountId: bank.id, sanctionRef: 'SB/77', amount: 600000, method: 'emi', every: 1, instalments: 12, rate: 12, rateType: 'floating_rate', firstDue: '2027-01-01' }, F.acct), 'loan');
ok(api('bor.approve', { id: loan.id, version: loan.version }, F.owner), 'approve loan');

// a loan given to the customer, with a collection note and an insurance policy (module LOAN)
let given = ok(api('bor.save', { side: 'given', name: 'Shop loan', lender: 'Sharma', partyId: F.custParty.id, kind: 'party_loan', amount: 12000, method: 'emi', every: 1, instalments: 12, rate: 12, firstDue: '2027-01-01', bankAccountId: bank.id }, F.acct), 'loan given');
ok(api('bor.approve', { id: given.id, version: given.version }, F.owner), 'approve loan given');
ok(api('lend.note', { id: given.id, kind: 'call', note: 'Said he would pay next week' }, F.acct), 'collection note');
ok(api('lend.policySave', { no: 'HL-5501', partyId: F.custParty.id, insurer: 'Star Health', kind: 'health', premium: 18000, sum: 500000, pct: 15, start: F.today, renew: '2027-12-01' }, F.acc), 'policy')   // the Accounts Manager (app.json grant);

// an investment, approved by the owner
const inv = ok(api('inv.save', { name: 'SBI deposit', kind: 'fixed_deposit', issuer: 'SBI', bankAccountId: bank.id, rate: 7.5, maturity: '2027-12-01', amount: 100000 }, F.acct), 'investment');
ok(api('inv.approve', { id: inv.id, version: inv.version }, F.owner), 'approve investment');

// a bank statement brought in
const bankId = ok(api('brc.home', {}, F.acct), 'brc home').bankId;
const d = F.today.split('-').reverse().join('/');
ok(api('brc.import', { bankId, rows: [['Account statement'], [], ['Txn Date', 'Description', 'Ref No./Cheque No.', 'Debit', 'Credit', 'Balance'],
  [d, 'NEFT-UTR-1 SHARMA', 'UTR-1', '', '2,000.00', '1,02,000.00'], [d, 'NEFT-UTR-9 KERALA AUDIT', 'UTR-9', '5,000.00', '', '97,000.00'], [d, 'SMS CHARGES', '', '118.00', '', '96,882.00']] }, F.acct), 'statement');

// a marketplace settlement (module MKP) against the bill
const rows = [{ ref: Store.get('sales.invoice', F.bill.id).invoice_no, sale: '5900', fees: '590', tcs: '50', tds: '5', payout: '5255' }];
ok(api('mkp.post', { marketplace: 'Amazon', partyId: F.custParty.id, rows, bankAccountId: bank.id, ref: 'AMZ-PAY-0301' }, F.acc), 'settlement');

// a fund with a donation (module FUND)
ok(api('fund.save', { name: 'Flood relief', kind: 'restricted', grantor: 'Public appeal', budget: 100000 }, F.acc), 'fund');
ok(api('fund.donate', { partyId: F.custParty.id, fundId: Store.find('ops.fund', x => x.name === 'Flood relief')[0].id, amount: 5000, mode: 'upi', reference: 'UPI-55', bankAccountId: bank.id }, F.acct), 'donation');
