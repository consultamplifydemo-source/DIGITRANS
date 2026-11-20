/**
 * DigiTrans core library: configuration, store, rules, transactions, edit log, sessions, permissions.
 * Every page call goes through api(). Only Store touches spreadsheets.
 */

// ---------------------------------------------------------------- cache
var Cache_ = {
  put: function (key, obj, secs) {
    var c = CacheService.getScriptCache(), s = JSON.stringify(obj), n = Math.ceil(s.length / 90000), map = {};
    for (var i = 0; i < n; i++) map[key + ':' + i] = s.substr(i * 90000, 90000);
    map[key + ':n'] = String(n);
    c.putAll(map, secs || 21600);
  },
  get: function (key) {
    var c = CacheService.getScriptCache(), n = c.get(key + ':n');
    if (!n) return null;
    var keys = []; for (var i = 0; i < Number(n); i++) keys.push(key + ':' + i);
    var got = c.getAll(keys), s = '';
    for (var j = 0; j < keys.length; j++) { if (got[keys[j]] == null) return null; s += got[keys[j]]; }
    return JSON.parse(s);
  },
  drop: function (key) { CacheService.getScriptCache().remove(key + ':n'); }
};

// ---------------------------------------------------------------- config
var Config = {
  _ss: {}, _dd: null, _files: null,
  configSS: function () { return Config.open(dtProps_().getProperty('CONFIG_ID')); },
  open: function (id) { if (!Config._ss[id]) Config._ss[id] = SpreadsheetApp.openById(id); return Config._ss[id]; },
  dd: function () {
    if (Config._dd) return Config._dd;
    var ddKey = 'dd' + (DT.DD_VERSION || '');   // a new dictionary version skips the old cached copy
    var d = Cache_.get(ddKey);
    if (!d) {
      var ss = Config.configSS();
      var t = dtReadTab_(ss.getSheetByName('dd_table')).rows, c = dtReadTab_(ss.getSheetByName('dd_column')).rows;
      d = { tables: {}, };
      t.forEach(function (x) {
        d.tables[x.schema + '.' + x.table] = { schema: x.schema, table: x.table, label: x.label, owner: x.owner_dept, module: x.module,
          split: x.split, numbering: x.numbering, rowFilter: x.row_filter, cache: dtBool_(x.cache), unique: String(x.unique_with || ''), cols: [] };
      });
      c.sort(function (a, b) { return a.pos - b.pos; }).forEach(function (x) {
        var tb = d.tables[x.schema + '.' + x.table]; if (!tb) return;
        tb.cols.push({ n: x.column, t: String(x.type), r: dtBool_(x.required), ref: String(x.ref || ''), ch: String(x.choices || ''),
          m: x.module, fo: String(x.field_owner || ''), s: String(x.sensitive || ''), c: dtBool_(x.computed), std: dtBool_(x.standard), later: dtBool_(x.later_phase_ref) });
      });
      Cache_.put(ddKey, d);
    }
    Config._dd = d; return d;
  },
  table: function (full) { var t = Config.dd().tables[full]; if (!t) throw new Error('Unknown table ' + full); return t; },
  files: function () {
    if (Config._files) return Config._files;
    var f = Cache_.get('files');
    if (!f) { f = {}; dtReadTab_(Config.configSS().getSheetByName('files')).rows.forEach(function (r) { f[r.schema + '|' + (r.fiscal_year || '')] = r.spreadsheet_id; }); Cache_.put('files', f); }
    Config._files = f; return f;
  },
  ssFor: function (full, fy) {
    var t = Config.table(full);
    if (t.schema === 'cfg') return Config.configSS();
    var key = t.schema + '|' + (t.split === 'fy' ? (fy || dtFyLabel_()) : '');
    var id = Config.files()[key];
    if (!id) throw new Error('No file for ' + key + '. Run the year roll or setup.');
    return Config.open(id);
  },
  setting: function (companyId, key, dflt) {
    var r = Store.find('cfg.settings', function (x) { return x.key === key && (!companyId || x.company_id === companyId); })[0];
    if (r && r.next_effective_from && typeof dtDay_ === 'function' && dtDay_(r.next_effective_from) <= dtDay_()) return r.next_value;   // a change dated today or earlier is already in force
    return r ? r.value : dflt;
  }
};

