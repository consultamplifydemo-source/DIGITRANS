// Drop 17.1: documents as PDF files. Runs the order-to-cash flow of Drop 4, then makes, sends and records its documents.
// Bill INV/…/0001: 10 bolts at 100, 4 % off = 960 taxable, CGST 86.40 + SGST 86.40, round-off 0.20, total 1,133.
global.MailApp = { sent: [], quota: 100, sendEmail(o) { this.sent.push(o); this.quota--; }, getRemainingDailyQuota() { return this.quota; } };
require('./drop4.js');
const { check, addUser, editParty, done, G } = require('./lib.js');
console.log('--- Drop 17.1: documents as PDF files');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 700)); return r.data; };
const err = (r, f) => !r.ok && (f ? (r.errors || []).some(e => e.field === f) : true);
const u0 = Store.find('mdm.user', x => x.login === 'digitrans.admin')[0];
Store.apply('mdm.user', [], [{ id: u0.id, row: Object.assign({}, u0, { pin_hash: dtHashSecret_('111222', u0.pin_salt || 's'), pin_salt: u0.pin_salt || 's', locked_until: '', failed_count: 0, must_change_secret: false }) }]);
Store._memo = {}; const dt = ok(api('auth.signIn', { login: 'digitrans.admin', secret: '111222' }), 'dt').token;
const sales = addUser(dt, 'Nisha Sales', 'nisha17@demo.in', ['SALES_EXEC']), staff = addUser(dt, 'Babu Staff', 'babu17@demo.in', ['STAFF']), acc = addUser(dt, 'Bindu Accounts', 'bindu17@demo.in', ['ACC_MGR']), buyer = addUser(dt, 'Pooja Purchase', 'pooja17@demo.in', ['PURCHASE_EXEC']);
const html = d => Buffer.from(d.dataUrl.split(',')[1], 'base64').toString('utf8');
const inv = Store.all('sales.invoice').find(i => i.invoice_no === 'INV/2026-27/0001'), sharma = Store.get('mdm.party', inv.customer_party_id);
const setS = (key, value) => { const s = ok(api('settings.list', {}, dt), 's').settings.find(x => x.key === key); check('setting ' + key + ' is on the Settings page under documents', s && s.group === 'documents', s); ok(api('settings.save', { key, version: s.version, value }, dt), key); };

// ---- the tax invoice
let g = ok(api('pdf.get', { kind: 'tax_invoice', id: inv.id }, sales), 'inv'), h = html(g);
check('the bill as a PDF file named after it', g.name === 'Tax invoice INV-2026-27-0001.pdf' && /^data:application\/pdf;base64,/.test(g.dataUrl), g.name);
check('tax invoice, original for the recipient, buyer and GSTIN', /TAX INVOICE/.test(h) && /Original for recipient/.test(h) && /Sharma Traders/.test(h) && /32ABCDE1234F1Z5/.test(h) && !/Duplicate/.test(h));
check('figures by hand: 960.00 taxable, CGST and SGST 86.40, round-off 0.20, 1,133.00', /960\.00/.test(h) && (h.match(/86\.40/g) || []).length >= 4 && /0\.20/.test(h) && /1,133\.00/.test(h) && /One Thousand One Hundred Thirty-Three Rupees Only/.test(h) && !/IGST/.test(h));
check('the place of supply and due date are printed', /32 · Kerala/.test(h) && /Due by/.test(h));
check('signed for the company, made by computer', /Authorised signatory/.test(h) && /made by computer/.test(h));
const karnInv = Store.all('sales.invoice').find(i => Store.get('mdm.party', i.customer_party_id).name === 'Bengaluru Hardware');
check('another state: IGST, not CGST and SGST', /IGST/.test(html(ok(api('pdf.get', { kind: 'tax_invoice', id: karnInv.id }, sales), 'k'))) && !/CGST/.test(html(ok(api('pdf.get', { kind: 'tax_invoice', id: karnInv.id }, sales), 'k'))));
setS('pdf.invoice_copies', 'three'); h = html(ok(api('pdf.get', { kind: 'tax_invoice', id: inv.id }, sales), 'inv3'));
check('three copies in one file when set', /Original for recipient/.test(h) && /Duplicate for transporter/.test(h) && /Triplicate for supplier/.test(h) && (h.match(/class="page"/g) || []).length === 3);
setS('pdf.invoice_copies', 'original');
setS('pdf.footer', 'Subject to Kochi jurisdiction'); setS('pdf.terms_sales', 'Goods once sold are taken back only within 7 days');
const bank = Store.find('mdm.bank_account', b => b.account_kind !== 'cash')[0];
Store.apply('mdm.bank_account', [], [{ id: bank.id, row: Object.assign({}, bank, { is_default_receipt: true, bank_name: 'State Bank of India', ifsc: 'SBIN0070123', account_no: Crypto.enc('30112233445'), account_no_last4: '3445', upi_id: 'demo@sbi' }) }]); Store._memo = {};
h = html(ok(api('pdf.get', { kind: 'tax_invoice', id: inv.id }, sales), 'inv4'));
check('the bank for receipts, footer and terms from Settings', /State Bank of India/.test(h) && /30112233445/.test(h) && /SBIN0070123/.test(h) && /demo@sbi/.test(h) && /Subject to Kochi jurisdiction/.test(h) && /taken back only within 7 days/.test(h));
setS('pdf.show_bank', 'no'); check('no bank when switched off', !/State Bank of India/.test(html(ok(api('pdf.get', { kind: 'tax_invoice', id: inv.id }, sales), 'inv5')))); setS('pdf.show_bank', 'yes');

