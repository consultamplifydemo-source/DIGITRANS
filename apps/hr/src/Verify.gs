/**
 * Drop 17.5: one Verify tile. HR app: employee bank details and tax declarations (the party cross-checks of Drop 17.3, item tax and
 * GST rates are checked in the Finance and Purchase & Stores apps).
 */
var VERIFY_ACTIONS = {
  'verify.list': { fn: function (p, u) { return apiVerifyList_(p, u); }, any: ['mdm.employee.bank_verify', 'hr.tax_declaration.verify'] }
};
/** A note sent back with the answer (api() collects them). */
function dtNote_(msg) { if (typeof DT_NOTES_ !== 'undefined' && DT_NOTES_) DT_NOTES_.push(msg); }
var VERIFY_RIGHTS_ = ['mdm.employee.bank_verify', 'hr.tax_declaration.verify'];
function dtMayVerify_(user) { return VERIFY_RIGHTS_.some(function (r) { return user.can(r); }); }
/**
 * Everything waiting for this person to check, by heading; a heading appears only for those who may check it:
 * employee bank details (mdm.employee.bank_verify), tax declarations (hr.tax_declaration.verify). Every check is made by the action of
 * its own screen, which records who checked and when.
 */
function apiVerifyList_(p, user) {
  var names = dtNames_(), out = {};
  if (user.can('mdm.employee.bank_verify')) out.banks = Store.find('mdm.employee', function (e) { return e.company_id === user.companyId && e.bank_last4 && !e.bank_verified_by && e.status !== 'exited'; })
    .map(function (e) { return { id: e.id, version: e.version, code: e.employee_code, name: dtEmpName_(e), last4: e.bank_last4, ifsc: e.bank_ifsc || '', by: names[e.updated_by] || '', at: e.updated_at }; });
  if (user.can('hr.tax_declaration.verify')) out.tax = apiPayTaxList_({}, user).filter(function (t) { return t.status === 'submitted'; });
  return out;
}
