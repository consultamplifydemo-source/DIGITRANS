// Drop 19.28 on screen, phone width, Malayalam: the RFQ's Compare and choose sheet for one item: landed cost and rank, the item's
// rate, each parameter's value, score, weight and points, the secondary score; new weights tried live; Award from the sheet.
const { signInAs, addUser, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
const err = r => (r.errors || []).map(e => (e.field || '') + ':' + e.message).join(' | ');
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const sup = addUser(dt, 'Ravi Admin', 'ravi1928u@demo.in', ['CLIENT_SUPER']), pexec = addUser(dt, 'Priya Purchase', 'priya1928u@demo.in', ['PURCHASE_EXEC']);
  const prod = addUser(dt, 'Suresh Production', 'suresh1928u@demo.in', ['PROD_SUP']), acct = addUser(dt, 'Biju Accounts', 'biju1928u@demo.in', ['ACCOUNTANT']), accMgr = addUser(dt, 'Meera Accounts Manager', 'meera1928u@demo.in', ['ACC_MGR']);
  const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
  const sys = Auth.user(sup), g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
  const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847192901'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847192902'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847192903');
  const term = d => Store.find('mdm.payment_term', t => Number(t.days) === d)[0].id;
  Tx.run('t', sys, tx => {
    [[A, '2026-09', 50], [A, '2026-10', 90], [B, '2026-10', 60]].forEach(([v, per, c]) => tx.insert('purchase.vendor_score', { vendor_party_id: v.id, period: per, deliveries: 3, composite: c, flagged: false }));
  });
  
  const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
  let rfq = ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id, C.id], reply_by: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10) }, pexec), 'rfq');
  rfq = ok(api('rfq.issue', { id: rfq.id, version: rfq.version }, pexec), 'issue');
  const rl = req.lines[0].id;
  [[A, 190, 0, 7, 30], [B, 188, 500, 14, 60], [C, 195, 0, 21, 90]].forEach(([v, rate, fr, days, t]) => ok(api('quotes.save', { requestId: req.id, rfqId: rfq.id, vendorPartyId: v.id, freight: fr, delivery_days: days, payment_term_id: term(t), lines: [{ request_line_id: rl, rate }] }, pexec), 'q'));
  
  Store.apply('purchase.rfq', [], [{ id: rfq.id, row: Object.assign({}, Store.get('purchase.rfq', rfq.id), { reply_by: new Date(Date.now() - 864e5).toISOString().slice(0, 10) }) }]);   // Drop 19.78: quotes open once the reply-by date has passed
  const pin = ok(api('users.save', { name: 'Anu Purchase', login: 'anu1928u@demo.in', roles: ['PURCHASE_EXEC'] }, dt), 'u').tempPin; const anu = signInAs('anu1928u@demo.in', pin, '583920');
  ok(api('user.language', { lang: 'ml' }, anu), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1928.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'anu1928u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(id => evOpen(id), rfq.id); await wait(1800);
  let t = await p.textContent('#app');
  expect('the sheet, in Malayalam: weightage, landed cost, parameters, secondary score', t.includes('ഘടകങ്ങളുടെ വെയ്റ്റേജ്') && t.includes('ലാൻഡഡ് കോസ്റ്റ്') && t.includes('രണ്ടാം സ്കോർ'), t.slice(0, 300));
  expect('Kerala 76, Cochin 54, Malabar 33; the resin rate row shows ₹188 for Cochin', t.includes('76') && t.includes('54') && t.includes('33') && t.includes('Resin') && t.includes('188'), t.slice(0, 900));
  expect('the page fits a phone (the table scrolls inside its card)', await fits()); await p.screenshot({ path: path.join(OUT, 'a1928-1-sheet.png'), fullPage: true });
  await p.fill('#w_delivery', '0'); await p.fill('#w_payment', '50'); await p.fill('#w_vendor', '50'); await p.evaluate(() => evTry()); await wait(1500);
  t = await p.textContent('#app');
  expect('trying 0/50/50 shows Malabar 100 at once', /100/.test(t) && t.includes('55') && t.includes('45'), t.slice(0, 900));
  await p.screenshot({ path: path.join(OUT, 'a1928-2-try.png'), fullPage: true });
  await p.setViewportSize({ width: 1280, height: 900 }); await wait(400); await p.screenshot({ path: path.join(OUT, 'a1928-3-desktop.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
