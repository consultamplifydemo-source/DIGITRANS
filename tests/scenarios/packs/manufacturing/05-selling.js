// 5. Selling: a quotation that becomes an order and meets a credit hold; a discount above the salesperson's limit; deliveries,
// bills and receipts; a returned almirah with a credit note; a big order that material planning turns into work orders.
const { D, step } = require('./steps.js');
const { day } = require('../../lib/dates.js');
const I = n => '$i_' + D.slug(n), P = n => '$p_' + D.slug(n), C = n => '$c_' + D.slug(n);
const approve = (key, who, comment) => [
  step('apl-' + key, who, 'approvals.list', {}, { label: ({ salesm: 'The sales manager', accm: 'The Accounts manager', gm: 'The General Manager' }[who] || who) + ' opens Approvals',
    keep: { ['ap_' + key]: '[order.no=${son_' + key + '}].stepId', ['apv_' + key]: '[order.no=${son_' + key + '}].version' } }),
  step('apd-' + key, who, 'approvals.decide', { stepId: '$ap_' + key, version: '$apv_' + key, decision: 'approve', comment }, { label: 'Approved: ' + comment })
];
const deliver = (key, lines, label) => [
  step('dp-' + key, 'store1', 'deliveries.pending', {}, { label: 'The store sees the order waiting to go', keep: Object.assign({}, ...lines.map((l, i) => ({ ['sol_' + key + i]: '[id=${so_' + key + '}].lines.' + i + '.soLineId' }))) }),
  step('dl-' + key, 'store1', 'deliveries.create', { orderId: '$so_' + key, lines: lines.map((q, i) => ({ soLineId: '$sol_' + key + i, qty: q })) }, { label })
];
const bill = (key, who, working, total) => step('inv-' + key, who, 'invoices.create', { orderId: '$so_' + key },
  { label: 'The bill is made', keep: { ['inv_' + key]: 'id', ['invn_' + key]: 'no', ['invt_' + key]: 'total' }, working, expect: total ? { vars: { ['invt_' + key]: total } } : undefined });

