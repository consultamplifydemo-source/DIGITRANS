/**
 * DigiTrans — setup. Run setupAll() once from the editor.
 * Safe to run again: it creates only what is missing and never deletes data.
 * If it stops at the 6-minute limit, run it again; it continues where it stopped.
 */

var DD_SOURCE_TABS = ['module', 'profile_module', 'permission', 'role', 'role_permission', 'ui_action', 'ui_text'];

function setupAll() {
  var t0 = Date.now();
  var log = [];
  var root = dtFolder_(DT.ROOT_PATH, false);
  var cfgFolder = dtFolder_(DT.ROOT_PATH.concat(['config']), false);
  var dataFolder = dtFolder_(DT.ROOT_PATH.concat(['data']), false);
  var cfgFile = dtFindSheetFile_(cfgFolder, DT.CONFIG_NAME);
  if (!cfgFile) throw new Error('Put the data dictionary in DigiTrans › demo › config as a Google Sheet named ' + DT.CONFIG_NAME);
  var cfg = SpreadsheetApp.openById(cfgFile.getId());
  cfg.setSpreadsheetTimeZone('Asia/Kolkata');
  var props = dtProps_();
  props.setProperty('ROOT_ID', root.getId());
  props.setProperty('CONFIG_ID', cfg.getId());
  props.setProperty('DOCS_FOLDER_ID', dtFolder_(DT.ROOT_PATH.concat(['documents']), false).getId());
  props.setProperty('BACKUP_FOLDER_ID', dtFolder_(DT.ROOT_PATH.concat(['backup']), false).getId());
  if (!props.getProperty('ENC_KEY')) props.setProperty('ENC_KEY', dtRandomToken_() + dtRandomToken_());

  // 1. Keep the dictionary's catalogue tabs as read-only sources named dd_<tab>.
  DD_SOURCE_TABS.forEach(function (name) {
    var sh = cfg.getSheetByName(name);
    if (sh && sh.getRange(1, 1).getValue() !== 'id') sh.setName('dd_' + name);
  });

  // 2. Read the dictionary.
  var ddt = dtReadTab_(cfg.getSheetByName('dd_table')).rows;
  var ddc = dtReadTab_(cfg.getSheetByName('dd_column')).rows;
  var colsBy = {};
  ddc.forEach(function (c) {
    var k = c.schema + '.' + c.table;
    (colsBy[k] = colsBy[k] || []).push(c);
  });
  Object.keys(colsBy).forEach(function (k) { colsBy[k].sort(function (a, b) { return a.pos - b.pos; }); });

  // 3. Files: one per schema, plus a year file for split tables.
  var fy = dtFyLabel_();
  var yearFolder = (function () {
    var it = dataFolder.getFoldersByName(fy);
    return it.hasNext() ? it.next() : dataFolder.createFolder(fy);
  })();
  var files = {};
  files['cfg'] = cfg;
  function fileFor(schema, split) {
    if (schema === 'cfg') return cfg;
    var name = DT.CLIENT + '_' + schema + (split === 'fy' ? '_' + fy : '');
    if (files[name]) return files[name];
    var folder = split === 'fy' ? yearFolder : dataFolder;
    var f = dtFindSheetFile_(folder, name);
    var ss;
    if (f) ss = SpreadsheetApp.openById(f.getId());
    else {
      ss = SpreadsheetApp.create(name);
      DriveApp.getFileById(ss.getId()).moveTo(folder);
      log.push('Created file ' + name);
    }
    ss.setSpreadsheetTimeZone('Asia/Kolkata');
    files[name] = ss;
    return ss;
  }

  // 4. Tabs.
  var fileMap = [];
  ddt.forEach(function (t) {
    if (Date.now() - t0 > 300000) throw new Error('Time limit near: run setupAll again to continue. Done so far: ' + log.length + ' steps.');
    var ss = fileFor(t.schema, t.split);
    var cols = colsBy[t.schema + '.' + t.table] || [];
    var created = dtEnsureTab_(ss, t.table, cols);
    if (created) log.push('Tab ' + t.schema + '.' + t.table);
    var key = t.schema + '|' + (t.split === 'fy' ? fy : '');
    if (!fileMap.some(function (m) { return m.key === key; })) fileMap.push({ key: key, schema: t.schema, fy: t.split === 'fy' ? fy : '', id: ss.getId() });
  });
  // Remove the empty default tab that new spreadsheets start with.
  Object.keys(files).forEach(function (n) {
    var ss = files[n];
    ['Sheet1', 'Sheet 1'].forEach(function (d) {
      var sh = ss.getSheetByName(d);
      if (sh && ss.getSheets().length > 1 && sh.getLastRow() === 0) ss.deleteSheet(sh);
    });
  });

  // 5. Files map in config.
  var filesTab = cfg.getSheetByName('files');
  var existing = dtReadTab_(filesTab).rows;
  var toAdd = fileMap.filter(function (m) {
    return !existing.some(function (e) { return e.schema === m.schema && String(e.fiscal_year) === m.fy; });
  }).map(function (m) { return { schema: m.schema, fiscal_year: m.fy, spreadsheet_id: m.id, created_at: dtNow_() }; });
  if (toAdd.length) dtSetupInsert_(cfg, 'files', colsBy['cfg.files'], toAdd, null);

  // 6. Seed data (only into empty tabs).
  var seeded = dtSeed_(fileMap, colsBy, fy, cfg);
  log = log.concat(seeded);

  // 7. Scheduled jobs.
  dtEnsureTriggers_();

  props.setProperty('SETUP_DONE_AT', new Date().toISOString());
  props.setProperty('DD_VERSION', 'dd-1.0');
  Logger.log('Setup finished in ' + Math.round((Date.now() - t0) / 1000) + ' s\n' + log.join('\n'));
  return log;
}

