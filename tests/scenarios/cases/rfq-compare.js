// Choosing a quote after an RFQ, one item, three vendors, with the weightage of the parameters (Drop 19.28's Compare and choose).
// Two vendors have a purchase history this month, so they have a vendor rating; the third is new. The first RFQ is left with its
// quotes in, waiting for someone to compare and choose on the screen; the second is compared, given its own weights, awarded to a
// quote that is not the lowest landed cost (with a reason) and turned into a purchase order.
const { day } = require('../lib/dates.js'), { pan, gstin, mobile } = require('../lib/ids.js');
const L = { req: 'req.rfq@scenario.test', buyer: 'buyer.rfq@scenario.test', store: 'store.rfq@scenario.test', acct: 'acct.rfq@scenario.test', accm: 'accm.rfq@scenario.test' };
const user = (key, name, roles) => ({ id: 'user-' + key, as: 'dt', do: 'users.save', with: { name, login: L[key], roles }, label: 'Add ' + name + ' (' + roles.join(', ') + ')', expect: { okOrDuplicate: true } });
const V = [['A', 'Kaveri Steels', 'Kochi', '682019'], ['B', 'Malabar TMT Traders', 'Kozhikode', '673001'], ['C', 'Sahyadri Rebars', 'Thrissur', '680001']];
const vendor = ([k, name, city, pin]) => {
  const P = pan(name, 'company');
  return [
    { id: 'vendor' + k, as: L.buyer, do: 'parties.save', label: 'Purchase adds the vendor ' + name,
      with: { name, party_type: 'company', business_category_id: '$biz', gstin: gstin(32, P), pan: P, isCustomer: false, isVendor: true,
        address: { country_code: 'IN', address_line1: 'Industrial Estate', city, state_code: '32', pin_code: pin },
        points: [{ channel: 'mobile', country_code: 'IN', value: mobile(name), label: 'office', is_primary: true }], vendor: { vendor_category: 'goods_supplier' } },
      keep: { ['v' + k]: 'party.id', ['v' + k + 'Ver']: 'party.version' } },
    { id: 'verify' + k, as: L.accm, do: 'parties.verify', with: { id: '$v' + k, version: '$v' + k + 'Ver', checks: { party: ['details'] } }, label: 'Accounts verifies ' + name }
  ];
};
const history = (k, rate, exp, label) => [
  { id: 'hpo' + k, as: L.buyer, do: 'po.save', with: { vendorPartyId: '$v' + k, expected_date: exp, lines: [{ item_id: '$itemId', qty: 100, rate }] }, keep: { ['hpo' + k]: 'order.id', ['hpl' + k]: 'order.lines.0.id' }, label },
  { id: 'hsub' + k, as: L.buyer, do: 'po.submit', with: { id: '$hpo' + k }, label: 'Purchase sends it (below the first approval limit: approved at once)' },
  { id: 'hgrn' + k, as: L.store, do: 'grn.create', with: { poId: '$hpo' + k, lines: [{ poLineId: '$hpl' + k, qty: 100 }] }, label: 'The store receives the 100 kg today' }
];
const quote = (rfq, req, rl, k, rate, freight, days, terms, label, working) => ({ id: rfq + '-q' + k, as: L.buyer, do: 'quotes.save', label, working,
  with: { requestId: '$' + req, rfqId: '$' + rfq, vendorPartyId: '$v' + k, quote_ref: 'Q-' + k + '-' + rfq, freight, delivery_days: days, payment_term_id: '$t' + terms, lines: [{ request_line_id: '$' + rl, rate }] } });

