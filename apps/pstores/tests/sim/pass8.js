// Pass 8, part 1: Amplify's decision (12 Dec 2026), "refuse early awards when quotes are sealed by users below L2".
// With rfq.sealed = yes (the default) an RFQ is awarded, or an order made from one of its quotes, before the day after its reply-by
// date only by someone at L1 or L2; L3, L4 (and no level) wait for the day, even when they typed every quote in themselves.
// rfq.get and rfq.evaluate say why (awardWhy), so the page greys Award; with rfq.sealed = no the rule does not apply.
const { check, signInAs, addUser, party, done } = require('./lib.js');
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 900)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field ? e.field + ': ' : '') + e.message).join(' | ');
const dt = signInAs('digitrans.admin', '246810', '730519');
const sup = addUser(dt, 'Ravi Admin', 'ravi8@demo.in', ['CLIENT_SUPER']);
const owner = addUser(dt, 'Thomas Owner', 'thomas8@demo.in', ['OWNER']);
const smgr = addUser(dt, 'Mohan Stores Manager', 'mohan8@demo.in', ['STORE_MGR']);
const pexec = addUser(dt, 'Priya Purchase', 'priya8@demo.in', ['PURCHASE_EXEC']);
const prod = addUser(dt, 'Suresh Production', 'suresh8@demo.in', ['PROD_SUP']);
const acct = addUser(dt, 'Biju Accounts', 'biju8@demo.in', ['ACCOUNTANT']);
const accMgr = addUser(dt, 'Meera Accounts Manager', 'meera8@demo.in', ['ACC_MGR']);
const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
const co = () => Store.all('mdm.company')[0];
const lvl = t => Auth.user(t).level;
check('levels: the Purchase executive is L3, the Purchase & Stores manager L2, the Super admin and the owner L1', lvl(pexec) === 'L3' && lvl(smgr) === 'L2' && lvl(sup) === 'L1' && lvl(owner) === 'L1');
check('quotes are sealed by default', Config.setting(co().id, 'rfq.sealed', '') === 'yes');

const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, tax_code_id: g18 }, dt), 'item').item;
ok(api('items.verifyTax', { id: it.id, version: Store.get('mdm.item', it.id).version }, acct), 'v');
const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847181101'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847181102'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847181103');
const later = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
const rfqFor = (who, quoter) => {
  const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
  let x = ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id, C.id], reply_by: later }, who), 'rfq');
  x = ok(api('rfq.issue', { id: x.id, version: x.version }, who), 'issue');
  [[A, 190], [B, 188], [C, 195]].forEach(([v, rate]) => ok(api('quotes.save', { requestId: req.id, rfqId: x.id, vendorPartyId: v.id, freight: 0, lines: [{ request_line_id: req.lines[0].id, rate }] }, quoter || who), 'q'));
  return ok(api('rfq.get', { id: x.id }, who), 'rg');
};
const low = x => x.quotes.filter(q => q.lowest)[0];
const pastDate = id => { Store.apply('purchase.rfq', [], [{ id, row: Object.assign({}, Store.get('purchase.rfq', id), { reply_by: yesterday }) }]); Store.forget('purchase.rfq'); Store._memo = {}; };

// 1. The Purchase executive (L3) typed every quote: she sees the figures, but may not award before the day after the reply-by date
let x = rfqFor(pexec);
check('L3 who typed the quotes sees their figures (not sealed for her)', x.quotes.length === 3 && x.quotes.every(q => !q.sealed) && low(x).vendor === 'Cochin Chemicals');
check('rfq.get says why Award is greyed for her', /L1 or L2/.test(x.awardWhy || ''), x.awardWhy);
check('rfq.evaluate says the same', /L1 or L2/.test(ok(api('rfq.evaluate', { id: x.id }, pexec), 'ev').awardWhy || ''));
let r = api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id }, pexec);
check('an L3 award before the date is refused with the reason', !r.ok && /sealed until .*L1 or L2/.test(err(r)), err(r));
r = api('po.save', { quoteId: low(x).id, track: 'rfq' }, pexec);
check('an order from one of its quotes before the date is refused too', !r.ok && /L1 or L2/.test(err(r)), err(r));
check('nothing was written: the RFQ is still open (in evaluation) and no order exists', Store.get('purchase.rfq', x.id).status === 'evaluation' && !Store.find('purchase.purchase_order', o => o.track === 'rfq').length);
// the Super admin (L1) typed none of them: still sealed for him, so he may not award either (the 19.78 rule stands)
r = api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id }, sup);
check('L1 who typed none of the quotes: still sealed, refused', !r.ok && /sealed/.test(err(r)) && /sealed/.test(ok(api('rfq.get', { id: x.id }, sup), 'og').awardWhy || ''), err(r));
// after the date the Purchase executive awards
pastDate(x.id);
x = ok(api('rfq.get', { id: x.id }, pexec), 'rg after');
check('after the date Award is live for L3', !x.awardWhy && !ok(api('rfq.evaluate', { id: x.id }, pexec), 'ev2').awardWhy, x.awardWhy);
let aw = ok(api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id }, pexec), 'award L3');
check('L3 awards after the date: a draft order on the RFQ track', Store.get('purchase.purchase_order', aw.poId).track === 'rfq' && Store.get('purchase.rfq', x.id).status === 'awarded');
check('an awarded RFQ shows no award reason (nothing to grey)', !ok(api('rfq.get', { id: x.id }, pexec), 'ag').awardWhy);

