/**
 * Drop 21.3: fleet and trips (module FLT). Vehicles, own or hired, with the days their insurance, permit, fitness, pollution
 * certificate and road tax run out (reminded `fleet.remind_days` ahead); trips (vehicle, driver, from and to, odometer, customer,
 * freight); trip expenses paid as draft payment vouchers on `ledger.vehicle_running`; a finished trip's freight billed as a draft
 * order; km a litre from finished trips and the fuel put in on them.
 */
var FLEET_ACTIONS = {
  'flt.home': { p: 'ops.trip.view', fn: function (p, u) { return apiFltHome_(p, u); } },
  'flt.vehicleSave': { any: ['ops.vehicle.create', 'ops.vehicle.edit'], fn: function (p, u) { return apiFltVehicleSave_(p, u); } },
  'flt.tripSave': { any: ['ops.trip.create', 'ops.trip.edit'], fn: function (p, u) { return apiFltTripSave_(p, u); } },
  'flt.get': { p: 'ops.trip.view', fn: function (p, u) { return apiFltGet_(p, u); } },
  'flt.end': { p: 'ops.trip.edit', fn: function (p, u) { return apiFltEnd_(p, u); } },
  'flt.expense': { p: 'ops.trip_expense.create', fn: function (p, u) { return apiFltExpense_(p, u); } },
  'flt.bill': { p: 'ops.trip.bill', fn: function (p, u) { return apiFltBill_(p, u); } },
  'flt.cancel': { p: 'ops.trip.edit', fn: function (p, u) { return apiFltCancel_(p, u); } }
};
var INDUSTRY_ACTIONS = (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS) || {};   // files load in name order on Apps Script
Object.keys(FLEET_ACTIONS).forEach(function (k) { INDUSTRY_ACTIONS[k] = FLEET_ACTIONS[k]; });
var FLT_DOCS_ = [['insurance_until', 'insurance'], ['permit_until', 'permit'], ['fitness_until', 'fitness'], ['puc_until', 'puc'], ['tax_until', 'road_tax']];
function dtFltOn_(user) { dtIndOn_(user, 'FLT', 'ops.trip'); }
function dtFltOdoLast_(vehicleId, notTrip) { return Store.find('ops.trip', function (t) { return t.vehicle_id === vehicleId && t.id !== notTrip && t.status !== 'cancelled'; }).reduce(function (m, t) { return Math.max(m, dtNum_(t.odo_end), dtNum_(t.odo_start)); }, 0); }
/** Each vehicle with its last odometer reading, km a litre and documents running out within the reminder days. */
function dtFltVehicles_(user) {
  var days = Number(Config.setting(user.companyId, 'fleet.remind_days', 15) || 15), soon = new Date(dtDay_().getTime() + days * 864e5), trips = Store.find('ops.trip', function (t) { return t.company_id === user.companyId && t.status !== 'cancelled'; }), fuel = {};
  Store.find('ops.trip_expense', function (x) { return x.company_id === user.companyId && x.kind === 'fuel'; }).forEach(function (x) { fuel[x.trip_id] = (fuel[x.trip_id] || 0) + dtNum_(x.litres); });
  return Store.find('ops.vehicle', function (v) { return v.company_id === user.companyId; }).map(function (v) {
    var mine = trips.filter(function (t) { return t.vehicle_id === v.id; }), done = mine.filter(function (t) { return t.status !== 'open' && dtNum_(t.odo_end) > dtNum_(t.odo_start) && dtNum_(t.odo_start) > 0; });
    var km = done.reduce(function (s, t) { return s + dtNum_(t.odo_end) - dtNum_(t.odo_start); }, 0), lt = done.reduce(function (s, t) { return s + (fuel[t.id] || 0); }, 0);
    var due = FLT_DOCS_.filter(function (d) { return v[d[0]] && dtDay_(v[d[0]]) <= soon; }).map(function (d) { return { doc: d[1], on: dtYmd_(v[d[0]]), past: dtDay_(v[d[0]]) < dtDay_() }; });
    var out = { id: v.id, version: v.version, regNo: v.reg_no, name: v.name || '', ownership: v.ownership, ownerPartyId: v.owner_party_id || '', owner: v.owner_party_id ? dtParty_(v.owner_party_id).name || '' : '', status: v.status, odo: dtFltOdoLast_(v.id), km: Math.round(km), litres: Ledger.r2(lt), kmpl: lt > 0 ? Math.round(km / lt * 10) / 10 : null, due: due, onTrip: mine.some(function (t) { return t.status === 'open'; }) };
    FLT_DOCS_.forEach(function (d) { out[d[1]] = v[d[0]] ? dtYmd_(v[d[0]]) : ''; }); return out;
  }).sort(function (a, b) { return a.regNo.localeCompare(b.regNo); });
}
function dtFltTripRow_(t, vs) {
  var v = vs[t.vehicle_id] || Store.get('ops.vehicle', t.vehicle_id) || {}, e = t.driver_employee_id ? Store.get('mdm.employee', t.driver_employee_id) : null;
  return { id: t.id, version: t.version, no: t.trip_no, vehicleId: t.vehicle_id, vehicle: v.reg_no || v.regNo || '', driverId: t.driver_employee_id || '', driver: e ? dtEmpName_(e) : (t.driver_name || ''), driverName: t.driver_name || '', partyId: t.customer_party_id || '', customer: t.customer_party_id ? dtParty_(t.customer_party_id).name || '' : '',
    from: t.from_place, to: t.to_place, startOn: dtYmd_(t.start_on), endOn: t.end_on ? dtYmd_(t.end_on) : '', odoStart: t.odo_start === '' || t.odo_start == null ? '' : dtNum_(t.odo_start), odoEnd: t.odo_end === '' || t.odo_end == null ? '' : dtNum_(t.odo_end),
    km: dtNum_(t.odo_end) > dtNum_(t.odo_start) && dtNum_(t.odo_start) > 0 ? dtNum_(t.odo_end) - dtNum_(t.odo_start) : null, freight: dtNum_(t.freight_amount), freightItemId: t.freight_item_id || '', orderNo: t.sales_order_id ? (Store.get('sales.sales_order', t.sales_order_id) || {}).so_no || '' : '', note: t.note || '', status: t.status };
}
/** flt.home {all}: vehicles and trips (open and done, or every trip with all), and the pickers. */
function apiFltHome_(p, user) {
  dtFltOn_(user); var vehicles = dtFltVehicles_(user), vs = {}; vehicles.forEach(function (v) { vs[v.id] = v; });
  var trips = Store.find('ops.trip', function (t) { return t.company_id === user.companyId && (p.all || ['open', 'done'].indexOf(t.status) >= 0); }).map(function (t) { return dtFltTripRow_(t, vs); }).sort(function (a, b) { return b.startOn.localeCompare(a.startOn) || b.no.localeCompare(a.no); });
  return { vehicles: vehicles, trips: trips, customers: dtIndCustomers_(user), parties: Store.find('mdm.party', function (x) { return x.company_id === user.companyId && x.status !== 'inactive'; }).map(function (x) { return { id: x.id, name: x.name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    services: dtIndItems_(user, 'service'), drivers: Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && dtActiveEmp_(e); }).map(function (e) { return { id: e.id, name: dtEmpName_(e) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    banks: Store.find('mdm.bank_account', function (b) { return b.company_id === user.companyId && b.status !== 'stopped'; }).map(function (b) { return { id: b.id, name: (Store.get('mdm.ledger', b.ledger_id) || {}).name || b.bank_name || '', cash: b.account_kind === 'cash' }; }),
    remindDays: Number(Config.setting(user.companyId, 'fleet.remind_days', 15) || 15),
    can: { vehicles: user.can('ops.vehicle.create'), trips: user.can('ops.trip.create'), expense: user.can('ops.trip_expense.create'), bill: user.can('ops.trip.bill') } };
}
/** flt.vehicleSave {id, version, regNo, name, ownership, ownerPartyId, insurance, permit, fitness, puc, road_tax, status}. */
function apiFltVehicleSave_(p, user) {
  dtFltOn_(user); var x = p.id ? Store.get('ops.vehicle', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  var reg = String(p.regNo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (reg.length < 4) errs.push({ field: 'regNo', message: 'Enter the registration number' });
  else if (Store.find('ops.vehicle', function (v) { return v.company_id === user.companyId && v.reg_no === reg && v.id !== (x && x.id); }).length) errs.push({ field: 'regNo', message: reg + ' is already in the list' });
  if (['own', 'hired'].indexOf(p.ownership) < 0) errs.push({ field: 'ownership', message: 'Pick one' });
  if (p.ownership === 'hired' && !Store.get('mdm.party', p.ownerPartyId)) errs.push({ field: 'ownerPartyId', message: 'Pick the owner' });
  var row = { reg_no: reg, name: String(p.name || '').trim(), ownership: p.ownership, owner_party_id: p.ownership === 'hired' ? p.ownerPartyId : '', status: p.status === 'inactive' ? 'inactive' : 'active' };
  FLT_DOCS_.forEach(function (d) { var v = p[d[1]] ? dtDateIn_(p[d[1]]) : ''; if (v === 'bad') errs.push({ field: d[1], message: 'Pick a date' }); else row[d[0]] = v || ''; });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run(x ? 'vehicle_edit' : 'vehicle_create', user, function (tx) { if (x) tx.update('ops.vehicle', x.id, row, p.version); else tx.insert('ops.vehicle', row); });
  return apiFltHome_({}, user);
}
/** flt.tripSave {id, version, vehicleId, driverId, driverName, partyId, from, to, startOn, odoStart, freight, freightItemId, note}: a trip under way. */
function apiFltTripSave_(p, user) {
  dtFltOn_(user); var x = p.id ? Store.get('ops.trip', p.id) : null, errs = []; if (p.id && (!x || x.company_id !== user.companyId)) throw new DtError('not_found', 'Not found');
  if (x && x.status !== 'open') throw new DtError('invalid', 'Only a trip under way can be changed');
  var v = Store.get('ops.vehicle', p.vehicleId), d = p.driverId ? Store.get('mdm.employee', p.driverId) : null, a = dtDateIn_(p.startOn);
  if (!v || v.company_id !== user.companyId || v.status !== 'active') errs.push({ field: 'vehicleId', message: 'Pick the vehicle' });
  else if (Store.find('ops.trip', function (t) { return t.vehicle_id === v.id && t.status === 'open' && t.id !== (x && x.id); }).length) errs.push({ field: 'vehicleId', message: v.reg_no + ' is on another trip: finish it first' });
  if (p.driverId && (!d || !dtActiveEmp_(d))) errs.push({ field: 'driverId', message: 'Pick the driver' });
  if (d && Store.find('ops.trip', function (t) { return t.driver_employee_id === d.id && t.status === 'open' && t.id !== (x && x.id); }).length) errs.push({ field: 'driverId', message: dtEmpName_(d) + ' is driving on another trip' });
  if (!p.driverId && !String(p.driverName || '').trim()) errs.push({ field: 'driverId', message: 'Pick the driver, or type a name' });
  ['from', 'to'].forEach(function (k) { if (!String(p[k] || '').trim()) errs.push({ field: k, message: 'msg.required' }); });
  if (!a || a === 'bad' || a > dtDay_()) errs.push({ field: 'startOn', message: 'Pick the day it started, up to today' });
  var odo = p.odoStart === '' || p.odoStart == null ? '' : dtPrNo_(p.odoStart), last = v ? dtFltOdoLast_(v.id, x && x.id) : 0;
  if (odo !== '' && !(odo >= 0)) errs.push({ field: 'odoStart', message: 'Enter the reading' });
  else if (odo !== '' && odo < last) errs.push({ field: 'odoStart', message: 'The odometer read ' + last + ' at the end of the last trip' });
  else if (odo === '' && v && v.ownership === 'own') errs.push({ field: 'odoStart', message: 'Enter the odometer reading' });
  var fr = p.freight === '' || p.freight == null ? 0 : dtPrNo_(p.freight); if (!(fr >= 0)) errs.push({ field: 'freight', message: 'Enter the freight, or leave it blank' });
  if (p.partyId && !dtCustomerByParty_(p.partyId)) errs.push({ field: 'partyId', message: 'Pick a customer' });
  if (fr > 0 && !p.partyId) errs.push({ field: 'partyId', message: 'Pick the customer billed' });
  var sv = fr > 0 ? Store.get('mdm.item', p.freightItemId) : null; if (fr > 0 && (!sv || sv.kind !== 'service')) errs.push({ field: 'freightItemId', message: 'Pick the service billed' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var row = { vehicle_id: v.id, driver_employee_id: d ? d.id : '', driver_name: d ? '' : String(p.driverName).trim(), customer_party_id: p.partyId || '', from_place: String(p.from).trim(), to_place: String(p.to).trim(), start_on: a, odo_start: odo, freight_amount: fr ? Ledger.r2(fr) : '', freight_item_id: sv ? sv.id : '', note: String(p.note || '').trim() };
  var id = x ? x.id : null;
  Tx.run(x ? 'trip_edit' : 'trip_create', user, function (tx) { if (x) tx.update('ops.trip', x.id, row, p.version); else id = tx.insert('ops.trip', Object.assign(row, { trip_no: Numbers.next(tx, user, 'trip'), status: 'open' })).id; });
  return apiFltGet_({ id: id }, user);
}
/** flt.get {id}: the trip with its expenses. */
function apiFltGet_(p, user) {
  dtFltOn_(user); var t = Store.get('ops.trip', p.id); if (!t || t.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  var ex = Store.find('ops.trip_expense', function (x) { return x.trip_id === t.id; }).map(function (x) { var vo = x.voucher_id ? Store.get('fin.voucher', x.voucher_id) : null; return { id: x.id, kind: x.kind, amount: dtNum_(x.amount), litres: x.litres === '' || x.litres == null ? '' : dtNum_(x.litres), note: x.note || '', voucherNo: vo ? vo.voucher_no || '' : '', voucherStatus: vo ? vo.status : '' }; });
  var row = dtFltTripRow_(t, {}), litres = ex.filter(function (x) { return x.kind === 'fuel'; }).reduce(function (s, x) { return s + dtNum_(x.litres); }, 0);
  return { trip: row, expenses: ex, spent: Ledger.r2(ex.reduce(function (s, x) { return s + x.amount; }, 0)), litres: Ledger.r2(litres), kmpl: row.km && litres > 0 ? Math.round(row.km / litres * 10) / 10 : null };
}
/** flt.end {id, version, endOn, odoEnd}: the trip is done. */
function apiFltEnd_(p, user) {
  dtFltOn_(user); var t = Store.get('ops.trip', p.id); if (!t || t.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); if (t.status !== 'open') throw new DtError('invalid', 'This trip is not under way');
  var b = dtDateIn_(p.endOn), errs = [], odo = p.odoEnd === '' || p.odoEnd == null ? '' : dtPrNo_(p.odoEnd);
  if (!b || b === 'bad' || b > dtDay_() || b < dtDay_(t.start_on)) errs.push({ field: 'endOn', message: 'Pick the day it ended: not before it started, up to today' });
  if (t.odo_start !== '' && t.odo_start != null && !(odo > dtNum_(t.odo_start))) errs.push({ field: 'odoEnd', message: 'Enter the reading: more than ' + dtNum_(t.odo_start) + ' at the start' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  Tx.run('trip_end', user, function (tx) { tx.update('ops.trip', t.id, { end_on: b, odo_end: odo, status: 'done' }, p.version); });
  return apiFltGet_({ id: t.id }, user);
}
/** flt.expense {tripId, kind, amount, litres, bankAccountId, note}: paid for the trip; a draft payment voucher that Accounts posts. */
function apiFltExpense_(p, user) {
  dtFltOn_(user); var t = Store.get('ops.trip', p.tripId); if (!t || t.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); if (['open', 'done', 'billed'].indexOf(t.status) < 0) throw new DtError('invalid', 'This trip is cancelled');
  var errs = [], amt = dtPrNo_(p.amount), lt = p.litres === '' || p.litres == null ? '' : dtPrNo_(p.litres), bank = Store.get('mdm.bank_account', p.bankAccountId);
  if (['fuel', 'toll', 'driver_allowance', 'loading', 'repair', 'other'].indexOf(p.kind) < 0) errs.push({ field: 'kind', message: 'Pick one' });
  if (!(amt > 0)) errs.push({ field: 'amount', message: 'Enter the amount' });
  if (p.kind === 'fuel' && !(lt > 0)) errs.push({ field: 'litres', message: 'Enter the litres' });
  if (!bank || bank.company_id !== user.companyId) errs.push({ field: 'bankAccountId', message: 'Pick where it was paid from' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var v = Store.get('ops.vehicle', t.vehicle_id) || {}, vo = apiVoucherSave_({ kind: 'payment', voucher_date: dtYmd_(dtDay_()), narration: t.trip_no + ' ' + (v.reg_no || '') + ': ' + p.kind.replace(/_/g, ' ') + (p.note ? ' (' + String(p.note).trim() + ')' : ''), bank_account_id: bank.id, lines: [{ ledger_id: dtPayLedger_(user, 'ledger.vehicle_running'), amount: Ledger.r2(amt) }] }, user);
  var vid = (vo && (vo.voucher || vo).id) || '';
  Tx.run('trip_expense', user, function (tx) { tx.insert('ops.trip_expense', { trip_id: t.id, kind: p.kind, amount: Ledger.r2(amt), litres: p.kind === 'fuel' ? lt : '', bank_account_id: bank.id, voucher_id: vid, note: String(p.note || '').trim() }); });
  return apiFltGet_({ id: t.id }, user);
}
/** flt.bill {id}: a finished trip's freight as a draft order to its customer; once. */
function apiFltBill_(p, user) {
  dtFltOn_(user); var t = Store.get('ops.trip', p.id); if (!t || t.company_id !== user.companyId) throw new DtError('not_found', 'Not found');
  if (t.status !== 'done') throw new DtError('invalid', t.status === 'billed' ? 'This trip is billed already' : 'Finish the trip first');
  if (!(dtNum_(t.freight_amount) > 0) || !t.customer_party_id) throw new DtError('invalid', 'This trip has no freight to bill');
  var v = Store.get('ops.vehicle', t.vehicle_id) || {}, o = dtIndOrder_(user, t.customer_party_id, [{ item_id: t.freight_item_id, qty: 1, amount: dtNum_(t.freight_amount) }], t.trip_no + ' ' + (v.reg_no || '') + ' ' + t.from_place + '-' + t.to_place);
  Tx.run('trip_bill', user, function (tx) { tx.update('ops.trip', t.id, { sales_order_id: o.id, status: 'billed' }); });
  var out = apiFltGet_({ id: t.id }, user); out.order = o; return out;
}
/** flt.cancel {id, version, reason}: a trip under way with nothing paid. */
function apiFltCancel_(p, user) {
  dtFltOn_(user); var t = Store.get('ops.trip', p.id); if (!t || t.company_id !== user.companyId) throw new DtError('not_found', 'Not found'); if (t.status !== 'open') throw new DtError('invalid', 'Only a trip under way can be cancelled');
  if (Store.find('ops.trip_expense', function (x) { return x.trip_id === t.id; }).length) throw new DtError('invalid', 'Money was paid for this trip: finish it instead');
  if (!String(p.reason || '').trim()) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why' }]);
  Tx.run('trip_cancel', user, function (tx) { tx.update('ops.trip', t.id, { cancel_reason: String(p.reason).trim(), status: 'cancelled' }, p.version); });
  return apiFltGet_({ id: t.id }, user);
}
/** Nightly: a vehicle's document running out within the reminder days is told once to the people who keep the vehicles. */
function dtFltNightly_(user) {
  if (user.modules.FLT === false || !Config.has('ops.vehicle')) return 'off';
  var days = Number(Config.setting(user.companyId, 'fleet.remind_days', 15) || 15), soon = new Date(dtDay_().getTime() + days * 864e5), told = 0, who = dtUsersWith_(user, 'ops.vehicle.edit');
  Tx.run('fleet_remind', user, function (tx) {
    Store.find('ops.vehicle', function (v) { return v.company_id === user.companyId && v.status === 'active'; }).forEach(function (v) {
      var w = typeof v.warned === 'string' ? (function () { try { return JSON.parse(v.warned || '{}'); } catch (e) { return {}; } })() : Object.assign({}, v.warned || {}), changed = false;
      FLT_DOCS_.forEach(function (d) { if (!v[d[0]]) return; var on = dtYmd_(v[d[0]]); if (dtDay_(v[d[0]]) > soon || w[d[1]] === on) return;
        who.forEach(function (u) { dtNotify_(tx, u.id, v.reg_no + ': ' + d[1].replace(/_/g, ' ') + ' runs out on ' + on, 'fleet'); }); w[d[1]] = on; changed = true; told++; });
      if (changed) tx.update('ops.vehicle', v.id, { warned: w });
    });
  });
  return told + ' reminders';
}
