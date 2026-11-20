// Drop 5.1: access per user (contacts as a feature), settings, departments, approval limits by role,
// indenting rules, purchase tracks, rate contracts, RFQs, vendor lifecycle, PO dispatch and amendment, notices.
const { check, signInAs, addUser, party, editParty, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const err = r => (r.errors || []).map(e => e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sys = Auth.context(Store.find('mdm.user', u => u.login === 'digitrans.admin')[0], Store.all('mdm.company')[0], '');
ok(api('modules.apply', { changes: [{ code: 'QC', on: true }] }, dt), 'qc');
const sup = addUser(dt, 'Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']);
const sysadm = addUser(dt, 'Sanjay IT', 'sanjay@demo.in', ['SYS_ADMIN']);
const owner = addUser(dt, 'Thomas Owner', 'thomas@demo.in', ['OWNER']);
const gm = addUser(dt, 'George GM', 'george@demo.in', ['GM']);
const smgr = addUser(dt, 'Mohan Stores Manager', 'mohan@demo.in', ['STORE_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']);
const store = addUser(dt, 'Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']);
const prod = addUser(dt, 'Suresh Production', 'suresh@demo.in', ['PROD_SUP']);
const acct = addUser(dt, 'Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']);
const salesMgr = addUser(dt, 'Ravi Sales Manager', 'rsm@demo.in', ['SALES_MGR']);
const sales = addUser(dt, 'Asha Sales', '9876543210', ['SALES_EXEC']);
const cash = addUser(dt, 'Lal Cashier', 'lal@demo.in', ['CASHIER']);
const hr = addUser(dt, 'Hari HR', 'hari@demo.in', ['HR_MGR']);
const feat = (a, code) => a.modules.reduce((x, m) => x || m.features.find(f => f.code === code), null);
const uid = login => Store.find('mdm.user', u => u.login === login)[0].id;
const tiles = t => ok(api('me', {}, t), 'me').tiles.map(x => x.a);