// ---------------------------------------------------------------- store
var Store = {
  _memo: {},
  _sheet: function (full) { return Config.ssFor(full).getSheetByName(Config.table(full).table); },
  all: function (full, withDeleted) {
    if (!Store._memo[full]) {
      var t = Config.table(full), useCache = t.cache, rows = useCache ? Cache_.get('t' + (DT.DD_VERSION || '') + ':' + full) : null;
      if (!rows) { rows = dtReadTab_(Store._sheet(full)).rows; if (useCache) Cache_.put('t' + (DT.DD_VERSION || '') + ':' + full, rows); }
      Store._memo[full] = rows;
    }
    return withDeleted ? Store._memo[full] : Store._memo[full].filter(function (r) { return !r.deleted_at; });
  },
  /** A row by id; an archived row is found too (marked _archived, read-only) so old documents still open. */
  get: function (full, id) {
    var r = Store.all(full, true).filter(function (x) { return x.id === id; })[0];
    if (r) return r;
    return id && typeof Archive !== 'undefined' ? Archive.get(full, id) : null;
  },
  /** Live rows plus archived ones (for lists with "Archived" ticked and for opening archived documents). */
  findAny: function (full, fn, withArchive) {
    var live = Store.find(full, fn);
    return withArchive && typeof Archive !== 'undefined' ? live.concat(Archive.find(full, fn)) : live;
  },
  find: function (full, fn) {
    var live = Store.all(full).filter(fn);
    return Store._withArchive && typeof Archive !== 'undefined' ? live.concat(Archive.find(full, fn)) : live;
  },
  /** Run a read with archived rows included in every Store.find (they carry _archived and cannot be updated). */
  withArchive: function (fn) { var was = Store._withArchive; Store._withArchive = true; try { return fn(); } finally { Store._withArchive = was; } },
  forget: function (full) { delete Store._memo[full]; Cache_.drop('t' + (DT.DD_VERSION || '') + ':' + full); },
  /** Apply buffered writes for one table: inserts appended, updates written at their row. */
  apply: function (full, inserts, updates) {
    var sh = Store._sheet(full), t = Config.table(full), header = t.cols.map(function (c) { return c.n; });
    if (updates.length) {
      var current = dtReadTab_(sh).rows, at = {};
      current.forEach(function (r) { at[r.id] = r._row; });
      updates.forEach(function (u) {
        var rowNo = at[u.id]; if (!rowNo) throw new Error('Row vanished: ' + full + ' ' + u.id);
        sh.getRange(rowNo, 1, 1, header.length).setValues([header.map(function (h) { return Store._cell(u.row[h]); })]);
      });
    }
    if (inserts.length) {
      var start = sh.getLastRow() + 1, need = start + inserts.length - 1 - sh.getMaxRows();
      if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 200);
      sh.getRange(start, 1, inserts.length, header.length).setValues(inserts.map(function (o) { return header.map(function (h) { return Store._cell(o[h]); }); }));
    }
    Store.forget(full);
  },
  _cell: function (v) {
    if (v === undefined || v === null) return '';
    if (Array.isArray(v) || (typeof v === 'object' && !(v instanceof Date))) return JSON.stringify(v);
    return v;
  }
};

// ---------------------------------------------------------------- modules and permissions
var Modules = {
  on: function (companyId) {
    var out = {};
    Store.find('cfg.module_switch', function (r) { return r.company_id === companyId; }).forEach(function (r) { out[r.module_code] = dtBool_(r.is_on); });
    out.CORE = true;
    return out;
  }
};

