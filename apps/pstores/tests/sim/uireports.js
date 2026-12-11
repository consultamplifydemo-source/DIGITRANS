// Purchase & Stores app (Task 7) in the real page, on a phone: the Accounts manager opens Reports (Purchase, Stores, Checks),
// runs 10.30 Input GST by bill, downloads Excel and the file is read back with SheetJS: dates are dates, amounts are numbers,
// the match shows in words and the totals row matches the figures by hand. Then the same screen in Malayalam.
// Needs an xlsx@0.18.5 package: XLSX_LIB, else the sibling digitrans-purchase's node_modules/xlsx.
const fs = require('fs'), path = require('path');
const LIBS = [process.env.XLSX_LIB, path.join(__dirname, '../../../../../../../digitrans-purchase/node_modules/xlsx'), 'C:/Users/Leejoe/.claude/digitrans-purchase/node_modules/xlsx', path.join(__dirname, '../../../../xlsxlib/node_modules/xlsx')].filter(Boolean);
const XLSX_LIB = LIBS.find(p => fs.existsSync(path.join(p, 'dist/xlsx.full.min.js')));
if (!XLSX_LIB) { console.log('FAIL no xlsx@0.18.5 package: set XLSX_LIB'); console.log('UI FAILED'); process.exit(1); }
const XLSX = require(XLSX_LIB);
const uikit = require('./uikit.js');
const B = require('./inputgst.js')();
// fix round 1: freight paid on arrival under reverse charge, ₹1,500 at 5 % = CGST ₹37.50 + SGST ₹37.50, in its own total (4(A)(3))
{ const poB = Store.get('purchase.supplier_bill', B.billB.id).purchase_order_id, gB = Store.find('purchase.goods_receipt', g => g.purchase_order_id === poB)[0];
  const cash = api('freight.open', {}, B.store).data.banks.find(b => b.kind === 'cash');
  const fr = api('freight.pay', { grnId: gB.id, transporter_name: 'Ramesh Transport', transporter_pan: 'ABCPR1234K', lr_no: 'LR-77', amount: 1500, gst_mode: 'rcm', gst_rate: 5, tds_mode: 'declaration', mode: 'cash', bank_account_id: cash.id }, B.store);
  if (!fr.ok) throw new Error(JSON.stringify(fr)); }