// ================= 1. access per user; contacts as a feature
const cust = ok(api('parties.save', party({ name: 'Sharma Traders', phone: '9847012345', gstin: '32ABCDE1234F1Z5' }), pexec), 'cust').party;   // purchase system: a vendor
const pg = () => ok(api('parties.get', { id: cust.id, noLookups: true }, sup), 'pg').party;
const withPhone = (b, ph) => { b.points = (b.points || []).concat([{ channel: 'mobile', country_code: 'IN', value: ph, label: 'office' }]); return b; };
let r = editParty(acct, cust.id, b => withPhone(b, '9847099999'));
check('an accountant cannot save contacts (no feature)', !r.ok || !pg().points.some(x => /9847099999/.test(x.value)), r);
r = api('access.get', { userId: uid('ravi@demo.in') }, sup);
check('nobody changes their own access', !r.ok && /own access/.test(err(r)), r);
check('the DigiTrans account is not listed', !api('access.get', { userId: uid('digitrans.admin') }, sup).ok);
let ac = ok(api('access.get', { userId: uid('biju@demo.in') }, sup), 'acc');
check('the accountant edits parties but contacts are a separate feature', feat(ac, 'mdm.party.contacts').role === false);
ac = ok(api('access.get', { userId: uid('lal@demo.in') }, sup), 'acc');
check('access screen lists features by module, from the role', ac.modules.some(m => m.features.some(f => f.role === true)) && feat(ac, 'mdm.party.contacts').role === false, feat(ac, 'mdm.party.contacts'));
check('"Save contacts" is a named feature', /Save contacts/.test(feat(ac, 'mdm.party.contacts').label));
r = api('access.save', { userId: uid('lal@demo.in'), changes: [{ code: 'mdm.party.contacts', state: 'allow' }] }, sup);
check('a reason is required', !r.ok && /why/.test(err(r)), r);
ac = ok(api('access.save', { userId: uid('lal@demo.in'), changes: [{ code: 'mdm.party.contacts', state: 'allow' }], reason: 'Keeps vendor contacts for payments' }, sup), 'allow');
check('allowed for this user only, with reason', feat(ac, 'mdm.party.contacts').state === 'allow' && feat(ac, 'mdm.party.contacts').by === 'Ravi Admin');
ok(editParty(cash, cust.id, b => { b.name = 'Sharma & Sons'; return withPhone(b, '9847099999'); }), 'contacts');
let pv = pg();
check('the cashier (view only) now saves contacts...', pv.points.some(x => /9847099999/.test(x.value)), pv.points);
check('...but not the party itself (name unchanged)', Store.get('mdm.party', cust.id).name === 'Sharma Traders');
check('the change is in the edit log', Store.all('wf.audit_log').some(a => /mdm\.party\.contacts → allow/.test(JSON.stringify(a))));
ok(api('access.save', { userId: uid('priya@demo.in'), changes: [{ code: 'mdm.party.contacts', state: 'deny' }], reason: 'Trainee: no contact edits' }, sup), 'deny');
ok(editParty(pexec, cust.id, b => withPhone(b, '9847088888')), 'purchase edit');
check('denied: the purchase executive\'s new phone is not saved', !pg().points.some(x => /9847088888/.test(x.value)));
ac = ok(api('access.save', { userId: uid('priya@demo.in'), hide: ['C4'], reason: 'On leave from purchase' }, sup), 'hide');
check('hiding a module removes its tiles', !tiles(pexec).includes('buy') && ac.modules.find(m => m.code === 'C4').visible === false, tiles(pexec));
ok(api('access.save', { userId: uid('priya@demo.in'), show: ['C4'], reason: 'Back' }, sup), 'show');
check('showing it brings them back', tiles(pexec).includes('buy'));
r = api('access.save', { userId: uid('9876543210'), changes: [{ code: 'wf.approval_request.approve', state: 'allow' }], reason: 'x' }, sysadm);
check('the system administrator cannot give what he cannot do himself', !r.ok && /only give what you can do/.test(err(r)), r);
r = api('access.save', { userId: uid('priya@demo.in'), changes: [{ code: 'mdm.party.contacts', state: 'role' }], reason: 'Trained', until: '2020-01-01' }, sup);
check('an end date in the past is refused', !r.ok, r);
ok(api('access.save', { userId: uid('priya@demo.in'), changes: [{ code: 'mdm.party.contacts', state: 'role' }], reason: 'Trained now' }, sup), 'back to role');
check('back to the role: contacts allowed again', Auth.context(Store.get('mdm.user', uid('priya@demo.in')), Store.all('mdm.company')[0], '').can('mdm.party.contacts'));
ok(api('access.save', { userId: uid('hari@demo.in'), changes: [{ code: 'wf.audit_log.view', state: 'allow' }], reason: 'Audit week', until: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) }, sup), 'temp');
check('a time-limited grant works until its date', Auth.context(Store.get('mdm.user', uid('hari@demo.in')), Store.all('mdm.company')[0], '').can('wf.audit_log.view'));
check('Access tile: only for administrators', tiles(sup).includes('users') && !tiles(pexec).includes('users'));

