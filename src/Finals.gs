/**
 * Drop 10.3 (design work/drop10/accounts-design.md): trial balance, profit and loss account, balance sheet (Schedule III,
 * Division I) with the previous year beside them, the notes, and the cash flow statement (indirect method), for any period of the
 * year DigiTrans keeps.
 * - Every ledger sits on a line of Schedule III: its own, else its group's (Drop 10.1); one with none is shown on the nearest line
 *   of its kind (other current assets, other current liabilities, other equity, other income, other expenses) and listed.
 * - The balance sheet as on a date takes every entry up to it; the profit of the year so far (the income and expense ledgers)
 *   is shown inside other equity. Profit and loss is the movement of the period.
 * - Last year: the closing trial balance of the year before DigiTrans (fin.prior_balance), entered once; its income and expense
 *   ledgers give last year's profit and loss, the rest last year's balance sheet with that profit inside other equity.
 * - Cash flow, indirect: the position at the start is every entry before the period plus the opening balances; profit before tax,
 *   depreciation and finance costs added back, tax taken off, and the change in every other balance-sheet line (−change in its
 *   debit balance) under operating (working capital), investing (fixed assets, investments) or financing (capital, borrowings),
 *   finance costs shown as paid under financing. The three add up to the change in cash and cash equivalents by double entry.
 * - Notes: each line with a figure is a note listing its ledgers; trade receivables and payables ageing as Schedule III asks
 *   (from the due date; payables split into micro and small enterprises and others).
 */
var FINALS_ACTIONS = {
  'fs.get': { p: 'fin.statement.view', fn: function (p, u) { return apiFsGet_(p, u); } },
  'fs.prior': { p: 'fin.statement.view', fn: function (p, u) { return apiFsPrior_(p, u); } },
  'fs.priorSave': { any: ['fin.prior_balance.create', 'fin.prior_balance.edit'], fn: function (p, u) { return apiFsPriorSave_(p, u); } }
};
var FS_BS_ = [
  { side: 'eq_liab', parts: [{ h: 'shareholders', lines: ['share_capital', 'other_equity'] }, { h: 'ncl', lines: ['lt_borrowings', 'deferred_tax_liability', 'other_lt_liabilities', 'lt_provisions'] },
    { h: 'cl', lines: ['st_borrowings', 'trade_payables', 'other_current_liabilities', 'st_provisions'] }] },
  { side: 'assets', parts: [{ h: 'nca', lines: ['ppe', 'intangible_assets', 'cwip', 'nc_investments', 'deferred_tax_asset', 'lt_loans_advances', 'other_nc_assets'] },
    { h: 'ca', lines: ['current_investments', 'inventories', 'trade_receivables', 'cash_bank', 'st_loans_advances', 'other_current_assets'] }] }
];
var FS_PL_INCOME_ = ['revenue_operations', 'other_income'];
var FS_PL_EXPENSE_ = ['materials_consumed', 'employee_benefits', 'finance_costs', 'depreciation', 'other_expenses'];
var FS_FALLBACK_ = { asset: 'other_current_assets', liability: 'other_current_liabilities', equity: 'other_equity', income: 'other_income', expense: 'other_expenses' };
var FS_INVESTING_ = ['ppe', 'intangible_assets', 'cwip', 'nc_investments', 'current_investments'];
var FS_FINANCING_ = ['share_capital', 'other_equity', 'lt_borrowings', 'st_borrowings'];
var FS_AGE_RECV_ = [[0, 'not_due'], [182, 'lt6m'], [365, '6m1y'], [730, '1y2y'], [1095, '2y3y'], [Infinity, 'gt3y']];
var FS_AGE_PAY_ = [[0, 'not_due'], [365, 'lt1y'], [730, '1y2y'], [1095, '2y3y'], [Infinity, 'gt3y']];

