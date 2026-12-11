// Drop 10.9: audit. Clock on 24 Nov 2026 (a Tuesday), then moved past the auditor's end date. Worked by hand:
// income 600,000 in the bank on 10 Jun; rent 12,000 in cash on 14 Jun (a Sunday, round? no; above 10,000; no papers) with no cash in hand → cash −12,000;
// 20,000 paid from the bank on 20 Nov (round); two bills of 3,000 on 23 Nov with the same ledger (twice). Profit 600,000 − 12,000 − 20,000 − 6,000 = 562,000.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = ymd => { shift = new Real(ymd + 'T10:00:00+05:30').getTime() - Real.now(); };
at('2026-11-24');
global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };
const { fullLedgers, check, signInAs, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519'), P = {};
const user = (name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); P[login] = pin; return signInAs(login, u.tempPin, pin); };
const acc = user('Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR'], '471920'), acct = user('Biju Accountant', 'biju@demo.in', ['ACCOUNTANT'], '582930'), owner = user('Thomas Owner', 'thomas@demo.in', ['OWNER'], '693041'), exec = user('Asha Sales', 'asha@demo.in', ['SALES_EXEC'], '704152'), sup = user('Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER'], '926374'), sysadm = user('Sys', 'sys@demo.in', ['SYS_ADMIN'], '815263');
fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], co = Store.all('mdm.company')[0].id, r2 = n => Math.round(n * 100) / 100;
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0], cash = Store.find('mdm.bank_account', b => b.account_kind === 'cash')[0], tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
let r;
check('dictionary dd-1.47, seed step 47, the role', DT.DD_VERSION === 'finance-1.0' && ['fin.audit_engagement', 'fin.audit_query', 'fin.audit_reply', 'fin.balance_confirmation', 'fin.audit_note'].every(t => !!Config.table(t)) && Config.setting(co, 'audit.cash_paid', '') === '10000' && Store.find('mdm.role', x => x.code === 'STAT_AUDITOR').length === 1);
const V = (o, tok) => { const x = ok(api('vouchers.save', Object.assign({ narration: 'x' }, o), tok || acct), 'save'); return ok(api('vouchers.post', { id: x.id, version: x.version }, owner), 'post'); };
V({ kind: 'receipt', narration: 'Commission', voucher_date: '2026-06-10', bank_account_id: bank.id, lines: [{ ledger_id: led('4900').id, amount: 600000 }] });
V({ kind: 'payment', narration: 'Rent in cash', voucher_date: '2026-06-14', bank_account_id: cash.id, lines: [{ ledger_id: led('5530').id, amount: 12000 }] });
V({ kind: 'payment', narration: 'Painting', voucher_date: '2026-11-20', bank_account_id: bank.id, lines: [{ ledger_id: led('5530').id, amount: 20000 }] });
const same = () => V({ kind: 'payment', narration: 'Courier', voucher_date: '2026-11-23', bank_account_id: bank.id, lines: [{ ledger_id: led('5520').id, amount: 3000 }] }); same(); same();

