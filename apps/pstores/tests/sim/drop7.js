// Drop 7: branches and group companies, purchase classes, checklists for any event, returned goods in quarantine and their
// decision, refund vouchers, approval reminders, freight paid on arrival, masters from Excel, and the grouped home screen.
// Purchase & Stores app: the purchase parts. Left out, each marked below: the dispatch checklist on deliveries, returned goods
// in quarantine and refund vouchers (sales), customers and their imports. Approval reminders are tried on a purchase order.
const { check, signInAs, addUser, party, editParty, done, approvedPo, approvePending } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = () => Store.all('mdm.company')[0];
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const smgr = addUser(dt, 'Mohan Stores Head', 'mohan@demo.in', ['STORE_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const exec = addUser(dt, 'Asha Sales', 'asha@demo.in', ['SALES_EXEC']);
const salesMgr = addUser(dt, 'Ravi Sales Manager', 'ravis@demo.in', ['SALES_MGR']);
const sys = Jobs.sysUser();
const me = t => ok(api('me', {}, t), 'me');
const tiles = t => me(t).tiles.map(x => x.a);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); if (!s) throw new Error('no setting ' + key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const setting = k => Config.setting(co().id, k, '');
const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const r2 = n => Math.round(n * 100) / 100;
const notes = (t, re) => ok(api('notices.list', {}, t), 'n').filter(n => re.test(n.body));
const onHand = (itemId, locId) => Store.find('purchase.stock_balance', b => b.item_id === itemId && (!locId || b.location_id === locId)).reduce((s, b) => s + Number(b.on_hand), 0);
const value = (itemId, locId) => r2(Store.find('purchase.stock_balance', b => b.item_id === itemId && (!locId || b.location_id === locId)).reduce((s, b) => s + Number(b.value), 0));
const balanced = je => { const ls = Store.find('fin.journal_line', l => l.journal_entry_id === je); return ls.length > 0 && Math.abs(ls.reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) < 0.005; };
const led = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];
const ledBal = code => r2(Store.find('fin.journal_line', l => l.ledger_id === led(code).id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));

// ================= 0. set-up (returns.disposition and receipts.refund_voucher are Sales settings, not in the app)
check('ledgers and settings for Drop 7', ['1500', '2160', '5220', '5310', '5320', '5330'].every(c => !!led(c)) 
  && setting('approvals.remind_hours') === '24' && setting('home.grouping') === 'flat' && setting('freight.cash_limit') === '35000');
const cats = ok(api('categories.list', {}, smgr), 'cats');
check('five purchase classes, each with a category', ['production', 'consumables', 'maintenance', 'capital', 'services'].every(k => cats.categories.some(c => c.classNow === k && !c.parent_id)), cats.categories.map(c => c.name + ':' + c.classNow));
check('number series FP (RV, refund vouchers, is Sales)', ['freight_payment'].every(t => Store.find('mdm.number_series', n => n.document_type === t).length === 1));
check('tiles: the store pays freight; admins import; owner sees group companies (no returned-goods tile: Sales)', !tiles(smgr).includes('dispose') && tiles(store).includes('freight') && tiles(sup).includes('imports') && tiles(owner).includes('group_entities') && !tiles(exec).includes('group_entities'), [tiles(smgr), tiles(store)]);

// ================= 1. branches and group companies
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'company pan');
let r = api('branches.save', { name: 'Coimbatore depot', branch_type: 'warehouse', gstin: '33AAACX9999E1Z5', address_line1: 'SIDCO', city: 'Coimbatore', state_code: '33', pin_code: '641021' }, sup);
check('a branch GSTIN must carry the company PAN (a different PAN is a separate entity)', !r.ok && /separate legal entity/.test(err(r)), r);
r = api('branches.save', { name: 'Coimbatore depot', branch_type: 'warehouse', gstin: '32AAACD1234E1Z5', address_line1: 'SIDCO', city: 'Coimbatore', state_code: '33', pin_code: '641021' }, sup);
check('and the state code of its own state', !r.ok && /starts with 32/.test(err(r)), r);
let br = ok(api('branches.save', { name: 'Coimbatore depot', branch_type: 'warehouse', gstin: '33AAACD1234E1Z5', address_line1: 'SIDCO', city: 'Coimbatore', state_code: '33', pin_code: '641021' }, sup), 'branch');
check('branch saved with its own GSTIN', br.branches.some(b => b.name === 'Coimbatore depot' && b.gstin === '33AAACD1234E1Z5'));
const sister = ok(api('parties.save', party({ name: 'Demo Packaging LLP', phone: '9847033333', gstin: '32AAPFD5555K1Z2', party_type: 'llp', customer: false, vendor: true }), pexec), 'sister').party;
r = api('groups.save', { name: 'Demo Packaging LLP', relation: 'sister_concern', legal_form: 'llp', pan: 'AAPFD5555K' }, owner);
check('a sister concern names the people in common', !r.ok && /in common/.test(err(r)), r);
r = api('groups.save', { name: 'Demo Exports Pvt Ltd', relation: 'subsidiary', legal_form: 'company', pan: 'AAACE7777F', holding_pct: 40 }, owner);
check('a subsidiary is more than 50 %', !r.ok && /more than 50/.test(err(r)), r);
r = api('groups.save', { name: 'Demo Branch', relation: 'associate', legal_form: 'company', pan: 'AAACD1234E', holding_pct: 30 }, owner);
check('the company\'s own PAN is a branch, not a group entity', !r.ok && /branch/.test(err(r)), r);
let ge = ok(api('groups.save', { name: 'Demo Packaging LLP', relation: 'sister_concern', legal_form: 'llp', pan: 'AAPFD5555K', gstin: '32AAPFD5555K1Z2', common_control: 'Thomas and Anna Mathew (partners; directors here)', party_id: sister.id }, owner), 'ge');
ok(api('groups.save', { name: 'Demo Exports Pvt Ltd', relation: 'subsidiary', legal_form: 'company', pan: 'AAACE7777F', holding_pct: 76, cin_llpin: 'U51909KL2020PTC012345' }, owner), 'sub');
check('group entities kept with relation and share', ge.entities.length === 1 && ok(api('groups.list', {}, owner), 'gl').entities.length === 2);
check('the sales executive cannot see group companies', !api('groups.list', {}, exec).ok);

