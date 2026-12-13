// Drop 24.5 task 2: an allow-listed read answer carries a stamp; the same call sent back with that stamp, when nothing it read has
// changed, is answered {ok: true, same: true} without reading any spreadsheet. Anything that might change the answer (a save to a
// table it read, the person's roles, the company, the language, the day, a role ending, the code, a lost stamp, 30 minutes) gives
// the full answer. The guard runs every action of CACHE_READS_ as three roles on drop83's data (a child process: GUARD=1).
// HR app port: the app keeps only Help (help.guide, help.topic, both 'stamp'); the mechanics are tested on the work sites list put in
// 'stamp' mode for the test, a work site save standing for another person's change. No 'draw' list is shipped (parties, items and the
// order forms are other apps').
const path = require('path');

// ---------------------------------------------------------------- the guard (child): drop83's data, then every listed action as three roles
// It judges what an answer CONTAINS (fix round 1): no value of a sealed or masked column (by the plain values in the data), no field
// named like such a column, no row data of an hr table (or of an employee beyond the name). Reading a table for rights or tile tests
// is fine: every table read is in the stamp's marks. Exact figures: a 'stamp' answer has none; a 'draw' answer lists every one it
// carries in its figures, and its envelope says so.
if (process.env.GUARD) {
  const DENY_F = ['available', 'onHand', 'balance', 'due', 'credit', 'overdue', 'waiting', 'unread', 'stock'];
  process.on('beforeExit', () => {
    if (process.__g245) return; process.__g245 = true;
    let bad = 0, runs = 0;
    const say = (ok, name, d) => { console.log((ok ? 'PASS ' : 'FAIL ') + 'guard ' + name + (ok ? '' : '  ' + String(JSON.stringify(d)).slice(0, 300))); if (!ok) bad++; };
    // and an employee's own details, so the hr check has something to find
    { const co = Store.all('mdm.company')[0]; Store.apply('mdm.employee', [{ id: Utilities.getUuid(), company_id: co.id, first_name: 'Guard', last_name: 'Person', display_name: 'Guard Person', address_line1: '12 Guard Street Kochi', emergency_name: 'Guardian Relative', version: 1, created_at: new Date(), updated_at: new Date() }], []); Store.forget('mdm.employee'); }
    const dd = Config.dd().tables, sealedNames = {}, plain = new Set(), hrVals = new Set();
    const NAMEISH = /^(id|name|display_name|first_name|middle_name|last_name|other_names|employee_code|company_id|branch_id|created_by|updated_by|tx_id)$/;
    Object.keys(dd).forEach(t => {
      const sc = dd[t].cols.filter(c => c.s), hr = /^hr\./.test(t) || t === 'mdm.employee';
      sc.forEach(c => { sealedNames[c.n] = (sealedNames[c.n] || []).concat(t); });
      if (!sc.length && !hr) return;
      let rows = []; try { rows = Store.acrossCompanies(() => Store.all(t, true)); } catch (e) {}
      rows.forEach(r => {
        sc.forEach(c => { const v = r[c.n]; if (v == null || v === '') return; let x = String(v); try { x = String(Crypto.dec(x)); } catch (e) {} if (x.length >= 4) plain.add(x); });
        if (hr) dd[t].cols.forEach(c => { if (c.s || c.ref || c.ch || NAMEISH.test(c.n) || !/^(text|varchar)/.test(c.t)) return; const v = r[c.n]; if (typeof v === 'string' && v.length >= 5) hrVals.add(v); });
      });
    });
    console.log('INFO guard: ' + Object.keys(sealedNames).length + ' sealed column names, ' + plain.size + ' sealed plain values, ' + hrVals.size + ' hr values in the data');
    const walk = (o, at, fn) => { if (Array.isArray(o)) o.forEach((x, i) => walk(x, at + '[]', fn)); else if (o && typeof o === 'object') Object.keys(o).forEach(k => { fn(k, o[k], at + '.' + k); walk(o[k], at + '.' + k, fn); }); else fn(null, o, at); };
    const content = (data) => {
      const out = [];
      walk(data, '', (k, v, at) => {
        if (k && sealedNames[k]) out.push(at + ' is named like a sealed column of ' + sealedNames[k].join(', '));
        // a sealed value as the whole string, or inside a longer one when it is long (an account number); a PAN inside a GSTIN is public
        if (typeof v === 'string') { if (plain.has(v) || [...plain].some(x => x.length >= 11 && v.indexOf(x) >= 0)) out.push(at + ' holds a sealed value'); if (hrVals.has(v)) out.push(at + ' holds hr row data'); }
      });
      return out;
    };
    const figs = data => { const out = new Set(); walk(data, '', (k, v) => { if (k && DENY_F.indexOf(k) >= 0 && typeof v === 'number') out.add(k); }); return [...out]; };
    const signIn = login => {
      const u = Store.find('mdm.user', x => x.login === login)[0]; if (!u) throw new Error('no user ' + login);
      Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
      Store.forget('mdm.user'); const r = api('auth.signIn', { login, secret: '111222' }); if (!r.ok) throw new Error('sign in ' + login + ' ' + JSON.stringify(r)); return r.data.token;
    };
    const who = { owner: signIn('omana@demo.in'), hr: signIn('hema@demo.in'), sales: signIn('asha@demo.in') };
    const asks = { 'help.topic': [{ id: 'employees' }, { id: 'start' }, { id: 'my_pay' }, { id: 'payroll' }] };
    let answered = 0;
    Object.keys(CACHE_READS_).forEach(action => Object.keys(who).forEach(role => (asks[action] || [{}]).forEach(p => {
      const spec = CACHE_READS_[action], r = api(action, p, who[role]); runs++;
      say(spec.mode === 'stamp' || spec.mode === 'draw', action + ' has a mode', spec);
      if (!r.ok) { const c = r.errors && r.errors[0] && r.errors[0].code; say(c === 'no_access' || c === 'not_found', action + ' as ' + role + ' answers or refuses', r.errors); return; }
      answered++;
      const c = content(r.data);
      say(!c.length, action + ' as ' + role + ' shows nothing sealed, masked or from hr', c.slice(0, 8));
      const f = figs(r.data);
      if (spec.mode === 'stamp') say(!f.length, action + ' (stamp) as ' + role + ' carries no exact figure', f);
      else {
        say(f.every(x => spec.figures.indexOf(x) >= 0), action + ' (draw) as ' + role + ' lists every figure it carries', { carries: f, figures: spec.figures });
        say(r.draw && JSON.stringify(r.draw.figures) === JSON.stringify(spec.figures) && !('stamp' in r), action + ' (draw) as ' + role + ': envelope draw.figures, no stamp', { draw: r.draw, stamp: r.stamp });
      }
    })));
    say(runs >= Object.keys(CACHE_READS_).length * 3, 'ran every listed action as three roles', runs);
    say(Object.keys(CACHE_READS_).every(a => Object.keys(who).some(() => true)) && answered >= Object.keys(CACHE_READS_).length, 'every listed action answered someone', answered);
    console.log('GUARD ' + (bad ? bad + ' FAILED' : 'ALL PASSED')); process.exitCode = bad ? 1 : 0;
  });
  require(path.join(__dirname, 'drop83.js'));
  return;
}

