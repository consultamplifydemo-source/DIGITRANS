// Drop 19.29: lean and responsive, from the five-pass review (work/drop19/lean-review.md).
// (1) The role index: who holds a right is right after roles change within the same run, and with the cache of the tables.
// (2) Notices: listed without looking document numbers up (refNo instead), looked up when opened (notices.ref); unread counts and
//     marking read work from the latest rows. (3) The page is served without the template engine. (4) Light calls for two buttons.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const fs = require('fs'), path = require('path');
const dt = signInAs('digitrans.admin', '246810', '730519');
const acct = addUser(dt, 'Biju', 'biju1929@demo.in', ['ACCOUNTANT']), mgr = addUser(dt, 'Ravi', 'ravi1929@demo.in', ['SALES_MGR']), store = addUser(dt, 'Kumar', 'kumar1929@demo.in', ['STOREKEEPER']);
const sys = Auth.user(dt), id = l => Store.find('mdm.user', u => u.login === l)[0].id;
const holders = perm => dtUsersWith_(sys, perm).map(u => u.login);
check('who holds a right: the sales manager sets targets, the storekeeper does not', holders('sales.sales_target.create').includes('ravi1929@demo.in') && !holders('sales.sales_target.create').includes('kumar1929@demo.in'));
const u = Store.find('mdm.user', x => x.login === 'kumar1929@demo.in')[0];
ok(api('users.save', { id: u.id, version: u.version, name: 'Kumar', login: 'kumar1929@demo.in', roles: ['STOREKEEPER', 'SALES_MGR'] }, dt), 'role');
check('after a role is given, the index is built again: Kumar now holds it', holders('sales.sales_target.create').includes('kumar1929@demo.in'));
const oldWay = x => { const today = new Date(), codes = {}, perm = {}; Store.all('mdm.permission').forEach(p => perm[p.id] = p); const roles = Store.find('mdm.user_role', r => r.user_id === x.id && dtRoleCurrent_(r, today)).map(r => Store.get('mdm.role', r.role_id)).filter(r => r && dtRoleOn_(r)).map(r => r.id); Store.find('mdm.role_permission', rp => roles.indexOf(rp.role_id) >= 0).forEach(rp => { const p = perm[rp.permission_id]; if (p) codes[p.code] = 1; }); Store.find('mdm.user_permission', y => y.user_id === x.id && (!y.valid_to || dtDay_(y.valid_to) >= dtDay_(today))).forEach(y => { const p = perm[y.permission_id]; if (!p) return; if (y.effect === 'deny') delete codes[p.code]; else codes[p.code] = 1; }); return Object.keys(codes).sort().join(); };
check('every person rights from the index are the same as from scanning the tables (the old way)', (() => { const company = Store.get('mdm.company', sys.companyId); return Store.find('mdm.user', x => x.status === 'active').every(x => Object.keys(Auth.context(x, company, '').perms).sort().join() === oldWay(x)); })());
// notices
const me = Store.find('mdm.user', x => x.login === 'biju1929@demo.in')[0];
Tx.run('t', sys, tx => { dtNotify_(tx, me.id, 'Supplier bill PB/2026-27/0099 waits for you', 'pbills'); dtNotify_(tx, me.id, 'Hello', 'tasks|wf.task|' + Utilities.getUuid()); });
let n = ok(api('notices.list', {}, acct), 'n');
const pb = n.find(x => /PB\//.test(x.body));
check('a notice naming a document number is listed with refNo, not looked up', pb && pb.ref === null && pb.refNo === 'PB/2026-27/0099');
check('a notice with its own link keeps its ref', n.find(x => x.body === 'Hello').ref.table === 'wf.task');
check('notices.ref looks the number up when the notice is opened (none here: no such bill)', ok(api('notices.ref', { no: 'PB/2026-27/0099' }, acct), 'r').ref === null);
check('two unread, from the latest rows', dtUnread_(Auth.user(acct)) === 2);
n = ok(api('notices.read', { ids: [pb.id] }, acct), 'read');
check('marking one read: one left unread', dtUnread_(Auth.user(acct)) === 1 && n.find(x => x.id === pb.id).unread === false);
// the page and the light buttons
const apiSrc = fs.readFileSync(path.join(__dirname, '../../src/Api.gs'), 'utf8'), page = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
check('the page is served as a file (no template engine), and it has no template tags', /createHtmlOutputFromFile\('Index'\)/.test(apiSrc) && !/createTemplateFromFile\('Index'\)/.test(apiSrc) && page.indexOf('<?') < 0);
check('Change prices asks only for the categories', Array.isArray(ok(api('items.reprice', { probe: true }, mgr), 'p').categories) && !api('items.reprice', { probe: true }, store).ok === false);
const t0 = ok(api('targets.get', { mine: true }, mgr), 't');
check('the Orders card asks for my target only: none set, no rows and no sums', t0.rows.length === 0 && t0.canSet === true);
done();
