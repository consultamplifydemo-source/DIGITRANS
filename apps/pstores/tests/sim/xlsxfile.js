// Drop 19.76, pass 5: the Excel file a person downloads, against the server's template and the database.
// The page's own downloadTemplate() and readImport() run here with SheetJS 0.18.5 (the version the page loads from cdnjs):
// set XLSX_LIB to an xlsx@0.18.5 package (as for ui7.js); without it the test says so and stops.
// Purchase & Stores app: the items list has no selling rate column (Sales), so its status is one column earlier.
process.env.DT_PV = '1';
const { check, signInAs, done } = require('./lib.js');
const fs = require('fs'), path = require('path'), vm = require('vm');
const XLSX_LIB = process.env.XLSX_LIB || path.join(__dirname, '../../../../xlsxlib/node_modules/xlsx');
if (!fs.existsSync(XLSX_LIB)) { console.log('SKIPPED: set XLSX_LIB to an xlsx@0.18.5 package'); process.exit(0); }
const XLSX = require(XLSX_LIB);
check('the SheetJS used here is the version the page loads', XLSX.version === '0.18.5' && fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'Index.html'), 'utf8').includes('/xlsx/0.18.5/'), XLSX.version);

// the page's functions, run as the page runs them
const page = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'Index.html'), 'utf8');
const fn = name => { const i = page.indexOf('function ' + name + '('); let d = 0; for (let k = page.indexOf('{', i); k < page.length; k++) { if (page[k] === '{') d++; else if (page[k] === '}' && !--d) return page.slice(i, k + 1); } };
const box = { XLSX, S: {}, out: null, toasts: [], console };
box.withXlsx = f => f();
box.T = (k, f) => f; box.toast = m => box.toasts.push(m);
box.runImport = () => { box.read = box.S.imRows; };
box.FileReader = function () { this.readAsArrayBuffer = file => this.onload({ target: { result: file.bytes } }); };
vm.createContext(box);
vm.runInContext('var IMPORT_ROWS_ = ' + /var IMPORT_ROWS_ = (\d+)/.exec(page)[1] + ';\n' + fn('importTypeText') + '\n' + fn('downloadTemplate') + '\n' + fn('readImport'), box);
XLSX.writeFile = (wb, name) => { box.out = { name, bytes: XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) }; };

const dt = signInAs('digitrans.admin', '246810', '730519');
const changes = ['X2', 'EXP', 'EXIM', 'X10', 'COM', 'C9'].filter(c => !Modules.on(Store.all('mdm.company')[0].id)[c]).map(c => ({ code: c, on: true }));
if (changes.length) api('modules.apply', { changes }, dt);
const kinds = api('imports.spec', {}, dt).data.kinds;
const download = k => { box.S.im = { kinds }; box.S.imK = k; vm.runInContext('downloadTemplate()', box); return XLSX.read(box.out.bytes, { type: 'buffer', cellNF: true, cellText: false }); };
const rows = (ws) => XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
const TYPE_WORDS = { number: 'Number', int: 'Whole number', date: 'Date, dd-mm-yyyy', yesno: 'yes or no' };

