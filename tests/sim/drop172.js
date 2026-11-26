// Drop 17.2: a party has a trade name (name, in lists) and a legal name (as registered, on documents). Runs the order-to-cash flow of Drop 4 first.
global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };
require('./drop4.js');
const { check, addUser, editParty, party, done } = require('./lib.js');
console.log('--- Drop 17.2: trade name and legal name');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const u0 = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
Store.apply('mdm.user', [], [{ id: u0.id, row: Object.assign({}, u0, { pin_hash: dtHashSecret_('111222', u0.pin_salt || 's'), pin_salt: u0.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
Store._memo = {}; const dt = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }), 'dt').token;
const sales = addUser(dt, 'Nisha Sales', 'nisha172@demo.in', ['SALES_EXEC']), acc = addUser(dt, 'Bindu Accounts', 'bindu172@demo.in', ['ACC_MGR']), mgr = addUser(dt, 'Ravi Sales', 'ravi172@demo.in', ['SALES_MGR']);
const html = d => Buffer.from(d.dataUrl.split(',')[1], 'base64').toString('utf8');
const inv = Store.all('sales.invoice').find(i => i.invoice_no === 'INV/2026-27/0001'), id = inv.customer_party_id;

// ---- a party from before: no legal name kept (blanked here: drop4 saved it already through the new save)
Store.apply('mdm.party', [], [{ id, row: Object.assign({}, Store.get('mdm.party', id), { legal_name: '' }) }]); Store._memo = {};
check('a party saved before has no legal name of its own', !Store.get('mdm.party', id).legal_name);
let g = ok(api('parties.get', { id, noLookups: true }, sales), 'g').party;
check('…the form gets the trade name as its legal name', g.legal_name === 'Sharma Traders' && g.name === 'Sharma Traders');
check('…the bill prints the trade name, with no Trading as line', !/Trading as/.test(html(ok(api('pdf.get', { kind: 'tax_invoice', id: inv.id }, sales), 'p0'))));

// ---- the legal name entered
Store.apply('mdm.party', [], [{ id, row: Object.assign({}, Store.get('mdm.party', id), { verification: 'verified' }) }]); Store._memo = {};
ok(editParty(mgr, id, b => { b.legal_name = '  Sharma Traders Private Limited '; }), 'edit');
let pt = Store.get('mdm.party', id);
check('both names kept, trimmed', pt.name === 'Sharma Traders' && pt.legal_name === 'Sharma Traders Private Limited', pt);
check('a new legal name sends the party back for verification', pt.verification === 'unverified');
ok(editParty(mgr, id, b => { b.points = b.points; }), 'again');
check('a sales executive cannot change the legal name (identity stays with the managers)', (ok(editParty(sales, id, b => { b.legal_name = 'Other Ltd'; }), 'se'), Store.get('mdm.party', id).legal_name === 'Sharma Traders Private Limited'));
check('saved again unchanged: the legal name stays', Store.get('mdm.party', id).legal_name === 'Sharma Traders Private Limited');

// ---- lists show the trade name, search finds either
let l = ok(api('parties.list', { q: 'private limited' }, sales), 'l');
check('search by the legal name finds the party', l.length === 1 && l[0].id === id);
check('…listed by its trade name with the legal name beside it', l[0].name === 'Sharma Traders' && l[0].legal === 'Sharma Traders Private Limited');
check('search by the trade name still works', ok(api('parties.list', { q: 'sharma' }, sales), 'l2').some(x => x.id === id));

// ---- documents print the legal name, trading as the trade name
let h = html(ok(api('pdf.get', { kind: 'tax_invoice', id: inv.id }, sales), 'p1'));
check('the tax invoice PDF prints the legal name and Trading as', /<b>Sharma Traders Private Limited<\/b><br>Trading as Sharma Traders/.test(h));
const b = ok(api('invoices.get', { id: inv.id }, sales), 'ig');
check('the bill on screen: legal name, trading as', b.buyer.name === 'Sharma Traders Private Limited' && b.buyer.trade === 'Sharma Traders');
const stm = html(ok(api('pdf.get', { kind: 'statement', id, to: '2027-03-31' }, acc), 'st'));
check('the statement of account prints the legal name too', /Sharma Traders Private Limited/.test(stm));

// ---- a new party: legal name left blank takes the trade name
const np = ok(api('parties.save', party({ name: 'Kumar Stores', phone: '9847055501' }), sales), 'np').party;
check('a new party with no legal name gets the trade name as its legal name', Store.get('mdm.party', np.id).legal_name === 'Kumar Stores');
const np2 = ok(api('parties.save', Object.assign(party({ name: 'Anu Bakes', phone: '9847055502' }), { legal_name: 'Anu Food Products LLP' }), sales), 'np2').party;
check('a new party with both names keeps both', Store.get('mdm.party', np2.id).name === 'Anu Bakes' && Store.get('mdm.party', np2.id).legal_name === 'Anu Food Products LLP');
done();
