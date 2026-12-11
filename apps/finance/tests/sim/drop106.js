// Drop 10.6: TDS and TCS. Figures worked by hand:
// Professional fees 10% (yearly limit 50,000): bills 30,000 (none yet) and 40,000 → 7,000 on 70,000 (expense bills count now).
// A contractor with no PAN, 40,000 on 10 September 2026: 20% = 8,000, due 7 October.
// Sharma owes OLD/1 10,000 and keeps back 1,000: 9,000 in the bank settles it. TDS alone of 50 on OLD/2 500 → 450 left.
// Scrap 10,000 + GST 1,800 = 11,800; TCS 2% = 236, bill 12,036; without PAN 5% = 590; with a declaration none.
const { fullLedgers, check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']), acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']);
fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
const exec = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']), store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STORE_MGR']), pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], co = Store.all('mdm.company')[0].id, today = dtYmd_(dtDay_()), dmy = s => s.split('-').reverse().join('-');
const bal = key => Math.round(Store.find('fin.journal_line', l => l.ledger_id === Config.setting(co, key, '')).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0) * 100) / 100;
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const setS = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); ok(api('settings.save', { key, version: s.version, value }, dt), key); };
let r;
check('dictionary dd-1.44 and seed step 44', DT.DD_VERSION === 'finance-1.0' && ['fin.tds_challan', 'fin.tds_deposit', 'fin.tds_return', 'fin.tds_certificate', 'fin.tds_credit'].every(t => !!Config.table(t)) && ['1495', '2155', '5960'].every(c => !!led(c)) && Config.setting(co, 'tcs.enabled', '') === 'no' && Store.find('mdm.tax_code', t => t.kind === 'tcs').length === 1);
check('tiles: Accounts sees TDS and TCS, sales does not', tiles(acct).includes('tds_returns') && !tiles(exec).includes('tds_returns') && !api('tdsr.get', {}, exec).ok);

// ================= deductions
setS('tds.enabled', 'yes');
const code = n => Store.find('mdm.tax_code', t => t.kind === 'tds' && t.name.indexOf(n) >= 0)[0];
const V1 = ok(api('parties.save', party({ name: 'Varghese and Co', gstin: '32AAAFV1234K1Z5', phone: '9847000301', customer: false, vendor: true }), pexec), 'v1').party;
const V2 = ok(api('parties.save', party({ name: 'Painter Raju', phone: '9847000302', customer: false, vendor: true }), pexec), 'v2').party;
const eb = (v, no, amt, c, date) => { const x = ok(api('vouchers.save', { kind: 'expense_bill', narration: no, party_id: v.id, voucher_date: date || today, vendor_bill_no: no, vendor_bill_date: date || today, tds_tax_code_id: c.id, lines: [{ ledger_id: led('5530').id, amount: amt }] }, acct), no); return ok(api('vouchers.post', { id: x.id, version: x.version }, acc), 'post'); };
eb(V1, 'F-1', 30000, code('professional')); eb(V1, 'F-2', 40000, code('professional')); eb(V2, 'P-1', 40000, code('contractor (individual'), '2026-09-10');
check('fees: nothing on 30,000; 7,000 on the second bill, catching up the first', Number(Store.find('fin.voucher', v => v.vendor_bill_no === 'F-1')[0].tds_amount) === 0 && Number(Store.find('fin.voucher', v => v.vendor_bill_no === 'F-2')[0].tds_amount) === 7000 && Number(Store.find('fin.voucher', v => v.vendor_bill_no === 'F-2')[0].tds_base) === 70000);
check('no PAN: 20% = 8,000', bal('ledger.tds_payable') === -15000);
check('the TDS register has the expense bills', ok(api('registers.run', { id: 'tds', from: '2026-04-01', to: today }, acc), 'reg').rows.length === 2);
check('due dates: 7th of the next month; 30 April for March (TCS 7 April)', dtYmd_(dtTdDue_('tds', '2026-09-10')) === '2026-10-07' && dtYmd_(dtTdDue_('tds', '2026-12-31')) === '2027-01-07' && dtYmd_(dtTdDue_('tds', '2027-03-05')) === '2027-04-30' && dtYmd_(dtTdDue_('tcs', '2027-03-05')) === '2027-04-07');
const D = s => dtDay_(s);
check('months late: none by the due date; from the month deducted to the month paid, parts counted', dtTdMonths_(D('2026-09-10'), D('2026-10-07'), D('2026-10-07')) === 0 && dtTdMonths_(D('2026-09-10'), D('2026-10-07'), D('2026-10-08')) === 2 && dtTdMonths_(D('2026-09-10'), D('2026-10-07'), D('2026-11-24')) === 3 && dtTdMonths_(D('2026-12-10'), D('2027-01-07'), D('2027-02-01')) === 3);
let d = ok(api('tdsr.get', {}, acct), 'get');
const late = d.groups.find(g => g.late), fresh = d.groups.find(g => !g.late), m = dtTdMonths_(D('2026-09-10'), D('2026-10-07'), dtDay_());
check('two groups: the late one with interest 1.5% a month', late.amount === 8000 && late.interest === Math.round(8000 * m * 1.5) / 100 && fresh.amount === 7000 && fresh.interest === 0 && late.due === '2026-10-07', d.groups.map(g => [g.due, g.amount, g.interest]));

