/**
 * Drop 21: what the industry modules share (plan work/drop21/industry-design.md).
 * finance: the three modules here (marketplace settlements, loan collections, funds) end in receipts and vouchers; the helpers
 * for draft sales orders, items and stock places belong to the other apps.
 */
var INDUSTRY_ACTIONS = (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS) || {};   // module files that load before this one (Apps Script loads in name order) have added theirs already
/** A module file adds its actions. A function, so it is there whatever the file order (Apps Script runs the files as one script in name order). */
function dtIndRegister_(m) { if (typeof INDUSTRY_ACTIONS === 'undefined' || !INDUSTRY_ACTIONS) INDUSTRY_ACTIONS = {}; Object.keys(m).forEach(function (k) { INDUSTRY_ACTIONS[k] = m[k]; }); }
/** The module is on and its tables are there; else module_off. */
function dtIndOn_(user, mod, table) { if (user.modules[mod] === false || !Config.has(table)) throw new DtError('module_off', 'msg.module_off'); }
/** Customers for a picker: party id and name. */
function dtIndCustomers_(user) { return Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status !== 'inactive'; }).map(function (c) { return { id: c.party_id, name: dtParty_(c.party_id).name || '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
