/**
 * DigiTrans — shared helpers used by setup and by the library.
 * Phase 1 · dd-1.0
 */
var DT = {
  CLIENT: 'sales',                // client code; names every file <client>_<schema>
  ROOT_PATH: ['DigiTrans', 'sales'],
  CONFIG_NAME: 'sales_config',
  HASH_ROUNDS: 2000,
  MAX_ROWS_FORMAT: 1000,
  PRODUCT_NAME: 'DigiTrans Sales',   // the browser tab's name until the company has one
  DD_VERSION: 'sales-1.4',              // raise whenever dd_table or dd_column changes, so cached copies are dropped
  SESSION_TOUCH_MS: 10 * 60000,     // how often an active session's last activity is written to cfg.session
  REDO_LIMIT: 45000               // a save's redo log is kept whole in cfg.tx_log when it is at most this many characters (a Sheets cell holds 50,000)
};

function dtProps_() { return PropertiesService.getScriptProperties(); }
/** Drop 12.2: whose system this script runs: the code is kept in the script's properties of a copy (startCopy), else the one above. */
var DT_CLIENT_ = null;
function dtClient_() { if (!DT_CLIENT_) { var c = ''; try { c = dtProps_().getProperty('CLIENT_CODE') || ''; } catch (e) { c = ''; } DT_CLIENT_ = c || DT.CLIENT; } return DT_CLIENT_; }
function dtRootPath_() { return dtClient_() === DT.CLIENT ? DT.ROOT_PATH : [DT.ROOT_PATH[0], dtClient_()]; }
function dtConfigName_() { return dtClient_() === DT.CLIENT ? DT.CONFIG_NAME : dtClient_() + '_config'; }
/** Which system this script is, read only: the scenario runner calls it through `clasp run` before anything else. */
function whereAmI() {
  var me = Session.getEffectiveUser().getEmail(), caller = ''; try { caller = Session.getActiveUser().getEmail(); } catch (e) { caller = ''; }
  if (!caller || caller !== me) throw new Error('Only the owner of this script may ask');   // a web app visitor reaching it through google.script.run
  return JSON.stringify({ client: dtClient_(), config: dtConfigName_(), folder: dtRootPath_().join('/'), dd: DT.DD_VERSION, user: me });
}

/** Drop 19.79: what an upgrade should have left, read without signing in (clasp run healthCheck; owner only, reads nothing private):
 *  per company the settings, ledgers and number series named below, and every background job's last run and result. */
// sales: the app's whole set-up as Seed.gs declares it (read when healthCheck runs, so Seed.gs may load after this file)
var HEALTH_SETTINGS_ = { forEach: function (fn) { SA_SETTINGS_.map(function (x) { return x[0]; }).concat(SA_LEDGERS_.filter(function (l) { return l[4]; }).map(function (l) { return l[4][0]; })).forEach(fn); } };
var HEALTH_LEDGERS_ = { forEach: function (fn) { SA_LEDGERS_.map(function (l) { return l[0]; }).forEach(fn); } };
var HEALTH_SERIES_ = { forEach: function (fn) { SA_SERIES_.map(function (n) { return n[0]; }).forEach(fn); } };
function healthCheck() {
  var me = Session.getEffectiveUser().getEmail(), caller = ''; try { caller = Session.getActiveUser().getEmail(); } catch (e) { caller = ''; }
  if (!caller || caller !== me) throw new Error('Only the owner of this script may ask');
  var out = { dd: DT.DD_VERSION, sheetDd: '', companies: [], jobs: [] };
  try { out.sheetDd = PropertiesService.getScriptProperties().getProperty('DD_VERSION') || ''; } catch (e) {}   // the dictionary setupAll last copied in
  try { var pp = PropertiesService.getScriptProperties(); out.setup = { tabs: pp.getProperty('SETUP_TABS') || '', step: pp.getProperty('SETUP_STEP') || '', trail: pp.getProperty('SETUP_TRAIL') || '', doneAt: pp.getProperty('SETUP_DONE_AT') || '' }; } catch (e) {}   // Parity 26 (full system 238eb41): how far setupAll got
  Store.acrossCompanies(function () {
    Store.all('mdm.company').forEach(function (co) {
      var st = {}, led = {}, ser = {};
      HEALTH_SETTINGS_.forEach(function (k) { var x = Store.find('cfg.settings', function (s) { return s.key === k && s.company_id === co.id && !s.deleted_at; })[0]; st[k] = x ? x.value : 'MISSING'; });
      HEALTH_LEDGERS_.forEach(function (c) { var x = Store.find('mdm.ledger', function (l) { return String(l.code) === c && l.company_id === co.id && !l.deleted_at; })[0]; led[c] = x ? x.name : 'MISSING'; });
      HEALTH_SERIES_.forEach(function (d) { var x = Store.find('mdm.number_series', function (n) { return n.document_type === d && n.company_id === co.id && !n.deleted_at; })[0]; ser[d] = x ? x.pattern || x.prefix || 'yes' : 'MISSING'; });
      out.companies.push({ name: co.trade_name || co.legal_name || co.id, settings: st, ledgers: led, series: ser });
    });
    out.smallLetters = typeof dtCapsScan_ === 'function' ? dtCapsScan_() : null;   // Drop 19.80: text that should start with a capital and does not
    out.jobsLate = typeof dtJobsLate_ === 'function' ? dtJobsLate_() : [];   // 31 Dec 2026
    out.jobs = Store.all('cfg.job_state').map(function (j) { return { job: j.job, at: j.last_run_at ? Utilities.formatDate(new Date(j.last_run_at), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm') : '', result: String(j.last_result || '').slice(0, 160) }; }).sort(function (a, b) { return a.job < b.job ? -1 : 1; });
  });
  try { console.log(JSON.stringify(out, null, 1)); } catch (e) {}   // run from the editor: the result is in the execution log
  return JSON.stringify(out);
}

function dtUuid_() { return Utilities.getUuid(); }

function dtNow_() { return new Date(); }

/** Financial year label for a date, April–March: 2026-27 */
function dtFyLabel_(d) {
  d = d || new Date();
  var y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return y + '-' + String((y + 1) % 100).padStart(2, '0');
}
function dtFyRange_(label) {
  var y = Number(label.slice(0, 4));
  return { start: new Date(y, 3, 1), end: new Date(y + 1, 2, 31) };
}

/** Salted, repeated SHA-256; returns base64. */
function dtHashSecret_(secret, salt) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + secret, Utilities.Charset.UTF_8);
  for (var i = 1; i < DT.HASH_ROUNDS; i++) {
    bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes.concat(Utilities.newBlob(salt).getBytes()));
  }
  return Utilities.base64Encode(bytes);
}
function dtRandomToken_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }

