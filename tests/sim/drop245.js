// Drop 24.5 task 2: an allow-listed read answer carries a stamp; the same call sent back with that stamp, when nothing it read has
// changed, is answered {ok: true, same: true} without reading any spreadsheet. Anything that might change the answer (a save to a
// table it read, the person's roles, the company, the language, the day, a role ending, the code, a lost stamp, 30 minutes) gives
// the full answer. The guard runs every action of CACHE_READS_ as three roles on drop4's data (a child process: GUARD=1).
const path = require('path');

// ---------------------------------------------------------------- the guard (child): drop4's data, then every listed action as three roles
if (process.env.GUARD) {
  const DENY_T = ['purchase.stock_balance', 'purchase.stock_ledger', 'purchase.stock_lot', 'fin.open_item', 'fin.allocation', 'wf.approval_request', 'wf.approval_step', 'wf.notification'];
  const DENY_F = ['available', 'onHand', 'balance', 'due', 'credit', 'overdue', 'waiting', 'unread'];
  process.on('beforeExit', () => {
    if (process.__g245) return; process.__g245 = true;
    let bad = 0, runs = 0;
    const say = (ok, name, d) => { console.log((ok ? 'PASS ' : 'FAIL ') + 'guard ' + name + (ok ? '' : '  ' + String(JSON.stringify(d)).slice(0, 300))); if (!ok) bad++; };
    const sensitive = full => { if (/^hr\./.test(full)) return 'an hr table'; if (DENY_T.indexOf(full) >= 0) return 'deny-listed'; if (!Config.has(full)) return null; const c = Config.table(full).cols.filter(x => x.s); return c.length ? 'sealed or masked column ' + c.map(x => x.n + ' (' + x.s + ')').join(', ') : null; };
    const numFields = (o, at, out) => { if (Array.isArray(o)) o.forEach((x, i) => numFields(x, at + '[' + i + ']', out)); else if (o && typeof o === 'object') Object.keys(o).forEach(k => { if (DENY_F.indexOf(k) >= 0 && typeof o[k] === 'number') out.push(at + '.' + k); numFields(o[k], at + '.' + k, out); }); return out; };
    const signIn = login => {
      const u = Store.find('mdm.user', x => x.login === login)[0]; if (!u) throw new Error('no user ' + login);
      Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
      Store.forget('mdm.user'); const r = api('auth.signIn', { login, secret: '111222' }); if (!r.ok) throw new Error('sign in ' + login + ' ' + JSON.stringify(r)); return r.data.token;
    };
    const who = { owner: signIn('thomas@demo.in'), sales: signIn('9876543210'), store: signIn('chandran@demo.in') };
    // the tables sign-in reads (every call reads them to know who is asking; they are in every stamp, their values in no answer)
    let pre = {}; const au = Auth.user; Auth.user = function () { const u = au.apply(Auth, arguments); pre = Object.assign({}, Store._reads); return u; };
    const own = () => Store._readsList().filter(t => !pre[t]);
    // candidates, reported for Amplify (not failing): the lists and the form lookups the design names
    const CAND = { 'parties.list': [{}], 'items.list': [{}], 'help.guide': [{}], 'help.topic': [{ id: 'order' }], 'orders.get': [{ id: null }], 'cq.get': [{ id: null }],
      'po.get': [{}], 'requests.get': [{ id: null }], 'invoices.directLookups': [{}], 'items.get': [{}] };
    if (process.env.GUARD_REPORT) Object.keys(CAND).forEach(action => Object.keys(who).forEach(role => CAND[action].forEach(p => {
      const r = api(action, p, who[role]);
      if (!r.ok) { console.log('REPORT ' + action + ' as ' + role + ': ' + (r.errors && r.errors[0] && r.errors[0].code)); return; }
      const hits = own().map(t => [t, sensitive(t)]).filter(x => x[1]).map(x => x[0] + ' (' + x[1] + ')'), f = numFields(r.data, action, []);
      console.log('REPORT ' + action + ' as ' + role + ': ' + (hits.length || f.length ? 'blocked by ' + hits.concat(f.slice(0, 6)).join('; ') : 'passes'));
    })));
    const asks = { 'help.topic': [{ id: 'order' }, { id: 'start' }, { id: 'request' }] };
    Object.keys(CACHE_READS_).forEach(action => Object.keys(who).forEach(role => (asks[action] || [{}]).forEach(p => {
      const r = api(action, p, who[role]); runs++;
      if (!r.ok) { say(r.errors && r.errors[0] && r.errors[0].code === 'no_access' || r.errors && r.errors[0] && r.errors[0].code === 'not_found', action + ' as ' + role + ' answers or refuses', r.errors); return; }
      const reads = own(), hits = reads.map(t => [t, sensitive(t)]).filter(x => x[1]);
      say(!hits.length, action + ' as ' + role + ' reads no sensitive table', hits.map(x => x[0] + ': ' + x[1]));
      const f = numFields(r.data, action, []);
      say(!f.length, action + ' as ' + role + ' carries no exact figure', f.slice(0, 10));
    })));
    say(runs >= Object.keys(CACHE_READS_).length * 3, 'ran every listed action as three roles', runs);
    console.log('GUARD ' + (bad ? bad + ' FAILED' : 'ALL PASSED')); process.exitCode = bad ? 1 : 0;
  });
  require(path.join(__dirname, 'drop4.js'));
  return;
}

