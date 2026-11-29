/**
 * Drop 21.7: appointments (module APT). Providers with their days and hours; services with how long they take and a price;
 * free slots (every 15 minutes inside the hours, not over another appointment of that provider); booking; arrived, done (the
 * service billed as a draft order), did not come or cancelled. The page offers a WhatsApp reminder with the day and time.
 */
var APPT_ACTIONS = {
  'apt.home': { p: 'ops.appointment.view', fn: function (p, u) { return apiAptHome_(p, u); } },
  'apt.providerSave': { any: ['ops.provider.create', 'ops.provider.edit'], fn: function (p, u) { return apiAptProviderSave_(p, u); } },
  'apt.serviceSave': { any: ['ops.appt_service.create', 'ops.appt_service.edit'], fn: function (p, u) { return apiAptServiceSave_(p, u); } },
  'apt.slots': { p: 'ops.appointment.view', fn: function (p, u) { return apiAptSlots_(p, u); } },
  'apt.book': { p: 'ops.appointment.create', fn: function (p, u) { return apiAptBook_(p, u); } },
  'apt.move': { p: 'ops.appointment.edit', fn: function (p, u) { return apiAptMove_(p, u); } }
};
var INDUSTRY_ACTIONS = (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS) || {};   // files load in name order on Apps Script
Object.keys(APPT_ACTIONS).forEach(function (k) { INDUSTRY_ACTIONS[k] = APPT_ACTIONS[k]; });
var APT_DAYS_ = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
function dtAptOn_(user) { dtIndOn_(user, 'APT', 'ops.appointment'); }
function dtAptMin_(hm) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || '')); return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null; }
function dtAptHm_(n) { return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); }
function dtAptRow_(a) { var pv = Store.get('ops.provider', a.provider_id) || {}, sv = Store.get('ops.appt_service', a.service_id) || {}, it = Store.get('mdm.item', sv.item_id) || {}; return { id: a.id, version: a.version, no: a.appt_no, providerId: a.provider_id, provider: pv.name || '', serviceId: a.service_id, service: it.name || '', partyId: a.customer_party_id, customer: dtParty_(a.customer_party_id).name || '', phone: a.phone || '', on: dtYmd_(a.appt_on), at: a.start_time, minutes: dtNum_(a.minutes), price: dtNum_(a.price), orderNo: a.sales_order_id ? (Store.get('sales.sales_order', a.sales_order_id) || {}).so_no || '' : '', note: a.note || '', status: a.status }; }
/** apt.home {on}: the day's appointments by time, providers, services. */
function apiAptHome_(p, user) {
  dtAptOn_(user); var on = p.on && dtDateIn_(p.on) !== 'bad' ? dtYmd_(dtDateIn_(p.on)) : dtYmd_(dtDay_());
  var day = Store.find('ops.appointment', function (a) { return a.company_id === user.companyId && dtYmd_(a.appt_on) === on && (p.all || a.status !== 'cancelled'); }).map(dtAptRow_).sort(function (a, b) { return a.at.localeCompare(b.at) || a.provider.localeCompare(b.provider); });
  return { on: on, appointments: day, company: (dtCompanyNow_() || {}).legal_name || '',
    providers: Store.find('ops.provider', function (x) { return x.company_id === user.companyId; }).map(function (x) { return { id: x.id, version: x.version, name: x.name, employeeId: x.employee_id || '', days: String(x.days || '').split(',').filter(Boolean), start: x.start_time, end: x.end_time, status: x.status }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    services: Store.find('ops.appt_service', function (x) { return x.company_id === user.companyId; }).map(function (x) { return { id: x.id, version: x.version, itemId: x.item_id, name: (Store.get('mdm.item', x.item_id) || {}).name || '', minutes: dtNum_(x.minutes), price: dtNum_(x.price), status: x.status }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    items: dtIndItems_(user, 'service'), customers: dtIndCustomers_(user), employees: Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e); }).map(function (e) { return { id: e.id, name: dtEmpName_(e) }; }),
    can: { setup: user.can('ops.provider.create'), book: user.can('ops.appointment.create'), move: user.can('ops.appointment.edit') } };
}
/** apt.providerSave {id, version, name, employeeId, days: ['mon', …], start, end, status}. */
function apiAptProviderSave_(p, user) {
  dtAptOn_(user); var x = p.id ? Store.get('ops.provider', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (!String(p.name || '').trim()) errs.push({ field: 'name', message: 'msg.required' });
  var days = (p.days || []).filter(function (d) { return APT_DAYS_.indexOf(d) >= 0; }); if (!days.length) errs.push({ field: 'days', message: 'Pick the days worked' });
  var a = dtAptMin_(p.start), b = dtAptMin_(p.end); if (a == null) errs.push({ field: 'start', message: 'HH:MM' }); if (b == null || (a != null && b <= a)) errs.push({ field: 'end', message: 'After the start' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { name: String(p.name).trim(), employee_id: p.employeeId || '', days: APT_DAYS_.filter(function (d) { return days.indexOf(d) >= 0; }).join(','), start_time: dtAptHm_(a), end_time: dtAptHm_(b), status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'provider_edit' : 'provider_create', user, function (tx) { if (x) tx.update('ops.provider', x.id, row, p.version); else tx.insert('ops.provider', row); });
  return apiAptHome_({}, user);
}
/** apt.serviceSave {id, version, itemId, minutes, price, status}. */
function apiAptServiceSave_(p, user) {
  dtAptOn_(user); var x = p.id ? Store.get('ops.appt_service', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  var it = Store.get('mdm.item', p.itemId); if (!it || it.kind !== 'service') errs.push({ field: 'itemId', message: 'Pick the service' });
  else if (Store.find('ops.appt_service', function (s) { return s.company_id === user.companyId && s.item_id === it.id && s.id !== (x && x.id); }).length) errs.push({ field: 'itemId', message: it.name + ' is there already' });
  var m = Math.round(dtPrNo_(p.minutes)); if (!(m >= 5 && m <= 600)) errs.push({ field: 'minutes', message: '5 to 600 minutes' });
  if (!(dtPrNo_(p.price) >= 0)) errs.push({ field: 'price', message: 'Enter the price' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { item_id: it.id, minutes: m, price: Ledger.r2(dtPrNo_(p.price)), status: p.status === 'inactive' ? 'inactive' : 'active' };
  Tx.run(x ? 'appt_service_edit' : 'appt_service_create', user, function (tx) { if (x) tx.update('ops.appt_service', x.id, row, p.version); else tx.insert('ops.appt_service', row); });
  return apiAptHome_({}, user);
}
function dtAptBusy_(providerId, on, notId) { return Store.find('ops.appointment', function (a) { return a.provider_id === providerId && dtYmd_(a.appt_on) === on && a.id !== notId && ['cancelled', 'no_show'].indexOf(a.status) < 0; }).map(function (a) { var s = dtAptMin_(a.start_time); return [s, s + dtNum_(a.minutes)]; }); }
/** Free starts for a provider and service on a day: every 15 minutes inside the hours, not over another appointment; past times today left out. */
function dtAptFree_(pv, sv, on, notId) {
  var d = dtDateIn_(on); if (!d || d === 'bad' || String(pv.days || '').split(',').indexOf(APT_DAYS_[d.getDay()]) < 0) return [];
  var a = dtAptMin_(pv.start_time), b = dtAptMin_(pv.end_time), len = dtNum_(sv.minutes), busy = dtAptBusy_(pv.id, on, notId), out = [], now = dtYmd_(dtDay_()) === on ? (function () { var n = typeof dtAttNow_ === 'function' ? dtAttNow_() : new Date(), s = Utilities.formatDate(n, 'Asia/Kolkata', 'HH:mm'); return dtAptMin_(s); })() : -1;
  for (var t = a; t + len <= b; t += 15) if (t > now && !busy.some(function (x) { return t < x[1] && x[0] < t + len; })) out.push(dtAptHm_(t));
  return out;
}
function apiAptSlots_(p, user) { dtAptOn_(user); var pv = Store.get('ops.provider', p.providerId), sv = Store.get('ops.appt_service', p.serviceId); if (!pv || !sv) throw new DtError('invalid', 'Pick who and what'); return { slots: dtAptFree_(pv, sv, p.on, p.id) }; }
/** apt.book {id, version, providerId, serviceId, partyId, phone, on, at, note}: a slot that is still free. */
function apiAptBook_(p, user) {
  dtAptOn_(user); var x = p.id ? Store.get('ops.appointment', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId || x.status !== 'booked')) throw new DtError('invalid', 'Only a booked appointment can be changed');
  var pv = Store.get('ops.provider', p.providerId), sv = Store.get('ops.appt_service', p.serviceId);
  if (!pv || pv.company_id !== user.companyId || pv.status !== 'active') errs.push({ field: 'providerId', message: 'Pick who' });
  if (!sv || sv.company_id !== user.companyId || sv.status !== 'active') errs.push({ field: 'serviceId', message: 'Pick the service' });
  if (!dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick the customer' });
  var d = dtDateIn_(p.on); if (!d || d === 'bad' || d < dtDay_()) errs.push({ field: 'on', message: 'Today or later' });
  if (!errs.length && dtAptFree_(pv, sv, dtYmd_(d), x && x.id).indexOf(p.at) < 0) errs.push({ field: 'at', message: 'That time is not free: pick a slot' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var phone = String(p.phone || '').replace(/[^0-9+]/g, '') || ((dtParty_(p.partyId).phone || '') + '');
  var row = { provider_id: pv.id, service_id: sv.id, customer_party_id: p.partyId, phone: phone, appt_on: d, start_time: p.at, minutes: dtNum_(sv.minutes), price: dtNum_(sv.price), note: String(p.note || '').trim() }, id = x ? x.id : null;
  Tx.run(x ? 'appt_edit' : 'appt_create', user, function (tx) { if (x) tx.update('ops.appointment', x.id, row, p.version); else id = tx.insert('ops.appointment', Object.assign(row, { appt_no: Numbers.next(tx, user, 'appointment'), status: 'booked' })).id; });
  return dtAptRow_(Store.get('ops.appointment', id));
}
/** apt.move {id, version, to: arrived | done | no_show | cancelled, reason}: done bills the service as a draft order. */
function apiAptMove_(p, user) {
  dtAptOn_(user); var a = Store.get('ops.appointment', p.id); if (!a || a.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var from = { arrived: ['booked'], done: ['booked', 'arrived'], no_show: ['booked'], cancelled: ['booked'] }[p.to]; if (!from) throw new DtError('invalid', 'Pick what to do');
  if (from.indexOf(a.status) < 0) throw new DtError('invalid', 'This appointment is ' + a.status.replace('_', ' '));
  if (['arrived', 'done'].indexOf(p.to) >= 0 && dtDay_(a.appt_on) > dtDay_()) throw new DtError('invalid', 'This appointment is on ' + dtYmd_(a.appt_on));
  var ch = { status: p.to }, o = null;
  if (['no_show', 'cancelled'].indexOf(p.to) >= 0) { if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]); ch.cancel_reason = String(p.reason).trim(); }
  if (p.to === 'done' && dtNum_(a.price) > 0) { var sv = Store.get('ops.appt_service', a.service_id); o = dtIndOrder_(user, a.customer_party_id, [{ item_id: sv.item_id, qty: 1, amount: dtNum_(a.price) }], a.appt_no + ' ' + dtYmd_(a.appt_on) + ' ' + a.start_time); ch.sales_order_id = o.id; }
  Tx.run('appt_' + p.to, user, function (tx) { tx.update('ops.appointment', a.id, ch, p.version); });
  var r = dtAptRow_(Store.get('ops.appointment', a.id)); if (o) r.order = o; return r;
}
