/**
 * Drop 8.4 / 19.78: pages reached by a link, without a DigiTrans sign-in. pstores keeps the vendor pages only:
 *  - ?v=<token>: a vendor (the vendor portal, VendorPortal.gs).
 *  - ?vr=<token>: a new vendor registering.
 * The candidate, outside-interviewer and booking pages are in the HR and Operations apps.
 *
 * The rule that matters: no portal call ever takes a record id from the page to decide whose record it is — the token decides.
 */
function dtPortalApi_(action, p) {
  p = p || {};
  // Drop 8.6.1: the link's own company is the one in scope (a group company kept in this DigiTrans)
  var rec = action.indexOf('portal.v.') === 0 ? dtPortalVendorOf_(p.token) : action.indexOf('portal.vr.') === 0 && typeof dtPortalRegCompany_ === 'function' ? dtPortalRegCompany_(p.token) : null;
  if (rec && rec.company_id) Store.scope(rec.company_id);
  var sys = Jobs.sysUser(rec ? rec.company_id : ''); if (!sys) throw new DtError('setup', 'The app is not set up yet');
  if (action.indexOf('portal.v.') === 0) return dtPortalVendor_(action.slice(9), p, sys);   // Drop 19.78: the vendor portal
  if (action.indexOf('portal.vr.') === 0) return dtPortalRegister_(action.slice(10), p, sys);
  throw new DtError('not_found', 'Not found');
}
