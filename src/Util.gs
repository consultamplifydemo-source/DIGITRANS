/**
 * DigiTrans — shared helpers used by setup and by the library.
 * Phase 1 · dd-1.0
 */
var DT = {
  CLIENT: 'demo',                 // client code; names every file <client>_<schema>
  ROOT_PATH: ['DigiTrans', 'demo'],
  CONFIG_NAME: 'demo_config',
  HASH_ROUNDS: 2000,
  MAX_ROWS_FORMAT: 1000,
  DD_VERSION: '2.67',              // raise whenever dd_table or dd_column changes, so cached copies are dropped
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
function dtReadTab_(sheet) {
  var values = sheet.getDataRange().getValues();
  if (!values.length) return { header: [], rows: [] };
  var header = values[0].map(String);
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (row.every(function (v) { return v === '' || v === null; })) continue;
    var o = { _row: r + 1 };
    for (var c = 0; c < header.length; c++) o[header[c]] = row[c];
    rows.push(o);
  }
  return { header: header, rows: rows };
}

function dtBool_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }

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

