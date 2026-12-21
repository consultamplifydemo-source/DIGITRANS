/**
 * DigiTrans — setup. Run setupAll() once from the editor.
 * Safe to run again: it creates only what is missing and never deletes data.
 * If it stops at the 6-minute limit, run it again; it continues where it stopped.
 */

var DD_SOURCE_TABS = ['module', 'profile_module', 'permission', 'role', 'role_permission', 'ui_action', 'ui_text'];

/**
 * How a tab that already holds data moves to a new dictionary shape. Columns are matched by name.
 * rename: old → new name. drop: columns that may go (their values are kept in ctx.dropped for the upgrade steps).
 * Any other column that disappears while it still holds data stops setup, so nothing is lost silently.
 */
var DT_MIGRATIONS = {
  'mdm.company': { rename: { logo_document_id: 'logo_drive_file' } },
  'mdm.party_contact': { drop: ['phone', 'email'] },            // now rows in mdm.party_contact_point
  'cfg.module_switch': { drop: ['locked_by_digitrans'] },       // only DigiTrans switches modules now
  'mdm.hsn_sac': { rename: { suggested_tax_code_id: 'tax_code_id' } },   // the HSN code now carries the verified rate
  'mdm.number_series': { drop: ['prefix', 'padding'] },         // replaced by a pattern such as SO/{FY}/####
  'purchase.quick_purchase': { rename: { vehicle: 'asset_note' } }   // Drop 23.1: a repair names its asset, not only a vehicle
};
var DT_NEW_COLUMN_DEFAULTS = { country_code: 'IN', has_whatsapp: false, tax_inclusive: false };

/** Drop 24.5: set-up writes outside any save lock: once they are sent (flush, also when a run stops at the time limit), the marks of the
 *  tables they wrote are renewed again, so a list read while they were held back is not taken as up to date. */
function setupAll() {
  try { return dtSetupAllRun_(); } finally { dtFlushRenew_(); dtSetupDropCaches_(); }
}
/**
 * Jobs 10 (ported from the Purchase & Stores app's pass 10): setupAll writes the dictionary, captions, settings and the files list
 * straight to the sheets. The copies the app keeps in the script cache are dropped at its end, once its writes are sent (also when it stops near
 * the time limit): the dictionary and the files list (else a system used between a deployment and its setupAll goes on reading the old
 * dictionary, cached under the new version, for up to six hours) and every table's cached rows and change mark, in a few cache trips.
 */
function dtSetupDropCaches_() {
  try {
    Cache_.drop('dd' + (DT.DD_VERSION || '')); Cache_.drop('files'); Config._dd = null; Config._files = null;
    if (typeof Store === 'undefined' || !Store._tk) return;
    var fulls = Object.keys(Config.dd().tables), m = {}, n = 0, c = CacheService.getScriptCache();
    var put = function () { if (n) { try { c.putAll(m, 21600); } catch (e) { try { c.removeAll(Object.keys(m)); } catch (e2) {} } } m = {}; n = 0; };
    fulls.forEach(function (f) {
      delete Store._memo[f]; delete Store._known[f]; if (Store._byId) delete Store._byId[f]; if (Store._raw) delete Store._raw[f]; if (Store._old) delete Store._old[f];
      m[Store._tk(f) + ':n'] = '0'; m[Store._vk(f)] = Utilities.getUuid(); m[Store._sk(f)] = Utilities.getUuid(); n++;
      if (n >= 100) put();
    });
    put();
    if (Store._meta) Store._meta = {};
    if (typeof dtUiHashKey_ === 'function') c.removeAll(['en', 'hi', 'ml'].map(dtUiHashKey_));
  } catch (e) {}
}
/**
 * 18 Dec 2026: where setupAll has got to, kept in script property SETUP_STEP as it goes ('<what> at <s> s'), so a run that Google stops at
 * six minutes (Exceeded maximum execution time, no error of our own) still says where it was; healthCheck shows it. A mark is written at
 * most every 5 seconds unless forced, so it costs little.
 */