// 2. The Purchase & Stores manager (L2) typed the quotes: may award early
x = rfqFor(smgr);
check('L2 who typed the quotes: no award reason before the date', !x.awardWhy, x.awardWhy);
aw = ok(api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id }, smgr), 'award L2');
check('L2 awards before the reply-by date', Store.get('purchase.rfq', x.id).status === 'awarded' && Store.get('purchase.purchase_order', aw.poId).status === 'draft');
check('the award is logged', Store.find('wf.audit_log', a => a.record_id === x.id && a.action === 'award').length === 1);

// 3. The Purchase executive typed the quotes, the L2 manager made the order from one before the date: the order is the L2's to make
x = rfqFor(pexec);
r = api('po.save', { quoteId: low(x).id, track: 'rfq' }, smgr);
check('an L2 may not make an order from a quote still sealed for him (typed by someone else)', !r.ok && /sealed/.test(err(r)), err(r));

// 4. rfq.sealed = no: the rule does not apply; the L3 who typed the quotes awards early
setS('rfq.sealed', 'no');
x = ok(api('rfq.get', { id: x.id }, pexec), 'rg no');
check('quotes not sealed: no award reason for L3', !x.awardWhy, x.awardWhy);
aw = ok(api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id }, pexec), 'award unsealed');
check('quotes not sealed: L3 awards before the date', Store.get('purchase.rfq', x.id).status === 'awarded');
setS('rfq.sealed', 'yes');

// 5. A rate contract from an award follows the same rule
x = rfqFor(pexec);
r = api('rfq.award', { id: x.id, version: x.version, quoteId: low(x).id, as: 'rate_contract' }, pexec);
check('an early award as a rate contract below L2 is refused too', !r.ok && /L1 or L2/.test(err(r)) && !Store.all('purchase.vendor_contract').length, err(r));

// 6. Help says it in three languages, and the page greys the button by awardWhy
const topic = HELP_TOPICS.filter(t => t.id === 'rfq')[0];
const en = topic.ifs.filter(i => /Award is grey before the reply-by date/.test(i[0]))[0];
check('Help: the RFQ topic has the what-if, naming the greyed control', en && /L1 or L2/.test(en[1]) && JSON.stringify(en[2]).indexOf('rfqView:action.award') >= 0);
check('Help in Hindi and Malayalam keep step with the English (same number of what-ifs)', HELP_TR_HI_.topics.rfq.ifs.length === topic.ifs.length && HELP_TR_ML_.topics.rfq.ifs.length === topic.ifs.length && /L1/.test(HELP_TR_HI_.topics.rfq.ifs.slice(-1)[0][1]) && /L1/.test(HELP_TR_ML_.topics.rfq.ifs.slice(-1)[0][1]));
const ui = Store.all('cfg.ui_text').filter(t => t.key === 'app.award_early')[0] || {};
check('the caption app.award_early is in the dictionary in three languages', !!(ui.en && ui.hi && ui.ml), ui);
const page = require('fs').readFileSync(require('path').join(__dirname, '../../src/Index.html'), 'utf8');
check('the page greys Award on both screens by awardWhy and shows the note', (page.match(/x\.awardWhy \? ' disabled'/g) || []).length === 1 && /d\.awardWhy \? ' disabled title=/.test(page) && (page.match(/T\('app\.award_early'/g) || []).length >= 4);
done();