module.exports = [
  // ---- 1. Lulu: quotation → order → credit hold (an old bill is overdue) → released by Accounts → delivered, billed, paid
  step('qt-lulu', 'sales1', 'cq.save', { customerId: C('Lulu Office Systems'), valid_until: day(10), ready: true, lines: [{ item_id: I('Slotted angle rack 5-shelf'), qty: 8, manual_discount_pct: 2 }] },
    { label: 'Sales quotes Lulu Office Systems for 8 five-shelf racks at 2 % off', keep: { qt_lulu: 'quote.id', qtv_lulu: 'quote.version', qts_lulu: 'quote.status', qtt_lulu: 'quote.total' },
      working: '8 × 6,200 = 49,600 − 2 % = 48,608 + 18 % 8,749.44 = 57,357.44; 2 % is within a sales executive\'s limit, so it is approved at once.', expect: { vars: { qts_lulu: 'approved' } } }),
  step('qts-lulu', 'sales1', 'cq.send', { id: '$qt_lulu', how: 'print' }, { label: 'Sales prints the quotation for the customer', keep: { qtv_lulu: 'quote.version' } }),
  step('qto-lulu', 'sales1', 'cq.order', { id: '$qt_lulu', version: '$qtv_lulu' }, { label: 'Lulu accepts: the quotation becomes a draft order', keep: { so_lulu: 'orderId', son_lulu: 'orderNo' } }),
  step('cf-lulu', 'sales1', 'orders.confirm', { id: '$so_lulu' }, { label: 'Sales confirms the order', keep: { cfs_lulu: 'order.status', cfw_lulu: 'order.waitingFor' },
    working: 'Lulu\'s old bill KSI/25-26/0891 fell due 20 days ago, more than the 7 days\' grace: the order is held for credit.', expect: { vars: { cfs_lulu: 'credit_hold' } } }),
  ...approve('lulu', 'accm', 'Spoke to Lulu: they pay the old bill today'),
  step('rc-lulu-old', 'cash', 'receipts.create', { partyId: P('Lulu Office Systems'), amount: 118000, mode: 'neft_rtgs', instrument_no: 'UTR-LULU-0001' }, { label: 'Lulu pays the old bill of ₹1,18,000 by bank transfer' }),
  step('get-lulu', 'sales1', 'orders.get', { id: '$so_lulu', noLookups: true }, { label: 'Sales opens the order again', keep: { st_lulu: 'order.status' }, expect: { vars: { st_lulu: 'confirmed' } } }),
  ...deliver('lulu', [8], 'The store sends the 8 racks'),
  step('st-rack5b', 'storem', '@stock', { itemId: I('Slotted angle rack 5-shelf') }, { label: 'Five-shelf racks left', keep: { rack5_after: 'qty' }, working: '15 − 8 = 7.', expect: { vars: { rack5_after: 7 } } }),
  bill('lulu', 'sales1', '57,357.44 rounded to the rupee: ₹57,357.', 57357),
  // ---- 2. Thrissur: pays its old bill first; 8 % off needs the sales manager; delivered, billed, part paid; one almirah comes back
  step('rc-thr-old', 'cash', 'receipts.create', { partyId: P('Thrissur Furniture Mart'), amount: 64900, mode: 'cheque', instrument_no: '448812' }, { label: 'Thrissur Furniture Mart pays its old bill by cheque' }),
  step('so-thr', 'sales2', 'orders.save', { customerId: C('Thrissur Furniture Mart'), lines: [{ item_id: I('Steel almirah 2-door'), qty: 4, manual_discount_pct: 8 }] },
    { label: 'Sales takes an order for 4 two-door almirahs at 8 % off', keep: { so_thr: 'order.id', son_thr: 'order.no' } }),
  step('cf-thr', 'sales2', 'orders.confirm', { id: '$so_thr' }, { label: 'Sales confirms it', keep: { cfs_thr: 'order.status', cfw_thr: 'order.waitingFor' },
    working: '8 % is above a sales executive\'s 2 %: the order waits for someone allowed 10 %.', expect: { vars: { cfs_thr: 'awaiting_approval' } } }),
  ...approve('thr', 'salesm', 'Festival order from a regular dealer'),
  step('get-thr', 'sales2', 'orders.get', { id: '$so_thr', noLookups: true }, { label: 'The order after approval', keep: { st_thr: 'order.status' }, expect: { vars: { st_thr: 'confirmed' } } }),
  ...deliver('thr', [4], 'The store sends the 4 almirahs'),
  bill('thr', 'sales2', '4 × 11,800 = 47,200 − 8 % = 43,424 + 18 % 7,816.32 = 51,240.32, rounded: ₹51,240.', 51240),
  step('rc-thr', 'cash', 'receipts.create', { partyId: P('Thrissur Furniture Mart'), amount: 20000, mode: 'upi', instrument_no: 'UPI-77120' }, { label: 'Thrissur pays ₹20,000 by UPI on account' }),
  step('cs-thr', 'sales2', 'credit.sources', { partyId: P('Thrissur Furniture Mart') }, { label: 'Sales opens the bills that can be credited', keep: { cn_inv: 'bills[no=${invn_thr}].id', cn_line: 'bills[no=${invn_thr}].lines.0.id' } }),
  step('cn-thr', 'sales2', 'credit.save', { invoice_id: '$cn_inv', reason_kind: 'goods_return', note: 'Door dented in transit', lines: [{ invoiceLineId: '$cn_line', qty: 1 }] },
    { label: 'One almirah comes back with a dented door: a credit note for it', keep: { cn_thr: 'id', cnv_thr: 'version' } }),
  step('aw-thr', 'store1', 'credit.awaited', {}, { label: 'The store sees the almirah coming back', keep: { aw_ver: '[id=${cn_thr}].version', aw_line: '[id=${cn_thr}].lines.0.id', aw_loc: '[id=${cn_thr}].locations.0.id' } }),
  step('rcv-thr', 'store1', 'credit.receive', { id: '$cn_thr', version: '$aw_ver', lines: [{ lineId: '$aw_line', qty: 1, condition: 'damaged', location_id: '$aw_loc' }] }, { label: 'The store counts the almirah in as damaged (it does not go back into stock)', keep: { cnv_thr: 'version' } }),
  step('cnp-thr', 'acct', 'credit.post', { id: '$cn_thr', version: '$cnv_thr' }, { label: 'Accounts posts the credit note', keep: { cnt_thr: 'total' },
    working: 'One almirah at the billed price: 11,800 − 8 % = 10,856 + 18 % 1,954.08 = 12,810.08.' }),
  // ---- 3. Ernakulam Warehousing: 10 six-shelf racks, only 6 in stock; material planning makes the rest
  step('so-ekm', 'sales1', 'orders.save', { customerId: C('Ernakulam Warehousing'), lines: [{ item_id: I('Slotted angle rack 6-shelf'), qty: 10, promised_date: day(12) }], confirm: true },
    { label: 'Ernakulam Warehousing orders 10 six-shelf racks for delivery in 12 days', keep: { so_ekm: 'order.id', son_ekm: 'order.no', st_ekm: 'order.status' },
      working: 'Old due ₹2,12,400 + this order 10 × 7,100 × 1.18 = 83,780 = 2,96,180, inside the ₹4,00,000 limit; the old bill is 5 days late, within the 7 days\' grace.', expect: { vars: { st_ekm: 'confirmed' } } }),
  step('mrp', 'prod', 'mrp.run', {}, { label: 'Production runs material planning', keep: { mrp_rack6: 'rows[item=Slotted angle rack 6-shelf].qty', mrp_panel: 'rows[item=Rack shelf panel 900 mm].qty' },
    working: '10 racks wanted, 6 in stock: 4 short. The rack keeps a reorder level of 5, so planning makes 5 − (6 − 10) = 9, and the reorder quantity 10 is more: make 10. 10 racks × 6 panels = 60 panels; 10 in stock: make 50.', expect: { vars: { mrp_rack6: 10, mrp_panel: 50 } } }),
  step('mrp-make', 'prod', 'mrp.make', { make: [{ itemId: I('Slotted angle rack 6-shelf'), qty: 10 }, { itemId: I('Rack shelf panel 900 mm'), qty: 50 }] },
    { label: 'Production makes the two planned work orders', keep: { mrp_orders: 'orders' } })
];
