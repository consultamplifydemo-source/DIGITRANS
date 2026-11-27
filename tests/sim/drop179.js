// Drop 17.9: checklist parameters graded good / acceptable / rejected and marked mandatory or optional. A rejected mandatory
// parameter rejects the whole quantity, whatever the other parameters say; an optional one may be left blank and a rejection is noted.
// Checklists saved before keep critical / major / minor (drop52 covers them). Also the Checks page, the lab and the Excel template.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
const sup = addUser(dt, 'Ravi Admin', 'ravi179@demo.in', ['CLIENT_SUPER']);
const pexec = addUser(dt, 'Priya Purchase', 'priya179@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Chandran Receiver', 'chandran179@demo.in', ['STOREKEEPER']);
const prod = addUser(dt, 'Suresh Inspector', 'suresh179@demo.in', ['PROD_SUP']);
const acct = addUser(dt, 'Biju Accounts', 'biju179@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts', 'meera179@demo.in', ['ACC_MGR']);
const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const mkItem = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
const rod = mkItem({ name: 'Steel rod 12 mm', hsn_sac: '7214', rate: 60, base_uom: 'KGS' });
const v1 = ok(api('parties.save', party({ name: 'Kochi Steels', gstin: '32AAACK1791F1Z1', phone: '9847179001', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: v1.id, version: Store.get('mdm.party', v1.id).version }, accMgr), 'ver');

// ================= the checklist
let r = api('checklists.save', { itemId: rod.id, kind: 'receiving', params: [{ parameter: 'Diameter', kind: 'number', min: 11.8, max: 12.2, goodMin: 11.7, mandatory: true }] }, pexec);
check('a good band outside the minimum and maximum is refused', !r.ok && /good band must lie inside/.test(err(r)), r);
r = api('checklists.save', { itemId: rod.id, kind: 'receiving', params: [{ parameter: 'Diameter', kind: 'number', min: 11.8, max: 12.2, goodMin: 12.1, goodMax: 11.9, mandatory: true }] }, pexec);
check('good from above good up to is refused', !r.ok && /good from is above/.test(err(r)), r);
const cl = ok(api('checklists.save', { itemId: rod.id, kind: 'receiving', params: [
  { parameter: 'Diameter', unit: 'mm', kind: 'number', min: 11.8, max: 12.2, goodMin: 11.9, goodMax: 12.1, mandatory: true },
  { parameter: 'Rust', kind: 'grade', mandatory: true },
  { parameter: 'Paint marking', kind: 'pass_fail', mandatory: false }] }, pexec), 'cl');
const cur = cl.receiving.find(v => v.current), P = n => cur.params.find(p => p.parameter === n);
check('saved: two mandatory, one optional, graded', cur.params.length === 3 && P('Diameter').graded && P('Diameter').mandatory && P('Rust').mandatory && P('Paint marking').graded && !P('Paint marking').mandatory);
check('the range says where good lies', /11\.8 – 12\.2 mm \(good 11\.9 – 12\.1\)/.test(P('Diameter').range) && /Good, acceptable or rejected/.test(P('Rust').range), P('Diameter').range);
check('stored on the parameter: mandatory, good band; criticality follows (critical / minor)', (() => { const x = Store.get('mdm.item_check_param', P('Diameter').id), y = Store.get('mdm.item_check_param', P('Paint marking').id); return dtBool_(x.mandatory) && Number(x.good_min) === 11.9 && Number(x.good_max) === 12.1 && x.criticality === 'critical' && !dtBool_(y.mandatory) && y.criticality === 'minor'; })());

// ================= receiving and inspecting
const mkPo = qty => { const o = ok(api('po.save', { vendorPartyId: v1.id, expected_date: today, lines: [{ item_id: rod.id, qty, rate: 55 }] }, pexec), 'po').order; return ok(api('po.submit', { id: o.id }, pexec), 'sub').order; };
const receive = qty => { const o = mkPo(qty); const g = ok(api('grn.create', { poId: o.id, lines: [{ poLineId: o.lines[0].id, qty }] }, store), 'grn').result; return g; };
const pend = no => ok(api('inspect.pending', {}, prod), 'ip').pending.find(x => x.grn === no);
const answers = (d, rust, paint) => [{ paramId: P('Diameter').id, observed: d }, { paramId: P('Rust').id, observed: rust }, { paramId: P('Paint marking').id, observed: paint }];
const inspect = (no, x) => { const x0 = pend(no); return api('inspect.save', Object.assign({ id: x0.id, version: x0.version }, x), prod); };
const line = no => Store.find('purchase.grn_line', l => l.goods_receipt_id === Store.find('purchase.goods_receipt', g => g.grn_no === no)[0].id)[0];
const gradesOf = no => Store.find('purchase.grn_check', c => c.grn_line_id === line(no).id).map(c => c.parameter + ':' + c.grade).sort().join(',');

let g = receive(100);
check('the inspector gets all three parameters at once, each marked mandatory or optional', pend(g.no).checklist.params.length === 3 && pend(g.no).checklist.params.filter(p => p.mandatory).length === 2);
r = inspect(g.no, { checks: answers('12.0', '', '') });
check('a mandatory parameter left blank: refused, naming it', !r.ok && /enter Rust/.test(err(r)) && !/Paint/.test(err(r)), err(r));
ok(inspect(g.no, { checks: answers('12.0', 'good', 'pass') }), 'good');
check('all good: the whole 100 accepted, the line graded good', Number(line(g.no).accepted_qty) === 100 && line(g.no).check_grade === 'good' && gradesOf(g.no) === 'Diameter:good,Paint marking:good,Rust:good', [line(g.no).check_grade, gradesOf(g.no)]);

g = receive(100);
ok(inspect(g.no, { checks: answers('11.85', 'acceptable', '') }), 'acceptable');
check('11.85 mm (inside the limits, outside the good band) and rust acceptable, paint left blank: accepted, graded acceptable', Number(line(g.no).accepted_qty) === 100 && line(g.no).check_grade === 'acceptable' && gradesOf(g.no) === 'Diameter:acceptable,Rust:acceptable', gradesOf(g.no));

g = receive(100);
ok(inspect(g.no, { checks: answers('12.0', 'good', 'fail') }), 'optional fail');
check('only the optional paint marking rejected: all accepted, the line acceptable, the rejection noted', Number(line(g.no).accepted_qty) === 100 && Number(line(g.no).rejected_qty) === 0 && line(g.no).check_grade === 'acceptable' && /Paint marking:rejected/.test(gradesOf(g.no)));

g = receive(100);
let res = ok(inspect(g.no, { checks: answers('12.5', 'good', 'pass'), rejected: 0, deviation: true }), 'mandatory fail');
const L = line(g.no);
check('diameter 12.5 mm rejected (mandatory), the rest good: the whole 100 rejected, none to stock, no deviation', Number(L.accepted_qty) === 0 && Number(L.rejected_qty) === 100 && L.outcome === 'full_reject' && L.inspection === 'done' && L.check_grade === 'rejected', [L.accepted_qty, L.rejected_qty, L.outcome, L.inspection]);
check('…a return note for all 100, naming the mandatory check', !!res.result.returnNo && Number(Store.find('purchase.return_note_line', x => x.grn_line_id === L.id)[0].qty) === 100 && /Diameter 12\.5 mm .*rejected, mandatory/.test(L.reject_reason), L.reject_reason);
check('…no stock taken in', !Store.find('purchase.stock_ledger', x => x.source_id === L.id || x.grn_line_id === L.id).some(x => Number(x.qty_in) > 0));

g = receive(60);
ok(inspect(g.no, { checks: answers('12.0', 'rejected', 'pass') }), 'rust rejected');
check('rust graded rejected (mandatory, picked by the inspector): the whole 60 rejected', Number(line(g.no).rejected_qty) === 60 && Number(line(g.no).accepted_qty) === 0);

// the receiver checks (setting purchase.inspection_by = receiver)
const sv = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === 'purchase.inspection_by');
ok(api('settings.save', { key: sv.key, version: sv.version, value: 'receiver' }, sup), 'set');
const o2 = mkPo(40);
const g2 = ok(api('grn.create', { poId: o2.id, lines: [{ poLineId: o2.lines[0].id, qty: 40, checks: answers('11.7', 'good', 'pass') }] }, store), 'grn2').result;
check('the receiver checks: 11.7 mm below the minimum, mandatory: the whole 40 rejected at receiving', Number(line(g2.no).rejected_qty) === 40 && line(g2.no).outcome === 'full_reject' && !!g2.returnNo);

