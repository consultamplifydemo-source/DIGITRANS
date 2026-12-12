/**
 * Drop 10.8 (design work/drop10/accounts-design.md): month end and year end.
 * - Year files: tables split by year (journals, stock ledger, edit log, notices) are read across every year kept (Store, Core.gs) and
 *   written in the file of the year they are entered. dtYearFiles_ (nightly) makes a new year's files on 1 April; until they exist the
 *   last year's are used. dtPeNewYear_ makes the financial year itself a month before it starts.
 * - Months: locks per month and area (fin.period_lock; Ledger.checkOpen), with a list of what is still to do.
 * - Journals that reverse themselves (fin.voucher.reverse_on), recurring vouchers and prepaid expenses spread over months
 *   (fin.recurring_voucher): made nightly as drafts in the name of who set them up; someone else posts them.
 * - Closing stock check (fin.stock_nrv): stock at the lower of cost and what it would fetch; only the change from what stands is posted
 *   (Dr stock written down / Cr provision); the stock ledger is not touched.
 * - Year: open → locked (mdm.fiscal_year.lock) → closed (mdm.fiscal_year.close, someone else): every income and expense ledger is
 *   brought to nil against ledger.reserves, dated the last day, voucher type closing. Opened again with a reason by reversing it.
 *   Statements of a year leave its own closing entry out (Finals.gs).
 */
var PERIOD_ACTIONS = {
  'pe.get': { p: 'fin.period_lock.view', fn: function (p, u) { return apiPeGet_(p, u); } },
  'pe.month': { p: 'fin.period_lock.view', fn: function (p, u) { return apiPeMonth_(p, u); } },
  'pe.lock': { p: 'fin.period_lock.edit', fn: function (p, u) { return apiPeLock_(p, u); } },
  'pe.unlock': { p: 'fin.period_lock.edit', fn: function (p, u) { return apiPeUnlock_(p, u); } },
  'pe.recurList': { p: 'fin.recurring_voucher.view', fn: function (p, u) { return apiPeRecurList_(p, u); } },
  'pe.recurSave': { p: 'fin.recurring_voucher.create', fn: function (p, u) { return apiPeRecurSave_(p, u); } },
  'pe.recurStatus': { p: 'fin.recurring_voucher.edit', fn: function (p, u) { return apiPeRecurStatus_(p, u); } },
  'pe.stock': { p: 'fin.stock_nrv.view', fn: function (p, u) { return apiPeStock_(p, u); } },
  'pe.stockSave': { p: 'fin.stock_nrv.create', fn: function (p, u) { return apiPeStockSave_(p, u); } },
  'pe.stockPost': { p: 'fin.stock_nrv.post', fn: function (p, u) { return apiPeStockPost_(p, u); } },
  'pe.stockDrop': { any: ['fin.stock_nrv.create', 'fin.stock_nrv.post'], fn: function (p, u) { return apiPeStockDrop_(p, u); } },
  'pe.gratuity': { any: ['fin.stock_nrv.view', 'fin.stock_nrv.create', 'fin.stock_nrv.post'], fn: function (p, u) { return apiPeGratuity_(p, u); } },   // Drop 17.7
  'pe.gratuitySave': { p: 'fin.stock_nrv.create', fn: function (p, u) { return apiPeGratuitySave_(p, u); } },
  'pe.gratuityPost': { p: 'fin.stock_nrv.post', fn: function (p, u) { return apiPeGratuityPost_(p, u); } },
  'pe.gratuityDrop': { any: ['fin.stock_nrv.create', 'fin.stock_nrv.post'], fn: function (p, u) { return apiPeGratuityDrop_(p, u); } },
  'pe.leave': { any: ['fin.stock_nrv.view', 'fin.stock_nrv.create', 'fin.stock_nrv.post'], fn: function (p, u) { return apiPeProv_('leave_encash', p, u); } },   // Drop 17.10
  'pe.leaveSave': { p: 'fin.stock_nrv.create', fn: function (p, u) { return apiPeProvSave_('leave_encash', p, u); } },
  'pe.leavePost': { p: 'fin.stock_nrv.post', fn: function (p, u) { return apiPeProvPost_('leave_encash', p, u); } },
  'pe.leaveDrop': { any: ['fin.stock_nrv.create', 'fin.stock_nrv.post'], fn: function (p, u) { return apiPeProvDrop_('leave_encash', p, u); } },
  'pe.years': { p: 'fin.period_lock.view', fn: function (p, u) { return apiPeYears_(p, u); } },
  'pe.newYear': { p: 'mdm.fiscal_year.lock', fn: function (p, u) { return apiPeNewYear_(p, u); } },
  'pe.yearLock': { p: 'mdm.fiscal_year.lock', fn: function (p, u) { return apiPeYearLock_(p, u); } },
  'pe.yearUnlock': { p: 'mdm.fiscal_year.lock', fn: function (p, u) { return apiPeYearUnlock_(p, u); } },
  'pe.yearClose': { p: 'mdm.fiscal_year.close', fn: function (p, u) { return apiPeYearClose_(p, u); } },
  'pe.yearReopen': { p: 'mdm.fiscal_year.close', fn: function (p, u) { return apiPeYearReopen_(p, u); } }
};
/** Which area of a month a posting belongs to (Ledger.checkOpen). */
var PE_AREA_ = { C3: 'sales', X10: 'sales', C4: 'purchase', X1: 'purchase', JOB: 'purchase', C5: 'bank', C8: 'payroll' };
var PE_AREAS_ = ['all', 'sales', 'purchase', 'payroll', 'bank'];
var DT_PE_REC_ = null;   // the recurring voucher a save is made from
function dtPeErr_(field, message) { return new DtError('invalid', 'invalid', [{ field: field, message: message }]); }
function dtPeWhy_(p) { var w = String(p.reason || '').trim(); if (!w) throw dtPeErr_('reason', 'Say why'); return w; }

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
function apiPeNewYear_(p, user) { if (!dtPeNewYear_(user, true)) throw new DtError('invalid', 'The next year can be opened from three months before it starts'); return apiPeYears_(p, user); }
function dtPeNightly_(user) {
  var o = { years: dtPeNewYear_(user) };
  o.reversed = dtPeReversals_(user); o.recurring = dtPeRecur_(user);
  return o;
}