// ================= 2. settings, departments, approval limits
let st = ok(api('settings.list', {}, sup), 'settings');
const sv = k => st.settings.find(x => x.key === k);
check('settings grouped like the configuration sheets (purchase, matching, indenting, payments)', ['purchase', 'matching', 'indenting', 'payments'].every(g => st.settings.some(x => x.group === g)) && !st.settings.some(x => /^ledger\./.test(x.key)));
r = api('settings.save', { key: 'purchase.quotes_above', version: sv('purchase.quotes_above').version, value: 'fifty' }, sup);
check('a number setting refuses words', !r.ok, r);
st = ok(api('settings.save', { key: 'purchase.quotes_above', version: sv('purchase.quotes_above').version, value: '75000' }, sup), 'set');
check('quotes limit now ₹75,000, logged', Config.setting(Store.all('mdm.company')[0].id, 'purchase.quotes_above', '') === '75000' && Store.all('wf.audit_log').some(a => /quotes_above: 50000 → 75000/.test(JSON.stringify(a))));
const fut = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
st = ok(api('settings.save', { key: 'purchase.rate_tolerance_pct', version: sv('purchase.rate_tolerance_pct').version, value: '1', from: fut }, sup), 'future');
check('a future-dated change waits for its date', Config.setting(Store.all('mdm.company')[0].id, 'purchase.rate_tolerance_pct', '') === '0.5' && sv('purchase.rate_tolerance_pct').next === '1');
r = api('settings.save', { key: 'purchase.default_track', version: sv('purchase.default_track').version, value: 'barter' }, sup);
check('choice settings refuse unknown values', !r.ok);
check('the owner can change settings too; sales cannot', ok(api('settings.list', {}, owner), 'o').settings.length > 0 && !api('settings.list', {}, sales).ok);
// approval limits: Purchase Manager ₹1,00,000, GM ₹5,00,000, owner above
let lim = ok(api('limits.list', {}, owner), 'lim');
check('limits listed per approval type', lim.types.some(t => t.code === 'purchase_order' && t.rules.length === 2));
lim = ok(api('limits.save', { code: 'purchase_order', rules: [{ level: 'L3', limit: 50000 }, { level: 'L2', limit: 100000 }, { role: 'GM', limit: 500000 }] }, owner), 'limsave');
check('a General Manager tier added between the head and the owner', lim.types.find(t => t.code === 'purchase_order').rules.map(r => r.role || r.level).join(',') === 'L3,L2,GM');
// departments
let dp = ok(api('departments.list', {}, sup), 'deps');
const cat = name => { let c = Store.find('mdm.item_category', x => x.name === name)[0]; if (!c) Tx.run('t', sys, tx => { c = tx.insert('mdm.item_category', { name }); }); return Store.find('mdm.item_category', x => x.name === name)[0].id; };
const rawCat = cat('Raw materials'), cleanCat = cat('Cleaning supplies');
const d = code => dp.departments.find(x => x.code === code);
ok(api('departments.save', Object.assign({}, d('D3'), { approval: 'always' }), sup), 'd3');
ok(api('departments.save', Object.assign({}, d('D6'), { approval: 'never', categories: [cleanCat], nonCatalogue: false }), sup), 'd6');
dp = ok(api('departments.list', {}, sup), 'deps2');
check('Sales: head approval always; HR: never, cleaning supplies only, no non-catalogue', d('D3').approval === 'always' && d('D6').approval === 'never' && d('D6').categories[0] === cleanCat && d('D6').nonCatalogue === false);

// ================= 3. items, vendors
const taxes = ok(api('items.get', {}, dt), 'tx').taxes, g18 = taxes.find(t => t.rate === 18).id;
const mkItem = (b, open, catId) => {
  const i = ok(api('items.save', Object.assign({ base_uom: 'NOS', tax_code_id: g18 }, b), dt), 'item').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, acct), 'v');
  if (catId) Tx.run('t', sys, tx => tx.update('mdm.item', i.id, { item_category_id: catId }));
  if (open) ok(api('items.opening', { id: i.id, qty: open[0], unit_cost: open[1] }, dt), 'op'); return Store.get('mdm.item', i.id);
};
const resin = mkItem({ name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200 }, [10, 150], rawCat);
const phenyl = mkItem({ name: 'Phenyl 5L', hsn_sac: '3808', rate: 300 }, null, cleanCat);
const amc = mkItem({ name: 'Press AMC visit', kind: 'service', hsn_sac: '998719', rate: 8000 });
const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
const v1 = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847100001'), v2 = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847100002'), v3 = vend('Malabar Resins', '32AAACM3333F1Z3', '9847100003');

