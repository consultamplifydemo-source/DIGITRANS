// Drop 11.4: foreign currency, on 24 Nov 2026. Figures worked by hand:
// USD 80 on 1 Nov, 82 on 20 Nov, 83 on 24 Nov. Order 100 × 10.50 = 1,050 USD at 80 = 84,000. Bill of 21 Nov at 82 = 86,100, no GST (LUT).
// 22 Nov: 500 USD, 41,250 in the bank + 250 charges = 41,500 (83): the bill's part 41,000, gain 500; left 550 USD, 45,100.
// Month end 24 Nov: 550 × 83 = 45,650: 550 not yet realised. 24 Nov: 600 USD for 48,000 (80): 550 of them 44,000 against 45,100: loss 1,100; 50 USD (4,000) on account.
// A second bill 10 × 10.50 = 105 USD at 83 = 8,715 takes the 50: 4,150 against 4,000: loss 150; left 55 USD, 4,565.
// EUR 90 on 1 Nov, 92 on 20 Nov. Purchase order 100 × 5 = 500 EUR at 90 = 45,000 in stock; bill at 92 = 46,000: loss 1,000; paid 45,500 with 500 charges: 45,000: gain 1,000.
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
shift = new Real('2026-11-24T10:00:00+05:30').getTime() - Real.now();
const { check, signInAs, addUser, party, editParty, done, approvePending } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + (e.message || e.code)).join(' | ') || JSON.stringify(r).slice(0, 200);
const dt = signInAs('digitrans.admin', '246810', '730519');
const acc = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']), acct = addUser(dt, 'Biju Accountant', 'biju@demo.in', ['ACCOUNTANT']), owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']), mgr = addUser(dt, 'Anil Sales Manager', 'anil@demo.in', ['SALES_MGR']), smgr = addUser(dt, 'Suma Stores', 'suma@demo.in', ['STORE_MGR']), store = addUser(dt, 'Sibi Store', 'sibi@demo.in', ['STOREKEEPER']), pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const co = Store.all('mdm.company')[0].id, r2 = n => Math.round(n * 100) / 100, LS = k => Config.setting(co, 'ledger.' + k, '');
const bal = id => r2(Store.find('fin.journal_line', l => l.ledger_id === id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)), B = k => bal(LS(k));
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);
let r;
check('dictionary dd-1.51 and seed step 51', Number(DT.DD_VERSION) >= 1.51 && !!Config.table('mdm.exchange_rate') && ['fx_gain', 'fx_loss', 'fx_reval'].every(k => !!LS(k)) && Config.setting(co, 'fx.realise_months', '') === '9');
const on = api('fx.home', {}, acct); if (on.ok) ok(api('modules.apply', { changes: [{ code: 'EXIM', on: false }] }, dt), 'off');
check('EXIM off: no tile, refused, no currency on orders', !tiles(acct).includes('forex') && !api('fx.home', {}, acct).ok && ok(api('orders.get', {}, mgr), 'o').fx === null);
ok(api('modules.apply', { changes: [{ code: 'EXIM', on: true }] }, dt), 'EXIM on');
check('on: Accounts and the owner; not the store', tiles(acct).includes('forex') && tiles(owner).includes('forex') && !tiles(store).includes('forex'));