var DT_SETUP_T0_ = 0, DT_SETUP_MARKED_ = 0, DT_SETUP_TRAIL_ = [];
function dtSetupMark_(what, force) {
  if (!DT_SETUP_T0_) return;
  var now = Date.now(); if (!force && now - DT_SETUP_MARKED_ < 5000) return;
  DT_SETUP_MARKED_ = now;
  var line = String(what).slice(0, 200) + ' at ' + Math.round((now - DT_SETUP_T0_) / 1000) + ' s';
  DT_SETUP_TRAIL_.push(line); if (DT_SETUP_TRAIL_.length > 60) DT_SETUP_TRAIL_.shift();   // the last marks, so the step that takes the time shows
  try { var pp = PropertiesService.getScriptProperties(); pp.setProperty('SETUP_STEP', line); pp.setProperty('SETUP_TRAIL', DT_SETUP_TRAIL_.join('\n')); } catch (e) {}
}
function dtSetupAllRun_() {
  var t0 = Date.now(); DT_SETUP_T0_ = t0; DT_SETUP_MARKED_ = 0; DT_SETUP_TRAIL_ = [];
  dtSetupMark_('started', true);
  var log = [];
  var root = dtFolder_(dtRootPath_(), false);
  var cfgFolder = dtFolder_(dtRootPath_().concat(['config']), false);
  var dataFolder = dtFolder_(dtRootPath_().concat(['data']), false);
  var cfgFile = dtFindSheetFile_(cfgFolder, dtConfigName_());
  if (!cfgFile) throw new Error('Put the data dictionary in DigiTrans › demo › config as a Google Sheet named ' + dtConfigName_());
  var cfg = SpreadsheetApp.openById(cfgFile.getId());
  cfg.setSpreadsheetTimeZone('Asia/Kolkata');
  var props = dtProps_();
  props.setProperty('ROOT_ID', root.getId());
  props.setProperty('CONFIG_ID', cfg.getId());
  props.setProperty('DOCS_FOLDER_ID', dtFolder_(dtRootPath_().concat(['documents']), false).getId());
  props.setProperty('BACKUP_FOLDER_ID', dtFolder_(dtRootPath_().concat(['backup']), false).getId());
  if (!props.getProperty('ENC_KEY')) props.setProperty('ENC_KEY', dtRandomToken_() + dtRandomToken_());

  // 1. Keep the dictionary's catalogue tabs as read-only sources named dd_<tab>,
  //    and bring them up to the dictionary shipped with this code (Dictionary.gs).
  DD_SOURCE_TABS.forEach(function (name) {
    var sh = cfg.getSheetByName(name);
    if (sh && sh.getRange(1, 1).getValue() !== 'id') sh.setName('dd_' + name);
  });
  dtSetupMark_('dictionary', true);
  var ddSynced = dtSyncDictionary_(cfg, props);
  if (ddSynced) log.push('Dictionary updated to ' + ddSynced);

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
    var name = dtClient_() + '_' + schema + (split === 'fy' ? '_' + fy : '');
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
  var fileMap = [], mctx = { dropped: {} };
  // Resumable: the tabs already brought up to this dictionary are remembered (SETUP_TABS = version|count), so a run that
  // stops at the time limit carries on where it stopped, and a run after a finished one skips the tab checks altogether.
  var ver = props.getProperty('DD_VERSION') || '', stamp = String(props.getProperty('SETUP_TABS') || ''), doneTabs = 0;
  if (stamp.indexOf(ver + '|') === 0) doneTabs = stamp.split('|')[1] === 'all' ? ddt.length : Number(stamp.split('|')[1]) || 0;
  ddt.forEach(function (t, i) {
    var ss = fileFor(t.schema, t.split);
    var key0 = t.schema + '|' + (t.split === 'fy' ? fy : '');
    if (i < doneTabs && !(t.split === 'fy' && !ss.getSheetByName(t.table))) { if (!fileMap.some(function (m) { return m.key === key0; })) fileMap.push({ key: key0, schema: t.schema, fy: t.split === 'fy' ? fy : '', id: ss.getId() }); return; }
    if (i > doneTabs && i % 25 === 0) props.setProperty('SETUP_TABS', ver + '|' + i);   // tabs before i are done: a run Google stops keeps them
    dtSetupMark_('tab ' + i + ' ' + t.schema + '.' + t.table, i % 25 === 0);
    if (Date.now() - t0 > 270000) {
      props.setProperty('SETUP_TABS', ver + '|' + i);
      throw new Error('Time limit near: run setupAll again to continue. Tabs checked so far: ' + i + ' of ' + ddt.length + (log.length ? ' (' + log.join('; ') + ')' : '') + '.');
    }
    var cols = colsBy[t.schema + '.' + t.table] || [];
    var full = t.schema + '.' + t.table;
    if (typeof dtRepairSheet_ === 'function' && DD18_COLUMNS_[full]) {   // mend rows shifted by the 7.0 upgrade before the columns change again
      var nFix = dtRepairSheet_(full, ss.getSheetByName(t.table)); if (nFix) log.push('Rows put back in their columns: ' + full + ' (' + nFix + ')');
    }
    var created = dtEnsureTab_(ss, t.table, cols, DT_MIGRATIONS[full], mctx, full);
    if (created === 'migrated') log.push('Columns updated: ' + full);
    else if (created === 'choices') log.push('Choices updated: ' + full);
    else if (created) log.push('Tab ' + full);
    var key = t.schema + '|' + (t.split === 'fy' ? fy : '');
    if (!fileMap.some(function (m) { return m.key === key; })) fileMap.push({ key: key, schema: t.schema, fy: t.split === 'fy' ? fy : '', id: ss.getId() });
  });
  props.setProperty('SETUP_TABS', ver + '|all');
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

  if (Date.now() - t0 > 240000) throw new Error('Time limit near: all tabs are up to date; run setupAll once more to finish (seed and repair).');
  dtSetupMark_('repair', true);
  // 5b. Rows written in an older column order while the tabs were being upgraded go back to their columns.
  if (typeof repairShiftedRows === 'function') log = log.concat(repairShiftedRows(function (full) {
    var sc = full.split('.')[0], tb = full.split('.')[1], hit = ddt.filter(function (x) { return x.schema === sc && x.table === tb; })[0];
    if (!hit) return null;
    var name = sc === 'cfg' ? null : dtClient_() + '_' + sc + (hit.split === 'fy' ? '_' + fy : '');
    var ss = sc === 'cfg' ? cfg : files[name]; return ss ? ss.getSheetByName(tb) : null;
  }));
  // 6. Seed data (only into empty tabs).
  dtSetupMark_('seed', true);
  var seeded = dtSeed_(fileMap, colsBy, fy, cfg, mctx);
  log = log.concat(seeded);
  // 6b. Drop 8.6.1: set-up rows an upgrade added to the first company are added to the other group companies too.
  dtSetupMark_('group top-up', true);
  if (typeof dtGroupTopUp_ === 'function') log = log.concat(dtGroupTopUp_());

  // 7. Scheduled jobs.
  dtSetupMark_('triggers', true);
  if (props.getProperty('COPY_KIND') !== 'records') dtEnsureTriggers_();   // Drop 12.2: a copy with the records does nothing by itself

  props.setProperty('SETUP_DONE_AT', new Date().toISOString());
  dtSetupMark_('finished', true);
  props.setProperty('DD_VERSION', typeof DT_DICTIONARY_VERSION !== 'undefined' ? DT_DICTIONARY_VERSION : 'dd-1.0');
  Logger.log('Setup finished in ' + Math.round((Date.now() - t0) / 1000) + ' s\n' + log.join('\n'));
  return log;
}

