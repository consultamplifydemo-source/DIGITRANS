// Drop 7.3: freight and charges paid on goods still waiting for inspection. Their share is held in 1480 (Freight on goods
// awaiting inspection) and moves when the goods are decided: the accepted part onto the stock value, the rejected part to
// freight inward. Figures worked by hand in the comments.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
const co = () => Store.all('mdm.company')[0];
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const prod = addUser(dt, 'Suresh Production', 'suresh@demo.in', ['PROD_SUP']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const r2 = n => Math.round(n * 100) / 100;
const led = code => Store.find('mdm.ledger', l => String(l.code) === code)[0];
const ledBal = code => r2(Store.find('fin.journal_line', l => l.ledger_id === led(code).id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
const value = id => r2(Store.find('purchase.stock_balance', b => b.item_id === id).reduce((s, b) => s + Number(b.value), 0));
const onHand = id => Store.find('purchase.stock_balance', b => b.item_id === id).reduce((s, b) => s + Number(b.on_hand), 0);
const balanced = je => { const ls = Store.find('fin.journal_line', l => l.journal_entry_id === je); return ls.length > 0 && Math.abs(ls.reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) < 0.005; };

check('seed step 39: ledger 1480 Freight on goods awaiting inspection, in current assets, with its setting',
  led('1480') && led('1480').name === 'Freight on goods awaiting inspection' && Config.setting(co().id, 'ledger.freight_pending', '') === led('1480').id);

// masters: a steel sheet inspected on arrival, gloves not
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id;
const mkItem = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return Store.get('mdm.item', i.id); };
const sheet = mkItem({ name: 'MS sheet 2mm', hsn_sac: '7208', rate: 400 });
Tx.run('t', Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], co(), ''), tx => tx.update('mdm.item', sheet.id, { inspection_required: true }));
const gloves = mkItem({ name: 'Safety gloves', hsn_sac: '6116', rate: 150 });
const vend = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847000003', customer: false, vendor: true }), pexec), 'v').party;
const carrier = ok(api('parties.save', party({ name: 'Malabar Roadways', gstin: '32AAACM4321F1Z9', phone: '9847000004', customer: false, vendor: true }), pexec), 'c').party;
[vend, carrier].forEach(v => ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'verify'));
const po = (lines, terms) => { const o = ok(api('po.save', { vendorPartyId: vend.id, expected_date: today, freight_terms: terms || 'we_pay_transporter', freight_estimate: 2000, lines }, pexec), 'po').order; return approvedPo(ok(api('po.submit', { id: o.id }, pexec), 'sub').order, pexec); };

