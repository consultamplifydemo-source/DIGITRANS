// Drop 12.3: reset to blank. A little business, then both levels; work goes on afterwards and the books agree.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const { check, signInAs, addUser, party, editParty, done, G } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519'), later = m => { shift += m * 60000; };
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']), sup = addUser(dt, 'Sara Admin', 'sara@demo.in', ['CLIENT_SUPER']), acc = addUser(dt, 'Meera Accounts', 'meera@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']), exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']), store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STOREKEEPER']);
const g18 = () => Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id, co = Store.all('mdm.company')[0].id;
const trade = () => {
  let it = Store.all('mdm.item')[0]; if (!it) { it = ok(api('items.save', { name: 'Valve', hsn_sac: '848180', tax_code_id: g18(), base_uom: 'NOS', rate: 100 }, dt), 'i').item; const T = acct2 || acct; ok(api('items.verifyTax', { id: it.id, version: it.version }, T), 'v'); }
  ok(api('items.opening', { id: it.id, qty: 100, unit_cost: 60 }, dt), 'op');
  let c = Store.all('mdm.customer')[0]; if (!c) { const pt = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), exec2 || exec), 'c').party; ok(editParty(acc2 || acc, pt.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'l'); c = Store.all('mdm.customer')[0]; }
  const so = ok(api('orders.save', { customerId: c.id, lines: [{ item_id: it.id, qty: 10, price: 100 }], confirm: true }, exec2 || exec), 'so').order; ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty: 10 }] }, store2 || store), 'd'); return ok(api('invoices.create', { orderId: so.id }, exec2 || exec), 'inv');
};
let acct2, exec2, acc2, store2; trade();
const led = Store.all('mdm.ledger').length, set = Store.all('cfg.settings').length;
check('off: no tile, nothing can begin', !ok(api('me', {}, dt), 'm').tiles.some(x => x.a === 'reset_system') && ok(api('reset.info', {}, dt), 'i').on === false && !api('reset.prepare', { level: 'records' }, dt).ok && !api('reset.run', { level: 'records', words: 'RESET', secret: '730519' }, dt).ok);
const old = m => { const k = JSON.parse(G.props.RESET_TICKET); k.done -= m * 60000; G.props.RESET_TICKET = JSON.stringify(k); }; G.props.ALLOW_RESET = 'yes';
check('on, only DigiTrans', ok(api('me', {}, dt), 'm').tiles.some(x => x.a === 'reset_system') && !api('reset.info', {}, sup).ok && !api('reset.prepare', { level: 'records' }, owner).ok);
const prep = level => { let d = ok(api('reset.prepare', { level }, dt), 'p'); while (d.ticket.left.length) d = ok(api('reset.backup', { key: d.ticket.left[0].key }, dt), 'b'); return d; };
let d = ok(api('reset.prepare', { level: 'records' }, dt), 'p'); check('not before the backup is finished', /backup is not finished/.test(JSON.stringify(api('reset.run', { level: 'records', words: d.words, secret: '730519' }, dt)))); ok(api('reset.drop', {}, dt), 'drop');
d = prep('records'); const run = o => api('reset.run', Object.assign({ level: 'records', words: d.words, secret: '730519' }, o), dt);
check('not within ten minutes of it', /Wait until/.test(JSON.stringify(run()))); old(11);
check('the words and the PIN are needed, for the level that was begun', !run({ words: 'reset' }).ok && !run({ secret: '111111' }).ok && !run({ level: 'masters' }).ok && Store.all('sales.invoice').length === 1);
old(120); check('too late after two hours', /too old/.test(JSON.stringify(run()))); ok(api('reset.drop', {}, dt), 'x'); d = prep('records'); old(11);
const bk = Object.values(G.files).filter(f => f.name === 'demo_sales' && f.ss && f.ss.sheets.some(s => s.name === 'invoice' && s.getLastRow() === 2)).length;
check('the backup holds the records', bk >= 2, bk); ok(run(), 'run');
check('records gone; set-up, parties, items and people stay', !Store.all('sales.invoice').length && !Store.all('fin.journal_entry').length && !Store.all('purchase.stock_balance').length && !Store.all('fin.open_item').length && Store.all('mdm.party').length === 1 && Store.all('mdm.item').length === 1 && Store.all('mdm.user').length === 7 && Store.all('mdm.ledger').length === led && Store.all('cfg.settings').length === set);
check('switched off again', G.props.ALLOW_RESET !== 'yes' && !api('reset.prepare', { level: 'masters' }, dt).ok && Store.all('wf.audit_log').length === 1);
let inv = trade(); check('work goes on, numbers from 1', /0*1$/.test(Store.all('sales.invoice')[0].invoice_no), Store.all('sales.invoice')[0].invoice_no);
Store.scope(co); let ic = dtIntegrityCheck_(Jobs.sysUser(co), true); Store.scope(null); check('the books agree', ic.issues === 0, ic);
// the whole of it
G.props.ALLOW_RESET = 'yes'; d = prep('masters'); old(11); ok(api('reset.run', { level: 'masters', words: d.words, secret: '730519' }, dt), 'run2');
check('only the set-up and the Super admins stay', !Store.all('mdm.party').length && !Store.all('mdm.item').length && Store.all('mdm.user').map(u => u.display_name).sort().join() === [Store.find('mdm.user', u => dtBool_(u.is_protected))[0].display_name, 'Sara Admin'].sort().join() && Store.all('mdm.user_role').length === 2 && Store.all('mdm.ledger').length === led && Store.all('mdm.location').length >= 1 && Store.all('mdm.department').every(x => !x.head_user_id));
check('a person who went cannot get in', !api('me', {}, owner).ok && api('me', {}, sup).ok);
acct2 = addUser(dt, 'New Accountant', 'na@demo.in', ['ACCOUNTANT']); acc2 = addUser(dt, 'New Manager', 'nm@demo.in', ['ACC_MGR']); exec2 = addUser(dt, 'New Sales', 'ns@demo.in', ['SALES_EXEC']); store2 = addUser(dt, 'New Store', 'nst@demo.in', ['STOREKEEPER']); trade();
Store.scope(co); ic = dtIntegrityCheck_(Jobs.sysUser(co), true); Store.scope(null); check('and work begins afresh', Store.all('sales.invoice').length === 1 && ic.issues === 0, ic);
const n0 = setupAll().length; check('setup afterwards changes nothing', n0 === 0, n0);
done();
