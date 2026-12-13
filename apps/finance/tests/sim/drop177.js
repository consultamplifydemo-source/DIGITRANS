// Drop 17.7: input GST taken back where the law says so, and the tax invoice for goods sent to a branch with another GSTIN.
// Figures by hand (our head office GSTIN in Kerala, 32; a depot in Tamil Nadu, 33):
// A steel rack bought 100 at ₹300 from a Kerala vendor: ₹30,000 + CGST 2,700 + SGST 2,700 = ₹35,400.
// 1. The bill unpaid 200 days: CGST 2,700 and SGST 2,700 held back (rule 37), in 1497. Half paid (₹17,700): 1,350 + 1,350 brought back.
//    The rest paid: the other 1,350 + 1,350 back; 1497 at nil.
// Finance app: only part 1 (rule 37) is here. Goods lost or written off (section 17(5)(h)) and goods sent to a branch with another
// GSTIN (transfer invoices) are the stores' (stock adjustments, transfers); gratuity provisions are HR's. The rack bought on a
// purchase order, received and billed in the full system is an expense bill from the vendor to 5200 Purchases and services with
// the same amounts, so every figure below is the full system's.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi177@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera177@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju177@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya177@demo.in', ['PURCHASE_EXEC']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const co = Store.all('mdm.company')[0].id, r2 = n => Math.round(n * 100) / 100;
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), Store.all('mdm.company')[0], ''); };
const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0];
const bal = key => r2(Store.find('fin.journal_line', l => l.ledger_id === Config.setting(co, key, '')).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
const balanced = id => { const ls = Store.find('fin.journal_line', l => l.journal_entry_id === id); return ls.length > 0 && Math.abs(ls.reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) < 0.005; };
const today = dtYmd_(dtDay_()), P = today.slice(0, 7), G = '32AAACD1234E1Z5';
const accU = userOf(acc);
let r;

// ================= 0. set-up
check('dictionary: credit held back; reversal and reclaim tax lines (transfer invoices and provisions are not in this app)', DT.DD_VERSION === 'finance-1.1' &&
  !!Config.table('fin.itc_reversal') && !Config.has('purchase.transfer_invoice') && !Config.has('fin.provision_run') && Config.table('fin.journal_tax_line').cols.find(c => c.n === 'direction').ch.split(',').indexOf('reclaim') >= 0);
check('ledger 1497 Input GST held back with its setting; on by default (no 2465: gratuity is HR\'s)', !!led('1497') && Config.setting(co, 'ledger.itc_held', '') === led('1497').id &&
  !led('2465') && Config.setting(co, 'gst.rule37', '') === 'yes');
check('no number series for transfer invoices', Store.find('mdm.number_series', n => n.document_type === 'transfer_invoice').length === 0);
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: G, branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const V1 = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847000177', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V1.id, version: Store.get('mdm.party', V1.id).version }, acc), 'verify');
{ let e = ok(api('vouchers.save', { kind: 'expense_bill', voucher_date: today, narration: 'Steel racks', party_id: V1.id, vendor_bill_no: 'KM-177', vendor_bill_date: today, lines: [{ ledger_id: led('5200').id, amount: 30000, tax_code_id: g18 }] }, acct), 'bill');
  e = Store.get('fin.voucher', e.id); ok(api('vouchers.post', { id: e.id, version: e.version }, acc), 'post bill'); }
const bill = Store.find('fin.voucher', v => v.vendor_bill_no === 'KM-177')[0];
const oi = () => Store.find('fin.open_item', o => o.side === 'payable' && o.kind === 'bill' && /KM-177/.test(o.document_no))[0];
check('the bill is posted: ₹35,400 payable with CGST 2,700 and SGST 2,700', bill.status === 'posted' && Number(oi().amount) === 35400, [bill.status, oi() && oi().amount]);

// ================= 1. unpaid 180 days (rule 37)
check('a bill not yet 180 days old: nothing held back', dtItcHoldNightly_(accU) === 0 && !Store.find('fin.itc_reversal', () => true).length);
const old = new Date(dtDay_().getTime() - 200 * 864e5);
Tx.run('t', accU, tx => tx.update('fin.open_item', oi().id, { document_date: old }));
check('unpaid 200 days but the credit was never taken (not in GSTR-2B, credit only from GSTR-2B): nothing held back', Config.setting(co, 'gst.itc_2b_only', '') === 'yes' && dtItcHoldNightly_(accU) === 0);
setS('gst.itc_2b_only', 'no');   // the credit taken in the bill's month
check('unpaid 200 days: held back', dtItcHoldNightly_(accU) === 1);
let rv = Store.find('fin.itc_reversal', x => x.kind === 'rule37_reverse');
check('…CGST 2,700 and SGST 2,700, the whole bill unpaid, with a balanced journal', rv.length === 1 && Number(rv[0].cgst) === 2700 && Number(rv[0].sgst) === 2700 && Number(rv[0].amount) === 5400 && Number(rv[0].unpaid_share) === 1 && balanced(rv[0].journal_entry_id), rv[0]);
check('…in 1497 Input GST held back: ₹5,400', bal('ledger.itc_held') === 5400);
check('…the tax lines carry our GSTIN and say reversal', Store.find('fin.journal_tax_line', t => t.direction === 'reversal' && t.party_gstin === G).length === 2);
check('…Accounts is told', ok(api('notices.list', {}, acc), 'n').some(n => /held back on bills unpaid for 180 days/.test(n.body)));
check('run again: nothing new', dtItcHoldNightly_(accU) === 0);
let g = ok(api('gst.get', { period: P }, acct), 'gst');
check('GSTR-3B: 4(B)(2) bills unpaid after 180 days CGST 2,700 SGST 2,700, taken off the credit', g.r3.rev37.cgst === 2700 && g.r3.rev37.sgst === 2700 && g.r3.net.cgst === r2(g.r3.itcRcm.cgst + g.r3.itcOther.cgst + g.r3.reclaim.cgst - 2700 - g.r3.revLoss.cgst), g.r3);
ok(api('payments.create', { partyId: V1.id, amount: 17700, mode: 'neft_rtgs', instrument_no: 'UTR-177A' }, acct), 'pay half');
check('half paid: credit brought back', dtItcHoldNightly_(accU) === 1);
let rc = Store.find('fin.itc_reversal', x => x.kind === 'rule37_reclaim');
check('…CGST 1,350 and SGST 1,350; ₹2,700 still held', rc.length === 1 && Number(rc[0].cgst) === 1350 && Number(rc[0].sgst) === 1350 && bal('ledger.itc_held') === 2700 && balanced(rc[0].journal_entry_id), rc[0]);
g = ok(api('gst.get', { period: P }, acct), 'gst');
check('GSTR-3B: 4(A)(5) credit brought back CGST 1,350', g.r3.reclaim.cgst === 1350 && g.r3.reclaim.sgst === 1350);
ok(api('payments.create', { partyId: V1.id, amount: 17700, mode: 'neft_rtgs', instrument_no: 'UTR-177B' }, acct), 'pay rest');
dtItcHoldNightly_(accU);
check('all paid: everything brought back, 1497 at nil', bal('ledger.itc_held') === 0 && Store.find('fin.itc_reversal', x => x.kind === 'rule37_reclaim').length === 2);
setS('gst.rule37', 'no');
Tx.run('t', accU, tx => { const o = oi(); tx.update('fin.open_item', o.id, { balance: 100 }); });
check('setting off: nothing held back', dtItcHoldNightly_(accU) === 0);
Tx.run('t', accU, tx => tx.update('fin.open_item', oi().id, { balance: 0 })); setS('gst.rule37', 'yes'); setS('gst.itc_2b_only', 'yes');

// ================= the books still agree
check('every journal balances', Store.find('fin.journal_entry', () => true).every(e => balanced(e.id)));
done();