/** Create a tab with its header row, formats, dropdowns and protection. Returns true if created. */
/**
 * Make a tab match the dictionary. Returns false (already right), true (built) or 'migrated' (data kept, columns changed).
 */
function dtEnsureTab_(ss, name, cols, mig, mctx, full) {
  var sh = ss.getSheetByName(name);
  var header = cols.map(function (c) { return c.column; });
  var rows = [];
  if (sh) {
    var have = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
    if (have.join('|') === header.join('|')) return dtSyncChoices_(sh, cols) ? 'choices' : false;   // same columns: bring drop-down lists up to date
    if (sh.getLastRow() > 1) rows = dtMigrateRows_(sh, have, header, mig || {}, mctx, full || name);
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearDataValidations();
    sh.clear();
  } else {
    sh = ss.insertSheet(name);
  }
  if (sh.getMaxColumns() < header.length) sh.insertColumnsAfter(sh.getMaxColumns(), header.length - sh.getMaxColumns());
  if (sh.getMaxColumns() > header.length) sh.deleteColumns(header.length + 1, sh.getMaxColumns() - header.length);
  if (sh.getMaxRows() < rows.length + 2) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 200 - sh.getMaxRows());
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#0F5E57').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  var n = Math.max(rows.length, Math.min(sh.getMaxRows(), DT.MAX_ROWS_FORMAT) - 1);
  // formats before values, so codes such as PIN codes and phone numbers stay text
  cols.forEach(function (c, i) {
    var rng = sh.getRange(2, i + 1, n, 1), ty = String(c.type);
    if (/^numeric|integer|smallint|bigint/.test(ty)) rng.setNumberFormat(/18,2/.test(ty) ? '#,##0.00' : '0.######');
    else if (ty === 'date') rng.setNumberFormat('dd-mm-yyyy');
    else if (ty === 'timestamptz') rng.setNumberFormat('dd-mm-yyyy hh:mm:ss');
    else if (ty !== 'boolean') rng.setNumberFormat('@');
  });
  if (rows.length) sh.getRange(2, 1, rows.length, header.length).setValues(rows);
  dtSyncChoices_(sh, cols, true);
  var tf = full || (cols[0] && cols[0].schema ? cols[0].schema + '.' + cols[0].table : ''); if (tf) { try { Store.forget(tf); } catch (e) {} }   // Drop 24.5: a tab built or rebuilt renews its change mark
  if (!sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) sh.protect().setDescription('DigiTrans: change data only through the app').setWarningOnly(true);
  return rows.length ? 'migrated' : true;
}

