// Sales app (Task 7): Reports. The registers tile is shown as Reports and lists the registers a person may see, grouped as
// Sales (14.xx), Customers and money (11.01–11.05) and Checks (12.01, 12.02 related parties on the sales side, 10.13 the audit trail).
// New registers 14.11 Output GST by bill and 14.01–14.05, figures by hand (outgst.js). Then, in a second run on drop4's data
// (node tests/sim/reports.js drop4.js), every register listed runs as the DigiTrans account and as the client's Super admin.
const path = require('path');
const T = process.argv.splice(2, 1)[0];   // taken out: run.js reads further arguments as source files
if (T) {   // ---- second run: drop4's data, then every register the DigiTrans account and the client's Super admin may see
  let fails = 0;
  const check = (name, cond, detail) => { console.log((cond ? 'PASS ' : 'FAIL ') + 'reports ' + name + (cond ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 400))); if (!cond) fails++; };
  process.on('beforeExit', () => {
    if (process.__regDone) return; process.__regDone = true;
    const reset = login => { const u = Store.find('mdm.user', x => x.login === login)[0]; Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]); Store._memo = {}; const s = api('auth.signIn', { login, secret: '111222' }); return s.data && s.data.token; };
    const tok = reset('digitrans.admin');
    check('signed in', !!tok); if (!tok) { process.exitCode = 1; return; }
    // drop4 has no client Super admin: one is given here by the DigiTrans account
    const made = api('users.save', { name: 'Kavya Admin', login: 'kavya@demo.in', roles: ['CLIENT_SUPER'] }, tok);
    check('the client\'s Super admin is made', made.ok, made); if (!made.ok) { process.exitCode = 1; return; }
    const stok = reset('kavya@demo.in');
    check('the client\'s Super admin signed in', !!stok); if (!stok) { process.exitCode = 1; return; }
    const from = '2000-01-01', to = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    [['the DigiTrans account', tok], ['the client\'s Super admin', stok]].forEach(([who, t]) => {
      const list = api('registers.list', {}, t);
      check(who + ': the list opens', list.ok, list); if (!list.ok) return;
      const regs = list.data.registers;
      check(who + ' sees every register (' + regs.length + ')', regs.length === REGISTERS_.length && ['14.11', '14.01', '14.05', '11.05', '12.02'].every(n => regs.some(r => r.no === n)), regs.map(r => r.no));
      let rows = 0;
      regs.forEach(r => {
        const a = api('registers.run', { id: r.id, from, to }, t);
        check(who + ': ' + r.no + ' ' + r.title + ' runs', a.ok && Array.isArray(a.data.rows) && Array.isArray(a.data.columns), a.errors || a);
        if (a.ok) rows += a.data.rows.length;
      });
      check(who + ': the registers found rows on drop4\'s data (' + rows + ')', rows > 0, rows);
      const g = api('registers.run', { id: 'output_gst', from, to }, t);
      check(who + ': 14.11 on drop4\'s data has bills and adds up to the books\' output tax', g.ok && g.data.rows.length > 0 && Math.abs(g.data.columns.filter(c => ['igst', 'cgst', 'sgst', 'cess'].indexOf(c.k) >= 0).reduce((s, c) => s + c.total, 0) -
        Store.find('fin.journal_tax_line', x => x.direction === 'output').reduce((s, x) => { const l = Store.get('fin.journal_line', x.journal_line_id) || {}; return s + Number(l.credit || 0) - Number(l.debit || 0); }, 0)) < 0.01, g.ok ? g.data.columns.map(c => c.k + '=' + c.total) : g);
    });
    console.log(fails ? fails + ' REPORT CHECKS FAILED' : 'REPORT CHECKS PASSED');
    if (fails) process.exitCode = 1;
  });
  require(path.join(__dirname, T));
  return;
}

