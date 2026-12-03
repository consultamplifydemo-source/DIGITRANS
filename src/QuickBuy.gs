/**
 * Drop 23. Spot and emergency purchases (design work/drop23/spot-emergency-design.md).
 * One document, purchase.quick_purchase with purchase.quick_purchase_line, raised by any employee: a spot purchase is approved
 * before buying; an emergency purchase is raised during or after the event and confirmed later, its bill due within
 * `quick.bill_hours`. The store records every one and who holds the goods; Accounts repays the buyer or pays the shop.
 * Constants and functions only: Apps Script loads the files in name order (tests/sim/loadorder.js).
 * This file so far: the action map and quick.list (task 1 of the plan); the rest of the actions come with the next tasks.
 */
var QUICK_ACTIONS = {
  'quick.list': { p: 'purchase.quick_purchase.view', fn: function (p, u) { return apiQuickList_(p, u); } }
};
/** One row of a list. */
function dtQuickOut_(r) {
  return { id: r.id, qp_no: r.qp_no, kind: r.kind, status: r.status, buyer_user_id: r.buyer_user_id, buyer: dtUserName_(r.buyer_user_id),
    entered_by: r.entered_by || '', approver_user_id: r.approver_user_id, approver: dtUserName_(r.approver_user_id), purpose_kind: r.purpose_kind, reason: r.reason || '',
    vehicle: r.vehicle || '', est_amount: dtNum_(r.est_amount), amount: dtNum_(r.amount), paid_by: r.paid_by || '', late: dtBool_(r.late), blocked: dtBool_(r.blocked),
    bill_no: r.bill_no || '', shop_name: r.shop_name || '', review_due: r.review_due ? dtYmd_(r.review_due) : '', created_at: r.created_at };
}
/**
 * quick.list {mine?, status?, kind?}: the rows the person may see. Their own (as buyer, or entered by them), those they are the
 * approver of, for the store (`purchase.quick_purchase.store`) those waiting for the store entry (bought), for Accounts
 * (`purchase.quick_purchase.account`) those waiting for the bill to be dealt with (stored). Holders of `purchase.quick_purchase.approve`
 * (Purchase head, owner, General Manager) see all. `mine` keeps only the person's own. Newest first, at most 500.
 */
function apiQuickList_(p, user) {
  p = p || {};
  var all = !p.mine && user.can('purchase.quick_purchase.approve'), store = !p.mine && user.can('purchase.quick_purchase.store'), acct = !p.mine && user.can('purchase.quick_purchase.account');
  var rows = Store.find('purchase.quick_purchase', function (r) {
    if (r.company_id !== user.companyId || r.deleted_at) return false;
    if (p.status && r.status !== p.status) return false;
    if (p.kind && r.kind !== p.kind) return false;
    if (all) return true;
    if (r.buyer_user_id === user.id || r.entered_by === user.id) return true;
    if (p.mine) return false;
    return r.approver_user_id === user.id || (store && r.status === 'bought') || (acct && r.status === 'stored');
  });
  rows.sort(function (a, b) { return String(b.qp_no).localeCompare(String(a.qp_no)); });
  return { rows: rows.slice(0, 500).map(dtQuickOut_) };
}