/* ---------------------------------------------------------------- months */
function dtPeRange_(period) { var m = /^(\d{4})-(\d{2})$/.exec(String(period || '')); if (!m) throw new DtError('invalid', 'Pick the month'); return { from: new Date(Number(m[1]), Number(m[2]) - 1, 1), to: new Date(Number(m[1]), Number(m[2]), 0), month: Number(m[2]) }; }
function dtPeYearOf_(user, d) { try { return Ledger.year(user, d); } catch (e) { return null; } }
function apiPeGet_(p, user) {
  var y = dtPeYearOf_(user, p.year ? dtDay_(dtDateIn_(p.year)) : dtDay_()), names = dtNames_(), out = [], today = dtDay_(); if (!y) throw new DtError('period', 'There is no financial year for today: open the new year');
  var locks = Store.find('fin.period_lock', function (l) { return l.fiscal_year_id === y.id; }), s = dtDay_(y.start_date);
  for (var i = 0; i < 12; i++) {
    var d = new Date(s.getFullYear(), s.getMonth() + i, 1); if (d > today) break;
    var m = d.getMonth() + 1; out.push({ period: dtYmd_(d).slice(0, 7), locks: locks.filter(function (l) { return dtNum_(l.period) === m; }).map(function (l) { return { id: l.id, version: l.version, area: l.module, on: dtYmd_(l.locked_on), by: names[l.locked_by] || '' }; }) });
  }
  return { yearId: y.id, year: y.name, status: y.status, months: out.reverse(), years: dtPeYearRows_(user).filter(function (x) { return dtDay_(x.start_date) <= today; }).map(function (x) { return { start: dtYmd_(x.start_date), name: x.name }; }).reverse(), today: dtYmd_(today),
    can: { lock: user.can('fin.period_lock.edit'), recur: user.can('fin.recurring_voucher.create'), recurEdit: user.can('fin.recurring_voucher.edit'), stock: user.can('fin.stock_nrv.create'), stockView: user.can('fin.stock_nrv.view'), gratView: !!(user.modules && user.modules.C8) && (user.can('fin.stock_nrv.view') || user.can('fin.stock_nrv.create')), recurView: user.can('fin.recurring_voucher.view'), stockPost: user.can('fin.stock_nrv.post'), yearLock: user.can('mdm.fiscal_year.lock'), yearClose: user.can('mdm.fiscal_year.close') } };
}
/** What is still to do for a span of days: [{key, done, count, amount, must}]. */
function dtPeChecks_(user, from, to, year) {
  var out = [], inR = function (d) { if (!d) return false; d = dtDay_(d); return d >= from && d <= to; }, add = function (key, done, count, amount, must, page) { out.push({ key: key, done: !!done, count: count || 0, amount: amount || 0, must: !!must, page: page || '' }); };
  var vs = Store.find('fin.voucher', function (v) { return v.company_id === user.companyId && (v.status === 'draft' || v.status === 'awaiting_approval') && inR(v.voucher_date); });
  add('c_vouchers', !vs.length, vs.length, 0, true, 'vouchers');
  var sb = Store.find('purchase.supplier_bill', function (b) { return b.company_id === user.companyId && b.status === 'on_hold' && inR(b.vendor_bill_date); }); add('c_bills', !sb.length, sb.length, 0, false, 'pbills');
  var grni = Config.setting(user.companyId, 'ledger.grni', ''), bal = dtPeBalances_(user, to), pend = grni ? Ledger.r2(-(bal.all[grni] || 0)) : 0; if (grni) add('c_grni', Math.abs(pend) < 0.5, 0, pend, false, '');
  if (typeof dtInvMonth_ === 'function') { var im = dtInvMonth_(user, to); if (im.any || im.waiting) add('c_invest', !im.waiting && !im.unbooked, im.waiting, im.unbooked, !!im.waiting, 'investments'); }   // Drop 11.3
  if (typeof dtBorMonth_ === 'function') { var lm = dtBorMonth_(user, to); if (lm.any || lm.waiting) add('c_loans', !lm.waiting && !lm.unbooked, lm.waiting, lm.unbooked, !!lm.waiting, 'borrowings'); }   // Drop 11.2
  if (user.modules.X2) {
    var w = dtFaWaiting_(user).filter(function (x) { return dtDay_(x.date) <= to; }); add('c_assets', !w.length, w.length, 0, false, 'fixedAssets');
    var lr = dtFaLastRun_(), any = dtFaAssets_(user, function (a) { return a.status === 'in_use' && a.method !== 'no_dep' && dtDay_(a.base_date) <= to; }).length; add('c_dep', !any || (lr && lr >= to), 0, 0, false, 'fixedAssets');
    if (year) { var fd = Store.find('fin.asset_txn', function (t) { return t.company_id === user.companyId && t.status === 'draft' && inR(t.txn_date); }).length + Store.find('fin.depreciation_run', function (r) { return r.company_id === user.companyId && r.status === 'draft' && inR(r.period_to); }).length; if (fd) add('c_assets', false, fd, 0, true, 'fixedAssets'); }
  }
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash'; }).filter(function (b) { return bal.any[b.ledger_id]; });
  var left = banks.filter(function (b) { return !Store.find('fin.bank_recon', function (r) { return r.bank_account_id === b.id && dtDay_(r.as_on) >= to && (!r.status || r.status === 'finished'); }).length; }); add('c_bank', !left.length, left.length, 0, false, 'bankRecon');
  if (user.modules.C8) {
    var periods = [], d = new Date(from.getFullYear(), from.getMonth(), 1); while (d <= to) { periods.push(dtYmd_(d).slice(0, 7)); d = new Date(d.getFullYear(), d.getMonth() + 1, 1); }
    var emp = Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.status !== 'exited'; }).length, runs = {}; Store.find('hr.payroll_run', function (r) { return r.run_kind === 'regular' && (r.status === 'posted' || r.status === 'paid'); }).forEach(function (r) { runs[r.period] = true; });
    var miss = emp ? periods.filter(function (x) { return !runs[x]; }).length : 0; add('c_payroll', !miss, miss, 0, false, 'payroll');
    if (year && emp && typeof dtGratDoneBy_ === 'function' && Config.has('fin.provision_run')) add('c_gratuity', dtGratDoneBy_(user, to), 0, 0, false, '');   // Drop 17.7
    if (year && emp && typeof dtProvDoneBy_ === 'function' && Config.has('fin.provision_run')) add('c_leave', dtProvDoneBy_(user, 'leave_encash', to), 0, 0, false, '');   // Drop 17.10
  }
  var gst = {}; Store.find('fin.gst_return', function (r) { return r.company_id === user.companyId && r.journal_entry_id; }).forEach(function (r) { (typeof dtGstQ_ === 'function' ? dtGstQ_(user, String(r.period)).months : [r.period]).forEach(function (m) { gst[m] = true; }); });   // Drop 12.6: a quarter's set-off is for its three months
  var gp = [], g = new Date(from.getFullYear(), from.getMonth(), 1), used = {}; Store.find('fin.journal_tax_line', function (t) { return ['cgst', 'sgst', 'igst', 'cess'].indexOf(t.component) >= 0; }).forEach(function (t) { var e = bal.lineEntry[t.journal_line_id]; if (e) used[dtYmd_(e.posting_date).slice(0, 7)] = true; });
  while (g <= to) { var gk = dtYmd_(g).slice(0, 7); if (used[gk] && !gst[gk]) gp.push(gk); g = new Date(g.getFullYear(), g.getMonth() + 1, 1); } add('c_gst', !gp.length, gp.length, 0, false, 'gstReturns');
  var td = dtTdList_(user).filter(function (x) { return !x.challan && dtDay_(x.date) >= from && dtDay_(x.date) <= to; }); add('c_tds', !td.length, td.length, td.reduce(function (s, x) { return Ledger.r2(s + x.amount); }, 0), false, 'tdsReturns');
  return out;
}
/** Ledger balances up to a day: {all: every entry, any: ledgers with entries, lineEntry: line → entry}. */
function dtPeBalances_(user, to) {
  var je = {}, o = { all: {}, any: {}, lineEntry: {} }; Store.find('fin.journal_entry', function (e) { return e.company_id === user.companyId && dtDay_(e.posting_date) <= to; }).forEach(function (e) { je[e.id] = e; });
  Store.find('fin.journal_line', function (l) { return je[l.journal_entry_id]; }).forEach(function (l) { o.lineEntry[l.id] = je[l.journal_entry_id]; o.any[l.ledger_id] = true; o.all[l.ledger_id] = Ledger.r2((o.all[l.ledger_id] || 0) + dtNum_(l.debit) - dtNum_(l.credit)); });
  return o;
}
function apiPeMonth_(p, user) { var r = dtPeRange_(p.period); return { period: p.period, checks: dtPeChecks_(user, r.from, r.to, false) }; }
/** pe.lock {period, area}. */
function apiPeLock_(p, user) {
  var r = dtPeRange_(p.period), y = Ledger.year(user, r.from);
  if (PE_AREAS_.indexOf(p.area) < 0) throw dtPeErr_('area', 'Pick what to lock');
  if (r.from > dtDay_()) throw dtPeErr_('period', 'This month has not started');
  Tx.run('period_lock', user, function (tx) {
    if (Store.find('fin.period_lock', function (l) { return l.fiscal_year_id === y.id && dtNum_(l.period) === r.month && (l.module === p.area || l.module === 'all'); }).length) throw new DtError('invalid', 'Already locked');
    var l = tx.insert('fin.period_lock', { fiscal_year_id: y.id, period: r.month, module: p.area, locked_on: dtDay_(), locked_by: user.id, unlock_reason: '' });
    tx.log('fin.period_lock', l.id, 'commit', p.period + ' locked: ' + p.area);
  });
  return apiPeGet_({ year: dtYmd_(r.from) }, user);
}
function apiPeUnlock_(p, user) {
  var why = dtPeWhy_(p), l = Store.get('fin.period_lock', p.id); if (!l || l.company_id !== user.companyId || l.deleted_at) throw new DtError('not_found', 'Not found');
  var y = Store.get('mdm.fiscal_year', l.fiscal_year_id); if (y.status !== 'open') throw new DtError('invalid', 'The year ' + y.name + ' is ' + dtWordOf_(y.status));
  Tx.run('period_unlock', user, function (tx) { tx.update('fin.period_lock', l.id, { unlock_reason: why, deleted_at: new Date() }, p.version); tx.log('fin.period_lock', l.id, 'update', 'Opened again: ' + why); });
  return apiPeGet_({ year: dtYmd_(y.start_date) }, user);
}