// ================= 4. indenting rules
let q = ok(api('requests.save', { reason: 'Floor cleaning', urgency: 'urgent', lines: [{ item_id: phenyl.id, qty: 4 }], submit: true }, hr), 'hr').request;
check('HR (head approval: never) — approved at once, urgency kept', q.status === 'approved' && q.urgency === 'urgent', [q.status, q.urgency]);
r = api('requests.save', { lines: [{ item_id: resin.id, qty: 5 }], submit: true }, hr);
check('HR may not ask for raw materials (category not allowed)', !r.ok && /category your department/.test(err(r)), r);
r = api('requests.save', { lines: [{ description: 'Wall clock', qty: 1, rate: 800 }], submit: true }, hr);
check('HR may not ask for items outside the catalogue', !r.ok && /only for catalogue/.test(err(r)), r);
let sq = ok(api('requests.save', { reason: 'Samples for client', lines: [{ item_id: phenyl.id, qty: 1 }], submit: true, confirmDuplicate: true }, sales), 'sq').request;
check('Sales (head approval: always) — even ₹300 goes to the sales manager', sq.status === 'awaiting_approval' && sq.waitingFor.includes('Ravi Sales Manager'), sq.waitingFor);
r = api('requests.save', { lines: [{ item_id: phenyl.id, qty: 2 }], submit: true }, prod);
check('duplicate warning: phenyl is already asked for by HR', r.ok && r.data.duplicates && r.data.duplicates.some(x => x.doc === q.no), r.data);
let pq = ok(api('requests.save', { source: 'production_store', reason: 'Trial batch', lines: [{ item_id: resin.id, qty: 40 }, { description: 'Silicone mould release spray', qty: 6, rate: 450 }], submit: true }, prod), 'pq');
check('production: catalogue and non-catalogue lines; ₹2,700 non-stock within limits → approved', pq.request.status === 'approved' && pq.request.lines[1].kind === 'non_catalogue', pq.request);
// purchase acknowledges, defers, rejects
r = api('requests.act', { id: q.id, act: 'acknowledge' }, sales);
check('only Purchase acknowledges', !r.ok);
ok(api('requests.act', { id: pq.request.id, version: Store.get('purchase.purchase_request', pq.request.id).version, act: 'acknowledge' }, pexec), 'ack');
check('acknowledged, and the requester is told', Store.get('purchase.purchase_request', pq.request.id).status === 'acknowledged' && ok(api('notices.list', {}, prod), 'n').some(n => /Purchase has your request/.test(n.body)));
r = api('requests.act', { id: q.id, version: Store.get('purchase.purchase_request', q.id).version, act: 'defer', note: 'Stock arriving' }, pexec);
check('deferring needs a date', !r.ok);
ok(api('requests.act', { id: q.id, version: Store.get('purchase.purchase_request', q.id).version, act: 'defer', note: 'Phenyl stock due next week', until: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) }, pexec), 'defer');
check('deferred requests leave the to-buy list until their date', !ok(api('buy.pending', {}, pexec), 'b').some(x => x.id === q.id));
// non-catalogue line mapped to a temporary item
const spray = Store.get('mdm.item', ok(api('items.save', { name: 'Mould release spray', hsn_sac: '3403', tax_code_id: g18, base_uom: 'NOS', rate: 450 }, pexec), 'spray').item.id);
ok(api('items.verifyTax', { id: spray.id, version: spray.version }, acct), 'vs');
let pqr = ok(api('requests.mapLine', { lineId: pq.request.lines[1].id, item_id: spray.id }, pexec), 'map').request;
check('Purchase maps the free-text line to an item', pqr.lines[1].item_id === spray.id && pqr.lines[1].kind === 'catalogue');
// consolidation: two requests on one order
let sr = ok(api('requests.save', { lines: [{ item_id: resin.id, qty: 60 }], submit: true, confirmDuplicate: true }, store), 'sr').request;
const buy = ok(api('buy.pending', {}, pexec), 'buy');
const lPq = buy.find(x => x.id === pq.request.id).lines.find(l => l.item_id === resin.id), lSr = buy.find(x => x.id === sr.id).lines[0];
let po = ok(api('po.save', { vendorPartyId: v1.id, lines: [{ item_id: resin.id, qty: 40, rate: 190, request_line_id: lPq.id }, { item_id: resin.id, qty: 60, rate: 190, request_line_id: lSr.id }] }, pexec), 'consol').order;
check('one order for two departments\' requests (consolidation): 100 kg', po.lines.length === 2 && po.lines.reduce((s, l) => s + l.qty, 0) === 100);
check('both requests show the quantity as ordered', Store.find('purchase.purchase_request_line', l => l.id === lPq.id)[0].ordered_qty == 40 && Store.get('purchase.purchase_request', sr.id).status === 'done');
po = ok(api('po.submit', { id: po.id }, pexec), 'sub').order;
check('₹22,420 inside her limit: approved; each requester is told the vendor', po.status === 'approved' && ok(api('notices.list', {}, store), 'n').some(n => /ordered from Kerala Polymers/.test(n.body)));

// ================= 5. rate contracts and the contract-rate track
let c = ok(api('contracts.save', { vendorPartyId: v2.id, valid_from: new Date().toISOString().slice(0, 10), valid_to: new Date(Date.now() + 180 * 864e5).toISOString().slice(0, 10), terms: 'Delivered Kochi',
  lines: [{ item_id: resin.id, rate: 185, min_qty: 100, max_qty: 150 }] }, pexec), 'c').contract;
