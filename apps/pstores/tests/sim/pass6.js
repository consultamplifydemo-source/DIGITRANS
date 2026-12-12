// Pass 6: request to pay end to end, a small company's month (Malabar Foods, made up), every figure worked by hand in the comments.
// Requests from production and admin (stock, non-catalogue, service); the store gives what it has, the rest is bought: an RFQ to three
// vendors with sealed quotes, evaluation and award; a rate-contract order (another state: IGST) with an advance; a direct order in bags
// with a discount, freight terms, an amendment up and one down; gate entries, a short and an excess receipt, an inspection with a mandatory
// rejection and its return note, a lab sample; supplier bills with a rate difference held and released, a GSTIN mismatch, TDS on a service
// vendor, reverse charge, a micro (MSME) vendor; a debit note; freight and a transporter's bill on goods still in inspection; payments by
// bank and in cash (the s.40A(3) limit), the payment queue, a cheque returned and a refund; a spot and an emergency quick purchase to repaid.
// At the end: stock = stock ledger per item and place, each vendor's ledger = its open items, every journal balances, the input GST list
// (10.30) and the TDS register (10.24) match the bills, the edit-log chain is whole and the integrity check is clean.
const { check, signInAs, addUser, party, done, approvePending } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ');
const r2 = n => Math.round(n * 100) / 100;
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = () => Store.all('mdm.company')[0];
const sys = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], co(), '');
const day = n => dtYmd_(dtAddDays_(dtDay_(), n)), today = day(0);
DT_RANDOM_ = () => 0.99;   // the random lab draw never picks: only the rules (a new vendor's first deliveries) do

// ================= people
const sup = addUser(dt, 'Ravi Admin', 'ravi6@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Thomas Owner', 'thomas6@demo.in', ['OWNER']);
const smgr = addUser(dt, 'Mohan Stores Manager', 'mohan6@demo.in', ['STORE_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya6@demo.in', ['PURCHASE_EXEC']);
const pexec2 = addUser(dt, 'Paul Purchase', 'paul6@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Chandran Stores', 'chandran6@demo.in', ['STOREKEEPER']);
const prod = addUser(dt, 'Suresh Production', 'suresh6@demo.in', ['PROD_SUP']);
const acct = addUser(dt, 'Biju Accounts', 'biju6@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera6@demo.in', ['ACC_MGR']);
const hr = addUser(dt, 'Hari Admin', 'hari6@demo.in', ['HR_MGR']);
const lab = addUser(dt, 'Lata Lab', 'lata6@demo.in', ['LAB']);
const staff = addUser(dt, 'Appu Driver', 'appu6@demo.in', ['STAFF']);
const uid = login => Store.find('mdm.user', u => u.login === login)[0].id;
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); if (!s) throw new Error('no setting ' + key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const setting = k => Config.setting(co().id, k, '');
const led = k => setting(k);

// ================= the company: PAN and the head office's GSTIN (Kerala, 32)
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Malabar Foods Pvt Ltd', pan: 'AAACM6060E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACM6060E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
setS('tds.enabled', 'yes'); setS('sampling.enabled', 'yes'); setS('purchase.gate_entry_required', 'yes'); setS('msme.bank_rate', '6.5');
check('settings for the month: TDS on, lab sampling on, gate entry needed, quotes sealed', setting('tds.enabled') === 'yes' && setting('sampling.enabled') === 'yes' && setting('purchase.gate_entry_required') === 'yes' && setting('rfq.sealed') === 'yes');

// ================= items (Accounts checks each item's tax)
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, tax = n => taxes.find(t => t.rate === n).id;
const mkItem = (b, open) => {
  const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: tax(18) }, b), dt), 'item ' + b.name).item;
  ok(api('items.verifyTax', { id: i.id, version: Store.get('mdm.item', i.id).version }, acct), 'verify ' + b.name);
  if (open) ok(api('items.opening', { id: i.id, qty: open[0], unit_cost: open[1] }, dt), 'opening ' + b.name);
  return Store.get('mdm.item', i.id);
};
const film = mkItem({ name: 'Packing film', hsn_sac: '3920', base_uom: 'KGS', rate: 190, lab_testable: true }, [100, 150]);          // opening 100 kg × ₹150 = ₹15,000
const gloves = mkItem({ name: 'Food gloves', hsn_sac: '6116', tax_code_id: tax(5), rate: 45 }, [50, 40]);                              // opening 50 × ₹40 = ₹2,000
const sugar = mkItem({ name: 'Sugar', hsn_sac: '1701', base_uom: 'KGS', tax_code_id: tax(5), rate: 40, qty_tolerance_pct: 5, conversions: [{ uom: 'BAG', factor: 50 }], purchase_uom: 'BAG' });
const sheet = mkItem({ name: 'Steel sheet 2 mm', hsn_sac: '7208', base_uom: 'KGS', rate: 80 });
Tx.run('t', sys, tx => tx.update('mdm.item', sheet.id, { inspection_required: true }));
const cartons = mkItem({ name: 'Corrugated carton', hsn_sac: '4819', rate: 25 });
const cashew = mkItem({ name: 'Raw cashew nuts', hsn_sac: '0801', base_uom: 'KGS', tax_code_id: tax(5), rate: 150 });
const boiler = mkItem({ name: 'Boiler servicing', kind: 'service', hsn_sac: '998719', rate: 60000 });
check('opening stock: film 100 kg (₹15,000), gloves 50 (₹2,000)', Number(Store.find('purchase.stock_balance', b => b.item_id === film.id)[0].value) === 15000 && Number(Store.find('purchase.stock_balance', b => b.item_id === gloves.id)[0].value) === 2000);
// the GST rate book: Accounts marks 0801 (raw cashew from a grower) as reverse charge
{ const h = ok(api('hsn.list', { q: '0801' }, acct), 'hl').rows.find(x => x.code === '0801'); ok(api('hsn.save', { id: h.id, version: h.version, code: h.code, description: h.description || 'Cashew nuts', tax_code_id: tax(5), reverse_charge: true }, acct), 'rcm'); }