/* ---------------------------------------------------------------- journals that reverse themselves */
function dtPeReversals_(user) {
  var today = dtDay_(), n = 0;
  Store.find('fin.voucher', function (v) { return v.company_id === user.companyId && v.kind === 'journal' && v.status === 'posted' && v.reverse_on && !v.reversed_voucher_id && dtDay_(v.reverse_on) <= today; }).forEach(function (v) {
    var on = dtDay_(v.reverse_on);
    try {
      Tx.run('voucher_auto_reverse', user, function (tx) {
        var lines = dtVoucherLines_(v.id), no = Numbers.next(tx, user, VOUCHER_DOC_.journal, on);
        var r = tx.insert('fin.voucher', { branch_id: v.branch_id, voucher_no: no, kind: 'journal', voucher_date: on, total_value: dtNum_(v.total_value), narration: 'Reverses ' + v.voucher_no + ': ' + v.narration, status: 'posted', posted_by: user.id, posted_at: new Date(), attachments: '[]' });
        lines.forEach(function (l, i) { tx.insert('fin.voucher_line', { voucher_id: r.id, line_no: i + 1, ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit), cost_centre_id: l.cost_centre_id || '', narration: l.narration || '' }); });
        var je = Ledger.post(tx, user, { voucherType: 'journal', date: on, sourceTable: 'fin.voucher', sourceId: r.id, module: 'C1', narration: no + ' · reverses ' + v.voucher_no + ' · ' + v.narration, lines: lines.map(function (l) { return { ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit), cost_centre_id: l.cost_centre_id || '', line_narration: l.narration || '' }; }) });
        tx.update('fin.voucher', r.id, { journal_entry_id: je.id }); tx.update('fin.voucher', v.id, { reversed_voucher_id: r.id });
        tx.log('fin.voucher', v.id, 'update', 'Reversed by itself: ' + no);
      });
      n++;
    } catch (e) {
      if (today - on <= 2 * 864e5) Tx.run('reverse_problem', user, function (tx) { dtUsersWith_(user, 'fin.voucher.post').forEach(function (u) { dtNotify_(tx, u.id, v.voucher_no + ' could not reverse itself: ' + dtPeSay_(e), 'vouchers'); }); });
    }
  });
  return n;
}
function dtPeSay_(e) { return ((e.errors || [])[0] || {}).message || e.message || String(e); }