module.exports = {
  title: 'Choosing a quote after an RFQ, with the weightage of the parameters',
  story: 'The production store asks for TMT bars 12 mm. Purchase sends an RFQ to three vendors: Kaveri Steels and Malabar TMT Traders have supplied this month (Kaveri on time, Malabar late), so they have a vendor rating; Sahyadri Rebars is new. Their quotes differ in rate, freight, delivery days and credit. Compare and choose shows, for the one item, landed cost and its rank (which decides) and, for each parameter, the value, its score out of 100, its weight and the points it gives, added up to the secondary score. The first RFQ is left waiting for a person to choose on the screen. The second is given its own weights, awarded to a quote that is not the lowest landed cost with a reason, and becomes a purchase order.',
  steps: [
    { id: 'set', as: 'dt', do: 'settings.list', with: {}, keep: { docsVer: 'settings[key=parties.require_documents].version' }, label: 'Read the settings' },
    { id: 'docs-off', as: 'dt', do: 'settings.save', with: { key: 'parties.require_documents', version: '$docsVer', value: 'no' }, label: 'Party documents not required for this test', note: 'Uploading files is not part of this scenario.', expect: { okOrDuplicate: true } },
    user('req', 'Suresh Production', ['PROD_SUP']), user('buyer', 'Priya Purchase', ['PURCHASE_EXEC']), user('store', 'Manoj Store', ['STOREKEEPER']),
    user('acct', 'Thomas Accountant', ['ACCOUNTANT']), user('accm', 'Sheela Accounts Manager', ['ACC_MGR']),
    { id: 'look', as: 'dt', do: 'items.get', with: {}, keep: { g18: 'taxes[rate=18].id' }, label: 'Look up the 18 % GST rate' },
    { id: 'item', as: 'dt', do: 'items.save', with: { name: 'TMT bar 12 mm (RFQ walk-through)', base_uom: 'KGS', hsn_sac: '7214', rate: 72, tax_code_id: '$g18' }, keep: { itemId: 'item.id', itemVer: 'item.version' }, label: 'Add the item TMT bar 12 mm' },
    { id: 'tax', as: L.acct, do: 'items.verifyTax', with: { id: '$itemId', version: '$itemVer' }, label: 'Accounts checks the item\'s tax' },
    { id: 'kinds', as: L.buyer, do: 'parties.get', with: {}, keep: { biz: 'categories.0.id', t30: 'terms[name=30 days].id', t45: 'terms[name=45 days].id', t60: 'terms[name=60 days].id' }, label: 'Look up the kinds of business and the payment terms' },
    ...V.flatMap(vendor),
    ...history('A', 68, day(0), 'History: Kaveri Steels is ordered 100 kg at ₹68, due today'),
    ...history('B', 67, day(-5), 'History: Malabar TMT Traders is ordered 100 kg at ₹67, due five days ago'),
    { id: 'rating', as: 'dt', do: 'scores.compute', with: {}, keep: { rA: 'rows[vendor=Kaveri Steels].composite', rB: 'rows[vendor=Malabar TMT Traders].composite' }, label: 'Work out this month\'s vendor ratings',
      note: 'Normally done on the 1st for the month before; run here so the ratings exist. Kaveri delivered on time, Malabar five days late; Sahyadri has no deliveries, so it is a new vendor.' },
    // ---- RFQ 1: left waiting for someone to compare and choose
    { id: 'req1', as: L.req, do: 'requests.save', with: { source: 'production_store', lines: [{ item_id: '$itemId', qty: 1000 }], submit: true, confirmDuplicate: true }, keep: { req1: 'request.id', rl1: 'request.lines.0.id', req1No: 'request.no' }, label: 'Production asks for 1,000 kg of TMT bar' },
    { id: 'rfq1', as: L.buyer, do: 'rfq.save', with: { requestId: '$req1', vendorPartyIds: ['$vA', '$vB', '$vC'], reply_by: day(5), terms: 'Delivery to our store; rates before GST' }, keep: { rfq1: 'id', rfq1Ver: 'version', rfq1No: 'no' }, label: 'Purchase makes an RFQ to the three vendors' },
    { id: 'issue1', as: L.buyer, do: 'rfq.issue', with: { id: '$rfq1', version: '$rfq1Ver' }, label: 'Purchase sends the RFQ' },
    quote('rfq1', 'req1', 'rl1', 'A', 69, 1500, 10, 30, 'Kaveri Steels quotes ₹69/kg, freight ₹1,500, 10 days, 30 days credit', '1,000 × 69 = 69,000 + 1,500 = 70,500 landed.'),
    quote('rfq1', 'req1', 'rl1', 'B', 67.5, 2500, 7, 45, 'Malabar TMT Traders quotes ₹67.50/kg, freight ₹2,500, 7 days, 45 days credit', '1,000 × 67.50 = 67,500 + 2,500 = 70,000 landed.'),
    quote('rfq1', 'req1', 'rl1', 'C', 68, 0, 14, 60, 'Sahyadri Rebars quotes ₹68/kg, no freight, 14 days, 60 days credit', '1,000 × 68 = 68,000 landed: the lowest.'),
    { id: 'eval1', as: L.buyer, do: 'rfq.evaluate', with: { id: '$rfq1' }, label: 'Compare and choose: the sheet for the one item',
      keep: { wD: 'weights.share.delivery', wP: 'weights.share.payment', wV: 'weights.share.vendor', low1: 'quotes.0.vendor', cRank: 'quotes[vendor=Sahyadri Rebars].rank', cScore: 'quotes[vendor=Sahyadri Rebars].score',
        aScore: 'quotes[vendor=Kaveri Steels].score', bScore: 'quotes[vendor=Malabar TMT Traders].score', bDelPts: 'quotes[vendor=Malabar TMT Traders].delivery.points', cPayPts: 'quotes[vendor=Sahyadri Rebars].payment.points', itemLow: 'items.0.lowest' },
      working: 'Landed: Sahyadri 68,000 (rank 1), Malabar 70,000, Kaveri 70,500. Delivery days 7, 10, 14 → Malabar 100, Kaveri 57, Sahyadri 0. Credit 45, 30, 60 days → Sahyadri 100, Malabar 50, Kaveri 0. Weights 40/20/40 from the settings; Sahyadri has no rating, so its score uses delivery and credit only (60 of the 100).',
      expect: { vars: { wD: 40, wP: 20, wV: 40, low1: 'Sahyadri Rebars', cRank: 1, bDelPts: 40, itemLow: 67.5 } },
      note: 'RFQ 1 is left here, with its quotes in: open it on the RFQ screen and tap Compare and choose to see the sheet, try other weights and award.' },
    // ---- RFQ 2: compared with its own weights, awarded, ordered
    { id: 'req2', as: L.req, do: 'requests.save', with: { source: 'production_store', lines: [{ item_id: '$itemId', qty: 500 }], submit: true, confirmDuplicate: true }, keep: { req2: 'request.id', rl2: 'request.lines.0.id' }, label: 'Production asks for 500 kg more' },
    { id: 'rfq2', as: L.buyer, do: 'rfq.save', with: { requestId: '$req2', vendorPartyIds: ['$vA', '$vB', '$vC'], reply_by: day(3) }, keep: { rfq2: 'id', rfq2Ver: 'version' }, label: 'Purchase makes a second RFQ to the same three' },
    { id: 'issue2', as: L.buyer, do: 'rfq.issue', with: { id: '$rfq2', version: '$rfq2Ver' }, keep: { rfq2Ver: 'version' }, label: 'Purchase sends it' },
    quote('rfq2', 'req2', 'rl2', 'A', 69, 800, 5, 30, 'Kaveri Steels: ₹69/kg, freight ₹800, 5 days, 30 days credit', '500 × 69 = 34,500 + 800 = 35,300.'),
    quote('rfq2', 'req2', 'rl2', 'B', 68, 900, 4, 45, 'Malabar TMT Traders: ₹68/kg, freight ₹900, 4 days, 45 days credit', '500 × 68 = 34,000 + 900 = 34,900.'),
    quote('rfq2', 'req2', 'rl2', 'C', 68.5, 0, 12, 60, 'Sahyadri Rebars: ₹68.50/kg, no freight, 12 days, 60 days credit', '500 × 68.50 = 34,250: the lowest landed.'),
    { id: 'get2a', as: L.buyer, do: 'rfq.get', with: { id: '$rfq2' }, keep: { rfq2Ver: 'version' }, label: 'Open RFQ 2 with its quotes' },
    { id: 'w2', as: L.buyer, do: 'rfq.weights', with: { id: '$rfq2', version: '$rfq2Ver', weights: { delivery: 60, payment: 10, vendor: 30 } }, keep: { w2D: 'weights.share.delivery' }, label: 'Purchase gives this RFQ its own weights: delivery 60, credit 10, vendor 30',
      note: 'The store is short, so delivery counts most this time. The weights are recorded on the RFQ and in the edit log.', expect: { vars: { w2D: 60 } } },
    { id: 'eval2', as: L.buyer, do: 'rfq.evaluate', with: { id: '$rfq2' }, keep: { low2: 'quotes.0.vendor', best2: 'quotes[secRank=1].vendor', bLanded: 'quotes[vendor=Malabar TMT Traders].landed', cLanded: 'quotes[vendor=Sahyadri Rebars].landed', b2Score: 'quotes[vendor=Malabar TMT Traders].score' },
      label: 'Compare and choose with these weights', working: 'Landed: Sahyadri 34,250 (lowest), Malabar 34,900, Kaveri 35,300. Delivery 4, 5, 12 days → Malabar 100, Kaveri 88, Sahyadri 0.',
      expect: { vars: { low2: 'Sahyadri Rebars', bLanded: 34900, cLanded: 34250 } } },
    { id: 'get2', as: L.buyer, do: 'rfq.get', with: { id: '$rfq2' }, keep: { qB: 'quotes[vendor=Malabar TMT Traders].id', rfq2Ver2: 'version' }, label: 'Open the RFQ to award' },
    { id: 'award-noreason', as: L.buyer, do: 'rfq.award', with: { id: '$rfq2', version: '$rfq2Ver2', quoteId: '$qB', as: 'purchase_order' }, label: 'Purchase tries to award Malabar without a reason', note: 'Malabar is not the lowest landed cost (₹650 more).', expect: { ok: false, field: 'reason' } },
    { id: 'award', as: L.buyer, do: 'rfq.award', with: { id: '$rfq2', version: '$rfq2Ver2', quoteId: '$qB', as: 'purchase_order', reason: 'Delivers in 4 days against 12; the store runs out next week; ₹650 more accepted' }, keep: { poId: 'poId' }, label: 'Purchase awards Malabar TMT Traders with the reason' },
    { id: 'po', as: L.buyer, do: 'po.submit', with: { id: '$poId' }, keep: { poNo: 'order.no', poStatus: 'order.status', poTotal: 'order.total' }, label: 'Purchase sends the purchase order made from the award',
      working: '500 × 68 = 34,000 + 18 % GST 6,120 = 40,120 (the freight is the vendor\'s to bill on the order or with the goods).' },
    { id: 'log', as: 'dt', do: '@count', with: { table: 'purchase.supplier_quote', field: 'rfq_id', value: '$rfq2' }, keep: { q2n: 'count' }, label: 'Count the quotes on RFQ 2', expect: { vars: { q2n: 3 } } }
  ]
};