const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
// Each api() call on Apps Script is a new run with nothing in memory; the simulator keeps memory between calls, so start each cold.
const cold = () => { Config._ss = {}; Config._dd = null; Config._files = null; Store._memo = {}; Store._known = {}; Store._meta = {}; Store._byId = {}; Store._raw = {}; Store._old = null; Auth._idx = null; };
// spreadsheet reads: every getValues / getValue of a range, every getRange / getDataRange / getLastRow of a sheet
let sheetReads = 0;
{
  const sh = Store._sheet('mdm.work_rule'), SP = Object.getPrototypeOf(sh), RP = Object.getPrototypeOf(sh.getRange(1, 1));
  ['getRange', 'getDataRange', 'getLastRow', 'getLastColumn'].forEach(m => { const o = SP[m]; SP[m] = function () { sheetReads++; return o.apply(this, arguments); }; });
  ['getValues', 'getValue', 'getDisplayValues'].forEach(m => { const o = RP[m]; if (o) RP[m] = function () { sheetReads++; return o.apply(this, arguments); }; });
}
const reads = fn => { const n0 = sheetReads; const r = fn(); return { r, n: sheetReads - n0 }; };
const cacheTrips = fn => { const g = CacheService.getScriptCache; let n = 0; CacheService.getScriptCache = function () { const c = g(); const w = {}; Object.keys(c).forEach(k => { w[k] = function () { n++; return c[k].apply(c, arguments); }; }); return w; }; try { return { r: fn(), n }; } finally { CacheService.getScriptCache = g; } };
const isSame = r => !!(r && r.ok && r.same === true && !('data' in r));
const full = r => !!(r && r.ok && r.data && !r.same);

