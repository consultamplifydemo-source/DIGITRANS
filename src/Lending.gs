/**
 * Drop 21.16: lending and policies (module LOAN). Collection work on the loans given (Drop 11.3, `fin.borrowing` side given): each
 * active loan's days past due from its oldest unpaid instalment, in buckets (not due, 1–30, 31–60, 61–90, over 90), what is overdue,
 * calls, visits and promises to pay (a promise is kept when money is posted by its day, else broken by the night), and a collection
 * recorded as a draft repayment entry for Accounts to post. An insurance policy register (policyholder, insurer, premium, renewal,
 * commission) with renewal reminders `loan.renew_days` ahead, once a renewal day.
 */
var LENDING_ACTIONS = {
  'lend.home': { p: 'ops.collection_note.view', fn: function (p, u) { return apiLendHome_(p, u); } },
  'lend.loan': { p: 'ops.collection_note.view', fn: function (p, u) { return apiLendLoan_(p, u); } },
  'lend.note': { p: 'ops.collection_note.create', fn: function (p, u) { return apiLendNote_(p, u); } },
  'lend.collect': { p: 'fin.borrowing_txn.create', fn: function (p, u) { return apiLendCollect_(p, u); } },
  'lend.policySave': { any: ['ops.policy.create', 'ops.policy.edit'], fn: function (p, u) { return apiLendPolicySave_(p, u); } }
};
dtIndRegister_(LENDING_ACTIONS);
function dtLendOn_(user) { dtIndOn_(user, 'LOAN', 'ops.collection_note'); }
function dtLendBucket_(d) { return d <= 0 ? 'current' : d <= 30 ? 'd30' : d <= 60 ? 'd60' : d <= 90 ? 'd90' : 'd90p'; }
/** One loan given: days past due, what is overdue, the next due, the last promise. */
function dtLendState_(b) {
  var today = dtDay_(), dues = Store.find('fin.borrowing_due', function (d) { return d.borrowing_id === b.id && d.status === 'due'; }).sort(function (x, y) { return dtDay_(x.due_date) - dtDay_(y.due_date); });
  var over = dues.filter(function (d) { return dtDay_(d.due_date) < today; }), first = over[0], dpd = first ? Math.round((today - dtDay_(first.due_date)) / 864e5) : 0;
  var notes = Store.find('ops.collection_note', function (n) { return n.borrowing_id === b.id; }).sort(function (x, y) { return new Date(y.created_at) - new Date(x.created_at); });
  var prom = notes.filter(function (n) { return n.kind === 'promise'; })[0];
  return { id: b.id, no: b.loan_no, name: b.name || '', partyId: b.party_id || '', party: b.party_id ? dtParty_(b.party_id).name || '' : (b.lender || ''), dpd: dpd, bucket: dtLendBucket_(dpd), overdue: Ledger.r2(over.reduce(function (s, d) { return s + dtNum_(d.principal) + dtNum_(d.interest); }, 0)), instalments: over.length, nextDue: dues.filter(function (d) { return dtDay_(d.due_date) >= today; }).map(function (d) { return { on: dtYmd_(d.due_date), amount: Ledger.r2(dtNum_(d.principal) + dtNum_(d.interest)) }; })[0] || null,
    promise: prom ? { on: prom.promise_on ? dtYmd_(prom.promise_on) : '', amount: dtNum_(prom.promise_amount), status: prom.promise_status || 'open' } : null, lastNote: notes[0] ? { kind: notes[0].kind, note: notes[0].note || '', at: new Date(notes[0].created_at).toISOString() } : null };
}
function dtLendPolicies_(user) { var days = Number(dtSetting_(user, 'loan.renew_days', '30')) || 30, soon = new Date(dtDay_().getTime() + days * 864e5); return Store.find('ops.policy', function (x) { return x.company_id === user.companyId; }).map(function (x) { return { id: x.id, version: x.version, no: x.policy_no, partyId: x.holder_party_id, holder: dtParty_(x.holder_party_id).name || '', insurer: x.insurer, kind: x.kind, premium: dtNum_(x.premium), sum: dtNum_(x.sum_insured), start: dtYmd_(x.start_on), renew: dtYmd_(x.renew_on), pct: dtNum_(x.commission_pct), commission: Ledger.r2(dtNum_(x.premium) * dtNum_(x.commission_pct) / 100), due: x.status === 'active' && dtDay_(x.renew_on) <= soon, status: x.status, note: x.note || '' }; }).sort(function (a, b) { return a.renew.localeCompare(b.renew); }); }
/** lend.home: loans given by bucket, with totals; the policy register. */
function apiLendHome_(p, user) {
  dtLendOn_(user); var loans = Store.find('fin.borrowing', function (b) { return b.company_id === user.companyId && b.side === 'given' && b.status === 'active'; }).map(dtLendState_).sort(function (a, b) { return b.dpd - a.dpd || b.overdue - a.overdue; }), buckets = {};
  ['current', 'd30', 'd60', 'd90', 'd90p'].forEach(function (k) { var l = loans.filter(function (x) { return x.bucket === k; }); buckets[k] = { loans: l.length, overdue: Ledger.r2(l.reduce(function (s, x) { return s + x.overdue; }, 0)) }; });
  return { loans: loans, buckets: buckets, policies: dtLendPolicies_(user), customers: dtIndCustomers_(user), renewDays: Number(dtSetting_(user, 'loan.renew_days', '30')) || 30,
    can: { note: user.can('ops.collection_note.create'), collect: user.can('fin.borrowing_txn.create'), policies: user.can('ops.policy.create') } };
}
/** lend.loan {id}: the loan's state, its unpaid instalments and every note. */
function apiLendLoan_(p, user) {
  dtLendOn_(user); var b = dtBorRow_(p.id, user); if (b.side !== 'given') throw new DtError('invalid', 'Not a loan given');
  var r = dtLendState_(b); r.dues = Store.find('fin.borrowing_due', function (d) { return d.borrowing_id === b.id && d.status === 'due'; }).sort(function (x, y) { return dtDay_(x.due_date) - dtDay_(y.due_date); }).map(function (d) { return { on: dtYmd_(d.due_date), principal: dtNum_(d.principal), interest: dtNum_(d.interest) }; });
  r.notes = Store.find('ops.collection_note', function (n) { return n.borrowing_id === b.id; }).sort(function (x, y) { return new Date(y.created_at) - new Date(x.created_at); }).map(function (n) { return { kind: n.kind, note: n.note || '', on: n.promise_on ? dtYmd_(n.promise_on) : '', amount: dtNum_(n.promise_amount), status: n.promise_status || '', by: (Store.get('mdm.user', n.created_by) || {}).display_name || '', at: new Date(n.created_at).toISOString() }; });
  r.draft = (typeof dtBorTxns_ === 'function' ? dtBorTxns_(b.id) : []).some(function (t) { return t.status === 'draft'; });
  return r;
}
/** lend.note {id, kind, note, promiseOn, promiseAmount}: a call, visit or promise to pay; a new promise replaces an open one. */
function apiLendNote_(p, user) {
  dtLendOn_(user); var b = dtBorRow_(p.id, user); if (b.side !== 'given') throw new DtError('invalid', 'Not a loan given');
  if (['call', 'visit', 'promise', 'other'].indexOf(p.kind) < 0) throw new DtError('invalid', 'invalid', [{ field: 'kind', message: 'Pick one' }]);
  var on = '', amt = '';
  if (p.kind === 'promise') { on = dtDateIn_(p.promiseOn); amt = dtPrNo_(p.promiseAmount); if (!on || on === 'bad' || on < dtDay_()) throw new DtError('invalid', 'invalid', [{ field: 'promiseOn', message: 'Today or later' }]); if (!(amt > 0)) throw new DtError('invalid', 'invalid', [{ field: 'promiseAmount', message: 'Enter the amount promised' }]); }
  else if (!String(p.note || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'note', message: 'Write what happened' }]);
  Tx.run('collection_note', user, function (tx) {
    if (p.kind === 'promise') Store.find('ops.collection_note', function (n) { return n.borrowing_id === b.id && n.kind === 'promise' && n.promise_status === 'open'; }).forEach(function (n) { tx.update('ops.collection_note', n.id, { promise_status: 'broken' }); });
    tx.insert('ops.collection_note', { borrowing_id: b.id, kind: p.kind, note: String(p.note || '').trim(), promise_on: on || '', promise_amount: amt === '' ? '' : Ledger.r2(amt), promise_status: p.kind === 'promise' ? 'open' : '' });
  });
  return apiLendLoan_({ id: b.id }, user);
}
/** lend.collect {id, date, principal, interest, reference}: money collected, as a draft repayment entry of the loan (Accounts posts it). */
function apiLendCollect_(p, user) {
  dtLendOn_(user); var b = dtBorRow_(p.id, user); if (b.side !== 'given') throw new DtError('invalid', 'Not a loan given');
  apiBorTxnSave_({ loanId: b.id, kind: 'repayment', date: p.date || dtYmd_(dtDay_()), principal: p.principal, interest: p.interest, reference: p.reference, note: 'Collected' }, user);
  return apiLendLoan_({ id: b.id }, user);
}
/** lend.policySave {id, version, no, partyId, insurer, kind, premium, sum, start, renew, pct, note, renewedTo, status}: a policy; renewing makes the next one and marks this renewed. */
function apiLendPolicySave_(p, user) {
  dtLendOn_(user); var x = p.id ? Store.get('ops.policy', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!String(p.no || '').trim()) errs.push({ field: 'no', message: 'Enter the policy number' }); if (!String(p.insurer || '').trim()) errs.push({ field: 'insurer', message: 'Name the insurer' });
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the policyholder' });
  if (['life', 'health', 'motor', 'property', 'other'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
  if (!(dtPrNo_(p.premium) > 0)) errs.push({ field: 'premium', message: 'Enter the premium' });
  var a = dtDateIn_(p.start), r = dtDateIn_(p.renew); if (!a || a === 'bad') errs.push({ field: 'start', message: 'Pick a date' }); if (!r || r === 'bad' || (a && a !== 'bad' && r <= a)) errs.push({ field: 'renew', message: 'After the start' });
  var no = String(p.no || '').trim(); if (no && Store.find('ops.policy', function (q) { return q.company_id === user.companyId && String(q.insurer).toLowerCase() === String(p.insurer).trim().toLowerCase() && dtNameIs_(q.policy_no, no) && q.id !== (x && x.id); }).length) errs.push({ field: 'no', message: 'This policy is in the register already' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { policy_no: no, holder_party_id: p.partyId, insurer: String(p.insurer).trim(), kind: p.kind, premium: Ledger.r2(dtPrNo_(p.premium)), sum_insured: p.sum ? Ledger.r2(dtPrNo_(p.sum)) : '', start_on: a, renew_on: r, commission_pct: p.pct ? dtPrNo_(p.pct) : '', note: String(p.note || '').trim(), status: ['renewed', 'lapsed'].indexOf(p.status) >= 0 ? p.status : 'active' };
  var from = p.renewOf ? Store.get('ops.policy', p.renewOf) : null;
  Tx.run(x ? 'policy_edit' : 'policy_create', user, function (tx) { if (x) tx.update('ops.policy', x.id, row, p.version); else { var id = tx.insert('ops.policy', row).id; if (from && from.company_id === user.companyId) tx.update('ops.policy', from.id, { status: 'renewed', renewed_to_id: id }); } });
  return apiLendHome_({}, user);
}
/** Nightly: promises whose day has passed with no money posted since are broken; policies falling due are told once to their keepers. */
function dtLendNightly_(user) {
  if (user.modules.LOAN === false || !Config.has('ops.collection_note')) return 'off';
  var today = dtDay_(), broken = 0, told = 0, days = Number(dtSetting_(user, 'loan.renew_days', '30')) || 30, soon = new Date(today.getTime() + days * 864e5);
  Tx.run('lending_nightly', user, function (tx) {
    Store.find('ops.collection_note', function (n) { return n.company_id === user.companyId && n.kind === 'promise' && n.promise_status === 'open' && n.promise_on && dtDay_(n.promise_on) < today; }).forEach(function (n) {
      var paid = Store.find('fin.borrowing_txn', function (t) { return t.borrowing_id === n.borrowing_id && t.kind === 'repayment' && t.status === 'posted' && dtDay_(t.txn_date) >= dtDay_(n.created_at) && dtDay_(t.txn_date) <= dtDay_(n.promise_on); }).reduce(function (s, t) { return s + dtNum_(t.principal) + dtNum_(t.interest); }, 0);
      tx.update('ops.collection_note', n.id, { promise_status: paid + 0.004 >= dtNum_(n.promise_amount) ? 'kept' : 'broken' }); if (paid + 0.004 < dtNum_(n.promise_amount)) broken++;
    });
    var who = dtUsersWith_(user, 'ops.policy.edit');
    Store.find('ops.policy', function (x) { return x.company_id === user.companyId && x.status === 'active' && dtDay_(x.renew_on) <= soon && (!x.reminded_on || dtYmd_(x.reminded_on) !== dtYmd_(x.renew_on)); }).forEach(function (x) {
      who.forEach(function (u) { dtNotify_(tx, u.id, 'Policy ' + x.policy_no + ' (' + x.insurer + ') of ' + (dtParty_(x.holder_party_id).name || '') + ' renews on ' + dtYmd_(x.renew_on), 'collections'); });
      tx.update('ops.policy', x.id, { reminded_on: x.renew_on }); told++;
    });
  });
  return broken + ' promises broken, ' + told + ' renewals told';
}
