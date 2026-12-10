/**
 * Drop 10.4 (design work/drop10/accounts-design.md): bank statements, matching, the reconciliation statement and the cheque register.
 * - A statement (rows of the bank's Excel or CSV file, read in the page) is checked before it is brought in: columns found by their
 *   headings or the map kept on the account, dates and amounts read, lines already here left out, the running balance followed,
 *   a missing part noticed. The first one fixes where reconciling starts (recon_from) and the bank's balance then (recon_opening).
 * - Matching: a group of statement lines and book lines (journal lines of the account's ledger) that come to the same amount.
 *   Automatic: same amount and the cheque or reference number within bank.match_ref_days, else same amount within bank.match_days,
 *   and only when there is one possibility both ways. By hand: any lines that agree (also only book lines, or only bank lines, that
 *   cancel out). Entries before recon_from and the opening balances are the starting position; a statement line that clears
 *   something from before is marked so.
 *   An entry from before the first statement can be matched too (by number, or by hand): it then leaves the starting position.
 * - Entering from the statement: charges, interest, another ledger or a transfer make a voucher (draft; posting it by someone else
 *   matches it); a customer's money or a vendor's payment is recorded at once and matched in the same save.
 * - The reconciliation statement as on any date counts a group as matched only when all its lines are up to that date, so it
 *   always explains the bank's balance. Finishing (fin.bank_recon.finish) needs every statement line up to the date in the books;
 *   the matches up to it then stay until it is reopened.
 * - Cheques: the register reads cheque receipts and payments with the day the bank cleared them; post-dated cheques (PDC) are held
 *   without any posting until deposited (a receipt) or their date comes (a payment).
 */
var BANKING_ACTIONS = {
  'brc.home': { p: 'fin.bank_statement.view', fn: function (p, u) { return apiBrcHome_(p, u); } },
  'brc.check': { p: 'fin.bank_statement.create', fn: function (p, u) { return apiBrcCheck_(p, u); } },
  'brc.import': { p: 'fin.bank_statement.create', fn: function (p, u) { return apiBrcImport_(p, u); } },
  'brc.auto': { p: 'fin.bank_match.create', fn: function (p, u) { return apiBrcAuto_(p, u); } },
  'brc.match': { p: 'fin.bank_match.create', fn: function (p, u) { return apiBrcMatch_(p, u); } },
  'brc.unmatch': { p: 'fin.bank_match.edit', fn: function (p, u) { return apiBrcUnmatch_(p, u); } },
  'brc.before': { p: 'fin.bank_line.edit', fn: function (p, u) { return apiBrcBefore_(p, u); } },
  'brc.enter': { p: 'fin.bank_line.edit', fn: function (p, u) { return apiBrcEnter_(p, u); } },
  'brc.statement': { p: 'fin.bank_statement.view', fn: function (p, u) { return apiBrcStatement_(p, u); } },
  'brc.finish': { p: 'fin.bank_recon.finish', fn: function (p, u) { return apiBrcFinish_(p, u); } },
  'brc.reopen': { p: 'fin.bank_recon.finish', fn: function (p, u) { return apiBrcReopen_(p, u); } },
  'chq.list': { any: ['fin.receipt.view', 'fin.payment.view'], fn: function (p, u) { return apiChqList_(p, u); } },
  'chq.save': { p: 'fin.pdc.create', fn: function (p, u) { return apiChqSave_(p, u); } },
  'chq.use': { p: 'fin.pdc.edit', fn: function (p, u) { return apiChqUse_(p, u); } },
  'chq.close': { p: 'fin.pdc.edit', fn: function (p, u) { return apiChqClose_(p, u); } }
};
var DT_BRC_LINE_ = null;   // the statement line a receipt, payment or voucher is being made from
var DT_PDC_ = null;        // the post-dated cheque a receipt or payment is being made from
var BRC_MAX_ROWS_ = 3000;

/* ---------------------------------------------------------------- the account and its lines */
function dtBrcBank_(user, id) {
  var b = Store.get('mdm.bank_account', id);
  if (!b || b.company_id !== user.companyId || b.account_kind === 'cash') throw new DtError('not_found', 'Pick a bank account');
  return b;
}
function dtBrcName_(b) { var l = Store.get('mdm.ledger', b.ledger_id) || {}; return (l.name || b.bank_name || 'Bank') + (b.account_no_last4 ? ' ··' + b.account_no_last4 : ''); }
function dtBrcNet_(l) { return Ledger.r2(dtNum_(l.deposit) - dtNum_(l.withdrawal)); }
/** Everything about one account: statement lines, book lines, the matches, the starting position. */
function dtBrcState_(bank) {
  var st = { bank: bank, from: bank.recon_from ? dtDay_(bank.recon_from) : null, opening: dtNum_(bank.recon_opening), lines: [], book: [], groups: {}, byLine: {}, byBook: {}, k0: 0, finished: null };
  st.lines = Store.find('fin.bank_line', function (l) { return l.bank_account_id === bank.id; }).sort(function (a, b) { return dtNum_(a.seq) - dtNum_(b.seq); });
  var je = {}; Store.find('fin.journal_entry', function () { return true; }).forEach(function (e) { je[e.id] = e; });
  Store.find('fin.journal_line', function (l) { return l.ledger_id === bank.ledger_id; }).forEach(function (l) {
    var e = je[l.journal_entry_id]; if (!e) return;
    var d = dtDay_(e.posting_date), n = Ledger.r2(dtNum_(l.debit) - dtNum_(l.credit));
    st.book.push({ id: l.id, d: d, net: n, e: e, l: l, opening: e.voucher_type === 'opening', early: e.voucher_type !== 'opening' && !!(st.from && d < st.from) });
  });
  st.book.sort(function (a, b) { return a.d - b.d || String(a.e.voucher_no).localeCompare(String(b.e.voucher_no)); });
  var lineById = {}, bookById = {};
  st.lines.forEach(function (l) { lineById[l.id] = l; }); st.book.forEach(function (b) { bookById[b.id] = b; });
  Store.find('fin.bank_match', function (m) { return m.bank_account_id === bank.id; }).forEach(function (m) {
    var g = st.groups[m.group_id] = st.groups[m.group_id] || { id: m.group_id, rows: [], last: null, bankOn: null, how: m.how };
    g.rows.push(m);
    var d = m.bank_line_id ? (lineById[m.bank_line_id] ? dtDay_(lineById[m.bank_line_id].txn_date) : null) : (bookById[m.journal_line_id] ? bookById[m.journal_line_id].d : null);
    if (d && (!g.last || d > g.last)) g.last = d;
    if (d && m.bank_line_id && (!g.bankOn || d > g.bankOn)) g.bankOn = d;
    if (m.bank_line_id) st.byLine[m.bank_line_id] = g; else st.byBook[m.journal_line_id] = g;
  });
  Store.find('fin.bank_recon', function (r) { return r.bank_account_id === bank.id && r.status === 'finished'; }).forEach(function (r) { if (!st.finished || dtDay_(r.as_on) > dtDay_(st.finished.as_on)) st.finished = r; });
  st.lineById = lineById; st.bookById = bookById;
  st.book.forEach(function (b) { b.start = b.opening || (b.early && !st.byBook[b.id]); });   // an earlier entry leaves the starting position once it is matched
  return st;
}
/** A statement line already entered as a voucher that still waits to be posted. */
function dtBrcVoucherOf_(l) { var v = l.voucher_id ? Store.get('fin.voucher', l.voucher_id) : null; return v && ['draft', 'awaiting_approval'].indexOf(v.status) >= 0 ? v : null; }
function dtBrcRef_(b) {
  var src = dtJournalSource_(b.e), row = null; try { row = src.table && src.id ? Store.get(src.table, src.id) : null; } catch (x) { row = null; }
  return row ? String(row.instrument_no || row.paid_ref || row.reference || '') : '';
}
function dtBrcNorm_(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+/, ''); }
/** The document's cheque or reference number is on the statement line (or the line's own reference is in the books). */
function dtBrcHit_(line, b) {
  var ref = dtBrcNorm_(dtBrcRef_(b)), text = dtBrcNorm_(String(line.description || '') + String(line.reference || '')), own = dtBrcNorm_(line.reference);
  if (ref.length >= 5 && text.indexOf(ref) >= 0) return true;
  // a short number (cheque 000123 printed as 123) must stand on its own
  if (ref && (own === ref || String(line.description || '').split(/[^A-Za-z0-9]+/).some(function (t) { return t.length >= 3 && dtBrcNorm_(t) === ref; }))) return true;
  return own.length >= 5 && /\d/.test(own) && dtBrcNorm_(String(b.e.narration || '') + String(b.l.line_narration || '')).indexOf(own) >= 0;
}
function dtBrcBookOut_(b) {
  var src = dtJournalSource_(b.e);
  return { id: b.id, date: dtYmd_(b.d), no: src.no || b.e.voucher_no, entryId: b.e.id, source: src, narration: b.l.line_narration || b.e.narration || '', ref: dtBrcRef_(b), amount: b.net };
}
function dtBrcLineOut_(l) { return { id: l.id, version: l.version, date: dtYmd_(l.txn_date), description: l.description || '', reference: l.reference || '', amount: dtBrcNet_(l), balance: dtNum_(l.balance), before: dtBool_(l.before_start) }; }
function dtBrcOpenLines_(st) { return st.lines.filter(function (l) { return !st.byLine[l.id] && !dtBool_(l.before_start); }); }
function dtBrcOpenBook_(st, early) { return st.from ? st.book.filter(function (b) { return !b.opening && !st.byBook[b.id] && (!b.early || (early && (st.from - b.d) / 864e5 <= early)); }) : []; }