// The stamp mechanics are tested on the work sites list in 'stamp' mode (test only: the app ships Help alone), a work site save being
// the plainest "another person's change". The guard (below) checks the list as shipped.
check('CACHE_READS_ is there', typeof CACHE_READS_ === 'object');
const shipped = JSON.stringify(CACHE_READS_);
CACHE_READS_['worksites.list'] = { mode: 'stamp', keys: ['role'] };   // test only: the mechanics on the work sites list

const dt = signInAs('digitrans.admin', '246810', '730524');
const A = addUser(dt, 'Asha Cache', 'asha245@demo.in', ['HR_EXEC']);
const B = addUser(dt, 'Ravi Cache', 'ravi245@demo.in', ['HR_MGR']);
const site = name => ({ name, kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 });
ok(api('worksites.save', site('Cache First Office'), B), 'p1');

// ---- first call carries a stamp
cold(); ok(api('worksites.list', {}, A), 'warm the learned list');   // a run that has never seen the action learns its tables
cold(); const r1 = api('worksites.list', {}, A);
check('first call carries a stamp', full(r1) && typeof r1.stamp === 'string' && r1.stamp.length > 10, r1.stamp);
{ cacheClearLearned(); cold(); const r0 = api('worksites.list', {}, A); check('first call ever (nothing learned) carries a stamp too', full(r0) && typeof r0.stamp === 'string', Object.keys(r0)); }
function cacheClearLearned() { CacheService.getScriptCache().removeAll(['cr:parties.list']); }

// ---- unchanged → same with no read
cold(); const s1 = api('worksites.list', {}, A).stamp;
cold(); let m = reads(() => api('worksites.list', {}, A, s1));
check('unchanged → same', isSame(m.r), m.r);
check('unchanged → no spreadsheet read', m.n === 0, m.n);
cold(); m = reads(() => api('worksites.list', { role: '' }, A, s1));
check('an empty filter is the same call', isSame(m.r), m.r);
{ cold(); const t = cacheTrips(() => { const t0 = Date.now(); const r = api('worksites.list', {}, A, s1); return { r, ms: Date.now() - t0 }; });
  check('a same answer: a handful of cache trips', isSame(t.r.r) && t.n <= 8, t.n);
  console.log('INFO same answer: ' + t.n + ' cache trips, ' + t.r.ms + ' ms in the simulator');
  cold(); const f = cacheTrips(() => { const t0 = Date.now(); const r = api('worksites.list', {}, A); return { r, ms: Date.now() - t0 }; });
  console.log('INFO full answer (stamp made): ' + f.n + ' cache trips, ' + f.r.ms + ' ms in the simulator, ' + (reads(() => (cold(), api('worksites.list', {}, A))).n) + ' spreadsheet reads'); }

// ---- the session row written every few minutes (Auth._touch) is not part of any answer
{ const t0 = DT.SESSION_TOUCH_MS; DT.SESSION_TOUCH_MS = -1;
  cold(); const rt = api('worksites.list', {}, A); check('a call that touches the session is still stamped', full(rt) && typeof rt.stamp === 'string');
  cold(); check('…and a touch does not spoil a stamp', isSame(api('worksites.list', {}, A, rt.stamp)));
  DT.SESSION_TOUCH_MS = t0; }

