// Sales app (Task 7) in the real page, on a phone: the Accounts manager opens Reports (Sales, Customers and money, Checks), runs
// 14.11 Output GST by bill, downloads Excel and the file is read back with SheetJS: dates are dates, amounts are numbers, the
// GSTR-1 table shows in words, and the totals rows (per table, then the total) match the figures by hand. The CSV ends with the
// same totals. Task 8: 14.06 Customer dues by age for one customer, as on today, downloaded to Excel and read back: the buckets
// by hand (1–30 ₹500, 31–60 ₹2,000, 91–180 ₹3,000, total ₹5,500). Then the same screen in Malayalam.
// Needs an xlsx@0.18.5 package: XLSX_LIB, else the sibling digitrans-purchase's node_modules/xlsx.
const fs = require('fs'), path = require('path');
const LIBS = [process.env.XLSX_LIB, path.join(__dirname, '../../../../../../../digitrans-purchase/node_modules/xlsx'), 'C:/Users/Leejoe/.claude/digitrans-purchase/node_modules/xlsx', path.join(__dirname, '../../../../xlsxlib/node_modules/xlsx')].filter(Boolean);
const XLSX_LIB = LIBS.find(p => fs.existsSync(path.join(p, 'dist/xlsx.full.min.js')));
if (!XLSX_LIB) { console.log('FAIL no xlsx@0.18.5 package: set XLSX_LIB'); console.log('UI FAILED'); process.exit(1); }
const XLSX = require(XLSX_LIB);
const uikit = require('./uikit.js');
const B = require('./outgst.js')();
(async () => {
  const k = await uikit('reports');
  const { p, wait, expect } = k;
  await p.route('**/xlsx.full.min.js', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(XLSX_LIB, 'dist/xlsx.full.min.js'), 'utf8') }));
  const clearToasts = () => p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; });
  const pin = '583920';
  const made = api('users.save', { name: 'Asha Accounts', login: 'ashaacc@demo.in', roles: ['ACC_MGR'] }, B.dt); if (!made.ok) throw new Error(JSON.stringify(made));
  const login = 'ashaacc@demo.in', ch = api('auth.signIn', { login, secret: made.data.tempPin }); api('auth.changeSecret', { secret: pin, confirm: pin }, ch.data.token);
  await k.signIn(login, pin);

  // ---- Reports, grouped
  await p.evaluate(() => go('home', true)); await wait(600);
  const tileSel = '.tile:has(span:text-is("Reports")), #side .sl:has(span:text-is("Reports"))';
  expect('the tile says Reports', await p.$(tileSel) !== null);
  await clearToasts();
  await p.click(tileSel); await wait(1200);
  const t1 = await p.textContent('body');
  expect('Reports opens with the Sales, Customers and money and Checks groups', t1.includes('Reports') && t1.includes('Sales') && t1.includes('Customers and money') && t1.includes('Checks'), t1.slice(0, 400));
  expect('14.11 and 14.01–14.05 under Sales, 11.05 under Customers and money, 12.02 under Checks', ['14.01 Order register', '14.02 Sales register', '14.03 Receipts', '14.04 Sales by customer', '14.05 Sales by item', '14.11 Output GST by bill'].every(x => t1.includes(x)) &&
    t1.indexOf('14.11') < t1.indexOf('Customers and money') && t1.indexOf('11.05') > t1.indexOf('Customers and money') && t1.indexOf('12.02') > t1.indexOf('Checks') && !/\b13\.\d\d\b/.test(t1));
  expect('Reports fits a phone', await k.fits());
  await k.shot('1-reports');

  // ---- 14.11
  await clearToasts();
  await p.click('main button:has-text("14.11 Output GST by bill")'); await wait(1300);
  const t2 = await k.text();
  expect('14.11 shows the three bills, the credit note and the totals', [B.billA.no, B.billB.no, B.billC.no, B.cn.no].every(x => t2.includes(x)) && t2.includes('16,000') && t2.includes('860') && t2.includes('15,000'), t2.slice(0, 600));
  expect('the GSTR-1 table shows in words, with a total per table', t2.includes('4A B2B (registered)') && t2.includes('7 B2C (others)') && t2.includes('9B Credit notes') && t2.includes('Total 4A B2B (registered)') && !t2.includes('app.gstr1'), t2.slice(0, 900));
  expect('the customer filter is offered, with From and To', await p.isVisible('#rf_v') && await p.isVisible('#rf_from') && await p.isVisible('#rf_to'));
  expect('the page fits a phone (the table scrolls inside its card)', await k.fits());
  await k.shot('2-output-gst');

  // ---- Download › Excel, read back
  await clearToasts();
  await p.click('main button:has-text("Download")'); await wait(300);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has-text("Excel")')]);
  const file = path.join(require('os').tmpdir(), 'dt-sales-reports-14.11.xlsx'); await dl.saveAs(file);
  const wb = XLSX.readFile(file, { cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true });
  const head = aoa[0], ci = l => head.indexOf(l), body = aoa.slice(1).filter(r => r[0] instanceof Date), foot = aoa.slice(1 + body.length), total = foot[foot.length - 1] || [];
  expect('the file is named for 14.11', /^14\.11 Output GST by bill-\d{4}-\d\d-\d\d\.xlsx$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  expect('the headings are the report\'s', head.join('|') === 'Date|Document|Customer|Customer GSTIN|Place of supply|GSTR-1 table|Taxable value|IGST|CGST|SGST|Cess', head);
  expect('four rows, then a total per GSTR-1 table and the total', body.length === 4 && foot.length === 4 && foot.map(r => r[0]).join('|') === 'Total 4A B2B (registered)|Total 7 B2C (others)|Total 9B Credit notes|Total', [body.length, foot.map(r => r[0])]);
  expect('dates are dates (date cells shown dd-mm-yyyy)', body.every(r => r[ci('Date')] instanceof Date) && /^\d\d-\d\d-\d{4}$/.test(ws.A2.w), [body.map(r => r[0]), ws.A2]);
  expect('amounts are numbers', body.every(r => ['Taxable value', 'IGST', 'CGST', 'SGST', 'Cess'].every(l => typeof r[ci(l)] === 'number')), body);
  expect('the GSTR-1 table shows in words', body.map(r => r[ci('GSTR-1 table')]).sort().join('|') === '4A B2B (registered)|4A B2B (registered)|7 B2C (others)|9B Credit notes', body.map(r => r[ci('GSTR-1 table')]));
  expect('the totals row matches by hand: ₹16,000, IGST ₹900, CGST ₹860, SGST ₹860, cess nil', total[ci('Taxable value')] === 16000 && total[ci('IGST')] === 900 && total[ci('CGST')] === 860 && total[ci('SGST')] === 860 && total[ci('Cess')] === 0, total);
  const sum = (rs, l) => Math.round(rs.reduce((s, r) => s + (Number(r[ci(l)]) || 0), 0) * 100) / 100;
  expect('the totals row is the sum of the rows', ['Taxable value', 'IGST', 'CGST', 'SGST', 'Cess'].every(l => sum(body, l) === (total[ci(l)] || 0)), total);
  expect('the totals per table: 4A ₹15,000, 7 ₹2,000, 9B −₹1,000 (CGST −₹90), and they add up to the total', foot[0][ci('Taxable value')] === 15000 && foot[1][ci('Taxable value')] === 2000 && foot[2][ci('Taxable value')] === -1000 && foot[2][ci('CGST')] === -90 &&
    ['Taxable value', 'IGST', 'CGST', 'SGST'].every(l => sum(foot.slice(0, 3), l) === total[ci(l)]), foot);
  const cn = body.find(r => String(r[ci('Document')]).indexOf(B.cn.no) >= 0) || [];
  expect('the credit note is a minus figure', cn[ci('Taxable value')] === -1000 && cn[ci('CGST')] === -90 && cn[ci('SGST')] === -90, cn);

  // ---- CSV has the totals rows too; the menu still has PDF
  await clearToasts();
  await p.click('main button:has-text("Download")'); await wait(300);
  expect('the menu offers Excel, PDF and CSV', await p.isVisible('#exm_reg button:has-text("PDF")') && await p.isVisible('#exm_reg button:has-text("CSV")'));
  const [dc] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has-text("CSV")')]);
  const csv = fs.readFileSync(await dc.path(), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const cs = l => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x => x.replace(/^"|"$/g, '')), ch0 = cs(csv[0]), last = cs(csv[csv.length - 1]);
  expect('the CSV ends with the totals row: ₹16,000, CGST ₹860', csv.length === 9 && last[0] === 'Total' && Number(last[ch0.indexOf('Taxable value')]) === 16000 && Number(last[ch0.indexOf('CGST')]) === 860, [csv[0], csv.slice(-4)]);
  expect('the CSV has the totals per table before it, the table in words', cs(csv[5])[0] === 'Total 4A B2B (registered)' && Number(cs(csv[5])[ch0.indexOf('Taxable value')]) === 15000 && csv.slice(1, 5).some(l => l.includes('9B Credit notes')), csv.slice(1));

  // ---- Task 8: 14.06 Customer dues by age, one customer, Excel read back (its books made only now, after 14.11's figures)
  const D = require('./dues.js')(B);   // bills 10, 40 and 100 days past due
  await clearToasts();
  await p.evaluate(() => go('registers')); await wait(1200);
  const t4 = await p.textContent('body');
  expect('Sales lists 14.06–14.10 too', ['14.06 Customer dues by age', '14.07 Quotations and conversion', '14.09 Deliveries pending', '14.10 Counter sales by day'].every(x => t4.includes(x)) && !t4.includes('14.08 Leads'), t4.slice(0, 600));
  await p.click('main button:has-text("14.06 Customer dues by age")'); await wait(1300);
  expect('14.06 asks As on and the customer, no From', await p.isVisible('#rf_to') && await p.isVisible('#rf_v') && !(await p.$('#rf_from')) && (await k.text()).includes('As on'));
  await p.selectOption('#rf_v', D.dues.partyId); await clearToasts();
  await p.click('main button:has-text("Find")'); await wait(1300);
  const t5 = await k.text();
  expect('14.06 shows one row, the customer with ₹500, ₹2,000 and ₹3,000, total ₹5,500', t5.includes('Varghese Dues') && t5.includes('5,500') && t5.includes('2,000') && t5.includes('3,000') && t5.includes(' · 1 · '), t5.slice(0, 1500));
  expect('14.06 fits a phone', await k.fits());
  await k.shot('4-dues');
  await p.click('main button:has-text("Download")'); await wait(300);
  const [d6] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has-text("Excel")')]);
  const f6 = path.join(require('os').tmpdir(), 'dt-sales-reports-14.06.xlsx'); await d6.saveAs(f6);
  const a6 = XLSX.utils.sheet_to_json(XLSX.readFile(f6).Sheets[XLSX.readFile(f6).SheetNames[0]], { header: 1, raw: true }), h6 = a6[0], i6 = l => h6.indexOf(l);
  expect('the 14.06 file is named for it', /^14\.06 Customer dues by age-\d{4}-\d\d-\d\d\.xlsx$/.test(d6.suggestedFilename()), d6.suggestedFilename());
  expect('the 14.06 headings are the buckets', h6.join('|') === 'Customer|Not yet due|1–30 days|31–60 days|61–90 days|91–180 days|Over 180 days|On account|Total|Most days late', h6);
  const row6 = a6[1] || [], tot6 = a6[a6.length - 1] || [];
  expect('the customer\'s row by hand, as numbers: 0, 500, 2,000, 0, 3,000, 0, 0, 5,500, 100 days', a6.length === 3 && row6[0] === 'Varghese Dues' && ['Not yet due', '1–30 days', '31–60 days', '61–90 days', '91–180 days', 'Over 180 days', 'On account', 'Total', 'Most days late'].map(l => row6[i6(l)]).join() === '0,500,2000,0,3000,0,0,5500,100', a6);
  expect('the totals row: Total, ₹500, ₹2,000, ₹3,000, ₹5,500', tot6[0] === 'Total' && tot6[i6('1–30 days')] === 500 && tot6[i6('31–60 days')] === 2000 && tot6[i6('91–180 days')] === 3000 && tot6[i6('Total')] === 5500 && typeof tot6[i6('Total')] === 'number', tot6);

  // ---- Malayalam
  const r = api('user.language', { lang: 'ml' }, ch.data.token); if (!r.ok) throw new Error(JSON.stringify(r));
  await k.signIn(login, pin); await p.evaluate(() => go('registers')); await wait(1300);
  const t3 = await p.textContent('body');
  expect('in Malayalam the screen is Reports with its groups', t3.includes('റിപ്പോർട്ടുകൾ') && t3.includes('വിൽപന') && t3.includes('ഉപഭോക്താക്കളും പണവും') && t3.includes('പരിശോധനകൾ'), t3.slice(0, 300));
  expect('Malayalam fits a phone', await k.fits());
  await k.shot('3-ml');
  await k.done();
})();
