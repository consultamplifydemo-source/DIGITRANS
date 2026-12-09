// Drop 7: branches and group companies, purchase classes, checklists for any event, returned goods in quarantine and their
// decision, refund vouchers, approval reminders, freight paid on arrival, masters from Excel, and the grouped home screen.
const { check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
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

// ================= 0. set-up
check('ledgers and settings for Drop 7', ['1500', '2160', '5220', '5310', '5320', '5330'].every(c => !!led(c)) && setting('returns.disposition') === 'restock' && setting('receipts.refund_voucher') === 'no'
  && setting('approvals.remind_hours') === '24' && setting('home.grouping') === 'flat' && setting('freight.cash_limit') === '35000');
const cats = ok(api('categories.list', {}, smgr), 'cats');
check('five purchase classes, each with a category', ['production', 'consumables', 'maintenance', 'capital', 'services'].every(k => cats.categories.some(c => c.classNow === k && !c.parent_id)), cats.categories.map(c => c.name + ':' + c.classNow));
check('number series RV and FP', ['refund_voucher', 'freight_payment'].every(t => Store.find('mdm.number_series', n => n.document_type === t).length === 1));
check('tiles: the store head decides returned goods and pays freight; admins import; owner sees group companies', tiles(smgr).includes('dispose') && tiles(store).includes('freight') && tiles(sup).includes('imports') && tiles(owner).includes('group_entities') && !tiles(exec).includes('group_entities'), [tiles(smgr), tiles(store)]);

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

// ================= 3. items, customer, vendor
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const mkItem = b => { const i = ok(api('items.save', Object.assign({ tax_code_id: g18, base_uom: 'NOS' }, b), dt), 'item').item; return ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v').item; };
const bolt = mkItem({ name: 'Steel bolt M8', hsn_sac: '7318', rate: 100, floor_price: 50 });
const toner = mkItem({ name: 'Toner HP 88A', hsn_sac: '8443', rate: 3000, item_category_id: cart.id });
ok(api('items.opening', { id: bolt.id, qty: 100, unit_cost: 60 }, store), 'opening');
check('a consumable is booked to its category\'s ledger', dtExpenseLedger_({ companyId: co().id }, Store.get('mdm.item', toner.id)) === led('5310').id);
const cust = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5' }), exec), 'cust').party;
ok(editParty(accMgr, cust.id, b => Object.assign(b.customer, { credit_limit: 900000, credit_status: 'open' })), 'credit');
const custId = Store.find('mdm.customer', c => c.party_id === cust.id)[0].id;
const vend = ok(api('parties.save', party({ name: 'Kochi Fasteners', phone: '9847100001', gstin: '32AAACK1111F1Z1', pan: 'AAACK1111F', party_type: 'company', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, accMgr), 'ver');

// ================= 4. dispatch checklist (required) and the record of every check
let cl = ok(api('checklists.saveAny', { kind: 'dispatch', scope: 'all', name: 'Dispatch: every consignment', required: true, params: [
  { parameter: 'Quantity matches the invoice', kind: 'yes_no', criticality: 'critical' },
  { parameter: 'Packing undamaged', kind: 'pass_fail', mandatory: false },
  { parameter: 'E-way bill copy handed to driver', kind: 'document', criticality: 'minor' },
  { parameter: 'Remarks', kind: 'text', criticality: 'minor' }] }, smgr), 'cl');
check('a checklist for any event: dispatch, for everything, version 1', cl.kind === 'dispatch' && cl.scope === 'all' && cl.version === 1 && cl.params.length === 4 && cl.params[2].evidence === 'required');
const sell = (lines, checks) => {
  const o = ok(api('orders.save', { customerId: custId, lines }, exec), 'order').order;
  ok(api('orders.confirm', { id: o.id }, exec), 'confirm');
  const pend = ok(api('deliveries.pending', {}, store), 'dp').find(x => x.id === o.id);
  return { o, pend, deliver: c => api('deliveries.create', { orderId: o.id, lines: pend.lines.map(l => ({ soLineId: l.soLineId, qty: l.left })), checks: c }, store) };
};
let s1 = sell([{ item_id: bolt.id, qty: 10 }]);
r = s1.deliver();
check('a required dispatch check stops the delivery until it is filled', !r.ok && /Dispatch: every consignment/.test(err(r)), r);
const ans = (ys, pk, ev) => ({ checklist_id: cl.id, answers: [{ paramId: cl.params[0].id, observed: ys }, { paramId: cl.params[1].id, observed: pk }, { paramId: cl.params[2].id, observed: 'yes', evidence: ev }, { paramId: cl.params[3].id, observed: 'ok' }] });
r = s1.deliver([ans('yes', 'pass', '')]);
check('a document point needs the attachment', !r.ok && /attach the document/.test(err(r)), r);
r = s1.deliver([ans('no', 'pass', 'drive:ewb1')]);
check('a mandatory "no" stops the goods', !r.ok && /cannot go/.test(err(r)) && onHand(bolt.id) === 100, r);
let dl = ok(s1.deliver([ans('yes', 'fail', 'drive:ewb1')]), 'deliver');
const rec1 = Store.find('wf.check_record', x => x.ref_id === dl.id)[0];
check('delivered; the check is kept with the delivery, an optional point rejected and noted', !!rec1 && rec1.result === 'pass' && rec1.ref_table === 'sales.delivery' && Store.find('wf.check_record_line', l => l.check_record_id === rec1.id).length === 4
  && Store.find('wf.check_record_line', l => l.check_record_id === rec1.id && l.parameter === 'Packing undamaged')[0].grade === 'rejected');
const inv1 = ok(api('invoices.create', { orderId: s1.o.id }, exec), 'inv');
// a standalone check: documents received from a vendor
const kyc = ok(api('checklists.saveAny', { kind: 'document_in', scope: 'all', name: 'Vendor KYC', params: [{ parameter: 'GST certificate', kind: 'document', criticality: 'major' }, { parameter: 'Cancelled cheque', kind: 'document', criticality: 'major' }] }, smgr), 'kyc');
const refs = ok(api('checks.refs', { kind: 'document_in' }, pexec), 'refs');
check('documents received are checked against a party', refs.label === 'Party' && refs.refs.some(x => x.id === vend.id));
let ck = ok(api('checks.record', { kind: 'document_in', ref_id: vend.id, party_id: vend.id, checklist_id: kyc.id, answers: [{ paramId: kyc.params[0].id, observed: 'yes', evidence: 'drive:gst' }, { paramId: kyc.params[1].id, observed: 'yes', evidence: 'drive:chq' }] }, pexec), 'ck');
check('a standalone check passes and is kept against the party', ck.result === 'pass' && ck.refNo === 'Kochi Fasteners' && ck.lines.length === 2);
check('checks register lists both', ok(api('registers.run', { id: 'checks', from: today }, owner), 'reg').rows.length === 2);

// ================= 5. returned goods in quarantine
setS('returns.disposition', 'quarantine');
const ils = Store.find('sales.invoice_line', l => l.invoice_id === inv1.id);
let cn = ok(api('credit.save', { invoice_id: inv1.id, reason_kind: 'goods_return', note: 'Wrong grade', lines: [{ invoiceLineId: ils[0].id, qty: 6 }] }, exec), 'cn');
const aw = ok(api('credit.awaited', {}, store), 'aw').find(x => x.id === cn.id);
cn = ok(api('credit.receive', { id: cn.id, version: aw.version, lines: [{ lineId: aw.lines[0].id, qty: 6, condition: 'damaged' }] }, store), 'recv');
const qloc = Store.find('mdm.location', l => l.location_type === 'quarantine' && l.name === 'Quarantine')[0];
check('counted in: straight into quarantine at the cost they left at (good or damaged)', !!qloc && onHand(bolt.id, qloc.id) === 6 && value(bolt.id, qloc.id) === 360 && cn.lines[0].disposition === 'pending', [onHand(bolt.id, qloc.id), value(bolt.id, qloc.id)]);
check('the decision-maker is told', notes(smgr, /in quarantine: decide/).length === 1);
r = api('credit.cancel', { id: cn.id, version: cn.version, reason: 'x' }, acct);
check('a note whose goods are in quarantine cannot be cancelled', !r.ok && /quarantine/.test(err(r)));
cn = ok(api('credit.post', { id: cn.id, version: Store.get('sales.credit_note', cn.id).version }, acct), 'post');
check('posting does not bring the goods in twice', cn.status === 'posted' && onHand(bolt.id) === 96);
// a required return inspection
const insp = ok(api('checklists.saveAny', { kind: 'return_inspection', scope: 'category', item_category_id: bolt.item_category_id || Store.get('mdm.item', bolt.id).item_category_id, name: 'Return inspection: fasteners', required: true,
  params: [{ parameter: 'Thread damage', kind: 'pass_fail', criticality: 'major' }, { parameter: 'Count', kind: 'number', min: 0, max: 1000, criticality: 'minor' }] }, smgr), 'insp');
let pend = ok(api('dispose.pending', {}, smgr), 'pend');
const line = pend.lines[0];
check('pending: 6 waiting, the category\'s inspection must be filled', pend.lines.length === 1 && line.left === 6 && line.unitCost === 60 && line.checklist && line.checklist.mustFill, line);
r = api('dispose.decide', { lineId: line.id, decisions: [{ action: 'restock', qty: 2, to_location_id: Store.find('mdm.location', l => l.location_type === 'store')[0].id }] }, smgr);
check('no decision before the inspection', !r.ok && /Return inspection: fasteners/.test(err(r)), r);
const main = Store.find('mdm.location', l => l.location_type === 'store' && l.name !== 'Seconds')[0];
r = api('dispose.decide', { lineId: line.id, check: { checklist_id: insp.id, answers: [{ paramId: insp.params[0].id, observed: 'fail' }, { paramId: insp.params[1].id, observed: 6 }] }, decisions: [{ action: 'restock', qty: 7, to_location_id: main.id }] }, smgr);
check('cannot decide more than is waiting', !r.ok && /Only 6/.test(err(r)), r);
r = api('dispose.decide', { lineId: line.id, check: { checklist_id: insp.id, answers: [{ paramId: insp.params[0].id, observed: 'fail' }, { paramId: insp.params[1].id, observed: 6 }] },
  decisions: [{ action: 'restock', qty: 2, to_location_id: main.id }, { action: 'seconds', qty: 2, new_unit_cost: 25, note: 'Thread nicked' }, { action: 'scrap', qty: 1, note: 'Bent' }] }, store);
check('the storekeeper cannot decide', !r.ok);
let dd = ok(api('dispose.decide', { lineId: line.id, check: { checklist_id: insp.id, answers: [{ paramId: insp.params[0].id, observed: 'fail' }, { paramId: insp.params[1].id, observed: 6 }] },
  decisions: [{ action: 'restock', qty: 2, to_location_id: main.id }, { action: 'seconds', qty: 2, new_unit_cost: 25, note: 'Thread nicked' }, { action: 'scrap', qty: 1, note: 'Bent' }] }, smgr), 'decide');
const secLoc = Store.find('mdm.location', l => l.name === 'Seconds')[0];
check('restock 2, seconds 2 at ₹25, scrap 1 (under the limit): stock moved and written down', onHand(bolt.id, qloc.id) === 1 && onHand(bolt.id, main.id) === 96 - 6 + 2 && onHand(bolt.id, secLoc.id) === 2 && value(bolt.id, secLoc.id) === 50,
  [onHand(bolt.id, qloc.id), onHand(bolt.id, main.id), onHand(bolt.id, secLoc.id), value(bolt.id, secLoc.id)]);
check('loss of ₹70 + ₹60 to stock written off', ledBal('5220') === 130, ledBal('5220'));
check('the inspection is kept with the credit note', Store.find('wf.check_record', x => x.kind === 'return_inspection' && x.ref_id === cn.id).length === 1);
check('the line is partly decided: 1 left', ok(api('dispose.pending', {}, smgr), 'p2').lines[0].left === 1);
// return to the supplier: a draft debit note on the vendor's latest bill with the item
const po = (() => { const o = ok(api('po.save', { vendorPartyId: vend.id, expected_date: today, lines: [{ item_id: bolt.id, qty: 50, rate: 58 }] }, pexec), 'po').order; return approvedPo(ok(api('po.submit', { id: o.id }, pexec), 'sub').order, pexec); })();
const grn = ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KF-77', vendor_bill_date: today, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, acct), 'bill');
dd = ok(api('dispose.decide', { lineId: line.id, decisions: [{ action: 'return_to_vendor', qty: 1, vendor_party_id: vend.id, note: 'Supplier defect' }] }, smgr), 'rtv');
const dn = Store.find('purchase.debit_note', d => d.debit_no === dd.debitNotes[0])[0];
check('return to the supplier raises a draft debit note on bill KF-77 from quarantine', !!dn && dn.status === 'draft' && dn.reason_kind === 'goods_return' && Store.find('purchase.debit_note_line', l => l.debit_note_id === dn.id)[0].location_id === qloc.id);
check('the line is fully decided', Store.get('sales.credit_note_line', line.id).disposition_status === 'decided' && ok(api('dispose.pending', {}, smgr), 'p3').lines.length === 0);
// scrap above the limit needs a second person
setS('returns.disposition', 'choose');
const inv2 = (() => { const s = sell([{ item_id: bolt.id, qty: 100 }]); const p = ok(api('deliveries.pending', {}, store), 'dp2'); ok(api('deliveries.create', { orderId: s.o.id, lines: s.pend.lines.map(l => ({ soLineId: l.soLineId, qty: l.left })), checks: [ans('yes', 'pass', 'drive:x')] }, store), 'd2'); return ok(api('invoices.create', { orderId: s.o.id }, exec), 'inv2'); })();
const ils2 = Store.find('sales.invoice_line', l => l.invoice_id === inv2.id);
let cn2 = ok(api('credit.save', { invoice_id: inv2.id, reason_kind: 'goods_return', note: 'Rusted lot', lines: [{ invoiceLineId: ils2[0].id, qty: 100 }] }, exec), 'cn2');
let aw2 = ok(api('credit.awaited', {}, smgr), 'aw2').find(x => x.id === cn2.id);
cn2 = ok(api('credit.receive', { id: cn2.id, version: aw2.version, lines: [{ lineId: aw2.lines[0].id, qty: 100, condition: 'damaged', hold: 'quarantine' }] }, smgr), 'recv2');
check('choose: the authorised person kept them in quarantine', cn2.lines[0].disposition === 'pending' && onHand(bolt.id, qloc.id) === 101);
const l2 = ok(api('dispose.pending', {}, smgr), 'p4').lines[0];
dd = ok(api('dispose.decide', { lineId: l2.id, check: { checklist_id: insp.id, answers: [{ paramId: insp.params[0].id, observed: 'fail' }, { paramId: insp.params[1].id, observed: 100 }] }, decisions: [{ action: 'scrap', qty: 100, note: 'Rusted through' }] }, smgr), 'scrap');
const wait = ok(api('dispose.pending', {}, owner), 'p5').awaiting[0];
check('scrap of ₹6,000 above the ₹5,000 limit waits for approval; stock stays', dd.awaiting && wait && wait.qty === 100 && onHand(bolt.id, qloc.id) === 101 && notes(owner, /wants to scrap/).length === 1, [dd, wait]);
r = api('dispose.approve', { id: wait.id, version: wait.version, approve: true }, smgr);
check('the one who asked cannot approve it', !r.ok);
ok(api('dispose.approve', { id: wait.id, version: wait.version, approve: true, comment: 'Seen the photos' }, owner), 'appr');
check('approved: scrapped and written off', onHand(bolt.id, qloc.id) === 1 && r2(ledBal('5220') - 130 - wait.value) === 0 && Store.get('sales.return_disposition', wait.id).status === 'done', [onHand(bolt.id, qloc.id), ledBal('5220'), Store.get('sales.return_disposition', wait.id).status]);
check('returned goods register', ok(api('registers.run', { id: 'dispositions', from: today }, owner), 'dreg').rows.length === 5);
// nightly reminder for goods held too long
const lateRun = dtReturnsNightly_(sys);
check('nothing held too long yet', lateRun === 'none late', lateRun);

// ================= 6. refund vouchers
check('refunds are off until switched on', !tiles(acct).includes('refunds') && !api('refunds.open', {}, acct).ok);
setS('receipts.refund_voucher', 'yes');
const adv = ok(api('receipts.create', { partyId: cust.id, amount: 11800, mode: 'neft_rtgs', instrument_no: 'UTR90', advance: true, advance_tax_code_id: g18 }, acct), 'adv');
const advRc = Store.find('fin.receipt', x => x.instrument_no === 'UTR90')[0];
const op = ok(api('refunds.open', {}, acct), 'open').open.find(x => x.receiptId === advRc.id);
check('the advance can be refunded: ₹11,800 with ₹1,800 GST on it', !!op && op.left === 11800 && op.taxLeft === 1800, op);
const bank = ok(api('refunds.open', {}, acct), 'o').banks.find(b => b.kind !== 'cash');
r = api('refunds.create', { receiptId: advRc.id, amount: 20000, mode: 'neft_rtgs', bank_account_id: bank.id, reason: 'Order cancelled' }, acct);
check('cannot refund more than is unused', !r.ok && /11800/.test(err(r).replace(/,/g, '')), r);
let rv = ok(api('refunds.create', { receiptId: advRc.id, amount: 5900, mode: 'neft_rtgs', bank_account_id: bank.id, instrument_no: 'UTR91', reason: 'Half the work cancelled' }, acct), 'rv');
check('refund voucher: half refunded, half the GST (₹900) taken back', /^RV\//.test(rv.no) && rv.amount === 5900 && rv.tax === 900 && rv.cgst === 450 && rv.sgst === 450 && Store.find('fin.receipt', x => x.id === advRc.id)[0].advance_tax_left == 900, rv);
check('the advance has ₹5,900 left', ok(api('refunds.open', {}, acct), 'o2').open.find(x => x.receiptId === advRc.id).left === 5900);
check('refund journal balanced', balanced(Store.get('fin.refund_voucher', rv.id).journal_entry_id));
check('refund register', ok(api('registers.run', { id: 'refunds', from: today }, accMgr), 'rr').rows[0].tax === 900);

// ================= 7. approval reminders and escalation
const o3 = ok(api('orders.save', { customerId: custId, lines: [{ item_id: bolt.id, qty: 5, manual_discount_pct: 7 }] }, exec), 'o3').order;
const c3 = ok(api('orders.confirm', { id: o3.id }, exec), 'c3');
check('7 % discount waits for the sales manager', c3.order.status === 'awaiting_approval');
const ar = Store.find('wf.approval_request', x => x.source_id === o3.id)[0];
let rem = dtApprovalReminders_(sys, new Date(Date.now() + 2 * 36e5));
check('within the 24 hours: no reminder', /^0 reminded, 0 escalated/.test(rem), rem);
rem = dtApprovalReminders_(sys, new Date(Date.now() + 25 * 36e5));
check('after 24 hours the approver is reminded', /^1 reminded, 0 escalated/.test(rem) && notes(salesMgr, /Reminder: .* waited 25 hours/).length === 1 && Number(Store.get('wf.approval_request', ar.id).reminder_count) === 1, rem);
rem = dtApprovalReminders_(sys, new Date(Date.now() + 30 * 36e5));
check('not again within the next 24 hours', /^0 reminded/.test(rem), rem);
rem = dtApprovalReminders_(sys, new Date(Date.now() + 50 * 36e5));
check('after 48 hours: reminded again and the next level up (L1) is told once', /^1 reminded, 1 escalated/.test(rem) && notes(owner, /Escalated: .* waited 50 hours for Ravi Sales Manager/).length === 1, [rem, notes(owner, /Escalated/)]);
rem = dtApprovalReminders_(sys, new Date(Date.now() + 80 * 36e5));
check('escalated only once', /0 escalated$/.test(rem), rem);
jobHourly();
check('the hourly job runs the reminders', /^ok/.test((Store.find('cfg.job_state', x => x.job === 'approval_reminders')[0] || {}).last_result || ''));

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
check('templates for sixteen kinds (four HR kinds from Drop 8, leads from Drop 19.5, vendor items from Drop 19.68, open orders from Drop 19.87), each with captions, keys, choices and an example', Object.keys(spec.kinds).length === 16 && spec.kinds.customers.cols.some(c => c.key === 'segment' && c.choices.includes('wholesaler')) && !!spec.kinds.items.example.hsn_sac);
check('the store head may import items but not customers', ok(api('imports.spec', {}, smgr), 'sp2').kinds.items.allowed && !ok(api('imports.spec', {}, smgr), 'sp3').kinds.customers.allowed);
const bcat = Store.find('mdm.business_category', b => true)[0].name;
const custRows = [
  { name: 'Menon Stores', party_type: 'proprietorship', business_category: bcat, mobile: '9847200001', address_line1: 'Market Road', city: 'Thrissur', state: 'Kerala', pin_code: '680001', segment: 'retailer' },
  { name: 'Bad Row', party_type: 'proprietorship', business_category: bcat, mobile: '12', address_line1: 'x', city: 'y', state: 'Narnia', pin_code: '1', segment: 'retailer' },
  { name: 'Menon Stores', party_type: 'proprietorship', business_category: bcat, mobile: '9847200002', address_line1: 'Market Road', city: 'Thrissur', state: '32', pin_code: '680001', segment: 'retailer' },
  { name: 'Iyer Agencies', party_type: 'partnership', business_category: bcat, gstin: '33AAAFI1234B1Z3', mobile: '9847200003', address_line1: 'Anna Salai', city: 'Chennai', state: '33', pin_code: '600002', segment: 'distributor' }];
let ch = ok(api('imports.check', { kind: 'customers', rows: custRows, firstRow: 3 }, sup), 'check');
check('check: 2 good rows; row 4 (bad state, phone, PIN) and row 5 (same party again) reported, nothing saved', ch.ok === 2 && ch.failed === 2 && ch.errors.map(e => e.row).join() === '4,5' && /Narnia/.test(ch.errors[0].errors.map(e => e.message).join()) && !Store.find('mdm.party', p => p.name === 'Menon Stores').length, ch.errors);
let run = ok(api('imports.run', { kind: 'customers', rows: custRows, firstRow: 3, fileName: 'customers.xlsx' }, sup), 'run');
check('run: the good rows saved through the same rules, the bad ones reported', run.ok === 2 && Store.find('mdm.customer', c => ['Menon Stores', 'Iyer Agencies'].indexOf(dtParty_(c.party_id).name) >= 0).length === 2 && !Store.find('mdm.party', p => p.name === 'Bad Row').length);
check('the import is logged', ok(api('imports.log', {}, sup), 'log')[0].status === 'partly_imported' && ok(api('imports.log', {}, sup), 'log')[0].ok === 2);
run = ok(api('imports.run', { kind: 'customers', rows: [custRows[0]], firstRow: 3 }, sup), 'again');
check('importing the same customer again is refused', run.ok === 0 && /already exists/.test(run.errors[0].errors[0].message), run.errors);
run = ok(api('imports.run', { kind: 'item_categories', rows: [{ name: 'Fasteners', purchase_class: 'production' }, { name: 'Bolts', parent: 'Fasteners' }, { name: 'Office tea', parent: 'Nothing here' }] }, sup), 'cats');
check('categories: a parent from earlier in the file works; an unknown parent is reported', run.ok === 2 && run.errors.length === 1 && dtPurchaseClass_(Store.find('mdm.item_category', c => c.name === 'Bolts')[0].id) === 'production', run.errors);
run = ok(api('imports.run', { kind: 'items', rows: [{ name: 'Hex nut M8', kind: 'goods', category: 'Bolts', hsn_sac: '7318', gst_rate: '18', base_uom: 'nos', rate: '4', reorder_level: '500' }, { name: 'Steel bolt M8', kind: 'goods', category: 'Bolts', hsn_sac: '7318', gst_rate: '18', base_uom: 'NOS' }, { name: 'Odd', kind: 'goods', category: 'Bolts', hsn_sac: '7318', gst_rate: '7', base_uom: 'NOS' }] }, sup), 'items');
check('items: new one saved; an existing name and a GST rate that does not exist are reported', run.ok === 1 && run.errors.length === 2 && /already exists/.test(JSON.stringify(run.errors)) && /no 7% rate/.test(JSON.stringify(run.errors)), run.errors);
run = ok(api('imports.run', { kind: 'opening_stock', rows: [{ item: 'Hex nut M8', qty: '1000', unit_cost: '2.5' }] }, sup), 'os');
check('opening stock from Excel', run.ok === 1 && onHand(Store.find('mdm.item', i => i.name === 'Hex nut M8')[0].id) === 1000);
run = ok(api('imports.run', { kind: 'opening_dues', rows: [{ party: 'Menon Stores', side: 'receivable', document_no: 'OLD/101', document_date: '15-03-2026', amount: '23,600' }, { party: 'Menon Stores', side: 'payable', document_no: 'X', document_date: '2026-03-15', amount: '10' }] }, sup), 'od');
const odi = Store.find('fin.open_item', x => x.kind === 'opening' && x.document_no === 'OLD/101')[0];
check('opening dues: a customer\'s old bill becomes an open item a receipt can settle; "payable" for a non-vendor is refused', run.ok === 1 && !!odi && Number(odi.balance) === 23600 && /not a vendor/.test(JSON.stringify(run.errors)), [run, odi]);
const menon = Store.find('mdm.party', p => p.name === 'Menon Stores')[0];
check('the receipt screen offers the old bill', ok(api('receipts.open', { partyId: menon.id }, acct), 'ro').bills.some(b => b.no === 'OLD/101' || b.document_no === 'OLD/101'));
run = ok(api('imports.run', { kind: 'checklists', rows: [
  { checklist: 'Gate out: vehicles', event: 'gate_out', applies_to: 'all', required: 'yes', parameter: 'Gate pass matches the load', value_kind: 'yes_no', mandatory: 'yes' },
  { checklist: 'Gate out: vehicles', event: 'gate_out', applies_to: 'all', parameter: 'Seal number', value_kind: 'text', mandatory: 'no' },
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
const rel = ok(api('registers.run', { id: 'related', from: today }, owner), 'rel');
check('related-party register: purchases from the sister concern', rel.rows.length === 1 && rel.rows[0].entity === 'Demo Packaging LLP' && rel.rows[0].relation === 'sister concern' && rel.rows[0].kind === 'Purchase', rel.rows);
check('only the owner side sees it', !api('registers.run', { id: 'related', from: today }, acct).ok);
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