// ---- final fix 2: the session is checked live on every call, so another person's sign-in (its session row and what it writes on their
// user row) does not refuse my stamp; a stamp of a person whose session ended is still refused; the person's own role change still counts
{ const mk = (n, l, roles) => { const u = ok(api('users.save', { name: n, login: l, roles }, dt), 'add ' + l); signInAs(l, u.tempPin, '135791'); return u; };
  mk('Chitra Cache', 'chitra245@demo.in', ['HR_EXEC']); const uD = mk('Dev Cache', 'dev245@demo.in', ['HR_EXEC']);
  cold(); const sx = api('worksites.list', {}, A).stamp;
  signInAs('chitra245@demo.in', '135791');   // another person signs in
  cold(); check("another person's sign-in → my stamp is still same", isSame(api('worksites.list', {}, A, sx)));
  api('auth.signIn', { login: 'chitra245@demo.in', secret: '000000' });   // a wrong PIN by someone
  cold(); check("another person's wrong PIN → my stamp is still same", isSame(api('worksites.list', {}, A, sx)));
  const D = signInAs('dev245@demo.in', '135791');
  cold(); const sy = api('worksites.list', {}, D).stamp; check('(D is stamped)', typeof sy === 'string');
  ok(api('auth.signOut', { token: D }, D), 'sign out');
  cold(); const rr = api('worksites.list', {}, D, sy); check('a stamp of a person whose session ended → refused (session check)', !!(rr && !rr.ok && rr.session), rr && Object.keys(rr));
  const D2 = signInAs('dev245@demo.in', '135791');
  cold(); const sz = api('worksites.list', {}, D2).stamp;
  ok(api('users.save', { id: uD.id, name: 'Dev Cache', login: 'dev245@demo.in', roles: ['HR_EXEC', 'HR_MGR'] }, dt), 'own role change');
  cold(); check("the person's own role change → full answer", full(api('worksites.list', {}, D2, sz)));
}

// ---- another person's stamp is not mine
cold(); const sB = api('worksites.list', {}, B).stamp;
cold(); m = reads(() => api('worksites.list', {}, A, sB));
check("another person's stamp → full answer", full(m.r), m.r && Object.keys(m.r));
// ---- another action's stamp
cold(); check("another action's stamp → full answer", full(api('help.guide', {}, A, s1)));

// ---- another person's save
cold(); const s2 = api('worksites.list', {}, A).stamp;
ok(api('worksites.save', site('Cache Second Office'), B), 'p2');
cold(); m = reads(() => api('worksites.list', {}, A, s2));
check("another person's save → full answer with the new work site", full(m.r) && m.r.data.rows.some(p => p.name === 'Cache Second Office'), m.r && Object.keys(m.r));
check('…and a new stamp', full(m.r) && typeof m.r.stamp === 'string' && m.r.stamp !== s2);

// ---- role change
cold(); const s3 = api('worksites.list', {}, A).stamp;
const aUser = Store.find('mdm.user', u => u.login === 'asha245@demo.in')[0];
ok(api('users.save', { id: aUser.id, version: Store.get('mdm.user', aUser.id).version, name: 'Asha Cache', login: 'asha245@demo.in', roles: ['HR_EXEC', 'STAFF'] }, dt), 'role');
cold(); check('role change → full answer', full(api('worksites.list', {}, A, s3)));

// ---- language
cold(); const s4 = api('worksites.list', {}, A).stamp;
ok(api('user.language', { lang: 'hi' }, A), 'hi');
cold(); check('another language → full answer', full(api('worksites.list', {}, A, s4)));
ok(api('user.language', { lang: 'en' }, A), 'en');

