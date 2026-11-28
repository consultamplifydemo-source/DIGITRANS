// Drop 19.41 on screen, phone width, Malayalam: a request of 4 bags of cement, sent; Ask again opens a new draft with 4 bags.
const { signInAs, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const mk = (name, login, roles, pin) => signInAs(login, ok(api('users.save', { name, login, roles }, dt), 'u').tempPin, pin);
  const pexec = mk('Priya', 'priya1941u@demo.in', ['PURCHASE_EXEC'], '704152'), acc = mk('Meera', 'meera1941u@demo.in', ['ACC_MGR'], '471920'), acct = mk('Biju', 'biju1941u@demo.in', ['ACCOUNTANT'], '582930');
  mk('Kumar', 'kumar1941u@demo.in', ['STOREKEEPER'], '815263');
  const g18 = ok(api('items.get', {}, dt), 'tx').taxes.find(t => t.rate === 18).id;
  const it = ok(api('items.save', { name: 'Steel rack', hsn_sac: '7326', rate: 500, base_uom: 'NOS', tax_code_id: g18 }, dt), 'item').item; ok(api('items.verifyTax', { id: it.id, version: it.version }, acct), 'v');
  const V = ok(api('parties.save', party({ name: 'Kochi Metals', gstin: '32AAACK1934F1Z1', phone: '9847019411', customer: false, vendor: true }), pexec), 'v').party;
  ok(api('parties.verify', { id: V.id, version: Store.get('mdm.party', V.id).version }, acc), 'verify');
  const rq = ok(api('requests.save', { lines: [{ item_id: it.id, qty: 4 }], submit: true, confirmDuplicate: true }, pexec), 'rq').request;
  ok(api('user.language', { lang: 'ml' }, pexec), 'ml');

  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page1941.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.exposeFunction('__api', (x, pl, t) => JSON.parse(JSON.stringify(api(x, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const login = async (who, pin) => { await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700); await p.fill('#login', who); await p.press('#login', 'Enter'); await p.keyboard.type(pin); await p.keyboard.press('Enter'); await wait(1000); };
  await login('priya1941u@demo.in', '704152');
  await p.evaluate(id => openRequest(id), rq.id); await wait(1500);
  expect('the sent request offers Ask again, in Malayalam', (await p.textContent('#app')).includes('വീണ്ടും ആവശ്യപ്പെടുക'));
  await p.evaluate(() => rqAgain()); await wait(1500);
  const st = await p.evaluate(() => ({ page: S.page, lines: S.rqLines.map(function (l) { return l.qty; }), id: S.rq.request ? S.rq.request.id : null }));
  expect('a new draft with 4 of the same item', st.page === 'requestForm' && JSON.stringify(st.lines) === '[4]' && !st.id, st);
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a1941-1-again.png'), fullPage: true });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
