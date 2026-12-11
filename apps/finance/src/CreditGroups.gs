/**
 * Drop 17.8: shared credit limits (module X10). A credit group (mdm.credit_group) holds one limit for several customers together,
 * such as the companies of one group or the branches of one customer that buy as separate parties; each customer belongs to one
 * group at most (mdm.customer.credit_group_id). An order is checked against the group's limit with everything all its customers owe
 * and have on order (dtCreditCheck_ in Sales.gs), and against the customer's own limit when it has one (0 = only the shared limit).
 * Seen by anyone who sees customers; set by those who set credit limits (mdm.customer.credit.edit).
 */
var CREDIT_GROUP_ACTIONS = {
  'creditgroups.list': { fn: function (p, u) { return apiCreditGroups_(p, u); }, p: 'mdm.customer.view' },
  'creditgroups.save': { fn: function (p, u) { return apiCreditGroupSave_(p, u); }, p: 'mdm.customer.credit.edit' }
};
/** What a customer owes now and has on order not yet billed (with GST), leaving out one order. */
function dtCustExposure_(partyId, exceptOrderId) {
  var open = Store.find('fin.open_item', function (x) { return x.party_id === partyId && x.side === 'receivable' && x.status !== 'settled' && x.status !== 'written_off'; });
  var due = open.reduce(function (s, x) { return s + dtNum_(x.balance); }, 0);
  var unbilled = Store.find('sales.sales_order', function (x) { return x.customer_party_id === partyId && x.id !== exceptOrderId && ['confirmed', 'part_delivered', 'delivered'].indexOf(x.status) >= 0; })
    .reduce(function (s, x) {
      return s + dtOrderLines_(x.id).reduce(function (t, l) { return t + (dtNum_(l.qty) - dtNum_(l.invoiced_qty)) * dtNum_(l.net_rate); }, 0) * (dtNum_(x.taxable_value) ? dtNum_(x.total_value) / dtNum_(x.taxable_value) : 1);
    }, 0);
  return { open: open, due: Ledger.r2(due), unbilled: Ledger.r2(unbilled) };
}
function dtCreditGroupOf_(cust) {
  if (!cust || !cust.credit_group_id || !Config.has('mdm.credit_group')) return null;
  var g = Store.get('mdm.credit_group', cust.credit_group_id); return g && g.status !== 'inactive' && !g.deleted_at ? g : null;
}
function dtCreditGroupMembers_(groupId) { return Store.find('mdm.customer', function (c) { return c.credit_group_id === groupId && !c.deleted_at; }); }
/** The group's exposure: every member's dues and unbilled orders, leaving out one order. */
function dtCreditGroupUsed_(groupId, exceptOrderId) {
  var rows = dtCreditGroupMembers_(groupId).map(function (c) { var e = dtCustExposure_(c.party_id, exceptOrderId); return { c: c, due: e.due, unbilled: e.unbilled }; });
  return { rows: rows, used: Ledger.r2(rows.reduce(function (s, r) { return s + r.due + r.unbilled; }, 0)) };
}
function apiCreditGroups_(p, user) {
  var groups = Config.has('mdm.credit_group') ? Store.find('mdm.credit_group', function (g) { return g.company_id === user.companyId; }) : [];
  var out = groups.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).map(function (g) {
    var u = dtCreditGroupUsed_(g.id, null), lim = dtNum_(g.credit_limit);
    return { id: g.id, version: g.version, name: g.name, limit: lim, status: g.status, note: g.note || '', used: u.used, left: Ledger.r2(lim - u.used),
      members: u.rows.map(function (r) { return { customerId: r.c.id, partyId: r.c.party_id, name: dtParty_(r.c.party_id).name || '', ownLimit: dtNum_(r.c.credit_limit), due: r.due, unbilled: r.unbilled }; }) };
  });
  var customers = Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status !== 'inactive'; })
    .map(function (c) { return { customerId: c.id, partyId: c.party_id, name: dtParty_(c.party_id).name || '', groupId: c.credit_group_id || '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  return { groups: out, customers: customers, canEdit: user.can('mdm.customer.credit.edit') };
}
/** creditgroups.save {id?, version, name, credit_limit, status, note, members: [customerId]}: the group and who is in it. */
function apiCreditGroupSave_(p, user) {
  var errs = [], name = String(p.name || '').trim(), lim = Number(p.credit_limit);
  if (!name) errs.push({ field: 'name', message: 'msg.required' });
  if (p.credit_limit === '' || p.credit_limit == null || isNaN(lim) || lim < 0) errs.push({ field: 'credit_limit', message: 'Enter the shared limit' });
  var g = p.id ? Store.get('mdm.credit_group', p.id) : null; if (p.id && (!g || g.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (name && Store.find('mdm.credit_group', function (x) { return x.company_id === user.companyId && x.id !== (g && g.id) && String(x.name).toLowerCase() === name.toLowerCase(); }).length) errs.push({ field: 'name', message: 'Already exists' });
  var want = {}; (p.members || []).forEach(function (id) { var c = Store.get('mdm.customer', id); if (!c || c.company_id !== user.companyId) errs.push({ field: 'members', message: 'Customer not found' }); else want[id] = c; });
  Object.keys(want).forEach(function (id) { var c = want[id], og = c.credit_group_id && c.credit_group_id !== (g && g.id) ? Store.get('mdm.credit_group', c.credit_group_id) : null; if (og && og.status !== 'inactive') errs.push({ field: 'members', message: (dtParty_(c.party_id).name || '') + ' is already in ' + og.name + ': take it out there first' }); });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var res = {};
  Tx.run('credit_group_save', user, function (tx) {
    var row = { name: name, credit_limit: Ledger.r2(lim), status: p.status === 'inactive' ? 'inactive' : 'active', note: String(p.note || '').trim() };
    g = g ? tx.update('mdm.credit_group', g.id, row, p.version) : tx.insert('mdm.credit_group', row);
    if (p.members) {
      dtCreditGroupMembers_(g.id).forEach(function (c) { if (!want[c.id]) tx.update('mdm.customer', c.id, { credit_group_id: '' }); });
      Object.keys(want).forEach(function (id) { if (want[id].credit_group_id !== g.id) tx.update('mdm.customer', id, { credit_group_id: g.id }); });
    }
    tx.log('mdm.credit_group', g.id, p.id ? 'update' : 'insert', name + ' ₹' + Ledger.r2(lim).toFixed(2) + ' for ' + Object.keys(want).length + ' customers');
    res.id = g.id;
  });
  var out = apiCreditGroups_({}, user); out.saved = res.id; return out;
}
