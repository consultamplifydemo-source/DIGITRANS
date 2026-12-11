// Finance app: a plain data set for the screen crawls (opencrawl, gatecrawl, buttoncrawl), made only with the app's own actions:
// people of the Accounts roles, the head office branch with its GST number, a customer and a vendor, an item checked by Accounts, a bill
// without an order, a receipt against it, an expense bill and its payment, a journal voucher, a fixed asset we already had and a budget.
// node tests/sim/opencrawl.js findata.js · node tests/sim/gatecrawl.js pass2 findata.js · node tests/sim/buttoncrawl.js findata.js findata2.js
// findata2.js builds on it. Nothing is printed unless a step fails.
const { signInAs, addUser, party, editParty } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error('findata: ' + w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const F = global.FINDATA = {};
F.dt = signInAs('digitrans.admin', '246810', '730519');
F.co = Store.all('mdm.company')[0].id;
F.acc = addUser(F.dt, 'Meera Accounts Manager', 'meera@fin.in', ['ACC_MGR']);
F.acct = addUser(F.dt, 'Biju Accountant', 'biju@fin.in', ['ACCOUNTANT']);
F.cashier = addUser(F.dt, 'Ravi Cashier', 'ravi@fin.in', ['CASHIER']);
F.owner = addUser(F.dt, 'Thomas Owner', 'thomas@fin.in', ['OWNER']);
F.sup = addUser(F.dt, 'Anil Super admin', 'anil@fin.in', ['CLIENT_SUPER']);   // in this app only the Super admins give a party its customer or vendor role
F.led = c => Store.find('mdm.ledger', l => String(l.code) === String(c))[0];
F.today = dtYmd_(dtDay_());
const head = Store.find('mdm.branch', b => b.company_id === F.co)[0];
Tx.run('findata', Auth.user(F.acc), tx => tx.update('mdm.branch', head.id, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', address_line1: 'KINFRA Park', city: 'Kochi', state_code: '32', pin_code: '682030' }));

// a customer and a vendor added by the Super admin; Accounts set the credit
F.custParty = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847022191' }), F.sup), 'customer').party;
ok(editParty(F.acc, F.custParty.id, b => Object.assign(b.customer, { credit_limit: 200000, credit_status: 'open' })), 'credit');
F.cust = Store.find('mdm.customer', c => c.party_id === F.custParty.id)[0].id;
F.vendParty = ok(api('parties.save', party({ name: 'Kerala Audit Associates', gstin: '32AAPFK1234L1ZX', phone: '9847022192', customer: false, vendor: true, vendorFields: { vendor_category: 'service_provider' } }), F.sup), 'vendor').party;

// an item, its tax checked by someone other than its maker
const taxes = ok(api('items.get', {}, F.dt), 'taxes').taxes;
F.g18 = taxes.find(t => t.rate === 18).id; F.g5 = taxes.find(t => t.rate === 5).id;
F.item = ok(api('items.save', { base_uom: 'NOS', tax_code_id: F.g18, name: 'Steel rack', hsn_sac: '7326', rate: 1000, mrp: 1500 }, F.dt), 'item').item;
ok(api('items.verifyTax', { id: F.item.id, version: F.item.version }, F.acct), 'tax checked');

// a bill without an order (1 × ₹1,000 + 18 % = ₹1,180), part of it received
F.bill = ok(api('invoices.direct', { customerId: F.cust, date: F.today, lines: [{ itemId: F.item.id, qty: 5, uom: 'NOS', rate: 1000, discount: 0 }] }, F.acct), 'direct bill');
F.receipt = ok(api('receipts.create', { partyId: F.custParty.id, amount: 2000, mode: 'neft_rtgs', instrument_no: 'UTR-1' }, F.cashier), 'receipt');

// an expense bill from the vendor, posted by someone other than its maker, and paid
let eb = ok(api('vouchers.save', { kind: 'expense_bill', narration: 'Office repairs', party_id: F.vendParty.id, vendor_bill_no: 'VC/118', vendor_bill_date: F.today,
  lines: [{ ledger_id: F.led('5320').id, amount: 10000, tax_code_id: F.g18 }] }, F.acct), 'expense bill');
eb = Store.get('fin.voucher', eb.id);
ok(api('vouchers.post', { id: eb.id, version: eb.version }, F.acc), 'post expense bill');
F.payment = ok(api('payments.create', { partyId: F.vendParty.id, amount: 5000, mode: 'neft_rtgs', instrument_no: 'UTR-9' }, F.acc), 'payment');

// a journal voucher left as a draft
F.jv = ok(api('vouchers.save', { kind: 'journal', narration: 'Repairs provided for', lines: [{ ledger_id: F.led('5320').id, debit: 3000 }, { ledger_id: F.led('2490').id, credit: 3000 }] }, F.acct), 'journal');

// a fixed asset we already had, posted
const fa = ok(api('fa.get', {}, F.acct), 'fa get');
const cls = n => fa.classes.find(c => c.name === n);
const d2 = ok(api('fa.save', { kind: 'opening', name: 'Computers', classId: cls('Computers').id, put: '2025-04-01', cost: 60000, openingDep: 20000 }, F.acct), 'asset');
ok(api('fa.post', { ids: [d2.drafts[0].id] }, F.acc), 'post asset');

// a budget for the year, sent and approved by the owner
const fy = Store.find('mdm.fiscal_year', y => y.company_id === F.co && y.start_date <= F.today && y.end_date >= F.today)[0];
let bud = ok(api('bud.save', { year: fy.code || fy.name, lines: [{ ledgerId: F.led('5320').id, months: Array(12).fill(5000) }] }, F.acct), 'budget');
bud = ok(api('bud.submit', { id: bud.id, version: bud.version }, F.acct), 'submit budget');
F.budget = ok(api('bud.decide', { id: bud.id, version: bud.version, decision: 'approve' }, F.owner), 'approve budget');
