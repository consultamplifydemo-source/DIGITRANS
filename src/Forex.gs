/**
 * Drop 11.4 (design work/drop10/accounts-design.md): foreign currency (module EXIM). The books stay in rupees; a document in another
 * currency keeps its own amounts beside them (currency_code, fx_rate, fx_total, fx_amount; open items fx_balance).
 * - Rates (mdm.exchange_rate) are entered by Accounts; the one used is the latest on or before the day (dtFxRate_).
 * - Customer orders and purchase orders can be in a currency: prices are entered in it, limits and credit work in rupees at the order's
 *   rate (dtFxIn_). A bill takes the rate of its own day (AS 11). A purchase order's goods stay at the order's rate; the difference to the
 *   bill's rate is an exchange difference. Bills in a currency from abroad carry no GST (IGST is paid at customs).
 * - Money received or paid in a currency is entered here (fx.receive, fx.pay), settled in the currency: the rupees of the bill and of the
 *   money differ by the exchange difference, kept as an open item of kind exchange with its own journal (dtFxSettle_), so every open item
 *   still equals its allocations and the party's ledger its open items. Rupee receipts and payments leave these bills alone.
 * - Month end: what is open is compared with the closing rate and the difference is a draft journal that reverses the next day
 *   (fx.revalSave; someone else posts it).
 * - Export bills not received within fx.realise_months are marked (FEMA). Foreign currency bank accounts are not kept here.
 */
var FOREX_ACTIONS = {
  'fx.home': { any: ['fin.open_item.view', 'mdm.exchange_rate.create'], fn: function (p, u) { return apiFxHome_(p, u); } },
  'fx.rateSave': { any: ['mdm.exchange_rate.create', 'mdm.exchange_rate.edit'], fn: function (p, u) { return apiFxRateSave_(p, u); } },
  'fx.receive': { p: 'fin.receipt.create', fn: function (p, u) { return apiFxMoney_(p, u, 'receivable'); } },
  'fx.pay': { p: 'fin.payment.create', fn: function (p, u) { return apiFxMoney_(p, u, 'payable'); } },
  'fx.reval': { p: 'fin.open_item.view', fn: function (p, u) { return apiFxReval_(p, u); } },
  'fx.revalSave': { p: 'fin.voucher.create', fn: function (p, u) { return apiFxRevalSave_(p, u); } }
};
var FX_CURRENCIES_ = [['USD', 'US dollar'], ['EUR', 'Euro'], ['GBP', 'Pound sterling'], ['AED', 'UAE dirham'], ['SAR', 'Saudi riyal'], ['QAR', 'Qatari riyal'], ['OMR', 'Omani rial'], ['KWD', 'Kuwaiti dinar'], ['BHD', 'Bahraini dinar'], ['SGD', 'Singapore dollar'], ['AUD', 'Australian dollar'], ['CAD', 'Canadian dollar'],
  ['NZD', 'New Zealand dollar'], ['CHF', 'Swiss franc'], ['JPY', 'Japanese yen'], ['CNY', 'Chinese yuan'], ['HKD', 'Hong Kong dollar'], ['MYR', 'Malaysian ringgit'], ['THB', 'Thai baht'], ['LKR', 'Sri Lankan rupee'], ['NPR', 'Nepalese rupee'], ['BDT', 'Bangladeshi taka'], ['ZAR', 'South African rand']];

