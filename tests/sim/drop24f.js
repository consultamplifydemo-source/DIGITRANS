// Drop 24 task 6 (spec item 10): History on every record screen. history.get {table, id} gives one plain line per action of the
// edit log on the record and its own lines, newest first, with who and when, to anyone who may open the record (no edit-log right).
// The DigiTrans account shows as System to clients; values the edit log masks (sealed quotes) stay masked.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const said = r => JSON.stringify(r).slice(0, 400);
const dt = signInAs('digitrans.admin', '246810', '730519');
const co = Store.all('mdm.company')[0].id;
const pm = addUser(dt, 'Mohan Purchase Manager', 'mohan24f@demo.in', ['STORE_MGR']);
const owner = addUser(dt, 'Thomas Owner', 'thomas24f@demo.in', ['OWNER']);
const acc = addUser(dt, 'Meera Accounts Manager', 'meera24f@demo.in', ['ACC_MGR']);
const sales = addUser(dt, 'Sunil Sales', 'sunil24f@demo.in', ['SALES_EXEC']);
const pexec = addUser(dt, 'Priya Purchase', 'priya24f@demo.in', ['PURCHASE_EXEC']);
const pexec2 = addUser(dt, 'Anu Purchase', 'anu24f@demo.in', ['PURCHASE_EXEC']);
const prod = addUser(dt, 'Suresh Production', 'suresh24f@demo.in', ['PROD_SUP']);
let r;

check('the dictionary is 3.01 or later', Number(DT.DD_VERSION) >= 3.01, DT.DD_VERSION);
check('history.get is an action', typeof HISTORY_ACTIONS !== 'undefined' && !!HISTORY_ACTIONS['history.get']);
const cap = k => (Store.find('cfg.ui_text', x => x.key === k)[0] || {});
check('captions in three languages', ['hist.title', 'hist.none', 'hist.raised', 'hist.changed', 'hist.approved'].every(k => cap(k).en && cap(k).hi && cap(k).ml), ['hist.title', 'hist.raised'].map(cap));

// ---- a purchase order made by the manager, approved by the owner
const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Hex bolt M12', hsn_sac: '7318', tax_code_id: g18, base_uom: 'NOS', rate: 100 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: it.version }, acc), 'vt');
const vend = ok(api('parties.save', party({ name: 'Kochi Fasteners F', gstin: '', phone: '9847024601', customer: false, vendor: true }), pm), 'vendor').party;
ok(api('parties.verify', { id: vend.id, version: Store.get('mdm.party', vend.id).version }, acc), 'verify');
const po = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: it.id, qty: 10, rate: 100 }] }, pm), 'po').order;
ok(api('po.save', { id: po.id, version: Store.get('purchase.purchase_order', po.id).version, vendorPartyId: vend.id, lines: [{ id: po.lines[0].id, item_id: it.id, qty: 12, rate: 100 }] }, pm), 'po edit');
ok(api('po.submit', { id: po.id }, pm), 'submit');
const step = ok(api('approvals.list', {}, owner), 'al').find(a => a.order && a.order.id === po.id);
ok(api('approvals.decide', { stepId: step.stepId, version: 1, decision: 'approve', comment: 'within budget' }, owner), 'approve');
check('set-up: the order is approved', Store.get('purchase.purchase_order', po.id).status === 'approved');

const h = ok(api('history.get', { table: 'purchase.purchase_order', id: po.id }, pm), 'history');
const texts = (h.lines || []).map(l => l.text);
check('at least two lines', (h.lines || []).length >= 2, texts);
check('every line has who, when and text', h.lines.every(l => l.at && typeof l.who === 'string' && l.text), h.lines);
check('newest first', h.lines.every((l, i) => !i || new Date(h.lines[i - 1].at) >= new Date(l.at)), h.lines.map(l => l.at));
check('the approver\'s line says approved, with the comment', /Thomas Owner approved it: within budget/i.test(texts.join('\n')), texts);
check('the first line (oldest) says the manager raised it', /Mohan Purchase Manager raised it/.test(texts[texts.length - 1]), texts);
check('a changed line quantity is in plain words', texts.some(t => /Mohan Purchase Manager changed .*10 to 12/.test(t)), texts);
check('no raw ids in any line', !texts.some(t => /[0-9a-f]{8}-[0-9a-f]{4}-/.test(t)), texts);
check('the owner sees the same history (no edit-log right needed)', !ok(api('history.get', { table: 'purchase.purchase_order', id: po.id }, owner), 'h o').lines.some(l => !l.text));

