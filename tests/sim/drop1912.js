// Drop 19.12: vendor quotes in a foreign currency. Figures by hand, USD at 80 today, 100 kg of resin:
//   Kerala Polymers quotes USD 2.30/kg = ₹184/kg: ₹18,400 landed (lowest); Cochin ₹188 = ₹18,800; Malabar ₹195 = ₹19,500.
// The RFQ compares in rupees and shows USD 2.30 on Kerala's line. Awarded as a rate contract: refused (contracts are in rupees);
// as an order: the order is in USD at 80, USD 2.30 a kg = ₹18,400. A quote on a request outside an RFQ may be in USD too.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || (r.errors ? '' : JSON.stringify(r).slice(0, 300));
const dt = signInAs('digitrans.admin', '246810', '730519');
const pexec = addUser(dt, 'Priya Purchase', 'priya1912@demo.in', ['PURCHASE_EXEC']), prod = addUser(dt, 'Suresh Production', 'suresh1912@demo.in', ['PROD_SUP']);
const acct = addUser(dt, 'Biju Accounts', 'biju1912@demo.in', ['ACCOUNTANT']), accMgr = addUser(dt, 'Meera Accounts Manager', 'meera1912@demo.in', ['ACC_MGR']);
const today = dtYmd_(dtDay_()), g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
ok(api('modules.apply', { changes: [{ code: 'EXIM', on: true }] }, dt), 'EXIM on');
ok(api('fx.rateSave', { currency: 'USD', date: today, rate: 80, source: 'FBIL' }, acct), 'rate');
const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847191201'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847191202'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847191203');
const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
let rfq = ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id, C.id], reply_by: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10) }, pexec), 'rfq');
rfq = ok(api('rfq.issue', { id: rfq.id, version: rfq.version }, pexec), 'issue');
check('the RFQ screen has the currencies', !!rfq.fx && rfq.fx.rates.USD === 80);
const rl = req.lines[0].id, quote = (v, rate, o) => ok(api('quotes.save', Object.assign({ requestId: req.id, rfqId: rfq.id, vendorPartyId: v.id, lines: [{ request_line_id: rl, rate }] }, o || {}), pexec), 'q ' + v.id);
quote(A, 2.3, { currency: 'USD', fx_rate: 80 }); quote(B, 188); quote(C, 195);
rfq = ok(api('rfq.get', { id: rfq.id }, pexec), 'rg');
const qa = rfq.quotes.find(q => q.vendor === 'Kerala Polymers');
check('Kerala in USD 2.30 at 80 = ₹184/kg, ₹18,400 landed, the lowest; compared in rupees', qa.currency === 'USD' && qa.fxRate === 80 && qa.lines[0].fxPrice === 2.3 && qa.lines[0].rate === 184 && qa.landed === 18400 && qa.lowest && rfq.quotes[0].vendor === 'Kerala Polymers', [qa.currency, qa.lines[0], qa.landed]);
check('the rupee quotes are unchanged', rfq.quotes.find(q => q.vendor === 'Cochin Chemicals').currency === '' && rfq.quotes.find(q => q.vendor === 'Cochin Chemicals').landed === 18800);
Store.apply('purchase.rfq', [], [{ id: rfq.id, row: Object.assign({}, Store.get('purchase.rfq', rfq.id), { reply_by: new Date(Date.now() - 864e5).toISOString().slice(0, 10) }) }]); Store.forget('purchase.rfq'); Store._memo = {};   // Amplify 12 Dec 2026: the Purchase executive (L3) awards once the reply-by date has passed
let r = api('rfq.award', { id: rfq.id, version: rfq.version, quoteId: qa.id, as: 'rate_contract' }, pexec);
check('a USD quote cannot become a rate contract (contracts are in rupees)', !r.ok && /rate contracts are in rupees/.test(r.errors ? err(r) : JSON.stringify(r)), r);
const aw = ok(api('rfq.award', { id: rfq.id, version: Store.get('purchase.rfq', rfq.id).version, quoteId: qa.id }, pexec), 'award');
const po = ok(api('po.get', { id: aw.poId }, pexec), 'po').order;
check('the order is in USD at 80: USD 2.30 a kg = ₹184, ₹18,400 before tax', po.currency === 'USD' && po.fxRate === 80 && po.lines[0].fxPrice === 2.3 && po.lines[0].rate === 184 && po.taxable === 18400, [po.currency, po.fxRate, po.lines[0], po.taxable]);
check('…on the RFQ track', po.track === 'rfq');
const req2 = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 10 }], submit: true, confirmDuplicate: true }, prod), 'req2').request;
ok(api('quotes.save', { requestId: req2.id, vendorPartyId: A.id, currency: 'USD', fx_rate: 81, lines: [{ request_line_id: req2.lines[0].id, rate: 2.5 }] }, pexec), 'q2');
const q2 = ok(api('requests.get', { id: req2.id }, pexec), 'rq2').request.quotes[0];
check('a quote on a request in USD 2.50 at 81 = ₹202.50/kg, ₹2,025', q2.currency === 'USD' && q2.lines[0].fxPrice === 2.5 && q2.lines[0].rate === 202.5 && q2.landed === 2025, q2);
const po2 = ok(api('po.save', { quoteId: q2.id }, pexec), 'po2').order;
check('its order is in USD at 81', po2.currency === 'USD' && po2.fxRate === 81 && po2.lines[0].fxPrice === 2.5, [po2.currency, po2.fxRate, po2.lines[0]]);
done();
