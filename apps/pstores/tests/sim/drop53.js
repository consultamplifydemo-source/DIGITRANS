// Drop 5.3: TDS on vendor bills (thresholds, catch-up, no PAN, lower-deduction certificate), debit notes (goods sent back, quality claims,
// credit waiting for the next bill), freight and charges added to stock value, job work (challan, material used in processed goods,
// unused material back, process loss, overdue challans) and the four new registers.
const { check, signInAs, addUser, party, editParty, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = r => (r.errors || []).map(e => e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = () => Store.all('mdm.company')[0];
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const smgr = addUser(dt, 'Mohan Purchase Head', 'mohan@demo.in', ['STORE_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Chandran Receiver', 'chandran@demo.in', ['STOREKEEPER']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); if (!s) throw new Error('no setting ' + key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const setting = k => Config.setting(co().id, k, '');
const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const r2 = n => Math.round(n * 100) / 100;
const oi = doc => Store.find('fin.open_item', x => String(x.document_no).indexOf(doc) === 0)[0];
const onHand = (itemId, locId) => Store.find('purchase.stock_balance', b => b.item_id === itemId && (!locId || b.location_id === locId)).reduce((s, b) => s + Number(b.on_hand), 0);
const value = (itemId, locId) => r2(Store.find('purchase.stock_balance', b => b.item_id === itemId && (!locId || b.location_id === locId)).reduce((s, b) => s + Number(b.value), 0));
const balanced = je => { const ls = Store.find('fin.journal_line', l => l.journal_entry_id === je); return ls.length > 0 && Math.abs(ls.reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) < 0.005; };

// ================= 0. defaults
check('TDS is off until switched on; ledgers and codes are set up', setting('tds.enabled') === 'no' && !!setting('ledger.tds_payable') && !!setting('ledger.purchase_returns')
  && Store.find('mdm.tax_code', t => t.kind === 'tds').length === 8);   // Purchase & Stores app: eight, the 194A interest code belongs to the Accounts app's loans
check('number series DN, LC, JW', ['debit_note', 'landed_cost', 'job_work_challan'].every(t => Store.find('mdm.number_series', n => n.document_type === t).length === 1));
// Purchase & Stores app: JOB starts on, so job work is hidden by switching it off
ok(apiRaw('modules.apply', { changes: [{ code: 'JOB', on: false }] }, dt), 'job off');
check('tiles: Accounts sees debit notes and freight; job work stays hidden without its module', tiles(acct).includes('debit_notes') && tiles(acct).includes('landed') && !tiles(store).includes('jobwork'), [tiles(acct), tiles(store)]);

// ================= 1. items and vendors
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const mkItem = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
const steel = mkItem({ name: 'Steel plate', hsn_sac: '7208', base_uom: 'KGS', rate: 2000 });
const flange = mkItem({ name: 'Machined flange', hsn_sac: '7307', rate: 150 });
const vend = (o) => { const v = ok(api('parties.save', party(Object.assign({ customer: false, vendor: true }, o)), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
const v1 = vend({ name: 'Kochi Steel Works', gstin: '32AAACK1111F1Z1', pan: 'AAACK1111F', party_type: 'company', phone: '9847100001' });
const v2 = vend({ name: 'Ramesh Transport', phone: '9847100002', party_type: 'individual', vendorFields: { vendor_category: 'transporter' } });
const v3 = vend({ name: 'Precision Machining', gstin: '32AAACP3333F1Z3', pan: 'AAACP3333F', party_type: 'company', phone: '9847100003', vendorFields: { vendor_category: 'job_worker' } });
const code = n => Store.find('mdm.tax_code', t => t.kind === 'tds' && t.name.indexOf(n) >= 0)[0];
const c194cOthers = code('6(i) contractor (others)'), c194cInd = code('6(i) contractor (individual');
const mkPo = (vendorId, lines, extra) => { const o = ok(api('po.save', Object.assign({ vendorPartyId: vendorId, expected_date: today, lines }, extra || {}), pexec), 'po').order; return approvedPo(ok(api('po.submit', { id: o.id }, pexec), 'sub').order, pexec); };   // Drop 24: approved through Approvals
const receive = (o, qty, who) => ok(api('grn.create', { poId: o.id, lines: o.lines.map((l, i) => ({ poLineId: l.id, qty: Array.isArray(qty) ? qty[i] : (qty || l.qty) })) }, who || store), 'grn');
const bill = (o, no, lines) => ok(api('pbills.create', { poId: o.id, vendor_bill_no: no, vendor_bill_date: today, lines: lines || o.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, acct), 'bill ' + no);

// ================= 2. TDS
let r = editParty(acct, v1.id, b => { b.vendor.tds_tax_code_id = c194cOthers.id; });
check('Accounts gives the vendor TDS 393(1) 6(i) (was 194C)', r.ok && Store.find('mdm.vendor', v => v.party_id === v1.id)[0].tds_tax_code_id === c194cOthers.id && Store.find('mdm.vendor', v => v.party_id === v1.id)[0].tds_section === '393(1) 6(i)', r);
r = editParty(acct, v1.id, b => { b.vendor.tds_lower_rate = 0.5; });
check('a lower rate needs the certificate number and end date', !r.ok && /certificate/.test(err(r)), r);
const po1 = mkPo(v1.id, [{ item_id: steel.id, qty: 10, rate: 2000 }]); receive(po1);
let b1 = bill(po1, 'KSW-1');
check('TDS off: the bill carries none', b1.status === 'posted' && !b1.tds, b1.tds);
setS('tds.enabled', 'yes');
const po2 = mkPo(v1.id, [{ item_id: steel.id, qty: 10, rate: 2000 }]); receive(po2);
let b2 = bill(po2, 'KSW-2');
check('₹20,000 bill under the ₹30,000 single limit: no TDS yet', b2.status === 'posted' && !b2.tds, b2.tds);
const po3 = mkPo(v1.id, [{ item_id: steel.id, qty: 20, rate: 2000 }]); receive(po3);
let pv = ok(api('tds.preview', { poId: po3.id, taxable: 40000, date: today }, acct), 'pv');
check('preview: ₹40,000 is above the single limit, 2% = ₹800', pv && pv.amount === 800 && pv.section === '393(1) 6(i)', pv);
let b3 = bill(po3, 'KSW-3');
check('bill of ₹40,000: TDS ₹800, vendor owed ₹47,200 − ₹800', b3.tds && b3.tds.amount === 800 && b3.tds.net === 46400 && Number(oi('KSW-3').balance) === 46400, b3.tds);
const je3 = Store.get('purchase.supplier_bill', b3.id).journal_entry_id;
const tdsLine = Store.find('fin.journal_line', l => l.journal_entry_id === je3 && l.ledger_id === setting('ledger.tds_payable'))[0];
check('journal credits TDS payable with a tax line for the register', tdsLine && Number(tdsLine.credit) === 800 && Store.find('fin.journal_tax_line', t => t.journal_line_id === tdsLine.id && t.component === 'tds' && t.direction === 'deducted_by_us').length === 1 && balanced(je3));
const po4 = mkPo(v1.id, [{ item_id: steel.id, qty: 12, rate: 2000 }]); receive(po4);
pv = ok(api('tds.preview', { poId: po4.id, taxable: 24000, date: today }, acct), 'pv4');
let b4 = bill(po4, 'KSW-4');
check('yearly ₹1,00,000 passed: this bill and the ₹40,000 billed untaxed earlier (one before TDS was on) are taxed: ₹64,000 × 2% = ₹1,280', b4.tds && b4.tds.base === 64000 && b4.tds.amount === 1280 && /earlier bills/.test(pv.note), [b4.tds, pv]);
r = editParty(acct, v1.id, b => { b.vendor.tds_lower_rate = 0.5; b.vendor.tds_lower_cert_no = 'LDC/26/77'; b.vendor.tds_lower_valid_to = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10); });
check('lower-deduction certificate saved', r.ok, r);
pv = ok(api('tds.preview', { poId: po4.id, taxable: 10000, date: today }, acct), 'pv5');
check('with the certificate the rate is 0.5%', pv.rate === 0.5 && pv.amount === 50 && /certificate/i.test(pv.note), pv);

// ================= 3. debit notes
let src = ok(api('debit.sources', { partyId: v1.id }, pexec), 'src');
check('debit note sources: the vendor\'s posted bills with what can still be debited', src.bills.length === 4 && src.bills.some(b => b.no.indexOf('KSW-4') === 0 && b.lines[0].qty === 12), src.bills.map(b => b.no));
const store1 = Store.find('mdm.location', l => l.location_type === 'store')[0] || Store.all('mdm.location')[0];
const pl4 = po4.lines[0].id, steelBefore = onHand(steel.id);
r = api('debit.save', { supplier_bill_id: b4.id, reason_kind: 'goods_return', note: 'Edges cracked', lines: [{ poLineId: pl4, qty: 30 }] }, pexec);
check('more than was billed is refused', !r.ok && /only 12/.test(err(r)), r);
r = api('debit.save', { supplier_bill_id: b4.id, reason_kind: 'goods_return', note: 'Edges cracked', lines: [{ poLineId: pl4, qty: 2 }] }, pexec);
check('goods sent back must leave stock', !r.ok && /tick the lines/.test(err(r)), r);
let dn = ok(api('debit.save', { supplier_bill_id: b4.id, reason_kind: 'goods_return', note: 'Edges cracked', vendor_credit_note_no: 'KSW-CN-5', lines: [{ poLineId: pl4, qty: 2, return_stock: true, location_id: store1.id }] }, pexec), 'dn');
check('draft: 2 × ₹2,000 + GST ₹720 = ₹4,720', dn.status === 'draft' && dn.taxable === 4000 && dn.tax === 720 && dn.total === 4720 && /^DN\//.test(dn.no), dn);
r = api('debit.post', { id: dn.id, version: dn.version }, pexec);
check('Purchase can\'t post a debit note', !r.ok, r);
const bal4 = Number(oi('KSW-4').balance);
dn = ok(api('debit.post', { id: dn.id, version: dn.version }, acct), 'post');
const dnRow = Store.get('purchase.debit_note', dn.id);
check('posted by Accounts: 2 kg leave stock, the bill owes ₹4,720 less', dn.status === 'posted' && onHand(steel.id) === steelBefore - 2 && r2(bal4 - Number(oi('KSW-4').balance)) === 4720 && balanced(dnRow.journal_entry_id), [onHand(steel.id), steelBefore, oi('KSW-4').balance]);
const inputCr = Store.find('fin.journal_line', l => l.journal_entry_id === dnRow.journal_entry_id && [setting('ledger.cgst_input'), setting('ledger.sgst_input')].includes(l.ledger_id)).reduce((s, l) => s + Number(l.credit), 0);
check('input GST reduced by ₹720', inputCr === 720, inputCr);
src = ok(api('debit.sources', { partyId: v1.id }, pexec), 'src2');
check('the debited quantity is no longer offered', src.bills.find(b => b.no.indexOf('KSW-4') === 0).lines[0].qty === 10);
let dn2 = ok(api('debit.save', { supplier_bill_id: b2.id, reason_kind: 'rate_difference', note: 'Agreed ₹50 less per kg', lines: [{ poLineId: po2.lines[0].id, qty: 10, rate: 50 }] }, accMgr), 'dn2');
r = api('debit.post', { id: dn2.id, version: dn2.version }, accMgr);
check('nobody posts their own debit note', !r.ok && /someone else/.test(err(r)), r);
ok(api('payments.create', { partyId: v1.id, amount: Number(oi('KSW-1').balance), mode: 'neft_rtgs', instrument_no: 'UTR1', billIds: [oi('KSW-1').id] }, acct), 'pay1');
let dn3 = ok(api('debit.save', { supplier_bill_id: b1.id, reason_kind: 'short_supply', note: '1 kg short found on re-weighing', lines: [{ poLineId: po1.lines[0].id, qty: 1 }] }, pexec), 'dn3');
const openBefore = Store.find('fin.open_item', x => x.party_id === v1.id && x.kind === 'bill' && Number(x.balance) > 0).reduce((s, x) => s + Number(x.balance), 0);
dn3 = ok(api('debit.post', { id: dn3.id, version: dn3.version }, acct), 'dn3p');
const openAfter = Store.find('fin.open_item', x => x.party_id === v1.id && x.kind === 'bill' && Number(x.balance) > 0).reduce((s, x) => s + Number(x.balance), 0);
check('bill already paid: the debit note is set against the vendor\'s other open bills', r2(openBefore - openAfter) === 2360 && Number(oi(dn3.no).balance) === 0, [openBefore, openAfter]);
// claim → debit note
const g4 = Store.find('purchase.goods_receipt', g => g.purchase_order_id === po4.id)[0], gl4 = Store.find('purchase.grn_line', l => l.goods_receipt_id === g4.id)[0];
const claim = ok(api('claims.save', { grnLineId: gl4.id, qty: 3, amount: 1500, description: 'Hardness below spec on 3 kg' }, pexec), 'claim');
let dn4 = ok(api('debit.fromClaim', { claimId: claim.id }, pexec), 'fromClaim');
check('a claim becomes a draft debit note for its value', dn4.kind === 'quality_claim' && dn4.taxable === 1500 && dn4.claim === claim.no, dn4);
dn4 = ok(api('debit.post', { id: dn4.id, version: dn4.version }, acct), 'dn4p');
const cl = Store.get('purchase.quality_claim', claim.id);
check('posting it settles the claim by credit note', cl.status === 'settled' && cl.resolution === 'credit_note' && /DN\//.test(cl.resolution_note), cl);
const plain = Store.find('fin.journal_line', l => l.journal_entry_id === Store.get('purchase.debit_note', dn4.id).journal_entry_id && l.ledger_id === setting('ledger.purchase_returns'))[0];
check('value with no goods back goes to purchase returns and claims', plain && Number(plain.credit) === 1500);
// credit waiting for a later bill
ok(api('payments.create', { partyId: v1.id, amount: Store.find('fin.open_item', x => x.party_id === v1.id && x.kind === 'bill').reduce((s, x) => s + Math.max(0, Number(x.balance)), 0), mode: 'neft_rtgs', instrument_no: 'UTR2' }, acct), 'payall');
let dn5 = ok(api('debit.save', { supplier_bill_id: b3.id, reason_kind: 'other', note: 'Loading charges recovered', lines: [{ poLineId: po3.lines[0].id, qty: 1, rate: 500 }] }, pexec), 'dn5');
dn5 = ok(api('debit.post', { id: dn5.id, version: dn5.version }, acct), 'dn5p');
check('everything paid: the credit waits', Number(oi(dn5.no).balance) === -590, oi(dn5.no).balance);
const po5 = mkPo(v1.id, [{ item_id: steel.id, qty: 1, rate: 2000 }]); receive(po5);
const b5 = bill(po5, 'KSW-5');
check('the next bill takes up the waiting credit', Number(oi(dn5.no).balance) === 0 && r2(Number(oi('KSW-5').amount) - Number(oi('KSW-5').balance)) === 590, [oi(dn5.no).balance, oi('KSW-5')]);
r = api('debit.cancel', { id: dn.id, version: Store.get('purchase.debit_note', dn.id).version, reason: 'x' }, acct);
check('a posted debit note can\'t be cancelled', !r.ok && /reversed by a journal/.test(err(r)));

// ================= 4. freight and charges
editParty(acct, v2.id, b => { b.vendor.tds_tax_code_id = c194cInd.id; });
const g3 = Store.find('purchase.goods_receipt', g => g.purchase_order_id === po3.id)[0];
const ls = ok(api('landed.sources', {}, acct), 'ls');
check('freight: receipts and charge vendors offered', ls.grns.some(g => g.id === g3.id) && ls.vendors.some(v => v.id === v2.id) && ls.kinds.includes('freight'));
const stockValBefore = value(steel.id), onHandNow = onHand(steel.id, g3.location_id);
pv = ok(api('landed.preview', { charge_kind: 'freight', charge_party_id: v2.id, vendor_bill_no: 'RT-88', vendor_bill_date: today, basis: 'value', amount: 35000, tax_code_id: g18, grnIds: [g3.id, g4.id] }, acct), 'lp');
check('preview: shared by value over both receipts; no PAN, so TDS at 20%', pv.lines.length === 2 && r2(pv.lines[0].amount + pv.lines[1].amount) === 35000 && pv.tds && pv.tds.rate === 20 && pv.tds.amount === 7000, pv);
let lc = ok(api('landed.save', { charge_kind: 'freight', charge_party_id: v2.id, vendor_bill_no: 'RT-88', vendor_bill_date: today, basis: 'value', amount: 35000, tax_code_id: g18, grnIds: [g3.id, g4.id] }, acct), 'lc');
check('saved: GST ₹6,300, total ₹41,300; the transporter is owed ₹34,300 after TDS', lc.tax === 6300 && lc.total === 41300 && Number(oi('RT-88').balance) === 34300 && /^LC\//.test(lc.no), [lc, oi('RT-88')]);
check('goods still in stock carry their share; the rest goes to expense', r2(value(steel.id) - stockValBefore) === lc.toStock && lc.toStock > 0 && r2(lc.toStock + lc.toExpense) === 35000, [value(steel.id), stockValBefore, lc.toStock, lc.toExpense]);
check('the freight journal balances', balanced(Store.get('purchase.landed_cost', lc.id).journal_entry_id));
r = api('landed.save', { charge_kind: 'freight', charge_party_id: v2.id, vendor_bill_no: 'RT-88', vendor_bill_date: today, basis: 'qty', amount: 100, tax_code_id: g18, grnIds: [g3.id] }, acct);
check('the same bill twice is refused', !r.ok && /already entered/.test(err(r)), r);

// ================= 5. job work
ok(api('modules.apply', { changes: [{ code: 'JOB', on: true }] }, dt), 'job');
const store2 = addUser(dt, 'Anil Stores', 'anil@demo.in', ['STOREKEEPER']);
check('with job work on, the store sees its tile', tiles(store2).includes('jobwork'), tiles(store2));
const pexec2 = addUser(dt, 'Divya Purchase', 'divya@demo.in', ['PURCHASE_EXEC']);
const jwPo = mkPo(v3.id, [{ item_id: flange.id, qty: 10, rate: 150 }], { po_type: 'job_work' });
check('a job work order', Store.get('purchase.purchase_order', jwPo.id).po_type === 'job_work');
const js = ok(api('jobwork.sources', {}, store2), 'js');
check('job workers first, and the open job work order', js.workers[0].id === v3.id && js.orders.some(o => o.id === jwPo.id && o.outputs[0].id === flange.id), js.workers.slice(0, 2));
r = api('jobwork.send', { partyId: v3.id, poId: jwPo.id, fromLocationId: store1.id, process: 'Machine to drawing F-12', lines: [{ item_id: steel.id, qty: 12, output_item_id: flange.id }] }, store2);
check('material per processed unit is needed', !r.ok && /one processed unit/.test(err(r)), r);
const steelAvg = value(steel.id, store1.id) / onHand(steel.id, store1.id);
let ch = ok(api('jobwork.send', { partyId: v3.id, poId: jwPo.id, fromLocationId: store1.id, process: 'Machine to drawing F-12', vehicle_no: 'KL07X1', lines: [{ item_id: steel.id, qty: 12, output_item_id: flange.id, qty_per_output: 1 }] }, store2), 'send');
const jwLoc = Store.get('purchase.job_work_challan', ch.id).job_location_id;
check('challan JW/…: 12 kg moved to the job worker\'s location at cost, still our stock', /^JW\//.test(ch.no) && onHand(steel.id, jwLoc) === 12 && Math.abs(value(steel.id, jwLoc) - 12 * steelAvg) < 0.05 && ch.lines[0].value > 0, [onHand(steel.id, jwLoc), value(steel.id, jwLoc)]);
check('due back within a year; printed details', new Date(ch.due) > new Date(Date.now() + 360 * 864e5) && ch.worker.gstin === '32AAACP3333F1Z3' && ch.lines[0].hsn === '7208');
const jwValSent = value(steel.id, jwLoc);
receive(Object.assign({}, jwPo, { lines: Store.find('purchase.po_line', l => l.purchase_order_id === jwPo.id) }), 10, store2);   // a session started after job work was switched on
check('10 flanges received: 10 kg of the material used', onHand(steel.id, jwLoc) === 2 && Store.find('purchase.job_work_line', l => l.job_work_challan_id === ch.id)[0].qty_consumed === 10);
check('flanges carry the charge plus the material used', Math.abs(value(flange.id) - (1500 + jwValSent * 10 / 12)) < 0.05, [value(flange.id), 1500 + jwValSent * 10 / 12]);
const gJw = Store.find('purchase.goods_receipt', g => g.purchase_order_id === jwPo.id)[0];
check('the receipt journal balances', balanced(gJw.journal_entry_id));
r = api('jobwork.takeBack', { id: ch.id, lines: [{ lineId: ch.lines[0].id, returned: 1, scrap: 1 }] }, store2);
check('a loss needs a reason', !r.ok && /lost/.test(err(r)), r);
ch = ok(api('jobwork.takeBack', { id: ch.id, version: Store.get('purchase.job_work_challan', ch.id).version, reason: 'Turning swarf', lines: [{ lineId: ch.lines[0].id, returned: 1, scrap: 1 }] }, store2), 'back');
check('1 kg back to the store, 1 kg written off: challan back in full', ch.status === 'returned' && onHand(steel.id, jwLoc) === 0 && ch.lines[0].back === 1 && ch.lines[0].scrap === 1);
const bJw = bill(Object.assign({}, jwPo, { lines: Store.find('purchase.po_line', l => l.purchase_order_id === jwPo.id) }), 'PM-1');
check('the job worker\'s bill matches the processing charge', bJw.status === 'posted' && bJw.taxable === 1500, bJw.status);
// overdue
const ch2 = ok(api('jobwork.send', { partyId: v3.id, fromLocationId: store1.id, process: 'Grinding', lines: [{ item_id: steel.id, qty: 1 }] }, store2), 'send2');
Tx.run('test_due', Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], co(), ''), tx => tx.update('purchase.job_work_challan', ch2.id, { return_due: new Date(Date.now() - 864e5) }));   // as if a year had passed
jobNightly();
check('nightly: a challan past its date turns overdue and Accounts is told', Store.get('purchase.job_work_challan', ch2.id).status === 'overdue' && ok(api('notices.list', {}, accMgr), 'n').some(n => /supply under GST/.test(n.body)));

// ================= 6. registers
const run = id => ok(api('registers.run', { id }, owner), 'reg ' + id);
const tdsReg = run('tds');
check('10.24 TDS register: each taxed bill (the last one at the certificate rate), PAN shown masked or missing, deposit date', tdsReg.rows.length === 4 && tdsReg.rows.some(x => x.pan === 'No PAN' && x.amount === 7000) && tdsReg.columns.find(c => c.k === 'amount').total === 800 + 1280 + 10 + 7000, tdsReg.rows.map(x => [x.section, x.amount]));
check('10.25 debit notes (the unposted draft included)', run('debit_notes').rows.length === 5);
check('10.26 freight and charges', run('landed').rows[0].stock === lc.toStock);
const jr = run('jobwork');
check('10.27 job work: what is still out, against the date', jr.rows.length === 2 && jr.rows.some(x => x.status === 'overdue' && x.out === 1));
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