// ================= rates
check('a rate needs its currency, day and amount', /currency/.test(err(api('fx.rateSave', { currency: 'XXX', date: '2026-11-01', rate: 80 }, acct))) && /date/.test(err(api('fx.rateSave', { currency: 'USD', date: '2026-12-01', rate: 80 }, acct))) && /rate/.test(err(api('fx.rateSave', { currency: 'USD', date: '2026-11-01', rate: 0 }, acct))));
[['USD', '2026-11-01', 80], ['USD', '2026-11-20', 82], ['USD', '2026-11-24', 83], ['EUR', '2026-11-01', 90], ['EUR', '2026-11-20', 92]].forEach(x => ok(api('fx.rateSave', { currency: x[0], date: x[1], rate: x[2], source: 'FBIL' }, acct), 'rate'));
ok(api('fx.rateSave', { currency: 'USD', date: '2026-11-24', rate: 83 }, acct), 'again'); check('one rate a day; the latest on or before a day is used', Store.find('mdm.exchange_rate', () => true).length === 5 && dtFxRate_({ companyId: co }, 'USD', '2026-11-19') === 80 && dtFxRate_({ companyId: co }, 'USD', '2026-11-21') === 82 && dtFxRate_({ companyId: co }, 'USD', '2026-10-31') === 0);
check('sales does not enter rates', !api('fx.rateSave', { currency: 'USD', date: '2026-11-02', rate: 80 }, mgr).ok);

// ================= an export
const g18 = Store.find('mdm.tax_code', t => Number(t.gst_rate) === 18)[0].id;
let item = ok(api('items.save', { name: 'Steel valve', hsn_sac: '848180', tax_code_id: g18, base_uom: 'NOS', rate: 800 }, dt), 'i').item; ok(api('items.verifyTax', { id: item.id, version: item.version }, acct), 'v'); ok(api('items.opening', { id: item.id, qty: 500, unit_cost: 300 }, dt), 'op');
const lut = Store.find('cfg.settings', s => s.key === 'export.under_lut')[0]; if (lut) { Store.apply('cfg.settings', [], [{ id: lut.id, row: Object.assign({}, lut, { value: 'yes' }) }]); } else Tx._raw('cfg.settings', [{ company_id: co, key: 'export.under_lut', value: 'yes', module: 'EXIM', locked_by_digitrans: false }]); Store.forget('cfg.settings');
ok(api('parties.save', party({ name: 'Texas Valves Inc', country: 'US', state: '96', pin: '73301', city: 'Austin', region: 'Texas', phone: '5125550123' }), mgr), 'cust');
const cp = Store.find('mdm.party', p => p.name === 'Texas Valves Inc')[0], cust = Store.find('mdm.customer', c => c.party_id === cp.id)[0];
ok(editParty(acc, cp.id, b => { b.customer.credit_limit = 1000000; b.customer.credit_status = 'open'; }), 'limit'); ok(api('parties.verify', { id: cp.id, version: Store.get('mdm.party', cp.id).version }, acct), 'pv');
const order = (o, tok) => api('orders.save', Object.assign({ customerId: cust.id, order_date: '2026-11-02', currency: 'USD', lines: [{ item_id: item.id, qty: 100, price: 10.5 }] }, o || {}), tok || mgr);
check('prices in a currency are before tax', /before tax/.test(err(order({ tax_inclusive: true }))));
check('a currency without a rate is refused', /fx_rate/.test(err(order({ currency: 'JPY' }))));
let so = ok(order({ confirm: true }), 'so').order;
check('1,050 USD at 80 = 84,000, no GST under LUT', so.currency === 'USD' && so.fxRate === 80 && so.fxTotal === 1050 && so.total === 84000 && so.tax === 0 && so.lines[0].fxAmount === 1050, [so.status, so.total, so.fxTotal]);
check('confirmed', so.status === 'confirmed', so.status);
ok(api('deliveries.create', { orderId: so.id, lines: [{ soLineId: so.lines[0].id, qty: 100 }] }, smgr), 'dl');
const pend = ok(api('invoices.pending', {}, mgr), 'pend').find(x => x.id === so.id); check('the bill offers today’s rate', pend.currency === 'USD' && pend.fxRate === 83);
let inv = ok(api('invoices.create', { orderId: so.id, invoice_date: '2026-11-21' }, mgr), 'inv');
check('the bill at 82: 86,100; 1,050 USD', inv.total === 86100 && inv.fx.cur === 'USD' && inv.fx.rate === 82 && inv.fx.total === 1050 && inv.roundOff === 0 && inv.lines[0].fx === 1050 && inv.type === 'export', [inv.total, inv.fx]);
const oi = () => Store.find('fin.open_item', x => x.document_no === inv.no && x.kind === 'invoice')[0];
check('owed in both', Number(oi().fx_balance) === 1050 && Number(oi().balance) === 86100 && oi().currency_code === 'USD');

