// Drop 19.28: the RFQ evaluation sheet, one item (100 kg of resin), three quotes as in Drop 19.11. Figures by hand:
//   Kerala ₹19,000 landed (rank 1), 7 days, 30 days' credit, rating 90; Cochin ₹19,300 (rank 2; ₹188 net, the lowest rate), 14, 60, 60;
//   Malabar ₹19,500 (rank 3), 21, 90, new. Weights 40/20/40 (40 %, 20 %, 40 %):
//   Kerala delivery 100 → 40, credit 0 → 0, rating 90 → 36: 76; Cochin 50 → 20, 50 → 10, 60 → 24: 54; Malabar credit 100 → 33.3 (20 of 60): 33.
//   Trying 0/50/50 (not saved): Kerala 45, Cochin 55, Malabar 100. Saved 10/30/60: Kerala 64, Cochin 56, Malabar 75 (on the RFQ too).
//   Awarding Cochin (not the lowest) needs a reason; the edit log records the weights used.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1928@demo.in', ['CLIENT_SUPER']), pexec = addUser(dt, 'Priya Purchase', 'priya1928@demo.in', ['PURCHASE_EXEC']);
const prod = addUser(dt, 'Suresh Production', 'suresh1928@demo.in', ['PROD_SUP']), acct = addUser(dt, 'Biju Accounts', 'biju1928@demo.in', ['ACCOUNTANT']), accMgr = addUser(dt, 'Meera Accounts Manager', 'meera1928@demo.in', ['ACC_MGR']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const sys = Auth.user(sup), g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847192801'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847192802'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847192803');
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
const ev = w => ok(api('rfq.evaluate', Object.assign({ id: rfq.id }, w ? { weights: w } : {}), pexec), 'ev');
let d = ev();
const q = (d, n) => d.quotes.find(x => x.vendor === n);
check('weights from the settings: 40/20/40, shares 40 %, 20 %, 40 %', d.weights.delivery === 40 && d.weights.payment === 20 && d.weights.vendor === 40 && d.weights.share.delivery === 40 && d.weights.share.payment === 20 && !d.weights.own, d.weights);
check('landed cost ranks Kerala 1, Cochin 2 (+₹300), Malabar 3 (+₹500)', d.quotes.map(x => x.vendor + x.rank).join() === 'Kerala Polymers1,Cochin Chemicals2,Malabar Resins3' && q(d, 'Cochin Chemicals').aboveLowest === 300 && q(d, 'Kerala Polymers').lowest);
const K = q(d, 'Kerala Polymers'), Co = q(d, 'Cochin Chemicals'), M = q(d, 'Malabar Resins');
check('Kerala: 7 days → 100 × 40 % = 40; 30 days credit → 0; rating 90 → 36; secondary 76', K.days === 7 && K.termDays === 30 && K.vendorRating === 90 && K.delivery.score === 100 && K.delivery.points === 40 && K.payment.points === 0 && K.vendorPart.points === 36 && K.score === 76, K);
check('Cochin: 20 + 10 + 24 = 54', Co.delivery.points === 20 && Co.payment.points === 10 && Co.vendorPart.points === 24 && Co.score === 54, Co);
check('Malabar: new vendor, credit 100 → 33.3 of the 60 % it has: 33; ranks first on the secondary score? no: Kerala 76 first', M.newVendor && M.payment.points === 33.3 && M.score === 33 && K.secRank === 1 && M.secRank === 3, M);
check('one item: Cochin has the lowest rate ₹188 though Kerala is lowest landed', d.items.length === 1 && d.items[0].lowest === 188 && Co.lines[d.items[0].key].net === 188 && K.lines[d.items[0].key].net === 190 && d.items[0].qty === 100);
d = ev({ delivery: 0, payment: 50, vendor: 50 });
check('trying 0/50/50 (not saved): Kerala 45, Cochin 55, Malabar 100', q(d, 'Kerala Polymers').score === 45 && q(d, 'Cochin Chemicals').score === 55 && q(d, 'Malabar Resins').score === 100 && d.weights.trial && !Store.get('purchase.rfq', rfq.id).weights);
let r = api('rfq.weights', { id: rfq.id, version: Store.get('purchase.rfq', rfq.id).version, weights: { delivery: 101, payment: 0, vendor: 0 } }, pexec);
check('a weight above 100 is refused', !r.ok && /0 to 100/.test(err(r)), err(r));
r = api('rfq.weights', { id: rfq.id, version: Store.get('purchase.rfq', rfq.id).version, weights: { delivery: 0, payment: 0, vendor: 0 } }, pexec);
check('all 0 is refused', !r.ok && /at least one/.test(err(r)), err(r));
d = ok(api('rfq.weights', { id: rfq.id, version: Store.get('purchase.rfq', rfq.id).version, weights: { delivery: 10, payment: 30, vendor: 60 } }, pexec), 'save');
check('saved 10/30/60: Kerala 64, Cochin 56, Malabar 75', d.weights.own && q(d, 'Kerala Polymers').score === 64 && q(d, 'Cochin Chemicals').score === 56 && q(d, 'Malabar Resins').score === 75, d.quotes.map(x => [x.vendor, x.score]));
rfq = ok(api('rfq.get', { id: rfq.id }, pexec), 'rg2');
check('the RFQ screen uses the RFQ own weights', rfq.quotes.find(x => x.vendor === 'Malabar Resins').score.score === 75 && rfq.weights.own);
Store.apply('purchase.rfq', [], [{ id: rfq.id, row: Object.assign({}, Store.get('purchase.rfq', rfq.id), { reply_by: new Date(Date.now() - 864e5).toISOString().slice(0, 10) }) }]); Store.forget('purchase.rfq'); Store._memo = {}; rfq = ok(api('rfq.get', { id: rfq.id }, pexec), 'rg3');   // Amplify 12 Dec 2026: the Purchase executive (L3) awards once the reply-by date has passed
r = api('rfq.award', { id: rfq.id, version: rfq.version, quoteId: rfq.quotes.find(x => x.vendor === 'Cochin Chemicals').id, as: 'purchase_order' }, pexec);
check('awarding Cochin (not the lowest) needs a reason', !r.ok && /lowest landed cost/.test(err(r)), err(r));
ok(api('rfq.award', { id: rfq.id, version: rfq.version, quoteId: rfq.quotes.find(x => x.vendor === 'Cochin Chemicals').id, as: 'purchase_order', reason: 'Lowest rate and 60 days credit' }, pexec), 'award');
check('the award is logged with the weights used', Store.find('wf.audit_log', a => /weights delivery 10, credit 30, vendor 60/.test(JSON.stringify(a))).length === 1);
check('the weights cannot change once awarded', !api('rfq.weights', { id: rfq.id, version: Store.get('purchase.rfq', rfq.id).version, weights: { delivery: 1, payment: 1, vendor: 1 } }, pexec).ok);
done();
