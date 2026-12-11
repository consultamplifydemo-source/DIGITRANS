// Drop 19.88: the vendor portal gains the vendor's statement of account and dispatch notices; Accounts match a vendor's own statement.
// Kochi Metals: order of 100 racks at ₹100 (₹11,800); 60 received and billed (KM-1, ₹7,080); ₹5,000 paid.
// On the portal the vendor sees the bill, the payment and ₹2,080 still owed to them; they send a dispatch notice for the other 40
// (vehicle KL07AB1234, LR 5521): the order's raiser is told and the gate shows it as on the way.
// Their statement (KM-1 ₹7,080; payment ₹5,000; KM-9 ₹1,180 we do not have) is matched: two lines agree, KM-9 is only theirs,
// their balance ₹3,260 against ours ₹2,080: ₹1,180 apart.
const { check, signInAs, addUser, party, done, approvedPo } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1988@demo.in', ['CLIENT_SUPER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera1988@demo.in', ['ACC_MGR']);
const acct = addUser(dt, 'Biju Accountant', 'biju1988@demo.in', ['ACCOUNTANT']);
const pexec = addUser(dt, 'Priya Purchase', 'priya1988@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Kumar Store', 'kumar1988@demo.in', ['STOREKEEPER']);
const today = dtYmd_(dtDay_());
ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home gstin');
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: Store.get('mdm.item', it.id).version }, acct), 'v');
const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847001988', customer: false, vendor: true }), pexec), 'v').party;
ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
const vend = dtVendorByParty_(V.id); Tx.run('t', Auth.user(sup), tx => tx.update('mdm.vendor', vend.id, { status: 'active' }));
const po = approvedPo(ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: V.id, expected_date: today, lines: [{ item_id: it.id, qty: 100, rate: 100 }] }, pexec), 'po').order.id }, pexec), 'submit').order, pexec);
ok(api('grn.create', { poId: po.id, lines: po.lines.map(l => ({ poLineId: l.id, qty: 60 })) }, store), 'grn');
ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'KM-1', vendor_bill_date: today, vendor_gstin: '32AAACK1234F1Z1', lines: [{ poLineId: po.lines[0].id, qty: 60, rate: 100 }] }, acct), 'bill');
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
ok(api('payments.create', { partyId: V.id, amount: 5000, mode: 'neft_rtgs', instrument_no: 'UTR88', payment_date: today, bank_account_id: bank.id }, acct), 'pay');
const token = /[?&]v=([A-Za-z0-9_\-]+)/.exec(ok(api('vendors.portalLink', { partyId: V.id }, pexec), 'link').url)[1];

// the statement on the portal
const st = ok(api('portal.v.statement', { token }), 'statement');
check('the vendor sees the bill and the payment, and ₹2,080 still owed to them', st.lines.length === 2 && st.lines.some(l => /KM-1/.test(l.document) && l.credit === 7080) && st.lines.some(l => l.debit === 5000) && st.closing === 2080, st);
check('and what is unpaid: KM-1, ₹2,080', st.unpaid.length === 1 && st.unpaid[0].balance === 2080, st.unpaid);
check('nothing of other vendors or of the company\'s own people', !JSON.stringify(st).includes('Ravi') && !('canEmail' in st));

// a dispatch notice
let r = api('portal.v.dispatch', { token, poId: po.id, dispatched_on: today, vehicle_no: 'kl07ab1234', lr_no: '5521', transporter: 'Fast Lorry', lines: [{ poLineId: po.lines[0].id, qty: 50 }] });
check('more than is still due (40) is refused', !r.ok && /40/.test(JSON.stringify(r.errors)), r.errors);
r = ok(api('portal.v.dispatch', { token, poId: po.id, dispatched_on: today, expected_on: today, vehicle_no: 'kl07ab1234', lr_no: '5521', transporter: 'Fast Lorry', lines: [{ poLineId: po.lines[0].id, qty: 40 }], note: 'Two bundles' }), 'dispatch');
check('the notice is kept and shown on the order', r.dispatches && r.dispatches.length === 1 && r.dispatches[0].vehicle === 'KL07AB1234' && r.dispatches[0].lines[0].qty === 40, r.dispatches);
const raiser = Auth.user(pexec);
check('the order\'s raiser is told', Store.find('wf.notification', n => n.recipient_id === raiser.id && /dispatched/i.test(n.body) && /KL07AB1234/.test(n.body)).length === 1);
const ge = ok(api('gate.expected', {}, store), 'gate').orders.find(o => o.id === po.id);
check('the gate shows the order as on the way: vehicle and LR', ge && ge.dispatched && ge.dispatched.vehicle === 'KL07AB1234' && ge.dispatched.lr === '5521', ge && ge.dispatched);
const pg = ok(api('po.get', { id: po.id }, pexec), 'po').order;
check('the order shows the dispatch notice to staff', pg.dispatches && pg.dispatches.length === 1, pg.dispatches);
check('a vendor cannot send a notice for another vendor\'s order', (() => { const V2 = ok(api('parties.save', party({ name: 'Other Steel', gstin: '32AAACO1234F1Z5', phone: '9847001989', customer: false, vendor: true }), pexec), 'v2').party; ok(api('parties.verify', { id: V2.id, version: Store.get('mdm.party', V2.id).version }, acc), 'vf2'); const v2 = dtVendorByParty_(V2.id); Tx.run('t', Auth.user(sup), tx => tx.update('mdm.vendor', v2.id, { status: 'active' })); const t2 = /[?&]v=([A-Za-z0-9_\-]+)/.exec(ok(api('vendors.portalLink', { partyId: V2.id }, pexec), 'l2').url)[1]; return !api('portal.v.dispatch', { token: t2, poId: po.id, dispatched_on: today, lines: [{ poLineId: po.lines[0].id, qty: 1 }] }).ok; })());

ok(api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 40 }] }, store), 'grn2');
check('once received, the order is no longer shown as on the way', !ok(api('gate.expected', {}, store), 'g2').orders.some(o => o.id === po.id && o.dispatched) && Store.find('purchase.dispatch_notice', x => x.purchase_order_id === po.id)[0].status === 'arrived');

// matching the vendor's own statement
const m = ok(api('statements.match', { partyId: V.id, rows: [{ date: today, document: 'KM-1', debit: 7080, credit: 0 }, { date: today, document: 'UTR88', debit: 0, credit: 5000 }, { date: today, document: 'KM-9', debit: 1180, credit: 0 }] }, acct), 'match');
check('two lines agree; KM-9 is only on theirs; nothing only on ours', m.matched.length === 2 && m.onlyTheirs.length === 1 && m.onlyTheirs[0].document === 'KM-9' && m.onlyOurs.length === 0, m);
check('their balance ₹3,260, ours ₹2,080: ₹1,180 apart', m.theirBalance === 3260 && m.ourBalance === 2080 && m.difference === 1180, [m.theirBalance, m.ourBalance, m.difference]);
check('the storekeeper may not match statements', !api('statements.match', { partyId: V.id, rows: [] }, store).ok);
done();
