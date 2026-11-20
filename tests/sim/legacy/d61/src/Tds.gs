/**
 * Drop 5.3: TDS on vendor bills.
 * Accounts gives a vendor a TDS tax code (mdm.vendor.tds_tax_code_id). When `tds.enabled` is yes, every posted bill and freight or
 * charge bill from that vendor deducts TDS on its value before GST (CBDT circular 23/2017), following the code's thresholds:
 *  - single_or_annual (194C and most sections): a bill above the single-bill limit is taxed; once the vendor's bills in the year
 *    (all of them, including any before TDS was switched on) pass the yearly limit, this bill and every earlier untaxed bill of the year
 *    are taxed (the catch-up goes on this bill);
 *  - annual_excess (194Q): only the value above the yearly limit is taxed.
 * No PAN on the party: at least 20% (s.206AA). A valid lower-deduction certificate (s.197) sets the vendor's rate.
 * The deduction is credited to `ledger.tds_payable` with a journal tax line (component tds, deducted_by_us), which the TDS register reads.
 */

/** The TDS on a bill of `taxable` from a vendor on a date, or null. */
function dtTdsFor_(user, partyId, taxable, date, codeId) {
  if (Config.setting(user.companyId, 'tds.enabled', 'no') !== 'yes') return null;
  var v = dtVendorByParty_(partyId) || {}, tc = Store.get('mdm.tax_code', codeId || v.tds_tax_code_id);
  if (!tc || tc.kind !== 'tds') return null;
  var fy = Ledger.year(user, date), from = new Date(fy.start_date), to = new Date(fy.end_date);
  var inYear = function (d) { d = new Date(d); return d >= from && d <= to; };
  var done = Store.find('purchase.supplier_bill', function (b) { return b.vendor_party_id === partyId && b.status === 'posted' && inYear(b.vendor_bill_date); })
    .map(function (b) { return { value: dtNum_(b.taxable_value), base: dtNum_(b.tds_base) }; })
    .concat(Store.find('purchase.landed_cost', function (b) { return b.charge_party_id === partyId && b.status === 'posted' && inYear(b.vendor_bill_date); })
      .map(function (b) { return { value: dtNum_(b.amount), base: dtNum_(b.tds_base) }; }));
  var ytd = done.reduce(function (s, x) { return s + x.value; }, 0), taxedYtd = done.reduce(function (s, x) { return s + x.base; }, 0);
  var single = tc.threshold_single === '' || tc.threshold_single == null ? null : dtNum_(tc.threshold_single);
  var annual = tc.threshold_annual === '' || tc.threshold_annual == null ? null : dtNum_(tc.threshold_annual);
  var base = 0, note = '';
  if (tc.threshold_mode === 'annual_excess') {
    var lim = annual || 0;
    base = Math.max(0, ytd + taxable - lim) - Math.max(0, ytd - lim);
    if (base > 0 && base < taxable) note = 'Only the value above ₹' + lim.toLocaleString('en-IN') + ' in the year is taxed';
  } else if (single === null && annual === null) base = taxable;
  else if (annual !== null && ytd + taxable > annual) { base = taxable + Math.max(0, ytd - taxedYtd); if (ytd - taxedYtd > 0.5) note = 'Yearly limit passed: earlier bills of ₹' + Ledger.r2(ytd - taxedYtd).toLocaleString('en-IN') + ' are taxed with this one'; }
  else if (single !== null && taxable > single) base = taxable;
  base = Ledger.r2(base);
  if (base <= 0) return { tc: tc, base: 0, rate: 0, amount: 0, note: 'Below the TDS limit' };
  var party = dtParty_(partyId), rate = dtNum_(tc.rate);
  if (v.tds_lower_rate !== '' && v.tds_lower_rate != null && v.tds_lower_valid_to && dtDay_(v.tds_lower_valid_to) >= dtDay_(date)) { rate = dtNum_(v.tds_lower_rate); note = (note ? note + '; ' : '') + 'Lower-deduction certificate ' + (v.tds_lower_cert_no || ''); }
  if (!party.pan_last4 && !party.pan) { rate = Math.max(rate, 20); note = (note ? note + '; ' : '') + 'No PAN: 20% (s.206AA)'; }
  return { tc: tc, base: base, rate: rate, amount: Math.round(base * rate / 100), note: note };
}

/** Journal lines for a deduction: credit TDS payable, with the tax line the TDS register reads. */
function dtTdsLine_(user, t, party) {
  if (!t || !t.amount) return null;
  return { ledger_id: Ledger.setting(user, 'ledger.tds_payable'), credit: t.amount, line_narration: 'TDS ' + (t.tc.section || '') + ' @ ' + t.rate + '%',
    tax: { tax_code_id: t.tc.id, component: 'tds', direction: 'deducted_by_us', taxable_value: t.base, rate: t.rate, party_gstin: party.gstin || '' } };
}

/** What TDS a bill would carry, for the bill screen before saving. */
function apiTdsPreview_(p, user) {
  var o = Store.get('purchase.purchase_order', p.poId), partyId = p.partyId || (o && o.vendor_party_id);
  if (!partyId) return null;
  var t = dtTdsFor_(user, partyId, dtNum_(p.taxable), dtDay_(p.date), p.codeId);
  return t ? { section: t.tc.section, name: t.tc.name, base: t.base, rate: t.rate, amount: t.amount, note: t.note } : null;
}

var EXTRA_ACTIONS = {
  'tds.preview': { fn: function (p, u) { return apiTdsPreview_(p, u); }, any: ['purchase.supplier_bill.create', 'purchase.landed_cost.create'] }
};

/** TDS codes for the vendor screen. */
function dtTdsCodes_(user) {
  return Store.find('mdm.tax_code', function (t) { return t.kind === 'tds' && t.company_id === user.companyId && (!t.valid_to || dtDay_(t.valid_to) >= dtDay_()); })
    .map(function (t) { return { id: t.id, name: t.name, section: t.section, rate: dtNum_(t.rate) }; }).sort(function (a, b) { return String(a.section).localeCompare(String(b.section)) || a.rate - b.rate; });
}

/** [section, name, payee kind, rate, single limit, yearly limit, mode]. Rates and limits as in force from 1 April 2025; Accounts confirms them before use. */
var TDS_CODES_ = [
  ['194C', 'TDS 194C contractor (individual or HUF) 1%', 'individual_huf', 1, 30000, 100000, 'single_or_annual'],
  ['194C', 'TDS 194C contractor (others) 2%', 'others', 2, 30000, 100000, 'single_or_annual'],
  ['194J', 'TDS 194J professional fees 10%', 'any', 10, null, 50000, 'single_or_annual'],
  ['194J', 'TDS 194J technical services 2%', 'any', 2, null, 50000, 'single_or_annual'],
  ['194I', 'TDS 194I rent of land or building 10%', 'any', 10, 50000, null, 'single_or_annual'],
  ['194I', 'TDS 194I rent of plant or machinery 2%', 'any', 2, 50000, null, 'single_or_annual'],
  ['194H', 'TDS 194H commission or brokerage 2%', 'any', 2, null, 20000, 'single_or_annual'],
  ['194Q', 'TDS 194Q purchase of goods 0.1%', 'any', 0.1, null, 5000000, 'annual_excess']
];
