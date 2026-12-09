// Drop 17.7: input GST taken back where the law says so, and the tax invoice for goods sent to a branch with another GSTIN.
// Figures by hand (our head office GSTIN in Kerala, 32; a depot in Tamil Nadu, 33):
// A steel rack bought 100 at ₹300 from a Kerala vendor: ₹30,000 + CGST 2,700 + SGST 2,700 = ₹35,400.
// 1. The bill unpaid 200 days: CGST 2,700 and SGST 2,700 held back (rule 37), in 1497. Half paid (₹17,700): 1,350 + 1,350 brought back.
//    The rest paid: the other 1,350 + 1,350 back; 1497 at nil.
// 2. 10 racks damaged (₹3,000 at average cost): CGST 270 + SGST 270 taken back (section 17(5)(h)), the loss ₹3,540. Spillage takes
//    nothing back; an item never bought on a bill takes nothing back; with the setting off nothing is taken back.
// 3. 20 racks sent to the Tamil Nadu depot (₹6,000): tax invoice TI/… with IGST 1,080, output for 32, input for 33.
//    18 arrive: 2 short (₹600), IGST 108 taken back by the depot's GSTIN. A second transfer cancelled on the way: its invoice cancelled.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi177@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera177@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju177@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya177@demo.in', ['PURCHASE_EXEC']);
const smgr = addUser(dt, 'Suresh Stores', 'suresh177@demo.in', ['STORE_MGR']);
const store = addUser(dt, 'Kumar Store', 'kumar177@demo.in', ['STOREKEEPER']);
const store2 = addUser(dt, 'Lata Store', 'lata177@demo.in', ['STOREKEEPER']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const co = Store.all('mdm.company')[0].id, r2 = n => Math.round(n * 100) / 100;
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), Store.all('mdm.company')[0], ''); };
const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0];
const bal = key => r2(Store.find('fin.journal_line', l => l.ledger_id === Config.setting(co, key, '')).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
const balanced = id => { const ls = Store.find('fin.journal_line', l => l.journal_entry_id === id); return ls.length > 0 && Math.abs(ls.reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) < 0.005; };
const today = dtYmd_(dtDay_()), P = today.slice(0, 7), G = '32AAACD1234E1Z5', G2 = '33AAACD1234E1Z5';
const accU = userOf(acc);
let r;

// ================= 0. set-up
check('dictionary dd-1.73: transfer invoices, credit held back, provisions; reversal and reclaim tax lines', Number(DT.DD_VERSION) >= 1.73 &&
  ['purchase.transfer_invoice', 'fin.itc_reversal', 'fin.provision_run'].every(t => !!Config.table(t)) && Config.table('fin.journal_tax_line').cols.find(c => c.n === 'direction').ch.split(',').indexOf('reclaim') >= 0);
check('ledgers 1497 Input GST held back and 2465 Provision for gratuity, with their settings; on by default', !!led('1497') && Config.setting(co, 'ledger.itc_held', '') === led('1497').id &&
  !!led('2465') && Config.setting(co, 'ledger.gratuity_liability', '') === led('2465').id && Config.setting(co, 'gst.rule37', '') === 'yes' && Config.setting(co, 'gst.reverse_on_loss', '') === 'yes');
check('a number series for transfer invoices', Store.find('mdm.number_series', n => n.document_type === 'transfer_invoice').length === 1);
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: G, branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
setS('stock.adjust_approval_above', '1000000');
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id;
const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
const A = mk({ name: 'Steel rack', hsn_sac: '7326', rate: 500 }), N = mk({ name: 'Wooden pallet', hsn_sac: '4415', rate: 200 });
const main = dtMainStore_(userOf(smgr));
ok(api('items.opening', { id: N.id, qty: 50, unit_cost: 100 }, smgr), 'opening');
const V1 = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847000177', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V1.id, version: Store.get('mdm.party', V1.id).version }, acc), 'verify');
const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V1.id, expected_date: today, lines: [{ item_id: A.id, qty: 100, rate: 300 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
const bill = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-177', vendor_bill_date: today, vendor_gstin: '32AAACK1234F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 100, rate: 300 }] }, acct), 'bill');
const oi = () => Store.find('fin.open_item', o => o.side === 'payable' && o.kind === 'bill' && /KM-177/.test(o.document_no))[0];
check('the bill is posted: ₹35,400 payable with CGST 2,700 and SGST 2,700', bill.status === 'posted' && Number(oi().amount) === 35400, [bill.status, oi() && oi().amount]);

