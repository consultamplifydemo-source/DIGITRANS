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
  'book.customerSave': { any: ['ops.appointment.confirm', 'ops.booking.confirm'], fn: function (p, u) { return apiBookCustomerSave_(p, u); } }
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
  dtSettingPut_(user, 'book.customer', c ? c.id : '');
  return apiBookSetup_({}, user);
}

// ---------------- the public page: portal.b.* (no sign-in; the link decides the company) ----------------
/** The company of a booking link (portal.b.status: of the request whose status link it is). */
function dtPortalBookCompany_(action, token) {
  var h = token ? dtRecHash_(String(token)) : '';
  if (action === 'portal.b.status') {
    var r = h ? Store.find('ops.appointment', function (x) { return x.request_token_hash === h; })[0] || (Config.has('ops.booking') ? Store.find('ops.booking', function (x) { return x.request_token_hash === h; })[0] : null) : null;
    if (!r) throw new DtError('link', 'This link is not known. Please check it, or call the business.');
    return { company_id: r.company_id, row: r };
  }
  var s = h ? Store.find('cfg.settings', function (x) { return x.key === 'book.link_hash' && x.value === h; })[0] : null;
  if (!s) throw new DtError('link', 'This booking link has been replaced. Please ask the business for the new one.');
  return { company_id: s.company_id };
}
/** portal.b.home / slots / days / request / status. */
function dtPortalBook_(what, p, sys) {
  if (what === 'status') return dtPortalBookStatus_(p, sys);
  dtPortalBookCompany_('portal.b.' + what, p.token);
  if (dtSetting_(sys, 'book.online', 'no') !== 'yes') throw new DtError('link', BOOK_CLOSED_);
  var on = dtBookOn_(sys);
  if (what === 'home') return dtPortalBookHome_(p, sys, on);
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