/** Walk a folder path from My Drive; create missing folders when create = true. */
function dtFolder_(names, create) {
  var f = DriveApp.getRootFolder();
  for (var i = 0; i < names.length; i++) {
    var it = f.getFoldersByName(names[i]);
    if (it.hasNext()) { f = it.next(); continue; }
    if (!create) throw new Error('Folder not found: ' + names.slice(0, i + 1).join(' › '));
    f = f.createFolder(names[i]);
  }
  return f;
}

/** Find a Google Sheet by exact name inside a folder. */
function dtFindSheetFile_(folder, name) {
  var it = folder.getFilesByName(name);
  while (it.hasNext()) {
    var file = it.next();
    if (file.getMimeType() === MimeType.GOOGLE_SHEETS && !file.isTrashed()) return file;
  }
  return null;
}

/** Read a tab into an array of objects keyed by header. */
function dtReadTab_(sheet) { return dtRowsOf_(sheet.getDataRange().getValues()); }
/** Rows (objects with _row) from a tab's values, header first. Drop 19.93: Store keeps the values to rebuild untouched rows under the save lock. */
function dtRowsOf_(values) {
  if (!values.length) return { header: [], rows: [], height: 0, values: values };
  var header = values[0].map(String);
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (row.every(function (v) { return v === '' || v === null; })) continue;
    var o = { _row: r + 1 };
    for (var c = 0; c < header.length; c++) o[header[c]] = row[c];
    rows.push(o);
  }
  return { header: header, rows: rows, height: values.length, values: values };   // height: the tab's last row (Store.apply appends after it)
}

// Drop 22.2 (CLAUDE.md rule 6): what the DigiTrans account does is seen only by DigiTrans. Every other viewer (the client's Super admin
// included) sees "System" where its name or login would be: api() sets DT_SEES_DT_ for the call and masks every answer (dtJsonSafe_);
// dtNames_ and notices mask at the source, for PDFs, e-mails and texts that are kept.
var DT_SEES_DT_ = false;
// Drop 24.5: which code is running. tools/build.js writes the build's own id on this line in the tree it pushes; in src it stays dev.
// A list kept on the device is never taken as up to date across a new deployment (dtCacheKey_ in Api.gs).
var DT_BUILD_ID = 'dev';
function dtDtNames_() {
  var out = []; Store.all('mdm.user', true).forEach(function (u) { if (dtBool_(u.is_protected)) [u.display_name, u.login].forEach(function (s) { s = String(s || '').trim(); if (s.length >= 4 && out.indexOf(s) < 0) out.push(s); }); });
  return out.sort(function (a, b) { return b.length - a.length; });
}
function dtHideDtText_(s, names) {
  if (typeof s !== 'string' || !s) return s; names = names || dtDtNames_();
  for (var i = 0; i < names.length; i++) if (s.indexOf(names[i]) >= 0) s = s.split(names[i]).join('System');
  return s;
}
function dtBool_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
/** Pass 4 (full system ff66e70): a list a request sends (ids, lines, roles, documents): none is an empty list; anything that is not a list is refused
 *  on its field with a plain message, never a JavaScript error further on. */
