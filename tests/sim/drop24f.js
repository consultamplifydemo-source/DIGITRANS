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
// rows: whole rows fetched below the header (reads of 3 or more columns, or a whole tab); spyLog.cells: every cell fetched below the
// header (the record_id column scans too); spyLog.calls: getRange calls on the edit-log tabs
const spyLog = fn => {
  Store._memo = {}; Store._known = {}; let rows = 0, cells = 0, calls = 0; const sheets = Store._years('wf.audit_log'), orig = sheets.map(sh => sh.getRange);
  const dr = global.dtReadTab_; global.dtReadTab_ = function (sh) { if (sheets.indexOf(sh) >= 0) { const n = Math.max(0, sh.getLastRow() - 1); rows += n; cells += n * sh.getLastColumn(); } return dr.apply(null, arguments); };
  sheets.forEach((sh, i) => { sh.getRange = function (r, c, nr, nc) { calls++; if (typeof r === 'number') { nr = nr || 1; nc = nc || 1; const n = r + nr - Math.max(r, 2); if (n > 0) { cells += n * nc; if (nc >= 3) rows += n; } } return orig[i].apply(sh, arguments); }; });
  try { fn(); } finally { sheets.forEach((sh, i) => { sh.getRange = orig[i]; }); global.dtReadTab_ = dr; }
  spyLog.cells = cells; spyLog.calls = calls;
  return rows;
};
// the edit-log rows of a purchase order, its lines, its approval requests and their steps (what History asks for)
const poLogRows = id => {
  const ids = { [id]: 1 }; Store.all('purchase.po_line', true).forEach(l => { if (l.purchase_order_id === id) ids[l.id] = 1; });
  const reqs = Store.withArchive(() => Store.find('wf.approval_request', q => q.source_id === id)).map(q => q.id); reqs.forEach(q => { ids[q] = 1; });
  Store.withArchive(() => Store.find('wf.approval_step', s => reqs.indexOf(s.approval_request_id) >= 0)).forEach(s => { ids[s.id] = 1; });
  let n = 0; Store._years('wf.audit_log').forEach(sh => { const h = sh.data[0], ri = h.indexOf('record_id'); sh.data.forEach((r, i) => { if (i && r && ids[r[ri]]) n++; }); }); return n;
};
const total = auditRows();
const once = spyLog(() => ok(api('history.get', { table: 'purchase.purchase_order', id: po.id }, pm), 'history again'));
check('each edit-log row is fetched at most once', once > 0 && once <= total, [once, total]);
const poRows = poLogRows(po.id);
check('whole rows are fetched only for the record, its lines and approvals (the rest is read by its record_id only)', once >= poRows && once <= poRows + 40, [once, poRows, total]);
// a deliberate second read: the reader run twice in one call (or, on code without it, the whole log read twice)
const histLog = typeof dtHistLog_ === 'function' ? dtHistLog_ : null;
if (histLog) global.dtHistLog_ = function () { histLog.apply(null, arguments); Store._memo = {}; return histLog.apply(null, arguments); };
const twice = spyLog(() => { if (!histLog) { Store._years('wf.audit_log').forEach(sh => global.dtReadTab_(sh)); } ok(api('history.get', { table: 'purchase.purchase_order', id: po.id }, pm), 'history twice'); });
if (histLog) global.dtHistLog_ = histLog;
check('…and the check sees a deliberate second read (it would fail)', twice >= 2 * once, [twice, once]);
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

// ---- final review 1: a line changed by one person is not credited with what later saves did to that line
const sk = addUser(dt, 'Sunil Store', 'sunil24fs@demo.in', ['STOREKEEPER']);
const curPo = ok(api('po.get', { id: po.id }, pm), 'po get').order;
ok(api('grn.create', { poId: po.id, lines: [{ poLineId: curPo.lines[0].id, qty: 12 }], vendor_challan_no: 'DC-24F' }, sk), 'grn');
const hr = ok(api('history.get', { table: 'purchase.purchase_order', id: po.id }, pm), 'h received').lines.map(l => l.text);
check('the editor’s line change says only what the editor changed', hr.indexOf('Mohan Purchase Manager changed a line: Quantity from 10 to 12') >= 0, hr);
check('the receipt is not credited to the editor', !hr.some(t => /^Mohan Purchase Manager.*(Received|Accepted)/.test(t)), hr);
check('the receipt is the storekeeper’s', hr.some(t => /^Sunil Store changed a line: .*Received from 0 to 12/.test(t)), hr);