check('contract entered as draft: RC/2026-27/0001', c.status === 'draft' && /^RC\//.test(c.no));
r = api('contracts.activate', { id: c.id, version: c.version }, pexec);
check('the person who entered it cannot activate it', !r.ok, r);
c = ok(api('contracts.activate', { id: c.id, version: c.version }, smgr), 'act').contract;
check('Purchase head activates it', c.status === 'active' && c.activatedBy === 'Mohan Stores Manager');
r = api('po.save', { track: 'standard', vendorPartyId: v1.id, lines: [{ item_id: resin.id, qty: 10 }] }, pexec);
check('contract track: no contract with this vendor → refused', !r.ok && /no live rate contract/.test(err(r)), r);
let po2 = ok(api('po.save', { track: 'standard', vendorPartyId: v2.id, lines: [{ item_id: resin.id, qty: 100 }] }, pexec), 'std').order;
check('contract track fills the contract rate (185)', po2.lines[0].rate === 185 && po2.lines[0].contract && po2.track === 'standard');
r = api('po.save', { id: po2.id, version: Store.get('purchase.purchase_order', po2.id).version, track: 'standard', vendorPartyId: v2.id, lines: [{ item_id: resin.id, qty: 100, rate: 190 }] }, pexec);
check('a different rate on the contract track needs a reason', !r.ok && /differs/.test(err(r)), r);
po2 = ok(api('po.submit', { id: po2.id }, pexec), 'std sub').order;
check('approved; the contract counts 100 of its 150 ceiling', po2.status === 'approved' && Number(Store.find('purchase.rate_contract_line', l => l.item_id === resin.id)[0].ordered_qty) === 100);
r = api('po.save', { track: 'standard', vendorPartyId: v2.id, lines: [{ item_id: resin.id, qty: 60 }] }, pexec);
check('the contract ceiling cannot be passed', !r.ok && /ceiling/.test(err(r)), r);

// ================= 6. RFQ: invite, quote, compare, award → order and → contract
const big = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: resin.id, qty: 1500 }], submit: true, confirmDuplicate: true }, prod), 'big').request;
let rfq = ok(api('rfq.save', { requestId: big.id, vendorPartyIds: [v1.id, v2.id], reply_by: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), terms: 'Delivered, 30 days' }, pexec), 'rfq');
r = api('rfq.issue', { id: rfq.id, version: rfq.version }, pexec);
check('an RFQ needs 3 vendors before it is issued', !r.ok && /at least 3/.test(err(r)), r);
rfq = ok(api('rfq.save', { id: rfq.id, version: rfq.version, requestId: big.id, vendorPartyIds: [v1.id, v2.id, v3.id], reply_by: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10) }, pexec), 'rfq2');
rfq = ok(api('rfq.issue', { id: rfq.id, version: rfq.version }, pexec), 'issue');
check('issued to 3 vendors: RFQ number and letter details', rfq.status === 'issued' && /^RFQ\//.test(rfq.no) && rfq.vendors.length === 3 && rfq.company.name);
const rl = big.lines[0].id;
[[v1, 188, 0], [v2, 184, 4000], [v3, 186, 0]].forEach(([v, rate, fr]) => ok(api('quotes.save', { requestId: big.id, rfqId: rfq.id, vendorPartyId: v.id, freight: fr, lines: [{ request_line_id: rl, rate }] }, pexec), 'q'));
rfq = ok(api('rfq.get', { id: rfq.id }, pexec), 'rg');
check('comparative statement by landed cost: Malabar 2,79,000 lowest (Cochin cheaper rate but freight)', rfq.quotes[0].vendor === 'Malabar Resins' && rfq.quotes[0].lowest, rfq.quotes.map(x => [x.vendor, x.landed]));
r = api('rfq.award', { id: rfq.id, version: rfq.version, quoteId: rfq.quotes.find(x => x.vendor === 'Kerala Polymers').id }, pexec);
check('awarding above the lowest needs a reason', !r.ok && /not the lowest/.test(err(r)), r);
const aw = ok(api('rfq.award', { id: rfq.id, version: rfq.version, quoteId: rfq.quotes[0].id }, pexec), 'award');
const po3 = ok(api('po.get', { id: aw.poId }, pexec), 'po3').order;
check('award turns into a draft order on the RFQ track', po3.track === 'rfq' && po3.status === 'draft' && po3.lines[0].rate === 186 && po3.vendor === 'Malabar Resins');
const p3 = ok(api('po.submit', { id: po3.id }, pexec), 'p3sub').order;
check('₹3,29,220 order goes to the General Manager tier (₹1L–5L), not the owner', p3.status === 'awaiting_approval' && p3.waitingFor.includes('George GM') && !p3.waitingFor.includes('Thomas Owner'), p3.waitingFor);
const apGm = ok(api('approvals.list', {}, gm), 'al').find(a => a.order.no === p3.no);
ok(api('approvals.decide', { stepId: apGm.stepId, version: apGm.version, decision: 'approve' }, gm), 'gm ok');
check('GM approves', Store.get('purchase.purchase_order', p3.id).status === 'approved');

// ================= 7. spot and emergency tracks
const sp = ok(api('requests.save', { lines: [{ item_id: phenyl.id, qty: 20, rate: 300 }], submit: true, confirmDuplicate: true }, store), 'sp').request;
r = api('po.save', { track: 'spot', requestId: sp.id, vendorPartyId: v3.id, lines: [{ item_id: phenyl.id, qty: 20, rate: 290, request_line_id: sp.lines[0].id }] }, pexec);
check('a spot purchase needs a justification', !r.ok && /spot purchase/.test(err(r)), r);
let spo = ok(api('po.save', { track: 'spot', track_reason: 'No contract for phenyl; one-off for audit week', requestId: sp.id, vendorPartyId: v3.id, lines: [{ item_id: phenyl.id, qty: 20, rate: 290, request_line_id: sp.lines[0].id }] }, pexec), 'spot').order;
r = api('po.submit', { id: spo.id }, pexec);
check('...and 3 quotes', !r.ok && /needs 3 quotes/.test(err(r)), r);
[[v1, 300], [v2, 295], [v3, 290]].forEach(([v, rate]) => ok(api('quotes.save', { requestId: sp.id, vendorPartyId: v.id, lines: [{ request_line_id: sp.lines[0].id, rate }] }, pexec), 'sq'));
spo = ok(api('po.submit', { id: spo.id }, pexec), 'spot sub').order;
check('₹6,844 spot order goes one tier above the executive (Purchase head)', spo.status === 'awaiting_approval' && spo.waitingFor.includes('Mohan Stores Manager'), spo.waitingFor);
// vendor lifecycle with two-level approval, temporary vendor for an emergency
st = ok(api('settings.list', {}, sup), 'st');
ok(api('settings.save', { key: 'purchase.vendor_approval', version: sv('purchase.vendor_approval').version, value: 'two_level' }, sup), 'twolevel');
const nv = ok(api('parties.save', party({ name: 'Quick Supplies', gstin: '32AAACQ4444F1Z4', phone: '9847100004', customer: false, vendor: true }), pexec), 'nv').party;
check('with vendor approval on, a new vendor starts as applied', dtVendorByParty_(nv.id).status === 'applied');
r = api('po.save', { vendorPartyId: nv.id, lines: [{ item_id: phenyl.id, qty: 1, rate: 300 }] }, pexec);
check('no order to an applied vendor', !r.ok && /applied/.test(err(r)), r);
r = api('vendors.status', { partyId: nv.id, to: 'temporary' }, pexec);
check('only the GM or owner makes a temporary vendor', !r.ok);
ok(api('vendors.status', { partyId: nv.id, to: 'temporary', reason: 'Only local source of phenyl today' }, gm), 'temp');
const em = ok(api('requests.save', { lines: [{ item_id: phenyl.id, qty: 10, rate: 300 }], submit: true, confirmDuplicate: true, urgency: 'critical' }, store), 'em').request;
r = api('po.save', { track: 'direct', requestId: em.id, vendorPartyId: nv.id, lines: [{ item_id: phenyl.id, qty: 10, rate: 310, request_line_id: em.lines[0].id }] }, pexec);
check('a temporary vendor only on the emergency track', !r.ok && /emergency order/.test(err(r)), r);
let epo = ok(api('po.save', { track: 'emergency', track_reason: 'Food-safety audit tomorrow; floor must be cleaned tonight', requestId: em.id, vendorPartyId: nv.id, lines: [{ item_id: phenyl.id, qty: 10, rate: 310, request_line_id: em.lines[0].id }] }, pexec), 'epo').order;
r = api('po.submit', { id: epo.id }, pexec);
check('an emergency order names who approved it orally', !r.ok && /Name who approved/.test(err(r)), r);
const gmId = uid('george@demo.in');
epo = ok(api('po.submit', { id: epo.id, oralApprovedBy: gmId }, pexec), 'esub').order;
check('approved at once on the GM\'s oral approval; written record due', epo.status === 'approved' && epo.oralBy === 'George GM' && !!epo.writtenDue);
const apE = ok(api('approvals.list', {}, gm), 'al').find(a => a.order.no === epo.no);
check('the GM has it to record in writing', !!apE && /record it within 24 hours/.test(apE.reason || ''), apE);
ok(api('approvals.decide', { stepId: apE.stepId, version: apE.version, decision: 'approve' }, gm), 'record');
check('recorded: nothing overdue', !Store.get('purchase.purchase_order', epo.id).written_approval_due);
r = api('po.save', { track: 'emergency', track_reason: 'Again', vendorPartyId: nv.id, lines: [{ item_id: phenyl.id, qty: 1, rate: 310 }] }, pexec);
check('a temporary vendor gets only its one emergency order', !r.ok && /one emergency order/.test(err(r)), r);
// lifecycle to active
ok(api('vendors.status', { partyId: nv.id, to: 'suspended', reason: 'Registration pending' }, gm), 'susp');
ok(api('parties.verify', { id: nv.id, version: Store.get('mdm.party', nv.id).version }, accMgr), 'verify nv');
const nv2 = ok(api('parties.save', party({ name: 'Prime Packaging', gstin: '32AAACP5555F1Z5', phone: '9847100005', customer: false, vendor: true }), pexec), 'nv2').party;
ok(api('parties.verify', { id: nv2.id, version: Store.get('mdm.party', nv2.id).version }, accMgr), 'v nv2');
ok(api('vendors.status', { partyId: nv2.id, to: 'under_review' }, smgr), 'rev');
let vg = ok(api('vendors.status', { partyId: nv2.id, to: 'approved' }, smgr), 'appr');
check('Purchase head reviews and approves (first level)', vg.status === 'approved' && vg.reviewedBy === 'Mohan Stores Manager');
r = api('vendors.status', { partyId: nv2.id, to: 'active' }, smgr);
check('the reviewer cannot give the final approval', !r.ok, r);
vg = ok(api('vendors.status', { partyId: nv2.id, to: 'active' }, gm), 'activate');
check('GM gives the final approval: active', vg.status === 'active' && vg.activatedBy === 'George GM');
vg = ok(api('vendors.document', { partyId: nv2.id, doc_kind: 'gst_certificate', doc_no: '32AAACP5555F1Z5', valid_from: '2024-01-01', valid_to: new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10), verify: true }, pexec), 'doc');
check('documents with expiry: lapsing within 30 days is flagged', vg.documents[0].lapsing && !vg.documents[0].lapsed && vg.documents[0].verifiedBy === 'Priya Purchase');
vg = ok(api('vendors.items', { partyId: nv2.id, items: [{ item_id: phenyl.id, preference: 1, lead_time_days: 3 }] }, pexec), 'vitems');
check('items the vendor may supply', vg.items.length === 1 && vg.items[0].item === 'Phenyl 5L');
ok(api('settings.save', { key: 'purchase.enforce_vendor_items', version: ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === 'purchase.enforce_vendor_items').version, value: 'yes' }, sup), 'enforce');
r = api('po.save', { vendorPartyId: nv2.id, lines: [{ item_id: resin.id, qty: 1, rate: 190 }] }, pexec);
check('with item linking enforced, an unlinked item is refused', !r.ok && /not approved to supply/.test(err(r)), r);
ok(api('vendors.status', { partyId: nv2.id, to: 'blacklisted', reason: 'Fake GST invoices' }, owner), 'black');
check('blacklisted vendor: no orders', !api('po.save', { vendorPartyId: nv2.id, lines: [{ item_id: phenyl.id, qty: 1, rate: 300 }] }, pexec).ok);

