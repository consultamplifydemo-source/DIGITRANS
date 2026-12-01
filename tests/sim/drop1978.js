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

// ================= sealed quotes
const owner = addUser(dt, 'Omana Owner', 'omana1978@demo.in', ['OWNER']), pexec2 = addUser(dt, 'Anu Purchase', 'anu1978@demo.in', ['PURCHASE_EXEC']);
const rl = req.lines[0].id, term30 = Store.find('mdm.payment_term', t => Number(t.days) === 30)[0].id;
const quote = (tok, v, rate) => ok(api('quotes.save', { requestId: req.id, rfqId: rfq.id, vendorPartyId: v.id, freight: 0, delivery_days: 7, payment_term_id: term30, lines: [{ request_line_id: rl, item_id: it.id, qty: 100, rate }] }, tok), 'quote');
quote(pexec, A, 190); quote(pexec2, B, 185); quote(pexec2, D, 199);
const qOf = v => Store.find('purchase.supplier_quote', q => q.rfq_id === rfq.id && q.vendor_party_id === v.id)[0];
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const seen = (list) => list.filter(q => !q.sealed && q.landed > 0).map(q => q.vendor).sort().join();
let rg = ok(api('rfq.get', { id: rfq.id }, owner), 'rfq owner');
check('sealed: while the reply-by date is ahead the owner sees that three quotes are in, and no figures', rg.quotes.length === 3 && rg.quotes.every(q => q.sealed && !q.landed && !(q.lines || []).length) && rg.sealedUntil === ymd(5), rg.quotes);
check('sealed: the person who entered a quote still sees it, no other', seen(ok(api('rfq.get', { id: rfq.id }, pexec), 'g').quotes) === 'Kerala Polymers');
check('sealed: the request\'s own quote list is sealed too', seen(ok(api('requests.get', { id: req.id }, owner), 'req').request.quotes) === '');
let ev1 = ok(api('rfq.evaluate', { id: rfq.id }, owner), 'ev');
check('sealed: the evaluation sheet shows no figures', ev1.quotes.every(q => q.sealed && !q.landed && !q.score), ev1.quotes);
r = api('rfq.award', { id: rfq.id, version: Store.get('purchase.rfq', rfq.id).version, quoteId: qOf(B).id, as: 'po' }, sup);
check('sealed: the award is refused until the date', !r.ok && /sealed until/.test(err(r)), err(r));
r = api('po.save', { quoteId: qOf(B).id, vendorPartyId: B.id, requestId: req.id, lines: [{ item_id: it.id, qty: 100, rate: 185 }] }, pexec);
check('sealed: no order can be made from a sealed quote', !r.ok && /sealed/.test(err(r)), err(r));
const reg = ok(api('registers.run', { id: 'rfq' }, owner), 'reg');
check('sealed: register 10.14 shows how many quotes, not the lowest', (reg.rows.find(x => x.no === Store.get('purchase.rfq', rfq.id).rfq_no) || {}).lowest === null && (reg.rows.find(x => x.no === Store.get('purchase.rfq', rfq.id).rfq_no) || {}).quotes === 3, reg.rows);
const logRows = ok(api('editlog.list', { q: 'supplier_quote' }, owner), 'log').rows || ok(api('editlog.list', { q: 'supplier_quote' }, owner), 'log');
const lineRates = rows => (rows.rows || rows).filter(x => x.table === 'purchase.supplier_quote_line').map(x => JSON.parse(x.after || '{}').rate);
check('sealed: the edit log hides the figures of a sealed quote', lineRates(logRows).length >= 3 && lineRates(logRows).every(x => x === '***'), lineRates(logRows));
setS('rfq.sealed', 'no');
check('sealed: with the setting off the owner (allowed early) sees every quote', seen(ok(api('rfq.get', { id: rfq.id }, owner), 'g').quotes) === 'Cochin Chemicals,Kerala Polymers,Thrissur Plastics');
check('sealed: …a Purchase executive still sees only their own', seen(ok(api('rfq.get', { id: rfq.id }, pexec), 'g').quotes) === 'Kerala Polymers');
setS('rfq.sealed', 'yes');
Store.apply('purchase.rfq', [], [{ id: rfq.id, row: Object.assign({}, Store.get('purchase.rfq', rfq.id), { reply_by: ymd(-1) }) }]);
check('sealed: once the reply-by date has passed everyone with the RFQ right sees them', seen(ok(api('rfq.get', { id: rfq.id }, pexec), 'g').quotes) === 'Cochin Chemicals,Kerala Polymers,Thrissur Plastics');
check('sealed: …and the edit log shows the figures', lineRates(ok(api('editlog.list', { q: 'supplier_quote' }, owner), 'log')).includes(185));
Store.apply('purchase.rfq', [], [{ id: rfq.id, row: Object.assign({}, Store.get('purchase.rfq', rfq.id), { reply_by: ymd(5) }) }]);