/** The drop-down list a choice column should have ([] = none). */
function dtChoiceList_(c) {
  if (!c.choices || !String(c.choices).length) return [];
  var list = String(c.choices).split(',').map(function (x) { return x.trim(); }).filter(String);
  return list.join(',').length < 500 ? list : [];
}
/**
 * Make each choice column's drop-down match the dictionary. A dictionary that adds a choice (a new document type, a new status)
 * must widen the list on tabs that already exist, or the first row using the new value is refused by Sheets.
 * Returns true when any list changed. force: set every list (a freshly built tab).
 */
function dtSyncChoices_(sh, cols, force) {
  var n = Math.max(sh.getLastRow() - 1, Math.min(sh.getMaxRows(), DT.MAX_ROWS_FORMAT) - 1, 1), changed = false;
  var dvs = force || !cols.length ? [] : sh.getRange(2, 1, 1, cols.length).getDataValidations()[0];   // one read for the whole row
  cols.forEach(function (c, i) {
    var want = dtChoiceList_(c);
    if (!force) {
      var dv = dvs[i], have = [];
      if (dv && dv.getCriteriaValues) { var cv = dv.getCriteriaValues(); have = cv && cv[0] && cv[0].map ? cv[0].map(String) : []; }
      if (have.join(',') === want.join(',')) return;
    }
    var rng = sh.getRange(2, i + 1, n, 1);
    if (want.length) rng.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(want, true).setAllowInvalid(false).build());
    else if (!force) rng.clearDataValidations();
    changed = true;
  });
  return changed;
}

