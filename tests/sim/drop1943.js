// Drop 19.43: the purchase order form's vendors carry their latest rating (Kerala 90, Cochin 60, Malabar none).
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1943@demo.in', ['CLIENT_SUPER']), pexec = addUser(dt, 'Priya Purchase', 'priya1943@demo.in', ['PURCHASE_EXEC']);
const prod = addUser(dt, 'Suresh Production', 'suresh1943@demo.in', ['PROD_SUP']), acct = addUser(dt, 'Biju Accounts', 'biju1943@demo.in', ['ACCOUNTANT']), accMgr = addUser(dt, 'Meera Accounts Manager', 'meera1943@demo.in', ['ACC_MGR']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const sys = Auth.user(sup), g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847194301'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847194302'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847194303');
const term = d => Store.find('mdm.payment_term', t => Number(t.days) === d)[0].id;
Tx.run('t', sys, tx => {
  [[A, '2026-09', 50], [A, '2026-10', 90], [B, '2026-10', 60]].forEach(([v, per, c]) => tx.insert('purchase.vendor_score', { vendor_party_id: v.id, period: per, deliveries: 3, composite: c, flagged: false }));
});
check('the weights are settings at 40, 20 and 40, under purchase', ['rfq.weight_delivery', 'rfq.weight_payment', 'rfq.weight_vendor'].every((k, i) => Config.setting(Store.all('mdm.company')[0].id, k, '') === ['40', '20', '40'][i]) &&
  ok(api('settings.list', {}, sup), 's').settings.filter(x => /^rfq\.weight_/.test(x.key) && x.group === 'purchase').length === 3);

const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
let rfq = ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id, C.id], reply_by: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10) }, pexec), 'rfq');
rfq = ok(api('rfq.issue', { id: rfq.id, version: rfq.version }, pexec), 'issue');
const rl = req.lines[0].id;
[[A, 190, 0, 7, 30], [B, 188, 500, 14, 60], [C, 195, 0, 21, 90]].forEach(([v, rate, fr, days, t]) => ok(api('quotes.save', { requestId: req.id, rfqId: rfq.id, vendorPartyId: v.id, freight: fr, delivery_days: days, payment_term_id: term(t), lines: [{ request_line_id: rl, rate }] }, pexec), 'q'));
const vs = ok(api('po.get', {}, pexec), 'pg').vendors, by = n => vs.find(x => x.name === n);
check('the order form lists Kerala 90, Cochin 60, Malabar none', by('Kerala Polymers').rating === 90 && by('Cochin Chemicals').rating === 60 && by('Malabar Resins').rating === null);
check('the RFQ form has the same', ok(api('rfq.get', { id: rfq.id }, pexec), 'rg').allVendors.find(x => x.name === 'Kerala Polymers').rating === 90);
done();
