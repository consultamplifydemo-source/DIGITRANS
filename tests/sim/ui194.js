// Drop 19.4 on screen, phone width, Malayalam: the payment queue with tick boxes; ticking wakes Bank file; the file downloads and the
// pop-up lists the vendors left out (no bank account, not verified).
const { signInAs, addUser, party } = require('./lib.js');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || __dirname;
const ok = (r, w) => { if (!r.ok) throw new Error(w + ' ' + JSON.stringify(r).slice(0, 600)); return r.data; };
(async () => {
  const dt = signInAs('digitrans.admin', '246810', '730519');
  const acc = signInAs('meera194u@demo.in', ok(api('users.save', { name: 'Meera', login: 'meera194u@demo.in', roles: ['ACC_MGR'] }, dt), 'u').tempPin, '583920');
  const pexec = addUser(dt, 'Priya Purchase', 'priya194u@demo.in', ['PURCHASE_EXEC']);
  const accU = Auth.user(acc);
  const bank = (holder, no, o) => Object.assign({ holder_name: holder, account_no: no, account_no_confirm: no, ifsc: 'HDFC0001234', bank_name: 'HDFC Bank', branch_name: 'Kochi', is_primary: true }, o || {});
  const vendor = (name, phone, banks, verify) => {
    const p = ok(api('parties.save', Object.assign(party({ name, phone, customer: false, vendor: true }), banks ? { banks } : {}), pexec), name).party;
    if (verify) ok(api('parties.verify', { id: p.id, version: Store.get('mdm.party', p.id).version }, acc), 'verify ' + name);
    return p;
  };
  const A = vendor('Malabar Traders', '9847019401', [bank('Malabar Traders', '50100012345678'), bank('Malabar Traders old', '50100099999999', { is_primary: false })], true);
  const B = vendor('Kochi Metals', '9847019402', [bank('Kochi Metals Pvt Ltd', '1234567890', { ifsc: 'SBIN0001234' })], true);
  const C = vendor('Ravi Stores', '9847019403', null, true);
  const D = vendor('Fresh Farms', '9847019404', [bank('Fresh Farms', '777788889999')], false);
  const due = new Date(dtDay_().getTime() + 5 * 864e5), bill = (p, no, amt) => { dtOpeningDue_(accU, Store.get('mdm.party', p.id), 'payable', no, dtDay_(), due, amt); return Store.find('fin.open_item', o => o.document_no === no)[0].id; };   // opening dues: real open items with their journal
  const ids = [bill(A, 'MT-1', 11800), bill(A, 'MT-2', 5900), bill(B, 'KM-9', 2360), bill(C, 'RS-4', 1000), bill(D, 'FF-2', 500)];
  ok(api('user.language', { lang: 'ml' }, acc), 'ml');
  const b = await chromium.launch();
  const results = [], errors = [];
  const expect = (name, cond, extra) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond || extra === undefined ? '' : '  ' + JSON.stringify(extra))); };
  const finish = () => { results.forEach(r => console.log(r)); console.log('page errors:', errors.length ? errors : 'none'); };
  process.on('unhandledRejection', e => { finish(); console.log(e.message.split('\n').slice(0, 3).join(' ')); console.log('UI FAILED'); process.exit(1); });
  const src = fs.readFileSync(path.join(__dirname, '../../src/Index.html'), 'utf8');
  const html = src.replace('<script>', `<script>
  window.google={script:{get run(){var s,f;var o={withSuccessHandler:function(x){s=x;return o},withFailureHandler:function(x){f=x;return o},api:function(a,p,t){window.__api(a,p,t).then(function(r){s&&s(r)},function(e){f&&f(e)})}};return o}}};`);
  const file = path.join(OUT, 'page194.html'); fs.writeFileSync(file, html);
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, acceptDownloads: true }); p.on('pageerror', e => errors.push(e.message));
  await p.exposeFunction('__api', (a, pl, t) => JSON.parse(JSON.stringify(api(a, pl, t))));
  const wait = (ms = 600) => p.waitForTimeout(ms);
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await p.goto('file://' + file); await p.evaluate(() => sessionStorage.clear()); await p.goto('file://' + file); await wait(700);
  await p.fill('#login', 'meera194u@demo.in'); await p.press('#login', 'Enter'); await p.keyboard.type('583920'); await p.keyboard.press('Enter'); await wait(1000);
  await p.evaluate(() => go('queue')); await wait(1200);
  const boxes = await p.$$('input[id^="qk"]');
  expect('a tick box on each bill', boxes.length === 5, boxes.length);
  expect('Bank file is grey until a bill is ticked', await p.$eval('#pq_file', e => e.disabled));
  for (const bx of boxes) await bx.check(); await wait(300);
  expect('ticked: Bank file wakes and the count and sum show', !(await p.$eval('#pq_file', e => e.disabled)) && /5 · /.test(await p.textContent('#pq_sel')));
  expect('fits a phone', await fits()); await p.screenshot({ path: path.join(OUT, 'a194-1-queue.png') });
  const dl = p.waitForEvent('download', { timeout: 5000 }).catch(() => null);
  await p.click('#pq_file'); const got = await dl; await wait(800);
  expect('the CSV downloads', !!got && /vendor-payments-/.test(got.suggestedFilename()), got && got.suggestedFilename());
  const t = await p.textContent('#modal');
  expect('the pop-up lists the vendors left out, in Malayalam', t.indexOf('Ravi Stores') >= 0 && t.indexOf('Fresh Farms') >= 0 && t.indexOf('ഫയലിൽ ഇല്ല') >= 0, t.slice(0, 300));
  await p.screenshot({ path: path.join(OUT, 'a194-2-file.png') });
  finish(); await b.close();
  const failed = results.filter(r => r.startsWith('FAIL')).length + errors.length;
  console.log(failed ? 'UI FAILED' : 'UI PASSED'); process.exit(failed ? 1 : 0);
})();