// ================= the auditor's access
check('sales has no audit tile; Accounts and the owner have', !tiles(exec).includes('audit_room') && tiles(acct).includes('audit_room') && tiles(owner).includes('audit_room'));
const inv = { name: 'CA Lakshmi', login: 'lakshmi@caoffice.in', firm: 'Lakshmi and Co', year: '2026-27', until: '2026-12-31' };
check('the Accounts Manager may not give it', !api('au.invite', inv, acc).ok);
r = api('au.invite', Object.assign({}, inv, { until: '2028-12-31' }), owner); check('an end date within 400 days', !r.ok && /400 days/.test(err(r)), err(r));
r = api('users.save', { name: 'X', login: 'x@y.in', roles: ['STAT_AUDITOR'] }, sup); check('nobody gives the role by hand', !r.ok && /end date/.test(err(r)), err(r));
let g = ok(api('au.invite', inv, owner), 'invite');
check('given by the owner, with a PIN shown once', g.access.length === 1 && g.access[0].until === '2026-12-31' && /^\d{6}$/.test(g.tempPin));
r = api('au.invite', inv, owner); check('not twice for one sign-in', !r.ok && /already/.test(err(r)), err(r));
const aud = signInAs('lakshmi@caoffice.in', g.tempPin, '385961');
const at0 = tiles(aud); check('the auditor sees Audit, books and statements; not payroll, users or settings', ['audit_room', 'books', 'finals', 'statements'].every(x => at0.includes(x)) && !['payroll', 'users', 'settings', 'employees', 'job_roles'].some(x => at0.includes(x)), at0);
check('reads the trial balance and an entry', api('fs.get', {}, aud).ok && api('vouchers.list', { kind: 'vouchers' }, aud).ok);
const tries = [['vouchers.save', { kind: 'journal' }], ['vouchers.post', { id: 'x' }], ['parties.save', {}], ['items.save', {}], ['pe.lock', { period: '2026-06', area: 'all' }], ['fa.save', {}], ['coa.ledgerSave', {}], ['users.save', {}], ['invoices.direct', {}],   /* Finance app: a bill without an order for orders.save */ ['au.invite', inv], ['au.confMake', {}], ['tdsr.challan', {}], ['opening.save', {}], ['company.save', {}]];
const denied = tries.filter(x => { const z = api(x[0], x[1], aud); return z.ok || !JSON.stringify(z).includes('no_access'); });
check('and changes nothing: ' + tries.length + ' tries refused for want of the right', denied.length === 0, denied.map(x => [x[0], err(api(x[0], x[1], aud))]));
const u0 = Store.find('mdm.user', u => u.login === 'lakshmi@caoffice.in')[0];
r = api('users.save', { id: u0.id, version: u0.version, name: u0.display_name, login: u0.login, roles: ['STAT_AUDITOR', 'ACCOUNTANT'] }, sup); check('an auditor holds no other role', !r.ok && /no other role/.test(err(r)), err(r));

// ================= scrutiny
let s = ok(api('au.scrutiny', { year: '2026-27' }, aud), 'scr'), R = k => s.rules.find(x => x.rule === k);
check('cash paid 12,000 above 10,000; none received', R('s_cash_paid').count === 1 && R('s_cash_paid').amount === 12000 && R('s_cash_got').count === 0, R('s_cash_paid'));
check('cash below nil by 12,000', R('s_negcash').count === 1 && R('s_negcash').amount === 12000);
check('dated a Sunday', R('s_holiday').count === 1 && R('s_holiday').rows[0].text.includes('Rent in cash'));
check('entered late: the two of June', R('s_backdated').count === 2 && Number(R('s_backdated').rows[1].note) === 163, R('s_backdated').rows.map(x => x.note));
check('round: 600,000 and 20,000', R('s_round').count === 2 && R('s_round').amount === 620000, R('s_round').rows);
check('without papers: those from 5,000', R('s_noproof').count === 3);
check('the same twice in a day', R('s_twice').count === 1 && R('s_twice').amount === 3000 && R('s_twice').rows[0].no !== R('s_twice').rows[0].note, R('s_twice'));
check('none raised and posted by one person; none by hand in kept ledgers', R('s_samehand').count === 0 && R('s_control').count === 0);
check('sales cannot', !api('au.scrutiny', {}, exec).ok);