const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
// Each api() call on Apps Script is a new run with nothing in memory; the simulator keeps memory between calls, so start each cold.
const cold = () => { Config._ss = {}; Config._dd = null; Config._files = null; Store._memo = {}; Store._known = {}; Store._meta = {}; Store._byId = {}; Store._raw = {}; Store._old = null; Auth._idx = null; };
// spreadsheet reads: every getValues / getValue of a range, every getRange / getDataRange / getLastRow of a sheet
let sheetReads = 0;
{
  const sh = Store._sheet('mdm.uom'), SP = Object.getPrototypeOf(sh), RP = Object.getPrototypeOf(sh.getRange(1, 1));
  ['getRange', 'getDataRange', 'getLastRow', 'getLastColumn'].forEach(m => { const o = SP[m]; SP[m] = function () { sheetReads++; return o.apply(this, arguments); }; });
  ['getValues', 'getValue', 'getDisplayValues'].forEach(m => { const o = RP[m]; if (o) RP[m] = function () { sheetReads++; return o.apply(this, arguments); }; });
}
const reads = fn => { const n0 = sheetReads; const r = fn(); return { r, n: sheetReads - n0 }; };
const cacheTrips = fn => { const g = CacheService.getScriptCache; let n = 0; CacheService.getScriptCache = function () { const c = g(); const w = {}; Object.keys(c).forEach(k => { w[k] = function () { n++; return c[k].apply(c, arguments); }; }); return w; }; try { return { r: fn(), n }; } finally { CacheService.getScriptCache = g; } };
const isSame = r => !!(r && r.ok && r.same === true && !('data' in r));
const full = r => !!(r && r.ok && r.data && !r.same);

// The guard keeps parties.list and Help off the starting list (see CACHE_READS_ in Api.gs); the mechanics are tested on them here
// because a party save is the plainest "another person's change". Test only: the guard (below) checks the list as shipped.
check('CACHE_READS_ is there', typeof CACHE_READS_ === 'object');
const shipped = JSON.stringify(CACHE_READS_);
CACHE_READS_['parties.list'] = { keys: ['role'] }; CACHE_READS_['help.guide'] = { keys: ['lang'] }; CACHE_READS_['help.topic'] = { keys: ['id', 'lang'] };

const dt = signInAs('digitrans.admin', '246810', '730524');
const A = addUser(dt, 'Asha Cache', 'asha245@demo.in', ['SALES_EXEC']);
const B = addUser(dt, 'Ravi Cache', 'ravi245@demo.in', ['SALES_MGR']);
ok(api('parties.save', party({ name: 'Cache First Traders', phone: '9847024501' }), B), 'p1');