// ================= vendors (entered by Purchase, verified by Accounts)
const vend = (o, more) => {
  const v = ok(api('parties.save', party(Object.assign({ customer: false, vendor: true }, o)), pexec), 'vendor ' + o.name).party;
  ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'verify ' + o.name);
  if (more) Tx.run('t', sys, tx => tx.update('mdm.party', v.id, more));
  return v;
};
const vA = vend({ name: 'Kerala Polymers', gstin: '32AAACK6001F1Z1', pan: 'AAACK6001F', party_type: 'company', phone: '9847600001' });
const vB = vend({ name: 'Cochin Plastics', gstin: '32AAACC6002F1Z2', pan: 'AAACC6002F', party_type: 'company', phone: '9847600002' });
const vC = vend({ name: 'Thrissur Films', gstin: '32AAACT6003F1Z3', pan: 'AAACT6003F', party_type: 'company', phone: '9847600003' });
const vTN = vend({ name: 'Coimbatore Cartons', gstin: '33AAACC6004F1Z4', pan: 'AAACC6004F', party_type: 'company', phone: '9847600004', state: '33', city: 'Coimbatore', pin: '641001' });
const vSugar = vend({ name: 'Kochi Sugar Traders', gstin: '32ABCPS6005K1Z5', pan: 'ABCPS6005K', party_type: 'proprietorship', phone: '9847600005' }, { msme_category: 'micro' });
const vSteel = vend({ name: 'Kochi Steel Mart', gstin: '32AAACK6006F1Z6', pan: 'AAACK6006F', party_type: 'company', phone: '9847600006' });
const vBoiler = vend({ name: 'Thermal Engineers', gstin: '32AAACT6007F1Z7', pan: 'AAACT6007F', party_type: 'company', phone: '9847600007', vendorFields: { vendor_category: 'service_provider' } });
const vFarm = vend({ name: 'Anil Farms', party_type: 'individual', phone: '9847600008' });
const vSafety = vend({ name: 'Kochi Safety Store', gstin: '32ABCPK6009K1Z9', pan: 'ABCPK6009K', phone: '9847600009' });
const vRoad = vend({ name: 'Malabar Roadways', gstin: '32AAACM6010F1Z0', pan: 'AAACM6010F', party_type: 'company', phone: '9847600010', vendorFields: { vendor_category: 'transporter' } });
// Accounts gives Thermal Engineers TDS 393(1) 6(iii) technical services 2 % (was 194J: no single limit, ₹50,000 a year)
const tdsTech = Store.find('mdm.tax_code', t => t.kind === 'tds' && /6\(iii\) technical/.test(t.name))[0];
Tx.run('t', sys, tx => tx.update('mdm.vendor', dtVendorByParty_(vBoiler.id).id, { tds_tax_code_id: tdsTech.id, tds_section: tdsTech.section }));

// ================= 1. requests: production (stock and non-catalogue) and admin (a service)
// R1, production: film 300 kg, gloves 60 (both kept in stock: no approval), silicone spray 6 × ₹450 = ₹2,700 not in the catalogue
// (non-stock ₹2,700 is within the production supervisor's limit): approved at once.
let r1 = ok(api('requests.save', { source: 'production_store', reason: 'Diwali packing run', needed_by: day(7), submit: true,
  lines: [{ item_id: film.id, qty: 300 }, { item_id: gloves.id, qty: 60 }, { description: 'Silicone release spray', qty: 6, rate: 450 }] }, prod), 'r1').request;
check('R1: stock and non-catalogue lines, approved at once', r1.status === 'approved' && r1.lines[2].kind === 'non_catalogue', [r1.status, r1.lines.map(l => l.kind)]);
// R2, admin: boiler servicing ₹60,000 (a service, not kept in stock): the HR manager is L2, limit ₹1,00,000: approved
let r2q = ok(api('requests.save', { reason: 'Annual boiler service before the season', submit: true, lines: [{ item_id: boiler.id, qty: 1, rate: 60000 }] }, hr), 'r2').request;
check('R2: the admin request for a service within the L2 limit is approved', r2q.status === 'approved', r2q.status);
// the store gives what it has: film 100 kg × ₹150 = ₹15,000, gloves 50 × ₹40 = ₹2,000 (₹17,000 out at stock cost)
let pend = ok(api('issues.pending', {}, store), 'ip').find(x => x.id === r1.id);
const ilF = pend.lines.find(l => l.itemId === film.id || l.item === 'Packing film'), ilG = pend.lines.find(l => l.itemId === gloves.id || l.item === 'Food gloves');
check('the store sees film 300 asked / 100 it can give, gloves 60 / 50', ilF && ilF.left === 300 && ilF.canGive === 100 && ilG.left === 60 && ilG.canGive === 50, pend.lines);
const iss = ok(api('issues.create', { requestId: r1.id, lines: [{ lineId: ilF.lineId, qty: 100 }, { lineId: ilG.lineId, qty: 50 }] }, store), 'issue');
check('given at stock cost: ₹15,000 + ₹2,000 = ₹17,000', iss.result.value === 17000, iss.result);
r1 = ok(api('requests.get', { id: r1.id }, prod), 'r1g').request;
check('to buy: film 200, gloves 10, spray 6', r1.lines[0].toBuy === 200 && r1.lines[1].toBuy === 10 && r1.lines[2].toBuy === 6, r1.lines.map(l => l.toBuy));
// Purchase maps the free-text spray line to a new catalogue item (Accounts checks its tax)
const spray = mkItem({ name: 'Silicone release spray', hsn_sac: '3403', rate: 450 });
r1 = ok(api('requests.mapLine', { lineId: r1.lines[2].id, item_id: spray.id }, pexec), 'map').request;
check('the spray line is mapped to an item', r1.lines[2].item_id === spray.id);