/** Create a tab with its header row, formats, dropdowns and protection. Returns true if created. */
function dtEnsureTab_(ss, name, cols) {
  var sh = ss.getSheetByName(name);
  var header = cols.map(function (c) { return c.column; });
  if (sh) {
    var have = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
    if (have.join('|') === header.join('|')) return false;
    if (sh.getLastRow() > 1) throw new Error('Tab ' + ss.getName() + '.' + name + ' has data but its header differs from the dictionary. Needs a migration.');
    sh.clear();
  } else {
    sh = ss.insertSheet(name);
  }
  if (sh.getMaxColumns() < header.length) sh.insertColumnsAfter(sh.getMaxColumns(), header.length - sh.getMaxColumns());
  if (sh.getMaxColumns() > header.length) sh.deleteColumns(header.length + 1, sh.getMaxColumns() - header.length);
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#0F5E57').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  var n = Math.min(sh.getMaxRows(), DT.MAX_ROWS_FORMAT) - 1;
  cols.forEach(function (c, i) {
    var rng = sh.getRange(2, i + 1, n, 1);
    var ty = String(c.type);
    if (/^numeric|integer|smallint|bigint/.test(ty)) {
      rng.setNumberFormat(/18,2/.test(ty) ? '#,##0.00' : '0.######');
    } else if (ty === 'date') {
      rng.setNumberFormat('dd-mm-yyyy');
    } else if (ty === 'timestamptz') {
      rng.setNumberFormat('dd-mm-yyyy hh:mm:ss');
    } else if (ty !== 'boolean') {
      rng.setNumberFormat('@');
    }
    if (c.choices && String(c.choices).length) {
      var list = String(c.choices).split(',').map(function (s) { return s.trim(); }).filter(String);
      if (list.length && list.join(',').length < 500) {
        rng.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build());
      }
    }
  });
  sh.protect().setDescription('DigiTrans: change data only through the app').setWarningOnly(true);
  return true;
}

/** Insert rows into a tab during setup, filling standard columns. */
function dtSetupInsert_(ss, tab, cols, objs, ctx) {
  var sh = ss.getSheetByName(tab);
  var header = cols.map(function (c) { return c.column; });
  var now = dtNow_();
  var userId = ctx && ctx.userId ? ctx.userId : '';
  var rows = objs.map(function (o) {
    var full = {};
    Object.keys(o).forEach(function (k) { full[k] = o[k]; });
    if (!full.id) full.id = dtUuid_();
    if (header.indexOf('company_id') >= 0 && !('company_id' in o) && ctx && ctx.companyId) full.company_id = ctx.companyId;
    if (header.indexOf('branch_id') >= 0 && !('branch_id' in o) && ctx && ctx.branchId) full.branch_id = ctx.branchId;
    full.version = 1;
    full.created_by = userId; full.updated_by = userId;
    full.created_at = now; full.updated_at = now;
    full.tx_id = 'setup';
    o.id = full.id;
    return header.map(function (h) { return full[h] === undefined || full[h] === null ? '' : full[h]; });
  });
  if (rows.length) {
    var start = sh.getLastRow() + 1;
    var need = start + rows.length - 1 - sh.getMaxRows();
    if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 200);
    sh.getRange(start, 1, rows.length, header.length).setValues(rows);
  }
  return objs;
}

function dtEnsureTriggers_() {
  var want = { jobDispatcher15: 15 };
  var have = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  if (have.indexOf('jobDispatcher') < 0) ScriptApp.newTrigger('jobDispatcher').timeBased().everyMinutes(15).create();
  if (have.indexOf('jobNightly') < 0) ScriptApp.newTrigger('jobNightly').timeBased().atHour(1).everyDays(1).inTimezone('Asia/Kolkata').create();
  if (have.indexOf('jobHourly') < 0) ScriptApp.newTrigger('jobHourly').timeBased().everyHours(1).create();
}

/** Placeholders until the Jobs module is added in the next code drop. */
function jobDispatcher() {}
function jobNightly() {}
function jobHourly() {}
