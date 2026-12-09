// Fills the simulator with made-up purchase data for the manual's screenshots. Every name here is invented.
const lib = require('../../../tests/sim/lib.js');
const { signInAs, party } = lib;
const PIN = '583920';
const ok = (r, w) => { if (!r || !r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 500)); return r.data; };
const soft = (w, f) => { try { return f(); } catch (e) { console.log('SKIP', w, String(e.message).slice(0, 300)); return null; } };
const ymd = d => Utilities.formatDate(new Date(Date.now() + d * 864e5), 'Asia/Kolkata', 'yyyy-MM-dd');

module.exports = function build() {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  ok(api('modules.apply', { changes: [{ code: 'QC', on: true }, { code: 'X1', on: true }] }, dt), 'modules');
  const people = {
    sup: ['Ravi Nair', 'ravi@demo.in', ['CLIENT_SUPER']], owner: ['Thomas Mathew', 'thomas@demo.in', ['OWNER']], gm: ['Anil Kumar', 'anil@demo.in', ['GM']],
    head: ['Mohan Das', 'mohan@demo.in', ['STORE_MGR']], pexec: ['Priya Menon', 'priya@demo.in', ['PURCHASE_EXEC']], store: ['Chandran K', 'chandran@demo.in', ['STOREKEEPER']],
    acct: ['Biju Varghese', 'biju@demo.in', ['ACCOUNTANT']], accMgr: ['Meera Pillai', 'meera@demo.in', ['ACC_MGR']], lab: ['Lata Joseph', 'lata@demo.in', ['LAB']],
    prod: ['Suresh Babu', 'suresh@demo.in', ['PROD_SUP']] };
  const T = {}, L = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) { T[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'user ' + k).tempPin, PIN); L[k] = login; }
  const setS = (key, value) => soft('set ' + key, () => { const s = ok(api('settings.list', {}, T.sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, T.sup), 'set ' + key); });
  setS('sampling.enabled', 'yes'); setS('purchase.gate_entry_required', 'yes'); setS('purchase.payment_mode', 'queue'); setS('purchase.inspection_by', 'receiver'); setS('rfq.sealed', 'no');

  const taxes = ok(api('items.get', {}, dt), 'tx').taxes; const g18 = taxes.find(t => t.rate === 18).id, g5 = taxes.find(t => t.rate === 5).id;
  const mk = b => { const i = ok(api('items.save', Object.assign({ tax_code_id: g18, base_uom: 'NOS' }, b), dt), 'item ' + b.name).item; ok(api('items.verifyTax', { id: i.id, version: i.version }, T.acct), 'tax ' + b.name); return i; };
  const I = {
    steel: mk({ name: 'Steel sheet 2 mm', hsn_sac: '7208', base_uom: 'KGS', rate: 70, reorder_level: 500, reorder_qty: 1000 }),
    resin: mk({ name: 'Epoxy resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, lab_testable: true, reorder_level: 50, reorder_qty: 100 }),
    gloves: mk({ name: 'Safety gloves', hsn_sac: '6116', tax_code_id: g5, rate: 60, reorder_level: 100, reorder_qty: 500 }),
    boxes: mk({ name: 'Packing boxes', hsn_sac: '4819', rate: 25, inspection_required: true, reorder_level: 200, reorder_qty: 1000 }),
    service: mk({ name: 'Machine servicing', kind: 'service', hsn_sac: '998719', rate: 5000 }) };
  soft('opening', () => { ok(api('items.opening', { id: I.steel.id, qty: 300, unit_cost: 68 }, dt), 'o1'); ok(api('items.opening', { id: I.gloves.id, qty: 80, unit_cost: 55 }, dt), 'o2'); ok(api('items.opening', { id: I.boxes.id, qty: 900, unit_cost: 24 }, dt), 'o3'); });

  const vend = (name, gstin, ph, more) => { const v = ok(api('parties.save', party(Object.assign({ name, gstin, phone: ph, customer: false, vendor: true }, more || {})), T.pexec), 'vendor ' + name).party; soft('verify ' + name, () => ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, T.accMgr), 'ver')); return v; };
  const V = {
    periyar: vend('Periyar Steels', '32AAACP1111F1Z1', '9847100001'), malabar: vend('Malabar Metals', '32AAACM2222F1Z2', '9847100002'),
    polymers: vend('Kerala Polymers', '32AAACK3333F1Z3', '9847100003'), cochin: vend('Cochin Chemicals', '32AAACC4444F1Z4', '9847100004'),
    pack: vend('Thrissur Packaging', '32AAACT5555F1Z5', '9847100005'), service: vend('Vembanad Engineering', '32AAACV6666F1Z6', '9847100006') };

  // Requests in several states
  const R = {};
  R.steel = soft('req steel', () => ok(api('requests.save', { source: 'production_store', reason: 'For order of 40 cabinets', needed_by: ymd(5), lines: [{ item_id: I.steel.id, qty: 600 }], submit: true, confirmDuplicate: true }, T.prod), 'r').request);
  R.resin = soft('req resin', () => ok(api('requests.save', { source: 'production_store', reason: 'Coating line, December', needed_by: ymd(10), lines: [{ item_id: I.resin.id, qty: 100 }], submit: true, confirmDuplicate: true }, T.prod), 'r').request);
  R.gloves = soft('req gloves', () => ok(api('requests.save', { source: 'production_store', reason: 'Gloves for the shop floor', needed_by: ymd(3), lines: [{ item_id: I.gloves.id, qty: 60 }], submit: true, confirmDuplicate: true }, T.prod), 'r').request);
  R.service = soft('req service', () => ok(api('requests.save', { reason: 'Yearly servicing of the press', lines: [{ item_id: I.service.id, qty: 1, rate: 45000 }], submit: true, confirmDuplicate: true }, T.prod), 'r').request);
  R.draft = soft('req draft', () => ok(api('requests.save', { reason: 'Boxes for dispatch', lines: [{ item_id: I.boxes.id, qty: 400 }] }, T.prod), 'r').request);
  // the store gives what it has of the gloves
  soft('issue', () => { const pend = ok(api('issues.pending', {}, T.store), 'ip'); const q = (pend.requests || pend).find(x => x.id === R.gloves.id) || (pend.requests || pend)[0]; const ln = q.lines[0]; ok(api('issues.create', { requestId: q.id, lines: [{ lineId: ln.lineId || ln.id, qty: 40 }] }, T.store), 'issue'); });
  soft('ack', () => ok(api('requests.act', { id: R.steel.id, version: Store.get('purchase.purchase_request', R.steel.id).version, act: 'acknowledge' }, T.pexec), 'ack'));

  // RFQ for resin with three vendors and their quotes
  const rq = R.resin && Store.get('purchase.purchase_request', R.resin.id);
  const rl = rq && Store.find('purchase.purchase_request_line', x => x.purchase_request_id === rq.id)[0];
  let rfq = soft('rfq', () => { const r = ok(api('rfq.save', { requestId: rq.id, vendorPartyIds: [V.polymers.id, V.cochin.id, V.periyar.id], reply_by: ymd(3) }, T.pexec), 'rfq'); return ok(api('rfq.issue', { id: r.id, version: r.version }, T.pexec), 'issue'); });
  if (rfq) [[V.polymers, 192, 500, 7], [V.cochin, 188, 1500, 12], [V.periyar, 205, 0, 5]].forEach(([v, rate, fr, days]) => soft('quote ' + v.name, () => ok(api('quotes.save', { requestId: rq.id, rfqId: rfq.id, vendorPartyId: v.id, freight: fr, delivery_days: days, quote_ref: 'Q-' + v.name.slice(0, 3).toUpperCase() + '-11', lines: [{ request_line_id: rl.id, rate }] }, T.pexec), 'q')));
  // rate contract for gloves
  soft('contract', () => { const c = ok(api('contracts.save', { vendorPartyId: V.pack.id, valid_from: ymd(0), valid_to: ymd(180), terms: 'Delivered to our store', lines: [{ item_id: I.gloves.id, rate: 58, min_qty: 100, max_qty: 2000 }, { item_id: I.boxes.id, rate: 23, min_qty: 500, max_qty: 10000 }] }, T.pexec), 'c').contract; ok(api('contracts.activate', { id: c.id, version: c.version }, T.head), 'act'); });

  // Purchase orders
  const P = {};
  const poSave = (w, body, who) => soft(w, () => ok(api('po.save', body, who || T.pexec), w).order);
  P.draft = poSave('po draft', { vendorPartyId: V.pack.id, expected_date: ymd(7), lines: [{ item_id: I.boxes.id, qty: 1000, rate: 23 }] });
  P.steel = poSave('po steel', { requestId: R.steel && R.steel.id, vendorPartyId: V.periyar.id, expected_date: ymd(2), lines: [{ item_id: I.steel.id, qty: 600, rate: 72, request_line_id: R.steel && Store.find('purchase.purchase_request_line', x => x.purchase_request_id === R.steel.id)[0].id }], quotes_note: 'Regular supplier; price checked against last month', submit: true });
  P.big = poSave('po big', { vendorPartyId: V.malabar.id, expected_date: ymd(14), lines: [{ item_id: I.steel.id, qty: 4000, rate: 71 }], quotes_note: 'Year-end stock at a lower rate', submit: true });
  const approveAll = (who, n) => { for (let k = 0; k < (n || 3); k++) soft('approve', () => { const l = ok(api('approvals.list', {}, who), 'al'); const a = (l.items || l)[0]; if (!a) return; ok(api('approvals.decide', { stepId: a.stepId, version: a.version, decision: 'approve' }, who), 'dec'); }); };
  approveAll(T.head, 1);
  P.gloves = poSave('po gloves', { vendorPartyId: V.pack.id, expected_date: ymd(-2), lines: [{ item_id: I.gloves.id, qty: 500, rate: 58 }], submit: true });
  P.resin = poSave('po resin', { vendorPartyId: V.polymers.id, expected_date: ymd(4), lines: [{ item_id: I.resin.id, qty: 100, rate: 192 }], quotes_note: 'From the RFQ', submit: true });
  approveAll(T.head, 3);
  const po = id => id && ok(api('po.get', { id }, T.pexec), 'po.get').order;
  // goods arrive: gate, receipt; steel fully, gloves in part
  let n = 500;
  const recv = (o, qty, extra) => soft('grn ' + (o && o.po_no), () => { const g = po(o.id); n++;
    const ge = ok(api('gate.log', { poId: g.id, vehicle_no: 'KL07AB' + n, challan_no: 'DC-' + n }, T.store), 'gate');
    return ok(api('grn.create', Object.assign({ poId: g.id, gateEntryId: ge.result.id, vendor_challan_no: 'DC-' + n, lines: [{ poLineId: g.lines[0].id, qty }] }, extra || {}), T.store), 'grn'); });
  soft('gate2', () => ok(api('gate.log', { vendor_name: 'Unknown lorry', vehicle_no: 'KL08CD5678', challan_no: 'C-9' }, T.store), 'gate2'));
  const G = {};
  G.steel = recv(P.steel, 600); G.gloves = recv(P.gloves, 300);
  // resin: a receiving checklist on the item, and the lorry waits at the gate (not yet received)
  soft('checklist', () => ok(api('checklists.save', { itemId: I.resin.id, kind: 'receiving', effective_from: ymd(-1), params: [
    { parameter: 'Moisture', unit: '%', kind: 'number', min: 0, max: 0.5, good_max: 0.3, mandatory: true },
    { parameter: 'Drum seal intact', kind: 'pass_fail', mandatory: true },
    { parameter: 'Colour as sample', kind: 'pass_fail', mandatory: false }] }, T.pexec), 'cl'));
  soft('gate resin', () => ok(api('gate.log', { poId: P.resin.id, vehicle_no: 'KL07EF4321', challan_no: 'KP/771' }, T.store), 'gate r'));
  // bills: steel clean, gloves at a higher rate (held)
  const bill = (o, qty, rate, no) => soft('bill ' + no, () => { const g = po(o.id); return ok(api('pbills.create', { poId: g.id, vendor_bill_no: no, vendor_bill_date: ymd(0), lines: [{ poLineId: g.lines[0].id, qty, rate }] }, T.acct), 'bill'); });
  const B = {};
  B.steel = bill(P.steel, 600, 72, 'PS/2026/441'); B.gloves = bill(P.gloves, 300, 62, 'TP-0912');
  soft('scores', () => ok(api('scores.compute', {}, T.head), 'sc'));
  // spot and emergency buys (Drop 23)
  const Q = {};
  const apprOf = (t, name) => { const rows = ok(api('quick.approvers', {}, t), 'appr').rows; return (rows.find(r => r.name === name) || rows[0]).id; };
  const pdfBill = nm => ({ dataUrl: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 ' + nm).toString('base64'), name: nm + '.pdf' });
  const qLines = qid => Store.find('purchase.quick_purchase_line', l => l.quick_purchase_id === qid && !l.deleted_at).sort((a, b) => a.line_no - b.line_no);
  Q.spot = soft('q spot', () => ok(api('quick.save', { kind: 'spot', approverId: apprOf(T.store, 'Mohan Das'), purposeKind: 'repair', assetNote: 'Store shutter', reason: 'Store shutter lock broke; the store cannot be locked tonight',
    lines: [{ description: 'Shutter padlock 65 mm', uom: 'NOS', qty: 2, estRate: 450 }] }, T.store), 'spot'));
  Q.emg = soft('q emg', () => ok(api('quick.save', { kind: 'emergency', approverId: apprOf(T.prod, 'Anil Kumar'), purposeKind: 'repair', assetNote: 'Conveyor 2 drive', reason: 'Conveyor V-belt snapped; line 2 stopped',
    lines: [{ description: 'V-belt B-52', uom: 'NOS', qty: 2, estRate: 650 }, { description: 'Belt dressing spray', uom: 'NOS', qty: 1, estRate: 300 }] }, T.prod), 'emg'));
  soft('q emg bill', () => ok(api('quick.bill', { id: Q.emg.id, billNo: 'SH-2231', billDate: ymd(0), shopName: 'Sree Hardware and Belts', shopPhone: '9847011111', shopGstin: require('../../../tests/scenarios/lib/ids.js').gstin(32, 'AAACS7777F'), taxInvoice: true,
    amount: 1888, gstAmount: 288, paidBy: 'employee', lines: qLines(Q.emg.id).map((l, k) => ({ id: l.id, rate: k ? 300 : 650, gst_rate: 18 })), files: [pdfBill('belt bill')] }, T.prod), 'emg bill'));
  Q.emg2 = soft('q emg2', () => ok(api('quick.save', { kind: 'emergency', approverId: apprOf(T.prod, 'Anil Kumar'), purposeKind: 'safety', reason: 'Fire extinguisher discharged during a small fire; refilled the same day',
    lines: [{ description: 'Extinguisher refill 6 kg', uom: 'NOS', qty: 1, estRate: 1200 }] }, T.prod), 'emg2'));
  soft('q emg2 bill', () => ok(api('quick.bill', { id: Q.emg2.id, billNo: 'FS-118', billDate: ymd(0), shopName: 'Safe Fire Services', shopPhone: '9847022222', amount: 1200, gstAmount: 0, paidBy: 'employee',
    lines: qLines(Q.emg2.id).map(l => ({ id: l.id, rate: 1200 })), files: [pdfBill('refill bill')] }, T.prod), 'emg2 bill'));
  soft('q emg2 store', () => ok(api('quick.store', { id: Q.emg2.id, lines: qLines(Q.emg2.id).map(l => ({ id: l.id, outcome: 'used' })) }, T.store), 'store'));
  Q.emg3 = soft('q emg3', () => ok(api('quick.save', { kind: 'emergency', approverId: apprOf(T.pexec, 'Anil Kumar'), purposeKind: 'repair', assetNote: 'Delivery van KL-07-AB-1234', reason: 'Delivery van tyre burst on the way back',
    vehicle: 'KL07AB1234', lines: [{ description: 'Tyre tube 7.50-16', uom: 'NOS', qty: 1, estRate: 850 }] }, T.pexec), 'emg3'));
  // accounts (for the accounts manual)
  const A = {};
  if (process.env.ACC_DATA) {
    const led = code => Store.acrossCompanies(() => Store.find('mdm.ledger', l => String(l.code) === code))[0];
    soft('X2', () => ok(api('modules.apply', { changes: [{ code: 'X2', on: true }] }, dt), 'x2'));
    soft('opening', () => ok(api('opening.save', { cutover: ymd(-60), lines: [{ ledger_id: led('1210').id, debit: 500000 }, { ledger_id: led('3900').id, credit: 500000 }] }, T.accMgr), 'op'));
    A.jv = soft('jv', () => ok(api('vouchers.save', { kind: 'journal', narration: 'Machine repair bill to be paid next month', lines: [{ ledger_id: led('5320').id, debit: 25000 }, { ledger_id: led('2490').id, credit: 25000 }] }, T.acct), 'jv'));
    soft('post jv', () => ok(api('vouchers.post', { id: A.jv.id, version: A.jv.version }, T.accMgr), 'pj'));
    const bank = soft('lk', () => ok(api('vouchers.lookups', {}, T.acct), 'lk').banks.find(b => b.kind !== 'cash'));
    A.pv = soft('pv', () => ok(api('vouchers.save', { kind: 'payment', narration: 'Internet for November', bank_account_id: bank.id, lines: [{ ledger_id: led('5520').id, amount: 1180 }] }, T.acct), 'pv'));
  }
  return { Q, T, L, PIN, I, V, R, P, G, B, rfq, ymd, ok, soft, dt, A };
};
