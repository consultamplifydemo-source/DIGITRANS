// Drop 21.16: collections and policies. On 1 July 2026 we lend Sharma ₹12,000 in 12 monthly instalments from 1 August. By 29
// November nothing is paid: 4 instalments late, 120 days past due (over 90). Asha notes a call, then a promise of ₹2,200 by 5
// December. ₹2,000 principal and ₹200 interest are collected (a draft entry; Meera posts it): the night after 5 December the promise
// is kept. A health policy renewing in 20 days is told once.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = ymd => { shift = new Real(ymd + 'T10:00:00+05:30').getTime() - Real.now(); };
at('2026-07-01');
const { check, signInAs, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2116'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ');
  ok(api('modules.apply', { changes: [{ code: 'LOAN', on: true }] }, dt), 'mods');
  const ou = ok(api('users.save', { name: 'Thomas', login: 'thomas2116@demo.in', roles: ['OWNER'] }, dt), 'o'), owner = signInAs('thomas2116@demo.in', ou.tempPin, '371216');
  const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
  let l = ok(api('bor.save', { side: 'given', name: 'Shop loan', lender: 'Sharma', partyId: s.cust.partyId, kind: 'party_loan', amount: 12000, method: 'emi', every: 1, instalments: 12, rate: 12, firstDue: '2026-08-01', bankAccountId: bank.id }, tok.acct), 'l');
  l = ok(api('bor.approve', { id: l.id, version: l.version }, owner), 'a');
  ok(api('bor.txnSave', { loanId: l.id, kind: 'drawdown', date: '2026-07-01', principal: 12000, reference: 'NEFT1' }, tok.acct), 'dd');
  const post = () => { const t = Store.find('fin.borrowing_txn', x => x.borrowing_id === l.id && x.status === 'draft')[0]; return ok(api('bor.txnPost', { id: t.id, version: t.version }, tok.acc), 'post'); };
  post();
  at('2026-11-29'); Store._memo = {};
  const re = k => ok(api('auth.signIn', { login: s.login(k), secret: s.pin[k] }), 'si').token;
  ['exec', 'acc', 'acct'].forEach(k => { tok[k] = re(k); });
  let h = ok(api('lend.home', {}, tok.exec), 'h');
  const L = h.loans.find(x => x.id === l.id);
  check('29 November: 4 instalments late, 120 days past due, over 90', L.instalments === 4 && L.dpd === 120 && L.bucket === 'd90p' && h.buckets.d90p.loans === 1, L);
  let x = ok(api('lend.note', { id: l.id, kind: 'call', note: 'Said he would pay next week' }, tok.exec), 'n1');
  check('a promise needs a day and an amount', !api('lend.note', { id: l.id, kind: 'promise' }, tok.exec).ok);
  x = ok(api('lend.note', { id: l.id, kind: 'promise', promiseOn: '2026-12-05', promiseAmount: 2200 }, tok.exec), 'n2');
  check('two follow-ups, the promise open', x.notes.length === 2 && x.promise.status === 'open' && x.promise.amount === 2200);
  check('sales cannot record money', !api('lend.collect', { id: l.id, principal: 2000, interest: 200 }, tok.exec).ok);
  x = ok(api('lend.collect', { id: l.id, date: '2026-11-29', principal: 2000, interest: 200, reference: 'UPI-77' }, tok.acct), 'col');
  check('the collection waits for Accounts', x.draft === true);
  post();
  const user = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
  const renew = dtYmd_(new Date(dtDay_().getTime() + 20 * 864e5));
  ok(api('lend.policySave', { no: 'HL-5501', partyId: s.cust.partyId, insurer: 'Star Health', kind: 'health', premium: 18000, sum: 500000, pct: 15, start: '2025-12-19', renew }, tok.exec), 'pol');
  check('the same policy twice is refused', !api('lend.policySave', { no: 'HL-5501', partyId: s.cust.partyId, insurer: 'Star Health', kind: 'health', premium: 1, start: '2025-12-19', renew }, tok.exec).ok);
  check('the same policy typed in small letters is refused too (Drop 19.80: the insurer is saved with a capital)', !api('lend.policySave', { no: 'HL-5501', partyId: s.cust.partyId, insurer: 'star health', kind: 'health', premium: 1, start: '2025-12-19', renew }, tok.exec).ok);
  let n = dtLendNightly_(user);
  check('the night tells the policy once', /1 renewals told/.test(n) && /0 renewals told/.test(dtLendNightly_(user)), n);
  at('2026-12-06'); Store._memo = {};
  n = dtLendNightly_(user);
  ['exec', 'acc', 'acct'].forEach(k => { tok[k] = re(k); });
  x = ok(api('lend.loan', { id: l.id }, tok.exec), 'g');
  check('after 5 December the promise is kept (₹2,200 posted)', x.promise.status === 'kept' && /0 promises broken/.test(n), [x.promise, n]);
  h = ok(api('lend.home', {}, tok.exec), 'h2');
  check('the policy shows its commission ₹2,700', h.policies[0].commission === 2700);
  const k = await uikit('2116');
  ok(api('user.language', { lang: 'hi' }, tok.exec), 'hi');
  await k.signIn(s.login('exec'), s.pin.exec); await k.go('collections', 1500);
  const txt = await k.text();
  check('Loans to collect (Hindi): Sharma, days late', txt.includes('वसूली वाले ऋण') && txt.includes('Sharma') && txt.includes('दिन देर'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-collect');
  done(); process.exit(process.exitCode || 0);
})();
