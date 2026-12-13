/**
 * Drop 10.8 (design work/drop10/accounts-design.md): month end and year end. The Sales app keeps only what the rest of the app needs; the
 * Month and year end screen (month locks, recurring vouchers, closing stock, closing the year) is in the Finance app.
 * - Year files: tables split by year (journals, stock ledger, edit log, notices) are read across every year kept (Store, Core.gs) and
 *   written in the file of the year they are entered. dtYearFiles_ (nightly) makes a new year's files on 1 April; until they exist the
 *   last year's are used. dtPeNewYear_ makes the financial year itself a month before it starts.
 * - Months: locks per month and area (fin.period_lock) are read by Ledger.checkOpen through PE_AREA_.
 */
var PE_AREA_ = { C3: 'sales', X10: 'sales', X1: 'purchase', C5: 'bank' };   // sales: stock moves keep the full system's purchase area

/* ---------------------------------------------------------------- new year: files and the year itself */
/** Make this year's files with all their tabs, when they are missing. Returns the number of files made. */
function dtYearFiles_() {
  var cur = dtFyLabel_(), files = Config.files(), need = {}, made = 0;
  Object.keys(Config.dd().tables).forEach(function (k) { var t = Config.dd().tables[k]; if (t.split === 'fy' && !files[t.schema + '|' + cur]) (need[t.schema] = need[t.schema] || []).push(t.table); });
  if (!Object.keys(need).length) return 0;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return 0;
  try {
    Config._files = null; Cache_.drop('files'); files = Config.files();
    var cfg = Config.configSS(), cols = {}, root = dtFolder_(dtRootPath_().concat(['data']), true), it = root.getFoldersByName(cur), folder = it.hasNext() ? it.next() : root.createFolder(cur);
    dtReadTab_(cfg.getSheetByName('dd_column')).rows.forEach(function (c) { var k = c.schema + '.' + c.table; (cols[k] = cols[k] || []).push(c); });
    Object.keys(need).forEach(function (schema) {
      if (files[schema + '|' + cur]) return;
      var name = dtClient_() + '_' + schema + '_' + cur, f = dtFindSheetFile_(folder, name), ss = f ? SpreadsheetApp.openById(f.getId()) : SpreadsheetApp.create(name);
      if (!f) DriveApp.getFileById(ss.getId()).moveTo(folder);
      ss.setSpreadsheetTimeZone('Asia/Kolkata');
      need[schema].forEach(function (tb) { var list = cols[schema + '.' + tb].sort(function (a, b) { return a.pos - b.pos; }); if (!ss.getSheetByName(tb)) dtEnsureTab_(ss, tb, list); });
      ['Sheet1', 'Sheet 1'].forEach(function (d) { var sh = ss.getSheetByName(d); if (sh && ss.getSheets().length > 1 && sh.getLastRow() === 0) ss.deleteSheet(sh); });
      // listed only when every tab is there, so nobody writes into a half-made file
      var ft = cfg.getSheetByName('files'), fh = ft.getRange(1, 1, 1, ft.getLastColumn()).getValues()[0], row = { id: dtUuid_(), schema: schema, fiscal_year: cur, spreadsheet_id: ss.getId(), created_at: new Date(), version: 1, created_by: '', updated_by: '', updated_at: new Date(), deleted_at: '', tx_id: 'new_year' };
      ft.getRange(ft.getLastRow() + 1, 1, 1, fh.length).setValues([fh.map(function (h) { return row[h] === undefined ? '' : row[h]; })]);
      need[schema].forEach(function (tb) { Store.forget(schema + '.' + tb); });   // Drop 24.5: the tables now read a new year's tab
      made++;
    });
    if (made) Store.forget('cfg.files');
    Cache_.drop('files'); Config._files = null; Store._memo = {}; Store._known = {};
  } finally { dtUnlock_(lock); }
  return made;
}
/** The next financial year, once it starts within a month (or when asked for). */
function dtPeNewYear_(user, force) {
  var ys = dtPeYearRows_(user), last = ys[ys.length - 1], n = 0; if (!last) return 0;
  while (n < 5) {
    var start = dtAddDays_(dtDay_(last.end_date), 1); if (!(force && n === 0 && start <= dtAddDays_(dtDay_(), 100)) && start > dtAddDays_(dtDay_(), 31)) break;
    var row = { name: dtFyLabel_(start), start_date: start, end_date: new Date(start.getFullYear() + 1, start.getMonth(), start.getDate() - 1), status: 'open' };
    Tx.run('new_year', user, function (tx) { last = tx.insert('mdm.fiscal_year', row); tx.log('mdm.fiscal_year', last.id, 'commit', 'Financial year ' + row.name); }); n++;
  }
  return n;
}
function dtPeYearRows_(user) { return Store.find('mdm.fiscal_year', function (y) { return y.company_id === user.companyId; }).sort(function (a, b) { return dtDay_(a.start_date) - dtDay_(b.start_date); }); }

function dtPeNightly_(user) {
  return { years: dtPeNewYear_(user) };
}

