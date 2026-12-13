/**
 * Drop 21.17: property and rent (module PRP). Properties (ours or an owner's) with kind and area; listings for sale or rent, and the
 * deal with its brokerage billed as a draft order; leases (tenant, rent, yearly increase %, deposit, due day) billed each month on the
 * due day as a draft order (the nightly step `rent`, or Bill the rent due now), each month once; maintenance requests.
 */
var PROPERTY_ACTIONS = {
  'prp.home': { p: 'ops.property.view', fn: function (p, u) { return apiPrpHome_(p, u); } },
  'prp.save': { any: ['ops.property.create', 'ops.property.edit'], fn: function (p, u) { return apiPrpSave_(p, u); } },
  'prp.list': { any: ['ops.listing.create', 'ops.listing.edit'], fn: function (p, u) { return apiPrpListing_(p, u); } },
  'prp.deal': { p: 'ops.listing.edit', fn: function (p, u) { return apiPrpDeal_(p, u); } },
  'prp.lease': { any: ['ops.lease.create', 'ops.lease.edit'], fn: function (p, u) { return apiPrpLease_(p, u); } },
  'prp.billDue': { p: 'ops.lease_bill.create', fn: function (p, u) { return apiPrpBillDue_(p, u); } },
  'prp.fix': { any: ['ops.maintenance.create', 'ops.maintenance.edit'], fn: function (p, u) { return apiPrpFix_(p, u); } }
};
dtIndRegister_(PROPERTY_ACTIONS);
function dtPrpOn_(user) { dtIndOn_(user, 'PRP', 'ops.property'); }
/** The rent for a month: the first year's rent, raised by the increase % at each full year from the start. */
function dtPrpRent_(l, period) { var s = dtDay_(l.start_on), y = Number(period.slice(0, 4)), m = Number(period.slice(5, 7)), years = Math.floor(((y - s.getFullYear()) * 12 + (m - 1 - s.getMonth())) / 12); return Ledger.r2(dtNum_(l.rent) * Math.pow(1 + dtNum_(l.increase_pct) / 100, Math.max(0, years))); }
/** Months of a lease due by a day and not billed: from its start's month, each on its due day, to its end. */
function dtPrpDue_(l, upto) {
  var out = [], s = dtDay_(l.start_on), e = l.end_on ? dtDay_(l.end_on) : null, done = {}; Store.find('ops.lease_bill', function (b) { return b.lease_id === l.id; }).forEach(function (b) { done[b.period] = 1; });
  for (var d = new Date(s.getFullYear(), s.getMonth(), 1); d <= upto; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), due = new Date(d.getFullYear(), d.getMonth(), Math.min(dtNum_(l.due_day) || 1, last)), per = dtYmd_(d).slice(0, 7);
    if (due < s) due = s;   // the first month is billed from the day the lease starts
    if (due > upto || (e && d > e) || done[per]) continue;
    out.push({ period: per, amount: dtPrpRent_(l, per) });
  }
  return out;
}
function dtPrpBill_(user, l, upto) {
  var due = dtPrpDue_(l, upto), pr = Store.get('ops.property', l.property_id) || {};
  due.forEach(function (x) { var o = dtIndOrder_(user, l.tenant_party_id, [{ item_id: l.service_item_id, qty: 1, amount: x.amount }], l.lease_no + ' rent ' + x.period + ' ' + (pr.name || ''));
    Tx.run('rent_bill', user, function (tx) { tx.insert('ops.lease_bill', { lease_id: l.id, period: x.period, amount: x.amount, sales_order_id: o.id }); }); x.orderNo = o.no; });
  return due;
}
function apiPrpHome_(p, user) {
  dtPrpOn_(user); var co = user.companyId;
  var props = Store.find('ops.property', function (x) { return x.company_id === co; }).map(function (x) { return { id: x.id, version: x.version, name: x.name, kind: x.kind, ownerId: x.owner_party_id || '', owner: x.owner_party_id ? dtParty_(x.owner_party_id).name || '' : '', address: x.address || '', area: dtNum_(x.area_sqft) || '', status: x.status }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }), byP = {};
  props.forEach(function (x) { byP[x.id] = x; });
  var leases = Store.find('ops.lease', function (l) { return l.company_id === co; }).map(function (l) { var bills = Store.find('ops.lease_bill', function (b) { return b.lease_id === l.id; }).sort(function (a, b) { return String(b.period).localeCompare(String(a.period)); }); return { id: l.id, version: l.version, no: l.lease_no, propertyId: l.property_id, property: (byP[l.property_id] || {}).name || '', partyId: l.tenant_party_id, tenant: dtParty_(l.tenant_party_id).name || '', start: dtYmd_(l.start_on), end: l.end_on ? dtYmd_(l.end_on) : '', rent: dtNum_(l.rent), now: dtPrpRent_(l, dtYmd_(dtDay_()).slice(0, 7)), increase: dtNum_(l.increase_pct), deposit: dtNum_(l.deposit), dueDay: dtNum_(l.due_day), serviceItemId: l.service_item_id, lastBilled: bills[0] ? bills[0].period : '', toBill: l.status === 'active' ? dtPrpDue_(l, dtDay_()).length : 0, status: l.status }; });
  return { properties: props, leases: leases,
    listings: Store.find('ops.listing', function (x) { return x.company_id === co; }).map(function (x) { return { id: x.id, version: x.version, propertyId: x.property_id, property: (byP[x.property_id] || {}).name || '', purpose: x.purpose, price: dtNum_(x.price), deal: x.deal_party_id ? dtParty_(x.deal_party_id).name || '' : '', dealValue: dtNum_(x.deal_value), brokerage: dtNum_(x.brokerage), orderNo: x.brokerage_order_id ? (Store.get('sales.sales_order', x.brokerage_order_id) || {}).so_no || '' : '', status: x.status }; }),
    fixes: Store.find('ops.maintenance', function (x) { return x.company_id === co && (p.all || x.status === 'open'); }).map(function (x) { return { id: x.id, version: x.version, property: (byP[x.property_id] || {}).name || '', issue: x.issue, on: dtYmd_(x.raised_on), cost: dtNum_(x.cost), status: x.status }; }),
    customers: dtIndCustomers_(user), parties: Store.find('mdm.party', function (x) { return x.company_id === co && x.status !== 'inactive'; }).map(function (x) { return { id: x.id, name: x.name }; }), services: dtIndItems_(user, 'service'),
    can: { edit: user.can('ops.property.create'), list: user.can('ops.listing.create'), lease: user.can('ops.lease.create'), bill: user.can('ops.lease_bill.create'), fix: user.can('ops.maintenance.create') } };
}
/** prp.save {id, version, name, kind, ownerId, address, area, status}. */
function apiPrpSave_(p, user) {
  dtPrpOn_(user); var x = p.id ? Store.get('ops.property', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' }); if (['flat', 'house', 'shop', 'office', 'land', 'warehouse', 'other'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
  if (p.ownerId && !Store.get('mdm.party', p.ownerId)) errs.push({ field: 'ownerId', message: 'Pick the owner' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim(), kind: p.kind, owner_party_id: p.ownerId || '', address: String(p.address || '').trim(), area_sqft: p.area ? dtPrNo_(p.area) : '', status: ['sold', 'inactive'].indexOf(p.status) >= 0 ? p.status : 'active' };
  Tx.run(x ? 'property_edit' : 'property_create', user, function (tx) { if (x) tx.update('ops.property', x.id, row, p.version); else tx.insert('ops.property', row); });
  return apiPrpHome_({}, user);
}
/** prp.list {id, version, propertyId, purpose, price, status}: a listing; one open listing a property. */
function apiPrpListing_(p, user) {
  dtPrpOn_(user); var x = p.id ? Store.get('ops.listing', p.id) : null, pr = Store.get('ops.property', p.propertyId || (x && x.property_id)), errs = [];
  if (!pr || pr.company_id !== user.companyId) errs.push({ field: 'propertyId', message: 'Pick the property' });
  if (['sale', 'rent'].indexOf(p.purpose) < 0) errs.push({ field: 'purpose', message: 'Pick one' }); if (!(dtPrNo_(p.price) > 0)) errs.push({ field: 'price', message: 'Enter the price' });
  if (!x && pr && Store.find('ops.listing', function (l) { return l.property_id === pr.id && l.status === 'open'; }).length) errs.push({ field: 'propertyId', message: 'This property is listed already' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { property_id: pr.id, purpose: p.purpose, price: Ledger.r2(dtPrNo_(p.price)), status: p.status === 'withdrawn' ? 'withdrawn' : (x ? x.status : 'open') };
  Tx.run(x ? 'listing_edit' : 'listing_create', user, function (tx) { if (x) tx.update('ops.listing', x.id, row, p.version); else tx.insert('ops.listing', row); });
  return apiPrpHome_({}, user);
}
/** prp.deal {id, partyId, value, on, brokerage, serviceItemId}: the listing is taken; a brokerage is billed to that party as a draft order. */
function apiPrpDeal_(p, user) {
  dtPrpOn_(user); var x = Store.get('ops.listing', p.id); if (!x || x.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); if (x.status !== 'open') throw new DtError('invalid', 'This listing is ' + dtWordOf_(x.status));
  var errs = []; if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick who took it (a customer)' }); if (!(dtPrNo_(p.value) > 0)) errs.push({ field: 'value', message: 'Enter the deal value' });
  var br = p.brokerage === '' || p.brokerage == null ? 0 : dtPrNo_(p.brokerage), sv = br > 0 ? Store.get('mdm.item', p.serviceItemId) : null; if (!(br >= 0)) errs.push({ field: 'brokerage', message: 'Enter the brokerage, or 0' }); if (br > 0 && (!sv || sv.kind !== 'service')) errs.push({ field: 'serviceItemId', message: 'Pick the service the brokerage is billed as' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var pr = Store.get('ops.property', x.property_id), o = br > 0 ? dtIndOrder_(user, p.partyId, [{ item_id: sv.id, qty: 1, amount: Ledger.r2(br) }], 'Brokerage ' + (pr.name || '')) : null;
  Tx.run('listing_deal', user, function (tx) { tx.update('ops.listing', x.id, { deal_party_id: p.partyId, deal_on: p.on ? dtDateIn_(p.on) : dtDay_(), deal_value: Ledger.r2(dtPrNo_(p.value)), brokerage: Ledger.r2(br), brokerage_order_id: o ? o.id : '', status: 'deal' }); if (x.purpose === 'sale' && !pr.owner_party_id) tx.update('ops.property', pr.id, { status: 'sold' }); });
  var out = apiPrpHome_({}, user); if (o) out.order = o; return out;
}
/** prp.lease {id, version, propertyId, partyId, start, end, rent, increase, deposit, dueDay, serviceItemId, status}: one active lease a property. */
function apiPrpLease_(p, user) {
  dtPrpOn_(user); var x = p.id ? Store.get('ops.lease', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  var pr = Store.get('ops.property', p.propertyId); if (!pr || pr.company_id !== user.companyId) errs.push({ field: 'propertyId', message: 'Pick the property' });
  else if (Store.find('ops.lease', function (l) { return l.property_id === pr.id && l.status === 'active' && l.id !== (x && x.id); }).length && p.status !== 'ended') errs.push({ field: 'propertyId', message: 'This property is let already' });
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the tenant (a customer)' });
  var a = dtDateIn_(p.start), b = p.end ? dtDateIn_(p.end) : ''; if (!a || a === 'bad') errs.push({ field: 'start', message: 'Pick a date' }); if (b === 'bad' || (b && a && a !== 'bad' && b <= a)) errs.push({ field: 'end', message: 'After the start' });
  if (!(dtPrNo_(p.rent) > 0)) errs.push({ field: 'rent', message: 'Enter the rent' });
  var dd = Math.round(dtPrNo_(p.dueDay || 1)); if (!(dd >= 1 && dd <= 28)) errs.push({ field: 'dueDay', message: '1 to 28' });
  var sv = Store.get('mdm.item', p.serviceItemId); if (!sv || sv.kind !== 'service') errs.push({ field: 'serviceItemId', message: 'Pick the service the rent is billed as' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { property_id: pr.id, tenant_party_id: p.partyId, start_on: a, end_on: b || '', rent: Ledger.r2(dtPrNo_(p.rent)), increase_pct: p.increase ? dtPrNo_(p.increase) : '', deposit: p.deposit ? Ledger.r2(dtPrNo_(p.deposit)) : '', due_day: dd, service_item_id: sv.id, status: p.status === 'ended' ? 'ended' : 'active' };
  Tx.run(x ? 'lease_edit' : 'lease_create', user, function (tx) { if (x) tx.update('ops.lease', x.id, row, p.version); else tx.insert('ops.lease', Object.assign(row, { lease_no: Numbers.next(tx, user, 'lease') })); });
  return apiPrpHome_({}, user);
}
/** prp.billDue {id}: a lease's months due by today billed now (as the night would). */
function apiPrpBillDue_(p, user) { dtPrpOn_(user); var l = Store.get('ops.lease', p.id); if (!l || l.company_id !== user.companyId || l.status !== 'active') throw new DtError('invalid', 'Pick an active lease'); var made = dtPrpBill_(user, l, dtDay_()); if (!made.length) throw new DtError('invalid', 'No rent is due yet'); var out = apiPrpHome_({}, user); out.made = made; return out; }
/** prp.fix {id, version, propertyId, issue, done, cost, note}: a maintenance request; marked done with its cost. */
function apiPrpFix_(p, user) {
  dtPrpOn_(user); var x = p.id ? Store.get('ops.maintenance', p.id) : null;
  if (x) { if (x.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); Tx.run('maintenance_done', user, function (tx) { tx.update('ops.maintenance', x.id, { status: 'done', done_on: dtDay_(), cost: p.cost ? Ledger.r2(dtPrNo_(p.cost)) : '', note: String(p.note || '').trim() }, p.version); }); return apiPrpHome_({}, user); }
  var pr = Store.get('ops.property', p.propertyId); if (!pr || pr.company_id !== user.companyId) throw new DtError('invalid', 'invalid', [{ field: 'propertyId', message: 'Pick the property' }]);
  if (!String(p.issue || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'issue', message: 'Say what needs doing' }]);
  var l = Store.find('ops.lease', function (q) { return q.property_id === pr.id && q.status === 'active'; })[0];
  Tx.run('maintenance', user, function (tx) { tx.insert('ops.maintenance', { property_id: pr.id, lease_id: l ? l.id : '', issue: String(p.issue).trim(), raised_on: dtDay_(), status: 'open' }); });
  return apiPrpHome_({}, user);
}
/** Nightly: every active lease's rent due by today is billed, each month once; whoever keeps leases is told how many. */
function dtPrpNightly_(user) {
  if (user.modules.PRP === false || !Config.has('ops.lease')) return 'off';
  var n = 0; Store.find('ops.lease', function (l) { return l.company_id === user.companyId && l.status === 'active'; }).forEach(function (l) { n += dtPrpBill_(user, l, dtDay_()).length; });
  if (n) Tx.run('rent_told', user, function (tx) { dtUsersWith_(user, 'ops.lease.edit').forEach(function (u) { dtNotify_(tx, u.id, n + ' rent orders made today: confirm and bill them', 'properties'); }); });
  return n + ' rent orders';
}
