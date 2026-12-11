// Drop 10.5: GST returns. Figures worked by hand (our GSTIN in Kerala, 32):
// Bills: 1 Kerala registered 10,000 @18 (900+900) and 500 nil; 2 Tamil Nadu registered 5,000 (IGST 900); 3 Kerala unregistered 2,000 (180+180);
// 4 Tamil Nadu unregistered 1,00,000 (IGST 18,000; above ₹1 lakh); 5 Tamil Nadu unregistered 1,000 (IGST 180). Credit note on bill 1: 1,000 (90+90).
// Advance for a service 11,800 (10,000 + 900 + 900). Outward: 1,27,000; IGST 19,080; CGST = SGST = 900+180−90+900 = 1,890.
// Inward: A-001 10,000 (900+900); TN/55 20,000 (IGST 3,600); A-002 1,000 blocked (90+90); A-003 reverse charge 2,000 (180+180).
// Credit with A-001 only in GSTR-2B: CGST = SGST = 1,080. Cash: IGST 19,080, CGST = SGST 810 + 180 reverse charge = 990: ₹21,060.
// With TN/55: IGST cash 15,480: ₹17,460.
const { fullLedgers, check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']);
fullLedgers(dt);   // Finance app: 5500–5530 come with the expense claims in the full system (left out: HR); added as its seed adds them
const exec = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']), store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STORE_MGR']), pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const led = c => Store.find('mdm.ledger', l => String(l.code) === c)[0], co = Store.all('mdm.company')[0].id;
const bal = key => Math.round(Store.find('fin.journal_line', l => l.ledger_id === Config.setting(co, key, '')).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0) * 100) / 100;
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a), today = dtYmd_(dtDay_()), P = today.slice(0, 7), G = '32AAACD1234E1Z5', accU = Auth.user(acc);
let r;
check('dictionary dd-1.43 and seed step 43', DT.DD_VERSION === 'finance-1.0' && ['fin.gst_return', 'fin.gst_challan', 'fin.gst2b_line'].every(t => !!Config.table(t)) && !!led('1490') && !!led('5950') && Config.setting(co, 'gst.itc_2b_only', '') === 'yes' && Config.setting(co, 'gst.b2cl_limit', '') === '100000');
check('tiles: Accounts sees GST returns, sales does not', tiles(acct).includes('gst_returns') && !tiles(exec).includes('gst_returns'));

// ================= the set-off rule on its own
let s = dtGstSetoff_({ igst: 0, cgst: 100, sgst: 100, cess: 0 }, { igst: 150, cgst: 80, sgst: 0, cess: 0 });
check('IGST credit is used up before CGST credit: 100 for SGST, 50 for CGST, CGST credit 50, no cash', s.by.cgst.igst === 50 && s.by.sgst.igst === 100 && s.by.cgst.cgst === 50 && s.left.cgst === 30 && s.cash.cgst + s.cash.sgst === 0, s);
s = dtGstSetoff_({ igst: 0, cgst: 100, sgst: 100, cess: 0 }, { igst: 100, cgst: 50, sgst: 50, cess: 0 });
check('split where it is needed: 50 and 50, no cash', s.by.cgst.igst === 50 && s.by.sgst.igst === 50 && s.cash.cgst + s.cash.sgst === 0);
s = dtGstSetoff_({ igst: 0, cgst: 100, sgst: 100, cess: 0 }, { igst: 100, cgst: 50, sgst: 50, cess: 0 }, 100);
check('Accounts may choose the split: all for CGST leaves SGST 50 in cash and CGST credit 50', s.by.cgst.igst === 100 && s.cash.sgst === 50 && s.left.cgst === 50, s);
s = dtGstSetoff_({ igst: 300, cgst: 0, sgst: 100, cess: 5 }, { igst: 100, cgst: 120, sgst: 150, cess: 9 });
check('CGST credit never pays SGST; both may pay IGST after their own: 100 + 120 + 50, cash 30; cess pays cess', s.by.igst.igst === 100 && s.by.igst.cgst === 120 && s.by.igst.sgst === 50 && s.by.sgst.sgst === 100 && s.cash.igst === 30 && s.left.cess === 4, s);
s = dtGstSetoff_({ igst: 0, cgst: 0, sgst: 100, cess: 0 }, { igst: 0, cgst: 200, sgst: 0, cess: 0 });
check('SGST 100 stays in cash beside CGST credit', s.cash.sgst === 100 && s.left.cgst === 200);