// ================= 8. after approval: dispatch, acknowledgement, follow-up, amendment
po = ok(api('po.dispatch', { id: po.id, version: Store.get('purchase.purchase_order', po.id).version, method: 'email' }, pexec), 'disp').order;
check('dispatch recorded', po.sentMethod === 'email' && !!po.sentAt);
po = ok(api('po.ack', { id: po.id, version: po.version, ref: 'KP/ACK/77' }, pexec), 'ack').order;
po = ok(api('po.followup', { id: po.id, note: 'Truck leaves Friday', next_on: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) }, pexec), 'fu').order;
check('vendor acknowledgement and follow-ups kept on the order', po.ackRef === 'KP/ACK/77' && po.followups[0].note === 'Truck leaves Friday');
let am = ok(api('po.amend', { id: po.id, version: po.version, reason: 'Store needs only 50', lines: [{ id: po.lines[1].id, qty: 50 }] }, pexec), 'am1');
check('a smaller quantity applies at once (amendment 1); the order must be sent again', am.order.amendmentNo === 1 && am.order.lines[1].qty === 50 && !am.order.sentAt && am.result.status === 'applied');
check('the store request gets 10 back to buy', Store.find('purchase.purchase_request_line', l => l.id === lSr.id)[0].ordered_qty == 50);
am = ok(api('po.amend', { id: po.id, version: am.order.version, reason: 'Vendor price rise', lines: [{ id: po.lines[0].id, rate: 200 }] }, pexec), 'am2');
check('a rate change goes for approval and the order waits', am.result.status === 'awaiting_approval' && am.order.lines[0].rate === 190, am.result);
const apA = ok(api('approvals.list', {}, smgr), 'al').find(a => /amendment 2/.test(a.order.no));
check('the approver sees the amendment', !!apA);
ok(api('approvals.decide', { stepId: apA.stepId, version: apA.version, decision: 'approve' }, smgr), 'am ok');
check('approved: rate 200 applied, amendment 2', Store.find('purchase.po_line', l => l.id === po.lines[0].id)[0].rate == 200 && Store.get('purchase.purchase_order', po.id).amendment_no == 2);