(async () => {
  const k = await uikit('reports');
  const { p, wait, expect } = k;
  await p.route('**/xlsx.full.min.js', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(XLSX_LIB, 'dist/xlsx.full.min.js'), 'utf8') }));
  const clearToasts = () => p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; });
  const pin = '583920';
  const mk = (name, login, roles) => { const r = api('users.save', { name, login, roles }, B.dt); if (!r.ok) throw new Error(JSON.stringify(r)); return [login, r.data.tempPin]; };
  const [login, temp] = mk('Asha Accounts', 'asha@demo.in', ['ACC_MGR']);
  const ch = api('auth.signIn', { login, secret: temp }); api('auth.changeSecret', { secret: pin, confirm: pin }, ch.data.token);
  await k.signIn(login, pin);

  // ---- Reports, grouped
  await p.evaluate(() => go('home', true)); await wait(600);
  expect('the tile says Reports', await p.$('.tile:has(span:text-is("Reports")), #side .sl:has(span:text-is("Reports"))') !== null);
  await clearToasts();
  await p.click('.tile:has(span:text-is("Reports")), #side .sl:has(span:text-is("Reports"))'); await wait(1200);
  const t1 = await p.textContent('body');
  expect('Reports opens with the Purchase, Stores and Checks groups', t1.includes('Reports') && t1.includes('Purchase') && t1.includes('Stores') && t1.includes('Checks'), t1.slice(0, 400));
  expect('10.30 is listed, 12.02 under Checks, no 11.xx', t1.includes('10.30 Input GST by bill') && !/\b11\.\d\d\b/.test(t1) && t1.includes('12.02') && t1.indexOf('12.02') > t1.indexOf('Checks'));
  expect('Reports fits a phone', await k.fits());
  await k.shot('1-reports');

  // ---- 10.30
  await clearToasts();
  await p.click('main button:has-text("10.30 Input GST by bill")'); await wait(1300);
  const t2 = await k.text();
  expect('10.30 shows the five rows and the totals, 4(A)(3) apart', t2.includes('KB-101') && t2.includes('BB-202') && t2.includes(B.dn.no) && t2.includes('MC-9') && t2.includes('LR-77') && t2.includes('17,500') && t2.includes('2,880') && t2.includes('ITC eligible, reverse charge') && t2.includes('75'), t2.slice(0, 600));
  expect('the match shows in words', t2.includes('Not checked') && !t2.includes('not_checked'));
  expect('the vendor filter is offered', await p.isVisible('#rf_v') && await p.isVisible('#rf_from') && await p.isVisible('#rf_to'));
  expect('the page fits a phone (the table scrolls inside its card)', await k.fits());
  await k.shot('2-input-gst');

  // ---- Download › Excel, read back
  await clearToasts();
  await p.click('main button:has-text("Download")'); await wait(300);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has-text("Excel")')]);
  const file = path.join(require('os').tmpdir(), 'dt-reports-10.30.xlsx'); await dl.saveAs(file);
  const wb = XLSX.readFile(file, { cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true });
  const head = aoa[0], body = aoa.slice(1, -1), foot = aoa[aoa.length - 1], ci = l => head.indexOf(l);
  expect('the file is named for 10.30', /^10\.30 Input GST by bill-\d{4}-\d\d-\d\d\.xlsx$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  expect('the headings are the report\'s', head.join('|') === 'Date|Document|Vendor|Vendor GSTIN|Place of supply|Taxable value|IGST|CGST|SGST|Cess|ITC eligible|ITC eligible, reverse charge|ITC blocked|Matched with GSTR-2B', head);
  expect('five rows and a totals row', body.length === 5 && foot[0] === 'Total', [body.length, foot]);
  expect('dates are dates (date cells shown dd-mm-yyyy)', body.every(r => r[ci('Date')] instanceof Date) && /^\d\d-\d\d-\d{4}$/.test(ws.A2.w), [body.map(r => r[0]), ws.A2]);
  expect('amounts are numbers', body.every(r => ['Taxable value', 'IGST', 'CGST', 'SGST', 'ITC eligible'].every(l => typeof r[ci(l)] === 'number')), body);
  expect('the match shows in words', body.every(r => r[ci('Matched with GSTR-2B')] === 'Not checked'), body.map(r => r[ci('Matched with GSTR-2B')]));
  const sum = l => Math.round(body.reduce((s, r) => s + (Number(r[ci(l)]) || 0), 0) * 100) / 100;
  expect('the totals row matches: ₹17,500, IGST ₹900, CGST ₹1,027.50, SGST ₹1,027.50, ₹2,880 eligible, ₹75 reverse charge', foot[ci('Taxable value')] === 17500 && foot[ci('IGST')] === 900 && foot[ci('CGST')] === 1027.5 && foot[ci('SGST')] === 1027.5 && foot[ci('ITC eligible, reverse charge')] === 75 && foot[ci('ITC eligible')] === 2880 && foot[ci('ITC blocked')] === 0, foot);
  expect('the totals row is the sum of the rows', ['Taxable value', 'IGST', 'CGST', 'SGST', 'Cess', 'ITC eligible', 'ITC eligible, reverse charge', 'ITC blocked'].every(l => sum(l) === (foot[ci(l)] || 0)), foot);
  const dn = body.find(r => String(r[ci('Document')]).indexOf(B.dn.no) >= 0) || [];
  expect('the debit note is a minus figure', dn[ci('Taxable value')] === -1000 && dn[ci('CGST')] === -90, dn);

  // ---- CSV has the totals row too; the menu still has PDF
  await clearToasts();
  await p.click('main button:has-text("Download")'); await wait(300);
  expect('the menu offers Excel, PDF and CSV', await p.isVisible('#exm_reg button:has-text("PDF")') && await p.isVisible('#exm_reg button:has-text("CSV")'));
  const [dc] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has-text("CSV")')]);
  const csv = fs.readFileSync(await dc.path(), 'utf8').trim().split(/\r?\n/);
  const cs = l => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/), ch0 = cs(csv[0]), cf = cs(csv[csv.length - 1]), cRcm = ch0.findIndex(h => /reverse charge/.test(h));
  expect('the CSV ends with the totals row, 4(A)(3) ₹75 in its own column', /^Total,/.test(csv[csv.length - 1]) && csv[csv.length - 1].includes('17500') && csv.length === 7 && cRcm > 0 && Number(cf[cRcm]) === 75 && Number(cf[cRcm - 1]) === 2880, [csv[0], csv.slice(-1)]);

  // ---- Malayalam
  const r = api('user.language', { lang: 'ml' }, ch.data.token); if (!r.ok) throw new Error(JSON.stringify(r));
  await k.signIn(login, pin); await p.evaluate(() => go('registers')); await wait(1300);
  const t3 = await p.textContent('body');
  expect('in Malayalam the screen is Reports with its groups', t3.includes('റിപ്പോർട്ടുകൾ') && t3.includes('വാങ്ങൽ') && t3.includes('സ്റ്റോറുകൾ') && t3.includes('പരിശോധനകൾ'), t3.slice(0, 300));
  expect('Malayalam fits a phone', await k.fits());
  await k.shot('3-ml');
  await k.done();
})();
