// 3. Buying: production asks for powder, Purchase compares two quotes, the order is approved, received in batches, billed and paid;
// three sheet deliveries are checked against their graded checklists (good, acceptable, rejected on a mandatory point).
const { step } = require('./steps.js');
const { day } = require('../../lib/dates.js');
const P = n => '$p_' + n, I = n => '$i_' + n, nameOf = s => s.replace(/^cr_sheet_(d)_(d)_mm$/, 'CR sheet $1.$2 mm');
const sheetPo = (key, vendor, item, qty, rate, date) => [
  step('po-' + key, 'buyer', 'po.save', { vendorPartyId: P(vendor), po_date: date, expected_date: day(0), lines: [{ item_id: I(item), qty, rate }], quotes_note: 'Regular mill supplier at the rate agreed this quarter', submit: true },
    { label: 'Purchase orders ' + qty + ' kg of ' + nameOf(item) + ' at ₹' + rate + ' (dated ' + date + ')', note: 'No quotes for a regular mill order: the buyer says why, and it goes to the approver.',
      keep: { ['po_' + key]: 'order.id', ['pol_' + key]: 'order.lines.0.id', ['pos_' + key]: 'order.status', ['pon_' + key]: 'order.no', ['wait_' + key]: 'order.waitingFor' } })
];
const approve = (key, who, label) => [
  step('apl-' + key, who, 'approvals.list', {}, { label: ({ gm: 'The General Manager', owner: 'The owner', storem: 'The store manager' }[who] || 'The approver') + ' opens Approvals', keep: { ['ap_' + key]: '[order.no=${pon_' + key + '}].stepId', ['apv_' + key]: '[order.no=${pon_' + key + '}].version' } }),
  step('apd-' + key, who, 'approvals.decide', { stepId: '$ap_' + key, version: '$apv_' + key, decision: 'approve', comment: label }, { label: 'Approved: ' + label })
];
const receive = (key, by, lines, label) => [
  step('grn-' + key, by, 'grn.create', { poId: '$po_' + key, lines }, { label, keep: { ['grn_' + key]: 'result.no' } }),
  step('ip-' + key, 'qc', 'inspect.pending', {}, { label: 'The inspector opens the waiting receipt', keep: { ['in_' + key]: 'pending[grn=${grn_' + key + '}].id', ['inv_' + key]: 'pending[grn=${grn_' + key + '}].version' } })
];
const sheetCheck = (key, item, thick, rust, pack, working) =>
  step('insp-' + key, 'qc', 'inspect.save', { id: '$in_' + key, version: '$inv_' + key, checks: [{ paramId: '$ck_' + item + '_t', observed: String(thick) }, { paramId: '$ck_' + item + '_r', observed: rust }, { paramId: '$ck_' + item + '_p', observed: pack }] },
    { label: 'The inspector enters thickness ' + thick + ' mm, rust ' + rust + ', packing ' + (pack || 'left blank'), working });

