// Drop 19.23: a recount by someone other than the first counter. A cycle count of bolts (book 100): Kumar counts 90; the store
// manager asks for a recount. With count.recount_other = yes, Kumar may not count it again; Ravi counts 98; the review shows
// Kumar's first count of 90 beside it. The setting starts at no (anyone may recount, as before).
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 300);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Admin', 'admin1923@demo.in', ['CLIENT_SUPER']), smgr = addUser(dt, 'Suresh Stores', 'suresh1923@demo.in', ['STORE_MGR']);
const kumar = addUser(dt, 'Kumar Store', 'kumar1923@demo.in', ['STOREKEEPER']), ravi = addUser(dt, 'Ravi Store', 'ravi1923@demo.in', ['STOREKEEPER']), acct = addUser(dt, 'Biju', 'biju1923@demo.in', ['ACCOUNTANT']);
const co = Store.all('mdm.company')[0].id;
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
check('the setting is there and starts at no', Config.setting(co, 'count.recount_other') === 'no');
const g18 = ok(api('items.get', {}, dt), 'ig').taxes.find(t => t.rate === 18).id;
const bolt = ok(api('items.save', { base_uom: 'NOS', hsn_sac: '7318', kind: 'goods', tax_code_id: g18, name: 'Bolt', rate: 15 }, dt), 'item').item;
ok(api('items.verifyTax', { id: bolt.id, version: bolt.version }, acct), 'v'); ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 10 }, dt), 'ob');
const me = tok => Auth.context(Store.get('mdm.user', ok(api('me', {}, tok), 'me').id), Store.all('mdm.company')[0], '');
const main = dtMainStore_(me(smgr));
let c = ok(api('counts.start', { kind: 'cycle_count', location_id: main, item_ids: [bolt.id] }, kumar), 'start');
const line = () => Store.find('purchase.physical_count_line', l => l.physical_count_id === c.id)[0];
ok(api('counts.save', { id: c.id, lines: [{ id: line().id, qty: 90 }] }, kumar), 'count');
c = ok(api('counts.get', { id: c.id }, kumar), 'g'); c = ok(api('counts.submit', { id: c.id, version: c.version }, kumar), 'submit');
let d = ok(api('counts.get', { id: c.id }, smgr), 'review');
ok(api('counts.recount', { id: c.id, version: d.version, line_ids: [line().id], note: 'Look behind the drums' }, smgr), 'recount');
check('the recount keeps who counted first', line().first_counted_by === me(kumar).id && Number(line().first_qty) === 90 && line().status === 'recount');
setS('count.recount_other', 'yes');
let r = api('counts.save', { id: c.id, lines: [{ id: line().id, qty: 95 }] }, kumar);
check('Kumar counted it first, so he may not count it again', !r.ok && /someone else counts it again/.test(err(r)), err(r));
ok(api('counts.save', { id: c.id, lines: [{ id: line().id, qty: 98 }] }, ravi), 'ravi');
check('Ravi counts 98', Number(line().counted_qty) === 98 && line().counted_by === me(ravi).id && line().status === 'counted');
d = ok(api('counts.get', { id: c.id }, smgr), 'review2');
const l = d.lines[0];
check('the review shows the first count 90 by Kumar beside Ravi\'s 98', l.first === 90 && l.firstBy === 'Kumar Store' && l.counted === 98 && l.by === 'Ravi Store', l);
done();
