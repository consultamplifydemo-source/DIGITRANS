/**
 * Drop 11.3 (design work/drop10/accounts-design.md): investments — fixed deposits, mutual funds, shares, bonds, others.
 * - fin.investment: entered by Accounts, approved by someone else (fin.investment.approve). Kept at cost in the ledger of its kind
 *   (dtInvLed_); no voucher posts there. Already had: nothing is posted, its cost is in Opening balances.
 * - fin.investment_txn, raised and posted by different people, in date order, one draft at a time; the last posted one can be undone:
 *   buy (cost = amount + charges; a deposit is bought once), bonus_units (no posting), interest (booked by days), income (interest
 *   received, with TDS kept back), dividend, price (market value), sell.
 * - Cost sold is the average; the gain is the money after charges less that cost. For income tax, dtInvGains_ lists first bought, first
 *   sold, with the days and the long-term line.
 * - Interest: at_maturity compounds every quarter; the others go by days from the day interest is received up to. What was received
 *   counts as settled; booking is cumulative (dtInvCharge_). When nothing is left, the rest of the receivable is cleared.
 * - Value: a price entry on a current investment books the fall below cost (or takes it back, never above cost); a long-term one only when
 *   the fall is not temporary. Balance sheet: what matures or will be sold within a year is current (dtInvCurrent_).
 */
var INVESTMENT_ACTIONS = {
  'inv.list': { p: 'fin.investment.view', fn: function (p, u) { return apiInvList_(p, u); } },
  'inv.get': { p: 'fin.investment.view', fn: function (p, u) { return apiInvGet_(p, u); } },
  'inv.save': { any: ['fin.investment.create', 'fin.investment.edit'], fn: function (p, u) { return apiInvSave_(p, u); } },
  'inv.approve': { p: 'fin.investment.approve', fn: function (p, u) { return apiInvApprove_(p, u); } },
  'inv.cancel': { any: ['fin.investment.edit', 'fin.investment.approve'], fn: function (p, u) { return apiInvCancel_(p, u); } },
  'inv.txnSave': { p: 'fin.investment_txn.create', fn: function (p, u) { return apiInvTxnSave_(p, u); } },
  'inv.txnPost': { p: 'fin.investment_txn.post', fn: function (p, u) { return apiInvTxnPost_(p, u); } },
  'inv.txnDrop': { any: ['fin.investment_txn.create', 'fin.investment_txn.post'], fn: function (p, u) { return apiInvTxnDrop_(p, u); } },
  'inv.undo': { p: 'fin.investment_txn.post', fn: function (p, u) { return apiInvUndo_(p, u); } },
  'inv.interest': { p: 'fin.investment.view', fn: function (p, u) { return apiInvInterest_(p, u); } },
  'inv.interestSave': { p: 'fin.investment_txn.create', fn: function (p, u) { return apiInvInterestSave_(p, u); } },
  'inv.postAll': { p: 'fin.investment_txn.post', fn: function (p, u) { return apiInvPostAll_(p, u); } },
  'inv.gains': { p: 'fin.investment.view', fn: function (p, u) { var y = dtFaYear_(p); return { year: y.name, rows: dtInvGains_(u, y.start, y.end) }; } },
  'inv.file': { p: 'fin.investment.view', fn: function (p, u) { return apiInvFile_(p, u); } }
};
var INV_KINDS_ = { fixed_deposit: 'ledger.inv_deposits', mutual_fund: 'ledger.inv_funds', quoted_shares: 'ledger.inv_shares', unquoted_shares: 'ledger.inv_shares', bonds: 'ledger.inv_other', other_investment: 'ledger.inv_other' };
var INV_PAYOUT_ = { at_maturity: 0, monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 };