// ---------------------------------------------------------------- rules
var Rules = {
  FIELD_PERM: {
    'mdm.customer': { credit_limit: 'credit', payment_term_id: 'credit', credit_status: 'credit', receivable_ledger_id: 'credit', tcs_applicable: 'credit' },
    'mdm.vendor': { payment_term_id: 'accounts', payable_ledger_id: 'accounts', tds_section: 'accounts' },
    'mdm.item': { hsn_sac: 'tax', tax_code_id: 'tax', tax_status: 'tax', tax_verified_by: 'tax', tax_verified_on: 'tax',
      valuation_method: 'accounts', inventory_ledger_id: 'accounts', cogs_ledger_id: 'accounts', income_ledger_id: 'accounts', expense_ledger_id: 'accounts', floor_price: 'floor_price' }
  },
  /** Returns a list of {field, code, message}. row is the full new row; before is the old row or null. */
  check: function (full, row, before, user, modulesOn, pending) {
    var t = Config.table(full), errs = [];
    var colIdx = {}; t.cols.forEach(function (c) { colIdx[c.n] = c; });
    t.cols.forEach(function (c) {
      if (c.std || c.c) return;
      var v = row[c.n], empty = v === '' || v === null || v === undefined;
      var active = modulesOn[c.m] !== false;
      if (!active) { row[c.n] = before ? before[c.n] : ''; return; }  // fields of a switched-off module keep their old value
      if (empty) { if (c.r) errs.push({ field: c.n, code: 'required', message: 'msg.required' }); return; }
      if (c.s === 'encrypt') return;
      if (/^numeric|integer|smallint|bigint/.test(c.t) && isNaN(Number(v))) errs.push({ field: c.n, code: 'number', message: 'Enter a number' });
      var m = /\((\d+)\)/.exec(c.t);
      if (m && /^(char|varchar)/.test(c.t) && String(v).length > Number(m[1])) errs.push({ field: c.n, code: 'length', message: 'Too long (max ' + m[1] + ')' });
      if (c.ch) {
        var list = c.ch.split(',').map(function (s) { return s.trim(); });
        if (list.indexOf(String(v)) < 0) errs.push({ field: c.n, code: 'choice', message: 'Pick one of the listed values' });
      }
      if (c.ref && c.ref.charAt(0) !== '@' && !c.later && /uuid/.test(c.t)) {
        var ids = c.t === 'uuid[]' ? (Array.isArray(v) ? v : JSON.parse(v || '[]')) : [v];
        var target = c.ref === 'mdm.customer' || c.ref === 'mdm.vendor' ? null : c.ref;
        if (target) ids.forEach(function (id) { var hit = Store.get(target, id) || (pending && pending(target, id)); if (!hit || hit.deleted_at) errs.push({ field: c.n, code: 'ref', message: 'Not found' }); });
      }
      if (c.fo && before && before[c.n] !== v && Rules.FIELD_PERM[full] && Rules.FIELD_PERM[full][c.n]) {
        var p = full + '.' + Rules.FIELD_PERM[full][c.n] + '.edit';
        if (!user.can(p)) errs.push({ field: c.n, code: 'field_owner', message: 'msg.no_access' });
      }
    });
    if (t.unique) {
      var keys = t.unique.split(',');
      var clash = Store.find(full, function (r) { return r.id !== row.id && keys.every(function (k) { return String(r[k]) === String(row[k]); }); });
      if (clash.length && keys.every(function (k) { return row[k] !== '' && row[k] !== undefined; })) errs.push({ field: keys[keys.length - 1], code: 'unique', message: 'Already exists' });
    }
    return errs;
  }
};

