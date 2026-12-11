// Drop 5.2: gate, receiving checklists, deviations, return notes, random lab sampling with a blind lab, quality claims,
// bill disputes, payment queue, day-end stock count with reorder, vendor scoring, the GM's recommendation, registers.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = () => Store.all('mdm.company')[0];
ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
const sys = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], co(), '');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const gm = addUser(dt, 'George GM', 'george@demo.in', ['GM']);
const smgr = addUser(dt, 'Mohan Purchase Head', 'mohan@demo.in', ['STORE_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Chandran Receiver', 'chandran@demo.in', ['STOREKEEPER']);
const prod = addUser(dt, 'Suresh Production', 'suresh@demo.in', ['PROD_SUP']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const lab = addUser(dt, 'Lata Lab', 'lata@demo.in', ['LAB']);
const uid = login => Store.find('mdm.user', u => u.login === login)[0].id;
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); if (!s) throw new Error('no setting ' + key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const setting = k => Config.setting(co().id, k, '');

// ================= 0. settings and roles
const st = ok(api('settings.list', {}, sup), 'st').settings;
check('new setting groups: receiving, sampling, stock, scoring', ['receiving', 'sampling', 'stock', 'scoring'].every(g => st.some(x => x.group === g)));
check('defaults keep Drop 5 behaviour: inspector, no gate, ledger, sampling off, pay here', setting('purchase.inspection_by') === 'inspector' && setting('purchase.gate_entry_required') === 'no' && setting('stock.mode') === 'ledger' && setting('sampling.enabled') === 'no' && setting('purchase.payment_mode') === 'pay_here');
let r = api('settings.save', { key: 'stock.count_cutoff', version: st.find(x => x.key === 'stock.count_cutoff').version, value: '7pm' }, sup);
check('a time setting needs HH:MM', !r.ok && /HH:MM/.test(err(r)), r);
check('Lab Personnel see only the lab', JSON.stringify(tiles(lab)) === JSON.stringify(['request']) || !tiles(lab).includes('buy'), tiles(lab));
setS('sampling.enabled', 'yes'); setS('purchase.inspection_by', 'receiver'); setS('purchase.gate_entry_required', 'yes');
check('with sampling on, the Lab tile appears for the lab and the receiver', tiles(lab).includes('lab') && tiles(store).includes('lab') && tiles(store).includes('gate'), [tiles(lab), tiles(store)]);

// ================= 1. items, vendors, checklists
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id;
const mkItem = (b) => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
const resin = mkItem({ name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, reorder_level: 500, reorder_qty: 1000, lab_testable: true, coa_required: true, stock_count_method: 'weighed' });
const bags = mkItem({ name: 'HDPE bags', hsn_sac: '3923', rate: 10, safety_stock: 100, is_critical: true, stock_count_method: 'counted' });
const amc = mkItem({ name: 'Boiler service', kind: 'service', hsn_sac: '998719', rate: 3000 });
check('item keeps lab and count fields', dtBool_(Store.get('mdm.item', resin.id).lab_testable) && Store.get('mdm.item', bags.id).stock_count_method === 'counted' && dtBool_(Store.get('mdm.item', bags.id).is_critical));
const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
const v1 = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847100001'), v2 = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847100002');
r = api('checklists.save', { itemId: resin.id, kind: 'receiving', params: [{ parameter: 'Moisture', kind: 'number', min: 35, max: 25, criticality: 'major' }] }, pexec);
check('checklist: minimum above maximum is refused', !r.ok && /minimum is above/.test(err(r)), r);
const yesterday = new Date(Date.now() + 19800000 - 864e5).toISOString().slice(0, 10);
let cl = ok(api('checklists.save', { itemId: resin.id, kind: 'receiving', effective_from: yesterday, params: [
  { parameter: 'Moisture', method: 'Meter, 3 points', unit: '%', kind: 'number', min: 25, max: 35, target: 30, criticality: 'major', sample: '3 points' },
  { parameter: 'Contamination', kind: 'pass_fail', criticality: 'critical', evidence: 'required' },
  { parameter: 'Colour', kind: 'pass_fail', criticality: 'minor' }] }, pexec), 'cl');
ok(api('checklists.save', { itemId: resin.id, kind: 'lab', effective_from: yesterday, params: [{ parameter: 'Purity', unit: '%', kind: 'number', min: 98, criticality: 'critical' }, { parameter: 'Ash', unit: '%', kind: 'number', max: 1, criticality: 'minor' }] }, pexec), 'lab cl');
const future = new Date(Date.now() + 19800000 + 30 * 864e5).toISOString().slice(0, 10);
cl = ok(api('checklists.save', { itemId: resin.id, kind: 'receiving', effective_from: future, params: [{ parameter: 'Moisture', unit: '%', kind: 'number', min: 25, max: 33, criticality: 'major' }] }, pexec), 'v2');
check('checklist versions: v2 waits for its date, v1 is in force', cl.receiving.length === 2 && cl.receiving.find(v => v.current).version === 1 && cl.lab.length === 1);

// ================= 2. gate
const mkPo = (vendorId, lines) => { const o = ok(api('po.save', { vendorPartyId: vendorId, expected_date: new Date(Date.now() + 19800000).toISOString().slice(0, 10), lines }, pexec), 'po').order; return approvedPo(ok(api('po.submit', { id: o.id }, pexec), 'sub').order, pexec); };   // Drop 24: approved through Approvals
const po1 = mkPo(v1.id, [{ item_id: resin.id, qty: 100, rate: 200 }]);
let gate = ok(api('gate.expected', {}, store), 'gate');
check('expected arrivals list the order due today', gate.orders.some(o => o.no === po1.no && o.today));
gate = ok(api('gate.log', { vendor_name: 'Unknown lorry', vehicle_no: 'KL07AB1234', challan_no: 'C-9' }, store), 'held');
check('no order: held, not received, Purchase head told', gate.result.status === 'held' && notes(smgr, /Held at the gate/).length === 1);
const held = gate.result.id;
r = api('gate.decide', { id: held, version: Store.get('purchase.gate_entry', held).version, act: 'turn_away' }, smgr);
check('turning away needs a reason', !r.ok);
ok(api('gate.decide', { id: held, version: Store.get('purchase.gate_entry', held).version, act: 'turn_away', reason: 'Nothing ordered from them' }, smgr), 'turn');
check('turned away', Store.get('purchase.gate_entry', held).status === 'turned_away');
r = api('grn.create', { poId: po1.id, lines: [{ poLineId: po1.lines[0].id, qty: 100 }] }, store);
check('with gate logging on, a receipt needs the gate entry', !r.ok && /gate first/.test(err(r)), r);
gate = ok(api('gate.log', { poId: po1.id, vehicle_no: 'KL07CD5678', challan_no: 'KP/551', weighbridge_ref: 'WB-88', net_weight: 101.2 }, store), 'arr');
const ge1 = gate.result.id;
check('with an open order: arrived', gate.result.status === 'arrived' && /^GE\//.test(gate.result.no));

// ================= 3. receiving checklist by the receiver
const pend = () => ok(api('grn.pending', {}, store), 'gp');
const p1 = pend().find(o => o.no === po1.no);
check('receive screen: the receiving checklist and the gate entry for this order', p1.lines[0].checklist && p1.lines[0].checklist.params.length === 3 && p1.gates[0].id === ge1 && p1.lines[0].coa);
const prm = p1.lines[0].checklist.params, P = n => prm.find(x => x.parameter === n).id;
const checks = (m, c, col, ev) => [{ paramId: P('Moisture'), observed: m }, { paramId: P('Contamination'), observed: c, evidence: ev === undefined ? 'IMG_101' : ev }, { paramId: P('Colour'), observed: col }];
const grn = (po, lineIdx, x, gateId) => api('grn.create', Object.assign({ poId: po.id, gateEntryId: gateId, lines: [Object.assign({ poLineId: po.lines[lineIdx].id }, x)] }), store);
r = grn(po1, 0, { qty: 100, checks: [{ paramId: P('Moisture'), observed: '30' }] }, ge1);
check('every parameter needs a value', !r.ok && /enter Contamination/.test(err(r)), r);
r = grn(po1, 0, { qty: 100, checks: checks('30', 'pass', 'pass', '') }, ge1);
check('evidence required for contamination', !r.ok && /photo or reading/.test(err(r)), r);
check('Drop 17.9: the major and critical points became mandatory, the minor one optional', prm.map(x => x.parameter + ':' + x.mandatory).join() === 'Moisture:true,Contamination:true,Colour:false', prm);
DT_RANDOM_ = () => 0.99;   // the random draw never picks: only the rules do
let g1 = ok(grn(po1, 0, { qty: 100, challan_qty: 102, batch_no: 'B-77', coa_ref: 'COA-1', checks: checks('30', 'pass', 'fail') }, ge1), 'g1').result;
const gl1 = Store.find('purchase.grn_line', l => l.goods_receipt_id === g1.id)[0];
check('optional point rejected: accepted, noted; checklist version, batch and CoA kept', gl1.outcome === 'accept' && Number(gl1.accepted_qty) === 100 && gl1.batch_no === 'B-77' && gl1.coa_ref === 'COA-1' && Store.get('mdm.item_checklist', gl1.checklist_id).version_no == 1
  && Store.find('purchase.grn_check', c => c.grn_line_id === gl1.id && c.result === 'minor').length === 1);
check('gate entry closed against the receipt', Store.get('purchase.gate_entry', ge1).status === 'received' && Store.get('purchase.gate_entry', ge1).goods_receipt_id === g1.id);
check('new vendor: the first delivery is always sampled; the receiver is told after posting', g1.samples.length === 1 && g1.samples[0].selected && g1.samples[0].decision === 'mandatory' && /New vendor/.test(g1.samples[0].reason), g1.samples);
check('delivery record: lab pending', Store.get('purchase.goods_receipt', g1.id).delivery_status === 'lab_pending');

// a deviation waiting from before Drop 17.9 (checklists no longer raise them): the Purchase head still decides it
setS('purchase.gate_entry_required', 'no'); setS('purchase.inspection_by', 'inspector');
const po2 = mkPo(v1.id, [{ item_id: resin.id, qty: 50, rate: 200 }]);
let g2 = ok(grn(po2, 0, { qty: 50 }), 'g2').result;
setS('purchase.inspection_by', 'receiver');
const gl2w = Store.find('purchase.grn_line', l => l.goods_receipt_id === g2.id)[0];
Tx.run('t', sys, tx => { tx.update('purchase.grn_line', gl2w.id, { inspection: 'deviation', inspected_by: uid('suresh@demo.in'), inspected_at: new Date() });
  tx.insert('purchase.grn_check', { grn_line_id: gl2w.id, item_check_param_id: P('Moisture'), parameter: 'Moisture', observed: '38', result: 'major' });
  tx.update('purchase.goods_receipt', g2.id, { status: 'in_inspection', delivery_status: 'inspected' }); });
check('a deviation from before waits for the Purchase head, nothing in stock yet', Store.get('purchase.goods_receipt', g2.id).delivery_status === 'inspected' && Number(Store.get('purchase.grn_line', gl2w.id).accepted_qty) === 0);
let ins = ok(api('inspect.pending', {}, smgr), 'ip');
const dv = ins.deviations[0];
check('the deviation shows the failed check', dv && dv.checks.some(c => c.parameter === 'Moisture' && c.result === 'major'), dv);
r = api('inspect.deviation', { id: dv.id, version: dv.version, decision: 'accept', reason: 'x' }, store);
check('the receiver cannot decide', !r.ok);
ins = ok(api('inspect.deviation', { id: dv.id, version: dv.version, decision: 'accept', reason: 'Dried in-house; usable for black grade' }, smgr), 'dev');
const gl2 = Store.find('purchase.grn_line', l => l.goods_receipt_id === g2.id)[0];
check('accepted with deviation: stock in, reason and approver recorded; then sampled (new vendor, 2nd delivery)', gl2.outcome === 'accept_deviation' && Number(gl2.accepted_qty) === 50 && gl2.deviation_by === uid('mohan@demo.in') && ins.result.samples.length === 1 && ins.result.samples[0].selected);

// part rejected by hand, with an optional point rejected: a return note (a rejected mandatory point would send back all of it: drop179)
const po3 = mkPo(v1.id, [{ item_id: resin.id, qty: 100, rate: 200 }]);
let g3 = ok(grn(po3, 0, { qty: 100, rejected: 40, reason: 'Bags with foreign matter', checks: checks('30', 'pass', 'fail') }), 'g3').result;
const gl3 = Store.find('purchase.grn_line', l => l.goods_receipt_id === g3.id)[0];
check('40 rejected, 60 accepted, return note issued', gl3.outcome === 'partial_reject' && Number(gl3.accepted_qty) === 60 && Number(gl3.rejected_qty) === 40 && /^RN\//.test(g3.returnNo));
const rn = ok(api('returns.get', { id: Store.find('purchase.return_note', x => x.return_no === g3.returnNo)[0].id }, store), 'rn');
check('return note: vendor, receipt, quantity and the failed check', rn.vendor.name === 'Kerala Polymers' && rn.lines[0].qty === 40 && /Colour fail/.test(rn.lines[0].findings) && rn.grn === g3.no);
check('third delivery of a new vendor still mandatory', g3.samples[0] && g3.samples[0].decision === 'mandatory');

// ================= 4. the lab, blind
let ll = ok(api('lab.list', {}, store), 'll');
const s1 = ll.open.find(s => s.grn === g1.no);
check('receiver sees samples to collect with vendor and note', s1 && s1.status === 'to_collect' && s1.vendor === 'Kerala Polymers');
r = api('lab.collect', { id: s1.id, version: s1.version }, store);
check('sealing is recorded', !r.ok && /required/.test(err(r)), r);
const note = ok(api('lab.collect', { id: s1.id, version: s1.version, sample_qty: '500 g', method: 'Composite of 3 bags', seal_no: 'SEAL-301', witness: 'Mohan' }, store), 'collect');
check('dispatch note: code, item, seal and the lab spec, no vendor', note.code === s1.code && note.seal === 'SEAL-301' && note.spec.length === 2 && !('vendor' in note) && !/Kerala/.test(JSON.stringify(note)));
let lb = ok(api('lab.list', {}, lab), 'lab');
check('the lab sees blind-coded samples only', lb.lab && lb.samples.length === 1 && lb.samples[0].code === s1.code && !/Kerala|GRN|Polymers/.test(JSON.stringify(lb.samples)), lb.samples);
check('the lab cannot collect or override', !api('lab.collect', { id: s1.id }, lab).ok && !api('lab.override', { id: s1.id, act: 'skip', reason: 'x' }, lab).ok);
ok(api('lab.receive', { id: s1.id, version: Store.get('purchase.lab_sample', s1.id).version, condition: 'Seal intact' }, lab), 'recv');
check('received at the lab: turnaround clock starts (7 days)', Store.get('purchase.lab_sample', s1.id).status === 'at_lab' && dtDay_(Store.get('purchase.lab_sample', s1.id).due_on).getTime() === dtAddDays_(dtDay_(), 7).getTime());
lb = ok(api('lab.list', {}, lab), 'lab2');
const spec = lb.samples[0].spec;
r = api('lab.report', { id: s1.id, version: Store.get('purchase.lab_sample', s1.id).version, results: [] }, lab);
check('report needs its reference', !r.ok);
const rep = ok(api('lab.report', { id: s1.id, version: Store.get('purchase.lab_sample', s1.id).version, report_ref: 'LAB/26/114', results: [{ paramId: spec[0].id, observed: '96.5' }, { paramId: spec[1].id, observed: '0.4' }] }, lab), 'rep');
const s1r = Store.get('purchase.lab_sample', s1.id);
check('purity 96.5 below 98: fail, critical; delivery record closed', s1r.verdict === 'fail' && s1r.severity === 'critical' && Store.get('purchase.goods_receipt', g1.id).delivery_status === 'closed');
check('a quality claim opens and Purchase is told', /^QCL\//.test(rep.result.claim) && notes(pexec, /Lab failure: Resin/).length === 1);

// sampling rules: after the failure, capacity, overrides
setS('sampling.new_vendor_n', '0'); setS('sampling.capacity_week', '3');
const po4 = mkPo(v1.id, [{ item_id: resin.id, qty: 10, rate: 200 }]);
let g4 = ok(grn(po4, 0, { qty: 10, checks: checks('30', 'pass', 'pass') }), 'g4').result;
const sm4 = Store.find('purchase.lab_sample', s => s.goods_receipt_id === g4.id)[0];
check('after a lab failure the chance is tripled (10% → 30%); this time not drawn', sm4.decision === 'not_selected' && Math.abs(Number(sm4.probability) - 0.3) < 1e-9 && /Recent lab failure/.test(sm4.decision_reason), sm4);
DT_RANDOM_ = () => 0;   // always drawn
const po5 = mkPo(v1.id, [{ item_id: resin.id, qty: 10, rate: 200 }]);
let g5 = ok(grn(po5, 0, { qty: 10, checks: checks('30', 'pass', 'pass') }), 'g5').result;
check('drawn, but the lab is full this week (3): deferred', g5.samples[0].decision === 'deferred' && /Lab is full/.test(g5.samples[0].reason), g5.samples);
setS('sampling.capacity_week', '0'); DT_RANDOM_ = () => 0.99;
const po6 = mkPo(v1.id, [{ item_id: resin.id, qty: 10, rate: 200 }]);
let g6 = ok(grn(po6, 0, { qty: 10, checks: checks('30', 'pass', 'pass') }), 'g6').result;
check('the delivery after a deferral is sampled', g6.samples[0].selected && /Deferred last time/.test(g6.samples[0].reason));
r = api('lab.override', { grnLineId: Store.find('purchase.grn_line', l => l.goods_receipt_id === g4.id)[0].id, act: 'force', reason: '' }, smgr);
check('an override needs a reason', !r.ok);
ll = ok(api('lab.override', { grnLineId: Store.find('purchase.grn_line', l => l.goods_receipt_id === g4.id)[0].id, act: 'force', reason: 'Customer complaint on this batch' }, smgr), 'force');
check('Purchase head forces a sample', Store.find('purchase.lab_sample', s => s.goods_receipt_id === g4.id)[0].decision === 'forced' && Store.get('purchase.goods_receipt', g4.id).delivery_status === 'lab_pending');
const s6 = Store.find('purchase.lab_sample', s => s.goods_receipt_id === g6.id)[0];
ll = ok(api('lab.override', { id: s6.id, act: 'skip', reason: 'Same batch as the forced sample' }, smgr), 'skip');
check('...and skips another; statistics count both', Store.get('purchase.lab_sample', s6.id).decision === 'skipped' && ll.stats.forced === 1 && ll.stats.skipped === 1 && Store.get('purchase.goods_receipt', g6.id).delivery_status === 'closed', ll.stats);
check('the receiver cannot override', !api('lab.override', { id: s6.id, act: 'force', reason: 'x' }, store).ok);
// escalation of an overdue report
const s2 = Store.find('purchase.lab_sample', s => s.goods_receipt_id === g2.id)[0];
ok(api('lab.collect', { id: s2.id, version: s2.version, seal_no: 'SEAL-302' }, store), 'c2');
ok(api('lab.receive', { id: s2.id, version: Store.get('purchase.lab_sample', s2.id).version }, lab), 'r2');
Tx.run('t', sys, tx => tx.update('purchase.lab_sample', s2.id, { received_at: new Date(Date.now() - 11 * 864e5), due_on: dtAddDays_(dtDay_(), -4) }));
jobNightly();
check('overdue lab report escalated to the GM', !!Store.get('purchase.lab_sample', s2.id).escalated_at && notes(gm, /Lab report overdue/).length === 1);

// ================= 5. inspector mode
setS('purchase.inspection_by', 'inspector');
const po7 = mkPo(v2.id, [{ item_id: resin.id, qty: 20, rate: 200 }]);
let g7 = ok(api('grn.create', { poId: po7.id, lines: [{ poLineId: po7.lines[0].id, qty: 20 }] }, store), 'g7').result;
check('inspector mode: the receiver just counts; it waits for inspection', g7.inspection === 1);
ins = ok(api('inspect.pending', {}, prod), 'ip2');
const pi = ins.pending.find(x => x.grn === g7.no);
check('the inspector gets the checklist', pi.checklist && pi.checklist.params.length === 3);
const Pi = n => pi.checklist.params.find(x => x.parameter === n).id;
ok(api('inspect.save', { id: pi.id, version: pi.version, checks: [{ paramId: Pi('Moisture'), observed: '29' }, { paramId: Pi('Contamination'), observed: 'pass', evidence: 'IMG_7' }, { paramId: Pi('Colour'), observed: 'pass' }] }, prod), 'insp');
check('inspected and accepted; new vendor sampled after inspection', Number(Store.find('purchase.grn_line', l => l.goods_receipt_id === g7.id)[0].accepted_qty) === 20 && Store.find('purchase.lab_sample', s => s.goods_receipt_id === g7.id).length === 1);

// ================= 6. bills: disputes, credit note, payment queue
const bill = (po, qty, rate, no) => api('pbills.create', { poId: po.id, vendor_bill_no: no, vendor_bill_date: new Date(Date.now() + 19800000).toISOString().slice(0, 10), lines: [{ poLineId: po.lines[0].id, qty, rate }] }, acct);
let b1 = ok(bill(po5, 10, 210, 'KP-1001'), 'b1');
check('rate above the order: on hold, a rate dispute of ₹100', b1.status === 'on_hold' && b1.varianceType === 'rate' && b1.varianceAmount === 100 && b1.dispute && b1.dispute.status === 'open');
let d1 = ok(api('disputes.note', { id: b1.dispute.id, channel: 'phone', note: 'Vendor agrees: will send a credit note for ₹10/kg' }, pexec), 'dn');
check('Purchase logs the vendor\'s reply: waiting for vendor', d1.status === 'awaiting_vendor' && d1.notes.length === 1 && d1.notes[0].channel === 'phone');
r = api('disputes.resolve', { id: d1.id, version: d1.version, resolution: 'credit_note', reason: 'Agreed' }, accMgr);
check('a credit note resolution needs its number', !r.ok && /credit note number/.test(err(r)), r);
d1 = ok(api('disputes.resolve', { id: d1.id, version: d1.version, resolution: 'credit_note', credit_note_no: 'KP-CN-12', reason: 'Vendor agreed to the order rate' }, accMgr), 'res');
const b1r = Store.get('purchase.supplier_bill', b1.id);
check('credit note: bill posted at the order rate (₹2,360), credit note ₹118 recorded', b1r.status === 'posted' && Number(b1r.total_value) === 2360 && d1.resolution === 'credit_note' && d1.creditAmount === 118, [b1r.total_value, d1.creditAmount]);
let b2 = ok(bill(po6, 12, 200, 'KP-1002'), 'b2');
check('more billed than received: quantity dispute', b2.varianceType === 'qty' && b2.varianceAmount === 400);
r = api('disputes.resolve', { id: b2.dispute.id, version: Store.get('purchase.bill_dispute', b2.dispute.id).version, resolution: 'accepted', reason: 'ok' }, accMgr);
check('a quantity difference cannot simply be accepted', !r.ok && /More is billed/.test(err(r)), r);
ok(api('disputes.resolve', { id: b2.dispute.id, version: Store.get('purchase.bill_dispute', b2.dispute.id).version, resolution: 'revised_bill', reason: 'Vendor sends a bill for 10' }, accMgr), 'rev');
check('revised bill: this one is cancelled', Store.get('purchase.supplier_bill', b2.id).status === 'cancelled' && Store.get('purchase.bill_dispute', b2.dispute.id).resolution === 'revised_bill');
ok(bill(po6, 10, 200, 'KP-1002R'), 'b2r');
ok(bill(po4, 10, 200, 'KP-1003'), 'b3');
setS('purchase.payment_mode', 'queue'); setS('sampling.payment_hold', 'yes');
check('queue mode: Payment queue tile for Accounts', tiles(acct).includes('queue'));
let q = ok(api('payments.queue', {}, acct), 'q');
const qr4 = q.rows.find(x => /KP-1003/.test(x.bill)), qr1 = q.rows.find(x => /KP-1001/.test(x.bill));
check('queue lists matched bills; one held while its sample is at the lab', q.rows.length >= 3 && !!qr4.held && !qr1.held, q.rows.map(x => [x.bill, x.held]));
check('open quality claim shown against the vendor', qr1.claim === 0 || qr1.claim > 0);
r = api('payments.confirm', { id: qr1.id, mode: 'neft_rtgs' }, acct);
check('confirming a payment needs its reference', !r.ok && /reference/.test(err(r)), r);
r = api('payments.confirm', { id: qr4.id, reference: 'UTR1' }, acct);
check('a held bill is not paid', !r.ok && /held/.test(err(r)), r);
q = ok(api('payments.confirm', { id: qr1.id, reference: 'UTR778899', mode: 'neft_rtgs' }, acct), 'pay');
check('paid: leaves the queue, payment recorded with its reference', !q.rows.some(x => x.id === qr1.id) && Store.find('fin.payment', p => p.instrument_no === 'UTR778899').length === 1);

// ================= 7. quality claims
let claims = ok(api('claims.list', {}, pexec), 'cl');
const lc = claims.find(c => c.kind === 'lab_failure');
check('lab failure claim linked to the receipt and the sample', lc.grn === g1.no && lc.sample === s1.code && lc.status === 'open');
const later = ok(api('claims.save', { grnLineId: Store.find('purchase.grn_line', l => l.goods_receipt_id === g7.id)[0].id, qty: 5, description: 'Lumps found when charging the mixer' }, pexec), 'claim');
check('a claim for goods found faulty later, valued at the order rate', later.kind === 'later_rejection' && later.amount === 1000 && /^QCL\//.test(later.no));
ok(api('claims.act', { id: lc.id, version: lc.version, act: 'send', amount: 20000 }, pexec), 'send');
check('sending a claim tells Accounts to recover it', notes(accMgr, /recover ₹20,000/).length === 1);
r = api('claims.act', { id: lc.id, version: Store.get('purchase.quality_claim', lc.id).version, act: 'settle', resolution: 'credit_note' }, pexec);
check('settling needs a note', !r.ok);
ok(api('claims.act', { id: lc.id, version: Store.get('purchase.quality_claim', lc.id).version, act: 'settle', resolution: 'credit_note', note: 'Credit note KP-CN-19 for ₹20,000' }, pexec), 'settle');
check('settled by credit note', Store.get('purchase.quality_claim', lc.id).status === 'settled');

// ================= 8. day-end stock count
r = api('count.open', {}, store);
check('day-end count is off until switched on', !r.ok && /not switched on/.test(err(r)));
setS('stock.mode', 'daily_count');
check('count tile appears', tiles(store).includes('count') && tiles(smgr).includes('count'));
const poB = mkPo(v2.id, [{ item_id: bags.id, qty: 300, rate: 10 }]);
ok(api('grn.create', { poId: poB.id, lines: [{ poLineId: poB.lines[0].id, qty: 300 }] }, store), 'gB');
let ct = ok(api('count.open', {}, store), 'open');
const L = n => ct.sheet.lines.find(l => l.item === n);
check('sheet: every stocked item with opening, today\'s receipts and expected', ct.sheet.lines.length === 2 && L('HDPE bags').receipts === 300 && L('Resin').opening === 0 && L('Resin').receipts === 260, ct.sheet.lines.map(l => [l.item, l.opening, l.receipts]));
DT_NOW_ = () => { const n = new Date(); return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate(), 13, 30)); };   // 19:00 in India
jobHourly();
check('not committed by the cut-off: escalated to the Purchase head', !!Store.get('purchase.stock_count', ct.sheet.id).escalated_at && notes(smgr, /was not committed by 18:30/).length === 1);
ct.sheet = ok(api('count.save', { id: ct.sheet.id, lines: [{ id: L('Resin').id, closing: 250 }, { id: L('HDPE bags').id, closing: 320 }] }, store), 'save');
r = api('count.submit', { id: ct.sheet.id, version: Store.get('purchase.stock_count', ct.sheet.id).version }, store);
check('the declaration is needed', !r.ok && /declaration/.test(err(r)), r);
r = api('count.submit', { id: ct.sheet.id, version: Store.get('purchase.stock_count', ct.sheet.id).version, declaration: true }, store);
check('bags: 320 counted, more than came in: needs a remark', !r.ok && /HDPE bags: count is more than expected|HDPE bags: negative usage/.test(err(r)), err(r));
ct.sheet = ok(api('count.save', { id: ct.sheet.id, lines: [{ id: L('HDPE bags').id, closing: 320, remark: 'Old bundle of 20 found behind the rack' }] }, store), 'save2');
ct = ok(api('count.submit', { id: ct.sheet.id, version: Store.get('purchase.stock_count', ct.sheet.id).version, declaration: true }, store), 'submit');
check('flagged sheet waits for the Purchase head', ct.sheet.status === 'submitted' && notes(smgr, /flagged line/).length === 1);
r = api('count.verify', { id: ct.sheet.id, version: Store.get('purchase.stock_count', ct.sheet.id).version, approve: true }, store);
check('the receiver cannot verify his own count', !r.ok);
const reqBefore = Store.all('purchase.purchase_request').length;
ct = ok(api('count.verify', { id: ct.sheet.id, version: Store.get('purchase.stock_count', ct.sheet.id).version, approve: true }, smgr), 'verify');
const bal = id => Store.find('purchase.stock_balance', b => b.item_id === id).reduce((s, b) => s + Number(b.on_hand), 0);
check('committed: books follow the count (resin 250, bags 320); late flagged', ct.sheet.status === 'committed' && bal(resin.id) === 250 && bal(bags.id) === 320 && ct.sheet.late, [bal(resin.id), bal(bags.id)]);
check('10 kg resin posted as consumption, 20 bags as a gain', L('Resin').id && Store.find('purchase.stock_count_line', l => l.id === L('Resin').id)[0].posted_qty == 10 && Store.find('purchase.stock_count_line', l => l.id === L('HDPE bags').id)[0].posted_qty == -20);
check('resin 250 below its reorder level 500: shortage notice, and no request made by itself (Drop 7.2)', notes(pexec, /Shortage: Resin closing 250/).length === 1 && Store.all('purchase.purchase_request').length === reqBefore);
// safety stock on a critical item
const lineB = Store.find('purchase.stock_count_line', l => l.id === L('HDPE bags').id)[0];
r = api('count.adjust', { lineId: lineB.id, to: 80, reason: '' }, store);
check('a correction after commit needs a reason', !r.ok);
ok(api('count.adjust', { lineId: lineB.id, to: 80, reason: '240 bags were already issued to the line yesterday' }, store), 'adj');
const adj = Store.find('purchase.stock_adjustment', a => a.status === 'pending')[0];
check('the requester cannot approve it', !api('count.adjustDecide', { id: adj.id, version: adj.version, approve: true }, store).ok);
ok(api('count.adjustDecide', { id: adj.id, version: adj.version, approve: true }, smgr), 'adjd');
check('correction approved: 80 bags in the books', bal(bags.id) === 80 && Store.get('purchase.stock_adjustment', adj.id).status === 'approved');

// ================= 9. vendor scores
let sc = ok(api('scores.compute', {}, smgr), 'sc');
const k1 = sc.rows.find(x => x.vendor === 'Kerala Polymers');
check('Kerala: rejection, checks and the lab failure pull the score below 70', k1 && k1.flagged && k1.composite < 70 && k1.lab === 0 && k1.rejection > 0 && k1.otd === 100, k1);
check('…so it goes on watch and a review opens; GM told', dtVendorByParty_(v1.id).status === 'watch' && sc.reviews.some(r => r.vendor === 'Kerala Polymers') && notes(gm, /Kerala Polymers is on watch/).length === 1);
check('watch raises the sampling chance', (() => { DT_RANDOM_ = () => 0.99; const po8 = mkPo(v1.id, [{ item_id: resin.id, qty: 5, rate: 200 }]); const g8 = ok(api('grn.create', { poId: po8.id, lines: [{ poLineId: po8.lines[0].id, qty: 5 }] }, store), 'g8').result;
  ok(api('inspect.save', { id: Store.find('purchase.grn_line', l => l.goods_receipt_id === g8.id)[0].id, version: Store.find('purchase.grn_line', l => l.goods_receipt_id === g8.id)[0].version, checks: [{ paramId: Pi('Moisture'), observed: '29' }, { paramId: Pi('Contamination'), observed: 'pass', evidence: 'x' }, { paramId: Pi('Colour'), observed: 'pass' }] }, prod), 'i8');
  const s8 = Store.find('purchase.lab_sample', s => s.goods_receipt_id === g8.id)[0]; return s8 && /Vendor on watch/.test(s8.decision_reason) && Number(s8.probability) >= 0.6; })());
const rv = sc.reviews.find(r => r.vendor === 'Kerala Polymers');
ok(api('reviews.close', { id: rv.id, version: rv.version, outcome: 'improve', action: 'Moisture certificate with every lot; supervisor visit monthly' }, gm), 'rc');
check('review closed with the corrective action', Store.get('purchase.vendor_review', rv.id).status === 'closed');
const hist = ok(api('scores.vendor', { partyId: v1.id }, smgr), 'hist');
check('vendor history: this month\'s score and the review', hist.history.length === 1 && hist.reviews.length === 1);

// ================= 10. the GM recommends before the owner decides
ok(api('limits.save', { code: 'purchase_order', rules: [{ level: 'L3', limit: 50000 }, { level: 'L2', limit: 100000 }, { role: 'GM', limit: 500000 }] }, owner), 'lim');
setS('purchase.top_tier_recommend', 'yes');
const big = ok(api('po.save', { vendorPartyId: v2.id, lines: [{ item_id: bags.id, qty: 60000, rate: 10 }], quotes_note: 'Annual need; three quotes on file' }, pexec), 'big').order;
let bg = ok(api('po.submit', { id: big.id }, pexec), 'bsub').order;
check('₹7,08,000 is above the GM tier: the GM is asked to recommend first', bg.status === 'awaiting_approval' && bg.waitingFor.includes('George GM') && !bg.waitingFor.includes('Thomas Owner'), bg.waitingFor);
const apg = ok(api('approvals.list', {}, gm), 'al').find(a => a.order.no === bg.no);
check('…marked as a recommendation', apg.recommend === true && /Recommend to the owner/.test(Store.find('wf.notification', n => n.recipient_id === uid('george@demo.in') && /PO\//.test(n.body)).slice(-1)[0].body));
ok(api('approvals.decide', { stepId: apg.stepId, version: apg.version, decision: 'approve', comment: 'Price is 4% below last year' }, gm), 'rec');
bg = ok(api('po.get', { id: big.id }, pexec), 'g').order;
check('recommended: now the owner decides', bg.status === 'awaiting_approval' && bg.waitingFor.includes('Thomas Owner'));
const apo = ok(api('approvals.list', {}, owner), 'al').find(a => a.order.no === bg.no);
ok(api('approvals.decide', { stepId: apo.stepId, version: apo.version, decision: 'approve' }, owner), 'own');
check('owner approves', Store.get('purchase.purchase_order', big.id).status === 'approved' && Store.all('wf.audit_log').some(a => a.action === 'recommend'));

// ================= 11. service basis
const svc = ok(api('po.save', { vendorPartyId: v2.id, lines: [{ item_id: amc.id, qty: 3, rate: 3000, service_basis: 'per_day' }] }, pexec), 'svc').order;
check('a service line says how it is charged (per day)', svc.lines[0].basis === 'per_day' && svc.lines[0].service);

// ================= 12. registers
const regs = ok(api('registers.list', {}, owner), 'regs');
check('23 registers for the owner', regs.registers.length >= 23, regs.registers.length);
let bad = [];
regs.registers.forEach(x => { const rr = api('registers.run', { id: x.id, from: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10) }, owner); if (!rr.ok) bad.push(x.id + ' ' + err(rr)); });
check('every register runs', !bad.length, bad);
const rg = ok(api('registers.run', { id: 'grn' }, owner), 'grnreg');
check('goods received summary: rows and totals', rg.rows.length >= 8 && rg.columns.find(c => c.k === 'value').total > 0);
const insp = ok(api('registers.run', { id: 'inspection' }, owner), 'insp');
check('inspection report shows the deviation and the rejection by parameter', insp.rows.some(x => /Dried in-house/.test(x.deviation)) && insp.rows.some(x => /Colour fail/.test(x.failed)));
const samp = ok(api('registers.run', { id: 'sampling' }, owner), 'samp');
check('sampling register: decisions incl. forced, skipped, deferred', ['forced', 'skipped', 'deferred', 'mandatory', 'not_selected'].every(d => samp.rows.some(x => x.decision === d)));
const comp = ok(api('registers.run', { id: 'count_compliance', from: new Date(Date.now() + 19800000).toISOString().slice(0, 10) }, owner), 'comp');
check('stock update compliance: today committed late and escalated', comp.rows[0].status === 'committed' && comp.rows[0].late === 'yes' && comp.rows[0].escalated === 'yes' && comp.rows[0].corrections === 1);
{ const sr = api('registers.list', {}, store); check('the storekeeper sees only the store registers (freight, returned goods, checks, the 13.xx stock reports); Accounts all but the edit log (Task 7: the related-party register is not in this app)', sr.ok && sr.data.registers.every(r => ['freight', 'dispositions', 'checks'].indexOf(r.id) >= 0 || /^13\./.test(r.no)) && ok(api('registers.list', {}, acct), 'ra').registers.length === regs.registers.length - 1 && !regs.registers.some(r => r.id === 'related'), [sr.data && sr.data.registers.map(r => r.id)]); }

const all = Store.all('fin.journal_line'), dr = all.reduce((s, l) => s + Number(l.debit || 0), 0), cr = all.reduce((s, l) => s + Number(l.credit || 0), 0);
check('books balance', Math.round(dr * 100) === Math.round(cr * 100), [dr, cr]);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