// ================= replies to RFQs (a second request and RFQ, nothing quoted yet)
const pdf = name => ({ dataUrl: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 ' + name).toString('base64'), fileName: name + '.pdf' });
const it2 = ok(api('items.save', { name: 'Hardener', hsn_sac: '3907', base_uom: 'KGS', rate: 300, tax_code_id: g18 }, dt), 'item2').item; ok(api('items.verifyTax', { id: it2.id, version: it2.version }, acct), 'v2');
const req2 = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 40 }, { item_id: it2.id, qty: 10 }], submit: true, confirmDuplicate: true }, prod), 'req2').request;
let rfq2 = ok(api('rfq.save', { requestId: req2.id, vendorPartyIds: [A.id, B.id, D.id], reply_by: ymd(3) }, pexec), 'rfq2'); rfq2 = ok(api('rfq.issue', { id: rfq2.id, version: rfq2.version }, pexec), 'issue2');
const tokD = /[?&]v=([A-Za-z0-9_\-]+)/.exec(ok(api('vendors.portalLink', { partyId: D.id }, pexec), 'link D').url)[1];
let pr = ok(api('portal.v.rfq', { token: tokD, rfqId: rfq2.id }), 'rfq D');
check('quotes: the vendor sees the RFQ\'s two items, the reply-by date, no quote of theirs yet', pr.items.length === 2 && pr.replyBy === ymd(3) && pr.mine === null && pr.items.some(x => x.item === 'Hardener' && x.qty === 10), pr);
const l1 = req2.lines.find(l => l.item_id === it.id).id, l2 = req2.lines.find(l => l.item_id === it2.id).id;
const vq = (lines, extra) => api('portal.v.quote', Object.assign({ token: tokD, rfqId: rfq2.id, lines, deliveryDays: 10, freight: 300, paymentTermDays: 30, quoteRef: 'TP/Q/88' }, extra || {}));
let vr = vq([{ requestLineId: l1, rate: 188 }, { requestLineId: l2, rate: 290, discountPct: 2 }], { file: pdf('quotation') });
const vqRow = () => Store.find('purchase.supplier_quote', q => q.rfq_id === rfq2.id && q.vendor_party_id === D.id && q.status !== 'withdrawn');
check('quotes: the vendor\'s reply is a quote of the RFQ, marked from the vendor, with their file', vr.ok && vqRow().length === 1 && vqRow()[0].source === 'vendor' && Number(vqRow()[0].revision) === 0 && !!vqRow()[0].attachment_ref && !!vqRow()[0].submitted_at && Number(vqRow()[0].landed_value) === Ledger.r2(40 * 188 + 10 * 290 * 0.98 + 300), err(vr));
vr = vq([{ requestLineId: l1, rate: 186 }, { requestLineId: l2, rate: 290, discountPct: 2 }]);
check('quotes: a change before the reply-by date is the same quote, revision 1', vr.ok && vqRow().length === 1 && Number(vqRow()[0].revision) === 1 && ok(api('portal.v.rfq', { token: tokD, rfqId: rfq2.id }), 'r').mine.lines.find(x => x.requestLineId === l1).rate === 186, err(vr));
vr = vq([{ requestLineId: req.lines[0].id, rate: 100 }]);
check('quotes: a line that is not on this RFQ\'s request is refused', !vr.ok, err(vr));
r = api('portal.v.rfq', { token: tokC, rfqId: rfq2.id });
check('quotes: a vendor not invited cannot open the RFQ', !r.ok, err(r));
check('quotes: the RFQ stays on the vendor\'s home after the first quote (in evaluation)', ok(api('portal.v.home', { token: tokD }), 'h').rfqs.some(x => x.id === rfq2.id && x.quoted));
Store.apply('purchase.rfq', [], [{ id: rfq2.id, row: Object.assign({}, Store.get('purchase.rfq', rfq2.id), { reply_by: ymd(0) }) }]);
vr = vq([{ requestLineId: l1, rate: 185 }, { requestLineId: l2, rate: 290 }]);
check('quotes: on the reply-by day itself a change is still taken', vr.ok && Number(vqRow()[0].revision) === 2, err(vr));
Store.apply('purchase.rfq', [], [{ id: rfq2.id, row: Object.assign({}, Store.get('purchase.rfq', rfq2.id), { reply_by: ymd(-1) }) }]);
vr = vq([{ requestLineId: l1, rate: 180 }, { requestLineId: l2, rate: 290 }]);
check('quotes: after the reply-by date it is refused', !vr.ok && /reply-by/.test(err(vr)), err(vr));
const opened = ok(api('rfq.get', { id: rfq2.id }, pexec), 'open').quotes.find(q => q.vendorId === D.id);
check('quotes: once open, staff see the vendor\'s quote marked from the vendor', opened && !opened.sealed && opened.source === 'vendor' && opened.landed > 0, opened);
const notes = u => Store.find('wf.notification', n => n.recipient_id === Auth.user(u).id).map(n => ({ message: n.body }));
const rfq2no = Store.get('purchase.rfq', rfq2.id).rfq_no;
dtVendorPortalJob_(Auth.user(sup)); dtVendorPortalJob_(Auth.user(sup));
check('quotes: once the reply-by date passes the RFQ\'s raiser is told the quotes are in, once', notes(pexec).filter(n => n.message.includes(rfq2no) && /quotes? in on/.test(n.message)).length === 1, notes(pexec).map(n => n.message));
setS('rfq.sealed', 'no');
const before = notes(owner).length;
const tokA3 = /[?&]v=([A-Za-z0-9_\-]+)/.exec(ok(api('vendors.portalLink', { partyId: A.id }, pexec), 'link A3').url)[1];
ok(api('portal.v.quote', { token: tokA3, rfqId: rfq.id, lines: [{ requestLineId: rl, rate: 189 }], deliveryDays: 7, freight: 0 }), 'A quotes');
check('quotes: with sealing off, people allowed to see early are told of a vendor\'s quote at once', notes(owner).length === before + 1 && /Kerala Polymers/.test(notes(owner).slice(-1)[0].message), notes(owner).slice(-2));
setS('rfq.sealed', 'yes');