/* ---------------------------------------------------------------- reading */
function dtInvRow_(id, user) { var b = Store.get('fin.investment', id); if (!b || b.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); return b; }
function dtInvTxns_(id, posted) {
  return Store.find('fin.investment_txn', function (t) { return t.investment_id === id && (posted ? t.status === 'posted' : t.status !== 'cancelled'); })
    .sort(function (a, b) { return dtDay_(a.txn_date) - dtDay_(b.txn_date) || new Date(a.posted_at || a.created_at) - new Date(b.posted_at || b.created_at); });
}
function dtInvIsDep_(b) { return b.kind === 'fixed_deposit'; }
function dtInvEarns_(b) { return (b.kind === 'fixed_deposit' || b.kind === 'bonds') && dtNum_(b.rate) > 0; }
function dtInvLed_(user, b) { return Ledger.setting(user, INV_KINDS_[b.kind]); }
/** Held at the end of a day: {units, cost, booked, got (interest received, before TDS), provision, price, value}. */
function dtInvHeld_(b, day, txns) {
  var op = dtBool_(b.is_opening) && (!day || dtDay_(b.opening_date) <= day), o = { units: op ? dtNum_(b.opening_units) : 0, cost: op ? dtNum_(b.opening_cost) : 0, booked: op ? dtNum_(b.opening_interest) : 0, got: 0, provision: 0, price: 0, priceOn: null };
  txns.forEach(function (t) {
    if (day && dtDay_(t.txn_date) > day) return;
    if (t.kind === 'buy') { o.units += dtNum_(t.units); o.cost += dtNum_(t.amount) + dtNum_(t.charges); }
    if (t.kind === 'bonus_units') o.units += dtNum_(t.units);
    if (t.kind === 'sell') { o.units -= dtNum_(t.units); o.cost -= dtNum_(t.cost); }
    if (t.kind === 'income' || t.kind === 'sell') o.got += dtNum_(t.interest);
    o.booked += dtNum_(t.booked); o.provision += dtNum_(t.provision);
    if (t.kind === 'price') { o.price = dtNum_(t.price); o.priceOn = dtDay_(t.txn_date); }
  });
  ['cost', 'booked', 'got', 'provision'].forEach(function (k) { o[k] = Ledger.r2(o[k]); }); o.units = Math.round(o.units * 10000) / 10000;
  o.value = o.price ? Ledger.r2(o.units * o.price) : 0; return o;
}
/** Interest due to us up to the end of a day, with what was received (before TDS). */
function dtInvDue_(b, day, txns) {
  var h = dtInvHeld_(b, day, txns); if (!dtInvEarns_(b)) return h.got;
  var first = txns.filter(function (t) { return t.kind === 'buy'; })[0], start = dtBool_(b.is_opening) ? dtDay_(b.bought_on) : first ? dtDay_(first.txn_date) : null; if (!start || start > day) return h.got;
  var rate = dtNum_(b.rate) / 100, mat = b.maturity_date ? dtDay_(b.maturity_date) : null, end = mat && mat <= day ? mat : dtAddDays_(day, 1);   // none from the day it matures
  if (b.payout === 'at_maturity') {
    if (h.cost < 0.005) return h.got;
    var q = 0; while (dtBorAdd_(start, (q + 1) * 3) <= end) q++;
    var v = h.cost * Math.pow(1 + rate / 4, q), left = dtBorDays_(dtBorAdd_(start, q * 3), end);
    return Ledger.r2(v * (1 + rate * left / 365) - h.cost);
  }
  var f = dtBool_(b.is_opening) ? dtDay_(b.interest_from || b.opening_date) : start, cuts;
  txns.forEach(function (t) { if (dtDay_(t.txn_date) <= day && t.interest_to && dtDay_(t.interest_to) > f) f = dtDay_(t.interest_to); });
  if (f >= end) return h.got;
  cuts = [f]; txns.forEach(function (t) { var d = dtDay_(t.txn_date); if (d > f && d < end) cuts.push(d); }); cuts.sort(function (x, y) { return x - y; }); var s = 0;
  cuts.forEach(function (c, i) { var n = i + 1 < cuts.length ? cuts[i + 1] : end; s += dtInvHeld_(b, c, txns).cost * rate * dtBorDays_(c, n) / 365; });
  return Ledger.r2(h.got + s);
}
function dtInvCharge_(b, day, txns) { return Ledger.r2(dtInvDue_(b, day, txns) - dtInvHeld_(b, day, txns).booked); }
/** Current as on a day: it matures, or is meant to be sold, within a year. */
function dtInvIsCurrent_(b, day) { return b.maturity_date ? dtDay_(b.maturity_date) <= dtBorAdd_(day, 12) : dtBool_(b.is_current); }
/** {ledgerId: cost that is current} as on a day, for the balance sheet. */
function dtInvCurrent_(user, day) {
  var out = {}; if (!Config.table('fin.investment')) return out;
  Store.find('fin.investment', function (b) { return b.company_id === user.companyId && (b.status === 'active' || b.status === 'closed'); }).forEach(function (b) { if (!dtInvIsCurrent_(b, day)) return; var c = dtInvHeld_(b, day, dtInvTxns_(b.id, true)).cost; if (c > 0.004) { var l = dtInvLed_(user, b); out[l] = Ledger.r2((out[l] || 0) + c); } });
  return out;
}

