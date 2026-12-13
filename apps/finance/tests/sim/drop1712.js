// Drop 17.12: interest on input GST held back after 180 days (rule 37, section 50(3)), offered on the GSTR-3B set-off.
// Figures by hand: a steel rack bought 100 at ₹300 from a Kerala vendor, CGST 2,700 + SGST 2,700 = GST ₹5,400, dated 200 days ago.
// The credit counts as used on the GSTR-3B due date of the bill's month (the 20th of the next month; for a quarterly filer in
// Kerala the 22nd of the month after the quarter). Interest = 5,400 × rate × days ÷ 365 from that day to the reversal, to the rupee.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1712@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1712@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1712@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1712@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar1712@demo.in', ['STOREKEEPER']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const co = Store.all('mdm.company')[0].id;
const userOf = tok => { const me = ok(api('me', {}, tok), 'me'); return Auth.context(Store.get('mdm.user', me.id), Store.all('mdm.company')[0], ''); };
const today = dtYmd_(dtDay_()), P = today.slice(0, 7), G = '32AAACD1234E1Z5';
const accU = userOf(acc);
// by hand: whole days between two YYYY-MM-DD dates, the month after a YYYY-MM, interest to the rupee
const days = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8))) / 864e5);
const nextMonth = m => { let y = +m.slice(0, 4), n = +m.slice(5) + 1; if (n > 12) { n = 1; y++; } return y + '-' + String(n).padStart(2, '0'); };
const interest = (gst, pct, d) => d > 0 ? Math.round(gst * pct / 100 * d / 365) : 0;

// ================= set-up (as in drop177)
check('dictionary dd-1.80 and the rate setting at 18 %, on the Settings page under payments', DT.DD_VERSION === 'finance-1.1' && Config.setting(co, 'gst.rule37_interest_pct', '') === '18' &&
  ok(api('settings.list', {}, sup), 's').settings.some(x => x.key === 'gst.rule37_interest_pct' && x.group === 'payments'));
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: G, branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const V1 = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847001712', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V1.id, version: Store.get('mdm.party', V1.id).version }, acc), 'verify');
// Finance app: no purchase orders, receipts or supplier bills here; the same purchase is an expense bill from the vendor to
// 5200 Purchases and services: 100 at ₹300 = 30,000 + GST 18 % = 35,400, its input GST 5,400 as before.
{ let e = ok(api('vouchers.save', { kind: 'expense_bill', voucher_date: today, narration: 'Steel racks', party_id: V1.id, vendor_bill_no: 'KM-1712', vendor_bill_date: today, lines: [{ ledger_id: Store.find('mdm.ledger', l => String(l.code) === '5200')[0].id, amount: 30000, tax_code_id: g18 }] }, acct), 'bill');
  e = Store.get('fin.voucher', e.id); ok(api('vouchers.post', { id: e.id, version: e.version }, acc), 'post bill'); }
const oi = () => Store.find('fin.open_item', o => o.side === 'payable' && o.kind === 'bill' && /KM-1712/.test(o.document_no))[0];
const oldDay = new Date(dtDay_().getTime() - 200 * 864e5), D = dtYmd_(oldDay);
Tx.run('t', accU, tx => tx.update('fin.open_item', oi().id, { document_date: oldDay }));
setS('gst.itc_2b_only', 'no');
const get = p => ok(api('gst.get', Object.assign({ period: P }, p || {}), acc), 'gst.get');
check('before anything is held back: no interest card', get().int37 === null);
check('unpaid 200 days: held back', dtItcHoldNightly_(accU) === 1);

// ================= 1. the interest on the reversal
const due = nextMonth(D.slice(0, 7)) + '-20', d1 = days(due, today), want = interest(5400, 18, d1);
let g = get(), x = g.int37;
check('one reversal listed: the bill, GST 5,400, from the GSTR-3B due date of its month to today', !!x && x.rows.length === 1 && x.rows[0].no === oi().document_no && x.rows[0].gst === 5400 && x.rows[0].from === due && x.rows[0].to === today, x);
check('…days ' + d1 + ', interest ₹' + want + ' at 18 %, and the total', x.rows[0].days === d1 && x.rows[0].interest === want && x.total === want && x.pct === 18, x && x.rows[0]);
check('the accountant sees the card too (the set-off is the Accounts Manager\'s)', !!ok(api('gst.get', { period: P }, acct), 'g').int37);

// ================= 2. Use this: the set-off takes the figure as its interest and the challan includes it
const before = g.shortTotal;
g = get({ interest: x.total });
check('the set-off working takes the interest and it is added to what the challan pays', g.cash.interest === want && Math.round((g.shortTotal - before) * 100) / 100 === want, [g.cash.interest, before, g.shortTotal]);
check('another figure typed by Accounts wins (the CA\'s word)', get({ interest: 999 }).cash.interest === 999);

// ================= 3. credit brought back carries no interest
Tx.run('t', accU, tx => tx.update('fin.open_item', oi().id, { balance: 17700 }));
check('half paid: credit brought back', dtItcHoldNightly_(accU) === 1 && Store.find('fin.itc_reversal', r => r.kind === 'rule37_reclaim').length === 1);
x = get().int37;
check('the reclaim adds no row and no interest', x.rows.length === 1 && x.total === want, x);

// ================= 4. the rate setting
setS('gst.rule37_interest_pct', '24');
check('at 24 %: ₹' + interest(5400, 24, d1), get().int37.total === interest(5400, 24, d1));
setS('gst.rule37_interest_pct', '0');
check('at 0: the card is hidden', get().int37 === null);
setS('gst.rule37_interest_pct', '18');

// ================= 5. a quarterly filer: the 22nd (Kerala) of the month after the quarter
const m = +D.slice(5, 7), qEnd = D.slice(0, 5) + String(m + (3 - m % 3) % 3).padStart(2, '0'), qStart = D.slice(0, 5) + String(+qEnd.slice(5) - 2).padStart(2, '0');
setS('gst.quarterly_from', qStart);
const dueQ = nextMonth(qEnd) + '-22', dQ = days(dueQ, today);
x = get().int37;
check('quarterly from ' + qStart + ': from ' + dueQ + ', ' + dQ + ' days, ₹' + interest(5400, 18, dQ), !!x && x.rows[0].from === dueQ && x.rows[0].days === dQ && x.total === interest(5400, 18, dQ), x && x.rows[0]);
setS('gst.quarterly_from', '2099-04');   // quarterly filing off again (from a far month)

// ================= 6. a reversal before the due date carries none
const rv = Store.find('fin.itc_reversal', r => r.kind === 'rule37_reverse')[0];
Tx.run('t', accU, tx => tx.update('fin.itc_reversal', rv.id, { document_date: dtDay_() }));   // as if the bill were this month's: its 3B is not due yet
x = get().int37;
check('the credit was not used yet: 0 days, no interest', x.rows[0].days === 0 && x.rows[0].interest === 0 && x.total === 0, x && x.rows[0]);

done();
