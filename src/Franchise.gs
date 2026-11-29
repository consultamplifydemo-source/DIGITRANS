/**
 * Drop 21.13: franchise network (module FRN). Franchisees (a customer party) with their agreement: territory, royalty % of the
 * sales they report, a fixed monthly fee, from and to. Each month's sales are reported (once a month), the royalty worked out
 * (sales × % + the fixed fee) and billed as a draft order. Goods supplied to them are ordinary sales orders.
 */
var FRANCHISE_ACTIONS = {
  'frn.home': { p: 'ops.franchise.view', fn: function (p, u) { return apiFrnHome_(p, u); } },
  'frn.save': { any: ['ops.franchise.create', 'ops.franchise.edit'], fn: function (p, u) { return apiFrnSave_(p, u); } },
  'frn.report': { p: 'ops.franchise_report.create', fn: function (p, u) { return apiFrnReport_(p, u); } },
  'frn.bill': { p: 'ops.franchise_report.create', fn: function (p, u) { return apiFrnBill_(p, u); } }
};
dtIndRegister_(FRANCHISE_ACTIONS);
function dtFrnOn_(user) { dtIndOn_(user, 'FRN', 'ops.franchise'); }
function dtFrnRow_(f) { var reps = Store.find('ops.franchise_report', function (r) { return r.franchise_id === f.id; }).sort(function (a, b) { return String(b.period).localeCompare(String(a.period)); }); return { id: f.id, version: f.version, partyId: f.party_id, name: dtParty_(f.party_id).name || '', territory: f.territory || '', pct: dtNum_(f.royalty_pct), fixed: dtNum_(f.fixed_fee), serviceItemId: f.service_item_id, from: dtYmd_(f.from_on), to: f.to_on ? dtYmd_(f.to_on) : '', status: f.status, reports: reps.map(function (r) { return { id: r.id, period: r.period, sales: dtNum_(r.sales_amount), royalty: dtNum_(r.royalty), fixed: dtNum_(r.fixed_fee), amount: dtNum_(r.amount), orderNo: r.sales_order_id ? (Store.get('sales.sales_order', r.sales_order_id) || {}).so_no || '' : '', note: r.note || '' }; }), billedYear: Ledger.r2(reps.filter(function (r) { return r.sales_order_id; }).reduce(function (s, r) { return s + dtNum_(r.amount); }, 0)) }; }
/** frn.home: franchisees with their reports, the month to report and the pickers. */
function apiFrnHome_(p, user) {
  dtFrnOn_(user); var last = new Date(dtDay_().getFullYear(), dtDay_().getMonth() - 1, 1);
  return { franchisees: Store.find('ops.franchise', function (f) { return f.company_id === user.companyId; }).map(dtFrnRow_).sort(function (a, b) { return a.name.localeCompare(b.name); }), period: dtYmd_(last).slice(0, 7), customers: dtIndCustomers_(user), services: dtIndItems_(user, 'service'),
    can: { edit: user.can('ops.franchise.create'), report: user.can('ops.franchise_report.create') } };
}
/** frn.save {id, version, partyId, territory, pct, fixed, serviceItemId, from, to, status}. */
function apiFrnSave_(p, user) {
  dtFrnOn_(user); var x = p.id ? Store.get('ops.franchise', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!x && !dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the franchisee: add them as a customer first' });
  else if (!x && Store.find('ops.franchise', function (f) { return f.company_id === user.companyId && f.party_id === p.partyId; }).length) errs.push({ field: 'partyId', message: 'Already a franchisee' });
  var pct = p.pct === '' || p.pct == null ? 0 : dtPrNo_(p.pct), fx = p.fixed === '' || p.fixed == null ? 0 : dtPrNo_(p.fixed);
  if (!(pct >= 0 && pct <= 50)) errs.push({ field: 'pct', message: '0 to 50 %' }); if (!(fx >= 0)) errs.push({ field: 'fixed', message: 'Enter the fee, or 0' }); if (!pct && !fx) errs.push({ field: 'pct', message: 'A royalty %, a fixed fee or both' });
  var sv = Store.get('mdm.item', p.serviceItemId); if (!sv || sv.kind !== 'service') errs.push({ field: 'serviceItemId', message: 'Pick the service the royalty is billed as' });
  var a = dtDateIn_(p.from), b = p.to ? dtDateIn_(p.to) : ''; if (!a || a === 'bad') errs.push({ field: 'from', message: 'Pick a date' }); if (b === 'bad' || (b && a && a !== 'bad' && b < a)) errs.push({ field: 'to', message: 'On or after the start' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { territory: String(p.territory || '').trim(), royalty_pct: pct, fixed_fee: Ledger.r2(fx), service_item_id: sv.id, from_on: a, to_on: b || '', status: p.status === 'ended' ? 'ended' : 'active' };
  Tx.run(x ? 'franchise_edit' : 'franchise_create', user, function (tx) { if (x) tx.update('ops.franchise', x.id, row, p.version); else tx.insert('ops.franchise', Object.assign(row, { party_id: p.partyId })); });
  return apiFrnHome_({}, user);
}
/** frn.report {id, period, sales, note}: the month's sales they report; the royalty worked out. Once a month (a month not yet billed may be reported again). */
function apiFrnReport_(p, user) {
  dtFrnOn_(user); var f = Store.get('ops.franchise', p.id); if (!f || f.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (!/^\d{4}-\d{2}$/.test(String(p.period || ''))) throw new DtError('invalid', 'invalid', [{ field: 'period', message: 'Pick the month' }]);
  var y = Number(p.period.slice(0, 4)), m = Number(p.period.slice(5, 7)), start = new Date(y, m - 1, 1), end = new Date(y, m, 0);
  if (end >= dtDay_()) throw new DtError('invalid', 'invalid', [{ field: 'period', message: 'Report a month once it is over' }]);
  if (end < dtDay_(f.from_on) || (f.to_on && start > dtDay_(f.to_on))) throw new DtError('invalid', 'invalid', [{ field: 'period', message: 'Outside the agreement' }]);
  var sales = dtPrNo_(p.sales); if (!(sales >= 0)) throw new DtError('invalid', 'invalid', [{ field: 'sales', message: 'Enter their sales before GST' }]);
  var old = Store.find('ops.franchise_report', function (r) { return r.franchise_id === f.id && r.period === p.period; })[0]; if (old && old.sales_order_id) throw new DtError('invalid', 'That month is billed already');
  var roy = Ledger.r2(sales * dtNum_(f.royalty_pct) / 100), row = { sales_amount: Ledger.r2(sales), royalty: roy, fixed_fee: dtNum_(f.fixed_fee), amount: Ledger.r2(roy + dtNum_(f.fixed_fee)), note: String(p.note || '').trim() };
  Tx.run('franchise_report', user, function (tx) { if (old) tx.update('ops.franchise_report', old.id, row); else tx.insert('ops.franchise_report', Object.assign(row, { franchise_id: f.id, period: p.period })); });
  return dtFrnRow_(Store.get('ops.franchise', f.id));
}
/** frn.bill {id (report)}: the month's royalty and fee as a draft order to the franchisee, once. */
function apiFrnBill_(p, user) {
  dtFrnOn_(user); var r = Store.get('ops.franchise_report', p.id); if (!r || r.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (r.sales_order_id) throw new DtError('invalid', 'That month is billed already'); if (!(dtNum_(r.amount) > 0)) throw new DtError('invalid', 'Nothing to bill for that month');
  var f = Store.get('ops.franchise', r.franchise_id), o = dtIndOrder_(user, f.party_id, [{ item_id: f.service_item_id, qty: 1, amount: dtNum_(r.amount) }], 'Royalty ' + r.period);
  Tx.run('franchise_bill', user, function (tx) { tx.update('ops.franchise_report', r.id, { sales_order_id: o.id }); });
  var out = dtFrnRow_(f); out.order = o; return out;
}