/** brc.home {bankId?}: the accounts, and the work on the one picked. */
function apiBrcHome_(p, user) {
  var banks = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash'; });
  var out = { banks: banks.map(function (b) { return { id: b.id, name: dtBrcName_(b) }; }), today: dtYmd_(dtDay_()),
    can: { bring: user.can('fin.bank_statement.create'), match: user.can('fin.bank_match.create'), unmatch: user.can('fin.bank_match.edit'), mark: user.can('fin.bank_line.edit'), voucher: user.can('fin.voucher.create'),
      receipt: user.can('fin.receipt.create'), payment: user.can('fin.payment.create'), finish: user.can('fin.bank_recon.finish') } };
  if (!banks.length) return out;
  var bank = p.bankId ? dtBrcBank_(user, p.bankId) : banks.filter(function (b) { return !!b.recon_from; })[0] || banks[0], st = dtBrcState_(bank);
  var open = dtBrcOpenLines_(st), refDays = dtNum_(dtSetting_(user, 'bank.match_ref_days', '90')), all = dtBrcOpenBook_(st, refDays), book = all.filter(function (b) { return !b.early; }), last = st.lines[st.lines.length - 1];
  out.bankId = bank.id; out.name = dtBrcName_(bank);
  out.from = st.from ? dtYmd_(st.from) : ''; out.to = last ? dtYmd_(last.txn_date) : ''; out.bankBalance = last ? dtNum_(last.balance) : st.opening;
  out.finished = st.finished ? { id: st.finished.id, version: st.finished.version, on: dtYmd_(st.finished.as_on) } : null;
  out.statements = Store.find('fin.bank_statement', function (s) { return s.bank_account_id === bank.id; }).sort(function (a, b) { return dtDay_(b.to_date) - dtDay_(a.to_date); }).slice(0, 12)
    .map(function (s) { return { from: dtYmd_(s.from_date), to: dtYmd_(s.to_date), lines: dtNum_(s.line_count), skipped: dtNum_(s.skipped), file: s.file_name || '' }; });
  out.openCount = open.length; out.bookCount = book.length;
  out.lines = open.slice(0, 200).map(function (l) {
    var x = dtBrcLineOut_(l), v = dtBrcVoucherOf_(l), d = dtDay_(l.txn_date);
    x.voucher = v ? { id: v.id, no: v.voucher_no } : null;
    x.suggest = v ? [] : all.filter(function (b) { return Math.abs(b.net - x.amount) < 0.005; }).map(function (b) { return { b: b, hit: dtBrcHit_(l, b), far: Math.abs(b.d - d) }; })
      .sort(function (a, c) { return (c.hit ? 1 : 0) - (a.hit ? 1 : 0) || a.far - c.far; }).slice(0, 3).map(function (s) { var o = dtBrcBookOut_(s.b); o.hit = s.hit; return o; });
    return x;
  });
  out.book = book.slice(0, 300).map(dtBrcBookOut_);
  out.early = all.filter(function (b) { return b.early; }).slice(-200).map(dtBrcBookOut_);   // before the first statement: already in the starting balance unless matched
  out.done = Object.keys(st.groups).map(function (k) { return st.groups[k]; }).sort(function (a, b) { return (b.last || 0) - (a.last || 0); }).slice(0, 60).map(function (g) {
    return { id: g.id, how: g.how, on: g.last ? dtYmd_(g.last) : '', fixed: !!(st.finished && g.last && g.last <= dtDay_(st.finished.as_on)),
      lines: g.rows.filter(function (m) { return m.bank_line_id && st.lineById[m.bank_line_id]; }).map(function (m) { return dtBrcLineOut_(st.lineById[m.bank_line_id]); }),
      book: g.rows.filter(function (m) { return m.journal_line_id && st.bookById[m.journal_line_id]; }).map(function (m) { return dtBrcBookOut_(st.bookById[m.journal_line_id]); }) };
  });
  out.before = st.lines.filter(function (l) { return dtBool_(l.before_start); }).map(dtBrcLineOut_);
  if (out.can.mark) {
    out.ledgers = Store.find('mdm.ledger', function (l) { return l.company_id === user.companyId && dtVoucherAllowed_(l) && l.id !== bank.ledger_id && l.ledger_type !== 'bank' && l.ledger_type !== 'cash'; })
      .sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); }).map(function (l) { return { id: l.id, code: l.code, name: l.name }; });
    out.accounts = Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.id !== bank.id; }).map(function (b) { return { id: b.id, name: dtBrcName_(b) }; });
    var names = function (full, can) { return can ? Store.find(full, function (c) { return c.company_id === user.companyId; }).map(function (c) { var pt = dtParty_(c.party_id); return { id: c.party_id, name: pt ? pt.name : '' }; }).filter(function (x) { return x.name; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) : []; };
    out.customers = names('mdm.customer', out.can.receipt); out.vendors = names('mdm.vendor', out.can.payment);
  }
  return out;
}

