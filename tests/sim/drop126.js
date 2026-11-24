// Drop 12.6: quarterly GST returns and corrections, with the clock moved through the quarter October to December 2026. By hand:
// Oct: 10,000 registered (900+900), 2,000 unregistered (180+180). Nov: 5,000 to Tamil Nadu registered (IGST 900). Dec: 1,000 registered (90+90), 3,000 unregistered (270+270).
// Quarter: CGST = SGST 1,440, IGST 900: 3,780. Corrected in January to March: the buyer of the October bill; the buyer of the 2,000 bill is registered (what is left at 18 % in October: 0).
const Real = Date; let shift = 0;
class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
global.Date = Fake;
const at = ymd => { shift = new Real(ymd + 'T10:00:00+05:30').getTime() - Real.now(); };
at('2026-10-10');
const { check, signInAs, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
let dt = signInAs('digitrans.admin', '246810', '730519'); const P = {}, tok = {};
const user = (k, name, login, roles, pin) => { const u = ok(api('users.save', { name, login, roles }, dt), 'u'); P[k] = [login, pin]; tok[k] = signInAs(login, u.tempPin, pin); };
user('acc', 'Meera', 'meera@demo.in', ['ACC_MGR'], '471920'); user('acct', 'Biju', 'biju@demo.in', ['ACCOUNTANT'], '582930'); user('exec', 'Asha', 'asha@demo.in', ['SALES_EXEC'], '704152'); user('store', 'Kumar', 'kumar@demo.in', ['STORE_MGR'], '815263'); user('owner', 'Thomas', 'thomas@demo.in', ['OWNER'], '693041');
const go = day => { at(day); Store._memo = {}; dt = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '730519' }), 's').token; Object.keys(P).forEach(k => { tok[k] = ok(api('auth.signIn', { login: P[k][0], secret: P[k][1] }), k).token; }); };
const co = Store.all('mdm.company')[0].id, G = '32AAACD1234E1Z5', head = Store.find('mdm.branch', b => b.company_id === co)[0];
Tx.run('t', Auth.user(tok.acc), tx => tx.update('mdm.branch', head.id, { gstin: G, branch_type: 'head_office', address_line1: 'KINFRA Park', city: 'Kochi', state_code: '32', pin_code: '682030' }));
Store.apply('mdm.company', [], [{ id: co, row: Object.assign({}, Store.get('mdm.company', co), { credit_grace_days: 2000 }) }]);
const cu = (name, o) => { const x = ok(api('parties.save', party(Object.assign({ name }, o)), tok.exec), name).party; ok(editParty(tok.acc, x.id, b => Object.assign(b.customer, { credit_limit: 900000, credit_status: 'open' })), 'credit'); return x; };
const reg = cu('Sharma Traders', { gstin: '32ABCDE1234F1Z5', phone: '9847012345' }), tn = cu('Chennai Stores', { gstin: '33ABCDE5678F1Z3', phone: '9847012346', state: '33', city: 'Chennai', pin: '600001' }), un = cu('Local Buyer', { phone: '9847012347' });
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id, A = ok(api('items.save', { base_uom: 'NOS', tax_code_id: g18, name: 'Steel rack', hsn_sac: '7326', rate: 1000 }, dt), 'item').item; ok(api('items.verifyTax', { id: A.id, version: A.version }, tok.acct), 'v'); ok(api('items.opening', { id: A.id, qty: 200, unit_cost: 600 }, tok.store), 'op');
const sell = (c, q) => { const o = ok(api('orders.save', { customerId: Store.find('mdm.customer', x => x.party_id === c.id)[0].id, lines: [{ item_id: A.id, qty: q }] }, tok.exec), 'order').order; ok(api('orders.confirm', { id: o.id }, tok.exec), 'confirm'); const pend = ok(api('deliveries.pending', {}, tok.store), 'dp').find(x => x.id === o.id); ok(api('deliveries.create', { orderId: o.id, lines: pend.lines.map(l => ({ soLineId: l.soLineId, qty: l.left })) }, tok.store), 'deliver'); return ok(api('invoices.create', { orderId: o.id }, tok.exec), 'invoice'); };
const get = (period, o) => { Store._memo = {}; return ok(api('gst.get', Object.assign({ period }, o), tok.acct), 'get'); };
const o1 = sell(reg, 10), o2 = sell(un, 2);
let d = get('2026-10'); check('monthly until the setting says otherwise', d.q.on === false && d.q.due.r1 === '2026-11-11' && d.q.due.r3b === '2026-11-20' && d.amend && !d.amend.docs.length);
const st = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === 'gst.quarterly_from'); ok(api('settings.save', { key: 'gst.quarterly_from', version: st.version, value: '2026-10' }, dt), 'set');
go('2026-11-12'); const o3 = sell(tn, 5);
d = get('2026-10'); check('October: IFF by the 13th, PMT-06 by the 25th, filed with December', d.q.on && d.q.close === '2026-12' && d.q.due.iff === '2026-11-13' && d.q.due.pmt === '2026-11-25' && !d.q.due.r3b, d.q);
check('PMT-06: no last quarter to take 35 % of; the tax so far is 2,160', d.q.pmt.fixed.known === false && d.q.pmt.self.total === 2160 && d.q.pmt.self.cgst === 1080, d.q.pmt);
let f = ok(api('gst.json', { period: '2026-10' }, tok.acct), 'iff'), j = JSON.parse(f.json); check('the IFF has the registered bill only', /^IFF_/.test(f.fileName) && j.b2b.length === 1 && !j.b2cs && !j.hsn && !j.doc_issue, Object.keys(j));
check('no set-off in the middle of a quarter', /quarterly/.test(JSON.stringify(api('gst.setoff', { period: '2026-10' }, tok.acc)))); ok(api('gst.filed', { period: '2026-10', form: 'r1', arn: 'IFF1', on: '2026-11-12' }, tok.acc), 'iff filed');
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0].id; ok(api('gst.challan', { challan_no: 'C1', paid_on: '2026-11-12', bankId: bank, cgst: 1080, sgst: 1080 }, tok.acct), 'ch');
go('2026-12-12'); sell(reg, 1); sell(un, 3); d = get('2026-11'); check('November: 900 more, the challan taken off', d.q.pmt.self.total === 900 && d.q.pmt.self.igst === 900 && d.r1.b2b.length === 1, d.q.pmt.self);
go('2027-01-12'); d = get('2026-12'); check('December is the whole quarter: 3,780, CGST 1,440, IGST 900; the books agree', d.tax.cgst === 1440 && d.tax.sgst === 1440 && d.tax.igst === 900 && d.booksDiff === 0 && d.q.due.r1 === '2027-01-13' && d.q.due.r3b === '2027-01-22', [d.tax, d.booksDiff, d.q.due]);
j = JSON.parse(ok(api('gst.json', { period: '2026-12' }, tok.acct), 'r1').json); const inv = j.b2b.reduce((a, g) => a.concat(g.inv.map(i => i.inum)), []); check('the quarter’s file: not again what went in the IFF; all other sales', inv.length === 2 && !inv.includes(o1.no) && inv.includes(o3.no) && j.b2cs[0].txval === 5000 && j.fp === '122026', inv);
check('to pay: 1,620 (720 CGST and SGST less 360 each… by challan)', d.shortTotal === 1620, d.short);
check('the set-off needs the cash', /still to be paid/.test(JSON.stringify(api('gst.setoff', { period: '2026-12' }, tok.acc)))); ok(api('gst.challan', { challan_no: 'C2', paid_on: '2027-01-12', bankId: bank, cgst: 360, sgst: 360, igst: 900 }, tok.acct), 'ch2');
ok(api('gst.setoff', { period: '2026-12' }, tok.acc), 'setoff'); ok(api('gst.filed', { period: '2026-12', form: 'r1', arn: 'R1', on: '2027-01-12' }, tok.acc), 'r1 filed'); ok(api('gst.filed', { period: '2026-12', form: 'r3b', arn: 'R3', on: '2027-01-12' }, tok.acc), 'r3 filed');
check('the month-end list takes the set-off for all three months', ['2026-10', '2026-11', '2026-12'].every(m => { const c = ok(api('pe.month', { period: m }, tok.acct), 'm').checks.find(x => /gst/.test(x.key)); return !c || c.done; }));
d = get('2027-01'); check('PMT-06 of January: 35 % of 3,780 = 504 + 504 + 315 = 1,323', d.q.pmt.fixed.pct === 35 && d.q.pmt.fixed.total === 1323, d.q.pmt.fixed);
// corrections
d = get('2027-01'); const doc = (k, no) => d.amend.docs.find(x => x.kind === k && x.no === no); check('only documents of filed returns can be corrected', !!doc('buyer_gstin', o1.no) && !!doc('now_registered', o2.no) && !d.amend.docs.some(x => x.month >= '2027-01'), d.amend.docs.map(x => x.kind + x.no));
const good = '32ABCDE9999F1Z1', save = o => api('gst.amSave', Object.assign({ period: '2027-01', kind: 'buyer_gstin', docId: doc('buyer_gstin', o1.no).id, new_gstin: good, reason: 'Typed wrongly' }, o), tok.acct);
check('a wrong form, the same GSTIN, no reason are refused; sales may not', !save({ new_gstin: '32X' }).ok && !save({ new_gstin: '32ABCDE1234F1Z5' }).ok && !save({ reason: '' }).ok && !api('gst.amSave', { period: '2027-01' }, tok.exec).ok);
d = ok(save({}), 'am'); check('in the IFF of January as 9A, the old bill named', d.r1.b2ba.length === 1 && d.r1.b2ba[0].gstin === good && !d.amend.docs.some(x => x.no === o1.no)); j = JSON.parse(ok(api('gst.json', { period: '2027-01' }, tok.acct), 'j').json); check('its JSON', j.b2ba[0].ctin === good && j.b2ba[0].inv[0].oinum === o1.no && j.b2ba[0].inv[0].oidt === '10-10-2026' && j.b2ba[0].inv[0].itms[0].itm_det.camt === 900, j.b2ba);
check('the tax of the month does not move', d.tax.cgst === 0 && d.tax.igst === 0 && get('2026-12').ret.changed === false);
check('a small bill is reported in the quarter’s return, not the IFF', /quarter/.test(JSON.stringify(api('gst.amSave', { period: '2027-01', kind: 'now_registered', docId: o2.id, new_gstin: good, reason: 'x' }, tok.acct))));
d = get('2027-03'); d = ok(api('gst.amSave', { period: '2027-03', kind: 'now_registered', docId: o2.id, new_gstin: '32ABCDE8888F1Z2', reason: 'Gave the GSTIN later' }, tok.acct), 'am2');
check('reported to the registered buyer now, and October’s small sales of that rate are revised to 0', d.r1.b2b.some(x => x.no === o2.no) && d.r1.b2csa.length === 1 && d.r1.b2csa[0].month === '2026-10' && d.r1.b2csa[0].taxable === 0 && d.tax.cgst === 0, d.r1.b2csa);
j = JSON.parse(ok(api('gst.json', { period: '2027-03' }, tok.acct), 'j').json); check('its JSON', j.b2csa[0].omon === '102026' && j.b2csa[0].itms[0].txval === 0 && j.b2b.some(g => g.ctin === '32ABCDE8888F1Z2'), j.b2csa);
const row = get('2027-01').amend.rows.find(x => x.kind === 'buyer_gstin'); ok(api('gst.amDrop', { id: row.id, version: row.version, period: '2027-01' }, tok.acct), 'drop'); check('a correction not yet filed can be taken back', !get('2027-01').r1.b2ba.length);
go('2027-12-02'); d = get('2027-11'); check('not after 30 November after the year', !d.amend.docs.some(x => x.month <= '2027-03'));
// without the new table (before setupAll) the returns still open
const dd = Config.dd(), cut = dd.tables['fin.gst_amendment']; delete dd.tables['fin.gst_amendment']; d = get('2026-12'); check('before setup has run the returns open as before', d.amend === null && d.tax.cgst === 1440 && !api('gst.amSave', { period: '2027-11' }, tok.acct).ok); dd.tables['fin.gst_amendment'] = cut;
done();