module.exports = [
  // ---- powder: request → quotes → order → approval → receipt in batches → inspection → bill → payment
  step('req-powder', 'prod', 'requests.save', { source: 'production_store', reason: 'Powder for this month\'s work orders', needed_by: day(-14), submit: true,
    lines: [{ item_id: I('powder_coat_grey'), qty: 100 }, { item_id: I('powder_coat_ivory'), qty: 80 }] },
    { label: 'Production asks for 100 kg grey and 80 kg ivory powder', note: 'None is in stock, so the request goes to Purchase.', keep: { req_powder: 'request.id', rl_grey: 'request.lines.0.id', rl_ivory: 'request.lines.1.id', req_no: 'request.no' } }),
  step('q-coastal', 'buyer', 'quotes.save', { requestId: '$req_powder', vendorPartyId: P('coastal_powder_coatings'), quote_ref: 'CPC/Q/2231', freight: 0, lines: [{ request_line_id: '$rl_grey', rate: 360 }, { request_line_id: '$rl_ivory', rate: 365 }] },
    { label: 'Quote from Coastal Powder Coatings: ₹360 grey, ₹365 ivory, free delivery' }),
  step('q-kca', 'buyer', 'quotes.save', { requestId: '$req_powder', vendorPartyId: P('kerala_chemicals_and_allied'), quote_ref: 'KCA/226', freight: 0, lines: [{ request_line_id: '$rl_grey', rate: 375 }, { request_line_id: '$rl_ivory', rate: 380 }] },
    { label: 'Quote from Kerala Chemicals and Allied: ₹375 grey, ₹380 ivory', note: 'Above ₹50,000 the company wants three quotes.' }),
  step('q-spectrum', 'buyer', 'quotes.save', { requestId: '$req_powder', vendorPartyId: P('spectrum_paints_and_powders'), quote_ref: 'SPP-778', freight: 1500, lines: [{ request_line_id: '$rl_grey', rate: 355 }, { request_line_id: '$rl_ivory', rate: 370 }] },
    { label: 'Quote from Spectrum Paints and Powders: ₹355 grey, ₹370 ivory, ₹1,500 freight',
      keep: { lowest: 'request.quotes[lowest=true].vendor', q_coastal: 'request.quotes[vendor=Coastal Powder Coatings].id' },
      working: 'Landed cost: Coastal 100 × 360 + 80 × 365 = 65,200; Spectrum 100 × 355 + 80 × 370 + 1,500 = 66,600; Kerala Chemicals 100 × 375 + 80 × 380 = 67,900. Coastal is the lowest.', expect: { vars: { lowest: 'Coastal Powder Coatings' } } }),
  step('po-powder', 'buyer', 'po.save', { quoteId: '$q_coastal', submit: true },
    { label: 'Purchase orders from the lowest quote', keep: { po_powder: 'order.id', pon_powder: 'order.no', pot_powder: 'order.total', pos_powder: 'order.status', wait_powder: 'order.waitingFor', pol_grey: 'order.lines[item_id=${i_powder_coat_grey}].id', pol_ivory: 'order.lines[item_id=${i_powder_coat_ivory}].id' },
      working: '65,200 + 18 % GST 11,736 = 76,936; above ₹50,000 it waits for approval.', expect: { vars: { pot_powder: 76936, pos_powder: 'awaiting_approval' } } }),
  ...approve('powder', 'storem', 'Lowest landed cost of three quotes'),
  step('po-powder-get', 'buyer', 'po.get', { id: '$po_powder' }, { label: 'Purchase reads the order again', keep: { pos2_powder: 'order.status' }, expect: { vars: { pos2_powder: 'approved' } } }),
  ...receive('powder', 'store1', [{ poLineId: '$pol_grey', qty: 100, batch_no: 'CPC-G-1125', mfg_date: day(-20) }, { poLineId: '$pol_ivory', qty: 80, batch_no: 'CPC-I-1125', mfg_date: day(-20) }],
    'The store receives the powder in two batches'),
  step('ip-powder2', 'qc', 'inspect.pending', {}, { label: 'The inspector finds the second line', keep: { in_powder2: 'pending[grn=${grn_powder}&item=Powder coat Ivory].id', inv_powder2: 'pending[grn=${grn_powder}&item=Powder coat Ivory].version', in_powder: 'pending[grn=${grn_powder}&item=Powder coat Grey].id', inv_powder: 'pending[grn=${grn_powder}&item=Powder coat Grey].version' } }),
  step('insp-grey', 'qc', 'inspect.save', { id: '$in_powder', version: '$inv_powder', accepted: 100, rejected: 0 }, { label: 'Grey powder: all 100 kg accepted' }),
  step('insp-ivory', 'qc', 'inspect.save', { id: '$in_powder2', version: '$inv_powder2', accepted: 78, rejected: 2, reason: 'Two kg in a torn bag, damp' }, { label: 'Ivory powder: 78 kg accepted, 2 kg rejected (torn bag)' }),
  step('stock-grey', 'storem', '@stock', { itemId: I('powder_coat_grey') }, { label: 'Stock of grey powder', keep: { grey_qty: 'qty', grey_val: 'value' }, working: '100 kg at ₹360 = ₹36,000.', expect: { vars: { grey_qty: 100, grey_val: 36000 } } }),
  step('bill-powder', 'acct', 'pbills.create', { poId: '$po_powder', vendor_bill_no: 'CPC/1125/0412', vendor_bill_date: day(0), lines: [{ poLineId: '$pol_grey', qty: 100, rate: 360 }, { poLineId: '$pol_ivory', qty: 78, rate: 365 }] },
    { label: 'Accounts enters Coastal\'s bill for what was accepted', keep: { pb_powder: 'id', pbs_powder: 'status', pbt_powder: 'total' },
      working: '100 × 360 + 78 × 365 = 64,470 + 18 % 11,604.60 = 76,074.60, rounded to ₹76,075; the three-way match is clean, so it posts.', expect: { vars: { pbs_powder: 'posted', pbt_powder: 76075 } } }),
  step('pay-powder', 'acct', 'payments.create', { partyId: P('coastal_powder_coatings'), amount: '$pbt_powder', mode: 'neft_rtgs', instrument_no: 'UTR' + day(0).replace(/-/g, '') + '01' },
    { label: 'Accounts pays Coastal by bank transfer' }),
  // ---- sheet deliveries against graded checklists
  ...sheetPo('cr10', 'malabar_steel_traders', 'cr_sheet_1_0_mm', 3000, 58, day(-18)),
  ...approve('cr10', 'owner', 'Regular sheet order; ₹2,05,320 is above ₹2,00,000, so it is the owner who approves'),
  ...receive('cr10', 'store1', [{ poLineId: '$pol_cr10', qty: 3000 }], 'The store receives 3,000 kg of CR sheet 1.0 mm'),
  sheetCheck('cr10', 'cr_sheet_1_0_mm', 0.99, 'good', 'pass', '0.99 mm is inside the good band 0.96 – 1.04; rust good; packing passed: graded good, all 3,000 kg accepted.'),
  step('stock-cr10', 'storem', '@stock', { itemId: I('cr_sheet_1_0_mm') }, { label: 'Stock of CR sheet 1.0 mm', keep: { cr10_qty: 'qty' }, working: '2,500 kg opening + 3,000 kg = 5,500 kg.', expect: { vars: { cr10_qty: 5500 } } }),
  step('bill-cr10', 'acct', 'pbills.create', { poId: '$po_cr10', vendor_bill_no: 'MST/4520', vendor_bill_date: day(0), lines: [{ poLineId: '$pol_cr10', qty: 3000, rate: 58 }] },
    { label: 'Accounts enters Malabar\'s bill', keep: { pbs_cr10: 'status', pbt_cr10: 'total' }, working: '3,000 × 58 = 1,74,000 + 18 % = 2,05,320.', expect: { vars: { pbs_cr10: 'posted', pbt_cr10: 205320 } } }),
  ...sheetPo('cr12', 'cochin_iron_and_steel', 'cr_sheet_1_2_mm', 1500, 64, day(-12)),
  ...approve('cr12', 'storem', 'Sheet for almirah bodies'),
  ...receive('cr12', 'store2', [{ poLineId: '$pol_cr12', qty: 1500 }], 'The store receives 1,500 kg of CR sheet 1.2 mm'),
  sheetCheck('cr12', 'cr_sheet_1_2_mm', 1.13, 'acceptable', '', '1.13 mm is inside the limits 1.10 – 1.30 but below the good band 1.15 – 1.25: acceptable; rust acceptable; packing left blank (optional): accepted, graded acceptable.'),
  step('stock-cr12', 'storem', '@stock', { itemId: I('cr_sheet_1_2_mm') }, { label: 'Stock of CR sheet 1.2 mm', keep: { cr12_qty: 'qty' }, working: '2,500 + 1,500 = 4,000 kg.', expect: { vars: { cr12_qty: 4000 } } }),
  ...sheetPo('cr08', 'cochin_iron_and_steel', 'cr_sheet_0_8_mm', 2000, 64, day(-9)),
  ...approve('cr08', 'storem', 'Sheet for shelf panels'),
  ...receive('cr08', 'store2', [{ poLineId: '$pol_cr08', qty: 2000 }], 'The store receives 2,000 kg of CR sheet 0.8 mm'),
  sheetCheck('cr08', 'cr_sheet_0_8_mm', 0.71, 'good', 'pass', '0.71 mm is below the minimum 0.74, and thickness is mandatory: all 2,000 kg are rejected, whatever rust and packing say; a return note goes with the lorry.'),
  step('stock-cr08', 'storem', '@stock', { itemId: I('cr_sheet_0_8_mm') }, { label: 'Stock of CR sheet 0.8 mm', keep: { cr08_qty: 'qty' }, working: 'Nothing accepted: still the 2,500 kg opening stock.', expect: { vars: { cr08_qty: 2500 } } }),
  step('rn-cr08', 'storem', '@count', { table: 'purchase.return_note', field: 'vendor_party_id', value: P('cochin_iron_and_steel') }, { label: 'Return notes to Cochin Iron and Steel', keep: { rn_cochin: 'count' }, expect: { vars: { rn_cochin: 1 } } })
];
