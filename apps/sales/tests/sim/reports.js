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
const isoD = d => new Date(new Date(d).getTime() + 19800000).toISOString().slice(0, 10);

// ---- Reports: the tile, the groups
const ui = uiBundle_('en'), uih = uiBundle_('hi'), uim = uiBundle_('ml');
check('the registers tile is called Reports, in three languages', ui.icons.registers.caption === 'Reports' && uih.icons.registers.caption === uih.text['app.reports'] && uih.text['app.reports'] !== 'Reports' && uim.icons.registers.caption === uim.text['app.reports'] && uim.text['app.reports'] !== 'Reports', [ui.icons.registers, uih.icons.registers, uim.icons.registers]);
const all = ok(api('registers.list', {}, dt), 'list').registers;
const GROUP = { '14': 'sales', '11': 'money', '12': 'checks', '10': 'checks' };
check('every register sits in a group: Sales 14.xx, Customers and money 11.xx, Checks 12.xx and the audit trail', all.length && all.every(r => r.group === GROUP[r.no.slice(0, 2)]), all.map(r => r.no + ':' + r.group));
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

// ================= Task 8: 14.06–14.10, and fixes carried from Task 7
const { addUser, party, editParty } = require('./lib.js');
const D = require('./dues.js')(B);
const store = addUser(dt, 'Kumar Store', 'kumar@demo.in', ['STORE_MGR']);
const mgr = addUser(dt, 'Sunil Sales Manager', 'sunil@demo.in', ['SALES_MGR']);
const all8 = ok(api('registers.list', {}, dt), 'list 8').registers;
check('Sales holds 14.01–14.11, in order', all8.filter(r => r.group === 'sales').map(r => r.no).join() === '14.01,14.02,14.03,14.04,14.05,14.06,14.07,14.08,14.09,14.10,14.11', all8.filter(r => r.group === 'sales').map(r => r.no));
const def8 = id => all8.find(r => r.id === id) || {};
check('the filters of 14.06–14.10: as on and customer; from, to and salesperson; from and to; customer; from and to', JSON.stringify(def8('dues_age').filters) === '["to","customer"]' && JSON.stringify(def8('quotations').filters) === '["from","to","person"]' &&
  JSON.stringify(def8('leads').filters) === '["from","to"]' && JSON.stringify(def8('to_deliver').filters) === '["customer"]' && JSON.stringify(def8('counter').filters) === '["from","to"]', all8.filter(r => /^14\.(0[6-9]|10)/.test(r.no)).map(r => r.no + JSON.stringify(r.filters)));

// ---- each register is refused (not listed, not runnable) to a person without its right
[['dues_age', '14.06', store, 'the store manager (no fin.receipt.view)'], ['quotations', '14.07', cashier, 'the counter cashier (no sales.quotation.view)'], ['leads', '14.08', acct, 'the accountant (no sales.lead.view)'],
 ['to_deliver', '14.09', cashier, 'the counter cashier (neither sales.delivery.create nor sales.sales_order.view)'], ['counter', '14.10', exec, 'the sales executive (no sales.pos_session.view)']].forEach(([id, no, tok, who]) => {
  const l = ok(api('registers.list', {}, tok), 'list ' + who).registers, x = api('registers.run', { id }, tok), p = api('registers.pdf', { id }, tok);
  check(no + ' is not listed for ' + who + ', and running it or its PDF is refused', !l.some(r => r.id === id) && !x.ok && x.errors[0].code === 'no_access' && !p.ok && p.errors[0].code === 'no_access', [l.map(r => r.no), x.errors, p.errors]);
});
check('14.09 opens with either right: the store manager (sales.delivery.create) and the sales executive (sales.sales_order.view)', ok(api('registers.list', {}, store), 'l').registers.some(r => r.id === 'to_deliver') && ok(api('registers.list', {}, exec), 'l').registers.some(r => r.id === 'to_deliver'));
check('the store manager sees the Reports tile (14.01 and 14.09)', ok(api('me', {}, store), 'me').tiles.some(t => t.a === 'registers'));