// ---- final review 2: asking to cancel, turned down, asked again, approved: one plain line each
const cpo = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: it.id, qty: 4, rate: 100 }], submit: true }, pm), 'cpo').order;
const stepOf = (t, o, kind) => ok(api('approvals.list', {}, t), 'al').find(a => a.order && a.order.id === o && (!kind || a.kind === kind));
ok(api('approvals.decide', { stepId: stepOf(owner, cpo.id).stepId, version: 1, decision: 'approve', comment: 'fine' }, owner), 'appr c');
ok(api('po.cancel', { id: cpo.id, version: Store.get('purchase.purchase_order', cpo.id).version, reason: 'Vendor cannot supply' }, pm), 'ask 1');
ok(api('approvals.decide', { stepId: stepOf(owner, cpo.id, 'po_cancel').stepId, version: 1, decision: 'reject', comment: 'We still need them' }, owner), 'turn down');
ok(api('po.cancel', { id: cpo.id, version: Store.get('purchase.purchase_order', cpo.id).version, reason: 'Asked again' }, pm), 'ask 2');
ok(api('approvals.decide', { stepId: stepOf(owner, cpo.id, 'po_cancel').stepId, version: 1, decision: 'approve', comment: 'ok then' }, owner), 'appr cancel');
const hcx = ok(api('history.get', { table: 'purchase.purchase_order', id: cpo.id }, pm), 'h cancel').lines.map(l => l.text);
const want = ['Thomas Owner approved the cancel: Ok then', 'Thomas Owner cancelled it: Asked again', 'Mohan Purchase Manager asked to cancel it: Asked again',
  'Thomas Owner turned down the cancel: We still need them', 'Mohan Purchase Manager asked to cancel it: Vendor cannot supply', 'Thomas Owner approved it: Fine'];
check('the cancel asks read plainly, one line each, newest first', JSON.stringify(hcx.slice(0, 6).slice().sort()) === JSON.stringify(want.slice().sort()) && hcx.indexOf('Mohan Purchase Manager asked to cancel it: Vendor cannot supply') > hcx.indexOf('Thomas Owner turned down the cancel: We still need them'), hcx);
check('no "changed its status" for an ask (the order\'s status did not change)', !hcx.some(t => /changed its status/.test(t)), hcx);
check('a cancel ask never reads as asked for approval', hcx.filter(t => /asked for approval/.test(t)).length === 1, hcx);
check('no line says the turn-down twice', hcx.filter(t => /turned/.test(t)).length === 1 && !hcx.some(t => /Cancel turned down by|cancel approved by/.test(t)), hcx);
check('the new captions in three languages', ['hist.cancel_asked', 'hist.cancel_refused', 'hist.cancel_approved', 'hist.earlier'].every(k => cap(k).en && cap(k).hi && cap(k).ml));

// ---- final review 8: an archive tab made before a column was added keeps the columns by name; the cancel's reason survives archiving
const cxReq = Store.find('wf.approval_request', q => q.source_id === cpo.id && q.status === 'rejected')[0];
const ash = Archive.sheet('wf.approval_request', false), ahead = ash.getRange(1, 1, 1, ash.getLastColumn()).getValues()[0].map(String), rcol = ahead.indexOf('reason');
if (rcol >= 0) { ash.data.forEach(r => { if (r) r.splice(rcol, 1); }); ash.maxC -= 1; }   // as a tab made before dd-3.01 was (no reason column)
Archive._memo = {};
Archive.run(Auth.user(dt), 'wf.approval_request', [cxReq.id], 0, 'Test');
Store._memo = {}; Archive._memo = {};
const arch = Archive.rows('wf.approval_request').find(r => r.id === cxReq.id) || {};
check('the archived cancel ask keeps its reason', arch.reason === 'Vendor cannot supply', arch);
check('…and its columns by name (company and status where they belong)', arch.company_id === co && arch.status === 'rejected', [arch.company_id, arch.status]);
const hcx2 = ok(api('history.get', { table: 'purchase.purchase_order', id: cpo.id }, pm), 'h cancel arch').lines.map(l => l.text);
check('History still says the archived ask with its reason', hcx2.indexOf('Mohan Purchase Manager asked to cancel it: Vendor cannot supply') >= 0, hcx2);