/** Re-order a tab's rows into the new header by column name (see DT_MIGRATIONS). */
function dtMigrateRows_(sh, have, header, mig, mctx, full) {
  var data = sh.getRange(1, 1, sh.getLastRow(), have.length).getValues().slice(1)
    .filter(function (r) { return r.some(function (v) { return v !== '' && v !== null; }); });
  var rename = mig.rename || {}, drop = mig.drop || [], idx = {};
  have.forEach(function (h, i) { if (h) idx[rename[h] || h] = i; });
  have.forEach(function (h, i) {
    var to = rename[h] || h;
    if (!h || header.indexOf(to) >= 0) return;
    var used = data.some(function (r) { return r[i] !== '' && r[i] !== null; });
    if (used && drop.indexOf(h) < 0) throw new Error('Tab ' + full + ': column ' + h + ' holds data but is not in the dictionary. Add it to DT_MIGRATIONS first.');
  });
  if (drop.length && mctx) {
    var keep = mctx.dropped[full] = [];
    data.forEach(function (r) { var o = { id: r[idx.id] }; drop.forEach(function (d) { if (idx[d] !== undefined) o[d] = r[idx[d]]; }); keep.push(o); });
  }
  return data.map(function (r) {
    return header.map(function (h) {
      if (idx[h] !== undefined) return r[idx[h]] === null ? '' : r[idx[h]];
      return DT_NEW_COLUMN_DEFAULTS.hasOwnProperty(h) ? DT_NEW_COLUMN_DEFAULTS[h] : '';
    });
  });
}

/**
 * Write the dictionary shipped in Dictionary.gs into demo_config (dd_table, dd_column and the dd_<catalogue> tabs)
 * when its version is newer than the one recorded. Returns the version written, or ''.
 */
function dtSyncDictionary_(cfg, props) {
  if (typeof DT_DICTIONARY_Z === 'undefined') return '';
  var have = cfg.getSheetByName('dd_table') && props.getProperty('DD_VERSION');
  if (have === DT_DICTIONARY_VERSION) return '';
  var DD = dtDictionary_();   // Drop 19.78: unpacked only here
  Object.keys(DD.tabs).forEach(function (name) {
    var rows = DD.tabs[name];
    var tab = /^dd_|^README$|^checks$/.test(name) ? name : 'dd_' + name;
    var sh = cfg.getSheetByName(tab) || cfg.insertSheet(tab);
    var w = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 1);
    sh.getRange(1, 1, Math.max(1, sh.getMaxRows()), Math.max(1, sh.getMaxColumns())).clearDataValidations();
    sh.clear();
    if (sh.getMaxColumns() < w) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns());
    if (sh.getMaxRows() < rows.length + 1) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 10 - sh.getMaxRows());
    sh.getRange(1, 1, rows.length, w).setValues(rows.map(function (r) { var x = r.slice(); while (x.length < w) x.push(''); return x; }));
    sh.getRange(1, 1, 1, w).setFontWeight('bold');
  });
  props.setProperty('DD_VERSION', DD.version);
  return DD.version;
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
    if (cols[0] && cols[0].schema) { try { Store.forget(cols[0].schema + '.' + cols[0].table); } catch (e) {} }   // Drop 24.5: the change mark is renewed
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