// ================= 2. RFQ for the film: three vendors, sealed quotes, evaluation, award
const filmLine = r1.lines[0].id;
let rfq = ok(api('rfq.save', { requestId: r1.id, vendorPartyIds: [vA.id, vB.id, vC.id], reply_by: day(5), terms: 'Delivered Kochi, 30 days' }, pexec), 'rfq');
rfq = ok(api('rfq.issue', { id: rfq.id, version: rfq.version }, pexec), 'rfq issue');
check('RFQ issued to three vendors', rfq.status === 'issued' && rfq.vendors.length === 3, rfq.status);
// quotes typed in by Purchase as the vendors send them:
//   Kerala Polymers 200 × ₹188 = ₹37,600, freight 0 → landed ₹37,600
//   Cochin Plastics 200 × ₹180 = ₹36,000, freight ₹2,000 → landed ₹38,000
//   Thrissur Films 200 × ₹185 less 2 % = 200 × ₹181.30 = ₹36,260, freight 0 → landed ₹36,260 (the lowest)
[[vA, 188, 0, 0], [vB, 180, 2000, 0], [vC, 185, 0, 2]].forEach(([v, rate, fr, disc]) => ok(api('quotes.save', { requestId: r1.id, rfqId: rfq.id, vendorPartyId: v.id, freight: fr, quote_ref: 'Q-' + v.name.slice(0, 4), lines: [{ request_line_id: filmLine, rate, discount_pct: disc }] }, pexec), 'quote ' + v.name));
let rg = ok(api('rfq.get', { id: rfq.id }, owner), 'rfq sealed');
check('sealed: the owner sees three quotes in and no figures until the reply-by date', rg.quotes.length === 3 && rg.quotes.every(q => q.sealed && !q.landed), rg.quotes.map(q => [q.vendor, q.sealed, q.landed]));
let r = api('rfq.award', { id: rfq.id, version: Store.get('purchase.rfq', rfq.id).version, quoteId: Store.find('purchase.supplier_quote', q => q.rfq_id === rfq.id)[0].id, as: 'po' }, pexec2);
check('sealed: another buyer, who typed none of the quotes, cannot award before the date', !r.ok && /sealed/.test(err(r)), err(r));
// the reply-by date passes
Store.apply('purchase.rfq', [], [{ id: rfq.id, row: Object.assign({}, Store.get('purchase.rfq', rfq.id), { reply_by: dtDay_(day(-1)) }) }]); Store.forget('purchase.rfq'); Store._memo = {};
const ev = ok(api('rfq.evaluate', { id: rfq.id }, owner), 'evaluate');
const evLanded = v => (ev.quotes.find(q => q.vendor === v.name) || {}).landed;
check('evaluation by landed cost: Thrissur ₹36,260 < Kerala ₹37,600 < Cochin ₹38,000', evLanded(vC) === 36260 && evLanded(vA) === 37600 && evLanded(vB) === 38000, ev.quotes.map(q => [q.vendor, q.landed, q.rank]));
rg = ok(api('rfq.get', { id: rfq.id }, pexec), 'rfq open');
check('opened: Thrissur Films ranked lowest', rg.quotes[0].vendor === 'Thrissur Films' && rg.quotes[0].lowest, rg.quotes.map(q => [q.vendor, q.landed]));
const aw = ok(api('rfq.award', { id: rfq.id, version: rg.version, quoteId: rg.quotes[0].id, as: 'po' }, pexec), 'award');
let poFilm = ok(api('po.get', { id: aw.poId }, pexec), 'po film').order;
// 200 × ₹185 less 2 % = ₹36,260 + GST 18 % ₹6,526.80 = ₹42,786.80
check('award: a draft order on the RFQ track, ₹36,260 + ₹6,526.80 = ₹42,786.80', poFilm.track === 'rfq' && poFilm.status === 'draft' && poFilm.lines.length === 1 && poFilm.lines[0].net === 181.3 && poFilm.total === 42786.8, [poFilm.track, poFilm.lines.map(l => [l.item, l.qty, l.net]), poFilm.total]);
poFilm = ok(api('po.submit', { id: poFilm.id }, pexec), 'film submit').order;
check('₹42,786.80 waits for someone else to approve, never the sender', poFilm.status === 'awaiting_approval' && !poFilm.waitingFor.includes('Priya Purchase'), poFilm.waitingFor);
approvePending(poFilm.id);
poFilm = ok(api('po.get', { id: poFilm.id }, pexec), 'film g').order;
check('film order approved', poFilm.status === 'approved');

// ================= 3. other orders
const { approvedPo } = require('./lib.js');
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
const sub = (o, w) => approvedPo(ok(api('po.submit', { id: o.id }, pexec), 'submit ' + w).order, pexec);
const poG = id => ok(api('po.get', { id }, pexec), 'pog').order;
// 3a. rate contract with Coimbatore Cartons (Tamil Nadu, 33): cartons at ₹22, drafted by Purchase, activated by the store manager
let ct = ok(api('contracts.save', { vendorPartyId: vTN.id, valid_from: today, valid_to: day(180), terms: 'Delivered Kochi', lines: [{ item_id: cartons.id, rate: 22, min_qty: 500, max_qty: 20000 }] }, pexec), 'contract').contract;
ct = ok(api('contracts.activate', { id: ct.id, version: ct.version }, smgr), 'activate').contract;
check('rate contract active', ct.status === 'active', ct.status);
// 2,000 cartons × ₹22 = ₹44,000; another state so IGST 18 % ₹7,920; total ₹51,920 (above ₹50,000: L2 approves). 20 % may be paid ahead: ₹10,384
let poCt = ok(api('po.save', { track: 'standard', vendorPartyId: vTN.id, expected_date: day(10), advance_pct: 20, lines: [{ item_id: cartons.id, qty: 2000 }] }, pexec), 'po contract').order;
check('the contract order takes ₹22 and GST 18 %: ₹44,000 + ₹7,920 = ₹51,920', poCt.lines[0].rate === 22 && poCt.total === 51920 && Number(Store.get('purchase.purchase_order', poCt.id).tax_total) === 7920, [poCt.lines[0].rate, poCt.total]);
poCt = sub(poCt, 'ct');
check('contract order approved; ₹10,384 may be paid in advance', poCt.status === 'approved' && poG(poCt.id).advanceAllowed === 10384, [poCt.status, poG(poCt.id).advanceAllowed]);
// 3b. direct order for sugar in bags from the micro vendor: 40 bags × ₹2,000 less 2.5 % = ₹1,950 a bag; ₹78,000 + GST 5 % ₹3,900 = ₹81,900;
//     freight extra on the bill, about ₹1,500
let poSu = ok(api('po.save', { vendorPartyId: vSugar.id, expected_date: day(4), freight_terms: 'extra_on_bill', freight_estimate: 1500, quotes_note: 'Regular supplier, market rate checked',
  lines: [{ item_id: sugar.id, qty: 40, uom: 'BAG', rate: 2000, discount_pct: 2.5 }] }, pexec), 'po sugar').order;
