/**
 * DigiTrans core library: configuration, store, rules, transactions, edit log, sessions, permissions.
 * Every page call goes through api(). Only Store touches spreadsheets.
 */

// ---------------------------------------------------------------- cache
var Cache_ = {
  /** mark (Drop 24.5 fix round 2): a table's change mark seen before its rows were read, kept beside the copy in the same write. */
  put: function (key, obj, secs, mark) {
    var c = CacheService.getScriptCache(), s = JSON.stringify(obj), n = Math.ceil(s.length / 90000), map = {};
    for (var i = 0; i < n; i++) map[key + ':' + i] = s.substr(i * 90000, 90000);
    map[key + ':n'] = String(n);
    if (mark) map[key + ':m'] = mark;
    c.putAll(map, secs || 21600);
  },
  get: function (key) { var g = Cache_.getMany([key]); return key in g ? g[key] : null; },
  /**
   * Drop 19.93: several entries in one round trip. Each entry's count and first part are asked together (most entries are one
   * part); entries in several parts take one more trip, all of them at once. `raw` keys are plain strings asked in the same trip.
   * Returns {key: value} for the entries found whole; raw keys come back as their string (or are absent).
   */
  getMany: function (keys, raw) {
    var c = CacheService.getScriptCache(), want = [], out = {}, more = [], parts = {};
    keys.forEach(function (k) { want.push(k + ':n', k + ':0'); });
    (raw || []).forEach(function (k) { want.push(k); });
    if (!want.length) return out;
    var got = c.getAll(want) || {};
    keys.forEach(function (k) {
      var n = Number(got[k + ':n'] || 0); if (!n || got[k + ':0'] == null) return;
      if (n === 1) { try { out[k] = JSON.parse(got[k + ':0']); } catch (e) {} return; }
      parts[k] = [got[k + ':0']]; for (var i = 1; i < n; i++) more.push(k + ':' + i);
    });
    if (more.length) {
      var g2 = c.getAll(more) || {};
      Object.keys(parts).forEach(function (k) {
        var s = parts[k][0], whole = true;
        for (var i = 1; more.indexOf(k + ':' + i) >= 0; i++) { if (g2[k + ':' + i] == null) { whole = false; break; } s += g2[k + ':' + i]; }
        if (whole) { try { out[k] = JSON.parse(s); } catch (e) {} }
      });
    }
    (raw || []).forEach(function (k) { if (got[k] != null) out[k] = got[k]; });
    return out;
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
   * Drop 24.5: every table a call reads, by any path (a tab, the cache, memory, the tail, an archive file, other year files, years set
   * aside). api() empties it at the start of every call. Lists kept on the device are checked against the change marks of these tables,
   * so a read left out here would let a stale list through; reading more than needed only costs a refetch.
   */
  _reads: {},
  _read: function (full) { Store._reads[full] = true; if (Store._cc && Store._cc.on) dtCacheSee_(full); },   // Drop 24.5: a listed read takes each table's change mark before its rows
  /** Drop 24.5: while api() makes an answer that may be kept on the device: {on, marks, rec, learned, unsafe} (dtCachePre_ in Api.gs). */
  _cc: null,
  _readsList: function () { return Object.keys(Store._reads).sort(); },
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
  _years: function (full, withKeys) {
    if (Store.leftOut(full)) return [];
    Store._read(full);
    var t = Config.table(full), keys = Config.yearKeys(t.schema), out = [];
    if (full === 'wf.notification' && new Date().getMonth() !== 3) keys = keys.slice(-1);
    var as = !Store._whole && typeof dtAside_ === 'function' ? dtAside_() : '';   // Drop 12.4: years set aside are read through what they carry forward
    if (as) { keys = keys.filter(function (k) { return k.split('|')[1] > as; }); var cf = ASIDE_TABLES_.indexOf(full) >= 0 ? dtAsideFile_(t.schema) : null, cs = cf && cf.getSheetByName(t.table); if (cs) out.push(withKeys ? { sh: cs, key: 'carry' } : cs); }
    keys.forEach(function (k) { var sh = Config.open(Config.files()[k]).getSheetByName(t.table); if (sh) out.push(withKeys ? { sh: sh, key: k } : sh); });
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
    if (Store.leftOut(full)) return null;
    Store._read(full); Store._old = Store._old || {};
    if (!Store._old[full]) { var m = Store._old[full] = {}, as = dtAside_(); dtAsideSheets_(full).forEach(function (x) { if (x.fy <= as) dtReadTab_(x.sh).rows.forEach(function (r) { m[r.id] = r; }); }); }
    var r = Store._old[full][id], v = Store._vis(full); return r && (!v || v(r)) ? r : null;
  },
  /** A table of the full system that this app leaves out (DT_LEFT_OUT, from the dictionary): no rows here, live, archived or set aside; writes are refused. A name neither kept nor left out still throws in Config.table. */
  leftOut: function (full) {
    if (typeof DT_LEFT_OUT === 'undefined' || DT_LEFT_OUT.indexOf(full) < 0) return false;
    return !Config.dd().tables[full];
  },
  _sheet: function (full) {
    if (Store._shOn && Store._sh[full]) return Store._sh[full];   // Drop 19.93: inside api() a tab is looked up once a call (set-up renames tabs, so not there)
    var sh = Config.ssFor(full).getSheetByName(Config.table(full).table);
    if (Store._shOn && sh) Store._sh[full] = sh;
    return sh;
  },
  _sh: {}, _shOn: false,
  all: function (full, withDeleted) {
    if (Store.leftOut(full)) return [];
    Store._read(full);
    if (!Store._memo[full]) {
      var t = Config.table(full), useCache = t.cache, rows = null, pre = null;
      if (useCache) { var cg = Cache_.getMany([Store._tk(full)], Store._copyKeys([full])); rows = Store._copyOk(cg, full); pre = cg[Store._vk(full)] || null; }   // one trip: the copy and the mark it must match
      Store._late[full] = true;
      if (!rows) {
        if (useCache && !pre) { pre = Utilities.getUuid(); try { CacheService.getScriptCache().put(Store._vk(full), pre, 21600); } catch (e) { pre = null; } }   // a mark before the rows
        if (t.split === 'fy') {   // Drop 19.93: each row remembers the year file it is in, so a change is written there without reading every year again
          rows = [];
          Store._raw[full] = [];
          Store._years(full, true).forEach(function (y) { var rd = dtReadTab_(y.sh); Store._meta[full + '|' + y.key] = { header: rd.header, height: rd.height }; Store._raw[full].push({ key: y.key, values: rd.values }); rd.rows.forEach(function (r) { r._ys = y.key; rows.push(r); }); });
        } else { var rd = dtReadTab_(Store._sheet(full)); rows = rd.rows; Store._meta[full] = { header: rd.header, height: rd.height }; if (!useCache) Store._raw[full] = [{ key: '', values: rd.values }]; }
        if (useCache && pre) { try { Cache_.put(Store._tk(full), rows, null, pre); } catch (e) {} }   // kept with the mark seen before the read: a save renewed since makes it void
      }
      Store._memo[full] = rows;
    }
    var v = Store._vis(full);
    if (withDeleted) return v ? Store._memo[full].filter(v) : Store._memo[full];
    return Store._memo[full].filter(function (r) { return !r.deleted_at && (!v || v(r)); });
  },
  /** A row by id; an archived row is found too (marked _archived, read-only) so old documents still open. */
  get: function (full, id) {
    if (Store.leftOut(full)) return null;
    Store._read(full);
    var k = Store._known[full]; if (k && k[id] && !Store._memo[full]) { var v0 = Store._vis(full); return !v0 || v0(k[id]) ? k[id] : null; }
    if (!Store._memo[full]) Store.all(full, true);
    // Drop 19.93: rows by id from an index of the table in memory (built once per read of the table), not a scan per look-up
    var arr = Store._memo[full], ix = Store._byId[full];
    if (!ix || ix.arr !== arr || ix.len !== arr.length) { var m = {}; for (var i = 0; i < arr.length; i++) if (arr[i].id && !(arr[i].id in m)) m[arr[i].id] = arr[i]; ix = Store._byId[full] = { arr: arr, len: arr.length, map: m }; }
    var r = id != null && Object.prototype.hasOwnProperty.call(ix.map, id) ? ix.map[id] : null, v = r && Store._vis(full);
    if (r && (!v || v(r))) return r;
    if (id && !Store._whole && typeof dtAside_ === 'function' && dtAside_() && ASIDE_TABLES_.indexOf(full) >= 0) { r = Store._fromOld(full, id); if (r) return r; }
    return id && typeof Archive !== 'undefined' ? Archive.get(full, id) : null;
  },
  /** Live rows plus archived ones (for lists with "Archived" ticked and for opening archived documents). */
  findAny: function (full, fn, withArchive) {
    var live = Store.find(full, fn);
    return withArchive && typeof Archive !== 'undefined' && !Store.leftOut(full) ? live.concat(Archive.find(full, fn)) : live;
  },
  find: function (full, fn) {
    Store._read(full);
    var live = Store.all(full).filter(fn);
    return Store._withArchive && typeof Archive !== 'undefined' && !Store.leftOut(full) ? live.concat(Archive.find(full, fn)) : live;
  },
  /** Run a read with archived rows included in every Store.find (they carry _archived and cannot be updated). */
  withArchive: function (fn) { var was = Store._withArchive; Store._withArchive = true; try { return fn(); } finally { Store._withArchive = was; } },
  _known: {},
  /** The last n rows of a big table (attendance), without reading the whole tab. Rows found are known to Store.get and can be updated. */
  tail: function (full, n) {
    if (Store.leftOut(full)) return [];
    Store._read(full);
    var sh = Store._sheet(full), last = sh.getLastRow(); if (last < 2) return [];
    var lc = sh.getLastColumn(), header = sh.getRange(1, 1, 1, lc).getValues()[0].map(String);
    var start = Math.max(2, last - n + 1), vals = sh.getRange(start, 1, last - start + 1, lc).getValues(), k = Store._known[full] = Store._known[full] || {};
    return vals.map(function (v, i) { var r = { _row: start + i }; header.forEach(function (h, j) { r[h] = v[j]; }); return r; })
      .filter(function (r) { if (!r.id) return false; k[r.id] = r; var v = Store._vis(full); return !r.deleted_at && (!v || v(r)); });
  },
  forget: function (full) {
    var quiet = !!(Store._quiet && Store._quiet[full]);   // Drop 24.5 final fix: a write no kept answer shows (sign-in) leaves the stamp mark alone
    Store._dirty[full] = Store._dirty[full] === true || !quiet ? true : 'q';   // Drop 24.5: renewed again once the writes are sent (Store.renew after a flush)
    if (Store._old) delete Store._old[full]; delete Store._memo[full]; delete Store._known[full]; delete Store._byId[full]; delete Store._raw[full];
    Object.keys(Store._meta).forEach(function (k) { if (k === full || k.indexOf(full + '|') === 0) delete Store._meta[k]; });
    // one cache trip: the cached copy is void (count 0) and the table gets a new change mark (Drop 19.93, see Tx.run)
    var m = {}; m[Store._tk(full) + ':n'] = '0'; m[Store._vk(full)] = Utilities.getUuid(); if (!quiet) m[Store._sk(full)] = Utilities.getUuid();
    try { CacheService.getScriptCache().putAll(m, 21600); } catch (e) { try { CacheService.getScriptCache().removeAll([Store._tk(full) + ':n', Store._vk(full), Store._sk(full)]); } catch (e2) {} }   // no mark: a save reads the tab again
    if ((full === 'cfg.ui_text' || full === 'cfg.ui_action') && typeof dtUiHashKey_ === 'function') { try { CacheService.getScriptCache().removeAll(['en', 'hi', 'ml'].map(dtUiHashKey_)); } catch (e) {} }
  },
  /**
   * Drop 24.5: tables forgotten in this run whose writes may not be sent yet. Apps Script holds sheet writes until a flush, so another
   * execution reading between forget and the flush gets the new mark with the old rows (and may cache them). After every flush
   * (dtUnlock_, the end of api() and of setupAll) their marks are renewed once more and their cached copies voided, in one trip.
   */
  _dirty: {},
  renew: function () {
    var ks = Object.keys(Store._dirty); if (!ks.length) return;
    var was = Store._dirty; Store._dirty = {};
    var m = {}; ks.forEach(function (f) { m[Store._tk(f) + ':n'] = '0'; m[Store._vk(f)] = Utilities.getUuid(); if (was[f] === true) m[Store._sk(f)] = Utilities.getUuid(); });
    try { CacheService.getScriptCache().putAll(m, 21600); } catch (e) { try { CacheService.getScriptCache().removeAll(Object.keys(m)); } catch (e2) {} }   // no mark: unknown counts as changed
  },
  /** The change mark of a table: a new value each time the table is written. A read that saw a mark can tell later whether the tab changed. */
  _vk: function (full) { return 'v:' + full; },
  /**
   * Drop 24.5 final fix: the mark kept answers are stamped with. Renewed with _vk on every write except one made while Store._quiet names
   * the table (sign-in's failed count, last sign-in and lock on mdm.user, which no kept answer shows), so another person's sign-in does
   * not refuse every stamp. The rows' own mark (_vk) still changes, so cached copies of the rows stay right.
   */
  _sk: function (full) { return 'sv:' + full; },
  _quiet: null,
  /**
   * Drop 24.5 fix round 2: a cached copy of a table's rows is taken only when the mark kept with it (<tk>:m, written with the copy) is
   * the table's mark now, both fetched in the same trip. A reader that read the tab before a save's renewal puts its old rows with the
   * old mark, so they are never taken after it. _copyKeys: the extra plain keys to fetch; _copyOk: the rows, or null.
   */
  _copyKeys: function (fulls) { var r = []; fulls.forEach(function (f) { r.push(Store._vk(f), Store._tk(f) + ':m'); }); return r; },
  _copyOk: function (got, f) { var m = got[Store._vk(f)], v = got[Store._tk(f)]; return m && v && got[Store._tk(f) + ':m'] === m ? v : null; },
  _tok: {},
  _byId: {},
  /** Drop 19.93: the values each tab gave when read, so the rows can be built again untouched (Tx.run) without reading the tab. */
  _raw: {},
  _rebuild: function (full) {
    var out = [];
    (Store._raw[full] || []).forEach(function (x) { dtRowsOf_(x.values).rows.forEach(function (r) { if (x.key) r._ys = x.key; out.push(r); }); });
    return out;
  },
  /** Drop 19.93: each tab read in this call: its own header row and how many rows it has (trusted for writing only under the save lock). */
  _meta: {},
  _locked: false,
  _tk: function (full) { return 't' + (DT.DD_VERSION || '') + ':' + full; },
  /**
   * Drop 19.93: the cached tables a call is going to read, fetched from the cache together in one or two round trips instead of two
   * trips each. `raw` keys are fetched in the same trip and returned. Tables not in the cache are read from their tab as before.
   */
  warm: function (tables, raw) {
    var ok = (tables || []).filter(function (f, i, a) { return a.indexOf(f) === i && !Store._memo[f] && Config.has(f); });
    var want = ok.filter(function (f) { return Config.table(f).cache; }), marks = ok.filter(function (f) { return !Config.table(f).cache; });
    // tables kept in tabs only: their change marks, taken before they are read, let a save keep what it read (Tx.run)
    var got = Cache_.getMany(want.map(Store._tk), (raw || []).concat(marks.map(Store._vk), Store._copyKeys(want)));
    want.forEach(function (f) { var v = Store._copyOk(got, f); if (v) { Store._memo[f] = v; Store._warmed[f] = true; } });
    marks.forEach(function (f) { if (got[Store._vk(f)]) Store._tok[f] = got[Store._vk(f)]; });
    return got;
  },
  _warmed: {},
  /** Cached tables read in this call that were not warmed: the next call of the same action warms them too. */
  _late: {},
  /**
   * Apply buffered writes for one table: inserts appended, updates written at their row. Returns {start, header}: the row the
   * inserts begin at and the tab's header (Tx uses them to finish its save-log row in place).
   * Drop 19.93: a tab read in this call under the save lock gives its header and row count, so nothing is read again; other
   * updates are checked with one read of the id column instead of a read per row (or of the whole tab); rows next to each
   * other are written together; a year-split table's row is written in the year file it was read from.
   */
  apply: function (full, inserts, updates, hint) {
    if (Store.leftOut(full)) throw new Error('left_out: ' + full);
    hint = hint || {};
    var t = Config.table(full), fy = t.split === 'fy', carried = fy && typeof dtAside_ === 'function' && dtAside_();
    var cur = Store._curKey(full), m = hint.meta || (Store._locked ? Store._meta[fy ? full + '|' + cur : full] : null), sh = null, header = null;
    var sheet = function () { return sh || (sh = Store._sheet(full)); };
    var head = function () { return header || (header = (m && m.header && String(m.header[0]).trim() === 'id' ? m.header.map(function (h) { return String(h).trim(); }) : Store._header(sheet(), t))); };
    if (updates.length && fy) {   // Drop 10.8: each row in the file of the year it was entered
      var byYs = {}, rest = [];
      updates.forEach(function (u) { if (!carried && u.ys && u.at) (byYs[u.ys] = byYs[u.ys] || []).push(u); else rest.push(u); });
      Object.keys(byYs).forEach(function (ys) {
        var ysh = ys === cur ? sheet() : Store._yearSheet(full, ys), ym = ys === cur ? m : (Store._locked ? Store._meta[full + '|' + ys] : null);
        var yh = ys === cur ? head() : (ym && ym.header && String(ym.header[0]).trim() === 'id' ? ym.header.map(function (h) { return String(h).trim(); }) : (ysh && Store._header(ysh, t)));
        if (!ysh || !Store._writeAt(ysh, yh, byYs[ys], !!ym || hint.trust)) rest = rest.concat(byYs[ys]);
      });
      if (rest.length) Store._applyYears(full, rest);
    } else if (updates.length) {
      if (!Store._writeAt(sheet(), head(), updates, !!m || hint.trust)) {
        var at = {}; dtReadTab_(sheet()).rows.forEach(function (r) { at[r.id] = r._row; });
        var placed = updates.map(function (u) { if (!at[u.id]) throw new Error('Row vanished: ' + full + ' ' + u.id); return { id: u.id, row: u.row, at: at[u.id] }; });
        Store._writeAt(sheet(), head(), placed, true);
      }
    }
    var start = 0;
    if (inserts.length) {
      var hd = head(), vals = inserts.map(function (o) { return hd.map(function (h) { return Store._cell(o[h]); }); });
      start = (m && m.height != null ? m.height : sheet().getLastRow()) + 1;
      try { sheet().getRange(start, 1, vals.length, hd.length).setValues(vals); }
      catch (e) {   // past the last row of the tab: add rows (asked only then, not on every save)
        var need = start + vals.length - 1 - sheet().getMaxRows(); if (need <= 0) throw e;
        sheet().insertRowsAfter(sheet().getMaxRows(), need + 200);
        sheet().getRange(start, 1, vals.length, hd.length).setValues(vals);
      }
    }
    var out = { start: start, header: header };
    Store.forget(full);
    return out;
  },
  /** The key in cfg.files of the file new rows of a table go to (as Config.ssFor picks it). */
  _curKey: function (full) {
    var t = Config.table(full); if (t.schema === 'cfg') return '';
    var key = t.schema + '|' + (t.split === 'fy' ? dtFyLabel_() : '');
    if (!Config.files()[key] && t.split === 'fy') { var ls = Config.yearKeys(t.schema); if (ls.length) key = ls[ls.length - 1]; }
    return key;
  },
  _yearSheet: function (full, ys) { var id = Config.files()[ys]; return id ? Config.open(id).getSheetByName(Config.table(full).table) : null; },
  /** The tab's own header row in one read; write by it, never by position (hotfix 7.0.1). */
  _header: function (sh, t) {
    var own = sh.getRange('1:1').getValues()[0].map(function (h) { return String(h).trim(); });
    while (own.length && own[own.length - 1] === '') own.pop();
    return own.length && own[0] === 'id' ? own : t.cols.map(function (c) { return c.n; });
  },
  /**
   * Write updates at their known rows. Unless trusted (the tab was read under this save's lock), the rows are first checked with one
   * read of the id column; when one is not where it was, nothing is written and false comes back (the caller reads the tab).
   */
  _writeAt: function (sh, header, ups, trust) {
    if (!ups.length) return true;
    if (!ups.every(function (u) { return u.at; })) return false;
    var list = ups.slice().sort(function (a, b) { return a.at - b.at; });
    if (!trust) {
      var lo = list[0].at, hi = list[list.length - 1].at, ids = sh.getRange(lo, 1, hi - lo + 1, 1).getValues();
      if (!list.every(function (u) { return String(ids[u.at - lo][0]) === String(u.id); })) return false;
    }
    for (var i = 0; i < list.length;) {
      var j = i; while (j + 1 < list.length && list[j + 1].at === list[j].at + 1) j++;
      sh.getRange(list[i].at, 1, j - i + 1, header.length).setValues(list.slice(i, j + 1).map(function (u) { return header.map(function (h) { return Store._cell(u.row[h]); }); }));
      i = j + 1;
    }
    return true;
  },
  /** Updates of a year-split table whose year file is not known (read before 19.93, or old years set aside): every year looked through. */
  _applyYears: function (full, updates) {
    var t = Config.table(full), open = updates.slice(), carried = typeof dtAside_ === 'function' && dtAside_(), cw = carried && dtAsideFile_(t.schema), cv = cw && cw.getSheetByName(t.table), done = {};
    (cv && ASIDE_TABLES_.indexOf(full) >= 0 ? [cv] : []).concat(Store.withAside(function () { return Store._years(full); }).reverse()).forEach(function (ys) {
      if (!open.length) return;
      var rowOf = {}, rd = dtReadTab_(ys), hd = rd.header.map(function (h) { return String(h).trim(); });
      rd.rows.forEach(function (r) { rowOf[r.id] = r._row; });
      open = open.filter(function (u) { if (!rowOf[u.id]) return true; ys.getRange(rowOf[u.id], 1, 1, hd.length).setValues([hd.map(function (h) { return Store._cell(u.row[h]); })]); done[u.id] = true; return ys === cv; });   // a row carried forward is also changed in its own year
    });
    open = open.filter(function (u) { return !done[u.id]; });
    if (open.length) throw new Error('Row vanished: ' + full + ' ' + open[0].id);
  },
  _cell: function (v) {
    if (v === undefined || v === null) return '';
    if (Array.isArray(v) || (typeof v === 'object' && !(v instanceof Date))) return JSON.stringify(v);
    return v;
  }
};

/**
 * Drop 19.93: what a call needs from the cache, fetched in two or three round trips instead of two per table. The first trip takes the
 * dictionary, the file list, the tables every call reads to know who is asking (DT_WARM_BASE_) and the list of other cached tables
 * this action read last time; the second takes those tables. Called by api() before the session check.
 */
var DT_WARM_BASE_ = ['mdm.user', 'mdm.company', 'mdm.user_role', 'mdm.role_permission', 'mdm.user_permission', 'mdm.permission', 'mdm.role',
  'cfg.module_switch', 'mdm.user_module', 'mdm.branch', 'mdm.employee', 'cfg.settings'];
function dtWarmKey_(action) { return 'w' + (DT.DD_VERSION || '') + ':' + action; }
function dtWarmCall_(action, skipLearned, raw) {   // Drop 24.5: skipLearned (api() warms them after the change marks), raw: more plain keys in the same trip; returns what it got
  Store._late = {}; Store._warmed = {}; Store._tok = {};
  try {
    var ddKey = 'dd' + (DT.DD_VERSION || ''), keys = [], lk = dtWarmKey_(action);
    if (!Config._dd) keys.push(ddKey);
    if (!Config._files) keys.push('files');
    var base = DT_WARM_BASE_.filter(function (f) { return !Store._memo[f]; });
    var got = Cache_.getMany(keys.concat(base.map(Store._tk)), [lk].concat(raw || [], Store._copyKeys(base)));
    if (got[ddKey] && !Config._dd) Config._dd = got[ddKey];
    if (got.files && !Config._files) Config._files = got.files;
    base.forEach(function (f) { var v = Store._copyOk(got, f); if (v && Config.has(f) && Config.table(f).cache) { Store._memo[f] = v; Store._warmed[f] = true; } });
    var learned = got[lk] ? JSON.parse(got[lk]) : [];
    if (learned.length && !skipLearned) Store.warm(learned);
    Store._learned = learned;
    return got;
  } catch (e) { Store._learned = []; return null; }   // the cache is a short cut only: anything not fetched is read as before (null: the trip failed)
}
/** After the call: remember the cached tables it read that were not fetched up front (written only when the list grows). */
function dtWarmLearn_(action) {
  try {
    var had = Store._learned || [], add = Object.keys(Store._late || {}).filter(function (f) { return had.indexOf(f) < 0 && DT_WARM_BASE_.indexOf(f) < 0; });
    if (add.length) CacheService.getScriptCache().put(dtWarmKey_(action), JSON.stringify(had.concat(add)), 21600);
  } catch (e) {}
}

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
  CROSS_REFS: { 'mdm.employee.previous_employee_id': true, 'hr.separation.joined_employee_id': true },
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
    // Drop 22: a save from a page keeps the old value of columns whose parts are all off for the person (never imports, jobs, DigiTrans)
    t.cols.forEach(function (c) {
      if (c.std || c.c) return;
      var v = row[c.n], empty = v === '' || v === null || v === undefined;
      var active = modulesOn[c.m] !== false;
      if (!active) { row[c.n] = before ? before[c.n] : ''; return; }  // fields of a switched-off module keep their old value
      if (empty) { if (c.r) errs.push({ field: c.n, code: 'required', message: 'msg.required' }); return; }
      if (c.s === 'encrypt') return;
      if (/^numeric|integer|smallint|bigint/.test(c.t) && isNaN(Number(v))) errs.push({ field: c.n, code: 'number', message: 'Enter a number' });
      // pass 4 (full system ff66e70): a value kept as it was is not judged again (old rows stay savable); a new one must be a real number, date or text
      var same = before && String(before[c.n]) === String(v);
      if (!same && /^numeric|integer|smallint|bigint/.test(c.t) && !isNaN(Number(v)) && (!isFinite(Number(v)) || Math.abs(Number(v)) >= 1e13)) errs.push({ field: c.n, code: 'number', message: 'This number is too large' });
      if (!same && /^(date|timestamptz)/.test(c.t) && dtDateBad_(v)) errs.push({ field: c.n, code: 'date', message: 'Enter a real date' });
      if (!same && /^(text|char|varchar)/.test(c.t) && c.t.indexOf('[]') < 0 && (typeof v === 'object' && !(v instanceof Date) || v === '[object Object]')) errs.push({ field: c.n, code: 'text', message: 'Enter text' });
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
        if (!(user.canRole || user.can)(p)) errs.push({ field: c.n, code: 'field_owner', message: 'msg.no_access' });   // Drop 22: role rights, never the parts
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
    var wasLocked = Store._locked;
    try {
      // Nothing read before the lock may be written back unchecked. Drop 19.93: cached tables come back in one cache trip, and a tab
      // read before the lock is kept when its change mark is the one seen before it was read (no save wrote it since); the rest is read again.
      var memo = Store._memo, meta = Store._meta, had = [], marked = [];
      Object.keys(memo).forEach(function (f) { if (!Config.has(f)) return; if (Config.table(f).cache) had.push(f); else if (Store._tok[f] && Store._raw[f]) marked.push(f); });
      var got = had.length || marked.length ? Cache_.getMany(had.map(Store._tk), marked.map(Store._vk).concat(Store._copyKeys(had))) : {}, keep = {}, keepMeta = {};
      // kept rows are built again from the values the tab gave: a row a screen changed in memory before saving is not taken for the tab's
      marked.forEach(function (f) { if (got[Store._vk(f)] === Store._tok[f]) { keep[f] = Store._rebuild(f); Object.keys(meta).forEach(function (k) { if (k === f || k.indexOf(f + '|') === 0) keepMeta[k] = meta[k]; }); } });
      had.forEach(function (f) { var v = Store._copyOk(got, f); if (v) keep[f] = v; });
      var keepRaw = {}; Object.keys(keep).forEach(function (f) { if (Store._raw[f]) keepRaw[f] = Store._raw[f]; });
      Store._memo = keep; Store._known = {}; Store._meta = keepMeta; Store._raw = keepRaw; Store._locked = true; if (typeof Archive !== 'undefined') Archive._memo = {};
      var tx = { id: Utilities.getUuid(), name: name, ins: {}, upd: {}, audit: [], errors: [] };
      tx.pending = function (full, id) { return (tx.ins[full] || []).filter(function (o) { return o.id === id; })[0] || null; };
      tx.insert = function (full, obj) {
        if (Store.leftOut(full)) throw new Error('left_out: ' + full);
        var t = Config.table(full), now = new Date();
        obj.id = obj.id || Utilities.getUuid();
        if (t.cols.some(function (c) { return c.n === 'company_id'; }) && !('company_id' in obj) && user) obj.company_id = user.companyId;
        if (t.cols.some(function (c) { return c.n === 'branch_id'; }) && !('branch_id' in obj) && user) obj.branch_id = user.branchId;
        obj.version = 1; obj.created_by = user ? user.id : ''; obj.updated_by = obj.created_by;
        obj.created_at = now; obj.updated_at = now; obj.tx_id = tx.id;
        if (typeof dtCapsRow_ === 'function') dtCapsRow_(full, obj, false, user && user.companyId);   // Drop 19.80: typed text starts with a capital (Caps.gs)
        var e = Rules.check(full, obj, null, user, user ? user.modules : { CORE: true }, tx.pending);
        if (e.length) { tx.errors = tx.errors.concat(e); return obj; }
        (tx.ins[full] = tx.ins[full] || []).push(obj);
        tx.audit.push({ table: full, id: obj.id, action: 'insert', before: null, after: Tx._loggable(full, obj) });
        return obj;
      };
      tx.update = function (full, id, changes, expectVersion) {
        if (Store.leftOut(full)) throw new Error('left_out: ' + full);
        if (typeof dtCapsRow_ === 'function') changes = dtCapsRow_(full, changes, true, (Store.get(full, id) || {}).company_id || (user && user.companyId));   // Drop 19.80: a copy, the caller's object untouched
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
        // 19 Dec 2026: a column of a module switched off keeps its old value (Rules.check); leave it out here too, so the edit log never shows a change that was not written
        var modOff = {}; if (user && user.modules) Config.table(full).cols.forEach(function (c) { if (c.m && !c.std && !c.c && user.modules[c.m] === false) modOff[c.n] = true; });   // never a computed column: Rules.check lets the system fill those in (21 Dec 2026)
        Object.keys(changes).forEach(function (k) {
          if (['id', 'created_by', 'created_at', 'version', 'tx_id'].indexOf(k) >= 0 || modOff[k]) return;
          if (String(before[k]) !== String(changes[k])) { diffB[k] = before[k]; diffA[k] = changes[k]; row[k] = changes[k]; }
        });
        if (!Object.keys(diffA).length) return row;
        row.version = prior ? before.version : Number(before.version || 0) + 1; row.updated_by = user ? user.id : ''; row.updated_at = new Date(); row.tx_id = tx.id;
        var e = Rules.check(full, row, before, user, user ? user.modules : { CORE: true }, tx.pending);
        if (e.length) { tx.errors = tx.errors.concat(e); return row; }
        if (prior) prior.row = row; else (tx.upd[full] = tx.upd[full] || []).push({ id: id, row: row, at: before._row || 0, ys: before._ys || '' });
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
      var logAt = Tx._raw('cfg.tx_log', [logRow]);
      var order = ['mdm', 'purchase', 'sales', 'fin', 'wf', 'cfg'];
      tables.sort(function (a, b) { return order.indexOf(a.split('.')[0]) - order.indexOf(b.split('.')[0]); });
      tables.forEach(function (f) { Store.apply(f, tx.ins[f] || [], tx.upd[f] || []); });
      Audit.append(tx, user);
      Tx._finish(tx.id, 'done', logRow, logAt);
      if (Tx.trace) Tx.trace.push(tx.id);   // the scenario engine names each step's saves
      return result;
    } finally { Store._locked = wasLocked; dtUnlock_(lock); }
  },
  /** The values the edit log keeps: sealed fields masked, and (ruling RH4) a provision run's lines, which are per-person wages, as the
   *  full system masks message text: the edit log, History and 10.13 show *** for them to everyone. */
  _loggable: function (full, obj) {
    if (!obj) return null;
    var t = Config.table(full), out = {};
    Object.keys(obj).forEach(function (k) {
      if (k === '_row') return;
      var c = t.cols.filter(function (x) { return x.n === k; })[0];
      if (c && (c.s === 'encrypt' || (full === 'fin.provision_run' && k === 'lines'))) out[k] = '***'; else if (c && !c.std) out[k] = obj[k] instanceof Date ? obj[k].toISOString() : obj[k];
    });
    return out;
  },
  _raw: function (full, objs) {
    var t = Config.table(full), now = new Date();
    objs.forEach(function (o) { o.id = o.id || Utilities.getUuid(); o.version = 1; o.created_at = now; o.updated_at = now; o.tx_id = o.tx_id || ''; });
    return Store.apply(full, objs, []);
  },
  /** Mark a save done. Drop 19.93: the row written moments ago under the same lock is rewritten at its place (it was read whole, twice). */
  _finish: function (txId, status, logRow, at) {
    if (logRow && at && at.start && at.header) {
      var done = {}; Object.keys(logRow).forEach(function (k) { done[k] = logRow[k]; });
      done.status = status; done.finished_at = new Date(); done.version = Number(logRow.version || 1) + 1; done.updated_at = done.finished_at;
      Store.apply('cfg.tx_log', [], [{ id: logRow.id, row: done, at: at.start }], { meta: { header: at.header }, trust: true });
      return;
    }
    var r = Store.find('cfg.tx_log', function (x) { return x.tx_id === txId; })[0];
    if (!r) return;
    var row = {}; Object.keys(r).forEach(function (k) { if (k !== '_row') row[k] = r[k]; });
    row.status = status; row.finished_at = new Date(); row.version = Number(r.version) + 1;
    Store.apply('cfg.tx_log', [], [{ id: r.id, row: row, at: r._row }]);
  }
};

var Audit = {
  append: function (tx, user) {
    if (!tx.audit.length) return;
    var sh = Store._sheet('wf.audit_log'), last = sh.getLastRow(), seq = 0, prev = 'GENESIS', own = sh, ownLast = last, header = null;
    // Drop 10.8: the chain runs on from the last year's file
    if (last < 2) { var ys = Store._years('wf.audit_log').filter(function (x) { return x.getLastRow() > 1; }); if (ys.length) { sh = ys[ys.length - 1]; last = sh.getLastRow(); } }
    if (last > 1) {
      header = Store._header(sh, Config.table('wf.audit_log'));   // Drop 19.93: one read for the header, one for the last row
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
    // the header and last row are known when the chain runs on in this year's tab: the edit log is appended with nothing read again
    Store.apply('wf.audit_log', rows, [], sh === own && header ? { meta: { header: header, height: ownLast } } : null);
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
    Store._quiet = { 'mdm.user': true };   // Drop 24.5 final fix: only sign-in columns are written, which no kept answer shows
    try { Tx.run(ok ? 'sign_in' : 'sign_in_failed', who, function (tx) {
      var fa = ok ? 0 : Number(u.failed_attempts || 0) + 1;
      var ch = { failed_attempts: fa };
      if (ok) ch.last_login_at = new Date();
      if (!ok && fa >= 5) { ch.locked_until = new Date(Date.now() + 15 * 60000); ch.failed_attempts = 0; }
      tx.update('mdm.user', u.id, ch);
      tx.log('mdm.user', u.id, ok ? 'sign_in' : 'sign_in_failed', (ok ? 'Signed in' : 'Wrong ' + (isPin ? 'PIN' : 'password')) + ' · ' + found.as);
    }); } finally { Store._quiet = null; }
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
      Store.apply('cfg.session', [], [{ id: row.id, row: r, at: row._row }]);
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
    T.forEach(function (t) { Store._read(t); if (!Store._memo[t]) Store.all(t, true); });   // Drop 24.5: recorded also when the index is kept   // loaded once a call; no copy when it is there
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
