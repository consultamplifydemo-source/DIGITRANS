/**
 * Scenario engine: runs the steps of a business scenario through api(), exactly as people's screens do, for the scenario runner
 * (tests/scenarios/run.js), in the simulator or in a test copy through `clasp run`. It never touches a sheet itself.
 * Guarded: only with script property ALLOW_SCENARIOS = yes, and never on the demo (except inside the simulator, DT_SIM_).
 *
 * batch = { steps: [{ id, as, do, with, keep }], base, from, vars, tokens } (steps from number base on; run from number from). `as` is a login or `dt` (the DigiTrans account); the engine
 * signs people in itself (a session as Auth.signIn makes, logged "Signed in by the scenario runner"). `do` is an api() action or a
 * read: @row {table, id}, @stock {itemId}, @ledger {key}, @count {table, field, value}, @integrity. In `with`, "$name" is the value
 * an earlier step kept and "${name}" is put inside a longer text; `keep: { name: 'a.b.0.c' }` with filters `list[k=v].id`.
 * Returns JSON: { ok, results: [{ i, id, ok, errors, kept, txIds, audit: [{table, record, action}], ms }], vars, tokens, next }.
 */
var SCENARIO_STOP_MS_ = 240000;

function scenarioRun(batch) {
  var out = function (o) { return JSON.stringify(o); };
  if (dtProps_().getProperty('ALLOW_SCENARIOS') !== 'yes') return out({ ok: false, error: 'Scenarios are not allowed here: set script property ALLOW_SCENARIOS = yes in a test copy.' });
  if (dtClient_() === DT.CLIENT && typeof DT_SIM_ === 'undefined') return out({ ok: false, error: 'Scenarios never run on the demo.' });
  batch = typeof batch === 'string' ? JSON.parse(batch) : (batch || {});
  var steps = batch.steps || [], vars = batch.vars || {}, tokens = batch.tokens || {}, started = Date.now(), results = [], next = null;
  var base = Number(batch.base || 0);   // steps may be a slice of the scenario starting at step number base
  for (var i = Number(batch.from || 0); i < base + steps.length; i++) {
    if (Date.now() - started > SCENARIO_STOP_MS_) { next = i; break; }
    var s = steps[i - base], t0 = Date.now(), res = { i: i, id: s.id || '', ok: false, errors: [], kept: {}, txIds: [], audit: [], ms: 0 };
    try {
      var tok = scToken_(s.as || 'dt', tokens);   // signing in is not part of the step's own saves
      Tx.trace = [];
      var payload = scResolve_(s['with'] || {}, vars), ans;
      if (String(s['do']).charAt(0) === '@') ans = { ok: true, data: scRead_(s['do'], payload, tok) };
      else ans = api(s['do'], payload, tok);
      res.ok = !!(ans && ans.ok);
      if (!res.ok) res.errors = (ans && ans.errors) || [{ message: 'No answer' }];
      else Object.keys(s.keep || {}).forEach(function (k) { var v = scPath_(ans.data, scResolve_(s.keep[k], vars)); res.kept[k] = v; vars[k] = v; });
    } catch (e) { res.ok = false; res.errors = [{ message: String(e && e.message || e) }]; }
    res.txIds = (Tx.trace || []).slice(); Tx.trace = null; res.ms = Date.now() - t0;
    results.push(res);
    if (!res.ok && !s.mayFail) { next = i; break; }
  }
  scAudit_(results);
  return out({ ok: true, results: results, vars: vars, tokens: tokens, next: next });
}

/** A session for a login, made once a batch run and kept in tokens; a person who must change their PIN gets a random one. */
function scToken_(login, tokens) {
  if (tokens[login] && Auth.user(tokens[login])) return tokens[login];
  Store.scope(null);
  var u = login === 'dt' ? Store.find('mdm.user', function (x) { return dtBool_(x.is_protected); })[0] : Auth.find(login).user;
  if (!u || u.status !== 'active') throw new Error('No active user ' + login);
  var co = Auth.pick(u, '') || {};
  var who = { id: u.id, companyId: co.id || '', branchId: u.default_branch_id || u.branch_id, modules: { CORE: true }, sessionRef: '', can: function () { return false; } };
  Tx.run('sign_in', who, function (tx) { tx.update('mdm.user', u.id, { last_login_at: new Date() }); tx.log('mdm.user', u.id, 'sign_in', 'Signed in by the scenario runner'); });
  var token = dtRandomToken_();
  Tx._raw('cfg.session', [{ token_hash: Auth._h(token), user_id: u.id, started_at: new Date(), last_seen_at: new Date(), method: 'pin', signed_in_as: 'login', in_company_id: co.id || '' }]);
  CacheService.getScriptCache().put('s:' + Auth._h(token), JSON.stringify({ u: u.id, t: Date.now(), w: Date.now(), c: co.id || '' }), 21600);
  if (dtBool_(u.must_change_secret)) {
    var pin = String(200000 + Math.floor(Math.random() * 700000)), r = api('auth.changeSecret', { secret: pin, confirm: pin }, token);
    if (!r.ok) throw new Error('Could not set a PIN for ' + login + ': ' + JSON.stringify(r.errors));
  }
  tokens[login] = token;
  return token;
}

