// Drop 5.3.1: vendor TDS under the Income-tax Act 2025. From 1 April 2026 the 1961 sections (194C…) are rows of the table in
// section 393(1) (rates unchanged, per the Income Tax Department's TDS rates for tax year 2026-27). Seeded codes are relabelled
// in place and keep the old section; a bill dated before 1 April 2026 still shows its 1961 section in the TDS register.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACC_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const A = Store.all('mdm.company')[0];
const tds = () => Store.find('mdm.tax_code', t => t.kind === 'tds');
const byOld = (o, payee) => tds().find(t => t.old_section === o && (!payee || t.payee_kind === payee));
const rowsOf = (cfg) => tds().map(t => t.section + '|' + t.old_section + '|' + t.rate).sort().join(',');

// ================= 1. a fresh install
check('dictionary dd-1.32: the TDS section holds a row of section 393, and the 1961 section is kept', Number(DT.DD_VERSION) >= 1.32 && Config.table('mdm.tax_code').cols.some(c => c.n === 'old_section'));
check('nine TDS codes under section 393(1), each with the 1961 section it replaced, rates unchanged', tds().length === 9 &&
  rowsOf() === ['393(1) 1(ii)|194H|2', '393(1) 2(ii)|194I|10', '393(1) 2(ii)|194I|2', '393(1) 5(iii)|194A|10', '393(1) 6(i)|194C|1', '393(1) 6(i)|194C|2', '393(1) 6(iii)|194J|10', '393(1) 6(iii)|194J|2', '393(1) 8(ii)|194Q|0.1'].sort().join(','), rowsOf());
check('names say both: TDS 393(1) 6(i) contractor (others) 2% (was 194C)', byOld('194C', 'others').name === 'TDS 393(1) 6(i) contractor (others) 2% (was 194C)');
check('limits unchanged: contractor ₹30,000 a bill / ₹1,00,000 a year; goods only above ₹50 lakh', Number(byOld('194C', 'others').threshold_single) === 30000 && Number(byOld('194C', 'others').threshold_annual) === 100000 &&
  byOld('194Q').threshold_mode === 'annual_excess' && Number(byOld('194Q').threshold_annual) === 5000000);
check('the 1961 section shows on a bill dated before 1 April 2026, the 2025 row from then on', dtTdsSectionOn_(byOld('194C', 'others'), '2026-03-31') === '194C' && dtTdsSectionOn_(byOld('194C', 'others'), '2026-04-01') === '393(1) 6(i)');

// ================= 2. an install from before: its codes still under the 1961 names
const before = tds().map(t => ({ id: t.id, row: Object.assign({}, t) }));
const OLD = { '393(1) 6(i)|individual_huf': ['194C', 'TDS 194C contractor (individual or HUF) 1%'], '393(1) 6(i)|others': ['194C', 'TDS 194C contractor (others) 2%'] };
Store.apply('mdm.tax_code', [], tds().map(t => { const r = Object.assign({}, t); delete r._row; const n = TDS_CODES_.find(x => x[1] === t.name); r.name = n[8]; r.section = n[7]; r.old_section = ''; return { id: t.id, row: r }; }));
Tx._raw('mdm.tax_code', [{ company_id: A.id, name: 'TDS 194A interest (our own)', kind: 'tds', section: '194A', rate: 10, payee_kind: 'any', threshold_mode: 'single_or_annual', valid_from: new Date(2025, 3, 1) }]);
Store.forget('mdm.tax_code');
const v = ok(api('parties.save', party({ name: 'Raju Builders', phone: '9847000123', pan: 'ABCPR1234K', customer: false, vendor: true }), pexec), 'vendor').party;
const c194 = tds().find(t => t.name === 'TDS 194C contractor (others) 2%');
ok(editParty(acct, v.id, b => { b.vendor.tds_tax_code_id = c194.id; }), 'vendor code');
const vrow = Store.find('mdm.vendor', x => x.party_id === v.id)[0];
Store.apply('mdm.vendor', [], [{ id: vrow.id, row: Object.assign({}, vrow, { tds_section: '194C' }) }]); Store.forget('mdm.vendor');
check('set up as an older install: 1961 names, the vendor on 194C, plus a code the client added', c194.section === '194C' && Store.find('mdm.vendor', x => x.party_id === v.id)[0].tds_section === '194C' && tds().length === 10);
setupAll();
['mdm.tax_code', 'mdm.vendor'].forEach(t => Store.forget(t));
check('setupAll relabels them in place: no new codes, the same ids', tds().length === 10 && Store.get('mdm.tax_code', c194.id).section === '393(1) 6(i)' && Store.get('mdm.tax_code', c194.id).old_section === '194C' &&
  Store.get('mdm.tax_code', c194.id).name === 'TDS 393(1) 6(i) contractor (others) 2% (was 194C)');