// ================= queries
const ent = R('s_cash_paid').rows[0];
r = api('au.query', { year: '2026-27', subject: 'Rent' }, aud); check('a query needs its question', !r.ok && /question/.test(err(r)));
g = ok(api('au.query', { year: '2026-27', subject: 'Rent in cash', question: 'Why in cash above the limit?', amount: 12000, entryId: ent.entryId }, aud), 'query');
const q = g.queries[0]; check('raised on its entry, number 1', q.no === 1 && q.status === 'open' && q.entryId === ent.entryId && !!q.entry);
check('Accounts is told', JSON.stringify(api('notices.list', {}, acct)).includes('Audit query 1'));
check('a cashier’s or sales person’s answer is refused', !api('au.reply', { id: q.id, body: 'x' }, exec).ok);
r = api('au.reply', { id: q.id, body: 'See', files: [{ name: 'a.exe', dataUrl: 'data:application/x-msdownload;base64,AAAA' }] }, acct); check('papers are PDF or photo', !r.ok);
let o = ok(api('au.reply', { id: q.id, body: 'Bank was closed', files: [{ name: 'receipt.pdf', dataUrl: 'data:application/pdf;base64,' + Buffer.from('%PDF-1').toString('base64') }] }, acct), 'reply');
check('answered with papers', o.status === 'answered' && o.replies.length === 1 && o.replies[0].files.length === 1 && !o.canClose);
check('the auditor opens the paper', ok(api('au.file', { replyId: o.replies[0].id, fileId: o.replies[0].files[0].fileId }, aud), 'f').dataUrl.startsWith('data:application/pdf'));
check('Accounts may not close it', !api('au.close', { id: q.id }, acct).ok);
o = ok(api('au.reply', { id: q.id, body: 'Please show the landlord receipt' }, aud), 'again'); check('asked again: open', o.status === 'open');
o = ok(api('au.reply', { id: q.id, body: 'Attached earlier' }, acc), 'r2'); o = ok(api('au.close', { id: q.id, version: ok(api('au.one', { id: q.id }, aud), 'x').version, note: 'Reported under cash payments' }, aud), 'close');
check('closed by the auditor; no more answers', o.status === 'closed' && !api('au.reply', { id: q.id, body: 'x' }, acct).ok);

// ================= audit trail
let tr = ok(api('au.trail', { from: '2026-11-24', to: '2026-11-24' }, aud), 'trail');
check('the edit log of the day, with who and what', tr.count > 20 && tr.rows[0].seq > tr.rows[5].seq && tr.acts.some(a => a.action === 'post') && tr.people.length > 2);
check('the DigiTrans account shows as System', !JSON.stringify(tr.people).includes('DigiTrans') && !tr.rows.some(x => /DigiTrans/.test(x.who)));
tr = ok(api('au.trail', { from: '2026-11-24', to: '2026-11-24', act: 'post' }, aud), 't2'); check('by what was done', tr.rows.every(x => x.action === 'post') && tr.count === tr.rows.length && tr.count === 5, tr.count);
check('the whole chain is checked', ok(api('au.chain', {}, aud), 'chain').valid === true);
check('sales cannot read it', !api('au.trail', {}, exec).ok);

// ================= balance confirmations
ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345', points: [{ channel: 'mobile', country_code: 'IN', value: '9847012345', label: 'office', is_primary: true }, { channel: 'email', country_code: 'IN', value: 'accounts@sharma.in', label: 'accounts', is_primary: true }] }), exec), 'c');
ok(api('parties.save', party({ name: 'Nair Stores', phone: '9847012346' }), exec), 'c2');
ok(api('imports.run', { kind: 'opening_dues', rows: [['Sharma Traders', '10000'], ['Nair Stores', '2500']].map((x, i) => ({ party: x[0], side: 'receivable', document_no: 'OLD/' + i, document_date: '01-10-2026', due_date: '01-11-2026', amount: x[1] })) }, sup), 'dues');
let c = ok(api('au.conf', { side: 'receivable', asOn: '2026-11-24' }, acct), 'conf');
check('two customers with balances, 12,500 in all', c.rows.length === 2 && c.total === 12500);
check('the auditor sees them but sends nothing', api('au.conf', { side: 'receivable' }, aud).ok && !api('au.confSend', { ids: ['x'] }, aud).ok);
c = ok(api('au.confMake', { side: 'receivable', asOn: '2026-11-24', partyIds: c.rows.map(x => x.partyId) }, acct), 'make'); const A = { side: 'receivable', asOn: '2026-11-24' }, sh = () => c.rows.find(x => x.name === 'Sharma Traders'), na = () => c.rows.find(x => x.name === 'Nair Stores');
check('letters prepared with our balance kept', sh().status === 'to_send' && sh().ours === 10000);
c = ok(api('au.confSend', Object.assign({ ids: c.rows.map(x => x.id), how: 'email' }, A), acct), 'send');
check('e-mailed to Sharma; Nair has no address', c.sent === 1 && c.notSent.join() === 'Nair Stores' && MailApp.sent.length === 1 && MailApp.sent[0].to === 'accounts@sharma.in' && /10,000.00/.test(MailApp.sent[0].htmlBody) && /you owe us/.test(MailApp.sent[0].htmlBody) && sh().status === 'sent', [c.sent, c.notSent]);
c = ok(api('au.confSend', Object.assign({ ids: [na().id], how: 'print' }, A), acct), 'print'); check('Nair printed', na().status === 'sent' && na().how === 'print');
r = api('au.confReply', Object.assign({ id: sh().id, theirs: 9500 }, A), acct); check('a difference needs its reason', !r.ok && /differs/.test(err(r)), err(r));
c = ok(api('au.confReply', Object.assign({ id: sh().id, version: sh().version, theirs: 9500, note: 'TDS not yet booked' }, A), acct), 'rep'); c = ok(api('au.confReply', Object.assign({ id: na().id, version: na().version, theirs: 2500 }, A), acct), 'rep2');
check('Sharma differs, Nair agrees', sh().status === 'differs' && sh().theirs === 9500 && na().status === 'agreed');