// ---- 14.06 Customer dues by age, by hand (dues.js)
let r8 = run('dues_age', acct, { vendor: D.dues.partyId, to: today });
const c8 = k => r8.columns.find(c => c.k === k) || {};
check('14.06: the columns, the buckets of AGE_BUCKETS_', r8.columns.map(c => c.label).join('|') === 'Customer|Not yet due|1–30 days|31–60 days|61–90 days|91–180 days|Over 180 days|On account|Total|Most days late', r8.columns.map(c => c.label));
let d8 = r8.rows[0] || {};
check('14.06 as on today: 1–30 ₹500 (₹1,000 less ₹500 received), 31–60 ₹2,000, 91–180 ₹3,000, total ₹5,500', r8.rows.length === 1 && d8.customer === 'Varghese Dues' && d8.nd === 0 && d8.b30 === 500 && d8.b60 === 2000 && d8.b90 === 0 && d8.b180 === 3000 && d8.bx === 0 && d8.onAccount === 0 && d8.total === 5500 && d8.oldest === 100, d8);
check('14.06: the totals ₹500, ₹2,000, ₹3,000, ₹5,500; the period is the one day', c8('b30').total === 500 && c8('b60').total === 2000 && c8('b180').total === 3000 && c8('total').total === 5500 && isoD(r8.from) === today && isoD(r8.to) === today, [r8.columns.map(c => c.k + '=' + c.total), r8.from, r8.to]);
r8 = run('dues_age', acct, { vendor: D.dues.partyId, from: D.yesterday, to: D.yesterday }); d8 = r8.rows[0] || {};
check('14.06 as on yesterday, before the ₹500 came (past balances from the allocations): 1–30 ₹1,000, total ₹6,000', d8.b30 === 1000 && d8.b60 === 2000 && d8.b180 === 3000 && d8.total === 6000, d8);
r8 = run('dues_age', acct, { to: today });
const ag = dtAgeing_(dtDay_(), '');
check('14.06 without a customer is the Statements and ageing screen\'s figures, customer by customer', r8.rows.length === ag.rows.length && ag.rows.every(a => { const x = r8.rows.find(y => y.customer === a.name) || {}; return x.total === a.total && x.b30 === (a.buckets['1-30'] || 0) && x.nd === (a.buckets.not_due || 0); }) && r8.columns.find(c => c.k === 'total').total === ag.totals.total, [r8.rows, ag.rows]);
check('Statements and ageing gives the same buckets for the customer (one ageing, two screens)', (() => { const a = ok(api('statements.ageing', { asOn: today }, accMgr), 'ageing').rows.find(x => x.partyId === D.dues.partyId) || {}; return a.buckets['1-30'] === 500 && a.buckets['31-60'] === 2000 && a.buckets['91-180'] === 3000 && a.total === 5500; })());

// ---- 14.07 Quotations and conversion: three quotations by Asha, one ordered
const Q8 = o => Object.assign({ customerId: B.walk.id, lines: [{ item_id: B.consult.id, qty: 1 }], valid_until: new Date(Date.now() + 19800000 + 10 * 864e5).toISOString().slice(0, 10), ready: true }, o);
const q1 = ok(api('cq.save', Q8(), exec), 'q1').quote, q2 = ok(api('cq.save', Q8({ lines: [{ item_id: B.design.id, qty: 1 }, { item_id: B.manual.id, qty: 1, optional: true }] }), exec), 'q2').quote, q3 = ok(api('cq.save', Q8({ lines: [{ item_id: B.manual.id, qty: 2 }] }), exec), 'q3').quote;
const o8 = ok(api('cq.order', { id: q1.id, version: ok(api('cq.get', { id: q1.id }, exec), 'g').quote.version }, exec), 'order from q1');
r8 = run('quotations', acct);
check('14.07: the columns', r8.columns.map(c => c.label).join('|') === 'Quotation|Date|Customer or lead|Salesperson|Value before tax|Total|Status|Ordered', r8.columns.map(c => c.label));
const qr = n => r8.rows.find(x => x.no === n) || {};
check('14.07: three quotations by Asha; the first ordered, the others not', r8.rows.length === 3 && r8.rows.every(x => x.by === 'Asha Sales' && x.customer === 'Anil Kumar') && qr(q1.no).ordered === 'yes' && qr(q1.no).status === 'ordered' && qr(q2.no).ordered === 'no' && qr(q3.no).ordered === 'no', r8.rows);
check('14.07: the optional item is left out of the value, as on the quotation: ₹5,000 (not ₹7,000), total ₹5,900', qr(q2.no).value === 5000 && qr(q2.no).total === 5900 && qr(q2.no).value === q2.taxable, [qr(q2.no), q2.taxable]);
check('14.07: values ₹10,000, ₹5,000, ₹4,000; total ₹19,000', qr(q1.no).value === 10000 && qr(q3.no).value === 4000 && r8.columns.find(c => c.k === 'value').total === 19000, r8.rows);
const sq = (r8.subtotals || [])[0] || { totals: {} };
check('14.07: Asha\'s conversion 1 of 3, 33.3 %, in her totals row (named for her) and the note', r8.subtotals.length === 1 && sq.key === 'Asha Sales' && sq.label === 'Asha Sales' && sq.totals.ordered === '1 of 3 · 33.3 %' && sq.totals.value === 19000 && r8.conversion === 33.3 && /1 of 3 \(33\.3 %\)/.test(r8.note), [r8.subtotals, r8.note]);
const ashaId = Store.find('mdm.user', u => u.login === 'asha@demo.in')[0].id, l8 = ok(api('registers.list', {}, acct), 'l').people;
check('14.07: Asha is offered as a salesperson; the filter keeps hers; another person has none', l8.some(p => p.id === ashaId && p.name === 'Asha Sales') && run('quotations', acct, { person: ashaId }).rows.length === 3 && run('quotations', acct, { person: 'nobody' }).rows.length === 0, l8);
const rv = ok(api('cq.send', { id: q3.id, version: ok(api('cq.get', { id: q3.id }, exec), 'g').quote.version, how: 'print' }, exec), 'send q3');
ok(api('cq.revise', { id: q3.id, version: rv.quote.version }, exec), 'revise q3');
r8 = run('quotations', acct);
check('14.07: a revised quotation is left out and its revision counts in its place (still 3, 1 ordered)', r8.rows.length === 3 && r8.rows.some(x => x.no === q3.no + '-R1') && !r8.rows.some(x => x.no === q3.no) && r8.conversion === 33.3, r8.rows.map(x => x.no));