// ================= 1. unpaid 180 days (rule 37)
check('a bill not yet 180 days old: nothing held back', dtItcHoldNightly_(accU) === 0 && !Store.find('fin.itc_reversal', () => true).length);
const old = new Date(dtDay_().getTime() - 200 * 864e5);
Tx.run('t', accU, tx => tx.update('fin.open_item', oi().id, { document_date: old }));
check('unpaid 200 days but the credit was never taken (not in GSTR-2B, credit only from GSTR-2B): nothing held back', Config.setting(co, 'gst.itc_2b_only', '') === 'yes' && dtItcHoldNightly_(accU) === 0);
setS('gst.itc_2b_only', 'no');   // the credit taken in the bill's month
check('unpaid 200 days: held back', dtItcHoldNightly_(accU) === 1);
let rv = Store.find('fin.itc_reversal', x => x.kind === 'rule37_reverse');
check('…CGST 2,700 and SGST 2,700, the whole bill unpaid, with a balanced journal', rv.length === 1 && Number(rv[0].cgst) === 2700 && Number(rv[0].sgst) === 2700 && Number(rv[0].amount) === 5400 && Number(rv[0].unpaid_share) === 1 && balanced(rv[0].journal_entry_id), rv[0]);
check('…in 1497 Input GST held back: ₹5,400', bal('ledger.itc_held') === 5400);
check('…the tax lines carry our GSTIN and say reversal', Store.find('fin.journal_tax_line', t => t.direction === 'reversal' && t.party_gstin === G).length === 2);
check('…Accounts is told', ok(api('notices.list', {}, acc), 'n').some(n => /held back on bills unpaid for 180 days/.test(n.body)));
check('run again: nothing new', dtItcHoldNightly_(accU) === 0);
let g = ok(api('gst.get', { period: P }, acct), 'gst');
check('GSTR-3B: 4(B)(2) bills unpaid after 180 days CGST 2,700 SGST 2,700, taken off the credit', g.r3.rev37.cgst === 2700 && g.r3.rev37.sgst === 2700 && g.r3.net.cgst === r2(g.r3.itcRcm.cgst + g.r3.itcOther.cgst + g.r3.reclaim.cgst - 2700 - g.r3.revLoss.cgst), g.r3);
ok(api('payments.create', { partyId: V1.id, amount: 17700, mode: 'neft_rtgs', instrument_no: 'UTR-177A' }, acct), 'pay half');
check('half paid: credit brought back', dtItcHoldNightly_(accU) === 1);
let rc = Store.find('fin.itc_reversal', x => x.kind === 'rule37_reclaim');
check('…CGST 1,350 and SGST 1,350; ₹2,700 still held', rc.length === 1 && Number(rc[0].cgst) === 1350 && Number(rc[0].sgst) === 1350 && bal('ledger.itc_held') === 2700 && balanced(rc[0].journal_entry_id), rc[0]);
g = ok(api('gst.get', { period: P }, acct), 'gst');
check('GSTR-3B: 4(A)(5) credit brought back CGST 1,350', g.r3.reclaim.cgst === 1350 && g.r3.reclaim.sgst === 1350);
ok(api('payments.create', { partyId: V1.id, amount: 17700, mode: 'neft_rtgs', instrument_no: 'UTR-177B' }, acct), 'pay rest');
dtItcHoldNightly_(accU);
check('all paid: everything brought back, 1497 at nil', bal('ledger.itc_held') === 0 && Store.find('fin.itc_reversal', x => x.kind === 'rule37_reclaim').length === 2);
setS('gst.rule37', 'no');
Tx.run('t', accU, tx => { const o = oi(); tx.update('fin.open_item', o.id, { balance: 100 }); });
check('setting off: nothing held back', dtItcHoldNightly_(accU) === 0);
Tx.run('t', accU, tx => tx.update('fin.open_item', oi().id, { balance: 0 })); setS('gst.rule37', 'yes'); setS('gst.itc_2b_only', 'yes');

