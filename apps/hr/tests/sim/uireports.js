// HR app (Task 7) in the real page, on a phone, in Malayalam: the HR Manager opens Reports (People, Time), runs 16.04 Attendance summary for
// November 2026, downloads Excel and reads it back with SheetJS: figures are numbers, the department in words, and the totals row matches the
// figures by hand (Babu: present 21.5, half 1, late 2, leave 2, absent 1, weekly off 4, holiday 1, 172 hours, 1 hour overtime). Then 16.01
// Employee list: its CSV ends with the totals row (2 people) and its dates are dates in Excel. Task 8: the Pay and Hiring groups, and 16.06
// Payroll register for November 2026 (Priya basic ₹20,000, Paul ₹25,000) downloaded to Excel: amounts are numbers, the kind of run in
// words, the totals row ₹45,000 gross.
// Needs an xlsx@0.18.5 package: XLSX_LIB, else the sibling digitrans-purchase's node_modules/xlsx.
const fs = require('fs'), path = require('path');
const LIBS = [process.env.XLSX_LIB, 'C:/Users/Leejoe/.claude/digitrans-purchase/node_modules/xlsx', path.join(__dirname, '../../../../../../../digitrans-purchase/node_modules/xlsx')].filter(Boolean);
const XLSX_LIB = LIBS.find(p => fs.existsSync(path.join(p, 'dist/xlsx.full.min.js')));
if (!XLSX_LIB) { console.log('FAIL no xlsx@0.18.5 package: set XLSX_LIB'); console.log('UI FAILED'); process.exit(1); }
const XLSX = require(XLSX_LIB);
const { signInAs } = require('./lib.js');
const uikit = require('./uikit.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
(async () => {
  // ---- the data: Babu, a storekeeper whose November is written by hand; Asha, HR Executive (attendance not kept)
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const u = ok(api('users.save', { name: 'Hema HR', login: 'hemaui7@demo.in', roles: ['HR_MGR'] }, dt), 'u'), pin = '482571', hr = signInAs('hemaui7@demo.in', u.tempPin, pin);
  const desig = b => ok(api('designations.save', b, hr), 'des').rows.find(x => x.title === b.title && !/^JR-/.test(x.code)).id;
  const dSk = desig({ title: 'Store Keeper', dept: 'D4', level: 'L4', grade: 4 }), dHe = desig({ title: 'HR Executive', dept: 'D6', level: 'L4', grade: 4 });
  const site = ok(api('worksites.save', { name: 'Head office', kind: 'office', line1: 'MG Road', city: 'Kochi', state: '32', pin: '682016', lat: 9.9816, lng: 76.2999 }, hr), 'site').rows.find(s => s.name === 'Head office').id;
  const pSk = ok(api('positions.save', { designationId: dSk, headcount: 3, siteId: site }, dt), 'pos').saved.id, pHe = ok(api('positions.save', { designationId: dHe, headcount: 1, siteId: site, reportsTo: pSk }, dt), 'pos').saved.id;
  const hire = b => ok(api('employees.save', Object.assign({ type: 'permanent', att: { mode: 'not_tracked' } }, b), hr), 'emp').employee;
  const B = hire({ first: 'Babu', last: 'B', positionId: pSk, joined: '2025-04-01', phone: '9847300022', att: { mode: 'unbound' } });
  hire({ first: 'Asha', last: 'A', positionId: pHe, joined: '2026-11-01', probationDays: 90, phone: '9847300021' });
  const days = { 1: 'weekly_off', 8: 'weekly_off', 15: 'weekly_off', 22: 'weekly_off', 29: 'holiday', 2: 'half_day', 3: 'leave', 4: 'leave', 5: 'absent' };
  Tx.run('test_attendance', Auth.user(hr), tx => {
    for (let i = 1; i <= 30; i++) {
      const st = days[i] || 'present', row = { employee_id: B.id, attendance_date: dtYmdDate_('2026-11-' + (i < 10 ? '0' : '') + i), source: 'manual', status: st, missed_out: false };
      if (st === 'present') { row.worked_minutes = 480; if (i === 6 || i === 7) row.late_minutes = 10; if (i === 6) row.overtime_minutes = 60; }
      if (st === 'half_day') row.worked_minutes = 240; if (st === 'leave') row.leave_days = 1;
      tx.insert('hr.attendance', row);
    }
  });
  ok(api('user.language', { lang: 'ml' }, hr), 'ml');
  const ml = uiBundle_('ml').text, M = k => ml[k];

  const k = await uikit('reports');
  const { p, wait, expect } = k;
  await p.route('**/xlsx.full.min.js', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(XLSX_LIB, 'dist/xlsx.full.min.js'), 'utf8') }));
  const clearToasts = () => p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; });
  await k.signIn('hemaui7@demo.in', pin);

  // ---- Reports, grouped, in Malayalam
  await p.evaluate(() => go('home', true)); await wait(600);
  const tileSel = '.tile:has(span:text-is("' + M('app.reports') + '")), #side .sl:has(span:text-is("' + M('app.reports') + '"))';
  expect('the tile says Reports in Malayalam', await p.$(tileSel) !== null, M('app.reports'));
  await clearToasts();
  await p.click(tileSel); await wait(1200);
  const t1 = await k.text();
  expect('Reports opens with the People and Time groups in Malayalam', [M('app.reports'), M('app.reports_people'), M('app.reports_time')].every(x => t1.includes(x)) && !t1.includes('app.'), t1.slice(0, 400));
  expect('16.01–16.03 under People, 16.04, the attendance register and 16.05 under Time', ['16.01 Employee list', '16.02 Joiners and leavers', '16.03 Headcount', '16.04 Attendance summary', 'Attendance register', '16.05 Leave taken and balances'].every(x => t1.includes(x)) &&
    t1.indexOf('16.03') < t1.indexOf(M('app.reports_time')) && t1.indexOf('16.04') > t1.indexOf(M('app.reports_time')), t1.slice(0, 900));
  expect('Reports fits a phone', await k.fits());
  await k.shot('1-reports');

  // ---- 16.04 for November 2026
  await clearToasts();
  await p.click('main button:has-text("16.04 Attendance summary")'); await wait(1300);
  expect('16.04 offers the month and the department', await p.isVisible('#rf_month') && await p.isVisible('#rf_d') && !(await p.$('#rf_from')));
  await p.fill('#rf_month', '2026-11'); await p.click('main button:has(span:text-is("filter_alt"))'); await wait(1300);
  const t2 = await k.text();
  expect('16.04 shows Babu with 21.5 present and 172 hours', t2.includes('Babu B') && t2.includes('21.5') && t2.includes('172'), t2.slice(0, 600));
  expect('the page fits a phone (the table scrolls inside its card)', await k.fits());
  await k.shot('2-att-summary');

  // ---- Download › Excel, read back
  await clearToasts();
  await p.click('main button:has(span:text-is("download"))'); await wait(300);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has(span:text-is("table_view"))')]);
  const file = path.join(require('os').tmpdir(), 'dt-hr-reports-16.04.xlsx'); await dl.saveAs(file);
  const wb = XLSX.readFile(file, { cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true });
  const head = aoa[0], ci = l => head.indexOf(l), body = aoa.slice(1).filter(r => r[1] && !/^Total|^ആകെ/.test(String(r[0]))), foot = aoa.slice(1 + body.length), total = foot[foot.length - 1] || [];
  const nums = ['Present', 'Half days', 'Late', 'Leave', 'Absent', 'Weekly off', 'Holiday', 'Hours worked', 'Overtime hours'];
  expect('the file is named for 16.04', /^16\.04 Attendance summary-\d{4}-\d\d-\d\d\.xlsx$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  expect('the headings are the report\'s', head.join('|') === 'Code|Name|Department|' + nums.join('|'), head);
  expect('one row, then the totals row', body.length === 1 && foot.length === 1 && total[0] === M('field.total_short'), [body.length, foot]);
  const row = body[0] || [];
  expect('figures are numbers', nums.every(l => typeof row[ci(l)] === 'number'), row);
  expect('the department in words', row[ci('Department')] === 'Purchase & Stores', row);
  expect('the totals row matches by hand: present 21.5, half 1, late 2, leave 2, absent 1, weekly off 4, holiday 1, 172 hours, 1 hour overtime',
    [21.5, 1, 2, 2, 1, 4, 1, 172, 1].every((n, i) => total[ci(nums[i])] === n), total);

  // ---- 16.01: CSV totals row; dates are dates in Excel
  await p.evaluate(() => go('registers')); await wait(1200);
  await clearToasts();
  await p.click('main button:has-text("16.01 Employee list")'); await wait(1300);
  expect('16.01 offers as on, department, designation, branch and status', ['#rf_to', '#rf_d', '#rf_desig', '#rf_branch', '#rf_st'].every(Boolean) && await p.isVisible('#rf_to') && await p.isVisible('#rf_desig') && await p.isVisible('#rf_st') && !(await p.$('#rf_from')));
  const t3 = await k.text();
  expect('16.01 lists Asha and Babu, the status in words', t3.includes('Asha A') && t3.includes('Babu B') && t3.includes(ml['opt.active']) && !t3.includes('app.'), t3.slice(0, 600));
  expect('16.01 fits a phone', await k.fits());
  await k.shot('3-employees');
  await clearToasts();
  await p.click('main button:has(span:text-is("download"))'); await wait(300);
  const [dc] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has(span:text-is("csv"))')]);
  const csv = fs.readFileSync(await dc.path(), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const cs = l => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x => x.replace(/^"|"$/g, '')), ch0 = cs(csv[0]), last = cs(csv[csv.length - 1]);
  expect('the CSV ends with the totals row: 2 people', last[0] === M('field.total_short') && Number(last[ch0.indexOf('People')]) === 2, [csv[0], csv.slice(-2)]);
  expect('the CSV has a subtotal row for Active (in words)', csv.some(l => l.startsWith(M('field.total_short') + ' ' + ml['opt.active'])), csv.slice(-3));
  await clearToasts();
  await p.click('main button:has(span:text-is("download"))'); await wait(300);
  const [dx] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has(span:text-is("table_view"))')]);
  const f2 = path.join(require('os').tmpdir(), 'dt-hr-reports-16.01.xlsx'); await dx.saveAs(f2);
  const w2 = XLSX.readFile(f2, { cellDates: true }), a2 = XLSX.utils.sheet_to_json(w2.Sheets[w2.SheetNames[0]], { header: 1, raw: true }), h2 = a2[0];
  const asha = a2.find(r => r[1] === 'Asha A') || [];
  expect('16.01 in Excel: joining and probation end are dates, status in words', asha[h2.indexOf('Joined')] instanceof Date && asha[h2.indexOf('Probation ends')] instanceof Date && asha[h2.indexOf('Status')] === ml['opt.active'], asha);
  expect('the menu offers PDF too', await (async () => { await p.click('main button:has(span:text-is("download"))'); await wait(300); return p.isVisible('#exm_reg button:has(span:text-is("picture_as_pdf"))'); })());

  // ---- Task 8: 16.06 Payroll register, November 2026 (the payroll is made here, after 16.01's figures were checked)
  const au = ok(api('users.save', { name: 'Arun Accounts', login: 'arunui8@demo.in', roles: ['ACC_MGR'] }, dt), 'acc'), acc = signInAs('arunui8@demo.in', au.tempPin, '916571');
  const hire8 = b => ok(api('employees.save', Object.assign({ type: 'permanent', att: { mode: 'not_tracked' }, positionId: pSk, joined: '2026-08-01' }, b), hr), 'emp').employee;
  [[hire8({ first: 'Priya', last: 'P', phone: '9847300031' }), 20000], [hire8({ first: 'Paul', last: 'Q', phone: '9847300032' }), 25000]].forEach(([e, basic]) => {
    const s = ok(api('pay.salarySave', { employeeId: e.id, from: '2026-08-01', components: { BASIC: basic }, reason: 'joining', regime: 'new' }, hr), 'sal').salaries[0];
    ok(api('pay.salaryDecide', { id: s.id, version: s.version, decision: 'approve' }, dt), 'approve sal');
  });
  const run8 = ok(api('pay.calc', { period: '2026-11' }, hr), 'calc').run.id, rv = () => Store.get('hr.payroll_run', run8).version;
  ok(api('pay.approve', { id: run8, version: rv() }, acc), 'approve'); ok(api('pay.authorise', { id: run8, version: rv() }, hr), 'authorise'); ok(api('pay.post', { id: run8, version: rv() }, acc), 'post');
  await p.evaluate(() => { S.regs = null; go('registers'); }); await wait(1300);
  const t4 = await k.text();
  expect('Reports shows the Pay and Hiring groups in Malayalam, with 16.06, 16.07, 16.09 and 16.10', [M('app.reports_pay'), M('app.reports_hiring'), '16.06 Payroll register', '16.07 PF, ESI, PT and TDS by month', '16.09 Loans and advances', '16.10 Recruitment funnel', '16.08 Overtime'].every(x => t4.includes(x)) &&
    t4.indexOf('16.06') > t4.indexOf(M('app.reports_pay')) && t4.indexOf('16.10') > t4.indexOf(M('app.reports_hiring')), t4.slice(0, 1200));
  await clearToasts();
  await p.click('main button:has-text("16.06 Payroll register")'); await wait(1300);
  expect('16.06 offers the month, the kind of run and the department', await p.isVisible('#rf_month') && await p.isVisible('#rf_kind') && await p.isVisible('#rf_d'));
  await p.fill('#rf_month', '2026-11'); await p.click('main button:has(span:text-is("filter_alt"))'); await wait(1300);
  const t5 = await k.text();
  expect('16.06 lists Priya and Paul', t5.includes('Priya P') && t5.includes('Paul Q') && !t5.includes('app.'), t5.slice(0, 600));
  expect('16.06 fits a phone', await k.fits());
  await k.shot('4-payroll');
  await clearToasts();
  await p.click('main button:has(span:text-is("download"))'); await wait(300);
  const [d6] = await Promise.all([p.waitForEvent('download'), p.click('#exm_reg button:has(span:text-is("table_view"))')]);
  const f6 = path.join(require('os').tmpdir(), 'dt-hr-reports-16.06.xlsx'); await d6.saveAs(f6);
  const w6 = XLSX.readFile(f6, { cellDates: true }), a6 = XLSX.utils.sheet_to_json(w6.Sheets[w6.SheetNames[0]], { header: 1, raw: true }), h6 = a6[0];
  const b6 = a6.slice(1).filter(r => r[1] && !/^Total|^ആകെ/.test(String(r[0]))), tot6 = a6[a6.length - 1] || [], money6 = ['Gross', 'PF', 'ESI', 'Professional tax', 'TDS', 'Other deductions', 'Expense claims repaid', 'Net pay'];
  expect('16.06 in Excel: the headings', h6.join('|') === 'Code|Name|Department|Kind of run|Days paid|' + money6.join('|'), h6);
  expect('16.06 in Excel: two rows, amounts are numbers, the kind of run in words', b6.length === 2 && b6.every(r => money6.every(l => typeof r[h6.indexOf(l)] === 'number') && r[h6.indexOf('Kind of run')] === ml['opt.regular']), b6);
  expect('16.06 in Excel: the totals row: gross ₹45,000, PF ₹5,400, ESI ₹150', tot6[0] === M('field.total_short') && tot6[h6.indexOf('Gross')] === 45000 && tot6[h6.indexOf('PF')] === 5400 && tot6[h6.indexOf('ESI')] === 150, tot6);
  await k.done();
})();
