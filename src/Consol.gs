/**
 * Drop 11.5 (design work/drop10/accounts-design.md): consolidated accounts of the group companies kept in one DigiTrans (AS 21, 23, 27).
 * Seen from the company one works in (the reporting company). Nothing is posted: the statements are worked out each time from each
 * company's own final statements (fs.get) and the adjustments here.
 * - fin.consol_entity: each group company taken in: full (subsidiary), proportionate (joint venture) or equity_method (associate), our
 *   share, from when, what the shares cost and its capital and reserves on that day. Entered by the Accounts Manager, approved by the
 *   owner or the GM; only approved ones count.
 * - Figures are kept debit plus, credit minus, by Schedule III line. Balance sheet and profit and loss adjustments balance separately.
 * - Shares against equity: goodwill = cost − our share of the equity on the day (a minus goes to other equity as capital reserve); what
 *   the company earned since is ours by our share, the rest is minority interest. Shares held by a subsidiary count by its own share.
 * - Within the group: sales out of income and cost; balances of the linked parties and the staff-transfer ledgers; loans taken and given
 *   with their interest; the profit in stock bought from a group company (estimated from the bills and what is held, dtConsStock_). What
 *   the two sides do not agree on stays in other current assets or liabilities as a difference, and is shown.
 * - fin.consol_adjustment: entries by Schedule III line (dividends within the group, impairment of goodwill, other policies), approved by
 *   someone else; kept in later years' balance sheets when asked.
 */
var CONSOL_ACTIONS = {
  'cons.get': { p: 'fin.consol_entity.view', fn: function (p, u) { return apiConsGet_(p, u); } },
  'cons.setup': { p: 'fin.consol_entity.view', fn: function (p, u) { return apiConsSetup_(p, u); } },
  'cons.entitySave': { any: ['fin.consol_entity.create', 'fin.consol_entity.edit'], fn: function (p, u) { return apiConsEntitySave_(p, u); } },
  'cons.adjSave': { any: ['fin.consol_adjustment.create', 'fin.consol_adjustment.edit'], fn: function (p, u) { return apiConsAdjSave_(p, u); } },
  'cons.approve': { p: 'fin.consol_entity.approve', fn: function (p, u) { return apiConsApprove_(p, u); } },
  'cons.stop': { any: ['fin.consol_entity.edit', 'fin.consol_entity.approve'], fn: function (p, u) { return apiConsStop_(p, u); } }
};
var CONS_EQ_ = ['share_capital', 'other_equity'];
function dtConsPlLines_() { return FS_PL_INCOME_.concat(FS_PL_EXPENSE_, ['tax_expense']); }
function dtConsBsLines_() { var o = []; FS_BS_.forEach(function (s) { s.parts.forEach(function (p) { o = o.concat(p.lines); }); }); return o; }
function dtConsAdd_(v, k, n) { v[k] = Ledger.r2((v[k] || 0) + n); }