// ---- first call carries a stamp
cold(); ok(api('parties.list', {}, A), 'warm the learned list');   // a run that has never seen the action learns its tables
cold(); const r1 = api('parties.list', {}, A);
check('first call carries a stamp', full(r1) && typeof r1.stamp === 'string' && r1.stamp.length > 10, r1.stamp);
{ cacheClearLearned(); cold(); const r0 = api('parties.list', {}, A); check('first call ever (nothing learned) carries a stamp too', full(r0) && typeof r0.stamp === 'string', Object.keys(r0)); }
function cacheClearLearned() { CacheService.getScriptCache().removeAll(['cr:parties.list']); }

// ---- unchanged → same with no read
cold(); const s1 = api('parties.list', {}, A).stamp;
cold(); let m = reads(() => api('parties.list', {}, A, s1));
check('unchanged → same', isSame(m.r), m.r);
check('unchanged → no spreadsheet read', m.n === 0, m.n);
cold(); m = reads(() => api('parties.list', { role: '' }, A, s1));
check('an empty filter is the same call', isSame(m.r), m.r);
{ cold(); const t = cacheTrips(() => { const t0 = Date.now(); const r = api('parties.list', {}, A, s1); return { r, ms: Date.now() - t0 }; });
  check('a same answer: a handful of cache trips', isSame(t.r.r) && t.n <= 8, t.n);
  console.log('INFO same answer: ' + t.n + ' cache trips, ' + t.r.ms + ' ms in the simulator');
  cold(); const f = cacheTrips(() => { const t0 = Date.now(); const r = api('parties.list', {}, A); return { r, ms: Date.now() - t0 }; });
  console.log('INFO full answer (stamp made): ' + f.n + ' cache trips, ' + f.r.ms + ' ms in the simulator, ' + (reads(() => (cold(), api('parties.list', {}, A))).n) + ' spreadsheet reads'); }

// ---- the session row written every few minutes (Auth._touch) is not part of any answer
{ const t0 = DT.SESSION_TOUCH_MS; DT.SESSION_TOUCH_MS = -1;
  cold(); const rt = api('parties.list', {}, A); check('a call that touches the session is still stamped', full(rt) && typeof rt.stamp === 'string');
  cold(); check('…and a touch does not spoil a stamp', isSame(api('parties.list', {}, A, rt.stamp)));
  DT.SESSION_TOUCH_MS = t0; }

// ---- another person's stamp is not mine
cold(); const sB = api('parties.list', {}, B).stamp;
cold(); m = reads(() => api('parties.list', {}, A, sB));
check("another person's stamp → full answer", full(m.r), m.r && Object.keys(m.r));
// ---- another action's stamp
cold(); check("another action's stamp → full answer", full(api('help.guide', {}, A, s1)));

// ---- another person's save
cold(); const s2 = api('parties.list', {}, A).stamp;
ok(api('parties.save', party({ name: 'Cache Second Traders', phone: '9847024502' }), B), 'p2');
cold(); m = reads(() => api('parties.list', {}, A, s2));
check("another person's save → full answer with the new party", full(m.r) && m.r.data.some(p => p.name === 'Cache Second Traders'), m.r && Object.keys(m.r));
check('…and a new stamp', full(m.r) && typeof m.r.stamp === 'string' && m.r.stamp !== s2);

// ---- role change
cold(); const s3 = api('parties.list', {}, A).stamp;
const aUser = Store.find('mdm.user', u => u.login === 'asha245@demo.in')[0];
ok(api('users.save', { id: aUser.id, version: Store.get('mdm.user', aUser.id).version, name: 'Asha Cache', login: 'asha245@demo.in', roles: ['SALES_EXEC', 'STOREKEEPER'] }, dt), 'role');
cold(); check('role change → full answer', full(api('parties.list', {}, A, s3)));

// ---- language
cold(); const s4 = api('parties.list', {}, A).stamp;
ok(api('user.language', { lang: 'hi' }, A), 'hi');
cold(); check('another language → full answer', full(api('parties.list', {}, A, s4)));
ok(api('user.language', { lang: 'en' }, A), 'en');