// ================= challans
const bank = d.banks[0].id, ids = g => g.rows.map(x => x.id), C = o => Object.assign({ bsr_code: '0510308', challan_no: '123', paid_on: today, bankId: bank }, o);
check('sales cannot', !api('tdsr.challan', C({ ids: ids(late) }), exec).ok);
r = api('tdsr.challan', C({ ids: ids(late), bsr_code: '12' }), acct); check('the BSR code has 7 digits', !r.ok && /7 digits/.test(err(r)));
r = api('tdsr.challan', C({ ids: ids(late).concat(ids(fresh)) }), acct); check('one challan, one section', !r.ok && /one section/.test(err(r)), err(r));
d = ok(api('tdsr.challan', C({ ids: ids(late), interest: 360 }), acct), 'challan');
check('8,000 and interest 360 paid: Dr TDS payable and interest', bal('ledger.tds_payable') === -7000 && bal('ledger.tds_interest') === 360 && d.challans[0].no === '00123' && d.challans[0].total === 8360 && d.groups.length === 1);
r = api('tdsr.challan', C({ ids: ids(late), challan_no: '124' }), acct); check('a deduction is deposited once', !r.ok && /already deposited/.test(err(r)), err(r));
r = api('tdsr.challan', C({ ids: ids(fresh) }), acct); check('the same challan is refused', !r.ok && /already here/.test(err(r)), err(r));
check('the accountant cannot cancel a challan', !api('tdsr.cancel', { id: d.challans[0].id, reason: 'x' }, acct).ok);
d = ok(api('tdsr.cancel', { id: d.challans[0].id, version: d.challans[0].version, reason: 'Wrong bank' }, acc), 'cancel');
check('cancelled: the books and the deduction are back', bal('ledger.tds_payable') === -15000 && bal('ledger.tds_interest') === 0 && d.groups.length === 2);
d = ok(api('tdsr.challan', C({ ids: ids(late), challan_no: '125', interest: 360 }), acct), 'again');

// ================= the return
d = ok(api('tdsr.get', { year: '2026-27', quarter: 2 }, acct), 'q2');
let f = d.forms.find(x => x.kind === 'tds');
check('Form 140, quarter 2: 8,000 deposited, one without a PAN and a payment code, due 31 October', f.amount === 8000 && f.open === 0 && f.noPan === 1 && f.noCode === 1 && f.due === '2026-10-31', f);
const tc = d.codes.find(x => x.name.indexOf('contractor (individual') >= 0);
ok(api('tdsr.code', { id: tc.id, version: tc.version, pay_code: '1023' }, acct), 'code');
check('our TAN: checked and kept', !api('tdsr.tan', { tan: 'X' }, acct).ok && ok(api('tdsr.tan', { tan: 'chnd54321b' }, acct), 'tan').tan === 'CHND54321B' && ok(api('tdsr.tan', { tan: 'CHND54321B' }, acct), 'tan').tan === 'CHND54321B');
let file = ok(api('tdsr.file', { kind: 'tds', year: '2026-27', quarter: 2 }, acct), 'file');
check('the data: code, no PAN, 40,000 at 20%, challan 00125, and the challan sheet', file.deductees[1][1] === '1023' && file.deductees[1][2] === 'PANNOTAVBL' && file.deductees[1][6] === 40000 && file.deductees[1][8] === 8000 && file.deductees[1][10] === '00125' && file.challans[1][4] === 8000 && file.challans[1][8] === 8000, file);
file = ok(api('tdsr.file', { kind: 'tds', year: '2026-27', quarter: dtTdQuarter_(dtDay_()).q }, acct), 'file q');
check('the other quarter has the full PAN from the GSTIN and says not deposited', file.deductees[1][2] === 'AAAFV1234K' && file.deductees[1][12] === 'Not deposited', file.deductees);
r = api('tdsr.filed', { kind: 'tds', year: '2026-27', quarter: dtTdQuarter_(dtDay_()).q, ack_no: 'A1', on: today }, acct); check('not filed while something is not deposited', !r.ok && /not deposited/.test(err(r)), err(r));
d = ok(api('tdsr.filed', { kind: 'tds', year: '2026-27', quarter: 2, ack_no: 'ACK-140', on: today }, acct), 'filed');
check('filed, with its number', d.forms.find(x => x.kind === 'tds').filed.ack === 'ACK-140');
const c125 = d.challans.find(x => x.no === '00125');
r = api('tdsr.cancel', { id: c125.id, version: c125.version, reason: 'x' }, acc); check('its challan stays', !r.ok && /is filed/.test(err(r)), err(r));
d = ok(api('tdsr.cert', { kind: 'tds', partyId: V2.id, year: '2026-27', quarter: 2, certificate_no: 'CERT9', on: today }, acct), 'cert');
check('the certificate given is kept', d.forms[0].parties[0].cert === 'CERT9');