// ================= 9. services confirmed by the department that asked
const svq = ok(api('requests.save', { reason: 'Annual press service', lines: [{ item_id: amc.id, qty: 1 }], submit: true }, hr), 'svq');
check('HR may ask for a service (no category limit on services)', true);
const amcReq = svq.request || svq;
ok(api('vendors.items', { partyId: v3.id, items: [{ item_id: amc.id, preference: 1 }] }, pexec), 'v3 items');
let spo2 = ok(api('po.save', { requestId: amcReq.id, vendorPartyId: v3.id, lines: [{ item_id: amc.id, qty: 1, rate: 8000, request_line_id: amcReq.lines[0].id }], submit: true }, pexec), 'svc po').order;
check('a service order', spo2.type === 'service' && spo2.status === 'approved');
let hrq = ok(api('requests.get', { id: amcReq.id }, hr), 'hrq').request;
check('HR sees the service to confirm', hrq.lines[0].toConfirm === 1, hrq.lines[0]);
ok(api('grn.create', { poId: spo2.id, lines: [{ poLineId: spo2.lines[0].id, qty: 1 }] }, hr), 'confirm');
check('HR confirms the service was done (no store involved)', Store.find('purchase.goods_receipt', g => g.purchase_order_id === spo2.id)[0].receipt_kind === 'service_confirmation');
check('a non-requester without receiving rights cannot', !api('grn.create', { poId: po.id, lines: [{ poLineId: po.lines[0].id, qty: 1 }] }, sales).ok);