check('sugar: 40 bags at ₹1,950 net, ₹78,000 + ₹3,900 = ₹81,900', poSu.lines[0].net === 1950 && poSu.lines[0].uom === 'BAG' && poSu.total === 81900, [poSu.lines[0], poSu.total]);
poSu = sub(poSu, 'sugar');
ok(api('po.dispatch', { id: poSu.id, version: Store.get('purchase.purchase_order', poSu.id).version, method: 'email' }, pexec), 'disp');
// amendment down: 36 bags applies at once → 36 × ₹1,950 = ₹70,200 + ₹3,510 = ₹73,710
let am = ok(api('po.amend', { id: poSu.id, version: Store.get('purchase.purchase_order', poSu.id).version, reason: 'Store has room for 36 bags', lines: [{ id: poSu.lines[0].id, qty: 36 }] }, pexec), 'am down');
check('amendment down (40 → 36 bags) applies at once: ₹73,710', am.result.status === 'applied' && am.order.lines[0].qty === 36 && am.order.total === 73710, [am.result, am.order.total]);
// amendment up: the vendor's rate goes to ₹2,040 less 2.5 % = ₹1,989; 36 × ₹1,989 = ₹71,604 + 5 % ₹3,580.20 = ₹75,184.20; someone senior approves
am = ok(api('po.amend', { id: poSu.id, version: am.order.version, reason: 'Sugar price up at the mill', lines: [{ id: poSu.lines[0].id, rate: 2040 }] }, pexec), 'am up');
check('amendment up waits for approval, the order unchanged meanwhile', am.result.status === 'awaiting_approval' && am.order.lines[0].rate === 2000, am.result);
const apA = ok(api('approvals.list', {}, smgr), 'al').find(a => a.order && /amendment 2/.test(a.order.no));
check('the store manager sees the amendment to approve', !!apA);
ok(api('approvals.decide', { stepId: apA.stepId, version: apA.version, decision: 'approve' }, smgr), 'am ok');
poSu = poG(poSu.id);
check('amendment approved: ₹1,989 net, ₹75,184.20', poSu.lines[0].net === 1989 && poSu.total === 75184.2 && poSu.status === 'approved', [poSu.lines[0].net, poSu.total, poSu.status]);
// 3c. steel sheet (inspected on arrival): 1,000 kg × ₹70 = ₹70,000 + 18 % ₹12,600 = ₹82,600; we pay the transporter, about ₹2,000
let poSt = sub(ok(api('po.save', { vendorPartyId: vSteel.id, expected_date: day(3), freight_terms: 'we_pay_transporter', freight_estimate: 2000, quotes_note: 'Only local stockist of 2 mm sheet', lines: [{ item_id: sheet.id, qty: 1000, rate: 70 }] }, pexec), 'po steel').order, 'steel');
check('steel order approved, ₹82,600', poSt.status === 'approved' && poSt.total === 82600, poSt.total);
// 3d. R1's gloves 10 × ₹42 = ₹420 + 5 % ₹21, spray 6 × ₹450 = ₹2,700 + 18 % ₹486: ₹3,627 (L3 approves)
let poSf = sub(ok(api('po.save', { requestId: r1.id, vendorPartyId: vSafety.id, expected_date: day(2), lines: [{ item_id: gloves.id, qty: 10, rate: 42, request_line_id: r1.lines[1].id }, { item_id: spray.id, qty: 6, rate: 450, request_line_id: r1.lines[2].id }] }, pexec), 'po safety').order, 'safety');
check('safety order from the request, ₹3,627', poSf.status === 'approved' && poSf.total === 3627, poSf.total);
// 3e. R2's boiler service ₹60,000 + 18 % ₹10,800 = ₹70,800
let poBo = sub(ok(api('po.save', { requestId: r2q.id, vendorPartyId: vBoiler.id, expected_date: day(5), quotes_note: 'The boiler maker\'s own service agent', lines: [{ item_id: boiler.id, qty: 1, rate: 60000, request_line_id: r2q.lines[0].id }] }, pexec), 'po boiler').order, 'boiler');
check('service order approved, ₹70,800', poBo.status === 'approved' && poBo.type === 'service' && poBo.total === 70800, [poBo.type, poBo.total]);
// 3f. raw cashew from a grower (no GSTIN; 0801 is reverse charge): 500 kg × ₹150 = ₹75,000; the order total holds the 5 % ₹3,750 as tax
let poCa = sub(ok(api('po.save', { vendorPartyId: vFarm.id, expected_date: day(2), quotes_note: 'Season crop, farm gate price', lines: [{ item_id: cashew.id, qty: 500, rate: 150 }] }, pexec), 'po cashew').order, 'cashew');
check('cashew order approved', poCa.status === 'approved', poCa.status);

// ================= 4. money ahead: an advance against the carton order; an advance on account to the steel stockist and part of it refunded
const pay = (partyId, amount, extra) => api('payments.create', Object.assign({ partyId, amount, mode: 'neft_rtgs', instrument_no: 'UTR-' + partyId.slice(0, 4) + '-' + amount, payment_date: today, bank_account_id: bank.id }, extra || {}), acct);
r = pay(vTN.id, 10385, { poId: poCt.id });
check('an advance above the ₹10,384 allowed on the carton order is refused', !r.ok && /10,384|10384/.test(err(r)), err(r));
const advCt = ok(pay(vTN.id, 10384, { poId: poCt.id }), 'adv ct');
check('₹10,384 paid against the carton order', poG(poCt.id).advancePaid === 10384, poG(poCt.id).advancePaid);
const advSt = ok(pay(vSteel.id, 20000), 'adv steel');
const advStPay = Store.find('fin.payment', x => x.party_id === vSteel.id && Number(x.amount) === 20000)[0];
// the stockist sends ₹5,000 back by UPI: ₹15,000 of the advance stays on account
const rf = ok(api('payments.refund', { paymentId: advStPay.id, amount: 5000, mode: 'upi', instrument_no: 'UPI-RF-11', reason: 'Order cut to one load, part of the advance sent back', bank_account_id: bank.id }, acct), 'refund');
const advOi = () => Store.find('fin.open_item', o => o.party_id === vSteel.id && o.kind === 'payment')[0];
check('refund ₹5,000 posted: ₹15,000 of the advance left on account', advOi() && Number(advOi().balance) === -15000, advOi() && advOi().balance);
r = api('payments.refund', { paymentId: advStPay.id, amount: 15001, mode: 'upi', instrument_no: 'UPI-RF-12', reason: 'More than left', bank_account_id: bank.id }, acct);
check('a refund above what is left of the advance is refused', !r.ok, err(r));

