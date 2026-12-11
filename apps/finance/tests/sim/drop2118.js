// Drop 21.18: donations and funds. Flood relief (for a purpose, budget ₹1,00,000) has its own cost centre. Sharma gives ₹50,000 by
// UPI (PAN given) and Nair ₹3,000 in cash (no 80G: cash above ₹2,000): ₹53,000 Cr restricted funds received. ₹20,000 of relief kits
// paid from the bank, tagged with the fund's cost centre: spent ₹20,000, left ₹33,000, 20 % of the budget. Form 10BD: two rows.
const { check, done } = require('./lib.js');
const sales19 = require('./sales19.js');
const uikit = require('./uikit.js');
(async () => {
  const s = sales19('2118'), { ok, tok, dt } = s, err = r => (r.errors || []).map(e => e.message).join(' | ');
  ok(apiRaw('modules.apply', { changes: [{ code: 'FUND', on: false }] }, dt), 'off');   // Finance app: every module starts on; switched off to see it shut
  check('off until DigiTrans switches the module on', !api('fund.home', {}, tok.acc).ok);
  ok(api('modules.apply', { changes: [{ code: 'FUND', on: true }] }, dt), 'mods');
  let h = ok(api('fund.save', { name: 'Flood relief', kind: 'restricted', grantor: 'Public appeal', budget: 100000 }, tok.acc), 'fund');
  const f = h.funds[0], cc = Store.find('ops.fund', x => x.id === f.id)[0].cost_centre_id;
  check('the fund has its own cost centre', f.costCentre === 'Fund: Flood relief' && Store.get('mdm.cost_centre', cc));
  const nair = s.customer('Nair', '9847218181'), bank = h.banks.find(b => !b.cash), cash = h.banks.find(b => b.cash);
  check('a non-cash gift needs its reference', !api('fund.donate', { partyId: s.cust.partyId, fundId: f.id, amount: 50000, mode: 'upi', bankAccountId: bank.id }, tok.acct).ok);
  check('cash goes to a cash account', !api('fund.donate', { partyId: nair.partyId, fundId: f.id, amount: 3000, mode: 'cash', bankAccountId: bank.id }, tok.acct).ok);
  h = ok(api('fund.donate', { partyId: s.cust.partyId, fundId: f.id, amount: 50000, mode: 'upi', reference: 'UPI-88', bankAccountId: bank.id, kind: 'specific', pan: 'abcpe1234f', address: 'Kochi' }, tok.acct), 'd1');
  check('Sharma\'s receipt: ₹50,000, eligible for 80G, in words', h.receipt.amount === 50000 && h.receipt.eligible && h.receipt.pan === 'ABCPE1234F' && /fifty thousand/i.test(h.receipt.words), h.receipt);
  h = ok(api('fund.donate', { partyId: nair.partyId, fundId: f.id, amount: 3000, mode: 'cash', bankAccountId: cash.id }, tok.acct), 'd2');
  check('Nair\'s ₹3,000 in cash: no 80G', h.receipt.eligible === false);
  const led = Ledger.setting(Auth.user(dt), 'ledger.restricted_funds'), cr = Store.find('fin.journal_line', l => l.ledger_id === led).reduce((t, l) => t + Number(l.credit || 0) - Number(l.debit || 0), 0);
  check('₹53,000 to restricted funds received', cr === 53000, cr);
  const exp = Store.find('mdm.ledger', l => l.code === '5310')[0];
  const vo = ok(api('vouchers.save', { kind: 'payment', voucher_date: dtYmd_(dtDay_()), narration: 'Relief kits', bank_account_id: Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0].id, lines: [{ ledger_id: exp.id, amount: 20000, cost_centre_id: cc }] }, tok.acct), 'v');
  const vid = (vo.voucher || vo).id;
  ok(api('vouchers.post', { id: vid, version: Store.get('fin.voucher', vid).version }, tok.acc), 'vp');
  h = ok(api('fund.home', {}, tok.acc), 'h');
  const F = h.funds[0];
  check('spent ₹20,000, left ₹33,000, 20 % of the budget', F.received === 53000 && F.spent === 20000 && F.left === 33000 && F.used === 20, F);
  const t = ok(api('fund.form10bd', {}, tok.acc), '10bd');
  check('Form 10BD: two rows, ₹53,000, one without an ID', t.rows.length === 2 && t.total === 53000 && t.noId === 1 && t.rows[0].idType === 'PAN', t);
  check('sales cannot record donations', !api('fund.donate', { partyId: nair.partyId, fundId: f.id, amount: 1, mode: 'cash', bankAccountId: cash.id }, tok.exec).ok);
  const integ = dtIntegrityCheck_(Auth.user(dt)); check('integrity', !integ || !(integ.problems && integ.problems.length), integ);
  const k = await uikit('2118');
  ok(api('user.language', { lang: 'hi' }, tok.acc), 'hi');
  await k.signIn(s.login('acc'), s.pin.acc); await k.go('funds', 1500);
  const txt = await k.text();
  check('Donations (Hindi): Sharma ₹50,000, Nair without 80G', txt.includes('दान दर्ज करें') && txt.includes('Sharma') && txt.includes('80G नहीं'), txt.slice(0, 400));
  check('fits a phone', await k.fits()); await k.shot('1-donations');
  done(); process.exit(process.exitCode || 0);
})();