// ================= 10. notices
let nt = ok(api('notices.list', {}, hr), 'notices');
check('HR\'s notices: deferred, ordered, confirmed', nt.some(n => /deferred/.test(n.body)) && nt.some(n => /ordered from/.test(n.body)) && nt.some(n => /confirmed done/.test(n.body)), nt.map(n => n.body));
check('unread count on the home screen', ok(api('me', {}, hr), 'me').unread >= 3);
nt = ok(api('notices.read', {}, hr), 'read');
check('read clears the count', ok(api('me', {}, hr), 'me').unread === 0);

// ================= 11. nightly
Tx.run('t', sys, tx => tx.update('purchase.vendor_contract', c.id, { valid_to: new Date(Date.now() - 864e5) }));
jobNightly();
check('the nightly job ends the lapsed contract and tells Purchase', Store.get('purchase.vendor_contract', c.id).status === 'expired' && ok(api('notices.list', {}, smgr), 'n').some(n => /has ended/.test(n.body)));
const all = Store.all('fin.journal_line'), dr = all.reduce((s, l) => s + Number(l.debit || 0), 0), cr = all.reduce((s, l) => s + Number(l.credit || 0), 0);
check('books balance', Math.round(dr * 100) === Math.round(cr * 100));
{ const ic = dtIntegrityCheck_(Jobs.sysUser(), true); check('nightly integrity check: books, stock and edit log agree', ic.issues === 0, ic); }
done();
