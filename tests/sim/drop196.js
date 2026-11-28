// Drop 19.6: quotations in a foreign currency (module EXIM). Figures by hand: USD at 80 today; 100 valves at USD 10.50 = USD 1,050 =
// ₹84,000, no GST (export under LUT). The order made from it keeps USD, 80 and the same USD amounts. A rupee quotation is unchanged.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts Manager', 'meera196@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju196@demo.in', ['ACCOUNTANT']), mgr = addUser(dt, 'Anil Sales Manager', 'anil196@demo.in', ['SALES_MGR']);
const co = Store.all('mdm.company')[0].id, today = dtYmd_(dtDay_());
ok(api('modules.apply', { changes: [{ code: 'EXIM', on: true }] }, dt), 'EXIM on');
ok(api('fx.rateSave', { currency: 'USD', date: today, rate: 80, source: 'FBIL' }, acct), 'rate');
const g18 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id;
const item = ok(api('items.save', { name: 'Steel valve', hsn_sac: '848180', tax_code_id: g18, base_uom: 'NOS', rate: 800 }, dt), 'i').item; ok(api('items.verifyTax', { id: item.id, version: item.version }, acct), 'v');
ok(api('items.opening', { id: item.id, qty: 500, unit_cost: 300 }, dt), 'op');
const lut = Store.find('cfg.settings', s => s.key === 'export.under_lut')[0];
if (lut) Store.apply('cfg.settings', [], [{ id: lut.id, row: Object.assign({}, lut, { value: 'yes' }) }]); else Tx._raw('cfg.settings', [{ company_id: co, key: 'export.under_lut', value: 'yes', module: 'EXIM', locked_by_digitrans: false }]);
Store._memo = {};
ok(api('parties.save', party({ name: 'Texas Valves Inc', country: 'US', state: '96', pin: '73301', city: 'Austin', region: 'Texas', phone: '5125550196' }), mgr), 'cust');
const cp = Store.find('mdm.party', p => p.name === 'Texas Valves Inc')[0], cust = Store.find('mdm.customer', c => c.party_id === cp.id)[0];
ok(editParty(acc, cp.id, b => { b.customer.credit_limit = 1000000; b.customer.credit_status = 'open'; }), 'limit'); ok(api('parties.verify', { id: cp.id, version: Store.get('mdm.party', cp.id).version }, acct), 'pv');
const quote = o => api('cq.save', Object.assign({ customerId: cust.id, currency: 'USD', lines: [{ item_id: item.id, qty: 100, price: 10.5 }] }, o || {}), mgr);

check('the quotation screen has the currencies', !!ok(api('cq.get', {}, mgr), 'get').fx);
check('prices in a currency are before tax', /before tax/.test(err(quote({ tax_inclusive: true }))));
check('a currency without a rate is refused', /fx_rate/.test(err(quote({ currency: 'JPY' }))));
let q = ok(quote(), 'q');
check('USD 1,050 at 80 = ₹84,000, no GST under LUT', q.quote.currency === 'USD' && q.quote.fxRate === 80 && q.quote.fxTotal === 1050 && q.quote.total === 84000 && q.quote.tax === 0 && q.quote.lines[0].fx_amount === 1050, [q.quote.currency, q.quote.fxRate, q.quote.fxTotal, q.quote.total]);
q = ok(api('cq.save', { id: q.quote.id, version: q.quote.version, customerId: cust.id, currency: 'USD', fx_rate: 80, lines: [{ item_id: item.id, qty: 100, amount: 1000 }], ready: true }, mgr), 'edit');
check('changed to an agreed USD 1,000 for the line: ₹80,000; ready (no discount asked)', q.quote.fxTotal === 1000 && q.quote.total === 80000 && q.quote.lines[0].fx_amount === 1000 && q.quote.status === 'approved', [q.quote.fxTotal, q.quote.total, q.quote.status]);
const m = PDF_BUILD_.quotation({ kind: 'quotation', id: q.quote.id }, Auth.user(mgr), dtPdfKind_('quotation', Auth.user(mgr)));
check('the PDF: the currency and its rate, a USD column, the total in USD', m.meta.some(x => x[0] === 'Currency' && /USD at 80/.test(x[1])) && m.cols.some(c => c[0] === 'Amount USD') && m.rows[0][m.rows[0].length - 1] === dtPdfN_(1000) && m.totals.some(t => /Total in USD/.test(t[0]) && t[1] === 1000), [m.meta, m.cols.map(c => c[0]), m.totals]);
const made = ok(api('cq.order', { id: q.quote.id }, mgr), 'order');
const so = ok(api('orders.get', { id: made.orderId }, mgr), 'so').order;
check('the order made from it keeps USD 1,000 at 80 = ₹80,000', so.currency === 'USD' && so.fxRate === 80 && so.fxTotal === 1000 && so.total === 80000 && so.lines[0].fxAmount === 1000, [so.currency, so.fxRate, so.fxTotal, so.total]);
const inr = ok(api('cq.save', { customerId: cust.id, lines: [{ item_id: item.id, qty: 2 }] }, mgr), 'inr').quote;
check('a rupee quotation has no currency', inr.currency === '' && inr.lines[0].fx_amount === null && !PDF_BUILD_.quotation({ kind: 'quotation', id: inr.id }, Auth.user(mgr), dtPdfKind_('quotation', Auth.user(mgr))).cols.some(c => /USD/.test(c[0])));
done();