// ---- 14.08 Leads by stage and source: two leads from Walk-in, one won
const L8 = o => Object.assign({ phone: '', country: 'IN', state: '32', city: 'Kochi', source: 'walk_in', priority: 'warm', interest: 'Training' }, o);
const la = ok(api('crm.leadSave', L8({ name: 'Joseph Walk-in', phone: '9846011111', value: '50,000' }), exec), 'lead a').lead;
ok(api('crm.leadSave', L8({ name: 'Mary Walk-in', phone: '9846022222', value: '20,000' }), exec), 'lead b');
ok(api('crm.link', { id: la.id, version: la.version, partyId: B.walk.partyId }, exec), 'link');
ok(api('crm.stage', { id: la.id, stage: 'won' }, exec), 'won');
ok(api('crm.leadSave', L8({ name: 'Phone enquiry', phone: '9846033333', source: 'phone', value: '9,000' }), sup), 'the Super admin\'s own lead');
r8 = run('leads', exec);
check('14.08: the columns; no total of all rows (the two groups count the same leads)', r8.columns.map(c => c.label).join('|') === 'Stage or how they came|Leads|Won|Expected value|Value won' && r8.columns.every(c => c.total === undefined), r8.columns);
const lr = (by, w) => r8.rows.find(x => x.by === by && x.what === w) || {};
check('14.08 for Asha (she sees her own two): by source Walk-in 2 leads, 1 won, ₹70,000 expected', lr('app.lead_by_source', 'walk_in').leads === 2 && lr('app.lead_by_source', 'walk_in').won === 1 && lr('app.lead_by_source', 'walk_in').value === 70000 && !r8.rows.some(x => x.what === 'phone'), r8.rows);
check('14.08: by stage New 1 (₹20,000) and Won 1 (₹50,000)', lr('app.lead_by_stage', 'new').leads === 1 && lr('app.lead_by_stage', 'new').value === 20000 && lr('app.lead_by_stage', 'won').leads === 1 && lr('app.lead_by_stage', 'won').won === 1 && r8.rows.filter(x => x.by === 'app.lead_by_stage').length === 2, r8.rows);
const ls8 = k => (r8.subtotals || []).find(s => s.key === k) || { totals: {} };
check('14.08: each group\'s total is the period\'s: 2 leads, 1 won, ₹70,000', ['app.lead_by_stage', 'app.lead_by_source'].every(k => ls8(k).totals.leads === 2 && ls8(k).totals.won === 1 && ls8(k).totals.value === 70000), r8.subtotals);
check('14.08: the stage column shows codes by status.<code> first (pre), so New is the lead stage, not the tax regime', r8.columns[0].kind === 'status' && r8.columns[0].pre === 'status' && uiBundle_('en').text['status.new'] === 'New');
r8 = run('leads', sup);
check('14.08 for the Super admin (sees every lead): 3 leads, Phone 1 with ₹9,000', ls8('app.lead_by_source').totals.leads === 3 && lr('app.lead_by_source', 'phone').leads === 1 && lr('app.lead_by_source', 'phone').value === 9000, r8.rows);

