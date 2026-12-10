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
 */
var ASIDE_TABLES_ = ['fin.journal_entry', 'fin.journal_line', 'fin.journal_tax_line', 'purchase.stock_ledger'];
var ASIDE_ACTIONS = {
  'aside.set': { p: 'mdm.fiscal_year.close', fn: function (p, u) { return apiAsideSet_(p, u); } },
  'aside.back': { p: 'mdm.fiscal_year.close', fn: function (p, u) { return apiAsideBack_(p, u); } }
};
/** The last year set aside, or ''. Read once per run. */
var DT_ASIDE_ = null;
function dtAside_() { if (DT_ASIDE_ === null) { try { DT_ASIDE_ = dtProps_().getProperty('ASIDE_THROUGH') || ''; } catch (e) { DT_ASIDE_ = ''; } } return DT_ASIDE_; }
/** The latest year that may be set aside today: two years before this one. */
function dtAsideMax_() { var y = Number(dtFyLabel_().slice(0, 4)) - 2; return y + '-' + ('0' + (y + 1) % 100).slice(-2); }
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
}

/* ---------------------------------------------------------------- making the carry */
/** The journal entries of the old files that stay as they are: later work looks at them one by one. */
function dtAsideKeep_(es, ls, ts, endOf) {
  var keep = {}, leds = {}, refs = {}, taken = {};
  Store.all('mdm.ledger', true).forEach(function (l) { if (['bank', 'cash'].indexOf(l.ledger_type) >= 0 || l.sch3_line === 'cwip') leds[l.id] = true; });
  Store.find('cfg.settings', function (s) { return ['ledger.capital_goods', 'ledger.cwip', 'ledger.fx_gain', 'ledger.fx_loss'].indexOf(s.key) >= 0; }).forEach(function (s) { leds[s.value] = true; });
  if (Config.has('fin.asset_source')) Store.all('fin.asset_source').forEach(function (s) { refs[s.journal_line_id] = true; });
  ls.forEach(function (l) { if (leds[l.ledger_id] || refs[l.id] || l.asset_id || l.loan_id) keep[l.journal_entry_id] = true; taken[l.id] = l.journal_entry_id; });
  ts.forEach(function (t) { if (t.component === 'tds' || t.component === 'tcs') keep[taken[t.journal_line_id]] = true; });   // tax deducted and collected is followed to its challan and its return
  es.forEach(function (e) { if (['opening', 'closing'].indexOf(e.voucher_type) >= 0 || !endOf(e)) keep[e.id] = true; });
  return keep;
}
/** The rows that stand in for the files up to and including the year. */
function dtAsideBuild_(upTo) {
  var read = function (full) { return dtAsideSheets_(full).filter(function (x) { return x.fy <= upTo; }).reduce(function (a, x) { return a.concat(dtReadTab_(x.sh).rows); }, []).filter(function (r) { return !r.deleted_at; }); };
  var last = dtFyEnd_(upTo), es = read('fin.journal_entry'), ls = read('fin.journal_line'), ts = read('fin.journal_tax_line'), by = {}, out = {}, now = new Date();
  var endOf = function (e) { var d = dtDay_(e.posting_date); return d > last ? null : dtFyEnd_(dtFyLabel_(d)); };
  var keep = dtAsideKeep_(es, ls, ts, endOf), keptLine = {}, sums = {}, entries = {};
  es.forEach(function (e) { by[e.id] = e; }); ASIDE_TABLES_.forEach(function (t) { out[t] = []; });
  out['fin.journal_entry'] = es.filter(function (e) { return keep[e.id]; });
  var std = function (co) { return { id: dtUuid_(), company_id: co, version: 1, created_by: '', updated_by: '', created_at: now, updated_at: now, deleted_at: '', tx_id: 'carry' }; };
  ls.forEach(function (l) {
    var e = by[l.journal_entry_id]; if (!e || keep[l.journal_entry_id]) { out['fin.journal_line'].push(l); keptLine[l.id] = true; return; }
    var end = endOf(e), ek = (e.company_id || '') + '|' + dtYmd_(end), k = [ek, l.ledger_id, l.party_id, l.employee_id, l.cost_centre_id, l.project_id, l.campaign_id, l.currency_code].map(function (x) { return x || ''; }).join('|');
    if (!entries[ek]) { var lab = dtFyLabel_(end); entries[ek] = Object.assign(std(e.company_id), { voucher_type: 'journal', voucher_no: 'BF/' + lab, posting_date: end, document_date: end, fiscal_year_id: e.fiscal_year_id, source_table: '', source_id: '', narration: 'Brought forward, ' + lab, reverses_entry_id: '', is_reversed: false, posted_at: now }); }
    var s = sums[k] = sums[k] || { ek: ek, l: l, n: 0, fx: 0 }; s.n = Ledger.r2(s.n + dtNum_(l.debit) - dtNum_(l.credit)); s.fx = Ledger.r2(s.fx + dtNum_(l.fx_amount));
  });
  Object.keys(entries).forEach(function (k) { out['fin.journal_entry'].push(entries[k]); });
  var no = {}; Object.keys(sums).forEach(function (k) {
    var s = sums[k], e = entries[s.ek]; if (Math.abs(s.n) < 0.005) return; no[e.id] = (no[e.id] || 0) + 1;
    out['fin.journal_line'].push(Object.assign(std(e.company_id), { journal_entry_id: e.id, line_no: no[e.id], ledger_id: s.l.ledger_id, debit: s.n > 0 ? s.n : 0, credit: s.n < 0 ? -s.n : 0, party_id: s.l.party_id || '', employee_id: s.l.employee_id || '', cost_centre_id: s.l.cost_centre_id || '',
      project_id: s.l.project_id || '', campaign_id: s.l.campaign_id || '', currency_code: s.l.currency_code || '', fx_amount: s.fx || '', line_narration: 'Brought forward' }));
  });
  out['fin.journal_tax_line'] = ts.filter(function (t) { return keptLine[t.journal_line_id]; });
  // stock: batches still held keep their whole story; the rest one movement per item, place, batch and year
  var held = {}, st = {}; Store.all('purchase.stock_balance').forEach(function (b) { if (b.lot_id && Math.abs(dtNum_(b.on_hand)) > 1e-6) held[b.lot_id] = true; });
  var openTr = {}; Store.find('purchase.stock_transfer', function (t) { return ['sent', 'in_transit', 'part_received'].indexOf(t.status) >= 0; }).forEach(function (t) { openTr[t.id] = true; });
  read('purchase.stock_ledger').forEach(function (m) {
    var d = dtDay_(m.movement_date); if ((m.lot_id && held[m.lot_id]) || openTr[m.source_id] || d > last) { out['purchase.stock_ledger'].push(m); return; }
    var end = dtFyEnd_(dtFyLabel_(d)), k = [m.company_id, m.branch_id, dtYmd_(end), m.item_id, m.location_id, m.lot_id, m.owner_party_id].map(function (x) { return x || ''; }).join('|'), s = st[k] = st[k] || { m: m, end: end, q: 0, v: 0 };
    s.q = dtR4_(s.q + dtNum_(m.qty_in) - dtNum_(m.qty_out)); s.v = Ledger.r2(s.v + dtNum_(m.value));
  });
  Object.keys(st).forEach(function (k) {
    var s = st[k]; if (Math.abs(s.q) < 1e-6 && Math.abs(s.v) < 0.005) return;
    out['purchase.stock_ledger'].push(Object.assign(std(s.m.company_id), { branch_id: s.m.branch_id || '', movement_date: s.end, movement_type: 'opening', item_id: s.m.item_id, location_id: s.m.location_id, lot_id: s.m.lot_id || '', qty_in: s.q > 0 ? s.q : 0, qty_out: s.q < 0 ? -s.q : 0, unit_cost: s.q ? Math.abs(s.v / s.q) : 0, value: s.v, owner_party_id: s.m.owner_party_id || '', posted_at: now }));
  });
  return out;
}
/** The real year tabs of a table: [{fy, sh}], oldest first. */
function dtAsideSheets_(full) { Store._read(full); var t = Config.table(full); return Config.yearKeys(t.schema).map(function (k) { return { fy: k.split('|')[1], sh: Config.open(Config.files()[k]).getSheetByName(t.table) }; }).filter(function (x) { return x.sh; }); }
/** Every balance the books and the stores give, to compare before and after. */
function dtAsideFigures_(rows) {
  var f = {}, je = {}, add = function (k, n) { f[k] = Math.round(((f[k] || 0) + n) * 10000) / 10000; };
  rows['fin.journal_entry'].forEach(function (e) { je[e.id] = e; });
  rows['fin.journal_line'].forEach(function (l) { var e = je[l.journal_entry_id] || {}, n = dtNum_(l.debit) - dtNum_(l.credit); add('L|' + (e.company_id || '') + '|' + l.ledger_id + '|' + (l.party_id || ''), n); add('Y|' + (e.company_id || '') + '|' + l.ledger_id + '|' + (e.posting_date ? dtFyLabel_(dtDay_(e.posting_date)) : ''), n); add('J|' + l.journal_entry_id, 0); });
  rows['purchase.stock_ledger'].forEach(function (m) { var k = m.item_id + '|' + m.location_id + '|' + (m.lot_id || ''); add('Q|' + k, dtNum_(m.qty_in) - dtNum_(m.qty_out)); add('V|' + k, dtNum_(m.value)); });
  return f;
}
function dtAsideSame_(a, b) { var bad = []; Object.keys(Object.assign({}, a, b)).forEach(function (k) { if (k.charAt(0) !== 'J' && Math.abs((a[k] || 0) - (b[k] || 0)) > 0.011) bad.push(k + ': ' + (a[k] || 0) + ' / ' + (b[k] || 0)); }); return bad; }
/** The carry file of a schema, made when missing. */
function dtAsideFile_(schema, make) {
  var key = schema + '|carry', id = Config.files()[key]; if (id) return Config.open(id); if (!make) return null;
  var name = dtClient_() + '_' + schema + '_carry', folder = dtFolder_(dtRootPath_().concat(['data']), true), f = dtFindSheetFile_(folder, name), ss = f ? SpreadsheetApp.openById(f.getId()) : SpreadsheetApp.create(name);
  if (!f) DriveApp.getFileById(ss.getId()).moveTo(folder); ss.setSpreadsheetTimeZone('Asia/Kolkata');
  var ft = Config.configSS().getSheetByName('files'), h = ft.getRange(1, 1, 1, ft.getLastColumn()).getValues()[0], row = { id: dtUuid_(), schema: schema, fiscal_year: 'carry', spreadsheet_id: ss.getId(), created_at: new Date(), updated_at: new Date(), version: 1, tx_id: 'carry' };
  ft.getRange(ft.getLastRow() + 1, 1, 1, h.length).setValues([h.map(function (x) { return row[x] === undefined ? '' : row[x]; })]);
  Cache_.drop('files'); Config._files = null; Store.forget('cfg.files'); return ss;   // Drop 24.5: the files tab's change mark too
}
function dtAsideWrite_(rows) {
  var cols = {}; dtReadTab_(Config.configSS().getSheetByName('dd_column')).rows.forEach(function (c) { var k = c.schema + '.' + c.table; if (ASIDE_TABLES_.indexOf(k) >= 0) (cols[k] = cols[k] || []).push(c); });
  ASIDE_TABLES_.forEach(function (full) {
    var ss = dtAsideFile_(full.split('.')[0], true), tab = full.split('.')[1], list = cols[full].sort(function (a, b) { return a.pos - b.pos; }); dtEnsureTab_(ss, tab, list);
    var sh = ss.getSheetByName(tab), n = sh.getLastRow() - 1, r = rows[full] || []; if (n > 0) sh.getRange(2, 1, n, sh.getLastColumn()).clearContent(); if (!r.length) return;
    var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), need = r.length + 1 - sh.getMaxRows(); if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 50);
    sh.getRange(2, 1, r.length, h.length).setValues(r.map(function (x) { return h.map(function (c) { return Store._cell(x[c]); }); }));
  });
  ASIDE_TABLES_.forEach(function (full) { Store.forget(full); });   // Drop 24.5: the carry tabs are read as these tables
}
function dtAsideForget_() { DT_ASIDE_ = null; ASIDE_TABLES_.concat(['wf.audit_log', 'wf.notification']).forEach(function (t) { Store.forget(t); }); Store._old = null; }
/** p.upTo (2024-25): set that year and every year before it aside. */
function apiAsideSet_(p, user) {
  var upTo = String(p.upTo || ''); if (!/^\d{4}-\d{2}$/.test(upTo) || upTo > dtAsideMax_()) throw new DtError('invalid', 'Only a year that ended more than a year ago can be set aside');
  var open = Store.acrossCompanies(function () { return Store.all('mdm.fiscal_year').filter(function (y) { return dtFyLabel_(dtDay_(y.start_date)) <= upTo && y.status !== 'closed'; }); }); if (open.length) throw new DtError('invalid', 'Close the year ' + open[0].name + ' first, in every company');
  var lock = LockService.getScriptLock(), n = 0, m = 0; if (!lock.tryLock(30000)) throw new DtError('busy', 'Someone is saving: try again');
  try {
    Store.acrossCompanies(function () {
      var rows = dtAsideBuild_(upTo), read = function (full, old) { return dtAsideSheets_(full).filter(function (x) { return old ? x.fy <= upTo : x.fy > upTo; }).reduce(function (a, x) { return a.concat(dtReadTab_(x.sh).rows); }, []).filter(function (r) { return !r.deleted_at; }); }, before = {}, after = {};
      ASIDE_TABLES_.forEach(function (t) { var o = read(t, true); n += o.length; m += rows[t].length; before[t] = o; after[t] = rows[t]; });
      var bad = dtAsideSame_(dtAsideFigures_(before), dtAsideFigures_(after)); if (bad.length) throw new DtError('invalid', 'The figures do not come out the same, so nothing was set aside: ' + bad.slice(0, 3).join('; '));
      dtAsideWrite_(rows);
      // what was written is read again before it counts
      var got = {}; ASIDE_TABLES_.forEach(function (t) { got[t] = dtReadTab_(dtAsideFile_(t.split('.')[0]).getSheetByName(t.split('.')[1])).rows; }); bad = dtAsideSame_(dtAsideFigures_(before), dtAsideFigures_(got)); if (bad.length) throw new DtError('invalid', 'The carried figures were not written rightly, so nothing was set aside: ' + bad.slice(0, 3).join('; '));
    });
    dtProps_().setProperty('ASIDE_THROUGH', upTo); dtAsideForget_();
  } finally { dtUnlock_(lock); }
  Tx.run('years_aside', user, function (tx) { tx.log('mdm.company', user.companyId, 'archive', 'Years up to ' + upTo + ' set aside: ' + n + ' rows stand as ' + m); });
  var out = apiPeYears_({}, user); out.asideRows = n; out.carryRows = m; return out;
}
function apiAsideBack_(p, user) {
  if (!dtAside_()) throw new DtError('invalid', 'No year is set aside'); var was = dtAside_();
  dtProps_().setProperty('ASIDE_THROUGH', ''); dtAsideForget_();
  var none = {}; dtAsideWrite_(none);
  Tx.run('years_back', user, function (tx) { tx.log('mdm.company', user.companyId, 'update', 'Years up to ' + was + ' are read again every day'); });
  return apiPeYears_({}, user);
}
