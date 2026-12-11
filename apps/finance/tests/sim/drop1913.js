// Drop 19.13: bank and cash accounts on the Chart of accounts, with overdraft and cash credit limits. Figures by hand:
// a new cash credit account "SBI cash credit" with a limit of ₹1,00,000 and nothing in it. A payment voucher of ₹60,000 from it: the
// balance goes to −₹60,000, within the limit. Another ₹50,000 would take it to −₹1,10,000, ₹10,000 beyond: with bank.overdraw = warn
// the save goes through with a note; with block it is refused. The current account (no limit) paying more than it holds: a note.
const { fullLedgers, check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1913@demo.in', ['CLIENT_SUPER']), acc = addUser(dt, 'Meera Accounts Manager', 'meera1913@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju1913@demo.in', ['ACCOUNTANT']), store = addUser(dt, 'Kumar Store', 'kumar1913@demo.in', ['STOREKEEPER']);
fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const co = Store.all('mdm.company')[0].id;
check('the setting bank.overdraw is warn to start, under payments', Config.setting(co, 'bank.overdraw', '') === 'warn' && ok(api('settings.list', {}, sup), 's').settings.some(x => x.key === 'bank.overdraw' && x.group === 'payments'));
let coa = ok(api('coa.get', {}, acc), 'coa');
check('the Chart of accounts lists the bank and cash accounts (cash and the current account seeded)', coa.banks.length === 2 && coa.banks.some(b => b.kind === 'cash') && coa.banks.some(b => b.kind === 'current') && coa.canBank === true);
check('a storekeeper may not add one', !api('banks.save', { name: 'X', kind: 'current' }, store).ok);
let r = api('banks.save', { name: 'SBI cash credit', kind: 'cash_credit', bank_name: 'State Bank of India', branch_name: 'Kochi', account_no: '30123456789', account_no_confirm: '30123456780', ifsc: 'SBIN0001234', limit_amount: 100000 }, acc);
check('the account number typed twice must match', !r.ok && /not the same/.test(err(r)), err(r));
r = api('banks.save', { name: 'SBI cash credit', kind: 'cash_credit', bank_name: 'State Bank of India', account_no: '30123456789', account_no_confirm: '30123456789', ifsc: 'SBIN01234', limit_amount: 100000 }, acc);
check('an IFSC in the wrong form is refused', !r.ok && /IFSC/.test(err(r)), err(r));
coa = ok(api('banks.save', { name: 'SBI cash credit', kind: 'cash_credit', bank_name: 'State Bank of India', branch_name: 'Kochi', account_no: '30123456789', account_no_confirm: '30123456789', ifsc: 'SBIN0001234', limit_amount: 100000 }, acc), 'save');
const cc = coa.banks.find(b => b.name === 'SBI cash credit'), led = Store.get('mdm.ledger', Store.get('mdm.bank_account', cc.id).ledger_id);
check('added: its own ledger of type bank under the bank group, a free code; the number kept sealed, ending 6789', led.ledger_type === 'bank' && led.ledger_group_id === Store.find('mdm.ledger', l => l.code === '1210')[0].ledger_group_id && !!led.code && led.code !== '1210' && cc.last4 === '6789' && Store.get('mdm.bank_account', cc.id).account_no !== '30123456789', [led.code, cc.last4]);
check('…its limit ₹1,00,000, balance nil, ₹1,00,000 available', cc.limit === 100000 && cc.balance === 0 && cc.available === 100000, cc);
check('a limit is only for overdraft and cash credit accounts', /limit/.test(err(api('banks.save', { name: 'HDFC current', kind: 'current', limit_amount: 5000 }, acc))));
const exp = Store.find('mdm.ledger', l => l.code === '5530')[0] || Store.find('mdm.ledger', l => l.ledger_type === 'general' && /expense/i.test(l.name))[0];
const pay = (bankId, amt) => api('vouchers.save', { kind: 'payment', voucher_date: dtYmd_(dtDay_()), bank_account_id: bankId, narration: 'Rent', lines: [{ ledger_id: exp.id, amount: amt }] }, acct);
let p1 = pay(cc.id, 60000); if (!p1.ok) console.log('P1', JSON.stringify(p1).slice(0, 600)); const v1 = (p1.data.voucher || p1.data); const post1 = api('vouchers.post', { id: v1.id, version: Store.get('fin.voucher', v1.id).version }, acc);
check('₹60,000 paid from it: within the limit, no note', post1.ok && !(post1.notes || []).some(n => /limit/.test(n)), post1);
coa = ok(api('coa.get', {}, acc), 'coa2'); check('…balance −₹60,000, ₹40,000 available', coa.banks.find(b => b.id === cc.id).balance === -60000 && coa.banks.find(b => b.id === cc.id).available === 40000);
let p2 = pay(cc.id, 50000); const v2 = (p2.data.voucher || p2.data); let post2 = api('vouchers.post', { id: v2.id, version: Store.get('fin.voucher', v2.id).version }, acc);
check('₹50,000 more (−₹1,10,000) with warn: posted, with a note that it is ₹10,000 beyond the limit', post2.ok && (post2.notes || []).some(n => /SBI cash credit/.test(n) && /10,000/.test(n)), post2.notes);
setS('bank.overdraw', 'block');
let p3 = pay(cc.id, 1000); const v3 = (p3.data.voucher || p3.data); const post3 = api('vouchers.post', { id: v3.id, version: Store.get('fin.voucher', v3.id).version }, acc);
check('with block: a further ₹1,000 is refused', !post3.ok && /limit/.test(err(post3)), err(post3));
const cur = coa.banks.find(b => b.kind === 'current');
setS('bank.overdraw', 'warn');
let p4 = pay(cur.id, 500); const v4 = (p4.data.voucher || p4.data); const post4 = api('vouchers.post', { id: v4.id, version: Store.get('fin.voucher', v4.id).version }, acc);
check('the current account (no limit) paying ₹500 it does not hold: posted with a note', post4.ok && (post4.notes || []).some(n => /goes below|beyond/.test(n)), post4.notes);
check('details can be changed (the IFSC), the number kept when not typed again', ok(api('banks.save', { id: cc.id, version: Store.get('mdm.bank_account', cc.id).version, name: 'SBI cash credit', kind: 'cash_credit', bank_name: 'State Bank of India', ifsc: 'SBIN0005678', limit_amount: 150000 }, acc), 'edit').banks.find(b => b.id === cc.id).limit === 150000 && Store.get('mdm.bank_account', cc.id).ifsc === 'SBIN0005678' && Store.get('mdm.bank_account', cc.id).account_no_last4 === '6789');
done();