/* ---------------------------------------------------------------- one company's statements */
/** Run in another group company's books, as its system user. */
function dtConsIn_(coId, fn) { var was = Store._co; Store.scope(coId); try { return fn(Jobs.sysUser(coId)); } finally { Store.scope(was); } }
/** {bs: {line: debit plus}, pl: {line: debit plus}, equity, profit, cf}. */
function dtConsOf_(coId, from, to) {
  return dtConsIn_(coId, function (u) {
    var f = apiFsGet_({ from: dtYmd_(from), to: dtYmd_(to) }, u), bs = {}, pl = {}, eq = 0;
    f.bs.sides.forEach(function (s) { s.parts.forEach(function (p) { p.lines.forEach(function (l) { dtConsAdd_(bs, l.line, s.side === 'assets' ? l.cur : -l.cur); if (CONS_EQ_.indexOf(l.line) >= 0) eq += l.cur; }); }); });
    f.pl.income.forEach(function (l) { dtConsAdd_(pl, l.line, -l.cur); }); f.pl.expenses.concat(f.pl.tax).forEach(function (l) { dtConsAdd_(pl, l.line, l.cur); });
    return { bs: bs, pl: pl, equity: Ledger.r2(eq), profit: f.pl.cur.profit, cf: f.cf };
  });
}
/** The balances of a party in a company up to a day, by Schedule III line (debit plus). */
function dtConsParty_(coId, partyId, to) {
  return dtConsIn_(coId, function (u) {
    var L = dtFsLedgers_(u).led, end = dtAddDays_(to, 1), ok = {}, out = {};
    Store.find('fin.journal_entry', function (e) { return dtDay_(e.posting_date) < end; }).forEach(function (e) { ok[e.id] = true; });
    Store.find('fin.journal_line', function (l) { return l.party_id === partyId && ok[l.journal_entry_id] && L[l.ledger_id] && /receivable_control|payable_control|customer_advance|vendor_advance/.test((Store.get('mdm.ledger', l.ledger_id) || {}).ledger_type); }).forEach(function (l) { dtConsAdd_(out, L[l.ledger_id].line, dtNum_(l.debit) - dtNum_(l.credit)); });
    return out;
  });
}
function dtConsLedger_(coId, key, to) {
  return dtConsIn_(coId, function (u) {
    var id = Config.setting(coId, key, ''); if (!id) return { line: '', amount: 0 }; var L = dtFsLedgers_(u).led, end = dtAddDays_(to, 1), ok = {}, n = 0;
    Store.find('fin.journal_entry', function (e) { return dtDay_(e.posting_date) < end; }).forEach(function (e) { ok[e.id] = true; });
    Store.find('fin.journal_line', function (l) { return l.ledger_id === id && ok[l.journal_entry_id]; }).forEach(function (l) { n += dtNum_(l.debit) - dtNum_(l.credit); });
    return { line: (L[id] || {}).line || 'other_current_assets', amount: Ledger.r2(n) };
  });
}
/** Sales of a company to a linked party in a period: {goods, services} before tax, less credit notes. */
function dtConsSales_(coId, partyId, from, to) {
  return dtConsIn_(coId, function () {
    var o = { goods: 0, services: 0 }, inP = function (d) { d = dtDay_(d); return d >= from && d <= to; }, svc = {}; Store.find('mdm.item', function (i) { return i.kind === 'service'; }).forEach(function (i) { svc[i.id] = true; });
    Store.find('sales.invoice', function (x) { return x.customer_party_id === partyId && x.status === 'issued' && inP(x.invoice_date); }).forEach(function (x) { Store.find('sales.invoice_line', function (l) { return l.invoice_id === x.id; }).forEach(function (l) { o[svc[l.item_id] ? 'services' : 'goods'] += dtNum_(l.taxable_value); }); });
    Store.find('sales.credit_note', function (x) { return x.customer_party_id === partyId && x.status === 'posted' && inP(x.credit_date); }).forEach(function (x) { o.goods -= dtNum_(x.taxable_value); });
    return { goods: Ledger.r2(o.goods), services: Ledger.r2(o.services) };
  });
}
/**
 * The profit the seller made that is still in the buyer's stock on a day: per item, what is held (no more than was bought from the seller)
 * × the average profit a unit on the group bills. The seller's cost is what the goods left its stock at.
 */
function dtConsStock_(sellerId, buyerId, day) {
  var by = {}, end = dtAddDays_(day, 1);
  Store.acrossCompanies(function () { return Store.find('purchase.ic_bill', function (x) { return x.company_id === buyerId && x.from_company_id === sellerId && x.status === 'posted' && dtDay_(x.invoice_date) < end; }); }).forEach(function (x) {
    var cost = dtConsIn_(sellerId, function () {
      var inv = Store.get('sales.invoice', x.invoice_id) || {}, dl = {}, c = {}; Store.find('sales.delivery', function (d) { return d.sales_order_id === inv.sales_order_id; }).forEach(function (d) { dl[d.id] = true; });
      Store.find('purchase.stock_ledger', function (m) { return dl[m.source_id] && dtNum_(m.qty_out) > 0; }).forEach(function (m) { var k = c[m.item_id] = c[m.item_id] || { q: 0, v: 0 }; k.q += dtNum_(m.qty_out); k.v -= dtNum_(m.value); });
      var lines = Store.find('sales.invoice_line', function (l) { return l.invoice_id === inv.id; }).sort(function (a, b) { return a.line_no - b.line_no; });
      return lines.map(function (l) { var k = c[l.item_id]; return k && k.q > 0 ? k.v / k.q : null; });
    });
    dtPayJson_(x.lines, []).forEach(function (l, i) { if (!l.item_id || cost[i] === null || cost[i] === undefined) return; var b = by[l.item_id] = by[l.item_id] || { q: 0, p: 0 }; b.q += dtNum_(l.qty); b.p += dtNum_(l.taxable) - cost[i] * dtNum_(l.qty); });
  });
  if (!Object.keys(by).length) return 0;
  return dtConsIn_(buyerId, function () {
    var held = {}; Store.find('purchase.stock_ledger', function (m) { return by[m.item_id] && dtDay_(m.movement_date || m.date || m.created_at) < end; }).forEach(function (m) { held[m.item_id] = (held[m.item_id] || 0) + dtNum_(m.qty_in) - dtNum_(m.qty_out); });
    return Ledger.r2(Object.keys(by).reduce(function (s, k) { var b = by[k]; return s + (b.q > 0 && b.p > 0 ? Math.min(Math.max(0, held[k] || 0), b.q) * b.p / b.q : 0); }, 0));
  });
}
/** Loans between two companies of the group: what the lender is owed and the borrower owes on a day, and interest booked in a period. */
function dtConsLoans_(coId, partyId, given, from, to) {
  return dtConsIn_(coId, function (u) {
    var o = { bs: {}, interest: 0, moved: 0 }; if (!Config.table('fin.borrowing')) return o;
    Store.find('fin.borrowing', function (b) { return b.party_id === partyId && dtBorGiven_(b) === given && (b.status === 'active' || b.status === 'closed'); }).forEach(function (b) {
      var tx = dtBorTxns_(b.id, true), owed = dtBorOwed_(b, to, tx), cur = Math.min(owed, dtBorCurrentOf_(b, to)), s = given ? 1 : -1, acc = dtBorBooked_(b, to, tx).accrued, L = dtFsLedgers_(u).led, al = L[Ledger.setting(u, given ? 'ledger.interest_receivable' : 'ledger.loan_accrued')] || {};
      dtConsAdd_(o.bs, given ? 'lt_loans_advances' : 'lt_borrowings', s * (owed - cur)); dtConsAdd_(o.bs, given ? 'st_loans_advances' : 'st_borrowings', s * cur); if (acc && al.line) dtConsAdd_(o.bs, al.line, s * acc);
      tx.forEach(function (t) { var d = dtDay_(t.txn_date); if (d < from || d > to) return; o.interest += dtNum_(t.tds_gross); if (t.kind === 'drawdown') o.moved += dtNum_(t.principal); if (t.kind === 'repayment' || t.kind === 'prepayment') o.moved -= dtNum_(t.principal); });
    });
    o.interest = Ledger.r2(o.interest); o.moved = Ledger.r2(o.moved); return o;
  });
}