// ================= kept back by customers
const shar = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), exec), 'c').party;
ok(api('imports.run', { kind: 'opening_dues', rows: ['OLD/1|10000', 'OLD/2|500'].map(x => ({ party: 'Sharma Traders', side: 'receivable', document_no: x.split('|')[0], document_date: '01-10-2026', due_date: '01-11-2026', amount: x.split('|')[1] })) }, sup), 'dues');
const oi = no => Store.find('fin.open_item', x => x.document_no === no)[0], rec = o => api('receipts.create', Object.assign({ partyId: shar.id, mode: 'neft_rtgs', instrument_no: 'U1' }, o), acct);
const a1 = ok(rec({ amount: 9000, tds: 1000, billIds: [oi('OLD/1').id] }), 'r1');
check('9,000 and 1,000 kept back settle OLD/1; TDS kept back 1,000', Number(oi('OLD/1').balance) === 0 && bal('ledger.tds_receivable') === 1000 && a1.onAccount === 0);
ok(rec({ amount: 0, tds: 50, billIds: [oi('OLD/2').id] }), 'r2');
check('TDS alone: OLD/2 has 450 left', Number(oi('OLD/2').balance) === 450 && bal('ledger.tds_receivable') === 1050);
check('nothing at all is refused, and TDS on an advance', !rec({ amount: 0 }).ok && !rec({ amount: 100, tds: 10, advance: true }).ok);
const a3 = ok(rec({ amount: 400, tds: 50, mode: 'cheque', instrument_no: '700100', billIds: [oi('OLD/2').id] }), 'r3');
const row3 = Store.get('fin.receipt', a3.id); ok(api('receipts.bounce', { id: a3.id, version: row3.version, reason: 'Funds insufficient', bounced_on: today }, acc), 'bounce');
check('a returned cheque takes its TDS back too: 450 owed again', Number(oi('OLD/2').balance) === 450 && bal('ledger.tds_receivable') === 1050);
const St = [['Annual tax statement'], ['Sr', 'Name of Deductor', 'TAN of Deductor', 'Section', 'Transaction Date', 'Amount Paid/Credited', 'Tax Deducted']];
r = api('tdsr.bring', { rows: St.concat([['1', 'SHARMA', 'BAD', '393', dmy(today), '10000', '1000']]) }, acct); check('a wrong TAN is said with its row', !r.ok && /Row 3/.test(err(r)), err(r));
d = ok(api('tdsr.bring', { rows: St.concat([['1', 'SHARMA TRADERS', 'CHNS12345A', '393', dmy(today), '10,000.00', '1,000.00'], ['2', 'SHARMA TRADERS', 'CHNS12345A', '393', dmy(today), '500.00', '50.00'], ['3', 'OTHERS', 'BLRX99999Z', '393', dmy(today), '900', '90']]) }, acct), 'bring');
check('three lines in, none matched yet (the TAN is new)', d.brought === 3 && d.matchedNow === 0 && d.ours.books === 1050 && d.ours.statement === 1140);
const l1 = d.ours.onlyStatement.find(x => x.tds === 1000), l9 = d.ours.onlyStatement.find(x => x.tds === 90), rr = d.ours.onlyBooks.find(x => x.tds === 1000);
r = api('tdsr.link', { id: l9.id, receiptId: rr.id }, acct); check('different TDS is refused', !r.ok && /differs/.test(err(r)), err(r));
d = ok(api('tdsr.link', { id: l1.id, version: l1.version, receiptId: rr.id }, acct), 'link');
check('matched by hand; the TAN is remembered and the 50 matches by itself', d.ours.matched.length === 2 && d.ours.onlyBooks.length === 0 && d.ours.onlyStatement.length === 1 && Store.find('mdm.customer', c => c.party_id === shar.id)[0].tan === 'CHNS12345A');
d = ok(api('tdsr.bring', { rows: St.concat([['1', 'SHARMA TRADERS', 'CHNS12345A', '393', dmy(today), '10,000.00', '1,000.00']]) }, acct), 'again');
check('the same line is not brought twice', d.brought === 0 && d.already === 1);

