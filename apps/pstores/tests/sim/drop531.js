// Drop 5.3.1: vendor TDS under the Income-tax Act 2025. From 1 April 2026 the 1961 sections (194C…) are rows of the table in
// section 393(1) (rates unchanged, per the Income Tax Department's TDS rates for tax year 2026-27). Seeded codes are relabelled
// in place and keep the old section; a bill dated before 1 April 2026 still shows its 1961 section in the TDS register.
// Purchase & Stores app: it is installed fresh with the 2025 names, so there is no older install to relabel (section 2 of the
// full system's test is left out), and the 194A interest code belongs to the loans of the Accounts app (eight codes, not nine).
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
check('dictionary dd-1.32: the TDS section holds a row of section 393, and the 1961 section is kept', Config.table('mdm.tax_code').cols.some(c => c.n === 'old_section'));
check('eight TDS codes under section 393(1), each with the 1961 section it replaced, rates unchanged (no 194A: loans are not in the app)', tds().length === 8 &&
  rowsOf() === ['393(1) 1(ii)|194H|2', '393(1) 2(ii)|194I|10', '393(1) 2(ii)|194I|2', '393(1) 6(i)|194C|1', '393(1) 6(i)|194C|2', '393(1) 6(iii)|194J|10', '393(1) 6(iii)|194J|2', '393(1) 8(ii)|194Q|0.1'].sort().join(','), rowsOf());
check('names say both: TDS 393(1) 6(i) contractor (others) 2% (was 194C)', byOld('194C', 'others').name === 'TDS 393(1) 6(i) contractor (others) 2% (was 194C)');
check('limits unchanged: contractor ₹30,000 a bill / ₹1,00,000 a year; goods only above ₹50 lakh', Number(byOld('194C', 'others').threshold_single) === 30000 && Number(byOld('194C', 'others').threshold_annual) === 100000 &&
  byOld('194Q').threshold_mode === 'annual_excess' && Number(byOld('194Q').threshold_annual) === 5000000);
check('the 1961 section shows on a bill dated before 1 April 2026, the 2025 row from then on', dtTdsSectionOn_(byOld('194C', 'others'), '2026-03-31') === '194C' && dtTdsSectionOn_(byOld('194C', 'others'), '2026-04-01') === '393(1) 6(i)');

// ================= 2. (the full system relabels an older install's 1961 codes here: the app has no install from before Drop 5.3.1)
const v = ok(api('parties.save', party({ name: 'Raju Builders', phone: '9847000123', pan: 'ABCPR1234K', customer: false, vendor: true }), pexec), 'vendor').party;
const c194 = byOld('194C', 'others');
ok(editParty(acct, v.id, b => { b.vendor.tds_tax_code_id = c194.id; }), 'vendor code');
check('the vendor\'s section follows its code', Store.find('mdm.vendor', x => x.party_id === v.id)[0].tds_section === '393(1) 6(i)', Store.find('mdm.vendor', x => x.party_id === v.id)[0].tds_section);
const snap = rowsOf();
setupAll(); Store.forget('mdm.tax_code');
check('a second setupAll changes nothing', rowsOf() === snap && tds().length === 8);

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