// ---- refusals
r = api('history.get', { table: 'purchase.purchase_order', id: po.id }, sales);
check('a sales executive without purchase view: no_access', !r.ok && r.errors[0].code === 'no_access', said(r));
r = api('history.get', { table: 'wf.audit_log', id: po.id }, owner);
check('an unknown table: not_found', !r.ok && r.errors[0].code === 'not_found', said(r));
r = api('history.get', { table: 'purchase.purchase_order', id: 'nope' }, owner);
check('an unknown record: not_found', !r.ok && r.errors[0].code === 'not_found', said(r));

// ---- the DigiTrans account shows as System to the client
const cust = ok(api('parties.save', party({ name: 'Ernakulam Traders F', gstin: '', phone: '9847024602', customer: true, vendor: false }), dt), 'cust').party;
const hc = ok(api('history.get', { table: 'mdm.party', id: cust.id }, sales), 'hist party');
const dtName = Store.find('mdm.user', u => u.login === 'digitrans.admin')[0].display_name;
check('a client sees the DigiTrans account as System', hc.lines.some(l => /^System raised it/.test(l.text)) && !JSON.stringify(hc).includes(dtName), hc.lines);
const hd = ok(api('history.get', { table: 'mdm.party', id: cust.id }, dt), 'hist party dt');
check('the DigiTrans account sees its own name', hd.lines.some(l => l.text.indexOf(dtName) === 0), hd.lines);

// ---- a sealed quote's figures stay hidden
const ymd = d => Utilities.formatDate(new Date(Date.now() + d * 864e5), 'Asia/Kolkata', 'yyyy-MM-dd');
const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
const vB = ok(api('parties.save', party({ name: 'Cochin Bolts F', gstin: '', phone: '9847024603', customer: false, vendor: true }), pm), 'vB').party;
ok(api('parties.verify', { id: vB.id, version: Store.get('mdm.party', vB.id).version }, acc), 'verify B');
const vC = ok(api('parties.save', party({ name: 'Aluva Screws F', gstin: '', phone: '9847024604', customer: false, vendor: true }), pm), 'vC').party;
ok(api('parties.verify', { id: vC.id, version: Store.get('mdm.party', vC.id).version }, acc), 'verify C');
let rfq = ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [vend.id, vB.id, vC.id], reply_by: ymd(5) }, pexec), 'rfq');
rfq = ok(api('rfq.issue', { id: rfq.id, version: rfq.version }, pexec), 'issue');
const term30 = Store.find('mdm.payment_term', t => Number(t.days) === 30)[0].id;
const q1 = ok(api('quotes.save', { requestId: req.id, rfqId: rfq.id, vendorPartyId: vend.id, freight: 0, delivery_days: 7, payment_term_id: term30, lines: [{ request_line_id: req.lines[0].id, item_id: it.id, qty: 100, rate: 187 }] }, pexec2), 'quote');
const qrow = Store.find('purchase.supplier_quote', q => q.rfq_id === rfq.id)[0];
ok(api('quotes.save', { id: qrow.id, version: qrow.version, requestId: req.id, rfqId: rfq.id, vendorPartyId: vend.id, freight: 0, delivery_days: 7, payment_term_id: term30, lines: [{ request_line_id: req.lines[0].id, item_id: it.id, qty: 100, rate: 183 }] }, pexec2), 'quote again');
const hq = ok(api('history.get', { table: 'purchase.rfq', id: rfq.id }, owner), 'hist rfq');
check('the RFQ history has the quote added', hq.lines.length >= 2, hq.lines);
check('the sealed quote\'s figures are in no line', !JSON.stringify(hq).includes('187') && !JSON.stringify(hq).includes('18,700'), hq.lines);