// ================= the Checks page (any event)
const dcl = ok(api('checklists.saveAny', { name: 'Documents in', kind: 'document_in', scope: 'all', params: [
  { parameter: 'GST certificate legible', kind: 'yes_no', mandatory: true }, { parameter: 'Filed in order', kind: 'grade', mandatory: false }] }, pexec), 'dcl');
const dp = n => dcl.params.find(p => p.parameter === n).id;
r = api('checks.record', { kind: 'document_in', ref_id: v1.id, checklist_id: dcl.id, answers: [{ paramId: dp('GST certificate legible'), observed: 'na' }] }, store);
check('Checks page: a mandatory point cannot be skipped', !r.ok && /mandatory point cannot be skipped/.test(err(r)), err(r));
let rec = ok(api('checks.record', { kind: 'document_in', ref_id: v1.id, checklist_id: dcl.id, answers: [{ paramId: dp('GST certificate legible'), observed: 'yes' }, { paramId: dp('Filed in order'), observed: 'rejected' }] }, store), 'rec');
check('…an optional point rejected: the check passes, its grade kept', rec.result === 'pass' && rec.lines.find(l => l.parameter === 'Filed in order').grade === 'rejected', rec);
rec = ok(api('checks.record', { kind: 'document_in', ref_id: v1.id, checklist_id: dcl.id, answers: [{ paramId: dp('GST certificate legible'), observed: 'no' }] }, store), 'rec2');
check('…the mandatory point rejected: the check fails (optional left blank)', rec.result === 'fail', rec.result);

