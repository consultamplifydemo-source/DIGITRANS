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
  has: function (full) { return !!Config.dd().tables[full]; },   // Drop 12.1: is the table there yet (before setupAll has run)
  table: function (full) { var t = Config.dd().tables[full]; if (!t) throw new Error('Unknown table ' + full); return t; },
  files: function () {
    if (Config._files) return Config._files;
    var f = Cache_.get('files');
    if (!f) { f = {}; dtReadTab_(Config.configSS().getSheetByName('files')).rows.forEach(function (r) { f[r.schema + '|' + (r.fiscal_year || '')] = r.spreadsheet_id; }); Cache_.put('files', f); }
    Config._files = f; return f;
  },
  /** The year files of a schema, oldest first, up to this year. */
  yearKeys: function (schema) { var cur = dtFyLabel_(); return Object.keys(Config.files()).filter(function (k) { var m = /^(.+)\|(\d{4}-\d{2})$/.exec(k); return m && m[1] === schema && m[2] <= cur; }).sort(); },
  ssFor: function (full, fy) {
    var t = Config.table(full);
    if (t.schema === 'cfg') return Config.configSS();
    var key = t.schema + '|' + (t.split === 'fy' ? (fy || dtFyLabel_()) : '');
    var id = Config.files()[key];
    if (!id && t.split === 'fy' && !fy) { var ls = Config.yearKeys(t.schema); id = ls.length ? Config.files()[ls[ls.length - 1]] : ''; }   // Drop 10.8: until the new year's file is made, the last one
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
  /**
   * Drop 8.6.1: several group companies in one install. While a company is in scope (api() sets it from the session, the
   * nightly jobs once per company), every read of a table with company_id sees only that company's rows (and rows with no
   * company, kept for all). Tables in SHARED are kept for the whole group although they carry company_id.
   * No company in scope (set-up, group-wide jobs, Store.acrossCompanies) reads everything, as before.
   */
  _co: null,
  SHARED: { 'mdm.tax_code': true, 'mdm.business_category': true },
  scope: function (companyId) { Store._co = companyId || null; },
  acrossCompanies: function (fn) { var was = Store._co; Store._co = null; try { return fn(); } finally { Store._co = was; } },
  /** The visibility test for one table under the company in scope, or null when every row is visible. */
  _vis: function (full) {
    var co = Store._co; if (!co || Store.SHARED[full]) return null;
    return function (r) { return !r.company_id || r.company_id === co; };
  },
  /** Drop 10.8: the tabs of a table split by year, oldest first (notices of last year only through April). */
  _years: function (full) {
    var t = Config.table(full), keys = Config.yearKeys(t.schema), out = [];
    if (full === 'wf.notification' && new Date().getMonth() !== 3) keys = keys.slice(-1);
    var as = !Store._whole && typeof dtAside_ === 'function' ? dtAside_() : '';   // Drop 12.4: years set aside are read through what they carry forward
    if (as) { keys = keys.filter(function (k) { return k.split('|')[1] > as; }); var cf = ASIDE_TABLES_.indexOf(full) >= 0 ? dtAsideFile_(t.schema) : null, cs = cf && cf.getSheetByName(t.table); if (cs) out.push(cs); }
    keys.forEach(function (k) { var sh = Config.open(Config.files()[k]).getSheetByName(t.table); if (sh) out.push(sh); });
    return out;
  },
  /** Drop 12.4: run a read with the years set aside read from their own files. */
  _whole: false,
  withAside: function (fn) {
    if (Store._whole || typeof dtAside_ !== 'function' || !dtAside_()) return fn();
    var clear = function () { ASIDE_TABLES_.concat(['wf.audit_log', 'wf.notification']).forEach(function (f) { delete Store._memo[f]; delete Store._known[f]; }); };
    Store._whole = true; clear(); try { return fn(); } finally { Store._whole = false; clear(); }
  },
  /** A row of a year set aside, by id. */
  _old: null,
  _fromOld: function (full, id) {
    Store._old = Store._old || {};
    if (!Store._old[full]) { var m = Store._old[full] = {}, as = dtAside_(); dtAsideSheets_(full).forEach(function (x) { if (x.fy <= as) dtReadTab_(x.sh).rows.forEach(function (r) { m[r.id] = r; }); }); }
    var r = Store._old[full][id], v = Store._vis(full); return r && (!v || v(r)) ? r : null;
  },
  _sheet: function (full) { return Config.ssFor(full).getSheetByName(Config.table(full).table); },
  all: function (full, withDeleted) {
    if (!Store._memo[full]) {
      var t = Config.table(full), useCache = t.cache, rows = useCache ? Cache_.get('t' + (DT.DD_VERSION || '') + ':' + full) : null;
      if (!rows) { rows = t.split === 'fy' ? Store._years(full).reduce(function (a, sh) { return a.concat(dtReadTab_(sh).rows); }, []) : dtReadTab_(Store._sheet(full)).rows; if (useCache) Cache_.put('t' + (DT.DD_VERSION || '') + ':' + full, rows); }
      Store._memo[full] = rows;
    }
    var v = Store._vis(full);
    if (withDeleted) return v ? Store._memo[full].filter(v) : Store._memo[full];
    return Store._memo[full].filter(function (r) { return !r.deleted_at && (!v || v(r)); });
  },
  /** A row by id; an archived row is found too (marked _archived, read-only) so old documents still open. */
  get: function (full, id) {
    var k = Store._known[full]; if (k && k[id] && !Store._memo[full]) { var v0 = Store._vis(full); return !v0 || v0(k[id]) ? k[id] : null; }
    var r = Store.all(full, true).filter(function (x) { return x.id === id; })[0];
    if (r) return r;
    if (id && !Store._whole && typeof dtAside_ === 'function' && dtAside_() && ASIDE_TABLES_.indexOf(full) >= 0) { r = Store._fromOld(full, id); if (r) return r; }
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
  _known: {},
  /** The last n rows of a big table (attendance), without reading the whole tab. Rows found are known to Store.get and can be updated. */
  tail: function (full, n) {
    var sh = Store._sheet(full), last = sh.getLastRow(); if (last < 2) return [];
    var lc = sh.getLastColumn(), header = sh.getRange(1, 1, 1, lc).getValues()[0].map(String);
    var start = Math.max(2, last - n + 1), vals = sh.getRange(start, 1, last - start + 1, lc).getValues(), k = Store._known[full] = Store._known[full] || {};
    return vals.map(function (v, i) { var r = { _row: start + i }; header.forEach(function (h, j) { r[h] = v[j]; }); return r; })
      .filter(function (r) { if (!r.id) return false; k[r.id] = r; var v = Store._vis(full); return !r.deleted_at && (!v || v(r)); });
  },
  forget: function (full) { if (Store._old) delete Store._old[full]; delete Store._memo[full]; delete Store._known[full]; Cache_.drop('t' + (DT.DD_VERSION || '') + ':' + full); },
  /** Apply buffered writes for one table: inserts appended, updates written at their row. */
  apply: function (full, inserts, updates) {
    var sh = Store._sheet(full), t = Config.table(full), header = t.cols.map(function (c) { return c.n; });
    // Write by the tab's own header row, never by position: a version of the code whose dictionary is older or newer than
    // the tab (between setupAll and a redeploy) then writes each value under its own column, and a missing column stays blank.
    var lc = sh.getLastColumn(), own = lc ? sh.getRange(1, 1, 1, lc).getValues()[0].map(function (h) { return String(h).trim(); }) : [];
    if (own.length && own[0] === 'id') header = own;
    if (updates.length && t.split === 'fy') {   // Drop 10.8: each row in the file of the year it was entered
      var open = updates.slice(), carried = typeof dtAside_ === 'function' && dtAside_(), cw = carried && dtAsideFile_(t.schema), cv = cw && cw.getSheetByName(t.table), done = {};
      (cv && ASIDE_TABLES_.indexOf(full) >= 0 ? [cv] : []).concat(Store.withAside(function () { return Store._years(full); }).reverse()).forEach(function (ys) {
        if (!open.length) return;
        var rowOf = {}, hd = ys.getRange(1, 1, 1, ys.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
        dtReadTab_(ys).rows.forEach(function (r) { rowOf[r.id] = r._row; });
        open = open.filter(function (u) { if (!rowOf[u.id]) return true; ys.getRange(rowOf[u.id], 1, 1, hd.length).setValues([hd.map(function (h) { return Store._cell(u.row[h]); })]); done[u.id] = true; return ys === cv; });   // a row carried forward is also changed in its own year
      });
      open = open.filter(function (u) { return !done[u.id]; });
      if (open.length) throw new Error('Row vanished: ' + full + ' ' + open[0].id);
    } else if (updates.length) {
      var at = {}, known = updates.every(function (u) { return u.at && String(sh.getRange(u.at, 1).getValue()) === String(u.id); });
      if (known) updates.forEach(function (u) { at[u.id] = u.at; });   // rows read by Store.tail: write in place without reading the whole tab
      else dtReadTab_(sh).rows.forEach(function (r) { at[r.id] = r._row; });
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
  },
  /** {moduleCode: row} of modules hidden for one person, still in force today. */
  hiddenFor: function (userId) {
    var out = {}, today = new Date(); today.setHours(0, 0, 0, 0);
    try {   // before setupAll has made the tab there is nothing hidden this way yet
      Store.find('mdm.user_module', function (r) { return r.user_id === userId && r.effect === 'hide' && (!r.valid_to || new Date(r.valid_to) >= today); }).forEach(function (r) { out[r.module_code] = r; });
    } catch (e) {}
    return out;
  }
};

// ---------------------------------------------------------------- rules
var Rules = {
  /** Drop 8.6.2: references that point into another group company on purpose (a person's record where they came from or went). */
  CROSS_REFS: { 'mdm.employee.previous_employee_id': true, 'hr.separation.joined_employee_id': true, 'purchase.ic_bill.invoice_id': true, 'sales.sales_order.ic_po_id': true },
  FIELD_PERM: {
    'mdm.customer': { credit_limit: 'credit', credit_group_id: 'credit', payment_term_id: 'credit', credit_status: 'credit', receivable_ledger_id: 'credit', tcs_applicable: 'credit' },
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
        // a reference kept as it was may point into another group company (a person's default branch): look across the group
        var kept = (before && String(before[c.n]) === String(v)) || Rules.CROSS_REFS[full + '.' + c.n];
        if (target) ids.forEach(function (id) { var hit = Store.get(target, id) || (pending && pending(target, id)) || (kept && Store._co ? Store.acrossCompanies(function () { return Store.get(target, id); }) : null); if (!hit || hit.deleted_at) errs.push({ field: c.n, code: 'ref', message: 'Not found' }); });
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
      Store._memo = {}; Store._known = {}; if (typeof Archive !== 'undefined') Archive._memo = {};
      var tx = { id: Utilities.getUuid(), name: name, ins: {}, upd: {}, audit: [], errors: [] };
      tx.pending = function (full, id) { return (tx.ins[full] || []).filter(function (o) { return o.id === id; })[0] || null; };
      tx.insert = function (full, obj) {
        var t = Config.table(full), now = new Date();
        obj.id = obj.id || Utilities.getUuid();
        if (t.cols.some(function (c) { return c.n === 'company_id'; }) && !('company_id' in obj) && user) obj.company_id = user.companyId;
        if (t.cols.some(function (c) { return c.n === 'branch_id'; }) && !('branch_id' in obj) && user) obj.branch_id = user.branchId;
        obj.version = 1; obj.created_by = user ? user.id : ''; obj.updated_by = obj.created_by;
        obj.created_at = now; obj.updated_at = now; obj.tx_id = tx.id;
        if (typeof dtCapsRow_ === 'function') dtCapsRow_(full, obj);   // Drop 19.80: typed text starts with a capital (Caps.gs)
        var e = Rules.check(full, obj, null, user, user ? user.modules : { CORE: true }, tx.pending);
        if (e.length) { tx.errors = tx.errors.concat(e); return obj; }
        (tx.ins[full] = tx.ins[full] || []).push(obj);
        tx.audit.push({ table: full, id: obj.id, action: 'insert', before: null, after: Tx._loggable(full, obj) });
        return obj;
      };
      tx.update = function (full, id, changes, expectVersion) {
        if (typeof dtCapsRow_ === 'function') changes = dtCapsRow_(full, changes, true);   // Drop 19.80: a copy, the caller's object untouched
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
        if (prior) prior.row = row; else (tx.upd[full] = tx.upd[full] || []).push({ id: id, row: row, at: before._row || 0 });
        tx.audit.push({ table: full, id: id, action: changes.deleted_at ? 'delete' : 'update', before: Tx._loggable(full, diffB), after: Tx._loggable(full, diffA) });
        return row;
      };
      tx.log = function (table, id, action, reason) { tx.audit.push({ table: table, id: id, action: action, before: null, after: null, reason: reason || '' }); };
      var result = fn(tx);
      if (tx.errors.length) throw new DtError('invalid', 'invalid', tx.errors);
      if (Tx._dry) throw new DtError('dry_ok', 'Would be saved');   // a check run (Excel import): everything validated, nothing written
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
      if (Tx.trace) Tx.trace.push(tx.id);   // the scenario engine names each step's saves
      return result;
    } finally { lock.releaseLock(); }
  },
  _loggable: function (full, obj) {
    if (!obj) return null;
    var t = Config.table(full), out = {};
    Object.keys(obj).forEach(function (k) {
      if (k === '_row') return;
      var c = t.cols.filter(function (x) { return x.n === k; })[0];
      if (c && (c.s === 'encrypt' || (full === 'wf.message' && k === 'body') || (full === 'wf.conversation' && k === 'last_text'))) out[k] = '***'; else if (c && !c.std) out[k] = obj[k] instanceof Date ? obj[k].toISOString() : obj[k];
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
    // Drop 10.8: the chain runs on from the last year's file
    if (last < 2) { var ys = Store._years('wf.audit_log').filter(function (x) { return x.getLastRow() > 1; }); if (ys.length) { sh = ys[ys.length - 1]; last = sh.getLastRow(); } }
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
  /**
   * Drop 8: two ways in. The person types a mobile number, an email, their login or their employee ID, and either their
   * 6-digit PIN or their password (8+ characters). One failure count per person, whatever they typed: five wrong tries in
   * all lock the account for 15 minutes. A secret from before Drop 8 (secret_hash) still works until the person sets a new one.
   */
  signIn: function (login, secret, code) {
    var fail = function (msg) { return { ok: false, errors: [{ field: 'secret', code: 'sign_in', message: msg }] }; };
    var found = Auth.find(login), u = found.user;
    if (!u || u.status !== 'active') { Utilities.sleep(800); return fail('msg.wrong_pin'); }
    if (u.access_expires_on && new Date(u.access_expires_on) < new Date()) return fail('msg.no_access');
    var emp = u.employee_id ? Store.get('mdm.employee', u.employee_id) : null;
    if (emp && emp.status === 'exited') return fail('msg.no_access');
    if (u.locked_until && new Date(u.locked_until) > new Date()) return fail('msg.login_locked');
    var s = String(secret || ''), isPin = /^\d{6}$/.test(s), method = isPin ? 'pin' : 'password';
    var match = function (h, salt) { return !!h && !!salt && dtHashSecret_(s, salt) === h; };
    var ok = isPin ? match(u.pin_hash, u.pin_salt) : match(u.password_hash, u.password_salt);
    if (!ok && !(isPin ? u.pin_hash : u.password_hash) && match(u.secret_hash, u.secret_salt)) ok = true;   // a secret from before Drop 8
    if (ok && dtBool_(u.mfa_enabled) && u.totp_secret && !Totp.verify(u.totp_secret, code)) return { ok: false, needCode: true, errors: [{ field: 'code', code: 'code', message: 'Enter the code from your authenticator app' }] };
    // the company to work in: the one of the person's last session when they still may, else their first (Drop 8.6.1)
    var last = Store.find('cfg.session', function (x) { return x.user_id === u.id && x.in_company_id; }).sort(function (a, b) { return new Date(b.started_at) - new Date(a.started_at); })[0];
    var co = Auth.pick(u, last ? last.in_company_id : '') || {};
    // a minimal user context so the edit log names who signed in (or tried to)
    var who = { id: u.id, companyId: co.id || '', branchId: u.default_branch_id || u.branch_id, modules: { CORE: true }, sessionRef: '', can: function () { return false; } };
    Tx.run(ok ? 'sign_in' : 'sign_in_failed', who, function (tx) {
      var fa = ok ? 0 : Number(u.failed_attempts || 0) + 1;
      var ch = { failed_attempts: fa };
      if (ok) ch.last_login_at = new Date();
      if (!ok && fa >= 5) { ch.locked_until = new Date(Date.now() + 15 * 60000); ch.failed_attempts = 0; }
      tx.update('mdm.user', u.id, ch);
      tx.log('mdm.user', u.id, ok ? 'sign_in' : 'sign_in_failed', (ok ? 'Signed in' : 'Wrong ' + (isPin ? 'PIN' : 'password')) + ' · ' + found.as);
    });
    if (!ok) return fail(Number(u.failed_attempts || 0) + 1 >= 5 ? 'msg.login_locked' : 'msg.wrong_pin');
    var token = dtRandomToken_();
    Tx._raw('cfg.session', [{ token_hash: Auth._h(token), user_id: u.id, started_at: new Date(), last_seen_at: new Date(), method: method, signed_in_as: found.as, in_company_id: co.id || '' }]);
    CacheService.getScriptCache().put('s:' + Auth._h(token), JSON.stringify({ u: u.id, t: Date.now(), w: Date.now(), c: co.id || '' }), 21600);
    return { ok: true, data: { token: token, mustChange: dtBool_(u.must_change_secret), employee: !!u.employee_id, hasPin: !!(u.pin_hash || (u.secret_hash && u.auth_method === 'pin')), hasPassword: !!(u.password_hash || (u.secret_hash && u.auth_method === 'password')) } };
  },
  /**
   * Drop 8.6.1: the group companies a person may work in: where they hold a current role. A role kept for every company
   * (no company on it: the DigiTrans account, roles given before 8.6.1 in a one-company install) counts for all. A person
   * with no role yet works in the company of their employee record, else the first company.
   */
  companies: function (u) {
    var all = Store.acrossCompanies(function () { return Store.all('mdm.company'); }), ids = {}, any = false, today = new Date();
    if (dtBool_(u.is_protected)) return all;
    Store.acrossCompanies(function () {
      Store.find('mdm.user_role', function (r) { return r.user_id === u.id && dtRoleCurrent_(r, today); }).forEach(function (r) { any = true; if (r.company_id) ids[r.company_id] = true; else ids['*'] = true; });
    });
    if (ids['*']) return all;
    if (!any) {
      var emp = u.employee_id ? Store.acrossCompanies(function () { return Store.get('mdm.employee', u.employee_id); }) : null;
      var own = all.filter(function (c) { return emp && c.id === emp.company_id; });
      return own.length ? own : all.slice(0, 1);
    }
    return all.filter(function (c) { return ids[c.id]; });
  },
  /** The company to work in: the one wanted when the person may work there, else their first. */
  pick: function (u, wantedId) { var cs = Auth.companies(u); return cs.filter(function (c) { return c.id === wantedId; })[0] || cs[0] || null; },
  /** Move the session to another group company the person may work in (the header's Switch company). */
  switchTo: function (token, user, companyId) {
    var u = Store.get('mdm.user', user.id), c = Auth.companies(u).filter(function (x) { return x.id === companyId; })[0];
    if (!c) throw new DtError('no_access', 'msg.no_access');
    var th = Auth._h(token), cache = CacheService.getScriptCache(), s = cache.get('s:' + th), sess = s ? JSON.parse(s) : { u: u.id, t: Date.now(), w: Date.now() };
    sess.c = c.id; cache.put('s:' + th, JSON.stringify(sess), 21600);
    var row = Store.acrossCompanies(function () { return Store.find('cfg.session', function (x) { return x.token_hash === th && !x.ended_at; })[0]; });
    if (row) { var r = {}; Object.keys(row).forEach(function (k) { if (k !== '_row') r[k] = row[k]; }); r.in_company_id = c.id; r.last_seen_at = new Date(); Store.apply('cfg.session', [], [{ id: row.id, row: r }]); }
    Store.scope(c.id);
    var ctx = Auth.context(u, c, user.sessionRef);
    Tx.run('company_switch', ctx, function (tx) { tx.log('mdm.company', c.id, 'switch', 'Now working in ' + (c.trade_name || c.legal_name)); });
    return ctx;
  },
  /** Who is signing in: {user, as} — login (as stored), email, employee ID, or the last 10 digits of a mobile number. Ambiguous → nobody. */
  find: function (login) {
    var raw = String(login || '').trim(), low = raw.toLowerCase(), users = Store.all('mdm.user');
    var digits = function (x) { return String(x || '').replace(/\D/g, ''); };
    if (!raw) return { user: null };
    var u = users.filter(function (x) { return String(x.login).toLowerCase() === low; });
    if (u.length === 1) return { user: u[0], as: /@/.test(low) ? 'email' : /^\+?[\d\s-]{10,}$/.test(raw) ? 'mobile' : 'login' };
    if (/[a-z]/i.test(raw) && !/@/.test(raw)) {
      var emp = Store.find('mdm.employee', function (e) { return String(e.employee_code || '').toLowerCase() === low; });
      if (emp.length === 1) { var byEmp = users.filter(function (x) { return x.employee_id === emp[0].id; }); if (byEmp.length === 1) return { user: byEmp[0], as: 'employee_code' }; }
      return { user: null };
    }
    var dg = digits(raw);
    if (dg.length < 10 || /[a-z@]/i.test(raw)) return { user: null };
    var tail = dg.slice(-10);
    var c = users.filter(function (x) { var d = digits(x.login); return d.length >= 10 && d.slice(-10) === tail && !/[a-z@]/i.test(String(x.login)); });
    if (!c.length) {
      var emps = {}; Store.find('mdm.employee', function (e) { return digits(e.phone).slice(-10) === tail; }).forEach(function (e) { emps[e.id] = true; });
      c = users.filter(function (x) { return x.employee_id && emps[x.employee_id]; });
    }
    return c.length === 1 ? { user: c[0], as: 'mobile' } : { user: null };
  },
  /** End every open session of a person at once (exit, disabling, a reset): the next call from any of their screens fails. */
  endSessions: function (userId, reason) {
    var cache = CacheService.getScriptCache(), now = new Date(), ups = [];
    Store.find('cfg.session', function (x) { return x.user_id === userId && !x.ended_at; }).forEach(function (row) {
      cache.remove('s:' + row.token_hash);
      var r = {}; Object.keys(row).forEach(function (k) { if (k !== '_row') r[k] = row[k]; }); r.ended_at = now; r.ended_reason = reason || 'disabled';
      ups.push({ id: row.id, row: r });
    });
    if (ups.length) Store.apply('cfg.session', [], ups);
    return ups.length;
  },
  /** Write the session's last activity (or its end) to the session sheet; outside the save lock, one row. */
  _touch: function (tokenHash, endReason) {
    try {
      var row = Store.find('cfg.session', function (x) { return x.token_hash === tokenHash && !x.ended_at; })[0]; if (!row) return;
      var r = {}; Object.keys(row).forEach(function (k) { if (k !== '_row') r[k] = row[k]; });
      r.last_seen_at = new Date(); if (endReason) { r.ended_at = new Date(); r.ended_reason = endReason; }
      Store.apply('cfg.session', [], [{ id: row.id, row: r }]);
    } catch (e) { /* not essential: the cache still holds the session */ }
  },
  _h: function (token) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token, Utilities.Charset.UTF_8)); },
  /** Resolve a token to a user context, or throw. */
  user: function (token) {
    if (!token) throw new DtError('session', 'msg.session_ended');
    var th = Auth._h(token), key = 's:' + th, cache = CacheService.getScriptCache(), s = cache.get(key), sess, row = null;
    if (s) sess = JSON.parse(s);
    else {   // the cache dropped it: the session sheet is the durable copy (its last_seen_at is refreshed every few minutes)
      row = Store.find('cfg.session', function (x) { return x.token_hash === th && !x.ended_at; })[0];
      if (!row) throw new DtError('session', 'msg.session_ended');
      sess = { u: row.user_id, t: new Date(row.last_seen_at).getTime(), w: new Date(row.last_seen_at).getTime(), c: row.in_company_id || '' };
    }
    var u = Store.get('mdm.user', sess.u);
    if (!u || u.status !== 'active' || u.deleted_at) { cache.remove(key); throw new DtError('session', 'msg.session_ended'); }
    var emp = u.employee_id ? Store.get('mdm.employee', u.employee_id) : null;
    if (emp && emp.status === 'exited') { Auth.endSessions(u.id, 'employee_exit'); throw new DtError('session', 'msg.session_ended'); }
    var company = Auth.pick(u, sess.c);   // Drop 8.6.1: the company chosen for this session, while the person still may work there
    if (!company) { cache.remove(key); throw new DtError('session', 'msg.session_ended'); }
    Store.scope(company.id);
    var idle = Number(u.session_timeout_minutes || (company && company.default_session_timeout_minutes) || 30);
    if (Date.now() - sess.t > idle * 60000) { cache.remove(key); Auth._touch(th, 'timeout'); throw new DtError('session', 'msg.session_ended'); }
    sess.t = Date.now();
    if (!sess.w || Date.now() - sess.w > DT.SESSION_TOUCH_MS) { Auth._touch(th); sess.w = Date.now(); }
    cache.put(key, JSON.stringify(sess), 21600);
    return Auth.context(u, company, Auth._h(token).slice(0, 12));
  },
  /**
   * Drop 19.29: the role and permission tables indexed once and kept while those tables are unchanged (a save drops a table's memo,
   * so the index is built again) and the company in scope is the same. Finding who holds a right (approvers, notices) built every
   * user's rights from whole-table scans, 20–40 scans a save, growing with the number of users.
   */
  _idx: null,
  _index: function () {
    var T = ['mdm.user_role', 'mdm.role_permission', 'mdm.user_permission', 'mdm.permission'];
    T.forEach(function (t) { if (!Store._memo[t]) Store.all(t, true); });   // loaded once a call; no copy when it is there
    var key = T.map(function (t) { return Store._memo[t]; }).concat([Store._co || '']), i = Auth._idx;
    if (i && i.key.length === key.length && i.key.every(function (k, j) { return k === key[j]; })) return i;
    i = { key: key, roles: {}, rolePerm: {}, userPerm: {}, perm: {} };
    Store.all('mdm.permission').forEach(function (p) { i.perm[p.id] = p; });
    Store.all('mdm.user_role').forEach(function (r) { (i.roles[r.user_id] = i.roles[r.user_id] || []).push(r); });
    Store.all('mdm.role_permission').forEach(function (rp) { (i.rolePerm[rp.role_id] = i.rolePerm[rp.role_id] || []).push(rp.permission_id); });
    Store.all('mdm.user_permission').forEach(function (x) { (i.userPerm[x.user_id] = i.userPerm[x.user_id] || []).push(x); });
    Auth._idx = i; return i;
  },
  context: function (u, company, sessionRef) {
    var today = new Date(), ix = Auth._index();
    var roles = (ix.roles[u.id] || []).filter(function (r) { return dtRoleCurrent_(r, today); });
    // a job role switched off (Job roles screen) gives nothing, to anyone, until it is switched on again
    var roleRows = roles.map(function (r) { return Store.get('mdm.role', r.role_id); }).filter(function (r) { return r && dtRoleOn_(r); });
    var permById = ix.perm;
    var codes = {};
    roleRows.forEach(function (r) { (ix.rolePerm[r.id] || []).forEach(function (pid) { var p = permById[pid]; if (p) codes[p.code] = p.module; }); });
    (ix.userPerm[u.id] || []).filter(function (x) { return !x.valid_to || dtDay_(x.valid_to) >= dtDay_(today); }).forEach(function (x) {
      var p = permById[x.permission_id]; if (!p) return;
      if (x.effect === 'deny') delete codes[p.code]; else codes[p.code] = p.module;
    });
    var modules = Modules.on(company.id);
    // modules hidden for this person as a whole (Access screen): every right in them is off, including rights added to the module later
    var hiddenMods = Modules.hiddenFor(u.id);
    var level = roleRows.map(function (r) { return r.authority_level; }).filter(Boolean).sort()[0] || 'L4';
    var roleCodes = roleRows.map(function (r) { return r.code; });
    return {
      id: u.id, name: u.display_name, login: u.login, lang: u.ui_language || 'en', companyId: company.id, companyName: company.trade_name || company.legal_name,
      branchId: (u.default_branch_id && Store.get('mdm.branch', u.default_branch_id) ? u.default_branch_id : (Store.all('mdm.branch')[0] || {}).id), roles: roleCodes, level: level, modules: modules, sessionRef: sessionRef,
      isDigiTrans: dtBool_(u.is_protected) && roleCodes.indexOf('DT_SUPER') >= 0, mustChange: dtBool_(u.must_change_secret),
      perms: codes,
      hiddenModules: hiddenMods,
      can: function (code) { return !!codes[code] && modules[codes[code]] !== false && !hiddenMods[codes[code]]; }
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