check('the vendor\'s section follows its code', Store.find('mdm.vendor', x => x.party_id === v.id)[0].tds_section === '393(1) 6(i)');
check('the code the client added is left alone', tds().find(t => t.name === 'TDS 194A interest (our own)').section === '194A');
const snap = rowsOf();
setupAll(); Store.forget('mdm.tax_code');
check('a second setupAll changes nothing', rowsOf() === snap && tds().length === 10);

// ================= 3. a bill: preview, journal narration, register
Store.apply('cfg.settings', [], Store.find('cfg.settings', x => x.key === 'tds.enabled' && x.company_id === A.id).map(x => ({ id: x.id, row: Object.assign({}, x, { value: 'yes' }) }))); Store.forget('cfg.settings');
const u = Jobs.sysUser(A.id);
const t = dtTdsFor_(u, v.id, 40000, dtDay_());
check('a ₹40,000 bill: 2% = ₹800 under 393(1) 6(i)', t.amount === 800 && t.tc.section === '393(1) 6(i)', t);
check('its journal line says TDS 393(1) 6(i) @ 2%', dtTdsLine_(u, t, dtParty_(v.id)).line_narration === 'TDS 393(1) 6(i) @ 2%');
const noPan = ok(api('parties.save', party({ name: 'Mani Works', phone: '9847000124', customer: false, vendor: true }), pexec), 'no pan').party;
ok(editParty(acct, noPan.id, b => { b.vendor.tds_tax_code_id = c194.id; }), 'code2');
const t2 = dtTdsFor_(u, noPan.id, 40000, dtDay_());
check('no PAN: 20%, without the 1961 section number', t2.rate === 20 && t2.note === 'No PAN: 20%', t2.note);
const bill = (no, ymd) => ({ company_id: A.id, branch_id: u.branchId, bill_no: no, vendor_bill_no: 'RB-' + no, vendor_bill_date: new Date(ymd + 'T00:00:00+05:30'), vendor_party_id: v.id, purchase_order_id: '', taxable_value: 40000, tax_total: 0, round_off: 0, total_value: 40000,
  due_date: new Date(), match_status: 'matched', status: 'posted', tds_tax_code_id: c194.id, tds_base: 40000, tds_rate: 2, tds_amount: 800 });
Tx._raw('purchase.supplier_bill', [bill('PB-1', '2026-03-20'), bill('PB-2', dtYmd_(new Date()))]); Store.forget('purchase.supplier_bill');
const reg = ok(api('registers.run', { id: 'tds', from: '2026-03-01', to: dtYmd_(new Date()) }, acct), 'register');
const old = reg.rows.find(r => r.doc.indexOf('PB-1') >= 0), now = reg.rows.find(r => r.doc.indexOf('PB-2') >= 0);
check('register 10.24: the March 2026 bill shows 194C; today\'s shows 393(1) 6(i), was 194C', old.section === '194C' && !old.was && now.section === '393(1) 6(i)' && now.was === '194C', [old.section, old.was, now.section, now.was]);
check('the register note names Form 140 (was 26Q)', /Form 140 \(was 26Q\)/.test(reg.note));
done();
