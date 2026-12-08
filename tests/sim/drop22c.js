// Drop 22 task 8: Excel and PDF from the registers. Runs drop5's data first (like pdfall.js), then for every register the DigiTrans
// account can run: registers.pdf gives a PDF (in the simulator: the HTML) holding the register's title, every row's first column and the
// money totals of registers.run; refused without a register right, for a register of a hidden part, and for an unknown register.
const path = require('path');
let fails = 0, passes = 0;
const check = (name, cond, detail) => { if (cond) passes++; else { fails++; console.log('FAIL ' + name + '  ' + String(JSON.stringify(detail)).slice(0, 500)); } };
process.on('beforeExit', () => {
  if (process.__c22) return; process.__c22 = true;
  const { signInAs, addUser } = require('./lib.js');
  const u = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
  Store.apply('mdm.user', [], [{ id: u.id, row: Object.assign({}, u, { pin_hash: dtHashSecret_('111222', u.pin_salt || 's'), pin_salt: u.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
  Store._memo = {}; const dt = api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }).data.token;
  const html = d => Buffer.from(d.dataUrl.split(',')[1], 'base64').toString('utf8');
  const list = api('registers.list', {}, dt); check('registers listed', list.ok && list.data.registers.length > 20, list);
  let withRows = 0, bad = [];
  (list.data.registers || []).forEach(g => {
    const run = api('registers.run', { id: g.id }, dt), pdf = api('registers.pdf', { id: g.id }, dt);
    if (!run.ok) return;
    if (!pdf.ok || !/\.pdf$/.test(pdf.data.name) || !/^data:application\/pdf;base64,/.test(pdf.data.dataUrl)) { bad.push(g.no + ' no pdf ' + JSON.stringify(pdf).slice(0, 120)); return; }
    const h = html(pdf.data), r = run.data;
    if (h.indexOf(dtHtmlEsc_(r.title.toUpperCase())) < 0 || h.indexOf(g.no) < 0) bad.push(g.no + ' title');
    const first = r.columns[0];
    if (first && (first.kind || 'text') === 'text') r.rows.forEach(x => { if (x[first.k] && h.indexOf(dtHtmlEsc_(String(x[first.k]))) < 0) bad.push(g.no + ' row ' + x[first.k]); });
    r.columns.forEach(c => { if (c.total != null && h.indexOf(dtPdfN_(c.total)) < 0) bad.push(g.no + ' total ' + c.k + ' ' + dtPdfN_(c.total)); });
    if (r.rows.length) withRows++;
    if (h.indexOf('<td') >= 0 === false && r.rows.length) bad.push(g.no + ' no table');
  });
  check('every register: the PDF holds its title, every row\'s number and the totals (' + (list.data.registers || []).length + ' registers)', !bad.length, bad.slice(0, 6));
  check('some registers have rows (the test is not empty)', withRows >= 3, withRows);
  const grn = api('registers.pdf', { id: 'grn' }, dt); check('PDF has the letterhead (company name) and the period', grn.ok && html(grn.data).indexOf(dtHtmlEsc_(dtPdfCo_(undefined, '').name)) >= 0 && /Period|From/.test(html(grn.data)), grn.ok);
  check('an unknown register is refused', !api('registers.pdf', { id: 'nope' }, dt).ok);
  // fix round 1: capped, filters in words
  { const old = REG_PDF_MAX_; REG_PDF_MAX_ = 2;
    const big = (list.data.registers || []).map(g => ({ g, run: api('registers.run', { id: g.id }, dt) })).filter(x => x.run.ok && x.run.data.rows.length > 2)[0];
    check('a register with more than 2 rows exists for the cap test', !!big, 0);
    if (big) { const h = html(api('registers.pdf', { id: big.g.id }, dt).data), n = (h.match(/<tr>/g) || []).length;
      check('PDF cap: the note says first 2 rows, use Excel for all', /First 2 rows/.test(h) && /use Excel for all/.test(h), h.slice(-400));
      check('PDF cap: only the first 2 rows are printed (' + n + ' tr)', n < (big.run.data.rows.length + 1) + 8 && h.indexOf(dtHtmlEsc_(String(big.run.data.rows[2][big.run.data.columns[0].k]))) < 0 || big.run.data.rows[2][big.run.data.columns[0].k] == null, n); }
    REG_PDF_MAX_ = old;
    const small = api('registers.pdf', { id: 'po' }, dt); check('no note when the register fits', small.ok && !/use Excel for all/.test(html(small.data)), 0); }
  { const v = Store.all('mdm.party').filter(x => !x.deleted_at)[0], d = Store.all('mdm.department')[0];
    const h = html(api('registers.pdf', { id: 'po', vendor: v.id, dept: d.code, status: 'part_received' }, dt).data);
    check('filters are named, not ids: vendor name, department, status in words', h.indexOf(v.id) < 0 && h.indexOf(dtHtmlEsc_(dtParty_(v.id).name)) >= 0 && h.indexOf('Part received') >= 0 && h.indexOf('part_received') < 0, h.slice(0, 200)); }
  // rights
  const staff = addUser(dt, 'Plain Staff', 'plain22c@demo.in', ['STAFF']);
  const rs = api('registers.pdf', { id: 'grn' }, staff); check('no register right: refused', !rs.ok && rs.errors[0].code === 'no_access', rs);
  const pe = addUser(dt, 'Anu Purchase', 'anu22c@demo.in', ['PURCHASE_EXEC']);
  check('purchase executive may run and PDF a purchase register', api('registers.pdf', { id: 'po' }, pe).ok);
  // hidden part: desk product with receiving switched off, 10.03 (receiving) is refused, 10.01 allowed; DigiTrans never limited
  const ap = api('parts.apply', { product: 'desk', reason: 'Desk only' }, dt); check('parts.apply desk', ap.ok, ap);
  { const rf = api('parts.apply', { parts: { receiving: false }, reason: 'No receiving' }, dt); check('receiving switched off', rf.ok, rf); }   // Drop 23.7: the Purchase desk holds receiving
  const rg = api('registers.pdf', { id: 'grn' }, pe); check('hidden part: registers.pdf of 10.03 refused', !rg.ok && rg.errors[0].code === 'no_access', rg);
  check('hidden part: a register of a shown part still works', api('registers.pdf', { id: 'po' }, pe).ok);
  check('hidden part: the DigiTrans account is never limited', api('registers.pdf', { id: 'grn' }, dt).ok);
  console.log('drop22c: ' + passes + ' checks passed' + (fails ? ', ' + fails + ' FAILED' : ''));
  if (fails) process.exitCode = 1;
});
require(path.join(__dirname, 'drop5.js'));