function dtFxOn_(user) { return !!(user.modules && user.modules.EXIM); }
function dtFxNeed_(user) { if (!dtFxOn_(user)) throw new DtError('module_off', 'msg.module_off'); }
function dtFxCur_(c) { return c && c !== 'INR' ? String(c) : ''; }
function dtFxOk_(c) { return FX_CURRENCIES_.some(function (x) { return x[0] === c; }); }
function dtFx6_(n) { return Math.round(Number(n) * 1e6) / 1e6; }
/** The rate on a day: the latest entered on or before it, or 0. */
function dtFxRate_(user, cur, date) {
  var day = dtDay_(date), best = null;
  Store.find('mdm.exchange_rate', function (r) { return r.company_id === user.companyId && r.currency_code === cur && dtDay_(r.rate_date) <= day; }).forEach(function (r) { if (!best || dtDay_(r.rate_date) > dtDay_(best.rate_date)) best = r; });
  return best ? dtNum_(best.rate) : 0;
}
/** For the order screens: {currencies: [[code, name]], rates: {code: today's rate}} or null when the module is off. */
function dtFxLookup_(user) {
  if (!dtFxOn_(user)) return null; var rates = {};
  FX_CURRENCIES_.forEach(function (c) { var r = dtFxRate_(user, c[0], dtDay_()); if (r) rates[c[0]] = r; });
  return { currencies: FX_CURRENCIES_, rates: rates };
}
/** The currency and rate of a document being saved: null (rupees) or {cur, rate}. */
function dtFxIn_(user, p, date) {
  var cur = dtFxCur_(p.currency); if (!cur) return null; dtFxNeed_(user);
  if (!dtFxOk_(cur)) throw new DtError('invalid', 'invalid', [{ field: 'currency', message: 'Pick the currency' }]);
  var rate = dtNum_(p.fx_rate) > 0 ? dtFx6_(p.fx_rate) : dtFxRate_(user, cur, date);
  if (!(rate > 0)) throw new DtError('invalid', 'invalid', [{ field: 'fx_rate', message: 'Enter the rate: rupees for one ' + cur }]);
  return { cur: cur, rate: rate };
}

/* ---------------------------------------------------------------- settling */
/**
 * Settle bills of one currency with a credit (a receipt or a payment) of the same currency, oldest first or as given.
 * credit = the open item of the money (balance and fx_balance negative). Returns {settled: [{no, fx, inr, diff}], diff, left}.
 * On the receivable side a bill worth more rupees than the money that settles it is an exchange loss; on the payable side a gain.
 */
function dtFxSettle_(tx, user, side, partyId, controlLedger, credit, bills, date) {
  var leftFx = Ledger.r2(-dtNum_(credit.fx_balance)), leftInr = Ledger.r2(-dtNum_(credit.balance)), out = { settled: [], diff: 0 }, recv = side === 'receivable';
  bills.forEach(function (b) {
    if (leftFx <= 0.004) return;
    var bf = dtNum_(b.fx_balance), bi = dtNum_(b.balance), take = Ledger.r2(Math.min(leftFx, bf)); if (!(take > 0)) return;
    var billInr = take >= bf - 0.004 ? bi : Ledger.r2(bi * take / bf), moneyInr = take >= leftFx - 0.004 ? leftInr : Ledger.r2(leftInr * take / leftFx), diff = Ledger.r2(billInr - moneyInr), m = Math.min(billInr, moneyInr);
    var al = tx.insert('fin.allocation', { from_open_item_id: credit.id, to_open_item_id: b.id, amount: m, allocated_on: date, discount_amount: 0, fx_amount: take });
    if (Math.abs(diff) > 0.004) {
      var abs = Math.abs(diff), loss = recv ? diff > 0 : diff < 0, gl = Ledger.setting(user, loss ? 'ledger.fx_loss' : 'ledger.fx_gain'), ctrlCr = recv ? diff > 0 : diff < 0;
      var je = Ledger.post(tx, user, { voucherType: 'journal', date: date, sourceTable: 'fin.allocation', sourceId: al.id, module: 'C5', narration: 'Exchange difference · ' + b.document_no,
        lines: [{ ledger_id: gl, debit: loss ? abs : 0, credit: loss ? 0 : abs, line_narration: b.document_no }, { ledger_id: controlLedger, debit: ctrlCr ? 0 : abs, credit: ctrlCr ? abs : 0, party_id: partyId, _p: true }] });
      // the difference is an open item, settled at once: against the bill when it is worth more than the money, else against the money
      var ex = tx.insert('fin.open_item', { party_id: partyId, side: side, kind: 'exchange', journal_line_id: je._lines.filter(function (l) { return l._p; })[0]._line.id, document_no: b.document_no, document_date: date, due_date: date, amount: -diff, balance: 0, status: 'settled' });
      tx.insert('fin.allocation', diff > 0 ? { from_open_item_id: ex.id, to_open_item_id: b.id, amount: abs, allocated_on: date, discount_amount: 0, fx_amount: 0 } : { from_open_item_id: credit.id, to_open_item_id: ex.id, amount: abs, allocated_on: date, discount_amount: 0, fx_amount: 0 });
      out.diff = Ledger.r2(out.diff + (loss ? -abs : abs));
    }
    var nb = Ledger.r2(bi - billInr), nf = Ledger.r2(bf - take); tx.update('fin.open_item', b.id, { balance: nb, fx_balance: nf, status: nb <= 0.005 ? 'settled' : 'part_settled' });
    leftFx = Ledger.r2(leftFx - take); leftInr = Ledger.r2(leftInr - moneyInr);
    out.settled.push({ no: b.document_no, fx: take, inr: billInr, diff: diff });
  });
  tx.update('fin.open_item', credit.id, { balance: -leftInr, fx_balance: -leftFx, status: leftInr <= 0.005 ? 'settled' : out.settled.length || dtNum_(credit.balance) !== dtNum_(credit.amount) ? 'part_settled' : 'open' });
  out.left = leftFx; return out;
}
/** A new bill in a currency takes up money of that currency waiting on account. */
function dtFxUseWaiting_(tx, user, side, partyId, controlLedger, billItem, date) {
  var b = Object.assign({}, billItem);
  Store.find('fin.open_item', function (x) { return x.party_id === partyId && x.side === side && x.currency_code === b.currency_code && dtNum_(x.fx_balance) < -0.004; }).sort(function (a, c) { return new Date(a.document_date) - new Date(c.document_date); }).forEach(function (c) {
    if (dtNum_(b.fx_balance) <= 0.004) return;
    var r = dtFxSettle_(tx, user, side, partyId, controlLedger, c, [b], date);
    r.settled.forEach(function (s) { b.balance = Ledger.r2(dtNum_(b.balance) - s.inr); b.fx_balance = Ledger.r2(dtNum_(b.fx_balance) - s.fx); });
  });
}
/** fx_balance after a rupee credit note or debit note leaves balance nb on a bill in a currency (nothing for a rupee bill). */
function dtFxScaled_(x, nb) { return dtFxCur_(x.currency_code) ? { fx_balance: dtNum_(x.balance) > 0 ? Ledger.r2(dtNum_(x.fx_balance) * nb / dtNum_(x.balance)) : 0 } : {}; }

