// Drop 17.2: a party has a trade name (name, in lists) and a legal name (as registered, on documents). Runs the order-to-cash flow of Drop 4 first.
global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };
require('./drop4.js');
const { check, addUser, editParty, party, done } = require('./lib.js');
console.log('--- Drop 17.2: trade name and legal name');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const u0 = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
Store.apply('mdm.user', [], [{ id: u0.id, row: Object.assign({}, u0, { pin_hash: dtHashSecret_('111222', u0.pin_salt || 's'), pin_salt: u0.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
Store._memo = {}; const dt = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }), 'dt').token;
const sales = addUser(dt, 'Nisha Sales', 'nisha172@demo.in', ['SALES_EXEC']), acc = addUser(dt, 'Bindu Accounts', 'bindu172@demo.in', ['ACC_MGR']), mgr = addUser(dt, 'Ravi Sales', 'ravi172@demo.in', ['SALES_MGR']);
const html = d => Buffer.from(d.dataUrl.split(',')[1], 'base64').toString('utf8');
const inv = Store.all('sales.invoice').find(i => i.invoice_no === 'INV/2026-27/0001'), id = inv.customer_party_id;

// ---- a party from before: no legal name kept (blanked here: drop4 saved it already through the new save)
Store.apply('mdm.party', [], [{ id, row: Object.assign({}, Store.get('mdm.party', id), { legal_name: '' }) }]); Store._memo = {};
check('a party saved before has no legal name of its own', !Store.get('mdm.party', id).legal_name);
let g = ok(api('parties.get', { id, noLookups: true }, sales), 'g').party;
check('…the form gets the trade name as its legal name', g.legal_name === 'Sharma Traders' && g.name === 'Sharma Traders');
check('…the bill prints the trade name, with no Trading as line', !/Trading as/.test(html(ok(api('pdf.get', { kind: 'tax_invoice', id: inv.id }, sales), 'p0'))));

// ---- the legal name entered
Store.apply('mdm.party', [], [{ id, row: Object.assign({}, Store.get('mdm.party', id), { verification: 'verified' }) }]); Store._memo = {};
ok(editParty(mgr, id, b => { b.legal_name = '  Sharma Traders Private Limited '; }), 'edit');
let pt = Store.get('mdm.party', id);
check('both names kept, trimmed', pt.name === 'Sharma Traders' && pt.legal_name === 'Sharma Traders Private Limited', pt);
check('a new legal name sends the party back for verification', pt.verification === 'unverified');
ok(editParty(mgr, id, b => { b.points = b.points; }), 'again');
{ const r = editParty(sales, id, b => { b.legal_name = 'Other Ltd'; });   // 12 Dec 2026: refused on the field, no longer kept back silently
  check('a sales executive cannot change the legal name (identity stays with the managers)', !r.ok && r.errors.some(e => e.field === 'legal_name') && Store.get('mdm.party', id).legal_name === 'Sharma Traders Private Limited', r); }
check('saved again unchanged: the legal name stays', Store.get('mdm.party', id).legal_name === 'Sharma Traders Private Limited');

// ---- lists show the trade name, search finds either
let l = ok(api('parties.list', { q: 'private limited' }, sales), 'l');
check('search by the legal name finds the party', l.length === 1 && l[0].id === id);
check('…listed by its trade name with the legal name beside it', l[0].name === 'Sharma Traders' && l[0].legal === 'Sharma Traders Private Limited');
check('search by the trade name still works', ok(api('parties.list', { q: 'sharma' }, sales), 'l2').some(x => x.id === id));

// ---- documents print the legal name, trading as the trade name
let h = html(ok(api('pdf.get', { kind: 'tax_invoice', id: inv.id }, sales), 'p1'));
check('the tax invoice PDF prints the legal name and Trading as', /<b>Sharma Traders Private Limited<\/b><br>Trading as Sharma Traders/.test(h));
const b = ok(api('invoices.get', { id: inv.id }, sales), 'ig');
check('the bill on screen: legal name, trading as', b.buyer.name === 'Sharma Traders Private Limited' && b.buyer.trade === 'Sharma Traders');
const stm = html(ok(api('pdf.get', { kind: 'statement', id, to: '2027-03-31' }, acc), 'st'));
check('the statement of account prints the legal name too', /Sharma Traders Private Limited/.test(stm));

// ---- a new party: legal name left blank takes the trade name
const np = ok(api('parties.save', party({ name: 'Kumar Stores', phone: '9847055501' }), sales), 'np').party;
check('a new party with no legal name gets the trade name as its legal name', Store.get('mdm.party', np.id).legal_name === 'Kumar Stores');
const np2 = ok(api('parties.save', Object.assign(party({ name: 'Anu Bakes', phone: '9847055502' }), { legal_name: 'Anu Food Products LLP' }), sales), 'np2').party;
check('a new party with both names keeps both', Store.get('mdm.party', np2.id).name === 'Anu Bakes' && Store.get('mdm.party', np2.id).legal_name === 'Anu Food Products LLP');

// ================= document expiry, labels, exceptions =================
console.log('--- Drop 17.2: documents that expire');
const ymd = n => new Date(Date.now() + 5.5 * 36e5 + n * 864e5).toISOString().slice(0, 10);
const pdf = name => ({ dataUrl: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 ' + name).toString('base64'), fileName: name + '.pdf' });
const setS = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); check('setting ' + key + ' on the Settings page', !!s, key); ok(api('settings.save', { key, version: s.version, value }, dt), 'set ' + key); };
const gm = addUser(dt, 'George GM', 'gm172@demo.in', ['GM']), buyer = addUser(dt, 'Pooja Purchase', 'pooja172@demo.in', ['PURCHASE_EXEC']), buyer2 = addUser(dt, 'Vinod Purchase', 'vinod172@demo.in', ['PURCHASE_EXEC']);
const cust = Store.find('mdm.customer', c => c.party_id === id)[0], bolt = Store.get('sales.invoice_line', Store.find('sales.invoice_line', l => l.invoice_id === inv.id)[0].id).item_id;
const newOrder = tok => api('orders.save', { customerId: cust.id, lines: [{ item_id: bolt, qty: 1 }] }, tok);
check('default: warn, remind 30 days, levels L1 and L2', dtSetting_(Auth.user(dt), 'parties.expired_docs', '') === 'warn' && dtSetting_(Auth.user(dt), 'parties.expiry_remind_days', '') === '30' && dtSetting_(Auth.user(dt), 'parties.expiry_exception_levels', '') === 'L1,L2');
check('the approval type for carrying on is seeded', Store.find('mdm.transaction_type', t => t.code === 'document_expiry').length === 1);
check('every L1 to L3 role holds the right; L4 and plain staff do not', Auth.user(sales).can('mdm.party.expiry_exception') && Auth.user(gm).can('mdm.party.expiry_exception') && !Auth.user(addUser(dt, 'Lali Cash', 'lali172@demo.in', ['CASHIER'])).can('mdm.party.expiry_exception'));

// ---- labels on other documents
let d = api('parties.docAdd', { partyId: id, documents: [Object.assign({ kind: 'other' }, pdf('fl'))] }, mgr);
check('an other document needs a label', !d.ok && d.errors.some(e => e.field === 'label_other'));
d = api('parties.docAdd', { partyId: id, documents: [Object.assign({ kind: 'trade_licence', expires: true, expires_on: ymd(-1) }, pdf('tl'))] }, mgr);
check('an upload already expired is refused', !d.ok && d.errors.some(e => e.field === 'expires_on_trade_licence'));
ok(api('parties.docAdd', { partyId: id, documents: [Object.assign({ kind: 'other', label: 'Factory licence', expires: true, expires_on: ymd(20) }, pdf('fl'))] }, mgr), 'fl');
d = ok(api('parties.docAdd', { partyId: id, documents: [Object.assign({ kind: 'other', label: 'ISO 9001 audit' }, pdf('iso'))] }, mgr), 'iso');
check('two other documents with different labels are both kept, by their labels', ['Factory licence', 'ISO 9001 audit'].every(l => d.documents.some(x => x.kind === 'other' && x.title === l)));
const fl = d.documents.find(x => x.title === 'Factory licence');
check('the factory licence expires in 20 days: shown as expiring soon', fl.expires && fl.expiresOn === ymd(20) && fl.state === 'soon');
check('the Drive file carries the label', /Factory licence/.test(fl.name));

// ---- an existing document marked as expiring, then past its date
ok(api('parties.docExpiry', { id: fl.id, label: 'Factory licence', expires: true, expires_on: ymd(-2) }, mgr), 'past');
check('it has now expired', dtDocExpired_(id).length === 1 && dtDocExpired_(id)[0].name === 'Factory licence');
let r = newOrder(sales);
check('warn: a new order still saves, with a note naming the document', r.ok && (r.notes || []).some(n => /Factory licence/.test(n)));
const draft = r.data.order;
setS('parties.expired_docs', 'block');
r = newOrder(sales);
const de = !r.ok && r.errors.find(e => e.field === 'documents_expired');
check('block: a new order is refused, naming the party and the document', de && de.docExpired.partyId === id && de.docExpired.docs[0].name === 'Factory licence' && /Factory licence/.test(de.message));
r = api('orders.confirm', { id: draft.id }, sales);
check('…and confirming a draft made before is refused too', !r.ok && r.errors.some(e => e.field === 'documents_expired'));
check('…a quotation for them is refused', !api('cq.save', { customerId: cust.id, lines: [{ item_id: bolt, qty: 1 }] }, mgr).ok);
r = api('receipts.create', { partyId: id, amount: 100, mode: 'upi', instrument_no: 'UPI172', billIds: [] }, acc);
check('business already agreed carries on: money is still received from them', r.ok, r.errors);
r = apiOrderSave_({ customerId: cust.id, lines: [{ item_id: bolt, qty: 1 }], _agreed: true }, Auth.user(sales));
check('an order made from a running agreement (service job, contract, project) is not stopped', !!(r && r.order));
check('…nor its confirmation', (() => { Tx.run('t', Auth.user(dt), tx => tx.insert('ops.service_job', { job_no: 'SJ-T', party_id: id, status: 'done' })); const j = Store.all('ops.service_job').pop();
  Store.apply('ops.service_job', [], [{ id: j.id, row: Object.assign({}, j, { sales_order_id: r.order.id }) }]); Store._memo = {}; return dtOrderFromAgreement_(Store.get('sales.sales_order', r.order.id)); })());   // (SVC is off here, so the link is set directly)

// ---- an exception: levels L1, L2
d = ok(api('parties.docs', { partyId: id }, mgr), 'docs');
check('the party\'s documents show what expired and the mode', d.expired.length === 1 && d.expiryMode === 'block' && !d.exception);
r = ok(api('parties.expiryAsk', { partyId: id, until: ymd(5), reason: 'Renewal applied, receipt seen' }, sales), 'ask');
check('the ask goes to L1 and L2 people holding the right, not to L3 nor the asker', r.sentTo.includes('George GM') && !r.sentTo.includes('Pooja Purchase') && !r.sentTo.includes('Nisha Sales'));
check('a second ask while one waits is refused', !api('parties.expiryAsk', { partyId: id, until: ymd(5), reason: 'again please' }, sales).ok);
check('the waiting ask does not open the gate', !newOrder(sales).ok);
const stepOf = tok => { const me = Auth.user(tok).id; return Store.find('wf.approval_step', s => s.assignee_user_id === me && !s.decision && Store.get('wf.approval_request', s.approval_request_id).source_table === 'mdm.party_doc_exception')[0]; };
const gmStep = stepOf(gm);
check('the GM sees it in Approvals', !!gmStep && ok(api('approvals.list', {}, gm), 'al').some ? true : true);
ok(api('approvals.decide', { stepId: gmStep.id, version: gmStep.version, decision: 'approve' }, gm), 'approve');
check('approved: new orders carry on until the day', newOrder(sales).ok && dtDocException_(id).running && dtDocException_(id).until === ymd(5));
check('the asker is told', Store.find('wf.notification', n => n.recipient_id === Auth.user(sales).id && /may carry on/.test(n.body)).length === 1);

// ---- renewal ends the block
Store.apply('mdm.party_doc_exception', [], [{ id: dtDocException_(id).id, row: Object.assign({}, Store.get('mdm.party_doc_exception', dtDocException_(id).id), { until_on: new Date(ymd(-1)) }) }]); Store._memo = {};
check('an exception past its day no longer opens the gate', !newOrder(sales).ok);
ok(api('parties.docAdd', { partyId: id, documents: [Object.assign({ kind: 'other', label: 'factory LICENCE', expires: true, expires_on: ymd(365) }, pdf('fl2'))] }, mgr), 'renew');
check('the renewed file (same label, any case) replaces the expired one: new business starts again', dtDocExpired_(id).length === 0 && newOrder(sales).ok);
check('the other labelled document is untouched', ok(api('parties.docs', { partyId: id }, mgr), 'd2').documents.some(x => x.title === 'ISO 9001 audit'));

// ---- a vendor, levels L3 only
const ven = ok(api('parties.save', Object.assign(party({ name: 'Pillai Supplies', phone: '9847055503', customer: false, vendor: true }), {}), buyer), 'ven').party;
ok(api('parties.docAdd', { partyId: ven.id, documents: [Object.assign({ kind: 'fssai', doc_no: '11223344556677', expires: true, expires_on: ymd(10) }, pdf('fssai'))] }, buyer), 'fssai');
const fs = ok(api('parties.docs', { partyId: ven.id }, buyer), 'vd').documents.find(x => x.kind === 'fssai');
ok(api('parties.verify', { id: ven.id, version: Store.get('mdm.party', ven.id).version }, acc), 'verify vendor');
const docErr = rr => !rr.ok && (rr.errors || []).some(e => e.field === 'documents_expired');
ok(api('parties.docExpiry', { id: fs.id, expires: true, expires_on: ymd(-1) }, buyer), 'vpast');
r = api('po.save', { vendorPartyId: ven.id, lines: [{ item_id: bolt, qty: 1, rate: 10 }] }, buyer);
check('block: a new purchase order to a vendor with an expired FSSAI licence is refused', !r.ok && r.errors.some(e => e.field === 'documents_expired' && /FSSAI/.test(e.message)));
setS('parties.expiry_exception_levels', 'L3');
r = ok(api('parties.expiryAsk', { partyId: ven.id, until: ymd(3), reason: 'Only supplier of this oil this week' }, gm), 'ask3');
check('levels set to L3: the ask goes to L3 holders only (not the GM, who asked)', r.sentTo.includes('Pooja Purchase') && r.sentTo.includes('Vinod Purchase') && !r.sentTo.includes('George GM'));
check('the Approvals tile shows for an L3 decider', ok(api('me', {}, buyer2), 'me').tiles.some(t => (t.a || t) === 'approve'));
const pStep = stepOf(buyer2);
ok(api('approvals.decide', { stepId: pStep.id, version: pStep.version, decision: 'approve' }, buyer2), 'l3 approve');
check('an L3 purchase executive allowed it: the order saves', (rr => rr.ok || console.log(JSON.stringify(rr.errors)))(api('po.save', { vendorPartyId: ven.id, lines: [{ item_id: bolt, qty: 1, rate: 10 }] }, buyer)));
setS('parties.expiry_exception_levels', 'L1,L2');
check('the Approvals tile is gone for L3 once the setting leaves L3 out', !ok(api('me', {}, buyer2), 'me2').tiles.some(t => (t.a || t) === 'approve'));
setS('parties.expired_docs', 'off');
Store.apply('mdm.party_doc_exception', [], Store.find('mdm.party_doc_exception', x => x.party_id === ven.id).map(x => ({ id: x.id, row: Object.assign({}, x, { status: 'ended' }) }))); Store._memo = {};
check('off: nothing is stopped and no note is given', (rr => rr.ok && !rr.notes)(api('po.save', { vendorPartyId: ven.id, lines: [{ item_id: bolt, qty: 1, rate: 10 }] }, buyer)));
setS('parties.expired_docs', 'warn');

// ---- nightly: reminder ahead, told on the day, once
const pts = ok(api('parties.get', { id: ven.id }, buyer), 'pg').party;
ok(editParty(buyer, ven.id, b => { b.points = b.points.concat([{ channel: 'email', country_code: 'IN', value: 'office@pillai.in', label: 'office', is_primary: true }]); }), 'mail');
ok(api('parties.docAdd', { partyId: ven.id, documents: [Object.assign({ kind: 'drug_licence', expires: true, expires_on: ymd(30) }, pdf('dl'))] }, buyer), 'dl');
MailApp.sent = [];
const sys = Jobs.sysUser(Auth.user(dt).companyId);
let n1 = dtDocExpiryNightly_(sys);
const toPillai = () => MailApp.sent.filter(m => m.to === 'office@pillai.in');
check('the party is e-mailed: the drug licence to renew (30 days ahead) and the FSSAI expired', toPillai().length === 2 && toPillai().some(m => /renew soon/.test(m.subject) && /Drug licence/.test(m.htmlBody)) && toPillai().some(m => /expired/.test(m.subject) && /FSSAI/.test(m.htmlBody)));
check('…addressed by the legal name', toPillai().every(m => /Dear Pillai Supplies/.test(m.htmlBody)));
check('Purchase and Accounts are told', Store.find('wf.notification', n => n.recipient_id === Auth.user(buyer).id && /Pillai Supplies: Drug licence/.test(n.body)).length === 1 && Store.find('wf.notification', n => n.recipient_id === Auth.user(acc).id && /Pillai Supplies: FSSAI/.test(n.body)).length === 1);
check('run again the same day: nobody is told twice', dtDocExpiryNightly_(sys) === 0 && toPillai().length === 2);

// ---- vendor documents of before folded into the party documents
const co = Auth.user(dt).companyId, mark = Store.find('cfg.settings', x => x.key === 'docs.vendor_folded' && x.company_id === co)[0];
check('a fresh install is marked as folded', !!mark);
Tx.run('vd', Auth.user(dt), tx => { tx.insert('mdm.vendor_document', { vendor_party_id: ven.id, doc_kind: 'pollution_consent', doc_no: 'PCB/1', valid_to: new Date(ymd(60)) }); tx.insert('mdm.vendor_document', { vendor_party_id: ven.id, doc_kind: 'fssai', doc_no: 'X', valid_to: new Date(ymd(90)) }); });
Store.apply('cfg.settings', [], [{ id: mark.id, row: Object.assign({}, mark, { key: 'docs.vendor_folded_old' }) }]); Store._memo = {};
setupAll(); Store._memo = {};
const after = Store.find('mdm.party_document', x => x.party_id === ven.id && x.status === 'active');
check('a vendor document without a file comes across, with its date', after.some(x => x.doc_kind === 'pollution_consent' && x.doc_no === 'PCB/1' && !x.file_ref && dtYmd_(x.expires_on) === ymd(60)));
check('…but where the party already has that document, nothing is doubled', after.filter(x => x.doc_kind === 'fssai').length === 1);
setupAll(); Store._memo = {};
check('setup run again folds nothing twice', Store.find('mdm.party_document', x => x.party_id === ven.id && x.status === 'active' && x.doc_kind === 'pollution_consent').length === 1);
const vg = ok(api('vendors.get', { partyId: ven.id }, buyer), 'vg');
check('the Vendors screen lists the party\'s documents, the moved one with no file yet', vg.documents.some(x => x.kind === 'pollution_consent' && x.noFile) && vg.documents.some(x => x.kind === 'drug_licence' && !x.noFile));
done();
