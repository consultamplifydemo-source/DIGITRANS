/**
 * Drop 21: what the industry modules share (plan work/drop21/industry-design.md). pstores has one industry module, client stock
 * warehousing (ClientStock.gs, WMS), and keeps only what it uses; the others are in the Operations app.
 */
var INDUSTRY_ACTIONS = (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS) || {};   // module files that load before this one (Apps Script loads in name order) have added theirs already
/** A module file adds its actions. A function, so it is there whatever the file order (Apps Script runs the files as one script in name order). */
function dtIndRegister_(m) { if (typeof INDUSTRY_ACTIONS === 'undefined' || !INDUSTRY_ACTIONS) INDUSTRY_ACTIONS = {}; Object.keys(m).forEach(function (k) { INDUSTRY_ACTIONS[k] = m[k]; }); }
/** The module is on and its tables are there; else module_off. */
function dtIndOn_(user, mod, table) { if (user.modules[mod] === false || !Config.has(table)) throw new DtError('module_off', 'msg.module_off'); }
/** Customers for a picker: party id and name. */
/** pstores: the clients a module may pick. Customers (mdm.customer) are in the Sales app, so any active party of the company is offered. */
function dtIndCustomers_(user) { return Store.find('mdm.party', function (c) { return c.company_id === user.companyId && c.status !== 'inactive' && !c.deleted_at; }).map(function (c) { return { id: c.id, name: c.name || '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
/** pstores: a client is an active party of the company (customers are in the Sales app). */
function dtIndClient_(user, partyId) { var pt = partyId ? Store.get('mdm.party', partyId) : null; return pt && pt.company_id === user.companyId && pt.status !== 'inactive' ? pt : null; }
/** Items for a picker: goods or services, active. */
function dtIndItems_(user, kind) { return Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && (!kind || i.kind === kind); }).map(function (i) { return { id: i.id, name: i.name, uom: i.base_uom, kind: i.kind }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