// ================= acknowledgement and promised dates (order po to Kerala Polymers, 50 kg, due in 10 days)
const pol = Store.find('purchase.po_line', l => l.purchase_order_id === po.id)[0];
let vp = ok(api('portal.v.po', { token: tokA3, poId: po.id }), 'po A');
check('orders: the vendor sees their order: the line, its quantity and due date, not acknowledged', vp.no === Store.get('purchase.purchase_order', po.id).po_no && vp.lines.length === 1 && vp.lines[0].qty === 50 && vp.lines[0].due === ymd(10) && !vp.acknowledged, vp);
const pexecNotes = () => notes(pexec).length;
let n0 = pexecNotes();
vr = api('portal.v.ack', { token: tokA3, poId: po.id, ref: 'KP/SO/4411', note: 'Will dispatch in two lots' });
const poRow = () => Store.get('purchase.purchase_order', po.id);
check('orders: the vendor acknowledges: date today, their reference and note, marked by the vendor; the raiser is told', vr.ok && dtYmd_(poRow().vendor_ack_on) === ymd(0) && poRow().vendor_ack_ref === 'KP/SO/4411' && poRow().vendor_ack_by === 'vendor' && poRow().vendor_ack_note === 'Will dispatch in two lots' && pexecNotes() === n0 + 1, err(vr));
vr = api('portal.v.ack', { token: tokA3, poId: po.id, ref: 'again' });
check('orders: a second acknowledgement is refused', !vr.ok, err(vr));
n0 = pexecNotes();
vr = api('portal.v.promise', { token: tokA3, poId: po.id, lines: [{ lineId: pol.id, date: ymd(8), note: 'Ready early' }] });
const g1 = ok(api('po.get', { id: po.id }, pexec), 'po get').order;
check('orders: a promise before the due date is kept and shown beside the line, nobody told', vr.ok && g1.lines[0].promised === ymd(8) && g1.lines[0].promises.length === 1 && pexecNotes() === n0 && g1.ackBy === 'vendor', [err(vr), g1.lines[0]]);
vr = api('portal.v.promise', { token: tokA3, poId: po.id, lines: [{ lineId: pol.id, date: ymd(14), note: 'Raw material late' }] });
const g2 = ok(api('po.get', { id: po.id }, pexec), 'po get').order;
check('orders: a later promise is a second row; the latest is shown; the raiser is told it is after the due date', vr.ok && g2.lines[0].promised === ymd(14) && g2.lines[0].promises.length === 2 && pexecNotes() === n0 + 1 && Store.find('purchase.po_promise', x => x.po_line_id === pol.id).length === 2, g2.lines[0]);
check('orders: the order\'s own date is untouched (lateness still counts from it)', dtYmd_(pol.delivery_date || poRow().expected_date) === ymd(10) && (Store.get('purchase.po_line', pol.id).delivery_date || '') === (pol.delivery_date || ''));
vr = api('portal.v.promise', { token: tokA3, poId: po.id, lines: [{ lineId: pol.id, date: ymd(-2) }] });
check('orders: a promise in the past is refused', !vr.ok, err(vr));
vr = api('portal.v.promise', { token: tokA3, poId: poB.id, lines: [{ lineId: Store.find('purchase.po_line', l => l.purchase_order_id === poB.id)[0].id, date: ymd(5) }] });
check('orders: a promise on another vendor\'s order is not found', !vr.ok && /Not found/.test(err(vr)), err(vr));
Store.apply('purchase.po_line', [], [{ id: pol.id, row: Object.assign({}, Store.get('purchase.po_line', pol.id), { received_qty: 50 }) }]);
vr = api('portal.v.promise', { token: tokA3, poId: po.id, lines: [{ lineId: pol.id, date: ymd(3) }] });
check('orders: a line already received in full takes no promise', !vr.ok, err(vr));
Store.apply('purchase.po_line', [], [{ id: pol.id, row: Object.assign({}, Store.get('purchase.po_line', pol.id), { received_qty: 0 }) }]);
const pdfOut = ok(api('portal.v.pdf', { token: tokA3, poId: po.id }), 'pdf');
check('orders: the vendor downloads the order as a PDF', /^data:application\/pdf;base64,/.test(pdfOut.dataUrl) && /\.pdf$/.test(pdfOut.name), pdfOut.name);

done();