// ---- order confirmation, proforma, delivery challan, receipt, statement
const so = Store.get('sales.sales_order', inv.sales_order_id);
h = html(ok(api('pdf.get', { kind: 'sales_order', id: so.id }, sales), 'so'));
check('order confirmation with the bank, not marked not final', /ORDER CONFIRMATION/.test(h) && /SO\/2026-27\/0001/.test(h) && /State Bank of India/.test(h) && !/NOT FINAL/.test(h));
h = html(ok(api('pdf.get', { kind: 'proforma', id: so.id }, sales), 'pf'));
check('the same order as a proforma, which says it is not a tax invoice', /PROFORMA INVOICE/.test(h) && /not a tax invoice/.test(h));
const info0 = ok(api('pdf.info', { kind: 'sales_order', id: so.id }, sales), 'i0');
check('an order offers the confirmation or the proforma', JSON.stringify(info0.variants) === '["sales_order","proforma"]' && !info0.stop, info0);
const draft = ok(api('orders.save', { customerId: Store.find('mdm.customer', c => c.party_id === sharma.id)[0].id, lines: [{ item_id: Store.all('mdm.item')[0].id, qty: 1 }] }, sales), 'draft').order;
const di = ok(api('pdf.info', { kind: 'sales_order', id: draft.id }, sales), 'di');
check('a draft order: can be seen, marked not final, cannot be sent', /confirmed order/.test(di.stop) && /NOT FINAL/.test(html(ok(api('pdf.get', { kind: 'sales_order', id: draft.id }, sales), 'dg'))) && err(api('pdf.send', { kind: 'sales_order', id: draft.id, emails: ['a@b.in'] }, sales)) && err(api('pdf.mark', { kind: 'sales_order', id: draft.id, how: 'by_hand' }, sales)));
const dl = Store.all('sales.delivery').find(d => /KL07/.test(d.vehicle_no));
h = html(ok(api('pdf.get', { kind: 'delivery_challan', id: dl.id }, sales), 'dc'));
check('delivery challan: vehicle, 6 bolts at 96.00 = 576.00, signed for and received by', /DELIVERY CHALLAN/.test(h) && /KL07 AB 1234/.test(h) && /6 NOS/.test(h) && /576\.00/.test(h) && /Received by/.test(h));
const rc = Store.all('fin.receipt').find(r => Number(r.amount) === 500);
h = html(ok(api('pdf.get', { kind: 'receipt', id: rc.id }, sales), 'rc'));
check('receipt of 500 against the bill it settled', /RECEIPT/.test(h) && /500\.00/.test(h) && /Five Hundred Rupees Only/.test(h) && /INV\/2026-27\/0001/.test(h));
h = html(ok(api('pdf.get', { kind: 'statement', id: sharma.id, side: 'receivable', from: '2026-04-01', to: '2026-12-31' }, acc), 'st'));
check('statement of account with opening and closing balance', /STATEMENT OF ACCOUNT/.test(h) && /Opening balance/.test(h) && /Closing balance/.test(h) && /01 Apr 2026 to 31 Dec 2026/.test(h));
check('a statement needs the ledger right', err(api('pdf.get', { kind: 'statement', id: sharma.id, side: 'receivable' }, staff)));