// ---- final review 3 (Drop 24.2): History has no cap of rows; only a time budget (HIST_BUDGET_MS_, test hook DT_HIST_BUDGET_MS_) ends it with: earlier history is in the edit log
check('no cap of rows on History', typeof HIST_MAX_ROWS_ === 'undefined');
check('a time budget on the read, under rule 7\'s 10 s, the scan stopping first', typeof HIST_BUDGET_MS_ === 'number' && HIST_BUDGET_MS_ <= 10000 && typeof HIST_SCAN_MS_ === 'number' && HIST_SCAN_MS_ < HIST_BUDGET_MS_, [typeof HIST_SCAN_MS_ === 'number' ? HIST_SCAN_MS_ : null, typeof HIST_BUDGET_MS_ === 'number' ? HIST_BUDGET_MS_ : null]);
global.DT_HIST_BUDGET_MS_ = 0;
const hs = ok(api('history.get', { table: 'mdm.party', id: cust.id }, dt), 'h budget');
delete global.DT_HIST_BUDGET_MS_;
check('a read that runs out of time ends with: earlier history is in the edit log', hs.more === true, hs.more);
check('…and one within the time does not', !ok(api('history.get', { table: 'purchase.purchase_order', id: fresh.id }, pm), 'h fresh2').more);
check('…nor the party read in time', !ok(api('history.get', { table: 'mdm.party', id: cust.id }, dt), 'h party2').more);
// fix round 1: the scan runs out of time after its first chunk: what it found is still shown, newest first, and more says the rest is in the edit log
ok(api('po.save', { id: fresh.id, version: Store.get('purchase.purchase_order', fresh.id).version, vendorPartyId: vend.id, lines: [{ id: fresh.lines[0].id, item_id: it.id, qty: 7, rate: 100 }] }, pm), 'fresh edit');
{ const ch = HIST_CHUNK_; global.HIST_CHUNK_ = 3; global.DT_HIST_SCAN_MS_ = 0;
  const hsc = ok(api('history.get', { table: 'purchase.purchase_order', id: fresh.id }, pm), 'h scan out');
  global.HIST_CHUNK_ = ch; delete global.DT_HIST_SCAN_MS_;
  const full = ok(api('history.get', { table: 'purchase.purchase_order', id: fresh.id }, pm), 'h scan full');   // the same record read in time: its newest line is the edit's
  check('a scan out of time still shows the newest lines it found', hsc.lines.length >= 1 && hsc.lines.every(l => l.at === full.lines[0].at && /^Mohan/.test(l.text)) && !hsc.lines.some(l => /raised it/.test(l.text)), hsc.lines);
  check('…and says earlier history is in the edit log', hsc.more === true, hsc.more); }

// fix round 1: a row of the record's save just above the chunk holding its insert is still read (HIST_BACK_ cells above)
const bnd = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: it.id, qty: 3, rate: 100 }] }, pm), 'po bnd').order;
{ const lsh = Store._years('wf.audit_log').slice(-1)[0], h = lsh.data[0], c = k => h.indexOf(k);
  const ix = lsh.data.findIndex((r, i) => i && r[c('record_id')] === bnd.id && r[c('action')] === 'insert'), r = lsh.data[ix].slice();
  r[c('id')] = 'bnd24f'; r[c('record_id')] = bnd.lines[0].id; r[c('schema_table')] = 'purchase.po_line'; r[c('action')] = 'update'; r[c('before')] = JSON.stringify({ qty: 3 }); r[c('after')] = JSON.stringify({ qty: 9 });
  lsh.data.splice(ix, 0, r); lsh.maxR = Math.max(lsh.maxR, lsh.data.length + 10);
  const insRow = ix + 2, ch = HIST_CHUNK_; global.HIST_CHUNK_ = lsh.getLastRow() - insRow + 1;   // the newest chunk starts exactly at the insert
  const hb1 = ok(api('history.get', { table: 'purchase.purchase_order', id: bnd.id }, pm), 'h bnd').lines.map(l => l.text);
  const back = HIST_BACK_; global.HIST_BACK_ = 0;
  const hb0 = ok(api('history.get', { table: 'purchase.purchase_order', id: bnd.id }, pm), 'h bnd0').lines.map(l => l.text);
  global.HIST_BACK_ = back; global.HIST_CHUNK_ = ch;
  check('a save\'s row just above the chunk holding the insert is kept', hb1.some(t => /changed a line: Quantity from 3 to 9/.test(t)) && hb1.some(t => /raised it/.test(t)), hb1);
  check('…which reading no cells above would lose (the check is real)', !hb0.some(t => /from 3 to 9/.test(t)), hb0); }