// ---------------------------------------------------------------- transactions and edit log
var Tx = {
  /** fn(tx) adds writes with tx.insert / tx.update; everything is written under one lock with the edit log. */
  run: function (name, user, fn) {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) throw new DtError('busy', 'msg.busy');
    try {
      Store._memo = {}; if (typeof Archive !== 'undefined') Archive._memo = {};
      var tx = { id: Utilities.getUuid(), name: name, ins: {}, upd: {}, audit: [], errors: [] };
      tx.pending = function (full, id) { return (tx.ins[full] || []).filter(function (o) { return o.id === id; })[0] || null; };
      tx.insert = function (full, obj) {
        var t = Config.table(full), now = new Date();
        obj.id = obj.id || Utilities.getUuid();
        if (t.cols.some(function (c) { return c.n === 'company_id'; }) && !('company_id' in obj) && user) obj.company_id = user.companyId;
        if (t.cols.some(function (c) { return c.n === 'branch_id'; }) && !('branch_id' in obj) && user) obj.branch_id = user.branchId;
        obj.version = 1; obj.created_by = user ? user.id : ''; obj.updated_by = obj.created_by;
        obj.created_at = now; obj.updated_at = now; obj.tx_id = tx.id;
        var e = Rules.check(full, obj, null, user, user ? user.modules : { CORE: true }, tx.pending);
        if (e.length) { tx.errors = tx.errors.concat(e); return obj; }
        (tx.ins[full] = tx.ins[full] || []).push(obj);
        tx.audit.push({ table: full, id: obj.id, action: 'insert', before: null, after: Tx._loggable(full, obj) });
        return obj;
      };
      tx.update = function (full, id, changes, expectVersion) {
        // a row inserted earlier in this save: change the pending insert itself
        var ins = tx.pending(full, id);
        if (ins) { Object.keys(changes).forEach(function (k) { if (['id', 'version', 'created_by', 'created_at', 'tx_id'].indexOf(k) < 0) ins[k] = changes[k]; }); return ins; }
        // a row already changed earlier in this save: build on that change
        var prior = (tx.upd[full] || []).filter(function (u) { return u.id === id; })[0];
        var before = prior ? prior.row : Store.get(full, id);
        if (!before) throw new DtError('not_found', 'Not found');
        if (before._archived) throw new DtError('archived', 'This record is in the archive. Bring it back first.');
        if (!prior && expectVersion !== undefined && expectVersion !== null && expectVersion !== '' && Number(expectVersion) !== Number(before.version)) throw new DtError('changed', 'msg.record_changed');
        var row = {}; Object.keys(before).forEach(function (k) { if (k !== '_row') row[k] = before[k]; });
        var diffB = {}, diffA = {};
        Object.keys(changes).forEach(function (k) {
          if (['id', 'created_by', 'created_at', 'version', 'tx_id'].indexOf(k) >= 0) return;
          if (String(before[k]) !== String(changes[k])) { diffB[k] = before[k]; diffA[k] = changes[k]; row[k] = changes[k]; }
        });
        if (!Object.keys(diffA).length) return row;
        row.version = prior ? before.version : Number(before.version || 0) + 1; row.updated_by = user ? user.id : ''; row.updated_at = new Date(); row.tx_id = tx.id;
        var e = Rules.check(full, row, before, user, user ? user.modules : { CORE: true }, tx.pending);
        if (e.length) { tx.errors = tx.errors.concat(e); return row; }
        if (prior) prior.row = row; else (tx.upd[full] = tx.upd[full] || []).push({ id: id, row: row });
        tx.audit.push({ table: full, id: id, action: changes.deleted_at ? 'delete' : 'update', before: Tx._loggable(full, diffB), after: Tx._loggable(full, diffA) });
        return row;
      };
      tx.log = function (table, id, action, reason) { tx.audit.push({ table: table, id: id, action: action, before: null, after: null, reason: reason || '' }); };
      var result = fn(tx);
      if (tx.errors.length) throw new DtError('invalid', 'invalid', tx.errors);
      var tables = Object.keys(tx.ins).concat(Object.keys(tx.upd)).filter(function (v, i, a) { return a.indexOf(v) === i; });
      if (!tables.length && !tx.audit.length) return result;
      // pending marker
      // the plan is a redo log: when it fits in one cell it carries every row, so an interrupted save can be finished by the recovery job
      var counts = tables.map(function (f) { return f + ':' + (tx.ins[f] || []).length + '+' + (tx.upd[f] || []).length; });
      var redo = {}; tables.forEach(function (f) { redo[f] = { ins: tx.ins[f] || [], upd: (tx.upd[f] || []).map(function (u) { return { id: u.id, row: u.row }; }) }; });
      var full = JSON.stringify({ counts: counts, redo: redo, audit: tx.audit });
      var plan = full.length <= DT.REDO_LIMIT ? full : JSON.stringify({ counts: counts });
      var logRow = { tx_id: tx.id, name: name, user_id: user ? user.id : '', plan: plan, status: 'pending', started_at: new Date() };
      Tx._raw('cfg.tx_log', [logRow]);
      var order = ['mdm', 'purchase', 'sales', 'fin', 'wf', 'cfg'];
      tables.sort(function (a, b) { return order.indexOf(a.split('.')[0]) - order.indexOf(b.split('.')[0]); });
      tables.forEach(function (f) { Store.apply(f, tx.ins[f] || [], tx.upd[f] || []); });
      Audit.append(tx, user);
      Tx._finish(tx.id, 'done');
      return result;
    } finally { lock.releaseLock(); }
  },
  _loggable: function (full, obj) {
    if (!obj) return null;
    var t = Config.table(full), out = {};
    Object.keys(obj).forEach(function (k) {
      if (k === '_row') return;
      var c = t.cols.filter(function (x) { return x.n === k; })[0];
      if (c && c.s === 'encrypt') out[k] = '***'; else if (c && !c.std) out[k] = obj[k] instanceof Date ? obj[k].toISOString() : obj[k];
    });
    return out;
  },
  _raw: function (full, objs) {
    var t = Config.table(full), now = new Date();
    objs.forEach(function (o) { o.id = o.id || Utilities.getUuid(); o.version = 1; o.created_at = now; o.updated_at = now; o.tx_id = o.tx_id || ''; });
    Store.apply(full, objs, []);
  },
  _finish: function (txId, status) {
    var r = Store.find('cfg.tx_log', function (x) { return x.tx_id === txId; })[0];
    if (!r) return;
    var row = {}; Object.keys(r).forEach(function (k) { if (k !== '_row') row[k] = r[k]; });
    row.status = status; row.finished_at = new Date(); row.version = Number(r.version) + 1;
    Store.apply('cfg.tx_log', [], [{ id: r.id, row: row }]);
  }
};

