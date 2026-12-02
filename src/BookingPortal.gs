/**
 * Drop 19.77: the online booking page (design work/drop19/drop1977-design.md). A company shares one link (?book=<token>); customers
 * ask for an appointment (APT) or a stay (RES) without a sign-in. A request goes straight into the register as Provisional and holds
 * its slot until staff confirm or decline it; nobody else gets that time, and every save that places a booking checks inside the lock.
 * If nobody decides, the request moves up the authority levels (jobDispatcher); every level keeps the right; whoever acts first decides.
 * On confirm the customer is matched by mobile, then e-mail; else the company's online walk-in customer; or staff pick or make one.
 * Nothing from the public page creates a party.
 */
var BOOK_PORTAL_ACTIONS = {
  'book.setup': { any: ['ops.appointment.confirm', 'ops.booking.confirm'], fn: function (p, u) { return apiBookSetup_(p, u); } },
  'book.link': { any: ['ops.appointment.confirm', 'ops.booking.confirm'], fn: function (p, u) { return apiBookLink_(p, u); } },
  'book.customerSave': { any: ['ops.appointment.confirm', 'ops.booking.confirm'], fn: function (p, u) { return apiBookCustomerSave_(p, u); } },
  'book.list': { any: ['ops.appointment.confirm', 'ops.booking.confirm'], fn: function (p, u) { return apiBookList_(p, u); } },
  'book.decide': { any: ['ops.appointment.confirm', 'ops.booking.confirm'], fn: function (p, u) { return apiBookDecide_(p, u); } }
};
dtIndRegister_(BOOK_PORTAL_ACTIONS);
var BOOK_CLOSED_ = 'This business is not taking bookings online at present. Please call them.';
/** APT or RES is on (and its table is there). */
function dtBookOn_(user) {
  var apt = user.modules.APT !== false && Config.has('ops.appointment'), res = user.modules.RES !== false && Config.has('ops.booking');
  if (!apt && !res) throw new DtError('module_off', 'msg.module_off');
  return { apt: apt, res: res };
}
/** The company's online walk-in customer (mdm.customer), or null: book.customer, else the counter's walk-in customer. */
function dtBookWalkIn_(user) {
  var ids = [dtSetting_(user, 'book.customer', ''), dtSetting_(user, 'pos.customer', '')];
  for (var i = 0; i < ids.length; i++) { var c = ids[i] && ids[i] !== 'none' ? Store.get('mdm.customer', ids[i]) : null; if (c && c.company_id === user.companyId && c.status !== 'inactive') return c; }
  return null;
}
/** book.setup {} → {online, link, customer: {id, name} | null, customers: [{id, name}], can}. */
function apiBookSetup_(p, user) {
  var on = dtBookOn_(user), c = dtBookWalkIn_(user);
  return { online: dtSetting_(user, 'book.online', 'no') === 'yes', link: !!dtSetting_(user, 'book.link_hash', ''), apt: on.apt, res: on.res,
    customer: c ? { id: c.id, name: dtParty_(c.party_id).name || '' } : null,
    customers: Store.find('mdm.customer', function (x) { return x.company_id === user.companyId && x.status !== 'inactive'; }).map(function (x) { return { id: x.id, name: dtParty_(x.party_id).name || '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    can: true };
}
/** book.link {} → {url}: the company's booking link, replacing any earlier one. */
function apiBookLink_(p, user) {
  dtBookOn_(user); var token = dtRandomToken_();
  dtSettingPut_(user, 'book.link_hash', dtRecHash_(token));
  return { url: dtAppUrl_(user) + '?book=' + token, on: dtSetting_(user, 'book.online', 'no') === 'yes' };
}
/** book.customerSave {customerId}: the customer an online request is booked to when no customer of ours has that mobile or e-mail. */
function apiBookCustomerSave_(p, user) {
  dtBookOn_(user); var c = p.customerId ? Store.get('mdm.customer', p.customerId) : null;
  if (p.customerId && (!c || c.company_id !== user.companyId || c.status === 'inactive')) throw new DtError('invalid', 'invalid', [{ field: 'customerId', message: 'Pick one of our customers' }]);
  dtSettingPut_(user, 'book.customer', c ? c.id : 'none');
  return apiBookSetup_({}, user);
}

// ---------------- the public page: portal.b.* (no sign-in; the link decides the company) ----------------
/** The company of a booking link (portal.b.status: of the request whose status link it is). */
var BOOK_STATUS_LINK_ = ['portal.b.status', 'portal.b.cancel', 'portal.b.move'];   // Drop 19.79: what the customer's status link may do
function dtPortalBookRow_(h) { return h ? Store.find('ops.appointment', function (x) { return x.request_token_hash === h; })[0] || (Config.has('ops.booking') ? Store.find('ops.booking', function (x) { return x.request_token_hash === h; })[0] : null) : null; }
function dtPortalBookCompany_(action, token) {
  var h = token ? dtRecHash_(String(token)) : '';
  if (BOOK_STATUS_LINK_.indexOf(action) >= 0) {
    var r = dtPortalBookRow_(h);
    if (!r) throw new DtError('link', 'This link is not known. Please check it, or call the business.');
    return { company_id: r.company_id, row: r };
  }
  var s = h ? Store.find('cfg.settings', function (x) { return x.key === 'book.link_hash' && x.value === h; })[0] : null;
  if (!s && (action === 'portal.b.slots' || action === 'portal.b.days')) { var own = dtPortalBookRow_(h); if (own) return { company_id: own.company_id, row: own }; }   // changing a time from the status link
  if (!s) throw new DtError('link', 'This booking link has been replaced. Please ask the business for the new one.');
  return { company_id: s.company_id };
}
/** portal.b.home / slots / days / request / status. */
function dtPortalBook_(what, p, sys) {
  if (what === 'status') return dtPortalBookStatus_(p, sys);
  var own = dtPortalBookCompany_('portal.b.' + what, p.token).row || null;
  if (dtSetting_(sys, 'book.online', 'no') !== 'yes') throw new DtError('link', BOOK_CLOSED_);
  var on; try { on = dtBookOn_(sys); } catch (e) { throw new DtError('link', BOOK_CLOSED_); }   // rule 8: never a code on the public page
  if (what === 'home') return dtPortalBookHome_(p, sys, on);
  if (what === 'slots') return dtPortalBookSlots_(p, sys, on, own);
  if (what === 'days') return dtPortalBookDays_(p, sys, on, own);
  if (what === 'request') return dtPortalBookRequest_(p, sys, on);
  if (what === 'cancel' && own) return dtPortalBookCancel_(own, sys, on);
  if (what === 'move' && own) return dtPortalBookMove_(p, own, sys, on);
  throw new DtError('not_found', 'Not found');
}

// ---------------- no overlaps: checked again inside the lock by every save that places a booking ----------------
var BOOK_TAKEN_ = 'That time was just taken: pick another';
/** Inside Tx.run: the provider's time is still free (provisional bookings hold it too); else refused. */
function dtAptGuard_(row, notId) {
  var s = dtAptMin_(row.start_time), e = s + dtNum_(row.minutes), on = dtYmd_(row.appt_on);
  if (dtAptBusy_(row.provider_id, on, notId).some(function (x) { return s < x[1] && x[0] < e; })) throw new DtError('invalid', 'invalid', [{ field: 'at', message: BOOK_TAKEN_ }]);
}
/** Inside Tx.run: the unit's days are still free; else refused. */
function dtResGuard_(unit, from, to, notId) {
  if (dtResHeld_(unit, from, to, notId)) throw new DtError('invalid', 'invalid', [{ field: 'from', message: BOOK_TAKEN_ }]);
}

// ---------------- the public page: what it shows and what it takes ----------------
function dtBookNowStr_() { return Utilities.formatDate(typeof dtAttNow_ === 'function' ? dtAttNow_() : new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm'); }
function dtBookAddDays_(ymd, n) { var d = dtDateIn_(ymd); return dtYmd_(new Date(d.getTime() + n * 864e5 + 3 * 36e5)); }
/** The days a customer may pick: today to today + book.days_ahead. */
function dtBookWindow_(sys) { var today = dtBookNowStr_().slice(0, 10), n = Number(dtSetting_(sys, 'book.days_ahead', '30')) || 30; return { from: today, to: dtBookAddDays_(today, n), days: n }; }
function dtBookInWindow_(sys, ymd) { var w = dtBookWindow_(sys); return /^\d{4}-\d{2}-\d{2}$/.test(String(ymd || '')) && ymd >= w.from && ymd <= w.to; }
/** portal.b.home: the business, what can be booked (names, minutes, prices), the window. Never customers or bookings. */
function dtPortalBookHome_(p, sys, on) {
  var co = dtCompanyNow_() || {}, w = dtBookWindow_(sys), out = { company: co.trade_name || co.legal_name || '', logo: dtLogo_(sys.companyId), colours: dtColours_(sys.companyId), terms: (function (x) { return x === 'none' ? '' : x; })(dtSetting_(sys, 'book.terms', 'none')), daysAhead: w.days, today: w.from, leadMinutes: Number(dtSetting_(sys, 'book.lead_minutes', '60')) || 0, appointments: null, stays: null, countries: dtBookCountries_() };
  if (on.apt) out.appointments = {
    services: Store.find('ops.appt_service', function (x) { return x.company_id === sys.companyId && x.status === 'active'; }).map(function (x) { return { id: x.id, name: (Store.get('mdm.item', x.item_id) || {}).name || '', minutes: dtNum_(x.minutes), price: dtNum_(x.price) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }),
    providers: Store.find('ops.provider', function (x) { return x.company_id === sys.companyId && x.status === 'active'; }).map(function (x) { return { id: x.id, name: x.name, days: String(x.days || '').split(',').filter(Boolean) }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) };
  if (on.res) out.stays = { units: Store.find('ops.bookable_unit', function (u) { return u.company_id === sys.companyId && u.status === 'active'; }).map(function (u) { return { id: u.id, name: u.name, kind: u.kind, basis: u.basis, rate: dtNum_(u.rate), capacity: dtNum_(u.capacity) || '' }; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), undefined, { numeric: true }); }) };
  return out;
}
/** Drop 19.79: the countries for the mobile number, India first, then by name. */
function dtBookCountries_() { return Store.all('mdm.country').filter(function (c) { return c.dial_code; }).map(function (c) { return { code: c.code, name: c.name, dial: String(c.dial_code) }; }).sort(function (a, b) { return (b.code === 'IN') - (a.code === 'IN') || String(a.name).localeCompare(String(b.name)); }); }
function dtBookPvSv_(sys, p) {
  var pv = Store.get('ops.provider', p.providerId), sv = Store.get('ops.appt_service', p.serviceId);
  if (!pv || pv.company_id !== sys.companyId || pv.status !== 'active' || !sv || sv.company_id !== sys.companyId || sv.status !== 'active') throw new DtError('invalid', 'invalid', [{ field: 'serviceId', message: 'Pick the service and the person' }]);
  return { pv: pv, sv: sv };
}
/** Free starts online: the staff rule, none sooner than book.lead_minutes from now. */
function dtBookSlots_(sys, pv, sv, on, notId) {
  if (!dtBookInWindow_(sys, on)) throw new DtError('invalid', 'invalid', [{ field: 'on', message: 'Pick a day from today to ' + dtBookWindow_(sys).to }]);
  var lead = Number(dtSetting_(sys, 'book.lead_minutes', '60')) || 0, soon = Utilities.formatDate(new Date((typeof dtAttNow_ === 'function' ? dtAttNow_() : new Date()).getTime() + lead * 6e4), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm');
  return dtAptFree_(pv, sv, on, notId).filter(function (t) { return on + ' ' + t >= soon; });
}
function dtPortalBookSlots_(p, sys, on, own) { if (!on.apt) throw new DtError('module_off', 'msg.module_off'); var x = dtBookPvSv_(sys, p); return { slots: dtBookSlots_(sys, x.pv, x.sv, String(p.on || ''), own ? own.id : '') }; }
function dtBookUnit_(sys, id) { var u = Store.get('ops.bookable_unit', id); if (!u || u.company_id !== sys.companyId || u.status !== 'active') throw new DtError('invalid', 'invalid', [{ field: 'unitId', message: 'Pick what to book' }]); return u; }
/** portal.b.days {unitId, month}: the days of the month (inside the window) when the unit is free to start or stay. */
function dtPortalBookDays_(p, sys, on, own) {
  if (!on.res) throw new DtError('module_off', 'msg.module_off');
  var u = dtBookUnit_(sys, p.unitId), month = /^\d{4}-\d{2}$/.test(String(p.month || '')) ? p.month : dtBookNowStr_().slice(0, 7), w = dtBookWindow_(sys), free = [];
  for (var d = 1; d <= 31; d++) { var ymd = month + '-' + String(d).padStart(2, '0'); if (ymd.slice(0, 7) !== month || dtDateIn_(ymd) === 'bad' || dtYmd_(dtDateIn_(ymd)) !== ymd) continue; if (ymd < w.from || ymd > w.to) continue; var dd = dtDateIn_(ymd); if (!dtResHeld_(u, dd, u.basis === 'night' ? new Date(dd.getTime() + 864e5) : dd, own ? own.id : '')) free.push(ymd); }
  return { free: free, basis: u.basis };
}
/** portal.b.request: a Provisional appointment or stay holding its time; the level-1 people are told. */
function dtPortalBookRequest_(p, sys, on) {
  var errs = [], name = String(p.name || '').trim().slice(0, 80), ph = dtIntlPhone_(p.country || 'IN', p.phone, dtCountries_()), em = String(p.email || '').trim().toLowerCase().slice(0, 254), note = String(p.note || '').trim().slice(0, 300);
  if (!name) errs.push({ field: 'name', message: 'Your name, please' });
  if (!String(p.phone || '').trim()) errs.push({ field: 'phone', message: 'Your mobile number, please' }); else if (ph.error) errs.push({ field: 'phone', message: ph.error });
  if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) errs.push({ field: 'email', message: 'Check the e-mail' });
  if (errs.length) throw new DtError('invalid', 'invalid', errs);
  var dev = String(p.device || '').trim().slice(0, 80), devHash = dev ? dtRecHash_('device:' + dev) : '';   // Drop 19.79: the device, kept only as a keyed hash
  var phone = ph.e164, hourAgo = new Date((typeof dtAttNow_ === 'function' ? dtAttNow_() : new Date()).getTime() - 36e5);
  var mine = function (full) { return Config.has(full) ? Store.find(full, function (x) { return x.company_id === sys.companyId && x.request_source === 'online'; }) : []; };
  var all = mine('ops.appointment').concat(mine('ops.booking')), limits = function () {
  var openMax = Number(dtSetting_(sys, 'book.open_per_phone', '2')) || 2;
  if (all.filter(function (x) { return x.status === 'provisional' && (x.requested_phone === phone || (devHash && x.request_device_hash === devHash)); }).length >= openMax) throw new DtError('invalid', 'You have requests waiting for confirmation already. Please wait for them, or call the business.');
  if (all.filter(function (x) { return x.requested_at && new Date(x.requested_at) >= hourAgo; }).length >= (Number(dtSetting_(sys, 'book.per_hour', '30')) || 30)) throw new DtError('invalid', 'Many requests came in the last hour: please try again a little later, or call the business.');
  if (all.filter(function (x) { return x.status === 'provisional'; }).length >= 2 * (Number(dtSetting_(sys, 'book.per_hour', '30')) || 30)) throw new DtError('invalid', 'Many requests are waiting for confirmation: please try again later, or call the business.');   // review: a link cannot hold every slot
  };
  var token = dtRandomToken_(), req = { requested_name: name, requested_phone: phone, requested_email: em, request_note: note, request_token_hash: dtRecHash_(token), request_source: 'online', request_device_hash: devHash, requested_at: new Date(), esc_level: 1, esc_moved_at: new Date(), status: 'provisional' };
  var row, full, no;
  if (p.kind === 'stay') {
    if (!on.res) throw new DtError('module_off', 'msg.module_off');
    var u = dtBookUnit_(sys, p.unitId), a = String(p.from || ''), b = String(p.to || '');
    if (!dtBookInWindow_(sys, a) || !dtBookInWindow_(sys, b)) throw new DtError('invalid', 'invalid', [{ field: 'from', message: 'Pick days from today to ' + dtBookWindow_(sys).to }]);
    if (u.basis === 'night' ? b <= a : b < a) throw new DtError('invalid', 'invalid', [{ field: 'to', message: u.basis === 'night' ? 'Check-out comes after check-in' : 'On or after the first day' }]);
    var g = p.guests ? Math.round(dtPrNo_(p.guests)) : ''; if (u.capacity && g && g > dtNum_(u.capacity)) throw new DtError('invalid', 'invalid', [{ field: 'guests', message: u.name + ' takes ' + u.capacity }]);
    if (dtResHeld_(u, dtDateIn_(a), dtDateIn_(b))) throw new DtError('invalid', 'invalid', [{ field: 'from', message: u.name + ' is not free then: pick other days' }]);
    full = 'ops.booking'; row = Object.assign({ unit_id: u.id, guest_name: name, phone: phone, guests: g, from_on: dtDateIn_(a), to_on: dtDateIn_(b), rate: dtNum_(u.rate), note: note }, req);
  } else {
    if (!on.apt) throw new DtError('module_off', 'msg.module_off');
    var x = dtBookPvSv_(sys, p), day = String(p.on || '');
    if (dtBookSlots_(sys, x.pv, x.sv, day).indexOf(String(p.at || '')) < 0) throw new DtError('invalid', 'invalid', [{ field: 'at', message: 'That time is not free: pick another' }]);
    full = 'ops.appointment'; row = Object.assign({ provider_id: x.pv.id, service_id: x.sv.id, phone: phone, appt_on: dtDateIn_(day), start_time: p.at, minutes: dtNum_(x.sv.minutes), price: dtNum_(x.sv.price), note: note }, req);
  }
  Tx.run('booking_request', sys, function (tx) {
    all = mine('ops.appointment').concat(mine('ops.booking')); limits();   // inside the lock: parallel requests cannot pass the limits together
    if (full === 'ops.booking') { dtResGuard_(Store.get('ops.bookable_unit', row.unit_id), row.from_on, row.to_on); row.booking_no = no = Numbers.next(tx, sys, 'booking'); }
    else { dtAptGuard_(row); row.appt_no = no = Numbers.next(tx, sys, 'appointment'); }
    var id = tx.insert(full, row).id;
    dtBookTell_(tx, sys, full, row, 1, false);
  });
  return { no: no, kind: full === 'ops.booking' ? 'stay' : 'appt', status: 'provisional', statusUrl: dtAppUrl_(sys) + '?bs=' + token };
}
/** What and when, in plain words (status link, notices). */
function dtBookWhat_(full, r) {
  if (full === 'ops.booking') { var u = Store.get('ops.bookable_unit', r.unit_id) || {}; return { what: u.name || '', when: dtYmd_(r.from_on) + ' to ' + dtYmd_(r.to_on) }; }
  var sv = Store.get('ops.appt_service', r.service_id) || {}, pv = Store.get('ops.provider', r.provider_id) || {};
  return { what: ((Store.get('mdm.item', sv.item_id) || {}).name || '') + ', ' + (pv.name || ''), when: dtYmd_(r.appt_on) + ' ' + r.start_time };
}
/** portal.b.status {token}: only the request of that status link. */
function dtPortalBookStatus_(p, sys) {
  var r = p._row || dtPortalBookCompany_('portal.b.status', p.token).row, full = r.unit_id ? 'ops.booking' : 'ops.appointment', w = dtBookWhat_(full, r), co = dtCompanyNow_() || {};
  var st = r.status === 'provisional' ? 'provisional' : r.status === 'cancelled' && r.decline_reason ? 'declined' : ['cancelled', 'no_show'].indexOf(r.status) >= 0 ? 'cancelled' : 'confirmed';
  var can = dtBookCanChange_(sys, full, r), out = { no: full === 'ops.booking' ? r.booking_no : r.appt_no, kind: full === 'ops.booking' ? 'stay' : 'appt', what: w.what, when: w.when, status: st, reason: st === 'declined' ? r.decline_reason : '', company: co.trade_name || co.legal_name || '', canChange: can, canCancel: can, logo: dtLogo_(sys.companyId), colours: dtColours_(sys.companyId) };
  if (can) { var win = dtBookWindow_(sys); out.change = { today: win.from, daysAhead: win.days, on: full === 'ops.booking' ? dtYmd_(r.from_on) : dtYmd_(r.appt_on), at: r.start_time || '', to: full === 'ops.booking' ? dtYmd_(r.to_on) : '', serviceId: r.service_id || '', providerId: r.provider_id || '', unitId: r.unit_id || '', basis: full === 'ops.booking' ? (Store.get('ops.bookable_unit', r.unit_id) || {}).basis : '',
    providers: full === 'ops.booking' ? [] : Store.find('ops.provider', function (x) { return x.company_id === sys.companyId && x.status === 'active'; }).map(function (x) { return { id: x.id, name: x.name, days: String(x.days || '').split(',').filter(Boolean) }; }) }; }
  return out;
}
/** Drop 19.79: the customer may change or cancel from the status link while it waits or is confirmed and has not started, with online booking on. */
function dtBookCanChange_(sys, full, r) {
  if (['provisional', 'booked'].indexOf(r.status) < 0 || r.request_source !== 'online') return false;
  if (dtSetting_(sys, 'book.online', 'no') !== 'yes') return false;
  var on; try { on = dtBookOn_(sys); } catch (e) { return false; } if (full === 'ops.booking' ? !on.res : !on.apt) return false;
  return dtBookStartAt_(full, r).getTime() > (typeof dtAttNow_ === 'function' ? dtAttNow_() : new Date()).getTime();
}
var BOOK_STARTED_ = 'It has started or been decided: please call the business.';
/** portal.b.cancel {token}: the customer cancels; the people who were asked (and whoever confirmed it) are told. */
function dtPortalBookCancel_(own, sys, on) {
  var full = own.unit_id ? 'ops.booking' : 'ops.appointment';
  Tx.run('booking_cancel_online', sys, function (tx) {
    var r = Store.get(full, own.id); if (!r || !dtBookCanChange_(sys, full, r)) throw new DtError('invalid', BOOK_STARTED_);
    tx.update(full, r.id, { status: 'cancelled', cancelled_online_at: new Date(), cancel_reason: 'Cancelled by the customer online' });
    dtBookTellChange_(tx, sys, full, r, 'cancelled online');
  });
  return dtPortalBookStatus_({ token: null, _row: Store.get(full, own.id) }, sys);
}
/** portal.b.move {token, on, at, providerId} or {token, from, to}: a new time, waiting for confirmation again (a confirmed one too, its customer kept). */
function dtPortalBookMove_(p, own, sys, on) {
  var full = own.unit_id ? 'ops.booking' : 'ops.appointment', ch;
  if (!dtBookCanChange_(sys, full, own)) throw new DtError('invalid', BOOK_STARTED_);
  if (full === 'ops.booking') {
    var u = dtBookUnit_(sys, own.unit_id), a = String(p.from || ''), b = String(p.to || '');
    if (!dtBookInWindow_(sys, a) || !dtBookInWindow_(sys, b)) throw new DtError('invalid', 'invalid', [{ field: 'from', message: 'Pick days from today to ' + dtBookWindow_(sys).to }]);
    if (u.basis === 'night' ? b <= a : b < a) throw new DtError('invalid', 'invalid', [{ field: 'to', message: u.basis === 'night' ? 'Check-out comes after check-in' : 'On or after the first day' }]);
    if (dtResHeld_(u, dtDateIn_(a), dtDateIn_(b), own.id)) throw new DtError('invalid', 'invalid', [{ field: 'from', message: u.name + ' is not free then: pick other days' }]);
    ch = { from_on: dtDateIn_(a), to_on: dtDateIn_(b) };
  } else {
    var x = dtBookPvSv_(sys, { serviceId: own.service_id, providerId: p.providerId || own.provider_id }), day = String(p.on || '');
    if (dtBookSlots_(sys, x.pv, x.sv, day, own.id).indexOf(String(p.at || '')) < 0) throw new DtError('invalid', 'invalid', [{ field: 'at', message: 'That time is not free: pick another' }]);
    ch = { provider_id: x.pv.id, appt_on: dtDateIn_(day), start_time: String(p.at) };
  }
  Tx.run('booking_change_online', sys, function (tx) {
    var r = Store.get(full, own.id); if (!r || !dtBookCanChange_(sys, full, r)) throw new DtError('invalid', BOOK_STARTED_);
    var nx = Object.assign({}, r, ch);
    if (full === 'ops.booking') dtResGuard_(Store.get('ops.bookable_unit', r.unit_id), nx.from_on, nx.to_on, r.id); else dtAptGuard_(nx, r.id);
    tx.update(full, r.id, Object.assign({}, ch, { status: 'provisional', esc_level: 1, esc_moved_at: new Date(), changed_online_at: new Date(), decided_by: '', decided_at: '' }));
    dtBookTellChange_(tx, sys, full, nx, 'changed online to ' + dtBookWhat_(full, nx).when, r);
  });
  return dtPortalBookStatus_({ token: null, _row: Store.get(full, own.id) }, sys);
}
/** Tell whoever confirmed it and everyone it was put to (levels up to its own), each once. */
function dtBookTellChange_(tx, sys, full, r, said, was) {
  var old = was || r, seen = {}, to = [], lv = dtBookLevels_(sys, full), page = full === 'ops.booking' ? 'bookings' : 'appointments', w = dtBookWhat_(full, r);
  if (old.decided_by) to.push(old.decided_by);
  lv.slice(0, Math.max(1, Number(old.esc_level) || 1)).forEach(function (g) { g.forEach(function (u) { to.push(u.id); }); });
  to.forEach(function (id) { if (seen[id]) return; seen[id] = true; dtNotify_(tx, id, (r.booking_no || r.appt_no) + ': ' + said + ': ' + w.what + ' (' + (r.requested_name || '') + ')', page); });
}

// ---------------- who decides: the authority levels among holders of the confirm right ----------------
/** Holders of the confirm right grouped by level, the lowest authority first (L4 … L1); the DigiTrans account never. */
function dtBookLevels_(user, full) {
  var memo = Store._memo && (Store._memo.__bookLevels = Store._memo.__bookLevels || {}); if (memo && memo[user.companyId + full]) return memo[user.companyId + full];
  var right = full === 'ops.booking' ? 'ops.booking.confirm' : 'ops.appointment.confirm', company = Store.get('mdm.company', user.companyId), by = {};
  var ctx = memo ? (memo.__ctx = memo.__ctx || {}) : {};   // each person's rights built once a call, for both registers
  Store.find('mdm.user', function (u) { return u.status === 'active' && !dtBool_(u.is_protected); }).forEach(function (u) { var c = ctx[u.id] = ctx[u.id] || Auth.context(u, company, ''); if (c.can(right)) { var lv = c.level || 'L4'; (by[lv] = by[lv] || []).push(u); } });
  var out = Object.keys(by).sort().reverse().map(function (k) { return by[k]; }); if (memo) memo[user.companyId + full] = out; return out;
}
/** Tell the people of a level (1-based; past the top = the top) about a request. */
function dtBookTell_(tx, user, full, r, level, moved, remind) {
  var lv = dtBookLevels_(user, full); if (!lv.length) return;
  var w = dtBookWhat_(full, r), no = r.booking_no || r.appt_no, page = full === 'ops.booking' ? 'bookings' : 'appointments';
  lv[Math.min(level, lv.length) - 1].forEach(function (u) { dtNotify_(tx, u.id, no + ': ' + (remind ? 'still waiting for confirmation: please decide: ' : moved ? 'still waiting for confirmation, now with you: ' : 'asked for online: ') + w.what + ', ' + w.when + ' (' + r.requested_name + ')', page); });
}

// ---------------- staff: waiting for confirmation, confirm, decline ----------------
var BOOK_TABLES_ = ['ops.appointment', 'ops.booking'];
function dtBookRight_(full) { return full === 'ops.booking' ? 'ops.booking.confirm' : 'ops.appointment.confirm'; }
/** A customer of ours with that mobile (then that e-mail), or null. */
function dtBookMatch_(user, phone, email) {
  var cust = function (partyId) { var c = dtCustomerByParty_(partyId); return c && c.company_id === user.companyId && c.status !== 'inactive' ? c : null; };
  var by = function (test) { var hit = null; Store.find('mdm.party_contact_point', test).some(function (x) { hit = cust(x.party_id); return !!hit; }); return hit; };
  var c = phone ? by(function (x) { return x.e164 === phone; }) : null;
  if (!c && email) c = by(function (x) { return x.channel === 'email' && String(x.value || '').toLowerCase() === email; });
  return c;
}
function dtBookCust_(c) { return c ? { id: c.id, partyId: c.party_id, name: dtParty_(c.party_id).name || '' } : null; }
/** book.list {}: requests waiting for confirmation that this person may decide, the oldest first. */
function apiBookList_(p, user) {
  var on = dtBookOn_(user), now = (typeof dtAttNow_ === 'function' ? dtAttNow_() : new Date()).getTime(), walk = dtBookCust_(dtBookWalkIn_(user)), out = [];
  BOOK_TABLES_.forEach(function (full) {
    if ((full === 'ops.booking' ? !on.res : !on.apt) || !user.can(dtBookRight_(full))) return;
    Store.find(full, function (x) { return x.company_id === user.companyId && x.status === 'provisional'; }).forEach(function (r) {
      var w = dtBookWhat_(full, r), lv = dtBookLevels_(user, full).length;
      out.push({ table: full, id: r.id, version: r.version, no: r.booking_no || r.appt_no, kind: full === 'ops.booking' ? 'stay' : 'appt', what: w.what, when: w.when, start: full === 'ops.booking' ? dtYmd_(r.from_on) : dtYmd_(r.appt_on) + ' ' + r.start_time,
        name: r.requested_name || '', phone: r.requested_phone || '', email: r.requested_email || '', note: r.request_note || '', guests: dtNum_(r.guests) || '',
        changed: !!r.changed_online_at, level: Number(r.esc_level) || 1, top: (Number(r.esc_level) || 1) >= lv, waited: r.requested_at ? Math.max(0, Math.round((now - new Date(r.requested_at).getTime()) / 6e4)) : 0,
        passed: (full === 'ops.booking' ? dtYmd_(r.from_on) : dtYmd_(r.appt_on) + ' ' + r.start_time) < dtBookNowStr_().slice(0, full === 'ops.booking' ? 10 : 16),
        match: dtBookCust_(dtBookMatch_(user, r.requested_phone, r.requested_email)), walkIn: walk });
    });
  });
  return { items: out.sort(function (a, b) { return a.start.localeCompare(b.start); }), walkIn: walk };
}
/** Who decided, as the client sees it: the DigiTrans account is System. */
function dtBookDecider_(id) { var u = id ? Store.get('mdm.user', id) : null; return !u ? '' : dtBool_(u.is_protected) ? 'System' : u.display_name || ''; }
/** book.decide {table, id, decision: confirm | decline, partyId, reason}: the first decision wins (checked inside the lock). */
function apiBookDecide_(p, user) {
  var on = dtBookOn_(user), full = BOOK_TABLES_.indexOf(p.table) >= 0 ? p.table : null;
  if (!full || (full === 'ops.booking' ? !on.res : !on.apt)) throw new DtError('not_found', 'Not found');
  if (!user.can(dtBookRight_(full))) throw new DtError('no_access', 'msg.no_access');
  var r = Store.get(full, p.id); if (!r || r.company_id !== user.companyId || r.request_source !== 'online') throw new DtError('not_found', 'Not found');
  var ch;
  if (p.decision === 'decline') {
    var why = String(p.reason || '').trim(); if (!why) throw new DtError('invalid', 'invalid', [{ field: 'reason', message: 'Say why: the customer sees it' }]);
    ch = { status: 'cancelled', decline_reason: why.slice(0, 300), cancel_reason: 'Declined: ' + why.slice(0, 280) };
  } else if (p.decision === 'confirm') {
    var c = null;
    if (p.partyId) { c = dtCustomerByParty_(p.partyId); if (!c || c.company_id !== user.companyId || c.status === 'inactive') throw new DtError('invalid', 'invalid', [{ field: 'partyId', message: 'Pick one of our customers' }]); }
    c = c || dtBookMatch_(user, r.requested_phone, r.requested_email) || dtBookWalkIn_(user);
    if (!c) throw new DtError('invalid', 'invalid', [{ field: 'partyId', message: 'Pick or make the customer' }]);
    ch = { status: 'booked', customer_party_id: c.party_id };
  } else throw new DtError('invalid', 'Pick what to do');
  ch.decided_by = user.id; ch.decided_at = new Date();
  Tx.run('booking_' + (p.decision === 'confirm' ? 'confirm' : 'decline'), user, function (tx) {
    var now = Store.get(full, r.id);
    if (!now || now.status !== 'provisional') throw new DtError('invalid', 'Already decided' + (now && now.decided_by ? ' by ' + dtBookDecider_(now.decided_by) : '') + ': this request is ' + (now && now.decline_reason ? 'declined' : 'confirmed'));
    tx.update(full, r.id, ch);
  });
  var x = Store.get(full, r.id);
  return { status: x.status, no: x.booking_no || x.appt_no, phone: x.requested_phone || '', name: x.requested_name || '', what: dtBookWhat_(full, x).what, when: dtBookWhat_(full, x).when, reason: x.decline_reason || '' };
}

// ---------------- escalation: a request nobody decides moves up (jobDispatcher, every 15 minutes) ----------------
/** When the request starts (IST), as a time. */
function dtBookStartAt_(full, r) { return new Date(dtYmd_(full === 'ops.booking' ? r.from_on : r.appt_on) + 'T' + (full === 'ops.booking' ? '00:00' : r.start_time) + ':00+05:30'); }
/** Moves each waiting request up a level after book.escalate_minutes (sooner when half the time left to its start has passed);
 *  at the top it stays and the top level is reminded each period. Every level keeps the right to decide. */
function dtBookEscalate_(user) {
  var period = Number(dtSetting_(user, 'book.escalate_minutes', '30')); if (!(period > 0)) return 'off';
  var on; try { on = dtBookOn_(user); } catch (e) { return 'off'; }
  var now = typeof dtAttNow_ === 'function' ? dtAttNow_() : new Date(), moves = [];
  BOOK_TABLES_.forEach(function (full) {
    if (full === 'ops.booking' ? !on.res : !on.apt) return;
    Store.find(full, function (x) { return x.company_id === user.companyId && x.status === 'provisional' && x.request_source === 'online'; }).forEach(function (r) {
      if (dtBookStartAt_(full, r).getTime() <= now.getTime()) return;   // its time has passed: it shows as such on the list, no more notices
      var since = new Date(r.esc_moved_at || r.requested_at || r.created_at).getTime(), left = dtBookStartAt_(full, r).getTime() - since;
      var wait = left > 0 ? Math.min(period * 6e4, left / 2) : period * 6e4;
      if (now.getTime() - since >= wait) moves.push({ full: full, r: r });
    });
  });
  if (!moves.length) return 0;
  Tx.run('booking_escalate', user, function (tx) {
    moves.forEach(function (m) {
      var cur = Store.get(m.full, m.r.id); if (!cur || cur.status !== 'provisional') return;   // decided meanwhile
      var n = dtBookLevels_(user, m.full).length; if (!n) return;
      var was = Number(cur.esc_level) || 1, lv = Math.min(was + 1, n);
      tx.update(m.full, cur.id, { esc_level: lv, esc_moved_at: now });
      dtBookTell_(tx, user, m.full, cur, lv, true, lv === was);
    });
  });
  return moves.length;
}
