/**
 * Drop 21: what the industry modules share (plan work/drop21/industry-design.md).
 * Each module ends in the books the app already has: a draft sales order for what is billed, stock moves for goods,
 * receipts and vouchers for money.
 */
var INDUSTRY_ACTIONS = (typeof INDUSTRY_ACTIONS !== 'undefined' && INDUSTRY_ACTIONS) || {};   // module files that load before this one (Apps Script loads in name order) have added theirs already
/** A module file adds its actions. A function, so it is there whatever the file order (Apps Script runs the files as one script in name order). */
function dtIndRegister_(m) { if (typeof INDUSTRY_ACTIONS === 'undefined' || !INDUSTRY_ACTIONS) INDUSTRY_ACTIONS = {}; Object.keys(m).forEach(function (k) { INDUSTRY_ACTIONS[k] = m[k]; }); }
/** The module is on and its tables are there; else module_off. */
function dtIndOn_(user, mod, table) { if (user.modules[mod] === false || !Config.has(table)) throw new DtError('module_off', 'msg.module_off'); }
/** A draft sales order for a customer (party) with lines [{item_id, qty, amount}], marked with a reference; returns {id, no}. */
function dtIndOrder_(user, partyId, lines, ref) {
  var cu = dtCustomerByParty_(partyId); if (!cu) throw new DtError('invalid', 'This party is not a customer: add it as a customer first');
  var r = apiOrderSave_({ _agreed: true, customerId: cu.id, customer_po_no: String(ref || '').slice(0, 60), lines: lines.filter(function (l) { return dtNum_(l.amount) > 0; }) }, user);
  return { id: r.order.id, no: r.order.no };
}
/** Customers for a picker: party id and name. */
function dtIndCustomers_(user) { return Store.find('mdm.customer', function (c) { return c.company_id === user.companyId && c.status !== 'inactive'; }).map(function (c) { return { id: c.party_id, name: dtParty_(c.party_id).name || '' }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
/** Items for a picker: goods or services, active. */
function dtIndItems_(user, kind) { return Store.find('mdm.item', function (i) { return i.company_id === user.companyId && i.status === 'active' && (!kind || i.kind === kind); }).map(function (i) { return { id: i.id, name: i.name, uom: i.base_uom, kind: i.kind }; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); }
/** Days from a to b, both counted. */
function dtIndDays_(a, b) { return Math.round((dtDay_(b) - dtDay_(a)) / 864e5) + 1; }
/** Places that hold our own stock, for a picker. */
function dtIndStores_(user) { return Store.find('mdm.location', function (l) { return l.company_id === user.companyId && l.status !== 'stopped' && Stock.usable && Stock.usable(l); }).map(function (l) { return { id: l.id, name: l.name }; }); }
/** A place for goods held at a party's premises (customer site), made once per party. */
function dtIndSiteLoc_(tx, user, party, kind) {
  var t = kind || 'customer_site', name = 'At ' + party.name;
  var loc = Store.find('mdm.location', function (l) { return l.company_id === user.companyId && l.location_type === t && dtNameIs_(l.name, name); })[0];
  return loc || tx.insert('mdm.location', { name: name, location_type: t, holds_stock: true, allow_negative: false });
}