/* ---------------------------------------------------------------- recurring and prepaid */
function dtPeOn_(y, m, day) { var last = new Date(y, m + 1, 0).getDate(); return new Date(y, m, Math.min(day, last)); }
/** The next date a recurring voucher is made for, or null when it is over. */
function dtPeNext_(r) {
  if (r.status !== 'active') return null;
  var from = dtDay_(r.from_date), start = r.last_made_on ? dtDay_(r.last_made_on) : null, d = start ? dtPeOn_(start.getFullYear(), start.getMonth() + 1, dtNum_(r.day_of_month)) : dtPeOn_(from.getFullYear(), from.getMonth(), dtNum_(r.day_of_month));
  if (!start && d < from) d = dtPeOn_(from.getFullYear(), from.getMonth() + 1, dtNum_(r.day_of_month));
  if (r.to_date && d > dtDay_(r.to_date)) return null;
  if (dtNum_(r.months) && dtNum_(r.made_count) >= dtNum_(r.months)) return null;
  return d;
}
/** The share of a spread in its nth month (the last takes what is left). */
function dtPeShare_(total, months, n) { var each = Math.floor(total / months * 100) / 100; return n >= months ? Ledger.r2(total - each * (months - 1)) : each; }
function dtPeVoucher_(r, date) {
  var v = Object.assign({}, dtPayJson_(r.payload, {}), { kind: r.kind, voucher_date: date, files: [] });
  if (dtNum_(r.months)) { var a = dtPeShare_(dtNum_(r.spread_total), dtNum_(r.months), dtNum_(r.made_count) + 1); v.lines = [{ ledger_id: v.expense, debit: a }, { ledger_id: v.prepaid, credit: a }]; v.narration = v.narration + ' (' + (dtNum_(r.made_count) + 1) + '/' + dtNum_(r.months) + ')'; }
  return v;
}
function dtPeRecur_(user) {
  var today = dtDay_(), n = 0, company = Store.get('mdm.company', user.companyId);
  Store.find('fin.recurring_voucher', function (r) { return r.company_id === user.companyId && r.status === 'active'; }).map(function (r) { return r.id; }).forEach(function (id) {
    for (var guard = 0; guard < 24; guard++) {
      var r = Store.get('fin.recurring_voucher', id), d = dtPeNext_(r); if (!d || d > today) break;
      var who = Store.get('mdm.user', r.raised_by), ch = {};
      try {
        if (!who || who.status !== 'active') throw new DtError('invalid', 'The person who set it up no longer signs in: set it up again');
        var made = Store.find('fin.voucher', function (v) { return v.recurring_voucher_id === r.id && dtDay_(v.voucher_date).getTime() === d.getTime(); }).length;   // a save that was cut off after the voucher
        if (!made) { DT_PE_REC_ = r.id; try { apiVoucherSave_(dtPeVoucher_(r, d), Auth.context(who, company, 'nightly')); } finally { DT_PE_REC_ = null; } }
        ch = { made_count: dtNum_(r.made_count) + 1, last_made_on: d, last_problem: '' }; n++;
      } catch (e) {
        var say = dtPeSay_(e).slice(0, 200); if (String(r.last_problem || '') === say) break;
        ch = { last_problem: say };
      }
      Tx.run('recurring_made', user, function (tx) {
        tx.update('fin.recurring_voucher', id, ch);
        if (ch.last_problem) dtUsersWith_(user, 'fin.voucher.post').forEach(function (u) { dtNotify_(tx, u.id, 'Recurring voucher ' + r.name + ' was not made: ' + ch.last_problem, 'periodEnd'); });
      });
      if (ch.last_problem) break;
      var after = Store.get('fin.recurring_voucher', id); if (!dtPeNext_(after)) Tx.run('recurring_done', user, function (tx) { tx.update('fin.recurring_voucher', id, { status: 'finished' }); });
    }
  });
  return n;
}
function apiPeRecurList_(p, user) {
  var names = dtNames_(), out = [];
  Store.find('fin.recurring_voucher', function (r) { return r.company_id === user.companyId; }).forEach(function (r) {
    var nx = dtPeNext_(r), amt = dtNum_(r.months) ? dtNum_(r.spread_total) : (dtPayJson_(r.payload, {}).lines || []).reduce(function (s, l) { return s + (Number(l.debit) || Number(l.amount) || 0); }, 0) || Number(dtPayJson_(r.payload, {}).amount) || 0;
    out.push({ id: r.id, version: r.version, name: r.name, kind: r.kind, day: dtNum_(r.day_of_month), from: dtYmd_(r.from_date), to: r.to_date ? dtYmd_(r.to_date) : '', months: dtNum_(r.months), amount: Ledger.r2(amt), made: dtNum_(r.made_count), next: nx ? dtYmd_(nx) : '', problem: r.last_problem || '', status: r.status, by: names[r.raised_by] || '' });
  });
  var lk = user.can('fin.voucher.create') ? apiVoucherLookups_({}, user) : { ledgers: [] };
  return { rows: out.sort(function (a, b) { return a.status === b.status ? (a.name < b.name ? -1 : 1) : a.status === 'active' ? -1 : 1; }), ledgers: lk.ledgers, prepaidId: Config.setting(user.companyId, 'ledger.prepaid', ''), today: dtYmd_(dtDay_()) };
}
/** pe.recurSave {voucherId | spread, name, day, from, to, ...}: from a voucher, or {total, months, expense, prepaid, narration} to spread. */
function apiPeRecurSave_(p, user) {
  var errs = [], name = String(p.name || '').trim(), day = Math.round(Number(p.day)), from = dtDateIn_(p.from), to = p.to ? dtDateIn_(p.to) : '', row = { name: name, made_count: 0, raised_by: user.id, status: 'active', last_problem: '' }, pay, kind = 'journal';
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (!(day >= 1 && day <= 31)) errs.push({ field: 'day', message: 'From 1 to 31' });
  if (!from || from === 'bad') errs.push({ field: 'from', message: 'Pick the first date' });
  if (to === 'bad' || (to && from && to < from)) errs.push({ field: 'to', message: 'The end is before the start' });
  if (p.voucherId) {
    var v = Store.get('fin.voucher', p.voucherId); if (!v || v.company_id !== user.companyId || ['journal', 'payment', 'receipt', 'contra'].indexOf(v.kind) < 0) throw new DtError('invalid', 'Only a journal, payment, receipt or contra can be repeated');
    if (v.reverse_on) errs.push({ field: 'voucherId', message: 'This journal reverses itself: it cannot be repeated' });
    kind = v.kind; var bank = v.bank_account_id ? Store.get('mdm.bank_account', v.bank_account_id) : null, ls = dtVoucherLines_(v.id);
    pay = { narration: v.narration, bank_account_id: v.bank_account_id || '' };
    if (kind === 'contra') { var dr = ls.filter(function (l) { return dtNum_(l.debit) > 0; })[0], tb = Store.find('mdm.bank_account', function (b) { return b.ledger_id === dr.ledger_id; })[0]; pay.to_bank_account_id = tb ? tb.id : ''; pay.amount = dtNum_(v.total_value); }
    else pay.lines = ls.filter(function (l) { return !bank || l.ledger_id !== bank.ledger_id; }).map(function (l) { return { ledger_id: l.ledger_id, debit: kind === 'journal' ? dtNum_(l.debit) : '', credit: kind === 'journal' ? dtNum_(l.credit) : '', amount: kind === 'journal' ? '' : dtNum_(l.debit) || dtNum_(l.credit), cost_centre_id: l.cost_centre_id || '', narration: l.narration || '' }; });
  } else {
    var total = Ledger.r2(dtNum_(p.total)), months = Math.round(Number(p.months)), narr = String(p.narration || '').trim() || name, byG = dtLedgerGroupsById_(user);
    if (!(total > 0)) errs.push({ field: 'total', message: 'Enter the amount' });
    if (!(months >= 2 && months <= 120)) errs.push({ field: 'months', message: 'From 2 to 120 months' });
    var ex = Store.get('mdm.ledger', p.expense), pr = Store.get('mdm.ledger', p.prepaid);
    if (!ex || dtLedgerNature_(byG, ex) !== 'expense') errs.push({ field: 'expense', message: 'Pick the expense' });
    if (!pr || dtLedgerNature_(byG, pr) !== 'asset') errs.push({ field: 'prepaid', message: 'Pick the prepaid ledger' });
    pay = { narration: narr, expense: p.expense, prepaid: p.prepaid }; row.spread_total = total; row.months = months;
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Object.assign(row, { kind: kind, payload: JSON.stringify(pay), day_of_month: day, from_date: from, to_date: to || '' });
  var chk = []; dtVoucherPlan_(user, kind, dtPeVoucher_(row, from), chk, null); if (chk.length) throw new DtError('invalid', 'invalid', chk);
  Tx.run('recurring_save', user, function (tx) { var r = tx.insert('fin.recurring_voucher', row); tx.log('fin.recurring_voucher', r.id, 'update', name); });
  return apiPeRecurList_({}, user);
}
function apiPeRecurStatus_(p, user) {
  var r = Store.get('fin.recurring_voucher', p.id); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (r.status === 'finished') throw new DtError('invalid', 'It is finished');
  Tx.run('recurring_status', user, function (tx) { tx.update('fin.recurring_voucher', r.id, p.status === 'active' ? { status: 'active', last_problem: '', raised_by: user.id } : { status: 'stopped' }, p.version); });
  return apiPeRecurList_({}, user);
}

/* ---------------------------------------------------------------- closing stock */
function dtPeNrvRows_(user) { return Store.find('fin.stock_nrv', function (s) { return s.company_id === user.companyId; }); }
function dtPeStanding_(user) { return dtPeNrvRows_(user).filter(function (s) { return s.status === 'posted'; }).reduce(function (t, s) { return Ledger.r2(t + dtNum_(s.change_amount)); }, 0); }
function dtPeLastNrv_(user) { return dtPeNrvRows_(user).filter(function (s) { return s.status === 'posted'; }).sort(function (a, b) { return new Date(b.posted_at) - new Date(a.posted_at); })[0] || null; }
/** pe.stock {asOn}: stock held that day with hints, last time's figures, and what waits to be posted. */
function apiPeStock_(p, user) {
  var on = p.asOn ? dtDateIn_(p.asOn) : dtDay_(); if (!on || on === 'bad' || on > dtDay_()) throw dtPeErr_('asOn', 'Pick a date up to today');
  var as = dtYmd_(on), led = dtSrLedger_({}, as), h = dtSrHoldings_(led), items = dtItemsById_(), last = {}, slow = dtPSetting_(user, 'stock.slow_days', 90), prev = {}, held = {}, price = {}, names = dtNames_();
  led.forEach(function (r) { var d = dtYmd_(r.movement_date); if ((SR_USE_TYPES_.indexOf(r.movement_type) >= 0 || dtNum_(r.qty_in) > 0) && (!last[r.item_id] || d > last[r.item_id])) last[r.item_id] = d; });
  Store.find('purchase.stock_lot', function (l) { return l.status !== 'available'; }).forEach(function (l) { held[l.item_id] = true; });
  var std = Store.find('mdm.price_list', function (x) { return x.company_id === user.companyId; })[0];
  Store.find('mdm.price_list_item', function (x) { return std && x.price_list_id === std.id && (!x.valid_to || dtDay_(x.valid_to) >= on); }).forEach(function (x) { var it = items[x.item_id] || {}; if (!x.uom_code || x.uom_code === it.base_uom) price[x.item_id] = dtNum_(x.rate); });
  var lr = dtPeLastNrv_(user); if (lr) Store.find('fin.stock_nrv_line', function (l) { return l.stock_nrv_id === lr.id; }).forEach(function (l) { prev[l.item_id] = l; });
  var rows = Object.keys(h).filter(function (k) { return h[k].qty > 1e-9; }).map(function (k) {
    var it = items[k] || {}, each = h[k].value / h[k].qty, why = []; if (held[k]) why.push('why_expired'); if (last[k] && dtSrDays_(last[k], as) >= slow) why.push('why_slow'); if (price[k] && price[k] < each - 0.005) why.push('why_price');
    return { itemId: k, item: it.name || '', uom: it.base_uom || '', qty: h[k].qty, cost: h[k].value, each: Math.round(each * 10000) / 10000, price: price[k] || 0, why: why, nrv: prev[k] ? dtNum_(prev[k].nrv_rate) : '' };
  }).sort(function (a, b) { return (b.why.length + (b.nrv !== '' ? 5 : 0)) - (a.why.length + (a.nrv !== '' ? 5 : 0)) || b.cost - a.cost; });
  var dr = dtPeNrvRows_(user).filter(function (s) { return s.status === 'draft'; })[0];
  return { asOn: as, rows: rows, standing: dtPeStanding_(user), last: lr ? dtYmd_(lr.as_on) : '', draft: dr ? { id: dr.id, version: dr.version, asOn: dtYmd_(dr.as_on), total: dtNum_(dr.total), change: dtNum_(dr.change_amount), by: names[dr.raised_by] || '', mine: dr.raised_by === user.id,
    lines: Store.find('fin.stock_nrv_line', function (l) { return l.stock_nrv_id === dr.id; }).map(function (l) { return { item: (items[l.item_id] || {}).name || '', qty: dtNum_(l.qty), cost: dtNum_(l.cost_value), nrv: dtNum_(l.nrv_rate), down: dtNum_(l.write_down) }; }) } : null,
    can: { save: user.can('fin.stock_nrv.create'), post: user.can('fin.stock_nrv.post') } };
}
/** pe.stockSave {asOn, lines: [{itemId, nrv}]}: the whole list of what is below cost; the rest is at cost. */
function apiPeStockSave_(p, user) {
  var d = apiPeStock_({ asOn: p.asOn }, user), by = {}, errs = [], lines = [], total = 0; if (d.draft) throw new DtError('invalid', 'One already waits to be posted');
  d.rows.forEach(function (r) { by[r.itemId] = r; });
  (p.lines || []).forEach(function (x) {
    if (x.nrv === '' || x.nrv === null || x.nrv === undefined) return; var r = by[x.itemId], n = Number(x.nrv);
    if (!r) return; if (!(n >= 0)) { errs.push({ field: 'nrv_' + x.itemId, message: r.item + ': enter zero or more' }); return; }
    var down = Ledger.r2(r.cost - r.qty * n); if (down > 0.005) { lines.push({ item_id: r.itemId, qty: r.qty, cost_value: r.cost, nrv_rate: n, write_down: down, reason: r.why.join(',') }); total = Ledger.r2(total + down); }
  });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var lr = dtPeLastNrv_(user); if (lr && dtDay_(d.asOn) < dtDay_(lr.as_on)) throw dtPeErr_('asOn', 'Posted up to ' + dtFmt_(lr.as_on) + ' already');
  var change = Ledger.r2(total - d.standing);
  Tx.run('stock_nrv', user, function (tx) { var s = tx.insert('fin.stock_nrv', { as_on: dtDay_(d.asOn), total: total, change_amount: change, raised_by: user.id, status: 'draft' }); lines.forEach(function (l) { tx.insert('fin.stock_nrv_line', Object.assign({ stock_nrv_id: s.id }, l)); }); });
  return apiPeStock_({ asOn: d.asOn }, user);
}
function apiPeStockPost_(p, user) {
  Tx.run('stock_nrv_post', user, function (tx) {
    var s = Store.get('fin.stock_nrv', p.id); if (!s || s.company_id !== user.companyId || s.status !== 'draft') throw new DtError('changed', 'This was posted or cancelled meanwhile');
    if (s.raised_by === user.id) throw new DtError('sod', 'You raised this, so someone else in Accounts must post it');
    var change = Ledger.r2(dtNum_(s.total) - dtPeStanding_(user)), je = null, dn = Ledger.setting(user, 'ledger.stock_writedown'), pv = Ledger.setting(user, 'ledger.stock_provision');
    if (change) je = Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(s.as_on), sourceTable: 'fin.stock_nrv', sourceId: s.id, module: 'C1', narration: 'Closing stock at the lower of cost and what it would fetch, ' + dtFmt_(s.as_on), lines: change > 0 ? [{ ledger_id: dn, debit: change }, { ledger_id: pv, credit: change }] : [{ ledger_id: pv, debit: -change }, { ledger_id: dn, credit: -change }] });
    tx.update('fin.stock_nrv', s.id, { status: 'posted', change_amount: change, posted_by: user.id, posted_at: new Date(), journal_entry_id: je ? je.id : '' }, p.version); tx.log('fin.stock_nrv', s.id, 'post', 'Written down ₹' + dtNum_(s.total).toFixed(2));
  });
  return apiPeStock_({}, user);
}
function apiPeStockDrop_(p, user) {
  var s = Store.get('fin.stock_nrv', p.id); if (!s || s.company_id !== user.companyId || s.status !== 'draft') throw new DtError('not_found', 'Not found');
  if (s.raised_by !== user.id && !user.can('fin.stock_nrv.post')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('stock_nrv_drop', user, function (tx) { tx.update('fin.stock_nrv', s.id, { status: 'cancelled' }, p.version); tx.log('fin.stock_nrv', s.id, 'cancel', ''); });
  return apiPeStock_({}, user);
}

/* ---------------------------------------------------------------- the year */
/** Income and expense ledgers as they stand on a year's last day, its own closing entry left out: {ledgerId: debit balance}. */
function dtPePl_(user, y, ownOnly) {
  var byG = dtLedgerGroupsById_(user), pl = {}, je = {}, out = {}, end = dtDay_(y.end_date), start = dtDay_(y.start_date);
  Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).forEach(function (l) { var n = dtLedgerNature_(byG, l); if (n === 'income' || n === 'expense') pl[l.id] = true; });
  Store.find('fin.journal_entry', function (e) { var d = dtDay_(e.posting_date); return e.company_id === user.companyId && d <= end && !(ownOnly && d < start) && !(e.voucher_type === 'closing' && d >= start); }).forEach(function (e) { je[e.id] = true; });
  Store.find('fin.journal_line', function (l) { return pl[l.ledger_id] && je[l.journal_entry_id]; }).forEach(function (l) { out[l.ledger_id] = Ledger.r2((out[l.ledger_id] || 0) + dtNum_(l.debit) - dtNum_(l.credit)); });
  return out;
}
function dtPeProfit_(pl) { var t = 0; Object.keys(pl).forEach(function (k) { t = Ledger.r2(t - pl[k]); }); return t; }
function dtPeYearChecks_(user, y) {
  var ys = dtPeYearRows_(user), i = ys.map(function (x) { return x.id; }).indexOf(y.id), start = dtDay_(y.start_date), end = dtDay_(y.end_date), out = [];
  out.push({ key: 'c_over', done: dtDay_() > end, count: 0, amount: 0, must: true, page: '' });
  if (i > 0) out.push({ key: 'c_prev', done: ys[i - 1].status === 'closed', count: 0, amount: 0, must: true, page: '' });
  var bal = dtPeBalances_(user, end), sum = 0; Object.keys(bal.all).forEach(function (k) { sum = Ledger.r2(sum + bal.all[k]); }); out.push({ key: 'c_balance', done: Math.abs(sum) < 0.005, count: 0, amount: sum, must: true, page: 'finals' });
  var op = Config.setting(user.companyId, 'ledger.opening', ''), ob = op ? Ledger.r2(bal.all[op] || 0) : 0; out.push({ key: 'c_opening', done: Math.abs(ob) < 0.005, count: 0, amount: ob, must: false, page: 'opening' });
  var nv = dtPeNrvRows_(user); if (user.modules.X1) out.push({ key: 'c_nrv', done: nv.some(function (s) { return s.status === 'posted' && dtDay_(s.as_on).getTime() === end.getTime(); }), count: 0, amount: 0, must: false, page: '' });
  var nd = nv.filter(function (s) { return s.status === 'draft' && dtDay_(s.as_on) >= start && dtDay_(s.as_on) <= end; }).length; if (nd) out.push({ key: 'c_nrv', done: false, count: nd, amount: 0, must: true, page: '' });
  return out.concat(dtPeChecks_(user, start, end, true));
}
function apiPeYears_(p, user) {
  var names = dtNames_(), today = dtDay_(), ys = dtPeYearRows_(user), last = ys[ys.length - 1];
  return { today: dtYmd_(today), aside: typeof dtAside_ === 'function' ? dtAside_() : '', asideMax: typeof dtAsideMax_ === 'function' ? dtAsideMax_() : '', canNew: !!last && user.can('mdm.fiscal_year.lock') && dtAddDays_(dtDay_(last.end_date), 1) <= dtAddDays_(today, 100), can: { lock: user.can('mdm.fiscal_year.lock'), close: user.can('mdm.fiscal_year.close') },
    years: ys.slice().reverse().map(function (y) {
      var started = dtDay_(y.start_date) <= today, want = p.id ? p.id === y.id : y.status === 'locked' || (y.status === 'open' && dtDay_(y.end_date) < today);
      return { id: y.id, version: y.version, name: y.name, fy: dtFyLabel_(dtDay_(y.start_date)), start: dtYmd_(y.start_date), end: dtYmd_(y.end_date), status: y.status, lockedBy: names[y.locked_by] || '', mineLock: y.locked_by === user.id, closedBy: names[y.closed_by] || '', closedAt: y.closed_at || '', reopen: y.reopen_reason || '',
        profit: !started ? null : y.status === 'closed' ? dtNum_(y.profit) : dtPeProfit_(dtPePl_(user, y, true)), checks: want && y.status !== 'closed' ? dtPeYearChecks_(user, y) : null };
    }) };
}
function dtPeYear_(user, id) { var y = Store.get('mdm.fiscal_year', id); if (!y || y.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return y; }
function dtPeMust_(user, y) { var m = dtPeYearChecks_(user, y).filter(function (c) { return c.must && !c.done; }); if (m.length) throw new DtError('invalid', 'Still to do: ' + m.map(function (c) { return dtPeWord_(c.key); }).join(', ')); }
function dtPeWord_(k) { return { c_over: 'the year is not over', c_prev: 'the year before is not closed', c_balance: 'the books do not balance', c_vouchers: 'vouchers not posted', c_assets: 'fixed assets waiting to be posted', c_loans: 'loan entries waiting to be posted', c_invest: 'investment entries waiting to be posted', c_nrv: 'the closing stock check waits to be posted' }[k] || k; }
function apiPeYearLock_(p, user) {
  var y = dtPeYear_(user, p.id); if (y.status !== 'open') throw new DtError('invalid', 'The year ' + y.name + ' is ' + dtWordOf_(y.status)); dtPeMust_(user, y);
  Tx.run('year_lock', user, function (tx) {
    tx.update('mdm.fiscal_year', y.id, { status: 'locked', locked_by: user.id, locked_at: new Date() }, p.version); tx.log('mdm.fiscal_year', y.id, 'commit', y.name + ' locked for closing');
    dtUsersWith_(user, 'mdm.fiscal_year.close').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'The year ' + y.name + ' waits to be closed', 'periodEnd'); });
  });
  return apiPeYears_({}, user);
}
function apiPeYearUnlock_(p, user) {
  var y = dtPeYear_(user, p.id), why = dtPeWhy_(p); if (y.status !== 'locked') throw new DtError('invalid', 'The year ' + y.name + ' is ' + dtWordOf_(y.status));
  Tx.run('year_unlock', user, function (tx) { tx.update('mdm.fiscal_year', y.id, { status: 'open', locked_by: '', locked_at: '' }, p.version); tx.log('mdm.fiscal_year', y.id, 'update', 'Lock taken off: ' + why); });
  return apiPeYears_({}, user);
}
function apiPeYearClose_(p, user) {
  var y0 = dtPeYear_(user, p.id); if (y0.status !== 'locked') throw new DtError('invalid', 'Lock the year first'); dtPeMust_(user, y0);
  Tx.run('year_close', user, function (tx) {
    var y = dtPeYear_(user, p.id); if (y.status !== 'locked') throw new DtError('changed', 'msg.record_changed');
    if (y.locked_by === user.id) throw new DtError('sod', 'You locked this year, so someone else must close it');
    var pl = dtPePl_(user, y), profit = dtPeProfit_(pl), lines = [], je = null;
    Object.keys(pl).forEach(function (k) { var b = pl[k]; if (Math.abs(b) > 0.004) lines.push(b > 0 ? { ledger_id: k, credit: b } : { ledger_id: k, debit: -b }); });
    if (Math.abs(profit) > 0.004) lines.push(profit > 0 ? { ledger_id: Ledger.setting(user, 'ledger.reserves'), credit: profit } : { ledger_id: Ledger.setting(user, 'ledger.reserves'), debit: -profit });
    if (lines.length) je = Ledger.post(tx, user, { voucherType: 'closing', date: dtDay_(y.end_date), sourceTable: 'mdm.fiscal_year', sourceId: y.id, module: 'C1', closing: true, narration: 'Year ' + y.name + ' closed: ' + (profit < 0 ? 'loss' : 'profit') + ' to reserves', lines: lines });
    tx.update('mdm.fiscal_year', y.id, { status: 'closed', closed_by: user.id, closed_at: new Date(), closing_entry_id: je ? je.id : '', profit: profit, reopen_reason: '' }, p.version);
    tx.log('mdm.fiscal_year', y.id, 'commit', y.name + ' closed, ' + (profit < 0 ? 'loss' : 'profit') + ' ₹' + Math.abs(profit).toFixed(2));
    if (y.locked_by) dtNotify_(tx, y.locked_by, 'The year ' + y.name + ' is closed', 'periodEnd');
  });
  return apiPeYears_({}, user);
}
function apiPeYearReopen_(p, user) {
  var y0 = dtPeYear_(user, p.id), why = dtPeWhy_(p), ys = dtPeYearRows_(user), i = ys.map(function (x) { return x.id; }).indexOf(y0.id);
  if (typeof dtAside_ === 'function' && dtAside_() && dtFyLabel_(dtDay_(y0.start_date)) <= dtAside_()) throw new DtError('invalid', 'This year is set aside: bring the old years back first');
  if (y0.status !== 'closed') throw new DtError('invalid', 'The year ' + y0.name + ' is ' + y0.status);
  if (ys[i + 1] && ys[i + 1].status !== 'open') throw new DtError('invalid', 'The year after it is ' + ys[i + 1].status + ': open that one first');
  Tx.run('year_reopen', user, function (tx) {
    var y = dtPeYear_(user, p.id); if (y.status !== 'closed') throw new DtError('changed', 'msg.record_changed');
    if (y.closing_entry_id) {
      Ledger.post(tx, user, { voucherType: 'closing', date: dtDay_(y.end_date), sourceTable: 'mdm.fiscal_year.reopen', sourceId: y.closing_entry_id, module: 'C1', closing: true, narration: 'Year ' + y.name + ' opened again: ' + why,
        lines: Store.find('fin.journal_line', function (l) { return l.journal_entry_id === y.closing_entry_id; }).map(function (l) { return { ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit) }; }) });
      tx.update('fin.journal_entry', y.closing_entry_id, { is_reversed: true });
    }
    tx.update('mdm.fiscal_year', y.id, { status: 'open', locked_by: '', locked_at: '', closed_by: '', closed_at: '', closing_entry_id: '', profit: '', reopen_reason: why }, p.version);
    tx.log('mdm.fiscal_year', y.id, 'reverse', 'Opened again: ' + why);
    dtUsersWith_(user, 'mdm.fiscal_year.lock').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'The year ' + y.name + ' is open again: ' + why, 'periodEnd'); });
  });
  return apiPeYears_({}, user);
}
