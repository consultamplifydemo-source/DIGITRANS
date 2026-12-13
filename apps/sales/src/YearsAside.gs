/**
 * Drop 12.4: old years set aside. Every year's journals and stock movements used to be read each time; a year that ended more than a year
 * ago and is closed can be set aside, so everyday work reads this year, the last one and what is carried forward.
 * - Nothing is moved or deleted: the year's file stays as it is. A carry file (cfg.files fiscal_year carry) stands in for it: entries that
 *   later work may still touch are copied whole (dtAsideKeep_), the rest become one balanced entry a year and company (ledger, party,
 *   employee, cost centre, asset, loan), dated the year's last day, and one movement per item, place and batch. Movements of batches still held stay.
 * - Which years: script property ASIDE_THROUGH (2024-25 = that year and those before it). Store._years (Core.gs) reads the carry instead.
 * - The figures are checked first: every ledger and party balance and every stock quantity must come out the same, or nothing is set aside.
 * - A report of an old date, a document of an old year and the whole edit log are read from the old files (Store.withAside; api() does it
 *   when the request names an old date). Bring back empties the carry: the old files are read again.
 * The Sales app keeps only the reading side: years are set aside and brought back (aside.set, aside.back) from the Finance app's year end.
 */
var ASIDE_TABLES_ = ['fin.journal_entry', 'fin.journal_line', 'fin.journal_tax_line', 'purchase.stock_ledger'];

/** The last year set aside, or ''. Read once per run. */
var DT_ASIDE_ = null;
function dtAside_() { if (DT_ASIDE_ === null) { try { DT_ASIDE_ = dtProps_().getProperty('ASIDE_THROUGH') || ''; } catch (e) { DT_ASIDE_ = ''; } } return DT_ASIDE_; }

function dtFyEnd_(label) { return new Date(Number(String(label).slice(0, 4)) + 1, 2, 31); }
/** Does a request name a date (or a year) that needs the old files? A year more is read, for the figures of the year before beside it. */
function dtAsideWants_(payload) {
  var a = dtAside_(); if (!a || !payload) return false; var line = dtYmd_(new Date(dtFyEnd_(a).getFullYear() + 1, 2, 31));
  return Object.keys(payload).some(function (k) {
    var v = payload[k], m; if (typeof v !== 'string' || v.length > 40) return false;
    if ((m = /^(\d{4})-(\d{2})-\d{2}/.exec(v))) return v.slice(0, 10) <= line;
    if ((m = /^(\d{4})-(\d{2})$/.exec(v))) { var fy = ('0' + (Number(m[1]) + 1) % 100).slice(-2) === m[2] && k !== 'period'; return (fy ? m[1] + '-04-01' : v + '-01') <= line; }
    if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v)) { var y = Store.all('mdm.fiscal_year', true).filter(function (r) { return r.id === v; })[0]; return !!y && dtYmd_(dtDay_(y.start_date)) <= line; }
    return false;
  });
  ASIDE_TABLES_.forEach(function (full) { Store.forget(full); });   // Drop 24.5: the carry tabs are read as these tables
}

/** The real year tabs of a table: [{fy, sh}], oldest first. */
function dtAsideSheets_(full) { Store._read(full); var t = Config.table(full); return Config.yearKeys(t.schema).map(function (k) { return { fy: k.split('|')[1], sh: Config.open(Config.files()[k]).getSheetByName(t.table) }; }).filter(function (x) { return x.sh; }); }

/** The carry file of a schema, made when missing. */
function dtAsideFile_(schema, make) {
  var key = schema + '|carry', id = Config.files()[key]; if (id) return Config.open(id); if (!make) return null;
  var name = dtClient_() + '_' + schema + '_carry', folder = dtFolder_(dtRootPath_().concat(['data']), true), f = dtFindSheetFile_(folder, name), ss = f ? SpreadsheetApp.openById(f.getId()) : SpreadsheetApp.create(name);
  if (!f) DriveApp.getFileById(ss.getId()).moveTo(folder); ss.setSpreadsheetTimeZone('Asia/Kolkata');
  var ft = Config.configSS().getSheetByName('files'), h = ft.getRange(1, 1, 1, ft.getLastColumn()).getValues()[0], row = { id: dtUuid_(), schema: schema, fiscal_year: 'carry', spreadsheet_id: ss.getId(), created_at: new Date(), updated_at: new Date(), version: 1, tx_id: 'carry' };
  ft.getRange(ft.getLastRow() + 1, 1, 1, h.length).setValues([h.map(function (x) { return row[x] === undefined ? '' : row[x]; })]);
  Cache_.drop('files'); Config._files = null; Store.forget('cfg.files'); return ss;   // Drop 24.5: the files tab's change mark too
}