// ---- who may
check('the employee cannot see or send a bill', err(api('pdf.get', { kind: 'tax_invoice', id: inv.id }, staff)) && err(api('pdf.send', { kind: 'tax_invoice', id: inv.id, emails: ['a@b.in'] }, staff)) && err(api('pdf.info', { kind: 'tax_invoice', id: inv.id }, staff)));
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a || x.code || x.id);
check('the Send documents tile: sales yes, the employee no', tiles(sales).indexOf('send_docs') >= 0 && tiles(staff).indexOf('send_docs') < 0, [tiles(sales).slice(0, 40)]);
const ls = ok(api('pdf.list', {}, sales), 'ls');
check('sales list sales documents only, newest first, no drafts', ls.kinds.indexOf('tax_invoice') >= 0 && ls.kinds.indexOf('purchase_order') < 0 && ls.rows.every(r => r.status !== 'draft') && ls.rows.every((r, i) => !i || dtDay_(ls.rows[i - 1].date) >= dtDay_(r.date)), ls.kinds);
// Sales app: the check that purchase sees purchase_order among its kinds is removed (purchase orders are Purchase & Stores; the app has no PDF kind for them).
check('search by number', ok(api('pdf.list', { q: 'INV/2026-27/0001' }, sales), 'q').rows.length === 1);
check('an unknown kind is refused', err(api('pdf.get', { kind: 'letter', id: inv.id }, sales), 'kind'));

