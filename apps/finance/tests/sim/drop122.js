// Drop 12.2: copy this system. A little business in the demo, then each kind of copy; each copy is started as its own script would be.
const { check, signInAs, addUser, party, editParty, done, G } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']), sup = addUser(dt, 'Sara Admin', 'sara@demo.in', ['CLIENT_SUPER']), acc = addUser(dt, 'Meera Accounts', 'meera@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']), exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const g18 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id, it = ok(api('items.save', { name: 'Valve', hsn_sac: '848180', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'i').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const c = ok(api('parties.save', party({ name: 'Sharma Traders', gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), exec), 'c').party; ok(editParty(acc, c.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'l');
ok(api('invoices.direct', { customerId: Store.find('mdm.customer', x => x.party_id === c.id)[0].id, lines: [{ itemId: it.id, qty: 10, uom: 'NOS', rate: 100, discount: 0 }] }, acct), 'bill');   // Finance app: a bill without an order (no orders or stock here)
// the live script's own file, in DigiTrans > finance (the app's own code; the full system's is demo)
const demoId = Object.keys(G.folders).find(k => G.folders[k].name === 'finance'); G.files.script0 = { name: 'DigiTrans App', mime: 'script', parent: demoId }; global.__SCRIPT = 'script0';
const ours = () => JSON.stringify([Config.configSS().getId()].concat(Object.values(Config.files())).map(id => G.files[id].ss.sheets.filter(s => !/^(audit_log|session|tx_log)$/.test(s.name)).map(s => [s.name, s.data]))), before = ours();
check('only DigiTrans', !api('copy.info', {}, owner).ok && !api('copy.start', { code: 'abc', kind: 'setup' }, sup).ok && ok(api('me', {}, dt), 'm').tiles.some(x => x.a === 'copy_system') && !ok(api('me', {}, sup), 'm').tiles.some(x => x.a === 'copy_system'));
check('a wrong code, the demo itself and an unknown kind are refused', !api('copy.start', { code: '1a', kind: 'setup' }, dt).ok && !api('copy.start', { code: 'finance', kind: 'setup' }, dt).ok && !api('copy.start', { code: 'good', kind: 'x' }, dt).ok);
const make = (code, kind) => { const s = ok(api('copy.start', { code, kind }, dt), 'start'); if (kind !== 'blank') check(kind + ': not finished before every file is there', !api('copy.finish', { code }, dt).ok); s.files.forEach(f => ok(api('copy.file', { code, key: f.key }, dt), f.key)); return Object.assign(ok(api('copy.finish', { code }, dt), 'finish'), { n: s.files.length }); };
let r = make('acme', 'setup'); check('set-up copied with its own script', !!r.script && r.n === Object.keys(Config.files()).filter(k => k.split('|')[0] !== 'cfg').length + 1, r);
check('the same code again is refused', !api('copy.start', { code: 'acme', kind: 'setup' }, dt).ok); const r2 = make('trainer', 'records'), r3 = make('fresh', 'blank');
check('this system is as it was', ours() === before);
// sealed values are in none of the copies
const inCopy = code => { const f = Object.keys(G.folders).filter(k => G.folders[k].name === code)[0], under = k => k === f || (G.folders[k] && G.folders[k].parent && under(G.folders[k].parent)); return Object.values(G.files).filter(x => x.ss && under(x.parent)); };
check('no sealed value in a copy', ['acme', 'trainer'].every(c => inCopy(c).every(f => !/enc1:/.test(JSON.stringify(f.ss.sheets.filter(s => !/^(audit_log|tx_log)$/.test(s.name)).map(s => s.data))))));
let refused = ''; try { startCopy(); } catch (e) { refused = e.message; } check('startCopy refuses in this system', /for a copy only/.test(refused));
// start a copy as its own script would: its own properties and cache
const live = Object.assign({}, G.props), reset = () => { Object.keys(G.cache).forEach(k => delete G.cache[k]); Object.assign(Config, { _ss: {}, _dd: null, _files: null }); Store._memo = {}; Store._known = {}; if (Store._tails) Store._tails = {}; DT_CLIENT_ = null; Store.scope(null); };
const enter = script => { Object.keys(G.props).forEach(k => delete G.props[k]); global.__SCRIPT = script; reset(); try { startCopy(); } catch (e) { console.log(e.stack); throw e; } reset(); };
const leave = () => { Object.keys(G.props).forEach(k => delete G.props[k]); Object.assign(G.props, live); global.__SCRIPT = 'script0'; reset(); };
enter(r.script);
check('acme: its own files', G.props.CLIENT_CODE === 'acme' && G.files[G.props.CONFIG_ID].name === 'acme_config' && Object.values(Config.files()).every(id => /^acme_/.test(G.files[id].name)), Object.values(Config.files()).map(id => G.files[id].name));
check('acme: set-up stays, records, parties, items and people go', Store.all('mdm.ledger').length > 50 && Store.all('cfg.settings').length > 50 && !Store.all('mdm.party').length && !Store.all('mdm.item').length && !Store.all('sales.invoice').length && !Store.all('fin.journal_entry').length && Store.all('mdm.user').length === 1, Store.all('mdm.user').length);
let t = signInAs('digitrans.admin', '730519', '730519'); const o2 = addUser(t, 'Nila Owner', 'nila@acme.in', ['OWNER']), e2 = addUser(t, 'Ravi Sales', 'ravi@acme.in', ['SALES_EXEC']);
check('acme: work begins from 1', ok(api('items.save', { name: 'Pump', hsn_sac: '848180', tax_code_id: Store.find('mdm.tax_code', x => Number(x.gst_rate) === 18)[0].id, base_uom: 'NOS', rate: 50 }, t), 'i').item.id && Store.all('mdm.number_series').every(s => Number(s.next_number) === 1));
check('acme: setup again is refused as a start, and fine as setupAll', (() => { try { startCopy(); return false; } catch (e) { return /started already/.test(e.message); } })() && setupAll().length >= 0);
enter(r3.script); check('fresh: built from the seeds', G.props.CLIENT_CODE === 'fresh' && Store.all('mdm.user').length >= 1 && Store.all('mdm.ledger').length > 50 && !Store.all('mdm.party').length && G.files[Config.files()['mdm|']].name === 'fresh_mdm'); t = signInAs('digitrans.admin', '246810', '519730'); check('fresh: the first sign-in asks for a new PIN', ok(api('me', {}, t), 'm').tiles.length > 5);
enter(r2.script); check('trainer: the records are there, without sign-ins and pay', Store.all('mdm.party').length === 1 && Store.all('sales.invoice').length === 1 && !Store.all('cfg.session').length && !Store.all('hr.payslip').length && G.props.COPY_KIND === 'records');
check('trainer: people sign in with their own PIN', api('auth.signIn', { login: 'digitrans.admin', secret: '730519' }).ok);
leave(); check('and this system still works', ok(api('me', {}, owner), 'm').tiles.length > 3 && Config.configSS().getId() === live.CONFIG_ID && ours() === before);
done();