/* ---------------------------------------------------------------- bringing a statement in */
var BRC_HEADS_ = { date: /^(txn|tran|transaction|posting|post|value)?\s*\.?\s*(date|dt)\.?$|^date/i, bal: /balance|^bal/i, wd: /withdraw|debit|^dr\.?( amount| amt)?$|paid out/i, dep: /deposit|credit|^cr\.?( amount| amt)?$|paid in/i,
  ref: /ref|cheque|chq|utr|instrument/i, desc: /narration|description|particular|remark|details/i, drcr: /dr\s*\/\s*cr|cr\s*\/\s*dr|^type$|^dr\.?\s*cr/i, amt: /^(transaction |txn )?(amount|amt)/i };
var BRC_KEYS_ = ['date', 'desc', 'ref', 'wd', 'dep', 'amt', 'drcr', 'bal'];
/** Which row holds the headings and which column is what. */
function dtBrcGuess_(rows, saved) {
  var best = null;
  for (var r = 0; r < Math.min(rows.length, 40); r++) {
    var map = {}, used = {}, row = rows[r].map(function (c) { return String(c === null || c === undefined ? '' : c).trim(); });
    if (saved && saved.heads) {
      BRC_KEYS_.forEach(function (k) { if (saved.heads[k]) { var i = row.indexOf(saved.heads[k]); if (i >= 0) map[k] = i; } });
      if (BRC_KEYS_.every(function (k) { return !saved.heads[k] || map[k] !== undefined; }) && map.date !== undefined) return { row: r, map: map, order: saved.order || 'dmy', saved: true };
      map = {};
    }
    ['drcr', 'date', 'bal', 'wd', 'dep', 'amt', 'ref', 'desc'].forEach(function (k) {
      for (var i = 0; i < row.length; i++) if (row[i] && !used[i] && BRC_HEADS_[k].test(row[i])) { map[k] = i; used[i] = true; break; }
    });
    var ok = map.date !== undefined && ((map.wd !== undefined && map.dep !== undefined) || map.amt !== undefined), n = Object.keys(map).length;
    if (ok && (!best || n > best.n)) best = { row: r, map: map, order: 'dmy', n: n };
  }
  return best || { row: 0, map: {}, order: 'dmy' };
}
var BRC_MONTHS_ = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function dtBrcDate_(v, order) {
  var s = String(v === null || v === undefined ? '' : v).trim(), y, m, d, x;
  if ((x = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) { y = +x[1]; m = +x[2]; d = +x[3]; }
  else if ((x = /^(\d{1,2})[\s\/.-]([A-Za-z]{3})[a-z]*[\s\/.,-]+(\d{2,4})/.exec(s))) { d = +x[1]; m = BRC_MONTHS_.indexOf(x[2].toLowerCase()) + 1; y = +x[3]; }
  else if ((x = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(s))) { d = order === 'mdy' ? +x[2] : +x[1]; m = order === 'mdy' ? +x[1] : +x[2]; y = +x[3]; }
  else return null;
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > new Date(y, m, 0).getDate()) return null;
  return y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
}
/** An amount as banks print it: 1,234.50 Cr, (500.00), ₹ 20. Empty → 0; not an amount → NaN. Dr is minus. */
function dtBrcMoney_(v) {
  var s = String(v === null || v === undefined ? '' : v).replace(/[\s,₹]|INR|Rs\.?/gi, ''), sign = 1;
  if (!s || s === '-' || s === '–') return 0;
  if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1); }
  if (/dr\.?$/i.test(s)) { sign = -sign; s = s.replace(/dr\.?$/i, ''); } else s = s.replace(/cr\.?$/i, '');
  if (!/^[+-]?\d*\.?\d+$/.test(s)) return NaN;
  return Ledger.r2(Number(s) * sign);
}
/** p: {bankId, rows, map?, headRow?, order?, opening?}. What would be brought in, with what is wrong. */
function dtBrcPlan_(p, user) {
  var bank = dtBrcBank_(user, p.bankId), rows = (p.rows || []).filter(function (r) { return r && r.length; });
  if (!rows.length) throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'The file has no rows' }]);
  if (rows.length > BRC_MAX_ROWS_) throw new DtError('invalid', 'invalid', [{ field: 'file', message: 'More than ' + BRC_MAX_ROWS_ + ' rows: bring in a shorter period' }]);
  var g = p.map ? { row: dtNum_(p.headRow), map: {}, order: p.order === 'mdy' ? 'mdy' : 'dmy' } : dtBrcGuess_(rows, dtPayJson_(bank.statement_map, null));
  if (p.map) BRC_KEYS_.forEach(function (k) { if (p.map[k] !== undefined && p.map[k] !== '' && p.map[k] !== null) g.map[k] = Number(p.map[k]); });
  var m = g.map, heads = (rows[g.row] || []).map(function (c) { return String(c === null || c === undefined ? '' : c).trim(); }), out = { bank: bank, headRow: g.row, heads: heads, map: m, order: g.order, saved: !!g.saved, problems: [], warnings: [], lines: [], skipped: 0, opening: null, needOpening: false };
  if (m.date === undefined) out.problems.push('Pick the date column');
  if (m.amt === undefined && (m.wd === undefined || m.dep === undefined)) out.problems.push('Pick the withdrawal and deposit columns, or the one amount column');
  if (out.problems.length) return out;
  var all = [], today = dtYmd_(dtDay_()), cell = function (r, k) { return m[k] === undefined ? '' : r[m[k]]; };
  for (var i = g.row + 1; i < rows.length; i++) {
    var r = rows[i], raw = String(cell(r, 'date') === null || cell(r, 'date') === undefined ? '' : cell(r, 'date')).trim(), date = dtBrcDate_(raw, g.order), wd = 0, dep = 0;
    if (m.amt !== undefined && (m.wd === undefined || m.dep === undefined)) {
      var a = dtBrcMoney_(cell(r, 'amt')), mark = String(cell(r, 'drcr') || '').trim();
      if (m.drcr !== undefined && mark) { a = Math.abs(a); if (/^d|with/i.test(mark)) a = -a; }
      if (a < 0) wd = -a; else dep = a;
    } else { wd = Math.abs(dtBrcMoney_(cell(r, 'wd'))); dep = Math.abs(dtBrcMoney_(cell(r, 'dep'))); }
    var bal = m.bal === undefined ? null : dtBrcMoney_(cell(r, 'bal'));
    if (!date) {   // headings, totals and the opening line carry no date; a line that looks like a movement but has an odd date is wrong
      if (/^\d/.test(raw) && (wd || dep)) out.problems.push('Row ' + (i + 1) + ': the date "' + raw + '" cannot be read');
      continue;
    }
    if (isNaN(wd) || isNaN(dep) || (bal !== null && isNaN(bal))) { out.problems.push('Row ' + (i + 1) + ': an amount cannot be read'); continue; }
    if (!wd && !dep) continue;
    if (wd && dep) { out.problems.push('Row ' + (i + 1) + ': both a withdrawal and a deposit'); continue; }
    if (date > today) { out.problems.push('Row ' + (i + 1) + ': ' + date + ' is still to come; check the order of the date'); continue; }
    all.push({ row: i + 1, date: date, description: String(cell(r, 'desc') || '').trim().slice(0, 300), reference: String(cell(r, 'ref') || '').trim().replace(/^'+|^-$/g, '').slice(0, 60), withdrawal: wd, deposit: dep, balance: bal });
  }
  if (out.problems.length > 20) out.problems = out.problems.slice(0, 20).concat(['…']);
  if (!all.length) { if (!out.problems.length) out.problems.push('No lines found'); return out; }
  if (out.problems.length) return out;
  // banks print newest first or oldest first
  var breaks = function (list) { var n = 0; for (var k = 1; k < list.length; k++) if (Math.abs(Ledger.r2(list[k - 1].balance + list[k].deposit - list[k].withdrawal) - list[k].balance) > 0.005) n++; return n; };
  var back = all.slice().reverse(), flip = all[0].date > all[all.length - 1].date;
  if (m.bal !== undefined && all[0].date === all[all.length - 1].date) flip = breaks(back) < breaks(all);
  if (flip) all = back;
  for (var q = 1; q < all.length; q++) if (all[q].date < all[q - 1].date) { out.problems.push('Row ' + all[q].row + ': the dates do not run in order; check the order of the date'); return out; }
  // what is already here
  var have = {}, lastL = null; Store.find('fin.bank_line', function (l) { return l.bank_account_id === bank.id; }).forEach(function (l) { have[l.line_key] = true; if (!lastL || dtNum_(l.seq) > dtNum_(lastL.seq)) lastL = l; });
  var seen = {}, fresh = [];
  all.forEach(function (x) {
    var base = [x.date, x.withdrawal, x.deposit, dtBrcNorm_(x.reference), dtBrcNorm_(x.description).slice(0, 60), m.bal !== undefined ? x.balance : ''].join('|');
    seen[base] = (seen[base] || 0) + 1; x.key = base + '#' + seen[base];
    if (have[x.key]) out.skipped++; else fresh.push(x);
  });
  out.lines = fresh; out.lastSeq = lastL ? dtNum_(lastL.seq) : 0;
  if (!fresh.length) return out;
  if (lastL && fresh[0].date < dtYmd_(lastL.txn_date)) { out.problems.push('Row ' + fresh[0].row + ': ' + fresh[0].date + ' is before the last line brought in (' + dtYmd_(lastL.txn_date) + ')'); return out; }
  var first = fresh[0], given = p.opening === '' || p.opening === undefined || p.opening === null ? null : dtBrcMoney_(p.opening);
  if (m.bal !== undefined) out.opening = Ledger.r2(first.balance - first.deposit + first.withdrawal);
  else if (lastL) out.opening = dtNum_(lastL.balance);
  else if (given !== null && !isNaN(given)) out.opening = given;
  else { out.needOpening = true; return out; }
  if (lastL && Math.abs(out.opening - dtNum_(lastL.balance)) > 0.005) out.warnings.push('The lines start from ₹' + out.opening.toFixed(2) + ' but the last one here ended at ₹' + dtNum_(lastL.balance).toFixed(2) + ': a part of the statement may be missing');
  var run = out.opening;
  fresh.forEach(function (x) {
    run = Ledger.r2(run + x.deposit - x.withdrawal);
    if (x.balance === null) x.balance = run;
    else if (Math.abs(x.balance - run) > 0.005) { if (out.warnings.length < 8) out.warnings.push('Row ' + x.row + ': the balance ₹' + x.balance.toFixed(2) + ' does not follow (₹' + run.toFixed(2) + ' expected)'); run = x.balance; }
  });
  out.closing = fresh[fresh.length - 1].balance;
  return out;
}
function apiBrcCheck_(p, user) {
  var x = dtBrcPlan_(p, user), d = 0, w = 0;
  x.lines.forEach(function (l) { d = Ledger.r2(d + l.deposit); w = Ledger.r2(w + l.withdrawal); });
  return { headRow: x.headRow, heads: x.heads, map: x.map, order: x.order, saved: x.saved, problems: x.problems, warnings: x.warnings, count: x.lines.length, skipped: x.skipped, opening: x.opening, closing: x.closing === undefined ? null : x.closing,
    needOpening: x.needOpening, deposits: d, withdrawals: w, from: x.lines.length ? x.lines[0].date : '', to: x.lines.length ? x.lines[x.lines.length - 1].date : '',
    sample: x.lines.slice(0, 5).map(function (l) { return { date: l.date, description: l.description, reference: l.reference, amount: Ledger.r2(l.deposit - l.withdrawal), balance: l.balance }; }) };
}
/** brc.import: the same as check, then kept; matched automatically straight after. */
function apiBrcImport_(p, user) {
  var n = 0, skipped = 0;
  Tx.run('bank_statement', user, function (tx) {
    var x = dtBrcPlan_(p, user), errs = x.problems.map(function (m) { return { field: 'file', message: m }; });   // worked out again inside the lock
    if (!errs.length && x.needOpening) errs.push({ field: 'opening', message: 'Enter the bank\'s balance before the first line' });
    if (!errs.length && !x.lines.length) errs.push({ field: 'file', message: 'Every line is already here' });
    if (!errs.length && x.warnings.length && !p.accept) errs = x.warnings.map(function (m) { return { field: 'file', message: m }; });
    if (errs.length) throw new DtError('invalid', 'invalid', errs);
    var first = x.lines[0], last = x.lines[x.lines.length - 1];
    var s = tx.insert('fin.bank_statement', { bank_account_id: x.bank.id, file_name: String(p.fileName || '').slice(0, 120), from_date: dtDay_(first.date), to_date: dtDay_(last.date), opening_balance: x.opening, closing_balance: last.balance, line_count: x.lines.length, skipped: x.skipped });
    x.lines.forEach(function (l, i) {
      tx.insert('fin.bank_line', { bank_statement_id: s.id, bank_account_id: x.bank.id, seq: x.lastSeq + i + 1, txn_date: dtDay_(l.date), description: l.description, reference: l.reference, withdrawal: l.withdrawal, deposit: l.deposit,
        balance: l.balance, line_key: l.key, before_start: false, voucher_id: '' });
    });
    var heads = {}; BRC_KEYS_.forEach(function (k) { if (x.map[k] !== undefined && x.heads[x.map[k]]) heads[k] = x.heads[x.map[k]]; });
    var ch = { statement_map: JSON.stringify({ heads: heads, order: x.order }) };
    if (!x.bank.recon_from) { ch.recon_from = dtDay_(first.date); ch.recon_opening = x.opening; }
    tx.update('mdm.bank_account', x.bank.id, ch);
    tx.log('fin.bank_statement', s.id, 'commit', x.lines.length + ' lines, ' + first.date + ' to ' + last.date + (x.warnings.length ? '; brought in with: ' + x.warnings[0] : ''));
    n = x.lines.length; skipped = x.skipped;
  });
  var a = user.can('fin.bank_match.create') ? dtBrcAutoRun_(p.bankId, user) : 0, out = apiBrcHome_({ bankId: p.bankId }, user);
  out.brought = n; out.left = skipped; out.matched = a;
  return out;
}

/* ---------------------------------------------------------------- matching */
function dtBrcGuard_(st, last) {
  if (st.finished && last && last <= dtDay_(st.finished.as_on)) throw new DtError('invalid', 'The reconciliation is finished up to ' + dtYmd_(st.finished.as_on) + ': reopen it first');
}
function dtBrcWrite_(tx, bank, lines, book, how) {
  var gid = Utilities.getUuid();
  lines.forEach(function (l) { tx.insert('fin.bank_match', { group_id: gid, bank_account_id: bank.id, bank_line_id: l.id, journal_line_id: '', amount: dtBrcNet_(l), how: how }); });
  book.forEach(function (b) { tx.insert('fin.bank_match', { group_id: gid, bank_account_id: bank.id, bank_line_id: '', journal_line_id: b.id, amount: b.net, how: how }); });
  return gid;
}
function dtBrcAutoRun_(bankId, user) {
  var bank = dtBrcBank_(user, bankId), n = 0, days = dtNum_(dtSetting_(user, 'bank.match_days', '3')), refDays = dtNum_(dtSetting_(user, 'bank.match_ref_days', '90'));
  if (!bank.recon_from) return 0;
  Tx.run('bank_auto_match', user, function (tx) {
    var st = dtBrcState_(dtBrcBank_(user, bankId)), open = dtBrcOpenLines_(st).filter(function (l) { return !dtBrcVoucherOf_(l); }), book = dtBrcOpenBook_(st, refDays), usedL = {}, usedB = {};
    var fin = st.finished ? dtDay_(st.finished.as_on) : null;
    [true, false].forEach(function (byRef) {
      var fits = function (l, b) {
        if (usedL[l.id] || usedB[b.id] || Math.abs(dtBrcNet_(l) - b.net) > 0.005) return false;
        var d = dtDay_(l.txn_date), gap = Math.abs(d - b.d) / 864e5;
        if (fin && d <= fin && b.d <= fin) return false;
        return byRef ? gap <= refDays && dtBrcHit_(l, b) : !b.early && gap <= days;
      };
      var pairs = [], per = {};
      open.forEach(function (l) { var c = book.filter(function (b) { return fits(l, b); }); if (c.length === 1) { pairs.push([l, c[0]]); } c.forEach(function (b) { per[b.id] = (per[b.id] || 0) + 1; }); });
      pairs.forEach(function (x) { if (per[x[1].id] !== 1) return; usedL[x[0].id] = usedB[x[1].id] = true; dtBrcWrite_(tx, bank, [x[0]], [x[1]], 'auto'); n++; });
    });
    if (n) tx.log('mdm.bank_account', bank.id, 'update', n + ' statement lines matched automatically');
  });
  return n;
}
function apiBrcAuto_(p, user) { var n = dtBrcAutoRun_(p.bankId, user), out = apiBrcHome_({ bankId: p.bankId }, user); out.matched = n; return out; }
/** brc.match {bankId, lineIds, bookIds}: both sides must come to the same amount. */
function apiBrcMatch_(p, user) {
  var bank = dtBrcBank_(user, p.bankId), uniq = function (a) { return (a || []).filter(function (v, i, x) { return x.indexOf(v) === i; }); }, li = uniq(p.lineIds), bi = uniq(p.bookIds);
  if (li.length + bi.length < 2) throw new DtError('invalid', 'Pick the lines that belong together');
  Tx.run('bank_match', user, function (tx) {
    var st = dtBrcState_(bank), a = 0, b = 0, last = null;
    var lines = li.map(function (id) { var l = st.lineById[id]; if (!l) throw new DtError('not_found', 'Not found'); if (st.byLine[id] || dtBool_(l.before_start)) throw new DtError('changed', 'A line is already matched'); if (dtBrcVoucherOf_(l)) throw new DtError('invalid', 'A voucher made from this line waits to be posted'); a = Ledger.r2(a + dtBrcNet_(l)); var d = dtDay_(l.txn_date); if (!last || d > last) last = d; return l; });
    var book = bi.map(function (id) { var x = st.bookById[id]; if (!x || x.opening) throw new DtError('not_found', 'Not found'); if (st.byBook[id]) throw new DtError('changed', 'An entry is already matched'); b = Ledger.r2(b + x.net); if (!last || x.d > last) last = x.d; return x; });
    if (Math.abs(a - b) > 0.005) throw new DtError('invalid', 'At the bank ₹' + a.toFixed(2) + ', in the books ₹' + b.toFixed(2) + ': they must agree');
    dtBrcGuard_(st, last);
    dtBrcWrite_(tx, bank, lines, book, 'manual');
    tx.log('mdm.bank_account', bank.id, 'update', 'Matched by hand: ₹' + a.toFixed(2) + ' (' + lines.length + ' at the bank, ' + book.length + ' in the books)');
  });
  return apiBrcHome_({ bankId: bank.id }, user);
}
function apiBrcUnmatch_(p, user) {
  var bank = dtBrcBank_(user, p.bankId);
  Tx.run('bank_unmatch', user, function (tx) {
    var st = dtBrcState_(bank), g = st.groups[p.groupId]; if (!g) throw new DtError('not_found', 'Not found');
    dtBrcGuard_(st, g.last);
    g.rows.forEach(function (m) { tx.update('fin.bank_match', m.id, { deleted_at: new Date() }); });
    tx.log('mdm.bank_account', bank.id, 'update', 'Match taken off');
  });
  return apiBrcHome_({ bankId: bank.id }, user);
}
/** brc.before {bankId, lineId, on}: the line clears something inside the opening balance of the books (or no longer). */
function apiBrcBefore_(p, user) {
  var bank = dtBrcBank_(user, p.bankId);
  Tx.run('bank_before', user, function (tx) {
    var st = dtBrcState_(bank), l = st.lineById[p.lineId]; if (!l) throw new DtError('not_found', 'Not found');
    if (st.byLine[l.id]) throw new DtError('invalid', 'The line is matched');
    if (dtBrcVoucherOf_(l)) throw new DtError('invalid', 'A voucher made from this line waits to be posted');
    dtBrcGuard_(st, dtDay_(l.txn_date));
    tx.update('fin.bank_line', l.id, { before_start: !!p.on }, p.version);
  });
  return apiBrcHome_({ bankId: bank.id }, user);
}

/* ---------------------------------------------------------------- entering from the statement */
/** brc.enter {bankId, lineId, kind: charge | interest | ledger | transfer | receipt | payment, ledgerId?, otherBankId?, partyId?, mode?, narration?, reference?}. */
function apiBrcEnter_(p, user) {
  var bank = dtBrcBank_(user, p.bankId), st = dtBrcState_(bank), l = st.lineById[p.lineId]; if (!l) throw new DtError('not_found', 'Not found');
  if (st.byLine[l.id] || dtBool_(l.before_start)) throw new DtError('invalid', 'The line is already matched');
  if (dtBrcVoucherOf_(l)) throw new DtError('invalid', 'A voucher made from this line waits to be posted');
  var net = dtBrcNet_(l), amt = Math.abs(net), money = net > 0, date = dtYmd_(l.txn_date), narr = String(p.narration || l.description || '').trim() || 'From the bank statement', ref = String(p.reference || l.reference || l.description || '').trim().slice(0, 60);
  var kind = p.kind, made = null;
  if (['charge', 'interest', 'ledger', 'transfer', 'receipt', 'payment'].indexOf(kind) < 0) throw new DtError('invalid', 'invalid', [{ field: 'kind', message: 'Pick what it is' }]);
  if (kind === 'receipt' && !money) throw new DtError('invalid', 'invalid', [{ field: 'kind', message: 'Money left the bank on this line' }]);
  if (kind === 'payment' && money) throw new DtError('invalid', 'invalid', [{ field: 'kind', message: 'Money came in on this line' }]);
  var need = kind === 'receipt' ? 'fin.receipt.create' : kind === 'payment' ? 'fin.payment.create' : 'fin.voucher.create';
  if (!user.can(need)) throw new DtError('no_access', 'msg.no_access');
  DT_BRC_LINE_ = { id: l.id, bank: bank };
  try {
    if (kind === 'receipt') { var rc = apiReceiptCreate_({ partyId: p.partyId, amount: amt, mode: p.mode || 'neft_rtgs', instrument_no: ref, receipt_date: date, bank_account_id: bank.id }, user); made = { no: rc.no, id: rc.id }; }
    else if (kind === 'payment') { var py = apiPaymentCreate_({ partyId: p.partyId, amount: amt, mode: p.mode || 'neft_rtgs', instrument_no: ref, payment_date: date, bank_account_id: bank.id }, user); made = { no: py.no, id: py.id }; }
    else if (kind === 'transfer') {
      var other = p.otherBankId ? Store.get('mdm.bank_account', p.otherBankId) : null;
      if (!other || other.company_id !== user.companyId || other.id === bank.id) throw new DtError('invalid', 'invalid', [{ field: 'otherBankId', message: 'Pick the other account' }]);
      var c = apiVoucherSave_({ kind: 'contra', voucher_date: date, narration: narr, bank_account_id: money ? other.id : bank.id, to_bank_account_id: money ? bank.id : other.id, amount: amt }, user); made = { no: c.no, id: c.id, voucher: true };
    } else {
      var lid = kind === 'charge' ? Ledger.setting(user, 'ledger.bank_charges') : kind === 'interest' ? Ledger.setting(user, money ? 'ledger.bank_interest' : 'ledger.bank_interest_paid') : p.ledgerId;
      if (!lid) throw new DtError('invalid', 'invalid', [{ field: 'ledgerId', message: 'Pick the ledger' }]);
      var v = apiVoucherSave_({ kind: money ? 'receipt' : 'payment', voucher_date: date, narration: narr, bank_account_id: bank.id, lines: [{ ledger_id: lid, amount: amt }] }, user); made = { no: v.no, id: v.id, voucher: true };
    }
  } finally { DT_BRC_LINE_ = null; }
  var out = apiBrcHome_({ bankId: bank.id }, user); out.made = made;
  return out;
}
/** A receipt or payment made from a statement line: matched in the same save. */
function dtBrcTaken_(tx, je, ledgerId) {
  if (!DT_BRC_LINE_ || DT_BRC_LINE_.bank.ledger_id !== ledgerId) return;
  var l = Store.get('fin.bank_line', DT_BRC_LINE_.id), jl = je._lines.filter(function (x) { return x.ledger_id === ledgerId; })[0];
  if (Store.find('fin.bank_match', function (m) { return m.bank_line_id === l.id; }).length) throw new DtError('changed', 'The line is already matched');
  var st = dtBrcState_(DT_BRC_LINE_.bank); dtBrcGuard_(st, dtDay_(l.txn_date));
  dtBrcWrite_(tx, DT_BRC_LINE_.bank, [l], [{ id: jl._line.id, net: Ledger.r2(dtNum_(jl.debit) - dtNum_(jl.credit)) }], 'entered');
}
/** A voucher made from a statement line: the line remembers it until it is posted. */
function dtBrcVoucher_(tx, v) { if (DT_BRC_LINE_) { var l = Store.get('fin.bank_line', DT_BRC_LINE_.id); if (dtBrcVoucherOf_(l)) throw new DtError('changed', 'A voucher made from this line waits to be posted'); tx.update('fin.bank_line', l.id, { voucher_id: v.id }); } }
/** Posting that voucher matches the two, if the amount is still the same. */
function dtBrcPosted_(tx, v, je) {
  Store.find('fin.bank_line', function (l) { return l.voucher_id === v.id; }).forEach(function (l) {
    var bank = Store.get('mdm.bank_account', l.bank_account_id), jl = je._lines.filter(function (x) { return x.ledger_id === bank.ledger_id && Math.abs(Ledger.r2(dtNum_(x.debit) - dtNum_(x.credit)) - dtBrcNet_(l)) < 0.005; })[0];
    if (!jl || dtBool_(l.before_start) || Store.find('fin.bank_match', function (m) { return m.bank_line_id === l.id; }).length) return;
    dtBrcWrite_(tx, bank, [l], [{ id: jl._line.id, net: dtBrcNet_(l) }], 'entered');
  });
}

/* ---------------------------------------------------------------- the reconciliation statement */
function dtBrcRecon_(st, asOn) {
  var r = { book: 0, np: [], nc: [], nb: [], npT: 0, ncT: 0, nbT: 0, k0: 0, start: 0, bank: st.opening };
  var at = function (g) { return !!(g && g.last && g.last <= asOn); };
  st.book.forEach(function (b) {
    if (b.d > asOn) return;
    r.book = Ledger.r2(r.book + b.net);
    if (b.start) { r.k0 = Ledger.r2(r.k0 + b.net); return; }
    if (at(st.byBook[b.id])) return;
    if (b.net > 0) { r.nc.push(b); r.ncT = Ledger.r2(r.ncT + b.net); } else { r.np.push(b); r.npT = Ledger.r2(r.npT - b.net); }
  });
  var before = 0;
  st.lines.forEach(function (l) {
    if (dtDay_(l.txn_date) > asOn) return;
    r.bank = dtNum_(l.balance);
    if (dtBool_(l.before_start)) { before = Ledger.r2(before + dtBrcNet_(l)); return; }
    if (at(st.byLine[l.id])) return;
    r.nb.push(l); r.nbT = Ledger.r2(r.nbT + dtBrcNet_(l));
  });
  r.start = Ledger.r2(st.opening - r.k0 + before);
  r.expected = Ledger.r2(r.book + r.npT - r.ncT + r.nbT + r.start);
  r.difference = Ledger.r2(r.bank - r.expected);
  return r;
}
function apiBrcStatement_(p, user) {
  var bank = dtBrcBank_(user, p.bankId), st = dtBrcState_(bank);
  if (!st.from) throw new DtError('invalid', 'No statement brought in yet');
  var last = st.lines[st.lines.length - 1], asOn = p.asOn ? dtDay_(p.asOn) : dtDay_(last.txn_date);
  if (asOn < st.from) throw new DtError('invalid', 'invalid', [{ field: 'asOn', message: 'Statements start on ' + dtYmd_(st.from) }]);
  var r = dtBrcRecon_(st, asOn), co = dtCompanyNow_(), rec = Store.find('fin.bank_recon', function (x) { return x.bank_account_id === bank.id && x.status === 'finished' && dtDay_(x.as_on).getTime() === asOn.getTime(); })[0];
  return { bankId: bank.id, name: dtBrcName_(bank), company: co.legal_name || co.trade_name || '', asOn: dtYmd_(asOn), lastLine: dtYmd_(last.txn_date), book: r.book, notPresented: r.npT, notCredited: r.ncT, notInBooks: r.nbT, start: r.start, expected: r.expected, bank: r.bank, difference: r.difference,
    np: r.np.map(dtBrcBookOut_), nc: r.nc.map(dtBrcBookOut_), nb: r.nb.map(dtBrcLineOut_), beyond: asOn > dtDay_(last.txn_date),
    finished: rec ? { id: rec.id, version: rec.version, by: dtNames_()[rec.finished_by] || '', at: rec.finished_at, changed: Math.abs(dtNum_(rec.book_balance) - r.book) > 0.005 || Math.abs(dtNum_(rec.bank_balance) - r.bank) > 0.005 } : null,
    latest: st.finished ? dtYmd_(st.finished.as_on) : '', canFinish: user.can('fin.bank_recon.finish') && !rec && (!st.finished || asOn > dtDay_(st.finished.as_on)) };
}
/** brc.finish {bankId, asOn, acceptStart}. */
function apiBrcFinish_(p, user) {
  var bank = dtBrcBank_(user, p.bankId), asOn = dtDay_(p.asOn);
  Tx.run('bank_recon', user, function (tx) {
    var st = dtBrcState_(bank); if (!st.from) throw new DtError('invalid', 'No statement brought in yet');
    var last = dtDay_(st.lines[st.lines.length - 1].txn_date);
    if (asOn > last) throw new DtError('invalid', 'The statement here ends on ' + dtYmd_(last));
    if (st.finished && asOn <= dtDay_(st.finished.as_on)) throw new DtError('invalid', 'Already finished up to ' + dtYmd_(st.finished.as_on));
    var r = dtBrcRecon_(st, asOn);
    if (r.nb.length) throw new DtError('invalid', r.nb.length + ' line(s) of the statement are not in the books yet');
    if (Math.abs(r.difference) > 0.005) throw new DtError('invalid', 'There is a difference of ₹' + r.difference.toFixed(2));
    if (Math.abs(r.start) > 0.005 && !p.acceptStart) throw new DtError('invalid', 'invalid', [{ field: 'acceptStart', message: '₹' + r.start.toFixed(2) + ' is left from before we started: confirm it is right' }]);
    var rec = tx.insert('fin.bank_recon', { bank_account_id: bank.id, as_on: asOn, book_balance: r.book, bank_balance: r.bank, not_presented: r.npT, not_credited: r.ncT, not_in_books: r.nbT, finished_by: user.id, finished_at: new Date(), status: 'finished', reopen_reason: '' });
    tx.log('fin.bank_recon', rec.id, 'approve', dtBrcName_(bank) + ' reconciled up to ' + dtYmd_(asOn) + ': books ₹' + r.book.toFixed(2) + ', bank ₹' + r.bank.toFixed(2));
  });
  return apiBrcStatement_({ bankId: bank.id, asOn: p.asOn }, user);
}
function apiBrcReopen_(p, user) {
  var bank = dtBrcBank_(user, p.bankId), why = String(p.reason || '').trim(), st = dtBrcState_(bank);
  if (!st.finished) throw new DtError('invalid', 'Nothing is finished yet');
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('bank_recon_reopen', user, function (tx) { tx.update('fin.bank_recon', st.finished.id, { status: 'reopened', reopen_reason: why }); tx.log('fin.bank_recon', st.finished.id, 'update', 'Reopened: ' + why); });
  return apiBrcHome_({ bankId: bank.id }, user);
}

/* ---------------------------------------------------------------- cheques */
/** When the bank passed each journal line: {journalLineId: date}. */
function dtChqCleared_() {
  var g = {}, out = {};
  Store.find('fin.bank_match', function () { return true; }).forEach(function (m) {
    var x = g[m.group_id] = g[m.group_id] || { j: [], d: null };
    if (m.journal_line_id) x.j.push(m.journal_line_id);
    else { var l = Store.get('fin.bank_line', m.bank_line_id); if (l) { var d = dtDay_(l.txn_date); if (!x.d || d > x.d) x.d = d; } }
  });
  Object.keys(g).forEach(function (k) { if (g[k].d) g[k].j.forEach(function (j) { out[j] = g[k].d; }); });
  return out;
}
function apiChqList_(p, user) {
  var cleared = dtChqCleared_(), today = dtDay_(), stale = dtNum_(dtSetting_(user, 'cheque.stale_days', '90')), byJe = {}, banks = {};
  Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId; }).forEach(function (b) { banks[b.id] = b; });
  Store.find('fin.journal_line', function (l) { return Object.keys(banks).some(function (k) { return banks[k].ledger_id === l.ledger_id; }); }).forEach(function (l) { byJe[l.journal_entry_id + '|' + l.ledger_id] = l.id; });
  var row = function (x, no, date, kind) {
    var b = banks[x.bank_account_id] || {}, c = cleared[byJe[x.journal_entry_id + '|' + b.ledger_id]] || null, d = dtDay_(x.instrument_date || date), days = Math.floor((today - d) / 864e5);
    return { id: x.id, kind: kind, no: no, chequeNo: x.instrument_no || '', date: dtYmd_(d), party: dtParty_(x.party_id).name, bank: b.id ? dtBrcName_(b) : '', amount: dtNum_(x.amount), clearedOn: c ? dtYmd_(c) : '', days: days,
      status: x.status === 'bounced' ? 'bounced' : x.status === 'cancelled' ? 'cancelled' : c ? 'cleared' : days > stale ? 'stale' : 'not_cleared' };
  };
  var isC = function (x) { return x.company_id === user.companyId && x.mode === 'cheque'; }, newest = function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; };
  var canR = user.can('fin.receipt.view'), canP = user.can('fin.payment.view');
  var sum = function (list) { return list.filter(function (x) { return x.status === 'not_cleared' || x.status === 'stale'; }).reduce(function (s, x) { return Ledger.r2(s + x.amount); }, 0); };
  var issued = canP ? Store.find('fin.payment', isC).map(function (x) { return row(x, x.payment_no, x.payment_date, 'issued'); }).sort(newest).slice(0, 300) : [];
  var received = canR ? Store.find('fin.receipt', isC).map(function (x) { return row(x, x.receipt_no, x.receipt_date, 'received'); }).sort(newest).slice(0, 300) : [];
  var names = function (full) { return Store.find(full, function (c) { return c.company_id === user.companyId; }).map(function (c) { var pt = dtParty_(c.party_id); return { id: c.party_id, name: pt ? pt.name : '' }; }).filter(function (x) { return x.name; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); };
  var can = { add: user.can('fin.pdc.create'), use: user.can('fin.pdc.edit'), receipt: user.can('fin.receipt.create'), payment: user.can('fin.payment.create') };
  return { issued: issued, received: received, issuedOpen: sum(issued), receivedOpen: sum(received), show: { issued: canP, received: canR }, can: can, staleDays: stale, today: dtYmd_(today),
    pdc: user.can('fin.pdc.view') ? Store.find('fin.pdc', function (x) { return x.company_id === user.companyId && (x.direction === 'issued' ? canP : canR); }).sort(function (a, b) { return (a.status === 'held' ? 0 : 1) - (b.status === 'held' ? 0 : 1) || dtDay_(a.cheque_date) - dtDay_(b.cheque_date); }).slice(0, 200)
      .map(function (x) { return { id: x.id, version: x.version, no: x.pdc_no, direction: x.direction, party: dtParty_(x.party_id).name, chequeNo: x.cheque_no, date: dtYmd_(x.cheque_date), drawnOn: x.drawn_on || '', bank: banks[x.bank_account_id] ? dtBrcName_(banks[x.bank_account_id]) : '', amount: dtNum_(x.amount), note: x.note || '', status: x.status,
        due: x.status === 'held' && dtDay_(x.cheque_date) <= today, why: x.close_reason || '' }; }) : [],
    banks: Object.keys(banks).map(function (k) { return banks[k]; }).filter(function (b) { return b.account_kind !== 'cash'; }).map(function (b) { return { id: b.id, name: dtBrcName_(b) }; }),
    customers: can.add && canR ? names('mdm.customer') : [], vendors: can.add && canP ? names('mdm.vendor') : [] };
}
/** chq.save {direction, partyId, cheque_no, cheque_date, drawn_on, bankId, amount, note}: kept without any posting. */
function apiChqSave_(p, user) {
  var errs = [], amt = Ledger.r2(dtNum_(p.amount)), date = dtDateIn_(p.cheque_date), no = String(p.cheque_no || '').trim(), dir = p.direction === 'issued' ? 'issued' : 'received', bank = p.bankId ? Store.get('mdm.bank_account', p.bankId) : null;
  if (!p.partyId || !(dir === 'issued' ? dtVendorByParty_(p.partyId) : dtCustomerByParty_(p.partyId))) errs.push({ field: 'partyId', message: dir === 'issued' ? 'Pick a vendor' : 'Pick a customer' });
  if (!user.can(dir === 'issued' ? 'fin.payment.view' : 'fin.receipt.view')) throw new DtError('no_access', 'msg.no_access');
  if (!no) errs.push({ field: 'cheque_no', message: 'msg.required' });
  if (!date || date === 'bad') errs.push({ field: 'cheque_date', message: 'Pick the date on the cheque' });
  else if (date <= dtDay_()) errs.push({ field: 'cheque_date', message: 'A cheque dated today or earlier is recorded as a ' + (dir === 'issued' ? 'payment' : 'receipt') });
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
  if (!bank || bank.company_id !== user.companyId || bank.account_kind === 'cash') errs.push({ field: 'bankId', message: 'Pick the bank account' });
  if (no && Store.find('fin.pdc', function (x) { return x.direction === dir && x.status === 'held' && x.party_id === p.partyId && dtBrcNorm_(x.cheque_no) === dtBrcNorm_(no); }).length) errs.push({ field: 'cheque_no', message: 'Cheque ' + no + ' is already here' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('pdc_save', user, function (tx) {
    tx.insert('fin.pdc', { pdc_no: Numbers.next(tx, user, 'post_dated_cheque', dtDay_()), direction: dir, party_id: p.partyId, cheque_no: no, cheque_date: date, drawn_on: String(p.drawn_on || '').trim(), bank_account_id: bank.id, amount: amt, note: String(p.note || '').trim(),
      reminded_on: '', receipt_id: '', payment_id: '', close_reason: '', status: 'held' });
  });
  return apiChqList_({}, user);
}
/** chq.use {id, version, date}: deposited (a receipt is recorded) or its date came (the payment is recorded). */
function apiChqUse_(p, user) {
  var x = Store.get('fin.pdc', p.id); if (!x || x.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (x.status !== 'held') throw new DtError('invalid', 'This cheque is ' + dtOptLabel_(x.status).toLowerCase());
  var issued = x.direction === 'issued', date = p.date ? dtDateIn_(p.date) : dtDay_(), stale = dtNum_(dtSetting_(user, 'cheque.stale_days', '90'));
  if (!user.can(issued ? 'fin.payment.create' : 'fin.receipt.create')) throw new DtError('no_access', 'msg.no_access');
  if (!date || date === 'bad' || date > dtDay_()) throw new DtError('invalid', 'invalid', [{ field: 'date', message: 'Pick the date' }]);
  if (date < dtDay_(x.cheque_date)) throw new DtError('invalid', 'invalid', [{ field: 'date', message: 'The cheque is dated ' + dtYmd_(x.cheque_date) }]);
  if (!issued && (date - dtDay_(x.cheque_date)) / 864e5 > stale) throw new DtError('invalid', 'invalid', [{ field: 'date', message: 'The cheque is out of date: ask for another' }]);
  DT_PDC_ = { id: x.id, version: p.version, issued: issued };
  var made;
  try {
    made = issued ? apiPaymentCreate_({ partyId: x.party_id, amount: dtNum_(x.amount), mode: 'cheque', instrument_no: x.cheque_no, payment_date: dtYmd_(date), bank_account_id: x.bank_account_id }, user)
      : apiReceiptCreate_({ partyId: x.party_id, amount: dtNum_(x.amount), mode: 'cheque', instrument_no: x.cheque_no, instrument_date: dtDay_(x.cheque_date), receipt_date: dtYmd_(date), bank_account_id: x.bank_account_id }, user);
  } finally { DT_PDC_ = null; }
  var out = apiChqList_({}, user); out.made = { no: made.no, id: made.id };
  return out;
}
/** The receipt or payment made from a post-dated cheque closes it in the same save. */
function dtPdcTaken_(tx, kind, id) {
  if (!DT_PDC_ || DT_PDC_.issued !== (kind === 'payment')) return;
  var x = Store.get('fin.pdc', DT_PDC_.id); if (x.status !== 'held') throw new DtError('changed', 'msg.record_changed');
  tx.update('fin.pdc', x.id, kind === 'payment' ? { status: 'paid', payment_id: id } : { status: 'deposited', receipt_id: id }, DT_PDC_.version);
}
/** chq.close {id, version, how: returned | cancelled, reason}. */
function apiChqClose_(p, user) {
  var x = Store.get('fin.pdc', p.id), why = String(p.reason || '').trim(); if (!x || x.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (!user.can(x.direction === 'issued' ? 'fin.payment.view' : 'fin.receipt.view')) throw new DtError('no_access', 'msg.no_access');
  if (x.status !== 'held') throw new DtError('invalid', 'This cheque is ' + dtOptLabel_(x.status).toLowerCase());
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('pdc_close', user, function (tx) { var st = p.how === 'returned' ? 'returned' : 'cancelled'; tx.update('fin.pdc', x.id, { status: st, close_reason: why }, p.version); tx.log('fin.pdc', x.id, 'cancel', why); });
  return apiChqList_({}, user);
}
/** Nightly: a received cheque can be deposited from its date; a cheque we gave needs money in the bank from the day before. Told once. */
function dtChequesNightly_(user) {
  var today = dtDay_(), n = 0, due = Store.find('fin.pdc', function (x) { return x.status === 'held' && !x.reminded_on && dtDay_(x.cheque_date) <= (x.direction === 'issued' ? dtAddDays_(today, 1) : today); });
  if (!due.length) return 0;
  var recv = dtUsersWith_(user, 'fin.receipt.create'), pay = dtUsersWith_(user, 'fin.payment.create');
  Tx.run('pdc_reminders', user, function (tx) {
    due.forEach(function (x) {
      var pt = dtParty_(x.party_id).name, issued = x.direction === 'issued';
      (issued ? pay : recv).forEach(function (u) { dtNotify_(tx, u.id, issued ? 'Cheque ' + x.cheque_no + ' of ₹' + dtNum_(x.amount) + ' to ' + pt + ' is dated ' + dtYmd_(x.cheque_date) + ': keep the money in the bank and enter the payment.' : 'Cheque ' + x.cheque_no + ' of ₹' + dtNum_(x.amount) + ' from ' + pt + ' can be deposited (dated ' + dtYmd_(x.cheque_date) + ').', 'cheques'); });
      tx.update('fin.pdc', x.id, { reminded_on: today }); n++;
    });
  });
  return n;
}