// …and a record with no insert row (a seeded master, an upgrade's add()) reads nothing logged well before it was made
const bare = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: it.id, qty: 2, rate: 100 }] }, pm), 'po bare').order;
{ const lsh = Store._years('wf.audit_log').slice(-1)[0], lh = lsh.data[0]; lsh.data = lsh.data.filter((x, i) => i === 0 || !(x[lh.indexOf('record_id')] === bare.id && x[lh.indexOf('action')] === 'insert'));
  const row = Store.get('purchase.purchase_order', bare.id); Store.apply('purchase.purchase_order', [], [{ id: row.id, row: Object.assign({}, row, { created_at: new Date(Date.now() + 3 * 3600e3) }) }]); Store.forget('purchase.purchase_order'); }
const chunk0 = HIST_CHUNK_; global.HIST_CHUNK_ = 10;
const bareRows = spyLog(() => { const hb = ok(api('history.get', { table: 'purchase.purchase_order', id: bare.id }, pm), 'h bare'); check('a record with no insert row stops at its own making, with no earlier line', !hb.more, hb.more); });
global.HIST_CHUNK_ = chunk0;
const bareCells = spyLog.cells, lastCol = Store._years('wf.audit_log').slice(-1)[0].getLastColumn();
check('…reading one chunk of the record_id column, not the whole log', bareCells <= 2 * 10 + 1 + bareRows * lastCol && bareCells < auditRows(), [bareCells, bareRows, auditRows()]);

// ---- Drop 24.2: an old order keeps its whole history behind 60,000 later edit-log rows, read by its record_id column only
const oldPo = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: it.id, qty: 3, rate: 100 }] }, pm), 'po old').order;
ok(api('po.save', { id: oldPo.id, version: Store.get('purchase.purchase_order', oldPo.id).version, vendorPartyId: vend.id, lines: [{ id: oldPo.lines[0].id, item_id: it.id, qty: 6, rate: 100 }] }, pm), 'po old edit');
const busy = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: it.id, qty: 1, rate: 100 }] }, pm), 'po busy').order;
const burst = ok(api('po.save', { vendorPartyId: vend.id, lines: [{ item_id: it.id, qty: 1, rate: 100 }] }, pm), 'po burst').order;
const hOld0 = ok(api('history.get', { table: 'purchase.purchase_order', id: oldPo.id }, pm), 'h old before').lines.map(l => l.text);
{ const lsh = Store._years('wf.audit_log').slice(-1)[0], h = lsh.data[0], c = k => h.indexOf(k), tmpl = lsh.data[lsh.getLastRow() - 1].slice(), t0 = Date.now() + 60e3;
  const scatter = {}; for (let k = 0; k < 300; k++) scatter[Math.floor((k + 0.5) * 200)] = k;   // 300 rows of the busy order, one every 200 rows
  const bursts = {}; for (let b = 0; b < 30; b++) for (let j = 0; j < 10; j++) bursts[(b + 0.5) * 2000 + j] = b * 10 + j;   // 300 rows of another, in 30 saves of 10
  for (let i = 0; i < 60000; i++) {
    const r = tmpl.slice(), k = scatter[i];
    r[c('id')] = 'f24f' + i; r[c('seq')] = 900000 + i; r[c('logged_at')] = new Date(t0 + i * 1000); r[c('tx_ref')] = 'tf' + i; r[c('deleted_at')] = ''; r[c('reason')] = '';
    if (k === undefined && bursts[i] !== undefined) { const q = bursts[i]; r[c('record_id')] = burst.id; r[c('schema_table')] = 'purchase.purchase_order'; r[c('action')] = 'update'; r[c('before')] = JSON.stringify({ quotes_note: 'B' + (q - 1) }); r[c('after')] = JSON.stringify({ quotes_note: 'B' + q }); }
    else if (k === undefined) { r[c('record_id')] = 'r24f' + i; r[c('schema_table')] = 'purchase.goods_receipt'; r[c('action')] = 'update'; }
    else { r[c('record_id')] = busy.id; r[c('schema_table')] = 'purchase.purchase_order'; r[c('action')] = 'update'; r[c('before')] = JSON.stringify({ quotes_note: 'R' + (k - 1) }); r[c('after')] = JSON.stringify({ quotes_note: 'R' + k }); }
    lsh.data.push(r);
  }
  lsh.maxR = lsh.data.length + 1000; }
