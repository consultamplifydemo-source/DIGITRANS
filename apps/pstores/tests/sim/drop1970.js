// Drop 19.70: the bank file in the layout of the bank account it is paid from. On drop194's vendors and bills: the standard layout
// at first; a pipe-separated .txt layout without headings, with our account, NEFT/RTGS by amount (RTGS from ₹2,00,000), the date,
// a name cut to 10 and fixed text; refused until our account number is entered; another bank account keeps the standard file.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts Manager', 'meera194@demo.in', ['ACC_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya194@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar194@demo.in', ['STOREKEEPER']);
const accU = Auth.user(acc);
const bank = (holder, no, o) => Object.assign({ holder_name: holder, account_no: no, account_no_confirm: no, ifsc: 'HDFC0001234', bank_name: 'HDFC Bank', branch_name: 'Kochi', is_primary: true }, o || {});
const vendor = (name, phone, banks, verify) => {
  const p = ok(api('parties.save', Object.assign(party({ name, phone, customer: false, vendor: true }), banks ? { banks } : {}), pexec), name).party;
  if (verify) ok(api('parties.verify', { id: p.id, version: Store.get('mdm.party', p.id).version }, acc), 'verify ' + name);
  return p;
};
const A = vendor('Malabar Traders', '9847019401', [bank('Malabar Traders', '50100012345678'), bank('Malabar Traders old', '50100099999999', { is_primary: false })], true);
const B = vendor('Kochi Metals', '9847019402', [bank('Kochi Metals Pvt Ltd', '1234567890', { ifsc: 'SBIN0001234' })], true);
const C = vendor('Ravi Stores', '9847019403', null, true);
const D = vendor('Fresh Farms', '9847019404', [bank('Fresh Farms', '777788889999')], false);
const due = new Date(dtDay_().getTime() + 5 * 864e5), bill = (p, no, amt) => { dtOpeningDue_(accU, Store.get('mdm.party', p.id), 'payable', no, dtDay_(), due, amt); return Store.find('fin.open_item', o => o.document_no === no)[0].id; };   // opening dues: real open items with their journal
const ids = [bill(A, 'MT-1', 11800), bill(A, 'MT-2', 5900), bill(B, 'KM-9', 2360), bill(C, 'RS-4', 1000), bill(D, 'FF-2', 500)];
// ================= Drop 19.70: the bank file in each bank account's own layout
check('a bank file layout on each of our bank accounts', Config.table('mdm.bank_account').cols.some(c => c.n === 'payment_file_layout'));
const today = Utilities.formatDate(dtDay_(), 'Asia/Kolkata', 'dd/MM/yyyy');
let coa = ok(api('banks.list', {}, acc), 'coa');
const ourBank = coa.banks.find(b => b.kind !== 'cash');
check('the bank account shows the standard layout (as in Drop 19.4)', ourBank.layout && !ourBank.customLayout && ourBank.layout.cols.map(c => c.f).join() === 'name,account,ifsc,amount,narration' && coa.banks.find(b => b.kind === 'cash').layout === null, ourBank);
const lay = { sep: '|', header: false, excelText: false, date: 'dd/MM/yyyy', ext: 'txt', cols: [
  { f: 'type', h: 'Txn' }, { f: 'debit_account', h: 'Debit' }, { f: 'amount', h: 'Amt' }, { f: 'date', h: 'Date' }, { f: 'name', h: 'Name', max: 10 }, { f: 'account', h: 'Acc' }, { f: 'ifsc', h: 'IFSC' },
  { f: 'narration', h: 'Remarks', max: 20 }, { f: 'text', h: 'Product', v: 'VENDPAY' }, { f: 'email', h: 'Mail' }] };
let r = api('banks.layout', { id: ourBank.id, version: ourBank.version, layout: Object.assign({}, lay, { sep: 'x' }) }, acc);
check('an unknown separator is refused', !r.ok && /sep/.test(JSON.stringify(r.errors)));
r = api('banks.layout', { id: ourBank.id, version: ourBank.version, layout: Object.assign({}, lay, { cols: [{ f: 'text', h: 'X' }] }) }, acc);
check('fixed text with no text is refused', !r.ok && /colv0/.test(JSON.stringify(r.errors)));
r = api('banks.layout', { id: ourBank.id, version: ourBank.version, layout: lay }, store);
check('a storekeeper cannot set the layout', !r.ok);
r = api('banks.layout', { id: coa.banks.find(b => b.kind === 'cash').id, layout: lay }, acc);
check('a cash account has no bank file', !r.ok);
const saved = ok(api('banks.layout', { id: ourBank.id, version: ourBank.version, layout: lay }, acc), 'layout');
check('the layout is saved and in the edit log', saved.custom && saved.layout.sep === '|' && saved.layout.cols.length === 10 && Store.find('wf.audit_log', a => a.record_id === ourBank.id && /Bank file layout: Txn\|Debit/.test(a.reason || '')).length === 1);
r = api('payments.bankFile', { ids }, acc);
check('our account number is needed for the Debit column: refused with where to enter it', !r.ok && /our account number/.test(JSON.stringify(r.errors)) && /Bank and cash accounts/.test(JSON.stringify(r.errors)), r.errors);
coa = ok(api('banks.list', {}, acc), 'coa');
const ob = coa.banks.find(b => b.id === ourBank.id);
ok(api('banks.save', { id: ob.id, version: ob.version, name: ob.name, kind: ob.kind, bank_name: 'HDFC Bank', branch_name: 'Kochi', account_no: '000111222333', account_no_confirm: '000111222333', ifsc: 'HDFC0000001', upi_id: ob.upi, is_default_receipt: ob.defaultReceipt }, acc), 'our account no');
const big = bill(B, 'KM-10', 200000);
const f2 = ok(api('payments.bankFile', { ids: ids.concat([big]) }, acc), 'file 2');
const l2 = f2.csv.split('\n');
const mail = id => dtPartyContacts_(id).email;
check('the file is .txt, no heading line, two vendors', /\.txt$/.test(f2.fileName) && f2.mime === 'text/plain' && l2.length === 2 && f2.custom, [f2.fileName, l2.length]);
check('Malabar Traders in the bank\'s layout: NEFT, our account, ₹17,700, the date, the name cut to 10, remarks cut to 20, fixed text',
  l2[0] === ['NEFT', '000111222333', '17700.00', today, 'Malabar Tr', '50100012345678', 'HDFC0001234', 'Bills MT-1, MT-2', 'VENDPAY', mail(A.id)].join('|'), l2[0]);