// ================= the Excel template
const spec = ok(api('imports.spec', {}, sup), 'spec').kinds.checklists.cols.map(c => c.key);
check('checklist template: Mandatory and the good band, no "If it fails"', ['mandatory', 'good_min', 'good_max'].every(k => spec.includes(k)) && !spec.includes('criticality'), spec);
const row = (pm, kind, mand, x) => Object.assign({ checklist: 'Cement: receiving', event: 'receiving', applies_to: 'item', applies_to_name: 'Steel rod 12 mm', required: 'yes', parameter: pm, value_kind: kind, mandatory: mand }, x || {});
let run = ok(api('imports.run', { kind: 'checklists', firstRow: 3, fileName: 'cl.xlsx', rows: [row('Weight per metre', 'number', 'yes', { min: '0.85', max: '0.92', good_min: '0.87', good_max: '0.90', unit: 'kg' }), row('Bend test', 'grade', 'yes'), row('Tag', 'yes_no', 'no')] }, sup), 'imp');
const icl = Store.find('mdm.item_checklist', c => c.item_id === rod.id && c.kind === 'receiving' && c.status === 'active').sort((a, b) => b.version_no - a.version_no)[0];
const ip = Store.find('mdm.item_check_param', x => x.item_checklist_id === icl.id);
check('three rows import as one checklist with its parameters graded', run.ok === 3 && ip.length === 3 && dtBool_(ip.find(x => x.parameter === 'Weight per metre').mandatory) && Number(ip.find(x => x.parameter === 'Weight per metre').good_min) === 0.87 && !dtBool_(ip.find(x => x.parameter === 'Tag').mandatory), run.errors);
run = ok(api('imports.run', { kind: 'checklists', firstRow: 3, fileName: 'old.xlsx', rows: [Object.assign(row('Old row', 'pass_fail', ''), { criticality: 'critical' })] }, sup), 'old');
check('an old template without Mandatory is reported, not saved', run.ok === 0 && /Mandatory/.test(JSON.stringify(run.errors)), run.errors);
run = ok(api('imports.run', { kind: 'checklists', firstRow: 3, fileName: 'bad.xlsx', rows: [row('Weight', 'number', 'yes', { min: '1', max: '2', good_min: '3' })] }, sup), 'bad');
check('a good band outside the limits in the file is reported', run.ok === 0 && /good band must lie inside/.test(JSON.stringify(run.errors)), run.errors);
done();