// ================= rupee receipts leave it alone
check('not among the bills to collect in rupees', !ok(api('receipts.open', { partyId: cp.id }, acct), 'ro').bills.length);
// ================= money in dollars
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0], M = (o, act, tok) => api(act || 'fx.receive', Object.assign({ partyId: cp.id, currency: 'USD', bank_account_id: bank.id, instrument_no: 'TT1' }, o), tok || acct);
check('what is missing is said', /fx_amount/.test(err(M({ amount: 10 }))) && /amount/.test(err(M({ fx_amount: 10 }))) && /instrument_no/.test(err(M({ fx_amount: 10, amount: 830, instrument_no: '' }))) && /future/.test(err(M({ fx_amount: 10, amount: 830, date: '2026-12-01' }))));
check('a rate far from the usual is asked about', M({ fx_amount: 500, amount: 4125, date: '2026-11-22' }).data.rateCheck.near === 82);
check('sales cannot', !M({ fx_amount: 1, amount: 82 }, 'fx.receive', store).ok);
let m = ok(M({ fx_amount: 500, amount: 41250, charges: 250, date: '2026-11-22' }), 'm1').result;
check('500 USD at 83: gain 500', m.rate === 83 && m.diff === 500 && m.settled[0].inr === 41000 && B('fx_gain') === -500 && B('bank_charges') === 250 && bal(bank.ledger_id) === 41250);
check('left 550 USD, 45,100', Number(oi().fx_balance) === 550 && Number(oi().balance) === 45100 && oi().status === 'part_settled');
let h = ok(api('fx.home', {}, acct), 'h'); check('the list: at today’s rate 550 more', h.receivable.length === 1 && h.receivable[0].now === 45650 && h.receivable[0].diff === 550 && h.receivable[0].by === '2027-08-21' && !h.receivable[0].late && h.gain === 500);

// ================= month end
let rv = ok(api('fx.reval', { asOn: '2026-11-22' }, acct), 'rv'); check('as on 22 November: 550 USD, 45,100, no difference at 82', rv.rows[0].fx === 550 && rv.rows[0].inr === 45100 && rv.rows[0].diff === 0);
rv = ok(api('fx.reval', { asOn: '2026-11-21' }, acct), 'rv'); check('as on the day before the money came', rv.rows[0].fx === 1050 && rv.rows[0].inr === 86100);
rv = ok(api('fx.revalSave', { asOn: '2026-11-24' }, acct), 'rs'); check('a draft journal of 550, once', rv.gain === 550 && rv.done.status === 'draft' && /Already/.test(err(api('fx.revalSave', { asOn: '2026-11-24' }, acct))));
const vv = Store.find('fin.voucher', v => v.id === rv.done.id)[0]; check('it reverses the next day', dtYmd_(dtDay_(vv.reverse_on)) === '2026-11-25');
ok(api('vouchers.post', { id: vv.id, version: vv.version }, owner), 'post'); check('posted by someone else', B('fx_reval') === 550 && B('fx_gain') === -1050);