// ---- 14.09 Deliveries pending: an order of 10 with 4 delivered shows 6 pending
const g18b = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
let rack = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18b, name: 'Steel rack', hsn_sac: '7326', rate: 1000 }, dt), 'rack').item; ok(api('items.verifyTax', { id: rack.id, version: rack.version }, acct), 'v');
ok(api('items.opening', { id: rack.id, qty: 50, unit_cost: 600 }, store), 'opening');
const promised = new Date(Date.now() + 19800000 - 5 * 864e5).toISOString().slice(0, 10);
const so8 = ok(api('orders.save', { customerId: B.walk.id, lines: [{ item_id: rack.id, qty: 10, promised_date: promised }], confirm: true }, exec), 'order of 10').order;
ok(api('deliveries.create', { orderId: so8.id, lines: [{ soLineId: so8.lines[0].id, qty: 4 }] }, store), 'deliver 4');
r8 = run('to_deliver', store);
check('14.09: the columns', r8.columns.map(c => c.label).join('|') === 'Order|Order date|Customer|Item|Ordered|Delivered|Still to send|Unit|Promised by|Days since promised', r8.columns.map(c => c.label));
const pd = r8.rows.find(x => x.no === so8.no) || {};
check('14.09: the order of 10 with 4 delivered shows 6 still to send, promised 5 days ago', r8.rows.length === 1 && pd.qty === 10 && pd.delivered === 4 && pd.pending === 6 && pd.item === 'Steel rack' && pd.customer === 'Anil Kumar' && pd.late === 5 && pd.uom === 'NOS', r8.rows);
check('14.09: services (billed, never delivered) are not listed; the customer filter keeps or leaves it', !r8.rows.some(x => x.item === 'Consulting') && run('to_deliver', exec, { vendor: B.walk.partyId }).rows.length === 1 && run('to_deliver', exec, { vendor: B.reg.partyId }).rows.length === 0);

// ---- 14.10 Counter sales by day: cash ₹2,360 and UPI ₹1,180
ok(api('modules.apply', { changes: [{ code: 'POS', on: true }] }, dt), 'POS on');
ok(api('pos.setup', { customerId: B.walk.id, locationId: ok(api('pos.home', { setup: true }, mgr), 'h').placeId }, mgr), 'counter set up');
ok(api('pos.open', { float: 500 }, cashier), 'counter open');
ok(api('pos.sell', { token: 't8a', lines: [{ item_id: rack.id, qty: 2 }], payments: [{ mode: 'cash', amount: 2360 }] }, cashier), 'cash sale');
ok(api('pos.sell', { token: 't8b', lines: [{ item_id: rack.id, qty: 1 }], payments: [{ mode: 'upi', amount: 1180, ref: 'UPI8899' }] }, cashier), 'UPI sale');
const ses = ok(api('pos.home', {}, cashier), 'h').session;
ok(api('pos.close', { version: ses.version, counted: 2850, note: 'Ten rupees short' }, cashier), 'close: ₹10 short (₹2,860 expected)');
r8 = run('counter', cashier);
check('14.10: the columns', r8.columns.map(c => c.label).join('|') === 'Day|Bills|Cash|Card|UPI|On credit|Total|Cash short or over', r8.columns.map(c => c.label));
const cd = r8.rows[0] || {};
check('14.10 for the day: 2 bills, cash ₹2,360, UPI ₹1,180, card and credit nil, total ₹3,540, ₹10 short', r8.rows.length === 1 && cd.bills === 2 && cd.cash === 2360 && cd.upi === 1180 && cd.card === 0 && cd.credit === 0 && cd.total === 3540 && cd.diff === -10 && isoD(cd.date) === today, cd);
check('14.10: the totals row counts the bills (2) and adds the money', r8.columns.find(c => c.k === 'bills').total === 2 && r8.columns.find(c => c.k === 'total').total === 3540 && r8.columns.find(c => c.k === 'diff').total === -10, r8.columns.map(c => c.k + '=' + c.total));
check('14.10: the Super admin (sets up the counter) sees the cashier\'s day; the accountant, who does not, sees only her own sessions: none', run('counter', sup).rows.length === 1 && run('counter', acct).rows.length === 0);