// ================= the month
const head = Store.find('mdm.branch', b => b.company_id === co)[0];
Tx.run('t', accU, tx => tx.update('mdm.branch', head.id, { gstin: G, branch_type: 'head_office', address_line1: 'KINFRA Park', city: 'Kochi', state_code: '32', pin_code: '682030' }));
const cu = (name, o) => { const x = ok(api('parties.save', party(Object.assign({ name }, o)), exec), name).party; ok(editParty(acc, x.id, b => Object.assign(b.customer, { credit_limit: 900000, credit_status: 'open' })), 'credit'); return x; };
const reg = cu('Sharma Traders', { gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), tn = cu('Chennai Stores', { gstin: '33ABCDE5678F1Z3', phone: '9847012346', state: '33', city: 'Chennai', pin: '600001' });
const un = cu('Local Buyer', { phone: '9847012347' }), utn = cu('Madurai Buyer', { phone: '9847012348', state: '33', city: 'Madurai', pin: '625001' });
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id, g0 = taxes.find(t => t.rate === 0).id;
const mk = b => { const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v'); return i; };
const A = mk({ name: 'Steel rack', hsn_sac: '7326', rate: 1000 }), N = mk({ name: 'Rice bag', hsn_sac: '1006', rate: 100, tax_code_id: g0 });
// Finance app: no stock or orders; each sale is a bill without an order with the same lines at the item's rate (what the order took
// from the price list), raised by the Accountant
const sell = (c, lines) => ok(api('invoices.direct', { customerId: Store.find('mdm.customer', x => x.party_id === c.id)[0].id, date: today,
  lines: lines.map(l => { const i = Store.get('mdm.item', l.item_id); return { itemId: l.item_id, qty: l.qty, uom: 'NOS', rate: Number(i.id === A.id ? 1000 : 100), discount: 0 }; }) }, acct), 'direct bill');
const b1 = sell(reg, [{ item_id: A.id, qty: 10 }, { item_id: N.id, qty: 5 }]), b2 = sell(tn, [{ item_id: A.id, qty: 5 }]), b3 = sell(un, [{ item_id: A.id, qty: 2 }]), b4 = sell(utn, [{ item_id: A.id, qty: 100 }]), b5 = sell(utn, [{ item_id: A.id, qty: 1 }]);
const il = Store.find('sales.invoice_line', l => l.invoice_id === b1.id && l.item_id === A.id)[0];
let cn = ok(api('credit.save', { invoice_id: b1.id, reason_kind: 'rate_difference', note: 'Price agreed', lines: [{ invoiceLineId: il.id, qty: 10, rate: 100 }] }, acct), 'cn');   // Finance app: the Accountant raises it, the Accounts Manager posts
cn = Store.get('sales.credit_note', cn.id); ok(api('credit.post', { id: cn.id, version: cn.version }, acc), 'post');
ok(api('receipts.create', { partyId: reg.id, amount: 11800, mode: 'neft_rtgs', instrument_no: 'UTR1', advance: true, advance_tax_code_id: g18 }, acct), 'advance');
const V1 = ok(api('parties.save', party({ name: 'Varghese and Co', gstin: '32AAAFV1234K1Z5', phone: '9847000301', customer: false, vendor: true }), pexec), 'v1').party;
const V2 = ok(api('parties.save', party({ name: 'Madras Supplies', gstin: '33AAAFM1234K1Z9', phone: '9847000302', state: '33', city: 'Chennai', pin: '600001', customer: false, vendor: true }), pexec), 'v2').party;
const eb = (v, no, amt, o) => { const x = ok(api('vouchers.save', Object.assign({ kind: 'expense_bill', narration: no, party_id: v.id, vendor_bill_no: no, vendor_bill_date: today, lines: [{ ledger_id: led('5530').id, amount: amt, tax_code_id: g18, itc: (o || {}).itc || 'eligible' }] }, (o || {}).rcm ? { reverse_charge: true } : {}), acct), no); return ok(api('vouchers.post', { id: x.id, version: x.version }, acc), 'post ' + no); };
eb(V1, 'A-001', 10000); eb(V2, 'TN/55', 20000); eb(V1, 'A-002', 1000, { itc: 'blocked' }); eb(V1, 'A-003', 2000, { rcm: true });

// ================= GSTR-1
let d = ok(api('gst.get', { period: P }, acct), 'get');
check('the month and our GSTIN', d.gstin === G && d.period === P);
check('B2B: bills 1 (10,000; the nil line apart) and 2 (5,000 IGST 900); value with the nil line 12,300', d.r1.b2b.length === 2 && d.r1.b2b[0].items[0].taxable === 10000 && d.r1.b2b[0].items[0].cgst === 900 && d.r1.b2b[0].value === 12300 && d.r1.b2b[1].items[0].igst === 900, d.r1.b2b);
check('B2CL: bill 4; B2CS: Kerala 2,000 and Tamil Nadu 1,000', d.r1.b2cl.length === 1 && d.r1.b2cl[0].items[0].igst === 18000 && d.r1.b2cs.length === 2 && d.r1.b2cs.find(x => x.pos === '32').cgst === 180 && d.r1.b2cs.find(x => x.pos === '33').igst === 180, d.r1.b2cs);
check('credit note 1,000 to a registered buyer, naming bill 1', d.r1.cdnr.length === 1 && d.r1.cdnr[0].items[0].taxable === 1000 && d.r1.cdnr[0].against === b1.no);
check('nil rated 500, intra-state registered; advance 10,000', d.r1.nil.INTRAB2B === 500 && d.r1.at.length === 1 && d.r1.at[0].taxable === 10000 && d.r1.at[0].cgst === 900 && d.r1.txpd.length === 0, [d.r1.nil, d.r1.at]);
const h = (side, code) => d.r1.hsn[side].find(x => x.hsn === code) || {};
check('HSN: 7326 registered 15 nos (a lower price takes no quantity) 14,000; others 103 nos 1,03,000; 1006 5 nos', h('b2b', '7326').qty === 15 && h('b2b', '7326').taxable === 14000 && h('b2c', '7326').qty === 103 && h('b2c', '7326').taxable === 103000 && h('b2b', '1006').qty === 5, d.r1.hsn);
check('documents: 5 bills, 1 credit note, 1 receipt voucher', d.r1.docs.find(x => x.num === 1).net === 5 && d.r1.docs.find(x => x.num === 5).net === 1 && d.r1.docs.find(x => x.num === 6).net === 1, d.r1.docs);
check('outward 1,27,000: IGST 19,080, CGST 1,890, SGST 1,890; the books agree', d.r3.outward.taxable === 127000 && d.tax.igst === 19080 && d.tax.cgst === 1890 && d.tax.sgst === 1890 && d.booksDiff === 0, [d.r3.outward, d.booksDiff]);
check('3.2: Tamil Nadu unregistered 1,01,000, IGST 18,180', d.r3.unreg.length === 1 && d.r3.unreg[0].taxable === 101000 && d.r3.unreg[0].igst === 18180);
let j = JSON.parse(ok(api('gst.json', { period: P }, acct), 'json').json);
check('the portal\'s JSON: our GSTIN, the period, B2B by buyer with rates, HSN in two lists, dates day first', j.gstin === G && j.fp === P.slice(5) + P.slice(0, 4) && j.b2b.find(x => x.ctin === reg.gstin).inv[0].itms[0].itm_det.camt === 900 && j.b2b.find(x => x.ctin === reg.gstin).inv[0].val === 12300 && j.b2cl[0].pos === '33' && j.b2cs.length === 2 && j.cdnr[0].nt[0].ntty === 'C' && j.hsn.hsn_b2b.length === 2 && j.hsn.hsn_b2c.length === 1 && /^\d{2}-\d{2}-\d{4}$/.test(j.b2b[0].inv[0].idt) && j.doc_issue.doc_det.length === 3 && j.at[0].itms[0].ad_amt === 10000, j);

// ================= GSTR-3B before GSTR-2B
check('reverse charge 2,000: 180 + 180 to pay and to take; blocked 90 + 90', d.r3.rcm.taxable === 2000 && d.r3.rcm.cgst === 180 && d.r3.itcRcm.cgst === 180 && d.r3.blockedOther.cgst === 90, d.r3);
check('nothing else claimed yet: held back 900 + 900 + IGST 3,600', d.r3.itcOther.cgst === 0 && d.r3.held.cgst === 900 && d.r3.held.igst === 3600, [d.r3.itcOther, d.r3.held]);

// ================= GSTR-2B
const inv = (inum, txval, t) => Object.assign({ inum, dt: today.split('-').reverse().join('-'), val: txval, pos: '32', rev: 'N', itcavl: 'Y', typ: 'R', txval }, { igst: 0, cgst: 0, sgst: 0, cess: 0 }, t);
const wrap = b2b => JSON.stringify({ data: { gstin: G, rtnprd: P.slice(5) + P.slice(0, 4), docdata: { b2b } } });
const F = tnAmt => wrap([{ ctin: V1.gstin, trdnm: 'VARGHESE', inv: [inv('A001', 10000, { cgst: 900, sgst: 900 }), inv('A-002', 1000, { cgst: 90, sgst: 90 }), inv('Z9', 500, { cgst: 45, sgst: 45 })] }, { ctin: V2.gstin, trdnm: 'MADRAS', inv: [inv('TN/55', tnAmt, { igst: tnAmt * 0.18 })] }]);
check('sales cannot bring it in', !api('gst.bring2b', { text: F(10000) }, exec).ok);
r = api('gst.bring2b', { text: F(10000).replace(G, '29AAACD1234E1Z5') }, acct);
check('another GSTIN\'s file is refused', !r.ok && /is for GSTIN/.test(err(r)), err(r));
d = ok(api('gst.bring2b', { text: F(10000) }, acct), '2b');
check('four bills in; A-001 (as A001) and the blocked A-002 matched by themselves', d.brought === 4 && d.matchedNow === 2 && d.b2b.matched.length === 2 && d.b2b.only.length === 2, [d.brought, d.matchedNow]);
check('credit now 1,080 + 1,080; IGST 3,600 still held', d.r3.net.cgst === 1080 && d.r3.net.sgst === 1080 && d.r3.net.igst === 0 && d.r3.held.igst === 3600 && d.r3.held.cgst === 0, d.r3);
check('cash to pay: IGST 19,080, CGST and SGST 990 each = 21,060', d.cash.igst === 19080 && d.cash.cgst === 990 && d.cash.sgst === 990 && d.shortTotal === 21060, d.cash);
const tl = d.b2b.only.find(x => x.no === 'TN/55');
check('TN/55 shows beside our bill with the same number', tl.like && tl.like.no === 'TN/55');
r = api('gst.link', { period: P, lineId: tl.id, entryId: tl.like.id, note: 'x' }, acct);
check('our books cannot take more credit than the statement', !r.ok && /more credit/.test(err(r)), err(r));
r = api('gst.link', { period: P, lineId: d.b2b.only.find(x => x.no === 'Z9').id, entryId: tl.like.id, note: 'x' }, acct);
check('another supplier\'s bill is refused', !r.ok && /not the same/.test(err(r)), err(r));
d = ok(api('gst.bring2b', { text: F(20000) }, acct), '2b again');
check('the corrected statement updates the line and matches it; nothing doubled', d.brought === 0 && d.matchedNow === 1 && Store.find('fin.gst2b_line', () => true).length === 4 && d.r3.net.igst === 3600, [d.brought, d.matchedNow]);
check('cash 17,460', d.cash.igst === 15480 && d.shortTotal === 17460, d.cash);

// ================= challan, set-off
r = api('gst.setoff', { period: P }, acc); check('not before the month is over', !r.ok && /month is over/.test(err(r)), err(r));
DT_NOW_ = () => dtAddDays_(new Date(), 45);
check('the accountant cannot post the set-off', !api('gst.setoff', { period: P }, acct).ok);
r = api('gst.setoff', { period: P }, acc); check('not before the challan is paid', !r.ok && /17460/.test(err(r)), err(r));
const ch = { period: P, challan_no: 'cpin1', paid_on: today, bankId: d.banks[0].id, igst: 15480, cgst: 990, sgst: 990, interest: 50 };
d = ok(api('gst.challan', ch, acct), 'challan');
check('challan ₹17,510: GST cash ledger debited', bal('ledger.gst_cash') === 17510 && d.have.igst === 15480 && d.have.interest === 50 && d.shortTotal === 0);
check('the same challan is refused', !api('gst.challan', ch, acct).ok);
r = api('gst.setoff', { period: P, lateFee: 20 }, acc); check('money under one head does not pay another (late fee 20)', !r.ok && /20.00/.test(err(r)), err(r));
d = ok(api('gst.setoff', { period: P, interest: 50 }, acc), 'setoff');
const KEYS = ['igst_output', 'cgst_output', 'sgst_output', 'gst_rcm_payable', 'igst_input', 'cgst_input', 'sgst_input', 'gst_cash'].map(k => 'ledger.' + k);
check('posted: output and reverse charge nil, input credit nil, cash ledger nil, interest 50', KEYS.every(k => bal(k) === 0) && bal('ledger.gst_interest') === 50 && d.ret.status === 'set_off', KEYS.map(k => k + bal(k)));
const sod = dtYmd_(Store.get('fin.journal_entry', Store.find('fin.gst_return', () => true)[0].journal_entry_id).posting_date);
check('dated the last day of the month', sod.slice(0, 7) === P && dtYmd_(dtAddDays_(dtDay_(sod), 1)).slice(0, 7) !== P, sod);
check('not twice', !api('gst.setoff', { period: P }, acc).ok);
r = api('gst.unlink', { period: P, lineId: d.b2b.matched[0].id }, acct); check('a credit taken in it stays matched', !r.ok && /set off/.test(err(r)), err(r));
d = ok(api('gst.undo', { period: P, reason: 'One bill more' }, acc), 'undo');
check('undone by a reversing journal', d.ret.status === 'open' && bal('ledger.gst_cash') === 17510 && bal('ledger.igst_output') === -19080);
d = ok(api('gst.setoff', { period: P, interest: 50 }, acc), 'again');
eb(V1, 'A-004', 100);
d = ok(api('gst.get', { period: P }, acct), 'get');
check('a bill not yet in GSTR-2B changes nothing in the return', d.ret.changed === false && d.r3.held.cgst === 9);
const next = dtPeriodAdd_(P, 1);
d = ok(api('gst.bring2b', { text: wrap([{ ctin: V1.gstin, inv: [inv('A001', 10000, { cgst: 900, sgst: 900 }), inv('A-002', 1000, { cgst: 90, sgst: 90 }), inv('A-004', 100, { cgst: 9, sgst: 9 })] }, { ctin: V2.gstin, inv: [inv('TN/55', 20000, { igst: 3600 })] }]) }, acct), '2b late');
check('matched after the set-off, its credit goes to the next month', d.b2b.matched.find(x => x.no === 'A-004').claim === next && d.ret.changed === false);
r = api('gst.filed', { period: P, form: 'r3b', arn: 'AA3211', on: today }, acct); check('the accountant does not mark it filed', !r.ok);
ok(api('gst.filed', { period: P, form: 'r1', arn: 'AA3210', on: today }, acc), 'r1');
d = ok(api('gst.filed', { period: P, form: 'r3b', arn: 'AA3211', on: today }, acc), 'r3b');
check('both returns filed with their numbers', d.ret.status === 'filed' && d.ret.r1Arn === 'AA3210' && d.ret.r3Arn === 'AA3211');
r = api('gst.undo', { period: P, reason: 'x' }, acc); check('a filed return is not undone', !r.ok && /filed/.test(err(r)));
d = ok(api('gst.get', { period: next }, acct), 'next');
check('next month: credit brought forward nil, A-004 9 + 9', d.fwd.cgst === 0 && d.r3.net.cgst === 9 && d.credit.cgst === 9, [d.fwd, d.r3.net]);

// ================= e-invoice and e-way bill
let e = ok(api('einv.list', { period: P }, acct), 'einv');
check('off: none needed; bills of 50,000 and more need an e-way bill', !e.on && e.docs.every(x => !x.need) && e.docs.filter(x => x.eway).map(x => x.no).join() === b4.no, e.docs.map(x => [x.no, x.eway]));
const st = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === 'gst.einvoice'); ok(api('settings.save', { key: 'gst.einvoice', version: st.version, value: 'yes' }, dt), 'on');
e = ok(api('einv.list', { period: P }, acct), 'einv');
check('on: the two registered bills and the credit note', e.docs.filter(x => x.need).length === 3, e.docs.map(x => [x.no, x.need, x.bad]));
const E = n => e.docs.find(x => x.no === n), L = JSON.parse(ok(api('einv.json', { period: P, ids: e.docs.filter(x => x.need).map(x => x.id) }, acct), 'json').json), o1 = L.find(x => x.DocDtls.No === b1.no);
check('the file: values add up, the credit note names its bill', o1.ValDtls.AssVal === 10500 && o1.ValDtls.CgstVal === 900 && o1.ValDtls.TotInvVal === 12300 && o1.ItemList.reduce((s, x) => s + x.TotItemVal, 0) + o1.ValDtls.RndOffAmt === 12300 && o1.BuyerDtls.Gstin === reg.gstin && L.find(x => x.DocDtls.Typ === 'CRN').RefDtls.PrecDocDtls[0].InvNo === b1.no && L.find(x => x.DocDtls.No === b2.no).BuyerDtls.Pos === '33', o1);
const IRN = 'a'.repeat(64);
r = api('einv.save', { period: P, id: E(b2.no).id, irn: 'abc', ack_no: '1', ack_date: today }, acct); check('a wrong e-invoice number is refused', !r.ok && /64/.test(err(r)));
ok(api('einv.save', { period: P, id: E(b2.no).id, irn: IRN, ack_no: '1126', ack_date: today, qr: 'QR-TEXT' }, acct), 'save');
const g2 = ok(api('invoices.get', { id: b2.id }, acct), 'g');
check('kept on the bill and printed with it', Store.get('sales.invoice', b2.id).irn === IRN && g2.irn === IRN && g2.qr === 'QR-TEXT');
const jwt = n => 'h.' + Buffer.from(JSON.stringify({ data: JSON.stringify({ DocDtls: { Typ: 'INV', No: n, Dt: '01/11/2026' } }) })).toString('base64') + '.s';
e = ok(api('einv.bring', { period: P, text: JSON.stringify([{ Irn: 'b'.repeat(64), AckNo: 99, AckDt: today + ' 10:00:00', SignedInvoice: jwt(b1.no), SignedQRCode: 'Q' }, { Irn: 'c'.repeat(64), SignedInvoice: jwt('NOPE/1') }]) }, acct), 'bring');
check('the portal\'s answer file finds its bill; the unknown one is named', e.brought === 1 && E(b1.no).irn === 'b'.repeat(64) && e.left.join() === 'NOPE/1', [e.brought, e.left]);
const w = JSON.parse(ok(api('eway.json', { period: P, ids: [b4.id], distance: 320, vehicle: 'kl 07 ab 1234' }, acct), 'eway').json);
check('e-way bill file: unregistered buyer, state 33, 320 km, vehicle, value 1,18,000', w.billLists[0].toGstin === 'URP' && w.billLists[0].toStateCode === 33 && w.billLists[0].transDistance === 320 && w.billLists[0].vehicleNo === 'KL07AB1234' && w.billLists[0].totInvValue === 118000 && w.billLists[0].itemList[0].igstRate === 18);
check('12 digits', !api('eway.save', { period: P, id: b4.id, no: '123' }, acct).ok && ok(api('eway.save', { period: P, id: b4.id, no: '1234 5678 9012' }, acct), 'ew').docs.find(x => x.id === b4.id).ewayNo === '123456789012');
DT_NOW_ = null;
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