const { check, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const B = require('./outgst.js')();
const { dt, sup, exec, accMgr, acct, cashier, today } = B;

// ---- Reports: the tile, the groups
const ui = uiBundle_('en'), uih = uiBundle_('hi'), uim = uiBundle_('ml');
check('the registers tile is called Reports, in three languages', ui.icons.registers.caption === 'Reports' && uih.icons.registers.caption === uih.text['app.reports'] && uih.text['app.reports'] !== 'Reports' && uim.icons.registers.caption === uim.text['app.reports'] && uim.text['app.reports'] !== 'Reports', [ui.icons.registers, uih.icons.registers, uim.icons.registers]);
const all = ok(api('registers.list', {}, dt), 'list').registers;
const GROUP = { '14': 'sales', '11': 'money', '12': 'checks', '10': 'checks' };
check('every register sits in a group: Sales 14.xx, Customers and money 11.xx, Checks 12.xx and the audit trail', all.length && all.every(r => r.group === GROUP[r.no.slice(0, 2)]), all.map(r => r.no + ':' + r.group));
check('Sales holds 14.01–14.05 and 14.11, in that order', all.filter(r => r.group === 'sales').map(r => r.no).join() === '14.01,14.02,14.03,14.04,14.05,14.11', all.filter(r => r.group === 'sales').map(r => r.no));
check('Customers and money holds 11.01–11.05', all.filter(r => r.group === 'money').map(r => r.no).join() === '11.01,11.02,11.03,11.04,11.05');
check('Checks holds the related-party register 12.02 (sales side)', all.some(r => r.no === '12.02' && r.id === 'related' && r.group === 'checks'));
check('no purchase or stock register here (10.01–10.30, 13.xx)', !all.some(r => /^13\./.test(r.no) || (/^10\./.test(r.no) && r.no !== '10.13')));
const def = id => all.find(r => r.id === id) || {};
check('the filters each report offers', JSON.stringify(def('output_gst').filters) === '["from","to","customer"]' && JSON.stringify(def('orders').filters) === '["from","to","customer","status"]' && JSON.stringify(def('sales').filters) === '["from","to","customer"]' &&
  JSON.stringify(def('receipts').filters) === '["from","to","customer","way"]' && JSON.stringify(def('by_customer').filters) === '["from","to"]' && JSON.stringify(def('by_item').filters) === '["from","to"]', all.filter(r => /^14/.test(r.no)).map(r => r.no + JSON.stringify(r.filters)));
check('the order statuses and the ways paid are offered as choices', (def('orders').choices || {}).status && def('orders').choices.status.indexOf('confirmed') >= 0 && (def('receipts').choices || {}).way && def('receipts').choices.way.join() === 'cash,cheque,neft_rtgs,upi,card', [def('orders').choices, def('receipts').choices]);

// ---- access: a counter cashier (no sales.invoice.view) does not see 14.11
const cl = ok(api('registers.list', {}, cashier), 'cashier list').registers;
check('the counter cashier does not see 14.11, 14.02, 14.04 or 14.05', !cl.some(r => ['output_gst', 'sales', 'by_customer', 'by_item'].indexOf(r.id) >= 0), cl.map(r => r.no));
check('the counter cashier sees 14.03 Receipts (fin.receipt.view)', cl.some(r => r.id === 'receipts'), cl.map(r => r.no));
const cr = api('registers.run', { id: 'output_gst' }, cashier);
check('the counter cashier cannot run 14.11', !cr.ok && cr.errors[0].code === 'no_access', cr);
check('the counter cashier sees the Reports tile', ok(api('me', {}, cashier), 'me').tiles.some(t => t.a === 'registers'));

// ---- 14.11 Output GST by bill, figures by hand
const run = (id, tok, extra) => ok(api('registers.run', Object.assign({ id, from: today, to: today }, extra || {}), tok || acct), id);
let r = run('output_gst');
const col = k => r.columns.find(c => c.k === k) || {};
check('14.11: the columns (no TCS column while TCS is not kept)', r.columns.map(c => c.label).join('|') === 'Date|Document|Customer|Customer GSTIN|Place of supply|GSTR-1 table|Taxable value|IGST|CGST|SGST|Cess', r.columns.map(c => c.label));
check('14.11: dates are dates, amounts money, the table a choice shown in words', col('date').kind === 'date' && ['taxable', 'igst', 'cgst', 'sgst', 'cess'].every(k => col(k).kind === 'money') && col('table').kind === 'status');
check('14.11: four rows: three bills and the credit note', r.rows.length === 4, r.rows.map(x => x.doc));
const by = s => r.rows.find(x => String(x.doc).indexOf(s) >= 0) || {};
const A = by(B.billA.no), Bb = by(B.billB.no), C = by(B.billC.no), N = by(B.cn.no);
check('bill A: ₹10,000, CGST ₹900, SGST ₹900, table 4A, GSTIN 32ABCDE1234F1Z5, Kerala', A.taxable === 10000 && A.cgst === 900 && A.sgst === 900 && A.igst === 0 && A.table === 'app.gstr1_4a' && A.gstin === '32ABCDE1234F1Z5' && /^32 Kerala/.test(A.pos) && A.customer === 'Sharma Traders' && /^Bill /.test(A.doc), A);
check('bill B to Karnataka: ₹5,000, IGST ₹900, table 4A, place of supply 29', Bb.taxable === 5000 && Bb.igst === 900 && Bb.cgst === 0 && Bb.sgst === 0 && Bb.table === 'app.gstr1_4a' && /^29 Karnataka/.test(Bb.pos), Bb);
check('bill C unregistered: ₹2,000, CGST ₹50, SGST ₹50, table 7, no GSTIN', C.taxable === 2000 && C.cgst === 50 && C.sgst === 50 && C.igst === 0 && C.table === 'app.gstr1_7' && C.gstin === '', C);
check('the credit note takes back: −₹1,000, CGST −₹90, SGST −₹90, table 9B', N.taxable === -1000 && N.cgst === -90 && N.sgst === -90 && N.igst === 0 && N.table === 'app.gstr1_9b' && /^Credit note /.test(N.doc), N);
check('totals by hand: taxable ₹16,000, IGST ₹900, CGST ₹860, SGST ₹860, cess nil', col('taxable').total === 16000 && col('igst').total === 900 && col('cgst').total === 860 && col('sgst').total === 860 && col('cess').total === 0, r.columns.map(c => c.k + '=' + c.total));
const sub = k => (r.subtotals || []).find(s => s.key === k) || { totals: {} };
check('totals per GSTR-1 table: 4A ₹15,000, 7 ₹2,000, 9B −₹1,000, in that order', (r.subtotals || []).map(s => s.key).join() === 'app.gstr1_4a,app.gstr1_7,app.gstr1_9b' && sub('app.gstr1_4a').totals.taxable === 15000 && sub('app.gstr1_7').totals.taxable === 2000 && sub('app.gstr1_9b').totals.taxable === -1000, r.subtotals);
check('table 4A tax: IGST ₹900, CGST ₹900, SGST ₹900; 9B CGST −₹90', sub('app.gstr1_4a').totals.igst === 900 && sub('app.gstr1_4a').totals.cgst === 900 && sub('app.gstr1_4a').totals.sgst === 900 && sub('app.gstr1_9b').totals.cgst === -90, r.subtotals);
check('rows by date, then document', r.rows.every((x, i) => !i || new Date(r.rows[i - 1].date) <= new Date(x.date)));
check('the note says where the figures go in GSTR-1', /GSTR-1/.test(r.note) && /4A/.test(r.note) && /9B/.test(r.note), r.note);
check('the customer filter keeps one customer: bill C', run('output_gst', acct, { vendor: B.walk.partyId }).rows.map(x => x.doc).join() === by(B.billC.no).doc);
check('the Accounts manager and the Super admin see the same', run('output_gst', accMgr).rows.length === 4 && run('output_gst', sup).rows.length === 4);

// ---- TCS when kept: the column appears with TCS kept on
const co = Store.all('mdm.company')[0], tcsRow = Store.find('cfg.settings', s => s.key === 'tcs.enabled' && s.company_id === co.id)[0];
if (tcsRow) Store.apply('cfg.settings', [], [{ id: tcsRow.id, row: Object.assign({}, tcsRow, { value: 'yes' }) }]); else Tx._raw('cfg.settings', [{ id: Utilities.getUuid(), company_id: co.id, key: 'tcs.enabled', value: 'yes' }]);
Store.forget('cfg.settings'); Store._memo = {};
r = run('output_gst');
check('with TCS kept, a TCS column comes last (nil here)', r.columns[r.columns.length - 1].k === 'tcs' && r.columns[r.columns.length - 1].label === 'TCS' && col('tcs').kind === 'money' && col('tcs').total === 0, r.columns.map(c => c.label));
const tr = Store.find('cfg.settings', s => s.key === 'tcs.enabled' && s.company_id === co.id)[0];
Store.apply('cfg.settings', [], [{ id: tr.id, row: Object.assign({}, tr, { value: 'no' }) }]); Store.forget('cfg.settings'); Store._memo = {};
r = run('output_gst');
check('TCS off again: no TCS column', !r.columns.some(c => c.k === 'tcs'));

// ---- 14.04 and 14.05 on the same data
r = run('by_customer');
const cu = n => r.rows.find(x => x.customer === n) || {};
check('14.04: the columns', r.columns.map(c => c.label).join('|') === 'Customer|Billed less credit notes|Tax|Bills|Share %', r.columns.map(c => c.label));
check('14.04: the registered customer ₹14,000 (₹10,000 + ₹5,000 − ₹1,000) and the other ₹2,000', cu('Sharma Traders').value === 14000 && cu('Anil Kumar').value === 2000 && r.rows.length === 2, r.rows);
check('14.04: tax ₹2,520 and ₹100, bills 2 and 1, shares 87.5 % and 12.5 %', cu('Sharma Traders').tax === 2520 && cu('Anil Kumar').tax === 100 && cu('Sharma Traders').bills === 2 && cu('Anil Kumar').bills === 1 && cu('Sharma Traders').share === 87.5 && cu('Anil Kumar').share === 12.5, r.rows);
check('14.04: largest first; total ₹16,000', r.rows[0].customer === 'Sharma Traders' && r.columns.find(c => c.k === 'value').total === 16000);
r = run('by_item');
const it = n => r.rows.find(x => x.item === n) || {};
check('14.05: the columns', r.columns.map(c => c.label).join('|') === 'Item|Billed less credit notes|Quantity|Tax|Bills|Share %', r.columns.map(c => c.label));
check('14.05: Consulting ₹9,000 (the lower price takes no quantity back: 1), Design work ₹5,000, Printed manual ₹2,000', it('Consulting').value === 9000 && it('Consulting').qty === 1 && it('Design work').value === 5000 && it('Printed manual').value === 2000 && r.rows.length === 3, r.rows);
check('14.05: tax ₹1,620, ₹900, ₹100; shares 56.25 %, 31.25 %, 12.5 %', it('Consulting').tax === 1620 && it('Design work').tax === 900 && it('Printed manual').tax === 100 && it('Consulting').share === 56.25 && it('Design work').share === 31.25 && it('Printed manual').share === 12.5, r.rows);

// ---- 14.03 Receipts
r = run('receipts');
check('14.03: the columns', r.columns.map(c => c.label).join('|') === 'Receipt|Date|Customer|Way paid|Reference|Amount|TDS kept back|Set against', r.columns.map(c => c.label));
const R = r.rows[0] || {};
check('14.03: ₹11,800 received with ₹200 TDS kept back shows amount ₹11,600 and TDS ₹200, set against bill A', r.rows.length === 1 && R.amount === 11600 && R.tds === 200 && R.way === 'neft_rtgs' && R.ref === 'UTR778899' && R.against === B.billA.no && R.customer === 'Sharma Traders', R);
check('14.03: totals ₹11,600 and ₹200', r.columns.find(c => c.k === 'amount').total === 11600 && r.columns.find(c => c.k === 'tds').total === 200);
check('14.03: the way-paid filter: cash finds none, NEFT the one', run('receipts', acct, { way: 'cash' }).rows.length === 0 && run('receipts', acct, { way: 'neft_rtgs' }).rows.length === 1);
check('14.03: the counter cashier runs it', run('receipts', cashier).rows.length === 1);

// ---- 14.01 Order register and 14.02 Sales register
r = run('orders');
check('14.01: the columns', r.columns.map(c => c.label).join('|') === 'Order|Date|Customer|Salesperson|Value before tax|Tax|Total|Status|Delivered %', r.columns.map(c => c.label));
check('14.01: three orders by Asha, ₹17,000 before tax, ₹2,800 tax, ₹19,800, all billed and done', r.rows.length === 3 && r.rows.every(x => x.by === 'Asha Sales' && x.status === 'invoiced' && x.delivered === 100) && r.columns.find(c => c.k === 'value').total === 17000 && r.columns.find(c => c.k === 'tax').total === 2800 && r.columns.find(c => c.k === 'total').total === 19800, r.rows);
check('14.01: the status filter: draft finds none', run('orders', acct, { status: 'draft' }).rows.length === 0);
r = run('sales');
check('14.02: the columns', r.columns.map(c => c.label).join('|') === 'Bill|Date|Customer|Taxable value|Tax|Round off|Total|Due|Status', r.columns.map(c => c.label));
const sb = n => r.rows.find(x => x.no === n) || {};
check('14.02: bill A settled (₹0 due), bill B ₹4,720 due after the credit note\'s ₹1,180, bill C ₹2,100 due', sb(B.billA.no).due === 0 && sb(B.billA.no).status === 'settled' && sb(B.billB.no).due === 4720 && sb(B.billB.no).status === 'part_settled' && sb(B.billC.no).due === 2100 && sb(B.billC.no).status === 'open', r.rows);
check('14.02: totals taxable ₹17,000, tax ₹2,800, total ₹19,800, due ₹6,820', r.columns.find(c => c.k === 'taxable').total === 17000 && r.columns.find(c => c.k === 'tax').total === 2800 && r.columns.find(c => c.k === 'total').total === 19800 && r.columns.find(c => c.k === 'due').total === 6820, r.columns.map(c => c.k + '=' + c.total));

// ---- 12.02 related parties, the sales side: the registered customer is a sister concern
const lf = dtChoices_('mdm.group_entity', 'legal_form')[0];
ok(api('groups.save', { name: 'Sharma Traders', relation: 'sister_concern', legal_form: lf, common_control: 'Same family', party_id: B.reg.partyId }, dt), 'group entity');
r = run('related', dt);
check('12.02: its two bills, the credit note (minus) and the money received; no payments', r.rows.length === 4 && r.rows.filter(x => x.kind === 'Sale').map(x => x.amount).sort((a, b) => a - b).join() === '5900,11800' && r.rows.some(x => x.kind === 'Credit note' && x.amount === -1180) && r.rows.some(x => x.kind === 'Money received' && x.amount === 11600) && !r.rows.some(x => x.kind === 'Money paid'), r.rows);

// ---- the PDF of 14.11 shows the tables in words and the totals per table
const pdf = ok(api('registers.pdf', { id: 'output_gst', from: today, to: today }, acct), 'pdf');
const html = Buffer.from(pdf.dataUrl.split(',')[1], 'base64').toString('utf8');
check('the PDF has 14.11 with its totals, the tables in words and the totals per table', /OUTPUT GST BY BILL/i.test(html) && /16,000/.test(html) && /15,000/.test(html) && /4A B2B/.test(html) && /9B Credit/.test(html) && !/app\.gstr1/.test(html), html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 1500));

// ---- the same on drop4's data, in its own run
const cp = require('child_process').spawnSync(process.execPath, [__filename, 'drop4.js'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const out = (cp.stdout || '') + (cp.stderr || '');
out.split('\n').filter(l => /reports /.test(l)).forEach(l => console.log('  ' + l));
check('every register listed runs as the DigiTrans account and the client\'s Super admin on drop4\'s data', cp.status === 0 && /REPORT CHECKS PASSED/.test(out), out.split('\n').filter(l => /FAIL|Error/.test(l)).slice(0, 8));
done();