// ---- carried: 14.11 puts a nil rated or exempt line in table 8 (taxable only), out of 4A, 5, 7 and 9B
const nair = (() => { const x = ok(api('parties.save', party({ name: 'Nair Stores', phone: '9847077777', party_type: 'individual', segment: 'retailer' }), exec), 'nair').party; ok(editParty(accMgr, x.id, b => Object.assign(b.customer, { credit_limit: 500000, credit_status: 'open' })), 'credit'); return { partyId: x.id, id: Store.find('mdm.customer', c => c.party_id === x.id)[0].id }; })();
const soN = ok(api('orders.save', { customerId: nair.id, lines: [{ item_id: B.manual.id, qty: 1 }, { item_id: D.training.id, qty: 1 }], confirm: true }, exec), 'mixed order').order;
const billN = ok(api('invoices.create', { orderId: soN.id }, dt), 'mixed bill');
r8 = run('output_gst', acct, { vendor: nair.partyId });
const tN = r8.rows.find(x => x.table === 'app.gstr1_7') || {}, nN = r8.rows.find(x => x.table === 'app.gstr1_8') || {};
check('14.11: the bill with a 5 % line (₹2,000) and a nil line (₹1,000) is two rows: table 7 ₹2,000 with CGST ₹50 and SGST ₹50, and 8 Nil ₹1,000 with no tax', r8.rows.length === 2 && tN.taxable === 2000 && tN.cgst === 50 && tN.sgst === 50 && nN.taxable === 1000 && nN.igst === 0 && nN.cgst === 0 && nN.sgst === 0 && nN.cess === 0 && /nil rated or exempt/.test(nN.doc) && nN.doc.indexOf(billN.no) >= 0, r8.rows);
check('14.11: totals per table 7 ₹2,000 and 8 ₹1,000, in the order 7, 8', (r8.subtotals || []).map(s => s.key).join() === 'app.gstr1_7,app.gstr1_8' && r8.subtotals[0].totals.taxable === 2000 && r8.subtotals[1].totals.taxable === 1000, r8.subtotals);
r8 = run('output_gst', acct);
const byDoc = s => r8.rows.find(x => String(x.doc).indexOf(s) >= 0 && x.table !== 'app.gstr1_8') || {};
check('14.11: the hand figures of the first bills still hold (A ₹10,000 4A, B ₹5,000 4A, C ₹2,000 7, the credit note −₹1,000 9B)', byDoc(B.billA.no).taxable === 10000 && byDoc(B.billA.no).table === 'app.gstr1_4a' && byDoc(B.billB.no).igst === 900 && byDoc(B.billC.no).taxable === 2000 && byDoc(B.billC.no).table === 'app.gstr1_7' && byDoc(B.cn.no).taxable === -1000 && byDoc(B.cn.no).table === 'app.gstr1_9b');
check('14.11: the three nil bills of the dues customer are table 8 alone (₹6,000), and 8 holds ₹7,000 in all; 4A still ₹15,000, 9B −₹1,000; 7 ₹7,000 (bill C ₹2,000, the mixed bill\'s 5 % line ₹2,000 and the two counter bills ₹3,000)', (() => { const s = k => ((r8.subtotals || []).find(g => g.key === k) || { totals: {} }).totals.taxable; return r8.rows.filter(x => x.customer === 'Varghese Dues').every(x => x.table === 'app.gstr1_8') && r8.rows.filter(x => x.customer === 'Varghese Dues').length === 3 && s('app.gstr1_8') === 7000 && s('app.gstr1_4a') === 15000 && s('app.gstr1_9b') === -1000 && s('app.gstr1_7') === 7000; })(), r8.subtotals);
check('the caption of table 8 in three languages', uiBundle_('en').text['app.gstr1_8'] === '8 Nil rated and exempt' && uiBundle_('hi').text['app.gstr1_8'] && uiBundle_('ml').text['app.gstr1_8'] && uiBundle_('ml').text['app.gstr1_8'] !== '8 Nil rated and exempt');