/* ---------------------------------------------------------------- putting it together */
/** Everything for a period: {companies, lines, bs, pl, adjustments, …}. */
function dtConsWork_(user, from, to) {
  var P = user.companyId, names = {}; Store.acrossCompanies(function () { return Store.all('mdm.company'); }).forEach(function (c) { names[c.id] = dtCoName_(c); });
  var ents = Store.find('fin.consol_entity', function (e) { return e.company_id === P && e.status === 'approved' && dtDay_(e.acquired_on) <= to; });
  var cos = [{ id: P, name: names[P], method: 'parent', pct: 1, w: 1, from: from, e: null }].concat(ents.map(function (e) { var a = dtDay_(e.acquired_on), pct = dtNum_(e.pct) / 100; return { id: e.group_company_id, name: names[e.group_company_id], method: e.method, pct: pct, w: e.method === 'full' ? 1 : e.method === 'proportionate' ? pct : 0, from: a > from ? a : from, e: e }; }));
  var by = {}; cos.forEach(function (c) { c.f = dtConsOf_(c.id, c.from, to); by[c.id] = c; });
  var bs = {}, pl = {}, adj = [], nci = 0, nciProfit = 0, assocProfit = 0, notes = [];
  var put = function (kind, what, bsE, plE) {   // an adjustment: entries debit plus; each part must balance (pl through other equity)
    var b = {}, l = {}; (bsE || []).forEach(function (x) { if (Math.abs(x[1]) > 0.004) dtConsAdd_(b, x[0], x[1]); }); (plE || []).forEach(function (x) { if (Math.abs(x[1]) > 0.004) dtConsAdd_(l, x[0], x[1]); });
    if (!Object.keys(b).length && !Object.keys(l).length) return;
    Object.keys(b).forEach(function (k) { dtConsAdd_(bs, k, b[k]); }); Object.keys(l).forEach(function (k) { dtConsAdd_(pl, k, l[k]); }); adj.push({ kind: kind, what: what, bs: b, pl: l });
  };
  cos.forEach(function (c) { if (!c.w) return; c.bsW = {}; c.plW = {}; Object.keys(c.f.bs).forEach(function (k) { c.bsW[k] = Ledger.r2(c.f.bs[k] * c.w); dtConsAdd_(bs, k, c.bsW[k]); }); Object.keys(c.f.pl).forEach(function (k) { c.plW[k] = Ledger.r2(c.f.pl[k] * c.w); dtConsAdd_(pl, k, c.plW[k]); }); });
  // shares against equity
  cos.forEach(function (c) {
    if (!c.e) return; var cost = dtNum_(c.e.cost), eq0 = dtNum_(c.e.net_assets), hold = c.e.held_by_company_id && by[c.e.held_by_company_id] ? by[c.e.held_by_company_id] : by[P], hp = hold.pct;
    var invLine = function () { var h = hold.bsW || {}; return (h.nc_investments || 0) >= cost - 1 ? 'nc_investments' : (h.current_investments || 0) >= cost - 1 ? 'current_investments' : 'nc_investments'; };
    if (c.method === 'equity_method') {
      var up = Ledger.r2(c.pct * (c.f.equity - eq0)); assocProfit = Ledger.r2(assocProfit + c.pct * c.f.profit);
      put('equity', c.name, [[invLine(), up], ['other_equity', -up]], [['share_associates', -Ledger.r2(c.pct * c.f.profit)]]); return;
    }
    var sc = c.bsW.share_capital || 0, oe = c.bsW.other_equity || 0, eq = Ledger.r2(-(sc + oe)), full = c.method === 'full', mi = full ? Ledger.r2((1 - c.pct) * c.f.equity) : 0, e0 = Ledger.r2(c.pct * eq0), costN = Ledger.r2(cost * hold.w), miCost = Ledger.r2((1 - hp) * cost * (hold.w ? 1 : 0)), gw = Ledger.r2(costN - miCost - e0), post = Ledger.r2(eq - mi - e0);
    nci = Ledger.r2(nci + mi - miCost); if (full) nciProfit = Ledger.r2(nciProfit + (1 - c.pct) * c.f.profit);
    if ((hold.bsW[invLine()] || 0) < costN - 1) notes.push(c.name + ': the books of ' + hold.name + ' show less under investments than the cost entered');
    put('investment', c.name, [['share_capital', -sc], ['other_equity', -oe], ['minority_interest', -(mi - miCost)], ['other_equity', -post], [invLine(), -costN], gw > 0 ? ['goodwill', gw] : ['other_equity', gw]]);
  });
  // within the group
  var links = {}; cos.forEach(function (c) { links[c.id] = dtIcLinks_(c.id); });
  cos.forEach(function (a) {
    cos.forEach(function (b) {
      if (a.id === b.id || !a.w || !b.w) return; var f = Math.min(a.w, b.w), pt = (links[a.id][b.id] || {}).partyId, st = a.from > b.from ? a.from : b.from, label = a.name + ' → ' + b.name;
      if (!pt) { if (String(a.id) < String(b.id)) notes.push(a.name + ' and ' + b.name + ' are not linked on Group companies'); return; }
      var s = dtConsSales_(a.id, pt, st, to), g = Ledger.r2(s.goods * f), v = Ledger.r2(s.services * f); put('sales', label, [], [['revenue_operations', g + v], ['materials_consumed', -g], ['other_expenses', -v]]);
      var uc = Ledger.r2(dtConsStock_(a.id, b.id, to) * f), uo = Ledger.r2(dtConsStock_(a.id, b.id, dtAddDays_(st, -1)) * f);
      if (uc || uo) {
        var mu = a.method === 'full' ? Ledger.r2((1 - a.pct) * uc) : 0, mp = a.method === 'full' ? Ledger.r2((1 - a.pct) * (uc - uo)) : 0;   // the minority bears its share of what its own company sold
        nci = Ledger.r2(nci - mu); nciProfit = Ledger.r2(nciProfit - mp);
        put('stock', label, [['inventories', -uc], ['other_equity', uc - mu], ['minority_interest', mu]], [['materials_consumed', uc - uo]]);
      }
    });
  });
  var bal = [], done = {};
  cos.forEach(function (a) {
    if (!a.w) return;
    cos.forEach(function (b) {
      if (a.id === b.id || !b.w) return; var k = [a.id, b.id].sort().join('|'); if (done[k]) return; done[k] = true;
      var f = Math.min(a.w, b.w), e = [], net = 0, p1 = (links[a.id][b.id] || {}).partyId, p2 = (links[b.id][a.id] || {}).partyId, take = function (o) { Object.keys(o).forEach(function (l) { var n = Ledger.r2(o[l] * f); if (n) { e.push([l, -n]); net = Ledger.r2(net + n); } }); };
      if (p1) take(dtConsParty_(a.id, p1, to)); if (p2) take(dtConsParty_(b.id, p2, to));
      if (net) e.push([net > 0 ? 'other_current_assets' : 'other_current_liabilities', net]);
      put('balances', a.name + ' · ' + b.name, e); if (Math.abs(net) > 0.5) bal.push({ between: a.name + ' · ' + b.name, amount: net });
      var le = [], ln = 0, inc = 0, exp = 0, takeL = function (o) { Object.keys(o.bs).forEach(function (l) { var n = Ledger.r2(o.bs[l] * f); if (n) { le.push([l, -n]); ln = Ledger.r2(ln + n); } }); };
      [[a, p1], [b, p2]].forEach(function (x) { if (!x[1]) return; var gv = dtConsLoans_(x[0].id, x[1], true, from, to), tk = dtConsLoans_(x[0].id, x[1], false, from, to); takeL(gv); takeL(tk); inc += gv.interest; exp += tk.interest; x[0].loanMoved = Ledger.r2((x[0].loanMoved || 0) + tk.moved * f); });
      if (ln) le.push([ln > 0 ? 'other_current_assets' : 'other_current_liabilities', ln]);
      put('loans', a.name + ' · ' + b.name, le); if (Math.abs(ln) > 0.5) bal.push({ between: a.name + ' · ' + b.name, amount: ln });
      var m = Ledger.r2(Math.min(inc, exp) * f); if (m > 0) put('interest', a.name + ' · ' + b.name, [], [['other_income', m], ['finance_costs', -m]]);
    });
  });
  var gl = [], gn = 0; cos.forEach(function (c) { if (!c.w) return; ['ledger.group_receivable', 'ledger.group_payable'].forEach(function (k) { var x = dtConsLedger_(c.id, k, to), n = Ledger.r2(x.amount * c.w); if (n) { gl.push([x.line, -n]); gn = Ledger.r2(gn + n); } }); });
  if (gn) gl.push([gn > 0 ? 'other_current_assets' : 'other_current_liabilities', gn]); put('balances', 'staff', gl); if (Math.abs(gn) > 0.5) bal.push({ between: 'staff', amount: gn });
  // entered by hand
  var fy = Ledger.year(user, to), PL = dtConsPlLines_();
  Store.find('fin.consol_adjustment', function (x) { return x.company_id === P && x.status === 'approved' && (String(x.fiscal_year) === String(fy.name) || (dtBool_(x.carry_forward) && String(x.fiscal_year) < String(fy.name))); }).forEach(function (x) {
    var now = String(x.fiscal_year) === String(fy.name), b = [], l = [], eff = 0;
    dtPayJson_(x.lines, []).forEach(function (z) { var n = Ledger.r2(dtNum_(z.debit) - dtNum_(z.credit)); if (PL.indexOf(z.line) >= 0) { eff += n; if (now) l.push([z.line, n]); } else b.push([z.line, n]); });
    if (eff) b.push(['other_equity', Ledger.r2(eff)]); put('manual', x.title, b, l);
  });
  return { cos: cos, bs: bs, pl: pl, adj: adj, nci: nci, nciProfit: nciProfit, assocProfit: assocProfit, notes: notes, differences: bal, names: names };
}
/** cons.get {from, to}. */
function apiConsGet_(p, user) {
  var fy = dtFyNow_(user), to = p.to ? dtDateIn_(p.to) : dtDay_(); if (to === 'bad' || !to) throw new DtError('invalid', 'invalid', [{ field: 'to', message: 'Enter the date' }]);
  try { fy = Ledger.year(user, to); } catch (e) { /* keep the current year */ }
  var from = p.from ? dtDateIn_(p.from) : dtDay_(fy.start_date); if (from === 'bad' || from > to) throw new DtError('invalid', 'invalid', [{ field: 'from', message: 'The start is after the end' }]);
  if (from < dtDay_(fy.start_date)) throw new DtError('invalid', 'invalid', [{ field: 'from', message: 'Pick dates within one financial year (from ' + dtYmd_(dtDay_(fy.start_date)) + ')' }]);
  var set = Store.find('fin.consol_entity', function (e) { return e.company_id === user.companyId && e.status !== 'stopped'; }), base = { from: dtYmd_(from), to: dtYmd_(to), fyName: fy.name, can: dtConsCan_(user), ready: set.some(function (e) { return e.status === 'approved'; }), waiting: set.filter(function (e) { return e.status === 'draft'; }).length };
  if (!base.ready) return base;
  var w = dtConsWork_(user, from, to), prev = null, pf = new Date(from.getFullYear() - 1, from.getMonth(), from.getDate()), pt = dtAddDays_(dtDay_(fy.start_date), -1);
  try { if (Store.find('mdm.fiscal_year', function (y) { return dtDay_(y.start_date) <= pt && dtDay_(y.end_date) >= pt; }).length) prev = dtConsWork_(user, pf < dtAddDays_(pt, -364) ? new Date(pt.getFullYear() - 1, pt.getMonth() + 1, 1) : pf, pt); } catch (e) { prev = null; }
  var bsOf = function (x, l, side) { return Ledger.r2((x.bs[l] || 0) * (side === 'assets' ? 1 : -1)); }, r2 = Ledger.r2;
  var sides = FS_BS_.map(function (s) {
    var parts = s.parts.map(function (q) {
      var ls = q.lines.slice(); if (q.h === 'nca') ls.splice(1, 0, 'goodwill');
      return { h: q.h, lines: ls };
    });
    if (s.side === 'eq_liab') parts.splice(1, 0, { h: 'minority_interest', lines: ['minority_interest'] });
    var tc = 0, tp = 0;
    parts = parts.map(function (q) { return { h: q.h, lines: q.lines.map(function (l) { var c = bsOf(w, l, s.side), v = prev ? bsOf(prev, l, s.side) : 0; tc = r2(tc + c); tp = r2(tp + v); return { line: l, cur: c, prev: v }; }).filter(function (l) { return Math.abs(l.cur) > 0.004 || Math.abs(l.prev) > 0.004; }) }; }).filter(function (q) { return q.lines.length; });
    return { side: s.side, parts: parts, cur: tc, prev: tp };
  });
  var plOf = function (x) { var inc = 0, exp = 0, tax = x.pl.tax_expense || 0, as = -(x.pl.share_associates || 0); FS_PL_INCOME_.forEach(function (l) { inc -= x.pl[l] || 0; }); FS_PL_EXPENSE_.forEach(function (l) { exp += x.pl[l] || 0; }); var pr = r2(inc - exp - tax + as); return { income: r2(inc), expenses: r2(exp), pbt: r2(inc - exp), tax: r2(tax), associates: r2(as), profit: pr, nci: x.nciProfit, owners: r2(pr - x.nciProfit) }; };
  var plList = function (ls, sign) { return ls.map(function (l) { return { line: l, cur: r2(sign * (w.pl[l] || 0)), prev: prev ? r2(sign * (prev.pl[l] || 0)) : 0 }; }).filter(function (l) { return Math.abs(l.cur) > 0.004 || Math.abs(l.prev) > 0.004; }); };
  var cf = { operating: 0, investing: 0, financing: 0, open: 0, close: 0, cos: [] };
  w.cos.forEach(function (c) { if (!c.w) return; var mv = c.loanMoved || 0, o = { name: c.name, operating: r2(c.f.cf.operating * c.w), investing: r2(c.f.cf.investingTotal * c.w), financing: r2(c.f.cf.financingTotal * c.w) }; cf.operating = r2(cf.operating + o.operating + mv); cf.financing = r2(cf.financing + o.financing - mv); cf.investing = r2(cf.investing + o.investing); cf.open = r2(cf.open + c.f.cf.open * c.w); cf.close = r2(cf.close + c.f.cf.close * c.w); cf.cos.push(o); });
  cf.net = r2(cf.operating + cf.investing + cf.financing);
  var all = {}; w.cos.forEach(function (c) { if (c.w) Object.keys(c.bsW).concat(Object.keys(c.plW)).forEach(function (k) { all[k] = true; }); }); Object.keys(w.bs).concat(Object.keys(w.pl)).forEach(function (k) { all[k] = true; });
  var order = dtConsBsLines_().concat(['goodwill', 'minority_interest'], dtConsPlLines_(), ['share_associates']);
  var work = order.filter(function (l) { return all[l]; }).map(function (l) { var pls = dtConsPlLines_().concat(['share_associates']).indexOf(l) >= 0, k = pls ? 'plW' : 'bsW', t = pls ? 'pl' : 'bs'; return { line: l, pl: pls, cos: w.cos.filter(function (c) { return c.w; }).map(function (c) { return c[k][l] || 0; }), adj: r2(w.adj.reduce(function (s, a) { return s + (a[t][l] || 0); }, 0)), total: w[t][l] || 0 }; });
  return Object.assign(base, { sides: sides, diff: r2(sides[1].cur - sides[0].cur), pl: { income: plList(FS_PL_INCOME_, -1), expenses: plList(FS_PL_EXPENSE_, 1), tax: plList(['tax_expense'], 1), cur: plOf(w), prev: prev ? plOf(prev) : null }, cf: cf, hasPrev: !!prev, companies: w.cos.filter(function (c) { return c.w; }).map(function (c) { return c.name; }), associates: w.cos.filter(function (c) { return !c.w; }).map(function (c) { return c.name; }), work: work,
    adj: w.adj.map(function (a) { var f = function (o) { return Object.keys(o).map(function (k) { return { line: k, amount: o[k] }; }); }; return { kind: a.kind, what: a.what, bs: f(a.bs), pl: f(a.pl) }; }), notes: w.notes, differences: w.differences,
    outside: Store.find('mdm.group_entity', function (g) { return g.company_id === user.companyId && g.status === 'active' && !g.company_ref_id && ['subsidiary', 'step_down_subsidiary', 'associate', 'joint_venture'].indexOf(g.relation) >= 0; }).map(function (g) { return g.name; }), name: w.names[user.companyId] });
}

