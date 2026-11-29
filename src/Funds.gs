/**
 * Drop 21.18: donors, grants and funds (module FUND). Funds (general, restricted, a grant) each with its own cost centre, so any
 * voucher or expense line tagged with it counts as spent from the fund; donations received into the bank (Dr bank / Cr donations
 * received for a general fund, or Cr restricted funds and grants received), numbered as the 80G receipt (printable); a fund statement
 * (received, spent, left, budget used); and the year's donations in the shape Form 10BD asks for, to download.
 */
var FUND_ACTIONS = {
  'fund.home': { p: 'ops.donation.view', fn: function (p, u) { return apiFundHome_(p, u); } },
  'fund.save': { any: ['ops.fund.create', 'ops.fund.edit'], fn: function (p, u) { return apiFundSave_(p, u); } },
  'fund.donate': { p: 'ops.donation.create', fn: function (p, u) { return apiFundDonate_(p, u); } },
  'fund.receipt': { p: 'ops.donation.view', fn: function (p, u) { return apiFundReceipt_(p, u); } },
  'fund.form10bd': { p: 'ops.donation.view', fn: function (p, u) { return apiFund10bd_(p, u); } }
};
dtIndRegister_(FUND_ACTIONS);
function dtFundOn_(user) { dtIndOn_(user, 'FUND', 'ops.donation'); }
function dtFundSums_(f) {
  var got = Store.find('ops.donation', function (d) { return d.fund_id === f.id && d.status === 'posted'; }).reduce(function (s, d) { return s + dtNum_(d.amount); }, 0);
  var spent = Store.find('fin.journal_line', function (l) { return l.cost_centre_id === f.cost_centre_id; }).reduce(function (s, l) { return dtFundExpense_(Store.get('mdm.ledger', l.ledger_id) || {}) ? s + dtNum_(l.debit) - dtNum_(l.credit) : s; }, 0);
  return { received: Ledger.r2(got), spent: Ledger.r2(spent), left: Ledger.r2(got - spent), used: dtNum_(f.budget) > 0 ? Math.round(spent / dtNum_(f.budget) * 100) : null };
}
/** An expense ledger: its group's nature (or a parent group's) is expense. */
function dtFundExpense_(led) { var g = led.ledger_group_id ? Store.get('mdm.ledger_group', led.ledger_group_id) : null, n = 0; while (g && n++ < 8) { if (g.nature) return g.nature === 'expense'; g = g.parent_id ? Store.get('mdm.ledger_group', g.parent_id) : null; } return false; }
function apiFundHome_(p, user) {
  dtFundOn_(user); var co = user.companyId;
  var funds = Store.find('ops.fund', function (f) { return f.company_id === co; }).map(function (f) { return Object.assign({ id: f.id, version: f.version, name: f.name, kind: f.kind, grantor: f.grantor || '', budget: dtNum_(f.budget), from: f.from_on ? dtYmd_(f.from_on) : '', to: f.to_on ? dtYmd_(f.to_on) : '', costCentre: (Store.get('mdm.cost_centre', f.cost_centre_id) || {}).name || '', status: f.status }, dtFundSums_(f)); }).sort(function (a, b) { return a.name.localeCompare(b.name); }), byF = {};
  funds.forEach(function (f) { byF[f.id] = f; });
  var dons = Store.find('ops.donation', function (d) { return d.company_id === co; }).sort(function (a, b) { return dtDay_(b.donation_on) - dtDay_(a.donation_on) || String(b.donation_no).localeCompare(String(a.donation_no)); }).slice(0, 100).map(function (d) { return { id: d.id, no: d.donation_no, donor: dtParty_(d.donor_party_id).name || '', fund: (byF[d.fund_id] || {}).name || '', on: dtYmd_(d.donation_on), amount: dtNum_(d.amount), mode: d.mode, kind: d.kind, eligible: !(d.mode === 'cash' && dtNum_(d.amount) > 2000), status: d.status }; });
  return { funds: funds, donations: dons, donors: dtIndCustomers_(user), banks: Store.find('mdm.bank_account', function (b) { return b.company_id === co; }).map(function (b) { return { id: b.id, name: (Store.get('mdm.ledger', b.ledger_id) || {}).name || b.bank_name || '', cash: b.account_kind === 'cash' }; }), year: dtYmd_(dtDay_()).slice(0, 4),
    can: { funds: user.can('ops.fund.create'), donate: user.can('ops.donation.create') } };
}
/** fund.save {id, version, name, kind, grantor, budget, from, to, status}: a new fund gets its own cost centre. */
function apiFundSave_(p, user) {
  dtFundOn_(user); var x = p.id ? Store.get('ops.fund', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  var name = String(p.name || '').trim(); if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (['general', 'restricted', 'grant'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
  var a = p.from ? dtDateIn_(p.from) : '', b = p.to ? dtDateIn_(p.to) : ''; if (a === 'bad') errs.push({ field: 'from', message: 'Pick a date' }); if (b === 'bad' || (a && b && b < a)) errs.push({ field: 'to', message: 'On or after the start' });
  if (!x && name && Store.find('ops.fund', function (f) { return f.company_id === user.companyId && f.name.toLowerCase() === name.toLowerCase(); }).length) errs.push({ field: 'name', message: 'There is a fund of that name' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: name, kind: p.kind, grantor: String(p.grantor || '').trim(), budget: p.budget ? Ledger.r2(dtPrNo_(p.budget)) : '', from_on: a || '', to_on: b || '', status: p.status === 'closed' ? 'closed' : 'active' };
  Tx.run(x ? 'fund_edit' : 'fund_create', user, function (tx) { if (x) tx.update('ops.fund', x.id, row, p.version); else { var cc = tx.insert('mdm.cost_centre', { name: 'Fund: ' + name, status: 'active' }); tx.insert('ops.fund', Object.assign(row, { cost_centre_id: cc.id })); } });
  return apiFundHome_({}, user);
}
/** fund.donate {partyId, fundId, amount, on, mode, reference, kind, pan, address, bankAccountId}: received and posted. */
function apiFundDonate_(p, user) {
  dtFundOn_(user); var f = Store.get('ops.fund', p.fundId), errs = [];
  if (!f || f.company_id !== user.companyId || f.status !== 'active') errs.push({ field: 'fundId', message: 'Pick the fund' });
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the donor (add them as a customer first)' });
  var amt = dtPrNo_(p.amount); if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
  var mode = p.mode || 'cash'; if (['cash', 'cheque', 'neft_rtgs', 'upi', 'card'].indexOf(mode) < 0) errs.push({ field: 'mode', message: 'Pick how it was given' });
  if (mode !== 'cash' && !String(p.reference || '').trim()) errs.push({ field: 'reference', message: 'Enter the reference' });
  if (['corpus', 'specific', 'others'].indexOf(p.kind || 'others') < 0) errs.push({ field: 'kind', message: 'Pick one' });
  var pan = String(p.pan || '').trim().toUpperCase(); if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan) && pan.length < 6) errs.push({ field: 'pan', message: 'Enter the PAN, or another ID' });
  var bank = Store.get('mdm.bank_account', p.bankAccountId); if (!bank || bank.company_id !== user.companyId) errs.push({ field: 'bankAccountId', message: 'Pick where it went' }); else if ((mode === 'cash') !== (bank.account_kind === 'cash')) errs.push({ field: 'bankAccountId', message: mode === 'cash' ? 'Cash goes to a cash account' : 'Pick the bank it came into' });
  var d = p.on ? dtDateIn_(p.on) : dtDay_(); if (d === 'bad' || d > dtDay_()) errs.push({ field: 'on', message: 'Up to today' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var cr = Ledger.setting(user, f.kind === 'general' ? 'ledger.donations' : 'ledger.restricted_funds'), id;
  Tx.run('donation', user, function (tx) {
    var no = Numbers.next(tx, user, 'donation'), row = tx.insert('ops.donation', { donation_no: no, donor_party_id: p.partyId, fund_id: f.id, donation_on: d, amount: Ledger.r2(amt), mode: mode, reference: String(p.reference || '').trim(), kind: p.kind || 'others', pan: pan, address: String(p.address || '').trim(), bank_account_id: bank.id, status: 'posted' }); id = row.id;
    var je = Ledger.post(tx, user, { voucherType: 'receipt', date: d, sourceTable: 'ops.donation', sourceId: id, module: 'FUND', narration: 'Donation ' + no + ' · ' + (dtParty_(p.partyId).name || '') + ' · ' + f.name, lines: [{ ledger_id: bank.ledger_id, debit: Ledger.r2(amt) }, { ledger_id: cr, credit: Ledger.r2(amt), cost_centre_id: f.cost_centre_id, party_id: p.partyId }] });
    tx.update('ops.donation', id, { journal_entry_id: je.id || (je.entry && je.entry.id) || '' });
  });
  return Object.assign(apiFundHome_({}, user), { receipt: apiFundReceipt_({ id: id }, user) });
}
/** fund.receipt {id}: the 80G receipt data. Cash above ₹2,000 is marked as not deductible. */
function apiFundReceipt_(p, user) {
  dtFundOn_(user); var d = Store.get('ops.donation', p.id); if (!d || d.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var co = dtCompanyNow_(), f = Store.get('ops.fund', d.fund_id) || {};
  return { no: d.donation_no, on: dtYmd_(d.donation_on), donor: dtParty_(d.donor_party_id).name || '', pan: d.pan || '', address: d.address || '', amount: dtNum_(d.amount), words: dtRupeesInWords_(dtNum_(d.amount)), mode: d.mode, reference: d.reference || '', fund: f.name || '', kind: d.kind, eligible: !(d.mode === 'cash' && dtNum_(d.amount) > 2000), org: co.legal_name || co.name || '', orgPan: typeof dtCompanyPan_ === 'function' ? dtCompanyPan_() : '', reg80g: (function (r) { return r === 'none' ? '' : r; })(String(dtSetting_(user, 'fund.reg_80g', '') || '')) };
}
/** fund.form10bd {fy: 'YYYY-YY'}: every donation of the financial year with what Form 10BD asks, for the CSV. */
function apiFund10bd_(p, user) {
  dtFundOn_(user); var y = Number(String(p.fy || '').slice(0, 4)) || (dtDay_().getMonth() >= 3 ? dtDay_().getFullYear() : dtDay_().getFullYear() - 1), a = new Date(y, 3, 1), b = new Date(y + 1, 2, 31);
  var rows = Store.find('ops.donation', function (d) { return d.company_id === user.companyId && d.status === 'posted' && dtDay_(d.donation_on) >= a && dtDay_(d.donation_on) <= b; }).sort(function (x, z) { return dtDay_(x.donation_on) - dtDay_(z.donation_on); }).map(function (d, i) { return { sl: i + 1, id: d.pan || '', idType: /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(d.pan || '') ? 'PAN' : (d.pan ? 'Other' : ''), name: dtParty_(d.donor_party_id).name || '', address: d.address || '', kind: d.kind, mode: d.mode === 'cash' ? 'Cash' : 'Electronic modes including cheque', amount: dtNum_(d.amount), receipt: d.donation_no, on: dtYmd_(d.donation_on) }; });
  return { fy: y + '-' + String(y + 1).slice(2), rows: rows, total: Ledger.r2(rows.reduce(function (s, r) { return s + r.amount; }, 0)), noId: rows.filter(function (r) { return !r.id; }).length };
}
