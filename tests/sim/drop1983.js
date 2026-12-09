// Drop 19.83: late payments to micro and small enterprises (MSMED Act sections 15 and 16; Income-tax 43B(h); MSME-1).
// A micro vendor's bills fall due 45 days after the bill (or the agreed days if fewer; 15 when nothing is agreed). Paid later, the
// vendor is owed interest at three times the RBI bank rate, compounded with monthly rests (worked out by days: a month = 30 days).
// Here the bank rate is set to 6.5 %: 19.5 % a year, 1.625 % a month.
//   Bill A ₹47,200 (400 × ₹100 + 18 %), 105 days ago, unpaid: 60 days late → 47,200 × (1.01625² − 1) = ₹1,546.46.
//   Bill B ₹11,800, 100 days ago, paid 20 days after its due day → 11,800 × (1.01625^(20/30) − 1) = ₹127.49.
//   A medium enterprise's bill earns no interest. MSME-1 lists bill A (outstanding more than 45 days); bill B is paid.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1983@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1983@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1983@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1983@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar1983@demo.in', ['STOREKEEPER']);
const day = n => dtYmd_(dtAddDays_(dtDay_(), n)), r2 = n => Math.round(n * 100) / 100;
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: Store.get('mdm.item', it.id).version }, acct), 'v');
setS('msme.bank_rate', '6.5');
const vendor = (name, gstin, phone, cat) => { const v = ok(api('parties.save', party({ name, gstin, phone, customer: false, vendor: true, msme_category: cat, udyam_no: cat === 'none' ? '' : 'UDYAM-KL-07-0012345' }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, acc), 'verify'); Tx.run('t', Auth.user(acc), tx => tx.update('mdm.party', v.id, { msme_category: cat })); return v; };
const M = vendor('Kochi Metals', '32AAACK1234F1Z1', '9847001983', 'micro'), D = vendor('Big Steel', '32AAACB1234F1Z9', '9847001984', 'medium');
const t60 = Store.find('mdm.payment_term', t => Number(t.days) === 60)[0];
const buy = (V, qty, billNo, billDay) => {
  const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: day(0), payment_term_id: t60 && t60.id, lines: [{ item_id: it.id, qty, rate: 100 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
  ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
  return ok(api('pbills.create', { poId: po.id, vendor_bill_no: billNo, vendor_bill_date: day(billDay), vendor_gstin: Store.get('mdm.party', V.id).gstin, lines: [{ poLineId: po.lines[0].id, qty, rate: 100 }] }, acct), 'bill');
};
const A = buy(M, 400, 'KM-A', -105), B = buy(M, 100, 'KM-B', -100), C = buy(D, 100, 'BS-C', -105);
const oiOf = no => Store.find('fin.open_item', o => o.side === 'payable' && o.document_no.indexOf(no) === 0)[0];
check('a micro vendor\'s bill keeps its MSME due day: 45 days after the bill (the 60 agreed days are more)', dtYmd_(oiOf('KM-A').msme_deadline) === day(-60), oiOf('KM-A').msme_deadline);
check('a medium enterprise\'s bill has none', !oiOf('BS-C').msme_deadline);
// bill B paid 20 days after its due day (due -55, paid -35)
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
ok(api('payments.create', { partyId: M.id, amount: 11800, mode: 'neft_rtgs', instrument_no: 'UTR1983', payment_date: day(-35), bank_account_id: bank.id, billIds: [oiOf('KM-B').id] }, acct), 'pay');

const rep = ok(api('msme.report', {}, acct), 'report');
const ra = rep.rows.find(r => r.billNo.indexOf('KM-A') === 0), rb = rep.rows.find(r => r.billNo.indexOf('KM-B') === 0);
const wantA = r2(47200 * (Math.pow(1.01625, 2) - 1)), wantB = r2(11800 * (Math.pow(1.01625, 20 / 30) - 1));
check('the rate: 3 × 6.5 % = 19.5 % a year', rep.rate === 19.5, rep.rate);
check('bill A: 60 days late, unpaid ₹47,200, interest ₹1,546.46', ra && ra.daysLate === 60 && ra.unpaid === 47200 && ra.interest === wantA && wantA === 1546.46, ra);
check('bill B: paid 20 days late, interest ₹127.49', rb && rb.daysLate === 20 && rb.unpaid === 0 && rb.interest === wantB && wantB === 127.49, [rb, wantB]);
check('the medium enterprise is not on the list', !rep.rows.some(r => r.billNo.indexOf('BS-C') === 0));
check('the total interest ₹1,673.95', rep.totalInterest === r2(wantA + wantB), rep.totalInterest);
check('43B(h): ₹47,200 past its due day is not deductible this year unless paid by 31 March', rep.yearEnd && rep.yearEnd.pastDue === 47200, rep.yearEnd);
check('the storekeeper cannot see it', !api('msme.report', {}, store).ok);

// MSME-1 for the half-year
const f = ok(api('msme.form1', {}, acc), 'form1');
check('MSME-1: bill A, ₹47,200, due from the day after its due day, with the PAN', f.rows.length === 1 && f.rows[0].amount === 47200 && f.rows[0].from === day(-59) && /^[A-Z]{5}\d{4}[A-Z]$/.test(f.rows[0].pan), f.rows);
check('MSME-1 as a file to keep', /Kochi Metals/.test(f.csv) && f.csv.split('\n').length === 2, f.csv);

// booking the interest: a draft journal for Accounts to post
const bk = ok(api('msme.book', {}, acc), 'book');
const v = Store.get('fin.voucher', bk.id), vl = Store.find('fin.voucher_line', l => l.voucher_id === bk.id);
check('a draft journal: interest ₹1,673.95 (not deductible) owed to MSME vendors', v.status === 'draft' && v.kind === 'journal' && r2(vl.reduce((s, l) => s + Number(l.debit || 0), 0)) === r2(wantA + wantB), [v.status, v.kind, vl.map(l => [l.debit, l.credit])]);
ok(api('vouchers.post', { id: bk.id, version: Store.get('fin.voucher', bk.id).version }, sup), 'post');
const again = api('msme.book', {}, acc);
check('booked again on the same day: nothing new', !again.ok && /Nothing new/.test(JSON.stringify(again)), JSON.stringify(again).slice(0, 200));
done();
