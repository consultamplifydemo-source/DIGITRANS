// Drop 19.11: a secondary score beside landed cost on RFQ and request quotes. Figures by hand, three quotes for 100 kg of resin:
//   A Kerala Polymers   ₹190/kg, no freight = ₹19,000 landed; 7 days;  30-day terms; vendor score 90 (latest month; 50 before)
//   B Cochin Chemicals  ₹188/kg + ₹500     = ₹19,300;           14 days; 60-day terms; vendor score 60
//   C Malabar Resins    ₹195/kg, no freight = ₹19,500;           21 days; 90-day terms; no vendor score yet
// Parts (0–100 within these quotes): delivery A 100, B 50, C 0; payment A 0, B 50, C 100; record A 90, B 60, C none.
// Weights 40/20/40: A (4000 + 0 + 3600) / 100 = 76; B (2000 + 1000 + 2400) / 100 = 54; C (0 + 2000) / 60 = 33.3 → 33.
// Landed cost still ranks: A lowest. Weights 0/0/100: A 90, B 60, C none. All 0: no score.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi1911@demo.in', ['CLIENT_SUPER']), pexec = addUser(dt, 'Priya Purchase', 'priya1911@demo.in', ['PURCHASE_EXEC']);
const prod = addUser(dt, 'Suresh Production', 'suresh1911@demo.in', ['PROD_SUP']), acct = addUser(dt, 'Biju Accounts', 'biju1911@demo.in', ['ACCOUNTANT']), accMgr = addUser(dt, 'Meera Accounts Manager', 'meera1911@demo.in', ['ACC_MGR']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const sys = Auth.user(sup), g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847191101'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847191102'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847191103');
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
rfq = ok(api('rfq.get', { id: rfq.id }, pexec), 'rg');
const by = n => rfq.quotes.find(q => q.vendor === n);
check('landed cost still ranks: Kerala ₹19,000 lowest, then Cochin ₹19,300, Malabar ₹19,500', rfq.quotes.map(q => q.vendor).join() === 'Kerala Polymers,Cochin Chemicals,Malabar Resins' && by('Kerala Polymers').lowest && by('Kerala Polymers').landed === 19000, rfq.quotes.map(q => [q.vendor, q.landed]));
check('Kerala: delivery 100, payment 0, record 90 → 76', JSON.stringify((({ score, delivery, payment, vendor, newVendor }) => ({ score, delivery, payment, vendor, newVendor }))(by('Kerala Polymers').score || {})) === JSON.stringify({ score: 76, delivery: 100, payment: 0, vendor: 90, newVendor: false }), by('Kerala Polymers').score);
check('Cochin: 50, 50, 60 → 54', by('Cochin Chemicals').score.score === 54 && by('Cochin Chemicals').score.delivery === 50 && by('Cochin Chemicals').score.payment === 50 && by('Cochin Chemicals').score.vendor === 60, by('Cochin Chemicals').score);
check('Malabar: 0, 100, no record (new vendor) → 33', by('Malabar Resins').score.score === 33 && by('Malabar Resins').score.vendor === null && by('Malabar Resins').score.newVendor === true, by('Malabar Resins').score);
check('the request screen shows the same scores', ok(api('requests.get', { id: req.id }, pexec), 'rq').request.quotes.find(q => q.vendor === 'Kerala Polymers').score.score === 76);

setS('rfq.weight_delivery', '0'); setS('rfq.weight_payment', '0'); setS('rfq.weight_vendor', '100');
let r2 = ok(api('rfq.get', { id: rfq.id }, pexec), 'rg2'), s2 = n => r2.quotes.find(q => q.vendor === n).score;
check('weights 0/0/100: Kerala 90, Cochin 60, Malabar none (no part with weight)', s2('Kerala Polymers').score === 90 && s2('Cochin Chemicals').score === 60 && s2('Malabar Resins').score === null, r2.quotes.map(q => q.score));
setS('rfq.weight_vendor', '0');
check('all weights 0: no secondary score', ok(api('rfq.get', { id: rfq.id }, pexec), 'rg3').quotes.every(q => q.score === null));
setS('rfq.weight_delivery', '40'); setS('rfq.weight_payment', '20'); setS('rfq.weight_vendor', '40');

Store.apply('purchase.rfq', [], [{ id: rfq.id, row: Object.assign({}, Store.get('purchase.rfq', rfq.id), { reply_by: new Date(Date.now() - 864e5).toISOString().slice(0, 10) }) }]); Store.forget('purchase.rfq'); Store._memo = {};   // Amplify 12 Dec 2026: the Purchase executive (L3) awards once the reply-by date has passed
let r = api('rfq.award', { id: rfq.id, version: rfq.version, quoteId: by('Cochin Chemicals').id }, pexec);
check('awarding above the lowest still needs a reason', !r.ok && /not the lowest/.test(err(r)));
const aw = ok(api('rfq.award', { id: rfq.id, version: Store.get('purchase.rfq', rfq.id).version, quoteId: by('Cochin Chemicals').id, reason: '60 days of credit and a better record than Malabar' }, pexec), 'award');
check('the award records both secondary scores in the edit log', Store.find('wf.audit_log', l => l.action === 'award' && /secondary 54 against 76 for the lowest/.test(l.reason || '')).length === 1);
const po = ok(api('po.get', { id: aw.poId }, pexec), 'po').order;
check('the order shows its quote against the lowest: landed and secondary', po.quoteCheck && po.quoteCheck.chosen.landed === 19300 && po.quoteCheck.chosen.score === 54 && po.quoteCheck.lowest.vendor === 'Kerala Polymers' && po.quoteCheck.lowest.landed === 19000 && po.quoteCheck.lowest.score === 76, po.quoteCheck);
done();