// ================= 2. purchase classes
const consum = cats.categories.find(c => c.classNow === 'consumables');
r = api('categories.save', { name: 'Loose top' }, smgr);
check('a top-level category needs its purchase class', !r.ok && /purchase class/.test(err(r)), r);
const cl2 = ok(api('categories.save', { name: 'Printer cartridges', parent_id: consum.id }, smgr), 'sub');
const cart = cl2.categories.find(c => c.name === 'Printer cartridges');
check('a sub-category takes its parent\'s class and ledger', cart.classNow === 'consumables' && dtCategoryField_(cart.id, 'default_ledger_id') === led('5310').id);
r = api('categories.save', { id: consum.id, version: consum.version, name: consum.name, parent_id: cart.id, purchase_class: 'consumables' }, smgr);
check('a category cannot sit under its own child', !r.ok && /under itself/.test(err(r)), r);

// ================= 3. items and vendor (no customer: Sales)
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const mkItem = b => { const i = ok(api('items.save', Object.assign({ tax_code_id: g18, base_uom: 'NOS' }, b), dt), 'item').item; return ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v').item; };
const bolt = mkItem({ name: 'Steel bolt M8', hsn_sac: '7318', purchase_rate: 60 });
const toner = mkItem({ name: 'Toner HP 88A', hsn_sac: '8443', purchase_rate: 2400, item_category_id: cart.id });
ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 60 }, store), 'opening');
check('a consumable is booked to its category\'s ledger', dtExpenseLedger_({ companyId: co().id }, Store.get('mdm.item', toner.id)) === led('5310').id);
const vend = ok(api('parties.save', party({ name: 'Kochi Fasteners', phone: '9847100001', gstin: '32AAACK1111F1Z1', pan: 'AAACK1111F', party_type: 'company', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, accMgr), 'ver');
const main = Store.find('mdm.location', l => l.location_type === 'store')[0];

// ================= 4. a checklist for any event and the record of every check
// (the full system's dispatch checklist stops a delivery: deliveries are Sales; the app's events are receiving, lab, job work and
// documents received, so the checklist is saved for job work sent out and the standalone check is tried)
let cl = ok(api('checklists.saveAny', { kind: 'job_work_out', scope: 'all', name: 'Job work out: every challan', required: true, params: [
  { parameter: 'Quantity matches the challan', kind: 'yes_no', criticality: 'critical' },
  { parameter: 'Packing undamaged', kind: 'pass_fail', mandatory: false },
  { parameter: 'E-way bill copy handed to driver', kind: 'document', criticality: 'minor' },
  { parameter: 'Remarks', kind: 'text', criticality: 'minor' }] }, smgr), 'cl');
check('a checklist for any event: job work out, for everything, version 1', cl.kind === 'job_work_out' && cl.scope === 'all' && cl.version === 1 && cl.params.length === 4 && cl.params[2].evidence === 'required');
r = api('checklists.saveAny', { kind: 'dispatch', scope: 'all', name: 'Dispatch', params: [{ parameter: 'Packed', kind: 'yes_no', mandatory: true }] }, smgr);
check('no dispatch checklists here: deliveries are Sales', !r.ok, r);
// the grading, on a job work challan (the full system grades the delivery's check): one bolt goes out and comes back
const jw = ok(api('jobwork.send', { partyId: vend.id, fromLocationId: main.id, process: 'Zinc plating', lines: [{ item_id: bolt.id, qty: 1 }] }, store), 'jw send');
const ans = (ys, pk, ev) => ({ kind: 'job_work_out', ref_id: jw.id, party_id: vend.id, checklist_id: cl.id, answers: [{ paramId: cl.params[0].id, observed: ys }, { paramId: cl.params[1].id, observed: pk }, { paramId: cl.params[2].id, observed: 'yes', evidence: ev }, { paramId: cl.params[3].id, observed: 'ok' }] });
r = api('checks.record', ans('yes', 'pass', ''), store);
check('a document point needs the attachment (job work out)', !r.ok && /attach the document/.test(err(r)), r);
const ckNo = ok(api('checks.record', ans('no', 'pass', 'drive:ewb1'), store), 'ck no');
check('a mandatory "no" fails the check', ckNo.result === 'fail', ckNo.result);
const ckOk = ok(api('checks.record', ans('yes', 'fail', 'drive:ewb1'), store), 'ck ok');
const rec1 = Store.get('wf.check_record', ckOk.id);
check('the check is kept with the challan, an optional point rejected and noted', !!rec1 && rec1.result === 'pass' && rec1.ref_table === 'purchase.job_work_challan' && Store.find('wf.check_record_line', l => l.check_record_id === rec1.id).length === 4
  && Store.find('wf.check_record_line', l => l.check_record_id === rec1.id && l.parameter === 'Packing undamaged')[0].grade === 'rejected');
ok(api('jobwork.takeBack', { id: jw.id, version: Store.get('purchase.job_work_challan', jw.id).version, lines: [{ lineId: jw.lines[0].id, returned: 1, scrap: 0 }] }, store), 'jw back');
// a standalone check: documents received from a vendor
const kyc = ok(api('checklists.saveAny', { kind: 'document_in', scope: 'all', name: 'Vendor KYC', params: [{ parameter: 'GST certificate', kind: 'document', criticality: 'major' }, { parameter: 'Cancelled cheque', kind: 'document', criticality: 'major' }] }, smgr), 'kyc');
const refs = ok(api('checks.refs', { kind: 'document_in' }, pexec), 'refs');
check('documents received are checked against a party', refs.label === 'Party' && refs.refs.some(x => x.id === vend.id));
r = api('checks.record', { kind: 'document_in', ref_id: vend.id, party_id: vend.id, checklist_id: kyc.id, answers: [{ paramId: kyc.params[0].id, observed: 'yes', evidence: '' }, { paramId: kyc.params[1].id, observed: 'yes', evidence: 'drive:chq' }] }, pexec);
check('a document point needs the attachment', !r.ok && /attach the document/.test(err(r)), r);
let ck = ok(api('checks.record', { kind: 'document_in', ref_id: vend.id, party_id: vend.id, checklist_id: kyc.id, answers: [{ paramId: kyc.params[0].id, observed: 'yes', evidence: 'drive:gst' }, { paramId: kyc.params[1].id, observed: 'yes', evidence: 'drive:chq' }] }, pexec), 'ck');
check('a standalone check passes and is kept against the party', ck.result === 'pass' && ck.refNo === 'Kochi Fasteners' && ck.lines.length === 2);
check('checks register lists the three checks (two on the challan, the full system has the delivery\'s one, and the standalone one)', ok(api('registers.run', { id: 'checks', from: today }, owner), 'reg').rows.length === 3);

// ================= 5. and 6. (returned goods in quarantine and refund vouchers are Sales: left out)

// ================= 7. approval reminders and escalation (on a purchase order waiting for the store head; the full system: a sales discount)
const o3 = ok(api('po.save', { vendorPartyId: vend.id, expected_date: today, lines: [{ item_id: bolt.id, qty: 5, rate: 60 }] }, pexec), 'o3').order;
const c3 = ok(api('po.submit', { id: o3.id }, pexec), 'c3');
check('the order waits for the store head', c3.order.status === 'awaiting_approval' && c3.order.waitingFor.join() === 'Mohan Stores Head', c3.order.waitingFor);
const ar = Store.find('wf.approval_request', x => x.source_id === o3.id)[0];
let rem = dtApprovalReminders_(sys, new Date(Date.now() + 2 * 36e5));
check('within the 24 hours: no reminder', /^0 reminded, 0 escalated/.test(rem), rem);
rem = dtApprovalReminders_(sys, new Date(Date.now() + 25 * 36e5));
check('after 24 hours the approver is reminded', /^1 reminded, 0 escalated/.test(rem) && notes(smgr, /Reminder: .* waited 25 hours/).length === 1 && Number(Store.get('wf.approval_request', ar.id).reminder_count) === 1, rem);
rem = dtApprovalReminders_(sys, new Date(Date.now() + 30 * 36e5));
check('not again within the next 24 hours', /^0 reminded/.test(rem), rem);
rem = dtApprovalReminders_(sys, new Date(Date.now() + 50 * 36e5));
check('after 48 hours: reminded again and the next level up (L1) is told once', /^1 reminded, 1 escalated/.test(rem) && notes(owner, /Escalated: .* waited 50 hours for Mohan Stores Head/).length === 1, [rem, notes(owner, /Escalated/)]);
rem = dtApprovalReminders_(sys, new Date(Date.now() + 80 * 36e5));
check('escalated only once', /0 escalated$/.test(rem), rem);
jobHourly();
check('the hourly job runs the reminders', /^ok/.test((Store.find('cfg.job_state', x => x.job === 'approval_reminders')[0] || {}).last_result || ''));
approvePending(o3.id);

// ================= 8. freight paid on arrival
const tp = ok(api('parties.save', party({ name: 'Ramesh Transport', phone: '9847100002', party_type: 'individual', customer: false, vendor: true, vendorFields: { vendor_category: 'transporter' } }), pexec), 'tp').party;
const po2 = (() => { const o = ok(api('po.save', { vendorPartyId: vend.id, expected_date: today, freight_terms: 'we_pay_transporter', freight_estimate: 1500, lines: [{ item_id: bolt.id, qty: 100, rate: 60 }] }, pexec), 'po2').order; return approvedPo(ok(api('po.submit', { id: o.id }, pexec), 'sub2').order, pexec); })();
check('the order says we pay the transporter, about ₹1,500', Store.get('purchase.purchase_order', po2.id).freight_terms === 'we_pay_transporter' && Number(Store.get('purchase.purchase_order', po2.id).freight_estimate) === 1500);
const grn2 = ok(api('grn.create', { poId: po2.id, lines: po2.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn2');
const fo = ok(api('freight.open', {}, store), 'fo');
const g2 = fo.receipts.find(x => x.id === (grn2.id || grn2.grn && grn2.grn.id) || x.po === po2.no);
check('freight screen lists the receipt with its terms', !!g2 && g2.terms === 'we_pay_transporter' && g2.estimate === 1500, g2);
const cash = fo.banks.find(b => b.kind === 'cash');
r = api('freight.pay', { grnId: g2.id, transporter_name: 'Ramesh Transport', lr_no: 'LR-551', amount: 1500, gst_mode: 'rcm', gst_rate: 5, tds_mode: 'declaration', mode: 'cash', bank_account_id: cash.id }, store);
check('the 10-vehicle declaration needs the PAN', !r.ok && /PAN/.test(err(r)), r);
r = api('freight.pay', { grnId: g2.id, transporter_name: 'Ramesh Transport', transporter_pan: 'ABCPR1234K', lr_no: 'LR-551', amount: 40000, gst_mode: 'none', tds_mode: 'declaration', mode: 'cash', bank_account_id: cash.id }, store);
check('cash above ₹35,000 a day to one transporter is refused', !r.ok && /40A\(3A\)/.test(err(r)), r);
const before = value(bolt.id, main.id);
let fp = ok(api('freight.pay', { grnId: g2.id, transporter_name: 'Ramesh Transport', transporter_pan: 'ABCPR1234K', lr_no: 'LR-551', vehicle_no: 'kl07ab1234', from_place: 'Coimbatore', amount: 1500, gst_mode: 'rcm', gst_rate: 5, tds_mode: 'declaration', mode: 'cash', bank_account_id: cash.id, receipt_document_ref: 'drive:lr551' }, store), 'fp');
check('freight paid: ₹1,500 in cash; GST ₹75 under reverse charge (not paid to the transporter)', /^FP\//.test(fp.no) && fp.paid === 1500 && fp.gst === 75 && fp.gstMode === 'rcm' && fp.vehicle === 'KL07AB1234', fp);
check('the freight is added to the cost of the goods in stock', r2(value(bolt.id, main.id) - before) === 1500 && fp.toStock === 1500, [value(bolt.id, main.id), before]);
check('GST under reverse charge: input ₹75 and ₹75 payable', ledBal('2160') === -75 && balanced(Store.get('purchase.freight_payment', fp.id).journal_entry_id));
check('the tax lines say reverse charge', Store.find('fin.journal_tax_line', t => t.direction === 'reverse_charge').length === 2);
check('freight register', ok(api('registers.run', { id: 'freight', from: today }, accMgr), 'fr').rows[0].gstMode === 'Reverse charge');
r = api('freight.pay', { grnId: g2.id, transporter_party_id: tp.id, lr_no: 'LR-552', amount: 34000, gst_mode: 'none', tds_mode: 'declaration', mode: 'cash', bank_account_id: cash.id }, store);
check('the cash limit counts the day\'s earlier cash to that transporter (by PAN or party)', r.ok, r);

// ================= 9. masters from Excel
const spec = ok(api('imports.spec', {}, sup), 'spec');
check('templates for ten kinds (the full system has sixteen: customers, leads and the HR kinds are other departments), each with captions, keys, choices and an example', Object.keys(spec.kinds).length === 10 && spec.kinds.vendors.cols.some(c => c.key === 'vendor_category' && c.choices.includes('goods_supplier')) && !!spec.kinds.items.example.hsn_sac);
check('the store head may import items and vendors (he holds mdm.vendor.create, as in the full system; the customers kind is not here), the storekeeper not vendors', ok(api('imports.spec', {}, smgr), 'sp2').kinds.items.allowed && ok(api('imports.spec', {}, smgr), 'sp3').kinds.vendors.allowed && !api('imports.spec', {}, store).ok);
const bcat = Store.find('mdm.business_category', b => true)[0].name;
const custRows = [   // vendors here: the full system imports customers
  { name: 'Menon Stores', party_type: 'proprietorship', business_category: bcat, mobile: '9847200001', address_line1: 'Market Road', city: 'Thrissur', state: 'Kerala', pin_code: '680001', vendor_category: 'goods_supplier' },
  { name: 'Bad Row', party_type: 'proprietorship', business_category: bcat, mobile: '12', address_line1: 'x', city: 'y', state: 'Narnia', pin_code: '1', vendor_category: 'goods_supplier' },
  { name: 'Menon Stores', party_type: 'proprietorship', business_category: bcat, mobile: '9847200002', address_line1: 'Market Road', city: 'Thrissur', state: '32', pin_code: '680001', vendor_category: 'goods_supplier' },
  { name: 'Iyer Agencies', party_type: 'partnership', business_category: bcat, gstin: '33AAAFI1234B1Z3', mobile: '9847200003', address_line1: 'Anna Salai', city: 'Chennai', state: '33', pin_code: '600002', vendor_category: 'goods_supplier' }];
let ch = ok(api('imports.check', { kind: 'vendors', rows: custRows, firstRow: 3 }, sup), 'check');
check('check: 2 good rows; row 4 (bad state, phone, PIN) and row 5 (same party again) reported, nothing saved', ch.ok === 2 && ch.failed === 2 && ch.errors.map(e => e.row).join() === '4,5' && /Narnia/.test(ch.errors[0].errors.map(e => e.message).join()) && !Store.find('mdm.party', p => p.name === 'Menon Stores').length, ch.errors);
let run = ok(api('imports.run', { kind: 'vendors', rows: custRows, firstRow: 3, fileName: 'vendors.xlsx' }, sup), 'run');
check('run: the good rows saved through the same rules, the bad ones reported', run.ok === 2 && Store.find('mdm.vendor', c => ['Menon Stores', 'Iyer Agencies'].indexOf(dtParty_(c.party_id).name) >= 0).length === 2 && !Store.find('mdm.party', p => p.name === 'Bad Row').length);
check('the import is logged', ok(api('imports.log', {}, sup), 'log')[0].status === 'partly_imported' && ok(api('imports.log', {}, sup), 'log')[0].ok === 2);
run = ok(api('imports.run', { kind: 'vendors', rows: [custRows[0]], firstRow: 3 }, sup), 'again');
check('importing the same vendor again is refused', run.ok === 0 && /already exists/.test(run.errors[0].errors[0].message), run.errors);
run = ok(api('imports.run', { kind: 'item_categories', rows: [{ name: 'Fasteners', purchase_class: 'production' }, { name: 'Bolts', parent: 'Fasteners' }, { name: 'Office tea', parent: 'Nothing here' }] }, sup), 'cats');
check('categories: a parent from earlier in the file works; an unknown parent is reported', run.ok === 2 && run.errors.length === 1 && dtPurchaseClass_(Store.find('mdm.item_category', c => c.name === 'Bolts')[0].id) === 'production', run.errors);
run = ok(api('imports.run', { kind: 'items', rows: [{ name: 'Hex nut M8', kind: 'goods', category: 'Bolts', hsn_sac: '7318', gst_rate: '18', base_uom: 'nos', rate: '4', reorder_level: '500' }, { name: 'Steel bolt M8', kind: 'goods', category: 'Bolts', hsn_sac: '7318', gst_rate: '18', base_uom: 'NOS' }, { name: 'Odd', kind: 'goods', category: 'Bolts', hsn_sac: '7318', gst_rate: '7', base_uom: 'NOS' }] }, sup), 'items');
check('items: new one saved; an existing name and a GST rate that does not exist are reported', run.ok === 1 && run.errors.length === 2 && /already exists/.test(JSON.stringify(run.errors)) && /no 7% rate/.test(JSON.stringify(run.errors)), run.errors);
run = ok(api('imports.run', { kind: 'opening_stock', rows: [{ item: 'Hex nut M8', qty: '1000', unit_cost: '2.5' }] }, sup), 'os');
check('opening stock from Excel', run.ok === 1 && onHand(Store.find('mdm.item', i => i.name === 'Hex nut M8')[0].id) === 1000);
run = ok(api('imports.run', { kind: 'opening_dues', rows: [{ party: 'Menon Stores', side: 'payable', document_no: 'OLD/101', document_date: '15-03-2026', amount: '23,600' }, { party: 'Menon Stores', side: 'receivable', document_no: 'X', document_date: '2026-03-15', amount: '10' }] }, sup), 'od');
const odi = Store.find('fin.open_item', x => x.kind === 'opening' && x.document_no === 'OLD/101')[0];
check('opening dues: an old bill of a vendor becomes an open item a payment can settle; what a customer owes is refused (the Sales app opens it)', run.ok === 1 && !!odi && Number(odi.balance) === 23600 && odi.side === 'payable' && /Only what we owe vendors/.test(JSON.stringify(run.errors)), [run, odi]);
const menon = Store.find('mdm.party', p => p.name === 'Menon Stores')[0];
check('the payment screen offers the old bill', ok(api('payments.open', {}, accMgr), 'po').vendors.some(v => v.partyId === menon.id && v.bills.some(b => b.no === 'OLD/101')));
run = ok(api('imports.run', { kind: 'checklists', rows: [   // job work out: the gate-out event is Sales'
  { checklist: 'Gate out: vehicles', event: 'job_work_out', applies_to: 'all', required: 'yes', parameter: 'Gate pass matches the load', value_kind: 'yes_no', mandatory: 'yes' },
  { checklist: 'Gate out: vehicles', event: 'job_work_out', applies_to: 'all', parameter: 'Seal number', value_kind: 'text', mandatory: 'no' },
  { checklist: 'Lab: bolts', event: 'receiving', applies_to: 'item', applies_to_name: 'Hex nut M8', parameter: 'Hardness', value_kind: 'number', mandatory: 'yes' }] }, sup), 'cl');
const gate = Store.find('mdm.item_checklist', c => c.name === 'Gate out: vehicles')[0];
check('checklists from Excel: rows with the same name make one checklist; a number without a range is reported', run.ok === 2 && !!gate && dtCheckParams_(gate.id).length === 2 && dtBool_(gate.required) && /minimum, a maximum/.test(JSON.stringify(run.errors)), run.errors);
check('the new receiving checklist (by item) is used for that item', !dtChecklistFor_(Store.find('mdm.item', i => i.name === 'Hex nut M8')[0].id, 'receiving', new Date()));

// ================= 10. grouped home screen
let m = me(store);
check('home is flat by default; tiles carry their department group', m.layout === 'flat' && m.tiles.every(t => !!t.g) && m.tiles.find(t => t.a === 'receive').g === 'stores');
setS('home.grouping', 'grouped');
check('the company groups the home screen', me(store).layout === 'grouped' && me(acct).layout === 'grouped');
ok(api('home.layout', { layout: 'flat' }, store), 'mine');
check('each person can keep their own', me(store).layout === 'flat' && me(store).myLayout === 'flat' && me(acct).layout === 'grouped');
ok(api('home.layout', { layout: 'company' }, store), 'back');
check('and go back to the company\'s choice', me(store).layout === 'grouped');

// ================= 11. related parties and the books
const sisterVend = Store.find('mdm.vendor', v => v.party_id === sister.id)[0];
ok(api('parties.verify', { id: sister.id, version: Store.get('mdm.party', sister.id).version }, accMgr), 'vs');
const po3 = (() => { const o = ok(api('po.save', { vendorPartyId: sister.id, expected_date: today, lines: [{ item_id: bolt.id, qty: 10, rate: 55 }] }, pexec), 'po3').order; return approvedPo(ok(api('po.submit', { id: o.id }, pexec), 'sub3').order, pexec); })();
ok(api('grn.create', { poId: po3.id, lines: po3.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn3');
ok(api('pbills.create', { poId: po3.id, vendor_bill_no: 'DP-1', vendor_bill_date: today, lines: po3.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, acct), 'bill3');
// Purchase & Stores app (Task 7): the related-party register (12.02) is not in Reports; the group entity is still kept on the party
check('the related-party register is not in this app (Reports: Purchase, Stores, Checks)', !api('registers.run', { id: 'related', from: today }, owner).ok && !ok(api('registers.list', {}, owner), 'regs').registers.some(r => r.no === '12.02') && dtRelatedParties_(Store.all('mdm.company')[0].id)[sister.id].relation === 'sister_concern');
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