var Audit = {
  append: function (tx, user) {
    if (!tx.audit.length) return;
    var sh = Store._sheet('wf.audit_log'), last = sh.getLastRow(), seq = 0, prev = 'GENESIS';
    if (last > 1) {
      var header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
      var lr = sh.getRange(last, 1, 1, header.length).getValues()[0];
      seq = Number(lr[header.indexOf('seq')]); prev = lr[header.indexOf('row_hash')];
    }
    var now = new Date(), rows = tx.audit.map(function (a) {
      seq += 1;
      var o = { seq: seq, logged_at: now, user_id: user ? user.id : '', job_name: user ? '' : tx.name, session_ref: user ? user.sessionRef : '',
        schema_table: a.table, record_id: a.id, action: a.action, before: a.before ? JSON.stringify(a.before) : '', after: a.after ? JSON.stringify(a.after) : '',
        reason: a.reason || '', tx_ref: tx.id, prev_hash: prev };
      o.row_hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
        [o.seq, now.toISOString(), o.user_id, o.schema_table, o.record_id, o.action, o.before, o.after, o.reason, o.tx_ref, prev].join('|'), Utilities.Charset.UTF_8));
      prev = o.row_hash;
      if (user) o.company_id = user.companyId;
      o.id = Utilities.getUuid(); o.version = 1; o.created_by = o.user_id; o.updated_by = o.user_id; o.created_at = now; o.updated_at = now; o.tx_id = tx.id;
      return o;
    });
    Store.apply('wf.audit_log', rows, []);
  }
};