// ================= audit data
let n = ok(api('au.notes', { year: '2026-27', form: 'tax' }, aud), 'notes'), tp = (d, t) => d.topics.find(x => x.topic === t), fig = (t, k) => (t.figures.find(f => f.key === k) || {}).value;
check('tax audit: net profit 562,000; cash payments 1 of 12,000', fig(tp(n, 't_turnover'), 'f_net') === 562000 && fig(tp(n, 't_cashpay'), 'f_count') === 1 && fig(tp(n, 't_cashpay'), 'f_amount') === 12000, tp(n, 't_turnover'));
const nc = ok(api('au.notes', { year: '2026-27', form: 'caro' }, aud), 'caro'); check('CARO: no cash loss, the edit log counted', fig(tp(nc, 'c_cashloss'), 'f_cash') === 562000 && fig(tp(nc, 'c_trail'), 'f_log') > 20);
n = ok(api('au.noteSave', { year: '2026-27', form: 'tax', topic: 't_cashpay', company: 'Bank strike on that day', auditor: 'x' }, acct), 'note'); check('the company writes its note, not the auditor’s', tp(n, 't_cashpay').company === 'Bank strike on that day' && tp(n, 't_cashpay').auditor === '');
n = ok(api('au.noteSave', { year: '2026-27', form: 'tax', topic: 't_cashpay', company: 'changed', auditor: 'To be reported', version: tp(n, 't_cashpay').version }, aud), 'rem'); check('the auditor only the remark', tp(n, 't_cashpay').company === 'Bank strike on that day' && tp(n, 't_cashpay').auditor === 'To be reported');
check('the owner writes no auditor’s remark', !JSON.stringify(api('au.noteSave', { year: '2026-27', form: 'tax', topic: 't_prior', auditor: 'x' }, owner)).includes('"auditor":"x"'));