// ---- next day
cold(); const s5 = api('parties.list', {}, A).stamp;
cold(); check('same day, a minute later → same', isSame((DT_NOW_ = () => new Date(Date.now() + 60000), api('parties.list', {}, A, s5))));
DT_NOW_ = () => new Date(Date.now() + 864e5);
cold(); check('next day → full answer', full(api('parties.list', {}, A, s5)));
DT_NOW_ = null;

// ---- 30 minutes
cold(); const s6 = api('parties.list', {}, A).stamp;
DT_NOW_ = () => new Date(Date.now() + 29 * 60000); cold(); check('29 minutes later → same', isSame(api('parties.list', {}, A, s6)));
DT_NOW_ = () => new Date(Date.now() + 31 * 60000); cold(); check('stamp older than 30 minutes → full answer', full(api('parties.list', {}, A, s6)));
DT_NOW_ = null;

// ---- a role that ends during the day (valid_to with a time): the stamp lives until then
{
  const now = Date.now(), ends = new Date(now + 20 * 60000);
  const ur = Store.find('mdm.user_role', r => r.user_id === aUser.id && dtRoleCurrent_(r, new Date()))[0];
  Store.apply('mdm.user_role', [], [{ id: ur.id, row: Object.assign({}, ur, { valid_to: ends }) }]); Store.forget('mdm.user_role'); dtFlushRenew_();
  cold(); const s7 = api('parties.list', {}, A).stamp;
  DT_NOW_ = () => new Date(now + 19 * 60000); cold(); check('role ends at 20 minutes: accepted at 19', isSame(api('parties.list', {}, A, s7)));
  DT_NOW_ = () => new Date(now + 21 * 60000); cold(); check('role ends at 20 minutes: refused at 21', full(api('parties.list', {}, A, s7)));
  DT_NOW_ = null;
  Store.apply('mdm.user_role', [], [{ id: ur.id, row: Object.assign({}, Store.get('mdm.user_role', ur.id), { valid_to: '' }) }]); Store.forget('mdm.user_role'); dtFlushRenew_();
}

// ---- new build
cold(); const s8 = api('parties.list', {}, A).stamp;
const build0 = DT_BUILD_ID; DT_BUILD_ID = 'another-build';
cold(); check('new build → full answer', full(api('parties.list', {}, A, s8)));
DT_BUILD_ID = build0;
check('src carries the build id dev', build0 === 'dev', build0);

// ---- not on the list / archived / searched
cold(); let r = api('po.list', {}, dt); check('po.list (not on the list) → no stamp', r.ok && !('stamp' in r), Object.keys(r));
cold(); r = api('parties.list', { archived: true }, A); check('parties.list archived → no stamp', r.ok && !('stamp' in r));
cold(); r = api('parties.list', { q: 'cache' }, A); check('parties.list searched → no stamp', r.ok && !('stamp' in r));
cold(); r = api('parties.list', { role: 'customer' }, A); check('a filter value is its own call: stamped', r.ok && typeof r.stamp === 'string');
const sRole = r.stamp; cold(); check('…and not the unfiltered one', full(api('parties.list', {}, A, sRole)));
cold(); r = api('parties.list', { all: true }, A); check('parties.list all (a key not listed) → no stamp', r.ok && !('stamp' in r));
cold(); r = api('parties.list', { q: 'cache' }, A, s8); check('a searched call with a stamp → full, no stamp', full(r) && !('stamp' in r));

// ---- stamp lost
cold(); const s9 = api('parties.list', {}, A).stamp;
CacheService.getScriptCache().removeAll(['cs:' + s9]);
cold(); check('stamp lost → full answer', full(api('parties.list', {}, A, s9)));
cold(); check('a made-up stamp → full answer', full(api('parties.list', {}, A, 'no-such-stamp')));
// a mark lost (the cache dropped it): unknown is changed
cold(); const s10 = api('parties.list', {}, A).stamp;
CacheService.getScriptCache().removeAll([Store._vk('mdm.party')]);
cold(); check('a change mark lost → full answer', full(api('parties.list', {}, A, s10)));