function DtError(code, message, errors) { this.code = code; this.message = message; this.errors = errors || []; }

// ---------------------------------------------------------------- sessions and users
var Auth = {
  signIn: function (login, secret, code) {
    login = String(login || '').trim().toLowerCase();
    var u = Store.find('mdm.user', function (x) { return String(x.login).toLowerCase() === login; })[0];
    var fail = function (msg) { return { ok: false, errors: [{ field: 'secret', code: 'sign_in', message: msg }] }; };
    if (!u || u.status !== 'active') { Utilities.sleep(800); return fail('msg.wrong_pin'); }
    if (u.access_expires_on && new Date(u.access_expires_on) < new Date()) return fail('msg.no_access');
    if (u.locked_until && new Date(u.locked_until) > new Date()) return fail('msg.login_locked');
    var ok = dtHashSecret_(String(secret || ''), u.secret_salt) === u.secret_hash;
    if (ok && dtBool_(u.mfa_enabled) && u.totp_secret && !Totp.verify(u.totp_secret, code)) return { ok: false, needCode: true, errors: [{ field: 'code', code: 'code', message: 'Enter the code from your authenticator app' }] };
    // a minimal user context so the edit log names who signed in (or tried to)
    var who = { id: u.id, companyId: u.company_id, branchId: u.default_branch_id || u.branch_id, modules: { CORE: true }, sessionRef: '', can: function () { return false; } };
    Tx.run(ok ? 'sign_in' : 'sign_in_failed', who, function (tx) {
      var fa = ok ? 0 : Number(u.failed_attempts || 0) + 1;
      var ch = { failed_attempts: fa };
      if (ok) ch.last_login_at = new Date();
      if (!ok && fa >= 5) { ch.locked_until = new Date(Date.now() + 15 * 60000); ch.failed_attempts = 0; }
      tx.update('mdm.user', u.id, ch);
      tx.log('mdm.user', u.id, ok ? 'sign_in' : 'sign_in_failed');
    });
    if (!ok) return fail(Number(u.failed_attempts || 0) + 1 >= 5 ? 'msg.login_locked' : 'msg.wrong_pin');
    var token = dtRandomToken_();
    Tx._raw('cfg.session', [{ token_hash: Auth._h(token), user_id: u.id, started_at: new Date(), last_seen_at: new Date() }]);
    CacheService.getScriptCache().put('s:' + Auth._h(token), JSON.stringify({ u: u.id, t: Date.now() }), 21600);
    return { ok: true, data: { token: token, mustChange: dtBool_(u.must_change_secret) } };
  },
  _h: function (token) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token, Utilities.Charset.UTF_8)); },
  /** Resolve a token to a user context, or throw. */
  user: function (token) {
    if (!token) throw new DtError('session', 'msg.session_ended');
    var key = 's:' + Auth._h(token), cache = CacheService.getScriptCache(), s = cache.get(key), sess;
    if (s) sess = JSON.parse(s);
    else {
      var row = Store.find('cfg.session', function (x) { return x.token_hash === Auth._h(token) && !x.ended_at; })[0];
      if (!row) throw new DtError('session', 'msg.session_ended');
      sess = { u: row.user_id, t: new Date(row.last_seen_at).getTime() };
    }
    var u = Store.get('mdm.user', sess.u);
    if (!u || u.status !== 'active' || u.deleted_at) throw new DtError('session', 'msg.session_ended');
    var company = Store.all('mdm.company')[0];
    var idle = Number(u.session_timeout_minutes || (company && company.default_session_timeout_minutes) || 30);
    if (Date.now() - sess.t > idle * 60000) { cache.remove(key); throw new DtError('session', 'msg.session_ended'); }
    sess.t = Date.now(); cache.put(key, JSON.stringify(sess), 21600);
    return Auth.context(u, company, Auth._h(token).slice(0, 12));
  },
  context: function (u, company, sessionRef) {
    var today = new Date();
    var roles = Store.find('mdm.user_role', function (r) {
      return r.user_id === u.id && (!r.valid_from || new Date(r.valid_from) <= today) && (!r.valid_to || new Date(r.valid_to) >= today);
    });
    var roleRows = roles.map(function (r) { return Store.get('mdm.role', r.role_id); }).filter(Boolean);
    var permById = {}; Store.all('mdm.permission').forEach(function (p) { permById[p.id] = p; });
    var codes = {};
    var roleIds = roleRows.map(function (r) { return r.id; });
    Store.find('mdm.role_permission', function (rp) { return roleIds.indexOf(rp.role_id) >= 0; }).forEach(function (rp) { var p = permById[rp.permission_id]; if (p) codes[p.code] = p.module; });
    Store.find('mdm.user_permission', function (x) { return x.user_id === u.id && (!x.valid_to || new Date(x.valid_to) >= today); }).forEach(function (x) {
      var p = permById[x.permission_id]; if (!p) return;
      if (x.effect === 'deny') delete codes[p.code]; else codes[p.code] = p.module;
    });
    var modules = Modules.on(company.id);
    var level = roleRows.map(function (r) { return r.authority_level; }).filter(Boolean).sort()[0] || 'L4';
    var roleCodes = roleRows.map(function (r) { return r.code; });
    return {
      id: u.id, name: u.display_name, login: u.login, lang: u.ui_language || 'en', companyId: company.id, companyName: company.trade_name || company.legal_name,
      branchId: u.default_branch_id || (Store.all('mdm.branch')[0] || {}).id, roles: roleCodes, level: level, modules: modules, sessionRef: sessionRef,
      isDigiTrans: dtBool_(u.is_protected) && roleCodes.indexOf('DT_SUPER') >= 0, mustChange: dtBool_(u.must_change_secret),
      perms: codes,
      can: function (code) { return !!codes[code] && modules[codes[code]] !== false; }
    };
  }
};

