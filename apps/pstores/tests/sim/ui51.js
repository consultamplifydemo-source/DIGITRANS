// Drop 5.1 in the real page: access per user (Save contacts), settings and approval limits, departments, request urgency and free-text lines,
// Purchase acknowledging, one order from two requests, the spot track, dispatch, an RFQ from invitation to award, a rate contract, a vendor's lifecycle, notices.
const { signInAs, party } = require('./lib.js');
const toTile = require('./tilenav.js');   // Drop 25.1: Home shows departments
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const people = { sup: ['Ravi Admin', 'ravi@demo.in', ['CLIENT_SUPER']], owner: ['Thomas Owner', 'thomas@demo.in', ['OWNER']], gm: ['George GM', 'george@demo.in', ['GM']],
    smgr: ['Mohan Stores Manager', 'mohan@demo.in', ['STORE_MGR']], pexec: ['Priya Purchase', 'priya@demo.in', ['PURCHASE_EXEC']], store: ['Chandran Stores', 'chandran@demo.in', ['STOREKEEPER']],
    prod: ['Suresh Production', 'suresh@demo.in', ['PROD_SUP']], acct: ['Biju Accounts', 'biju@demo.in', ['ACCOUNTANT']], accMgr: ['Meera Accounts Manager', 'meera@demo.in', ['ACC_MGR']],
    cash: ['Lal Cashier', 'lal@demo.in', ['CASHIER']] };
  const tok = {};
  for (const [k, [name, login, roles]] of Object.entries(people)) tok[k] = signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const g18 = ok(api('items.get', {}, dt), 't').taxes.find(t => t.rate === 18).id;
  const mk = (b, open) => { const i = ok(api('items.save', Object.assign({ tax_code_id: g18, base_uom: 'NOS' }, b), dt), 'i').item; ok(api('items.verifyTax', { id: i.id, version: i.version }, tok.acct), 'v'); if (open) ok(api('items.opening', { id: i.id, qty: open, unit_cost: b.rate * 0.8 }, dt), 'o'); return i; };
  const resin = mk({ name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200 }, 5), glove = mk({ name: 'Nitrile gloves', hsn_sac: '4015', rate: 400 });
  const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), tok.pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, tok.accMgr), 'verify'); return v; };
  const v1 = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847100001'), v2 = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847100002'), v3 = vend('Malabar Resins', '32AAACM3333F1Z3', '9847100003');

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  let prompts = []; p.on('dialog', d => { const a = prompts.shift(); if (d.type() === 'prompt') d.accept(a == null ? 'ok' : a); else if (a === false) d.dismiss(); else d.accept(); });
  // Purchase & Stores port: messages stay until tapped (Drop 17.8), so they are tapped away before each click, as a person would;
  // an item list behind its Find box (Drop 24.3) is visually hidden, so a pick goes to the list itself, as ifPick does.
  const click0 = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); return click0(sel, o); };
  const sel0 = p.selectOption.bind(p); p.selectOption = (sel, v, o) => sel0(sel, v, Object.assign({ force: true }, o));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const html = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8').replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page51.html'); fs.writeFileSync(file, html);
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  const wait = (ms = 500) => p.waitForTimeout(ms);
  const results = [];
  const expect = (name, cond) => { results.push((cond ? 'PASS ' : 'FAIL ') + name); };
  process.on('unhandledRejection', e => { results.forEach(r => console.log(r)); console.log('page errors:', errors); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= 390);
  const as = async (login, pin) => {
    await p.goto('file://' + file); await p.evaluate(() => { sessionStorage.clear(); }); await p.goto('file://' + file); await wait(700);
    await p.fill('#login', login); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(900);
  };
  const tile = async name => { await toTile(p, name); await p.click(`.tile:has(span:text-is("${name}"))`); await wait(800); };
  const main = () => p.textContent('main');
  const uid = login => Store.find('mdm.user', u => u.login === login)[0].id;
  const ctx = login => Auth.context(Store.get('mdm.user', uid(login)), Store.all('mdm.company')[0], '');

  // 1. the administrator gives the cashier "Save contacts", from the Users list
  expect('the cashier cannot save contacts at first', !ctx('lal@demo.in').can('mdm.party.contacts'));
  await as('ravi@demo.in', '583920'); await tile('Users');
  await p.click('.item:has-text("Lal Cashier") button[aria-label="Access"]'); await wait(800);
  expect('Access screen: modules with a show switch, features with From role / Allow / Deny', (await main()).includes('Show this module') && (await p.$$('[data-feat]')).length > 20);
  const sc = '[data-feat="mdm.party.contacts"]';
  await p.click(`details:has(${sc}) summary`); await wait(200);
  await p.click(`${sc} button:has-text("Allow")`); await wait(300);
  expect('the change waits in a bar (nothing saved yet)', await p.isVisible('#accbar') && !ctx('lal@demo.in').can('mdm.party.contacts'));
  await p.click('#accApply'); await wait(600);
  expect('without a reason it is refused', !ctx('lal@demo.in').can('mdm.party.contacts'));
  await p.fill('#acc_why', 'Updates vendor phone numbers at the counter'); await p.dispatchEvent('#acc_why', 'input');
  await shot('d51-1-access');
  expect('access screen fits a phone', await fits());
  await p.click('#accApply'); await wait(900);
  expect('one Update: the cashier now saves contacts, with the reason in the edit log', ctx('lal@demo.in').can('mdm.party.contacts') && Store.all('wf.audit_log').some(a => /Updates vendor phone/.test(JSON.stringify(a))));
  expect('no Access button on your own row', !(await p.$('.item:has-text("Ravi Admin") button[aria-label="Access"]')));

  // 2. the cashier opens a vendor: phones editable, the rest read-only
  await as('lal@demo.in', '583920'); await tile('Parties');
  await p.click('#app button.item:has-text("Kerala Polymers")'); await wait(900);
  expect('name locked, phones open', await p.isDisabled('#p_name') && !(await p.isDisabled('#pv0')));
  await p.fill('#pv0', '9847111222'); await p.click('main .btn:has-text("Save")'); await wait(900);
  expect('the new phone is saved', Store.find('mdm.party_contact_point', x => /9847111222/.test(x.value)).length === 1);

  // 3. the owner sets a GM tier and a setting
  await as('thomas@demo.in', '583920'); await tile('Settings');
  expect('settings grouped; approval limits listed', (await main()).includes('Purchase') && (await main()).includes('Approval limits'));
  const lim = '[data-f="lim_purchase_order"]';
  await p.click(`${lim} button:has-text("Add a tier")`); await wait(300);
  await p.selectOption(`${lim} .prices >> nth=2 >> select`, 'R:GM'); await p.fill(`${lim} .prices >> nth=2 >> input`, '500000'); await p.dispatchEvent(`${lim} .prices >> nth=2 >> input`, 'input');
  await p.fill(`${lim} .prices >> nth=1 >> input`, '100000'); await p.dispatchEvent(`${lim} .prices >> nth=1 >> input`, 'input');
  await p.click(`${lim} button:has-text("Save")`); await wait(800);
  const rules = ok(api('limits.list', {}, tok.owner), 'l').types.find(t => t.code === 'purchase_order').rules;
  expect('purchase orders: executive ₹50,000 · head ₹1,00,000 · GM ₹5,00,000', rules.map(r => (r.role || r.level) + ':' + r.limit).join(',') === 'L3:50000,L2:100000,GM:500000');
  const key = '[data-f="purchase.duplicate_window_days"]';
  await p.fill(`${key} input[inputmode]`, '10'); await p.click(`${key} button:has-text("Save")`); await wait(700);
  expect('duplicate window now 10 days', Config.setting(Store.all('mdm.company')[0].id, 'purchase.duplicate_window_days', '') === '10');
  await shot('d51-2-settings');
  expect('settings fit a phone', await fits());

  // 4. departments: HR never needs head approval
  await as('ravi@demo.in', '583920'); await tile('Departments');
  await p.selectOption('[data-f="deptD6"] select[data-f="approval"]', 'never'); await p.click('[data-f="deptD6"] button:has-text("Save")'); await wait(700);
  expect('HR: head approval never', Store.find('mdm.department', d => d.code === 'D6')[0].head_approval === 'never');

  // 5. production asks: urgent, with a free-text line; then a duplicate is flagged
  await as('suresh@demo.in', '583920'); await tile('Ask to buy');
  await p.click('button:has-text("New")'); await wait(600);
  await p.selectOption('#rq_add', { label: 'Resin · In stock 5' }); await wait(200); await p.fill('#rl_q0', '40'); await p.dispatchEvent('#rl_q0', 'input');
  await p.click('button:has-text("Not in the list")'); await wait(200);
  await p.fill('#rl_d1', 'Silicone mould release spray'); await p.dispatchEvent('#rl_d1', 'input'); await p.fill('#rl_q1', '6'); await p.dispatchEvent('#rl_q1', 'input'); await p.fill('#rl_r1', '450'); await p.dispatchEvent('#rl_r1', 'input');
  await p.click('#rq_urg button:has-text("Urgent")');
  await shot('d51-3-request-free-line');
  await p.click('main .btn:has-text("Send")'); await wait(900);
  const pq = Store.all('purchase.purchase_request').slice(-1)[0];
  expect('sent as urgent with a free-text line', pq.urgency === 'urgent' && Store.find('purchase.purchase_request_line', l => l.purchase_request_id === pq.id && l.line_kind === 'non_catalogue').length === 1 && (await main()).includes('Urgent'));
  await as('chandran@demo.in', '583920'); await tile('Ask to buy');
  await p.click('button:has-text("New")'); await wait(600);
  await p.selectOption('#rq_add', { label: 'Resin · In stock 5' }); await wait(200); await p.fill('#rl_q0', '60'); await p.dispatchEvent('#rl_q0', 'input');
  prompts = [true];
  await p.click('main .btn:has-text("Send")'); await wait(1100);
  const sr = Store.all('purchase.purchase_request').slice(-1)[0];
  expect('the duplicate warning was shown and the store sent anyway', sr.id !== pq.id && sr.status === 'approved');

  // 6. Purchase acknowledges, maps the free line, and orders both requests' resin on one order (direct track: Drop 23 retired spot)
  await as('priya@demo.in', '583920'); await tile('Purchase orders');
  await p.click(`#tobuy button.item:has-text("${pq.pr_no}")`); await wait(800);
  await p.click('button:has-text("Acknowledge")'); await wait(700);
  expect('acknowledged', Store.get('purchase.purchase_request', pq.id).status === 'acknowledged');
  await p.click('button:has-text("Pick the item")'); await wait(400);
  await p.selectOption('#mp1', glove.id); await p.click('#map1 button[onclick^="saveMap"]'); await wait(700);
  expect('free-text line mapped to an item', !!Store.find('purchase.purchase_request_line', l => l.purchase_request_id === pq.id && l.line_kind === 'catalogue' && l.item_id === glove.id).length);
  await p.click('header .iconbtn >> nth=0'); await wait(900);
  await p.check(`#tobuy .list label:has-text("Resin · 40") input`); await p.check(`#tobuy .list label:has-text("Resin · 60") input`); await wait(200);
  expect('ticking two lines offers one order', (await p.textContent('#consol')).includes('(2)'));
  await shot('d51-4-consolidate');
  await p.click('#consol'); await wait(900);
  if (await p.$('#po_track')) { await p.selectOption('#po_track', 'direct'); await wait(400); }
  await p.selectOption('#po_vendor', { label: 'Kerala Polymers' }); await wait(400);
  await p.fill('#polines .line >> nth=0 >> input >> nth=1', '190'); await p.dispatchEvent('#polines .line >> nth=0 >> input >> nth=1', 'input');
  await p.fill('#polines .line >> nth=1 >> input >> nth=1', '190'); await p.dispatchEvent('#polines .line >> nth=1 >> input >> nth=1', 'input');
  expect('the order form offers no spot or emergency track (Drop 23)', !(await p.$('#po_track option[value="spot"]')) && !(await p.$('#po_track option[value="emergency"]')));
  await p.fill('#po_note', 'Two local quotes by phone; Kerala lowest');
  await shot('d51-5-po-direct');
  expect('PO form fits a phone', await fits());
  await p.click('main .btn:has-text("Save")'); await wait(900);
  const po = Store.all('purchase.purchase_order').slice(-1)[0];
  expect('one order for both requests', po.track === 'direct' && Store.find('purchase.po_line', l => l.purchase_order_id === po.id).length === 2);
  [[v1, 190], [v2, 195], [v3, 200]].forEach(([v, rate]) => ok(api('quotes.save', { requestId: sr.id, vendorPartyId: v.id, lines: [{ request_line_id: Store.find('purchase.purchase_request_line', l => l.purchase_request_id === sr.id)[0].id, rate }] }, tok.pexec), 'q'));
  ok(api('po.submit', { id: po.id, quotes_note: 'Two local quotes by phone; Kerala lowest' }, tok.pexec), 'submit');
  const ap = ok(api('approvals.list', {}, tok.smgr), 'al').find(a => a.order.no === po.po_no);
  if (ap) ok(api('approvals.decide', { stepId: ap.stepId, version: ap.version, decision: 'approve' }, tok.smgr), 'ok');
  await as('priya@demo.in', '583920'); await tile('Purchase orders');
  await p.click(`#polist button.item:has-text("${po.po_no}")`); await wait(900);
  expect('approved order shows "Not sent yet"', (await main()).includes('Not sent yet'));
  prompts = ['whatsapp']; await p.click('button:has-text("Mark as sent")'); await wait(700);
  expect('marked as sent by WhatsApp', Store.get('purchase.purchase_order', po.id).sent_method === 'whatsapp');
  await shot('d51-6-po-sent');

  // 7. RFQ: a big resin request, invite 3, enter quotes, compare, award
  const big = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: resin.id, qty: 1500 }], submit: true, confirmDuplicate: true }, tok.prod), 'big').request;
  await as('priya@demo.in', '583920'); await tile('Requests for quotation');
  await p.selectOption('#rfq_req', big.id); await p.click('#rfqnew .btn'); await wait(900);
  for (const n of ['Kerala Polymers', 'Cochin Chemicals', 'Malabar Resins']) await p.click(`#rf_v button:has-text("${n}")`);
  await p.click('main .btn:has-text("Issue RFQ")'); await wait(1000);
  const rfq = Store.all('purchase.rfq').slice(-1)[0];
  expect('RFQ issued to 3 vendors with a printable letter', rfq.status === 'issued' && (await main()).includes('REQUEST FOR QUOTATION'));
  await shot('d51-7-rfq-letter');
  for (const [n, rate, fr] of [['Kerala Polymers', '188', ''], ['Cochin Chemicals', '184', '4000'], ['Malabar Resins', '186', '']]) {
    await p.click(`main .row.wrap button:has-text("${n}")`); await wait(300);
    await p.fill('#rqr0', rate); if (fr) await p.fill('#rq_fr', fr);
    await p.click('#rfqq .btn'); await wait(900);
  }
  expect('comparison by landed cost: Malabar lowest', (await p.textContent('table.bt >> nth=1')).indexOf('Malabar') < (await p.textContent('table.bt >> nth=1')).indexOf('Cochin'));
  await shot('d51-8-rfq-compare');
  expect('RFQ page fits a phone', await fits());
  // Amplify 12 Dec 2026: quotes sealed, Priya (L3) waits for the day after the reply-by date: Award greyed with the note
  expect('before the reply-by date Award is greyed for the Purchase executive, with the note', await p.isDisabled('tr:has-text("Malabar") button[aria-label^="Award"]') && /only someone at level L1 or L2/.test(await main()));
  Store.apply('purchase.rfq', [], [{ id: rfq.id, row: Object.assign({}, Store.get('purchase.rfq', rfq.id), { reply_by: new Date(Date.now() - 864e5).toISOString().slice(0, 10) }) }]); Store.forget('purchase.rfq'); Store._memo = {};
  await p.evaluate(id => openRfq(id), rfq.id); await wait(900);
  expect('after the date Award is live', !(await p.isDisabled('tr:has-text("Malabar") button[aria-label^="Award"]')) && !/only someone at level L1 or L2/.test(await main()));
  prompts = [false];   // award as a purchase order
  await p.click('tr:has-text("Malabar") button[aria-label^="Award"]'); await wait(1200);
  const po3 = Store.all('purchase.purchase_order').slice(-1)[0];
  expect('award becomes a draft order on the RFQ track', po3.track === 'rfq' && po3.status === 'draft' && Store.get('purchase.rfq', rfq.id).status === 'awarded');

  // 8. a rate contract: Purchase enters it, the Purchase head activates it
  await as('priya@demo.in', '583920'); await tile('Rate contracts');
  await p.click('main .btn:has-text("New")'); await wait(800);
  await p.selectOption('#ct_v', { label: 'Cochin Chemicals' }); await p.fill('#ct_to', new Date(Date.now() + 180 * 864e5).toISOString().slice(0, 10));
  await p.selectOption('main select[id^="ifs"]', { label: 'Resin · In stock 5' }); await wait(300);
  await p.fill('#ctlines .line input >> nth=0', '185'); await p.dispatchEvent('#ctlines .line input >> nth=0', 'input');
  await p.fill('#ctlines .line input >> nth=2', '500'); await p.dispatchEvent('#ctlines .line input >> nth=2', 'input');
  await p.click('main .btn:has-text("Save")'); await wait(900);
  const ct = Store.all('purchase.vendor_contract').slice(-1)[0];
  expect('contract saved as draft; the person who entered it is told someone else activates', ct.status === 'draft' && (await main()).includes('Someone else'));
  await as('mohan@demo.in', '583920'); await tile('Rate contracts');
  await p.click(`#ctlist button.item:has-text("${ct.contract_no}")`); await wait(800);
  await p.click('main .btn:has-text("Activate")'); await wait(800);
  expect('activated by the Purchase head', Store.get('purchase.vendor_contract', ct.id).status === 'active');
  await shot('d51-9-contract');

  // 9. vendor lifecycle with two levels: a new vendor is applied, reviewed, approved, then the GM activates
  ok(api('settings.save', { key: 'purchase.vendor_approval', version: Store.find('cfg.settings', s => s.key === 'purchase.vendor_approval')[0].version, value: 'two_level' }, tok.sup), 'two');
  const nv = ok(api('parties.save', party({ name: 'Prime Packaging', gstin: '32AAACP5555F1Z5', phone: '9847100005', customer: false, vendor: true }), tok.pexec), 'nv').party;
  ok(api('parties.verify', { id: nv.id, version: Store.get('mdm.party', nv.id).version }, tok.accMgr), 'v');
  await as('mohan@demo.in', '583920'); await tile('Vendors');
  await p.click('main .chips button:has-text("Applied")'); await wait(700);
  await p.click('#vlist button.item:has-text("Prime Packaging")'); await wait(800);
  await p.click('main .btn:has-text("Under review")'); await wait(700); await p.click('main .btn:has-text("Approved")'); await wait(700);
  expect('the Purchase head approved it (first level)', dtVendorByParty_(nv.id).status === 'approved' && !(await p.$('main .btn:has-text("Active")')));
  await as('george@demo.in', '583920'); await tile('Vendors');
  await p.click('#vlist button.item:has-text("Prime Packaging")'); await wait(800);
  await p.click('main .btn:has-text("Active")'); await wait(700);
  expect('the GM gives the final approval', dtVendorByParty_(nv.id).status === 'active');
  await shot('d51-10-vendor');
  expect('vendor page fits a phone', await fits());

  // 10. notices: the production supervisor sees what happened to his request
  await as('suresh@demo.in', '583920');
  expect('home shows a notices banner with a count', (await main()).includes('Notices') && await p.isVisible('.banner:has-text("Notices") .chip'));
  await p.click('.banner:has-text("Notices")'); await wait(700);
  expect('notices: acknowledged and ordered', (await main()).includes('Purchase has your request') && (await main()).includes('ordered from Kerala Polymers'));
  await shot('d51-11-notices');
  await p.click('button:has-text("Mark all as read")'); await wait(600);
  expect('marked read', ok(api('me', {}, signInAs('suresh@demo.in', '583920')), 'me').unread === 0);

  results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none');
  const failed = results.filter(r => r.startsWith('FAIL')).length || errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); await b.close(); process.exitCode = failed ? 1 : 0;
})();
