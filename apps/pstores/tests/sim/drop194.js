// Drop 19.4: the bank file for vendor payments from the payment queue. Figures by hand: Malabar Traders owes two bills, ₹11,800 and
// ₹5,900 = one row of ₹17,700 to its main account; Kochi Metals one bill of ₹2,360; Ravi Stores has no bank account and Fresh Farms is
// not verified, so both are listed apart. Total in the file ₹20,060.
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
const q = ok(api('payments.queue', {}, acc), 'queue');
check('the queue lists the five bills and Accounts may pay', ids.every(i => q.rows.some(r => r.id === i)) && q.canPay);

check('nothing ticked: refused', !api('payments.bankFile', { ids: [] }, acc).ok);
check('a storekeeper may not make the file', !api('payments.bankFile', { ids }, store).ok);
const f = ok(api('payments.bankFile', { ids }, acc), 'file');
const lines = f.csv.split('\n');
check('two vendors in the file, ₹20,060', f.count === 2 && f.total === 20060 && lines.length === 3, [f.count, f.total]);
check('Malabar Traders: one row, its main account, ₹17,700, the two bills', lines.includes("Malabar Traders,'50100012345678,HDFC0001234,17700.00,\"Bills MT-1, MT-2\""), lines);
check('Kochi Metals: the holder\'s name, its IFSC, ₹2,360', lines.includes("Kochi Metals Pvt Ltd,'1234567890,SBIN0001234,2360.00,Bills KM-9"), lines);
check('listed apart: Ravi Stores (no bank account) and Fresh Farms (not verified)', f.missing.length === 2 && f.missing.some(m => m.vendor === 'Ravi Stores' && /No bank account/.test(m.why) && m.amount === 1000) && f.missing.some(m => m.vendor === 'Fresh Farms' && /not verified/.test(m.why)), f.missing);
check('the file is in the edit log as an export', Store.find('wf.audit_log', l => l.action === 'export' && /Vendor bank file made \(2 vendors, 20060.00\)/.test(l.reason || '')).length === 1);
check('nothing is paid by making the file: the bills are still open', ids.every(i => Number(Store.get('fin.open_item', i).balance) > 0));
done();