/** Time-based one-time codes (RFC 6238, 30 s, 6 digits) for the authenticator-app second step. */
var Totp = {
  verify: function (secretB32, code) {
    code = String(code || '').replace(/\s/g, '');
    if (!/^\d{6}$/.test(code)) return false;
    var key = Totp._b32(secretB32), t = Math.floor(Date.now() / 30000);
    for (var w = -1; w <= 1; w++) if (Totp._code(key, t + w) === code) return true;
    return false;
  },
  _code: function (key, counter) {
    var msg = []; for (var i = 7; i >= 0; i--) { msg[i] = counter & 255; counter = Math.floor(counter / 256); }
    msg = msg.map(function (b) { return b > 127 ? b - 256 : b; });
    var h = Utilities.computeHmacSignature(Utilities.MacAlgorithm.HMAC_SHA_1, msg, key).map(function (b) { return b & 255; });
    var o = h[19] & 15, bin = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
    return String(bin % 1000000).padStart(6, '0');
  },
  _b32: function (s) {
    var a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', bits = '', out = [];
    String(s).replace(/=+$/, '').toUpperCase().split('').forEach(function (ch) { var v = a.indexOf(ch); if (v >= 0) bits += v.toString(2).padStart(5, '0'); });
    for (var i = 0; i + 8 <= bits.length; i += 8) { var b = parseInt(bits.substr(i, 8), 2); out.push(b > 127 ? b - 256 : b); }
    return out;
  }
};
