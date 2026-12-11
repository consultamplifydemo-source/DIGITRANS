// Sales app (Task 7): the books behind the sales reports 14.11 and 14.01–14.05, shared by reports.js and uireports.js.
// Bill A ₹10,000 at 18 % within Kerala to a registered customer (CGST ₹900 + SGST ₹900, GSTR-1 table 4A); bill B ₹5,000 at 18 %
// to the same customer, delivered to Karnataka (IGST ₹900, 4A); bill C ₹2,000 at 5 % within Kerala to an unregistered customer
// (CGST ₹50 + SGST ₹50, table 7); ₹11,800 received for bill A with ₹200 TDS kept back (₹11,600 paid); then a credit note of
// ₹1,000 at 18 % on bill A (CGST −₹90, SGST −₹90, table 9B). Totals by hand: taxable ₹16,000, IGST ₹900, CGST ₹860, SGST ₹860.
const { signInAs, addUser, party, editParty } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
module.exports = function outputGstBooks() {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
  const exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
  const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
  const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
  ok(api('jobroles.apply', { changes: [{ code: 'POS_CASHIER', on: true }], reason: 'Counter opens' }, dt), 'job role');
  const cashier = addUser(dt, 'Lali Counter', 'lali@demo.in', ['POS_CASHIER']);
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id, g5 = taxes.find(t => t.rate === 5).id;
  const mkItem = b => { const i = ok(api('items.save', Object.assign({ kind: 'service', base_uom: 'NOS' }, b), dt), 'item ' + b.name).item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
  const consult = mkItem({ name: 'Consulting', hsn_sac: '998311', tax_code_id: g18, rate: 10000 });
  const design = mkItem({ name: 'Design work', hsn_sac: '998391', tax_code_id: g18, rate: 5000 });
  const manual = mkItem({ name: 'Printed manual', hsn_sac: '998912', tax_code_id: g5, rate: 2000 });
  const mkCust = o => { const x = ok(api('parties.save', party(o), exec), 'customer ' + o.name).party; ok(editParty(accMgr, x.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'credit'); return { partyId: x.id, id: Store.find('mdm.customer', c => c.party_id === x.id)[0].id }; };
  const reg = mkCust({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5', segment: 'wholesaler' });
  const walk = mkCust({ name: 'Anil Kumar', phone: '9847055555', party_type: 'individual', segment: 'retailer' });
  // the registered customer's site in Karnataka: goods delivered there are an inter-state supply (place of supply 29)
  const shipId = Utilities.getUuid();
  Tx._raw('mdm.party_address', [{ id: shipId, company_id: Store.all('mdm.company')[0].id, party_id: reg.partyId, address_kind: 'shipping', label: 'Bengaluru site', country_code: 'IN', address_line1: 'KR Road 4', city: 'Bengaluru', state_code: '29', pin_code: '560002', is_default: false }]);
  Store.forget('mdm.party_address');
  const sell = (c, item, extra) => {
    const so = ok(api('orders.save', Object.assign({ customerId: c.id, lines: [{ item_id: item.id, qty: 1 }], confirm: true }, extra || {}), exec), 'order').order;
    return ok(api('invoices.create', { orderId: so.id }, dt), 'bill');
  };
  const billA = sell(reg, consult), billB = sell(reg, design, { shipping_address_id: shipId }), billC = sell(walk, manual);
  const oiA = Store.find('fin.open_item', x => x.side === 'receivable' && x.document_no === billA.no)[0];
  const rc = ok(api('receipts.create', { partyId: reg.partyId, amount: 11600, tds: 200, mode: 'neft_rtgs', instrument_no: 'UTR778899', billIds: [oiA.id] }, accMgr), 'receipt');
  const ilA = Store.find('sales.invoice_line', l => l.invoice_id === billA.id)[0];
  let cn = ok(api('credit.save', { invoice_id: billA.id, reason_kind: 'rate_difference', note: 'Agreed ₹1,000 less', lines: [{ invoiceLineId: ilA.id, qty: 1, rate: 1000 }] }, accMgr), 'credit note');
  cn = ok(api('credit.post', { id: cn.id, version: cn.version }, acct), 'credit post');
  return { dt, sup, exec, accMgr, acct, cashier, today, billA, billB, billC, rc, cn, reg, walk, consult, design, manual };
};
