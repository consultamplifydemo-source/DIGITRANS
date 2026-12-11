// Sales app (Task 8): the books behind 14.06 Customer dues by age, shared by reports.js and uireports.js, on top of outgst.js.
// A customer with three bills at nil GST (so each bill's total is its price): ₹1,000 due 10 days ago, ₹2,000 due 40 days ago and
// ₹3,000 due 100 days ago, made 30 days before their due dates; ₹500 received today against the first. By hand, as on today:
// 1–30 days ₹500, 31–60 ₹2,000, 91–180 ₹3,000, total ₹5,500. As on yesterday (the ₹500 not yet received): 1–30 ₹1,000, total ₹6,000.
const { party, editParty } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const ymd = days => new Date(Date.now() + 19800000 - days * 864e5).toISOString().slice(0, 10);   // India date, days ago
module.exports = function duesBooks(B) {
  const { dt, exec, accMgr, acct } = B;
  const g0 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 0).id;
  let training = ok(api('items.save', { kind: 'service', base_uom: 'NOS', name: 'Safety training', hsn_sac: '999293', tax_code_id: g0, rate: 1000 }, dt), 'nil item').item;
  ok(api('items.verifyTax', { id: training.id, version: training.version }, acct), 'v');
  training = Store.get('mdm.item', training.id);
  const x = ok(api('parties.save', party({ name: 'Varghese Dues', phone: '9847066666', party_type: 'individual', segment: 'retailer' }), exec), 'dues customer').party;
  ok(editParty(accMgr, x.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'credit');
  const dues = { partyId: x.id, id: Store.find('mdm.customer', c => c.party_id === x.id)[0].id };
  const bill = qty => { const so = ok(api('orders.save', { customerId: dues.id, lines: [{ item_id: training.id, qty }], confirm: true }, exec), 'order').order; return ok(api('invoices.create', { orderId: so.id }, dt), 'bill'); };
  const bills = [bill(1), bill(2), bill(3)];
  const oi = b => Store.find('fin.open_item', o => o.side === 'receivable' && o.document_no === b.no)[0];
  ok(api('receipts.create', { partyId: dues.partyId, amount: 500, mode: 'cash', billIds: [oi(bills[0]).id] }, accMgr), 'receipt');
  [10, 40, 100].forEach((late, i) => { const o = oi(bills[i]); Store.apply('fin.open_item', [], [{ id: o.id, row: Object.assign({}, o, { document_date: ymd(late + 30), due_date: ymd(late) }) }]); });
  Store.forget('fin.open_item'); Store._memo = {};
  return { dues, training, bills, yesterday: ymd(1) };
};