const bad = { sheets: [], data: [], keys: [], choices: [], example: [], how: [], text: [], db: [] };
Object.entries(kinds).forEach(([k, s]) => {
  const wb = download(k);
  if (box.out.name !== 'DigiTrans-' + k + '.xlsx' || wb.SheetNames.join() !== 'Data,Choices,Example,How to fill') bad.sheets.push(k + ': ' + box.out.name + ' ' + wb.SheetNames.join());
  const d = rows(wb.Sheets.Data), caps = s.cols.map(c => c.caption + (c.required ? ' *' : '')), keys = s.cols.map(c => c.key);
  if (JSON.stringify(d[0]) !== JSON.stringify(caps)) bad.data.push(k);
  if (JSON.stringify(d[1]) !== JSON.stringify(keys)) bad.keys.push(k);
  // Choices: one column a list, every value the server offers, in its order
  const ch = rows(wb.Sheets.Choices), lists = s.cols.filter(c => c.choices && c.choices.length);
  lists.forEach((c, j) => { const got = ch.slice(1).map(r => r[j]).filter(v => v !== ''); if (ch[0][j] !== c.caption || JSON.stringify(got) !== JSON.stringify(c.choices.map(String))) bad.choices.push(k + '.' + c.key); });
  if ((ch[0] || []).filter(Boolean).length !== lists.length) bad.choices.push(k + ': ' + (ch[0] || []).length + ' lists, ' + lists.length + ' expected');
  // Example: the Data layout with the example below it
  const ex = rows(wb.Sheets.Example);
  if (JSON.stringify(ex[0]) !== JSON.stringify(caps) || JSON.stringify(ex[1]) !== JSON.stringify(keys) || s.cols.some((c, j) => String(ex[2][j] || '') !== String(s.example[c.key] == null ? '' : s.example[c.key]))) bad.example.push(k);
  // How to fill: caption, key, needed, the type from the database column, the note
  const how = rows(wb.Sheets['How to fill']);
  s.cols.forEach((c, j) => {
    const h = how[j + 1] || [], want = c.choices ? 'One of the list' : !c.type ? 'Text: a name as saved' : TYPE_WORDS[c.type.kind] || (c.type.max ? 'Text, at most ' + c.type.max + ' characters' : 'Text');
    if (h[0] !== c.caption || h[1] !== c.key || h[2] !== (c.required ? 'yes' : '') || h[3] !== want) bad.how.push(k + '.' + c.key + ': ' + JSON.stringify(h.slice(0, 4)));
    // the database: the type said is the type of the column the value lands in
    const db = dtImportDb_(k, c.key), t = db && db.col ? String(db.col.t) : '';
    if (!db || !db.col) bad.db.push(k + '.' + c.key + ': no database column');
    else if (!db.lookup && c.type && ((c.type.kind === 'date') !== (t === 'date') || (c.type.kind === 'yesno') !== (t === 'boolean') || (/^(number|int)$/.test(c.type.kind)) !== /^(numeric|smallint|integer|int|bigint|decimal)/.test(t))) bad.db.push(k + '.' + c.key + ': ' + c.type.kind + ' vs ' + t);
    // the cells to fill: text format, except numbers
    const cell = wb.Sheets.Data[XLSX.utils.encode_cell({ r: 2, c: j })], num = c.type && /^(number|int)$/.test(c.type.kind);
    if (num ? cell && cell.z === '@' : !cell || cell.z !== '@') bad.text.push(k + '.' + c.key);
  });
});
check('pass 5: every kind downloads as DigiTrans-<kind>.xlsx with Data, Choices, Example and How to fill (' + Object.keys(kinds).length + ' kinds)', !bad.sheets.length, bad.sheets);
check('pass 5: Data row 1 holds the captions, required ones marked *', !bad.data.length, bad.data);
check('pass 5: Data row 2 holds exactly the keys the import reads, in order', !bad.keys.length, bad.keys);
check('pass 5: the Choices sheet lists every value the server offers, a column a list', !bad.choices.length, bad.choices);
check('pass 5: the Example sheet is laid out as Data, with the server\'s example', !bad.example.length, bad.example);
check('pass 5: How to fill says each column\'s caption, key, whether needed and its type', !bad.how.length, bad.how);
check('pass 5: the type said is the database column\'s type (date, yes or no, number)', !bad.db.length, bad.db);
check('pass 5: the rows to fill are text cells except numbers, so leading zeros and dates stay as typed', !bad.text.length, bad.text);