// ---- sending
let info = ok(api('pdf.info', { kind: 'tax_invoice', id: inv.id }, sales), 'info');
check('no e-mail kept: none offered, nothing sent before', info.emails.length === 0 && info.sent.length === 0 && info.canSend && !info.stop);
ok(editParty(dt, sharma.id, b => { b.points.push({ channel: 'email', country_code: 'IN', value: 'Accounts@Sharma.in', label: 'office', is_primary: true }); b.contact = { name: 'Mr Sharma', email: { value: 'sharma@gmail.com' } }; }), 'email');
info = ok(api('pdf.info', { kind: 'tax_invoice', id: inv.id }, sales), 'info2');
check('the main e-mail first, then the contact person', info.emails.length === 2 && info.emails[0].email === 'accounts@sharma.in' && info.emails[0].main && info.emails[1].email === 'sharma@gmail.com' && info.emails[1].who === 'Mr Sharma', info.emails);
check('checked: an address is needed', err(api('pdf.send', { kind: 'tax_invoice', id: inv.id, emails: [] }, sales), 'emails'));
check('…and must look like one', err(api('pdf.send', { kind: 'tax_invoice', id: inv.id, emails: ['sharma@'] }, sales), 'emails'));
check('…at most five', err(api('pdf.send', { kind: 'tax_invoice', id: inv.id, emails: ['a@b.in', 'b@b.in', 'c@b.in', 'd@b.in', 'e@b.in', 'f@b.in'] }, sales), 'emails'));
MailApp.quota = 20; check('not when the day\'s e-mails are nearly used up', err(api('pdf.send', { kind: 'tax_invoice', id: inv.id, emails: ['accounts@sharma.in'] }, sales)) && MailApp.sent.length === 0); MailApp.quota = 100;
const s1 = ok(api('pdf.send', { kind: 'tax_invoice', id: inv.id, emails: ['accounts@sharma.in', 'ACCOUNTS@sharma.in', 'sharma@gmail.com'], message: 'Bill for your order 1' }, sales), 's1'), m1 = MailApp.sent[0];
check('sent once to each address, with the PDF and the message', m1 && m1.to === 'accounts@sharma.in,sharma@gmail.com' && m1.attachments[0].getName() === 'Tax invoice INV-2026-27-0001.pdf' && /Bill for your order 1/.test(m1.htmlBody) && /Nisha Sales/.test(m1.htmlBody) && /^Tax invoice INV\/2026-27\/0001 · /.test(m1.subject), m1 && [m1.to, m1.subject]);
const od = Store.find('wf.outgoing_document', x => x.source_id === inv.id)[0];
check('recorded: kind, number, party, to whom, the copy in Drive', od && od.kind === 'tax_invoice' && od.document_no === 'INV/2026-27/0001' && od.party_id === sharma.id && od.how === 'email' && od.sent_to === 'accounts@sharma.in, sharma@gmail.com' && od.source_version > 0, od);
const f = G.files[od.drive_file];
check('the copy is in documents › sent › this month', !!f && f.name === 'Tax invoice INV-2026-27-0001.pdf', f && f.name);
check('the history shows it', s1.history.length === 1 && s1.history[0].by === 'Nisha Sales' && s1.history[0].how === 'email');
check('a mark needs how', err(api('pdf.mark', { kind: 'tax_invoice', id: inv.id, how: 'fax' }, sales), 'how'));
ok(api('pdf.mark', { kind: 'tax_invoice', id: inv.id, how: 'whatsapp' }, sales), 'mark');
info = ok(api('pdf.info', { kind: 'tax_invoice', id: inv.id }, sales), 'info3');
check('given by WhatsApp is recorded too, newest first', info.sent.length === 2 && info.sent[0].how === 'whatsapp');
check('the list counts what went out', ok(api('pdf.list', { q: 'INV/2026-27/0001' }, sales), 'q2').rows[0].sent === 2);
check('the employee cannot mark', err(api('pdf.mark', { kind: 'tax_invoice', id: inv.id, how: 'by_hand' }, staff)));
check('sending is in the edit log', Store.all('wf.audit_log').some(a => a.table_name === 'wf.outgoing_document' || a.entity === 'wf.outgoing_document' || /outgoing_document/.test(JSON.stringify(a))));

// ---- a quotation sent from here counts as sent
api('modules.apply', { changes: [{ code: 'C3', on: true }] }, dt);
const cust = Store.find('mdm.customer', c => c.party_id === sharma.id)[0], item = Store.all('mdm.item').find(i => i.name === 'Steel bolt M8');
const qt = ok(api('cq.save', { customerId: cust.id, lines: [{ item_id: item.id, qty: 5 }], ready: true }, sales), 'q').quote;
check('a ready quotation can go out', !ok(api('pdf.info', { kind: 'quotation', id: qt.id }, sales), 'qi').stop && Store.get('sales.quotation', qt.id).status === 'approved');
ok(api('pdf.send', { kind: 'quotation', id: qt.id, emails: ['accounts@sharma.in'] }, sales), 'qs');
const q2 = Store.get('sales.quotation', qt.id);
check('…and is sent by the e-mail', q2.status === 'quote_sent' && q2.sent_how === 'email' && MailApp.sent.slice(-1)[0].attachments[0].getName() === 'Quotation ' + q2.quote_no.replace(/\//g, '-') + '.pdf', q2.status);
h = html(ok(api('cq.pdf', { id: qt.id }, sales), 'cqp'));
check('the quotation screen\'s own PDF uses the same letterhead', /QUOTATION/.test(h) && /State Bank of India/.test(h) === false && /Valid until/.test(h) && /class="hd"/.test(h));

// ---- the books still agree
const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('integrity: books, stock and edit log agree', ic.issues === 0, ic);
done();