/** Every 15 minutes: finish or report saves that were cut off mid-write. */
function jobDispatcher() { try { return jobDispatcherRun_.apply(this, arguments); } finally { dtFlushRenew_(); } }   // Drop 24.5: writes sent, then their marks renewed
function jobDispatcherRun_() {
  var user = Jobs.sysUser(); if (!user) return;
  Jobs.run('recovery', function () { return dtRecoverTx_(user); });
  if (typeof dtDocReadJob_ === 'function') Jobs.eachCompany(function (u, sfx) { Jobs.run('doc_read' + sfx, function () { return dtDocReadJob_(u); }); });   // Drop 17.3
  if (typeof dtVendorPortalJob_ === 'function') Jobs.eachCompany(function (u, sfx) { Jobs.run('vendor_portal' + sfx, function () { return dtVendorPortalJob_(u); }); });   // Drop 19.78: RFQs whose quotes just opened
  if (typeof dtBookEscalate_ === 'function') Jobs.eachCompany(function (u, sfx) { Jobs.run('book_escalate' + sfx, function () { return dtBookEscalate_(u); }); });   // Drop 19.77: online requests nobody has decided move up
  if (typeof dtQuickNightly_ === 'function') Jobs.eachCompany(function (u, sfx) { Jobs.run('quick' + sfx, function () { return dtQuickNightly_(u); }); });   // Drop 23: an emergency with no bill after 20 hours
}
/** Nightly (1 am): rates and settings dated today take effect; purchase, lab, scoring, job work and cheque follow-ups; reminders;
 *  the integrity check and the backup; then auto-archiving with the time left. Each step runs on its own (Jobs.run). */