// ---- fix round 1: the edit log is read newest first, each row once, and only as far back as the record goes
const auditRows = () => { let n = 0; Store._years('wf.audit_log').forEach(sh => { n += Math.max(0, sh.getLastRow() - 1); }); return n; };
const spyLog = fn => {
  Store._memo = {}; Store._known = {}; let rows = 0; const sheets = Store._years('wf.audit_log'), orig = sheets.map(sh => sh.getRange);
  const dr = global.dtReadTab_; global.dtReadTab_ = function (sh) { if (sheets.indexOf(sh) >= 0) rows += Math.max(0, sh.getLastRow() - 1); return dr.apply(null, arguments); };
  sheets.forEach((sh, i) => { sh.getRange = function (r, c, nr) { if (typeof r === 'number' && r >= 2) rows += nr || 1; return orig[i].apply(sh, arguments); }; });
  try { fn(); } finally { sheets.forEach((sh, i) => { sh.getRange = orig[i]; }); global.dtReadTab_ = dr; }
  return rows;
};
const total = auditRows();
const once = spyLog(() => ok(api('history.get', { table: 'purchase.purchase_order', id: po.id }, pm), 'history again'));
check('each edit-log row is fetched at most once', once > 0 && once <= total, [once, total]);
// a deliberate second read: the reader run twice in one call (or, on code without it, the whole log read twice)
const histLog = typeof dtHistLog_ === 'function' ? dtHistLog_ : null;
if (histLog) global.dtHistLog_ = function () { histLog.apply(null, arguments); Store._memo = {}; return histLog.apply(null, arguments); };
const twice = spyLog(() => { if (!histLog) { Store._years('wf.audit_log').forEach(sh => global.dtReadTab_(sh)); } ok(api('history.get', { table: 'purchase.purchase_order', id: po.id }, pm), 'history twice'); });
if (histLog) global.dtHistLog_ = histLog;
check('…and the check sees a deliberate second read (it would fail)', twice > total, [twice, total]);
const fresh = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: it.id, qty: 5, rate: 100 }] }, pm), 'po fresh').order;
const recentRows = spyLog(() => ok(api('history.get', { table: 'purchase.purchase_order', id: fresh.id }, pm), 'h fresh'));
check('a recent record reads only the newest chunk of the log', recentRows <= (typeof HIST_CHUNK_ === 'number' ? HIST_CHUNK_ : 2000) && (total < 2000 || recentRows < total), [recentRows, total]);

// ---- fix round 1: archived approvals and lines stay in the history
const reqId = Store.find('wf.approval_request', q => q.source_id === po.id)[0].id;
Archive.run(Auth.user(dt), 'wf.approval_request', [reqId], 0, 'Test');
Store._memo = {};
check('set-up: the approval request is archived', !Store.find('wf.approval_request', q => q.id === reqId).length && Archive.rows('wf.approval_request').some(r => r.id === reqId));
const ha = ok(api('history.get', { table: 'purchase.purchase_order', id: po.id }, pm), 'h archived');
check('an archived approval still shows who approved it', ha.lines.some(l => /Thomas Owner approved it: within budget/i.test(l.text)), ha.lines.map(l => l.text));

// ---- fix round 1: record-level visibility, as the screen's own get
const sales2 = addUser(dt, 'Sita Sales', 'sita24f@demo.in', ['SALES_EXEC']);
const lead = ok(api('crm.leadSave', { name: 'Chennai Stores F', phone: '9840024605', country: 'IN', state: '33', city: 'Chennai', source: 'exhibition', priority: 'hot', interest: 'Racks' }, sales), 'lead').lead;
check('set-up: the lead is Sunil’s', Store.get('sales.lead', lead.id).owner_user_id === Auth.user(sales).id, Store.get('sales.lead', lead.id).owner_user_id);
check('the lead’s owner sees its history', ok(api('history.get', { table: 'sales.lead', id: lead.id }, sales), 'h lead').lines.length >= 1);
r = api('history.get', { table: 'sales.lead', id: lead.id }, sales2);
check('a second sales executive gets not_found on another person’s lead', !r.ok && r.errors[0].code === 'not_found', said(r));
const qp = ok(api('quick.save', { kind: 'spot', approverId: Auth.user(owner).id, purposeKind: 'other', reason: 'Visitors chairs cushion', lines: [{ description: 'Seat cushion', uom: 'NOS', qty: 1, estRate: 400 }] }, sales), 'quick');
const qid = (qp.q || qp).id;
check('the buyer sees the quick purchase’s history', ok(api('history.get', { table: 'purchase.quick_purchase', id: qid }, sales), 'h qp').lines.length >= 1);
r = api('history.get', { table: 'purchase.quick_purchase', id: qid }, sales2);
check('another staff member gets not_found on someone else’s quick purchase', !r.ok && r.errors[0].code === 'not_found', said(r));
check('the approver sees it', api('history.get', { table: 'purchase.quick_purchase', id: qid }, owner).ok);

// ---- fix round 1: expense claims and budgets, by the get's own rule; me.hist for the button
check('me.hist names the tables whose History the person may open', (m => m.hist && m.hist['purchase.purchase_order'] && !m.hist['sales.invoice'])(ok(api('me', {}, pm), 'me')), ok(api('me', {}, pm), 'me').hist);
check('me.hist of a sales executive has no purchase orders', !ok(api('me', {}, sales), 'me s').hist['purchase.purchase_order']);
check('expense claims and budgets are covered', !!HISTORY_TABLES_['fin.expense_claim'] && !!HISTORY_TABLES_['fin.budget'] && typeof HISTORY_TABLES_['fin.expense_claim'].may === 'function');

done();
