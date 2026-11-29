/**
 * Drop 21.2: staff at client sites (module CTR). Client sites, people deployed there with a bill rate a day or a month, and a month's
 * bill for each site from the days on site (attendance at the site's work site, or the days deployed) as a draft order.
 */
var DEPLOY_ACTIONS = {
  'ctr.home': { p: 'ops.deployment.view', fn: function (p, u) { return apiCtrHome_(p, u); } },
  'ctr.siteSave': { any: ['ops.client_site.create', 'ops.client_site.edit'], fn: function (p, u) { return apiCtrSiteSave_(p, u); } },
  'ctr.deploySave': { any: ['ops.deployment.create', 'ops.deployment.edit'], fn: function (p, u) { return apiCtrDeploySave_(p, u); } },
  'ctr.preview': { p: 'ops.deployment_bill.view', fn: function (p, u) { return apiCtrPreview_(p, u); } },
  'ctr.bill': { p: 'ops.deployment_bill.create', fn: function (p, u) { return apiCtrBill_(p, u); } }
};
var INDUSTRY_ACTIONS = (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS) || {};   // files load in name order on Apps Script
Object.keys(DEPLOY_ACTIONS).forEach(function (k) { INDUSTRY_ACTIONS[k] = DEPLOY_ACTIONS[k]; });
function dtCtrOn_(user) { dtIndOn_(user, 'CTR', 'ops.deployment'); }
function dtCtrSites_(user) { return Store.find('ops.client_site', function (x) { return x.company_id === user.companyId; }).map(function (x) { return { id: x.id, version: x.version, partyId: x.customer_party_id, customer: dtParty_(x.customer_party_id).name || '', name: x.name, city: x.city || '', workSiteId: x.work_site_id || '', serviceItemId: x.service_item_id, service: (Store.get('mdm.item', x.service_item_id) || {}).name || '', status: x.status }; }).sort(function (a, b) { return (a.customer + a.name).localeCompare(b.customer + b.name); }); }
function apiCtrHome_(p, user) {
  dtCtrOn_(user); var sites = dtCtrSites_(user), byId = {}; sites.forEach(function (s) { byId[s.id] = s; });
  var deps = Store.find('ops.deployment', function (d) { return d.company_id === user.companyId && (p.all || d.status === 'active'); }).map(function (d) { var e = Store.get('mdm.employee', d.employee_id) || {}, s = byId[d.client_site_id] || {}; return { id: d.id, version: d.version, siteId: d.client_site_id, site: s.name || '', customer: s.customer || '', employeeId: e.id, employee: dtEmpName_(e), role: d.role_title, from: dtYmd_(d.from_on), to: d.to_on ? dtYmd_(d.to_on) : '', basis: d.bill_basis, rate: dtNum_(d.bill_rate), status: d.status }; }).sort(function (a, b) { return (a.customer + a.site + a.employee).localeCompare(b.customer + b.site + b.employee); });
  return { sites: sites, deployments: deps, customers: dtIndCustomers_(user), services: dtIndItems_(user, 'service'), workSites: Store.find('mdm.work_site', function (w) { return w.company_id === user.companyId; }).map(function (w) { return { id: w.id, name: w.name }; }),
    employees: Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e); }).map(function (e) { return { id: e.id, name: dtEmpName_(e) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    period: dtYmd_(dtDay_()).slice(0, 7), can: { sites: user.can('ops.client_site.create'), deploy: user.can('ops.deployment.create'), bill: user.can('ops.deployment_bill.create') } };
}
/** ctr.siteSave {id, version, partyId, name, city, workSiteId, serviceItemId, status}. */
function apiCtrSiteSave_(p, user) {
  dtCtrOn_(user); var x = p.id ? Store.get('ops.client_site', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the client' }); if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  var sv = Store.get('mdm.item', p.serviceItemId); if (!sv || sv.kind !== 'service') errs.push({ field: 'serviceItemId', message: 'Pick the service billed' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { customer_party_id: p.partyId, name: String(p.name).trim().slice(0, 120), city: String(p.city || '').trim(), work_site_id: p.workSiteId || '', service_item_id: sv.id, status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'client_site_edit' : 'client_site_create', user, function (tx) { if (x) tx.update('ops.client_site', x.id, row, p.version); else tx.insert('ops.client_site', row); });
  return apiCtrHome_({}, user);
}
/** ctr.deploySave {id, version, siteId, employeeId, role, from, to, basis, rate, end}: a person on a site; end = the last day. */
function apiCtrDeploySave_(p, user) {
  dtCtrOn_(user); var x = p.id ? Store.get('ops.deployment', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  var site = Store.get('ops.client_site', p.siteId), e = Store.get('mdm.employee', p.employeeId), a = dtDateIn_(p.from), b = p.to ? dtDateIn_(p.to) : '';
  if (!site || site.company_id !== user.companyId) errs.push({ field: 'siteId', message: 'Pick the site' }); if (!e || !dtActiveEmp_(e)) errs.push({ field: 'employeeId', message: 'Pick the person' });
  if (!String(p.role || '').trim()) errs.push({ field: 'role', message: 'msg.required' }); if (!a || a === 'bad') errs.push({ field: 'from', message: 'Pick a date' }); if (b === 'bad' || (b && a && a !== 'bad' && b < a)) errs.push({ field: 'to', message: 'On or after the first day' });
  if (['day', 'month'].indexOf(p.basis) < 0) errs.push({ field: 'basis', message: 'Pick one' }); if (!(dtPrNo_(p.rate) > 0)) errs.push({ field: 'rate', message: 'Enter the bill rate' });
  if (e && a && a !== 'bad' && Store.find('ops.deployment', function (d) { return d.employee_id === e.id && d.id !== (x && x.id) && d.status === 'active' && (!d.to_on || dtDay_(d.to_on) >= a) && (!b || dtDay_(d.from_on) <= b); }).length) errs.push({ field: 'employeeId', message: dtEmpName_(e) + ' is deployed on another site at that time' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { client_site_id: site.id, employee_id: e.id, role_title: String(p.role).trim(), from_on: a, to_on: b || '', bill_basis: p.basis, bill_rate: Ledger.r2(dtPrNo_(p.rate)), status: b && b < dtDay_() ? 'ended' : 'active' };
  Tx.run(x ? 'deployment_edit' : 'deployment_create', user, function (tx) { if (x) tx.update('ops.deployment', x.id, row, p.version); else tx.insert('ops.deployment', row); });
  return apiCtrHome_({}, user);
}
/**
 * The month's bill for one site: each person deployed in it; a day rate × the days present at the site's work site (half days as
 * half), or the days deployed when the site has no work site; a month rate × the share of the month deployed. Days given override.
 */
function dtCtrPlan_(user, site, period, given) {
  var y = Number(period.slice(0, 4)), m = Number(period.slice(5, 7)), from = new Date(y, m - 1, 1), to = new Date(y, m, 0), inMonth = to.getDate();
  var deps = Store.find('ops.deployment', function (d) { return d.client_site_id === site.id && dtDay_(d.from_on) <= to && (!d.to_on || dtDay_(d.to_on) >= from); });
  var lines = deps.map(function (d) {
    var a = dtDay_(d.from_on) > from ? dtDay_(d.from_on) : from, b = d.to_on && dtDay_(d.to_on) < to ? dtDay_(d.to_on) : to, deployed = dtIndDays_(a, b), days = deployed;
    if (site.work_site_id && d.bill_basis === 'day') days = Store.find('hr.attendance', function (x) { var dd = dtDay_(x.attendance_date); return x.employee_id === d.employee_id && x.work_site_id === site.work_site_id && dd >= a && dd <= b && !x.voided_at; }).reduce(function (s, x) { return s + (x.status === 'half_day' ? 0.5 : ['present', 'on_duty'].indexOf(x.status) >= 0 ? 1 : 0); }, 0);
    if (given && given[d.id] !== undefined && given[d.id] !== '') days = dtPrNo_(given[d.id]);
    var amt = d.bill_basis === 'day' ? Ledger.r2(days * dtNum_(d.bill_rate)) : Ledger.r2(dtNum_(d.bill_rate) * Math.min(1, days / inMonth));
    return { deploymentId: d.id, employee: dtEmpName_(Store.get('mdm.employee', d.employee_id)), role: d.role_title, basis: d.bill_basis, rate: dtNum_(d.bill_rate), deployed: deployed, days: days, amount: amt };
  });
  return { lines: lines, amount: Ledger.r2(lines.reduce(function (s, l) { return s + l.amount; }, 0)) };
}
/** ctr.preview {siteId, period, days}: what the month's bill would be, and whether it is made already. */
function apiCtrPreview_(p, user) {
  dtCtrOn_(user); var site = Store.get('ops.client_site', p.siteId); if (!site || site.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (!/^\d{4}-\d{2}$/.test(String(p.period || ''))) throw new DtError('invalid', 'invalid', [{ field: 'period', message: 'Pick the month' }]);
  var made = Store.find('ops.deployment_bill', function (b) { return b.client_site_id === site.id && b.period === p.period; })[0];
  return Object.assign(dtCtrPlan_(user, site, p.period, p.days), { siteId: site.id, period: p.period, made: made ? { amount: dtNum_(made.amount), orderNo: (Store.get('sales.sales_order', made.sales_order_id) || {}).so_no || '' } : null });
}
/** ctr.bill {siteId, period, days}: the month's draft order for the site; once a site and month. */
function apiCtrBill_(p, user) {
  var pv = apiCtrPreview_(p, user); if (pv.made) throw new DtError('invalid', 'This month is billed already: ' + pv.made.orderNo); if (!(pv.amount > 0)) throw new DtError('invalid', 'Nothing to bill for this month');
  var site = Store.get('ops.client_site', p.siteId), o = dtIndOrder_(user, site.customer_party_id, [{ item_id: site.service_item_id, qty: 1, amount: pv.amount }], site.name + ' ' + p.period);
  Tx.run('deployment_bill', user, function (tx) { tx.insert('ops.deployment_bill', { client_site_id: site.id, period: p.period, amount: pv.amount, lines: pv.lines, sales_order_id: o.id }); });
  var out = apiCtrPreview_(p, user); out.order = o; return out;
}
