// Drop 19.78: the vendor portal. Vendors reply to RFQs, acknowledge orders, promise dates, upload invoices and register, from a link.
const { check, signInAs, addUser, done } = require('./lib.js');
const ok = (r, what) => { if (!r.ok) throw new Error(what + ' ' + JSON.stringify(r).slice(0, 800)); return r.data; };
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const setting = k => (Store.find('cfg.settings', s => s.key === k && s.company_id === co)[0] || {}).value;
const holds = (role, perm) => { const r = Store.find('mdm.role', x => x.code === role)[0], p = Store.find('mdm.permission', x => x.code === perm)[0]; return !!(r && p && Store.find('mdm.role_permission', x => x.role_id === r.id && x.permission_id === p.id).length); };
const has = (t, c) => Config.has(t) && Config.table(t).cols.some(x => x.n === c);

// ================= schema
check('dictionary dd-2.68', DT.DD_VERSION === '2.68', DT.DD_VERSION);
check('vendor link columns', ['portal_token_hash', 'portal_expires_on', 'portal_sent_at', 'portal_last_seen_at'].every(c => has('mdm.vendor', c)));
check('quote source, submitted, file and revision', ['source', 'submitted_at', 'attachment_ref', 'revision'].every(c => has('purchase.supplier_quote', c)));
check('order acknowledged by and its note', ['vendor_ack_by', 'vendor_ack_note'].every(c => has('purchase.purchase_order', c)));
check('promised dates table', ['purchase_order_id', 'po_line_id', 'promised_on', 'note', 'source', 'entered_at'].every(c => has('purchase.po_promise', c)));
check('vendor invoice inbox table', ['vendor_party_id', 'purchase_order_id', 'invoice_no', 'invoice_date', 'taxable_value', 'tax_total', 'total_value', 'file_ref', 'file_name', 'note', 'status', 'supplier_bill_id', 'decided_by', 'decided_at', 'decline_reason', 'uploaded_at'].every(c => has('purchase.vendor_invoice', c)));
check('settings: quotes sealed, a link lives 365 days, registration off, 10 an hour', setting('rfq.sealed') === 'yes' && String(setting('vendor.portal_days')) === '365' && setting('vendor.register_on') === 'no' && String(setting('vendor.register_per_hour')) === '10');
check('rights: see sealed quotes (Purchase head, owner, GM), make vendor links (Purchase), take vendor invoices (Accounts)',
  ['PURCHASE_MGR', 'OWNER', 'GM'].every(r => holds(r, 'purchase.rfq.see_sealed')) && !holds('PURCHASE_EXEC', 'purchase.rfq.see_sealed') &&
  ['PURCHASE_EXEC', 'PURCHASE_MGR'].every(r => holds(r, 'mdm.vendor.portal')) && holds('ACC_MGR', 'purchase.vendor_invoice.take'));

// ================= fixtures: three vendors, an item, a request with an RFQ, an order
const { party } = require('./lib.js');
const sup = addUser(dt, 'Ravi Admin', 'ravi1978@demo.in', ['CLIENT_SUPER']), pexec = addUser(dt, 'Priya Purchase', 'priya1978@demo.in', ['PURCHASE_EXEC']);
const prod = addUser(dt, 'Suresh Production', 'suresh1978@demo.in', ['PROD_SUP']), acct = addUser(dt, 'Biju Accounts', 'biju1978@demo.in', ['ACCOUNTANT']), accMgr = addUser(dt, 'Meera Accounts Manager', 'meera1978@demo.in', ['ACC_MGR']);
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ') || JSON.stringify(r).slice(0, 200);
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847197801'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847197802'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847197803');
const D = vend('Thrissur Plastics', '32AAACT4444F1Z4', '9847197804');
const vrow = p => Store.find('mdm.vendor', v => v.party_id === p.id)[0];
const ymd = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
let rfq = ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id, D.id], reply_by: ymd(5) }, pexec), 'rfq');
rfq = ok(api('rfq.issue', { id: rfq.id, version: rfq.version }, pexec), 'issue');
const po = ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: A.id, expected_date: ymd(10), lines: [{ item_id: it.id, qty: 50, rate: 190 }] }, pexec), 'po').order.id }, pexec), 'submit').order;
const poB = ok(api('po.submit', { id: ok(api('po.save', { vendorPartyId: B.id, expected_date: ymd(10), lines: [{ item_id: it.id, qty: 20, rate: 195 }] }, pexec), 'po').order.id }, pexec), 'submit').order;

// ================= links
let lk = ok(api('vendors.portalLink', { partyId: A.id }, pexec), 'link A');
const tokA1 = /[?&]v=([A-Za-z0-9_\-]+)/.exec(lk.url)[1];
check('links: a Purchase executive makes a vendor\'s link; it is shown once, with its end date a year on', !!tokA1 && lk.expires === ymd(365) && vrow(A).portal_token_hash && vrow(A).portal_token_hash !== tokA1);
let home = ok(api('portal.v.home', { token: tokA1 }), 'home');
check('links: the vendor\'s home lists their open RFQ and their order only', home.vendor === 'Kerala Polymers' && home.rfqs.length === 1 && home.rfqs[0].id === rfq.id && home.orders.length === 1 && home.orders[0].id === po.id && !home.orders.some(o => o.id === poB.id), home);
lk = ok(api('vendors.portalLink', { partyId: A.id }, pexec), 'link A again');
const tokA2 = /[?&]v=([A-Za-z0-9_\-]+)/.exec(lk.url)[1];
let r = api('portal.v.home', { token: tokA1 });
check('links: a new link replaces the old one at once', !r.ok && /expired or been replaced/.test(err(r)) && ok(api('portal.v.home', { token: tokA2 }), 'new').vendor === 'Kerala Polymers', err(r));
r = api('portal.v.po', { token: tokA2, poId: poB.id });
check('links: another vendor\'s order asked for by id is not found', !r.ok && /Not found/.test(err(r)), err(r));
r = api('vendors.portalLink', { partyId: A.id }, prod);
check('links: someone without the right cannot make a link', !r.ok, err(r));
const lkC = ok(api('vendors.portalLink', { partyId: C.id }, pexec), 'link C'), tokC = /[?&]v=([A-Za-z0-9_\-]+)/.exec(lkC.url)[1];
check('links: a vendor not invited sees no RFQ and no order', (h => h.rfqs.length === 0 && h.orders.length === 0)(ok(api('portal.v.home', { token: tokC }), 'home C')));
Store.apply('mdm.vendor', [], [{ id: vrow(C).id, row: Object.assign({}, vrow(C), { portal_expires_on: ymd(-1) }) }]);
r = api('portal.v.home', { token: tokC });
check('links: a link past its end date is refused', !r.ok && /expired or been replaced/.test(err(r)), err(r));
Store.apply('mdm.vendor', [], [{ id: vrow(B).id, row: Object.assign({}, vrow(B), { status: 'blacklisted' }) }]);
r = api('vendors.portalLink', { partyId: B.id }, pexec);
check('links: a blacklisted vendor gets no link', !r.ok, err(r));
Store.apply('mdm.vendor', [], [{ id: vrow(B).id, row: Object.assign({}, vrow(B), { status: 'active' }) }]);

done();
