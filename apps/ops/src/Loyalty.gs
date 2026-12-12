/**
 * Drop 21.11: membership and loyalty (module LOY). Plans (fee, days valid, a discount %, points earned per ₹100 billed, what a
 * point is worth, how long points last); members (a customer on a plan, the fee billed as a draft order); points earned on bills
 * issued while a member (each bill once), used as a discount on a draft order together with the plan's discount, and lapsed when
 * their days run out (oldest used first). The nightly step `loyalty` earns, lapses and ends memberships.
 */
var LOYALTY_ACTIONS = {
  'loy.home': { p: 'ops.member.view', fn: function (p, u) { return apiLoyHome_(p, u); } },
  'loy.planSave': { any: ['ops.member_plan.create', 'ops.member_plan.edit'], fn: function (p, u) { return apiLoyPlanSave_(p, u); } },
  'loy.join': { p: 'ops.member.create', fn: function (p, u) { return apiLoyJoin_(p, u); } },
  'loy.get': { p: 'ops.member.view', fn: function (p, u) { return apiLoyGet_(p, u); } },
  'loy.sync': { p: 'ops.points_ledger.create', fn: function (p, u) { return apiLoySync_(p, u); } },
  'loy.apply': { p: 'ops.points_ledger.create', fn: function (p, u) { return apiLoyApply_(p, u); } }
};
dtIndRegister_(LOYALTY_ACTIONS);
function dtLoyOn_(user) { dtIndOn_(user, 'LOY', 'ops.member'); }
function dtLoyRows_(memberId) { return Store.find('ops.points_ledger', function (x) { return x.member_id === memberId; }); }
function dtLoyBal_(memberId) { return Ledger.r2(dtLoyRows_(memberId).reduce(function (s, x) { return s + dtNum_(x.points); }, 0)); }
function dtLoyMemberOf_(user, partyId) { var today = dtDay_(); return Store.find('ops.member', function (m) { return m.company_id === user.companyId && m.customer_party_id === partyId && m.status === 'active' && dtDay_(m.to_on) >= today; })[0] || null; }
function dtLoyRow_(m) { var pl = Store.get('ops.member_plan', m.plan_id) || {}, bal = dtLoyBal_(m.id); return { id: m.id, version: m.version, no: m.member_no, partyId: m.customer_party_id, name: dtParty_(m.customer_party_id).name || '', planId: m.plan_id, plan: pl.name || '', from: dtYmd_(m.from_on), to: dtYmd_(m.to_on), points: bal, value: Ledger.r2(bal * dtNum_(pl.point_value)), discount: dtNum_(pl.discount_pct), status: m.status }; }
/** loy.home {q}: plans, members with their points, and the pickers. */
function apiLoyHome_(p, user) {
  dtLoyOn_(user); var q = String(p.q || '').toLowerCase().trim();
  return { plans: Store.find('ops.member_plan', function (x) { return x.company_id === user.companyId; }).map(function (x) { return { id: x.id, version: x.version, name: x.name, fee: dtNum_(x.fee), serviceItemId: x.service_item_id || '', days: dtNum_(x.valid_days), discount: dtNum_(x.discount_pct), per100: dtNum_(x.points_per_100), value: dtNum_(x.point_value), lasts: dtNum_(x.points_valid_days) || '', status: x.status }; }),
    members: Store.find('ops.member', function (m) { return m.company_id === user.companyId && (p.all || m.status === 'active'); }).map(dtLoyRow_).filter(function (r) { return !q || r.name.toLowerCase().indexOf(q) >= 0 || r.no.toLowerCase().indexOf(q) >= 0; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    customers: dtIndCustomers_(user), services: dtIndItems_(user, 'service'), can: { plans: user.can('ops.member_plan.create'), join: user.can('ops.member.create'), points: user.can('ops.points_ledger.create') } };
}
/** loy.planSave {id, version, name, fee, serviceItemId, days, discount, per100, value, lasts, status}. */
function apiLoyPlanSave_(p, user) {
  dtLoyOn_(user); var x = p.id ? Store.get('ops.member_plan', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  var fee = p.fee === '' || p.fee == null ? 0 : dtPrNo_(p.fee); if (!(fee >= 0)) errs.push({ field: 'fee', message: 'Enter the fee, or 0' });
  var sv = p.serviceItemId ? Store.get('mdm.item', p.serviceItemId) : null; if (fee > 0 && (!sv || sv.kind !== 'service')) errs.push({ field: 'serviceItemId', message: 'Pick the service the fee is billed as' });
  var days = Math.round(dtPrNo_(p.days)); if (!(days >= 1 && days <= 3660)) errs.push({ field: 'days', message: '1 to 3660 days' });
  var dis = p.discount === '' || p.discount == null ? 0 : dtPrNo_(p.discount); if (!(dis >= 0 && dis <= 50)) errs.push({ field: 'discount', message: '0 to 50 %' });
  ['per100', 'value', 'lasts'].forEach(function (k) { if (p[k] !== '' && p[k] != null && !(dtPrNo_(p[k]) >= 0)) errs.push({ field: k, message: 'A number, or blank' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var n = function (k) { return p[k] === '' || p[k] == null ? '' : dtPrNo_(p[k]); };
  var row = { name: String(p.name).trim(), fee: Ledger.r2(fee), service_item_id: sv ? sv.id : '', valid_days: days, discount_pct: dis, points_per_100: n('per100'), point_value: n('value'), points_valid_days: p.lasts ? Math.round(dtPrNo_(p.lasts)) : '', status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'plan_edit' : 'plan_create', user, function (tx) { if (x) tx.update('ops.member_plan', x.id, row, p.version); else tx.insert('ops.member_plan', row); });
  return apiLoyHome_({}, user);
}
/** loy.join {partyId, planId, from}: a member from the day for the plan's days; a fee is billed as a draft order. */
function apiLoyJoin_(p, user) {
  dtLoyOn_(user); var pl = Store.get('ops.member_plan', p.planId), errs = [];
  if (!pl || pl.company_id !== user.companyId || pl.status !== 'active') errs.push({ field: 'planId', message: 'Pick the plan' });
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the customer' }); else if (dtLoyMemberOf_(user, p.partyId)) errs.push({ field: 'partyId', message: 'Already a member' });
  var a = p.from ? dtDateIn_(p.from) : dtDay_(); if (a === 'bad') errs.push({ field: 'from', message: 'Pick a date' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var o = dtNum_(pl.fee) > 0 ? dtIndOrder_(user, p.partyId, [{ item_id: pl.service_item_id, qty: 1, amount: dtNum_(pl.fee) }], 'Membership ' + pl.name) : null, id;
  Tx.run('member_join', user, function (tx) { id = tx.insert('ops.member', { member_no: Numbers.next(tx, user, 'membership'), customer_party_id: p.partyId, plan_id: pl.id, from_on: a, to_on: new Date(a.getTime() + (dtNum_(pl.valid_days) - 1) * 864e5), fee_order_id: o ? o.id : '', status: 'active' }).id; });
  var out = apiLoyGet_({ id: id }, user); if (o) out.order = o; return out;
}
/** loy.get {id}: the member, the points entries newest first and what can be used. */
function apiLoyGet_(p, user) {
  dtLoyOn_(user); var m = Store.get('ops.member', p.id); if (!m || m.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var r = dtLoyRow_(m); r.entries = dtLoyRows_(m.id).sort(function (a, b) { return dtDay_(b.entry_on) - dtDay_(a.entry_on); }).map(function (x) { var no = x.invoice_id ? (Store.get('sales.invoice', x.invoice_id) || {}).invoice_no : x.sales_order_id ? (Store.get('sales.sales_order', x.sales_order_id) || {}).so_no : ''; return { kind: x.kind, points: dtNum_(x.points), on: dtYmd_(x.entry_on), expires: x.expires_on ? dtYmd_(x.expires_on) : '', ref: no || '', note: x.note || '' }; });
  r.orders = Store.find('sales.sales_order', function (o) { return o.company_id === user.companyId && o.customer_party_id === m.customer_party_id && o.status === 'draft' && !dtBool_(o.tax_inclusive) && !Store.find('ops.points_ledger', function (x) { return x.sales_order_id === o.id; }).length; }).map(function (o) { return { id: o.id, no: o.so_no, taxable: dtNum_(o.taxable_value) }; });
  return r;
}
/** Earn points on the member's issued bills dated within the membership and not earned on yet; lapse points past their days. */
function dtLoySync_(user, m, tx) {
  var pl = Store.get('ops.member_plan', m.plan_id) || {}, rate = dtNum_(pl.points_per_100), lasts = dtNum_(pl.points_valid_days), today = dtDay_(), rows = dtLoyRows_(m.id), done = {}, earned = 0, lapsed = 0;
  rows.forEach(function (x) { if (x.invoice_id) done[x.invoice_id] = 1; });
  if (rate > 0) Store.find('sales.invoice', function (i) { return i.company_id === user.companyId && i.customer_party_id === m.customer_party_id && i.status === 'issued' && !done[i.id] && dtDay_(i.invoice_date) >= dtDay_(m.from_on) && dtDay_(i.invoice_date) <= dtDay_(m.to_on); }).forEach(function (i) {
    var pts = Math.floor(dtNum_(i.taxable_value) / 100 * rate); if (pts <= 0) return; earned += pts;
    tx.insert('ops.points_ledger', { member_id: m.id, kind: 'earn', points: pts, entry_on: dtDay_(i.invoice_date), expires_on: lasts ? new Date(dtDay_(i.invoice_date).getTime() + lasts * 864e5) : '', invoice_id: i.id });
  });
  // lapse: uses are taken from the oldest earnings first; an earning past its day lapses what is left of it
  var earns = rows.filter(function (x) { return x.kind === 'earn'; }).sort(function (a, b) { return dtDay_(a.entry_on) - dtDay_(b.entry_on); }), left = {};
  earns.forEach(function (e) { left[e.id] = dtNum_(e.points) + rows.filter(function (x) { return x.kind === 'expire' && x.earn_id === e.id; }).reduce(function (s, x) { return s + dtNum_(x.points); }, 0); });
  var used = -rows.filter(function (x) { return x.kind === 'use' || (x.kind === 'adjust' && dtNum_(x.points) < 0); }).reduce(function (s, x) { return s + dtNum_(x.points); }, 0);
  earns.forEach(function (e) { var take = Math.min(left[e.id], used); left[e.id] -= take; used -= take; });
  earns.forEach(function (e) { if (e.expires_on && dtDay_(e.expires_on) < today && left[e.id] > 0.004) { lapsed += left[e.id]; tx.insert('ops.points_ledger', { member_id: m.id, kind: 'expire', points: -Ledger.r2(left[e.id]), entry_on: today, earn_id: e.id }); } });
  if (m.status === 'active' && dtDay_(m.to_on) < today) tx.update('ops.member', m.id, { status: 'expired' });
  return { earned: earned, lapsed: Ledger.r2(lapsed) };
}
/** loy.sync {id}: bring the member's points up to date now. */
function apiLoySync_(p, user) { dtLoyOn_(user); var m = Store.get('ops.member', p.id); if (!m || m.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); var r; Tx.run('points_sync', user, function (tx) { r = dtLoySync_(user, m, tx); }); var out = apiLoyGet_({ id: m.id }, user); out.synced = r; return out; }
/**
 * loy.apply {id, orderId, points}: on a draft order of the member (prices before tax), each line loses the plan's discount % and then
 * its share of the points' value (the last line takes the paisa); the points are used. Once an order. Discount limits apply at confirm.
 */
function apiLoyApply_(p, user) {
  dtLoyOn_(user); var m = Store.get('ops.member', p.id); if (!m || m.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (m.status !== 'active' || dtDay_(m.to_on) < dtDay_()) throw new DtError('invalid', 'The membership has ended');
  var o = Store.get('sales.sales_order', p.orderId), pl = Store.get('ops.member_plan', m.plan_id);
  if (!o || o.customer_party_id !== m.customer_party_id || o.status !== 'draft') throw new DtError('invalid', 'Pick a draft order of this member');
  if (dtBool_(o.tax_inclusive)) throw new DtError('invalid', 'This order has prices with tax included: enter it before tax');
  if (Store.find('ops.points_ledger', function (x) { return x.sales_order_id === o.id; }).length) throw new DtError('invalid', 'Already used on this order');
  var pts = p.points === '' || p.points == null ? 0 : Math.floor(dtPrNo_(p.points)), bal = dtLoyBal_(m.id), pv = dtNum_(pl.point_value);
  if (!(pts >= 0) || pts > bal + 1e-9) throw new DtError('invalid', 'invalid', [{ field: 'points', message: 'Up to ' + bal + ' points' }]);
  var lines = Store.find('sales.so_line', function (l) { return l.sales_order_id === o.id; }).sort(function (a, b) { return dtNum_(a.line_no) - dtNum_(b.line_no); });
  var base = lines.map(function (l) { return Ledger.r2(dtNum_(l.net_rate) * dtNum_(l.qty)); }), dis = dtNum_(pl.discount_pct), after = base.map(function (a) { return Ledger.r2(a * (1 - dis / 100)); }), sum = after.reduce(function (s, a) { return s + a; }, 0);
  var off = Ledger.r2(Math.min(pts * pv, sum - 0.01 * lines.length)); if (pts && !(off > 0)) throw new DtError('invalid', 'These points are worth nothing on this plan');
  if (!dis && !pts) throw new DtError('invalid', 'invalid', [{ field: 'points', message: 'Enter the points to use' }]);
  var given = 0, amounts = after.map(function (a, i) { if (i === after.length - 1) return Ledger.r2(a - (off - given)); var s = Ledger.r2(off * a / sum); given = Ledger.r2(given + s); return Ledger.r2(a - s); });
  apiOrderSave_({ id: o.id, version: o.version, customerId: (dtCustomerByParty_(o.customer_party_id) || {}).id, customer_po_no: o.customer_po_no || '', lines: lines.map(function (l, i) { return { item_id: l.item_id, qty: dtNum_(l.qty), uom: l.uom_code, amount: amounts[i] }; }) }, user);
  Tx.run('points_use', user, function (tx) { tx.insert('ops.points_ledger', { member_id: m.id, kind: 'use', points: -pts, entry_on: dtDay_(), sales_order_id: o.id, note: (dis ? dis + '% member discount' : '') + (pts ? (dis ? ' + ' : '') + pts + ' points = ₹' + off : '') }); });
  var out = apiLoyGet_({ id: m.id }, user); out.order = { id: o.id, no: o.so_no, before: Ledger.r2(base.reduce(function (s, a) { return s + a; }, 0)), after: Ledger.r2(amounts.reduce(function (s, a) { return s + a; }, 0)) }; return out;
}
/** Nightly: every active member's points earned and lapsed; memberships past their day end. */
function dtLoyNightly_(user) {
  if (user.modules.LOY === false || !Config.has('ops.member')) return 'off';
  var e = 0, l = 0; Tx.run('loyalty_nightly', user, function (tx) { Store.find('ops.member', function (m) { return m.company_id === user.companyId && m.status === 'active'; }).forEach(function (m) { var r = dtLoySync_(user, m, tx); e += r.earned; l += r.lapsed; }); });
  return e + ' earned, ' + l + ' lapsed';
}
