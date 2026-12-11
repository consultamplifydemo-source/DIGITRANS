// Purchase & Stores app (Task 7): Reports. The registers tile is shown as Reports and lists the registers a person may see,
// grouped as Purchase (10.xx), Stores (13.xx) and Checks (12.01, and 12.02 related parties on the purchase side); no sales register (11.xx).
// New register 10.30 Input GST by bill, figures by hand (inputgst.js). Then, in a second run on drop51's data
// (node tests/sim/reports.js drop51.js), every register listed for the Super admin runs without an error.
const path = require('path');
const T = process.argv[2];
if (T) {   // ---- second run: drop51's data, then every register the DigiTrans Super admin may see
  let fails = 0;
  const check = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + 'reports ' + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 400))); if (!cond) fails++; };
  process.on('beforeExit', () => {
    if (process.__regDone) return; process.__regDone = true;
    const u = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
    Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
    Store._memo = {}; const si = api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }), tok = si.data && si.data.token;
    check('signed in', !!tok, si); if (!tok) { process.exitCode = 1; return; }
    const from = '2000-01-01', to = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    // the DigiTrans account, then the client's Super admin (ravi@demo.in, CLIENT_SUPER in drop51), PIN reset the same way
    const sup = Store.find('mdm.user', x => x.login === 'ravi@demo.in')[0];
    check('drop51 has the client\'s Super admin', !!sup); if (!sup) { process.exitCode = 1; return; }
    Store.apply('mdm.user', [], [{ id: sup.id, row: Object.assign({}, sup, { pin_hash: dtHashSecret_('111222', sup.pin_salt || 's'), pin_salt: sup.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
    Store._memo = {}; const ss = api('auth.signIn', { login: 'ravi@demo.in', secret: '111222' }), stok = ss.data && ss.data.token;
    check('the client\'s Super admin signed in', !!stok, ss); if (!stok) { process.exitCode = 1; return; }
    [['the DigiTrans account', tok], ['the client\'s Super admin', stok]].forEach(([who, t]) => {
      const list = api('registers.list', {}, t);
      check(who + ': the list opens', list.ok, list); if (!list.ok) return;
      const regs = list.data.registers;
      check(who + ' sees every register (' + regs.length + ')', regs.length === REGISTERS_.length && regs.some(r => r.no === '10.30') && regs.some(r => r.no === '12.02'), regs.map(r => r.no));
      let rows = 0;
      regs.forEach(r => {
        const a = api('registers.run', { id: r.id, from, to }, t);
        check(who + ': ' + r.no + ' ' + r.title + ' runs', a.ok && Array.isArray(a.data.rows) && Array.isArray(a.data.columns), a.errors || a);
        if (a.ok) rows += a.data.rows.length;
      });
      check(who + ': the registers found rows on drop51\'s data (' + rows + ')', rows > 0, rows);
    });
    console.log(fails ? fails + ' REPORT CHECKS FAILED' : 'REPORT CHECKS PASSED');
    if (fails) process.exitCode = 1;
  });
  require(path.join(__dirname, T));
  return;
}

const { check, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const B = require('./inputgst.js')();
const { dt, store, acct, accMgr, today } = B;

// ---- Reports: the tile, the groups, what is left out
const ui = uiBundle_('en'), uih = uiBundle_('hi'), uim = uiBundle_('ml');
check('the registers tile is called Reports, in three languages', ui.icons.registers.caption === 'Reports' && uih.icons.registers.caption === uih.text['app.reports'] && uih.text['app.reports'] !== 'Reports' && uim.text['app.reports'] !== 'Reports', [ui.icons.registers, uih.icons.registers, uim.icons.registers]);
const all = ok(api('registers.list', {}, dt), 'list').registers;
check('every register sits in a group: Purchase 10.xx, Stores 13.xx, Checks 12.xx', all.length && all.every(r => r.group === ({ '10': 'purchase', '13': 'stores', '12': 'checks' })[r.no.slice(0, 2)]), all.map(r => r.no + ':' + r.group));
check('no sales register (11.xx)', !all.some(r => /^11\./.test(r.no)) && !REGISTERS_.some(r => /^11\./.test(r[0])), all.map(r => r.no));
check('Checks holds 12.01 and the related-party register 12.02 (purchase side)', all.filter(r => r.group === 'checks').map(r => r.no).join() === '12.01,12.02' && all.some(r => r.no === '12.02' && r.id === 'related'));
check('10.30 Input GST by bill is listed under Purchase', all.some(r => r.no === '10.30' && r.id === 'input_gst' && r.group === 'purchase' && r.title === 'Input GST by bill'));
check('the storekeeper does not see 10.30', !ok(api('registers.list', {}, store), 'sl').registers.some(r => r.id === 'input_gst'));
const sr = api('registers.run', { id: 'input_gst' }, store);
check('the storekeeper cannot run 10.30', !sr.ok && sr.errors[0].code === 'no_access', sr);

// ---- 10.30 figures by hand
const run = (tok, extra) => ok(api('registers.run', Object.assign({ id: 'input_gst', from: today, to: today }, extra || {}), tok || acct), '10.30');
let r = run();
const col = k => r.columns.find(c => c.k === k) || {};
check('the columns, in GSTR-3B order', r.columns.map(c => c.label).join('|') === 'Date|Document|Vendor|Vendor GSTIN|Place of supply|Taxable value|IGST|CGST|SGST|Cess|ITC eligible|ITC eligible, reverse charge|ITC blocked|Matched with GSTR-2B', r.columns.map(c => c.label));
check('dates are dates, amounts money, the match a status', col('date').kind === 'date' && ['taxable', 'igst', 'cgst', 'sgst', 'cess', 'eligible', 'eligibleRcm', 'blocked'].every(k => col(k).kind === 'money') && col('matched').kind === 'status');
check('four rows: two bills, the debit note and the freight', r.rows.length === 4, r.rows.map(x => x.doc));
const by = s => r.rows.find(x => x.doc.indexOf(s) >= 0) || {};
const A = by('KB-101'), Bb = by('BB-202'), D = by(B.dn.no), L = by('MC-9');
check('bill KB-101: ₹10,000, CGST ₹900, SGST ₹900, from 32AAACK1111F1Z1, place of supply Kerala', A.taxable === 10000 && A.cgst === 900 && A.sgst === 900 && A.igst === 0 && A.gstin === '32AAACK1111F1Z1' && /^32/.test(A.pos) && /Kerala/.test(A.pos) && A.vendor === 'Kochi Bearings', A);
check('bill BB-202 from another state: ₹5,000, IGST ₹900', Bb.taxable === 5000 && Bb.igst === 900 && Bb.cgst === 0 && Bb.sgst === 0 && Bb.gstin === '29AAACB2222F1Z2', Bb);
check('the debit note takes back: −₹1,000, CGST −₹90, SGST −₹90', D.taxable === -1000 && D.cgst === -90 && D.sgst === -90 && D.igst === 0 && /^Debit note/.test(D.doc), D);
check('the freight: ₹2,000, CGST ₹180, SGST ₹180, from the transporter', L.taxable === 2000 && L.cgst === 180 && L.sgst === 180 && L.gstin === '32AAACM3333F1Z3' && L.vendor === 'Malabar Carriers', L);
check('totals by hand: taxable ₹16,000, IGST ₹900, CGST ₹990, SGST ₹990, cess nil', col('taxable').total === 16000 && col('igst').total === 900 && col('cgst').total === 990 && col('sgst').total === 990 && col('cess').total === 0, r.columns.map(c => c.k + '=' + c.total));
check('all eligible, none blocked: ₹2,880 of credit', col('eligible').total === 2880 && col('blocked').total === 0 && r.rows.every(x => x.eligible === x.igst + x.cgst + x.sgst + x.cess));
check('GSTR-2B not brought in: Not checked, in words', r.rows.every(x => x.matched === 'app.not_checked'), r.rows.map(x => x.matched));
check('rows by date, then document', r.rows.every((x, i) => !i || new Date(r.rows[i - 1].date) <= new Date(x.date)));
check('the note says where the figures go in GSTR-3B', /4\(A\)\(5\)/.test(r.note) && /4\(B\)\(1\)/.test(r.note) && /GSTR-2B/.test(r.note), r.note);
check('the vendor filter keeps one vendor', run(acct, { vendor: B.karnataka.id }).rows.length === 1);
check('the Accounts manager sees the same', run(accMgr).rows.length === 4);

// ---- blocked credit: the item's category is marked blocked (s.17(5))
const cat = Store.get('mdm.item_category', B.bearCat.id);
ok(api('categories.save', { id: cat.id, version: cat.version, name: cat.name, parent_id: cat.parent_id, itc_blocked: true }, dt), 'block');
r = run();
check('blocked: the bearing bill\'s ₹1,800 and the debit note\'s −₹180 move to ITC blocked', by('KB-101').blocked === 1800 && by('KB-101').eligible === 0 && by(B.dn.no).blocked === -180 && by(B.dn.no).eligible === 0, [by('KB-101'), by(B.dn.no)]);
check('totals: ₹1,260 eligible, ₹1,620 blocked', col('eligible').total === 1260 && col('blocked').total === 1620, [col('eligible').total, col('blocked').total]);
const cat2 = Store.get('mdm.item_category', B.bearCat.id);
ok(api('categories.save', { id: cat2.id, version: cat2.version, name: cat2.name, parent_id: cat2.parent_id, itc_blocked: false }, dt), 'unblock');

// ---- matched with GSTR-2B: a 2B line linked to the first bill
const bA = Store.get('purchase.supplier_bill', B.billA.id), co = Store.all('mdm.company')[0];
// GSTR-2B of a later month only: this month's documents stay Not checked (a later month does not count for them)
const nm = new Date(today + 'T00:00:00Z'); nm.setUTCMonth(nm.getUTCMonth() + 1); const later = nm.toISOString().slice(0, 7);
Tx._raw('fin.gst2b_line', [{ id: Utilities.getUuid(), company_id: co.id, gstin: '32AAACD0000F1Z5', period: later, doc_type: 'invoice', supplier_gstin: '32AAACZ9999F1Z9', doc_no: 'Z-1', doc_date: new Date(today + 'T00:00:00+05:30'),
  taxable: 100, igst: 0, cgst: 9, sgst: 9, cess: 0, itc_available: true, reverse_charge: false, line_key: 'k0', journal_entry_id: '', how: 'auto', claim_period: later }]);
Store.forget('fin.gst2b_line');
r = run();
check('GSTR-2B of ' + later + ' only: this month\'s documents are still Not checked', r.rows.every(x => x.matched === 'app.not_checked'), r.rows.map(x => x.matched));
Tx._raw('fin.gst2b_line', [{ id: Utilities.getUuid(), company_id: co.id, gstin: '32AAACD0000F1Z5', period: today.slice(0, 7), doc_type: 'invoice', supplier_gstin: '32AAACK1111F1Z1', doc_no: 'KB-101', doc_date: new Date(today + 'T00:00:00+05:30'),
  taxable: 10000, igst: 0, cgst: 900, sgst: 900, cess: 0, itc_available: true, reverse_charge: false, line_key: 'k1', journal_entry_id: bA.journal_entry_id, how: 'auto', claim_period: today.slice(0, 7) }]);
Store.forget('fin.gst2b_line');
r = run();
check('GSTR-2B brought in: the linked bill Yes, the rest No', by('KB-101').matched === 'yes' && ['BB-202', B.dn.no, 'MC-9'].every(s => by(s).matched === 'no'), r.rows.map(x => x.doc + ':' + x.matched));

// ---- the PDF shows the words, not the code
const pdf = ok(api('registers.pdf', { id: 'input_gst', from: today, to: today }, acct), 'pdf');
const html = Buffer.from(pdf.dataUrl.split(',')[1], 'base64').toString('utf8');
check('the PDF has 10.30 with its totals and the match in words', /INPUT GST BY BILL/i.test(html) && /16,000/.test(html) && /2,880/.test(html) && /Not checked|Yes/.test(html) && !/app\.not_checked/.test(html), html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 1500));

// ---- reverse charge: freight paid on arrival under RCM, ₹1,500 at 5 % (by hand: CGST ₹37.50 + SGST ₹37.50 = ₹75 in 4(A)(3))
const poBid = Store.get('purchase.supplier_bill', B.billB.id).purchase_order_id, gB = Store.find('purchase.goods_receipt', g => g.purchase_order_id === poBid)[0];
const cash = ok(api('freight.open', {}, store), 'fo').banks.find(b => b.kind === 'cash');
ok(api('freight.pay', { grnId: gB.id, transporter_name: 'Ramesh Transport', transporter_pan: 'ABCPR1234K', lr_no: 'LR-77', amount: 1500, gst_mode: 'rcm', gst_rate: 5, tds_mode: 'declaration', mode: 'cash', bank_account_id: cash.id }, store), 'rcm freight');
r = run();
const R = by('LR-77');
check('the RCM freight: ₹1,500, CGST ₹37.50, SGST ₹37.50, marked reverse charge', R.taxable === 1500 && R.cgst === 37.5 && R.sgst === 37.5 && /reverse charge/.test(R.doc), R);
check('its ₹75 is in ITC eligible, reverse charge, not in ITC eligible', R.eligibleRcm === 75 && R.eligible === 0 && R.blocked === 0, R);
check('totals: 4(A)(5) ₹2,880 as before, 4(A)(3) ₹75 apart', col('eligible').total === 2880 && col('eligibleRcm').total === 75, [col('eligible').total, col('eligibleRcm').total]);
check('the other rows carry nothing in the reverse-charge column', r.rows.filter(x => x !== R).every(x => x.eligibleRcm === 0));
check('the note names 4(A)(3) for the reverse-charge column', /reverse charge to 4\(A\)\(3\)/.test(r.note), r.note);

// ---- cess on blocked credit: an item with its own GST 40 % + cess 15 % in the blocked category (by hand on ₹1,000: CGST ₹200, SGST ₹200, cess ₹150, all ₹550 blocked)
const cessCode = Utilities.getUuid();
Tx._raw('mdm.tax_code', [{ id: cessCode, company_id: '', name: 'GST 40% + cess 15%', kind: 'gst', gst_rate: 40, cess_rate: 15, valid_from: new Date(2026, 3, 1) }]);
Store.forget('mdm.tax_code');
const cig = ok(api('items.save', { name: 'Cigar case', hsn_sac: '2402', base_uom: 'NOS', rate: 1000, item_category_id: B.bearCat.id, tax_follows_hsn: false, tax_code_id: cessCode }, dt), 'cess item').item;
ok(api('items.verifyTax', { id: cig.id, version: cig.version }, acct), 'cess verify');
const poC = (() => { const o = ok(api('po.save', { vendorPartyId: B.kerala.id, expected_date: today, lines: [{ item_id: cig.id, qty: 1, rate: 1000 }] }, B.pexec), 'poC').order; return approvedPo(ok(api('po.submit', { id: o.id }, B.pexec), 'subC').order, B.pexec); })();
ok(api('grn.create', { poId: poC.id, lines: poC.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, store), 'grnC');
ok(api('pbills.create', { poId: poC.id, vendor_bill_no: 'KB-303', vendor_bill_date: today, lines: poC.lines.map(l => ({ poLineId: l.id, qty: l.qty })) }, acct), 'billC');
const cat3 = Store.get('mdm.item_category', B.bearCat.id);
ok(api('categories.save', { id: cat3.id, version: cat3.version, name: cat3.name, parent_id: cat3.parent_id, itc_blocked: true }, dt), 'block cess');
r = run();
const Cc = by('KB-303');
check('the cess bill: ₹1,000, CGST ₹200, SGST ₹200, cess ₹150', Cc.taxable === 1000 && Cc.cgst === 200 && Cc.sgst === 200 && Cc.cess === 150, Cc);
check('blocked: all ₹550 with the cess, nothing eligible', Cc.blocked === 550 && Cc.eligible === 0, Cc);
const cat4 = Store.get('mdm.item_category', B.bearCat.id);
ok(api('categories.save', { id: cat4.id, version: cat4.version, name: cat4.name, parent_id: cat4.parent_id, itc_blocked: false }, dt), 'unblock cess');

// ---- the same on drop51's data, in its own run
const cp = require('child_process').spawnSync(process.execPath, [__filename, 'drop51.js'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const out = (cp.stdout || '') + (cp.stderr || '');
out.split('\n').filter(l => /reports /.test(l)).forEach(l => console.log('  ' + l));
check('every register listed for the Super admin runs on drop51\'s data', cp.status === 0 && /REPORT CHECKS PASSED/.test(out), out.split('\n').filter(l => /FAIL|Error/.test(l)).slice(0, 8));
done();
