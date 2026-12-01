// Drop 19.78: the vendor portal. Vendors reply to RFQs, acknowledge orders, promise dates, upload invoices and register, from a link.
process.env.DT_PV = '1';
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

done();