// ================= the rest, and some on account
m = ok(M({ fx_amount: 600, amount: 48000, date: '2026-11-24', instrument_no: 'TT2' }), 'm2').result; check('600 USD at 80: loss 1,100, 50 on account', m.diff === -1100 && m.onAccount === 50 && B('fx_loss') === 1100 && oi().status === 'settled' && Number(oi().balance) === 0);
check('not offered as a refund in rupees', !JSON.stringify(ok(api('refunds.list', {}, acc), 'rf')).includes(m.no));
let so2 = ok(order({ order_date: '2026-11-24', confirm: true, lines: [{ item_id: item.id, qty: 10, amount: 105 }] }), 'so2').order; ok(api('deliveries.create', { orderId: so2.id, lines: [{ soLineId: so2.lines[0].id, qty: 10 }] }, smgr), 'd2');
let inv2 = ok(api('invoices.create', { orderId: so2.id, invoice_date: '2026-11-24' }, mgr), 'inv2'); const oi2 = Store.find('fin.open_item', x => x.document_no === inv2.no && x.kind === 'invoice')[0];
check('the next bill takes the 50: 55 USD, 4,565 left, loss 150', inv2.total === 8715 && Number(oi2.fx_balance) === 55 && Number(oi2.balance) === 4565 && B('fx_loss') === 1250);
check('the customer’s ledger is what is open', r2(Store.find('fin.journal_line', l => l.party_id === cp.id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) === 4565);
// a part bill
let so3 = ok(order({ order_date: '2026-11-24', confirm: true, lines: [{ item_id: item.id, qty: 3, amount: 100 }] }), 'so3').order; ok(api('deliveries.create', { orderId: so3.id, lines: [{ soLineId: so3.lines[0].id, qty: 1 }] }, smgr), 'd3'); const a1 = ok(api('invoices.create', { orderId: so3.id, fx_rate: 84 }, mgr), 'i3'); ok(api('deliveries.create', { orderId: so3.id, lines: [{ soLineId: so3.lines[0].id, qty: 2 }] }, smgr), 'd4'); const a2 = ok(api('invoices.create', { orderId: so3.id }, mgr), 'i4');
check('part bills add up in the currency; the rate can be typed', a1.fx.total === 33.33 && a1.fx.rate === 84 && a1.total === 2799.72 && a2.fx.total === 66.67, [a1.fx, a2.fx]);

// ================= e-invoice
const ej = dtEinvOne_({ companyId: co }, dtGstCtx_(Auth.context(Store.find('mdm.user', u => u.login === 'biju@demo.in')[0], Store.all('mdm.company')[0], ''), {}), { t: 'sales.invoice', row: Store.get('sales.invoice', inv.id), no: inv.no, date: inv.date, total: inv.total, exp: true, lines: Store.find('sales.invoice_line', l => l.invoice_id === inv.id) }).json;
check('e-invoice: currency and its total', ej.ExpDtls.ForCur === 'USD' && ej.ValDtls.TotInvValFc === 1050 && ej.TranDtls.SupTyp === 'EXPWOP');

// ================= an import
const vend = ok(api('parties.save', party({ name: 'Bremen Stahl GmbH', country: 'DE', state: '96', pin: '28195', city: 'Bremen', region: 'Bremen', phone: '421555012', customer: false, vendor: true }), smgr), 'vend').party; ok(editParty(acct, vend.id, () => {}), 'e'); ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, acct), 'pv');
let raw = ok(api('items.save', { name: 'Forged body', hsn_sac: '732690', tax_code_id: g18, base_uom: 'NOS', rate: 900, is_purchased: true }, dt), 'raw').item; ok(api('items.verifyTax', { id: raw.id, version: raw.version }, acct), 'v');
let po = ok(api('po.save', { vendorPartyId: vend.id, currency: 'EUR', po_date: '2026-11-02', lines: [{ item_id: raw.id, qty: 100, rate: 5 }] }, pexec), 'po').order;
check('500 EUR at 90 = 45,000, no GST', po.currency === 'EUR' && po.fxTotal === 500 && po.total === 45000 && po.tax === 0 && po.lines[0].fxPrice === 5 && po.lines[0].rate === 450, po.lines[0]);
check('not on a rate contract', /rupees/.test(err(api('po.save', { vendorPartyId: vend.id, currency: 'EUR', track: 'standard', lines: [{ item_id: raw.id, qty: 1, rate: 5 }] }, pexec))));
ok(api('po.submit', { id: po.id }, pexec), 'sub'); if (Store.get('purchase.purchase_order', po.id).status === 'awaiting_approval') { const st = Store.find('wf.approval_step', s => !s.decision && Store.get('wf.approval_request', s.approval_request_id).source_id === po.id)[0]; ok(api('approvals.decide', { stepId: st.id, decision: 'approve', comment: 'ok' }, smgr), 'appr'); }
check('no amendment in a currency', !api('po.amend', { id: po.id, reason: 'x', lines: [] }, smgr).ok);
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 100 }], vendor_challan_no: 'DC1' }, store), 'grn');
check('in stock at the order’s rate', Number(Store.find('purchase.stock_balance', b => b.item_id === raw.id)[0].value) === 45000);
const pb0 = ok(api('pbills.pending', {}, acct), 'pb').find(x => x.id === po.id); check('the bill is entered in EUR', pb0.currency === 'EUR' && pb0.lines[0].rate === 5 && pb0.fxRate === 92);
let pb = ok(api('pbills.create', { poId: po.id, vendor_bill_no: 'R-77', vendor_bill_date: '2026-11-21', lines: [{ poLineId: po.lines[0].id, qty: 100, rate: 5 }] }, acct), 'bill');
check('at 92: 46,000; the 1,000 is an exchange loss', pb.status === 'posted' && B('fx_loss') === 2250 && B('price_variance') === 0 && B('grn_clearing') === 0, [pb.status, B('fx_loss'), B('price_variance')]);
const pi = () => Store.find('fin.open_item', x => x.party_id === vend.id && x.kind === 'bill')[0]; check('owed 500 EUR, 46,000', Number(pi().fx_balance) === 500 && Number(pi().balance) === 46000);
check('not among the bills to pay in rupees', !ok(api('payments.open', {}, acct), 'po').vendors.some(x => x.partyId === vend.id));
m = ok(api('fx.pay', { partyId: vend.id, currency: 'EUR', fx_amount: 500, amount: 45500, charges: 500, date: '2026-11-24', bank_account_id: bank.id, instrument_no: 'SW1' }, acct), 'pay').result;
check('paid at 90: gain 1,000', m.diff === 1000 && m.rate === 90 && pi().status === 'settled' && B('fx_gain') === -2050 && r2(Store.find('fin.journal_line', l => l.party_id === vend.id).reduce((s, l) => s + Number(l.debit) - Number(l.credit), 0)) === 0);
let po2 = ok(api('po.save', { vendorPartyId: vend.id, currency: 'EUR', po_date: '2026-11-22', lines: [{ item_id: raw.id, qty: 10, rate: 5 }] }, pexec), 'po2').order; ok(api('po.submit', { id: po2.id }, pexec), 's2'); approvePending(po2.id); ok(api('grn.create', { poId: po2.id, lines: [{ poLineId: po2.lines[0].id, qty: 10 }], vendor_challan_no: 'DC2' }, store), 'g2');
pb = ok(api('pbills.create', { poId: po2.id, vendor_bill_no: 'R-78', vendor_bill_date: '2026-11-23', lines: [{ poLineId: po2.lines[0].id, qty: 10, rate: 6 }] }, acct), 'bill2'); check('a higher price in EUR is held', pb.status === 'on_hold');

// ================= checks
Store._memo = {}; Store.scope(co); const ic = dtIntegrityCheck_(Jobs.sysUser(co)); Store.scope(null); check('the nightly check finds nothing', JSON.stringify(ic).indexOf('allocations say') < 0 && !Store.find('wf.notification', n => /Nightly check found/.test(n.body)).length, ic);
check('debits = credits', r2(Store.find('fin.journal_line', () => true).reduce((a, z) => a + Number(z.debit) - Number(z.credit), 0)) === 0);
shift = new Real('2027-08-25T10:00:00+05:30').getTime() - Real.now(); Store._memo = {};
check('nine months on: marked late', (() => { Store.scope(co); const t = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '730519' }), 'si').token; const x = ok(api('fx.home', {}, t), 'h'); return x.receivable.some(z => z.late); })());
done();