// ================= a file filled as Excel fills it, read by the page, checked by the server
const wb = download('branches'), ws = wb.Sheets.Data, keys = kinds.branches.cols.map(c => c.key), col = k => keys.indexOf(k);
const put = (r, k, cell) => { ws[XLSX.utils.encode_cell({ r, c: col(k) })] = cell; };
const row = { name: 'Madurai depot', branch_type: 'warehouse', address_line1: '12 Bypass Road', city: 'Madurai', state: '33', pin_code: '625010', phone: '04522345678' };
Object.entries(row).forEach(([k, v]) => put(2, k, { t: 's', v, z: '@' }));
put(2, 'opened_on', { t: 'n', v: 46113, z: 'dd/mm/yyyy' });   // 1 April 2026 typed into a cell Excel turned into a date
Object.entries(row).forEach(([k, v]) => put(3, k, { t: 's', v: k === 'name' ? 'Salem depot' : v, z: '@' }));
put(3, 'opened_on', { t: 's', v: '15-05-2026', z: '@' });   // the same typed into the text cell
Object.entries(row).forEach(([k, v]) => put(4, k, { t: 's', v: k === 'name' ? 'Erode depot' : v, z: '@' }));
put(4, 'opened_on', { t: 'n', v: 46113, z: 'm/d/yyyy' });   // a date cell in the US format: 4/1/2026 on screen, still 1 April
const bytes = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
box.S.imK = 'branches'; box.read = null;
vm.runInContext('readImport({ name: "branches.xlsx", bytes: bytes })', Object.assign(box, { bytes }));
const got = box.read || [];
check('pass 5: the page reads the filled rows only (not the 500 empty text cells)', got.length === 3, got.length);
check('pass 5: a date Excel stored as a date comes back as dd-mm-yyyy whatever the cell\'s format (dd/mm, m/d); one typed in a text cell as typed', got[0] && got[0].opened_on === '01-04-2026' && got[1].opened_on === '15-05-2026' && got[2].opened_on === '01-04-2026', got.map(x => x.opened_on));
check('pass 5: a phone with a leading zero keeps it', got[0] && got[0].phone === '04522345678', got[0] && got[0].phone);
const res = api('imports.run', { kind: 'branches', rows: got, firstRow: 3, fileName: 'branches.xlsx' }, dt).data;
const br = Store.find('mdm.branch', b => b.name === 'Madurai depot')[0] || {};
check('pass 5: the rows read from the file are saved: the date lands in the date column, the phone with its zero', res.ok === 3 && dtYmd_(br.opened_on) === '2026-04-01' && br.phone === '04522345678', res.errors);
const wrong = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wrong, XLSX.utils.aoa_to_sheet([['Name'], ['nothing here'], ['x']]), 'Data');
box.toasts = []; box.read = null; vm.runInContext('readImport({ name: "w.xlsx", bytes: wbytes })', Object.assign(box, { wbytes: XLSX.write(wrong, { type: 'buffer', bookType: 'xlsx' }) }));
check('pass 5: a file without the column keys in row 2 is turned away before anything is sent', !box.read && box.toasts.some(m => /Row 2/.test(m)), box.toasts);
// Drop 22 task 8, pass 6: the register's Excel file (the page's own xlsxDownload): cells equal the rows, money and numbers are numbers, dates are dates
{ box.opt = c => ({ part_received: 'Part received', active: 'Active' }[c] || c); box.isoDay = d => typeof d.toISOString === 'function' ? d.toISOString().slice(0, 10) : String(d).slice(0, 10); box.esc = x => String(x); box.ms = n => '[' + n + ']'; box.$ = () => null;
vm.runInContext([fn('xlsxCell'), fn('xlsxDownload'), fn('exportMenu'), fn('exportMenuGet')].join(String.fromCharCode(10)), box);
const cols = [{ label: 'Order', kind: 'text' }, { label: 'Date', kind: 'date' }, { label: 'Status', kind: 'status' }, { label: 'Received %', kind: 'pct' }, { label: 'Qty', kind: 'num' }, { label: 'Value', kind: 'money' }, { label: 'Note', kind: 'text' }];
const data = [['PO/2026-27/0001', '2026-11-04', 'part_received', 62.5, 40, 1234567.5, '=SUM(A1)'], ['PO/2026-27/0002', '', 'approved', null, '', 0, 'नमस्ते']];
box.out = null; vm.runInContext('xlsxDownload("10.01 Orders", COLS, DATA)', Object.assign(box, { COLS: cols, DATA: data }));
check('pass 6: the register file is named <register>-<day>.xlsx', /^10\.01 Orders-\d{4}-\d\d-\d\d\.xlsx$/.test(box.out && box.out.name), box.out && box.out.name);
const rw = XLSX.read(box.out.bytes, { type: 'buffer', cellNF: true }), ws = rw.Sheets[rw.SheetNames[0]];
const cell = (r, c) => ws[XLSX.utils.encode_cell({ r, c })];
check('pass 6: headings are the column labels', cols.every((c, j) => cell(0, j).v === c.label), cols.map((c, j) => cell(0, j).v));
check('pass 6: text cells equal the rows (a formula-like text stays text)', cell(1, 0).v === 'PO/2026-27/0001' && cell(1, 6).t === 's' && cell(1, 6).v === '=SUM(A1)' && cell(2, 6).v === 'नमस्ते', [cell(1, 6)]);
check('pass 6: money, quantity and percent are numbers', cell(1, 5).t === 'n' && cell(1, 5).v === 1234567.5 && cell(1, 4).t === 'n' && cell(1, 4).v === 40 && cell(1, 3).t === 'n' && cell(1, 3).v === 62.5 && cell(2, 5).t === 'n' && cell(2, 5).v === 0, [cell(1, 5), cell(1, 4)]);
check('pass 6: a blank number or date stays blank', !cell(2, 3) || cell(2, 3).v === '' || cell(2, 3).t === 's' && cell(2, 3).v === '', cell(2, 3));
const dc = cell(1, 1), dd = XLSX.SSF.parse_date_code(dc.v);
check('pass 6: a date is a date cell (2026-11-04, dd-mm-yyyy)', dc.t === 'n' && dc.z === 'dd-mm-yyyy' && dd.y === 2026 && dd.m === 11 && dd.d === 4, dc);
check('pass 6: a status goes in as the words the screen shows, not the code', cell(1, 2).v === 'Part received' && cell(2, 2).v === 'approved', [cell(1, 2), cell(2, 2)]);
check('pass 6: the sheet holds nothing beyond the rows', XLSX.utils.decode_range(ws['!ref']).e.r === 2 && XLSX.utils.decode_range(ws['!ref']).e.c === 6, ws['!ref']);
box.S.exp = null; box.S.reg = null; const menu = vm.runInContext('exportMenu("k", "n", COLS, DATA, function () {})', box), menu2 = vm.runInContext('exportMenu("k2", "n", COLS, DATA, null)', box);
check('pass 6: one Download button with Excel and PDF in its menu (no PDF when the list has none)', /Download/.test(menu) && /Excel/.test(menu) && /PDF/.test(menu) && (menu.match(/<button/g) || []).length === 3 && !/PDF/.test(menu2), [menu.length, menu2.length]); }

  // lists: the same menu with a CSV entry; Excel from the rows the list asks for
  box.v = () => ''; box.I = () => ({ caption: 'Stock' }); box.S.pFilter = ''; box.S.pArch = false; box.S.iArch = false; box.S.sLow = false;
  box.S.elRows = [{ seq: 7, at: '2026-11-04T10:00:00.000Z', who: 'Meera', table: 'mdm.item', action: 'update', before: 'a', after: 'b', reason: '' }];
  box.call = (a, p, cb) => cb(a === 'items.list' ? [{ code: 'R1', name: 'Rope', uom: 'NOS', gst: 18, rate: 100, stock: 40, status: 'active' }] : a === 'stock.list' ? [{ code: 'R1', item: 'Rope', location: 'Main', batch: '', expiry: '2027-03-31', onHand: 40, reserved: 2, available: 38, uom: 'NOS', value: 4000 }] : [{ name: 'A', legal: 'A Ltd', isCustomer: true, phone: '9847022101', email: '', gstin: '', city: 'Kochi' }]);
  vm.runInContext(fn('partiesData') + '\n' + fn('itemsData') + '\n' + fn('stockData') + '\n' + fn('elData') + '\n' + fn('exportMenuGet') + '\n' + fn('csvVal') + '\n' + fn('csvExport') + '\n' + fn('exportGo') + '\n' + fn('attRegData'), box);
  box.T = (k, f) => f;
  const lists = { items: 'itemsData', stock: 'stockData', parties: 'partiesData', editlog: 'elData' }, got6 = {};
  Object.keys(lists).forEach(k => { box.cb = d => { got6[k] = d; }; vm.runInContext(lists[k] + '(cb)', box); });
  check('pass 6: each list hands over typed columns and rows of the same width', Object.keys(got6).length === 4 && Object.values(got6).every(d => d.rows.every(r => r.length === d.cols.length)), Object.keys(got6));
  box.out = null; vm.runInContext('xlsxDownload("stock", L.cols, L.rows)', Object.assign(box, { L: got6.stock }));
  { const w = XLSX.read(box.out.bytes, { type: 'buffer', cellNF: true }).Sheets.stock; const c = (r, k) => w[XLSX.utils.encode_cell({ r, c: k })];
    check('pass 6: stock list in Excel: quantities and value numbers, expiry a date', c(1, 5).t === 'n' && c(1, 5).v === 40 && c(1, 9).v === 4000 && c(1, 4).t === 'n' && c(1, 4).z === 'dd-mm-yyyy', [c(1, 4), c(1, 5)]); }
  box.out = null; vm.runInContext('xlsxDownload("items", L.cols, L.rows)', Object.assign(box, { L: got6.items }));
  { const w = XLSX.read(box.out.bytes, { type: 'buffer' }).Sheets.items, c = (r, k) => w[XLSX.utils.encode_cell({ r, c: k })];
    check('pass 6: items list in Excel: GST and stock numbers, status in words (no selling rate column: Sales)', c(1, 3).v === 18 && c(1, 4).t === 'n' && c(1, 4).v === 40 && c(1, 5).v === 'Active', [c(1, 3), c(1, 5)]); }
  const lm = vm.runInContext('exportMenuGet("p", partiesData, null, true)', box);
  check('pass 6: a list menu offers Excel and the CSV entry (Download for Excel (CSV)), no PDF', /Excel/.test(lm) && /\(CSV\)/.test(lm) && !/PDF/.test(lm) && (lm.match(/<button/g) || []).length === 3, lm.length);
  const csvd = []; box.csvDownload = (n, h, r) => csvd.push([n, h, r]); vm.runInContext('csvExport(L)', Object.assign(box, { L: got6.items }));
  check('pass 6: the CSV of a list shows the status in words too', csvd[0] && csvd[0][2][0][5] === 'Active'   /* column 6 in the full system, after the selling rate */, csvd);
done();