// ================= Finance app: purchases on expense bills, dated by the vendor's bill date, else the voucher date (AuditRoom.gs)
// By hand: Kochi Repairs (registered, a related party: a sister concern) 10,000 + 18 % = 11,800 on an older row with no bill date,
// entered on 23 Nov 2026; Ramu Painter (no GSTIN) 2,000, billed 22 Nov 2026. GST spend: registered 10,000, unregistered 2,000;
// related parties: purchases 11,800 (both counted only by the voucher date where the bill date is blank).
{
  const kr = ok(api('parties.save', party({ name: 'Kochi Repairs', gstin: '32AAPFK1234L1ZX', phone: '9847022192', customer: false, vendor: true }), acct), 'kr').party;
  const rp = ok(api('parties.save', party({ name: 'Ramu Painter', phone: '9847022193', customer: false, vendor: true }), acct), 'rp').party;
  ok(api('groups.save', { name: 'Kochi Repairs', relation: 'sister_concern', legal_form: 'partnership', common_control: 'Thomas', party_id: kr.id }, sup), 'related');
  const g18 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id, g0 = Store.find('mdm.tax_code', t => t.kind !== 'tds' && t.kind !== 'tcs' && Number(t.gst_rate) === 0 && /GST/i.test(t.name))[0];
  const eb = (pt, no, bill, amt, tc) => { let e = ok(api('vouchers.save', { kind: 'expense_bill', voucher_date: '2026-11-23', narration: no, party_id: pt.id, vendor_bill_no: no, vendor_bill_date: bill, lines: [{ ledger_id: led('5320').id, amount: amt, tax_code_id: tc }] }, acct), no); e = Store.get('fin.voucher', e.id); ok(api('vouchers.post', { id: e.id, version: e.version }, owner), 'post ' + no); return e.id; };
  const kb = eb(kr, 'KR/9', '2026-11-23', 10000, g18); eb(rp, 'RP/1', '2026-11-22', 2000, g0 ? g0.id : '');
  { const v = Store.get('fin.voucher', kb); Store.apply('fin.voucher', [], [{ id: v.id, row: Object.assign({}, v, { vendor_bill_date: '' }) }]); Store._memo = {}; }   // an older row with no bill date
  const nt = ok(api('au.notes', { year: '2026-27', form: 'tax' }, aud), 'notes2');
  check('GST spend: registered 10,000 (by the voucher date: no bill date), unregistered 2,000', fig(tp(nt, 't_gstspend'), 'f_registered') === 10000 && fig(tp(nt, 't_gstspend'), 'f_unregistered') === 2000, tp(nt, 't_gstspend'));
  check('related parties: purchases 11,800 on the expense bill with no bill date, no sales', fig(tp(nt, 't_related'), 'f_purchases') === 11800 && fig(tp(nt, 't_related'), 'f_sales') === 0, tp(nt, 't_related'));
}

// ================= pack
const pk = ok(api('au.pack', { year: '2026-27' }, aud), 'pack'), sh2 = x => pk.sheets.find(z => z.name === x);
const tb = sh2('Trial balance').rows.slice(1); check('the pack: trial balance adds up, entries, queries, confirmations, scrutiny, edit log', r2(tb.reduce((a, x) => a + x[7], 0)) === 0 && sh2('Entries').rows.length > 10 && sh2('Queries').rows.length === 2 && sh2('Confirmations').rows.length === 3 && sh2('Scrutiny').rows.length > 5 && sh2('Edit log').rows[1][1] === 'Complete and unchanged', pk.sheets.map(x => [x.name, x.rows.length]));
check('entries: debits and credits agree', r2(sh2('Entries').rows.slice(1).reduce((a, x) => a + x[7] - x[8], 0)) === 0);
check('making it is logged', Store.find('wf.audit_log', a => /Audit pack/.test(a.reason)).length === 1);

// ================= the access ends by itself
let e0 = ok(api('au.get', {}, owner), 'g').access[0];
g = ok(api('au.until', { id: e0.id, version: e0.version, until: '2027-01-15' }, owner), 'extend'); check('extended', g.access[0].until === '2027-01-15');
at('2027-01-15'); check('works on the last day', ok(api('auth.signIn', { login: 'lakshmi@caoffice.in', secret: '385961' }), 'si').token && api('fs.get', {}, api('auth.signIn', { login: 'lakshmi@caoffice.in', secret: '385961' }).data.token).ok);
at('2027-01-16'); Store._memo = {}; const si = api('auth.signIn', { login: 'lakshmi@caoffice.in', secret: '385961' });
check('the day after, nothing can be read', !si.ok || !api('fs.get', {}, si.data.token).ok);
const ow = ok(api('auth.signIn', { login: 'thomas@demo.in', secret: P['thomas@demo.in'] }), 'ow').token; e0 = ok(api('au.get', {}, ow), 'g').access[0]; check('shown as ended', e0.status === 'ended');
g = ok(api('au.until', { id: e0.id, version: e0.version, until: '2027-02-15' }, ow), 'again'); const a2 = ok(api('auth.signIn', { login: 'lakshmi@caoffice.in', secret: '385961' }), 'si2').token; check('given again', api('fs.get', {}, a2).ok);
check('ending needs a reason', !api('au.end', { id: e0.id }, ow).ok); e0 = ok(api('au.get', {}, ow), 'g').access[0]; ok(api('au.end', { id: e0.id, version: e0.version, reason: 'Audit over' }, ow), 'end');
check('ended at once, the session too', !api('fs.get', {}, a2).ok);
done();
