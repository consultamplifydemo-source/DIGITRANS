// Drop 19.10: opening dues in a foreign currency. Figures by hand: USD at 80 on 1 Oct 2026; Texas Valves owed USD 1,000 on a bill of
// 1 Oct 2026 before DigiTrans: brought in as ₹80,000 with USD 1,000 still due. Received today USD 1,000 = ₹83,000 at 83: gain ₹3,000,
// the due settled. A due with its own rate (USD 600 at 81 = ₹48,600) and refusals (an unknown currency; no rate on the day).
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1910@demo.in', ['CLIENT_SUPER']), acc = addUser(dt, 'Meera Accounts Manager', 'meera1910@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju1910@demo.in', ['ACCOUNTANT']), mgr = addUser(dt, 'Anil Sales Manager', 'anil1910@demo.in', ['SALES_MGR']);
const co = Store.all('mdm.company')[0].id, today = dtYmd_(dtDay_()), r2 = n => Math.round(n * 100) / 100;
const bal = id => r2(Store.find('fin.journal_line', l => l.ledger_id === id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)), B = k => bal(Config.setting(co, 'ledger.' + k, ''));
ok(api('parties.save', party({ name: 'Texas Valves Inc', country: 'US', state: '96', pin: '73301', city: 'Austin', region: 'Texas', phone: '5125551910' }), mgr), 'cust');
const cp = Store.find('mdm.party', p => p.name === 'Texas Valves Inc')[0];
const row = o => Object.assign({ party: 'Texas Valves Inc', side: 'receivable', document_no: 'TV-OLD-1', document_date: '01-10-2026', amount: '1000', currency: 'USD' }, o || {});
let ch = ok(api('imports.check', { kind: 'opening_dues', rows: [row()], firstRow: 3 }, acc), 'off');
check('with foreign currency off, a due in USD is refused', ch.failed === 1 && /module EXIM/.test(ch.errors[0].errors.map(e => e.message).join()), ch.errors);
ok(api('modules.apply', { changes: [{ code: 'EXIM', on: true }] }, dt), 'EXIM on');
ok(api('fx.rateSave', { currency: 'USD', date: '2026-10-01', rate: 80, source: 'FBIL' }, acct), 'rate 80');
ok(api('fx.rateSave', { currency: 'USD', date: today, rate: 83, source: 'FBIL' }, acct), 'rate 83');
check('the template has Currency and Rate', ok(api('imports.spec', {}, acc), 'spec').kinds.opening_dues.cols.some(c => c.key === 'currency' && c.choices.includes('USD')) && ok(api('imports.spec', {}, acc), 'spec').kinds.opening_dues.cols.some(c => c.key === 'rate'));
ch = ok(api('imports.check', { kind: 'opening_dues', rows: [row(), row({ document_no: 'TV-OLD-2', currency: 'XYZ' }), row({ document_no: 'TV-OLD-3', document_date: '01-09-2026' })], firstRow: 3 }, acc), 'check');
check('check: USD on 1 Oct passes; an unknown currency and a day with no rate are refused', ch.ok === 1 && ch.failed === 2 && /not one of the choices|not known/.test(ch.errors[0].errors.map(e => e.message).join()) && /no rate is kept/.test(ch.errors[1].errors.map(e => e.message).join()), ch.errors);
ok(api('imports.run', { kind: 'opening_dues', rows: [row(), row({ document_no: 'TV-OLD-4', amount: '600', rate: '81' })], firstRow: 3, fileName: 'dues.xlsx' }, acc), 'run');
const oi = no => Store.find('fin.open_item', o => o.document_no === no)[0];
check('USD 1,000 at 80: ₹80,000 due, USD 1,000 kept on it', Number(oi('TV-OLD-1').amount) === 80000 && oi('TV-OLD-1').currency_code === 'USD' && Number(oi('TV-OLD-1').fx_rate) === 80 && Number(oi('TV-OLD-1').fx_balance) === 1000, oi('TV-OLD-1'));
check('its own rate: USD 600 at 81 = ₹48,600', Number(oi('TV-OLD-4').amount) === 48600 && Number(oi('TV-OLD-4').fx_balance) === 600);
check('Foreign currency lists them among the open bills', ok(api('fx.home', {}, acct), 'h').receivable.some(x => x.no === 'TV-OLD-1'));
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
const m = ok(api('fx.receive', { partyId: cp.id, currency: 'USD', bank_account_id: bank.id, instrument_no: 'TT9', fx_amount: 1000, amount: 83000, date: today, billIds: [oi('TV-OLD-1').id] }, acct), 'receive').result;
check('USD 1,000 received at 83 = ₹83,000: the due settled, gain ₹3,000', m.rate === 83 && m.diff === 3000 && Number(oi('TV-OLD-1').fx_balance) === 0 && Number(oi('TV-OLD-1').balance) === 0 && B('fx_gain') === -3000, [m.rate, m.diff, oi('TV-OLD-1').balance, B('fx_gain')]);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, open items and edit log agree', ic.issues === 0, ic); }
done();
