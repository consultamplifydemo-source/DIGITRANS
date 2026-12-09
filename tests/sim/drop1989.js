// Drop 19.89: goods imported, the bill of entry. 100 forged bodies from Germany at EUR 5 (EUR 500 at ₹90 = ₹45,000); 20 used.
// Bill of entry 7654321 at INCOK1: assessable ₹46,000; basic duty ₹4,600 and SWS ₹460 (duty ₹5,060), IGST 18 % on ₹51,060 = ₹9,190.80.
// Paid from the bank: ₹14,250.80. The duty: ₹4,048 onto the 80 held (80 %), ₹1,012 to consumption. The IGST is input credit of
// imports (GSTR-3B 4(A)(1)), not matched with GSTR-2B's lines from suppliers.
const { check, signInAs, addUser, party, done, approvePending } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => e.field + ': ' + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1989@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1989@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1989@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1989@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar1989@demo.in', ['STOREKEEPER']);
const today = dtYmd_(dtDay_()), r2 = n => Math.round(n * 100) / 100;
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
ok(api('modules.apply', { changes: [{ code: 'EXIM', on: true }] }, dt), 'exim');
ok(api('fx.rateSave', { currency: 'EUR', date: dtYmd_(dtAddDays_(dtDay_(), -3)), rate: 90, source: 'FBIL' }, acct), 'rate');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const raw = ok(api('items.save', { name: 'Forged body', hsn_sac: '732690', tax_code_id: g18, base_uom: 'NOS', rate: 900 }, dt), 'raw').item;
ok(api('items.verifyTax', { id: raw.id, version: Store.get('mdm.item', raw.id).version }, acct), 'v');
const vend = ok(api('parties.save', party({ name: 'Bremen Stahl GmbH', country: 'DE', state: '96', pin: '28195', city: 'Bremen', region: 'Bremen', phone: '421555012', customer: false, vendor: true }), pexec), 'vend').party;
ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, acc), 'pv');
let po = ok(api('po.save', { vendorPartyId: vend.id, currency: 'EUR', lines: [{ item_id: raw.id, qty: 100, rate: 5 }] }, pexec), 'po').order;
ok(api('po.submit', { id: po.id }, pexec), 'sub'); approvePending(po.id);   // Drop 24
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 100 }] }, store), 'grn');
const loc = dtDefaultLoc_(Auth.user(store)), held = () => r2(Store.find('purchase.stock_balance', b => b.item_id === raw.id).reduce((s, b) => s + Number(b.value), 0));
Tx.run('t', Auth.user(store), tx => Stock.move(tx, Auth.user(store), [{ movement_type: 'issue_internal', date: dtDay_(), item_id: raw.id, location_id: loc, qty_out: 20, source_table: 'test', source_id: 'x' }]));
check('80 held at ₹36,000 before the bill of entry', held() === 36000, held());
const og = ok(api('po.get', { id: po.id }, acct), 'get').order;
check('the import order offers the bill of entry to Accounts', og.canBoe === true && og.boes.length === 0, [og.canBoe, og.boes]);
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
const boe = x => api('boe.save', Object.assign({ poId: po.id, boe_no: '7654321', boe_date: today, port_code: 'INCOK1', assessable: 46000, basic_duty: 4600, sws: 460, igst: 9190.8, paid_by: 'bank', bank_account_id: bank.id, reference: 'ICEGATE-77' }, x || {}), acct);
check('a port code must have 6 letters and digits', /port/.test(err(boe({ port_code: 'KOCHI' }))));
check('the storekeeper may not enter it', !api('boe.save', { poId: po.id }, store).ok);
let r = boe();
check('saved', r.ok, err(r));
check('the duty onto the 80 held: ₹40,048', held() === 40048, held());
const b = Store.find('purchase.bill_of_entry', x => x.boe_no === '7654321')[0], jl = Store.find('fin.journal_line', l => l.journal_entry_id === b.journal_entry_id);
const on = k => r2(jl.filter(l => l.ledger_id === Ledger.setting(Auth.user(acct), k)).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0));
check('₹1,012 for the 20 used to consumption; IGST ₹9,190.80 input; ₹14,250.80 from the bank', on('ledger.consumption') === 1012 && on('ledger.igst_input') === 9190.8 && r2(jl.filter(l => l.ledger_id === bank.ledger_id).reduce((s, l) => s + Number(l.credit), 0)) === 14250.8, [on('ledger.consumption'), on('ledger.igst_input')]);
check('the journal balances', r2(jl.reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) === 0);
const tl = Store.find('fin.journal_tax_line', t => jl.some(l => l.id === t.journal_line_id));
check('the IGST is marked as paid on goods imported', tl.length === 1 && (tl[0].imported === true || String(tl[0].imported).toLowerCase() === 'true'), tl.map(t => t.imported));
check('the same bill of entry twice is refused', /entered already/.test(err(boe())));
const cx = dtGstCtx_(Auth.user(acct), { gstin: '32AAACD1234E1Z5' }), itc = dtGstItc_(Auth.user(acct), cx, today.slice(0, 7));
check('GSTR-3B: ₹9,190.80 under imports of goods, not with suppliers\' credit', itc.imp.igst === 9190.8 && !itc.other.igst, [itc.imp, itc.other]);
check('the order lists its bill of entry', ok(api('po.get', { id: po.id }, acct), 'g2').order.boes[0].duty === 5060);
check('the books agree', dtIntegrityCheck_(Auth.user(acc)).issues === 0, dtIntegrityCheck_(Auth.user(acc)));
done();
