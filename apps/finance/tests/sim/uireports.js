// Finance app (Task 7) in the real page, on a phone: the Accounts manager opens Reports (Books, Tax, Money and dues, Checks), runs
// 15.05 Input GST by bill, downloads Excel and the file is read back with SheetJS: dates are dates, amounts are numbers, the input
// credit (blocked) and GSTR-2B show in words, and the totals row matches the figures by hand (reportbooks.js: taxable ₹17,000,
// eligible IGST ₹900, CGST ₹900, SGST ₹900, blocked ₹360). The CSV ends with the same totals. Then the same screen in Malayalam.
// Needs an xlsx@0.18.5 package: XLSX_LIB, else the sibling digitrans-purchase's node_modules/xlsx.
const fs = require('fs'), path = require('path');
const LIBS = [process.env.XLSX_LIB, path.join(__dirname, '../../../../../../../digitrans-purchase/node_modules/xlsx'), 'C:/Users/Leejoe/.claude/digitrans-purchase/node_modules/xlsx', path.join(__dirname, '../../../../xlsxlib/node_modules/xlsx')].filter(Boolean);
const XLSX_LIB = LIBS.find(p => fs.existsSync(path.join(p, 'dist/xlsx.full.min.js')));
if (!XLSX_LIB) { console.log('FAIL no xlsx@0.18.5 package: set XLSX_LIB'); console.log('UI FAILED'); process.exit(1); }
const XLSX = require(XLSX_LIB);
const uikit = require('./uikit.js');
const B = require('./reportbooks.js')();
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
  expect('Reports opens with the Books, Tax, Money and dues and Checks groups', ['Reports', 'Books', 'Tax', 'Money and dues', 'Checks'].every(x => t1.includes(x)), t1.slice(0, 400));
  expect('15.01–15.03 under Books, 15.04, 15.05 and 10.24 under Tax, 11.02 under Money and dues, 10.13 under Checks', ['15.01 Day book', '15.02 Voucher register', '15.03 Receipts and payments', '15.04 Output GST by bill', '15.05 Input GST by bill', '10.24 TDS deducted'].every(x => t1.includes(x)) &&
    t1.indexOf('15.03') < t1.indexOf('Tax') && t1.indexOf('10.24') < t1.indexOf('Money and dues') && t1.indexOf('11.02') > t1.indexOf('Money and dues') && t1.indexOf('10.13') > t1.indexOf('Checks'), t1.slice(0, 900));
  expect('Reports fits a phone', await k.fits());
  await k.shot('1-reports');

  // ---- 15.05
  await clearToasts();
  await p.click('main button:has-text("15.05 Input GST by bill")'); await wait(1300);
  const t2 = await k.text();
  expect('15.05 shows the three expense bills and the totals', ['P-001', 'Q-002', 'R-003'].every(x => t2.includes(x)) && t2.includes('17,000') && t2.includes('360'), t2.slice(0, 600));
  expect('the input credit and GSTR-2B show in words', t2.includes('Input credit allowed') && t2.includes('Blocked') && t2.includes('Not checked') && !t2.includes('app.'), t2.slice(0, 1200));
  expect('the vendor filter is offered, with From and To', await p.isVisible('#rf_v') && await p.isVisible('#rf_from') && await p.isVisible('#rf_to'));
  expect('the page fits a phone (the table scrolls inside its card)', await k.fits());
  await k.shot('2-input-gst');

  // ---- Download › Excel, read back
  await clearToasts();
  await p.click('main button:has-text("Download")'); await wait(300);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has-text("Excel")')]);
  const file = path.join(require('os').tmpdir(), 'dt-finance-reports-15.05.xlsx'); await dl.saveAs(file);
  const wb = XLSX.readFile(file, { cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true });
  const head = aoa[0], ci = l => head.indexOf(l), body = aoa.slice(1).filter(r => r[0] instanceof Date), foot = aoa.slice(1 + body.length), total = foot[foot.length - 1] || [];
  const money = ['Taxable value', 'Eligible IGST', 'Eligible CGST', 'Eligible SGST', 'Eligible cess', 'ITC 4(A)(5) all other', 'ITC 4(A)(3) reverse charge', 'Blocked 17(5)', 'Held back (rule 37)'];
  expect('the file is named for 15.05', /^15\.05 Input GST by bill-\d{4}-\d\d-\d\d\.xlsx$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  expect('the headings are the report\'s', head.join('|') === 'Date|Document|Vendor|Vendor GSTIN|Place of supply|' + money.join('|') + '|Input credit|Matched with GSTR-2B', head);
  expect('three rows, then the totals row', body.length === 3 && foot.length === 1 && total[0] === 'Total', [body.length, foot]);
  expect('dates are dates (date cells shown dd-mm-yyyy)', body.every(r => r[ci('Date')] instanceof Date) && /^\d\d-\d\d-\d{4}$/.test(ws.A2.w), [body.map(r => r[0]), ws.A2]);
  expect('amounts are numbers', body.every(r => money.every(l => typeof r[ci(l)] === 'number')), body);
  expect('blocked credit shows in words, and GSTR-2B as Not checked', body.map(r => r[ci('Input credit')]).sort().join('|') === 'Blocked|Input credit allowed|Input credit allowed' && body.every(r => r[ci('Matched with GSTR-2B')] === 'Not checked'), body.map(r => [r[ci('Input credit')], r[ci('Matched with GSTR-2B')]]));
  expect('the totals row matches by hand: ₹17,000, IGST ₹900, CGST ₹900, SGST ₹900, blocked ₹360', total[ci('Taxable value')] === 17000 && total[ci('Eligible IGST')] === 900 && total[ci('Eligible CGST')] === 900 && total[ci('Eligible SGST')] === 900 && total[ci('Blocked 17(5)')] === 360 && total[ci('ITC 4(A)(5) all other')] === 2700, total);
  const sum = (rs, l) => Math.round(rs.reduce((s, r) => s + (Number(r[ci(l)]) || 0), 0) * 100) / 100;
  expect('the totals row is the sum of the rows', money.every(l => sum(body, l) === (total[ci(l)] || 0)), total);
  const R = body.find(r => String(r[ci('Document')]).indexOf('R-003') >= 0) || [];
  expect('R is blocked: no eligible credit, ₹360 blocked', R[ci('Eligible CGST')] === 0 && R[ci('Blocked 17(5)')] === 360, R);

  // ---- CSV has the totals row too; the menu still has PDF
  await clearToasts();
  await p.click('main button:has-text("Download")'); await wait(300);
  expect('the menu offers Excel, PDF and CSV', await p.isVisible('#exm_reg button:has-text("PDF")') && await p.isVisible('#exm_reg button:has-text("CSV")'));
  const [dc] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has-text("CSV")')]);
  const csv = fs.readFileSync(await dc.path(), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const cs = l => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x => x.replace(/^"|"$/g, '')), ch0 = cs(csv[0]), last = cs(csv[csv.length - 1]);
  expect('the CSV ends with the totals row: ₹17,000, blocked ₹360', csv.length === 5 && last[0] === 'Total' && Number(last[ch0.indexOf('Taxable value')]) === 17000 && Number(last[ch0.indexOf('Blocked 17(5)')]) === 360, [csv[0], csv.slice(-2)]);
  expect('the CSV shows blocked credit in words', csv.slice(1, 4).some(l => l.includes('Blocked')) && !csv.some(l => l.includes('app.')), csv.slice(1));

  // ---- Malayalam
  const r = api('user.language', { lang: 'ml' }, ch.data.token); if (!r.ok) throw new Error(JSON.stringify(r));
  await k.signIn(login, pin); await p.evaluate(() => go('registers')); await wait(1300);
  const t3 = await p.textContent('body');
  expect('in Malayalam the screen is Reports with its groups', t3.includes('റിപ്പോർട്ടുകൾ') && t3.includes('കണക്കുപുസ്തകങ്ങൾ') && t3.includes('നികുതി') && t3.includes('പരിശോധനകൾ'), t3.slice(0, 300));
  expect('Malayalam fits a phone', await k.fits());
  await k.shot('3-ml');
  await k.done();
})();