function dtList_(v, field) {
  if (v === undefined || v === null || v === '') return [];
  if (Array.isArray(v)) return v;
  throw new DtError('invalid', 'invalid', [{ field: field || '', code: 'invalid', message: 'This is not in the form expected: send a list' }]);
}
/** Pass 4: is this not a real date? A Date that is invalid, a word, a number, a day that does not exist (2026-02-31 would roll over to
 *  3 March), or a year outside 1900 to 2200. Empty is not judged here. */
function dtDateBad_(v) {
  if (v === '' || v === null || v === undefined) return false;
  if (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'object' && !(v instanceof Date))) return true;
  var d = v instanceof Date ? v : new Date(v);
  if (isNaN(d.getTime())) return true;
  var m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim()) : null;
  if (m && (Number(m[2]) < 1 || Number(m[2]) > 12 || Number(m[3]) < 1 || Number(m[3]) > new Date(Number(m[1]), Number(m[2]), 0).getDate())) return true;
  var y = d.getFullYear(); return y < 1900 || y > 2200;
}
/** Lang 9 (full system 3406417, from the Purchase & Stores app's pass 9): a status code inside a server message, in the words the screens use (status.<code>,
 *  else opt.<code>, else the code with spaces), small first letter (an acronym kept), so a message never shows on_hold or part_delivered. */
function dtWordOf_(c) {
  if (c == null || c === '') return '';
  var w = '';
  try { var t = {}; Store.all('cfg.ui_text').forEach(function (x) { if (x.key === 'status.' + c || x.key === 'opt.' + c) t[x.key] = x.en; }); w = t['status.' + c] || t['opt.' + c] || ''; } catch (e) { /* no captions yet */ }
  w = w || String(c).replace(/_/g, ' ');
  return w.length > 1 && /[A-Z]/.test(w.charAt(1)) ? w : w.charAt(0).toLowerCase() + w.slice(1);
}
/** Pass 4: a code a request names, shown back in a message only when it is plain text. */
function dtShown_(v) { return typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, 40) : ''; }

/** One rule for every screen and check: an assigned role counts from its start until the moment it ends (valid_to is that moment:
 *  removing a role writes the time of removal, an HR move writes the start of the move's day). */
function dtRoleCurrent_(r, now) {
  now = now || new Date();
  if (r.deleted_at) return false;
  if (r.valid_from && new Date(r.valid_from) > now) return false;
  return !r.valid_to || new Date(r.valid_to) > now;
}
/** A role is on unless it has been switched off on the Job roles screen (roles from before Drop 8.2.3 have no status: on). */
function dtRoleOn_(role) { return !role.status || role.status === 'active'; }


/** Let go of the save lock only once this run's sheet writes are sent. Apps Script holds writes back until a flush or the end of the run,
 * and releasing a lock does not send them, so the next save could read a sheet without them and write over them (Drop 23.10). */
/** Drop 24.5: send this run's sheet writes, then renew the change marks of the tables written (Store.renew). Every entry point that is not
 *  api() (triggers, the editor, clasp run) ends with it, as api() does, so no list is taken as up to date while its rows were held back. */
function dtFlushRenew_() { try { SpreadsheetApp.flush(); if (typeof Store !== 'undefined') Store.renew(); } catch (e) {} }
function dtUnlock_(lock) { try { SpreadsheetApp.flush(); if (typeof Store !== 'undefined') Store.renew(); } finally { lock.releaseLock(); } }   // Drop 24.5: marks renewed once the writes are sent
/** Parity 26 (full system 824243b): do two typed texts say the same once saved by the company's rule for capitals (Caps.gs)? */
function dtSameText_(a, b, companyId) { return typeof dtCapsSame_ === 'function' ? dtCapsSame_(a, b, companyId) : String(a == null ? '' : a).trim() === String(b == null ? '' : b).trim(); }
/** Names the app looks up by its own spelling (Standard, Quarantine), whatever capitals the company keeps. */
function dtNameIs_(a, b) { return String(a == null ? '' : a).trim().toLowerCase() === String(b).toLowerCase(); }
function dtLow_(s) { return String(s == null ? '' : s).trim().toLowerCase(); }
/** A map keyed by names the app looks up in its own spelling, whatever capitals the company keeps (text.capitals = all). */
function dtByNameMap_() {
  return new Proxy({}, { get: function (t, k) { return typeof k === 'string' ? t[k.toLowerCase()] : t[k]; }, set: function (t, k, v) { t[k.toLowerCase()] = v; return true; }, has: function (t, k) { return typeof k === 'string' && k.toLowerCase() in t; } });
}