check('Kochi Metals: ₹2,02,360 goes as RTGS', l2[1].split('|')[0] === 'RTGS' && l2[1].split('|')[2] === '202360.00', l2[1]);
// a second bank account with no layout of its own: the file from it is the standard one
const nb = ok(api('banks.save', { name: 'SBI current', kind: 'current', bank_name: 'State Bank of India', branch_name: 'Kochi', account_no: '30999888777', account_no_confirm: '30999888777', ifsc: 'SBIN0001234' }, acc), 'second bank');
const sbi = nb.banks.find(b => b.name === 'SBI current');
const f3 = ok(api('payments.bankFile', { ids, bank_account_id: sbi.id }, acc), 'file 3');
check('paid from SBI: the standard layout (heading line, comma, .csv)', /\.csv$/.test(f3.fileName) && f3.csv.split('\n')[0] === 'Beneficiary name,Account number,IFSC,Amount,Narration' && !f3.custom, f3.csv.split('\n')[0]);
check('the edit log names the account it is paid from', Store.find('wf.audit_log', l => l.action === 'export' && / from SBI current$/.test(l.reason || '')).length === 1);
const f4 = ok(api('payments.bankFile', { ids: [ids[2]] }, acc), 'file 4');
check('one vendor, one line, ten fields', f4.csv.split('\n')[0].split('|').length === 10);
const back = ok(api('banks.layout', { id: ourBank.id, version: Store.get('mdm.bank_account', ourBank.id).version, layout: null }, acc), 'standard');
check('Use the standard layout: back to the Drop 19.4 file', !back.custom && back.layout.sep === ',' && ok(api('payments.bankFile', { ids }, acc), 'f5').csv.split('\n')[0] === 'Beneficiary name,Account number,IFSC,Amount,Narration');

// ---- the screens: Company › the bank account (pstores) › Bank file layout, in Malayalam; the queue picks the account
const uikit = require('./uikit.js');
(async () => {
  const u = ok(api('users.save', { name: 'Anu Accounts', login: 'anu1970@demo.in', roles: ['ACC_MGR'] }, dt), 'anu'); const anu = signInAs('anu1970@demo.in', u.tempPin, '583970');
  ok(api('user.language', { lang: 'ml' }, anu), 'ml');
  const k = await uikit('1970');
  await k.signIn('anu1970@demo.in', '583970'); await k.go('company', 2500);   // pstores: the bank accounts are on the Company page
  await k.p.evaluate(id => bankForm(id), ourBank.id); await k.wait(400);
  let t = await k.p.textContent('#modal');
  k.expect('the bank account has Bank file layout · standard (Malayalam)', t.includes('ബാങ്ക് ഫയൽ ഘടന') && t.includes('സാധാരണ'), t.slice(-200));
  await k.p.evaluate(id => bkfOpen(id), ourBank.id); await k.wait(400);
  k.expect('the editor shows the five standard columns and a preview line', await k.p.evaluate(() => S.bkf.lay.cols.length) === 5 && (await k.p.textContent('#modal pre')).includes("Sample Traders,'123456789012,SBIN0001234,25000.00"));
  await k.p.selectOption('#bkf_sep', '|'); await k.wait(300);
  await k.p.click('#modal button:has-text("കോളം ചേർക്കുക")'); await k.wait(300);
  await k.p.fill('#bkfv5', 'NEFT'); await k.p.fill('#bkfh5', 'Mode');
  k.expect('the preview follows: pipe-separated', (await k.p.textContent('#modal pre')).includes('Sample Traders|'));
  k.expect('the editor fits a phone', await k.fits()); await (await k.p.$('#modal')).screenshot({ path: require('path').join(__dirname, 'a1970-1-layout.png') });
  await k.p.click('#modal button.btn:not(.ghost):has-text("' + (await k.p.evaluate(() => I('save').caption)) + '")'); await k.wait(1200);
  const st = JSON.parse(Store.get('mdm.bank_account', ourBank.id).payment_file_layout || 'null');
  k.expect('saved from the screen: pipe, six columns, the last fixed text NEFT', st && st.sep === '|' && st.cols.length === 6 && st.cols[5].f === 'text' && st.cols[5].v === 'NEFT' && st.cols[5].h === 'Mode', st);
  await k.go('queue', 2000);
  k.expect('the payment queue asks which bank account the file is from', !!(await k.p.$('#pq_from')));
  k.expect('the queue fits a phone', await k.fits()); await k.shot('2-queue');
  done(); await k.done();
})();