/** Every ledger with its line, nature and group: {id: {...}}; unmapped ones listed. */
function dtFsLedgers_(user) {
  var byG = dtLedgerGroupsById_(user), out = {}, unmapped = [];
  Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId; }).forEach(function (l) {
    var nature = dtLedgerNature_(byG, l), line = l.sch3_line || dtGroupLine_(byG, l.ledger_group_id);
    if (!line || (SCH3_BY_NATURE_[nature] || []).indexOf(line) < 0) { line = FS_FALLBACK_[nature] || 'other_current_assets'; unmapped.push(l); }
    var g = byG[l.ledger_group_id] || {};
    out[l.id] = { id: l.id, code: String(l.code), name: l.name, nature: nature, line: line, group: g.name || '', groupId: g.id || '', groupOrder: dtNum_(g.sort_order) };
  });
  return { led: out, unmapped: unmapped.map(function (l) { return { code: String(l.code), name: l.name }; }) };
}
function dtFsPriorLabel_(fy) {
  if (!fy) return { label: '', end: null };
  var start = dtDay_(fy.start_date), y = Number(Utilities.formatDate(start, 'Asia/Kolkata', 'yyyy'));
  return { label: (y - 1) + '-' + String(y).slice(2), end: dtAddDays_(start, -1) };
}
function dtFsPriorRows_(user, label) { return Store.find('fin.prior_balance', function (r) { return r.company_id === user.companyId && String(r.fiscal_year) === label && !r.deleted_at; }); }
/** Sum per line: {line: amount}, and per ledger, from {ledgerId: debit balance}; sign +1 = debit, −1 = credit. */
function dtFsByLine_(L, bal, natures, sign) {
  var lines = {}, leds = {};
  Object.keys(bal).forEach(function (id) {
    var l = L[id]; if (!l || natures.indexOf(l.nature) < 0 || Math.abs(bal[id]) < 0.005) return;
    var s = sign(l), amt = Ledger.r2(bal[id] * s);
    lines[l.line] = Ledger.r2((lines[l.line] || 0) + amt); (leds[l.line] = leds[l.line] || []).push({ code: l.code, name: l.name, amount: amt, id: id });
  });
  return { lines: lines, leds: leds };
}
/** The open items of a side as on a date: balance then, days past due. */
function dtFsOpenItems_(user, side, asOn) {
  var past = asOn < dtDay_(), toIt = {}, fromIt = {};
  if (past) Store.find('fin.allocation', function (x) { return dtDay_(x.allocated_on) <= asOn; }).forEach(function (x) {
    toIt[x.to_open_item_id] = Ledger.r2((toIt[x.to_open_item_id] || 0) + dtNum_(x.amount)); fromIt[x.from_open_item_id] = Ledger.r2((fromIt[x.from_open_item_id] || 0) + dtNum_(x.amount));
  });
  return Store.find('fin.open_item', function (x) { return x.side === side && x.status !== 'written_off' && x.party_id && dtDay_(x.document_date) <= asOn; }).map(function (x) {
    var a = dtNum_(x.amount), b = !past ? dtNum_(x.balance) : a < 0 ? Ledger.r2(a + (fromIt[x.id] || 0)) : Ledger.r2(a - (toIt[x.id] || 0));
    return { party: x.party_id, balance: b, late: Math.floor((asOn - dtDay_(x.due_date || x.document_date)) / 864e5) };
  }).filter(function (x) { return x.balance > 0.005; });
}
function dtFsAgeing_(user, side, asOn) {
  var buckets = side === 'receivable' ? FS_AGE_RECV_ : FS_AGE_PAY_, keys = buckets.map(function (b) { return b[1]; }), msme = {}, rows = {};
  if (side === 'payable') Store.find('mdm.party', function (x) { return x.company_id === user.companyId; }).forEach(function (x) { msme[x.id] = x.msme_category === 'micro' || x.msme_category === 'small'; });
  var kinds = side === 'payable' ? ['msme', 'others'] : ['undisputed'];
  kinds.forEach(function (k) { rows[k] = { kind: k, b: {}, total: 0 }; });
  dtFsOpenItems_(user, side, asOn).forEach(function (x) {
    var r = rows[side === 'payable' ? (msme[x.party] ? 'msme' : 'others') : 'undisputed'], key = keys[keys.length - 1];
    for (var i = 0; i < buckets.length; i++) if (x.late <= buckets[i][0]) { key = buckets[i][1]; break; }
    r.b[key] = Ledger.r2((r.b[key] || 0) + x.balance); r.total = Ledger.r2(r.total + x.balance);
  });
  return { side: side, buckets: keys, rows: kinds.map(function (k) { return rows[k]; }) };
}