function jobNightly() { try { return jobNightlyRun_.apply(this, arguments); } finally { dtFlushRenew_(); } }   // Drop 24.5: writes sent, then their marks renewed
function jobNightlyRun_() {
  var started = Date.now(), first = Jobs.sysUser(); if (!first) return;
  // group-wide: cut-off saves and the GST rate book (kept for the whole group)
  Jobs.run('recovery', function () { return dtRecoverTx_(first); });
  if (typeof dtYearFiles_ === 'function') Jobs.run('year_files', function () { return dtYearFiles_(); });   // Drop 10.8
  Jobs.run('gst_rates', function () { return dtHsnPromote_(first); });
  // Drop 8.6.1: every other step once per group company, with that company in scope
  Jobs.eachCompany(function (user, sfx) { jobNightlyFor_(user, sfx, started); });
  Jobs.run('backup', function () { return dtBackup_(first); });
}
function jobNightlyFor_(user, sfx, started) {
  var run = function (job, fn) { return Jobs.run(job + sfx, fn); };
  run('settings', function () { return typeof dtSettingsPromote_ === 'function' ? dtSettingsPromote_(user) : 0; });
  if (typeof dtPeNightly_ === 'function') run('period_end', function () { return dtPeNightly_(user); });   // Drop 10.8
  if (typeof dtMisNightly_ === 'function') run('reporting', function () { return dtMisNightly_(user); });   // Drop 12.1
  if (typeof dtInvNightly_ === 'function') run('investments', function () { return dtInvNightly_(user); });   // Drop 11.3
  if (typeof dtBorNightly_ === 'function') run('borrowings', function () { return dtBorNightly_(user); });   // Drop 11.2
  if (typeof dtWorkNightly_ === 'function') run('work', function () { return dtWorkNightly_(user); });   // Drop 13.2
  if (typeof dtContractNightly_ === 'function') run('contracts2', function () { return dtContractNightly_(user); });   // Drop 16.1
  if (typeof dtRecordsNightly_ === 'function') run('records', function () { return dtRecordsNightly_(user); });   // Drop 16.4
  if (typeof dtCrmNightly_ === 'function') run('crm', function () { return dtCrmNightly_(user); });   // Drop 13.1
  if (typeof dtBudgetNightly_ === 'function') run('budgets', function () { return dtBudgetNightly_(user); });   // Drop 11.1
  if (typeof dtChequesNightly_ === 'function') run('cheques', function () { return dtChequesNightly_(user); });   // Drop 10.4
  if (typeof dtItcHoldNightly_ === 'function') run('itc_180', function () { return dtItcHoldNightly_(user); });   // Drop 17.7
  if (typeof dtSourcingNightly_ === 'function') run('sourcing', function () { return dtSourcingNightly_(user); });
  if (typeof dtDocExpiryNightly_ === 'function') run('documents', function () { return dtDocExpiryNightly_(user); });   // Drop 17.2
  if (typeof dtLabNightly_ === 'function') run('lab', function () { return dtLabNightly_(user); });
  if (typeof dtScoringNightly_ === 'function') run('scoring', function () { return dtScoringNightly_(user); });
  if (typeof dtJobNightly_ === 'function') run('job_work', function () { return dtJobNightly_(user); });
  if (typeof dtReceivablesNightly_ === 'function') run('cheques', function () { return dtReceivablesNightly_(user); });
  if (typeof dtReturnsNightly_ === 'function') run('quarantine', function () { return dtReturnsNightly_(user); });
  if (typeof dtBatchNightly_ === 'function') run('batches', function () { return dtBatchNightly_(user); });
  if (typeof dtPcNightly_ === 'function') run('count_abc', function () { return dtPcNightly_(user); });
  if (typeof dtStoresMail_ === 'function') run('stores_report', function () { return dtStoresMail_(user); });
  if (typeof dtHrNightly_ === 'function') run('hr_moves_exits', function () { return dtHrNightly_(user); });
  if (typeof dtAttNightly_ === 'function') run('attendance', function () { return dtAttNightly_(user); });
  if (typeof dtRecNightly_ === 'function') run('recruitment', function () { return dtRecNightly_(user); });
  if (typeof dtLeaveNightly_ === 'function') run('leave', function () { return dtLeaveNightly_(user); });
  if (typeof dtExitNightly_ === 'function') run('exits', function () { return dtExitNightly_(user); });
  if (typeof dtTrNightly_ === 'function') run('transfers', function () { return dtTrNightly_(user); });
  if (typeof dtFltNightly_ === 'function') run('fleet', function () { return dtFltNightly_(user); });   // Drop 21.3
  if (typeof dtEnrNightly_ === 'function') run('fees', function () { return dtEnrNightly_(user); });   // Drop 21.9
  if (typeof dtLoyNightly_ === 'function') run('loyalty', function () { return dtLoyNightly_(user); });   // Drop 21.11
  if (typeof dtLendNightly_ === 'function') run('lending', function () { return dtLendNightly_(user); });   // Drop 21.16
  if (typeof dtPrpNightly_ === 'function') run('rent', function () { return dtPrpNightly_(user); });   // Drop 21.17
  if (typeof dtRndNightly_ === 'function') run('rnd', function () { return dtRndNightly_(user); });   // Drop 26
  if (typeof dtQuickNightly_ === 'function') run('quick', function () { return dtQuickNightly_(user, true); });   // Drop 23: also overdue reviews and shops to register
  run('reminders', function () { return dtReminders_(user); });
  run('integrity', function () { return dtIntegrityCheck_(user); });
  run('archive', function () { return dtArchiveNightly_(user, started); });
}
/** Hourly: the day-end stock sheet opens at its time; a count missed by the cut-off is escalated; approvals waiting too long are reminded and escalated. */
function jobHourly() { try { return jobHourlyRun_.apply(this, arguments); } finally { dtFlushRenew_(); } }   // Drop 24.5: writes sent, then their marks renewed
function jobHourlyRun_() {
  if (!Jobs.sysUser()) return;
  if (typeof dtCapsAllJob_ === 'function') Jobs.run('all_capitals', function () { return dtCapsAllJob_(Jobs.sysUser()); });   // 21 Dec 2026: old records of a company on all capitals
  Jobs.eachCompany(function (user, sfx) {
    if (typeof dtCountHourly_ === 'function') Jobs.run('day_end_count' + sfx, function () { return dtCountHourly_(user); });
    if (typeof dtTicketHourly_ === 'function') Jobs.run('tickets' + sfx, function () { return dtTicketHourly_(user); });   // Drop 15.1
    if (typeof dtApprovalReminders_ === 'function') Jobs.run('approval_reminders' + sfx, function () { return dtApprovalReminders_(user); });
  });
}
