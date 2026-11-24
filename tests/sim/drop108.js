// Drop 10.8: month end and year end, with the clock moved past 31 March. Figures worked by hand:
// Income 100,000; expenses 40,000. Accrual 3,000 on 30 Sep reversed on 1 Oct: nothing over the year.
// Prepaid 10,000 over 3 months: 3,333.33, 3,333.33, 3,333.34. Stock 100 at 100: would fetch 60 → 4,000 down; later 80 → 2,000, change −2,000.
// Profit of 2026-27: 100,000 − 40,000 − 2,000 = 58,000. April 2027: an expense of 500.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = ymd => { shift = new Real(ymd + 'T10:00:00+05:30').getTime() - Real.now(); };
at('2026-11-24');
const { check, signInAs, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
let dt = signInAs('digitrans.admin', '246810', '730519');
const P = {}; const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); P[login] = pin; return signInAs(login, u.tempPin, pin); };
let acc = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '471920'), acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930'), owner = user('Thomas Owner', 'thomas@demo.in', ['OWNER'], '693041'), exec = user('Asha Sales', 'asha@demo.in', ['SALES_EXEC'], '704152'), store = user('Kumar Store', 'kumar@demo.in', ['STORE_MGR'], '815263');
const again = () => { Store._memo = {}; const s = (l, pin) => ok(api('auth.signIn', { login: l, secret: pin }), l).token; dt = s('digitrans.admin', '730519'); acc = s('meera@demo.in', P['meera@demo.in']); acct = s('biju@demo.in', P['biju@demo.in']); owner = s('thomas@demo.in', P['thomas@demo.in']); };
const co = Store.all('mdm.company')[0].id, led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], L = k => Config.setting(co, k, ''), r2 = n => Math.round(n * 100) / 100;
const bal = id => r2(Store.find('fin.journal_line', l => l.ledger_id === id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
const sys = () => Jobs.sysUser(co), night = () => { Store._memo = {}; Store.scope(co); const o = dtPeNightly_(sys()); Store.scope(null); return o; };
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
let r;
check('dictionary dd-1.46 and seed step 46', Number(DT.DD_VERSION) >= 1.46 && ['fin.recurring_voucher', 'fin.stock_nrv', 'fin.stock_nrv_line'].every(t => !!Config.table(t)) && ['ledger.prepaid', 'ledger.accrued', 'ledger.reserves', 'ledger.stock_provision', 'ledger.stock_writedown'].every(L));
check('tiles: Accounts and the owner, not sales', tiles(acct).includes('period_end') && tiles(owner).includes('period_end') && !tiles(exec).includes('period_end'));
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
const V = (o, tok) => ok(api('vouchers.save', Object.assign({ narration: 'x' }, o), tok || acct), 'save'), post = v => ok(api('vouchers.post', { id: v.id, version: v.version }, owner), 'post');
post(V({ kind: 'receipt', voucher_date: '2026-06-10', bank_account_id: bank.id, lines: [{ ledger_id: led('4900').id, amount: 100000 }] }));
post(V({ kind: 'payment', voucher_date: '2026-06-15', bank_account_id: bank.id, lines: [{ ledger_id: led('5530').id, amount: 40000 }] }));

// ================= months
let d = ok(api('pe.get', {}, acct), 'get');
check('eight months of the year so far, none locked', d.months.length === 8 && d.months[0].period === '2026-11' && d.months.every(m => !m.locks.length));
check('the accountant may not lock', !api('pe.lock', { period: '2026-07', area: 'all' }, acct).ok);
const dv = V({ kind: 'journal', voucher_date: '2026-07-10', lines: [{ ledger_id: led('5530').id, debit: 10 }, { ledger_id: led('4900').id, credit: 10 }] });
let m = ok(api('pe.month', { period: '2026-07' }, acct), 'month').checks;
check('July: one voucher not posted', m.find(c => c.key === 'c_vouchers').count === 1 && !m.find(c => c.key === 'c_vouchers').done);
check('June: the bank is not reconciled', !ok(api('pe.month', { period: '2026-06' }, acct), 'm6').checks.find(c => c.key === 'c_bank').done);
d = ok(api('pe.lock', { period: '2026-07', area: 'all' }, acc), 'lock');
check('locked by the Accounts Manager', d.months.find(x => x.period === '2026-07').locks[0].area === 'all');
r = api('vouchers.post', { id: dv.id, version: dv.version }, owner); check('nothing is posted into July', !r.ok && /locked/.test(err(r)), err(r));
check('not locked twice', !api('pe.lock', { period: '2026-07', area: 'sales' }, acc).ok);
check('a month not begun cannot be locked', !api('pe.lock', { period: '2027-02', area: 'all' }, acc).ok);
ok(api('pe.lock', { period: '2026-08', area: 'sales' }, acc), 'lock sales');
const open = (mod, ymd) => { Store.scope(co); try { Ledger.checkOpen(sys(), dtDay_(ymd), mod); return true; } catch (e) { return false; } finally { Store.scope(null); } };
check('August locked for sales only: bills stop, purchases go on', !open('C3', '2026-08-10') && open('C4', '2026-08-10') && open('C1', '2026-08-10') && open('C3', '2026-09-10'));
const lk = d.months.find(x => x.period === '2026-07').locks[0];
check('opening again needs a reason', !api('pe.unlock', { id: lk.id }, acc).ok);
ok(api('pe.unlock', { id: lk.id, reason: 'late entry' }, acc), 'unlock');
check('open again', open('C1', '2026-07-10') && ok(api('vouchers.post', { id: dv.id, version: ok(api('vouchers.get', { id: dv.id }, acc), 'g').version }, owner), 'p').status === 'posted');
ok(api('vouchers.reverse', { id: dv.id, reason: 'test' }, acct), 'rev'); // draft, cancelled later

// ================= accruals reverse themselves
const acr = led('2490');
r = api('vouchers.save', { kind: 'journal', narration: 'Audit fee due', voucher_date: '2026-09-30', reverse_on: '2026-09-30', lines: [{ ledger_id: led('5530').id, debit: 3000 }, { ledger_id: L('ledger.accrued'), credit: 3000 }] }, acct);
check('the reversal is after the voucher', !r.ok && /after/.test(err(r)), err(r));
const av = V({ kind: 'journal', narration: 'Audit fee due', voucher_date: '2026-09-30', reverse_on: '2026-10-01', lines: [{ ledger_id: led('5530').id, debit: 3000 }, { ledger_id: L('ledger.accrued'), credit: 3000 }] }); post(av);
check('accrued 3,000', bal(L('ledger.accrued')) === -3000);
r = api('vouchers.reverse', { id: av.id, reason: 'x' }, acct); check('not reversed by hand too', !r.ok && /reverses itself/.test(err(r)), err(r));
let n = night();
check('reversed by itself on 1 October, once', n.reversed === 1 && bal(L('ledger.accrued')) === 0 && night().reversed === 0);
const gv = ok(api('vouchers.get', { id: av.id }, acct), 'gv'); check('the voucher names its reversal', !!gv.reversedNo && !gv.canReverse);

// ================= recurring and prepaid
const rent = V({ kind: 'journal', narration: 'Cleaning', voucher_date: '2026-08-31', lines: [{ ledger_id: led('5530').id, debit: 700 }, { ledger_id: L('ledger.accrued'), credit: 700 }] });
check('a draft is not repeated from the screen', !ok(api('vouchers.get', { id: rent.id }, acct), 'r').canRepeat);
let rl = ok(api('pe.recurSave', { voucherId: rent.id, name: 'Cleaning', day: 5, from: '2026-09-05' }, acct), 'recur');
check('set up; next on 5 September', rl.rows[0].next === '2026-09-05' && rl.rows[0].amount === 700, rl.rows);
r = api('pe.recurSave', { name: 'Insurance', day: 31, from: '2026-09-01', total: 10000, months: 3, expense: led('4900').id, prepaid: L('ledger.prepaid') }, acct); check('it is spread into an expense', !r.ok && /expense/i.test(err(r)), err(r));
rl = ok(api('pe.recurSave', { name: 'Insurance', day: 31, from: '2026-09-01', total: 10000, months: 3, expense: led('5530').id, prepaid: L('ledger.prepaid') }, acct), 'spread');
n = night(); check('made: cleaning on 5 Sep, 5 Oct, 5 Nov; insurance on 30 Sep and 31 Oct', n.recurring === 5, n);
const made = name => { const id = Store.find('fin.recurring_voucher', x => x.name === name)[0].id; return Store.find('fin.voucher', v => v.recurring_voucher_id === id).map(v => [dtYmd_(v.voucher_date), Number(v.total_value), v.status]).sort(); };
check('drafts with the right dates and shares', JSON.stringify(made('Insurance')) === JSON.stringify([['2026-09-30', 3333.33, 'draft'], ['2026-10-31', 3333.33, 'draft']]) && made('Cleaning').map(x => x[0]).join() === '2026-09-05,2026-10-05,2026-11-05', made('Insurance'));
check('not again the next night', night().recurring === 0);
const bij = Store.find('mdm.user', u => u.login === 'biju@demo.in' || u.email === 'biju@demo.in' || u.display_name === 'Biju Accountant')[0];
check('raised in the name of who set it up, so not posted by them', Store.find('fin.voucher', v => v.recurring_voucher_id).every(v => v.created_by === bij.id));
const cl = ok(api('pe.recurList', {}, acct), 'l').rows.find(x => x.name === 'Cleaning');
ok(api('pe.recurStatus', { id: cl.id, version: cl.version, status: 'stopped' }, acct), 'stop');

// ================= closing stock
const g5 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 5).id, it = ok(api('items.save', { name: 'Old cloth', hsn_sac: '5208', rate: 70, base_uom: 'NOS', tax_code_id: g5 }, dt), 'i').item; ok(api('items.opening', { id: it.id, qty: 100, unit_cost: 100 }, store), 'op');
let st = ok(api('pe.stock', {}, acct), 'stock'), row = st.rows.find(x => x.itemId === it.id);
check('stock 10,000 at cost; its price is below cost', row.cost === 10000 && row.each === 100 && row.why.includes('why_price'), row);
st = ok(api('pe.stockSave', { asOn: st.asOn, lines: [{ itemId: it.id, nrv: 60 }] }, acct), 'save nrv');
check('a draft: 4,000 down', st.draft.total === 4000 && st.draft.change === 4000);
check('the accountant may not post it', !api('pe.stockPost', { id: st.draft.id }, acct).ok);
ok(api('pe.stockPost', { id: st.draft.id, version: st.draft.version }, acc), 'post nrv');
check('Dr written down 4,000, Cr provision; the stock ledger untouched', bal(L('ledger.stock_writedown')) === 4000 && bal(L('ledger.stock_provision')) === -4000 && Number(Store.find('purchase.stock_balance', b => b.item_id === it.id)[0].value) === 10000);
st = ok(api('pe.stockSave', { asOn: st.asOn, lines: [{ itemId: it.id, nrv: 80 }] }, acct), 'nrv2'); check('would fetch 80: 2,000 stands, −2,000 to post', st.draft.total === 2000 && st.draft.change === -2000);
ok(api('pe.stockPost', { id: st.draft.id, version: st.draft.version }, acc), 'post2'); check('2,000 stands', bal(L('ledger.stock_provision')) === -2000 && ok(api('pe.stock', {}, acct), 's').standing === 2000);
check('in November the year cannot be locked', /not over/.test(err(api('pe.yearLock', { id: ok(api('pe.years', {}, acc), 'y').years[0].id }, acc))));

// ================= 1 April 2027: the new year
const seqs = () => Store.all('wf.audit_log', true).map(a => Number(a.seq)), before = Math.max(...seqs()), files0 = Object.keys(Config.files()).length;
at('2027-03-10'); night(); check('the next year is there a month before', Store.find('mdm.fiscal_year', y => y.name === '2027-28').length === 1);
at('2027-04-01'); again();
check('before the new files are made, work goes on in the last ones', ok(api('pe.get', {}, acc), 'apr').year === '2027-28' && Object.keys(Config.files()).length === files0);
check('signing in was logged on the same chain', Math.max(...seqs()) > before);
check('three new files: accounts, stock movements, log and notices', dtYearFiles_() === 3 && dtYearFiles_() === 0);
Store._memo = {};
const av2 = V({ kind: 'payment', voucher_date: '2027-04-01', bank_account_id: bank.id, lines: [{ ledger_id: led('5530').id, amount: 500 }] }); post(av2);
const tab = (k, t) => Config.open(Config.files()[k]).getSheetByName(t);
check('the April entry is in the new file, and the numbers begin again', tab('fin|2027-28', 'journal_entry').getLastRow() === 2 && tab('wf|2027-28', 'audit_log').getLastRow() > 1 && Store.find('fin.journal_entry', e => e.source_id === av2.id)[0].voucher_no.includes('2027-28'));
check('last year is still read', bal(led('4900').id) === -100010 && Store.find('purchase.stock_ledger', x => x.item_id === it.id).length === 1, bal(led('4900').id));
const ch = dtAuditChain_(true), all = seqs().sort((a, b) => a - b);
check('one unbroken edit log across both files', ch.valid && all.every((x, i) => i === 0 || x === all[i - 1] + 1), ch);
let fs = ok(api('fs.get', { from: '2027-04-01', to: '2027-04-01' }, acc), 'fs27');
check('April starts afresh: expenses 500, no income', fs.pl.cur.income === 0 && fs.pl.cur.expenses === 500 && fs.bs.diff === 0 && fs.tb.diff === 0, [fs.pl.cur, fs.bs.diff, fs.tb.diff]);
check('last year beside it comes from these books: profit 58,000', fs.prior.own && fs.pl.prev.profit === 58000 && fs.bs.diffPrev === 0, [fs.pl.prev, fs.bs.diffPrev]);
check('the profit not yet closed is in the trial balance', fs.tb.rows.some(x => x.name === 'earlier' && x.closing === -58000));
let cf = fs.cf; check('cash flow explained', cf.unexplained === 0 && cf.net === -500, cf);
let bk = ok(api('books.ledger', { ledgerId: led('5530').id, from: '2027-04-01', to: '2027-04-01' }, acc), 'bk'); check('an expense ledger opens the year at nil', bk.opening === 0 && bk.closing === 500, bk.opening);
bk = ok(api('books.ledger', { ledgerId: bank.ledger_id, from: '2027-04-01', to: '2027-04-01' }, acc), 'bk2'); check('the bank carries on: 60,000', bk.opening === 60000 && bk.closing === 59500, bk.opening);
check('chart of accounts: this year only for expenses', ok(api('coa.get', {}, acc), 'coa').ledgers.find(x => x.id === led('5530').id).balance === 500, ok(api('coa.get', {}, acc), 'coa').ledgers.find(x => x.id === led('5530').id));
Store.scope(co); const ic = dtIntegrityCheck_(sys(), true); Store.scope(null); check('nightly check finds nothing', ic.issues === 0, ic);
n = night(); check('insurance: the last share 3,333.34 on 30 November, then finished', made('Insurance').length === 3 && made('Insurance')[2][0] === '2026-11-30' && made('Insurance')[2][1] === 3333.34 && ok(api('pe.recurList', {}, acct), 'l').rows.find(x => x.name === 'Insurance').status === 'finished', made('Insurance'));

// ================= closing
let ys = ok(api('pe.years', {}, acc), 'ys'), y26 = ys.years.find(y => y.name === '2026-27');
check('the new year shows only its own loss of 500', ys.years.find(y => y.name === '2027-28').profit === -500, ys.years[0].profit);
check('the year shows its profit and what is to do', y26.profit === 58000 && y26.checks.find(c => c.key === 'c_vouchers').must && !y26.checks.find(c => c.key === 'c_vouchers').done && y26.checks.find(c => c.key === 'c_over').done, y26);
r = api('pe.yearLock', { id: y26.id, version: y26.version }, acc); check('not with vouchers waiting', !r.ok && /vouchers not posted/.test(err(r)), err(r));
Store.find('fin.voucher', v => v.status === 'draft').forEach(v => ok(api('vouchers.cancel', { id: v.id, version: v.version, reason: 'not needed' }, acc), 'cancel'));
check('the accountant may not lock the year', !api('pe.yearLock', { id: y26.id, version: y26.version }, acct).ok);
ys = ok(api('pe.yearLock', { id: y26.id, version: y26.version }, acc), 'ylock'); y26 = ys.years.find(y => y.name === '2026-27');
const late = V({ kind: 'journal', voucher_date: '2027-03-31', lines: [{ ledger_id: led('5530').id, debit: 10 }, { ledger_id: led('4900').id, credit: 10 }] });
r = api('vouchers.post', { id: late.id, version: late.version }, owner); check('nothing more is posted into a locked year', !r.ok && /locked/.test(err(r)), err(r));
check('nor closed with that draft waiting', /vouchers not posted/.test(err(api('pe.yearClose', { id: y26.id, version: y26.version }, owner))));
ok(api('vouchers.cancel', { id: late.id, version: late.version, reason: 'x' }, acc), 'c');
check('the Accounts Manager may not close it', !api('pe.yearClose', { id: y26.id, version: y26.version }, acc).ok);
ys = ok(api('pe.yearClose', { id: y26.id, version: y26.version }, owner), 'close'); y26 = ys.years.find(y => y.name === '2026-27');
check('closed by the owner: 58,000 to retained earnings', y26.status === 'closed' && y26.profit === 58000 && bal(L('ledger.reserves')) === -58000 && bal(led('4900').id) === 0 && bal(led('5530').id) === 500, [bal(L('ledger.reserves')), bal(led('5530').id)]);
fs = ok(api('fs.get', { from: '2026-04-01', to: '2027-03-31' }, acc), 'fs26');
check('its own statements still show the profit', fs.pl.cur.profit === 58000 && fs.bs.diff === 0 && fs.tb.diff === 0 && fs.cf.unexplained === 0, [fs.pl.cur, fs.bs.diff, fs.tb.diff]);
fs = ok(api('fs.get', { from: '2027-04-01', to: '2027-04-01' }, acc), 'fs27b');
check('next year: retained earnings 58,000, nothing left over', fs.bs.diff === 0 && fs.tb.diff === 0 && !fs.tb.rows.some(x => x.name === 'earlier') && fs.pl.cur.profit === -500 && fs.pl.prev.profit === 58000 && fs.bs.diffPrev === 0 && fs.cf.unexplained === 0, [fs.bs.diff, fs.pl.prev, fs.bs.diffPrev]);
r = api('vouchers.post', { id: V({ kind: 'journal', voucher_date: '2027-03-30', lines: [{ ledger_id: led('5530').id, debit: 10 }, { ledger_id: led('4900').id, credit: 10 }] }).id }, owner); check('a closed year takes nothing', !r.ok && /closed/.test(err(r)), err(r));
check('opening it again needs a reason, and management', !api('pe.yearReopen', { id: y26.id, version: y26.version }, owner).ok && !api('pe.yearReopen', { id: y26.id, version: y26.version, reason: 'x' }, acc).ok);
ys = ok(api('pe.yearReopen', { id: y26.id, version: y26.version, reason: 'Audit adjustment' }, owner), 'reopen'); y26 = ys.years.find(y => y.name === '2026-27');
check('open again: the entry reversed, the old file written', y26.status === 'open' && bal(L('ledger.reserves')) === 0 && bal(led('4900').id) === -100010 && Store.find('fin.journal_entry', e => e.voucher_type === 'closing' && dtBool_(e.is_reversed)).length === 1);
Store.find('fin.voucher', v => v.status === 'draft').forEach(v => ok(api('vouchers.cancel', { id: v.id, version: v.version, reason: 'no' }, acc), 'cancel'));
const adj = V({ kind: 'journal', voucher_date: '2027-03-31', narration: 'Audit adjustment', lines: [{ ledger_id: led('5530').id, debit: 1000 }, { ledger_id: L('ledger.accrued'), credit: 1000 }] }); post(adj);
y26 = ok(api('pe.years', {}, acc), 'y').years.find(y => y.name === '2026-27'); ys = ok(api('pe.yearLock', { id: y26.id, version: y26.version }, acc), 'l2'); y26 = ys.years.find(y => y.name === '2026-27');
ys = ok(api('pe.yearClose', { id: y26.id, version: y26.version }, owner), 'c2'); check('closed again with the adjustment: 57,000', ys.years.find(y => y.name === '2026-27').profit === 57000 && bal(L('ledger.reserves')) === -57000);
Store.scope(co); const ic2 = dtIntegrityCheck_(sys(), true); Store.scope(null); check('books, stock and the edit log still agree', ic2.issues === 0, ic2);
const log = setupAll(); check('setupAll in the new year changes nothing', !log.some(x => /Tab |Columns|Created/.test(x)), log.slice(0, 5));
done();