/** "$name" → the kept value; "${name}" inside a text → put in; anything else as it is. */
function scResolve_(v, vars) {
  if (typeof v === 'string') {
    var m = /^\$(\w+)$/.exec(v);
    if (m) { if (!(m[1] in vars)) throw new Error('unknown value $' + m[1]); return vars[m[1]]; }
    return v.replace(/\$\{(\w+)\}/g, function (all, k) { if (!(k in vars)) throw new Error('unknown value $' + k); return String(vars[k]); });
  }
  if (Array.isArray(v)) return v.map(function (x) { return scResolve_(x, vars); });
  if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = scResolve_(v[k], vars); }); return o; }
  return v;
}

/** 'a.b.0.c' and 'list[k=v].id' (the first row whose k is v); k may be a path itself ('order.no'), and '[a=1&b=2]' needs both. */
function scPath_(obj, path) {
  var re = /\[([^\]]*)\]|([^.[\]]+)/g, m, cur = obj;
  while ((m = re.exec(path)) && cur != null) {
    if (m[2] !== undefined) { cur = cur[m[2]]; continue; }
    var conds = m[1].split('&').map(function (c) { var i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; });
    cur = (Array.isArray(cur) ? cur : []).filter(function (x) { return x && conds.every(function (c) { var v = scPath_(x, c[0]); return v !== null && String(v) === c[1]; }); })[0];
  }
  return cur === undefined ? null : cur;
}

/** Reads for checking figures; they write nothing. */
function scRead_(what, p, tok) {
  var user = Auth.user(tok); if (!user) throw new Error('Not signed in');
  var r2 = function (n) { return Math.round(n * 100) / 100; };
  var ledger = function (key) { var id = Config.setting(user.companyId, key, ''); return r2(Store.find('fin.journal_line', function (l) { return l.ledger_id === id; }).reduce(function (s, l) { return s + dtNum_(l.debit) - dtNum_(l.credit); }, 0)); };
  if (what === '@row') return dtJsonSafe_(Store.get(p.table, p.id));
  if (what === '@count') return { count: Store.find(p.table, function (x) { return String(x[p.field]) === String(p.value); }).length };
  if (what === '@ledger') return { balance: ledger(p.key) };
  if (what === '@stock') {
    var b = Store.find('purchase.stock_balance', function (x) { return x.item_id === p.itemId; });
    return { qty: b.reduce(function (s, x) { return s + dtNum_(x.on_hand); }, 0), value: r2(b.reduce(function (s, x) { return s + dtNum_(x.value); }, 0)) };
  }
  if (what === '@integrity') {
    var chk = dtIntegrityCheck_(user) || {}, books = r2(Store.all('fin.journal_line').reduce(function (s, l) { return s + dtNum_(l.debit) - dtNum_(l.credit); }, 0));
    var sv = r2(Store.all('purchase.stock_balance').reduce(function (s, x) { return s + dtNum_(x.value); }, 0));
    return { problems: chk.first || [], booksDiff: books, stockDiff: r2(ledger('ledger.stock') - sv) };
  }
  throw new Error('Unknown read ' + what);
}

/** The edit-log rows of each step's saves, read once for the batch. */
function scAudit_(results) {
  var want = {}; results.forEach(function (r) { r.txIds.forEach(function (t) { want[t] = r; }); });
  if (!Object.keys(want).length) return;
  Store._memo = {};
  Store.acrossCompanies(function () { return Store.all('wf.audit_log'); }).forEach(function (a) {
    var r = want[a.tx_ref]; if (r) r.audit.push({ table: a.schema_table, record: a.record_id, action: a.action });
  });
}