/** p: {partyId, currency, fx_amount, amount (rupees in or out of the bank), charges, date, bank_account_id, instrument_no, billIds}. */
function apiFxMoney_(p, user, side) {
  dtFxNeed_(user); if (user.modules.C5 === false) throw new DtError('module_off', 'msg.module_off');
  var recv = side === 'receivable', errs = [], fx = Ledger.r2(dtNum_(p.fx_amount)), inr = Ledger.r2(dtNum_(p.amount)), ch = Ledger.r2(dtNum_(p.charges)), cur = dtFxCur_(p.currency), role = p.partyId ? (recv ? dtCustomerByParty_(p.partyId) : dtVendorByParty_(p.partyId)) : null, day = p.date ? dtDateIn_(p.date) : dtDay_();
  if (!role) errs.push({ field: 'partyId', message: recv ? 'Pick a customer' : 'Pick a vendor' });
  if (!dtFxOk_(cur)) errs.push({ field: 'currency', message: 'Pick the currency' });
  if (!(fx > 0)) errs.push({ field: 'fx_amount', message: 'Enter the amount in the currency' });
  if (!(inr > 0)) errs.push({ field: 'amount', message: recv ? 'Enter the rupees that came into the bank' : 'Enter the rupees the bank took' });
  if (ch < 0 || (!recv && ch >= inr && inr > 0)) errs.push({ field: 'charges', message: 'Enter the bank\'s charges' });
  if (day === 'bad' || day > dtDay_()) errs.push({ field: 'date', message: 'Not in the future' });
  if (!String(p.instrument_no || '').trim()) errs.push({ field: 'instrument_no', message: 'msg.required' });
  var bank = p.bank_account_id ? Store.get('mdm.bank_account', p.bank_account_id) : Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash'; })[0];
  if (!bank || bank.company_id !== user.companyId || bank.account_kind === 'cash') errs.push({ field: 'bank_account_id', message: 'Pick a bank account' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var gross = Ledger.r2(recv ? inr + ch : inr - ch), rate = dtFx6_(gross / fx), pt = dtParty_(p.partyId), ctrl = recv ? role.receivable_ledger_id || Ledger.setting(user, 'ledger.receivable_control') : role.payable_ledger_id || Ledger.setting(user, 'ledger.payable_control'), res = {};
  var near = dtFxRate_(user, cur, day); if (near && Math.abs(rate / near - 1) > 0.2 && !p.rate_ok) return { rateCheck: { rate: rate, near: near } };
  Tx.run(recv ? 'fx_receipt' : 'fx_payment', user, function (tx) {
    var row = { party_id: pt.id, bank_account_id: bank.id, mode: 'neft_rtgs', instrument_no: String(p.instrument_no).trim(), amount: inr, status: 'posted', currency_code: cur, fx_amount: fx, fx_rate: rate, bank_charges: ch }, t = recv ? 'fin.receipt' : 'fin.payment', d;
    if (recv) d = tx.insert(t, Object.assign(row, { receipt_no: Numbers.next(tx, user, 'receipt', day), receipt_date: day, instrument_date: '', tds_deducted: 0, received_by: user.id, is_advance: false }));
    else d = tx.insert(t, Object.assign(row, { payment_no: Numbers.next(tx, user, 'payment', day), payment_date: day, paid_by: user.id }));
    var no = recv ? d.receipt_no : d.payment_no, jl = recv ? [{ ledger_id: bank.ledger_id, debit: inr }, { ledger_id: ch ? Ledger.setting(user, 'ledger.bank_charges') : '', debit: ch }, { ledger_id: ctrl, credit: gross, party_id: pt.id, _p: true }]
      : [{ ledger_id: ctrl, debit: gross, party_id: pt.id, _p: true }, { ledger_id: ch ? Ledger.setting(user, 'ledger.bank_charges') : '', debit: ch }, { ledger_id: bank.ledger_id, credit: inr }];
    var je = Ledger.post(tx, user, { voucherType: recv ? 'receipt' : 'payment', date: day, sourceTable: t, sourceId: d.id, module: 'C5', narration: (recv ? 'Received from ' : 'Paid to ') + pt.name + ' · ' + no + ' · ' + cur + ' ' + fx.toFixed(2) + ' @ ' + rate, lines: jl });
    tx.update(t, d.id, { journal_entry_id: je.id });
    if (typeof dtBrcTaken_ === 'function') dtBrcTaken_(tx, je, bank.ledger_id);
    var credit = tx.insert('fin.open_item', { party_id: pt.id, side: side, kind: recv ? 'receipt' : 'payment', journal_line_id: je._lines.filter(function (l) { return l._p; })[0]._line.id, document_no: no, document_date: day, due_date: day, amount: -gross, balance: -gross, status: 'open', currency_code: cur, fx_rate: rate, fx_amount: -fx, fx_balance: -fx });
    var pick = p.billIds || [], bills = Store.find('fin.open_item', function (x) { return x.party_id === pt.id && x.side === side && x.currency_code === cur && dtNum_(x.fx_balance) > 0.004; })
      .sort(function (a, b) { return (pick.indexOf(a.id) >= 0 ? 0 : 1) - (pick.indexOf(b.id) >= 0 ? 0 : 1) || new Date(a.due_date) - new Date(b.due_date); });
    var r = dtFxSettle_(tx, user, side, pt.id, ctrl, credit, bills, day);
    res = { id: d.id, no: no, settled: r.settled, diff: r.diff, onAccount: r.left, rate: rate };
  });
  return Object.assign({ result: res }, apiFxHome_({}, user));
}

/* ---------------------------------------------------------------- the screen */
function dtFxItems_(user, side) { return Store.find('fin.open_item', function (x) { return x.company_id === user.companyId && x.side === side && dtFxCur_(x.currency_code) && Math.abs(dtNum_(x.fx_balance)) > 0.004; }); }
function apiFxHome_(p, user) {
  dtFxNeed_(user); var today = dtDay_(), months = dtNum_(dtSetting_(user, 'fx.realise_months', '9')), fy = dtFyNow_(user), gl = {}, inFy = {};
  var row = function (x) {
    var r = dtFxRate_(user, x.currency_code, today), sign = x.side === 'receivable' ? 1 : -1, now = r ? Ledger.r2(dtNum_(x.fx_balance) * r) : null, by = x.side === 'receivable' && x.kind === 'invoice' ? dtBorAdd_(x.document_date, months) : null;
    return { id: x.id, partyId: x.party_id, party: dtParty_(x.party_id).name || '', no: x.document_no, kind: x.kind, date: dtYmd_(x.document_date), due: dtYmd_(x.due_date), cur: x.currency_code, rate: dtNum_(x.fx_rate), fx: dtNum_(x.fx_balance), inr: dtNum_(x.balance), now: now, diff: now === null ? null : Ledger.r2((now - dtNum_(x.balance)) * sign), by: by ? dtYmd_(by) : '', late: !!by && by < today };
  };
  if (fy) { var s = dtDay_(fy.start_date), e = dtAddDays_(dtDay_(fy.end_date), 1); Store.find('fin.journal_entry', function (j) { var d = dtDay_(j.posting_date); return d >= s && d < e && j.voucher_type !== 'closing'; }).forEach(function (j) { inFy[j.id] = true; }); }
  ['fx_gain', 'fx_loss'].forEach(function (k) { gl[k] = Ledger.setting(user, 'ledger.' + k); }); var g = 0, l = 0;
  Store.find('fin.journal_line', function (x) { return inFy[x.journal_entry_id] && (x.ledger_id === gl.fx_gain || x.ledger_id === gl.fx_loss); }).forEach(function (x) { if (x.ledger_id === gl.fx_gain) g += dtNum_(x.credit) - dtNum_(x.debit); else l += dtNum_(x.debit) - dtNum_(x.credit); });
  var recv = user.can('fin.receipt.view') || user.can('fin.receipt.create'), pay = user.can('fin.payment.view') || user.can('fin.payment.create'), sort = function (a, b) { return a.due.localeCompare(b.due); };
  return { today: dtYmd_(today), currencies: FX_CURRENCIES_, can: { rate: user.can('mdm.exchange_rate.create'), receive: user.can('fin.receipt.create'), pay: user.can('fin.payment.create'), reval: user.can('fin.voucher.create') }, gain: Ledger.r2(g), loss: Ledger.r2(l),
    receivable: recv ? dtFxItems_(user, 'receivable').map(row).sort(sort) : [], payable: pay ? dtFxItems_(user, 'payable').map(row).sort(sort) : [],
    rates: Store.find('mdm.exchange_rate', function (r) { return r.company_id === user.companyId; }).sort(function (a, b) { return dtDay_(b.rate_date) - dtDay_(a.rate_date) || String(a.currency_code).localeCompare(String(b.currency_code)); }).slice(0, 60).map(function (r) { return { id: r.id, version: r.version, cur: r.currency_code, date: dtYmd_(r.rate_date), rate: dtNum_(r.rate), source: r.source || '' }; }),
    banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.account_kind !== 'cash'; }).map(function (b) { var x = Store.get('mdm.ledger', b.ledger_id) || {}; return { id: b.id, name: x.name || b.bank_name }; }),
    customers: recv ? Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status !== 'inactive'; }).map(function (c) { return { id: c.party_id, name: dtParty_(c.party_id).name || '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) : [],
    vendors: pay ? Store.find('mdm.vendor', function (c) { return c.company_id === user.companyId; }).map(function (c) { return { id: c.party_id, name: dtParty_(c.party_id).name || '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) : [] };
}
function apiFxRateSave_(p, user) {
  dtFxNeed_(user); var errs = [], cur = dtFxCur_(p.currency), day = p.date ? dtDateIn_(p.date) : '', rate = dtFx6_(dtNum_(p.rate));
  if (!dtFxOk_(cur)) errs.push({ field: 'currency', message: 'Pick the currency' }); if (!day || day === 'bad' || day > dtDay_()) errs.push({ field: 'date', message: 'Enter the day (not in the future)' }); if (!(rate > 0) || rate > 10000) errs.push({ field: 'rate', message: 'Enter the rupees for one' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var have = Store.find('mdm.exchange_rate', function (r) { return r.company_id === user.companyId && r.currency_code === cur && dtYmd_(r.rate_date) === dtYmd_(day); })[0], row = { currency_code: cur, rate_date: day, rate: rate, source: String(p.source || '').trim() };
  Tx.run('fx_rate', user, function (tx) { if (have) tx.update('mdm.exchange_rate', have.id, row); else tx.insert('mdm.exchange_rate', row); });
  return apiFxHome_({}, user);
}

/* ---------------------------------------------------------------- month end */
/** What was open as on a day against that day's rate: per currency and side. */
function apiFxReval_(p, user) {
  dtFxNeed_(user); var t0 = dtDay_(), on = p.asOn ? dtDateIn_(p.asOn) : dtAddDays_(new Date(t0.getFullYear(), t0.getMonth(), 1), -1); if (on === 'bad' || on > t0) throw new DtError('invalid', 'invalid', [{ field: 'asOn', message: 'Not in the future' }]);
  var after = {}, add = function (id, i, f) { var o = after[id] = after[id] || { i: 0, f: 0 }; o.i += i; o.f += f; };
  Store.find('fin.allocation', function (a) { return dtDay_(a.allocated_on) > on; }).forEach(function (a) { add(a.to_open_item_id, dtNum_(a.amount), dtNum_(a.fx_amount)); add(a.from_open_item_id, -dtNum_(a.amount), -dtNum_(a.fx_amount)); });
  var by = {}, rows = [], missing = {}, gain = 0;
  Store.find('fin.open_item', function (x) { return x.company_id === user.companyId && dtFxCur_(x.currency_code) && dtDay_(x.document_date) <= on; }).forEach(function (x) {
    var a = after[x.id] || { i: 0, f: 0 }, f = Ledger.r2(dtNum_(x.fx_balance) + a.f), i = Ledger.r2(dtNum_(x.balance) + a.i); if (Math.abs(f) < 0.005) return;
    var k = x.side + '|' + x.currency_code, g = by[k] = by[k] || { side: x.side, cur: x.currency_code, fx: 0, inr: 0 }; g.fx = Ledger.r2(g.fx + f); g.inr = Ledger.r2(g.inr + i);
  });
  Object.keys(by).sort().forEach(function (k) { var g = by[k], r = dtFxRate_(user, g.cur, on); if (!r) { missing[g.cur] = true; return; } g.rate = r; g.now = Ledger.r2(g.fx * r); g.diff = Ledger.r2((g.now - g.inr) * (g.side === 'receivable' ? 1 : -1)); gain = Ledger.r2(gain + g.diff); rows.push(g); });
  var mark = 'Exchange difference not yet realised, as on ' + dtFmt_(on), done = Store.find('fin.voucher', function (v) { return v.company_id === user.companyId && dtNameIs_(v.narration, mark) && v.status !== 'cancelled'; })[0];
  return { asOn: dtYmd_(on), rows: rows, missing: Object.keys(missing), gain: gain, mark: mark, done: done ? { id: done.id, no: done.voucher_no, status: done.status } : null, can: user.can('fin.voucher.create') };
}
function apiFxRevalSave_(p, user) {
  var x = apiFxReval_(p, user); if (x.done) throw new DtError('invalid', 'Already made: ' + x.done.no); if (x.missing.length) throw new DtError('invalid', 'Enter the rate of ' + x.missing.join(', ') + ' first'); if (Math.abs(x.gain) < 0.01) throw new DtError('invalid', 'No difference to book');
  var a = Math.abs(x.gain), up = x.gain > 0, L = function (k) { return Ledger.setting(user, 'ledger.' + k); };
  apiVoucherSave_({ kind: 'journal', voucher_date: x.asOn, narration: x.mark, reverse_on: dtYmd_(dtAddDays_(dtDay_(dtDateIn_(x.asOn)), 1)), lines: [{ ledger_id: up ? L('fx_reval') : L('fx_loss'), debit: a }, { ledger_id: up ? L('fx_gain') : L('fx_reval'), credit: a }] }, user);
  return apiFxReval_(p, user);
}