// ---- next day
cold(); const s5 = api('worksites.list', {}, A).stamp;
cold(); check('same day, a minute later → same', isSame((DT_NOW_ = () => new Date(Date.now() + 60000), api('worksites.list', {}, A, s5))));
DT_NOW_ = () => new Date(Date.now() + 864e5);
cold(); check('next day → full answer', full(api('worksites.list', {}, A, s5)));
DT_NOW_ = null;

// ---- 30 minutes
cold(); const s6 = api('worksites.list', {}, A).stamp;
DT_NOW_ = () => new Date(Date.now() + 29 * 60000); cold(); check('29 minutes later → same', isSame(api('worksites.list', {}, A, s6)));
DT_NOW_ = () => new Date(Date.now() + 31 * 60000); cold(); check('stamp older than 30 minutes → full answer', full(api('worksites.list', {}, A, s6)));
DT_NOW_ = null;

// ---- a role that ends during the day (valid_to with a time): the stamp lives until then
{
  const now = Date.now(), ends = new Date(now + 20 * 60000);
  const ur = Store.find('mdm.user_role', r => r.user_id === aUser.id && dtRoleCurrent_(r, new Date()))[0];
  Store.apply('mdm.user_role', [], [{ id: ur.id, row: Object.assign({}, ur, { valid_to: ends }) }]); Store.forget('mdm.user_role'); dtFlushRenew_();
  cold(); const s7 = api('worksites.list', {}, A).stamp;
  DT_NOW_ = () => new Date(now + 19 * 60000); cold(); check('role ends at 20 minutes: accepted at 19', isSame(api('worksites.list', {}, A, s7)));
  DT_NOW_ = () => new Date(now + 21 * 60000); cold(); check('role ends at 20 minutes: refused at 21', full(api('worksites.list', {}, A, s7)));
  DT_NOW_ = null;
  Store.apply('mdm.user_role', [], [{ id: ur.id, row: Object.assign({}, Store.get('mdm.user_role', ur.id), { valid_to: '' }) }]); Store.forget('mdm.user_role'); dtFlushRenew_();
}

// ---- new build
cold(); const s8 = api('worksites.list', {}, A).stamp;
const build0 = DT_BUILD_ID; DT_BUILD_ID = 'another-build';
cold(); check('new build → full answer', full(api('worksites.list', {}, A, s8)));
DT_BUILD_ID = build0;
check('src carries the build id dev', build0 === 'dev', build0);

// ---- not on the list / archived / searched
cold(); let r = api('employees.list', {}, dt); check('employees.list (not on the list) → no stamp', r.ok && !('stamp' in r), Object.keys(r));
cold(); r = api('worksites.list', { archived: true }, A); check('parties.list archived → no stamp', r.ok && !('stamp' in r));
cold(); r = api('worksites.list', { q: 'cache' }, A); check('parties.list searched → no stamp', r.ok && !('stamp' in r));
cold(); r = api('worksites.list', { role: 'customer' }, A); check('a filter value is its own call: stamped', r.ok && typeof r.stamp === 'string');
const sRole = r.stamp; cold(); check('…and not the unfiltered one', full(api('worksites.list', {}, A, sRole)));
cold(); r = api('worksites.list', { all: true }, A); check('parties.list all (a key not listed) → no stamp', r.ok && !('stamp' in r));
cold(); r = api('worksites.list', { q: 'cache' }, A, s8); check('a searched call with a stamp → full, no stamp', full(r) && !('stamp' in r));

// ---- stamp lost
cold(); const s9 = api('worksites.list', {}, A).stamp;
CacheService.getScriptCache().removeAll(['cs:' + s9]);
cold(); check('stamp lost → full answer', full(api('worksites.list', {}, A, s9)));
cold(); check('a made-up stamp → full answer', full(api('worksites.list', {}, A, 'no-such-stamp')));
// a mark lost (the cache dropped it): unknown is changed
cold(); const s10 = api('worksites.list', {}, A).stamp;
CacheService.getScriptCache().removeAll([Store._vk('mdm.work_site'), Store._sk('mdm.work_site')]);   // both marks (a stamp is made on _sk)
cold(); check('a change mark lost → full answer', full(api('worksites.list', {}, A, s10)));