// ================= 2. goods lost or written off (section 17(5)(h))
let a = ok(api('adjust.save', { note: 'Crushed by the forklift', lines: [{ item_id: A.id, location_id: main, direction: 'out', qty: 10, reason: 'damaged' }] }, store), 'damaged');
check('10 racks damaged (₹3,000): CGST 270 and SGST 270 taken back', a.status === 'posted' && a.itcReversed === 540, a);
let je = Store.get('purchase.inventory_adjustment', a.id).journal_entry_id, jl = Store.find('fin.journal_line', l => l.journal_entry_id === je);
check('…the loss is ₹3,540 in Stock written off, the input GST ledgers credited, balanced', r2(jl.filter(l => l.ledger_id === Config.setting(co, 'ledger.stock_writeoff', '')).reduce((s, l) => s + Number(l.debit), 0)) === 3540 &&
  jl.some(l => l.ledger_id === Config.setting(co, 'ledger.cgst_input', '') && Number(l.credit) === 270) && balanced(je), jl);
a = ok(api('adjust.save', { note: 'Spilt', lines: [{ item_id: A.id, location_id: main, direction: 'out', qty: 2, reason: 'spillage' }] }, store), 'spill');
check('spillage is not among the reasons: nothing taken back', a.status === 'posted' && !a.itcReversed);
a = ok(api('adjust.save', { note: 'Broken pallets', lines: [{ item_id: N.id, location_id: main, direction: 'out', qty: 5, reason: 'damaged' }] }, store), 'pallets');
check('an item never bought on a bill with GST: nothing taken back', a.status === 'posted' && !a.itcReversed);
setS('gst.reverse_on_loss', 'no');
a = ok(api('adjust.save', { note: 'Lost', lines: [{ item_id: A.id, location_id: main, direction: 'out', qty: 1, reason: 'lost' }] }, store), 'off');
check('setting off: nothing taken back', a.status === 'posted' && !a.itcReversed);
setS('gst.reverse_on_loss', 'yes');
g = ok(api('gst.get', { period: P }, acct), 'gst');
check('GSTR-3B: 4(B)(1) goods lost or written off CGST 270 SGST 270', g.r3.revLoss.cgst === 270 && g.r3.revLoss.sgst === 270, g.r3.revLoss);

