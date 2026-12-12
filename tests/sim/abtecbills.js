// A Purchase desk with supplier bills and payments on and Accounts off (ABTEC, 12 Dec 2026): what the bills part needs from
// Accounts comes with it: the company's own bank accounts (Pay vendors › Our bank accounts), vendor statements, payables ageing
// and the MSME report, and opening dues from Excel. The accounts screens themselves (chart of accounts, vouchers, petty cash) and
// the settings for filing GST and TDS returns stay hidden.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);

const accMgr = addUser(dt, 'Meera Accounts', 'meera.ab@demo.in', ['ACC_MGR']);
const sup = addUser(dt, 'Sanjay Super', 'sanjay.ab@demo.in', ['CLIENT_SUPER']);
const pexec = addUser(dt, 'Priya Purchase', 'priya.ab@demo.in', ['PURCHASE_EXEC']);
ok(api('parts.apply', { parts: { desk: true, receiving: true, bills: true, stores: true, onhand: true, sales: false, accounts: false, people: false, work: false, ops: false }, reason: 'ABTEC as built' }, dt), 'parts');
check('ABTEC: accounts and sales are off', dtPartsOff_(co).accounts && dtPartsOff_(co).sales && !dtPartsOff_(co).bills);

// bank accounts
const bl = api('banks.list', {}, accMgr);
check('banks.list answers Accounts with the bills part on', bl.ok && Array.isArray(bl.data.banks) && bl.data.canBank, bl.error || '');
const nb = api('banks.save', { kind: 'current', name: 'SBI current account', bank_name: 'State Bank of India', branch_name: 'Kochi', account_no: '123456789012', account_no_confirm: '123456789012', ifsc: 'SBIN0000001', only: true }, accMgr);
check('Accounts adds a bank account', nb.ok && nb.data.banks.some(b => b.name === 'SBI current account' && b.last4 === '9012'), nb.error || '');
check('the answer is the bank list alone, not the chart of accounts', nb.ok && !nb.data.ledgers && !nb.data.groups);
const b = nb.ok && nb.data.banks.find(x => x.name === 'SBI current account');
if (b) {
  const lay = api('banks.layout', { id: b.id, version: b.version, layout: null, only: true }, accMgr);
  check('Accounts sets the bank file layout', lay.ok && !lay.data.ledgers, lay.error || '');
}
check('a Purchase executive is refused the bank accounts', !api('banks.list', {}, pexec).ok);
check('the chart of accounts stays hidden', !api('coa.get', {}, accMgr).ok);

// statements, ageing, MSME
check('payables ageing answers', api('statements.ageing', { side: 'payable' }, accMgr).ok, api('statements.ageing', { side: 'payable' }, accMgr).error);
check('the MSME report answers', api('msme.report', {}, accMgr).ok, api('msme.report', {}, accMgr).error);
const ta = tiles(accMgr);
check('Accounts has Statements and ageing', ta.indexOf('statements') >= 0, ta);
['coa', 'vouchers', 'opening', 'petty_cash', 'books'].forEach(a => check('Accounts has no ' + a, ta.indexOf(a) < 0, ta));
const dash = ok(api('dash.get', { dept: 'accounts' }, accMgr), 'dash');
check('the To pay card is worked out', dash.data.acc_payable && !dash.data.acc_payable.failed, dash.data.acc_payable);

// opening dues
const od = api('imports.check', { kind: 'opening_dues', rows: [] }, sup);
check('opening dues may be imported (an empty file is refused for being empty, not for the right)', !od.ok && od.errors[0].code === 'invalid', JSON.stringify(od).slice(0, 300));

// settings: the bills part's stay, the returns' go
const sl = ok(api('settings.list', {}, sup), 'settings');
const keys = JSON.stringify(sl);
['gst.eway_limit', 'gst.rule37', 'msme.bank_rate', 'bank.overdraw', 'purchase.payment_mode'].forEach(k => check('setting shown: ' + k, keys.indexOf('"' + k + '"') >= 0));
['gst.itc_2b_only', 'gst.einvoice', 'gst.quarterly_from', 'tds.interest_pct', 'tcs.enabled', 'claim.km_rate', 'cheque.stale_days', 'loan.remind_days'].forEach(k => check('setting hidden: ' + k, keys.indexOf('"' + k + '"') < 0));

// a full system is unchanged
ok(api('parts.apply', { product: 'full', reason: 'back to full' }, dt), 'full');
check('full system: Accounts has the chart of accounts and petty cash', ['coa', 'petty_cash'].every(a => tiles(accMgr).indexOf(a) >= 0), tiles(accMgr));
const sf = JSON.stringify(ok(api('settings.list', {}, sup), 'settings full'));
check('full system: GST return settings shown', sf.indexOf('"gst.itc_2b_only"') >= 0);

// on screen (phone, Hindi): ABTEC's set-up again; Pay vendors › Bank and cash accounts › add one
ok(api('parts.apply', { parts: { desk: true, receiving: true, bills: true, stores: true, onhand: true, sales: false, accounts: false, people: false, work: false, ops: false }, reason: 'ABTEC again' }, dt), 'parts again');
const uikit = require('./uikit.js');
(async () => {
  const u = ok(api('users.save', { name: 'Anil Accounts', login: 'anil.ab@demo.in', roles: ['ACC_MGR'] }, dt), 'anil'); const anil = signInAs('anil.ab@demo.in', u.tempPin, '583731');
  ok(api('user.language', { lang: 'hi' }, anil), 'hi');
  const k = await uikit('ab');
  await k.signIn('anil.ab@demo.in', '583731'); await k.go('pay', 2500);
  const btn = await k.p.$('main button:has-text("बैंक और नकद खाते")');
  k.expect('Pay vendors shows Bank and cash accounts', !!btn);
  await btn.click(); await k.wait(2000);
  k.expect('the bank accounts page lists the SBI account', (await k.p.textContent('main')).includes('SBI current account'));
  await k.p.evaluate(() => bankForm('')); await k.wait(400);
  await k.p.fill('#bk_name', 'HDFC current'); await k.p.fill('#bk_bank', 'HDFC Bank'); await k.p.fill('#bk_acc', '50100123456789'); await k.p.fill('#bk_acc2', '50100123456789'); await k.p.fill('#bk_ifsc', 'HDFC0000001');
  await k.p.click('#modal button.btn:not(.ghost)'); await k.wait(1500);
  k.expect('saved from the screen and the page stays on the bank list', (await k.p.textContent('main')).includes('HDFC current') && await k.p.evaluate(() => !!S.bankOnly && !S.coa.ledgers));
  k.expect('the page fits a phone', await k.fits()); await k.shot('1-banks');
  await k.go('queue', 2000);
  k.expect('the payment queue shows Bank and cash accounts too', !!(await k.p.$('main button:has-text("बैंक और नकद खाते")')));
  done(); await k.done();
})();