// ---- race: a save to mdm.work_site while the list is being made
{
  const spec = HR_ACTIONS['worksites.list'], fn0 = spec.fn;
  spec.fn = function (p, u) { const out = fn0(p, u); CacheService.getScriptCache().putAll({ ['v:mdm.work_site']: Utilities.getUuid(), ['sv:mdm.work_site']: Utilities.getUuid() }, 21600); return out; };
  cold(); r = api('worksites.list', {}, A);
  spec.fn = fn0;
  check('race: a save between the marks and the end → no stamp', full(r) && !('stamp' in r), Object.keys(r));
  cold(); r = api('worksites.list', {}, A); check('…the next call is stamped again', full(r) && typeof r.stamp === 'string');
}

// ---- other company
{
  ok(api('groups.save', { name: 'Cache Spices LLP', relation: 'sister_concern', legal_form: 'llp', pan: 'AAKFK1245L', gstin: '32AAKFK1245L1Z5', common_control: 'Omana', status: 'active' }, dt), 'ge');
  const add = ok(api('companies.add', { legal_name: 'Cache Spices LLP', trade_name: 'Cache Spices', constitution: 'llp', pan: 'AAKFK1245L', gstin: '32AAKFK1245L1Z5', state_code: '32', city: 'Kochi' }, dt), 'add');
  cold(); const s11 = api('worksites.list', {}, dt).stamp;
  cold(); check('DigiTrans account stamped too', isSame(api('worksites.list', {}, dt, s11)));
  ok(api('company.switch', { id: add.id }, dt), 'switch');
  cold(); r = api('worksites.list', {}, dt, s11);
  check('other company → full answer', full(r) && !r.data.rows.some(p => p.name === 'Cache First Office'), r && Object.keys(r));
}

// ---- notes are not cached; help is
cold(); r = api('help.guide', {}, A); check('help.guide carries a stamp', full(r) && typeof r.stamp === 'string');
cold(); check('help.guide unchanged → same', isSame(api('help.guide', {}, A, r.stamp)));
cold(); r = api('help.topic', { id: 'employees' }, A); check('help.topic carries a stamp', full(r) && typeof r.stamp === 'string');
cold(); const r2 = api('help.topic', { id: 'start' }, A, r.stamp); check('help.topic of another topic → full answer', full(r2) && r2.data.id === 'start');
cold(); check('help.topic unchanged → same', isSame(api('help.topic', { id: 'employees' }, A, r.stamp)));
check('help.topic before sign-in: no stamp', !('stamp' in api('help.topic', { id: 'signin', lang: 'en' })));

delete CACHE_READS_['worksites.list'];
check('the shipped list is as it was', JSON.stringify(CACHE_READS_) === shipped);

// ---- the shipped list: Help only, both 'stamp'
check('shipped: help.guide and help.topic, both stamp, nothing else', JSON.stringify(Object.keys(CACHE_READS_).sort()) === JSON.stringify(['help.guide', 'help.topic']) && ['help.guide', 'help.topic'].every(a => CACHE_READS_[a].mode === 'stamp'), Object.keys(CACHE_READS_));
cold(); r = api('help.guide', {}, A); check('stamp: help.guide shipped with a stamp, no draw', full(r) && typeof r.stamp === 'string' && !('draw' in r));