// ================= 1. freight paid on arrival, before the sheets are inspected
// order: 100 sheets at ₹300 = ₹30,000 and 100 gloves at ₹100 = ₹10,000
const o1 = po([{ item_id: sheet.id, qty: 100, rate: 300 }, { item_id: gloves.id, qty: 100, rate: 100 }]);
const g1 = ok(api('grn.create', { poId: o1.id, lines: o1.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grn');
const g1id = g1.id || (g1.grn && g1.grn.id) || Store.find('purchase.goods_receipt', g => g.purchase_order_id === o1.id)[0].id;
const sl = Store.find('purchase.grn_line', l => l.goods_receipt_id === g1id && l.item_id === sheet.id)[0];
check('the sheets wait for inspection; the gloves are in stock', sl.inspection === 'pending' && onHand(sheet.id) === 0 && onHand(gloves.id) === 100 && value(gloves.id) === 10000);
const fo = ok(api('freight.open', {}, store), 'fo');
const bank = fo.banks.find(b => b.kind !== 'cash');
// ₹2,000 shared by value: sheets 30,000 / 40,000 = ₹1,500 (held), gloves ₹500 (in stock)
const fp = ok(api('freight.pay', { grnId: g1id, transporter_name: 'Ravi Lorry Service', transporter_pan: 'ABCPR1234K', lr_no: 'LR-901', amount: 2000, gst_mode: 'none', tds_mode: 'declaration', mode: 'upi', reference: 'UPI-77881', bank_account_id: bank.id }, store), 'fp');
check('freight ₹2,000: ₹500 on the gloves in stock, ₹1,500 held for the sheets', fp.toStock === 500 && fp.toExpense === 0 && fp.held === 1500, fp);
check('the gloves carry their share at once (₹10,000 + ₹500)', value(gloves.id) === 10500);
check('the held ₹1,500 sits in 1480, nothing went to freight inward', ledBal('1480') === 1500 && ledBal('5330') === 0, [ledBal('1480'), ledBal('5330')]);
check('the payment journal balances', balanced(Store.get('purchase.freight_payment', fp.id).journal_entry_id));
const al = Store.find('purchase.landed_cost_allocation', a => a.grn_line_id === sl.id)[0];
check('the share remembers the 100 sheets it is for', Number(al.pending) === 1500 && Number(al.held_qty) === 100, al);

// inspection: 80 accepted, 20 rejected → ₹1,500 × 80/100 = ₹1,200 onto the sheets, ₹300 to freight inward
const ins = ok(api('inspect.pending', {}, prod), 'ins').pending.find(x => x.id === sl.id);
ok(api('inspect.save', { id: ins.id, version: ins.version, accepted: 80, rejected: 20, reason: 'Edges rusted' }, prod), 'inspect');
check('80 sheets in stock at ₹300 plus their freight: ₹24,000 + ₹1,200 = ₹25,200', onHand(sheet.id) === 80 && value(sheet.id) === 25200, [onHand(sheet.id), value(sheet.id)]);
check('1480 is cleared; the rejected sheets\' ₹300 is freight inward', ledBal('1480') === 0 && ledBal('5330') === 300, [ledBal('1480'), ledBal('5330')]);
const al1 = Store.get('purchase.landed_cost_allocation', al.id), je1 = al1.settle_journal_id;
check('the share is settled: ₹1,200 to stock, ₹300 to expense, nothing held, one balanced journal', Number(al1.pending) === 0 && Number(al1.to_stock) === 1200 && Number(al1.to_expense) === 300 && !!al1.settled_at && balanced(je1), al1);
const fv = ok(api('freight.get', { id: fp.id }, store), 'fg');
check('the freight payment now shows ₹1,700 to stock, ₹300 to freight inward, nothing held', fv.toStock === 1700 && fv.toExpense === 300 && fv.held === 0, fv);
check('the edit log keeps the move (journal narration names the receipt)', /held for inspection moved/.test(Store.get('fin.journal_entry', je1).narration || ''));

// ================= 2. a transporter's bill (landed cost) on a delivery still waiting for inspection
// 50 sheets at ₹300 = ₹15,000; the bill ₹1,000 + 18 % GST
const o2 = po([{ item_id: sheet.id, qty: 50, rate: 300 }], 'extra_on_bill');
ok(api('grn.create', { poId: o2.id, lines: o2.lines.map(l => ({ poLineId: l.id, qty: 50 })) }, store), 'grn2');
const g2 = Store.find('purchase.goods_receipt', g => g.purchase_order_id === o2.id)[0], sl2 = Store.find('purchase.grn_line', l => l.goods_receipt_id === g2.id)[0];
const src = ok(api('landed.sources', {}, acct), 'src');
check('the charges screen offers a receipt still waiting for inspection (it was left out before)', src.grns.some(x => x.id === g2.id));
const pv = ok(api('landed.preview', { charge_kind: 'freight', charge_party_id: carrier.id, vendor_bill_no: 'MR-55', vendor_bill_date: today, basis: 'value', amount: 1000, tax_code_id: g18, grnIds: [g2.id] }, acct), 'pv');
check('the preview says the ₹1,000 is held until inspection', pv.held === 1000 && pv.toStock === 0 && pv.toExpense === 0 && pv.lines[0].held === 1000, pv);
const lc = ok(api('landed.save', { charge_kind: 'freight', charge_party_id: carrier.id, vendor_bill_no: 'MR-55', vendor_bill_date: today, basis: 'value', amount: 1000, tax_code_id: g18, grnIds: [g2.id] }, acct), 'lc');
check('posted: ₹1,000 held in 1480, GST ₹180 input as usual, payable ₹1,180', lc.held === 1000 && ledBal('1480') === 1000 && lc.tax === 180 && lc.total === 1180, [lc, ledBal('1480')]);
const before = value(sheet.id);
const ins2 = ok(api('inspect.pending', {}, prod), 'ins2').pending.find(x => x.id === sl2.id);
ok(api('inspect.save', { id: ins2.id, version: ins2.version, accepted: 50, rejected: 0 }, prod), 'inspect2');
check('all 50 accepted: the sheets come in at ₹15,000 + ₹1,000', r2(value(sheet.id) - before) === 16000 && ledBal('1480') === 0, [value(sheet.id) - before, ledBal('1480')]);
check('the charge shows ₹1,000 to stock', ok(api('landed.get', { id: lc.id }, acct), 'lg').toStock === 1000);

// ================= 3. everything rejected: the whole held share is freight inward
const o3 = po([{ item_id: sheet.id, qty: 10, rate: 300 }]);
ok(api('grn.create', { poId: o3.id, lines: o3.lines.map(l => ({ poLineId: l.id, qty: 10 })) }, store), 'grn3');
const g3 = Store.find('purchase.goods_receipt', g => g.purchase_order_id === o3.id)[0], sl3 = Store.find('purchase.grn_line', l => l.goods_receipt_id === g3.id)[0];
ok(api('freight.pay', { grnId: g3.id, transporter_name: 'Ravi Lorry Service', transporter_pan: 'ABCPR1234K', lr_no: 'LR-902', amount: 400, gst_mode: 'none', tds_mode: 'declaration', mode: 'upi', reference: 'UPI-77882', bank_account_id: bank.id }, store), 'fp3');
const v3 = value(sheet.id), e3 = ledBal('5330');
const ins3 = ok(api('inspect.pending', {}, prod), 'ins3').pending.find(x => x.id === sl3.id);
ok(api('inspect.save', { id: ins3.id, version: ins3.version, accepted: 0, rejected: 10, reason: 'Wrong grade' }, prod), 'inspect3');
check('all 10 rejected: stock unchanged, the ₹400 goes to freight inward, 1480 cleared', value(sheet.id) === v3 && r2(ledBal('5330') - e3) === 400 && ledBal('1480') === 0);

// freight on goods already decided works as before
const o4 = po([{ item_id: gloves.id, qty: 10, rate: 100 }]);
ok(api('grn.create', { poId: o4.id, lines: o4.lines.map(l => ({ poLineId: l.id, qty: 10 })) }, store), 'grn4');
const g4 = Store.find('purchase.goods_receipt', g => g.purchase_order_id === o4.id)[0];
const fp4 = ok(api('freight.pay', { grnId: g4.id, transporter_name: 'Ravi Lorry Service', transporter_pan: 'ABCPR1234K', lr_no: 'LR-903', amount: 100, gst_mode: 'none', tds_mode: 'declaration', mode: 'upi', reference: 'UPI-77883', bank_account_id: bank.id }, store), 'fp4');
check('goods not needing inspection: all to stock at once, nothing held', fp4.toStock === 100 && fp4.held === 0);

{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