/* ---------------------------------------------------------------- set-up */
function dtConsCan_(user) { return { edit: user.can('fin.consol_entity.create'), adj: user.can('fin.consol_adjustment.create'), approve: user.can('fin.consol_entity.approve') }; }
function apiConsSetup_(p, user) {
  var names = dtNames_(), cn = {}, all = Store.acrossCompanies(function () { return Store.all('mdm.company'); }).filter(function (c) { return !c.deleted_at; }); all.forEach(function (c) { cn[c.id] = dtCoName_(c); });
  var links = dtIcLinks_(user.companyId), fy = dtFyNow_(user), hold = {}; Store.find('mdm.group_entity', function (g) { return g.company_id === user.companyId && g.company_ref_id; }).forEach(function (g) { hold[g.company_ref_id] = { relation: g.relation, pct: dtNum_(g.holding_pct) }; });
  return { can: dtConsCan_(user), fy: fy ? String(fy.name) : '', companies: all.filter(function (c) { return c.id !== user.companyId; }).map(function (c) { return { id: c.id, name: cn[c.id], linked: !!(links[c.id] && links[c.id].partyId), relation: (hold[c.id] || {}).relation || '', pct: (hold[c.id] || {}).pct || '' }; }), lines: dtConsBsLines_().concat(['goodwill', 'minority_interest'], dtConsPlLines_()),
    entities: Store.find('fin.consol_entity', function (e) { return e.company_id === user.companyId; }).map(function (e) { return { id: e.id, version: e.version, companyId: e.group_company_id, name: cn[e.group_company_id], method: e.method, pct: dtNum_(e.pct), acquired: dtYmd_(e.acquired_on), cost: dtNum_(e.cost), heldBy: e.held_by_company_id || '', heldByName: e.held_by_company_id ? cn[e.held_by_company_id] : '', netAssets: dtNum_(e.net_assets), note: e.note || '', status: e.status, by: names[e.prepared_by] || '', approvedBy: names[e.approved_by] || '', canApprove: e.status === 'draft' && e.prepared_by !== user.id && user.can('fin.consol_entity.approve') }; }),
    adjustments: Store.find('fin.consol_adjustment', function (x) { return x.company_id === user.companyId && x.status !== 'cancelled'; }).sort(function (a, b) { return String(b.fiscal_year).localeCompare(String(a.fiscal_year)) || String(a.title).localeCompare(String(b.title)); }).map(function (x) { return { id: x.id, version: x.version, year: String(x.fiscal_year), title: x.title, lines: dtPayJson_(x.lines, []), carry: dtBool_(x.carry_forward), status: x.status, by: names[x.prepared_by] || '', approvedBy: names[x.approved_by] || '', canApprove: x.status === 'draft' && x.prepared_by !== user.id && user.can('fin.consol_entity.approve') }; }) };
}
function apiConsEntitySave_(p, user) {
  var old = p.id ? Store.get('fin.consol_entity', p.id) : null, errs = [], P = user.companyId, day = p.acquired ? dtDateIn_(p.acquired) : ''; if (p.id && (!old || old.company_id !== P)) throw new DtError('not_found', 'Not found');
  var id = old ? old.group_company_id : p.companyId, co = id ? dtIcCo_(id) : {};
  if (!co.id || id === P) errs.push({ field: 'companyId', message: 'Pick the company' });
  if (!old && Store.find('fin.consol_entity', function (e) { return e.company_id === P && e.group_company_id === id; }).length) errs.push({ field: 'companyId', message: 'It is already there' });
  if (['full', 'proportionate', 'equity_method'].indexOf(p.method) < 0) errs.push({ field: 'method', message: 'msg.required' });
  var pct = dtNum_(p.pct); if (!(pct > 0 && pct <= 100)) errs.push({ field: 'pct', message: 'Enter our share, up to 100' });
  if (p.method === 'equity_method' && pct > 50) errs.push({ field: 'method', message: 'More than half is a subsidiary: take it in full' });
  if (!day || day === 'bad') errs.push({ field: 'acquired', message: 'Enter the date' });
  var cost = Ledger.r2(dtNum_(p.cost)); if (cost < 0 || p.cost === '' || p.cost == null) errs.push({ field: 'cost', message: 'Enter what the shares cost (0 when nothing)' });
  if (p.netAssets === '' || p.netAssets == null) errs.push({ field: 'netAssets', message: 'Enter its capital and reserves on that day (minus for a loss)' });
  var hb = p.heldBy && p.heldBy !== P ? p.heldBy : ''; if (hb && (hb === id || !Store.find('fin.consol_entity', function (e) { return e.company_id === P && e.group_company_id === hb && e.method === 'full'; }).length)) errs.push({ field: 'heldBy', message: 'The holder is this company or a subsidiary taken in full' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('consol_entity', user, function (tx) {
    var row = { group_company_id: id, method: p.method, pct: pct, acquired_on: day, cost: cost, held_by_company_id: hb, net_assets: Ledger.r2(dtNum_(p.netAssets)), note: String(p.note || '').trim(), prepared_by: user.id, approved_by: '', approved_at: '', status: 'draft' };
    if (old) tx.update('fin.consol_entity', old.id, row, p.version); else tx.insert('fin.consol_entity', row);
    dtUsersWith_(user, 'fin.consol_entity.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Consolidated accounts: ' + dtCoName_(co) + ' waits for your approval', 'consol'); });
  });
  return apiConsSetup_({}, user);
}
/** p: {id?, version, year, title, carry, lines: [{line, debit, credit}]}. */
function apiConsAdjSave_(p, user) {
  var old = p.id ? Store.get('fin.consol_adjustment', p.id) : null, errs = [], ok = dtConsBsLines_().concat(['goodwill', 'minority_interest'], dtConsPlLines_()), d = 0, c = 0, ls = [];
  if (old && (old.company_id !== user.companyId || old.status !== 'draft')) throw new DtError('invalid', 'It is approved: cancel it and make another');
  (p.lines || []).forEach(function (x) { var a = Ledger.r2(dtNum_(x.debit)), b = Ledger.r2(dtNum_(x.credit)); if (!x.line && !a && !b) return; if (ok.indexOf(x.line) < 0) { errs.push({ field: 'lines', message: 'Pick the line' }); return; } if (a < 0 || b < 0 || (a && b) || !(a || b)) { errs.push({ field: 'lines', message: 'A debit or a credit on each line' }); return; } d += a; c += b; ls.push({ line: x.line, debit: a, credit: b }); });
  if (ls.length < 2) errs.push({ field: 'lines', message: 'At least two lines' }); if (Math.abs(d - c) > 0.004) errs.push({ field: 'lines', message: 'Debits ₹' + d.toFixed(2) + ' and credits ₹' + c.toFixed(2) + ' do not agree' });
  var title = String(p.title || '').trim(); if (!title) errs.push({ field: 'title', message: 'msg.required' });
  if (!/^\d{4}-\d{2}$/.test(String(p.year || ''))) errs.push({ field: 'year', message: 'Pick the year' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('consol_adjustment', user, function (tx) {
    var row = { fiscal_year: String(p.year), title: title, lines: JSON.stringify(ls), carry_forward: !!p.carry, prepared_by: user.id, status: 'draft' };
    if (old) tx.update('fin.consol_adjustment', old.id, row, p.version); else tx.insert('fin.consol_adjustment', row);
  });
  return apiConsSetup_({}, user);
}
function dtConsRow_(p, user) { var t = p.kind === 'adjustment' ? 'fin.consol_adjustment' : 'fin.consol_entity', x = Store.get(t, p.id); if (!x || x.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return { t: t, x: x }; }
function apiConsApprove_(p, user) {
  var r = dtConsRow_(p, user); if (r.x.status !== 'draft') throw new DtError('changed', 'msg.record_changed'); if (r.x.prepared_by === user.id) throw new DtError('sod', 'You entered this, so someone else must approve it');
  Tx.run('consol_approve', user, function (tx) { tx.update(r.t, r.x.id, { status: 'approved', approved_by: user.id, approved_at: new Date() }, p.version); tx.log(r.t, r.x.id, 'approve', r.x.title || ''); dtNotify_(tx, r.x.prepared_by, 'Consolidated accounts: approved', 'consol'); });
  return apiConsSetup_({}, user);
}
/** Take a company out, or cancel an adjustment, with a reason. */
function apiConsStop_(p, user) {
  var r = dtConsRow_(p, user), why = String(p.reason || '').trim(); if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('consol_stop', user, function (tx) { tx.update(r.t, r.x.id, r.t === 'fin.consol_entity' ? { status: 'stopped', note: why } : { status: 'cancelled', cancel_reason: why }, p.version); tx.log(r.t, r.x.id, 'cancel', why); });
  return apiConsSetup_({}, user);
}