// ---- race: a save to mdm.party while the list is being made
{
  const spec = MASTER_ACTIONS['parties.list'], fn0 = spec.fn;
  spec.fn = function (p, u) { const out = fn0(p, u); CacheService.getScriptCache().put(Store._vk('mdm.party'), Utilities.getUuid()); return out; };
  cold(); r = api('parties.list', {}, A);
  spec.fn = fn0;
  check('race: a save between the marks and the end → no stamp', full(r) && !('stamp' in r), Object.keys(r));
  cold(); r = api('parties.list', {}, A); check('…the next call is stamped again', full(r) && typeof r.stamp === 'string');
}

// ---- other company
{
  ok(api('groups.save', { name: 'Cache Spices LLP', relation: 'sister_concern', legal_form: 'llp', pan: 'AAKFK1245L', gstin: '32AAKFK1245L1Z5', common_control: 'Omana', status: 'active' }, dt), 'ge');
  const add = ok(api('companies.add', { legal_name: 'Cache Spices LLP', trade_name: 'Cache Spices', constitution: 'llp', pan: 'AAKFK1245L', gstin: '32AAKFK1245L1Z5', state_code: '32', city: 'Kochi' }, dt), 'add');
  cold(); const s11 = api('parties.list', {}, dt).stamp;
  cold(); check('DigiTrans account stamped too', isSame(api('parties.list', {}, dt, s11)));
  ok(api('company.switch', { id: add.id }, dt), 'switch');
  cold(); r = api('parties.list', {}, dt, s11);
  check('other company → full answer', full(r) && !r.data.some(p => p.name === 'Cache First Traders'), r && Object.keys(r));
}

// ---- notes are not cached; help is
cold(); r = api('help.guide', {}, A); check('help.guide carries a stamp', full(r) && typeof r.stamp === 'string');
cold(); check('help.guide unchanged → same', isSame(api('help.guide', {}, A, r.stamp)));
cold(); r = api('help.topic', { id: 'order' }, A); check('help.topic carries a stamp', full(r) && typeof r.stamp === 'string');
cold(); const r2 = api('help.topic', { id: 'start' }, A, r.stamp); check('help.topic of another topic → full answer', full(r2) && r2.data.id === 'start');
cold(); check('help.topic unchanged → same', isSame(api('help.topic', { id: 'order' }, A, r.stamp)));
check('help.topic before sign-in: no stamp', !('stamp' in api('help.topic', { id: 'signin', lang: 'en' })));

['parties.list', 'help.guide', 'help.topic'].forEach(k => delete CACHE_READS_[k]);
check('the shipped list is as it was', JSON.stringify(CACHE_READS_) === shipped);

// ---- the shipped list: the item form's lookups
cold(); r = api('items.get', { id: null, archived: false }, dt); check('items.get (a new item) carries a stamp', full(r) && typeof r.stamp === 'string');
cold(); m = reads(() => api('items.get', {}, dt, r.stamp)); check('items.get unchanged → same, no read', isSame(m.r) && m.n === 0, [m.r && Object.keys(m.r), m.n]);
{ const it = Store.all('mdm.item')[0]; cold(); const ri = api('items.get', { id: it ? it.id : 'x' }, dt); check('items.get of one item → no stamp', !('stamp' in ri)); }

// ---- the guard, in its own process on drop4's data
{
  const { spawnSync } = require('child_process');
  const g = spawnSync(process.execPath, [__filename], { cwd: path.join(__dirname, '..', '..'), env: Object.assign({}, process.env, { GUARD: '1' }), encoding: 'utf8', maxBuffer: 1 << 28 });
  const lines = ((g.stdout || '') + (g.stderr || '')).split(/\r?\n/), gl = lines.filter(l => /guard |^GUARD/.test(l));
  gl.forEach(l => { if (/^FAIL/.test(l)) console.log(l); });
  check('guard: drop4 ran and every listed action was checked as three roles', g.status === 0 && gl.some(l => /^GUARD ALL PASSED/.test(l)), gl.filter(l => /^FAIL|^GUARD/.test(l)).slice(0, 8).concat(g.status !== 0 && !gl.length ? lines.slice(-10) : []));
}
done();