// ================= TCS
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id, S = ok(api('items.save', { name: 'Steel scrap', hsn_sac: '7204', rate: 1000, base_uom: 'NOS', tax_code_id: g18 }, dt), 'i').item; ok(api('items.verifyTax', { id: S.id, version: S.version }, acct), 'v'); // Finance app: no opening stock (no stock here)
const cu = (name, o) => { const x = ok(api('parties.save', party(Object.assign({ name }, o)), exec), name).party; ok(editParty(acc, x.id, b => Object.assign(b.customer, { credit_limit: 900000, credit_status: 'open' })), 'credit'); return x; };
const kst = cu('Kochi Steel', { gstin: '32ABCDE7777F1Z7', phone: '9847012397' });   // Sharma is overdue: on credit hold
const nopan = cu('Scrap Dealer', { phone: '9847012399' }), dec = cu('Foundry Ltd', { gstin: '32ABCDE9999F1Z9', phone: '9847012398' });
// Finance app: a bill without an order for order → delivery → bill, the same 10 at the item's ₹1,000
// (the answer is the bill's id and number; its total and TCS are read from the bill, as invoices.create gave them)
const sell = c => { const r0 = ok(api('invoices.direct', { customerId: Store.find('mdm.customer', x => x.party_id === c.id)[0].id, date: today, lines: [{ itemId: S.id, qty: 10, uom: 'NOS', rate: 1000, discount: 0 }] }, acct), 'direct bill'); const i = Store.get('sales.invoice', r0.id); return { id: i.id, no: i.invoice_no, total: Number(i.grand_total), tcs: Number(i.tcs_amount || 0) }; };
const tcs = d.codes.find(x => x.kind === 'tcs');
check('sales cannot set TCS up', !api('tdsr.tcsItem', { id: S.id, codeId: tcs.id }, exec).ok);
ok(api('tdsr.tcsItem', { id: S.id, codeId: tcs.id }, acct), 'item');
check('off: no TCS', sell(kst).total === 11800);
setS('tcs.enabled', 'yes');
let b = sell(kst);
check('on: 236 on 11,800, bill 12,036; payable 236; the customer owes it', b.tcs === 236 && b.total === 12036 && bal('ledger.tcs_payable') === -236 && Number(oi(b.no).balance) === 12036, [b.tcs, b.total]);
check('without a PAN 5%: 590', sell(nopan).tcs === 590);
r = api('tdsr.tcsCust', { id: Store.find('mdm.customer', c => c.party_id === dec.id)[0].id, on: true }, acct); check('a declaration needs a reason', !r.ok);
ok(api('tdsr.tcsCust', { id: Store.find('mdm.customer', c => c.party_id === dec.id)[0].id, on: true, why: 'Buys for manufacture' }, acct), 'dec');
check('with a declaration none', sell(dec).tcs === 0);
d = ok(api('tdsr.get', {}, acct), 'get');
const tg = d.groups.find(g => g.kind === 'tcs');
check('TCS 826 to deposit', tg.amount === 826 && tg.rows.length === 2, tg);
d = ok(api('tdsr.challan', C({ ids: ids(tg), challan_no: '777' }), acct), 'tcs challan');
check('paid: TCS payable nil', bal('ledger.tcs_payable') === 0);
check('GST is untouched by TCS: the return\'s tax agrees with the books', ok(api('gst.get', { period: today.slice(0, 7) }, acct), 'gst').booksDiff === 0);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