/** fs.get {from, to}: everything for the period (to = the balance-sheet date). */
function apiFsGet_(p, user) {
  var fy = dtFyNow_(user), to = p.to ? dtDay_(p.to) : dtDay_();
  try { fy = Ledger.year(user, to); } catch (e) { /* keep the current year */ }
  var from = p.from ? dtDay_(p.from) : fy ? dtDay_(fy.start_date) : dtAddDays_(to, -30);
  if (to < from) throw new DtError('invalid', 'invalid', [{ field: 'to', message: 'The end is before the start' }]);
  if (fy && from < dtDay_(fy.start_date)) throw new DtError('invalid', 'invalid', [{ field: 'from', message: 'Pick dates within one financial year (from ' + dtYmd_(fy.start_date) + ')' }]);
  var LL = dtFsLedgers_(user), L = LL.led, je = {};
  Store.find('fin.journal_entry', function () { return true; }).forEach(function (e) { je[e.id] = { d: dtDay_(e.posting_date), o: e.voucher_type === 'opening', c: e.voucher_type === 'closing' }; });
  // Drop 10.8: income and expenses of earlier years belong to reserves (moved there by the closing entry, or still to be); this year's closing entry is left out
  var yS = fy ? dtDay_(fy.start_date) : from, pS = new Date(yS.getFullYear() - 1, yS.getMonth(), yS.getDate()), own = dtPeYearRows_(user).some(function (y) { return dtDay_(y.end_date) < yS; }), brought = 0, priorBrought = 0, bk = {};
  var close = {}, start = {}, mvDr = {}, mvCr = {}, plMove = {}, cfStart = {};
  Store.find('fin.journal_line', function (l) { return !!L[l.ledger_id]; }).forEach(function (l) {
    var e = je[l.journal_entry_id]; if (!e || e.d > to) return;
    var id = l.ledger_id, d = dtNum_(l.debit), c = dtNum_(l.credit), n = Ledger.r2(d - c), isPl = L[id].nature === 'income' || L[id].nature === 'expense';
    if (e.c && e.d >= yS) return;
    if (own && e.d < yS && !(e.c && e.d >= pS)) { if (isPl && e.d < pS) priorBrought = Ledger.r2(priorBrought + n); else bk[id] = Ledger.r2((bk[id] || 0) + n); }
    if (isPl && e.d < yS) { brought = Ledger.r2(brought + n); return; }
    close[id] = Ledger.r2((close[id] || 0) + n);
    var before = e.d < from;
    if (before || e.o) { start[id] = Ledger.r2((start[id] || 0) + n); cfStart[id] = Ledger.r2((cfStart[id] || 0) + n); }
    else { mvDr[id] = Ledger.r2((mvDr[id] || 0) + d); mvCr[id] = Ledger.r2((mvCr[id] || 0) + c); }
    if (!before) plMove[id] = Ledger.r2((plMove[id] || 0) + n);
  });
  // ---- trial balance
  var tbRows = Object.keys(L).map(function (id) { return L[id]; }).filter(function (l) { return Math.abs(close[l.id] || 0) > 0.005 || Math.abs(start[l.id] || 0) > 0.005 || mvDr[l.id] || mvCr[l.id]; })
    .sort(function (a, b) { return a.groupOrder - b.groupOrder || a.group.localeCompare(b.group) || a.code.localeCompare(b.code); })
    .map(function (l) { return { id: l.id, code: l.code, name: l.name, group: l.group, nature: l.nature, opening: start[l.id] || 0, debit: mvDr[l.id] || 0, credit: mvCr[l.id] || 0, closing: close[l.id] || 0 }; });
  var tbT = { opening: 0, debit: 0, credit: 0, dr: 0, cr: 0 };
  tbRows.forEach(function (r) { tbT.opening = Ledger.r2(tbT.opening + r.opening); tbT.debit = Ledger.r2(tbT.debit + r.debit); tbT.credit = Ledger.r2(tbT.credit + r.credit); if (r.closing > 0) tbT.dr = Ledger.r2(tbT.dr + r.closing); else tbT.cr = Ledger.r2(tbT.cr - r.closing); });
  if (Math.abs(brought) > 0.005) { tbRows.push({ id: '', code: '', name: 'earlier', group: '', nature: 'equity', opening: brought, debit: 0, credit: 0, closing: brought }); tbT.opening = Ledger.r2(tbT.opening + brought); if (brought > 0) tbT.dr = Ledger.r2(tbT.dr + brought); else tbT.cr = Ledger.r2(tbT.cr - brought); }
  // ---- last year
  var pl = dtFsPriorLabel_(fy), prior = {}, prows = dtFsPriorRows_(user, pl.label);
  prows.forEach(function (r) { prior[r.ledger_id] = Ledger.r2((prior[r.ledger_id] || 0) + dtNum_(r.debit) - dtNum_(r.credit)); });
  if (own) prior = bk;   // Drop 10.8: last year is in these books
  var hasPrior = own || prows.length > 0;
  var credit = function () { return -1; }, debit = function () { return 1; }, bsSign = function (l) { return l.nature === 'asset' ? 1 : -1; };
  // ---- profit and loss
  var plCur = { inc: dtFsByLine_(L, plMove, ['income'], credit), exp: dtFsByLine_(L, plMove, ['expense'], debit) };
  var plPrev = { inc: dtFsByLine_(L, prior, ['income'], credit), exp: dtFsByLine_(L, prior, ['expense'], debit) };
  var sumL = function (m, keys) { var t = 0; keys.forEach(function (k) { t += m[k] || 0; }); return Ledger.r2(t); };
  var plOf = function (x) {
    var income = sumL(x.inc.lines, FS_PL_INCOME_), expenses = sumL(x.exp.lines, FS_PL_EXPENSE_), tax = sumL(x.exp.lines, ['tax_expense']);
    return { income: income, expenses: expenses, pbt: Ledger.r2(income - expenses), tax: tax, profit: Ledger.r2(income - expenses - tax) };
  };
  var plC = plOf(plCur), plP = plOf(plPrev);
  // ---- balance sheet: profit of the year so far inside other equity
  var plYtd = {}; Object.keys(close).forEach(function (id) { if (L[id] && (L[id].nature === 'income' || L[id].nature === 'expense')) plYtd[id] = close[id]; });
  var profitYtd = 0; Object.keys(plYtd).forEach(function (id) { profitYtd = Ledger.r2(profitYtd - plYtd[id]); });
  var priorProfit = hasPrior ? plP.profit : 0, earlier = -brought, priorEarlier = own ? -priorBrought : 0;
  var bsCur = dtFsByLine_(L, close, ['asset', 'liability', 'equity'], bsSign), bsPrev = dtFsByLine_(L, prior, ['asset', 'liability', 'equity'], bsSign);
  // Drop 11.2: principal of loans due within twelve months is current maturities, under short-term borrowings
  var maturities = function (x, day) {
    if (typeof dtBorCurrent_ !== 'function') return; var cm = dtBorCurrent_(user, day); if (typeof dtInvCurrent_ === 'function') { var ci = dtInvCurrent_(user, day); Object.keys(ci).forEach(function (k) { cm[k] = Ledger.r2((cm[k] || 0) + ci[k]); }); }
    Object.keys(cm).forEach(function (id) {
      [['lt_borrowings', 'st_borrowings'], ['lt_loans_advances', 'st_loans_advances'], ['nc_investments', 'current_investments']].forEach(function (k) {   // Drop 11.3: loans given and investments too
        var r = (x.leds[k[0]] || []).filter(function (z) { return z.id === id; })[0]; if (!r || !(r.amount > 0)) return;
        var a = Math.min(cm[id], r.amount); r.amount = Ledger.r2(r.amount - a); x.lines[k[0]] = Ledger.r2(x.lines[k[0]] - a);
        if (Math.abs(r.amount) < 0.005) x.leds[k[0]] = x.leds[k[0]].filter(function (z) { return z !== r; });
        x.lines[k[1]] = Ledger.r2((x.lines[k[1]] || 0) + a); (x.leds[k[1]] = x.leds[k[1]] || []).push({ code: r.code, name: r.name + ' (within a year)', amount: a, id: id });
      });
    });
  };
  maturities(bsCur, to); if (own) maturities(bsPrev, dtAddDays_(yS, -1));
  bsCur.lines.other_equity = Ledger.r2((bsCur.lines.other_equity || 0) + profitYtd + earlier); bsPrev.lines.other_equity = Ledger.r2((bsPrev.lines.other_equity || 0) + priorProfit + priorEarlier);
  // notes: a number for each line with a figure
  var notes = [], noteOf = {}, addNote = function (line, cur, prev, extra) {
    var map = {}; (cur || []).forEach(function (x) { map[x.id] = { code: x.code, name: x.name, cur: x.amount, prev: 0 }; });
    (prev || []).forEach(function (x) { (map[x.id] = map[x.id] || { code: x.code, name: x.name, cur: 0, prev: 0 }).prev = x.amount; });
    var rows = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.code.localeCompare(b.code); }).concat(extra || []);
    if (!rows.length) return '';
    noteOf[line] = notes.length + 1; notes.push({ no: notes.length + 1, line: line, rows: rows }); return noteOf[line];
  };
  var bs = FS_BS_.map(function (s) {
    var tc = 0, tp = 0;
    var parts = s.parts.map(function (pt) {
      var pc = 0, pp = 0;
      var lines = pt.lines.map(function (ln) {
        var c = bsCur.lines[ln] || 0, pv = bsPrev.lines[ln] || 0;
        var extra = ln === 'other_equity' && (profitYtd || priorProfit) ? [{ code: '', name: 'profit', cur: profitYtd, prev: priorProfit }] : null;
        if (ln === 'other_equity' && (Math.abs(earlier) > 0.005 || Math.abs(priorEarlier) > 0.005)) extra = (extra || []).concat([{ code: '', name: 'earlier', cur: earlier, prev: priorEarlier }]);
        var no = Math.abs(c) > 0.005 || Math.abs(pv) > 0.005 ? addNote(ln, bsCur.leds[ln], bsPrev.leds[ln], extra) : '';
        pc = Ledger.r2(pc + c); pp = Ledger.r2(pp + pv);
        return { line: ln, note: no, cur: c, prev: pv };
      }).filter(function (x) { return Math.abs(x.cur) > 0.005 || Math.abs(x.prev) > 0.005; });
      tc = Ledger.r2(tc + pc); tp = Ledger.r2(tp + pp);
      return { h: pt.h, lines: lines, cur: pc, prev: pp };
    }).filter(function (pt) { return pt.lines.length; });
    return { side: s.side, parts: parts, cur: tc, prev: tp };
  });
  var plLines = function (keys, cur, prev) {
    return keys.map(function (ln) { var c = cur.lines[ln] || 0, pv = prev.lines[ln] || 0; return { line: ln, cur: c, prev: pv, note: Math.abs(c) > 0.005 || Math.abs(pv) > 0.005 ? addNote(ln, cur.leds[ln], prev.leds[ln]) : '' }; })
      .filter(function (x) { return Math.abs(x.cur) > 0.005 || Math.abs(x.prev) > 0.005; });
  };
  var profitLoss = { income: plLines(FS_PL_INCOME_, plCur.inc, plPrev.inc), expenses: plLines(FS_PL_EXPENSE_, plCur.exp, plPrev.exp), tax: plLines(['tax_expense'], plCur.exp, plPrev.exp), cur: plC, prev: hasPrior ? plP : null };
  // ---- cash flow (period entries only: the opening balances belong to the start)
  var cfMove = {}; Object.keys(close).forEach(function (id) { cfMove[id] = Ledger.r2((close[id] || 0) - (cfStart[id] || 0)); });
  var cfPl = { inc: dtFsByLine_(L, cfMove, ['income'], credit), exp: dtFsByLine_(L, cfMove, ['expense'], debit) }, cfP = plOf(cfPl);
  var dep = sumL(cfPl.exp.lines, ['depreciation']), fin = sumL(cfPl.exp.lines, ['finance_costs']);
  var byLine = {}; Object.keys(cfMove).forEach(function (id) {
    var l = L[id]; if (!l || ['asset', 'liability', 'equity'].indexOf(l.nature) < 0 || l.line === 'cash_bank') return;
    byLine[l.line] = Ledger.r2((byLine[l.line] || 0) - cfMove[id]);   // cash effect = − change in the debit balance
  });
  var wc = [], inv = [], fins = [], tw = 0, ti = 0, tf = 0;
  Object.keys(byLine).sort().forEach(function (ln) {
    var a = byLine[ln]; if (Math.abs(a) < 0.005) return;
    if (FS_INVESTING_.indexOf(ln) >= 0) { inv.push({ line: ln, amount: a }); ti = Ledger.r2(ti + a); }
    else if (FS_FINANCING_.indexOf(ln) >= 0) { fins.push({ line: ln, amount: a }); tf = Ledger.r2(tf + a); }
    else { wc.push({ line: ln, amount: a }); tw = Ledger.r2(tw + a); }
  });
  // depreciation was added back above: fixed assets bought are the change in their line before depreciation
  if (dep) { var fa = inv.filter(function (x) { return x.line === 'ppe'; })[0] || inv.filter(function (x) { return x.line === 'intangible_assets'; })[0];
    if (fa) fa.amount = Ledger.r2(fa.amount - dep); else inv.push({ line: 'ppe', amount: -dep }); }
  var cashOf = function (m) { var t = 0; Object.keys(m).forEach(function (id) { if (L[id] && L[id].line === 'cash_bank' && L[id].nature === 'asset') t += m[id]; }); return Ledger.r2(t); };
  var sold = 0; ['ledger.asset_gain', 'ledger.asset_loss'].forEach(function (k) { var id = Config.setting(user.companyId, k, ''); if (id) sold = Ledger.r2(sold + (cfMove[id] || 0)); });   // Drop 10.7: + a loss, − a profit
  if (sold) { var fs = inv.filter(function (x) { return x.line === 'ppe'; })[0] || inv.filter(function (x) { return x.line === 'intangible_assets'; })[0]; if (fs) fs.amount = Ledger.r2(fs.amount - sold); else inv.push({ line: 'ppe', amount: -sold }); }
  // Drop 11.3: profit, loss and fall in value of investments belong to investing
  var sold2 = 0; ['ledger.inv_gain', 'ledger.inv_loss', 'ledger.inv_fall'].forEach(function (k) { var id = Config.setting(user.companyId, k, ''); if (id) sold2 = Ledger.r2(sold2 + (cfMove[id] || 0)); });
  if (sold2) { var fi = inv.filter(function (x) { return x.line === 'nc_investments' || x.line === 'current_investments'; })[0]; if (fi) fi.amount = Ledger.r2(fi.amount - sold2); else inv.push({ line: 'current_investments', amount: -sold2 }); sold = Ledger.r2(sold + sold2); }
  var operating = Ledger.r2(cfP.pbt + dep + fin + sold + tw - cfP.tax), investing = Ledger.r2(ti - dep - sold), financing = Ledger.r2(tf - fin);
  var openCash = cashOf(cfStart), closeCash = cashOf(close), net = Ledger.r2(operating + investing + financing);
  var cashFlow = { pbt: cfP.pbt, sold: sold, dep: dep, fin: fin, wc: wc, tax: cfP.tax, operating: operating, investing: inv, investingTotal: investing, financing: fins, financingTotal: financing,
    net: net, open: openCash, close: closeCash, unexplained: Ledger.r2(closeCash - openCash - net) };
  return {
    from: dtYmd_(from), to: dtYmd_(to), fyStart: fy ? dtYmd_(fy.start_date) : '', fyName: fy ? fy.name : '', today: dtYmd_(dtDay_()),
    company: (function () { var co = dtCompanyNow_(); return { name: co.legal_name || co.trade_name || '', cin: co.cin || '' }; })(),
    prior: { label: pl.label, end: pl.end ? dtYmd_(pl.end) : '', has: hasPrior, own: own, canEdit: !own && (user.can('fin.prior_balance.create') || user.can('fin.prior_balance.edit')) },
    tb: { rows: tbRows, totals: tbT, diff: Ledger.r2(tbT.dr - tbT.cr) },
    pl: profitLoss,
    bs: { sides: bs, profitYtd: profitYtd, diff: Ledger.r2(bs[1].cur - bs[0].cur), diffPrev: hasPrior ? Ledger.r2(bs[1].prev - bs[0].prev) : 0 },
    cf: cashFlow, notes: notes, unmapped: LL.unmapped,
    ageing: { receivable: dtFsAgeing_(user, 'receivable', to), payable: dtFsAgeing_(user, 'payable', to) }
  };
}
/** fs.prior: last year's closing trial balance, a box per ledger. */
function apiFsPrior_(p, user) {
  var fy = dtFyNow_(user), pl = dtFsPriorLabel_(fy), have = {};
  dtFsPriorRows_(user, pl.label).forEach(function (r) { have[r.ledger_id] = r; });
  var LL = dtFsLedgers_(user);
  var rows = Object.keys(LL.led).map(function (id) { return LL.led[id]; }).sort(function (a, b) { return a.groupOrder - b.groupOrder || a.code.localeCompare(b.code); })
    .map(function (l) { var r = have[l.id]; return { id: l.id, code: l.code, name: l.name, group: l.group, nature: l.nature, debit: r ? dtNum_(r.debit) : 0, credit: r ? dtNum_(r.credit) : 0 }; });
  return { label: pl.label, end: pl.end ? dtYmd_(pl.end) : '', rows: rows, canEdit: user.can('fin.prior_balance.create') || user.can('fin.prior_balance.edit') };
}
/** fs.priorSave {lines: [{ledger_id, debit, credit}]}: replaces last year's figures; debits must equal credits. */
function apiFsPriorSave_(p, user) {
  var fy = dtFyNow_(user), pl = dtFsPriorLabel_(fy); if (!pl.label) throw new DtError('invalid', 'There is no open financial year');
  var L = dtFsLedgers_(user).led, errs = [], dr = 0, cr = 0, want = {};
  (p.lines || []).forEach(function (x, i) {
    var d = dtR2_(Number(x.debit) || 0), c = dtR2_(Number(x.credit) || 0);
    if (!d && !c) return;
    if (!L[x.ledger_id]) { errs.push({ field: 'lines.' + i + '.ledger_id', message: 'Not a ledger here' }); return; }
    if (d < 0 || c < 0) { errs.push({ field: 'lines.' + i + '.debit', message: 'No minus figures: use the other side' }); return; }
    if (d && c) { errs.push({ field: 'lines.' + i + '.debit', message: 'A debit or a credit, not both' }); return; }
    want[x.ledger_id] = { d: d, c: c }; dr = Ledger.r2(dr + d); cr = Ledger.r2(cr + c);
  });
  if (!errs.length && Math.abs(dr - cr) > 0.005) errs.push({ field: 'lines', message: 'Debits ₹' + dr + ' and credits ₹' + cr + ' differ by ₹' + Ledger.r2(Math.abs(dr - cr)) });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var have = {}; dtFsPriorRows_(user, pl.label).forEach(function (r) { have[r.ledger_id] = r; });
  var n = 0;
  Tx.run('prior_balance', user, function (tx) {
    Object.keys(have).forEach(function (id) { if (!want[id]) { tx.update('fin.prior_balance', have[id].id, { deleted_at: new Date() }); n++; } });
    Object.keys(want).forEach(function (id) {
      var w = want[id], h = have[id];
      if (h) { if (dtNum_(h.debit) !== w.d || dtNum_(h.credit) !== w.c) { tx.update('fin.prior_balance', h.id, { debit: w.d, credit: w.c }); n++; } }
      else { tx.insert('fin.prior_balance', { fiscal_year: pl.label, year_end: pl.end, ledger_id: id, debit: w.d, credit: w.c }); n++; }
    });
    tx.log('fin.prior_balance', user.companyId, 'update', 'Last year\'s figures (' + pl.label + ') saved: ' + n + ' change(s), total ₹' + dr);
  });
  return apiFsPrior_({}, user);
}