/* ---------------------------------------------------------------- list and one */
function dtInvSum_(user, b) {
  var tx = dtInvTxns_(b.id, true), h = dtInvHeld_(b, null, tx);
  return { id: b.id, version: b.version, no: b.inv_no, name: b.name, kind: b.kind, issuer: b.issuer, status: b.status, units: h.units, cost: h.cost, value: h.value || (dtInvIsDep_(b) ? h.cost : 0), priceOn: h.priceOn ? dtYmd_(h.priceOn) : '', receivable: Ledger.r2(h.booked - h.got), provision: Ledger.r2(h.provision), maturity: b.maturity_date ? dtYmd_(b.maturity_date) : '', current: dtInvIsCurrent_(b, dtDay_()), mine: b.prepared_by === user.id };
}
function apiInvList_(p, user) {
  var all = Store.find('fin.investment', function (b) { return b.company_id === user.companyId && b.status !== 'cancelled'; }), rows = all.map(function (b) { return dtInvSum_(user, b); }).sort(function (a, b) { return (a.status === 'closed') - (b.status === 'closed') || String(a.no).localeCompare(String(b.no)); }), names = dtNames_(), by = {}, act = rows.filter(function (r) { return r.status === 'active'; });
  rows.forEach(function (r) { by[r.id] = r; });
  var sum = function (f) { return Ledger.r2(act.reduce(function (s, r) { return s + r[f]; }, 0)); }, want = {}, bal = {};
  all.forEach(function (b) { if (b.status === 'active') { var l = dtInvLed_(user, b); want[l] = Ledger.r2((want[l] || 0) + by[b.id].cost); } });
  Object.keys(INV_KINDS_).forEach(function (k) { bal[Ledger.setting(user, INV_KINDS_[k])] = 0; }); Store.find('fin.journal_line', function (l) { return bal[l.ledger_id] !== undefined; }).forEach(function (l) { bal[l.ledger_id] = Ledger.r2(bal[l.ledger_id] + dtNum_(l.debit) - dtNum_(l.credit)); });
  var t = dtDay_();
  return { can: { create: user.can('fin.investment.create'), approve: user.can('fin.investment.approve'), entry: user.can('fin.investment_txn.create'), post: user.can('fin.investment_txn.post') }, today: dtYmd_(t), rows: rows, totals: { cost: sum('cost'), value: sum('value'), receivable: sum('receivable'), provision: sum('provision') },
    diff: Object.keys(bal).reduce(function (o, k) { var d = Ledger.r2(bal[k] - (want[k] || 0)); if (Math.abs(d) > 0.5) o.push({ ledger: (Store.get('mdm.ledger', k) || {}).name, diff: d }); return o; }, []),
    waiting: Store.find('fin.investment_txn', function (x) { return x.company_id === user.companyId && x.status === 'draft' && by[x.investment_id]; }).map(function (x) { return dtInvTxnOut_(user, x, names, by[x.investment_id].name); }),
    banks: Store.find('mdm.bank_account', function (x) { return x.company_id === user.companyId; }).map(function (x) { var l = Store.get('mdm.ledger', x.ledger_id) || {}; return { id: x.id, name: l.name || x.bank_name }; }),
    parties: Store.find('mdm.party', function (x) { return x.company_id === user.companyId; }).map(function (x) { return { id: x.id, name: x.name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }), year: dtFaFyName_(t) };
}
function dtInvTxnOut_(user, t, names, name) {
  return { id: t.id, version: t.version, invId: t.investment_id, name: name || '', kind: t.kind, date: dtYmd_(t.txn_date), units: dtNum_(t.units), amount: dtNum_(t.amount), charges: dtNum_(t.charges), interest: dtNum_(t.interest), tds: dtNum_(t.tds_kept), price: dtNum_(t.price), gain: t.kind === 'sell' ? dtNum_(t.gain) : null, provision: dtNum_(t.provision), cash: dtNum_(t.cash), reference: t.reference || '', status: t.status, by: names[t.raised_by] || '', postedBy: names[t.posted_by] || '',
    canPost: t.status === 'draft' && t.raised_by !== user.id && user.can('fin.investment_txn.post'), canDrop: t.status === 'draft' && (t.raised_by === user.id || user.can('fin.investment_txn.post')) };
}
function apiInvGet_(p, user) {
  var b = dtInvRow_(p.id, user), names = dtNames_(), tx = dtInvTxns_(b.id, true), drafts = dtInvTxns_(b.id).filter(function (t) { return t.status === 'draft'; }), last = tx[tx.length - 1], o = dtInvSum_(user, b), edit = user.can('fin.investment_txn.create') && !drafts.length, act = b.status === 'active';
  return Object.assign(o, { partyId: b.party_id || '', folio: b.folio || '', bankAccountId: b.bank_account_id || '', isCurrent: dtBool_(b.is_current), rate: dtNum_(b.rate) || '', payout: b.payout || '', maturityAmount: dtNum_(b.maturity_amount) || '', longAfter: dtNum_(b.long_after_months), isOpening: dtBool_(b.is_opening), openingDate: b.opening_date ? dtYmd_(b.opening_date) : '', boughtOn: b.bought_on ? dtYmd_(b.bought_on) : '', openingUnits: dtNum_(b.opening_units) || '', openingCost: dtNum_(b.opening_cost) || '', openingInterest: dtNum_(b.opening_interest) || '', interestFrom: b.interest_from ? dtYmd_(b.interest_from) : '', note: b.note || '', by: names[b.prepared_by] || '', approvedBy: names[b.approved_by] || '', files: dtPayJson_(b.attachments, []).map(function (a) { return { fileId: a.fileId, name: a.name }; }),
    unbooked: act ? dtInvCharge_(b, dtDay_(), tx) : 0, earns: dtInvEarns_(b), deposit: dtInvIsDep_(b), txns: tx.concat(drafts).map(function (t) { return dtInvTxnOut_(user, t, names, b.name); }).reverse(),
    canEdit: b.status === 'draft' && user.can('fin.investment.create'), canApprove: b.status === 'draft' && b.prepared_by !== user.id && user.can('fin.investment.approve'), canCancel: (b.status === 'draft' || b.status === 'approved') && !tx.length && !drafts.length && (user.can('fin.investment.edit') || user.can('fin.investment.approve')),
    canBuy: edit && (b.status === 'approved' || act) && !(dtInvIsDep_(b) && (tx.length || dtBool_(b.is_opening))), canEntry: edit && act && o.cost + o.units > 0, canUndo: !!last && !drafts.length && user.can('fin.investment_txn.post'), lastTxn: last ? { id: last.id, version: last.version } : null });
}

/* ---------------------------------------------------------------- entering */
function apiInvSave_(p, user) {
  var old = p.id ? dtInvRow_(p.id, user) : null, errs = [], op = !!p.isOpening; if (old && old.status !== 'draft') throw new DtError('invalid', 'This investment is ' + dtOptLabel_(old.status).toLowerCase());
  var date = function (v, f, must) { var d = v ? dtDateIn_(v) : ''; if (d === 'bad' || (must && !d)) { errs.push({ field: f, message: 'Enter the date' }); return ''; } return d; };
  var earns = p.kind === 'fixed_deposit' || p.kind === 'bonds', r = { name: String(p.name || '').trim(), kind: p.kind, issuer: String(p.issuer || '').trim(), party_id: p.partyId || '', folio: String(p.folio || '').trim(), bank_account_id: p.bankAccountId || '', is_current: !!p.isCurrent, rate: earns ? dtNum_(p.rate) : '', payout: earns ? p.payout || 'at_maturity' : '', maturity_date: earns ? date(p.maturity, 'maturity', p.kind === 'fixed_deposit') : '', maturity_amount: earns ? Ledger.r2(dtNum_(p.maturityAmount)) || '' : '',
    long_after_months: Math.round(dtNum_(p.longAfter)) || (p.kind === 'quoted_shares' ? 12 : 24), is_opening: op, opening_date: op ? date(p.openingDate, 'openingDate', true) : '', bought_on: op ? date(p.boughtOn, 'boughtOn', true) : '', opening_units: op && p.kind !== 'fixed_deposit' ? dtNum_(p.openingUnits) : '', opening_cost: op ? Ledger.r2(dtNum_(p.openingCost)) : '', opening_interest: op ? Ledger.r2(dtNum_(p.openingInterest)) : '', interest_from: op && earns && r0_(p.payout) ? date(p.interestFrom, 'interestFrom', true) : '', note: String(p.note || '').trim(), prepared_by: user.id };
  function r0_(x) { return x && x !== 'at_maturity'; }
  if (!r.name) errs.push({ field: 'name', message: 'msg.required' });
  if (!r.issuer) errs.push({ field: 'issuer', message: 'msg.required' });
  if (!INV_KINDS_[r.kind]) errs.push({ field: 'kind', message: 'msg.required' });
  if (earns && (r.rate < 0 || r.rate > 40 || (r.kind === 'fixed_deposit' && !(r.rate > 0)))) errs.push({ field: 'rate', message: 'Enter the interest % a year' });
  if (earns && INV_PAYOUT_[r.payout] === undefined) errs.push({ field: 'payout', message: 'msg.required' });
  if (r.kind === 'bonds' && r.payout === 'at_maturity' && r.rate > 0) errs.push({ field: 'payout', message: 'A bond pays its interest: pick how often (no rate for a zero-coupon bond)' });
  if (r.party_id) { var pt = Store.get('mdm.party', r.party_id); if (!pt || pt.company_id !== user.companyId) errs.push({ field: 'partyId', message: 'Pick the party' }); }
  if (op) {
    if (!(r.opening_cost > 0)) errs.push({ field: 'openingCost', message: 'Enter what it cost' });
    if (r.kind !== 'fixed_deposit' && !(r.opening_units > 0)) errs.push({ field: 'openingUnits', message: 'Enter the units' });
    if (r.opening_date && r.bought_on && r.bought_on > r.opening_date) errs.push({ field: 'boughtOn', message: 'Not after the books were taken over' });
    if (r.opening_interest < 0) errs.push({ field: 'openingInterest', message: 'No minus amounts' });
    if (r.maturity_date && r.opening_date && r.maturity_date < r.opening_date) errs.push({ field: 'maturity', message: 'It matured before the books were taken over' });
  }
  var files = dtVoucherFilesIn_(p.files, errs); if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var made = [], id;
  if (files.length) { var root = dtDocsRoot_(), it = root.getFoldersByName('investments'), f0 = it.hasNext() ? it.next() : root.createFolder('investments'); files.forEach(function (f) { var file = f0.createFile(Utilities.newBlob(f.bytes, f.mime, f.name.replace(/\.[a-z0-9]+$/i, '') + '.' + f.ext)); made.push({ fileId: file.getId(), name: file.getName(), mime: f.mime, kb: f.kb }); }); }
  try {
    Tx.run('investment_save', user, function (tx) {
      r.attachments = JSON.stringify(dtPayJson_(old && old.attachments, []).concat(made));
      if (old) { tx.update('fin.investment', old.id, r, p.version); id = old.id; }
      else { r.inv_no = Numbers.next(tx, user, 'investment', dtDay_()); r.status = 'draft'; id = tx.insert('fin.investment', r).id; dtUsersWith_(user, 'fin.investment.approve').forEach(function (u) { if (u.id !== user.id) dtNotify_(tx, u.id, 'Investment ' + r.inv_no + ' ' + r.name + ' waits for your approval', 'investments|fin.investment|' + id); }); }
    });
  } catch (e) { made.forEach(function (m) { try { DriveApp.getFileById(m.fileId).setTrashed(true); } catch (e2) { /* nothing to undo */ } }); throw e; }
  return apiInvGet_({ id: id }, user);
}
function apiInvApprove_(p, user) {
  var b = dtInvRow_(p.id, user); if (b.status !== 'draft') throw new DtError('changed', 'msg.record_changed');
  if (b.prepared_by === user.id) throw new DtError('sod', 'You entered this investment, so someone else must approve it');
  Tx.run('investment_approve', user, function (tx) { tx.update('fin.investment', b.id, { status: dtBool_(b.is_opening) ? 'active' : 'approved', approved_by: user.id, approved_at: new Date() }, p.version); tx.log('fin.investment', b.id, 'approve', b.inv_no + ' ' + b.name); dtNotify_(tx, b.prepared_by, 'Investment ' + b.inv_no + ' is approved', 'investments|fin.investment|' + b.id); });
  return apiInvGet_({ id: b.id }, user);
}
function apiInvCancel_(p, user) {
  var b = dtInvRow_(p.id, user), why = String(p.reason || '').trim(); if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  if ((b.status !== 'draft' && b.status !== 'approved') || dtInvTxns_(b.id).length) throw new DtError('invalid', 'It has started: sell or redeem it');
  Tx.run('investment_cancel', user, function (tx) { tx.update('fin.investment', b.id, { status: 'cancelled' }, p.version); tx.log('fin.investment', b.id, 'cancel', why); });
  return apiInvList_({}, user);
}

/* ---------------------------------------------------------------- entries */
/** p: {invId, kind, date, units, amount, charges, interest, interestTo, tdsKept, price, permanent, bankAccountId, reference, note}: a draft. */
function apiInvTxnSave_(p, user) {
  var b = dtInvRow_(p.invId, user), kind = p.kind, errs = [], day = p.date ? dtDateIn_(p.date) : '', tx0 = dtInvTxns_(b.id, true), h = dtInvHeld_(b, null, tx0), dep = dtInvIsDep_(b), today = dtDay_();
  if (['buy', 'bonus_units', 'income', 'dividend', 'price', 'sell'].indexOf(kind) < 0) throw new DtError('invalid', 'Pick what happened');
  if (kind === 'buy' ? b.status !== 'approved' && b.status !== 'active' : b.status !== 'active') throw new DtError('invalid', 'This investment is ' + dtOptLabel_(b.status).toLowerCase());
  if (dtInvTxns_(b.id).some(function (t) { return t.status === 'draft'; })) throw new DtError('invalid', 'An entry of this investment waits to be posted: post or remove it first');
  if (!day || day === 'bad') errs.push({ field: 'date', message: 'Enter the date' });
  else if (day > today) errs.push({ field: 'date', message: 'Not in the future' });
  else if (tx0.length && day < dtDay_(tx0[tx0.length - 1].txn_date)) errs.push({ field: 'date', message: 'Not before the last entry (' + dtFmt_(tx0[tx0.length - 1].txn_date) + ')' });
  else if (dtBool_(b.is_opening) && day < dtDay_(b.opening_date)) errs.push({ field: 'date', message: 'Not before the books were taken over' });
  var U = dep ? 0 : dtNum_(p.units), A = Ledger.r2(dtNum_(p.amount)), C = Ledger.r2(dtNum_(p.charges)), I = Ledger.r2(dtNum_(p.interest)), K = Ledger.r2(dtNum_(p.tdsKept));
  if (U < 0 || A < 0 || C < 0 || I < 0 || K < 0) errs.push({ field: 'amount', message: 'No minus amounts' });
  var row = { investment_id: b.id, party_id: b.party_id || '', kind: kind, txn_date: day || '', units: '', amount: 0, charges: 0, interest: 0, bank_account_id: '', reference: String(p.reference || '').trim(), note: String(p.note || '').trim(), raised_by: user.id, status: 'draft' }, money = false;
  if (kind === 'buy') {
    if (!(A > 0)) errs.push({ field: 'amount', message: 'Enter the amount' }); if (!dep && !(U > 0)) errs.push({ field: 'units', message: 'Enter the units' });
    if (dep && (tx0.length || dtBool_(b.is_opening))) errs.push({ field: 'amount', message: 'A deposit is made once: add another investment' });
    if (b.maturity_date && day && day !== 'bad' && day >= dtDay_(b.maturity_date)) errs.push({ field: 'date', message: 'It matures on ' + dtFmt_(b.maturity_date) });
    Object.assign(row, { units: U, amount: A, charges: C, cash: Ledger.r2(A + C) }); money = true;
  } else if (kind === 'bonus_units') { if (dep || !(U > 0)) errs.push({ field: 'units', message: 'Enter the units' }); row.units = U; }
  else if (kind === 'income') {
    if (!dtInvEarns_(b)) errs.push({ field: 'interest', message: 'This one earns no interest' }); if (!(I > 0)) errs.push({ field: 'interest', message: 'Enter the interest before TDS' }); if (K > I + 0.004) errs.push({ field: 'tdsKept', message: 'Not more than the interest' });
    var it = b.payout === 'at_maturity' ? '' : p.interestTo ? dtDateIn_(p.interestTo) : day; if (it === 'bad') errs.push({ field: 'interestTo', message: 'Enter the date' });
    if (it && it !== 'bad' && day && day !== 'bad' && it > dtAddDays_(day, 1)) errs.push({ field: 'interestTo', message: 'Not after the day it was received' });
    Object.assign(row, { interest: I, interest_to: it, tds_kept: K, cash: Ledger.r2(I - K) }); money = row.cash > 0;
  } else if (kind === 'dividend') { if (!(A > 0)) errs.push({ field: 'amount', message: 'Enter the dividend before TDS' }); if (K > A + 0.004) errs.push({ field: 'tdsKept', message: 'Not more than the dividend' }); Object.assign(row, { amount: A, tds_kept: K, cash: Ledger.r2(A - K) }); money = row.cash > 0; }
  else if (kind === 'price') { var pr = dtNum_(p.price); if (dep) errs.push({ field: 'price', message: 'A deposit has no market price' }); if (!(pr > 0)) errs.push({ field: 'price', message: 'Enter the price of one unit' }); Object.assign(row, { price: pr, permanent: !!p.permanent }); }
  else {
    if (!(A > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
    if (dep ? A > h.cost + 0.004 : !(U > 0) || U > h.units + 0.00005) errs.push({ field: dep ? 'amount' : 'units', message: dep ? 'Only ₹' + h.cost.toFixed(2) + ' is in the deposit' : 'Held: ' + h.units + ' units' });
    if (!dtInvEarns_(b) && I) errs.push({ field: 'interest', message: 'This one earns no interest' }); if (K > A + I) errs.push({ field: 'tdsKept', message: 'More than the money' });
    if (C > A + I) errs.push({ field: 'charges', message: 'More than the money' });
    Object.assign(row, { units: U, amount: A, charges: C, interest: I, tds_kept: K, interest_to: I && b.payout !== 'at_maturity' ? day : '', cash: Ledger.r2(A + I - C - K) }); money = row.cash > 0;
  }
  if (money) {
    var bk = Store.get('mdm.bank_account', p.bankAccountId || b.bank_account_id); if (!bk || bk.company_id !== user.companyId) errs.push({ field: 'bankAccountId', message: 'Pick the bank account' });
    else { row.bank_account_id = bk.id; if (bk.account_kind !== 'cash' && !row.reference) errs.push({ field: 'reference', message: 'Enter the bank reference' }); }
  }
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('investment_entry', user, function (tx) { tx.insert('fin.investment_txn', row); });
  return apiInvGet_({ id: b.id }, user);
}
function dtInvPost_(tx, user, t, version) {
  var b = Store.get('fin.investment', t.investment_id), date = dtDay_(t.txn_date), tx0 = dtInvTxns_(b.id, true), h = dtInvHeld_(b, null, tx0), L = function (k) { return Ledger.setting(user, 'ledger.' + k); }, led = dtInvLed_(user, b), bank = t.bank_account_id ? Store.get('mdm.bank_account', t.bank_account_id).ledger_id : '', jl = [], ch = { status: 'posted', posted_by: user.id, posted_at: new Date() }, A = dtNum_(t.amount), C = dtNum_(t.charges), I = dtNum_(t.interest), K = dtNum_(t.tds_kept), cash = dtNum_(t.cash), U = dtNum_(t.units), st = {};
  if (tx0.length && date < dtDay_(tx0[tx0.length - 1].txn_date)) throw new DtError('changed', 'A later entry was posted meanwhile: remove this one');
  var line = function (k, dr, text) { dr = Ledger.r2(dr); if (Math.abs(dr) > 0.004) jl.push({ ledger_id: k, debit: dr > 0 ? dr : 0, credit: dr < 0 ? -dr : 0, line_narration: text || b.name }); };
  if (t.kind === 'buy') { line(led, A + C); line(bank, -cash); if (b.status !== 'active') st.status = 'active'; }
  else if (t.kind === 'interest') {
    var now = dtInvCharge_(b, date, tx0); if (Math.abs(now - I) > 0.004) throw new DtError('changed', b.name + ': the interest changed since it was worked out: remove this and work it out again');
    line(L('interest_receivable'), I); line(L('interest_income'), -I); ch.booked = I;
  } else if (t.kind === 'income') {
    var more = Math.max(0, Ledger.r2(h.got + I - h.booked)); line(L('interest_receivable'), more); line(L('interest_income'), -more); ch.booked = more;
    line(bank, cash); line(L('tds_receivable'), K); line(L('interest_receivable'), -I);
  } else if (t.kind === 'dividend') { line(bank, cash); line(L('tds_receivable'), K); line(L('dividend_income'), -A); }
  else if (t.kind === 'price') {
    var val = Ledger.r2(h.units * dtNum_(t.price)), cur = dtInvIsCurrent_(b, date), target = cur || dtBool_(t.permanent) ? Math.max(0, Ledger.r2(h.cost - val)) : val >= h.cost ? 0 : h.provision, d = Ledger.r2(target - h.provision);
    ch.provision = d; line(L('inv_fall'), d); line(L(cur ? 'inv_prov_current' : 'inv_prov_long'), -d);
  } else if (t.kind === 'sell') {
    if (dtInvIsDep_(b) ? A > h.cost + 0.004 : U > h.units + 0.00005) throw new DtError('changed', 'Less is held now: remove this entry');
    var all = dtInvIsDep_(b) ? A >= h.cost - 0.004 : U >= h.units - 0.00005, cost = dtInvIsDep_(b) ? A : all ? h.cost : Ledger.r2(h.cost * U / h.units), gain = Ledger.r2(A - C - cost);
    ch.cost = cost; ch.gain = gain; var bk = all ? Ledger.r2(h.got + I - h.booked) : Math.max(0, Ledger.r2(h.got + I - h.booked));   // all gone: the rest of the receivable is cleared
    ch.booked = bk; line(L('interest_receivable'), bk); line(L('interest_income'), -bk);
    line(bank, cash); line(L('tds_receivable'), K); line(L('interest_receivable'), -I); line(led, -cost);
    if (gain > 0) line(L('inv_gain'), -gain); else line(L('inv_loss'), -gain);
    if (h.provision) {   // the part sold goes with it, from the ledger it stands in
      var part = all ? 1 : dtInvIsDep_(b) ? 0 : U / h.units, rel = 0;
      var at = tx0.filter(function (x) { return x.kind === 'price' && dtNum_(x.provision); }).map(function (x) { return x.journal_entry_id; }), by = {}; [L('inv_prov_current'), L('inv_prov_long')].forEach(function (k) { by[k] = 0; });
      Store.find('fin.journal_line', function (l) { return at.indexOf(l.journal_entry_id) >= 0 && by[l.ledger_id] !== undefined; }).forEach(function (l) { by[l.ledger_id] = Ledger.r2(by[l.ledger_id] + dtNum_(l.credit) - dtNum_(l.debit)); });
      [L('inv_prov_current'), L('inv_prov_long')].forEach(function (k) { tx0.forEach(function (x) { if (x.kind === 'sell' && dtNum_(x.provision) && x.journal_entry_id) Store.find('fin.journal_line', function (l) { return l.journal_entry_id === x.journal_entry_id && l.ledger_id === k; }).forEach(function (l) { by[k] = Ledger.r2(by[k] + dtNum_(l.credit) - dtNum_(l.debit)); }); }); });
      Object.keys(by).forEach(function (k) { var a = Ledger.r2(by[k] * part); rel = Ledger.r2(rel + a); line(k, a); }); line(L('inv_fall'), -rel); ch.provision = -rel;
    }
    if (all) { st.status = 'closed'; st.closed_on = date; }
  }
  if (jl.length) {
    var je = Ledger.post(tx, user, { voucherType: t.kind === 'buy' ? 'payment' : bank ? 'receipt' : 'journal', date: date, sourceTable: 'fin.investment_txn', sourceId: t.id, module: 'C1', narration: b.inv_no + ' ' + b.name + ' · ' + dtOptLabel_(t.kind) + (t.reference ? ' · ' + t.reference : ''), lines: jl }); ch.journal_entry_id = je.id;
  }
  tx.update('fin.investment_txn', t.id, ch, version); if (Object.keys(st).length) tx.update('fin.investment', b.id, st);
  tx.log('fin.investment_txn', t.id, 'post', b.inv_no + ' ' + dtOptLabel_(t.kind) + ' ₹' + Ledger.r2(A + I).toFixed(2));
  if (t.raised_by !== user.id) dtNotify_(tx, t.raised_by, b.inv_no + ': ' + dtOptLabel_(t.kind).toLowerCase() + ' posted', 'investments|fin.investment|' + b.id);
}
function dtInvTxnFor_(p, user) { var t = Store.get('fin.investment_txn', p.id); if (!t || t.company_id !== user.companyId || t.status !== 'draft') throw new DtError('changed', 'This was posted or removed meanwhile'); return t; }
function apiInvTxnPost_(p, user) {
  var t = dtInvTxnFor_(p, user); if (t.raised_by === user.id) throw new DtError('sod', 'You raised this entry, so someone else in Accounts must post it');
  Tx.run('investment_post', user, function (tx) { dtInvPost_(tx, user, t, p.version); });
  return apiInvGet_({ id: t.investment_id }, user);
}
function apiInvTxnDrop_(p, user) {
  var t = dtInvTxnFor_(p, user); if (t.raised_by !== user.id && !user.can('fin.investment_txn.post')) throw new DtError('no_access', 'msg.no_access');
  Tx.run('investment_drop', user, function (tx) { tx.update('fin.investment_txn', t.id, { status: 'cancelled', cancel_reason: 'Removed before posting' }, p.version); });
  return apiInvGet_({ id: t.investment_id }, user);
}
function apiInvUndo_(p, user) {
  var t = Store.get('fin.investment_txn', p.id), why = String(p.reason || '').trim(); if (!t || t.company_id !== user.companyId || t.status !== 'posted') throw new DtError('changed', 'msg.record_changed');
  if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  var b = Store.get('fin.investment', t.investment_id), tx0 = dtInvTxns_(b.id, true); if (tx0[tx0.length - 1].id !== t.id || dtInvTxns_(b.id).some(function (x) { return x.status === 'draft'; })) throw new DtError('invalid', 'Only the last entry can be undone');
  if (t.tds_credit_id) throw new DtError('invalid', 'Its TDS is matched with the tax statement: undo the match first');
  if (t.journal_entry_id && Store.find('fin.bank_match', function (m) { var l = m.journal_line_id ? Store.get('fin.journal_line', m.journal_line_id) : null; return l && l.journal_entry_id === t.journal_entry_id; }).length) throw new DtError('invalid', 'It is matched in the bank reconciliation: undo the match first');
  Tx.run('investment_undo', user, function (tx) {
    if (t.journal_entry_id) {
      Ledger.post(tx, user, { voucherType: 'journal', date: dtDay_(t.txn_date), sourceTable: 'fin.investment_txn.undo', sourceId: t.id, module: 'C1', narration: b.inv_no + ' ' + b.name + ' · undone: ' + why, lines: Store.find('fin.journal_line', function (l) { return l.journal_entry_id === t.journal_entry_id; }).map(function (l) { return { ledger_id: l.ledger_id, debit: dtNum_(l.credit), credit: dtNum_(l.debit), line_narration: l.line_narration || '' }; }) });
      tx.update('fin.journal_entry', t.journal_entry_id, { is_reversed: true });
    }
    tx.update('fin.investment_txn', t.id, { status: 'cancelled', cancel_reason: why }, p.version);
    if (b.status === 'closed') tx.update('fin.investment', b.id, { status: 'active', closed_on: '' });
    if (t.kind === 'buy' && tx0.length === 1 && !dtBool_(b.is_opening)) tx.update('fin.investment', b.id, { status: 'approved' });
    tx.log('fin.investment_txn', t.id, 'cancel', why);
  });
  return apiInvGet_({ id: b.id }, user);
}

/* ---------------------------------------------------------------- interest */
function dtInvActive_(user) { return Store.find('fin.investment', function (b) { return b.company_id === user.companyId && b.status === 'active'; }); }
function apiInvInterest_(p, user) {
  var t0 = dtDay_(), to = p.to ? dtDateIn_(p.to) : dtAddDays_(new Date(t0.getFullYear(), t0.getMonth(), 1), -1); if (to === 'bad' || to > t0) throw new DtError('invalid', 'invalid', [{ field: 'to', message: 'Not in the future' }]);
  var rows = dtInvActive_(user).filter(dtInvEarns_).map(function (b) {
    var all = dtInvTxns_(b.id, true), last = all[all.length - 1], on = all.filter(function (t) { return dtDay_(t.txn_date) <= to; });
    return { id: b.id, no: b.inv_no, name: b.name, issuer: b.issuer, cost: dtInvHeld_(b, to, on).cost, rate: dtNum_(b.rate), amount: dtInvCharge_(b, to, on), waiting: dtInvTxns_(b.id).some(function (t) { return t.status === 'draft'; }), later: !!last && dtDay_(last.txn_date) > to };
  });
  return { to: dtYmd_(to), canBook: user.can('fin.investment_txn.create'), rows: rows, total: Ledger.r2(rows.reduce(function (s, r) { return s + (r.later || r.waiting ? 0 : r.amount); }, 0)) };
}
function apiInvInterestSave_(p, user) {
  var x = apiInvInterest_(p, user), n = 0, day = dtDay_(x.to);
  Tx.run('investment_interest', user, function (tx) {
    x.rows.forEach(function (r) { if (r.later || r.waiting || Math.abs(r.amount) < 0.01) return; n++; var b = Store.get('fin.investment', r.id); tx.insert('fin.investment_txn', { investment_id: r.id, party_id: b.party_id || '', kind: 'interest', txn_date: day, amount: 0, charges: 0, interest: r.amount, raised_by: user.id, status: 'draft' }); });
    if (!n) throw new DtError('invalid', 'No interest to book up to ' + dtFmt_(day));
  });
  return apiInvList_({}, user);
}
function apiInvPostAll_(p, user) {
  var ts = Store.find('fin.investment_txn', function (t) { return t.company_id === user.companyId && t.status === 'draft' && t.kind === 'interest' && t.raised_by !== user.id; });
  if (!ts.length) throw new DtError('invalid', 'Nothing raised by someone else waits to be posted');
  Tx.run('investment_post', user, function (tx) { ts.forEach(function (t) { dtInvPost_(tx, user, t, t.version); }); });
  return apiInvList_({}, user);
}

/* ---------------------------------------------------------------- gains, audit, files, nightly */
/** Sales of a period, first bought first sold: [{name, kind, bought, sold, units, cost, got, gain, days, long}] (not deposits). */
function dtInvGains_(user, from, to) {
  var out = []; if (!Config.table('fin.investment')) return out;
  Store.find('fin.investment', function (b) { return b.company_id === user.companyId && !dtInvIsDep_(b) && (b.status === 'active' || b.status === 'closed'); }).forEach(function (b) {
    var lots = dtBool_(b.is_opening) ? [{ d: dtDay_(b.bought_on), u: dtNum_(b.opening_units), c: dtNum_(b.opening_cost) / dtNum_(b.opening_units) }] : [];
    dtInvTxns_(b.id, true).forEach(function (t) {
      var d = dtDay_(t.txn_date), U = dtNum_(t.units);
      if (t.kind === 'buy') lots.push({ d: d, u: U, c: (dtNum_(t.amount) + dtNum_(t.charges)) / U });
      if (t.kind === 'bonus_units') lots.push({ d: d, u: U, c: 0 });
      if (t.kind !== 'sell') return;
      var left = U, unit = (dtNum_(t.amount) - dtNum_(t.charges)) / U;
      while (left > 0.00005 && lots.length) {
        var l = lots[0], n = Math.min(l.u, left); left -= n; l.u -= n; if (l.u < 0.00005) lots.shift();
        if (d >= from && d <= to) out.push({ id: b.id, name: b.name, kind: b.kind, bought: dtYmd_(l.d), sold: dtYmd_(d), units: Math.round(n * 10000) / 10000, cost: Ledger.r2(n * l.c), got: Ledger.r2(n * unit), gain: Ledger.r2(Ledger.r2(n * unit) - Ledger.r2(n * l.c)), days: dtBorDays_(l.d, d), long: d > dtBorAdd_(l.d, dtNum_(b.long_after_months) || 24) });
      }
    });
  });
  return out.sort(function (a, b) { return a.sold.localeCompare(b.sold); });
}
function dtInvYearRows_(user, from, to) {
  if (!Config.table('fin.investment')) return [];
  return Store.find('fin.investment', function (b) { return b.company_id === user.companyId && (b.status === 'active' || b.status === 'closed'); }).map(function (b) {
    var tx = dtInvTxns_(b.id, true), e = dtInvHeld_(b, to, tx), bought = 0, sold = 0, inc = 0, gain = 0;
    tx.forEach(function (t) { var d = dtDay_(t.txn_date); if (d < from || d > to) return; if (t.kind === 'buy') bought += dtNum_(t.amount) + dtNum_(t.charges); if (t.kind === 'sell') { sold += dtNum_(t.cost); gain += dtNum_(t.gain); } inc += dtNum_(t.booked) + (t.kind === 'dividend' ? dtNum_(t.amount) : 0); });
    return [b.name, dtOptLabel_(b.kind), b.issuer, Ledger.r2(e.cost - bought + sold), Ledger.r2(bought), Ledger.r2(sold), e.cost, e.provision, e.value, Ledger.r2(inc), Ledger.r2(gain)];
  });
}
function dtInvMonth_(user, to) {
  var o = { waiting: 0, unbooked: 0, any: 0 }; if (!Config.table('fin.investment')) return o;
  o.waiting = Store.find('fin.investment_txn', function (t) { return t.company_id === user.companyId && t.status === 'draft' && dtDay_(t.txn_date) <= to; }).length;
  dtInvActive_(user).filter(dtInvEarns_).forEach(function (b) { var c = dtInvCharge_(b, to, dtInvTxns_(b.id, true).filter(function (t) { return dtDay_(t.txn_date) <= to; })); o.any++; if (c > 1) o.unbooked = Ledger.r2(o.unbooked + c); });
  return o;
}
function apiInvFile_(p, user) {
  var b = dtInvRow_(p.id, user), a = dtPayJson_(b.attachments, []).filter(function (x) { return x.fileId === p.fileId; })[0]; if (!a) throw new DtError('not_found', 'Not found');
  var f; try { f = DriveApp.getFileById(a.fileId); } catch (e) { throw new DtError('not_found', 'The file is no longer in Drive'); }
  var blob = f.getBlob(); return { name: a.name, dataUrl: 'data:' + (a.mime || blob.getContentType()) + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}
function dtInvNightly_(user) {
  if (!Config.table('fin.investment')) return 0;
  var today = dtDay_(), lim = dtAddDays_(today, dtNum_(dtSetting_(user, 'invest.remind_days', '15'))), hits = dtInvActive_(user).filter(function (b) { return b.maturity_date && !b.reminded_on && dtDay_(b.maturity_date) <= lim; });
  if (!hits.length) return 0; var to = dtUsersWith_(user, 'fin.investment_txn.create');
  Tx.run('investment_reminders', user, function (tx) { hits.forEach(function (b) { tx.update('fin.investment', b.id, { reminded_on: today }); to.forEach(function (u) { dtNotify_(tx, u.id, b.name + ' (' + b.issuer + ') matures on ' + dtFmt_(b.maturity_date), 'investments|fin.investment|' + b.id); }); }); });
  return hits.length;
}