const bigTotal = auditRows();
let hOld;
const oldRows = spyLog(() => { hOld = ok(api('history.get', { table: 'purchase.purchase_order', id: oldPo.id }, pm), 'h old'); });
const oldCalls = spyLog.calls;
check('an order made before 60,000 later edit-log rows still says who raised it', hOld.lines.some(l => /raised it/.test(l.text)), hOld.lines);
check('…with its whole history, as before the 60,000 rows', JSON.stringify(hOld.lines.map(l => l.text)) === JSON.stringify(hOld0), [hOld.lines.map(l => l.text), hOld0]);
check('…and no line saying earlier history is in the edit log', hOld.more === false, hOld.more);
check('…fetching whole rows only for it (not the 60,000)', oldRows <= poLogRows(oldPo.id) + 40, [oldRows, poLogRows(oldPo.id), bigTotal]);
check('…in a few getRange calls', oldCalls <= 20, oldCalls);
let hBusy;
const busyRows = spyLog(() => { hBusy = ok(api('history.get', { table: 'purchase.purchase_order', id: busy.id }, pm), 'h busy'); });
const busyCalls = spyLog.calls, busyLog = poLogRows(busy.id);
check('a record with 300 rows scattered over 60,000 gets every change', hBusy.lines.filter(l => /to R\d+$/.test(l.text)).length === 300 && hBusy.lines.some(l => /raised it/.test(l.text)) && !hBusy.more, [hBusy.lines.length, hBusy.lines.slice(0, 3)]);
check('…in a bounded number of getRange calls', busyCalls <= 50, busyCalls);
{ const h = Store._years('wf.audit_log').slice(-1)[0].data, ri = h[0].indexOf('record_id'); let lo = 0, hi = 0; h.forEach((r, i) => { if (i && r[ri] === busy.id) { lo = lo || i; hi = i; } });
  check('…never more whole rows than the stretch between its oldest and newest row', busyRows >= busyLog && busyRows <= hi - lo + 1, [busyRows, busyLog, hi - lo + 1]); }
let hBurst;
const burstRows = spyLog(() => { hBurst = ok(api('history.get', { table: 'purchase.purchase_order', id: burst.id }, pm), 'h burst'); });
const burstCalls = spyLog.calls, burstLog = poLogRows(burst.id);
check('a record changed in 30 saves of 10 rows over 60,000 gets every change', hBurst.lines.filter(l => /to B\d+$/.test(l.text)).length === 300 && !hBurst.more, hBurst.lines.length);
check('…fetching whole rows only for it (its rows + one gap a read)', burstRows >= burstLog && burstRows <= burstLog + 32 * HIST_GAP_ && burstRows < 2 * burstLog, [burstRows, burstLog]);
check('…in a bounded number of getRange calls', burstCalls <= 45, burstCalls);
console.log('  60,000 rows: old order ' + oldRows + ' whole rows in ' + oldCalls + ' calls; evenly spread order ' + busyRows + ' whole rows (' + busyLog + ' its own) in ' + busyCalls + ' calls; order in 30 bursts ' + burstRows + ' whole rows (' + burstLog + ' its own) in ' + burstCalls + ' calls');

done();
