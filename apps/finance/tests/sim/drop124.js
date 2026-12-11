// Drop 12.4: old years set aside, with the clock moved through 2026-27, 2027-28 and 2028-29. Whatever is asked before must be answered the same after.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = ymd => { shift = new Real(ymd + 'T10:00:00+05:30').getTime() - Real.now(); };
at('2026-11-24');
const { fullLedgers, check, signInAs, party, editParty, done, G } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
let dt = signInAs('digitrans.admin', '246810', '730519'); const P = {};
const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); P[login] = pin; return signInAs(login, u.tempPin, pin); };
let acc = user('Meera', 'meera@demo.in', ['ACC_MGR'], '471920'), acct = user('Biju', 'biju@demo.in', ['ACCOUNTANT'], '582930'), owner = user('Thomas', 'thomas@demo.in', ['OWNER'], '693041'), exec = user('Asha', 'asha@demo.in', ['SALES_EXEC'], '704152'), store = user('Kumar', 'kumar@demo.in', ['STORE_MGR'], '815263');
fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
const again = () => { Store._memo = {}; const s = (l, pin) => ok(api('auth.signIn', { login: l, secret: pin }), l).token; dt = s('digitrans.admin', '730519'); acc = s('meera@demo.in', P['meera@demo.in']); acct = s('biju@demo.in', P['biju@demo.in']); owner = s('thomas@demo.in', P['thomas@demo.in']); exec = s('asha@demo.in', P['asha@demo.in']); store = s('kumar@demo.in', P['kumar@demo.in']); };
const co = Store.all('mdm.company')[0].id, led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0], sys = () => Jobs.sysUser(co);
const V = (kind, d, l, n) => { const v = ok(api('vouchers.save', { kind, voucher_date: d, narration: kind + ' ' + d, bank_account_id: bank.id, lines: [{ ledger_id: led(l).id, amount: n }] }, acct), 'v'); ok(api('vouchers.post', { id: v.id, version: v.version }, owner), 'p'); return v; };
const g18 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id, it = ok(api('items.save', { name: 'Valve', hsn_sac: '848180', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'i').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const c = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), exec), 'c').party; ok(editParty(acc, c.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open', credit_days: 900 })), 'l'); const cust = Store.find('mdm.customer', x => x.party_id === c.id)[0].id;
Store.apply('mdm.company', [], [{ id: co, row: Object.assign({}, Store.get('mdm.company', co), { credit_grace_days: 2000 }) }]);
const sell = q => ok(api('invoices.direct', { customerId: cust, lines: [{ itemId: it.id, qty: q, uom: 'NOS', rate: 100, discount: 0 }] }, acct), 'inv');   // Finance app: a bill without an order (no orders, deliveries or stock)
const jn = (d, a, b, n) => { const v = ok(api('vouchers.save', { kind: 'journal', voucher_date: d, narration: 'journal', lines: [{ ledger_id: led(a).id, debit: n }, { ledger_id: led(b).id, credit: n }] }, acct), 'j'); ok(api('vouchers.post', { id: v.id, version: v.version }, owner), 'jp'); return v; };
const i1 = sell(10); V('receipt', '2026-11-20', '4900', 100000); V('payment', '2026-11-21', '5530', 40000); for (let i = 0; i < 12; i++) jn('2026-11-22', '5530', '2490', 700); for (let i = 0; i < 4; i++) sell(1); const kv = V('payment', '2026-11-22', '5530', 21);
const R1 = ok(api('receipts.create', { partyId: c.id, customerId: cust, amount: 500, mode: 'cash', allocations: [] }, acct).ok ? { ok: true, data: 1 } : { ok: true, data: 0 }, 'r');
check('too early to set anything aside', !api('aside.set', { upTo: '2026-27' }, owner).ok && !api('aside.set', { upTo: '2025-26' }, acct).ok);
const roll = (day, fy) => { at(day); Store._memo = {}; Store._known = {}; dtYearFiles_(); Store.scope(co); dtPeNightly_(sys()); Store.scope(null); again(); };
const close = name => { const y = n => Store.find('mdm.fiscal_year', f => f.name === n)[0]; let r = api('pe.yearLock', { id: y(name).id, version: y(name).version }, acc); if (!r.ok) throw new Error(JSON.stringify(r)); r = api('pe.yearClose', { id: y(name).id, version: y(name).version }, owner); if (!r.ok) throw new Error(JSON.stringify(r)); };
roll('2027-05-10'); close('2026-27'); sell(5); V('payment', '2027-05-08', '5530', 900); jn('2027-05-09', '5530', '2490', 50); const late = V('payment', '2027-05-05', '5530', 33);
check('a year that ended last month stays', !api('aside.set', { upTo: '2026-27' }, owner).ok);
roll('2028-05-10'); close('2027-28'); sell(3); V('receipt', '2028-05-09', '4900', 700);
const strip = o => JSON.parse(JSON.stringify(o, (k, v) => (k === 'id' || k === 'at' ? undefined : v)));
const ask = { fs: () => api('fs.get', { from: '2028-04-01', to: '2028-05-10' }, acc), fsLast: () => api('fs.get', { from: '2027-04-01', to: '2028-03-31' }, acc), fsOld: () => api('fs.get', { from: '2026-04-01', to: '2027-03-31' }, acc), book: () => api('books.ledger', { ledgerId: led('5530').id, from: '2028-04-01', to: '2028-05-10' }, acc), bank: () => api('books.ledger', { ledgerId: bank.ledger_id, from: '2028-04-01', to: '2028-05-10' }, acc),
  bookOld: () => api('books.ledger', { ledgerId: led('5530').id, from: '2026-04-01', to: '2027-03-31' }, acc), dayOld: () => api('books.day', { from: '2026-11-20', to: '2026-11-24' }, acc), party: () => api('statements.party', { partyId: c.id, from: '2028-04-01', to: '2028-05-10' }, acc), age: () => api('statements.ageing', { asOn: '2028-05-10' }, acc),
  coa: () => api('coa.get', {}, acc), years: () => { const r = api('pe.years', {}, acc); if (r.ok) { delete r.data.aside; } return r; } };
// Finance app: the stock valuation register (13.01) is the stores'; no stock ledger to read
const all = () => { const o = {}; Object.keys(ask).forEach(k => { Store._memo = {}; const r = ask[k](); o[k] = JSON.stringify(strip(r)); if (!r.ok) console.log('NOT OK ' + k + ' ' + o[k].slice(0, 200)); }); return o; };
const before = all();
check('every question has an answer', Object.keys(before).every(k => /"ok":true/.test(before[k])), Object.keys(before).filter(k => !/"ok":true/.test(before[k])));
const reads = f => { Store._memo = {}; return Store.all(f).length; }, n0 = reads('fin.journal_line'), a0 = reads('wf.audit_log');
check('not by Accounts, not a later year', !api('aside.set', { upTo: '2026-27' }, acc).ok && !api('aside.set', { upTo: '2027-28' }, owner).ok);
const set = ok(api('aside.set', { upTo: '2026-27' }, owner), 'set'); check('set aside: fewer rows stand for the year', set.aside === '2026-27' && set.carryRows < set.asideRows, [set.asideRows, set.carryRows]);
check('everyday reading is shorter', reads('fin.journal_line') < n0 && reads('wf.audit_log') < a0, [n0, reads('fin.journal_line'), a0, reads('wf.audit_log')]);
const after = all(); Object.keys(ask).forEach(k => check('the same answer: ' + k, after[k] === before[k], [(() => { let i = 0; while (i < before[k].length && before[k][i] === after[k][i]) i++; return before[k].slice(Math.max(0, i - 60), i + 60) + ' >>> ' + after[k].slice(Math.max(0, i - 60), i + 60); })()]));
Store._memo = {}; Store.scope(co); let ic = dtIntegrityCheck_(sys(), true); Store.scope(null); check('the nightly check finds nothing, the whole edit log included', ic.issues === 0 && ic.chainRows > a0 - 5, ic);
Store._memo = {}; const oldJe = Store.withAside(() => Store.find('fin.journal_entry', e => e.source_id && e.voucher_type === 'sales')[0]); check('an old entry still opens', ok(api('books.entry', { id: oldJe.id }, acc), 'e').lines.length > 1);
check('a closed year set aside is not opened again', /bring the old years back/.test(JSON.stringify(api('pe.yearReopen', { id: Store.find('mdm.fiscal_year', f => f.name === '2026-27')[0].id, reason: 'x', version: 9 }, owner))));
sell(2); V('payment', '2028-05-09', '5530', 11); Store._memo = {}; Store.scope(co); ic = dtIntegrityCheck_(sys(), true); Store.scope(null); check('work goes on', ic.issues === 0, ic);
// a row carried forward whole is changed in both places
Store._memo = {}; Store.scope(co); const kept = Store.find('fin.journal_entry', e => e.source_id === kv.id)[0]; Tx.run('t', sys(), tx => { tx.update('fin.journal_entry', kept.id, { is_reversed: true }); }); Store._memo = {}; const inCarry = Store.get('fin.journal_entry', kept.id), inOld = Store.withAside(() => Store.get('fin.journal_entry', kept.id)); Tx.run('t', sys(), tx => { tx.update('fin.journal_entry', kept.id, { is_reversed: false }); }); Store.scope(null); check('a change reaches the old file too', dtBool_(inCarry.is_reversed) && dtBool_(inOld.is_reversed));
const now = all(); ok(api('aside.back', {}, owner), 'back'); check('brought back: all rows are read', reads('fin.journal_line') > n0); const back = all(); Object.keys(ask).forEach(k => { if (back[k] !== now[k]) check('the same answer brought back: ' + k, false, [now[k].slice(0, 300), back[k].slice(0, 300)]); }); check('the same answers brought back', Object.keys(ask).every(k => back[k] === now[k]));
ok(api('aside.set', { upTo: '2026-27' }, owner), 'set2'); const n2 = all(); check('and set aside again', Object.keys(ask).every(k => n2[k] === now[k]));
done();