// ================= 3. goods to a branch with another GSTIN
const br2 = ok(api('branches.save', { name: 'Coimbatore depot', branch_type: 'warehouse', gstin: G2, address_line1: 'SIDCO', city: 'Coimbatore', state_code: '33', pin_code: '641021' }, sup), 'br').branches.find(b => b.name === 'Coimbatore depot');
const depot = ok(api('locations.save', { name: 'Depot store', code: 'CBE', kind: 'store', branch_id: br2.id }, smgr), 'depot').saved;
setS('transfer.cross_gstin', 'allow');
const unit = r2(Store.find('purchase.stock_balance', b => b.item_id === A.id && b.location_id === main).reduce((s, b) => s + Number(b.value), 0) / Store.find('purchase.stock_balance', b => b.item_id === A.id && b.location_id === main).reduce((s, b) => s + Number(b.on_hand), 0));
let tv = ok(api('transfers.save', { kind: 'to_branch', from_location_id: main, to_location_id: depot, lines: [{ item_id: A.id, qty: 20 }] }, store), 'send');
const ti = tv.taxInvoice;
check('a tax invoice with the challan: its own number, ₹6,000, IGST 1,080 (another state)', unit === 300 && ti && /^TI\//.test(ti.no) && ti.taxable === 6000 && ti.igst === 1080 && ti.cgst === 0 && ti.total === 7080 && ti.fromGstin === G && ti.toGstin === G2, ti);
const tinv = Store.find('purchase.transfer_invoice', x => x.stock_transfer_id === tv.id)[0];
jl = Store.find('fin.journal_line', l => l.journal_entry_id === tinv.journal_entry_id);
check('…its journal: IGST input 1,080 for the depot, IGST output 1,080 for the head office', balanced(tinv.journal_entry_id) && jl.some(l => l.ledger_id === Config.setting(co, 'ledger.igst_input', '') && Number(l.debit) === 1080) && jl.some(l => l.ledger_id === Config.setting(co, 'ledger.igst_output', '') && Number(l.credit) === 1080));
g = ok(api('gst.get', { period: P, gstin: G }, acct), 'gst head');
const row = g.r1.b2b.find(x => x.gstin === G2);
check('GSTR-1 of the head office: B2B to the depot\'s GSTIN, IGST 1,080, place of supply 33', row && row.no === ti.no && row.pos === '33' && row.items[0].igst === 1080 && row.items[0].rt === 18, g.r1.b2b);
check('…and it counts in the outward tax', g.tax.igst >= 1080 && g.r1.docs.some(d => d.name === 'Branch transfer invoices' && d.net === 1));
let g2 = ok(api('gst.get', { period: P, gstin: G2 }, acct), 'gst depot');
const inw = g2.register.find(x => x.no === ti.no);
check('the depot\'s GSTIN has the input from the head office\'s GSTIN, waiting for GSTR-2B', inw && inw.gstin === G && inw.tax === 1080 && g2.r3.held.igst === 1080, g2.register);
check('the head office does not see it as its own input', !ok(api('gst.get', { period: P, gstin: G }, acct), 'h').register.some(x => x.no === ti.no));
let rec = ok(api('transfers.receive', { id: tv.id, version: Store.get('purchase.stock_transfer', tv.id).version, lines: tv.lines.map(l => ({ lineId: l.id, received_qty: 18, short_reason: 'Two fell off the lorry' })) }, store2), 'receive');
check('2 short (₹600): IGST 108 taken back by the depot', rec.status === 'received_short' && rec.short === 600 && rec.itcReversed === 108, [rec.short, rec.itcReversed]);
g2 = ok(api('gst.get', { period: P, gstin: G2 }, acct), 'gst depot');
check('GSTR-3B of the depot: 4(B)(1) IGST 108; the head office\'s figure unchanged', g2.r3.revLoss.igst === 108 && ok(api('gst.get', { period: P, gstin: G }, acct), 'h').r3.revLoss.igst === 0);
tv = ok(api('transfers.save', { kind: 'to_branch', from_location_id: main, to_location_id: depot, lines: [{ item_id: A.id, qty: 5 }] }, store), 'send 2');
const ti2 = tv.taxInvoice;
tv = ok(api('transfers.cancel', { id: tv.id, version: tv.version, reason: 'Wrong depot' }, store), 'cancel');
check('called back: the tax invoice is cancelled', tv.taxInvoice.status === 'cancelled' && ti2.igst === 270);
g = ok(api('gst.get', { period: P, gstin: G }, acct), 'gst head');
check('…GSTR-1 leaves it out, and the books\' output IGST is back to 1,080', !g.r1.b2b.some(x => x.no === ti2.no) && g.r1.docs.some(d => d.name === 'Branch transfer invoices' && d.cancelled === 1) && g.booksDiff === 0, [g.booksDiff]);
check('…the depot\'s waiting input is back to 1,080', ok(api('gst.get', { period: P, gstin: G2 }, acct), 'd').r3.held.igst === 1080);
setS('transfer.cross_gstin', 'refuse');
r = api('transfers.save', { kind: 'to_branch', from_location_id: main, to_location_id: depot, lines: [{ item_id: A.id, qty: 1 }] }, store);
check('refused again when the company does not allow it', !r.ok && /msg.cross_gstin/.test(err(r)));

// ================= the books still agree
check('every journal balances', Store.find('fin.journal_entry', () => true).every(e => balanced(e.id)));
done();