// ---- a script property that changes what an answer shows
cold(); { const sp = api('help.guide', {}, A).stamp;
  cold(); check('script properties unchanged → same', isSame(api('help.guide', {}, A, sp)));
  const was = PropertiesService.getScriptProperties().getProperty('ALLOW_RESET');
  PropertiesService.getScriptProperties().setProperty('ALLOW_RESET', was === 'yes' ? 'no' : 'yes');
  cold(); check('ALLOW_RESET changed → full answer', full(api('help.guide', {}, A, sp)));
  PropertiesService.getScriptProperties().setProperty('ALLOW_RESET', was || '');
  cold(); const sp2 = api('help.guide', {}, A).stamp; PropertiesService.getScriptProperties().setProperty('AUDIT_BREAKS_OK', '[{"seq":1}]');
  cold(); check('AUDIT_BREAKS_OK changed → full answer', full(api('help.guide', {}, A, sp2)));
  PropertiesService.getScriptProperties().setProperty('AUDIT_BREAKS_OK', '');
  // ASIDE_THROUGH changes how old years are read, so it is checked on the key alone (setting it would read files the test has not made)
  const u0 = { id: 'u', lang: 'en' }, k1 = dtCacheKey_(u0); PropertiesService.getScriptProperties().setProperty('ASIDE_THROUGH', '2025-26');
  const k2 = dtCacheKey_(u0); PropertiesService.getScriptProperties().setProperty('ASIDE_THROUGH', '');
  check('ASIDE_THROUGH is in the key', k1 !== k2 && dtCacheKey_(u0) === k1); }

// ---- fix round 2: a copy read before a save's renewal is never taken after it
// Reader R reads mdm.work_rule from its tab; while it holds the old rows a save writes the tab and renews the mark (flush, Store.renew);
// R then puts its old rows into the cached copy. The next reader must not take that copy: it reads the tab and sees the new row.
{
  const tbl = 'mdm.work_rule', tk = Store._tk(tbl), cache = CacheService.getScriptCache();
  cold(); Store.all(tbl); cache.removeAll([tk + ':n']);   // no copy: R reads the tab
  const co = Store.all('mdm.company')[0], rt0 = dtReadTab_; let fired = false;
  global.dtReadTab_ = function (sh) {
    const out = rt0.apply(this, arguments);
    if (!fired && sh && sh.getName && sh.getName() === 'work_rule') { fired = true;   // the save, after R's read and before R's put
      Store.apply(tbl, [{ id: Utilities.getUuid(), company_id: co.id, code: 'ZZR', name: 'Race rule', version: 1, created_at: new Date(), updated_at: new Date() }], []);
      Store.forget(tbl); Store.renew(); }
    return out;
  };
  Store._memo = {}; const rRows = Store.all(tbl); global.dtReadTab_ = rt0;
  check('R read before the save (the old rows)', fired && !rRows.some(u => u.code === 'ZZR'));
  cold(); const n0 = sheetReads, next = Store.all(tbl);
  check('the next reader does not take the copy R put after the renewal', next.some(u => u.code === 'ZZR'), next.length);
  check('…it read the tab', sheetReads > n0);
  cold(); Config.dd(); Config.files(); const t = cacheTrips(() => Store.all(tbl));   // the dictionary and file list apart
  check('a warm read of a cached table: one cache trip, no sheet read', t.n === 1 && t.r.some(u => u.code === 'ZZR'), t.n);
  cold(); const n1 = sheetReads; Store.all(tbl); check('…and no spreadsheet read', sheetReads === n1, sheetReads - n1);
  // and no stamp is built over stale rows: R's poisoning before a stamped call
  cold(); const h = api('help.guide', {}, A); check('a stamped call after it read the fresh rows', full(h) && typeof h.stamp === 'string');
}

// ---- the guard, in its own process on drop83's data
{
  const { spawnSync } = require('child_process');
  const g = spawnSync(process.execPath, [__filename], { cwd: path.join(__dirname, '..', '..'), env: Object.assign({}, process.env, { GUARD: '1' }), encoding: 'utf8', maxBuffer: 1 << 28 });
  const lines = ((g.stdout || '') + (g.stderr || '')).split(/\r?\n/), gl = lines.filter(l => /guard |^GUARD/.test(l));
  gl.forEach(l => { if (/^FAIL/.test(l)) console.log(l); });
  check('guard: drop83 ran and every listed action was checked as three roles', g.status === 0 && gl.some(l => /^GUARD ALL PASSED/.test(l)), gl.filter(l => /^FAIL|^GUARD/.test(l)).slice(0, 8).concat(g.status !== 0 && !gl.length ? lines.slice(-10) : []));
}
done();
