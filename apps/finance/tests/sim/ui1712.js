// Drop 17.12 on screen, phone width, Malayalam: GSTR-3B › set-off shows the card Interest on credit held back (rule 37) with the
// bill, the days and the interest; Use this puts the figure in the interest box and the challan amount follows; nothing overflows.
const { signInAs, addUser, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mkU = (name, login, roles) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, '583920');
  const sup = mkU('Ravi Admin', 'ravi1712u@demo.in', ['CLIENT_SUPER']), acc = mkU('Meera Accounts', 'meera1712u@demo.in', ['ACC_MGR']);
  const acct = addUser(dt, 'Biju Accountant', 'biju1712u@demo.in', ['ACCOUNTANT']), pexec = addUser(dt, 'Priya Purchase', 'priya1712u@demo.in', ['PURCHASE_EXEC']);
  const store = addUser(dt, 'Kumar Store', 'kumar1712u@demo.in', ['STOREKEEPER']);
  const setS = (key, value) => { const s = ok(api('settings.list', {}, sup), 's').settings.find(x => x.key === key); return ok(api('settings.save', { key, version: s.version, value }, sup), 'set ' + key); };
  const today = dtYmd_(dtDay_());
  ok(api('company.save', Object.assign({}, ok(api('company.get', {}, sup), 'c'), { legal_name: 'Demo Industries Pvt Ltd', pan: 'AAACD1234E', constitution: 'private_ltd' }), sup), 'pan');
  const home = ok(api('branches.list', {}, sup), 'brs').branches[0];
  ok(api('branches.save', Object.assign({}, home, { gstin: '32AAACD1234E1Z5', branch_type: 'head_office', state_code: '32', address_line1: home.address_line1 || 'MG Road', city: home.city || 'Kochi', pin_code: home.pin_code || '682016' }), sup), 'home');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1234F1Z1', phone: '9847001713', customer: false, vendor: true }), pexec), 'v').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
  // Finance app: no purchase orders, receipts or supplier bills here; the same purchase is an expense bill from the vendor to
  // 5200 Purchases and services: 100 at ₹300 = 30,000 + GST 18 % = 35,400, as in drop1712.
  { let e = ok(api('vouchers.save', { kind: 'expense_bill', voucher_date: today, narration: 'Steel racks', party_id: V.id, vendor_bill_no: 'KM-1713', vendor_bill_date: today, lines: [{ ledger_id: Store.find('mdm.ledger', l => String(l.code) === '5200')[0].id, amount: 30000, tax_code_id: g18 }] }, acct), 'bill');
    e = Store.get('fin.voucher', e.id); ok(api('vouchers.post', { id: e.id, version: e.version }, acc), 'post bill'); }
  const oi = Store.find('fin.open_item', o => o.side === 'payable' && o.kind === 'bill' && /KM-1713/.test(o.document_no))[0];
  const accU = Auth.user(acc);
  Tx.run('t', accU, tx => tx.update('fin.open_item', oi.id, { document_date: new Date(dtDay_().getTime() - 200 * 864e5) }));
  setS('gst.itc_2b_only', 'no'); dtItcHoldNightly_(accU);
  const want = ok(api('gst.get', { period: today.slice(0, 7) }, acc), 'g').int37.total;
  ok(api('user.language', { lang: 'ml' }, acc), 'ml');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1712.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'meera1712u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(m => { S.gs = { tab: 'r3b', period: m }; go('gstReturns'); }, today.slice(0, 7)); await wait(1200);
  let t = await p.textContent('#gs_int37').catch(() => '');
  expect('the card shows in Malayalam with the bill and the interest', t.indexOf('മാറ്റിവച്ച ക്രെഡിറ്റിന്റെ പലിശ (ചട്ടം 37)') >= 0 && t.indexOf('KM-1713') >= 0 && t.indexOf(want.toLocaleString('en-IN')) >= 0, t.slice(0, 300));
  expect('…with the days and the dates', t.indexOf('ക്രെഡിറ്റ് ഉപയോഗിച്ചത്') >= 0 && t.indexOf('മാറ്റിവച്ചത്') >= 0, t.slice(0, 300));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1712-1-card.png'), fullPage: true });
  await p.click('#gs_int37 button'); await wait(1200);
  const box = await p.inputValue('#gs_int').catch(() => '');
  expect('Use this puts the interest in the set-off\'s box', Number(box) === want, box);
  t = await p.textContent('#app');
  expect('…and the set-off shows it as interest', t.indexOf(want.toLocaleString('en-IN')) >= 0);
  await p.screenshot({ path: path.join(OUT, 'a1712-2-used.png'), fullPage: true });
  expect('fits a phone throughout', await fits());
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
