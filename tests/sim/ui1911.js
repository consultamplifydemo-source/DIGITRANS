// Drop 19.11 on screen, phone width, Malayalam: the RFQ comparison has a Secondary score column after landed cost (76, 54, 33 with
// their parts), still sorted by landed cost; awarding Cochin (not the lowest) asks why, showing both quotes' landed cost and score; the
// order shows the chosen quote against the lowest.
const { signInAs, addUser, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const sup = addUser(dt, 'Ravi Admin', 'ravi1911u@demo.in', ['CLIENT_SUPER']), pexec = signInAs('priya1911u@demo.in', ok(api('users.save', { name: 'Priya Purchase', login: 'priya1911u@demo.in', roles: ['PURCHASE_EXEC'] }, dt), 'u').tempPin, '583920');
  const prod = addUser(dt, 'Suresh Production', 'suresh1911u@demo.in', ['PROD_SUP']), acct = addUser(dt, 'Biju Accounts', 'biju1911u@demo.in', ['ACCOUNTANT']), accMgr = addUser(dt, 'Meera Accounts Manager', 'meera1911u@demo.in', ['ACC_MGR']);
  const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
  const sys = Auth.user(sup), g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Resin', hsn_sac: '3907', base_uom: 'KGS', rate: 200, tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const vend = (name, gstin, ph) => { const v = ok(api('parties.save', party({ name, gstin, phone: ph, customer: false, vendor: true }), pexec), 'v').party; ok(api('parties.verify', { id: v.id, version: Store.get('mdm.party', v.id).version }, accMgr), 'ver'); return v; };
  const A = vend('Kerala Polymers', '32AAACK1111F1Z1', '9847191101'), B = vend('Cochin Chemicals', '32AAACC2222F1Z2', '9847191102'), C = vend('Malabar Resins', '32AAACM3333F1Z3', '9847191103');
  const term = d => Store.find('mdm.payment_term', t => Number(t.days) === d)[0].id;
  Tx.run('t', sys, tx => {
    [[A, '2026-09', 50], [A, '2026-10', 90], [B, '2026-10', 60]].forEach(([v, per, c]) => tx.insert('purchase.vendor_score', { vendor_party_id: v.id, period: per, deliveries: 3, composite: c, flagged: false }));
  });
  
  const req = ok(api('requests.save', { source: 'production_store', lines: [{ item_id: it.id, qty: 100 }], submit: true, confirmDuplicate: true }, prod), 'req').request;
  let rfq = ok(api('rfq.save', { requestId: req.id, vendorPartyIds: [A.id, B.id, C.id], reply_by: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10) }, pexec), 'rfq');
  rfq = ok(api('rfq.issue', { id: rfq.id, version: rfq.version }, pexec), 'issue');
  const rl = req.lines[0].id;
  [[A, 190, 0, 7, 30], [B, 188, 500, 14, 60], [C, 195, 0, 21, 90]].forEach(([v, rate, fr, days, t]) => ok(api('quotes.save', { requestId: req.id, rfqId: rfq.id, vendorPartyId: v.id, freight: fr, delivery_days: days, payment_term_id: term(t), lines: [{ request_line_id: rl, rate }] }, pexec), 'q'));
  Store.apply('purchase.rfq', [], [{ id: rfq.id, row: Object.assign({}, Store.get('purchase.rfq', rfq.id), { reply_by: new Date(Date.now() - 864e5).toISOString().slice(0, 10) }) }]); Store.forget('purchase.rfq'); Store._memo = {};   // Amplify 12 Dec 2026: the Purchase executive (L3) awards once the reply-by date has passed
  ok(api('user.language', { lang: 'ml' }, pexec), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1911.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  let asked = '';
  p.on('dialog', async dlg => { if (dlg.type() === 'prompt') { asked = dlg.message(); await dlg.accept('60 days of credit'); } else await dlg.dismiss(); });
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'priya1911u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(id => openRfq(id), rfq.id); await wait(1500);
  const t = await p.$$eval('table.bt', ts => ts[ts.length - 1].textContent);
  expect('the comparison has a Secondary score column in Malayalam, after landed cost', t.indexOf('രണ്ടാം സ്കോർ') >= 0, t.slice(0, 300));
  const rows = await p.$$eval('table.bt', ts => [...ts[ts.length - 1].querySelectorAll('tbody tr')].map(tr => tr.textContent));
  expect('still sorted by landed cost: Kerala, Cochin, Malabar; scores 76, 54, 33 with their parts', rows.length === 3 && /Kerala/.test(rows[0]) && /76/.test(rows[0]) && /Cochin/.test(rows[1]) && /54/.test(rows[1]) && /Malabar/.test(rows[2]) && /33/.test(rows[2]) && /പുതിയ വെണ്ടർ/.test(rows[2]), rows);
  expect('fits a phone (the table scrolls inside its card)', await fits()); await p.screenshot({ path: path.join(OUT, 'a1911-1-rfq.png'), fullPage: true });
  await p.evaluate(() => awardRfq(S.rfq.quotes.findIndex(q => q.vendor === 'Cochin Chemicals'))); await wait(2000);
  expect('awarding Cochin asks why, showing the lowest (Kerala ₹19,000, score 76) and Cochin (₹19,300, score 54)', /Kerala Polymers/.test(asked) && /19,000/.test(asked) && /76/.test(asked) && /Cochin Chemicals/.test(asked) && /19,300/.test(asked) && /54/.test(asked), asked);
  const poId = Store.find('purchase.purchase_order', x => x.track === 'rfq')[0].id; api('po.submit', { id: poId }, pexec);
  await p.evaluate(id => openPo(id), poId); await wait(1500);
  const o = await p.textContent('#app');
  expect('the order shows its quote against the lowest, with both scores', o.indexOf('താരതമ്യം ചെയ്ത ക്വട്ടേഷനുകൾ') >= 0 && /19,300/.test(o) && /19,000/.test(o) && /54/.test(o) && /76/.test(o), o.slice(0, 400));
  await p.screenshot({ path: path.join(OUT, 'a1911-2-order.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