// ---- carried: 14.01 leaves out cancelled orders and drafts unless the status filter picks them
const dr8 = ok(api('orders.save', { customerId: B.walk.id, lines: [{ item_id: B.manual.id, qty: 1 }] }, exec), 'draft order').order;
const cc8 = ok(api('orders.save', { customerId: B.walk.id, lines: [{ item_id: B.manual.id, qty: 3 }], confirm: true }, exec), 'to cancel').order;
ok(api('orders.cancel', { id: cc8.id, version: Store.get('sales.sales_order', cc8.id).version, reason: 'Customer changed mind' }, mgr), 'cancel');
r8 = run('orders', acct);
check('14.01: no cancelled order or draft in the rows or the totals when no status is picked', !r8.rows.some(x => x.no === dr8.no || x.no === cc8.no) && !r8.rows.some(x => x.status === 'cancelled' || x.status === 'draft'), r8.rows.map(x => x.no + ':' + x.status));
check('14.01: the cancelled order shows when Cancelled is picked, the drafts when Draft is (this one and the draft order 14.07\'s quotation made)', run('orders', acct, { status: 'cancelled' }).rows.map(x => x.no).join() === cc8.no && run('orders', acct, { status: 'draft' }).rows.map(x => x.no).sort().join() === [dr8.no, Store.get('sales.sales_order', o8.orderId).so_no].sort().join(), [run('orders', acct, { status: 'cancelled' }).rows.map(x => x.no + ':' + x.status), run('orders', acct, { status: 'draft' }).rows.map(x => x.no + ':' + x.status), dr8.no, cc8.no, Store.get('sales.sales_order', dr8.id).status]);

// ---- carried: 11.05 shows the decision in words through the status kind, and never a return to the supplier
const cnl = Store.find('sales.credit_note_line', l => l.credit_note_id === B.cn.id)[0] || {};
Tx._raw('sales.return_disposition', [
  { id: Utilities.getUuid(), company_id: Store.all('mdm.company')[0].id, credit_note_id: B.cn.id, credit_note_line_id: cnl.id || '', item_id: B.consult.id, action: 'restock', qty: 1, value: 600, loss_value: 0, decided_by: Store.find('mdm.user', u => u.login === 'meera@demo.in')[0].id, decided_at: new Date(), status: 'done' },
  { id: Utilities.getUuid(), company_id: Store.all('mdm.company')[0].id, credit_note_id: B.cn.id, credit_note_line_id: cnl.id || '', item_id: B.consult.id, action: 'return_to_vendor', qty: 1, value: 600, loss_value: 0, decided_by: Store.find('mdm.user', u => u.login === 'meera@demo.in')[0].id, decided_at: new Date(), status: 'done' }]);
Store.forget('sales.return_disposition'); Store._memo = {};
r8 = run('dispositions', dt);
const ac8 = r8.columns.find(c => c.k === 'action') || {};
check('11.05: the decision is a code shown in words (status kind): restock reads "Back to the store", not "restock"', ac8.kind === 'status' && r8.rows.length === 1 && r8.rows[0].action === 'restock' && uiBundle_('en').text['opt.restock'] === 'Back to the store', [ac8, r8.rows]);
check('11.05 never shows a return to the supplier, and the decision screen never offers one', !r8.rows.some(x => /return.?to.?vendor|supplier/i.test(String(x.action))) && ok(api('dispose.pending', {}, dt), 'pending').actions.indexOf('return_to_vendor') < 0 && ok(api('dispose.pending', {}, dt), 'pending').actions.indexOf('restock') >= 0, ok(api('dispose.pending', {}, dt), 'p').actions);
const pdf11 = Buffer.from(ok(api('registers.pdf', { id: 'dispositions', from: today, to: today }, dt), 'pdf').dataUrl.split(',')[1], 'base64').toString('utf8');
check('11.05 PDF: the decision in words, no supplier', !/restock</.test(pdf11) && !/vendor|supplier/i.test(pdf11.replace(/<[^>]+>/g, ' ')), pdf11.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 800));
// Task 9: the PDF reads a code by the same caption as the screen, Excel and CSV (opt.restock "Back to the store"), never the code in sentence case
check('11.05 PDF: the decision reads as on the screen ("Back to the store", not "Restock")', pdf11.indexOf('>Back to the store<') >= 0 && !/>Restock</.test(pdf11), pdf11.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 800));

// ---- the same on drop4's data, in its own run
const cp = require('child_process').spawnSync(process.execPath, [__filename, 'drop4.js'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const out = (cp.stdout || '') + (cp.stderr || '');
out.split('\n').filter(l => /reports /.test(l)).forEach(l => console.log('  ' + l));
check('every register listed runs as the DigiTrans account and the client\'s Super admin on drop4\'s data', cp.status === 0 && /REPORT CHECKS PASSED/.test(out), out.split('\n').filter(l => /FAIL|Error/.test(l)).slice(0, 8));
done();