// ================= 5. checklists: steel thickness is mandatory on receipt; the film's gauge is tested by the lab
const clSt = ok(api('checklists.save', { itemId: sheet.id, kind: 'receiving', params: [{ parameter: 'Thickness', unit: 'mm', kind: 'number', min: 1.9, max: 2.1, mandatory: true }, { parameter: 'Surface rust', kind: 'grade', mandatory: false }] }, pexec), 'cl steel');
ok(api('checklists.save', { itemId: film.id, kind: 'lab', params: [{ parameter: 'Gauge', unit: 'micron', kind: 'number', min: 48, max: 52, mandatory: true }] }, pexec), 'cl film lab');

// ================= 6. gate entries and receipts (the storekeeper; never the buyer)
const gate = (po, veh, ch) => ok(api('gate.log', { poId: po.id, vehicle_no: veh, challan_no: ch }, store), 'gate ' + ch).result.id;
const grn = (po, lines, ge, extra) => api('grn.create', Object.assign({ poId: po.id, gateEntryId: ge, lines }, extra || {}), store);
const onHand = (id, loc) => r2(Store.find('purchase.stock_balance', b => b.item_id === id && (!loc || b.location_id === loc)).reduce((s, b) => s + Number(b.on_hand), 0));
const value = id => r2(Store.find('purchase.stock_balance', b => b.item_id === id).reduce((s, b) => s + Number(b.value), 0));
r = grn(poFilm, [{ poLineId: poFilm.lines[0].id, qty: 190 }]);
check('no receipt without the gate entry', !r.ok && /gate/.test(err(r)), err(r));
r = api('grn.create', { poId: poFilm.id, gateEntryId: gate(poFilm, 'KL08AB1001', 'TF/901'), lines: [{ poLineId: poFilm.lines[0].id, qty: 190, challan_qty: 200 }] }, pexec);
check('the buyer may not receive her own order', !r.ok, err(r));
// film short: 190 of 200 kg (the challan says 200), at ₹181.30 = ₹34,447 into stock
const gFilm = ok(grn(poFilm, [{ poLineId: poFilm.lines[0].id, qty: 190, challan_qty: 200 }], Store.find('purchase.gate_entry', e => e.challan_no === 'TF/901')[0].id), 'grn film').result;
check('film short: 190 kg in at ₹181.30 = ₹34,447; 10 kg still due on the order', onHand(film.id) === 190 && value(film.id) === 34447 && poG(poFilm.id).status === 'part_received', [onHand(film.id), value(film.id), poG(poFilm.id).status]);
check('a new vendor\'s first delivery is sampled for the lab', gFilm.samples.length === 1 && gFilm.samples[0].selected && gFilm.samples[0].decision === 'mandatory', gFilm.samples);
// sugar excess: 37 bags against 36 (2.8 %, within the 5 % allowed): 1,850 kg; 37 × ₹1,989 = ₹73,593 into stock (₹39.78 a kg)
r = grn(poSu, [{ poLineId: poSu.lines[0].id, qty: 38 }], gate(poSu, 'KL07SU1', 'KS/77'));
check('38 bags (5.6 % over) is more than the 5 % allowed: refused', !r.ok, err(r));
const gSu = ok(grn(poSu, [{ poLineId: poSu.lines[0].id, qty: 37 }], Store.find('purchase.gate_entry', e => e.challan_no === 'KS/77')[0].id), 'grn sugar').result;
check('sugar: 37 bags = 1,850 kg in at ₹73,593; the order is received', onHand(sugar.id) === 1850 && value(sugar.id) === 73593 && poG(poSu.id).status === 'received', [onHand(sugar.id), value(sugar.id), poG(poSu.id).status]);
// cartons 2,000 × ₹22 = ₹44,000; safety goods: gloves 10 × ₹42 = ₹420, spray 6 × ₹450 = ₹2,700; cashew 500 kg × ₹150 = ₹75,000
ok(grn(poCt, [{ poLineId: poCt.lines[0].id, qty: 2000 }], gate(poCt, 'TN38CT55', 'CC/1201')), 'grn ct');
ok(grn(poSf, poSf.lines.map(l => ({ poLineId: l.id, qty: l.qty })), gate(poSf, 'KL07SF2', 'KSS/45')), 'grn sf');
ok(grn(poCa, [{ poLineId: poCa.lines[0].id, qty: 500 }], gate(poCa, 'KL10FA3', 'AF/1')), 'grn ca');
check('cartons ₹44,000, gloves 10 more (₹420), spray ₹2,700, cashew ₹75,000 in stock', value(cartons.id) === 44000 && onHand(gloves.id) === 10 && value(gloves.id) === 420 && value(spray.id) === 2700 && value(cashew.id) === 75000, [value(cartons.id), onHand(gloves.id), value(gloves.id), value(spray.id), value(cashew.id)]);
// the boiler service is confirmed done by the admin manager who asked (no gate for a service)
const gBo = ok(api('grn.create', { poId: poBo.id, lines: [{ poLineId: poBo.lines[0].id, qty: 1 }] }, hr), 'svc done');
check('the service is confirmed by the requester; the order received', poG(poBo.id).status === 'received', poG(poBo.id).status);
// steel load 1: 600 kg, waiting for inspection; freight ₹1,200 paid to the lorry on arrival → all held in 1480
const gSt1 = ok(grn(poSt, [{ poLineId: poSt.lines[0].id, qty: 600 }], gate(poSt, 'KL07ST1', 'KSM/31')), 'grn st1').result;
check('steel load 1 waits for inspection, nothing in stock', onHand(sheet.id) === 0 && Store.find('purchase.grn_line', l => l.goods_receipt_id === gSt1.id)[0].inspection === 'pending');
const ledBal = id => r2(Store.find('fin.journal_line', l => l.ledger_id === id && !l.deleted_at).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
const L1480 = led('ledger.freight_pending'), L5330 = Store.find('mdm.ledger', l => String(l.code) === '5330')[0].id;
const fp1 = ok(api('freight.pay', { grnId: gSt1.id, transporter_name: 'Ravi Lorry Service', transporter_pan: 'ABCPR6011K', lr_no: 'LR-31', amount: 1200, gst_mode: 'none', tds_mode: 'declaration', mode: 'upi', reference: 'UPI-FR-31', bank_account_id: bank.id }, store), 'freight 1');
check('freight ₹1,200 on goods in inspection: all held in 1480', fp1.held === 1200 && fp1.toStock === 0 && ledBal(L1480) === 1200, [fp1, ledBal(L1480)]);
// the inspector measures 1.7 mm: a mandatory point rejected → the whole 600 kg rejected, a return note; the ₹1,200 goes to freight inward
let ip = ok(api('inspect.pending', {}, prod), 'ip').pending.find(x => x.grn === gSt1.no);
const P = n => ip.checklist.params.find(x => x.parameter === n).id;
ok(api('inspect.save', { id: ip.id, version: ip.version, checks: [{ paramId: P('Thickness'), observed: '1.7' }, { paramId: P('Surface rust'), observed: 'good' }] }, prod), 'inspect st1');
const gl1 = Store.find('purchase.grn_line', l => l.goods_receipt_id === gSt1.id)[0];
check('1.7 mm: the mandatory thickness fails, all 600 kg rejected, nothing in stock', gl1.outcome === 'full_reject' && Number(gl1.rejected_qty) === 600 && Number(gl1.accepted_qty) === 0 && onHand(sheet.id) === 0, [gl1.outcome, gl1.rejected_qty]);
const rnRow = Store.find('purchase.return_note', x => x.goods_receipt_id === gSt1.id)[0];
const rn = rnRow && ok(api('returns.get', { id: rnRow.id }, store), 'rn');
check('a return note for the 600 kg names the vendor and the failed point', rn && rn.vendor.name === 'Kochi Steel Mart' && rn.lines[0].qty === 600 && /Thickness/.test(rn.lines[0].findings), rn && rn.lines);
check('the held ₹1,200 moved to freight inward; 1480 clear', ledBal(L1480) === 0 && ledBal(L5330) === 1200, [ledBal(L1480), ledBal(L5330)]);
check('the 600 kg rejected stay due on the order', poG(poSt.id).status === 'approved' || poG(poSt.id).status === 'part_received', poG(poSt.id).status);
// steel load 2: the full 1,000 kg; the transporter's bill ₹2,000 + 18 % ₹360 = ₹2,360 for it → ₹2,000 held
const gSt2 = ok(grn(poSt, [{ poLineId: poSt.lines[0].id, qty: 1000 }], gate(poSt, 'KL07ST2', 'KSM/38')), 'grn st2').result;
const lc = ok(api('landed.save', { charge_kind: 'freight', charge_party_id: vRoad.id, vendor_bill_no: 'MR-601', vendor_bill_date: today, basis: 'value', amount: 2000, tax_code_id: tax(18), grnIds: [gSt2.id] }, acct), 'landed');
check('transporter\'s bill: ₹2,000 held, GST ₹360, payable ₹2,360', lc.held === 2000 && lc.tax === 360 && lc.total === 2360 && ledBal(L1480) === 2000, [lc.held, lc.tax, lc.total, ledBal(L1480)]);
ip = ok(api('inspect.pending', {}, prod), 'ip2').pending.find(x => x.grn === gSt2.no);
ok(api('inspect.save', { id: ip.id, version: ip.version, checks: [{ paramId: P('Thickness'), observed: '2.0' }, { paramId: P('Surface rust'), observed: 'acceptable' }] }, prod), 'inspect st2');
check('load 2 accepted: 1,000 kg at ₹70,000 + the ₹2,000 freight = ₹72,000; 1480 clear', onHand(sheet.id) === 1000 && value(sheet.id) === 72000 && ledBal(L1480) === 0 && poG(poSt.id).status === 'received', [onHand(sheet.id), value(sheet.id), ledBal(L1480), poG(poSt.id).status]);

// ================= 7. the lab sample of the film (blind)
const smp = ok(api('lab.list', {}, store), 'll').open.find(x => x.grn === gFilm.no);
ok(api('lab.collect', { id: smp.id, version: smp.version, sample_qty: '1 m roll cut', method: 'Three cuts across the roll', seal_no: 'SEAL-601', witness: 'Mohan' }, store), 'collect');
ok(api('lab.receive', { id: smp.id, version: Store.get('purchase.lab_sample', smp.id).version, condition: 'Seal intact' }, lab), 'lab recv');
const spec = Store.find('mdm.item_check_param', x => x.item_checklist_id === Store.find('mdm.item_checklist', c => c.item_id === film.id && c.kind === 'lab')[0].id);
const rep = ok(api('lab.report', { id: smp.id, version: Store.get('purchase.lab_sample', smp.id).version, report_ref: 'LAB/26/601', results: [{ paramId: spec[0].id, observed: '50.5' }] }, lab), 'lab rep');
check('the lab passes the film (50.5 micron, inside 48–52)', Store.get('purchase.lab_sample', smp.id).result === 'pass' || Store.get('purchase.lab_sample', smp.id).status === 'reported', Store.get('purchase.lab_sample', smp.id));

// ================= 8. supplier bills (Accounts; never the buyer)
const bill = (po, no, gstin, lines, extra) => api('pbills.create', Object.assign({ poId: po.id, vendor_bill_no: no, vendor_bill_date: today, vendor_gstin: gstin, lines }, extra || {}), acct);
const sb = no => Store.find('purchase.supplier_bill', b => b.vendor_bill_no === no)[0];
const oiOf = no => Store.find('fin.open_item', o => o.side === 'payable' && o.kind === 'bill' && String(o.document_no).indexOf(no) === 0)[0];
const jeOf = (table, id) => Store.find('fin.journal_entry', j => j.source_table === table && j.source_id === id && !j.deleted_at);
const linesOf = je => Store.find('fin.journal_line', l => l.journal_entry_id === je.id);
// 8a. film: 190 kg billed at ₹185 against ₹181.30 on the order (2 %, above the 0.5 % allowed) → held. 190 × ₹185 = ₹35,150 + 18 % ₹6,327 = ₹41,477
r = api('pbills.create', { poId: poFilm.id, vendor_bill_no: 'TF-1001', vendor_bill_date: today, vendor_gstin: '32AAACT6003F1Z3', lines: [{ poLineId: poFilm.lines[0].id, qty: 190, rate: 185 }] }, pexec);
check('the buyer may not enter her own order\'s bill', !r.ok, err(r));
ok(bill(poFilm, 'TF-1001', '32AAACT6003F1Z3', [{ poLineId: poFilm.lines[0].id, qty: 190, rate: 185 }]), 'bill film');
check('film bill held on the rate (₹185 against ₹181.30): ₹41,477, a rate dispute of ₹703 (190 × ₹3.70), nothing posted', sb('TF-1001').status === 'on_hold' && Number(sb('TF-1001').total_value) === 41477 && sb('TF-1001').variance_type === 'rate' && Number(sb('TF-1001').variance_amount) === 703 && !oiOf('PB') && jeOf('purchase.supplier_bill', sb('TF-1001').id).length === 0, [sb('TF-1001').status, sb('TF-1001').total_value, sb('TF-1001').variance_type, sb('TF-1001').variance_amount]);
r = api('pbills.release', { id: sb('TF-1001').id, version: sb('TF-1001').version, reason: 'x' }, acct);
check('who entered the bill may not accept its difference', !r.ok, err(r));
ok(api('pbills.release', { id: sb('TF-1001').id, version: sb('TF-1001').version, reason: 'Film price rose after the quote; the vendor\'s letter is on file' }, smgr), 'release film');
// posted: Dr goods received ₹34,447 (190 × ₹181.30) + ₹703 onto the film still held, input CGST ₹3,163.50 + SGST ₹3,163.50 / Cr vendor ₹41,477
check('released and posted: the vendor owed ₹41,477; the film now ₹35,150 (₹34,447 + ₹703)', sb('TF-1001').status === 'posted' && Number(Store.find('fin.open_item', o => o.party_id === vC.id && o.kind === 'bill')[0].balance) === 41477 && value(film.id) === 35150, [sb('TF-1001').status, value(film.id)]);
// 8b. safety goods, the GSTIN on the bill mistyped (…1Z8 for …1Z9): held as a GST mismatch; ₹420 + ₹21 + ₹2,700 + ₹486 = ₹3,627
ok(bill(poSf, 'KSS-77', '32ABCPK6009K1Z8', poSf.lines.map(l => ({ poLineId: l.id, qty: l.qty, rate: l.net }))), 'bill sf');
check('GSTIN not the vendor\'s: held, variance gst', sb('KSS-77').status === 'on_hold' && sb('KSS-77').variance_type === 'gst' && /GSTIN/.test(sb('KSS-77').hold_reason), [sb('KSS-77').status, sb('KSS-77').variance_type, sb('KSS-77').hold_reason]);
ok(api('pbills.release', { id: sb('KSS-77').id, version: sb('KSS-77').version, reason: 'Typing slip on the bill; the vendor\'s GSTIN checked on the portal' }, smgr), 'release sf');
check('released: ₹3,627 owed to Kochi Safety Store', sb('KSS-77').status === 'posted' && Number(oiOf('KSS-77') ? oiOf('KSS-77').balance : Store.find('fin.open_item', o => o.party_id === vSafety.id && o.kind === 'bill')[0].balance) === 3627);
// 8c. sugar from the micro vendor: 37 bags × ₹1,989 = ₹73,593; CGST and SGST 2.5 % each = ₹1,839.825 → ₹1,839.83 each; ₹77,272.66 → ₹77,273 (round off ₹0.34)
ok(bill(poSu, 'KST-501', '32ABCPS6005K1Z5', [{ poLineId: poSu.lines[0].id, qty: 37, rate: 1989 }]), 'bill sugar');
const suOi = () => Store.find('fin.open_item', o => o.party_id === vSugar.id && o.kind === 'bill')[0];
check('sugar bill posted: ₹73,593 + ₹3,679.66 = ₹77,273 (round off ₹0.34)', sb('KST-501').status === 'posted' && Number(sb('KST-501').tax_total) === 3679.66 && Number(sb('KST-501').round_off) === 0.34 && Number(sb('KST-501').total_value) === 77273, [sb('KST-501').tax_total, sb('KST-501').round_off, sb('KST-501').total_value]);
check('MSME: the micro vendor must be paid within 15 days of the bill (no term agreed)', suOi().msme_deadline && dtYmd_(suOi().msme_deadline) === day(15), suOi().msme_deadline);
// the sugar vendor's freight, extra on the bill: ₹1,500 + 18 % ₹270 = ₹1,770, onto the sugar in stock (₹73,593 + ₹1,500 = ₹75,093)
const lcSu = ok(api('landed.save', { charge_kind: 'freight', charge_party_id: vSugar.id, vendor_bill_no: 'KST-501F', vendor_bill_date: today, basis: 'value', amount: 1500, tax_code_id: tax(18), grnIds: [gSu.id] }, acct), 'sugar freight');
check('sugar freight ₹1,770 payable, ₹1,500 onto the sugar: ₹75,093', lcSu.total === 1770 && value(sugar.id) === 75093, [lcSu.total, value(sugar.id)]);
// 8d. cartons, Tamil Nadu: ₹44,000 + IGST ₹7,920 = ₹51,920; the ₹10,384 advance is set off at once: ₹41,536 left
ok(bill(poCt, 'CC-2201', '33AAACC6004F1Z4', [{ poLineId: poCt.lines[0].id, qty: 2000, rate: 22 }]), 'bill ct');
const ctOi = Store.find('fin.open_item', o => o.party_id === vTN.id && o.kind === 'bill')[0];
check('carton bill: IGST ₹7,920 (no CGST or SGST), ₹51,920; the advance set off, ₹41,536 left', Number(Store.find('purchase.bill_line', l => l.supplier_bill_id === sb('CC-2201').id)[0].igst) === 7920 && Number(sb('CC-2201').total_value) === 51920 && Number(ctOi.balance) === 41536, [sb('CC-2201').total_value, ctOi.balance]);
// 8e. boiler service: ₹60,000 + 18 % ₹10,800 = ₹70,800; TDS 2 % under 393(1) 6(iii) (above ₹50,000 a year) = ₹1,200; payable ₹69,600
ok(bill(poBo, 'TE-88', '32AAACT6007F1Z7', [{ poLineId: poBo.lines[0].id, qty: 1, rate: 60000 }]), 'bill boiler');
const boOi = Store.find('fin.open_item', o => o.party_id === vBoiler.id && o.kind === 'bill')[0];
check('service bill: ₹70,800 with TDS ₹1,200 kept back; ₹69,600 owed', Number(sb('TE-88').total_value) === 70800 && Number(sb('TE-88').tds_amount) === 1200 && Number(boOi.balance) === 69600, [sb('TE-88').total_value, sb('TE-88').tds_amount, boOi.balance]);
// 8f. cashew from the grower, reverse charge: the grower is owed ₹75,000; we owe GST 5 % ₹3,750 (CGST ₹1,875 + SGST ₹1,875) and take it as input
ok(bill(poCa, 'AF-1', '', [{ poLineId: poCa.lines[0].id, qty: 500, rate: 150 }]), 'bill cashew');
const caOi = Store.find('fin.open_item', o => o.party_id === vFarm.id && o.kind === 'bill')[0];
const caJl = linesOf(jeOf('purchase.supplier_bill', sb('AF-1').id)[0]);
const rcmPay = led('ledger.gst_rcm_payable');
check('reverse charge: the grower owed ₹75,000 (no GST to him); ₹3,750 reverse charge payable and ₹3,750 input', dtBool_(sb('AF-1').reverse_charge) && Number(caOi.balance) === 75000 && r2(caJl.filter(l => l.ledger_id === rcmPay).reduce((s, l) => s + Number(l.credit), 0)) === 3750, [sb('AF-1').reverse_charge, caOi.balance]);
// 8g. steel load 2: ₹70,000 + 18 % ₹12,600 = ₹82,600; the ₹15,000 still on account is used: ₹67,600 left
ok(bill(poSt, 'KSM-B-12', '32AAACK6006F1Z6', [{ poLineId: poSt.lines[0].id, qty: 1000, rate: 70 }]), 'bill steel');
const stOi = Store.find('fin.open_item', o => o.party_id === vSteel.id && o.kind === 'bill')[0];
check('steel bill ₹82,600, the ₹15,000 on account set off: ₹67,600 left', Number(sb('KSM-B-12').total_value) === 82600 && Number(stOi.balance) === 67600 && Number(advOi().balance) === 0, [stOi.balance, advOi().balance]);
r = bill(poSt, 'KSM-B-13', '32AAACK6006F1Z6', [{ poLineId: poSt.lines[0].id, qty: 600, rate: 70 }]);
check('the 600 kg rejected cannot be billed (nothing more accepted)', !r.ok || sb('KSM-B-13').status === 'on_hold', r.ok ? sb('KSM-B-13').hold_reason : err(r));
if (r.ok) ok(api('pbills.cancel', { id: sb('KSM-B-13').id, version: sb('KSM-B-13').version, reason: 'Goods were rejected and sent back' }, accMgr), 'cancel');
r = bill(poSu, 'KST-501', '32ABCPS6005K1Z5', [{ poLineId: poSu.lines[0].id, qty: 1, rate: 1989 }]);
check('the same vendor bill number twice in a year is refused', !r.ok && /already entered/.test(err(r)), err(r));

// ================= 9. a debit note: one bag of sugar found torn, sent back. 1 bag = 50 kg; at stock cost ₹75,093 ÷ 1,850 = ₹40.59 a kg
// (the freight went into the value): 50 kg leave stock at ₹75,093 × 50 ÷ 1,850 = ₹2,029.54. The note is at the bill rate: ₹1,989 +
// CGST and SGST ₹49.725 → ₹49.73 each = ₹2,088.46; the ₹40.54 the stock was worth above the note goes to price differences.
// Set against the sugar bill: ₹77,273 − ₹2,088.46 = ₹75,184.54 still owed; the sugar left ₹75,093 − ₹2,029.54 = ₹73,063.46 for 1,800 kg.
const dn = ok(api('debit.save', { supplier_bill_id: sb('KST-501').id, reason_kind: 'goods_return', note: 'One bag torn, sugar wet', vendor_credit_note_no: 'KST-CN-9', lines: [{ poLineId: poSu.lines[0].id, qty: 1, return_stock: true, location_id: Store.find('purchase.stock_balance', b => b.item_id === sugar.id && Number(b.on_hand) > 0)[0].location_id }] }, pexec), 'dn');
const dnId = dn.id || (dn.note && dn.note.id) || Store.find('purchase.debit_note', d => d.supplier_bill_id === sb('KST-501').id)[0].id;
r = api('debit.post', { id: dnId, version: Store.get('purchase.debit_note', dnId).version }, pexec);
check('who raised the debit note may not post it', !r.ok, err(r));
ok(api('debit.post', { id: dnId, version: Store.get('purchase.debit_note', dnId).version }, acct), 'dn post');
const dnRow = Store.get('purchase.debit_note', dnId);
check('debit note posted: ₹1,989 + ₹99.46 = ₹2,088.46', dnRow.status === 'posted' && Number(dnRow.taxable_value) === 1989 && Number(dnRow.tax_total) === 99.46 && Number(dnRow.total_value) === 2088.46, [dnRow.status, dnRow.taxable_value, dnRow.tax_total, dnRow.total_value]);
check('the bag left stock at ₹2,029.54: 1,800 kg worth ₹73,063.46', onHand(sugar.id) === 1800 && value(sugar.id) === 73063.46, [onHand(sugar.id), value(sugar.id)]);
check('set against the sugar bill: ₹75,184.54 owed, the note used up', Number(suOi().balance) === 75184.54 && Number(Store.find('fin.open_item', o => o.kind === 'debit_note' && o.party_id === vSugar.id)[0].balance) === 0, suOi().balance);
const pvL = led('ledger.price_variance'), dnJl = linesOf(jeOf('purchase.debit_note', dnId)[0]);
check('the ₹40.54 difference to price differences', r2(dnJl.filter(l => l.ledger_id === pvL).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) === 40.54);

// ---- PART6
done();
